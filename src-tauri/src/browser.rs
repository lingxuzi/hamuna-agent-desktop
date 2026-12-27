// browser.rs — Embedded browser panel (Tauri Multi-Webview)
//
// Manages child Webview instances for in-app web browsing.
// Each Chat Tab can have one browser Webview. The Webview floats
// above the React DOM at OS level, positioned by frontend coordinates.

use std::collections::HashMap;
use std::sync::atomic::{AtomicU64, Ordering};
use std::sync::{Arc, OnceLock};
use tauri::{
    webview::{Color, PageLoadEvent, WebviewBuilder},
    AppHandle, Emitter, LogicalPosition, LogicalSize, Manager, Url,
};
use tokio::sync::Mutex;

use crate::browser_profile;
use crate::{ulog_info, ulog_warn};
use std::path::Path;

#[cfg(target_os = "windows")]
use windows_sys::Win32::UI::{Shell::ShellExecuteW, WindowsAndMessaging::SW_SHOWNORMAL};

/// User-Agent for the embedded browser webview.
///
/// The default WebView UA on each platform is missing parts (macOS WKWebView
/// drops the `Version/X Safari/Y` suffix; Windows WebView2 advertises Edge
/// instead of Chrome; Linux WebKitGTK is rarer and frequently fingerprinted
/// as a bot) which several big sites — baidu.com main page is the canonical
/// case — flag and respond to with degraded/empty pages or redirect chains.
/// (A user session log showed baidu.com cycling at ~30 redirects/sec.)
///
/// We pretend to be a recent stable Chrome on each host OS rather than the
/// host engine's actual identity: most sites — especially the CN ecosystem —
/// optimize for Chrome and the recognition rate is highest there. The
/// tradeoff is that some UA-sniffing sites may serve Blink-only code paths
/// that the host engine (WebKit on macOS, WebKit2GTK on Linux) doesn't
/// implement identically. Worth it for the "things actually load" win.
#[cfg(target_os = "macos")]
pub(crate) const BROWSER_USER_AGENT: &str = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36";
#[cfg(target_os = "windows")]
pub(crate) const BROWSER_USER_AGENT: &str = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36";
#[cfg(target_os = "linux")]
pub(crate) const BROWSER_USER_AGENT: &str = "Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/147.0.0.0 Safari/537.36";

/// User-Agent override for the embedded browser's own webview.
///
/// Windows returns `None` on purpose: wry can only set
/// `CoreWebView2Settings2::UserAgent`, which overrides the UA string but NOT
/// the User-Agent Client Hints (`Sec-CH-UA`, `navigator.userAgentData`).
/// Spoofing `Chrome/147` on a WebView2 159 runtime makes every page see
/// UA=Chrome/147 while brands say Edge 159 / Chromium 159 — Aliyun's slider
/// captcha (Qwen login) rejects that mismatch with "验证失败". Leaving the
/// runtime default keeps both on the real Edge identity, same as system Edge.
#[cfg(target_os = "windows")]
pub(crate) fn webview_user_agent() -> Option<&'static str> {
    None
}

#[cfg(not(target_os = "windows"))]
pub(crate) fn webview_user_agent() -> Option<&'static str> {
    Some(BROWSER_USER_AGENT)
}

/// Document-start init script injected into every page in the embedded
/// browser. Responsibilities:
///
/// 1. **`window.open` shim** — we don't have multi-tab; route programmatic
///    `window.open(url)` calls to the same page so the user actually sees
///    something happen instead of a silently-blocked popup. (WKWebView's
///    `javaScriptCanOpenWindowsAutomatically` defaults to false and isn't
///    exposed by wry, so non-user-gesture window.open never reaches our
///    on_new_window handler.) The `<a target="_blank">` path goes through
///    on_new_window → navigate-current-webview separately.
///
/// 2. **Cmd/Ctrl/middle-click escape hatch** — power users expect modifier+
///    click to open in the system browser. Since wry's on_new_window doesn't
///    surface modifier state, we intercept the click in JS and signal Rust
///    via a navigation to a custom `hamuna-internal://open-external/?url=`
///    scheme. on_navigation parses the request, opens the target in the OS
///    default browser, and cancels the navigation so the current page stays.
///    An iframe is used so the trigger doesn't replace the visible page.
///
/// 3. **Page-fetch recorder** — `window.__hamunaNetLog`, read by `browser net`.
///
/// The script-dialog neutralizer is a separate script
/// ([`BROWSER_DIALOG_GUARD_SCRIPT`]) because it has to be injected into every
/// frame, not just the main one.
const BROWSER_INIT_SCRIPT: &str = r#"
(function() {
  if (window.__hamunaBrowserShimInstalled) return;
  window.__hamunaBrowserShimInstalled = true;

  // Hide the WebView2 host bridge (`window.chrome.webview`).
  //
  // WHY: system Edge's `window.chrome` has only loadTimes / csi / app; WebView2
  // adds a `webview` member. Aliyun's slider captcha (Qwen login) rejects an
  // embedded host even after UA and UA-CH are aligned — this extra member is
  // the remaining readable "not system Edge" signal. Nothing in the browser
  // webview uses it: the webview holds zero Tauri permissions and never IPC's
  // through chrome.webview (hamuna-internal navigation is the only channel).
  try {
    if (window.chrome && window.chrome.webview) {
      delete window.chrome.webview;
    }
  } catch (e) {}

  // Align window geometry / privacy flags with system Edge.
  //
  // WHY: a WebView2 child has outerWidth === innerWidth (or 0) while system
  // Edge's outer box includes chrome (23 px horizontal, 91 px vertical here),
  // and Edge reports doNotTrack "1" where WebView2 reports null. Risk engines
  // treat outer===inner / missing DNT as headless or embedded automation —
  // Aliyun's slider (Qwen login) kept returning VerifyCode F001 even after
  // UA, UA-CH, platform and chrome.webview were aligned. Spoof only the
  // top-level window's outer box; innerWidth/innerHeight (layout) stay real.
  try {
    if (window.self === window.top) {
      Object.defineProperty(window, 'outerWidth', {
        configurable: true,
        get: function() { return window.innerWidth + 23; }
      });
      Object.defineProperty(window, 'outerHeight', {
        configurable: true,
        get: function() { return window.innerHeight + 91; }
      });
      var edgeScreenX = window.screenX;
      var edgeScreenY = window.screenY;
      var availW = window.screen ? window.screen.availWidth : 0;
      var availH = window.screen ? window.screen.availHeight : 0;
      Object.defineProperty(window, 'screenX', {
        configurable: true,
        get: function() {
          return (edgeScreenX >= 0 && edgeScreenX <= Math.max(0, availW - 100)) ? edgeScreenX : 100;
        }
      });
      Object.defineProperty(window, 'screenY', {
        configurable: true,
        get: function() {
          return (edgeScreenY >= 0 && edgeScreenY <= Math.max(0, availH - 100)) ? edgeScreenY : 100;
        }
      });
    }
  } catch (e) {}
  try {
    Object.defineProperty(Navigator.prototype, 'doNotTrack', {
      configurable: true,
      get: function() { return '1'; }
    });
  } catch (e) {}

  // WebView2 reports Notification.permission === "denied" (like headless
  // Chrome), while system Edge's untouched profile reports "default". Wrap the
  // constructor in a Proxy so the static getter reads "default" while every
  // other static stays bound to the real Notification (toString stays native).
  try {
    var RealNotification = window.Notification;
    if (RealNotification && RealNotification.permission === 'denied') {
      var patchedNotification = new Proxy(RealNotification, {
        get: function(target, prop) {
          if (prop === 'permission') return 'default';
          var value = Reflect.get(target, prop, target);
          return typeof value === 'function' ? value.bind(target) : value;
        }
      });
      Object.defineProperty(window, 'Notification', {
        configurable: true,
        writable: true,
        value: patchedNotification
      });
    }
  } catch (e) {}

  // 1. Route window.open() to current page (no multi-tab support).
  var origOpen = window.open;
  window.open = function(url, target, features) {
    if (url && /^https?:/i.test(String(url))) {
      window.location.href = String(url);
      return window;
    }
    return origOpen ? origOpen.apply(this, arguments) : null;
  };

  // 2. Cmd/Ctrl/middle-click on links → external browser via custom scheme.
  function handleClick(e) {
    var a = e.target && e.target.closest && e.target.closest('a[href]');
    if (!a) return;
    var href = a.href;
    if (!href || !/^https?:/i.test(href)) return;
    if (e.metaKey || e.ctrlKey || e.button === 1) {
      e.preventDefault();
      e.stopPropagation();
      var ifr = document.createElement('iframe');
      ifr.src = 'hamuna-internal://open-external/?url=' + encodeURIComponent(href);
      ifr.style.display = 'none';
      (document.documentElement || document.body).appendChild(ifr);
      setTimeout(function() {
        if (ifr.parentNode) ifr.parentNode.removeChild(ifr);
      }, 100);
    }
  }
  document.addEventListener('click', handleClick, true);
  document.addEventListener('auxclick', handleClick, true);

  // 3. Record what the page itself fetches.
  //
  // WHY: platform apps render rounded numbers (`1.2w`), and the exact counts a
  // benchmark analysis needs (`digg_count` / `comment_count` …) only exist in
  // the JSON the page fetched for itself. There is no way to ask for them
  // afterwards — the endpoints are signed per request.
  //
  // WHY HERE, IN THE PAGE'S OWN WORLD: the record has to be readable by the
  // next `browser net` eval, which runs in the same world. An isolated world
  // would see a different `window`, and a proxy installed after the app's
  // scripts ran would miss the first (the important) request.
  //
  // COST / LIMITS, deliberately: entries live in page memory and die with the
  // document (that is the correct scope — a page's requests are evidence about
  // that page, not about the site). The list is capped so an infinite feed
  // cannot grow it without bound, and each body is capped so a video manifest
  // cannot land in a single eval result. Neither cap is lossy for the caller:
  // `net` reports `total` and `truncated` so the agent knows it is looking at
  // a window, not the whole set.
  var NET_MAX_ENTRIES = 40;
  var NET_MAX_BODY = 2000000;
  var netLog = [];
  window.__hamunaNetLog = netLog;
  // Set once an entry has been dropped. `browser net` reports it instead of
  // comparing lengths: an exact-length check would need the cap duplicated on
  // the reading side, and the two copies would drift.
  window.__hamunaNetTruncated = false;
  function netPush(url, status, body) {
    try {
      netLog.push({
        url: String(url),
        status: typeof status === 'number' ? status : 0,
        body: typeof body === 'string'
          ? (body.length > NET_MAX_BODY ? body.slice(0, NET_MAX_BODY) : body)
          : '',
        bodyBytes: typeof body === 'string' ? body.length : 0,
        at: Date.now()
      });
      if (netLog.length > NET_MAX_ENTRIES) {
        netLog.splice(0, netLog.length - NET_MAX_ENTRIES);
        window.__hamunaNetTruncated = true;
      }
    } catch (e) {}
  }

  // 4. Keep closed shadow roots reachable from later helper scripts.
  //
  // 小红书发布页的 <xhs-publish-btn> 把「发布」按钮渲染在 closed shadow root 里：
  // el.shadowRoot === null。页面脚本在文档解析期就 attachShadow，加载后再打补丁
  // 拿不到已经建好的 root，所以这只能在 document-start 做。没有它，snapshot /
  // click --text / publish-wait 只能看到宿主元素，找不到真正的提交按钮。
  (function() {
    if (typeof Element === 'undefined' || !Element.prototype || !Element.prototype.attachShadow) return;
    var origAttachShadow = Element.prototype.attachShadow;
    var closedRoots = new WeakMap();
    window.__hamunaClosedShadowRoot = function(el) {
      try { return closedRoots.get(el) || null; } catch (e) { return null; }
    };
    Element.prototype.attachShadow = function(init) {
      var root = origAttachShadow.apply(this, arguments);
      try {
        if (init && init.mode === 'closed') closedRoots.set(this, root);
      } catch (e) {}
      return root;
    };
  })();

  try {
    var xhrOpen = XMLHttpRequest.prototype.open;
    var xhrSend = XMLHttpRequest.prototype.send;
    XMLHttpRequest.prototype.open = function(method, url) {
      this.__hamunaNetUrl = url;
      return xhrOpen.apply(this, arguments);
    };
    XMLHttpRequest.prototype.send = function() {
      var xhr = this;
      try {
        // One listener per XHR object, not per send(): a page that reuses the
        // same request object would otherwise stack a listener on every call
        // and record each completed request twice.
        // `onloadend` is not an option — assigning it would clobber a handler
        // the page installed itself.
        if (!xhr.__hamunaNetHooked) {
          xhr.__hamunaNetHooked = true;
          xhr.addEventListener('loadend', function() {
            var body = '';
            // `responseType === 'json'` is the normal setting in creator
            // consoles, and it is exactly where `browser net` is asked to
            // read analytics bodies. Reading only `responseText` there throws
            // (InvalidStateError) and we would push an empty body — which the
            // CLI then reports as "200 with 0 bytes = request refused".
            // That is a fabricated failure mode pointing at login/risk-control
            // when the request actually succeeded; serialize the parsed JSON
            // instead so the caller gets the real payload.
            try {
              if (xhr.responseType === '' || xhr.responseType === 'text') {
                body = xhr.responseText;
              } else if (xhr.responseType === 'json' && xhr.response != null) {
                body = JSON.stringify(xhr.response);
              }
            } catch (e) {}
            netPush(xhr.__hamunaNetUrl, xhr.status, body);
          });
        }
      } catch (e) {}
      return xhrSend.apply(this, arguments);
    };
  } catch (e) {}

  try {
    var origFetch = window.fetch;
    if (origFetch) {
      window.fetch = function(input, init) {
        var url = typeof input === 'string' ? input : (input && input.url) || '';
        return origFetch.apply(this, arguments).then(function(res) {
          try {
            // `clone()` so reading the body here does not consume the copy the
            // page is about to read — a page that gets an empty response
            // because of us would break in a way that looks like a site bug.
            res.clone().text().then(function(text) {
              netPush(url, res.status, text);
            }).catch(function() {});
          } catch (e) {}
          return res;
        });
      };
    }
  } catch (e) {}
})();
"#;

/// Document-start script that neutralizes the page's blocking script dialogs.
///
/// WHY IT EXISTS: neither wry 0.55 nor Tauri 2.11 exposes a script-dialog
/// hook on any platform — there is no `ScriptDialogOpening` handler, no
/// WKUIDelegate alert-panel method, and no `acceptScriptDialogs` switch (grep
/// the crate sources: the words do not appear). So `alert()` / `confirm()` /
/// `prompt()` reach the engine's default, and every engine's default is a
/// MODAL owned by the page. A modal needs a human to dismiss it, and a
/// collector's webview is hidden in a window nobody is looking at, so the page
/// stays blocked for good: every later eval / click / read times out, which
/// reads like a dead webview and sends the caller hunting the wrong bug.
///
/// WHAT IT DOES: answer the way a user who clicked "cancel" would, and report
/// what was asked to Rust over the same `hamuna-internal://` channel the
/// Cmd/Ctrl-click escape hatch uses. `confirm` → false and `prompt` → null on
/// purpose: true / a string would answer YES on the user's behalf, which is
/// how a page gets to delete an account, and JS gives us no way to ask them
/// mid-call.
///
/// The two halves degrade differently, and only one of them matters: the
/// ANSWER is unconditional — it happens in JS, before any channel is
/// involved, so the page can never be wedged by a dialog whatever the page's
/// CSP does. Only the REPORT can be lost (a strict `frame-src` can refuse
/// the hidden iframe), and then the page simply continues without a trace —
/// the same exposure the Cmd/Ctrl-click escape hatch has always had.
///
/// The record lives in Rust, not in the page: a dialog is often followed by a
/// navigation (that is what many of them announce), and a page-world record
/// would die with the document that raised it.
///
/// Installed for ALL frames, not just the main one: any frame can call
/// `alert()`, and a cross-origin iframe's modal blocks the same webview.
///
/// Deliberately NOT freezing the functions with defineProperty: a page that
/// monkey-patches `window.alert` (QA harnesses, some analytics SDKs) must keep
/// working. A frozen property makes their assignment throw a TypeError inside
/// page code — breaking a site in a way that looks like its own bug.
const BROWSER_DIALOG_GUARD_SCRIPT: &str = r#"
(function() {
  if (window.__hamunaDialogGuardInstalled) return;
  window.__hamunaDialogGuardInstalled = true;

  // A page that alerts in a loop must not spawn an iframe (and a
  // navigation) per call. Past the cap the dialogs are still ANSWERED —
  // that is the part that stops the block — they are just no longer
  // reported, which is the same bound Rust keeps on the history.
  var MAX_REPORTS = 20;
  var reported = 0;

  function host() {
    // The report can fire while the document is still being parsed (an
    // inline <script> in <head>), so the root element may not exist yet.
    return document.documentElement || document.body || document.head || null;
  }

  function report(kind, message) {
    if (reported >= MAX_REPORTS) return;
    // Checked BEFORE the counter moves: without a host there is no way to
    // signal, and the slot must stay available for the next dialog.
    var parent = host();
    if (!parent) return;
    reported += 1;
    try {
      var text = String(message == null ? '' : message);
      var ifr = document.createElement('iframe');
      ifr.src = 'hamuna-internal://dialog/?kind=' + encodeURIComponent(kind)
        + '&message=' + encodeURIComponent(text.slice(0, 500));
      ifr.style.display = 'none';
      parent.appendChild(ifr);
      setTimeout(function() {
        if (ifr.parentNode) ifr.parentNode.removeChild(ifr);
      }, 100);
    } catch (e) {}
  }

  window.alert = function(message) {
    report('alert', message);
  };
  window.confirm = function(message) {
    report('confirm', message);
    return false;
  };
  window.prompt = function(message, defaultValue) {
    report('prompt', message);
    return null;
  };
})();
"#;

/// Spawn the OS default-browser opener for a URL. URL must already be
/// validated as http/https/mailto by the caller — we don't want to hand
/// arbitrary schemes (`file:`, `javascript:`, etc.) to the system opener.
///
/// `pub(crate)` so the main-window navigation handler (`lib.rs::setup`) can
/// reuse the same exec path when it intercepts an external-frame navigation
/// and reroutes it to the OS default browser.
pub(crate) fn spawn_external_open(url: &str) {
    // All three platform arms route through process_cmd::new for the
    // single-mental-model rule. The Windows arm in particular benefits —
    // `cmd /C start` is a console-subsystem binary, so CREATE_NO_WINDOW
    // (set inside process_cmd::new) actually suppresses a brief CMD window
    // flash that the previous raw Command::new spawn would have produced.
    // macOS `open` and Linux `xdg-open` are unaffected (CREATE_NO_WINDOW
    // is Windows-only).
    #[cfg(target_os = "macos")]
    let res = crate::process_cmd::new("open").arg(url).spawn();
    #[cfg(target_os = "windows")]
    let res = shell_execute_open(url);
    #[cfg(target_os = "linux")]
    let res = crate::process_cmd::new("xdg-open").arg(url).spawn();

    if let Err(e) = res {
        ulog_info!("[browser] spawn_external_open failed for {}: {}", url, e);
    }
}

#[cfg(target_os = "windows")]
fn shell_execute_open(url: &str) -> Result<(), String> {
    let operation = wide_null_terminated("open");
    let target = wide_null_terminated(url);
    let result = unsafe {
        ShellExecuteW(
            std::ptr::null_mut(),
            operation.as_ptr(),
            target.as_ptr(),
            std::ptr::null(),
            std::ptr::null(),
            SW_SHOWNORMAL,
        )
    };
    if result as isize > 32 {
        Ok(())
    } else {
        Err(format!(
            "ShellExecuteW failed with code {}",
            result as isize
        ))
    }
}

#[cfg(target_os = "windows")]
fn wide_null_terminated(value: &str) -> Vec<u16> {
    value.encode_utf16().chain(std::iter::once(0)).collect()
}

/// A webview's container bounds are "degenerate" when width or height is
/// non-positive. The renderer positions the OS-level webview over a React div
/// via `getBoundingClientRect()`, and that div momentarily reports 0×N (or
/// 0×0 when `display:none`) while the split panel slides in behind a 300ms
/// width transition. Applying such bounds collapses the webview and floats it
/// over the chat area (issue #290). The renderer already filters these, but we
/// re-check here so no caller can poison the cached geometry that `SHOW`
/// restores from. NaN is non-finite, so it's caught too.
fn is_degenerate_bounds(width: f64, height: f64) -> bool {
    let usable = width.is_finite() && height.is_finite() && width > 0.0 && height > 0.0;
    !usable
}

/// CSS px → GTK device px.
///
/// GDK scales the whole window by the window's scale factor and the webview's
/// `devicePixelRatio` is that same factor, so a DOM rect in CSS px has to be
/// scaled before it is handed to GTK. Kept platform-independent so it can be
/// unit-tested on every host, not just Linux.
///
/// Only `linux_layout` and the tests call it; on macOS/Windows it would be dead
/// code and warn, so the gate names its two real callers instead of an
/// `allow(dead_code)` suppression.
#[cfg(any(target_os = "linux", test))]
fn device_px(logical: f64, scale: f64) -> i32 {
    (logical * scale).round() as i32
}

