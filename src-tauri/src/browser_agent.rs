// browser_agent.rs — DOM scripts the agent CLI runs inside the embedded browser
//
// Every script here is a self-contained JS EXPRESSION (WebView2's
// `ExecuteScript` and WKWebView's `evaluateJavaScript` both take an
// expression, not a statement list). `browser::eval_in_webview` wraps each one
// in a try/catch envelope, because Windows silently drops uncaught script
// exceptions.
//
// Async entry points (click / hover) return a Promise and the transport awaits
// it: WebKit GTK's `run_javascript`, WKWebView's `evaluateJavaScript` and
// WebView2's `ExecuteScript` all deliver the settled value. That is what makes
// a human-paced gesture possible *in one script* — a move, a hover, a press
// and a release spread over a few hundred milliseconds, each a separate event
// the page can timestamp. The one catch is `wrap_eval_script` stringifies with
// `JSON.stringify`, so an async entry must return the *plain* result value (a
// string), never an object.

//
// Selector matching supports both forms the CLI accepts:
//   - CSS selector      → `document.querySelector(sel)`
//   - visible text      → scan candidate elements for matching text content
//
// Text matching is tried EXACT first, then CONTAINS. When nothing matches,
// the error carries the visible candidate labels so the agent can retry with
// a different target instead of guessing blind.

// ──────────────────────────────────────────────────────────
// Shared JS helpers (inlined into each script)
// ──────────────────────────────────────────────────────────

