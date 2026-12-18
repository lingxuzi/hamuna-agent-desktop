#!/usr/bin/env node
// 公众号长文 Markdown → 微信内联样式 HTML（零依赖，Node 18+）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// 用法：node wechat_html.mjs <正文.md> [--theme ink|blue|warm] [--out fragment.html] [--preview preview.html]
// 不写 --out 时把正文片段打到 stdout；--preview 输出 680px 居中独立页面用于本地审稿。
// 安全边界：所有文本先转义；链接/图片只接受 http(s) 或相对路径，javascript:/data:/vbscript: 降级为文本。

const THEMES = {
  ink: {
    color: '#2b2b2b',
    muted: '#777',
    strong: '#111',
    accent: '#8b1e1e',
    accentBg: '#f6eeee',
    codeBg: '#f4f4f4',
    border: '#d9d9d9',
    quoteBg: '#faf7f7',
  },
  blue: {
    color: '#333',
    muted: '#76808c',
    strong: '#111',
    accent: '#1e6fd9',
    accentBg: '#eef5ff',
    codeBg: '#f2f4f7',
    border: '#dce4ee',
    quoteBg: '#f4f8ff',
  },
  warm: {
    color: '#33302b',
    muted: '#8a7f72',
    strong: '#1f1b16',
    accent: '#b85c38',
    accentBg: '#fbf1ea',
    codeBg: '#f6f2ec',
    border: '#e6ddd2',
    quoteBg: '#fdf8f4',
  },
};

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function isSafeUrl(url, allowRelative = false) {
  const value = String(url || '').trim();
  if (!value) return false;
  if (/^(https?:)?\/\//i.test(value)) return true;
  if (/^mailto:/i.test(value)) return true;
  if (allowRelative && !/^[a-z][a-z0-9+.-]*:/i.test(value) && !value.startsWith('//')) return true;
  return false;
}

function attr(value) {
  return escapeHtml(value).replace(/\n/g, ' ');
}

function inline(text, t) {
  const codeSpans = [];
  let src = String(text ?? '').replace(/\r\n?/g, '\n');
  src = src.replace(/`([^`]+)`/g, (_, code) => {
    const i = codeSpans.push(`<code style="font-family:Menlo,Consolas,monospace;font-size:14px;padding:2px 5px;border-radius:3px;background:${t.codeBg};color:${t.accent};">${escapeHtml(code)}</code>`) - 1;
    return `\u0000C${i}\u0000`;
  });
  const linkSpans = [];
  src = src.replace(/\[([^\]]+)\]\(([^)\s]+)(?:\s+"[^"]*")?\)/g, (_, label, url) => {
    const safe = isSafeUrl(url);
    const inner = `<span>${escapeHtml(label)}</span>`;
    const html = safe
      ? `<a href="${attr(url)}" style="color:${t.accent};text-decoration:underline;">${escapeHtml(label)}</a>`
      : inner;
    const i = linkSpans.push(html) - 1;
    return `\u0000L${i}\u0000`;
  });
  let out = escapeHtml(src);
  const wrap = (pattern, open, close) => {
    out = out.replace(pattern, (_, body) => `${open}${body}${close}`);
  };
  wrap(/\*\*([^*]+)\*\*/g, `<strong style="font-weight:700;color:${t.strong};">`, '</strong>');
  wrap(/==([^=]+)==/g, `<span style="background:${t.accentBg};padding:1px 4px;border-radius:2px;">`, '</span>');
  wrap(/\+\+([^+]+)\+\+/g, `<span style="color:${t.accent};font-weight:600;">`, '</span>');
  wrap(/%%([^%]+)%%/g, `<span style="color:${t.muted};font-size:14px;">`, '</span>');
  wrap(/!!([^!]+)!!/g, '<span style="color:#c0392b;font-weight:700;">', '</span>');
  out = out.replace(/\u0000C(\d+)\u0000/g, (_, i) => codeSpans[Number(i)]);
  out = out.replace(/\u0000L(\d+)\u0000/g, (_, i) => linkSpans[Number(i)]);
  return out;
}

function parseTable(lines, t) {
  const rows = lines.map((line) =>
    line.trim().replace(/^\|/, '').replace(/\|$/, '').split('|').map((c) => c.trim()),
  );
  const hasHeader = rows.length >= 2 && rows[1].every((cell) => /^:?-{2,}:?$/.test(cell));
  const header = hasHeader ? rows[0] : null;
  const body = hasHeader ? rows.slice(2) : rows;
  const cell = (tag, content) =>
    `<${tag} style="padding:8px 10px;border:1px solid ${t.border};font-size:14px;line-height:1.6;text-align:left;">${inline(content, t)}</${tag}>`;
  const parts = ['<table style="width:100%;border-collapse:collapse;margin:0 0 18px;">'];
  if (header) parts.push(`<thead><tr>${header.map((c) => cell('th', c)).join('')}</tr></thead>`);
  parts.push(`<tbody>${body.map((r) => `<tr>${r.map((c) => cell('td', c)).join('')}</tr>`).join('')}</tbody>`);
  parts.push('</table>');
  return parts.join('');
}

function blocks(markdown, t) {
  const lines = String(markdown ?? '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;
  const paragraph = (chunk) =>
    `<p style="margin:0 0 18px;font-size:16px;line-height:1.8;color:${t.color};">${chunk.join('<br>')}</p>`;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      i += 1;
      continue;
    }
    if (trimmed.startsWith('```')) {
      i += 1;
      const code = [];
      while (i < lines.length && !lines[i].trim().startsWith('```')) {
        code.push(lines[i]);
        i += 1;
      }
      i += 1;
      out.push(
        `<pre style="margin:0 0 18px;padding:14px;border-radius:4px;background:${t.codeBg};overflow-x:auto;"><code style="font-family:Menlo,Consolas,monospace;font-size:13px;line-height:1.7;color:${t.color};">${escapeHtml(code.join('\n'))}</code></pre>`,
      );
      continue;
    }
    const heading = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      const tag = `h${level}`;
      const style =
        level === 1
          ? `margin:0 0 22px;font-size:22px;line-height:1.4;font-weight:700;color:${t.strong};`
          : level === 2
            ? `margin:26px 0 14px;padding-left:10px;border-left:4px solid ${t.accent};font-size:18px;line-height:1.5;font-weight:700;color:${t.strong};`
            : `margin:22px 0 12px;font-size:16px;line-height:1.6;font-weight:700;color:${t.strong};`;
      out.push(`<${tag} style="${style}">${inline(heading[2], t)}</${tag}>`);
      i += 1;
      continue;
    }
    if (/^(-{3,}|\*{3,}|={3,})$/.test(trimmed)) {
      out.push(`<hr style="margin:26px 0;border:0;border-top:1px solid ${t.border};">`);
      i += 1;
      continue;
    }
    if (trimmed.startsWith('>')) {
      const quoted = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoted.push(inline(lines[i].trim().replace(/^>\s?/, ''), t));
        i += 1;
      }
      out.push(
        `<blockquote style="margin:0 0 18px;padding:12px 16px;border-left:3px solid ${t.accent};background:${t.quoteBg};color:${t.muted};font-size:15px;line-height:1.75;">${quoted.join('<br>')}</blockquote>`,
      );
      continue;
    }
    if (trimmed.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const table = [];
      while (i < lines.length && lines[i].trim().includes('|')) {
        table.push(lines[i]);
        i += 1;
      }
      out.push(parseTable(table, t));
      continue;
    }
    if (/^([-*•]|\d+\.)\s+/.test(trimmed)) {
      const ordered = /^\d+\.\s+/.test(trimmed);
      const items = [];
      while (i < lines.length && /^([-*•]|\d+\.)\s+/.test(lines[i].trim())) {
        items.push(lines[i].trim().replace(/^([-*•]|\d+\.)\s+/, ''));
        i += 1;
      }
      const tag = ordered ? 'ol' : 'ul';
      out.push(
        `<${tag} style="margin:0 0 18px;padding-left:24px;color:${t.color};font-size:16px;line-height:1.8;">${items
          .map((it) => `<li style="margin:0 0 8px;">${inline(it, t)}</li>`)
          .join('')}</${tag}>`,
      );
      continue;
    }
    const image = trimmed.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/);
    if (image) {
      const src = image[2];
      if (isSafeUrl(src, true)) {
        out.push(
          `<img src="${attr(src)}" alt="${attr(image[1])}" style="display:block;max-width:100%;height:auto;margin:16px auto;border-radius:4px;">`,
        );
      } else {
        out.push(paragraph([inline(image[1] || '图片', t)]));
      }
      i += 1;
      continue;
    }
    const chunk = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !/^(#{1,3})\s+/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,}|={3,})$/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('>') &&
      !/^([-*•]|\d+\.)\s+/.test(lines[i].trim()) &&
      !/^!\[[^\]]*\]\([^)]+\)$/.test(lines[i].trim())
    ) {
      chunk.push(inline(lines[i].trim(), t));
      i += 1;
    }
    if (chunk.length) out.push(paragraph(chunk));
  }
  return out.join('\n');
}

