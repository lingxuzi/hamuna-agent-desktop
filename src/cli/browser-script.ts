/**
 * `hamuna browser script` — several browser actions in one process.
 *
 * WHY THIS EXISTS
 * ---------------
 * Every other browser verb is one action per model turn: the agent calls
 * `click`, the CLI exits, the model wakes up again to decide the next step.
 * A login + search + open + fill flow therefore costs a dozen turns, and each
 * turn pays a subprocess spawn, an HTTP hop and a model round trip.
 *
 * The script verb inverts that: the agent writes a short async function body
 * and the CLI runs the whole sequence in ONE process, with `top-level await`
 * available. The injected `page` object maps straight onto the existing
 * `browser/*` routes — no new transport, no new endpoint, no new owner model.
 *
 * REFS
 * ----
 * `page.snapshot()` returns the actionable outline and caches its ref map, so
 * the very next `page.click('@3')` resolves without another lookup. A ref is
 * only valid until the next snapshot or navigation; a stale one throws instead
 * of clicking whatever element inherited the number.
 *
 * WHAT IS DELIBERATELY ABSENT
 * ---------------------------
 * `submit`, `publish`, `download`, `image-data` and `login` are not exposed.
 * They are the externally-visible actions with their own approval gates; a
 * script that could reach them would turn "approve this script" into "approve
 * a post to any platform". They stay separate verbs.
 */

/** The CLI's HTTP client shape, injected so this module owns no transport. */
export type BrowserCallApi = (
  route: string,
  body?: Record<string, unknown>,
) => Promise<Record<string, unknown>>;

export interface BrowserScriptOptions {
  /** The script body: top-level `await` allowed, `return` ends the script. */
  code: string;
  /** Whole-script ceiling. */
  timeoutMs: number;
  /** `sessionId` / `workspace` forwarded to every browser/* call. */
  base: Record<string, unknown>;
  callApi: BrowserCallApi;
  /** `--param k=v` values exposed to the script as `params.k` (saved rules). */
  params?: Record<string, unknown>;
  /** stdout line. */
  log: (line: string) => void;
  sleep: (ms: number) => Promise<void>;
}

export interface BrowserScriptResult {
  success: boolean;
  data?: unknown;
  error?: string;
}

type Json = Record<string, unknown>;

/** Poll interval for every wait helper. */
const WAIT_POLL_MS = 250;

/** Extract the response's object payload, or throw the server's error. */
async function callAction(
  callApi: BrowserCallApi,
  route: string,
  payload: Record<string, unknown>,
): Promise<Json> {
  const res = await callApi(route, payload);
  if (res.success === false) {
    throw new Error(`browser ${route}: ${String(res.error ?? 'unknown error')}`);
  }
  const data = res.data;
  return data && typeof data === 'object' && !Array.isArray(data) ? (data as Json) : {};
}

/**
 * Deep-selector existence probe, compiled into one in-page expression.
 *
 * The snapshot's selectors cross shadow roots and same-origin frames with the
 * `>>>` marker, so `document.querySelector` alone would answer `false` for a
 * control that is actually there. This mirrors `__hamunaFindBySelector` on the
 * Rust side (which may not be installed on a freshly loaded page).
 */
function selectorProbeExpression(selector: string): string {
  return `(() => {
  const segs = ${JSON.stringify(selector)}.split('>>>').map((s) => s.trim()).filter(Boolean);
  let root = document;
  let el = null;
  for (const seg of segs) {
    try { el = root.querySelector(seg); } catch (e) { return false; }
    if (!el) return false;
    root = el.shadowRoot || el.contentDocument || null;
    if (!root && seg !== segs[segs.length - 1]) return false;
  }
  return true;
})()`;
}

/**
 * Run the script body and report its result.
 *
 * Wrapped with `new Function` + an async IIFE rather than an ESM dynamic
 * `import`: the CLI is bundled to CJS by esbuild, which rewrites `import()` in
 * ways that break a data-URL module. A Function body is plain code — top-level
 * `await` works because the body is inside `async () => { … }`.
 */
