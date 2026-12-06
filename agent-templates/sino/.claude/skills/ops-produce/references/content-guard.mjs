#!/usr/bin/env node
// 出站内容安全闸门：把「要发到公开平台的文本」扫一遍。
//
// 为什么要有这个东西：文案、标题、字幕、封面大字最终会被 **真实发布到公开平台**，
// 发布出去就删不回来。一旦把内部设置误写进内容（API key、本地路径、env 变量名、
// 内网地址），泄露是一次性的、不可撤回的。
//
// 分级（照 Easel `content_guard.py` 的 BLOCK_CATEGORIES）：
// - BLOCK：真·敏感信息（凭证 / 拓扑 / 本地路径 / env 名）→ fail-closed，退出码 7。
// - WARN：AI 措辞（「由 AI 生成」「Claude」「大模型」「system prompt」）→ 只告警，退出 0。
//   AI 科普、技术解读里这些词是正常内容，硬拦会把好稿子毙掉。
//
// 规则只有一份：`compliance-gate.md` 只指向本脚本，不另抄一遍。
//
// 用法：
//   node content-guard.mjs --text "文案"
//   node content-guard.mjs --file plan.json
//   node content-guard.mjs plan.json            # 位置参数等价于 --file
//   cat draft.md | node content-guard.mjs       # 无参数读 stdin
//
// stdout 只有 JSON：{ ok, blocks:[{category,hint,masked,snippet,line}], warns:[...] }
// 退出码：有 BLOCK → 7；否则 0。

import { readFile } from 'node:fs/promises';

/** 被拦下的退出码。发布脚本据它区分「不通过」与「脚本自己崩了」。 */
const EXIT_BLOCK = 7;

/**
 * 敏感模式表：(分类, BLOCK?, 正则, 一句话说明)。
 *
 * 规则按**本项目的真实秘密**写，不照抄 Easel 的小红书内部域名：
 * 这个项目会把东西放到 `~/.hamuna/`、连 `api.anthropic.com`、用 `ANTHROPIC_*` /
 * `OPENAI_*` / `HAMUNA_*` 这类 env 名。抄别人的内网域名只能拦到别人的东西。
 */
const RULES = [
  // ── 凭证 ──
  // `sk-` 覆盖 sk-ant- / sk-proj- / 裸 sk- 三种；16 位起步，短的无意义字符串不打扰。
  ['api-key', true, /\bsk-[A-Za-z0-9_-]{16,}\b/g, '疑似 API key（sk- 开头）'],
  [
    'api-key',
    true,
    /\b(?:api[_-]?key|auth[_-]?token|access[_-]?key|secret[_-]?key|app[_-]?secret|secret)\b\s*[:=]\s*['"]?[A-Za-z0-9/_\-.+]{8,}/gi,
    '键值形式的密钥 / 令牌',
  ],
  ['api-key', true, /\bBearer\s+[A-Za-z0-9/_\-.]{12,}/gi, 'Bearer 令牌'],

  // ── env 变量名 ──（名字本身不致命，但出现在公开文案里说明草稿是从配置里粘的）
  ['env-name', true, /\bANTHROPIC_[A-Z_]+\b/g, 'Anthropic env 变量名'],
  ['env-name', true, /\bOPENAI_[A-Z_]+\b/g, 'OpenAI env 变量名'],
  ['env-name', true, /\bHAMUNA_[A-Z_]+\b/g, 'Hamuna env 变量名'],
  ['env-name', true, /\bCLAUDE_[A-Z_]+\b/g, 'Claude env 变量名'],

  // ── 本地路径 ──
  // 只认 `.hamuna` 这个目录标记，不枚举 prefix：Windows `C:\Users\x\.hamuna`、
  // macOS `/Users/x/.hamuna`、Linux `/root/.hamuna`、`~/.hamuna` 一次全中。
  // 要求前面有点号，所以公开文案里写产品名 "Hamuna" 不会误拦。
  ['internal-path', true, /\.hamuna[\\/]\S*/g, '本地配置目录路径'],
  ['internal-path', true, /\.claude[\\/]settings\.local\.json\b/g, '本地设置文件路径'],

  // ── 内部地址 ──
  ['internal-host', true, /\b127\.0\.0\.1:\d+\b/g, '本地回环地址'],
  ['internal-host', true, /\blocalhost:\d+\b/gi, 'localhost 带端口'],
  ['internal-host', true, /\b[a-z0-9-]+\.ts\.net\b/gi, 'Tailscale 内网域名'],
  ['internal-host', true, /\bapi\.anthropic\.com\b/gi, '上游 API 域名'],

  // ── 私网 IP ──
  // 三种前缀必须分开写段数：共享 {2,3} 会让 "macOS 10.15.7" / semver "10.3.2"
  // 命中 proxy-ip（BLOCK 级）而硬拦发布 —— Easel 实测踩过这条，注释照搬。
  [
    'proxy-ip',
    true,
    /\b(?:(?:10(?:\.\d{1,3}){3})|(?:192\.168(?:\.\d{1,3}){2})|(?:172\.(?:1[6-9]|2\d|3[01])(?:\.\d{1,3}){2}))(?::\d+)?\b/g,
    '私网 / 代理 IP',
  ],

  // ── AI 措辞（WARN：科普 / 技术解读里可能是正常内容）──
  ['ai-disclosure', false, /由\s*AI\s*(?:生成|创作|撰写|制作|完成)/g, '「由 AI 生成」类措辞'],
  ['ai-disclosure', false, /\bClaude\s*Code\b/gi, '内部制作引擎名'],
  ['ai-disclosure', false, /\bClaude\b/gi, '模型名'],
  ['ai-disclosure', false, /\bAnthropic\b/gi, '模型厂商名'],
  ['ai-disclosure', false, /\bclaude-[a-z0-9][a-z0-9.\-[\]*]*\b/gi, 'Claude 模型 ID'],
  ['ai-disclosure', false, /(?:append-)?system[\s-]?prompt/gi, '系统提示词字样'],
  ['ai-disclosure', false, /大模型|大语言模型/g, '大模型措辞'],
  ['ai-disclosure', false, /智能体/g, '智能体措辞'],
];

/** 命中值打码：保留首尾少量字符，报告里不再回显完整秘密。 */
function mask(value) {
  const v = value.trim();
  if (v.length === 0) return '***';
  if (v.length <= 8) return `${v[0]}***`;
  return `${v.slice(0, 4)}***${v.slice(-2)}`;
}

/** 行号索引：offset → 1-based 行号。 */
function lineIndex(text) {
  const starts = [0];
  for (let i = 0; i < text.length; i += 1) {
    if (text[i] === '\n') starts.push(i + 1);
  }
  return (offset) => {
    let lo = 0;
    let hi = starts.length - 1;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      if (starts[mid] <= offset) lo = mid;
      else hi = mid - 1;
    }
    return lo + 1;
  };
}

