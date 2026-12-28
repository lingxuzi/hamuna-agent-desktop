import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import type { OpsState } from '../../../shared/ops';
import { emptyOpsState } from '../../../shared/ops';
import { ToastProvider } from '@/components/Toast';
import OpsPanel from './OpsPanel';

// 账号视图的回归护栏。
//
// 这条线最要紧的一条不变量：**账号是工作区级的**。台账落在 `ops/state.json`
// 里，而那个文件在工作区目录下。写错工作区 = 把 A 账号体系的号写进 B 工作区
// 的台账 —— 表面上登录态没串（cookie 是分 profile 的），台账却串了：界面上
// 显示「已登录」，真正发布时那个工作区的浏览器根本不是这个号。

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  listenWithCleanup: vi.fn(),
  isTauri: true,
  browserProps: null as Record<string, unknown> | null,
}));

vi.mock('@/utils/browserMock', () => ({ isTauriEnvironment: () => mocks.isTauri }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: mocks.invoke }));
vi.mock('@/utils/tauriListen', () => ({ listenWithCleanup: mocks.listenWithCleanup }));
// 浏览器面板是原生 webview，dom 里没有。替换成一个只把 props 记下来的壳，
// 这样测试能直接驱动「页面报了个新 URL」这条登录成功路径。
vi.mock('@/components/BrowserPanel', () => ({
  default: (props: Record<string, unknown>) => {
    mocks.browserProps = props;
    return <div data-testid="browser-panel" />;
  },
}));

const WORKSPACE = '/ws/sino';

function stateWithAccounts(): OpsState {
  const base = emptyOpsState();
  return {
    ...base,
    accounts: [
      {
        id: 'acc-xiaohongshu',
        platform: 'xiaohongshu',
        displayName: '露营装备小王',
        loginState: 'success',
        lastCheckedAt: '2026-11-10T08:00:00.000Z',
        createdAt: '2026-11-10T08:00:00.000Z',
        updatedAt: '2026-11-10T08:00:00.000Z',
      },
      {
        id: 'acc-douyin',
        platform: 'douyin',
        displayName: '',
        loginState: 'expired',
        lastCheckedAt: null,
        createdAt: '2026-11-10T08:00:00.000Z',
        updatedAt: '2026-11-10T08:00:00.000Z',
      },
    ],
  };
}

function renderPanel() {
  return render(
    <ToastProvider>
      <OpsPanel workspace={WORKSPACE} onClose={vi.fn()} onSendToAgent={vi.fn()} />
    </ToastProvider>,
  );
}

/** 找到写台账的那次 invoke。 */
function upsertCall() {
  return mocks.invoke.mock.calls.find((call) => call[0] === 'cmd_ops_upsert');
}

/** 把某次写台账的调用按平台取出来（重新登录会连写两条）。 */
function upsertCallsFor(platform: string) {
  return mocks.invoke.mock.calls
    .filter((call) => call[0] === 'cmd_ops_upsert')
    .map((call) => call[1]?.item as Record<string, unknown>)
    .filter((item) => item?.kind === 'account' && item?.platform === platform);
}

function invokeCall(command: string) {
  return mocks.invoke.mock.calls.find((call) => call[0] === command);
}

async function openAccounts() {
  const user = userEvent.setup();
  renderPanel();
  await user.click(await screen.findByRole('button', { name: '账号' }));
  return user;
}

/** 左栏花名册点一行，右栏详情台切到这个平台。 */
async function selectPlatform(user: ReturnType<typeof userEvent.setup>, id: string) {
  const row = document.querySelector(`.ops-acc-row[data-p="${id}"]`);
  expect(row).toBeTruthy();
  await user.click(row as HTMLElement);
}

/**
 * 点「重新登录」，走过确认框，等接管视图挂上。
 *
 * 重新登录必须确认 —— 那一步会真的把人登出，且视频号 / 公众号共用的
 * cookie 会让兄弟平台一起掉线。
 */
async function relogin(user: ReturnType<typeof userEvent.setup>) {
  // 详情台顶部那颗「重新登录」是选中平台唯一的入口。
  await user.click(await screen.findByRole('button', { name: '重新登录' }));
  const dialog = await screen.findByRole('dialog');
  await user.click(within(dialog).getByRole('button', { name: '退出并重新登录' }));
  await waitFor(() => expect(mocks.browserProps).toBeTruthy());
  // 接管视图要等原生 webview 建起来才开始清 cookie —— 真实面板在这一刻回调。
  // 清完还会重开登录页，那之后探针才允许判登录。
  await waitFor(() => {
    act(() => (mocks.browserProps?.onBrowserCreated as () => void)());
    expect(invokeCall('cmd_browser_navigate')).toBeTruthy();
  });
}

