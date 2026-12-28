#!/usr/bin/env node
// 文案三处逐字一致机械校验（G167）：copy.md ↔ script.md ↔ plan.json。
//
// 为什么单独一个脚本：
// 文案 / 剧本由专职子代理写盘，主 Agent 不读正文全文，只跑机器判据。
// 这里只做纯字符串比对与计数，stdout 只输出 JSON（不含正文原文），
// problems 只报字段名 / 句序号 / 长度 / 首个差异下标，避免正文经报错回流主上下文。
//
// 判据：
// - 公共：plan.steps.title 逐字等于 copy.md「## 标题」；传了 --topic-title 时还要等于它。
// - image_text：steps.body（空白归一化后）= copy「## 正文」；hashtags（数组或字符串）规范化后 = copy「## 话题」。
// - text_only：steps.body = copy「## 正文」；steps.outline 非空数组。
// - video_aigc / video_clip / video_oral：copy 必须有非空「## 口播」，steps.script = copy「## 口播」。
//   · video_clip / video_oral：scenes 非空 narration 顺序拼接 = copy「## 口播」。
//   · video_aigc：每个非空 scenes[].narration 的文本片段都在 copy「## 口播」里；
//     同目录 <assetId>/script.md 必须存在，且 copy「## 口播」每个文本片段都能在 script.md 中找到
//     （去标点/空白/说话人前缀后比对，证明口播定稿已回写剧本台词，没回写就拦）。
//
// CLI：
//   node verify-copy-sync.mjs --plan ops/assets/<assetId>.plan.json [--topic-title "<topic.title>"]
// 退出码：0 = 全部一致；7 = 不一致（看 problems）；2 = 用法 / 文件读取错误。

import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const EXIT_MISMATCH = 7;
const EXIT_USAGE = 2;

/** 只把连续空白（含换行、全角空格）压成单个空格并去首尾空白，不动任何标点或字。 */
export function normalizeWs(s) {
  return String(s ?? '').replace(/[　\s]+/g, ' ').trim();
}

/** 规范化话题：把空白分隔统一成单个空格，逐字保留 `#词` 本身。 */
export function normalizeHashtags(value) {
  const text = Array.isArray(value) ? value.join(' ') : String(value ?? '');
  return normalizeWs(text);
}

/** 按 markdown 二级标题切节：`## 标题` / `## 正文` / `## 话题` / `## 口播` / `## 发布设置`。 */
export function parseCopySections(markdown) {
  const sections = {};
  let current = null;
  for (const raw of String(markdown).replace(/^﻿/, '').split(/\r?\n/)) {
    const m = /^##\s+(.+?)\s*$/.exec(raw);
    if (m) {
      current = m[1];
      sections[current] = [];
    } else if (current !== null) {
      sections[current].push(raw);
    }
  }
  const out = {};
  for (const [k, lines] of Object.entries(sections)) {
    out[k] = lines.join('\n').trim();
  }
  return out;
}

/**
 * 去标点、空白、markdown 标记与行首说话人前缀后的纯文字片段（用于容错比对）。
 * 去标点是为了「太贵了。不买」与「太贵了，不买」这类纯断句调整不被误报；
 * 字词本身一旦没同步回 script.md 或 plan 抄了旧稿，子串匹配立刻抓出来。
 */
export function stripToPlain(text) {
  return String(text ?? '').replace(/[^\p{L}\p{N}]/gu, '');
}

/** 把口播/台词按行切成纯文字片段（每行去说话人前缀），过滤 <3 字的零碎语气残片。 */
export function splitSpokenChunks(text) {
  const out = [];
  for (const rawLine of String(text).split(/\r?\n+/)) {
    const line = rawLine.replace(/^\s*(?:[-*>•]|\d+[.、)])\s*/, '').replace(/^[^\s：:]{1,10}[：:]/, '');
    const plain = stripToPlain(line);
    if (plain.length >= 3) out.push(plain);
  }
  return out;
}

/** 在 a 与 b 中找首个不同字符的位置（用于只报下标不贴原文的报错）。 */
function firstDiffIndex(a, b) {
  const n = Math.min(a.length, b.length);
  for (let i = 0; i < n; i += 1) {
    if (a[i] !== b[i]) return i;
  }
  return n;
}

function pushFieldMismatch(problems, field, left, right) {
  problems.push(
    `${field} 不一致（长度 ${left.length} vs ${right.length}，首个差异在字符下标 ${firstDiffIndex(left, right)}，含首尾空白口径）`,
  );
}

/**
 * 纯函数：比对已读入的文件内容。
 * @param {{ plan: object, copyMd: string, scriptMd?: string|null, topicTitle?: string|null }} input
 * @returns {{ ok: boolean, form: string, wordCounts: Record<string, number>, sceneCount: number, durationSum: number, problems: string[] }}
 */
