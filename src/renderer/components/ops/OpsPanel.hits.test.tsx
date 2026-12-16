import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import type { OpsState } from '../../../shared/ops';
import { emptyOpsState } from '../../../shared/ops';
import { ToastProvider } from '@/components/Toast';
import OpsPanel from './OpsPanel';

// 爆款作品视图的回归护栏。
//
// 这一页是**观测**：对标账号近期过了门槛的作品 + 它的三个互动数 + 两份分析。
// 它与「对标账号」页是两层（账号级 vs 作品级），所以它有自己的入口和页面。
//
// 两条护栏各钉一个真实会出错的形状：
// 1. **读不到的互动数显示「—」而不是 0。** 抖音主页卡片只给点赞约数，收藏 / 评论
//    要进作品页才有精确值。显示 0 会让 Agent 与人都以为「这条没人收藏」——
//    而 0 与「平台没给」在判断爆款时是相反的两件事。
// 2. **删除走 `hit` 这个 kind。** kind 错了删的是别处的记录。

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  listenWithCleanup: vi.fn(),
  isTauri: true,
}));

vi.mock('@/utils/browserMock', () => ({ isTauriEnvironment: () => mocks.isTauri }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: mocks.invoke }));
vi.mock('@/utils/tauriListen', () => ({ listenWithCleanup: mocks.listenWithCleanup }));

const WORKSPACE = '/ws/sino';

function stateWithHits(): OpsState {
  const base = emptyOpsState();
  return {
    ...base,
    benchmarks: [
      {
        id: 'benchmark-1a2b3c4d',
        platform: 'douyin',
        name: '露营老张',
        profileUrl: 'https://www.douyin.com/user/lzycamp',
        why: '同样做入门装备实测',
        evidence: '',
        source: 'user',
        tier: 'role',
        createdAt: '2026-11-16T00:00:00.000Z',
        updatedAt: '2026-11-16T00:00:00.000Z',
      },
    ],
    hits: [
      {
        id: 'hit-1',
        benchmarkId: 'benchmark-1a2b3c4d',
        platform: 'douyin',
        workUrl: 'https://www.douyin.com/video/111',
        title: '三件只带两件',
        publishedAt: '2026-12-08',
        likes: 5600,
        // 抖音主页卡片不给收藏精确值 —— 这里必须显示「—」而不是 0。
        saves: null,
        comments: 85,
        deconstruction: '选题：做减法；钩子：数字 + 反常识',
        copyAnalysis: '标题公式：数字 + 反常识 —— 可套到任何「做减法」的题材',
        style: 'brainhole',
        sampledAt: '2026-12-11T22:05:00+08:00',
        createdAt: '2026-12-11T22:05:00.000Z',
        updatedAt: '2026-12-11T22:05:00.000Z',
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

function callOf(command: string) {
  return mocks.invoke.mock.calls.find((call) => call[0] === command);
}

async function openHits() {
  const user = userEvent.setup();
  renderPanel();
  await user.click(await screen.findByRole('button', { name: '爆款' }));
  return user;
}

describe('OpsPanel 爆款视图', () => {
  beforeEach(async () => {
    mocks.invoke.mockReset();
    mocks.listenWithCleanup.mockReset();
    mocks.isTauri = true;
    mocks.invoke.mockResolvedValue(stateWithHits());
    await i18n.changeLanguage('zh-CN');
  });

  it('按对标账号分组，列出作品、三个互动数与两份分析', async () => {
    await openHits();

    expect(await screen.findByText('对标爆款')).toBeInTheDocument();
    // 作品标题 + 所属账号名：「谁爆的」不写出来就不知道该看谁的样本。
    expect(screen.getByText('三件只带两件')).toBeInTheDocument();
    expect(screen.getByText('露营老张')).toBeInTheDocument();
    // 两个读到的数照原样显示。
    expect(screen.getByText('5,600')).toBeInTheDocument();
    expect(screen.getByText('85')).toBeInTheDocument();
    // 两份分析分开呈现：拆解答「为什么爆」，文案答「怎么写出来的」。
    expect(screen.getByText('选题：做减法；钩子：数字 + 反常识')).toBeInTheDocument();
    expect(screen.getByText(/标题公式：数字 \+ 反常识/)).toBeInTheDocument();
  });

  it('读不到的互动数显示「—」而不是 0', async () => {
    await openHits();

    await screen.findByText('三件只带两件');
    // 收藏没读到 → 「—」。写成 0 的话，读的人会以为这条作品没人收藏。
    expect(screen.getByText('—')).toBeInTheDocument();
    // 0 不该出现：这一页上唯一的 0 会是被误填的「没读到」。
    expect(screen.queryByText('0')).not.toBeInTheDocument();
  });

  it('删爆款走确认框，确认后按 hit 这个 kind 删', async () => {
    const user = await openHits();

    await user.click(await screen.findByRole('button', { name: '删掉这条爆款' }));
    // 没确认就不删：台账是唯一写者，误删没有撤销。
    expect(callOf('cmd_ops_delete')).toBeFalsy();
    await user.click(await screen.findByRole('button', { name: '删除' }));

    await waitFor(() => {
      const call = callOf('cmd_ops_delete');
      expect(call).toBeTruthy();
      expect(call?.[1]).toMatchObject({
        workspace: WORKSPACE,
        kind: 'hit',
        id: 'hit-1',
      });
    });
  });
});