/// Parse a URL string that may be an absolute file path or an http(s) URL.
/// Handles both Unix (`/Users/...`) and Windows (`C:\Users\...`) paths.
fn parse_url_or_path(url: &str) -> Result<Url, String> {
    let path = Path::new(url);
    if path.is_absolute() {
        Url::from_file_path(path).map_err(|_| format!("Invalid file path: {}", url))
    } else {
        url.parse().map_err(|e| format!("Invalid URL: {e}"))
    }
}

/// Is this host a private / loopback / link-local address the agent must not
/// be able to reach?
///
/// The agent drives the browser from a model turn that may have been steered
/// by page content, so the URL is not trustworthy input. Without this guard,
/// `hamuna browser open http://127.0.0.1:<port>/api/…` would let the agent
/// reach this app's own admin / management endpoints (loopback), the cloud
/// metadata service (`169.254.169.254`), or anything on the user's LAN.
///
/// This is the LITERAL check only — a public hostname that resolves to a
/// private IP still passes (DNS pinning at connect time is the fix for that
/// and is out of scope here; the webview, not a fetch, does the connecting).
///
/// `pub(crate)` because `browser_api::browser_download_handler` makes a real
/// HTTP request on the agent's behalf and must apply the same gate to both the
/// initial URL and every redirect target. One implementation, two callers: a
/// second copy would drift, and the copy that drifts is always the one nobody
/// re-reads.
pub(crate) fn is_private_agent_host(host: &str) -> bool {
    let h = host
        .trim()
        .trim_start_matches('[')
        .trim_end_matches(']')
        .to_lowercase();
    if h.is_empty() {
        return true;
    }
    if h == "localhost" || h.ends_with(".localhost") {
        return true;
    }
    // IPv6 literals: loopback / unspecified / ULA / link-local, plus the
    // IPv4-mapped and IPv4-compatible forms that hide a private IPv4.
    if h.contains(':') {
        if h == "::" || h == "::0" || h == "::1" {
            return true;
        }
        if h.starts_with("::ffff:") {
            return true;
        }
        if h.starts_with("fc") || h.starts_with("fd") || h.starts_with("fe80:") {
            return true;
        }
        return false;
    }
    // IPv4 literals.
    if h.starts_with("127.") || h.starts_with("10.") || h.starts_with("192.168.") {
        return true;
    }
    if h.starts_with("169.254.") || h == "0.0.0.0" {
        return true;
    }
    if let Some(rest) = h.strip_prefix("172.") {
        if let Some(second) = rest.split('.').next() {
            if let Ok(octet) = second.parse::<u8>() {
                if (16..=31).contains(&octet) {
                    return true;
                }
            }
        }
    }
    false
}

/// Parse a URL for agent-driven navigation.
///
/// Unlike `parse_url_or_path` (which serves the user-facing preview, where a
/// local file path is legitimate), this rejects every non-http(s) scheme.
/// The agent supplies the URL from a model turn that may have been steered
/// by page content, so `javascript:`, `data:` and `file:` must not be
/// reachable from this path — `javascript:` in particular would execute in
/// the webview's page context.
///
/// Private / loopback hosts are rejected too (see `is_private_agent_host`):
/// the agent must not be able to point the embedded browser at this app's own
/// admin endpoints or at cloud metadata.
pub fn parse_agent_url(url: &str) -> Result<Url, String> {
    let parsed = parse_url_or_path(url)?;
    match parsed.scheme() {
        "http" | "https" => {}
        other => {
            return Err(format!(
                "Only http and https URLs can be opened by the agent (got '{other}')"
            ))
        }
    }
    let host = parsed.host_str().unwrap_or("");
    if is_private_agent_host(host) {
        return Err(format!(
            "The agent cannot open private or loopback addresses (got '{host}')"
        ));
    }
    Ok(parsed)
}

/// How many browser tabs one owner (Chat tab) may hold at a time.
///
/// A hard cap, not a suggestion: every tab is a live native webview with its
/// own process-level resources, so an uncapped strip would let a stray
/// "open in new tab" loop eat the machine.
pub const MAX_BROWSER_TABS: usize = 3;

/// Label of the app's main window.
///
/// Webviews name their host window, and this string appears in more than one
/// place that must agree (creation, `lib.rs` window build, capabilities).
pub const MAIN_WINDOW_LABEL: &str = "main";

/// How many webviews a hidden collector may hold.
///
/// One, and the reason is not resource thrift: two hidden browsers on the same
/// workspace profile would interleave cookies and each would read whatever page
/// the other navigated to last. A collector therefore has no tab strip — it is
/// a single page that gets navigated, not a browser the user browses in.
pub const HEADLESS_TAB_CAP: usize = 1;

/// One embedded browser tab — a single native child Webview.
///
/// A Chat tab owns up to [`MAX_BROWSER_TABS`] of these. Two ids matter and
/// they are NOT the same thing:
///
/// - `owner_tab_id` — the renderer's tab id (the Chat tab, or
///   `social-login-<platform>`). Groups the tabs of one panel.
/// - the map key — the *browser tab id* (`bt-7`), one per webview. This is
///   what the renderer passes back and what the native events are keyed by.
///
/// The agent never sees either: it addresses the browser by Chat session id
/// and always lands on the owner's **selected** tab.
#[derive(Clone)]
pub struct BrowserSession {
    webview_label: String,
    /// Renderer-side owner tab id — see the type docs.
    owner_tab_id: String,
    /// Chat session that owns this tab. The agent CLI addresses the browser
    /// by session id (it only knows `HAMUNA_SESSION_ID`), never by tab id —
    /// tab ids are a renderer-only concept.
    ///
    /// The id rotates: a fresh Chat starts as `pending-<tabId>` and is upgraded
    /// to a real UUID once the SDK reports `system_init`. The renderer re-binds
    /// the browser to the new id (see `cmd_browser_set_session`), so this field
    /// always holds the id the agent will actually use.
    session_id: Option<String>,
    /// Hex key of the workspace browser profile this tab lives in, when the
    /// tab was created with a `workspace`.
    ///
    /// The tab itself never needs it — but *deleting a workspace* does: the
    /// cascade has to shut down the webviews that hold that profile before
    /// WebKit will release its data store. Without this, the cascade would
    /// have to guess which of the open tabs belong to the workspace being
    /// deleted, and `removeDataStoreForIdentifier` would fail with
    /// `DataStoreInUse` whenever the user still had a browser panel open.
    profile_key: Option<String>,
    /// Monotonic creation stamp. It doubles as the display order of a
    /// owner's tabs (oldest first) and as the agent-facing tab index.
    created_at: u64,
    /// Frontmost tab of its owner — the one the agent drives.
    selected: bool,
    /// Whether the owner's panel is on screen.
    ///
    /// Native visibility is *derived*, never stored per tab: a tab is visible
    /// iff `selected` and its owner says "on screen" (see `apply_visibility`).
    /// One rule, one place, so "which webview is on screen" can never disagree
    /// with "which tab the agent is driving".
    ///
    /// Meaningless for a collector — it has no panel. `board_visible` carries
    /// the same question for that kind.
    panel_visible: bool,
    /// Whether the collector board is currently showing this tab.
    ///
    /// The board is the only way a hidden collector can ever be seen: the user
    /// opens it, picks a workspace, and the webview moves into that window.
    /// Kept separate from `panel_visible` rather than reusing it because the
    /// two answer the same question for *different* kinds of tab — merging them
    /// would let one flag set for the wrong reason put a collector's page on
    /// screen in the chat panel.
    board_visible: bool,
    /// Created by Rust for an agent that has no browser panel (cron / task
    /// sessions, or a Chat whose window is hidden).
    ///
    /// Not a cosmetic flag — it decides three behaviours that must not be
    /// confused with a panel tab's:
    /// - its own visibility rule in `apply_visibility` (a collector is shown
    ///   only through the board, never through the chat panel);
    /// - excluded from `MAX_BROWSER_TABS` (a collector is one per session and
    ///   must not eat a slot the user's panel needs);
    /// - reaped when the owning session goes away, instead of waiting for a
    ///   `close_owner` call from a renderer panel that never existed.
    headless: bool,
    /// The workspace this tab was opened for, verbatim.
    ///
    /// Only the board displays it (the left column's name), so it is not
    /// derived from `profile_key`: that is a hex digest, which would force the
    /// board to keep a reverse map that goes stale the moment a workspace is
    /// renamed or deleted.
    workspace: Option<String>,
    /// Label of the native window this webview currently hangs under.
    ///
    /// A child webview is always owned by exactly one window, and moving it
    /// means a native re-parent — it cannot be "positioned over" another
    /// window. A collector is born in `main` at an off-screen offset; when the
    /// user takes it over it moves into the floating collector window, and
    /// when that window closes it moves back. Keeping the label on the session
    /// means every later geometry/visibility call pushes to the window the
    /// webview is actually in, instead of assuming `main` — the assumption
    /// that made `apply_geometry` a no-op (or a silent mis-position) for any
    /// webview that had been moved.
    host_label: String,
    /// Cache last-known position/size for show-after-hide restoration.
    last_x: f64,
    last_y: f64,
    last_width: f64,
    last_height: f64,
    /// Whether the webview's audio output is muted at the engine level.
    ///
    /// Owned here rather than in the renderer because two surfaces read it
    /// (the Chat browser panel and the collector board) and both need the
    /// answer even when the other one is the one that flipped it.
    muted: bool,
}

impl BrowserSession {
    /// The renderer-side owner (the Chat tab) this browser tab belongs to.
    pub fn owner_tab_id(&self) -> &str {
        &self.owner_tab_id
    }

    /// Whether this tab is the frontmost one of its owner.
    pub fn is_selected(&self) -> bool {
        self.selected
    }

    /// The native webview label backing this tab.
    pub fn webview_label(&self) -> &str {
        &self.webview_label
    }

    /// Whether this tab is a hidden collector rather than a panel tab.
    pub fn is_headless(&self) -> bool {
        self.headless
    }

    /// Whether this tab's audio output is muted.
    pub fn is_muted(&self) -> bool {
        self.muted
    }

    /// Whether the collector board is currently showing this tab.
    pub fn is_board_visible(&self) -> bool {
        self.board_visible
    }

    /// The Chat session this tab answers to, if it was bound to one.
    pub fn session_id(&self) -> Option<&str> {
        self.session_id.as_deref()
    }

    /// The workspace this tab was opened for, when its creator supplied one.
    pub fn workspace(&self) -> Option<&str> {
        self.workspace.as_deref()
    }

    /// `selected` alone does not say whether the page is on screen — a tab is
    /// frontmost *within its owner*, and the owner may have no open surface.
    ///
    /// Only answers the *registry* half: the surface flag can outlive the
    /// window it refers to (a collapsed board keeps `board_visible`). Callers
    /// that need "a human can actually see this" go through
    /// [`BrowserManager::is_user_watching`], which adds that check.
    pub fn is_on_screen(&self) -> bool {
        self.selected && if self.headless { self.board_visible } else { self.panel_visible }
    }
}

/// How many script dialogs a browser tab's history keeps.
///
/// A page that alerts in a loop must not grow the registry without bound. The
/// newest entries are the ones that explain what the page is doing now, so
/// the oldest are dropped first.
const DIALOG_HISTORY_MAX: usize = 20;

/// How long a collector may sit unused before it is closed.
///
/// Ten minutes: long enough for an agent to fetch a list, think, and fetch the
/// next page; short enough that a forgotten hidden webview (which keeps a
/// whole WebKit/WebView2 process alive and holds the workspace's data store)
/// does not outlive the turn that needed it.
pub const COLLECTOR_IDLE_LIMIT_MS: u64 = 10 * 60 * 1000;

/// Whether a collector last touched at `last_used` should be reaped at `now`.
///
/// Pure so the policy is testable without a clock. A stamp in the future
/// (clock jumped backwards) never reaps — closing a webview mid-read is worse
/// than holding one for another ten minutes.
pub fn collector_is_stale(last_used_ms: u64, now_ms: u64, limit_ms: u64) -> bool {
    now_ms.saturating_sub(last_used_ms) > limit_ms
}

/// Is a human looking at this tab's page right now?
///
/// The publish gate asks exactly this. It is **not** "is this a collector?" —
/// both surfaces (Chat split view, collector shown on the board) satisfy the
/// rule "the user can watch the action they authorized", and a session with no
/// Chat tab only ever has the board.
///
/// `is_on_screen()` alone would over-grant: `board_visible` stays `true` when
/// the board is *collapsed* (the window is hidden, the page stays parked in it),
/// so the flag must be corroborated by its host window actually being up. A
/// minimized window shows nothing either, whatever the flag says.
///
/// Pure — window facts are passed in — so the policy is testable without a
/// Tauri app, same shape as [`collector_is_stale`].
pub fn watched(session: &BrowserSession, host_visible: bool, host_minimized: bool) -> bool {
    // A minimized window still answers `is_visible() == true` on some
    // platforms, and shows nothing — so visibility alone is not enough.
    session.is_on_screen() && host_visible && !host_minimized
}

pub struct BrowserManager {
    /// browser tab id → session.
    sessions: Mutex<HashMap<String, BrowserSession>>,
    /// browser tab id → last known URL.
    ///
    /// A separate *sync* mutex because the webview's navigation callbacks
    /// fire on the UI thread and cannot await the async session lock. Kept
    /// apart from the session map so a slow page cannot block the registry.
    urls: std::sync::Mutex<HashMap<String, String>>,
    /// browser tab id → epoch millis of the last agent request against it.
    ///
    /// Only collectors are reaped by this, but every tab is stamped so the
    /// question "is this tab in use" has one answer. Sync-mutex for the same
    /// reason as `urls` — it is written from inside the async session lock,
    /// and a second async lock taken there would be an ordering hazard.
    last_used: std::sync::Mutex<HashMap<String, u64>>,
    /// browser tab id → the script dialogs the page raised.
    ///
    /// Lives in Rust rather than in the page because a dialog is usually
    /// followed by the navigation it announces, and a page-world record would
    /// die with the document that raised it — taking the only evidence that
    /// the page asked anything with it.
    ///
    /// Sync-mutex for the same reason as `urls`: the navigation hook that
    /// writes it runs on the UI thread.
    dialogs: std::sync::Mutex<HashMap<String, Vec<BrowserDialog>>>,
}

/// One script dialog the page raised (`alert` / `confirm` / `prompt`).
///
/// The page's own `alert()` was answered in-page with the cancel value so it
/// could not block; this is the record of what it asked, so the panel and the
/// agent can still say so out loud.
#[derive(Clone, Debug)]
pub struct BrowserDialog {
    /// `alert`, `confirm` or `prompt`.
    pub kind: String,
    /// The page's message. Empty when the page passed nothing.
    pub message: String,
    /// Epoch millis of the dialog.
    pub at: u64,
}

/// Global handle to the one `BrowserManager`, so the Rust Management API can
/// reach browser sessions without Tauri `State` injection. Same pattern as
/// `task::set_task_store` — points at the SAME manager the Tauri commands use.
static BROWSER_MANAGER: OnceLock<Arc<BrowserManager>> = OnceLock::new();

/// Publish the manager for Management API access. Called once at app startup.
pub fn set_browser_manager(manager: Arc<BrowserManager>) {
    if BROWSER_MANAGER.set(manager).is_err() {
        ulog_warn!("[browser] browser manager already initialized");
    }
}

/// Retrieve the published manager, or None before app startup finished.
pub fn get_browser_manager() -> Option<&'static Arc<BrowserManager>> {
    BROWSER_MANAGER.get()
}

/// Monotonic counter giving each browser session a creation stamp, so
/// "most recently created" lookups are stable even when two sessions share
/// a Chat session id.
static SESSION_SEQ: AtomicU64 = AtomicU64::new(1);

fn next_session_seq() -> u64 {
    SESSION_SEQ.fetch_add(1, Ordering::Relaxed)
}

/// Epoch millis. Used for collector idle reaping only — nothing user-facing.
fn now_ms() -> u64 {
    std::time::SystemTime::now()
        .duration_since(std::time::UNIX_EPOCH)
        .map(|elapsed| elapsed.as_millis() as u64)
        .unwrap_or(0)
}

impl BrowserManager {
    pub fn new() -> Arc<Self> {
        Arc::new(Self {
            sessions: Mutex::new(HashMap::new()),
            urls: std::sync::Mutex::new(HashMap::new()),
            last_used: std::sync::Mutex::new(HashMap::new()),
            dialogs: std::sync::Mutex::new(HashMap::new()),
        })
    }

    /// Mark a browser tab as used at `now_ms`.
    pub fn touch(&self, browser_tab_id: &str, now_ms: u64) {
        if let Ok(mut stamps) = self.last_used.lock() {
            stamps.insert(browser_tab_id.to_string(), now_ms);
        }
    }

    /// Whether the browser tab with this id is a hidden collector.
    ///
    /// `false` for an id the registry does not know — callers use this to
    /// *refuse* an action, so an unknown tab must not read as "headless".
    pub async fn is_headless(&self, browser_tab_id: &str) -> bool {
        let sessions = self.sessions.lock().await;
        sessions
            .get(browser_tab_id)
            .is_some_and(|session| session.headless)
    }

    /// Record a tab's mute flag. Returns the webview label to apply it to,
    /// or `None` when the flag was already what was asked (no native call
    /// needed). An unknown tab is an error so a stale renderer row cannot
    /// silently believe it muted something.
    pub async fn set_muted(
        &self,
        browser_tab_id: &str,
        muted: bool,
    ) -> Result<Option<String>, String> {
        let mut sessions = self.sessions.lock().await;
        let session = sessions
            .get_mut(browser_tab_id)
            .ok_or_else(|| format!("No browser tab {browser_tab_id}"))?;
        if session.muted == muted {
            return Ok(None);
        }
        session.muted = muted;
        Ok(Some(session.webview_label.clone()))
    }

    /// Whether a human is looking at this tab's page right now.
    ///
    /// This — not [`is_headless`] — is what a *gated* verb (publish) must ask:
    /// the rule is "the user can watch the action they authorized", and both
    /// kinds of surface satisfy it. A collector shown on the board is being
    /// watched just as much as a Chat panel is.
    ///
    /// The decision lives in the pure [`watched`] so it can be tested without a
    /// Tauri app; this wrapper only supplies the two window facts.
    ///
    /// `false` (refuse) for an unknown tab, a hidden collector, and a collapsed
    /// board alike.
    pub async fn is_user_watching(&self, app: &AppHandle, browser_tab_id: &str) -> bool {
        let Some(session) = ({
            let sessions = self.sessions.lock().await;
            sessions.get(browser_tab_id).cloned()
        }) else {
            return false;
        };

        let window = app.get_window(&session.host_label);
        let host_visible = window
            .as_ref()
            .is_some_and(|w| w.is_visible().unwrap_or(false));
        let host_minimized = window
            .as_ref()
            .is_some_and(|w| w.is_minimized().unwrap_or(false));

        watched(&session, host_visible, host_minimized)
    }

    /// Mark a browser tab as used right now.
    ///
    /// Called by every request that resolves a session onto a browser — that
    /// is what keeps a working collector alive past the idle limit, so it must
    /// sit on the *resolve* path rather than on any single verb.
    pub fn touch_now(&self, browser_tab_id: &str) {
        self.touch(browser_tab_id, now_ms());
    }

    /// Epoch millis of the last agent request against a browser tab.
    pub fn last_used_of(&self, browser_tab_id: &str) -> Option<u64> {
        self.last_used.lock().ok()?.get(browser_tab_id).copied()
    }

    /// Every collector that has been idle past the limit.
    ///
    /// Returns `(browser tab id, session id)`. Only collectors qualify: a panel
    /// tab's lifetime is the user's business, and closing one would make the
    /// panel disappear under their hands.
    ///
    /// A collector the user is currently watching on the board is never stale,
    /// regardless of the agent's traffic: the idle rule exists to stop a
    /// forgotten background webview from living forever, and "the user has it
    /// on screen" is the exact opposite of forgotten. Their manual login would
    /// otherwise be destroyed mid-typing by a timer they cannot see.
    pub async fn stale_collectors(&self, now_ms: u64) -> Vec<(String, String)> {
        let candidates: Vec<(String, String)> = {
            let sessions = self.sessions.lock().await;
            sessions
                .iter()
                .filter(|(_, session)| session.headless && !session.board_visible)
                .filter_map(|(id, session)| Some((id.clone(), session.session_id.clone()?)))
                .collect()
        };
        candidates
            .into_iter()
            .filter(|(id, _)| {
                // No stamp means we never observed a use — the creation path
                // always stamps, so this is a tab we cannot judge. Skip it:
                // closing a webview mid-read is worse than holding it.
                self.last_used_of(id)
                    .is_some_and(|last| collector_is_stale(last, now_ms, COLLECTOR_IDLE_LIMIT_MS))
            })
            .collect()
    }

