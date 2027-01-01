import { describe, expect, it } from 'vitest';

import type { SessionData, SessionMessage } from '../types/session';
import {
  addMessageUsageToByModel,
  aggregateGlobalUsageStats,
  buildSessionDetailedUsageStats,
  createGlobalUsageSessionScan,
  createSessionDetailedUsageScan,
  foldSessionDetailedStatsRow,
  foldUsageStatsRow,
  type UsageByModel,
} from './usage-stats';

function session(
  id: string,
  messages: SessionMessage[],
  options: Partial<SessionData> = {},
): SessionData {
  return {
    id,
    agentDir: '/tmp/workspace',
    title: id,
    createdAt: '2026-07-01T00:00:00.000Z',
    lastActiveAt: '2026-07-01T00:00:00.000Z',
    messages,
    ...options,
  };
}

function message(
  id: string,
  role: 'user' | 'assistant',
  content: string,
  timestamp: string,
  extra: Partial<SessionMessage> = {},
): SessionMessage {
  return { id, role, content, timestamp, ...extra };
}

describe('usage stats provider-qualified model aggregation', () => {
  it('keeps the same model id separate for different providers', () => {
    const byModel: UsageByModel = {};

    addMessageUsageToByModel(byModel, {
      usage: {
        inputTokens: 10,
        outputTokens: 2,
        model: 'deepseek-v4-flash',
      },
    }, 'deepseek');
    addMessageUsageToByModel(byModel, {
      usage: {
        inputTokens: 20,
        outputTokens: 4,
        model: 'deepseek-v4-flash',
      },
    }, 'sensenova');

    expect(Object.values(byModel)).toEqual([
      expect.objectContaining({
        providerId: 'deepseek',
        model: 'deepseek-v4-flash',
        inputTokens: 10,
        outputTokens: 2,
        count: 1,
      }),
      expect.objectContaining({
        providerId: 'sensenova',
        model: 'deepseek-v4-flash',
        inputTokens: 20,
        outputTokens: 4,
        count: 1,
      }),
    ]);
  });

  it('prefers per-message provider identity over session fallback', () => {
    const byModel: UsageByModel = {};

    addMessageUsageToByModel(byModel, {
      usage: {
        inputTokens: 8,
        outputTokens: 1,
        providerId: 'turn-provider',
        modelUsage: {
          'deepseek-v4-flash': {
            inputTokens: 8,
            outputTokens: 1,
          },
        },
      },
    }, 'session-provider');

    expect(Object.values(byModel)).toEqual([
      expect.objectContaining({
        providerId: 'turn-provider',
        model: 'deepseek-v4-flash',
        inputTokens: 8,
        outputTokens: 1,
        count: 1,
      }),
    ]);
  });
});

describe('aggregateGlobalUsageStats', () => {
  const cutoff = Date.parse('2026-07-10T00:00:00.000Z');

  it('uses exact message timestamps instead of session lastActiveAt', () => {
    const stats = aggregateGlobalUsageStats([
      session('stale-meta', [
        message('u1', 'user', 'inside range', '2026-07-10T00:00:00.000Z'),
        message('a1', 'assistant', 'answer', '2026-07-10T00:00:00.001Z', {
          usage: { inputTokens: 10, outputTokens: 2, model: 'model-a' },
        }),
      ], { lastActiveAt: '2020-01-01T00:00:00.000Z' }),
      session('recent-meta-old-rows', [
        message('u2', 'user', 'outside range', '2026-07-09T23:59:59.999Z'),
      ], { lastActiveAt: '2026-07-15T00:00:00.000Z' }),
    ], cutoff);

    expect(stats.summary).toMatchObject({
      totalSessions: 1,
      turnCount: 1,
      humanQueryCount: 1,
      totalInputTokens: 10,
      totalOutputTokens: 2,
    });
    expect(stats.daily).toHaveLength(1);
    expect(stats.daily[0]).toMatchObject({ turnCount: 1, humanQueryCount: 1 });
    expect(Object.values(stats.byModel)[0]).toMatchObject({ model: 'model-a', count: 1 });
  });

  it('separates all turns from human queries', () => {
    const stats = aggregateGlobalUsageStats([
      session('human', [
        message('human-user', 'user', 'hello', '2026-07-11T00:00:00.000Z'),
      ], { origin: { kind: 'desktop', surface: 'launcher_input' } }),
      session('space', [
        message(
          'space-user',
          'user',
          '<system-reminder><hamuna-space-issue>secret</hamuna-space-issue></system-reminder>Visible issue update',
          '2026-07-11T00:00:01.000Z',
        ),
      ], { origin: { kind: 'registered-agent', surface: 'space_issue_delivery', context: { spaceId: 'space-1', registeredAgentId: 'ra-1' } } }),
    ], cutoff);

    expect(stats.summary).toMatchObject({
      totalSessions: 2,
      turnCount: 2,
      humanQueryCount: 1,
    });
    expect(stats.daily[0]).toMatchObject({ turnCount: 2, humanQueryCount: 1 });
  });
});

