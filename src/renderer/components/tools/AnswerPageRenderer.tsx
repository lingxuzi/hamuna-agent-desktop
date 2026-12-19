/**
 * AnswerPageRenderer — embeds an answer-me-with-html page in the chat flow.
 *
 * The page file is read through the narrow Rust `cmd_read_answer_page` command
 * (root-locked to `~/.answer-me-with-html/pages`, bounded, no symlink leaf)
 * and injected into a sandboxed iframe via `srcDoc`. The sandbox is
 * `allow-scripts` ONLY — never `allow-same-origin`, so the page has an opaque
 * origin and cannot reach Tauri IPC or host storage (same model as
 * WidgetRenderer).
 *
 * Successful reads are cached in a small module-level LRU (pages are immutable:
 * each render gets a unique filename). Concurrent reads of the same path share
 * one in-flight promise; failures are not cached so Retry can recover.
 */

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { invoke } from '@tauri-apps/api/core';
import { ExternalLink, FileText, Maximize2, RotateCw, X } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import OverlayBackdrop from '@/components/OverlayBackdrop';
import { useCloseLayer } from '@/hooks/useCloseLayer';
import { openExternal } from '@/utils/openExternal';

const FULLSCREEN_Z_INDEX = 220;
const INLINE_HEIGHT = 'min(72vh, 720px)';
const MAX_CACHED_PAGES = 8;
const MAX_CACHED_CHARS = 12 * 1024 * 1024;

const pageCache = new Map<string, string>();
const inFlightReads = new Map<string, Promise<string>>();
let cachedChars = 0;

export type AnswerPageErrorCode = 'too_large' | 'unavailable';

function classifyError(err: unknown): AnswerPageErrorCode {
  const message = typeof err === 'string'
    ? err
    : err instanceof Error
      ? err.message
      : String(err ?? '');
  return message.includes('answer_page_too_large') ? 'too_large' : 'unavailable';
}

function cachePage(path: string, html: string): void {
  if (html.length > MAX_CACHED_CHARS) return;
  while (
    pageCache.size >= MAX_CACHED_PAGES ||
    cachedChars + html.length > MAX_CACHED_CHARS
  ) {
    const oldestKey = pageCache.keys().next().value as string | undefined;
    if (oldestKey === undefined) break;
    const oldest = pageCache.get(oldestKey);
    pageCache.delete(oldestKey);
    if (oldest !== undefined) cachedChars -= oldest.length;
  }
  pageCache.set(path, html);
  cachedChars += html.length;
}

/** Read a page, merging concurrent reads of the same path. Failures are not cached. */
export function readAnswerPage(path: string): Promise<string> {
  const cached = pageCache.get(path);
  if (cached !== undefined) {
    // Refresh LRU position.
    pageCache.delete(path);
    pageCache.set(path, cached);
    return Promise.resolve(cached);
  }
  const pending = inFlightReads.get(path);
  if (pending) return pending;

  const request = invoke<string>('cmd_read_answer_page', { path })
    .then((html) => {
      if (typeof html === 'string') cachePage(path, html);
      return html;
    })
    .finally(() => {
      inFlightReads.delete(path);
    });
  inFlightReads.set(path, request);
  return request;
}

/** Test-only cache reset so module state doesn't leak between test cases. */
export function __resetAnswerPageCacheForTest(): void {
  pageCache.clear();
  inFlightReads.clear();
  cachedChars = 0;
}

interface AnswerPageRendererProps {
  /** Absolute path emitted by the `answer-me-with-html` CLI. */
  path: string;
  /** Optional short title shown in the card header / dialog label. */
  title?: string;
}

type LoadState =
  | { status: 'loading' }
  | { status: 'ready'; html: string }
  | { status: 'error'; code: AnswerPageErrorCode };

interface StoredState {
  requestKey: string;
  state: LoadState;
}

const ICON_BUTTON_CLASS =
  'flex size-7 items-center justify-center rounded-lg text-[var(--ink-muted)] transition-colors hover:bg-[var(--paper-inset)] hover:text-[var(--ink)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]';

