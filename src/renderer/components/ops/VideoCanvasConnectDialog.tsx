import { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';

import OverlayBackdrop from '@/components/OverlayBackdrop';
import { useCloseLayer } from '@/hooks/useCloseLayer';

/**
 * 运营面板里「连接 video-canvas」的地址输入框。
 *
 * 为什么不用 window.prompt：在 WebKit 里它会被安全策略吞掉、干脆不弹，用户
 * 点了「连接」什么也没发生，看起来像坏了。设置页用的是同一套（内联输入框）。
 *
 * 这里只管收地址，真正的连接在父组件的 useVideoCanvas().connect 里 —— 这个
 * dialog 不知道 OAuth，也不该知道。
 */
const Z = 60;

export function VideoCanvasConnectDialog({
  isOpen,
  defaultUrl,
  busy,
  onConfirm,
  onCancel,
}: {
  isOpen: boolean;
  defaultUrl: string;
  busy: boolean;
  onConfirm: (url: string) => void;
  onCancel: () => void;
}) {
  useCloseLayer(() => {
    if (!isOpen) return false;
    onCancel();
    return true;
  }, Z);
  // 每次打开都是一次新的填写：把表单放进只在打开时挂载的子树里，状态随卸载
  // 一起清掉，不需要用 effect 去「打开时重置」。
  if (!isOpen) return null;

  return <ConnectForm defaultUrl={defaultUrl} busy={busy} onConfirm={onConfirm} onCancel={onCancel} />;
}

function ConnectForm({
  defaultUrl,
  busy,
  onConfirm,
  onCancel,
}: {
  defaultUrl: string;
  busy: boolean;
  onConfirm: (url: string) => void;
  onCancel: () => void;
}) {
  const { t } = useTranslation('chat');
  const [url, setUrl] = useState(defaultUrl);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    // 打开后聚焦并把光标放末尾，常用地址是「上次那个」，改端口多。
    inputRef.current?.focus();
    const len = inputRef.current?.value.length ?? 0;
    inputRef.current?.setSelectionRange(len, len);
  }, []);

  const trimmed = url.trim();

  return (
    <OverlayBackdrop className="z-[60]" onClose={busy ? undefined : onCancel}>
      <div className="w-[440px] rounded-xl bg-[var(--paper-elevated)] p-6 shadow-2xl">
        <div className="mb-4 flex items-center justify-between gap-4">
          <h2 className="text-base font-semibold text-[var(--ink)]">{t('ops.channel.connectTitle')}</h2>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            aria-label={t('ops.close')}
            className="rounded-lg p-1 text-[var(--ink-muted)] hover:bg-[var(--paper-inset)] hover:text-[var(--ink)] disabled:opacity-50"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
        <p className="mb-4 text-sm text-[var(--ink-muted)]">{t('ops.channel.connectHint')}</p>
        <input
          ref={inputRef}
          type="url"
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && trimmed && !busy) onConfirm(trimmed);
            else if (e.key === 'Escape') onCancel();
          }}
          placeholder="https://canvas.example.com"
          aria-label={t('ops.channel.baseUrl')}
          className="w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 py-2 text-sm text-[var(--ink)] outline-none focus-visible:border-[var(--focus-border)]"
        />
        <div className="mt-6 flex justify-end gap-3">
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-lg border border-[var(--line)] px-4 py-2 text-sm font-medium text-[var(--ink-muted)] hover:bg-[var(--paper-inset)] hover:text-[var(--ink)] disabled:opacity-50"
          >
            {t('ops.channel.cancel')}
          </button>
          <button
            type="button"
            onClick={() => onConfirm(trimmed)}
            disabled={busy || !trimmed}
            className="rounded-lg bg-[var(--button-primary-bg)] px-4 py-2 text-sm font-medium text-[var(--button-primary-text)] hover:opacity-90 disabled:opacity-50"
          >
            {busy ? t('ops.channel.connecting') : t('ops.channel.authorize')}
          </button>
        </div>
      </div>
    </OverlayBackdrop>
  );
}

export default VideoCanvasConnectDialog;
