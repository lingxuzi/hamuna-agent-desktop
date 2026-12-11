//! CLI mode handler for `hamuna` binary.
//!
//! When the binary is invoked with CLI arguments (mcp, model, status, --help, etc.),
//! it runs in CLI mode instead of starting the GUI. This avoids:
//! 1. Killing running sidecar processes (cleanup_stale_sidecars runs in GUI .setup())
//! 2. Triggering single-instance window focus
//! 3. Starting the full Tauri app just for a CLI query
//!
//! The CLI forwards arguments to the bundled Node.js + esbuild'd CLI script at
//! ~/.hamuna/bin/hamuna (JavaScript, shebang `#!/usr/bin/env node`). The
//! script handles argument parsing, HTTP requests to the Sidecar Admin API, and
//! output formatting.

use std::path::PathBuf;
use std::process::{Command, Stdio};

/// Bundle directory name on Linux, from `productName` in `tauri.conf.json`.
/// Tauri derives the install dir (`/usr/lib/<name>`) and `PackageInfo.name` from
/// this same field, so the CLI must use it too — hardcoding `hamuna` (the crate
/// name) points at `/usr/lib/hamuna`, which does not exist. **Keep in sync with
/// `productName` in tauri.conf.json.**
///
/// Only the Linux/Unix install-layout branch below consumes it; macOS and
/// Windows resolve Node from bundled resources instead, so the constant would
/// be dead code there and warn on every build.
#[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
const PRODUCT_NAME: &str = "HamunaAgent";

/// CLI subcommands that trigger CLI mode
///
/// Keep this list in sync with the command groups in `src/cli/hamuna.ts` —
/// TOP_HELP's list plus every `group === '<name>'` literal. Missing commands
/// silently take the GUI launch path (the app focuses its window and exits 0
/// with no output), which looks like "my command was ignored" to a terminal
/// user — the exact failure mode this whole CLI was designed to avoid for AI
/// callers. The unit tests below fail if a group is added without an entry
/// here, so the drift can't silently come back.
const CLI_COMMANDS: &[&str] = &[
    "mcp", "browser", "vision", "media", "tts", "model", "agent", "runtime", "config", "status",
    "reload", "version", "cron", "goal", "plugin", "cc-plugin", "skill", "task", "thought", "im",
    "session", "widget", "space", "platforms", "video-canvas", "vc", "issue", "help",
    // Issue #194 — `hamuna diagnose runtime <type>` sugar. Without this, the
    // packaged Tauri binary launches the GUI when invoked with just `diagnose ...`.
    // `runtime diagnose <type>` still works via the "runtime" entry above.
    "diagnose",
    // PRD 0.2.36 — CLI tool registry. Without this, `hamuna tool list` via the
    // packaged binary silently launches the GUI instead of CLI mode.
    "tool",
    // 运营台账 CLI. Without this, `hamuna ops list` via the packaged binary
    // silently launches the GUI instead of CLI mode.
    "ops",
];

/// Check if the given args indicate CLI mode.
/// Returns true if any argument is a known CLI subcommand or --help/-h.
pub fn is_cli_mode(args: &[String]) -> bool {
    args.iter()
        .any(|a| CLI_COMMANDS.contains(&a.as_str()) || a == "--help" || a == "-h")
}

