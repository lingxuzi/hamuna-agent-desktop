// browser-api.ts — Sidecar-side handlers for the `hamuna browser …` command
// family.
//
// The CLI talks to the Sidecar Admin API (`/api/admin/browser/*`), not to
// Rust directly — the CLI only knows `HAMUNA_PORT`. The Sidecar then calls
// the Rust Management API (`/api/browser/*`), which is the only layer that
// can reach the native child Webview and evaluate scripts in it.
//
// Addressing: every request carries the Chat `sessionId`. The CLI knows it
// from `HAMUNA_SESSION_ID`; the renderer knows it as the Chat's session id.
// The renderer-side tab id stays private to the renderer.

import { managementApi } from '../utils/management-api-client';
import { getSessionEngine } from '../session-engine/selector';
import { recordEmbeddedBrowserOutcome } from '../utils/embedded-browser-quota';
import { htmlToMarkdown } from './html-to-markdown';
import { checkPublishCompliance, isOpsWorkspace } from './ops-compliance';
import {
  getSocialPlatformPublishProfile,
  isPlatformPublishHost,
  isSocialPlatformId,
} from '../../shared/socialPlatforms';

export interface AdminResponse<T = unknown> {
  success: boolean;
  data?: T;
  error?: string;
  hint?: string;
  code?: string;
  suggestion?: string;
  suggestedCommand?: string;
  recoveryHint?: { recoveryCommand?: string; message?: string };
  [key: string]: unknown;
}

export interface BrowserActionPayload {
  /** Chat session that owns the browser. Empty = "whichever browser is open". */
  sessionId?: string;
  url?: string;
  /** CSS selector for the target element. */
  selector?: string;
  /** Visible text of the target element (used when `selector` is empty). */
  text?: string;
  /** Value for `fill`, or the option to pick for `select-option`. */
  value?: string;
  /** Limit a `snapshot` to this element's subtree (`@ref`, CSS, or a text= target). */
  root?: string;
  /** Key for `press`: `Enter`, `Tab`, `ArrowDown`, `Control+a`, … */
  key?: string;
  /** Search query for `search`. */
  query?: string;
  /** Search engine for `search` ("bing" | "360" | "baidu"). Defaults to bing. */
  engine?: string;
  /** Absolute path of the file to put into a file input, for `upload`. */
  file?: string;
  /** Absolute paths for a multi-file `upload` (Douyin 图文 takes up to 12). */
  files?: string[];
  /** Target platform id, for `publish` (e.g. `douyin`). */
  platform?: string;
  /**
   * Asset id being published, for `publish`. Required inside an ops
   * workspace: the server checks `ops/assets/<assetId>.plan.json`'s
   * compliance record before clicking. Ignored in non-ops workspaces.
   */
  assetId?: string;
  /** Username for `login`. Never echoed back or logged. */
  username?: string;
  /** Password for `login`. Never echoed back or logged. */
  password?: string;
  /** Image index (from `images`) for `image-data`. */
  index?: number;
  /** Tab index (from `tabs`) for `select`. */
  tab?: number;
  /** Open the URL in a new browser tab instead of the current one. */
  newTab?: boolean;
  /** Scroll offset in pixels for `scroll` (positive scrolls down). */
  delta?: number;
  /** Scroll destination for `scroll`: "top" or "bottom". */
  to?: string;
  /** Client X (CSS px) for the pointer verbs: `click-xy`, `scroll-at`, `drag`. */
  x?: number;
  /** Client Y (CSS px) for the pointer verbs. */
  y?: number;
  /** `scroll-at` mode: `wheel` (default) | `wheelTo` | `drag`. */
  mode?: string;
  /** Structured HTML for `paste` (plain text still goes in `value`). */
  html?: string;
  /** Full-page capture for `screenshot` (`--all`). */
  full?: boolean;
  /** Include off-screen nodes in a `snapshot` (`--all`). */
  fullPage?: boolean;
  /**
   * Workspace whose browser profile to use **when a browser has to be
   * created** for this request.
   *
   * Only the hidden-collector path reads it. Without it that path refuses to
   * create anything: the collector would land in the shared profile and lose
   * the logins the user established inside this workspace, which is the one
   * thing that makes an unattended collection worth anything.
   */
  workspace?: string;
  /** Substring filter for `net` (empty = every recorded request). */
  match?: string;
  /** URL substring that proves a publish landed (only `publish-verdict`). */
  successUrl?: string;
  /**
   * URL of the page right before the publish click (from `publish-wait`).
   * A move to `successUrl` only counts if the page was not already there.
   */
  startUrl?: string;
  /** Toast phrases meaning "the publish went out" (only `publish-verdict`). */
  successPhrases?: string[];
  /** Toast phrases meaning "the platform refused it" (only `publish-verdict`). */
  failurePhrases?: string[];
  /** `net`: print one recorded request's body (`--index <n>`). */
  bodyOf?: number;
  /**
   * `eval`: one synchronous JS expression to run in the page. Its value is
   * returned as `data` (JSON-serialised by the transport).
   */
  expr?: string;
  /** `download`: absolute https URL of the media to fetch. */
  downloadUrl?: string;
  /** `download`: workspace-relative destination path. */
  output?: string;
  /** `download`: explicit `Referer`; empty = infer from the current page. */
  referer?: string;
}

/**
 * The Management API's browser endpoints can take longer than the default
 * loopback timeout: opening the panel waits for the renderer to lay out the
 * split view, and evaluating on a heavy page can take seconds.
 */
const BROWSER_TIMEOUT_MS = 40_000;

/**
 * Transport bound for the publish readiness poll.
 *
 * Rust owns the 30 s readiness ceiling; this has to sit above it, or the
 * transport gives up first and reports `transport_outcome_unknown` for a wait
 * that simply had not finished — the agent would then not know whether the
 * click ever happened. It does not, so the outcome is knowable; the bound just
 * needs room to say so.
 */
const PUBLISH_WAIT_TIMEOUT_MS = 45_000;

/**
 * Transport bound for the post-click verdict poll (Rust ceiling: 20 s).
 */
const PUBLISH_VERDICT_TIMEOUT_MS = 30_000;

/**
 * Transport bound for `download`.
 *
 * Rust owns the real ceiling (5 min total, 15 s to connect). This sits above it
 * so a slow-but-progressing clip is not cut off by the transport — cutting it
 * off would surface as `transport_outcome_unknown`, and the agent would not
 * know whether the file landed.
 */
const DOWNLOAD_TIMEOUT_MS = 330_000;

/**
 * Which Chat session the browser action belongs to.
 *
 * Priority: the explicitly-passed `--session` wins, then the Sidecar's live
 * session id, then the subprocess env.
 *
 * The live id (from the session-engine facade) is preferred over
 * `process.env.HAMUNA_SESSION_ID` because the env var is snapshotted when the
 * SDK subprocess is spawned — which for a fresh Chat is still the
 * `pending-<tabId>` placeholder. The engine's id is the upgraded, real one
 * that Rust knows the browser by.
 */
function sessionIdFor(payload: BrowserActionPayload): string {
  const explicit = typeof payload.sessionId === 'string' ? payload.sessionId.trim() : '';
  if (explicit) return explicit;

  const live = getSessionEngine().getCurrentSessionContext().sessionId;
  if (live && live.trim()) return live.trim();

  return (process.env.HAMUNA_SESSION_ID ?? '').trim();
}

