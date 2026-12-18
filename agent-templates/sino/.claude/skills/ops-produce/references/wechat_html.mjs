#!/usr/bin/env node
// 公众号长文 Markdown → 微信内联样式 HTML（零依赖，Node 18+）。
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
// 默认预设来自公众号排版 skill：正文 15px / 行高 30px / 段距 18px / 无底色 / 赭金强调。
// 用法：node wechat_html.mjs <正文.md> [--theme preset|blue|warm] [--style profile.json] [--out fragment.html] [--preview preview.html]
// 不写 --out 时把正文片段打到 stdout；--preview 输出手机宽度审稿页。
// 安全边界：所有文本先转义；链接/图片只接受 http(s) 或相对路径，javascript:/data:/vbscript: 降级为文本。

const FONT =
  '-apple-system,system-ui,PingFang SC,Hiragino Sans GB,Microsoft YaHei,sans-serif';

const THEMES = {
  preset: {
    color: '#4f504b',
    muted: '#8b8c84',
    meta: '#777870',
    strong: '#24251f',
    accent: '#b17816',
    accentLine: '#c48a30',
    codeBg: '#f4f4f4',
    border: '#d7d7d0',
    quoteColor: '#595757',
  },
  blue: {
    color: '#4f504b',
    muted: '#76808c',
    meta: '#6f7a87',
    strong: '#1f2937',
    accent: '#1e6fd9',
    accentLine: '#5b9be6',
    codeBg: '#f2f4f7',
    border: '#dce4ee',
    quoteColor: '#3f4a57',
  },
  warm: {
    color: '#4f504b',
    muted: '#8a7f72',
    meta: '#7d7265',
    strong: '#1f1b16',
    accent: '#b85c38',
    accentLine: '#d08a61',
    codeBg: '#f6f2ec',
    border: '#e6ddd2',
    quoteColor: '#595046',
  },
};
THEMES.ink = THEMES.preset;

// 版式尺度默认值。--style 传入的风格档案只能覆盖白名单 token，避免把任意 CSS 注进来。
const TYPE_TOKENS = {
  fontSize: '15px',
  lineHeight: '30px',
  paraGap: '18px',
  chapterGap: '48px',
  chapterFirstGap: '47px',
  titleSize: '21px',
  chapterNumberSize: '34px',
  imageGap: '48px',
  imageRadius: '5px',
  imagePadding: '4px',
  captionSize: '11px',
  bodyAlign: 'justify',
  titleAlign: 'left',
};

const ALIGN_TOKEN_KEYS = new Set(['bodyAlign', 'titleAlign']);
const ALIGN_VALUES = new Set(['left', 'center', 'justify']);