    /// Close one browser tab by id, promoting a sibling if it was selected.
    ///
    /// Shared by the `close_tab` command and the collector reaper so both
    /// take the same path out of the registry — a webview closed one way and
    /// left registered the other would be a phantom tab the agent keeps
    /// addressing.
    pub async fn close_tab(&self, app: &AppHandle, browser_tab_id: &str) -> Option<String> {
        let (owner_tab_id, was_selected, label, was_headless) = {
            let mut sessions = self.sessions.lock().await;
            let session = sessions.remove(browser_tab_id)?;
            (
                session.owner_tab_id.clone(),
                session.selected,
                session.webview_label.clone(),
                session.headless,
            )
        };
        if let Some(webview) = app.get_webview(&label) {
            close_webview_now(&webview);
        }
        // A closed collector may be one the board is listing (or showing). Its
        // row has to disappear even though no panel exists to notify.
        if was_headless {
            let _ = app.emit("collector-board:changed", ());
        } else {
            // A panel tab can now be closed from Rust (`browser close`, the
            // agent tidying up after a collection run). The renderer's tab
            // strip is the only place that lists tabs, so without this event
            // the closed entry stays on screen and clicking it addresses a
            // webview that no longer exists.
            let _ = app.emit(
                &format!("browser:tab-closed:{}", owner_tab_id),
                browser_tab_id,
            );
        }
        self.forget_url(browser_tab_id);
        self.forget_dialogs(browser_tab_id);
        if let Ok(mut stamps) = self.last_used.lock() {
            stamps.remove(browser_tab_id);
        }

        if was_selected {
            // Promote the newest remaining tab of this owner.
            let tabs = self.tabs_of_owner(&owner_tab_id).await;
            if let Some((promote_id, promote)) = tabs.last() {
                let mut sessions = self.sessions.lock().await;
                for (id, session) in sessions.iter_mut() {
                    if session.owner_tab_id == owner_tab_id {
                        session.selected = id == promote_id;
                    }
                }
                // A collector has no panel, so there is nobody to tell.
                if !promote.headless {
                    let _ = app.emit(
                        &format!("browser:tab-selected:{}", owner_tab_id),
                        promote_id.clone(),
                    );
                }
            }
        }
        apply_visibility(app, self, &owner_tab_id).await;
        Some(label)
    }

    /// Record the URL a browser tab is on (called from the navigation hooks).
    pub fn record_url(&self, browser_tab_id: &str, url: String) {
        if let Ok(mut urls) = self.urls.lock() {
            urls.insert(browser_tab_id.to_string(), url);
        }
    }

    /// Last known URL of a browser tab.
    pub fn url_of(&self, browser_tab_id: &str) -> Option<String> {
        self.urls.lock().ok()?.get(browser_tab_id).cloned()
    }

    /// Drop the cached URL of a closed browser tab.
    pub fn forget_url(&self, browser_tab_id: &str) {
        if let Ok(mut urls) = self.urls.lock() {
            urls.remove(browser_tab_id);
        }
    }

    /// Record a script dialog the page raised (called from the navigation
    /// hook that carries the page's report).
    ///
    /// The list is capped: a page that alerts in a loop must not grow the
    /// registry without bound, and the newest entries are the ones that
    /// explain what the page is doing now.
    pub fn record_dialog(&self, browser_tab_id: &str, kind: String, message: String) {
        if let Ok(mut dialogs) = self.dialogs.lock() {
            let entry = dialogs.entry(browser_tab_id.to_string()).or_default();
            entry.push(BrowserDialog {
                kind,
                message,
                at: now_ms(),
            });
            if entry.len() > DIALOG_HISTORY_MAX {
                let drop = entry.len() - DIALOG_HISTORY_MAX;
                entry.drain(0..drop);
            }
        }
    }

    /// The script dialogs a browser tab raised, oldest first.
    pub fn dialogs_of(&self, browser_tab_id: &str) -> Vec<BrowserDialog> {
        self.dialogs
            .lock()
            .ok()
            .and_then(|dialogs| dialogs.get(browser_tab_id).cloned())
            .unwrap_or_default()
    }

    /// Drop the recorded dialogs of a closed browser tab.
    pub fn forget_dialogs(&self, browser_tab_id: &str) {
        if let Ok(mut dialogs) = self.dialogs.lock() {
            dialogs.remove(browser_tab_id);
        }
    }

    /// Take the browser tabs that live in one workspace profile out of the
    /// registry, returning `(tab id, webview label)` pairs.
    ///
    /// Split from the closing itself so the *selection* can be tested without
    /// an `AppHandle`: "which tabs die with this workspace" is the decision
    /// that keeps the data store deletable, and it must never reach into
    /// another workspace's tabs.
    async fn take_profile_sessions(&self, profile_key: &str) -> Vec<(String, String)> {
        let mut sessions = self.sessions.lock().await;
        let ids: Vec<String> = sessions
            .iter()
            .filter(|(_, session)| session.profile_key.as_deref() == Some(profile_key))
            .map(|(id, _)| id.clone())
            .collect();
        ids.into_iter()
            .filter_map(|id| {
                sessions
                    .remove(&id)
                    .map(|session| (id, session.webview_label))
            })
            .collect()
    }

    /// Close every browser tab living in one workspace profile.
    ///
    /// Deleting a workspace has to do this **before** deleting the profile: a
    /// live WKWebView holds its data store, and WebKit refuses to remove a
    /// store that is still in use (WebView2 / WebKitGTK keep files open the
    /// same way). The cascade cannot rely on the renderer's "close these tabs"
    /// event — that is fire-and-forget and a browser panel may be open in a
    /// tab the user never closed.
    ///
    /// Returns how many tabs were closed. The webviews are *asked* to close;
    /// the caller still has to tolerate a short delay before the store is
    /// actually released.
    pub async fn close_browsers_for_profile(&self, app: &AppHandle, profile_key: &str) -> usize {
        let closed = self.take_profile_sessions(profile_key).await;
        let count = closed.len();
        for (id, label) in closed {
            if let Some(webview) = app.get_webview(&label) {
                close_webview_now(&webview);
            }
            self.forget_url(&id);
        }
        if count > 0 {
            ulog_info!(
                "[browser] Closed {} tab(s) holding profile {}",
                count,
                profile_key
            );
        }
        count
    }

    /// The owner tab id of the browser that serves `session_id`.
    pub async fn owner_for_session_id(&self, session_id: &str) -> Option<String> {
        let sessions = self.sessions.lock().await;
        sessions
            .values()
            .find(|session| session.session_id.as_deref() == Some(session_id))
            .map(|session| session.owner_tab_id.clone())
    }

    /// Every collector, newest first.
    ///
    /// The board's list order: the most recent read is the one a user is most
    /// likely to want to look at (and the one an agent is most likely still
    /// blocked on).
    pub async fn all_collectors(&self) -> Vec<(String, BrowserSession)> {
        let sessions = self.sessions.lock().await;
        let mut tabs: Vec<(String, BrowserSession)> = sessions
            .iter()
            .filter(|(_, session)| session.headless)
            .map(|(id, session)| (id.clone(), session.clone()))
            .collect();
        tabs.sort_by_key(|(_, session)| std::cmp::Reverse(session.created_at));
        tabs
    }

    /// One browser tab by id, hidden collector or panel tab.
    pub async fn collector_by_id(&self, browser_tab_id: &str) -> Option<BrowserSession> {
        let sessions = self.sessions.lock().await;
        sessions.get(browser_tab_id).cloned()
    }

    /// The collector currently in the board's slot, if any.
    ///
    /// At most one — the board has one slot, so two `board_visible` collectors
    /// is a bug in the caller, not a state to represent.
    pub async fn board_collector(&self) -> Option<(String, BrowserSession)> {
        let sessions = self.sessions.lock().await;
        sessions
            .iter()
            .find(|(_, session)| session.headless && session.board_visible)
            .map(|(id, session)| (id.clone(), session.clone()))
    }

    /// Move a collector's host/visibility/geometry bookkeeping to a new home.
    ///
    /// Called by the board *after* the native re-parent succeeded: the registry
    /// must describe where the webview actually is, and the only safe order is
    /// "move the view, then record the move".
    pub async fn mark_moved_to_board(
        &self,
        browser_tab_id: &str,
        showing: bool,
        host_label: &str,
        geometry: Option<(f64, f64, f64, f64)>,
    ) -> bool {
        let mut sessions = self.sessions.lock().await;
        let Some(session) = sessions.get_mut(browser_tab_id) else {
            return false;
        };
        session.board_visible = showing;
        session.host_label = host_label.to_string();
        if let Some((x, y, w, h)) = geometry {
            session.last_x = x;
            session.last_y = y;
            session.last_width = w;
            session.last_height = h;
        }
        true
    }

    /// Every tab of one owner, oldest first.
    ///
    /// Creation order is the display order of the tab strip and the index
    /// space the agent sees (`browser tabs`).
    pub async fn tabs_of_owner(&self, owner_tab_id: &str) -> Vec<(String, BrowserSession)> {
        let sessions = self.sessions.lock().await;
        let mut tabs: Vec<(String, BrowserSession)> = sessions
            .iter()
            .filter(|(_, session)| session.owner_tab_id == owner_tab_id)
            .map(|(id, session)| (id.clone(), session.clone()))
            .collect();
        tabs.sort_by_key(|(_, session)| session.created_at);
        tabs
    }

    /// The selected (frontmost) tab of one owner.
    ///
    /// Falls back to the newest tab when none is marked selected — that only
    /// happens mid-teardown, and "newest" is the least surprising answer.
    pub async fn selected_tab_of_owner(
        &self,
        owner_tab_id: &str,
    ) -> Option<(String, BrowserSession)> {
        let tabs = self.tabs_of_owner(owner_tab_id).await;
        tabs.iter()
            .find(|(_, session)| session.selected)
            .cloned()
            .or_else(|| tabs.last().cloned())
    }

    /// Can this owner open one more browser tab?
    ///
    /// The cap is a hard limit, not a suggestion: every tab is a live native
    /// webview with its own process-level resources, so an uncapped strip
    /// would let a stray "open in new tab" loop eat the machine.
    pub async fn has_tab_capacity(&self, owner_tab_id: &str) -> bool {
        let tabs = self.tabs_of_owner(owner_tab_id).await;
        let cap = if tabs.first().is_some_and(|(_, session)| session.is_headless()) {
            HEADLESS_TAB_CAP
        } else {
            MAX_BROWSER_TABS
        };
        tabs.len() < cap
    }

    /// Find the browser session owned by a Chat session id.
    ///
    /// The agent CLI addresses the browser by `HAMUNA_SESSION_ID` — it has no
    /// way to know the renderer-side tab id. The owner's *selected* tab wins:
    /// with several tabs open, "the browser" is the one the user is looking
    /// at, and it is the one the agent should be driving.
    pub async fn session_for_session_id(&self, session_id: &str) -> Option<(String, String)> {
        let sessions = self.sessions.lock().await;
        let mut matches: Vec<(&String, &BrowserSession)> = sessions
            .iter()
            .filter(|(_, session)| session.session_id.as_deref() == Some(session_id))
            .collect();
        matches.sort_by_key(|(_, session)| session.created_at);
        let chosen = matches
            .iter()
            .rev()
            .find(|(_, session)| session.selected)
            .or_else(|| matches.last())?;
        Some((chosen.0.clone(), chosen.1.webview_label.clone()))
    }

    /// Every Chat session a live browser is bound to.
    ///
    /// Feeds the "no browser for session X" refusal: the caller's next move
    /// depends on whether the browser it expected exists under another id (a
    /// stale binding) or nowhere at all (`open` will create one).
    pub async fn bound_session_ids(&self) -> Vec<String> {
        let sessions = self.sessions.lock().await;
        let mut ids: Vec<String> = sessions
            .values()
            .filter_map(|session| session.session_id.clone())
            .collect();
        ids.sort();
        ids.dedup();
        ids
    }

    /// The most recently created browser tab, regardless of owner.    ///
    /// Fallback for callers with no Chat session to address — the CLI's
    /// `status` command, and agents running outside a Chat (cron, IM).
    pub async fn any_session(&self) -> Option<(String, String)> {
        let sessions = self.sessions.lock().await;
        let mut owners: HashMap<&str, u64> = HashMap::new();
        for session in sessions.values() {
            let slot = owners.entry(session.owner_tab_id.as_str()).or_insert(0);
            *slot = (*slot).max(session.created_at);
        }
        let newest_owner = owners.into_iter().max_by_key(|(_, stamp)| *stamp)?.0;
        let chosen = sessions
            .iter()
            .filter(|(_, session)| session.owner_tab_id == newest_owner)
            .max_by_key(|(_, session)| session.created_at)?;
        Some((chosen.0.clone(), chosen.1.webview_label.clone()))
    }

    /// The owner tab id of the most recently created browser, regardless of owner.
    ///
    /// Counterpart of [`Self::any_session`] for callers that work in owner
    /// space (the tab strip) rather than in webview space.
    pub async fn any_owner(&self) -> Option<String> {
        let sessions = self.sessions.lock().await;
        let mut owners: HashMap<&str, u64> = HashMap::new();
        for session in sessions.values() {
            let slot = owners.entry(session.owner_tab_id.as_str()).or_insert(0);
            *slot = (*slot).max(session.created_at);
        }
        owners
            .into_iter()
            .max_by_key(|(_, stamp)| *stamp)
            .map(|(owner, _)| owner.to_string())
    }

    /// Wait until a browser session for `session_id` exists.
    ///
    /// Used after asking the renderer to open the browser panel: the
    /// renderer creates the webview asynchronously, so the agent's request
    /// has to wait for that to land before it can drive the page.
    pub async fn wait_for_session(
        &self,
        session_id: &str,
        timeout: std::time::Duration,
    ) -> Option<(String, String)> {
        let deadline = std::time::Instant::now() + timeout;
        loop {
            if let Some(found) = self.session_for_session_id(session_id).await {
                return Some(found);
            }
            if std::time::Instant::now() >= deadline {
                return None;
            }
            tokio::time::sleep(std::time::Duration::from_millis(120)).await;
        }
    }
}

// ──────────────────────────────────────────────────────────
// Linux child-webview positioning
// ──────────────────────────────────────────────────────────
//
// On Linux Tauri builds a child webview straight into the window's `GtkBox`
// (`Window::add_child` → wry's `build_gtk(vbox)` → `pack_start`), which
// ignores the requested x/y — the browser lands as a full-width strip under
// the app UI instead of on the browser panel. wry's `set_bounds` cannot
// repair it either: it only calls `size_allocate` when the parent is a
// `GtkFixed` (`is_in_fixed_parent`), and that flag is frozen at creation.
//
// Fix: re-parent the app webview into a `GtkOverlay` (it stays the overlay's
// MAIN child, so it keeps filling the window) and park every browser webview
// in a `GtkFixed` inside that overlay — the only GTK3 container that honours
// absolute coordinates. The overlay's preferred size comes from its MAIN
// child alone, so the browser's offset never inflates the window's minimum
// size.
//
// The `GtkFixed` MUST be `set_overlay_pass_through(…, true)`. Overlay children
// default to `GTK_ALIGN_FILL`, so the fixed is allocated the whole window, and
// GTK3 dispatches pointer events purely by "which GdkWindow owns this event"
// — `gtk_main_do_event` → `gtk_get_event_widget` → `gdk_window_get_user_data`,
// with no coordinate-based widget picking anywhere. A full-window fixed is a
// real (invisible) GdkWindow sitting above the app webview's, so it swallows
// every press and the entire UI outside the browser page goes dead. Pass-
// through makes GDK hit-test *through* the fixed's window while its children
// (the browser webview's own window) stay clickable — verified with a GTK3
// probe on 2026-10: app click → app page, browser click → browser page.
//
// This mirrors wry's own advice for Linux child webviews ("use `new_gtk`
// with `gtk::Fixed`"), which Tauri's `add_child` cannot express because it
// always hands wry the window's `GtkBox`.
//
// Verified with a standalone GTK3 probe (2026-10): a `GtkFixed` child lands
// at exactly the requested (x, y, w, h), an overlay child is allocated
// MAX(overlay area, natural size) so it is never clipped, and the overlay's
// minimum size stays that of its main child.
#[cfg(target_os = "linux")]
pub(crate) mod linux_layout {
    use gtk::prelude::*;

    use super::device_px;

    /// Create the browser host on first use: the app webview becomes the MAIN
    /// child of a fresh `GtkOverlay`, and the overlay's `GtkFixed` child is
    /// where browser webviews get positioned.
    ///
    /// MUST run on the GTK main thread.
    fn ensure_host(window: &tauri::Window, main_widget: &gtk::Widget) -> Result<(), String> {
        let vbox = window
            .default_vbox()
            .map_err(|e| format!("default_vbox failed: {e}"))?;

        let vbox_children = vbox.children();
        if let Some(overlay) = vbox_children
            .iter()
            .find_map(|child| child.downcast_ref::<gtk::Overlay>())
        {
            let overlay_children = overlay.children();
            if overlay_children
                .iter()
                .find_map(|child| child.downcast_ref::<gtk::Fixed>())
                .is_none()
            {
                let fixed = gtk::Fixed::new();
                // 0×0 keeps the fixed out of the window's minimum size — the
                // overlay hands it the full area anyway.
                fixed.set_size_request(0, 0);
                overlay.add_overlay(&fixed);
                overlay.set_overlay_pass_through(&fixed, true);
                fixed.show_all();
            }
            return Ok(());
        }

        // First use: the app webview moves into the overlay so it keeps
        // filling the whole window as the overlay's MAIN child.
        detach(main_widget);
        let overlay = gtk::Overlay::new();
        overlay.add(main_widget);
        let fixed = gtk::Fixed::new();
        fixed.set_size_request(0, 0);
        overlay.add_overlay(&fixed);
        // Without pass-through the full-window fixed would swallow every
        // pointer event for the app webview behind it. See the module docs.
        overlay.set_overlay_pass_through(&fixed, true);
        vbox.pack_start(&overlay, true, true, 0);
        // The browser webview may already be packed into the box (wry packs
        // it there when it builds the child), so the overlay has to be moved
        // to the front — otherwise the app webview would end up *below* the
        // browser instead of filling the window behind it.
        vbox.reorder_child(&overlay, 0);
        overlay.show_all();
        Ok(())
    }

    /// Park a browser webview in the host's `GtkFixed` at (x, y) with
    /// (width, height) — GTK device pixels.
    ///
    /// MUST run on the GTK main thread.
    fn place<W: IsA<gtk::Widget> + Clone>(
        window: &tauri::Window,
        browser: &W,
        x: i32,
        y: i32,
        width: i32,
        height: i32,
    ) -> Result<(), String> {
        let fixed = find_fixed(window)?;
        let widget: gtk::Widget = browser.clone().upcast();
        // `gtk_fixed_put` refuses a widget that still has a parent — the
        // webview is born inside the window's box.
        detach(&widget);
        apply_size_request(&widget, width, height);
        fixed.put(&widget, x, y);
        fixed.show_all();
        Ok(())
    }

    /// Move an already-placed browser webview.
    ///
    /// MUST run on the GTK main thread.
    fn reposition<W: IsA<gtk::Widget> + Clone>(
        browser: &W,
        x: i32,
        y: i32,
        width: i32,
        height: i32,
    ) -> Result<(), String> {
        let widget: gtk::Widget = browser.clone().upcast();
        let parent = widget
            .parent()
            .ok_or_else(|| "browser webview is not in the host".to_string())?;
        let fixed = parent
            .downcast_ref::<gtk::Fixed>()
            .ok_or_else(|| "browser webview is not in a GtkFixed".to_string())?;
        apply_size_request(&widget, width, height);
        fixed.move_(&widget, x, y);
        Ok(())
    }

    /// Resize `widget` and *invalidate its cached size request*.
    ///
    /// `gtk_widget_set_size_request` only queues a resize when the widget is
    /// visible (`gtk_widget_set_usize_internal`: `if (_gtk_widget_get_visible
    /// (widget) && changed) gtk_widget_queue_resize (widget);`). A hidden
    /// widget therefore keeps `resize_needed == false`, so its size-request
    /// cache keeps the *old* value and `gtk_widget_get_preferred_size` (what
    /// `gtk_fixed_size_allocate` allocates by) answers with the stale minimum
    /// for as long as the widget lives.
    ///
    /// The browser webview hits that path on every panel open: React hides it
    /// while the page is blank, the width reconciler resizes it while hidden
    /// (see `BrowserPanel`: "cmd_browser_resize updates Rust's cached geometry
    /// on hidden webviews"), and the later SHOW then allocates the widget at
    /// the width it had *at creation* — 132px when the panel was created
    /// mid-expand-animation — leaving the page squeezed into a strip while
    /// the React toolbar spans the full panel.
    ///
    /// `gtk_widget_queue_resize` sets `resize_needed` unconditionally
    /// (`gtk_widget_queue_resize_on_widget`), which makes the next
    /// `gtk_widget_ensure_resize` drop the cache.
    fn apply_size_request(widget: &gtk::Widget, width: i32, height: i32) {
        widget.set_size_request(width, height);
        widget.queue_resize();
    }

    /// Detach a widget from whatever container currently holds it.
    fn detach(widget: &gtk::Widget) {
        if let Some(parent) = widget.parent() {
            if let Ok(container) = parent.downcast::<gtk::Container>() {
                container.remove(widget);
            }
        }
    }

