#!/usr/bin/env node
// video_storyboard.mjs — 0.1s 精度样片分镜助手（Node 内置版）
//
// 上游：https://github.com/pher9527/video-storyboard-skill（MIT，见 ../LICENSE）。
// 上游依赖 Python / Pillow / openpyxl；Sino 工作区不能假设用户装了这些东西，
// 所以这里只依赖随 App 带的 Node、ffmpeg（HAMUNA_FFMPEG_PATH）与 sharp。
//
// 子命令：
//   analyze   读元数据 / 检测候选切点 / 抽帧 / 拼联系表 / 出 draft.csv
//   frame     按精确时间抽一帧，用于核对切点
//   validate  校验 storyboard CSV（0.1s 精度、连续性、必填项）
//   export    把校验通过的 CSV 导出为 Markdown
//
// ponytail: 只支持 md 导出，不支持 xlsx（那要 openpyxl / SheetJS，多一个依赖只为换个表格壳）。
// 需要 Excel 就把 storyboard.csv 直接导入。

import { spawn } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, realpathSync, statSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const VERSION = '1.0.0-hamuna.1';

export const LEVELS = {
  low: {
    label: '低',
    sampleFps: 0.5,
    mergeMin: 8.0,
    threshold: 0.35,
    recommendedPerMin: [2, 8],
    note: '章节/段落级；只保留关键镜头，合并连续小切；目标单镜 8–20s。',
  },
  medium: {
    label: '中',
    sampleFps: 1.0,
    mergeMin: 3.0,
    threshold: 0.30,
    recommendedPerMin: [8, 20],
    note: '默认；保留主要镜头，合并 0.5s 以下碎片/闪切；目标单镜 3–8s。',
  },
  high: {
    label: '高',
    sampleFps: 2.0,
    mergeMin: 0.4,
    threshold: 0.25,
    recommendedPerMin: [20, 50],
    note: '逐镜头；每个硬切和重要动作节点都保留，最短约 0.3–0.5s 的插入镜头也保留。',
  },
};

export const CSV_COLUMNS = [
  'shot_id', 'start', 'end', 'duration', 'shot_size', 'camera_move',
  'visual_action', 'audio_dialogue', 'transition', 'notes',
];
export const REQUIRED_COLUMNS = CSV_COLUMNS.slice();

function die(msg) {
  console.error(msg);
  process.exit(1);
}

// ------------------------------------------------------------------ cli args --
function parseArgs(argv) {
  const positional = [];
  const flags = {};
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const next = argv[i + 1];
      if (next === undefined || next.startsWith('--')) flags[key] = true;
      else {
        flags[key] = next;
        i++;
      }
    } else positional.push(a);
  }
  return { flags, positional };
}

function requireFlag(flags, name) {
  if (!flags[name] || flags[name] === true) die(`缺少 --${name}`);
  return String(flags[name]);
}

// ------------------------------------------------------------------ runtime ---
function findFfmpeg(explicit) {
  const candidates = [];
  if (explicit && explicit !== true) candidates.push(String(explicit));
  if (process.env.HAMUNA_FFMPEG_PATH) candidates.push(process.env.HAMUNA_FFMPEG_PATH);
  if (process.env.FFMPEG_PATH) candidates.push(process.env.FFMPEG_PATH);
  candidates.push('ffmpeg');
  for (const c of candidates) {
    if (c === 'ffmpeg') return c;
    if (existsSync(c)) return c;
  }
  die(
    '找不到 ffmpeg。App 内运行应已注入 HAMUNA_FFMPEG_PATH；' +
      '如需手动指定用 --ffmpeg <路径> 或 FFMPEG_PATH。',
  );
}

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

function spawnCollect(cmd, args) {
  return new Promise((resolvePromise) => {
    const child = spawn(cmd, args, { stdio: ['ignore', 'pipe', 'pipe'] });
    const out = [];
    const err = [];
    child.stdout.on('data', (c) => out.push(c));
    child.stderr.on('data', (c) => err.push(c));
    child.on('error', (e) => {
      resolvePromise({ code: -1, stdout: '', stderr: String(e && e.message ? e.message : e) });
    });
    child.on('close', (code) => {
      resolvePromise({
        code: code ?? -1,
        stdout: Buffer.concat(out).toString('utf8'),
        stderr: Buffer.concat(err).toString('utf8'),
      });
    });
  });
}