/// Installs the locate helpers on `window` exactly once, then evaluates to
/// `true`.
///
/// The helpers live on `window` so a single script can install them and the
/// next one reuse them — but each script is still self-contained (it calls
/// the installer first), because a navigation wipes `window` and the next
/// agent command must work on a freshly loaded page.
const INSTALL_HELPERS: &str = r#"
(() => {
  // Versioned on purpose. A plain boolean says "installed", not "installed
  // with the helpers this build needs": a page that was already on screen
  // when the app updated keeps its old `window`, and every helper added since
  // would silently be undefined there — the wait probe would then throw
  // `__hamunaBlocked is not a function` on exactly the page it has to guard.
  // BUMP THIS when a helper is added or its contract changes.
  if (window.__hamunaAgentHelpers !== 10) {
    window.__hamunaAgentHelpers = 10;

    // Everything the agent can act on. `locate` and `fields` share this list
    // so a target the agent discovered is always a target it can click.
    const __hamunaInteractiveSel = 'a,button,input,textarea,select,[role=button],[role=link],[role=tab],[contenteditable],[onclick]';

    // ── Frames ────────────────────────────────────────────────
    // The document of a same-origin frame is another tree that a shallow
    // query cannot see into. The contentDocument of a cross-origin frame is
    // null, and of a detached frame it throws; both are unreachable by
    // design rather than errors.
    const __hamunaIsFrame = (el) => {
      const tag = String((el && el.tagName) || '').toLowerCase();
      return tag === 'iframe' || tag === 'frame';
    };
    const __hamunaFrameDoc = (el) => {
      try { return el.contentDocument || null; } catch (e) { return null; }
    };
    // The window that owns a document. Style and hit-testing questions must
    // be asked of the window the element actually lives in, not the top one:
    // coordinates inside a frame are relative to that frame viewport, and an
    // event built by the wrong realm is a stranger to the page code that
    // receives it.
    const __hamunaOwnerWindow = (el) => {
      try {
        const doc = el && el.ownerDocument;
        return (doc && doc.defaultView) || window;
      } catch (e) { return window; }
    };

    const __hamunaVisible = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return false;
      // The style of an element inside a frame comes from the frame document.
      const st = __hamunaOwnerWindow(el).getComputedStyle(el);
      return st.visibility !== 'hidden' && st.display !== 'none' && st.opacity !== '0';
    };
    const __hamunaLabel = (el) => {
      const t = (el.innerText || el.textContent || el.value || '').trim().replace(/\s+/g, ' ');
      return t.length > 80 ? t.slice(0, 80) + '…' : t;
    };
    const __hamunaAttr = (el, name) => {
      try { return el.getAttribute(name); } catch (e) { return null; }
    };

    // ── Action visuals ────────────────────────────────────────
    // A pointer slides to the target, a ripple fires where it lands, and a
    // short-lived outline marks the element. Purely cosmetic: every step is
    // guarded, because a page that blocks fixed-position overlays must never
    // turn a working click into an error.
    //
    // `position: fixed` resolves against the viewport of the document the
    // node is appended to — exactly the space `getBoundingClientRect` reports,
    // including inside a same-origin frame — so the pointer travels in the
    // same coordinate space as the element it aims at.
    const __hamunaReduceMotion = (doc) => {
      try {
        const win = (doc && doc.defaultView) || window;
        return !!(win.matchMedia && win.matchMedia('(prefers-reduced-motion: reduce)').matches);
      } catch (e) { return false; }
    };

    // One pointer per document, reused across actions. A fresh node per
    // action would always slide in from the same corner; keeping it makes a
    // sequence read as a trail from the previous target to the next.
    const __hamunaCursor = (doc, x, y, instant) => {
      try {
        const host = doc.body || doc.documentElement;
        if (!host) return;
        let cur = doc.querySelector('[data-hamuna-cursor]');
        if (!cur) {
          cur = doc.createElement('div');
          cur.setAttribute('data-hamuna-cursor', '');
          cur.style.cssText = 'position:fixed;left:0;top:0;width:20px;height:20px;'
            + 'z-index:2147483647;pointer-events:none;'
            + 'transition:transform 0.22s cubic-bezier(0.2,0.7,0.3,1);'
            // Off-screen start: the first action slides in instead of
            // materialising mid-page.
            + 'transform:translate(-40px,-30px);'
            + 'filter:drop-shadow(0 1px 2px rgba(0,0,0,0.4));';
          cur.innerHTML = '<svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true">'
            + '<path d="M2 1.5 L2 16.2 L6.4 12 L9.2 18.2 L12.3 16.7 L9.6 10.6 L15.2 10.6 Z" '
            + 'fill="white" stroke="black" stroke-width="1.3" stroke-linejoin="round"/></svg>';
          host.appendChild(cur);
        }
        if (instant) cur.style.transition = 'none';
        cur.style.transform = 'translate(' + x + 'px,' + y + 'px)';
      } catch (e) { /* cosmetic only */ }
    };

    const __hamunaRipple = (doc, x, y, delay, instant) => {
      const start = () => {
        try {
          const win = (doc && doc.defaultView) || window;
          const host = doc.body || doc.documentElement;
          if (!host) return;
          const dot = doc.createElement('div');
          dot.setAttribute('data-hamuna-ripple', '');
          dot.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483646;'
            + 'left:' + (x - 18) + 'px;top:' + (y - 18) + 'px;width:36px;height:36px;'
            + 'border-radius:50%;border:2px solid #4f8cff;'
            + 'box-shadow:0 0 0 6px rgba(79,140,255,0.18);'
            + 'opacity:0.9;transform:scale(0.35);'
            + 'transition:transform 0.45s ease-out,opacity 0.45s ease-out;';
          host.appendChild(dot);
          // Two frames: the first commits the initial style, the second
          // starts the transition from it. A single frame is often collapsed.
          win.requestAnimationFrame(() => {
            win.requestAnimationFrame(() => {
              dot.style.transform = 'scale(1.5)';
              dot.style.opacity = '0';
            });
          });
          setTimeout(() => { try { dot.remove(); } catch (e) { /* detached */ } }, 700);
        } catch (e) { /* cosmetic only */ }
      };
      if (instant) start(); else setTimeout(start, delay);
    };

    const __hamunaFlash = (el) => {
      try {
        if (!el) return;
        const r = el.getBoundingClientRect();
        if (!r || r.width <= 0 || r.height <= 0) return;
        const doc = el.ownerDocument || document;
        const win = (doc && doc.defaultView) || window;
        const cx = Math.round(r.left + r.width / 2);
        const cy = Math.round(r.top + r.height / 2);
        // An element scrolled out of view has no on-screen point to aim at;
        // pointing at a clamped coordinate would show the user a lie.
        if (cx < 0 || cy < 0 || cx > win.innerWidth || cy > win.innerHeight) return;
        const host = doc.body || doc.documentElement;
        if (!host) return;
        const instant = __hamunaReduceMotion(doc);
        // The action has already happened by the time this runs — the agent
        // clicks, then reports. The animation is a replay, so it starts
        // immediately rather than waiting for anything.
        __hamunaCursor(doc, cx, cy, instant);
        __hamunaRipple(doc, cx, cy, instant ? 0 : 230, instant);
        // The outline lands with the pointer, so the eye follows "here" and
        // then sees "this whole control". Drawn later than the pointer by
        // design: a box that precedes the arrival reads as the old flash.
        const drawBox = () => {
          try {
            const box = doc.createElement('div');
            box.setAttribute('data-hamuna-flash', '');
            box.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483647;'
              + 'left:' + (r.left - 3) + 'px;top:' + (r.top - 3) + 'px;'
              + 'width:' + (r.width + 6) + 'px;height:' + (r.height + 6) + 'px;'
              + 'border:2px solid #4f8cff;border-radius:6px;'
              + 'box-shadow:0 0 0 4px rgba(79,140,255,0.2);opacity:' + (instant ? '1' : '0') + ';'
              + 'transition:opacity 0.18s ease-out;';
            host.appendChild(box);
            if (!instant) win.requestAnimationFrame(() => { box.style.opacity = '1'; });
            setTimeout(() => { box.style.opacity = '0'; }, 700);
            setTimeout(() => { try { box.remove(); } catch (e) { /* detached */ } }, 1200);
          } catch (e) { /* cosmetic only */ }
        };
        if (instant) drawBox(); else setTimeout(drawBox, 200);
      } catch (e) { /* cosmetic only */ }
    };

    // A host's shadow root, open or closed. Closed roots are captured at
    // document start by BROWSER_INIT_SCRIPT (`window.__hamunaClosedShadowRoot`):
    // 小红书's <xhs-publish-btn> puts its real 发布 button in a closed root, and
    // `el.shadowRoot` is null there — without this the host is all we ever see.
    const __hamunaShadowRoot = (el) => {
      if (!el) return null;
      if (el.shadowRoot) return el.shadowRoot;
      try {
        return typeof window.__hamunaClosedShadowRoot === 'function'
          ? window.__hamunaClosedShadowRoot(el)
          : null;
      } catch (e) { return null; }
    };

    // ── The deep tree ─────────────────────────────────────────
    // `document.querySelectorAll` stops at a shadow boundary and at an
    // iframe. A growing share of component libraries — the Douyin creator
    // backend included — render their real controls inside a shadow root,
    // so a shallow query only ever sees the host element, whose innerText
    // is the entire toolbar. That is exactly how `click --text 发布`
    // ended up clicking a container labelled "发布图文 支持常用……".
    const __hamunaRoots = () => {
      const roots = [document];
      const seen = new Set([document]);
      // One recursion covers both boundary kinds, at any nesting depth: a
      // shadow root and a same-origin iframe document are both "another tree
      // that a shallow query cannot see into". Cross-origin frames yield null
      // or throw on `contentDocument` and are skipped silently by design.
      const visit = (root) => {
        let all;
        try { all = root.querySelectorAll('*'); } catch (e) { return; }
        for (const el of all) {
          const sr = __hamunaShadowRoot(el);
          if (sr && !seen.has(sr)) { seen.add(sr); roots.push(sr); visit(sr); }
          if (__hamunaIsFrame(el)) {
            const doc = __hamunaFrameDoc(el);
            if (doc && !seen.has(doc)) { seen.add(doc); roots.push(doc); visit(doc); }
          }
        }
      };
      visit(document);
      return roots;
    };

    // How many file inputs the page offers, counted across every tree it
    // hides one in. A count taken from the top document alone says "one"
    // while the publish form carries a second one inside a frame, and the
    // agent then uploads into the wrong control without being warned.
    const __hamunaFileInputCount = () => {
      let count = 0;
      for (const root of __hamunaRoots()) {
        let found;
        try { found = root.querySelectorAll('input[type=file]'); } catch (e) { continue; }
        count += found.length;
      }
      return count;
    };

    const __hamunaCssPath = (el) => {
      // A CSS selector that resolves to exactly this element WITHIN ITS ROOT.
      // `#id` when the id is unique there; otherwise a structural path up to
      // the nearest ancestor with an id, with `:nth-of-type` disambiguating
      // siblings. The root scope matters: an id lookup scoped to `document`
      // never sees an element living inside a shadow root.
      const root = el.getRootNode ? el.getRootNode() : document;
      if (el.id) {
        const byId = '#' + CSS.escape(el.id);
        try {
          if (root.querySelectorAll(byId).length === 1) return byId;
        } catch (e) { /* fall through to the structural path */ }
      }
      const parts = [];
      let node = el;
      while (node && node.nodeType === 1 && parts.length < 12) {
        let part = node.tagName.toLowerCase();
        if (node.id) {
          parts.unshift('#' + CSS.escape(node.id));
          break;
        }
        const parent = node.parentElement;
        if (parent) {
          const same = Array.from(parent.children).filter((c) => c.tagName === node.tagName);
          if (same.length > 1) part += ':nth-of-type(' + (same.indexOf(node) + 1) + ')';
        }
        parts.unshift(part);
        node = parent;
      }
      return parts.join(' > ');
    };

    // A selector that resolves from the top document even when the target
    // lives inside a shadow root or a same-origin iframe. Each boundary
    // becomes one hop, joined by the boundary marker: the frame is addressed
    // by the selector of the frame ELEMENT, then the selector continues
    // inside the document of that frame.
    //
    // Returns the empty string for anything we cannot address (a cross-origin
    // frame, a detached node). Emitting a plausible-looking selector would
    // send the agent to the wrong element, which is worse than admitting it
    // cannot.
    const __hamunaCssPathDeep = (el) => {
      const segs = [];
      let node = el;
      let guard = 0;
      while (node && node.nodeType === 1 && guard < 12) {
        guard += 1;
        const root = node.getRootNode ? node.getRootNode() : document;
        if (root === document) { segs.unshift(__hamunaCssPath(node)); return segs.join(' >>> '); }
        if (root.host) { segs.unshift(__hamunaCssPath(node)); node = root.host; continue; }
        // An iframe document: address the frame element, then continue inside.
        let frame = null;
        try { frame = root.defaultView && root.defaultView.frameElement; } catch (e) { frame = null; }
        if (!frame) return '';
        segs.unshift(__hamunaCssPath(node));
        node = frame;
      }
      return segs.join(' >>> ');
    };

    const __hamunaFindBySelector = (selector) => {
      const raw = String(selector);
      if (raw.indexOf('>>>') === -1) {
        try { return document.querySelector(raw); } catch (e) { return null; }
      }
      const segs = raw.split('>>>').map((s) => s.trim()).filter(Boolean);
      let root = document;
      let el = null;
      for (let i = 0; i < segs.length; i += 1) {
        let found = null;
        try { found = root.querySelector(segs[i]); } catch (e) { found = null; }
        if (!found) return null;
        el = found;
        if (i < segs.length - 1) {
          // One hop down a boundary: a shadow root, or the document of a
          // same-origin frame. A frame element never has a shadow root, so
          // the two cases do not collide.
          root = __hamunaShadowRoot(el) || (__hamunaIsFrame(el) ? __hamunaFrameDoc(el) : null);
          if (!root) {
            if (__hamunaIsFrame(el)) {
              throw new Error('The selector crosses an iframe whose document this page cannot reach (cross-origin). Match the control by visible text instead.');
            }
            throw new Error('The selector crosses a shadow host with no open shadow root: ' + String(el.tagName || '').toLowerCase());
          }
        }
      }
      return el;
    };

    // Would a real mouse actually land on this element? A control inside a
    // modal that is covered by a mask still reports a non-zero rect, so
    // visibility alone says "clickable" when the click would hit the overlay.
    const __hamunaHitTestPoint = (el, x, y) => {
      // The hit-test surface belongs to the document the element lives in. An
      // element inside a frame is positioned relative to the frame viewport,
      // so the top document would answer with whatever sits at those numbers
      // over there — a wrong hit, read as an overlay covering the target.
      const doc = el.ownerDocument || document;
      const win = __hamunaOwnerWindow(el);
      x = Math.min(Math.max(x, 0), Math.max(win.innerWidth - 1, 0));
      y = Math.min(Math.max(y, 0), Math.max(win.innerHeight - 1, 0));
      let top = null;
      try { top = doc.elementFromPoint(x, y); } catch (e) { return true; }
      if (!top) return false;
      // `elementFromPoint` never descends into a shadow root — it answers with
      // the host — so walk our own host chain and accept the moment the two
      // meet. Both directions matter:
      //   - the point landed on the element itself, or on one of its own
      //     children (`node.contains(top)`) — a real hit that bubbles up;
      //   - the point landed on a shadow host we live inside.
      // Deliberately NOT accepted: `top.contains(node)`. That means top is an
      // ancestor of us and the point is on a *sibling* — the element is
      // covered, which is exactly the dead-overlay case this check exists to
      // catch.
      let node = el;
      let guard = 0;
      while (node && guard < 12) {
        guard += 1;
        if (node === top) return true;
        if (node.contains && node.contains(top)) return true;
        const root = node.getRootNode ? node.getRootNode() : document;
        if (!root || root === document || !root.host) break;
        node = root.host;
      }
      return false;
    };

    // Centre-point hit test — what `click` has always used, kept as its own
    // name because the callers that act on a target treat "covered at the
    // centre" as "the page is not ready for this action".
    const __hamunaHitTest = (el) => {
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return false;
      return __hamunaHitTestPoint(el, r.left + r.width / 2, r.top + r.height / 2);
    };

    // ── Role locators (`loc=role:…`) ──────────────────────────
    // Accessible role + accessible name, the way Playwright's role engine
    // resolves them. A role locator survives class-name churn (抖音 / 小红书
    // ship hashed classes that change every release) and is what the agent is
    // told to prefer; a bare CSS selector against those pages is guesswork.
    //
    // Deliberately NOT a Playwright port: roles are implicit-by-tag plus an
    // explicit `role=` attribute, names come from aria-label → labelledby →
    // native label → text content, and only `[name]`, `[name*]`, `[name^]`,
    // `[name$]` and `[name~]` are understood. `r` (the case-sensitivity flag)
    // is rejected loudly instead of being half-honoured.
    const __hamunaImplicitRole = (el) => {
      const tag = String(el.tagName || '').toLowerCase();
      const explicit = String(__hamunaAttr(el, 'role') || '').toLowerCase().trim();
      if (explicit) return explicit;
      if (tag === 'a') return __hamunaAttr(el, 'href') != null ? 'link' : null;
      if (tag === 'button' || tag === 'summary') return 'button';
      if (tag === 'textarea') return 'textbox';
      if (tag === 'select') return (el.multiple || el.size > 1) ? 'listbox' : 'combobox';
      if (tag === 'option') return 'option';
      if (tag === 'input') {
        const t = String(el.type || 'text').toLowerCase();
        if (t === 'checkbox' || t === 'radio') return t;
        if (t === 'range') return 'slider';
        if (t === 'button' || t === 'submit' || t === 'reset' || t === 'image') return 'button';
        if (t === 'search') return 'searchbox';
        if (t === 'hidden') return null;
        return 'textbox';
      }
      if (tag === 'img') return String(__hamunaAttr(el, 'alt') || '').trim() !== '' ? 'img' : null;
      if (/^h[1-6]$/.test(tag)) return 'heading';
      if (tag === 'nav') return 'navigation';
      if (tag === 'main') return 'main';
      if (tag === 'header') return 'banner';
      if (tag === 'footer') return 'contentinfo';
      if (tag === 'aside') return 'complementary';
      if (tag === 'ul' || tag === 'ol') return 'list';
      if (tag === 'li') return 'listitem';
      if (tag === 'table') return 'table';
      if (tag === 'tr') return 'row';
      if (tag === 'td') return 'cell';
      if (tag === 'th') return 'columnheader';
      return null;
    };

    const __hamunaRoleName = (el) => {
      const byLabel = String(__hamunaAttr(el, 'aria-label') || '').trim();
      if (byLabel) return byLabel;
      const byLabelledBy = String(__hamunaAttr(el, 'aria-labelledby') || '').trim();
      if (byLabelledBy) {
        const parts = [];
        for (const id of byLabelledBy.split(/\s+/)) {
          if (!id) continue;
          let ref = null;
          try { ref = (el.ownerDocument || document).getElementById(id); } catch (e) { ref = null; }
          if (ref) parts.push(String(ref.textContent || '').trim());
        }
        if (parts.length) return parts.join(' ').replace(/\s+/g, ' ').trim();
      }
      const alt = String(__hamunaAttr(el, 'alt') || '').trim();
      if (alt) return alt;
      const tag = String(el.tagName || '').toLowerCase();
      // A form control's name is its <label>, placeholder or value — NOT its
      // ancestors' text, which on a creator backend is the entire toolbar.
      if (tag === 'input' || tag === 'textarea' || tag === 'select') {
        const label = el.labels && el.labels.length ? String(el.labels[0].textContent || '').trim() : '';
        if (label) return label;
        const ph = String(__hamunaAttr(el, 'placeholder') || '').trim();
        if (ph) return ph;
        if (tag === 'input' && /^(button|submit|reset)$/i.test(String(el.type || ''))) {
          return String(el.value || '').trim();
        }
        return '';
      }
      return String(el.innerText || el.textContent || '').replace(/\s+/g, ' ').trim();
    };

    const __hamunaRoleMatches = (el, role, name, flags) => {
      if (__hamunaImplicitRole(el) !== role) return false;
      if (!name) return true;
      let actual = __hamunaRoleName(el);
      let want = name;
      if (flags.i) { actual = actual.toLowerCase(); want = want.toLowerCase(); }
      if (flags.exact) return actual === want;
      return actual.indexOf(want) !== -1;
    };

    // `role:button[name="发布"]`, `role:button[name*="发布"]`,
    // `role:heading[level=2]`, `role:textbox[name^="请输入"] [i]`.
    // Throws on a parse error or a miss, and names the reason for a miss
    // (unknown role vs. known role without that name) so the agent does not
    // retry the same locator.
    const __hamunaFindByRole = (spec) => {
      const s = String(spec).trim();
      if (!s) throw new Error('Empty role locator');
      const head = /^([a-z][a-z-]*)(?:\s*\[([^\]]*)\])?\s*(\[\s*i\s*\])?\s*$/i.exec(s);
      if (!head) {
        throw new Error('Cannot parse role locator "' + s + '". Use role:button[name="发布"] (name, name*=, name^=, name$=, name~=, i).');
      }
      const role = head[1].toLowerCase();
      const attrSpec = head[2] || '';
      const flags = { exact: true, i: !!head[3] };
      let name = '';
      let level = null;
      if (attrSpec) {
        // Split on commas that are NOT inside a quoted value. Written as a
        // walk instead of a regex: quote characters inside a regex literal
        // make the whole script fail `is_single_expression`, because that
        // scanner cannot tell a regex from a string.
        const pieces = [];
        let cur = '';
        let quote = '';
        for (const ch of attrSpec) {
          if (quote) { cur += ch; if (ch === quote) quote = ''; continue; }
          if (ch === '"' || ch === "'") { quote = ch; cur += ch; continue; }
          if (ch === ',') { pieces.push(cur); cur = ''; continue; }
          cur += ch;
        }
        pieces.push(cur);
        for (const raw of pieces) {
          const piece = raw.trim();
          if (!piece) continue;
          if (/^i$/i.test(piece)) { flags.i = true; continue; }
          if (/^s$/i.test(piece)) { flags.i = false; continue; }
          if (/^r$/i.test(piece)) throw new Error('Role locator flag "r" (case-sensitive regex name) is not supported — match by substring instead.');
          const lm = /^(?:level|aria-level)\s*=\s*(\d+)\s*$/i.exec(piece);
          if (lm) { level = Number(lm[1]); continue; }
          const keyEq = /^(name|aria-label)\s*([*^$~]?)\s*=\s*([\s\S]*)$/i.exec(piece);
          if (keyEq) {
            let val = keyEq[3].trim();
            const q = val.charAt(0);
            if ((q === '"' || q === "'") && val.length >= 2 && val.charAt(val.length - 1) === q) {
              val = val.slice(1, -1);
            }
            name = val;
            flags.exact = keyEq[2] === '';
            continue;
          }
          throw new Error('Unsupported role locator attribute "' + piece + '". Supported: name=, name*=, name^=, name$=, name~=, level=, i, s.');
        }
      }
      const roots = window.__hamunaRoots();
      const all = [];
      for (const root of roots) {
        let list;
        try { list = root.querySelectorAll('*'); } catch (e) { continue; }
        for (let i = 0; i < list.length; i += 1) all.push(list[i]);
      }
      const cands = [];
      let broad = 0;
      for (const el of all) {
        const t = String(el.tagName || '').toLowerCase();
        if (t === 'script' || t === 'style' || t === 'noscript' || t === 'template' || t === 'head' || t === 'meta' || t === 'link') continue;
        if (__hamunaImplicitRole(el) !== role) continue;
        broad += 1;
        if (level != null) {
          const ariaLevel = String(__hamunaAttr(el, 'aria-level') || '');
          const tagLevel = /^h([1-6])$/i.exec(t) ? t[1] : '';
          if ((ariaLevel || tagLevel) !== String(level)) continue;
        }
        if (!__hamunaRoleMatches(el, role, name, flags)) continue;
        cands.push(el);
      }
      const visible = cands.filter(__hamunaVisible);
      const pool = visible.length ? visible : cands;
      if (pool.length === 1) return pool[0];
      if (pool.length > 1) {
        // Several matches: prefer the one a pointer can actually reach.
        const reachable = pool.filter((el) => { try { return __hamunaHitTest(el); } catch (e) { return false; } });
        if (reachable.length === 1) return reachable[0];
        const names = (reachable.length ? reachable : pool)
          .slice(0, 8)
          .map((el) => '<' + String(el.tagName || '').toLowerCase() + '> "' + __hamunaRoleName(el).slice(0, 40) + '"');
        throw new Error('Role locator ' + s + ' matches ' + pool.length + ' elements, not one: ' + names.join(' | ') + '. Add a name= or pick one with snapshot + @ref.');
      }
      const why = broad === 0
        ? 'no element on the page has that role'
        : broad + ' element(s) have role "' + role + '" but none is named "' + name + '"' + (flags.i ? ' (case-insensitive)' : '');
      throw new Error('Role locator ' + s + ' found nothing: ' + why + '.');
    };

    // Rank a candidate for a text query. The job is to pick the button, not
    // the toolbar that happens to contain the word.
    const __hamunaScore = (el, needle) => {
      const label = __hamunaLabel(el).toLowerCase();
      if (!label) return 0;
      let score = 0;
      if (label === needle) score += 1000;
      else if (label.indexOf(needle) !== -1) score += 400;
      else return 0;
      const tag = String(el.tagName || '').toLowerCase();
      const role = String(__hamunaAttr(el, 'role') || '').toLowerCase();
      if (tag === 'button' || tag === 'a') score += 120;
      else if (role === 'button' || role === 'link' || role === 'tab') score += 100;
      else if (tag === 'input' || tag === 'textarea' || tag === 'select') score += 80;
      // A container that merely CONTAINS the text must lose to a leaf that
      // carries it. Without this the toolbar wrapper — whose innerText is all
      // of the editor chrome — outranks the actual 发布 button.
      score += Math.max(0, 60 - label.length);
      if (el.disabled === true || __hamunaAttr(el, 'aria-disabled') === 'true') score -= 600;
      if (__hamunaAttr(el, 'aria-hidden') === 'true') score -= 600;
      try {
        if (__hamunaOwnerWindow(el).getComputedStyle(el).pointerEvents === 'none') score -= 300;
      } catch (e) { /* ignore */ }
      return score;
    };

    const __hamunaFieldAttrs = (el) => [
      __hamunaAttr(el, 'placeholder'),
      __hamunaAttr(el, 'aria-label'),
      __hamunaAttr(el, 'data-placeholder'),
      __hamunaAttr(el, 'name'),
      __hamunaAttr(el, 'title'),
    ].filter(Boolean).join(' ').toLowerCase();

    // Every action verb resolves its target through here, so locators are
    // understood once: `loc=role:…` / `role:…` (role engine),
    // `loc=css:…` (explicit CSS), `xpath=…`, anything else is CSS.
    //
    // Playwright's alias strips are accepted so a written-for-Playwright
    // snippet works unchanged. `loc=text:…` is deliberately NOT read as "the
    // page's text" — that would guess between a name or a label; rejecting it
    // with the supported forms is more useful than picking one.
    const __hamunaLocateDetailed = (selector, text) => {
      if (selector) {
        let sel = String(selector).trim();
        let alias = '';
        const m = /^loc=([a-z]+):([\s\S]*)$/i.exec(sel);
        if (m) { alias = m[1].toLowerCase(); sel = m[2].trim(); }
        if (alias === 'role' || (!alias && /^role:/i.test(sel))) {
          sel = sel.replace(/^role:/i, '').trim();
          const el = __hamunaFindByRole(sel);
          return { el, label: __hamunaLabel(el), matches: [], matchedBy: 'role' };
        }
        if (alias && alias !== 'css') {
          throw new Error('loc=' + alias + ': is not supported here. Use loc=role:…, loc=css:…, xpath=…, text=… or a snapshot @ref.');
        }
        if (/^xpath=/i.test(sel)) {
          const expr = sel.replace(/^xpath=/i, '');
          let el = null;
          try {
            const res = document.evaluate(expr, document, null, XPathResult.FIRST_ORDERED_NODE_TYPE, null);
            el = res.singleNodeValue;
          } catch (e) {
            throw new Error('Bad XPath: ' + String((e && e.message) || e));
          }
          if (!el || el.nodeType !== 1) throw new Error('No element matches XPath: ' + expr);
          return { el, label: __hamunaLabel(el), matches: [], matchedBy: 'xpath' };
        }
        sel = sel.replace(/^css=/i, '');
        const el = __hamunaFindBySelector(sel);
        if (!el) throw new Error('No element matches CSS selector: ' + sel);
        return { el, label: __hamunaLabel(el), matches: [] };
      }
      if (!text) throw new Error('Either a CSS selector or a text query is required');

      const needle = String(text).trim().toLowerCase();
      const roots = __hamunaRoots();
      const pool = (sel) => {
        const out = [];
        for (const root of roots) {
          let found;
          try { found = root.querySelectorAll(sel); } catch (e) { continue; }
          for (const el of found) out.push(el);
        }
        return out;
      };

      const visible = pool(__hamunaInteractiveSel).filter(__hamunaVisible);
      const scored = [];
      for (const el of visible) {
        const score = __hamunaScore(el, needle);
        if (score > 0) scored.push({ el, score });
      }
      if (scored.length) {
        // Sort before hit-testing: elementFromPoint forces layout, so only the
        // leading group is worth paying for.
        scored.sort((a, b) => b.score - a.score);
        const lead = scored.slice(0, 8);
        for (const m of lead) {
          if (!__hamunaHitTest(m.el)) m.score -= 400;
        }
        lead.sort((a, b) => b.score - a.score);
        return {
          el: lead[0].el,
          label: __hamunaLabel(lead[0].el),
          matches: lead.slice(0, 5).map((m) => ({
            tag: String(m.el.tagName || '').toLowerCase(),
            label: __hamunaLabel(m.el),
            selector: __hamunaCssPathDeep(m.el) || undefined,
            score: m.score,
          })),
        };
      }

      // Second pass: a form field identified by its placeholder / aria-label.
      // The label pass cannot see it — the "text" of a textbox is its value, and
      // an empty textbox has no text at all. Without this pass there is no way
      // to say "the 作品描述 box" and no way to publish anything.
      const fields = pool('input,textarea,select,[contenteditable]').filter(__hamunaVisible);
      const byField = fields.find((el) => __hamunaFieldAttrs(el).indexOf(needle) !== -1);
      if (byField) return { el: byField, label: __hamunaLabel(byField), matches: [] };

      const cands = visible.map((el) => __hamunaLabel(el)).filter(Boolean);
      throw new Error('No visible element matches text: ' + text + '. Candidates: ' + (cands.slice(0, 20).join(' | ') || '(none)'));
    };

    // Is this control in a state that would accept a submission right now?
    //
    // Separate from `__hamunaVisible` on purpose: a submit button is visible
    // through the whole upload, and only stops being disabled once the media
    // is processed. Clicking before that lands on a dead button — the click
    // is delivered, the page does not react, and the agent has no way to tell
    // that from "the publish failed". Returns a reason string so a wait loop
    // can report WHY it gave up instead of just timing out.
    const __hamunaBlocked = (el) => {
      if (!__hamunaVisible(el)) return 'not visible';
      if (el.disabled === true) return 'disabled';
      const aria = __hamunaAttr(el, 'aria-disabled');
      if (aria === 'true' || aria === '1') return 'aria-disabled';
      try {
        const st = __hamunaOwnerWindow(el).getComputedStyle(el);
        if (st.pointerEvents === 'none') return 'pointer-events: none';
      } catch (e) { /* style unavailable — treat as unblocked */ }
      if (!__hamunaHitTest(el)) return 'covered by another element';
      return '';
    };

    // Toast / alert elements currently on screen, as [element, text] pairs.
    // Shared by the publish wait probe (snapshots them BEFORE the click) and
    // the verdict probe (only reads what is NOT in that snapshot): a toast
    // left over from the upload step (「上传成功」) must never be read as this
    // outcome of this click.
    const __hamunaToastElements = () => {
      const sel = '[class*=toast],[class*=Toast],[role=alert],[role=status],[aria-live=assertive],[aria-live=polite]';
      const out = [];
      const seen = new Set();
      for (const root of __hamunaRoots()) {
        let found;
        try { found = root.querySelectorAll(sel); } catch (e) { continue; }
        for (const el of found) {
          if (seen.has(el)) continue;
          seen.add(el);
          if (!__hamunaVisible(el)) continue;
          const t = (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ');
          if (!t || t.length > 200) continue;
          out.push([el, t]);
        }
      }
      return out;
    };

    // Why a located element cannot be a publish submit control. A nav item
    // whose label happens to match (「作品发布」) is a link to the work list —
    // clicking it navigates to the success URL without submitting anything,
    // and the verdict then reports success for a publish that never happened.
    const __hamunaSubmitProblem = (el) => {
      const tag = String(el.tagName || '').toLowerCase();
      const role = String(__hamunaAttr(el, 'role') || '').toLowerCase();
      if (tag === 'a' && __hamunaAttr(el, 'href')) return 'navigation link';
      if (role === 'link' || role === 'menuitem' || role === 'tab') return 'role=' + role;
      const nav = el.closest && el.closest('nav,header,[role=navigation],[role=menubar],[role=menu],[role=tablist]');
      if (nav) return 'inside <' + String(nav.tagName || 'nav').toLowerCase() + '>';
      return '';
    };

    // ── Pointer helpers ───────────────────────────────────────
    // Where a real pointer would land on this element, in the realm that owns
    // it: scroll it in first, then take the centre. Shared by the verbs that
    // need coordinates but do not click (hover, press, dblclick) so they agree
    // with `click` about which point of the element to aim at.
    const __hamunaCenter = (el) => {
      try { el.scrollIntoView({ block: 'center', inline: 'center' }); } catch (e) { /* detached */ }
      const r = el.getBoundingClientRect();
      return {
        view: __hamunaOwnerWindow(el),
        x: r.left + r.width / 2,
        y: r.top + r.height / 2,
      };
    };

    // One press/release pair at the centre of the element, in the order a real
    // mouse produces. `detail` is the click count: 1 for a single press, 2
    // for the second press of a double click. Component libraries that
    // branch on it (dblclick-to-edit grids, drag handles) only react when
    // the count advances, which is why `click` cannot be reused for it.
    const __hamunaPress = (el, detail) => {
      const c = __hamunaCenter(el);
      const view = c.view;
      const fire = (type, Ctor, buttons) => {
        let ev;
        try {
          ev = new Ctor(type, { bubbles: true, cancelable: true, composed: true, view, clientX: c.x, clientY: c.y, button: 0, buttons, detail });
        } catch (e) {
          ev = new view.MouseEvent(type, { bubbles: true, cancelable: true, composed: true, view, clientX: c.x, clientY: c.y, button: 0, detail });
        }
        el.dispatchEvent(ev);
      };
      const P = view.PointerEvent || view.MouseEvent;
      fire('pointerdown', P, 1);
      fire('mousedown', view.MouseEvent, 1);
      if (typeof el.focus === 'function') { try { el.focus(); } catch (e) { } }
      fire('pointerup', P, 0);
      fire('mouseup', view.MouseEvent, 0);
      return c;
    };

    window.__hamunaCenter = __hamunaCenter;
    window.__hamunaPress = __hamunaPress;
    window.__hamunaLocate = (selector, text) => __hamunaLocateDetailed(selector, text).el;
    window.__hamunaFindBySelector = __hamunaFindBySelector;
    window.__hamunaFindByRole = __hamunaFindByRole;
    window.__hamunaRoleName = __hamunaRoleName;
    window.__hamunaImplicitRole = __hamunaImplicitRole;
    window.__hamunaHitTestPoint = __hamunaHitTestPoint;
    window.__hamunaLocateDetailed = __hamunaLocateDetailed;
    // NOTE: `__hamunaWheelAt` / `__hamunaPaste` are registered next to their
    // own `const` declarations below. Registering them here would hit the
    // temporal dead zone and throw before ANY helper is installed.

    // Trackpad/wheel motion at one point, done through a real `WheelEvent`
    // so a SPA's own listener runs — `scrollTop +=` bypasses virtualised
    // lists (抖音 feeds, 小红书 note grids) that only load on wheel input.
    const __hamunaWheelAt = (x, y, deltaY, deltaX) => {
      const init = { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, deltaX: deltaX || 0, deltaY: deltaY || 0, deltaMode: 0 };
      let ev = null;
      try { ev = new WheelEvent('wheel', init); } catch (e) { ev = null; }
      const el = document.elementFromPoint(Math.max(0, x), Math.max(0, y)) || document.documentElement;
      if (ev) el.dispatchEvent(ev);
      if (!ev || !ev.defaultPrevented) {
        // Nothing listened (or it let the default through): move a scroller
        // under the point ourselves, nearest scrollable ancestor first.
        let node = el;
        while (node && node !== document.documentElement) {
          const canY = node.scrollHeight - node.clientHeight > 1;
          const canX = node.scrollWidth - node.clientWidth > 1;
          if (canY || canX) {
            node.scrollBy({ top: deltaY || 0, left: deltaX || 0, behavior: 'instant' });
            return true;
          }
          node = node.parentElement;
        }
      }
      return false;
    };
    window.__hamunaWheelAt = __hamunaWheelAt;

    // One clipboard-carrying paste at the element's centre. `insertText` only
    // carries plain text and fires no `paste` event, so rich-text editors
    // (抖音's 作品描述, 小红书's title box) either ignore it or flatten what a
    // paste would keep. This builds a real `ClipboardEvent` with
    // `text/html` + `text/plain` on `clipboardData` (the shape a browser puts
    // there), inserts the plain text itself when nothing handled it, and
    // reports which happened so the caller can verify the box afterwards.
    const __hamunaPaste = (el, text, html) => {
      const view = __hamunaOwnerWindow(el);
      const r = el.getBoundingClientRect();
      const x = r.left + r.width / 2;
      const y = r.top + r.height / 2;
      if (__hamunaBlocked(el)) throw new Error('Cannot paste into this element: ' + __hamunaBlocked(el));
      if (typeof el.focus === 'function') { try { el.focus(); } catch (e) { /* detached */ } }
      let dt = null;
      try {
        dt = new view.DataTransfer();
        if (html) dt.setData('text/html', String(html));
        dt.setData('text/plain', String(text == null ? '' : text));
      } catch (e) { dt = null; }
      const init = { bubbles: true, cancelable: true, composed: true, clipboardData: dt };
      let ev = null;
      try {
        ev = new view.ClipboardEvent('paste', init);
        // Some engines drop `clipboardData` from the init dict; put it back.
        if (!ev.clipboardData && dt) { try { Object.defineProperty(ev, 'clipboardData', { value: dt }); } catch (e2) { /* read-only */ } }
      } catch (e) {
        ev = null;
      }
      const accepted = !!(ev && el.dispatchEvent(ev) && !ev.defaultPrevented);
      if (!accepted) {
        // No editor handled the paste: place the plain text at the caret the
        // way a keystroke would, so a contenteditable still receives it.
        let inserted = false;
        try {
          if (document.queryCommandSupported && document.queryCommandSupported('insertText')) {
            inserted = document.execCommand('insertText', false, String(text == null ? '' : text));
          }
        } catch (e) { inserted = false; }
        window.__hamunaFlash(el);
        return { pasted: false, insertedPlainText: !!inserted, htmlIgnored: !!html };
      }
      window.__hamunaFlash(el);
      return { pasted: true, insertedPlainText: false, htmlIgnored: false };
    };
    // ── View scan ─────────────────────────────────────────────
    // What is the agent looking at?
    //
    // A click already shows a pointer and an outline. The VIEW actions — read,
    // snapshot, fields — used to leave no trace at all: the page just sat
    // there while the agent quietly took a copy, and the user had no way to
    // tell which parts were read. This sweeps the pointer across the elements
    // that were extracted, marking each as it is touched, so the shape of what
    // the agent read is visible.
    //
    // Cosmetic and strictly bounded:
    // - it never returns a value and the caller does not wait on it, so an
    //   animation that fails cannot break an extraction;
    // - the sweep is capped, and every node is tagged data-hamuna-scan so the
    //   screenshot script can strip it from the capture;
    // - reduced motion drops the travel and the delays, leaving the marks as
    //   a static list of what was read.
    // A repeat read of the same visible set drops to this: a short pulse that
    // says the agent is reading again without replaying the sweep that
    // already ran. Reuses the node from a still-fading pulse so rapid repeats
    // read as one steady signal instead of a flicker.
    const __hamunaScanPulse = (doc, label, reduce) => {
      try {
        const win = (doc && doc.defaultView) || window;
        const host = doc.body || doc.documentElement;
        if (!host) return;
        let hud = doc.querySelector('[data-hamuna-scan-pulse]');
        if (!hud) {
          hud = doc.createElement('div');
          hud.setAttribute('data-hamuna-scan', '');
          hud.setAttribute('data-hamuna-scan-pulse', '');
          hud.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%);'
            + 'pointer-events:none;z-index:2147483647;background:rgba(28,22,18,0.92);color:#fff;'
            + 'font:500 12px/1.4 system-ui,-apple-system,sans-serif;padding:5px 11px;'
            + 'border-radius:9999px;opacity:0;transition:opacity 0.16s ease-out;';
          host.appendChild(hud);
          win.requestAnimationFrame(() => { hud.style.opacity = '1'; });
        }
        hud.textContent = label;
        hud.style.opacity = '1';
        win.clearTimeout(hud.__hamunaHide);
        hud.__hamunaHide = win.setTimeout(() => {
          hud.style.opacity = '0';
          win.setTimeout(() => { try { hud.remove(); } catch (e) { /* detached */ } }, reduce ? 0 : 220);
        }, reduce ? 900 : 420);
      } catch (e) { /* cosmetic only */ }
    };

    const __hamunaScan = (els, label, scope, total) => {
      try {
        const doc = document;
        const win = window;
        const host = doc.body || doc.documentElement;
        if (!host || !els || !els.length) return;
        const reduce = __hamunaReduceMotion(doc);
        const MAX = 12;
        const points = [];
        const tokens = [];
        for (const el of els) {
          if (points.length >= MAX) break;
          let r;
          try { r = el.getBoundingClientRect(); } catch (e) { continue; }
          if (!r || r.width <= 0 || r.height <= 0) continue;
          const cx = Math.round(r.left + r.width / 2);
          const cy = Math.round(r.top + r.height / 2);
          // Elements scrolled out of view have no honest on-screen point.
          if (cx < 0 || cy < 0 || cx > win.innerWidth || cy > win.innerHeight) continue;
          points.push({ x: cx, y: cy, r: r });
          // Identity of what is on screen, for the repeat check below.
          //
          // Three anchors were tried and two were wrong:
          // - geometry: a late font, a sticky header or an accordion expanding
          //   MOVES an element without changing it, so geometry replays the
          //   sweep for nothing;
          // - the DOM path: an unrelated banner inserted at the top renumbers
          //   every following sibling, so the path churns while the readable
          //   set is untouched.
          // What is left is the element POSITION IN THE SCANNED SET plus its
          // own stable identity. A non-interactive insertion changes neither,
          // so it pulses; anything that actually changes what can be acted on
          // changes at least one of them, so it sweeps.
          //
          // Deliberately NOT the element text: a view counter or a countdown
          // would change the key every second and the repeat check would never
          // fire. Attributes only, and the position covers the rest.
          let ident = '';
          try {
            ident = String(
              el.id
              || el.getAttribute('name')
              || el.getAttribute('aria-label')
              || el.getAttribute('placeholder')
              || ''
            ).replace(/\s+/g, ' ').trim().slice(0, 32);
          } catch (e) { ident = ''; }
          tokens.push(tokens.length + ':' + (el.tagName || '?') + ':' + ident);
        }
        if (!points.length) return;

        // A repeat read of the SAME visible set is already on screen: sweeping
        // it again replays an animation that taught the user nothing. The read
        // still has to be visible, though — otherwise a second read looks like
        // the agent did not move at all. So same-set reads drop to a pulse.
        //
        // Why this is keyed on the element set rather than the URL: an SPA can
        // swap content without a navigation (a feed appending, a dialog
        // opening, a tab switching), and that set change is a real read. The
        // key is per-document, and a real navigation replaces `window`, so it
        // resets by itself; the verb scope is part of it because a different
        // snapshot root really did read something else.
        const key = (scope || '') + '\n' + (total || tokens.length) + '\n' + tokens.join('\n');
        if (key === win.__hamunaLastScanKey) {
          __hamunaScanPulse(doc, label, reduce);
          return;
        }
        win.__hamunaLastScanKey = key;

        // Pacing adapts to how much was read. A fixed per-step delay makes the
        // two ends both wrong: one element lingers for a beat that says
        // nothing, and a full viewport of controls drags on long after the eye
        // has stopped following. Spend a roughly constant time budget instead
        // and clamp each step so neither end degenerates — 1 element lands
        // immediately, 12 stay inside about the same second.
        const n = points.length;
        const stepMs = reduce ? 0 : Math.max(40, Math.min(150, Math.round(840 / n)));
        const holdMs = reduce ? 900 : Math.max(260, Math.min(440, Math.round(1400 / n)));

        const nodes = [];
        const hud = doc.createElement('div');
        hud.setAttribute('data-hamuna-scan', '');
        hud.textContent = label;
        hud.style.cssText = 'position:fixed;left:50%;top:14px;transform:translateX(-50%);'
          + 'pointer-events:none;z-index:2147483647;background:rgba(28,22,18,0.92);color:#fff;'
          + 'font:500 12px/1.4 system-ui,-apple-system,sans-serif;padding:5px 11px;'
          + 'border-radius:9999px;opacity:0;transition:opacity 0.16s ease-out;';
        host.appendChild(hud);
        nodes.push(hud);
        win.requestAnimationFrame(() => { hud.style.opacity = '1'; });

        let i = 0;
        const step = () => {
          if (i >= points.length) {
            win.setTimeout(() => {
              for (const n of nodes) n.style.opacity = '0';
              win.setTimeout(() => {
                for (const n of nodes) { try { n.remove(); } catch (e) { /* detached */ } }
              }, 240);
            }, holdMs);
            return;
          }
          const p = points[i];
          i += 1;
          try { __hamunaCursor(doc, p.x, p.y, reduce); } catch (e) { /* cosmetic */ }
          const box = doc.createElement('div');
          box.setAttribute('data-hamuna-scan', '');
          box.style.cssText = 'position:fixed;pointer-events:none;z-index:2147483646;'
            + 'left:' + (p.r.left - 2) + 'px;top:' + (p.r.top - 2) + 'px;'
            + 'width:' + (p.r.width + 4) + 'px;height:' + (p.r.height + 4) + 'px;'
            + 'border:1.5px solid rgba(79,140,255,0.85);border-radius:5px;'
            + 'background:rgba(79,140,255,0.06);opacity:' + (reduce ? '1' : '0') + ';'
            + 'transition:opacity 0.14s ease-out;';
          host.appendChild(box);
          nodes.push(box);
          if (!reduce) win.requestAnimationFrame(() => { box.style.opacity = '1'; });
          win.setTimeout(step, stepMs);
        };
        step();
      } catch (e) { /* cosmetic only */ }
    };
    window.__hamunaScan = __hamunaScan;
    window.__hamunaPaste = __hamunaPaste;
    window.__hamunaBlocked = __hamunaBlocked;
    window.__hamunaToastElements = __hamunaToastElements;
    window.__hamunaSubmitProblem = __hamunaSubmitProblem;
    window.__hamunaRoots = __hamunaRoots;
    window.__hamunaShadowRoot = __hamunaShadowRoot;
    window.__hamunaCssPathDeep = __hamunaCssPathDeep;
    window.__hamunaVisible = __hamunaVisible;
    window.__hamunaLabel = __hamunaLabel;
    window.__hamunaOwnerWindow = __hamunaOwnerWindow;
    window.__hamunaFileInputCount = __hamunaFileInputCount;
    window.__hamunaFrameDoc = __hamunaFrameDoc;
    window.__hamunaFlash = __hamunaFlash;
    window.__hamunaCursor = __hamunaCursor;
    window.__hamunaReduceMotion = __hamunaReduceMotion;
  }
  return true;
})()
"#;

