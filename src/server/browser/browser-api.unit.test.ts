import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

// `browser-api` forwards to the Rust Management API. Mock that transport so
// the test asserts the wiring (route, method, body shape) without a live
// desktop app.
const managementApi = vi.hoisted(() => vi.fn());

vi.mock('../utils/management-api-client', () => ({
  managementApi,
}));

// The browser is owned by a Chat session; the handler resolves the id from the
// session engine. Stub it so the tests do not need a Sidecar.
const sessionContext = vi.hoisted(() => ({
  current: { sessionId: 'sess-1', workspacePath: null as string | null },
}));

vi.mock('../session-engine/selector', () => ({
  getSessionEngine: () => ({ getCurrentSessionContext: () => sessionContext.current }),
}));

vi.mock('../utils/embedded-browser-quota', () => ({
  recordEmbeddedBrowserOutcome: vi.fn(),
}));

// `ops.autoRun` 是发布闸门的唯一例外，所以这个读法必须能被测试精确控制：
// 每个用例自己决定用户有没有授权，而不是读开发机真实的 `~/.hamuna/config.json`
// （那会让测试结果取决于跑测试的这台机器装了什么）。
const appConfig = vi.hoisted(() => ({ current: {} as Record<string, unknown> }));
vi.mock('../utils/admin-config', () => ({
  loadConfig: () => appConfig.current,
}));

const {
  handleBrowserUpload,
  handleBrowserAction,
  handleBrowserClick,
  handleBrowserEval,
  handleBrowserNet,
  handleBrowserPublish,
  handleBrowserScroll,
  handleBrowserSnapshot,
} = await import('./browser-api');

describe('browser workspace plumbing', () => {
  beforeEach(() => {
    managementApi.mockReset();
    managementApi.mockResolvedValue({ ok: true, data: { url: 'https://example.com' }, opened: false });
    sessionContext.current = { sessionId: 'sess-1', workspacePath: '/home/me/sino' };
  });

  // Without the workspace the hidden-collector path in Rust refuses to create
  // anything — deliberately, because the alternative is a browser in the
  // shared profile that is logged out of every platform the user signed into.
  // So the field has to actually make it across the Sidecar hop.
  it('把会话工作区带进 POST body，Rust 才能用对 profile 建采集器', async () => {
    await handleBrowserAction('navigate', { url: 'https://example.com' });
    const [path, method, body] = managementApi.mock.calls[0];
    expect(path).toBe('/api/browser/navigate');
    expect(method).toBe('POST');
    expect(body.workspace).toBe('/home/me/sino');
  });

  it('显式 --workspace 压过会话工作区', async () => {
    await handleBrowserAction('navigate', {
      url: 'https://example.com',
      workspace: '/home/me/other',
    });
    expect(managementApi.mock.calls[0][2].workspace).toBe('/home/me/other');
  });

  // 工作区是本地路径：进 query string 就留在 Rust 的请求日志里了。
  it('GET 路径不带 workspace', async () => {
    await handleBrowserAction('state', {});
    const [path, method] = managementApi.mock.calls[0];
    expect(method).toBe('GET');
    expect(String(path)).not.toContain('workspace');
  });
});

describe('browser upload', () => {
  beforeEach(() => {
    managementApi.mockReset();
    managementApi.mockResolvedValue({
      ok: true,
      data: { selector: 'input[type=file]', name: 'cover.png', size: 2048, inputCount: 1 },
    });
  });

  it('没有目标就报错，不去碰浏览器', async () => {
    const res = await handleBrowserUpload({ file: '/tmp/cover.png' });
    expect(res.success).toBe(false);
    expect(String(res.error)).toContain('--selector');
    expect(managementApi).not.toHaveBeenCalled();
  });

  it('没有文件路径就报错', async () => {
    const res = await handleBrowserUpload({ selector: 'input[type=file]' });
    expect(res.success).toBe(false);
    expect(String(res.error)).toContain('--file');
    expect(managementApi).not.toHaveBeenCalled();
  });

  it('文件路径走 POST body，不进 query string', async () => {
    // Rust 把请求 URL 记进日志，路径进 query 就留在日志里了。
    const res = await handleBrowserUpload({
      selector: 'input[type=file]',
      file: '/workspace/ops/assets/cover.png',
    });
    expect(res.success).toBe(true);
    expect(managementApi).toHaveBeenCalledTimes(1);
    const [path, method, body] = managementApi.mock.calls[0];
    expect(path).toBe('/api/browser/upload');
    expect(method).toBe('POST');
    expect(body.file).toBe('/workspace/ops/assets/cover.png');
    expect(body.selector).toBe('input[type=file]');
    expect(body.session_id).toBe('sess-1');
    expect(res.data).toMatchObject({ uploaded: true, name: 'cover.png', size: 2048 });
  });

  it('多图上传把 files 数组原样带进 POST body', async () => {
    // Rust 一层逐个挂文件、最后一次 change。数组过不了 callBrowser 的
    // 字符串过滤，所以它必须显式补进 body —— 否则三张图静默变成一张。
    const res = await handleBrowserUpload({
      selector: 'input[type=file]',
      files: ['/a/1.png', '/a/2.png', '/a/3.png'],
    });
    expect(res.success).toBe(true);
    const body = managementApi.mock.calls[0][2] as Record<string, unknown>;
    expect(body.files).toEqual(['/a/1.png', '/a/2.png', '/a/3.png']);
    // 空串被 body 的字符串过滤丢掉，单文件字段不会同时出现 —— 不会两边都传。
    expect(body.file).toBeUndefined();
  });

  it('dispatch 认识 upload —— CLI 的 browser/upload 路由必须落到这里', async () => {
    // 之前 dispatch 里没有 upload 分支，`hamuna browser upload` 走到 Sidecar
    // 只会得到 "Unknown browser action: upload"，素材永远传不上发布页。
    const res = await handleBrowserAction('upload', {
      selector: 'input[type=file]',
      file: '/workspace/ops/assets/cover.png',
    });
    expect(res.success).toBe(true);
    expect(managementApi.mock.calls[0][0]).toBe('/api/browser/upload');
  });
});