/// Run the CLI by forwarding args to the Bun CLI script.
/// Returns the process exit code.
pub fn run(args: &[String]) -> i32 {
    // On Windows, re-attach to parent console so stdout/stderr are visible.
    // The `windows_subsystem = "windows"` attribute suppresses the console for GUI mode,
    // but CLI mode needs it.
    #[cfg(windows)]
    {
        extern "system" {
            fn AttachConsole(dwProcessId: u32) -> i32;
        }
        const ATTACH_PARENT_PROCESS: u32 = 0xFFFFFFFF;
        unsafe {
            AttachConsole(ATTACH_PARENT_PROCESS);
        }
    }

    // 1. Find the bundled Node.js binary (installed under resources/nodejs/)
    let node_path = match find_node_binary() {
        Some(p) => p,
        None => {
            eprintln!("Error: Cannot find bundled Node.js runtime.");
            return 1;
        }
    };

    // 2. Find the CLI script at ~/.hamuna/bin/hamuna
    let cli_script = match find_cli_script() {
        Some(p) => p,
        None => {
            eprintln!("Error: CLI script not found at ~/.hamuna/bin/hamuna");
            eprintln!("Please launch the HamunaAgent app at least once to initialize the CLI.");
            return 1;
        }
    };

    // 3. Sidecar port: the owning Sidecar already injects HAMUNA_PORT (its own
    //    per-tab port). Honoring it is REQUIRED — overwriting it with the
    //    global port file sends every Chat-side CLI request to the Global
    //    Sidecar, whose session context belongs to global-scope: `browser
    //    open` then asks the renderer for a session the Chat tab does not
    //    own (dropped), times out into a collector, and that collector gets
    //    global-scope's browser profile instead of the workspace's
    //    (2026-12-11 实战). The port file is only the terminal fallback.
    let port = pick_cli_port(
        std::env::var("HAMUNA_PORT").ok(),
        discover_sidecar_port(),
    );

    // 4. Spawn Node.js on the CLI script with all original args.
    // NOTE: Intentionally using raw Command::new instead of process_cmd::new().
    // process_cmd applies CREATE_NO_WINDOW on Windows, but CLI mode NEEDS the
    // console for user-visible stdout/stderr output. Same exception category as
    // OS opener commands (open/explorer/xdg-open) documented in CLAUDE.md.
    #[allow(clippy::disallowed_methods)] // see comment above — CLI needs console
    let mut cmd = Command::new(&node_path);
    cmd.arg(&cli_script);
    cmd.args(args);

    // Inherit stdio so the user sees output directly
    cmd.stdin(Stdio::inherit());
    cmd.stdout(Stdio::inherit());
    cmd.stderr(Stdio::inherit());

    // Inject sidecar port if available (the Node script reads HAMUNA_PORT)
    if let Some(ref p) = port {
        cmd.env("HAMUNA_PORT", p);
    }

    // Protect localhost from system proxy (Node's fetch() reads HTTP_PROXY)
    cmd.env("NO_PROXY", crate::proxy_config::LOCALHOST_NO_PROXY);
    cmd.env("no_proxy", crate::proxy_config::LOCALHOST_NO_PROXY);

    match cmd.status() {
        Ok(status) => status.code().unwrap_or(1),
        Err(e) => {
            eprintln!("Error: Failed to execute CLI: {}", e);
            1
        }
    }
}

/// Find the bundled Node.js binary, shipped as a resource alongside the app.
/// macOS: /Applications/HamunaAgent.app/Contents/{MacOS/HamunaAgent,Resources/nodejs/bin/node}
/// Windows: <install-dir>/nodejs/node.exe
/// Linux (deb / AppImage): /usr/lib/HamunaAgent/nodejs/bin/node — **NOT** next to
/// the binary. The deb puts the executable at `/usr/bin/hamuna` but the runtime
/// under `/usr/lib/<productName>/` (see `specs/tech_docs/install_paths.md`), so a
/// `nodejs/` sibling of `/usr/bin/hamuna` never exists. The old code only looked
/// there and reported "Cannot find bundled Node.js runtime" for every deb install.
fn find_node_binary() -> Option<PathBuf> {
    let exe = std::env::current_exe().ok()?;
    find_node_binary_at(&exe)
}

/// Testable core of [`find_node_binary`]: given the CLI executable's path, locate
/// the bundled Node.js binary. Pure path reasoning over `exe`, no global state, so
/// a unit test can pin the deb layout without installing anything.
fn find_node_binary_at(exe: &std::path::Path) -> Option<PathBuf> {
    let dir = exe.parent()?;

    // macOS: Contents/MacOS/app → Contents/Resources/nodejs/bin/node
    #[cfg(target_os = "macos")]
    {
        let macos_node = dir
            .parent()
            .map(|p| p.join("Resources").join("nodejs").join("bin").join("node"))
            .unwrap_or_else(|| {
                dir.join("Resources")
                    .join("nodejs")
                    .join("bin")
                    .join("node")
            });
        if macos_node.exists() {
            return Some(macos_node);
        }
    }

    // Windows: Tauri flattens bundled resources to the install root, and
    // `bundle.resources` maps `nodejs → nodejs` (NOT `resources/nodejs`), so the
    // binary ships at `<install-dir>/nodejs/node.exe` — the executable is also at
    // `<install-dir>`. The sibling candidate is the one that actually hits; the
    // `resources/nodejs` candidate is kept only for any bundle that nests them.
    #[cfg(target_os = "windows")]
    {
        let sibling = dir.join("nodejs").join("node.exe");
        if sibling.exists() {
            return Some(sibling);
        }
        let nested = dir.join("resources").join("nodejs").join("node.exe");
        if nested.exists() {
            return Some(nested);
        }
    }

    // Linux + Unix (deb / rpm / AppImage): runtime lives under `<prefix>/lib/<productName>/`,
    // not beside the executable. `dir/../lib/<productName>` covers both `/usr/bin/hamuna`
    // (→ /usr/lib/HamunaAgent) and an AppImage's `$APPDIR/usr/bin` (→ `$APPDIR/usr/lib/HamunaAgent`).
    #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
    {
        if let Ok(installed) = dir
            .join("..")
            .join("lib")
            .join(PRODUCT_NAME)
            .join("nodejs")
            .join("bin")
            .join("node")
            .canonicalize()
        {
            return Some(installed);
        }
        // Fallbacks for layouts that keep `nodejs/` beside the executable — dev
        // (`target/debug/nodejs/bin/node`) and any bundle that flattens resources.
        let linux_node = dir.join("resources").join("nodejs").join("bin").join("node");
        if linux_node.exists() {
            return Some(linux_node);
        }
        let sibling_unix = dir.join("nodejs").join("bin").join("node");
        if sibling_unix.exists() {
            return Some(sibling_unix);
        }
    }

    None
}

