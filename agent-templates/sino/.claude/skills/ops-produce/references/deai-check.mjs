#!/usr/bin/env node
// 去 AI 味机械扫描（G165）：补「五维自评只靠模型给自己打分」的盲区。
//
// 职责边界（与 selfcheck.mjs / content-guard.mjs 分工）：
// - 硬拦（hard）：结构化「假对比 / 对举骨架」——这类句式靠换词救不回来，必须整句重写。
//   故意不把「不是 A，是 B」「似乎 / 仿佛」放进硬拦：前者是 liveness.md 点名的口语改法
//   （「不是贵，是光圈小了一档」），后者涉及保真层情态（不确定就该写似乎），硬拦会逼模型丢事实。
// - 软提醒（soft）：禁用套词、伪深度词、商务黑话、报幕腔、一句 4 个以上「的」等。
//   命中不毙稿（退出码仍为 0），列出来让改稿时逐句按保真层判断，不删词糊弄。
// - 豁免：白名单文件（默认 `ops/deai-allow.txt`，一行一条原句片段，`#` 开头为注释），
//   用于纠正事实 / 区分范围的真对比句（如「也不是每台车都是这毛病」）。只对 hard 生效。
//
// CLI：
//   node deai-check.mjs --file <文案.md 或 .txt> [--allow <白名单.txt>]
// stdout 输出 JSON { ok, hardCount, softCount, suppressedCount, dashCount, hard, soft }。
// 退出码：0 = 无硬命中（可有软提醒）；7 = 有硬命中；2 = 用法 / 读文件错误。
// 该逻辑也被同目录 selfcheck.mjs 直接 import，扫同一份 copy.md。

import { readFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const EXIT_BLOCK = 7;
const EXIT_USAGE = 2;

/**
 * 硬拦规则：每条只在自己的分句内匹配（避免跨句把两段正常话拼成假对比）。
 * 正则独立编写；注释说明「为什么拦」与「怎么改」，不写空话。
 */
const HARD_RULES = [
  {
    id: 'not-but',
    label: '不是…而是…',
    re: /(?:不是|绝非)[^。！？!?\n]{1,35}?而是/,
    hint: '直接说后半句的判断，把「不是…」半句删掉',
  },
  {
    id: 'rather-than',
    label: '与其说…不如说…',
    re: /与其说[^。！？!?\n]{1,35}?不如说/,
    hint: '只留更准的那一句说法',
  },
  {
    id: 'not-in-but-in',
    label: '不在于…而在于…',
    re: /不在于[^。！？!?\n]{1,25}?而在于/,
    hint: '直接说关键在哪个具体动作或条件上',
  },
  {
    id: 'you-think-but-actually',
    label: '你以为…其实…',
    re: /你以为[^。！？!?\n]{1,35}?其实/,
    hint: '别替观众立错误认知再纠正，直接亮事实',
  },
  {
    id: 'not-only-more',
    label: '不只是／不仅…更是…',
    re: /(?:不只是|不仅是?|不止是)[^。！？!?\n]{1,25}?更是/,
    hint: '去掉拔高层级，留一个具体好处说透',
  },
  {
    id: 'only-not-enough',
    label: '只…不够，还要…',
    re: /只[^。！？!?\n]{1,15}?不够[，,]?(?:还要|还得|更得|更要)/,
    hint: '直接写那一步具体怎么做',
  },
  {
    id: 'only-then-is',
    label: '只有／只是…才是…',
    re: /(?:只有|只是)[^。！？!?\n]{1,20}?才是/,
    hint: '去掉「唯一正确解」腔，写适用条件',
  },
  {
    id: 'x-not-problem-y-is',
    label: 'X不是问题，Y才是',
    re: /[^。！？!?\n]{1,12}不是问题[，,]?[^。！？!?\n]{1,12}才是/,
    hint: '直接说真正卡在哪一步',
  },
  {
    id: 'not-call-but-call',
    label: '不叫／不算 X，叫 Y',
    re: /不[叫算][^。！？!?\n]{1,15}?[，,]这?叫/,
    hint: '直接说这件事实际是什么',
  },
  {
    id: 'deictic-contrast',
    label: '不 A X，A 的是 Y（指代对举变体）',
    re: /不([一-龥]{1,4})[，,]\1(?:的是|在)/,
    hint: '把抽象指代还原成具体动作',
  },
  {
    id: 'both-and',
    label: '既…又…',
    re: /既(?!然|是)[^。！？!?\n]{1,12}?又(?=[^。！？!?\n]{1,20})/,
    hint: '选一个最要紧的特点说，或拆成两个具体场景',
  },
  {
    id: 'on-one-hand',
    label: '一方面…另一方面…',
    re: /一方面[^。！？!?\n]{1,30}[，,]?另一方面/,
    hint: '按先后顺序直接讲因果',
  },
];

/** 软提醒词表：命中只提示，不毙稿（保真层优先）。 */
const SOFT_TERMS = [
  // 文学腔套词（liveness.md 第七节；「似乎 / 仿佛」涉及情态保真，命中由保真层裁决）
  '仿佛', '似乎', '不禁', '瞬间', '顿时', '缓缓', '微微一笑', '轻笑一声',
  '嘴角勾起一抹', '眼神闪过一丝', '心中一震', '空气仿佛凝固', '深邃的眼眸',
  '复杂的情绪', '不易察觉',
  // 伪深度路标
  '本质上', '归根结底', '真正的核心', '这背后反映的是', '这背后的逻辑',
  // 商务黑话
  '赋能', '抓手', '底层逻辑', '认知跃迁', '闭环思维', '形成闭环', '生态闭环',
  '颗粒度', '组合拳', '心智占领',
  // 口播套话与下期预告腔
  '干货来了', '正确姿势', '行业公开的秘密', '说了这么多', '收个总',
  '让我们一起', '未来可期', '下期更精彩', '不迷路', '以上就是本期',
];

const SOFT_PATTERNS = [
  { id: 'follow-era', label: '「随着…」宏观起笔', re: /^随着[^。！？!?\n]{1,20}/, hint: '删掉时代背景，从具体的事或数字说起' },
  { id: 'carry-out', label: '「进行 + 动作名词」书面腔', re: /进行(?:了|着)?(?:一次|一个|系统性|全面)?(?:的)?(?:对比|分析|优化|提升|调整|处理|讨论)/, hint: '直接用动词（对比 / 分析 / 调）' },
  { id: 'not-a-but-b', label: '「不是 A，是 B」对举（口语纠正事实可保留）', re: /不是[^。！？!?\n，,]{1,20}[，,]是(?!不)/, hint: '确认是真人纠正事实（可进白名单或按保真保留），还是 AI 凑对仗' },
  { id: 'not-only-also', label: '「不仅／不光…还…」递进对举', re: /(?:不仅|不光|不止)[^。！？!?\n]{1,25}[，,]?还/, hint: '避免排比式夸优点，改成具体场景' },
  { id: 'self-qa-host', label: '报幕腔 / 主持人口吻', re: /接下来我[们]?[会]?分|首先[，,]我[们]?来|下面我[们]?[来就]/, hint: '删掉报幕，直接进下一件事' },
  { id: 'de-chain', label: '一句里「的」太多（≥4 个）', re: /^(?:[^。！？!?\n]*的){4}[^。！？!?\n]*$/, hint: '把长定语拆成两三个短句，先说东西再说修饰' },
  { id: 'four-char-stack', label: '四字短语三连排比', re: /[一-龥]{4}、[一-龥]{4}、[一-龥]{4}/, hint: '顿号串起来的工整四字词组容易像公文，拆成自然长短句（普通逗号短句不算）' },
];

/** 去掉 markdown 标题行（`## 口播` 等结构标记不是外发文案），保留原始行号。 */
function contentLines(text) {
  return String(text)
    .replace(/^﻿/, '')
    .split(/\r?\n/)
    .map((raw, i) => ({ line: i + 1, text: raw.trim() }))
    .filter((row) => row.text !== '' && !row.text.startsWith('#'));
}

/** 按标点与换行切分句；保留行号方便改稿定位。 */
function splitClauses(text) {
  const clauses = [];
  for (const { line, text: row } of contentLines(text)) {
    for (const part of row.split(/[。！？!?；;，,\n—]+/)) {
      const clause = part.replace(/^[-*>•\s\d.、)）]+/, '').trim();
      if (clause) clauses.push({ line, text: clause });
    }
  }
  return clauses;
}

/** 解析白名单文件内容：忽略空行与 `#` 注释，去掉首尾空白。 */
export function parseAllowlist(raw) {
  return String(raw)
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => line !== '' && !line.startsWith('#'));
}

/**
 * 扫描文案。
 * @param {string} text 待检文案（支持 markdown，标题行自动跳过）
 * @param {{ allow?: string[] }} [options] allow：白名单原句片段，命中其中任意片段的分句豁免 hard
 * @returns {{ ok: boolean, hardCount: number, softCount: number, suppressedCount: number, dashCount: number, hard: Array, soft: Array }}
 */
