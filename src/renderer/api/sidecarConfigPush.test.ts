import { describe, expect, it, vi } from 'vitest';
import { createSidecarConfigPushRunner } from './sidecarConfigPush';

function makeRunner(initialScope = 'session-a') {
  let scope = initialScope;
  const apiPost = vi.fn(async (_path: string, _body: unknown): Promise<unknown> => ({ success: true }));
  const runner = createSidecarConfigPushRunner({ apiPost, scope: () => scope });
  return { runner, apiPost, setScope: (next: string) => { scope = next; } };
}

describe('createSidecarConfigPushRunner', () => {
  it('collapses concurrent identical pushes into one request', async () => {
    const { runner, apiPost } = makeRunner();
    await Promise.all([
      runner.push('/api/mcp/set', { servers: [1] }),
      runner.push('/api/mcp/set', { servers: [1] }),
    ]);
    expect(apiPost).toHaveBeenCalledTimes(1);
  });

  it('skips a later identical payload but pushes when it changes', async () => {
    const { runner, apiPost } = makeRunner();
    await runner.push('/api/official-tools/session-enable', { enabledIds: ['a'] });
    await runner.push('/api/official-tools/session-enable', { enabledIds: ['a'] });
    await runner.push('/api/official-tools/session-enable', { enabledIds: ['a', 'b'] });
    expect(apiPost).toHaveBeenCalledTimes(2);
  });

  it('keeps different payloads on the same endpoint distinct and lets different endpoints coexist', async () => {
    const { runner, apiPost } = makeRunner();
    await runner.push('/api/mcp/set', { servers: [1] });
    await runner.push('/api/mcp/set', { servers: [2] });
    await runner.push('/api/interaction-scenario/set', { scenario: 'chat' });
    expect(apiPost).toHaveBeenCalledTimes(3);
  });

  it('retries after a failed push', async () => {
    const { runner, apiPost } = makeRunner();
    apiPost.mockRejectedValueOnce(new Error('sidecar busy'));
    await expect(runner.push('/api/mcp/set', { servers: [] })).rejects.toThrow('sidecar busy');
    await runner.push('/api/mcp/set', { servers: [] });
    expect(apiPost).toHaveBeenCalledTimes(2);
  });

  it('re-delivers after reset and after a scope change', async () => {
    const { runner, apiPost, setScope } = makeRunner();
    await runner.push('/api/mcp/set', { servers: [] });
    await runner.push('/api/mcp/set', { servers: [] });
    runner.reset();
    await runner.push('/api/mcp/set', { servers: [] });
    setScope('session-b');
    await runner.push('/api/mcp/set', { servers: [] });
    expect(apiPost).toHaveBeenCalledTimes(3);
  });
});
