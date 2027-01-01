/**
 * TaskListPanel maps every task row with per-card values from panel state
 * (pendingIds while an action runs, overlay open/close, search filter).
 * Without memo every card re-rendered on each of those. The rows take
 * payload-based handler props so the panel can pass one stable callback per
 * action; this guards the memo contract for both row views.
 */
import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import type { Task } from '@/../shared/types/task';

const relativeTimeCalls = vi.hoisted(() => ({ stamps: [] as number[] }));

vi.mock('@/utils/taskCenterUtils', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/taskCenterUtils')>();
  return {
    ...actual,
    relativeTime: (...args: Parameters<typeof actual.relativeTime>) => {
      relativeTimeCalls.stamps.push(args[0]);
      return actual.relativeTime(...args);
    },
  };
});

vi.mock('@/api/taskCenter', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/api/taskCenter')>();
  return {
    ...actual,
    taskGetRunStats: vi.fn().mockResolvedValue({ executionCount: 0 }),
  };
});

vi.mock('@/hooks/useConfig', () => ({
  useConfig: () => ({ projects: [] }),
}));

import { TaskCardItem } from './views/TaskCardItem';
import { TaskListRow } from './views/TaskListRow';

function task(id: string, updatedAt: number): Task {
  return {
    id,
    name: `任务 ${id}`,
    executor: 'agent',
    workspaceId: 'w',
    workspacePath: '/tmp/ws',
    executionMode: 'scheduled',
    runMode: 'new-session',
    sessionIds: [],
    status: 'todo',
    tags: [],
    createdAt: 0,
    updatedAt,
    statusHistory: [],
    dispatchOrigin: 'direct',
  };
}

beforeEach(async () => {
  relativeTimeCalls.stamps = [];
  await i18n.changeLanguage('zh-CN');
});

const noop = () => {};

describe.each([
  ['TaskCardItem', TaskCardItem],
  ['TaskListRow', TaskListRow],
])('%s memo', (_name, Row) => {
  it('skips rows whose props are unchanged when only a sibling changes', () => {
    const a = task('a', 1000);
    const b = task('b', 2000);
    const { rerender } = render(
      <>
        <Row task={a} onOpen={noop} onRun={noop} />
        <Row task={b} onOpen={noop} onRun={noop} />
      </>,
    );
    expect(relativeTimeCalls.stamps).toContain(1000);
    expect(relativeTimeCalls.stamps).toContain(2000);

    relativeTimeCalls.stamps = [];
    rerender(
      <>
        <Row task={a} busy onOpen={noop} onRun={noop} />
        <Row task={b} onOpen={noop} onRun={noop} />
      </>,
    );
    expect(relativeTimeCalls.stamps).toContain(1000);
    expect(relativeTimeCalls.stamps).not.toContain(2000);
  });
});
