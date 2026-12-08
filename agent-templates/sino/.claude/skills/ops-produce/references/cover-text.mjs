#!/usr/bin/env node
// 封面叠字：把标题压到一张**无字底图**上，出成品封面。
//
// 为什么不交给图片模型写中文：它几乎必然写错字、缺笔画、糊成一团，而且是不可修的
// 一次付费生成。文字走 SVG + sharp 之后，字永远是对的、改字不花钱、同一套参数能在
// 三个画幅上复用。底图仍然由媒体中心出（`generation-channels.md` §三），prompt 里
// 明确写「画面中不要出现任何文字」。
//
// 用法：
//   node .claude/skills/ops-produce/references/cover-text.mjs \
//     --in ops/assets/$ASSET_ID/cover-base.png \
//     --out ops/assets/$ASSET_ID/cover.png \
//     --title "主标题" [--subtitle "副标题"] [--position top|bottom] [--color "#fff"]
//
// 字号按**短边比例**算，不写死 px —— 同一份命令在 9:16 / 1:1 / 16:9 上都能用。
//
// ponytail: 只做「标题 + 可选副标题」两行。多行手写、字重渐变、贴纸这些等真的要用
// 再加 —— 现在加等于给没人用的参数写代码。

import { existsSync, realpathSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';

function die(msg) {
  console.error(msg);
  process.exit(1);
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i += 2) {
    const key = argv[i];
    if (!key.startsWith('--')) die(`意外的参数：${key}`);
    out[key.slice(2)] = argv[i + 1];
  }
  return out;
}

/**
 * 找 App 自带的 sharp。
 *
 * 与 `src/server/utils/runtime.ts::getBundledSharpEntryPoint` 同一件事，但这里跑在
 * 工作区里的一个裸 Node 上，拿不到 server 的路径解析 —— 只能从 `hamuna` CLI 的位置
 * 反推 App 目录。找不到就报清楚，不要静默降级成「不叠字」（那会交出一张没有标题的封面）。
 */
function resolveSharp() {
  if (process.env.HAMUNA_SHARP) return process.env.HAMUNA_SHARP;

  const cli = process.env.HAMUNA_CLI || join(homedir(), '.hamuna', 'bin', 'hamuna');
  try {
    // `~/.hamuna/bin/hamuna` 是指向 App 资源目录的入口，向上找 sharp-runtime。
    let dir = dirname(realpathSync(cli));
    for (let i = 0; i < 6; i++) {
      const candidate = join(dir, 'sharp-runtime', 'node_modules', 'sharp', 'lib', 'index.js');
      if (existsSync(candidate)) return candidate;
      const sibling = join(dir, 'resources', 'sharp-runtime', 'node_modules', 'sharp', 'lib', 'index.js');
      if (existsSync(sibling)) return sibling;
      dir = dirname(dir);
    }
  } catch {
    // 落到下面的 dev 解析
  }

  try {
    return createRequire(import.meta.url).resolve('sharp');
  } catch {
    die(
      '找不到 App 自带的 sharp。用 HAMUNA_SHARP=<路径> 指过去，' +
        '或在仓库里 `npm install` 后用 dev 的 node_modules。',
    );
  }
}

