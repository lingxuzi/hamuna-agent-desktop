// PRD 0.2.17 — Agent Status Panel → Agent Dock
//
// 顶部/底部常驻 Agent bar：主 Agent 状态 + 子 Agent 头像昵称标签。点击子 Agent
// 展开只读活动详情（当前工具 + 最近步骤 + 指标），子 Agent 不可对话。
// 保留原有可见性生命周期：首次淡入、内容归零延迟 1.5s 淡出（含 500ms linger）。

import { ChevronDown, ChevronUp, ListTodo, Sparkles } from 'lucide-react';
import { memo, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useTabStateOptional, useTabStreamingMessage } from '@/context/TabContext';
import type { Message } from '@/types/chat';

import { SubagentChips, SubagentDetail } from './SubagentSection';
import TodoSection from './TodoSection';
import { selectAgentStatusStreamingMessage, useAgentStatusState } from './useAgentStatusState';

// 全部 completed 时先驻留 500ms 让用户看到「全完成」瞬间，再开始 fade。
// 总从「内容归零」到「DOM 卸载」≈ 500 (linger) + 200 (opacity transition) + 800 (extra delay before unmount)。
const FADE_LINGER_MS = 500;
const FADE_OUT_DELAY_MS = 1500;

interface AgentStatusPanelProps {
  /** Chat 内容区的 ref，限定 querySelector 作用域（防多 Tab 同 Session DOM 冲突） */
  containerRef: React.RefObject<HTMLElement | null>;
  /** Chat 提供：ChatScrollController message jump + 二阶段 highlight。 */
  onJumpToTool: (toolId: string) => void;
}

/** Stable empty fallback if ever rendered outside a TabProvider. */
const EMPTY_MESSAGES: Message[] = [];

interface AgentStatusPanelInnerProps extends AgentStatusPanelProps {
  streamingMessage: Message | null;
}

