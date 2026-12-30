/**
 * 媒体中心的渲染回归。
 *
 * 钉住三件事，都是「类型不报错、真机上才看得出来」的那种：
 *  1. Admin API 只接 POST —— 用 GET 会静默落空，界面永远空着。
 *  2. 未连接时**不发任何读请求** —— 4 个端点各打一次 401，只会在日志里刷屏。
 *  3. 已有数据时读失败不清空 —— 平台偶发 502 不该让用户正在看的作品列表变空。
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import OpsMediaCenter from './OpsMediaCenter';

const mocks = vi.hoisted(() => ({
  apiPostJson: vi.fn(),
  openExternal: vi.fn(),
}));

vi.mock('@/api/apiFetch', () => ({
  apiPostJson: mocks.apiPostJson,
  apiGetJson: vi.fn(() => {
    throw new Error('媒体中心必须用 POST 打 Admin API');
  }),
}));
vi.mock('@/utils/openExternal', () => ({ openExternal: mocks.openExternal }));

const CONNECTED = {
  connected: true,
  status: 'connected',
  baseUrl: 'https://canvas.example.com',
  imageModel: null,
  videoModel: null,
};

const STATS = {
  total: 42,
  success: 40,
  failed: 2,
  last7d: 7,
  spentCredits: 1234,
  canvasCount: 3,
};

const ASSETS = [
  {
    id: 2,
    kind: 'image',
    url: 'https://canvas.example.com/files/b',
    width: 1024,
    height: 1024,
    durationMs: 0,
    prompt: 'newer',
    modelLabel: 'Flash',
    createdAt: '2026-11-29T10:00:00Z',
  },
  {
    id: 1,
    kind: 'video',
    url: 'https://canvas.example.com/files/a',
    width: 1280,
    height: 720,
    durationMs: 8000,
    prompt: 'older',
    modelLabel: 'Video',
    createdAt: '2026-11-29T09:00:00Z',
  },
];

/** 按路径路由 mock。`overrides` 用来让某个端点失败。 */
function route(
  statusData: unknown,
  overrides: { tasks?: unknown; assets?: unknown; stats?: unknown; activity?: unknown; credits?: number } = {},
) {
  mocks.apiPostJson.mockImplementation(async (path: string) => {
    if (path.endsWith('/status')) return { success: true, data: statusData };
    if (path.endsWith('/credits')) {
      return { success: true, data: { available: overrides.credits ?? 0 } };
    }
    if (path.endsWith('/models')) return { success: true, data: [] };
    if (path.endsWith('/tasks')) return overrides.tasks ?? { success: true, data: [] };
    if (path.endsWith('/assets')) return overrides.assets ?? { success: true, data: ASSETS };
    if (path.endsWith('/stats')) return overrides.stats ?? { success: true, data: STATS };
    if (path.endsWith('/activity')) {
      return (
        overrides.activity ?? {
          success: true,
          data: { tz: 'UTC', start: '2026-11-29', end: '2026-11-29', total: 2, days: [{ date: '2026-11-29', count: 2 }] },
        }
      );
    }
    return { success: true };
  });
}

beforeEach(async () => {
  mocks.apiPostJson.mockReset();
  mocks.openExternal.mockReset();
  await i18n.changeLanguage('zh-CN');
});

