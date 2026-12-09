import type { AgentConfig } from '../../shared/types/agent';
import {
  buildRuntimeChangePatch,
  coerceModelForRuntime,
  coercePermissionModeForRuntime,
  type RuntimeSource,
  type RuntimeType,
} from '../../shared/types/runtime';
import { coerceReasoningEffortSettingForRuntime } from '../../shared/reasoningEffort';
import type { SessionMetadata } from '../types/session';
import { CODEX_SUBSCRIPTION_PROVIDER_ID } from '../../shared/config-types';
import { createConcreteProviderRoute, type ProviderRoute } from '../../shared/providerRoute';
import { createRuntimeBackedProviderIdentity } from '../../shared/providerExecution';

/**
 * Session config snapshot helpers (v0.1.69).
 *
 * Two independent helpers for two owner policies. **Do not** collapse them
 * into an enum-dispatched single function — the split is intentional
 * pit-of-success: each call site self-documents which snapshot policy it
 * wants, and a compile error is the only thing that can silently change
 * behavior when a new field is added.
 *
 * Callers feed the returned `Partial<SessionMetadata>` to
 * `createSessionMetadata(agentDir, snapshot)`. Hand-assembling snapshot
 * fields outside these helpers is forbidden (see PRD §6.2 Pit-of-success).
 */

/**
 * Payload set captured by the "owned session" snapshot policy. Single
 * source of truth for "what to copy from agent config into a session
 * being frozen". Referenced by:
 *   - `snapshotForOwnedSession()` below (desktop/Cron creation path)
 *   - `/api/session/freeze` endpoint (v0.2.14+ runtime-change detach)
 *   - Rust `OwnedSessionSnapshot` in `src-tauri/src/im/runtime_change.rs`
 *     (v0.2.14+ — must keep field set in lock-step with this type)
 *
 * `configSnapshotAt` is INTENTIONALLY EXCLUDED from this Pick — it's the
 * "this session is frozen" marker, stamped by the writer (sidecar
 * `/api/session/freeze` and Rust file-lock fallback) at write time, not
 * passed through the snapshot payload. Mixing it into the payload caused
 * TS↔Rust drift in the v0.2.14 first-cut review. (review-by-codex F2.)
 *
 * `enabledPluginIds` is optional and currently only Node/desktop paths can
 * populate it; Rust IM freeze does not track Claude cc-plugin state and may
 * omit it. Omission means "freeze with no session plugin override", never
 * "fall back to Agent" once `configSnapshotAt` exists.
 */
export type OwnedSessionSnapshot = Pick<
  SessionMetadata,
  | 'runtime'
  | 'runtimeSource'
  | 'model'
  | 'reasoningEffort'
  | 'permissionMode'
  | 'mcpEnabledServers'
  | 'enabledPluginIds'
  | 'enabledOfficialToolIds'
  | 'providerId'
  | 'providerRoute'
  | 'providerExecutionIdentity'
  | 'providerEnvJson'
>;
// #324 — `reasoningEffort` is a DOCUMENTED divergence from the Rust mirror
// (`runtime_change.rs::OwnedSessionSnapshot` does NOT carry it): Rust never
// tracks effort state (it is deliberately not part of sync_ai_config, same
// one-direction design as #327), so the runtime-change freeze path cannot
// supply it. That is safe: the freeze endpoint skips absent fields (never
// clears), and a live-follow session being frozen falls back to
// `agent.reasoningEffort`, which survives a runtime change un-scrubbed —
// the resolved value is identical. Desktop/cron creation (this file) is the
// path that must capture it, and does.

/**
 * IM (Agent channel) owner — live-follow policy (D4).
 *
 * IM sessions deliberately do NOT snapshot model/permission/mcp; each message
 * re-resolves `agent + channel.overrides` live so the Telegram/Feishu/etc. peer
 * tracks the Agent's current config. Only `runtime` is recorded, because runtime
 * drift triggers session fork at the Router layer (sidecar.rs + router.rs) and
 * needs a stable reference.
 *
 * `runtimeSessionId` is left absent — it is filled in by the runtime on first
 * `session/new` / thread creation.
 */
