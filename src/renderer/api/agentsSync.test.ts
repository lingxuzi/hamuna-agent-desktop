import { describe, expect, it, vi } from 'vitest';

import { createAgentsSyncRunner, type SyncedAgentInfo } from './agentsSync';

const agentsA: Record<string, SyncedAgentInfo> = {
  coder: { description: 'writes code', prompt: 'p', scope: 'project' },
};

function setup(overrides: Partial<Parameters<typeof createAgentsSyncRunner>[0]> = {}) {
  let push = true;
  const apiGet = vi.fn(async () => ({ success: true, agents: agentsA }));
  const apiPost = vi.fn(async () => ({ success: true }));
  const setEnabledAgents = vi.fn();
  const onError = vi.fn();
  const runner = createAgentsSyncRunner({
    apiGet: apiGet as never,
    apiPost: apiPost as never,
    setEnabledAgents,
    shouldPush: () => push,
    scope: () => 'session-1',
    onError,
    ...overrides,
  });
  return { runner, apiGet, apiPost, setEnabledAgents, onError, setPush: (v: boolean) => { push = v; } };
}

describe('createAgentsSyncRunner', () => {
  it('collapses concurrent syncs into one GET and one POST', async () => {
    const { runner, apiGet, apiPost, setEnabledAgents } = setup();
    await Promise.all([runner.sync(), runner.sync(), runner.sync()]);
    expect(apiGet).toHaveBeenCalledTimes(1);
    expect(apiPost).toHaveBeenCalledTimes(1);
    expect(setEnabledAgents).toHaveBeenCalledTimes(1);
  });

  it('rescans on later calls but skips POST when payload is unchanged', async () => {
    const { runner, apiGet, apiPost } = setup();
    await runner.sync();
    await runner.sync();
    expect(apiGet).toHaveBeenCalledTimes(2);
    expect(apiPost).toHaveBeenCalledTimes(1);
  });

  it('pushes again when payload changes or after reset', async () => {
    const { runner, apiGet, apiPost } = setup();
    const updated = { coder: { ...agentsA.coder, description: 'updated' } };
    await runner.sync();
    await runner.sync();
    apiGet.mockImplementationOnce(async () => ({ success: true, agents: updated }));
    await runner.sync();
    expect(apiPost).toHaveBeenCalledTimes(2);

    runner.reset();
    apiGet.mockImplementationOnce(async () => ({ success: true, agents: updated }));
    await runner.sync();
    expect(apiPost).toHaveBeenCalledTimes(3);
  });

  it('does not push while disposition is not push and does not remember the payload', async () => {
    const { runner, apiGet, apiPost, setPush } = setup();
    setPush(false);
    await runner.sync();
    expect(apiPost).not.toHaveBeenCalled();
    setPush(true);
    await runner.sync();
    expect(apiPost).toHaveBeenCalledTimes(1);
    expect(apiGet).toHaveBeenCalledTimes(2);
  });

  it('retries after a failed POST', async () => {
    const { runner, apiPost, onError } = setup();
    apiPost.mockRejectedValueOnce(new Error('boom'));
    await runner.sync();
    expect(onError).toHaveBeenCalledTimes(1);
    await runner.sync();
    expect(apiPost).toHaveBeenCalledTimes(2);
  });
});
