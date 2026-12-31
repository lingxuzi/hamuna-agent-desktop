/**
 * Per-sidecar config push runner.
 *
 * Tab config effects (interaction scenario / MCP servers / official tools) fire
 * from several effects in the same tick and again on every tab activation.
 * Re-posting a payload the sidecar already holds costs an HTTP round-trip, and
 * on endpoints that await an SDK control call (interaction-scenario/set →
 * setPermissionMode) can block seconds behind a busy subprocess.
 *
 * Dedupes by scope (session id) + path + JSON payload. Unlike a single-flight
 * runner this does NOT collapse concurrent calls with DIFFERENT payloads: two
 * pushers may legitimately race with different values (launcher handoff vs
 * workspace default) and last-write-wins is the existing semantics. Only an
 * identical payload already delivered or in flight is skipped; failures reject
 * and are not remembered, so a later effect run retries.
 *
 * Callers MUST reset() on disconnect / non-push disposition: in-process sidecar
 * config dies with the sidecar process.
 */
export interface SidecarConfigPushRunnerDeps {
  apiPost: (path: string, body: unknown) => Promise<unknown>;
  scope: () => string;
}

export interface SidecarConfigPushRunner {
  push: (path: string, payload: unknown) => Promise<void>;
  reset: () => void;
}

export function createSidecarConfigPushRunner(
  deps: SidecarConfigPushRunnerDeps,
): SidecarConfigPushRunner {
  let activeScope: string | null = null;
  const delivered = new Set<string>();
  const inFlight = new Set<string>();

  const ensureScope = (): string => {
    const scope = deps.scope();
    if (activeScope !== scope) {
      activeScope = scope;
      delivered.clear();
      inFlight.clear();
    }
    return scope;
  };

  return {
    push: async (path, payload) => {
      const key = `${ensureScope()}::${path}::${JSON.stringify(payload)}`;
      if (delivered.has(key) || inFlight.has(key)) return;
      inFlight.add(key);
      try {
        await deps.apiPost(path, payload);
        if (activeScope !== null) delivered.add(key);
      } finally {
        inFlight.delete(key);
      }
    },
    reset: () => {
      activeScope = null;
      delivered.clear();
      inFlight.clear();
    },
  };
}
