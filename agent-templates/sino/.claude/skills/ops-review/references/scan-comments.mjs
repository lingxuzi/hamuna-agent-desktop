#!/usr/bin/env node
// 评论区解析 + 意向判定。
//
// 为什么是脚本而不是文档里一段段「读 JSON、挑字段、判意图」：
// 这件事每一轮都要做，而 Agent 每次挑出来的字段名和意图分类都不一样。同一个微信号
// 下的评论，这一轮判 price、下一轮判 other，名单的可信度就没了。脚本跑一次，
// 同一份响应体永远给出同一个答案。
//
// **它不碰浏览器。** 浏览器的活（打开作品页、滚动加载评论、`net --index` 取出响应体）
// 由 `ops-review/SKILL.md` 的「自动抓评论」编排；这里只管两件事：
//
//   1. 把平台原始响应的评论节点归一化成稳定字段（id / 作者 / 正文 / 时间 / 点赞 / 父评论）
//   2. 用 `classify.mjs` 判意图：给了 `--model` 就用模型判（设置里选的 provider/model），
//      没给就退回 `INTENT_RULES` 正则
//
// 为什么判意图交给模型：正则是词表，观众换个说法（「这锅子几个钱」「哪儿能搞到」）
// 就漏。模型读整句意思，提示词就是面板上「判线索用的说法」那一栏。
// 那栏空着时用下面的 `INTENT_RULES` —— 它成了模型的提示源，不再单独当判据。
//
// 为什么分开：归一化是纯函数，可以离线跑测试；判意图要模型、要网络；浏览器编排要
// 真机、要登录态。混在一起就没法回归了。这和 `scoring.mjs` 只吃台账、不碰网络是同一个理由。
//
// ⚠️ **字段名未在本机实测。** 下面每个平台的候选链来自真实响应体的已知形状
// （小红书那条来自 Easel `xhs_comment.py` 的 `_norm_comment`，已在那边真机跑过；
// 抖音那条来自其 web 评论接口的公开结构），但本项目**没有在真机页面上验证过**。
// 所以全部用「候选链 + 兜底空值」，任一字段读不到就留空，**不猜**。
// 第一次真机采集后，把实际字段名回填进 `PLATFORM_SHAPES` 并更新这段注释。
//
// 用法：
//   hamuna browser net --match comment --index 0 --json | node scan-comments.mjs --platform douyin
//   node scan-comments.mjs --platform xiaohongshu --file body.json
//   node scan-comments.mjs --platform douyin --file page1.json --file page2.json
//
// 输入：`browser net --index` 的输出（`{success, data:{body, status, url}}`），
// 或裸的响应体字符串 / JSON。多个 `--file` 会合并去重（滚动加载会发多次请求）。
// 输出：stdout 只有 JSON。

import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';

import { classifyIntents, opsModelFromArgs } from './classify.mjs';

// ── 平台形状 ──────────────────────────────────────────────────────────
//
// 每个平台一个「去哪找评论数组」+「节点字段候选链」。候选链的每一项都可能是
// 嵌套路径（用 `.` 分隔），按顺序取第一个非空值 —— 平台改版时字段名会挪，
// 防御性兜底比精确断言活得久。
//
// **不要在这里加 `?? 0`。** 读不到点赞就是 `null`，不是 0。0 会被下游算成
// 「这条没人赞」，而真相是「没读到」。这两种在名单里的含义正相反。
const PLATFORM_SHAPES = {
  douyin: {
    // `{comments: [...]}`；子评论在 `reply_comment` 里。
    commentsPath: 'comments',
    childPath: 'reply_comment',
    fields: {
      id: ['cid', 'comment_id', 'aweme_id'],
      authorName: ['user.nickname', 'nickname', 'user_name'],
      content: ['text', 'content'],
      createdAt: ['create_time', 'createTime'],
      likeCount: ['digg_count', 'like_count'],
      ipLocation: ['ip_label', 'ip_location'],
      parentId: ['reply_id', 'parent_id'],
    },
  },
  xiaohongshu: {
    // 形如 `{data: {comments: [...]}}`；子评论在 `sub_comments` 里。
    // 这条来自 Easel `xhs_comment.py`，在那边真机跑通过。
    commentsPath: 'data.comments',
    childPath: 'sub_comments',
    fields: {
      id: ['id', 'comment_id'],
      authorName: ['user_info.nickname', 'user_info.nick_name', 'nickname'],
      content: ['content', 'text'],
      createdAt: ['create_time', 'time'],
      likeCount: ['like_count', 'liked_count', 'like'],
      ipLocation: ['ip_location', 'ip_location_name'],
      parentId: ['parent', 'target_comment_id', 'reply_id'],
    },
  },
};