describe('browser scroll', () => {
  beforeEach(() => {
    managementApi.mockReset();
    managementApi.mockResolvedValue({
      ok: true,
      data: {
        mode: 'delta',
        target: 'div.feed',
        offset: 1240,
        moved: 300,
        atTop: false,
        atBottom: false,
        scrollable: true,
      },
    });
  });

  it('没有指令就报错，不去碰浏览器', async () => {
    // 滚动没有默认动作 —— 无参滚动要么是「滚到哪」，要么是根本没想清楚。
    // 静默滚一屏会让 agent 以为自己看过了整页。
    const res = await handleBrowserScroll({});
    expect(res.success).toBe(false);
    expect(String(res.error)).toContain('scroll target is required');
    expect(managementApi).not.toHaveBeenCalled();
  });

  it('像素距离走 POST body，且必须是数字', async () => {
    const res = await handleBrowserScroll({ delta: 300 });
    expect(res.success).toBe(true);
    const [path, method, body] = managementApi.mock.calls[0];
    expect(path).toBe('/api/browser/scroll');
    expect(method).toBe('POST');
    // delta 是数字 —— 字符串会在 Rust 侧反序列化失败。
    expect(body.delta).toBe(300);
    expect(typeof body.delta).toBe('number');
    expect(body.session_id).toBe('sess-1');
  });

  it('目的地是字符串，走 body 不进 query string', async () => {
    await handleBrowserScroll({ to: 'bottom' });
    const [path, method, body] = managementApi.mock.calls[0];
    expect(path).toBe('/api/browser/scroll');
    expect(method).toBe('POST');
    expect(body.to).toBe('bottom');
  });

  it('不认识的destination 就地报错，不发请求', async () => {
    const res = await handleBrowserScroll({ to: 'middle' });
    expect(res.success).toBe(false);
    expect(String(res.error)).toContain('middle');
    expect(managementApi).not.toHaveBeenCalled();
  });

  it('把页面反馈的滚动结果带回来', async () => {
    // agent 要靠 atBottom 分辨「已经到 feed 末尾」和「这个页面压根不能滚」。
    const res = await handleBrowserScroll({ delta: 300 });
    expect(res.data).toMatchObject({
      scrolled: true,
      moved: 300,
      offset: 1240,
      atBottom: false,
      scrollable: true,
    });
  });

  it('dispatch 认识 scroll —— CLI 的 browser/scroll 路由必须落到这里', async () => {
    const res = await handleBrowserAction('scroll', { delta: 300 });
    expect(res.success).toBe(true);
    expect(managementApi.mock.calls[0][0]).toBe('/api/browser/scroll');
  });
});

describe('browser net', () => {
  beforeEach(() => {
    managementApi.mockReset();
    managementApi.mockResolvedValue({
      ok: true,
      data: {
        recorded: true,
        truncated: false,
        total: 9,
        entries: [
          { index: 0, url: 'https://www.douyin.com/aweme/post/?a=1', status: 200, bodyBytes: 51200, at: 1 },
          { index: 1, url: 'https://www.douyin.com/aweme/post/?a=2', status: 200, bodyBytes: 51200, at: 2 },
        ],
        body: null,
      },
    });
  });

  // 列表和正文分开走是因为一页能记 40 条响应体、每条几 MB。全打包进一次
  // IPC 就撞上「大 payload 不进 JSON」那条红线。
  it('只带列表时不动正文', async () => {
    const res = await handleBrowserNet({ match: 'aweme/post' });
    expect(res.success).toBe(true);
    const [path, method, body] = managementApi.mock.calls[0];
    expect(path).toBe('/api/browser/net');
    expect(method).toBe('POST');
    expect(body.match).toBe('aweme/post');
    expect(body).not.toHaveProperty('body_of');
    expect(res.data).toMatchObject({ recorded: true, total: 9, count: 2 });
    expect((res.data as Record<string, unknown>)?.body).toBeNull();
  });

  it('--index 走 body_of，不能用 index（那是 image-data 的）', async () => {
    await handleBrowserNet({ match: 'aweme/post', bodyOf: 1 });
    const body = managementApi.mock.calls[0][2];
    expect(body.body_of).toBe(1);
    expect(body).not.toHaveProperty('index');
  });

  it('把 Rust 顶层的 body 原样带回来', async () => {
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: { recorded: true, truncated: false, total: 1, entries: [{ index: 0, url: 'u', status: 200, bodyBytes: 3, at: 1 }], body: '{"a":1}' },
    });
    const res = await handleBrowserNet({ bodyOf: 0 });
    expect((res.data as Record<string, unknown>)?.body).toBe('{"a":1}');
  });

  // 页面在记录脚本装上之前就加载完了 —— 这不是「没请求」，是「没在记」。
  // 两者要能分开，否则 agent 会以为页面真的什么也没fetch。
  it('区分「没在记」和「没请求」', async () => {
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: { recorded: false, truncated: false, total: 0, entries: [], body: null },
    });
    const res = await handleBrowserNet({});
    expect((res.data as Record<string, unknown>)?.recorded).toBe(false);
    expect((res.data as Record<string, unknown>)?.total).toBe(0);
  });

  it('dispatch 认识 net', async () => {
    const res = await handleBrowserAction('net', { match: 'aweme/post' });
    expect(res.success).toBe(true);
    expect(managementApi.mock.calls[0][0]).toBe('/api/browser/net');
  });
});

