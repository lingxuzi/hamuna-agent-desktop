/**
 * Agent Dock 回归：主 Agent 可见、子 Agent 有动态昵称与头像、点击后展开只读
 * 活动详情（当前工具），并且不提供输入框。
 */
import { act, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import type { ContentBlock, Message, ToolUseSimple } from '@/types/chat';

import AgentStatusPanel from './AgentStatusPanel';
import { deriveAgentIdentity } from './agentIdentity';
import { selectAgentStatusStreamingMessage } from './useAgentStatusState';

const mocks = vi.hoisted(() => ({
  state: {
    historyMessages: [] as Message[],
    streamingMessage: null as Message | null,
    agentPlanTodos: null,
    sessionId: 'session-a',
    isLoading: false,
    systemStatus: null as string | null,
  },
}));

vi.mock('@/context/TabContext', () => ({
  useTabStateOptional: () => mocks.state,
  useTabStreamingMessage: () => mocks.state.streamingMessage,
}));

function taskMessage(): Message {
  const block: ContentBlock = {
    type: 'tool_use',
    tool: {
      id: 'Task-m1',
      name: 'Task',
      input: {},
      streamIndex: 0,
      parsedInput: {
        subagent_type: 'Explore',
        description: '拆解对标视频',
        run_in_background: false,
      },
      isLoading: true,
      taskStartTime: Date.now() - 5_000,
      taskStats: { toolCount: 3, inputTokens: 1200, outputTokens: 300 },
      subagentCalls: [
        { id: 'child-1', name: 'Read', input: { file_path: 'src/renderer/App.tsx' }, isLoading: true },
      ],
    } as ToolUseSimple,
  };
  return { id: 'm1', role: 'assistant', content: [block], timestamp: new Date(0) };
}

beforeEach(async () => {
  mocks.state.historyMessages = [];
  mocks.state.streamingMessage = null;
  mocks.state.isLoading = false;
  mocks.state.systemStatus = null;
  vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
    cb(0);
    return 1;
  });
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
  await i18n.changeLanguage('zh-CN');
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe('Agent Dock', () => {
  it('shows main agent + named subagent chip and opens a read-only activity detail', () => {
    mocks.state.historyMessages = [taskMessage()];
    mocks.state.isLoading = true;

    render(<AgentStatusPanel containerRef={{ current: null }} onJumpToTool={vi.fn()} />);

    expect(screen.getByText('主 Agent')).toBeTruthy();
    expect(screen.getByText('工作中')).toBeTruthy();

    const identity = deriveAgentIdentity('Task-m1', 'Explore');
    // 同一 id 的名称稳定（重渲染不换名）。
    expect(deriveAgentIdentity('Task-m1', 'Explore').name).toBe(identity.name);

    act(() => {
      fireEvent.click(screen.getByRole('button', { name: `${identity.name} Explore` }));
    });

    expect(screen.getByText('只读')).toBeTruthy();
    expect(screen.getByText('正在做什么')).toBeTruthy();
    expect(screen.getAllByText('Read').length).toBeGreaterThan(0);
    expect(screen.getAllByText('src/renderer/App.tsx').length).toBeGreaterThan(0);
    expect(screen.getByText('1.5k')).toBeTruthy();
    // 子 Agent 不可对话：详情里没有任何输入控件。
    expect(document.querySelector('textarea, input')).toBeNull();
  });

  it('shows only the main agent when no subagent is running', () => {
    mocks.state.isLoading = true;

    render(<AgentStatusPanel containerRef={{ current: null }} onJumpToTool={vi.fn()} />);

    expect(screen.getByText('主 Agent')).toBeTruthy();
    expect(screen.queryByText('只读')).toBeNull();
  });
});

describe('selectAgentStatusStreamingMessage', () => {
  it('collapses plain-text streaming deltas to a stable null so memoized panel skips ticks', () => {
    const delta: Message = { id: 'm-stream', role: 'assistant', content: 'hello', timestamp: new Date(0) };
    expect(selectAgentStatusStreamingMessage(delta)).toBeNull();
    expect(selectAgentStatusStreamingMessage(null)).toBeNull();
  });

  it('keeps task-notification messages and tool_use blocks', () => {
    const notification: Message = {
      id: 'task-notification-bg1',
      role: 'user',
      content: 'done',
      timestamp: new Date(0),
    };
    expect(selectAgentStatusStreamingMessage(notification)).toBe(notification);

    const withTool = taskMessage();
    expect(selectAgentStatusStreamingMessage(withTool)).toBe(withTool);

    const textOnly: Message = {
      id: 'm-stream-2',
      role: 'assistant',
      content: [{ type: 'text', text: 'streaming' }],
      timestamp: new Date(0),
    };
    expect(selectAgentStatusStreamingMessage(textOnly)).toBeNull();
  });
});