/** 按 `.` 分隔的候选链取值；读不到返回 `undefined`（不是空串，也不是 0）。 */
function pick(node, chain) {
  for (const path of chain) {
    let cur = node;
    for (const key of path.split('.')) {
      if (cur === null || typeof cur !== 'object') {
        cur = undefined;
        break;
      }
      cur = cur[key];
    }
    if (cur !== undefined && cur !== null && cur !== '') return cur;
  }
  return undefined;
}

/** 从 body（字符串、或已解析的 JSON）里找到 URL，用来判平台并留来源证据。 */
export function detectPlatform(url, explicit) {
  if (explicit && PLATFORM_SHAPES[explicit]) return explicit;
  const u = String(url || '').toLowerCase();
  if (u.includes('douyin.com')) return 'douyin';
  if (u.includes('xiaohongshu.com')) return 'xiaohongshu';
  return null;
}

/** 从响应体（字符串或对象）里抽评论。返回原始节点数组（含子评论，未去重）。 */
function collectNodes(body, shape) {
  // 子评论的 `parentId` 优先用它自己的字段（抖音 `reply_id` / 小红书 `target_comment_id`）；
  // 响应体没给时回落到**直接父节点**的 id。所以只往下传一层父 id，不传祖父 ——
  // 传错的话楼中楼会全挂到祖父上，面板上看起来像直接评论。
  //
  // 出参加一层包装而不是往原节点上挂属性：原节点是响应体的对象，改它会污染
  // 调用方手里的同一份数据（同一页多个数组元素可能共享引用）。
  const walk = (node, parentId, out) => {
    if (!node || typeof node !== 'object') return;
    const children = pick(node, [shape.childPath]);
    if (Array.isArray(children)) {
      const selfId = String(pick(node, shape.fields.id) ?? '');
      for (const child of children) walk(child, selfId, out);
    }
    out.push({ node, parentId: parentId || null });
  };

  // 顺着 `.` 路径走。`data.comments` 这种两段路径在 XHS 上是常态。
  let container = body;
  for (const key of shape.commentsPath.split('.')) {
    if (container === null || typeof container !== 'object') return [];
    container = container[key];
  }
  if (!Array.isArray(container)) return [];

  const out = [];
  for (const node of container) walk(node, null, out);
  return out;
}

/**
 * @typedef {object} ScannedComment
 * @property {string} id
 * @property {string} platform
 * @property {string} authorName
 * @property {string} content
 * @property {'price'|'where'|'howto'|'topic'|'other'} intent
 * @property {number|null} likeCount 读不到就是 null，不是 0
 * @property {number|null} createdAt 平台原始时间戳（秒或毫秒）
 * @property {string|null} ipLocation
 * @property {string|null} parentId 楼中楼的上级评论 id
 */

/**
 * @typedef {object} ScanStats
 * @property {number} total
 * @property {number} kept
 * @property {number} droppedNoId 没有平台侧 id，天然键缺一半，丢掉
 * @property {number} droppedNoIntent 围观 / 无商业意图
 * @property {boolean} [unparsable] 响应体不是 JSON（登录墙 / 截断）
 * @property {number} [unparsablePages]
 */

/**
 * 归一化 + 去重 + 判意图。
 *
 * @param {unknown} body 响应体：字符串或已解析的 JSON
 * @param {string} platform 平台 id
 * @returns {{comments: ScannedComment[], stats: ScanStats}}
 */
