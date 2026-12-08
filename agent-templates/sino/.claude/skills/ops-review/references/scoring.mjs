#!/usr/bin/env node
// 复盘的确定性算分层。
//
// 为什么是脚本而不是文档里几行公式：
// 「互动率」「爆款组」「提升倍数」这类数，Agent 心算出来的每次都不一样，
// 而 `--sampledCount` / `--confidence` 要求结论带分母 —— 分母不能靠嘴说。
// 脚本跑一次，同一份台账永远给出同一个答案。
//
// 用法：
//   hamuna ops list --json | node .claude/skills/ops-review/references/scoring.mjs
//   node .claude/skills/ops-review/references/scoring.mjs state.json
//
// 输入是 `hamuna ops list --json` 的输出（`{success, data:{state}}`），
// 也吃 `{state}` 和裸 state。输出是分析结果 JSON，stdout 只有 JSON。
//
// 搬来的口径在 references/scoring-and-benchmarks.md，两边必须一致。

import { readFile } from 'node:fs/promises';

const TOP_PCT = 20; // 爆款组 = 组内前 20%（Easel aggregate.py 的 top_pct）
const MIN_N_GROUP = 5; // 平台组少于这个数 → 结论带警告（Easel sample_warning 的 min_n）
const MIN_N_DIM = 3; // 少于这个数 → 维度不出结论
const AGE_SPREAD_LIMIT_HOURS = 48; // 采样档位极差超过这个值 → 组内量级不可比

// ── 生命周期分型 ──────────────────────────────────────────────────────
//
// Easel `track.py::_classify` 按**日增量**分型（它有逐日采样）。sino 每个素材只有
// 若干累计快照（+24h / +72h / +7d），增量只能从**相邻两档累计值之差**重建。
// 照抄 Easel 的阈值而不建增量口径 = 用累计值套增量公式，结论必然错。
const LIFECYCLE_BUCKET_FIRST_HOURS = 30; // 24h 档 ±6h：采集迟到不该把同一档劈成两档
const LIFECYCLE_BUCKET_SUPPLEMENT_HOURS = 96; // 72h 档 +24h，同上留宽
const LIFECYCLE_BURST_TAIL_RATIO = 0.2; // 末段日增量 < 峰值 20% → 速爆
const LIFECYCLE_LONG_TAIL_RATIO = 0.5; // 末段日增量 ≥ 峰值 50% → 长尾
const LIFECYCLE_MIN_SAMPLES = 2; // 少于两档算不出增量

function die(msg, code = 1) {
  console.error(msg);
  process.exit(code);
}

/** 台账 JSON 的三种外壳：整包 result / {state} / 裸 state。 */
function extractState(input) {
  const candidates = [input, input?.data, input?.data?.state, input?.state];
  for (const c of candidates) {
    if (c && typeof c === 'object' && Array.isArray(c.reviews)) return c;
  }
  return null;
}

function num(v) {
  const n = typeof v === 'number' ? v : Number(v);
  return Number.isFinite(n) ? n : 0;
}

function timeOf(v) {
  if (typeof v !== 'string' || v === '') return null;
  const t = Date.parse(v);
  return Number.isFinite(t) ? t : null;
}

function round2(n) {
  return n === null || n === undefined ? null : Math.round(n * 100) / 100;
}

function median(values) {
  if (values.length === 0) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 1 ? sorted[mid] : (sorted[mid - 1] + sorted[mid]) / 2;
}

/**
 * 去重：同一条素材的多次采样（+24h / +72h / +7d）是**三个时间点，不是三个样本**。
 *
 * `ops add review` 只按 id 找，不按 assetId 去重，所以台账里同素材一定有多条。
 * 不去重的话，爆款率虚高、`sampledCount` 说谎、24h 的量和 7d 的量混进同一个均值。
 * 保留 `createdAt` 最晚的那条 —— 那是定论档。
 */