/**
 * The workspace whose browser profile a *newly created* browser must use.
 *
 * Same two-tier priority as the session id: an explicit `--workspace` wins,
 * then the live engine context. There is deliberately no env fallback — the
 * workspace decides which profile (i.e. which logins) the browser gets, and
 * `HAMUNA_SESSION_ID` is preferred over its env counterpart precisely because
 * the env snapshot can be stale. An empty answer is fine: Rust only reads it
 * when it has to create a browser, and refuses to create one without it.
 */
function workspaceFor(payload: BrowserActionPayload): string {
  const explicit = typeof payload.workspace === 'string' ? payload.workspace.trim() : '';
  if (explicit) return explicit;

  const live = getSessionEngine().getCurrentSessionContext().workspacePath;
  return live?.trim() ?? '';
}

function mgmtError(resp: Record<string, unknown>, fallback: string): AdminResponse {
  const response: AdminResponse = {
    success: false,
    error: String(resp.error ?? fallback),
  };
  for (const field of ['code', 'suggestion', 'suggestedCommand'] as const) {
    if (typeof resp[field] === 'string' && resp[field]) response[field] = resp[field];
  }
  const hint = resp.recoveryHint;
  if (hint && typeof hint === 'object' && !Array.isArray(hint)) {
    response.recoveryHint = hint as AdminResponse['recoveryHint'];
  }
  return response;
}

function ok(data: Record<string, unknown>): AdminResponse {
  return { success: true, data };
}

/**
 * The Rust Management API wraps every browser response as
 * `{ ok, data, error?, opened? }`. `data` is the payload (a string for
 * `read`, an object for the rest).
 */
function payloadOf(resp: Record<string, unknown>): Record<string, unknown> {
  const data = resp.data;
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    return data as Record<string, unknown>;
  }
  return {};
}

/**
 * Call one of the Rust Management API's browser endpoints.
 *
 * GET carries its parameters in the query string (Rust's `state` handler
 * reads a `Query`); POST carries them in a JSON body.
 */
async function callBrowser(
  path: string,
  method: 'GET' | 'POST',
  payload: BrowserActionPayload,
  /**
   * Override for the transport bound. Only the publish readiness poll needs
   * one: it deliberately spends up to its own 30 s ceiling waiting, and a
   * 40 s transport bound would otherwise expire mid-poll and report
   * `transport_outcome_unknown` for a publish that never happened.
   */
  timeoutMs?: number,
): Promise<{ response: Record<string, unknown>; error: AdminResponse | null }> {
  const fields: Array<[string, string | undefined]> = [
    ['session_id', sessionIdFor(payload) || undefined],
    ['url', payload.url],
    ['selector', payload.selector],
    ['text', payload.text],
    ['value', payload.value],
    ['query', payload.query],
    ['engine', payload.engine],
    // Scroll destination. A number would not survive the string filter
    // below, so `delta` is added to the body separately.
    ['to', payload.to],
    // Credentials are POST-only. A query string lands in Rust's request log
    // and in any URL a future caller prints, so they are added below, after
    // the GET branch has already built its target.
    ['username', method === 'POST' ? payload.username : undefined],
    ['password', method === 'POST' ? payload.password : undefined],
    // Same reasoning as the credentials: a local path in the query string
    // would end up in Rust's request log.
    ['file', method === 'POST' ? payload.file : undefined],
    // A workspace is a local path — POST only, same as `file`. Rust reads it
    // only when it has to create a browser.
    ['workspace', method === 'POST' ? workspaceFor(payload) || undefined : undefined],
    // `match` is a keyword on the Rust side, hence the quoted rename there.
    ['match', payload.match],
    // A JS expression can be arbitrarily long and contain newlines — it goes
    // in the body, never the query string.
    ['expr', method === 'POST' ? payload.expr : undefined],
    // `download` targets. POST only: a signed CDN URL in a query string would
    // land in Rust's request log, and the URL is per-call anyway.
    ['download_url', method === 'POST' ? payload.downloadUrl : undefined],
    ['output', method === 'POST' ? payload.output : undefined],
    ['referer', method === 'POST' ? payload.referer : undefined],
  ];

  let target = path;
  let body: Record<string, unknown> | undefined;
  if (method === 'GET') {
    const qs = fields
      .filter(([, value]) => typeof value === 'string' && value !== '')
      .map(([name, value]) => `${name}=${encodeURIComponent(value as string)}`)
      .join('&');
    if (qs) target = `${path}?${qs}`;
  } else {
    body = Object.fromEntries(
      fields.filter(([, value]) => typeof value === 'string' && value !== ''),
    );
    if (typeof payload.index === 'number') body.index = payload.index;
    // `net` reads its body request as `body_of` so a reused payload cannot
    // make `image-data` and `net` mistake each other's index.
    if (typeof payload.bodyOf === 'number') body.body_of = payload.bodyOf;
    if (typeof payload.tab === 'number') body.tab = payload.tab;
    if (typeof payload.delta === 'number') body.delta = payload.delta;
    if (payload.newTab) body.new_tab = true;
    if (payload.fullPage) body.full_page = true;
    // Multi-file upload: an array does not survive the string filter above.
    // POST only, like `file` — paths do not belong in a logged query string.
    if (method === 'POST' && Array.isArray(payload.files) && payload.files.length) {
      body.files = payload.files.filter((f): f is string => typeof f === 'string' && f !== '');
    }
    // Publish verdict evidence. Arrays for the same reason as `files`; an
    // empty phrase list is meaningful (platform has no known wording), so the
    // empty case is forwarded rather than dropped.
    if (method === 'POST' && typeof payload.successUrl === 'string' && payload.successUrl) {
      body.success_url = payload.successUrl;
    }
    if (method === 'POST' && typeof payload.startUrl === 'string' && payload.startUrl) {
      body.start_url = payload.startUrl;
    }
    if (method === 'POST' && Array.isArray(payload.successPhrases)) {
      body.success_phrases = payload.successPhrases.filter(
        (p): p is string => typeof p === 'string' && p !== '',
      );
    }
    if (method === 'POST' && Array.isArray(payload.failurePhrases)) {
      body.failure_phrases = payload.failurePhrases.filter(
        (p): p is string => typeof p === 'string' && p !== '',
      );
    }
  }

  // managementApi never throws — transport errors come back as `ok: false`,
  // which is exactly a real embedded-browser failure (Rust bridge down, open
  // timeout, dead webview). This is the ONLY place that health is observable;
  // argument validation happens in the handlers above and never reaches here,
  // so a model typo cannot spend the Playwright quota.
  const resp = await managementApi(target, method, body, {
    timeoutMs: timeoutMs ?? BROWSER_TIMEOUT_MS,
  });
  const ok = resp.ok === true;
  recordEmbeddedBrowserOutcome(ok);
  if (!ok) {
    return { response: resp, error: mgmtError(resp, `Browser request failed: ${path}`) };
  }
  return { response: resp, error: null };
}