// ------------------------------------------------------------------ csv -------
export function parseTc(value) {
  const s = String(value ?? '').trim();
  if (!s) throw new Error('empty timecode');
  const decimalsOf = (part) => (part.includes('.') ? part.split('.')[1].length : 0);
  if (s.includes(':')) {
    const parts = s.split(':');
    if (parts.length === 3) {
      const [h, m, sec] = parts;
      const total = Number(h) * 3600 + Number(m) * 60 + Number(sec);
      if ([h, m, sec].some((x) => !/^\d+(\.\d+)?$/.test(x))) throw new Error(`bad timecode: ${value}`);
      return { seconds: Math.round(total * 1000) / 1000, decimals: decimalsOf(sec) };
    }
    if (parts.length === 2) {
      const [m, sec] = parts;
      if (!/^\d+$/.test(m) || !/^\d+(\.\d+)?$/.test(sec)) throw new Error(`bad timecode: ${value}`);
      const total = Number(m) * 60 + Number(sec);
      return { seconds: Math.round(total * 1000) / 1000, decimals: decimalsOf(sec) };
    }
    throw new Error(`bad timecode: ${value}`);
  }
  if (!/^\d+(\.\d+)?$/.test(s)) throw new Error(`bad timecode: ${value}`);
  return { seconds: Math.round(Number(s) * 1000) / 1000, decimals: decimalsOf(s) };
}