    /// The `GtkFixed` inside the window's overlay host.
    fn find_fixed(window: &tauri::Window) -> Result<gtk::Fixed, String> {
        let vbox = window
            .default_vbox()
            .map_err(|e| format!("default_vbox failed: {e}"))?;
        let vbox_children = vbox.children();
        let overlay = vbox_children
            .iter()
            .find_map(|child| child.downcast_ref::<gtk::Overlay>())
            .ok_or_else(|| "browser host overlay is missing".to_string())?;
        let overlay_children = overlay.children();
        overlay_children
            .iter()
            .find_map(|child| child.downcast_ref::<gtk::Fixed>())
            .cloned()
            .ok_or_else(|| "browser host fixed is missing".to_string())
    }

    /// Attach a freshly created browser webview to the host and place it on
    /// the panel rect (CSS px).
    pub fn attach(
        window: &tauri::Window,
        main_webview: &tauri::Webview,
        browser_webview: &tauri::Webview,
        x: f64,
        y: f64,
        width: f64,
        height: f64,
    ) -> Result<(), String> {
        let scale = window.scale_factor().unwrap_or(1.0);
        let (px, py) = (device_px(x, scale), device_px(y, scale));
        let (pw, ph) = (device_px(width, scale), device_px(height, scale));

        // The host is created on first use; only the app webview can become
        // the overlay's MAIN child.
        let win = window.clone();
        let (tx, rx) = std::sync::mpsc::channel::<Result<(), String>>();
        main_webview
            .with_webview(move |platform| {
                let main_widget: gtk::Widget = platform.inner().upcast();
                let _ = tx.send(ensure_host(&win, &main_widget));
            })
            .map_err(|e| format!("with_webview failed: {e}"))?;
        rx.recv()
            .map_err(|_| "host task was dropped".to_string())??;

        // Park the browser webview in the fixed.
        let win = window.clone();
        let (tx, rx) = std::sync::mpsc::channel::<Result<(), String>>();
        browser_webview
            .with_webview(move |platform| {
                let browser_widget: gtk::Widget = platform.inner().upcast();
                let _ = tx.send(place(&win, &browser_widget, px, py, pw, ph));
            })
            .map_err(|e| format!("with_webview failed: {e}"))?;
        rx.recv()
            .map_err(|_| "place task was dropped".to_string())??;
        Ok(())
    }

    /// Move an attached browser webview to a new panel rect (CSS px).
    pub fn move_to(
        window: &tauri::Window,
        browser_webview: &tauri::Webview,
        x: f64,
        y: f64,
        width: f64,
        height: f64,
    ) -> Result<(), String> {
        let scale = window.scale_factor().unwrap_or(1.0);
        let (px, py) = (device_px(x, scale), device_px(y, scale));
        let (pw, ph) = (device_px(width, scale), device_px(height, scale));
        let (tx, rx) = std::sync::mpsc::channel::<Result<(), String>>();
        browser_webview
            .with_webview(move |platform| {
                let browser_widget: gtk::Widget = platform.inner().upcast();
                let _ = tx.send(reposition(&browser_widget, px, py, pw, ph));
            })
            .map_err(|e| format!("with_webview failed: {e}"))?;
        rx.recv()
            .map_err(|_| "reposition task was dropped".to_string())??;
        Ok(())
    }
}

/// Run `task` on the GTK main thread and wait for its result.
///
/// Same shape as Tauri's own `Window::add_child`. MUST NOT be called from the
/// main thread — the closure would be queued behind the blocked caller and
/// never run.
#[cfg(target_os = "linux")]
fn on_main_thread<T: Send + 'static>(
    window: &tauri::Window,
    task: impl FnOnce() -> Result<T, String> + Send + 'static,
) -> Result<T, String> {
    let (tx, rx) = std::sync::mpsc::channel();
    window
        .run_on_main_thread(move || {
            let _ = tx.send(task());
        })
        .map_err(|e| format!("run_on_main_thread failed: {e}"))?;
    rx.recv()
        .map_err(|_| "main-thread task was dropped".to_string())?
}

// ──────────────────────────────────────────────────────────
// IPC Commands
// ──────────────────────────────────────────────────────────

/// Everything one browser-webview creation needs.
///
/// Shared by the two creations paths on purpose: the renderer's visible panel
/// tab, and the agent's hidden collector. They differ only in *who owns them*
/// and *whether they may be on screen* — the webview itself (UA, init script,
/// profile isolation, navigation hooks, tab cap) must never diverge, or the
/// hidden path would be a second, subtly different browser.
pub struct CreateRequest<'a> {
    /// Renderer tab id for a panel tab; `agent-<sessionId>` for a collector.
    pub owner_tab_id: &'a str,
    pub url: &'a str,
    pub x: f64,
    pub y: f64,
    pub width: f64,
    pub height: f64,
    pub session_id: Option<String>,
    pub workspace: Option<String>,
    /// Created by Rust for an agent that has no panel. Never shown, never
    /// counted against the renderer's tab cap.
    pub headless: bool,
}

/// The owner id a collector uses. Distinct from any renderer tab id by
/// construction (`agent-` prefix), so `tabs_of_owner` / `apply_visibility`
/// can never mix a hidden collector with the user's panel tabs.
pub fn collector_owner_id(session_id: &str) -> String {
    format!("agent-{session_id}")
}

/// Create a child Webview for the given owner tab, positioned at (x, y) with
/// (width, height). Returns the new **browser tab id** — the renderer keys
/// every later call (and every native event) by it.
#[tauri::command]
pub async fn cmd_browser_create(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
    tab_id: String,
    url: String,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
    session_id: Option<String>,
    workspace: Option<String>,
) -> Result<String, String> {
    create_browser_webview(
        &app,
        state.inner(),
        CreateRequest {
            owner_tab_id: &tab_id,
            url: &url,
            x,
            y,
            width,
            height,
            session_id,
            workspace,
            headless: false,
        },
    )
    .await
}

/// Windows: re-brand UA Client Hints as system Edge instead of WebView2.
///
/// WebView2's default low-entropy brands are
/// `[Microsoft Edge WebView2, Chromium, Not/A)Brand, Microsoft Edge]` — the
/// "Microsoft Edge WebView2" entry is a dead giveaway of an embedded host and
/// Aliyun's slider captcha (Qwen login) rejects it even though the page loads.
/// wry's `user_agent()` only rewrites the UA string and leaves UA-CH on the
/// runtime identity (which is why the old Chrome/147 spoof failed too). The
/// only complete fix is CDP `Emulation.setUserAgentOverride` with explicit
/// `userAgentMetadata`, built from the live runtime version so a WebView2
/// auto-update cannot desync the version numbers again.
///
/// Note: `navigator.userAgentData` is unavailable on the initial
/// about:blank/data: document (UA-CH needs a secure context), so the version
/// comes from `Browser.getVersion`, which works before any page commits.
///
/// Best-effort: failure is logged and the webview still works with its
/// default identity — never block browser creation on a fingerprint tweak.
#[cfg(target_os = "windows")]
fn align_webview2_ua_ch(webview: &tauri::webview::Webview) -> Result<(), String> {
    use std::sync::mpsc;
    use std::time::Duration;
    use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
    use windows::core::HSTRING;

    let (tx, rx) = mpsc::channel::<Result<(), String>>();
    let tx_outer = tx.clone();
    webview
        .with_webview(move |platform| {
            let controller = platform.controller();
            let core = match unsafe { controller.CoreWebView2() } {
                Ok(core) => core,
                Err(e) => {
                    let _ = tx_outer.send(Err(format!("CoreWebView2: {e}")));
                    return;
                }
            };
            let core_for_override = core.clone();
            let handler = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(
                move |res, version_json| {
                    let outcome = (|| -> Result<(), String> {
                        res.map_err(|e| format!("Browser.getVersion: {e}"))?;
                        let v: serde_json::Value = serde_json::from_str(&version_json)
                            .map_err(|e| format!("Browser.getVersion JSON: {e}"))?;
                        let product = v
                            .get("product")
                            .and_then(|p| p.as_str())
                            .unwrap_or_default();
                        let full_version = product
                            .split_once('/')
                            .map(|(_, ver)| ver)
                            .unwrap_or(product);
                        let major = full_version.split('.').next().unwrap_or_default();
                        let ua = v
                            .get("userAgent")
                            .and_then(|u| u.as_str())
                            .ok_or_else(|| "Browser.getVersion had no userAgent".to_string())?;
                        if full_version.is_empty() || major.is_empty() {
                            return Err(format!("unexpected WebView2 product: {product:?}"));
                        }
                        let params = serde_json::json!({
                            "userAgent": ua,
                            // navigator.platform must be "Win32" like system
                            // Edge; "Windows" is WebView2's own value and the
                            // UA-CH platform stays "Windows" below.
                            "platform": "Win32",
                            "userAgentMetadata": {
                                "brands": [
                                    { "brand": "Microsoft Edge", "version": major },
                                    { "brand": "Not/A)Brand", "version": "8" },
                                    { "brand": "Chromium", "version": major }
                                ],
                                "fullVersionList": [
                                    { "brand": "Microsoft Edge", "version": full_version },
                                    { "brand": "Not/A)Brand", "version": "8.0.0.0" },
                                    { "brand": "Chromium", "version": full_version }
                                ],
                                "fullVersion": full_version,
                                "platform": "Windows",
                                "platformVersion": "10.0.0",
                                "architecture": "x86",
                                "model": "",
                                "mobile": false,
                                "bitness": "64",
                                "wow64": false
                            }
                        });
                        let done = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(
                            |_, _| Ok(()),
                        ));
                        unsafe {
                            core_for_override.CallDevToolsProtocolMethod(
                                &HSTRING::from("Emulation.setUserAgentOverride"),
                                &HSTRING::from(params.to_string()),
                                &done,
                            )
                        }
                        .map_err(|e| format!("Emulation.setUserAgentOverride: {e}"))
                    })();
                    let _ = tx.send(outcome);
                    Ok(())
                },
            ));
            if let Err(e) = unsafe {
                core.CallDevToolsProtocolMethod(
                    &HSTRING::from("Browser.getVersion"),
                    &HSTRING::from("{}"),
                    &handler,
                )
            } {
                let _ = tx_outer.send(Err(format!("Browser.getVersion call: {e}")));
            }
        })
        .map_err(|e| format!("with_webview: {e}"))?;

    match rx.recv_timeout(Duration::from_secs(3)) {
        Ok(result) => result,
        Err(_) => Err("UA-CH alignment timed out".to_string()),
    }
}

/// Body of `cmd_browser_create`, also callable from Rust for the headless
/// collector path (which has no renderer round trip to go through).
pub async fn create_browser_webview(
    app: &AppHandle,
    state: &Arc<BrowserManager>,
    req: CreateRequest<'_>,
) -> Result<String, String> {
    let CreateRequest {
        owner_tab_id,
        url,
        x,
        y,
        width,
        height,
        session_id,
        workspace,
        headless,
    } = req;

    let _update_spawn_permit = crate::sidecar::begin_update_spawn_permit()?;

    // One owner holds at most MAX_BROWSER_TABS webviews. Checked before
    // anything is created so a rejected call leaves no webview behind.
    let cap = if headless {
        HEADLESS_TAB_CAP
    } else {
        MAX_BROWSER_TABS
    };
    {
        let sessions = state.sessions.lock().await;
        let open = sessions
            .values()
            .filter(|session| session.owner_tab_id == owner_tab_id)
            .count();
        if open >= cap {
            ulog_info!(
                "[browser] Tab limit reached for owner {} ({}/{})",
                owner_tab_id,
                open,
                cap
            );
            return Err(if headless {
                "This workspace already has a collecting browser — one at a time.".to_string()
            } else {
                format!(
                    "This browser already has {cap} tabs — close one before opening another."
                )
            });
        }
    }

    // The browser tab id is its own identity: the owner tab id may hold several
    // webviews, so it cannot be the map key. `bt-<seq>` is unique for the app's
    // lifetime and is a valid Tauri webview label / event-name suffix.
    let seq = next_session_seq();
    let browser_tab_id = format!("bt-{}", seq);
    let label = format!("browser-{}", browser_tab_id);

    ulog_info!(
        "[browser] create: owner={} headless={} browser_tab={} url={} pos=({},{}) size={}x{}",
        owner_tab_id,
        headless,
        browser_tab_id,
        url,
        x,
        y,
        width,
        height
    );

    // Clamp degenerate bounds up to a 1px floor so the OS webview is never born
    // collapsed and — critically — the cached `last_width/height` (which SHOW
    // restores from) can never be seeded with zeros (issue #290). The renderer
    // already defers creation until the container is laid out, so this only
    // fires for an unexpected/future caller; the post-create ResizeObserver
    // immediately corrects the size. NaN/non-finite are caught by the same
    // guard since they aren't `> 0.0`.
    let (width, height) = if is_degenerate_bounds(width, height) {
        ulog_info!(
            "[browser] create: clamping degenerate bounds {}x{} to 1px floor for owner {}",
            width,
            height,
            owner_tab_id
        );
        (width.max(1.0), height.max(1.0))
    } else {
        (width, height)
    };

    let parsed_url = parse_url_or_path(url)?;

    // 每个工作区一套浏览器 profile：cookie / localStorage / IndexedDB 都不跨
    // 工作区，所以「在 A 工作区登录的号」在 B 工作区根本不存在。
    //
    // 传了工作区却推不出 profile 时**直接失败**，不回落共享 profile —— 回落
    // 等于「以为隔离了其实没隔离」，那比没有隔离更危险：用户会拿一个不属于
    // 这个工作区的登录态去发布。
    let profile = match workspace
        .as_deref()
        .map(str::trim)
        .filter(|w| !w.is_empty())
    {
        Some(workspace) => Some(browser_profile::profile_for_workspace(workspace)?),
        None => None,
    };
    if let Some(profile) = &profile {
        ulog_info!(
            "[browser] workspace profile {} for owner {}",
            profile.key,
            owner_tab_id
        );
        #[cfg(not(target_os = "macos"))]
        profile.ensure_data_directory()?;
    }

    // Clone values for closures
    let app_nav = app.clone();
    let tab_id_nav = browser_tab_id.clone();
    let app_load = app.clone();
    let tab_id_load = browser_tab_id.clone();
    let app_new_win = app.clone();
    let label_new_win = label.clone();
    // The navigation hooks run on the UI thread — they cannot await the async
    // session lock, so the URL goes into the manager's sync URL map.
    let manager_nav = state.clone();
    let manager_load = state.clone();

    let mut builder = WebviewBuilder::new(&label, tauri::WebviewUrl::External(parsed_url.clone()))
        // Opaque canvas behind the page. The child webview's default background is
        // transparent, so a blank tab — or any moment before the first paint —
        // shows whatever sits behind the floating card straight through it. macOS
        // ignores this flag (Tauri does not implement it there); the blank-page
        // data URL carries its own background so that state is covered there too.
        .background_color(Color(250, 246, 238, 255))
        .initialization_script(BROWSER_INIT_SCRIPT)
        // The dialog guard goes into EVERY frame, not just the main one: any
        // frame can call alert(), and a cross-origin iframe's modal blocks
        // this same webview. Tauri only injects `initialization_script` into
        // the main frame (Windows excepted), so this needs its own call.
        .initialization_script_for_all_frames(BROWSER_DIALOG_GUARD_SCRIPT)
        // A collector is never in a visible window, so the platform default
        // policy is exactly the wrong one: `Suspend` freezes timers and
        // IntersectionObserver callbacks after ~5 minutes, which is when
        // scroll-lazy lists stop appending rows and a read comes back with the
        // first screen only. macOS 14+ honours this; Windows / Linux / older
        // macOS ignore it, which is why callers must not *depend* on it.
        .background_throttling(if headless {
            tauri::utils::config::BackgroundThrottlingPolicy::Disabled
        } else {
            tauri::utils::config::BackgroundThrottlingPolicy::Suspend
        })
        .on_navigation(move |nav_url| {
            let scheme = nav_url.scheme();
            // Security: block dangerous schemes; allow everything else.
            // file: is allowed — used for local HTML preview; the webview is
            // already sandboxed (browser.json zero Tauri permissions).
            if scheme == "javascript" {
                ulog_info!(
                    "[browser] on_navigation BLOCKED: {} (scheme: {})",
                    nav_url,
                    scheme
                );
                return false;
            }
            // Internal signaling channels: BROWSER_INIT_SCRIPT reaches Rust
            // through a hidden-iframe navigation, because a browser webview
            // holds zero Tauri permissions (`capabilities/browser.json`) and
            // has no IPC to call. Nothing on this scheme may ever navigate —
            // including hosts we don't recognise, which would otherwise fall
            // through to the "allow" tail below and try to load a scheme no
            // engine can render.
            if scheme == "hamuna-internal" {
                match nav_url.host_str().unwrap_or("") {
                    // Cmd/Ctrl/middle-click: hand the URL to the OS default
                    // browser and cancel the navigation so the current page is
                    // undisturbed.
                    "open-external" => {
                        let target_str = nav_url
                            .query_pairs()
                            .find(|(k, _)| k == "url")
                            .map(|(_, v)| v.into_owned());
                        if let Some(target_str) = target_str {
                            if let Ok(target) = Url::parse(&target_str) {
                                if matches!(target.scheme(), "http" | "https" | "mailto") {
                                    ulog_info!(
                                        "[browser] open-external (Cmd/Ctrl/middle-click): {}",
                                        target
                                    );
                                    spawn_external_open(target.as_str());
                                } else {
                                    ulog_info!(
                                        "[browser] open-external rejected non-allowlisted scheme: {}",
                                        target.scheme()
                                    );
                                }
                            }
                        }
                    }
                    // The page raised alert() / confirm() / prompt(). The
                    // init script already answered it (so nothing is blocked);
                    // this is where Rust learns what was asked.
                    "dialog" => {
                        let field = |name: &str| {
                            nav_url
                                .query_pairs()
                                .find(|(k, _)| k == name)
                                .map(|(_, v)| v.into_owned())
                                .unwrap_or_default()
                        };
                        let kind = field("kind");
                        let message = field("message");
                        ulog_info!(
                            "[browser] script dialog answered in-page ({}): {}",
                            kind,
                            message
                        );
                        // Recorded in the manager, not in the page: a dialog is
                        // usually followed by the navigation it announces, and
                        // a page-world record would die with the document.
                        manager_nav.record_dialog(&tab_id_nav, kind.clone(), message.clone());
                        let _ = app_nav.emit(
                            &format!("browser:dialog:{}", tab_id_nav),
                            serde_json::json!({ "kind": kind, "message": message }),
                        );
                    }
                    other => {
                        ulog_warn!("[browser] ignored unknown hamuna-internal host: {other}");
                    }
                }
                return false;
            }
            // Emit URL changes for http/https/file (skip about:, data:, blob: noise)
            if scheme == "http" || scheme == "https" || scheme == "file" {
                ulog_info!("[browser] on_navigation ALLOW: {}", nav_url);
                manager_nav.record_url(&tab_id_nav, nav_url.to_string());
                let _ = app_nav.emit(
                    &format!("browser:url-changed:{}", tab_id_nav),
                    nav_url.to_string(),
                );
            } else {
                ulog_info!(
                    "[browser] on_navigation ALLOW (internal): {} (scheme: {})",
                    nav_url,
                    scheme
                );
            }
            true
        })
        .on_page_load(move |_webview, payload| {
            let url_str = payload.url().to_string();
            let event_name = format!("browser:loading:{}", tab_id_load);
            match payload.event() {
                PageLoadEvent::Started => {
                    ulog_info!("[browser] on_page_load STARTED: {}", url_str);
                    let _ = app_load.emit(&event_name, true);
                }
                PageLoadEvent::Finished => {
                    ulog_info!("[browser] on_page_load FINISHED: {}", url_str);
                    // Every navigation that actually happened counts toward
                    // the per-host pacing, including click-driven ones the
                    // agent never issued a `browser open` for. See
                    // `browser_throttle`.
                    if let Some(host) = payload.url().host_str() {
                        crate::browser_throttle::record_navigation(host);
                    }
                    let _ = app_load.emit(&event_name, false);
                    // Use the load-event's payload URL — calling _webview.url()
                    // here panics inside wry's url_from_webview when WKWebView.URL
                    // is nil (notably for about:blank in transient states), which
                    // tao's stop_app_on_panic then escalates to a process crash.
                    manager_load.record_url(&tab_id_load, url_str.clone());
                    let _ = app_load.emit(
                        &format!("browser:url-changed:{}", tab_id_load),
                        url_str.clone(),
                    );
                }
            }
        })
        .on_new_window(move |url, _features| {
            ulog_info!(
                "[browser] on_new_window: {} — redirecting to current webview",
                url
            );
            // Redirect target="_blank" / window.open() into the current webview
            let app = app_new_win.clone();
            let lbl = label_new_win.clone();
            let nav_url = url.clone();
            tauri::async_runtime::spawn(async move {
                if let Some(webview) = app.get_webview(&lbl) {
                    let _ = webview.navigate(nav_url);
                }
            });
            tauri::webview::NewWindowResponse::Deny
        });

    // Windows 不覆盖 UA（见 `webview_user_agent`：覆盖只改 UA 字符串，
    // UA-CH 仍报真实 Edge 版本 → 风控判定指纹矛盾）。
    if let Some(ua) = webview_user_agent() {
        builder = builder.user_agent(ua);
    }

    // 平台各走各的隔离机制（见 browser_profile.rs）：
    // macOS 14+ 用命名的 WKWebView data store（`data_directory` 在 WKWebView
    // 上不存在），Windows / Linux 用独立的 data 目录（`data_store_identifier`
    // 在这两个平台上被 wry 忽略）。
    #[cfg(target_os = "macos")]
    if let Some(profile) = &profile {
        builder = builder.data_store_identifier(profile.data_store_identifier);
    }
    #[cfg(not(target_os = "macos"))]
    if let Some(profile) = &profile {
        builder = builder.data_directory(profile.data_directory.clone());
    }

    // Get the Window (not WebviewWindow) to add a child webview
    let window = app
        .get_window(MAIN_WINDOW_LABEL)
        .ok_or_else(|| "Main window not found".to_string())?;

    let position = LogicalPosition::new(x, y);
    let size = LogicalSize::new(width, height);

    ulog_info!(
        "[browser] Calling window.add_child for label='{}' url={}",
        label,
        parsed_url
    );

    // Linux: `add_child` builds the child webview straight into the window's
    // GtkBox, which drops the requested x/y. Create it inside a single
    // main-thread turn and re-parent it into the overlay host right away, so
    // the browser never gets a frame in the wrong place.
    #[cfg(target_os = "linux")]
    {
        let win = window.clone();
        let main_webview = app
            .get_webview(MAIN_WINDOW_LABEL)
            .ok_or_else(|| "Main webview not found".to_string())?;
        on_main_thread(&window, move || {
            let child = win
                .add_child(builder, position, size)
                .map_err(|e| format!("Failed to create browser webview: {e}"))?;
            linux_layout::attach(&win, &main_webview, &child, x, y, width, height)
        })?;
    }
    #[cfg(not(target_os = "linux"))]
    {
        let webview = window.add_child(builder, position, size).map_err(|e| {
            ulog_info!("[browser] add_child FAILED: {}", e);
            format!("Failed to create browser webview: {e}")
        })?;
        // Windows: strip the "Microsoft Edge WebView2" UA-CH brand so the
        // page sees the same identity as system Edge. See
        // `align_webview2_ua_ch` for why this can't simply be a UA string.
        #[cfg(target_os = "windows")]
        if let Err(e) = align_webview2_ua_ch(&webview) {
            ulog_warn!("[browser] UA-CH alignment failed (continuing): {}", e);
        }
        #[cfg(not(target_os = "windows"))]
        let _ = webview;
    }

    ulog_info!("[browser] add_child SUCCESS for label='{}'", label);

    // NOTE: do NOT call `app.get_webview(&label).url()` here as a "health check".
    // wry's url_from_webview unwraps WKWebView.URL which may be nil for a
    // freshly-created webview (especially about:blank), and that unwrap panic
    // crashes the whole event loop via tao's stop_app_on_panic. See
    // wry-0.54.4/src/wkwebview/mod.rs:1349. add_child returning Ok is itself
    // sufficient evidence that the webview was created.

    // Store session. The new tab becomes the owner's frontmost one — the same
    // rule the agent sees ("the browser" = the tab on screen).
    {
        let mut sessions = state.sessions.lock().await;
        for session in sessions.values_mut() {
            if session.owner_tab_id == owner_tab_id {
                session.selected = false;
            }
        }
        sessions.insert(
            browser_tab_id.clone(),
            BrowserSession {
                webview_label: label.clone(),
                owner_tab_id: owner_tab_id.to_string(),
                session_id,
                profile_key: profile.as_ref().map(|p| p.key.clone()),
                created_at: seq,
                selected: true,
                // A panel tab is created by the renderer only while the panel
                // is on screen, so its owner is visible from the start. A
                // collector starts on neither surface: the board picks it up
                // when the user opens that window.
                panel_visible: !headless,
                board_visible: false,
                headless,
                workspace: workspace.clone(),
                host_label: MAIN_WINDOW_LABEL.to_string(),
                last_x: x,
                last_y: y,
                last_width: width,
                last_height: height,
                // A collector runs with no panel in front of it: if its page
                // starts playing audio nobody asked for it, and the surprise
                // arrives while the user is looking at something else. Panel
                // tabs stay audible because the user opened them on purpose.
                muted: headless,
            },
        );
    }
    if headless {
        if let Some(webview) = app.get_webview(&label) {
            if let Err(e) = apply_webview_mute(&webview, true) {
                ulog_warn!("[browser] could not mute collector {}: {}", label, e);
            }
        }
    }
    // Stamp it as used right now: the reaper must never see a collector with
    // no stamp, because "unknown age" would have to mean either "close it now"
    // (kills a live read) or "never close it" (leaks forever).
    state.touch(&browser_tab_id, now_ms());

    // Hand the webviews over to the new frontmost tab (the previous one goes
    // off-screen).
    apply_visibility(app, state, owner_tab_id).await;

    // A collector has no panel, so there is nobody to tell. Emitting the
    // panel's selection event would make the renderer adopt a tab it can
    // never address (the owner id is `agent-<session>`, not a renderer tab).
    if !headless {
        let _ = app.emit(
            &format!("browser:tab-selected:{}", owner_tab_id),
            browser_tab_id.clone(),
        );
    }

    ulog_info!(
        "[browser] Created webview '{}' ({}) for owner {} — session stored",
        label,
        browser_tab_id,
        owner_tab_id
    );
    Ok(browser_tab_id)
}

