/**
 * BrowserFloatingCard — the embedded browser as a floating window inside the
 * app, not as a split-panel column.
 *
 * Two states:
 *   • floating  — a 300×180 thumbnail, draggable anywhere in the app window,
 *                 snapped to the nearest edge when dropped
 *   • expanded  — a large card with the browser's own chrome (tabs + URL bar)
 *
 * It is rendered through a portal into the app shell so that
 *   1. it can be dragged over the whole window (the chat column clips its
 *      children), and
 *   2. it stays above every in-app overlay.
 *
 * The page area is covered by an OS-level child webview, so the card header is
 * the only part that receives pointer events — it is the drag handle and the
 * expand/collapse affordance.
 */

import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';
import { Globe, Loader2, Maximize2, Minimize2, X } from 'lucide-react';

import Tip from '@/components/Tip';

const LazyBrowserPanel = lazy(() => import('@/components/BrowserPanel'));

/** Drop within this distance of an edge and the card snaps flush to it. */
const SNAP_THRESHOLD_PX = 28;

interface BrowserFloatingCardProps {
  tabId: string;
  url: string;
  sessionId?: string | null;
  /** Chat session is the active one — the native webview may only show then. */
  isVisible: boolean;
  sourceFile?: { name: string; content: string; size: number; path: string } | null;
  /** Live URL surfaced by BrowserPanel (the seed  stays blank after navigation). */
  currentUrl?: string;
  workspace?: string | null;
  expanded: boolean;
  onExpandedChange: (expanded: boolean) => void;
  onClose: () => void;
  onCreateFailed: () => void;
  onSwitchToEditor?: () => void;
  onUrlChange?: (url: string) => void;
}

interface CardPos {
  left: number;
  top: number;
}