describe('createGlobalUsageSessionScan (JSONL byte scan)', () => {
  const cutoff = Date.parse('2026-07-10T00:00:00.000Z');

  function scanLines(lines: string[], origin: SessionData['origin'], providerId?: string) {
    const scan = createGlobalUsageSessionScan(cutoff);
    const buf = Buffer.from(lines.join('\n') + '\n', 'utf8');
    scan.begin();
    for (const line of lines) {
      const start = buf.indexOf(Buffer.from(line, 'utf8'));
      if (start < 0) throw new Error('line not found in buffer');
      foldUsageStatsRow(scan, buf, start, start + Buffer.byteLength(line), origin, providerId);
    }
    scan.end();
    return scan.finish();
  }

  it('equals aggregateGlobalUsageStats for serializer-ordered assistant rows, huge content, and fallback rows', () => {
    const huge = 'x'.repeat(200_000);
    const messages = [
      message('u1', 'user', 'first question', '2026-07-11T00:00:00.000Z'),
      message('a1', 'assistant', huge, '2026-07-11T00:00:01.000Z', {
        usage: { inputTokens: 100, outputTokens: 20, model: 'model-a', providerId: 'p1', modelUsage: { 'model-a': { inputTokens: 100, outputTokens: 20 } } },
        toolCount: 3,
        durationMs: 1200,
      }),
      // Content itself contains the literal "usage" token — must not fool the byte search.
      message('a2', 'assistant', 'mentions "usage" and {"usage":{"inputTokens":999}} in text', '2026-07-11T00:00:02.000Z', {
        usage: { inputTokens: 10, outputTokens: 2, model: 'model-a' },
      }),
      // Outside the cutoff window — must not count.
      message('u2', 'user', 'old question', '2026-07-01T00:00:00.000Z'),
      message('a3', 'assistant', 'old answer', '2026-07-01T00:00:01.000Z', {
        usage: { inputTokens: 5, outputTokens: 1, model: 'model-a' },
      }),
      // User row that isn't tiny-prefix-shaped — exercises the full JSON.parse fallback.
      message('u3', 'user', 'second question', '2026-07-12T00:00:00.000Z', { attachments: [{ id: 'a1', name: 'a.png', mimeType: 'image/png', path: 'a.png' }] }),
      message('a4', 'assistant', 'second answer', '2026-07-12T00:00:01.000Z', {
        usage: { inputTokens: 7, outputTokens: 3, model: 'model-b' },
      }),
    ];
    const origin: SessionData['origin'] = { kind: 'desktop', surface: 'launcher_input' };

    const expected = aggregateGlobalUsageStats([session('s1', messages, { origin, providerId: 'session-provider' })], cutoff);

    // Real JSONL rows are JSON.stringify of each message; the assistant row key
    // order (content before usage) matches what the serializer emits.
    const assistantLines = [...messages]
      .map((msg) => {
        const { id, role, content, timestamp, ...rest } = msg;
        return JSON.stringify({ id, role, content, timestamp, ...rest });
      });
    const actual = scanLines(assistantLines, origin, 'session-provider');

    expect(actual).toEqual(expected);
  });
});

