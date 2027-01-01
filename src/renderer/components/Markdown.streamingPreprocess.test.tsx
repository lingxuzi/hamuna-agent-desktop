/**
 * Streaming preprocessing contract: the frozen prefix above the last top-level
 * blank line must not be re-preprocessed every typewriter tick — only the
 * growing tail is. Pre-fix, preprocessMarkdownContent received the whole
 * accumulated document on every frame (O(n²) regex work across one response).
 */
import { render } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

const preprocessCalls = vi.hoisted(() => ({ values: [] as string[] }));

vi.mock('@/utils/markdownPreprocess', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/utils/markdownPreprocess')>();
  return {
    ...actual,
    preprocessMarkdownContent: (content: string) => {
      preprocessCalls.values.push(content);
      return actual.preprocessMarkdownContent(content);
    },
  };
});

import Markdown from './Markdown';

describe('Markdown — streaming preprocessing', () => {
  it('preprocesses the frozen prefix once while the tail keeps growing', () => {
    const first = '# Heading\n\nFirst paragraph done.\n\nTail';
    const stablePrefix = '# Heading\n\nFirst paragraph done.\n';
    const { rerender } = render(<Markdown streaming>{first}</Markdown>);
    rerender(<Markdown streaming>{first + ' keeps growing'}</Markdown>);
    rerender(<Markdown streaming>{first + ' keeps growing more'}</Markdown>);

    const stableCalls = preprocessCalls.values.filter((value) => value === stablePrefix);
    expect(stableCalls).toHaveLength(1);
    // The whole accumulated document is never handed to the preprocessor.
    expect(preprocessCalls.values.some((value) => value.includes('First paragraph done.\n\nTail'))).toBe(false);
  });
});
