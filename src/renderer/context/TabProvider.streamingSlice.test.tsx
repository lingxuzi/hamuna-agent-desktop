import { act, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { SseEventMetadata } from '@/api/SseConnection';
import TabProvider from './TabProvider';
import { useTabState, useTabHasStreamingMessage, useTabStreamingMessage } from './TabContext';

type EventHandler = (
  eventName: string,
  data: unknown,
  metadata: SseEventMetadata,
) => void;
type StatusHandler = (
  status: 'connected' | 'disconnected' | 'reconnecting' | 'failed',
) => void;

const sseHarness = vi.hoisted(() => {
  const state = {
    connected: false,
    eventHandler: null as EventHandler | null,
    statusHandler: null as StatusHandler | null,
  };
  const connection = {
    setEventHandler: vi.fn((handler: EventHandler) => {
      state.eventHandler = handler;
    }),
    setStatusHandler: vi.fn((handler: StatusHandler) => {
      state.statusHandler = handler;
    }),
    connect: vi.fn(async () => {
      state.connected = true;
      state.statusHandler?.('connected');
    }),
    disconnect: vi.fn(async () => {
      state.connected = false;
    }),
    isConnected: vi.fn(() => state.connected),
    getConnectionGeneration: vi.fn(() => 1),
  };
  return { state, connection };
});

const perfHarness = vi.hoisted(() => ({
  perfMark: vi.fn(),
  perfMeasure: vi.fn(),
}));

vi.mock('@/utils/perfMark', () => perfHarness);

vi.mock('@/api/SseConnection', () => ({
  createSseConnection: () => sseHarness.connection,
}));

vi.mock('@/config/useConfigData', () => ({
  useConfigData: () => ({ config: { multiAgentRuntime: false } }),
}));

vi.mock('@/config/services/agentConfigService', () => ({
  getAgentByWorkspacePath: () => undefined,
}));

vi.mock('@/config/services/appConfigService', () => ({
  notifyConfigChanged: vi.fn(),
}));

vi.mock('@/analytics', () => ({
  track: vi.fn(),
  consumePendingSessionBirth: vi.fn(),
  peekPendingSessionBirth: vi.fn((_tabId: string, fallback: { surface: string }) => fallback),
  setPendingSessionBirth: vi.fn(),
  hashAgentNameSync: () => null,
  birthContextForSurface: vi.fn((surface: string) => ({ surface, entryIntent: 'send_message', hasInitialMessage: true })),
}));

vi.mock('@/utils/frontendLogger', () => ({
  subscribeFrontendLogs: () => () => undefined,
  setCurrentTabId: vi.fn(),
  setFocusedTabId: vi.fn(),
}));

vi.mock('@/api/tauriClient', () => ({
  getTabServerUrl: vi.fn(async () => 'http://127.0.0.1:1234'),
  proxyFetch: vi.fn(async () => new Response('{}', { status: 200 })),
  isTauri: () => false,
  getSessionActivation: vi.fn(async () => null),
  getSessionPort: vi.fn(async () => null),
  ensureSessionSidecar: vi.fn(async () => undefined),
  resetTabServerUrlCache: vi.fn(),
  setActiveCorrelation: vi.fn(),
  setFocusedCorrelationTabId: vi.fn(),
}));

function emit(eventName: string, data: unknown): void {
  const handler = sseHarness.state.eventHandler;
  if (!handler) throw new Error('SSE event handler is not installed');
  act(() => {
    handler(eventName, data, { connectionGeneration: 1 });
  });
}

const rafQueue = new Map<number, FrameRequestCallback>();
let nextRafId = 1;
let clockMs = 1000;

function pumpFrame(now: number): void {
  const callbacks = [...rafQueue.values()];
  rafQueue.clear();
  act(() => {
    for (const cb of callbacks) cb(now);
  });
}

describe('TabProvider streaming slice', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    rafQueue.clear();
    nextRafId = 1;
    sseHarness.state.connected = false;
    sseHarness.state.eventHandler = null;
    sseHarness.state.statusHandler = null;
    vi.stubGlobal('requestAnimationFrame', (cb: FrameRequestCallback) => {
      const id = nextRafId++;
      rafQueue.set(id, cb);
      return id;
    });
    vi.stubGlobal('cancelAnimationFrame', (id: number) => {
      rafQueue.delete(id);
    });
    clockMs = 1000;
    vi.spyOn(performance, 'now').mockImplementation(() => clockMs);
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('streaming reveal ticks re-render only streaming subscribers, not main TabContext consumers', async () => {
    let mainRenders = 0;
    let streamingRenders = 0;
    let lastStreamingText = '';
    let lastHasStreaming = false;

    function MainConsumer() {
      const { historyMessages, isLoading } = useTabState();
      mainRenders++;
      return <div data-testid="main">{`${historyMessages.length}:${String(isLoading)}`}</div>;
    }

    function StreamingConsumer() {
      const streamingMessage = useTabStreamingMessage();
      const hasStreaming = useTabHasStreamingMessage();
      streamingRenders++;
      lastHasStreaming = hasStreaming;
      lastStreamingText = typeof streamingMessage?.content === 'string' ? streamingMessage.content : '';
      return <div data-testid="streaming">{lastStreamingText}</div>;
    }

    const { getByTestId } = render(
      <TabProvider tabId="tab-streaming-slice" agentDir="/tmp/workspace" sessionId="pending-streaming-slice">
        <MainConsumer />
        <StreamingConsumer />
      </TabProvider>,
    );
    await waitFor(() => expect(sseHarness.state.eventHandler).not.toBeNull());

    // First chunk creates the streaming message synchronously (isLoading flips too,
    // so the main consumer legitimately re-renders once on the stream-start edge).
    emit('chat:message-chunk', 'hello world');
    const mainRendersAfterStreamStart = mainRenders;
    const streamingRendersAfterStart = streamingRenders;
    expect(lastHasStreaming).toBe(true);

    // Drive the reveal loop: each flush reveals more text into the streaming message.
    for (let i = 1; i <= 4; i++) {
      clockMs += 40;
      pumpFrame(clockMs);
    }
    expect(lastStreamingText.length).toBeGreaterThan(0);
    expect(getByTestId('streaming').textContent).toBe(lastStreamingText);
    expect(streamingRenders).toBeGreaterThan(streamingRendersAfterStart);

    // Main TabContext value must stay referentially stable across reveal ticks:
    // Chat / ContextUsageIndicator / SessionKnowledgePanel must not re-render.
    expect(mainRenders).toBe(mainRendersAfterStreamStart);

    // Further chunks buffered mid-stream also only wake the streaming slice.
    const textBeforeMore = lastStreamingText;
    emit('chat:message-chunk', ' more text');
    for (let i = 5; i <= 7; i++) {
      clockMs += 40;
      pumpFrame(clockMs);
    }
    expect(lastStreamingText.length).toBeGreaterThan(textBeforeMore.length);
    expect(mainRenders).toBe(mainRendersAfterStreamStart);
  });
});
