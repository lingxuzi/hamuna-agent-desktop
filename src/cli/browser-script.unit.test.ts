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

  it('脚本抛错时带回原错误，success 为 false', async () => {
    const { result } = run("throw new Error('boom');", {});
    const res = await result;
    expect(res.success).toBe(false);
    expect(res.error).toContain('boom');
  });
});
