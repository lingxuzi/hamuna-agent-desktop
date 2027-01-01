import { afterEach, describe, expect, it } from 'vitest';
import { act, renderHook, waitFor } from '@testing-library/react';

import type { ContentBlock, Message, ToolUseSimple } from '@/types/chat';
import {
  BACKGROUND_TASK_STATUS_EVENT,
  clearAllBackgroundTaskStatuses,
  getBackgroundTaskStatus,
  hydrateBackgroundTaskStatusesFromHistory,
  isBackgroundTaskRegistered,
  registerBackgroundTask,
} from '@/utils/backgroundTaskStatus';

import { useAgentStatusState } from './useAgentStatusState';

afterEach(() => {
  clearAllBackgroundTaskStatuses();
});

function toolMsg(id: string, tool: Partial<ToolUseSimple> & { name: string }): Message {
  const block: ContentBlock = {
    type: 'tool_use',
    tool: { id: tool.name + '-' + id, input: {}, streamIndex: 0, ...tool } as ToolUseSimple,
  };
  return { id, role: 'assistant', content: [block], timestamp: new Date(0) };
}

describe('useAgentStatusState — TodoWrite ↔ Task selection', () => {
  it('derives todos from Task tools when present', () => {
    const messages: Message[] = [
      toolMsg('m1', { name: 'TaskCreate', parsedInput: { subject: 'A', description: '' }, result: JSON.stringify({ task: { id: 't1', subject: 'A' } }) }),
      toolMsg('m2', { name: 'TaskUpdate', parsedInput: { taskId: 't1', status: 'completed' } }),
    ];
    const { result } = renderHook(() => useAgentStatusState(messages));
    expect(result.current.todos.map(t => ({ content: t.content, status: t.status }))).toEqual([
      { content: 'A', status: 'completed' },
    ]);
    expect(result.current.summary.todoCompleted).toBe(1);
  });

  it('keeps a legacy TodoWrite list when a Task call yields no tasks (resume across upgrade)', () => {
    // Old turn wrote a TodoWrite list; a new turn emits a lone TaskGet (read-only).
    const messages: Message[] = [
      toolMsg('m1', {
        name: 'TodoWrite',
        parsedInput: { todos: [{ content: '旧任务', status: 'in_progress', activeForm: '做旧任务' }] },
      }),
      toolMsg('m2', { name: 'TaskGet', parsedInput: { taskId: 't1' } }),
    ];
    const { result } = renderHook(() => useAgentStatusState(messages));
    // The TodoWrite list must NOT be blanked out by the empty Task accumulation.
    expect(result.current.todos.map(t => t.content)).toEqual(['旧任务']);
  });

  it('prefers a runtime-native plan snapshot when provided', () => {
    const messages: Message[] = [
      toolMsg('m1', {
        name: 'TodoWrite',
        parsedInput: { todos: [{ content: 'stale', status: 'in_progress', activeForm: 'stale' }] },
      }),
    ];

    const { result } = renderHook(() => useAgentStatusState(messages, null, [
      { key: 'codex-plan-0', content: 'Read Codex schema', activeForm: 'Read Codex schema', status: 'completed' },
      { key: 'codex-plan-1', content: 'Wire status panel', activeForm: 'Wire status panel', status: 'in_progress' },
    ]));

    expect(result.current.todos.map(t => ({ key: t.key, content: t.content, status: t.status }))).toEqual([
      { key: 'codex-plan-0', content: 'Read Codex schema', status: 'completed' },
      { key: 'codex-plan-1', content: 'Wire status panel', status: 'in_progress' },
    ]);
    expect(result.current.summary.todoCompleted).toBe(1);
    expect(result.current.summary.todoInProgress).toBe(1);
  });

  it('treats an empty runtime-native plan snapshot as an explicit clear', () => {
    const messages: Message[] = [
      toolMsg('m1', {
        name: 'TodoWrite',
        parsedInput: { todos: [{ content: 'stale', status: 'in_progress', activeForm: 'stale' }] },
      }),
    ];

    const { result } = renderHook(() => useAgentStatusState(messages, null, []));

    expect(result.current.todos).toEqual([]);
    expect(result.current.summary.todoTotal).toBe(0);
    expect(result.current.summary.todoInProgress).toBe(0);
  });
});

