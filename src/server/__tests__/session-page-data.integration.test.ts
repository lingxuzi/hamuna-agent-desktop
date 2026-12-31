import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

type SessionStoreModule = typeof import('../SessionStore');

let home: string;
let store: SessionStoreModule;
let originalHome: string | undefined;

beforeAll(async () => {
  home = mkdtempSync(join(tmpdir(), 'hamuna-session-page-'));
  originalHome = process.env.HOME;
  process.env.HOME = home;
  vi.resetModules();
  store = await import('../SessionStore');
});

afterAll(() => {
  process.env.HOME = originalHome;
  rmSync(home, { recursive: true, force: true });
});

function msg(id: string): import('../types/session').SessionMessage {
  return {
    id,
    role: 'user',
    content: `message ${id}`,
    timestamp: '2026-01-01T00:00:00.000Z',
  };
}

async function seedSession(messageCount: number): Promise<{ id: string; ids: string[] }> {
  const created = await store.createSession('/tmp/workspace-page', undefined);
  const file = join(home, '.hamuna', 'sessions', `${created.id}.jsonl`);
  const ids = Array.from({ length: messageCount }, (_, i) => `m${i}`);
  const lines = ids.map((id, i) => `${JSON.stringify(msg(id))}${i % 17 === 0 ? '\n' : ''}`);
  writeFileSync(file, `${lines.join('\n')}\n`, 'utf-8');
  return { id: created.id, ids };
}

describe('getSessionPageDataAsync tail pagination', () => {
  it('matches paginateMessageList semantics for the last page and before pages', async () => {
    const { id, ids } = await seedSession(250);

    const lastPage = await store.getSessionPageDataAsync(id, { limit: 100 });
    expect(lastPage?.messages.map(m => m.id)).toEqual(ids.slice(150));
    expect(lastPage).toMatchObject({ totalCount: 250, hasMoreBefore: true });

    const middlePage = await store.getSessionPageDataAsync(id, { limit: 100, before: 'm150' });
    expect(middlePage?.messages.map(m => m.id)).toEqual(ids.slice(50, 150));
    expect(middlePage).toMatchObject({ totalCount: 250, hasMoreBefore: true });

    const firstPage = await store.getSessionPageDataAsync(id, { limit: 100, before: 'm50' });
    expect(firstPage?.messages.map(m => m.id)).toEqual(ids.slice(0, 50));
    expect(firstPage).toMatchObject({ totalCount: 250, hasMoreBefore: false });
  });

  it('returns an empty page when before is unknown and the full page when limit exceeds count', async () => {
    const { id, ids } = await seedSession(30);

    const missing = await store.getSessionPageDataAsync(id, { limit: 10, before: 'nope' });
    expect(missing).toMatchObject({ messages: [], totalCount: 30, hasMoreBefore: false });

    const full = await store.getSessionPageDataAsync(id, { limit: 100 });
    expect(full?.messages.map(m => m.id)).toEqual(ids);
    expect(full).toMatchObject({ totalCount: 30, hasMoreBefore: false });
  });
});

describe('readMessagesFromJsonlAsync streaming', () => {
  it('parses lines that span 1MB chunks, blank lines, and a trailing line without newline', async () => {
    const file = join(home, '.hamuna', 'sessions', 'streaming-session.jsonl');
    const big = 'x'.repeat(2_500_000);
    const lines = [
      JSON.stringify({ ...msg('a'), content: big }),
      '',
      JSON.stringify(msg('b')),
      JSON.stringify(msg('c')),
    ];
    // Last line deliberately has no trailing newline.
    writeFileSync(file, lines.join('\n'), 'utf-8');

    const messages = await store.readMessagesFromJsonlAsync(file, 'streaming-session');
    expect(messages.map(m => m.id)).toEqual(['a', 'b', 'c']);
    expect(messages[0].content.length).toBe(2_500_000);
  });
});

describe('getSessionMessagesSinceAsync tail scan', () => {
  it('returns only messages after the baseline and reports a lost baseline', async () => {
    const { id, ids } = await seedSession(40);

    const middle = await store.getSessionMessagesSinceAsync(id, 'm10');
    expect(middle?.baselineFound).toBe(true);
    expect(middle?.messages.map(m => m.id)).toEqual(ids.slice(11));

    const atEnd = await store.getSessionMessagesSinceAsync(id, 'm39');
    expect(atEnd).toMatchObject({ baselineFound: true, messages: [] });

    const missing = await store.getSessionMessagesSinceAsync(id, 'nope');
    expect(missing).toMatchObject({ baselineFound: false, messages: [] });

    await expect(store.getSessionMessagesSinceAsync('unknown-session-id', 'm0')).resolves.toBeNull();
  });
});