// ──────────────────────────────────────────────────────────
// Scripts
// ──────────────────────────────────────────────────────────

/// Page title + current URL + whether the document looks loaded.
pub fn page_state_script() -> String {
    format!(
        "{INSTALL_HELPERS} && (() => ({{ title: document.title || '', url: location.href, readyState: document.readyState }}))()"
    )
}

/// Full document HTML. Kept raw — the Node side converts it to markdown.
pub fn document_html_script() -> String {
    format!(
        "{INSTALL_HELPERS} && (() => document.documentElement ? document.documentElement.outerHTML : '')()"
    )
}

/// Content-only HTML for `read`.
///
/// Reading the whole `documentElement` ships ~1.5 MB of scripts, styles and
/// navigation chrome for a single page and then asks the Node side to parse
/// and drop it again. The extraction belongs in the page: pick the content
/// root (`article` / `main` / `[role=main]`, or an explicit `root` selector),
/// clone it, strip non-content subtrees, and return only that.
pub fn read_script(root: &str) -> String {
    let root = js_string(root);
    format!(
        r#"{INSTALL_HELPERS} && (() => {{
  const ROOT = {root};
  const STRIP = 'script,style,noscript,template,svg,canvas,iframe,nav,aside,footer,form,[hidden],[aria-hidden="true"]';
  let el = null;
  if (ROOT) {{
    el = window.__hamunaFindBySelector(ROOT);
    if (!el) throw new Error('Read root matches no element: ' + ROOT);
  }} else {{
    let best = null;
    let bestLen = 0;
    for (const sel of ['article', 'main', '[role=main]']) {{
      let list;
      try {{ list = document.querySelectorAll(sel); }} catch (e) {{ continue; }}
      for (const candidate of list) {{
        if (!window.__hamunaVisible(candidate)) continue;
        const len = (candidate.innerText || '').trim().length;
        if (len > bestLen) {{ best = candidate; bestLen = len; }}
      }}
    }}
    // A tiny "main" (or one that only holds a login box) is worse than body:
    // fall back unless it clearly carries the content.
    el = best && bestLen >= 120 ? best : document.body;
  }}
  if (!el) return '';
  const clone = el.cloneNode(true);
  let noise;
  try {{ noise = clone.querySelectorAll(STRIP); }} catch (e) {{ noise = []; }}
  for (const node of noise) {{
    if (node.parentNode) node.parentNode.removeChild(node);
  }}
  return clone.outerHTML || '';
}})()"#
    )
}

/// In-page condition probe for the `wait` endpoint. The Rust handler polls
/// these expressions itself, so a wait costs one HTTP hop instead of one per
/// tick. Returns a boolean; a missing element / thrown expression is false.
pub fn wait_selector_script(selector: &str) -> String {
    let sel = js_string(selector);
    format!(
        "{INSTALL_HELPERS} && (() => {{ try {{ return !!window.__hamunaFindBySelector({sel}); }} catch (e) {{ return false; }} }})()"
    )
}

/// URL-substring probe for `wait`.
pub fn wait_url_script(substring: &str) -> String {
    let needle = js_string(substring);
    format!("(() => location.href.indexOf({needle}) !== -1)()")
}

/// Arbitrary expression probe for `wait`. Wrapped in `Boolean` so the
/// transport sees a real boolean rather than a truthy object.
pub fn wait_expression_script(expression: &str) -> String {
    format!("Boolean(({expression}))")
}

/// List the page's visible form fields and buttons, each with a CSS selector
/// that resolves to exactly that element.
///
/// WHY THIS EXISTS
/// ---------------
/// The agent can only act on a page through `click --selector` / `fill
/// --selector`, and it cannot invent a selector for a page it has never seen.
/// Text lookup finds buttons — but a textbox has no text to find: its "text"
/// is its value, and an empty textbox has none. So there was no way to say
/// "the 作品描述 box", and every publish flow stalled exactly there.
///
/// This is the discovery primitive: read the fields, pick one by placeholder
/// or label, then act with the returned selector. It is what keeps a
/// publish skill free of hardcoded selectors — the DOM differs per platform
/// and changes without notice, so guessing is guaranteed to rot.
///
/// Only visible elements are listed: an invisible input is one the agent
/// cannot act on, and a page with hundreds of hidden inputs (every framework
/// ships some) would drown the useful ones.
pub fn fields_script() -> String {
    format!(
        "{INSTALL_HELPERS} && (() => {{
  const sel = 'input,textarea,select,[contenteditable],button,a,[role=button],[role=tab]';
  const attr = (el, name) => el.getAttribute(name) || undefined;
  const fields = [];
  // Walk the deep tree, for the same reason `locate` does: a control inside a
  // shadow root is invisible to `document.querySelectorAll`, and a selector
  // handed back from here has to be one `click --selector` can resolve.
  for (const root of window.__hamunaRoots()) {{
    let found;
    try {{ found = root.querySelectorAll(sel); }} catch (e) {{ continue; }}
    for (const el of found) {{
      if (fields.length >= 150) break;
      if (!window.__hamunaVisible(el)) continue;
      const tag = el.tagName.toLowerCase();
      const editable = tag === 'input' || tag === 'textarea' || tag === 'select' || el.isContentEditable;
      const selector = window.__hamunaCssPathDeep(el);
      // A control inside a same-origin frame does have a selector now: the
      // frame element, then the selector inside the frame, joined by the
      // boundary marker. Only a node that cannot be addressed at all (a
      // detached one) has none, and listing it with a selector that resolves
      // somewhere else would send the agent to the wrong control — worse
      // than not listing it.
      if (!selector) continue;
      fields.push({{
        kind: editable ? 'field' : (tag === 'a' ? 'link' : 'button'),
        tag,
        type: attr(el, 'type'),
        placeholder: attr(el, 'placeholder') || attr(el, 'data-placeholder'),
        ariaLabel: attr(el, 'aria-label'),
        name: attr(el, 'name'),
        accept: attr(el, 'accept'),
        text: (el.innerText || el.textContent || '').trim().replace(/\\s+/g, ' ').slice(0, 60),
        selector,
      }});
    }}
  }}
  return {{ count: fields.length, fields }};
}})()"
    )
}

/// List the page's images with a stable index, src, dimensions and alt text.
///
/// WHY THIS EXISTS
/// ---------------
/// The agent needs to *see* a captcha before it can read it, and the only
/// reliable way to get those pixels is in-page: a captcha image URL usually
/// resolves to a different image per cookie, so downloading it from the
/// sidecar would return a picture that does not match what the user sees.
/// The returned `src` is an index into this list, not a URL — see
/// `image_data_script` for how the agent turns it back into bytes.
///
/// `visible` filters out tracking pixels and `display:none` assets that would
/// otherwise waste the agent's attention. Only same-document images are
/// listed; iframes are skipped because `contentDocument` is cross-origin on
/// most login pages, and a cross-origin canvas read would fail anyway.
pub fn document_images_script() -> String {
    format!(
        "{INSTALL_HELPERS} && (() => {{
  const imgs = Array.from(document.images || []);
  const out = [];
  imgs.forEach((img, index) => {{
    const r = img.getBoundingClientRect();
    const st = window.getComputedStyle(img);
    const visible = r.width > 8 && r.height > 8 && st.visibility !== 'hidden' && st.display !== 'none' && st.opacity !== '0';
    if (!visible) return;
    out.push({{
      index,
      src: img.currentSrc || img.src || '',
      alt: (img.alt || '').slice(0, 200),
      width: Math.round(r.width),
      height: Math.round(r.height),
      naturalWidth: img.naturalWidth || 0,
      naturalHeight: img.naturalHeight || 0
    }});
  }});
  return {{ count: out.length, images: out }};
}})()"
    )
}

/// Read one image's pixels into a data URL, by the index `document_images_script`
/// returned. `max_edge` downscales very large images before encoding so the
/// payload stays inside the eval transport — a captcha is tens of pixels, but
/// a hero banner is thousands.
///
/// WHY CANVAS AND NOT `fetch`
/// --------------------------
/// `wrap_eval_script` evaluates a SYNCHRONOUS expression; a returned Promise
/// stringifies to `{}`. Canvas drawing plus `toDataURL` is synchronous, so it
/// fits the existing transport with no change to the shared wrapper. The
/// image must be same-origin (or CORS-enabled) or the canvas is tainted and
/// `toDataURL` throws — that is the correct outcome here: a cross-origin
/// image cannot be trusted to be the captcha anyway.
pub fn image_data_script(index: u32, max_edge: u32) -> String {
    format!(
        "{INSTALL_HELPERS} && (() => {{
  const img = Array.from(document.images || [])[{index}];
  if (!img) throw new Error('No image at that index — call `hamuna browser images` again for the current list');
  if (!img.complete) throw new Error('Image has not finished loading yet');
  const w = img.naturalWidth || 0;
  const h = img.naturalHeight || 0;
  if (!w || !h) throw new Error('Image has no pixel data (broken or blocked src)');
  const scale = Math.min(1, {max_edge} / Math.max(w, h));
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Could not create a 2D canvas context');
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  let url;
  try {{
    url = canvas.toDataURL('image/png');
  }} catch (e) {{
    throw new Error('Image is cross-origin and cannot be read (canvas tainted). Ask the user to look at it instead.');
  }}
  return {{
    dataUrl: url,
    mime: 'image/png',
    width: canvas.width,
    height: canvas.height,
    originalWidth: w,
    originalHeight: h,
    alt: (img.alt || '').slice(0, 200),
    src: (img.currentSrc || img.src || '').slice(0, 500)
  }};
}})()"
    )
}

/// Click an element located by CSS selector or visible text.
///
/// Returns what was clicked PLUS the runner-up candidates, so that a text
/// query matching several controls is visible to the agent instead of being
/// silently resolved to whichever one happened to come first.
///
/// WHY THE EVENT SEQUENCE
/// ----------------------
/// `el.click()` alone fires only `click`. Component libraries built on
/// pointer events — Ant Design, and the byte-dance creator backend in
/// particular — never enter their pressed state and never run the handler,
/// so the call "succeeds" while the page does nothing. The sequence below is
/// the one a real mouse produces: `pointerdown` → `mousedown` → `pointerup` →
/// `mouseup` → `click`, all `composed: true` so they cross shadow boundaries.
/// `el.click()` is used for the final step rather than a synthetic MouseEvent
/// because only it also runs the element's default action.
///
/// Form submits are NOT performed here — a separate `submit` script exists so
/// the CLI can gate that action behind approval.
pub fn click_script(selector: &str, text: &str) -> String {
    let sel = js_string(selector);
    let txt = js_string(text);
    format!(
        "{INSTALL_HELPERS} && (() => {{
  const hit = window.__hamunaLocateDetailed({sel}, {txt});
  const el = hit.el;
  const tag = el.tagName.toLowerCase();
  el.scrollIntoView({{ block: 'center', inline: 'center' }});
  const r = el.getBoundingClientRect();
  const x = r.left + r.width / 2;
  const y = r.top + r.height / 2;
  // The realm the element lives in, not the top one: a control inside a
  // frame must be clicked with events built by that frame, or page code that
  // checks the event against its own constructor sees a stranger. The
  // coordinates stay in the frame viewport, which is the space the frame
  // event reports.
  const view = window.__hamunaOwnerWindow(el);
  const fire = (type, Ctor, buttons) => {{
    let ev;
    try {{
      ev = new Ctor(type, {{ bubbles: true, cancelable: true, composed: true, view: view, clientX: x, clientY: y, button: 0, buttons }});
    }} catch (e) {{
      ev = new view.MouseEvent(type, {{ bubbles: true, cancelable: true, composed: true, view: view, clientX: x, clientY: y, button: 0 }});
    }}
    el.dispatchEvent(ev);
  }};
  const P = view.PointerEvent || view.MouseEvent;
  fire('pointerdown', P, 1);
  fire('mousedown', view.MouseEvent, 1);
  if (typeof el.focus === 'function') {{ try {{ el.focus(); }} catch (e) {{}} }}
  fire('pointerup', P, 0);
  fire('mouseup', view.MouseEvent, 0);
  el.click();
  window.__hamunaFlash(el);
  return {{
    tag,
    label: hit.label,
    id: el.id || undefined,
    selector: window.__hamunaCssPathDeep(el) || undefined,
    matches: hit.matches,
  }};
}})()"
    )
}

/// Capture the page as a PNG data URL.
///
/// WHY THE PAGE RETURNS AN IMAGE AT ALL
/// ------------------------------------
/// This webview's own capture API (WebView2 `CapturePreview`, WKWebView /
/// WebKitGTK take-snapshot) is a GUI-thread call, and this app's sync Tauri
/// command red line exists precisely because blocking that thread freezes
/// the whole WebView. The page can draw itself instead: SVG `foreignObject`
/// rendered onto a canvas is the one in-page path every engine implements.
///
/// `full_page` widens the capture to the whole document. In-page content that
/// cannot be serialised (images from other origins, iframes, video frames)
/// comes back blank — which is why every caller must also have `click-xy` and
/// `snapshot`: a screenshot is evidence, not the only way to see the page.
pub fn screenshot_script(full_page: bool) -> String {
    let full = if full_page { "true" } else { "false" };
    format!(
        r#"(() => {{
  const FULL = {full};
  return (async () => {{
    const de = document.documentElement;
    const w = Math.max(FULL ? de.scrollWidth : window.innerWidth, 1);
    const h = Math.max(FULL ? de.scrollHeight : window.innerHeight, 1);
    const maxPx = 8000;
    if (w > maxPx || h > maxPx) throw new Error('Page is ' + w + 'x' + h + ' px; the screenshot ceiling is ' + maxPx + ' on a side. Capture the viewport instead (omit --all).');
    const clone = de.cloneNode(true);
    // Strip the agent's own visual layer from the capture: the pointer, the
    // ripple, the action outline and the view-scan marks are OUR overlay, and
    // a screenshot the agent reads back (or hands to the user) must show the
    // page, not our annotations on it. They are transient, but a capture taken
    // mid-animation would otherwise bake them in.
    try {{
      for (const n of Array.from(clone.querySelectorAll(
        '[data-hamuna-cursor],[data-hamuna-ripple],[data-hamuna-flash],[data-hamuna-scan]'
      ))) n.remove();
    }} catch (e) {{ /* a detached clone has no querySelector only in exotic engines */ }}
    let css = '';
    try {{
      for (const sheet of Array.from(document.styleSheets)) {{
        try {{
          for (const rule of Array.from(sheet.cssRules)) css += rule.cssText + '\n';
        }} catch (e) {{ /* cross-origin stylesheet: its rules cannot be inlined */ }}
      }}
    }} catch (e) {{ css = ''; }}
    const xmlns = 'http://www.w3.org/1999/xhtml';
    const svg = '<svg xmlns="' + xmlns + '" width="' + w + '" height="' + h + '">'
      + '<foreignObject width="100%" height="100%">'
      + '<div xmlns="' + xmlns + '" style="width:' + w + 'px;height:' + h + 'px;background:#fff">'
      + '<style>' + css.replace(/</g, '&lt;') + '</style>'
      + (clone.querySelector('body') ? clone.querySelector('body').innerHTML : clone.innerHTML)
      + '</div></foreignObject></svg>';
    const img = new Image();
    const loaded = new Promise((resolve, reject) => {{ img.onload = () => resolve(true); img.onerror = () => reject(new Error('The page could not be drawn (foreignObject render failed)')); }});
    img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    await loaded;
    const canvas = document.createElement('canvas');
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not create a 2D canvas context for the screenshot');
    ctx.drawImage(img, 0, 0, w, h);
    let dataUrl = '';
    try {{ dataUrl = canvas.toDataURL('image/png'); }}
    catch (e) {{ throw new Error('The screenshot canvas was tainted: ' + String((e && e.message) || e)); }}
    return {{ dataUrl: dataUrl, canvasWidth: w, canvasHeight: h, fullPage: FULL }};
  }})();
}})()"#
    )
}

/// Click at a viewport point, the way a mouse does.
///
/// WHY A RAW POINT EXISTS
/// ----------------------
/// Every other pointer verb takes an element. Canvas apps (design tools,
/// maps, chart libraries, some editors) expose no element to take — the
/// only thing that exists at a position is a pixel. This is that verb.
///
/// The point is a **client** coordinate: CSS pixels from the viewport's
/// top-left. It is validated against the viewport before anything fires, and
/// the verb reports what the point actually landed on, so a coordinate the
/// agent guessed from a screenshot is checked against the DOM rather than
/// trusted.
pub fn click_xy_script(x: f64, y: f64) -> String {
    format!(
        r#"(() => {{
  const x = {x};
  const y = {y};
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!(x >= 0 && y >= 0 && x < vw && y < vh)) {{
    throw new Error('Point (' + x + ', ' + y + ') is outside the viewport ' + vw + 'x' + vh + ' (client coordinates, CSS px).');
  }}
  const hit = document.elementFromPoint(x, y);
  if (!hit) throw new Error('Nothing is at (' + x + ', ' + y + ')');
  let blocked = '';
  try {{ blocked = window.__hamunaBlocked(hit) || ''; }} catch (e) {{ blocked = ''; }}
  const init = {{ bubbles: true, cancelable: true, composed: true, view: window, clientX: x, clientY: y, screenX: x, screenY: y, button: 0, detail: 1 }};
  const fire = (type, buttons, detail) => {{
    let ev;
    try {{ ev = new PointerEvent(type, Object.assign({{}}, init, {{ buttons: buttons, pointerId: 1, pointerType: 'mouse', isPrimary: true, detail: detail }})); }}
    catch (e) {{ ev = new MouseEvent(type, Object.assign({{}}, init, {{ buttons: buttons, detail: detail }})); }}
    hit.dispatchEvent(ev);
  }};
  fire('pointerdown', 1, 1);
  hit.dispatchEvent(new MouseEvent('mousedown', Object.assign({{}}, init, {{ buttons: 1 }})));
  if (typeof hit.focus === 'function') {{ try {{ hit.focus(); }} catch (e) {{}} }}
  fire('pointerup', 0, 1);
  hit.dispatchEvent(new MouseEvent('mouseup', Object.assign({{}}, init, {{ buttons: 0 }})));
  hit.dispatchEvent(new MouseEvent('click', Object.assign({{}}, init, {{ buttons: 0 }})));
  return {{
    x: x, y: y,
    tag: String(hit.tagName || '').toLowerCase(),
    label: (function () {{ try {{ return window.__hamunaLabel(hit); }} catch (e) {{ return ''; }} }})(),
    selector: (function () {{ try {{ return window.__hamunaCssPathDeep(hit) || undefined; }} catch (e) {{ return undefined; }} }})(),
    blocked: blocked || undefined,
  }};
}})()"#,
        x = x,
        y = y
    )
}

