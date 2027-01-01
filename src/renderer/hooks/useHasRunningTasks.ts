/**
 * Polls whether the app has tasks that must not be interrupted by a blocking
 * UI surface (e.g. the force-update modal). Covers:
 *   - user-owned schedulers (Cron / Goal) via the same lifecycle snapshot the
 *     exit confirmation uses;
 *   - sessions with active background completions.
 *
 * Chat turns are tracked separately by the caller (`tab.isGenerating`) because
 * they live in renderer state. Polling is paused when `enabled` is false.
 */
import { useEffect, useState } from 'react';

import { getBackgroundSessions } from '@/api/cronTaskClient';
import { getUserSchedulerLifecycleSnapshot } from '@/api/tauriClient';
import { startVisibleInterval } from '@/utils/visibleInterval';

export const RUNNING_TASK_POLL_MS = 2000;

export function useHasRunningTasks(enabled: boolean): boolean {
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!enabled) return;
    let cancelled = false;

    const check = async () => {
      const [lifecycle, backgroundSessions] = await Promise.all([
        getUserSchedulerLifecycleSnapshot().catch(() => ({ runningTaskCount: 0, protectedSessionIds: [] })),
        getBackgroundSessions().catch(() => []),
      ]);
      if (cancelled) return;
      setBusy(lifecycle.runningTaskCount > 0 || backgroundSessions.length > 0);
    };

    void check();
    // Hidden window: the result only feeds visible UI (force-update modal), so
    // skip the two IPC reads per tick and catch up on visibility.
    const stop = startVisibleInterval(() => { void check(); }, RUNNING_TASK_POLL_MS);
    return () => {
      cancelled = true;
      stop();
    };
  }, [enabled]);

  // Stale `true` must not leak into the next pending-check window.
  return enabled ? busy : false;
}