/// Find the bundled Python 3.12 (python-build-standalone) for the current
/// build target arch. macOS DMG ships this under Contents/Resources/
/// python-<arch>/bin/python3 — Windows / Linux installers do NOT bundle
/// Python (Windows uses NSIS §PythonBootstrap to install the official
/// python.org distribution; Linux relies on system / Homebrew python).
///
/// Used by CLI subcommands that need to invoke python / pip / uv on the
/// user's behalf (e.g. python-based agent skills). The MCP spawn path
/// resolves Python via PATH injection in mcp-server-transform.ts — this
/// helper exists for CLI commands that want an absolute path to spawn.
///
/// Returns None on non-macOS or when the bundled python is missing
/// (callers fall back to system python3 / uv, same fail-soft as node lookup).
#[cfg(target_os = "macos")]
pub fn find_python_executable() -> Option<PathBuf> {
    let exe = std::env::current_exe().ok()?;
    let dir = exe.parent()?;

    let arch = if cfg!(target_arch = "aarch64") {
        "arm64"
    } else {
        "x64"
    };

    // macOS: Contents/MacOS/app → Contents/Resources/python-<arch>/bin/python3
    let macos_py = dir
        .parent()
        .map(|p| {
            p.join("Resources")
                .join(format!("python-{arch}"))
                .join("bin")
                .join("python3")
        })
        .unwrap_or_else(|| {
            dir.join("Resources")
                .join(format!("python-{arch}"))
                .join("bin")
                .join("python3")
        });
    if macos_py.exists() {
        return Some(macos_py);
    }

    // Dev: src-tauri/resources/python-<arch>/bin/python3 (cargo run from project root)
    // We can't reliably walk up here without the same heuristics as
    // find_node_binary; CLI mode is release-only so the prod path always wins.
    None
}

/// Find the CLI script at ~/.hamuna/bin/hamuna.
/// This script is synced from src/cli/ by cmd_sync_cli.
fn find_cli_script() -> Option<PathBuf> {
    let home = dirs::home_dir()?;

    // Primary: ~/.hamuna/bin/hamuna
    let script = home.join(".hamuna").join("bin").join("hamuna");
    if script.exists() {
        return Some(script);
    }

    // Windows: ~/.hamuna/bin/hamuna.cmd
    #[cfg(windows)]
    {
        let cmd_script = home.join(".hamuna").join("bin").join("hamuna.cmd");
        if cmd_script.exists() {
            return Some(cmd_script);
        }
    }

    None
}

/// Read the Global Sidecar port from ~/.hamuna/sidecar.port.
/// This file is written by sidecar.rs when the Global Sidecar starts.
/// Validates the port is a valid u16 to guard against stale/corrupt files.
/// Which Sidecar port the forwarded CLI request must target.
///
/// Inherited (from the owning Sidecar's subprocess env) wins over discovered
/// (the global port file): inside a Chat the inherited port is the tab's own
/// Sidecar, and that Sidecar is the one holding this session's browser and
/// workspace. The file is what a terminal `hamuna …` has, where no Sidecar
/// spawned us. A blank inherited value is the same as absent — the file is
/// still the answer.
fn pick_cli_port(inherited: Option<String>, discovered: Option<String>) -> Option<String> {
    inherited
        .map(|p| p.trim().to_string())
        .filter(|p| !p.is_empty())
        .or(discovered)
}