/// Paste plain text and/or HTML into an editable element.
///
/// WHY NOT `fill`
/// --------------
/// `fill` assigns `textContent` / `value`. That is right for a field and wrong
/// for every rich-text editor on the publish path: the editor keeps its own
/// model, never sees a `paste`, and either drops the assignment on its next
/// render or keeps it invisible to the platform's "is this empty" check.
/// A real paste runs the editor's own paste handler, which is exactly what a
/// person would trigger with Cmd/Ctrl+V.
///
/// The element must be an input, textarea or contenteditable — same rule as
/// `fill` — and is hit-tested first, so a paste into a control behind a modal
/// mask fails loudly instead of writing into a hidden box.
pub fn paste_script(selector: &str, text_value: &str, html: Option<&str>) -> String {
    let sel = js_string(selector);
    let plain = js_string(text_value);
    let rich = html.map(js_string).unwrap_or_else(|| "null".to_string());
    format!(
        r#"{INSTALL_HELPERS} && (() => {{
  const el = window.__hamunaLocate({sel}, '');
  if (!(el.tagName || '')) el.focus();
  const tag = String(el.tagName || '').toLowerCase();
  if (!(tag === 'input' || tag === 'textarea' || el.isContentEditable)) {{
    throw new Error('Element is not pasteable (tag=' + tag + '); click or fill targets that are input / textarea / contenteditable.');
  }}
  const before = (tag === 'input' || tag === 'textarea') ? String(el.value || '') : String(el.innerText || '');
  const res = window.__hamunaPaste(el, {plain}, {rich});
  const after = (tag === 'input' || tag === 'textarea') ? String(el.value || '') : String(el.innerText || '');
  return {{
    tag: tag,
    label: window.__hamunaLabel(el),
    selector: window.__hamunaCssPathDeep(el) || undefined,
    pasted: res.pasted,
    insertedPlainText: res.insertedPlainText,
    htmlIgnored: res.htmlIgnored,
    lengthBefore: before.length,
    lengthAfter: after.length,
  }};
}})()"#
    )
}

/// Wheel/drag scrolling at a viewport point.
///
/// Distinct from `scroll_script`: that one finds *a* scroller and moves it by
/// an offset. This one puts the wheel **at** a coordinate, which is the only
/// way to scroll the pane a pointer is over — a two-pane layout (list +
/// preview) has two scrollers and "the largest one" is a guess.
///
/// `mode`:
///   `wheel`       — one trackpad motion of (`dx`, `dy`), same sign convention
///                   as a real wheel (positive dy scrolls down).
///   `wheelTo`     — wheel repeatedly (up to 20 motions) until the target
///                   element is on screen, then stop. Bounded on purpose: an
///                   infinite virtual feed would never reach a fixed element.
///   `drag`        — press at the point, move by (`dx`, `dy`) in 8 steps, release.
pub fn pointer_scroll_script(
    x: f64,
    y: f64,
    mode: &str,
    dx: i64,
    dy: i64,
    selector: &str,
    text: &str,
) -> String {
    let mode = js_string(mode);
    let sel = js_string(selector);
    let txt = js_string(text);
    format!(
        r#"{INSTALL_HELPERS} && (() => {{
  const x = {x};
  const y = {y};
  const dx = {dx};
  const dy = {dy};
  const mode = {mode};
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!(x >= 0 && y >= 0 && x < vw && y < vh)) {{
    throw new Error('Point (' + x + ', ' + y + ') is outside the viewport ' + vw + 'x' + vh + ' (client coordinates, CSS px).');
  }}
  if (mode === 'drag') {{
    const hit = document.elementFromPoint(x, y);
    if (!hit) throw new Error('Nothing is at (' + x + ', ' + y + ')');
    const base = {{ bubbles: true, cancelable: true, composed: true, view: window, clientX: x, clientY: y, button: 0, pointerId: 1, pointerType: 'mouse', isPrimary: true }};
    const fire = (type, cx, cy, buttons) => {{
      let ev;
      try {{ ev = new PointerEvent(type, Object.assign({{}}, base, {{ clientX: cx, clientY: cy, buttons: buttons }})); }}
      catch (e) {{ ev = new MouseEvent(type, Object.assign({{}}, base, {{ clientX: cx, clientY: cy, buttons: buttons }})); }}
      hit.dispatchEvent(ev);
      return ev;
    }};
    fire('pointerdown', x, y, 1);
    hit.dispatchEvent(new MouseEvent('mousedown', Object.assign({{}}, base, {{ clientX: x, clientY: y, buttons: 1 }})));
    const steps = 8;
    for (let i = 1; i <= steps; i += 1) fire('pointermove', x + (dx * i) / steps, y + (dy * i) / steps, 1);
    fire('pointerup', x + dx, y + dy, 0);
    hit.dispatchEvent(new MouseEvent('mouseup', Object.assign({{}}, base, {{ clientX: x + dx, clientY: y + dy, buttons: 0 }})));
    return {{ mode: mode, moved: true, x: x, y: y, dx: dx, dy: dy, tag: String(hit.tagName || '').toLowerCase() }};
  }}
  if (mode === 'wheelTo') {{
    const el = window.__hamunaLocate({sel}, {txt});
    const inView = () => {{
      const r = el.getBoundingClientRect();
      return r.bottom > 0 && r.right > 0 && r.top < vh && r.left < vw && r.width > 0 && r.height > 0;
    }};
    let rounds = 0;
    while (!inView() && rounds < 20) {{
      window.__hamunaWheelAt(x, y, dy);
      rounds += 1;
    }}
    const r = el.getBoundingClientRect();
    return {{
      mode: mode, rounds: rounds, found: inView(),
      top: Math.round(r.top), left: Math.round(r.left),
      label: window.__hamunaLabel(el),
    }};
  }}
  window.__hamunaWheelAt(x, y, dy, dx);
  return {{ mode: mode, moved: true, x: x, y: y, dx: dx, dy: dy }};
}})()"#,
        x = x,
        y = y,
        dx = dx,
        dy = dy,
        mode = mode,
        sel = sel,
        txt = txt
    )
}

/// Fire one keyboard event on an element (or the focused one).
///
/// WHY IT IS A SEPARATE VERB
/// -------------------------
/// A search box that only submits on Enter, a combobox that opens on
/// ArrowDown, a modal that closes on Escape — none of them react to `click`
/// or `fill`, and `eval` cannot synthesize them under the approval policy
/// without the agent quietly becoming a page-mutating escape hatch. This is
/// the narrow, auditable version: one key, optional modifiers, nothing else.
///
/// `key` accepts the names a real keyboard reports (`Enter`, `Tab`, `Escape`,
/// `ArrowDown`, `Backspace`, single characters) and `Modifier+key` forms
/// (`Control+a`, `Shift+Tab`, `Meta+Enter`). An empty `selector`/`text` means
/// "the currently focused element" — the natural target after a `click` on a
/// textbox.
///
/// The events are dispatched on the element and bubble, so page-level
/// listeners see them. `defaultPrevented` on keydown suppresses keypress,
/// matching what a real keyboard does.
pub fn press_script(selector: &str, text: &str, key: &str) -> String {
    let sel = js_string(selector);
    let txt = js_string(text);
    let spec = js_string(key);
    let has_target = !selector.is_empty() || !text.is_empty();
    format!(
        "{INSTALL_HELPERS} && (() => {{
  const spec = {spec};
  const el = {has_target}
    ? window.__hamunaLocate({sel}, {txt})
    : (document.activeElement || document.body);
  const view = window.__hamunaOwnerWindow(el);

  // `Control+a` — the last segment is the key, everything before it is a
  // modifier. Unknown segments are rejected rather than ignored: silently
  // dropping `Cntrl` would send an unmodified key and look like the page
  // ignored the shortcut.
  const parts = String(spec || '').split('+').map((s) => s.trim()).filter(Boolean);
  if (!parts.length) throw new Error('press needs a key (Enter, Tab, Escape, ArrowDown, Control+a, …)');
  const rawKey = parts.pop();
  const mods = {{ alt: false, ctrl: false, meta: false, shift: false }};
  for (const m of parts) {{
    const k = m.toLowerCase();
    if (k === 'alt' || k === 'option') mods.alt = true;
    else if (k === 'ctrl' || k === 'control') mods.ctrl = true;
    else if (k === 'meta' || k === 'cmd' || k === 'command') mods.meta = true;
    else if (k === 'shift') mods.shift = true;
    else throw new Error('Unknown modifier: ' + m + ' (use Control / Shift / Alt / Meta)');
  }}
  const ALIASES = {{
    esc: 'Escape', space: ' ', spacebar: ' ', return: 'Enter',
    del: 'Delete', up: 'ArrowUp', down: 'ArrowDown', left: 'ArrowLeft', right: 'ArrowRight',
    pageup: 'PageUp', pagedown: 'PageDown',
  }};
  const key = ALIASES[rawKey.toLowerCase()] || rawKey;
  // keyCode is what older handlers actually read (`event.which` in jQuery).
  const CODES = {{
    Enter: 13, Tab: 9, Escape: 27, Backspace: 8, Delete: 46,
    ArrowLeft: 37, ArrowUp: 38, ArrowRight: 39, ArrowDown: 40,
    Home: 36, End: 35, PageUp: 33, PageDown: 34, ' ': 32,
  }};
  const keyCode = CODES[key] || (key.length === 1 ? key.toUpperCase().charCodeAt(0) : 0);
  const code = key === ' ' ? 'Space'
    : /^[a-zA-Z]$/.test(key) ? 'Key' + key.toUpperCase()
    : /^[0-9]$/.test(key) ? 'Digit' + key
    : CODES[key] ? key : '';
  const printable = key.length === 1 && !mods.ctrl && !mods.meta && !mods.alt;

  if (typeof el.focus === 'function') {{ try {{ el.focus(); }} catch (e) {{ /* detached */ }} }}
  const fire = (type, charCode) => {{
    const init = {{
      key: key, code: code, keyCode: keyCode, which: keyCode, charCode: charCode || 0,
      altKey: mods.alt, ctrlKey: mods.ctrl, metaKey: mods.meta, shiftKey: mods.shift,
      bubbles: true, cancelable: true, composed: true,
    }};
    let ev;
    try {{ ev = new view.KeyboardEvent(type, init); }}
    catch (e) {{ ev = new KeyboardEvent(type, init); }}
    el.dispatchEvent(ev);
    return ev;
  }};
  const down = fire('keydown', 0);
  // A page that handled keydown (e.g. Enter-to-submit) must not also see a
  // text-producing keypress — real keyboards skip it too.
  if (!down.defaultPrevented && printable) fire('keypress', key.charCodeAt(0));
  fire('keyup', 0);
  if (el !== document.body) window.__hamunaFlash(el);
  return {{
    key: key,
    target: el.tagName.toLowerCase(),
    label: el === document.body ? undefined : window.__hamunaLabel(el),
    selector: el === document.body ? undefined : (window.__hamunaCssPathDeep(el) || undefined),
    defaultPrevented: down.defaultPrevented,
  }};
}})()"
    )
}

/// Choose an option in a native `<select>`.
///
/// A `<select>` cannot be driven with `click`: the real dropdown is OS UI that
/// no synthetic event opens, and the synthetic list items are not rendered in
/// the DOM. Setting `selectedIndex` and dispatching `input` + `change` is the
/// only path React / Vue controlled selects listen to.
///
/// Matching order is value → visible label (exact) → visible label (contains),
/// so both `--value bj` and `--value "北京"` work. Custom dropdowns built from
/// `<div role=option>` are deliberately rejected: they need `click`, and
/// pretending to support them here would pick nothing.
pub fn select_option_script(selector: &str, text: &str, value: &str) -> String {
    let sel = js_string(selector);
    let txt = js_string(text);
    let val = js_string(value);
    format!(
        "{INSTALL_HELPERS} && (() => {{
  const el = window.__hamunaLocate({sel}, {txt});
  const tag = el.tagName.toLowerCase();
  if (tag !== 'select') {{
    throw new Error('Not a native <select> (tag=' + tag + ') — for a custom dropdown run snapshot, then click its option');
  }}
  const want = String({val}).trim();
  if (!want) throw new Error('select needs a value (option value or visible label)');
  const norm = (s) => String(s == null ? '' : s).trim();
  const opts = Array.from(el.options || []);
  let idx = opts.findIndex((o) => norm(o.value) === want);
  if (idx < 0) idx = opts.findIndex((o) => norm(o.text || o.label) === want);
  if (idx < 0) idx = opts.findIndex((o) => norm(o.text || o.label).indexOf(want) !== -1);
  if (idx < 0) {{
    throw new Error('No <option> matches ' + want + '. Options: '
      + opts.slice(0, 20).map((o) => norm(o.text || o.label)).join(' | '));
  }}
  const chosen = opts[idx];
  const view = window.__hamunaOwnerWindow(el);
  el.selectedIndex = idx;
  el.dispatchEvent(new view.Event('input', {{ bubbles: true }}));
  el.dispatchEvent(new view.Event('change', {{ bubbles: true }}));
  window.__hamunaFlash(el);
  return {{
    tag: tag,
    label: window.__hamunaLabel(el),
    value: chosen.value,
    text: norm(chosen.text || chosen.label),
    index: idx,
  }};
}})()"
    )
}

/// Move the pointer onto an element without pressing it.
///
/// Menus, tooltips and reveal-on-hover controls open on `mouseover` /
/// `mouseenter`; `click` skips that state entirely. The sequence fires the
/// bubbling pair and the non-bubbling pair separately (the spec distinguishes
/// them, and component libraries listen to one or the other) followed by a
/// move, which is what dismisses any previously hovered item.
///
/// A hover that opens a timed menu keeps its timer running after the eval
/// returns — the agent should follow with `waitForSelector`, not a fixed
/// sleep, before acting on what appeared.
pub fn hover_script(selector: &str, text: &str) -> String {
    let sel = js_string(selector);
    let txt = js_string(text);
    format!(
        "{INSTALL_HELPERS} && (() => {{
  const el = window.__hamunaLocate({sel}, {txt});
  const c = window.__hamunaCenter(el);
  const view = c.view;
  const P = view.PointerEvent || view.MouseEvent;
  const fire = (type, Ctor, bubbles) => {{
    let ev;
    try {{
      ev = new Ctor(type, {{ bubbles: bubbles, cancelable: true, composed: true, view, clientX: c.x, clientY: c.y, button: 0 }});
    }} catch (e) {{
      ev = new view.MouseEvent(type, {{ bubbles: bubbles, cancelable: true, composed: true, view, clientX: c.x, clientY: c.y }});
    }}
    el.dispatchEvent(ev);
  }};
  fire('pointerover', P, true);
  fire('mouseover', view.MouseEvent, true);
  fire('pointerenter', P, false);
  fire('mouseenter', view.MouseEvent, false);
  fire('pointermove', P, true);
  fire('mousemove', view.MouseEvent, true);
  window.__hamunaFlash(el);
  return {{
    tag: el.tagName.toLowerCase(),
    label: window.__hamunaLabel(el),
    selector: window.__hamunaCssPathDeep(el) || undefined,
  }};
}})()"
    )
}

/// Double-click: two press/release pairs with an advancing `detail` count,
/// followed by a `dblclick`.
///
/// The browser's own `dblclick` is derived from native clicks, so it never
/// appears for synthetic ones; dispatching it explicitly is the only way to
/// drive handlers that listen for it (rename-in-place, expand a row, open a
/// file). `detail` advances 1 → 2 because libraries that count clicks ignore
/// a second click that arrives as `detail: 1`.
pub fn dblclick_script(selector: &str, text: &str) -> String {
    let sel = js_string(selector);
    let txt = js_string(text);
    format!(
        "{INSTALL_HELPERS} && (() => {{
  const el = window.__hamunaLocate({sel}, {txt});
  const c = window.__hamunaPress(el, 1);
  const view = c.view;
  const fire = (type, detail) => {{
    let ev;
    try {{
      ev = new view.MouseEvent(type, {{ bubbles: true, cancelable: true, composed: true, view, clientX: c.x, clientY: c.y, button: 0, detail: detail }});
    }} catch (e) {{
      ev = new view.MouseEvent(type, {{ bubbles: true, cancelable: true, view, clientX: c.x, clientY: c.y, detail: detail }});
    }}
    el.dispatchEvent(ev);
  }};
  fire('click', 1);
  window.__hamunaPress(el, 2);
  fire('click', 2);
  fire('dblclick', 2);
  window.__hamunaFlash(el);
  return {{
    tag: el.tagName.toLowerCase(),
    label: window.__hamunaLabel(el),
    selector: window.__hamunaCssPathDeep(el) || undefined,
  }};
}})()"
    )
}

/// Is the submit control present and actually able to accept a click?
///
/// WHY THIS EXISTS
/// ---------------
/// On Douyin the 发布 button is in the DOM from the start and stays visible
/// through the whole upload. Only the *disabled* state changes, once the
/// media finishes processing. Clicking before that delivers a click the page
/// ignores — and from the outside that is indistinguishable from "publish
/// failed", so the agent either retries blindly or marks a good draft dead.
/// The poll loop needs a cheap, side-effect-free probe it can call repeatedly.
///
/// Returns `found: false` instead of throwing when nothing matches: during an
/// upload the button can legitimately not exist yet, and a thrown error would
/// be reported as "page broken" rather than "not ready".
///
/// `blocked` is the reason string from `__hamunaBlocked` (empty = ready), so
/// the caller can say WHY it gave up instead of just timing out.
pub fn publish_wait_script(selector: &str, text: &str) -> String {
    let sel = js_string(selector);
    let txt = js_string(text);
    format!(
        "{INSTALL_HELPERS} && (() => {{
  // Snapshot the toasts that are on screen BEFORE the click. The verdict
  // probe only trusts toasts that are not in this map — an 「上传成功」 left
  // over from the upload step would otherwise satisfy the success phrase
  // list on its own, with nothing published.
  try {{
    const base = new Map();
    for (const [el, t] of window.__hamunaToastElements()) base.set(el, t);
    window.__hamunaPublishBaseline = base;
  }} catch (e) {{ /* best-effort: verdict falls back to all visible toasts */ }}
  let hit;
  try {{
    hit = window.__hamunaLocateDetailed({sel}, {txt});
  }} catch (e) {{
    return {{ found: false, ready: false, blocked: 'not found', reason: String(e && e.message || e) }};
  }}
  const el = hit.el;
  const base = {{
    found: true,
    label: hit.label,
    selector: window.__hamunaCssPathDeep(el) || undefined,
    url: location.href,
  }};
  // A navigation item (「作品发布」 in the sidebar) is not the publish button.
  // Clicking it lands on the work list — the very URL that proves a publish —
  // without submitting anything. Refuse it outright instead of clicking a
  // control that only looks like a publish button.
  const notSubmit = window.__hamunaSubmitProblem(el);
  if (notSubmit) {{
    return Object.assign(base, {{
      ready: false,
      permanent: true,
      blocked: 'not a submit control (' + notSubmit + ')',
    }});
  }}
  const blocked = window.__hamunaBlocked(el);
  return Object.assign(base, {{ ready: blocked === '', blocked: blocked || undefined }});
}})()"
    )
}

/// What the page is saying after a publish click: its URL, plus the text of
/// anything that looks like a NEW toast / alert.
///
/// WHY THIS EXISTS
/// ---------------
/// `click` reports whether the page changed — and a **failure** toast changes
/// the page just as much as a success one. Douyin answers a bad publish with
/// 请上传图片 / 不支持该格式 and no navigation; under the `changed` verdict
/// alone that reads as a successful publish, and the asset gets marked posted
/// while nothing left the machine. The words are platform policy, so they are
/// judged on the caller's side; this script only hands back the evidence.
///
/// "NEW" is the second half of the same rule: the upload step leaves an
/// 「上传成功」 toast on screen, and a loose success phrase (「成功」) matched it
/// even when the publish click did nothing. `publish_wait_script` snapshots
/// the toast elements it saw before the click (`window.__hamunaPublishBaseline`);
/// anything still in that snapshot with the same text is not evidence from
/// this click and is left out. A reused element whose text changed IS new.
///
/// The selector list is deliberately generic (class contains `toast`, ARIA
/// live regions, `role=alert/status`) rather than a per-platform constant:
/// those are the four conventions every component library uses, and a
/// hardcoded `.semi-toast-content-text` would rot on the next redesign.
pub fn publish_verdict_script() -> String {
    format!(
        "{INSTALL_HELPERS} && (() => {{
  const baseline = window.__hamunaPublishBaseline instanceof Map ? window.__hamunaPublishBaseline : null;
  const toasts = [];
  for (const [el, t] of window.__hamunaToastElements()) {{
    if (baseline && baseline.has(el) && baseline.get(el) === t) continue;
    if (toasts.indexOf(t) === -1) toasts.push(t);
  }}
  return {{ url: location.href, title: document.title || '', toasts }};
}})()"
    )
}

/// The requests the page logged for itself, filtered by `match`.
///
/// WHY THIS EXISTS
/// ---------------
/// Platform UIs round their numbers (`1.2w`) and omit some entirely (Douyin's
/// save count). The exact values live in the JSON the page fetched — there is
/// no way to ask again, because the endpoints are signed per request. So the
/// browser records what the page requested (`BROWSER_INIT_SCRIPT` in
/// `browser.rs`) and this reads that record back.
///
/// `match` is a plain substring test, case-insensitive. It is deliberately not
/// a regex or a JSON path: this runs inside a page the agent does not control,
/// and a malformed pattern would throw where the agent cannot see why.
///
/// The result says `truncated` / `total` instead of silently returning a short
/// list, because "I matched 40 requests" and "there were 400, I kept 40" mean
/// very different things to whoever reads the counts out of them.
pub fn net_log_script(match_pattern: &str, body_index: Option<usize>) -> String {
    let pat = js_string(match_pattern);
    // Bodies never ride along with the list. A page can log 40 responses of up
    // to 2 MB each; returning them all in one payload is the "big JSON over
    // IPC" failure the project already bans. The caller asks for one by index
    // instead, which is a second cheap eval.
    let want = match body_index {
        Some(i) => i.to_string(),
        None => "null".to_string(),
    };
    format!(
        "{INSTALL_HELPERS} && (() => {{
  // A page that was already loading before this build of the shim landed has
  // no log at all. Say so explicitly — an empty list would read as \"this page
  // made no requests\", which is almost never true.
  if (!Array.isArray(window.__hamunaNetLog)) {{
    return {{ recorded: false, entries: [], total: 0, truncated: false, body: null }};
  }}
  const needle = {pat}.toLowerCase();
  const want = {want};
  const all = window.__hamunaNetLog;
  const entries = [];
  let body = null;
  for (let i = 0; i < all.length; i++) {{
    const e = all[i];
    if (!e || typeof e.url !== 'string') continue;
    if (needle && e.url.toLowerCase().indexOf(needle) === -1) continue;
    const pos = entries.length;
    entries.push({{ index: pos, url: e.url, status: e.status || 0, bodyBytes: e.bodyBytes || 0, at: e.at || 0 }});
    if (want !== null && pos === want) body = e.body || '';
  }}
  return {{
    recorded: true,
    entries,
    total: all.length,
    truncated: window.__hamunaNetTruncated === true,
    body
  }};
}})()"
    )
}

