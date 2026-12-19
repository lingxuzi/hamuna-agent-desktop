# Vendored: answer-me-with-html

- Upstream: https://github.com/QingYunA/answer-me-with-html
- Upstream version: `0.6.5` (from upstream `package.json`)
- Fetched: 2026-12-19 from the upstream default branch
- Files copied: `SKILL.md`, `scripts/am.mjs`, `references/`, `licenses/`, `LICENSE`
- Upstream `SKILL.md` SHA-256 (before local edits below):
  `f087b70871dc802e7466acf5f6278fd1e66fe9673e89a0dffdd7e68cb5e98e5b`
- `scripts/am.mjs` SHA-256 (kept byte-identical; do not edit):
  `a62b96ebe4da7dffe474b9ed0f215b2fde242b7b316621deea7391902d95cc65`

## Local changes

- `SKILL.md`: narrowed the frontmatter `description` trigger to complex answers (multi-section
  explanations, multi-dimensional comparisons, multi-concept answers; skip one-line answers, small
  talk, short lists/tables, plain-text/code requests) so it matches the host prompt boundary.
- `SKILL.md`: appended section `8. HamunaAgent desktop host convention` (reply tag
  `<answer-page src="..." title="..."></answer-page>`, `--no-open`, default pages dir,
  script path fallback). Rendering logic in `scripts/am.mjs` is untouched.

## Updating

Replace the files above from upstream, re-append the host section, update this file
(version + hashes), bump `SYSTEM_SKILLS_VERSION` in both Rust and TS, then run
`npm run generate:system-skills`. `scripts/answer-me-with-html-vendor.unit.test.ts`
pins the `am.mjs` checksum.
