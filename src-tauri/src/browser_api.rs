// browser_api.rs — Management API endpoints for the agent-driven browser
//
// The `hamuna browser …` CLI commands land here. Each request carries the
// Chat `sessionId` (the CLI knows it from `HAMUNA_SESSION_ID`); the handler
// resolves it to a browser session and drives the webview.
//
// Addressing model: the CLI has NO way to know the renderer-side tab id, so
// every call is scoped by Chat session id. A Chat that never opened the
// browser panel has no session — the handler then asks the renderer to open
// one (see `request_browser_open`).

use std::time::Duration;

use axum::{extract::Query, Json};
use serde::{Deserialize, Serialize};
use tauri::Manager;

use crate::browser::{eval_value, get_browser_manager, BrowserManager, BROWSER_USER_AGENT};
use crate::browser_agent;
use crate::browser_throttle;
use crate::logger::get_app_handle;
use crate::workspace_files::path_safety::{validate_workspace_root, write_workspace_file_no_follow};
use crate::{ulog_info, ulog_warn};

/// Bound on a single page evaluation. A page that never settles (infinite
/// loader) must not hang the agent's turn forever.
const EVAL_TIMEOUT: Duration = Duration::from_secs(20);

/// Ceiling for one `download`, in bytes.
///
/// 256 MiB, the same number `MAX_VIDEO_UPLOAD_BYTES` uses: the verb's reason to
/// exist is pulling a short video off a platform CDN, and anything larger is a
/// mis-aimed URL (an HLS manifest fan-out, a full-season archive) rather than a
/// clip. Buffered in memory before the atomic write — a 256 MiB spike is
/// acceptable on a desktop, and streaming to a temp file would need a
/// streaming variant of `write_workspace_file_no_follow` for one caller.
const MAX_DOWNLOAD_BYTES: usize = 256 * 1024 * 1024;

/// Connect / total bounds for `download`.
///
/// The totals mirror the parameters the `douyin-trend-videos` skill settled on
/// for the same CDNs (`--connect-timeout 15 --max-time 300`): a platform CDN
/// that has not started talking in 15 s is not going to, and a single short
/// clip that takes more than 5 minutes is stuck, not slow.
const DOWNLOAD_CONNECT_TIMEOUT: Duration = Duration::from_secs(15);
const DOWNLOAD_TOTAL_TIMEOUT: Duration = Duration::from_secs(300);

/// Longest edge, in pixels, that `image-data` will encode. A captcha is tens
/// of pixels; the cap exists so a full-page hero banner cannot push a huge
/// base64 blob through the eval transport (which is a JS source string, not a
/// binary channel).
const MAX_IMAGE_EDGE: u32 = 1024;

/// Bound on waiting for the renderer to open the browser panel and report
/// its bounds.
const OPEN_TIMEOUT: Duration = Duration::from_secs(15);

/// Bound on waiting for the renderer to create an extra browser tab.
///
/// The renderer owns the webview creation (it knows the container geometry),
/// so an agent-requested tab is a round trip: ask, then wait for it to land.
const NEW_TAB_TIMEOUT: Duration = Duration::from_secs(15);

/// Bound on a search: the engine page has to load AND paint its result list
/// before the DOM holds anything to extract.
const SEARCH_TIMEOUT: Duration = Duration::from_secs(25);

/// Bound on waiting for the engine's search box to appear on its homepage.
///
/// The homepage renders the box with its own scripts, so the box can land
/// after `readyState` says "complete".
const SEARCH_BOX_TIMEOUT: Duration = Duration::from_secs(8);

/// Bound on waiting for the engine to act on the typed query — the URL has
/// to change, which is the only proof from the outside that a search was
/// actually sent.
const SUBMIT_TIMEOUT: Duration = Duration::from_secs(4);

/// Bound on waiting for a page to finish loading before its DOM is read.
///
/// A page that never settles (infinite XHR, a hung third-party script) must
/// not hang the agent's turn, so the wait gives up and reads whatever is
/// there — partial content beats an error.
const LOAD_TIMEOUT: Duration = Duration::from_secs(10);

/// How long a navigation that did NOT change the URL is allowed to settle
/// before it is treated as loaded.
///
/// A same-URL reload looks identical to "nothing happened" from the outside,
/// so waiting for a URL change would stall every reload for the full
/// `LOAD_TIMEOUT`. See `wait_for_loaded` for the ceiling this leaves.
const SAME_URL_SETTLE: Duration = Duration::from_millis(700);

/// How long a click is given to produce a visible effect.
///
/// The click handler snapshots the page, clicks, waits this long, and
/// snapshots again. Too short and a modal that animates in reads as "nothing
/// happened" — the agent retries a click that already worked. Too long and
/// every stray click costs the turn. 600 ms covers a React state commit plus
/// a CSS transition on every creator backend we drive.
const CLICK_SETTLE: Duration = Duration::from_millis(600);

/// Extra settle allowed only when the click started a navigation.
///
/// A navigating page answers evals with an error or an empty document while
/// the new one loads, so the "after" snapshot is retried once here rather
/// than being reported as `unknown` on a click that plainly worked.
const CLICK_NAV_RETRY: Duration = Duration::from_millis(1200);

/// How long a publish waits for its submit control to become clickable.
///
/// The Douyin 发布 button exists from page load and only leaves the disabled
/// state once the media finishes processing — 10 s for three photos, minutes
/// for a large video. This bounds that wait so a wedged upload reports "not
/// ready, here is why" instead of parking the agent's turn.
const PUBLISH_READY_TIMEOUT: Duration = Duration::from_secs(30);

/// Gap between the two readiness confirmations.
///
/// One pass can catch a button in the instant before the page re-disables it
/// (a re-render, a second file still being processed). Requiring a second
/// pass after this delay is what makes "ready" mean "stably ready".
const PUBLISH_READY_CONFIRM: Duration = Duration::from_millis(1500);

/// Poll interval while waiting for readiness.
const PUBLISH_READY_POLL: Duration = Duration::from_millis(400);

/// How long the page is given to say something after a publish click.
///
/// Douyin navigates to its work list within a second or two on success; a
/// failure toast lands about as fast. Twenty seconds covers a slow network
/// without turning "no answer" into a long stall — and no answer is itself a
/// legitimate result (`unverified`), not something more waiting would fix.
const PUBLISH_VERDICT_TIMEOUT: Duration = Duration::from_secs(20);

/// Poll interval while waiting for the publish verdict.
const PUBLISH_VERDICT_POLL: Duration = Duration::from_millis(600);

/// Ceiling on an uploaded file's raw size, **for the single-shot inline path**.
///
/// The file has to travel inside a JS string literal (`upload_script`), so it
/// is base64-inflated 4/3 and then held in memory twice (agent payload +
/// webview heap). 12 MiB covers the real image case — every publish target
/// caps stills at 10 MB or less — and lands well under the 50 MB management
/// API body limit.
///
/// Bigger files go through the chunked path below; this constant is the
/// line where the handler switches.
const MAX_UPLOAD_BYTES: usize = 12 * 1024 * 1024;

/// Ceiling on a chunked upload (video).
///
/// A one-minute 1080p clip is 50–200 MB. The ceiling is 256 MiB: past that
/// the page's own uploader would reject it anyway, and the file has to fit in
/// the webview heap twice (bytes + the `File` the page builds from them).
const MAX_VIDEO_UPLOAD_BYTES: usize = 256 * 1024 * 1024;

/// Raw bytes per chunk in the chunked upload path.
///
/// The chunk's base64 travels inside one eval, so the eval carries 4/3 of
/// this. 8 MiB raw → ~10.7 MiB of base64, which is below the 12 MiB / 16 MiB
/// the single-shot inline path already proves every day.
const UPLOAD_CHUNK_BYTES: usize = 8 * 1024 * 1024;

/// Split a file of `len` bytes into the ranges the chunked path sends.
///
/// Split on **raw byte** boundaries, not on base64 character boundaries: each
/// chunk is encoded on its own (the page's `atob` needs a self-contained
/// string) and the page concatenates the decoded pieces, so the file
/// reassembles byte-for-byte even though every chunk carries its own padding.
fn chunk_ranges(len: usize) -> Vec<std::ops::Range<usize>> {
    if len == 0 {
        return Vec::new();
    }
    (0..len)
        .step_by(UPLOAD_CHUNK_BYTES)
        .map(|start| start..(start + UPLOAD_CHUNK_BYTES).min(len))
        .collect()
}

// ──────────────────────────────────────────────────────────
// Request / response shapes
// ──────────────────────────────────────────────────────────

#[derive(Debug, Deserialize)]
pub struct BrowserRequest {
    /// Chat session that owns the browser. Empty means "whichever browser is
    /// currently in use" — the fallback for agents that run outside a Chat
    /// context (cron, IM) and for the CLI's `status` command.
    #[serde(default)]
    pub session_id: String,
    /// Target URL for `navigate`.
    #[serde(default)]
    pub url: String,
    /// CSS selector for the target element.
    #[serde(default)]
    pub selector: String,
    /// Visible text of the target element (used when `selector` is empty).
    #[serde(default)]
    pub text: String,
    /// Value for `fill`, or the option to pick for `select-option`.
    #[serde(default)]
    pub value: String,
    /// Key for `press`: `Enter`, `Tab`, `ArrowDown`, `Control+a`, …
    #[serde(default)]
    pub key: String,
    /// Search query for `search`.
    #[serde(default)]
    pub query: String,
    /// Search engine for `search` ("bing" | "360" | "baidu"). Defaults to bing.
    #[serde(default)]
    pub engine: String,
    /// Absolute path of the file to select in a file input, for `upload`.
    ///
    /// `browser_upload_handler` runs this through `validate_file_path`:
    /// absolute, and not inside a forbidden system / credential directory.
    /// It is NOT scoped to the workspace — the file only has to be readable
    /// and not blacklisted, because the page it lands on is the sandboxed
    /// browser and every caller is the agent's own process.
    #[serde(default)]
    pub file: String,
    /// Absolute paths for a multi-file `upload` (Douyin 图文 takes up to 12).
    ///
    /// When non-empty this wins over `file`. Every path goes through the same
    /// `validate_file_path` as the single-file path — a multi-file request
    /// must not become a way around the per-path rules.
    #[serde(default)]
    pub files: Vec<String>,
    /// Username for `login`. Never logged; see `browser_agent::login_script`.
    #[serde(default)]
    pub username: String,
    /// Password for `login`. Never logged; see `browser_agent::login_script`.
    #[serde(default)]
    pub password: String,
    /// Image index (from `browser images`) for `image-data`.
    #[serde(default)]
    pub index: u32,
    /// Tab index (from `browser tabs`) for `select`.
    #[serde(default)]
    pub tab: u32,
    /// Open the URL in a NEW browser tab instead of the current one.
    #[serde(default)]
    pub new_tab: bool,
    /// Scroll offset in pixels for `scroll` (positive scrolls down, negative up).
    #[serde(default)]
    pub delta: i64,
    /// Scroll destination for `scroll`: "top" or "bottom". Empty means the
    /// offset is relative to wherever the page currently is.
    #[serde(default)]
    pub to: String,
    /// Include off-screen nodes in a `snapshot` (the CLI's `--all`).
    ///
    /// Default false: a long feed's whole tree costs thousands of tokens and
    /// buries the controls that are actually on screen.
    #[serde(default)]
    pub full_page: bool,
    /// Limit a `snapshot` / `read` to the subtree of this element (a
    /// `>>>`-deep selector): a ref from the previous snapshot, or a CSS path.
    /// Empty means the whole document (read auto-picks the content root).
    #[serde(default)]
    pub root: String,
    /// `wait` condition: `selector` | `url` | `expression`.
    #[serde(default)]
    pub wait_kind: String,
    /// `wait` ceiling in ms (default 15000, clamped to 30000).
    #[serde(default)]
    pub wait_timeout_ms: u64,
    /// Workspace whose browser profile the collector must use.
    ///
    /// Only read when the request has to *create* a browser (there is no panel
    /// for this session). Without it the collector would land in the shared
    /// profile and lose the logins the user established inside this workspace
    /// — the one thing that makes an unattended collection possible at all.
    #[serde(default)]
    pub workspace: String,
    /// Client coordinates (CSS px, from the viewport's top-left) for the
    /// pointer verbs: `click-xy`, `scroll-at`, `drag`.
    ///
    /// `Option` rather than 0, because 0 is a valid coordinate — a missing
    /// point must fail loudly, not click the top-left corner.
    #[serde(default)]
    pub x: Option<f64>,
    #[serde(default)]
    pub y: Option<f64>,
    /// Horizontal motion for `drag` (px, positive = right). `delta` is the
    /// vertical motion for every mode.
    #[serde(default)]
    pub dx: i64,
    /// `scroll-at` mode: `wheel` (default), `wheelTo`, or `drag`.
    #[serde(default)]
    pub mode: String,
    /// Structured HTML for `paste`. Empty = plain text only.
    #[serde(default)]
    pub html: String,
    /// Capture the page as a PNG for `screenshot`.
    #[serde(default)]
    pub full: bool,
    /// Substring filter for `net`. Empty means "every recorded request".
    ///
    /// Named `match` on the wire because that is what the agent types
    /// (`--match aweme/post`); `match` is a Rust keyword, hence the rename.
    #[serde(default, rename = "match")]
    pub match_pattern: String,
    /// Ask for one recorded request's body. `None` = list only.
    ///
    /// `Option`, not an `i64` with a negative sentinel: a plain `i64` would
    /// default to 0, and 0 is a valid index — every plain `net --match x`
    /// would silently drag the first body (up to 2 MB) across the IPC hop.
    ///
    /// A separate field from `index` so `net` cannot be confused with
    /// `image-data` by a caller that reuses a payload.
    #[serde(default)]
    pub body_of: Option<i64>,
    /// URL substring that proves a publish landed (the platform work list).
    ///
    /// Only `publish-verdict` reads it. Empty = "no navigation counts as
    /// evidence", which is the honest default for a platform whose post-publish
    /// URL is not known.
    #[serde(default)]
    pub success_url: String,
    /// URL of the page right before the publish click (`publish-wait`'s
    /// returned `url`).
    ///
    /// A move to `success_url` only proves this click did something if the
    /// page was not already there. Without it, a control that merely links to
    /// the work list satisfies the navigation check without publishing.
    #[serde(default)]
    pub start_url: String,
    /// Phrases in a toast that mean "this publish went out".
    ///
    /// Platform policy, so the caller supplies them: `成功` on Douyin, a
    /// different word elsewhere. Kept separate from `failure_phrases` because
    /// a single combined list cannot say which verdict a match means.
    #[serde(default)]
    pub success_phrases: Vec<String>,
    /// Phrases in a toast that mean "the platform refused this publish".
    ///
    /// These are the ones that matter: a refusal toast changes the page just
    /// like a success toast does, so without them `changed: true` reports a
    /// rejected publish as a posted one.
    #[serde(default)]
    pub failure_phrases: Vec<String>,
    /// URL substrings that, once new after the click, prove a publish landed.
    ///
    /// For platforms that neither navigate to the work list nor toast on
    /// success, e.g. Xiaohongshu redirects back to `/publish/publish` with
    /// `published=true`. Same start_url guard as `success_url`: a marker
    /// already in the pre-click URL proves nothing.
    #[serde(default)]
    pub success_url_markers: Vec<String>,
    /// JavaScript expression for `eval`.
    ///
    /// Must be one synchronous expression (the transport wraps it as
    /// `return (<script>)`). Use an IIFE for anything with local state.
    /// Named `expr` on the wire because `script` already means "the built-in
    /// script for this verb" everywhere else in this module.
    #[serde(default, rename = "expr")]
    pub script: String,
    /// Absolute https URL to fetch for `download`.
    ///
    /// Named `download_url` rather than `url`: `url` already means "navigate
    /// the page here", and a payload copied from `open` must not silently turn
    /// into a download of whatever the user was looking at.
    #[serde(default)]
    pub download_url: String,
    /// Workspace-relative destination for `download`, e.g.
    /// `hamuna_files/temp/benchv/clip.mp4`.
    ///
    /// Relative on purpose: it goes through `write_workspace_file_no_follow`,
    /// which rejects absolute paths, `..` escapes and symlinked leaves. The
    /// agent names the file; it does not choose the directory tree.
    #[serde(default)]
    pub output: String,
    /// `Referer` header for `download`. Empty = infer it.
    ///
    /// The inference is "the origin of the page this browser is currently on",
    /// which is right for the thing this verb exists for: a CDN that only
    /// serves media when the request looks like it came from the platform's own
    /// page. It falls back to the download URL's own origin. An explicit value
    /// is the escape hatch for a CDN whose referer allow-list names a
    /// different host than the page is on.
    #[serde(default)]
    pub referer: String,
}

