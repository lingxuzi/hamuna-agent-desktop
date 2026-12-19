/**
 * 运营面板设置页的音色就绪状态回归。
 *
 * 设置页是另一个 Tab；Tab 切换只隐藏旧 Tab、不卸载它。用户在运营面板看到
 * 「内置语音还没就绪」→ 去设置 Tab 下载媒体运行时 → 切回来，如果只在挂载时
 * 查一次，旧的 `voicesUnavailable=true` 会永久留在页面上。
 */
import { act, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import type { OpsSettings } from '../../../shared/ops';
import { OpsSettingsPane } from './OpsSettingsPane';

const mocks = vi.hoisted(() => {
  const state = { active: true, apiPost: vi.fn() };
  const listeners = new Set<() => void>();
  return {
    state,
    setActive(v: boolean) {
      state.active = v;
      listeners.forEach((l) => l());
    },
    subscribe(l: () => void) {
      listeners.add(l);
      return () => listeners.delete(l);
    },
  };
});

vi.mock('@/context/TabContext', async () => {
  const React = await import('react');
  return {
    useTabApiOptional: () => ({ apiPost: mocks.state.apiPost }),
    useTabActive: () =>
      React.useSyncExternalStore(mocks.subscribe, () => mocks.state.active, () => mocks.state.active),
  };
});

vi.mock('@/hooks/useConfig', () => ({ useConfig: () => ({ providers: [] }) }));
vi.mock('@/hooks/useAvailableProviders', () => ({ useAvailableProviders: () => [] }));
vi.mock('@/hooks/useWorkspaceFileService', () => ({
  useWorkspaceFileService: () => ({
    downloadFile: vi.fn(),
    dirExpand: vi.fn(),
    copyPaths: vi.fn(),
    readFileAsBlobUrl: vi.fn(),
  }),
}));

const SETTINGS: OpsSettings = {
  id: 'settings',
  agentMaySetForm: false,
  autoRun: false,
  autoReview: true,
  autoFetchComments: false,
  commentScan: { benchmarkWorks: 5, commentsPerWork: 50, intervalHours: 24, windowDays: 30 },
  viralThreshold: { minLikes: null, minSaves: null, minComments: null },
  opsModel: null,
  clueHints: '',
  ttsVoice: '',
  updatedAt: '2026-12-19T00:00:00Z',
};

beforeEach(async () => {
  mocks.state.active = true;
  mocks.state.apiPost.mockReset();
  await i18n.changeLanguage('zh-CN');
});

describe('OpsSettingsPane 音色就绪', () => {
  it('切回 Tab 时重查音色：下载完媒体运行时不再显示未就绪', async () => {
    mocks.state.apiPost.mockResolvedValueOnce({
      success: false,
      data: { status: 'runtime-missing' },
    });

    render(<OpsSettingsPane workspace="/ws/sino" settings={SETTINGS} inherited={false} />);
    await waitFor(() => {
      expect(screen.getAllByText(/内置语音还没就绪/).length).toBeGreaterThan(0);
    });
    expect(mocks.state.apiPost).toHaveBeenCalledTimes(1);

    // 切去设置 Tab 下载运行时（失活），再切回来（激活）。
    mocks.state.apiPost.mockResolvedValueOnce({
      success: true,
      data: { voices: [{ id: 'zf_xiaobei', label: '小北', lang: 'zh' }] },
    });
    act(() => mocks.setActive(false));
    act(() => mocks.setActive(true));

    await waitFor(() => {
      expect(screen.queryByText(/内置语音还没就绪/)).toBeNull();
    });
    expect(mocks.state.apiPost).toHaveBeenCalledTimes(2);
    expect(screen.getByText(/内置 Kokoro/)).toBeTruthy();
  });
});
