/**
 * Message tag parser — extracts <generative-ui-widget> and <answer-page>
 * tags from text (including still-streaming text) and splits it into
 * text + renderable segments.
 *
 * Shared scan core:
 * - Code fences and inline code spans are NUL-masked before scanning so tag
 *   mentions in prose/code are not treated as real tags.
 * - Each tag type supplies a finder; the earliest candidate in the remaining
 *   text wins, so widget and answer-page segments keep their original order.
 * - Masks are sliced alongside the remaining text (never reused at offset 0)
 *   so a later code-region mention cannot escape masking after an earlier tag.
 *
 * Widget rules: see findNextWidget (line-start may stream incomplete;
 * mid-line needs a closed widget whose body starts with an HTML element).
 * Answer-page rules: own line only, paired `</answer-page>`, absolute
 * `.html`/`.htm` src, optional title; an unclosed tag renders nothing.
 */

export interface WidgetSegment {
  type: 'widget';
  title: string;
  code: string;
  isComplete: boolean;
}

export interface AnswerPageSegment {
  type: 'answer-page';
  src: string;
  title: string;
}

export interface TextSegment {
  type: 'text';
  content: string;
}

export type Segment = TextSegment | WidgetSegment | AnswerPageSegment;

// Tag name used for widget output — unique enough to avoid accidental collisions
const TAG_NAME = 'generative-ui-widget';

// Source for the opening tag: <generative-ui-widget> or
// <generative-ui-widget title="xxx">. Title is optional — captured if present
// (group 1), empty string if absent. NOT line-start anchored: placement is
// judged at runtime in findNextWidget (see below), because a hard line-start
// gate silently dropped real widgets that weaker / non-Claude models emit
// mid-line (issue #221). A `g` instance is created per scan to walk candidates.
const WIDGET_OPEN_SRC = `<${TAG_NAME}(?:\\s+[^>]*?title\\s*=\\s*["']([^"']+)["'][^>]*|\\s*)>`;
// Match closing tag
const WIDGET_CLOSE_STR = `</${TAG_NAME}>`;

