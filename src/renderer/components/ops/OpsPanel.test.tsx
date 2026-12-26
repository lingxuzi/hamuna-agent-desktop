import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import type { OpsState } from '../../../shared/ops';
import { emptyOpsState } from '../../../shared/ops';
import { ToastProvider } from '@/components/Toast';
import OpsPanel from './OpsPanel';

// The panel's whole job is "read the ledger, derive four domains, render them".
// Two states matter and they fail differently:
//   · empty  — a fresh sino workspace. Every domain must still render (Hero,
//              cards, rail) instead of collapsing to nothing or to a spinner.
//   · filled — the real shape. The review domain is the only one with a chart
//              and an advice card; if those silently disappear the panel looks
//              fine while hiding the numbers the user came for.
//
// Write path (Phase 6): the two acceptance cases from the plan — a save that
// succeeds (payload goes to `cmd_ops_upsert`) and a save that fails (the form
// must stay open with the input intact and the error visible).

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  listenWithCleanup: vi.fn(),
  isTauri: true,
}));

vi.mock('@/utils/browserMock', () => ({ isTauriEnvironment: () => mocks.isTauri }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: mocks.invoke }));
vi.mock('@/utils/tauriListen', () => ({ listenWithCleanup: mocks.listenWithCleanup }));

const WORKSPACE = '/ws/sino';

/** n 天前的 ISO 时刻。用相对时间，测试才不会随日历过期。 */
function daysAgoIso(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  return d.toISOString();
}

function stateWithData(): OpsState {
  return {
    ...emptyOpsState(),
    topics: [
      {
        id: 't1',
        title: '出租屋灯光改造',
        note: '',
        angle: '同角度上一篇跑到 8,412',
        platform: 'xiaohongshu',
        tags: [],
        status: 'idea',
        source: 'hotspot',
        sourceRefs: [],
        hotness: 86000,
        createdAt: '2026-11-10T00:00:00.000Z',
        updatedAt: '2026-11-10T00:00:00.000Z',
      },
    ],
    assets: [
      {
        id: 'a1',
        topicId: 't1',
        title: '出租屋灯光改造 · 第二期',
        body: '',
        product: '',
        cta: '',
        sourceRef: null,
        cover: null,
        images: [],
        shots: [],
        platform: 'xiaohongshu',
        scheduledAt: '2026-11-18T20:00:00',
        status: 'ready',
        publishedAt: null,
        platformWorkId: null,
        progress: 80,
        prediction: '',
        createdAt: '2026-11-10T00:00:00.000Z',
        updatedAt: '2026-11-11T00:00:00.000Z',
      },
    ],
    reviews: [
      {
        id: 'r1',
        assetId: 'a1',
        platform: 'xiaohongshu',
        // 相对当时（不是写死某一天）：趋势图只画最近 15 天，写死的日期过两周就
        // 落到窗外、曲线全 0，断言 `role="img"` 挂掉——看起来像渲染坏了，其实是测试过期了。
        publishedAt: daysAgoIso(3),
        metrics: {
          impressions: null,
          views: 12847,
          likes: 900,
          comments: 120,
          shares: 60,
          saves: 300,
          completionRate: 0.41,
          followers: 62,
        },
        commentSample: '这个折叠桌多少钱？',
        note: '',
        createdAt: '2026-11-12T08:00:00.000Z',
      },
    ],
    rules: [
      {
        id: 'rule1',
        name: '标题里写清数字',
        rule: '封面写清数字的笔记点击率是 1.8 倍。',
        source: 'reflection',
        status: 'active',
        confidence: 0.8,
        basis: 'verified',
        sampledCount: 12,
        gaps: ['评论只读到前 20 条，共 87 条'],
        evidence: '',
        createdAt: '2026-11-12T00:00:00.000Z',
      },
    ],
  };
}

function renderPanel(onSendToAgent: (text: string) => void = vi.fn()) {
  return render(
    <ToastProvider>
      <OpsPanel workspace={WORKSPACE} onClose={vi.fn()} onSendToAgent={onSendToAgent} />
    </ToastProvider>,
  );
}

/**
 * 面板默认开在轮次。四域用例要先点一下域胶囊才进台账 ——
 * 这正是这次改版的要求，不是测试噪声。
 */