/** `hamuna browser status` — current URL, title, readiness. */
export async function handleBrowserState(payload: BrowserActionPayload): Promise<AdminResponse> {
  const { response, error } = await callBrowser('/api/browser/state', 'GET', payload);
  if (error) return error;
  const data = payloadOf(response);
  return ok({
    title: data.title,
    url: data.url,
    readyState: data.readyState,
    // 这个页面是采集器还是 Chat 面板。只用于措辞（告诉调用方它在哪块表面上），
    // **不是发布闸门** —— 闸门问的是下面那个 userWatching。
    headless: data.headless === true,
    // 现在真的有人看得见这个页面吗？聊天分屏在前台、或者采集器正被板子展示且
    // 板子没收起，都算。发布闸门只认这一个：授权要的是「用户能看着这一步」，
    // 两种表面都满足。
    userWatching: data.userWatching === true,
    // 页面自己调用过、被 init script 就地按「取消」答掉的 alert / confirm /
    // prompt。少了这条，Agent 看到「点完没反应」时无从知道页面其实正卡在一个
    // 它自己已经答过的问题上（confirm 拿到 false，页面往往就此停住）。
    dialogs: Array.isArray(data.dialogs) ? data.dialogs : [],
  });
}

/** `hamuna browser open <url>` — navigate (creating the panel if needed). */
export async function handleBrowserNavigate(payload: BrowserActionPayload): Promise<AdminResponse> {
  const url = (payload.url ?? '').trim();
  if (!url) {
    return {
      success: false,
      error: 'A URL is required.',
      suggestedCommand: 'hamuna browser open https://example.com',
    };
  }
  const { response, error } = await callBrowser('/api/browser/navigate', 'POST', {
    ...payload,
    url,
  });
  if (error) return error;
  const data = payloadOf(response);
  return ok({
    url: typeof data.url === 'string' ? data.url : url,
    opened: response.opened === true,
    newTab: payload.newTab === true,
  });
}

/**
 * `hamuna browser tabs` — list the open tabs of the browser panel.
 *
 * Tabs are addressed by index in creation order, which is the order the tab
 * strip shows them in — the agent never sees the internal browser tab ids.
 */
export async function handleBrowserTabs(payload: BrowserActionPayload): Promise<AdminResponse> {
  const { response, error } = await callBrowser('/api/browser/tabs', 'POST', payload);
  if (error) return error;
  const data = payloadOf(response);
  const tabs = Array.isArray(data.tabs) ? data.tabs : [];
  return ok({
    tabs,
    count: typeof data.count === 'number' ? data.count : tabs.length,
    max: typeof data.max === 'number' ? data.max : 0,
  });
}

/**
 * `hamuna browser close` — tear down this session's browsers.
 *
 * Rust refuses an empty session id here (the loose "whichever browser was used
 * last" fallback would close another workspace's browser), so the resolved
 * session id has to reach it. `sessionIdFor` already pulls the live engine's
 * id or `HAMUNA_SESSION_ID`; when neither exists the error Rust returns names
 * the `--session` flag, which is the actionable fix for a caller outside a
 * session.
 */
export async function handleBrowserClose(payload: BrowserActionPayload): Promise<AdminResponse> {
  const { response, error } = await callBrowser('/api/browser/close', 'POST', payload);
  if (error) return error;
  const data = payloadOf(response);
  const closed = Array.isArray(data.closed) ? data.closed : [];
  const skipped = Array.isArray(data.skipped) ? data.skipped : [];
  return ok({
    closed,
    count: typeof data.count === 'number' ? data.count : closed.length,
    skipped,
  });
}

/**
 * `hamuna browser select --tab N` — bring tab N to the front.
 *
 * The selected tab is the one every later browser command drives.
 */
export async function handleBrowserSelect(payload: BrowserActionPayload): Promise<AdminResponse> {
  if (typeof payload.tab !== 'number' || !Number.isInteger(payload.tab) || payload.tab < 0) {
    return {
      success: false,
      error: 'A tab index is required: pass --tab <n> from `hamuna browser tabs`.',
      suggestedCommand: 'hamuna browser tabs',
    };
  }
  const { response, error } = await callBrowser('/api/browser/select', 'POST', payload);
  if (error) return error;
  return ok(payloadOf(response));
}

/**
 * `hamuna browser read` — page content as markdown.
 *
 * The Rust side returns raw HTML; converting here keeps the (much larger)
 * HTML out of the CLI's JSON payload and gives the agent prose.
 */
export async function handleBrowserRead(payload: BrowserActionPayload): Promise<AdminResponse> {
  const { response, error } = await callBrowser('/api/browser/read', 'POST', payload);
  if (error) return error;

  const raw = response.data;
  const html = typeof raw === 'string'
    ? raw
    : (raw && typeof raw === 'object' && typeof (raw as Record<string, unknown>).html === 'string'
      ? (raw as Record<string, unknown>).html as string
      : '');

  return ok({
    markdown: html ? htmlToMarkdown(html) : '',
    url: typeof response.url === 'string' ? response.url : '',
  });
}

/**
 * `hamuna browser snapshot` — the actionable outline of the page.
 *
 * Unlike `read`, this is NOT markdown: it is a compact list where every
 * visible interactive element carries an `@N` ref, and `refs` maps each ref to
 * the `>>>`-deep selector the click / fill verbs accept. That ref map is what
 * lets the script runner say `click('@3')` without a second lookup round.
 */
export async function handleBrowserSnapshot(payload: BrowserActionPayload): Promise<AdminResponse> {
  const { response, error } = await callBrowser('/api/browser/snapshot', 'POST', payload);
  if (error) return error;
  const data = payloadOf(response);
  return ok({
    url: typeof data.url === 'string' ? data.url : '',
    title: typeof data.title === 'string' ? data.title : '',
    text: typeof data.text === 'string' ? data.text : '',
    count: typeof data.count === 'number' ? data.count : 0,
    offscreen: typeof data.offscreen === 'number' ? data.offscreen : 0,
    truncated: data.truncated === true,
    refs: data.refs && typeof data.refs === 'object' && !Array.isArray(data.refs)
      ? data.refs
      : {},
  });
}

/**
 * `hamuna browser eval --expr '<js>'` — run an expression and return its value.
 *
 * The read verbs each answer a shape fixed in advance (markdown, tags, offsets).
 * A page that needs a *structured* read has nothing to ask; this is that verb.
 * The expression must be one synchronous expression — the Rust transport wraps
 * it as `return (<expr>)`, so `await` and top-level `;` are syntax errors.
 *
 * `data` is whatever the expression evaluated to. `null` is a legitimate
 * result (`document.querySelector(...)` found nothing), so the caller must
 * not read it as "the call failed" — `success: false` already covers that.
 */
export async function handleBrowserEval(payload: BrowserActionPayload): Promise<AdminResponse> {
  const expr = typeof payload.expr === 'string' ? payload.expr.trim() : '';
  if (!expr) {
    return {
      success: false,
      error: 'An expression is required.',
      suggestedCommand: 'hamuna browser eval --expr "document.title"',
    };
  }
  const { response, error } = await callBrowser('/api/browser/eval', 'POST', { ...payload, expr });
  if (error) return error;
  // The page's value can be any JSON — an array of cards, a number, a string.
  // `payloadOf` drops non-objects, so the raw `data` is passed through as-is.
  return ok({ result: response.data ?? null });
}

/**
 * `hamuna browser click --selector <css> | --text <label>`
 *
 * The response carries an **effect verdict**, not just an acknowledgement.
 * `changed` is whether any visible interactive element (or the URL) differed
 * after the click; `matches` lists the other elements the text query could
 * have meant. Both exist because "clicked" was previously indistinguishable
 * from "the click did nothing", which is what made the agent keep clicking.
 */
