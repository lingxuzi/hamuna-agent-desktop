import { isPendingSessionId } from './constants';

/**
 * How a Chat tab answers Rust's `browser:agent-open-request`.
 *
 * The event names the Chat session the browser belongs to. The renderer and
 * the Sidecar upgrade a fresh tab's id (`pending-<tabId>` → real UUID) a beat
 * apart, so the request can arrive while the owning tab still holds its
 * pending id. Dropping it there made every own-tab `hamuna browser open` in the
 * first turn refuse with "Ask the user to open the browser panel", even though
 * the panel was about to be theirs — and the tab had no way to ask again.
 *
 * `'hold'` means "this tab may yet become the requested id; replay it once it
 * does". A tab can only ever answer for its own id, so one held request is the
 * whole state space.
 */
export type BrowserOpenDecision = 'drop' | 'hold' | 'claim';

export function decideBrowserOpenRequest(
  currentSessionId: string | null | undefined,
  requestedSessionId: string | null | undefined,
): BrowserOpenDecision {
  if (!requestedSessionId) return 'drop';
  if (currentSessionId === requestedSessionId) return 'claim';
  // Only a tab that is *itself* still pending can still become the requested
  // id. A tab holding another real id never will, and neither will one that
  // holds another tab's pending id.
  const ownIsPending = isPendingSessionId(currentSessionId);
  const requestedIsPending = isPendingSessionId(requestedSessionId);
  return ownIsPending && !requestedIsPending ? 'hold' : 'drop';
}