fn discover_sidecar_port() -> Option<String> {
    let home = dirs::home_dir()?;
    let port_file = home.join(".hamuna").join("sidecar.port");
    let content = std::fs::read_to_string(port_file).ok()?;
    let port = content.trim().to_string();
    // Validate: must be a valid port number (1-65535)
    if port.parse::<u16>().is_ok() {
        Some(port)
    } else {
        None
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The Linux deb installs the executable at `/usr/bin/hamuna` and the runtime
    /// at `/usr/lib/HamunaAgent/nodejs/bin/node`. The old resolver only looked for
    /// a `nodejs/` sibling of the executable, so every deb install got
    /// "Cannot find bundled Node.js runtime" while node sat one directory away.
    #[cfg(all(not(target_os = "macos"), not(target_os = "windows")))]
    #[test]
    fn find_node_binary_resolves_deb_layout() {
        let root = std::env::temp_dir().join(format!("hamuna_cli_node_{}", std::process::id()));
        let usr_bin = root.join("usr").join("bin");
        let node_bin = root
            .join("usr")
            .join("lib")
            .join(PRODUCT_NAME)
            .join("nodejs")
            .join("bin");
        std::fs::create_dir_all(&usr_bin).unwrap();
        std::fs::create_dir_all(&node_bin).unwrap();
        std::fs::write(usr_bin.join("hamuna"), b"").unwrap();
        std::fs::write(node_bin.join("node"), b"").unwrap();

        // find_node_binary_at needs the exe path to *exist* so `canonicalize` on the
        // resolved candidate lands in the temp dir; the exe file itself is only used
        // for its parent.
        let exe = usr_bin.join("hamuna");
        let found = find_node_binary_at(&exe);

        let _ = std::fs::remove_dir_all(&root);

        let found = found.expect(
            "deb layout /usr/bin/hamuna + /usr/lib/HamunaAgent/nodejs/bin/node \
             must resolve; this is the exact case that shipped broken",
        );
        assert!(
            found.ends_with("nodejs/bin/node"),
            "resolved the wrong file: {found:?}"
        );
        assert!(
            found
                .components()
                .any(|c| c.as_os_str().to_string_lossy() == PRODUCT_NAME),
            "did not resolve under the {} install dir: {found:?}",
            PRODUCT_NAME
        );
    }

    /// Windows installs the executable at `<install-dir>/HamunaAgent.exe` and the
    /// runtime flat at `<install-dir>/nodejs/node.exe` (`bundle.resources` maps
    /// `nodejs → nodejs`, not `resources/nodejs`). Pin the sibling resolution so a
    /// future reshuffle of the resource map can't silently reintroduce "Cannot find
    /// bundled Node.js runtime" on Windows.
    #[cfg(target_os = "windows")]
    #[test]
    fn find_node_binary_resolves_windows_layout() {
        let root = std::env::temp_dir().join(format!("hamuna_cli_win_{}", std::process::id()));
        let node_dir = root.join("nodejs");
        std::fs::create_dir_all(&node_dir).unwrap();
        std::fs::write(root.join("HamunaAgent.exe"), b"").unwrap();
        std::fs::write(node_dir.join("node.exe"), b"").unwrap();

        let found = find_node_binary_at(&root.join("HamunaAgent.exe"));
        let _ = std::fs::remove_dir_all(&root);

        let found = found.expect("Windows flat layout <install-dir>/nodejs/node.exe must resolve");
        assert!(
            found.ends_with("nodejs/node.exe") || found.ends_with("nodejs\\node.exe"),
            "resolved the wrong file: {found:?}"
        );
    }

    /// macOS ships the app binary at `Contents/MacOS/HamunaAgent` and the runtime at
    /// `Contents/Resources/nodejs/bin/node` — one level up plus `Resources/`.
    #[cfg(target_os = "macos")]
    #[test]
    fn find_node_binary_resolves_macos_layout() {
        let root = std::env::temp_dir().join(format!("hamuna_cli_mac_{}", std::process::id()));
        let macos_dir = root.join("Contents").join("MacOS");
        let node_bin = root
            .join("Contents")
            .join("Resources")
            .join("nodejs")
            .join("bin");
        std::fs::create_dir_all(&macos_dir).unwrap();
        std::fs::create_dir_all(&node_bin).unwrap();
        std::fs::write(macos_dir.join("HamunaAgent"), b"").unwrap();
        std::fs::write(node_bin.join("node"), b"").unwrap();

        let found = find_node_binary_at(&macos_dir.join("HamunaAgent"));
        let _ = std::fs::remove_dir_all(&root);

        let found = found.expect("macOS Contents/Resources/nodejs/bin/node must resolve");
        assert!(
            found.ends_with("Resources/nodejs/bin/node"),
            "resolved the wrong file: {found:?}"
        );
    }

    /// The command groups `hamuna.ts` actually accepts, parsed from its source
    /// so the list can't drift: TOP_HELP's command rows plus every
    /// `group === '<name>'` comparison (that is where `platforms`, `vc`,
    /// `cc-plugin` … live — commands documented in the skill but absent from
    /// TOP_HELP).
    fn cli_groups_in_source() -> Vec<String> {
        let ts = include_str!("../../src/cli/hamuna.ts");
        let mut groups = Vec::new();

        let start = ts
            .find("const TOP_HELP = `")
            .expect("TOP_HELP block not found in hamuna.ts")
            + "const TOP_HELP = `".len();
        let end = start
            + ts[start..]
                .find("`;")
                .expect("unterminated TOP_HELP block in hamuna.ts");
        for line in ts[start..end].lines() {
            let Some(rest) = line.strip_prefix("  ") else {
                continue;
            };
            // Reject deeper indentation and flag rows (`--help  …`).
            if rest.starts_with(' ') || !rest.starts_with(|c: char| c.is_ascii_alphabetic()) {
                continue;
            }
            let name: String = rest
                .chars()
                .take_while(|c| c.is_ascii_alphanumeric() || *c == '-')
                .collect();
            // A command row continues with the description column.
            if rest[name.len()..].starts_with("  ") {
                groups.push(name);
            }
        }

        for (idx, _) in ts.match_indices("group === '") {
            let rest = &ts[idx + "group === '".len()..];
            if let Some(end) = rest.find('\'') {
                groups.push(rest[..end].to_string());
            }
        }
        groups.sort();
        groups.dedup();
        groups
    }

    /// Every group the CLI script accepts must enter CLI mode through the
    /// packaged binary. `browser open` shipped broken because the list had
    /// `status` but not `browser`: `hamuna browser status` matched the `status`
    /// entry by accident and worked, while `hamuna browser open <url>` launched
    /// the GUI instead — exit 0, no output, no browser panel. The accidental
    /// match is what hid the bug, so the check is per-group, not per-command.
    #[test]
    fn every_cli_group_enters_cli_mode() {
        let missing: Vec<String> = cli_groups_in_source()
            .into_iter()
            .filter(|g| !CLI_COMMANDS.contains(&g.as_str()))
            .collect();
        assert!(
            missing.is_empty(),
            "these hamuna.ts groups would silently launch the GUI instead of \
             the CLI: {missing:?} — add them to CLI_COMMANDS"
        );
    }

    /// The owning Sidecar's per-tab port must win over the global port file.
    /// Shipping the reverse made every Chat-side `browser open` target the
    /// Global Sidecar: the open request carried global-scope's session id
    /// (the Chat tab dropped it, then the 15 s fallback created a collector
    /// in global-scope's browser profile instead of the workspace's).
    #[test]
    fn inherited_sidecar_port_wins_over_port_file() {
        assert_eq!(
            pick_cli_port(Some("31417".to_string()), Some("31415".to_string())),
            Some("31417".to_string())
        );
    }

    /// A terminal `hamuna …` has no inherited port; the file must still work.
    /// Blank inherits are absent, not a port.
    #[test]
    fn blank_inherited_port_falls_back_to_port_file() {
        for blank in ["", "   ", "\n"] {
            assert_eq!(
                pick_cli_port(Some(blank.to_string()), Some("31415".to_string())),
                Some("31415".to_string()),
                "blank inherited {blank:?}"
            );
        }
    }

    #[test]
    fn no_port_anywhere_is_none() {
        assert_eq!(pick_cli_port(None, None), None);
    }

    /// The regression itself: the agent's exact command must be CLI mode, and
    /// the group must not depend on a word that happens to sit in the list
    /// (that accident is why `browser status` worked and `browser open` did
    /// not).
    #[test]
    fn browser_open_is_cli_mode_regardless_of_url() {
        for url in [
            "https://example.com",
            "https://www.douyin.com/search/%E8%B5%B7%E5%8F%B7",
        ] {
            let args = ["browser", "open", url].map(String::from).to_vec();
            assert!(is_cli_mode(&args), "`hamuna browser open {url}` must be CLI mode");
        }
        assert!(is_cli_mode(&["browser".to_string()]));
        assert!(is_cli_mode(&["platforms".to_string()]));
    }
}
