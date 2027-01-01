// Query Navigator — floating right-side panel for quick session query navigation
// Unified row design: dashes are always visible in the same position.
// On hover, text labels slide in from the right — dashes stay anchored.

import { memo, useState, useEffect, useRef, useCallback, useMemo } from 'react';
import type { Message } from '../../types/chat';
import { parseLeadingSystemReminder } from '../../../shared/systemReminder';
import { describeWidgetAction, parseWidgetAction } from '../../../shared/widget-action';

/** Minimum user queries to show the navigator */
const MIN_QUERIES = 3;

interface QueryItem {
  id: string;
  text: string;
}

interface QueryRowProps {
  item: QueryItem;
  isActive: boolean;
  isExpanded: boolean;
  onSelect: (queryId: string) => void;
  buttonRef?: React.RefObject<HTMLButtonElement | null>;
}

/** One rail entry. Memoized so activeIndex moving during scroll only re-renders
 *  the two rows whose highlight actually changed, not every query. */
const QueryRow = memo(function QueryRow({
  item,
  isActive,
  isExpanded,
  onSelect,
  buttonRef,
}: QueryRowProps) {
  return (
    <button
      ref={buttonRef}
      type="button"
      tabIndex={isExpanded ? 0 : -1}
      onClick={() => isExpanded && onSelect(item.id)}
      className={`flex w-full items-center gap-1.5 py-[5px] text-left transition-colors ${
        isExpanded
          ? `px-3 cursor-pointer rounded-lg ${isActive ? 'bg-[var(--hover-bg)]' : 'hover:bg-[var(--hover-bg)]'}`
          : 'px-0 cursor-default justify-end'
      }`}
    >
      {/* Query text — only visible when expanded */}
      <span
        className={`flex-1 truncate text-sm leading-6 transition-opacity duration-200 ${
          isExpanded ? 'opacity-100' : 'opacity-0 w-0 overflow-hidden'
        } ${isActive ? 'text-[var(--accent)] font-medium' : 'text-[var(--ink-muted)]'}`}
      >
        {item.text}
      </span>

      {/* Dash — always visible, same position */}
      <span
        className={`flex-shrink-0 rounded-full transition-all duration-150 ${
          isActive
            ? 'w-[10px] h-[3px] bg-[var(--accent)]'
            : isExpanded
              ? 'w-[8px] h-[2px] bg-[var(--ink-faint)]'
              : 'w-[8px] h-[2px] bg-[var(--ink-faint)] opacity-40'
        } ${isExpanded ? 'mr-1' : 'mr-1.5'}`}
      />
    </button>
  );
});

interface QueryListProps {
  queries: QueryItem[];
  /** Content keys of `queries`. Streaming yields a fresh `queries` array on
   *  every chunk even when no user query changed; the comparator below skips
   *  the whole rail when this stays equal. */
  signature: string;
  activeIndex: number;
  isExpanded: boolean;
  onSelect: (queryId: string) => void;
  activeItemRef: React.RefObject<HTMLButtonElement | null>;
}

/** The full rail list. Memoized so streaming updates to assistant messages
 *  (which change `messages` but not the user query list) skip it entirely. */
const QueryList = memo(function QueryList({
  queries,
  activeIndex,
  isExpanded,
  onSelect,
  activeItemRef,
}: QueryListProps) {
  return (
    <>
      {queries.map((q, i) => {
        const isActive = i === activeIndex;
        return (
          <QueryRow
            key={q.id}
            item={q}
            isActive={isActive}
            isExpanded={isExpanded}
            onSelect={onSelect}
            buttonRef={isActive ? activeItemRef : undefined}
          />
        );
      })}
    </>
  );
}, (prev, next) => (
  prev.signature === next.signature &&
  prev.activeIndex === next.activeIndex &&
  prev.isExpanded === next.isExpanded &&
  prev.onSelect === next.onSelect &&
  prev.activeItemRef === next.activeItemRef
));

interface QueryNavigatorProps {
  messages: readonly Message[];
  scrollContainerRef: React.RefObject<HTMLDivElement | null>;
  pauseAutoScroll: (duration?: number) => void;
  /** Virtuoso-aware navigation: scrolls to message by ID even if virtualized (not in DOM) */
  onNavigateToQuery?: (messageId: string) => void;
}