/// Cheap fingerprint of "what the agent could act on right now".
///
/// Used to answer the question the click response could not: **did anything
/// actually happen?** Without it the agent gets `clicked` for a click that hit
/// a dead overlay and has no way to tell that from a click that worked, so it
/// keeps clicking — which is how "点发布" turned into eight page reloads.
///
/// Only visible interactive elements are counted: a change confined to a
/// hidden DOM fragment (analytics beacons, preloaded menus) is not an effect
/// the user would see, and counting it would report success for a no-op.
/// Sweep the pointer across the elements a VIEW action just extracted.
///
/// `read` / `snapshot` / `fields` used to leave no trace on the page: the agent
/// quietly took a copy and the user could not tell what had been read. This
/// draws the same set of interactive elements those verbs return, one at a
/// time, so the shape of the agent's view is visible while it happens.
///
/// Fire-and-forget on purpose. `run_script` awaits a value, so the scan is
/// started and returns a tiny acknowledgement immediately — an animation
/// failure must never turn a working extraction into an error.
///
/// `label` is rendered inside the foreign page, so it is deliberately
/// language-neutral and short; the panel's own pill already names the action.
pub fn scan_view_script(limit: u32, scope: &str) -> String {
    format!(
        r#"{INSTALL_HELPERS} && (() => {{
  const SEL = 'a[href],button,input,textarea,select,[role=button],[role=link],[role=tab],[role=checkbox],[role=switch],[role=combobox],[contenteditable],[onclick]';
  const SCOPE = {scope};
  const seen = new Set();
  const els = [];
  let scanned = 0;
  // The uncapped count is part of the repeat key: the drawn list is capped, so
  // without it a page that grows from 12 to 13 controls would look unchanged
  // and a genuinely new read would be suppressed.
  const all = Array.from(document.querySelectorAll(SEL));
  for (const el of all) {{
    if (els.length >= {limit}) break;
    if (seen.has(el)) continue;
    seen.add(el);
    let r;
    try {{ r = el.getBoundingClientRect(); }} catch (e) {{ continue; }}
    if (!r || r.width <= 0 || r.height <= 0) continue;
    if (r.left + r.width / 2 < 0 || r.top + r.height / 2 < 0) continue;
    if (r.left + r.width / 2 > window.innerWidth || r.top + r.height / 2 > window.innerHeight) continue;
    els.push(el);
  }}
  scanned = els.length;
  if (scanned && window.__hamunaScan) window.__hamunaScan(els, 'Agent · ' + scanned, SCOPE, all.length);
  return {{ scanned: scanned }};
}})()"#,
        scope = js_string(scope)
    )
}

pub fn page_snapshot_script() -> String {
    format!(
        "{INSTALL_HELPERS} && (() => {{
  const roots = window.__hamunaRoots();
  let count = 0;
  let digest = 0;
  for (const root of roots) {{
    let found;
    try {{ found = root.querySelectorAll('a,button,input,textarea,select,[role=button],[role=link],[role=tab],[contenteditable],[onclick]'); }} catch (e) {{ continue; }}
    for (const el of found) {{
      if (!window.__hamunaVisible(el)) continue;
      count += 1;
      const label = window.__hamunaLabel(el);
      // djb2 — cheap, stable, and only needs to notice that something moved.
      for (let i = 0; i < label.length; i += 1) {{
        digest = ((digest * 33) ^ label.charCodeAt(i)) | 0;
      }}
      digest = ((digest * 33) ^ 31) | 0;
    }}
  }}
  return {{ url: location.href, title: document.title || '', count, digest }};
}})()"
    )
}

/// A compact, actionable outline of the page: every visible interactive
/// element gets a `@N` ref, and headings / leaf text give enough context to
/// tell the controls apart.
///
/// WHY THIS EXISTS
/// ---------------
/// `read` returns the whole document as markdown — good for reading an
/// article, useless for acting: it says "发布" appears in the text, not which
/// element to click. So the agent guessed with `click --text`, and a guess on
/// a toolbar wrapper hit the wrong node. `fields` covers form controls only.
/// This is the missing "here is what you can act on" view, and the `@N` refs
/// are the stable handles the agent quotes back to `click` / `fill`.
///
/// Viewport-only by default: a full-page dump of a long feed costs thousands
/// of tokens and buries the controls that are actually on screen. `--all`
/// widens it; the trailing `[more: N …]` line tells the agent what it is
/// missing either way.
///
/// Only elements that resolve to a `>>>`-deep selector get a ref — a node
/// inside a cross-origin frame is listed as a boundary marker instead, so the
/// agent never receives a handle that silently resolves to the wrong element.
///
/// `root` narrows the walk to the subtree of one element (a `>>>`-deep
/// selector, so a ref inside an iframe works too). Without it the walk covers
/// the document, every open shadow root and every same-origin frame — on a
/// creator backend that is a whole page of chrome the agent is not acting on.
/// A root that sits outside the current viewport (including one whose box
/// cannot be measured) falls back to the document: `snapshot()` reports the
/// current screen, and swapping a full view for an empty one because the
/// element is off-screen would read as "the page is empty". The header line
/// says `root @N <role> "<name>"`, with the element's whole-page ref when it
/// has one, so the agent can tell which region the refs below belong to.
pub fn snapshot_script(full_page: bool, root: &str) -> String {
    let full = if full_page { "true" } else { "false" };
    let root = js_string(root);
    format!(
        r#"{INSTALL_HELPERS} && (() => {{
  const FULL = {full};
  const ROOT = {root};
  const MAX_NODES = 200;
  const MAX_CHARS = 8000;
  const MAX_VISITED = 5000;
  const INTERACTIVE = 'a,button,input,textarea,select,summary,[role=button],[role=link],[role=tab],[role=checkbox],[role=radio],[role=switch],[role=combobox],[role=menuitem],[role=option],[contenteditable],[onclick]';
  const SKIP = {{ script: 1, style: 1, noscript: 1, template: 1, svg: 1, head: 1, meta: 1, link: 1, option: 1 }};
  const TEXT_TAGS = {{ p: 1, li: 1, td: 1, th: 1, dd: 1, dt: 1, blockquote: 1, figcaption: 1, caption: 1, label: 1, div: 1, span: 1, em: 1, b: 1, strong: 1, small: 1, time: 1 }};

  const lines = [];
  const refs = {{}};
  let chars = 0;
  let refCount = 0;
  let offscreen = 0;
  let visited = 0;
  let truncated = false;

  const clean = (v, max) => String(v == null ? '' : v).replace(/\s+/g, ' ').trim().slice(0, max);
  const q = (v, max) => JSON.stringify(clean(v, max));

  const emit = (line) => {{
    if (lines.length >= MAX_NODES || chars + line.length > MAX_CHARS) {{ truncated = true; return; }}
    lines.push(line);
    chars += line.length + 1;
  }};

  const styleHidden = (el) => {{
    try {{
      const st = window.__hamunaOwnerWindow(el).getComputedStyle(el);
      return st.display === 'none' || st.visibility === 'hidden' || st.opacity === '0';
    }} catch (e) {{ return false; }}
  }};

  const inViewport = (el) => {{
    if (FULL) return true;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    const win = window.__hamunaOwnerWindow(el);
    return r.bottom > 0 && r.top < win.innerHeight && r.right > 0 && r.left < win.innerWidth;
  }};

  const roleOf = (el) => {{
    const tag = el.tagName.toLowerCase();
    const role = String(el.getAttribute('role') || '').toLowerCase();
    if (role) return role;
    if (tag === 'a') return 'link';
    if (tag === 'button' || tag === 'summary') return 'button';
    if (tag === 'select') return 'combobox';
    if (tag === 'textarea') return 'textbox';
    if (el.isContentEditable) return 'editable';
    if (tag === 'input') {{
      const t = String(el.getAttribute('type') || '').toLowerCase();
      if (t === 'checkbox') return 'checkbox';
      if (t === 'radio') return 'radio';
      if (t === 'file') return 'file';
      if (t === 'submit' || t === 'button' || t === 'reset') return 'button';
      return 'textbox';
    }}
    return 'clickable';
  }};

  // The name a human would use to recognize the control. `__hamunaLabel`
  // answers with the VALUE for inputs — empty for the textbox the agent most
  // needs to find — so fields fall back to placeholder / name.
  const nameOf = (el) => {{
    const aria = clean(el.getAttribute('aria-label'), 80);
    if (aria) return aria;
    const tag = el.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea') {{
      const ph = clean(el.getAttribute('placeholder') || el.getAttribute('aria-placeholder'), 80);
      const nm = clean(el.getAttribute('name'), 80);
      const t = String(el.getAttribute('type') || '').toLowerCase();
      if (t === 'checkbox' || t === 'radio' || t === 'file' || t === 'submit' || t === 'button') {{
        return nm || ph || clean(el.value, 80);
      }}
      return ph || nm || clean(el.value, 80);
    }}
    return window.__hamunaLabel(el);
  }};

  const describe = (el) => {{
    const tag = el.tagName.toLowerCase();
    const role = roleOf(el);
    let out = role + ' ' + q(nameOf(el), 80);
    if (tag === 'input' || tag === 'textarea') {{
      if (role === 'checkbox' || role === 'radio') {{
        out += el.checked ? ' checked' : ' unchecked';
      }} else if (role !== 'file') {{
        const v = clean(el.value, 40);
        if (v) out += ' value=' + q(v, 40);
      }}
    }} else if (tag === 'select') {{
      const opt = el.options && el.options[el.selectedIndex];
      out += ' value=' + q(opt ? opt.textContent : '', 40);
    }}
    if (el.disabled === true || el.getAttribute('aria-disabled') === 'true') out += ' disabled';
    return out;
  }};

  // `suppress` = an ancestor already owns this subtree's text (an interactive
  // label, a heading). Without it every button's inner spans would print the
  // same words again, and the budget would be spent on repetition.
  const walk = (el, suppress) => {{
    if (!el || el.nodeType !== 1) return;
    if (visited >= MAX_VISITED) {{ truncated = true; return; }}
    visited += 1;
    const tag = el.tagName.toLowerCase();
    if (SKIP[tag] || el.hidden === true) return;
    if (tag === 'input' && String(el.getAttribute('type') || '').toLowerCase() === 'hidden') return;
    if (styleHidden(el)) return;

    let interactive = false;
    try {{ interactive = el.matches(INTERACTIVE); }} catch (e) {{ interactive = false; }}

    if (interactive) {{
      if (window.__hamunaVisible(el)) {{
        if (!inViewport(el)) {{
          offscreen += 1;
        }} else {{
          const selector = window.__hamunaCssPathDeep(el);
          if (selector) {{
            refCount += 1;
            const ref = '@' + refCount;
            refs[ref] = selector;
            emit(ref + ' ' + describe(el));
          }} else {{
            emit(describe(el));
          }}
        }}
      }}
    }} else if (!suppress) {{
      if (tag === 'img') {{
        const alt = clean(el.getAttribute('alt'), 80);
        if (alt) emit('img ' + q(alt, 80));
      }} else if (/^h[1-6]$/.test(tag)) {{
        const t = clean(el.textContent, 120);
        if (t) emit('heading ' + q(t, 120));
      }} else if (el.children.length === 0 && TEXT_TAGS[tag]) {{
        const t = clean(el.textContent, 120);
        if (t) emit('text ' + q(t, 120));
      }}
    }}

    const childSuppress = suppress || interactive || /^h[1-6]$/.test(tag);

    const shadow = window.__hamunaShadowRoot(el);
    if (shadow) {{
      for (const c of shadow.children) walk(c, childSuppress);
    }}

    if (tag === 'iframe' || tag === 'frame') {{
      const doc = window.__hamunaFrameDoc(el);
      if (doc && doc.documentElement) {{
        walk(doc.documentElement, childSuppress);
      }} else if (window.__hamunaVisible(el)) {{
        emit('[iframe: cross-origin — its content cannot be read]');
      }}
      return;
    }}

    for (const c of el.children) walk(c, childSuppress);
  }};

  // The element a subtree snapshot was scoped to. Unshifted, not emitted: the
  // node budget belongs to the nodes, and the header still tells the agent
  // which region the refs below belong to. Every "cannot scope" path falls
  // back to the whole document *with a note* — silently returning the full
  // page would look like the subtree simply contained everything.
  let rootNote = '';
  if (ROOT) {{
    try {{
      const el = window.__hamunaFindBySelector(ROOT);
      if (!el) {{
        rootNote = '[root ' + ROOT + ' matches no element — showing the whole page]';
      }} else if (!inViewport(el)) {{
        rootNote = '[root ' + ROOT + ' is outside the viewport — showing the whole page]';
      }} else {{
        const selector = window.__hamunaCssPathDeep(el);
        let id = '';
        for (const [ref, sel] of Object.entries(refs)) {{
          if (sel === selector) {{ id = ref; break; }}
        }}
        lines.unshift('root' + (id ? ' ' + id : '') + ' ' + describe(el));
      }}
    }} catch (e) {{ rootNote = '[root ' + ROOT + ' could not be resolved — showing the whole page]'; }}
  }}

  if (document.documentElement) walk(document.documentElement, false);

  const notes = [];
  if (rootNote) notes.push(rootNote);
  if (truncated) notes.push('[truncated at ' + lines.length + ' nodes — act on the refs listed, or narrow the page first]');
  if (offscreen > 0) notes.push('[more: ' + offscreen + ' elements outside the viewport — scroll or pass --all]');
  const body = lines.join('\n') + (notes.length ? '\n' + notes.join('\n') : '');
  return {{
    url: location.href,
    title: document.title || '',
    count: refCount,
    offscreen,
    truncated,
    refs,
    text: 'url ' + location.href + (document.title ? ' — ' + document.title : '') + '\n' + body,
  }};
}})()"#
    )
}

/// Fill an input / textarea / contenteditable element.
///
/// Dispatches `input` and `change` events so frameworks with controlled
/// components (React, Vue) actually register the new value — setting
/// `.value` alone is silently ignored by many of them.
///
/// **A contenteditable has no `value`.** Writing `el.value = …` on a div
/// creates a stray JS property and the page shows nothing — which looks like
/// "the fill silently did nothing". The text of a contenteditable lives in
/// `textContent`, so that is what gets written.
pub fn fill_script(selector: &str, text: &str, value: &str) -> String {
    let sel = js_string(selector);
    let txt = js_string(text);
    let val = js_string(value);
    format!(
        "{INSTALL_HELPERS} && (() => {{
  const el = window.__hamunaLocate({sel}, {txt});
  const tag = el.tagName.toLowerCase();
  const isEditable = tag === 'input' || tag === 'textarea' || el.isContentEditable;
  if (!isEditable) throw new Error('Element is not fillable (tag=' + tag + ')');
  // The realm the element lives in: a control inside a frame has its value
  // setter and its Event constructor in that frame, not in the top one.
  const view = window.__hamunaOwnerWindow(el);
  if (tag === 'input' || tag === 'textarea') {{
    const proto = tag === 'input' ? view.HTMLInputElement.prototype
      : view.HTMLTextAreaElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value');
    if (setter && setter.set) setter.set.call(el, {val}); else el.value = {val};
  }} else {{
    el.textContent = {val};
  }}
  el.dispatchEvent(new view.Event('input', {{ bubbles: true }}));
  el.dispatchEvent(new view.Event('change', {{ bubbles: true }}));
  window.__hamunaFlash(el);
  return {{ tag, label: window.__hamunaLabel(el) }};
}})()"
    )
}

/// Set a file input's selection from base64 bytes.
///
/// WHY BASE64 AND NOT A URL
/// ------------------------
/// The only channel into the page is `eval_with_callback`'s script string
/// (WebView2 `ExecuteScript` / WKWebView `evaluateJavaScript` both take a
/// string). So the file has to be *inside* the script. That rules out
/// `fetch('hamuna://…')` in the page: several publish targets (Xiaohongshu,
/// Douyin) ship a `connect-src` CSP that rejects custom schemes, and the
/// failure would surface as "upload did nothing" rather than an error.
///
/// Base64 costs 4/3 size and a JS string literal per file. That is acceptable
/// for images (a 5 MB photo becomes ~7 MB of script) and is why video is
/// rejected before it reaches here — see `MAX_UPLOAD_BYTES`.
///
/// `DataTransfer` is the only way to populate `input.files` from script;
/// assigning to `.files` directly is ignored. React-controlled uploaders also
/// need the `change` event dispatched, same reason `fill_script` dispatches
/// `input`/`change`.
///
/// **The new file is APPENDED, not substituted.** `input.files = dt.files`
/// replaces the whole `FileList`, so a fresh `DataTransfer` would drop every
/// image uploaded before this call — and a multi-image publish (Douyin 图文
/// wants up to 12) would silently end up with one. So the existing files are
/// copied into the new `DataTransfer` first.
///
/// Returns `{ selector, name, size, inputCount }` — `inputCount` > 1 means the
/// page has several file inputs and only the located one was touched.
///
/// `mime` comes from the caller (derived from the real file extension), NOT
/// from `input.accept`: `accept` is frequently written as `.png,.jpg` or left
/// empty, and copying that verbatim into `File.type` hands the site an
/// extension where it expects a MIME type — some uploaders reject that.
///
/// `dispatch_change` controls whether the page is notified now. A single file
/// sets it; a multi-file upload passes `false` for every file and runs
/// [`upload_commit_script`] once at the end, so the uploader sees one
/// `change` carrying the whole `FileList` — the same shape a native
/// multi-select produces (and what Douyin's drag-upload expects). Firing
/// `change` per file makes it re-scan and re-upload the growing list.
pub fn upload_script(
    selector: &str,
    text: &str,
    file_name: &str,
    mime: &str,
    base64: &str,
    dispatch_change: bool,
) -> String {
    // Playwright's `set_input_files` (what Easel uses) fires BOTH `input` and
    // `change`. Some uploaders only listen for `input`, so both go out.
    let notify = if dispatch_change {
        "input.dispatchEvent(new view.Event('input', { bubbles: true }));
  input.dispatchEvent(new view.Event('change', { bubbles: true }));"
    } else {
        ""
    };
    let sel = js_string(selector);
    let txt = js_string(text);
    let name = js_string(file_name);
    let mime = js_string(mime);
    let b64 = js_string(base64);
    format!(
        "{INSTALL_HELPERS} && (() => {{
  const el = window.__hamunaLocate({sel}, {txt});
  const tag = el.tagName.toLowerCase();
  const input = tag === 'input' && el.type === 'file'
    ? el
    : el.querySelector && el.querySelector('input[type=file]');
  if (!input) throw new Error('Target is not a file input and contains none (tag=' + tag + ')');

  const bin = atob({b64});
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  // The realm the input lives in: a file input inside a frame needs its File
  // and DataTransfer built there, or the page never sees the selection.
  const view = window.__hamunaOwnerWindow(input);
  const file = new view.File([bytes], {name}, {{ type: {mime} }});

  const dt = new view.DataTransfer();
  // Append: keep the files that were already in the input. A fresh
  // DataTransfer would replace the FileList and drop earlier images.
  if (input.files) Array.from(input.files).forEach((f) => dt.items.add(f));
  dt.items.add(file);
  input.files = dt.files;
  {notify}

  return {{
    selector: {sel} || {txt},
    name: file.name,
    size: file.size,
    inputCount: window.__hamunaFileInputCount()
  }};
}})()"
    )
}

/// Fire `change` on the input after a multi-file upload has attached every
/// file with [`upload_script`] (`dispatch_change = false`).
///
/// This is the commit step of the multi-image path: the page's uploader reads
/// `input.files` once, on `change`, so all files must already be in the
/// `FileList` before this runs. Douyin 图文 wants up to 12 images in one pick;
/// notifying per file would make the uploader re-read the growing list.
pub fn upload_commit_script(selector: &str, text: &str) -> String {
    let sel = js_string(selector);
    let txt = js_string(text);
    format!(
        "{INSTALL_HELPERS} && (() => {{
  const el = window.__hamunaLocate({sel}, {txt});
  const tag = el.tagName.toLowerCase();
  const input = tag === 'input' && el.type === 'file'
    ? el
    : el.querySelector && el.querySelector('input[type=file]');
  if (!input) throw new Error('Target is not a file input and contains none (tag=' + tag + ')');
  const view = window.__hamunaOwnerWindow(input);
  const count = input.files ? input.files.length : 0;
  // Must match Playwright set_input_files: both events, or uploaders that
  // listen only for input never see the selection. (No apostrophes in this
  // comment: the single-expression guard cannot tell a comment from code.)
  input.dispatchEvent(new view.Event('input', {{ bubbles: true }}));
  input.dispatchEvent(new view.Event('change', {{ bubbles: true }}));
  return {{
    selector: {sel} || {txt},
    name: count > 0 ? input.files[count - 1].name : '',
    size: count > 0 ? input.files[count - 1].size : 0,
    files: count,
    inputCount: window.__hamunaFileInputCount()
  }};
}})()"
    )
}

/// Open a chunked upload: find the file input and reset the accumulator.
///
/// WHY A SECOND PATH
/// -----------------
/// [`upload_script`] puts the whole file into one JS string literal. That is
/// fine for stills (≤ 12 MiB) and impossible for video: a one-minute clip is
/// 50–200 MB, and one eval carrying that would blow the IPC payload and the
/// webview heap long before the page ever saw it.
///
/// Chunking keeps every eval at the scale the inline path already proves
/// works, and the bytes never leave the machine: the page assembles a `File`
/// from the chunks exactly like the inline path builds one from a single
/// base64 blob.
///
/// The accumulator lives on `window` so the chunks can arrive in separate
/// evals. A navigation wipes it — that is what [`upload_chunk_script`]'s
/// "session was not opened" error is for.
pub fn upload_begin_script(selector: &str, text: &str, file_name: &str, mime: &str) -> String {
    let sel = js_string(selector);
    let txt = js_string(text);
    let name = js_string(file_name);
    let mime = js_string(mime);
    format!(
        "{INSTALL_HELPERS} && (() => {{
  const el = window.__hamunaLocate({sel}, {txt});
  const tag = el.tagName.toLowerCase();
  const input = tag === 'input' && el.type === 'file'
    ? el
    : el.querySelector && el.querySelector('input[type=file]');
  if (!input) throw new Error('Target is not a file input and contains none (tag=' + tag + ')');
  window.__hamunaUpload = {{ chunks: [], name: {name}, mime: {mime} }};
  return {{ selector: {sel} || {txt}, chunks: 0 }};
}})()"
    )
}

