/**
 * Chronological `?limit=&before=` pagination shared by the REST reader and the
 * builtin live snapshot. The snapshot must slice raw transcript messages BEFORE
 * serializing them; otherwise every session open serializes the whole in-memory
 * transcript just to discard all but the last page.
 */
export const MAX_SESSION_MESSAGE_PAGE_LIMIT = 500;

export function normalizeSessionMessagePageLimit(rawLimit: number): number {
  return Number.isFinite(rawLimit) && rawLimit > 0
    ? Math.min(Math.floor(rawLimit), MAX_SESSION_MESSAGE_PAGE_LIMIT)
    : 0;
}

export function paginateMessageList<T extends { id: string }>(
  messages: T[],
  rawLimit: number,
  before?: string | null,
): { messages: T[]; totalCount: number; hasMoreBefore: boolean } {
  const totalCount = messages.length;
  const limit = normalizeSessionMessagePageLimit(rawLimit);
  if (limit === 0) {
    return { messages, totalCount, hasMoreBefore: false };
  }
  if (before) {
    const beforeIdx = messages.findIndex(message => message.id === before);
    if (beforeIdx < 0) {
      return { messages: [], totalCount, hasMoreBefore: false };
    }
    const start = Math.max(0, beforeIdx - limit);
    return { messages: messages.slice(start, beforeIdx), totalCount, hasMoreBefore: start > 0 };
  }
  const start = Math.max(0, totalCount - limit);
  return { messages: messages.slice(start), totalCount, hasMoreBefore: start > 0 };
}
