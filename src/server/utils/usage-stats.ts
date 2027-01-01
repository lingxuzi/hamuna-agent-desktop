import type { MessageUsage, SessionData, SessionMessage } from '../types/session';
import { isHumanUserMessage, resolveVisibleUserTurnText } from './session-message-preview';

export interface UsageByModelEntry {
  inputTokens: number;
  outputTokens: number;
  cacheReadTokens: number;
  cacheCreationTokens: number;
  count: number;
  model: string;
  providerId?: string;
}

export type UsageByModel = Record<string, UsageByModelEntry>;

export interface UsageStatsSummary {
  turnCount: number;
  humanQueryCount: number;
  totalInputTokens: number;
  totalOutputTokens: number;
  totalCacheReadTokens: number;
  totalCacheCreationTokens: number;
}

export interface GlobalUsageStats {
  summary: UsageStatsSummary & { totalSessions: number };
  daily: Array<{
    date: string;
    turnCount: number;
    humanQueryCount: number;
    inputTokens: number;
    outputTokens: number;
  }>;
  byModel: UsageByModel;
}

export interface SessionDetailedUsageStats {
  summary: UsageStatsSummary;
  byModel: UsageByModel;
  details: Array<{
    turnTrigger: string;
    model?: string;
    inputTokens: number;
    outputTokens: number;
    cacheReadTokens?: number;
    cacheCreationTokens?: number;
    toolCount?: number;
    durationMs?: number;
  }>;
}

function usageModelKey(model: string, providerId?: string): string {
  return providerId ? JSON.stringify([providerId, model]) : model;
}

function usageProviderId(usage: MessageUsage, fallbackProviderId?: string): string | undefined {
  const providerId = usage.providerId ?? fallbackProviderId;
  return typeof providerId === 'string' && providerId.trim() ? providerId : undefined;
}

export function addUsageToByModel(
  byModel: UsageByModel,
  model: string,
  stats: {
    inputTokens?: number;
    outputTokens?: number;
    cacheReadTokens?: number;
    cacheCreationTokens?: number;
  },
  providerId?: string,
): void {
  const key = usageModelKey(model, providerId);
  if (!byModel[key]) {
    byModel[key] = {
      inputTokens: 0,
      outputTokens: 0,
      cacheReadTokens: 0,
      cacheCreationTokens: 0,
      count: 0,
      model,
      ...(providerId ? { providerId } : {}),
    };
  }
  byModel[key].inputTokens += stats.inputTokens ?? 0;
  byModel[key].outputTokens += stats.outputTokens ?? 0;
  byModel[key].cacheReadTokens += stats.cacheReadTokens ?? 0;
  byModel[key].cacheCreationTokens += stats.cacheCreationTokens ?? 0;
  byModel[key].count++;
}

export function addMessageUsageToByModel(
  byModel: UsageByModel,
  message: Pick<SessionMessage, 'usage'>,
  fallbackProviderId?: string,
): void {
  const usage = message.usage;
  if (!usage) return;

  const providerId = usageProviderId(usage, fallbackProviderId);
  if (usage.modelUsage && Object.keys(usage.modelUsage).length > 0) {
    for (const [model, stats] of Object.entries(usage.modelUsage)) {
      addUsageToByModel(byModel, model, stats, providerId);
    }
    return;
  }

  addUsageToByModel(byModel, usage.model || 'unknown', usage, providerId);
}

