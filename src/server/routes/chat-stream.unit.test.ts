import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  engine: {
    getStreamReplaySnapshotAsync: vi.fn(async () => ({
      initState: { sessionState: 'idle' },
      replayMessages: [
        { id: 'm1', role: 'user', content: 'hello', timestamp: '2026-01-01T00:00:00.000Z' },
      ],
      systemInitPayload: { info: { model: 'claude' } },
      pendingInteractiveRequests: [
        { type: 'chat:permission-request', data: { requestId: 'perm-1' } },
      ],
    })),
  },
}));

vi.mock('../session-engine', () => ({
  getSessionEngine: () => mocks.engine,
}));

import { handleChatStreamRoute } from './chat-stream';

describe('handleChatStreamRoute', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('sends the active engine replay snapshot over SSE in legacy event order', async () => {
    const sent: Array<{ event: string; data: unknown }> = [];
    const response = new Response('stream');

    const result = await handleChatStreamRoute(
      '/chat/stream',
      new Request('http://local/chat/stream'),
      {
        createSseClient: () => ({
          client: {
            send(event, data) {
              sent.push({ event, data });
            },
          },
          response,
        }),
        getLogLines: () => ['log-1'],
      },
    );

    expect(result).toBe(response);
    expect(sent).toEqual([
      { event: 'chat:init', data: { sessionState: 'idle' } },
      {
        event: 'chat:message-replay',
        data: {
          message: { id: 'm1', role: 'user', content: 'hello', timestamp: '2026-01-01T00:00:00.000Z' },
          replayKind: 'cold-history',
        },
      },
      { event: 'chat:logs', data: { lines: ['log-1'] } },
      { event: 'chat:system-init', data: { info: { model: 'claude' } } },
      { event: 'chat:permission-request', data: { requestId: 'perm-1' } },
    ]);
  });

  it('builds the replay snapshot before registering the SSE client', async () => {
    // Snapshot building yields between large messages; a client registered
    // first would receive live broadcasts interleaved with its cold replay.
    let release!: () => void;
    const gate = new Promise<void>((resolve) => { release = resolve; });
    mocks.engine.getStreamReplaySnapshotAsync.mockImplementationOnce(async () => {
      await gate;
      return {
        initState: { sessionState: 'idle' },
        replayMessages: [],
        systemInitPayload: { info: { model: 'claude' } },
        pendingInteractiveRequests: [],
      };
    });
    const createSseClient = vi.fn(() => ({
      client: { send: vi.fn() },
      response: new Response('stream'),
    }));

    const pending = handleChatStreamRoute(
      '/chat/stream',
      new Request('http://local/chat/stream'),
      { createSseClient, getLogLines: () => [] },
    );
    await Promise.resolve();
    expect(createSseClient).not.toHaveBeenCalled();

    release();
    await pending;
    expect(createSseClient).toHaveBeenCalledTimes(1);
  });

  it('skips cold-history replay when the client passes coldHistory=0', async () => {
    const sent: Array<{ event: string; data: unknown }> = [];
    mocks.engine.getStreamReplaySnapshotAsync.mockImplementationOnce(async (options?: { includeReplayMessages?: boolean }) => ({
      initState: { sessionState: 'idle' },
      replayMessages: options?.includeReplayMessages === false
        ? []
        : [{ id: 'm1', role: 'user', content: 'hello', timestamp: '2026-01-01T00:00:00.000Z' }],
      systemInitPayload: { info: { model: 'claude' } },
      pendingInteractiveRequests: [
        { type: 'chat:permission-request', data: { requestId: 'perm-1' } },
      ],
    }));

    await handleChatStreamRoute(
      '/chat/stream',
      new Request('http://local/chat/stream?coldHistory=0'),
      {
        createSseClient: () => ({
          client: {
            send(event, data) {
              sent.push({ event, data });
            },
          },
          response: new Response('stream'),
        }),
        getLogLines: () => ['log-1'],
      },
    );

    expect(mocks.engine.getStreamReplaySnapshotAsync).toHaveBeenCalledWith({ includeReplayMessages: false });
    expect(sent.map(entry => entry.event)).toEqual([
      'chat:init',
      'chat:logs',
      'chat:system-init',
      'chat:permission-request',
    ]);
  });

  it('ignores non-stream paths', async () => {
    await expect(handleChatStreamRoute(
      '/chat/send',
      new Request('http://local/chat/send'),
      {
        createSseClient: () => ({ client: { send: vi.fn() }, response: new Response() }),
        getLogLines: () => [],
      },
    )).resolves.toBeNull();
  });
});