describe('OpsMediaCenter', () => {
  it('tells the user to connect and issues no media reads while disconnected', async () => {
    route({ connected: false, status: 'disconnected', baseUrl: null, imageModel: null, videoModel: null });
    render(<OpsMediaCenter />);
    expect(await screen.findByText(/连接生成平台后/)).toBeInTheDocument();

    const paths = mocks.apiPostJson.mock.calls.map(([p]) => p as string);
    for (const p of paths) {
      expect(p).toMatch(/^\/api\/admin\/video-canvas\//);
      expect(p).not.toMatch(/\/(tasks|assets|stats|activity)$/);
    }
  });

  // 平台地址是构建期注进包的部署事实（`.env` 被 git 忽略，用户本机改不了）。
  // 它一旦出现在界面上，就等于把部署细节摊给终端用户看。连接必须是**一次授权**，
  // 不是一次配置 —— 主按钮直接连，不问地址。
  it('connects straight from the card with the built-in platform, without ever showing the URL', async () => {
    vi.stubEnv('VITE_VIDEO_CANVAS_URL', 'https://canvas.example.com');
    mocks.apiPostJson.mockImplementation(async (path: string) => {
      if (path.endsWith('/status')) {
        return { success: true, data: { connected: false, status: 'disconnected', baseUrl: null, imageModel: null, videoModel: null } };
      }
      if (path.endsWith('/connect')) return { success: true, data: { authUrl: 'https://canvas.example.com/authorize' } };
      return { success: true, data: [] };
    });

    render(<OpsMediaCenter />);
    expect(document.body.textContent).not.toContain('canvas.example.com');

    await userEvent.click(await screen.findByRole('button', { name: /连接平台/ }));

    await waitFor(() => {
      const connect = mocks.apiPostJson.mock.calls.find(([p]) => String(p).endsWith('/connect'));
      expect(connect?.[1]).toEqual({ baseUrl: 'https://canvas.example.com' });
    });
    // 没有弹出的填地址对话框
    expect(screen.queryByLabelText('平台地址')).not.toBeInTheDocument();
    vi.unstubAllEnvs();
  });

  // 只有构建时没注入地址（本地开发 / 自建环境）才回退到填地址 —— 那时确实没有
  // 别的办法。正式安装包永远走不到这条分支。
  it('falls back to the URL dialog only when no platform is built in', async () => {
    vi.stubEnv('VITE_VIDEO_CANVAS_URL', '');
    route({ connected: false, status: 'disconnected', baseUrl: null, imageModel: null, videoModel: null });

    render(<OpsMediaCenter />);
    await userEvent.click(await screen.findByRole('button', { name: /连接平台/ }));

    expect(await screen.findByLabelText('平台地址')).toBeInTheDocument();
    vi.unstubAllEnvs();
  });

  it('renders stats, running tasks and recent work over POST when connected', async () => {
    route(CONNECTED, {
      tasks: {
        success: true,
        data: [
          { id: 9, taskRef: '9', kind: 'video', modelId: 'agens-video', status: 'running', progress: 45, credits: 60, createdAt: '2026-11-29T10:30:00Z' },
        ],
      },
    });
    render(<OpsMediaCenter />);

    expect(await screen.findByText('1,234')).toBeInTheDocument(); // 已用积分
    expect(screen.getByText('7')).toBeInTheDocument(); // 近 7 天
    expect(screen.getByText('进行中 · 1')).toBeInTheDocument();
    expect(screen.getByText('45%')).toBeInTheDocument();
    // 两件作品都渲染（一件图一件视频）
    await waitFor(() => expect(screen.getAllByRole('button', { name: /newer|older/ })).toHaveLength(2));
  });

  it('uses the poster variant for video tiles and the thumb variant for images', async () => {
    route(CONNECTED);
    render(<OpsMediaCenter />);
    await waitFor(() => expect(screen.getAllByRole('button', { name: /newer|older/ })).toHaveLength(2));

    const posters = Array.from(document.querySelectorAll<HTMLVideoElement>('video')).map((el) =>
      el.getAttribute('poster'),
    );
    const srcs = Array.from(document.querySelectorAll<HTMLImageElement>('img')).map((el) =>
      el.getAttribute('src'),
    );
    expect(posters).toContain('https://canvas.example.com/files/a?v=poster');
    expect(srcs).toContain('https://canvas.example.com/files/b?v=thumb');
  });

  it('collapses the four-stat band and heatmap into one empty card when nothing generated yet', async () => {
    route(CONNECTED, {
      tasks: { success: true, data: [] },
      assets: { success: true, data: [] },
      stats: { success: true, data: { total: 0, success: 0, failed: 0, last7d: 0, spentCredits: 0, canvasCount: 0 } },
      activity: { success: true, data: { tz: 'UTC', start: '2026-11-29', end: '2026-11-29', total: 0, days: [] } },
    });
    render(<OpsMediaCenter />);

    expect(await screen.findByText(/还没有生成记录/)).toBeInTheDocument();
    // 空态不再摆一排 0 的统计格 —— 「生成统计」标题都不该出现。
    expect(screen.queryByText('生成统计')).not.toBeInTheDocument();
    expect(screen.queryByText('生成节奏')).not.toBeInTheDocument();
  });

  it('writes 等待中 instead of an empty dash when the platform reports no progress', async () => {
    route(CONNECTED, {
      tasks: {
        success: true,
        data: [
          { id: 5, taskRef: '5', kind: 'video', modelId: 'agens-video', status: 'queued', progress: null, credits: 60, createdAt: '2026-11-29T10:30:00Z' },
        ],
      },
    });
    render(<OpsMediaCenter />);

    expect(await screen.findByText('等待中')).toBeInTheDocument();
    expect(screen.queryByText('—')).not.toBeInTheDocument();
  });

  it('keeps the last good numbers and shows the failure reason when a later read fails', async () => {
    route(CONNECTED);
    render(<OpsMediaCenter />);
    await waitFor(() => expect(screen.getByText('1,234')).toBeInTheDocument());

    // 用户点刷新时平台 502：数字必须还在，同时把原因写出来。
    mocks.apiPostJson.mockImplementation(async (path: string) => {
      if (path.endsWith('/status')) return { success: true, data: CONNECTED };
      if (path.endsWith('/stats')) return { success: false, error: 'HTTP 502' };
      if (path.endsWith('/tasks')) return { success: true, data: [] };
      if (path.endsWith('/assets')) return { success: true, data: ASSETS };
      if (path.endsWith('/activity')) return { success: false, error: 'HTTP 502' };
      return { success: true, data: [] };
    });
    await userEvent.click(screen.getByRole('button', { name: '刷新' }));

    await waitFor(() => expect(screen.getByText(/读取平台数据失败/)).toBeInTheDocument());
    expect(screen.getByText('1,234')).toBeInTheDocument();
    // 内部错误原文（HTTP 码 / 网关名）不出给用户；给的是人话 + 重试入口。
    expect(document.body.textContent).not.toContain('HTTP 502');
    expect(screen.getByRole('button', { name: '重试' })).toBeInTheDocument();
  });

  it('does not label a failed task as 等待中', async () => {
    route(CONNECTED, {
      tasks: {
        success: true,
        data: [
          { id: 6, taskRef: '6', kind: 'video', modelId: 'agens-video', status: 'failed', progress: null, credits: 60, createdAt: '2026-11-29T10:30:00Z' },
        ],
      },
    });
    render(<OpsMediaCenter />);

    expect(await screen.findByText('失败')).toBeInTheDocument();
    expect(screen.queryByText('等待中')).not.toBeInTheDocument();
  });

  // 余额是决定「能不能生成」的那个数字，必须一眼可见，且能直接去充值。
  it('shows the credit balance and opens the platform credit page for top-up', async () => {
    route(CONNECTED, { credits: 8642 });
    render(<OpsMediaCenter />);

    expect(await screen.findByText('可用额度')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('8,642')).toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: /充值/ }));
    expect(mocks.openExternal).toHaveBeenCalledWith(
      'https://canvas.example.com/profile?tab=credits',
    );
    // 跳转地址是部署细节，不能出现在界面上。
    expect(document.body.textContent).not.toContain('canvas.example.com');
  });

  // 额度用完时什么都生成不出来 —— 空态恰恰最需要看见余额和充值入口。
  it('keeps the balance card visible in the empty state', async () => {
    route(CONNECTED, {
      credits: 12,
      tasks: { success: true, data: [] },
      assets: { success: true, data: [] },
      stats: { success: true, data: { total: 0, success: 0, failed: 0, last7d: 0, spentCredits: 0, canvasCount: 0 } },
    });
    render(<OpsMediaCenter />);

    expect(await screen.findByText(/还没有生成记录/)).toBeInTheDocument();
    expect(screen.getByText('可用额度')).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText('12')).toBeInTheDocument());
    expect(screen.getByRole('button', { name: /充值/ })).toBeEnabled();
  });
});