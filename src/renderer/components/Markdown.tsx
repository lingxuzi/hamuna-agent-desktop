/**
 * Markdown - Enhanced Markdown renderer for AI chat
 *
 * Features:
 * - Syntax highlighted code blocks with copy button
 * - LaTeX math formulas (KaTeX)
 * - Mermaid diagrams
 * - GFM tables, task lists, strikethrough
 * - External links open in system browser
 *
 * perfMark note: Markdown.tsx streams one re-render per chunk during AI
 * responses, so render duration is the load-bearing metric for layout-thrash
 * assessment (and whether an incremental-patch approach is worth it). The
 * pair uses useLayoutEffect (commit runs sync before it) + a single rAF
 * before the done mark, so each pair is exactly one render's commit → paint.
 * Earlier useEffect+cleanup measured the gap to the NEXT render's start,
 * inflating streaming numbers by N (e.g. 97-char render logged 8.97s).
 * Streaming vs settled responses use the same key, so
 * `localStorage['hamuna:perf']='1'` lets you diff them in unified log.
 */

import './markdown/Markdown.css';

import { Children, isValidElement, lazy, memo, Suspense, useContext, useEffect, useLayoutEffect, useMemo, useRef, useState, type ComponentProps } from 'react';
import type { Components } from 'react-markdown';
import ReactMarkdown from 'react-markdown';
import { useTranslation } from 'react-i18next';

import { perfMark } from '@/utils/perfMark';

import CodeBlock from './markdown/CodeBlock';
import InlineCode from './markdown/InlineCode';
// Mermaid's core is ~0.9 MB and is only needed for ```mermaid fences — which
// almost no conversation contains. A static import here inlined the whole
// library into the Markdown chunk (measured: 1.66 MB), so every chat open paid
// to parse it. Lazy keeps it in its own chunk, fetched only when a diagram
// actually renders.
const MermaidDiagram = lazy(() => import('./markdown/MermaidDiagram'));
import { openExternal, isExternalUrl } from '@/utils/openExternal';
import { BrowserPanelContext } from '@/context/BrowserPanelContext';
import { useFileAction, useFileLinkAction } from '@/context/FileActionContext';
import { useWorkspaceFileService } from '@/hooks/useWorkspaceFileService';
import { homeDir, join } from '@tauri-apps/api/path';
import { preprocessMarkdownContent } from '@/utils/markdownPreprocess';
import { splitStreamingMarkdownBlocks } from '@/utils/streamingMarkdownBlocks';
import {
  MARKDOWN_REMARK_PLUGINS_DEFAULT,
  MARKDOWN_REMARK_PLUGINS_WITH_BREAKS,
  composeRehypePlugins,
  contentMayContainMath,
  contentMayContainRawHtml,
  convertFrontmatter,
  getLoadedKatexPlugin,
  getLoadedRehypeRawPlugin,
  loadKatexPlugin,
  loadRehypeRawPlugin,
} from '@/utils/markdownPipeline';

// ── Streaming leading-edge fade ──
// While streaming, wrap the LAST few characters of the last text node in a
// <span class="md-stream-tail"> so CSS can give them a left→right fade — newly-typed
// text emerges softly instead of hard-popping (replaces the old caret). A positional CSS
// mask can't target "the newest characters" (their on-screen position varies), but since
// the data-layer typewriter feeds revealed text into the message, we can find the tail in
// the parsed HAST. Runs AFTER sanitize (last in the rehype chain) so the injected span is
// never stripped. STREAM_TAIL_LEN code points fade; as reveal advances the window slides,
// so each char fades in over a few reveal steps. Tunable taste param.
const STREAM_TAIL_LEN = 10;
interface HastNodeLite { type: string; value?: string; tagName?: string; properties?: Record<string, unknown>; children?: HastNodeLite[]; }
type TailHit = { parent: HastNodeLite; index: number; value: string };
function rehypeStreamTail() {
  return (tree: HastNodeLite) => {
    // Find the LAST text node in document order. walk returns its hit (rather than mutating
    // an outer `let`, which TS can't narrow through a closure) — children are scanned in
    // order and the latest text/recursion result wins, so the document-order-last text node.
    const walk = (node: HastNodeLite): TailHit | null => {
      const kids = node.children;
      if (!kids) return null;
      let result: TailHit | null = null;
      for (let i = 0; i < kids.length; i++) {
        const child = kids[i];
        if (child.type === 'text' && child.value) {
          result = { parent: node, index: i, value: child.value };
        } else if (child.children) {
          const deeper = walk(child);
          if (deeper) result = deeper;
        }
      }
      return result;
    };
    const found = walk(tree);
    if (!found) return;
    const chars = Array.from(found.value); // code-point aware
    const n = Math.min(STREAM_TAIL_LEN, chars.length);
    if (n <= 0) return;
    const head = chars.slice(0, chars.length - n).join('');
    const tail = chars.slice(chars.length - n).join('');
    const span: HastNodeLite = {
      type: 'element', tagName: 'span',
      properties: { className: ['md-stream-tail'] },
      children: [{ type: 'text', value: tail }],
    };
    const replacement: HastNodeLite[] = head ? [{ type: 'text', value: head }, span] : [span];
    found.parent.children!.splice(found.index, 1, ...replacement);
  };
}