/** Extract plain text preview from message content */
function getQueryText(msg: Message): string {
  if (typeof msg.content === 'string') return msg.content;
  if (Array.isArray(msg.content)) {
    const textBlock = msg.content.find(
      (b): b is { type: 'text'; text: string } => b.type === 'text',
    );
    return textBlock?.text ?? '';
  }
  return '';
}

/** Extract the real user query from a mixed system-reminder + user message.
 *  Widget actions are UI gestures, not queries — they show up under their
 *  readable form so the navigator doesn't display raw protocol JSON. */
function getVisibleQueryText(text: string): string {
  const trimmed = text.trim();
  const widgetAction = parseWidgetAction(trimmed);
  if (widgetAction) return describeWidgetAction(widgetAction);
  const reminder = parseLeadingSystemReminder(trimmed);
  if (reminder.hasReminder) return reminder.visibleText;
  return text;
}

/** Match Message.tsx's non-bubble system render paths. */
function isNonUserQueryMessage(text: string): boolean {
  const trimmed = text.trim();
  return (
    trimmed.startsWith('<local-command-stdout>') ||
    getVisibleQueryText(trimmed).trim() === ''
  );
}

export default function QueryNavigator({
  messages,
  scrollContainerRef,
  pauseAutoScroll,
  onNavigateToQuery,
}: QueryNavigatorProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [activeIndexRaw, setActiveIndex] = useState(-1);
  const listRef = useRef<HTMLDivElement>(null);
  const activeItemRef = useRef<HTMLButtonElement>(null);

  // Extract real user queries (filter out system injections). Streaming keeps
  // producing new `messages` arrays while only assistant content changes, so
  // `queries` is a fresh array on every chunk even though the user query list
  // did not change. `queriesSignature` names the content: the observer effect
  // and the memoized rail compare on it instead of array identity, otherwise
  // each streamed token rebuilt both observers and re-rendered every row.
  const queries = useMemo<QueryItem[]>(() => {
    const next: QueryItem[] = [];
    for (const msg of messages) {
      if (msg.role !== 'user') continue;
      const text = getVisibleQueryText(getQueryText(msg));
      if (text.trim() === '' || isNonUserQueryMessage(text)) continue;
      next.push({ id: msg.id, text });
    }
    return next;
  }, [messages]);
  const queriesSignature = useMemo(
    () => queries.map((q) => `${q.id}\u0000${q.text}`).join('\u0001'),
    [queries],
  );

  // Clamp activeIndex to valid range (handles session switch, query list shrink)
  const activeIndex = activeIndexRaw >= 0 && activeIndexRaw < queries.length ? activeIndexRaw : -1;

  // Track active query via IntersectionObserver.
  // With virtualization, elements mount/unmount as the user scrolls. A MutationObserver
  // watches for child changes in the container and re-observes any new user message elements.
  const visibleIndicesRef = useRef(new Set<number>());

  useEffect(() => {
    visibleIndicesRef.current.clear();

    if (queries.length < MIN_QUERIES) return;
    const container = scrollContainerRef.current;
    if (!container) return;

    const idToQueryIndex = new Map<string, number>();
    queries.forEach((q, i) => idToQueryIndex.set(q.id, i));

    const observedElements = new WeakSet<Element>();
    const visibleSet = visibleIndicesRef.current;

    const intersectionObserver = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          const el = entry.target as HTMLElement;
          const messageId = el.getAttribute('data-message-id');
          if (!messageId) continue;
          const qIndex = idToQueryIndex.get(messageId);
          if (qIndex === undefined) continue;

          if (entry.isIntersecting) {
            visibleSet.add(qIndex);
          } else {
            visibleSet.delete(qIndex);
          }
        }

        if (visibleSet.size > 0) {
          setActiveIndex(Math.min(...visibleSet));
        }
      },
      {
        root: container,
        rootMargin: '0px 0px -60% 0px',
        threshold: 0,
      },
    );

    // Observe all currently-visible user elements
    const observeUserElements = () => {
      const userElements = container.querySelectorAll<HTMLElement>('[data-role="user"]');
      userElements.forEach((el) => {
        if (!observedElements.has(el)) {
          observedElements.add(el);
          intersectionObserver.observe(el);
        }
      });
    };

    observeUserElements();

    // Re-observe when virtuoso mounts/unmounts elements (DOM subtree changes).
    // Debounce: streaming causes 100+ mutations/sec (token appends, markdown renders).
    // Batch into a single querySelectorAll scan per 100ms window.
    let debounceTimer: ReturnType<typeof setTimeout> | undefined;
    const mutationObserver = new MutationObserver(() => {
      if (debounceTimer) return; // Already scheduled
      debounceTimer = setTimeout(() => {
        debounceTimer = undefined;
        observeUserElements();
      }, 100);
    });
    mutationObserver.observe(container, { childList: true, subtree: true });

    return () => {
      if (debounceTimer) clearTimeout(debounceTimer);
      intersectionObserver.disconnect();
      mutationObserver.disconnect();
    };
    // Keyed by content signature: `queries` is a new array each streamed chunk
    // with identical content, and re-running this effect on every chunk would
    // rebuild both observers and rescan the DOM. Equal signature means equal
    // queries content, so the captured `queries` is equivalent to the fresh one.
    // eslint-disable-next-line react-hooks/exhaustive-deps -- signature encodes the queries content
  }, [queriesSignature, scrollContainerRef]);

  // Auto-scroll the panel to keep active item visible
  useEffect(() => {
    if (isExpanded && activeItemRef.current) {
      activeItemRef.current.scrollIntoView({
        block: 'nearest',
        behavior: 'smooth',
      });
    }
  }, [isExpanded, activeIndex]);

  // Navigate to a query — prefer virtuoso-aware navigation (handles virtualized messages)
  const handleQueryClick = useCallback(
    (queryId: string) => {
      // Virtuoso path: scroll by index even if the message is not in the DOM
      if (onNavigateToQuery) {
        onNavigateToQuery(queryId);
        return;
      }

      // Fallback: direct DOM scroll (for non-virtualized contexts)
      const container = scrollContainerRef.current;
      if (!container) return;

      const target = container.querySelector<HTMLElement>(
        `[data-message-id="${CSS.escape(queryId)}"]`,
      );
      if (!target) return;

      pauseAutoScroll(2000);
      target.scrollIntoView({ behavior: 'smooth', block: 'start' });
    },
    [scrollContainerRef, pauseAutoScroll, onNavigateToQuery],
  );

  if (queries.length < MIN_QUERIES) return null;

  return (
    <div
      className="absolute right-4 top-0 bottom-0 z-30 hidden md:flex items-center pointer-events-none"
    >
      {/* Single unified container — dashes always anchored right, text slides in */}
      <div
        aria-hidden={!isExpanded}
        onMouseEnter={() => setIsExpanded(true)}
        onMouseLeave={() => setIsExpanded(false)}
        className={`pointer-events-auto relative max-h-[60vh] overflow-hidden transition-[width,background-color,border-color,box-shadow] duration-200 ${
          isExpanded
            ? 'w-72 rounded-xl border border-[var(--line)] shadow-lg'
            : 'w-5 border border-transparent'
        }`}
        style={isExpanded ? {
          background: 'var(--paper-elevated)',
          backdropFilter: 'blur(12px)',
          WebkitBackdropFilter: 'blur(12px)',
        } : undefined}
      >
        {/* Top fade mask */}
        <div
          className={`pointer-events-none absolute inset-x-0 top-0 z-10 h-5 transition-opacity duration-200 ${
            isExpanded ? 'opacity-100' : 'opacity-0'
          }`}
          style={{ background: 'linear-gradient(to bottom, var(--paper-elevated), var(--paper-elevated-a0))' }}
        />

        {/* Scrollable list — each row: [text (conditional)] + [dash (always)] */}
        <div
          ref={listRef}
          className="overflow-y-auto max-h-[60vh] py-3"
        >
          <QueryList
            queries={queries}
            signature={queriesSignature}
            activeIndex={activeIndex}
            isExpanded={isExpanded}
            onSelect={handleQueryClick}
            activeItemRef={activeItemRef}
          />
        </div>

        {/* Bottom fade mask */}
        <div
          className={`pointer-events-none absolute inset-x-0 bottom-0 z-10 h-5 transition-opacity duration-200 ${
            isExpanded ? 'opacity-100' : 'opacity-0'
          }`}
          style={{ background: 'linear-gradient(to top, var(--paper-elevated), var(--paper-elevated-a0))' }}
        />
      </div>
    </div>
  );
}
