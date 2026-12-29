import { describe, expect, it } from 'vitest';
import type { Message } from '@/types/chat';
import {
    LOCAL_USER_ECHO_ID_PREFIX,
    appendOrReplaceAuthoritativeUserMessage,
    createLocalUserEchoId,
    findPendingLocalEchoForUserMessage,
    mergeLoadedHistoryWithPendingLocalEchoes,
    messageTextForEchoMatch,
    removeLocalUserEchoRow,
    replaceOptimisticMessageRow,
    type PendingLocalUserEcho,
} from './optimisticUserEcho';

function userMessage(id: string, content: string, at = Date.now()): Message {
    return { id, role: 'user', content, timestamp: new Date(at) };
}

function assistantMessage(id: string, content: string, at = Date.now()): Message {
    return { id, role: 'assistant', content, timestamp: new Date(at) };
}

function pendingEntry(tempId: string, text: string, at = Date.now()): PendingLocalUserEcho {
    return {
        tempId,
        text,
        authoritativeId: null,
        message: userMessage(tempId, text, at),
    };
}

describe('messageTextForEchoMatch', () => {
    it('trims plain strings and joins text blocks', () => {
        expect(messageTextForEchoMatch(userMessage('a', '  hello  '))).toBe('hello');
        expect(
            messageTextForEchoMatch({
                content: [
                    { type: 'text', text: 'he' },
                    { type: 'text', text: 'llo' },
                ] as Message['content'],
            }),
        ).toBe('hello');
    });
});

describe('findPendingLocalEchoForUserMessage', () => {
    it('pairs repeated identical sends FIFO and ignores reconciled entries', () => {
        const first = pendingEntry(createLocalUserEchoId('1'), 'ok');
        const second = pendingEntry(createLocalUserEchoId('2'), 'ok');
        const pending = new Map<string, PendingLocalUserEcho>([
            [first.tempId, first],
            [second.tempId, second],
        ]);

        expect(findPendingLocalEchoForUserMessage(pending, userMessage('s1', 'ok'))).toBe(first);
        first.authoritativeId = 's1';
        expect(findPendingLocalEchoForUserMessage(pending, userMessage('s2', 'ok'))).toBe(second);
        second.authoritativeId = 's2';
        expect(findPendingLocalEchoForUserMessage(pending, userMessage('s3', 'ok'))).toBeNull();
    });

    it('never matches assistant rows or different text', () => {
        const entry = pendingEntry(createLocalUserEchoId('1'), 'hi');
        const pending = new Map([[entry.tempId, entry]]);
        expect(findPendingLocalEchoForUserMessage(pending, assistantMessage('a1', 'hi'))).toBeNull();
        expect(findPendingLocalEchoForUserMessage(pending, userMessage('u1', 'bye'))).toBeNull();
    });
});

describe('replaceOptimisticMessageRow / appendOrReplaceAuthoritativeUserMessage', () => {
    it('replaces the temp row in place, keeping order', () => {
        const tempId = createLocalUserEchoId('t');
        const history = [assistantMessage('a1', 'prev'), userMessage(tempId, 'hi')];
        const authoritative = userMessage('server-1', 'hi');

        const next = appendOrReplaceAuthoritativeUserMessage(history, tempId, authoritative);
        expect(next.map(m => m.id)).toEqual(['a1', 'server-1']);
    });

    it('drops the temp row when the authoritative id is already present', () => {
        const tempId = createLocalUserEchoId('t');
        const history = [userMessage('server-1', 'hi'), userMessage(tempId, 'hi')];
        expect(replaceOptimisticMessageRow(history, tempId, userMessage('server-1', 'hi')).map(m => m.id))
            .toEqual(['server-1']);
    });

    it('appends when the temp row is gone', () => {
        const history = [assistantMessage('a1', 'prev')];
        const next = replaceOptimisticMessageRow(history, createLocalUserEchoId('gone'), userMessage('server-1', 'hi'));
        expect(next.map(m => m.id)).toEqual(['a1', 'server-1']);
    });

    it('appends uniquely when no temp row matched', () => {
        const history = [assistantMessage('a1', 'prev')];
        const first = appendOrReplaceAuthoritativeUserMessage(history, null, userMessage('server-1', 'hi'));
        expect(first.map(m => m.id)).toEqual(['a1', 'server-1']);
        const again = appendOrReplaceAuthoritativeUserMessage(first, null, userMessage('server-1', 'hi'));
        expect(again).toBe(first);
    });
});

