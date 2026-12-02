import { AlertCircle, CheckCircle, Loader2, X } from 'lucide-react';
import React, { memo, useCallback, useMemo, useState, useEffect, useLayoutEffect, useRef } from 'react';
import { Virtuoso } from 'react-virtuoso';
import type { VirtuosoHandle } from 'react-virtuoso';
import type { TFunction } from 'i18next';
import { useTranslation } from 'react-i18next';

import Message from '@/components/Message';
import { PermissionPrompt, type PermissionRequest } from '@/components/PermissionPrompt';
import { AskUserQuestionPrompt, type AskUserQuestionRequest } from '@/components/AskUserQuestionPrompt';
import { ExitPlanModePrompt } from '@/components/ExitPlanModePrompt';
import type { ExitPlanModeRequest } from '../../shared/types/planMode';
import type { Message as MessageType } from '@/types/chat';
import type { SessionState, SystemNotice } from '@/context/TabContext';
import { ChatRowLayoutProvider, type RowLayoutChangeReason } from '@/context/ChatRowLayoutContext';
import type { RowLayoutContract } from '@/utils/chatRowLayout';
import { useChatScrollDebugProbe } from '@/hooks/useChatScrollDebugProbe';
import { resolveChatBottomSpacerPx } from '@/utils/chatBottomSpacer';

function formatElapsedTime(totalSeconds: number, t: TFunction<'chat'>): string {
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  if (hours > 0) return t('shell.messageList.elapsed.hms', { hours, minutes, seconds });
  if (minutes > 0) return t('shell.messageList.elapsed.ms', { minutes, seconds });
  return t('shell.messageList.elapsed.seconds', { seconds });
}

interface MessageListProps {
  messages: readonly MessageType[];
  streamingMessage: MessageType | null;
  isLoading: boolean;
  isSessionLoading?: boolean;
  sessionId?: string | null;
  /**
   * Whether this Tab is currently visible. When `false`, the host wraps this
   * subtree in `content-visibility: hidden`, which lets WebKit defer/skip
   * descendant layout. Virtuoso's ResizeObserver can then fire with zero or
   * stale geometry and erroneously emit `atBottomStateChange(false)` —
   * corrupting the follow-state machine. We use this flag to (a) ignore
   * those bogus measurements and (b) re-pin scroll to bottom on re-activation
   * if we were following before the tab went hidden.
   */
  isActive?: boolean;
  // Pagination: Virtuoso maintains the visible scroll position across
  // prepended items by the absolute index of data[0]. Default 0 = no pagination.
  firstItemIndex?: number;
  heightEstimateSeed?: number[];
  layoutByMessageId?: ReadonlyMap<string, RowLayoutContract>;
  /** Fires when Virtuoso reaches the top — time to load an older page. */
  onLoadOlder?: () => void;
  virtuosoRef: React.RefObject<VirtuosoHandle | null>;
  onScrollerRef?: (el: HTMLElement | Window | null) => void;
  followEnabledRef: React.MutableRefObject<boolean | 'force'>;
  /** Drives the session-switch scroll pin — goes through the hook so grace/degrade state stays consistent. */
  scrollToBottom: (behavior?: 'smooth' | 'auto') => void;
  handleAtBottomChange: (atBottom: boolean) => void;
  onRowLayoutChanged?: (messageId: string, reason: RowLayoutChangeReason) => void;
  pendingPermission?: PermissionRequest | null;
  onPermissionDecision?: (requestId: string, decision: 'deny' | 'allow_once' | 'always_allow') => void | Promise<void>;
  pendingAskUserQuestion?: AskUserQuestionRequest | null;
  onAskUserQuestionSubmit?: (requestId: string, answers: Record<string, string>) => void;
  onAskUserQuestionCancel?: (requestId: string) => void;
  pendingExitPlanMode?: ExitPlanModeRequest | null;
  onExitPlanModeApprove?: () => void;
  onExitPlanModeReject?: (feedback?: string) => void;
  systemStatus?: string | null;
  systemNotice?: SystemNotice | null;
  onDismissSystemNotice?: () => void;
  isStreaming?: boolean;
  /**
   * (issue #174) Pulled in so the loading footer can swap the random
   * "苦思冥想中…" thinking line for an explicit "AI 启动中…" hint while the
   * SDK subprocess is alive but system_init hasn't arrived. Without this
   * the user can't tell whether the long wait is startup or actual work.
   */
  sessionState?: SessionState;
  onRewind?: (messageId: string) => void;
  onRetry?: (assistantMessageId: string) => void;
  onFork?: (assistantMessageId: string) => void;
  /** A generative-UI widget was clicked. `encoded` is already a validated
   *  `[Widget action] {...}` user message — the host just sends it. */
  onWidgetAction?: (encoded: string) => void;
  bottomSpacerPx?: number;
}

const STREAMING_MESSAGE_COUNT = 20;
const noopRowLayoutChanged = (_messageId: string, _reason: RowLayoutChangeReason) => {};
const STATUS_ROW_HEIGHT_PX = 30;

