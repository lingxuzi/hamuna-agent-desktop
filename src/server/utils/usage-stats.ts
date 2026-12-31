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
 * Fold one raw JSONL line into the accumulator WITHOUT decoding the whole
 * line. Assistant rows in real sessions embed multi-MB base64 screenshots in
 * `content`; JSON.parse of the whole row is what makes /api/global-stats take
 * ~700ms on a 160MB sessions dir. Here we byte-search for the top-level
 * `"usage"` key (always emitted after `content` by the JSON serializer) and
 * decode only the tiny tail from `"timestamp"` through the end of the usage
 * object. A line that does not look like our own serializer output (no
 * `"usage"` key, or role/usage keys after the big content blob in some other
 * order) falls back to a full JSON.parse so exotic/legacy rows still count.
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

  // Search backwards: our serializer writes timestamp/usage near the END of the
  // row, after the (multi-MB) content blob. Forward indexOf scanned every byte
  // of content twice per assistant row; lastIndexOf hits the tail immediately.
  const usageKeyIdx = buf.lastIndexOf(USAGE_KEY, end - 1);
  if (usageKeyIdx < start || usageKeyIdx >= end) {
    const row = parseJsonRow(buf, start, end);
    if (row && row.role === 'assistant' && row.usage) {
      acc.addAssistantUsage(row.usage, row.timestamp, providerId);
    }
    return;
  }
  if (prefix.includes('"usage"')) {
    // `"usage"` sits in the first 48 bytes — impossible for our own serializer
    // (it writes id, role, content, timestamp first). Let the full parser
    // decide rather than guessing.
    const row = parseJsonRow(buf, start, end);
    if (row && row.usage) acc.addAssistantUsage(row.usage, row.timestamp, providerId);
    return;
  }

  const tsIdx = buf.lastIndexOf(TIMESTAMP_KEY, usageKeyIdx - 1);
  if (tsIdx < start || tsIdx >= end || tsIdx > usageKeyIdx) {
    const row = parseJsonRow(buf, start, end);
    if (row && row.usage) acc.addAssistantUsage(row.usage, row.timestamp, providerId);
    return;
  }

  let cursor = buf.indexOf(COLON, usageKeyIdx + 1);
  if (cursor < 0 || cursor >= end) return;
  cursor++;
  while (cursor < end && buf[cursor] === SPACE) cursor++;
  if (buf[cursor] !== OPEN_BRACE) return;

  const usageEnd = findJsonObjectEnd(buf, cursor, end);
  if (usageEnd < 0) return;

  let usage: MessageUsage;
  let timestamp: string;
  try {
    usage = JSON.parse(buf.toString('utf8', cursor, usageEnd + 1)) as MessageUsage;
    timestamp = buf.toString('utf8', tsIdx + TIMESTAMP_KEY.length, buf.indexOf(QUOTE, tsIdx + TIMESTAMP_KEY.length));
  } catch {
    return;
  }
  if (!usage || typeof usage !== 'object') return;
  acc.addAssistantUsage(usage, timestamp, providerId);
}

type UsageStatsRow = Pick<SessionMessage, 'role' | 'content' | 'attachments' | 'usage' | 'timestamp'>;

function parseJsonRow(buf: Buffer, start: number, end: number): UsageStatsRow | null {
  try {
    return JSON.parse(buf.toString('utf8', start, end)) as UsageStatsRow;
  } catch {
    return null;
  }
}

function findJsonObjectEnd(buf: Buffer, openIdx: number, end: number): number {
  let depth = 0;
  for (let i = openIdx; i < end; i++) {
    const c = buf[i];
    if (c === OPEN_BRACE) { depth++; continue; }
    if (c === CLOSE_BRACE) {
      depth--;
      if (depth === 0) return i;
      continue;
    }
    if (c === QUOTE) {
      i++;
      while (i < end) {
        const d = buf[i];
        if (d === BACKSLASH) { i += 2; continue; }
        if (d === QUOTE) break;
        i++;
      }
    }
  }
  return -1;
}

const USAGE_KEY = Buffer.from('"usage"');
const TIMESTAMP_KEY = Buffer.from('"timestamp":"');
const COLON = Buffer.from(':');
const SPACE = 32;
const OPEN_BRACE = 123;
const CLOSE_BRACE = 125;
const QUOTE = 34;
const BACKSLASH = 92;

function attachmentTurnTrigger(message: SessionMessage): string {
  const names = message.attachments?.map(attachment => attachment.name).filter(Boolean) ?? [];
  return names.length > 0 ? `📎 ${names.join(', ')}`.slice(0, 100) : '';
}

export function buildSessionDetailedUsageStats(session: SessionData): SessionDetailedUsageStats {
  const summary = emptySummary();
  const byModel: UsageByModel = {};
  const details: SessionDetailedUsageStats['details'] = [];
  let turnTrigger = '';

  for (const message of session.messages) {
    if (message.role === 'user') {
      summary.turnCount++;
      if (isHumanUserMessage(message, session.origin)) summary.humanQueryCount++;
      turnTrigger = resolveVisibleUserTurnText(message.content)?.trim().slice(0, 100)
        || attachmentTurnTrigger(message);
      continue;
    }

    if (!message.usage) continue;
    summary.totalInputTokens += message.usage.inputTokens ?? 0;
    summary.totalOutputTokens += message.usage.outputTokens ?? 0;
    summary.totalCacheReadTokens += message.usage.cacheReadTokens ?? 0;
    summary.totalCacheCreationTokens += message.usage.cacheCreationTokens ?? 0;
    addMessageUsageToByModel(byModel, message, session.providerId);
    details.push({
      turnTrigger,
      model: message.usage.model,
      inputTokens: message.usage.inputTokens ?? 0,
      outputTokens: message.usage.outputTokens ?? 0,
      cacheReadTokens: message.usage.cacheReadTokens,
      cacheCreationTokens: message.usage.cacheCreationTokens,
      toolCount: message.toolCount,
      durationMs: message.durationMs,
    });
  }

  return { summary, byModel, details };
}