function dedupeByAsset(reviews) {
  const byAsset = new Map();
  for (const review of reviews) {
    const key = typeof review.assetId === 'string' ? review.assetId : '';
    const prev = byAsset.get(key);
    if (!prev || isNewer(review, prev)) byAsset.set(key, review);
  }
  const kept = [...byAsset.values()];
  return { kept, dropped: reviews.length - kept.length };
}

function isNewer(a, b) {
  const ta = timeOf(a.createdAt);
  const tb = timeOf(b.createdAt);
  if (ta !== tb) return (ta ?? -Infinity) > (tb ?? -Infinity);
  const pa = timeOf(a.publishedAt);
  const pb = timeOf(b.publishedAt);
  if (pa !== pb) return (pa ?? -Infinity) > (pb ?? -Infinity);
  return false; // 完全同刻：保留先遇到的那条，顺序由台账决定
}

/** 发布时段分桶（本地时间 0-6 / 6-12 / 12-18 / 18-24）。 */
function publishBucket(publishedAt) {
  const t = timeOf(publishedAt);
  if (t === null) return 'unknown';
  const h = new Date(t).getHours();
  if (h < 6) return '00-06';
  if (h < 12) return '06-12';
  if (h < 18) return '12-18';
  return '18-24';
}

/** 互动分：播放占 0.1，赞 1，评 2，转 3，藏 2。 */
function engagementScore(m) {
  return (
    num(m.views) * 0.1 +
    num(m.likes) * 1 +
    num(m.comments) * 2 +
    num(m.shares) * 3 +
    num(m.saves) * 2
  );
}

/**
 * 互动率（含藏）：分母是播放量。
 * 分母为 0 返回 `null` 而不是 0 —— 0 会被读成「互动率为零」，而事实是「没有播放，
 * 比值算不出来」。这条来自 Easel 的 safe_div。
 */
function engagementRatePct(m) {
  const views = num(m.views);
  if (views <= 0) return null;
  const interactions = num(m.likes) + num(m.comments) + num(m.shares) + num(m.saves);
  return (interactions / views) * 100;
}

/**
 * 点击率（%）= 播放 ÷ 曝光 × 100。
 *
 * 分母是曝光，不是播放 —— 这是它和互动率的根本区别：互动率问「看过的人里有多少动手」，
 * 点击率问「推出去的人里有多少点进来」。曝光拿不到（`null`）或为 0 时给 `null`，
 * 不给 0：0 会被读成「一个都没点」，而事实是「没有曝光数，比值算不出来」。
 */
function ctrPct(m) {
  if (typeof m.impressions !== 'number' || !Number.isFinite(m.impressions)) return null;
  if (m.impressions <= 0) return null;
  return (num(m.views) / m.impressions) * 100;
}

/**
 * 互动率（不含藏）：赞+评+转 ÷ 播放。
 * 抖音 / 微博的外部基准用的是这个口径（藏不算进分子），跟上面那个不是一回事，
 * 对不上基准就拿这个比。两个都算出来，省得 Agent 自己去减。
 */
function interactionRatePct(m) {
  const views = num(m.views);
  if (views <= 0) return null;
  return ((num(m.likes) + num(m.comments) + num(m.shares)) / views) * 100;
}

/**
 * 最近三个「发过东西」的 run：run ← topic.runId ← asset.topicId ← asset.status。
 * `limit` 可调：生命周期分型要看**最老**的几个 run（长尾只能从老作品看出来），
 * 而分组对比看最近三个。同一套「哪些 run 发过东西」的判定，两种取法不各写一遍。
 */
function qualifyingRuns(state, limit = 3) {
  const topicById = new Map(state.topics.map((t) => [t.id, t]));
  const assetsByRun = new Map();
  for (const asset of state.assets) {
    if (asset.status !== 'published' && asset.status !== 'unverified') continue;
    const topic = topicById.get(asset.topicId);
    const runId = topic?.runId;
    if (!runId) continue;
    if (!assetsByRun.has(runId)) assetsByRun.set(runId, []);
    assetsByRun.get(runId).push(asset);
  }
  return [...assetsByRun.keys()]
    .map((runId) => {
      const run = state.runs.find((r) => r.id === runId) ?? { id: runId };
      return { run, assets: assetsByRun.get(runId) };
    })
    .sort((a, b) => {
      const ta = timeOf(a.run.sampledAt) ?? timeOf(a.run.createdAt) ?? -Infinity;
      const tb = timeOf(b.run.sampledAt) ?? timeOf(b.run.createdAt) ?? -Infinity;
      if (ta !== tb) return tb - ta;
      return String(b.run.id).localeCompare(String(a.run.id));
    })
    .slice(0, limit);
}