type RehypePlugins = NonNullable<ComponentProps<typeof ReactMarkdown>['rehypePlugins']>;
type RehypePlugin = RehypePlugins[number];
const STREAM_TAIL_PLUGIN = rehypeStreamTail as unknown as RehypePlugin;

// rehype-raw and KaTeX are loaded on demand (see markdownPipeline) because most
// messages need neither. When one resolves, this state flip re-renders the
// message once with the plugin in its ordered slot.
function useLazyRehypePlugin(
  needed: boolean,
  load: () => Promise<RehypePlugin>,
  getLoaded: () => RehypePlugin | null,
): RehypePlugin | null {
  const [plugin, setPlugin] = useState<RehypePlugin | null>(getLoaded);
  useEffect(() => {
    if (plugin || !needed) return;
    let alive = true;
    void load().then((loaded) => {
      // Wrap in an updater thunk: a plugin IS a function, so passing it
      // directly would make React call it as a state updater instead.
      if (alive) setPlugin(() => loaded);
    });
    return () => { alive = false; };
  }, [needed, plugin, load, getLoaded]);
  return plugin;
}

// Custom link component that opens links in embedded browser panel (if available)
// or falls back to system browser. Supports text selection for copying.
// Strips react-markdown's hast `node` prop so it doesn't get spread onto the DOM <a>.
const MarkdownLink = memo(function MarkdownLink({
  href,
  children,
  node: _node,
  ...props
}: React.ComponentProps<'a'> & { node?: unknown }) {
  const browserPanel = useContext(BrowserPanelContext);
  const fileLinkAction = useFileLinkAction();
  const fileAction = useFileAction();

  // Media links: a link pointing at an image/video file renders the media
  // inline (grid-wrapped by ParagraphComponent) instead of a hyperlink.
  // Absolute URLs render directly; LOCAL paths (absolute or workspace-
  // relative) load via Rust workspace_files blob (see MarkdownLocalMedia).
  const mediaKind = href ? mediaKindOf(href) : null;
  if (mediaKind && href) {
    const label = linkText(children);
    if (!isAbsoluteUrl(href)) {
      return (
        <MarkdownLocalMedia
          href={href}
          kind={mediaKind}
          label={label}
          workspacePath={fileAction?.workspacePath ?? null}
        />
      );
    }
    if (mediaKind === 'image') {
      return (
        <img
          src={href}
          alt={label || undefined}
          loading="lazy"
          className="max-w-full rounded-lg"
        />
      );
    }
    return (
      <video
        src={href}
        controls
        preload="metadata"
        className="max-w-full rounded-lg"
      >
        {label}
      </video>
    );
  }

  const handleClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();

    // Check if user is selecting text - don't open link if selecting
    const selection = window.getSelection();
    const hasSelection = selection && selection.toString().length > 0;

    if (!hasSelection && href) {
      // Cmd (macOS) / Ctrl (Win/Linux) + click bypasses the embedded browser
      // panel and opens directly in the system default browser.
      const forceExternal = e.metaKey || e.ctrlKey;
      if (!forceExternal && fileLinkAction?.openFileLink(href)) {
        return;
      }
      if (!forceExternal && browserPanel && isExternalUrl(href) && !href.toLowerCase().startsWith('mailto:')) {
        // Route to embedded browser panel (exclude mailto: — those go to system email client)
        browserPanel.openUrl(href);
      } else {
        // Fallback: system browser / default app
        openExternal(href);
      }
    }
  };

  const handleContextMenu = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!href) return;
    if (fileLinkAction?.openFileLinkMenu(e.clientX, e.clientY, href)) {
      e.preventDefault();
      e.stopPropagation();
    }
  };

  return (
    <a
      href={href}
      onClick={handleClick}
      onContextMenu={handleContextMenu}
      className="text-[var(--accent-warm)] underline decoration-[var(--accent-warm)]/40 underline-offset-2 transition-colors hover:text-[var(--accent-warm-hover)] hover:decoration-[var(--accent-warm)]/60"
      style={{ userSelect: 'text' }}
      {...props}
    >
      {children}
    </a>
  );
});

