// Hook: Poll agent statuses from Rust cmd_all_agents_status (5s interval)
//
// One shared poller for the whole renderer. Every Chat tab stays mounted, so
// per-hook intervals used to fire N × cmd_all_agents_status (Rust reads agent
// config from disk + collects channel statuses every time) and N event
// listeners every 5s. Now subscribers share a single fetch/interval/listener
// that starts with the first subscriber and stops with the last.
import { useSyncExternalStore, useCallback } from 'react';
import { isTauriEnvironment } from '@/utils/browserMock';
import { listenWithCleanup } from '@/utils/tauriListen';

export interface ActiveSessionData {
  sessionKey: string;
  sessionId: string;
  sourceType: 'private' | 'group';
  sourceId?: string;
  sourceDisplayName?: string;
  lastSenderName?: string;
  workspacePath: string;
  messageCount: number;
  metadataBirthPending?: boolean;
  metadataIndexed?: boolean;
  lastActive: string;
}

interface ChannelStatusData {
  channelId: string;
  channelType: string;
  name?: string;
  status: 'online' | 'connecting' | 'error' | 'stopped';
  botUsername?: string;
  uptimeSeconds: number;
  lastMessageAt?: string;
  activeSessions: ActiveSessionData[];
  errorMessage?: string;
  restartCount: number;
  bufferedMessages: number;
  bindUrl?: string;
  bindCode?: string;
}

interface AgentStatusData {
  agentId: string;
  agentName: string;
  enabled: boolean;
  channels: ChannelStatusData[];
}

type AgentStatusMap = Record<string, AgentStatusData>;

const POLL_INTERVAL_MS = 5000;

interface AgentStatusSnapshot {
  statuses: AgentStatusMap;
  loading: boolean;
}

let snapshot: AgentStatusSnapshot = { statuses: {}, loading: true };
let pollTimer: ReturnType<typeof setInterval> | null = null;
let statusListenerAbort: AbortController | null = null;
let requestSeq = 0;
let lastFetchAt = 0;
let refreshDeferredWhileHidden = false;

const listeners = new Set<() => void>();

// uptimeSeconds ticks on every poll, so compare it at the minute granularity
// the UI actually renders (<1m / Nm / Nh). Otherwise every 5s poll would hand
// subscribers a new snapshot and re-render every mounted Chat tab.
function statusSignature(statuses: AgentStatusMap): string {
  return JSON.stringify(statuses, (key, value) =>
    key === 'uptimeSeconds' && typeof value === 'number' ? Math.floor(value / 60) : value);
}

function publish(next: AgentStatusSnapshot): void {
  if (
    next.loading === snapshot.loading &&
    statusSignature(next.statuses) === statusSignature(snapshot.statuses)
  ) {
    return;
  }
  snapshot = next;
  for (const listener of listeners) listener();
}

async function fetchStatuses(): Promise<void> {
  const requestId = ++requestSeq;
  try {
    const { invoke } = await import('@tauri-apps/api/core');
    const result = await invoke<AgentStatusMap>('cmd_all_agents_status');
    if (requestId === requestSeq) publish({ statuses: result, loading: false });
  } catch {
    if (requestId === requestSeq) publish({ statuses: snapshot.statuses, loading: false });
  }
}

function isDocumentHidden(): boolean {
  return typeof document !== 'undefined' && document.visibilityState === 'hidden';
}

// cmd_all_agents_status reads and parses ~/.hamuna/config.json from disk every
// call. While the window is hidden nobody can see the result, so skip the work
// and catch up once when the window becomes visible again.
function requestRefresh(): void {
  if (isDocumentHidden()) {
    refreshDeferredWhileHidden = true;
    return;
  }
  refreshDeferredWhileHidden = false;
  lastFetchAt = Date.now();
  void fetchStatuses();
}

function onVisibilityChange(): void {
  if (document.visibilityState !== 'visible') return;
  if (!refreshDeferredWhileHidden && Date.now() - lastFetchAt < POLL_INTERVAL_MS) return;
  requestRefresh();
}

function startPolling(): void {
  if (!isTauriEnvironment()) {
    publish({ statuses: snapshot.statuses, loading: false });
    return;
  }
  requestRefresh();
  pollTimer = setInterval(requestRefresh, POLL_INTERVAL_MS);
  statusListenerAbort = new AbortController();
  void listenWithCleanup('agent:status-changed', requestRefresh, statusListenerAbort.signal);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }
}

function stopPolling(): void {
  if (pollTimer !== null) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  statusListenerAbort?.abort();
  statusListenerAbort = null;
  if (typeof document !== 'undefined') {
    document.removeEventListener('visibilitychange', onVisibilityChange);
  }
  refreshDeferredWhileHidden = false;
  // Invalidate any in-flight fetch: nobody is listening anymore.
  requestSeq++;
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (listeners.size === 1) startPolling();
  return () => {
    listeners.delete(listener);
    if (listeners.size === 0) stopPolling();
  };
}

function getSnapshot(): AgentStatusSnapshot {
  return snapshot;
}

function noopSubscribe(): () => void {
  return () => {};
}

export function useAgentStatuses(enabled = true) {
  const current = useSyncExternalStore(enabled ? subscribe : noopSubscribe, getSnapshot);
  const refresh = useCallback(() => { requestRefresh(); }, []);
  return {
    statuses: current.statuses,
    loading: enabled ? current.loading : false,
    refresh,
  };
}

export type { AgentStatusData, ChannelStatusData, AgentStatusMap };
