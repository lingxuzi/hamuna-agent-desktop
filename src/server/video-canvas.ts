/**
 * video-canvas 通道 — 凭据、积分、模型、生成。
 *
 * 为什么不是第三个 OAuth 实现：`src/server/mcp-oauth/` 已经有一整套 RFC 8414 / 9728
 * 发现、RFC 7591 动态注册、PKCE S256、本地回调、以及**轮换安全**的 refresh（新的一对
 * 落盘与冲突检测都在 `setServerTokenIfRevision`）。video-canvas 是标准 OAuth 2.1
 * 授权服务器，形状与 MCP server 一样 —— 换一个 serverId 就能整条复用。
 *
 * **凭据只有一个权威：Global Sidecar 的 `mcp_oauth_state.json`。**
 * 本文件自己不刷新 token（`resolveAuthHeaders` 会在快过期时 inline refresh，但那
 * 只有在 Global Sidecar 的主动 scheduler 没跟上时才会发生；两者共用同一个
 * `refreshInFlight` + 文件锁，轮换不会互相踢死）。
 *
 * 为什么不能把 token 下发给 WebView / Agent 脚本：refresh token 轮换后旧的立即失效，
 * 两个持有者各自 refresh 会每小时互相撤销一次。所以「用凭据」这件事永远发生在
 * Sidecar 里，外面只能拿到它已经用过的结果（积分 / 模型 / 生成任务）。
 */

import { fetchWithGeneralProxy } from './utils/cancellation';
import { withConfigLock } from './utils/admin-config';
import {
  authorizeServer,
  getOAuthStatus,
  resolveAuthHeaders,
  revokeAuthorization,
} from './mcp-oauth';
import type {
  VideoCanvasActivity,
  VideoCanvasAsset,
  VideoCanvasStats,
  VideoCanvasTask,
} from '../shared/videoCanvasMedia';

/**
 * OAuth 状态库里的 serverId。
 *
 * 它同时是 `mcp_oauth_state.json` 的键 —— 与 MCP server 共用一张表是刻意的：
 * 凭据生命周期由同一套 refresh scheduler 管，不需要第二套过期策略。
 * 前缀避免与真实 MCP server id 撞车。
 */
export const VIDEO_CANVAS_SERVER_ID = 'video-canvas';

const TIMEOUT_MS = 15_000;

export type VideoCanvasStatus =
  | { connected: false; status: 'disconnected' | 'connecting' | 'expired' }
  | { connected: true; status: 'connected'; expiresAt?: number; scope?: string };

/**
 * 本通道的连接状态。
 *
 * `expired` 也是「连过」—— refresh 凭据还在，Global Sidecar 会自己去续。
 * 界面上不该把 expired 显示成「未连接」，否则用户会重复点连接、把一把
 * 还能用的 refresh token 换掉。
 */
export function getVideoCanvasStatus(): VideoCanvasStatus {
  const s = getOAuthStatus(VIDEO_CANVAS_SERVER_ID);
  if (s.status === 'connected') {
    return { connected: true, status: 'connected', expiresAt: s.expiresAt, scope: s.scope };
  }
  if (s.status === 'connecting') return { connected: false, status: 'connecting' };
  if (s.status === 'expired') return { connected: false, status: 'expired' };
  return { connected: false, status: 'disconnected' };
}

/**
 * 开始 OAuth 授权。
 *
 * 自动模式（动态注册 + PKCE）。与 MCP 那条路完全一致，除了两处差异：
 *  1. 平台是 OAuth 保护资源，`baseUrl` 指向站点根（不是 MCP 的 `/mcp` 端点）——
 *     发现层会先请求 `/.well-known/oauth-protected-resource`，再退回
 *     `/.well-known/oauth-authorization-server`，两者都是站点根的路径。
 *  2. 同意页可能在前端 SPA（另一个端口）上，所以 `authUrl` **原样**返回给调用方，
 *     不假设它和后端同 host。调用方用 `openExternal` 打开，看到 404 时先看
 *     `Location` 响应头。
 *
 * @param baseUrl 平台站点根，如 `https://canvas.example.com`（不带尾斜杠）
 * @returns 授权 URL。完成后由前端轮询 `getVideoCanvasStatus()` 得知结果。
 */
