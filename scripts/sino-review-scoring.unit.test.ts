import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

// ops-review 的确定性算分层的回归护栏。
//
// 这层存在的理由：`--sampledCount` 和 `--confidence` 要求结论带分母，
// 而分母、口径、去重全是算法。算法一旦漂移，Agent 手里的结论跟着漂，
// 而且漂得静悄悄 —— 面板上只看到一个说不清来源的百分比。
//
// 跑的是真的脚本（spawn node），不是抄一份逻辑过来测：抄的那份会跟脚本分叉，
// 分叉之后测试全绿而脚本算错。

process.env.TZ = 'Asia/Shanghai';

const SCRIPT = resolve(
  process.cwd(),
  'agent-templates/sino/.claude/skills/ops-review/references/scoring.mjs',
);

type Metrics = Partial<Record<'views' | 'likes' | 'comments' | 'shares' | 'saves', number>> & {
  impressions?: number | null;
  completionRate?: number | null;
};

interface ReviewInput {
  id: string;
  assetId: string;
  platform: string;
  publishedAt: string;
  createdAt: string;
  metrics?: Metrics;
}

function review(r: ReviewInput): Record<string, unknown> {
  return {
    id: r.id,
    assetId: r.assetId,
    platform: r.platform,
    publishedAt: r.publishedAt,
    createdAt: r.createdAt,
    metrics: {
      views: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      saves: 0,
      followers: 0,
      impressions: null,
      completionRate: null,
      ...(r.metrics ?? {}),
    },
  };
}

function topic(id: string, runId: string, form: string): Record<string, unknown> {
  return { id, runId, title: id, platform: 'douyin', form, status: 'produced' };
}

function asset(
  id: string,
  topicId: string,
  platform: string,
  status: string,
  publishedAt?: string,
): Record<string, unknown> {
  return { id, topicId, title: `标题 ${id}`, platform, status, publishedAt };
}

interface StateInput {
  runs?: Array<{ id: string; sampledAt: string }>;
  topics?: Array<Record<string, unknown>>;
  assets?: Array<Record<string, unknown>>;
  reviews?: Array<Record<string, unknown>>;
}

function stateOf(input: StateInput): string {
  const state = {
    runs: input.runs ?? [],
    topics: input.topics ?? [],
    assets: input.assets ?? [],
    reviews: input.reviews ?? [],
  };
  return JSON.stringify({ success: true, data: { state } });
}

/* ── 夹具 ────────────────────────────────────────────────────────────
 *
 * 五轮，r1 没发出去东西（draft），r2 发出去过但排在第四近（被「最近三轮」切掉）。
 * 留下的 r5 / r4 / r3 里共 6 条素材：5 条抖音 + 1 条小红书。
 */

const RUNS = [
  { id: 'r1', sampledAt: '2026-12-01T09:00:00+08:00' },
  { id: 'r2', sampledAt: '2026-12-02T09:00:00+08:00' },
  { id: 'r3', sampledAt: '2026-12-03T09:00:00+08:00' },
  { id: 'r4', sampledAt: '2026-12-04T09:00:00+08:00' },
  { id: 'r5', sampledAt: '2026-12-05T09:00:00+08:00' },
];

const TOPICS = [
  topic('t1', 'r1', 'image_text'),
  topic('t2', 'r2', 'image_text'),
  topic('t3', 'r3', 'video_aigc'),
  topic('t4', 'r4', 'image_text'),
  topic('t5', 'r5', 'video_aigc'),
];

const ASSETS = [
  asset('a1', 't1', 'douyin', 'draft', '2026-12-01T10:00:00+08:00'),
  asset('a2', 't2', 'douyin', 'published', '2026-12-02T10:00:00+08:00'),
  asset('a3', 't3', 'douyin', 'published', '2026-12-03T10:00:00+08:00'),
  asset('a7', 't3', 'douyin', 'published', '2026-12-03T10:00:00+08:00'),
  asset('a4', 't4', 'douyin', 'published', '2026-12-04T10:00:00+08:00'),
  asset('a6', 't4', 'douyin', 'published', '2026-12-04T10:00:00+08:00'),
  asset('a8', 't4', 'xiaohongshu', 'published', '2026-12-04T10:00:00+08:00'),
  asset('a5', 't5', 'douyin', 'published', '2026-12-05T10:00:00+08:00'),
];