export async function runBrowserScript(opts: BrowserScriptOptions): Promise<BrowserScriptResult> {
  const { callApi, base, log, sleep } = opts;

  // Ref → selector from the most recent snapshot. Replaced (not merged) on
  // every snapshot: refs are numbered per snapshot, and carrying an old map
  // over would let `@3` mean a different element than the outline showed.
  const refs = new Map<string, string>();

  const action = (route: string, payload: Record<string, unknown> = {}) =>
    callAction(callApi, route, { ...base, ...payload });

  function targetPayload(target: unknown): Record<string, unknown> {
    const t = String(target ?? '').trim();
    if (!t) {
      throw new Error(
        'A target is required: a CSS selector, `loc=role:…`, `xpath=…`, `text=visible label`, or an @ref from snapshot().',
      );
    }
    if (/^@\d+$/.test(t)) {
      const selector = refs.get(t);
      if (!selector) {
        throw new Error(
          `${t} is not a ref from the latest snapshot() — call snapshot() again first.`,
        );
      }
      return { selector };
    }
    if (t.startsWith('text=')) return { text: t.slice(5) };
    // Locators the page routes already understand (`loc=role:…`, `xpath=…`,
    // `loc=css:…`) go through unchanged; only an @ref is translated to the
    // CSS path cached from the latest snapshot.
    return { selector: t };
  }

  /** Poll `probe` until it returns true, or fail with `what`. */
  async function waitUntil(probe: () => Promise<boolean>, what: string, timeoutMs: number): Promise<void> {
    const deadline = Date.now() + timeoutMs;
    for (;;) {
      let ok = false;
      try {
        ok = await probe();
      } catch {
        // A navigation mid-wait makes the page eval throw. Treat it as "not
        // yet" — the next poll lands on the new document.
        ok = false;
      }
      if (ok) return;
      if (Date.now() >= deadline) throw new Error(`Timed out after ${timeoutMs}ms waiting for ${what}`);
      await sleep(WAIT_POLL_MS);
    }
  }

  const defaultWaitMs = 15_000;

  const page = {
    /**
     * The actionable outline, with this snapshot's refs cached for
     * `click('@N')`. Prints the outline: that is the point of calling it, and
     * an agent that has to add `console.log(snap.text)` will forget.
     */
    async snapshot(options: { all?: boolean; root?: string } = {}): Promise<Json> {
      // A scoped snapshot walks only `root`'s subtree. Any target form works
      // (`@12`, CSS, `text=`); `@N` resolves through this process's ref map,
      // so the CLI sends the selector the routes already accept.
      const scope = options.root ? targetPayload(options.root) : null;
      if (options.root && scope?.text) {
        log(`(note) snapshot root "${options.root}" is a text target; scoping needs a selector, showing the whole page`);
      }
      const data = await action('browser/snapshot', {
        ...(options.all ? { fullPage: true } : {}),
        ...(scope?.selector ? { root: scope.selector } : {}),
      });
      refs.clear();
      const map = data.refs;
      if (map && typeof map === 'object' && !Array.isArray(map)) {
        for (const [ref, selector] of Object.entries(map as Record<string, unknown>)) {
          if (typeof selector === 'string') refs.set(ref, selector);
        }
      }
      if (typeof data.text === 'string' && data.text.trim()) log(data.text);
      return data;
    },

    /** Page content as markdown (the reading verb). */
    read(): Promise<Json> {
      return action('browser/read');
    },

    /** Visible form fields with selectors. */
    fields(): Promise<Json> {
      return action('browser/fields');
    },

    /** `{title, url, readyState, userWatching, headless}`. */
    status(): Promise<Json> {
      return action('browser/status');
    },

    /** Run one synchronous JS expression in the page. */
    async eval(expression: string | (() => unknown)): Promise<unknown> {
      const expr = typeof expression === 'function' ? `(${expression.toString()})()` : expression;
      const data = await action('browser/eval', { expr });
      return data.result;
    },

    async goto(url: string): Promise<Json> {
      return action('browser/navigate', { url: String(url) });
    },

    async newTab(url: string): Promise<Json> {
      return action('browser/navigate', { url: String(url), newTab: true });
    },

    async click(target: string): Promise<Json> {
      const hit = await action('browser/click', targetPayload(target));
      // A click that changed nothing is the failure mode this verb exists to
      // surface; the payload says whether it did.
      if (hit.changed === false) {
        log(`(warning) click on ${target} did not change the page — it may have missed an element`);
      }
      return hit;
    },

    async fill(target: string, value: string): Promise<Json> {
      return action('browser/fill', { ...targetPayload(target), value: String(value) });
    },

    /**
     * Send one key to the element that currently has focus. The common shape
     * is `fill(...)` then `press('Enter')` — a search box that submits on
     * Enter has no button to click.
     */
    async press(key: string): Promise<Json> {
      const hit = await action('browser/press', { key: String(key) });
      if (hit.defaultPrevented === false) {
        log(`(warning) press ${key}: nothing on the page consumed the key`);
      }
      return hit;
    },

    /** Send one key to a specific target (it is focused first). */
    async pressOn(target: string, key: string): Promise<Json> {
      return action('browser/press', { ...targetPayload(target), key: String(key) });
    },

    /** Pick an option in a native `<select>`, by value or visible label. */
    async selectOption(target: string, value: string): Promise<Json> {
      return action('browser/select-option', { ...targetPayload(target), value: String(value) });
    },

    /** Move the pointer onto a target so hover-only menus open. */
    async hover(target: string): Promise<Json> {
      return action('browser/hover', targetPayload(target));
    },

    /** Double-click a target (rename-in-place, expand, open). */
    async dblclick(target: string): Promise<Json> {
      return action('browser/dblclick', targetPayload(target));
    },

    async scroll(options: {
      /** Trackpad pixels (positive = down). */
      delta?: number;
      /** Wheel notches. */
      down?: number;
      up?: number;
      to?: 'top' | 'bottom';
      selector?: string;
      text?: string;
    }): Promise<Json> {
      return action('browser/scroll', options as Record<string, unknown>);
    },

    async upload(target: string, files: string | string[]): Promise<Json> {
      const list = (Array.isArray(files) ? files : [files]).map(String).filter(Boolean);
      if (!list.length) throw new Error('upload() needs at least one file path');
      return action('browser/upload', {
        ...targetPayload(target),
        ...(list.length === 1 ? { file: list[0] } : { files: list }),
      });
    },

    /**
     * One real mouse click at a viewport point — client coordinates, CSS px
     * from the top-left. For canvas apps, maps and chart canvases that expose
     * no element to target. The result says what the point landed on, so a
     * coordinate guessed from `screenshot()` is checked against the DOM.
     */
    async clickXY(x: number, y: number): Promise<Json> {
      if (typeof x !== 'number' || typeof y !== 'number') {
        throw new Error('clickXY(x, y) needs two numbers (client px from the viewport top-left)');
      }
      return action('browser/click-xy', { x, y });
    },

    /**
     * Paste into an input, textarea or contenteditable the way a person does:
     * one real `paste` event carrying `text` and, when given, `html`. Use this
     * — not `fill` — for rich-text editors on publish pages (抖音's 作品描述,
     * 小红书's title box): `fill` writes `textContent`, which those editors
     * never see.
     */
    async paste(target: string, text: string, options: { html?: string } = {}): Promise<Json> {
      return action('browser/paste', {
        ...targetPayload(target),
        value: String(text ?? ''),
        ...(options.html ? { html: options.html } : {}),
      });
    },

    /**
     * Wheel or drag **at a point** — the pane under that point scrolls.
     *
     * `mode: 'wheel'` (default) does one motion of (`dx`, `dy`) at (x, y).
     * `mode: 'wheelTo'` wheels until the element at `target` is on screen.
     * `mode: 'drag'` presses at (x, y), moves by (`dx`, `dy`), releases
     * (canvas panning).
     */
    async scrollAt(
      x: number,
      y: number,
      options: {
        mode?: 'wheel' | 'wheelTo' | 'drag';
        target?: string;
        dx?: number;
        dy?: number;
      } = {},
    ): Promise<Json> {
      if (typeof x !== 'number' || typeof y !== 'number') {
        throw new Error('scrollAt(x, y, …) needs two numbers (client px from the viewport top-left)');
      }
      const mode = options.mode ?? 'wheel';
      if (mode === 'wheelTo' && !options.target) {
        throw new Error("scrollAt(…, { mode: 'wheelTo' }) needs a target selector or text=");
      }
      return action('browser/scroll-at', {
        x,
        y,
        mode,
        dx: Number(options.dx ?? 0),
        delta: Number(options.dy ?? 0),
        ...(options.target ? targetPayload(options.target) : {}),
      });
    },

    /**
     * Save a PNG of the page (or the whole scrollable document with `all`).
     *
     * Goes through Rust to a workspace-relative path and is then read with the
     * caller's file tools — the bytes never enter the script's return value.
     * Returns `{ path, width, height }`; failed after 15 s with
     * `EGO_PAGE_RENDER_TOO_SLOW`-equivalent text so a giant page says so
     * instead of hanging the whole script.
     */
    async screenshot(options: { all?: boolean; timeout?: number } = {}): Promise<Json> {
      const budget = options.timeout ?? 15_000;
      let timer: ReturnType<typeof setTimeout> | undefined;
      const timeout = new Promise<never>((_, reject) => {
        timer = setTimeout(
          () =>
            reject(
              new Error(
                `screenshot() gave up after ${budget}ms — this page is too heavy to render. ` +
                  'Try snapshot() / read() for the content, or navigate closer to the area you need.',
              ),
            ),
          budget,
        );
      });
      try {
        return await Promise.race([
          action('browser/screenshot', options.all ? { full: true } : {}),
          timeout,
        ]);
      } finally {
        if (timer) clearTimeout(timer);
      }
    },

    async tabs(): Promise<Json> {
      return action('browser/tabs');
    },

    async selectTab(index: number): Promise<Json> {
      return action('browser/select', { tab: Number(index) });
    },

    async waitForSelector(selector: string, options: { timeout?: number } = {}): Promise<void> {
      await waitUntil(
        async () => (await page.eval(selectorProbeExpression(selector))) === true,
        `selector ${selector}`,
        options.timeout ?? defaultWaitMs,
      );
    },

    async waitForURL(substring: string, options: { timeout?: number } = {}): Promise<void> {
      const literal = JSON.stringify(String(substring));
      await waitUntil(
        async () => (await page.eval(`location.href.indexOf(${literal}) !== -1`)) === true,
        `URL containing ${substring}`,
        options.timeout ?? defaultWaitMs,
      );
    },

    async waitForFunction(expression: string, options: { timeout?: number } = {}): Promise<void> {
      await waitUntil(
        async () => Boolean(await page.eval(expression)),
        `expression ${expression}`,
        options.timeout ?? defaultWaitMs,
      );
    },
  };

  const sleepMs = (ms: number) => sleep(Math.max(0, Number(ms) || 0));

  const runner = new Function(
    'page',
    'browser',
    'log',
    'sleep',
    'params',
    `return (async () => {\n${opts.code}\n})()`,
  ) as (
    pageApi: typeof page,
    browserApi: { call: BrowserCallApi; route: string },
    logger: (line: unknown) => void,
    sleeper: (ms: number) => Promise<void>,
    scriptParams: Record<string, unknown>,
  ) => Promise<unknown>;

  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const work = runner(
      page,
      // Escape hatch for a page that needs a verb the SDK does not wrap.
      // Every call goes through the same admin route and the same approval —
      // the script approval already covers it.
      { call: callApi, route: 'browser' },
      (line: unknown) => log(typeof line === 'string' ? line : JSON.stringify(line)),
      sleepMs,
      opts.params ?? {},
    );
    const timeout = new Promise<never>((_, reject) => {
      timer = setTimeout(
        () => reject(new Error(`Script timed out after ${Math.round(opts.timeoutMs / 1000)}s`)),
        opts.timeoutMs,
      );
    });
    const value = await Promise.race([work, timeout]);
    return { success: true, data: value };
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    const stack = err instanceof Error && err.stack ? `\n${err.stack.split('\n').slice(1, 6).join('\n')}` : '';
    return { success: false, error: `${message}${stack}` };
  } finally {
    if (timer) clearTimeout(timer);
  }
}
