import type { ComponentProps } from 'react';
import type ReactMarkdown from 'react-markdown';
import rehypeSanitize, { defaultSchema } from 'rehype-sanitize';
import remarkBreaks from 'remark-breaks';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';

// Sanitize schema: allow safe HTML tags from rehype-raw, strip scripts/iframes/event handlers.
// Extends the default GitHub-flavored schema with additional tags used in AI-generated content.
export const MARKDOWN_SANITIZE_SCHEMA = {
  ...defaultSchema,
  tagNames: [
    ...(defaultSchema.tagNames ?? []),
    'details', 'summary',  // collapsible sections
    'mark', 'ins', 'del',  // text highlighting
    'sub', 'sup',           // subscript/superscript
    'kbd', 'var', 'samp',  // technical inline elements
    'video', 'audio', 'source', // media — src/controls via attributes below
  ],
  attributes: {
    ...defaultSchema.attributes,
    // Keep the default language-* class support for fenced code blocks.
    // Do not allow arbitrary class/style on raw HTML: AI/user Markdown can
    // otherwise render Tailwind or fixed-position overlay markup as live DOM.
    // KaTeX runs after this sanitizer, so its generated classes are unaffected.
    code: defaultSchema.attributes?.code ?? [],
    video: ['src', 'controls', 'poster', 'muted', 'loop', 'playsInline', 'preload'],
    audio: ['src', 'controls', 'muted', 'loop', 'preload'],
    source: ['src', 'type'],
  },
};

export const MARKDOWN_REMARK_PLUGINS_DEFAULT: ComponentProps<typeof ReactMarkdown>['remarkPlugins'] = [
  remarkGfm,
  remarkMath,
];

export const MARKDOWN_REMARK_PLUGINS_WITH_BREAKS: ComponentProps<typeof ReactMarkdown>['remarkPlugins'] = [
  remarkGfm,
  remarkMath,
  remarkBreaks,
];

type RehypePlugins = NonNullable<ComponentProps<typeof ReactMarkdown>['rehypePlugins']>;
type RehypePlugin = RehypePlugins[number];

// The only always-on rehype plugin is the sanitizer. rehype-raw (which drags in
// parse5, ~115KB minified) and KaTeX (~265KB + CSS) are loaded on demand because
// most messages contain neither raw HTML nor math — see composeRehypePlugins
// for the ordered slots they drop into.
export const MARKDOWN_REHYPE_PLUGINS: RehypePlugins = [
  [rehypeSanitize, MARKDOWN_SANITIZE_SCHEMA],
];

let rawPluginPromise: Promise<RehypePlugin> | null = null;
let loadedRawPlugin: RehypePlugin | null = null;

export function loadRehypeRawPlugin(): Promise<RehypePlugin> {
  rawPluginPromise ??= import('rehype-raw').then((mod) => {
    loadedRawPlugin = mod.default as RehypePlugin;
    return loadedRawPlugin;
  });
  return rawPluginPromise;
}

export function getLoadedRehypeRawPlugin(): RehypePlugin | null {
  return loadedRawPlugin;
}

// A real HTML tag is `<` (or `</`) + letter, a tag name, then whitespace, `/` or
// `>`. Autolinks such as `<https://example.com>` have `:` after the scheme and
// do not match. A false positive only fetches a cached local chunk, and raw
// tags inside fenced code blocks are already plain text for the markdown parser.
const RAW_HTML_TAG = /<\/?[a-zA-Z][a-zA-Z0-9-]*(\s|\/?>)/;

export function contentMayContainRawHtml(content: string): boolean {
  return RAW_HTML_TAG.test(content);
}

// Order matters: rehype-raw parses raw HTML first, sanitize strips unsafe tags
// and attributes before any of it renders, KaTeX converts math nodes after
// that (its generated classes survive sanitize), and the stream-tail injector
// runs last so its span is not stripped.
export function composeRehypePlugins({
  raw,
  katex,
  tail,
}: {
  raw?: RehypePlugin | null;
  katex?: RehypePlugin | null;
  tail?: RehypePlugin | null;
}): RehypePlugins {
  const plugins: RehypePlugins = [];
  if (raw) plugins.push(raw);
  plugins.push([rehypeSanitize, MARKDOWN_SANITIZE_SCHEMA]);
  if (katex) plugins.push(katex);
  if (tail) plugins.push(tail);
  return plugins;
}

let katexPluginPromise: Promise<RehypePlugin> | null = null;
let loadedKatexPlugin: RehypePlugin | null = null;

export function loadKatexPlugin(): Promise<RehypePlugin> {
  katexPluginPromise ??= Promise.all([
    import('rehype-katex'),
    import('katex/dist/katex.min.css'),
  ]).then(([mod]) => {
    loadedKatexPlugin = mod.default as RehypePlugin;
    return loadedKatexPlugin;
  });
  return katexPluginPromise;
}

export function getLoadedKatexPlugin(): RehypePlugin | null {
  return loadedKatexPlugin;
}

// remark-math only recognizes `$...$` / `$$...$$`, but a missing katex when
// math is present would render the LaTeX as a code block, so treat any `$`
// as a reason to load it: a false positive just fetches a cached local chunk.
export function contentMayContainMath(content: string): boolean {
  return content.includes('$');
}

/**
 * Convert YAML frontmatter (---\n...\n---) to a fenced yaml code block
 * so the existing CodeBlock component renders it with syntax highlighting.
 * Only applied in raw/file-preview mode where skill/agent .md files are displayed.
 */
export function convertFrontmatter(content: string): string {
  if (!content) return '';
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(content);
  if (!match) return content;
  const yamlBlock = '```yaml\n' + match[1] + '\n```\n';
  return yamlBlock + content.slice(match[0].length);
}
