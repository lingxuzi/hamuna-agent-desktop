// Renderer-owned optimistic user bubble ("本地乐观用户气泡").
//
// WHY THIS EXISTS: the user bubble used to be rendered ONLY from the sidecar's
// one-shot `chat:message-replay` live echo. That event travels over SSE with no
// ack, no retry and no replay cache: if it lands before the stream attaches,
// while an SSE reconnect / REST restore is in flight, or gets swallowed by the
// replay guards, the message vanished from the UI while the sidecar had already
// persisted it and the model answered it.
//
// The sender owns the message it just submitted: the bubble renders immediately
// and is reconciled with the authoritative server row (live echo /
// `queue:started` / REST page) by replacing the temp row in place, so the
// bubble never jumps and never duplicates.

import type { Message } from '@/types/chat';
import { appendUniqueMessageById } from './sessionRestoreGuards';

export const LOCAL_USER_ECHO_ID_PREFIX = 'local-user-echo:';

export interface PendingLocalUserEcho {
    tempId: string;
    /** Trimmed text used to match a later authoritative row / REST message. */
    text: string;
    /** Server id once an authoritative row (echo / queue:started) reconciled this send. */
    authoritativeId: string | null;
    /** Row to re-insert when a REST restore lacks it: temp row before reconcile, server row after. */
    message: Message;
}

export function createLocalUserEchoId(uuid: string): string {
    return `${LOCAL_USER_ECHO_ID_PREFIX}${uuid}`;
}

export function messageTextForEchoMatch(message: Pick<Message, 'content'>): string {
    if (typeof message.content === 'string') return message.content.trim();
    return message.content
        .filter(block => block.type === 'text' && typeof block.text === 'string')
        .map(block => block.text)
        .join('')
        .trim();
}

/**
 * Earliest still-unreconciled local echo whose text matches `incoming`.
 * FIFO keeps repeated identical sends ("ok" twice) paired in order.
 */
export function findPendingLocalEchoForUserMessage(
    pending: ReadonlyMap<string, PendingLocalUserEcho>,
    incoming: Pick<Message, 'role' | 'content'>,
): PendingLocalUserEcho | null {
    if (incoming.role !== 'user') return null;
    const text = messageTextForEchoMatch(incoming);
    for (const entry of pending.values()) {
        if (entry.authoritativeId === null && entry.text === text) return entry;
    }
    return null;
}

export function replaceOptimisticMessageRow(
    history: Message[],
    tempId: string,
    authoritative: Message,
): Message[] {
    const hasAuthoritative = history.some(message => message.id === authoritative.id);
    const idx = history.findIndex(message => message.id === tempId);
    if (idx === -1) {
        return hasAuthoritative ? history : [...history, authoritative];
    }
    if (hasAuthoritative) {
        return history.filter(message => message.id !== tempId);
    }
    const next = [...history];
    next[idx] = authoritative;
    return next;
}

export function appendOrReplaceAuthoritativeUserMessage(
    history: Message[],
    matchedTempId: string | null,
    authoritative: Message,
): Message[] {
    return matchedTempId
        ? replaceOptimisticMessageRow(history, matchedTempId, authoritative)
        : appendUniqueMessageById(history, authoritative);
}

export function removeLocalUserEchoRow(history: Message[], tempId: string): Message[] {
    const idx = history.findIndex(message => message.id === tempId);
    if (idx === -1) return history;
    return [...history.slice(0, idx), ...history.slice(idx + 1)];
}

// ponytail: REST text-match window assumes the persisted row's timestamp sits
// within two minutes of the optimistic send (same machine clock). Widen only if
// a sidecar can hold a direct send that long before appending the message.
const ECHO_REST_TIME_WINDOW_MS = 2 * 60 * 1000;

/**
 * Rebase pending local bubbles onto a REST page.
 *
 * - A pending send that the REST page already contains is dropped (REST owns
 *   its ordered row).
 * - On a same-session reload (pending→real birth, fence resync) an unmatched
 *   pending row is re-appended so the bubble survives a page that was read
 *   before the sidecar appended the message.
 * - On a real session switch every pending row is dropped with the old page.
 */
export function mergeLoadedHistoryWithPendingLocalEchoes(
    loaded: Message[],
    pending: ReadonlyMap<string, PendingLocalUserEcho>,
    keepUnmatched: boolean,
): {
    messages: Message[];
    remainingPending: Map<string, PendingLocalUserEcho>;
    addedIds: string[];
} {
    const loadedIds = new Set(loaded.map(message => message.id));
    const loadedUserMessages = loaded.filter(message => message.role === 'user');
    const claimed = new Set<string>();
    const remainingPending = new Map<string, PendingLocalUserEcho>();
    const extras: Message[] = [];
    const addedIds: string[] = [];

    for (const entry of pending.values()) {
        let confirmed = false;
        if (entry.authoritativeId !== null && loadedIds.has(entry.authoritativeId)) {
            confirmed = true;
            claimed.add(entry.authoritativeId);
        } else {
            const sentAt = entry.message.timestamp.getTime();
            for (const candidate of loadedUserMessages) {
                if (claimed.has(candidate.id)) continue;
                if (messageTextForEchoMatch(candidate) !== entry.text) continue;
                if (Math.abs(candidate.timestamp.getTime() - sentAt) > ECHO_REST_TIME_WINDOW_MS) continue;
                confirmed = true;
                claimed.add(candidate.id);
                break;
            }
        }
        if (confirmed || !keepUnmatched) continue;
        if (!loadedIds.has(entry.message.id)) {
            extras.push(entry.message);
            addedIds.push(entry.message.id);
        }
        remainingPending.set(entry.tempId, entry);
    }

    return {
        messages: extras.length > 0 ? [...loaded, ...extras] : loaded,
        remainingPending,
        addedIds,
    };
}
