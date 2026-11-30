import { useCallback, useEffect, useRef, useState } from 'react';

import { apiPostJson } from '@/api/apiFetch';
import { openExternal } from '@/utils/openExternal';
import type { VideoCanvasModel } from '../../shared/videoCanvasModels';

/**
 * video-canvas 通道的读取 + 连接状态机。运营面板的媒体中心（OpsMediaCenter）和设置页
 * （VideoCanvasSection）共用这一份 —— 两边本来各写一套 status/credits 轮询，
 * 逻辑一模一样，改一处漏一处就是「设置里连着、面板里显示断开」。
 *
 * 凭据只归 Global Sidecar：这里的每个请求都只是问它「现在什么状态」，token
 * 从不出现在 renderer。连接 / 断开走同一组 admin 端点。
 *
 * 为什么用 `apiPostJson`：Admin API 的 dispatch 只接 POST（`src/server/index.ts`
 * 的 `pathname.startsWith('/api/admin/') && method === 'POST'`），GET 会静默落空 ——
 * 这类错了不报错、只是永远显示「未连接」，所以集中在这一处写死。
 */

export type ChannelStatus = 'disconnected' | 'connecting' | 'connected' | 'expired';

export interface VideoCanvasStatus {
  connected: boolean;
  status: ChannelStatus;
  expiresAt?: number;
  baseUrl: string | null;
  imageModel: string | null;
  videoModel: string | null;
}

/**
 * 模型项的形状来自 shared —— Sidecar 原样透传平台的 `hint` 与 `pricing`
 * （积分消耗），设置页要靠它们显示「这个模型擅长什么、一次扣多少」。
 */
export type { VideoCanvasModel, VideoCanvasModelPricing } from '../../shared/videoCanvasModels';

interface AdminEnvelope<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/** 授权在浏览器里完成，最多等这么久。超过就报「没等到回调」，让用户重连。 */
export const CONNECT_TIMEOUT_MS = 5 * 60 * 1000;
const CONNECT_POLL_MS = 2000;

const STATUS = '/api/admin/video-canvas/status';
const CREDITS = '/api/admin/video-canvas/credits';
const MODELS = '/api/admin/video-canvas/models';
const CONNECT = '/api/admin/video-canvas/connect';
const DISCONNECT = '/api/admin/video-canvas/disconnect';
const SELECT_MODEL = '/api/admin/video-canvas/select-model';

export interface UseVideoCanvasResult {
  status: VideoCanvasStatus | null;
  /** 已连接（含 expired：refresh 凭据还在，Sidecar 会续）→ 视为连过。 */
  connected: boolean;
  credits: number | null;
  models: { image: VideoCanvasModel[]; video: VideoCanvasModel[] };
  /** 正在等 OAuth 回调。 */
  waiting: boolean;
  /** 哪个动作在飞（用于禁用按钮）。 */
  busy: 'connect' | 'disconnect' | 'models' | null;
  refreshStatus: () => Promise<VideoCanvasStatus | null>;
  refreshCredits: () => Promise<void>;
  refreshModels: () => Promise<void>;
  /** 发起连接，成功打开授权页后进入 waiting，回调到达自动转 connected。 */
  connect: (baseUrl: string) => Promise<void>;
  disconnect: () => Promise<void>;
  selectModel: (kind: 'image' | 'video', key: string) => Promise<void>;
}