function localDateKey(timestampMs: number): string {
  const date = new Date(timestampMs);
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function emptySummary(): UsageStatsSummary {
  return {
    turnCount: 0,
    humanQueryCount: 0,
    totalInputTokens: 0,
    totalOutputTokens: 0,
    totalCacheReadTokens: 0,
    totalCacheCreationTokens: 0,
  };
}

class GlobalUsageAccumulator {
  readonly summary: GlobalUsageStats['summary'] = { ...emptySummary(), totalSessions: 0 };
  readonly dailyMap = new Map<string, GlobalUsageStats['daily'][number]>();
  readonly byModel: UsageByModel = {};
  private sessionHasInRangeMessage = false;
  private readonly cutoffMs: number;

  constructor(cutoffMs: number) {
    this.cutoffMs = cutoffMs;
  }

  beginSession(): void {
    this.sessionHasInRangeMessage = false;
  }

  private dailyFor(timestampMs: number): GlobalUsageStats['daily'][number] {
    this.sessionHasInRangeMessage = true;
    const date = localDateKey(timestampMs);
    let daily = this.dailyMap.get(date);
    if (!daily) {
      daily = { date, turnCount: 0, humanQueryCount: 0, inputTokens: 0, outputTokens: 0 };
      this.dailyMap.set(date, daily);
    }
    return daily;
  }

  private sumUsage(usage: MessageUsage, daily: GlobalUsageStats['daily'][number]): void {
    this.summary.totalInputTokens += usage.inputTokens ?? 0;
    this.summary.totalOutputTokens += usage.outputTokens ?? 0;
    this.summary.totalCacheReadTokens += usage.cacheReadTokens ?? 0;
    this.summary.totalCacheCreationTokens += usage.cacheCreationTokens ?? 0;
    daily.inputTokens += usage.inputTokens ?? 0;
    daily.outputTokens += usage.outputTokens ?? 0;
  }

  /** Fold one message row; `origin` is the owning session's origin (human-query classifier). */
  addMessage(
    message: Pick<SessionMessage, 'role' | 'content' | 'attachments' | 'usage' | 'timestamp'>,
    origin: SessionData['origin'],
    fallbackProviderId: string | undefined,
  ): void {
    const timestampMs = Date.parse(message.timestamp);
    if (!Number.isFinite(timestampMs) || timestampMs < this.cutoffMs) return;

    const daily = this.dailyFor(timestampMs);
    if (message.role === 'user') {
      this.summary.turnCount++;
      daily.turnCount++;
      if (isHumanUserMessage(message, origin)) {
        this.summary.humanQueryCount++;
        daily.humanQueryCount++;
      }
      return;
    }

    const usage = message.usage;
    if (!usage) return;
    this.sumUsage(usage, daily);
    addMessageUsageToByModel(this.byModel, { usage }, fallbackProviderId);
  }

  /**
   * Fold one assistant row from a raw JSONL scan, where only the `usage`
   * object and the timestamp were decoded (the `content` blob was skipped).
   * The role/usage gate is the caller's responsibility.
   */
  addAssistantUsage(
    usage: MessageUsage,
    timestamp: string,
    fallbackProviderId: string | undefined,
  ): void {
    const timestampMs = Date.parse(timestamp);
    if (!Number.isFinite(timestampMs) || timestampMs < this.cutoffMs) return;
    const daily = this.dailyFor(timestampMs);
    this.sumUsage(usage, daily);
    addMessageUsageToByModel(this.byModel, { usage }, fallbackProviderId);
  }

  endSession(): void {
    if (this.sessionHasInRangeMessage) this.summary.totalSessions++;
  }

  finish(): GlobalUsageStats {
    return {
      summary: this.summary,
      daily: [...this.dailyMap.values()].sort((a, b) => a.date.localeCompare(b.date)),
      byModel: this.byModel,
    };
  }
}

export function aggregateGlobalUsageStats(
  sessions: readonly SessionData[],
  cutoffMs: number,
): GlobalUsageStats {
  const accumulator = new GlobalUsageAccumulator(cutoffMs);
  for (const session of sessions) {
    accumulator.beginSession();
    for (const message of session.messages) {
      accumulator.addMessage(message, session.origin, session.providerId);
    }
    accumulator.endSession();
  }
  return accumulator.finish();
}

/**
 * Scan-aggregate a session's JSONL file for /api/global-stats WITHOUT
 * materializing `content` blobs. Keep the accumulator opaque to callers so the
 * layout-skipping parser stays an implementation detail of this module.
 */
export type GlobalUsageSessionScan = {
  begin(): void;
  end(): void;
  finish(): GlobalUsageStats;
  addRow(
    buf: Buffer,
    start: number,
    end: number,
    origin: SessionData['origin'],
    providerId: string | undefined,
  ): void;
};

export function createGlobalUsageSessionScan(cutoffMs: number): GlobalUsageSessionScan {
  const acc = new GlobalUsageAccumulator(cutoffMs);
  return {
    begin: () => acc.beginSession(),
    end: () => acc.endSession(),
    finish: () => acc.finish(),
    addRow: (buf, start, end, origin, providerId) => foldUsageStatsLine(acc, buf, start, end, origin, providerId),
  };
}

/**
 * Fold one JSONL row (buffer slice `[start, end)`) into `scan`. Assistant rows
 * in real sessions embed multi-MB base64 screenshots in `content`; JSON.parse of
 * the whole row is what made /api/global-stats take ~700ms on a 160MB sessions
 * dir. Here we byte-search for the top-level `"usage"` key (always emitted
 * after `content` by the JSON serializer) and decode only the tiny tail from
 * `"timestamp"` through the end of the usage object. Rows that don't look like
 * our own serializer output fall back to a full JSON.parse so exotic/legacy
 * rows still count.
 */
export function foldUsageStatsRow(
  scan: GlobalUsageSessionScan,
  buf: Buffer,
  start: number,
  end: number,
  origin: SessionData['origin'],
  providerId: string | undefined,
): void {
  scan.addRow(buf, start, end, origin, providerId);
}

/**
 * Decode the tail of one serializer-shaped assistant row (id, role, content,
 * timestamp, usage, toolCount, durationMs) WITHOUT touching the multi-MB
 * content blob: parse the top-level "usage" key through the row's closing
 * brace as one small object. Returns null when the row does not match our
 * serializer layout; callers then fall back to a full JSON.parse so
 * exotic/legacy rows still count.
 */
type AssistantRowTail = {
  usage: MessageUsage;
  timestamp: string;
  toolCount?: number;
  durationMs?: number;
};

function parseAssistantRowTail(buf: Buffer, start: number, end: number): AssistantRowTail | null {
  // "usage" sits in the first 48 bytes — impossible for our own serializer
  // (it writes id, role, content, timestamp first). Let the full parser
  // decide rather than guessing.
  const prefix = buf.toString('utf8', start, Math.min(end, start + 48));
  if (prefix.includes('"usage"')) return null;
  // Search backwards: our serializer writes timestamp/usage near the END of the
  // row, after the (multi-MB) content blob. lastIndexOf hits the tail immediately.
  const usageKeyIdx = buf.lastIndexOf(USAGE_KEY, end - 1);
  if (usageKeyIdx < start || usageKeyIdx >= end) return null;
  const tsIdx = buf.lastIndexOf(TIMESTAMP_KEY, usageKeyIdx - 1);
  if (tsIdx < start || tsIdx >= end || tsIdx > usageKeyIdx) return null;
  const tsValueEnd = buf.indexOf(QUOTE, tsIdx + TIMESTAMP_KEY.length);
  if (tsValueEnd < 0 || tsValueEnd >= usageKeyIdx) return null;

  let tail: Record<string, unknown>;
  try {
    tail = JSON.parse(`{${buf.toString('utf8', usageKeyIdx, end)}`) as Record<string, unknown>;
  } catch {
    return null;
  }
  const usage = tail.usage;
  if (!usage || typeof usage !== 'object') return null;
  return {
    usage: usage as MessageUsage,
    timestamp: buf.toString('utf8', tsIdx + TIMESTAMP_KEY.length, tsValueEnd),
    toolCount: typeof tail.toolCount === 'number' ? tail.toolCount : undefined,
    durationMs: typeof tail.durationMs === 'number' ? tail.durationMs : undefined,
  };
}

/**
 * Fold one raw JSONL line into the accumulator WITHOUT decoding the whole
 * line. Assistant rows in real sessions embed multi-MB base64 screenshots in
 * content; JSON.parse of the whole row is what makes /api/global-stats take
 * ~700ms on a 160MB sessions dir. Assistant rows go through
 * parseAssistantRowTail so only the tiny tail is decoded; user rows are parsed
 * in full in both folds.
 */
function foldUsageStatsLine(
  acc: GlobalUsageAccumulator,
  buf: Buffer,
  start: number,
  end: number,
  origin: SessionData['origin'],
  providerId: string | undefined,
): void {
  const prefix = buf.toString('utf8', start, Math.min(end, start + 48));
  if (prefix.includes('"role":"user"')) {
    const row = parseJsonRow(buf, start, end);
    if (row && row.role === 'user') {
      acc.addMessage(row, origin, providerId);
    }
    return;
  }
  if (!prefix.includes('"role":"assistant"')) return;

  const tail = parseAssistantRowTail(buf, start, end);
  if (tail) {
    acc.addAssistantUsage(tail.usage, tail.timestamp, providerId);
    return;
  }
  const row = parseJsonRow(buf, start, end);
  if (row && row.usage) acc.addAssistantUsage(row.usage, row.timestamp, providerId);
}

type UsageStatsRow = Pick<SessionMessage, 'role' | 'content' | 'attachments' | 'usage' | 'timestamp' | 'toolCount' | 'durationMs'>;

function parseJsonRow(buf: Buffer, start: number, end: number): UsageStatsRow | null {
  try {
    return JSON.parse(buf.toString('utf8', start, end)) as UsageStatsRow;
  } catch {
    return null;
  }
}

const USAGE_KEY = Buffer.from('"usage"');
const TIMESTAMP_KEY = Buffer.from('"timestamp":"');
const QUOTE = 34;

function attachmentTurnTrigger(message: Pick<SessionMessage, 'attachments'>): string {
  const names = message.attachments?.map(attachment => attachment.name).filter(Boolean) ?? [];
  return names.length > 0 ? `📎 ${names.join(', ')}`.slice(0, 100) : '';
}

class SessionDetailedUsageAccumulator {
  readonly summary = emptySummary();
  readonly byModel: UsageByModel = {};
  readonly details: SessionDetailedUsageStats['details'] = [];
  private turnTrigger = '';

  constructor(
    private readonly origin: SessionData['origin'],
    private readonly defaultProviderId: string | undefined,
  ) {}

  addMessage(message: UsageStatsRow): void {
    if (message.role === 'user') {
      this.summary.turnCount++;
      if (isHumanUserMessage(message, this.origin)) this.summary.humanQueryCount++;
      this.turnTrigger = resolveVisibleUserTurnText(message.content)?.trim().slice(0, 100)
        || attachmentTurnTrigger(message);
      return;
    }
    if (!message.usage) return;
    this.addAssistantUsage(message.usage, message.toolCount, message.durationMs);
  }

  addAssistantUsage(usage: MessageUsage, toolCount?: number, durationMs?: number): void {
    this.summary.totalInputTokens += usage.inputTokens ?? 0;
    this.summary.totalOutputTokens += usage.outputTokens ?? 0;
    this.summary.totalCacheReadTokens += usage.cacheReadTokens ?? 0;
    this.summary.totalCacheCreationTokens += usage.cacheCreationTokens ?? 0;
    addMessageUsageToByModel(this.byModel, { usage }, this.defaultProviderId);
    this.details.push({
      turnTrigger: this.turnTrigger,
      model: usage.model,
      inputTokens: usage.inputTokens ?? 0,
      outputTokens: usage.outputTokens ?? 0,
      cacheReadTokens: usage.cacheReadTokens,
      cacheCreationTokens: usage.cacheCreationTokens,
      toolCount,
      durationMs,
    });
  }

  finish(): SessionDetailedUsageStats {
    return { summary: this.summary, byModel: this.byModel, details: this.details };
  }
}

/**
 * Scan-only sibling of buildSessionDetailedUsageStats for
 * GET /sessions/:id/stats. The full reader parsed every line of a multi-MB
 * transcript just to sum token usage and per-turn details; assistant rows go
 * through the serializer-tail shortcut (content blob never decoded), user rows
 * are parsed in full because the turn trigger is their content.
 */
export type SessionDetailedUsageScan = {
  addRow(buf: Buffer, start: number, end: number): void;
  finish(): SessionDetailedUsageStats;
};

export function createSessionDetailedUsageScan(
  origin: SessionData['origin'],
  defaultProviderId: string | undefined,
): SessionDetailedUsageScan {
  const acc = new SessionDetailedUsageAccumulator(origin, defaultProviderId);
  return {
    addRow: (buf, start, end) => foldSessionDetailedStatsLine(acc, buf, start, end),
    finish: () => acc.finish(),
  };
}

export function foldSessionDetailedStatsRow(
  scan: SessionDetailedUsageScan,
  buf: Buffer,
  start: number,
  end: number,
): void {
  scan.addRow(buf, start, end);
}

function foldSessionDetailedStatsLine(
  acc: SessionDetailedUsageAccumulator,
  buf: Buffer,
  start: number,
  end: number,
): void {
  const prefix = buf.toString('utf8', start, Math.min(end, start + 48));
  if (prefix.includes('"role":"user"')) {
    const row = parseJsonRow(buf, start, end);
    if (row && row.role === 'user') acc.addMessage(row);
    return;
  }
  if (prefix.includes('"role":"assistant"')) {
    const tail = parseAssistantRowTail(buf, start, end);
    if (tail) {
      acc.addAssistantUsage(tail.usage, tail.toolCount, tail.durationMs);
      return;
    }
  }
  // Non-user rows that don't match the serializer layout (or other roles):
  // full parse so the result stays identical to buildSessionDetailedUsageStats.
  const row = parseJsonRow(buf, start, end);
  if (row && row.role !== 'user' && row.usage) acc.addMessage(row);
}

export function buildSessionDetailedUsageStats(session: SessionData): SessionDetailedUsageStats {
  const acc = new SessionDetailedUsageAccumulator(session.origin, session.providerId);
  for (const message of session.messages) acc.addMessage(message);
  return acc.finish();
}
