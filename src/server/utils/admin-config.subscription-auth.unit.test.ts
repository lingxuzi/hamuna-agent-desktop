// Regression guard for the subscription auth-kind allowlist.
//
// The builtin gate and the materializer each used to hard-code
// "host-managed-oauth" as the only kind they accept. Both now read one shared
// set, and these tests pin the kinds apart so the next auth kind cannot
// silently miss one of them.

import { describe, expect, it } from 'vitest';

import {
  BUILTIN_MATERIALIZABLE_AUTH_KINDS,
  materializeProviderRouteEnv,
  resolveSubscriptionAuthKind,
} from './admin-config';
import type { AdminAppConfig } from './admin-config';
import { XAI_SUBSCRIPTION_API_BASE_URL, XAI_SUBSCRIPTION_PROVIDER_ID } from '../../shared/config-types';

const config = {
  providers: [
    {
      id: XAI_SUBSCRIPTION_PROVIDER_ID,
      name: 'Grok（订阅）',
      type: 'subscription',
      subscriptionAuth: { kind: 'host-managed-oauth' },
      config: { baseUrl: XAI_SUBSCRIPTION_API_BASE_URL },
      apiProtocol: 'openai',
      upstreamFormat: 'responses',
    },
  ],
} as unknown as AdminAppConfig;

describe('builtin subscription auth allowlist', () => {
  it('classifies Grok subscription as host-managed-oauth', () => {
    expect(resolveSubscriptionAuthKind(XAI_SUBSCRIPTION_PROVIDER_ID, config)).toBe('host-managed-oauth');
  });

  it('accepts host-managed-oauth as builtin-materializable', () => {
    expect(BUILTIN_MATERIALIZABLE_AUTH_KINDS.has('host-managed-oauth')).toBe(true);
  });

  it('materializes a host-managed-oauth subscription route into a real ProviderEnv', () => {
    const env = materializeProviderRouteEnv(
      { kind: 'subscription', providerId: XAI_SUBSCRIPTION_PROVIDER_ID, model: 'grok-4.5' },
      config,
    );

    expect(env).toMatchObject({
      providerId: XAI_SUBSCRIPTION_PROVIDER_ID,
      baseUrl: XAI_SUBSCRIPTION_API_BASE_URL,
      credentialSource: { kind: 'managed-oauth', providerId: XAI_SUBSCRIPTION_PROVIDER_ID },
    });
  });

  it('keeps sdk-native, runtime-managed and unknown kinds out of the allowlist', () => {
    // sdk-native rides the 'subscription' sentinel and deliberately gets no
    // base URL / key injection; runtime-managed belongs to an external runtime
    // (Codex / Claude Code). Neither may be handed to the builtin SDK.
    expect(BUILTIN_MATERIALIZABLE_AUTH_KINDS.has('sdk-native')).toBe(false);
    expect(BUILTIN_MATERIALIZABLE_AUTH_KINDS.has('runtime-managed')).toBe(false);
    expect(BUILTIN_MATERIALIZABLE_AUTH_KINDS.has(undefined)).toBe(false);
  });
});
