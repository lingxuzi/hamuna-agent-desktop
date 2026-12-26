/**
 * MCP OAuth Discovery
 *
 * Implements:
 * - RFC 9728: Protected Resource Metadata
 * - RFC 8414: Authorization Server Metadata
 *
 * Two-step discovery:
 *   1. GET {mcpUrl}/.well-known/oauth-protected-resource → auth server URL
 *   2. GET {authServer}/.well-known/oauth-authorization-server → endpoints
 *
 * Fallback: If step 1 fails, try step 2 directly on mcpUrl.
 */

import type { OAuthServerMetadata, DiscoveryCache } from './types';
import { fetchWithGeneralProxy } from '../utils/cancellation';

const TIMEOUT_MS = 10000;

/**
 * 三类结果必须分开：网络失败（超时 / 连接被重置 / DNS）和「服务器回话了但没有元数据」
 * （404 / 非 JSON）是两码事。以前两种都压成 null，调用方只能报「OAuth metadata not found」，
 * 用户看到的是「请手动填凭据」这种对自己没用的指引，日志里也查不到真实原因。
 */
type WellKnown =
  | { kind: 'ok'; data: unknown }
  | { kind: 'no-metadata' }
  | { kind: 'network-error'; error: string };

async function fetchWellKnown(wellKnown: string): Promise<WellKnown> {
  let res: Response;
  try {
    res = await fetchWithGeneralProxy(wellKnown, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (err) {
    return { kind: 'network-error', error: err instanceof Error ? err.message : String(err) };
  }
  if (!res.ok) return { kind: 'no-metadata' };
  try {
    return { kind: 'ok', data: await res.json() };
  } catch {
    // 200 但返回不是 JSON（例：SPA 兜底 HTML）——等于这里没有元数据，不是网络故障
    return { kind: 'no-metadata' };
  }
}

/**
 * Discover the OAuth authorization server for an MCP resource (RFC 9728).
 * Returns the auth server URL(s) or null if not a protected resource.
 */
async function discoverProtectedResource(
  mcpUrl: string,
): Promise<{ result: { authorizationServers: string[]; scopes?: string[] } | null; networkError?: string }> {
  const url = new URL(mcpUrl);
  const baseUrl = `${url.protocol}//${url.host}`;
  const wellKnown = `${baseUrl}/.well-known/oauth-protected-resource`;

  const fetched = await fetchWellKnown(wellKnown);
  if (fetched.kind === 'network-error') return { result: null, networkError: fetched.error };
  if (fetched.kind === 'no-metadata') return { result: null };

  const data = fetched.data as {
    resource?: string;
    authorization_servers?: string[];
    scopes_supported?: string[];
  };
  if (data.authorization_servers?.length) {
    console.log(`[mcp-oauth] Protected Resource Metadata found: auth servers = ${data.authorization_servers.join(', ')}`);
    return {
      result: {
        authorizationServers: data.authorization_servers,
        scopes: data.scopes_supported,
      },
    };
  }
  return { result: null };
}

/**
 * Discover OAuth Authorization Server Metadata (RFC 8414).
 * Returns the full metadata including endpoints.
 */
async function discoverAuthServerMetadata(
  authServerUrl: string,
): Promise<{ result: OAuthServerMetadata | null; networkError?: string }> {
  const url = new URL(authServerUrl);
  const baseUrl = `${url.protocol}//${url.host}`;
  const wellKnown = `${baseUrl}/.well-known/oauth-authorization-server`;

  const fetched = await fetchWellKnown(wellKnown);
  if (fetched.kind === 'network-error') return { result: null, networkError: fetched.error };
  if (fetched.kind === 'no-metadata') return { result: null };

  const metadata = fetched.data as OAuthServerMetadata;
  if (metadata.authorization_endpoint && metadata.token_endpoint) {
    console.log(`[mcp-oauth] Auth Server Metadata found at ${wellKnown}`);
    return { result: metadata };
  }
  return { result: null };
}

/**
 * Full OAuth discovery flow for an MCP server, with the failure reason kept apart.
 *
 * 1. Try Protected Resource Metadata → get auth server URL
 * 2. Fetch Auth Server Metadata from that URL
 * 3. Fallback: try Auth Server Metadata directly on mcpUrl
 *
 * `networkError` 只在没发现元数据且至少一次探测是因为网络失败时才带值；调用方能据此
 * 分辨「对方没开 OAuth」和「我们根本连不上对方」。
 */
export async function discoverOAuthDetailed(
  mcpUrl: string,
): Promise<{ discovery: DiscoveryCache | null; networkError?: string }> {
  // Step 1: Protected Resource Metadata
  const prm = await discoverProtectedResource(mcpUrl);
  const prmData = prm.result;
  const authServerUrl = prmData?.authorizationServers?.[0];

  if (prm.networkError && !authServerUrl) {
    // PRM 本身连不上，且没有别的认证服务器可试 → AS metadata 在同一个 origin，不用再白等 10s
    console.warn(`[mcp-oauth] Protected Resource discovery failed for ${mcpUrl}: ${prm.networkError}`);
    return { discovery: null, networkError: prm.networkError };
  }

  // Step 2: Auth Server Metadata (prefer PRM-specified server, fallback to mcpUrl)
  const targetUrl = authServerUrl || mcpUrl;
  const meta = await discoverAuthServerMetadata(targetUrl);
  const metadata = meta.result;

  if (metadata) {
    return {
      discovery: {
        sourceUrl: mcpUrl,
        authServerUrl: authServerUrl || mcpUrl,
        authorizationEndpoint: metadata.authorization_endpoint,
        tokenEndpoint: metadata.token_endpoint,
        registrationEndpoint: metadata.registration_endpoint,
        scopesSupported: prmData?.scopes ?? metadata.scopes_supported,
        discoveredAt: Date.now(),
      },
    };
  }

  // Last resort: try mcpUrl directly if we had an authServerUrl from PRM
  if (authServerUrl) {
    const fallback = await discoverAuthServerMetadata(mcpUrl);
    if (fallback.result) {
      return {
        discovery: {
          sourceUrl: mcpUrl,
          authServerUrl: mcpUrl,
          authorizationEndpoint: fallback.result.authorization_endpoint,
          tokenEndpoint: fallback.result.token_endpoint,
          registrationEndpoint: fallback.result.registration_endpoint,
          scopesSupported: prmData?.scopes ?? fallback.result.scopes_supported,
          discoveredAt: Date.now(),
        },
      };
    }
    const networkError = meta.networkError ?? fallback.networkError;
    if (networkError) console.warn(`[mcp-oauth] Auth Server Metadata discovery failed for ${mcpUrl}: ${networkError}`);
    return { discovery: null, networkError };
  }

  if (meta.networkError) console.warn(`[mcp-oauth] Auth Server Metadata discovery failed for ${mcpUrl}: ${meta.networkError}`);
  return { discovery: null, networkError: meta.networkError };
}

/**
 * Full OAuth discovery flow for an MCP server.
 *
 * Returns null if the server does not require OAuth.
 */
export async function discoverOAuth(mcpUrl: string): Promise<DiscoveryCache | null> {
  return (await discoverOAuthDetailed(mcpUrl)).discovery;
}