/** Resolve dynamic system status keys (e.g., api_retry:2:5 → human-readable) */
function resolveSystemStatus(status: string, t: TFunction<'chat'>): string {
  if (status === 'compacting' || status === 'rewinding') {
    return t(`shell.messageList.systemStatus.${status}`);
  }
  // API retry: "api_retry:{attempt}:{maxAttempts}"
  if (status.startsWith('api_retry:')) {
    const parts = status.split(':');
    const attempt = parts[1] || '1';
    const max = parts[2] || '?';
    return t('shell.messageList.systemStatus.apiRetry', { attempt, max });
  }
  return status;
}
function getRandomStreamingMessage(t: TFunction<'chat'>): string {
  const index = Math.floor(Math.random() * STREAMING_MESSAGE_COUNT);
  return t(`shell.messageList.streaming.${index}`);
}

const StatusTimer = memo(function StatusTimer({ message }: { message: string }) {
  const { t } = useTranslation('chat');
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const startTimeRef = useRef(0);
  useEffect(() => {
    startTimeRef.current = Date.now();
    const id = setInterval(() => setElapsedSeconds(Math.floor((Date.now() - startTimeRef.current) / 1000)), 1000);
    return () => clearInterval(id);
  }, []);
  const elapsedText = elapsedSeconds > 0 ? formatElapsedTime(elapsedSeconds, t) : null;
  const displayText = elapsedText ? `${message} (${elapsedText})` : message;
  return (
    <div
      data-chat-status-row=""
      className="flex items-center gap-2 overflow-hidden px-3 py-1.5 text-xs text-[var(--ink-muted)]"
      style={{ height: STATUS_ROW_HEIGHT_PX }}
      title={displayText}
    >
      <Loader2 className="h-3 w-3 shrink-0 animate-spin" />
      <span className="min-w-0 truncate">{displayText}</span>
    </div>
  );
});

const SystemNoticeRow = memo(function SystemNoticeRow({
  notice,
  onDismiss,
}: {
  notice: SystemNotice;
  onDismiss?: () => void;
}) {
  const { t } = useTranslation('chat');
  const isError = notice.level === 'error';
  const Icon = isError ? AlertCircle : CheckCircle;
  return (
    <div className="flex items-center gap-2 px-3 py-1.5 text-xs text-[var(--ink-muted)]">
      <Icon className={`h-3 w-3 flex-shrink-0 ${isError ? 'text-[var(--error)]' : 'text-[var(--success)]'}`} />
      <span className="flex-1">{notice.message}</span>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          className="rounded p-0.5 text-[var(--ink-subtle)] transition-colors hover:bg-[var(--hover-bg)] hover:text-[var(--ink-muted)]"
          title={t('shell.common.close')}
        >
          <X className="h-3 w-3" />
        </button>
      )}
    </div>
  );
});

/**
 * Id of the assistant message whose widgets may send actions. Only the newest
 * one is live: a click on any older widget would inject a gesture into a turn
 * whose context has already moved past it. Scanning backwards terminates at the
 * first assistant row, so this is O(1) in practice.
 */
function computeNewestAssistantId(messages: readonly MessageType[]): string | null {
  for (let i = messages.length - 1; i >= 0; i--) {
    if (messages[i].role === 'assistant') return messages[i].id;
  }
  return null;
}

function hasExitPlanModeTool(message: MessageType): boolean {
  if (message.role !== 'assistant' || typeof message.content === 'string') return false;
  return message.content.some(
    block => (block.type === 'tool_use' || block.type === 'server_tool_use') && block.tool?.name === 'ExitPlanMode'
  );
}

// ── Virtuoso Footer — memo'd component that reads dynamic values from refs ──
// Must NOT be recreated on every render (inline arrow in `components` causes Virtuoso
// to remount the footer, resetting StatusTimer and forcing extra remeasurement).
const VirtuosoFooter = memo(function VirtuosoFooter({
  pendingPermission, onPermissionDecision,
  pendingAskUserQuestion, onAskUserQuestionSubmit, onAskUserQuestionCancel,
  showStatus, statusMessage,
  systemNotice, onDismissSystemNotice,
  bottomSpacerPx,
}: {
  pendingPermission?: PermissionRequest | null;
  onPermissionDecision?: (requestId: string, decision: 'deny' | 'allow_once' | 'always_allow') => void | Promise<void>;
  pendingAskUserQuestion?: AskUserQuestionRequest | null;
  onAskUserQuestionSubmit?: (requestId: string, answers: Record<string, string>) => void;
  onAskUserQuestionCancel?: (requestId: string) => void;
  showStatus: boolean;
  statusMessage: string;
  systemNotice?: SystemNotice | null;
  onDismissSystemNotice?: () => void;
  bottomSpacerPx?: number;
}) {
  const spacerHeight = resolveChatBottomSpacerPx(bottomSpacerPx);
  return (
    <div className="mx-auto max-w-3xl px-3">
      {pendingPermission && onPermissionDecision && (
        <div className="py-2">
          <PermissionPrompt
            key={pendingPermission.requestId}
            request={pendingPermission}
            onDecision={onPermissionDecision}
          />
        </div>
      )}
      {pendingAskUserQuestion && onAskUserQuestionSubmit && onAskUserQuestionCancel && (
        <div className="py-2">
          <AskUserQuestionPrompt request={pendingAskUserQuestion} onSubmit={onAskUserQuestionSubmit} onCancel={onAskUserQuestionCancel} />
        </div>
      )}
      {showStatus && <StatusTimer message={statusMessage} />}
      {!showStatus && systemNotice && (
        <SystemNoticeRow notice={systemNotice} onDismiss={onDismissSystemNotice} />
      )}
      {/* Footer spacer follows the measured floating input stack. The extra
          clearance in resolveChatBottomSpacerPx keeps both the status row and
          streaming tail comfortably above the composer without moving either
          out of Virtuoso's scroll geometry. */}
      <div data-chat-footer-spacer="" style={{ height: spacerHeight }} aria-hidden="true" />
    </div>
  );
});