describe('browser state dialogs', () => {
  beforeEach(() => {
    managementApi.mockReset();
    managementApi.mockResolvedValue({
      ok: true,
      data: {
        title: 'Creator console',
        url: 'https://www.douyin.com/creator-micro/content/manage',
        readyState: 'complete',
        headless: true,
        userWatching: false,
        dialogs: [
          { kind: 'confirm', message: '确定要删除这条作品吗？', at: 1 },
          { kind: 'alert', message: '保存成功', at: 2 },
        ],
      },
    });
  });

  // 页面自己的 alert/confirm/prompt 是就地答掉的（原生弹窗会卡住 webview），
  // 所以这份记录是唯一能说清「页面问过什么」的痕迹。少了它，agent 看到「点了
  // 没反应」时无从知道页面正停在一个拿到 false 的分支上。
  it('把页面弹过的对话框原样带给调用方', async () => {
    const res = await handleBrowserAction('state', {});
    expect(res.success).toBe(true);
    expect(managementApi.mock.calls[0][0]).toContain('/api/browser/state');
    const dialogs = (res.data as Record<string, unknown>)?.dialogs as Array<Record<string, unknown>>;
    expect(dialogs).toHaveLength(2);
    expect(dialogs[0]).toMatchObject({ kind: 'confirm', message: '确定要删除这条作品吗？' });
    expect(dialogs[1]).toMatchObject({ kind: 'alert', message: '保存成功' });
  });

  // Rust 那边还没有记录时（老版本 / 没弹过）也要给个数组，让调用方不必判空。
  it('没有记录时给空数组，不给 undefined', async () => {
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: { title: 't', url: 'https://example.com', readyState: 'complete' },
    });
    const res = await handleBrowserAction('state', {});
    expect((res.data as Record<string, unknown>)?.dialogs).toEqual([]);
  });
});

describe('browser snapshot', () => {
  beforeEach(() => {
    managementApi.mockReset();
    managementApi.mockResolvedValue({
      ok: true,
      data: {
        url: 'https://example.com/editor',
        title: 'Editor',
        text: 'url https://example.com/editor — Editor\n@1 textbox "标题"\n@2 button "发布"',
        count: 2,
        offscreen: 7,
        truncated: false,
        refs: { '@1': '#title', '@2': '#publish' },
      },
    });
  });

  // text 是给模型读的，refs 是给脚本解析 `@N` 的。两者必须一起回来 ——
  // 只有 text，agent 拿到编号也无从点击；只有 refs，agent 不知道编号是什么。
  it('把 text 和 refs 一起带回来，不做 markdown 转换', async () => {
    const res = await handleBrowserSnapshot({});
    expect(res.success).toBe(true);
    const [path, method] = managementApi.mock.calls[0];
    expect(path).toBe('/api/browser/snapshot');
    expect(method).toBe('POST');
    expect(res.data).toMatchObject({
      count: 2,
      offscreen: 7,
      refs: { '@1': '#title', '@2': '#publish' },
    });
    expect((res.data as Record<string, unknown>)?.text).toContain('@2 button');
  });

  it('--all 走 full_page（Rust 的字段名），不是 fullPage', async () => {
    await handleBrowserSnapshot({ fullPage: true });
    const body = managementApi.mock.calls[0][2];
    expect(body.full_page).toBe(true);
    expect(body).not.toHaveProperty('fullPage');
  });

  it('dispatch 认识 snapshot —— CLI 的 browser/snapshot 路由必须落到这里', async () => {
    const res = await handleBrowserAction('snapshot', {});
    expect(res.success).toBe(true);
    expect(managementApi.mock.calls[0][0]).toBe('/api/browser/snapshot');
  });
});

describe('browser wait and read root', () => {
  beforeEach(() => {
    managementApi.mockReset();
    managementApi.mockResolvedValue({ ok: true, data: { matched: true } });
    sessionContext.current = { sessionId: 'sess-1', workspacePath: '/home/me/sino' };
  });

  it('dispatch 认识 wait，并把 waitKind/waitTimeoutMs 转成 Rust 的 snake_case 字段', async () => {
    const res = await handleBrowserAction('wait', {
      waitKind: 'expression',
      expr: 'document.readyState === "complete"',
      waitTimeoutMs: 3000,
    });
    expect(res.success).toBe(true);
    const [path, , body] = managementApi.mock.calls[0];
    expect(path).toBe('/api/browser/wait');
    expect(body.wait_kind).toBe('expression');
    expect(body.wait_timeout_ms).toBe(3000);
  });

  it('wait 缺条件时本地拒绝，不浪费一次管理 API 调用', async () => {
    const res = await handleBrowserAction('wait', {});
    expect(res.success).toBe(false);
    expect(managementApi).not.toHaveBeenCalled();
  });

  it('read --root 把 root 原样送进 Rust', async () => {
    managementApi.mockResolvedValue({ ok: true, data: '<main><p>hi</p></main>' });
    await handleBrowserAction('read', { root: 'main' });
    expect(managementApi.mock.calls[0][0]).toBe('/api/browser/read');
    expect(managementApi.mock.calls[0][2].root).toBe('main');
  });
});

describe('browser click', () => {
  beforeEach(() => {
    managementApi.mockReset();
  });

  it('把「点完有没有变化」带回来 —— 这是 agent 停止乱点的唯一依据', async () => {
    // 以前 click 只回 {clicked:true,tag,label}，点中一个盖在遮罩下面的按钮
    // 和点中真按钮长得一模一样，agent 只能一直重试。
    managementApi.mockResolvedValue({
      ok: true,
      data: {
        tag: 'button',
        label: '发布',
        selector: 'div.editor > button:nth-of-type(2)',
        changed: false,
        urlChanged: false,
        fromUrl: 'https://creator.douyin.com/creator-micro/publish/image',
        page: { url: 'https://creator.douyin.com/creator-micro/publish/image', title: '发布图文' },
      },
    });
    const res = await handleBrowserClick({ text: '发布' });
    expect(res.data).toMatchObject({
      clicked: true,
      changed: false,
      urlChanged: false,
      selector: 'div.editor > button:nth-of-type(2)',
    });
  });

  it('测不到就说 null，不能塌成 false —— 那会让 agent 放弃一次没观测过的点击', async () => {
    managementApi.mockResolvedValue({
      ok: true,
      data: { tag: 'button', label: '发布', changed: null },
    });
    const res = await handleBrowserClick({ text: '发布' });
    expect((res.data as Record<string, unknown>)?.changed).toBeNull();
  });

  it('文本命中多个控件时把候选带回来，单个命中时不带', async () => {
    managementApi.mockResolvedValue({
      ok: true,
      data: {
        tag: 'button',
        label: '发布',
        changed: true,
        matches: [
          { tag: 'button', label: '发布', selector: 'button.publish', score: 1120 },
          { tag: 'div', label: '发布图文 支持常用', selector: 'div.toolbar', score: 460 },
        ],
      },
    });
    const many = await handleBrowserClick({ text: '发布' });
    expect((many.data as Record<string, unknown>)?.matches).toHaveLength(2);

    managementApi.mockResolvedValue({
      ok: true,
      data: { tag: 'button', label: '发布', changed: true, matches: [{ tag: 'button', label: '发布' }] },
    });
    const one = await handleBrowserClick({ text: '发布' });
    expect((one.data as Record<string, unknown>)?.matches).toBeUndefined();
  });
});