// 复杂版式的「角色样式」：风格档案可用 layout.roles 给某类区块追加声明，叠在内置样式之后。
// 只收视觉属性，值走白名单校验，禁止注入分号 / 花括号 / url()（backgroundImage 单独校验）。
const FEATURE_DEFAULTS = {
  chapterNumber: true,
  chapterLabel: true,
  imageFrame: true,
  imageCaption: true,
  quoteBorderLeft: true,
};
const ROLE_PROPS = new Set([
  'fontSize', 'fontWeight', 'lineHeight', 'letterSpacing', 'color', 'textAlign',
  'textDecoration', 'fontStyle', 'margin', 'padding', 'backgroundColor', 'border',
  'borderTop', 'borderBottom', 'borderLeft', 'borderRight', 'borderRadius', 'boxShadow',
  'textShadow', 'width', 'maxWidth', 'display', 'transform', 'opacity', 'backgroundImage',
  'backgroundSize', 'backgroundRepeat', 'backgroundPosition',
]);
const UNSAFE_CSS = /[;{}<>\\@]|!important|expression|javascript:|url\(/i;
const ROLE_COLOR = /^(?:#[0-9a-fA-F]{3}|#[0-9a-fA-F]{6}|none|transparent)$/;
const BG_URL = /^url\(\s*(['"]?)([^'"()]+)\1\s*\)$/;
const KNOWN_ROLES = new Set(['root','title','body','number','metadata','chapter','image','imageFrame','imageEl','caption','quote','note','inlineHighlight','h1','h3','hr','list']);
const SAFE_PREFIX = (path) => /^(https?:)?\/\//i.test(path) || !/^[a-z][a-z0-9+.-]*:/i.test(path);

const COLOR_TOKEN_KEYS = new Set([
  'color',
  'muted',
  'meta',
  'strong',
  'accent',
  'accentLine',
  'codeBg',
  'border',
  'quoteColor',
]);
const LENGTH_TOKEN_KEYS = new Set(Object.keys(TYPE_TOKENS).filter((k) => !ALIGN_TOKEN_KEYS.has(k)));
const HEX_COLOR = /^#(?:[0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/;
const PX_LENGTH = /^\d{1,3}(?:\.\d{1,2})?px$/;

function sanitizeTokens(raw) {
  if (raw == null) return {};
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('layout.tokens 必须是对象');
  }
  const out = {};
  for (const [key, value] of Object.entries(raw)) {
    if (ALIGN_TOKEN_KEYS.has(key)) {
      if (typeof value !== 'string' || !ALIGN_VALUES.has(value)) {
        throw new Error(`token ${key} 只能是 left / center / justify`);
      }
      out[key] = value;
    } else if (COLOR_TOKEN_KEYS.has(key)) {
      if (typeof value !== 'string' || !HEX_COLOR.test(value)) {
        throw new Error(`token ${key} 必须是 #rgb 或 #rrggbb 颜色`);
      }
      out[key] = value;
    } else if (LENGTH_TOKEN_KEYS.has(key)) {
      if (typeof value !== 'string' || !PX_LENGTH.test(value)) {
        throw new Error(`token ${key} 必须是 px 长度`);
      }
      const n = Number.parseFloat(value);
      if (n < 0 || n > 200) throw new Error(`token ${key} 超出 0–200px 范围`);
      out[key] = value;
    } else {
      throw new Error(`未知排版 token: ${key}`);
    }
  }
  return out;
}

function sanitizeFeatures(raw) {
  const out = { ...FEATURE_DEFAULTS };
  if (raw == null) return out;
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('layout.features 必须是对象');
  }
  for (const [key, value] of Object.entries(raw)) {
    if (!(key in FEATURE_DEFAULTS)) continue;
    if (typeof value !== 'boolean') throw new Error(`feature ${key} 必须是布尔值`);
    out[key] = value;
  }
  return out;
}

function sanitizeRoles(raw) {
  if (raw == null) return {};
  if (typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('layout.roles 必须是对象');
  }
  const out = {};
  for (const [role, props] of Object.entries(raw)) {
    if (!/^[a-zA-Z][a-zA-Z0-9]*$/.test(role) || !KNOWN_ROLES.has(role)) throw new Error(`未知或非法角色名: ${role}`);
    if (!props || typeof props !== 'object' || Array.isArray(props)) {
      throw new Error(`layout.roles.${role} 必须是对象`);
    }
    const clean = {};
    for (const [prop, value] of Object.entries(props)) {
      if (!ROLE_PROPS.has(prop)) throw new Error(`未知角色属性: ${role}.${prop}`);
      if (typeof value !== 'string' || !value.trim() || value.length > 200) {
        throw new Error(`角色属性 ${role}.${prop} 必须是不超过 200 字的字符串`);
      }
      if (prop === 'backgroundImage') {
        if (value === 'none') {
          clean[prop] = value;
          continue;
        }
        const m = value.match(BG_URL);
        if (!m || !SAFE_PREFIX(m[2].trim())) {
          throw new Error(`角色属性 ${role}.backgroundImage 只接受 none 或本地/相对/http(s) url(...)`);
        }
      } else if (prop === 'color' || prop === 'backgroundColor') {
        if (!ROLE_COLOR.test(value)) throw new Error(`角色属性 ${role}.${prop} 必须是 #rgb / #rrggbb / none / transparent`);
      } else if (prop === 'textAlign') {
        if (!ALIGN_VALUES.has(value)) throw new Error(`角色属性 ${role}.${prop} 只能是 left / center / justify`);
      } else if (prop === 'transform') {
        if (!/^rotate\(-?\d{1,3}(?:\.\d+)?deg\)$/.test(value)) {
          throw new Error(`角色属性 ${role}.transform 只接受 rotate(<角度>deg)`);
        }
      } else if (prop === 'opacity') {
        if (!/^(?:0|1|0?\.\d{1,2})$/.test(value)) throw new Error(`角色属性 ${role}.opacity 只能是 0–1`);
      } else if (UNSAFE_CSS.test(value)) {
        throw new Error(`角色属性 ${role}.${prop} 含不允许的字符或函数`);
      }
      clean[prop] = value;
    }
    out[role] = clean;
  }
  return out;
}

function loadStyleProfile(file) {
  let profile;
  try {
    profile = JSON.parse(fs.readFileSync(file, 'utf8'));
  } catch (err) {
    throw new Error(`无法读取风格档案 ${file}: ${err.message}`);
  }
  if (!profile || typeof profile !== 'object' || !profile.layout || typeof profile.layout !== 'object') {
    throw new Error('风格档案缺 layout 对象');
  }
  return {
    tokens: sanitizeTokens(profile.layout.tokens),
    features: sanitizeFeatures(profile.layout.features),
    roles: sanitizeRoles(profile.layout.roles),
  };
}

function roleCss(roles, role) {
  const props = roles && roles[role];
  if (!props) return '';
  return Object.entries(props)
    .map(([k, v]) => `${k.replace(/[A-Z]/g, (m) => `-${m.toLowerCase()}`)}:${v}`)
    .join(';');
}

function extend(style, roles, role) {
  const extra = roleCss(roles, role);
  return extra ? `${style};${extra}` : style;
}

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

function inline(text, t, roles) {
  const codeSpans = [];
  let src = String(text ?? '').replace(/\r\n?/g, '\n');
  src = src.replace(/`([^`]+)`/g, (_, code) => {
    const i =
      codeSpans.push(
        `<code style="font-family:Menlo,Consolas,monospace;font-size:13px;padding:2px 5px;border-radius:3px;background:${t.codeBg};color:${t.accent};">${escapeHtml(code)}</code>`,
      ) - 1;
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
  // 三种强调：黑粗＝核心判断；橙色中等字重＝概念/并列标签；橙色细下划线＝短动作。
  wrap(/\*\*([^*]+)\*\*/g, `<strong style="font-weight:700;color:${t.strong};">`, '</strong>');
  wrap(/\+\+([^+]+)\+\+/g, `<span style="color:${t.accent};font-weight:500;">`, '</span>');
  wrap(
    /__([^_]+)__/g,
    `<span style="text-decoration:underline 1px ${t.accentLine};">`,
    '</span>',
  );
  wrap(
    /==([^=]+)==/g,
    `<span style="text-decoration:underline 1px ${t.accentLine};">`,
    '</span>',
  );
  wrap(
    /\{\{([^}]+)\}\}/g,
    `<span style="${extend(`font-weight:600;color:${t.accent};`, roles, 'inlineHighlight')}">`,
    '</span>',
  );
  wrap(/%%([^%]+)%%/g, `<span style="color:${t.muted};font-size:13px;">`, '</span>');
  wrap(/!!([^!]+)!!/g, '<span style="color:#c0392b;font-weight:700;">', '</span>');
  out = out.replace(/\u0000C(\d+)\u0000/g, (_, i) => codeSpans[Number(i)]);
  out = out.replace(/\u0000L(\d+)\u0000/g, (_, i) => linkSpans[Number(i)]);
  return out;
}

function parseTable(lines, t, roles) {
  const rows = lines.map((line) =>
    line
      .trim()
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split('|')
      .map((c) => c.trim()),
  );
  const hasHeader = rows.length >= 2 && rows[1].every((cell) => /^:?-{2,}:?$/.test(cell));
  const header = hasHeader ? rows[0] : null;
  const body = hasHeader ? rows.slice(2) : rows;
  const cell = (tag, content) =>
    `<${tag} style="padding:8px 10px;border:1px solid ${t.border};font-size:14px;line-height:1.6;text-align:left;color:${t.color};">${inline(content, t, roles)}</${tag}>`;
  const parts = ['<table style="width:100%;border-collapse:collapse;margin:0 0 18px;">'];
  if (header) parts.push(`<thead><tr>${header.map((c) => cell('th', c)).join('')}</tr></thead>`);
  parts.push(
    `<tbody>${body.map((r) => `<tr>${r.map((c) => cell('td', c)).join('')}</tr>`).join('')}</tbody>`,
  );
  parts.push('</table>');
  return parts.join('');
}

function chapterHeading(text, t, features, roles) {
  const m = text.match(/^(\d{1,2})[.、\s]+(.+?)(?:\s*[|｜]\s*(.+))?$/);
  if (!m || features.chapterNumber === false) {
    const titleText = m ? m[2].trim() : text;
    const label = m && m[3] && features.chapterLabel !== false ? m[3].trim() : '';
    const labelRow = label
      ? `<section style="display:flex;align-items:center;justify-content:${t.titleAlign === 'center' ? 'center' : 'flex-start'};margin-top:8px;">
  <p data-role="metadata" style="${extend(`margin:0 10px 0 0;width:48px;flex-shrink:0;font-size:8px;font-weight:800;letter-spacing:2px;color:${t.accent};`, roles, 'metadata')}">PART</p>
  <p data-role="metadata" style="${extend(`margin:0;font-size:10px;line-height:1.4;font-weight:700;letter-spacing:1.5px;color:${t.meta};`, roles, 'metadata')}">${escapeHtml(label)}</p>
</section>`
      : '';
    return `<section style="${extend(`margin:${t.chapterGap} 0 20px;text-align:${t.titleAlign};`, roles, 'chapter')}"><h2 data-role="title" style="${extend(`display:inline-block;margin:0;font-size:${t.titleSize};line-height:1.35;font-weight:800;color:${t.accent};text-align:left;`, roles, 'title')}">${inline(titleText, t, roles)}</h2>${labelRow}</section>`;
  }
  const [, number, title, label] = m;
  const labelRow = label
    ? `<section style="display:flex;align-items:center;margin-top:8px;">
  <p data-role="metadata" style="${extend(`margin:0 10px 0 0;width:48px;flex-shrink:0;font-size:8px;font-weight:800;letter-spacing:2px;color:${t.accent};`, roles, 'metadata')}">PART</p>
  <p data-role="metadata" style="${extend(`margin:0;font-size:10px;line-height:1.4;font-weight:700;letter-spacing:1.5px;color:${t.meta};`, roles, 'metadata')}">${escapeHtml(label.trim())}</p>
</section>`
    : '';
  return `<section style="${extend(`margin:${t.chapterGap} 0 0;`, roles, 'chapter')}">
<section style="display:flex;align-items:baseline;">
<section style="width:48px;flex-shrink:0;margin-right:10px;"><p data-role="number" style="${extend(`margin:0;font-size:${t.chapterNumberSize};font-weight:800;line-height:1;letter-spacing:-1.5px;color:${t.accent};white-space:nowrap;word-break:keep-all;`, roles, 'number')}">${number.padStart(2, '0')}</p></section>
<section data-role="title" style="flex:1;min-width:0;"><p style="${extend(`margin:0;font-size:${t.titleSize};font-weight:800;line-height:1.35;color:${t.accent};text-align:left;`, roles, 'title')}">${inline(title.trim(), t, roles)}</p></section>
</section>
${labelRow}
</section>`;
}

function blocks(markdown, t, features, roles) {
  const lines = String(markdown ?? '').replace(/\r\n?/g, '\n').split('\n');
  const out = [];
  let i = 0;
  let pendingChapterGap = false;
  const paragraph = (chunk, first = false) =>
    `<p data-role="body"${first ? ' data-group-break' : ''} style="${extend(`margin:${first ? t.chapterFirstGap : '0'} 0 ${t.paraGap};font-size:${t.fontSize};color:${t.color};letter-spacing:0.05px;line-height:${t.lineHeight};text-align:${t.bodyAlign};`, roles, 'body')}">${chunk.join('<br>')}</p>`;

  const emit = (html) => {
    out.push(html);
    pendingChapterGap = false;
  };

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();
    if (!trimmed) {
      i += 1;
      continue;
    }
    if (/^:::\s*note\s*$/.test(trimmed)) {
      i += 1;
      const note = [];
      while (i < lines.length && !/^:::\s*$/.test(lines[i].trim())) {
        if (lines[i].trim()) note.push(inline(lines[i].trim(), t, roles));
        i += 1;
      }
      if (i < lines.length) i += 1;
      emit(
        `<section data-role="note" style="${extend(`margin:0 0 ${t.paraGap};font-size:${t.fontSize};color:${t.color};line-height:${t.lineHeight};text-align:${t.bodyAlign};`, roles, 'note')}">${note.join('<br>')}</section>`,
      );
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
      emit(
        `<pre style="margin:0 0 18px;padding:14px;border-radius:4px;background:${t.codeBg};overflow-x:auto;"><code style="font-family:Menlo,Consolas,monospace;font-size:13px;line-height:1.7;color:${t.color};">${escapeHtml(code.join('\n'))}</code></pre>`,
      );
      continue;
    }
    const heading = trimmed.match(/^(#{1,3})\s+(.*)$/);
    if (heading) {
      const level = heading[1].length;
      if (level === 2) {
        emit(chapterHeading(heading[2], t, features, roles));
        pendingChapterGap = true;
      } else if (level === 1) {
        emit(
          `<h1 style="${extend(`margin:0 0 22px;font-size:21px;line-height:1.4;font-weight:800;color:${t.strong};`, roles, 'h1')}">${inline(heading[2], t, roles)}</h1>`,
        );
      } else {
        emit(
          `<h3 style="${extend(`margin:26px 0 12px;font-size:17px;line-height:1.5;font-weight:700;color:${t.strong};`, roles, 'h3')}">${inline(heading[2], t, roles)}</h3>`,
        );
      }
      i += 1;
      continue;
    }
    if (/^(-{3,}|\*{3,}|={3,})$/.test(trimmed)) {
      emit(`<hr style="${extend(`margin:${t.imageGap} 0;border:0;border-top:1px solid ${t.border};`, roles, 'hr')}">`);
      i += 1;
      continue;
    }
    if (trimmed.startsWith('>')) {
      const quoted = [];
      while (i < lines.length && lines[i].trim().startsWith('>')) {
        quoted.push(inline(lines[i].trim().replace(/^>\s?/, ''), t, roles));
        i += 1;
      }
      const leftBorder = features.quoteBorderLeft ? `3px solid ${t.accent}` : 'none';
      emit(
        `<blockquote style="${extend(`margin:0 0 ${t.paraGap};padding:2px 0 2px 14px;border-left:${leftBorder};color:${t.quoteColor};font-size:${t.fontSize};line-height:${t.lineHeight};text-align:${t.bodyAlign};`, roles, 'quote')}">${quoted.join('<br>')}</blockquote>`,
      );
      continue;
    }
    if (trimmed.includes('|') && i + 1 < lines.length && /^\s*\|?\s*:?-{2,}/.test(lines[i + 1])) {
      const table = [];
      while (i < lines.length && lines[i].trim().includes('|')) {
        table.push(lines[i]);
        i += 1;
      }
      emit(parseTable(table, t, roles));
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
      emit(
        `<${tag} style="${extend(`margin:0 0 ${t.paraGap};padding-left:24px;color:${t.color};font-size:${t.fontSize};line-height:${t.lineHeight};`, roles, 'list')}">${items
          .map((it) => `<li style="margin:0 0 8px;">${inline(it, t, roles)}</li>`)
          .join('')}</${tag}>`,
      );
      continue;
    }
    const image = trimmed.match(/^!\[([^\]]*)\]\(([^)\s]+)(?:\s+"[^"]*")?\)$/);
    if (image) {
      const src = image[2];
      if (isSafeUrl(src, true)) {
        const caption = features.imageCaption === false ? '' : image[1].trim();
        const frameStyle = features.imageFrame
          ? `border:1px solid ${t.border};border-radius:${t.imageRadius};overflow:hidden;padding:${t.imagePadding};`
          : 'overflow:hidden;';
        emit(
          `<section style="${extend(`margin:${t.imageGap} 0;`, roles, 'image')}">
<section style="${extend(frameStyle, roles, 'imageFrame')}"><img src="${attr(src)}" alt="${attr(caption)}" style="${extend(`width:100%;height:auto;display:block;border-radius:${t.imageRadius};`, roles, 'imageEl')}"></section>${caption ? `\n<p data-role="caption" style="${extend(`margin:8px 0 0;font-size:${t.captionSize};line-height:1.7;color:${t.muted};text-align:center;letter-spacing:0;`, roles, 'caption')}">${inline(caption, t, roles)}</p>` : ''}
</section>`,
        );
      } else {
        emit(paragraph([inline(image[1] || '图片', t, roles)]));
      }
      i += 1;
      continue;
    }
    const afterChapter = pendingChapterGap;
    const chunk = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !lines[i].trim().startsWith('```') &&
      !/^:::\s*note\s*$/.test(lines[i].trim()) &&
      !/^(#{1,3})\s+/.test(lines[i].trim()) &&
      !/^(-{3,}|\*{3,}|={3,})$/.test(lines[i].trim()) &&
      !lines[i].trim().startsWith('>') &&
      !/^([-*•]|\d+\.)\s+/.test(lines[i].trim()) &&
      !/^!\[[^\]]*\]\([^)]+\)$/.test(lines[i].trim())
    ) {
      chunk.push(inline(lines[i].trim(), t, roles));
      i += 1;
    }
    if (chunk.length) {
      emit(paragraph(chunk, afterChapter));
    }
  }
  return out.join('\n');
}

