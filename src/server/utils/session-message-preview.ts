import type { SessionMessage } from '../types/session';
import {
  LOCAL_COMMAND_OUTPUT_TAG,
  SESSION_EVENT_TAG,
  SPACE_ISSUE_CONTEXT_TAG,
  parseLeadingSystemReminder,
} from '../../shared/systemReminder';
import {
  normalizeSessionOrigin,
  type SessionOrigin,
} from '../../shared/session-origin';

export const CLIENT_MESSAGE_INLINE_MAX_BYTES = 256 * 1024;
const PREVIEW_HEAD_BYTES = 24 * 1024;
const PREVIEW_TAIL_BYTES = 8 * 1024;
const MAX_JSON_SHRINK_DEPTH = 8;

interface StructuredShrinkLimits {
  textBytes: number;
  thinkingBytes: number;
  toolStringBytes: number;
  parsedInputStringBytes: number;
  rawToolStringBytes: number;
  jsonArrayItems: number;
  omitDuplicateInput: boolean;
  minimalToolDetails: boolean;
}

const STRUCTURED_SHRINK_PASSES: StructuredShrinkLimits[] = [
  {
    textBytes: 32 * 1024,
    thinkingBytes: 8 * 1024,
    toolStringBytes: 2 * 1024,
    parsedInputStringBytes: 2 * 1024,
    rawToolStringBytes: 4 * 1024,
    jsonArrayItems: 80,
    omitDuplicateInput: true,
    minimalToolDetails: false,
  },
  {
    textBytes: 12 * 1024,
    thinkingBytes: 2 * 1024,
    toolStringBytes: 768,
    parsedInputStringBytes: 768,
    rawToolStringBytes: 1024,
    jsonArrayItems: 40,
    omitDuplicateInput: true,
    minimalToolDetails: false,
  },
  {
    textBytes: 4 * 1024,
    thinkingBytes: 1024,
    toolStringBytes: 256,
    parsedInputStringBytes: 256,
    rawToolStringBytes: 384,
    jsonArrayItems: 20,
    omitDuplicateInput: true,
    minimalToolDetails: false,
  },
  {
    textBytes: 2 * 1024,
    thinkingBytes: 512,
    toolStringBytes: 192,
    parsedInputStringBytes: 192,
    rawToolStringBytes: 256,
    jsonArrayItems: 12,
    omitDuplicateInput: true,
    minimalToolDetails: true,
  },
];

function utf8Size(value: string): number {
  return Buffer.byteLength(value, 'utf8');
}

// UTF-8 bytes >= UTF-16 code units, so `length > cap` proves over-cap without
// scanning multi-MB content. Only strings short enough to possibly fit pay the
// exact Buffer.byteLength scan (<=256KB).
export function isWithinInlineByteLimit(value: string): boolean {
  return value.length <= CLIENT_MESSAGE_INLINE_MAX_BYTES
    && utf8Size(value) <= CLIENT_MESSAGE_INLINE_MAX_BYTES;
}

// Every UTF-16 code unit in a JSON string value serializes to at least one
// UTF-8 byte (non-ASCII and escaped characters only add bytes). So if the total
// string length inside a parsed block array already exceeds the inline cap, the
// JSON serialization is provably over-cap and we can skip building the
// multi-MB string just to measure it.
export function isStructuredContentProvablyOverInlineCap(value: unknown): boolean {
  return hasStringLengthExceeding(value, CLIENT_MESSAGE_INLINE_MAX_BYTES);
}

function hasStringLengthExceeding(value: unknown, limit: number): boolean {
  let total = 0;
  const stack: unknown[] = [value];
  while (stack.length > 0) {
    const current = stack.pop();
    if (typeof current === 'string') {
      total += current.length;
      if (total > limit) return true;
    } else if (Array.isArray(current)) {
      for (let i = 0; i < current.length; i++) stack.push(current[i]);
    } else if (current && typeof current === 'object') {
      for (const entry of Object.values(current)) {
        stack.push(entry);
      }
    }
  }
  return false;
}