/** 命中前后文，命中本体打码。 */
function snippet(text, start, end, ctx = 12) {
  const lo = Math.max(0, start - ctx);
  const hi = Math.min(text.length, end + ctx);
  const before = text.slice(lo, start).replace(/\s+/g, ' ');
  const after = text.slice(end, hi).replace(/\s+/g, ' ');
  const pre = lo > 0 ? '…' : '';
  const suf = hi < text.length ? '…' : '';
  return `${pre}${before}【${mask(text.slice(start, end))}】${after}${suf}`;
}

/** 扫描一段文本，返回 { blocks, warns }。同一片段被多条规则命中只留最长的那条。 */
function scan(text) {
  if (!text) return { blocks: [], warns: [] };
  const lineOf = lineIndex(text);
  const hits = [];

  for (const [category, isBlock, pattern, hint] of RULES) {
    pattern.lastIndex = 0; // /g 正则跨调用复用，必须重置
    let m;
    while ((m = pattern.exec(text)) !== null) {
      if (m[0].length === 0) {
        pattern.lastIndex += 1;
        continue;
      }
      hits.push({
        category,
        block: isBlock,
        hint,
        start: m.index,
        end: m.index + m[0].length,
      });
    }
  }

  // 按位置排、长的优先；完全被前一条包住的丢掉（同一段文字不重复报）。
  hits.sort((a, b) => a.start - b.start || b.end - b.start - (a.end - a.start));
  const kept = [];
  for (const hit of hits) {
    if (kept.some((k) => hit.start >= k.start && hit.end <= k.end)) continue;
    kept.push(hit);
  }

  const blocks = [];
  const warns = [];
  for (const hit of kept) {
    const item = {
      category: hit.category,
      hint: hit.hint,
      masked: mask(text.slice(hit.start, hit.end)),
      snippet: snippet(text, hit.start, hit.end),
      line: lineOf(hit.start),
    };
    (hit.block ? blocks : warns).push(item);
  }
  return { blocks, warns };
}

async function readInput(argv) {
  const args = argv.slice(2);
  const textIdx = args.indexOf('--text');
  if (textIdx !== -1) return args[textIdx + 1] ?? '';
  const fileIdx = args.findIndex((a) => a === '--file' || a === '-f');
  let file = fileIdx !== -1 ? args[fileIdx + 1] : null;
  if (!file) file = args.find((a) => !a.startsWith('-')) ?? null;
  if (file) return readFile(file, 'utf8');
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

/**
 * 输入可能是 plan.json 这类结构化文件。JSON 整体扫描会把键名和转义字符也算进去，
 * 片段和行号都没有意义，所以先把所有字符串值摊平，一行一条，再扫。
 * 摊平失败（不是 JSON）就按原文扫。
 */
function flattenStrings(value, out = []) {
  if (typeof value === 'string') out.push(value);
  else if (Array.isArray(value)) for (const v of value) flattenStrings(v, out);
  else if (value && typeof value === 'object') for (const v of Object.values(value)) flattenStrings(v, out);
  return out;
}

function normalize(raw) {
  try {
    const strings = flattenStrings(JSON.parse(raw));
    if (strings.length > 0) return strings.join('\n');
  } catch {
    // 不是 JSON，按原文处理
  }
  return raw;
}

const text = normalize(await readInput(process.argv));
const { blocks, warns } = scan(text);
const out = { ok: blocks.length === 0, blocks, warns };
console.log(JSON.stringify(out, null, 2));
process.exit(out.ok ? 0 : EXIT_BLOCK);