export async function handleBrowserClick(payload: BrowserActionPayload): Promise<AdminResponse> {
  if (!payload.selector && !payload.text) {
    return {
      success: false,
      error: 'A target is required: pass --selector <css> or --text <visible label>.',
      suggestedCommand: 'hamuna browser click --text "Sign in"',
    };
  }
  const { response, error } = await callBrowser('/api/browser/click', 'POST', payload);
  if (error) return error;
  const data = payloadOf(response);
  return ok({
    clicked: true,
    tag: data.tag,
    label: data.label,
    // Selector of what actually got clicked, so a follow-up can target the
    // same element even when the text query was ambiguous.
    selector: data.selector,
    // `null` = the page could not be measured; `false` = measured, nothing
    // moved. Collapsing those would tell the agent to give up on a click we
    // never observed.
    changed: data.changed ?? null,
    urlChanged: data.urlChanged ?? null,
    page: data.page,
    fromUrl: data.fromUrl,
    // Other candidates the text query matched, best first. Present only when
    // the click was made by text and more than one element matched.
    matches: Array.isArray(data.matches) && data.matches.length > 1 ? data.matches : undefined,
  });
}

/**
 * `hamuna browser click-xy --x <px> --y <px>`
 *
 * The pointer verb for pages with no element to target: canvas apps, maps,
 * chart libraries, some editors. The point is a **client coordinate** (CSS
 * pixels from the viewport's top-left), which is what a screenshot's pixel
 * grid is in when the screenshot is taken at device scale 1.
 *
 * The response says what the point landed on, so a coordinate guessed from a
 * screenshot is checked against the DOM instead of trusted.
 */
export async function handleBrowserClickXY(payload: BrowserActionPayload): Promise<AdminResponse> {
  if (typeof payload.x !== 'number' || typeof payload.y !== 'number') {
    return {
      success: false,
      error: 'click-xy needs both --x and --y (client px from the viewport top-left).',
      suggestedCommand: 'hamuna browser click-xy --x 420 --y 260',
    };
  }
  const { response, error } = await callBrowser('/api/browser/click-xy', 'POST', payload);
  if (error) return error;
  const data = payloadOf(response);
  return ok({
    clicked: true,
    x: data.x,
    y: data.y,
    tag: data.tag,
    label: data.label,
    selector: data.selector,
    // Present when the point hit a control a real pointer could not reach
    // (behind a mask, pointer-events:none) — the click still fired, but the
    // page probably never acted on it.
    blocked: data.blocked,
  });
}

/**
 * `hamuna browser paste --selector <css> --value <text> [--html <html>]`
 *
 * One real `paste` into an input, textarea or contenteditable. `fill` writes
 * `textContent`, which a rich-text editor never sees; the publish boxes on
 * 抖音 / 小红书 are exactly those editors, so their text has to arrive as a
 * paste. `insertedPlainText: true` means no editor handled the paste and the
 * text was typed in as a fallback — the box may or may not have accepted it;
 * read the box back.
 */
export async function handleBrowserPaste(payload: BrowserActionPayload): Promise<AdminResponse> {
  if (!payload.selector) {
    return {
      success: false,
      error: 'paste needs --selector <css> (an input, textarea or contenteditable).',
      suggestedCommand: 'hamuna browser paste --selector "#title" --value "标题"',
    };
  }
  if (payload.value === undefined && !payload.html) {
    return {
      success: false,
      error: 'paste needs --value <text> (and optionally --html).',
    };
  }
  const { response, error } = await callBrowser('/api/browser/paste', 'POST', payload);
  if (error) return error;
  const data = payloadOf(response);
  return ok({
    pasted: data.pasted === true,
    insertedPlainText: data.insertedPlainText === true,
    htmlIgnored: data.htmlIgnored === true,
    tag: data.tag,
    label: data.label,
    selector: data.selector,
    lengthBefore: data.lengthBefore,
    lengthAfter: data.lengthAfter,
  });
}

/**
 * `hamuna browser scroll-at --x <px> --y <px> [--delta <dy>] [--dx <dx>] [--to <element>] [--drag]`
 *
 * Scrolls **at a point** instead of a viewport-wide offset: a two-pane layout
 * has two scrollers and "the biggest one" is a guess. `--to` wheels until the
 * named element is on screen; `--drag` presses, moves by the delta and
 * releases (canvas panning).
 */
export async function handleBrowserScrollAt(payload: BrowserActionPayload): Promise<AdminResponse> {
  if (typeof payload.x !== 'number' || typeof payload.y !== 'number') {
    return {
      success: false,
      error: 'scroll-at needs --x and --y (client px from the viewport top-left).',
      suggestedCommand: 'hamuna browser scroll-at --x 400 --y 500 --delta 300',
    };
  }
  const mode = typeof payload.mode === 'string' ? payload.mode.trim().toLowerCase() : 'wheel';
  if (!['wheel', 'wheels', 'wheelto', 'drag'].includes(mode)) {
    return {
      success: false,
      error: `Unknown scroll-at mode '${mode}'. Use wheel (default), wheelTo, or drag.`,
    };
  }
  const { response, error } = await callBrowser('/api/browser/scroll-at', 'POST', { ...payload, mode });
  if (error) return error;
  const data = payloadOf(response);
  return ok({
    mode: data.mode,
    moved: data.moved,
    found: data.found,
    rounds: data.rounds,
    top: data.top,
    left: data.left,
    label: data.label,
    dx: data.dx,
    dy: data.dy,
  });
}

/**
 * `hamuna browser screenshot [--all]`
 *
 * Captures the page as a PNG and saves it into the workspace temp dir.
 * Returns the workspace-relative path. The bytes never come back through
 * this response: a full-page PNG is megabytes of base64, which is what the
 * large-payload red line exists to keep out of a response body.
 */
export async function handleBrowserScreenshot(payload: BrowserActionPayload): Promise<AdminResponse> {
  const { response, error } = await callBrowser('/api/browser/screenshot', 'POST', payload);
  if (error) return error;
  const data = payloadOf(response);
  return ok({
    saved: true,
    path: data.path,
    width: data.width,
    height: data.height,
    fullPage: data.fullPage === true,
  });
}

/**
 * `hamuna browser scroll` — move the viewport.
 *
 * Two input devices, two flag shapes:
 * - a **mouse wheel** is discrete → `--down N` / `--up N` count notches;
 * - a **trackpad** is continuous → `--delta <px>` is a pixel distance.
 *
 * Plus the two positions that need no distance at all (`--to top|bottom`) and
 * the one that needs no scrolling at all (`--selector` / `--text`: bring that
 * element into view).
 *
 * The answer reports where the viewport ended up (`offset`, `moved`,
 * `atTop` / `atBottom`) so the agent can tell "scrolled to the end of the
 * feed" from "the page does not scroll".
 */
export async function handleBrowserScroll(payload: BrowserActionPayload): Promise<AdminResponse> {
  const to = typeof payload.to === 'string' ? payload.to.trim().toLowerCase() : '';
  const delta = typeof payload.delta === 'number' && Number.isFinite(payload.delta)
    ? payload.delta
    : 0;
  const hasTarget = Boolean(payload.selector || payload.text);

  if (delta === 0 && !to && !hasTarget) {
    return {
      success: false,
      error: 'A scroll target is required: a pixel offset, top/bottom, or an element to bring into view.',
      suggestedCommand: 'hamuna browser scroll --down 3',
    };
  }
  if (to && to !== 'top' && to !== 'bottom') {
    return {
      success: false,
      error: `Unknown scroll destination '${to}'. Use top or bottom.`,
      suggestedCommand: 'hamuna browser scroll --to bottom',
    };
  }

  const { response, error } = await callBrowser('/api/browser/scroll', 'POST', { ...payload, to });
  if (error) return error;
  const data = payloadOf(response);
  return ok({
    scrolled: true,
    mode: data.mode,
    target: data.target,
    offset: data.offset,
    moved: data.moved,
    atTop: data.atTop,
    atBottom: data.atBottom,
    scrollable: data.scrollable,
  });
}