#[derive(Debug, Serialize)]
pub struct BrowserResponse {
    pub ok: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub data: Option<serde_json::Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<String>,
    /// Set when the browser panel had to be opened before the action could
    /// run — the caller can surface this to the user ("opening the browser…").
    #[serde(skip_serializing_if = "std::ops::Not::not")]
    pub opened: bool,
}

impl BrowserResponse {
    fn ok(data: serde_json::Value, opened: bool) -> Self {
        Self {
            ok: true,
            data: Some(data),
            error: None,
            opened,
        }
    }

    fn err(message: impl Into<String>) -> Self {
        Self {
            ok: false,
            data: None,
            error: Some(message.into()),
            opened: false,
        }
    }
}

// ──────────────────────────────────────────────────────────
// Session resolution
// ──────────────────────────────────────────────────────────

/// A "no browser for this session" refusal, with the browser ids it *does*
/// hold appended.
///
/// The message alone cannot be acted on from outside: the caller's next move
/// depends on whether a tab exists under a different id (a stale binding —
/// only a reopen helps) or nowhere at all (`open` will create one). Both cases
/// used to read the same. The registry dump is capped — this string travels to
/// the agent's context, and an idle app holds at most a handful of tabs.
async fn browser_not_found_message(message: &str, manager: &BrowserManager) -> String {
    let open = manager.bound_session_ids().await;
    if open.is_empty() {
        return format!(
            "{message} No browser is bound to any session right now; `open` creates one."
        );
    }
    format!(
        "{message} Browsers currently bound to: {}.",
        open.join(", ")
    )
}

/// Resolve a Chat session id to a browser webview label.
///
/// Falls back to "the only browser in use" when the session id is empty —
/// the CLI's `status` command and agents running outside a Chat have no
/// session id to offer.
async fn resolve_browser(session_id: &str) -> Result<(String, String), String> {
    let manager =
        get_browser_manager().ok_or_else(|| "Browser manager not initialized".to_string())?;

    if !session_id.trim().is_empty() {
        if let Some(found) = manager.session_for_session_id(session_id).await {
            // Every request that reaches a browser counts as a use. This is
            // what keeps a working collector alive: the reaper only closes
            // what nobody has asked for in the last ten minutes.
            manager.touch_now(&found.0);
            return Ok(found);
        }
        return Err(browser_not_found_message(
            &format!(
                "No browser is open for session {session_id}. Ask the user to open the browser panel, or run `hamuna browser open <url>` to open one."
            ),
            manager,
        )
        .await);
    }

    // No session id: fall back to any live browser session.
    manager.any_session().await.ok_or_else(|| {
        "No browser is open. Run `hamuna browser open <url>` to open one.".to_string()
    })
}

/// Resolve a Chat session id to a browser webview label, **without** the
/// "any live browser" fallback.
///
/// The fallback in [`resolve_browser`] picks the most recently created browser
/// in the whole app — and now that each workspace has its own browser profile,
/// that browser may hold a **different workspace's** login. The session id is
/// what ties a browser to a workspace (session ids are globally unique), so
/// anything that reaches *through* the browser into another workspace's data has
/// no business running without one.
///
/// The line is drawn by **effect, not by verb**:
/// - strict: clicking / filling / uploading / submitting / logging in changes
///   the page (typing into somebody else's account, publishing from it), and
///   `read` / `image-data` pull page content *out* of that browser and into
///   this session's context or workspace;
/// - loose: `state` / `tabs` / `select` / `fields` / `images` only report what
///   is on screen, which is how you find out whether a browser is open at all.
async fn resolve_browser_strict(session_id: &str) -> Result<(String, String), String> {
    if session_id.trim().is_empty() {
        return Err(
            "This browser action needs a Chat session id — it must not act on a browser that belongs to another workspace. Open the browser panel in this workspace, or pass --session <id>."
                .to_string(),
        );
    }
    resolve_browser(session_id).await
}

/// Resolve a Chat session id to the owner tab id that groups the browser tabs.
///
/// Same fallback ladder as [`resolve_browser`]: an explicit session id wins,
/// an empty one falls back to the most recently used browser.
async fn resolve_owner(session_id: &str) -> Result<String, String> {
    let manager =
        get_browser_manager().ok_or_else(|| "Browser manager not initialized".to_string())?;

    if !session_id.trim().is_empty() {
        if let Some(owner) = manager.owner_for_session_id(session_id).await {
            return Ok(owner);
        }
        return Err(browser_not_found_message(
            &format!(
                "No browser is open for session {session_id}. Ask the user to open the browser panel, or run `hamuna browser open <url>` to open one."
            ),
            manager,
        )
        .await);
    }

    manager.any_owner().await.ok_or_else(|| {
        "No browser is open. Run `hamuna browser open <url>` to open one.".to_string()
    })
}

// ──────────────────────────────────────────────────────────
// Handlers
// ──────────────────────────────────────────────────────────