/// Push (x, y, width, height) onto a native webview.
///
/// `host_label` is the window the webview is *currently* parented to, not
/// necessarily `main`: a webview that was re-parented into the collector
/// window must be positioned in that window's coordinate space. See
/// `BrowserSession::host_label`.
///
/// Linux has no working `set_position`/`set_size`: wry only applies them
/// when the webview's parent is a `GtkFixed` at creation time, and Tauri
/// builds child webviews into the window's `GtkBox`. The webview lives in
/// the overlay host's `GtkFixed` instead, so it is moved there directly.
#[cfg(target_os = "linux")]
fn apply_geometry(
    app: &AppHandle,
    host_label: &str,
    webview: &tauri::Webview,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
) -> Result<(), String> {
    let window = app
        .get_window(host_label)
        .ok_or_else(|| format!("Host window '{host_label}' not found"))?;
    linux_layout::move_to(&window, webview, x, y, width, height).map_err(|e| {
        ulog_warn!(
            "[browser] move_to({}, {}) {}x{} failed: {}",
            x,
            y,
            width,
            height,
            e
        );
        e
    })
}

#[cfg(not(target_os = "linux"))]
fn apply_geometry(
    _app: &AppHandle,
    _host_label: &str,
    webview: &tauri::Webview,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
) -> Result<(), String> {
    webview
        .set_position(LogicalPosition::new(x, y))
        .map_err(|e| {
            ulog_warn!("[browser] set_position({}, {}) failed: {}", x, y, e);
            format!("set_position failed: {e}")
        })?;
    webview
        .set_size(LogicalSize::new(width, height))
        .map_err(|e| {
            ulog_warn!("[browser] set_size({}x{}) failed: {}", width, height, e);
            format!("set_size failed: {e}")
        })
}

/// Enforce the native-visibility invariant for one owner.
///
/// The selected tab is on screen iff the surface that can show it is open:
/// the chat panel for a panel tab, the collector board for a collector. Every
/// other tab of that owner is hidden. One rule, applied from one place, so
/// "what the user sees" and "what the agent drives" can never drift apart.
///
/// The two kinds are switched on `headless` rather than OR-ing their flags:
/// a tab is shown by exactly one surface, and letting "either flag is true"
/// satisfy the condition is how a collector ends up rendering inside the chat
/// panel (its `host_label` would still point at `main`).
async fn apply_visibility(app: &AppHandle, state: &BrowserManager, owner_tab_id: &str) {
    let tabs = state.tabs_of_owner(owner_tab_id).await;
    for (browser_tab_id, session) in tabs {
        // A collector the board is showing belongs to the board, not to the
        // owner's selection: the agent creating a second tab in the same
        // session flips `selected`, and honouring that here would hide the page
        // the user is typing a login into. Only the board moves it.
        if session.headless && session.board_visible {
            continue;
        }
        // A collector the board does not hold is off-screen — no other surface
        // can show it, so it must stay hidden.
        let should_show = !session.headless && session.panel_visible && session.selected;
        let Some(webview) = app.get_webview(&session.webview_label) else {
            continue;
        };
        if should_show {
            // SHOW restores the cached geometry — the reconciler keeps that
            // cache current even while the tab is hidden.
            if let Err(e) = apply_geometry(
                app,
                &session.host_label,
                &webview,
                session.last_x,
                session.last_y,
                session.last_width,
                session.last_height,
            ) {
                ulog_warn!(
                    "[browser] SHOW geometry restore failed for tab {}: {}",
                    browser_tab_id,
                    e
                );
            }
            let _ = webview.show();
        } else {
            let _ = webview.hide();
        }
    }
}

/// Select one browser tab of an owner — the frontmost one.
///
/// The renderer calls this when the user picks a tab; the agent reaches it
/// through `browser select`. Either way the native visibility follows.
pub async fn select_browser_tab(
    app: &AppHandle,
    state: &BrowserManager,
    browser_tab_id: &str,
) -> Result<(), String> {
    let owner_tab_id = {
        let mut sessions = state.sessions.lock().await;
        let owner = sessions
            .get(browser_tab_id)
            .map(|session| session.owner_tab_id.clone())
            .ok_or_else(|| format!("No browser tab {}", browser_tab_id))?;
        for (id, session) in sessions.iter_mut() {
            if session.owner_tab_id == owner {
                session.selected = id == browser_tab_id;
            }
        }
        owner
    };

    apply_visibility(app, state, &owner_tab_id).await;

    // Tell the renderer which tab is frontmost — the agent can select a tab
    // behind the user's back, and the strip has to follow.
    let _ = app.emit(
        &format!("browser:tab-selected:{}", owner_tab_id),
        browser_tab_id.to_string(),
    );
    ulog_info!(
        "[browser] Selected tab {} of owner {}",
        browser_tab_id,
        owner_tab_id
    );
    Ok(())
}

/// Tauri command wrapper around [`select_browser_tab`].
#[tauri::command]
pub async fn cmd_browser_select(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
    browser_tab_id: String,
) -> Result<(), String> {
    select_browser_tab(&app, &state, &browser_tab_id).await
}

/// Re-bind a tab's browser to a Chat session id.
///
/// The Chat session id is not stable for the lifetime of a tab: a fresh Chat
/// starts as `pending-<tabId>` and is upgraded to a real UUID once the SDK
/// reports `system_init`. The agent CLI only knows the *final* id (it reads
/// `HAMUNA_SESSION_ID` from its environment), so the browser has to be
/// re-pointed when the upgrade happens — otherwise every agent command would
/// look up a browser that does not exist.
///
/// Owner-scoped: every tab of the panel belongs to the same Chat session.
#[tauri::command]
pub async fn cmd_browser_set_session(
    state: tauri::State<'_, Arc<BrowserManager>>,
    tab_id: String,
    session_id: Option<String>,
) -> Result<(), String> {
    let next = session_id.filter(|id| !id.trim().is_empty());
    let mut sessions = state.sessions.lock().await;
    let mut rebound = false;
    for session in sessions.values_mut() {
        if session.owner_tab_id == tab_id && session.session_id != next {
            ulog_info!(
                "[browser] Rebinding browser for owner {}: session {:?} -> {:?}",
                tab_id,
                session.session_id,
                next
            );
            session.session_id = next.clone();
            rebound = true;
        }
    }
    if !rebound && !sessions.values().any(|s| s.owner_tab_id == tab_id) {
        return Err(format!("No browser for tab {}", tab_id));
    }
    Ok(())
}

/// Navigate the owner's frontmost browser tab to a new URL.
#[tauri::command]
pub async fn cmd_browser_navigate(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
    tab_id: String,
    url: String,
) -> Result<(), String> {
    ulog_info!("[browser] cmd_browser_navigate: tab={} url={}", tab_id, url);
    let (_, session) = state
        .selected_tab_of_owner(&tab_id)
        .await
        .ok_or_else(|| format!("No browser for tab {}", tab_id))?;

    let parsed_url = parse_url_or_path(&url)?;
    let webview = app
        .get_webview(&session.webview_label)
        .ok_or_else(|| "Webview not found".to_string())?;

    webview
        .navigate(parsed_url)
        .map_err(|e| format!("Navigation failed: {e}"))
}

/// Report which of the given cookie names exist for `url` in this webview.
///
/// This is the login-state authority the renderer needs before it can trust a
/// DOM probe. The cookie IS the login session — `socialPlatforms.ts` says so
/// verbatim ("登录态的权威是浏览器 cookie"), and the 2026-11 Douyin report
/// proved why that matters: the cookie jar already held `sessionid` /
/// `sid_tt` while the panel still showed the login page and never recorded
/// success.
///
/// Why a cookie check instead of another DOM probe, two independent reasons:
///
/// 1. The DOM probe has to evaluate JS in the page, and the page navigates at
///    exactly the moment login completes (`creator.douyin.com/` →
///    `/creator-micro/home`). An eval issued against the context being torn
///    down fails, and the caller's poll then has to guess whether that was a
///    transient miss or a real "not logged in" — the guess is what silently
///    made the panel never conclude success. Cookie reads do not touch the
///    page's JS context at all, so a navigation cannot eat them.
/// 2. Douyin's `sessionid` is **HttpOnly**. `document.cookie` cannot see it,
///    so no amount of DOM probing could ever find it. The cookie API is the
///    only reader that can.
///
/// Returns the subset that exists, not a boolean: the caller decides which
/// names constitute a login, and gets a diagnostic trail for free (the log
/// line in the caller names what was actually found).
///
/// ## Why `cookies()` and not `cookies_for_url()`
///
/// `cookies_for_url` is the tempting call, and it is **wrong on macOS**:
/// wry's macOS implementation filters with `cookie.domain() == url.domain()`
/// — *exact* equality (`wkwebview/mod.rs::cookies_for_url`). Douyin's
/// `sessionid` is a domain cookie stored on `.douyin.com`, so its domain
/// never equals `creator.douyin.com` and the cookie is silently dropped.
/// Linux and Windows do proper URI matching, which makes the bug
/// platform-dependent — the worst kind.
///
/// So: read the whole jar (`cookies()`) and do the domain matching here, as a
/// suffix match (host == domain, or host ends with `.` + domain). That is one
/// rule on every platform.
///
/// The domain match is not decoration: one workspace shares one browser
/// profile across platforms, so a `sessionid` cookie set by some unrelated
/// site would otherwise be read as "Douyin is logged in" — and the panel
/// would tell the user they're logged in when they are not.
///
/// `cookies()` on Windows deadlocks when called from a **synchronous** command
/// (tauri's own docs, wry issue #583). This command is `async` and does the
/// blocking read inside `spawn_blocking`, so the UI thread stays free to pump
/// the WebView2 completion callback.
#[tauri::command]
pub async fn cmd_browser_cookie_names(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
    tab_id: String,
    url: String,
    names: Vec<String>,
) -> Result<Vec<String>, String> {
    let (_, session) = state
        .selected_tab_of_owner(&tab_id)
        .await
        .ok_or_else(|| format!("No browser for tab {}", tab_id))?;
    let label = session.webview_label.clone();

    let webview = app
        .get_webview(&label)
        .ok_or_else(|| "Webview not found".to_string())?;

    let parsed = url
        .parse::<Url>()
        .map_err(|e| format!("Invalid cookie lookup URL: {e}"))?;

    let host = parsed
        .host_str()
        .ok_or_else(|| "Cookie lookup URL has no host".to_string())?
        .to_ascii_lowercase();

    // `cookies()` blocks the caller until the webview thread answers. The read
    // itself is a few hundred microseconds, but the wait crosses a thread
    // boundary, so it must not sit on the UI thread (Windows: the WebView2
    // completion callback is pumped by the UI thread — blocking it deadlocks).
    // `async` + `spawn_blocking` puts the wait on a worker instead.
    let cookies = tauri::async_runtime::spawn_blocking(move || webview.cookies())
        .await
        .map_err(|e| format!("Cookie read task failed: {e}"))?
        .map_err(|e| format!("Cookie read failed: {e}"))?;

    let wanted: std::collections::HashSet<&str> = names.iter().map(String::as_str).collect();
    let mut found: Vec<String> = cookies
        .iter()
        .filter(|c| wanted.contains(c.name()))
        .filter(|c| cookie_domain_matches_host(c.domain(), &host))
        .map(|c| c.name().to_string())
        .collect();
    found.sort();
    found.dedup();
    Ok(found)
}

/// Does a cookie whose domain is `cookie_domain` belong to `host`?
///
/// A cookie set on `.douyin.com` applies to `creator.douyin.com`; a cookie set
/// on `creator.douyin.com` applies to nothing else. Both sides may carry a
/// leading dot (WebKit / WebView2 / NSHTTPCookie all store domain cookies
/// that way), so compare on the bare domain.
///
/// A cookie with no domain is treated as belonging to nobody: it can only be
/// scoped by the path, and we cannot check that from here. Erring towards
/// "not mine" keeps unrelated cookies from being read as a login.
fn cookie_domain_matches_host(cookie_domain: Option<&str>, host: &str) -> bool {
    let domain = cookie_domain
        .unwrap_or_default()
        .trim_start_matches('.')
        .to_ascii_lowercase();
    if domain.is_empty() {
        return false;
    }
    host == domain || host.ends_with(&format!(".{domain}"))
}

/// Delete every cookie whose domain belongs to one of `domains`, returning how
/// many were removed.
///
/// This is the "sign out for real" half of the re-login flow. Merely opening the
/// login page again does nothing for a platform whose cookie jar still holds a
/// valid session: the login probe fires on the first tick and the panel closes
/// as "login succeeded" — the user asked to re-login and got a no-op. Worse, the
/// panel writes `loginState: 'success'` back to the ledger, so the ledger now
/// asserts a session nobody re-established.
///
/// **Why the caller passes domains, not a platform id**: the Rust side has no
/// business knowing the platform registry (that lives in `shared/socialPlatforms.ts`
/// and feeds both renderer and CLI). The renderer expands the platform to its
/// domain set, and this command just deletes what matches.
///
/// **Why suffix match, not equality**: Douyin's `sessionid` lives on
/// `.douyin.com` while the login page is `creator.douyin.com`; deleting only the
/// exact host leaves the session cookie behind and the "re-login" is a no-op
/// again. Parent-domain cookies are the whole point.
///
/// **What this deliberately does NOT clear**: localStorage / IndexedDB / service
/// workers. The cookie IS the login session on all seven platforms
/// (`socialPlatforms.ts`: "登录态的权威是浏览器 cookie"), and a full
/// `clear_all_browsing_data` would also wipe the workspace's cached drafts and
/// reading history — a much bigger hammer than "sign this account out".
///
/// Same threading constraint as `cmd_browser_cookie_names`: `cookies()` blocks
/// until the webview thread answers, which deadlocks WebView2 if it runs on the
/// UI thread. `async` + `spawn_blocking`.
#[tauri::command]
pub async fn cmd_browser_clear_login_cookies(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
    tab_id: String,
    domains: Vec<String>,
) -> Result<usize, String> {
    let (_, session) = state
        .selected_tab_of_owner(&tab_id)
        .await
        .ok_or_else(|| format!("No browser for tab {}", tab_id))?;
    let label = session.webview_label.clone();

    let webview = app
        .get_webview(&label)
        .ok_or_else(|| "Webview not found".to_string())?;

    let wanted: Vec<String> = domains
        .iter()
        .map(|d| d.trim().trim_start_matches('.').to_ascii_lowercase())
        .filter(|d| !d.is_empty())
        .collect();
    if wanted.is_empty() {
        return Ok(0);
    }

    // A cookie matches when its OWN domain (bare, or its parents up to the
    // listed suffix) equals a wanted domain. `.douyin.com` matches wanted
    // `douyin.com`; `creator.douyin.com` matches it too.
    let matches = move |cookie_domain: Option<&str>| -> bool {
        let domain = cookie_domain
            .unwrap_or_default()
            .trim_start_matches('.')
            .to_ascii_lowercase();
        !domain.is_empty()
            && wanted
                .iter()
                .any(|w| cookie_domain_matches_host(Some(&domain), w))
    };

    // Read + delete in ONE blocking task: both calls cross the same thread
    // boundary, and splitting them would mean shipping the webview handle back
    // and forth for no gain.
    let removed = tauri::async_runtime::spawn_blocking(move || {
        let cookies = webview.cookies().map_err(|e| e.to_string())?;
        let mut removed = 0usize;
        for cookie in cookies.into_iter().filter(|c| matches(c.domain())) {
            let name = cookie.name().to_string();
            if let Err(error) = webview.delete_cookie(cookie) {
                // A single cookie refusing to die must not abort the rest — the
                // user is standing at a dialog they already accepted.
                ulog_warn!("[browser] clear-login-cookies: failed to delete {name}: {error}");
                continue;
            }
            removed += 1;
        }
        Ok::<usize, String>(removed)
    })
    .await
    .map_err(|e| format!("Cookie clear task failed: {e}"))??;

    ulog_info!(
        "[browser] clear-login-cookies: owner={} domains={:?} removed={}",
        tab_id,
        domains,
        removed
    );
    Ok(removed)
}

