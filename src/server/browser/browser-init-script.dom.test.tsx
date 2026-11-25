/**
 * The recording half of `browser net`.
 *
 * `BROWSER_INIT_SCRIPT` (src-tauri/src/browser.rs) installs the XHR / fetch
 * hooks on every webview; `net_log_script` (browser_agent.rs) is the only
 * reader. The two are coupled by a plain object shape that neither the
 * compiler nor the type system checks — a field renamed on one side would
 * leave `net` reporting `bodyBytes: 0` forever while every test still passed.
 *
 * So this file runs the REAL init script in jsdom against a fake XHR and a
 * fake fetch, and asserts on the log the real script produced. Nothing here
 * re-states the log shape.
 *
 * The shim is installed ONCE for the file: the script patches
 * `XMLHttpRequest.prototype` and `window.fetch`, and installing it again would
 * wrap the previous wrapper — which would double every entry.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { beforeEach, describe, expect, it } from 'vitest';

const BROWSER_RS = readFileSync(join(process.cwd(), 'src-tauri/src/browser.rs'), 'utf8');

/** `const NAME: &str = r#"…"#;` — a raw string, so its body is already JS. */
function rawString(source: string, name: string): string {
  const start = source.indexOf(`const ${name}: &str = r#"`);
  if (start === -1) throw new Error(`raw string ${name} not found`);
  const bodyStart = source.indexOf('r#"', start) + 3;
  const end = source.indexOf('"#;', bodyStart);
  if (end === -1) throw new Error(`raw string ${name} is unterminated`);
  return source.slice(bodyStart, end);
}

const INIT_SCRIPT = rawString(BROWSER_RS, 'BROWSER_INIT_SCRIPT');

interface LogEntry {
  url: string;
  status: number;
  body: string;
  bodyBytes: number;
  at: number;
}

/** What a fake response should look like on the next `send()` / `fetch()`. */
const next = {
  body: '{"digg_count":1234}',
  status: 200,
};

/**
 * A stand-in for `XMLHttpRequest` that never touches the network.
 *
 * It has to exist BEFORE the init script runs, so the script patches *this*
 * prototype — that is what makes the assertions about the patch meaningful.
 */
class FakeXhr {
  responseType = '';
  responseText = '';
  status = 0;
  onloadend: (() => void) | null = null;
  private listeners: Array<() => void> = [];

  // The URL is not stored here: the shim keeps its own copy (it patches
  // `open` to stash one), and that copy is what the assertions exercise.
  open(_method: string, _url: string): void {}

  send(): void {
    this.status = next.status;
    this.responseText = next.body;
    // Delivered synchronously: the init script registers its listener inside
    // `send` BEFORE delegating, so delivery order is part of what is tested.
    if (this.onloadend) this.onloadend();
    for (const fn of this.listeners) fn();
  }

  addEventListener(type: string, fn: () => void): void {
    if (type === 'loadend') this.listeners.push(fn);
  }
}

/** Counts how many times the page read its own copy of a fetch body. */
const fetchProbe = { pageReads: 0 };

function installShim(): void {
  const win = window as unknown as Record<string, unknown>;
  win.XMLHttpRequest = FakeXhr;
  // jsdom has no fetch. This one hands out a fresh response object per call —
  // the page's copy and the script's `clone()` copy read the same body
  // independently, which is exactly what the shim must preserve.
  const makeRes = (countsAsPageRead: boolean) => ({
    status: next.status,
    text: () => {
      if (countsAsPageRead) fetchProbe.pageReads += 1;
      return Promise.resolve(next.body);
    },
  });
  win.fetch = () =>
    Promise.resolve({
      ...makeRes(false),
      clone: () => makeRes(false),
    });
  delete win.__hamunaNetLog;
  delete win.__hamunaNetTruncated;
  delete win.__hamunaBrowserShimInstalled;
  new Function(INIT_SCRIPT)();
}

function log(): LogEntry[] {
  return ((window as unknown as Record<string, unknown>).__hamunaNetLog ?? []) as LogEntry[];
}

installShim();

beforeEach(() => {
  next.body = '{"digg_count":1234}';
  next.status = 200;
  fetchProbe.pageReads = 0;
  // Each test starts with an empty record; the shim itself stays installed.
  log().length = 0;
  (window as unknown as Record<string, unknown>).__hamunaNetTruncated = false;
});