export async function connectVideoCanvas(
  baseUrl: string,
): Promise<{ authUrl: string }> {
  const normalized = normalizeBaseUrl(baseUrl);
  if (!normalized) {
    throw new Error('baseUrl 必须是 http(s) 地址，例如 https://canvas.example.com');
  }

  // 先落盘再走 OAuth：发现 / 注册 / 回调都可能花几分钟，中途 App 重启后靠这个值
  // 才能找回端点。它不含敏感信息（只是站点根），与 token 的落盘时机无关。
  await withConfigLock((config) => ({ ...config, videoCanvasBaseUrl: normalized }));

  const { authUrl, waitForCompletion } = await authorizeServer(
    VIDEO_CANVAS_SERVER_ID,
    normalized,
  );

  // 不 await：回调可能几分钟后才来。状态由轮询接口读。
  waitForCompletion.then((ok) => {
    console.log(`[video-canvas] Authorization ${ok ? 'completed' : 'failed/cancelled'}`);
  });

  return { authUrl };
}

/**
 * 断开连接。
 *
 * `revokeAuthorization` 会先尝试 RFC 7009 服务端撤销（best effort），再清本地状态，
 * 并保留 discovery / registration —— 下次重新连接不需要重新注册客户端。
 */
export async function disconnectVideoCanvas(): Promise<void> {
  await revokeAuthorization(VIDEO_CANVAS_SERVER_ID);
}

/**
 * 调用平台 API。
 *
 * 相对路径（`/api/v1/...`）拼到 discovery 拿到的 `authServerUrl` 上；
 * 绝对地址原样使用（供将来跨域资源用）。
 *
 * 401 时**不在这一层重试** —— `resolveAuthHeaders` 已经处理了「快过期就 refresh」，
 * 走到这里是 refresh 之后仍被拒（例如用户在平台侧撤销了授权）。
 * 直接抛「重新连接」，不要拿空 token 往下走。
 */
async function callApi(
  path: string,
  init: RequestInit = {},
): Promise<unknown> {
  const headers = await resolveAuthHeaders(VIDEO_CANVAS_SERVER_ID);
  if (!headers.Authorization) {
    throw new VideoCanvasAuthError('video-canvas 未连接，或凭据已失效。请到设置页重新连接。');
  }

  const base = await resolveBaseUrl();
  if (!base) {
    throw new VideoCanvasAuthError('video-canvas 的授权服务器地址未知，请重新连接。');
  }
  const target = /^https?:\/\//i.test(path) ? path : `${base}${path}`;

  const response = await fetchWithGeneralProxy(target, {
    ...init,
    headers: {
      Accept: 'application/json',
      ...(init.headers as Record<string, string> | undefined),
      ...headers,
    },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });

  if (response.status === 401 || response.status === 403) {
    throw new VideoCanvasAuthError(
      `video-canvas 拒绝了请求（HTTP ${response.status}）。连接可能已被平台撤销，请到设置页重新连接。`,
    );
  }
  if (!response.ok) {
    // 业务接口返回扁平 JSON `{code, msg, data}`（注意：OAuth 端点不是这个形状，
    // 那条路在 mcp-oauth 里，已经按 OAuth 规范处理）。
    const text = await response.text().catch(() => '');
    throw new Error(`video-canvas HTTP ${response.status}: ${text.slice(0, 200)}`);
  }

  return unwrapData(response);
}