export interface SessionSnapshotRuntimeOptions {
  /**
   * Runtime the session is being materialized for. Used when a caller creates a
   * session as part of a runtime switch before the AgentConfig patch is written.
   */
  runtimeOverride?: RuntimeType;
  /**
   * Source half of the runtime identity. `codex/system-cli` and
   * `codex/managed-provider` are different owners.
   */
  runtimeSourceOverride?: RuntimeSource;
  /**
   * Caller-owned readiness decision for provider-backed Managed Codex. Snapshot
   * helpers stay pure and do not read config.json themselves.
   */
  managedCodexProviderReady?: boolean;
  /**
   * 运行时真正会用的 builtin provider/model，由调用方用 `resolveWorkspaceConfig`
   * 解析后传入（本 helper 保持不读 config.json）。
   *
   * 为什么需要：AgentConfig 可以完全不指定 provider —— 此时运行时用的是
   * `config.defaultProviderId` + 该 provider 的 `primaryModel`。没有前端
   * payload 的自动化会话（cron / task）只从 Agent 抄快照，就会出生为
   * 「configSnapshotAt 存在但 provider/model 为空」：恢复时 `resolveSessionConfig`
   * 的 owned 分支只信快照 → 落回 subscription/default，随后渲染器用当前 Tab
   * 的选择把它覆写 → 跨 provider 历史边界（旧 transcript 被丢弃、AskUserQuestion
   * 卡片随事件 id 一起消失）。带上这层兜底，快照才与「真正运行的」一致。
   */
  resolvedBuiltinSelection?: {
    providerId?: string;
    model?: string;
  };
}

function agentForSnapshotRuntime(
  agent: AgentConfig,
  options?: SessionSnapshotRuntimeOptions,
): AgentConfig {
  const currentRuntime = agent.runtime ?? 'builtin';
  const targetRuntime = options?.runtimeOverride ?? currentRuntime;
  if (targetRuntime === currentRuntime) return agent;

  const runtimePatch = buildRuntimeChangePatch(agent.runtimeConfig, targetRuntime);
  return {
    ...agent,
    runtime: runtimePatch.runtime,
    runtimeConfig: runtimePatch.runtimeConfig,
  };
}

function shouldSnapshotManagedCodexProvider(
  agent: AgentConfig,
  options?: SessionSnapshotRuntimeOptions,
): agent is AgentConfig & {
  providerId: typeof CODEX_SUBSCRIPTION_PROVIDER_ID;
  model: string;
} {
  // runtimeOverride alone is an explicit runtime operation (runtime switch,
  // prepared runtime birth, etc.). Do not let a stale Agent.providerId=codex-sub
  // turn that operation back into a provider-owned managed Codex session. When
  // runtimeSourceOverride is also managed-provider, the caller supplied the full
  // runtime identity and the provider-backed owner should be preserved.
  const isImplicitAgentRuntime = options?.runtimeOverride === undefined;
  const isExplicitManagedCodexRuntime =
    options?.runtimeOverride === 'codex'
    && options?.runtimeSourceOverride === 'managed-provider';
  return (isImplicitAgentRuntime || isExplicitManagedCodexRuntime)
    && options?.managedCodexProviderReady === true
    && agent.providerId === CODEX_SUBSCRIPTION_PROVIDER_ID
    && typeof agent.model === 'string'
    && agent.model.trim().length > 0;
}

export function snapshotForImSession(
  agent: AgentConfig,
  options?: SessionSnapshotRuntimeOptions,
): Partial<SessionMetadata> {
  if (shouldSnapshotManagedCodexProvider(agent, options)) {
    return {
      runtime: 'codex',
      runtimeSource: 'managed-provider',
    };
  }
  const snapshotAgent = agentForSnapshotRuntime(agent, options);
  const runtime = snapshotAgent.runtime ?? 'builtin';
  return {
    runtime,
    runtimeSource: runtime !== 'builtin'
      ? (options?.runtimeSourceOverride ?? snapshotAgent.runtimeConfig?.source ?? 'system-cli')
      : undefined,
  };
}

/**
 * Desktop Tab / Cron owner — full-snapshot policy (D2, D3, D9).
 *
 * Desktop sessions own their config: once created, the session is self-contained
 * and is not affected by later changes to AgentConfig (D1). Cron `new_task`
 * tick creates a fresh snapshot each run (every tick reads current Agent);
 * Cron `current_session` freezes at first creation and reuses forever.
 *
 * Return shape = `OwnedSessionSnapshot` payload + the writer-stamped
 * `configSnapshotAt` marker. For the desktop-creation path, "writer" =
 * this function (we stamp `now` here). For the runtime-change freeze path,
 * the writers (`/api/session/freeze` endpoint and Rust file-lock fallback)
 * stamp `configSnapshotAt` themselves so the marker reflects when the
 * write actually committed — those callers should pass `OwnedSessionSnapshot`
 * by itself, not the return of this function.
 *
 * **Runtime-aware model/permission capture (issue #224).** `SessionMetadata.model`
 * is overloaded — for builtin runtime it holds the SDK / provider model
 * (`agent.model`), for external runtimes it holds the CLI's model id
 * (`agent.runtimeConfig.model`). The interactive write path in
 * `renderer/api/persistInputOption.ts::buildSnapshotPatch` already encodes
 * this dispatch. Snapshot creation must match: previously this helper
 * blindly captured `agent.model` even for external runtimes, leaking a
 * Claude/builtin model name into a Codex/Gemini session snapshot. The cron
 * `followAgent` resolution path then promoted that into
 * `runtimeConfig.model`, which Codex CLI rejects (issue #224).
 */
