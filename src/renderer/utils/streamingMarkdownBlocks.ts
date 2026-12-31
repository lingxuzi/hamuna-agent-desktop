/**
 * Split streaming Markdown into a frozen prefix and an active tail.
 *
 * Why: during streaming the data-layer typewriter appends to the message on
 * every frame, so the whole accumulated document gets re-parsed by
 * remark/rehype (GFM + math + raw + sanitize + KaTeX) once per frame. Length
 * grows linearly while parse cost grows superlinearly, which is what showed up
 * as 80–350ms commit→paint frames in `markdown_render` logs.
 *
 * A blank line at column 0 outside fenced code and `$$` math is a CommonMark
 * block boundary — every earlier block is final, so it only needs to be parsed
 * once. The tail (the block still being typed) is the only part re-parsed.
 *
 * Conservative by design: if a blank line is followed by a line that could
 * still belong to the previous block (list item, blockquote, indented code,
 * table-ish `|`) we keep scanning backwards. Returning `stable: ''` simply
 * falls back to parsing the whole document.
 *
 * Known limits (all resolve once `streaming` ends and the full document is
 * parsed in one pass):
 * - reference-style links / footnotes defined at the bottom don't resolve in
 *   the frozen prefix until the response finishes;
 * - a loose list split across a safe boundary is avoided by the list-marker
 *   guard above, but two lists separated by a blank line render as two lists,
 *   which matches CommonMark anyway.
 */
export interface StreamingMarkdownSplit {
  stable: string;
  tail: string;
}

const FENCE_OPEN = /^ {0,3}(`{3,}|~{3,})/;
const LIST_OR_BLOCK_START = /^ {0,3}(?:[-+*]|\d{1,9}[.)])(?:\s|$)/;

function isFenceClose(line: string, fenceChar: string, fenceLen: number): boolean {
  const match = /^ {0,3}(`{3,}|~{3,})\s*$/.exec(line);
  return !!match && match[1][0] === fenceChar && match[1].length >= fenceLen;
}

function startsUnsafeContinuation(line: string): boolean {
  if (line.startsWith(' ') || line.startsWith('\t')) return true;
  if (line.startsWith('>')) return true;
  if (line.startsWith('|')) return true;
  if (LIST_OR_BLOCK_START.test(line)) return true;
  return false;
}

export function splitStreamingMarkdownBlocks(content: string): StreamingMarkdownSplit {
  if (!content) return { stable: '', tail: content };

  const lines = content.split('\n');
  let fenceChar: string | null = null;
  let fenceLen = 0;
  let inMathBlock = false;
  let lastSafeBoundary = -1; // index of the blank line that ends the stable prefix

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    if (fenceChar !== null) {
      if (isFenceClose(line, fenceChar, fenceLen)) {
        fenceChar = null;
        fenceLen = 0;
      }
      continue;
    }

    if (inMathBlock) {
      if (line.includes('$$')) inMathBlock = false;
      continue;
    }

    const fenceMatch = FENCE_OPEN.exec(line);
    if (fenceMatch) {
      fenceChar = fenceMatch[1][0];
      fenceLen = fenceMatch[1].length;
      continue;
    }

    const trimmed = line.trim();
    if (trimmed.startsWith('$$')) {
      // Single-line `$$...$$` closes on the same line.
      const afterOpen = trimmed.slice(2);
      if (!afterOpen.includes('$$')) inMathBlock = true;
      continue;
    }

    if (trimmed !== '') continue;

    // Blank line at top level. Find the next non-blank line to confirm the
    // following block can't be a continuation of the previous one.
    let next = i + 1;
    while (next < lines.length && lines[next].trim() === '') next++;
    if (next >= lines.length) break; // nothing after this boundary yet
    if (startsUnsafeContinuation(lines[next])) continue;

    lastSafeBoundary = i;
  }

  if (lastSafeBoundary < 0) return { stable: '', tail: content };

  // Include the blank line itself in the stable chunk so the tail starts on a
  // real block; the remaining lines all belong to the still-growing tail.
  const stableLines = lines.slice(0, lastSafeBoundary + 1);
  const tailLines = lines.slice(lastSafeBoundary + 1);
  const stable = stableLines.join('\n');
  const tail = tailLines.join('\n');
  if (!tail.trim()) return { stable: '', tail: content };
  return { stable, tail };
}