export function parseComments(body, platform, kicker) {
  const shape = PLATFORM_SHAPES[platform];
  if (!shape) {
    return { comments: [], stats: { total: 0, kept: 0, droppedNoId: 0, droppedNoIntent: 0 } };
  }

  let parsed = body;
  if (typeof body === 'string') {
    try {
      parsed = JSON.parse(body);
    } catch {
      // 响应体可能是被截断的（`browser net` 的 body 上限 2MB），也可能是
      // 非 JSON（登录墙返回 HTML）。两种情况都返回空 + 零统计，让调用方
      // 区分「解析不了」和「没有评论」—— 这两个在名单里不能混。
      return {
        comments: [],
        stats: { total: 0, kept: 0, droppedNoId: 0, droppedNoIntent: 0, unparsable: true },
      };
    }
  }

  const nodes = collectNodes(parsed, shape);
  const seen = new Set();
  const comments = [];
  let droppedNoId = 0;
  let droppedNoIntent = 0;

  for (const { node, parentId: parentFallback } of nodes) {
    const rawId = pick(node, shape.fields.id);
    // 没有平台侧 id 的评论**不记**：天然键是 `(platform, commentId)`，
    // 少一半的话下次采集会变成两条，名单上「多少人在问价」就被灌了假数。
    if (rawId === undefined || String(rawId).trim() === '') {
      droppedNoId += 1;
      continue;
    }
    const id = String(rawId).trim();
    if (seen.has(id)) continue;
    seen.add(id);

    const content = String(pick(node, shape.fields.content) ?? '').trim();
    const likes = pick(node, shape.fields.likeCount);
    const createdAt = pick(node, shape.fields.createdAt);
    comments.push({
      id,
      platform,
      authorName: String(pick(node, shape.fields.authorName) ?? '').trim(),
      content,
      /* intent 先留空，由调用方统一填（模型路要批处理，正则路是纯函数）。 */
      intent: null,
      // 读不到就是 null，不是 0 —— 0 会被算成「没人赞」。
      likeCount: likes === undefined ? null : Number(likes) || null,
      // 平台给的是秒或毫秒时间戳，原样留着；格式化成日期是展示层的事。
      createdAt: createdAt === undefined ? null : Number(createdAt) || null,
      ipLocation: String(pick(node, shape.fields.ipLocation) ?? '').trim() || null,
      parentId:
        String(pick(node, shape.fields.parentId) ?? parentFallback ?? '').trim() || null,
    });
  }

  // 判意图：给了模型就批量问一次，否则正则。`null` 的是围观，不记。
  const kickerCfg = kicker ?? null;
  const intents = classifyIntents(comments.map((c) => c.content), kickerCfg);
  const kept = [];
  for (let i = 0; i < comments.length; i += 1) {
    if (intents[i]) {
      comments[i].intent = intents[i];
      kept.push(comments[i]);
    } else {
      droppedNoIntent += 1;
    }
  }

  return {
    comments: kept,
    stats: {
      total: nodes.length,
      kept: kept.length,
      droppedNoId,
      droppedNoIntent,
    },
  };
}

// ── CLI ───────────────────────────────────────────────────────────────

function die(msg, code = 1) {
  console.error(msg);
  process.exit(code);
}