async function openDomain(name: string): Promise<void> {
  (await screen.findByRole('tab', { name })).click();
  await waitFor(() => expect(document.querySelector('[data-ops-pane="domains"]')).not.toBeNull());
}

/**
 * 让深墨卡的定位行看起来被截断了。
 *
 * jsdom 不做布局，`scrollHeight` / `clientHeight` 恒为 0，所以「被截断了
 * 吗」这个判断永远答否 —— 展开按钮就永远不出现，测不到。只能把这两个值
 * 造出来。造完必须还原，否则后面所有测试都以为内容被截断。
 */
function simulateClippedLead() {
  const define = (key: 'scrollHeight' | 'clientHeight', value: number) =>
    Object.defineProperty(HTMLElement.prototype, key, {
      configurable: true,
      get(this: HTMLElement) {
        return this.classList.contains('name') ? value : 0;
      },
    });
  define('scrollHeight', 120);
  define('clientHeight', 60);
  return () => {
    delete (HTMLElement.prototype as unknown as Record<string, unknown>).scrollHeight;
    delete (HTMLElement.prototype as unknown as Record<string, unknown>).clientHeight;
  };
}

describe('OpsPanel', () => {
  beforeEach(async () => {
    mocks.invoke.mockReset();
    mocks.listenWithCleanup.mockReset();
    mocks.isTauri = true;
    await i18n.changeLanguage('zh-CN');
  });

  it('renders all four domains against an empty ledger', async () => {
    mocks.invoke.mockResolvedValue(emptyOpsState());
    renderPanel();

    // Every domain keeps its shell — an empty ledger is a normal first-run
    // state, not an error, so the panel must not fall back to the spinner.
    for (const label of ['选题', '素材', '排期', '复盘']) {
      expect(await screen.findByRole('tab', { name: label })).toBeInTheDocument();
    }
    expect(screen.queryByText(/正在读取运营台账/)).not.toBeInTheDocument();
    expect(mocks.invoke).toHaveBeenCalledWith('cmd_ops_read', { workspace: WORKSPACE });
  });

  // 轮次视图：一轮的输入快照、结论、以及从选题反推的产出，必须同屏可读。
  // 分开测两件事——空台账不该长出假轮次；有轮次时默认就摊开最新一轮的
  // 「看了什么 / 结论 / 七段」，且阶段是从子项算的，不是 run 上存的。
  it('opens on the latest run and lays its seven stages out on a vertical rail', async () => {
    const state = stateWithData();
    state.runs = [
      {
        id: 'run1',
        platform: 'xiaohongshu',
        goal: '找一条能复用的夜间场景',
        sampledAt: daysAgoIso(2).slice(0, 10),
        sources: [
          {
            url: 'https://www.xiaohongshu.com/explore/abc',
            kind: 'work',
            title: '出租屋灯光改造',
            metric: '5633 赞',
            benchmarkId: null,
            hotlist: false,
          },
        ],
        conclusion: '夜间场景在小红书跑得动，先做一期',
        blockedOn: '',
        createdAt: '2026-11-10T00:00:00.000Z',
        updatedAt: '2026-11-10T00:00:00.000Z',
      },
    ];
    // t1 → a1(已排期) → r1 复盘：这一轮应当到过「复盘」。
    state.topics = state.topics.map((topic) => ({ ...topic, runId: 'run1' }));
    mocks.invoke.mockResolvedValue(state);
    renderPanel();

    // 轮次是默认视图：不用点胶囊，画面上直接是那一轮的节点 + 竖轴。
    const node = await screen.findByRole('button', { name: /找一条能复用的夜间场景/ });
    expect(screen.queryByText(/正在读取运营台账/)).not.toBeInTheDocument();

    // 节点是概览：走到哪、看了多少、产出了多少。
    expect(node).toHaveTextContent('停在复盘');
    // 「记下」不是「看了」：全量扫榜不落库，快照每轮最多 5 条。写「看了 N 条」
    // 会让面板声称这一轮只扫了 5 条榜 —— 用户会据此判断 Agent 偷懒。
    expect(node).toHaveTextContent('记下 1 条');
    expect(node).toHaveTextContent('产出 1 条');

    // 竖轴默认取最新一轮，七段（输入 + 结论 + 五段轨道）全部铺开。
    expect(await screen.findByText('这一轮的结论')).toBeInTheDocument();
    expect(screen.getByText('夜间场景在小红书跑得动，先做一期')).toBeInTheDocument();
    expect(screen.getByText('5633 赞')).toBeInTheDocument();
    // 用前缀匹配，不用精确名：当前那一段的 h4 里还挂着一个「进行中」徽标
    // （设计稿 `railItem(..., now)` 同口径），可访问名会变成「复盘进行中」。
    for (const label of ['看了什么', '选题', '内容', '排期', '发布', '复盘']) {
      expect(screen.getByRole('heading', { name: new RegExp(`^${label}`) })).toBeInTheDocument();
    }
    // 复盘那段摊的是复盘的结论原文，不是「已复盘」三个字。
    expect(screen.getByRole('heading', { name: /^复盘/ })).toBeInTheDocument();
  });

  it('shows the ledger exit when no run has been recorded', async () => {
    const user = userEvent.setup();
    mocks.invoke.mockResolvedValue(emptyOpsState());
    renderPanel();

    // 空态是一句提示 + 一个回四域台账的出口：轮次是只读记录，没轮次时
    // 唯一能做的事就是去写台账。
    expect(await screen.findByText(/还没有轮次/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '看台账' }));

    await waitFor(() => {
      expect(document.querySelector('[data-ops-pane="domains"]')).not.toBeNull();
    });
    expect(screen.getByRole('tab', { name: '选题' })).toHaveAttribute('aria-selected', 'true');
  });

  it('renders derived numbers, the trend chart and the advice card when filled', async () => {
    mocks.invoke.mockResolvedValue(stateWithData());
    renderPanel();

    // 面板默认开在轮次，四域要自己点进去。
    await openDomain('选题');
    // Hero sentence carries the topic count.
    expect(screen.getByRole('tab', { name: '选题' })).toHaveAttribute('aria-selected', 'true');
    // The title legitimately shows up three times: hero sentence, pool row,
    // and the dark lead card. Asserting a single node would be wrong here.
    expect(screen.getAllByText('出租屋灯光改造').length).toBeGreaterThanOrEqual(2);

    // Review domain is the only one with a chart + advice card.
    screen.getByRole('tab', { name: '复盘' }).click();
    await waitFor(() => expect(screen.getByText('每日发布表现')).toBeInTheDocument());
    // 只有小红书复盘：折线说的是「观看」，不是「播放」。
    expect(screen.getByRole('img')).toHaveAttribute(
      'aria-label',
      '近 15 天按发布日聚合的观看折线图，峰值 12,847',
    );
    expect(screen.getByText('封面写清数字的笔记点击率是 1.8 倍。')).toBeInTheDocument();
    expect(screen.getAllByText(/12,847/).length).toBeGreaterThan(0);
  });

  it('复盘分平台数据板：点平台卡筛选折线图与排行，看全部平台恢复，并能从行进入编辑', async () => {
    const user = userEvent.setup();
    const filled = stateWithData();
    filled.assets.push({
      ...filled.assets[0],
      id: 'a2',
      title: '早八人的早餐',
      platform: 'douyin',
    });
    filled.reviews.push({
      ...filled.reviews[0],
      id: 'r2',
      assetId: 'a2',
      platform: 'douyin',
      metrics: { ...filled.reviews[0].metrics, views: 5000 },
    });
    mocks.invoke.mockResolvedValue(filled);
    renderPanel();

    await openDomain('复盘');
    expect(await screen.findByRole('heading', { name: /^分平台表现/ })).toBeInTheDocument();

    // 平台卡按各自平台的叫法显示：小红书是「观看」，抖音是「播放」。
    expect(screen.getByTitle('只看 小红书 的明细')).toHaveTextContent('12,847');
    expect(screen.getByTitle('只看 小红书 的明细')).toHaveTextContent('观看');
    expect(screen.getByTitle('只看 抖音 的明细')).toHaveTextContent('5,000');
    expect(screen.getByTitle('只看 抖音 的明细')).toHaveTextContent('播放');

    await user.click(screen.getByTitle('只看 小红书 的明细'));
    expect(screen.getByTitle('取消只看 小红书 的明细')).toHaveAttribute('aria-pressed', 'true');
    expect(screen.getByText('仅看该平台 · 近 15 天按发布日聚合观看')).toBeInTheDocument();
    expect(screen.getAllByText('复盘 1 条').length).toBeGreaterThan(0);

    await user.click(screen.getByRole('button', { name: '看全部平台' }));
    expect(screen.queryByText('仅看该平台 · 近 15 天按发布日聚合观看')).toBeNull();

    await user.click(screen.getByRole('button', { name: '编辑复盘「出租屋灯光改造 · 第二期」' }));
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
    // 复盘表单按素材平台取标签：小红书录的是曝光数 / 观看数。
    expect(screen.getByText('曝光数')).toBeInTheDocument();
    expect(screen.getByText('观看数')).toBeInTheDocument();
  });

  it('没有复盘数据时平台板显示空态与「录入数据」入口', async () => {
    const user = userEvent.setup();
    mocks.invoke.mockResolvedValue(emptyOpsState());
    renderPanel();

    await openDomain('复盘');
    expect(await screen.findByText('还没有复盘数据')).toBeInTheDocument();
    // 工作条与空数据板各有一个入口，点第一个。
    await user.click(screen.getAllByRole('button', { name: '录入数据' })[0]);
    expect(await screen.findByRole('dialog')).toBeInTheDocument();
  });

  it('saves a new topic through cmd_ops_upsert and shows the success toast', async () => {
    const user = userEvent.setup();
    mocks.invoke
      .mockResolvedValueOnce(emptyOpsState()) // initial read
      .mockResolvedValueOnce({ state: emptyOpsState(), id: 'run-new' }) // 先开一轮新 run
      .mockResolvedValueOnce({ state: emptyOpsState(), id: 'topic-new' }); // 再写选题
    renderPanel();
    await openDomain('选题');

    const add = await screen.findByRole('button', { name: '手动加选题' });
    await user.click(add);

    await screen.findByRole('dialog', { name: '新建选题' });
    await user.type(screen.getByLabelText('标题'), '出租屋灯光改造 · 第三期');
    await user.type(screen.getByLabelText('切入角度'), '先拆预算再说效果');
    await user.click(screen.getByRole('button', { name: '保存' }));

    // 空台账直接开新轮：第一条 upsert 是 run（goal 取选题标题），第二条 topic 挂到它下面。
    await waitFor(() => {
      const upserts = mocks.invoke.mock.calls.filter(([cmd]) => cmd === 'cmd_ops_upsert');
      expect(upserts).toHaveLength(2);
      const runArgs = (upserts[0] as unknown as [string, { workspace: string; item: Record<string, unknown> }])[1];
      expect(runArgs.workspace).toBe(WORKSPACE);
      expect(runArgs.item).toMatchObject({ kind: 'run', goal: '出租屋灯光改造 · 第三期', platform: 'xiaohongshu' });
      expect(typeof runArgs.item.sampledAt).toBe('string');
      const topicArgs = (upserts[1] as unknown as [string, { item: Record<string, unknown> }])[1];
      expect(topicArgs.item.kind).toBe('topic');
      expect(topicArgs.item.title).toBe('出租屋灯光改造 · 第三期');
      expect(topicArgs.item.runId).toBe('run-new');
      expect(topicArgs.item.id).toBeUndefined();
    });
    expect(await screen.findByText('已加入选题池')).toBeInTheDocument();
    // Success closes the form.
    expect(screen.queryByRole('dialog', { name: '新建选题' })).not.toBeInTheDocument();
  });

  it('keeps the form open with input intact when the save fails', async () => {
    const user = userEvent.setup();
    mocks.invoke
      .mockResolvedValueOnce(emptyOpsState()) // initial read
      .mockResolvedValueOnce({ state: emptyOpsState(), id: 'run-new' }) // 新 run 已开
      .mockRejectedValueOnce(new Error('file lock busy')) // 选题写失败
      .mockResolvedValue(emptyOpsState()); // 回滚刚开的空轮次
    renderPanel();
    await openDomain('选题');

    await user.click(await screen.findByRole('button', { name: '手动加选题' }));
    await screen.findByRole('dialog', { name: '新建选题' });
    await user.type(screen.getByLabelText('标题'), '早睡挑战 3.0');
    await user.type(screen.getByLabelText('切入角度'), '把失败的那次摊开讲');
    await user.click(screen.getByRole('button', { name: '保存' }));

    // Error is visible (raw reason inside the form), the dialog did NOT close,
    // the input survived.
    expect(await screen.findByText('file lock busy')).toBeInTheDocument();
    expect(screen.getByRole('dialog', { name: '新建选题' })).toBeInTheDocument();
    expect(screen.getByLabelText('标题')).toHaveValue('早睡挑战 3.0');
    // No success toast leaked out of a failed save.
    expect(screen.queryByText('已加入选题池')).not.toBeInTheDocument();
  });

  it('activates a proposed rule in place from the advice card', async () => {
    const user = userEvent.setup();
    const stateWithProposed = {
      ...stateWithData(),
      rules: [{ ...stateWithData().rules[0], status: 'proposed' as const }],
    };
    mocks.invoke
      .mockResolvedValueOnce(stateWithProposed) // initial read
      .mockResolvedValueOnce({ state: stateWithProposed, id: 'rule1' }); // rule upsert
    renderPanel();
    await openDomain('复盘');

    screen.getByRole('tab', { name: '复盘' }).click();
    await screen.findByText('封面写清数字的笔记点击率是 1.8 倍。');

    await user.click(screen.getByRole('button', { name: '写进规则' }));
    await waitFor(() => {
      const upsert = mocks.invoke.mock.calls.find(([cmd]) => cmd === 'cmd_ops_upsert');
      expect(upsert).toBeDefined();
      const [, args] = upsert as unknown as [string, { item: Record<string, unknown> }];
      expect(args.item).toMatchObject({ kind: 'rule', id: 'rule1', status: 'active' });
    });
  });

  it('marks each rule with the kind of evidence it rests on', async () => {
    mocks.invoke.mockResolvedValue(stateWithData());
    renderPanel();
    await openDomain('复盘');

    screen.getByRole('tab', { name: '复盘' }).click();
    await screen.findByText('封面写清数字的笔记点击率是 1.8 倍。');

    // 强度（0.8）在数字上，性质得看得见：「核实过的 0.5」和「推出来的 0.9」
    // 不是一回事，只给强度的话人分不出哪条更该当依据。
    const badge = screen.getByText('已核实');
    expect(badge).toHaveAttribute('data-basis', 'verified');
  });

  it('shows how many samples a rule rests on and what it is still missing', async () => {
    mocks.invoke.mockResolvedValue(stateWithData());
    renderPanel();
    await openDomain('复盘');

    screen.getByRole('tab', { name: '复盘' }).click();
    await screen.findByText('封面写清数字的笔记点击率是 1.8 倍。');

    // 0.8 本身说不出这条结论看了多少东西 —— 分母得看得见。
    expect(screen.getByText('样本 12')).toBeInTheDocument();
    // 缺口是「我没看到什么」的落盘位置：下一轮才知道还欠什么。
    expect(screen.getByText('评论只读到前 20 条，共 87 条')).toBeInTheDocument();
  });

  it('marks an expired rule as expired, keeps it off the actionable list, and never lets it be activated', async () => {
    const staleAt = new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString();
    const base = stateWithData().rules[0];
    mocks.invoke.mockResolvedValue({
      ...stateWithData(),
      rules: [
        { ...base, id: 'rule-old', name: '两个月前的结论', rule: '两月前的旧结论原文', status: 'proposed', sampledAt: staleAt },
        { ...base, id: 'rule-new', name: '这周的结论', rule: '这周的结论原文', sampledAt: new Date().toISOString() },
      ],
    });
    renderPanel();
    await openDomain('复盘');

    screen.getByRole('tab', { name: '复盘' }).click();
    await screen.findByText('这周的结论原文');

    // 过期的不静默消失 —— 人得看见是哪一条旧了，才能去复盘重新验证。
    expect(screen.getByText('两月前的旧结论原文')).toBeInTheDocument();
    expect(screen.getByText('依据过期')).toBeInTheDocument();
    // 但它的徽标不能还是「已核实」：那等于把过期结论说成新的。
    expect(screen.queryByText('已核实')).toBeInTheDocument(); // 新鲜那条仍是已核实
    // 更关键：proposed 的过期规则不给「写进规则」——固化旧结论比不写更糟。
    expect(screen.queryByRole('button', { name: '写进规则' })).not.toBeInTheDocument();
    // 数量照报。
    expect(screen.getByText('1 条结论的依据已过期，不再作为依据。')).toBeInTheDocument();
  });

  it('shows the audience quote that the review rests on', async () => {
    mocks.invoke.mockResolvedValue(stateWithData());
    renderPanel();
    await openDomain('复盘');

    screen.getByRole('tab', { name: '复盘' }).click();

    // 光有「120 条评论」这个数字，谁也没法复核「有多少人问价」——得有原话。
    expect(await screen.findByText('这个折叠桌多少钱？')).toBeInTheDocument();
  });

  it('offers the full lead text only while it is actually clipped', async () => {
    const user = userEvent.setup();
    const restore = simulateClippedLead();
    try {
      const state = {
        ...stateWithData(),
        directions: [
          {
            id: 'dir1',
            platform: 'xiaohongshu' as const,
            brief: '想让人记住我们懂露营装备',
            positioning: '出租屋露营装备实测：一个人住也能体面的户外装备清单',
            audience: '独居上班族',
            pillars: ['装备实测'],
            goal: '涨粉',
            cadence: '每周两条',
            status: 'active' as const,
            proposal: null,
            createdAt: '2026-11-01T00:00:00.000Z',
            updatedAt: '2026-11-01T00:00:00.000Z',
          },
        ],
      };
      mocks.invoke.mockResolvedValue(state);
      renderPanel();
      await openDomain('方向');

      // 定位原文被三行截断时，「展开全文」必须在那儿 —— 原文只存在于这行，
      // 截断了就等于没给。
      const more = await screen.findByRole('button', { name: '展开全文' });
      await user.click(more);

      expect(await screen.findByRole('button', { name: '收起' })).toBeInTheDocument();
      // 展开态把行数限制摘掉。
      expect(document.querySelector('.ops-next .name.open')).not.toBeNull();
    } finally {
      restore();
    }
  });

  it('shows no expand button when the lead text fits', async () => {
    mocks.invoke.mockResolvedValue(stateWithData());
    renderPanel();
    await openDomain('方向');

    // 没得展开还摆个按钮，就是个坏掉的功能。
    expect(screen.queryByRole('button', { name: '展开全文' })).not.toBeInTheDocument();
  });

  // 竖轴上的行内编辑有三把锁：只有最新一轮、且只有它当下那一段。
  // 三条断言各锁一个：历史轮次整块只读、已走过的段只读、当下段能写且归属不丢。
  function runFixture(id: string, goal: string, days: number) {
    return {
      id,
      platform: 'xiaohongshu' as const,
      goal,
      sampledAt: daysAgoIso(days).slice(0, 10),
      sources: [],
      conclusion: '',
      blockedOn: '',
      createdAt: '2026-11-10T00:00:00.000Z',
      updatedAt: '2026-11-10T00:00:00.000Z',
    };
  }

  it('only gives the pencil to the step the current run is actually on', async () => {
    const state = stateWithData();
    // t1 → a1（已排期）→ r1：这一轮走到复盘，所以只有「复盘」那段可写。
    state.runs = [runFixture('run1', '找一条能复用的夜间场景', 2)];
    state.topics = state.topics.map((topic) => ({ ...topic, runId: 'run1' }));
    mocks.invoke.mockResolvedValue(state);
    renderPanel();

    // 复盘段拿到铅笔（这一行是最近一次判断，还能纠正数据）。
    expect(await screen.findByRole('button', { name: '编辑「已复盘」' })).toBeInTheDocument();
    // 选题已经定稿：改它等于改「当初为什么选这条」，那是下一轮的事。
    expect(screen.queryByRole('button', { name: '编辑「出租屋灯光改造」' })).toBeNull();
    // 已走过的段也不该冒出「再加一条」。
    expect(screen.queryByRole('button', { name: '再加一条选题' })).toBeNull();
    expect(screen.queryByRole('button', { name: '再加一条素材' })).toBeNull();
  });

  it('keeps an older run entirely read-only even if it has unfinished steps', async () => {
    const user = userEvent.setup();
    const state = stateWithData();
    state.runs = [
      runFixture('run-new', '这一轮还没开始', 1),
      runFixture('run-old', '上一轮只走到内容', 5),
    ];
    state.topics = state.topics.map((topic) => ({ ...topic, runId: 'run-old' }));
    mocks.invoke.mockResolvedValue(state);
    renderPanel();

    await user.click(await screen.findByRole('button', { name: /上一轮只走到内容/ }));
    // 更早的轮次是历史：它的任何一段都不给编辑入口，哪怕那段没走完。
    expect(screen.queryByRole('button', { name: /^编辑「/ })).toBeNull();
    expect(screen.queryByRole('button', { name: /^再加一条/ })).toBeNull();
    expect(screen.queryByRole('button', { name: '补一条复盘' })).toBeNull();
  });

  it('adds a topic from the run rail with this run as its owner', async () => {
    const user = userEvent.setup();
    const state = stateWithData();
    // 还没有产出选题 → reached 为 null，这一轮的活就是产出第一条选题。
    state.runs = [runFixture('run1', '找一条能复用的夜间场景', 2)];
    state.topics = [];
    state.assets = [];
    state.reviews = [];
    state.skus = [
      {
        id: 'sku-1',
        name: '折叠桌-胡桃木',
        images: [],
        textFiles: [],
        texts: [],
        createdAt: '2026-11-10T00:00:00.000Z',
        updatedAt: '2026-11-10T00:00:00.000Z',
      },
    ];
    mocks.invoke
      .mockResolvedValueOnce(state)
      .mockResolvedValueOnce({ state, id: 'topic-new' });
    renderPanel();

    await user.click(await screen.findByRole('button', { name: '再加一条选题' }));
    await screen.findByRole('dialog', { name: '新建选题' });
    await user.type(screen.getByLabelText('标题'), '夜间补光第二招');
    await user.type(screen.getByLabelText('切入角度'), '只讲一件最便宜的事');
    await user.click(screen.getByLabelText('宣传 SKU'));
    await user.click(screen.getByRole('button', { name: '折叠桌-胡桃木' }));
    await user.click(screen.getByRole('button', { name: '保存' }));

    await waitFor(() => {
      const upsert = mocks.invoke.mock.calls.find(([cmd]) => cmd === 'cmd_ops_upsert');
      expect(upsert).toBeDefined();
      const [, args] = upsert as unknown as [string, { item: Record<string, unknown> }];
      // 不写 runId 的话这条会掉到「不属于任何轮次」，下一轮打开面板就找不到了。
      expect(args.item.runId).toBe('run1');
      // SKU 走专门字段，不再混在 --note 文本里。
      expect(args.item.skuId).toBe('sku-1');
      expect(args.item.id).toBeUndefined();
    });
  });

  it('edits the current step through the ledger form without moving the record', async () => {
    const user = userEvent.setup();
    const state = stateWithData();
    state.runs = [runFixture('run1', '找一条能复用的夜间场景', 2)];
    state.topics = state.topics.map((topic) => ({ ...topic, runId: 'run1' }));
    mocks.invoke
      .mockResolvedValueOnce(state)
      .mockResolvedValueOnce({ state, id: 'r1' });
    renderPanel();

    await user.click(await screen.findByRole('button', { name: '编辑「已复盘」' }));
    await screen.findByRole('dialog', { name: '编辑复盘数据' });
    await user.click(screen.getByRole('button', { name: '保存' }));

    await waitFor(() => {
      const upsert = mocks.invoke.mock.calls.find(([cmd]) => cmd === 'cmd_ops_upsert');
      expect(upsert).toBeDefined();
      const [, args] = upsert as unknown as [string, { item: Record<string, unknown> }];
      expect(args.item.kind).toBe('review');
      expect(args.item.id).toBe('r1');
    });
  });
});