describe('browser publish', () => {
  beforeEach(() => {
    managementApi.mockReset();
  });

  // `autoRun` 只在 userWatching=false 的用例里需要给 —— 那时候代码会多探一次
  // 工作区生效设置（`/api/ops/settings`）。传 undefined 表示「没人看」这件事不该发生，
  // 不插这条 mock，调用序号也就不会错位。
  const onCreatorBackend = (
    changed = true,
    extra: Record<string, unknown> = {},
    autoRun?: Record<string, unknown> | null,
  ) => {
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        title: '抖音创作者中心',
        url: 'https://creator.douyin.com/creator-micro/content/upload',
        readyState: 'complete',
        userWatching: true,
        ...extra,
      },
    });
    if (autoRun !== undefined) {
      managementApi.mockResolvedValueOnce({ ok: true, settings: autoRun });
    }
    // 就绪探测。发布前必须先等到按钮真的能接点击 —— 否则那次点击会被页面忽略。
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        ready: true,
        waitedMs: 1200,
        label: '发布',
        url: 'https://creator.douyin.com/creator-micro/content/upload',
      },
    });
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        tag: 'button',
        label: '发布',
        changed,
        urlChanged: false,
        page: { url: 'https://creator.douyin.com/creator-micro/content/upload' },
      },
    });
    // 点完之后的判词：抖音的成功会跳到作品列表，所以这里给 success。
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        verdict: 'success',
        url: 'https://creator.douyin.com/creator-micro/content/manage',
        toasts: ['发布成功'],
        waitedMs: 800,
      },
    });
  };

  it('没有平台就报错，不去碰浏览器', async () => {
    const res = await handleBrowserPublish({ text: '发布' });
    expect(res.success).toBe(false);
    expect(String(res.error)).toContain('--platform');
    expect(managementApi).not.toHaveBeenCalled();
  });

  it('平台 id 不认识就报错（错 id 不能一路走到查规格才炸）', async () => {
    const res = await handleBrowserPublish({ platform: 'tiktok', text: '发布' });
    expect(res.success).toBe(false);
    expect(String(res.error)).toContain('tiktok');
    expect(managementApi).not.toHaveBeenCalled();
  });

  it('当前页面不在该平台后台域内就拒绝发布', async () => {
    // 授权是按平台给的 —— 抖音的授权不是"在哪都能发"的空白支票。
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        title: '别的站',
        url: 'https://example.com/post',
        readyState: 'complete',
        userWatching: true,
      },
    });
    const res = await handleBrowserPublish({ platform: 'douyin', text: '发布' });
    expect(res.success).toBe(false);
    expect(String(res.error)).toContain('creator backend');
    // 拒绝时不能已经点下去了
    expect(managementApi).toHaveBeenCalledTimes(1);
  });

  it('在后台域内才点发布，并把平台和页面带回来', async () => {
    onCreatorBackend();
    const res = await handleBrowserPublish({ platform: 'douyin', text: '发布' });
    expect(res.success).toBe(true);
    expect(res.data).toMatchObject({
      published: true,
      platform: 'douyin',
      url: 'https://creator.douyin.com/creator-micro/content/upload',
    });
    const [statePath, stateMethod] = managementApi.mock.calls[0];
    const [waitPath, waitMethod, waitBody] = managementApi.mock.calls[1];
    const [clickPath, clickMethod, clickBody] = managementApi.mock.calls[2];
    // 范围检查只带 session：发布目标的文字不进 query string（Rust 记 URL 进日志）。
    expect(statePath).toBe('/api/browser/state?session_id=sess-1');
    expect(stateMethod).toBe('GET');
    // 就绪探测先于点击，且和点击带同一份目标。
    expect(waitPath).toBe('/api/browser/publish-wait');
    expect(waitMethod).toBe('POST');
    expect(waitBody.text).toBe('发布');
    expect(clickPath).toBe('/api/browser/click');
    expect(clickMethod).toBe('POST');
    // 平台 id 只用于判定范围，不该原样发给 Rust。
    expect(clickBody.platform).toBeUndefined();
    expect(clickBody.text).toBe('发布');
  });

  it('dispatch 认识 publish —— CLI 的 browser/publish 路由必须落到这里', async () => {
    onCreatorBackend();
    const res = await handleBrowserAction('publish', { platform: 'douyin', text: '发布' });
    expect(res.success).toBe(true);
    expect(managementApi.mock.calls[2][0]).toBe('/api/browser/click');
  });

  it('按钮一直不可点 —— 不点，报「什么都没提交」并带上卡在哪', async () => {
    // 上传没处理完时点发布是一次被页面忽略的点击，外观上和"发布失败"一模一样。
    // 所以宁可不点：点了也只会让 agent 以为发过了。
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        title: '抖音创作者中心',
        url: 'https://creator.douyin.com/creator-micro/content/upload',
        readyState: 'complete',
        userWatching: true,
      },
    });
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: { ready: false, blocked: 'disabled', waitedMs: 30_000 },
    });
    const res = await handleBrowserPublish({ platform: 'douyin', text: '发布' });
    expect(res.success).toBe(false);
    expect(String(res.error)).toContain('disabled');
    expect(String(res.error)).toContain('Nothing was submitted');
    // 一次 state + 一次就绪探测，点击绝不能发生。
    expect(managementApi).toHaveBeenCalledTimes(2);
    expect(managementApi.mock.calls[1][0]).toBe('/api/browser/publish-wait');
  });

  it('平台拒绝时 verdict 是 failure，绝不报 published', async () => {
    // 抖音的失败是「一个 toast、不跳页」—— 它同样让页面变化，所以只看
    // `changed` 会把一次被拒的发布说成发帖。判词必须由平台话术决定。
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        title: '抖音创作者中心',
        url: 'https://creator.douyin.com/creator-micro/content/upload',
        readyState: 'complete',
        userWatching: true,
      },
    });
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: { ready: true, waitedMs: 900 },
    });
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        tag: 'button',
        label: '发布',
        changed: true,
        urlChanged: false,
        page: { url: 'https://creator.douyin.com/creator-micro/content/upload' },
      },
    });
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: { verdict: 'failure', toasts: ['请上传图片'], waitedMs: 700 },
    });
    const res = await handleBrowserPublish({ platform: 'douyin', text: '发布' });
    expect(res.success).toBe(true);
    expect(res.data).toMatchObject({
      published: false,
      verdict: 'failure',
      toasts: ['请上传图片'],
    });
  });

  it('判词探测带上平台规格的跳转证据与话术，而不是硬编码在 Rust 里', async () => {
    onCreatorBackend();
    await handleBrowserPublish({ platform: 'douyin', text: '发布' });
    const [path, method, body] = managementApi.mock.calls[3];
    expect(path).toBe('/api/browser/publish-verdict');
    expect(method).toBe('POST');
    expect(body.success_url).toContain('content/manage');
    // 裸「成功」会命中上传阶段留下的「上传成功」toast（2026-12-20 误报），
    // 只认明确的发布成功文案。
    expect(body.success_phrases).toContain('发布成功');
    expect(body.success_phrases).not.toContain('成功');
    // 点击前页面在 upload 页 —— 判词只认「从别处跳进作品列表」，不是本来就在。
    expect(body.start_url).toContain('content/upload');
    expect(body.failure_phrases).toContain('请上传');
  });

  it('命中的不是提交控件（导航链接）—— 不等、不点，直接报「什么都没提交」', async () => {
    // 2026-12-20 实战：--text "作品发布" 点到侧栏导航，跳到作品列表 (=成功
    // URL) 且页面残留「上传成功」toast，CLI 报 accepted，视频停在草稿箱。
    // 就绪探测现在会识别「非提交控件」并立即返回 permanent。
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        title: '抖音创作者中心',
        url: 'https://creator.douyin.com/creator-micro/content/upload',
        readyState: 'complete',
        userWatching: true,
      },
    });
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        ready: false,
        permanent: true,
        blocked: 'not a submit control (navigation link)',
        waitedMs: 5,
      },
    });
    const res = await handleBrowserPublish({ platform: 'douyin', text: '作品发布' });
    expect(res.success).toBe(false);
    expect(String(res.error)).toContain('not a publish button');
    expect(String(res.error)).toContain('Nothing was submitted');
    expect(String(res.recoveryHint?.message)).toContain('作品发布');
    // state + 就绪探测；点击与判词都不能发生。
    expect(managementApi).toHaveBeenCalledTimes(2);
    expect(managementApi.mock.calls.map((c) => c[0])).not.toContain('/api/browser/click');
  });

  it('什么都没说（不跳页、无 toast）时是 unverified，不是成功', async () => {
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        title: '抖音创作者中心',
        url: 'https://creator.douyin.com/creator-micro/content/upload',
        readyState: 'complete',
        userWatching: true,
      },
    });
    managementApi.mockResolvedValueOnce({ ok: true, data: { ready: true, waitedMs: 600 } });
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        tag: 'button',
        label: '发布',
        changed: true,
        urlChanged: false,
        page: { url: 'https://creator.douyin.com/creator-micro/content/upload' },
      },
    });
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: { verdict: 'unverified', toasts: [], waitedMs: 20_000 },
    });
    const res = await handleBrowserPublish({ platform: 'douyin', text: '发布' });
    expect(res.data).toMatchObject({ published: false, verdict: 'unverified' });
  });

  it('控件压根没出现时给出「去读页面」的下一步，而不是笼统失败', async () => {
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        title: '抖音创作者中心',
        url: 'https://creator.douyin.com/creator-micro/content/upload',
        readyState: 'complete',
        userWatching: true,
      },
    });
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: { ready: false, blocked: 'not found', waitedMs: 30_000 },
    });
    const res = await handleBrowserPublish({ platform: 'douyin', text: '发布' });
    expect(res.success).toBe(false);
    expect(String(res.error)).toContain('not found');
    expect(String(res.recoveryHint?.message)).toContain('read the page');
  });

  it('点击没让页面变化、判词也拿不到证据时不许报 published —— 那是把死点击说成发帖', async () => {
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        title: '抖音创作者中心',
        url: 'https://creator.douyin.com/creator-micro/content/upload',
        readyState: 'complete',
        userWatching: true,
      },
    });
    managementApi.mockResolvedValueOnce({ ok: true, data: { ready: true, waitedMs: 600 } });
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: { tag: 'button', label: '发布', changed: false, urlChanged: false, page: { url: 'https://creator.douyin.com/creator-micro/content/upload' } },
    });
    managementApi.mockResolvedValueOnce({ ok: true, data: { verdict: 'unverified', toasts: [], waitedMs: 20_000 } });
    const res = await handleBrowserPublish({ platform: 'douyin', text: '发布' });
    // 请求本身成功（点击确实发出去了），但效果判定是「没变化」。
    expect(res.success).toBe(true);
    expect((res.data as Record<string, unknown>)?.published).toBe(false);
  });

  it('判词说成功但点击快照没拍到变化（SPA 慢半拍跳页）→ 仍算 accepted', async () => {
    // 2026-12-21 小红书实测：点「发布」后页面稍晚才跳回 /publish/publish?published=true，
    // click 的 after 快照还是旧文档（changed=false）；判词轮询等到了跳转。
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        title: '小红书创作服务平台',
        url: 'https://creator.xiaohongshu.com/publish/publish?from=homepage&target=image',
        readyState: 'complete',
        userWatching: true,
      },
    });
    managementApi.mockResolvedValueOnce({ ok: true, data: { ready: true, waitedMs: 600 } });
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: { tag: 'button', label: '发布', changed: false, urlChanged: false, page: { url: 'https://creator.xiaohongshu.com/publish/publish?from=homepage&target=image' } },
    });
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: { verdict: 'success', url: 'https://creator.xiaohongshu.com/publish/publish?source=&published=true', toasts: [], waitedMs: 4000 },
    });
    const res = await handleBrowserPublish({ platform: 'xiaohongshu', text: '发布' });
    expect(res.success).toBe(true);
    expect((res.data as Record<string, unknown>)?.published).toBe(true);
    const verdictBody = managementApi.mock.calls[3][2] as Record<string, unknown>;
    expect(verdictBody.success_url_markers).toEqual(['published=true']);
  });

  // 没人看得见的地方发布 = 一条没人看见的帖子。审批链之所以有意义，就是用户
  // 能看着那个点击落地；在任何一块屏幕上都没露面的页面里点发布，等于给定时
  // 任务开了一个用户从没授予过的发布权限。
  //
  // 授权读的是**本工作区台账**（`settings.autoRun`），不是全局 `config.ops`：
  // 授权跟着号走，一个工作区开了不该让另一个也放开。
  // 闸门读的是**生效设置**端点（`/api/ops/settings`，Rust 侧含一次性迁移），
  // 不是裸台账 —— 缺省合并只有一份权威实现。
  const opsSettings = (settings: Record<string, unknown> | null) => ({
    ok: true,
    settings,
  });

  it('没人在看、也没授权自动运营 → 拒绝发布，连点击都不发', async () => {
    // 台账里 settings 为空 = 这个工作区从没开过任何开关。
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        title: '抖音创作者中心',
        url: 'https://creator.douyin.com/creator-micro/content/upload',
        readyState: 'complete',
        headless: true,
        userWatching: false, // 采集器还在隐藏态 / 板子收起了
      },
    });
    managementApi.mockResolvedValueOnce(opsSettings({ autoRun: false }));
    const res = await handleBrowserPublish({ platform: 'douyin', text: '发布' });
    expect(res.success).toBe(false);
    // 提示要指到具体的下一步，不能只说「不行」。
    expect(String(res.error)).toContain('collector board');
    // state 探测 + 授权读取；点击与就绪探测都不能发生。
    const paths = managementApi.mock.calls.map((call) => String(call[0]));
    expect(paths).toContain('/api/browser/state?session_id=sess-1');
    expect(paths).toContain('/api/ops/settings');
    expect(paths.some((p) => p.startsWith('/api/browser/click'))).toBe(false);
    expect(paths.some((p) => p.startsWith('/api/browser/publish-wait'))).toBe(false);
  });

  // `settings.autoRun` 是那道光栅唯一的例外：用户事先授权了无人值守发布。
  // 但放开只是「不要求有人在屏幕前」，下面每一道都还在 —— 平台域校验照样拦，
  // 就绪等待照样等，回读验证照样可能判 `unverified`。
  it('开了自动运营 → 没人在看也能发，但仍然要等按钮就绪、回读核实', async () => {
    onCreatorBackend(true, { headless: true, userWatching: false }, { autoRun: true });
    const res = await handleBrowserPublish({ platform: 'douyin', text: '发布' });
    expect(res.success).toBe(true);
    expect((res.data as Record<string, unknown>)?.published).toBe(true);
    // 就绪探测与点击都在，没有被「授权了就直接点」跳过。
    const paths = managementApi.mock.calls.map((call) => call[0]);
    expect(paths.some((p) => String(p).startsWith('/api/browser/publish-wait'))).toBe(true);
    expect(paths.some((p) => String(p).startsWith('/api/browser/click'))).toBe(true);
  });

  it('开了自动运营也拦域外页面 —— 授权放的是「有没有人看」，不是「能不能在哪发」', async () => {
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        title: '别的站',
        url: 'https://example.com/post',
        readyState: 'complete',
        headless: true,
        userWatching: false,
      },
    });
    managementApi.mockResolvedValueOnce(opsSettings({ autoRun: true }));
    const res = await handleBrowserPublish({ platform: 'douyin', text: '发布' });
    expect(res.success).toBe(false);
    expect(String(res.error)).toContain('creator backend');
    expect(managementApi).toHaveBeenCalledTimes(2);
  });

  it('开关的值不是字面量 true 都不放行 —— 坏掉的台账不能静默变成授权', async () => {
    // `"true"` / `1` / `{}` 都曾出现在「用户手改台账」的现场里。
    for (const autoRun of ['true', 1, {}, null]) {
      managementApi.mockReset();
      managementApi.mockResolvedValueOnce({
        ok: true,
        data: {
          title: '抖音创作者中心',
          url: 'https://creator.douyin.com/creator-micro/content/upload',
          readyState: 'complete',
          headless: true,
          userWatching: false,
        },
      });
      managementApi.mockResolvedValueOnce(opsSettings({ autoRun }));
      const res = await handleBrowserPublish({ platform: 'douyin', text: '发布' });
      expect(res.success, `autoRun=${JSON.stringify(autoRun)} 不该放行`).toBe(false);
    }
  });

  it('台账读不出来 → 按未授权处理，不放行', async () => {
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        title: '抖音创作者中心',
        url: 'https://creator.douyin.com/creator-micro/content/upload',
        readyState: 'complete',
        headless: true,
        userWatching: false,
      },
    });
    // 读设置失败 ≠ 授权。坏掉的东西绝不能静默变成放行。
    managementApi.mockRejectedValueOnce(new Error('sidecar down'));
    const res = await handleBrowserPublish({ platform: 'douyin', text: '发布' });
    expect(res.success).toBe(false);
  });

  it('Chat 在前台但浏览器分屏关着 —— 同样拒绝，提示走面板', async () => {
    // 这是最容易漏的一档：headless=false 看起来「有面板」，页面却不在屏幕上。
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        title: '抖音创作者中心',
        url: 'https://creator.douyin.com/creator-micro/content/upload',
        readyState: 'complete',
        headless: false,
        userWatching: false,
      },
    });
    managementApi.mockResolvedValueOnce(opsSettings({ autoRun: false }));
    const res = await handleBrowserPublish({ platform: 'douyin', text: '发布' });
    expect(res.success).toBe(false);
    expect(String(res.error)).toContain('browser panel');
    // state 探测 + 授权读取（台账说没开），然后就停了。
    expect(managementApi).toHaveBeenCalledTimes(2);
  });

  it('采集器被接管到板上、用户正看着 —— 可以发布', async () => {
    // 「不在 Chat 里就用采集器板」：板子是那条通道唯一的表面，
    // 这个页面上发布必须合法，否则非 Chat 会话永远发不出去。
    onCreatorBackend(true, { headless: true, userWatching: true });
    const res = await handleBrowserPublish({ platform: 'douyin', text: '发布' });
    expect(res.success).toBe(true);
    expect((res.data as Record<string, unknown>)?.published).toBe(true);
  });
});