export function fmtTc(seconds) {
  const sec = Math.max(0, Math.round((Number(seconds) + 1e-9) * 10) / 10);
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec - h * 3600 - m * 60;
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${s.toFixed(1).padStart(4, '0')}`;
}

function parseCsvText(text) {
  const src = text.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i++;
        } else quoted = false;
      } else cell += ch;
    } else if (ch === '"') quoted = true;
    else if (ch === ',') {
      row.push(cell);
      cell = '';
    } else if (ch === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else if (ch !== '\r') cell += ch;
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

export function csvRowsToObjects(text) {
  const table = parseCsvText(text).filter((r) => r.some((c) => c.trim() !== ''));
  if (table.length === 0) return { headers: [], rows: [] };
  const headers = table[0].map((h) => h.trim());
  const rows = table.slice(1).map((r) => {
    const obj = {};
    headers.forEach((h, i) => {
      obj[h] = r[i] ?? '';
    });
    return obj;
  });
  return { headers, rows };
}

export function loadCsv(path) {
  if (!existsSync(path)) die(`CSV 不存在: ${path}`);
  const { headers, rows } = csvRowsToObjects(readFileSync(path, 'utf8'));
  if (headers.length === 0) die(`空 CSV: ${path}`);
  const missing = REQUIRED_COLUMNS.filter((c) => !headers.includes(c));
  if (missing.length) die(`CSV 缺少列: ${missing.join(', ')}`);
  return rows;
}

function csvCell(v) {
  const s = String(v ?? '');
  return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function writeCsv(path, rows) {
  const lines = [CSV_COLUMNS.join(',')];
  for (const r of rows) lines.push(CSV_COLUMNS.map((c) => csvCell(r[c] ?? '')).join(','));
  writeFileSync(path, `\uFEFF${lines.join('\r\n')}\r\n`, 'utf8');
}

// ------------------------------------------------------------------ probe -----
function parseProbeLog(log) {
  const dm = /Duration:\s*(\d+):(\d+):(\d+(?:\.\d+)?)/.exec(log);
  if (!dm) return null;
  const duration = Number(dm[1]) * 3600 + Number(dm[2]) * 60 + Number(dm[3]);
  const vm = /Video:.*?(\d{2,5})x(\d{2,5})/.exec(log);
  const fm = /([\d.]+)\s+fps/.exec(log);
  return {
    duration: Math.round(duration * 100) / 100,
    width: vm ? Number(vm[1]) : 0,
    height: vm ? Number(vm[2]) : 0,
    fps: fm ? Number(fm[1]) : 30.0,
  };
}

async function probeVideo(ffmpeg, video) {
  const r = await spawnCollect(ffmpeg, ['-hide_banner', '-i', video]);
  const meta = parseProbeLog(r.stderr || '');
  if (!meta) die(`无法读取视频时长（文件可能损坏或不是视频）:\n${(r.stderr || '').slice(-1200)}`);
  return meta;
}

function parseCutTimes(log, duration) {
  const found = [];
  const re = /pts_time:([0-9]+(?:\.[0-9]+)?)/g;
  let m;
  while ((m = re.exec(log)) !== null) {
    const t = Number(m[1]);
    if (t > 0.25 && t < duration - 0.25) found.push(Math.round((t + 1e-9) * 10) / 10);
  }
  const sorted = [...new Set(found)].sort((a, b) => a - b);
  const cleaned = [];
  for (const t of sorted) {
    if (cleaned.length === 0 || t - cleaned[cleaned.length - 1] >= 0.2) cleaned.push(t);
  }
  return cleaned;
}

async function detectCuts(ffmpeg, video, threshold, duration) {
  const vf = `select='gt(scene,${threshold.toFixed(2)})',showinfo`;
  const r = await spawnCollect(ffmpeg, [
    '-hide_banner', '-nostats', '-i', video, '-an', '-vf', vf, '-f', 'null', '-',
  ]);
  return parseCutTimes(r.stderr || '', duration);
}

async function extractOne(ffmpeg, video, t, out, width = 480) {
  const r = await spawnCollect(ffmpeg, [
    '-y', '-hide_banner', '-loglevel', 'error',
    '-ss', t.toFixed(3), '-i', video, '-frames:v', '1', '-q:v', '3',
    '-vf', `scale=${width}:-2`, out,
  ]);
  return r.code === 0 && existsSync(out) && statSync(out).size > 500;
}

// ------------------------------------------------------------------ sheets ----
async function makeSheets(samples, outDir, sharp, cols = 4, rows = 4) {
  mkdirSync(outDir, { recursive: true });
  const tw = 480;
  const th = 270;
  const per = cols * rows;
  const sheets = [];
  for (let si = 0; si < samples.length; si += per) {
    const batch = samples.slice(si, si + per);
    const composites = [];
    for (let k = 0; k < batch.length; k++) {
      const [t, imgPath] = batch[k];
      const x = (k % cols) * tw;
      const y = Math.floor(k / cols) * th;
      try {
        const tile = await sharp(imgPath)
          .resize(tw, th, { fit: 'contain', background: '#232323' })
          .jpeg({ quality: 90 })
          .toBuffer();
        composites.push({ input: tile, left: x, top: y });
      } catch {
        // 缺帧留空底色，时间码标签仍然可读
      }
      const label = fmtTc(t);
      const svg = Buffer.from(
        `<svg xmlns="http://www.w3.org/2000/svg" width="168" height="36">` +
          `<rect width="168" height="36" fill="#000" fill-opacity="0.86"/>` +
          `<text x="8" y="25" font-family="Arial, Helvetica, sans-serif" font-size="22" ` +
          `font-weight="700" fill="#ffeb3b">${label}</text></svg>`,
      );
      composites.push({ input: svg, left: x + 6, top: y + 6 });
    }
    const outPath = join(outDir, `sheet_${String(sheets.length + 1).padStart(2, '0')}.jpg`);
    await sharp({
      create: { width: cols * tw, height: rows * th, channels: 3, background: '#121212' },
    })
      .composite(composites)
      .jpeg({ quality: 86 })
      .toFile(outPath);
    sheets.push(outPath);
  }
  return sheets;
}

// ------------------------------------------------------------------ analyze ---
export function segmentsFromCuts(cuts, duration, minLen) {
  const dur = Math.round((duration + 1e-9) * 10) / 10;
  const inner = cuts.filter((c) => c > 0.05 && c < dur - 0.05);
  const boundaries = [0.0, ...inner, dur];
  const segs = [];
  let start = 0.0;
  for (const b of boundaries.slice(1)) {
    if (b - start < minLen - 1e-9 && b < dur - 1e-9) continue;
    segs.push([Math.round(start * 10) / 10, Math.round(b * 10) / 10]);
    start = b;
  }
  if (segs.length === 0 || Math.abs(segs[segs.length - 1][1] - dur) > 0.05) {
    if (segs.length > 0 && start < dur) segs[segs.length - 1] = [segs[segs.length - 1][0], dur];
    else segs.push([0.0, dur]);
  }
  return segs;
}

async function cmdAnalyze(flags, positional) {
  const videoArg = positional[0];
  if (!videoArg) die('用法: analyze <video> [--level medium] [--out dir]');
  const video = resolve(videoArg);
  if (!existsSync(video)) die(`视频不存在: ${video}`);
  const level = flags.level && flags.level !== true ? String(flags.level) : 'medium';
  if (!LEVELS[level]) die(`--level 只能是 low / medium / high，收到: ${level}`);
  const cfg = LEVELS[level];
  const threshold = flags.threshold !== undefined ? Number(flags.threshold) : cfg.threshold;
  if (!Number.isFinite(threshold) || threshold < 0 || threshold > 1) die('--threshold 要在 0–1 之间');
  const maxFrames = flags['max-frames'] !== undefined ? Number(flags['max-frames']) : 360;
  if (!Number.isInteger(maxFrames) || maxFrames <= 0) die('--max-frames 要是正整数');
  const outDir = resolve(flags.out && flags.out !== true ? String(flags.out) : 'storyboard_work');
  const framesDir = join(outDir, 'frames');
  const sheetsDir = join(outDir, 'sheets');
  mkdirSync(framesDir, { recursive: true });
  mkdirSync(sheetsDir, { recursive: true });

  const ffmpeg = findFfmpeg(flags.ffmpeg);
  const sharpPath = resolveSharp();
  const sharpMod = await import(pathToFileURL(sharpPath).href);
  const sharp = sharpMod.default || sharpMod;

  const meta = await probeVideo(ffmpeg, video);
  console.log(
    `视频: ${meta.duration.toFixed(1)}s | ${meta.width}x${meta.height} | ${meta.fps.toFixed(2)} fps`,
  );
  console.log(`详细度: ${level} — ${cfg.note}`);
  console.log(`检测硬切候选 (scene>${threshold.toFixed(2)}) ...`);
  const cuts = await detectCuts(ffmpeg, video, threshold, meta.duration);
  console.log(`候选切点: ${cuts.length}`);

  const step = 1.0 / cfg.sampleFps;
  const n = Math.floor(Math.max(0, (meta.duration - 0.05) * cfg.sampleFps)) + 1;
  let times = [];
  for (let i = 0; i < n; i++) {
    const t = Math.round(i * step * 1000) / 1000;
    if (t < meta.duration - 0.02) times.push(t);
  }
  if (times.length > maxFrames) {
    const stride = Math.ceil(times.length / maxFrames);
    times = times.filter((_, i) => i % stride === 0);
    console.log(`采样帧过多，已等间隔抽样为 ${times.length} 帧（上限 ${maxFrames}）`);
  }

  const samples = [];
  let cursor = 0;
  const workers = Math.min(4, Math.max(1, Number(process.env.HAMUNA_CPU_COUNT) || 4));
  async function worker() {
    while (cursor < times.length) {
      const i = cursor++;
      const t = times[i];
      const path = join(framesDir, `f_${String(i).padStart(5, '0')}_${t.toFixed(2).padStart(8, '0')}.jpg`);
      if (await extractOne(ffmpeg, video, t, path, 480)) samples.push([t, path]);
    }
  }
  await Promise.all(Array.from({ length: workers }, worker));
  samples.sort((a, b) => a[0] - b[0]);
  const sheets = await makeSheets(samples, sheetsDir, sharp);
  console.log(`采样帧: ${samples.length} | 联系表: ${sheets.length} 张 (${sheetsDir})`);

  const segs = segmentsFromCuts(cuts, meta.duration, cfg.mergeMin);
  const draft = segs.map(([a, b], idx) => ({
    shot_id: String(idx + 1).padStart(2, '0'),
    start: fmtTc(a),
    end: fmtTc(b),
    duration: (b - a).toFixed(1),
    shot_size: '',
    camera_move: '',
    visual_action: '',
    audio_dialogue: '',
    transition: '',
    notes: '',
  }));
  const draftPath = join(outDir, 'draft.csv');
  writeCsv(draftPath, draft);

  const metaOut = {
    ...meta,
    level,
    sceneThreshold: threshold,
    sampleFps: cfg.sampleFps,
    frames: samples.length,
    sheets: sheets.length,
    candidateCuts: cuts.length,
    draftShots: draft.length,
    version: VERSION,
  };
  writeFileSync(join(outDir, 'meta.json'), JSON.stringify(metaOut, null, 2), 'utf8');
  writeFileSync(
    join(outDir, 'cuts.json'),
    JSON.stringify(
      {
        video,
        duration: meta.duration,
        level,
        threshold,
        cuts,
        draftSegments: segs.map(([a, b]) => ({ start: fmtTc(a), end: fmtTc(b) })),
      },
      null,
      2,
    ),
    'utf8',
  );

  const lines = [
    '# Storyboard analysis report',
    '',
    `- Video: \`${video.split(/[\\/]/).pop()}\``,
    `- Duration: ${fmtTc(meta.duration)} (${meta.duration.toFixed(1)}s) | ${meta.width}x${meta.height} | ${meta.fps.toFixed(2)} fps`,
    `- Detail level: **${level}** (${cfg.label}) — ${cfg.note}`,
    `- Scene-cut threshold: ${threshold.toFixed(2)} | candidates: ${cuts.length}`,
    `- Sample rate: ${cfg.sampleFps} fps | frames: ${samples.length} | contact sheets: ${sheets.length}`,
    `- Auto draft: ${draft.length} shots (greedy merge min ${cfg.mergeMin}s). **This is only a draft.**`,
    '',
    '## Candidate cuts (rounded to 0.1s)',
    '',
    cuts.length ? cuts.map(fmtTc).join(', ') : '(none detected — verify manually)',
    '',
    '## Contact sheets',
    '',
    ...sheets.map((p) => `- \`${p.split(/[\\/]/).pop()}\``),
    '',
    '## Next steps',
    '',
    '1. Inspect the contact sheets and confirm every cut with `frame` at t-0.1 / t / t+0.1.',
    '2. Fill `draft.csv` or build a new CSV from verified shots; see SKILL.md.',
    '3. Run `validate` and then `export --format md`.',
  ];
  const reportPath = join(outDir, 'report.md');
  writeFileSync(reportPath, `${lines.join('\n')}\n`, 'utf8');
  console.log(`草稿: ${draftPath} (${draft.length} 镜) | 报告: ${reportPath}`);
  console.log('下一步: 看联系表核切点，填 storyboard.csv，再 validate。');
}

