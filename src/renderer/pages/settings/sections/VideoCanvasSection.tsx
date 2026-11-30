import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PlugZap } from 'lucide-react';

import CustomSelect, { type SelectOption } from '@/components/CustomSelect';
import { useToast } from '@/components/Toast';
import { defaultVideoCanvasUrl } from '@/config/videoCanvasEndpoint';
import { useVideoCanvas } from '@/hooks/useVideoCanvas';

/**
 * video-canvas 连接 + 积分 + 模型选择（设置页完整版）。
 *
 * 状态机在 `useVideoCanvas` 里 —— 运营面板顶栏用的是同一份，两边不再各写一套
 * status/credits 轮询（那会漂移成「设置里连着、面板里显示断开」）。这一层只
 * 负责把 hook 的状态摆成设置页的布局。
 *
 * 为什么凭据不在这一层：整个 App 只有**一个**进程能写 `mcp_oauth_state.json`（Global
 * Sidecar 的 refresh scheduler）。前端如果也拿到 refresh token 自己续，两边会轮流
 * 撤销对方的令牌，每小时踢死一次。所以这里只调 Sidecar，token 从不出现在 renderer。
 */

/** Admin API 的统一外壳（`/models` 的 `data` 是裸数组）。 */
export function VideoCanvasSection() {
  const { t } = useTranslation('settings');
  const toast = useToast();
  const vc = useVideoCanvas();

  // null = 用户还没动过输入框，此时直接显示平台记着的地址；一旦用户编辑就固定成
  // 他自己的内容，不再被 status 刷新覆盖（否则每 30s 轮询会把正在敲的字冲掉）。
  // 都没值时用构建期 env 里的默认地址，免得新用户对着空框不知道填什么。
  const [baseUrlInput, setBaseUrlInput] = useState<string | null>(null);
  const urlValue = baseUrlInput ?? vc.status?.baseUrl ?? defaultVideoCanvasUrl();

  // 连接发起后，等 hook 的 waiting 转 false 且已连上，提示一次成功。
  const awaitingAuth = useRef(false);
  useEffect(() => {
    if (awaitingAuth.current && !vc.waiting) {
      awaitingAuth.current = false;
      if (vc.connected) toast.success(t('videoCanvas.connected'));
    }
  }, [vc.waiting, vc.connected, toast, t]);

  const handleConnect = useCallback(async () => {
    try {
      awaitingAuth.current = true;
      await vc.connect(urlValue.trim());
    } catch (err) {
      awaitingAuth.current = false;
      toast.error(err instanceof Error ? err.message : String(err));
    }
  }, [vc, urlValue, toast]);

  const handleDisconnect = useCallback(async () => {
    try {
      await vc.disconnect();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  }, [vc, toast]);

  const handleModelChange = useCallback(
    async (kind: 'image' | 'video', key: string) => {
      try {
        await vc.selectModel(kind, key);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    },
    [vc, toast],
  );

  // 「平台默认」是空值，不是某个 key —— 平台会换掉默认模型，写死一个 key 会过期。
  const toOptions = useCallback(
    (kind: 'image' | 'video'): SelectOption[] => [
      { value: '', label: t(`videoCanvas.modelDefault.${kind}`) },
      ...vc.models[kind].map((m) => ({
        value: m.key,
        label: m.label ? `${m.label} · ${m.key}` : m.key,
      })),
    ],
    [vc.models, t],
  );
  const imageOptions = useMemo(() => toOptions('image'), [toOptions]);
  const videoOptions = useMemo(() => toOptions('video'), [toOptions]);

  const { connected, waiting, busy } = vc;

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-8 py-8">
      <div>
        <h2 className="text-lg font-semibold text-[var(--ink)]">{t('videoCanvas.title')}</h2>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">{t('videoCanvas.description')}</p>
      </div>

      {connected ? (
        <div className="flex items-center gap-4 rounded-[var(--card-radius)] border border-[var(--line)] bg-[var(--paper-elevated)] px-5 py-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--paper-inset)] text-[var(--accent)]">
            <PlugZap size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" />
              <span className="truncate text-sm font-medium text-[var(--ink)]">
                {t('videoCanvas.statusConnected')}
              </span>
            </div>
            {vc.status?.baseUrl && (
              <p className="mt-0.5 truncate text-xs text-[var(--ink-muted)]">{vc.status.baseUrl}</p>
            )}
          </div>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleDisconnect()}
            className="h-9 shrink-0 rounded-lg border border-[var(--line)] px-4 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--paper-inset)] hover:text-[var(--ink)] disabled:opacity-60"
          >
            {t('videoCanvas.disconnect')}
          </button>
        </div>
      ) : (
        /* 未连接不是「一个状态」，是这一页的全部内容 —— 用引导卡交代要做什么、
           为什么值得做，再把唯一的动作（填地址 + 连接）放进卡里。之前一行状态
           加一个裸输入框，用户看不出这一步和后面额度 / 任务 / 作品的关系。 */
        <div className="rounded-[var(--card-radius)] border border-[var(--line)] bg-[var(--paper-elevated)] px-5 py-5">
          <div className="flex items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--paper-inset)] text-[var(--ink-secondary)]">
              <PlugZap size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-[var(--ink)]">{t('videoCanvas.introTitle')}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                {t('videoCanvas.introDesc')}
              </p>
              <div className="mt-4 flex items-center gap-3">
                <input
                  type="url"
                  value={urlValue}
                  onChange={(e) => setBaseUrlInput(e.target.value)}
                  placeholder="https://canvas.example.com"
                  aria-label={t('videoCanvas.baseUrl')}
                  className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 text-sm text-[var(--ink)] outline-none focus-visible:border-[var(--focus-border)]"
                />
                <button
                  type="button"
                  disabled={busy !== null || waiting || !urlValue.trim()}
                  onClick={() => void handleConnect()}
                  className="h-9 shrink-0 rounded-lg bg-[var(--accent)] px-4 text-sm font-medium text-[var(--on-accent)] transition-colors hover:opacity-90 disabled:opacity-60"
                >
                  {waiting ? t('videoCanvas.waiting') : t('videoCanvas.connect')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {connected && (
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-[var(--card-radius)] border border-[var(--line)] bg-[var(--paper-elevated)] px-5 py-4">
            <div>
              <span className="text-sm font-medium text-[var(--ink)]">{t('videoCanvas.credits')}</span>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">{t('videoCanvas.creditsHint')}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xl font-semibold tabular-nums text-[var(--ink)]">
                {vc.credits === null ? '—' : vc.credits.toLocaleString()}
              </span>
              <button
                type="button"
                onClick={() => void vc.refreshCredits()}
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
                  value={vc.status?.imageModel ?? ''}
                  options={imageOptions}
                  onChange={(v) => void handleModelChange('image', v)}
                  disabled={busy !== null || vc.models.image.length === 0}
                  ariaLabel={t('videoCanvas.modelImage')}
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs text-[var(--ink-muted)]">{t('videoCanvas.modelVideo')}</span>
                <CustomSelect
                  size="md"
                  value={vc.status?.videoModel ?? ''}
                  options={videoOptions}
                  onChange={(v) => void handleModelChange('video', v)}
                  disabled={busy !== null || vc.models.video.length === 0}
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
