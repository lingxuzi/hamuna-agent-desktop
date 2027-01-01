/**
 * On-demand rehype plugins contract.
 *
 * rehype-raw and KaTeX stay out of the Markdown chunk and are fetched only when
 * content needs them; the component then re-renders once with the plugin in its
 * ordered slot. The first version of this hook passed the loaded plugin
 * (a function) straight to setState, so React invoked it as a state updater
 * and stored the returned transformer — which then crashed every math/raw
 * message. These tests render through the real Markdown component so that
 * regressions surface here.
 */
import { render, waitFor } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';

// Until the KaTeX plugin resolves, remark-math renders math as a fenced code
// block; the real CodeBlock needs the theme provider, which is irrelevant to
// this contract.
vi.mock('./markdown/CodeBlock', () => ({
  default: ({ children }: { children: string }) => <pre>{children}</pre>,
}));

import Markdown from './Markdown';

describe('Markdown on-demand rehype plugins', () => {
  it('renders KaTeX math after the plugin loads asynchronously', async () => {
    const { container } = render(<Markdown>{'$x^2$'}</Markdown>);

    await waitFor(() => {
      expect(container.querySelector('.katex')).not.toBeNull();
    });
    expect(container.querySelector('.katex-html')).not.toBeNull();
  });

  it('renders raw HTML tags after rehype-raw loads asynchronously', async () => {
    const { container } = render(
      <Markdown>{'<details open><summary>标题</summary>内容</details>'}</Markdown>,
    );

    await waitFor(() => {
      expect(container.querySelector('details')).not.toBeNull();
    });
    expect(container.querySelector('summary')?.textContent).toBe('标题');
  });
});