/** `hamuna browser fill --selector <css> --value <text>` */
export async function handleBrowserFill(payload: BrowserActionPayload): Promise<AdminResponse> {
  if (!payload.selector && !payload.text) {
    return {
      success: false,
      error: 'A target is required: pass --selector <css> or --text <visible label>.',
    };
  }
  if (payload.value === undefined) {
    return {
      success: false,
      error: 'A value is required: pass --value <text>.',
      suggestedCommand: 'hamuna browser fill --selector "#q" --value "hamuna"',
    };
  }
  const { response, error } = await callBrowser('/api/browser/fill', 'POST', payload);
  if (error) return error;
  const data = payloadOf(response);
  return ok({
    filled: true,
    tag: data.tag,
    label: data.label,
  });
}

/**
 * `hamuna browser press` — one key to the focused element (or a named target).
 *
 * No target is the normal shape: the agent clicks / fills a textbox first,
 * then presses Enter to submit it. `defaultPrevented` tells it whether the
 * page consumed the key, so "nothing happened" can be distinguished from
 * "the page handled it and decided to do nothing".
 */
export async function handleBrowserPress(payload: BrowserActionPayload): Promise<AdminResponse> {
  const key = typeof payload.key === 'string' ? payload.key.trim() : '';
  if (!key) {
    return {
      success: false,
      error: 'A key is required: pass --key <Enter|Tab|Escape|ArrowDown|Control+a>.',
      suggestedCommand: 'hamuna browser press --key Enter',
    };
  }
  const { response, error } = await callBrowser('/api/browser/press', 'POST', payload);
  if (error) return error;
  const data = payloadOf(response);
  return ok({
    pressed: key,
    tag: data.tag,
    label: data.label,
    selector: data.selector,
    defaultPrevented: data.defaultPrevented === true,
  });
}

/**
 * `hamuna browser select-option` — pick an option in a native `<select>`.
 *
 * Custom dropdowns are rejected by the page script rather than silently
 * selecting nothing; the suggestion is to snapshot and click the option.
 */
export async function handleBrowserSelectOption(
  payload: BrowserActionPayload,
): Promise<AdminResponse> {
  if (!payload.selector && !payload.text) {
    return {
      success: false,
      error: 'A target is required: pass --selector <css> or --text <visible label>.',
    };
  }
  if (typeof payload.value !== 'string' || !payload.value.trim()) {
    return {
      success: false,
      error: 'An option is required: pass --value <option value or visible label>.',
      suggestedCommand: 'hamuna browser select-option --selector "#city" --value "北京"',
    };
  }
  const { response, error } = await callBrowser('/api/browser/select-option', 'POST', payload);
  if (error) return error;
  const data = payloadOf(response);
  return ok({
    selected: data.text,
    value: data.value,
    label: data.label,
    index: data.index,
  });
}

/** `hamuna browser hover` — open hover-only UI (menus, tooltips). */
export async function handleBrowserHover(payload: BrowserActionPayload): Promise<AdminResponse> {
  if (!payload.selector && !payload.text) {
    return {
      success: false,
      error: 'A target is required: pass --selector <css> or --text <visible label>.',
    };
  }
  const { response, error } = await callBrowser('/api/browser/hover', 'POST', payload);
  if (error) return error;
  const data = payloadOf(response);
  return ok({ hovered: true, tag: data.tag, label: data.label, selector: data.selector });
}

/** `hamuna browser dblclick` — rename-in-place, expand a row, open a file. */
export async function handleBrowserDblclick(
  payload: BrowserActionPayload,
): Promise<AdminResponse> {
  if (!payload.selector && !payload.text) {
    return {
      success: false,
      error: 'A target is required: pass --selector <css> or --text <visible label>.',
    };
  }
  const { response, error } = await callBrowser('/api/browser/dblclick', 'POST', payload);
  if (error) return error;
  const data = payloadOf(response);
  return ok({ doubleClicked: true, tag: data.tag, label: data.label, selector: data.selector });
}

/**
 * `hamuna browser fields` — the page's visible form fields and buttons, each
 * with a CSS selector that resolves to it.
 *
 * The discovery primitive. Text lookup finds buttons, but a textbox has no
 * text to find — its "text" is its value, and an empty textbox has none. So
 * without this, an agent can press "发布" but cannot find the description box
 * to type into. Each entry carries a selector so the agent never has to guess
 * one.
 */
export async function handleBrowserFields(payload: BrowserActionPayload): Promise<AdminResponse> {
  const { response, error } = await callBrowser('/api/browser/fields', 'POST', payload);
  if (error) return error;
  const data = payloadOf(response);
  const fields = Array.isArray(data.fields) ? data.fields : [];
  return ok({ count: typeof data.count === 'number' ? data.count : fields.length, fields });
}

/**
 * `hamuna browser upload --selector <css> | --text <label> --file <path> [--file <path>…]`
 *
 * Puts one or more local files into a `<input type=file>`. This is how media
 * gets onto a publish page — the Rust side reads the bytes and inlines them as
 * base64. With several `--file`s the Rust side appends them all, then fires a
 * single `change` so the page sees one multi-select (Douyin 图文, up to 12).
 *
 * **The Rust side owns the path rules** (`validate_file_path`: absolute, not
 * blacklisted) and the size ceilings (`MAX_UPLOAD_BYTES`, 12 MiB for the
 * inline path, `MAX_VIDEO_UPLOAD_BYTES`, 256 MiB for the chunked one that
 * carries video). This layer only forwards the path; it deliberately does not
 * re-implement either check, because two implementations of the same rule
 * drift.
 */
export async function handleBrowserUpload(payload: BrowserActionPayload): Promise<AdminResponse> {
  if (!payload.selector && !payload.text) {
    return {
      success: false,
      error: 'A target is required: pass --selector <css> or --text <visible label>.',
      suggestedCommand: 'hamuna browser upload --selector "input[type=file]" --file ./cover.png',
    };
  }
  const files = (payload.files ?? []).map((f) => f.trim()).filter(Boolean);
  const file = (payload.file ?? '').trim();
  if (!file && files.length === 0) {
    return {
      success: false,
      error: 'A file path is required: pass --file <path>.',
      suggestedCommand: 'hamuna browser upload --selector "input[type=file]" --file ./cover.png',
    };
  }
  const { response, error } = await callBrowser('/api/browser/upload', 'POST', {
    ...payload,
    file,
    files,
  });
  if (error) return error;
  const data = payloadOf(response);
  return ok({
    uploaded: true,
    name: data.name,
    size: data.size,
    files: data.files,
    inputCount: data.inputCount,
    selector: data.selector,
  });
}

/**
 * `hamuna browser submit --selector <css> | --text <label>`
 *
 * Submitting is the one externally-visible side effect (an order, a post, a
 * message), so the CLI gates it behind user approval before it reaches here.
 */
