import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, test } from 'vitest';

const SKILL_DIR = resolve(fileURLToPath(new URL('..', import.meta.url)), 'bundled-skills', 'answer-me-with-html');

const AM_MJS_SHA256 =
  'a62b96ebe4da7dffe474b9ed0f215b2fde242b7b316621deea7391902d95cc65';

function sha256(filePath: string): string {
  return createHash('sha256').update(readFileSync(filePath)).digest('hex');
}

describe('answer-me-with-html vendored skill contract', () => {
  test('scripts/am.mjs is byte-identical to the pinned upstream CLI', () => {
    expect(sha256(resolve(SKILL_DIR, 'scripts', 'am.mjs'))).toBe(AM_MJS_SHA256);
  });

  test('VENDORED.md records the same CLI checksum', () => {
    const vendored = readFileSync(resolve(SKILL_DIR, 'VENDORED.md'), 'utf8');
    expect(vendored).toContain(AM_MJS_SHA256);
  });

  test('SKILL.md keeps the Hamuna host convention (<answer-page> + --no-open)', () => {
    const skill = readFileSync(resolve(SKILL_DIR, 'SKILL.md'), 'utf8');
    expect(skill).toContain('HamunaAgent desktop host convention');
    expect(skill).toContain('<answer-page src=');
    expect(skill).toContain('--no-open');
    expect(skill).toContain('~/.answer-me-with-html/pages/');
  });
});
