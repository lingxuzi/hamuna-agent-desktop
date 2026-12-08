#!/usr/bin/env node
// 分镜拼图：把一串图拼成一张网格，用来**在花钱之前**判断构图、顺序、连贯性。
//
// 为什么要有这个脚本：`visual-director.md` §六 原先给了一段内联 sharp 代码，让 Agent
// 每次现场改写。同一件事每次手写一遍，就会出现「这次漏了 gap」「那次缩略图被拉伸」，
// 而拼图本身是判断依据 —— 依据走样，判断就跟着走样。抽成 CLI 之后参数固定，Agent 只管
// 传文件。
//
// 用法：
//   node .claude/skills/ops-produce/references/tile.mjs \
//     --out ops/assets/$ASSET_ID/contact-sheet.png [--ratio 9:16] <图1> <图2> ...
//
// 网格按镜数定（visual-director.md §六）：1–4 四格 / 5–6 六格 / 7–9 九格 / >9 拆多张。
//
// ponytail: 只做等格网格，不做不等宽瀑布流。分镜拼图要的是「一眼看完这几镜」，
// 不等宽反而让人分不清哪格是哪镜。真需要时再加 --layout。

import { existsSync, realpathSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { dirname, join, parse } from 'node:path';

function die(msg) {
  console.error(msg);
  process.exit(1);
}

function parseArgs(argv) {
  const positional = [];
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (key.startsWith('--')) {
      out[key.slice(2)] = argv[++i];
    } else {
      positional.push(key);
    }
  }
  return { out, positional };
}

/**
 * 找 App 自带的 sharp。与 `cover-text.mjs::resolveSharp` 同一套逻辑
 * （从 `~/.hamuna/bin/hamuna` 反推 App 资源目录），改动要两边一起改。
 */
function resolveSharp() {
  if (process.env.HAMUNA_SHARP) return process.env.HAMUNA_SHARP;

  const cli = process.env.HAMUNA_CLI || join(homedir(), '.hamuna', 'bin', 'hamuna');
  try {
    let dir = dirname(realpathSync(cli));
    for (let i = 0; i < 6; i++) {
      const candidate = join(dir, 'sharp-runtime', 'node_modules', 'sharp', 'lib', 'index.js');
      if (existsSync(candidate)) return candidate;
      const sibling = join(dir, 'resources', 'sharp-runtime', 'node_modules', 'sharp', 'lib', 'index.js');
      if (existsSync(sibling)) return sibling;
      dir = dirname(dir);
    }
  } catch {
    // 落到 dev 解析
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

/** 画幅比例 → 单格宽高。宽度固定 540：够看清构图，9 格也只有 1700px 宽。 */
const TILE_W = 540;
function ratioOf(spec) {
  const m = /^(\d+):(\d+)$/.exec(spec || '9:16');
  if (!m) die(`--ratio 要写成 宽:高（例 9:16），收到：${spec}`);
  return [Number(m[1]), Number(m[2])];
}

/** 按镜数定网格。跟 visual-director.md §六 那张表一一对应。 */
function gridFor(n) {
  if (n <= 1) return [1, 1];
  if (n <= 4) return [2, 2];
  if (n <= 6) return [3, 2];
  return [3, 3];
}

async function main() {
  const { out: flags, positional } = parseArgs(process.argv.slice(2));
  const outPath = flags.out;
  if (!outPath) die('用法：--out <输出.png> [--ratio 9:16] <图1> <图2> ...');
  if (positional.length === 0) die('没有输入图。');

  const missing = positional.filter((f) => !existsSync(f));
  if (missing.length) die(`找不到这些文件：\n  ${missing.join('\n  ')}`);

  const [rw, rh] = ratioOf(flags.ratio);
  const tileH = Math.round((TILE_W * rh) / rw);
  const GAP = 12;
  const BG = '#111111';

  const sharp = (await import(`file://${resolveSharp()}`)).default;

  const [cols, rows] = gridFor(positional.length);
  const perSheet = cols * rows;
  const sheets = Math.ceil(positional.length / perSheet);

  const written = [];
  for (let s = 0; s < sheets; s++) {
    const batch = positional.slice(s * perSheet, (s + 1) * perSheet);
    const cells = await Promise.all(
      batch.map((f) =>
        sharp(f)
          // `cover` + `attention` 把画面重心裁进这一格，不手动调每张构图。
          .resize(TILE_W, tileH, { fit: 'cover', position: 'attention' })
          .toBuffer(),
      ),
    );

    const sheetW = TILE_W * cols + GAP * (cols + 1);
    const sheetH = tileH * rows + GAP * (rows + 1);
    // 空格保留底色，不拉伸剩下的图去填 —— 拉伸会改变画幅比例，让人误判构图。
    const composite = cells.map((buf, i) => ({
      input: buf,
      left: GAP + (i % cols) * (TILE_W + GAP),
      top: GAP + Math.floor(i / cols) * (tileH + GAP),
    }));

    const target =
      sheets === 1
        ? outPath
        : join(
            dirname(outPath),
            `${parse(outPath).name}-${s + 1}${parse(outPath).ext || '.png'}`,
          );

    await sharp({
      create: { width: sheetW, height: sheetH, channels: 3, background: BG },
    })
      .composite(composite)
      .png()
      .toFile(target);
    written.push(target);
  }

  for (const f of written) console.log(f);
  console.log(
    `${positional.length} 张 · ${cols}×${rows} 格${sheets > 1 ? ` × ${sheets} 张` : ''} · 单格 ${TILE_W}×${tileH}`,
  );
}

main().catch((err) => die(String(err && err.stack ? err.stack : err)));
