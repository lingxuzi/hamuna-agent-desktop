import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { invoke } from '@tauri-apps/api/core';
import { Check, Download } from 'lucide-react';

import { apiPostJson } from '@/api/apiFetch';
import { useToast } from '@/components/Toast';
import { listenWithCleanup } from '@/utils/tauriListen';

/**
 * 媒体运行时的下载入口。
 *
 * 载荷压缩后约 414MB（Chromium + 离线 wheelhouse + SenseVoice int8），
 * 无法随安装包分发（Windows NSIS 2GB 墙），由 Rust
 * （`src-tauri/src/media_runtime.rs`）下载并原子发布到
 * `~/.hamuna/runtimes/media/<version>/`。进度走 Tauri 事件
 * `media-runtime:progress`，不轮询磁盘。
 *
 * 下载完成后必须再打一次 `/api/admin/media/runtime/ensure`：Rust 只管解包，
 * Python venv 是 Node 建的，而 sidecar 启动时那次 ensure 早于下载。
 */

interface MediaRuntimeStatus {
  version: string;
  platform: string | null;
  state: 'not-installed' | 'installed' | 'unsupported';
  installPath: string | null;
  sizeBytes: number | null;
  unpackedBytes: number | null;
  installedAt: string | null;
}

interface MediaProgress {
  phase: 'downloading' | 'extracting' | 'installed' | 'error';
  version: string;
  platform: string;
  downloadedBytes: number;
  totalBytes: number;
  percent: number;
  error: string | null;
}

type Phase = 'idle' | 'downloading' | 'extracting' | 'preparing' | 'ready';

function formatGb(bytes: number | null): string {
  if (!bytes) return '';
  return `${(bytes / 1024 ** 3).toFixed(1)} GB`;
}

export function VideoRuntimeSection() {
  const { t } = useTranslation('settings');
  const toast = useToast();
  const [status, setStatus] = useState<MediaRuntimeStatus | null>(null);
  const [phase, setPhase] = useState<Phase>('idle');
  const [percent, setPercent] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => { mounted.current = false; };
  }, []);

  // 进度事件：Rust 已做过 200ms + percent 变化节流，这里直接落 state。
  useEffect(() => {
    const ac = new AbortController();
    void listenWithCleanup<MediaProgress>('media-runtime:progress', (event) => {
      if (!mounted.current) return;
      const p = event.payload;
      if (p.phase === 'downloading') {
        setPhase('downloading');
        setPercent(p.percent);
      } else if (p.phase === 'extracting') {
        setPhase('extracting');
        setPercent(100);
      } else if (p.phase === 'error' && p.error) {
        setError(p.error);
      }
    }, ac.signal);
    return () => ac.abort();
  }, []);

  useEffect(() => {
    invoke<MediaRuntimeStatus>('cmd_media_runtime_status')
      .then((s) => { if (mounted.current) setStatus(s); })
      .catch((err) => { if (mounted.current) setError(err instanceof Error ? err.message : String(err)); });
  }, []);

  const handleDownload = useCallback(async () => {
    setError(null);
    setPercent(0);
    setPhase('downloading');
    try {
      const s = await invoke<MediaRuntimeStatus>('cmd_media_runtime_install');
      if (!mounted.current) return;
      setStatus(s);
      // Rust 侧已解包完成；venv 还得 Node 建，否则用户要重启 App 才能用。
      setPhase('preparing');
      const ensured = await apiPostJson<{ success: boolean; error?: string }>(
        '/api/admin/media/runtime/ensure',
        {},
      );
      if (!mounted.current) return;
      if (!ensured.success) throw new Error(ensured.error ?? t('videoRuntime.failed'));
      setPhase('ready');
      toast.success(t('videoRuntime.ready'));
    } catch (err) {
      if (!mounted.current) return;
      setPhase('idle');
      const message = err instanceof Error ? err.message : String(err);
      setError(message);
    }
  }, [t, toast]);

  const state = phase === 'ready' ? 'installed' : status?.state;

  return (
    <div className="mx-auto max-w-xl px-8 py-8">
      <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-elevated)] p-5">
        <h2 className="text-lg font-semibold text-[var(--ink)]">{t('videoRuntime.title')}</h2>

        {state === 'unsupported' && (
          <p className="mt-2 text-sm text-[var(--ink-muted)]">{t('videoRuntime.unsupported')}</p>
        )}

        {state === 'installed' && (
          <>
            <p className="mt-2 flex items-center gap-1.5 text-sm text-[var(--ink)]">
              <Check size={16} className="text-[var(--success)]" />
              {t('videoRuntime.ready')}
            </p>
            {(status?.installPath || status?.version) && (
              <p className="mt-1 break-all text-xs text-[var(--ink-muted)]">
                {status?.version}{status?.installPath ? ` · ${status.installPath}` : ''}
              </p>
            )}
          </>
        )}

        {(state === 'not-installed' || (phase !== 'idle' && phase !== 'ready')) && (
          <>
            {phase === 'idle' ? (
              <>
                <p className="mt-2 text-sm text-[var(--ink-muted)]">
                  {t('videoRuntime.sizeNote', { size: formatGb(status?.sizeBytes ?? null) })}
                </p>
                <button
                  type="button"
                  onClick={() => void handleDownload()}
                  className="mt-4 inline-flex items-center gap-2 rounded-lg bg-[var(--button-primary-bg)] px-4 py-2 text-sm font-medium text-[var(--button-primary-text)] transition-colors hover:bg-[var(--button-primary-bg-hover)]"
                >
                  <Download size={16} />
                  {t('videoRuntime.download')}
                </button>
              </>
            ) : (
              <>
                <p className="mt-2 text-sm text-[var(--ink-muted)]">
                  {phase === 'downloading' ? t('videoRuntime.downloading')
                    : phase === 'extracting' ? t('videoRuntime.extracting')
                      : t('videoRuntime.preparing')}
                </p>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-[var(--paper-inset)]">
                  <div
                    className="h-full rounded-full bg-[var(--accent)] transition-[width] duration-200"
                    style={{ width: `${percent}%` }}
                  />
                </div>
                <p className="mt-1.5 text-xs text-[var(--ink-muted)]">{percent}%</p>
              </>
            )}
          </>
        )}

        {error && (
          <p className="mt-3 break-all text-xs text-[var(--error)]">{error}</p>
        )}
      </div>
    </div>
  );
}
