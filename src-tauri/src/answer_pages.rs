//! Read answer-me-with-html pages for the desktop chat view.
//!
//! The bundled `answer-me-with-html` skill renders self-contained HTML pages
//! into `~/.answer-me-with-html/pages/`. The renderer embeds one in a
//! sandboxed iframe via `srcDoc`, so it needs the page bytes through a narrow
//! Tauri command instead of direct filesystem access.
//!
//! Security boundary:
//! - The root is derived here from the user's home dir; the renderer cannot
//!   pass a root or override it through env vars.
//! - Both root and target are canonicalized and the target must stay inside
//!   the root, blocking `..` traversal and parent-directory symlink escapes.
//! - The leaf is opened with `open_regular_file_no_follow`, so a symlink in
//!   place of the page is rejected even if it points inside the root.
//! - Only `.html` / `.htm` regular files are read, bounded at 16 MiB, UTF-8.
//!
//! Missing / outside-root / symlink / non-file / wrong-extension / invalid
//! UTF-8 all collapse into one `answer_page_unavailable` error so the
//! renderer cannot probe for files outside the pages directory. Oversize has
//! its own stable code so the UI can show a size-specific fallback.

use std::fs;
use std::io::Read;
use std::path::{Path, PathBuf};

use crate::commands::{normalize_security_path, path_starts_with_identity};
use crate::workspace_files::path_safety::open_regular_file_no_follow;

const MAX_ANSWER_PAGE_BYTES: u64 = 16 * 1024 * 1024;
pub(crate) const ERR_UNAVAILABLE: &str = "answer_page_unavailable";
pub(crate) const ERR_TOO_LARGE: &str = "answer_page_too_large";

fn pages_root() -> Option<PathBuf> {
    dirs::home_dir().map(|home| home.join(".answer-me-with-html").join("pages"))
}

#[tauri::command]
pub async fn cmd_read_answer_page(path: String) -> Result<String, String> {
    tauri::async_runtime::spawn_blocking(move || {
        let root = pages_root().ok_or_else(|| ERR_UNAVAILABLE.to_string())?;
        read_answer_page_at(&root, &path, MAX_ANSWER_PAGE_BYTES)
    })
    .await
    .map_err(|_| ERR_UNAVAILABLE.to_string())?
}

fn has_html_extension(path: &Path) -> bool {
    path.extension()
        .and_then(|ext| ext.to_str())
        .is_some_and(|ext| {
            ext.eq_ignore_ascii_case("html") || ext.eq_ignore_ascii_case("htm")
        })
}

/// Read one page from `root`. Errors are stable codes, not paths or OS text.
pub(crate) fn read_answer_page_at(
    root: &Path,
    requested: &str,
    max_bytes: u64,
) -> Result<String, String> {
    let unavailable = || ERR_UNAVAILABLE.to_string();
    let requested = requested.trim();
    if requested.is_empty() {
        return Err(unavailable());
    }

    let requested_path = Path::new(requested);
    // Relative paths have no meaning here: the CLI always reports an absolute
    // path. Rejecting them also keeps `root`-relative probing out of reach.
    if !requested_path.is_absolute() {
        return Err(unavailable());
    }
    if !has_html_extension(requested_path) {
        return Err(unavailable());
    }

    let canonical_root = fs::canonicalize(root).map_err(|_| unavailable())?;
    let canonical_root = normalize_security_path(canonical_root);

    // `symlink_metadata` does not follow the leaf: reject a symlink page even
    // when it points at another file inside the pages directory.
    let leaf_meta = fs::symlink_metadata(requested_path).map_err(|_| unavailable())?;
    if leaf_meta.file_type().is_symlink() || !leaf_meta.is_file() {
        return Err(unavailable());
    }

    // Canonicalize follows symlinks in parent components; an escape resolves
    // outside `canonical_root` and fails the containment check below.
    let canonical_target = fs::canonicalize(requested_path).map_err(|_| unavailable())?;
    let canonical_target = normalize_security_path(canonical_target);
    if canonical_target == canonical_root
        || !path_starts_with_identity(&canonical_target, &canonical_root)
    {
        return Err(unavailable());
    }

    // Re-check the resolved extension too (defense in depth if a parent alias
    // ever changes the final path spelling).
    if !has_html_extension(&canonical_target) {
        return Err(unavailable());
    }

    let mut file =
        open_regular_file_no_follow(&canonical_target, "Answer page").map_err(|_| unavailable())?;
    let metadata = file.metadata().map_err(|_| unavailable())?;
    if !metadata.is_file() {
        return Err(unavailable());
    }
    if metadata.len() > max_bytes {
        return Err(ERR_TOO_LARGE.to_string());
    }

    // Bounded read: a file that grows after the metadata check (or a lying
    // size) can never allocate more than `max_bytes + 1`.
    let mut bytes = Vec::with_capacity(metadata.len().min(max_bytes) as usize);
    (&mut file)
        .take(max_bytes + 1)
        .read_to_end(&mut bytes)
        .map_err(|_| unavailable())?;
    if bytes.len() as u64 > max_bytes {
        return Err(ERR_TOO_LARGE.to_string());
    }

    String::from_utf8(bytes).map_err(|_| unavailable())
}

#[cfg(test)]
mod tests {
    use super::*;

    fn setup() -> (tempfile::TempDir, PathBuf) {
        let tmp = tempfile::tempdir().unwrap();
        let pages = tmp.path().join(".answer-me-with-html").join("pages");
        fs::create_dir_all(&pages).unwrap();
        (tmp, pages)
    }