// ------------------------------------------------------------------ frame -----
async function cmdFrame(flags, positional) {
  const videoArg = positional[0];
  if (!videoArg) die('用法: frame <video> --time HH:MM:SS.s --out x.jpg');
  const video = resolve(videoArg);
  if (!existsSync(video)) die(`视频不存在: ${video}`);
  const timeRaw = requireFlag(flags, 'time');
  const out = resolve(requireFlag(flags, 'out'));
  const width = flags.width !== undefined ? Number(flags.width) : 960;
  if (!Number.isInteger(width) || width <= 0) die('--width 要是正整数');
  const { seconds: t } = parseTc(timeRaw);
  const ffmpeg = findFfmpeg(flags.ffmpeg);
  mkdirSync(dirname(out), { recursive: true });
  const ok = await extractOne(ffmpeg, video, t, out, width);
  if (!ok) die(`提取失败: t=${t}`);
  console.log(`${fmtTc(t)} -> ${out}`);
}

// ------------------------------------------------------------------ validate --
export function validateRows(rows, level = null, duration = null) {
  const errors = [];
  const warnings = [];
  const seen = new Set();
  const parsed = [];
  rows.forEach((row, idx) => {
    const line = idx + 2;
    const sid = String(row.shot_id ?? '').trim();
    if (!sid) {
      errors.push(`第 ${line} 行: shot_id 为空`);
      return;
    }
    if (seen.has(sid)) errors.push(`第 ${line} 行: shot_id 重复 (${sid})`);
    seen.add(sid);
    let start;
    let end;
    let ds;
    let de;
    try {
      const ps = parseTc(row.start ?? '');
      const pe = parseTc(row.end ?? '');
      start = ps.seconds;
      ds = ps.decimals;
      end = pe.seconds;
      de = pe.decimals;
    } catch (e) {
      errors.push(`第 ${line} 行: 时间码格式错误 (${e.message})`);
      return;
    }
    if (ds > 1 || de > 1) {
      errors.push(`第 ${line} 行: 时间码超过 0.1s 精度 (${row.start} → ${row.end})`);
    }
    if (ds === 0 || de === 0) warnings.push(`第 ${line} 行: 时间码没有 1 位小数`);
    if (end <= start) errors.push(`第 ${line} 行: end <= start (${start} → ${end})`);
    let dur = Number(String(row.duration ?? '').trim());
    if (!Number.isFinite(dur) || String(row.duration ?? '').trim() === '') {
      errors.push(`第 ${line} 行: duration 不是数字`);
      dur = end - start;
    }
    if (Math.abs(dur - (end - start)) > 0.06) {
      errors.push(`第 ${line} 行: duration ${dur.toFixed(1)} 与 end-start ${(end - start).toFixed(1)} 不一致`);
    }
    for (const [field, label] of [
      ['shot_size', '景别'],
      ['camera_move', '运镜'],
      ['visual_action', '画面/动作'],
    ]) {
      if (!String(row[field] ?? '').trim()) errors.push(`第 ${line} 行: ${label} (${field}) 为空`);
    }
    if (!String(row.audio_dialogue ?? '').trim()) {
      warnings.push(`第 ${line} 行: audio_dialogue 为空（无对白/音乐可写“—”或“无”）`);
    }
    parsed.push({ start, end, dur, sid });
  });
  if (parsed.length === 0) {
    errors.push('没有任何镜头行');
    return { errors, warnings, stats: {} };
  }
  parsed.sort((a, b) => a.start - b.start || a.end - b.end);
  if (Math.abs(parsed[0].start - 0.0) > 0.05) {
    errors.push(`第一镜起点不是 0.0s（当前 ${parsed[0].start.toFixed(1)}s）`);
  }
  for (let j = 1; j < parsed.length; j++) {
    const prevEnd = parsed[j - 1].end;
    const curStart = parsed[j].start;
    if (Math.abs(curStart - prevEnd) > 0.05) {
      const kind = curStart > prevEnd ? '空隙' : '重叠';
      errors.push(`${kind}: ${fmtTc(prevEnd)} → ${fmtTc(curStart)} 不连续`);
    }
  }
  const lastEnd = Math.max(...parsed.map((p) => p.end));
  if (duration !== null && duration !== undefined) {
    if (Math.abs(lastEnd - duration) > 0.15) {
      errors.push(`最后一镜结束 ${lastEnd.toFixed(1)}s 与视频时长 ${duration.toFixed(1)}s 不一致`);
    }
  }
  const total = lastEnd - parsed[0].start;
  const perMin = total > 0 ? parsed.length / (total / 60) : 0;
  const stats = {
    shots: parsed.length,
    start: parsed[0].start,
    end: lastEnd,
    total,
    perMin,
    avg: total / parsed.length,
    min: Math.min(...parsed.map((p) => p.dur)),
    max: Math.max(...parsed.map((p) => p.dur)),
  };
  if (level && LEVELS[level]) {
    const [lo, hi] = LEVELS[level].recommendedPerMin;
    if (!(perMin >= lo && perMin <= hi)) {
      warnings.push(`镜头密度 ${perMin.toFixed(1)} 镜/分钟 不在 ${level} 建议区间 ${lo}–${hi} 内（可接受，仅提示）`);
    }
  }
  return { errors, warnings, stats };
}

