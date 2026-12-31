import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

type SessionStoreModule = typeof import('../SessionStore');

let home: string;
let originalHome: string | undefined;
let originalUserProfile: string | undefined;
let store: SessionStoreModule;

beforeAll(async () => {
  home = mkdtempSync(join(tmpdir(), 'hamuna-session-metadata-patch-'));
  originalHome = process.env.HOME;
  originalUserProfile = process.env.USERPROFILE;
  process.env.HOME = home;
  process.env.USERPROFILE = home;
  vi.resetModules();
  store = await import('../SessionStore');
});

afterAll(() => {
  if (originalHome === undefined) delete process.env.HOME;
  else process.env.HOME = originalHome;
  if (originalUserProfile === undefined) delete process.env.USERPROFILE;
  else process.env.USERPROFILE = originalUserProfile;
  rmSync(home, { recursive: true, force: true });
});

describe('saveSessionMessages metadataPatch', () => {
  it('commits stats and metadata patch in the same sessions.json write', async () => {
    const metadata = await store.createSession('/tmp/patch-append-workspace');
    const message = {
      id: 'm-1',
      role: 'user' as const,
      content: 'hello',
      timestamp: '2026-07-17T00:00:00.000Z',
    };
    const activityAt = new Date(Date.now() + 60_000).toISOString();

    const result = await store.saveSessionMessages(metadata.id, [message], {
      metadataPatch: { lastMessagePreview: 'hello', lastActiveAt: activityAt },
    });

    expect(result).toMatchObject({ ok: true, action: 'appended' });
    const persisted = store.getSessionMetadata(metadata.id);
    expect(persisted?.lastMessagePreview).toBe('hello');
    expect(persisted?.lastActiveAt).toBe(activityAt);
    expect(persisted?.stats?.messageCount).toBe(1);
  });

  it('still applies the patch on a noop save and keeps lastActiveAt monotonic', async () => {
    const metadata = await store.createSession('/tmp/patch-noop-workspace');
    const message = {
      id: 'm-1',
      role: 'user' as const,
      content: 'first',
      timestamp: '2026-07-17T00:00:00.000Z',
    };
    const activityAt = new Date(Date.now() + 60_000).toISOString();
    await store.saveSessionMessages(metadata.id, [message], {
      metadataPatch: { lastActiveAt: activityAt },
    });

    const noop = await store.saveSessionMessages(metadata.id, [message], {
      metadataPatch: {
        lastMessagePreview: 'first',
        lastActiveAt: new Date(Date.now() - 60_000).toISOString(),
      },
    });

    expect(noop).toMatchObject({ ok: true, action: 'noop' });
    const persisted = store.getSessionMetadata(metadata.id);
    expect(persisted?.lastMessagePreview).toBe('first');
    expect(persisted?.lastActiveAt).toBe(activityAt);
  });
});