/// Report whether a CSS selector currently matches a VISIBLE element.
///
/// Exists for login-completion detection. Some creator consoles (Douyin being
/// the canonical one) are pure SPAs: the URL is byte-identical before and
/// after the user scans the QR code, so the renderer's `browser:url-changed`
/// signal never fires and a URL whitelist can never conclude "logged in".
/// The only reliable tell is a post-login element becoming visible — Easel
/// reads the same signal (`douyin_publish.py::_logged_in`) in Playwright.
///
/// Still a guess: the element can be mid-mount, the eval can die with the
/// navigation that login triggers, and both read identically as `false`.
/// Callers MUST treat a cookie hit as authoritative and this as the fallback
/// (see `cmd_browser_cookie_names`).
///
/// Deliberately NOT a general eval bridge: the caller supplies a selector, not
/// a script, and this returns one boolean. `querySelectorAll` + `getClientRects`
/// covers the `is_visible()` semantics Easel relies on — existence alone is not
/// enough (Kuaishou's SPA keeps the creator-console shell in the DOM, hidden,
/// after logout, which is the classic false positive).
#[tauri::command]
pub async fn cmd_browser_query_visible(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
    tab_id: String,
    selector: String,
) -> Result<bool, String> {
    let (_, session) = state
        .selected_tab_of_owner(&tab_id)
        .await
        .ok_or_else(|| format!("No browser for tab {}", tab_id))?;
    let label = session.webview_label.clone();

    let webview = app
        .get_webview(&label)
        .ok_or_else(|| "Webview not found".to_string())?;

    // JSON-encode the selector so quotes / backslashes in a CSS attribute
    // selector cannot break out of the JS string literal.
    let selector_json = serde_json::to_string(&selector)
        .map_err(|e| format!("Invalid selector: {e}"))?;

    // `getClientRects().length > 0` is the check that actually matters: a
    // display:none / detached element has none, while `offsetParent` alone
    // misses `position: fixed` elements that ARE visible.
    let script = format!(
        r#"(() => {{
  const els = document.querySelectorAll({selector_json});
  for (const el of els) {{
    if (!el.getClientRects().length) continue;
    const st = window.getComputedStyle(el);
    if (st.visibility === 'hidden' || st.visibility === 'collapse') continue;
    return true;
  }}
  return false;
}})()"#
    );

    // `eval_in_webview` returns the envelope object; `as_bool()` on it is
    // always `None`, so this reported "not logged in" on every page. It needs
    // the unwrapped boolean.
    eval_value(&webview, &script, std::time::Duration::from_secs(5))
        .await
        .map(|v| v.as_bool().unwrap_or(false))
}

/// Go back in browser history (owner's frontmost tab).
#[tauri::command]
pub async fn cmd_browser_go_back(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
    tab_id: String,
) -> Result<(), String> {
    let (_, session) = state
        .selected_tab_of_owner(&tab_id)
        .await
        .ok_or_else(|| format!("No browser for tab {}", tab_id))?;

    let webview = app
        .get_webview(&session.webview_label)
        .ok_or_else(|| "Webview not found".to_string())?;

    webview
        .eval("window.history.back()")
        .map_err(|e| format!("Go back failed: {e}"))
}

/// Go forward in browser history (owner's frontmost tab).
#[tauri::command]
pub async fn cmd_browser_go_forward(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
    tab_id: String,
) -> Result<(), String> {
    let (_, session) = state
        .selected_tab_of_owner(&tab_id)
        .await
        .ok_or_else(|| format!("No browser for tab {}", tab_id))?;

    let webview = app
        .get_webview(&session.webview_label)
        .ok_or_else(|| "Webview not found".to_string())?;

    webview
        .eval("window.history.forward()")
        .map_err(|e| format!("Go forward failed: {e}"))
}

/// Mute or unmute one browser tab's audio output.
///
/// Addressed by browser tab id (not owner) because both the Chat panel (which
/// owns one tab per tab strip entry) and the collector board (which shows one
/// hidden collector at a time) can flip it.
#[tauri::command]
pub async fn cmd_browser_set_muted(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
    tab_id: String,
    muted: bool,
) -> Result<(), String> {
    let Some(label) = state.set_muted(&tab_id, muted).await? else {
        return Ok(());
    };
    let webview = app
        .get_webview(&label)
        .ok_or_else(|| "The browser is no longer alive.".to_string())?;
    apply_webview_mute(&webview, muted)
}

/// Reload the current page (owner's frontmost tab).
#[tauri::command]
pub async fn cmd_browser_reload(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
    tab_id: String,
) -> Result<(), String> {
    let (_, session) = state
        .selected_tab_of_owner(&tab_id)
        .await
        .ok_or_else(|| format!("No browser for tab {}", tab_id))?;

    let webview = app
        .get_webview(&session.webview_label)
        .ok_or_else(|| "Webview not found".to_string())?;

    webview.reload().map_err(|e| format!("Reload failed: {e}"))
}

/// Update webview position and size.
///
/// Owner-scoped: every tab of the panel lives in the same rectangle, so the
/// cached geometry is written to all of them while only the visible one is
/// moved natively. A hidden tab is re-placed by the SHOW path, which restores
/// the cached geometry.
#[tauri::command]
pub async fn cmd_browser_resize(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
    tab_id: String,
    x: f64,
    y: f64,
    width: f64,
    height: f64,
) -> Result<(), String> {
    // Drop degenerate resizes (width/height ≤ 0) instead of collapsing the
    // webview and caching zeros that a later SHOW would restore (issue #290).
    // Keep the last good geometry untouched so the next valid resize wins.
    if is_degenerate_bounds(width, height) {
        ulog_info!(
            "[browser] cmd_browser_resize: ignoring degenerate bounds for tab {} — pos=({},{}) size={}x{}",
            tab_id,
            x,
            y,
            width,
            height
        );
        return Ok(());
    }

    // Update cached position, then release the session lock before touching
    // the native webview — the Linux path waits on a main-thread round trip
    // and must not block the other browser commands behind it.
    let selected = {
        let mut sessions = state.sessions.lock().await;
        let mut selected: Option<(String, String)> = None;
        let mut found = false;
        for session in sessions.values_mut() {
            if session.owner_tab_id != tab_id {
                continue;
            }
            found = true;
            session.last_x = x;
            session.last_y = y;
            session.last_width = width;
            session.last_height = height;
            if session.selected {
                selected = Some((session.webview_label.clone(), session.host_label.clone()));
            }
        }
        if !found {
            return Err(format!("No browser for tab {}", tab_id));
        }
        selected
    };

    let Some((webview_label, host_label)) = selected else {
        return Ok(());
    };
    let webview = app
        .get_webview(&webview_label)
        .ok_or_else(|| "Webview not found".to_string())?;

    // Propagate (don't swallow) native geometry failures: the renderer's
    // reconciler marks bounds as synced when this command resolves, so a
    // silently-dropped set_position/set_size would park the OS webview at
    // stale bounds with no retry scheduled and zero diagnostic trail (issue
    // #339 post-mortem). Returning Err makes the renderer clear its synced
    // marker and retry on the next frame. Errors are exceptional (webview
    // teardown races), so the log cannot spam.
    apply_geometry(&app, &host_label, &webview, x, y, width, height)?;
    Ok(())
}

/// Show the browser panel (owner's tabs).
///
/// The panel's frontmost tab goes on screen, the rest stay hidden.
#[tauri::command]
pub async fn cmd_browser_show(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
    tab_id: String,
) -> Result<(), String> {
    {
        let mut sessions = state.sessions.lock().await;
        let mut found = false;
        for session in sessions.values_mut() {
            if session.owner_tab_id == tab_id {
                session.panel_visible = true;
                found = true;
            }
        }
        if !found {
            return Err(format!("No browser for tab {}", tab_id));
        }
    }
    apply_visibility(&app, &state, &tab_id).await;
    Ok(())
}

/// Hide the browser panel (owner's tabs).
#[tauri::command]
pub async fn cmd_browser_hide(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
    tab_id: String,
) -> Result<(), String> {
    {
        let mut sessions = state.sessions.lock().await;
        let mut found = false;
        for session in sessions.values_mut() {
            if session.owner_tab_id == tab_id {
                session.panel_visible = false;
                found = true;
            }
        }
        if !found {
            return Err(format!("No browser for tab {}", tab_id));
        }
    }
    apply_visibility(&app, &state, &tab_id).await;
    Ok(())
}

/// Destroy one browser tab.
///
/// Closing the frontmost tab promotes the next-newest one, so the panel never
/// ends up with a tab that is registered but not on screen.
#[tauri::command]
pub async fn cmd_browser_close_tab(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
    browser_tab_id: String,
) -> Result<(), String> {
    state
        .close_tab(&app, &browser_tab_id)
        .await
        .ok_or_else(|| format!("No browser tab {}", browser_tab_id))?;
    ulog_info!("[browser] Closed tab {}", browser_tab_id);
    Ok(())
}

/// Destroy every browser tab of one owner (panel unmount).
#[tauri::command]
pub async fn cmd_browser_close_owner(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
    tab_id: String,
) -> Result<(), String> {
    let closed: Vec<(String, String)> = {
        let mut sessions = state.sessions.lock().await;
        let ids: Vec<String> = sessions
            .iter()
            .filter(|(_, session)| session.owner_tab_id == tab_id)
            .map(|(id, _)| id.clone())
            .collect();
        ids.into_iter()
            .filter_map(|id| {
                sessions
                    .remove(&id)
                    .map(|session| (id, session.webview_label))
            })
            .collect()
    };
    for (id, label) in closed {
        if let Some(webview) = app.get_webview(&label) {
            close_webview_now(&webview);
        }
        state.forget_url(&id);
    }
    ulog_info!("[browser] Closed all tabs of owner {}", tab_id);
    Ok(())
}

// ──────────────────────────────────────────────────────────
// Collector board commands
// ──────────────────────────────────────────────────────────
//
// The board's React tree cannot touch the collectors itself: they are native
// webviews owned by this module. These four commands are the whole surface —
// list, show one, collapse, close.

/// The collectors the board can show, newest first.
#[tauri::command]
pub async fn cmd_collector_board_rows(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
) -> Result<Vec<crate::collector_board::BoardRow>, String> {
    Ok(crate::collector_board::rows(&app, state.inner()).await)
}

/// Move one collector into the board and bring the board to the front.
#[tauri::command]
pub async fn cmd_collector_board_show(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
    browser_tab_id: String,
) -> Result<(), String> {
    crate::collector_board::show(&app, state.inner(), &browser_tab_id).await
}

/// Collapse the board (page stays, window hides). Toggling from the tray uses
/// the same entry point so "collapse" has one meaning.
#[tauri::command]
pub async fn cmd_collector_board_toggle(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
) -> Result<(), String> {
    crate::collector_board::toggle(&app, state.inner()).await;
    Ok(())
}

/// Close the board: its collector returns to hidden and starts its idle clock.
#[tauri::command]
pub async fn cmd_collector_board_close(
    app: AppHandle,
    state: tauri::State<'_, Arc<BrowserManager>>,
) -> Result<(), String> {
    crate::collector_board::close(&app, state.inner()).await;
    Ok(())
}

// ──────────────────────────────────────────────────────────
// Agent control surface
// ──────────────────────────────────────────────────────────
//
// Lets the `hamuna` CLI drive the embedded browser that the user is already
// looking at: navigate, click, fill, submit, read the page back as markdown.
//
// Transport note: `eval_with_callback` serializes the JS result into a JSON
// string. On Windows the underlying WebView2 `ExecuteScript` DROPS script
// exceptions (documented in wry) — so every script we send must catch its own
// errors and return `{ok:false,error}` rather than throwing, or the caller
// would hang waiting for a result that never arrives.

/// Wrap a JS expression so it always yields a JSON envelope.
///
/// The returned string is the CONTRACT with the page: `{"ok":true,"data":…}`
/// or `{"ok":false,"error":"…"}`. Windows swallows uncaught exceptions, so
/// the try/catch has to live inside the script we send.
fn wrap_eval_script(expression: &str) -> String {
    format!(
        r#"(() => {{
  try {{
    const __data = (function(){{ return ({expression}); }})();
    return JSON.stringify({{ ok: true, data: __data === undefined ? null : __data }});
  }} catch (e) {{
    return JSON.stringify({{ ok: false, error: String((e && e.message) || e) }});
  }}
}})()"#
    )
}

/// Decode the transport payload into our `{ok, data|error}` envelope.
///
/// Every script returns `JSON.stringify({...})` — a JS *string* — so the
/// backend's result serialization double-encodes it: the payload arrives as
/// a JSON string whose content is the envelope, e.g.
/// `"{\"ok\":true,\"data\":\"hi\"}"`. Scripts return a string rather than an
/// object because Windows drops uncaught script exceptions, so the
/// try/catch has to live inside the script and its result has to be
/// stringified. A plain object payload is accepted too, so a script that
/// skips `JSON.stringify` still works.
fn decode_envelope(raw: &str) -> Result<serde_json::Value, String> {
    let parsed: serde_json::Value =
        serde_json::from_str(raw).map_err(|e| format!("Browser returned malformed JSON: {e}"))?;
    match parsed {
        serde_json::Value::String(inner) => serde_json::from_str(&inner)
            .map_err(|e| format!("Browser returned malformed envelope: {e}")),
        other => Ok(other),
    }
}

/// Turn the transport envelope (`{"ok":true,"data":…}` / `{"ok":false,"error":…}`)
/// into the page's value, or the page's error.
///
/// `decode_envelope` stops at the envelope on purpose — it only unwraps the
/// double encoding. Callers that want the *page's* value must come through
/// here; reading `data`/`ok` fields off a value that was never unwrapped
/// yields `null`/`false` with no error, which is how bench-find ended up
/// reporting `NO_CANDIDATES` on a fully rendered page.
pub fn unwrap_envelope(envelope: serde_json::Value) -> Result<serde_json::Value, String> {
    if envelope
        .get("ok")
        .and_then(|v| v.as_bool())
        .unwrap_or(false)
    {
        Ok(envelope
            .get("data")
            .cloned()
            .unwrap_or(serde_json::Value::Null))
    } else {
        let message = envelope
            .get("error")
            .and_then(|v| v.as_str())
            .unwrap_or("Unknown browser error")
            .to_string();
        Err(message)
    }
}

/// Evaluate JS and return the page's value (envelope already unwrapped).
///
/// The default entry point for anything that wants the value rather than the
/// transport shape.
pub async fn eval_value(
    webview: &tauri::Webview,
    expression: &str,
    timeout: std::time::Duration,
) -> Result<serde_json::Value, String> {
    let envelope = eval_in_webview(webview, expression, timeout).await?;
    unwrap_envelope(envelope)
}

/// Evaluate JS in a webview and await the result.
///
/// The callback fires on the webview's own thread, so the value is handed to
/// the async caller over a oneshot channel. A webview that never calls back
/// (page still loading, renderer wedged) would park the caller forever —
/// `timeout` bounds that.
pub async fn eval_in_webview(
    webview: &tauri::Webview,
    expression: &str,
    timeout: std::time::Duration,
) -> Result<serde_json::Value, String> {
    let (tx, rx) = tokio::sync::oneshot::channel::<String>();
    // `eval_with_callback` takes an `Fn` (not `FnOnce`) — it may fire more
    // than once. Wrap the sender so only the first delivery sends.
    let tx = std::sync::Mutex::new(Some(tx));

    webview
        .eval_with_callback(wrap_eval_script(expression), move |raw| {
            if let Ok(mut guard) = tx.lock() {
                if let Some(sender) = guard.take() {
                    let _ = sender.send(raw);
                }
            }
        })
        .map_err(|e| format!("Failed to evaluate script: {e}"))?;

    let raw = tokio::time::timeout(timeout, rx)
        .await
        .map_err(|_| "Browser evaluation timed out".to_string())?
        .map_err(|_| "Browser evaluation channel closed unexpectedly".to_string())?;

    decode_envelope(&raw)
}

// ──────────────────────────────────────────────────────────
// Lifecycle
// ──────────────────────────────────────────────────────────

/// Mute or unmute a browser webview at the engine level.
///
/// Engine-level (not a DOM script) on purpose: a page can unmute its own
/// `<video>`, a cross-origin iframe's player is unreachable from the main
/// frame, and WebAudio bypasses `muted` entirely. Each platform has one native
/// switch that covers all three:
///
/// - Linux: WebKitGTK `set_is_muted` (public API).
/// - Windows: WebView2 `ICoreWebView2_8::SetIsMuted` (public, SDK 1.0.1343+).
/// - macOS: WKWebView `_setPageMuted:` (private WebKit SPI, long-standing;
///   guarded by `respondsToSelector` so a future WebKit that drops it leaves
///   audio on instead of throwing).
///
/// The call is dispatched to the webview thread (fire-and-forget), so failures
/// inside the platform closure are logged, not returned.
fn apply_webview_mute(webview: &tauri::Webview, muted: bool) -> Result<(), String> {
    webview
        .with_webview(move |platform| {
            #[cfg(target_os = "linux")]
            {
                use webkit2gtk::WebViewExt;
                let wv: webkit2gtk::WebView = platform.inner();
                wv.set_is_muted(muted);
            }
            #[cfg(windows)]
            {
                use webview2_com::Microsoft::Web::WebView2::Win32::ICoreWebView2_8;
                use windows_core::Interface;
                let controller = platform.controller();
                let result = (|| -> windows_core::Result<()> {
                    let core = unsafe { controller.CoreWebView2() }?;
                    let core8: ICoreWebView2_8 = core.cast()?;
                    unsafe { core8.SetIsMuted(muted) }
                })();
                if let Err(e) = result {
                    ulog_warn!("[browser] WebView2 SetIsMuted failed: {}", e);
                }
            }
            #[cfg(target_os = "macos")]
            {
                use objc2::runtime::{AnyObject, Bool};
                use objc2::{msg_send, sel};
                let raw = platform.inner() as *mut AnyObject;
                if raw.is_null() {
                    ulog_warn!("[browser] mute skipped: null WKWebView");
                    return;
                }
                let responds: Bool = unsafe {
                    msg_send![&*raw, respondsToSelector: sel!(_setPageMuted:)]
                };
                if !responds.as_bool() {
                    ulog_warn!("[browser] WKWebView lacks _setPageMuted:; mute not applied");
                    return;
                }
                // `_WKMediaMutedState` is an NS_OPTIONS bitmask:
                // 0 = none, 1 << 0 = audio muted.
                let state: usize = usize::from(muted);
                let _: () = unsafe { msg_send![&*raw, _setPageMuted: state] };
            }
            #[cfg(not(any(target_os = "linux", windows, target_os = "macos")))]
            {
                let _ = (platform, muted);
            }
        })
        .map_err(|e| format!("Failed to dispatch mute: {e}"))
}

/// Close a browser webview and release its child process.
///
/// MUST go through this, not bare `webview.close()`: on Linux `close()` only
/// drops the GTK window's reference. A pending `webkit_web_view_run_javascript`
/// (e.g. the page's main thread wedged in a busy loop, so the eval timed out
/// on our side) keeps a GTask holding a reference to the WebKitWebView, so the
/// widget never finalizes and its WebKitWebProcess — plus any process-swapped
/// predecessor — stays alive after the tab is gone: hundreds of MB pinned and
/// still burning CPU (seen in prod: two WebProcesses alive 2.5h after close,
/// 230MB+, one spinning on WebAudio threads).
///
/// `terminate_web_process()` kills the child outright, which completes every
/// pending JS callback with an error and lets the WebView finalize. Safe
/// because the tab is being destroyed anyway. Tauri dispatches both
/// `with_webview` and `close` as user messages on the same event loop, so
/// terminate runs strictly before close.
fn close_webview_now(webview: &tauri::Webview) {
    #[cfg(target_os = "linux")]
    {
        use webkit2gtk::WebViewExt;
        let _ = webview.with_webview(|platform| {
            let wv: webkit2gtk::WebView = platform.inner();
            wv.terminate_web_process();
        });
    }
    let _ = webview.close();
}

/// How often the collector reaper wakes up.
///
/// The idle limit is ten minutes; a one-minute tick keeps the worst-case
/// overrun at 11 minutes while costing one `Vec` scan per minute over a map
/// that holds a handful of entries.
const COLLECTOR_REAP_INTERVAL_SECS: u64 = 60;

/// Close collectors that nobody has used for [`COLLECTOR_IDLE_LIMIT_MS`].
///
/// Why this is a loop and not a per-tab timer: the webview's lifetime is
/// driven by the agent's request cadence, which is irregular and not visible
/// to Rust between requests. A timer per tab would have to be reset on every
/// request; one scan over the registry asks the same question without any
/// per-tab state to keep in sync.
pub async fn monitor_collectors(
    app: AppHandle,
    state: Arc<BrowserManager>,
    done: Arc<std::sync::atomic::AtomicBool>,
) {
    use std::sync::atomic::Ordering as AtomicOrdering;
    loop {
        tokio::time::sleep(std::time::Duration::from_secs(
            COLLECTOR_REAP_INTERVAL_SECS,
        ))
        .await;
        if done.load(AtomicOrdering::Relaxed) {
            return;
        }
        for (browser_tab_id, session_id) in state.stale_collectors(now_ms()).await {
            if state.close_tab(&app, &browser_tab_id).await.is_some() {
                ulog_info!(
                    "[browser] reclaimed idle collector {} for session {}",
                    browser_tab_id,
                    session_id
                );
            }
        }
    }
}

