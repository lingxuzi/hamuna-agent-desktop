#!/usr/bin/env node
// 对标搜索词闸门（G170）：拆完本质词、跑 bench-find 之前必须过这一关。
//
// 拆词模型（2026-12-26 用户校正）：两级拆，再组合。
//   - 大类：品类词（AI / 大模型 / 露营 / Excel）—— 锁住「这是哪个赛道」；
//   - 细分：方向里的核心角度词（省钱 / 薅羊毛 / 免费；可加 1–2 个近义扩展如 白嫖 / 平替）；
//   - 每个搜索词必须同时含 ≥1 大类 + ≥1 细分。这样「AI省钱」拆出来是「AI省钱」「AI白嫖」
//     「AI薅羊毛」，不会像以前那样只保一个维度：要么漂成「AI工具」（丢了细分），
//     要么变成「省钱App」（丢了大类）。
// 旧版（G170 初版）把「AI」当泛词拉黑、要求每词带方向原文逐字锚词 —— 方向「AI省钱」时
// 只会拆出「省钱…」，白嫖 / 薅羊毛 这种近义扩展进不来，已废弃。
//
// 另一道防线：细分不能是泛内容词（工具 / 推荐 / 测评 / 教程 …）—— 「AI工具」就是
// 大类 AI + 泛内容词 工具，机器闸直接拦这一类。
//
// 用法：
//   node .claude/skills/ops-benchmark/references/keyword-check.mjs \
//     --platform douyin --category AI --sub 省钱,白嫖,薅羊毛,免费 \
//     "AI省钱" "AI白嫖" "AI薅羊毛" "AI免费额度"
//
// stdout 只有 JSON：{ ok, categories, sub, keywords:[{ word, category, sub }], problems:[…] }。
// 退出码与 selfcheck.mjs 同构：0 = 放行；7 = 不许往下走；2 = 用法错误。

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const EXIT_BLOCK = 7;
const EXIT_USAGE = 2;

const MIN_KEYWORDS = 4;
const MAX_KEYWORDS = 6;
const MIN_KEYWORD_CHARS = 4;
const MAX_KEYWORD_CHARS = 16;

// 泛内容词：不能当大类也不能当细分。一个词如果只是「AI + 工具 / 推荐 / 测评」，
// 搜索词就落回了赛道里最大的通用号。
const GENERIC_WORDS = new Set([
  '工具', '推荐', '测评', '评测', '教程', '软件', '应用', '神器', '技巧',
  '方法', '攻略', '大全', '合集', '介绍', '排行', '榜单',
]);

function die(msg) {
  console.error(msg);
  process.exit(EXIT_USAGE);
}

function out(obj) {
  console.log(JSON.stringify(obj, null, 2));
}

function splitList(value) {
  return value
    .split(/[,，]/)
    .map((s) => s.trim())
    .filter(Boolean);
}

function parseArgs(argv) {
  const args = argv.slice(2);
  let platform = null;
  let directionFile = null;
  const categories = [];
  const sub = [];
  const keywords = [];
  for (let i = 0; i < args.length; i += 1) {
    const token = args[i];
    if (token === '--platform') {
      platform = args[i + 1];
      if (!platform) die('--platform 缺值（如 douyin / xiaohongshu）');
      i += 1;
    } else if (token === '--direction-file') {
      directionFile = args[i + 1];
      if (!directionFile) die('--direction-file 缺值');
      i += 1;
    } else if (token === '--category') {
      const value = args[i + 1];
      if (!value) die('--category 缺值（大类词，逗号分隔或多个 --category）');
      categories.push(...splitList(value));
      i += 1;
    } else if (token === '--sub') {
      const value = args[i + 1];
      if (!value) die('--sub 缺值（细分词，逗号分隔或多个 --sub）');
      sub.push(...splitList(value));
      i += 1;
    } else if (token.startsWith('-')) {
      die(`未知参数：${token}`);
    } else {
      keywords.push(token);
    }
  }
  if (keywords.length === 0) die('至少传一个搜索词（位置参数）');
  return { platform, directionFile, categories, sub, keywords };
}

/** 从 03-USER.md 的 identity 三行取方向原文（赛道 / 一句话定位 / 差异点）。 */
function readProfileDirectionText() {
  const file = join(process.cwd(), '.claude/rules/03-USER.md');
  if (!existsSync(file)) return '';
  const text = readFileSync(file, 'utf8');
  const labels = ['赛道', '一句话定位', '差异点'];
  const lines = [];
  for (const label of labels) {
    const re = new RegExp(`^-\\s*\\*\\*${label}：\\*\\*\\s*(.*)$`, 'm');
    const match = re.exec(text);
    if (match && match[1].trim() && !match[1].startsWith('*(')) lines.push(match[1].trim());
  }
  return lines.join('\n');
}