/**
 * 解析业务响应。
 *
 * 平台的业务接口包 `{code, msg, data}`，`code !== 0` 即失败 —— 但 **OAuth 端点例外**，
 * 它们按 OAuth 规范返回扁平 JSON。这个函数只给业务接口用，别拿它解析令牌响应。
 */
async function unwrapData(response: Response): Promise<unknown> {
  const text = await response.text();
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    throw new Error(`video-canvas 返回的不是 JSON: ${text.slice(0, 200)}`);
  }
  if (body && typeof body === 'object' && 'code' in body) {
    const envelope = body as { code?: unknown; msg?: unknown; data?: unknown };
    if (envelope.code !== 0) {
      throw new Error(`video-canvas code=${String(envelope.code)} ${String(envelope.msg ?? '')}`);
    }
    return envelope.data;
  }
  return body;
}

/** 积分。返回可用额度（平台给的 `available`），并保留原始响应给将来字段用。 */
export interface VideoCanvasCredits {
  available: number;
  raw: unknown;
}

export async function getVideoCanvasCredits(): Promise<VideoCanvasCredits> {
  const data = (await callApi('/api/v1/credits')) as Record<string, unknown> | number | null;
  const available = typeof data === 'number'
    ? data
    : Number((data as Record<string, unknown> | null)?.available ?? NaN);
  if (!Number.isFinite(available)) {
    throw new Error('video-canvas 积分响应里没有可用的 available 字段');
  }
  return { available, raw: data };
}

export type VideoCanvasKind = 'image' | 'video';

/** 模型能力（只保留 UI / Agent 要判的字段，其余原样透传）。 */
export interface VideoCanvasModel {
  key: string;
  label?: string;
  capabilities: {
    ops?: string[];
    prompt?: { max_length?: number };
    prompt_format?: string;
    /** 参考图能力：`on` + `max`（能收几张）。 */
    refs?: { image?: { on?: boolean; max?: number } };
    /** 参数清单；只有 `open: true` 的会被接受，`open: false` 的传了静默取默认。 */
    params?: Record<string, { open?: boolean; default?: unknown }>;
  };
}

/**
 * 模型列表。
 *
 * 生图与生视频分开取 —— `kind` 决定平台返回哪一档。前端两处都要，
 * 所以这里不缓存：模型能力会随平台升级变化，缓存一份过期清单比多一次请求更坏。
 */
export async function listVideoCanvasModels(
  kind: VideoCanvasKind,
): Promise<VideoCanvasModel[]> {
  const data = await callApi(`/api/v1/models?kind=${encodeURIComponent(kind)}`);
  if (!Array.isArray(data)) {
    throw new Error('video-canvas 模型响应不是数组');
  }
  return data as VideoCanvasModel[];
}

// ===== 媒体中心：状态数据 =====
//
// 四个读接口。全部按「界面要什么」收敛字段 —— 平台原始响应里的 `version` /
// `deadline_at` / `error_code` / `outputs` 界面用不到，透传只会让 renderer
// 依赖平台内部字段，平台一改名就静默变空。

/** 平台原始任务（只列在这里用到的字段）。 */
interface RawTask {
  id?: unknown;
  task_ref?: unknown;
  kind?: unknown;
  model_id?: unknown;
  status?: unknown;
  progress?: unknown;
  credits?: unknown;
  created_at?: unknown;
}

/** 进行中的任务。`?status=active` 是平台唯一支持的非终态过滤。 */
export async function listActiveTasks(): Promise<VideoCanvasTask[]> {
  const data = await callApi('/api/v1/generation-tasks?status=active');
  if (!Array.isArray(data)) throw new Error('video-canvas 任务响应不是数组');
  return (data as RawTask[]).map(toTask);
}

/** 平台原始作品项。 */
interface RawGeneratedItem {
  asset?: {
    id?: unknown;
    kind?: unknown;
    url?: unknown;
    width?: unknown;
    height?: unknown;
    duration_ms?: unknown;
  } | null;
  prompt?: unknown;
  model_label?: unknown;
  created_at?: unknown;
}

