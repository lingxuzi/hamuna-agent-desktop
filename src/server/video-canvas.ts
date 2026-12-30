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

// openAsBlob 类型定义只挂在 node:fs 上；运行时 fs/promises 也有同一个函数。
import { openAsBlob } from 'node:fs';
import { basename } from 'node:path';
import { fetchWithGeneralProxy } from './utils/cancellation';
import { withConfigLock } from './utils/admin-config';
import {
  authorizeServer,
  getOAuthStatus,
  resolveAuthHeaders,
  revokeAuthorization,
} from './mcp-oauth';
import { nextVideoPollDelayMs } from '../shared/videoCanvasMedia';
import type {
  VideoCanvasActivity,
  VideoCanvasAsset,
  VideoCanvasStats,
  VideoCanvasTask,
} from '../shared/videoCanvasMedia';
import type { VideoCanvasModel, VideoCanvasParamField } from '../shared/videoCanvasModels';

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

/**
 * 模型形状定义在 `src/shared/videoCanvasModels.ts` —— renderer 也要读 `hint` /
 * `pricing`，契约必须两边同一份（renderer 不能 import 本目录）。
 *
 * 这里**原样透传**平台的模型项：`hint`（一句话说明）与 `pricing`（积分消耗）
 * 都是用户可见信息，以前只声明 `{key, label}` 把它们丢了，设置页就只能显示模型名。
 */
export type { VideoCanvasModel, VideoCanvasModelPricing } from '../shared/videoCanvasModels';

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
  const base = await resolveBaseUrl();
  return mergeRecent(pages.flat().map((raw) => toAsset(raw, base)), limit);
}

/**
 * 把平台给的作品地址补成可直接访问的绝对地址。
 *
 * 平台 `storage.local.base_url` 默认是空串，这时 `asset.url` **只有路径**
 * （`/files/u1/a.mp4`）—— 平台自己的前端跑在同一个 origin 上，相对路径能用。
 * 我们的媒体中心在 Tauri WebView 里，相对路径会按 `<img>` / `<video>` 的
 * origin 解析（tauri://localhost），「打开」也会拿到一个没有 host 的地址，
 * 表现就是作品一片空白。
 *
 * 绝对地址（对象存储签名 / CDN）原样通过；`/files/…` 本身不带鉴权，
 * 用站点根补齐后就是公网可读的地址。Agent 侧的下载脚本
 * （2026-12-13 起是 `hamuna vc download`）早就这么做了，这里补的是 App 侧。
 */