const REVIEWS = [
  // a3 复盘过三次（24h / 72h / 7d）—— 三条记录，一条样本。
  review({
    id: 'rv3-24h',
    assetId: 'a3',
    platform: 'douyin',
    publishedAt: '2026-12-03T10:00:00+08:00',
    createdAt: '2026-12-04T10:00:00+08:00',
    metrics: { views: 100, likes: 1 },
  }),
  review({
    id: 'rv3-72h',
    assetId: 'a3',
    platform: 'douyin',
    publishedAt: '2026-12-03T10:00:00+08:00',
    createdAt: '2026-12-06T10:00:00+08:00',
    metrics: { views: 200, likes: 2 },
  }),
  review({
    id: 'rv3-7d',
    assetId: 'a3',
    platform: 'douyin',
    publishedAt: '2026-12-03T10:00:00+08:00',
    createdAt: '2026-12-10T10:00:00+08:00',
    metrics: { views: 2000, likes: 20, comments: 2, shares: 1, saves: 3 },
  }),
  review({
    id: 'rv7',
    assetId: 'a7',
    platform: 'douyin',
    publishedAt: '2026-12-03T10:00:00+08:00',
    createdAt: '2026-12-06T10:00:00+08:00',
    metrics: { views: 400, likes: 4 },
  }),
  review({
    id: 'rv4',
    assetId: 'a4',
    platform: 'douyin',
    publishedAt: '2026-12-04T10:00:00+08:00',
    createdAt: '2026-12-06T10:00:00+08:00',
    metrics: { views: 3000, likes: 30, comments: 3, shares: 1, saves: 5 },
  }),
  review({
    id: 'rv6',
    assetId: 'a6',
    platform: 'douyin',
    publishedAt: '2026-12-04T10:00:00+08:00',
    createdAt: '2026-12-06T10:00:00+08:00',
    metrics: { views: 0 },
  }),
  review({
    id: 'rv5',
    assetId: 'a5',
    platform: 'douyin',
    publishedAt: '2026-12-05T10:00:00+08:00',
    createdAt: '2026-12-06T10:00:00+08:00',
    metrics: { views: 1000, likes: 10, comments: 1, saves: 2 },
  }),
  review({
    id: 'rv8',
    assetId: 'a8',
    platform: 'xiaohongshu',
    publishedAt: '2026-12-04T10:00:00+08:00',
    createdAt: '2026-12-06T10:00:00+08:00',
    metrics: { views: 2000, likes: 20, comments: 2, shares: 1, saves: 30 },
  }),
];

const BASE = { runs: RUNS, topics: TOPICS, assets: ASSETS, reviews: REVIEWS };

type Scored = {
  ok: boolean;
  scope: {
    runs: string[];
    assets: number;
    reviewsTotal: number;
    reviewsKept: number;
    reviewsDropped: number;
    itemsScored: number;
  };
  lifecycle: Array<{
    assetId: string;
    samples: Array<{ ageHours: number; bucket: string; views: number; engagementScore: number }>;
    increments: Array<{ fromHours: number; toHours: number; deltaViews: number; perDay: number }>;
    peakIncrementPerDay: number | null;
    halfLifeHours: number | null;
    type: 'burst' | 'steady' | 'long-tail' | 'insufficient';
  }>;
  groups: Array<{
    platform: string;
    n: number;
    avgScore: number;
    medianScore: number;
    avgEngagementRatePct: number | null;
    ctrSamples: number;
    avgCtrPct: number | null;
    medianCtrPct: number | null;
    impressionSamples: number;
    medianImpressions: number | null;
    sampleWarning: string | null;
    ageSpreadWarning: string | null;
    topGroup: { n: number; sharePct: number; assetIds: string[]; avgScore: number };
    dims: Record<
      string,
      {
        insufficient: boolean;
        sampleWarning: string | null;
        values: Array<{
          value: string;
          count: number;
          topCount: number;
          topRatePct: number;
          avgScore: number;
          liftVsGlobal: number | null;
        }>;
      }
    >;
    items: Array<{
      assetId: string;
      views: number;
      engagementScore: number;
      ctrPct: number | null;
      engagementRatePct: number | null;
      interactionRatePct: number | null;
      ageHours: number | null;
      inTop: boolean;
    }>;
  }>;
  warnings: string[];
};

