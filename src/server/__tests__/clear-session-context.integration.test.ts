/**
 * clearSessionContext — scheduled single-session reuse (`clearContextBeforeRun`).
 *
 * The task keeps one app Session id, but each scheduled run must start from a
 * blank model context (like /clear). Clearing has to (a) keep the Session id so
 * the task center / renderer tab / SessionStore row stay bound, (b) write the
 * transcript JSONL empty, and (c) drop sdkSessionId / unifiedSession so a later
 * Sidecar restart cannot probe and resume the old SDK transcript.
 */
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

let home: string;
let originalHome: string | undefined;
let store: typeof import('../SessionStore');
let agent: typeof import('../agent-session');

const SID = '11111111-1111-4111-8111-111111111111';
const workspace = () => join(home, 'workspace');

beforeAll(async () => {
  home = mkdtempSync(join(tmpdir(), 'hamuna-clear-context-'));
  originalHome = process.env.HOME;
  process.env.HOME = home;
  vi.resetModules();
  store = await import('../SessionStore');
  agent = await import('../agent-session');

  await store.saveSessionMetadata({
    id: SID,
    agentDir: workspace(),
    title: 'Cron task',
    createdAt: '2026-01-01T00:00:00.000Z',
    lastActiveAt: '2026-01-01T00:00:00.000Z',
    cronTaskId: 'task-1',
  });
  await agent.initializeAgent(workspace(), null, SID, { preWarmDisabled: true });
  await store.updateSessionMetadata(SID, { sdkSessionId: 'sdk-old', unifiedSession: true });
  await store.saveSessionMessages(
    SID,
    [{ id: 'm1', role: 'user', content: 'old context', timestamp: '2026-01-01T00:00:00.000Z' }],
  );
});

afterAll(() => {
  process.env.HOME = originalHome;
  rmSync(home, { recursive: true, force: true });
});

describe('clearSessionContext', () => {
  it('refuses a session id that is not the active session', async () => {
    await expect(agent.clearSessionContext('not-active')).rejects.toThrow(/not the active session/);
  });

  it('wipes transcript and resume bindings while keeping the Session id and row', async () => {
    expect(store.getSessionData(SID)?.messages.length).toBe(1);

    await agent.clearSessionContext(SID);

    expect(agent.getSessionId()).toBe(SID);
    expect(agent.getMessages()).toHaveLength(0);
    expect(store.getSessionData(SID)?.messages ?? []).toHaveLength(0);

    const meta = store.getSessionMetadata(SID);
    expect(meta).not.toBeNull();
    expect(meta!.sdkSessionId).toBeUndefined();
    expect(meta!.unifiedSession).toBeUndefined();
    expect(meta!.cronTaskId).toBe('task-1');
  });
});
