import {
  saveSessionMessages,
  updateSessionMetadata,
  type SaveSessionMessagesResult,
} from '../SessionStore';
import type { SessionMessage } from '../types/session';
import { resolveLastVisibleTurnPreview } from '../utils/session-message-preview';
import { deriveReloadResumeAnchor } from '../utils/rewind-anchor';
import { findTurnUsageStampIndex } from '../utils/sdk-turn-outcome';
import { seedBridgeThoughtSignatures } from '../bridge-cache';
import type { BuiltinTurnUsage, ContentBlock, MessageWire } from './types';
import type { ContextUsage } from '../../shared/types/context-usage';
import {
  addCurrentSessionUuid,
  appendMessage,
  appendPersistedSessionMessage,
  clearPersistedSessionMessageCache,
  deferWireContentParse,
  getDeferredWireContent,
  deletePersistChain,
  getMessages,
  removeMessageAt,
  removePersistedSessionMessageAt,
  replacePersistedSessionMessageCache,
  setLastPersistedIndex,
  setMessageSequence,
  setPendingReloadAnchor,
  transcriptState,
  truncatePersistedSessionMessageCache,
} from './transcript';

/** Sentinel value for stripped Playwright tool results (truthy, so ProcessRow sees tool as complete). */
export const PLAYWRIGHT_RESULT_SENTINEL = '[playwright_result_stripped]';

export type TranscriptPersistenceSnapshot = {
  lastPersistedIndex: number;
  persistedSessionMessageCache: SessionMessage[];
};

export type ScheduleTranscriptPersistOptions = {
  sessionId: string;
  getCurrentSessionId: () => string;
  targetMessageCount?: number;
  lastActiveAt?: string;
  metadataDisposition?: 'update' | 'skip';
  /**
   * Terminal context-usage snapshot computed at turn end. Carried in the same
   * sessions.json write as the transcript so broadcastBuiltinContextUsage never
   * needs a second metadata write for the fast (per-call usage) path.
   */
  contextUsage?: ContextUsage;
  /**
   * Rewind may truncate the in-memory transcript to a prefix the cursor already
   * equals (notably 0). The cursor alone cannot tell "disk already matches" from
   * "disk still has the truncated suffix", so rewind forces one rewrite through
   * saveSessionMessages (which shrinks the JSONL when needed).
   */
  forceRewrite?: boolean;
};

export function stripPlaywrightResults(content: ContentBlock[]): ContentBlock[] {
  return content.map(block => {
    if (
      block.type === 'tool_use' &&
      block.tool?.name.startsWith('mcp__playwright__') &&
      block.tool.result &&
      block.tool.result !== PLAYWRIGHT_RESULT_SENTINEL
    ) {
      return { ...block, tool: { ...block.tool, result: PLAYWRIGHT_RESULT_SENTINEL } };
    }
    return block;
  });
}

export function messageWireToSessionMessage(msg: MessageWire, precomputedContent?: string): SessionMessage {
  const contentForDisk = precomputedContent ?? (
    typeof msg.content === 'string'
      ? msg.content
      : JSON.stringify(stripPlaywrightResults(msg.content))
  );
  const isAssistant = msg.role === 'assistant';
  return {
    id: msg.id,
    role: msg.role,
    content: contentForDisk,
    timestamp: msg.timestamp,
    sdkUuid: msg.sdkUuid,
    attachments: msg.attachments?.map((att) => ({
      id: att.id,
      name: att.name,
      mimeType: att.mimeType,
      path: att.relativePath ?? '',
    })),
    metadata: msg.metadata,
    usage: isAssistant ? msg.usage : undefined,
    toolCount: isAssistant ? msg.toolCount : undefined,
    durationMs: isAssistant ? msg.durationMs : undefined,
  };
}

export function sessionMessageToMessageWire(storedMsg: SessionMessage): MessageWire {
  const rawContent = storedMsg.content;
  const wire: MessageWire = {
    id: storedMsg.id,
    role: storedMsg.role,
    content: rawContent,
    timestamp: storedMsg.timestamp,
    sdkUuid: storedMsg.sdkUuid,
    attachments: storedMsg.attachments?.map((att) => ({
      id: att.id,
      name: att.name,
      size: 0,
      mimeType: att.mimeType,
      relativePath: att.path,
    })),
    metadata: storedMsg.metadata,
    usage: storedMsg.usage,
    toolCount: storedMsg.toolCount,
    durationMs: storedMsg.durationMs,
  };
  // History rows are parsed on first read instead of eagerly (see
  // transcript.ts deferWireContentParse). JSON.stringify and equality checks
  // read `content` directly and therefore see the parsed blocks.
  if (typeof rawContent === 'string') deferWireContentParse(wire, rawContent);
  return wire;
}

