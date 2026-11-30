import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { apiPostJson } from '@/api/apiFetch';
import CustomSelect, { type SelectOption } from '@/components/CustomSelect';
import { useToast } from '@/components/Toast';
import { openExternal } from '@/utils/openExternal';

/**
 * video-canvas 连接 + 积分 + 模型选择。
 *
 * 为什么凭据不在这一层：整个 App 只有**一个**进程能写 `mcp_oauth_state.json`（Global
 * Sidecar 的 refresh scheduler）。前端如果也拿到 refresh token 自己续，两边会轮流
 * 撤销对方的令牌，每小时踢死一次。所以这里只调 Sidecar，token 从不出现在 renderer。
 *
 * 为什么模型选择放在这里而不在运营面板：它决定「下一次生成用哪个模型」，是全局的
 * 一条偏好（同一台机器上所有工作区的 Agent 都读同一个 key）。放进运营面板会让
 * 「换模型」和「换账号」长得像同一类事，而后者是工作区级的。
 */

type ConnectionStatus = 'disconnected' | 'connecting' | 'connected' | 'expired';

interface StatusResponse {
  connected: boolean;
  status: ConnectionStatus;
  expiresAt?: number;
  baseUrl: string | null;
  imageModel: string | null;
  videoModel: string | null;
}

interface ModelEntry {
  key: string;
  label?: string;
}

/** Admin API 的统一外壳（`/api/admin/video-canvas/models` 的 `data` 是裸数组）。 */
interface AdminEnvelope<T> {
  success: boolean;
  data?: T;
  error?: string;
}

/** 授权在浏览器里完成，最多等这么久。超过就报「没等到回调」，让用户重连。 */
const CONNECT_TIMEOUT_MS = 5 * 60 * 1000;
const CONNECT_POLL_MS = 2000;

