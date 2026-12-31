//! Converge a workspace onto the bundled template it was created from.
//!
//! # Why this exists
//!
//! A workspace is a **copy** of a template, made once, when the user created
//! it. The template keeps evolving with the app (new skills, new ledger
//! discipline), the copy does not — so the workspace ends up running an older
//! contract than the app believes it is running.
//!
//! The symptom is not "a file is out of date". It is "the agent does the
//! wrong thing": the ops panel sends 【运营方向】 to the agent and asks it to
//! follow the `ops-direction` skill; a workspace created before that skill
//! existed has no such skill, so the agent improvises — it turns the
//! direction into a topic and writes that to the ledger instead. Same class
//! of failure for the ledger discipline itself: a stale `05-OPS.md` does not
//! know the `unverified` state, so the agent marks a piece `published`
//! without ever reading the platform back.
//!
//! # The three pieces
//!
//! - **The template declares what belongs to the user.** `.hamuna-template.json`
//!   lists the paths the user (or the agent living in the workspace) owns:
//!   profile sheets, journals, the ledger. Those are never written here.
//! - **Per-workspace state records what we wrote.** Each file we write is
//!   remembered by content hash, so a retired file can be proven ours (the
//!   removal channel) without relying on the file name alone.
//! - **Everything else converges**: missing files are added, stale files are
//!   refreshed — even if the workspace copy was edited. `userOwned` is the
//!   *only* boundary: `CLAUDE.md`, `HEARTBEAT.md` and `.claude/skills/**` are
//!   the template's contract, and an upgrade must reach them. The old copy is
//!   backed up under `~/.hamuna/template-backups/` before being replaced.
//! - **What the template retired is removed.** The manifest lists those
//!   retirements explicitly, and the same rule governs all of them: we only
//!   remove what we can *prove* we shipped. A workspace copy whose bytes
//!   still match what the template used to ship is ours to delete; a copy the
//!   user touched is theirs and stays.
//!
//! State and backups live in `~/.hamuna`, NOT in the workspace: a workspace
//! is often a git repo the user pushes, and app bookkeeping does not belong
//! in it.

use std::collections::{BTreeMap, BTreeSet};
use std::fs;
use std::path::{Component, Path, PathBuf};

use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};
use tauri::{AppHandle, Runtime};

use crate::device_identity::hex_encode;
use crate::{ulog_info, ulog_warn};

/// The manifest every bundled template ships.
pub const TEMPLATE_MANIFEST_FILE: &str = ".hamuna-template.json";

/// A template id is a single path segment — never a traversal.
pub fn validate_template_id(id: &str) -> Result<(), String> {
    if id.is_empty() || id.contains('/') || id.contains('\\') || id.contains("..") {
        return Err("Invalid template ID".to_string());
    }
    Ok(())
}

/// Resolve a template source directory from either a bundled template_id or a user
/// template source_path. Returns the CANONICAL path (symlinks resolved) — callers must
/// use this exact path for any subsequent reads/copies, otherwise a TOCTOU window opens
/// where an attacker could replace the validated source with a symlink to elsewhere
/// between this validation and the later read.
pub fn resolve_template_source<R: Runtime>(
    app_handle: &AppHandle<R>,
    template_id: Option<String>,
    source_path: Option<String>,
) -> Result<PathBuf, String> {
    if let Some(id) = template_id.as_deref() {
        validate_template_id(id)?;
        let resource_dir = crate::app_dirs::resource_dir(app_handle)?;
        let bundled = resource_dir.join(id);
        if bundled.exists() && bundled.join("CLAUDE.md").exists() {
            // Canonicalize so subsequent reads can't be redirected via symlink swap.
            return bundled
                .canonicalize()
                .map_err(|e| format!("Failed to resolve bundled template path: {}", e));
        }
        let home_dir = dirs::home_dir().ok_or("Failed to get home dir")?;
        let local = home_dir.join(".hamuna").join("projects").join(id);
        if local.exists() && local.join("CLAUDE.md").exists() {
            return local
                .canonicalize()
                .map_err(|e| format!("Failed to resolve local template path: {}", e));
        }
        return Err(format!("Bundled template '{}' not found", id));
    }
    if let Some(p) = source_path.as_deref() {
        let src = PathBuf::from(p);
        if !src.exists() {
            return Err(format!("Template source not found: {}", p));
        }
        let home_dir = dirs::home_dir().ok_or("Failed to get home dir")?;
        let templates_dir = home_dir.join(".hamuna").join("templates");
        if !templates_dir.exists() {
            return Err("Templates directory does not exist".to_string());
        }
        let canon_templates = templates_dir
            .canonicalize()
            .map_err(|e| format!("Failed to resolve templates dir: {}", e))?;
        let canon_src = src
            .canonicalize()
            .map_err(|e| format!("Failed to resolve source path: {}", e))?;
        if !canon_src.starts_with(&canon_templates) {
            return Err("Source path must be inside ~/.hamuna/templates/".to_string());
        }
        // Return canonical path (not the original `src`) — closes the TOCTOU between
        // validation and consumption, since the caller will read from canon_src directly.
        return Ok(canon_src);
    }
    Err("Either template_id or source_path is required".to_string())
}

/// What the template owns vs. what the user owns.
#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TemplateManifest {
    /// Must match the directory name — a mismatch means the app is looking at
    /// the wrong template and every write would land in the wrong workspace.
    pub template_id: String,
    /// Paths (relative to the template root) that belong to the user. A path
    /// is user-owned when it equals an entry or lives under it, so `ops`
    /// covers `ops/state.json`.
    #[serde(default)]
    pub user_owned: Vec<String>,
    /// What the template used to ship and no longer does.
    #[serde(default)]
    pub removed: Vec<TemplateRemoval>,
}

/// A retirement the template declares.
///
/// Three forms, one rule: **we only remove what we can prove we shipped.**
///
/// - A whole file (`sha256`): the workspace copy still holds the exact bytes
///   the template used to ship. A copy the user edited no longer matches and
///   stays.
/// - A single line (`line`): the line in the file is byte-identical to the one
///   the template shipped. This is the only way a *user-owned* file can be
///   touched — a line the user reworded does not match and stays, and
///   everything else in the file is preserved byte for byte.
/// - A whole directory (`trees`): one digest per revision the template shipped
///   of the directory's file listing. A workspace copy whose digest matches is
///   byte-for-byte a directory we shipped and is removed whole; any added,
///   edited or missing file changes the digest and the directory stays.
///
/// New retirements normally need no manifest entry at all: the per-workspace
/// state records every file we wrote, so a path the template stops shipping is
/// retired automatically (see `remove_unshipped_state_files`). The manifest is
/// for workspaces that predate the state file and for line retirements.
#[derive(Debug, Clone, Deserialize, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct TemplateRemoval {
    /// Template-relative path. Only plain components — no `..`, no drive
    /// letter, no leading slash.
    pub path: String,
    /// sha256 (hex) of the file as the template shipped it.
    #[serde(default)]
    pub sha256: Option<String>,
    /// The exact line the template shipped.
    #[serde(default)]
    pub line: Option<String>,
    /// Directory retirement: digests of the shipped revisions of `path`.
    #[serde(default)]
    pub trees: Option<Vec<String>>,
}

impl TemplateManifest {
    /// Read the manifest from a template directory.
    pub fn read(template_dir: &Path) -> Result<Self, String> {
        let path = template_dir.join(TEMPLATE_MANIFEST_FILE);
        let raw = fs::read_to_string(&path)
            .map_err(|e| format!("Template manifest unreadable at {}: {e}", path.display()))?;
        let manifest: TemplateManifest = serde_json::from_str(&raw)
            .map_err(|e| format!("Template manifest malformed at {}: {e}", path.display()))?;
        Ok(manifest)
    }

    /// Is this template-relative path the user's?
    pub fn is_user_owned(&self, rel_path: &str) -> bool {
        self.user_owned.iter().any(|entry| {
            let entry = entry.trim().trim_matches('/');
            if entry.is_empty() {
                return false;
            }
            rel_path == entry || rel_path.starts_with(&format!("{entry}/"))
        })
    }
}

/// Per-file bookkeeping: what we wrote, and whether the user has taken over.
#[derive(Debug, Clone, PartialEq, Eq, Deserialize, Serialize)]
struct TemplateFileState {
    /// sha256 of the content we last wrote.
    hash: String,
    /// The workspace path is a directory / symlink instead of a regular file
    /// (or a retired path we could not prove we shipped): never overwritten and
    /// never deleted. Content edits do NOT set this — template-owned files
    /// converge regardless and the replaced copy is backed up.
    #[serde(default)]
    user_modified: bool,
    /// Size + mtime (ns) of the template source when `hash` was computed.
    /// Matching stamps let the next converge trust `hash` instead of re-reading
    /// the file — the template is 45MB across ~2200 files and every sidecar
    /// boot used to re-hash all of it. `0` = unknown (never reused).
    #[serde(default)]
    template_size: u64,
    #[serde(default)]
    template_mtime_ns: u64,
    /// Size + mtime (ns) of the workspace copy right after we last converged it.
    /// Matching stamps + `hash` prove the copy still holds `hash` bytes.
    #[serde(default)]
    workspace_size: u64,
    #[serde(default)]
    workspace_mtime_ns: u64,
}

