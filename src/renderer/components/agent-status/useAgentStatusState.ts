// PRD 0.2.17 — Agent Status Panel
//
// 派生 hook：从 messages + 后台任务状态模块（backgroundTaskStatus）+
// runtime-native plan snapshot 派生统一的 AgentStatusState。
//
// 后续接入外部 Runtime 时新增 mapper（如 mapCodexEvents → AgentStatusState），
// 消费侧组件不变（PRD §5.2）。

import { useEffect, useMemo, useState } from 'react';

import { BoundedMap } from '../../../shared/boundedMap';

import type { AgentInput, AgentStatusTodoSnapshot, Message, ToolUseSimple } from '@/types/chat';
import {
  isBackgroundSubagentTool,
  isSubagentContainerRunning,
  isSubagentContainerTool,
} from '@/components/tools/subagentActivity';
import { getEffectiveTodoWriteTodos } from '@/utils/todoWriteState';
import { accumulateTaskTodos, isTaskTodoTool, type TaskToolCall } from '@/utils/taskTodoState';
import {
  BACKGROUND_TASK_STATUS_EVENT,
  collectCompletedBackgroundToolIdsFromHistory,
  getActiveBackgroundTasks,
  getBackgroundTaskStatus,
  hydrateBackgroundTaskStatusesFromHistory,
  isBackgroundTaskRegistered,
  isTerminalStatus,
} from '@/utils/backgroundTaskStatus';

import { summarizeToolInput } from './agentActivity';
import type { AgentStatusState, SubagentCallStep, SubagentStatus, TodoItem } from './types';

/**
 * 从 messages 派生当前面板状态。
 *
 * @param historyMessages — 已定稿的历史消息（流式期间引用稳定）
 * @param streamingMessage — 正在流式生成的单条消息（无流式时为 null）
 *
 * 派生规则：
 * - todos：反向扫描，取最近一个 TodoWrite 工具的 result.newTodos（优先）或
 *   parsedInput.todos（fallback），忽略仍在 streaming、parsedInput 尚未成形的 TodoWrite
 *   （这样新 TodoWrite 在 streaming 期间显示旧状态，stop 后切换为新状态）。
 * - subagents（sync）：所有 isLoading 且未拿到 result 的 Task tool_use 块。
 * - subagents（background）：所有 SDK 默认后台的 Task/Agent tool_use 块
 *   （run_in_background 省略或 true；显式 false 才同步），
 *   其 backgroundTaskStatus 状态未到 terminal 的视为仍在运行。
 */
interface StatusScan {
  todos: TodoItem[];
  taskCalls: TaskToolCall[];
  subagents: SubagentStatus[];
  seenSubagentToolIds: Set<string>;
  completedBgFromHistory: Set<string>;
}

/** 单次正序遍历：collect 所有候选 + 同步活跃 subagents + 后台 subagent 候选。 */
function scanMessagesInto(scan: StatusScan, messages: readonly Message[], sessionId: string | null): void {
  for (let i = 0; i < messages.length; i++) {
    const msg = messages[i];
    if (typeof msg.content === 'string') continue;

    for (let j = 0; j < msg.content.length; j++) {
      const block = msg.content[j];
      if (block.type !== 'tool_use' || !block.tool) continue;
      const tool = block.tool;

      if (tool.name === 'TodoWrite') {
        // result 优先，input 作为 streaming-period fallback。
        const source = getEffectiveTodoWriteTodos(tool);
        if (source && Array.isArray(source)) {
          scan.todos = source.map((t, idx) => ({
            content: t.content,
            status: t.status,
            activeForm: t.activeForm,
            key: `${tool.id}-${idx}`,
          }));
        }
        continue;
      }

      if (isTaskTodoTool(tool.name)) {
        scan.taskCalls.push({ name: tool.name, parsedInput: tool.parsedInput, result: tool.result });
        continue;
      }

      if (isSubagentContainerTool(tool.name)) {
        const input = tool.parsedInput as AgentInput | undefined;
        scan.seenSubagentToolIds.add(tool.id);
        const isBackground = isBackgroundSubagentTool(tool);

        if (isBackground) {
          // 后台任务过滤条件，三道防线（任一命中 → 视为已完成 → 跳过）：
          //   1. 历史里有对应 task-notification 消息（最可靠，扛 Cmd+R / LRU 驱逐）
          //   2. backgroundTaskStatus 模块里 status 是 terminal（运行期间正常完成路径）
          //   3. 模块里根本没注册过（要么没启动要么已被 LRU 驱逐 → 不应复活僵尸）
          if (scan.completedBgFromHistory.has(tool.id)) continue;
          if (!isBackgroundTaskRegistered(tool.id, sessionId)) continue;
          const status = getBackgroundTaskStatus(tool.id, sessionId);
          if (isTerminalStatus(status)) continue;
          scan.subagents.push(buildSubagentStatus(tool, input, 'background', sessionId));
        } else {
          // 同步任务：父工具还在跑，或 Codex spawn 已完成但 nested trace 仍在跑。
          const isActive = isSubagentContainerRunning(tool);
          if (!isActive) continue;
          scan.subagents.push(buildSubagentStatus(tool, input, 'sync', sessionId));
        }
      }
    }
  }
}