export async function handleBrowserSubmit(payload: BrowserActionPayload): Promise<AdminResponse> {
  if (!payload.selector && !payload.text) {
    return {
      success: false,
      error: 'A target is required: pass --selector <css> or --text <visible label>.',
    };
  }
  const { response, error } = await callBrowser('/api/browser/submit', 'POST', payload);
  if (error) return error;
  const data = payloadOf(response);
  return ok({
    submitted: true,
    label: data.label,
  });
}

/**
 * `hamuna browser publish --platform <id> --selector <css> | --text <label>`
 *
 * 发布的**唯一合规路径**。机制上它是一次点击，但它是**带名字的点击**：平台跟
 * 命令一起走，所以两道闸各有其位：
 *
 * - 审批层（`agent-session.ts`）：这个平台有没有用户的常驻授权？有就免打扰，
 *   没有就弹审批。
 * - 范围层（这里）：当前页面是不是这个平台的创作者后台？不是就拒绝。
 *
 * 范围检查是 `--platform` 不是装饰的原因 —— 抖音的授权是"在抖音后台发不用问"，
 * 不是"在任何地方发都不用问"。
 */
/**
 * 无人值守发布授权（本工作区 `ops/state.json::settings.autoRun`）。
 *
 * 每次发布现读台账：用户在运营面板关掉开关后必须立刻生效。读不到 / 解析
 * 失败 / 没有工作区一律按 `false` —— 坏掉的台账绝不能静默变成放行。
 *
 * **授权跟着工作区走，不是跟着这台机器走。** 一个工作区就是一个账号体系：
 * 在 A 工作区开了「无人值守发布」，不该让 B 工作区也一起放开。
 */
async function isOpsAutoRunEnabled(workspace: string): Promise<boolean> {
  if (!workspace.trim()) return false;
  try {
    // 读**生效**设置，不是裸台账：`/api/ops/read` 里的 `settings` 在老工作区
    // 是 `null`，缺省合并与一次性迁移只在 Rust 有一份权威实现（`effective_settings`）。
    // 这里自己再拼一遍「settings 缺就回落全局 config.ops」，就是让闸门和面板
    // 各说一套 —— 那种分叉的症状是「面板显示关着、任务还在发」。
    const resp = await managementApi('/api/ops/settings', 'POST', { workspace }, { timeoutMs: 5_000 });
    if (resp.ok !== true) return false;
    const settings = resp.settings as { autoRun?: unknown } | undefined;
    return settings?.autoRun === true;
  } catch {
    return false;
  }
}

/**
 * 运营工作区的发布合规闸门（G136）。
 *
 * 合规关的结论落在 `ops/assets/<assetId>.plan.json::compliance.publish`。
 * 这里在碰浏览器之前读它、校验：没有记录 / fail / 超过 24 小时 / 时间顺序不对
 * 都直接拒，不点发布。判定放在服务端而不是工作区脚本里，是因为工作区文件
 * Agent 能改 —— 只有随 App 打包的这份代码改不动。
 *
 * 是不是运营工作区以**当前会话**的为准：Agent 不能靠 `--workspace` 指去一个
 * 空目录绕过闸门。非运营工作区（没有 `ops/state.json`）不受影响。
 */
async function checkOpsPublishCompliance(
  payload: BrowserActionPayload,
): Promise<AdminResponse | null> {
  const sessionWorkspace = (
    getSessionEngine().getCurrentSessionContext().workspacePath ?? ''
  ).trim();
  const explicitWorkspace =
    typeof payload.workspace === 'string' ? payload.workspace.trim() : '';
  const opsWorkspace = [sessionWorkspace, explicitWorkspace].find(
    (workspace) => workspace !== '' && isOpsWorkspace(workspace),
  );
  if (!opsWorkspace) return null;

  const assetId = typeof payload.assetId === 'string' ? payload.assetId.trim() : '';
  if (!assetId) {
    return {
      success: false,
      error:
        'This is an ops workspace: publishing requires --asset-id <assetId> so the compliance record in ops/assets/<assetId>.plan.json can be verified.',
      suggestedCommand:
        'hamuna browser publish --platform <id> --asset-id asset-xxxxxxxx --text "发布"',
      recoveryHint: {
        message:
          'Pass the asset id from the ledger (`hamuna ops list asset`). Without it the compliance gate cannot verify the publish-stage record and refuses to click.',
      },
    };
  }

  const result = await checkPublishCompliance(opsWorkspace, assetId);
  if (!result.ok) {
    return {
      success: false,
      error: `Compliance gate blocked publishing ${assetId}: ${result.problems.join('；')}`,
      recoveryHint: {
        message:
          'Run the compliance gate and write compliance.publish in ops/assets/<assetId>.plan.json before publishing. See .claude/skills/ops-produce/references/compliance-gate.md「结论落盘与校验（机器闸门）」.',
      },
    };
  }
  return null;
}