/// Identity of a file version without reading it: (size, mtime in ns).
/// `mtime_ns == 0` means the platform could not report mtime — callers must
/// treat that as "unknown" and not cache against it.
fn file_stamp(meta: &fs::Metadata) -> (u64, u64) {
    let mtime_ns = meta
        .modified()
        .ok()
        .and_then(|t| t.duration_since(std::time::UNIX_EPOCH).ok())
        .map(|d| d.as_nanos() as u64)
        .unwrap_or(0);
    (meta.len(), mtime_ns)
}

/// Per-workspace convergence state.
#[derive(Debug, Clone, Default, PartialEq, Eq, Deserialize, Serialize)]
struct TemplateSyncState {
    #[serde(default)]
    template_id: String,
    #[serde(default)]
    files: BTreeMap<String, TemplateFileState>,
}

/// What a converge did.
#[derive(Debug, Clone, Default)]
pub struct TemplateSyncReport {
    pub template_id: String,
    /// Files that did not exist in the workspace and now do.
    pub added: Vec<String>,
    /// Files that existed with stale content and now carry the template's.
    pub updated: Vec<String>,
    /// Files the template retired and we removed.
    pub removed: Vec<String>,
    /// Files a retired line was taken out of.
    pub lines_removed: Vec<String>,
    /// Files the user owns — never touched.
    pub user_owned: Vec<String>,
    /// Files the user edited after we wrote them — left alone.
    pub user_modified: Vec<String>,
    /// Files already identical to the template.
    pub unchanged: usize,
}

impl TemplateSyncReport {
    /// Did this converge change anything?
    pub fn changed(&self) -> bool {
        !self.added.is_empty()
            || !self.updated.is_empty()
            || !self.removed.is_empty()
            || !self.lines_removed.is_empty()
    }
}

/// Walk a template directory and collect the relative paths of its files.
///
/// Symlinks are skipped: a template that ships one is either a broken
/// packaging artifact or an escape hatch out of the template root, and
/// neither should be copied into a workspace.
///
/// The manifest is skipped too — it describes the template, it is not part of
/// what the template ships into a workspace.
pub fn list_template_files_rel(src: &Path) -> std::io::Result<Vec<PathBuf>> {
    fn walk(root: &Path, dir: &Path, out: &mut Vec<PathBuf>) -> std::io::Result<()> {
        for entry in fs::read_dir(dir)? {
            let entry = entry?;
            let name = entry.file_name();
            if name == ".git" || name == "node_modules" || name == TEMPLATE_MANIFEST_FILE {
                continue;
            }
            let file_type = entry.file_type()?;
            if file_type.is_symlink() {
                continue;
            }
            let p = entry.path();
            if file_type.is_dir() {
                walk(root, &p, out)?;
            } else if let Ok(rel) = p.strip_prefix(root) {
                out.push(rel.to_path_buf());
            }
        }
        Ok(())
    }
    let mut out = Vec::new();
    walk(src, src, &mut out)?;
    Ok(out)
}

/// sha256 of a file's bytes, hex encoded.
fn hash_file(path: &Path) -> Result<String, String> {
    let bytes = fs::read(path).map_err(|e| format!("Cannot read {}: {e}", path.display()))?;
    Ok(hex_encode(&Sha256::digest(&bytes)))
}

/// Stable per-workspace key: the same workspace always maps to the same
/// state file and backup directory, whatever the machine's temp dir does.
fn workspace_key(workspace: &Path) -> String {
    let normalized =
        crate::workspace_path::normalize_workspace_path_identity(&workspace.to_string_lossy());
    let digest = Sha256::digest(normalized.as_bytes());
    hex_encode(&digest[..8])
}

fn state_path(state_root: &Path, workspace: &Path) -> PathBuf {
    state_root
        .join("template-state")
        .join(format!("{}.json", workspace_key(workspace)))
}

fn backup_dir(state_root: &Path, workspace: &Path) -> PathBuf {
    state_root
        .join("template-backups")
        .join(workspace_key(workspace))
}

fn read_state(state_root: &Path, workspace: &Path) -> TemplateSyncState {
    fs::read_to_string(state_path(state_root, workspace))
        .ok()
        .and_then(|raw| serde_json::from_str(&raw).ok())
        .unwrap_or_default()
}

fn write_state(
    state_root: &Path,
    workspace: &Path,
    state: &TemplateSyncState,
) -> Result<(), String> {
    let path = state_path(state_root, workspace);
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Cannot create {}: {e}", parent.display()))?;
    }
    // Compact: the only reader is read_state above. Pretty-printing doubled the
    // size (400KB → 190KB for sino) and paid an extra serialize on every boot.
    let raw = serde_json::to_string(state)
        .map_err(|e| format!("Cannot serialize template state: {e}"))?;
    write_atomic(&path, raw.as_bytes())
}

/// Write a file so a reader never sees a half-written version.
fn write_atomic(path: &Path, bytes: &[u8]) -> Result<(), String> {
    let file_name = path
        .file_name()
        .map(|name| name.to_string_lossy().to_string())
        .unwrap_or_else(|| "file".to_string());
    // Keep the original name in the temp name: two different sources must not
    // collapse onto one temp path (`foo.md` and `foo` would both become
    // `foo.tmp`).
    let tmp = path.with_file_name(format!(".{file_name}.tmp{}", std::process::id()));
    if let Some(parent) = path.parent() {
        fs::create_dir_all(parent)
            .map_err(|e| format!("Cannot create {}: {e}", parent.display()))?;
    }
    fs::write(&tmp, bytes).map_err(|e| format!("Cannot write {}: {e}", tmp.display()))?;
    fs::rename(&tmp, path).map_err(|e| {
        let _ = fs::remove_file(&tmp);
        format!("Cannot replace {}: {e}", path.display())
    })
}

/// Keep the version we are about to overwrite — the workspace may have been
/// edited by hand and we cannot always tell (a workspace created before this
/// feature has no state file, so "stale template" and "user edit" look the
/// same). The backup is the difference between "your edit is gone" and "your
/// edit is one directory away".
///
/// The file name carries a content-hash suffix so a later upgrade does not
/// clobber an earlier backup — otherwise a user edit captured on upgrade N is
/// silently overwritten by the template version captured on upgrade N+1.
/// Identical copies are not rewritten (no mtime churn).
fn backup_existing(state_root: &Path, workspace: &Path, rel_path: &str) {
    let dir = backup_dir(state_root, workspace);
    let source = workspace.join(rel_path);
    let Ok(hash) = hash_file(&source) else {
        return;
    };
    let target = dir.join(format!("{}.{}.bak", rel_path, &hash[..8]));
    if target.exists() {
        return;
    }
    if let Some(parent) = target.parent() {
        if let Err(e) = fs::create_dir_all(parent) {
            ulog_warn!(
                "[template-sync] cannot create backup dir {}: {e}",
                parent.display()
            );
            return;
        }
    }
    if let Err(e) = fs::copy(&source, &target) {
        ulog_warn!(
            "[template-sync] cannot back up {} to {}: {e}",
            source.display(),
            target.display()
        );
    }
}

/// Copy the template's version of a file into the workspace.
fn install_template_file(source: &Path, target: &Path) -> Result<(), String> {
    let bytes = fs::read(source).map_err(|e| format!("Cannot read {}: {e}", source.display()))?;
    write_atomic(target, &bytes)
}

/// A template-relative path that can only name something inside the workspace.
///
/// Judged by **component**, not by string shape: `Path::join` silently drops
/// the base when the second half is absolute — `workspace.join("C:\\x")` lands
/// outside the workspace without an error — and `..` walks one level up. A
/// manifest can come from the user's own template directory, so this is the
/// boundary that keeps the removal channel inside the workspace.
fn validate_relative_template_path(rel: &str) -> Result<PathBuf, String> {
    let path = Path::new(rel);
    if path.as_os_str().is_empty() {
        return Err("Removal path is empty".to_string());
    }
    let mut out = PathBuf::new();
    for component in path.components() {
        match component {
            Component::Normal(part) => out.push(part),
            Component::CurDir | Component::ParentDir => {
                return Err(format!(
                    "Removal path must not contain '.' or '..': {}",
                    rel
                ));
            }
            Component::Prefix(_) | Component::RootDir => {
                return Err(format!("Removal path must be relative: {}", rel));
            }
        }
    }
    Ok(out)
}