/// Close all browser webviews (app exit cleanup).
pub async fn close_all_browsers(state: &Arc<BrowserManager>, app: &AppHandle) {
    let mut sessions = state.sessions.lock().await;
    let count = sessions.len();
    for (_tab_id, session) in sessions.drain() {
        if let Some(webview) = app.get_webview(&session.webview_label) {
            close_webview_now(&webview);
        }
    }
    if count > 0 {
        ulog_info!("[browser] Closed {} browser(s) on shutdown", count);
    }
}

/// Delete a workspace's browser profile — i.e. its saved logins.
///
/// **Why this cannot be "just remove the directory"**: see `browser_profile.rs`.
/// On macOS the profile *is* a named `WKWebsiteDataStore`; `data_directory` is
/// never even created there (the `ensure_data_directory` call is cfg'd out).
/// Deleting that path removed nothing, reported `NotFound` as success, and left
/// every cookie in place — so re-creating a workspace at the same path silently
/// inherited the previous workspace's logins. Windows / Linux do use the
/// directory, and get the old behaviour.
///
/// The caller must not have to know which tabs hold this profile: closing them
/// is part of deleting it, because both WebKit and WebView2 refuse to release
/// storage that a live webview is still using.
pub async fn delete_workspace_profile(
    app: &AppHandle,
    state: &Arc<BrowserManager>,
    workspace: &str,
) -> Result<(), String> {
    let profile = browser_profile::profile_for_workspace(workspace)?;
    state.close_browsers_for_profile(app, &profile.key).await;

    #[cfg(target_os = "macos")]
    let outcome = delete_macos_profile_store(app, &profile).await;
    #[cfg(not(target_os = "macos"))]
    let outcome = match std::fs::remove_dir_all(&profile.data_directory) {
        Ok(()) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!(
            "failed to delete browser profile {}: {e}",
            profile.data_directory.display()
        )),
    };

    match outcome {
        Ok(()) => {
            ulog_info!(
                "[browser] Deleted profile {} (the saved logins of {})",
                profile.key,
                workspace
            );
            Ok(())
        }
        Err(e) => Err(format!(
            "failed to delete the saved logins of {workspace} (profile {}): {e}",
            profile.key
        )),
    }
}

#[cfg(target_os = "macos")]
async fn delete_macos_profile_store(
    app: &AppHandle,
    profile: &browser_profile::WorkspaceProfile,
) -> Result<(), String> {
    // Ask first: `removeDataStoreForIdentifier` also errors for an identifier
    // that was never created, and "there was nothing to delete" is a *success*
    // for a workspace the user never logged into. Without this probe, deleting
    // a fresh workspace would be reported as a failure.
    if !macos_profile_store_exists(app, profile.data_store_identifier).await? {
        return Ok(());
    }

    // The webviews were asked to close a moment ago; WKWebView's own release
    // can still be sitting in an autorelease pool. Retry a few times rather
    // than surfacing a spurious "could not delete" — but stop and report if it
    // really is still in use.
    const ATTEMPTS: u32 = 5;
    let mut last_error = String::new();
    for attempt in 0..ATTEMPTS {
        if attempt > 0 {
            tokio::time::sleep(std::time::Duration::from_millis(200)).await;
        }
        match macos_remove_profile_store(app, profile.data_store_identifier).await {
            Ok(()) => return Ok(()),
            Err(e) => last_error = e,
        }
    }
    Err(format!(
        "failed to delete browser profile store {}: {last_error}",
        profile.key
    ))
}

#[cfg(target_os = "macos")]
async fn macos_profile_store_exists(app: &AppHandle, identifier: [u8; 16]) -> Result<bool, String> {
    let (tx, rx) = tokio::sync::oneshot::channel::<Result<Vec<[u8; 16]>, String>>();
    // Send-once: the callback and the error path both want the sender.
    let tx = std::sync::Arc::new(std::sync::Mutex::new(Some(tx)));
    let tx_for_cb = tx.clone();
    app.run_on_main_thread(move || {
        use wry::WebViewExtDarwin;
        // `fetch_data_store_identifiers` needs the main thread and a running
        // event loop — both hold here, we were dispatched onto it.
        let cb = move |ids: Vec<[u8; 16]>| {
            if let Some(tx) = tx_for_cb.lock().ok().and_then(|mut guard| guard.take()) {
                let _ = tx.send(Ok(ids));
            }
        };
        if wry::WebView::fetch_data_store_identifiers(cb).is_err() {
            if let Some(tx) = tx.lock().ok().and_then(|mut guard| guard.take()) {
                let _ = tx.send(Err("cannot query WebKit data stores".to_string()));
            }
        }
    })
    .map_err(|e| format!("cannot query WebKit data stores: {e}"))?;

    match tokio::time::timeout(std::time::Duration::from_secs(5), rx).await {
        Ok(Ok(ids)) => Ok(ids.iter().any(|id| *id == identifier)),
        Ok(Err(e)) => Err(e),
        Err(_) => Err("WebKit data store query timed out".to_string()),
    }
}

#[cfg(target_os = "macos")]
async fn macos_remove_profile_store(app: &AppHandle, identifier: [u8; 16]) -> Result<(), String> {
    let (tx, rx) = tokio::sync::oneshot::channel::<Result<(), String>>();
    let tx = std::sync::Arc::new(std::sync::Mutex::new(Some(tx)));
    let tx_for_cb = tx.clone();
    app.run_on_main_thread(move || {
        use wry::WebViewExtDarwin;
        let cb = move |result: wry::Result<()>| {
            if let Some(tx) = tx_for_cb.lock().ok().and_then(|mut guard| guard.take()) {
                let _ = tx.send(result.map_err(|e| e.to_string()));
            }
        };
        wry::WebView::remove_data_store(&identifier, cb);
    })
    .map_err(|e| format!("cannot schedule profile deletion: {e}"))?;

    match tokio::time::timeout(std::time::Duration::from_secs(5), rx).await {
        Ok(Ok(result)) => result,
        Ok(Err(e)) => Err(e),
        Err(_) => Err("profile deletion timed out".to_string()),
    }
}

#[cfg(test)]
mod tests {
    use super::collector_is_stale;
    use super::cookie_domain_matches_host;
    use super::decode_envelope;
    use super::device_px;
    use super::is_degenerate_bounds;
    use super::parse_agent_url;
    use super::unwrap_envelope;
    use super::watched;
    #[cfg(target_os = "windows")]
    use super::wide_null_terminated;

    /// Windows 上内置浏览器 webview 必须保留 WebView2 默认 UA：只覆盖 UA
    /// 字符串会让 UA=Chrome/147 与 UA-CH 的 Edge/159 自相矛盾，阿里滑块
    /// （Qwen 登录）据此判环境异常、验证永远失败。别把它改回常量覆盖。
    #[cfg(target_os = "windows")]
    #[test]
    fn browser_webview_keeps_runtime_user_agent_on_windows() {
        assert_eq!(super::webview_user_agent(), None);
    }

    #[cfg(not(target_os = "windows"))]
    #[test]
    fn browser_webview_overrides_user_agent_off_windows() {
        assert_eq!(
            super::webview_user_agent(),
            Some(super::BROWSER_USER_AGENT)
        );
    }

    /// This file's own source, with line endings normalized to LF.
    ///
    /// The tests below assert on production code by reading this file back.
    /// git's `core.autocrlf` materializes the file with CRLF on a Windows
    /// checkout while the repository blob is LF, so a marker written with
    /// `\n` matches nothing there — every one of these tests used to fail on
    /// Windows and pass on CI. Normalizing first makes the marker mean the
    /// same thing on every platform.
    fn normalized_source() -> String {
        include_str!("browser.rs").replace("\r\n", "\n")
    }

    /// This file's own source, up to (not including) the test module.
    ///
    /// The test module's own source contains the literals these tests count,
    /// so the scan has to stop before the tests — hence the split.
    fn production_source() -> String {
        normalized_source()
            .split_once("#[cfg(test)]\nmod tests {")
            .map(|(prod, _)| prod.to_string())
            .expect("test module marker moved; update this split")
    }

    /// Cookie 域匹配 —— 登录态判据的地基。
    ///
    /// 抖音的 `sessionid` 存在 `.douyin.com` 上（域 cookie），而查的是
    /// `creator.douyin.com`：不做后缀匹配就永远读不到那个 cookie，登录态
    /// 判定就永远不成立。反过来，同一个工作区里所有平台共用一套浏览器
    /// profile，别人家的 `sessionid` 也不该被当成抖音已登录。
    #[test]
    fn cookie_domain_matching() {
        // 域 cookie（带前导点）适用于子域。
        assert!(cookie_domain_matches_host(
            Some(".douyin.com"),
            "creator.douyin.com"
        ));
        // 主机 cookie 只适用于自己。
        assert!(cookie_domain_matches_host(
            Some("creator.douyin.com"),
            "creator.douyin.com"
        ));
        assert!(!cookie_domain_matches_host(
            Some("creator.douyin.com"),
            "www.douyin.com"
        ));
        // 别人的域 cookie 不算数。
        assert!(!cookie_domain_matches_host(
            Some(".example.com"),
            "creator.douyin.com"
        ));
        // 后缀不能裸比：`notdouyin.com` 不是 `douyin.com`。
        assert!(!cookie_domain_matches_host(
            Some("douyin.com"),
            "notdouyin.com"
        ));
        // 大小写不敏感。
        assert!(cookie_domain_matches_host(
            Some(".DouYin.com"),
            "creator.douyin.com"
        ));
        // 没有域的 cookie 归属不明 —— 不算命中（宁可漏判不可误判）。
        assert!(!cookie_domain_matches_host(None, "creator.douyin.com"));
        assert!(!cookie_domain_matches_host(Some(""), "creator.douyin.com"));
        assert!(!cookie_domain_matches_host(Some("."), "creator.douyin.com"));
    }

    // Issue #290: the renderer can hand us a 0-width container reading while
    // the split panel's width transition is mid-flight. These must be rejected
    // so the OS webview is never collapsed / mis-positioned over the chat.
    #[test]
    fn degenerate_bounds_are_rejected() {
        assert!(is_degenerate_bounds(0.0, 662.0)); // the exact bug read
        assert!(is_degenerate_bounds(640.0, 0.0));
        assert!(is_degenerate_bounds(0.0, 0.0));
        assert!(is_degenerate_bounds(-1.0, 600.0));
        assert!(is_degenerate_bounds(600.0, -1.0));
        assert!(is_degenerate_bounds(f64::NAN, 600.0));
    }

    #[test]
    fn real_bounds_are_accepted() {
        assert!(!is_degenerate_bounds(694.0, 662.0));
        assert!(!is_degenerate_bounds(1.0, 1.0));
    }

    // ── Multi-tab model ──
    //
    // One Chat tab owns up to MAX_BROWSER_TABS browser tabs. The agent never
    // sees their ids: it addresses them by index (creation order) and always
    // lands on the owner's *selected* tab — "the browser" is the tab the user
    // is looking at.

    fn test_session(
        owner: &str,
        session_id: &str,
        created_at: u64,
        selected: bool,
    ) -> super::BrowserSession {
        super::BrowserSession {
            webview_label: format!("browser-{created_at}"),
            owner_tab_id: owner.to_string(),
            session_id: Some(session_id.to_string()),
            profile_key: None,
            created_at,
            selected,
            panel_visible: true,
            headless: false,
            board_visible: false,
            host_label: super::MAIN_WINDOW_LABEL.to_string(),
            workspace: None,
            last_x: 0.0,
            last_y: 0.0,
            last_width: 100.0,
            last_height: 100.0,
            muted: false,
        }
    }

    /// A hidden collector: same shape as a panel tab, minus the panel.
    fn collector_session(
        session_id: &str,
        created_at: u64,
    ) -> super::BrowserSession {
        let mut session = test_session(
            &super::collector_owner_id(session_id),
            session_id,
            created_at,
            true,
        );
        session.headless = true;
        session.panel_visible = false;
        // Collectors are created muted (see create_browser_webview).
        session.muted = true;
        session
    }

    /// Mute is idempotent per tab: the first flip returns the label so the
    /// command applies it natively, a repeat returns `None` (no native call),
    /// and an unknown tab is an error rather than a silent no-op.
    #[tokio::test]
    async fn set_muted_flips_once_and_rejects_unknown_tabs() {
        let manager = manager_with(vec![test_session("chat-1", "s1", 10, true)]).await;
        assert!(manager.set_muted("bt-99", true).await.is_err());
        assert_eq!(
            manager.set_muted("bt-1", true).await.unwrap().as_deref(),
            Some("browser-10")
        );
        assert_eq!(manager.set_muted("bt-1", true).await.unwrap(), None);
        {
            let sessions = manager.sessions.lock().await;
            assert!(sessions.get("bt-1").unwrap().is_muted());
        }
        assert_eq!(
            manager.set_muted("bt-1", false).await.unwrap().as_deref(),
            Some("browser-10")
        );
        assert!(!manager.sessions.lock().await.get("bt-1").unwrap().is_muted());
    }

    /// Collectors and panel tabs must never be confused for one another.
    ///
    /// Both directions are load-bearing: a collector counted against the
    /// panel's 3-tab budget would make the user's browser refuse to open a
    /// second tab; a panel tab counted against the collector's cap of 1 would
    /// have the reaper close the browser the user is looking at.
    #[tokio::test]
    async fn collectors_have_their_own_capacity_and_are_never_reaped_while_used() {
        let manager = manager_with(vec![
            collector_session("s1", 10),
            test_session("chat-1", "s2", 20, true),
        ])
        .await;

        // Collector owner: one slot, already taken.
        let collector_owner = super::collector_owner_id("s1");
        assert_eq!(manager.tabs_of_owner(&collector_owner).await.len(), 1);
        assert!(!manager.has_tab_capacity(&collector_owner).await);

        // A collector does not eat the panel's budget.
        assert!(manager.has_tab_capacity("chat-1").await);

        // Freshly touched: not stale even at a wildly late `now`.
        manager.touch("bt-1", 1_000);
        let stale = manager.stale_collectors(1_000 + super::COLLECTOR_IDLE_LIMIT_MS).await;
        assert!(stale.is_empty(), "a used collector must survive the sweep");

        // Panel tabs are never stale, however long they have been open.
        manager.touch("bt-2", 0);
        let stale = manager.stale_collectors(10 * super::COLLECTOR_IDLE_LIMIT_MS).await;
        assert_eq!(stale.len(), 1);
        assert_eq!(stale[0].0, "bt-1", "only the collector is reaped");

        // A collector with no stamp at all is unjudgeable — keep it.
        let unstamped = manager_with(vec![collector_session("s9", 10)]).await;
        assert!(unstamped.stale_collectors(u64::MAX).await.is_empty());
    }

    /// A session that lives in a workspace browser profile.
    fn session_in_profile(
        owner: &str,
        session_id: &str,
        created_at: u64,
        profile_key: &str,
    ) -> super::BrowserSession {
        let mut session = test_session(owner, session_id, created_at, true);
        session.profile_key = Some(profile_key.to_string());
        session
    }

    async fn manager_with(
        tabs: Vec<super::BrowserSession>,
    ) -> std::sync::Arc<super::BrowserManager> {
        let manager = super::BrowserManager::new();
        {
            let mut sessions = manager.sessions.lock().await;
            for (index, session) in tabs.into_iter().enumerate() {
                sessions.insert(format!("bt-{}", index + 1), session);
            }
        }
        manager
    }

    #[tokio::test]
    async fn tabs_are_grouped_by_owner_and_listed_in_creation_order() {
        let manager = manager_with(vec![
            test_session("chat-2", "s2", 30, true),
            test_session("chat-1", "s1", 20, true),
            test_session("chat-1", "s1", 10, false),
        ])
        .await;

        let tabs = manager.tabs_of_owner("chat-1").await;
        assert_eq!(tabs.len(), 2);
        // Creation order IS the agent-facing index space — the tab strip
        // shows them in exactly this order.
        assert_eq!(tabs[0].1.created_at, 10);
        assert_eq!(tabs[1].1.created_at, 20);

        // Another owner's tabs never leak into the list.
        assert_eq!(manager.tabs_of_owner("chat-2").await.len(), 1);
    }

    #[tokio::test]
    async fn the_selected_tab_is_the_one_the_agent_drives() {
        let manager = manager_with(vec![
            test_session("chat-1", "s1", 10, false),
            test_session("chat-1", "s1", 20, true),
            test_session("chat-1", "s1", 30, false),
        ])
        .await;

        let (tab_id, _) = manager.selected_tab_of_owner("chat-1").await.unwrap();
        assert_eq!(tab_id, "bt-2");

        // The agent's session lookup lands on the same tab.
        let (_, label) = manager.session_for_session_id("s1").await.unwrap();
        assert_eq!(label, "browser-20");
    }

    #[tokio::test]
    async fn tab_capacity_is_capped_at_three_per_owner() {
        let manager = manager_with(vec![
            test_session("chat-1", "s1", 10, true),
            test_session("chat-1", "s1", 20, false),
            test_session("chat-1", "s1", 30, false),
            // A different owner's tab does NOT consume chat-1's capacity.
            test_session("chat-2", "s2", 40, true),
        ])
        .await;

        assert_eq!(super::MAX_BROWSER_TABS, 3);
        assert!(!manager.has_tab_capacity("chat-1").await);
        assert!(manager.has_tab_capacity("chat-2").await);
    }

    #[tokio::test]
    async fn any_owner_falls_back_to_the_most_recently_used_panel() {
        let manager = manager_with(vec![
            test_session("chat-1", "s1", 10, true),
            test_session("chat-2", "s2", 40, true),
        ])
        .await;

        assert_eq!(manager.any_owner().await.as_deref(), Some("chat-2"));
    }

    #[cfg(target_os = "windows")]
    #[test]
    fn windows_external_open_preserves_oauth_query_parameters() {
        let url = "https://accounts.google.com/o/oauth2/v2/auth?client_id=437924003108-example.apps.googleusercontent.com&response_type=code&scope=openid%20email&redirect_uri=https%3A%2F%2Fspace.hamuna.io%2Fapi%2Fauth%2Fgoogle%2Fcallback&state=abc";
        let encoded = wide_null_terminated(url);
        assert_eq!(encoded.last().copied(), Some(0));
        assert_eq!(
            String::from_utf16(&encoded[..encoded.len() - 1]).unwrap(),
            url
        );
    }

    #[test]
    fn agent_navigation_rejects_non_http_schemes() {
        assert!(parse_agent_url("javascript:alert(1)").is_err());
        assert!(parse_agent_url("data:text/html,<h1>x</h1>").is_err());
        assert!(parse_agent_url("file:///etc/passwd").is_err());
    }

    #[test]
    fn agent_navigation_rejects_private_and_loopback_hosts() {
        // The agent must not be able to point the embedded browser at this
        // app's own admin endpoints, cloud metadata, or the user's LAN.
        for url in [
            "http://127.0.0.1:7788/api/admin/config",
            "http://localhost:7788/",
            "http://169.254.169.254/latest/meta-data/",
            "http://10.0.0.5/admin",
            "http://192.168.1.1/",
            "http://172.16.0.1/",
            "http://[::1]:7788/",
            "http://[::ffff:127.0.0.1]/",
        ] {
            assert!(
                parse_agent_url(url).is_err(),
                "expected private host to be rejected: {url}"
            );
        }
    }

    #[test]
    fn agent_navigation_accepts_public_urls() {
        assert!(parse_agent_url("https://example.com").is_ok());
        assert!(parse_agent_url("http://example.com/path?q=1").is_ok());
        // 172.32.x is outside the RFC1918 172.16/12 block.
        assert!(parse_agent_url("http://172.32.0.1/").is_ok());
    }

    #[test]
    fn css_pixels_are_scaled_to_device_pixels() {
        // The renderer hands us CSS px; GDK wants device px.
        assert_eq!(device_px(640.0, 1.0), 640);
        assert_eq!(device_px(640.0, 2.0), 1280);
        assert_eq!(device_px(640.0, 1.5), 960);
        // Fractional device pixels round to the nearest one, never truncate.
        assert_eq!(device_px(101.0, 1.5), 152); // 151.5
        assert_eq!(device_px(0.0, 2.0), 0);
        assert_eq!(device_px(-50.0, 1.0), -50);
    }

    /// An idle collector gets closed; a working one does not.
    ///
    /// Two failure modes this pins down, both silent:
    /// - too eager: a long agent turn (search, think, read page 2) would have
    ///   the webview yanked mid-read, and the second read comes back on
    ///   `about:blank` — looking like a site that returned nothing.
    /// - too lax: an abandoned hidden webview holds a WebKit/WebView2 process
    ///   and the workspace data store forever, in an app the user never closes.
    ///
    /// The boundary is `> limit`, not `>=`: a tab touched exactly `limit` ms
    /// ago is still in its window.
    #[test]
    fn idle_collectors_are_reaped_but_active_ones_are_not() {
        const LIMIT: u64 = 10 * 60 * 1000;
        assert!(!collector_is_stale(0, LIMIT, LIMIT), "exactly at limit: keep");
        assert!(!collector_is_stale(0, LIMIT - 1, LIMIT), "inside window: keep");
        assert!(collector_is_stale(0, LIMIT + 1, LIMIT), "past window: reap");
        // A stamp in the future (clock moved backwards) must never reap.
        assert!(!collector_is_stale(LIMIT * 2, 0, LIMIT));
    }

