import { describe, expect, it } from 'vitest';

import { extractChangelogSection, formatCommitNotes } from './release-notes.mjs';

describe('release-notes', () => {
  it('extracts the matching CHANGELOG section only', () => {
    const md = [
      '# 更新记录',
      '## [Unreleased]',
      '- 未发布内容',
      '## [1.2.3] - 2026-12-28',
      '- 修复某问题',
      '- 新增某功能',
      '## [1.2.2] - 2026-12-01',
      '- 旧版本内容',
    ].join('\n');
    expect(extractChangelogSection(md, '1.2.3')).toBe('- 修复某问题\n- 新增某功能');
    expect(extractChangelogSection(md, '1.2.2')).toBe('- 旧版本内容');
    expect(extractChangelogSection(md, '9.9.9')).toBeNull();
  });

  it('returns null for an empty changelog section', () => {
    expect(extractChangelogSection('## [1.0.0]\n\n## [0.9.0]\n- x', '1.0.0')).toBeNull();
  });

  it('formats commit subjects and drops release bump commits', () => {
    const notes = formatCommitNotes([
      'feat(ops): 三档视频形态改名',
      'v1.0.138',
      'chore(release): bump to v1.0.139 via windows-release workflow',
      '  ',
      'fix: 修复更新弹窗',
    ]);
    expect(notes).toBe('- feat(ops): 三档视频形态改名\n- fix: 修复更新弹窗');
  });
});