export function snapshotForOwnedSession(
  agent: AgentConfig,
  options?: SessionSnapshotRuntimeOptions,
): OwnedSessionSnapshot & Pick<SessionMetadata, 'configSnapshotAt'> {
  if (shouldSnapshotManagedCodexProvider(agent, options)) {
    const providerExecutionIdentity = createRuntimeBackedProviderIdentity({
      providerId: CODEX_SUBSCRIPTION_PROVIDER_ID,
      model: agent.model,
    });
    return {
      runtime: providerExecutionIdentity.runtime,
      runtimeSource: providerExecutionIdentity.runtimeSource,
      model: providerExecutionIdentity.model,
      reasoningEffort: coerceReasoningEffortSettingForRuntime(
        agent.runtimeConfig?.reasoningEffort,
        providerExecutionIdentity.runtime,
      ),
      permissionMode: coercePermissionModeForRuntime(
        agent.runtimeConfig?.permissionMode,
        providerExecutionIdentity.runtime,
      ),
      mcpEnabledServers: agent.mcpEnabledServers ? [...agent.mcpEnabledServers] : undefined,
      enabledPluginIds: agent.enabledPluginIds ? [...agent.enabledPluginIds] : undefined,
      enabledOfficialToolIds: agent.enabledOfficialToolIds ? [...agent.enabledOfficialToolIds] : undefined,
      providerId: providerExecutionIdentity.providerId,
      providerRoute: undefined,
      providerExecutionIdentity,
      providerEnvJson: undefined,
      configSnapshotAt: new Date().toISOString(),
    };
  }
  const snapshotAgent = agentForSnapshotRuntime(agent, options);
  const runtime = snapshotAgent.runtime ?? 'builtin';
  const isExternal = runtime !== 'builtin';
  const hasStaleManagedProviderId = snapshotAgent.providerId === CODEX_SUBSCRIPTION_PROVIDER_ID;
  const resolvedSelection = !isExternal && !hasStaleManagedProviderId
    ? options?.resolvedBuiltinSelection
    : undefined;
  // Agent 显式指定的 provider 优先；缺省时才落回运行时解析出的全局兜底。
  // model 反过来用解析结果优先：它已经包含 provider.primaryModel 兜底
  // （agent.model 为空时运行时也会取 primaryModel）。
  const builtinProviderId = !isExternal && !hasStaleManagedProviderId
    ? (snapshotAgent.providerId ?? resolvedSelection?.providerId)
    : undefined;
  const model = isExternal
    ? coerceModelForRuntime(snapshotAgent.runtimeConfig?.model, runtime)
    : (hasStaleManagedProviderId
      ? undefined
      : (resolvedSelection?.model ?? snapshotAgent.model));
  const providerRoute: ProviderRoute | undefined = builtinProviderId && model
    ? createConcreteProviderRoute(builtinProviderId, model)
    : undefined;
  return {
    runtime,
    runtimeSource: isExternal
      ? (options?.runtimeSourceOverride ?? snapshotAgent.runtimeConfig?.source ?? 'system-cli')
      : undefined,
    model,
    // #324 — same runtime-aware dispatch as model (issue #224 rationale).
    reasoningEffort: isExternal
      ? coerceReasoningEffortSettingForRuntime(snapshotAgent.runtimeConfig?.reasoningEffort, runtime)
      : snapshotAgent.reasoningEffort,
    permissionMode: isExternal
      ? coercePermissionModeForRuntime(snapshotAgent.runtimeConfig?.permissionMode, runtime)
      : snapshotAgent.permissionMode,
    mcpEnabledServers: snapshotAgent.mcpEnabledServers ? [...snapshotAgent.mcpEnabledServers] : undefined,
    enabledPluginIds: snapshotAgent.enabledPluginIds ? [...snapshotAgent.enabledPluginIds] : undefined,
    enabledOfficialToolIds: snapshotAgent.enabledOfficialToolIds ? [...snapshotAgent.enabledOfficialToolIds] : undefined,
    providerId: builtinProviderId,
    providerRoute,
    providerExecutionIdentity: undefined,
    providerEnvJson: isExternal || providerRoute || hasStaleManagedProviderId
      ? undefined
      : snapshotAgent.providerEnvJson,
    configSnapshotAt: new Date().toISOString(),
  };
}
