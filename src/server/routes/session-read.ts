import { getSessionEngine } from '../session-engine';
import { getSessionDataAsync, getSessionMetadata, getSessionPageDataAsync, isHistoryVisibleSession } from '../SessionStore';
import { pendingSessionWatchCount, registerPendingSessionWatch } from '../inbox/watch-registry';
import {
  shrinkSessionMessageForClient,
  shrinkSessionMessagesForClientAsync,
} from '../utils/session-message-preview';
import { toClientSessionMetadata } from '../utils/session-metadata-wire';
import { paginateMessageList } from '../utils/session-message-pagination';
import type { SessionMessage, SessionMetadata } from '../types/session';

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

function mergeActiveOverlayMessages(
  diskMessages: SessionMessage[],
  inMemoryMessages: SessionMessage[] | undefined,
): SessionMessage[] {
  if (!inMemoryMessages?.length) return diskMessages;
  const memoryById = new Map(inMemoryMessages.map(message => [message.id, message]));
  const diskIds = new Set(diskMessages.map(message => message.id));
  const merged = diskMessages.map(message => memoryById.get(message.id) ?? message);
  for (const message of inMemoryMessages) {
    if (!diskIds.has(message.id)) merged.push(message);
  }
  return merged;
}

function paginateMessages(
  messages: SessionMessage[],
  url: URL,
): { messages: SessionMessage[]; totalCount: number; hasMoreBefore: boolean } {
  const rawLimit = parseInt(url.searchParams.get('limit') ?? '0', 10);
  return paginateMessageList(messages, rawLimit, url.searchParams.get('before'));
}

function readPageRequest(url: URL): { limit: number; before?: string } | undefined {
  const rawLimit = parseInt(url.searchParams.get('limit') ?? '0', 10);
  if (!Number.isFinite(rawLimit) || rawLimit <= 0) return undefined;
  const before = url.searchParams.get('before');
  return before ? { limit: rawLimit, before } : { limit: rawLimit };
}

function resolveOverlayPage(
  overlay: { inMemoryMessages?: SessionMessage[]; totalCount?: number; hasMoreBefore?: boolean },
  url: URL,
): { messages: SessionMessage[]; totalCount: number; hasMoreBefore: boolean } {
  if (typeof overlay.totalCount === 'number') {
    return {
      messages: overlay.inMemoryMessages ?? [],
      totalCount: overlay.totalCount,
      hasMoreBefore: overlay.hasMoreBefore ?? false,
    };
  }
  return paginateMessages(overlay.inMemoryMessages ?? [], url);
}

async function handleSessionWatchRegister(request: Request): Promise<Response> {
  const body = (await request.json().catch(() => null)) as {
    watchId?: string;
    watcherSessionId?: string;
    watcherResumeWorkspacePath?: string;
    targetSessionId?: string;
    targetLabel?: string;
    observedSidecarState?: string;
  } | null;
  if (!body?.watchId || !body.watcherSessionId || !body.targetSessionId) {
    return jsonResponse({ accepted: false, reason: 'invalid body' }, 400);
  }

  const engine = getSessionEngine();
  const runtimeIdentity = engine.getRuntimeIdentity();
  if (body.targetSessionId !== runtimeIdentity.sessionId) {
    return jsonResponse({ accepted: false, reason: 'target session mismatch' }, 409);
  }

  const targetSessionState = engine.getLiveSessionState().sessionState;
  const latestResult = engine.getLatestAssistantResult().latestResult;
  if (targetSessionState === 'error') {
    return jsonResponse({
      accepted: false,
      delivery: 'error',
      reason: 'target_error',
      targetStateAtRegistration: targetSessionState,
      finalState: 'error',
      terminalReason: 'target_error',
      latestResult,
    });
  }
  if (targetSessionState !== 'running' && targetSessionState !== 'starting') {
    return jsonResponse({
      accepted: false,
      delivery: 'already_idle',
      reason: 'already_idle',
      targetStateAtRegistration: targetSessionState,
      finalState: 'idle',
      terminalReason: 'already_idle',
      latestResult,
    });
  }

  registerPendingSessionWatch({
    watchId: body.watchId,
    watcherSessionId: body.watcherSessionId,
    watcherResumeWorkspacePath: body.watcherResumeWorkspacePath,
    targetSessionId: body.targetSessionId,
    targetLabel: body.targetLabel || 'a session',
    targetStateAtRegistration: targetSessionState,
    registeredAt: new Date().toISOString(),
  });
  return jsonResponse({
    accepted: true,
    delivery: 'registered',
    targetStateAtRegistration: targetSessionState,
    pending: pendingSessionWatchCount(),
  });
}

