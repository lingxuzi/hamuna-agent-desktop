#!/usr/bin/env node
// 选题方向匹配闸门（G171）：扫完源、归并方向 / 进五道硬门之前必须过这一关。
//
// 为什么：G170 修的是「对标搜索词」漂移；同一个病在选题上也犯了 —— 方向是
// 「每天实测一个免费或高性价比的大模型 API Token 平台」，2026-12-26 那轮出的三条选题
// 却是 Claude 降级 / 美区 Apple 礼品卡充值 / 20 美元会员换算：只沾到 AI / Token 这些大类字，
// 细分全落在「会员 / 订阅 / 礼品卡」。七维里的 profileFit 是纯自评，三条全给了 2/2。
//
// 模型与 G170 两级拆词一致：
//   - 大类（1–2 个）：方向所属赛道品类词（大模型 / API / Token / AI）；
//   - 细分（2–4 个）：方向的核心角度词（免费额度 / 薅羊毛 / 实测 / 平台），至少 1 个出自方向原文；
//   - 每条候选的「标题 + 角度」必须同时含 ≥1 大类 + ≥1 细分；只保大类不算方向匹配。
// 细分不能是泛内容词（工具 / 推荐 / 测评 / 教程 …）；闸门拦下时候选要毙或换题，
// 不许改 --sub 凑词迁就候选。
//
// 用法：
//   node .claude/skills/ops-topic/references/direction-check.mjs \
//     --platform douyin --category 大模型,API,Token --sub 免费额度,薅羊毛,实测,平台 \
//     "标题 + 角度…" "另一条候选的 标题 + 角度…"
//
// 每条位置参数 = 一条候选的 `标题 + 角度`（与落库的 --title / --angle 用同一份字）。
// 体裁闸（G183）：加 `--genres <slug1,slug2>`（或多次 --genres 单值），与位置参数候选**一一对应**。
// 方向（direction）配了非空 `contentTypes`（体裁偏好）时，必须传 `--genres` 且每条都在偏好内；
// 方向未配 `contentTypes`（存量台账）时不强制传，传了就校验 slug 合法。体裁 ≠ 生产形态 `form`。
//
// stdout 只有 JSON：{ ok, categories, sub, contentTypes, candidates:[{ text, category, sub, contentType }], problems:[…] }。
// 退出码与 keyword-check.mjs / selfcheck.mjs 同构：0 = 放行；7 = 不许往下走；2 = 用法错误。

import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';

const EXIT_BLOCK = 7;
const EXIT_USAGE = 2;

// 泛内容词：不能当大类也不能当细分。选题只靠「工具 / 推荐 / 测评」这类词命中方向，等于没锚定。
// 体裁 slug 词表（与 src/shared/ops.ts::OPS_CONTENT_TYPES 一致；契约测试交叉校验）。
const CONTENT_TYPE_SLUGS = [
  'oral_explainer',
  'review_compare',
  'avoid_pitfalls',
  'tutorial',
  'news_explainer',
  'drama_skit',
  'product_seeding',
  'list_roundup',
  'vlog_story',
  'qa_opinion',
];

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
  const candidates = [];
  const genres = [];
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
    } else if (token === '--genres') {
      const value = args[i + 1];
      if (!value) die('--genres 缺值（候选体裁 slug，与候选一一对应；逗号分隔或重复 --genres）');
      genres.push(...splitList(value));
      i += 1;
    } else if (token.startsWith('-')) {
      die(`未知参数：${token}`);
    } else {
      candidates.push(token);
    }
  }
  if (candidates.length === 0) die('至少传一条候选（位置参数：标题 + 角度）');
  return { platform, directionFile, categories, sub, genres, candidates };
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

function clip(text) {
  const chars = [...text.trim()];
  return chars.length > 24 ? `${chars.slice(0, 24).join('')}…` : chars.join('');
}

