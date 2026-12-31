/**
 * Streaming markdown freeze contract:
 * finalized blocks above the active tail must keep their DOM nodes across
 * typewriter frames — if the heading is re-created, the whole document was
 * re-parsed again, which is the jank this split exists to remove.
 */
import { render } from '@testing-library/react';
import { describe, expect, it } from 'vitest';

import Markdown from './Markdown';

describe('Markdown — streaming freeze', () => {
  it('keeps finalized block DOM stable while the tail grows', () => {
    const first = '# Heading\n\nFirst paragraph done.\n\nTail';
    const { container, rerender } = render(<Markdown streaming>{first}</Markdown>);
    const heading = container.querySelector('h1');
    expect(heading).not.toBeNull();
    expect(container.textContent).toContain('Tail');

    rerender(<Markdown streaming>{first + ' keeps growing'}</Markdown>);
    expect(container.querySelector('h1')).toBe(heading);
    expect(container.textContent).toContain('Tail keeps growing');

    rerender(<Markdown streaming>{first + ' keeps growing\n\nNew block starts'}</Markdown>);
    expect(container.textContent).toContain('New block starts');
    expect(container.querySelector('h1')?.textContent).toBe('Heading');
  });

  it('renders the full document once streaming settles', () => {
    const content = '# Heading\n\nTail that finished.';
    const { container, rerender } = render(<Markdown streaming>{content}</Markdown>);
    rerender(<Markdown streaming={false}>{content}</Markdown>);
    expect(container.querySelector('h1')?.textContent).toBe('Heading');
    expect(container.textContent).toContain('Tail that finished.');
    expect(container.querySelector('.md-stream-tail')).toBeNull();
  });

  it('does not split raw mode documents', () => {
    const { container } = render(
      <Markdown raw streaming>{'# Heading\n\n---\ntitle: x\n---\n\nBody'}</Markdown>,
    );
    expect(container.textContent).toContain('Heading');
    expect(container.textContent).toContain('Body');
  });
});