export function useVideoCanvas(): UseVideoCanvasResult {
  const [status, setStatus] = useState<VideoCanvasStatus | null>(null);
  const [credits, setCredits] = useState<number | null>(null);
  const [models, setModels] = useState<{ image: VideoCanvasModel[]; video: VideoCanvasModel[] }>({
    image: [],
    video: [],
  });
  const [busy, setBusy] = useState<'connect' | 'disconnect' | 'models' | null>(null);
  const [waiting, setWaiting] = useState(false);

  const pollTimer = useRef<number | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      const res = await apiPostJson<AdminEnvelope<VideoCanvasStatus>>(STATUS, {});
      if (!res.success || !res.data) return null;
      setStatus(res.data);
      return res.data;
    } catch {
      // 状态读不到不是致命错误 —— 未连接就是这么个状态。保持空态即可。
      return null;
    }
  }, []);

  const refreshCredits = useCallback(async () => {
    try {
      const res = await apiPostJson<AdminEnvelope<{ available: number }>>(CREDITS, {});
      // 平台偶尔回 `{}`（字段缺失/改名）。把 undefined 写进 state 会让渲染侧的
      // `toLocaleString()` 直接抛错炸掉整页 —— 拿不到数字就当这次没拿到。
      if (res.success && Number.isFinite(res.data?.available)) {
        setCredits(res.data!.available);
      }
    } catch {
      // 401 / 502 都只说明现在拿不到。保留上一次的数字比清成 0 更诚实。
    }
  }, []);

  const refreshModels = useCallback(async () => {
    setBusy('models');
    try {
      const [image, video] = await Promise.all([
        apiPostJson<AdminEnvelope<VideoCanvasModel[]>>(MODELS, { kind: 'image' }),
        apiPostJson<AdminEnvelope<VideoCanvasModel[]>>(MODELS, { kind: 'video' }),
      ]);
      setModels({ image: image.data ?? [], video: video.data ?? [] });
    } catch {
      // 模型列表拿不到就维持空 —— 选择器会禁用，不会让人误以为「没有可选模型」。
    } finally {
      setBusy(null);
    }
  }, []);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const connected = status?.connected === true || status?.status === 'expired';

  useEffect(() => {
    if (!connected) {
      setCredits(null);
      setModels({ image: [], video: [] });
      return;
    }
    void refreshCredits();
    void refreshModels();
  }, [connected, refreshCredits, refreshModels]);

  // 等回调：状态从 connecting 变 connected 就停。轮询而不是常驻定时器 ——
  // 只有用户点了连接才需要等，其它时候不该有网络往返。
  useEffect(() => {
    if (!waiting) return;
    const startedAt = Date.now();
    pollTimer.current = window.setInterval(async () => {
      const s = await refreshStatus();
      if (s?.connected) {
        setWaiting(false);
        await refreshCredits();
        await refreshModels();
      } else if (Date.now() - startedAt > CONNECT_TIMEOUT_MS) {
        setWaiting(false);
      }
    }, CONNECT_POLL_MS);
    return () => {
      if (pollTimer.current !== null) window.clearInterval(pollTimer.current);
      pollTimer.current = null;
    };
  }, [waiting, refreshStatus, refreshCredits, refreshModels]);

  const connect = useCallback(async (baseUrl: string) => {
    setBusy('connect');
    try {
      const res = await apiPostJson<AdminEnvelope<{ authUrl: string }>>(CONNECT, { baseUrl });
      if (!res.success || !res.data?.authUrl) {
        throw new Error(res.error ?? 'connect failed');
      }
      await openExternal(res.data.authUrl);
      setWaiting(true);
    } finally {
      setBusy(null);
    }
  }, []);

  const disconnect = useCallback(async () => {
    setBusy('disconnect');
    try {
      await apiPostJson(DISCONNECT, {});
      await refreshStatus();
      setCredits(null);
      setModels({ image: [], video: [] });
    } finally {
      setBusy(null);
    }
  }, [refreshStatus]);

  const selectModel = useCallback(
    async (kind: 'image' | 'video', key: string) => {
      await apiPostJson(SELECT_MODEL, { kind, key: key || null });
      await refreshStatus();
    },
    [refreshStatus],
  );

  return {
    status,
    connected,
    credits,
    models,
    waiting,
    busy,
    refreshStatus,
    refreshCredits,
    refreshModels,
    connect,
    disconnect,
    selectModel,
  };
}