function scored(input: StateInput = BASE): Scored {
  return JSON.parse(execFileSync(process.execPath, [SCRIPT], {
    input: stateOf(input),
    encoding: 'utf8',
    env: { ...process.env, TZ: 'Asia/Shanghai' },
  })) as Scored;
}

describe('复盘算分层', () => {
  it('同一条素材的多次采样只算一条 —— 三个时间点不是三个样本', () => {
    const out = scored();
    expect(out.scope.reviewsTotal).toBe(REVIEWS.length);
    expect(out.scope.reviewsDropped).toBe(2);
    expect(out.scope.reviewsKept).toBe(REVIEWS.length - 2);
    // 留的是 createdAt 最晚的那条（7d 档）。
    const a3 = out.groups
      .find((g) => g.platform === 'douyin')
      ?.items.find((i) => i.assetId === 'a3');
    expect(a3?.views).toBe(2000);
  });

  it('只复盘最近三个发过东西的 run', () => {
    const out = scored();
    expect(out.scope.runs).toEqual(['r5', 'r4', 'r3']);
    // r2 发出去过但排第四近，不在范围内。
    expect(out.groups.flatMap((g) => g.items.map((i) => i.assetId))).not.toContain('a2');
  });

  it('按平台分组 —— 播放量在抖音是播放量，在小红书是观看数，不能合在一起', () => {
    const out = scored();
    expect(out.groups.map((g) => g.platform)).toEqual(['douyin', 'xiaohongshu']);
    expect(out.groups.find((g) => g.platform === 'douyin')?.n).toBe(5);
    expect(out.groups.find((g) => g.platform === 'xiaohongshu')?.n).toBe(1);
  });

  it('互动分 = 播放×0.1 + 赞×1 + 评×2 + 转×3 + 藏×2', () => {
    const out = scored();
    const a4 = out.groups
      .find((g) => g.platform === 'douyin')
      ?.items.find((i) => i.assetId === 'a4');
    // 3000×0.1 + 30 + 3×2 + 1×3 + 5×2 = 349
    expect(a4?.engagementScore).toBe(349);
  });

  it('播放量为零时互动率是 null，不是零 —— 零会被读成「互动率为零」', () => {
    const out = scored();
    const a6 = out.groups
      .find((g) => g.platform === 'douyin')
      ?.items.find((i) => i.assetId === 'a6');
    expect(a6?.views).toBe(0);
    expect(a6?.engagementRatePct).toBeNull();
  });

  it('两个互动率口径都在 —— 抖音基准不含收藏，小红书基准含', () => {
    const out = scored();
    const a8 = out.groups
      .find((g) => g.platform === 'xiaohongshu')
      ?.items.find((i) => i.assetId === 'a8');
    // (20+2+1+30)/2000 = 2.65% ； (20+2+1)/2000 = 1.15%
    expect(a8?.engagementRatePct).toBe(2.65);
    expect(a8?.interactionRatePct).toBe(1.15);
  });

  it('爆款组是组内前 20%', () => {
    const out = scored();
    const douyin = out.groups.find((g) => g.platform === 'douyin');
    // 5 条 → round(5 × 0.2) = 1
    expect(douyin?.topGroup.n).toBe(1);
    expect(douyin?.topGroup.assetIds).toEqual(['a4']);
    expect(douyin?.items.find((i) => i.assetId === 'a4')?.inTop).toBe(true);
  });

  it('样本够的时候 20% 能圈出两条', () => {
    const assets: Array<Record<string, unknown>> = [];
    const reviews: Array<Record<string, unknown>> = [];
    for (let i = 0; i < 8; i += 1) {
      assets.push(asset(`b${i}`, 't3', 'douyin', 'published', '2026-12-03T10:00:00+08:00'));
      reviews.push(
        review({
          id: `rb${i}`,
          assetId: `b${i}`,
          platform: 'douyin',
          publishedAt: '2026-12-03T10:00:00+08:00',
          createdAt: '2026-12-06T10:00:00+08:00',
          metrics: { views: 100 * (i + 1), likes: i },
        }),
      );
    }
    const out = scored({ runs: RUNS, topics: TOPICS, assets, reviews });
    const douyin = out.groups.find((g) => g.platform === 'douyin');
    // 8 条 → round(8 × 0.2) = 2
    expect(douyin?.topGroup.n).toBe(2);
    expect(douyin?.topGroup.assetIds).toEqual(['b7', 'b6']);
  });

  it('分组对比给出提升倍数', () => {
    const out = scored();
    const douyin = out.groups.find((g) => g.platform === 'douyin');
    const form = douyin?.dims.form;
    const imageText = form?.values.find((v) => v.value === 'image_text');
    const video = form?.values.find((v) => v.value === 'video_aigc');
    // 均值 (349+0)/2 = 174.5，全组均值 148.4 → 提升 1.18 倍
    expect(imageText?.count).toBe(2);
    expect(imageText?.topCount).toBe(1);
    expect(imageText?.topRatePct).toBe(50);
    expect(imageText?.liftVsGlobal).toBe(1.18);
    // 视频 (233+116+44)/3 = 131 → 0.88 倍
    expect(video?.liftVsGlobal).toBe(0.88);
  });

  it('样本少于 3 条的那一维不出结论', () => {
    const out = scored();
    const xhs = out.groups.find((g) => g.platform === 'xiaohongshu');
    expect(xhs?.n).toBe(1);
    expect(xhs?.dims.form.insufficient).toBe(true);
    expect(xhs?.dims.form.sampleWarning).toContain('3');
    expect(xhs?.dims.form.values[0].liftVsGlobal).toBeNull();
  });

  it('样本 3 到 4 条的组带警告，但维度仍然出结论', () => {
    const out = scored({ ...BASE, reviews: REVIEWS.filter((r) => r.id !== 'rv7') });
    const douyin = out.groups.find((g) => g.platform === 'douyin');
    expect(douyin?.n).toBe(4);
    expect(douyin?.sampleWarning).toContain('5');
    expect(douyin?.dims.form.insufficient).toBe(false);
    expect(douyin?.dims.form.values.length).toBeGreaterThan(0);
  });

  it('采样档位混用时给出告警', () => {
    // a3 是 7d 档（168h），a5 是 24h 档 —— 极差 144h，量级不可比。
    const out = scored();
    const douyin = out.groups.find((g) => g.platform === 'douyin');
    expect(douyin?.ageSpreadWarning).toContain('48');
    const a3 = douyin?.items.find((i) => i.assetId === 'a3');
    expect(a3?.ageHours).toBe(168);
  });

  it('发布时段按本地时间分桶', () => {
    const out = scored();
    const douyin = out.groups.find((g) => g.platform === 'douyin');
    expect(douyin?.dims.publishBucket.values.map((v) => v.value)).toEqual(['06-12']);
  });

  it('台账是空的时也给一份能读的结果，不炸', () => {
    const out = scored({ runs: [], topics: [], assets: [], reviews: [] });
    expect(out.ok).toBe(true);
    expect(out.groups).toEqual([]);
    expect(out.warnings.join()).toContain('没有发过东西的 run');
  });

  it('输入不是 JSON 就直接失败，不吐半截结果', () => {
    expect(() => execFileSync(process.execPath, [SCRIPT], { input: 'not json' })).toThrow();
  });
});