/// Retire what the template no longer ships.
///
/// Two forms, one rule: we only remove what we can **prove** we shipped.
///
/// - A whole file: the workspace copy still holds the exact bytes the
///   template used to ship (the manifest's hash), or the state file remembers
///   that we wrote it and the user never took over. Either witness is enough.
/// - A single line: the line in the file is byte-identical to the one the
///   template shipped. A line the user reworded does not match and stays.
///
/// Everything else stays, and says so in the report: a retired file the user
/// had touched is listed under `user_modified`, not silently dropped.
fn apply_removals(
    workspace: &Path,
    template_dir: &Path,
    manifest: &TemplateManifest,
    previous: &TemplateSyncState,
    state_root: &Path,
    shipped: &BTreeSet<String>,
    report: &mut TemplateSyncReport,
) {
    for removal in &manifest.removed {
        let rel = match validate_relative_template_path(&removal.path) {
            Ok(rel) => rel,
            Err(e) => {
                ulog_warn!("[template-sync] ignoring removal entry: {}", e);
                continue;
            }
        };
        let rel_path = rel.to_string_lossy().replace('\\', "/");

        // Already decided by the state-backed pass (or an earlier entry): do
        // not report the same path twice.
        if report.removed.contains(&rel_path) || report.user_modified.contains(&rel_path) {
            continue;
        }

        match (&removal.sha256, &removal.line, &removal.trees) {
            (Some(sha256), None, None) => {
                // The template still ships this file → the entry is stale. The
                // template wins: a file the template has is a file the
                // workspace gets.
                if shipped.contains(&rel_path) {
                    ulog_warn!(
                        "[template-sync] removal entry {} is still shipped by the template — skipped",
                        rel_path
                    );
                    continue;
                }
                // A user-owned path is never deleted — the ledger lives there.
                // Only the line form may touch a user-owned file, and only to
                // take out a line that is byte-identical to the template's.
                if manifest.is_user_owned(&rel_path) {
                    report.user_owned.push(rel_path);
                    continue;
                }
                remove_retired_file(
                    workspace, previous, state_root, &rel, &rel_path, sha256, report,
                );
            }
            (None, Some(line), None) => {
                // Same check, one level down: the template still shipping this
                // line means the entry is stale.
                if template_line_survives(template_dir, &rel, line) {
                    ulog_warn!(
                        "[template-sync] removal entry {} is still shipped by the template — skipped",
                        rel_path
                    );
                    continue;
                }
                retire_line_in_file(workspace, state_root, &rel, &rel_path, line, report);
            }
            (None, None, Some(trees)) => {
                if trees.is_empty() {
                    ulog_warn!(
                        "[template-sync] removal entry {} has an empty trees list — skipped",
                        rel_path
                    );
                    continue;
                }
                // The template shipping anything under this directory means
                // the entry is stale.
                let prefix = format!("{rel_path}/");
                if shipped
                    .iter()
                    .any(|p| p == &rel_path || p.starts_with(&prefix))
                {
                    ulog_warn!(
                        "[template-sync] removal entry {} is still shipped by the template — skipped",
                        rel_path
                    );
                    continue;
                }
                if manifest.is_user_owned(&rel_path) {
                    report.user_owned.push(rel_path);
                    continue;
                }
                remove_retired_tree(workspace, state_root, &rel, &rel_path, trees, report);
            }
            _ => {
                ulog_warn!(
                    "[template-sync] removal entry {} needs exactly one of sha256 / line / trees — skipped",
                    rel_path
                );
            }
        }
    }
}

/// Does the template's current version still carry this exact line?
fn template_line_survives(template_dir: &Path, rel: &Path, line: &str) -> bool {
    let Ok(bytes) = fs::read(template_dir.join(rel)) else {
        return false;
    };
    let Ok(content) = String::from_utf8(bytes) else {
        return false;
    };
    content
        .split_inclusive('\n')
        .any(|piece| strip_line_ending(piece) == line)
}

/// The line's content without its terminator.
fn strip_line_ending(piece: &str) -> &str {
    let body = piece.strip_suffix('\n').unwrap_or(piece);
    body.strip_suffix('\r').unwrap_or(body)
}

/// Delete a retired file — but only the one we can prove we shipped.
fn remove_retired_file(
    workspace: &Path,
    previous: &TemplateSyncState,
    state_root: &Path,
    rel: &Path,
    rel_path: &str,
    sha256: &str,
    report: &mut TemplateSyncReport,
) {
    let target = workspace.join(rel);
    // `symlink_metadata` — it does NOT follow links (CLAUDE.md red line:
    // `Path::exists()` follows links and reports false for a broken one).
    let Ok(meta) = fs::symlink_metadata(&target) else {
        return; // nothing there — nothing to retire
    };
    // A directory or a link where the template had a file: the user put
    // something there on purpose. Not ours to remove.
    if meta.is_dir() || meta.file_type().is_symlink() {
        report.user_modified.push(rel_path.to_string());
        return;
    }
    let Ok(current_hash) = hash_file(&target) else {
        return;
    };

    // Ownership. The state file is the first witness: it remembers what we
    // wrote and whether the user took over. The manifest's hash is the
    // second: it covers a workspace whose copy is a revision we no longer
    // ship, and a workspace created before the state file existed.
    let ours = match previous.files.get(rel_path) {
        Some(state) if state.user_modified => false,
        Some(state) if state.hash == current_hash => true,
        // We wrote it and the workspace differs: the user changed it.
        Some(_) => false,
        None => current_hash == sha256,
    };

    if !ours {
        report.user_modified.push(rel_path.to_string());
        return;
    }

    backup_existing(state_root, workspace, rel_path);
    match fs::remove_file(&target) {
        Ok(()) => {
            report.removed.push(rel_path.to_string());
            ulog_info!("[template-sync] removed retired file {}", rel_path);
        }
        Err(e) => ulog_warn!("[template-sync] cannot remove {}: {e}", target.display()),
    }
}

/// Deterministic digest of a directory's file listing: sorted
/// `<relative-path>\0<file-sha256>\n` lines hashed with sha256.
///
/// A symlink inside the directory makes the digest fail — a link can point
/// anywhere, so a tree containing one is not "the exact bytes we shipped".
fn tree_digest(root: &Path) -> Result<String, String> {
    fn walk(root: &Path, dir: &Path, out: &mut Vec<(String, String)>) -> Result<(), String> {
        let entries = fs::read_dir(dir)
            .map_err(|e| format!("Cannot read {}: {e}", dir.display()))?;
        for entry in entries {
            let entry = entry.map_err(|e| format!("Cannot read {}: {e}", dir.display()))?;
            let path = entry.path();
            // symlink_metadata: do NOT follow links.
            let meta = fs::symlink_metadata(&path)
                .map_err(|e| format!("Cannot stat {}: {e}", path.display()))?;
            if meta.file_type().is_symlink() {
                return Err(format!("{} is a symlink — not provable", path.display()));
            }
            if meta.is_dir() {
                walk(root, &path, out)?;
            } else if meta.is_file() {
                let rel = path
                    .strip_prefix(root)
                    .unwrap_or(&path)
                    .to_string_lossy()
                    .replace('\\', "/");
                out.push((rel, hash_file(&path)?));
            }
        }
        Ok(())
    }

    let mut entries = Vec::new();
    walk(root, root, &mut entries)?;
    entries.sort_by(|a, b| a.0.cmp(&b.0));
    let mut payload = String::new();
    for (rel, hash) in entries {
        payload.push_str(&rel);
        payload.push('\0');
        payload.push_str(&hash);
        payload.push('\n');
    }
    Ok(hex_encode(&Sha256::digest(payload.as_bytes())))
}

/// Delete a retired directory — only when it is byte-for-byte a revision the
/// template shipped (its tree digest matches one of the manifest's `trees`).
fn remove_retired_tree(
    workspace: &Path,
    state_root: &Path,
    rel: &Path,
    rel_path: &str,
    trees: &[String],
    report: &mut TemplateSyncReport,
) {
    let target = workspace.join(rel);
    let Ok(meta) = fs::symlink_metadata(&target) else {
        return; // nothing there — nothing to retire
    };
    if !meta.is_dir() || meta.is_symlink() {
        report.user_modified.push(rel_path.to_string());
        return;
    }
    let Ok(digest) = tree_digest(&target) else {
        report.user_modified.push(rel_path.to_string());
        return;
    };
    if !trees.iter().any(|shipped_tree| shipped_tree == &digest) {
        report.user_modified.push(rel_path.to_string());
        return;
    }

    // Capture every file before the directory goes, same as a file retirement.
    for file in list_template_files_rel(&target).unwrap_or_default() {
        let nested = format!("{rel_path}/{}", file.to_string_lossy().replace('\\', "/"));
        backup_existing(state_root, workspace, &nested);
    }
    match fs::remove_dir_all(&target) {
        Ok(()) => {
            report.removed.push(rel_path.to_string());
            ulog_info!("[template-sync] removed retired directory {}", rel_path);
        }
        Err(e) => ulog_warn!("[template-sync] cannot remove {}: {e}", target.display()),
    }
}