// Custom code component - handles both inline and block code
function createCodeComponent(deferHighlight: boolean): Components['code'] {
  const RenderCode: Components['code'] = ({ className, children, node: _node, ...props }) => {
  const match = /language-(\w+)/.exec(className || '');
  const language = match ? match[1] : '';

  // Extract text content from children, handling both string and React elements
  // Max depth prevents stack overflow on deeply nested structures (defensive)
  const extractText = (child: React.ReactNode, depth = 0): string => {
    if (depth > 50) return ''; // Defensive: prevent stack overflow
    if (typeof child === 'string') return child;
    if (typeof child === 'number') return String(child);
    if (Array.isArray(child)) return child.map(c => extractText(c, depth + 1)).join('');
    if (child && typeof child === 'object' && 'props' in child) {
      const element = child as { props?: { children?: React.ReactNode } };
      if (element.props?.children) {
        return extractText(element.props.children, depth + 1);
      }
    }
    return '';
  };

  const codeString = extractText(children).replace(/\n$/, '');

  // Check if this is a block code (has language or multiple lines)
  const isBlock = match || codeString.includes('\n');

  if (isBlock) {
    // Special handling for Mermaid diagrams
    if (language === 'mermaid') {
      // Suspense is required: MermaidDiagram is lazy-loaded. The fallback is
      // the raw source rather than a spinner, so a diagram still reads as code
      // while its chunk is in flight (and if the chunk fails to load, the
      // conversation is not lost).
      return (
        <Suspense
          fallback={
            <pre className="overflow-auto rounded-lg bg-[var(--paper-inset)] p-4">
              {codeString}
            </pre>
          }
        >
          <MermaidDiagram>{codeString}</MermaidDiagram>
        </Suspense>
      );
    }

    return (
      <CodeBlock language={language} className={className} deferHighlight={deferHighlight}>
        {codeString}
      </CodeBlock>
    );
  }

  // Inline code
  return <InlineCode {...props}>{children}</InlineCode>;
  };
  return RenderCode;
}

const CodeComponent = createCodeComponent(false);
// Streaming tail: defer Prism until the block settles (see CodeBlock deferHighlight).
const DeferredCodeComponent = createCodeComponent(true);

// Custom pre component - wrapper for code blocks
const PreComponent: Components['pre'] = ({ children }) => {
  // Just pass through - CodeBlock handles the styling
  return <>{children}</>;
};

// Custom table components for better styling.
// `markdown-wide-table` opts into the container query in Markdown.css: once the
// message column is wide enough, the scroll container stops being a scroll
// container and the table lays out at full width instead of being squeezed.
const TableComponent: Components['table'] = ({ children }) => (
  <div className="markdown-wide-table overflow-x-auto rounded-lg border border-[var(--line)]">
    <table className="m-0 min-w-full divide-y divide-[var(--line)]">
      {children}
    </table>
  </div>
);

const TableHeadComponent: Components['thead'] = ({ children }) => (
  <thead className="bg-[var(--paper-inset)]/40">{children}</thead>
);

const TableRowComponent: Components['tr'] = ({ children }) => (
  <tr className="border-b border-[var(--line-subtle)] last:border-0">
    {children}
  </tr>
);

// 表格 = text-sm(14px)：嵌在 16px 正文里的密集内容比正文低一档（13px 会造成
// 肉眼可见跳变，PRD 0.2.34 P0-1 定为 14）。v2.5 起 ui 档本身就是 14px，原 dense
// 专用档（text-md）与其 lint 白名单机制已随 Part 3 合并删除。
const TableCellComponent: Components['td'] = ({ children }) => (
  <td className="px-4 py-2.5 text-sm">{children}</td>
);

const TableHeaderComponent: Components['th'] = ({ children }) => (
  <th className="px-4 py-2.5 text-left text-xs font-semibold uppercase tracking-wide text-[var(--ink-muted)]">
    {children}
  </th>
);

// Custom blockquote for better styling
const BlockquoteComponent: Components['blockquote'] = ({ children }) => (
  <blockquote className="border-l-2 border-[var(--line-strong)] py-1 pl-4 pr-3 text-[var(--ink-muted)]">
    {children}
  </blockquote>
);

// Custom heading components - H1:22px H2:20px H3:18px H4-H6:16px
const H1Component: Components['h1'] = ({ children }) => (
  <h1 className="text-2xl leading-[1.3] font-bold text-[var(--ink)]">
    {children}
  </h1>
);

const H2Component: Components['h2'] = ({ children }) => (
  <h2 className="text-xl leading-[1.4] font-semibold text-[var(--ink)]">
    {children}
  </h2>
);

const H3Component: Components['h3'] = ({ children }) => (
  <h3 className="text-lg leading-[1.5] font-semibold text-[var(--ink)]">
    {children}
  </h3>
);

const H4Component: Components['h4'] = ({ children }) => (
  <h4 className="text-base leading-[1.5] font-semibold text-[var(--ink-secondary)]">
    {children}
  </h4>
);

const H5Component: Components['h5'] = ({ children }) => (
  <h5 className="text-base leading-[1.5] font-medium text-[var(--ink-secondary)]">
    {children}
  </h5>
);

const H6Component: Components['h6'] = ({ children }) => (
  <h6 className="text-base leading-[1.5] font-medium text-[var(--ink-muted)]">
    {children}
  </h6>
);

// Custom list components
const UlComponent: Components['ul'] = ({ children }) => (
  <ul className="block list-outside list-disc text-[var(--ink)] marker:text-[var(--ink-muted)]">
    {children}
  </ul>
);

const OlComponent: Components['ol'] = ({ children, start }) => (
  <ol start={start} className="block list-outside list-decimal text-[var(--ink)] marker:text-[var(--ink-muted)]">
    {children}
  </ol>
);

const LiComponent: Components['li'] = ({ children }) => (
  <li className="pl-1 [&>p]:my-0" style={{ display: 'list-item' }}>{children}</li>
);