function buildItems(scope, state, reviewByAsset) {
  const topicById = new Map(state.topics.map((t) => [t.id, t]));
  const items = [];
  for (const { run, assets } of scope) {
    for (const asset of assets) {
      const review = reviewByAsset.get(asset.id);
      if (!review) continue;
      const metrics = review.metrics ?? {};
      const topic = topicById.get(asset.topicId);
      const publishedAt = review.publishedAt || asset.publishedAt || '';
      const created = timeOf(review.createdAt);
      const published = timeOf(publishedAt);
      items.push({
        assetId: asset.id,
        reviewId: review.id,
        title: asset.title ?? '',
        platform: review.platform || asset.platform || 'unknown',
        runId: run.id,
        form: topic?.form ?? 'unknown',
        publishBucket: publishBucket(publishedAt),
        // 曝光要区分「没采」和 0，所以不吃 `num()`（它把 null 折成 0）。
        impressions:
          typeof metrics.impressions === 'number' && Number.isFinite(metrics.impressions)
            ? metrics.impressions
            : null,
        views: num(metrics.views),
        likes: num(metrics.likes),
        comments: num(metrics.comments),
        shares: num(metrics.shares),
        saves: num(metrics.saves),
        followers: num(metrics.followers),
        completionRate:
          typeof metrics.completionRate === 'number' && Number.isFinite(metrics.completionRate)
            ? metrics.completionRate
            : null,
        engagementScore: round2(engagementScore(metrics)),
        ctrPct: round2(ctrPct(metrics)),
        engagementRatePct: round2(engagementRatePct(metrics)),
        interactionRatePct: round2(interactionRatePct(metrics)),
        ageHours:
          created !== null && published !== null ? round2((created - published) / 3_600_000) : null,
      });
    }
  }
  return items;
}

/**
 * 档位是**派生的**，不进台账：0-30h 是 +24h 档，30-96h 是 +72h 档，更老是 +7d 档。
 * 边界故意留宽（±6h / +24h）：采集迟到不该把同一档劈成两档，否则一段连续的增长
 * 会被拆成「0 小时」的假区间。
 */
function bucketForAgeHours(ageHours) {
  if (ageHours < LIFECYCLE_BUCKET_FIRST_HOURS) return 'first';
  if (ageHours < LIFECYCLE_BUCKET_SUPPLEMENT_HOURS) return 'supplement';
  return 'final';
}

/**
 * 日增量回落到峰值一半的时刻（从发布起算，小时），相邻两段线性插值。
 *
 * 每一段的日增量是整段的平均值，位置取该段中点，不取端点 —— 取端点会把
 * 「后半段才衰减」算早了。只有 2 档（1 段增量）时峰值就在唯一的区间里，
 * 插不出之后的衰减点；少于 3 档一律给 null，编出来的半衰期比没有更坏。
 */
function computeHalfLife(increments, sampleCount, peakPerDay) {
  if (sampleCount < 3 || peakPerDay === null || peakPerDay <= 0) return null;
  const target = peakPerDay / 2;
  let peakIndex = -1;
  for (let i = 0; i < increments.length; i += 1) {
    if (increments[i].perDay >= peakPerDay) {
      peakIndex = i;
      break;
    }
  }
  if (peakIndex < 0) return null;
  for (let i = peakIndex + 1; i < increments.length; i += 1) {
    const prev = increments[i - 1];
    const cur = increments[i];
    if (cur.perDay > target) continue;
    const drop = prev.perDay - cur.perDay;
    const ratio = drop > 0 ? (prev.perDay - target) / drop : 0;
    const prevMid = (prev.fromHours + prev.toHours) / 2;
    const curMid = (cur.fromHours + cur.toHours) / 2;
    return round2(prevMid + ratio * (curMid - prevMid));
  }
  return null;
}