/**
 * Project a streaming message down to the only shapes useAgentStatusState
 * actually consumes: tool_use content blocks and task-notification messages.
 * Plain-text deltas (the common ~30 fps reveal case) collapse to a stable null
 * so memoized consumers don't re-render or re-scan per tick.
 */
export function selectAgentStatusStreamingMessage(message: Message | null): Message | null {
  if (!message) return null;
  if (typeof message.content === 'string') {
    return message.id.startsWith('task-notification-') ? message : null;
  }
  return message.content.some(block => block.type === 'tool_use') ? message : null;
}

export function useAgentStatusState(
  historyMessages: Message[],
  streamingMessage: Message | null = null,
  runtimePlanTodos: readonly AgentStatusTodoSnapshot[] | null = null,
  sessionId: string | null = null,
): AgentStatusState {
  // 订阅后台任务状态变化，触发 useMemo 重算。
  const [bgEpoch, setBgEpoch] = useState(0);
  useEffect(() => {
    const handler = (event: Event) => {
      const eventSessionId = (event as CustomEvent<{ sessionId?: string | null }>).detail?.sessionId ?? null;
      if ((eventSessionId ?? null) !== (sessionId ?? null)) return;
      setBgEpoch(v => v + 1);
    };
    window.addEventListener(BACKGROUND_TASK_STATUS_EVENT, handler);
    return () => window.removeEventListener(BACKGROUND_TASK_STATUS_EVENT, handler);
  }, [sessionId]);

  useEffect(() => {
    hydrateBackgroundTaskStatusesFromHistory(historyMessages, sessionId);
  }, [historyMessages, sessionId]);

  // 历史消息在流式期间引用稳定（streaming tick 只替换 streamingMessage）。
  // 把历史推导单独 memo，streaming tick 就只需扫描单条流式消息而不是整个
  // 会话历史——长会话下这是每 ~33ms 一次的 O(N) 遍历。bgEpoch 只在后台任务
  // 状态事件时变化（低频），把它放进 deps 保证 running 过滤结果不过期。
  const historyScan = useMemo<StatusScan>(() => {
    void bgEpoch;
    const scan: StatusScan = {
      todos: [],
      taskCalls: [],
      subagents: [],
      seenSubagentToolIds: new Set<string>(),
      // B1 兜底：历史里所有 task-notification 消息里的 toolUseId 都视为已完成。
      completedBgFromHistory: collectCompletedBackgroundToolIdsFromHistory(historyMessages),
    };
    scanMessagesInto(scan, historyMessages, sessionId);
    return scan;
    // bgEpoch 在 deps 里仅为触发重算；其引用本身在闭包外不使用。
  }, [historyMessages, sessionId, bgEpoch]);

  return useMemo<AgentStatusState>(() => {
    let todos = historyScan.todos;
    let taskCalls = historyScan.taskCalls;
    let completedBgFromHistory = historyScan.completedBgFromHistory;
    const seenSubagentToolIds = new Set(historyScan.seenSubagentToolIds);
    const subagents = historyScan.subagents.slice();

    if (streamingMessage) {
      const streamingCompleted = collectCompletedBackgroundToolIdsFromHistory([streamingMessage]);
      if (streamingCompleted.size > 0) {
        completedBgFromHistory = new Set([...completedBgFromHistory, ...streamingCompleted]);
      }
      const suffix: StatusScan = {
        todos: [],
        taskCalls: [],
        subagents: [],
        seenSubagentToolIds,
        completedBgFromHistory,
      };
      scanMessagesInto(suffix, [streamingMessage], sessionId);
      if (suffix.todos.length > 0) todos = suffix.todos;
      if (suffix.taskCalls.length > 0) taskCalls = [...taskCalls, ...suffix.taskCalls];
      if (suffix.subagents.length > 0) subagents.push(...suffix.subagents);
    }

    for (const task of getActiveBackgroundTasks(sessionId)) {
      if (seenSubagentToolIds.has(task.toolUseId)) continue;
      if (completedBgFromHistory.has(task.toolUseId)) continue;
      if (isTerminalStatus(task.status)) continue;
      subagents.push({
        id: task.toolUseId,
        agentType: task.taskType ?? 'general-purpose',
        description: task.description ?? '',
        mode: 'background',
        startedAt: task.startedAt,
        inputTokens: 0,
        outputTokens: 0,
        toolCount: 0,
        calls: [],
      });
    }

    // SDK 0.3.142+ Task tools take precedence over the legacy TodoWrite snapshot.
    // A session resumed across the upgrade can contain BOTH (old TodoWrite turns +
    // new Task turns), so only override when the accumulator actually yields tasks
    // — a lone TaskGet or a still-streaming TaskCreate must not blank out a prior
    // TodoWrite list.
    if (taskCalls.length > 0) {
      const taskTodos = accumulateTaskTodos(taskCalls);
      if (taskTodos.length > 0) {
        todos = taskTodos.map(t => ({
          content: t.content,
          status: t.status,
          activeForm: t.activeForm,
          key: t.id,
        }));
      }
    }

    if (runtimePlanTodos !== null) {
      todos = runtimePlanTodos.map((t, idx) => ({
        content: t.content,
        status: t.status,
        activeForm: t.activeForm,
        key: t.key || `runtime-plan-${idx}`,
      }));
    }

    // 排序：同步在前（按 startedAt 升序），后台在后（按 startedAt 升序）。
    subagents.sort((a, b) => {
      if (a.mode !== b.mode) return a.mode === 'sync' ? -1 : 1;
      return a.startedAt - b.startedAt;
    });

    let completed = 0;
    let inProgress = 0;
    for (const t of todos) {
      if (t.status === 'completed') completed++;
      else if (t.status === 'in_progress') inProgress++;
    }
    // 取「最早开始」（startedAt 最小）= 跑得最久的那一个的 startedAt。
    // 注意不要在派生值里调 Date.now()——见 types.ts AgentStatusSummary 注释。
    const longestStartedAt = subagents.length === 0
      ? null
      : subagents.reduce((earliest, s) => (s.startedAt < earliest ? s.startedAt : earliest), subagents[0].startedAt);

    return {
      todos,
      subagents,
      summary: {
        todoCompleted: completed,
        todoInProgress: inProgress,
        todoTotal: todos.length,
        subagentRunning: subagents.length,
        longestSubagentStartedAt: longestStartedAt,
      },
    };
  }, [historyScan, streamingMessage, runtimePlanTodos, sessionId]);
}

