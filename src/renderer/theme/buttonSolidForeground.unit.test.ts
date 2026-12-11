import { readFileSync, readdirSync, statSync } from 'fs';
import { dirname, join, relative } from 'path';
import { fileURLToPath } from 'url';
import { describe, expect, it } from 'vitest';

/**
 * Button solid-fill spec (2026-12-11, user product rule):
 *
 * 深色/实色背景的按钮，文字与图标一律白色。
 *
 * Two token families exist and they are NOT interchangeable:
 * - `--accent` / `--on-accent` — the old pair. `--on-accent` is a *dark* ink on
 *   the accent fill (hamuna-default: #050b14 on #c26d3a) because that is what
 *   keeps AA on a mid-luminance orange. Using it on a button made half the app's
 *   primary buttons black-on-orange while the other half were white-on-orange —
 *   the exact split this spec removes.
 * - `--button-primary-bg` / `--button-primary-text` (and `--button-dark-*`) —
 *   the button pair. Foreground is white in every Theme and every scheme, and
 *   presetContrast.test.tsx already proves >= 4.5:1 over the fill.
 *
 * The scan below is the enforcement: a solid accent fill may never carry
 * `--on-accent` again, so the split cannot come back silently.
 */

const rendererRoot = join(dirname(fileURLToPath(import.meta.url)), '..');

function sourceFiles(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(dir)) {
    const full = join(dir, entry);
    if (statSync(full).isDirectory()) {
      if (!/node_modules|dist|__tests__/.test(full)) sourceFiles(full, out);
    } else if (/\.(tsx|css)$/.test(entry) && !entry.includes('.test.')) {
      out.push(full);
    }
  }
  return out;
}

function stripCommentLine(line: string): string | null {
  const trimmed = line.trim();
  if (trimmed.startsWith('/*') || trimmed.startsWith('*') || trimmed.startsWith('//')) {
    return null;
  }
  return line;
}

describe('button solid fill spec', () => {
  it('never puts --on-accent on a solid accent fill', () => {
    const offenders: string[] = [];
    for (const file of sourceFiles(rendererRoot)) {
      const lines = readFileSync(file, 'utf8').split(/\r?\n/);
      for (let i = 0; i < lines.length; i += 1) {
        const line = stripCommentLine(lines[i]);
        if (line === null) continue;
        const where = `${relative(rendererRoot, file)}:${i + 1}`;
        // JSX: solid accent background (no /opacity suffix) + on-accent text.
        if (/bg-\[var\(--accent\)\](?!\/)/.test(line) && /--on-accent/.test(line)) {
          offenders.push(`${where} — use bg-[var(--button-primary-bg)] + text-[var(--button-primary-text)]`);
        }
        // CSS: background: var(--accent); with color: var(--on-accent) nearby.
        if (/background:\s*var\(--accent\)\s*;/.test(line)) {
          const block = lines.slice(i, i + 4).join(' ');
          if (/color:\s*var\(--on-accent\)/.test(block)) {
            offenders.push(`${where} — use --button-primary-bg/--button-primary-text`);
          }
        }
      }
    }
    expect(offenders, offenders.join('\n')).toEqual([]);
  });

  /// The user rule is literal: solid buttons are white-on-dark in both schemes.
  /// Only the default production Theme is pinned; the optional palettes keep
  /// their own inverted button designs (some flip to light fills in dark mode),
  /// and presetContrast.test.tsx guards their readability instead.
  it('keeps the default Theme solid-button foregrounds pure white in both schemes', () => {
    const css = readFileSync(
      join(rendererRoot, 'theme', 'themes', 'hamuna-default.css'),
      'utf8',
    );
    for (const token of ['--button-primary-text', '--button-dark-text']) {
      const values = [...css.matchAll(new RegExp(`${token}:\\s*(#[0-9a-fA-F]{6})`, 'g'))]
        .map(match => match[1].toLowerCase());
      expect(values, `${token} must be declared in both schemes`).toHaveLength(2);
      for (const value of values) expect(`${token}: ${value}`).toContain('#ffffff');
    }
  });
});