/**
 * 生命周期分型：同一素材的多档累计快照按 `ageHours` 排序，相邻两档累计值之差
 * 就是那一段的增量。
 *
 * 为什么要有这一层：`dedupeByAsset` 只留最新一档 —— 那是对的，三个时间点不能当
 * 三个样本灌进均值；代价是**时序被丢掉了**。只取一条的口径下，速爆和长尾长得
 * 一模一样，区别只能从相邻档位的增量看出来。这里吃全部 review，与 `groups`
 * 并列输出，互不影响。
 */
function buildLifecycle(reviews) {
  const byAsset = new Map();
  for (const review of reviews) {
    const assetId = typeof review.assetId === 'string' ? review.assetId : '';
    if (assetId === '') continue;
    const published = timeOf(review.publishedAt);
    const created = timeOf(review.createdAt);
    if (published === null || created === null) continue;
    const ageHours = round2((created - published) / 3_600_000);
    const metrics = review.metrics ?? {};
    if (!byAsset.has(assetId)) byAsset.set(assetId, new Map());
    // 同一档位采了两次（脚本重跑 / 人工补录）只留后遇到的那条：
    // 否则相邻两档之间会多出一段 0 时长的区间，日增量除零。
    byAsset.get(assetId).set(ageHours, {
      ageHours,
      bucket: bucketForAgeHours(ageHours),
      views: num(metrics.views),
      engagementScore: round2(engagementScore(metrics)),
    });
  }

  const out = [];
  for (const [assetId, byAge] of byAsset) {
    const samples = [...byAge.values()].sort((a, b) => a.ageHours - b.ageHours);
    const increments = [];
    for (let i = 1; i < samples.length; i += 1) {
      const from = samples[i - 1];
      const to = samples[i];
      const spanHours = to.ageHours - from.ageHours;
      const deltaViews = to.views - from.views;
      increments.push({
        fromHours: from.ageHours,
        toHours: to.ageHours,
        // 原始差值留给人看（掉播放 / 平台修正数据是真实信息）。
        deltaViews,
        // 但日增量夹到 0：负数会让「掉量」被算成 burst 的反例，分型整个失真。
        perDay: spanHours > 0 ? Math.max(0, round2(deltaViews / (spanHours / 24))) : 0,
      });
    }

    let type = 'insufficient';
    let peakIncrementPerDay = null;
    let halfLifeHours = null;
    if (samples.length >= LIFECYCLE_MIN_SAMPLES) {
      const perDays = increments.map((inc) => inc.perDay);
      peakIncrementPerDay = Math.max(...perDays);
      const lastPerDay = perDays[perDays.length - 1];
      const peakIndex = perDays.indexOf(peakIncrementPerDay);
      if (peakIncrementPerDay <= 0) {
        // 累计值一次没涨过：比值全无意义。不特判的话 0 >= 0 会把零增长判成长尾。
        type = 'steady';
      } else if (
        peakIndex === 0 &&
        lastPerDay < peakIncrementPerDay * LIFECYCLE_BURST_TAIL_RATIO
      ) {
        type = 'burst';
      } else if (lastPerDay >= peakIncrementPerDay * LIFECYCLE_LONG_TAIL_RATIO) {
        type = 'long-tail';
      } else {
        type = 'steady';
      }
      halfLifeHours = computeHalfLife(increments, samples.length, peakIncrementPerDay);
    }

    out.push({
      assetId,
      samples,
      increments,
      peakIncrementPerDay,
      halfLifeHours,
      type,
    });
  }
  out.sort((a, b) => a.assetId.localeCompare(b.assetId));
  return out;
}