// ── No custom Scroller/List components ──
// Tested: custom Scroller (py-3 padding) and List (mx-auto max-w-3xl) break Virtuoso's
// internal height tracking — scrollHeight diverges from totalListHeight by 12,000+ px,
// causing phantom repeated content. Styling is applied inside itemContent instead.

const MessageList = memo(function MessageList({
  messages,
  streamingMessage,
  isLoading,
  isSessionLoading,
  sessionId,
  isActive = true,
  firstItemIndex,
  heightEstimateSeed,
  layoutByMessageId,
  onLoadOlder,
  virtuosoRef,
  onScrollerRef,
  followEnabledRef,
  scrollToBottom,
  handleAtBottomChange,
  onRowLayoutChanged,
  pendingPermission,
  onPermissionDecision,
  pendingAskUserQuestion,
  onAskUserQuestionSubmit,
  onAskUserQuestionCancel,
  pendingExitPlanMode,
  onExitPlanModeApprove,
  onExitPlanModeReject,
  systemStatus,
  systemNotice,
  onDismissSystemNotice,
  isStreaming,
  sessionState,
  onRewind,
  onRetry,
  onFork,
  onWidgetAction,
  bottomSpacerPx,
}: MessageListProps) {
  const { t } = useTranslation('chat');
  const liveHeightEstimateSeed = heightEstimateSeed?.length === messages.length ? heightEstimateSeed : undefined;

  // Random "苦思冥想中…" line — pick once per streaming turn, not per message.
  // Re-randomize only at the loading boundary (isLoading flips) so the line
  // stays stable while characters stream in. Re-randomizing every message used
  // to flip `streamingStatusMessage`'s identity and cascade into a
  // FooterComponent rebuild → Virtuoso footer remount → StatusTimer reset
  // its `setInterval` mid-stream. Implemented via useState + useEffect (not
  // useMemo with intentional deps) so the dependency is honest: useEffect
  // runs when `[isLoading, t]` change, and useState holds the value stable
  // between those boundaries.
  const [streamingStatusMessage, setStreamingStatusMessage] = useState(() =>
    getRandomStreamingMessage(t)
  );
  useEffect(() => {
    setStreamingStatusMessage(getRandomStreamingMessage(t));
  }, [isLoading, t]);

  // ExitPlanMode
  const exitPlanModeAnchorId = useMemo(() => {
    if (!pendingExitPlanMode) return null;
    if (streamingMessage && hasExitPlanModeTool(streamingMessage)) return streamingMessage.id;
    for (let i = messages.length - 1; i >= 0; i--) {
      if (hasExitPlanModeTool(messages[i])) return messages[i].id;
    }
    return null;
  }, [pendingExitPlanMode, streamingMessage, messages]);
  const exitPlanModeSlot = useMemo(() => {
    if (!pendingExitPlanMode || !onExitPlanModeApprove || !onExitPlanModeReject) return undefined;
    return (
      <div className="py-2">
        <ExitPlanModePrompt key={pendingExitPlanMode.requestId} request={pendingExitPlanMode} onApprove={onExitPlanModeApprove} onReject={onExitPlanModeReject} />
      </div>
    );
  }, [pendingExitPlanMode, onExitPlanModeApprove, onExitPlanModeReject]);

  // `isLoading` flips only when the FIRST streaming event lands (thinking-start /
  // message-chunk / tool-use-start) — see TabProvider's `setIsLoading(true)` sites,
  // all inside SSE handlers. So between "user pressed send" and "upstream returned
  // its first byte" it stays false and this row vanished entirely, leaving the
  // whole turn silent while the bridge waited on a hung upstream (the 5-minute
  // "message sent, nothing ever happens" report). `isStreaming` carries the
  // broader turn-active signal (isLoading || sessionState running/starting) the
  // chat input already trusts, so the row appears from the moment the backend
  // accepts the turn. System status stays independent — compacting/api_retry must
  // surface even with no turn active.
  const showStatus = isLoading || isStreaming || !!systemStatus;
  // (issue #174) During 'starting' the SDK subprocess is alive but hasn't
  // sent system_init — the random "苦思冥想中…" line would falsely imply the
  // model is already thinking. Surface a startup-specific hint instead.
  // systemStatus (e.g. compacting / api_retry) still wins because it carries
  // a more specific signal that overrides both starting and the generic
  // thinking line.
  const statusMessage = systemStatus
    ? resolveSystemStatus(systemStatus, t)
    : sessionState === 'starting'
      ? t('shell.messageList.starting')
      : streamingStatusMessage;

  // Fade-in
  const wasSessionLoadingRef = useRef(false);
  const [fadeIn, setFadeIn] = useState(false);
  useEffect(() => {
    if (isSessionLoading) { wasSessionLoadingRef.current = true; setFadeIn(false); }
    else if (wasSessionLoadingRef.current) { wasSessionLoadingRef.current = false; setFadeIn(true); }
  }, [isSessionLoading]);

  // Scroll to bottom after session load / switch. Runs synchronously before
  // the next paint so there's no visible top→bottom jump when the new session's
  // data prop arrives — critical now that Virtuoso stays mounted across switches
  // (see the note below about removing `key={sessionId}`). Routes through the hook's
  // scrollToBottom('auto') so the force/grace/auto-degrade state machine stays in one
  // place — writing `followEnabledRef.current = 'force'` inline would leak force into
  // subsequent content changes without the safety timer.
  const lastScrolledSessionRef = useRef<string | null>(null);
  useLayoutEffect(() => {
    // Never drive Virtuoso while hidden (content-visibility:hidden → stale geometry,
    // same cache-poisoning class as the data freeze below). If the session changed
    // while inactive, defer the pin: leaving lastScrolledSessionRef unset means this
    // effect re-fires and pins once isActive flips true.
    if (!isActive) return;
    if (!sessionId || sessionId === lastScrolledSessionRef.current) return;
    if (messages.length === 0) return;
    lastScrolledSessionRef.current = sessionId;
    scrollToBottom('auto');
  }, [isActive, sessionId, messages.length, scrollToBottom]);

  // Tab inactive ↔ active follow-state preservation.
  //
  // While inactive, the host wraps us in `content-visibility: hidden`. WebKit
  // skips descendant layout, so Virtuoso's ResizeObserver and internal bottom-
  // detection math can fire with zero/stale geometry. The `guardedAtBottomChange`
  // below catches the common case (atBottom callback fired while !isActive), but
  // there are timing windows around the inactive↔active transition itself where a
  // queued callback can race with the React re-render and slip through with the
  // wrong closure. Once `followEnabledRef` flips to `false`, the previous "skip
  // recovery if not following" guard would silently drop us out of follow mode
  // permanently for this stream — exactly the user-reported bug.
  //
  // Pit-of-success fix: snapshot the live follow state at the precise moment the
  // tab goes inactive (when measurements are still trustworthy and the user's
  // intent is unambiguous), then on re-activation restore the snapshot and re-pin
  // to bottom if the snapshot says we were following. This makes recovery
  // independent of whatever happens to `followEnabledRef` during the hidden
  // window — even if a stale observer flips it, the snapshot is authoritative.
  // 'force' is normalized to `true` because force is a transient programmatic
  // state; restoring it would re-enter `force` with no scrollToBottom call to
  // back it up, defeating the auto-degrade timer.
  const inactiveSnapshotRef = useRef<boolean | 'force' | null>(null);
  // Session the snapshot belongs to. A session switch while hidden invalidates the
  // snapshot: the old session's follow intent must not carry into the new session.
  const inactiveSnapshotSessionRef = useRef<string | null | undefined>(null);
  useLayoutEffect(() => {
    if (!isActive) {
      if (inactiveSnapshotRef.current === null) {
        const cur = followEnabledRef.current;
        inactiveSnapshotRef.current = cur === 'force' ? true : cur;
        inactiveSnapshotSessionRef.current = sessionId;
      }
      return;
    }
    const snap = inactiveSnapshotRef.current;
    const snapSession = inactiveSnapshotSessionRef.current;
    if (snap === null) return; // initial mount or no inactive transition recorded
    inactiveSnapshotRef.current = null;
    // Session changed while hidden → the old snapshot is stale. Drop it and let the
    // session-switch pin effect own scroll + follow for the new session (it defaults
    // a fresh session to bottom, and scrollToBottom's 'force' degrades to follow=true).
    // Without this, restoring a stale `snap === false` here would leave the freshly
    // switched-to session pinned at bottom but with auto-follow silently disabled.
    if (snapSession !== sessionId) return;
    // Restore from snapshot regardless of branch — both directions need to overwrite
    // whatever the live ref currently says. If `snap === false` we restore `false`
    // explicitly: a stale atBottom(true) callback during the hidden window could
    // have flipped the live ref to `true`, which would silently re-engage follow
    // mode against the user's actual intent (they had scrolled up before leaving).
    followEnabledRef.current = snap;
    // User had scrolled up before switching away — respect that, leave scroll alone.
    if (snap === false) return;
    // User was at bottom before switching away. Re-pin to actual scroll bottom.
    // scrollToBottom() flips the ref to 'force' + arms grace/auto-degrade timer.
    if (messages.length > 0) {
      scrollToBottom('auto');
    }
  }, [isActive, messages.length, scrollToBottom, sessionId, followEnabledRef]);

  // Gate Virtuoso's atBottomStateChange while the tab is hidden.
  // content-visibility: hidden lets WebKit deliver ResizeObserver callbacks
  // with zero/stale dimensions, which would otherwise be interpreted as
  // "user scrolled away" and flip followEnabledRef.current to false — losing
  // bottom-pinning permanently for this stream.
  const guardedAtBottomChange = useCallback((atBottom: boolean) => {
    if (!isActive) return;
    handleAtBottomChange(atBottom);
  }, [isActive, handleAtBottomChange]);

  // ── Auto-scroll during streaming — keep the view pinned to the bottom as the
  // streaming item grows taller. `followOutput` only fires on item-COUNT change,
  // so the last item growing (text / thinking streaming in) needs an explicit nudge.
  //
  // This must stay inside Virtuoso's own scroll model — never write `el.scrollTop`
  // directly. The important detail is timing: `autoscrollToBottom()` is designed
  // for late size changes such as image loads; in react-virtuoso 4.18.3 it waits
  // for an atBottomState update and clears the observer after 100ms. Used for
  // per-token text streaming from a passive effect + rAF, it lets the browser
  // paint one frame where the growing row/footer push the status down, then snaps
  // back on Virtuoso's delayed correction. A layout-effect `scrollToIndex` lands
  // the LAST/end alignment before paint while still going through Virtuoso.
  //
  // Gated on `isLoading` (actual streaming), not merely `!!streamingMessage`: a
  // stale streaming message from the loadSession-REST / live-SSE mid-turn race
  // must NOT keep auto-scroll alive once the turn has completed.
  useLayoutEffect(() => {
    if (!streamingMessage || !isLoading || !followEnabledRef.current) return;
    // Skip while hidden — scrolling against a content-visibility:hidden scroller
    // can compute against stale geometry. The re-pin layout effect above restores
    // position on re-activation.
    if (!isActive) return;
    virtuosoRef.current?.scrollToIndex({ index: 'LAST', align: 'end', behavior: 'auto' });
  }, [streamingMessage, isLoading, isActive, followEnabledRef, virtuosoRef]);

  // ── Terminal pin — pin to bottom once when a turn ends ──
  // At turn end the data-layer reveal drains the remaining text and the message moves to
  // history in a single React batch; the streaming-driven autoscroll effect above gates on
  // `isLoading`, so it won't fire for that final height growth. Without this, the last
  // revealed line(s) can land just below the fold. If we were still following (true/'force'),
  // re-pin once. Routes through scrollToBottom so the hook's grace/degrade state stays consistent.
  const prevIsLoadingRef = useRef(isLoading);
  useLayoutEffect(() => {
    const was = prevIsLoadingRef.current;
    prevIsLoadingRef.current = isLoading;
    if (was && !isLoading && isActive && followEnabledRef.current) {
      scrollToBottom('auto');
    }
  }, [isLoading, isActive, followEnabledRef, scrollToBottom]);

  // ── Interactive prompt cards are footer content — force them into view ──
  // AskUserQuestion / permission / ExitPlanMode cards render in the Virtuoso
  // FOOTER (plain scroll content below the last message), not a modal. When one
  // appears the SDK turn is PAUSED awaiting the human, so the streaming
  // autoscroll above never fires; with the view anywhere but the true bottom
  // the card sits below the fold and the user never sees the question — they
  // end up pressing Stop, which aborts the ask server-side ("Aborted by SDK
  // signal" + the `ask-user-question:expired` clear). Pin the footer into view
  // on a NEW prompt id, and again when the tab re-activates with one pending.
  // The card's height is measured by Virtuoso's ResizeObserver only AFTER the
  // commit, so the first pre-paint scroll can land short; re-pin once the
  // measurement settles (same belt-and-suspenders as scrollToBottomInstant).
  const promptRequestIdRef = useRef<string | null>(null);
  const pendingPromptId = pendingPermission?.requestId
    ?? pendingAskUserQuestion?.requestId
    ?? pendingExitPlanMode?.requestId
    ?? null;
  useLayoutEffect(() => {
    if (!isActive) return;
    if (!pendingPromptId || pendingPromptId === promptRequestIdRef.current) return;
    promptRequestIdRef.current = pendingPromptId;
    const scroll = () => scrollToBottom('auto');
    scroll();
    const raf = requestAnimationFrame(scroll);
    const t = setTimeout(scroll, 200);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [isActive, pendingPromptId, scrollToBottom]);

  // ── Refs for stable callbacks — avoid recreating itemContent/Footer on every render ──
  // The render-phase writes below are flagged by `react-hooks/refs`, but they are
  // deliberate: `renderItem` / `Footer` are memoized once ([] deps) and read these
  // mirrors inside their closures — they must observe THIS commit's values
  // synchronously (same convention as useChatSearch.ts mirrors). Reassigning a pure
  // prop value is idempotent under StrictMode double-invoke. Never move these
  // writes into an effect: the callback would read the previous render's value for
  // one commit (the streaming-churn bugs these mirrors fixed would return).
  const streamingMessageRef = useRef(streamingMessage);
  // eslint-disable-next-line react-hooks/refs
  streamingMessageRef.current = streamingMessage;
  const isLoadingRef = useRef(isLoading);
  // eslint-disable-next-line react-hooks/refs
  isLoadingRef.current = isLoading;
  const exitPlanModeAnchorIdRef = useRef(exitPlanModeAnchorId);
  // eslint-disable-next-line react-hooks/refs
  exitPlanModeAnchorIdRef.current = exitPlanModeAnchorId;
  const exitPlanModeSlotRef = useRef(exitPlanModeSlot);
  // eslint-disable-next-line react-hooks/refs
  exitPlanModeSlotRef.current = exitPlanModeSlot;
  const onRewindRef = useRef(onRewind);
  // eslint-disable-next-line react-hooks/refs
  onRewindRef.current = onRewind;
  const onRetryRef = useRef(onRetry);
  // eslint-disable-next-line react-hooks/refs
  onRetryRef.current = onRetry;
  const onForkRef = useRef(onFork);
  // eslint-disable-next-line react-hooks/refs
  onForkRef.current = onFork;
  const onWidgetActionRef = useRef(onWidgetAction);
  // eslint-disable-next-line react-hooks/refs
  onWidgetActionRef.current = onWidgetAction;
  // Widgets are live only on the newest assistant row: a click on an older one
  // would inject a gesture into a turn whose context already moved past it.
  // Declared before `renderItem` so the memoized row builder reads it.
  const newestAssistantIdRef = useRef<string | null>(null);
  // eslint-disable-next-line react-hooks/refs
  newestAssistantIdRef.current = streamingMessage?.role === 'assistant'
    ? streamingMessage.id
    : computeNewestAssistantId(messages);
  const layoutByMessageIdRef = useRef(layoutByMessageId);
  // eslint-disable-next-line react-hooks/refs
  layoutByMessageIdRef.current = layoutByMessageId;
  const onRowLayoutChangedRef = useRef(onRowLayoutChanged ?? noopRowLayoutChanged);
  // eslint-disable-next-line react-hooks/refs
  onRowLayoutChangedRef.current = onRowLayoutChanged ?? noopRowLayoutChanged;
  // followOutput / startReached capture `isActive` DIRECTLY (not via a ref). Under
  // React 19's child-before-parent layout-effect ordering, a ref updated in our parent
  // layout effect could still read a stale value when Virtuoso's child effects fire
  // these callbacks first on the active→hidden commit. Capturing the prop means the
  // callback Virtuoso holds always matches the committed render. These recreate only on
  // a tab active⇄inactive flip (rare — no per-stream churn) and are not itemContent, so
  // a new identity never remounts rows.
  const handleFollowOutput = useMemo(
    () => (isAtBottom: boolean) => {
      // Hidden tab (content-visibility:hidden): never drive follow-scroll against
      // skipped/stale geometry (same cache-poisoning class as the data freeze below).
      if (!isActive) return false;
      const mode = followEnabledRef.current;
      if (!mode) return false;
      if (mode === 'force') return 'smooth' as const;
      return isAtBottom ? 'smooth' as const : false;
    },
    [followEnabledRef, isActive]
  );

  // Pagination guard: don't load an older page off stale range math while hidden —
  // Virtuoso can fire startReached from corrupted offsets when our subtree's layout
  // was skipped (content-visibility:hidden), and a prepend in that state compounds the desync.
  const guardedLoadOlder = useCallback(() => {
    if (!isActive) return;
    onLoadOlder?.();
  }, [onLoadOlder, isActive]);

  const [debugScroller, setDebugScroller] = useState<HTMLElement | null>(null);
  const handleScrollerRef = useCallback((el: HTMLElement | Window | null) => {
    const next = el instanceof HTMLElement ? el : null;
    setDebugScroller(prev => (prev === next ? prev : next));
    onScrollerRef?.(el);
  }, [onScrollerRef]);

  // ── Stable itemContent — reads ALL dynamic values from refs, never recreated ──
  // eslint-disable-next-line react/display-name
  const renderItem = useMemo(() => (_index: number, message: MessageType) => {
    const sm = streamingMessageRef.current;
    const isStreamingMsg = !!sm && message === sm;
    // `flow-root` (not `overflow-hidden`) establishes a BFC so child Markdown
    // margins don't leak past the wrapper — that's what e6de7173 originally
    // wanted. `overflow-hidden` did the same job but added a hard clip side
    // effect: when Virtuoso's height estimate (`defaultItemHeight=480`) was
    // far from actual short-item height (~80px), the post-mount measurement
    // correction shifted scroll anchors enough that short user bubbles got
    // visually clipped instead of merely positioned slightly off — they
    // disappeared while neighbouring items merged. flow-root keeps the
    // measurement fix without the clipping.
    return (
      <div
        className="mx-auto max-w-3xl px-3 py-1 flow-root"
        data-chat-search-scope=""
        data-message-id={message.id}
      >
        <ChatRowLayoutProvider
          messageId={message.id}
          onRowLayoutChanged={onRowLayoutChangedRef.current}
        >
          <Message
            message={message}
            isLoading={isStreamingMsg && isLoadingRef.current}
            onRewind={onRewindRef.current}
            onRetry={onRetryRef.current}
            onFork={onForkRef.current}
            exitPlanModeSlot={message.id === exitPlanModeAnchorIdRef.current ? exitPlanModeSlotRef.current : undefined}
            initialUserCollapsed={layoutByMessageIdRef.current?.get(message.id)?.likelyUserCollapsed === true}
            widgetsInteractive={message.id === newestAssistantIdRef.current}
            onWidgetAction={onWidgetActionRef.current}
          />
        </ChatRowLayoutProvider>
      </div>
    );
  }, []);

  // ── Stable computeItemKey ──
  const computeItemKey = useMemo(() => (_i: number, m: MessageType) => m.id, []);

  // ── Stable Footer wrapper — same ref-mirroring pattern as renderItem ──
  // Footer identity must stay stable for the lifetime of the MessageList mount;
  // Virtuoso remounts the footer whenever its component identity flips, which
  // resets the StatusTimer interval and triggers a remeasure. We mirror all
  // dynamic values into refs and read them inside the wrapper so the wrapper's
  // identity is fixed (useMemo([])) regardless of how often statusMessage,
  // pendingPermission, etc. change.
  // Footer values ride Virtuoso's `context` prop, NOT ref mirrors. The Footer's
  // identity stays stable (useMemo []) so Virtuoso never remounts it (a remount
  // resets StatusTimer and re-measures), but `context` is a real prop: when a
  // permission / ask-question card arrives the SDK turn is PAUSED, so `data` is
  // referentially stable and Virtuoso otherwise skips re-rendering — the old ref
  // mirror was updated but never read, so the card never mounted and the turn
  // hung until Stop ("aborted by SDK signal"). A context object whose identity
  // changes with these values forces the Footer to re-render exactly when its
  // inputs change.
  const footerContext = useMemo(() => ({
    pendingPermission,
    onPermissionDecision,
    pendingAskUserQuestion,
    onAskUserQuestionSubmit,
    onAskUserQuestionCancel,
    showStatus,
    statusMessage,
    systemNotice,
    onDismissSystemNotice,
    bottomSpacerPx,
  }), [pendingPermission, onPermissionDecision, pendingAskUserQuestion, onAskUserQuestionSubmit, onAskUserQuestionCancel, showStatus, statusMessage, systemNotice, onDismissSystemNotice, bottomSpacerPx]);

  const FooterComponent = useMemo(() => {
    return function Footer({ context }: { context: typeof footerContext }) {
      return (
        <VirtuosoFooter
          pendingPermission={context.pendingPermission}
          onPermissionDecision={context.onPermissionDecision}
          pendingAskUserQuestion={context.pendingAskUserQuestion}
          onAskUserQuestionSubmit={context.onAskUserQuestionSubmit}
          onAskUserQuestionCancel={context.onAskUserQuestionCancel}
          showStatus={context.showStatus}
          statusMessage={context.statusMessage}
          systemNotice={context.systemNotice}
          onDismissSystemNotice={context.onDismissSystemNotice}
          bottomSpacerPx={context.bottomSpacerPx}
        />
      );
    };
  }, []);

  // ── Stable components object ──
  const components = useMemo(() => ({ Footer: FooterComponent }), [FooterComponent]);

  // ── Append streamingMessage to Virtuoso data if it's not already in `messages`.
  // Chat.tsx calls useChatScrollModel with `includeStreamingInData: false` to keep
  // history's `data` reference stable across reveal ticks (~30fps). But MessageList's
  // `renderItem` matches streaming by `message === streamingMessageRef.current`, so
  // without this append the streaming row never reaches `renderItem` and the user
  // sees no streaming state at all (PRD regression in f5651fe). We only append when
  // streamingMessage isn't already part of messages (e.g. freshly-materialised rows
  // before the next history merge) to avoid double-rendering.
  const dataWithStreaming = useMemo(() => {
    if (!streamingMessage) return messages;
    if (messages.includes(streamingMessage)) return messages;
    return [...messages, streamingMessage];
  }, [messages, streamingMessage]);

  // Read by `renderItem` (memoized once) — a ref keeps row identity stable.
  // (Mirror declared above, next to the other refs.)

  // ── Freeze the data fed to Virtuoso while the tab is inactive ──────────────
  // When isActive=false the host (App.tsx) wraps this subtree in
  // `content-visibility: hidden`, so WebKit skips its layout. Any data/height change
  // Virtuoso processes in that state is measured against skipped / zero / stale
  // geometry, which poisons its internal offset+range cache → PHANTOM REPEATED ROWS,
  // then a BLANK viewport once the user scrolls back — recoverable only by remount
  // (close+reopen rebuilds the cache).
  //
  // The trigger is streaming-while-hidden: TabProvider's per-character reveal rAF
  // loop (and the tool-delta rAF flushes) keep growing the last row's height even
  // while we're hidden. Rather than chase every producer that can mutate the live
  // array, we pin the `data` / `firstItemIndex` handed to Virtuoso to the last
  // snapshot taken while active. With a referentially-stable data prop, Virtuoso
  // does no measurement work while hidden no matter how much the live array churns.
  // On re-activation we swap back to the live array (Virtuoso reconciles by
  // computeItemKey=m.id and re-measures the grown last row with real geometry); the
  // inactive→active re-pin effect above restores scroll position.
  //
  // The snapshot advances in a post-commit layout effect, NOT during render: a
  // render-phase write could persist a speculative (interrupted/discarded) active
  // snapshot under React 19 concurrency, which a later hidden render could then hand
  // to Virtuoso — exactly the post-hide measurement we're preventing. A committed
  // layout effect guarantees the snapshot is always a real, measured-while-visible state.
  const frozenDataRef = useRef<readonly MessageType[]>(dataWithStreaming);
  const frozenFirstItemIndexRef = useRef<number | undefined>(firstItemIndex);
  const frozenHeightEstimateSeedRef = useRef<number[] | undefined>(liveHeightEstimateSeed);
  useLayoutEffect(() => {
    if (isActive) {
      frozenDataRef.current = dataWithStreaming;
      frozenFirstItemIndexRef.current = firstItemIndex;
      frozenHeightEstimateSeedRef.current = liveHeightEstimateSeed;
    }
  }, [isActive, dataWithStreaming, firstItemIndex, liveHeightEstimateSeed]);
  // The snapshot READS below are flagged by `react-hooks/refs`; they are the
  // deliberate freeze semantics documented above: while hidden, Virtuoso must see
  // the last committed active snapshot. Render-phase WRITES were rejected (they'd
  // race React 19 concurrency), but reads of a layout-effect-committed snapshot are
  // safe — the snapshot is real by the time any render that uses it commits. Same
  // sanctioned read pattern as SeekBar.tsx.
  // eslint-disable-next-line react-hooks/refs
  const virtuosoData = isActive ? dataWithStreaming : frozenDataRef.current;
  // eslint-disable-next-line react-hooks/refs
  const virtuosoFirstItemIndex = isActive ? firstItemIndex : frozenFirstItemIndexRef.current;
  // eslint-disable-next-line react-hooks/refs
  const virtuosoHeightEstimateSeed = isActive ? liveHeightEstimateSeed : frozenHeightEstimateSeedRef.current;
  // eslint-disable-next-line react-hooks/refs
  const debugProbe = useChatScrollDebugProbe({
    sessionId,
    scroller: debugScroller,
    data: virtuosoData,
    heightEstimateSeed: virtuosoHeightEstimateSeed,
  });

  return (
    <div
      className="relative flex-1"
      data-streaming={isStreaming || undefined}
      style={fadeIn ? { animation: 'message-list-fade-in 600ms ease-out both' } : undefined}
      onAnimationEnd={() => setFadeIn(false)}
    >
      {isSessionLoading && messages.length === 0 && (
        <div className="absolute inset-0 z-10 flex items-center justify-center" style={{ paddingBottom: 140 }}>
          <div className="flex items-center gap-2 text-sm text-[var(--ink-muted)]">
            <Loader2 className="h-4 w-4 animate-spin" />
            <span>{t('shell.messageList.loadingHistory')}</span>
          </div>
        </div>
      )}
      {/*
        Virtuoso stays mounted across session switches. Previously `key={sessionId}`
        forced a full remount, which dropped every cached item height, rebuilt
        every ResizeObserver, and kicked off a measure→reflow→remeasure storm on
        large sessions — the single biggest contributor to "click a notification,
        come back, UI frozen for 3-5s". Now session changes are a pure data swap:
        `computeItemKey={m.id}` ensures Virtuoso reconciles items by identity,
        and the useLayoutEffect above lands the scroll on the last item in a
        single pre-paint call. Heights are recomputed lazily as items come into
        view, not up front.

        defaultItemHeight=480 is an empirical average across tool-use / text /
        thinking blocks; too low (200) causes Virtuoso to over-render initially,
        too high leaves holes at the bottom. 480 stays close to long-content
        reality but does produce sizeable post-mount corrections on short user
        bubbles (~80-150px). The previous wrapper used `overflow-hidden`, which
        amplified those corrections into hard clips: short bubbles vanished
        while neighbours merged. The wrapper is now `flow-root` (above), so any
        residual correction shows up as a small scroll bounce rather than a
        disappearing message.

        The extra top viewport and item-count overscan bias reverse scrolling
        toward pre-measuring tall Markdown/code rows before they enter view.
        `skipAnimationFrameInResizeObserver` reduces the one-frame measurement
        delay that can otherwise show up as flicker in WebKit; `overflowAnchor`
        leaves scroll anchoring to Virtuoso instead of the browser.
      */}
      <Virtuoso
        ref={virtuosoRef}
        scrollerRef={handleScrollerRef}
        data={virtuosoData}
        computeItemKey={computeItemKey}
        firstItemIndex={virtuosoFirstItemIndex}
        heightEstimates={virtuosoHeightEstimateSeed}
        startReached={onLoadOlder ? guardedLoadOlder : undefined}
        followOutput={handleFollowOutput}
        atBottomStateChange={guardedAtBottomChange}
        rangeChanged={debugProbe?.handleRangeChanged}
        itemsRendered={debugProbe?.handleItemsRendered}
        atBottomThreshold={50}
        defaultItemHeight={480}
        increaseViewportBy={{ top: 1600, bottom: 800 }}
        minOverscanItemCount={{ top: 3, bottom: 1 }}
        skipAnimationFrameInResizeObserver
        className="h-full"
        style={{ overscrollBehavior: 'none', scrollbarGutter: 'stable', overflowAnchor: 'none' }}
        components={components}
        itemContent={renderItem}
        context={footerContext}
      />
    </div>
  );
});

export default MessageList;