/// `GET /api/browser/state` — current URL, title, and readiness.
///
/// Carries two facts about *how* the caller reached this page, because gated
/// verbs (publishing) decide on them:
///
/// - `headless` — a collector rather than a Chat panel. Tells the caller which
///   surface it is on, so messages and recovery hints can name it.
/// - `userWatching` — a human can actually see this page right now (Chat split
///   view on screen, or the collector shown on a board that is not collapsed).
///
/// They are separate on purpose: the authorization rule is "the user can watch
/// the action they authorized", and both kinds of surface satisfy it. A verb
/// that gated on `headless` alone would refuse to publish from the board — the
/// one surface a non-Chat session has.
pub async fn browser_state_handler(Query(query): Query<BrowserRequest>) -> Json<serde_json::Value> {
    let (tab_id, label) = match resolve_browser(&query.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };
    let (headless, user_watching, dialogs) = match (get_browser_manager(), get_app_handle()) {
        (Some(manager), Some(app)) => (
            manager.is_headless(&tab_id).await,
            manager.is_user_watching(&app, &tab_id).await,
            // The script dialogs the page raised. They were answered in-page
            // (the platform's own dialog is a modal that wedges the webview),
            // so this record is the only trace of the question — and it is
            // what lets an agent explain a page that "did nothing on click".
            manager
                .dialogs_of(&tab_id)
                .into_iter()
                .map(|dialog| {
                    serde_json::json!({
                        "kind": dialog.kind,
                        "message": dialog.message,
                        "at": dialog.at,
                    })
                })
                .collect::<Vec<_>>(),
        ),
        // No manager yet: nothing has ever been shown, so nothing is watched.
        _ => (false, false, Vec::new()),
    };

    match run_script(&label, &browser_agent::page_state_script()).await {
        Ok(mut data) => {
            if let Some(object) = data.as_object_mut() {
                object.insert("headless".into(), serde_json::Value::Bool(headless));
                object.insert("userWatching".into(), serde_json::Value::Bool(user_watching));
                object.insert("dialogs".into(), serde_json::Value::Array(dialogs));
            }
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

/// `POST /api/browser/tabs` — list the tabs of the session's browser panel.
///
/// The agent never sees browser tab ids — those are a renderer-side concept.
/// It addresses tabs by their index in creation order, which is exactly the
/// order the tab strip shows them in.
pub async fn browser_tabs_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let manager = match get_browser_manager() {
        Some(manager) => manager,
        None => {
            return Json(
                serde_json::to_value(BrowserResponse::err("Browser manager not initialized"))
                    .unwrap_or_default(),
            )
        }
    };
    let owner = match resolve_owner(&input.session_id).await {
        Ok(owner) => owner,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let tabs = manager.tabs_of_owner(&owner).await;
    let items: Vec<serde_json::Value> = tabs
        .iter()
        .enumerate()
        .map(|(index, (id, session))| {
            serde_json::json!({
                "index": index,
                "url": manager.url_of(id).unwrap_or_default(),
                "selected": session.is_selected(),
            })
        })
        .collect();

    Json(
        serde_json::to_value(BrowserResponse::ok(
            serde_json::json!({
                "tabs": items,
                "count": tabs.len(),
                "max": crate::browser::MAX_BROWSER_TABS,
            }),
            false,
        ))
        .unwrap_or_default(),
    )
}

/// `POST /api/browser/select` — make tab `tab` the frontmost one.
///
/// Selecting a tab also makes it the one the agent drives: the agent's next
/// `browser read` lands on whatever is on screen.
pub async fn browser_select_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let manager = match get_browser_manager() {
        Some(manager) => manager,
        None => {
            return Json(
                serde_json::to_value(BrowserResponse::err("Browser manager not initialized"))
                    .unwrap_or_default(),
            )
        }
    };
    let owner = match resolve_owner(&input.session_id).await {
        Ok(owner) => owner,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let tabs = manager.tabs_of_owner(&owner).await;
    let Some((browser_tab_id, _)) = tabs.get(input.tab as usize) else {
        return Json(serde_json::to_value(BrowserResponse::err(format!(
            "Tab {} does not exist — this browser has {} tab(s). Run `hamuna browser tabs` to list them.",
            input.tab,
            tabs.len()
        )))
        .unwrap_or_default());
    };

    let app = match get_app_handle() {
        Some(app) => app,
        None => {
            return Json(
                serde_json::to_value(BrowserResponse::err("App handle not initialized"))
                    .unwrap_or_default(),
            )
        }
    };

    if let Err(e) = crate::browser::select_browser_tab(&app, &manager, browser_tab_id).await {
        return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default());
    }

    Json(
        serde_json::to_value(BrowserResponse::ok(
            serde_json::json!({ "index": input.tab, "url": manager.url_of(browser_tab_id).unwrap_or_default() }),
            false,
        ))
        .unwrap_or_default(),
    )
}

/// `POST /api/browser/close` — tear down this session's browsers.
///
/// The missing verb on the agent's side: it could open a panel or spawn a
/// hidden collector, but had no way to give either back. The only reaper was
/// the ten-minute idle sweep, which never touches a panel tab and skips any
/// collector the board is holding — so a collection run left a live
/// WebKit/WebView2 process (and the workspace's data store) behind for as long
/// as the Chat stayed open.
///
/// Strict about the session id, unlike `state` / `tabs`: the loose path falls
/// back to "whichever browser was used last", and closing *that* would take
/// down a browser belonging to another workspace.
///
/// One tab is deliberately left alone: a collector the board is currently
/// showing. `board_visible` means the user pulled that page into the tray
/// board and may be half-way through typing a login into it — that page is
/// theirs, not the agent's scratch space. Everything else of this owner goes,
/// including panel tabs (the renderer drops them from the strip on the
/// `browser:tab-closed` event).
///
/// The gate is `board_visible`, not `is_user_watching`: a panel tab on screen
/// is exactly what the caller asked to close (the agent opened that split to
/// publish, and "done" means giving it back), while `is_user_watching` would
/// refuse in that case and make `close` a no-op for every Chat session.
pub async fn browser_close_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    if input.session_id.trim().is_empty() {
        return Json(
            serde_json::to_value(BrowserResponse::err(
                "browser close needs a Chat session id — it must not close another workspace's browser. Pass --session <id>.",
            ))
            .unwrap_or_default(),
        );
    }

    let manager = match get_browser_manager() {
        Some(manager) => manager,
        None => {
            return Json(
                serde_json::to_value(BrowserResponse::err("Browser manager not initialized"))
                    .unwrap_or_default(),
            )
        }
    };
    let app = match get_app_handle() {
        Some(app) => app,
        None => {
            return Json(
                serde_json::to_value(BrowserResponse::err("App handle not initialized"))
                    .unwrap_or_default(),
            )
        }
    };
    let owner = match resolve_owner(&input.session_id).await {
        Ok(owner) => owner,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let tabs = manager.tabs_of_owner(&owner).await;
    let mut closed: Vec<serde_json::Value> = Vec::new();
    let mut skipped: Vec<serde_json::Value> = Vec::new();

    for (tab_id, session) in tabs {
        let url = manager.url_of(&tab_id).unwrap_or_default();
        let surface = if session.is_headless() { "collector" } else { "panel" };
        if session.is_headless() && session.is_board_visible() {
            skipped.push(serde_json::json!({
                "url": url,
                "surface": surface,
                "reason": "the collector board is showing this page — the user may be using it",
            }));
            continue;
        }
        if manager.close_tab(&app, &tab_id).await.is_some() {
            closed.push(serde_json::json!({ "url": url, "surface": surface }));
        }
    }

    // A collector parked in the board slot is the only thing `close` refuses
    // to touch — right when the user pulled the page in to type a login into
    // it. But the gate is ownership-blind: collapsing the board does not
    // release the slot (`board_visible` stays true), and nothing ever re-parks
    // the current tab, so a collector the agent opened and the user only
    // glanced at never goes idle and the ten-minute reaper can never reach it.
    // Whichever session's page is parked there, giving a browser back is a
    // release, not a claim: take it out of the slot first, then close it like
    // any other tab. The board window itself stays — that one is the user's.
    if closed.is_empty() && skipped.len() == 1 {
        if let Some((tab_id, session)) = manager.board_collector().await {
            crate::collector_board::release_current(&app, &manager, None).await;
            let url = manager.url_of(&tab_id).unwrap_or_default();
            if manager.close_tab(&app, &tab_id).await.is_some() {
                closed.push(serde_json::json!({
                    "url": url,
                    "surface": "collector",
                    "from": "board",
                    "session": session.session_id(),
                }));
                skipped.clear();
            }
        }
    }

    ulog_info!(
        "[browser] closed {} browser tab(s) for session {} ({} kept)",
        closed.len(),
        input.session_id,
        skipped.len()
    );

    Json(
        serde_json::to_value(BrowserResponse::ok(
            serde_json::json!({
                "closed": closed,
                "count": closed.len(),
                "skipped": skipped,
            }),
            false,
        ))
        .unwrap_or_default(),
    )
}

/// `POST /api/browser/navigate` — open a URL in the embedded browser.
///
/// When the Chat has no browser session yet, the handler asks the renderer
/// to open the panel, waits for the webview to appear, then navigates.
///
/// With `new_tab`, the URL lands in an extra tab of the same panel instead of
/// the frontmost one — the agent's way of keeping a reference page open while
/// it works on another.
pub async fn browser_navigate_handler(
    Json(input): Json<BrowserRequest>,
) -> Json<serde_json::Value> {
    let url = input.url.trim().to_string();
    if url.is_empty() {
        return Json(
            serde_json::to_value(BrowserResponse::err("A URL is required")).unwrap_or_default(),
        );
    }

    if input.new_tab {
        return match open_in_new_tab(&input.session_id, &url).await {
            Ok(tab_id) => Json(
                serde_json::to_value(BrowserResponse::ok(
                    serde_json::json!({ "url": url, "tabId": tab_id }),
                    false,
                ))
                .unwrap_or_default(),
            ),
            Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
        };
    }

    let (tab_id, label, opened) = match resolve_or_open_browser(&input, &url).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let app = match get_app_handle() {
        Some(app) => app,
        None => {
            return Json(
                serde_json::to_value(BrowserResponse::err("App handle not initialized"))
                    .unwrap_or_default(),
            )
        }
    };
    let webview = match app.get_webview(&label) {
        Some(webview) => webview,
        None => {
            return Json(
                serde_json::to_value(BrowserResponse::err("Browser webview is no longer alive"))
                    .unwrap_or_default(),
            )
        }
    };
    let webview = &webview;

    let parsed = match crate::browser::parse_agent_url(&url) {
        Ok(parsed) => parsed,
        Err(e) => {
            return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default());
        }
    };

    navigate_and_wait(&label, webview, parsed).await;
    emit_agent_action(&input.session_id, "navigate", &url, None);

    Json(
        serde_json::to_value(BrowserResponse::ok(
            serde_json::json!({ "url": url, "tabId": tab_id }),
            opened,
        ))
        .unwrap_or_default(),
    )
}

/// Navigate `webview` to `url`, pacing the request and waiting for the page.
///
/// The agent's very next command is almost always `browser read`, and reading
/// a DOM that has not been rendered yet returns a skeleton — so the navigate
/// call itself has to mean "the page is there". Waiting here (rather than in
/// `read`) also keeps `read` cheap for the follow-up calls that do not need to
/// wait at all.
///
/// Pacing lives here too: this is the only place the agent starts a
/// navigation, so it is the only place a per-host minimum interval can be
/// enforced. See `browser_throttle` for why reads are exempt.
async fn navigate_and_wait(label: &str, webview: &tauri::Webview, parsed: tauri::Url) {
    let host = parsed.host_str().unwrap_or_default().to_string();
    let target = parsed.to_string();
    browser_throttle::wait_for_host(&host).await;

    let before = current_url(label).await;
    if let Err(e) = webview.navigate(parsed) {
        ulog_warn!("[browser] navigate failed: {e}");
        return;
    }
    wait_for_loaded(label, before.as_deref(), &target, &host).await;
}

/// Current `location.href`, or None when the page cannot be evaluated (fresh
/// webview still booting, mid-navigation).
async fn current_url(label: &str) -> Option<String> {
    let data = run_script(label, &browser_agent::page_state_script())
        .await
        .ok()?;
    data.get("url").and_then(|v| v.as_str()).map(str::to_string)
}

/// Has the page the agent asked for taken over the webview yet?
///
/// `before` is the URL from just before `navigate()`; `None` means it was
/// unreadable, so the pre-navigation document was `about:blank` and only that
/// one must be excluded.
fn has_landed(before: Option<&str>, ready: bool, current_url: &str) -> bool {
    if !ready {
        return false;
    }
    match before {
        // Nothing was readable before the navigate: the webview was blank, so
        // this poll is the first document — provided it is not still blank.
        None => !current_url.is_empty() && current_url != "about:blank",
        // A URL change proves the new document committed. Requirement, not
        // optimisation: the *old* page already reports `complete`, so a poll
        // landing between `navigate()` and the new document would otherwise
        // return the previous page's DOM as if it were the new one.
        Some(prior) => prior != current_url,
    }
}

/// Wait until the webview has finished loading the page it was told to open.
///
/// What "finished" can be observed from: the URL changed away from `before`
/// (proof the new document took over). `readyState` alone is not enough on its
/// own — the *old* page is already `complete`, so a poll that lands before the
/// new document starts would see `complete` and return a skeleton.
///
/// Two cases need a different rule:
/// - `before` is `None` (nothing was readable, e.g. a webview that was still
///   booting): the only page that can be `complete` without being the target
///   is `about:blank`, so that one is excluded and everything else counts.
/// - `before` equals the target (an explicit reload): the URL will never
///   change, so wait `SAME_URL_SETTLE` and give up there. The alternative —
///   waiting `LOAD_TIMEOUT` on every reload — is much worse, and a reload that
///   takes longer than that still returns partial content rather than hanging.
async fn wait_for_loaded(label: &str, before: Option<&str>, target: &str, host: &str) {
    let script = browser_agent::page_state_script();
    let deadline = tokio::time::Instant::now() + LOAD_TIMEOUT;
    let started = tokio::time::Instant::now();
    let is_reload = before == Some(target);
    loop {
        if let Ok(data) = run_script(label, &script).await {
            let ready = data.get("readyState").and_then(|v| v.as_str()) == Some("complete");
            let url = data.get("url").and_then(|v| v.as_str()).unwrap_or_default();
            if has_landed(before, ready, url) || (is_reload && started.elapsed() >= SAME_URL_SETTLE)
            {
                // Record the landing so the next navigation to this host is
                // paced from when the page actually finished, not from when
                // the request was issued.
                browser_throttle::record_navigation(host);
                return;
            }
        }
        if tokio::time::Instant::now() >= deadline {
            ulog_warn!(
                "[browser] page did not finish loading within {:?}; reading whatever rendered",
                LOAD_TIMEOUT
            );
            browser_throttle::record_navigation(host);
            return;
        }
        tokio::time::sleep(Duration::from_millis(150)).await;
    }
}

/// Whether the main window can host a *visible* browser panel right now.
///
/// A hidden or minimized window cannot: `add_child` would still succeed, but
/// the user would be driving a browser that is nowhere on screen — and the
/// renderer would have to steal focus to a window that is not even visible.
/// Windows/Linux do not throttle a hidden WebView2/WebKitGTK child reliably
/// either (only macOS 14+ honours `backgroundThrottling`), so an unattended
/// navigation there can stall on lazy-loaded content.
fn main_window_can_show_panel() -> bool {
    let Some(app) = get_app_handle() else {
        return false;
    };
    let Some(window) = app.get_window("main") else {
        return false;
    };
    window.is_visible().unwrap_or(false) && !window.is_minimized().unwrap_or(false)
}

/// Create a hidden collector for a session that has no browser panel.
///
/// Webview size is deliberately generous even though nothing renders: pages
/// gate lazy-loading and IntersectionObserver work on viewport size, and a
/// 1×1 viewport makes real sites serve their mobile stub or nothing at all.
/// The webview is hidden by `apply_visibility`, not by being tiny.
async fn create_collector(
    input: &BrowserRequest,
    url: &str,
) -> Result<(String, String, bool), String> {
    let manager =
        get_browser_manager().ok_or_else(|| "Browser manager not initialized".to_string())?;
    let app = get_app_handle().ok_or_else(|| "App handle not initialized".to_string())?;

    let session_id = input.session_id.trim();
    if session_id.is_empty() {
        return Err(
            "A browser has to be created for this session, but no session id was provided."
                .to_string(),
        );
    }

    // Without a workspace the collector would fall back to the shared profile
    // and lose every login the user established inside this workspace. That
    // is not a degradation, it is a different account — so it is refused.
    if input.workspace.trim().is_empty() {
        return Err(
            "A browser has to be created for this session, but no workspace was provided — \
             the collecting browser would lose this workspace's logins. \
             Pass `--workspace <path>` (or run from inside the workspace)."
                .to_string(),
        );
    }

    ulog_info!(
        "[browser] no panel for session {} — creating a hidden collector",
        session_id
    );
    let tab_id = crate::browser::create_browser_webview(
        &app,
        manager,
        crate::browser::CreateRequest {
            owner_tab_id: &crate::browser::collector_owner_id(session_id),
            url,
            // Parked off-window. A hidden webview whose bounds are visible
            // would flash for one frame on some compositors before the first
            // `hide()` lands.
            x: -20_000.0,
            y: -20_000.0,
            // A real laptop viewport, not 1×1: sites serve their desktop
            // layout and scroll-lazy content only when the viewport is real.
            width: 1280.0,
            height: 900.0,
            session_id: Some(session_id.to_string()),
            workspace: Some(input.workspace.trim().to_string()),
            headless: true,
        },
    )
    .await?;

    let label = manager
        .session_for_session_id(session_id)
        .await
        .map(|(_, label)| label)
        .ok_or_else(|| "Collector was created but cannot be resolved back".to_string())?;

    Ok((tab_id, label, true))
}

/// Resolve the browser session for `session_id`, opening one if needed.
///
/// Returns `(tab_id, webview_label, opened)`. `opened` is true when a browser
/// had to be created for this call.
///
/// Three outcomes, in order — the ladder is deliberately *observable* rather
/// than guessed up front:
/// 1. the session already has a browser → use it (panel or collector alike);
/// 2. the main window is hidden / minimized → create a collector directly.
///    Asking the renderer here would fail after a 15s timeout for a reason the
///    user cannot act on (there is no visible window to open a panel in);
/// 3. the renderer is asked to open a panel, and **if it does not answer** a
///    collector is created instead. That last rung is what makes scheduled
///    Task / Cron sessions work at all: they have a session id but no Chat
///    tab, so nobody ever answers the event.
///
/// The fallback is not a band-aid: `opened` still reports honestly what
/// happened, and every caller works the same against a hidden webview.
async fn resolve_or_open_browser(
    input: &BrowserRequest,
    url: &str,
) -> Result<(String, String, bool), String> {
    let manager =
        get_browser_manager().ok_or_else(|| "Browser manager not initialized".to_string())?;

    let session_id = input.session_id.trim();
    if !session_id.is_empty() {
        if let Some(found) = manager.session_for_session_id(session_id).await {
            manager.touch_now(&found.0);
            return Ok((found.0, found.1, false));
        }
    } else {
        return Err(
            "No browser is open and no session id was provided — a Chat session is required to open one."
                .to_string(),
        );
    }

    if !main_window_can_show_panel() {
        return create_collector(input, url).await;
    }

    request_browser_open(session_id)
        .await
        .map_err(|e| format!("Could not ask the app to open the browser: {e}"))?;

    if let Some(found) = manager.wait_for_session(session_id, OPEN_TIMEOUT).await {
        return Ok((found.0, found.1, true));
    }

    // Nobody claimed the request. That is the normal shape of a scheduled
    // session (no Chat tab exists to answer), so the headless rung is the
    // answer rather than an error.
    ulog_info!(
        "[browser] renderer did not open a panel for {} in {:?} — falling back to a hidden collector",
        session_id,
        OPEN_TIMEOUT
    );
    create_collector(input, url).await
}

/// One search engine the agent can drive.
///
/// The query is deliberately **not** part of the URL: the browser opens the
/// engine's homepage and types the query into its search box. See
/// `browser_agent::search_type_script` for why a URL is the wrong shape.
struct SearchEngine {
    /// Homepage to open before the query is typed.
    home: &'static str,
    /// Selectors for the engine's search box, most specific first.
    inputs: &'static [&'static str],
}

/// The engines `hamuna browser search` can drive.
///
/// Bing China is the default: its homepage renders for every query without a
/// challenge, and its result markup is what the extractor already knows.
/// 360 and Baidu remain available as alternatives — they are driven the same
/// way, through their own homepages.
const SEARCH_ENGINES: &[(&str, SearchEngine)] = &[
    (
        "bing",
        SearchEngine {
            home: "https://cn.bing.com/",
            inputs: &[
                "#sb_form_q",
                "input[name=q]",
                "textarea[name=q]",
                "input[type=search]",
            ],
        },
    ),
    (
        "360",
        SearchEngine {
            home: "https://www.so.com/",
            inputs: &["#kw", "input[name=q]", "input[type=search]"],
        },
    ),
    (
        "baidu",
        SearchEngine {
            home: "https://www.baidu.com/",
            inputs: &["#kw", "input[name=wd]", "input[type=search]"],
        },
    ),
];

/// The engine to drive when the caller did not name one.
fn resolve_engine_name(raw: &str) -> String {
    let name = raw.trim().to_lowercase();
    if name.is_empty() {
        "bing".to_string()
    } else {
        name
    }
}

/// Look up an engine by name.
fn search_engine_for(name: &str) -> Option<&'static SearchEngine> {
    SEARCH_ENGINES
        .iter()
        .find(|(key, _)| *key == name)
        .map(|(_, spec)| spec)
}

/// The engine names, for error messages.
fn search_engine_names() -> String {
    SEARCH_ENGINES
        .iter()
        .map(|(name, _)| *name)
        .collect::<Vec<_>>()
        .join(", ")
}

