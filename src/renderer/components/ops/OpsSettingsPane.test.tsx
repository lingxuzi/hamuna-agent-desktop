/**
 * 运营面板设置页的音色就绪状态回归。
 *
 * 设置页是另一个 Tab；Tab 切换只隐藏旧 Tab、不卸载它。用户在运营面板看到
 * 音色列表拉取失败 → 切去别的 Tab 再切回来（网络恢复后），如果只在
 * 挂载时查一次，旧的 `voicesUnavailable=true` 会永久留在页面上。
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
  it('切回 Tab 时重查音色：网络恢复后不再显示未就绪', async () => {
    mocks.state.apiPost.mockResolvedValueOnce({
      success: false,
      error: '获取 Edge TTS 音色失败，请检查网络连接',
    });

    render(<OpsSettingsPane workspace="/ws/sino" settings={SETTINGS} inherited={false} />);
    await waitFor(() => {
      expect(screen.getAllByText(/Edge TTS 音色列表获取失败/).length).toBeGreaterThan(0);
    });
    expect(mocks.state.apiPost).toHaveBeenCalledTimes(1);

    // 切去别的 Tab（失活），再切回来（激活）。
    mocks.state.apiPost.mockResolvedValueOnce({
      success: true,
      data: { voices: [{ id: 'zh-CN-XiaoxiaoNeural', label: 'Xiaoxiao', lang: 'zh-CN' }] },
    });
    act(() => mocks.setActive(false));
    act(() => mocks.setActive(true));

    await waitFor(() => {
      expect(screen.queryByText(/Edge TTS 音色列表获取失败/)).toBeNull();
    });
    expect(mocks.state.apiPost).toHaveBeenCalledTimes(2);
    expect(screen.getByText(/Edge TTS 在线合成/)).toBeTruthy();
  });
});
