import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isUuidSessionId,
  resolveSdkSystemInitSessionId,
} from './session-identity';

const APP_ID = 'b1294b22-1111-4aaa-8bbb-cccccccccccc';
const FRESH_SDK_ID = '9c7a4797-2222-4aaa-8bbb-dddddddddddd';

/**
 * 回归：定时任务会话（Rust 预留 UUID 的真实 id）在用户回复时跨 provider
 * 历史边界，旧实现 `setCurrentSessionId(randomUUID())` 铸造新 app id →
 * 前端 tab 把带新 id 的 SSE 全判为 stale，AskUserQuestion 卡片不出现，
 * 侧边栏多一条重复会话，最终 1 session : 2 sidecars。
 */
describe('resolveSdkSystemInitSessionId', () => {
  it('pending 占位符采纳 SDK 铸造的 UUID（新 tab 建档）', () => {
    expect(resolveSdkSystemInitSessionId({
      appSessionId: 'pending-tab-42',
      sdkSessionId: FRESH_SDK_ID,
    })).toBe(FRESH_SDK_ID);
  });

  it('旧非 UUID 格式（cron-im-{uuid}）采纳 SDK UUID', () => {
    expect(resolveSdkSystemInitSessionId({
      appSessionId: 'cron-im-b1294b22',
      sdkSessionId: FRESH_SDK_ID,
    })).toBe(FRESH_SDK_ID);
  });

  it('已持有真实 UUID 的会话不因 SDK 返回另一个 id 而改名', () => {
    expect(resolveSdkSystemInitSessionId({
      appSessionId: APP_ID,
      sdkSessionId: FRESH_SDK_ID,
    })).toBe(APP_ID);
  });

  it('SDK id 与 app id 相同时保持原 id', () => {
    expect(resolveSdkSystemInitSessionId({
      appSessionId: APP_ID,
      sdkSessionId: APP_ID,
    })).toBe(APP_ID);
  });

  it('SDK 没给 id 时保持原 id', () => {
    expect(resolveSdkSystemInitSessionId({
      appSessionId: APP_ID,
      sdkSessionId: undefined,
    })).toBe(APP_ID);
  });

  it('isUuidSessionId 只认标准 UUID', () => {
    expect(isUuidSessionId(APP_ID)).toBe(true);
    expect(isUuidSessionId('pending-tab-42')).toBe(false);
    expect(isUuidSessionId(undefined)).toBe(false);
  });
});

describe('resetForProviderHistoryBoundary', () => {
  it('不铸造新的 app session id（身份只归 owner）', () => {
    const source = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '..', 'agent-session.ts'),
      'utf8',
    );
    const start = source.indexOf('function resetForProviderHistoryBoundary');
    expect(start).toBeGreaterThan(0);
    const body = source.slice(start, source.indexOf('\n}', start));
    expect(body).not.toContain('setCurrentSessionId');
    // 只换 SDK 侧 transcript
    expect(body).toContain('pendingFreshSdkTranscriptId');
  });
});


describe('rewindSession fresh-start branch', () => {
  /**
   * 回归：新对话只有一条 user message 时回溯到它之前 → 没有 lastAssistantUuid，
   * 进入 fresh-start 分支。旧实现 `setCurrentSessionId(randomUUID())` 让 sidecar
   * 单方面换 app session id，前端 tab / Rust port 映射仍绑旧 id → 下次发送写入
   * 新 id，侧边栏多出一条会话且当前 tab 历史错位。
   */
  it('只换 SDK transcript id，不改 app session id，并强制截断落盘', () => {
    const source = readFileSync(
      join(dirname(fileURLToPath(import.meta.url)), '..', 'agent-session.ts'),
      'utf8',
    );
    const start = source.indexOf('export async function rewindSession(');
    expect(start).toBeGreaterThan(0);
    const end = source.indexOf('/**\n * Fork session:', start);
    expect(end).toBeGreaterThan(start);
    const body = source.slice(start, end);

    expect(body).not.toContain('setCurrentSessionId');
    expect(body).toContain('pendingFreshSdkTranscriptId = randomUUID();');
    expect(body).toContain('forceRewrite: true');
  });
});