/* ── 生命周期分型 ────────────────────────────────────────────────────
 *
 * `groups` 走的是「同素材只留最新一档」的口径，时序在去重时被丢掉。只取一条的口径下，
 * 速爆和长尾长得一模一样 —— 区别只能从相邻档位的累计值之差看出来。所以 lifecycle
 * 吃全部 review，与 groups 并列输出，互不影响。
 *
 * 夹具按 +24h / +72h / +7d 三档构造，正好对上 `ops-review` 的复盘节奏。
 */

const PUB = '2026-11-20T10:00:00+08:00';

function lifecycleFixture(samples: Array<{ assetId: string; views: number[] }>) {
  const assets: Array<Record<string, unknown>> = [];
  const reviews: Array<Record<string, unknown>> = [];
  // 三档的 createdAt：+24h / +72h / +7d
  const createdAt = [
    '2026-11-21T10:00:00+08:00',
    '2026-11-23T10:00:00+08:00',
    '2026-11-27T10:00:00+08:00',
  ];
  for (const s of samples) {
    assets.push(asset(s.assetId, 't5', 'douyin', 'published', PUB));
    s.views.forEach((views, i) => {
      reviews.push(
        review({
          id: `rv-${s.assetId}-${i}`,
          assetId: s.assetId,
          platform: 'douyin',
          publishedAt: PUB,
          createdAt: createdAt[i],
          metrics: { views },
        }),
      );
    });
  }
  return scored({ runs: RUNS, topics: TOPICS, assets, reviews });
}

