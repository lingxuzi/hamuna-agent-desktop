import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { useEffect } from 'react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { useAgentStatuses, type AgentStatusMap } from './useAgentStatuses';

vi.mock('@/utils/browserMock', () => ({
  isTauriEnvironment: () => true,
}));

vi.mock('@/utils/tauriListen', () => ({
  listenWithCleanup: vi.fn(async () => ({
    unlisten: vi.fn(),
    isRegistered: () => true,
  })),
}));

const invokeMock = vi.fn();
vi.mock('@tauri-apps/api/core', () => ({
  invoke: (...args: unknown[]) => invokeMock(...args),
}));

function deferred<T>() {
  let resolve!: (value: T) => void;
  const promise = new Promise<T>((res) => {
    resolve = res;
  });
  return { promise, resolve };
}

function status(agentName: string): AgentStatusMap {
  return {
    agent: {
      agentId: 'agent',
      agentName,
      enabled: true,
      channels: [],
    },
  };
}

function Probe() {
  const { statuses, loading, refresh } = useAgentStatuses(true);
  return (
    <div>
      <span data-testid="loading">{String(loading)}</span>
      <span data-testid="name">{statuses.agent?.agentName ?? 'none'}</span>
      <button type="button" onClick={refresh}>refresh</button>
    </div>
  );
}

describe('useAgentStatuses', () => {
  afterEach(() => {
    vi.clearAllMocks();
  });

  it('ignores stale slower status responses after a newer refresh resolves', async () => {
    const first = deferred<AgentStatusMap>();
    const second = deferred<AgentStatusMap>();
    invokeMock
      .mockReturnValueOnce(first.promise)
      .mockReturnValueOnce(second.promise);

    render(<Probe />);

    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(1));
    fireEvent.click(screen.getByText('refresh'));
    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(2));

    second.resolve(status('new'));
    await waitFor(() => expect(screen.getByTestId('name')).toHaveTextContent('new'));

    first.resolve(status('stale'));
    await new Promise((resolve) => setTimeout(resolve, 0));

    expect(screen.getByTestId('name')).toHaveTextContent('new');
    expect(screen.getByTestId('loading')).toHaveTextContent('false');
  });

  it('shares one poller across mounted consumers (N chat tabs → 1 invoke)', async () => {
    invokeMock.mockResolvedValue(status('shared'));

    render(
      <>
        <Probe />
        <Probe />
        <Probe />
      </>,
    );

    await waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(1));
    await waitFor(() => expect(screen.getAllByTestId('name')).toHaveLength(3));
    expect(screen.getAllByTestId('name').every((el) => el.textContent === 'shared')).toBe(true);
  });

  it('skips polls while the window is hidden and catches up when visible again', async () => {
    let visibility: DocumentVisibilityState = 'visible';
    Object.defineProperty(document, 'visibilityState', {
      configurable: true,
      get: () => visibility,
    });
    vi.useFakeTimers();
    try {
      invokeMock.mockResolvedValue(status('fresh'));
      render(<Probe />);
      await vi.waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(1));

      visibility = 'hidden';
      await vi.advanceTimersByTimeAsync(5000 * 3);
      expect(invokeMock).toHaveBeenCalledTimes(1);

      visibility = 'visible';
      document.dispatchEvent(new Event('visibilitychange'));
      await vi.waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(2));
    } finally {
      vi.useRealTimers();
      Object.defineProperty(document, 'visibilityState', {
        configurable: true,
        get: () => 'visible',
      });
    }
  });

  it('does not re-render subscribers when a poll returns identical statuses', async () => {
    invokeMock.mockResolvedValue(status('stable'));
    let renders = 0;
    function CountingProbe() {
      useAgentStatuses(true);
      useEffect(() => { renders += 1; });
      return null;
    }
    vi.useFakeTimers();
    try {
      render(<CountingProbe />);
      await vi.waitFor(() => expect(invokeMock).toHaveBeenCalledTimes(1));
      await vi.advanceTimersByTimeAsync(0);
      const afterFirst = renders;

      await vi.advanceTimersByTimeAsync(5000);
      expect(invokeMock).toHaveBeenCalledTimes(2);
      expect(renders).toBe(afterFirst);
    } finally {
      vi.useRealTimers();
    }
  });
});
