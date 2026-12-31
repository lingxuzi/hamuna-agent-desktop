// Single-flight + payload-dedupe runner for syncing workspace agents into a
// tab's sidecar. Chat fires the same sync from several effects in one tick
// (mount, config-disposition resolve, tab-activation refresh) and again on
// every tab re-activation; without this the 47KB /api/agents/set push ran
// repeatedly with identical data.
export interface SyncedAgentInfo {
  description: string;
  prompt: string;
  model?: string;
  scope?: 'user' | 'project';
  folderName?: string;
}

export interface AgentsSyncRunnerDeps {
  apiGet: <T>(path: string) => Promise<T>;
  apiPost: <T>(path: string, body: unknown) => Promise<T>;
  setEnabledAgents: (agents: Record<string, SyncedAgentInfo>) => void;
  /** Read at call time: only 'push' may overwrite the live sidecar's config. */
  shouldPush: () => boolean;
  /** Sidecar-scoped key; in-process agent state dies with the sidecar. */
  scope: () => string;
  onSkipPush?: () => void;
  onSynced?: (agents: Record<string, SyncedAgentInfo>) => void;
  onError?: (err: unknown) => void;
}

export interface AgentsSyncRunner {
  sync: () => Promise<void>;
  /** Forget the last pushed payload (disconnect / non-push disposition). */
  reset: () => void;
}

export function createAgentsSyncRunner(deps: AgentsSyncRunnerDeps): AgentsSyncRunner {
  let inFlight: Promise<void> | null = null;
  let lastPushedKey: string | null = null;

  const sync = (): Promise<void> => {
    if (inFlight) return inFlight;
    const task = (async () => {
      try {
        const response = await deps.apiGet<{ success: boolean; agents: Record<string, SyncedAgentInfo> }>(
          '/api/agents/enabled',
        );
        if (response.success && response.agents) {
          deps.setEnabledAgents(response.agents);
          if (!deps.shouldPush()) {
            deps.onSkipPush?.();
            return;
          }
          const pushKey = `${deps.scope()}::${JSON.stringify(response.agents)}`;
          if (lastPushedKey === pushKey) return;
          await deps.apiPost('/api/agents/set', { agents: response.agents });
          lastPushedKey = pushKey;
          deps.onSynced?.(response.agents);
        }
      } catch (err) {
        deps.onError?.(err);
      }
    })();
    inFlight = task;
    void task.finally(() => {
      if (inFlight === task) inFlight = null;
    });
    return task;
  };

  return {
    sync,
    reset: () => {
      lastPushedKey = null;
    },
  };
}
