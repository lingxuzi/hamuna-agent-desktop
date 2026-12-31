import { getSessionEngine } from '../session-engine';

type SseClient = {
  send(event: string, data: unknown): void;
};

export type ChatStreamRouteDeps = {
  createSseClient(onClose: () => void): { client: SseClient; response: Response };
  getLogLines(): string[];
};

export async function handleChatStreamRoute(
  pathname: string,
  request: Request,
  deps: ChatStreamRouteDeps,
): Promise<Response | null> {
  if (pathname !== '/chat/stream' || request.method !== 'GET') {
    return null;
  }

  // The renderer restores history from REST (`/sessions/:id`) and drops any
  // cold-history replay as redundant; it passes `coldHistory=0` so the sidecar
  // skips serializing/streaming the whole in-memory transcript (multi-MB on
  // long sessions) for a client that will discard it. Legacy clients without
  // the flag keep the full replay.
  let includeReplayMessages = true;
  try {
    includeReplayMessages = new URL(request.url).searchParams.get('coldHistory') !== '0';
  } catch {
    // Unparseable URL: stay conservative and keep the replay.
  }

  // Build the replay snapshot BEFORE creating/registering the SSE client:
  // snapshot building yields to the event loop between large messages, and an
  // already-registered client would receive live broadcasts interleaved with
  // (or before) its cold-history replay. Awaiting first keeps replay strictly
  // ordered; the response is still not returned until the snapshot is ready.
  const snapshot = await getSessionEngine().getStreamReplaySnapshotAsync({ includeReplayMessages });

  // No onClose turn-interrupt: SSE disconnect is not a cancellation authority.
  const { client, response } = deps.createSseClient(() => {});
  client.send('chat:init', snapshot.initState);

  for (const message of snapshot.replayMessages) {
    client.send('chat:message-replay', {
      message,
      replayKind: 'cold-history',
    });
  }

  client.send('chat:logs', { lines: deps.getLogLines() });

  if (snapshot.systemInitPayload) {
    client.send('chat:system-init', snapshot.systemInitPayload);
  }

  for (const pending of snapshot.pendingInteractiveRequests) {
    client.send(pending.type, pending.data);
  }

  return response;
}
