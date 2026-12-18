import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SCRIPT = join(
  process.cwd(),
  'agent-templates/sino/.claude/skills/ops-produce/references/wechat_html.mjs',
);

async function load() {
  return import(`file://${SCRIPT}`);
}

describe('wechat_html.mjs 公众号排版转换器', () => {
  it('所有文本先转义，危险链接降级为纯文字，图片只收 http(s) 或相对路径', async () => {
    const { renderWechatHtml } = await load();
    const html = renderWechatHtml(
      [
        '# 标题 <script>alert(1)</script>',
        '',
        '正文 **加粗** 与 <img src=x onerror=alert(1)>',
        '',
        '[点击](javascript:alert(1)) 和 [官网](https://example.com)',
        '',
        '![图](data:image/png;base64,xxx)',
        '',
        '![图](javascript:alert(1))',
      ].join('\n'),
    );
    expect(html).not.toContain('<script>');
    expect(html).not.toContain('<img src=x');
    expect(html).toContain('&lt;script&gt;');
    expect(html).not.toContain('javascript:');
    expect(html).not.toContain('data:image');
    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('font-weight:700');
    // 被降级的图片只留说明文字
    expect(html).not.toContain('<img');
  });

  it('相对路径图片保留为 img（本地占位），块级语法都转成内联样式', async () => {
    const { renderWechatHtml } = await load();
    const html = renderWechatHtml(
      [
        '## 小标题',
        '',
        '> 引用',
        '',
        '- 甲',
        '- 乙',
        '',
        '1. 一',
        '2. 二',
        '',
        '| 列 A | 列 B |',
        '| --- | --- |',
        '| 1 | 2 |',
        '',
        '```js',
        'const x = 1 < 2;',
        '```',
        '',
        '---',
        '',
        '![封面](ops/assets/a/cover.png)',
      ].join('\n'),
    );
    expect(html).toContain('<img src="ops/assets/a/cover.png"');
    expect(html).toContain('<h2 style=');
    expect(html).toContain('<blockquote style=');
    expect(html).toContain('<ul style=');
    expect(html).toContain('<ol style=');
    expect(html).toContain('<table style=');
    expect(html).toContain('<pre style=');
    expect(html).toContain('<hr style=');
    expect(html).toContain('1 &lt; 2');
  });

  it('行内标记齐全，且主题色随 --theme 变化', async () => {
    const { renderWechatHtml } = await load();
    const md = '==高亮== ++强调++ %%次要%% !!风险!! `代码`';
    const ink = renderWechatHtml(md, { theme: 'ink' });
    const blue = renderWechatHtml(md, { theme: 'blue' });
    for (const css of ['background:#f6eeee', 'color:#8b1e1e', 'color:#777', 'color:#c0392b', 'font-family:Menlo']) {
      expect(ink, css).toContain(css);
    }
    expect(blue).toContain('color:#1e6fd9');
    expect(blue).not.toBe(ink);
    // 未知主题回退到 ink
    expect(renderWechatHtml('x', { theme: 'nope' })).toContain('#2b2b2b');
  });

  it('preview 生成 680px 居中的独立页面并转义标题', async () => {
    const { renderWechatPreview } = await load();
    const page = renderWechatPreview('<p>片段</p>', '标题 <b>');
    expect(page).toContain('<!doctype html>');
    expect(page).toContain('max-width:680px');
    expect(page).toContain('<p>片段</p>');
    expect(page).toContain('标题 &lt;b&gt;');
  });

  it('CLI 读 md 写 fragment 与 preview', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wechat-html-'));
    try {
      const input = join(dir, 'copy.md');
      const out = join(dir, 'wechat.html');
      const preview = join(dir, 'wechat-preview.html');
      writeFileSync(input, '# 我的标题\n\n正文 **重点**\n', 'utf8');
      execFileSync(process.execPath, [SCRIPT, input, '--theme', 'warm', '--out', out, '--preview', preview]);
      const fragment = readFileSync(out, 'utf8');
      expect(fragment).toContain('<section style=');
      expect(fragment).toContain('color:#33302b');
      expect(fragment).toContain('color:#1f1b16');
      const page = readFileSync(preview, 'utf8');
      expect(page).toContain('<title>我的标题</title>');
      expect(page).toContain(fragment.trim().slice(0, 40));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('CLI 未知主题或缺少入参时退出码 2', () => {
    expect(() => execFileSync(process.execPath, [SCRIPT])).toThrow();
    const dir = mkdtempSync(join(tmpdir(), 'wechat-html-'));
    try {
      const input = join(dir, 'a.md');
      writeFileSync(input, 'x', 'utf8');
      let code = 0;
      try {
        execFileSync(process.execPath, [SCRIPT, input, '--theme', 'nope'], { stdio: 'pipe' });
      } catch (err: unknown) {
        code = (err as { status?: number }).status ?? 0;
      }
      expect(code).toBe(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
