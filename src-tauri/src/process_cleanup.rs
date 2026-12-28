//! Unified process cleanup using `sysinfo` (native API).
//!
//! Replaces the legacy PowerShell/WMI-based Windows cleanup (which spawned
//! ~6 PowerShell processes per invocation, each cold-starting .NET + WMI
//! for 1–3 s) and the Unix `pgrep` path. The legacy Windows path blocked
//! Tauri `setup()` on the main thread for 5–15 s on first launch, which
//! directly caused the "frontend freeze" user reports.
//!
//! Pit-of-success property: callers pass a list of [`ProcessPattern`] and
//! get back a [`CleanupReport`]. No ad-hoc shell invocations. No forgotten
//! process-tree edge cases — matches are closed under descendants-by-PPID,
//! which catches the orphaned-child case that Windows `taskkill /T /F`
//! misses when an intermediate `cmd.exe` breaks the tree linkage.
//!
//! Performance: on a clean first launch (zero matches), the single
//! `sysinfo` enumeration completes in ~10–50 ms vs ~5–15 s for the old
//! PowerShell chain. On restarts with live children, ~50–200 ms total.

use crate::ulog_warn;
use std::collections::{HashMap, HashSet};
use std::path::PathBuf;
use std::time::{Duration, Instant};

use sysinfo::{Pid, ProcessRefreshKind, ProcessesToUpdate, System};

/// A substring pattern tested against a process's full command line (the
/// `argv` array joined by space).
///
/// Patterns MUST use forward slashes for path components even when targeting
/// Windows paths — the matcher normalizes `\` → `/` before comparison so a
/// single pattern handles both separator conventions.
#[derive(Debug, Clone, Copy)]
pub struct ProcessPattern {
    pub name: &'static str,
    pub pattern: &'static str,
}

impl ProcessPattern {
    pub const fn new(name: &'static str, pattern: &'static str) -> Self {
        Self { name, pattern }
    }
}

/// Processes that must survive every cleanup pass, matched by command-line
/// substring (same normalization as the kill patterns: lowercased, `\`→`/`).
///
/// Needed because a correct pattern set is necessarily broad: anything the app
/// launches on the bundled Node shares one runtime path, including services
/// the user installed themselves and expects to outlive the app. Protection is
/// checked before root matching AND during the descendant walk, so a protected
/// process is never killed even when it hangs off a matched root.
pub const PROTECTED_PATTERNS: &[&str] = &[
    // 9router runs on HamunaAgent's bundled node as its runtime but is a
    // separately-installed tray service the user expects to keep running.
    // Confirmed live: it survives as an orphan today only because the bundled
    // node pattern is stale; fixing that pattern without this guard would
    // start killing it on every app launch.
    "9router",
];

/// True when a normalized command line names a process we must not kill.
pub fn is_protected(cmd_norm: &str) -> bool {
    PROTECTED_PATTERNS
        .iter()
        .any(|p| cmd_norm.contains(&normalize(p)))
}

/// Whether `respect_protected` scope should skip this process. Update shutdown
/// passes `false`: the installer replaces the whole install dir (including
/// the bundled node.exe 9router runs on), so honoring protection there only
/// made the verifier wait on a process the kill pass refused to kill.
fn protected_in_scope(cmd_norm: &str, respect_protected: bool) -> bool {
    respect_protected && is_protected(cmd_norm)
}

#[derive(Debug, Default, Clone)]
pub struct CleanupReport {
    /// Processes whose own command line matched a pattern.
    pub matched_roots: usize,
    /// Additional descendants (via PPID) killed alongside matched roots.
    pub descendants: usize,
    /// Processes actually terminated successfully.
    pub killed: usize,
    /// Processes still alive after the termination deadline.
    pub residual: usize,
    /// PIDs still alive after the termination deadline. Includes descendant
    /// processes that may not match HamunaAgent command-line/root patterns
    /// themselves, so update shutdown can keep verifying them explicitly.
    pub residual_pids: Vec<u32>,
    /// Total wall-clock time spent in this call.
    pub elapsed: Duration,
}

#[derive(Debug, Clone)]
pub struct ProcessMatch {
    pub pid: u32,
    pub name: String,
    pub reason: String,
    pub exe: Option<String>,
    pub cmd: String,
}

impl CleanupReport {
    pub fn total_targets(&self) -> usize {
        self.matched_roots + self.descendants
    }
}

