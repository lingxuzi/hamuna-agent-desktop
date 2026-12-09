import { isPendingSessionId } from '../../shared/constants';

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function isUuidSessionId(value: string | null | undefined): value is string {
  return typeof value === 'string' && UUID_RE.test(value);
}

/**
 * system_init 到达时决定 app Session 身份是否改名。返回生效的 app sessionId。
 *
 * sessionId 是 owner（Tab / Rust session→port 注册表 / SessionStore / SSE 路由）持有的
 * 身份键。sidecar 只能在两种情况下采纳 SDK 铸造的 UUID：
 *   - `pending-{tabId}`：前端给新 tab 的占位符，SDK 给的才是真 id
 *   - 非 UUID：旧 `cron-im-{uuid}` 遗留格式，SDK 不接受它做 resume
 *
 * 已经持有真实 UUID 的会话一律保持不动 —— 即使 SDK 返回了另一个 id（跨 provider
 * 历史边界时我们用 pendingFreshSdkTranscriptId 主动换 transcript）。改名会让 owner
 * 持有的事件过滤键失配：带新 id 的 SSE 被前端判为 stale 丢弃，AskUserQuestion 卡片
 * 永远不出现，侧边栏还会多出一条指向同进程的重复会话。
 */
export function resolveSdkSystemInitSessionId(params: {
  appSessionId: string;
  sdkSessionId: string | undefined;
}): string {
  const { appSessionId, sdkSessionId } = params;
  if (!isUuidSessionId(sdkSessionId)) return appSessionId;
  const ownsPlaceholderId = isPendingSessionId(appSessionId) || !isUuidSessionId(appSessionId);
  return ownsPlaceholderId ? sdkSessionId : appSessionId;
}
