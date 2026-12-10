#!/usr/bin/env node
// 判意图：把一条评论判成 price / where / howto / topic / other（或 null = 围观，不记）。
//
// 为什么要有这个文件，而不是留在 scan-comments.mjs 里：
//   判据从「正则词表」换成了「模型读整句」。模型在哪、叫什么是**设置**（运营面板
//   「判线索的模型」），所以这一层要查设置、起子进程。归一化（parseComments）保持纯
//   函数，测试不用起进程。
//
// 两条路：
//   1. 给了 `--model provider/model`（scan-comments.mjs 从 `hamuna ops settings` 读出来传进来）
//      → 一次起一个 node 子进程，把**整批**评论 + 提示词打成 JSON 从 stdin 喂进去，
//        模型一次出全部判词。批处理而不是逐条：几十条评论逐条问模型既慢又贵。
//   2. 没给 → `INTENT_RULES` 正则（原 scan-comments.mjs 的词表）。设置里还没选模型时
//      走这条，输出形状完全一样，下游不用分支。
//
// 密钥不出进程：子进程自己从 `~/.hamuna/config.json` 读 provider 的 key，只收到
// provider id + model id。提示词那栏来自台账（用户可改），也不含密钥。

import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';

// ── 正则退化路 ────────────────────────────────────────────────────────
//
// 顺序有意义：**先判贵的、具体的，再判泛的**。「这个多少钱在哪买」同时命中 price 和
// where，归 price —— 问价的人已经过了「要不要」这一步，是最强信号。
// `other` 不是兜底垃圾筐：只有**带产品指代**的才进（见 `_PRODUCT_HINT_RE`），
// 否则「好看」也会被归进 other，名单就废了。
export const INTENT_RULES = [
  {
    intent: 'price',
    // 「多少钱」「什么价」「有优惠吗」「几块」「打折」
    re: /多少钱|什么价|价格|有优惠|优惠吗|几块|多少米|折扣|打折|贵吗|便宜吗|报价/,
  },
  {
    intent: 'where',
    // 「在哪买」「哪里买」「求链接」「店铺」「怎么买」「有链接吗」
    re: /在哪买|哪里买|哪买|求链接|链接吗|要链接|店铺|怎么买|哪里能买|哪儿买|上架|购买|下单|淘宝|拼多多|橱窗/,
  },
  {
    intent: 'howto',
    // 「怎么用」「能装多少」「适合我吗」「尺寸」「效果怎么样」
    re: /怎么用|如何使用|怎么装|能装多少|适合我吗|适合.*吗|尺寸|多大|效果怎么样|好用吗|质量怎么样|耐用吗/,
  },
  {
    intent: 'topic',
    // 「想看」「求教程」「出个视频」「讲讲」
    re: /想看|求教程|出个视频|出期|讲讲|讲一下|能不能做一期|做个视频|测评一下|测一下/,
  },
];

/** `other` 的准入：评论要冲着**产品**来，不是冲着内容来。 */
const _PRODUCT_HINT_RE = /这个|这款|这件|这套|同款|你们家|你家|你店里|产品|商品/;

/** 纯围观。命中这些且没有更强的意图 → 直接丢。 */
const _NOISE_RE = /^(哈+|呵+|笑死|好看|学到了|收藏了|马住|已阅|谢谢|感谢|支持|加油|太棒了|厉害|绝了|赞|顶|第一|沙发)[！!。.~～\s]*$/;

/** 判一条评论的意图（正则路）。返回 5 档之一，或 `null` = 不记。 */
export function classifyIntent(text) {
  const content = String(text || '').trim();
  if (!content) return null;
  if (_NOISE_RE.test(content)) return null;
  for (const rule of INTENT_RULES) {
    if (rule.re.test(content)) return rule.intent;
  }
  if (_PRODUCT_HINT_RE.test(content)) return 'other';
  return null;
}

// ── 模型路 ────────────────────────────────────────────────────────────

const VALID_INTENTS = new Set(['price', 'where', 'howto', 'topic', 'other']);