function readDirections({ directionFile, platform }) {
  if (directionFile) {
    const raw = JSON.parse(readFileSync(directionFile, 'utf8'));
    const list = Array.isArray(raw) ? raw : Array.isArray(raw.directions) ? raw.directions : [raw];
    return platform ? list.filter((d) => d.platform === platform) : list;
  }
  let stdout;
  try {
    stdout = execFileSync('hamuna', ['ops', 'list', 'direction', '--json'], {
      encoding: 'utf8',
      timeout: 15_000,
    });
  } catch (error) {
    throw new Error(`读不到方向记录（hamuna ops list direction 失败）：${error.message}`);
  }
  const raw = JSON.parse(stdout);
  const list = Array.isArray(raw) ? raw : Array.isArray(raw.directions) ? raw.directions : [];
  return platform ? list.filter((d) => d.platform === platform) : list;
}

function directionText(directions) {
  const parts = [];
  for (const d of directions) {
    if (typeof d.positioning === 'string') parts.push(d.positioning);
    if (Array.isArray(d.pillars)) parts.push(d.pillars.join('\n'));
    if (typeof d.goal === 'string') parts.push(d.goal);
  }
  return parts.join('\n');
}

function charLength(s) {
  return [...s].length;
}

function main() {
  const { platform, directionFile, categories, sub, keywords } = parseArgs(process.argv);
  const problems = [];

  let directions = [];
  try {
    directions = readDirections({ directionFile, platform });
  } catch (error) {
    problems.push(error.message);
  }

  const sourceText = [readProfileDirectionText(), directionText(directions)].join('\n').toLowerCase();
  if (!sourceText.trim()) {
    problems.push('没有可校验的方向原文：检查 03-USER.md 的赛道 / 一句话定位 / 差异点，或 direction 记录是否存在');
  }

  const cleanCategories = [...new Set(categories)];
  if (cleanCategories.length < 1 || cleanCategories.length > 2) {
    problems.push(`大类词必须 1–2 个（现在 ${cleanCategories.length} 个）；如 AI / 大模型 / Token`);
  }
  for (const cat of cleanCategories) {
    if (charLength(cat) < 2) {
      problems.push(`大类词「${cat}」太短：至少 2 个字`);
    } else if (GENERIC_WORDS.has(cat.toLowerCase())) {
      problems.push(`大类词「${cat}」是泛内容词（工具 / 推荐 / 测评这类），不能当大类`);
    }
  }

  const cleanSub = [...new Set(sub)];
  if (cleanSub.length < 2 || cleanSub.length > 4) {
    problems.push(`细分词必须 2–4 个（现在 ${cleanSub.length} 个）；如 省钱 / 白嫖 / 薅羊毛 / 免费`);
  }
  let subGrounded = 0;
  for (const item of cleanSub) {
    if (charLength(item) < 2) {
      problems.push(`细分词「${item}」太短：至少 2 个字`);
    } else if (GENERIC_WORDS.has(item.toLowerCase())) {
      problems.push(`细分词「${item}」是泛内容词（工具 / 推荐 / 测评这类），不能当细分 —— 「${cleanCategories[0] ?? '大类'}${item}」就是把方向换成了相邻泛品类`);
    } else if (sourceText.includes(item.toLowerCase())) {
      subGrounded += 1;
    }
  }
  if (cleanSub.length >= 2 && subGrounded === 0 && sourceText.trim()) {
    problems.push(`细分词里至少 1 个要出自方向原文（赛道 / 定位 / 支柱里的原词），现在 ${cleanSub.join(' / ')} 一个都不在`);
  }

  if (keywords.length < MIN_KEYWORDS || keywords.length > MAX_KEYWORDS) {
    problems.push(`搜索词必须 ${MIN_KEYWORDS}–${MAX_KEYWORDS} 个（现在 ${keywords.length} 个）`);
  }

  const seen = new Set();
  const result = [];
  for (const word of keywords) {
    const trimmed = word.trim();
    const len = charLength(trimmed);
    if (len < MIN_KEYWORD_CHARS || len > MAX_KEYWORD_CHARS) {
      problems.push(`「${trimmed}」长度 ${len} 字，须在 ${MIN_KEYWORD_CHARS}–${MAX_KEYWORD_CHARS} 字之间（过长拆成两个词）`);
    }
    if (seen.has(trimmed)) {
      problems.push(`「${trimmed}」重复`);
    }
    seen.add(trimmed);
    const lower = trimmed.toLowerCase();
    const matchedCat = cleanCategories.find((c) => lower.includes(c.toLowerCase())) ?? null;
    const matchedSub = cleanSub.find((s) => lower.includes(s.toLowerCase())) ?? null;
    if (!matchedCat) {
      problems.push(
        `「${trimmed}」不含大类词（${cleanCategories.join(' / ') || '未定'}）：丢了大类会搜到赛道外的无关内容`,
      );
    }
    if (!matchedSub) {
      problems.push(
        `「${trimmed}」不含细分词（${cleanSub.join(' / ') || '未定'}）：只保大类就退回泛品类（如「AI工具」），按两级拆词重写`,
      );
    }
    result.push({ word: trimmed, category: matchedCat, sub: matchedSub });
  }

  const ok = problems.length === 0;
  out({ ok, categories: cleanCategories, sub: cleanSub, keywords: result, problems });
  process.exit(ok ? 0 : EXIT_BLOCK);
}

main();