export function VideoCanvasSection() {
  const { t } = useTranslation('settings');
  const toast = useToast();

  const [status, setStatus] = useState<StatusResponse | null>(null);
  const [credits, setCredits] = useState<number | null>(null);
  const [models, setModels] = useState<{ image: ModelEntry[]; video: ModelEntry[] }>({
    image: [],
    video: [],
  });
  const [baseUrlInput, setBaseUrlInput] = useState('');
  const [busy, setBusy] = useState<'connect' | 'disconnect' | 'models' | null>(null);
  const [waiting, setWaiting] = useState(false);

  const pollTimer = useRef<number | null>(null);

  const refreshStatus = useCallback(async () => {
    try {
      const res = await apiPostJson<AdminEnvelope<StatusResponse>>('/api/admin/video-canvas/status', {});
      if (!res.success || !res.data) return null;
      setStatus(res.data);
      // 用函数式更新而不是把 baseUrlInput 放进依赖：放进依赖的话，用户在地址框
      // 每敲一个字符 refreshStatus 就换一个新身份，下面那个 effect 会重跑、
      // 每键一次状态请求。这里只关心「输入框还是空的」。
      if (res.data.baseUrl) {
        const url = res.data.baseUrl;
        setBaseUrlInput((cur) => (cur ? cur : url));
      }
      return res.data;
    } catch {
      // 状态读不到不是致命错误 —— 未连接就是这么个状态。保持空态即可。
      return null;
    }
  }, []);

  const refreshCredits = useCallback(async () => {
    try {
      const res = await apiPostJson<AdminEnvelope<{ available: number }>>(
        '/api/admin/video-canvas/credits',
        {},
      );
      if (res.success && res.data) setCredits(res.data.available);
    } catch {
      // 401 / 502 都只说明现在拿不到。保留上一次的数字比清成 0 更诚实。
    }
  }, []);

  const refreshModels = useCallback(async () => {
    setBusy('models');
    try {
      const [image, video] = await Promise.all([
        apiPostJson<AdminEnvelope<ModelEntry[]>>('/api/admin/video-canvas/models', { kind: 'image' }),
        apiPostJson<AdminEnvelope<ModelEntry[]>>('/api/admin/video-canvas/models', { kind: 'video' }),
      ]);
      setModels({ image: image.data ?? [], video: video.data ?? [] });
    } catch (err) {
      toast.error(String(err));
    } finally {
      setBusy(null);
    }
  }, [toast]);

  useEffect(() => {
    void refreshStatus();
  }, [refreshStatus]);

  const connected = status?.connected === true || status?.status === 'expired';

  useEffect(() => {
    if (!connected) {
      setCredits(null);
      return;
    }
    void refreshCredits();
    void refreshModels();
  }, [connected, refreshCredits, refreshModels]);

  // 等回调：状态从 connecting 变 connected 就停。用轮询而不是常驻定时器，
  // 因为只有用户点了连接才需要等，其它时候不该有网络往返。
  useEffect(() => {
    if (!waiting) return;
    const startedAt = Date.now();
    pollTimer.current = window.setInterval(async () => {
      const s = await refreshStatus();
      if (s?.connected) {
        setWaiting(false);
        toast.success(t('videoCanvas.connected'));
      } else if (Date.now() - startedAt > CONNECT_TIMEOUT_MS) {
        setWaiting(false);
      }
    }, CONNECT_POLL_MS);
    return () => {
      if (pollTimer.current !== null) window.clearInterval(pollTimer.current);
      pollTimer.current = null;
    };
  }, [waiting, refreshStatus, toast, t]);

  const handleConnect = useCallback(async () => {
    setBusy('connect');
    try {
      const res = await apiPostJson<AdminEnvelope<{ authUrl: string }>>(
        '/api/admin/video-canvas/connect',
        { baseUrl: baseUrlInput },
      );
      if (!res.success || !res.data?.authUrl) {
        throw new Error(res.error ?? t('videoCanvas.connectFailed'));
      }
      const { authUrl } = res.data;
      await openExternal(authUrl);
      setWaiting(true);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }, [baseUrlInput, toast, t]);

  const handleDisconnect = useCallback(async () => {
    setBusy('disconnect');
    try {
      await apiPostJson('/api/admin/video-canvas/disconnect', {});
      await refreshStatus();
      setCredits(null);
      setModels({ image: [], video: [] });
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    } finally {
      setBusy(null);
    }
  }, [refreshStatus, toast]);

  const handleModelChange = useCallback(
    async (kind: 'image' | 'video', key: string) => {
      try {
        await apiPostJson('/api/admin/video-canvas/select-model', { kind, key: key || null });
        await refreshStatus();
      } catch (err) {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    },
    [refreshStatus, toast],
  );

  // 「平台默认」是空值，不是某个 key —— 平台会换掉默认模型，写死一个 key 会过期。
  const toOptions = useCallback(
    (list: ModelEntry[], kind: 'image' | 'video'): SelectOption[] => [
      { value: '', label: t(`videoCanvas.modelDefault.${kind}`) },
      ...list.map((m) => ({ value: m.key, label: m.label ? `${m.label} · ${m.key}` : m.key })),
    ],
    [t],
  );

  const imageOptions = useMemo(() => toOptions(models.image, 'image'), [models.image, toOptions]);
  const videoOptions = useMemo(() => toOptions(models.video, 'video'), [models.video, toOptions]);

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-8 py-8">
      <div>
        <h2 className="text-lg font-semibold text-[var(--ink)]">{t('videoCanvas.title')}</h2>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">{t('videoCanvas.description')}</p>
      </div>

      <div className="rounded-[var(--card-radius)] border border-[var(--line)] bg-[var(--paper-elevated)] px-5 py-4">
        <div className="flex items-center justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span
                className={`inline-block h-2 w-2 shrink-0 rounded-full ${
                  connected ? 'bg-[var(--accent)]' : 'bg-[var(--line-strong)]'
                }`}
              />
              <span className="truncate text-sm font-medium text-[var(--ink)]">
                {connected ? t('videoCanvas.statusConnected') : t('videoCanvas.statusDisconnected')}
              </span>
            </div>
            {status?.baseUrl && (
              <p className="mt-1 truncate text-xs text-[var(--ink-muted)]">{status.baseUrl}</p>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-2">
            {connected ? (
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => void handleDisconnect()}
                className="rounded-lg border border-[var(--line)] px-3 py-1.5 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--paper-inset)] hover:text-[var(--ink)] disabled:opacity-60"
              >
                {t('videoCanvas.disconnect')}
              </button>
            ) : (
              <button
                type="button"
                disabled={busy !== null || waiting || !baseUrlInput.trim()}
                onClick={() => void handleConnect()}
                className="rounded-lg bg-[var(--accent)] px-3 py-1.5 text-sm font-medium text-[var(--on-accent)] transition-colors hover:opacity-90 disabled:opacity-60"
              >
                {waiting ? t('videoCanvas.waiting') : t('videoCanvas.connect')}
              </button>
            )}
          </div>
        </div>

        <div className="mt-4 flex items-center gap-3">
          <input
            type="url"
            value={baseUrlInput}
            onChange={(e) => setBaseUrlInput(e.target.value)}
            placeholder="https://canvas.example.com"
            aria-label={t('videoCanvas.baseUrl')}
            className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 text-sm text-[var(--ink)] outline-none focus-visible:border-[var(--focus-border)]"
          />
        </div>
      </div>

      {connected && (
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-[var(--card-radius)] border border-[var(--line)] bg-[var(--paper-elevated)] px-5 py-4">
            <div>
              <span className="text-sm font-medium text-[var(--ink)]">{t('videoCanvas.credits')}</span>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">{t('videoCanvas.creditsHint')}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xl font-semibold tabular-nums text-[var(--ink)]">
                {credits === null ? '—' : credits.toLocaleString()}
              </span>
              <button
                type="button"
                onClick={() => void refreshCredits()}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--paper-inset)] hover:text-[var(--ink)]"
              >
                {t('videoCanvas.refresh')}
              </button>
            </div>
          </div>

          <div className="rounded-[var(--card-radius)] border border-[var(--line)] bg-[var(--paper-elevated)] px-5 py-4">
            <span className="text-sm font-medium text-[var(--ink)]">{t('videoCanvas.models')}</span>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">{t('videoCanvas.modelsHint')}</p>

            <div className="mt-4 grid grid-cols-2 gap-4">
              <label className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs text-[var(--ink-muted)]">{t('videoCanvas.modelImage')}</span>
                <CustomSelect
                  size="md"
                  value={status?.imageModel ?? ''}
                  options={imageOptions}
                  onChange={(v) => void handleModelChange('image', v)}
                  disabled={busy !== null || models.image.length === 0}
                  ariaLabel={t('videoCanvas.modelImage')}
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs text-[var(--ink-muted)]">{t('videoCanvas.modelVideo')}</span>
                <CustomSelect
                  size="md"
                  value={status?.videoModel ?? ''}
                  options={videoOptions}
                  onChange={(v) => void handleModelChange('video', v)}
                  disabled={busy !== null || models.video.length === 0}
                  ariaLabel={t('videoCanvas.modelVideo')}
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}