interface RawGeneratedPage {
  items?: RawGeneratedItem[];
  next_cursor?: unknown;
}

/**
 * 生成历史（最新在前）。
 *
 * 平台要求 `kind` 必填 —— 没有「全部类型」这档。`kinds` 多个时分别取再按时间
 * 合并，这样界面能一个流里同时看到图与视频。每个 kind 各取 `limit` 条后统一
 * 截断，保证合并后按真实时间排序而不是按请求顺序。
 */
export async function listRecentAssets(
  kinds: Array<'image' | 'video' | 'audio'>,
  limit: number,
): Promise<VideoCanvasAsset[]> {
  const perKind = Math.min(Math.max(limit, 1), 40);
  const pages = await Promise.all(
    kinds.map(async (kind) => {
      const data = (await callApi(
        `/api/v1/assets/generated?kind=${kind}&order=desc&limit=${perKind}`,
      )) as RawGeneratedPage | null;
      return Array.isArray(data?.items) ? data.items : [];
    }),
  );
  return mergeRecent(pages.flat().map(toAsset), limit);
}

/**
 * 把多个 kind 的生成历史合成一条按时间倒序的流。
 *
 * 抽成纯函数是因为合并规则本身有条件：平台每个 kind 各自倒序，但 `image` 的第一条
 * 可能比 `video` 的第五条还旧 —— 直接 concat 会让界面按 kind 分块而不是按时间。
 * 入参已映射好；`null` 是没有画面的项（纯文本生成），直接丢掉。
 */
export function mergeRecent(
  items: Array<VideoCanvasAsset | null>,
  limit: number,
): VideoCanvasAsset[] {
  return items
    .filter((a): a is VideoCanvasAsset => a !== null)
    // 时间解析失败给 `-Infinity`，排到最后。直接用 `Date.parse` 的 NaN 参与比较，
    // 比较器返回 NaN，Array#sort 会当成「相等」保持原顺序 —— 一条坏时间戳就能
    // 把整段流按 kind 分块，看起来像正常的列表，实际顺序是错的。
    .sort((a, b) => timeOf(b.createdAt) - timeOf(a.createdAt))
    .slice(0, limit);
}

function timeOf(iso: string): number {
  const t = Date.parse(iso);
  return Number.isNaN(t) ? -Infinity : t;
}

/** 汇总统计。 */
export async function getStats(): Promise<VideoCanvasStats> {
  const data = (await callApi('/api/v1/me/stats')) as Record<string, unknown> | null;
  return {
    total: num(data?.total),
    success: num(data?.success),
    failed: num(data?.failed),
    last7d: num(data?.last7d),
    spentCredits: num(data?.spent_credits),
    canvasCount: num(data?.canvas_count),
  };
}

/**
 * 生成热力图（近一年）。
 *
 * `tz` 必须传浏览器时区 —— 平台按它分桶，不传会落到 Asia/Shanghai，用户不在
 * 那个时区时会出现「深夜的活算到前一天」。
 */
export async function getActivity(tz: string): Promise<VideoCanvasActivity> {
  const query = tz ? `?tz=${encodeURIComponent(tz)}` : '';
  const data = (await callApi(`/api/v1/me/activity${query}`)) as Record<string, unknown> | null;
  const rawDays = Array.isArray(data?.days) ? (data.days as Record<string, unknown>[]) : [];
  return {
    tz: str(data?.tz),
    start: str(data?.start),
    end: str(data?.end),
    total: num(data?.total),
    days: rawDays.map((d) => ({
      date: str(d.date),
      count: num(d.count),
      image: num(d.image),
      video: num(d.video),
      audio: num(d.audio),
      text: num(d.text),
    })),
  };
}

