import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import type { OpsState } from '../../../shared/ops';
import { emptyOpsState } from '../../../shared/ops';
import OpsWizard from './OpsWizard';

// 冷启动向导的回归护栏。
//
// 两条不变量：
//  1. **向导里只有登录** —— 方向、物料都在关闭向导后由 Agent 在对话里逐条问。
//  2. **确认关闭就派工** —— 自动发一条对话消息，引导方向选择与初始化必填项。

const mocks = vi.hoisted(() => ({
  invoke: vi.fn(),
}));

vi.mock('@tauri-apps/api/core', () => ({ invoke: mocks.invoke }));

const WORKSPACE = '/ws/sino';
const NOW = '2026-11-17T08:00:00.000Z';

function baseState(): OpsState {
  return {
    ...emptyOpsState(),
    accounts: [
      {
        id: 'acc-xhs',
        platform: 'xiaohongshu',
        displayName: '露营装备小王',
        loginState: 'success',
        lastCheckedAt: NOW,
        createdAt: NOW,
        updatedAt: NOW,
      },
    ],
  };
}

function renderWizard(state: OpsState = baseState()) {
  const onSendToAgent = vi.fn();
  const onDone = vi.fn();
  const onDefer = vi.fn();
  const view = render(
    <OpsWizard
      workspace={WORKSPACE}
      state={state}
      step="login"
      onLogin={vi.fn()}
      onSendToAgent={onSendToAgent}
      onDone={onDone}
      onDefer={onDefer}
    />,
  );
  return { ...view, onSendToAgent, onDone, onDefer };
}

describe('冷启动向导', () => {
  beforeEach(async () => {
    mocks.invoke.mockReset();
    mocks.invoke.mockResolvedValue(undefined);
    await i18n.changeLanguage('zh-CN');
  });

  it('① 登录步列出全部七个平台，没有方向和物料步骤', async () => {
    renderWizard();

    await waitFor(() =>
      expect(document.querySelectorAll('.ops-acc-card')).toHaveLength(7),
    );
    expect(document.querySelector('.ops-wiz textarea')).toBeNull();
    expect(screen.queryByRole('button', { name: '下一步' })).toBeNull();
  });

  it('② 确认关闭向导就自动派工 —— 对话引导方向与初始化必填项', async () => {
    const user = userEvent.setup();
    const { onSendToAgent, onDone } = renderWizard();

    await user.click(await screen.findByRole('button', { name: '完成，交给 Sino' }));

    expect(onSendToAgent).toHaveBeenCalled();
    expect(onDone).toHaveBeenCalled();
    const message = String(onSendToAgent.mock.calls[0]?.[0]);
    expect(message).toContain('03-USER.md');
    expect(message).toContain('语气');
    expect(message).toContain('方向');
    expect(message).toContain('一周几条视频');
    expect(message).toContain('内容形式倾向');
    expect(message).toContain('video_aigc');
    expect(message).toContain('不要发布');
    expect(message).toContain('cold-start.md');
    expect(message).toContain('每次会话一开始先按');
  });

  it('「以后再说」是逃生阀：只关面板，不派工', async () => {
    const user = userEvent.setup();
    const { onDefer, onDone, onSendToAgent } = renderWizard();

    await user.click(await screen.findByRole('button', { name: '以后再说' }));

    expect(onDefer).toHaveBeenCalled();
    expect(onDone).not.toHaveBeenCalled();
    expect(onSendToAgent).not.toHaveBeenCalled();
  });
});