async function readStdin() {
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

async function main() {
  const args = process.argv.slice(2);
  let platform = null;
  let model = null;
  let hints = '';
  const files = [];
  for (let i = 0; i < args.length; i += 1) {
    const arg = args[i];
    if (arg === '--platform') platform = args[++i];
    else if (arg === '--file') files.push(args[++i]);
    // 判线索的模型，来自 `hamuna ops settings --json` 的 `opsModel`（`provider/model`）。
    else if (arg === '--model') model = args[++i];
    else if (arg === '--hints') hints = args[++i] ?? '';
    else if (arg === '-h' || arg === '--help') {
      console.log(
        'usage: scan-comments.mjs --platform <douyin|xiaohongshu> [--model provider/model] [--hints text] [--file body.json ...]\n' +
          '       hamuna browser net --match comment --index 0 --json | scan-comments.mjs --platform douyin\n' +
          '\nOutput: JSON { comments, stats, intentCounts }. Comments without a platform id or\n' +
          'without a buy/ask intent are dropped and counted in stats.',
      );
      return;
    } else die(`unknown argument: ${arg}`);
  }

  // `null` = 设置里没选模型 → 正则路（classify.mjs 的 INTENT_RULES）。
  const kickerCfg = opsModelFromArgs(model, hints);

  // 一页可能加载多轮评论（滚动触发），所以允许多个 --file，合并去重。
  const bodies = [];
  if (files.length) {
    for (const file of files) bodies.push(await readFile(file, 'utf8'));
  } else {
    const text = await readStdin();
    if (!text.trim()) die('no input: pipe `browser net --index <n> --json` or pass --file');
    bodies.push(text);
  }

  // `browser net --index` 的外壳是 `{success, data:{body, url}}`；裸响应体也接受。
  // 拆壳时把 url 留下来判平台（调用方没给 --platform 时）。
  const merged = new Map();
  const allStats = { total: 0, kept: 0, droppedNoId: 0, droppedNoIntent: 0 };
  let unparsableCount = 0;
  let detected = null;

  for (const raw of bodies) {
    // 输入可能是三样东西：`browser net --index --json` 的外壳、裸响应体 JSON、裸响应体字符串。
    // 完全不是 JSON 的不在这里退出 —— 登录墙返回的 HTML 就是这一类，它页页都可能出现，
    // 一页挡下来不该让整批采集作废。交给 parseComments 记成 `unparsable`，
    // 与「真的没有评论」分开统计。
    let outer = null;
    try {
      outer = JSON.parse(raw);
    } catch {
      outer = null;
    }
    const rawText = outer === null ? raw : null;
    // 拆 `browser net --index --json` 的外壳 `{success, data:{body, status, url}}`。
    // **只在 `data` 里真有 `body` 键时才剥** —— 小红书的原始响应体自己就是
    // `{success, data:{comments}}`，无条件取 `outer.data` 会把它的评论列表整层剥掉，
    // 表现为「解析成功但零条评论」，而这跟「真的没人问价」在名单里长得一模一样。
    const wrapped =
      outer && typeof outer === 'object' && outer.data && typeof outer.data === 'object'
        && 'body' in outer.data;
    const data = wrapped ? outer.data : outer;
    const body = rawText !== null ? rawText : wrapped ? data.body : data;
    const url = wrapped && typeof data.url === 'string' ? data.url : undefined;

    const resolved = detectPlatform(url, platform) || detected;
    if (!resolved) {
      die(
        'cannot tell the platform: pass --platform <douyin|xiaohongshu> ' +
          '(the body was not wrapped with a recognisable url)',
      );
    }
    detected = resolved;

    const { comments, stats } = parseComments(body, resolved, kickerCfg);
    allStats.total += stats.total;
    allStats.droppedNoId += stats.droppedNoId;
    allStats.droppedNoIntent += stats.droppedNoIntent;
    if (stats.unparsable) unparsableCount += 1;
    for (const c of comments) {
      if (!merged.has(`${c.platform}:${c.id}`)) merged.set(`${c.platform}:${c.id}`, c);
    }
  }

  const comments = [...merged.values()];
  allStats.kept = comments.length;
  if (unparsableCount) allStats.unparsablePages = unparsableCount;

  const intentCounts = { price: 0, where: 0, howto: 0, topic: 0, other: 0 };
  for (const c of comments) intentCounts[c.intent] += 1;

  // stdout 只有 JSON：这个脚本的输出去喂下游（`hamuna ops add clue` 的循环），
  // 任何一行人话都会让调用方解析失败。
  console.log(
    JSON.stringify({ platform: detected, comments, stats: allStats, intentCounts }, null, 2),
  );
}

// 只在被当脚本跑时读 stdin；作为模块 import 时（测试）不执行。
// 用 pathToFileURL 而不是手拼 `file://`：工作区路径含中文时 import.meta.url 是百分号编码的，
// 手拼的 argv[1] 不是，两者永不相等 —— 脚本会 exit 0 却什么都不做。
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main().catch((e) => die(String(e && e.message ? e.message : e)));
}