export function scheduleTranscriptPersist(options: ScheduleTranscriptPersistOptions): Promise<void> {
  const key = options.sessionId;
  const targetMessageCount = options.targetMessageCount ?? transcriptState.messages.length;
  const prev = transcriptState.persistChainBySession.get(key) ?? Promise.resolve();
  const next = prev.catch(() => undefined).then(() => {
    if (key !== options.getCurrentSessionId()) {
      console.warn(`[agent-session] skipping stale queued persist: scheduled for ${key}, current session is ${options.getCurrentSessionId()}`);
      return;
    }
    return persistTranscriptNow({
      sessionId: key,
      targetMessageCount,
      lastActiveAt: options.lastActiveAt,
      metadataDisposition: options.metadataDisposition,
      contextUsage: options.contextUsage,
      forceRewrite: options.forceRewrite,
    });
  });
  transcriptState.persistChainBySession.set(key, next);
  void next.finally(() => {
    if (transcriptState.persistChainBySession.get(key) === next) {
      deletePersistChain(key);
    }
  }).catch(() => undefined);
  return next;
}

export async function persistTranscriptNow(options: {
  sessionId: string;
  targetMessageCount?: number;
  lastActiveAt?: string;
  metadataDisposition?: 'update' | 'skip';
  contextUsage?: ContextUsage;
  forceRewrite?: boolean;
}): Promise<void> {
  if (transcriptState.lastPersistedIndex > transcriptState.messages.length) {
    console.warn(`[agent-session] persist cursor (${transcriptState.lastPersistedIndex}) exceeds transcriptState.messages.length (${transcriptState.messages.length}); resetting`);
    resetTranscriptPersistenceCursor();
  }
  if (transcriptState.persistedSessionMessageCache.length > transcriptState.messages.length) {
    truncatePersistedSessionMessageCache(transcriptState.messages.length);
  }

  const targetMessageCount = options.targetMessageCount ?? transcriptState.messages.length;
  const boundedTargetCount = Math.min(targetMessageCount, transcriptState.messages.length);
  if (!options.forceRewrite && transcriptState.lastPersistedIndex >= boundedTargetCount) {
    if (options.metadataDisposition !== 'skip' && (options.lastActiveAt || options.contextUsage)) {
      try {
        await updateSessionMetadata(options.sessionId, {
          ...(options.lastActiveAt ? { lastActiveAt: options.lastActiveAt } : {}),
          ...(options.contextUsage ? { lastContextUsage: options.contextUsage } : {}),
        });
      } catch (error) {
        console.error('[agent-session] failed to persist transcript metadata:', error);
      }
    }
    return;
  }

  const tail = transcriptState.messages.slice(transcriptState.lastPersistedIndex, boundedTargetCount);
  const tailMapped = tail.map(message => messageWireToSessionMessage(message));
  const sessionMessages = transcriptState.persistedSessionMessageCache
    .slice(0, transcriptState.lastPersistedIndex)
    .concat(tailMapped);

  // Commit preview / recency in the SAME sessions.json write as the message
  // stats. A separate updateSessionMetadata after saveSessionMessages meant two
  // full sessions.json read-modify-writes per turn (and a window where the
  // preview lagged the durable JSONL).
  const metadataPatch = options.metadataDisposition === 'skip'
    ? undefined
    : {
      ...(options.lastActiveAt ? { lastActiveAt: options.lastActiveAt } : {}),
      ...(options.contextUsage ? { lastContextUsage: options.contextUsage } : {}),
      lastMessagePreview: resolveLastVisibleTurnPreview(sessionMessages).preview,
    };

  assertSaveSessionMessagesOk(
    metadataPatch
      ? await saveSessionMessages(options.sessionId, sessionMessages, { metadataPatch })
      : await saveSessionMessages(options.sessionId, sessionMessages),
    options.sessionId,
  );

  truncatePersistedSessionMessageCache(transcriptState.lastPersistedIndex);
  for (const message of tailMapped) {
    appendPersistedSessionMessage(message);
  }
  setLastPersistedIndex(boundedTargetCount);
}

export async function clearPersistedTranscript(sessionId: string): Promise<void> {
  await saveSessionMessages(sessionId, [], { allowShrink: true });
}

export async function saveForkTranscript(sessionId: string, messages: SessionMessage[]): Promise<void> {
  assertSaveSessionMessagesOk(
    await saveSessionMessages(sessionId, messages),
    sessionId,
  );
}

export function loadTranscriptFromSessionMessages(storedMessages: SessionMessage[]): void {
  for (const storedMsg of storedMessages) {
    appendMessage(sessionMessageToMessageWire(storedMsg));
  }
  setLastPersistedIndex(transcriptState.messages.length);
  clearPersistedSessionMessageCache();
  for (const storedMsg of storedMessages) {
    appendPersistedSessionMessage(storedMsg);
  }
  if (storedMessages.length > 0) {
    const lastMsgId = storedMessages[storedMessages.length - 1].id;
    const parsedId = parseInt(lastMsgId, 10);
    if (!Number.isNaN(parsedId)) {
      setMessageSequence(parsedId + 1);
    }
  }

  for (const msg of getMessages()) {
    if (msg.sdkUuid) {
      addCurrentSessionUuid(msg.sdkUuid);
    }
  }

  setPendingReloadAnchor(deriveReloadResumeAnchor(transcriptState.messages, transcriptState.currentSessionUuids));
  seedThoughtSignatureCacheFromTranscript();
}