export async function handleBrowserPublish(payload: BrowserActionPayload): Promise<AdminResponse> {
  const platform = (payload.platform ?? '').trim();
  if (!platform) {
    return {
      success: false,
      error: 'A platform is required: pass --platform <id>.',
      suggestedCommand: 'hamuna browser publish --platform douyin --text "发布"',
    };
  }
  if (!isSocialPlatformId(platform)) {
    return {
      success: false,
      error: `Unknown social platform '${platform}'. Run \`hamuna platforms\` to list the supported ids.`,
    };
  }
  if (!payload.selector && !payload.text) {
    return {
      success: false,
      error: 'A target is required: pass --selector <css> or --text <visible label>.',
      suggestedCommand: `hamuna browser publish --platform ${platform} --text "发布"`,
    };
  }

  const complianceBlock = await checkOpsPublishCompliance(payload);
  if (complianceBlock) return complianceBlock;

  // 范围检查：先看当前页面在不在这个平台的创作者后台域内。
  // 只带 session —— 发布目标的文字不进 query string（Rust 把请求 URL 记进日志）。
  const state = await callBrowser('/api/browser/state', 'GET', { sessionId: payload.sessionId });
  if (state.error) return state.error;
  const stateData = payloadOf(state.response);

  // Publishing requires a human to see the page — the click, where it lands,
  // the platform's own confirmation. That is the whole reason this verb is
  // gated, and it also stops a scheduled session from quietly gaining a publish
  // capability its user never granted.
  //
  // The question is **not** "is this a collector?". A collector the user has
  // taken over onto the collector board is being watched exactly as much as a
  // Chat panel is — and for a session with no Chat tab that board is the *only*
  // surface it can have. Gating on `headless` would make publish structurally
  // impossible there, which is not what the rule says.
  //
  // So we ask the only question that matches the rule: is anyone looking?
  // `userWatching` is computed in Rust from the surface flag *plus* the window
  // that should be showing it — a collapsed board stays `board_visible`, and
  // must not keep granting publish rights to a page nobody can see.
  //
  // 本工作区台账里的 `settings.autoRun` 是唯一的例外，而且它**不是把这道闸
  // 删掉**：它是用户事先明说了「无人值守的那一轮也允许发」。没开时行为一个字
  // 没变。授权是工作区级的 —— 在 A 工作区授权，不该让 B 工作区也一起放开。
  //
  // 开了之后仍然保留下面全部三道：平台后台域校验（只在创作者后台里发）、
  // 就绪等待（按钮真能接点击才点）、发布后回读验证（读不到作品 id 只写
  // `unverified`）。删掉的是「必须有人在屏幕前看着」，不是「必须确认真的
  // 发成了」—— 后一道才是防止把失败当成功的那道。
  //
  // 这个开关**必须是用户写的**：写设置只有 WebView 那扇门（Tauri 命令记
  // `User`），管理 API 那扇门记 `Agent`，store 直接拒。`ops` 也留在
  // `handleConfigSet` 的 protectedKeys 里 —— 全局那份是迁移源，改它同样等于
  // 自我授权。
  const autoRunGranted =
    stateData.userWatching !== true && (await isOpsAutoRunEnabled(workspaceFor(payload)));
  if (stateData.userWatching !== true && !autoRunGranted) {
    const collector = stateData.headless === true;
    return {
      success: false,
      error: collector
        ? 'Publishing needs the user to be watching this page — take the collecting browser over onto the collector board first.'
        : 'Publishing needs the visible browser panel — this Chat is in the background or its browser split is closed.',
      recoveryHint: {
        message: collector
          ? 'Take this collecting browser over onto the collector board (tray → 采集器), let the user watch and confirm, then publish. Do not retry while it is still hidden.'
          : 'Bring this Chat and its browser split view on screen and publish from there, or tell the user it is time to publish and wait for them. Do not retry.',
      },
    };
  }

  const currentUrl = typeof stateData.url === 'string' ? (stateData.url as string) : '';
  if (!isPlatformPublishHost(platform, currentUrl)) {
    return {
      success: false,
      error: `Current page (${currentUrl || 'unknown url'}) is not ${platform}'s creator backend — refusing to publish.`,
      recoveryHint: {
        recoveryCommand: `hamuna browser open ${
          getSocialPlatformPublishProfile(platform).creatorHomeUrl
        }`,
        message: 'Open the platform creator backend first; publishing is only allowed inside it.',
      },
    };
  }

  // 就绪等待：发布按钮在上传期间一直都在、一直可见，只是 disabled。这个时刻点下去
  // 是一次**被页面忽略的点击** —— 从外面看和"发布失败"一模一样，agent 于是要么盲点
  // 要么把一条好稿判死。所以先等它真的能接点击，再点。
  //
  // 判据在 Rust 侧（`__hamunaBlocked`）：可见 + 非 disabled/aria-disabled +
  // pointer-events 不是 none + 没被遮罩盖住，且**连续两次**通过（间隔 1.5s）——
  // 一次通过可能正好撞在页面重新禁用它的那一帧上。
  const wait = await callBrowser(
    '/api/browser/publish-wait',
    'POST',
    payload,
    PUBLISH_WAIT_TIMEOUT_MS,
  );
  if (wait.error) return wait.error;
  const waitData = payloadOf(wait.response);
  if (waitData.ready !== true) {
    const blocked = typeof waitData.blocked === 'string' ? waitData.blocked : 'unknown';
    const waited = typeof waitData.waitedMs === 'number' ? Math.round(waitData.waitedMs / 1000) : 0;
    // The locator matched something that can never be the submit button
    // (e.g. the 作品发布 navigation link). Waiting cannot fix that, and
    // clicking it would land on the work list with nothing submitted.
    if (waitData.permanent === true) {
      return {
        success: false,
        error: `The target is not a publish button (${blocked}). Nothing was submitted.`,
        recoveryHint: {
          recoveryCommand: 'hamuna browser read',
          message:
            'Target the submit button itself (on Douyin it is labeled 发布), not a navigation entry such as 作品发布 — clicking that only opens the work list and publishes nothing.',
        },
      };
    }
    return {
      success: false,
      // Nothing was clicked, so nothing was submitted. Say that explicitly —
      // this is NOT `unverified`; the draft is still a draft.
      error: `The publish control never became clickable after ${waited}s (${blocked}). Nothing was submitted.`,
      recoveryHint: {
        recoveryCommand: 'hamuna browser read',
        message:
          blocked === 'not found'
            ? 'The page does not show a publish control yet — read the page to see what it is asking for (a missing field, a failed upload, a login wall).'
            : 'The page is still processing or blocking the control — read the page and wait for the upload to finish before publishing again.',
      },
    };
  }

  const { response, error } = await callBrowser('/api/browser/click', 'POST', payload);
  if (error) return error;
  const data = payloadOf(response);
  const page = data.page as Record<string, unknown> | undefined;
  const urlAfterClick = typeof page?.url === 'string' ? page.url : currentUrl;

  // 点击之后的判词。`changed` 一个人判不出来：抖音的失败是**一个 toast、不跳页**，
  // 它同样让页面变化，于是「被拒绝的发布」在 `changed: true` 下长得和「发出去
  // 了」一模一样。这一步去读页面自己说的话（toast / alert）+ 有没有跳到作品列表。
  const spec = getSocialPlatformPublishProfile(platform);
  const verdictPhrases = spec.publishVerdict;
  const verdictCall = await callBrowser(
    '/api/browser/publish-verdict',
    'POST',
    {
      sessionId: payload.sessionId,
      workspace: payload.workspace,
      successUrl: spec.workListUrl ?? '',
      // URL from the readiness probe, taken just before the click — the
      // verdict only counts a move INTO the work list, not being there already.
      startUrl: typeof waitData.url === 'string' ? waitData.url : '',
      successPhrases: verdictPhrases ? [...verdictPhrases.successPhrases] : [],
      failurePhrases: verdictPhrases ? [...verdictPhrases.failurePhrases] : [],
    },
    PUBLISH_VERDICT_TIMEOUT_MS,
  );
  const verdictData = verdictCall.error ? {} : payloadOf(verdictCall.response);
  const verdict =
    verdictData.verdict === 'success' || verdictData.verdict === 'failure'
      ? verdictData.verdict
      : 'unverified';

  // 点击发出去了但没反应：既没跳转也没有任何 toast。这和「平台拒绝了」不是一回事
  // （后者有话说），但两者都不是发布成功。
  const clickedButSilent = verdict === 'unverified' && data.changed !== true;

  return ok({
    // `published` 曾经是无条件的，于是点中遮罩也报发布。现在它是**三重证据**：
    // 页面确实变了、平台的 toast 没说失败、而且它说了成功或者跳去了作品列表。
    //
    // 它仍然**不是**发布证明 —— 台账要的是回读作品列表读到作品 id。这个字段
    // 不许用来跳过那一步。
    published: verdict === 'success' && data.changed === true,
    verdict,
    clickedButSilent,
    toasts: Array.isArray(verdictData.toasts) ? verdictData.toasts : undefined,
    platform,
    url: urlAfterClick,
    tag: data.tag,
    label: data.label,
    changed: data.changed ?? null,
    urlChanged: data.urlChanged ?? null,
    matches: Array.isArray(data.matches) && data.matches.length > 1 ? data.matches : undefined,
  });
}

/**
 * `hamuna browser search <query>` — web search through the embedded browser.
 *
 * The search happens in the user's own browser window: the engine's homepage
 * is opened, the query is typed into its search box, and the rendered result
 * page is scraped. That is what makes it work where a plain HTTP request
 * does not — the engine sees a real browser (JS runs, bot challenges
 * resolve), the user's cookies apply, and the request looks like the one a
 * person makes rather than a cold `…/search?q=…` hit, which is what the
 * engines rate-limit.
 */