describe('OpsPanel 账号视图', () => {
  beforeEach(async () => {
    mocks.invoke.mockReset();
    mocks.listenWithCleanup.mockReset();
    mocks.isTauri = true;
    mocks.browserProps = null;
    mocks.invoke.mockResolvedValue(stateWithAccounts());
    await i18n.changeLanguage('zh-CN');
  });

  it('账号视图列出每个平台与它的登录态', async () => {
    await openAccounts();

    // 顶栏那个入口按钮与卡标题同名，两个都在。
    expect((await screen.findAllByText('账号')).length).toBeGreaterThan(1);
    // 七个平台永远都在 —— 没账号不等于没这个平台。
    // 角标与平台名都是平台名（「抖音」的角标就是「抖音」），按卡里的平台名取。
    const names = Array.from(document.querySelectorAll('.ops-acc-row-name')).map(
      (el) => el.textContent,
    );
    expect(names).toEqual(['小红书', '抖音', '快手', '微信视频号', 'B站', '知乎', '微信公众号']);
    // 登录态按台账里的记录显示，不是一律「未登录」：小红书已登录、
    // 抖音已失效、其余五个还没记录过。
    //
    // 花名册行尾是状态圆点，色相由修饰类给出（good/bad/mut）；
    // 选中平台的详情台头部复用通用 `.ops-chip`。断言修饰类而不是写死颜色：
    // 颜色归 DESIGN.md 管，这里只钉语义。
    const rows = Array.from(document.querySelectorAll('.ops-acc-row'));
    expect(rows).toHaveLength(7);
    expect(rows[0]?.querySelector('.ops-acc-dot')?.className).toContain('good');
    expect(rows[1]?.querySelector('.ops-acc-dot')?.className).toContain('bad');
    expect(rows[2]?.querySelector('.ops-acc-dot')?.className).toContain('mut');
    expect(document.querySelector('.ops-acc-hero .ops-chip')?.className).toContain('good');
    expect(screen.getByText('已登录')).toBeInTheDocument();
    expect(screen.getByText('已失效')).toBeInTheDocument();
    expect(screen.getAllByText('未登录')).toHaveLength(5);
  });

  it('账号卡的平台色块复用 .ops-lg，与面板其他地方同一个平台同一块颜色', async () => {
    await openAccounts();

    // 字牌曾经是账号卡私有的 `.ops-thumb`：同一个平台在轮次卡里是彩色方块、
    // 在账号卡里是灰方块，读的人认不出是同一个平台。现在统一复用 `.ops-lg`
    // （样式由 `data-p` 给品牌色），这条断言钉住的是「不许再长出私有字牌」。
    const thumbs = Array.from(document.querySelectorAll('.ops-acc-row .ops-lg'));
    expect(thumbs).toHaveLength(7);
    expect(thumbs.map((el) => el.getAttribute('data-p'))).toEqual([
      'xiaohongshu',
      'douyin',
      'kuaishou',
      'weixin-channels',
      'bilibili',
      'zhihu',
      'wechat-mp',
    ]);
    // 32px 方块放得下两三个字，不必再砍成首字。
    expect(thumbs.map((el) => el.textContent)).toEqual([
      '小红',
      '抖音',
      '快手',
      '视频',
      'B站',
      '知乎',
      '公众号',
    ]);
  });

  it('改账号名写回这个工作区的台账', async () => {
    const user = await openAccounts();

    // 详情台只渲染选中平台一个备注名输入框：默认停在第一个已登录的小红书。
    const input = screen.getByPlaceholderText('添加备注名（如：门店主号）');
    expect((input as HTMLInputElement).value).toBe('露营装备小王');

    // 切到还没起名字的抖音再改。
    await selectPlatform(user, 'douyin');
    const douyinInput = screen.getByPlaceholderText('添加备注名（如：门店主号）');
    expect((douyinInput as HTMLInputElement).value).toBe('');
    await user.type(douyinInput, '露营装备小李');
    await user.tab();

    await waitFor(() => {
      const call = upsertCall();
      expect(call).toBeTruthy();
      expect(call?.[1]?.workspace).toBe(WORKSPACE);
      expect(call?.[1]?.item).toMatchObject({
        kind: 'account',
        platform: 'douyin',
        displayName: '露营装备小李',
      });
    });
  });

  it('登录成功把登录态写回这个工作区的台账', async () => {
    const user = await openAccounts();
    await relogin(user);

    // 登录页导航到工作台 = 登录成功（小红书是 URL 判定的平台）。
    act(() => {
      (mocks.browserProps?.onUrlChange as (url: string) => void)(
        'https://creator.xiaohongshu.com/new/home',
      );
    });

    await waitFor(() => {
      expect(
        upsertCallsFor('xiaohongshu').some((item) => item.loginState === 'success'),
      ).toBe(true);
    });
    const call = upsertCallsFor('xiaohongshu').find((item) => item.loginState === 'success');
    // 工作区级：写进的是当前工作区的台账。
    expect(mocks.invoke.mock.calls.some((c) => c[0] === 'cmd_ops_upsert' && c[1]?.workspace === WORKSPACE)).toBe(true);
    expect(call).toMatchObject({ kind: 'account', platform: 'xiaohongshu', loginState: 'success' });
  });

  it('接管浏览器用的是这个工作区的浏览器 profile，且不挂到聊天会话上', async () => {
    const user = await openAccounts();
    await relogin(user);

    expect(mocks.browserProps?.workspace).toBe(WORKSPACE);
    // 不带 sessionId：这个浏览器不归任何聊天会话，Agent 的 hamuna browser
    // 摸不到它 —— 登录页不该被 Agent 拿去打字。
    expect(mocks.browserProps?.sessionId).toBeUndefined();
  });

  it('重新登录先确认，不点确认就不清 cookie', async () => {
    const user = await openAccounts();

    await user.click(await screen.findByRole('button', { name: '重新登录' }));
    // 风险要说在前头：两个平台共用 cookie 时还要点名受牵连的那个。
    expect(await screen.findByText(/已保存的登录状态/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '取消' }));

    // 取消 = 什么都没发生：不接管、不清 cookie。
    expect(mocks.browserProps).toBeNull();
    expect(invokeCall('cmd_browser_clear_login_cookies')).toBeUndefined();
  });

  it('确认后清掉该平台的 cookie，再重新打开登录页', async () => {
    const user = await openAccounts();
    await relogin(user);

    const clear = invokeCall('cmd_browser_clear_login_cookies');
    expect(clear).toBeTruthy();
    expect(clear?.[1]?.tabId).toBe('ops-login-xiaohongshu');
    // 带父域：小红书的会话 cookie 挂在 `.xiaohongshu.com` 上，只清精确 host
    // 会留下它，重登立刻秒判成功 = 空操作。
    expect(clear?.[1]?.domains).toEqual(
      expect.arrayContaining(['creator.xiaohongshu.com', 'xiaohongshu.com']),
    );

    // 清完还要重开登录页：光清 cookie 不够，页面还停在上一场会话的后台。
    const nav = invokeCall('cmd_browser_navigate');
    expect(nav?.[1]?.url).toBe('https://creator.xiaohongshu.com/login');
  });

  it('清 cookie 之前到达的 URL 不算登录成功', async () => {
    const user = await openAccounts();
    await relogin(user);

    // 页面上还挂着旧会话的后台地址。清 cookie 还没跑完，这条读数不作数。
    act(() => {
      (mocks.browserProps?.onUrlChange as (url: string) => void)(
        'https://creator.xiaohongshu.com/new/home',
      );
    });

    expect(
      upsertCallsFor('xiaohongshu').some((item) => item.loginState === 'success'),
    ).toBe(false);
  });

  it('清掉共用 cookie 时，兄弟平台的台账一并标成已失效', async () => {
    // 视频号与公众号都在 weixin.qq.com 下，清一个另一个必然掉线。
    mocks.invoke.mockImplementation(async (command: string) => {
      if (command === 'cmd_ops_upsert') return { state: stateWithAccounts(), id: 'x' };
      return {
        ...stateWithAccounts(),
        accounts: [
          ...stateWithAccounts().accounts,
          {
            id: 'acc-channels',
            platform: 'weixin-channels',
            displayName: '',
            loginState: 'success',
            lastCheckedAt: null,
            createdAt: '2026-11-10T08:00:00.000Z',
            updatedAt: '2026-11-10T08:00:00.000Z',
          },
          {
            id: 'acc-mp',
            platform: 'wechat-mp',
            displayName: '',
            loginState: 'success',
            lastCheckedAt: null,
            createdAt: '2026-11-10T08:00:00.000Z',
            updatedAt: '2026-11-10T08:00:00.000Z',
          },
        ],
      };
    });

    const user = await openAccounts();
    // 花名册里选到视频号，再在详情台重新登录。
    await selectPlatform(user, 'weixin-channels');
    await relogin(user);

    await waitFor(() => {
      expect(upsertCallsFor('wechat-mp').some((item) => item.loginState === 'expired')).toBe(true);
    });
    expect(upsertCallsFor('weixin-channels').some((item) => item.loginState === 'expired')).toBe(true);
    // 不相干的平台不该被牵连。
    expect(upsertCallsFor('xiaohongshu')).toHaveLength(0);
  });

  it('只有登录完的平台内联展开开工默认，且按所选形态显隐设置项并写回台账', async () => {
    mocks.invoke.mockImplementation(async (command: string) => {
      if (command === 'cmd_ops_upsert') return { state: stateWithAccounts(), id: 'acc-xiaohongshu' };
      return stateWithAccounts();
    });
    const user = await openAccounts();

    // 默认选中登录成功的小红书 → 右栏直接内联展开开工默认（不弹对话框）。
    expect(await screen.findByText('开工默认')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).toBeNull();
    // 五档 form 各带一张版式示意图（「不预设」只有线稿，不带 data-form-preview）。
    expect(document.querySelectorAll('.ops-acc-panel [data-form-preview]')).toHaveLength(5);
    expect(document.querySelector('.ops-acc-detail')).toHaveTextContent('小红书');

    // 小红书只做图文：视频 / 纯文字不可选；先切一个不预设验证显隐，再切回图文。
    await user.click(screen.getByRole('radio', { name: /不预设/ }));
    expect(screen.queryByText(/默认配图张数/)).toBeNull();
    expect(screen.queryByText('默认画幅')).toBeNull();

    await user.click(screen.getByRole('radio', { name: /^图文/ }));
    expect(screen.getByText(/默认配图张数/)).toBeInTheDocument();
    expect(screen.queryByText(/默认时长/)).toBeNull();
    expect(screen.queryByText(/默认正文字数/)).toBeNull();

    await user.click(screen.getByRole('radio', { name: '1:1' }));

    // 填配图张数并 blur 提交草稿。
    const input = screen.getByPlaceholderText('—');
    await user.type(input, '6');
    await user.tab();

    await user.click(screen.getByRole('button', { name: '保存默认' }));
    await waitFor(() =>
      expect(upsertCallsFor('xiaohongshu').some((item) => item.defaultMaxImages === 6)).toBe(true),
    );
    const saved = upsertCallsFor('xiaohongshu').at(-1) as Record<string, unknown>;
    expect(saved.defaultForm).toBe('image_text');
    expect(saved.defaultAspect).toBe('1:1');
    expect(saved.defaultDurationSec).toBeNull();
    expect(saved.defaultWordCount).toBeNull();
    expect(screen.queryByRole('dialog')).toBeNull();

    // 没登录的平台不出现开工默认，只给登录指引。
    await selectPlatform(user, 'douyin');
    expect(screen.queryByRole('button', { name: '保存默认' })).toBeNull();
    expect(screen.getByText('登录已失效，继续发布会在最后一步撞登录墙。')).toBeInTheDocument();
    expect(screen.getByText('登录完成后可设置')).toBeInTheDocument();
  });

  it('切换视频 / 纯文字时显隐时长与字数，保存时不相关的默认项传 null 清掉', async () => {
    const base = stateWithAccounts();
    const withDouyinSuccess: OpsState = {
      ...base,
      accounts: [
        ...base.accounts.map((a) =>
          a.platform === 'douyin' ? { ...a, loginState: 'success' as const } : a,
        ),
        {
          id: 'acc-zhihu',
          platform: 'zhihu',
          displayName: '知乎号',
          loginState: 'success',
          lastCheckedAt: null,
          createdAt: '2026-11-10T08:00:00.000Z',
          updatedAt: '2026-11-10T08:00:00.000Z',
        },
      ],
    };
    mocks.invoke.mockImplementation(async (command: string) => {
      if (command === 'cmd_ops_upsert') return { state: withDouyinSuccess, id: 'acc-douyin' };
      return withDouyinSuccess;
    });
    const user = await openAccounts();

    // 花名册选到抖音：登录成功的平台在详情台内联展开默认编辑器。
    await selectPlatform(user, 'douyin');
    await user.click(await screen.findByRole('radio', { name: /口播Motion/ }));
    expect(screen.getByText('默认时长（秒）')).toBeInTheDocument();
    expect(screen.getByText('默认画幅')).toBeInTheDocument();
    expect(screen.queryByText(/默认配图张数/)).toBeNull();

    await user.click(screen.getByRole('radio', { name: '16:9' }));
    await user.type(screen.getByPlaceholderText('—'), '45');
    await user.tab();

    await user.click(screen.getByRole('button', { name: '保存默认' }));
    await waitFor(() =>
      expect(upsertCallsFor('douyin').some((item) => item.defaultDurationSec === 45)).toBe(true),
    );
    const saved = upsertCallsFor('douyin').at(-1) as Record<string, unknown>;
    expect(saved.defaultForm).toBe('video_oral');
    expect(saved.defaultAspect).toBe('16:9');
    expect(saved.defaultMaxImages).toBeNull();
    expect(saved.defaultWordCount).toBeNull();
  });
});