describe('browser publish · 运营工作区合规闸门（G136）', () => {
  // 合规关的结论落在 `ops/assets/<assetId>.plan.json::compliance.publish`。
  // 运营工作区里发布前服务端必须读它并校验；非运营工作区（没有
  // `ops/state.json`）行为不变。闸门在碰浏览器之前，拒的时候
  // `managementApi` 一次都不能被调用。
  const dirs: string[] = [];

  const makeOpsWorkspace = (plan?: unknown, assetId = 'asset-ok'): string => {
    const dir = mkdtempSync(join(tmpdir(), 'ops-publish-gate-'));
    dirs.push(dir);
    mkdirSync(join(dir, 'ops/assets'), { recursive: true });
    writeFileSync(join(dir, 'ops/state.json'), '{}');
    if (plan !== undefined) {
      writeFileSync(join(dir, `ops/assets/${assetId}.plan.json`), JSON.stringify(plan));
    }
    return dir;
  };

  const passingPlan = () => {
    const now = Date.now();
    return {
      version: 1,
      compliance: {
        plan: { verdict: 'pass', checkedAt: new Date(now - 30 * 60_000).toISOString() },
        publish: { verdict: 'pass', checkedAt: new Date(now - 60_000).toISOString() },
      },
    };
  };

  /** 走完一次成功发布需要的 4 次 Management API 调用。 */
  const mockPublishFlow = () => {
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        title: '抖音创作者中心',
        url: 'https://creator.douyin.com/creator-micro/content/upload',
        readyState: 'complete',
        userWatching: true,
      },
    });
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        ready: true,
        waitedMs: 1200,
        label: '发布',
        url: 'https://creator.douyin.com/creator-micro/content/upload',
      },
    });
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        tag: 'button',
        label: '发布',
        changed: true,
        urlChanged: false,
        page: { url: 'https://creator.douyin.com/creator-micro/content/upload' },
      },
    });
    managementApi.mockResolvedValueOnce({
      ok: true,
      data: {
        verdict: 'success',
        url: 'https://creator.douyin.com/creator-micro/content/manage',
        toasts: ['发布成功'],
        waitedMs: 800,
      },
    });
  };

  beforeEach(() => {
    managementApi.mockReset();
  });

  afterEach(() => {
    sessionContext.current = { sessionId: 'sess-1', workspacePath: '/home/me/sino' };
    for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
  });

  it('运营工作区没带 --asset-id → 拒绝，不碰浏览器', async () => {
    sessionContext.current = { sessionId: 'sess-1', workspacePath: makeOpsWorkspace(passingPlan()) };
    const res = await handleBrowserPublish({ platform: 'douyin', text: '发布' });
    expect(res.success).toBe(false);
    expect(String(res.error)).toContain('--asset-id');
    expect(managementApi).not.toHaveBeenCalled();
  });

  it('plan.json 不存在 / 没有 publish 记录 / fail / 过期 → 拒绝，不碰浏览器', async () => {
    const cases: Array<{ name: string; workspace: string }> = [
      { name: '缺文件', workspace: makeOpsWorkspace(undefined) },
      {
        name: '缺 publish 记录',
        workspace: makeOpsWorkspace({
          compliance: {
            plan: { verdict: 'pass', checkedAt: new Date(Date.now() - 30 * 60_000).toISOString() },
          },
        }),
      },
      {
        name: 'verdict fail',
        workspace: makeOpsWorkspace({
          compliance: {
            plan: { verdict: 'pass', checkedAt: new Date(Date.now() - 30 * 60_000).toISOString() },
            publish: { verdict: 'fail', checkedAt: new Date(Date.now() - 60_000).toISOString() },
          },
        }),
      },
      {
        name: '超过 24 小时',
        workspace: makeOpsWorkspace({
          compliance: {
            plan: { verdict: 'pass', checkedAt: new Date(Date.now() - 48 * 60 * 60_000).toISOString() },
            publish: { verdict: 'pass', checkedAt: new Date(Date.now() - 25 * 60 * 60_000).toISOString() },
          },
        }),
      },
    ];
    for (const c of cases) {
      managementApi.mockReset();
      sessionContext.current = { sessionId: 'sess-1', workspacePath: c.workspace };
      const res = await handleBrowserPublish({
        platform: 'douyin',
        text: '发布',
        assetId: 'asset-ok',
      });
      expect(res.success, c.name).toBe(false);
      expect(String(res.error), c.name).toContain('Compliance gate');
      expect(managementApi, c.name).not.toHaveBeenCalled();
    }
  });

  it('合规记录通过 → 正常走完发布流程', async () => {
    sessionContext.current = { sessionId: 'sess-1', workspacePath: makeOpsWorkspace(passingPlan()) };
    mockPublishFlow();
    const res = await handleBrowserPublish({
      platform: 'douyin',
      text: '发布',
      assetId: 'asset-ok',
    });
    expect(res.success).toBe(true);
    expect((res.data as Record<string, unknown>)?.published).toBe(true);
  });

  it('--workspace 指去非运营目录也绕不过：判定以当前会话工作区为准', async () => {
    sessionContext.current = { sessionId: 'sess-1', workspacePath: makeOpsWorkspace(passingPlan()) };
    const otherDir = mkdtempSync(join(tmpdir(), 'not-ops-'));
    dirs.push(otherDir);
    const res = await handleBrowserPublish({
      platform: 'douyin',
      text: '发布',
      workspace: otherDir,
    });
    expect(res.success).toBe(false);
    expect(String(res.error)).toContain('--asset-id');
    expect(managementApi).not.toHaveBeenCalled();
  });

  it('非运营工作区不受闸门约束（不需要 --asset-id）', async () => {
    const plain = mkdtempSync(join(tmpdir(), 'plain-ws-'));
    dirs.push(plain);
    sessionContext.current = { sessionId: 'sess-1', workspacePath: plain };
    mockPublishFlow();
    const res = await handleBrowserPublish({ platform: 'douyin', text: '发布' });
    expect(res.success).toBe(true);
  });
});

