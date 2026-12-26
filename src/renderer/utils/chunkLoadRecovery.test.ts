import { describe, expect, it, vi } from 'vitest';

import { isChunkLoadError, recoverFromChunkLoadError } from './chunkLoadRecovery';

const T0 = 1_700_000_000_000;

function memoryStorage(initial: Record<string, string> = {}) {
  const data = new Map(Object.entries(initial));
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => { data.set(k, v); },
  };
}

describe('isChunkLoadError', () => {
  it('matches WebKit / Chromium / Rollup chunk-load failure messages', () => {
    expect(isChunkLoadError(new Error('Importing a module script failed.'))).toBe(true);
    expect(isChunkLoadError(new TypeError('Failed to fetch dynamically imported module: http://localhost:5179/pages/Chat.tsx'))).toBe(true);
    expect(isChunkLoadError(new Error('error loading dynamically imported module'))).toBe(true);
    expect(isChunkLoadError(new Error('Loading chunk 42 failed.'))).toBe(true);
  });

  it('ignores ordinary render errors', () => {
    expect(isChunkLoadError(new TypeError('Cannot read properties of undefined (reading trim)'))).toBe(false);
    expect(isChunkLoadError(null)).toBe(false);
  });
});

describe('recoverFromChunkLoadError', () => {
  it('reloads once, then suppresses reloads inside the cooldown', () => {
    const storage = memoryStorage();
    const reload = vi.fn();
    expect(recoverFromChunkLoadError({ storage, now: T0, reload })).toBe(true);
    expect(reload).toHaveBeenCalledTimes(1);
    expect(recoverFromChunkLoadError({ storage, now: T0 + 1_000, reload })).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('allows another recovery reload after the cooldown', () => {
    const storage = memoryStorage();
    const reload = vi.fn();
    expect(recoverFromChunkLoadError({ storage, now: T0, reload })).toBe(true);
    expect(recoverFromChunkLoadError({ storage, now: T0 + 30_000, reload })).toBe(true);
    expect(reload).toHaveBeenCalledTimes(2);
  });

  it('tolerates missing storage', () => {
    const reload = vi.fn();
    expect(recoverFromChunkLoadError({ storage: null, now: T0 + 100_000, reload })).toBe(true);
    expect(recoverFromChunkLoadError({ storage: null, now: T0 + 101_000, reload })).toBe(false);
    expect(reload).toHaveBeenCalledTimes(1);
  });
});
