import { closeSync, existsSync, openSync, readSync } from 'fs';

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

export function countNonEmptyJsonlLines(
  filePath: string,
  bufferSize = DEFAULT_BUFFER_SIZE,
): number {
  if (!existsSync(filePath)) return 0;

  let fd: number | undefined;
  try {
    fd = openSync(filePath, 'r');
    const buffer = Buffer.allocUnsafe(Math.max(1, bufferSize));
    let count = 0;
    let lineHasContent = false;

    while (true) {
      const bytesRead = readSync(fd, buffer, 0, buffer.length, null);
      if (bytesRead === 0) break;

      // Jump newline-to-newline with the native scan instead of testing every
      // byte in JS: a 64MB session JSONL measured ~112ms with the per-byte
      // loop (blocking the sidecar event loop on the first persist after a
      // restart). Only the (usually tiny) blank-line segments need a JS walk.
      let pos = 0;
      while (pos < bytesRead) {
        const newlineAt = buffer.indexOf(NEWLINE, pos);
        const lineEnd = newlineAt < 0 || newlineAt >= bytesRead ? bytesRead : newlineAt;
        if (!lineHasContent) lineHasContent = hasNonWhitespace(buffer, pos, lineEnd);
        if (newlineAt < 0 || newlineAt >= bytesRead) break;
        if (lineHasContent) count++;
        lineHasContent = false;
        pos = newlineAt + 1;
      }
    }

    if (lineHasContent) count++;
    return count;
  } catch {
    return 0;
  } finally {
    if (fd !== undefined) {
      try { closeSync(fd); } catch { /* ignore */ }
    }
  }
}