// Paragraph component — 1.7 对齐 prose 档配对行高（--text-base--line-height）。
// 不用继承（~20 个 Markdown 调用点的容器行高不齐，继承会让无显式行高的容器
// 退到 UA normal），也不用 leading-relaxed（1.625 与 prose 档 1.7 分叉，
// PRD 0.2.34 Part 2 实测该分叉正是"宣称 1.7 从未上屏"的根源）。
/**
 * Paragraph with media-grid support: when EVERY child is an image/video
 * (markdown `![a](x) ![b](y)` on one line, or media links rendered inline by
 * MarkdownLink), wrap them in a responsive grid instead of a text paragraph.
 * Whitespace text nodes between inline media (remark keeps `![a](x) ![b](y)`
 * as img-text-img) are ignored; any real text falls back to a normal <p>.
 */
const ParagraphComponent: Components['p'] = ({ children }) => {
  const kids = Children.toArray(children);
  const isMedia = (child: React.ReactNode): boolean => {
    if (!isValidElement(child)) return false;
    const t = child.type;
    // Default/native images + raw-HTML media from rehype-raw.
    if (t === 'img' || t === 'video') return true;
    // Custom image resolvers (file-preview basePath mode; chat local-media mode).
    if (t === MarkdownImage || t === MarkdownImg || t === MarkdownLocalMedia) return true;
    // Media links are <MarkdownLink href=…> elements whose href is media —
    // MarkdownLink renders them as inline img/video, so treat as media here.
    if (t === MarkdownLink) {
      const href = (child.props as { href?: string }).href;
      return typeof href === 'string' && mediaKindOf(href) !== null;
    }
    return false;
  };
  const isIgnorable = (child: React.ReactNode): boolean =>
    typeof child === 'string' && child.trim() === '';
  // Grid only when there is at least one media AND every non-whitespace
  // child is media (whitespace between inline media is layout-only).
  const mediaCount = kids.filter(isMedia).length;
  const allMedia = mediaCount > 0 && kids.every((c) => isMedia(c) || isIgnorable(c));
  if (allMedia) {
    // 2+ media → grid; a single media keeps normal width.
    const className = mediaCount >= 2
      ? 'my-4 grid grid-cols-2 gap-2 sm:grid-cols-3'
      : 'my-4';
    return <div className={className}>{children}</div>;
  }
  return <p className="my-4 leading-[1.7]">{children}</p>;
};

// Horizontal rule
const HrComponent: Components['hr'] = () => (
  <hr className="my-6 border-[var(--line)]" />
);

/** Raw-HTML <video> (from rehype-raw) — styled like media-link videos. */
const VideoElement: Components['video'] = ({ node: _node, ...props }) => (
  <video {...props} controls className="max-w-full rounded-lg" />
);

/** Raw-HTML <audio> (from rehype-raw). */
const AudioElement: Components['audio'] = ({ node: _node, ...props }) => (
  <audio {...props} controls className="w-full" />
);

// Combine all custom components
const markdownComponents: Components = {
  a: MarkdownLink,
  code: CodeComponent,
  pre: PreComponent,
  table: TableComponent,
  thead: TableHeadComponent,
  tr: TableRowComponent,
  td: TableCellComponent,
  th: TableHeaderComponent,
  blockquote: BlockquoteComponent,
  p: ParagraphComponent,
  hr: HrComponent,
  video: VideoElement,
  audio: AudioElement,
  h1: H1Component,
  h2: H2Component,
  h3: H3Component,
  h4: H4Component,
  h5: H5Component,
  h6: H6Component,
  ul: UlComponent,
  ol: OlComponent,
  li: LiComponent,
};

interface MarkdownProps {
  children: string;
  /** Use compact styling for smaller spaces like thinking blocks */
  compact?: boolean;
  /** Preserve single newlines as line breaks (useful for user messages in chat) */
  preserveNewlines?: boolean;
  /** Skip preprocessing (for rendering complete documents like file preview) */
  raw?: boolean;
  /** Active streaming tail: softly fade the bottom edge + show a breathing caret
   *  on the last paragraph. Only the currently-growing assistant text block sets
   *  this (see Message.tsx); it is removed the instant the turn ends → crisp final. */
  streaming?: boolean;
  /** Document base directory path **relative to workspace root** — used to
   *  resolve `<img src="../foo.png">` against the doc's own location. */
  basePath?: string;
  /** **Absolute** workspace root path — fed to `useWorkspaceFileService` so
   *  the relative-image fetch goes through `cmd_workspace_download_file`.
   *  Required when `basePath` is set; the two are independent because
   *  `basePath` is the doc's directory inside the workspace, not the
   *  workspace itself. */
  workspacePath?: string | null;
}

/**
 * Resolve a relative path against a base directory.
 * Handles ./ and ../ prefixes, normalizes the result.
 */