/// Retire files the template used to ship and no longer does, using the
/// per-workspace state as the proof of ownership.
///
/// The manifest's `removed` list is manual and per-file; the state records
/// every file we wrote with its hash, so a template deletion (a whole skill
/// directory included) converges without anyone hand-listing hashes. Same
/// witness rule as `remove_retired_file`: only the copy whose bytes still
/// match what we last wrote is removed; a user edit stays.
fn remove_unshipped_state_files(
    workspace: &Path,
    manifest: &TemplateManifest,
    previous: &TemplateSyncState,
    state_root: &Path,
    shipped: &BTreeSet<String>,
    report: &mut TemplateSyncReport,
) {
    for (rel_path, state) in &previous.files {
        if shipped.contains(rel_path) || manifest.is_user_owned(rel_path) {
            continue;
        }
        // No hash means the last converge recorded a directory/symlink
        // conflict — the path is the user's, not a file we wrote.
        if state.user_modified || state.hash.is_empty() {
            continue;
        }
        let Ok(rel) = validate_relative_template_path(rel_path) else {
            ulog_warn!(
                "[template-sync] ignoring unshipped state path {}: invalid path",
                rel_path
            );
            continue;
        };
        remove_retired_file(
            workspace,
            previous,
            state_root,
            &rel,
            rel_path,
            &state.hash,
            report,
        );
    }
}

/// Remove directories left empty by a retirement (a removed skill directory
/// whose files were all ours). Stops at the first non-empty directory and
/// never removes the workspace itself.
fn prune_empty_parents(workspace: &Path, rel_path: &str) {
    let mut current = match Path::new(rel_path).parent() {
        Some(parent) if !parent.as_os_str().is_empty() => parent.to_path_buf(),
        _ => return,
    };
    while !current.as_os_str().is_empty() {
        let dir = workspace.join(&current);
        let Ok(meta) = fs::symlink_metadata(&dir) else {
            break;
        };
        if !meta.is_dir() || meta.is_symlink() {
            break;
        }
        match fs::read_dir(&dir) {
            Ok(mut entries) => {
                if entries.next().is_some() {
                    break;
                }
            }
            Err(_) => break,
        }
        if fs::remove_dir(&dir).is_err() {
            break;
        }
        match current.parent() {
            Some(parent) if !parent.as_os_str().is_empty() => current = parent.to_path_buf(),
            _ => break,
        }
    }
}

/// Take one retired line out of a file, keeping everything else.
///
/// The match is byte-exact (modulo the line terminator): a line the user
/// reworded does not match and stays. The rest of the file — including
/// anything the user wrote — is preserved byte for byte, line endings
/// included.
fn retire_line_in_file(
    workspace: &Path,
    state_root: &Path,
    rel: &Path,
    rel_path: &str,
    line: &str,
    report: &mut TemplateSyncReport,
) {
    let target = workspace.join(rel);
    let Ok(meta) = fs::symlink_metadata(&target) else {
        return;
    };
    if meta.is_dir() || meta.file_type().is_symlink() {
        return;
    }
    let Ok(bytes) = fs::read(&target) else {
        return;
    };
    // Not UTF-8 → we do not touch what we cannot read.
    let Ok(content) = String::from_utf8(bytes) else {
        return;
    };

    let pieces: Vec<&str> = content.split_inclusive('\n').collect();
    let kept: Vec<&str> = pieces
        .iter()
        .filter(|piece| strip_line_ending(piece) != line)
        .copied()
        .collect();
    if kept.len() == pieces.len() {
        return; // the line is not there — nothing to retire
    }

    let next = kept.concat();
    backup_existing(state_root, workspace, rel_path);
    if let Err(e) = write_atomic(&target, next.as_bytes()) {
        ulog_warn!("[template-sync] cannot rewrite {}: {e}", target.display());
        return;
    }
    report.lines_removed.push(rel_path.to_string());
    ulog_info!("[template-sync] retired a line in {}", rel_path);
}

/// Converge `workspace` onto `template_dir`.
///
/// Safe to call repeatedly: files already identical to the template are left
/// alone, files the user owns (`userOwned`) are never written, and every other
/// template-owned file converges onto the template — an edited copy is backed
/// up under `state_root` before being replaced.
pub fn sync_template_files(
    workspace: &Path,
    template_dir: &Path,
) -> Result<TemplateSyncReport, String> {
    let state_root = crate::app_dirs::hamuna_data_dir()
        .ok_or_else(|| "Cannot resolve ~/.hamuna to persist template state.".to_string())?;
    sync_template_files_with_state_root(workspace, template_dir, &state_root)
}

/// The converge itself, with the bookkeeping root injected.
///
/// The bookkeeping (state file, backups) lives under `state_root` — the app
/// home in production, a temp dir in tests. Injecting it keeps the unit tests
/// off the real `~/.hamuna`.
fn sync_template_files_with_state_root(
    workspace: &Path,
    template_dir: &Path,
    state_root: &Path,
) -> Result<TemplateSyncReport, String> {
    let manifest = TemplateManifest::read(template_dir)?;
    let previous = read_state(state_root, workspace);
    let mut files: BTreeMap<String, TemplateFileState> = BTreeMap::new();
    let mut report = TemplateSyncReport {
        template_id: manifest.template_id.clone(),
        ..Default::default()
    };

    let template_files = list_template_files_rel(template_dir)
        .map_err(|e| format!("Cannot walk template {}: {e}", template_dir.display()))?;
    // What the template ships, as workspace-relative paths. The removal
    // channel consults it: a path the template still ships is not retired.
    let shipped: BTreeSet<String> = template_files
        .iter()
        .map(|rel| rel.to_string_lossy().replace('\\', "/"))
        .collect();

    for rel in template_files {
        let rel_path = rel.to_string_lossy().replace('\\', "/");

        if manifest.is_user_owned(&rel_path) {
            report.user_owned.push(rel_path);
            continue;
        }

        let source = template_dir.join(&rel);
        let target = workspace.join(&rel);
        let prev = previous.files.get(&rel_path);
        let source_stamp = fs::metadata(&source).map(|m| file_stamp(&m)).unwrap_or((0, 0));

        // Reuse the previous hash when the template file's stat stamp is
        // unchanged since we recorded it. Stat-miss (same size + coarse mtime
        // on a second edit) only costs a stale copy until the next mtime tick —
        // the same trade git's index makes.
        let bundled_hash = match prev {
            Some(p) if !p.user_modified
                && !p.hash.is_empty()
                && p.template_mtime_ns != 0
                && p.template_size == source_stamp.0
                && p.template_mtime_ns == source_stamp.1 =>
            {
                p.hash.clone()
            }
            _ => hash_file(&source)?,
        };

        // `symlink_metadata` — it does NOT follow links (CLAUDE.md red line:
        // `Path::exists()` follows links and reports false for a broken one, so
        // the write would then fail in a confusing way).
        let existing = fs::symlink_metadata(&target);
        let mut workspace_stamp = (0, 0);
        let current_hash = match &existing {
            // A directory where the template has a file: not ours to resolve.
            // A symlink where the template has a file: the user pointed it
            // somewhere on purpose — replacing it would destroy that intent
            // and could write through it.
            Ok(meta) if meta.is_dir() || meta.is_symlink() => {
                report.user_modified.push(rel_path.clone());
                files.insert(
                    rel_path,
                    TemplateFileState {
                        hash: String::new(),
                        user_modified: true,
                        template_size: source_stamp.0,
                        template_mtime_ns: source_stamp.1,
                        workspace_size: 0,
                        workspace_mtime_ns: 0,
                    },
                );
                continue;
            }
            Ok(meta) => {
                workspace_stamp = file_stamp(meta);
                match prev {
                    Some(p) if !p.user_modified
                        && !p.hash.is_empty()
                        && p.workspace_mtime_ns != 0
                        && p.workspace_size == workspace_stamp.0
                        && p.workspace_mtime_ns == workspace_stamp.1 =>
                    {
                        Some(p.hash.clone())
                    }
                    _ => Some(hash_file(&target)?),
                }
            }
            Err(_) => None,
        };

        match current_hash {
            None => {
                install_template_file(&source, &target)?;
                let after = fs::symlink_metadata(&target).map(|m| file_stamp(&m)).unwrap_or((0, 0));
                report.added.push(rel_path.clone());
                files.insert(
                    rel_path,
                    TemplateFileState {
                        hash: bundled_hash,
                        user_modified: false,
                        template_size: source_stamp.0,
                        template_mtime_ns: source_stamp.1,
                        workspace_size: after.0,
                        workspace_mtime_ns: after.1,
                    },
                );
            }
            Some(current) if current == bundled_hash => {
                report.unchanged += 1;
                files.insert(
                    rel_path,
                    TemplateFileState {
                        hash: bundled_hash,
                        user_modified: false,
                        template_size: source_stamp.0,
                        template_mtime_ns: source_stamp.1,
                        workspace_size: workspace_stamp.0,
                        workspace_mtime_ns: workspace_stamp.1,
                    },
                );
            }
            Some(_) => {
                // Template-owned path (not in `userOwned`): the template is the
                // contract, so an upgrade must reach it even if the workspace
                // copy was edited by the user or by the agent living there.
                // `userOwned` is the boundary for things that belong to the
                // user; everything else (CLAUDE.md, HEARTBEAT.md, skills) must
                // converge. Keep the replaced copy under template-backups.
                backup_existing(state_root, workspace, &rel_path);
                install_template_file(&source, &target)?;
                let after = fs::symlink_metadata(&target).map(|m| file_stamp(&m)).unwrap_or((0, 0));
                report.updated.push(rel_path.clone());
                files.insert(
                    rel_path,
                    TemplateFileState {
                        hash: bundled_hash,
                        user_modified: false,
                        template_size: source_stamp.0,
                        template_mtime_ns: source_stamp.1,
                        workspace_size: after.0,
                        workspace_mtime_ns: after.1,
                    },
                );
            }
        }
    }

    // Retire what the template no longer ships. Runs after the add/update
    // loop so the removals land on the workspace as it is now. The state pass
    // is automatic (covers any dropped file or skill directory); the manifest
    // pass covers workspaces with no state yet, line retirements in user-owned
    // files, and directories backfilled as tree digests.
    remove_unshipped_state_files(
        workspace, &manifest, &previous, state_root, &shipped, &mut report,
    );
    apply_removals(
        workspace,
        template_dir,
        &manifest,
        &previous,
        state_root,
        &shipped,
        &mut report,
    );
    for rel_path in &report.removed {
        prune_empty_parents(workspace, rel_path);
    }

    // Every sidecar boot converges before spawn, and a clean converge (the
    // common case) produces byte-identical bookkeeping. Rewriting 400KB of
    // pretty JSON + tmp/rename on every unrelated sidecar start was ~a third
    // of the warm-sync cost and ran under the global sidecar manager lock.
    let next_state = TemplateSyncState {
        template_id: manifest.template_id.clone(),
        files,
    };
    if next_state != previous {
        write_state(state_root, workspace, &next_state)?;
    }

    if report.changed() {
        ulog_info!(
            "[template-sync] {} converged: +{} ~{} -{} (user-owned {}, user-modified {})",
            manifest.template_id,
            report.added.len(),
            report.updated.len(),
            report.removed.len(),
            report.user_owned.len(),
            report.user_modified.len()
        );
        for path in &report.added {
            ulog_info!("[template-sync] added {}", path);
        }
        for path in &report.updated {
            ulog_info!("[template-sync] updated {}", path);
        }
        for path in &report.removed {
            ulog_info!("[template-sync] removed {}", path);
        }
    }

    Ok(report)
}

