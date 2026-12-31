import { afterEach, describe, expect, it, vi } from 'vitest';

const originalFloor = process.env.HAMUNA_LOG_LEVEL;

afterEach(() => {
  if (originalFloor === undefined) delete process.env.HAMUNA_LOG_LEVEL;
  else process.env.HAMUNA_LOG_LEVEL = originalFloor;
  vi.resetModules();
});

describe('logger live delivery level floor', () => {
  it('does not broadcast or retain info logs below the floor', async () => {
    process.env.HAMUNA_LOG_LEVEL = 'error';
    vi.resetModules();
    const logger = await import('../logger');
    const send = vi.fn();
    logger.initLogger(() => [{ send } as never]);
    try {
      console.log('filtered info');
      console.warn('filtered warn');
      console.error('kept error');
      expect(send).toHaveBeenCalledTimes(1);
      expect(send.mock.calls[0][1]).toMatchObject({ level: 'error', message: 'kept error' });
      expect(logger.getLogHistory().map(entry => entry.level)).toEqual(['error']);
    } finally {
      logger.restoreConsole();
    }
  });

  it('delivers info logs when no floor is configured', async () => {
    delete process.env.HAMUNA_LOG_LEVEL;
    vi.resetModules();
    const logger = await import('../logger');
    const send = vi.fn();
    logger.initLogger(() => [{ send } as never]);
    try {
      console.log('visible info');
      expect(send).toHaveBeenCalledTimes(1);
      expect(send.mock.calls[0][1]).toMatchObject({ level: 'info', message: 'visible info' });
    } finally {
      logger.restoreConsole();
    }
  });
});