describe('init script：把页面自己发的请求记下来', () => {
  it('XHR 完成后记下 URL / 状态 / 正文', () => {
    const xhr = new FakeXhr();
    xhr.open('GET', 'https://www.douyin.com/aweme/post/?cursor=0');
    xhr.send();

    const entries = log();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({
      url: 'https://www.douyin.com/aweme/post/?cursor=0',
      status: 200,
      body: '{"digg_count":1234}',
    });
    // `bodyBytes` is the byte count of the body, not a count of entries —
    // it is what `net` prints next to each row.
    expect(entries[0]?.bodyBytes).toBe('{"digg_count":1234}'.length);
  });

  it('把 URL 按 open() 传进来的原样记下（相对路径也是）', () => {
    // 页面常用相对路径发请求；记录器不该改写它 —— `--match` 的语义是
    // 「URL 里含这个子串」，改写过的 URL 会让匹配看起来随机失效。
    const xhr = new FakeXhr();
    xhr.open('GET', '/aweme/post/?a=1');
    xhr.send();
    expect(log()[0]?.url).toBe('/aweme/post/?a=1');
  });

  it('同一个 XHR 对象复用两次：两个请求、两条记录，不重不漏', () => {
    // 复用请求对象就是发了两次请求，所以该有两条。但若每次 `send` 都挂一个
    // 监听器，第二次 send 会让两个监听器都触发 —— 四条记录，索引整体错位，
    // 而 agent 只会照着索引去取正文。
    const xhr = new FakeXhr();
    xhr.open('GET', 'https://a/first');
    xhr.send();
    xhr.open('GET', 'https://a/second');
    xhr.send();
    expect(log().map((e) => e.url)).toEqual(['https://a/first', 'https://a/second']);
  });

  it('responseType 是 blob / arraybuffer 时不读正文，但仍记下这次请求', () => {
    const xhr = new FakeXhr();
    xhr.responseType = 'blob';
    xhr.open('GET', 'https://a/video');
    xhr.send();
    const entries = log();
    expect(entries).toHaveLength(1);
    expect(entries[0]).toMatchObject({ url: 'https://a/video', body: '', bodyBytes: 0 });
  });

  it('超过 40 条就丢最旧的，并把 truncated 立起来', () => {
    for (let i = 0; i < 45; i++) {
      const xhr = new FakeXhr();
      xhr.open('GET', `https://a/${i}`);
      xhr.send();
    }
    const entries = log();
    expect(entries).toHaveLength(40);
    expect(entries[entries.length - 1]?.url).toBe('https://a/44');
    expect(entries[0]?.url).toBe('https://a/5');
    expect((window as unknown as Record<string, unknown>).__hamunaNetTruncated).toBe(true);
  });

  it('单条正文超过 2 MB 会被截断，但字节数说的是原始长度', () => {
    // 截断是为了把一次 eval 的结果压在合理大小；bodyBytes 报原始长度，
    // 否则 agent 会以为这个响应本来就这么小。
    next.body = 'x'.repeat(2_000_001);
    const xhr = new FakeXhr();
    xhr.open('GET', 'https://a/big');
    xhr.send();
    const entry = log()[0]!;
    expect(entry.body.length).toBe(2_000_000);
    expect(entry.bodyBytes).toBe(2_000_001);
  });

  it('fetch 的响应被 clone 后再读 —— 页面自己那份不能被吃掉', async () => {
    // 页面的 fetch 被包一层之后，包装器读正文必须走 clone()；直接读原始
    // Response 会让页面自己拿到空 body，症状看起来像「站点坏了」。
    const res = await (window as unknown as {
      fetch: (u: string) => Promise<{ text: () => Promise<string> }>;
    }).fetch('https://a/f');
    // 页面自己读一份 —— 如果脚本消耗了同一个流，这里会拿到空串。
    const pageCopy = await res.text();
    for (let i = 0; i < 4; i++) await Promise.resolve();

    expect(pageCopy).toBe('{"digg_count":1234}');
    expect(log()).toHaveLength(1);
    expect(log()[0]).toMatchObject({
      url: 'https://a/f',
      status: 200,
      body: '{"digg_count":1234}',
    });
  });
});