function lifecycleOf(out: Scored, assetId: string) {
  return out.lifecycle.find((l) => l.assetId === assetId);
}

describe('生命周期分型', () => {
  it('相邻两档累计值之差就是区间增量，日增量按区间长度折算', () => {
    const out = lifecycleFixture([{ assetId: 'c1', views: [1000, 1600, 2200] }]);
    const lc = lifecycleOf(out, 'c1');
    expect(lc?.samples.map((s) => s.ageHours)).toEqual([24, 72, 168]);
    // 24→72h：涨 600，跨 48h = 2 天 → 300/天
    // 72→168h：涨 600，跨 96h = 4 天 → 150/天
    expect(lc?.increments).toEqual([
      { fromHours: 24, toHours: 72, deltaViews: 600, perDay: 300 },
      { fromHours: 72, toHours: 168, deltaViews: 600, perDay: 150 },
    ]);
    expect(lc?.peakIncrementPerDay).toBe(300);
  });

  it('档位是派生的，边界留宽 —— 采集迟到几小时不会把同一档劈成两档', () => {
    const out = lifecycleFixture([{ assetId: 'c1', views: [1000, 1600, 2200] }]);
    expect(lifecycleOf(out, 'c1')?.samples.map((s) => s.bucket)).toEqual([
      'first',
      'supplement',
      'final',
    ]);
  });

  it('峰值在第一段、末段掉到 20% 以下是速爆', () => {
    const out = lifecycleFixture([{ assetId: 'c1', views: [1000, 1100, 1120] }]);
    // 第一段 100/2天 = 50/天；第二段 20/4天 = 5/天 → 5 < 50×0.2=10
    const lc = lifecycleOf(out, 'c1');
    expect(lc?.increments.map((i) => i.perDay)).toEqual([50, 5]);
    expect(lc?.type).toBe('burst');
  });

  it('末段日增量还在峰值一半以上是长尾', () => {
    const out = lifecycleFixture([{ assetId: 'c1', views: [1000, 1600, 2800] }]);
    // 第一段 300/天；第二段 1200/4 = 300/天 → 300 >= 150
    expect(lifecycleOf(out, 'c1')?.type).toBe('long-tail');
  });

  it('介于两者之间是 steady，不是被硬塞进 burst 或 long-tail', () => {
    // 第一段 300/天；第二段 400/4 = 100/天 → 100 在 [60, 150) 之间
    const out = lifecycleFixture([{ assetId: 'c1', views: [1000, 1600, 2000] }]);
    expect(lifecycleOf(out, 'c1')?.type).toBe('steady');
  });

  it('只有一档算不出增量 → insufficient，峰值和半衰期都是 null', () => {
    const out = lifecycleFixture([{ assetId: 'c1', views: [1000] }]);
    const lc = lifecycleOf(out, 'c1');
    expect(lc?.type).toBe('insufficient');
    expect(lc?.increments).toEqual([]);
    expect(lc?.peakIncrementPerDay).toBeNull();
    expect(lc?.halfLifeHours).toBeNull();
  });

  it('累计值持平不会被判成 burst —— 零增长的比值没有意义', () => {
    const out = lifecycleFixture([{ assetId: 'c1', views: [1000, 1000, 1000] }]);
    const lc = lifecycleOf(out, 'c1');
    // 0 < 0×0.2 恒为 false，不特判就会漏到 long-tail（0 >= 0 恒为 true）
    expect(lc?.type).toBe('steady');
    expect(lc?.peakIncrementPerDay).toBe(0);
    expect(lc?.halfLifeHours).toBeNull();
  });

  it('掉量时 deltaViews 保留负值（真实信息），perDay 夹到 0（不让它当反例）', () => {
    const out = lifecycleFixture([{ assetId: 'c1', views: [1000, 900, 1200] }]);
    const lc = lifecycleOf(out, 'c1');
    expect(lc?.increments[0].deltaViews).toBe(-100);
    expect(lc?.increments[0].perDay).toBe(0);
    // 第二段 300/4 = 75/天。峰值 75 在最后一段 → 满足 long-tail 的末段条件
    expect(lc?.type).toBe('long-tail');
  });

  it('三档以上才给半衰期 —— 两段之间插出来的半衰期是编的', () => {
    const two = lifecycleFixture([{ assetId: 'c1', views: [1000, 1600] }]);
    expect(lifecycleOf(two, 'c1')?.halfLifeHours).toBeNull();

    const four = scored({
      runs: RUNS,
      topics: TOPICS,
      assets: [asset('c1', 't5', 'douyin', 'published', PUB)],
      reviews: [
        '2026-11-21T10:00:00+08:00',
        '2026-11-23T10:00:00+08:00',
        '2026-11-27T10:00:00+08:00',
        '2026-12-04T10:00:00+08:00',
      ].map((createdAt, i) =>
        review({
          id: `rv4-${i}`,
          assetId: 'c1',
          platform: 'douyin',
          publishedAt: PUB,
          createdAt,
          metrics: { views: [1000, 2000, 2300, 2400][i] },
        }),
      ),
    });
    expect(typeof lifecycleOf(four, 'c1')?.halfLifeHours).toBe('number');
  });

  it('同一档位重复采样只留一条 —— 否则会多出零时长的区间', () => {
    const out = scored({
      runs: RUNS,
      topics: TOPICS,
      assets: [asset('c1', 't5', 'douyin', 'published', PUB)],
      reviews: [
        review({ id: 'x1', assetId: 'c1', platform: 'douyin', publishedAt: PUB, createdAt: '2026-11-21T10:00:00+08:00', metrics: { views: 1000 } }),
        review({ id: 'x2', assetId: 'c1', platform: 'douyin', publishedAt: PUB, createdAt: '2026-11-21T12:00:00+08:00', metrics: { views: 1100 } }),
      ],
    });
    const lc = lifecycleOf(out, 'c1');
    expect(lc?.samples).toHaveLength(2);
    expect(lc?.increments.every((i) => i.toHours > i.fromHours)).toBe(true);
  });

  it('不受「最近三个 run」限制 —— 老作品的长尾只能从旧 run 里看出来', () => {
    // r1 是最老的 run：前面压了 r5/r4/r3 三个发过东西的 run，`groups` 会把 r1 切掉，
    // lifecycle 必须还看得到它。
    const old = '2026-11-01T10:00:00+08:00';
    const out = scored({
      runs: RUNS,
      topics: TOPICS,
      assets: [
        ...ASSETS,
        asset('old1', 't1', 'douyin', 'published', old),
      ],
      reviews: [
        ...REVIEWS,
        ...['2026-11-02T10:00:00+08:00', '2026-11-04T10:00:00+08:00', '2026-11-08T10:00:00+08:00'].map(
          (createdAt, i) =>
            review({
              id: `old-${i}`,
              assetId: 'old1',
              platform: 'douyin',
              publishedAt: old,
              createdAt,
              metrics: { views: [100, 200, 500][i] },
            }),
        ),
      ],
    });
    expect(out.scope.runs).not.toContain('r1');
    expect(out.groups.flatMap((g) => g.items.map((i) => i.assetId))).not.toContain('old1');
    expect(lifecycleOf(out, 'old1')?.samples).toHaveLength(3);
  });
});