function sliceUtf8(value: string, maxBytes: number, fromEnd = false): string {
  if (maxBytes <= 0 || value.length === 0) return '';
  // Single bounded walk from the cut edge. Binary-searching code-unit lengths
  // re-scan a shrinking prefix with Buffer.byteLength each step: on CJK/emoji
  // text that is ~60x slower (2.7ms vs 0.04ms for a 1M-char string). It could
  // also stop between a surrogate pair, leaving a lone high surrogate at the
  // cut; this loop advances by whole code points so that cannot happen.
  if (!fromEnd) {
    let bytes = 0;
    let i = 0;
    while (i < value.length) {
      const code = value.charCodeAt(i);
      let stepBytes: number;
      let unit = 1;
      if (code < 0x80) {
        stepBytes = 1;
      } else if (code < 0x800) {
        stepBytes = 2;
      } else if (code >= 0xd800 && code <= 0xdbff) {
        const next = i + 1 < value.length ? value.charCodeAt(i + 1) : 0;
        if (next >= 0xdc00 && next <= 0xdfff) {
          stepBytes = 4;
          unit = 2;
        } else {
          stepBytes = 3;
        }
      } else {
        stepBytes = 3;
      }
      if (bytes + stepBytes > maxBytes) break;
      bytes += stepBytes;
      i += unit;
    }
    return value.slice(0, i);
  }
  let bytes = 0;
  let i = value.length;
  while (i > 0) {
    const code = value.charCodeAt(i - 1);
    let stepBytes: number;
    let unit = 1;
    if (code < 0x80) {
      stepBytes = 1;
    } else if (code < 0x800) {
      stepBytes = 2;
    } else if (code >= 0xdc00 && code <= 0xdfff && i >= 2) {
      const prev = value.charCodeAt(i - 2);
      if (prev >= 0xd800 && prev <= 0xdbff) {
        stepBytes = 4;
        unit = 2;
      } else {
        stepBytes = 3;
      }
    } else {
      stepBytes = 3;
    }
    if (bytes + stepBytes > maxBytes) break;
    bytes += stepBytes;
    i -= unit;
  }
  return value.slice(i);
}

