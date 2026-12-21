import { describe, expect, it, vi } from 'vitest';

import { runBrowserScript, type BrowserCallApi } from './browser-script';

/** A `callApi` stub that answers from a route → data table. */
function stubApi(table: Record<string, Record<string, unknown>>): BrowserCallApi {
  return vi.fn(async (route: string) => ({
    success: true,
    data: table[route] ?? {},
  })) as unknown as BrowserCallApi;
}

const SNAPSHOT = {
  url: 'https://example.com',
  title: 'Example',
  text: '@1 textbox "搜索"\n@2 button "发布"',
  count: 2,
  offscreen: 0,
  truncated: false,
  refs: { '@1': '#q', '@2': '#publish' },
};

describe('browser script', () => {
  const run = (code: string, table: Record<string, Record<string, unknown>>, timeoutMs = 5_000) => {
    const lines: string[] = [];
    const callApi = stubApi(table);
    return {
      callApi,
      lines,
      result: runBrowserScript({
        code,
        timeoutMs,
        base: { sessionId: 'sess-1' },
        callApi,
        log: (line) => lines.push(line),
        sleep: () => Promise.resolve(),
      }),
    };
  };

  // 编号是快照的产物，不是页面属性。`@2` 必须解析成**那次快照**给出的
  // selector —— 否则脚本会点到一个碰巧排在第 2 位的元素。
  it('解析 @N 为最近一次 snapshot 的 selector', async () => {
    const { callApi, result } = run(
      "await page.snapshot();\nawait page.click('@2');",
      { 'browser/snapshot': SNAPSHOT },
    );
    await result;
    const click = (callApi as unknown as { mock: { calls: unknown[][] } }).mock.calls
      .find((c) => c[0] === 'browser/click');
    expect(click?.[1]).toMatchObject({ sessionId: 'sess-1', selector: '#publish' });
  });

  // 陈旧编号是最坏的失败模式：点错元素不会有任何报错信号。
  it('没有快照时用 @N 直接报错，而不是猜一个 selector', async () => {
    const { result } = run("await page.click('@1');", {});
    const res = await result;
    expect(res.success).toBe(false);
    expect(res.error).toContain('not a ref from the latest snapshot');
  });

  it('snapshot 把可操作树打进 log —— 调用它就是为了看', async () => {
    const { lines, result } = run('await page.snapshot();', { 'browser/snapshot': SNAPSHOT });
    await result;
    expect(lines.join('\n')).toContain('@2 button "发布"');
  });

  // 子树快照的 ref 仍然必须解析成页面级 selector：Rust 侧用它找到根，
  // 发一个 `@2` 过去只会是一条匹配不到任何元素的 CSS。
  it('snapshot({ root }) 把 @N 解析成 selector 再发', async () => {
    const { callApi, result } = run(
      "await page.snapshot();\nawait page.snapshot({ root: '@2' });",
      { 'browser/snapshot': SNAPSHOT },
    );
    await result;
    const calls = (callApi as unknown as { mock: { calls: unknown[][] } }).mock.calls
      .filter((c) => c[0] === 'browser/snapshot');
    expect(calls[1]?.[1]).toMatchObject({ root: '#publish' });
  });

  // text= 目标没有 selector 可发；静默退化成整页会让人以为拿到了子树。
  it('snapshot({ root: text=… }) 不发 root，并明说退回了整页', async () => {
    const { callApi, lines, result } = run(
      "await page.snapshot({ root: 'text=设置' });",
      { 'browser/snapshot': SNAPSHOT },
    );
    await result;
    const call = (callApi as unknown as { mock: { calls: unknown[][] } }).mock.calls
      .find((c) => c[0] === 'browser/snapshot');
    expect(call?.[1]).not.toHaveProperty('root');
    expect(lines.join('\n')).toContain('showing the whole page');
  });

  it('waitFor* 直接走 browser/wait，一轮请求等完不再自己轮询', async () => {
    const { callApi, result } = run(
      [
        "await page.waitForSelector('#go');",
        "await page.waitForURL('/done');",
        "await page.waitForFunction('document.readyState === \"complete\"', { timeout: 3000 });",
      ].join('\n'),
      {},
    );
    await result;
    const waits = (callApi as unknown as { mock: { calls: unknown[][] } }).mock.calls
      .filter((c) => c[0] === 'browser/wait')
      .map((c) => c[1]);
    expect(waits[0]).toMatchObject({ waitKind: 'selector', selector: '#go', waitTimeoutMs: 15000 });
    expect(waits[1]).toMatchObject({ waitKind: 'url', url: '/done' });
    expect(waits[2]).toMatchObject({
      waitKind: 'expression',
      expr: 'document.readyState === "complete"',
      waitTimeoutMs: 3000,
    });
  });

  it('read({ root }) 把 @N 解析成 selector；read() 不带 root', async () => {
    const { callApi, result } = run(
      "await page.snapshot();\nawait page.read();\nawait page.read({ root: '@2' });",
      { 'browser/snapshot': SNAPSHOT, 'browser/read': { markdown: '# hi', url: 'https://example.com' } },
    );
    await result;
    const reads = (callApi as unknown as { mock: { calls: unknown[][] } }).mock.calls
      .filter((c) => c[0] === 'browser/read');
    expect(reads[0]?.[1]).not.toHaveProperty('root');
    expect(reads[1]?.[1]).toMatchObject({ root: '#publish' });
  });

  it('脚本抛错时带回原错误，success 为 false', async () => {
    const { result } = run("throw new Error('boom');", {});
    const res = await result;
    expect(res.success).toBe(false);
    expect(res.error).toContain('boom');
  });

  // 坐标与 locator 是 ego 脚本的核心卖点：一次进程里画布点和 DOM 目标混用。
  // locator 必须原样透传（页面侧才认识 `loc=role:` / `xpath=`），不能被 CLI
  // 当成 CSS 改写，否则富文本标题框永远定位不到。
  it('clickXY / paste / scrollAt 走各自端点，locator 原样透传', async () => {
    const { callApi, result } = run(
      [
        'await page.clickXY(420, 260);',
        'await page.paste(`loc=role:textbox[name="标题"]`, "正文", { html: "<p>正文</p>" });',
        'await page.scrollAt(400, 500, { mode: "drag", dx: -120, dy: 0 });',
      ].join('\n'),
      {},
    );
    await result;
    const calls = (callApi as unknown as { mock: { calls: unknown[][] } }).mock.calls;
    const byRoute = (route: string) => calls.find((c) => c[0] === route)?.[1];

    expect(byRoute('browser/click-xy')).toMatchObject({ x: 420, y: 260 });
    expect(byRoute('browser/paste')).toMatchObject({
      selector: 'loc=role:textbox[name="标题"]',
      value: '正文',
      html: '<p>正文</p>',
    });
    expect(byRoute('browser/scroll-at')).toMatchObject({ x: 400, y: 500, mode: 'drag', dx: -120 });
  });

  it('scrollAt 的 wheelTo 没有目标时直接报错，而不是空滚 20 轮', async () => {
    const { result } = run("await page.scrollAt(10, 10, { mode: 'wheelTo' });", {});
    const res = await result;
    expect(res.success).toBe(false);
    expect(res.error).toContain('needs a target');
  });

  it('screenshot --all 只发 full，其余什么都不带', async () => {
    const { callApi, result } = run('await page.screenshot({ all: true });', {});
    await result;
    const call = (callApi as unknown as { mock: { calls: unknown[][] } }).mock.calls
      .find((c) => c[0] === 'browser/screenshot');
    expect(call?.[1]).toMatchObject({ full: true });
    expect(call?.[1]).not.toHaveProperty('selector');
  });

  // 巨型页面渲染可能把整个脚本挂死到总超时。截图有自己的预算，超时要说清
  // 是「这一页太重」，而不是让 agent 以为脚本写错了。
  it('screenshot 到达自己的预算就放弃，并说明页面太重', async () => {
    const callApi = vi.fn(() => new Promise(() => {})) as unknown as BrowserCallApi;
    const res = await runBrowserScript({
      code: 'await page.screenshot({ timeout: 20 });',
      timeoutMs: 5_000,
      base: { sessionId: 'sess-1' },
      callApi,
      log: () => {},
      sleep: () => Promise.resolve(),
    });
    expect(res.success).toBe(false);
    expect(res.error).toContain('gave up after 20ms');
  });

  it('exposes --param values to the script as params and defaults to an empty object', async () => {
    const lines: string[] = [];
    const callApi = stubApi({ 'browser/fill': {} });
    const res = await runBrowserScript({
      code: "await page.fill('#title', params.title);\nreturn params;",
      timeoutMs: 5_000,
      base: { sessionId: 'sess-1' },
      callApi,
      params: { title: '标题' },
      log: (line) => lines.push(line),
      sleep: () => Promise.resolve(),
    });
    expect(res.success).toBe(true);
    expect(res.data).toEqual({ title: '标题' });
    const fill = (callApi as unknown as { mock: { calls: unknown[][] } }).mock.calls
      .find((c) => c[0] === 'browser/fill');
    expect(fill?.[1]).toMatchObject({ selector: '#title', value: '标题' });

    const noParams = await runBrowserScript({
      code: 'return params;',
      timeoutMs: 5_000,
      base: {},
      callApi,
      log: () => {},
      sleep: () => Promise.resolve(),
    });
    expect(noParams.success).toBe(true);
    expect(noParams.data).toEqual({});
  });
});
