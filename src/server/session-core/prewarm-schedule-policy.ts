/**
 * Pure scheduling predicates for the builtin SDK pre-warm loop.
 *
 * Root cause they exist to kill: React config sync (`/api/mcp/set`,
 * `/api/agents/set`, `/api/official-tools/session-enable`) fires several
 * identical pushes on tab mount. `schedulePreWarm()` used to re-arm its 500ms
 * debounce timer on every push, and once the timer fired against a settled
 * live session it rescheduled itself forever (`isSessionActive()` was true),
 * so every live desktop session spun a 500ms timer for its whole lifetime.
 */

/**
 * Whether a config push should arm the debounced pre-warm timer.
 *
 * - The config actually changed and was applied → a restart / warm is needed.
 * - Nothing is running yet (no Query) → first pre-warm, regardless of whether
 *   the push was a no-op against defaults.
 * - Unchanged push against an already-live session → nothing to do; arming the
 *   timer only churns pre-warm bookkeeping.
 * - Rejected by snapshot authority (`applied === false`) → never schedule.
 */
export function shouldSchedulePrewarmAfterConfigUpdate(params: {
  changed: boolean;
  applied: boolean;
  hasQuerySession: boolean;
}): boolean {
  if (!params.applied) return false;
  return params.changed || !params.hasQuerySession;
}

/**
 * Whether a fired pre-warm timer should re-arm itself while a session is active.
 *
 * Only a transient lifecycle state deserves a retry: an abort/cleanup in
 * flight, a pre-warm/start still in its startup window (SDK control plane not
 * ready). A settled live session needs no pre-warm — rescheduling it would
 * loop every 500ms until the session dies.
 */
export function shouldRetryPrewarmWhileActive(params: {
  abortRequested: boolean;
  preWarming: boolean;
  sdkControlReady: boolean;
}): boolean {
  return params.abortRequested || params.preWarming || !params.sdkControlReady;
}