function formatBytes(bytes: number): string {
  if (bytes >= 1024 * 1024) return `${(bytes / 1024 / 1024).toFixed(1)} MB`;
  if (bytes >= 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${bytes} B`;
}

function truncateStringForHistory(value: string, maxBytes: number): string {
  // A UTF-16 code unit encodes to at most 3 UTF-8 bytes (a surrogate pair is
  // 2 units → 4 bytes), so this upper bound proves "fits" without a scan.
  if (value.length * 3 <= maxBytes) return value;
  const size = utf8Size(value);
  if (size <= maxBytes) return value;

  const marker = `\n\n... [history display truncated: original ${formatBytes(size)}; full content is preserved in the local session file]`;
  const markerBytes = utf8Size(marker);
  const headBytes = Math.max(0, maxBytes - markerBytes);
  return `${sliceUtf8(value, headBytes)}${marker}`;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isStructuredBlockArray(value: unknown): value is Record<string, unknown>[] {
  return Array.isArray(value)
    && value.length > 0
    && value.every((block) => isRecord(block) && typeof block.type === 'string');
}

function parseStructuredBlocks(content: string): Record<string, unknown>[] | null {
  if (!content.startsWith('[') || !content.includes('"type"')) return null;
  try {
    const parsed = JSON.parse(content) as unknown;
    return isStructuredBlockArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

function extractTextPreview(content: string, maxLen: number): string {
  const blocks = parseStructuredBlocks(content);
  if (blocks) {
    return blocks
      .filter((block) => block.type === 'text' && typeof block.text === 'string')
      .map((block) => block.text as string)
      .join('')
      .slice(0, maxLen);
  }
  return content.slice(0, maxLen);
}

export function resolveVisibleUserTurnText(text: string): string | null {
  const reminder = parseLeadingSystemReminder(text);
  if (!reminder.hasReminder) {
    return text;
  }
  if (reminder.visibleText) return reminder.visibleText;
  return null;
}

/**
 * Whether a persisted user row represents a human-authored query. This is for
 * Memory and human-query analytics only; Session activity/recency is owned by
 * the admitted turn lifecycle and must not use this classifier.
 */
export function isHumanUserMessage(
  message: Pick<SessionMessage, 'content' | 'attachments'>,
  origin?: SessionOrigin,
): boolean {
  const reminder = parseLeadingSystemReminder(message.content);
  if (
    reminder.kind === 'MEMORY_UPDATE'
    || reminder.kind === 'HEARTBEAT'
    || reminder.kind === 'CRON_TASK'
    || reminder.kind === SPACE_ISSUE_CONTEXT_TAG
    || reminder.kind === LOCAL_COMMAND_OUTPUT_TAG
    || reminder.kind === SESSION_EVENT_TAG
  ) {
    return false;
  }
  const normalizedOrigin = normalizeSessionOrigin(origin);
  const hasKnownOrigin = Boolean(
    normalizedOrigin
    && (normalizedOrigin.kind !== 'unknown' || normalizedOrigin.surface !== 'unknown'),
  );
  if (hasKnownOrigin) {
    if (
      normalizedOrigin!.kind === 'automation'
      || normalizedOrigin!.kind === 'registered-agent'
      || normalizedOrigin!.kind === 'session-inbox'
      || normalizedOrigin!.surface === 'memory_update'
      || normalizedOrigin!.surface === 'channel_heartbeat'
    ) return false;
  }

  const hasVisibleText = reminder.hasReminder
    ? reminder.visibleText.trim().length > 0
    : message.content.trim().length > 0;
  return hasVisibleText || Boolean(message.attachments?.length);
}

export function resolveLastVisibleTurnPreview(
  messages: Pick<SessionMessage, 'role' | 'content'>[],
  maxLen = 60,
): { found: boolean; preview?: string } {
  for (let i = messages.length - 1; i >= 0; i--) {
    const msg = messages[i];
    if (msg.role !== 'user') continue;
    const reminder = parseLeadingSystemReminder(msg.content);
    if (reminder.kind === LOCAL_COMMAND_OUTPUT_TAG || reminder.kind === SESSION_EVENT_TAG) continue;
    const visibleText = resolveVisibleUserTurnText(msg.content);
    if (visibleText === null) continue;
    const preview = extractTextPreview(visibleText, maxLen).trim();
    if (!preview) continue;
    return {
      found: true,
      preview,
    };
  }

  return { found: false };
}

function shrinkJsonValueForHistory(value: unknown, maxStringBytes: number, maxArrayItems: number, depth = 0): unknown {
  if (typeof value === 'string') {
    return truncateStringForHistory(value, maxStringBytes);
  }
  if (typeof value !== 'object' || value === null) return value;

  if (depth >= MAX_JSON_SHRINK_DEPTH) {
    return '[history display truncated: nested value too deep; full content is preserved in the local session file]';
  }

  if (Array.isArray(value)) {
    const items = value
      .slice(0, maxArrayItems)
      .map((item) => shrinkJsonValueForHistory(item, maxStringBytes, maxArrayItems, depth + 1));
    if (value.length > maxArrayItems) {
      items.push(`[history display truncated: omitted ${value.length - maxArrayItems} array items]`);
    }
    return items;
  }

  const output: Record<string, unknown> = {};
  for (const [key, child] of Object.entries(value)) {
    output[key] = shrinkJsonValueForHistory(child, maxStringBytes, maxArrayItems, depth + 1);
  }
  return output;
}

const PARSE_FAILED = Symbol('parse-failed');

function shrinkJsonStringForHistory(
  value: string,
  maxStringBytes: number,
  maxArrayItems: number,
  rawStringBytes: number,
  parsedCache: Map<string, unknown>,
): string {
  // Parsing a tool result string is the expensive part of a shrink pass, and
  // the progressive limit passes all revisit the same strings. Parse once per
  // string for the whole call and reuse the tree across passes.
  let parsed = parsedCache.get(value);
  if (parsed === undefined && !parsedCache.has(value)) {
    try {
      parsed = JSON.parse(value) as unknown;
    } catch {
      parsed = PARSE_FAILED;
    }
    parsedCache.set(value, parsed);
  }
  if (parsed === PARSE_FAILED) {
    return truncateStringForHistory(value, rawStringBytes);
  }
  return JSON.stringify(shrinkJsonValueForHistory(parsed, maxStringBytes, maxArrayItems), null, 2);
}

function shrinkToolForHistory(
  tool: Record<string, unknown>,
  limits: StructuredShrinkLimits,
  parsedCache: Map<string, unknown>,
): Record<string, unknown> {
  const output: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(tool)) {
    if (limits.minimalToolDetails && (key === 'input' || key === 'parsedInput' || key === 'inputJson')) {
      continue;
    }

    if (limits.omitDuplicateInput && key === 'input' && typeof tool.inputJson === 'string') {
      continue;
    }

    if (key === 'result' || key === 'inputJson') {
      output[key] = typeof value === 'string'
        ? shrinkJsonStringForHistory(
          value,
          limits.toolStringBytes,
          limits.jsonArrayItems,
          limits.rawToolStringBytes,
          parsedCache,
        )
        : shrinkJsonValueForHistory(value, limits.toolStringBytes, limits.jsonArrayItems);
      continue;
    }

    if (key === 'parsedInput' || key === 'input' || key === 'subagentCalls') {
      output[key] = shrinkJsonValueForHistory(value, limits.parsedInputStringBytes, limits.jsonArrayItems);
      continue;
    }

    if (typeof value === 'string') {
      output[key] = truncateStringForHistory(value, limits.rawToolStringBytes);
    } else if (typeof value === 'object' && value !== null) {
      output[key] = shrinkJsonValueForHistory(value, limits.toolStringBytes, limits.jsonArrayItems);
    } else {
      output[key] = value;
    }
  }

  return output;
}

function shrinkStructuredBlocksForHistory(
  blocks: Record<string, unknown>[],
  limits: StructuredShrinkLimits,
  parsedCache: Map<string, unknown>,
): Record<string, unknown>[] {
  return blocks.map((block) => {
    const output: Record<string, unknown> = { ...block };

    if (typeof output.text === 'string') {
      output.text = truncateStringForHistory(output.text, limits.textBytes);
    }
    if (typeof output.thinking === 'string') {
      output.thinking = truncateStringForHistory(output.thinking, limits.thinkingBytes);
    }
    if (isRecord(output.tool)) {
      output.tool = shrinkToolForHistory(output.tool, limits, parsedCache);
    }

    return output;
  });
}

function shrinkStructuredContentForClient(content: string): string | null {
  const blocks = parseStructuredBlocks(content);
  if (!blocks) return null;
  return shrinkStructuredBlocksForClient(blocks);
}

function shrinkStructuredBlocksForClient(blocks: Record<string, unknown>[]): string | null {
  // Output shrinks monotonically as the limits tighten, so binary-search the
  // earliest (largest-content) pass that fits under the inline cap rather than
  // walking 0→1→2→3. Large turns used to pay all 4 walks (~130ms of the
  // cold-restore replay shrink); the search caps at 3 walks and usually takes 2.
  const parsedCache = new Map<string, unknown>();
  let lo = 0;
  let hi = STRUCTURED_SHRINK_PASSES.length - 1;
  let best: string | null = null;
  while (lo <= hi) {
    const mid = Math.floor((lo + hi) / 2);
    const shrunk = JSON.stringify(
      shrinkStructuredBlocksForHistory(blocks, STRUCTURED_SHRINK_PASSES[mid], parsedCache),
    );
    if (isWithinInlineByteLimit(shrunk)) {
      best = shrunk;
      hi = mid - 1;
    } else {
      lo = mid + 1;
    }
  }
  if (best !== null) return best;

  const minimalBlocks = blocks.map((block) => {
    const output: Record<string, unknown> = { type: block.type };
    if (typeof block.text === 'string') {
      output.text = truncateStringForHistory(block.text, 1024);
    }
    if (typeof block.thinking === 'string') {
      output.thinking = truncateStringForHistory(block.thinking, 512);
      output.isComplete = block.isComplete;
      output.thinkingDurationMs = block.thinkingDurationMs;
    }
    if (isRecord(block.tool)) {
      const tool: Record<string, unknown> = {};
      for (const key of ['id', 'name', 'isLoading', 'isError', 'isStopped', 'isFailed', 'streamIndex']) {
        if (key in block.tool) tool[key] = block.tool[key];
      }
      if (typeof block.tool.result === 'string') {
        tool.result = truncateStringForHistory(block.tool.result, 256);
      }
      output.tool = tool;
    }
    return output;
  });

  const minimalStr = JSON.stringify(minimalBlocks);
  if (isWithinInlineByteLimit(minimalStr)) return minimalStr;

  // Extreme block COUNT (e.g. a Codex sub-agent fan-out turn with 700+ tool
  // blocks): even minimal per-block content sums above the cap. Drop a middle
  // window of blocks — keep a leading + trailing slice plus an omission marker —
  // so the result stays a structured block ARRAY AND is guaranteed under cap.
  // Without this final guard, callers would ship an over-cap payload and the
  // SSE/IPC transport would break exactly as the original bug did.
  const capped = capBlockCountForHistory(minimalBlocks, CLIENT_MESSAGE_INLINE_MAX_BYTES);
  const cappedStr = JSON.stringify(capped);
  // Defensive: if even the capped window somehow exceeds the cap, return null so
  // the caller falls back to the plain head/tail preview (always under cap).
  return isWithinInlineByteLimit(cappedStr) ? cappedStr : null;
}

/**
 * Keep a leading + trailing slice of already-minimal blocks that fits under
 * `maxBytes`, with a marker block recording how many were omitted. Greedy from
 * both ends against a 90% budget (leaves headroom for the marker + array commas).
 */
function capBlockCountForHistory(
  blocks: Record<string, unknown>[],
  maxBytes: number,
): Record<string, unknown>[] {
  const budget = Math.floor(maxBytes * 0.9);
  const sizeOf = (b: Record<string, unknown>) => utf8Size(JSON.stringify(b)) + 1; // +1 for the comma
  const head: Record<string, unknown>[] = [];
  const tail: Record<string, unknown>[] = [];
  let used = 2; // the surrounding []
  let lo = 0;
  let hi = blocks.length - 1;
  let takeHead = true;
  while (lo <= hi) {
    const block = takeHead ? blocks[lo] : blocks[hi];
    const cost = sizeOf(block);
    if (used + cost > budget) break;
    used += cost;
    if (takeHead) { head.push(block); lo++; } else { tail.unshift(block); hi--; }
    takeHead = !takeHead; // alternate so we keep both the start and the end of the turn
  }
  const omitted = hi - lo + 1;
  if (omitted <= 0) return [...head, ...tail];
  const marker: Record<string, unknown> = {
    type: 'text',
    text: `\n... [history display truncated: ${omitted} of ${blocks.length} blocks omitted to fit the UI; full content is preserved in the local session file] ...\n`,
  };
  return [...head, marker, ...tail];
}

function shrinkPlainContentForClient(content: string, size: number): string {
  const head = sliceUtf8(content, PREVIEW_HEAD_BYTES);
  const tail = sliceUtf8(content, PREVIEW_TAIL_BYTES, true);
  const omitted = Math.max(0, size - utf8Size(head) - utf8Size(tail));
  return [
    `This history message is too large for inline display and was truncated for the UI (original ${formatBytes(size)}, inline limit ${formatBytes(CLIENT_MESSAGE_INLINE_MAX_BYTES)}).`,
    'The complete content is still preserved in the local session file. Showing only the beginning and end avoids freezing history loading.',
    '',
    '--- Beginning ---',
    head,
    '',
    `--- Omitted ${formatBytes(omitted)} ---`,
    '',
    '--- End ---',
    tail,
  ].join('\n');
}

export function shrinkSessionMessageForClient(message: SessionMessage): SessionMessage {
  if (isWithinInlineByteLimit(message.content)) return message;

  const structuredContent = shrinkStructuredContentForClient(message.content);
  const content = structuredContent
    ?? shrinkPlainContentForClient(message.content, utf8Size(message.content));

  return { ...message, content };
}

export function shrinkSessionMessagesForClient(messages: SessionMessage[]): SessionMessage[] {
  return messages.map(shrinkSessionMessageForClient);
}

const SHRINK_YIELD_BUDGET_MS = 8;

/**
 * Async, event-loop-friendly sibling of `shrinkSessionMessagesForClient`.
 * Shrinking a multi-MB persisted turn is CPU-bound (JSON parse + pretty
 * stringify); yield between messages once the budget is spent so the sidecar
 * event loop stays responsive during `GET /sessions/:id`.
 */
export async function shrinkSessionMessagesForClientAsync(
  messages: SessionMessage[],
): Promise<SessionMessage[]> {
  const output: SessionMessage[] = [];
  let lastYieldAt = performance.now();
  for (const message of messages) {
    output.push(shrinkSessionMessageForClient(message));
    if (performance.now() - lastYieldAt >= SHRINK_YIELD_BUDGET_MS) {
      await new Promise((resolve) => setImmediate(resolve));
      lastYieldAt = performance.now();
    }
  }
  return output;
}

/**
 * Shrink a `/chat/stream` replay message's `content` to the same
 * CLIENT_MESSAGE_INLINE_MAX_BYTES the REST `/sessions/:id` path enforces, while
 * PRESERVING the shape: a structured `ContentBlock[]` stays an array (so the
 * renderer keeps its block UI), a plain string stays a string.
 *
 * Why this exists: the cold-restore SSE replay (`chat:message-replay`) ships each
 * persisted message in full. A multi-MB single message — e.g. a Codex sub-agent
 * fan-out turn with hundreds of tool blocks — would cross the SSE → Rust proxy →
 * Tauri-IPC boundary as ONE oversized event, breaking the stream so every later
 * message is lost and restored history truncates at the first oversized message.
 * The REST path already caps via `shrinkSessionMessageForClient` (string-shaped);
 * this is the shape-preserving sibling for the replay path.
 */
export function shrinkReplayContentForClient(content: string | unknown[]): string | unknown[] {
  if (Array.isArray(content)) {
    // In-memory replay content is already a block array; shrink it directly
    // instead of round-tripping through stringify+parse. Only serialize when the
    // string-length lower bound does not already prove the payload over cap —
    // JSON.stringify on a multi-MB block array allocates a huge string and costs
    // ~100ms per SSE connect just to decide that it needs shrinking anyway.
    let serialized: string | null = null;
    if (!hasStringLengthExceeding(content, CLIENT_MESSAGE_INLINE_MAX_BYTES)) {
      try {
        serialized = JSON.stringify(content);
      } catch {
        return content; // un-serializable (shouldn't happen for stored content) — leave as-is
      }
      if (isWithinInlineByteLimit(serialized)) return content;
    }
    const blocks = isStructuredBlockArray(content) ? content : null;
    if (blocks) {
      const shrunk = shrinkStructuredBlocksForClient(blocks);
      if (shrunk !== null) {
        try {
          const reparsed = JSON.parse(shrunk) as unknown;
          if (Array.isArray(reparsed)) return reparsed;
        } catch { /* fall through to plain preview */ }
      }
    }
    if (serialized === null) {
      try {
        serialized = JSON.stringify(content);
      } catch {
        return content;
      }
    }
    return shrinkPlainContentForClient(serialized, utf8Size(serialized));
  }

  if (isWithinInlineByteLimit(content)) return content;

  // Plain string content (or structured-as-string): mirror shrinkSessionMessageForClient.
  return shrinkStructuredContentForClient(content) ?? shrinkPlainContentForClient(content, utf8Size(content));
}

/**
 * Serialize an in-memory content block array into the REST wire string shape
 * (`SessionMessage.content`), shrinking oversized structured blocks directly
 * from the parsed array. Equivalent to
 * `shrinkSessionMessageForClient({ content: JSON.stringify(blocks) }).content`
 * without building + reparsing a multi-MB interim string.
 */
export function serializeStructuredBlocksForClient(blocks: unknown[]): string {
  if (!hasStringLengthExceeding(blocks, CLIENT_MESSAGE_INLINE_MAX_BYTES)) {
    const serialized = JSON.stringify(blocks);
    if (isWithinInlineByteLimit(serialized)) return serialized;
  }

  if (isStructuredBlockArray(blocks)) {
    const shrunk = shrinkStructuredBlocksForClient(blocks);
    if (shrunk !== null) return shrunk;
  }

  const serialized = JSON.stringify(blocks);
  return shrinkPlainContentForClient(serialized, utf8Size(serialized));
}