function toTask(raw: RawTask): VideoCanvasTask {
  return {
    id: num(raw.id),
    taskRef: str(raw.task_ref),
    kind: (str(raw.kind) || 'image') as VideoCanvasTask['kind'],
    modelId: str(raw.model_id),
    status: (str(raw.status) || 'pending') as VideoCanvasTask['status'],
    // 平台不给进度时是 null —— 转成 0 会让进度条显示「已开始 0%」，与「不知道」混淆。
    progress: typeof raw.progress === 'number' ? raw.progress : null,
    credits: num(raw.credits),
    createdAt: str(raw.created_at),
  };
}

function toAsset(raw: RawGeneratedItem): VideoCanvasAsset | null {
  const a = raw.asset;
  if (!a || typeof a.url !== 'string' || !a.url) return null;
  return {
    id: num(a.id),
    kind: (str(a.kind) || 'image') as VideoCanvasAsset['kind'],
    url: a.url,
    width: num(a.width),
    height: num(a.height),
    durationMs: num(a.duration_ms),
    prompt: str(raw.prompt),
    modelLabel: str(raw.model_label),
    createdAt: str(raw.created_at),
  };
}

function num(v: unknown): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : 0;
}

function str(v: unknown): string {
  return typeof v === 'string' ? v : '';
}

// ===== 内部工具 =====

/** 未连接 / 凭据失效。单独一个 error 类型，让 API 层能映射成 401 + 明确提示。 */
export class VideoCanvasAuthError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'VideoCanvasAuthError';
  }
}

function normalizeBaseUrl(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  try {
    const url = new URL(trimmed);
    if (url.protocol !== 'http:' && url.protocol !== 'https:') return null;
    // 只保留 origin —— 路径部分会污染发现请求（`/.well-known/...` 必须挂在根上）。
    return `${url.protocol}//${url.host}`;
  } catch {
    return null;
  }
}

/**
 * 从哪里取站点根。
 *
 * 用 `config.videoCanvasBaseUrl` —— 用户连接时填的那个值。**不猜默认端口**：
 * 用户自建实例的端口是任意的，`127.0.0.1:8080` 只是某台开发机上的巧合。
 *
 * 这里刻意**不**读 discovery 的 `authServerUrl`：那是授权服务器地址，在
 * 授权服务器与资源服务器分离的部署里与 API 根不同（resource metadata 里的
 * `resource` 才是 API 根）。用户填的那个值本来就是他访问站点用的地址。
 */
async function resolveBaseUrl(): Promise<string | null> {
  const { loadConfig } = await import('./utils/admin-config');
  const raw = loadConfig().videoCanvasBaseUrl;
  return typeof raw === 'string' ? normalizeBaseUrl(raw) : null;
}

/**
 * 当前选中的模型。
 *
 * 返回 `null` 表示「没选」—— 由 Agent 侧决定用平台默认，而不是我们编一个 key：
 * 平台会换模型，写死的默认值会让 Agent 拿一个已下架的 id 去生成。
 */
export async function getSelectedModel(kind: VideoCanvasKind): Promise<string | null> {
  const { loadConfig } = await import('./utils/admin-config');
  const config = loadConfig();
  const key = kind === 'image' ? config.videoCanvasImageModel : config.videoCanvasVideoModel;
  return typeof key === 'string' && key ? key : null;
}

/**
 * 改选中的模型。
 *
 * `key = null` 回落到平台默认。不校验 key 是否存在 —— 校验需要一次网络请求，
 * 而这个函数在设置页的 onChange 上，不该在用户点选时就卡住；模型列表是由
 * `listVideoCanvasModels()` 拉出来的，UI 上本来就只能从真实存在的项里选。
 */
export async function setSelectedModel(
  kind: VideoCanvasKind,
  key: string | null,
): Promise<void> {
  await withConfigLock((config) => ({
    ...config,
    ...(kind === 'image'
      ? { videoCanvasImageModel: key ?? undefined }
      : { videoCanvasVideoModel: key ?? undefined }),
  }));
}