/**
 * 运营面板顶栏的生成通道行。
 *
 * 这条断言存在的理由是一个真实故障：Admin API 的 dispatch 只接 POST
 * （`src/server/index.ts` 的 `pathname.startsWith('/api/admin/') && method === 'POST'`），
 * 而组件一开始用的是 `apiGetJson` —— GET 根本进不了那个分支，请求静默落空，
 * 界面永远显示「未连接」。类型不报错、单测不跑就会一路发到用户手里。
 * 所以这里同时钉住「用哪个方法」和「未连接时不渲染」两件事。
 */
import { render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import OpsChannelBar from './OpsChannelBar';

const mocks = vi.hoisted(() => ({
  apiPostJson: vi.fn(),
}));

vi.mock('@/api/apiFetch', () => ({
  apiPostJson: mocks.apiPostJson,
  apiGetJson: vi.fn(() => {
    throw new Error('OpsChannelBar 必须用 POST 打 Admin API');
  }),
}));

const CONNECTED = {
  success: true,
  data: {
    connected: true,
    status: 'connected',
    baseUrl: 'https://canvas.example.com',
    imageModel: 'agnes-image-2.5-flash',
    videoModel: null,
  },
};

beforeEach(async () => {
  mocks.apiPostJson.mockReset();
  await i18n.changeLanguage('zh-CN');
});

describe('OpsChannelBar', () => {
  it('is invisible when the channel was never connected', async () => {
    mocks.apiPostJson.mockResolvedValue({
      success: true,
      data: { connected: false, status: 'disconnected', baseUrl: null, imageModel: null, videoModel: null },
    });
    const { container } = render(<OpsChannelBar />);
    await waitFor(() => expect(mocks.apiPostJson).toHaveBeenCalled());
    expect(container.querySelector('.ops-channel')).toBeNull();
  });

  it('shows credits and the raw model key over POST when connected', async () => {
    mocks.apiPostJson
      .mockResolvedValueOnce(CONNECTED)
      .mockResolvedValueOnce({ success: true, data: { available: 12345 } });
    render(<OpsChannelBar />);

    expect(await screen.findByText('12,345')).toBeInTheDocument();
    // 原始 key，不是 label —— Agent 脚本里对的就是这个字符串。
    expect(screen.getByText('agnes-image-2.5-flash')).toBeInTheDocument();

    for (const [route, body] of mocks.apiPostJson.mock.calls) {
      expect(route).toMatch(/^\/api\/admin\/video-canvas\//);
      // Admin API 的 GET 分支不存在，body 空对象也要明确传。
      expect(body).toEqual({});
    }
  });

  it('keeps rendering on `expired` — the refresh token is still good', async () => {
    mocks.apiPostJson.mockResolvedValueOnce({
      success: true,
      data: { connected: false, status: 'expired', baseUrl: null, imageModel: null, videoModel: null },
    });
    const { container } = render(<OpsChannelBar />);
    // expired 不调 credits（令牌已过期，请求只会 401），行本身要留着。
    await waitFor(() => expect(container.querySelector('.ops-channel')).not.toBeNull());
    expect(mocks.apiPostJson).toHaveBeenCalledTimes(1);
  });
});