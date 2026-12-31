import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  metadata: undefined as Record<string, unknown> | undefined,
  data: undefined as { messages: unknown[] } | undefined,
}));

vi.mock('../SessionStore', () => ({
  getSessionMetadata: vi.fn(() => mocks.metadata),
  getSessionData: vi.fn(() => mocks.data),
  getSessionDataAsync: vi.fn(async () => mocks.data),
  saveSessionMetadata: vi.fn(),
  saveSessionMessages: vi.fn(),
  updateSessionMetadata: vi.fn(),
}));

import {
  getExternalSessionModel,
  getExternalSessionPermissionMode,
  getExternalSessionReasoningEffort,
  restoreExternalSessionState,
  updateExternalRuntimeConfig,
} from './external-session';

const originalRuntime = process.env.HAMUNA_RUNTIME;

describe('external runtime config snapshot guard', () => {
  beforeEach(async () => {
    vi.clearAllMocks();
    process.env.HAMUNA_RUNTIME = 'codex';
    mocks.data = { messages: [] };
    mocks.metadata = {
      id: 'snapshot-session',
      runtime: 'codex',
      source: 'desktop',
      configSnapshotAt: '2026-06-21T00:00:00.000Z',
      model: 'snapshot-model',
      permissionMode: 'full-auto',
      reasoningEffort: 'high',
    };
    await restoreExternalSessionState('snapshot-session', '/workspace', { type: 'desktop' });
  });

  afterEach(() => {
    if (originalRuntime === undefined) {
      delete process.env.HAMUNA_RUNTIME;
    } else {
      process.env.HAMUNA_RUNTIME = originalRuntime;
    }
  });

  it('does not let IM runtime config sync mutate snapshotted desired state', async () => {
    const result = await updateExternalRuntimeConfig(
      {
        model: 'channel-model',
        permissionMode: 'full-auto',
        reasoningEffort: 'xhigh',
      },
      { source: 'im-sync' },
    );

    expect(result).toMatchObject({
      success: true,
      status: 'noop',
      warnings: ['snapshot-authoritative fields skipped: model,permissionMode,reasoningEffort'],
    });
    expect(getExternalSessionModel()).toBe('snapshot-model');
    expect(getExternalSessionPermissionMode()).toBe('full-auto');
    expect(getExternalSessionReasoningEffort()).toBe('high');
  });
});