/// Append one base64 chunk to the accumulator.
///
/// The chunk is decoded to bytes **immediately**: keeping the base64 string
/// around would make the page hold the file twice (base64 is 4/3 the size of
/// the bytes, and the bytes are what the `File` ends up holding).
pub fn upload_chunk_script(base64: &str) -> String {
    let b64 = js_string(base64);
    format!(
        "(() => {{
  const st = window.__hamunaUpload;
  if (!st) throw new Error('Upload session was not opened (the page navigated?)');
  const bin = atob({b64});
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  st.chunks.push(bytes);
  let size = 0;
  for (const c of st.chunks) size += c.length;
  return {{ chunks: st.chunks.length, size }};
}})()"
    )
}

/// Assemble the chunks into one `File` and attach it to the input.
///
/// Same contract as [`upload_script`]: the new file is **appended** to the
/// existing `FileList`, and `input` / `change` are dispatched so the page's
/// own uploader notices.
pub fn upload_finalize_script(selector: &str, text: &str) -> String {
    let sel = js_string(selector);
    let txt = js_string(text);
    format!(
        "{INSTALL_HELPERS} && (() => {{
  const st = window.__hamunaUpload;
  if (!st) throw new Error('Upload session was not opened (the page navigated?)');
  const el = window.__hamunaLocate({sel}, {txt});
  const tag = el.tagName.toLowerCase();
  const input = tag === 'input' && el.type === 'file'
    ? el
    : el.querySelector && el.querySelector('input[type=file]');
  if (!input) throw new Error('Target is not a file input and contains none (tag=' + tag + ')');

  let total = 0;
  for (const c of st.chunks) total += c.length;
  const all = new Uint8Array(total);
  let off = 0;
  for (const c of st.chunks) {{ all.set(c, off); off += c.length; }}
  // The realm the input lives in, same reason as the inline upload path.
  const view = window.__hamunaOwnerWindow(input);
  const file = new view.File([all], st.name, {{ type: st.mime }});
  // 分片已经拼进 file 了，累加器留着只是白占一份内存。
  window.__hamunaUpload = null;

  const dt = new view.DataTransfer();
  if (input.files) Array.from(input.files).forEach((f) => dt.items.add(f));
  dt.items.add(file);
  input.files = dt.files;
  input.dispatchEvent(new view.Event('input', {{ bubbles: true }}));
  input.dispatchEvent(new view.Event('change', {{ bubbles: true }}));

  return {{
    selector: {sel} || {txt},
    name: file.name,
    size: file.size,
    inputCount: window.__hamunaFileInputCount()
  }};
}})()"
    )
}

/// Fill a username/password pair and submit the login form.
///
/// WHY THIS IS ONE SCRIPT AND NOT `fill` + `fill` + `submit`
/// --------------------------------------------------------
/// Splitting it lets the password land in two extra places: the CLI's Bash
/// command string (history, logs) and the agent's own tool-call records. As a
/// single script the password only ever exists in this one eval payload, which
/// is never logged.
///
/// FIELD DETECTION is deliberately heuristic and ordered, because login forms
/// are not standardised:
///   - password: the first visible `input[type=password]`
///   - username: the first visible `input[type=email|tel]`, else an input whose
///     `name`/`id`/`autocomplete` looks like a user field, else the first
///     visible text input preceding the password field in DOM order.
///
/// Returns the discovered metadata so the caller can report what it filled
/// WITHOUT echoing the values. `captcha` tells the agent a challenge exists and
/// it must read the image before submitting, so it can stop here instead of
/// bouncing off a failed submit.
pub fn login_script(user: &str, password: &str) -> String {
    let u = js_string(user);
    let p = js_string(password);
    format!(
        "{INSTALL_HELPERS} && (() => {{
  const visible = (el) => {{
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    const st = window.__hamunaOwnerWindow(el).getComputedStyle(el);
    return st.visibility !== 'hidden' && st.display !== 'none' && st.opacity !== '0';
  }};
  const setValue = (el, value) => {{
    const view = window.__hamunaOwnerWindow(el);
    const proto = el.tagName === 'TEXTAREA' ? view.HTMLTextAreaElement.prototype : view.HTMLInputElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value');
    if (setter && setter.set) setter.set.call(el, value); else el.value = value;
    el.dispatchEvent(new view.Event('input', {{ bubbles: true }}));
    el.dispatchEvent(new view.Event('change', {{ bubbles: true }}));
  }};
  // A login form inside a same-origin frame is a real thing (an embedded
  // account form on some creator backends). Collect the inputs from every
  // tree the page hides one in, not just from the top document.
  const all = [];
  for (const root of window.__hamunaRoots()) {{
    let found;
    try {{ found = root.querySelectorAll('input, textarea'); }} catch (e) {{ continue; }}
    for (const el of found) all.push(el);
  }};
  const passwordEl = all.find((el) => visible(el) && el.type === 'password');
  if (!passwordEl) throw new Error('No visible password field found on this page. Navigate to the login page first.');

  const USER_HINT = /user|email|phone|mobile|account|login|identifier/i;
  const described = (el) => ((el.name || '') + ' ' + (el.id || '') + ' ' + (el.getAttribute('autocomplete') || '') + ' ' + (el.placeholder || ''));
  const candidates = all.filter((el) => visible(el) && (el.tagName === 'TEXTAREA' || el.type === 'text' || el.type === 'email' || el.type === 'tel'));
  const usernameEl =
    candidates.find((el) => el.type === 'email' || el.type === 'tel')
    || candidates.find((el) => USER_HINT.test(described(el)))
    || candidates.find((el) => all.indexOf(el) < all.indexOf(passwordEl));

  if (!usernameEl) throw new Error('No visible username field found — this may be a passwordless or phone-code login.');
  setValue(usernameEl, {u});
  setValue(passwordEl, {p});

  // Captcha detection: a visible image whose alt/src/class/id says captcha, or
  // a visible input named like one. Reported, not solved — the caller decides.
  const CAPTCHA_HINT = /captcha|verify|vcode|checkcode|验证码|認証/i;
  const captchaInput = all.find((el) => visible(el) && CAPTCHA_HINT.test(described(el)));
  const images = [];
  for (const root of window.__hamunaRoots()) {{
    let found;
    try {{ found = root.querySelectorAll('img'); }} catch (e) {{ continue; }}
    for (const el of found) images.push(el);
  }}
  const captchaImage = images.find((img) => visible(img) && CAPTCHA_HINT.test((img.alt || '') + ' ' + (img.id || '') + ' ' + (img.className || '') + ' ' + (img.src || '')));

  return {{
    usernameFilled: {{ tag: usernameEl.tagName.toLowerCase(), type: usernameEl.type || 'text' }},
    passwordFilled: true,
    captcha: Boolean(captchaInput || captchaImage),
    captchaKind: captchaInput && captchaImage ? 'image+input' : captchaImage ? 'image' : captchaInput ? 'input' : 'none'
  }};
}})()"
    )
}

/// Submit a form — either the form containing the target, or the target
/// itself when it IS a form.
///
/// The agent CLI gates this action behind user approval because submitting is
/// an externally-visible side effect (an order, a post, a message).
pub fn submit_script(selector: &str, text: &str) -> String {
    let sel = js_string(selector);
    let txt = js_string(text);
    format!(
        "{INSTALL_HELPERS} && (() => {{
  const el = window.__hamunaLocate({sel}, {txt});
  const tag = el.tagName.toLowerCase();
  let form = null;
  if (tag === 'form') form = el;
  else if (typeof el.form === 'object' && el.form) form = el.form;
  else form = el.closest ? el.closest('form') : null;
  if (!form) throw new Error('No form found for the target element');
  const label = window.__hamunaLabel(el);
  if (typeof form.requestSubmit === 'function') form.requestSubmit();
  else form.submit();
  return {{ submitted: true, label }};
}})()"
    )
}

// ──────────────────────────────────────────────────────────
// Search-engine scripts
// ──────────────────────────────────────────────────────────

/// Installs the search-box finder on `window` exactly once.
///
/// The finder is shared by the three search scripts (probe → type → submit),
/// so the engine's search box is located the same way in all of them: the
/// engine's own selectors first, then the generic shapes the engines share.
///
/// It lives on `window` so one script can install it and the next reuse it —
/// but every script installs it first anyway, because a navigation wipes
/// `window` and the next agent command must work on a freshly loaded page.
const INSTALL_SEARCH_HELPER: &str = r#"
(() => {
  if (!window.__hamunaFindSearchInput) {
    const visible = (el) => {
      if (!el) return false;
      const r = el.getBoundingClientRect();
      if (r.width <= 0 || r.height <= 0) return false;
      const st = window.getComputedStyle(el);
      return st.visibility !== 'hidden' && st.display !== 'none';
    };
    window.__hamunaFindSearchInput = (selectors) => {
      let fallback = null;
      for (const sel of selectors) {
        let hits = [];
        try { hits = Array.from(document.querySelectorAll(sel)); } catch (e) { continue; }
        if (!hits.length) continue;
        const shown = hits.filter(visible)[0];
        if (shown) return shown;
        // A hidden box (the engine collapses it in a narrow panel) is still
        // typeable: the events land on it and its form still submits.
        if (!fallback) fallback = hits[0];
      }
      return fallback;
    };
  }
  return true;
})()
"#;

/// Probe: is the engine's search box in the DOM yet?
///
/// The homepage's own scripts render the box, and they are not done when
/// `readyState` says "complete" — so the box itself is what gets waited for.
pub fn search_box_script(input_selectors: &[&str]) -> String {
    let sels = js_string_array(input_selectors);
    format!(
        "{INSTALL_SEARCH_HELPER} && (() => {{
  const el = window.__hamunaFindSearchInput({sels});
  return {{
    found: !!el,
    id: el ? (el.id || undefined) : undefined,
    tag: el ? el.tagName.toLowerCase() : undefined
  }};
}})()"
    )
}

/// Type a query into the engine's search box and press Enter.
///
/// WHY A TYPED QUERY AND NOT A URL
/// ------------------------------
/// Hitting `…/search?q=…` directly is a *cold* request: no referrer, no warm
/// session, and a shape no human browser produces. Search engines answer that
/// with a challenge page, a 429, or an empty result list — it is what their
/// anti-bot measures a scraper by. Typing the query into the homepage's
/// search box is what a person does, and it is what the engine sees as one.
///
/// The value is written through the native setter (like `fill_script`) so a
/// framework-controlled box registers it, and the `input` / `change` events
/// are dispatched for the same reason.
///
/// Enter is dispatched as a real `KeyboardEvent` — `keyCode` included,
/// because that is what the engines' own handlers read. Submitting stays a
/// separate script so the caller can check whether the key was enough
/// before forcing a form submit.
pub fn search_type_script(query: &str, input_selectors: &[&str]) -> String {
    let sels = js_string_array(input_selectors);
    let q = js_string(query);
    format!(
        "{INSTALL_SEARCH_HELPER} && (() => {{
  const el = window.__hamunaFindSearchInput({sels});
  if (!el) throw new Error('The search engine page has no search box');
  const tag = el.tagName.toLowerCase();
  if (tag === 'input' || tag === 'textarea') {{
    const proto = tag === 'input' ? window.HTMLInputElement.prototype
      : window.HTMLTextAreaElement.prototype;
    const setter = Object.getOwnPropertyDescriptor(proto, 'value');
    if (setter && setter.set) setter.set.call(el, {q}); else el.value = {q};
  }} else {{
    el.textContent = {q};
  }}
  el.dispatchEvent(new Event('input', {{ bubbles: true }}));
  el.dispatchEvent(new Event('change', {{ bubbles: true }}));
  try {{ el.focus(); }} catch (e) {{ /* focusing is a nicety, not a requirement */ }}
  for (const type of ['keydown', 'keypress', 'keyup']) {{
    el.dispatchEvent(new KeyboardEvent(type, {{
      key: 'Enter', code: 'Enter', keyCode: 13, which: 13, charCode: 13,
      bubbles: true, cancelable: true
    }}));
  }}
  return {{ id: el.id || undefined, tag }};
}})()"
    )
}

/// Submit the search form — the fallback for engines that ignore the Enter
/// key (or a page that swallowed it).
///
/// The form is the engine's own, so the request it sends is the request the
/// engine expects: same fields, same action, same referrer.
pub fn search_submit_script(input_selectors: &[&str]) -> String {
    let sels = js_string_array(input_selectors);
    format!(
        "{INSTALL_SEARCH_HELPER} && (() => {{
  const el = window.__hamunaFindSearchInput({sels});
  if (!el) throw new Error('The search engine page has no search box');
  const form = el.form || (el.closest ? el.closest('form') : null);
  if (form) {{
    if (typeof form.requestSubmit === 'function') form.requestSubmit();
    else form.submit();
    return {{ submitted: 'form' }};
  }}
  // No form to submit: the search button on the page is the only way left.
  const button = document.querySelector('#sb_form_go, button[type=submit], input[type=submit]');
  if (!button) throw new Error('The search box is not in a form and the page has no search button');
  button.click();
  return {{ submitted: 'button' }};
}})()"
    )
}

/// Extract organic search results from a search-engine result page.
///
/// Returns `{ engine, results: [{ title, url, snippet }] }`. The script tries
/// each engine profile in order and stops at the first one that yields
/// results — engine markup changes without notice, and a single hard-coded
/// selector would break silently (an empty result list looks like "no
/// matches" rather than "selector changed").
///
/// The URL is read from the profile's real-URL attribute when present
/// (360 hides the destination behind a `so.com/link?m=…` redirect and keeps
/// the real one in `data-mdurl`). Falling back to the anchor's `href` would
/// hand the agent a redirect it cannot use.
pub fn search_results_script() -> String {
    r#"(function () {
  const text = (el) => el ? (el.innerText || el.textContent || '').trim().replace(/\s+/g, ' ') : '';
  // Bing wraps every result in a click-tracking redirect
  // (`bing.com/ck/a?...&u=a1<base64url>`); the real destination rides in
  // `u`. Handing the agent the tracking URL would give it a link it cannot
  // follow — the redirect only resolves inside a browser session.
  const real = (url) => {
    if (!/^https?:\/\//.test(url || '')) return url;
    const m = url.match(/[?&]u=a1([A-Za-z0-9_\-%.]+)/);
    if (!m) return url;
    try {
      let raw = decodeURIComponent(m[1]).replace(/-/g, '+').replace(/_/g, '/');
      while (raw.length % 4) raw += '=';
      const bin = atob(raw);
      const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
      const decoded = new TextDecoder('utf-8').decode(bytes);
      return /^https?:\/\//.test(decoded) ? decoded : url;
    } catch (e) {
      return url;
    }
  };
  const PROFILES = [
    { engine: 'so360',   container: '.res-list',                       title: 'h3.res-title a',              url: 'a[data-mdurl]',        snippet: '.res-desc, .res-comm-con, .mh-detail' },
    { engine: 'bing',    container: 'li.b_algo',                        title: 'h2 a',                        url: 'h2 a',                 snippet: '.b_caption p' },
    { engine: 'baidu',   container: '#content_left .result, #content_left .c-container', title: 'h3 a',          url: '[mu], a[href]',        snippet: '.c-abstract, [class*=content-right]' },
    { engine: 'ddg',     container: '.result, .web-result',            title: 'a.result__a, h2 a',          url: 'a.result__a, h2 a',    snippet: '.result__snippet' },
    { engine: 'sogou',   container: '.vrwrap, .rb',                    title: 'h3 a, h4 a',                  url: 'h3 a, h4 a',           snippet: '.str-info, .text-layout' },
    { engine: 'generic', container: 'li.result, article.result, div.result', title: 'h2 a, h3 a',             url: 'h2 a, h3 a',           snippet: 'p' }
  ];
  const results = [];
  let engine = null;
  for (const profile of PROFILES) {
    const nodes = Array.from(document.querySelectorAll(profile.container));
    if (!nodes.length) continue;
    const found = [];
    for (const node of nodes) {
      const anchor = node.querySelector(profile.title);
      if (!anchor) continue;
      const title = text(anchor);
      if (!title) continue;
      let url = '';
      const urlHost = node.querySelector(profile.url);
      if (urlHost) {
        const real = urlHost.getAttribute('data-mdurl') || urlHost.getAttribute('mu') || urlHost.getAttribute('href') || '';
        if (/^https?:\/\//.test(real)) url = real;
      }
      if (!url) {
        const href = anchor.getAttribute('href') || '';
        if (/^https?:\/\//.test(href)) url = href;
      }
      if (!url) continue;
      let snippet = text(node.querySelector(profile.snippet));
      if (!snippet) {
        // No dedicated snippet element: take the container text minus the
        // title line, which is always present in some form.
        snippet = text(node).slice(0, 400);
        if (snippet.startsWith(title)) snippet = snippet.slice(title.length).trim();
      }
      found.push({ title: title.slice(0, 300), url: real(url).slice(0, 1000), snippet: snippet.slice(0, 600) });
      if (found.length >= 10) break;
    }
    if (found.length) {
      engine = profile.engine;
      results.push.apply(results, found);
      break;
    }
  }
  return {
    engine: engine,
    count: results.length,
    results: results,
    pageTitle: document.title || '',
    pageUrl: location.href
  };
})()"#
    .to_string()
}

// ──────────────────────────────────────────────────────────
// Scroll
// ──────────────────────────────────────────────────────────

/// JS body of the scroll action.
///
/// The four placeholders are substituted instead of interpolated through
/// `format!`: the script is long and every literal brace in it would have to
/// be escaped — that escape noise is exactly where a script bug hides.
///
/// **Prose in this body must avoid apostrophes and backticks.** The CI guard
/// that checks "is this one expression" scans the raw script text and treats
/// every `'` and `` ` `` as a string delimiter without understanding comments
/// or regex literals. An apostrophe in a comment ("the page's own scroller")
/// opens a phantom literal that runs to the next quote in the file, and the
/// guard then rejects a perfectly good script while pointing at the wrong
/// line. Upgrade path: teach that guard about comments and regex literals,
/// then this restriction can go away.
const SCROLL_SCRIPT_BODY: &str = r#"
(() => {
  const delta = __DELTA__;
  const mode = __MODE__;
  const sel = __SEL__;
  const txt = __TXT__;

  const canScroll = (el) => !!el && (el.scrollHeight - el.clientHeight) > 1;
  const isVisible = (el) => {
    if (!el) return false;
    const r = el.getBoundingClientRect();
    if (r.width <= 0 || r.height <= 0) return false;
    const st = window.__hamunaOwnerWindow(el).getComputedStyle(el);
    return st.visibility !== 'hidden' && st.display !== 'none';
  };
  const visibleArea = (el) => {
    const r = el.getBoundingClientRect();
    // The viewport the element is positioned in: inside a frame that is the
    // frame viewport, and comparing against the top one would score the
    // element as fully visible (or fully clipped) for the wrong reason.
    const win = window.__hamunaOwnerWindow(el);
    const w = Math.max(0, Math.min(r.right, win.innerWidth) - Math.max(r.left, 0));
    const h = Math.max(0, Math.min(r.bottom, win.innerHeight) - Math.max(r.top, 0));
    return w * h;
  };
  const describe = (el) => {
    if (!el) return '';
    const doc = el.ownerDocument || document;
    if (el === doc.scrollingElement || el === doc.documentElement || el === doc.body) {
      return 'document';
    }
    const id = el.id ? '#' + el.id : '';
    let cls = '';
    if (typeof el.className === 'string' && el.className.trim()) {
      cls = '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.');
    }
    return (el.tagName || '?').toLowerCase() + id + cls;
  };
  const scrollerOf = (el) => {
    let node = el.parentElement;
    while (node) {
      if (canScroll(node)) return node;
      node = node.parentElement;
    }
    // The scroller that actually holds the target: inside a frame that is
    // the frame document, not the page around it.
    const doc = el.ownerDocument || document;
    return doc.scrollingElement || doc.documentElement;
  };
  const shape = (scroller, offset, moved, m, target) => ({
    mode: m,
    target: target,
    offset: Math.round(offset),
    moved: Math.round(moved),
    scrollHeight: scroller ? scroller.scrollHeight : 0,
    clientHeight: scroller ? scroller.clientHeight : 0,
    atTop: scroller ? offset <= 1 : true,
    atBottom: scroller ? offset >= scroller.scrollHeight - scroller.clientHeight - 1 : true,
    scrollable: !!scroller
  });

  // An explicit target: bring that element into view.
  if (sel || txt) {
    const el = window.__hamunaLocate(sel, txt);
    const scroller = scrollerOf(el);
    const before = scroller ? scroller.scrollTop : 0;
    el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'instant' });
    const after = scroller ? scroller.scrollTop : 0;
    const out = shape(scroller, after, after - before, 'element', window.__hamunaLabel(el));
    out.rectTop = Math.round(el.getBoundingClientRect().top);
    return out;
  }

  // No target: find the container that actually scrolls. A modern SPA
  // (抖音 / 小红书 creator backends) scrolls an inner box, not the
  // document — scrolling the document there moves nothing at all. The same
  // holds for a page whose content lives inside a frame: the scroller is in
  // the frame document, and the page around it does not move.
  const roots = window.__hamunaRoots();
  let scroller = null;
  for (const root of roots) {
    const rdoc = root.scrollingElement || root.documentElement;
    if (rdoc && canScroll(rdoc)) { scroller = rdoc; break; }
  }
  if (!scroller) {
    let best = null;
    let bestArea = 0;
    for (const root of roots) {
      let all;
      try { all = root.querySelectorAll('*'); } catch (e) { continue; }
      for (let i = 0; i < all.length; i++) {
        const el = all[i];
        if (!canScroll(el) || !isVisible(el)) continue;
        const a = visibleArea(el);
        if (a > bestArea) {
          bestArea = a;
          best = el;
        }
        // A box that fills the viewport is the scroller of the page itself —
        // no need to keep scanning the rest of the tree.
        const win = window.__hamunaOwnerWindow(el);
        if (bestArea >= Math.max(1, win.innerWidth * win.innerHeight) * 0.9) break;
      }
    }
    scroller = best;
  }
  if (!scroller) {
    return shape(null, 0, 0, mode, '');
  }

  // Put the pointer on the surface that is about to move. Without this a
  // scroll is the one visible agent action with no visible cursor: the page
  // jumps and nothing on screen says who moved it.
  try {
    if (window.__hamunaCursor) {
      const sr = scroller.getBoundingClientRect();
      const sw = window.__hamunaOwnerWindow(scroller);
      const px = Math.round(Math.min(Math.max(sr.left + sr.width / 2, 1), sw.innerWidth - 1));
      const py = Math.round(Math.min(Math.max(sr.top + sr.height / 2, 1), sw.innerHeight - 1));
      window.__hamunaCursor(document, px, py, !!window.__hamunaReduceMotion(document));
    }
  } catch (e) { /* cosmetic only */ }

  const before = scroller.scrollTop;
  let wanted = before;
  if (mode === 'top') wanted = 0;
  else if (mode === 'bottom') wanted = scroller.scrollHeight;
  else wanted = before + delta;
  // The instant behavior option overrides the CSS scroll-behavior property.
  // A page that turns on smooth scrolling would otherwise animate the scroll
  // and the offset read back right after would still be the old one.
  scroller.scrollTo({ top: wanted, behavior: 'instant' });
  const after = scroller.scrollTop;
  return shape(scroller, after, after - before, mode, describe(scroller));
})()
"#;

