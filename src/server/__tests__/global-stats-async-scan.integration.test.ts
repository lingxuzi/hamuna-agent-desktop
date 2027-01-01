/**
 * `/api/global-stats` scans every session JSONL; the async fold must produce
 * exactly the same totals as the synchronous one while yielding to the event
 * loop between lines (a 160MB sessions dir used to block the sidecar ~120-370ms).
 */
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';

type SessionStoreModule = typeof import('../SessionStore');
type UsageStatsModule = typeof import('../utils/usage-stats');

let home: string;
let store: SessionStoreModule;
let usage: UsageStatsModule;
let originalHome: string | undefined;

beforeAll(async () => {
  home = mkdtempSync(join(tmpdir(), 'hamuna-global-stats-'));
  originalHome = process.env.HOME;
  process.env.HOME = home;
  vi.resetModules();
  store = await import('../SessionStore');
  usage = await import('../utils/usage-stats');
});

afterAll(() => {
  process.env.HOME = originalHome;
  rmSync(home, { recursive: true, force: true });
});

describe('async global-usage fold parity', () => {
  it('matches the synchronous fold on a JSONL session with large assistant rows', async () => {
    const created = await store.createSession('/tmp/workspace-stats', undefined);
    const file = join(home, '.hamuna', 'sessions', `${created.id}.jsonl`);
    const rows = [
      { id: 'u1', role: 'user', content: 'hello', timestamp: '2026-07-10T00:00:00.000Z' },
      {
        id: 'a1',
        role: 'assistant',
        content: `x${'a'.repeat(70_000)}`,
        timestamp: '2026-07-10T00:00:01.000Z',
        usage: { inputTokens: 100, outputTokens: 20, model: 'model-a' },
      },
      {
        id: 'a2',
        role: 'assistant',
        content: 'short',
        timestamp: '2026-07-10T00:00:02.000Z',
        usage: { inputTokens: 5, outputTokens: 1, model: 'model-b' },
      },
    ];
    writeFileSync(file, `${rows.map(r => JSON.stringify(r)).join('\n')}\n`, 'utf-8');

    const syncScan = usage.createGlobalUsageSessionScan(0);
    store.foldGlobalUsageStatsFromMetadata(syncScan, created);
    const asyncScan = usage.createGlobalUsageSessionScan(0);
    await store.foldGlobalUsageStatsFromMetadataAsync(asyncScan, created);

    const syncStats = syncScan.finish();
    expect(syncStats).toEqual(asyncScan.finish());
    expect(syncStats.summary.totalInputTokens).toBe(105);
    expect(syncStats.summary.totalOutputTokens).toBe(21);
  });
});

describe('async session detailed-stats fold parity', () => {
  it('matches buildSessionDetailedUsageStats over a JSONL session with large assistant rows', async () => {
    const created = await store.createSession('/tmp/workspace-stats', undefined);
    const file = join(home, '.hamuna', 'sessions', `${created.id}.jsonl`);
    const rows = [
      { id: 'u1', role: 'user', content: 'hello', timestamp: '2026-07-10T00:00:00.000Z' },
      {
        id: 'a1',
        role: 'assistant',
        content: `x${'a'.repeat(70_000)}`,
        timestamp: '2026-07-10T00:00:01.000Z',
        usage: { inputTokens: 100, outputTokens: 20, model: 'model-a' },
        toolCount: 4,
        durationMs: 900,
      },
      {
        id: 'a2',
        role: 'assistant',
        content: 'short',
        timestamp: '2026-07-10T00:00:02.000Z',
        usage: { inputTokens: 5, outputTokens: 1, model: 'model-b' },
        toolCount: 0,
        durationMs: 12,
      },
    ];
    writeFileSync(file, `${rows.map(r => JSON.stringify(r)).join('\n')}\n`, 'utf-8');

    const full = await store.getSessionDataAsync(created.id);
    const expected = usage.buildSessionDetailedUsageStats(full!);
    const scan = usage.createSessionDetailedUsageScan(created.origin, created.providerId);
    await store.foldSessionDetailedStatsFromMetadataAsync(scan, created);

    expect(scan.finish()).toEqual(expected);
    expect(expected.details.map(d => [d.model, d.toolCount, d.durationMs])).toEqual([
      ['model-a', 4, 900],
      ['model-b', 0, 12],
    ]);
  });
});

describe('streamed JSONL line assembly', () => {
  it('keeps rows intact when a single line spans several 1MB read chunks', async () => {
    const created = await store.createSession('/tmp/workspace-stats', undefined);
    const file = join(home, '.hamuna', 'sessions', `${created.id}.jsonl`);
    const rows = [
      { id: 'u1', role: 'user', content: `head ${'z'.repeat(1_800_000)}`, timestamp: '2026-07-10T00:00:00.000Z' },
      {
        id: 'a1',
        role: 'assistant',
        content: 'y'.repeat(2_400_000),
        timestamp: '2026-07-10T00:00:01.000Z',
        usage: { inputTokens: 11, outputTokens: 7, model: 'model-a' },
      },
      { id: 'u2', role: 'user', content: 'tail question', timestamp: '2026-07-10T00:00:02.000Z' },
    ];
    writeFileSync(file, `${rows.map(r => JSON.stringify(r)).join('\n')}\n`, 'utf-8');

    const full = await store.getSessionDataAsync(created.id);
    const expected = usage.buildSessionDetailedUsageStats(full!);
    const scan = usage.createSessionDetailedUsageScan(created.origin, created.providerId);
    await store.foldSessionDetailedStatsFromMetadataAsync(scan, created);

    expect(scan.finish()).toEqual(expected);
    expect(expected.summary).toMatchObject({ turnCount: 2, totalInputTokens: 11, totalOutputTokens: 7 });
    expect(expected.details[0].turnTrigger.startsWith('head zzz')).toBe(true);
  });
});
