import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useBackgroundTaskPolling } from './useBackgroundTaskPolling';

const POLL_INTERVAL_MS = 3000;

function mockVisibility(initial: DocumentVisibilityState) {
  let state = initial;
  Object.defineProperty(document, 'visibilityState', {
    configurable: true,
    get: () => state,
  });
  return (next: DocumentVisibilityState) => {
    state = next;
    document.dispatchEvent(new Event('visibilitychange'));
  };
}

const initialDescriptor = Object.getOwnPropertyDescriptor(Document.prototype, 'visibilityState');

afterEach(() => {
  vi.useRealTimers();
  if (initialDescriptor) {
    Object.defineProperty(document, 'visibilityState', initialDescriptor);
  }
});

function Probe({ apiPost }: { apiPost: <T>(path: string, body?: unknown) => Promise<T> }) {
  useBackgroundTaskPolling({ outputFile: '/tmp/out.jsonl', isActive: true, apiPost });
  return null;
}

const pollResponse = {
  success: true,
  stats: { toolCount: 0, assistantCount: 1, userCount: 0, progressCount: 0, elapsed: 1 },
  newOffset: 1,
  isComplete: false,
};

describe('useBackgroundTaskPolling visibility gating', () => {
  it('skips ticks while hidden and catches up when visible', async () => {
    vi.useFakeTimers();
    const setVisibility = mockVisibility('visible');
    const apiPost = vi.fn().mockResolvedValue(pollResponse) as unknown as <T>(path: string, body?: unknown) => Promise<T>;

    render(<Probe apiPost={apiPost} />);
    await act(async () => { await Promise.resolve(); });
    expect(apiPost).toHaveBeenCalledTimes(1);

    setVisibility('hidden');
    await act(async () => { await vi.advanceTimersByTimeAsync(POLL_INTERVAL_MS * 3); });
    expect(apiPost).toHaveBeenCalledTimes(1);

    await act(async () => { setVisibility('visible'); await Promise.resolve(); });
    expect(apiPost).toHaveBeenCalledTimes(2);
  });
});