/// Scroll the page, a scrollable container inside it, or an element into view.
///
/// `delta` is a pixel offset (positive scrolls down). `to` jumps to an edge
/// ("top" / "bottom"). A `selector` / `text` target scrolls that element into
/// view instead of moving by an offset.
///
/// **Why the scrolling container is discovered instead of assumed**: a modern
/// SPA scrolls an inner `<div>`, not the document. `window.scrollBy` on such a
/// page moves nothing and the agent sees a successful call that changed
/// nothing. So the script picks the document's scrolling element when it can
/// scroll, and otherwise the largest visible element that actually can.
pub fn scroll_script(delta: i64, to: &str, selector: &str, text: &str) -> String {
    let mode = match to {
        "top" => "\"top\"",
        "bottom" => "\"bottom\"",
        _ => "\"delta\"",
    };
    let body = SCROLL_SCRIPT_BODY
        .replace("__DELTA__", &delta.to_string())
        .replace("__MODE__", mode)
        .replace("__SEL__", &js_string(selector))
        .replace("__TXT__", &js_string(text));
    format!("{INSTALL_HELPERS} && {body}")
}

/// Escape a Rust string as a JS string literal.
fn js_string(value: &str) -> String {
    serde_json::to_string(value).unwrap_or_else(|_| "\"\"".to_string())
}

/// Escape a list of strings as a JS array literal.
fn js_string_array(values: &[&str]) -> String {
    let items: Vec<String> = values.iter().map(|v| js_string(v)).collect();
    format!("[{}]", items.join(", "))
}

// ──────────────────────────────────────────────────────────
// Human-paced pointer path
// ──────────────────────────────────────────────────────────
//
// A synthetic click that fires `pointerdown` → `mouseup` in the same
// millisecond is shaped like nothing a hand does. Two things give it away:
// the cursor never travelled to the target first (no leading `mousemove` /
// `mouseover`, which hover menus and custom dropdowns listen for), and the
// whole press lasts zero time. Sites that watch interaction cadence — the
// douyin creator backend is one — read that pattern as automation and start
// rate-limiting the account.
//
// Every pointer verb now goes through `__hamunaHumanGesture`:
//   1. a multi-step move from where the cursor last was, each step a real
//      `pointermove`/`mousemove`, with a slight bow so the path is not a ruler
//      line,
//   2. a short hover dwell, then over/enter at the target,
//   3. press, a held-down pause, release, then the click,
//   4. a small post-click dwell so the next move starts a believable distance
//      away rather than from the previous click's face.
//
// Where "the cursor last was" comes from: a synthetic event cannot read the
// OS cursor, so the gesture is the source of truth. Its landing point is kept
// on `window`, and a fresh document starts from a fixed off-center corner —
// a straight line out of (0,0) is itself a machine tell.

/// Landing point of the last gesture in this document. A new navigation is a
/// new `window`, so the trail restarts from there.
const CURSOR_KEY: &str = "__hamunaCursor";

/// JS definitions every human-paced gesture opens with.
///
/// The post-click dwell lives here rather than in Rust on purpose: macOS and
/// Windows throttle JS timers in the WebView's hidden collector to about one
/// tick per second, so paying the dwell in the page (under the site's own
/// clock) costs a verb a few hundred milliseconds instead of, worst case, a
/// minute.
fn human_gesture_helpers() -> String {
    format!(
        r#"    const VIEW = window.__hamunaOwnerWindow(el);
    const CURSOR = {cursor_key};
    const rand = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
    const sleep = (ms) => new Promise((resolve) => VIEW.setTimeout(resolve, ms));
    const fire = (target, type, x, y, buttons) => {{
      const init = {{ bubbles: true, cancelable: true, composed: true, view: VIEW, clientX: x, clientY: y, screenX: x, screenY: y, button: 0, buttons: buttons, detail: 1 }};
      let ev;
      try {{
        const isPointer = type.indexOf('pointer') === 0;
        const Ctor = isPointer ? (VIEW.PointerEvent || VIEW.MouseEvent) : VIEW.MouseEvent;
        ev = new Ctor(type, isPointer
          ? Object.assign({{ pointerId: 1, pointerType: 'mouse', isPrimary: true }}, init)
          : init);
      }} catch (e) {{ ev = new VIEW.MouseEvent(type, init); }}
      target.dispatchEvent(ev);
    }};
    const cursorStart = () => {{
      const last = window[CURSOR];
      if (last && isFinite(last.x) && isFinite(last.y)) return last;
      return {{ x: Math.round(VIEW.innerWidth * rand(15, 30) / 100), y: Math.round(VIEW.innerHeight * rand(15, 30) / 100) }};
    }};
    const markCursor = (x, y) => {{ window[CURSOR] = {{ x: x, y: y }}; }};
    // Travel from the last landing to (X, Y) in small steps. The sin*bow arc
    // keeps the path from being a ruler line: both the shape and the per-step
    // timing are things a cadence-watching page can measure.
    const travelTo = async (X, Y) => {{
      const from = cursorStart();
      const dx = X - from.x;
      const dy = Y - from.y;
      const dist = Math.hypot(dx, dy);
      const steps = Math.max(4, Math.min(28, Math.round(dist / rand(24, 48))));
      const bow = rand(-Math.ceil(steps / 3) * 6, Math.ceil(steps / 3) * 6);
      for (let i = 1; i <= steps; i += 1) {{
        const t = i / steps;
        const arc = Math.sin(t * Math.PI) * bow;
        const px = from.x + dx * t + (dy / (dist || 1)) * arc;
        const py = from.y + dy * t - (dx / (dist || 1)) * arc;
        fire(VIEW.document, 'pointermove', px, py, 0);
        fire(VIEW.document, 'mousemove', px, py, 0);
        if (i < steps) await sleep(rand(10, 22));
      }}
    }};
"#,
        cursor_key = js_string(CURSOR_KEY),
    )
}

/// Move the cursor to (x, y) with a human trail. `browser hover` exposes it so
/// a hover menu opens the way it does for a hand, instead of via a lone
/// `mouseover` at coordinates the pointer never actually occupied.
pub fn human_move_script(x: f64, y: f64) -> String {
    format!(
        r#"(() => {{
  const X = {x};
  const Y = {y};
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!(X >= 0 && Y >= 0 && X < vw && Y < vh)) {{
    throw new Error('Point (' + X + ', ' + Y + ') is outside the viewport ' + vw + 'x' + vh + ' (client coordinates, CSS px).');
  }}
  const el = document.elementFromPoint(X, Y) || document.documentElement;
  return (async () => {{
{helpers}
    await travelTo(X, Y);
    markCursor(X, Y);
    return JSON.stringify({{ x: X, y: Y, tag: String(el.tagName || '').toLowerCase() }});
  }})().then((s) => s, (e) => {{ throw e; }});
}})()"#,
        helpers = human_gesture_helpers(),
        x = x,
        y = y
    )
}

/// Full human-paced click on the element `__hamunaLocateDetailed` resolves.
///
/// Returns a JSON *string*: the transport's `wrap_eval_script` stringifies the
/// awaited value, so an object would arrive as `"[object Object]"`.
pub fn human_click_script(selector: &str, text: &str) -> String {
    format!(
        r#"{INSTALL_HELPERS} && (() => {{
  const hit = window.__hamunaLocateDetailed({sel}, {txt});
  const el = hit.el;
  el.scrollIntoView({{ block: 'center', inline: 'center' }});
  return (async () => {{
{helpers}
    const r = el.getBoundingClientRect();
    // Land off dead-center: a hand aiming at a button rarely hits its middle.
    const X = r.left + r.width * rand(38, 62) / 100;
    const Y = r.top + r.height * rand(38, 62) / 100;
    await travelTo(X, Y);
    await sleep(rand(60, 180));
    fire(el, 'pointerover', X, Y, 0);
    fire(el, 'mouseover', X, Y, 0);
    fire(el, 'pointerenter', X, Y, 0);
    fire(el, 'mouseenter', X, Y, 0);
    fire(el, 'pointerdown', X, Y, 1);
    fire(el, 'mousedown', X, Y, 1);
    if (typeof el.focus === 'function') {{ try {{ el.focus(); }} catch (e) {{}} }}
    await sleep(rand(45, 140));
    fire(el, 'pointerup', X, Y, 0);
    fire(el, 'mouseup', X, Y, 0);
    el.click();
    markCursor(X, Y);
    window.__hamunaFlash(el);
    await sleep(rand(120, 320));
    return JSON.stringify({{
      tag: el.tagName.toLowerCase(),
      label: hit.label,
      id: el.id || undefined,
      selector: window.__hamunaCssPathDeep(el) || undefined,
      matches: hit.matches,
    }});
  }})().then((s) => s, (e) => {{ throw e; }});
}})()"#,
        sel = js_string(selector),
        txt = js_string(text),
        helpers = human_gesture_helpers()
    )
}

/// Human-paced click at a viewport point (the canvas-editor verb). Same
/// gesture as `human_click_script`, only the target is found by hit-testing
/// the coordinate — the point is a CSS pixel, so a scroll between snapshot
/// and click lands on a different element, which is why the point is
/// re-hit-tested here and reported back.
pub fn human_click_xy_script(x: f64, y: f64) -> String {
    format!(
        r#"(() => {{
  const X = {x};
  const Y = {y};
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  if (!(X >= 0 && Y >= 0 && X < vw && Y < vh)) {{
    throw new Error('Point (' + X + ', ' + Y + ') is outside the viewport ' + vw + 'x' + vh + ' (client coordinates, CSS px).');
  }}
  const el = document.elementFromPoint(X, Y);
  if (!el) throw new Error('Nothing is at (' + X + ', ' + Y + ')');
  let blocked = '';
  try {{ blocked = window.__hamunaBlocked(el) || ''; }} catch (e) {{ blocked = ''; }}
  return (async () => {{
{helpers}
    await travelTo(X, Y);
    await sleep(rand(60, 180));
    fire(el, 'pointerdown', X, Y, 1);
    fire(el, 'mousedown', X, Y, 1);
    if (typeof el.focus === 'function') {{ try {{ el.focus(); }} catch (e) {{}} }}
    await sleep(rand(45, 140));
    fire(el, 'pointerup', X, Y, 0);
    fire(el, 'mouseup', X, Y, 0);
    fire(el, 'click', X, Y, 0);
    markCursor(X, Y);
    await sleep(rand(120, 320));
    return JSON.stringify({{
      x: X, y: Y,
      tag: String(el.tagName || '').toLowerCase(),
      label: (function () {{ try {{ return window.__hamunaLabel(el); }} catch (e) {{ return ''; }} }})(),
      selector: (function () {{ try {{ return window.__hamunaCssPathDeep(el) || undefined; }} catch (e) {{ return undefined; }} }})(),
      blocked: blocked || undefined,
    }});
  }})().then((s) => s, (e) => {{ throw e; }});
}})()"#,
        helpers = human_gesture_helpers(),
        x = x,
        y = y
    )
}

/// Human-paced hover: travel to the element and stop before pressing.
///
/// The travel is the point — a `mouseover` at coordinates the pointer never
/// occupied wakes hover menus on some sites and looks like a scripted probe on
/// others. Landing off-center matches `human_click_script` so a click that
/// follows a hover does not jump.
pub fn human_hover_script(selector: &str, text: &str) -> String {
    format!(
        r#"{{INSTALL_HELPERS}} && (() => {{
  const hit = window.__hamunaLocateDetailed({sel}, {txt});
  const el = hit.el;
  el.scrollIntoView({{ block: 'center', inline: 'center' }});
  return (async () => {{
{helpers}
    const r = el.getBoundingClientRect();
    const X = r.left + r.width * rand(38, 62) / 100;
    const Y = r.top + r.height * rand(38, 62) / 100;
    await travelTo(X, Y);
    fire(el, 'pointerover', X, Y, 0);
    fire(el, 'mouseover', X, Y, 0);
    fire(el, 'pointerenter', X, Y, 0);
    fire(el, 'mouseenter', X, Y, 0);
    fire(el, 'pointermove', X, Y, 0);
    fire(el, 'mousemove', X, Y, 0);
    markCursor(X, Y);
    await sleep(rand(80, 200));
    return JSON.stringify({{
      tag: el.tagName.toLowerCase(),
      label: hit.label,
      id: el.id || undefined,
      selector: window.__hamunaCssPathDeep(el) || undefined,
      matches: hit.matches,
    }});
  }})().then((s) => s, (e) => {{ throw e; }});
}})()"#,
        sel = js_string(selector),
        txt = js_string(text),
        helpers = human_gesture_helpers()
    )
}

#[cfg(test)]
mod tests {
    use super::*;

    /// The human-paced verbs hand the transport a Promise, so their resolved
    /// value must be a JSON *string* — `wrap_eval_script` does
    /// `JSON.stringify(value)`, and an object would arrive as
    /// `"[object Object]"` with every field silently lost.
    #[test]
    fn human_gesture_scripts_resolve_to_a_string() {
        for script in [
            human_click_script("#publish", ""),
            human_click_xy_script(10.0, 20.0),
            human_hover_script("", "更多"),
            human_move_script(30.0, 40.0),
        ] {
            assert!(
                script.contains("JSON.stringify({"),
                "script must stringify its own result:\n{script}"
            );
            assert!(
                script.contains(".then((s) => s, (e) => { throw e; })"),
                "a rejected inner promise must reach the outer try/catch \
                 (uncaught rejections are dropped on Windows):\n{script}"
            );
        }
    }

    /// The point of the gesture is the trail: a press with no leading move is
    /// exactly the synthetic shape this path exists to avoid.
    #[test]
    fn human_gestures_emit_a_move_trail_before_pressing() {
        // Skip the shared helpers block: it *defines* `fire(…)` with every
        // event name in it, so string order only means anything past it.
        // Each script's own tail: elements are located differently (select, a
        // point, hover), so the trail is checked from that script's first
        // `await travelTo` rather than a shared element-lookup snippet.
        for (script, presses) in [
            (human_click_script("#a", ""), true),
            (human_click_xy_script(5.0, 5.0), true),
            (human_hover_script("#a", ""), false),
        ] {
            let body = &script[script.find("const travelTo = async").expect("body")..];
            if presses {
                let move_at = body.find("fire(VIEW.document, 'mousemove'").expect("move trail");
                let press_at = body.find("fire(el, 'mousedown'").expect("mousedown");
                assert!(move_at < press_at, "mousedown must follow the movetrail");
            } else {
                assert!(!body.contains("fire(el, 'mousedown'"), "hover must not press");
            }
        }
    }

    #[test]
    fn human_click_script_installs_the_locate_helpers() {
        // `__hamunaLocateDetailed` lives in INSTALL_HELPERS; a fresh document
        // (navigation) has no helpers until a script installs them.
        let script = human_click_script("#a", "");
        assert!(script.starts_with(&INSTALL_HELPERS[..80.min(INSTALL_HELPERS.len())]));
    }

    #[test]
    fn paste_and_pointer_scroll_scripts_install_the_locate_helpers() {
        // Same failure mode as human_click: these call `window.__hamunaLocate`
        // and are often the first script to run on a freshly navigated page
        // (qwen-draft opens chat.qwen.ai then pastes straight away), so a
        // missing prefix fails with "window.__hamunaLocate is not a function".
        let prefix = &INSTALL_HELPERS[..80.min(INSTALL_HELPERS.len())];
        assert!(paste_script("#a", "x", None).starts_with(prefix));
        assert!(pointer_scroll_script(1.0, 1.0, "wheelTo", 0, 100, "#a", "").starts_with(prefix));
    }

    #[test]
    fn js_string_escapes_quotes_and_newlines() {
        assert_eq!(js_string("a\"b"), "\"a\\\"b\"");
        assert_eq!(js_string("line1\nline2"), "\"line1\\nline2\"");
    }