export function renderWechatHtml(markdown, { theme = 'preset', tokens, features, roles } = {}) {
  const t = { ...TYPE_TOKENS, ...(THEMES[theme] || THEMES.preset), ...sanitizeTokens(tokens) };
  const f = sanitizeFeatures(features);
  const r = sanitizeRoles(roles);
  return `<section style="${extend(`max-width:677px;padding:0;box-sizing:border-box;font-family:${FONT};font-size:${t.fontSize};line-height:${t.lineHeight};color:${t.color};word-break:break-word;`, r, 'root')}" id="gzh-content" data-article-root>\n${blocks(markdown, t, f, r)}\n</section>`;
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
<main style="max-width:677px;margin:0 auto;padding:24px 16px;background:#fff;box-sizing:border-box;">
${fragment}
</main>
</body>
</html>`;
}

function parseArgs(args) {
  const valueFlags = new Set(['--theme', '--out', '--preview', '--style']);
  const out = { _: [] };
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (valueFlags.has(arg)) {
      out[arg.slice(2)] = args[i + 1];
      i += 1;
    } else if (arg.startsWith('--')) {
      out[arg.slice(2)] = true;
    } else {
      out._.push(arg);
    }
  }
  return out;
}

function main(argv) {
  const opts = parseArgs(argv.slice(2));
  const input = opts._[0];
  if (!input) {
    console.error(
      '用法: node wechat_html.mjs <正文.md> [--theme preset|blue|warm] [--style profile.json] [--out fragment.html] [--preview preview.html]',
    );
    process.exit(2);
  }
  const markdown = fs.readFileSync(input, 'utf8');
  const theme = opts.theme || 'preset';
  if (!THEMES[theme]) {
    console.error(`未知主题: ${theme}（可选: preset / blue / warm）`);
    process.exit(2);
  }
  let profile = {};
  if (opts.style !== undefined) {
    if (!opts.style || opts.style === true) {
      console.error('--style 需要一个风格档案 JSON 路径');
      process.exit(2);
    }
    try {
      profile = loadStyleProfile(opts.style);
    } catch (err) {
      console.error(err.message);
      process.exit(2);
    }
  }
  const fragment = renderWechatHtml(markdown, { theme, ...profile });
  const out = opts.out;
  if (out) fs.writeFileSync(out, fragment, 'utf8');
  else process.stdout.write(`${fragment}\n`);
  const preview = opts.preview;
  if (preview) {
    const title = markdown.match(/^#\s+(.+)$/m)?.[1] || '公众号排版预览';
    fs.writeFileSync(preview, renderWechatPreview(fragment, title), 'utf8');
  }
  if (out) console.log(path.resolve(out));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  main(process.argv);
}