function cmdValidate(flags, positional) {
  const csvPath = positional[0];
  if (!csvPath) die('用法: validate <storyboard.csv> [--level medium] [--duration 12.3]');
  const rows = loadCsv(resolve(csvPath));
  const duration = flags.duration !== undefined ? Number(flags.duration) : null;
  if (duration !== null && !Number.isFinite(duration)) die('--duration 要是秒数');
  const level = flags.level && flags.level !== true ? String(flags.level) : null;
  if (level && !LEVELS[level]) die(`--level 只能是 low / medium / high，收到: ${level}`);
  const { errors, warnings, stats } = validateRows(rows, level, duration);
  console.log(
    `镜头: ${stats.shots ?? 0} | 时长: ${(stats.total ?? 0).toFixed(1)}s | ` +
      `${(stats.perMin ?? 0).toFixed(1)} 镜/分钟 | 平均 ${(stats.avg ?? 0).toFixed(1)}s | ` +
      `最短 ${(stats.min ?? 0).toFixed(1)}s | 最长 ${(stats.max ?? 0).toFixed(1)}s`,
  );
  for (const w of warnings) console.log('WARN:', w);
  for (const e of errors) console.log('ERROR:', e);
  if (errors.length) {
    console.log(`FAILED: ${errors.length} error(s), ${warnings.length} warning(s)`);
    process.exitCode = 1;
    return;
  }
  console.log(`OK: 0 error(s), ${warnings.length} warning(s)`);
}

