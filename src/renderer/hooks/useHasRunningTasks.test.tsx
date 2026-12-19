import { act, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  snapshot: vi.fn(async () => ({ runningTaskCount: 0, protectedSessionIds: [] as string[] })),
  background: vi.fn(async () => [] as string[]),
}));

vi.mock('@/api/tauriClient', () => ({
  getUserSchedulerLifecycleSnapshot: mocks.snapshot,
}));
vi.mock('@/api/cronTaskClient', () => ({
  getBackgroundSessions: mocks.background,
}));

import { useHasRunningTasks, RUNNING_TASK_POLL_MS } from './useHasRunningTasks';

afterEach(() => {
  vi.useRealTimers();
  mocks.snapshot.mockReset();
  mocks.background.mockReset();
  mocks.snapshot.mockResolvedValue({ runningTaskCount: 0, protectedSessionIds: [] });
  mocks.background.mockResolvedValue([]);
});

describe('useHasRunningTasks', () => {
  it('reports true while a scheduled or background task runs, then false once it finishes', async () => {
    vi.useFakeTimers();
    mocks.snapshot.mockResolvedValueOnce({ runningTaskCount: 1, protectedSessionIds: ['s1'] });
    function Probe() {
      const busy = useHasRunningTasks(true);
      return <span data-testid="busy">{String(busy)}</span>;
    }

    render(<Probe />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByTestId('busy').textContent).toBe('true');

    await act(async () => { await vi.advanceTimersByTimeAsync(RUNNING_TASK_POLL_MS); });
    expect(screen.getByTestId('busy').textContent).toBe('false');
  });

  it('does not poll when disabled', async () => {
    vi.useFakeTimers();
    function Probe() {
      useHasRunningTasks(false);
      return null;
    }
    render(<Probe />);
    await act(async () => { await vi.advanceTimersByTimeAsync(RUNNING_TASK_POLL_MS * 3); });
    expect(mocks.snapshot).not.toHaveBeenCalled();
    expect(mocks.background).not.toHaveBeenCalled();
  });

  it('treats active background completions as running tasks', async () => {
    vi.useFakeTimers();
    mocks.background.mockResolvedValueOnce(['session-bg']);
    function Probe() {
      const busy = useHasRunningTasks(true);
      return <span data-testid="busy">{String(busy)}</span>;
    }
    render(<Probe />);
    await act(async () => { await Promise.resolve(); });
    expect(screen.getByTestId('busy').textContent).toBe('true');
  });
});
