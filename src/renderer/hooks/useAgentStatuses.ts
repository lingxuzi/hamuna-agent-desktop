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

const listeners = new Set<() => void>();

function publish(next: AgentStatusSnapshot): void {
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

function startPolling(): void {
  if (!isTauriEnvironment()) {
    publish({ statuses: snapshot.statuses, loading: false });
    return;
  }
  void fetchStatuses();
  pollTimer = setInterval(() => { void fetchStatuses(); }, POLL_INTERVAL_MS);
  statusListenerAbort = new AbortController();
  void listenWithCleanup('agent:status-changed', () => { void fetchStatuses(); }, statusListenerAbort.signal);
}

function stopPolling(): void {
  if (pollTimer !== null) {
    clearInterval(pollTimer);
    pollTimer = null;
  }
  statusListenerAbort?.abort();
  statusListenerAbort = null;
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
  const refresh = useCallback(() => { void fetchStatuses(); }, []);
  return {
    statuses: current.statuses,
    loading: enabled ? current.loading : false,
    refresh,
  };
}

export type { AgentStatusData, ChannelStatusData, AgentStatusMap };