export default function BrowserFloatingCard({
  tabId,
  url,
  sessionId,
  isVisible,
  sourceFile,
  currentUrl,
  workspace,
  expanded,
  onExpandedChange,
  onClose,
  onCreateFailed,
  onSwitchToEditor,
  onUrlChange,
}: BrowserFloatingCardProps) {
  const { t } = useTranslation('app');
  // Resolved per render instead of in an effect: the shell is an ancestor DOM node
  // that React has not attached yet during the first render, and reading it on
  // every render keeps the portal target correct without a state round-trip.
  const host = typeof document !== 'undefined'
    ? document.querySelector<HTMLElement>('[data-app-shell]')
    : null;
  const [pos, setPos] = useState<CardPos | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ pointerId: number; offsetX: number; offsetY: number; moved: boolean } | null>(null);

  const handlePointerDown = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    if ((event.target as HTMLElement).closest('button')) return;
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    dragRef.current = {
      pointerId: event.pointerId,
      offsetX: event.clientX - rect.left,
      offsetY: event.clientY - rect.top,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  }, []);

  const handlePointerMove = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const card = cardRef.current;
    if (!drag || drag.pointerId !== event.pointerId || !card) return;
    const rect = card.getBoundingClientRect();
    // Window coordinates — the card may travel over the whole app, not just
    // the chat column.
    const maxLeft = Math.max(0, window.innerWidth - rect.width);
    const maxTop = Math.max(0, window.innerHeight - rect.height);
    drag.moved = true;
    setPos({
      left: Math.min(maxLeft, Math.max(0, event.clientX - drag.offsetX)),
      top: Math.min(maxTop, Math.max(0, event.clientY - drag.offsetY)),
    });
  }, []);

  const handlePointerUp = useCallback((event: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const card = cardRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    dragRef.current = null;
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // pointer already released
    }
    if (!card) return;

    // Snap to the nearest window edge: a card parked 3px from the edge but not
    // flush with it reads as "almost, but not quite".
    const rect = card.getBoundingClientRect();
    const distances = {
      left: rect.left,
      right: window.innerWidth - rect.right,
      top: rect.top,
      bottom: window.innerHeight - rect.bottom,
    };
    const nearest = (Object.keys(distances) as (keyof typeof distances)[])
      .reduce((a, b) => (distances[a] <= distances[b] ? a : b));
    if (distances[nearest] > SNAP_THRESHOLD_PX) return;
    setPos(current => {
      const base = current ?? { left: rect.left, top: rect.top };
      switch (nearest) {
        case 'left': return { ...base, left: 0 };
        case 'right': return { ...base, left: Math.max(0, window.innerWidth - rect.width) };
        case 'top': return { ...base, top: 0 };
        default: return { ...base, top: Math.max(0, window.innerHeight - rect.height) };
      }
    });
  }, []);

  // Keep the card on screen when it grows (expand) or the window shrinks.
  useEffect(() => {
    if (!pos) return;
    const card = cardRef.current;
    if (!card) return;
    const rect = card.getBoundingClientRect();
    const maxLeft = Math.max(0, window.innerWidth - rect.width);
    const maxTop = Math.max(0, window.innerHeight - rect.height);
    const left = Math.min(maxLeft, Math.max(0, pos.left));
    const top = Math.min(maxTop, Math.max(0, pos.top));
    if (left !== pos.left || top !== pos.top) setPos({ left, top });
  }, [expanded, pos]);

  if (!host) return null;

  const card = (
    <div
      ref={cardRef}
      style={pos ? { left: pos.left, top: pos.top } : { right: 16, bottom: 16 }}
      className={`pointer-events-auto fixed flex flex-col overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--paper-elevated)] shadow-[0_18px_48px_-24px_rgb(24_18_14/0.55)] transition-[width,height] duration-200 ${
        expanded ? 'h-[68%] w-[min(880px,72vw)]' : 'h-[180px] w-[300px]'
      } ${expanded ? '' : 'cursor-grab active:cursor-grabbing'}`}
    >
      {/* Header — drag handle + expand/collapse. The page below is covered by
          the OS-level webview, so nothing else here can take clicks. */}
      <div
        onPointerDown={handlePointerDown}
        onPointerMove={handlePointerMove}
        onPointerUp={handlePointerUp}
        onPointerCancel={handlePointerUp}
        onClick={() => {
          // A drag ends with a click too — don't toggle on that.
          if (dragRef.current?.moved) return;
          onExpandedChange(!expanded);
        }}
        className="flex h-8 shrink-0 touch-none select-none items-center gap-1.5 border-b border-[var(--line)] bg-[var(--paper)] px-2"
      >
        <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
        <span className="min-w-0 flex-1 truncate text-xs text-[var(--ink-muted)]">
          {sourceFile
            ? sourceFile.name
            : (() => {
                // `url` is the seed only; the live URL arrives via
                // BrowserPanel's `browser:url-changed` event.
                try {
                  return new URL(currentUrl || url).hostname || t('shell.split.newTab');
                } catch {
                  return t('shell.split.browser');
                }
              })()}
        </span>
        <Tip label={expanded ? t('browserPanel.collapse') : t('browserPanel.expand')} position="bottom">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onExpandedChange(!expanded);
            }}
            aria-label={expanded ? t('browserPanel.collapse') : t('browserPanel.expand')}
            className="flex h-6 w-6 items-center justify-center rounded text-[var(--ink-muted)] transition-colors hover:bg-[var(--paper-inset)] hover:text-[var(--ink)]"
          >
            {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
          </button>
        </Tip>
        <Tip label={t('shell.split.closeBrowser')} position="bottom">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onClose();
            }}
            aria-label={t('shell.split.closeBrowser')}
            className="flex h-6 w-6 items-center justify-center rounded text-[var(--ink-muted)] transition-colors hover:bg-[var(--paper-inset)] hover:text-[var(--ink)]"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </Tip>
      </div>
      {/* Opaque floor under the native webview: a transparent page (blank tab,
          pre-first-paint) must never show the chat through the card. */}
      <div className="relative min-h-0 flex-1 bg-[var(--paper)]">
        <Suspense fallback={<div className="flex h-full items-center justify-center bg-[var(--paper)]"><Loader2 className="h-5 w-5 animate-spin text-[var(--ink-muted)]" /></div>}>
          <LazyBrowserPanel
            tabId={tabId}
            url={url}
            sessionId={sessionId}
            isVisible={isVisible}
            isDraggingSplit={false}
            isSplitTransitioning={false}
            sourceFile={sourceFile}
            workspace={workspace}
            chrome={expanded ? 'full' : 'minimal'}
            onCreateFailed={onCreateFailed}
            onClose={onClose}
            onSwitchToEditor={onSwitchToEditor}
            onUrlChange={onUrlChange}
          />
        </Suspense>
      </div>
    </div>
  );

  return createPortal(card, host);
}
