/**
 * video-canvas 媒体中心的数据契约。
 *
 * 平台的业务接口是 snake_case + `{code,msg,data}` 信封，且字段远超界面要用的
 * （`version` / `deadline_at` / `error_code` / `outputs` …）。服务端在
 * `src/server/video-canvas.ts` 就把它们收敛成这里这几个形状，两侧共用一份 ——
 * 不然 renderer 要对着平台原始 JSON 写一遍字段名，平台改个名字就静默显示空。
 *
 * 为什么这些类型不放 `src/server/`：renderer 是另一个 bundle（Vite），从
 * server 引类型会越进程边界。shared 是唯一两边都能引的层。
 */

/** 生成种类。平台目前有四种，界面只按这四类分桶。 */
export type VideoCanvasTaskKind = 'image' | 'video' | 'audio' | 'text';

/** 任务状态。前四个是非终态（`?status=active` 只返回这些）。 */
export type VideoCanvasTaskStatus =
  | 'pending'
  | 'queued'
  | 'running'
  | 'finalizing'
  | 'succeeded'
  | 'failed'
  | 'canceled'
  | 'expired';

/** 一条进行中的生成任务。 */
export interface VideoCanvasTask {
  id: number;
  /** 平台展示用的编号（id 的十六进制），日志里也用这个定位。 */
  taskRef: string;
  kind: VideoCanvasTaskKind;
  modelId: string;
  status: VideoCanvasTaskStatus;
  /** 0–100；平台不提供进度时为 null（**不是** 0，0 意味着刚开始）。 */
  progress: number | null;
  credits: number;
  createdAt: string;
}

/** 一条已生成的作品（平台「生成历史」的一项）。 */
export interface VideoCanvasAsset {
  id: number;
  kind: 'image' | 'video' | 'audio';
  /**
   * **绝对**地址 `https://<站点>/files/<key>`，永不过期；带 `?v=thumb` /
   * `?v=poster` 取变体。平台默认只返回相对路径，sidecar 在
   * `listRecentAssets` 里用站点根补齐 —— 下游不要再按相对路径处理。
   */
  url: string;
  width: number;
  height: number;
  durationMs: number;
  prompt: string;
  modelLabel: string;
  createdAt: string;
}

/** 汇总统计（平台口径：排除试跑）。 */
export interface VideoCanvasStats {
  total: number;
  success: number;
  failed: number;
  last7d: number;
  spentCredits: number;
  canvasCount: number;
}

/** 热力图的某一天。`days` 只含 count > 0 的日子，缺的那天要自己补 0。 */
export interface VideoCanvasActivityDay {
  date: string;
  count: number;
  image: number;
  video: number;
  audio: number;
  text: number;
}

export interface VideoCanvasActivity {
  tz: string;
  start: string;
  end: string;
  total: number;
  days: VideoCanvasActivityDay[];
}

/** 分页读作品时的游标；`nextCursor` 为空表示没有更多。 */
export interface VideoCanvasAssetPage {
  items: VideoCanvasAsset[];
  nextCursor: string;
}

/**
 * 视频状态轮询的间隔上下限（毫秒）。
 *
 * 上游平台按分钟级限流：60 秒内最多轮询一次，不然会吃限流。下限 60s 读的是
 * 平台节奏；上限 80s 留的是随机的抖动 —— 固定间隔让所有等待者每轮在同一秒
 * 一起打上游，限流反而更容易撞上。
 */
export const VIDEO_POLL_MIN_MS = 60_000;
export const VIDEO_POLL_MAX_MS = 80_000;

/** 取下一轮轮询前等多久：[60s, 80s] 里随机一次。 */
export function nextVideoPollDelayMs(random: () => number = Math.random): number {
  const r = random();
  const t = Number.isFinite(r) ? Math.max(0, Math.min(1, r)) : 0;
  return VIDEO_POLL_MIN_MS + Math.floor(t * (VIDEO_POLL_MAX_MS - VIDEO_POLL_MIN_MS));
}