// ------------------------------------------------------------------ export ----
export function mdEscape(text) {
  const s = String(text ?? '').replace(/\|/g, '\\|').replace(/\n/g, '<br>').trim();
  return s || '—';
}

export function buildMarkdown(rows, stats, title = '分镜脚本') {
  const lines = [
    `# ${title}`,
    '',
    `共 ${stats.shots} 镜 ｜ 时长 ${stats.total.toFixed(1)}s ｜ 平均 ${stats.avg.toFixed(1)}s/镜`,
    '',
    '| 镜号 | 入点 | 出点 | 时长 | 景别 | 运镜 | 画面 / 动作 | 声音 / 台词 | 转场 | 备注 |',
    '|---|---|---|---:|---|---|---|---|---|---|',
  ];
  for (const r of rows) {
    lines.push(
      '| ' +
        [
          mdEscape(r.shot_id),
          mdEscape(r.start),
          mdEscape(r.end),
          mdEscape(r.duration),
          mdEscape(r.shot_size),
          mdEscape(r.camera_move),
          mdEscape(r.visual_action),
          mdEscape(r.audio_dialogue),
          mdEscape(r.transition),
          mdEscape(r.notes),
        ].join(' | ') +
        ' |',
    );
  }
  return `${lines.join('\n')}\n`;
}