// callBrowser 曾用手写白名单拼 POST body，漏了 x/y/dx/mode/key/root/html/full：
// 2026-12-21 小红书实测 `click-xy` 到 Rust 报「A point is required」，`press` 丢
// key。这里逐个钉住不经白名单的字段确实到达 Rust（camelCase → snake_case）。
describe('browser POST body forwarding（非白名单字段）', () => {
  beforeEach(() => {
    managementApi.mockReset();
    managementApi.mockResolvedValue({ ok: true, data: {}, opened: false });
    sessionContext.current = { sessionId: 'sess-1', workspacePath: '/home/me/sino' };
  });

  it('click-xy 把 x / y 以数字发给 Rust', async () => {
    const res = await handleBrowserAction('click-xy', { x: 104, y: 214 });
    expect(res.success).toBe(true);
    const body = managementApi.mock.calls[0][2] as Record<string, unknown>;
    expect(body.x).toBe(104);
    expect(body.y).toBe(214);
  });

  it('scroll-at 带 x / y / mode / delta / dx', async () => {
    const res = await handleBrowserAction('scroll-at', {
      x: 400,
      y: 500,
      mode: 'drag',
      delta: -300,
      dx: 12,
    });
    expect(res.success).toBe(true);
    const body = managementApi.mock.calls[0][2] as Record<string, unknown>;
    expect(body).toMatchObject({ x: 400, y: 500, mode: 'drag', delta: -300, dx: 12 });
  });

  it('press 把 key 发给 Rust', async () => {
    await handleBrowserAction('press', { key: 'Enter' });
    const body = managementApi.mock.calls[0][2] as Record<string, unknown>;
    expect(body.key).toBe('Enter');
  });

  it('paste 把 html 发给 Rust', async () => {
    await handleBrowserAction('paste', {
      selector: '[contenteditable=true]',
      value: '标题',
      html: '<p>标题</p>',
    });
    const body = managementApi.mock.calls[0][2] as Record<string, unknown>;
    expect(body.html).toBe('<p>标题</p>');
  });

  it('screenshot 的 full 与 snapshot 的 root 走 snake_case 字段名', async () => {
    await handleBrowserAction('screenshot', { full: true });
    expect((managementApi.mock.calls[0][2] as Record<string, unknown>).full).toBe(true);
    managementApi.mockReset();
    managementApi.mockResolvedValue({ ok: true, data: {}, opened: false });
    await handleBrowserAction('snapshot', { root: '#main' });
    expect((managementApi.mock.calls[0][2] as Record<string, unknown>).root).toBe('#main');
  });

  it('platform / assetId 仍然不下发给 Rust', async () => {
    await handleBrowserAction('click', { text: '发布', platform: 'xiaohongshu', assetId: 'a1' });
    const body = managementApi.mock.calls[0][2] as Record<string, unknown>;
    expect(body.platform).toBeUndefined();
    expect(body.asset_id).toBeUndefined();
    expect(body.assetId).toBeUndefined();
  });
});