/// The template id of a workspace, according to the project registry.
///
/// Only built-in templates have a template to converge to; a workspace the
/// user made from their own folder — or from one of their own templates —
/// belongs to the user and is never touched.
pub fn workspace_template_id(workspace: &Path) -> Option<String> {
    let home = crate::app_dirs::hamuna_data_dir()?;
    let path = home.join("projects.json");
    let raw = fs::read_to_string(path).ok()?;
    let projects: Vec<serde_json::Value> =
        serde_json::from_str(crate::utils::bom::strip_bom(&raw)).ok()?;

    let wanted =
        crate::workspace_path::normalize_workspace_path_identity(&workspace.to_string_lossy());

    for project in projects {
        let Some(project_path) = project.get("path").and_then(|v| v.as_str()) else {
            continue;
        };
        let normalized = crate::workspace_path::normalize_workspace_path_identity(project_path);
        if normalized != wanted {
            continue;
        }
        // A user template is the user's content — the app must not overwrite it.
        let source = project
            .get("templateSource")
            .and_then(|v| v.as_str())
            .unwrap_or("");
        if source != "builtin" {
            return None;
        }
        let template_id = project.get("templateId").and_then(|v| v.as_str())?;
        let template_id = template_id.trim();
        if template_id.is_empty() {
            return None;
        }
        return Some(template_id.to_string());
    }
    None
}

/// Converge a workspace onto the template it was created from, if it has one.
///
/// Fail-open by design: a workspace that is not template-backed, a template
/// without a manifest, or any IO error must never keep a session from
/// starting. The agent can work with a slightly stale contract; it cannot
/// work with no session at all.
pub fn sync_workspace_template<R: Runtime>(
    app_handle: &AppHandle<R>,
    workspace: &Path,
) -> Option<TemplateSyncReport> {
    let template_id = workspace_template_id(workspace)?;
    let template_dir = match resolve_template_source(app_handle, Some(template_id.clone()), None) {
        Ok(dir) => dir,
        Err(e) => {
            // Previously swallowed by `.ok()?` — an unresolvable template
            // (packaging regression, renamed resource dir) made every converge
            // silently skip, and nobody could tell it apart from "up to date".
            ulog_warn!(
                "[template-sync] cannot resolve template {} for {}: {} — skipping converge",
                template_id,
                workspace.display(),
                e
            );
            return None;
        }
    };
    // A template without a manifest does not know which paths are the user's —
    // converging it would overwrite their notes. Skip instead of guessing.
    if !template_dir.join(TEMPLATE_MANIFEST_FILE).exists() {
        ulog_warn!(
            "[template-sync] template {} has no {} — skipping converge",
            template_id,
            TEMPLATE_MANIFEST_FILE
        );
        return None;
    }
    // Serialize converge per workspace. Two callers exist by design — the
    // startup sweep (sync_all_builtin_workspaces) and the pre-sidecar hook
    // (session_lifecycle) — and the state file is read-modify-write: without
    // this lock a sweep and a boot racing on the same workspace could each
    // read the old state and disagree about who owns a file.
    let Some(state_root) = crate::app_dirs::hamuna_data_dir() else {
        ulog_warn!("[template-sync] cannot resolve ~/.hamuna — skipping converge");
        return None;
    };
    let lock_path = workspace_lock_path(&state_root, workspace);
    let outcome = crate::utils::file_lock::with_file_lock_blocking(
        &lock_path,
        crate::utils::file_lock::FileLockOptions::default(),
        || {
            sync_template_files(workspace, &template_dir)
                .map_err(|e| std::io::Error::other(e))
                .map_err(crate::utils::file_lock::FileLockError::Io)
        },
    );
    match outcome {
        Ok(report) => Some(report),
        Err(e) => {
            ulog_warn!("[template-sync] converge failed for {}: {}", template_id, e);
            None
        }
    }
}

/// Converge **every** builtin-template workspace, once per app start.
///
/// The pre-sidecar converge only runs when a Sidecar boots. An upgrade is
/// installed while nothing is running, and a user may open the app, look at
/// the panel, and quit — the workspace would keep the old skills until the
/// next Chat. This sweep closes that window: at startup, every workspace
/// created from a builtin template is converged once. Idempotent (same
/// content-hash rules as the session path) and serialized by the same
/// per-workspace lock, so it can race a Sidecar boot safely.
///
/// Fail-open by contract: a missing registry, an unreadable workspace, or a
/// broken template must never block startup.
pub fn sync_all_builtin_workspaces<R: Runtime>(
    app_handle: &AppHandle<R>,
) -> Vec<TemplateSyncReport> {
    let Some(home) = crate::app_dirs::hamuna_data_dir() else {
        return Vec::new();
    };
    let Ok(raw) = fs::read_to_string(home.join("projects.json")) else {
        return Vec::new();
    };
    builtin_template_workspaces(&raw)
        .into_iter()
        .filter_map(|path| sync_workspace_template(app_handle, Path::new(&path)))
        .collect()
}

/// The project paths created from a builtin template, per the project
/// registry. Pure so the filtering is unit-testable without a running app.
///
/// `templateSource` must be exactly `builtin`: a workspace the user made from
/// their own folder or their own template is the user's content and must not
/// be converged. Entries without a path are skipped.
pub fn builtin_template_workspaces(projects_json: &str) -> Vec<String> {
    let Ok(projects) = serde_json::from_str::<Vec<serde_json::Value>>(crate::utils::bom::strip_bom(
        projects_json,
    )) else {
        return Vec::new();
    };
    projects
        .into_iter()
        .filter_map(|project| {
            let source = project.get("templateSource").and_then(|v| v.as_str());
            if source != Some("builtin") {
                return None;
            }
            project
                .get("path")
                .and_then(|v| v.as_str())
                .filter(|path| !path.trim().is_empty())
                .map(str::to_string)
        })
        .collect()
}

