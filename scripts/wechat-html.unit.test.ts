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

  it('相对路径图片套细框，块级语法与章节头都转成内联样式', async () => {
    const { renderWechatHtml } = await load();
    const html = renderWechatHtml(
      [
        '## 01 一个章节 | THE FIELD',
        '',
        '章首段。',
        '',
        '### 小节',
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
        '![封面图注](ops/assets/a/cover.png)',
        '',
        '![](ops/assets/a/no-caption.png)',
      ].join('\n'),
    );
    expect(html).toContain('<section style=');
    expect(html).toContain('id="gzh-content"');
    expect(html).toContain('data-role="number"');
    expect(html).toContain('>01<');
    expect(html).toContain('THE FIELD');
    expect(html).toContain('margin:47px 0 18px');
    expect(html).toContain('font-size:15px');
    expect(html).toContain('line-height:30px');
    expect(html).toContain('border:1px solid #d7d7d0');
    expect(html).toContain('border-radius:5px');
    expect(html).toContain('alt="封面图注"');
    expect(html).toContain('data-role="caption"');
    expect(html).toContain('<img src="ops/assets/a/no-caption.png"');
    expect(html.match(/data-role="caption"/g)?.length).toBe(1);
    expect(html).toContain('<h3 style=');
    expect(html).toContain('<blockquote style=');
    expect(html).toContain('<ul style=');
    expect(html).toContain('<ol style=');
    expect(html).toContain('<table style=');
    expect(html).toContain('<pre style=');
    expect(html).toContain('<hr style=');
    expect(html).toContain('1 &lt; 2');
  });

  it('三种强调对齐公众号预设：黑粗判断 / 赭金标签 / 赭金细下划线，且无底色', async () => {
    const { renderWechatHtml } = await load();
    const md = '**主判断** ++概念标签++ __短动作__ %%次要%% !!风险!! `代码` ==旧下划线==';
    const preset = renderWechatHtml(md);
    expect(preset).toContain('font-weight:700;color:#24251f');
    expect(preset).toContain('color:#b17816;font-weight:500');
    expect(preset).toContain('text-decoration:underline 1px #c48a30');
    expect(preset).toContain('color:#8b8c84;font-size:13px');
    expect(preset).toContain('color:#c0392b;font-weight:700');
    expect(preset).toContain('font-family:Menlo,Consolas,monospace');
    expect(preset).toContain('color:#4f504b');
    expect(preset).not.toContain('background:#f6eeee');

    const blue = renderWechatHtml('++标签++', { theme: 'blue' });
    expect(blue).toContain('color:#1e6fd9');
    expect(blue).not.toBe(preset);
    // ink 是旧主题名，别名到 preset；未知主题回退 preset
    expect(renderWechatHtml('**判断**', { theme: 'ink' })).toContain('#24251f');
    expect(renderWechatHtml('**判断**', { theme: 'nope' })).toContain('#24251f');
  });

  it('preview 生成 677px 居中的独立页面并转义标题', async () => {
    const { renderWechatPreview } = await load();
    const page = renderWechatPreview('<p>片段</p>', '标题 <b>');
    expect(page).toContain('<!doctype html>');
    expect(page).toContain('max-width:677px');
    expect(page).toContain('<p>片段</p>');
    expect(page).toContain('标题 &lt;b&gt;');
  });

  it('CLI 读 md 写 fragment 与 preview', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wechat-html-'));
    try {
      const input = join(dir, 'copy.md');
      const out = join(dir, 'wechat.html');
      const preview = join(dir, 'wechat-preview.html');
      writeFileSync(input, '# 我的标题\n\n正文 **重点** ++标签++\n', 'utf8');
      execFileSync(process.execPath, [SCRIPT, input, '--theme', 'warm', '--out', out, '--preview', preview]);
      const fragment = readFileSync(out, 'utf8');
      expect(fragment).toContain('<section style=');
      expect(fragment).toContain('color:#4f504b');
      expect(fragment).toContain('color:#b85c38');
      const page = readFileSync(preview, 'utf8');
      expect(page).toContain('<title>我的标题</title>');
      expect(page).toContain(fragment.trim().slice(0, 40));
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });


  it('--style 风格档案只覆盖白名单 token，叠在当前主题上', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wechat-html-'));
    try {
      const input = join(dir, 'copy.md');
      const out = join(dir, 'wechat.html');
      const profile = join(dir, 'style.json');
      writeFileSync(input, '# 标题\n\n## 01 章节 | LABEL\n\n正文 **重点**\n\n![图注](a.png)\n', 'utf8');
      writeFileSync(
        profile,
        JSON.stringify({
          layout: {
            tokens: {
              color: '#223344',
              accent: '#aa5500',
              fontSize: '16px',
              lineHeight: '32px',
              paraGap: '20px',
              chapterGap: '56px',
              chapterFirstGap: '40px',
              titleSize: '22px',
              imageGap: '44px',
              imageRadius: '8px',
              imagePadding: '6px',
              captionSize: '12px',
              bodyAlign: 'center',
            },
          },
        }),
        'utf8',
      );
      execFileSync(process.execPath, [SCRIPT, input, '--style', profile, '--out', out]);
      const fragment = readFileSync(out, 'utf8');
      expect(fragment).toContain('color:#223344');
      expect(fragment).toContain('color:#aa5500');
      expect(fragment).toContain('font-size:16px');
      expect(fragment).toContain('line-height:32px');
      expect(fragment).toContain('margin:40px 0 20px');
      expect(fragment).toContain('font-size:22px');
      expect(fragment).toContain('margin:44px 0');
      expect(fragment).toContain('border-radius:8px');
      expect(fragment).toContain('padding:6px');
      expect(fragment).toContain('font-size:12px');
      expect(fragment).toContain('text-align:center');
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('features 关掉编号/标签/图框/引用左边框，roles 追加角色样式，note 与高亮可用', async () => {
    const { renderWechatHtml } = await load();
    const md = [
      '## 春熙路商圈 | 路口的茶点',
      '',
      '正文里 {{重点短语}} 要突出。',
      '',
      '::: note',
      '这是一条提示',
      ':::',
      '',
      '> 引用一句',
      '',
      '![图注](a.png)',
      '',
      '## 01 编号章节 | LABEL',
    ].join('\n');
    const html = renderWechatHtml(md, {
      features: {
        chapterNumber: false,
        chapterLabel: false,
        imageFrame: false,
        imageCaption: false,
        quoteBorderLeft: false,
      },
      roles: {
        root: { padding: '0 12px' },
        title: { backgroundColor: '#f7f7f7', border: '2px solid #8ec965', borderRadius: '12px', padding: '6px 14px' },
        body: { letterSpacing: '1px' },
        note: { padding: '10px 14px', backgroundColor: '#f7f7f7' },
        inlineHighlight: { backgroundColor: '#dbeafe', borderRadius: '4px' },
      },
    });
    expect(html).not.toContain('data-role="number"');
    expect(html).not.toContain('data-role="metadata"');
    expect(html).not.toContain('LABEL');
    expect(html).not.toContain('border:1px solid #d7d7d0');
    expect(html).not.toContain('data-role="caption"');
    expect(html).not.toContain('border-left:3px solid');
    expect(html).toContain('border-left:none');
    expect(html).toContain('padding:0 12px');
    expect(html).toContain('background-color:#f7f7f7');
    expect(html).toContain('border:2px solid #8ec965');
    expect(html).toContain('letter-spacing:1px');
    expect(html).toContain('data-role="note"');
    expect(html).toContain('这是一条提示');
    expect(html).toContain('background-color:#dbeafe');
    expect(html).toContain('>重点短语</span>');
    expect(html).toContain('编号章节');
  });

  it('--style 的 roles 拒绝未知属性、注入值与非法背景图', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wechat-html-'));
    try {
      const input = join(dir, 'copy.md');
      writeFileSync(input, '正文', 'utf8');
      const cases = [
        { layout: { roles: { body: { position: 'absolute' } } } },
        { layout: { roles: { body: { color: 'red;background:url(x)' } } } },
        { layout: { roles: { body: { color: 'red !important' } } } },
        { layout: { roles: { title: { backgroundImage: 'url(javascript:alert(1))' } } } },
        { layout: { roles: { title: { backgroundImage: 'url(data:image/png;base64,xx)' } } } },
        { layout: { roles: { title: { transform: 'translateX(10px)' } } } },
        { layout: { roles: { badName: { color: '#fff' } } } },
        { layout: { features: { chapterNumber: 'yes' } } },
      ];
      for (const body of cases) {
        const profile = join(dir, 'bad.json');
        writeFileSync(profile, JSON.stringify(body), 'utf8');
        let code = 0;
        try {
          execFileSync(process.execPath, [SCRIPT, input, '--style', profile], { stdio: 'pipe' });
        } catch (err: unknown) {
          code = (err as { status?: number }).status ?? 0;
        }
        expect(code, JSON.stringify(body)).toBe(2);
      }
      const ok = join(dir, 'ok.json');
      writeFileSync(ok, JSON.stringify({ layout: { roles: { title: { transform: 'rotate(-2deg)' } } } }), 'utf8');
      expect(() => execFileSync(process.execPath, [SCRIPT, input, '--style', ok], { stdio: 'pipe' })).not.toThrow();
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('--style 拒绝未知 token、非颜色/长度值和非法 JSON', () => {
    const dir = mkdtempSync(join(tmpdir(), 'wechat-html-'));
    try {
      const input = join(dir, 'copy.md');
      writeFileSync(input, '正文', 'utf8');
      const cases = [
        { layout: { tokens: { color: 'red;background:url(x)' } } },
        { layout: { tokens: { fontSize: '15px;}body{color:red' } } },
        { layout: { tokens: { fontSize: '500px' } } },
        { layout: { tokens: { bodyAlign: 'justify;color:red' } } },
        { layout: { tokens: { unknownToken: '#fff' } } },
        {},
      ];
      for (const body of cases) {
        const profile = join(dir, 'bad.json');
        writeFileSync(profile, JSON.stringify(body), 'utf8');
        let code = 0;
        try {
          execFileSync(process.execPath, [SCRIPT, input, '--style', profile], { stdio: 'pipe' });
        } catch (err: unknown) {
          code = (err as { status?: number }).status ?? 0;
        }
        expect(code, JSON.stringify(body)).toBe(2);
      }
      const badJson = join(dir, 'bad-json.json');
      writeFileSync(badJson, '{', 'utf8');
      expect(() =>
        execFileSync(process.execPath, [SCRIPT, input, '--style', badJson], { stdio: 'pipe' }),
      ).toThrow();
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