export default function AnswerPageRenderer({ path, title }: AnswerPageRendererProps) {
  const { t } = useTranslation('chat');
  const [attempt, setAttempt] = useState(0);
  const [fullscreen, setFullscreen] = useState(false);
  const [stored, setStored] = useState<StoredState>({ requestKey: '', state: { status: 'loading' } });
  const fullscreenTriggerRef = useRef<HTMLButtonElement>(null);
  const closeButtonRef = useRef<HTMLButtonElement>(null);

  const displayTitle = title?.trim() || t('shell.answerPage.defaultTitle');
  const requestKey = `${path}\0${attempt}`;
  // Derive loading for a new path / retry without a synchronous setState in
  // the effect (a stale ready page must not flash while the next read runs).
  const state: LoadState = stored.requestKey === requestKey
    ? stored.state
    : { status: 'loading' };
  const html = state.status === 'ready' ? state.html : null;

  // Read after the tag is closed (the component only mounts for complete
  // segments). `cancelled` prevents setState after unmount/path change.
  useEffect(() => {
    let cancelled = false;
    readAnswerPage(path).then(
      (loaded) => {
        if (!cancelled) setStored({ requestKey, state: { status: 'ready', html: loaded } });
      },
      (err: unknown) => {
        if (!cancelled) {
          setStored({ requestKey, state: { status: 'error', code: classifyError(err) } });
        }
      },
    );
    return () => {
      cancelled = true;
    };
  }, [path, requestKey]);

  useCloseLayer(() => {
    if (!fullscreen) return false;
    setFullscreen(false);
    return true;
  }, FULLSCREEN_Z_INDEX);

  // Fullscreen focus management: focus the close button on open, return focus
  // to the trigger on close/unmount, and close on Escape.
  useEffect(() => {
    if (!fullscreen) return;
    const trigger = fullscreenTriggerRef.current;
    closeButtonRef.current?.focus();
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setFullscreen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      trigger?.focus();
    };
  }, [fullscreen]);

  const retry = () => setAttempt((n) => n + 1);
  const openExternalPage = () => {
    void openExternal(path);
  };

  const canOpenExternal =
    state.status === 'ready' || (state.status === 'error' && state.code === 'too_large');

  return (
    <section
      className="w-full overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--paper-elevated)]"
      data-answer-page
    >
      <header className="flex min-h-10 items-center gap-2 border-b border-[var(--line)] px-3 py-1.5">
        <FileText className="size-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
        <span
          className="min-w-0 flex-1 truncate text-sm font-medium text-[var(--ink)]"
          title={displayTitle}
        >
          {displayTitle}
        </span>
        {canOpenExternal && (
          <div className="flex shrink-0 items-center gap-1">
            <button
              type="button"
              aria-label={t('shell.answerPage.openExternal')}
              title={t('shell.answerPage.openExternal')}
              onClick={openExternalPage}
              className={ICON_BUTTON_CLASS}
            >
              <ExternalLink className="size-3.5" aria-hidden="true" />
            </button>
            {html !== null && (
              <button
                ref={fullscreenTriggerRef}
                type="button"
                aria-label={t('shell.answerPage.fullscreen')}
                title={t('shell.answerPage.fullscreen')}
                onClick={() => setFullscreen(true)}
                className={ICON_BUTTON_CLASS}
              >
                <Maximize2 className="size-3.5" aria-hidden="true" />
              </button>
            )}
          </div>
        )}
      </header>

      {state.status === 'loading' && (
        <div
          className="flex items-center justify-center px-4"
          style={{ height: INLINE_HEIGHT }}
        >
          <span className="text-sm text-[var(--ink-muted)]">
            {t('shell.answerPage.loading')}
          </span>
        </div>
      )}

      {state.status === 'error' && (
        <div className="flex min-h-[140px] flex-col items-center justify-center gap-3 px-4 py-6 text-center">
          <span className="text-sm text-[var(--ink-muted)]">
            {state.code === 'too_large'
              ? t('shell.answerPage.tooLarge')
              : t('shell.answerPage.unavailable')}
          </span>
          <button
            type="button"
            onClick={retry}
            className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 text-sm font-medium text-[var(--ink)] transition-colors hover:bg-[var(--paper-inset)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[var(--accent)]"
          >
            <RotateCw className="size-3.5" aria-hidden="true" />
            {t('shell.answerPage.retry')}
          </button>
        </div>
      )}

      {state.status === 'ready' && (
        <iframe
          sandbox="allow-scripts"
          srcDoc={state.html}
          title={displayTitle}
          className="block w-full border-none bg-[var(--paper)]"
          style={{ height: INLINE_HEIGHT }}
        />
      )}

      {fullscreen && html !== null && createPortal(
        <OverlayBackdrop
          onClose={() => setFullscreen(false)}
          className="z-[220]"
          style={{ padding: '3vh 3vw' }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-label={displayTitle}
            className="flex h-full w-full max-w-7xl flex-col overflow-hidden rounded-2xl border border-[var(--line)] bg-[var(--paper-elevated)] shadow-xl"
          >
            <div className="flex min-h-12 shrink-0 items-center gap-2 border-b border-[var(--line)] px-4 py-2">
              <FileText className="size-4 shrink-0 text-[var(--ink-muted)]" aria-hidden="true" />
              <span
                className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--ink)]"
                title={displayTitle}
              >
                {displayTitle}
              </span>
              <button
                type="button"
                aria-label={t('shell.answerPage.openExternal')}
                title={t('shell.answerPage.openExternal')}
                onClick={openExternalPage}
                className={ICON_BUTTON_CLASS}
              >
                <ExternalLink className="size-3.5" aria-hidden="true" />
              </button>
              <button
                ref={closeButtonRef}
                type="button"
                aria-label={t('shell.common.close')}
                title={t('shell.common.close')}
                onClick={() => setFullscreen(false)}
                className={ICON_BUTTON_CLASS}
              >
                <X className="size-4" aria-hidden="true" />
              </button>
            </div>
            <iframe
              sandbox="allow-scripts"
              srcDoc={html}
              title={displayTitle}
              className="min-h-0 w-full flex-1 border-none bg-[var(--paper)]"
            />
          </div>
        </OverlayBackdrop>,
        document.body,
      )}
    </section>
  );
}
