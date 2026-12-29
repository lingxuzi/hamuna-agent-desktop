import { mkdtempSync, rmSync, existsSync, readFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { afterEach, describe, expect, it } from 'vitest';

import { createToolImageSaver } from './multimodal';

const dirs: string[] = [];
function makeWorkspace(): string {
  const dir = mkdtempSync(join(tmpdir(), 'hamuna-multimodal-'));
  dirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

describe('createToolImageSaver', () => {
  // Regression: the bridge re-saves every historical tool_result image on every
  // request. A time/random filename changed the referenced path each request,
  // invalidating the upstream prefix cache from the first image onward.
  it('is content-addressed: same bytes → same path across calls', () => {
    const ws = makeWorkspace();
    const saver = createToolImageSaver(ws);
    const b64 = Buffer.from('fake-png-bytes').toString('base64');

    const first = saver(b64, 'image/png');
    const second = saver(b64, 'image/png');

    expect(second).toBe(first);
    expect(first).toMatch(/^hamuna_files\/temp\/tool_[0-9a-f]{16}\.png$/);
    expect(existsSync(join(ws, first))).toBe(true);
  });

  it('distinguishes different bytes', () => {
    const saver = createToolImageSaver(makeWorkspace());
    const a = saver(Buffer.from('aaaa').toString('base64'), 'image/png');
    const b = saver(Buffer.from('bbbb').toString('base64'), 'image/png');

    expect(a).not.toBe(b);
  });

  it('rewrites the file when the backing file was removed', () => {
    const ws = makeWorkspace();
    const saver = createToolImageSaver(ws);
    const b64 = Buffer.from('bytes').toString('base64');
    const rel = saver(b64, 'image/jpeg');
    rmSync(join(ws, rel));

    expect(saver(b64, 'image/jpeg')).toBe(rel);
    expect(readFileSync(join(ws, rel)).toString('base64')).toBe(b64);
  });
});