describe('生命周期是并列新增，不改动已有口径', () => {
  it('groups 与去重输出与加 lifecycle 之前逐字节一致', () => {
    // 这三项是 lifecycle 加进来之前就有的口径，任何一项漂移都说明改动越界了。
    const out = scored();
    expect(out.scope).toEqual({
      runs: ['r5', 'r4', 'r3'],
      assets: 6,
      reviewsTotal: REVIEWS.length,
      reviewsKept: REVIEWS.length - 2,
      reviewsDropped: 2,
      itemsScored: 6,
    });
    expect(out.groups.map((g) => [g.platform, g.n])).toEqual([
      ['douyin', 5],
      ['xiaohongshu', 1],
    ]);
    expect(out.groups.find((g) => g.platform === 'douyin')?.topGroup.assetIds).toEqual(['a4']);
  });
});

describe('点击率：分母是曝光，不是播放', () => {
  /** 一个 run、四条素材，只有三条带曝光。 */
  function ctrState(): StateInput {
    return {
      runs: [{ id: 'r1', sampledAt: '2026-12-05T09:00:00+08:00' }],
      topics: [topic('t1', 'r1', 'image_text')],
      assets: [
        asset('a1', 't1', 'douyin', 'published', '2026-12-04T10:00:00+08:00'),
        asset('a2', 't1', 'douyin', 'published', '2026-12-04T10:00:00+08:00'),
        asset('a3', 't1', 'douyin', 'published', '2026-12-04T10:00:00+08:00'),
        asset('a4', 't1', 'douyin', 'published', '2026-12-04T10:00:00+08:00'),
      ],
      reviews: [
        review({ id: 'rv1', assetId: 'a1', platform: 'douyin', publishedAt: '2026-12-04T10:00:00+08:00', createdAt: '2026-12-05T10:00:00+08:00', metrics: { impressions: 10000, views: 1000 } }),
        review({ id: 'rv2', assetId: 'a2', platform: 'douyin', publishedAt: '2026-12-04T10:00:00+08:00', createdAt: '2026-12-05T10:00:00+08:00', metrics: { impressions: 10000, views: 500 } }),
        review({ id: 'rv3', assetId: 'a3', platform: 'douyin', publishedAt: '2026-12-04T10:00:00+08:00', createdAt: '2026-12-05T10:00:00+08:00', metrics: { impressions: 10000, views: 1500 } }),
        review({ id: 'rv4', assetId: 'a4', platform: 'douyin', publishedAt: '2026-12-04T10:00:00+08:00', createdAt: '2026-12-05T10:00:00+08:00', metrics: { impressions: null, views: 300 } }),
      ],
    };
  }

  it('逐条算 views / impressions，没曝光的那条给 null', () => {
    const out = scored(ctrState());
    const items = out.groups.find((g) => g.platform === 'douyin')!.items;
    const ctrOf = (id: string) => items.find((i) => i.assetId === id)?.ctrPct;
    expect(ctrOf('a1')).toBe(10);
    expect(ctrOf('a2')).toBe(5);
    expect(ctrOf('a3')).toBe(15);
    expect(ctrOf('a4')).toBeNull();
  });

  it('组内中位数只用采到曝光的那几条做分母', () => {
    // 三条有值 → 中位 10%。若把 a4 折成 0 参与，中位数会变成 7.5。
    const group = scored(ctrState()).groups.find((g) => g.platform === 'douyin')!;
    expect(group.ctrSamples).toBe(3);
    expect(group.medianCtrPct).toBe(10);
    expect(group.avgCtrPct).toBe(10);
    expect(group.impressionSamples).toBe(3);
    expect(group.medianImpressions).toBe(10000);
  });

  it('曝光为 0 时给 null，不给 0 —— 0 会被读成「一个都没点」', () => {
    const state = ctrState();
    state.reviews = [
      review({ id: 'rv1', assetId: 'a1', platform: 'douyin', publishedAt: '2026-12-04T10:00:00+08:00', createdAt: '2026-12-05T10:00:00+08:00', metrics: { impressions: 0, views: 1000 } }),
    ];
    state.assets = [asset('a1', 't1', 'douyin', 'published', '2026-12-04T10:00:00+08:00')];
    const out = scored(state);
    expect(out.groups[0]?.items[0]?.ctrPct).toBeNull();
    expect(out.groups[0]?.medianCtrPct).toBeNull();
  });
});