/// Normalize a command-line string or pattern for substring matching:
/// backslashes → forward slashes (so one pattern covers both separator
/// conventions), and lowercase (so we match Windows' case-insensitive
/// filesystem behavior, reproducing the prior PowerShell `-like` semantics).
fn normalize(s: &str) -> String {
    let mut out = String::with_capacity(s.len());
    for c in s.chars() {
        if c == '\\' {
            out.push('/');
        } else {
            for lc in c.to_lowercase() {
                out.push(lc);
            }
        }
    }
    out
}

fn normalize_path_boundary(s: &str) -> String {
    let stripped = s
        .strip_prefix(r"\\?\")
        .or_else(|| s.strip_prefix(r"//?/"))
        .unwrap_or(s);
    normalize(stripped).trim_end_matches('/').to_string()
}

fn normalized_roots(roots: &[PathBuf]) -> Vec<String> {
    roots
        .iter()
        .filter_map(|root| {
            let normalized = normalize_path_boundary(&root.to_string_lossy());
            if normalized.is_empty() {
                None
            } else {
                Some(normalized)
            }
        })
        .collect()
}

fn is_under_root(candidate: &str, root: &str) -> bool {
    candidate == root
        || candidate
            .strip_prefix(root)
            .is_some_and(|rest| rest.starts_with('/'))
}

fn contains_root_reference(haystack: &str, root: &str) -> bool {
    let mut offset = 0usize;
    while let Some(found) = haystack[offset..].find(root) {
        let start = offset + found;
        let end = start + root.len();
        let before_ok = start == 0
            || haystack[..start].chars().next_back().is_some_and(|c| {
                c.is_whitespace() || c == '"' || c == '\'' || c == '/' || c == '='
            });
        let after_ok = end == haystack.len()
            || haystack[end..]
                .chars()
                .next()
                .is_some_and(|c| c == '/' || c.is_whitespace() || c == '"' || c == '\'');
        if before_ok && after_ok {
            return true;
        }
        offset = end;
    }
    false
}

fn process_match_reason(
    cmd_norm: &str,
    exe_norm: Option<&str>,
    patterns: &[String],
    roots: &[String],
) -> Option<String> {
    for pattern in patterns {
        if cmd_norm.contains(pattern.as_str()) {
            return Some(format!("cmd contains '{}'", pattern));
        }
    }

    for root in roots {
        if let Some(exe) = exe_norm {
            if is_under_root(exe, root) {
                return Some(format!("exe under '{}'", root));
            }
        }
        if contains_root_reference(cmd_norm, root) {
            return Some(format!("cmd references '{}'", root));
        }
    }

    None
}

/// Enumerate, terminate, and confirm death of all processes whose command
/// line matches any of `patterns`, plus their descendants by PPID.
///
/// This is the one and only process-cleanup entry point in the app. Use
/// it for both startup-time stale cleanup and shutdown-time orphan
/// cleanup. Always excludes the current process PID.
///
/// Wait budget for confirmed termination: **3 s**. Any process still alive
/// after that is counted in `residual` and logged by callers.
pub fn kill_stale_processes(patterns: &[ProcessPattern]) -> CleanupReport {
    kill_stale_processes_with_roots(patterns, &[])
}

/// Enumerate, terminate, and confirm death of all processes matching command
/// line patterns or running from/with argv references to one of `protected_roots`.
///
/// The roots path is used by the Windows updater shutdown path: anything still
/// executing from the current HamunaAgent install/resource directory can hold
/// files that NSIS needs to overwrite, even if its argv no longer includes a
/// legacy marker.
pub fn kill_stale_processes_with_roots(
    patterns: &[ProcessPattern],
    protected_roots: &[PathBuf],
) -> CleanupReport {
    kill_stale_processes_full(patterns, protected_roots, &[])
}

/// As [`kill_stale_processes_with_roots`], but also treats `seed_pids` as
/// cleanup roots.
///
/// Pattern matching guesses from command-line strings, and a guess is only as
/// good as the strings: the bundled-Node path moved between install layouts
/// once already, which silently disabled the single most important pattern and
/// let every MCP server survive app exit. The caller knows the sidecar PIDs
/// exactly, so seed the walk with those instead of trying to recognise them
/// from argv. Everything the sidecar spawned is then reachable by PPID, which
/// does not care about `cmd.exe` wrapper layers the way `taskkill /T` does.
pub fn kill_stale_processes_full(
    patterns: &[ProcessPattern],
    protected_roots: &[PathBuf],
    seed_pids: &[u32],
) -> CleanupReport {
    kill_stale_processes_inner(patterns, protected_roots, seed_pids, true)
}

/// Update-shutdown kill pass: same matching as
/// [`kill_stale_processes_with_roots`], but ignores [`PROTECTED_PATTERNS`].
///
/// NSIS overwrites the entire install directory (including the bundled
/// `node.exe`), so a protected service running on that runtime cannot survive
/// an update anyway — `nsis/hooks.nsh::_HAMUNA_KILL_PROCESSES` already kills
/// every executable under `$INSTDIR`. Protecting it here while the verifier
/// still counted it as "still running" produced the 20s timeout /
/// `UPDATE_PROCESSES_STILL_RUNNING` failure on Windows updates.
pub fn kill_stale_processes_for_update_with_roots(
    patterns: &[ProcessPattern],
    protected_roots: &[PathBuf],
) -> CleanupReport {
    kill_stale_processes_inner(patterns, protected_roots, &[], false)
}

fn kill_stale_processes_inner(
    patterns: &[ProcessPattern],
    protected_roots: &[PathBuf],
    seed_pids: &[u32],
    respect_protected: bool,
) -> CleanupReport {
    let started = Instant::now();
    let mut system = System::new();
    // Refresh with CMD info so Process::cmd() is populated.
    // `remove_dead_processes=true` — IMPORTANT: when false, sysinfo keeps
    // stale entries in the map even after the process has exited, and our
    // later liveness polling loop would always see "alive" and wait the
    // full deadline. Verified against sysinfo 0.33 source (common/system.rs).
    system.refresh_processes_specifics(
        ProcessesToUpdate::All,
        true,
        ProcessRefreshKind::nothing()
            .with_cmd(sysinfo::UpdateKind::Always)
            .with_exe(sysinfo::UpdateKind::Always),
    );

    let self_pid = Pid::from_u32(std::process::id());

    // Build PPID → children map once (sysinfo gives us flat list).
    let mut children_of: HashMap<Pid, Vec<Pid>> = HashMap::new();
    for (pid, proc) in system.processes() {
        if let Some(parent) = proc.parent() {
            children_of.entry(parent).or_default().push(*pid);
        }
    }

    // Pre-normalize patterns once — saves per-process string allocation.
    let norm_patterns: Vec<String> = patterns.iter().map(|p| normalize(p.pattern)).collect();
    let norm_roots = normalized_roots(protected_roots);

    // Find root matches by command-line pattern.
    let mut roots: HashSet<Pid> = HashSet::new();
    for (pid, proc) in system.processes() {
        if *pid == self_pid {
            continue;
        }
        let cmd_raw: String = proc
            .cmd()
            .iter()
            .map(|os| os.to_string_lossy().into_owned())
            .collect::<Vec<_>>()
            .join(" ");
        let cmd_norm = normalize(&cmd_raw);
        let exe_norm = proc
            .exe()
            .map(|p| normalize_path_boundary(&p.to_string_lossy()));
        if cmd_raw.is_empty() && exe_norm.is_none() {
            continue;
        }
        if process_match_reason(&cmd_norm, exe_norm.as_deref(), &norm_patterns, &norm_roots)
            .is_some()
        {
            if protected_in_scope(&cmd_norm, respect_protected) {
                ulog_warn!(
                    "[cleanup] matched a kill pattern but is protected; leaving pid {} alive",
                    pid.as_u32()
                );
            } else {
                roots.insert(*pid);
            }
        }
    }

    // Seed roots: PIDs the caller already knows are ours (sidecar children).
    for seed in seed_pids {
        let pid = Pid::from_u32(*seed);
        if *seed != self_pid.as_u32() && system.process(pid).is_some() {
            roots.insert(pid);
        }
    }
    let matched_roots = roots.len();

    // BFS: collect all descendants of matched roots.
    let mut to_kill: HashSet<Pid> = roots.clone();
    let mut queue: Vec<Pid> = roots.iter().copied().collect();
    while let Some(p) = queue.pop() {
        if let Some(kids) = children_of.get(&p) {
            for kid in kids {
                if *kid == self_pid {
                    continue;
                }
                // A protected process is a hard stop for the walk, not just a
                // skipped root: its own subtree belongs to it, not to us.
                if respect_protected {
                    if let Some(kp) = system.process(*kid) {
                        let kcmd = kp
                            .cmd()
                            .iter()
                            .map(|os| os.to_string_lossy().into_owned())
                            .collect::<Vec<_>>()
                            .join(" ");
                        if is_protected(&normalize(&kcmd)) {
                            continue;
                        }
                    }
                }
                if to_kill.insert(*kid) {
                    queue.push(*kid);
                }
            }
        }
    }
    let descendants = to_kill.len().saturating_sub(matched_roots);

    if to_kill.is_empty() {
        return CleanupReport {
            elapsed: started.elapsed(),
            ..Default::default()
        };
    }

    // Terminate: TerminateProcess on Windows / SIGKILL on Unix.
    let mut killed = 0;
    for pid in &to_kill {
        if let Some(proc) = system.process(*pid) {
            if proc.kill() {
                killed += 1;
            }
        }
    }

    // Confirm death. TerminateProcess is synchronous in theory but the
    // kernel handle-closure finalizer can lag a few ms. 3 s deadline
    // covers worst-case; in practice this loop exits in <50 ms.
    //
    // CRITICAL: `remove_dead_processes=true` in the refresh call — sysinfo
    // otherwise keeps dead PIDs in its internal HashMap and every poll
    // would see the process as still present, forcing us to wait the full
    // deadline on every real cleanup run. With `true`, dead PIDs are
    // purged from the map and `system.process(pid)` correctly returns
    // None once the kernel releases the handle.
    let deadline = started + Duration::from_secs(3);
    let kill_slice: Vec<Pid> = to_kill.iter().copied().collect();
    let residual_pids: Vec<u32>;
    loop {
        system.refresh_processes_specifics(
            ProcessesToUpdate::Some(&kill_slice),
            true,
            ProcessRefreshKind::nothing(),
        );
        let alive: Vec<Pid> = kill_slice
            .iter()
            .copied()
            .filter(|pid| system.process(*pid).is_some())
            .collect();
        if alive.is_empty() || Instant::now() >= deadline {
            residual_pids = alive.iter().map(|pid| pid.as_u32()).collect();
            break;
        }
        std::thread::sleep(Duration::from_millis(25));
    }

    CleanupReport {
        matched_roots,
        descendants,
        killed,
        residual: residual_pids.len(),
        residual_pids,
        elapsed: started.elapsed(),
    }
}

/// Test if any live process still matches any of `patterns` (excluding self).
///
/// Used by the update-shutdown path to verify an earlier termination pass
/// actually completed before handing control off to the NSIS installer.
pub fn has_matching_processes(patterns: &[ProcessPattern]) -> bool {
    has_matching_processes_with_roots(patterns, &[])
}

pub fn has_matching_processes_with_roots(
    patterns: &[ProcessPattern],
    protected_roots: &[PathBuf],
) -> bool {
    !find_matching_processes_with_roots(patterns, protected_roots).is_empty()
}

pub fn find_matching_processes_with_roots(
    patterns: &[ProcessPattern],
    protected_roots: &[PathBuf],
) -> Vec<ProcessMatch> {
    find_matching_processes_inner(patterns, protected_roots, true)
}

/// Update-shutdown verifier: matches the exact set
/// [`kill_stale_processes_for_update_with_roots`] terminates (protected
/// processes included). Both sides MUST share this scope — a verifier that
/// still counts 9router while the kill pass skips it loops until timeout.
pub fn find_matching_processes_for_update_with_roots(
    patterns: &[ProcessPattern],
    protected_roots: &[PathBuf],
) -> Vec<ProcessMatch> {
    find_matching_processes_inner(patterns, protected_roots, false)
}

fn find_matching_processes_inner(
    patterns: &[ProcessPattern],
    protected_roots: &[PathBuf],
    respect_protected: bool,
) -> Vec<ProcessMatch> {
    let mut system = System::new();
    system.refresh_processes_specifics(
        ProcessesToUpdate::All,
        true,
        ProcessRefreshKind::nothing()
            .with_cmd(sysinfo::UpdateKind::Always)
            .with_exe(sysinfo::UpdateKind::Always),
    );
    let self_pid = Pid::from_u32(std::process::id());
    let norm_patterns: Vec<String> = patterns.iter().map(|p| normalize(p.pattern)).collect();
    let norm_roots = normalized_roots(protected_roots);
    let mut matches = Vec::new();
    for (pid, proc) in system.processes() {
        if *pid == self_pid {
            continue;
        }
        let cmd_raw: String = proc
            .cmd()
            .iter()
            .map(|os| os.to_string_lossy().into_owned())
            .collect::<Vec<_>>()
            .join(" ");
        let cmd_norm = normalize(&cmd_raw);
        let exe = proc.exe().map(|p| p.to_string_lossy().into_owned());
        let exe_norm = exe.as_deref().map(normalize_path_boundary);
        if cmd_raw.is_empty() && exe_norm.is_none() {
            continue;
        }
        if protected_in_scope(&cmd_norm, respect_protected) {
            continue;
        }
        if let Some(reason) =
            process_match_reason(&cmd_norm, exe_norm.as_deref(), &norm_patterns, &norm_roots)
        {
            matches.push(ProcessMatch {
                pid: pid.as_u32(),
                name: proc.name().to_string_lossy().into_owned(),
                reason,
                exe,
                cmd: cmd_raw,
            });
        }
    }
    matches
}

pub fn find_live_processes_by_pid(pids: &[u32]) -> Vec<ProcessMatch> {
    let sysinfo_pids: Vec<Pid> = pids.iter().copied().map(Pid::from_u32).collect();
    if sysinfo_pids.is_empty() {
        return Vec::new();
    }

    let mut system = System::new();
    system.refresh_processes_specifics(
        ProcessesToUpdate::Some(&sysinfo_pids),
        true,
        ProcessRefreshKind::nothing()
            .with_cmd(sysinfo::UpdateKind::Always)
            .with_exe(sysinfo::UpdateKind::Always),
    );
    sysinfo_pids
        .iter()
        .filter_map(|pid| {
            system.process(*pid).map(|proc| {
                let cmd_raw: String = proc
                    .cmd()
                    .iter()
                    .map(|os| os.to_string_lossy().into_owned())
                    .collect::<Vec<_>>()
                    .join(" ");
                ProcessMatch {
                    pid: pid.as_u32(),
                    name: proc.name().to_string_lossy().into_owned(),
                    reason: "residual descendant after kill".to_string(),
                    exe: proc.exe().map(|p| p.to_string_lossy().into_owned()),
                    cmd: cmd_raw,
                }
            })
        })
        .collect()
}

/// Query whether a specific PID corresponds to a HamunaAgent process.
/// Uses the executable path (`GetModuleFileNameExW` underneath), so it is
/// reliable whether the process was spawned via shortcut, installer, or
/// direct path. Case-insensitive substring match to absorb Windows
/// filesystem case quirks (`HamunaAgent` vs `hamuna`).
pub fn is_hamuna_pid(pid: u32) -> bool {
    let mut system = System::new();
    let only: [Pid; 1] = [Pid::from_u32(pid)];
    // remove_dead_processes=true so that a dead PID returns None from
    // system.process() below rather than a stale entry.
    system.refresh_processes_specifics(
        ProcessesToUpdate::Some(&only),
        true,
        ProcessRefreshKind::nothing().with_exe(sysinfo::UpdateKind::Always),
    );
    let Some(proc) = system.process(Pid::from_u32(pid)) else {
        return false;
    };
    // Prefer exe_path (full path) — sysinfo falls back to name() internally.
    let haystack: String = proc
        .exe()
        .map(|p| p.to_string_lossy().into_owned())
        .unwrap_or_else(|| proc.name().to_string_lossy().into_owned());
    let lower = haystack.to_ascii_lowercase();
    lower.contains("hamuna")
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn root_match_accepts_windows_separator_variants() {
        let roots = normalized_roots(&[PathBuf::from(
            r"C:\Users\alice\AppData\Local\HamunaAgent\resources",
        )]);
        assert_eq!(
            process_match_reason(
                "c:/users/alice/appdata/local/hamuna/resources/nodejs/node.exe server-dist.js",
                Some("c:/users/alice/appdata/local/hamuna/resources/nodejs/node.exe"),
                &[],
                &roots,
            )
            .as_deref(),
            Some("exe under 'c:/users/alice/appdata/local/hamuna/resources'")
        );
    }

    #[test]
    fn root_match_strips_extended_length_prefix() {
        let roots = normalized_roots(&[PathBuf::from(
            r"\\?\C:\Users\alice\AppData\Local\HamunaAgent\resources",
        )]);
        assert!(process_match_reason(
            "node c:/users/alice/appdata/local/hamuna/resources/plugin-bridge-dist.mjs",
            None,
            &[],
            &roots,
        )
        .is_some());
    }

    #[test]
    fn root_match_does_not_match_prefix_siblings_by_exe() {
        let roots = normalized_roots(&[PathBuf::from(
            r"C:\Users\alice\AppData\Local\HamunaAgent\resources",
        )]);
        assert!(process_match_reason(
            "",
            Some("c:/users/alice/appdata/local/hamuna/resources-old/node.exe"),
            &[],
            &roots,
        )
        .is_none());
    }

    #[test]
    fn root_match_does_not_match_prefix_siblings_by_cmd() {
        let roots = normalized_roots(&[PathBuf::from(
            r"C:\Users\alice\AppData\Local\HamunaAgent\resources",
        )]);
        assert!(process_match_reason(
            "node c:/users/alice/appdata/local/hamuna/resources-old/server-dist.js",
            None,
            &[],
            &roots,
        )
        .is_none());
    }

    #[test]
    fn root_match_does_not_require_command_line_when_exe_matches() {
        let roots = normalized_roots(&[PathBuf::from(
            r"C:\Users\alice\AppData\Local\HamunaAgent\resources",
        )]);
        assert!(process_match_reason(
            "",
            Some("c:/users/alice/appdata/local/hamuna/resources/nodejs/node.exe"),
            &[],
            &roots,
        )
        .is_some());
    }

    #[test]
    fn root_match_accepts_file_url_command_arguments() {
        let roots = normalized_roots(&[PathBuf::from(
            r"C:\Users\alice\AppData\Local\HamunaAgent\resources",
        )]);
        assert!(process_match_reason(
            "node --import=file:///c:/users/alice/appdata/local/hamuna/resources/tsx-runtime/loader.mjs",
            None,
            &[],
            &roots,
        )
        .is_some());
    }

    // ─── Protection + seeded sweep ──────────────────────────────────────
    //
    // Both of these exist because of a measured failure: the bundled-Node
    // cleanup pattern pointed at an install layout the app stopped using, so a
    // live orphan matched 0 of 5 patterns and every MCP server survived exit.
    // Seeds fix the blind spot without guessing; protection is what makes it
    // safe to widen the pattern to the path that is actually in use.

    /// The command line of a real orphaned process captured on a dev machine.
    fn real_orphan_cmdline() -> String {
        r"C:\Users\Administrator\AppData\Local\HamunaAgent\nodejs\node.exe --dns-result-order=ipv4first C:\Users\Administrator\AppData\Local\HamunaAgent\nodejs\node_modules\9router\cli.js --tray --skip-update -p 20128".to_string()
    }

    #[test]
    fn the_old_nodejs_pattern_never_matched_the_real_path() {
        // Pins the regression: if someone reverts to `/hamuna/nodejs/` this
        // fails, because that substring appears in neither layout.
        let cmd = normalize(&real_orphan_cmdline());
        assert!(cmd.contains("hamunaagent/nodejs/"));
        assert!(
            !cmd.contains("/hamuna/nodejs/"),
            "expected the stale pattern to NOT match, but it did"
        );
    }

    #[test]
    fn protected_processes_are_never_killed_even_though_they_match() {
        let cmd = normalize(&real_orphan_cmdline());
        assert!(
            is_protected(&cmd),
            "9router runs on the bundled node and must survive the widened pattern"
        );
    }

    #[test]
    fn update_scope_does_not_skip_protected_router() {
        // Update shutdown replaces node.exe, so 9router must be killable in
        // that scope while remaining protected for startup / app-exit sweeps.
        let cmd = normalize(&real_orphan_cmdline());
        assert!(protected_in_scope(&cmd, true));
        assert!(!protected_in_scope(&cmd, false));
    }

    #[test]
    fn protection_does_not_leak_to_ordinary_mcp_servers() {
        // The guard must be narrow: an unrelated MCP server on the same bundled
        // node still has to be killable, otherwise the protection fixes the leak
        // by disabling cleanup entirely.
        let mcp = normalize(
            r"C:\Users\Administrator\AppData\Local\HamunaAgent\nodejs\node.exe C:\...\node_modules\@playwright\mcp\cli.js",
        );
        assert!(!is_protected(&mcp), "MCP server wrongly protected");
    }

    #[test]
    fn the_widened_nodejs_patterns_match_the_real_path() {
        let patterns = crate::sidecar::cleanup::CHILD_CLEANUP_PATTERNS;
        let cmd = normalize(&real_orphan_cmdline());
        let nodejs: Vec<String> = patterns
            .iter()
            .filter(|p| p.name == "nodejs")
            .map(|p| normalize(p.pattern))
            .collect();
        assert!(
            nodejs.iter().any(|pat| cmd.contains(pat.as_str())),
            "no nodejs pattern matches the real bundled-node path: {nodejs:?}"
        );
    }
}