/// `POST /api/browser/search` — run a web search in the embedded browser.
///
/// The search runs in the user's own browser session, so a search that
/// needs a login (or that the engine gates by region) behaves exactly as
/// it does for them.
///
/// WHY A TYPED QUERY, NOT A URL
/// ----------------------------
/// The obvious implementation — navigate to `…/search?q=…` and read the DOM
/// — is the one that gets rate-limited. That request is *cold*: no referrer,
/// no warm session, and a shape no human browser produces, so the engine
/// answers with a challenge page, a 429, or an empty result list.
///
/// So the browser opens the engine's homepage, waits for it to render, types
/// the query into the search box and presses Enter — the way a person does
/// it. The engine sees one of its own pages, used the way it is meant to be
/// used, and the rendered result list is read back from the DOM.
pub async fn browser_search_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let query = input.query.trim().to_string();
    if query.is_empty() {
        return Json(
            serde_json::to_value(BrowserResponse::err("A search query is required"))
                .unwrap_or_default(),
        );
    }

    let engine = resolve_engine_name(&input.engine);
    let Some(spec) = search_engine_for(&engine) else {
        return Json(
            serde_json::to_value(BrowserResponse::err(format!(
                "Unknown search engine '{engine}'. Supported: {}.",
                search_engine_names()
            )))
            .unwrap_or_default(),
        );
    };

    // The engine homepage is what a collector would be created on, and it is
    // also the very next navigation below — so pass it as the creation URL
    // instead of creating a blank webview and immediately replacing it.
    let (tab_id, label, opened) = match resolve_or_open_browser(&input, spec.home).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let app = match get_app_handle() {
        Some(app) => app,
        None => {
            return Json(
                serde_json::to_value(BrowserResponse::err("App handle not initialized"))
                    .unwrap_or_default(),
            )
        }
    };
    let webview = match app.get_webview(&label) {
        Some(webview) => webview,
        None => {
            return Json(
                serde_json::to_value(BrowserResponse::err("Browser webview is no longer alive"))
                    .unwrap_or_default(),
            )
        }
    };
    let webview = &webview;

    // ── 1. Open the engine's homepage (no query in the URL) ─────────────
    let parsed = match crate::browser::parse_agent_url(spec.home) {
        Ok(parsed) => parsed,
        Err(e) => {
            return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default());
        }
    };
    // Same per-host pacing as an explicit navigate: a search starts a page
    // load at the engine's host and must not be fired faster than a human
    // would.
    let host = parsed.host_str().unwrap_or_default().to_string();
    browser_throttle::wait_for_host(&host).await;

    let before = current_url(&label).await;
    if let Err(e) = webview.navigate(parsed) {
        return Json(
            serde_json::to_value(BrowserResponse::err(format!("Navigation failed: {e}")))
                .unwrap_or_default(),
        );
    }
    wait_for_loaded(&label, before.as_deref(), spec.home, &host).await;

    // ── 2. Wait for the search box, then type the query into it ────────
    if !wait_for_search_box(&label, spec.inputs).await {
        return Json(
            serde_json::to_value(BrowserResponse::err(format!(
                "The search engine's page ({}) loaded but its search box never appeared.",
                spec.home
            )))
            .unwrap_or_default(),
        );
    }

    let home_url = current_url(&label).await;
    if let Err(e) = run_script(
        &label,
        &browser_agent::search_type_script(&query, spec.inputs),
    )
    .await
    {
        return Json(
            serde_json::to_value(BrowserResponse::err(format!(
                "Could not type the query into the search box: {e}"
            )))
            .unwrap_or_default(),
        );
    }

    // ── 3. Press Enter; fall back to submitting the form ───────────────
    // Enter is what a human presses and most engines act on it. Some ignore
    // a synthetic key event, so the engine's own form submit stands behind
    // it — same fields, same action, same referrer.
    if !wait_for_url_change(&label, home_url.as_deref()).await {
        if let Err(e) = run_script(&label, &browser_agent::search_submit_script(spec.inputs)).await
        {
            return Json(
                serde_json::to_value(BrowserResponse::err(format!(
                    "The search box accepted the query but the engine never searched: {e}"
                )))
                .unwrap_or_default(),
            );
        }
        if !wait_for_url_change(&label, home_url.as_deref()).await {
            return Json(
                serde_json::to_value(BrowserResponse::err(
                    "The search box accepted the query but the engine never searched for it.",
                ))
                .unwrap_or_default(),
            );
        }
    }

    // ── 4. Read the rendered result list ───────────────────────────────
    // The engine renders its result list after the page load event (its own
    // scripts fetch and paint the rows), so the first extraction right after
    // navigation usually sees an empty list. Poll instead of guessing a
    // fixed delay: stop as soon as results appear.
    let script = browser_agent::search_results_script();
    let deadline = std::time::Instant::now() + SEARCH_TIMEOUT;
    let mut last: serde_json::Value = serde_json::json!({ "count": 0 });
    loop {
        match run_script(&label, &script).await {
            Ok(data) => {
                let count = data.get("count").and_then(|v| v.as_u64()).unwrap_or(0);
                if count > 0 {
                    return Json(
                        serde_json::to_value(BrowserResponse::ok(
                            serde_json::json!({
                                "query": query,
                                "engine": engine,
                                "tabId": tab_id,
                                "pageUrl": data.get("pageUrl").cloned().unwrap_or_default(),
                                "results": data.get("results").cloned().unwrap_or_default(),
                                "count": count,
                            }),
                            opened,
                        ))
                        .unwrap_or_default(),
                    );
                }
                last = data;
            }
            Err(e) => {
                // The webview can be mid-navigation, where evaluation fails.
                // Keep polling until the deadline; the last error is only
                // reported if nothing ever succeeds.
                last = serde_json::json!({ "error": e });
            }
        }

        if std::time::Instant::now() >= deadline {
            let count = last.get("count").and_then(|v| v.as_u64()).unwrap_or(0);
            if count == 0 {
                let page_url = last
                    .get("pageUrl")
                    .and_then(|v| v.as_str())
                    .unwrap_or_default()
                    .to_string();
                return Json(
                    serde_json::to_value(BrowserResponse::err(format!(
                        "The search page loaded but no results could be extracted (engine '{engine}', page: {page_url}). The engine may have changed its markup, or it may be blocking this request."
                    )))
                    .unwrap_or_default(),
                );
            }
            return Json(
                serde_json::to_value(BrowserResponse::ok(
                    serde_json::json!({
                        "query": query,
                        "engine": engine,
                        "tabId": tab_id,
                        "pageUrl": last.get("pageUrl").cloned().unwrap_or_default(),
                        "results": last.get("results").cloned().unwrap_or_default(),
                        "count": count,
                    }),
                    opened,
                ))
                .unwrap_or_default(),
            );
        }

        tokio::time::sleep(std::time::Duration::from_millis(600)).await;
    }
}

/// Wait until the engine's search box is in the DOM and can be typed into.
///
/// The homepage's own scripts render the box, and they are not done when
/// `readyState` says "complete" — so the box itself is what gets waited for.
async fn wait_for_search_box(label: &str, inputs: &[&str]) -> bool {
    let script = browser_agent::search_box_script(inputs);
    let deadline = tokio::time::Instant::now() + SEARCH_BOX_TIMEOUT;
    loop {
        if let Ok(data) = run_script(label, &script).await {
            if data.get("found").and_then(|v| v.as_bool()) == Some(true) {
                return true;
            }
        }
        if tokio::time::Instant::now() >= deadline {
            return false;
        }
        tokio::time::sleep(Duration::from_millis(250)).await;
    }
}

/// Wait until the page navigated away from `before`.
///
/// Proof that the query was actually sent: the engine either rendered its
/// result page (the URL changed) or nothing happened (it did not).
async fn wait_for_url_change(label: &str, before: Option<&str>) -> bool {
    let script = browser_agent::page_state_script();
    let deadline = tokio::time::Instant::now() + SUBMIT_TIMEOUT;
    loop {
        if let Ok(data) = run_script(label, &script).await {
            let ready = data.get("readyState").and_then(|v| v.as_str()) == Some("complete");
            let url = data.get("url").and_then(|v| v.as_str()).unwrap_or_default();
            if ready && before != Some(url) {
                return true;
            }
        }
        if tokio::time::Instant::now() >= deadline {
            return false;
        }
        tokio::time::sleep(Duration::from_millis(200)).await;
    }
}

