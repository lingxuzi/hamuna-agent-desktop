import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import type { SseEventMetadata } from '@/api/SseConnection';
import { useTabState } from './TabContext';
import TabProvider from './TabProvider';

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

const tauriHarness = vi.hoisted(() => ({
  proxyFetch: vi.fn(),
}));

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
  proxyFetch: tauriHarness.proxyFetch,
  isTauri: () => false,
  getSessionActivation: vi.fn(async () => null),
  getSessionPort: vi.fn(async () => null),
  ensureSessionSidecar: vi.fn(async () => undefined),
  resetTabServerUrlCache: vi.fn(),
  setActiveCorrelation: vi.fn(),
  setFocusedCorrelationTabId: vi.fn(),
}));

function Probe() {
  const { historyMessages, sendMessage, agentError } = useTabState();
  return (
    <>
      <output data-testid="history">
        {JSON.stringify(historyMessages.map(m => ({ id: m.id, role: m.role, content: m.content })))}
      </output>
      <output data-testid="agent-error">{agentError ?? ''}</output>
      <button type="button" onClick={() => void sendMessage('hello bubble')}>send</button>
    </>
  );
}

type Row = { id: string; role: string; content: unknown };

function readHistory(): Row[] {
  return JSON.parse(screen.getByTestId('history').textContent ?? '[]') as Row[];
}

function emit(eventName: string, data: unknown): void {
  const handler = sseHarness.state.eventHandler;
  if (!handler) throw new Error('SSE event handler is not installed');
  act(() => {
    handler(eventName, data, { connectionGeneration: 1 });
  });
}

function renderTab() {
  return render(
    <TabProvider
      tabId="tab-optimistic"
      agentDir="/tmp/workspace"
      sessionId="pending-optimistic"
    >
      <Probe />
    </TabProvider>,
  );
}

describe('TabProvider optimistic user bubble', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    sseHarness.state.connected = false;
    sseHarness.state.eventHandler = null;
    sseHarness.state.statusHandler = null;
    tauriHarness.proxyFetch.mockRejectedValue(new Error('Unexpected proxyFetch call'));
  });

  it('renders the bubble on send and reconciles it in place with the live echo', async () => {
    tauriHarness.proxyFetch.mockImplementation(async (url: string) => {
      if (url.endsWith('/chat/send')) {
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }
      throw new Error(`Unexpected proxyFetch call: ${url}`);
    });

    renderTab();
    await waitFor(() => expect(sseHarness.state.eventHandler).not.toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'send' }));

    // The bubble is owned by the renderer: it is on screen before any SSE echo.
    await waitFor(() => expect(readHistory()).toHaveLength(1));
    const optimisticRow = readHistory()[0];
    expect(optimisticRow.role).toBe('user');
    expect(optimisticRow.content).toBe('hello bubble');
    expect(optimisticRow.id.startsWith('local-user-echo:')).toBe(true);

    // The live echo replaces the temp row in place: server id, no duplicate.
    emit('chat:message-replay', {
      replayKind: 'live-user-echo',
      message: {
        id: 'server-user-1',
        role: 'user',
        content: 'hello bubble',
        timestamp: new Date().toISOString(),
      },
    });

    expect(readHistory()).toEqual([
      { id: 'server-user-1', role: 'user', content: 'hello bubble' },
    ]);
  });

  it('keeps the bubble when the live echo never arrives', async () => {
    tauriHarness.proxyFetch.mockImplementation(async (url: string) => {
      if (url.endsWith('/chat/send')) {
        return new Response(JSON.stringify({ success: true }), { status: 200 });
      }
      throw new Error(`Unexpected proxyFetch call: ${url}`);
    });

    renderTab();
    await waitFor(() => expect(sseHarness.state.eventHandler).not.toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'send' }));
    await waitFor(() => expect(readHistory()).toHaveLength(1));

    emit('chat:status', { sessionState: 'running' });
    emit('chat:message-start', { messageId: 'assistant-1', sessionId: 'pending-optimistic' });

    expect(readHistory().filter(row => row.role === 'user')).toHaveLength(1);
  });

  it('removes the bubble when the backend rejects the send', async () => {
    tauriHarness.proxyFetch.mockImplementation(async (url: string) => {
      if (url.endsWith('/chat/send')) {
        return new Response(JSON.stringify({ success: false, error: 'queue full' }), { status: 200 });
      }
      throw new Error(`Unexpected proxyFetch call: ${url}`);
    });

    renderTab();
    await waitFor(() => expect(sseHarness.state.eventHandler).not.toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'send' }));
    await waitFor(() => expect(readHistory()).toHaveLength(0));
    expect(screen.getByTestId('agent-error').textContent).toBe('queue full');
  });

  it('hands a queued send to queue:started instead of keeping the optimistic row', async () => {
    tauriHarness.proxyFetch.mockImplementation(async (url: string) => {
      if (url.endsWith('/chat/send')) {
        return new Response(JSON.stringify({
          success: true,
          queued: true,
          queueId: 'q-real',
        }), { status: 200 });
      }
      throw new Error(`Unexpected proxyFetch call: ${url}`);
    });

    renderTab();
    await waitFor(() => expect(sseHarness.state.eventHandler).not.toBeNull());

    fireEvent.click(screen.getByRole('button', { name: 'send' }));
    await waitFor(() => expect(readHistory()).toHaveLength(0));

    emit('queue:started', {
      queueId: 'q-real',
      midTurnBreak: false,
      userMessage: {
        id: 'server-queued-1',
        role: 'user',
        content: 'hello bubble',
        timestamp: new Date().toISOString(),
      },
    });

    expect(readHistory()).toEqual([
      { id: 'server-queued-1', role: 'user', content: 'hello bubble' },
    ]);
  });
});