// 稳定 fallback startedAt：tool.taskStartTime 缺失时，记录首次见到此 toolId 的时间。
// 之前直接用 `?? Date.now()` 每次 useMemo 重算都会刷新成"现在"，elapsed 始终 0（Codex W4）。
// Bounded FIFO cache keyed by session + tool id so switching/creating many
// sessions over a long app lifetime does not grow this module-level map forever.
const firstSeenAtByToolId = new BoundedMap<string, number>(4096);

function buildSubagentStatus(
  tool: Pick<ToolUseSimple, 'id' | 'name' | 'parsedInput' | 'taskStartTime' | 'taskStats' | 'subagentCalls'>,
  input: AgentInput | undefined,
  mode: 'sync' | 'background',
  sessionId: string | null,
): SubagentStatus {
  let startedAt = tool.taskStartTime;
  if (startedAt === undefined) {
    const cacheKey = `${sessionId ?? '__default__'}\u0000${tool.id}`;
    const cached = firstSeenAtByToolId.get(cacheKey);
    if (cached !== undefined) {
      startedAt = cached;
    } else {
      startedAt = Date.now();
      firstSeenAtByToolId.set(cacheKey, startedAt);
    }
  }
  const fallback = buildSubagentStatusFallback(tool);
  return {
    id: tool.id,
    agentType: input?.subagent_type ?? fallback.agentType,
    description: input?.description ?? fallback.description,
    mode,
    startedAt,
    inputTokens: tool.taskStats?.inputTokens ?? 0,
    outputTokens: tool.taskStats?.outputTokens ?? 0,
    toolCount: tool.taskStats?.toolCount ?? tool.subagentCalls?.length ?? 0,
    calls: mapSubagentCalls(tool.subagentCalls),
  };
}

function mapSubagentCalls(calls: ToolUseSimple['subagentCalls']): SubagentCallStep[] {
  if (!calls?.length) return [];
  return calls.map((call) => ({
    id: call.id,
    name: call.name,
    detail: summarizeToolInput(call.parsedInput ?? call.input),
    isLoading: call.isLoading === true,
    isError: call.isError === true,
  }));
}

function getStringProp(input: unknown, key: string): string | undefined {
  if (!input || typeof input !== 'object') return undefined;
  const value = (input as Record<string, unknown>)[key];
  return typeof value === 'string' ? value : undefined;
}

function buildSubagentStatusFallback(
  tool: Pick<ToolUseSimple, 'name' | 'parsedInput'>,
): { agentType: string; description: string } {
  if (tool.name !== 'CollabAgent') {
    return { agentType: 'general-purpose', description: '' };
  }
  const action = getStringProp(tool.parsedInput, 'tool');
  const model = getStringProp(tool.parsedInput, 'model');
  const prompt = getStringProp(tool.parsedInput, 'prompt') ?? getStringProp(tool.parsedInput, 'description') ?? '';
  return {
    agentType: model ? `Codex · ${model}` : 'Codex',
    description: action === 'spawnAgent' ? prompt : action ?? '',
  };
}
