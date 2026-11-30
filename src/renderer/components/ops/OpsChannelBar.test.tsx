/**
 * 运营面板的生成通道面板。
 *
 * 这条断言存在的理由是一个真实故障：Admin API 的 dispatch 只接 POST
 * （`src/server/index.ts` 的 `pathname.startsWith('/api/admin/') && method === 'POST'`），
 * 早期组件用 `apiGetJson` —— GET 根本进不了那个分支，请求静默落空，界面永远
 * 显示「未连接」。类型不报错、单测不跑就会一路发到用户手里。所以这里钉住
 * 「用 POST 打哪些路径」以及「连接 / 已连接 / 过期」三种渲染。
 */
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import OpsChannelBar from './OpsChannelBar';

const mocks = vi.hoisted(() => ({
  apiPostJson: vi.fn(),
  openExternal: vi.fn(),
}));

vi.mock('@/api/apiFetch', () => ({
  apiPostJson: mocks.apiPostJson,
  apiGetJson: vi.fn(() => {
    throw new Error('OpsChannelBar 必须用 POST 打 Admin API');
  }),
}));
vi.mock('@/utils/openExternal', () => ({ openExternal: mocks.openExternal }));

const CONNECTED_STATUS = {
  success: true,
  data: {
    connected: true,
    status: 'connected',
    baseUrl: 'https://canvas.example.com',
    imageModel: 'agnes-image-2.5-flash',
    videoModel: null,
  },
};

/** 按路径路由 mock：hook 挂载时会连打 status → credits → models×2。 */
function route(statusData: unknown, opts: { credits?: number; models?: unknown[] } = {}) {
  mocks.apiPostJson.mockImplementation(async (route: string) => {
    if (route.endsWith('/status')) return { success: true, data: statusData };
    if (route.endsWith('/credits')) return { success: true, data: { available: opts.credits ?? 0 } };
    if (route.endsWith('/models')) return { success: true, data: opts.models ?? [] };
    return { success: true };
  });
}

beforeEach(async () => {
  mocks.apiPostJson.mockReset();
  mocks.openExternal.mockReset();
  await i18n.changeLanguage('zh-CN');
});

describe('OpsChannelBar', () => {
  it('stays visible when disconnected and offers a connect button', async () => {
    route({ connected: false, status: 'disconnected', baseUrl: null, imageModel: null, videoModel: null });
    render(<OpsChannelBar />);
    expect(await screen.findByText('未连接')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '连接' })).toBeInTheDocument();
  });

  it('shows credits and both model pickers over POST when connected', async () => {
    route(CONNECTED_STATUS.data, {
      credits: 12345,
      models: [{ key: 'agnes-image-2.5-flash', label: 'Flash' }],
    });
    render(<OpsChannelBar />);

    expect(await screen.findByText('12,345')).toBeInTheDocument();
    expect(screen.getByText('已连接')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '生图模型' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '生视频模型' })).toBeInTheDocument();

    for (const [routePath] of mocks.apiPostJson.mock.calls) {
      expect(routePath).toMatch(/^\/api\/admin\/video-canvas\//);
    }
  });

  it('connects from the panel: dialog → connect POST → opens auth URL', async () => {
    route({ connected: false, status: 'disconnected', baseUrl: null, imageModel: null, videoModel: null });
    mocks.apiPostJson.mockImplementation(async (routePath: string) => {
      if (routePath.endsWith('/connect')) {
        return { success: true, data: { authUrl: 'https://canvas.example.com/oauth/authorize?x=1' } };
      }
      if (routePath.endsWith('/status')) {
        return { connected: false, status: 'disconnected', baseUrl: null, imageModel: null, videoModel: null, success: true, data: { connected: false, status: 'disconnected', baseUrl: null, imageModel: null, videoModel: null } };
      }
      return { success: true, data: [] };
    });

    render(<OpsChannelBar />);
    await userEvent.click(await screen.findByRole('button', { name: '连接' }));

    // dialog 打开后填地址并确认。提交按钮是 dialog 里的「去授权」——
    // 顶栏那颗「连接」还在 DOM 里，点它只会再开一次同一个 dialog，不提交。
    const input = await screen.findByLabelText('平台地址');
    await userEvent.type(input, 'https://canvas.example.com');
    await userEvent.click(screen.getByRole('button', { name: '去授权' }));

    await waitFor(() =>
      expect(mocks.apiPostJson).toHaveBeenCalledWith('/api/admin/video-canvas/connect', {
        baseUrl: 'https://canvas.example.com',
      }),
    );
    expect(mocks.openExternal).toHaveBeenCalledWith(
      'https://canvas.example.com/oauth/authorize?x=1',
    );
  });

  it('keeps rendering on `expired` — the refresh token is still good', async () => {
    route(
      { connected: false, status: 'expired', baseUrl: null, imageModel: null, videoModel: null },
      { credits: 0 },
    );
    render(<OpsChannelBar />);
    // expired 视为「连过」：显示已连接 + 断开，不诱导用户重复授权。
    expect(await screen.findByText('已连接')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: '断开' })).toBeInTheDocument();
  });
});