const ANSWER_PAGE_TAG = 'answer-page';
const ANSWER_PAGE_OPEN_RE = new RegExp(
  `<${ANSWER_PAGE_TAG}\\b([^>]*)>`,
  'gi',
);
const ANSWER_PAGE_CLOSE_STR = `</${ANSWER_PAGE_TAG}>`;
const ANSWER_PAGE_ATTR_RE =
  /([a-zA-Z_:][-a-zA-Z0-9_:.]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/g;

interface FoundWidget {
  openStart: number;
  openEnd: number;
  title: string;
  closeIdx: number; // absolute index of the closing tag, or -1 if none (streaming)
  isComplete: boolean;
}

interface FoundTag {
  openStart: number;
  closeEnd: number; // absolute index after the closing tag; -1 when incomplete
  isComplete: boolean;
  buildSegment: (remaining: string) => Segment | null;
}

type TagFinder = (masked: string, original: string) => FoundTag | null;

function isLineStartAt(masked: string, index: number): boolean {
  let j = index;
  while (j > 0 && (masked[j - 1] === ' ' || masked[j - 1] === '\t')) j--;
  return j === 0 || masked[j - 1] === '\n';
}

/**
 * Find the next *real* widget in `masked` (code-region-masked) text, returning
 * indices into the parallel `original` string. A candidate `<generative-ui-widget>`
 * tag is accepted as a real widget when it is EITHER:
 *   - at line start (the contract's compliant shape — possibly still streaming
 *     with no closing tag yet), OR
 *   - followed by a matching `</generative-ui-widget>` (a self-contained closed
 *     widget — what non-Claude models emit mid-line, issue #221).
 *
 * A mid-line candidate is accepted ONLY when it is fully closed AND its body
 * begins with an HTML tag (the contract's `<style>`/`<div>`/`<canvas>` shape).
 * That admits the mid-line widgets weaker models emit while rejecting prose
 * that merely mentions both tag strings ("output a <generative-ui-widget> and
 * end with </generative-ui-widget>") — the false-positive bee4ba6b guarded
 * against. Inline-code and fenced mentions are already NUL-masked by the caller.
 */
function findNextWidget(masked: string, original: string): FoundWidget | null {
  const openRe = new RegExp(WIDGET_OPEN_SRC, 'gi');
  const closeStr = WIDGET_CLOSE_STR.toLowerCase();
  let m: RegExpExecArray | null;
  while ((m = openRe.exec(masked)) !== null) {
    if (m[0].length === 0) { openRe.lastIndex++; continue; } // defensive
    const openStart = m.index;
    const openEnd = m.index + m[0].length;
    const isLineStart = isLineStartAt(masked, openStart);

    // Bound the close search by the next LINE-START widget open, so widget A
    // can't consume a genuinely separate widget B's closing tag. We bound only
    // on a line-start open (the contract-compliant shape of a real top-level
    // widget): a MID-LINE open match is either a weak-model inline widget
    // (parsed in its own scan iteration) or — the bug this guards — a literal
    // `<generative-ui-widget>` tag-name string sitting inside THIS widget's own
    // JS/HTML body. Bounding on ANY open match (the previous behaviour) let such
    // a literal cut the window short, so `lastIndexOf` missed the real close and
    // the whole widget was mis-flagged `isComplete:false`, swallowing the rest
    // of the message. Search in `masked` (NOT `original`) so a close that only
    // appears inside inline-code / fenced prose ("end with
    // `</generative-ui-widget>`") doesn't count. lastIndexOf within the bound
    // stays robust to a literal close-tag string sitting in the widget's own JS.
    const boundRe = new RegExp(WIDGET_OPEN_SRC, 'gi');
    boundRe.lastIndex = openEnd;
    let searchEnd = masked.length;
    let bm: RegExpExecArray | null;
    while ((bm = boundRe.exec(masked)) !== null) {
      if (isLineStartAt(masked, bm.index)) { searchEnd = bm.index; break; }
    }
    const closeRel = masked.slice(openEnd, searchEnd).toLowerCase().lastIndexOf(closeStr);
    const closeIdx = closeRel === -1 ? -1 : openEnd + closeRel;

    if (isLineStart) {
      // Contract-compliant placement — trust it (may still be streaming, no close yet).
      return { openStart, openEnd, title: m[1] || '', closeIdx, isComplete: closeIdx !== -1 };
    }
    // Mid-line: require a real closed widget whose body opens with an element
    // tag (`<` + a letter — so an HTML comment `<!--`, a stray `</`, or prose
    // don't qualify).
    if (closeIdx !== -1 && /^<[a-zA-Z]/.test(original.slice(openEnd, closeIdx).trimStart())) {
      return { openStart, openEnd, title: m[1] || '', closeIdx, isComplete: true };
    }
    // Otherwise a bare mention — leave it in the text and keep scanning.
  }
  return null;
}

function decodeBasicEntities(value: string): string {
  return value.replace(
    /&(?:#(\d+)|#x([0-9a-fA-F]+)|(amp|lt|gt|quot|apos));/g,
    (match, dec: string | undefined, hex: string | undefined, named: string | undefined) => {
      if (dec) {
        const cp = Number(dec);
        return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : match;
      }
      if (hex) {
        const cp = parseInt(hex, 16);
        return Number.isFinite(cp) && cp > 0 && cp <= 0x10ffff ? String.fromCodePoint(cp) : match;
      }
      switch (named) {
        case 'amp': return '&';
        case 'lt': return '<';
        case 'gt': return '>';
        case 'quot': return '"';
        case 'apos': return "'";
        default: return match;
      }
    },
  );
}

function parseAnswerPageAttrs(rawAttrs: string): { src: string; title: string } {
  const attrs: Record<string, string> = {};
  const re = new RegExp(ANSWER_PAGE_ATTR_RE.source, ANSWER_PAGE_ATTR_RE.flags);
  let m: RegExpExecArray | null;
  while ((m = re.exec(rawAttrs)) !== null) {
    const name = m[1].toLowerCase();
    const value = m[2] ?? m[3] ?? m[4] ?? '';
    if (!(name in attrs)) attrs[name] = decodeBasicEntities(value);
  }
  return { src: attrs.src ?? '', title: attrs.title ?? '' };
}

function isAbsoluteHtmlPath(src: string): boolean {
  if (!src || src.includes('\0')) return false;
  const absolute = src.startsWith('/') || /^[A-Za-z]:[\\/]/.test(src) || src.startsWith('\\\\');
  return absolute && /\.html?$/i.test(src);
}

interface FoundAnswerPage {
  openStart: number;
  openEnd: number;
  src: string;
  title: string;
  closeIdx: number; // -1 when unclosed
  isComplete: boolean;
}

/**
 * Find the next answer-page tag. Must sit on its own line (leading spaces/tabs
 * allowed), be paired with `</answer-page>`, and carry an absolute `.html` /
 * `.htm` src. An unclosed tag is returned as incomplete so the parser can drop
 * the dangling tag while text is still streaming (it is not renderable yet).
 * Invalid candidates (relative path, wrong extension, mid-line mention) are
 * skipped and remain plain text.
 */
function findNextAnswerPage(masked: string, _original: string): FoundAnswerPage | null {
  const openRe = new RegExp(ANSWER_PAGE_OPEN_RE.source, ANSWER_PAGE_OPEN_RE.flags);
  const closeStr = ANSWER_PAGE_CLOSE_STR.toLowerCase();
  let m: RegExpExecArray | null;
  while ((m = openRe.exec(masked)) !== null) {
    if (!isLineStartAt(masked, m.index)) continue;

    const openStart = m.index;
    const openEnd = m.index + m[0].length;
    const { src, title } = parseAnswerPageAttrs(m[1]);
    if (!isAbsoluteHtmlPath(src)) continue;

    // Bound the close search by the next line-start answer-page opening tag so
    // one unclosed tag cannot swallow a later tag's closing tag.
    const boundRe = new RegExp(ANSWER_PAGE_OPEN_RE.source, ANSWER_PAGE_OPEN_RE.flags);
    boundRe.lastIndex = openEnd;
    let searchEnd = masked.length;
    let bm: RegExpExecArray | null;
    while ((bm = boundRe.exec(masked)) !== null) {
      if (isLineStartAt(masked, bm.index)) { searchEnd = bm.index; break; }
    }
    const closeRel = masked.slice(openEnd, searchEnd).toLowerCase().indexOf(closeStr);
    const closeIdx = closeRel === -1 ? -1 : openEnd + closeRel;

    return {
      openStart,
      openEnd,
      src: src.trim(),
      title: title.trim(),
      closeIdx,
      isComplete: closeIdx !== -1,
    };
  }
  return null;
}

function widgetTagFinder(masked: string, original: string): FoundTag | null {
  const found = findNextWidget(masked, original);
  if (!found) return null;
  return {
    openStart: found.openStart,
    closeEnd: found.isComplete ? found.closeIdx + WIDGET_CLOSE_STR.length : -1,
    isComplete: found.isComplete,
    buildSegment: (remaining) => ({
      type: 'widget',
      title: found.title,
      code: found.isComplete
        ? remaining.slice(found.openEnd, found.closeIdx)
        : remaining.slice(found.openEnd),
      isComplete: found.isComplete,
    }),
  };
}

function answerPageTagFinder(masked: string, original: string): FoundTag | null {
  const found = findNextAnswerPage(masked, original);
  if (!found) return null;
  return {
    openStart: found.openStart,
    closeEnd: found.isComplete ? found.closeIdx + ANSWER_PAGE_CLOSE_STR.length : -1,
    isComplete: found.isComplete,
    buildSegment: () => (
      found.isComplete
        ? { type: 'answer-page', src: found.src, title: found.title }
        : null
    ),
  };
}

function findEarliestTag(masked: string, original: string, finders: TagFinder[]): FoundTag | null {
  let best: FoundTag | null = null;
  for (const finder of finders) {
    const found = finder(masked, original);
    if (found && (best === null || found.openStart < best.openStart)) best = found;
  }
  return best;
}

/**
 * Mask code regions (fenced blocks AND inline code spans) before scanning for
 * tags. Without inline-code masking, a literal mention like
 * `` `<generative-ui-widget>` `` matches the open regex and the parser then
 * treats everything up to a (non-existent) closing tag as widget HTML.
 * Same-length NUL placeholder preserves character indices for downstream slicing.
 */
function maskCodeRegions(text: string): { masked: string } {
  let masked = text;
  // Fenced first — protects ` characters inside ``` blocks from inline pass.
  masked = masked.replace(/```[\s\S]*?```/g, (match) => '\x00'.repeat(match.length));
  // Inline code spans — N backticks open, same N close. Single-line only
  // (multi-line inline code is legal per CommonMark but vanishingly rare for
  // tag mentions). Backreference `\1` ensures the closer length matches.
  masked = masked.replace(/(`+)[^\n]*?\1/g, (match) => '\x00'.repeat(match.length));
  return { masked };
}

function parseWithFinders(text: string, finders: TagFinder[]): Segment[] {
  const segments: Segment[] = [];
  let remaining = text;
  let maskedRemaining = maskCodeRegions(text).masked;

  while (remaining.length > 0) {
    // Search in masked text (code regions replaced) to avoid false positives.
    const found = findEarliestTag(maskedRemaining, remaining, finders);

    if (!found) {
      if (remaining.trim()) {
        segments.push({ type: 'text', content: remaining });
      }
      break;
    }

    // Text before the tag (bare mid-line mentions stay folded in here).
    const textBefore = remaining.slice(0, found.openStart);
    if (textBefore.trim()) {
      segments.push({ type: 'text', content: textBefore });
    }

    const segment = found.buildSegment(remaining);
    if (segment) segments.push(segment);

    if (!found.isComplete) break;

    remaining = remaining.slice(found.closeEnd);
    // Slice the running masked window, NOT the original masked text — the
    // two would only agree when starting at offset 0, so reusing the
    // original drifts the mask window after the first close.
    maskedRemaining = maskedRemaining.slice(found.closeEnd);
  }

  return segments;
}

/**
 * Parse text into plain-text and widget segments (existing API).
 * Supports streaming: an unclosed line-start widget yields isComplete=false.
 */
export function parseWidgetTags(text: string): Segment[] {
  return parseWithFinders(text, [widgetTagFinder]);
}

/**
 * Parse text into plain-text, widget and answer-page segments in source order.
 * Unclosed answer-page tags produce no segment (the dangling tag is dropped
 * until its closing tag arrives). Unclosed line-start widgets still stream.
 */
export function parseMessageTags(text: string): Segment[] {
  return parseWithFinders(text, [widgetTagFinder, answerPageTagFinder]);
}

/**
 * Quick check: does the text contain any real widget tags (outside code regions)?
 */
export function hasWidgetTags(text: string): boolean {
  return findNextWidget(maskCodeRegions(text).masked, text) !== null;
}

/**
 * Quick check: does the text contain an answer-page tag (including an unclosed
 * streaming one, which parseMessageTags will hide until complete)?
 */
export function hasAnswerPageTags(text: string): boolean {
  return findNextAnswerPage(maskCodeRegions(text).masked, text) !== null;
}

export function hasMessageTags(text: string): boolean {
  return hasWidgetTags(text) || hasAnswerPageTags(text);
}
