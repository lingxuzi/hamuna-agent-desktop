// TaskListRow — dense single-line row used by the list view for fast scan +
// filter. No card chrome (no rounded corners, no shadow, no per-row border
// box) so the list reads as a table.
//
// Layout (left → right): status chip · category chip · name (flex-1) ·
// workspace · updated-at · overflow menu. Chip order mirrors the card view
// exactly so switching between the two layouts doesn't rearrange the
// visual vocabulary.

import { memo } from 'react';
import type { Task, TaskExecutionMode } from '@/../shared/types/task';
import { useTranslation } from 'react-i18next';
import { relativeTime } from '@/utils/taskCenterUtils';
import { TaskCategoryBadge } from '../TaskCategoryBadge';
import { TaskStatusBadge } from '../TaskStatusBadge';
import { TaskItemActions, deriveTaskRowStatus } from './TaskItemActions';
import { ViewSessionButton } from './TaskCardItem';
import type { LegacyCronRow } from './types';
import { isSupportedLocale } from '@/../shared/i18n';

export interface TaskListRowProps {
  task?: Task;
  legacy?: LegacyCronRow;
  highlighted?: boolean;
  busy?: boolean;
  onOpen: (row: Task | LegacyCronRow) => void;
  onEdit?: (task: Task) => void;
  onRun?: (task: Task) => void;
  onStop?: (task: Task) => void;
  onRerun?: (task: Task) => void;
  onDelete?: (task: Task) => void;
}

/**
 * Memoized for the same reason as TaskCardItem: the panel maps every row and
 * re-renders for single-row state (pendingIds, overlay open/close, search
 * filter). Handlers take the row payload so their identities stay stable and
 * the default shallow comparison lets untouched rows skip re-rendering.
 */
function TaskListRowComponent(props: TaskListRowProps) {
  const { task, legacy, highlighted, busy, onOpen, onEdit, onRun, onStop, onRerun, onDelete } = props;
  const { i18n } = useTranslation('task');
  const locale = isSupportedLocale(i18n.language) ? i18n.language : 'zh-CN';
  const isLegacy = !!legacy && !task;
  const status = deriveTaskRowStatus(task ?? null);
  const openRow = () => {
    if (task) onOpen(task);
    else if (legacy) onOpen(legacy);
  };
  const handleEdit = task && onEdit ? () => onEdit(task) : undefined;
  const handleRun = task && onRun ? () => onRun(task) : undefined;
  const handleStop = task && onStop ? () => onStop(task) : undefined;
  const handleRerun = task && onRerun ? () => onRerun(task) : undefined;
  const handleDelete = task && onDelete ? () => onDelete(task) : undefined;
  const name = task?.name ?? legacy?.name ?? '—';
  const workspace = legacy?.workspacePath
    ? shortenPath(legacy.workspacePath)
    : '';
  const updatedAt = task?.updatedAt ?? legacy?.updatedAt ?? 0;
  const category: TaskExecutionMode = task
    ? task.executionMode
    : inferLegacyCategory(legacy);

  return (
    <button
      type="button"
      onClick={openRow}
      className={`group flex w-full items-center gap-2 border-b border-[var(--line-subtle)] px-3 py-2 text-left transition-colors hover:bg-[var(--hover-bg)] ${
        highlighted ? 'bg-[var(--accent-warm-subtle)]' : ''
      }`}
    >
      {/* Chip row — status first, category second. Wrapped in a
          fixed-width flex cluster so rows visually align: the name
          always starts at the same x-offset regardless of which chips
          are present. */}
      <div className="flex shrink-0 items-center gap-1.5">
        <TaskStatusBadge status={status} executionState={task?.executionState} compact />
        <TaskCategoryBadge mode={category} legacy={isLegacy} compact />
      </div>
      <span className="min-w-0 flex-1 truncate text-sm text-[var(--ink)]">
        {name}
      </span>
      {workspace && (
        <span className="hidden max-w-[110px] shrink-0 truncate text-xs text-[var(--ink-muted)] sm:block">
          {workspace}
        </span>
      )}
      <span className="w-[80px] shrink-0 text-right text-xs text-[var(--ink-muted)]/80">
        {relativeTime(updatedAt, locale)}
      </span>
      <ViewSessionButton task={task} />
      <TaskItemActions
        variant={isLegacy ? 'legacy' : 'task'}
        status={status}
        executionState={task?.executionState}
        canRerun={task?.dispatchOrigin !== 'attached-session'}
        busy={busy}
        onRun={handleRun}
        onStop={handleStop}
        onRerun={handleRerun}
        onOpenDetail={openRow}
        onEdit={handleEdit}
        onDelete={handleDelete}
      />
    </button>
  );
}

export const TaskListRow = memo(TaskListRowComponent);

/** Best guess at the "kind" of a legacy cron from its schedule shape —
 *  same logic as TaskCardItem; kept local so the two files stay
 *  independent of each other's internals. */
function inferLegacyCategory(legacy?: LegacyCronRow): TaskExecutionMode {
  if (!legacy) return 'once';
  const sched = (legacy.raw as { schedule?: { kind?: string } }).schedule;
  const kind = sched?.kind;
  if (kind === 'loop') return 'loop';
  if (kind === 'at') return 'scheduled';
  return 'recurring';
}

function shortenPath(p: string): string {
  const parts = p.replace(/\\/g, '/').split('/').filter(Boolean);
  return parts[parts.length - 1] ?? p;
}
