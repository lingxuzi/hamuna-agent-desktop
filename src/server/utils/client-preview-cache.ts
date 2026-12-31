import type { MessageWire } from '../builtin-session/types';

type ClientPreviewCacheEntry = {
  content: unknown;
  serialized?: string;
  replay?: string | unknown[];
};

// A completed live transcript message can be requested twice during one restore:
// SSE replay asks for the array-shaped shrink and REST /sessions/:id asks for the
// string-shaped shrink. Both derive from the same immutable MessageWire content.
// Cache by MessageWire object identity and invalidate when its content reference
// changes; callers must skip the currently streaming assistant (mutated in place).
const cache = new WeakMap<MessageWire, ClientPreviewCacheEntry>();

export function getCachedClientPreview<K extends 'serialized' | 'replay'>(
  message: MessageWire,
  key: K,
): ClientPreviewCacheEntry[K] | undefined {
  const entry = cache.get(message);
  if (!entry || entry.content !== message.content) return undefined;
  return entry[key];
}

export function setCachedClientPreview(
  message: MessageWire,
  patch: Pick<ClientPreviewCacheEntry, 'serialized' | 'replay'>,
): void {
  const entry = cache.get(message);
  if (!entry || entry.content !== message.content) {
    cache.set(message, { content: message.content, ...patch });
    return;
  }
  Object.assign(entry, patch);
}