function cmdExport(flags, positional) {
  const csvPath = positional[0];
  if (!csvPath) die('用法: export <storyboard.csv> --format md --out x.md [--title 标题]');
  const format = flags.format && flags.format !== true ? String(flags.format) : 'md';
  if (format !== 'md') {
    die('内置版只支持 --format md（不依赖 Python/openpyxl）；需要表格请直接用 storyboard.csv 导入 Excel。');
  }
  const out = resolve(requireFlag(flags, 'out'));
  const title = flags.title && flags.title !== true ? String(flags.title) : '分镜脚本';
  const rows = loadCsv(resolve(csvPath));
  const { errors, stats } = validateRows(rows);
  if (errors.length) {
    console.error('导出前校验失败:');
    for (const e of errors) console.error('ERROR:', e);
    process.exitCode = 1;
    return;
  }
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, buildMarkdown(rows, stats, title), 'utf8');
  console.log(`已导出: ${out}`);
}

// ------------------------------------------------------------------ main ------
export async function main(argv = process.argv.slice(2)) {
  const { flags, positional } = parseArgs(argv);
  if (flags.version) {
    console.log(`video_storyboard ${VERSION}`);
    return 0;
  }
  if (flags.help || positional.length === 0) {
    console.log(
      [
        `video_storyboard ${VERSION} — 0.1s 精度样片分镜助手`,
        '',
        '用法:',
        '  node video_storyboard.mjs analyze <video> [--level low|medium|high] [--out dir] [--max-frames 360]',
        '  node video_storyboard.mjs frame <video> --time HH:MM:SS.s --out check.jpg [--width 960]',
        '  node video_storyboard.mjs validate <storyboard.csv> [--level medium] [--duration 12.3]',
        '  node video_storyboard.mjs export <storyboard.csv> --format md --out storyboard.md [--title 标题]',
        '  node video_storyboard.mjs --version',
      ].join('\n'),
    );
    return 0;
  }
  const [cmd, ...rest] = positional;
  try {
    if (cmd === 'analyze') await cmdAnalyze(flags, rest);
    else if (cmd === 'frame') await cmdFrame(flags, rest);
    else if (cmd === 'validate') cmdValidate(flags, rest);
    else if (cmd === 'export') cmdExport(flags, rest);
    else die(`未知子命令: ${cmd}`);
  } catch (err) {
    die(err && err.message ? err.message : String(err));
  }
  return process.exitCode ?? 0;
}

function isMain() {
  if (!process.argv[1]) return false;
  try {
    return realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}

if (isMain()) {
  main().then((code) => {
    process.exit(code);
  });
}