/** XML 文本转义 —— 标题里出现 `&` / `<` 会让整份 SVG 解析失败。 */
function esc(s) {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

/** 字色亮还是暗 —— 决定描边的颜色。只认 #rgb / #rrggbb，其余按暗色处理。 */
function isLightColor(hex) {
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(hex.trim());
  if (!m) return false;
  let h = m[1];
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const r = parseInt(h.slice(0, 2), 16);
  const g = parseInt(h.slice(2, 4), 16);
  const b = parseInt(h.slice(4, 6), 16);
  // 相对亮度（sRGB 线性化后加权）—— 阈值 0.6 让纯白/浅灰算亮，黑/中灰算暗。
  const lin = (v) => {
    const s = v / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b) > 0.6;
}

/** 中文字形宽度 ≈ 1em，拉丁 ≈ 0.55em。用于估算折行，不追求精确。 */
function charWeight(ch) {
  return /[\u3000-\u9fff\uff00-\uffef]/.test(ch) ? 1 : 0.55;
}

/** 按 maxWidth 折行；中文逐字断，拉丁按空格断。 */
function wrap(text, maxWidthUnits) {
  const lines = [];
  let line = '';
  let width = 0;
  for (const ch of text) {
    const w = charWeight(ch);
    if (width + w > maxWidthUnits && line) {
      lines.push(line);
      line = '';
      width = 0;
    }
    line += ch;
    width += w;
  }
  if (line) lines.push(line);
  return lines;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const inPath = args.in;
  const outPath = args.out;
  const title = args.title;
  if (!inPath || !outPath || !title) die('用法：--in <底图> --out <成品> --title <主标题> [--subtitle ...]');

  const position = args.position === 'top' ? 'top' : 'bottom';
  const color = args.color || '#ffffff';
  const subtitle = args.subtitle || '';

  const sharp = (await import(`file://${resolveSharp()}`)).default;

  const meta = await sharp(inPath).metadata();
  const W = meta.width;
  const H = meta.height;
  if (!W || !H) die(`读不出底图尺寸：${inPath}`);

  // 字号 = 短边 6.5%：1080×1920 出 70px，1920×1080 也出 70px —— 视觉大小一致，
  // 而且缩略图上看得出。4.5% 实测偏小：竖屏 49px 在手机缩略图上要凝神才认。
  const shortSide = Math.min(W, H);
  const titleSize = Math.round(shortSide * 0.065);
  const subSize = Math.round(titleSize * 0.55);
  const lineHeight = Math.round(titleSize * 1.15);
  const margin = Math.round(shortSide * 0.06);

  // 可用宽度换成「字符宽度单位」，交给 wrap 折行。
  const maxUnits = ((W - margin * 2) / titleSize) * 0.98;
  const titleLines = wrap(title, maxUnits);
  const subLines = subtitle ? wrap(subtitle, maxUnits * 1.15) : [];

  const blockHeight =
    titleLines.length * lineHeight +
    (subLines.length ? Math.round(lineHeight * 0.35) + subLines.length * Math.round(subSize * 1.3) : 0);

  const startY =
    position === 'top'
      ? margin + titleSize
      : H - margin - blockHeight + titleSize;

  const strokeWidth = Math.max(2, Math.round(titleSize * 0.06));
  // 描边跟字色**同色**，作用是把字形撑粗一号 —— 缩略图上差的就是这一圈。
  // 反向描边（白字配黑描边）实测更差：深底上黑描边把白字啃细了，反而更认不出。
  // 真遇到杂色底，靠的是底图留负空间，不是描边。
  const strokeColor = isLightColor(color) ? 'rgba(255,255,255,0.85)' : 'rgba(0,0,0,0.6)';
  const family = "'Noto Sans CJK SC','Noto Serif CJK SC','PingFang SC','Microsoft YaHei',sans-serif";

  const textEls = [];
  let y = startY;
  for (const line of titleLines) {
    textEls.push(
      `<text x="${W / 2}" y="${y}" font-family="${family}" font-size="${titleSize}" ` +
        `font-weight="700" fill="${esc(color)}" stroke="${strokeColor}" ` +
        `stroke-width="${strokeWidth}" paint-order="stroke" text-anchor="middle">${esc(line)}</text>`,
    );
    y += lineHeight;
  }
  if (subLines.length) {
    y += Math.round(lineHeight * 0.15);
    for (const line of subLines) {
      textEls.push(
        `<text x="${W / 2}" y="${y}" font-family="${family}" font-size="${subSize}" ` +
          `font-weight="500" fill="${esc(color)}" stroke="${strokeColor}" ` +
          `stroke-width="${Math.max(1, Math.round(subSize * 0.07))}" paint-order="stroke" ` +
          `text-anchor="middle">${esc(line)}</text>`,
      );
      y += Math.round(subSize * 1.3);
    }
  }

  // 描边是加粗不是保护：它跟着字色走，只是在缩略图上把字形撑大一号。
  const svg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">${textEls.join('')}</svg>`;

  await sharp(inPath)
    .composite([{ input: Buffer.from(svg), top: 0, left: 0 }])
    .png()
    .toFile(outPath);

  console.log(outPath);
  console.log(`${W}x${H} · 标题 ${titleSize}px / ${titleLines.length} 行 · ${position}`);
}

main().catch((err) => die(String(err && err.stack ? err.stack : err)));