describe('browser eval', () => {
  beforeEach(() => {
    managementApi.mockReset();
    sessionContext.current = { sessionId: 'sess-1', workspacePath: '/home/me/sino' };
  });

  it('把表达式放进 POST body，并把页面返回值原样交出去', async () => {
    const cards = [{ id: '7710464778167392890', lines: ['400', '斗南买花'] }];
    managementApi.mockResolvedValue({ ok: true, data: cards, opened: false });

    const res = await handleBrowserEval({ expr: '[...document.querySelectorAll("a")]' });

    const [path, method, body] = managementApi.mock.calls[0];
    expect(path).toBe('/api/browser/eval');
    expect(method).toBe('POST');
    expect(body.expr).toBe('[...document.querySelectorAll("a")]');
    // 表达式不是本地路径，和 workspace 不同 —— 它可以随请求体走。
    expect(body.workspace).toBe('/home/me/sino');
    // 数组也要原样返回：`payloadOf` 只收对象，会把这个数组吞成 {}。
    expect(res.success).toBe(true);
    expect(res.data).toEqual({ result: cards });
  });

  it('标量同样原样返回', async () => {
    managementApi.mockResolvedValue({ ok: true, data: 42, opened: false });
    const res = await handleBrowserEval({ expr: '1+41' });
    expect(res.data).toEqual({ result: 42 });
  });

  it('空表达式直接报错，不去碰浏览器', async () => {
    const res = await handleBrowserEval({ expr: '   ' });
    expect(res.success).toBe(false);
    expect(String(res.error)).toContain('expression');
    expect(managementApi).not.toHaveBeenCalled();
  });
});