export function resolveAssetUrl(raw: string, baseUrl: string | null): string {
  if (!baseUrl || /^https?:\/\//i.test(raw)) return raw;
  try {
    return new URL(raw, baseUrl).toString();
  } catch {
    return raw;
  }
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

function toAsset(raw: RawGeneratedItem, base: string | null): VideoCanvasAsset | null {
  const a = raw.asset;
  if (!a || typeof a.url !== 'string' || !a.url) return null;
  return {
    id: num(a.id),
    kind: (str(a.kind) || 'image') as VideoCanvasAsset['kind'],
    url: resolveAssetUrl(a.url, base),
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

// ===== 生成 =====
//
// 四种能力（文生图 / 图生图 / 文生视频 / 参考图生视频）在平台上都是同一个
// `POST /api/v1/generation-tasks`，区别只在 `input.op` 与是否带 `input.images`。
// CLI 的 `vc t2i|i2i|t2v|omni` 只是给这四种组合起了名字，服务端仍只有一条路径。

export type VideoCanvasOp = 't2i' | 'i2i' | 't2v' | 'i2v' | 'omni';

/** 每种生成类型的合法 op。取值与平台 `capabilities.ops` 一致。 */
const OPS_BY_KIND: Record<VideoCanvasKind, readonly VideoCanvasOp[]> = {
  image: ['t2i', 'i2i'],
  video: ['t2v', 'i2v', 'omni'],
};

/** 这几个 op 必须带参考图。平台提交后才发现缺图时，错误落在任务上，CLI 看不到。 */
const OPS_REQUIRING_IMAGE = new Set<string>(['i2i', 'i2v', 'omni']);

/**
 * 这些字段由本模块自己拼进 `input`，`--param` 同名会覆盖掉 op / prompt，
 * 任务就变成另一种生成方式。
 */
const RESERVED_PARAM_KEYS = new Set(['prompt', 'op', 'images', 'videos', 'audios']);

/**
 * 提示词引用参考图的硬闸：每张图都必须按「图 N：角色」写，N 与 `--image`
 * 传入顺序一一对应。
 *
 * 为什么拦在这一层而不是每个 skill 里：编号与 `images[]` 错位是**静默失败**
 * ——平台不报错，只是模型用错图，产物「看起来差不多对」。每份 skill 文档各写
 * 一遍必然漂移，所以所有生成入口共享这一个闸。
 */
function referenceLabelError(prompt: string, imageCount: number): string | null {
  const labels = new Set<number>();
  for (const match of prompt.matchAll(/图\s*(\d+)\s*[:：]\s*\S/g)) {
    labels.add(Number(match[1]));
  }
  const numbers = [...labels].sort((a, b) => a - b);

  if (imageCount === 0) {
    if (numbers.length === 0) return null;
    return `提示词引用了图 ${numbers.join('、')}，但没有用 --image 传入参考图；模型看不到这些图，会自己编一个`;
  }

  const missing: number[] = [];
  for (let n = 1; n <= imageCount; n += 1) if (!labels.has(n)) missing.push(n);
  const unknown = numbers.filter((n) => n < 1 || n > imageCount);

  const problems: string[] = [];
  if (missing.length) problems.push(`第 ${missing.join('、')} 张参考图没有按「图 N：角色」标注`);
  if (unknown.length) {
    problems.push(`提示词引用了不存在的图 ${unknown.join('、')}（只传了 ${imageCount} 张）`);
  }
  if (problems.length === 0) return null;
  return `${problems.join('；')}。每张参考图都要写「图 N：角色」，N 按 --image 传入顺序从 1 连续编号，例如「图 1：产品形状与材质参照」`;
}

/**
 * 校验一次生成请求，返回错误文案或 null。
 *
 * 抽成纯函数是为了单测：这些规则全是「本地能不能提前拦住」的判断，
 * 放进程里测就要起 sidecar + 平台。
 */
export function generateInputError(input: {
  kind: string;
  op: string;
  prompt: string;
  images: unknown[];
  paramKeys: string[];
}): string | null {
  const kind = input.kind as VideoCanvasKind;
  if (kind !== 'image' && kind !== 'video') {
    return `--kind 只能是 image 或 video（收到 ${input.kind || '(空)'}）`;
  }
  const allowed = OPS_BY_KIND[kind];
  if (!allowed.includes(input.op as VideoCanvasOp)) {
    return `--op 只能是 ${allowed.join(' / ')}（${kind}），收到 ${input.op || '(空)'}`;
  }
  if (!input.prompt.trim()) {
    return '缺提示词：--prompt <text> 或 --prompt-file <path>';
  }
  if (OPS_REQUIRING_IMAGE.has(input.op) && input.images.length === 0) {
    return `op=${input.op} 需要至少一张参考图：--image <id>（先把文件上传：hamuna vc upload <path>）`;
  }
  for (const id of input.images) {
    if (typeof id !== 'number' || !Number.isInteger(id) || id <= 0) {
      return `--image 要的是 upload 打印的数字 id，不是路径：${String(id)}`;
    }
  }
  const referenceError = referenceLabelError(input.prompt, input.images.length);
  if (referenceError) return referenceError;
  const reserved = input.paramKeys.filter((k) => RESERVED_PARAM_KEYS.has(k));
  if (reserved.length) {
    return `--param 不能用这些保留名：${reserved.join(', ')}（它们由 op / prompt / --image 决定）`;
  }
  return null;
}

/** 一项参数的取值说明，用在报错里让调用方照着改。 */
function describeParam(name: string, field: VideoCanvasParamField): string {
  const parts: string[] = [];
  if (field.type === 'enum' && Array.isArray(field.options) && field.options.length) {
    parts.push(field.options.map(String).join(' / '));
  } else if (field.type === 'number') {
    if (field.min !== undefined || field.max !== undefined) {
      parts.push(`${field.min ?? '…'}–${field.max ?? '…'}`);
    }
  } else if (field.type === 'boolean') {
    parts.push('true / false');
  }
  if (field.default !== undefined) parts.push(`默认 ${String(field.default)}`);
  return parts.length ? `${name}（${parts.join('，')}）` : name;
}

/**
 * 校验生成参数是否被所选模型接受。
 *
 * 平台对未知 / 未开放的参数名**静默丢弃**，按默认值跑 —— 2026-12-20 实战：
 * 传 `ratio=9:16`，模型认的是 `aspect_ratio`，结果 7 段 9:16 的镜头全按默认
 * 16:9 生成成横屏，积分照扣、产物出来才发现。所以必须在提交前按模型的
 * `capabilities.params` 拦，把正确参数名当场报出来。
 */
export function generateParamError(
  params: Record<string, unknown>,
  model: Pick<VideoCanvasModel, 'key' | 'capabilities'> | null | undefined,
): string | null {
  const keys = Object.keys(params);
  if (keys.length === 0 || !model) return null;
  const declared = model.capabilities?.params ?? {};
  const openFields = Object.entries(declared).filter(([, field]) => field?.open === true);
  const usable = openFields.map(([name, field]) => describeParam(name, field)).join('；');
  const usableHint = openFields.length
    ? `模型 ${model.key} 可用参数：${usable}（以 \`hamuna vc models --kind <video|image> --json\` 的 capabilities.params 为准）`
    : `模型 ${model.key} 没有可调参数`;

  const unknown = keys.filter((key) => !(key in declared));
  if (unknown.length) {
    return `未知参数 ${unknown.join('、')}：平台会静默丢弃它并按默认值跑。${usableHint}`;
  }
  const closed = keys.filter((key) => declared[key]?.open !== true);
  if (closed.length) {
    return `参数 ${closed.join('、')} 在模型 ${model.key} 上未开放（open:false），传了不生效。${usableHint}`;
  }
  for (const key of keys) {
    const field = declared[key];
    const value = params[key];
    if (field.type === 'enum' && Array.isArray(field.options) && field.options.length) {
      const ok = field.options.some((option) => String(option) === String(value));
      if (!ok) {
        return `参数 ${key}=${JSON.stringify(value)} 不合法，可选：${field.options.map(String).join(' / ')}`;
      }
    } else if (field.type === 'number') {
      if (typeof value !== 'number' || !Number.isFinite(value)) {
        return `参数 ${key} 要数字，收到 ${JSON.stringify(value)}`;
      }
      if (typeof field.min === 'number' && value < field.min) {
        return `参数 ${key}=${value} 小于下限 ${field.min}`;
      }
      if (typeof field.max === 'number' && value > field.max) {
        return `参数 ${key}=${value} 大于上限 ${field.max}`;
      }
    } else if (field.type === 'boolean' && typeof value !== 'boolean') {
      return `参数 ${key} 要 true / false，收到 ${JSON.stringify(value)}`;
    }
  }
  return null;
}

export interface VideoCanvasCreatedTask {
  id: number;
  status: string;
  credits: number;
}

export interface VideoCanvasCreateFailure {
  nodeId: string;
  status: string;
  message: string;
}

export interface VideoCanvasCreateResult {
  /** 实际提交用的模型。CLI 要把它打出来 —— 用户没传 --model 时这是唯一的证据。 */
  modelId: string;
  idempotencyKey: string;
  tasks: VideoCanvasCreatedTask[];
  failures: VideoCanvasCreateFailure[];
}

export interface VideoCanvasTaskOutput {
  /** 绝对地址；`/files/…` 已经用站点根补齐。 */
  url: string;
  mediaType: string;
}

export interface VideoCanvasTaskDetail {
  id: number;
  /** 平台任务类型（`image` / `video`）。CLI 靠它决定轮询节奏 —— 视频要 60–80s。 */
  kind: string;
  status: string;
  progress: number | null;
  credits: number;
  errorMessage: string;
  outputs: VideoCanvasTaskOutput[];
}

/**
 * 媒体中心同时最多跑几个视频生成任务。
 *
 * 所有走媒体中心的视频提交（video_aigc、video_oral 的口播视频……）都从
 * `createVideoCanvasTask` 出去，限制只设在这里：每个 skill 文档里各写一遍
 * 「最多同时 2 个」必然漂移，而超发会撞平台并发（429 藏在 202 响应里）、
 * 让排队和积分都失控。
 */
export const MAX_ACTIVE_VIDEO_TASKS = 2;

/** 终态排队项保留时长：CLI 取走结果后即可丢弃。 */
const VIDEO_QUEUE_TTL_MS = 10 * 60_000;

/** 视频提交进了本地队列（名额满时）：CLI 拿票据轮询 `video-canvas/queue`。 */
export interface VideoCanvasQueuedResult {
  queued: true;
  ticket: string;
  position: number;
}

export type VideoQueueState = 'waiting' | 'done' | 'failed' | 'cancelled' | 'expired';

export interface VideoQueueStatus {
  state: VideoQueueState;
  /** waiting 时：含自己在内还要等几个。 */
  position?: number;
  /** waiting 时：最近一次检查看到的在跑视频任务 id。 */
  runningTaskIds?: number[];
  /** done 时：真正提交后拿到的平台任务。 */
  result?: VideoCanvasCreateResult;
  error?: string;
}

interface VideoQueueEntry {
  ticket: string;
  createdAt: number;
  state: 'waiting' | 'submitting' | 'done' | 'failed' | 'cancelled';
  submit: () => Promise<VideoCanvasCreateResult>;
  result?: VideoCanvasCreateResult;
  error?: string;
}

export interface VideoSubmitQueueDeps {
  listActive: () => Promise<VideoCanvasTask[]>;
  maxActive?: number;
  /** 固定轮询间隔（毫秒，测试用）；不给就每轮用 nextVideoPollDelayMs() 随机 60–80s。 */
  pollMs?: number;
}

export interface VideoSubmitQueue {
  enqueue(submit: () => Promise<VideoCanvasCreateResult>): { ticket: string; position: number };
  status(ticket: string): VideoQueueStatus;
  cancel(ticket: string): boolean;
  /** 手动推一轮（测试用；生产由内部定时器驱动）。 */
  pump(): Promise<void>;
}

/**
 * 本地视频提交队列：最多 `maxActive` 个视频在跑，超出的按 FIFO 排队，
 * 有空位时自动提交下一个。
 *
 * 为什么在 Sidecar 里排队而不是让 CLI 自己重试：多个 `hamuna vc` 是多个独立
 * 进程，没有一个共享的「谁占了名额」的地方，只能靠这里的单进程泵串行化。
 * 每轮最多提交一个，下一轮再重新问平台 active 列表（平台对刚提交的任务
 * 有秒级可见延迟，一轮提两个会自己骗自己）。
 */
export function createVideoSubmitQueue(deps: VideoSubmitQueueDeps): VideoSubmitQueue {
  const maxActive = deps.maxActive ?? MAX_ACTIVE_VIDEO_TASKS;
  const fixedPollMs = deps.pollMs ?? null;
  const queue: VideoQueueEntry[] = [];
  const tickets = new Map<string, VideoQueueEntry>();
  let timer: ReturnType<typeof setTimeout> | null = null;
  let pumping = false;
  let seq = 0;
  let lastRunningIds: number[] = [];

  function prune(): void {
    const cutoff = Date.now() - VIDEO_QUEUE_TTL_MS;
    for (const [ticket, entry] of tickets) {
      if (entry.createdAt < cutoff && entry.state !== 'waiting' && entry.state !== 'submitting') {
        tickets.delete(ticket);
      }
    }
  }

  function schedule(ms: number): void {
    if (timer) return;
    timer = setTimeout(() => {
      timer = null;
      void pump();
    }, ms);
    (timer as { unref?: () => void }).unref?.();
  }

  async function pump(): Promise<void> {
    if (pumping) return;
    pumping = true;
    try {
      while (queue.length > 0 && queue[0]!.state !== 'waiting') queue.shift();
      if (queue.length === 0) return;
      let active: VideoCanvasTask[];
      try {
        active = await deps.listActive();
      } catch (err) {
        // 查不到进行中任务时不猜名额：排队项直接失败并说明原因，CLI 立刻报错，
        // 而不是无限「排队中」。
        const error =
          `查询媒体中心进行中任务失败，没有提交（无法确认并发名额）：` +
          `${err instanceof Error ? err.message : String(err)}`;
        for (const entry of queue) {
          if (entry.state === 'waiting') {
            entry.state = 'failed';
            entry.error = error;
          }
        }
        queue.length = 0;
        return;
      }
      // 只数 kind === 'video'：图片任务不占视频并发，共用同一个上限会把出图和
      // 出片互相卡死。
      lastRunningIds = active.filter((t) => t.kind === 'video').map((t) => t.id);
      if (lastRunningIds.length >= maxActive) return;
      const next = queue.shift()!;
      next.state = 'submitting';
      try {
        next.result = await next.submit();
        next.state = 'done';
      } catch (err) {
        next.state = 'failed';
        next.error = err instanceof Error ? err.message : String(err);
      }
    } finally {
      pumping = false;
      if (queue.some((e) => e.state === 'waiting')) {
        schedule(fixedPollMs ?? nextVideoPollDelayMs());
      }
    }
  }

  return {
    enqueue(submit) {
      prune();
      seq += 1;
      const ticket = `q${Date.now().toString(36)}-${seq}`;
      const entry: VideoQueueEntry = { ticket, createdAt: Date.now(), state: 'waiting', submit };
      tickets.set(ticket, entry);
      queue.push(entry);
      schedule(0);
      return { ticket, position: queue.filter((e) => e.state === 'waiting').length };
    },
    status(ticket) {
      prune();
      const entry = tickets.get(ticket);
      if (!entry) return { state: 'expired' };
      switch (entry.state) {
        case 'done':
          return { state: 'done', result: entry.result };
        case 'failed':
          return { state: 'failed', error: entry.error ?? '提交失败' };
        case 'cancelled':
          return { state: 'cancelled' };
        case 'submitting':
          return { state: 'waiting', position: 0, runningTaskIds: lastRunningIds };
        case 'waiting': {
          const waiting = queue.filter((e) => e.state === 'waiting');
          return {
            state: 'waiting',
            position: waiting.indexOf(entry) + 1,
            runningTaskIds: lastRunningIds,
          };
        }
      }
    },
    cancel(ticket) {
      const entry = tickets.get(ticket);
      if (!entry || entry.state !== 'waiting') return false;
      entry.state = 'cancelled';
      return true;
    },
    pump,
  };
}

const videoSubmitQueue = createVideoSubmitQueue({
  listActive: listActiveTasks,
  maxActive: MAX_ACTIVE_VIDEO_TASKS,
});

/** 排队凭据的当前状态（CLI 轮询用）。 */
export function getVideoQueueStatus(ticket: string): VideoQueueStatus {
  return videoSubmitQueue.status(ticket);
}

/** 取消还在排队的提交（CLI 等待超时时调，避免命令已失败却随后偷偷提交）。 */
export function cancelVideoQueueTicket(ticket: string): boolean {
  return videoSubmitQueue.cancel(ticket);
}

/** 真正向平台 POST 一次生成并解析结果。队列轮到它时才调用。 */
async function postGenerationTask(args: {
  kind: VideoCanvasKind;
  model: string;
  input: Record<string, unknown>;
  key: string;
}): Promise<VideoCanvasCreateResult> {
  const data = (await callApi('/api/v1/generation-tasks', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Idempotency-Key': args.key },
    body: JSON.stringify({ kind: args.kind, model_id: args.model, input: args.input }),
  })) as {
    items?: Array<{
      node_id?: unknown;
      error?: { status?: unknown; message?: unknown } | null;
      task?: { id?: unknown; status?: unknown; credits?: unknown } | null;
    }>;
  } | null;

  const tasks: VideoCanvasCreatedTask[] = [];
  const failures: VideoCanvasCreateFailure[] = [];
  for (const item of data?.items ?? []) {
    // 每个节点单独判：HTTP 202 只说明请求收下了，一个都没建成也是 202。
    if (item.error) {
      failures.push({
        nodeId: str(item.node_id) || '0',
        status: str(item.error.status),
        message: str(item.error.message),
      });
    } else if (item.task && Number.isInteger(Number(item.task.id))) {
      tasks.push({
        id: Number(item.task.id),
        status: str(item.task.status) || 'pending',
        credits: num(item.task.credits),
      });
    }
  }
  if (tasks.length === 0 && failures.length === 0) {
    throw new Error('video-canvas 接受了请求，但没有返回任何任务');
  }
  return { modelId: args.model, idempotencyKey: args.key, tasks, failures };
}

/**
 * 提交一次生成。
 *
 * `modelId` 为空时用「设置 → 生成通道」里选中的那个 —— 选模型只落盘不读的话，
 * 用户选了 A 而这里跑了 B，界面上完全看不出来。
 *
 * 视频任务不直接 POST，而是进本地队列（同时最多 `MAX_ACTIVE_VIDEO_TASKS` 个在跑）：
 * 名额满时返回票据而不是报错，队列泵有空位就自动提交，CLI 轮询票据拿到结果。
 */
export async function createVideoCanvasTask(req: {
  kind: VideoCanvasKind;
  op: VideoCanvasOp;
  prompt: string;
  modelId?: string | null;
  images?: number[];
  params?: Record<string, unknown>;
  idempotencyKey?: string;
}): Promise<VideoCanvasCreateResult | VideoCanvasQueuedResult> {
  const model = (req.modelId ?? '').trim() || (await getSelectedModel(req.kind));
  if (!model) {
    throw new Error(
      `没指定模型，设置 → 生成通道 里也没选。\n` +
        `用 --model <key>（\`hamuna vc models --kind ${req.kind}\` 看可选项），` +
        `或先在 App 里选一个。`,
    );
  }

  const params = req.params ?? {};
  if (Object.keys(params).length > 0) {
    const models = await listVideoCanvasModels(req.kind);
    const paramError = generateParamError(params, models.find((m) => m.key === model));
    if (paramError) throw new Error(paramError);
  }

  const input: Record<string, unknown> = { prompt: req.prompt, op: req.op };
  if (req.images?.length) input.images = req.images;
  Object.assign(input, params);

  // 同一个键重发返回同一个任务、只冻结一次积分。平台列宽 128，内部还会拼
  // `#<序号>` 后缀，所以主动截到 120 —— 超长报错跟真正原因看不出关系。
  const key = String(
    req.idempotencyKey?.trim() || `hamuna-${req.kind}-${req.op}-${model}-${Date.now()}`,
  ).slice(0, 120);

  const submit = () => postGenerationTask({ kind: req.kind, model, input, key });
  if (req.kind === 'video') {
    const { ticket, position } = videoSubmitQueue.enqueue(submit);
    return { queued: true, ticket, position };
  }
  return submit();
}

/** 一次生成任务的状态与产物。CLI 的 `--wait` / `--out` 都读这一份。 */
export async function getVideoCanvasTask(id: number): Promise<VideoCanvasTaskDetail> {
  const data = (await callApi(`/api/v1/generation-tasks/${encodeURIComponent(String(id))}`)) as
    | Record<string, unknown>
    | null;
  const base = await resolveBaseUrl();
  const rawOutputs = Array.isArray(data?.outputs) ? (data.outputs as Record<string, unknown>[]) : [];
  return {
    id: typeof data?.id === 'number' ? data.id : id,
    kind: str(data?.kind),
    status: str(data?.status) || 'unknown',
    progress: typeof data?.progress === 'number' ? data.progress : null,
    credits: num(data?.credits),
    errorMessage: str(data?.error_message),
    outputs: rawOutputs
      .filter((o) => typeof o.url === 'string' && o.url !== '')
      .map((o) => ({ url: resolveAssetUrl(o.url as string, base), mediaType: str(o.media_type) })),
  };
}

/**
 * 上传参考素材，返回平台给的数字 id。
 *
 * 这个 id 才是 `input.images[]` 要的东西。传路径不报「路径不存在」，平台会回
 * 「参考素材不存在」—— 读起来像「这个模型不支持参考图」，于是下一步被误判成
 * 「只能文生图」。
 *
 * 用 `openAsBlob` 而不是 `readFile`：成片素材动辄几十上百 MB，读进 sidecar 的
 * 堆等于拿所有会话的内存赌一次上传。
 */
export async function uploadVideoCanvasAsset(filePath: string): Promise<{ id: number }> {
  const blob = await openAsBlob(filePath);
  const form = new FormData();
  form.append('file', blob, basename(filePath));
  const data = (await callApi('/api/v1/assets', { method: 'POST', body: form })) as {
    id?: unknown;
  } | null;
  const id = Number(data?.id);
  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('video-canvas 上传响应里没有可用的数字 id');
  }
  return { id };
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