describe('buildSessionDetailedUsageStats', () => {
  it('never exposes hidden reminder payload and preserves visible or attachment triggers', () => {
    const stats = buildSessionDetailedUsageStats(session('space', [
      message(
        'hidden-user',
        'user',
        '<system-reminder><hamuna-space-issue>secret issue instructions</hamuna-space-issue></system-reminder>',
        '2026-07-11T00:00:00.000Z',
      ),
      message('hidden-answer', 'assistant', 'done', '2026-07-11T00:00:01.000Z', {
        usage: { inputTokens: 4, outputTokens: 1, model: 'model-a' },
      }),
      message('attachment-user', 'user', '', '2026-07-11T00:00:02.000Z', {
        attachments: [{ id: 'a1', name: 'diagram.png', mimeType: 'image/png', path: 'diagram.png' }],
      }),
      message('attachment-answer', 'assistant', 'described', '2026-07-11T00:00:03.000Z', {
        usage: { inputTokens: 5, outputTokens: 2, model: 'model-a' },
      }),
      message(
        'visible-space-user',
        'user',
        '<system-reminder><hamuna-space-issue>more secrets</hamuna-space-issue></system-reminder>Visible issue update',
        '2026-07-11T00:00:04.000Z',
      ),
      message('visible-answer', 'assistant', 'updated', '2026-07-11T00:00:05.000Z', {
        usage: { inputTokens: 6, outputTokens: 3, model: 'model-a' },
      }),
    ], { origin: { kind: 'registered-agent', surface: 'space_issue_delivery', context: { spaceId: 'space-1', registeredAgentId: 'ra-1' } } }));

    expect(stats.summary).toMatchObject({ turnCount: 3, humanQueryCount: 0 });
    expect(stats.details.map(detail => detail.turnTrigger)).toEqual([
      '',
      '📎 diagram.png',
      'Visible issue update',
    ]);
    expect(JSON.stringify(stats)).not.toContain('secret issue instructions');
    expect(JSON.stringify(stats)).not.toContain('more secrets');
  });
});

describe('createSessionDetailedUsageScan (JSONL byte scan)', () => {
  it('equals buildSessionDetailedUsageStats for serializer-ordered rows, huge content, and fallback rows', () => {
    const huge = 'x'.repeat(200_000);
    const messages = [
      message('u1', 'user', 'first question', '2026-07-11T00:00:00.000Z'),
      message('a1', 'assistant', huge, '2026-07-11T00:00:01.000Z', {
        usage: { inputTokens: 100, outputTokens: 20, model: 'model-a', providerId: 'p1' },
        toolCount: 3,
        durationMs: 1200,
      }),
      message('a2', 'assistant', 'mentions "usage" and {"usage":{"inputTokens":999}} in text', '2026-07-11T00:00:02.000Z', {
        usage: { inputTokens: 10, outputTokens: 2, model: 'model-a' },
        toolCount: 1,
        durationMs: 42,
      }),
      message('u2', 'user', '', '2026-07-11T00:00:03.000Z', {
        attachments: [{ id: 'a1', name: 'diagram.png', mimeType: 'image/png', path: 'diagram.png' }],
      }),
      // Non-serializer key order (usage before content) — exercises the full-parse fallback.
      { role: 'assistant', usage: { inputTokens: 7, outputTokens: 3, model: 'model-b' }, content: 'reordered', id: 'a3', timestamp: '2026-07-11T00:00:04.000Z' } as SessionMessage,
    ];
    const origin: SessionData['origin'] = { kind: 'desktop', surface: 'launcher_input' };
    const expected = buildSessionDetailedUsageStats(session('s1', messages, { origin, providerId: 'session-provider' }));

    const rawLines = messages.map((msg) => {
      const { id, role, content, timestamp, ...rest } = msg;
      if (msg.id === 'a3') return JSON.stringify(msg);
      return JSON.stringify({ id, role, content, timestamp, ...rest });
    });
    const buf = Buffer.from(rawLines.join('\n') + '\n', 'utf8');
    const scan = createSessionDetailedUsageScan(origin, 'session-provider');
    let start = 0;
    for (const line of rawLines) {
      const end = start + Buffer.byteLength(line);
      foldSessionDetailedStatsRow(scan, buf, start, end);
      start = end + 1;
    }

    expect(scan.finish()).toEqual(expected);
    expect(expected.details.map(d => [d.turnTrigger, d.model, d.toolCount, d.durationMs])).toEqual([
      ['first question', 'model-a', 3, 1200],
      ['first question', 'model-a', 1, 42],
      ['📎 diagram.png', 'model-b', undefined, undefined],
    ]);
  });
});
