#!/usr/bin/env node
// Release notes for the update manifest (`notes` / `release_notes`).
//
// One authority for all five manifest generators (3 GitHub workflows +
// publish_windows.ps1 + publish_release.sh): they used to hardcode
// "HamunaAgent v<version>", so the in-app update dialog never showed what
// changed.
//
// Resolution order:
//   1. CHANGELOG.md section `## [<version>]` (manual release notes, if kept).
//   2. `git log <last-tag>..HEAD --no-merges` commit subjects, minus release
//      bump commits. This is the normal path: release workflows bump the
//      version in the same checkout before building, so HEAD is still the
//      last release's parent.
//   3. `HamunaAgent v<version>` placeholder.
//
// Usage:
//   node scripts/release-notes.mjs <version>          → plain text (multi-line)
//   node scripts/release-notes.mjs <version> --json   → JSON string literal
//                                                       (safe to splice into a manifest)
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const MAX_COMMITS = 60;

/** Extract the body of `## [version]` from CHANGELOG markdown; null when absent/empty. */
export function extractChangelogSection(markdown, version) {
  const escaped = version.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const heading = new RegExp(`^## \\[v?${escaped}\\](?:\\s|-|$).*$`, 'm');
  const match = heading.exec(markdown);
  if (!match) return null;
  const rest = markdown.slice(match.index + match[0].length);
  const next = /^## \[/m.exec(rest);
  const body = (next ? rest.slice(0, next.index) : rest).trim();
  return body.length > 0 ? body : null;
}

/** Turn commit subjects into a plain-text bullet list (drops release bump commits). */
export function formatCommitNotes(subjects) {
  const kept = subjects
    .map((s) => s.trim())
    .filter(Boolean)
    .filter((s) => !/^v?\d+\.\d+\.\d+$/.test(s))
    .filter((s) => !/^chore\(release\)/.test(s));
  return kept.slice(0, MAX_COMMITS).map((s) => `- ${s}`).join('\n');
}

function git(args) {
  try {
    return execFileSync('git', args, { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return '';
  }
}

function commitSubjectsSinceLastTag() {
  const lastTag = git(['describe', '--tags', '--abbrev=0']);
  const range = lastTag ? [`${lastTag}..HEAD`] : ['-n', String(MAX_COMMITS)];
  const out = git(['log', ...range, '--no-merges', '--pretty=format:%s']);
  return out ? out.split('\n') : [];
}

function main() {
  const args = process.argv.slice(2);
  const json = args.includes('--json');
  const version = args.find((a) => !a.startsWith('--'));
  if (!version) {
    console.error('usage: node scripts/release-notes.mjs <version> [--json]');
    process.exit(2);
  }

  let notes = null;
  try {
    notes = extractChangelogSection(readFileSync(path.join(ROOT, 'CHANGELOG.md'), 'utf8'), version);
  } catch {
    // CHANGELOG is optional
  }
  if (!notes) {
    const fromCommits = formatCommitNotes(commitSubjectsSinceLastTag());
    notes = fromCommits || `HamunaAgent v${version}`;
  }

  process.stdout.write(json ? JSON.stringify(notes) : notes);
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main();
}
