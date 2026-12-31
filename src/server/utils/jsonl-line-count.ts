import { closeSync, existsSync, openSync, readSync } from 'fs';
import { open } from 'fs/promises';

const DEFAULT_BUFFER_SIZE = 64 * 1024;
const NEWLINE = 0x0a;

function isAsciiWhitespace(byte: number): boolean {
  return byte === 0x09 || byte === 0x0a || byte === 0x0d || byte === 0x20;
}

function hasNonWhitespace(buffer: Buffer, start: number, end: number): boolean {
  for (let i = start; i < end; i++) {
    if (!isAsciiWhitespace(buffer[i])) return true;
  }
  return false;
}

type LineCountState = {
  count: number;
  lineHasContent: boolean;
};

function consumeLineCountChunk(buffer: Buffer, bytesRead: number, state: LineCountState): void {
  // Jump newline-to-newline with the native scan instead of testing every
  // byte in JS: a 64MB session JSONL measured ~112ms with the per-byte loop.
  // Only the (usually tiny) blank-line segments need a JS walk.
  let pos = 0;
  while (pos < bytesRead) {
    const newlineAt = buffer.indexOf(NEWLINE, pos);
    const lineEnd = newlineAt < 0 || newlineAt >= bytesRead ? bytesRead : newlineAt;
    if (!state.lineHasContent) state.lineHasContent = hasNonWhitespace(buffer, pos, lineEnd);
    if (newlineAt < 0 || newlineAt >= bytesRead) break;
    if (state.lineHasContent) state.count++;
    state.lineHasContent = false;
    pos = newlineAt + 1;
  }
}

export function countNonEmptyJsonlLines(
  filePath: string,
  bufferSize = DEFAULT_BUFFER_SIZE,
): number {
  if (!existsSync(filePath)) return 0;

  let fd: number | undefined;
  try {
    fd = openSync(filePath, 'r');
    const buffer = Buffer.allocUnsafe(Math.max(1, bufferSize));
    const state: LineCountState = { count: 0, lineHasContent: false };

    while (true) {
      const bytesRead = readSync(fd, buffer, 0, buffer.length, null);
      if (bytesRead === 0) break;
      consumeLineCountChunk(buffer, bytesRead, state);
    }

    if (state.lineHasContent) state.count++;
    return state.count;
  } catch {
    return 0;
  } finally {
    if (fd !== undefined) {
      try { closeSync(fd); } catch { /* ignore */ }
    }
  }
}

/**
 * Event-loop-friendly sibling for async paths: a multi-MB session JSONL takes
 * 70–160ms to scan, and doing it with readSync inside `saveSessionMessages`
 * froze every concurrent HTTP request / SSE flush for that whole window.
 */
export async function countNonEmptyJsonlLinesAsync(
  filePath: string,
  bufferSize = DEFAULT_BUFFER_SIZE,
): Promise<number> {
  let handle: Awaited<ReturnType<typeof open>> | undefined;
  try {
    handle = await open(filePath, 'r');
    const buffer = Buffer.allocUnsafe(Math.max(1, bufferSize));
    const state: LineCountState = { count: 0, lineHasContent: false };

    while (true) {
      const { bytesRead } = await handle.read(buffer, 0, buffer.length, null);
      if (bytesRead === 0) break;
      consumeLineCountChunk(buffer, bytesRead, state);
    }

    if (state.lineHasContent) state.count++;
    return state.count;
  } catch {
    return 0;
  } finally {
    if (handle) {
      try { await handle.close(); } catch { /* ignore */ }
    }
  }
}
