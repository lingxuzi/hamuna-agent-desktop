import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import type { OpsHit, OpsState } from '../../../shared/ops';
import { emptyOpsState } from '../../../shared/ops';
import { ToastProvider } from '@/components/Toast';
import OpsPanel from './OpsPanel';
import { formatShotTime } from './OpsHits';

// 爆款作品视图的回归护栏。
//
// 两条历史护栏各钉一个真实会出错的形状：
// 1. **读不到的互动数显示「—」而不是 0。** 抖音主页卡片只给点赞约数，收藏 / 评论
//    要进作品页才有精确值。显示 0 会让 Agent 与人都以为「这条没人收藏」。
// 2. **删除走 `hit` 这个 kind。** kind 错了删的是别处的记录。
// 改版后新增三条护栏：
// 3. **平台胶囊真的过滤卡片墙**（分平台看爆款是本页第一入口）。
// 4. **封面加载失败回落首字色牌**（图床链接会过期，破图不能留在卡片上）。
// 5. **「让 AI 拆解」把 hitId / workUrl / video-storyboard 指令发给 Agent。**

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  listenWithCleanup: vi.fn(),
  isTauri: true,
}));

vi.mock('@/utils/browserMock', () => ({ isTauriEnvironment: () => mocks.isTauri }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: mocks.invoke }));
vi.mock('@/utils/tauriListen', () => ({ listenWithCleanup: mocks.listenWithCleanup }));

const WORKSPACE = '/ws/sino';

function makeHit(partial: Partial<OpsHit> & Pick<OpsHit, 'id' | 'title' | 'platform' | 'workUrl'>): OpsHit {
  return {
    benchmarkId: 'benchmark-1a2b3c4d',
    publishedAt: '2026-12-08',
    likes: 5600,
    saves: null,
    comments: 85,
    deconstruction: '选题：做减法；钩子：数字 + 反常识',
    copyAnalysis: '标题公式：数字 + 反常识 —— 可套到任何「做减法」的题材',
    style: 'brainhole',
    sampledAt: '2026-12-11T22:05:00+08:00',
    createdAt: '2026-12-11T22:05:00.000Z',
    updatedAt: '2026-12-11T22:05:00.000Z',
    ...partial,
  };
}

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
      makeHit({
        id: 'hit-1',
        platform: 'douyin',
        workUrl: 'https://www.douyin.com/video/111',
        title: '三件只带两件',
        contentType: 'video',
        coverUrl: 'https://p3-sign.douyinpic.com/cover.jpeg',
        shots: [
          {
            no: 1,
            start: '00:00:00.0',
            end: '00:00:02.5',
            duration: 2.5,
            shotSize: '近景',
            cameraMove: '固定',
            visual: '真人口播：举起折叠桌',
            voice: '三件套你只带两件就够了',
          },
          {
            no: 2,
            start: '00:00:02.5',
            end: '00:00:05.0',
            duration: 2.5,
            shotSize: '特写',
            cameraMove: '推',
            visual: '实拍：桌面展开',
            voice: '剩下的交给这张桌子',
          },
        ],
        voiceover: '三件套你只带两件就够了。剩下的交给这张桌子。',
      }),
      makeHit({
        id: 'hit-2',
        platform: 'xiaohongshu',
        workUrl: 'https://www.xiaohongshu.com/explore/222',
        title: '新手露营别乱买',
        likes: 2300,
        saves: 890,
        createdAt: '2026-12-12T09:00:00.000Z',
        coverDesign: '主注意力：可收藏清单卡 + 大字报；副标给出交付物；250px 缩略图一眼能读。',
        pageDesign: '共 7 张：第1张封面｜第2张避坑清单｜第3-6张逐件对比｜第7张总结表。',
        textContent: '前 6 字抓手「别再乱买了」；第 60 字用踩坑经历转折。',
        whyItWorks: '收藏触发：清单避坑可直接照抄。评论触发：新手问预算。\n可借：清单骨架\n不可借：原图与品牌',
      }),
    ],
  };
}

function renderPanel(onSendToAgent = vi.fn()) {
  return render(
    <ToastProvider>
      <OpsPanel workspace={WORKSPACE} onClose={vi.fn()} onSendToAgent={onSendToAgent} />
    </ToastProvider>,
  );
}

function callOf(command: string) {
  return mocks.invoke.mock.calls.find((call) => call[0] === command);
}

