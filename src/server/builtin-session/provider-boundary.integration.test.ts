import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';
import { configState, resetConfigForTest, setProviderEnv } from './config';

/**
 * 2026-12-09 13:57「在 tab 里聊天却凭空多出一个对话」的回归护栏。
 *
 * sidecar 以 subscription 起（currentProviderEnv 从未写过），用户第一次发送带的是
 * custom provider —— 跨 provider 历史边界，但会话根本没有 SDK transcript 可换。
 * 旧实现照样铸造 fresh transcript id，SDK 用新 id 起新对话并改写
 * SessionMetadata.sdkSessionId，前端仍绑旧 id → 新对话里的消息全按 stale 丢弃。
 *
 * 直接加载真实 agent-session / config（同一个模块实例），不抽函数体源码去
 * `new Function` 跑：那份拷贝在独立 ESM 图里执行，读到的模块级变量可能是陈旧值
 * （本护栏初版就因此假红）。代价是 agent-session 有进程级单例，只能进 integration 池。
 */
const SRC = readFileSync(new URL('../agent-session.ts', import.meta.url), 'utf8');
const CUSTOM = { providerId: 'custom-1', baseUrl: 'http://localhost:20128/v1', apiProtocol: 'anthropic' } as const;

it('边界不碰 provider 状态，也不在没有 provider 的会话上多做动作', async () => {
  const m = await import('../agent-session');
  resetConfigForTest();
  setProviderEnv(undefined);
  m.resetForProviderHistoryBoundary();
  expect(configState.currentProviderEnv).toBeUndefined();

  setProviderEnv({ ...CUSTOM });
  m.resetForProviderHistoryBoundary();
  // 换 transcript ≠ 换 endpoint：provider 状态不被 reset 清掉。
  expect(configState.currentProviderEnv).toEqual({ ...CUSTOM });
});

it('铸造 fresh transcript 的门是 currentProviderEnv', () => {
  // 删掉这道守卫 = 13:57 事故复现（订阅会话在首个 provider 消息时被切成另一条对话）。
  const fn = SRC.slice(SRC.indexOf('export function resetForProviderHistoryBoundary(): void {'));
  const body = fn.slice(0, fn.indexOf('\n}\n'));
  expect(body).toMatch(/if \(configState\.currentProviderEnv !== undefined\) \{\s*pendingFreshSdkTranscriptId = randomUUID\(\);/);
});