export function renderWechatHtml(markdown, { theme = 'ink' } = {}) {
  const t = THEMES[theme] || THEMES.ink;
  return `<section style="font-size:16px;line-height:1.8;color:${t.color};letter-spacing:0.5px;word-break:break-word;">\n${blocks(markdown, t)}\n</section>`;
}

export function renderWechatPreview(fragment, title = '公众号排版预览') {
  return `<!doctype html>
<html lang="zh-CN">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;background:#f2f2f2;">
<main style="max-width:680px;margin:0 auto;padding:40px 24px;background:#fff;box-sizing:border-box;">
${fragment}
</main>
</body>
</html>`;
}

function main(argv) {
  const args = argv.slice(2);
  const input = args.find((a) => !a.startsWith('--'));
  const get = (flag) => {
    const idx = args.indexOf(flag);
    return idx >= 0 ? args[idx + 1] : undefined;
  };
  if (!input) {
    console.error('用法: node wechat_html.mjs <正文.md> [--theme ink|blue|warm] [--out fragment.html] [--preview preview.html]');
    process.exit(2);
  }
  const markdown = fs.readFileSync(input, 'utf8');
  const theme = get('--theme') || 'ink';
  if (!THEMES[theme]) {
    console.error(`未知主题: ${theme}（可选: ${Object.keys(THEMES).join(' / ')}）`);
    process.exit(2);
  }
  const fragment = renderWechatHtml(markdown, { theme });
  const out = get('--out');
  if (out) fs.writeFileSync(out, fragment, 'utf8');
  else process.stdout.write(`${fragment}\n`);
  const preview = get('--preview');
  if (preview) {
    const title = markdown.match(/^#\s+(.+)$/m)?.[1] || '公众号排版预览';
    fs.writeFileSync(preview, renderWechatPreview(fragment, title), 'utf8');
  }
  if (out) console.log(path.resolve(out));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv);
}