    #[test]
    fn reads_a_normal_page() {
        let (_tmp, pages) = setup();
        let page = pages.join("demo.html");
        fs::write(&page, "<!doctype html><h1>hi</h1>").unwrap();
        let html = read_answer_page_at(&pages, page.to_str().unwrap(), MAX_ANSWER_PAGE_BYTES)
            .expect("normal page reads");
        assert_eq!(html, "<!doctype html><h1>hi</h1>");
    }

    #[test]
    fn htm_extension_is_allowed_case_insensitively() {
        let (_tmp, pages) = setup();
        let page = pages.join("UPPER.HTM");
        fs::write(&page, "<p>ok</p>").unwrap();
        assert_eq!(
            read_answer_page_at(&pages, page.to_str().unwrap(), MAX_ANSWER_PAGE_BYTES).unwrap(),
            "<p>ok</p>"
        );
    }

    #[test]
    fn missing_and_relative_paths_are_unavailable() {
        let (_tmp, pages) = setup();
        assert_eq!(
            read_answer_page_at(&pages, pages.join("missing.html").to_str().unwrap(), 1024),
            Err(ERR_UNAVAILABLE.to_string())
        );
        assert_eq!(
            read_answer_page_at(&pages, "relative/page.html", 1024),
            Err(ERR_UNAVAILABLE.to_string())
        );
        assert_eq!(
            read_answer_page_at(&pages, "", 1024),
            Err(ERR_UNAVAILABLE.to_string())
        );
    }

    #[test]
    fn traversal_and_external_absolute_paths_are_unavailable() {
        let (tmp, pages) = setup();
        let secret = tmp.path().join("secret.html");
        fs::write(&secret, "nope").unwrap();

        let traversal = pages.join("..").join("secret.html");
        assert_eq!(
            read_answer_page_at(&pages, traversal.to_str().unwrap(), 1024),
            Err(ERR_UNAVAILABLE.to_string())
        );
        assert_eq!(
            read_answer_page_at(&pages, secret.to_str().unwrap(), 1024),
            Err(ERR_UNAVAILABLE.to_string())
        );
    }

    #[test]
    fn wrong_extension_and_directory_are_unavailable() {
        let (_tmp, pages) = setup();
        let txt = pages.join("page.txt");
        fs::write(&txt, "text").unwrap();
        assert_eq!(
            read_answer_page_at(&pages, txt.to_str().unwrap(), 1024),
            Err(ERR_UNAVAILABLE.to_string())
        );

        let dir = pages.join("dir.html");
        fs::create_dir(&dir).unwrap();
        assert_eq!(
            read_answer_page_at(&pages, dir.to_str().unwrap(), 1024),
            Err(ERR_UNAVAILABLE.to_string())
        );
    }

    #[test]
    fn oversize_and_growth_during_read_are_too_large() {
        let (_tmp, pages) = setup();
        let page = pages.join("big.html");
        fs::write(&page, "1234567890").unwrap();
        // Same guard as a file that passed the metadata check then grew: the
        // bounded read stops at max+1 and reports too_large.
        assert_eq!(
            read_answer_page_at(&pages, page.to_str().unwrap(), 4),
            Err(ERR_TOO_LARGE.to_string())
        );
    }

    #[test]
    fn invalid_utf8_is_unavailable() {
        let (_tmp, pages) = setup();
        let page = pages.join("bad.html");
        fs::write(&page, [0xff, 0xfe, 0xfd]).unwrap();
        assert_eq!(
            read_answer_page_at(&pages, page.to_str().unwrap(), 1024),
            Err(ERR_UNAVAILABLE.to_string())
        );
    }

    #[cfg(unix)]
    #[test]
    fn file_symlink_is_rejected_even_when_it_points_inside_root() {
        use std::os::unix::fs::symlink;

        let (_tmp, pages) = setup();
        let real = pages.join("real.html");
        fs::write(&real, "<p>real</p>").unwrap();
        let link = pages.join("link.html");
        symlink(&real, &link).unwrap();

        assert_eq!(
            read_answer_page_at(&pages, link.to_str().unwrap(), 1024),
            Err(ERR_UNAVAILABLE.to_string())
        );
    }

    #[cfg(unix)]
    #[test]
    fn parent_directory_symlink_escape_is_rejected() {
        use std::os::unix::fs::symlink;

        let (tmp, pages) = setup();
        let outside = tmp.path().join("outside");
        fs::create_dir_all(&outside).unwrap();
        let secret = outside.join("secret.html");
        fs::write(&secret, "secret").unwrap();
        let escape = pages.join("escape");
        symlink(&outside, &escape).unwrap();

        assert_eq!(
            read_answer_page_at(
                &pages,
                escape.join("secret.html").to_str().unwrap(),
                1024
            ),
            Err(ERR_UNAVAILABLE.to_string())
        );
    }

    #[test]
    fn windows_path_identity_folds_case_and_separators() {
        // Uses the shared Windows identity helper (compiled under test on all
        // platforms) so c:\Users\... and C:/users/... compare equal on Windows.
        let a = Path::new(r"\\?\c:\Users\Alice\.answer-me-with-html\pages\demo.html");
        let b = Path::new(r"C:/users/alice/.answer-me-with-html/pages");
        let a_id = crate::commands::normalize_windows_path_identity(a);
        let b_id = crate::commands::normalize_windows_path_identity(b);
        assert!(a_id.starts_with(&format!("{}/", b_id)));
    }
}
