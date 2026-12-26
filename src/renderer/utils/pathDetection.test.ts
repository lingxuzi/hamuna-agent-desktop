import { describe, expect, it } from 'vitest';

import { looksLikeFilePath, shortenPathForDisplay } from '@/utils/pathDetection';

describe('looksLikeFilePath', () => {
  it('recognizes bare video filenames as clickable paths', () => {
    expect(looksLikeFilePath('final.mp4')).toBe(true);
    expect(looksLikeFilePath('成片.mp4')).toBe(true);
    expect(looksLikeFilePath('clip.webm')).toBe(true);
    expect(looksLikeFilePath('clip.mov')).toBe(true);
    expect(looksLikeFilePath('ops/assets/a/final.mp4')).toBe(true);
  });

  it('rejects plain words and code expressions', () => {
    expect(looksLikeFilePath('hello')).toBe(false);
    expect(looksLikeFilePath('foo()')).toBe(false);
    expect(looksLikeFilePath('https://example.com/a.mp4')).toBe(false);
  });
});

describe('shortenPathForDisplay', () => {
  it('shortens macOS and Windows user profile paths', () => {
    expect(shortenPathForDisplay('/Users/zhihu/Documents/project/HamunaAgent')).toBe('~/Documents/project/HamunaAgent');
    expect(shortenPathForDisplay('C:\\Users\\zhihu\\Documents\\project\\HamunaAgent')).toBe('~/Documents/project/HamunaAgent');
    expect(shortenPathForDisplay('D:/Users/zhihu/work/HamunaAgent')).toBe('~/work/HamunaAgent');
  });

  it('keeps non-user paths unchanged', () => {
    expect(shortenPathForDisplay('/opt/HamunaAgent')).toBe('/opt/HamunaAgent');
  });
});
