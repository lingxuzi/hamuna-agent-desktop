/**
 * getAllSessionMetadata / getSessionMetadata cache the parsed sessions.json
 * keyed on file identity. Two invariants must hold:
 *   1. Callers mutating a returned metadata object must NOT poison the cache
 *      for the next reader.
 *   2. A write performed outside this process (rename/replace by another
 *      sidecar) must be observed on the next read.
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
  home = mkdtempSync(join(tmpdir(), 'hamuna-metadata-cache-'));
  originalHome = process.env.HOME;
  process.env.HOME = home;
  vi.resetModules();
  store = await import('../SessionStore');
});

afterAll(() => {
  process.env.HOME = originalHome;
  rmSync(home, { recursive: true, force: true });
});

describe('sessions.json read cache', () => {
  it('does not let caller mutations leak into cached metadata', async () => {
    const created = await store.createSession('/tmp/workspace-cache', undefined);
    const first = store.getSessionMetadata(created.id);
    expect(first).not.toBeNull();
    first!.title = 'mutated-by-caller';
    first!.forkFrom = { sourceSessionId: 'x' };

    const second = store.getSessionMetadata(created.id);
    expect(second?.title).not.toBe('mutated-by-caller');
    expect(second?.forkFrom).toBeUndefined();

    const listed = store.getAllSessionMetadata();
    listed.length = 0;
    expect(store.getAllSessionMetadata().some(s => s.id === created.id)).toBe(true);
  });

  it('observes an external rewrite of sessions.json', async () => {
    const created = await store.createSession('/tmp/workspace-cache-ext', undefined);
    expect(store.getSessionMetadata(created.id)?.title).not.toBe('external-title');

    const indexPath = join(home, '.hamuna', 'sessions.json');
    const entries = JSON.parse(readFileSync(indexPath, 'utf-8')) as Array<Record<string, unknown>>;
    const target = entries.find(entry => entry.id === created.id);
    expect(target).toBeDefined();
    target!.title = 'external-title';
    writeFileSync(indexPath, JSON.stringify(entries), 'utf-8');

    expect(store.getSessionMetadata(created.id)?.title).toBe('external-title');
  });

  it('reflects its own metadata updates on the next read', async () => {
    const created = await store.createSession('/tmp/workspace-cache-update', undefined);
    expect(store.getSessionMetadata(created.id)?.title).not.toBe('updated-title');

    await store.updateSessionMetadata(created.id, { title: 'updated-title' });

    expect(store.getSessionMetadata(created.id)?.title).toBe('updated-title');
  });
});