/** 一个维度上的分组对比：每个取值占多少、爆款组里占多少、比全组平均高多少。 */
function analyzeDim(items, topIds, dimKey) {
  const groups = new Map();
  for (const item of items) {
    const key = item[dimKey] ?? 'unknown';
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(item);
  }
  const globalAvg = mean(items.map((i) => i.engagementScore));
  const values = [...groups.entries()]
    .map(([value, list]) => {
      const count = list.length;
      const topCount = list.filter((i) => topIds.has(i.assetId)).length;
      const avgScore = mean(list.map((i) => i.engagementScore));
      return {
        value,
        count,
        topCount,
        topRatePct: round2((topCount / count) * 100),
        avgScore: round2(avgScore),
        // 全组平均为 0 时提升倍数没有意义（除零），给 null 而不是 Infinity。
        liftVsGlobal: globalAvg > 0 ? round2(avgScore / globalAvg) : null,
      };
    })
    .sort((a, b) => b.avgScore - a.avgScore);
  return { values };
}

function mean(values) {
  if (values.length === 0) return 0;
  return values.reduce((s, v) => s + v, 0) / values.length;
}

function buildPlatformGroup(platform, items) {
  const sorted = [...items].sort(
    (a, b) => b.engagementScore - a.engagementScore || String(a.assetId).localeCompare(String(b.assetId)),
  );
  const n = sorted.length;
  const topN = Math.max(1, Math.round((n * TOP_PCT) / 100));
  const topItems = sorted.slice(0, topN);
  const topIds = new Set(topItems.map((i) => i.assetId));

  const insufficient = n < MIN_N_DIM;
  const groupWarning =
    n < MIN_N_GROUP
      ? `⚠ 样本不足（${n} < ${MIN_N_GROUP}），平台组均值不具统计意义`
      : null;

  const ages = sorted.map((i) => i.ageHours).filter((v) => typeof v === 'number');
  const ageSpread =
    ages.length > 1 ? Math.max(...ages) - Math.min(...ages) : 0;
  const ageSpreadWarning =
    ageSpread > AGE_SPREAD_LIMIT_HOURS
      ? `⚠ 采样档位混用（档位极差 ${round2(ageSpread)}h > ${AGE_SPREAD_LIMIT_HOURS}h），组内量级不可比`
      : null;

  const dims = {};
  for (const dimKey of ['form', 'publishBucket', 'runId']) {
    const analysis = analyzeDim(sorted, topIds, dimKey);
    dims[dimKey] = {
      insufficient,
      sampleWarning: insufficient
        ? `⚠ 样本不足（${n} < ${MIN_N_DIM}），这一维不出结论`
        : null,
      values: analysis.values.map((v) =>
        insufficient ? { ...v, liftVsGlobal: null } : v,
      ),
    };
  }

  const rates = sorted.map((i) => i.engagementRatePct).filter((v) => typeof v === 'number');
  // 点击率只有采过曝光的那几条才有值，分母是「采到曝光的条数」，不是 n。
  // 用 n 当分母会把没曝光的那几条当成 0%，把中位数拉低。
  const ctrs = sorted.map((i) => i.ctrPct).filter((v) => typeof v === 'number');
  // 曝光的绝对值也要给：光有点击率判不出「没给量」，那要先比曝光本身。
  const imps = sorted.map((i) => i.impressions).filter((v) => typeof v === 'number');
  const interactionRates = sorted
    .map((i) => i.interactionRatePct)
    .filter((v) => typeof v === 'number');

  return {
    platform,
    n,
    avgScore: round2(mean(sorted.map((i) => i.engagementScore))),
    medianScore: round2(median(sorted.map((i) => i.engagementScore))),
    avgEngagementRatePct: rates.length ? round2(mean(rates)) : null,
    medianEngagementRatePct: rates.length ? round2(median(rates)) : null,
    avgInteractionRatePct: interactionRates.length ? round2(mean(interactionRates)) : null,
    medianInteractionRatePct: interactionRates.length ? round2(median(interactionRates)) : null,
    // 曝光采到几条才算几条。`ctrSamples` 就是这几条的分母，别跟 `n` 混。
    ctrSamples: ctrs.length,
    avgCtrPct: ctrs.length ? round2(mean(ctrs)) : null,
    medianCtrPct: ctrs.length ? round2(median(ctrs)) : null,
    impressionSamples: imps.length,
    medianImpressions: imps.length ? median(imps) : null,
    sampleWarning: groupWarning,
    ageSpreadWarning,
    topGroup: {
      n: topN,
      sharePct: round2((topN / n) * 100),
      assetIds: topItems.map((i) => i.assetId),
      avgScore: round2(mean(topItems.map((i) => i.engagementScore))),
    },
    dims,
    items: sorted.map((i) => ({ ...i, inTop: topIds.has(i.assetId) })),
  };
}

