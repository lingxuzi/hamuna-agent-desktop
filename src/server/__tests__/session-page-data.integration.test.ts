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

describe('JSONL point reads (head/tail)', () => {
  it('finds the first user message from the head even when an earlier line spans chunks', async () => {
    const created = await store.createSession('/tmp/workspace-point', undefined);
    const file = join(home, '.hamuna', 'sessions', `${created.id}.jsonl`);
    const lines = [
      JSON.stringify({ ...msg('assistant-0'), role: 'assistant', content: 'a'.repeat(200_000) }),
      '',
      JSON.stringify({ ...msg('user-1'), role: 'user', content: 'first real ask' }),
      JSON.stringify({ ...msg('user-2'), role: 'user', content: 'second ask' }),
    ];
    writeFileSync(file, `${lines.join('\n')}\n`, 'utf8');

    expect(store.getFirstUserMessageContent(created.id)).toBe('first real ask');
    expect(store.sessionHasUserMessages(created.id)).toBe(true);
  });

  it('returns empty / false when there is no user message', async () => {
    const created = await store.createSession('/tmp/workspace-point', undefined);
    const file = join(home, '.hamuna', 'sessions', `${created.id}.jsonl`);
    writeFileSync(
      file,
      `${JSON.stringify({ ...msg('a1'), role: 'assistant', content: 'only assistant' })}\n`,
      'utf8',
    );

    expect(store.getFirstUserMessageContent(created.id)).toBe('');
    expect(store.sessionHasUserMessages(created.id)).toBe(false);
    expect(store.getLatestAssistantMessage(created.id)?.id).toBe('a1');
  });

  it('finds the latest assistant message from the tail across multi-chunk lines without trailing newline', async () => {
    const created = await store.createSession('/tmp/workspace-point', undefined);
    const file = join(home, '.hamuna', 'sessions', `${created.id}.jsonl`);
    const lines = [
      JSON.stringify({ ...msg('a1'), role: 'assistant', content: 'old answer' }),
      JSON.stringify({ ...msg('u1'), role: 'user', content: 'z'.repeat(200_000) }),
      JSON.stringify({ ...msg('a2'), role: 'assistant', content: 'latest answer' }),
      JSON.stringify({ ...msg('u2'), role: 'user', content: 'trailing user' }),
    ];
    writeFileSync(file, lines.join('\n'), 'utf8');

    expect(store.getLatestAssistantMessage(created.id)).toMatchObject({
      id: 'a2',
      content: 'latest answer',
    });
  });

  it('lists transcript ids from prefixes and falls back to full parse when id is not first', async () => {
    const created = await store.createSession('/tmp/workspace-point', undefined);
    const file = join(home, '.hamuna', 'sessions', `${created.id}.jsonl`);
    const lines = [
      JSON.stringify({ ...msg('a1'), role: 'assistant', content: 'x'.repeat(200_000) }),
      JSON.stringify({ ...msg('u1'), role: 'user', content: 'hi' }),
      JSON.stringify({
        role: 'assistant',
        content: 'id sits later',
        id: 'a2',
        timestamp: '2026-01-01T00:00:01.000Z',
      }),
    ];
    writeFileSync(file, `${lines.join('\n')}\n`, 'utf8');

    expect(store.getSessionMessageIds(created.id)).toEqual(['a1', 'u1', 'a2']);
    expect(store.getSessionMessageIds('unknown-session-id')).toEqual([]);
  });

  it('falls back to the legacy JSON file when no JSONL exists', async () => {
    const created = await store.createSession('/tmp/workspace-point', undefined);
    const legacyFile = join(home, '.hamuna', 'sessions', `${created.id}.json`);
    writeFileSync(
      legacyFile,
      JSON.stringify({
        messages: [
          { ...msg('u1'), role: 'user', content: 'legacy ask' },
          { ...msg('a1'), role: 'assistant', content: 'legacy answer' },
        ],
      }),
      'utf8',
    );

    expect(store.getFirstUserMessageContent(created.id)).toBe('legacy ask');
    expect(store.getLatestAssistantMessage(created.id)?.content).toBe('legacy answer');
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

describe('getSessionLastVisibleTurnPreviewAsync tail scan', () => {
  it('matches resolveLastVisibleTurnPreview over the full transcript', async () => {
    const created = await store.createSession('/tmp/workspace-preview', undefined);
    const file = join(home, '.hamuna', 'sessions', `${created.id}.jsonl`);
    const lines = [
      JSON.stringify({ ...msg('u1'), role: 'user', content: 'first ask' }),
      // Huge assistant row: the tail scan must skip it by role prefix, not parse it.
      JSON.stringify({ ...msg('a1'), role: 'assistant', content: 'x'.repeat(2_500_000) }),
      // Invisible user rows (local command output / session event) must not win.
      JSON.stringify({
        ...msg('u2'),
        role: 'user',
        content: '<system-reminder><LOCAL_COMMAND_OUTPUT>local</LOCAL_COMMAND_OUTPUT></system-reminder>',
      }),
      JSON.stringify({ ...msg('u3'), role: 'user', content: 'second ask' }),
      JSON.stringify({ ...msg('u4'), role: 'user', content: '<system-reminder><hamuna-session-event>evt</hamuna-session-event></system-reminder>' }),
    ];
    writeFileSync(file, `${lines.join('\n')}\n`, 'utf8');

    const full = await store.getSessionDataAsync(created.id);
    const expected = await import('../utils/session-message-preview').then(m => m.resolveLastVisibleTurnPreview(full!.messages));

    await expect(store.getSessionLastVisibleTurnPreviewAsync(created.id)).resolves.toEqual(expected);
    await expect(store.getSessionLastVisibleTurnPreviewAsync(created.id)).resolves.toEqual({
      found: true,
      preview: 'second ask',
    });
  });

  it('reports not found when only invisible user rows exist and falls back to legacy JSON', async () => {
    const created = await store.createSession('/tmp/workspace-preview', undefined);
    const file = join(home, '.hamuna', 'sessions', `${created.id}.jsonl`);
    writeFileSync(
      file,
      `${JSON.stringify({ ...msg('a1'), role: 'assistant', content: 'answer' })}\n`,
      'utf8',
    );
    await expect(store.getSessionLastVisibleTurnPreviewAsync(created.id)).resolves.toEqual({ found: false });

    const legacy = await store.createSession('/tmp/workspace-preview', undefined);
    writeFileSync(
      join(home, '.hamuna', 'sessions', `${legacy.id}.json`),
      JSON.stringify({ messages: [{ ...msg('u1'), role: 'user', content: 'legacy ask' }] }),
      'utf8',
    );
    await expect(store.getSessionLastVisibleTurnPreviewAsync(legacy.id)).resolves.toEqual({
      found: true,
      preview: 'legacy ask',
    });

    await expect(store.getSessionLastVisibleTurnPreviewAsync('unknown-session-id')).resolves.toBeNull();
  });
});
