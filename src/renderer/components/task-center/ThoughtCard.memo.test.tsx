/**
 * ThoughtPanel maps the filtered list with per-row inline binder callbacks.
 * Without memo every ThoughtCard re-rendered (and re-parsed its #tags) whenever
 * a single row was selected or the panel re-rendered for an unrelated reason.
 * This guards the custom comparator that ignores those inline binders.
 */
import { render } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import type { Thought } from '@/../shared/types/thought';

const parsedContents = vi.hoisted(() => ({ list: [] as string[] }));

vi.mock('@/utils/parseThoughtTags', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/parseThoughtTags')>();
  return {
    ...actual,
    splitWithTagHighlights: (...args: Parameters<typeof actual.splitWithTagHighlights>) => {
      parsedContents.list.push(args[0]);
      return actual.splitWithTagHighlights(...args);
    },
  };
});

vi.mock('@/hooks/useConfig', () => ({
  useConfig: () => ({ projects: [] }),
}));

import { ThoughtCard } from './ThoughtCard';

function thought(id: string, content: string): Thought {
  return {
    id,
    content,
    tags: ['tag'],
    images: [],
    createdAt: 0,
    updatedAt: 0,
    convertedTaskIds: [],
  };
}

beforeEach(async () => {
  parsedContents.list = [];
  await i18n.changeLanguage('zh-CN');
});

describe('ThoughtCard memo', () => {
  it('skips re-rendering rows whose data props are unchanged, even with fresh inline binders', () => {
    const a = thought('a', 'first #tag');
    const b = thought('b', 'second #tag');
    const { rerender } = render(
      <>
        <ThoughtCard thought={a} onChanged={() => {}} selected={false} />
        <ThoughtCard thought={b} onChanged={() => {}} selected={false} />
      </>,
    );
    expect(parsedContents.list).toEqual(['first #tag', 'second #tag']);

    parsedContents.list = [];
    // Only row a changes `selected`. Row b gets fresh inline binder functions
    // (same as ThoughtPanel does on every render) and must not re-render.
    rerender(
      <>
        <ThoughtCard thought={a} onChanged={() => {}} selected />
        <ThoughtCard
          thought={b}
          onChanged={() => {}}
          onToggleSelect={() => {}}
          onEnterSelectMode={() => {}}
          selected={false}
        />
      </>,
    );
    expect(parsedContents.list).toContain('first #tag');
    expect(parsedContents.list).not.toContain('second #tag');
  });
});