describe('removeLocalUserEchoRow', () => {
    it('removes only the temp row and is a no-op when absent', () => {
        const tempId = createLocalUserEchoId('t');
        const history = [userMessage(tempId, 'hi'), assistantMessage('a1', 'x')];
        expect(removeLocalUserEchoRow(history, tempId).map(m => m.id)).toEqual(['a1']);
        expect(removeLocalUserEchoRow(history, 'missing')).toBe(history);
    });
});

describe('mergeLoadedHistoryWithPendingLocalEchoes', () => {
    it('re-appends an unmatched pending bubble on a same-session reload', () => {
        const entry = pendingEntry(createLocalUserEchoId('t'), 'hi');
        const pending = new Map([[entry.tempId, entry]]);
        const loaded = [assistantMessage('a1', 'prev')];

        const merged = mergeLoadedHistoryWithPendingLocalEchoes(loaded, pending, true);
        expect(merged.messages.map(m => m.id)).toEqual(['a1', entry.tempId]);
        expect(merged.addedIds).toEqual([entry.tempId]);
        expect(merged.remainingPending.has(entry.tempId)).toBe(true);
    });

    it('drops a pending bubble confirmed by authoritative id on REST', () => {
        const entry = pendingEntry(createLocalUserEchoId('t'), 'hi', 1000);
        entry.authoritativeId = 'server-1';
        entry.message = userMessage('server-1', 'hi', 1000);
        const pending = new Map([[entry.tempId, entry]]);
        const loaded = [userMessage('server-1', 'hi', 1000)];

        const merged = mergeLoadedHistoryWithPendingLocalEchoes(loaded, pending, true);
        expect(merged.messages).toBe(loaded);
        expect(merged.addedIds).toEqual([]);
        expect(merged.remainingPending.size).toBe(0);
    });

    it('confirms by text + time window when REST carries the row under a different id', () => {
        const t = 1_700_000_000_000;
        const entry = pendingEntry(createLocalUserEchoId('t'), 'hi', t);
        const pending = new Map([[entry.tempId, entry]]);
        const loaded = [assistantMessage('a1', 'prev', t), userMessage('external-1', 'hi', t + 5000)];

        const merged = mergeLoadedHistoryWithPendingLocalEchoes(loaded, pending, true);
        expect(merged.messages).toBe(loaded);
        expect(merged.remainingPending.size).toBe(0);
    });

    it('does not confirm matches outside the time window', () => {
        const t = 1_700_000_000_000;
        const entry = pendingEntry(createLocalUserEchoId('t'), 'hi', t);
        const pending = new Map([[entry.tempId, entry]]);
        const loaded = [userMessage('old-1', 'hi', t - 10 * 60 * 1000)];

        const merged = mergeLoadedHistoryWithPendingLocalEchoes(loaded, pending, true);
        // Old identical text must not swallow the pending bubble.
        expect(merged.messages.map(m => m.id)).toEqual(['old-1', entry.tempId]);
        expect(merged.remainingPending.has(entry.tempId)).toBe(true);
    });

    it('drops every pending bubble on a real session switch', () => {
        const entry = pendingEntry(createLocalUserEchoId('t'), 'hi');
        const pending = new Map([[entry.tempId, entry]]);
        const loaded = [assistantMessage('a1', 'prev')];

        const merged = mergeLoadedHistoryWithPendingLocalEchoes(loaded, pending, false);
        expect(merged.messages).toBe(loaded);
        expect(merged.remainingPending.size).toBe(0);
    });

    it('uses the local-user-echo id prefix', () => {
        expect(createLocalUserEchoId('abc')).toBe(`${LOCAL_USER_ECHO_ID_PREFIX}abc`);
    });
});
