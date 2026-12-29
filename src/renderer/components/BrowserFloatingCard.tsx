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

import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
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
    // Dragging works from anywhere on the card — the header in the collapsed
    // state, the browser's own toolbar in the expanded one. Inputs and buttons
    // keep their own behaviour (the URL bar must stay selectable).
    if ((event.target as HTMLElement).closest('button, input, textarea, [contenteditable="true"], a')) return;
    // Without this the drag turns into a document-wide text selection.
    event.preventDefault();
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

  // Expanded size is computed from the viewport instead of hard-coded
  // percentages: on a small window a 68% × 72vw card would hang off the edges,
  // and every part of it has to stay reachable.
  const [viewport, setViewport] = useState(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1440,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));
  useEffect(() => {
    const onResize = () => setViewport({ width: window.innerWidth, height: window.innerHeight });
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const EDGE_MARGIN = 16;
  const cardSize = useMemo(() => {
    const maxWidth = Math.max(240, viewport.width - EDGE_MARGIN * 2);
    const maxHeight = Math.max(160, viewport.height - EDGE_MARGIN * 2);
    if (!expanded) {
      return {
        width: Math.min(300, maxWidth),
        height: Math.min(180, maxHeight),
      };
    }
    return {
      width: Math.min(880, Math.round(maxWidth * 0.86)),
      height: Math.min(Math.round(maxHeight * 0.82), Math.round(maxWidth * 0.62)),
    };
  }, [expanded, viewport]);

  // The card is clamped at RENDER time, not in an effect: the stored position
  // is the drag anchor, the rendered one is always inside the client area — so
  // growing the card (expand) or resizing the window can never leave a part of
  // it off-screen, and no state write is needed to enforce it.
  const clampedPos = useMemo(() => {
    if (!pos) return null;
    const maxLeft = Math.max(0, viewport.width - cardSize.width);
    const maxTop = Math.max(0, viewport.height - cardSize.height);
    return {
      left: Math.min(maxLeft, Math.max(0, pos.left)),
      top: Math.min(maxTop, Math.max(0, pos.top)),
    };
  }, [cardSize, pos, viewport]);

  if (!host) return null;

  const card = (
    <div
      ref={cardRef}
      style={{
        ...(clampedPos ? { left: clampedPos.left, top: clampedPos.top } : { right: EDGE_MARGIN, bottom: EDGE_MARGIN }),
        width: cardSize.width,
        height: cardSize.height,
      }}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      className={`select-none fixed z-[1000] flex flex-col overflow-hidden rounded-xl border border-[var(--line)] bg-[var(--paper-elevated)] shadow-[0_18px_48px_-24px_rgb(24_18_14/0.55)] transition-[width,height] duration-200 ${
        // Portal 到 app shell 绕开了 tab 容器的 `invisible`，所以卡片必须自己
        // 跟随所属 tab 的激活态隐藏：否则切 tab 后卡片（和它上面盖的原生
        // webview 区域）仍留在画面上。隐藏时不断开挂载，保留 webview 状态。
        isVisible ? 'pointer-events-auto' : 'pointer-events-none invisible'
      } ${expanded ? '' : 'cursor-grab active:cursor-grabbing'}`}
    >
      {/* Header — drag handle + expand/collapse. The page below is covered by
          the OS-level webview, so nothing else here can take clicks. */}
      <div className="flex h-8 shrink-0 touch-none select-none items-center gap-1.5 border-b border-[var(--line)] bg-[var(--paper)] px-2">
        <Globe className="h-3.5 w-3.5 shrink-0 text-[var(--ink-muted)]" />
        <span className="min-w-0 flex-1 truncate text-xs text-[var(--ink-muted)]">
          {sourceFile
            ? sourceFile.name
            : (() => {
                // `url` is the seed only; the live URL arrives via
                // BrowserPanel's `browser:url-changed` event.
                try {
                  return new URL(currentUrl || url).hostname || t('browserPanel.newTab');
                } catch {
                  return t('browserPanel.newTab');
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
        <Tip label={t('browserPanel.close')} position="bottom">
          <button
            type="button"
            onClick={(event) => {
              event.stopPropagation();
              onClose();
            }}
            aria-label={t('browserPanel.close')}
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
