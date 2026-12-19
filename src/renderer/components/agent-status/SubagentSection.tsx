// Agent Dock — 子 Agent 概览 + 只读活动详情。
//
// 概览：横排子 Agent 小标签（头像 + 动态昵称 + 运行脉冲 + 耗时）。
// 详情：点击标签后展开只读面板，展示当前工具、最近步骤、耗时 / 工具数 / token。
// 子 Agent 不可对话 —— 详情里没有输入框，只有「在对话中查看」跳回 Task 卡片。

import { ArrowUpRight, CheckCircle, Clock, Coins, Wrench, X, XCircle } from 'lucide-react';
import { memo, useCallback } from 'react';
import { useTranslation } from 'react-i18next';

import { formatTokens } from './format';
import { deriveAgentIdentity, type AgentAvatarSpec } from './agentIdentity';
import { SubagentRunningIcon } from './icons';
import type { SubagentCallStep, SubagentStatus } from './types';
import { useElapsedSeconds } from './useElapsedSeconds';

export function AgentAvatar({
  avatar,
  size = 'sm',
  pulsing = false,
}: {
  avatar: AgentAvatarSpec;
  size?: 'sm' | 'md';
  pulsing?: boolean;
}) {
  const sizeClass = size === 'md' ? 'size-8 text-base' : 'size-6 text-sm';
  return (
    <span className={`relative grid shrink-0 place-items-center rounded-full ring-2 transition-transform duration-200 group-hover:scale-110 ${sizeClass} ${avatar.toneClass}`}>
      <span aria-hidden>{avatar.emoji}</span>
      {pulsing && (
        <span aria-hidden className="absolute -inset-0.5 rounded-full border-2 border-[var(--accent-cool)] opacity-50 animate-ping" />
      )}
    </span>
  );
}

interface SubagentChipsProps {
  subagents: SubagentStatus[];
  selectedId: string | null;
  onSelect: (id: string) => void;
}

function SubagentChip({
  subagent,
  selected,
  onSelect,
}: {
  subagent: SubagentStatus;
  selected: boolean;
  onSelect: (id: string) => void;
}) {
  const { t } = useTranslation('app');
  const elapsed = useElapsedSeconds(subagent.startedAt);
  const identity = deriveAgentIdentity(subagent.id, subagent.agentType);
  const onClick = useCallback(() => onSelect(subagent.id), [onSelect, subagent.id]);
  const tooltip = [identity.name, subagent.agentType, subagent.description].filter(Boolean).join(' · ');

  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={selected}
      aria-label={`${identity.name} ${subagent.agentType}`}
      title={tooltip}
      className={`group flex shrink-0 items-center gap-1.5 rounded-full border py-1 pl-1 pr-2 text-left transition-all duration-150 hover:-translate-y-0.5 active:scale-95 ${
        selected
          ? 'border-[var(--accent)] bg-[var(--accent)]/10 shadow-sm'
          : 'border-[var(--line-subtle)] bg-[var(--paper)] hover:border-[var(--line-strong)] hover:bg-[var(--paper-inset)]/60'
      }`}
    >
      <AgentAvatar avatar={identity.avatar} pulsing />
      <span className="max-w-[76px] truncate text-xs font-medium text-[var(--ink)]">
        {identity.name}
      </span>
      {subagent.mode === 'background' && (
        <span className="shrink-0 rounded-full bg-[var(--accent)]/10 px-1.5 text-xs font-medium text-[var(--accent)]">
          {t('agentStatus.background')}
        </span>
      )}
      {elapsed && (
        <span className="shrink-0 text-xs tabular-nums text-[var(--ink-muted)]">
          {elapsed}
        </span>
      )}
    </button>
  );
}

const MemoSubagentChip = memo(SubagentChip);

export const SubagentChips = memo(function SubagentChips({ subagents, selectedId, onSelect }: SubagentChipsProps) {
  if (subagents.length === 0) return null;
  return (
    <div className="flex min-w-0 flex-1 items-center gap-1.5 overflow-x-auto py-0.5">
      {subagents.map(s => (
        <MemoSubagentChip
          key={s.id}
          subagent={s}
          selected={s.id === selectedId}
          onSelect={onSelect}
        />
      ))}
    </div>
  );
});

function currentCall(calls: SubagentCallStep[]): SubagentCallStep | null {
  if (calls.length === 0) return null;
  for (let i = calls.length - 1; i >= 0; i--) {
    if (calls[i].isLoading) return calls[i];
  }
  return calls[calls.length - 1];
}

