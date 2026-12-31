import type * as AgentSdk from '@anthropic-ai/claude-agent-sdk';

/**
 * Load `@anthropic-ai/claude-agent-sdk` on first use instead of at module load.
 *
 * The SDK is a ~4.4MB module whose evaluation costs ~250-300ms on every Node
 * sidecar boot. Almost nothing on the boot path actually calls it: resuming a
 * session with `sdkSessionId` never probes the SDK transcript, and `/health/ready`
 * only waits for session metadata + transcript load. Static imports in
 * agent-session / provider-verify / subscription-auth made every sidecar pay
 * that cost before it could listen. Dynamic import is cached after the first
 * call, so later callers get the same singleton module for free.
 */
let cached: Promise<typeof AgentSdk> | null = null;

export function loadAgentSdk(): Promise<typeof AgentSdk> {
  return (cached ??= import('@anthropic-ai/claude-agent-sdk'));
}