/// One lock directory per workspace identity, under the app home (never in
/// the workspace — it is often a git repo the user pushes).
fn workspace_lock_path(state_root: &Path, workspace: &Path) -> PathBuf {
    let identity =
        crate::workspace_path::normalize_workspace_path_identity(&workspace.to_string_lossy());
    let mut hasher = Sha256::new();
    hasher.update(identity.as_bytes());
    let digest = hex_encode(hasher.finalize().as_slice());
    state_root
        .join("locks")
        .join(format!("template-sync-{}.lock", &digest[..16]))
}

#[cfg(test)]
mod tests {
    use super::*;

    /// Startup sweep must touch only workspaces created from a **builtin**
    /// template. A user-made workspace (own folder, own template) is their
    /// content — converging it would overwrite their notes. BOM from the
    /// registry (Windows writers) must not silently yield an empty list.
    #[test]
    fn startup_sweep_selects_only_builtin_template_workspaces() {
        let registry = "\u{FEFF}[
            {\"path\":\"C:\\\\a\\\\sino\",\"templateId\":\"sino\",\"templateSource\":\"builtin\"},
            {\"path\":\"C:\\\\b\\\\user-made\",\"templateId\":\"mine\",\"templateSource\":\"user\"},
            {\"path\":\"C:\\\\c\\\\no-source\",\"templateId\":\"sino\"},
            {\"templateId\":\"sino\",\"templateSource\":\"builtin\"},
            {\"path\":\"  \",\"templateSource\":\"builtin\"}
        ]";
        assert_eq!(
            builtin_template_workspaces(registry),
            vec![r"C:\a\sino".to_string()]
        );
    }

    #[test]
    fn startup_sweep_tolerates_a_broken_registry() {
        assert!(builtin_template_workspaces("not json").is_empty());
        assert!(builtin_template_workspaces("{}").is_empty());
    }

    fn write(path: &Path, content: &str) {
        fs::create_dir_all(path.parent().unwrap()).unwrap();
        fs::write(path, content).unwrap();
    }

    fn template(dir: &Path, manifest: &str) {
        write(&dir.join(TEMPLATE_MANIFEST_FILE), manifest);
    }

    #[test]
    fn adds_files_the_workspace_is_missing() {
        // The exact shape of the bug this module exists for: the workspace was
        // created before `ops-direction` existed, so the skill the ops panel
        // names is simply not there.
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        template(
            &template_dir,
            r#"{"templateId":"sino","userOwned":["ops"]}"#,
        );
        write(
            &template_dir.join(".claude/skills/ops-direction/SKILL.md"),
            "direction",
        );
        write(&template_dir.join(".claude/rules/05-OPS.md"), "ops rules");
        write(&workspace.join(".claude/rules/05-OPS.md"), "old ops rules");
        fs::create_dir_all(&workspace).unwrap();

        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert_eq!(report.added, vec![".claude/skills/ops-direction/SKILL.md"]);
        assert_eq!(report.updated, vec![".claude/rules/05-OPS.md"]);
        assert_eq!(
            fs::read_to_string(workspace.join(".claude/skills/ops-direction/SKILL.md")).unwrap(),
            "direction"
        );
        assert_eq!(
            fs::read_to_string(workspace.join(".claude/rules/05-OPS.md")).unwrap(),
            "ops rules"
        );
    }

    #[test]
    fn never_writes_files_the_user_owns() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        template(
            &template_dir,
            r#"{"templateId":"sino","userOwned":["ops","memory",".claude/rules/03-USER.md"]}"#,
        );
        write(&template_dir.join("ops/state.json"), r#"{"topics":[]}"#);
        write(&template_dir.join("memory/topics/.gitkeep"), "");
        write(
            &template_dir.join(".claude/rules/03-USER.md"),
            "blank profile",
        );
        write(&workspace.join("ops/state.json"), r#"{"topics":["kept"]}"#);
        write(&workspace.join("memory/topics/.gitkeep"), "notes");
        write(&workspace.join(".claude/rules/03-USER.md"), "my profile");
        fs::create_dir_all(&workspace).unwrap();

        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert!(report.added.is_empty() && report.updated.is_empty());
        assert_eq!(
            fs::read_to_string(workspace.join("ops/state.json")).unwrap(),
            r#"{"topics":["kept"]}"#
        );
        assert_eq!(
            fs::read_to_string(workspace.join(".claude/rules/03-USER.md")).unwrap(),
            "my profile"
        );
    }

    #[test]
    fn overwrites_a_template_owned_file_the_user_edited_and_backs_it_up() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        template(&template_dir, r#"{"templateId":"sino"}"#);
        write(&template_dir.join("CLAUDE.md"), "v1");
        fs::create_dir_all(&workspace).unwrap();
        write(&workspace.join("CLAUDE.md"), "v1");

        // First converge: the workspace matches the template.
        sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        // The template moves on, and the workspace copy was edited (by the user
        // or by the agent writing its findings into the skill file). The
        // template is the contract: still converge, but keep the old copy.
        write(&template_dir.join("CLAUDE.md"), "v2");
        write(&workspace.join("CLAUDE.md"), "mine");

        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert_eq!(report.updated, vec!["CLAUDE.md"]);
        assert!(report.user_modified.is_empty());
        assert_eq!(
            fs::read_to_string(workspace.join("CLAUDE.md")).unwrap(),
            "v2"
        );
        let backups: Vec<PathBuf> = fs::read_dir(backup_dir(&state_root, &workspace))
            .unwrap()
            .map(|entry| entry.unwrap().path())
            .filter(|path| {
                path.file_name()
                    .and_then(|name| name.to_str())
                    .is_some_and(|name| name.starts_with("CLAUDE.md.") && name.ends_with(".bak"))
            })
            .collect();
        assert_eq!(backups.len(), 1);
        assert_eq!(fs::read_to_string(&backups[0]).unwrap(), "mine");

        // Later template revisions keep converging — and do not clobber the
        // backup that captured the user's edit.
        write(&template_dir.join("CLAUDE.md"), "v3");
        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();
        assert_eq!(report.updated, vec!["CLAUDE.md"]);
        assert_eq!(
            fs::read_to_string(workspace.join("CLAUDE.md")).unwrap(),
            "v3"
        );
        assert_eq!(fs::read_to_string(&backups[0]).unwrap(), "mine");
    }

    #[test]
    fn converges_a_stale_file_the_user_never_touched() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        template(&template_dir, r#"{"templateId":"sino"}"#);
        write(&template_dir.join("CLAUDE.md"), "v1");
        fs::create_dir_all(&workspace).unwrap();
        write(&workspace.join("CLAUDE.md"), "v1");

        sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        // Only the template moved.
        write(&template_dir.join("CLAUDE.md"), "v2");
        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert_eq!(report.updated, vec!["CLAUDE.md"]);
        assert_eq!(
            fs::read_to_string(workspace.join("CLAUDE.md")).unwrap(),
            "v2"
        );
    }

    #[test]
    fn never_deletes_workspace_files() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        template(&template_dir, r#"{"templateId":"sino"}"#);
        write(&template_dir.join("CLAUDE.md"), "v1");
        fs::create_dir_all(&workspace).unwrap();
        write(&workspace.join("CLAUDE.md"), "v1");
        write(&workspace.join("my-notes.md"), "mine");

        sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert!(workspace.join("my-notes.md").exists());
    }

    #[test]
    fn removes_a_file_the_template_no_longer_ships() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        fs::create_dir_all(&workspace).unwrap();

        // The template shipped this file; now it is retired.
        write(
            &template_dir.join(".claude/commands/BOOTSTRAP.md"),
            "bootstrap v1",
        );
        let sha = hash_file(&template_dir.join(".claude/commands/BOOTSTRAP.md")).unwrap();
        fs::remove_file(&template_dir.join(".claude/commands/BOOTSTRAP.md")).unwrap();
        template(
            &template_dir,
            &format!(
                r#"{{"templateId":"sino","removed":[{{"path":".claude/commands/BOOTSTRAP.md","sha256":"{}"}}]}}"#,
                sha
            ),
        );
        write(
            &workspace.join(".claude/commands/BOOTSTRAP.md"),
            "bootstrap v1",
        );

        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert_eq!(report.removed, vec![".claude/commands/BOOTSTRAP.md"]);
        assert!(!workspace.join(".claude/commands/BOOTSTRAP.md").exists());
    }

    #[test]
    fn keeps_a_retired_file_the_user_edited() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        fs::create_dir_all(&workspace).unwrap();

        write(
            &template_dir.join(".claude/commands/BOOTSTRAP.md"),
            "bootstrap v1",
        );
        let sha = hash_file(&template_dir.join(".claude/commands/BOOTSTRAP.md")).unwrap();
        fs::remove_file(&template_dir.join(".claude/commands/BOOTSTRAP.md")).unwrap();
        template(
            &template_dir,
            &format!(
                r#"{{"templateId":"sino","removed":[{{"path":".claude/commands/BOOTSTRAP.md","sha256":"{}"}}]}}"#,
                sha
            ),
        );
        // The user rewrote it. It no longer matches what the template shipped,
        // so it is theirs.
        write(&workspace.join(".claude/commands/BOOTSTRAP.md"), "mine");

        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert!(report.removed.is_empty());
        assert_eq!(report.user_modified, vec![".claude/commands/BOOTSTRAP.md"]);
        assert_eq!(
            fs::read_to_string(workspace.join(".claude/commands/BOOTSTRAP.md")).unwrap(),
            "mine"
        );
    }

    #[test]
    fn never_removes_a_file_the_user_owns() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        fs::create_dir_all(&workspace).unwrap();

        // The ledger is the user's. A manifest that asks for its removal is
        // refused — the hash matches and everything else would say "delete".
        template(
            &template_dir,
            r#"{"templateId":"sino","userOwned":["ops"],"removed":[{"path":"ops/state.json","sha256":"whatever"}]}"#,
        );
        write(&workspace.join("ops/state.json"), r#"{"topics":[]}"#);

        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert!(report.removed.is_empty());
        assert!(workspace.join("ops/state.json").exists());
    }

    #[test]
    fn refuses_a_removal_path_that_escapes_the_workspace() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        fs::create_dir_all(&workspace).unwrap();

        let outside = tmp.path().join("outside.md");
        fs::write(&outside, "secret").unwrap();
        template(
            &template_dir,
            r#"{"templateId":"sino","removed":[{"path":"../outside.md","sha256":"whatever"}]}"#,
        );

        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert!(report.removed.is_empty());
        assert!(outside.exists());
    }

    #[test]
    fn retires_a_line_the_template_no_longer_ships() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        fs::create_dir_all(&workspace).unwrap();

        // The template's current copy no longer carries the line.
        write(
            &template_dir.join(".claude/rules/03-USER.md"),
            "# USER.md\n\n- **账号名：**\n",
        );
        template(
            &template_dir,
            r#"{"templateId":"sino","userOwned":[".claude/rules/03-USER.md"],"removed":[{"path":".claude/rules/03-USER.md","line":"*首次使用跑 `/BOOTSTRAP`，一起填。*"}]}"#,
        );
        write(
            &workspace.join(".claude/rules/03-USER.md"),
            "# USER.md\n\n- **账号名：** 小王\n\n*首次使用跑 `/BOOTSTRAP`，一起填。*\n",
        );

        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert_eq!(report.lines_removed, vec![".claude/rules/03-USER.md"]);
        let content = fs::read_to_string(workspace.join(".claude/rules/03-USER.md")).unwrap();
        assert!(!content.contains("BOOTSTRAP"));
        // Everything else survives byte for byte.
        assert!(content.contains("- **账号名：** 小王"));
    }

    #[test]
    fn keeps_a_line_the_user_reworded() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        fs::create_dir_all(&workspace).unwrap();

        write(
            &template_dir.join(".claude/rules/03-USER.md"),
            "# USER.md\n",
        );
        template(
            &template_dir,
            r#"{"templateId":"sino","userOwned":[".claude/rules/03-USER.md"],"removed":[{"path":".claude/rules/03-USER.md","line":"*首次使用跑 `/BOOTSTRAP`，一起填。*"}]}"#,
        );
        write(
            &workspace.join(".claude/rules/03-USER.md"),
            "# USER.md\n\n我自己写的一行\n",
        );

        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert!(report.lines_removed.is_empty());
        let content = fs::read_to_string(workspace.join(".claude/rules/03-USER.md")).unwrap();
        assert!(content.contains("我自己写的一行"));
    }