function main() {
  const { platform, directionFile, categories, sub, genres, candidates } = parseArgs(process.argv);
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
    problems.push(`大类词必须 1–2 个（现在 ${cleanCategories.length} 个）；如 大模型 / API / Token`);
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
    problems.push(`细分词必须 2–4 个（现在 ${cleanSub.length} 个）；如 免费额度 / 薅羊毛 / 实测 / 平台`);
  }
  let subGrounded = 0;
  for (const item of cleanSub) {
    if (charLength(item) < 2) {
      problems.push(`细分词「${item}」太短：至少 2 个字`);
    } else if (GENERIC_WORDS.has(item.toLowerCase())) {
      problems.push(`细分词「${item}」是泛内容词（工具 / 推荐 / 测评这类），不能当细分 —— 「${item}」吸不到方向核心角度`);
    } else if (sourceText.includes(item.toLowerCase())) {
      subGrounded += 1;
    }
  }
  if (cleanSub.length >= 2 && subGrounded === 0 && sourceText.trim()) {
    problems.push(`细分词里至少 1 个要出自方向原文（赛道 / 定位 / 支柱里的原词），现在 ${cleanSub.join(' / ')} 一个都不在`);
  }

  // 体裁闸（G183）：本平台 active（或未显式标 draft 的旧 fixture）方向若配了非空 contentTypes，强校验每条候选体裁。
  const activeDirs = directions.filter((d) => d.status !== 'draft');
  const preferred = [...new Set(activeDirs.flatMap((d) => (Array.isArray(d.contentTypes) ? d.contentTypes : [])))];
  if (preferred.some((g) => !CONTENT_TYPE_SLUGS.includes(g))) {
    problems.push(`方向 contentTypes 含非法体裁 slug（合法词表：${CONTENT_TYPE_SLUGS.join(' / ')}）`);
  }
  if (preferred.length > 0 && genres.length !== candidates.length) {
    problems.push(
      `平台方向定了体裁偏好（contentTypes：${preferred.join(' / ')}），必须用 --genres 给每条候选各传 1 个体裁 slug（现在候选 ${candidates.length} 条、--genres ${genres.length} 个）`,
    );
  } else if (genres.length !== 0 && genres.length !== candidates.length) {
    problems.push(`--genres 数量（${genres.length}）必须与候选数量（${candidates.length}）一一对应`);
  }
  for (const g of genres) {
    if (!CONTENT_TYPE_SLUGS.includes(g)) {
      problems.push(`非法体裁 slug「${g}」（合法：${CONTENT_TYPE_SLUGS.join(' / ')}；不是 video / image_text 等生产形态）`);
    } else if (preferred.length > 0 && !preferred.includes(g)) {
      problems.push(`体裁「${g}」不在本平台方向体裁偏好（contentTypes：${preferred.join(' / ')}）内 —— 换体裁，或先提请人修改方向偏好`);
    }
  }

  const seen = new Set();
  const result = [];
  for (const [index, raw] of candidates.entries()) {
    const text = raw.trim();
    if (!text) {
      problems.push('候选不能是空字符串');
      continue;
    }
    if (seen.has(text)) {
      problems.push(`候选「${clip(text)}」重复`);
    }
    seen.add(text);
    const lower = text.toLowerCase();
    const matchedCat = cleanCategories.find((c) => lower.includes(c.toLowerCase())) ?? null;
    const matchedSub = cleanSub.find((s) => lower.includes(s.toLowerCase())) ?? null;
    if (!matchedCat) {
      problems.push(
        `候选「${clip(text)}」不含大类词（${cleanCategories.join(' / ') || '未定'}）：连赛道品类都没锚住`,
      );
    }
    if (!matchedSub) {
      problems.push(
        `候选「${clip(text)}」不含细分词（${cleanSub.join(' / ') || '未定'}）：只沾大类会漂成相邻主题（如 AI 会员订阅 / 礼品卡），不是方向里的核心角度`,
      );
    }
    result.push({ text: clip(text), category: matchedCat, sub: matchedSub, contentType: genres[index] ?? null });
  }

  const ok = problems.length === 0;
  out({ ok, categories: cleanCategories, sub: cleanSub, contentTypes: preferred, candidates: result, problems });
  process.exit(ok ? 0 : EXIT_BLOCK);
}

main();