    /// The upload script carries the file as a JS string literal, so a base64
    /// payload must not be able to terminate the literal and inject code.
    /// Base64's alphabet has no quote or backslash, but the value is
    /// attacker-adjacent (it comes from a path the agent was told to read), so
    /// it goes through `js_string` like every other interpolated value.
    #[test]
    fn upload_script_embeds_payload_safely() {
        let script = upload_script(
            "input[type=file]",
            "",
            "cover.png",
            "image/png",
            "a\"+alert(1)+\"",
            true,
        );
        assert!(!script.contains("a\"+alert(1)"), "{script}");
        assert!(script.contains(r#"a\"+alert(1)+\""#), "{script}");
    }

    /// A contenteditable has no `value` — writing one creates a stray JS
    /// property and the page shows nothing, which reads as "the fill silently
    /// did nothing". The text of a contenteditable lives in `textContent`.
    #[test]
    fn fill_script_writes_text_content_for_contenteditable() {
        let script = fill_script("", "作品描述", "hello");
        assert!(script.contains("el.textContent ="), "{script}");
        // The input / textarea path must keep using the native value setter —
        // React-controlled inputs ignore a plain `el.value =`.
        assert!(script.contains("setter.set.call(el"), "{script}");
    }

    /// The agent can only act on a page through a selector, and it cannot
    /// invent one. `fields` is the discovery primitive; it must hand back a
    /// selector that resolves to each element.
    #[test]
    fn fields_script_returns_a_selector_per_field() {
        let script = fields_script();
        assert!(script.contains("__hamunaCssPath"), "{script}");
        assert!(script.contains("fields"), "{script}");
        // A publish form's file input is the one thing the agent MUST find.
        assert!(script.contains("input"), "{script}");
    }

    /// The typed query is interpolated into a JS string literal, so a query
    /// that contains a quote must not be able to terminate the literal and
    /// run code of its own in the page.
    #[test]
    fn the_typed_query_cannot_break_out_of_the_js_literal() {
        let script = search_type_script("a\"; alert(1); //", &["#sb_form_q"]);
        // The raw payload must not appear: it would close the literal and
        // turn the rest of the query into code.
        assert!(!script.contains("a\"; alert(1); //"), "{script}");
        assert!(script.contains(r#"a\"; alert(1); //"#), "{script}");
    }

    /// The three search scripts must find the box the same way, or the
    /// probe would report "no search box" for a box the typing script can
    /// actually type into.
    #[test]
    fn every_search_script_uses_the_shared_box_finder() {
        let selectors = ["#sb_form_q", "input[name=q]"];
        for script in [
            search_box_script(&selectors),
            search_type_script("q", &selectors),
            search_submit_script(&selectors),
        ] {
            assert!(script.contains("__hamunaFindSearchInput"), "{script}");
            assert!(script.contains("#sb_form_q"), "{script}");
        }
    }

    /// The Enter key has to be a real key event: the engines' own handlers
    /// read `keyCode`, not just `key`.
    #[test]
    fn the_typed_search_presses_enter() {
        let script = search_type_script("q", &["#sb_form_q"]);
        assert!(script.contains("KeyboardEvent"), "{script}");
        assert!(script.contains("keyCode: 13"), "{script}");
    }

    /// Keys reach pages through `keydown`, but legacy handlers read
    /// `keyCode` / `which`, and Enter-to-submit is the common case this verb
    /// exists for. A script that only sets `key` would look right and do
    /// nothing on exactly those forms.
    #[test]
    fn press_sends_a_real_key_event() {
        let script = press_script("", "", "Enter");
        assert!(script.contains("KeyboardEvent"), "{script}");
        assert!(script.contains("keyCode: keyCode"), "{script}");
        assert!(script.contains("Enter: 13"), "{script}");
        // No target means the focused element, not a page-wide guess.
        assert!(script.contains("document.activeElement"), "{script}");
    }

    /// A double click a page can recognise needs the count to advance; two
    /// plain `click` events with the same detail are what libraries filter
    /// out. `dblclick` itself never comes from synthetic clicks, so it must
    /// be dispatched by name.
    #[test]
    fn dblclick_advances_the_click_count_and_fires_dblclick() {
        let script = dblclick_script("", "Rename");
        assert!(script.contains("__hamunaPress(el, 1)"), "{script}");
        assert!(script.contains("__hamunaPress(el, 2)"), "{script}");
        assert!(script.contains("'dblclick'"), "{script}");
    }

    /// Text lookup finds buttons, but a textbox has no text to find — its
    /// "text" is its value, and an empty textbox has none. Without matching
    /// the placeholder / aria-label there is no way to say "the 作品描述 box".
    #[test]
    fn locate_can_find_a_field_by_its_placeholder() {
        assert!(INSTALL_HELPERS.contains("__hamunaFieldAttrs"), "{INSTALL_HELPERS}");
        assert!(INSTALL_HELPERS.contains("data-placeholder"), "{INSTALL_HELPERS}");
    }

    /// A multi-image publish (Douyin 图文 up to 12) uploads one file per call
    /// into the SAME input. `input.files = dt.files` replaces the FileList, so
    /// a fresh DataTransfer would leave only the last image. The script must
    /// carry the previous files over.
    #[test]
    fn upload_script_appends_instead_of_replacing() {
        let script = upload_script(
            "input[type=file]",
            "",
            "cover.png",
            "image/png",
            "iVBORw0KGgo=",
            false,
        );
        assert!(
            script.contains("Array.from(input.files)"),
            "upload must carry over the files already in the input:\n{script}"
        );
        assert!(
            script.contains("dt.items.add(file)"),
            "upload must add the new file:\n{script}"
        );
    }

    /// A multi-file pick must notify the page ONCE, after every file is in
    /// the `FileList`. Firing `change` per file makes Douyin's drag-upload
    /// re-scan the growing list and can upload earlier images twice.
    #[test]
    fn multi_file_upload_defers_the_single_change_to_commit() {
        let deferred = upload_script(
            "input[type=file]",
            "",
            "1.png",
            "image/png",
            "iVBORw0KGgo=",
            false,
        );
        assert!(!deferred.contains("'change'"), "{deferred}");
        // Appending still happens; only the notification is held back.
        assert!(deferred.contains("dt.items.add(file)"), "{deferred}");

        let commit = upload_commit_script("input[type=file]", "");
        assert_eq!(commit.matches("'change'").count(), 1, "{commit}");
        assert!(commit.contains("input.files.length"), "{commit}");
    }

    #[test]
    fn snapshot_uses_the_exported_shadow_root_helper() {
        // The installer's helpers are locals inside its IIFE; only what is
        // assigned to `window.` survives into the next script. Snapshot called
        // bare `__hamunaShadowRoot` and every snapshot threw "Can't find
        // variable: __hamunaShadowRoot" on a real page (2026-12-22).
        assert!(INSTALL_HELPERS.contains("window.__hamunaShadowRoot = __hamunaShadowRoot;"));
        let script = snapshot_script(false, "");
        assert!(script.contains("window.__hamunaShadowRoot("), "{script}");
        assert!(!script.contains("const shadow = __hamunaShadowRoot("), "{script}");
    }

    #[test]
    fn read_and_wait_use_the_exported_deep_finder() {
        // `__hamunaFindBySelector` is a local inside INSTALL_HELPERS; scripts
        // run in a separate eval and only see `window.*` exports.
        assert!(INSTALL_HELPERS.contains("window.__hamunaFindBySelector = __hamunaFindBySelector;"));
        assert!(read_script("").contains("window.__hamunaFindBySelector("));
        assert!(wait_selector_script("#a").contains("window.__hamunaFindBySelector("));
    }

    #[test]
    fn action_visuals_ride_the_helper_version() {
        // The pointer + ripple replaced the old flash-only outline, and the
        // keyboard / hover / double-click helpers were added on top of it. A
        // page that still has an older helper version never gets the new
        // functions, because the installer is skipped once the marker
        // matches — so the helpers and the version must move together.
        assert!(INSTALL_HELPERS.contains("window.__hamunaAgentHelpers = 10"));
        assert!(INSTALL_HELPERS.contains("data-hamuna-cursor"));
        assert!(INSTALL_HELPERS.contains("data-hamuna-ripple"));
    }

    #[test]
    fn scripts_are_self_contained_expressions() {
        // Each script must be a single expression — WebView2's ExecuteScript
        // returns the value of the last expression, and the envelope in
        // eval_in_webview embeds the script as `return (<script>)`. A top-level
        // statement (a `;` outside any bracket) would turn that into a syntax
        // error instead of a value.
        for script in [
            page_state_script(),
            page_snapshot_script(),
            snapshot_script(false, ""),
            snapshot_script(true, ""),
            snapshot_script(false, "#panel"),
            document_html_script(),
            read_script(""),
            read_script("#panel >>> article"),
            wait_selector_script("#panel >>> button"),
            fields_script(),
            click_script("button", ""),
            press_script("", "", "Enter"),
            press_script("#q", "", "Control+a"),
            select_option_script("select", "", "bj"),
            hover_script("a", ""),
            dblclick_script("", "Rename"),
            publish_wait_script("button", "发布"),
            publish_verdict_script(),
            fill_script("input", "", "hello"),
            upload_script("input[type=file]", "", "a.png", "image/png", "iVBORw0KGgo=", true),
            upload_commit_script("input[type=file]", ""),
            submit_script("form", ""),
            search_box_script(&["#sb_form_q"]),
            search_type_script("tauri webview", &["#sb_form_q"]),
            search_submit_script(&["#sb_form_q"]),
            search_results_script(),
            scroll_script(300, "", "", ""),
            scroll_script(0, "bottom", "#feed", ""),
        ] {
            assert!(
                script.contains("__hamunaLocate") || script.contains("document"),
                "{script}"
            );
            assert!(
                is_single_expression(&script),
                "script must be one expression:\n{script}"
            );
            // A Promise would serialize to `{}` — the scripts stay synchronous.
            assert!(!script.contains("await"), "{script}");
        }
    }

    /// 2026-12-20 实战：`--text "作品发布"` 命中了侧栏导航链接，点完跳到作品
    /// 列表（= 成功的 URL 证据），页面上残留的「上传成功」toast 又满足成功词
    /// 表 → CLI 报 accepted，视频其实停在草稿箱。三道根因各自钉一条：
    /// 发布前拒绝非提交控件、点击前快照 toast、判词只认新 toast。
    #[test]
    fn publish_guards_navigation_targets_and_stale_toasts() {
        let wait = publish_wait_script("", "作品发布");
        let verdict = publish_verdict_script();
        assert!(wait.contains("window.__hamunaSubmitProblem(el)"), "{wait}");
        assert!(wait.contains("permanent: true"), "{wait}");
        assert!(wait.contains("window.__hamunaPublishBaseline = base"), "{wait}");
        assert!(verdict.contains("window.__hamunaPublishBaseline"), "{verdict}");
        assert!(verdict.contains("baseline.has(el)"), "{verdict}");
        // A navigation item is a link (or inside nav/header) — the helper has
        // to say so for both tags and roles.
        assert!(INSTALL_HELPERS.contains("return 'navigation link'"));
        assert!(INSTALL_HELPERS.contains("role === 'menuitem'"));
    }

    /// The snapshot is the agent's action view: every actionable element must
    /// come back with a ref the next `click` can use, and anything it cannot
    /// reach must say so rather than looking complete.
    #[test]
    fn snapshot_hands_out_refs_and_admits_boundaries() {
        let visible = snapshot_script(false, "");
        assert!(visible.contains("refs[ref] = selector"), "{visible}");
        assert!(visible.contains("outside the viewport"), "{visible}");
        assert!(visible.contains("cross-origin"), "{visible}");
        assert!(visible.contains("const FULL = false"), "{visible}");

        let full = snapshot_script(true, "");
        assert!(full.contains("const FULL = true"), "{full}");
    }

    /// A subtree snapshot has to resolve its root through the SAME deep
    /// finder the verbs use — a top-document `querySelector` would silently
    /// snap the whole page instead whenever the ref points inside a frame or
    /// open shadow root, and the agent would never know it got the wider view.
    #[test]
    fn subtree_snapshot_resolves_its_root_through_the_deep_finder() {
        let scoped = snapshot_script(false, "#panel >>> button");
        assert!(scoped.contains(r##"const ROOT = "#panel >>> button";"##), "{scoped}");
        assert!(scoped.contains("window.__hamunaFindBySelector(ROOT)"), "{scoped}");
        assert!(scoped.contains("if (!inViewport(el))"), "{scoped}");
        // A root that cannot be used must SAY it fell back, not quietly
        // return the whole page as if it were the subtree.
        assert!(scoped.contains("showing the whole page"), "{scoped}");
    }

    #[test]
    fn read_extracts_the_content_root_and_strips_chrome() {
        let auto = read_script("");
        assert!(auto.contains("window.__hamunaFindBySelector(ROOT)"), "{auto}");
        assert!(auto.contains("'article', 'main', '[role=main]'"), "{auto}");
        assert!(auto.contains("script,style,noscript,template,svg,canvas,iframe,nav,aside,footer,form"), "{auto}");
        assert!(auto.contains("clone.outerHTML"), "{auto}");
        assert!(!auto.contains("document.documentElement ? document.documentElement.outerHTML"), "{auto}");

        let scoped = read_script("#panel >>> article");
        assert!(scoped.contains(r##"const ROOT = "#panel >>> article";"##), "{scoped}");
        assert!(scoped.contains("Read root matches no element"), "{scoped}");
    }

    #[test]
    fn wait_probes_return_booleans_for_each_condition_kind() {
        let selector = wait_selector_script("#panel >>> button");
        assert!(selector.contains("window.__hamunaFindBySelector"), "{selector}");
        assert!(selector.contains("catch (e)"), "{selector}");
        let url = wait_url_script("/publish");
        assert!(url.contains("location.href.indexOf"), "{url}");
        let expr = wait_expression_script("document.readyState === 'complete'");
        assert!(expr.contains("Boolean(("), "{expr}");
    }

    /// Is `script` one expression rather than a statement list?
    ///
    /// Walks the text tracking bracket depth and skipping string literals, so
    /// a `;` inside a function body (legal) does not count as a top-level
    /// statement separator (not legal).
    fn is_single_expression(script: &str) -> bool {
        let chars: Vec<char> = script.chars().collect();
        let mut depth = 0i32;
        let mut i = 0;
        while i < chars.len() {
            match chars[i] {
                q @ ('\'' | '"' | '`') => {
                    i += 1;
                    while i < chars.len() {
                        if chars[i] == '\\' {
                            i += 2;
                            continue;
                        }
                        if chars[i] == q {
                            break;
                        }
                        i += 1;
                    }
                    if i >= chars.len() {
                        return false; // unterminated string
                    }
                }
                '(' | '{' | '[' => depth += 1,
                ')' | '}' | ']' => {
                    depth -= 1;
                    if depth < 0 {
                        return false;
                    }
                }
                ';' if depth == 0 => return false,
                _ => {}
            }
            i += 1;
        }
        depth == 0
    }

    #[test]
    fn fill_script_embeds_value_safely() {
        let script = fill_script("input", "", "he said \"hi\"");
        assert!(script.contains("he said \\\"hi\\\""));
    }

    /// The scroll action has to move the container that ACTUALLY scrolls. A
    /// modern SPA (抖音 / 小红书 creator backends) scrolls an inner box, not
    /// the document — scrolling the document there moves nothing while still
    /// reporting success, which is the exact failure the agent cannot see.
    #[test]
    fn scroll_script_finds_the_container_that_can_scroll() {
        let script = scroll_script(300, "", "", "");
        assert!(
            script.contains("scrollHeight - el.clientHeight"),
            "{script}"
        );
        // The document is a candidate, not an assumption: the inner boxes
        // have to be scanned too — and a page whose content lives inside a
        // frame scrolls in the frame document, so every root is a candidate.
        assert!(script.contains("window.__hamunaRoots()"), "{script}");
        assert!(script.contains("scrollingElement"), "{script}");
        assert!(script.contains("querySelectorAll('*')"), "{script}");
    }

    /// A page that sets `scroll-behavior: smooth` animates the scroll, so the
    /// offset read back right afterwards is still the old one and the agent
    /// concludes nothing moved. `behavior: 'instant'` overrides the CSS.
    #[test]
    fn scroll_script_forces_an_instant_scroll() {
        let script = scroll_script(300, "", "", "");
        assert!(script.contains("behavior: 'instant'"), "{script}");
    }

    /// A pixel offset and an edge destination are different things: one moves
    /// by an amount, the other jumps. Mixing them up silently turns
    /// "scroll to the bottom" into "scroll 0 pixels".
    #[test]
    fn scroll_script_keeps_delta_and_destination_apart() {
        assert!(scroll_script(-200, "", "", "").contains("const delta = -200;"));
        assert!(scroll_script(0, "bottom", "", "").contains("const mode = \"bottom\";"));
        assert!(scroll_script(0, "", "", "").contains("const mode = \"delta\";"));
    }

    /// The selector / text target is agent-supplied, so it must not be able to
    /// terminate the JS literal and run code of its own in the page.
    #[test]
    fn scroll_script_embeds_the_target_safely() {
        let script = scroll_script(0, "", "\"; alert(1); //", "");
        assert!(!script.contains("\"); alert(1); //"), "{script}");
        assert!(script.contains("\\\"; alert(1); //"), "{script}");
    }

    /// The chunk payload travels inside a JS string literal, so it must not be
    /// able to terminate the literal and inject code.
    #[test]
    fn upload_chunk_script_embeds_payload_safely() {
        let script = upload_chunk_script("a\"+alert(1)+\"");
        assert!(!script.contains("a\"+alert(1)"), "{script}");
        assert!(script.contains(r#"a\"+alert(1)+\""#), "{script}");
    }

    /// The chunk scripts only work as a sequence: open → chunks → finalize.
    ///
    /// A chunk arriving without an open session (the page navigated between
    /// them) must fail **loudly**. Silently dropping the chunk would produce
    /// a video that is short by exactly the dropped part — and it posts fine.
    #[test]
    fn a_chunk_without_an_open_session_fails_loudly() {
        let chunk = upload_chunk_script("AAAA");
        assert!(chunk.contains("Upload session was not opened"), "{chunk}");
        let finalize = upload_finalize_script("input[type=file]", "");
        assert!(
            finalize.contains("Upload session was not opened"),
            "{finalize}"
        );
    }

    /// The finalize step must APPEND to the existing file list.
    ///
    /// A fresh `DataTransfer` replaces the whole `FileList`, so a
    /// multi-image publish (Douyin 图文 wants up to 12) would silently end up
    /// with only the last file.
    #[test]
    fn upload_finalize_appends_to_the_existing_file_list() {
        let script = upload_finalize_script("input[type=file]", "");
        assert!(script.contains("Array.from(input.files).forEach"), "{script}");
        assert!(script.contains("dt.items.add(file)"), "{script}");
    }

    /// The match pattern is agent-supplied and lands in a JS string literal.
    ///
    /// A quote inside it must be escaped AND the literal must still close, so
    /// the payload stays a string the page only ever compares against a URL.
    #[test]
    fn net_log_script_embeds_the_pattern_safely() {
        let script = net_log_script("\"; alert(1); //", None);
        assert!(
            script.contains(r#"const needle = "\"; alert(1); //".toLowerCase();"#),
            "{script}"
        );
    }

    /// Listing and fetching a body are two different requests.
    ///
    /// A page keeps up to 40 response bodies, each up to 2 MB. Returning them
    /// with the list would put megabytes through one IPC reply (the project's
    /// big-JSON red line). `body_index` therefore decides whether the script
    /// looks a body up at all — `null` means "never touch `e.body`".
    #[test]
    fn net_log_script_only_reads_a_body_when_one_is_asked_for() {
        let list_only = net_log_script("", None);
        assert!(list_only.contains("const want = null;"), "{list_only}");
        // The body is still assigned only behind the index guard, so a null
        // `want` can never match (`pos === null` is false).
        assert!(
            list_only.contains("if (want !== null && pos === want)"),
            "{list_only}"
        );

        let one_body = net_log_script("aweme/post", Some(3));
        assert!(one_body.contains("const want = 3;"), "{one_body}");
    }

    /// A page that loaded before the recorder was installed has no log at all.
    ///
    /// That is NOT the same as "this page fetched nothing", and the agent must
    /// be able to tell them apart — otherwise it concludes the page has no data
    /// and gives up instead of reloading.
    #[test]
    fn net_log_script_reports_a_missing_log_as_not_recorded() {
        let script = net_log_script("", None);
        assert!(
            script.contains("if (!Array.isArray(window.__hamunaNetLog))"),
            "{script}"
        );
        assert!(script.contains("recorded: false"), "{script}");
    }

    /// The begin step must open the accumulator **and** find the input.
    ///
    /// Opening on a page with no file input would let every chunk succeed and
    /// the finalize step fail — three round trips wasted before the error.
    #[test]
    fn upload_begin_requires_a_file_input() {
        let script = upload_begin_script("input[type=file]", "", "a.mp4", "video/mp4");
        assert!(script.contains("Target is not a file input"), "{script}");
        assert!(script.contains("window.__hamunaUpload"), "{script}");
    }

    /// The role engine is injected once per document; the version gate is what
    /// re-installs it after the helper set changes. A page that loaded with the
    /// old block would otherwise be missing `__hamunaFindByRole` forever, and
    /// every `loc=role:` call would fail on exactly the tabs the user keeps
    /// open longest.
    #[test]
    fn helpers_carry_the_role_engine_and_the_bumped_version_gate() {
        assert!(INSTALL_HELPERS.contains("if (window.__hamunaAgentHelpers !== 10)"));
        for name in [
            "__hamunaFindByRole",
            "__hamunaRoleName",
            "__hamunaImplicitRole",
            "__hamunaHitTestPoint",
            "__hamunaWheelAt",
            "__hamunaPaste",
        ] {
            assert!(INSTALL_HELPERS.contains(name), "missing {name}");
        }
        // `[r]` (regex name) is deliberately not implemented; the error has to
        // say so, or the agent reads a parse failure as "wrong role name".
        assert!(INSTALL_HELPERS.contains("is not supported"), "{INSTALL_HELPERS}");
    }

    /// The view scan must be entirely cosmetic and self-limiting.
    ///
    /// A VIEW action (read / snapshot / fields) runs the extraction first and
    /// the scan is fire-and-forget afterwards. Three properties keep that
    /// safe, and each one is a way it could otherwise hurt:
    ///   - every failure is swallowed (`catch`), so an animation cannot turn a
    ///     working extraction into an error;
    ///   - the sweep is capped, so a page with thousands of controls cannot
    ///     make the agent create that many nodes;
    ///   - every node is tagged `data-hamuna-scan`, which is what the
    ///     screenshot script strips so the agent never reads back its own
    ///     annotations.
    ///
    /// A source assertion is the only kind available: the helper is a JS
    /// string injected into the page, and no Rust test can execute it.
    #[test]
    fn the_view_scan_is_bounded_and_stripped_from_screenshots() {
        assert!(INSTALL_HELPERS.contains("window.__hamunaScan = __hamunaScan"));
        assert!(INSTALL_HELPERS.contains("const MAX = 12;"), "{INSTALL_HELPERS}");
        assert!(
            INSTALL_HELPERS.contains("data-hamuna-scan"),
            "the scan's nodes must be tagged so screenshots can strip them"
        );
        for sig in ["const __hamunaScan", "catch (e) { /* cosmetic only */ }"] {
            assert!(INSTALL_HELPERS.contains(sig), "missing {sig}");
        }
        // Pacing must be derived from the element count, not fixed. A fixed
        // per-step delay is wrong at both ends: one element lingers, and a full
        // viewport drags. Both are clamped so neither end degenerates.
        assert!(
            INSTALL_HELPERS.contains("840 / n"),
            "the scan must divide a time budget by the element count"
        );
        assert!(
            INSTALL_HELPERS.contains("Math.max(40, Math.min(150"),
            "the per-step delay must be clamped at both ends"
        );
        // A repeat read of the same visible set must not replay the sweep. It
        // still has to be visible, so it degrades to a pulse instead of
        // disappearing — a second read that shows nothing looks like the agent
        // never moved.
        assert!(
            INSTALL_HELPERS.contains("__hamunaLastScanKey"),
            "the scan must remember the last visible set"
        );
        assert!(
            INSTALL_HELPERS.contains("__hamunaScanPulse"),
            "a repeat read must still show a pulse"
        );
        // The key must include the verb scope: a snapshot aimed at a subtree
        // genuinely read something else, and must sweep again.
        assert!(
            INSTALL_HELPERS.contains("(scope || '')"),
            "the repeat key must include the reading scope"
        );
        // The drawn list is capped, so the uncapped count has to be in the key
        // too — otherwise a page growing from 12 to 13 controls looks unchanged
        // and a genuinely new read would be suppressed.
        assert!(
            INSTALL_HELPERS.contains("(total || tokens.length)"),
            "the repeat key must include the uncapped element count"
        );
        // The anchor is the element POSITION IN THE SCANNED SET plus its stable
        // attributes. Geometry and the DOM path were both tried and both churn
        // for reasons that say nothing about what the agent read: geometry
        // moves on a late font or a sticky header, and a path renumbers when an
        // unrelated banner is inserted above.
        // The token is exactly position + tag + attribute identity. Asserting
        // the line itself is sharper than a negative search for textContent —
        // other helpers legitimately read text, and this one must not.
        assert!(
            INSTALL_HELPERS.contains(
                "tokens.push(tokens.length + ':' + (el.tagName || '?') + ':' + ident)"
            ),
            "the anchor must be position + tag + attribute identity, never element text"
        );
        assert!(
            INSTALL_HELPERS.contains("el.getAttribute('aria-label')"),
            "the anchor must use the element stable attributes"
        );
        // The screenshot must not bake our overlay into the capture.
        assert!(
            screenshot_script(false).contains("[data-hamuna-scan]"),
            "screenshot must strip the view-scan nodes"
        );
    }

    /// The scan script reports how many elements it swept, and sweeps only what
    /// is actually on screen.
    #[test]
    fn scan_view_script_is_bounded_and_viewport_scoped() {
        let script = scan_view_script(12, "read");
        assert!(script.contains("els.length >= 12"), "{script}");
        assert!(script.contains("window.__hamunaScan"), "{script}");
        assert!(script.contains("getBoundingClientRect"), "{script}");
        assert!(script.contains("window.innerWidth"), "{script}");
        assert!(is_single_expression(&script), "{script}");
    }

    /// A coordinate that lands outside the viewport must fail loudly. Clamping
    /// it would click whatever sits at the edge and look like the page ignored
    /// the command.
    #[test]
    fn click_xy_rejects_points_outside_the_viewport() {
        let script = click_xy_script(420.0, 260.0);
        assert!(script.contains("const x = 420"), "{script}");
        assert!(script.contains("const y = 260"), "{script}");
        assert!(script.contains("is outside the viewport"), "{script}");
        // The answer names what the point hit, so a guessed coordinate can be
        // checked against the DOM instead of trusted.
        assert!(script.contains("elementFromPoint"), "{script}");
    }

    /// Paste text and HTML are interpolated into JS string literals; a page
    /// title or HTML snippet containing a quote must not terminate the literal.
    #[test]
    fn paste_script_embeds_text_and_html_safely() {
        let script = paste_script("#title", "a\"; alert(1); //", Some("<p>a\"b</p>"));
        assert!(!script.contains("a\"; alert(1); //"), "{script}");
        assert!(script.contains(r#"a\"; alert(1); //"#), "{script}");
        assert!(!script.contains("<p>a\"b</p>"), "{script}");
        // A real paste event is the whole point: `fill` cannot reach a
        // rich-text editor. The event itself is built by the injected helper.
        assert!(script.contains("__hamunaPaste"), "{script}");
        assert!(INSTALL_HELPERS.contains("ClipboardEvent"), "{INSTALL_HELPERS}");
        assert!(INSTALL_HELPERS.contains("DataTransfer"), "{INSTALL_HELPERS}");
    }

    /// Each mode must do what it says: wheel one motion, wheelTo loop until the
    /// target is on screen, drag press-move-release in steps. A drag that jumps
    /// straight to the end position is read by canvas libs as a single click.
    #[test]
    fn pointer_scroll_modes_differ() {
        let wheel = pointer_scroll_script(10.0, 20.0, "wheel", 0, 300, "", "");
        assert!(wheel.contains("__hamunaWheelAt"), "{wheel}");

        let wheel_to = pointer_scroll_script(10.0, 20.0, "wheelTo", 0, 300, "#chart", "");
        assert!(wheel_to.contains("window.__hamunaLocate"), "{wheel_to}");
        assert!(wheel_to.contains("rounds < 20"), "{wheel_to}");

        let drag = pointer_scroll_script(10.0, 20.0, "drag", -200, 0, "", "");
        assert!(drag.contains("pointerdown"), "{drag}");
        assert!(drag.contains("const steps = 8"), "{drag}");
        assert!(drag.contains("pointerup"), "{drag}");
    }

    /// Screenshot goes page → canvas → data URL in the renderer, then Rust
    /// decodes and writes the PNG. It cannot use a native capture API: the
    /// webview is an OS overlay and capturing the window from the GUI thread
    /// would freeze the UI.
    #[test]
    fn screenshot_renders_to_a_data_url_and_honours_full_page() {
        let viewport = screenshot_script(false);
        assert!(viewport.contains("foreignObject"), "{viewport}");
        assert!(viewport.contains("toDataURL"), "{viewport}");
        assert!(viewport.contains("innerWidth"), "{viewport}");

        let full = screenshot_script(true);
        assert!(full.contains("scrollWidth"), "{full}");
        assert!(full.contains("canvasWidth"), "{full}");
        // A runaway page must not ask the renderer for a 50000 px canvas.
        assert!(full.contains("8000"), "{full}");
    }
}