export function stampTurnUsageOnPendingAssistant(options: {
  usage: BuiltinTurnUsage;
  toolCount: number;
  durationMs?: number;
  providerId?: string;
}): void {
  const usageStampIndex = findTurnUsageStampIndex(
    transcriptState.messages,
    transcriptState.lastPersistedIndex,
  );
  if (usageStampIndex < 0) return;
  const completedAssistant = transcriptState.messages[usageStampIndex];
  completedAssistant.usage = {
    inputTokens: options.usage.inputTokens,
    outputTokens: options.usage.outputTokens,
    cacheReadTokens: options.usage.cacheReadTokens || undefined,
    cacheCreationTokens: options.usage.cacheCreationTokens || undefined,
    providerId: options.providerId,
    model: options.usage.model,
    modelUsage: options.usage.modelUsage,
  };
  completedAssistant.toolCount = options.toolCount;
  completedAssistant.durationMs = options.durationMs;
}

export function resetTranscriptPersistenceForSession(sessionId: string): void {
  setLastPersistedIndex(0);
  clearPersistedSessionMessageCache();
  deletePersistChain(sessionId);
}

export function resetTranscriptPersistenceCursor(): void {
  setLastPersistedIndex(0);
  clearPersistedSessionMessageCache();
}

export function truncateTranscriptPersistenceForRewind(): void {
  resetTranscriptPersistenceCursor();
}

export function snapshotTranscriptPersistenceState(): TranscriptPersistenceSnapshot {
  return {
    lastPersistedIndex: transcriptState.lastPersistedIndex,
    persistedSessionMessageCache: transcriptState.persistedSessionMessageCache.slice(),
  };
}

export function restoreTranscriptPersistenceState(snapshot: TranscriptPersistenceSnapshot): void {
  if (transcriptState.lastPersistedIndex !== snapshot.lastPersistedIndex) {
    console.warn(`[agent] forkSession: parent persist cursor drifted (${snapshot.lastPersistedIndex} -> ${transcriptState.lastPersistedIndex}); restoring`);
    setLastPersistedIndex(snapshot.lastPersistedIndex);
  }
  if (transcriptState.persistedSessionMessageCache.length !== snapshot.persistedSessionMessageCache.length) {
    replacePersistedSessionMessageCache(snapshot.persistedSessionMessageCache);
  }
}

export function applyTranscriptRetractionToPersistence(removedMessageIds: ReadonlySet<string>): {
  removedBelowCursor: number;
} {
  let removedBelowCursor = 0;
  for (let i = transcriptState.messages.length - 1; i >= 0; i--) {
    if (!removedMessageIds.has(transcriptState.messages[i].id)) continue;
    if (i < transcriptState.lastPersistedIndex) removedBelowCursor += 1;
    if (i < transcriptState.persistedSessionMessageCache.length) {
      removePersistedSessionMessageAt(i);
    }
    removeMessageAt(i);
  }
  if (removedBelowCursor > 0) {
    setLastPersistedIndex(transcriptState.lastPersistedIndex - removedBelowCursor);
  }
  return { removedBelowCursor };
}

function assertSaveSessionMessagesOk(result: SaveSessionMessagesResult, sessionId: string): void {
  if (result.ok) return;
  const details = result.reason === 'write-error'
    ? `${result.reason}: ${result.error}`
    : result.reason === 'shrink-refused'
      ? `${result.reason}: in-memory ${result.count} < on-disk ${result.existingCount}`
      : `${result.reason}: count=${result.count}`;
  throw new Error(`[agent-session] failed to persist transcript for ${sessionId}: ${details}`);
}

function seedThoughtSignatureCacheFromTranscript(): void {
  const thoughtSigEntries: Array<{ id: string; thought_signature: string }> = [];
  for (const msg of transcriptState.messages) {
    // Lazily-loaded history keeps its raw JSON string. Skip parsing rows whose
    // raw text cannot carry a thought_signature — this is the one startup scan
    // that still needs block contents, and forcing every message to parse here
    // would undo deferWireContentParse.
    const deferredRaw = getDeferredWireContent(msg);
    if (deferredRaw !== undefined && !deferredRaw.includes('thought_signature')) continue;
    if (Array.isArray(msg.content)) {
      for (const block of msg.content) {
        if (block.type === 'tool_use' && block.tool?.thought_signature) {
          thoughtSigEntries.push({ id: block.tool.id, thought_signature: block.tool.thought_signature });
        }
      }
    }
  }
  if (thoughtSigEntries.length > 0) {
    seedBridgeThoughtSignatures(thoughtSigEntries);
  }
}