/// `POST /api/browser/read` — page content.
///
/// Returns raw HTML by default; the Node side converts it to markdown. The
/// `format` field selects a different representation for callers that don't
/// want the round trip.
pub async fn browser_read_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let (_tab_id, label) = match resolve_browser(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let script = browser_agent::read_script(&input.root);
    match run_script(&label, &script).await {
        Ok(data) => {
            show_view_scan(&label, "read");
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

/// `POST /api/browser/wait` — wait for a selector, URL substring or JS
/// expression, polling inside Rust. One HTTP hop for the whole wait instead
/// of one per 250 ms tick.
pub async fn browser_wait_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let strict = {
        input.selector.trim().is_empty() && input.url.trim().is_empty()
    };
    let (_tab_id, label) = match if strict {
        resolve_browser_strict(&input.session_id).await
    } else {
        resolve_browser(&input.session_id).await
    } {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let kind = input.wait_kind.trim().to_ascii_lowercase();
    let (script, what) = if kind == "url" || (kind.is_empty() && !input.url.trim().is_empty()) {
        (
            browser_agent::wait_url_script(&input.url),
            format!("URL containing {}", input.url),
        )
    } else if kind == "expression"
        || kind == "expr"
        || (kind.is_empty() && !input.script.trim().is_empty())
    {
        if input.script.trim().is_empty() {
            return Json(
                serde_json::to_value(BrowserResponse::err("wait expression is empty"))
                    .unwrap_or_default(),
            );
        }
        (
            browser_agent::wait_expression_script(&input.script),
            format!("expression {}", input.script),
        )
    } else if !input.selector.trim().is_empty() {
        (
            browser_agent::wait_selector_script(&input.selector),
            format!("selector {}", input.selector),
        )
    } else {
        return Json(
            serde_json::to_value(BrowserResponse::err(
                "wait needs a selector, a url substring, or an expr.",
            ))
            .unwrap_or_default(),
        );
    };

    let app = match get_app_handle() {
        Some(app) => app,
        None => {
            return Json(
                serde_json::to_value(BrowserResponse::err("App handle not initialized"))
                    .unwrap_or_default(),
            )
        }
    };
    let webview = match app.get_webview(&label) {
        Some(w) => w,
        None => {
            return Json(
                serde_json::to_value(BrowserResponse::err(format!(
                    "Browser webview '{label}' is no longer alive"
                )))
                .unwrap_or_default(),
            )
        }
    };

    let timeout_ms = if input.wait_timeout_ms == 0 {
        15_000
    } else {
        input.wait_timeout_ms.clamp(500, 30_000)
    };
    let deadline = tokio::time::Instant::now() + Duration::from_millis(timeout_ms);
    loop {
        // A navigation can kill the callback; bound each probe so the wait
        // keeps polling instead of spending the whole budget on one stale doc.
        match eval_value(&webview, &script, Duration::from_secs(3)).await {
            Ok(serde_json::Value::Bool(true)) => {
                return Json(
                    serde_json::to_value(BrowserResponse::ok(
                        serde_json::json!({ "matched": true }),
                        false,
                    ))
                    .unwrap_or_default(),
                );
            }
            Ok(_) => {}
            Err(e) => {
                if tokio::time::Instant::now() >= deadline {
                    return Json(
                        serde_json::to_value(BrowserResponse::err(format!(
                            "Timed out after {timeout_ms}ms waiting for {what}: {e}"
                        )))
                        .unwrap_or_default(),
                    );
                }
            }
        }
        if tokio::time::Instant::now() >= deadline {
            return Json(
                serde_json::to_value(BrowserResponse::err(format!(
                    "Timed out after {timeout_ms}ms waiting for {what}"
                )))
                .unwrap_or_default(),
            );
        }
        tokio::time::sleep(Duration::from_millis(100)).await;
    }
}

/// `POST /api/browser/snapshot` — the actionable outline of the page.
///
/// Read-only, so it resolves leniently like `read` / `fields`: the agent may
/// inspect the browser it is about to use. The response's `text` is what the
/// agent sees; `refs` maps each `@N` back to the `>>>`-deep selector the
/// click / fill handlers accept, and the CLI's script runner resolves refs
/// through it.
pub async fn browser_snapshot_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let (_tab_id, label) = match resolve_browser(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let script = browser_agent::snapshot_script(input.full_page, &input.root);
    let scope = format!("snapshot:{}:{}", input.full_page, input.root);
    match run_script(&label, &script).await {
        Ok(data) => {
            show_view_scan(&label, &scope);
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

/// `POST /api/browser/publish-wait` — poll until the submit control can be
/// clicked, and report what it is waiting on.
///
/// WHY THE POLL LIVES HERE AND NOT IN THE SIDECAR
/// ----------------------------------------------
/// Every wait in this module is Rust-side for the same reason: one eval is
/// one round trip, and a loop of them across the Management API would pay a
/// full HTTP hop per iteration. More importantly, the readiness rule itself
/// ("visible AND not disabled/aria-disabled/covered, confirmed twice") belongs
/// next to `__hamunaBlocked`, which is the only thing that can evaluate it.
///
/// The caller gets a verdict, not a boolean: `ready: false` with a `blocked`
/// reason and the elapsed time is what lets a publish flow say "the page
/// never finished processing the video" instead of a bare timeout.
pub async fn browser_publish_wait_handler(
    Json(input): Json<BrowserRequest>,
) -> Json<serde_json::Value> {
    let (_tab_id, label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let script = browser_agent::publish_wait_script(&input.selector, &input.text);
    let deadline = tokio::time::Instant::now() + PUBLISH_READY_TIMEOUT;
    let started = tokio::time::Instant::now();
    let mut last_blocked = String::from("not polled yet");
    let mut last_label = String::new();
    let mut ready_passes = 0u32;

    loop {
        match run_script(&label, &script).await {
            Ok(data) => {
                let ready = data.get("ready").and_then(|v| v.as_bool()) == Some(true);
                // A permanent refusal (the locator matched a navigation link,
                // not a submit control) will never clear by waiting: return
                // now so the caller reports "nothing was submitted" instead of
                // burning the whole readiness timeout.
                if data.get("permanent").and_then(|v| v.as_bool()) == Some(true) {
                    return Json(
                        serde_json::to_value(BrowserResponse::ok(
                            serde_json::json!({
                                "ready": false,
                                "permanent": true,
                                "blocked": data.get("blocked").cloned().unwrap_or(serde_json::Value::Null),
                                "label": data.get("label").cloned().unwrap_or(serde_json::Value::Null),
                                "url": data.get("url").cloned().unwrap_or(serde_json::Value::Null),
                                "waitedMs": started.elapsed().as_millis() as u64,
                            }),
                            false,
                        ))
                        .unwrap_or_default(),
                    );
                }
                if ready {
                    ready_passes += 1;
                    if let Some(l) = data.get("label").and_then(|v| v.as_str()) {
                        last_label = l.to_string();
                    }
                    if ready_passes >= 2 {
                        return Json(
                            serde_json::to_value(BrowserResponse::ok(
                                serde_json::json!({
                                    "ready": true,
                                    "waitedMs": started.elapsed().as_millis() as u64,
                                    "label": last_label,
                                    "url": data.get("url").cloned().unwrap_or(serde_json::Value::Null),
                                }),
                                false,
                            ))
                            .unwrap_or_default(),
                        );
                    }
                } else {
                    ready_passes = 0;
                    if let Some(b) = data.get("blocked").and_then(|v| v.as_str()) {
                        last_blocked = b.to_string();
                    }
                    if let Some(l) = data.get("label").and_then(|v| v.as_str()) {
                        last_label = l.to_string();
                    }
                }
            }
            Err(e) => {
                // A page mid-navigation answers evals with an error. That is
                // not fatal — the control may exist on the new document.
                ready_passes = 0;
                last_blocked = e;
            }
        }

        if tokio::time::Instant::now() >= deadline {
            return Json(
                serde_json::to_value(BrowserResponse::ok(
                    serde_json::json!({
                        "ready": false,
                        "blocked": last_blocked,
                        "label": last_label,
                        "waitedMs": started.elapsed().as_millis() as u64,
                    }),
                    false,
                ))
                .unwrap_or_default(),
            );
        }

        let sleep = if ready_passes > 0 {
            PUBLISH_READY_CONFIRM
        } else {
            PUBLISH_READY_POLL
        };
        tokio::time::sleep(sleep).await;
    }
}

/// Decide a publish verdict from the three kinds of evidence.
///
/// The ORDER is the safety rule, not an accident:
///   1. Navigation to the work list is the only evidence a stale element
///      cannot fake, so it wins outright.
///   2. A refusal phrase outranks a success phrase. The success list is a
///      loose substring match — 抖音's 「成功」 also matches 「上传成功」, which
///      a refused publish still shows while it says 「请上传图片」. When both
///      match, the refusal is the more specific claim; reading it as success
///      is precisely the bug this whole path exists to kill.
///   3. Only then does a success phrase decide.
fn publish_verdict(navigated: bool, failed: bool, succeeded: bool) -> &'static str {
    if navigated {
        "success"
    } else if failed {
        "failure"
    } else if succeeded {
        "success"
    } else {
        "unverified"
    }
}

/// Did the click move the page to the platform's work list?
///
/// Requires that the page was NOT already on the work list before the click
/// (`start_url` comes from `publish-wait`, read just before clicking). A
/// navigation entry like 「作品发布」 links straight to the work list, so
/// "the URL now contains success_url" alone would call that a publish.
fn publish_navigated(url: &str, success_url: &str, start_url: &str, markers: &[String]) -> bool {
    let fresh = |needle: &str| {
        !needle.is_empty()
            && url.contains(needle)
            && (start_url.is_empty() || !start_url.contains(needle))
    };
    fresh(success_url) || markers.iter().any(|m| fresh(m))
}

/// `POST /api/browser/publish-verdict` — read what the page says after a
/// publish click.
///
/// Polls `publish_verdict_script` until the page's own words decide it: a
/// failure phrase, a success phrase, or a move to the work-list URL. The
/// caller passes those phrases because they are platform policy, not browser
/// mechanics; this handler only owns the waiting and the evidence.
///
/// Returns `verdict: "success" | "failure" | "unverified"`. `unverified` is a
/// real answer, not a fallback: a platform that neither navigates nor toasts
/// leaves no evidence, and inventing one would be worse than admitting it.
pub async fn browser_publish_verdict_handler(
    Json(input): Json<BrowserRequest>,
) -> Json<serde_json::Value> {
    let (_tab_id, label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let script = browser_agent::publish_verdict_script();
    let deadline = tokio::time::Instant::now() + PUBLISH_VERDICT_TIMEOUT;
    let started = tokio::time::Instant::now();
    let mut last_url = String::new();
    let mut last_toasts: Vec<String> = Vec::new();

    loop {
        if let Ok(data) = run_script(&label, &script).await {
            let url = data
                .get("url")
                .and_then(|v| v.as_str())
                .unwrap_or_default()
                .to_string();
            let toasts: Vec<String> = data
                .get("toasts")
                .and_then(|v| v.as_array())
                .map(|arr| {
                    arr.iter()
                        .filter_map(|t| t.as_str().map(|s| s.to_string()))
                        .collect()
                })
                .unwrap_or_default();

            // The URL is checked before the phrases: a navigation to the work
            // list is the strongest evidence there is, and it can land while a
            // stale success toast from an earlier action is still on screen.
            // `start_url` keeps a link that merely opens the work list from
            // counting as a publish. Stale toasts are already filtered out by
            // `publish_verdict_script` (it drops anything in the pre-click
            // baseline snapshot).
            let navigated = publish_navigated(
                &url,
                &input.success_url,
                &input.start_url,
                &input.success_url_markers,
            );
            let joined = toasts.join(" | ");
            let failed = !input.failure_phrases.is_empty()
                && input
                    .failure_phrases
                    .iter()
                    .any(|p| !p.is_empty() && joined.contains(p));
            let succeeded = !input.success_phrases.is_empty()
                && input
                    .success_phrases
                    .iter()
                    .any(|p| !p.is_empty() && joined.contains(p));

            if navigated || succeeded || failed {
                let verdict = publish_verdict(navigated, failed, succeeded);
                return Json(
                    serde_json::to_value(BrowserResponse::ok(
                        serde_json::json!({
                            "verdict": verdict,
                            "url": url,
                            "toasts": toasts,
                            "waitedMs": started.elapsed().as_millis() as u64,
                        }),
                        false,
                    ))
                    .unwrap_or_default(),
                );
            }
            if !url.is_empty() {
                last_url = url;
            }
            if !toasts.is_empty() {
                last_toasts = toasts;
            }
        }

        if tokio::time::Instant::now() >= deadline {
            return Json(
                serde_json::to_value(BrowserResponse::ok(
                    serde_json::json!({
                        "verdict": "unverified",
                        "url": last_url,
                        "toasts": last_toasts,
                        "waitedMs": started.elapsed().as_millis() as u64,
                    }),
                    false,
                ))
                .unwrap_or_default(),
            );
        }
        tokio::time::sleep(PUBLISH_VERDICT_POLL).await;
    }
}

/// `POST /api/browser/net` — the requests the page fetched for itself.
///
/// This is the only way to read exact platform numbers: the UI rounds them
/// (`1.2w`), and the endpoints cannot be re-requested (signed per call). See
/// `browser_agent::net_log_script` for the recording side and its caps.
///
/// Read-only and side-effect free, so it belongs in the auto-allowed set.
pub async fn browser_net_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let (_tab_id, label) = match resolve_browser(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let body_of = input.body_of.and_then(|n| usize::try_from(n).ok());
    let script = browser_agent::net_log_script(&input.match_pattern, body_of);
    match run_script(&label, &script).await {
        Ok(data) => {
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

/// `POST /api/browser/download` — fetch one URL and write it into the workspace.
///
/// WHY THIS IS NOT `eval`
/// ----------------------
/// A page's own `fetch` cannot produce the bytes: `eval` is a single
/// synchronous expression whose return value is serialised into a JS string,
/// so a video would have to become base64 inside the page and then cross the
/// IPC hop as source text. The transfer that actually works is a real HTTP
/// request from the Rust side, which is what this handler does.
///
/// WHY STRICT RESOLUTION
/// ---------------------
/// The URL comes from page content the agent just read — the shape where a
/// prompt injection would try to make it fetch something else. `strict` keeps
/// the verb from acting on a browser owned by another workspace, and the URL
/// is then gated twice: scheme must be https, host must not be private
/// (`browser::is_private_agent_host`, the same check `open` uses), and the
/// same gate runs again on every redirect hop. Without the per-hop check a
/// public host could 302 into `127.0.0.1` and hand the agent this app's own
/// admin API.
///
/// The file lands through `write_workspace_file_no_follow`: workspace-scoped,
/// no symlinked parents, atomic rename. Bytes are bounded at
/// `MAX_DOWNLOAD_BYTES` while streaming, so a mis-aimed URL cannot fill memory
/// before anyone notices.
pub async fn browser_download_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let fail = |e: String| Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default());

    let (tab_id, _label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return fail(e),
    };

    let manager = match get_browser_manager() {
        Some(m) => m,
        None => return fail("Browser manager not initialized".to_string()),
    };

    // The workspace the browser belongs to wins over the request's own
    // `workspace`: the file is being pulled with *that* workspace's login, so
    // it belongs in that workspace. Falling back to the request value only
    // covers a browser created before workspaces were recorded.
    let session_workspace = manager
        .collector_by_id(&tab_id)
        .await
        .and_then(|s| s.workspace().map(str::to_string));
    let workspace = session_workspace
        .or_else(|| Some(input.workspace.trim().to_string()).filter(|w| !w.is_empty()));
    let Some(workspace) = workspace else {
        return fail(
            "This browser has no workspace recorded, so there is nowhere to save the file. Pass --workspace <path>."
                .to_string(),
        );
    };
    let workspace_root = match validate_workspace_root(&workspace) {
        Ok(root) => root,
        Err(e) => return fail(e),
    };

    let target_url = match parse_download_url(&input.download_url) {
        Ok(url) => url,
        Err(e) => return fail(e),
    };

    let referer = if input.referer.trim().is_empty() {
        download_referer(manager.url_of(&tab_id).as_deref(), &target_url)
    } else {
        input.referer.trim().to_string()
    };

    let relative = if input.output.trim().is_empty() {
        default_download_relative(&target_url)
    } else {
        input.output.trim().to_string()
    };

    // External host: the user's proxy is wanted here, and `reqwest::Client::builder`
    // is banned repo-wide by clippy for exactly this reason (the allow below).
    #[allow(clippy::disallowed_methods)]
    let builder = reqwest::Client::builder()
        .connect_timeout(DOWNLOAD_CONNECT_TIMEOUT)
        .timeout(DOWNLOAD_TOTAL_TIMEOUT)
        .redirect(reqwest::redirect::Policy::custom(|attempt| {
            if attempt.previous().len() >= 5 {
                return attempt.error("too many redirects");
            }
            let url = attempt.url();
            if url.scheme() != "https" {
                return attempt.error("redirect left https");
            }
            if crate::browser::is_private_agent_host(url.host_str().unwrap_or("")) {
                return attempt.error("redirect target is a private address");
            }
            attempt.follow()
        }))
        .user_agent(BROWSER_USER_AGENT);
    let client = match crate::proxy_config::build_client_with_proxy(builder) {
        Ok(client) => client,
        Err(e) => return fail(e),
    };

    let mut request = client.get(target_url.clone());
    if !referer.is_empty() {
        request = request.header(reqwest::header::REFERER, &referer);
    }
    let response = match request.send().await {
        Ok(resp) => resp,
        Err(e) => return fail(format!("Download failed: {e}")),
    };
    if !response.status().is_success() {
        return fail(format!(
            "Download failed: {target_url} returned HTTP {}",
            response.status().as_u16()
        ));
    }
    // A CDN serves media or nothing. `text/html` on a success status is the
    // platform's anti-bot / login-wall page, and saving it as `.mp4` would
    // hand the agent a file that exists, has a plausible size, and is wrong.
    if let Some(ctype) = response
        .headers()
        .get(reqwest::header::CONTENT_TYPE)
        .and_then(|v| v.to_str().ok())
    {
        if ctype.trim_start().to_ascii_lowercase().starts_with("text/html") {
            return fail(format!(
                "Download failed: {target_url} returned an HTML page instead of a file (anti-bot or login wall). Re-read the page's own request with `hamuna browser net` and use the URL from there."
            ));
        }
    }
    if let Some(declared) = response.content_length() {
        if declared > MAX_DOWNLOAD_BYTES as u64 {
            return fail(format!(
                "Refusing to download {declared} bytes (limit {} MiB). This URL is probably not a single clip.",
                MAX_DOWNLOAD_BYTES / (1024 * 1024)
            ));
        }
    }

    use futures_util::StreamExt;
    let mut bytes: Vec<u8> = Vec::with_capacity(
        response
            .content_length()
            .unwrap_or(0)
            .min(MAX_DOWNLOAD_BYTES as u64) as usize,
    );
    let mut stream = response.bytes_stream();
    while let Some(chunk) = stream.next().await {
        let chunk = match chunk {
            Ok(chunk) => chunk,
            Err(e) => return fail(format!("Download interrupted: {e}")),
        };
        if bytes.len().saturating_add(chunk.len()) > MAX_DOWNLOAD_BYTES {
            return fail(format!(
                "Download exceeded {} MiB and was aborted.",
                MAX_DOWNLOAD_BYTES / (1024 * 1024)
            ));
        }
        bytes.extend_from_slice(&chunk);
    }

    let written = match write_workspace_file_no_follow(&workspace_root, &relative, &bytes) {
        Ok(path) => path,
        Err(e) => return fail(e),
    };

    ulog_info!(
        "[browser] download {} bytes → {} (workspace {})",
        bytes.len(),
        relative,
        workspace
    );

    Json(
        serde_json::to_value(BrowserResponse::ok(
            serde_json::json!({
                "relativePath": relative,
                "fullPath": written.to_string_lossy(),
                "sizeBytes": bytes.len(),
                "url": target_url.as_str(),
                "referer": referer,
            }),
            false,
        ))
        .unwrap_or_default(),
    )
}

/// Validate a `download` target: https only, non-empty host, not private.
///
/// Deliberately **not** `parse_agent_url` — that one also accepts `http`, and a
/// plain-http download is a downgrade the browser's own navigation does not
/// have to make here (a CDN that only speaks http would serve a page over http
/// too, which `open` already refuses).
fn parse_download_url(raw: &str) -> Result<reqwest::Url, String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err(
            "A download URL is required: pass the media URL read from `hamuna browser net`."
                .to_string(),
        );
    }
    let url = trimmed
        .parse::<reqwest::Url>()
        .map_err(|e| format!("Invalid download URL: {e}"))?;
    if url.scheme() != "https" {
        return Err(format!(
            "Only https URLs can be downloaded (got '{}')",
            url.scheme()
        ));
    }
    if url.host_str().unwrap_or("").is_empty() || crate::browser::is_private_agent_host(url.host_str().unwrap_or("")) {
        return Err("The agent cannot download from private or loopback addresses".to_string());
    }
    Ok(url)
}

/// The `Referer` a download carries when the caller did not name one.
///
/// The page the browser is on is the honest answer: the CDN allow-lists the
/// platform's own pages, and the agent reached the media URL by reading that
/// page's network log. Falls back to the download URL's own origin when the
/// browser has no recorded URL (a fresh collector, or one that never
/// navigated). Empty means the caller gets no Referer at all, which is better
/// than inventing one.
fn download_referer(page_url: Option<&str>, target: &reqwest::Url) -> String {
    let from_page = page_url
        .and_then(|u| u.parse::<reqwest::Url>().ok())
        .filter(|u| matches!(u.scheme(), "https" | "http"))
        .map(|u| format!("{}://{}/", u.scheme(), u.host_str().unwrap_or("")))
        .filter(|r| !r.ends_with("//"));
    match from_page {
        Some(r) => r,
        None => match target.host_str() {
            Some(host) if !host.is_empty() => format!("https://{host}/"),
            _ => String::new(),
        },
    }
}

/// Destination when the caller did not name one.
///
/// `hamuna_files/temp/` is the gitignored scratch area the captcha save already
/// uses; a timestamped name keeps two downloads of the same clip from
/// overwriting each other. The extension comes from the URL path, which for a
/// platform CDN is the real one (`.../video.mp4?...`).
fn default_download_relative(target: &reqwest::Url) -> String {
    let last = target
        .path_segments()
        .and_then(|segments| segments.last())
        .unwrap_or("")
        .to_string();
    let mut name = String::with_capacity(last.len());
    for ch in last.chars() {
        if ch.is_ascii_alphanumeric() || matches!(ch, '.' | '-' | '_') {
            name.push(ch);
        } else {
            name.push('_');
        }
    }
    let name = name.trim_matches('.');
    let name = if name.is_empty() { "download" } else { name };
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    format!("hamuna_files/temp/{stamp}-{name}")
}

/// `POST /api/browser/click` — click an element, and report whether it worked.
///
/// WHY THIS IS THREE EVALS, NOT ONE
/// --------------------------------
/// The scripts this module runs must each be a single synchronous expression
/// (see `browser_agent`'s `scripts_are_self_contained_expressions`), so
/// "snapshot → click → wait → snapshot" cannot live in one script: there is no
/// `await` and no top-level `;` available to sequence it. The wait moves out
/// to Rust, and the two snapshots become separate evals.
///
/// WHY IT MATTERS
/// --------------
/// `click` used to answer `{tag, label}` no matter what happened. An agent
/// clicking 发布 into a dead overlay got the same answer as one that
/// succeeded, so it kept clicking — eight page reloads in one logged session.
/// The comparison below is what lets it stop: `changed: false` on a click that
/// reports as delivered is a real signal to re-read the page, not retry.
///
/// Deliberately absent: any retry of the click itself. Retrying inside the
/// verb would hide the failure the response is meant to surface.
pub async fn browser_click_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let (tab_id, label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let snapshot = browser_agent::page_snapshot_script();
    let before = run_script(&label, &snapshot).await.ok();

    // Human pacing first, then a gesture that travels, hovers, presses and
    // releases over a few hundred ms. Both halves matter: the wait spaces the
    // Agent's clicks out, the gesture gives the page a pointer trail with a
    // held-down pause. See `browser_throttle` and `human_click_script`.
    browser_throttle::wait_for_gesture(&tab_id).await;
    let script = browser_agent::human_click_script(&input.selector, &input.text);
    let clicked = match run_script(&label, &script).await {
        Ok(data) => data,
        Err(e) => {
            return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default())
        }
    };

    tokio::time::sleep(CLICK_SETTLE).await;
    let mut after = run_script(&label, &snapshot).await.ok();
    // A click that navigated leaves the old document mid-teardown, where the
    // snapshot can fail outright. One retry beats reporting `unknown` for a
    // click whose effect is a page load.
    if after.is_none() {
        tokio::time::sleep(CLICK_NAV_RETRY).await;
        after = run_script(&label, &snapshot).await.ok();
    }

    let action_label = clicked
        .get("label")
        .and_then(|v| v.as_str())
        .unwrap_or_default()
        .to_string();
    let action_target = clicked
        .get("selector")
        .and_then(|v| v.as_str())
        .map(|s| s.to_string());

    let mut data = clicked;
    attach_click_effect(&mut data, before.as_ref(), after.as_ref());
    emit_agent_action(
        &input.session_id,
        "click",
        &action_label,
        action_target.as_deref(),
    );
    Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
}

/// Add `changed` / `urlChanged` / `page` to a click response.
///
/// `changed` is `null` on the wire when either snapshot is missing: "we could
/// not measure" and "nothing changed" are different answers, and collapsing
/// them into `false` would tell an agent to stop retrying a click we never
/// actually observed. That includes the `before` side — without it there is
/// nothing to compare against, and guessing `changed: true` would be just as
/// false as guessing `false`.
fn attach_click_effect(
    data: &mut serde_json::Value,
    before: Option<&serde_json::Value>,
    after: Option<&serde_json::Value>,
) {
    let Some(obj) = data.as_object_mut() else {
        return;
    };
    let (Some(before), Some(after)) = (before, after) else {
        obj.insert("changed".into(), serde_json::Value::Null);
        return;
    };

    let field = |v: &serde_json::Value, key: &str| {
        v.get(key).cloned().unwrap_or(serde_json::Value::Null)
    };
    let url_changed = field(before, "url") != field(after, "url");

    // The digest covers the labels of every visible interactive element, so a
    // menu opening, a modal appearing, or a button swapping 发布 → 发布中 all
    // register. Count is compared separately: a page can swap one control for
    // another with a matching total.
    obj.insert(
        "changed".into(),
        serde_json::Value::Bool(
            url_changed
                || field(before, "digest") != field(after, "digest")
                || field(before, "count") != field(after, "count"),
        ),
    );
    obj.insert("urlChanged".into(), serde_json::Value::Bool(url_changed));
    obj.insert(
        "page".into(),
        serde_json::json!({
            "url": field(after, "url"),
            "title": field(after, "title"),
        }),
    );
    obj.insert("fromUrl".into(), field(before, "url"));
}

/// `POST /api/browser/eval` — run a JS expression in the page and return its value.
///
/// WHY THIS EXISTS
/// ---------------
/// Every other verb returns a shape this module decided in advance
/// (`markdown`, `{tag,label}`, `{offset,moved}`). A page that needs a
/// *structured* read — "give me every work card as `{id, likes}`, plus the
/// publish time derived from the id" — has no verb: the agent would have to
/// regex the markdown and hope the layout holds. `eval` closes that gap the
/// same way `agent-browser eval` does: one expression in, its JSON-serialised
/// value out.
///
/// Safety envelope, all inherited from `eval_in_webview`: the expression is
/// embedded as `return (<expr>)`, so it must be a single synchronous
/// expression — no `await`, no top-level `;`. A rejected expression comes back
/// as `{ok:false, error}` instead of a dead call.
///
/// The script is NOT `INSTALL_HELPERS`-prefixed: helpers exist for locating
/// and acting on elements, and a read-only query has no use for them. Paying
/// their install cost on every `eval` would be waste, and a caller that wants
/// them can just write the query.
pub async fn browser_eval_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    // Strict: an eval can do anything a page can, including navigation. It must
    // not run in another workspace's browser.
    let (_tab_id, label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    if input.script.trim().is_empty() {
        return Json(
            serde_json::to_value(BrowserResponse::err(
                "An expression is required (--expr <js>, or `--stdin` to read it from stdin).",
            ))
            .unwrap_or_default(),
        );
    }

    // A generous bound: a query that walks a long list is legitimately slower
    // than a snapshot, but a wedged page still must not hang the turn.
    const EVAL_SCRIPT_TIMEOUT: Duration = Duration::from_secs(30);
    let app = match get_app_handle() {
        Some(app) => app,
        None => {
            return Json(
                serde_json::to_value(BrowserResponse::err("App handle not initialized"))
                    .unwrap_or_default(),
            )
        }
    };
    let webview = match app.get_webview(&label) {
        Some(w) => w,
        None => {
            return Json(
                serde_json::to_value(BrowserResponse::err(format!(
                    "Browser webview '{label}' is no longer alive"
                )))
                .unwrap_or_default(),
            )
        }
    };

    // Must go through `eval_value`, not `eval_in_webview`: the latter hands
    // back the transport envelope (`{ok, data}`), and forwarding that made
    // `data.result` an object where callers expect the page's array —
    // bench-find answered `NO_CANDIDATES` on a fully rendered page. A page
    // throw (`ok:false`) looked like a successful read of an object too.
    match eval_value(&webview, &input.script, EVAL_SCRIPT_TIMEOUT).await {
        Ok(value) => {
            Json(serde_json::to_value(BrowserResponse::ok(value, false)).unwrap_or_default())
        }
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

/// `POST /api/browser/scroll` — move the viewport of the current page.
///
/// Scrolling is not a page-content read but it is not a no-op either: it moves
/// what the user is looking at. It therefore goes through the **strict**
/// session resolution, like every other verb that changes the page — an agent
/// must not scroll a browser that belongs to another workspace.
pub async fn browser_scroll_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let (_tab_id, label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let to = match input.to.trim().to_ascii_lowercase().as_str() {
        "" => "",
        "top" => "top",
        "bottom" => "bottom",
        other => {
            let msg = format!("Unknown scroll destination '{other}'. Use top or bottom.");
            return Json(serde_json::to_value(BrowserResponse::err(msg)).unwrap_or_default());
        }
    };

    if to.is_empty() && input.delta == 0 && input.selector.is_empty() && input.text.is_empty() {
        return Json(serde_json::to_value(BrowserResponse::err(
            "Nothing to scroll: pass a pixel offset, top/bottom, or a target to bring into view.",
        ))
        .unwrap_or_default());
    }

    let script = browser_agent::scroll_script(input.delta, to, &input.selector, &input.text);
    match run_script(&label, &script).await {
        Ok(data) => {
            let target = data
                .get("target")
                .and_then(|v| v.as_str())
                .unwrap_or_default();
            emit_agent_action(&input.session_id, "scroll", target, None);
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

/// `POST /api/browser/fill` — set an input's value.
pub async fn browser_fill_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let (_tab_id, label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let script = browser_agent::fill_script(&input.selector, &input.text, &input.value);
    match run_script(&label, &script).await {
        Ok(data) => {
            let target = data
                .get("label")
                .and_then(|v| v.as_str())
                .unwrap_or_default();
            emit_agent_action(
                &input.session_id,
                "fill",
                target,
                Some(if input.selector.is_empty() {
                    &input.text
                } else {
                    &input.selector
                }),
            );
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

/// `POST /api/browser/press` — send one key (optionally with modifiers) to an
/// element, or to whatever is focused when no target is given.
pub async fn browser_press_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let (_tab_id, label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    if input.key.trim().is_empty() {
        return Json(
            serde_json::to_value(BrowserResponse::err(
                "press needs a key: Enter, Tab, Escape, ArrowDown, Control+a, …".to_string(),
            ))
            .unwrap_or_default(),
        );
    }

    let script = browser_agent::press_script(&input.selector, &input.text, &input.key);
    match run_script(&label, &script).await {
        Ok(data) => {
            let target = data
                .get("label")
                .and_then(|v| v.as_str())
                .unwrap_or(&input.key);
            emit_agent_action(
                &input.session_id,
                "press",
                target,
                Some(if input.selector.is_empty() {
                    &input.text
                } else {
                    &input.selector
                }),
            );
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

/// `POST /api/browser/select-option` — pick an option in a native `<select>`.
pub async fn browser_select_option_handler(
    Json(input): Json<BrowserRequest>,
) -> Json<serde_json::Value> {
    let (_tab_id, label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let script = browser_agent::select_option_script(&input.selector, &input.text, &input.value);
    match run_script(&label, &script).await {
        Ok(data) => {
            let target = data
                .get("label")
                .and_then(|v| v.as_str())
                .unwrap_or_default();
            emit_agent_action(
                &input.session_id,
                "select-option",
                target,
                Some(if input.selector.is_empty() {
                    &input.text
                } else {
                    &input.selector
                }),
            );
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

/// `POST /api/browser/hover` — move the pointer onto an element without
/// pressing it (menus and tooltips open on hover, never on click).
pub async fn browser_hover_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let (tab_id, label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    browser_throttle::wait_for_gesture(&tab_id).await;
    let script = browser_agent::human_hover_script(&input.selector, &input.text);
    match run_script(&label, &script).await {
        Ok(data) => {
            let target = data
                .get("label")
                .and_then(|v| v.as_str())
                .unwrap_or_default();
            emit_agent_action(
                &input.session_id,
                "hover",
                target,
                Some(if input.selector.is_empty() {
                    &input.text
                } else {
                    &input.selector
                }),
            );
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

/// `POST /api/browser/dblclick` — two advancing presses plus a `dblclick`.
pub async fn browser_dblclick_handler(
    Json(input): Json<BrowserRequest>,
) -> Json<serde_json::Value> {
    let (_tab_id, label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let script = browser_agent::dblclick_script(&input.selector, &input.text);
    match run_script(&label, &script).await {
        Ok(data) => {
            let target = data
                .get("label")
                .and_then(|v| v.as_str())
                .unwrap_or_default();
            emit_agent_action(
                &input.session_id,
                "dblclick",
                target,
                Some(if input.selector.is_empty() {
                    &input.text
                } else {
                    &input.selector
                }),
            );
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

/// `POST /api/browser/upload` — select a local file in a file input.
///
/// Reads the file and hands it to the page two ways, picked by size:
///
/// - **≤ `MAX_UPLOAD_BYTES`** — base64-inline, one eval. The proven path for
///   stills.
/// - **bigger** — chunked (`upload_begin` / `upload_chunk` / `upload_finalize`).
///   This is the video path: a clip no longer has to fit in a single JS
///   string literal. See `browser_agent::upload_begin_script`.
///
/// The bytes always travel **inline**, never fetched from a URL: the page is
/// a third-party site (creator.douyin.com), and handing it a URL to pull
/// bytes from would be both a CORS gamble and a way to point a logged-in
/// session at an address of our choosing. The chunks arrive as script text
/// and are decoded in place.
///
/// Fails loudly instead of silently doing nothing when the page has no file
/// input: a publish flow that "succeeded" without the media attached is worse
/// than one that stopped.
pub async fn browser_upload_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let (_tab_id, label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    // Multi-file upload (Douyin 图文 takes up to 12 images in one pick).
    // `files` wins over `file`. Each file rides its own eval, so the 50 MB
    // management-API body limit stays irrelevant, and the page is told once
    // at the end — one `change` carrying the whole `FileList`, the same shape
    // a native multi-select produces.
    let multi: Vec<String> = input
        .files
        .iter()
        .map(|p| p.trim().to_string())
        .filter(|p| !p.is_empty())
        .collect();
    if !multi.is_empty() {
        let result = upload_many(&label, &input.selector, &input.text, &multi).await;
        if result.0.get("ok").and_then(|v| v.as_bool()) == Some(true) {
            emit_agent_action(
                &input.session_id,
                "upload",
                &format!("{} files", multi.len()),
                Some(&input.selector),
            );
        }
        return result;
    }

    let raw = input.file.trim();
    if raw.is_empty() {
        return Json(
            serde_json::to_value(BrowserResponse::err(
                "A local file path is required (--file <path>)",
            ))
            .unwrap_or_default(),
        );
    }

    let path = match crate::commands::validate_file_path(raw) {
        Ok(p) => p,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };
    let bytes = match std::fs::read(&path) {
        Ok(b) => b,
        Err(e) => {
            return Json(
                serde_json::to_value(BrowserResponse::err(format!(
                    "Could not read {}: {e}",
                    path.display()
                )))
                .unwrap_or_default(),
            )
        }
    };
    if bytes.len() > MAX_VIDEO_UPLOAD_BYTES {
        return Json(
            serde_json::to_value(BrowserResponse::err(format!(
                "File is {} MiB, over the {} MiB ceiling for in-page uploads.",
                bytes.len() / (1024 * 1024),
                MAX_VIDEO_UPLOAD_BYTES / (1024 * 1024)
            )))
            .unwrap_or_default(),
        );
    }

    let file_name = path
        .file_name()
        .map(|n| n.to_string_lossy().to_string())
        .unwrap_or_else(|| "upload.bin".to_string());
    // Same extension→MIME table the attachment protocol uses, so an upload
    // and a preview of the same file agree on its type.
    let mime = crate::attachment_protocol::mime_from_ext(&path);

    if bytes.len() <= MAX_UPLOAD_BYTES {
        use base64::Engine;
        let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
        let script = browser_agent::upload_script(
            &input.selector,
            &input.text,
            &file_name,
            mime,
            &b64,
            true,
        );
        return match run_script(&label, &script).await {
            Ok(data) => {
                emit_agent_action(
                    &input.session_id,
                    "upload",
                    &file_name,
                    Some(&input.selector),
                );
                Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
            }
            Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
        };
    }

    match upload_chunked(&label, &input.selector, &input.text, &file_name, mime, &bytes).await {
        Ok(data) => {
            emit_agent_action(
                &input.session_id,
                "upload",
                &file_name,
                Some(&input.selector),
            );
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

/// Attach several local files to **one** file input, then notify the page once.
///
/// Douyin 图文 publishes 1–12 images through a single native multi-select: the
/// site reads `input.files` on `change` and uploads whatever the list holds.
/// So every file is appended first (with `change` suppressed), and a single
/// [`browser_agent::upload_commit_script`] fires the one `change` at the end.
///
/// Firing `change` per file is not just wasteful — the uploader re-scans the
/// growing list each time and can upload earlier images twice.
///
/// Every file is still size-checked on its own: a multi-file request must not
/// become a way around the 12 MiB inline ceiling.
async fn upload_many(
    label: &str,
    selector: &str,
    text: &str,
    paths: &[String],
) -> Json<serde_json::Value> {
    use base64::Engine;

    for (i, raw) in paths.iter().enumerate() {
        let path = match crate::commands::validate_file_path(raw) {
            Ok(p) => p,
            Err(e) => {
                return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default())
            }
        };
        let bytes = match std::fs::read(&path) {
            Ok(b) => b,
            Err(e) => {
                return Json(
                    serde_json::to_value(BrowserResponse::err(format!(
                        "Could not read {}: {e}",
                        path.display()
                    )))
                    .unwrap_or_default(),
                )
            }
        };
        if bytes.len() > MAX_UPLOAD_BYTES {
            return Json(
                serde_json::to_value(BrowserResponse::err(format!(
                    "{} is {} MiB; multi-file upload is for stills (≤ {} MiB each). \
                     Video is one file per publish — pass a single --file.",
                    path.display(),
                    bytes.len() / (1024 * 1024),
                    MAX_UPLOAD_BYTES / (1024 * 1024)
                )))
                .unwrap_or_default(),
            );
        }
        let file_name = path
            .file_name()
            .map(|n| n.to_string_lossy().to_string())
            .unwrap_or_else(|| format!("upload-{}.bin", i + 1));
        let mime = crate::attachment_protocol::mime_from_ext(&path);
        let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes);
        // Suppress `change` on every file but the last; the commit script
        // below fires it once, after the whole list is in place.
        let script = browser_agent::upload_script(selector, text, &file_name, mime, &b64, false);
        if let Err(e) = run_script(label, &script).await {
            return Json(
                serde_json::to_value(BrowserResponse::err(format!(
                    "File {}/{} ({}): {e}",
                    i + 1,
                    paths.len(),
                    file_name
                )))
                .unwrap_or_default(),
            );
        }
    }

    let commit = browser_agent::upload_commit_script(selector, text);
    match run_script(label, &commit).await {
        Ok(data) => Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default()),
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

/// Push a file into the page in chunks and assemble it there.
///
/// The single-shot path puts the whole file into one JS string literal, which
/// caps it at `MAX_UPLOAD_BYTES`. Video does not fit in that, so the bytes
/// travel as several evals and the page builds the `File` from them.
///
/// The bytes are split on **raw** byte boundaries and each piece is base64'd
/// on its own: `atob` needs a self-contained string, and the page concatenates
/// the decoded pieces, so the file reassembles byte-for-byte.
async fn upload_chunked(
    label: &str,
    selector: &str,
    text: &str,
    file_name: &str,
    mime: &str,
    bytes: &[u8],
) -> Result<serde_json::Value, String> {
    use base64::Engine;

    let begin = browser_agent::upload_begin_script(selector, text, file_name, mime);
    run_script(label, &begin).await?;

    let ranges = chunk_ranges(bytes.len());
    for (i, range) in ranges.iter().enumerate() {
        let b64 = base64::engine::general_purpose::STANDARD.encode(&bytes[range.clone()]);
        let script = browser_agent::upload_chunk_script(&b64);
        run_script(label, &script)
            .await
            .map_err(|e| format!("Upload chunk {}/{} failed: {e}", i + 1, ranges.len()))?;
    }

    let finalize = browser_agent::upload_finalize_script(selector, text);
    run_script(label, &finalize).await
}

/// `POST /api/browser/submit` — submit a form.
///
/// The CLI gates this behind user approval; the handler itself does not
/// re-check, because by the time it runs the approval already happened.
pub async fn browser_submit_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let (_tab_id, label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let script = browser_agent::submit_script(&input.selector, &input.text);
    match run_script(&label, &script).await {
        Ok(data) => {
            let target = data
                .get("label")
                .and_then(|v| v.as_str())
                .unwrap_or_default();
            emit_agent_action(&input.session_id, "submit", target, None);
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

/// `POST /api/browser/images` — list the page's visible images.
///
/// The agent needs this before it can see a captcha: it returns a stable
/// index per image, and `image-data` takes that index back. The `src` URL is
/// informational only — a captcha URL usually resolves differently per
/// cookie, so the agent must not fetch it from outside the page.
pub async fn browser_images_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let (_tab_id, label) = match resolve_browser(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let script = browser_agent::document_images_script();
    match run_script(&label, &script).await {
        Ok(data) => {
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

/// `POST /api/browser/fields` — the page's visible form fields and buttons,
/// each with a CSS selector that resolves to it.
///
/// The discovery primitive for agent-driven forms: without it the agent can
/// click buttons it can read but cannot find the textbox it has to type into.
pub async fn browser_fields_handler(
    Json(input): Json<BrowserRequest>,
) -> Json<serde_json::Value> {
    let (_tab_id, label) = match resolve_browser(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let script = browser_agent::fields_script();
    match run_script(&label, &script).await {
        Ok(data) => {
            show_view_scan(&label, "fields");
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

/// `POST /api/browser/image-data` — one image's pixels, as a data URL.
///
/// Read in-page via canvas (`browser_agent::image_data_script` explains why),
/// so the bytes are exactly what the user is looking at. A cross-origin image
/// fails loudly instead of returning a different picture.
pub async fn browser_image_data_handler(
    Json(input): Json<BrowserRequest>,
) -> Json<serde_json::Value> {
    let (_tab_id, label) = match resolve_browser(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    let script = browser_agent::image_data_script(input.index, MAX_IMAGE_EDGE);
    match run_script(&label, &script).await {
        Ok(data) => {
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

/// `POST /api/browser/login` — fill username + password and report whether a
/// captcha stands in the way.
///
/// Deliberately does NOT submit: the caller needs a chance to read the captcha
/// first. `submit` stays a separate, user-approved step.
pub async fn browser_login_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let (_tab_id, label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    };

    if input.username.is_empty() {
        return Json(
            serde_json::to_value(BrowserResponse::err(
                "A username is required (--user <name>)",
            ))
            .unwrap_or_default(),
        );
    }
    if input.password.is_empty() {
        return Json(
            serde_json::to_value(BrowserResponse::err(
                "A password is required (--password-stdin reads it from stdin)",
            ))
            .unwrap_or_default(),
        );
    }

    let script = browser_agent::login_script(&input.username, &input.password);
    match run_script(&label, &script).await {
        Ok(data) => {
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default()),
    }
}

// ──────────────────────────────────────────────────────────
// Shared execution
// ──────────────────────────────────────────────────────────

/// Tell the renderer what the agent just did, so the user can see it.
///
/// The embedded browser is a live window the user watches, but an OS-level
/// webview has no cursor: a programmatic click looks identical to the page
/// moving on its own. The renderer draws a short chip from this event and the
/// in-page `__hamunaFlash` outline marks the element itself.
///
/// Best-effort by design: no app handle, an empty session id (cron / IM), or
/// a closed panel must never turn a successful action into a failed command.
fn emit_agent_action(session_id: &str, action: &str, label: &str, target: Option<&str>) {
    if session_id.is_empty() {
        return;
    }
    let Some(app) = get_app_handle() else { return };
    use tauri::Emitter;
    let _ = app.emit(
        "browser:agent-action",
        serde_json::json!({
            "sessionId": session_id,
            "action": action,
            "label": label,
            "target": target.filter(|t| !t.is_empty()),
        }),
    );
}
/// Client coordinates, or an error naming both fields.
fn need_point(input: &BrowserRequest) -> Result<(f64, f64), String> {
    match (input.x, input.y) {
        (Some(x), Some(y)) if x.is_finite() && y.is_finite() => Ok((x, y)),
        _ => Err("A point is required: --x <px> --y <px> (client coordinates, CSS px from the viewport top-left)."
            .to_string()),
    }
}

/// `POST /api/browser/click-xy` — one real mouse click at a viewport point.
///
/// For pages with no element to target (canvas editors, maps, chart
/// libraries). Shares `browser_click_handler`'s before/after effect report so
/// "clicked" and "the click did nothing" stay distinguishable.
pub async fn browser_click_xy_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let fail = |e: String| Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default());
    let (x, y) = match need_point(&input) {
        Ok(p) => p,
        Err(e) => return fail(e),
    };
    let (tab_id, label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return fail(e),
    };

    let snapshot = browser_agent::page_snapshot_script();
    let before = run_script(&label, &snapshot).await.ok();
    browser_throttle::wait_for_gesture(&tab_id).await;
    let clicked = match run_script(&label, &browser_agent::human_click_xy_script(x, y)).await {
        Ok(data) => data,
        Err(e) => return fail(e),
    };
    tokio::time::sleep(CLICK_SETTLE).await;
    let mut after = run_script(&label, &snapshot).await.ok();
    if after.is_none() {
        tokio::time::sleep(CLICK_NAV_RETRY).await;
        after = run_script(&label, &snapshot).await.ok();
    }

    let action_label = clicked
        .get("label")
        .and_then(|v| v.as_str())
        .unwrap_or_default()
        .to_string();
    let mut data = clicked;
    attach_click_effect(&mut data, before.as_ref(), after.as_ref());
    emit_agent_action(
        &input.session_id,
        "click-xy",
        &action_label,
        Some(&format!("({}, {})", x, y)),
    );
    Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
}

/// `POST /api/browser/paste` — one real `paste` into an editable element.
///
/// `html` may be empty (plain text only). The response reports whether an
/// editor handled the paste (`pasted`) or the text was typed in as a fallback
/// (`insertedPlainText`), plus the text length before and after — the box's
/// own length is what proves the editor took it.
pub async fn browser_paste_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let fail = |e: String| Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default());
    let (_tab_id, label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return fail(e),
    };
    if input.selector.is_empty() && input.text.is_empty() {
        return fail("paste needs a target: --selector <css> (an input, textarea or contenteditable).".to_string());
    }
    let html = Some(input.html.as_str()).filter(|h| !h.is_empty());
    let script = browser_agent::paste_script(&input.selector, &input.value, html);
    match run_script(&label, &script).await {
        Ok(data) => {
            let target = data.get("label").and_then(|v| v.as_str()).unwrap_or_default();
            emit_agent_action(
                &input.session_id,
                "paste",
                target,
                Some(if input.selector.is_empty() { &input.text } else { &input.selector }),
            );
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => fail(e),
    }
}

/// `POST /api/browser/scroll-at` — wheel or drag at a viewport point.
///
/// `mode` is `wheel` (default), `wheelTo` (wheel until the `selector`/`text`
/// target is on screen) or `drag` (press → move by `delta`/`dx` → release).
pub async fn browser_scroll_at_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    let fail = |e: String| Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default());
    let (x, y) = match need_point(&input) {
        Ok(p) => p,
        Err(e) => return fail(e),
    };
    let (_tab_id, label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return fail(e),
    };
    let mode = input.mode.trim().to_ascii_lowercase();
    let mode = match mode.as_str() {
        "" | "wheel" | "wheels" => "wheel",
        "wheelto" => "wheelTo",
        "drag" => "drag",
        other => return fail(format!("Unknown scroll-at mode '{other}'. Use wheel, wheelTo or drag.")),
    };
    if mode == "wheelTo" && input.selector.is_empty() && input.text.is_empty() {
        return fail("wheelTo needs a selector or text to scroll until it is visible.".to_string());
    }
    // `delta` is the vertical motion; a drag with `dx` moves sideways.
    let dx = input
        .mode
        .trim()
        .to_ascii_lowercase()
        .contains("drag")
        .then_some(input.dx)
        .unwrap_or(0);
    let script = browser_agent::pointer_scroll_script(x, y, mode, dx, input.delta, &input.selector, &input.text);
    match run_script(&label, &script).await {
        Ok(data) => {
            let target = data
                .get("label")
                .and_then(|v| v.as_str())
                .or_else(|| data.get("tag").and_then(|v| v.as_str()))
                .unwrap_or_default();
            emit_agent_action(&input.session_id, "scroll-at", target, Some(mode));
            Json(serde_json::to_value(BrowserResponse::ok(data, false)).unwrap_or_default())
        }
        Err(e) => fail(e),
    }
}

/// `POST /api/browser/screenshot` — capture the page as a PNG into the workspace.
///
/// The encoded PNG never travels inside the response: `eval` returns a string
/// and a full-page capture is many megabytes of base64 on the IPC hop, which
/// is the large-payload case the `/refs/:id` and `maybeSpill` machinery exists
/// to avoid. It is written straight into `hamuna_files/temp/` and the agent
/// gets the workspace-relative path, which its file tools can read.
pub async fn browser_screenshot_handler(Json(input): Json<BrowserRequest>) -> Json<serde_json::Value> {
    use base64::Engine as _;
    use image::ImageEncoder as _;

    let fail = |e: String| Json(serde_json::to_value(BrowserResponse::err(e)).unwrap_or_default());
    let (tab_id, label) = match resolve_browser_strict(&input.session_id).await {
        Ok(found) => found,
        Err(e) => return fail(e),
    };

    let capture = match run_script(&label, &browser_agent::screenshot_script(input.full)).await {
        Ok(data) => data,
        Err(e) => return fail(e),
    };
    let data_url = match capture.get("dataUrl").and_then(|v| v.as_str()) {
        Some(d) if !d.is_empty() => d,
        _ => return fail("The page returned no image — the capture came back empty.".to_string()),
    };
    let b64 = match data_url.split_once("base64,") {
        Some((_, rest)) => rest,
        None => return fail("The page returned a malformed data URL.".to_string()),
    };
    let rgba = match base64::engine::general_purpose::STANDARD.decode(b64) {
        Ok(bytes) => bytes,
        Err(e) => return fail(format!("Could not decode the page image: {e}")),
    };
    let img = match image::load_from_memory(&rgba) {
        Ok(img) => img,
        Err(e) => return fail(format!("Could not read the page image: {e}")),
    };
    let canvas_w = capture
        .get("canvasWidth")
        .and_then(|v| v.as_u64())
        .unwrap_or(img.width() as u64);
    let canvas_h = capture
        .get("canvasHeight")
        .and_then(|v| v.as_u64())
        .unwrap_or(img.height() as u64);
    // The page may have drawn on a scaled canvas (device pixel ratio), so map
    // every image pixel back to exactly one CSS pixel: the coordinates the
    // agent reads off this file are the coordinates `click-xy` takes.
    let scaled;
    let img: &image::DynamicImage = if img.width() != canvas_w as u32 || img.height() != canvas_h as u32 {
        scaled = img.resize_exact(canvas_w as u32, canvas_h as u32, image::imageops::FilterType::Triangle);
        &scaled
    } else {
        &img
    };
    let rgba8 = img.to_rgba8();
    let (width, height) = rgba8.dimensions();
    let mut png = Vec::new();
    if let Err(e) = image::codecs::png::PngEncoder::new(&mut png).write_image(
        rgba8.as_raw(),
        width,
        height,
        image::ColorType::Rgba8.into(),
    ) {
        return fail(format!("Could not encode the screenshot: {e}"));
    }

    let manager = match get_browser_manager() {
        Some(m) => m,
        None => return fail("Browser manager not initialized".to_string()),
    };
    let workspace = manager
        .collector_by_id(&tab_id)
        .await
        .and_then(|s| s.workspace().map(str::to_string))
        .or_else(|| Some(input.workspace.trim().to_string()).filter(|w| !w.is_empty()));
    let Some(workspace) = workspace else {
        return fail(
            "This browser has no workspace recorded, so there is nowhere to save the image. Pass --workspace <path>."
                .to_string(),
        );
    };
    let workspace_root = match validate_workspace_root(&workspace) {
        Ok(root) => root,
        Err(e) => return fail(e),
    };
    let stamp = std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|d| d.as_millis())
        .unwrap_or(0);
    let relative = format!("hamuna_files/temp/screenshot-{stamp}.png");
    let written = match write_workspace_file_no_follow(&workspace_root, &relative, &png) {
        Ok(path) => path,
        Err(e) => return fail(e),
    };
    ulog_info!(
        "[browser] screenshot {}x{} → {} (workspace {})",
        width,
        height,
        relative,
        workspace
    );
    Json(
        serde_json::to_value(BrowserResponse::ok(
            serde_json::json!({
                "path": relative,
                "fullPath": written.to_string_lossy(),
                "bytes": png.len(),
                "width": width,
                "height": height,
                "fullPage": input.full,
            }),
            false,
        ))
        .unwrap_or_default(),
    )
}



/// Run a built-in script in the webview identified by `label`, unwrapping the envelope.
async fn run_script(label: &str, script: &str) -> Result<serde_json::Value, String> {
    let app = get_app_handle().ok_or_else(|| "App handle not initialized".to_string())?;
    let webview = app
        .get_webview(label)
        .ok_or_else(|| format!("Browser webview '{label}' is no longer alive"))?;

    eval_value(&webview, script, EVAL_TIMEOUT).await
}

/// Show, on the page, which elements a VIEW action just took.
///
/// `read` / `snapshot` / `fields` leave no other trace: the agent quietly takes
/// a copy and the user cannot tell what was read. This starts the pointer
/// sweep in the page and returns immediately — it is fire-and-forget so an
/// animation can never delay or fail the extraction it is describing, and so
/// no caller has to handle an error from something purely cosmetic.
fn show_view_scan(label: &str, scope: &str) {
    let label = label.to_string();
    let scope = scope.to_string();
    tauri::async_runtime::spawn(async move {
        let Some(app) = get_app_handle() else { return };
        let Some(webview) = app.get_webview(&label) else { return };
        let _ = webview.eval(browser_agent::scan_view_script(12, &scope));
    });
}

/// Ask the renderer to open the browser panel for a Chat session.
///
/// The webview is an OS-level overlay positioned over a React container, so
/// only the renderer knows where to put it. Rust emits a request event; the
/// renderer opens the split panel and reports back the container bounds.
pub async fn request_browser_open(session_id: &str) -> Result<(), String> {
    let app = get_app_handle().ok_or_else(|| "App handle not initialized".to_string())?;
    use tauri::Emitter;
    app.emit(
        "browser:agent-open-request",
        serde_json::json!({ "sessionId": session_id }),
    )
    .map_err(|e| format!("Failed to request browser open: {e}"))
}

/// Open `url` in an extra tab of the session's browser panel.
///
/// Only the renderer can create a webview (it owns the container geometry), so
/// this is a round trip: ask the renderer, then wait for the new tab to show
/// up in the registry. The new tab becomes the owner's frontmost one, which is
/// also the one the agent drives next.
async fn open_in_new_tab(session_id: &str, url: &str) -> Result<String, String> {
    let manager =
        get_browser_manager().ok_or_else(|| "Browser manager not initialized".to_string())?;

    let owner = manager
        .owner_for_session_id(session_id)
        .await
        .ok_or_else(|| {
            format!(
                "No browser is open for session {session_id}. Run `hamuna browser open <url>` first."
            )
        })?;

    // A collector has no tab strip and no renderer listening for the open
    // request — waiting for one would always burn the full timeout.
    if manager
        .tabs_of_owner(&owner)
        .await
        .first()
        .is_some_and(|(_, session)| session.is_headless())
    {
        return Err(
            "The collecting browser only holds one page — navigate it instead of opening a new tab."
                .to_string(),
        );
    }

    let before = manager.tabs_of_owner(&owner).await.len();
    if !manager.has_tab_capacity(&owner).await {
        return Err(format!(
            "This browser already has {before} tabs — close one before opening another."
        ));
    }

    request_browser_new_tab(&owner, url).await?;

    let deadline = std::time::Instant::now() + NEW_TAB_TIMEOUT;
    loop {
        let tabs = manager.tabs_of_owner(&owner).await;
        if tabs.len() > before {
            let (tab_id, _) = tabs.last().expect("tabs is non-empty");
            return Ok(tab_id.clone());
        }
        if std::time::Instant::now() >= deadline {
            return Err("Timed out waiting for the new browser tab to open.".to_string());
        }
        tokio::time::sleep(std::time::Duration::from_millis(120)).await;
    }
}

/// Ask the renderer to create one more browser tab for `owner_tab_id`.
///
/// The event name carries the owner so a Chat tab only reacts to its own
/// request — several browser panels can be open at once.
pub async fn request_browser_new_tab(owner_tab_id: &str, url: &str) -> Result<(), String> {
    let app = get_app_handle().ok_or_else(|| "App handle not initialized".to_string())?;
    use tauri::Emitter;
    app.emit(
        &format!("browser:agent-new-tab-request:{owner_tab_id}"),
        serde_json::json!({ "url": url }),
    )
    .map_err(|e| format!("Failed to request a new browser tab: {e}"))
}

#[cfg(test)]
mod tests {
    use super::has_landed;
    use super::{
        default_download_relative, download_referer, parse_download_url, publish_navigated,
        publish_verdict,
        resolve_engine_name, search_engine_for, search_engine_names, MAX_UPLOAD_BYTES,
        MAX_VIDEO_UPLOAD_BYTES, SEARCH_ENGINES,
    };

    /// `download` must not become the second way into this app's own admin API
    /// or the LAN. `open` already refuses those; the fetch has to as well,
    /// because it is the verb that actually talks to the network.
    #[test]
    fn a_download_url_must_be_public_https() {
        assert!(parse_download_url("").is_err());
        assert!(parse_download_url("http://cdn.example.com/a.mp4").is_err());
        assert!(parse_download_url("file:///etc/passwd").is_err());
        assert!(parse_download_url("javascript:alert(1)").is_err());
        assert!(parse_download_url("https://127.0.0.1/x").is_err());
        assert!(parse_download_url("https://169.254.169.254/latest/meta-data").is_err());
        assert!(parse_download_url("https://192.168.1.1/x").is_err());
        assert!(parse_download_url("https://[::1]/x").is_err());
        assert!(parse_download_url("https://v3-web.douyinvod.com/a/b/clip.mp4?x=1").is_ok());
    }

    /// The referer default is "the page this browser is on", origin only. A CDN
    /// allow-lists origins, not full paths, and the page path changes per work.
    /// With no recorded page the target's own origin is the fallback — never an
    /// invented host.
    #[test]
    fn a_download_referer_defaults_to_the_page_origin() {
        let target = parse_download_url("https://v3-web.douyinvod.com/a/clip.mp4").unwrap();
        assert_eq!(
            download_referer(Some("https://www.douyin.com/video/1234567"), &target),
            "https://www.douyin.com/"
        );
        assert_eq!(
            download_referer(Some("https://www.douyin.com/"), &target),
            "https://www.douyin.com/"
        );
        assert_eq!(
            download_referer(None, &target),
            "https://v3-web.douyinvod.com/"
        );
    }

    /// The default destination is a scratch path with the URL's own filename.
    /// A query-string-heavy CDN URL must not put `?` or `/` into the name, and
    /// the result must stay workspace-relative or the writer rejects it.
    ///
    /// Percent escapes are **not** decoded: decoding would need a new crate
    /// dependency for a cosmetic gain, and `%` is not a path separator, so the
    /// encoded form is already safe. The invariant to pin is that no
    /// separator or query marker survives — not that the name is pretty.
    #[test]
    fn a_default_download_path_is_a_safe_workspace_relative_name() {
        let url = parse_download_url("https://v3-web.douyinvod.com/a/b/clip%2C1.mp4?x=1").unwrap();
        let rel = default_download_relative(&url);
        assert!(rel.starts_with("hamuna_files/temp/"), "{rel}");
        // Exactly one path segment after the fixed prefix: nothing may inject
        // a second separator or a query marker into the file name.
        let file_name = rel.rsplit('/').next().unwrap_or("");
        assert!(!file_name.is_empty(), "{rel}");
        assert!(rel.matches('/').count() == 2, "{rel}");
        assert!(!file_name.contains('?'), "{rel}");
        assert!(!file_name.contains('%'), "{rel}");
        assert!(!file_name.starts_with('.'), "{rel}");
        assert!(rel.ends_with(".mp4"), "{rel}");

        let bare = default_download_relative(&parse_download_url("https://cdn.example.com/").unwrap());
        assert!(bare.ends_with("-download"), "{bare}");
    }

    /// The refusal-vs-success ordering is the one thing that must never flip:
    /// 「请上传图片」 and 「上传成功」 can both be on screen at once, and the
    /// success list is a loose substring match. Reading that as success is the
    /// original bug, so pin the precedence instead of trusting the if-chain.
    #[test]
    fn a_refusal_phrase_outranks_a_success_phrase() {
        assert_eq!(publish_verdict(false, true, true), "failure");
        assert_eq!(publish_verdict(false, true, false), "failure");
        assert_eq!(publish_verdict(false, false, true), "success");
        // Navigation is the only evidence a stale toast cannot fake.
        assert_eq!(publish_verdict(true, true, true), "success");
        // Nothing said anything — that is a real answer, not a success.
        assert_eq!(publish_verdict(false, false, false), "unverified");
        // Reachability: moving from the upload page to the work list is
        // evidence; plain substring still works when the caller gave no
        // start_url (older server).
        assert!(publish_navigated(
            "https://creator.douyin.com/creator-micro/content/manage",
            "/content/manage",
            "https://creator.douyin.com/creator-micro/content/upload",
            &[],
        ));
        assert!(publish_navigated(
            "https://creator.douyin.com/creator-micro/content/manage",
            "/content/manage",
            "",
            &[],
        ));
        // Already on the work list before the click: being there now says
        // nothing (2026-12-20: a clicked nav link「作品发布」landed here and
        // read as a successful publish).
        assert!(!publish_navigated(
            "https://creator.douyin.com/creator-micro/content/manage",
            "/content/manage",
            "https://creator.douyin.com/creator-micro/content/manage",
            &[],
        ));
        assert!(!publish_navigated(
            "https://creator.douyin.com/creator-micro/content/upload",
            "/content/manage",
            "https://creator.douyin.com/creator-micro/content/upload",
            &[],
        ));
        assert!(!publish_navigated("https://example.com", "", "", &[]));
        // Xiaohongshu: redirect back to the publish page with `published=true`
        // (2026-12-21 real publish — no toast, no work-list jump).
        let markers = vec!["published=true".to_string()];
        assert!(publish_navigated(
            "https://creator.xiaohongshu.com/publish/publish?source=&published=true",
            "https://creator.xiaohongshu.com/new/note-manager",
            "https://creator.xiaohongshu.com/publish/publish?from=homepage&target=image",
            &markers,
        ));
        // Same URL already had the marker before the click → not evidence.
        assert!(!publish_navigated(
            "https://creator.xiaohongshu.com/publish/publish?source=&published=true",
            "",
            "https://creator.xiaohongshu.com/publish/publish?source=&published=true",
            &markers,
        ));
    }

    /// The click verdict must distinguish "nothing changed" from "could not
    /// measure". A missing snapshot reported as `false` tells the agent to
    /// stop retrying a click nobody observed; reported as `true` it tells the
    /// agent a dead click worked. Both are wrong, so both are `null`.
    #[test]
    fn a_click_we_could_not_measure_reports_null_not_false() {
        let mut data = serde_json::json!({ "tag": "button", "label": "发布" });
        super::attach_click_effect(&mut data, None, None);
        assert!(data["changed"].is_null(), "{data}");

        let mut data = serde_json::json!({ "tag": "button", "label": "发布" });
        let after = serde_json::json!({ "url": "u", "title": "t", "count": 3, "digest": 7 });
        super::attach_click_effect(&mut data, None, Some(&after));
        assert!(data["changed"].is_null(), "{data}");
    }

    /// The verdict itself: URL, element count, or label digest moving is an
    /// effect; identical snapshots are not.
    #[test]
    fn a_click_that_moved_nothing_reports_false() {
        let before = serde_json::json!({ "url": "u", "title": "t", "count": 3, "digest": 7 });
        let cases = [
            (before.clone(), before.clone(), false),
            (
                before.clone(),
                serde_json::json!({ "url": "u2", "title": "t", "count": 3, "digest": 7 }),
                true,
            ),
            (
                before.clone(),
                serde_json::json!({ "url": "u", "title": "t", "count": 4, "digest": 7 }),
                true,
            ),
            (
                before.clone(),
                serde_json::json!({ "url": "u", "title": "t", "count": 3, "digest": 8 }),
                true,
            ),
        ];
        for (b, a, expected) in cases {
            let mut data = serde_json::json!({ "tag": "button" });
            super::attach_click_effect(&mut data, Some(&b), Some(&a));
            assert_eq!(data["changed"], expected, "before={b} after={a}");
        }
    }

    /// A write without a session id must be refused — not silently aimed at
    /// whichever browser was opened last (which may be another workspace's).
    #[tokio::test]
    async fn write_actions_refuse_to_act_without_a_session_id() {
        let err = super::resolve_browser_strict("")
            .await
            .expect_err("must refuse");
        assert!(
            err.contains("session id"),
            "错误要说清缺的是 session id: {err}"
        );
    }

    /// Regression guard for "`hamuna browser open https://x` followed by
    /// `hamuna browser read` returns the *previous* page".
    ///
    /// The old page already reports `readyState == complete`, so a poll that
    /// lands between `navigate()` and the new document starting would look
    /// settled. Requiring the URL to change is what makes the wait honest.
    #[test]
    fn a_still_complete_previous_page_has_not_landed() {
        assert!(!has_landed(
            Some("https://example.com/old"),
            true,
            "https://example.com/old"
        ));
        // Mid-navigation the URL can be the new one while the document is
        // still loading; that is not landed either.
        assert!(!has_landed(
            Some("https://example.com/old"),
            false,
            "https://example.com/new"
        ));
    }

    #[test]
    fn a_committed_new_document_has_landed() {
        assert!(has_landed(
            Some("https://example.com/old"),
            true,
            "https://example.com/new"
        ));
    }

    /// A webview that was blank before the navigate has nothing to compare
    /// against, so `about:blank` itself must be the only thing rejected.
    #[test]
    fn a_blank_webview_lands_on_the_first_real_document() {
        assert!(!has_landed(None, true, "about:blank"));
        assert!(!has_landed(None, true, ""));
        assert!(!has_landed(None, false, "https://example.com/new"));
        assert!(has_landed(None, true, "https://example.com/new"));
    }

    /// `close` is the one browser verb that can destroy another workspace's
    /// state, so it must never take the "whichever browser was used last"
    /// fallback. Pinning this at the handler boundary — not inside
    /// `resolve_owner` — is deliberate: someone relaxing `resolve_owner` for
    /// `state` / `tabs` must not thereby make `close` act across workspaces.
    #[tokio::test]
    async fn close_refuses_an_empty_session_id_before_resolving_an_owner() {
        let input: super::BrowserRequest =
            serde_json::from_value(serde_json::json!({})).expect("every field defaults");
        let axum::Json(body) = super::browser_close_handler(axum::Json(input)).await;
        assert_eq!(body["ok"], serde_json::json!(false), "empty id must be refused: {body}");
        let error = body["error"].as_str().expect("the refusal carries a message");
        assert!(
            error.contains("session id"),
            "the error has to name what is missing: {error}"
        );
    }

    /// The whole point of the typed search: the query never rides in a URL.
    ///
    /// A cold `…/search?q=…` request is what the engine's anti-bot measures
    /// a scraper by, and it answers with a challenge page or an empty result
    /// list. If an engine homepage ever grows a query string, the search
    /// silently goes back to that shape.
    #[test]
    fn no_engine_home_carries_a_query() {
        for (name, spec) in SEARCH_ENGINES {
            assert!(
                !spec.home.contains('?'),
                "engine '{name}' would put the query in the URL: {}",
                spec.home
            );
            assert!(
                !spec.inputs.is_empty(),
                "engine '{name}' has no search box to type into"
            );
        }
    }

    #[test]
    fn the_default_engine_is_bing_china() {
        assert_eq!(resolve_engine_name(""), "bing");
        assert_eq!(resolve_engine_name("  "), "bing");
        assert_eq!(resolve_engine_name("BING"), "bing");
        assert_eq!(resolve_engine_name("360"), "360");
        let spec = search_engine_for(&resolve_engine_name("")).expect("bing must exist");
        assert_eq!(spec.home, "https://cn.bing.com/");
    }

    #[test]
    fn an_unknown_engine_is_refused_by_name() {
        assert!(search_engine_for("bing").is_some());
        assert!(search_engine_for("duckduckgo").is_none());
        // The error has to name the engines that do work.
        assert!(search_engine_names().contains("bing"));
        assert!(search_engine_names().contains("baidu"));
    }

    /// The chunk split has to cover the file exactly — no gap, no overlap.
    ///
    /// A dropped byte range means the page assembles a **truncated** file, and
    /// the uploader accepts it: the video posts, but it is short. Silent
    /// truncation is the failure mode this guards.
    #[test]
    fn chunk_ranges_cover_the_file_exactly() {
        for len in [0usize, 1, 1024, MAX_UPLOAD_BYTES, MAX_UPLOAD_BYTES + 1] {
            let ranges = super::chunk_ranges(len);
            let covered: usize = ranges.iter().map(|r| r.len()).sum();
            assert_eq!(covered, len, "len={len} lost or duplicated bytes");
            // The ranges must be contiguous and in order.
            let mut cursor = 0usize;
            for r in &ranges {
                assert_eq!(r.start, cursor, "len={len} has a gap");
                assert!(r.end <= len);
                cursor = r.end;
            }
        }
    }

    /// A file over the inline ceiling must still be uploadable.
    ///
    /// The old handler refused anything over 12 MiB, which made video
    /// unpublishable. The chunked path is the whole point of the ceiling
    /// split, so the split point has to actually route big files to it.
    #[test]
    fn a_file_over_the_inline_ceiling_still_fits_under_the_video_ceiling() {
        assert!(MAX_UPLOAD_BYTES < MAX_VIDEO_UPLOAD_BYTES);
        let big = MAX_UPLOAD_BYTES + 1;
        assert!(big <= MAX_VIDEO_UPLOAD_BYTES);
        // And it takes more than one chunk, so the chunked path is the one
        // that has to be exercised.
        assert!(super::chunk_ranges(big).len() > 1);
    }
}
