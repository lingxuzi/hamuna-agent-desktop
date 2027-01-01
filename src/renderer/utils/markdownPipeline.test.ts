import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import ReactMarkdown from 'react-markdown';
import { describe, expect, it } from 'vitest';

import {
  MARKDOWN_REMARK_PLUGINS_DEFAULT,
  composeRehypePlugins,
  contentMayContainMath,
  contentMayContainRawHtml,
  loadKatexPlugin,
  loadRehypeRawPlugin,
} from './markdownPipeline';

async function renderMarkdown(
  markdown: string,
  options: { raw?: boolean; katex?: boolean } = {},
): Promise<string> {
  const [raw, katex] = await Promise.all([
    options.raw ? loadRehypeRawPlugin() : null,
    options.katex ? loadKatexPlugin() : null,
  ]);
  return renderToStaticMarkup(
    React.createElement(
      ReactMarkdown,
      {
        remarkPlugins: MARKDOWN_REMARK_PLUGINS_DEFAULT,
        rehypePlugins: composeRehypePlugins({ raw, katex }),
      },
      markdown,
    ),
  );
}

describe('markdownPipeline sanitization', () => {
  it('strips raw HTML classes and inline styles that can escape the message bounds', async () => {
    const html = await renderMarkdown([
      '<div class="fixed inset-0 z-[9999] bg-black/50" style="position: fixed; inset: 0; z-index: 9999; background: rgba(0,0,0,.5)">遮罩</div>',
      '<span class="fixed inset-0 bg-black/50" style="position: fixed; inset: 0">span</span>',
    ].join('\n'), { raw: true });

    expect(html).toContain('<div');
    expect(html).toContain('遮罩');
    expect(html).toContain('<span>span</span>');
    expect(html).not.toContain('class=');
    expect(html).not.toContain('style=');
    expect(html).not.toContain('fixed');
    expect(html).not.toContain('inset-0');
    expect(html).not.toContain('z-[9999]');
    expect(html).not.toContain('position:fixed');
  });

  it('keeps safe semantic raw HTML tags', async () => {
    const html = await renderMarkdown('H<sub>2</sub>O + x<sup>2</sup> <mark>ok</mark>', { raw: true });

    expect(html).toContain('H<sub>2</sub>O');
    expect(html).toContain('x<sup>2</sup>');
    expect(html).toContain('<mark>ok</mark>');
  });

  it('keeps raw HTML out of the static plugin chain so rehype-raw loads on demand', async () => {
    const html = await renderMarkdown('<div>raw</div>');

    expect(html).not.toContain('<div>');
    expect(html).not.toContain('raw');
  });

  it('detects raw HTML without treating autolinks as tags', () => {
    expect(contentMayContainRawHtml('<details><summary>x</summary></details>')).toBe(true);
    expect(contentMayContainRawHtml('line<br/>next')).toBe(true);
    expect(contentMayContainRawHtml('<https://example.com>')).toBe(false);
    expect(contentMayContainRawHtml('plain text with 3 < 5')).toBe(false);
  });

  it('keeps fenced HTML as escaped code instead of live DOM', async () => {
    const html = await renderMarkdown('```tsx\n<div className="fixed inset-0">x</div>\n```');

    expect(html).toContain('<pre>');
    expect(html).toContain('<code class="language-tsx">');
    expect(html).toContain('&lt;div className=&quot;fixed inset-0&quot;&gt;x&lt;/div&gt;');
    expect(html).not.toContain('<div class="fixed');
  });

  it('keeps KaTeX out of the static plugin chain so its chunk loads on demand', async () => {
    const html = await renderMarkdown('$x$');

    expect(html).not.toContain('class="katex"');
    expect(contentMayContainMath('$x$')).toBe(true);
    expect(contentMayContainMath('plain text')).toBe(false);
  });

  it('keeps KaTeX-generated classes because math rendering runs after sanitize', async () => {
    const html = await renderMarkdown('$x$', { katex: true });

    expect(html).toContain('class="katex"');
    expect(html).toContain('class="katex-mathml"');
    expect(html).toContain('class="katex-html"');
  });
});