    #[test]
    fn a_second_converge_changes_nothing() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        template(&template_dir, r#"{"templateId":"sino"}"#);
        write(&template_dir.join("CLAUDE.md"), "v1");
        write(&template_dir.join(".claude/skills/a/SKILL.md"), "a");
        fs::create_dir_all(&workspace).unwrap();

        sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();
        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert!(!report.changed());
        assert_eq!(report.unchanged, 2);
    }

    #[test]
    fn user_owned_paths_match_on_components_not_string_prefixes() {
        let manifest = TemplateManifest {
            template_id: "sino".to_string(),
            user_owned: vec!["ops".to_string()],
            removed: Vec::new(),
        };
        assert!(manifest.is_user_owned("ops"));
        assert!(manifest.is_user_owned("ops/state.json"));
        assert!(!manifest.is_user_owned("opsx/state.json"));
        assert!(!manifest.is_user_owned("CLAUDE.md"));
    }

    /// The templates the app ships must declare their own id — a mismatch
    /// means the converge is looking at the wrong template.
    #[test]
    fn shipped_templates_declare_a_matching_id() {
        let repo = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("..")
            .join("agent-templates");
        for id in ["sino", "mino"] {
            let dir = repo.join(id);
            assert!(dir.is_dir(), "missing shipped template {}", id);
            let manifest = TemplateManifest::read(&dir).unwrap();
            assert_eq!(manifest.template_id, id);
            // The repo filter and the journal are the user's. Overwriting
            // `.gitignore` would silently drop a line the user added (and
            // possibly the one that keeps credentials out of the repo);
            // overwriting `memory/` would wipe the agent's own journal.
            assert!(
                manifest.is_user_owned(".gitignore"),
                "{} must leave .gitignore alone",
                id
            );
            assert!(
                manifest.is_user_owned("memory"),
                "{} must leave memory/ alone",
                id
            );
        }
        // The ledger is the user's — the App's ops store is its only writer.
        let sino = TemplateManifest::read(&repo.join("sino")).unwrap();
        assert!(sino.is_user_owned("ops/state.json"));
    }