async function handleSessionDetails(sessionId: string, url: URL): Promise<Response> {
  const engine = getSessionEngine();
  const page = readPageRequest(url);
  const overlay = engine.getLiveSessionOverlay(sessionId, page ? { page } : undefined);
  // When the active builtin sidecar already loaded the full JSONL transcript into memory,
  // its inMemoryMessages is a superset of disk — skip the multi-MB re-read/re-parse.
  const memoryTranscriptAvailable = overlay.isActive && overlay.transcriptComplete === true;
  const metadata = memoryTranscriptAvailable ? getSessionMetadata(sessionId) : null;
  let session = memoryTranscriptAvailable
    ? (metadata ? { ...metadata, messages: overlay.inMemoryMessages ?? [] } : null)
    : null;
  let fastPage: Awaited<ReturnType<typeof getSessionPageDataAsync>> = null;
  if (!session && page && !overlay.inMemoryMessages?.length) {
    fastPage = await getSessionPageDataAsync(sessionId, page);
    if (fastPage) session = { ...fastPage.metadata, messages: [] };
  }
  if (!session) session = await getSessionDataAsync(sessionId);

  if (!session) {
    if (overlay.isActive) {
      const { messages, totalCount, hasMoreBefore } = resolveOverlayPage(overlay, url);
      return jsonResponse({
        success: true,
        session: {
          id: sessionId,
          runtime: overlay.runtime ?? engine.getRuntimeIdentity().runtime,
          messages: await shrinkSessionMessagesForClientAsync(messages),
          snapshotRevision: overlay.snapshotRevision ?? 0,
          liveStreamingMessage: overlay.liveStreamingMessage
            ? shrinkSessionMessageForClient(overlay.liveStreamingMessage)
            : null,
          liveSessionState: overlay.liveSessionState,
          pendingInteractiveRequests: overlay.pendingInteractiveRequests ?? [],
          totalCount,
          hasMoreBefore,
        },
      });
    }
    return jsonResponse({ success: false, error: 'Session not found.' }, 404);
  }
  const isActivePreparedSession =
    overlay.isActive && session.materializationState === 'prepared';
  if (!isHistoryVisibleSession(session) && !isActivePreparedSession) {
    return jsonResponse({ success: false, error: 'Session not found.' }, 404);
  }

  const { messages, totalCount, hasMoreBefore } = memoryTranscriptAvailable
    ? resolveOverlayPage(overlay, url)
    : fastPage
      ? { messages: fastPage.messages, totalCount: fastPage.totalCount, hasMoreBefore: fastPage.hasMoreBefore }
      : paginateMessages(mergeActiveOverlayMessages(session.messages, overlay.inMemoryMessages), url);
  const liveStreamingMessage = overlay.liveStreamingMessage
    ? shrinkSessionMessageForClient(overlay.liveStreamingMessage)
    : null;

  const sessionWithPreview = {
    ...toClientSessionMetadata(session as SessionMetadata),
    liveStreamingMessage,
    snapshotRevision: overlay.snapshotRevision ?? 0,
    liveSessionState: overlay.liveSessionState,
    pendingInteractiveRequests: overlay.pendingInteractiveRequests ?? [],
    messages: await shrinkSessionMessagesForClientAsync(messages),
    totalCount,
    hasMoreBefore,
  };

  return jsonResponse({ success: true, session: sessionWithPreview });
}

export async function handleSessionReadRoute(
  pathname: string,
  request: Request,
  url: URL,
): Promise<Response | null> {
  if (pathname === '/api/session-state' && request.method === 'GET') {
    const engine = getSessionEngine();
    return jsonResponse({
      sessionState: engine.getLiveSessionState().sessionState,
      completionTerminal: engine.getSessionCompletionTerminal(),
    });
  }

  if (pathname === '/api/session-latest-result' && request.method === 'GET') {
    return jsonResponse(getSessionEngine().getLatestAssistantResult());
  }

  if (pathname === '/api/session/knowledge' && request.method === 'GET') {
    const sessionId = url.searchParams.get('sessionId') ?? '';
    if (!sessionId) {
      return jsonResponse({ ok: false, error: 'sessionId required' }, 400);
    }
    const { getKnowledgeGraphForSession } = await import('../session-knowledge-service');
    return jsonResponse({ ok: true, graph: getKnowledgeGraphForSession(sessionId) });
  }

  if (pathname === '/api/session-watch/register' && request.method === 'POST') {
    return handleSessionWatchRegister(request);
  }

  const sessionPathMatch = pathname.match(/^\/sessions\/([^/]+)$/);
  if (sessionPathMatch && request.method === 'GET') {
    const sessionId = sessionPathMatch[1];
    if (!sessionId) {
      return jsonResponse({ success: false, error: 'Session ID required.' }, 400);
    }
    return await handleSessionDetails(sessionId, url);
  }

  return null;
}
