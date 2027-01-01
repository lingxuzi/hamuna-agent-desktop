import { useCallback, useEffect, useRef, useState } from 'react';

import { apiPostJson } from '@/api/apiFetch';
import type {
  VideoCanvasActivity,
  VideoCanvasAsset,
  VideoCanvasStats,
  VideoCanvasTask,
} from '../../shared/videoCanvasMedia';

/**
 * 媒体中心的数据层：video-canvas 的各种状态（进行中的任务 / 生成历史 /
 * 汇总统计 / 热力图）。
 *
 * 和 `useVideoCanvas` 分开的理由：那个 hook 管的是**授权与配置**（连接、积分、
 * 选中模型），一次会话里变化很少；这一个管的是**生成数据**，会随着 Agent
 * 在后台跑任务持续变化，需要自己的刷新节奏。合在一起会让「连接状态没变」
 * 也触发一堆任务轮询。
 *
 * 为什么用 `apiPostJson`：Admin API 的 dispatch 只接 POST。用 GET 会静默落空，
 * 界面永远显示空 —— 类型不报错、只有真机才看得出来。
 *
 * 未连接时不发请求：未连接时每个读接口都会 401，轮询 4 个端点只会刷一屏
 * 错误日志。`enabled` 由调用方按连接状态给。
 */

const TASKS = '/api/admin/video-canvas/tasks';
const ASSETS = '/api/admin/video-canvas/assets';
const STATS = '/api/admin/video-canvas/stats';
const ACTIVITY = '/api/admin/video-canvas/activity';

interface AdminEnvelope<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/** 进行中的任务多久刷一次。跟着平台侧 5s 的任务轮询走，完成状态最多晚 5s 出现。 */
const TASK_POLL_MS = 5_000;

const RECENT_LIMIT = 12;

export interface UseVideoCanvasMediaResult {
  tasks: VideoCanvasTask[];
  assets: VideoCanvasAsset[];
  stats: VideoCanvasStats | null;
  activity: VideoCanvasActivity | null;
  loading: boolean;
  /** 最近一次读失败的原文；成功一次就清空。 */
  error: string | null;
  refresh: () => Promise<void>;
}

export function useVideoCanvasMedia(enabled: boolean): UseVideoCanvasMediaResult {
  const [tasks, setTasks] = useState<VideoCanvasTask[]>([]);
  const [assets, setAssets] = useState<VideoCanvasAsset[]>([]);
  const [stats, setStats] = useState<VideoCanvasStats | null>(null);
  const [activity, setActivity] = useState<VideoCanvasActivity | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  /** 卸载后不再 setState：轮询有 1 分钟间隔，面板关掉时很容易撞上。 */
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => {
      alive.current = false;
    };
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [tasksRes, assetsRes, statsRes, activityRes] = await Promise.all([
        apiPostJson<AdminEnvelope<VideoCanvasTask[]>>(TASKS, {}),
        apiPostJson<AdminEnvelope<VideoCanvasAsset[]>>(ASSETS, {
          kinds: ['image', 'video'],
          limit: RECENT_LIMIT,
        }),
        apiPostJson<AdminEnvelope<VideoCanvasStats>>(STATS, {}),
        apiPostJson<AdminEnvelope<VideoCanvasActivity>>(ACTIVITY, {
          // 热力图必须按用户本地时区分桶，否则深夜的活在图上落到前一天。
          tz: Intl.DateTimeFormat().resolvedOptions().timeZone,
        }),
      ]);
      if (!alive.current) return;
      // 每个接口单独判定：一个挂了（例如平台还没部署该版本）不该把其它三块清空。
      const firstFailure =
        [tasksRes, assetsRes, statsRes, activityRes].find((r) => !r.success)?.error ?? null;
      if (tasksRes.success && tasksRes.data) setTasks(tasksRes.data);
      if (assetsRes.success && assetsRes.data) setAssets(assetsRes.data);
      if (statsRes.success && statsRes.data) setStats(statsRes.data);
      if (activityRes.success && activityRes.data) setActivity(activityRes.data);
      setError(firstFailure);
    } catch (err) {
      if (alive.current) setError(err instanceof Error ? err.message : String(err));
    } finally {
      if (alive.current) setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!enabled) {
      setTasks([]);
      setAssets([]);
      setStats(null);
      setActivity(null);
      setError(null);
      return;
    }
    void refresh();
    const onVisibilityChange = () => {
      if (document.visibilityState !== 'visible') return;
      void refresh();
    };
    const timer = window.setInterval(() => {
      // Hidden window (minimized / behind other apps): nobody can see the
      // media page, so skip the 4-endpoint poll and catch up on visibility.
      if (document.visibilityState === 'hidden') return;
      void refresh();
    }, TASK_POLL_MS);
    document.addEventListener('visibilitychange', onVisibilityChange);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    };
  }, [enabled, refresh]);

  return { tasks, assets, stats, activity, loading, error, refresh };
}