    /// 发布闸门问的是「有人看得见吗」，不是「这是不是采集器」。
    ///
    /// 四种组合都必须对，否则失败方向都是**静默**的：
    /// - 放得太宽（板子收起还放行）→ 没人看的时候发出去，没人能核对。
    /// - 放得太窄（采集器被接管到板上也拒）→ 没有 Chat 标签页的会话永远发不了，
    ///   而采集器板是它唯一能有的表面。
    #[test]
    fn publish_gate_asks_whether_a_human_is_watching_not_whether_it_is_a_collector() {
        let panel = test_session("chat-1", "s1", 10, true);
        // Chat 分屏在前台，窗口好好摆着 —— 看得见。
        assert!(watched(&panel, true, false));
        // 分屏关着 / 窗口最小化 / 窗口不在 —— 都看不见。
        let mut collapsed_panel = panel.clone();
        collapsed_panel.panel_visible = false;
        assert!(!watched(&collapsed_panel, true, false));
        assert!(!watched(&panel, true, true), "最小化的窗口什么也看不见");
        assert!(!watched(&panel, false, false));

        // 采集器被接管到板上，板子窗口正开着 —— 和分屏一样算「有人看着」。
        let mut collector_on_board = collector_session("s2", 20);
        collector_on_board.board_visible = true;
        assert!(watched(&collector_on_board, true, false));

        // 板子被收起：`board_visible` 还是 true（页面还停在里面），窗口没了。
        // 只看标志位就会继续放行一个谁也没在看的页面 —— 这是这条闸门最贵的漏。
        assert!(
            !watched(&collector_on_board, false, false),
            "板子收起后 board_visible 仍为 true，必须靠窗口状态否掉"
        );
        assert!(!watched(&collector_on_board, true, true));

        // 还藏在后台的采集器：两个标志都假。
        assert!(!watched(&collector_session("s3", 30), true, false));

        // 没被选中的标签页永远不算——「这个 session 的浏览器」是用户正看的那一页。
        let background = test_session("chat-1", "s4", 40, false);
        assert!(!watched(&background, true, false));
    }

    /// Regression guard for "every `hamuna browser` command fails with
    /// `Unknown browser error`".
    ///
    /// The scripts return `JSON.stringify(envelope)`, so the transport hands
    /// back a JSON string that *contains* the envelope. Decoding only one
    /// layer yields `Value::String`, every `.get("ok")` misses, and the
    /// caller falls through to the generic error text — with no diagnostic
    /// pointing at the real cause.
    #[test]
    fn eval_envelope_is_unwrapped_from_the_transport_string() {
        // Both real transport shapes.
        let stringified = r#""{\"ok\":true,\"data\":{\"title\":\"hi\"}}""#;
        let envelope = decode_envelope(stringified).expect("stringified envelope");
        assert_eq!(envelope.get("ok").and_then(|v| v.as_bool()), Some(true));
        assert_eq!(
            envelope.get("data").and_then(|v| v.get("title")),
            Some(&serde_json::Value::String("hi".into()))
        );

        let plain = r#"{"ok":false,"error":"no such element"}"#;
        let envelope = decode_envelope(plain).expect("plain envelope");
        assert_eq!(
            envelope.get("error").and_then(|v| v.as_str()),
            Some("no such element")
        );

        // A truncated / non-JSON payload must stay an error, not a silent null.
        assert!(decode_envelope("not json").is_err());
        assert!(decode_envelope(r#""{broken"#).is_err());
    }

    /// Regression guard for "bench-find 一直拿不到账号数据".
    ///
    /// `eval_in_webview` stops at the transport envelope on purpose. Its
    /// callers must come through `unwrap_envelope`; forwarding the envelope
    /// made `data.result` an object where the CLI expects the page's array,
    /// so `usersFromEval` (which needs an array) returned `[]` and a fully
    /// rendered Douyin search page was reported as 「没有解析到达人」.
    #[test]
    fn eval_envelope_is_unwrapped_into_the_page_value() {
        let cards = serde_json::json!([{ "id": "7710464778167392890" }]);
        let envelope = serde_json::json!({ "ok": true, "data": cards });
        assert_eq!(unwrap_envelope(envelope).unwrap(), cards);

        // `undefined` from the page arrives as `null`, and that is a real
        // value, not a failure.
        assert_eq!(
            unwrap_envelope(serde_json::json!({ "ok": true })).unwrap(),
            serde_json::Value::Null
        );

        // A throw inside the page must read as an error, not as a successful
        // read of an object.
        assert_eq!(
            unwrap_envelope(serde_json::json!({ "ok": false, "error": "no such element" }))
                .unwrap_err(),
            "no such element"
        );
    }

    /// Regression guard for "the whole UI goes unclickable once the browser
    /// panel is open".
    ///
    /// The browser host is a `GtkFixed` used as a `GtkOverlay` overlay child.
    /// Overlay children are FILL-aligned by default, so that fixed is
    /// allocated the entire window — and GTK3 dispatches pointer events by
    /// "which GdkWindow owns the event", never by coordinates
    /// (`gtk_main_do_event` → `gtk_get_event_widget` →
    /// `gdk_window_get_user_data`). The full-window fixed therefore sat above
    /// the app webview's window and ate every press: the app looked alive but
    /// nothing outside the page responded.
    ///
    /// `set_overlay_pass_through` is the fix — GDK then hit-tests *through*
    /// that window while the browser webview's own window stays clickable.
    /// Both host-creation paths must call it, so this guards the call count
    /// against the `add_overlay` count.
    #[test]
    fn browser_host_fixed_passes_pointer_events_through() {
        // Scan production code only — this test's own source contains the
        // literal it counts.
        let source = production_source();
        let adds = source.matches("overlay.add_overlay(&fixed)").count();
        let passthrough = source
            .matches("set_overlay_pass_through(&fixed, true)")
            .count();
        assert_eq!(
            adds, 2,
            "expected exactly two host-creation paths (first use + repair)"
        );
        assert_eq!(
            adds, passthrough,
            "every overlay child fixed must be pass-through, otherwise it \
             swallows every pointer event aimed at the app webview and the \
             entire UI outside the browser page goes dead"
        );
    }

    /// Regression guard for "the browser page is squeezed into a narrow strip
    /// after the panel finishes expanding".
    ///
    /// `gtk_widget_set_size_request` silently skips `gtk_widget_queue_resize`
    /// for a hidden widget, so `resize_needed` stays false, the size-request
    /// cache keeps the creation-time width, and `gtk_fixed_size_allocate`
    /// allocates the widget at that stale width until the process exits. The
    /// browser webview *is* resized while hidden — React hides it for the
    /// blank page and the width reconciler keeps calling `cmd_browser_resize`
    /// — so every webview resize must go through `apply_size_request`, which
    /// pairs `queue_resize` with `set_size_request`.
    #[test]
    fn linux_webview_resize_invalidates_the_gtk_size_request_cache() {
        let source = normalized_source();
        let (_, after_mod) = source
            .split_once("mod linux_layout {")
            .expect("linux_layout module moved; update this split");
        // rustfmt keeps the module's closing brace at column 0; everything
        // nested inside is indented, so this is the module body.
        let (module, _) = after_mod
            .split_once("\n}\n")
            .expect("linux_layout module no longer ends at column 0");

        assert!(
            module.contains("widget.queue_resize();"),
            "apply_size_request must invalidate the cached size request, \
             otherwise a webview resized while hidden keeps its old width"
        );
        // Two webview call sites (place + reposition) plus the definition.
        assert_eq!(
            module.matches("apply_size_request(&widget,").count(),
            2,
            "place() and reposition() must both size the webview through \
             apply_size_request(); a bare set_size_request() is a silent no-op \
             for a hidden widget and leaves the stale width cached forever"
        );
        // The only other `widget.set_size_request` allowed is the one inside
        // apply_size_request itself.
        assert_eq!(
            module.matches("widget.set_size_request(").count(),
            1,
            "webview sizing must go through apply_size_request() so the GTK \
             size request cache is invalidated"
        );
    }

    /// Body of every `#[cfg(target_os = "linux")] { … }` block in this file.
    ///
    /// Brace matching is done by indentation instead of counting braces:
    /// rustfmt puts the closing brace of a block at the same column as the
    /// `#[cfg]` attribute, and string literals in this file (`{e}` inside
    /// `format!`) would otherwise unbalance a naive counter.
    fn linux_cfg_blocks(source: &str) -> Vec<String> {
        let mut blocks = Vec::new();
        let mut lines = source.lines();
        while let Some(line) = lines.next() {
            if !line
                .trim_start()
                .starts_with("#[cfg(target_os = \"linux\")]")
            {
                continue;
            }
            let indent = line.len() - line.trim_start().len();
            let mut body = String::new();
            for inner in lines.by_ref() {
                let inner_indent = inner.len() - inner.trim_start().len();
                if inner.trim_start().starts_with('}') && inner_indent == indent {
                    break;
                }
                body.push_str(inner);
                body.push('\n');
            }
            blocks.push(body);
        }
        blocks
    }

    /// Deleting a workspace takes exactly the tabs that hold its profile.
    ///
    /// 这是「删掉工作区 = 删掉登录态」在 macOS 上能成立的前提：WKWebsiteDataStore
    /// 被活着的 webview 占着时 WebKit 拒绝删除它。所以两条边界都得钉住 ——
    /// 关少了删不掉（登录态留下），关多了把别人工作区的浏览器也关了。
    #[tokio::test]
    async fn only_the_tabs_of_the_deleted_profile_are_taken() {
        let manager = manager_with(vec![
            session_in_profile("chat-1", "s1", 10, "profile-a"),
            session_in_profile("chat-1", "s1", 20, "profile-b"),
            // 没有 profile 的标签（不带工作区创建的浏览器）不该被牵连。
            test_session("chat-2", "s2", 30, true),
        ])
        .await;

        let taken = manager.take_profile_sessions("profile-a").await;

        assert_eq!(
            taken.iter().map(|(id, _)| id.as_str()).collect::<Vec<_>>(),
            vec!["bt-1"],
            "只有 profile-a 的标签该被取走"
        );
        let remaining = manager.sessions.lock().await;
        assert!(remaining.contains_key("bt-2"), "profile-b 的标签必须留着");
        assert!(
            remaining.contains_key("bt-3"),
            "没有 profile 的标签必须留着"
        );
    }

    /// The macOS profile must be removed as a **named data store**, not as a
    /// directory.
    ///
    /// macOS 的 profile 是一个具名的 `WKWebsiteDataStore`；`data_directory` 在
    /// macOS 上从来不会被创建（`ensure_data_directory` 被 cfg 掉了）。所以旧代码
    /// 删的那个目录根本不存在 → NotFound → 被当成成功 → cookie 原封不动 → 在
    /// 同一路径重建工作区就继承了上一个工作区的登录态。
    ///
    /// macOS 分支在 Linux CI 上跑不到，所以这里用源码断言把它钉住：少一行，
    /// 测试就红。
    #[test]
    fn the_profile_is_removed_as_a_data_store_on_macos() {
        let production = production_source();
        assert!(
            production.contains("WebView::remove_data_store"),
            "macOS 的 profile 是具名 WKWebsiteDataStore，只能用 remove_data_store 删"
        );

        let cascade = include_str!("workspace_delete.rs");
        assert!(
            cascade.contains("delete_workspace_profile"),
            "级联删除必须走 delete_workspace_profile —— 只有它知道每个平台的存储长什么样"
        );
        assert!(
            !cascade.contains("data_directory"),
            "级联删除不许自己删 profile 目录：macOS 上那个目录根本不存在，删了等于没删"
        );
    }

    /// The `browser net` recorder must keep reading `responseType === 'json'`
    /// bodies.
    ///
    /// Creator consoles (Douyin's data center, and most others) issue their
    /// analytics XHRs as `responseType = 'json'`. On such an XHR, reading
    /// `responseText` throws `InvalidStateError`; the old recorder caught that
    /// and pushed an empty body, which the CLI then reported as
    /// "HTTP 200, 0 bytes = the request was refused — check your login".
    /// So a *successful* request was presented as a login/risk-control
    /// failure, and the agent was told to treat every number as unknown.
    ///
    /// A source assertion is the only kind available here: the recorder is a
    /// JS string injected into the page, and no Rust test can execute it.
    #[test]
    fn net_recorder_reads_json_response_type() {
        let production = production_source();
        assert!(
            production.contains("xhr.responseType === 'json'"),
            "the XHR recorder lost its `json` branch: analytics endpoints set \
             responseType='json', and without this branch their bodies are \
             recorded as empty — which `browser net` reports as a refused \
             request, not as captured data"
        );
    }

    /// A page's `alert()` / `confirm()` / `prompt()` must never reach the
    /// platform.
    ///
    /// wry 0.55 / tauri 2.11 expose no script-dialog hook on ANY platform, so
    /// the default is a native modal owned by the page. A headless collector
    /// is parked at -20000,-20000 inside a hidden window, so nobody can ever
    /// dismiss that modal: the page stays blocked for good and every later
    /// eval dies on `EVAL_TIMEOUT` — which reads like a dead webview. The
    /// guard script is the only place this can be fixed, so its three
    /// overrides are pinned here; losing one silently restores the hang.
    ///
    /// A source assertion is the only kind available: the fix is a JS string
    /// injected into the page, and no Rust test can execute it.
    #[test]
    fn the_dialog_guard_neutralizes_blocking_dialogs() {
        let script: &str = super::BROWSER_DIALOG_GUARD_SCRIPT;
        for stub in [
            "window.alert = function",
            "window.confirm = function",
            "window.prompt = function",
        ] {
            assert!(
                script.contains(stub),
                "the dialog guard lost `{stub}`: the page falls back to the \
                 platform's native script dialog, which wedges a headless \
                 collector permanently and blocks every eval after it"
            );
        }
        // Cancel-style answers are deliberate: `true` / a non-null string
        // would answer YES on the user's behalf (that is how a page deletes an
        // account), and JS gives us no way to ask them mid-call.
        assert!(script.contains("return false;"), "confirm must answer false");
        assert!(script.contains("return null;"), "prompt must answer null");
        // The report is what makes the question visible: it was answered, so
        // nothing is left on screen. Rust records it and the panel shows it.
        assert!(
            script.contains("hamuna-internal://dialog/"),
            "the guard must report the dialog to Rust — otherwise it is \
             answered and forgotten"
        );
    }

    /// Closed shadow roots must be captured at document start.
    ///
    /// 小红书发布页的 <xhs-publish-btn> 把「发布」按钮放进 closed shadow root
    /// （`el.shadowRoot === null`），页面在解析期就 attachShadow。补丁丢了这个
    /// 钩子，`__hamunaRoots()` 就只能看到宿主元素，snapshot / click --text /
    /// publish-wait 全部找不到真正的提交按钮。
    #[test]
    fn the_init_script_records_closed_shadow_roots() {
        let script: &str = super::BROWSER_INIT_SCRIPT;
        assert!(
            script.contains("Element.prototype.attachShadow = function"),
            "the init script lost its attachShadow override: closed shadow roots \
             become invisible to every locator helper"
        );
        assert!(
            script.contains("window.__hamunaClosedShadowRoot"),
            "the closed shadow roots must be exposed on window for INSTALL_HELPERS"
        );
    }

    /// The guard has to be injected into EVERY frame.
    ///
    /// Tauri injects `initialization_script` into the main frame only, so a
    /// cross-origin iframe calling `alert()` would still raise its own modal
    /// and block the same webview. The separate all-frames injection is what
    /// closes that hole; losing it reopens it for exactly the pages that
    /// embed third-party widgets.
    #[test]
    fn the_dialog_guard_is_injected_into_every_frame() {
        let production = production_source();
        assert!(
            production.contains("initialization_script_for_all_frames(BROWSER_DIALOG_GUARD_SCRIPT)"),
            "the dialog guard must be injected for all frames: a cross-origin \
             iframe's alert() blocks the same webview, and the main-frame-only \
             injection leaves that hole open"
        );
    }

    /// The dialog history is per tab, capped, and dropped with the tab.
    ///
    /// Per tab because the question belongs to the page that asked it. Capped
    /// because a page that alerts in a loop must not grow the registry
    /// without bound — and the newest entries are the ones that explain what
    /// the page is doing now.
    #[test]
    fn the_dialog_history_is_per_tab_capped_and_dropped_with_the_tab() {
        let manager = super::BrowserManager::new();

        manager.record_dialog("bt-1", "alert".to_string(), "first".to_string());
        manager.record_dialog("bt-1", "confirm".to_string(), "second".to_string());
        manager.record_dialog("bt-2", "prompt".to_string(), "other tab".to_string());

        let first_tab = manager.dialogs_of("bt-1");
        assert_eq!(first_tab.len(), 2, "both dialogs of bt-1 must be kept");
        assert_eq!(first_tab[0].kind, "alert");
        assert_eq!(first_tab[0].message, "first");
        assert_eq!(first_tab[1].kind, "confirm");
        assert_eq!(
            manager.dialogs_of("bt-2").len(),
            1,
            "another tab's dialog must not bleed into this one"
        );

        for index in 0..(super::DIALOG_HISTORY_MAX + 5) {
            manager.record_dialog("bt-1", "alert".to_string(), format!("flood {index}"));
        }
        let capped = manager.dialogs_of("bt-1");
        assert_eq!(
            capped.len(),
            super::DIALOG_HISTORY_MAX,
            "the history must be capped — a page that alerts in a loop must \
             not grow the registry without bound"
        );
        assert_eq!(
            capped.last().unwrap().message,
            format!("flood {}", super::DIALOG_HISTORY_MAX + 4),
            "the newest entries are the ones kept"
        );

        manager.forget_dialogs("bt-1");
        assert!(
            manager.dialogs_of("bt-1").is_empty(),
            "a closed tab must not leave its dialogs behind"
        );
    }

    /// Report: "内置 webview 访问次数越多越来越卡".
    ///
    /// Closing via bare `webview.close()` leaks the WebKit child process
    /// whenever a `run_javascript` is still pending on a wedged page: its
    /// GTask holds a ref to the WebKitWebView so destroy never finalizes it.
    /// Every close path must go through `close_webview_now`, which on Linux
    /// terminates the WebProcess first.
    #[test]
    fn every_browser_close_terminates_the_web_process_first() {
        let production = production_source();
        let close_calls = production
            .lines()
            .filter(|line| !line.trim_start().starts_with("//"))
            .filter(|line| line.contains(".close()"))
            .count();
        assert_eq!(
            close_calls,
            1,
            "only `close_webview_now` may call `webview.close()` — any other \
             close site skips `terminate_web_process` and leaks the WebKit \
             child process when a JS eval is still pending"
        );
        assert!(
            production.contains("wv.terminate_web_process();"),
            "close_webview_now must terminate the Linux WebProcess before close"
        );
    }

    /// No `hamuna-internal://` URL may ever navigate.
    ///
    /// The only producer is our own init script, over a hidden iframe, so a
    /// navigation here is always a bug. Before the scheme was matched as a
    /// whole, only `open-external` was recognised — every other host fell
    /// through to the allow tail and the engine tried to load a scheme it
    /// cannot render.
    #[test]
    fn every_internal_signal_host_is_handled_and_cancelled() {
        let production = production_source();
        assert!(
            production.contains("if scheme == \"hamuna-internal\" {"),
            "the scheme must be matched as a whole; matching one host at a \
             time lets every other hamuna-internal URL fall through to the \
             allow tail and attempt a navigation"
        );
        for host in ["\"open-external\"", "\"dialog\""] {
            assert!(
                production.contains(host),
                "signal host {host} is no longer handled"
            );
        }
    }

    /// Regression guard for the Linux "browser renders in the wrong place"
    /// bug.
    ///
    /// On Linux, `set_position` / `set_size` are silent no-ops: wry only
    /// applies them when the webview's parent was a `GtkFixed` at creation
    /// time, and Tauri builds child webviews into the window's `GtkBox`. The
    /// webview therefore ended up filling the bottom of the window instead of
    /// the panel rect. The fix routes every Linux placement through the GTK
    /// host (`linux_layout`), so no Linux branch may call the platform
    /// bounds APIs again.
    #[test]
    fn linux_paths_never_call_platform_bounds_apis() {
        let source = normalized_source();
        let blocks = linux_cfg_blocks(&source);
        assert!(
            !blocks.is_empty(),
            "no `#[cfg(target_os = \"linux\")]` block found — the source parser broke"
        );
        for block in &blocks {
            assert!(
                !block.contains("set_position("),
                "Linux branch must place the webview through the GTK host, \
                 not set_position():\n{block}"
            );
            assert!(
                !block.contains("set_size("),
                "Linux branch must place the webview through the GTK host, \
                 not set_size():\n{block}"
            );
        }
    }
}