describe('useAgentStatusState — Codex CollabAgent activity', () => {
  it('keeps a completed spawnAgent card visible while nested calls are still running', () => {
    const messages: Message[] = [
      toolMsg('m1', {
        name: 'CollabAgent',
        parsedInput: { tool: 'spawnAgent', prompt: 'review analytics', model: 'gpt-5.5' } as unknown as ToolUseSimple['parsedInput'],
        result: 'Tool: spawnAgent\nStatus: completed',
        isLoading: false,
        taskStartTime: 123,
        taskStats: { toolCount: 84, inputTokens: 0, outputTokens: 0 },
        subagentCalls: [
          { id: 'child-1', name: 'Bash', input: { command: 'rg analytics' }, result: '...', isLoading: false },
          { id: 'child-2', name: 'Thinking', input: {}, result: 'still checking', isLoading: true },
        ],
      }),
    ];

    const { result } = renderHook(() => useAgentStatusState(messages));
    expect(result.current.summary.subagentRunning).toBe(1);
    expect(result.current.subagents[0]).toMatchObject({
      id: 'CollabAgent-m1',
      agentType: 'Codex · gpt-5.5',
      description: 'review analytics',
      mode: 'sync',
      startedAt: 123,
      toolCount: 84,
    });
  });
});

describe('useAgentStatusState — builtin background subagents', () => {
  it('hydrates persisted task notifications into the shared background status store', async () => {
    const messages: Message[] = [
      {
        id: 'task-notification-bg-task-1',
        role: 'user',
        content: '<task-notification>{"taskId":"bg-task-1","toolUseId":"Task-m1","status":"completed","description":"Audit repo"}</task-notification>',
        timestamp: new Date(0),
      },
      toolMsg('m1', {
        name: 'Task',
        parsedInput: {
          description: 'Audit repo',
          prompt: 'Audit the repo',
        },
        isLoading: false,
      }),
    ];

    renderHook(() => useAgentStatusState(messages));

    await waitFor(() => {
      expect(getBackgroundTaskStatus('Task-m1')).toBe('completed');
    });
  });

  it('treats omitted run_in_background as background for SDK Task tools', () => {
    registerBackgroundTask('bg-task-1', 'Task-m1');

    const messages: Message[] = [
      toolMsg('m1', {
        name: 'Task',
        parsedInput: {
          description: 'Audit background tasks',
          prompt: 'Audit the background task lifecycle',
          subagent_type: 'Explore',
        },
        isLoading: false,
      }),
    ];

    const { result } = renderHook(() => useAgentStatusState(messages));

    expect(result.current.summary.subagentRunning).toBe(1);
    expect(result.current.subagents[0]).toMatchObject({
      id: 'Task-m1',
      agentType: 'Explore',
      description: 'Audit background tasks',
      mode: 'background',
    });
  });

  it('keeps a started background task visible even when no Task tool block is present in messages', () => {
    registerBackgroundTask('bg-task-1', 'Task-m1', {
      description: 'Audit background tasks',
      taskType: 'local_agent',
    });

    const { result } = renderHook(() => useAgentStatusState([]));

    expect(result.current.summary.subagentRunning).toBe(1);
    expect(result.current.subagents[0]).toMatchObject({
      id: 'Task-m1',
      agentType: 'local_agent',
      description: 'Audit background tasks',
      mode: 'background',
    });
  });

  it('reacts to a live task-started event when the panel is already mounted', async () => {
    const { result } = renderHook(() => useAgentStatusState([], null, null, 'session-a'));

    expect(result.current.summary.subagentRunning).toBe(0);

    act(() => {
      registerBackgroundTask('bg-task-1', 'Task-m1', {
        description: 'Audit background tasks',
        taskType: 'local_agent',
      }, 'session-a');
    });

    await waitFor(() => {
      expect(result.current.summary.subagentRunning).toBe(1);
    });
    expect(result.current.subagents[0]).toMatchObject({
      id: 'Task-m1',
      agentType: 'local_agent',
      description: 'Audit background tasks',
      mode: 'background',
    });
  });

  it('does not show live background tasks from another session', async () => {
    const { result: sessionA } = renderHook(() => useAgentStatusState([], null, null, 'session-a'));
    const { result: sessionB } = renderHook(() => useAgentStatusState([], null, null, 'session-b'));

    act(() => {
      registerBackgroundTask('bg-task-1', 'Task-m1', {
        description: 'Audit session A',
        taskType: 'local_agent',
      }, 'session-a');
    });

    await waitFor(() => {
      expect(sessionA.current.summary.subagentRunning).toBe(1);
    });
    expect(sessionB.current.summary.subagentRunning).toBe(0);
  });

  it('clears only the requested session scope', () => {
    registerBackgroundTask('bg-task-1', 'Task-m1', {
      description: 'Audit session A',
      taskType: 'local_agent',
    }, 'session-a');
    registerBackgroundTask('bg-task-2', 'Task-m2', {
      description: 'Audit session B',
      taskType: 'local_agent',
    }, 'session-b');

    clearAllBackgroundTaskStatuses('session-a');

    expect(getBackgroundTaskStatus('Task-m1', 'session-a')).toBeUndefined();
    expect(isBackgroundTaskRegistered('Task-m1', 'session-a')).toBe(false);
    expect(isBackgroundTaskRegistered('Task-m2', 'session-b')).toBe(true);

    const { result } = renderHook(() => useAgentStatusState([], null, null, 'session-b'));
    expect(result.current.summary.subagentRunning).toBe(1);
    expect(result.current.subagents[0]).toMatchObject({
      id: 'Task-m2',
      description: 'Audit session B',
    });
  });

  it('does not hydrate terminal task notifications that cannot be mapped to a toolUseId', () => {
    hydrateBackgroundTaskStatusesFromHistory([
      {
        id: 'task-notification-bg-task-1',
        role: 'user',
        content: '<task-notification>{"taskId":"bg-task-1","status":"stopped","description":"Old task"}</task-notification>',
        timestamp: new Date(0),
      },
    ]);

    expect(getBackgroundTaskStatus('bg-task-1')).toBeUndefined();
  });

  it('hydrates persisted terminal task notifications only into the requested session scope', () => {
    const messages: Message[] = [
      {
        id: 'task-notification-bg-task-1',
        role: 'user',
        content: '<task-notification>{"taskId":"bg-task-1","toolUseId":"Task-m1","status":"completed","description":"Audit repo"}</task-notification>',
        timestamp: new Date(0),
      },
    ];

    hydrateBackgroundTaskStatusesFromHistory(messages, 'session-a');

    expect(getBackgroundTaskStatus('Task-m1', 'session-a')).toBe('completed');
    expect(getBackgroundTaskStatus('Task-m1', 'session-b')).toBeUndefined();
  });

  it('does not treat explicit run_in_background false as background', () => {
    registerBackgroundTask('bg-task-1', 'Task-m1');

    const messages: Message[] = [
      toolMsg('m1', {
        name: 'Task',
        parsedInput: {
          description: 'Foreground audit',
          prompt: 'Run synchronously',
          run_in_background: false,
        },
        isLoading: false,
      }),
    ];

    const { result } = renderHook(() => useAgentStatusState(messages));

    expect(result.current.summary.subagentRunning).toBe(0);
  });

  it('keeps explicit foreground SDK Task tools in the sync subagent list while running', () => {
    const messages: Message[] = [
      toolMsg('m1', {
        name: 'Task',
        parsedInput: {
          description: 'Foreground audit',
          prompt: 'Run synchronously',
          run_in_background: false,
          subagent_type: 'Explore',
        },
        isLoading: true,
        result: undefined,
      }),
    ];

    const { result } = renderHook(() => useAgentStatusState(messages));

    expect(result.current.summary.subagentRunning).toBe(1);
    expect(result.current.subagents[0]).toMatchObject({
      id: 'Task-m1',
      agentType: 'Explore',
      description: 'Foreground audit',
      mode: 'sync',
    });
  });
});