export function verifyCopySync({ plan, copyMd, scriptMd = null, topicTitle = null }) {
  const problems = [];
  const form = String(plan?.form || '');
  const steps = plan?.steps && typeof plan.steps === 'object' ? plan.steps : {};
  const sections = parseCopySections(copyMd);
  const wordCounts = {};

  const copyTitle = normalizeWs(sections['标题']);
  if (!copyTitle) {
    problems.push('copy.md 缺少非空的「## 标题」节');
  } else {
    if (normalizeWs(steps.title) !== copyTitle) {
      pushFieldMismatch(problems, 'plan.steps.title 与 copy.md「## 标题」', normalizeWs(steps.title), copyTitle);
    }
    if (topicTitle !== null && copyTitle !== normalizeWs(topicTitle)) {
      pushFieldMismatch(problems, 'copy.md「## 标题」与 topic.title（制作阶段不许改标题）', copyTitle, normalizeWs(topicTitle));
    }
  }

  if (form === 'image_text' || form === 'text_only') {
    const body = normalizeWs(sections['正文']);
    if (!body) {
      problems.push('copy.md 缺少非空的「## 正文」节');
    } else if (normalizeWs(steps.body) !== body) {
      pushFieldMismatch(problems, 'plan.steps.body 与 copy.md「## 正文」', normalizeWs(steps.body), body);
    }
    wordCounts.body = body.length;
    if (form === 'image_text') {
      const tags = normalizeHashtags(sections['话题']);
      if (tags && normalizeHashtags(steps.hashtags) !== tags) {
        pushFieldMismatch(problems, 'plan.steps.hashtags 与 copy.md「## 话题」', normalizeHashtags(steps.hashtags), tags);
      }
    } else {
      if (!Array.isArray(steps.outline) || steps.outline.length === 0) {
        problems.push('text_only 的 plan.steps.outline 必须是非空数组');
      }
      wordCounts.estimatedWordCount = body.length;
    }
  } else if (form === 'video_aigc' || form === 'video_clip' || form === 'video_oral') {
    const voice = normalizeWs(sections['口播']);
    wordCounts.voiceover = voice.length;
    if (sections['正文']) wordCounts.body = normalizeWs(sections['正文']).length;
    if (!voice) {
      problems.push('copy.md 缺少非空的「## 口播」节（视频文案必须写口播定稿）');
    } else if (normalizeWs(steps.script) !== voice) {
      pushFieldMismatch(problems, 'plan.steps.script 与 copy.md「## 口播」', normalizeWs(steps.script), voice);
    }

    const scenes = Array.isArray(steps.scenes) ? steps.scenes : [];
    const nonEmptyNarration = scenes.map((s) => normalizeWs(s?.narration)).filter(Boolean);
    if (scenes.length === 0) {
      problems.push('plan.steps.scenes 必须是非空数组');
    }
    if (form === 'video_clip' || form === 'video_oral') {
      if (voice && nonEmptyNarration.join(' ') !== voice) {
        pushFieldMismatch(
          problems,
          'plan.steps.scenes[].narration 拼接与 copy.md「## 口播」',
          nonEmptyNarration.join(' '),
          voice,
        );
      }
    } else if (form === 'video_aigc') {
      const voicePlain = splitSpokenChunks(sections['口播']).join('');
      nonEmptyNarration.forEach((nar, idx) => {
        for (const chunk of splitSpokenChunks(nar)) {
          if (!voicePlain.includes(chunk)) {
            problems.push(`plan.steps.scenes 第 ${idx + 1} 个非空旁白里有一段（${chunk.length} 字）不在 copy.md「## 口播」里，疑似 plan 抄了旧稿`);
          }
        }
      });
      if (scriptMd === null) {
        problems.push('找不到对应的 script.md（video_aigc 必须由 sino-scriptwriter 先落盘 script.md）');
      } else {
        const scriptPlain = stripToPlain(scriptMd);
        const voiceChunks = splitSpokenChunks(sections['口播']);
        voiceChunks.forEach((chunk, i) => {
          if (!scriptPlain.includes(chunk)) {
            problems.push(`copy.md「## 口播」第 ${i + 1} 个文本段（${chunk.length} 字）未同步回 script.md 台词（三处必须一致）`);
          }
        });
      }
    }
  }

  let durationSum = 0;
  if (Array.isArray(steps.scenes)) {
    for (const s of steps.scenes) {
      if (typeof s?.durationSec === 'number' && Number.isFinite(s.durationSec)) durationSum += s.durationSec;
    }
  }
  durationSum = Math.round(durationSum * 100) / 100;

  return {
    ok: problems.length === 0,
    form,
    wordCounts,
    sceneCount: Array.isArray(steps.scenes) ? steps.scenes.length : 0,
    durationSum,
    problems,
  };
}

function parseArgs(argv) {
  let planFile = null;
  let topicTitle = null;
  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--plan') {
      planFile = argv[++i];
    } else if (arg === '--topic-title') {
      topicTitle = argv[++i];
    } else {
      throw new Error(`不认识的参数：${arg}`);
    }
  }
  if (!planFile || (topicTitle === null && argv.includes('--topic-title'))) {
    throw new Error('用法：node verify-copy-sync.mjs --plan <plan.json> [--topic-title "<title>"]');
  }
  return { planFile: resolve(planFile), topicTitle };
}

async function main() {
  let opts;
  try {
    opts = parseArgs(process.argv);
  } catch (err) {
    console.error(err.message);
    process.exit(EXIT_USAGE);
  }
  try {
    if (!existsSync(opts.planFile)) throw new Error(`plan.json 不存在：${opts.planFile}`);
    const plan = JSON.parse(readFileSync(opts.planFile, 'utf8'));
    const assetId = String(plan.assetId || '').trim();
    if (!assetId) throw new Error('plan.json 缺 assetId');
    const baseDir = dirname(opts.planFile);
    const copyFile = join(baseDir, `${assetId}.copy.md`);
    if (!existsSync(copyFile)) throw new Error(`copy.md 不存在：${copyFile}`);
    const copyMd = readFileSync(copyFile, 'utf8');
    const scriptFile = join(baseDir, assetId, 'script.md');
    const scriptMd = existsSync(scriptFile) ? readFileSync(scriptFile, 'utf8') : null;
    const result = verifyCopySync({ plan, copyMd, scriptMd, topicTitle: opts.topicTitle });
    console.log(JSON.stringify(result));
    process.exit(result.ok ? 0 : EXIT_MISMATCH);
  } catch (err) {
    console.error(`校验失败（读取 / 解析错误）：${err.message}`);
    process.exit(EXIT_USAGE);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