export function scanDeai(text, { allow = [] } = {}) {
  const allowList = allow.filter((item) => typeof item === 'string' && item.trim().length >= 2).map((s) => s.trim());
  const hard = [];
  const soft = [];
  let suppressedCount = 0;

  // 把逗号也作为切分后，「不是…，而是…」会被切开；所以对带「，」连接的成对句式，
  // 额外按「整行 / 整句」再扫一遍，结果按规则 id + 行号去重。
  const segments = [];
  for (const { line, text: row } of contentLines(text)) {
    for (const sentence of row.split(/[。！？!?；;]+/)) {
      const trimmed = sentence.trim();
      if (trimmed) segments.push({ line, text: trimmed });
    }
  }

  const seenHard = new Set();
  for (const seg of segments) {
    const exempt = allowList.some((phrase) => seg.text.includes(phrase));
    for (const rule of HARD_RULES) {
      if (seenHard.has(`${rule.id}:${seg.line}`)) continue;
      // de-chain 之类长规则在分句里判，硬规则都在句段上判（不会跨句）
      const m = rule.re.exec(seg.text);
      if (!m) continue;
      seenHard.add(`${rule.id}:${seg.line}`);
      if (exempt) {
        suppressedCount += 1;
        continue;
      }
      hard.push({
        ruleId: rule.id,
        type: rule.label,
        line: seg.line,
        excerpt: m[0],
        segment: seg.text.length > 60 ? `${seg.text.slice(0, 60)}…` : seg.text,
        hint: rule.hint,
      });
    }
  }

  // 软提醒：词频与句内密度在「分句」上查（避免一句话里同一个词刷十几次重复报），
  // 而「不是 A，是 B」「不仅…还…」这类跨逗号结构要在「句段」（不拆逗号）上查。
  const clauses = splitClauses(text);
  const seenSoft = new Set();
  for (const { line, text: clause } of clauses) {
    for (const term of SOFT_TERMS) {
      if (!clause.includes(term)) continue;
      const key = `term:${term}:${line}`;
      if (seenSoft.has(key)) continue;
      seenSoft.add(key);
      soft.push({ ruleId: 'banned-term', type: '禁用套词 / 黑话 / 套话', line, excerpt: term, segment: clause, hint: '按保真层判断：不丢数字 / 条件 / 情态才整句重写' });
    }
  }
  for (const { line, text: seg } of segments) {
    for (const pat of SOFT_PATTERNS) {
      const m = pat.re.exec(seg);
      if (!m) continue;
      const key = `${pat.id}:${line}`;
      if (seenSoft.has(key)) continue;
      seenSoft.add(key);
      soft.push({ ruleId: pat.id, type: pat.label, line, excerpt: m[0].slice(0, 30), segment: seg, hint: pat.hint });
    }
  }

  // 破折号按全文统计（liveness：一篇最多一两处，超过 5 处提醒）
  const dashCount = (String(text).match(/——/g) || []).length;
  if (dashCount > 5) {
    soft.push({
      ruleId: 'dash-overuse',
      type: '破折号过多',
      line: 0,
      excerpt: `${dashCount} 处「——」`,
      segment: `全文共 ${dashCount} 处破折号`,
      hint: 'liveness 建议一篇最多一两处；多数破折号可直接改成句号或逗号',
    });
  }

  return {
    ok: hard.length === 0,
    hardCount: hard.length,
    softCount: soft.length,
    suppressedCount,
    dashCount,
    hard,
    soft,
  };
}

function parseArgs(argv) {
  let file = null;
  let allowFile = null;
  for (let i = 2; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === '--file' || arg === '-f') {
      file = argv[++i];
    } else if (arg === '--allow') {
      allowFile = argv[++i];
    } else if (arg.startsWith('-')) {
      throw new Error(`不认识的参数：${arg}`);
    } else if (!file) {
      file = arg;
    } else {
      throw new Error(`多出来的参数：${arg}`);
    }
  }
  if (!file || (allowFile === undefined && argv.includes('--allow'))) {
    throw new Error('用法：node deai-check.mjs --file <文案文件> [--allow <白名单文件>]');
  }
  return { file, allowFile };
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
    const text = await readFile(opts.file, 'utf8');
    const defaultAllow = resolve(process.cwd(), 'ops/deai-allow.txt');
    const allowPath = opts.allowFile ? resolve(opts.allowFile) : defaultAllow;
    const allow = existsSync(allowPath) ? parseAllowlist(await readFile(allowPath, 'utf8')) : [];
    const result = scanDeai(text, { allow });
    console.log(JSON.stringify(result, null, 2));
    process.exit(result.ok ? 0 : EXIT_BLOCK);
  } catch (err) {
    console.error(`读文件失败：${err.message}`);
    process.exit(EXIT_USAGE);
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  await main();
}
