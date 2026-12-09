import { describe, expect, it } from 'vitest';
import type { AgentConfig } from '../../shared/types/agent';
import { createMaterializedSessionMetadata } from './session-materialization';

function makeAgent(overrides: Partial<AgentConfig> = {}): AgentConfig {
  return {
    id: 'agent-1',
    name: 'Agent',
    workspacePath: '/tmp/ws',
    createdAt: new Date(0).toISOString(),
    updatedAt: new Date(0).toISOString(),
    ...overrides,
  } as AgentConfig;
}

/**
 * 回归：自动化会话（cron/task 懒建档）没有前端 payload 补 provider。
 * 快照只抄 AgentConfig 时，Agent 未指定 provider 的会话会出生为
 * 「configSnapshotAt 存在、provider/model 空」，恢复时 owned 分支落回
 * subscription/default，再被渲染器用当前 Tab 的选择覆写 → 跨 provider
 * 历史边界，旧 transcript 与 AskUserQuestion 卡片一起失效。
 */
describe('createMaterializedSessionMetadata — resolvedBuiltinSelection', () => {
  it('owned 场景冻结调用方解析出的 provider/model', () => {
    const meta = createMaterializedSessionMetadata({
      agentDir: '/tmp/ws',
      sessionId: 's-1',
      scenario: 'cron',
      agent: makeAgent(),
      resolvedBuiltinSelection: { providerId: 'custom-abc', model: 'my-model' },
    });
    expect(meta.providerId).toBe('custom-abc');
    expect(meta.model).toBe('my-model');
    expect(meta.providerRoute).toEqual({
      kind: 'provider',
      providerId: 'custom-abc',
      model: 'my-model',
    });
    expect(meta.configSnapshotAt).toBeTruthy();
    expect(meta.origin).toMatchObject({ kind: 'automation', surface: 'cron' });
  });

  it('Agent 显式 provider 优先，model 由解析结果补 primaryModel', () => {
    const meta = createMaterializedSessionMetadata({
      agentDir: '/tmp/ws',
      sessionId: 's-2',
      scenario: 'desktop',
      agent: makeAgent({ providerId: 'agent-p' } as Partial<AgentConfig>),
      resolvedBuiltinSelection: { providerId: 'agent-p', model: 'primary-model' },
    });
    expect(meta.providerId).toBe('agent-p');
    expect(meta.model).toBe('primary-model');
  });

  it('live-follow（im）不冻结 provider/model', () => {
    const meta = createMaterializedSessionMetadata({
      agentDir: '/tmp/ws',
      sessionId: 's-3',
      scenario: 'im',
      agent: makeAgent(),
      resolvedBuiltinSelection: { providerId: 'custom-abc', model: 'my-model' },
    });
    expect(meta.providerId).toBeUndefined();
    expect(meta.model).toBeUndefined();
    expect(meta.configSnapshotAt).toBeUndefined();
  });

  it('不传解析结果时行为不变（回归）', () => {
    const meta = createMaterializedSessionMetadata({
      agentDir: '/tmp/ws',
      sessionId: 's-4',
      scenario: 'cron',
      agent: makeAgent(),
    });
    expect(meta.providerId).toBeUndefined();
    expect(meta.model).toBeUndefined();
    expect(meta.configSnapshotAt).toBeTruthy();
  });
});