const AgentStatusPanelInner = memo(function AgentStatusPanelInner({
  containerRef: _containerRef,
  onJumpToTool,
  streamingMessage,
}: AgentStatusPanelInnerProps) {
  const { t } = useTranslation('app');
  const tab = useTabStateOptional();
  const historyMessages = tab?.historyMessages ?? EMPTY_MESSAGES;
  const isLoading = tab?.isLoading ?? false;
  const systemStatus = tab?.systemStatus ?? null;
  const state = useAgentStatusState(historyMessages, streamingMessage, tab?.agentPlanTodos ?? null, tab?.sessionId ?? null);

  const todosActive = state.todos.length > 0 && state.todos.some(item => item.status !== 'completed');
  // 常驻：已有会话就显示（空闲时只有主 Agent「待命」，即空状态）；新对话尚未
  // 创建 session 且没有活动时不显示，避免空白页多一条无关 bar。
  const hasContent = tab?.sessionId != null || todosActive || state.subagents.length > 0 || isLoading;

  const [mounted, setMounted] = useState(false);
  const [opaque, setOpaque] = useState(false);
  const fadeTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const raf2Ref = useRef<number | undefined>(undefined);
  const lingerTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    if (hasContent) {
      if (fadeTimerRef.current) {
        clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = undefined;
      }
      if (lingerTimerRef.current) {
        clearTimeout(lingerTimerRef.current);
        lingerTimerRef.current = undefined;
      }
      const raf1 = requestAnimationFrame(() => {
        setMounted(true);
        raf2Ref.current = requestAnimationFrame(() => {
          setOpaque(true);
          raf2Ref.current = undefined;
        });
      });
      return () => {
        cancelAnimationFrame(raf1);
        if (raf2Ref.current !== undefined) {
          cancelAnimationFrame(raf2Ref.current);
          raf2Ref.current = undefined;
        }
      };
    }
    if (!mounted) return;
    lingerTimerRef.current = setTimeout(() => {
      lingerTimerRef.current = undefined;
      setOpaque(false);
      fadeTimerRef.current = setTimeout(() => {
        setMounted(false);
        fadeTimerRef.current = undefined;
      }, FADE_OUT_DELAY_MS);
    }, FADE_LINGER_MS);
    return () => {
      if (lingerTimerRef.current) {
        clearTimeout(lingerTimerRef.current);
        lingerTimerRef.current = undefined;
      }
      if (fadeTimerRef.current) {
        clearTimeout(fadeTimerRef.current);
        fadeTimerRef.current = undefined;
      }
    };
  }, [hasContent, mounted]);

  const [todosExpanded, setTodosExpanded] = useState(false);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const toggleTodos = useCallback(() => setTodosExpanded(v => !v), []);
  const onSelectSubagent = useCallback((id: string) => {
    setSelectedId(current => (current === id ? null : id));
  }, []);
  const onCloseDetail = useCallback(() => setSelectedId(null), []);

  if (!mounted) return null;

  const selected = selectedId ? state.subagents.find(s => s.id === selectedId) ?? null : null;
  const mainStatus = systemStatus === 'compacting'
    ? t('agentStatus.compacting')
    : isLoading
      ? t('agentStatus.working')
      : t('agentStatus.idle');

  return (
    <div
      aria-hidden={!hasContent}
      className={`flex w-[420px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-2xl border border-[var(--line)] shadow-lg transition-opacity duration-200 [&:not(:only-child)]:mr-auto ${
        opaque ? 'pointer-events-auto opacity-100 bg-[var(--paper-elevated)]/95 backdrop-blur-md' : 'pointer-events-none opacity-0 bg-[var(--paper-elevated)]'
      }`}
    >
      {selected && (
        <SubagentDetail
          subagent={selected}
          onClose={onCloseDetail}
          onJumpToTool={onJumpToTool}
        />
      )}
      {todosExpanded && <TodoSection todos={state.todos} />}

      <div className="flex items-center gap-2 px-2.5 py-2">
        <div
          className="flex shrink-0 items-center gap-1.5"
          title={`${t('agentStatus.mainAgent')} · ${mainStatus}`}
        >
          <span className="relative grid size-7 shrink-0 place-items-center rounded-full bg-[var(--accent)] text-[var(--button-primary-text)] shadow-sm">
            <Sparkles className="size-3.5" />
            {isLoading && (
              <span aria-hidden className="absolute -inset-0.5 rounded-full border-2 border-[var(--accent)] opacity-50 animate-ping" />
            )}
          </span>
          <span className="flex flex-col leading-tight">
            <span className="text-xs font-semibold text-[var(--ink)]">{t('agentStatus.mainAgent')}</span>
            <span className="flex items-center gap-1 text-xs text-[var(--ink-muted)]">
              <span
                aria-hidden
                className={`size-1.5 rounded-full ${isLoading ? 'animate-pulse bg-[var(--accent-cool)]' : 'bg-[var(--ink-subtle)]'}`}
              />
              {mainStatus}
            </span>
          </span>
        </div>

        <div className="h-5 w-px shrink-0 bg-[var(--line-subtle)]" aria-hidden />

        <SubagentChips
          subagents={state.subagents}
          selectedId={selectedId}
          onSelect={onSelectSubagent}
        />

        {state.todos.length > 0 && (
          <button
            type="button"
            onClick={toggleTodos}
            aria-expanded={todosExpanded}
            aria-label={todosExpanded ? t('agentStatus.collapseTodos') : t('agentStatus.expandTodos')}
            className="ml-auto flex shrink-0 items-center gap-1 rounded-full border border-[var(--line-subtle)] px-2 py-1 text-xs tabular-nums text-[var(--ink-muted)] transition-colors hover:bg-[var(--paper-inset)] hover:text-[var(--ink)]"
          >
            <ListTodo className="size-3.5" />
            {state.summary.todoCompleted}/{state.summary.todoTotal}
            {todosExpanded ? <ChevronDown className="size-3.5" /> : <ChevronUp className="size-3.5" />}
          </button>
        )}
      </div>
    </div>
  );
});

/**
 * Thin projection boundary: the raw streaming context changes on every reveal
 * tick (~30 fps), but useAgentStatusState only reads tool_use blocks and
 * task-notification messages. Collapsing plain-text deltas to a stable null
 * lets the heavy memoized inner panel skip those ticks entirely.
 */
export default function AgentStatusPanel(props: AgentStatusPanelProps) {
  const streamingMessage = useTabStreamingMessage();
  const statusStreamingMessage = useMemo(
    () => selectAgentStatusStreamingMessage(streamingMessage),
    [streamingMessage],
  );
  return <AgentStatusPanelInner {...props} streamingMessage={statusStreamingMessage} />;
}