async function openHits(onSendToAgent?: ReturnType<typeof vi.fn>) {
  const user = userEvent.setup();
  renderPanel(onSendToAgent);
  await user.click(await screen.findByRole('button', { name: '爆款' }));
  await screen.findByText('对标爆款');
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

  it('平台胶囊过滤卡片墙；卡片显示封面、标题、账号与三个互动数', async () => {
    const user = await openHits();

    // 「全部」下两张卡都在，账号名与互动数照原样显示。
    expect(screen.getByTestId('ops-hit-card-hit-1')).toBeInTheDocument();
    expect(screen.getByTestId('ops-hit-card-hit-2')).toBeInTheDocument();
    expect(screen.getAllByText('露营老张').length).toBeGreaterThan(0);
    expect(screen.getByText('5,600')).toBeInTheDocument();
    expect(screen.getByTestId('ops-hit-card-hit-1').textContent).toContain('85');
    const card1Img = screen.getByTestId('ops-hit-card-hit-1').querySelector('img');
    expect(card1Img?.getAttribute('src')).toBe('https://p3-sign.douyinpic.com/cover.jpeg');

    // 切到小红书：只剩图文那条；抖音卡片不在网格里。
    await user.click(screen.getByRole('tab', { name: /^小红书/ }));
    expect(screen.queryByTestId('ops-hit-card-hit-1')).not.toBeInTheDocument();
    expect(screen.getByTestId('ops-hit-card-hit-2')).toBeInTheDocument();
  });

  it('封面加载失败回落首字色牌，不出现破图 img', async () => {
    await openHits();
    const card1 = screen.getByTestId('ops-hit-card-hit-1');
    const img = card1.querySelector('img');
    expect(img).toBeTruthy();
    fireEvent.error(img!);
    expect(card1.querySelector('img')).toBeNull();
  });

  it('读不到的互动数显示「—」而不是 0', async () => {
    await openHits();
    const card1 = screen.getByTestId('ops-hit-card-hit-1');
    // 收藏没读到 → 「—」。写成 0 的话，读的人会以为这条作品没人收藏。
    expect(card1.textContent).toContain('—');
    expect(card1.textContent).not.toMatch(/收藏0/);
  });

  it('点视频卡进详情：镜头表、平均镜长、口播稿与再拆入口都在', async () => {
    const user = await openHits();
    await user.click(
      screen.getByRole('button', { name: '查看拆解：三件只带两件' }),
    );

    expect(screen.getByTestId('ops-hit-detail')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '镜头设计' })).toBeInTheDocument();
    expect(screen.getByText('00:00.0–00:02.5')).toBeInTheDocument();
    expect(screen.getByText('共 2 镜 · 平均 2.5s/镜')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '完整口播稿' })).toBeInTheDocument();
    expect(screen.getByText('三件套你只带两件就够了。剩下的交给这张桌子。')).toBeInTheDocument();
    // 已有结构化拆解时按钮是「重新拆解」。
    expect(screen.getByRole('button', { name: '重新拆解' })).toBeInTheDocument();

    // 返回回到卡片墙
    await user.click(screen.getByRole('button', { name: '返回爆款' }));
    expect(screen.getByTestId('ops-hit-card-hit-1')).toBeInTheDocument();
  });

  it('点图文卡进详情：四块拆解与内页图都在', async () => {
    const user = await openHits();
    await user.click(screen.getByRole('button', { name: '查看拆解：新手露营别乱买' }));

    expect(screen.getByRole('heading', { name: '封面图设计' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '内容页设计' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '文字内容' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: '为何会抓住用户' })).toBeInTheDocument();
    expect(screen.getByText(/主注意力：可收藏清单卡/)).toBeInTheDocument();
  });

  it('未拆解的爆款显示「待拆解」空状态，点「让 AI 拆解」发出含 id/workUrl 的指令', async () => {
    const state = stateWithHits();
    state.hits.push(
      makeHit({
        id: 'hit-new',
        platform: 'douyin',
        workUrl: 'https://www.douyin.com/video/999',
        title: '刚入池未拆',
        contentType: 'image_text',
        deconstruction: '',
        copyAnalysis: '',
      }),
    );
    mocks.invoke.mockResolvedValue(state);
    const onSend = vi.fn();
    const user = await openHits(onSend);

    await user.click(screen.getByRole('button', { name: '查看拆解：刚入池未拆' }));
    expect(screen.getByText('这条还没拆解')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: '让 AI 拆解' }));

    expect(onSend).toHaveBeenCalledTimes(1);
    const prompt = onSend.mock.calls[0][0] as string;
    expect(prompt).toContain('hitId=hit-new');
    expect(prompt).toContain('https://www.douyin.com/video/999');
    expect(prompt).toContain('video-storyboard');
  });

  it('镜头时间码省略小时位，跨小时时保留小时位，非时间串原样返回', () => {
    expect(formatShotTime('00:00:02.4')).toBe('00:02.4');
    expect(formatShotTime('00:01:05.0')).toBe('01:05.0');
    expect(formatShotTime('01:02:03.5')).toBe('1:02:03.5');
    expect(formatShotTime('待定')).toBe('待定');
  });

  it('删爆款走确认框，确认后按 hit 这个 kind 删', async () => {
    const user = await openHits();

    await user.click(await screen.findAllByRole('button', { name: '删掉这条爆款' }).then((b) => b[0]));
    // 没确认就不删：台账是唯一写者，误删没有撤销。
    expect(callOf('cmd_ops_delete')).toBeFalsy();
    await user.click(await screen.findByRole('button', { name: '删除' }));

    await waitFor(() => {
      const call = callOf('cmd_ops_delete');
      expect(call).toBeTruthy();
      expect(['hit-1', 'hit-2']).toContain(call?.[1]?.id);
      expect(call?.[1]).toMatchObject({ workspace: WORKSPACE, kind: 'hit' });
    });
  });
});
