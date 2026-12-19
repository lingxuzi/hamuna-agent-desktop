import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';

/**
 * 回归：「新对话用户说了一句话之后回溯，出现两个 session 且错乱」。
 *
 * 场景：新会话只有一条 user 消息（及回复），回溯到第一条 user 消息之前。
 * 此时没有 lastAssistantUuid → rewindSession 走 fresh-start 分支。
 * 旧实现 `setCurrentSessionId(randomUUID())` 让 sidecar 单方面换 app session id，
 * 前端 tab / Rust port 映射仍绑旧 id，下次发送写进新 id → 侧边栏多一条会话。
 * 另外 old 落盘游标早退导致 target=0 时旧 JSONL 未截断，旧消息残留。
 *
 * 直接加载真实 agent-session + SessionStore（与 provider-boundary 测试同理，走
 * integration 池），在临时 HOME 下从真实 SessionStore 读写，验证身份和磁盘状态。
 */
describe('rewindSession fresh-start keeps app session identity', () => {
  const tempDirs: string[] = [];

  afterEach(() => {
    vi.unstubAllEnvs();
    vi.resetModules();
    for (const dir of tempDirs.splice(0)) {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('rewinding the first user message keeps sessionId, truncates JSONL to empty, and resets auto title', async () => {
    const home = mkdtempSync(join(tmpdir(), 'hamuna-rewind-home-'));
    const workspace = mkdtempSync(join(tmpdir(), 'hamuna-rewind-ws-'));
    tempDirs.push(home, workspace);
    vi.stubEnv('HOME', home);
    vi.stubEnv('USERPROFILE', home);
    vi.resetModules();

    const store = await import('../SessionStore');
    const sessionId = '11111111-2222-4333-8444-555555555555';
    await store.createSession(workspace, {
      id: sessionId,
      title: 'first user message',
      titleSource: 'default',
      agentDir: workspace,
    });
    const stored = await store.saveSessionMessages(sessionId, [
      {
        id: '0',
        role: 'user',
        content: 'hello from fresh chat',
        timestamp: '2026-07-14T10:00:00.000Z',
        sdkUuid: 'user-uuid-0',
      },
      {
        id: '1',
        role: 'assistant',
        content: 'hi',
        timestamp: '2026-07-14T10:00:01.000Z',
        sdkUuid: 'assistant-uuid-1',
      },
    ]);
    expect(stored.ok).toBe(true);

    const agent = await import('../agent-session');
    await agent.initializeAgent(workspace, null, sessionId, { preWarmDisabled: true });
    expect(agent.getSessionId()).toBe(sessionId);

    const result = await agent.rewindSession('0');

    expect(result).toMatchObject({ success: true, content: 'hello from fresh chat' });
    expect(agent.getSessionId()).toBe(sessionId);
    expect(store.getSessionData(sessionId)?.messages ?? []).toEqual([]);
    expect(store.getSessionMetadata(sessionId)?.title).toBe('New Chat');
  });
});
