import { beforeEach, describe, expect, it } from 'vitest';

import type { SessionMessage } from '../types/session';
import { __resetExternalSessionForTests, getExternalLiveSessionSnapshot } from './external-session';
import { bindExternalSessionContext } from './external-session/lifecycle';
import { setExternalSessionMessages } from './external-session/transcript-persistence';

function message(id: string): SessionMessage {
  return { id, role: 'user', content: `message ${id}`, timestamp: '2026-01-01T00:00:00.000Z' };
}

describe('getExternalLiveSessionSnapshot paging', () => {
  beforeEach(() => {
    __resetExternalSessionForTests();
    bindExternalSessionContext({ sessionId: 'session-1', workspacePath: '/workspace', scenario: { type: 'desktop' } });
  });

  it('returns only the requested tail page and reports completeness for the bound session', () => {
    setExternalSessionMessages('session-1', Array.from({ length: 250 }, (_, i) => message(`m${i}`)));

    const snapshot = getExternalLiveSessionSnapshot('session-1', { limit: 100 });

    expect(snapshot?.transcriptComplete).toBe(true);
    expect(snapshot?.totalCount).toBe(250);
    expect(snapshot?.hasMoreBefore).toBe(true);
    expect(snapshot?.inMemoryMessages.map(m => m.id)).toEqual(Array.from({ length: 100 }, (_, i) => `m${150 + i}`));
  });

  it('honors the before cursor and leaves the full snapshot unpaged when no page is requested', () => {
    setExternalSessionMessages('session-1', Array.from({ length: 30 }, (_, i) => message(`m${i}`)));

    const middle = getExternalLiveSessionSnapshot('session-1', { limit: 10, before: 'm20' });
    expect(middle?.inMemoryMessages.map(m => m.id)).toEqual(['m10', 'm11', 'm12', 'm13', 'm14', 'm15', 'm16', 'm17', 'm18', 'm19']);
    expect(middle).toMatchObject({ totalCount: 30, hasMoreBefore: true });

    const full = getExternalLiveSessionSnapshot('session-1');
    expect(full?.inMemoryMessages).toHaveLength(30);
    expect(full?.totalCount).toBeUndefined();
  });

  it('does not claim a complete transcript for a session whose history was never loaded', () => {
    setExternalSessionMessages('other-session', [message('m0')]);
    bindExternalSessionContext({ sessionId: 'session-1', workspacePath: '/workspace', scenario: { type: 'desktop' } });

    const snapshot = getExternalLiveSessionSnapshot('session-1', { limit: 10 });

    expect(snapshot?.transcriptComplete).toBe(false);
    expect(snapshot?.inMemoryMessages).toEqual([]);
    expect(snapshot?.totalCount).toBeUndefined();
  });
});