async function readInput() {
  const fileArg = process.argv[2];
  if (fileArg) return readFile(fileArg, 'utf8');
  if (process.stdin.isTTY) {
    die(
      '没有输入。用法：hamuna ops list --json | node .claude/skills/ops-review/references/scoring.mjs',
    );
  }
  const chunks = [];
  for await (const chunk of process.stdin) chunks.push(chunk);
  return Buffer.concat(chunks).toString('utf8');
}

async function main() {
  const raw = await readInput();
  const text = raw.trim();
  if (text === '') die('输入是空的。台账读不到就别算 —— 空着比编数字强。');

  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    die('输入不是 JSON。`hamuna ops list --json` 的输出才是。');
  }

  const state = extractState(parsed);
  if (!state) die('输入里没有台账。期望形状：{success, data:{state:{reviews:[], assets:[], topics:[], runs:[]}}}');

  const reviews = Array.isArray(state.reviews) ? state.reviews : [];
  const { kept, dropped } = dedupeByAsset(reviews);
  const reviewByAsset = new Map(kept.map((r) => [r.assetId, r]));

  const scope = qualifyingRuns(state);
  const items = buildItems(scope, state, reviewByAsset);

  const byPlatform = new Map();
  for (const item of items) {
    if (!byPlatform.has(item.platform)) byPlatform.set(item.platform, []);
    byPlatform.get(item.platform).push(item);
  }

  const groups = [...byPlatform.entries()]
    .sort((a, b) => b[1].length - a[1].length || a[0].localeCompare(b[0]))
    .map(([platform, list]) => buildPlatformGroup(platform, list));

  // 生命周期吃**全部** review，不受「最近三个 run」限制 —— 长尾只能从老作品看出来，
  // 把老的一刀切掉，剩下的全是发了不到一周的新作，结论必然系统性偏向速爆。
  //
  // 不进 `warnings`：单档素材是常态（刚发出去就采了一次），一条「算不出生命周期」
  // 挂在那里只会训练人忽略警告。要看哪条缺采样，直接读 `lifecycle[].type`。
  const lifecycle = buildLifecycle(reviews);

  const warnings = [];
  for (const group of groups) {
    if (group.sampleWarning) warnings.push(`${group.platform}: ${group.sampleWarning}`);
    if (group.ageSpreadWarning) warnings.push(`${group.platform}: ${group.ageSpreadWarning}`);
  }
  if (dropped > 0) {
    warnings.push(`同素材的多次采样已去重（${dropped} 条旧采样不计入样本量）`);
  }
  if (scope.length === 0) {
    warnings.push('最近没有发过东西的 run —— 无内容可复盘');
  }

  const out = {
    ok: true,
    generatedAt: new Date().toISOString(),
    scope: {
      runs: scope.map((s) => s.run.id),
      assets: scope.reduce((sum, s) => sum + s.assets.length, 0),
      reviewsTotal: reviews.length,
      reviewsKept: kept.length,
      reviewsDropped: dropped,
      itemsScored: items.length,
    },
    groups,
    lifecycle,
    warnings,
  };

  console.log(JSON.stringify(out, null, 2));
}

main().catch((err) => {
  die(err instanceof Error ? err.message : String(err));
});