function CallIcon({ call }: { call: SubagentCallStep }) {
  if (call.isLoading) return <SubagentRunningIcon />;
  if (call.isError) return <XCircle className="size-3.5 shrink-0 text-[var(--error)]" />;
  return <CheckCircle className="size-3.5 shrink-0 text-[var(--success)]" />;
}

interface SubagentDetailProps {
  subagent: SubagentStatus;
  onClose: () => void;
  onJumpToTool: (toolId: string) => void;
}

export const SubagentDetail = memo(function SubagentDetail({ subagent, onClose, onJumpToTool }: SubagentDetailProps) {
  const { t } = useTranslation('app');
  const elapsed = useElapsedSeconds(subagent.startedAt);
  const identity = deriveAgentIdentity(subagent.id, subagent.agentType);
  const active = currentCall(subagent.calls);
  const recentCalls = subagent.calls.slice(-4);
  const totalTokens = subagent.inputTokens + subagent.outputTokens;
  const jump = useCallback(() => onJumpToTool(subagent.id), [onJumpToTool, subagent.id]);

  return (
    <div className="border-b border-[var(--line-subtle)] px-3 py-2.5">
      <div className="flex items-start gap-2.5">
        <AgentAvatar avatar={identity.avatar} size="md" pulsing />
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5">
            <span className="truncate text-sm font-semibold text-[var(--ink)]">{identity.name}</span>
            <span className="shrink-0 rounded-full bg-[var(--paper-inset)] px-1.5 py-0.5 text-xs text-[var(--ink-muted)]">
              {subagent.agentType}
            </span>
            <span className="shrink-0 rounded-full bg-[var(--paper-inset)] px-1.5 py-0.5 text-xs text-[var(--ink-subtle)]">
              {t('agentStatus.readOnly')}
            </span>
          </div>
          {subagent.description && (
            <p className="mt-0.5 line-clamp-2 text-xs text-[var(--ink-secondary)]">
              {subagent.description}
            </p>
          )}
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label={t('agentStatus.closeDetail')}
          className="shrink-0 rounded-md p-1 text-[var(--ink-muted)] transition-colors hover:bg-[var(--hover-bg)] hover:text-[var(--ink)]"
        >
          <X className="size-3.5" />
        </button>
      </div>

      <div className="mt-2.5 flex items-center gap-3 text-xs text-[var(--ink-muted)]">
        {elapsed && (
          <span className="flex items-center gap-1 tabular-nums">
            <Clock className="size-3" />
            {elapsed}
          </span>
        )}
        <span className="flex items-center gap-1 tabular-nums">
          <Wrench className="size-3" />
          {subagent.toolCount}
        </span>
        {totalTokens > 0 && (
          <span className="flex items-center gap-1 tabular-nums">
            <Coins className="size-3" />
            {formatTokens(totalTokens)}
          </span>
        )}
      </div>

      <div className="mt-2.5 rounded-lg bg-[var(--paper-inset)]/70 px-2.5 py-2">
        <div className="text-xs font-medium text-[var(--ink-muted)]">
          {t('agentStatus.currentWork')}
        </div>
        {active ? (
          <div className="mt-1 flex items-center gap-2">
            <CallIcon call={active} />
            <span className="shrink-0 text-xs font-medium text-[var(--ink)]">{active.name}</span>
            {active.detail && (
              <span className="min-w-0 flex-1 truncate text-xs text-[var(--ink-secondary)]">
                {active.detail}
              </span>
            )}
          </div>
        ) : (
          <div className="mt-1 text-xs text-[var(--ink-muted)]">{t('agentStatus.waitingNextStep')}</div>
        )}
      </div>

      {recentCalls.length > 0 && (
        <div className="mt-2">
          <div className="px-0.5 text-xs font-medium text-[var(--ink-muted)]">
            {t('agentStatus.recentSteps')}
          </div>
          <div className="mt-0.5 max-h-[104px] divide-y divide-[var(--line-subtle)]/60 overflow-y-auto">
            {recentCalls.map(call => (
              <div key={call.id} className="flex items-center gap-2 px-0.5 py-1">
                <CallIcon call={call} />
                <span className="max-w-[96px] shrink-0 truncate text-xs font-medium text-[var(--ink)]">
                  {call.name}
                </span>
                {call.detail && (
                  <span className="min-w-0 flex-1 truncate text-xs text-[var(--ink-muted)]">
                    {call.detail}
                  </span>
                )}
              </div>
            ))}
          </div>
        </div>
      )}

      <button
        type="button"
        onClick={jump}
        className="mt-2 flex items-center gap-1 text-xs font-medium text-[var(--accent)] transition-colors hover:text-[var(--ink)]"
      >
        {t('agentStatus.jumpToTool')}
        <ArrowUpRight className="size-3" />
      </button>
    </div>
  );
});