    /// The regression this whole module exists for: a workspace created
    /// before `ops-direction` existed must receive that skill, and the
    /// ledger it already has must stay exactly as it was.
    #[test]
    fn the_shipped_sino_template_gives_the_missing_skill_and_keeps_the_ledger() {
        let template_dir = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("..")
            .join("agent-templates")
            .join("sino");
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let workspace = tmp.path().join("workspace");

        // A workspace from before the skill existed: the ops skills it did
        // have are there, `ops-direction` is not.
        fs::create_dir_all(workspace.join(".claude/skills/ops-topic")).unwrap();
        fs::write(workspace.join(".claude/skills/ops-topic/SKILL.md"), "topic").unwrap();
        fs::create_dir_all(workspace.join("ops")).unwrap();
        fs::write(workspace.join("ops/state.json"), r#"{"stateVersion":1}"#).unwrap();

        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert!(report
            .added
            .contains(&".claude/skills/ops-direction/SKILL.md".to_string()));
        assert!(workspace
            .join(".claude/skills/ops-direction/SKILL.md")
            .exists());
        // The ledger is the user's — the converge must not have touched it.
        assert_eq!(
            fs::read_to_string(workspace.join("ops/state.json")).unwrap(),
            r#"{"stateVersion":1}"#
        );
    }

    /// The wizard is the only cold-start path — the slash command that used
    /// to be the second one has to be gone, and gone from existing workspaces
    /// too (which is what the manifest's removal list is for).
    #[test]
    fn the_sino_template_retires_the_bootstrap_command() {
        let repo = Path::new(env!("CARGO_MANIFEST_DIR"))
            .join("..")
            .join("agent-templates")
            .join("sino");
        let manifest = TemplateManifest::read(&repo).unwrap();

        assert!(!repo.join(".claude/commands/BOOTSTRAP.md").exists());
        let retired = manifest
            .removed
            .iter()
            .find(|entry| entry.path == ".claude/commands/BOOTSTRAP.md")
            .expect("the bootstrap command must be listed as retired");
        assert!(retired.sha256.is_some(), "a file retirement needs its hash");

        // Every retired line is one the template no longer ships — a stale
        // entry would fight the template on every converge.
        for entry in &manifest.removed {
            if let Some(line) = &entry.line {
                assert!(
                    !template_line_survives(&repo, Path::new(&entry.path), line),
                    "stale retirement in {}",
                    entry.path
                );
            }
        }

        // A retired directory must not still have shipped files under it, and
        // a tree-digest entry without digests would silently do nothing.
        let shipped: Vec<String> = list_template_files_rel(&repo)
            .unwrap()
            .iter()
            .map(|rel| rel.to_string_lossy().replace('\\', "/"))
            .collect();
        for entry in &manifest.removed {
            if let Some(trees) = &entry.trees {
                assert!(!trees.is_empty(), "empty trees retirement in {}", entry.path);
                let prefix = format!("{}/", entry.path);
                assert!(
                    !shipped
                        .iter()
                        .any(|rel| rel == &entry.path || rel.starts_with(&prefix)),
                    "stale tree retirement in {}",
                    entry.path
                );
            }
        }
    }

    /// A skill directory the template drops converges away on the next sync
    /// without anyone listing its files in the manifest: the per-workspace
    /// state remembers every file we wrote.
    #[test]
    fn retires_a_deleted_skill_directory_from_state() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        template(&template_dir, r#"{"templateId":"sino"}"#);
        write(&template_dir.join(".claude/skills/old/SKILL.md"), "old skill");
        write(&template_dir.join(".claude/skills/old/refs/a.md"), "ref a");
        write(&template_dir.join(".claude/skills/keep/SKILL.md"), "keep");
        fs::create_dir_all(&workspace).unwrap();

        sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();
        // The template drops the whole skill.
        fs::remove_dir_all(template_dir.join(".claude/skills/old")).unwrap();

        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert!(report
            .removed
            .contains(&".claude/skills/old/SKILL.md".to_string()));
        assert!(report
            .removed
            .contains(&".claude/skills/old/refs/a.md".to_string()));
        assert!(!workspace.join(".claude/skills/old").exists());
        assert!(workspace.join(".claude/skills/keep/SKILL.md").exists());

        let third =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();
        assert!(!third.changed());
    }

    /// Same rule as any retirement: the copy the user edited is theirs.
    #[test]
    fn keeps_a_retired_skill_file_the_user_edited() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        template(&template_dir, r#"{"templateId":"sino"}"#);
        write(&template_dir.join(".claude/skills/old/SKILL.md"), "old skill");
        fs::create_dir_all(&workspace).unwrap();

        sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();
        write(&workspace.join(".claude/skills/old/SKILL.md"), "my notes");
        fs::remove_dir_all(template_dir.join(".claude/skills/old")).unwrap();

        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert!(report.removed.is_empty());
        assert!(report
            .user_modified
            .contains(&".claude/skills/old/SKILL.md".to_string()));
        assert_eq!(
            fs::read_to_string(workspace.join(".claude/skills/old/SKILL.md")).unwrap(),
            "my notes"
        );
    }

    /// A workspace with no state (created before the state file existed, or
    /// already synced past the deletion) proves ownership through the
    /// manifest's tree digest: exact bytes → removed.
    #[test]
    fn removes_a_retired_tree_whose_digest_matches() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        write(
            &workspace.join(".claude/skills/old/SKILL.md"),
            "old skill v1",
        );
        write(
            &workspace.join(".claude/skills/old/refs/a.md"),
            "ref a",
        );
        write(&workspace.join(".claude/skills/keep/SKILL.md"), "keep");
        let digest = tree_digest(&workspace.join(".claude/skills/old")).unwrap();
        template(
            &template_dir,
            &format!(
                r#"{{"templateId":"sino","removed":[{{"path":".claude/skills/old","trees":["{}"]}}]}}"#,
                digest
            ),
        );

        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert_eq!(report.removed, vec![".claude/skills/old"]);
        assert!(!workspace.join(".claude/skills/old").exists());
        assert!(workspace.join(".claude/skills/keep/SKILL.md").exists());
    }

    /// A directory the user changed (here: one extra file) no longer matches
    /// the shipped digest and stays.
    #[test]
    fn keeps_a_retired_tree_the_user_modified() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        write(
            &workspace.join(".claude/skills/old/SKILL.md"),
            "old skill v1",
        );
        let digest = tree_digest(&workspace.join(".claude/skills/old")).unwrap();
        write(&workspace.join(".claude/skills/old/mine.md"), "my note");
        template(
            &template_dir,
            &format!(
                r#"{{"templateId":"sino","removed":[{{"path":".claude/skills/old","trees":["{}"]}}]}}"#,
                digest
            ),
        );

        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert!(report.removed.is_empty());
        assert_eq!(report.user_modified, vec![".claude/skills/old"]);
        assert!(workspace.join(".claude/skills/old/mine.md").exists());
    }

    /// A stale tree entry — the template still ships files under that
    /// directory — is skipped: the template wins.
    #[test]
    fn skips_a_stale_tree_removal_the_template_still_ships() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        write(&template_dir.join(".claude/skills/old/SKILL.md"), "old skill");
        template(
            &template_dir,
            r#"{"templateId":"sino","removed":[{"path":".claude/skills/old","trees":["whatever"]}]}"#,
        );
        fs::create_dir_all(&workspace).unwrap();

        let report =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();

        assert!(report.removed.is_empty());
        assert!(workspace.join(".claude/skills/old/SKILL.md").exists());
    }

    /// Second converge of an unchanged tree must trust the recorded stat
    /// stamps instead of re-reading every file. Proven observably: rewrite the
    /// template file with different bytes of the SAME size and restore its
    /// old mtime — a rehash would see the change and report `updated`; the
    /// cached path reports `unchanged`.
    #[test]
    fn reuses_cached_hash_when_source_and_workspace_stamps_match() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        template(&template_dir, r#"{"templateId":"sino"}"#);
        let source = template_dir.join("rules.md");
        write(&source, "aaaa");
        fs::create_dir_all(&workspace).unwrap();

        let first =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();
        assert_eq!(first.added, vec!["rules.md"]);

        let old_mtime = fs::metadata(&source).unwrap().modified().unwrap();
        write(&source, "bbbb");
        fs::OpenOptions::new()
            .write(true)
            .open(&source)
            .unwrap()
            .set_modified(old_mtime)
            .unwrap();

        let second =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();
        assert_eq!(second.unchanged, 1);
        assert!(second.updated.is_empty());

        // Touch mtime → stamp miss → real rehash sees "bbbb" and converges.
        fs::OpenOptions::new()
            .write(true)
            .open(&source)
            .unwrap()
            .set_modified(old_mtime + std::time::Duration::from_secs(5))
            .unwrap();
        let third =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();
        assert_eq!(third.updated, vec!["rules.md"]);
        assert_eq!(fs::read_to_string(workspace.join("rules.md")).unwrap(), "bbbb");
    }

    /// A workspace edit with a fresh mtime must still be detected (workspace
    /// cache keyed on target stamp), and legacy state files without stamp
    /// fields must keep working via `#[serde(default)]`.
    #[test]
    fn detects_workspace_edits_and_reads_legacy_state_without_stamps() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        template(&template_dir, r#"{"templateId":"sino"}"#);
        write(&template_dir.join("rules.md"), "template");
        fs::create_dir_all(&workspace).unwrap();

        let first =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();
        assert_eq!(first.added, vec!["rules.md"]);

        // Legacy state shape: only hash/user_modified.
        let legacy = read_state(&state_root, &workspace);
        let path = state_path(&state_root, &workspace);
        let legacy_json = format!(
            r#"{{"template_id":"sino","files":{{"rules.md":{{"hash":"{}","user_modified":false}}}}}}"#,
            legacy.files.get("rules.md").unwrap().hash
        );
        fs::write(&path, legacy_json).unwrap();
        let after_legacy =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();
        assert_eq!(after_legacy.unchanged, 1);

        // User edits workspace copy; mtime advances → rehash → template wins.
        let target = workspace.join("rules.md");
        write(&target, "edited by user");
        let m = fs::metadata(&target).unwrap().modified().unwrap();
        fs::OpenOptions::new()
            .write(true)
            .open(&target)
            .unwrap()
            .set_modified(m + std::time::Duration::from_secs(5))
            .unwrap();
        let after_edit =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();
        assert_eq!(after_edit.updated, vec!["rules.md"]);
        assert_eq!(fs::read_to_string(&target).unwrap(), "template");
    }

    /// A no-op converge must not rewrite the state file. Sidecar creation calls
    /// converge before spawn even when nothing changed; rewriting the ~400KB
    /// state (tmp + rename) on every boot was pure lock-held overhead.
    #[test]
    fn unchanged_converge_keeps_state_file_untouched() {
        let tmp = tempfile::tempdir().unwrap();
        let state_root = tmp.path().join("state");
        let template_dir = tmp.path().join("template");
        let workspace = tmp.path().join("workspace");
        template(&template_dir, r#"{"templateId":"sino"}"#);
        write(&template_dir.join("rules.md"), "template");
        fs::create_dir_all(&workspace).unwrap();

        let first =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();
        assert_eq!(first.added, vec!["rules.md"]);

        let path = state_path(&state_root, &workspace);
        let pinned = std::time::UNIX_EPOCH + std::time::Duration::from_secs(1_600_000_000);
        fs::OpenOptions::new()
            .write(true)
            .open(&path)
            .unwrap()
            .set_modified(pinned)
            .unwrap();

        let second =
            sync_template_files_with_state_root(&workspace, &template_dir, &state_root).unwrap();
        assert_eq!(second.unchanged, 1);
        assert_eq!(fs::metadata(&path).unwrap().modified().unwrap(), pinned);
    }
}
