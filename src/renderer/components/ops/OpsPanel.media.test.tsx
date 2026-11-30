// 媒体中心是顶栏的**一颗胶囊**，不是二级页面。
//
// 单独钉这一条，是因为它曾经写成「顶栏一个按钮 + 全屏 pane」：点进去顶栏的
// 域胶囊整排消失，要退出来才能切域。用户要的是「面板里的一块」。

import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import { emptyOpsState } from '../../../shared/ops';
import { ToastProvider } from '@/components/Toast';
import OpsPanel from './OpsPanel';

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  listenWithCleanup: vi.fn(),
  apiPostJson: vi.fn(),
}));

vi.mock('@/utils/browserMock', () => ({ isTauriEnvironment: () => true }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: mocks.invoke }));
vi.mock('@/utils/tauriListen', () => ({ listenWithCleanup: mocks.listenWithCleanup }));
const fileService = {
  dirExpand: vi.fn(async () => ({ children: [], loaded: true })),
  copyPaths: vi.fn(),
  readFileAsBlobUrl: vi.fn(),
};
vi.mock('@/hooks/useWorkspaceFileService', () => ({
  useWorkspaceFileService: () => fileService,
}));
vi.mock('@/utils/openExternal', () => ({ openExternal: vi.fn() }));
// 未连接：媒体中心只渲染一句引导，不打任何读接口。
vi.mock('@/api/apiFetch', () => ({
  apiPostJson: mocks.apiPostJson,
  apiGetJson: vi.fn(),
}));

const WORKSPACE = '/ws/sino';

describe('OpsPanel 媒体中心入口', () => {
  beforeEach(async () => {
    mocks.invoke.mockReset();
    mocks.listenWithCleanup.mockReset();
    mocks.apiPostJson.mockReset();
    mocks.invoke.mockResolvedValue(emptyOpsState());
    mocks.apiPostJson.mockResolvedValue({
      success: true,
      data: { connected: false, status: 'disconnected', baseUrl: null, imageModel: null, videoModel: null },
    });
    await i18n.changeLanguage('zh-CN');
  });

  it('媒体中心是顶栏胶囊之一：切过去时域胶囊仍在，点域胶囊就回台账', async () => {
    const user = userEvent.setup();
    render(
      <ToastProvider>
        <OpsPanel workspace={WORKSPACE} onClose={vi.fn()} onSendToAgent={vi.fn()} />
      </ToastProvider>,
    );

    await user.click(await screen.findByRole('tab', { name: '媒体中心' }));

    expect(document.querySelector('[data-ops-pane="media"]')).not.toBeNull();
    expect(await screen.findByText(/连接生成平台后/)).toBeInTheDocument();

    // 关键：域胶囊没有让位 —— 用户不用先「返回」才能切域。
    for (const label of ['方向', '选题', '素材', '排期', '复盘']) {
      expect(screen.getByRole('tab', { name: label })).toBeInTheDocument();
    }
    expect(screen.getByRole('tab', { name: '媒体中心' })).toHaveAttribute('aria-selected', 'true');
    expect(screen.getByRole('tab', { name: '选题' })).toHaveAttribute('aria-selected', 'false');

    await user.click(screen.getByRole('tab', { name: '复盘' }));

    await waitFor(() => expect(document.querySelector('[data-ops-pane="domains"]')).not.toBeNull());
    expect(document.querySelector('[data-ops-pane="domains"]')?.getAttribute('data-ops-domain')).toBe(
      'review',
    );
  });
});