/**
 * 把「判线索用的说法」那栏（逗号 / 分号分隔的短句）拼进提示词。
 * 空串 = 用下面的缺省。它与 `src/shared/ops.ts::OPS_DEFAULT_CLUE_HINTS` 是同一段
 * 意思 —— 那边给面板做 placeholder，这边给模型做提示；改一处要改两处。
 */
export const DEFAULT_HINTS =
  '问价格、问有没有优惠、问在哪买、问怎么买；' +
  '问怎么用、尺寸多大、质量怎么样；' +
  '点题想看什么内容、求教程、求测评。' +
  '「哈哈」「好看」「学到了」这类纯围观不算。';

function buildPrompt(hints) {
  return [
    '你在给短视频评论判意图。对每一条评论，从下面五档里选一档，或判为 null：',
    '- price：问价格 / 优惠',
    '- where：问在哪买 / 链接 / 店铺',
    '- howto：问怎么用 / 尺寸 / 质量（冲着具体产品的用法）',
    '- topic：想看这个号讲什么 / 求教程 / 求测评（是对内容的点题，不是问商品）',
    '- other：冲着产品来但归不进上面任何一栏',
    '- null：纯围观、夸奖、附和，没有购买或点题意图',
    '',
    '这个号认得的说法：',
    hints && hints.trim() ? hints.trim() : DEFAULT_HINTS,
    '',
    '只输出 JSON：{"results":[{"i":<输入序号>,"intent":"price|where|howto|topic|other|null"}]}',
    '序号必须和输入一一对应，不多不少。',
  ].join('\n');
}

/** 本仓库的 node 可执行文件：当前进程自己的 execPath，别去 PATH 里找。 */
function nodeBinary() {
  return process.execPath || 'node';
}

/**
 * 模型 id → 设置。**由 ops-review 的编排从 `hamuna ops settings --json` 读出来、
 * 经 `--model` / `--hints` 传给 `scan-comments.mjs`**，这里不自己去调 CLI：
 * 脚本跑在 Agent 的 shell 里，`hamuna` 在哪是这个 shell 的事，不是本文件的事。
 * @param {string|null} model `provider/model` 或 null
 * @param {string} hints   「判线索用的说法」那一栏
 */
export function opsModelFromArgs(model, hints) {
  if (!model) return null;
  const i = model.indexOf('/');
  if (i <= 0 || i === model.length - 1) return null;
  return { providerId: model.slice(0, i), model: model.slice(i + 1), hints: String(hints ?? '') };
}

/**
 * 判一整批（模型路）。失败返回 null，调用方落回正则路。
 * @param {string[]} contents 评论正文，顺序即返回数组的顺序
 * @param {{providerId:string, model:string, hints:string}} cfg
 * @returns {Array<string|null>|null}
 */
export function classifyWithModel(contents, cfg) {
  if (!contents.length) return [];
  const script = join(dirname(new URL(import.meta.url).pathname), 'classify-model.mjs');
  if (!existsSync(script)) return null;
  const payload = JSON.stringify({
    providerId: cfg.providerId,
    model: cfg.model,
    prompt: buildPrompt(cfg.hints),
    contents,
  });
  const res = spawnSync(nodeBinary(), [script], {
    input: payload,
    encoding: 'utf8',
    timeout: 120_000,
    maxBuffer: 8 * 1024 * 1024,
  });
  if (res.status !== 0 || !res.stdout) return null;
  try {
    const out = JSON.parse(res.stdout);
    if (!Array.isArray(out?.results) || out.results.length !== contents.length) return null;
    return out.results.map((r) => (VALID_INTENTS.has(r) ? r : null));
  } catch {
    return null;
  }
}

/**
 * 给一批评论判意图。`cfg` 为 null 时走正则路。
 * @param {string[]} contents
 * @param {{providerId:string, model:string, hints:string}|null} cfg
 * @returns {Array<string|null>}
 */
export function classifyIntents(contents, cfg) {
  if (cfg) {
    const model = classifyWithModel(contents, cfg);
    if (model) return model;
    // 模型路失败（没 key / 超时 / 输出不合法）→ 落回正则，并在 stderr 说一声。
    console.error('[classify] model path failed, falling back to keyword rules');
  }
  return contents.map((c) => classifyIntent(c));
}