function resolveRelativePath(baseDir: string, src: string): string {
  // Strip leading ./
  const cleaned = src.replace(/^\.\//, '');
  // Combine base dir and relative path
  const parts = (baseDir ? baseDir + '/' + cleaned : cleaned).split('/').filter(Boolean);
  // Resolve .. by walking the parts
  const stack: string[] = [];
  for (const part of parts) {
    if (part === '..') {
      stack.pop();
    } else if (part !== '.') {
      stack.push(part);
    }
  }
  return stack.join('/');
}

/** Whether a URL is absolute (http/https/data/blob) */
function isAbsoluteUrl(src: string): boolean {
  return /^(https?:|data:|blob:)/i.test(src);
}

/**
 * Whether a path is a LOCAL absolute path: POSIX `/…`, Windows drive
 * `C:\…`/`C:/…`, or home shorthand `~/…`. Used to distinguish local files
 * from absolute URLs (both carry media extensions but only the former need
 * Rust workspace_files blob loading).
 */
function isLocalAbsolutePath(p: string): boolean {
  return /^(?:[a-zA-Z]:[\\/]|~\/|\/)/.test(p);
}

// Media URL detection: if a plain link points at an image/video file, render
// the media inline instead of a hyperlink (AI often emits `[x](…/img.png)`
// or a bare media URL; the user wants the actual image/video in the message).
const MEDIA_IMAGE_RE = /\.(png|jpe?g|gif|webp|svg|avif|bmp)(?:[?#].*)?$/i;
const MEDIA_VIDEO_RE = /\.(mp4|webm|ogg|ogv|mov|m4v)(?:[?#].*)?$/i;

/** Classify ANY href (absolute URL or local path) by media extension. */
function mediaKindOf(href: string): 'image' | 'video' | null {
  if (MEDIA_IMAGE_RE.test(href)) return 'image';
  if (MEDIA_VIDEO_RE.test(href)) return 'video';
  return null;
}

/** Extract plain text from link children for use as img alt / video fallback. */
function linkText(children: React.ReactNode): string {
  if (typeof children === 'string') return children;
  if (Array.isArray(children)) return children.map(linkText).join('');
  if (isValidElement(children)) {
    const props = children.props as { children?: React.ReactNode };
    if (props.children !== undefined) return linkText(props.children);
  }
  return '';
}

/** Safely decode URI component, returning original on malformed input */
function safeDecodeURIComponent(str: string): string {
  try { return decodeURIComponent(str); } catch { return str; }
}

/**
 * Image component that resolves relative paths via the Rust workspace_files
 * download command. Only used when basePath is provided (file preview mode).
 *
 * Phase D.5: switched from sidecar `/agent/download` HTTP fetch to
 * `useWorkspaceFileService.readFileAsBlobUrl` invoke. The blob-URL handle
 * is the source of truth for cleanup — calling `handle.revoke()` on unmount
 * frees the object URL.
 *
 * State model:
 * - empty / absolute src → handled purely in render, no state or effect needed
 * - relative src → useEffect fetches via fileService, stores blob URL handle
 */
function MarkdownImageInner({ src, alt, basePath, workspacePath }: {
  src?: string;
  alt?: string;
  basePath: string;
  workspacePath: string | null;
}) {
  const { t } = useTranslation('app');
  // Classify src type on every render (derived, not state)
  const srcType: 'empty' | 'absolute' | 'relative' =
    !src ? 'empty' : isAbsoluteUrl(src) ? 'absolute' : 'relative';

  // CRITICAL: `basePath` is the doc's dir RELATIVE to the workspace; it MUST
  // NOT be passed as the workspace root to the hook (Rust `validate_workspace_root`
  // requires an absolute path and would reject). Pre-Phase-D.5 the sidecar
  // resolved relative paths against its ambient `currentAgentDir`; in
  // Phase D.5 the renderer threads `workspacePath` explicitly.
  const fileService = useWorkspaceFileService(workspacePath);

  // State only needed for async-loaded relative paths
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    // Only relative paths need async loading
    if (srcType !== 'relative') return;
    if (!fileService.isAvailable) return;

    // Decode first to prevent double-encoding (e.g. "some%20image.png")
    const decoded = safeDecodeURIComponent(src!);
    const resolvedPath = resolveRelativePath(basePath, decoded);
    let cancelled = false;
    let handle: { blobUrl: string; revoke: () => void } | null = null;

    (async () => {
      try {
        handle = await fileService.readFileAsBlobUrl({ path: resolvedPath });
        if (cancelled) {
          handle.revoke();
          return;
        }
        setBlobUrl(handle.blobUrl);
      } catch {
        if (!cancelled) setError(t('markdown.imageLoadFailed', { src }));
      }
    })();

    return () => {
      cancelled = true;
      // The handle owns the blob URL — revoke through it so we don't leak if
      // we created it before the cancel flag flipped.
      if (handle) handle.revoke();
      setBlobUrl(null);
      setError(null);
    };
  }, [src, srcType, basePath, fileService, t]);

  // Empty src: static error (no state needed)
  if (srcType === 'empty') {
    return <span className="text-xs text-[var(--ink-muted)] italic">[{t('markdown.emptyImagePath')}]</span>;
  }

  // Absolute URL: render directly (no state needed, always fresh from props)
  if (srcType === 'absolute') {
    return <img src={src} alt={alt ?? ''} className="max-w-full" />;
  }

  // Relative path: loading / error / loaded
  if (error) {
    return <span className="text-xs text-[var(--ink-muted)] italic">[{error}]</span>;
  }

  if (!blobUrl) {
    return <span className="inline-block h-4 w-16 animate-pulse rounded bg-[var(--paper-inset)]" />;
  }

  return <img src={blobUrl} alt={alt ?? ''} className="max-w-full" />;
}

/**
 * Memoized MarkdownImage — second cross-review caught that streamed markdown
 * remounts every <img> on each chunk, which re-fetches the blob and pegs the
 * Tauri IPC channel. The custom comparator keys on (src, basePath, workspacePath)
 * — the only props that affect what gets fetched. Alt text changes don't need
 * to re-trigger the effect.
 */
const MarkdownImage = memo(MarkdownImageInner, (prev, next) =>
  prev.src === next.src
  && prev.basePath === next.basePath
  && prev.workspacePath === next.workspacePath
  && prev.alt === next.alt,
);

/**
 * Local media renderer for LOCAL FILE PATHS in markdown — both link form
 * `[x](/abs/a.png)` / `[x](docs/a.png)` and image syntax `![x](/abs/a.png)`.
 *
 * Resolution rules (user-confirmed scope: absolute paths + workspace-relative
 * paths, images AND videos):
 * - Absolute local path (`/…`, `C:\…`, `~/…`) → `readLocalFileAsBlobUrl`
 *   (workspace-free; Rust `cmd_download_local_file` canonicalizes + validates).
 * - Workspace-relative path (`docs/a.png`) → `readFileAsBlobUrl` resolved
 *   against the workspace root (`cmd_workspace_download_file`). Requires a
 *   workspace context (FileActionProvider.workspacePath); without one the
 *   path falls back to a plain link.
 * - `~/` is expanded via Tauri `homeDir()` — Rust `validate_external_open_path`
 *   requires a real absolute path and does NOT expand `~`.
 *
 * Mirrors MarkdownImageInner's blob lifecycle: revoke the object URL on
 * unmount; memo comparator keys on the props that affect the fetch so
 * streaming re-renders don't re-fetch.
 */
function MarkdownLocalMediaInner({ href, kind, label, workspacePath }: {
  href: string;
  kind: 'image' | 'video';
  label: string;
  workspacePath: string | null;
}) {
  const [blobUrl, setBlobUrl] = useState<string | null>(null);
  const [failed, setFailed] = useState(false);
  // Preprocess percent-encodes Windows drive colons (`C:` → `C%3A`) so
  // micromark keeps the destination; decode back before path classification
  // and file reads. Backslashes arrive as %5C and decode to `\` identically.
  const decoded = safeDecodeURIComponent(href);
  const isLocalAbs = isLocalAbsolutePath(decoded);
  const fileService = useWorkspaceFileService(workspacePath);

  useEffect(() => {
    let cancelled = false;
    let handle: { blobUrl: string; revoke: () => void } | null = null;

    (async () => {
      try {
        if (isLocalAbs) {
          let fullPath = decoded;
          if (decoded.startsWith('~/')) {
            const home = await homeDir();
            fullPath = await join(home, decoded.slice(2));
          }
          handle = await fileService.readLocalFileAsBlobUrl({
            fullPath,
            workspace: workspacePath ?? undefined,
          });
        } else if (workspacePath) {
          handle = await fileService.readFileAsBlobUrl({ path: decoded });
        } else {
          // Workspace-relative but no workspace context → keep it a link.
          if (!cancelled) setFailed(true);
          return;
        }
        if (cancelled) {
          handle.revoke();
          return;
        }
        setBlobUrl(handle.blobUrl);
      } catch {
        if (!cancelled) setFailed(true);
      }
    })();

    return () => {
      cancelled = true;
      if (handle) handle.revoke();
      setBlobUrl(null);
      setFailed(false);
    };
  }, [decoded, isLocalAbs, workspacePath, fileService]);

  // Failed / unresolvable → fall back to a plain link so the user can still
  // open the file manually (never silently drop the reference).
  if (failed) {
    return (
      <a href={href} className="text-[var(--accent-warm)] underline underline-offset-2">{label || href}</a>
    );
  }

  if (!blobUrl) {
    return <span className="inline-block h-4 w-16 animate-pulse rounded bg-[var(--paper-inset)]" />;
  }

  if (kind === 'image') {
    return <img src={blobUrl} alt={label || undefined} loading="lazy" className="max-w-full rounded-lg" />;
  }
  return (
    <video src={blobUrl} controls preload="metadata" className="max-w-full rounded-lg">
      {label}
    </video>
  );
}

const MarkdownLocalMedia = memo(MarkdownLocalMediaInner, (prev, next) =>
  prev.href === next.href
  && prev.kind === next.kind
  && prev.label === next.label
  && prev.workspacePath === next.workspacePath,
);

/**
 * Chat-mode image handler (basePath == null): classifies the src by media
 * extension and routes accordingly —
 * - absolute image URL → `<img>` (browser default)
 * - absolute VIDEO URL → `<video controls>` (bare `.mp4` links are rewritten
 *   to `![url](url)` by preprocess 2f, so they land here as an img node)
 * - local/relative paths → MarkdownLocalMedia (blob via Rust workspace_files)
 * workspacePath comes from FileActionProvider (Chat wraps the message list in
 * it with workspacePath={agentDir}); null → local paths fall back to links.
 */
const MarkdownImg: Components['img'] = ({ node: _node, src, alt, ...props }) => {
  const fileAction = useFileAction();
  if (!src) {
    return <img src={src} alt={alt ?? ''} {...props} />;
  }
  const kind = mediaKindOf(src);
  if (isAbsoluteUrl(src)) {
    if (kind === 'video') {
      return (
        <video
          src={src}
          controls
          preload="metadata"
          className="max-w-full rounded-lg"
        >
          {alt ?? ''}
        </video>
      );
    }
    return <img src={src} alt={alt ?? ''} {...props} />;
  }
  if (!kind) {
    return <img src={src} alt={alt ?? ''} {...props} />;
  }
  return (
    <MarkdownLocalMedia
      href={src}
      kind={kind}
      label={alt ?? ''}
      workspacePath={fileAction?.workspacePath ?? null}
    />
  );
};

// Frozen prefix of a streaming markdown message. `content` only changes when a
// new block boundary is crossed, so memo keeps the whole remark/rehype parse
// of finalized blocks from re-running on every typewriter frame.
const StaticMarkdown = memo(function StaticMarkdown({
  content,
  remarkPlugins,
  rehypePlugins,
  components,
}: {
  content: string;
  remarkPlugins: ComponentProps<typeof ReactMarkdown>['remarkPlugins'];
  rehypePlugins: ComponentProps<typeof ReactMarkdown>['rehypePlugins'];
  components: Components;
}) {
  return (
    <ReactMarkdown
      remarkPlugins={remarkPlugins}
      rehypePlugins={rehypePlugins}
      components={components}
    >
      {content}
    </ReactMarkdown>
  );
});

const Markdown = memo(function Markdown({ children, compact = false, preserveNewlines = false, raw = false, basePath, workspacePath = null, streaming = false }: MarkdownProps) {
  // Skip preprocessing for raw mode (file preview) - preprocessing is for streaming chat messages.
  // In raw mode, convert YAML frontmatter to a fenced code block for proper rendering.
  //
  // NOTE: the per-character typewriter is NOT here. It lives in TabProvider's reveal loop
  // (data layer) so streamingMessage grows on a single clock that also drives autoscroll +
  // Virtuoso measurement. A view-layer typewriter inside this component animated item height
  // on its own rAF, decoupled from scroll/measurement → the streaming-phantom-thinking-rows
  // regressions. `streaming` here only swaps in the rehypeStreamTail plugin (leading-edge fade).
  // Streaming: split the RAW document first, then preprocess the frozen prefix
  // and the active tail separately. Both halves memoize on their own string
  // value, so once a block crosses the split boundary its regex preprocessing
  // runs once instead of re-scanning the whole growing document every tick.
  // (Boundaries are top-level blank lines outside fences/tables/math, so every
  // preprocessing rule applies block-locally and splitting first is equivalent.)
  const streamingActive = streaming && !raw;
  const streamingSplit = useMemo(
    () => (streamingActive ? splitStreamingMarkdownBlocks(children) : null),
    [streamingActive, children],
  );
  const streamingStableRaw = streamingSplit?.stable ?? '';
  const streamingTailRaw = streamingSplit?.tail ?? '';

  const processedContent = useMemo(
    () => (streamingActive ? '' : raw ? convertFrontmatter(children) : preprocessMarkdownContent(children)),
    [streamingActive, children, raw],
  );
  // Keyed on the raw string values: an unchanged frozen prefix keeps its
  // preprocessed result across typewriter ticks instead of re-running every
  // regex over the whole accumulated document.
  const processedStreamingStable = useMemo(
    () => (streamingActive && streamingStableRaw ? preprocessMarkdownContent(streamingStableRaw) : ''),
    [streamingActive, streamingStableRaw],
  );
  const processedStreamingTail = useMemo(
    () => (streamingActive && streamingTailRaw ? preprocessMarkdownContent(streamingTailRaw) : ''),
    [streamingActive, streamingTailRaw],
  );
  const renderedContent = streamingActive ? processedStreamingTail : processedContent;

  const stableHasRawHtml = useMemo(
    () => (processedStreamingStable ? contentMayContainRawHtml(processedStreamingStable) : false),
    [processedStreamingStable],
  );
  const tailHasRawHtml = useMemo(
    () => (processedStreamingTail ? contentMayContainRawHtml(processedStreamingTail) : false),
    [processedStreamingTail],
  );
  const stableHasMath = useMemo(
    () => (processedStreamingStable ? contentMayContainMath(processedStreamingStable) : false),
    [processedStreamingStable],
  );
  const tailHasMath = useMemo(
    () => (processedStreamingTail ? contentMayContainMath(processedStreamingTail) : false),
    [processedStreamingTail],
  );

  const rawPlugin = useLazyRehypePlugin(
    streamingActive
      ? stableHasRawHtml || tailHasRawHtml
      : contentMayContainRawHtml(processedContent),
    loadRehypeRawPlugin,
    getLoadedRehypeRawPlugin,
  );
  const katexPlugin = useLazyRehypePlugin(
    streamingActive
      ? stableHasMath || tailHasMath
      : contentMayContainMath(processedContent),
    loadKatexPlugin,
    getLoadedKatexPlugin,
  );
  const rehypePlugins = useMemo<RehypePlugins>(
    () => composeRehypePlugins({ raw: rawPlugin, katex: katexPlugin }),
    [rawPlugin, katexPlugin],
  );
  const rehypePluginsStreaming = useMemo<RehypePlugins>(
    () => composeRehypePlugins({ raw: rawPlugin, katex: katexPlugin, tail: STREAM_TAIL_PLUGIN }),
    [rawPlugin, katexPlugin],
  );

  // Phase D.5: image loading goes through Rust workspace_files. Renderer threads
  // `workspacePath` (absolute) and `basePath` (workspace-relative dir of the
  // doc) separately — the hook needs the absolute path to call the Rust cmd,
  // while basePath is only used to resolve relative `<img src>` against the
  // doc's own location.

  // Merge img handler: file-preview mode (basePath set) resolves relative
  // `<img src>` against the doc's dir via MarkdownImage; chat mode (basePath
  // null) routes local/relative paths through MarkdownLocalMedia (absolute
  // local + workspace-relative), absolute URLs stay browser-default.
  // Use == null to allow empty string basePath (root-level files).
  const components = useMemo(() => {
    if (basePath == null) {
      return { ...markdownComponents, img: MarkdownImg };
    }
    return {
      ...markdownComponents,
      img: (props: React.ImgHTMLAttributes<HTMLImageElement>) => (
        <MarkdownImage src={props.src} alt={props.alt} basePath={basePath} workspacePath={workspacePath} />
      ),
    };
  }, [basePath, workspacePath]);

  const streamingComponents = useMemo(
    () => ({ ...components, code: DeferredCodeComponent }),
    [components],
  );

  // Layout-effect + rAF pair: capture single-render time (commit → paint),
  // not cumulative across N chunks. Previous design used useEffect cleanup,
  // but cleanup only fires on the NEXT effect, so start/done marks ended up
  // N chunks apart (e.g. 97-char render reported 8.97s). Now start fires
  // immediately, done after the next paint frame (rAF inside the effect),
  // and a fresh render cancels the prior rAF so only the latest pair lands.
  const pendingFrame = useRef<number | null>(null);
  useLayoutEffect(() => {
    perfMark('markdown_render', { streaming, length: children.length });
    const raf = requestAnimationFrame(() => {
      pendingFrame.current = null;
      perfMark('markdown_render_done');
    });
    pendingFrame.current = raf;
    return () => {
      if (pendingFrame.current !== null) {
        cancelAnimationFrame(pendingFrame.current);
        pendingFrame.current = null;
      }
    };
  }, [processedContent, streaming, children]);

  return (
    // `min-w-0` matters: as a flex child, the default `min-width: auto` stops
    // this box from shrinking below its content width, so a wide table or a
    // long unbroken token pushed the whole message column sideways instead of
    // scrolling inside it.
    //
    // `markdown-content` / `--compact` drive the vertical rhythm from CSS
    // variables (see markdown/Markdown.css). Without them, `compact` shrank
    // only the body font while headings and list gaps stayed full size, so a
    // "compact" thinking block rendered a 24px H1 inside a small panel.
    <div
      className={`markdown-content min-w-0 max-w-full break-words ${compact ? 'markdown-content--compact text-sm' : 'text-base'}`}
    >
      {streamingActive && processedStreamingStable ? (
        <>
          <StaticMarkdown
            content={processedStreamingStable}
            remarkPlugins={preserveNewlines ? MARKDOWN_REMARK_PLUGINS_WITH_BREAKS : MARKDOWN_REMARK_PLUGINS_DEFAULT}
            rehypePlugins={rehypePlugins}
            components={components}
          />
          <ReactMarkdown
            remarkPlugins={preserveNewlines ? MARKDOWN_REMARK_PLUGINS_WITH_BREAKS : MARKDOWN_REMARK_PLUGINS_DEFAULT}
            rehypePlugins={rehypePluginsStreaming}
            components={streamingComponents}
          >
            {processedStreamingTail}
          </ReactMarkdown>
        </>
      ) : (
        <ReactMarkdown
          remarkPlugins={preserveNewlines ? MARKDOWN_REMARK_PLUGINS_WITH_BREAKS : MARKDOWN_REMARK_PLUGINS_DEFAULT}
          rehypePlugins={streaming && !raw ? rehypePluginsStreaming : rehypePlugins}
          components={streaming && !raw ? streamingComponents : components}
        >
          {renderedContent}
        </ReactMarkdown>
      )}
    </div>
  );
});

export default Markdown;
