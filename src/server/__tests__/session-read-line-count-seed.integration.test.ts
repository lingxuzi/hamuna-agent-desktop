/**
 * Reading a session JSONL must leave SessionStore's line-count cache accurate
 * (non-empty line count). saveSessionMessages trusts that cache as the
 * on-disk cursor: if a full read under-seeds it, the next persist re-appends
 * messages that are already on disk (duplicate ids in the JSONL).
 */
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

type SessionStoreModule = typeof import('../SessionStore');

let home: string;
let store: SessionStoreModule;
let originalHome: string | undefined;

beforeAll(async () => {
  home = mkdtempSync(join(tmpdir(), 'hamuna-linecount-seed-'));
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

describe('full JSONL read seeds the line-count cache', () => {
  it('appends only the new tail after an async read of a file with blank lines', async () => {
    const created = await store.createSession('/tmp/workspace-seed', undefined);
    const file = join(home, '.hamuna', 'sessions', `${created.id}.jsonl`);

    const m1 = msg('1');
    const m2 = msg('2');
    writeFileSync(file, `${JSON.stringify(m1)}\n\n${JSON.stringify(m2)}\n`, 'utf-8');

    const loaded = await store.getSessionDataAsync(created.id);
    expect(loaded?.messages.map(m => m.id)).toEqual(['1', '2']);

    const m3 = msg('3');
    const result = await store.saveSessionMessages(created.id, [...loaded!.messages, m3]);
    expect(result).toMatchObject({ ok: true, action: 'appended', count: 1 });

    const ids = readFileSync(file, 'utf-8')
      .split('\n')
      .filter(line => line.trim())
      .map(line => (JSON.parse(line) as { id: string }).id);
    expect(ids).toEqual(['1', '2', '3']);
  });
});
