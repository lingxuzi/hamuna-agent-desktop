/**
 * 视频渲染运行时设置卡的三态回归。
 *
 * 重点不是像素，而是两条「失败时静默」的契约：
 *  1. 进度来自 Tauri 事件，不是轮询 —— 事件里的 percent 必须渲染出来。
 *  2. 下载成功后必须再打一次 `/api/admin/media/runtime/ensure`。漏掉它时 UI 会
 *     显示「已就绪」但 venv 还没建，用户渲染第一条片子才炸。
 */
import { act, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ToastProvider } from '@/components/Toast';
import { VideoRuntimeSection } from './VideoRuntimeSection';

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
  apiPostJson: vi.fn(),
  listeners: new Map<string, (event: { payload: unknown }) => void>(),
}));

vi.mock('@tauri-apps/api/core', () => ({ invoke: mocks.invoke }));
vi.mock('@tauri-apps/api/event', () => ({
  listen: (name: string, cb: (event: { payload: unknown }) => void) => {
    mocks.listeners.set(name, cb);
    return Promise.resolve(() => {});
  },
}));
vi.mock('@/api/apiFetch', () => ({ apiPostJson: mocks.apiPostJson }));

const NOT_INSTALLED = {
  version: '2.0.0-r1',
  platform: 'darwin-arm64',
  state: 'not-installed' as const,
  installPath: null,
  sizeBytes: 700 * 1024 ** 2,
  unpackedBytes: null,
  installedAt: null,
};

const INSTALLED = {
  ...NOT_INSTALLED,
  state: 'installed' as const,
  installPath: '/home/u/.hamuna/runtimes/media/2.0.0-r1',
  installedAt: '2026-12-08T00:00:00Z',
};

function renderSection() {
  return render(
    <ToastProvider>
      <VideoRuntimeSection />
    </ToastProvider>,
  );
}

function emit(payload: unknown) {
  act(() => {
    mocks.listeners.get('media-runtime:progress')?.({ payload });
  });
}

beforeEach(() => {
  mocks.invoke.mockReset();
  mocks.apiPostJson.mockReset();
  mocks.listeners.clear();
  mocks.invoke.mockResolvedValue(NOT_INSTALLED);
  mocks.apiPostJson.mockResolvedValue({ success: true, data: {} });
});

describe('VideoRuntimeSection', () => {
  it('未安装时显示带体积的下载按钮', async () => {
    renderSection();
    const button = await screen.findByRole('button', { name: '下载' });
    expect(button).toBeEnabled();
    expect(screen.getByText(/0\.7 GB/)).toBeTruthy();
  });

  it('下载：进度事件渲染百分比，成功后触发 ensure 并转为已就绪', async () => {
    let finishInstall: (value: unknown) => void = () => {};
    mocks.invoke.mockImplementation((cmd: string) => {
      if (cmd === 'cmd_media_runtime_status') return Promise.resolve(NOT_INSTALLED);
      if (cmd === 'cmd_media_runtime_install') {
        return new Promise((resolve) => { finishInstall = resolve; });
      }
      return Promise.resolve(null);
    });

    renderSection();
    await userEvent.click(await screen.findByRole('button', { name: '下载' }));

    await waitFor(() => expect(mocks.invoke).toHaveBeenCalledWith('cmd_media_runtime_install'));
    emit({
      phase: 'downloading',
      version: '2.0.0-r1',
      platform: 'darwin-arm64',
      downloadedBytes: 294 * 1024 ** 2,
      totalBytes: 700 * 1024 ** 2,
      percent: 42,
      error: null,
    });
    expect(await screen.findByText('42%')).toBeTruthy();

    await act(async () => { finishInstall(INSTALLED); });

    await waitFor(() =>
      expect(mocks.apiPostJson).toHaveBeenCalledWith('/api/admin/media/runtime/ensure', {}),
    );
    // 卡片状态 + 成功 toast 各一条，用 findAll 避免撞名。
    expect((await screen.findAllByText('已就绪')).length).toBeGreaterThan(0);
  });

  it('已安装状态直接显示就绪，不出现下载按钮', async () => {
    mocks.invoke.mockResolvedValue(INSTALLED);
    renderSection();
    expect(await screen.findByText('已就绪')).toBeTruthy();
    expect(screen.queryByRole('button', { name: '下载' })).toBeNull();
  });

  it('不支持的平台显示说明', async () => {
    mocks.invoke.mockResolvedValue({ ...NOT_INSTALLED, platform: null, state: 'unsupported' });
    renderSection();
    expect(await screen.findByText(/当前平台暂不支持/)).toBeTruthy();
    expect(screen.queryByRole('button', { name: '下载' })).toBeNull();
  });
});
