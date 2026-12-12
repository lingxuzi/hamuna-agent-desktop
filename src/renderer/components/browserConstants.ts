// Sentinel URL for the empty browser ("new tab") state.
//
// Why a `data:` URL instead of `about:blank`: wry-0.54's `url_from_webview`
// unwraps WKWebView's `URL` property, which is nil for a freshly-created
// about:blank webview before its first load resolves. tao's
// `stop_app_on_panic` then escalates the runtime-thread panic to a process
// crash. A `data:` URL is its own URL — WKWebView's URL is populated the
// moment we hand it to `add_child`, so no internal accessor (ours, Tauri's,
// or wry's) can land in the nil-unwrap window.
//
// Lives in its own module so Chat.tsx can import the constant without
// statically pulling BrowserPanel into its chunk and defeating the
// `React.lazy()` split.
//
// The body carries an explicit background: an empty document has none, and the
// child webview's default background is transparent, so the blank tab showed
// the page *behind* the floating card straight through it (chat text visible
// inside the thumbnail). The colour is the default theme's `--paper`; a data
// URL cannot read app CSS variables, and the blank tab is a transient state —
// a literal here beats plumbing a themed background through Rust.
export const BROWSER_BLANK_URL =
  'data:text/html;charset=utf-8,%3Chtml%3E%3Cbody%20style%3D%22margin%3A0%3Bbackground%3A%23faf6ee%22%3E%3C%2Fbody%3E%3C%2Fhtml%3E';

// How many tabs one browser panel may hold at a time.
//
// KEEP IN SYNC with `MAX_BROWSER_TABS` in `src-tauri/src/browser.rs` — Rust
// enforces the cap when a webview is created, this copy only decides whether
// the "+" button is still offered.
export const MAX_BROWSER_TABS = 3;

// Minimum container width/height (CSS px) before we let the OS-level browser
// webview be created or resized to match it.
//
// Why this guard exists (issue #290): the split panel's container is laid out
// behind a 300ms `transition-[width]` on the chat area. The instant the panel
// becomes visible the right-hand container is still ~0 px wide, so a naive
// `getBoundingClientRect()` read in the create effect captures `width: 0`. A
// webview born at width 0 — or a stray `resize(0,0,0,0)` from a transient
// display:none read — collapses the OS overlay and leaves it mis-positioned
// over the chat area instead of the right panel.
//
// Windows follow-up: during the same transition, WebView2 can see small but
// non-zero widths (1.1px, 24px, ...). Those are not usable browser geometry;
// creating/resizing the native child webview there seeds it with transition
// bounds before the final panel exists. Match TerminalPanel's transition guard
// and wait until the panel is at least meaningfully interactive.
const MIN_BROWSER_BOUNDS_PX = 100;
const BROWSER_BOUNDS_EPSILON_PX = 0.5;

export interface BrowserBounds {
  x: number;
  y: number;
  width: number;
  height: number;
}

/**
 * True when a container's measured bounds are real enough to position the
 * native browser webview over them. Rejects 0/NaN/negative/tiny dimensions
 * that appear mid-transition or while the container is `display:none`.
 */
export function hasUsableBrowserBounds(width: number, height: number): boolean {
  return (
    Number.isFinite(width) &&
    Number.isFinite(height) &&
    width >= MIN_BROWSER_BOUNDS_PX &&
    height >= MIN_BROWSER_BOUNDS_PX
  );
}

export function toUsableBrowserBounds(rect: BrowserBounds): BrowserBounds | null {
  if (!Number.isFinite(rect.x) || !Number.isFinite(rect.y)) return null;
  if (!hasUsableBrowserBounds(rect.width, rect.height)) return null;
  return {
    x: rect.x,
    y: rect.y,
    width: rect.width,
    height: rect.height,
  };
}

export function browserBoundsEqual(a: BrowserBounds, b: BrowserBounds): boolean {
  return (
    Math.abs(a.x - b.x) <= BROWSER_BOUNDS_EPSILON_PX &&
    Math.abs(a.y - b.y) <= BROWSER_BOUNDS_EPSILON_PX &&
    Math.abs(a.width - b.width) <= BROWSER_BOUNDS_EPSILON_PX &&
    Math.abs(a.height - b.height) <= BROWSER_BOUNDS_EPSILON_PX
  );
}

/**
 * Per-frame decision for the geometry reconciler (issue #339): sync when we
 * have a usable rect, no resize invoke is already in flight (serializing
 * invokes keeps native bounds updates ordered), and the rect differs from the
 * last bounds handed to Rust.
 *
 * Pure so the load-bearing invariant is unit-testable: a rect change after
 * ANY previously-applied sample must trigger another sync — there is no
 * "layout has settled" state in which the reconciler stops looking. The
 * pre-reconciler design stopped after heuristic settle detection, and motion
 * sources it didn't model (workspace overlay flip, %-width re-resolution,
 * window resize) left the native webview parked on a mid-flight rect.
 */
export function shouldSyncBrowserBounds(
  lastSynced: BrowserBounds | null,
  next: BrowserBounds | null,
  inFlight: boolean,
): next is BrowserBounds {
  if (!next || inFlight) return false;
  return !lastSynced || !browserBoundsEqual(lastSynced, next);
}