describe('useAgentStatusState — background task hydration', () => {
  it('hydrates each persisted notification once across streaming message ticks', () => {
    const history: Message[] = [
      toolMsg('m1', { name: 'Task', parsedInput: {} }),
      {
        id: 'task-notification-t1',
        role: 'user',
        content: '<task-notification>{"taskId":"t1","status":"completed","toolUseId":"task-m1"}</task-notification>',
        timestamp: new Date(0),
      },
    ];
    const streaming = (text: string): Message => ({
      id: 'stream-1',
      role: 'assistant',
      content: text,
      timestamp: new Date(0),
    });
    let dispatches = 0;
    const listener = () => { dispatches++; };
    window.addEventListener(BACKGROUND_TASK_STATUS_EVENT, listener);
    try {
      const { rerender } = renderHook(
        ({ historyMessages, streamingMessage }: { historyMessages: Message[]; streamingMessage: Message | null }) =>
          useAgentStatusState(historyMessages, streamingMessage),
        { initialProps: { historyMessages: [...history], streamingMessage: null as Message | null } },
      );
      expect(getBackgroundTaskStatus('task-m1')).toBe('completed');
      const afterMount = dispatches;
      expect(afterMount).toBeGreaterThan(0);

      // Streaming ticks only replace streamingMessage; the history messages stay
      // identical. Replaying hydration on every tick would fire the status event
      // each frame and bump bgEpoch.
      rerender({ historyMessages: history, streamingMessage: streaming('hello') });
      rerender({ historyMessages: history, streamingMessage: streaming('hello world') });
      expect(dispatches).toBe(afterMount);

      // A newly arrived notification message still hydrates once.
      const late: Message = {
        id: 'task-notification-t2',
        role: 'user',
        content: '<task-notification>{"taskId":"t2","status":"completed","toolUseId":"task-m2"}</task-notification>',
        timestamp: new Date(0),
      };
      rerender({ historyMessages: [...history, late], streamingMessage: null });
      expect(getBackgroundTaskStatus('task-m2')).toBe('completed');
      expect(dispatches).toBe(afterMount + 1);
    } finally {
      window.removeEventListener(BACKGROUND_TASK_STATUS_EVENT, listener);
    }
  });

  it('does not rescan history messages on streaming ticks', () => {
    let resultReads = 0;
    const historyTool = { id: 'TodoWrite-m1', name: 'TodoWrite', input: {}, streamIndex: 0, isLoading: false } as ToolUseSimple;
    const historyMsg: Message = {
      id: 'm1',
      role: 'assistant',
      content: [{ type: 'tool_use', tool: { ...historyTool, get result() { resultReads++; return undefined; } } as ToolUseSimple }],
      timestamp: new Date(0),
    };
    const history: Message[] = [historyMsg];
    const { rerender, result } = renderHook(
      ({ streamingMessage }: { streamingMessage: Message | null }) => useAgentStatusState(history, streamingMessage),
      { initialProps: { streamingMessage: null as Message | null } },
    );
    expect(result.current.todos).toEqual([]);
    const readsAfterMount = resultReads;
    expect(readsAfterMount).toBeGreaterThan(0);

    rerender({ streamingMessage: { id: 'stream-1', role: 'assistant', content: 'hello', timestamp: new Date(0) } });
    rerender({ streamingMessage: { id: 'stream-1', role: 'assistant', content: 'hello world', timestamp: new Date(0) } });
    expect(resultReads).toBe(readsAfterMount);

    // A streaming TodoWrite still overrides the history snapshot.
    const streamingTodo: Message = {
      id: 'stream-1',
      role: 'assistant',
      content: [{
        type: 'tool_use',
        tool: {
          id: 'TodoWrite-m2',
          name: 'TodoWrite',
          input: {},
          streamIndex: 0,
          isLoading: false,
          result: JSON.stringify({ newTodos: [{ content: 'streamed', status: 'in_progress', activeForm: 'streamed' }] }),
        } as ToolUseSimple,
      }],
      timestamp: new Date(0),
    };
    rerender({ streamingMessage: streamingTodo });
    expect(result.current.todos.map(t => t.content)).toEqual(['streamed']);
  });
});
