#!/usr/bin/env node
// 逐镜抽帧：把一条视频按场景切换切成镜头区间，每镜取一张代表帧。
//
// 为什么要有这个脚本：`work-deconstruction.md` 的第五层（配乐 / 镜头 / 字幕版式）曾经标着
// 「抽帧还没有动词」，于是「这条 15 秒塞了 8 个镜头、靠快剪踩点爆的」这类结论只能靠人手工敲
// ffmpeg。抽帧本身是判断依据 —— 依据走样，判断就跟着走样。抽成脚本之后参数固定，
// Agent 只管传文件、读 JSON。
//
// 用法：
//   node .claude/skills/ops-benchmark-analysis/references/frames.mjs \
//     --input hamuna_files/temp/benchv/<id>.mp4 \
//     --out hamuna_files/temp/shots/<id>/ [--threshold 0.3] [--max 40] [--width 640]
//
// stdout 只有 JSON：{ input, durationSec, threshold, cuts, shots, warnings }
//
// ffmpeg 用随 App 打包的那份（已在 PATH 上，见 ops-produce 的 generation-channels.md §〇）。
// PATH 上排到了系统旧版本时，用 HAMUNA_FFMPEG_PATH 指过去。
//
// ponytail: 一趟 ffmpeg 同时拿时长和切点（不再调 ffprobe），再逐镜取帧。单趟 decode
// 同时出帧能省一半时间，但要在 select 里挂 output、参数复杂度对「一次拆一条」不值。
// 真需要时再加 --one-pass。

import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

function die(msg) {
  console.error(msg);
  process.exit(1);
}

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    const key = argv[i];
    if (key.startsWith('--')) out[key.slice(2)] = argv[++i];
    else die(`多余的参数：${key}`);
  }
  return out;
}

/**
 * 从 ffmpeg 的 stderr 里一次解出时长和切点。
 *
 * 抽成纯函数是为了能测：测试喂一段真实形状的 stderr 文本，不需要机器上有 ffmpeg
 * （CI 上有没有 ffmpeg 不该决定这条逻辑对不对）。
 *
 * `select` 把场景变化超过阈值的帧挑出来，`showinfo` 把每帧的 `pts_time:` 打到 stderr。
 * 所以「stderr 里出现的 pts_time」就是切点，不用再算。
 */
export function parseScan(stderr) {
  const dur = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(stderr);
  const durationSec = dur
    ? Number(dur[1]) * 3600 + Number(dur[2]) * 60 + Number(dur[3])
    : null;

  const cuts = [];
  for (const m of stderr.matchAll(/pts_time:\s*([0-9]+(?:\.[0-9]+)?)/g)) {
    const t = Number(m[1]);
    if (Number.isFinite(t)) cuts.push(t);
  }
  return { durationSec, cuts };
}

/**
 * 把切点补上首尾，合成镜头区间。
 *
 * 离 0 或片尾不到 0.05 秒的切点丢掉 —— 那是编码器首帧 / 片尾黑场造成的假切点，
 * 留一个会让最后一镜变成 0.03 秒的空镜。
 */
export function buildShots(cutTimes, durationSec) {
  const marks = [
    ...new Set([0, ...cutTimes.filter((t) => t > 0.05 && t < durationSec - 0.05), durationSec]),
  ].sort((a, b) => a - b);

  const shots = [];
  for (let i = 0; i < marks.length - 1; i++) {
    const startSec = marks[i];
    const endSec = marks[i + 1];
    const durSec = endSec - startSec;
    if (durSec < 0.05) continue;
    shots.push({
      index: shots.length + 1,
      startSec: +startSec.toFixed(3),
      endSec: +endSec.toFixed(3),
      durSec: +durSec.toFixed(3),
      midSec: +((startSec + endSec) / 2).toFixed(3),
      frame: null,
    });
  }
  return shots;
}

function runFfmpeg(ffmpeg, args) {
  const res = spawnSync(ffmpeg, args, {
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  if (res.error) {
    if (res.error.code === 'ENOENT') {
      die(
        `找不到 ffmpeg（${ffmpeg}）。随 App 打包的那份本该在 PATH 上；` +
          `排到系统旧版本或不在 PATH 时，用 HAMUNA_FFMPEG_PATH=<绝对路径> 指过去。`,
      );
    }
    die(`ffmpeg 启动失败：${res.error.message}`);
  }
  if (res.status !== 0) {
    const tail = String(res.stderr || '').trim().split('\n').slice(-3).join(' | ');
    die(`ffmpeg 退出码 ${res.status}：${tail}`);
  }
  return String(res.stderr || '');
}

function main() {
  const flags = parseArgs(process.argv.slice(2));
  const input = flags.input;
  const outDir = flags.out;
  if (!input) {
    die('用法：--input <视频> --out <目录> [--threshold 0.3] [--max 40] [--width 640]');
  }
  if (!outDir) die('缺 --out。帧要落到一个目录里，读完再删。');
  if (!existsSync(input)) die(`找不到输入文件：${input}`);

  const threshold = flags.threshold ? Number(flags.threshold) : 0.3;
  if (!Number.isFinite(threshold) || threshold <= 0) {
    die(`--threshold 要是正数，收到：${flags.threshold}`);
  }
  const max = flags.max ? Number(flags.max) : 40;
  const width = flags.width ? Number(flags.width) : 640;

  mkdirSync(outDir, { recursive: true });

  const ffmpeg = process.env.HAMUNA_FFMPEG_PATH || 'ffmpeg';
  const warnings = [];

  // 一趟扫完：时长和切点都在同一次 decode 的 stderr 里。
  const scanStderr = runFfmpeg(ffmpeg, [
    '-hide_banner', '-nostdin', '-an',
    '-i', input,
    '-vf', `select='gt(scene,${threshold})',showinfo`,
    '-f', 'null', '-',
  ]);

  const { durationSec, cuts } = parseScan(scanStderr);
  if (durationSec === null) {
    die('读不到视频时长 —— 这多半不是 ffmpeg 能解的文件，或者 stderr 被截断了。');
  }

  const shots = buildShots(cuts, durationSec);

  if (cuts.length === 0) {
    warnings.push(
      `没有检测到场景切换（阈值 ${threshold}）。要么是固定机位长镜，要么阈值太高 —— ` +
        `先看整条，再决定要不要 --threshold 0.15 重跑。`,
    );
  }
  if (shots.length > max) {
    // 全保留：合镜会改结构，而结构正是要拆的东西。只提醒人这一条超长了。
    warnings.push(`切出 ${shots.length} 镜，超过 --max ${max}。结构已全保留，读的时候留意节奏。`);
  }

  for (const shot of shots) {
    const frame = join(outDir, `shot-${String(shot.index).padStart(3, '0')}.jpg`);
    runFfmpeg(ffmpeg, [
      '-hide_banner', '-nostdin', '-loglevel', 'error',
      '-ss', String(shot.midSec),
      '-i', input,
      '-frames:v', '1',
      '-vf', `scale=${width}:-1`,
      '-y', frame,
    ]);
    shot.frame = resolve(frame);
  }

  process.stdout.write(
    JSON.stringify(
      { input: resolve(input), durationSec, threshold, cuts, shots, warnings },
      null,
      2,
    ) + '\n',
  );
}

// 被 import 时（测试）不要跑 CLI —— `parseScan` / `buildShots` 是纯函数。
const invokedDirectly =
  process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href;
if (invokedDirectly) main();
