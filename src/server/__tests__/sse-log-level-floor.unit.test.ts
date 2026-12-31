import { afterEach, describe, expect, it, vi } from 'vitest';

const originalFloor = process.env.HAMUNA_LOG_LEVEL;

afterEach(() => {
  if (originalFloor === undefined) delete process.env.HAMUNA_LOG_LEVEL;
  else process.env.HAMUNA_LOG_LEVEL = originalFloor;
  vi.restoreAllMocks();
  vi.resetModules();
});

describe('sse info log level floor', () => {
  it('skips building and emitting the [sse] log line below the floor', async () => {
    process.env.HAMUNA_LOG_LEVEL = 'warn';
    vi.resetModules();
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const sse = await import('../sse');

    sse.broadcast('chat:message-complete', { text: 'payload that would be summarized' });

    expect(logSpy).not.toHaveBeenCalled();
  });

  it('emits the summarized [sse] log line when no floor is configured', async () => {
    delete process.env.HAMUNA_LOG_LEVEL;
    vi.resetModules();
    const logSpy = vi.spyOn(console, 'log').mockImplementation(() => {});
    const sse = await import('../sse');

    sse.broadcast('chat:message-complete', { text: 'payload that would be summarized' });

    expect(logSpy).toHaveBeenCalledTimes(1);
    expect(String(logSpy.mock.calls[0][0])).toContain('[sse] chat:message-complete');
  });
});