export async function handleBrowserSearch(payload: BrowserActionPayload): Promise<AdminResponse> {
  const query = (payload.query ?? '').trim();
  if (!query) {
    return {
      success: false,
      error: 'A search query is required.',
      suggestedCommand: 'hamuna browser search "tauri webview"',
    };
  }
  const { response, error } = await callBrowser('/api/browser/search', 'POST', {
    ...payload,
    query,
  });
  if (error) return error;
  const data = payloadOf(response);
  const results = Array.isArray(data.results) ? data.results : [];
  return ok({
    query,
    engine: typeof data.engine === 'string' ? data.engine : '',
    count: results.length,
    results,
  });
}

/**
 * `hamuna browser images` — list the page's visible images with indices.
 *
 * The index is what `image-data` takes back, so the agent never has to hold a
 * URL: a captcha's URL usually resolves to a different picture per cookie, and
 * fetching it from the sidecar would hand the agent an image that is not the
 * one on screen.
 */
export async function handleBrowserImages(payload: BrowserActionPayload): Promise<AdminResponse> {
  const { response, error } = await callBrowser('/api/browser/images', 'POST', payload);
  if (error) return error;
  const data = payloadOf(response);
  const images = Array.isArray(data.images) ? data.images : [];
  return ok({ count: typeof data.count === 'number' ? data.count : images.length, images });
}

/**
 * `hamuna browser image-data --index N` — one image's pixels as a data URL.
 *
 * Kept separate from `images` because the payload is large (hundreds of KB of
 * base64) and most listings do not need it.
 */
export async function handleBrowserImageData(payload: BrowserActionPayload): Promise<AdminResponse> {
  if (typeof payload.index !== 'number' || !Number.isInteger(payload.index) || payload.index < 0) {
    return {
      success: false,
      error: 'An image index is required: pass --index <n> from `hamuna browser images`.',
      suggestedCommand: 'hamuna browser images',
    };
  }
  const { response, error } = await callBrowser('/api/browser/image-data', 'POST', payload);
  if (error) return error;
  return ok(payloadOf(response));
}

/**
 * `hamuna browser login --user X --password-stdin` — fill a login form.
 *
 * Returns what was filled and whether a captcha blocks submission, but never
 * echoes the values. The caller decides whether to read the captcha first;
 * submitting stays a separate, user-approved `submit`.
 */
export async function handleBrowserLogin(payload: BrowserActionPayload): Promise<AdminResponse> {
  const username = (payload.username ?? '').trim();
  if (!username) {
    return {
      success: false,
      error: 'A username is required.',
      suggestedCommand: 'hamuna browser login --user me@example.com --password-stdin',
    };
  }
  if (typeof payload.password !== 'string' || payload.password === '') {
    return {
      success: false,
      error: 'A password is required. Pipe it in with --password-stdin so it never lands in shell history.',
      suggestedCommand: 'hamuna browser login --user me@example.com --password-stdin',
    };
  }
  const { response, error } = await callBrowser('/api/browser/login', 'POST', {
    ...payload,
    username,
  });
  if (error) return error;
  return ok(payloadOf(response));
}

/**
 * `hamuna browser net [--match <substring>]` — requests the page made for
 * itself, bodies included.
 *
 * This is how exact platform counts are read (the UI shows `1.2w`; the JSON
 * carries `123456`). The CLI prints the matched URLs first and the bodies only
 * on request, because a page can easily have fetched megabytes and dumping
 * that into the agent's context is worse than useless.
 */
export async function handleBrowserNet(payload: BrowserActionPayload): Promise<AdminResponse> {
  const { response, error } = await callBrowser('/api/browser/net', 'POST', payload);
  if (error) return error;
  const data = payloadOf(response);
  const entries = Array.isArray(data.entries) ? data.entries : [];
  return ok({
    recorded: data.recorded === true,
    truncated: data.truncated === true,
    total: typeof data.total === 'number' ? data.total : 0,
    count: entries.length,
    entries,
    // Only ever one body — the one the caller asked for.
    body: typeof data.body === 'string' ? data.body : null,
  });
}

/**
 * `hamuna browser download <url> --output <rel>` — fetch one media URL into
 * the workspace.
 *
 * The bytes are fetched by Rust, not by the page: `eval` can only return a
 * serialisable value, so a video would have to cross the IPC hop as base64 JS
 * source. Rust also owns the two gates that make it safe to run on an
 * agent-supplied URL (https-only, private hosts refused, redirects re-checked
 * per hop) and the workspace-scoped write. Validation here is only about
 * giving a clear usage error before the long round trip.
 */
export async function handleBrowserDownload(payload: BrowserActionPayload): Promise<AdminResponse> {
  const url = (payload.downloadUrl ?? '').trim();
  if (!url) {
    return {
      success: false,
      error: 'A media URL is required.',
      suggestedCommand:
        'hamuna browser net --match aweme/detail --index 0   # then pass the video URL from that body',
    };
  }
  const { response, error } = await callBrowser(
    '/api/browser/download',
    'POST',
    { ...payload, downloadUrl: url },
    DOWNLOAD_TIMEOUT_MS,
  );
  if (error) return error;
  return ok(payloadOf(response));
}

/**
 * Dispatch a `browser/<action>` admin route.
 *
 * Lives behind a dynamic import at the call site so the HTML→markdown
 * converter's dependency tree stays out of the admin-api cold start.
 */
export async function handleBrowserAction(
  action: string,
  payload: BrowserActionPayload,
): Promise<AdminResponse> {
  switch (action) {
    case 'state':
    case 'status':
      return handleBrowserState(payload);
    case 'navigate':
    case 'open':
      return handleBrowserNavigate(payload);
    case 'tabs':
      return handleBrowserTabs(payload);
    case 'select':
      return handleBrowserSelect(payload);
    case 'close':
      return handleBrowserClose(payload);
    case 'read':
      return handleBrowserRead(payload);
    case 'snapshot':
      return handleBrowserSnapshot(payload);
    case 'eval':
      return handleBrowserEval(payload);
    case 'search':
      return handleBrowserSearch(payload);
    case 'images':
      return handleBrowserImages(payload);
    case 'image-data':
      return handleBrowserImageData(payload);
    case 'login':
      return handleBrowserLogin(payload);
    case 'click':
      return handleBrowserClick(payload);
    case 'click-xy':
      return handleBrowserClickXY(payload);
    case 'paste':
      return handleBrowserPaste(payload);
    case 'screenshot':
      return handleBrowserScreenshot(payload);
    case 'scroll':
      return handleBrowserScroll(payload);
    case 'scroll-at':
      return handleBrowserScrollAt(payload);
    case 'fill':
      return handleBrowserFill(payload);
    case 'press':
      return handleBrowserPress(payload);
    case 'select-option':
      return handleBrowserSelectOption(payload);
    case 'hover':
      return handleBrowserHover(payload);
    case 'dblclick':
      return handleBrowserDblclick(payload);
    case 'upload':
      return handleBrowserUpload(payload);
    case 'fields':
      return handleBrowserFields(payload);
    case 'net':
      return handleBrowserNet(payload);
    case 'download':
      return handleBrowserDownload(payload);
    case 'submit':
      return handleBrowserSubmit(payload);
    case 'publish':
      return handleBrowserPublish(payload);
    default:
      return {
        success: false,
        error: `Unknown browser action: ${action}. Use state | open | tabs | select | close | read | snapshot | eval | search | click | click-xy | press | select-option | hover | dblclick | scroll | scroll-at | fill | paste | screenshot | upload | fields | net | download | submit | publish | images | image-data | login.`,
      };
  }
}
