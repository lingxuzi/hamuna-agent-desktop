/**
 * Chunk / dynamic-module load failure recovery.
 *
 * WebKit reports a rejected dynamic import as "Importing a module script failed."
 * (Chromium: "Failed to fetch dynamically imported module"). In dev this happens
 * when Vite is mid-rebuild / mid-edit / re-optimizing deps and serves a 500 or a
 * stale module URL; in packaged builds it happens after an in-place update when
 * the old chunk hashes are gone. Both are transient — a reload fetches the
 * current module graph and succeeds. Without this, React.lazy's rejection
 * bubbles to AppErrorBoundary and replaces the whole UI with a dead-end error.
 */

const RELOAD_GUARD_KEY = 'hamuna:chunk-load-reload-at';
const RELOAD_COOLDOWN_MS = 30_000;

// In-memory fallback guard for when sessionStorage is unavailable.
let lastAttemptAt = 0;

const CHUNK_LOAD_ERROR_RE =
  /Importing a module script failed|Failed to fetch dynamically imported module|error loading dynamically imported module|Loading (?:CSS )?chunk|Unable to preload CSS/i;

export function isChunkLoadError(error: unknown): boolean {
  const message = error instanceof Error ? error.message : String(error ?? '');
  return CHUNK_LOAD_ERROR_RE.test(message);
}

/**
 * Reload the page once to recover from a chunk-load failure.
 * Returns false when a recovery reload already ran within the cooldown (so a
 * genuinely broken bundle doesn't loop-reload forever).
 */
export function recoverFromChunkLoadError(opts: {
  storage?: Pick<Storage, 'getItem' | 'setItem'> | null;
  now?: number;
  reload?: () => void;
} = {}): boolean {
  const storage = opts.storage === undefined
    ? (typeof window !== 'undefined' ? window.sessionStorage : null)
    : opts.storage;
  const now = opts.now ?? Date.now();

  let last: number | null = null;
  try {
    if (storage) last = Number(storage.getItem(RELOAD_GUARD_KEY) ?? 0) || 0;
  } catch {
    last = null;
  }
  if (now - (last ?? lastAttemptAt) < RELOAD_COOLDOWN_MS) return false;
  lastAttemptAt = now;

  try {
    storage?.setItem(RELOAD_GUARD_KEY, String(now));
  } catch {
    // Storage unavailable: the in-memory timestamp still stops same-page loops.
  }
  const reload = opts.reload ?? (() => window.location.reload());
  reload();
  return true;
}
