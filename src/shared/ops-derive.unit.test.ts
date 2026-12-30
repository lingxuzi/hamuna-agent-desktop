import { describe, it, expect } from 'vitest';
import type { OpsAsset, OpsDirection, OpsReview, OpsRule, OpsState, OpsTopic } from './ops';
import {
  assetSlot,
  deriveAssetView,
  deriveDirectionView,
  deriveOpsView,
  deriveReviewView,
  deriveRunView,
  deriveRunViewList,
  deriveScheduleView,
  deriveTopicView,
  latestUnfinishedRun,
  distTotal,
  parseWeeklyCadence,
} from './ops-derive';
import type { OpsRun } from './ops';

/** 2026-11-13 周五 10:00（本地）。所有时间用本地分量构造，测试不依赖机器时区。 */
const NOW = new Date(2026, 10, 13, 10, 0, 0);

function topic(patch: Partial<OpsTopic> & Pick<OpsTopic, 'id'>): OpsTopic {
  return {
    title: patch.id,
    note: '',
    angle: '',
    platform: 'xiaohongshu',
    tags: [],
    status: 'idea',
    source: 'manual',
    sourceRefs: [],
    hotness: null,
    createdAt: '2026-11-01T09:00:00',
    updatedAt: '2026-11-01T09:00:00',
    ...patch,
  };
}

function asset(patch: Partial<OpsAsset> & Pick<OpsAsset, 'id'>): OpsAsset {
  return {
    topicId: 't1',
    title: patch.id,
    body: '',
    product: '',
    cta: '',
    sourceRef: null,
    cover: null,
    images: [],
    shots: [],
    platform: 'douyin',
    scheduledAt: null,
    status: 'draft',
    publishedAt: null,
    platformWorkId: null,
    progress: 0,
    prediction: '',
    createdAt: '2026-11-01T09:00:00',
    updatedAt: '2026-11-01T09:00:00',
    ...patch,
  };
}

function review(patch: Partial<OpsReview> & Pick<OpsReview, 'id'>): OpsReview {
  return {
    assetId: 'a1',
    platform: 'douyin',
    publishedAt: '2026-11-10T10:00:00',
    metrics: {
      impressions: null,
      views: 0,
      likes: 0,
      comments: 0,
      shares: 0,
      saves: 0,
      followers: 0,
      completionRate: null,
    },
    note: '',
    predictionVerdict: null,
    createdAt: '2026-11-10T10:00:00',
    ...patch,
  };
}

function run(patch: Partial<OpsRun> & Pick<OpsRun, 'id'>): OpsRun {
  return {
    platform: '',
    goal: '',
    sampledAt: '2026-11-13T09:00:00',
    sources: [],
    conclusion: '',
    blockedOn: '',
    createdAt: '2026-11-13T09:00:00',
    updatedAt: '2026-11-13T09:00:00',
    ...patch,
  };
}

function rule(patch: Partial<OpsRule> & Pick<OpsRule, 'id'>): OpsRule {
  return {
    name: patch.id,
    rule: '',
    source: 'reflection',
    status: 'active',
    confidence: 0.6,
    basis: 'verified',
    evidence: '',
    createdAt: '2026-11-01T09:00:00',
    ...patch,
  };
}

function directionRow(
  patch: Partial<OpsDirection> & Pick<OpsDirection, 'id' | 'platform'>,
): OpsDirection {
  return {
    brief: '',
    positioning: '',
    audience: '',
    pillars: [],
    goal: '',
    cadence: '',
    contentTypes: [],
    status: 'draft',
    proposal: null,
    createdAt: '2026-11-01T09:00:00',
    updatedAt: '2026-11-01T09:00:00',
    finalizedAt: null,
    lastTouchedBy: null,
    dispatchedAt: null,
    ...patch,
  };
}

function state(patch: Partial<OpsState> = {}): OpsState {
  return {
    version: 1,
    directions: [],
    accounts: [],
    topics: [],
    assets: [],
    reviews: [],
    rules: [],
    clues: [],
    hits: [],
    benchmarks: [],
    materials: [],
    skus: [],
    runs: [],
    style: null,
    settings: null,
    ...patch,
  };
}

const TOPICS: OpsTopic[] = [
  topic({
    id: 't1',
    title: '出租屋灯光改造 · 第二期',
    platform: 'xiaohongshu',
    source: 'hotspot',
    hotness: 86000,
    updatedAt: '2026-11-12T09:00:00',
  }),
  topic({
    id: 't2',
    title: '早八人的早餐 · 第三期',
    platform: 'douyin',
    source: 'benchmark',
    hotness: 62000,
    updatedAt: '2026-11-13T08:00:00',
  }),
  topic({
    id: 't3',
    title: '小户型收纳 · 避坑',
    platform: 'xiaohongshu',
    source: 'manual',
    hotness: null,
    updatedAt: '2026-11-10T09:00:00',
  }),
  topic({
    id: 't4',
    title: '梅雨天家电除味 · 复刻',
    platform: 'weixin-channels',
    source: 'reflection',
    status: 'planned',
    hotness: 34000,
    updatedAt: '2026-11-11T09:00:00',
  }),
  topic({
    id: 't5',
    title: '已产出的选题',
    source: 'hotspot',
    status: 'produced',
    hotness: 50000,
    updatedAt: '2026-11-09T09:00:00',
  }),
  topic({ id: 't6', title: '放弃的选题', source: 'manual', status: 'dropped', hotness: 1000 }),
];

const ASSETS: OpsAsset[] = [
  asset({
    id: 'a1',
    title: '出租屋灯光改造',
    platform: 'xiaohongshu',
    status: 'draft',
    progress: 80,
    updatedAt: '2026-11-11T10:00:00',
  }),
  asset({
    id: 'a2',
    title: '早八人的早餐',
    status: 'draft',
    progress: 45,
    updatedAt: '2026-11-12T10:00:00',
  }),
  asset({
    id: 'a3',
    title: '梅雨天家电除味',
    platform: 'weixin-channels',
    status: 'ready',
    progress: 100,
    updatedAt: '2026-11-13T09:00:00',
  }),
  asset({
    id: 'a4',
    title: '通勤穿搭 5 分钟',
    platform: 'douyin',
    status: 'ready',
    progress: 100,
    scheduledAt: '2026-11-14T08:00:00',
    updatedAt: '2026-11-12T10:00:00',
  }),
  asset({
    id: 'a5',
    title: '早八人的早餐 · 投放版',
    status: 'published',
    publishedAt: '2026-11-10T10:00:00',
    updatedAt: '2026-11-10T10:00:00',
  }),
  asset({
    id: 'a6',
    title: '出租屋灯光改造 · 投放版',
    platform: 'xiaohongshu',
    status: 'published',
    publishedAt: '2026-11-05T10:00:00',
    updatedAt: '2026-11-05T10:00:00',
  }),
  asset({
    id: 'a7',
    title: '下周才发',
    platform: 'douyin',
    status: 'ready',
    scheduledAt: '2026-11-17T12:00:00',
    updatedAt: '2026-11-13T08:00:00',
  }),
  asset({
    id: 'a8',
    title: '提交了但回读不到',
    status: 'unverified',
    progress: 100,
    updatedAt: '2026-11-13T07:00:00',
  }),
];

const REVIEWS: OpsReview[] = [
  review({
    id: 'r1',
    assetId: 'a5',
    platform: 'douyin',
    publishedAt: '2026-11-10T10:00:00',
    metrics: {
      impressions: null,
      views: 12847,
      likes: 800,
      comments: 120,
      shares: 90,
      saves: 60,
      followers: 62,
      completionRate: 0.41,
    },
  }),
  review({
    id: 'r2',
    assetId: 'a6',
    platform: 'xiaohongshu',
    publishedAt: '2026-11-05T10:00:00',
    metrics: {
      impressions: null,
      views: 8412,
      likes: 500,
      comments: 60,
      shares: 30,
      saves: 20,
      followers: 38,
      completionRate: 0.36,
    },
  }),
  review({
    id: 'r3',
    assetId: 'missing-asset',
    platform: 'douyin',
    publishedAt: '2026-11-11T10:00:00',
    metrics: {
      impressions: null,
      views: 2000,
      likes: 10,
      comments: 0,
      shares: 0,
      saves: 0,
      followers: 5,
      completionRate: null,
    },
  }),
];

const FULL = state({ topics: TOPICS, assets: ASSETS, reviews: REVIEWS });

describe('选题域派生', () => {
  const view = deriveTopicView(FULL, NOW);

  it('待加工只数 idea，产出的与放弃的不算', () => {
    expect(view.metrics[0]).toEqual({
      key: 'ops.metric.topic.pending',
      value: 3,
      unit: 'count',
    });
    expect(view.metrics[1].value).toBe(1);
  });

  it('热点来源按池子里的选题算', () => {
    expect(view.metrics[2].value).toBe(1);
    expect(view.lead.fromHotspot).toBe(1);
  });

  it('池子按热度降序，没有热度的排最后', () => {
    expect(view.pool.map((r) => r.id)).toEqual(['t1', 't2', 't4', 't3']);
  });

  it('没有热度的选题，热度是 null 而不是 0', () => {
    const row = view.pool.find((r) => r.id === 't3');
    expect(row?.hotness).toBeNull();
    expect(String(row?.hotness)).not.toContain('undefined');
  });

  it('来源分布按固定顺序，只出现有数的来源', () => {
    expect(view.dist.map((d) => d.key)).toEqual([
      'hotspot',
      'benchmark',
      'reflection',
      'manual',
    ]);
    // 四个来源各 1 条 = 池子里的 4 条，各占四分之一。
    //
    // 这条断言原来写的是 100 —— 相对最大值编码下四个来源都是满条，界面上读起来
    // 像「四个来源都是大头」，实际每个只占四分之一。那是排名，不是分布。
    expect(view.dist.every((d) => d.value === 1 && d.pct === 25)).toBe(true);
  });

  it('主角卡是热度最高的那条', () => {
    expect(view.dark).toMatchObject({ kind: 'topic', topicId: 't1', hotness: 86000 });
    expect(view.lead.focusId).toBe('t1');
  });

  it('选题带 skuId 时派生 SKU 名称，找不到时留空', () => {
    const withSku = deriveTopicView(
      state({
        topics: [
          topic({ id: 't1', skuId: 'sku-1' }),
          topic({ id: 't2', skuId: 'sku-gone' }),
        ],
        skus: [
          {
            id: 'sku-1',
            name: '折叠桌-胡桃木',
            images: [],
            textFiles: [],
            texts: [],
            createdAt: '2026-11-01T09:00:00',
            updatedAt: '2026-11-01T09:00:00',
          },
        ],
      }),
      NOW,
    );
    expect(withSku.pool.find((r) => r.id === 't1')?.skuName).toBe('折叠桌-胡桃木');
    expect(withSku.pool.find((r) => r.id === 't2')?.skuName).toBeNull();
  });
});

describe('素材域派生', () => {
  const view = deriveAssetView(FULL, NOW);

  it('制作中只数草稿', () => {
    expect(view.metrics[0].value).toBe(2);
  });

  it('待排期 = 已定稿但没有排期时间', () => {
    expect(view.metrics[1].value).toBe(1);
  });

  it('本周完成按本周一为起点算，上周的不算', () => {
    // 5 = a3/a4/a5/a7 + a8（unverified 也算本周做完了内容，不算的只有草稿）。
    expect(view.metrics[2].value).toBe(5);
  });

  it('池子按「草稿 → 做完没排 → 已排」三段，段内按滞留时长倒序', () => {
    // 三段而不是两段：已排的素材谁都不等，不该跟「待排期」挤在同一段里按
    // 滞留时长排 —— 那会让排进周五的压在等着排的前面。a4/a7 都排了期，
    // 段内按滞留时长倒序（a4 停 1 天，a7 停 0 天）。
    expect(view.pool.map((r) => r.id)).toEqual(['a1', 'a2', 'a3', 'a4', 'a7']);
    expect(view.pool[0].idleDays).toBe(2);
  });

  it('主角卡是停滞最久的那条草稿', () => {
    expect(view.dark).toMatchObject({ kind: 'asset', assetId: 'a1', idleDays: 2 });
    expect(view.lead.blockedId).toBe('a1');
  });

  it('今天该收尾数的是今天还没动过的草稿', () => {
    expect(view.lead.dueToday).toBe(2);
  });

  it('状态分布按流程顺序，条长是占总数的份额', () => {
    // 8 条素材里草稿 2 条 = 25%。不是 100% —— 100% 是「它是最多的那项」，
    // 那不是份额，是排名：卡上写着 2，条却是满的，读者会当成「全在这儿」。
    expect(view.dist.map((d) => [d.key, d.value, d.pct])).toEqual([
      ['draft', 2, 25],
      ['pending', 1, 13],
      ['scheduled', 2, 25],
      ['unverified', 1, 13],
      ['published', 2, 25],
    ]);
  });

  it('unverified 不进「制作中」池子 —— 内容已经交出去了，卡点不在制作', () => {
    expect(view.pool.map((r) => r.id)).not.toContain('a8');
  });
});

describe('失败素材（failed）的派生口径', () => {
  // 单独一份 fixture：FULL 的断言是既有契约，不让新状态改动它。
  // 三种结局各一条：做砸了（failed）、正在做（draft）、已交付（ready）。
  const WITH_FAILED = state({
    assets: [
      asset({
        id: 'f1',
        title: '生成失败的素材',
        status: 'failed',
        progress: 60,
        updatedAt: '2026-11-13T09:00:00',
      }),
      asset({ id: 'd1', title: '还在做', status: 'draft', updatedAt: '2026-11-13T08:00:00' }),
      asset({
        id: 'r1',
        title: '做好了',
        status: 'ready',
        progress: 100,
        updatedAt: '2026-11-13T07:00:00',
      }),
    ],
  });
  const view = deriveAssetView(WITH_FAILED, NOW);

  it('归到 failed 档，不会被兜底成草稿', () => {
    expect(assetSlot(WITH_FAILED.assets[0])).toBe('failed');
  });

  it('不算「本周完成」—— 做砸了不是业绩', () => {
    // 只有 r1 算完成；d1 是草稿、f1 是失败，都不算。
    expect(view.metrics[2].value).toBe(1);
  });

  it('不进「制作中」池子 —— 等的是人决定，不是进度条', () => {
    expect(view.pool.map((row) => row.id)).toEqual(['d1', 'r1']);
  });

  it('状态分布里占自己一档，不混进草稿', () => {
    expect(view.dist.map((d) => [d.key, d.value])).toEqual([
      ['draft', 1],
      ['failed', 1],
      ['pending', 1],
    ]);
  });

  it('制作中计数只数草稿', () => {
    expect(view.metrics[0].value).toBe(1);
  });
});

describe('草稿已建素材（in_draft_box）的派生口径', () => {
  // 平台草稿箱里已经有了、等本人群发：内容算做完了，但还没见光。
  // 不能混进「制作中」，也不能算「到过 publish」。
  const WITH_DRAFT_BOX = state({
    assets: [
      asset({ id: 'd1', title: '还在做', status: 'draft', updatedAt: '2026-11-13T08:00:00' }),
      asset({
        id: 'b1',
        title: '草稿已建',
        status: 'in_draft_box',
        progress: 100,
        updatedAt: '2026-11-13T09:00:00',
      }),
      asset({
        id: 'r1',
        title: '做好了',
        status: 'ready',
        progress: 100,
        updatedAt: '2026-11-13T07:00:00',
      }),
    ],
  });

  it('归到 in_draft_box 一档，不混进草稿或待排期', () => {
    expect(assetSlot(WITH_DRAFT_BOX.assets[1])).toBe('in_draft_box');
    const view = deriveAssetView(WITH_DRAFT_BOX, NOW);
    expect(view.dist.map((d) => [d.key, d.value])).toEqual([
      ['draft', 1],
      ['pending', 1],
      ['in_draft_box', 1],
    ]);
  });

  it('不算「制作中」，也不进「制作中」池子 —— 等的是本人群发', () => {
    const view = deriveAssetView(WITH_DRAFT_BOX, NOW);
    expect(view.metrics[0].value).toBe(1);
    expect(view.pool.map((row) => row.id)).toEqual(['d1', 'r1']);
  });

  it('算「本周完成」—— 内容已经交到平台上了', () => {
    const view = deriveAssetView(WITH_DRAFT_BOX, NOW);
    expect(view.metrics[2].value).toBe(2);
  });

  it('不算到过 publish —— 草稿箱不是见光', () => {
    const R1 = run({ id: 'r1' });
    const s = state({
      runs: [R1],
      topics: [topic({ id: 't1', runId: 'r1' })],
      assets: [asset({ id: 'a1', topicId: 't1', status: 'in_draft_box' })],
    });
    expect(deriveRunView(s, R1, NOW).reached).toBe('asset');
  });
});

describe('排期域派生', () => {
  const view = deriveScheduleView(FULL, NOW);

  it('一周从周一开始', () => {
    expect(view.pool[0].date).toBe('2026-11-09');
    expect(view.pool[6].date).toBe('2026-11-15');
    expect(view.pool).toHaveLength(7);
  });

  it('只算本周内的排期，下周的不算', () => {
    expect(view.lead.thisWeek).toBe(1);
    expect(view.metrics[0].value).toBe(1);
  });

  it('空缺日是本周没有排期的天数', () => {
    expect(view.lead.emptyDays).toBe(6);
    expect(view.metrics[2].value).toBe(6);
  });

  it('主角卡是下一条未到时间的排期', () => {
    expect(view.dark).toMatchObject({ kind: 'schedule', assetId: 'a4' });
    expect(view.lead.nextId).toBe('a4');
  });

  it('本周的排期落在对应的日期行里', () => {
    const saturday = view.pool.find((d) => d.date === '2026-11-14');
    expect(saturday?.assets.map((a) => a.id)).toEqual(['a4']);
    expect(view.pool.find((d) => d.date === '2026-11-09')?.empty).toBe(true);
  });

  it('暗卡补档日跳过已过去的空日，指向今天及以后第一个空日', () => {
    // 本周一（11-09）就空着，但今天已是周五（11-13）：暗卡按钮不能写
    // 「补 11/09 的空档」——那天已经过去了。
    expect(view.dark).toMatchObject({
      kind: 'schedule',
      gapDate: '2026-11-13',
    });
  });

  it('空日全在过去时不出补档 CTA', () => {
    // 周日 11-15 当天只有这一天有排期，之前的空日都已经过去。
    const sunday = new Date(2026, 10, 15, 10, 0, 0);
    const s = state({
      assets: [
        asset({
          id: 'a1',
          status: 'ready',
          scheduledAt: '2026-11-15T08:00:00',
        }),
      ],
    });
    expect(deriveScheduleView(s, sunday).dark).toMatchObject({
      kind: 'schedule',
      gapDate: null,
    });
  });

  it('空台账不催补档', () => {
    const now = new Date(2026, 10, 13, 10, 0, 0);
    expect(deriveScheduleView(state(), now).dark).toMatchObject({
      kind: 'schedule',
      gapDate: null,
    });
  });
});

describe('账号方向节奏里的每周上限', () => {
  it('只认明确条数写法；读不出返回 null，不猜', () => {
    expect(parseWeeklyCadence('每周 3 条，周二 / 四 / 六')).toBe(3);
    expect(parseWeeklyCadence('每周 4 篇')).toBe(4);
    expect(parseWeeklyCadence('一周两条')).toBe(2);
    expect(parseWeeklyCadence('2 条/周')).toBe(2);
    expect(parseWeeklyCadence('每周十条')).toBe(10);
    expect(parseWeeklyCadence('有空就发')).toBeNull();
    expect(parseWeeklyCadence('每周发')).toBeNull();
    expect(parseWeeklyCadence('')).toBeNull();
  });

  it('排期分布按 active 方向的节奏带上限；非 active 不带', () => {
    const s = state({
      directions: [
        {
          ...directionRow({ id: 'd1', platform: 'xiaohongshu', cadence: '每周 3 条' }),
          status: 'active',
        },
        {
          ...directionRow({ id: 'd2', platform: 'douyin', cadence: '每周 2 条' }),
          status: 'draft',
        },
      ],
      assets: [
        asset({ id: 's1', status: 'ready', platform: 'xiaohongshu', scheduledAt: '2026-11-14T08:00:00' }),
        asset({ id: 's2', status: 'ready', platform: 'douyin', scheduledAt: '2026-11-14T09:00:00' }),
      ],
    });
    const bars = deriveScheduleView(s, NOW).dist;
    expect(bars.find((b) => b.key === 'xiaohongshu')).toMatchObject({ value: 1, limit: 3 });
    expect(bars.find((b) => b.key === 'douyin')).toMatchObject({ value: 1, limit: null });
  });
});

describe('复盘域派生', () => {
  const view = deriveReviewView(FULL, NOW);

  it('总播放是全部复盘之和', () => {
    expect(view.metrics[0]).toEqual({
      key: 'ops.metric.review.views',
      value: 23259,
      unit: 'count',
    });
  });

  it('全部复盘都来自小红书时，聚合数叫「总观看」不是「总播放」', () => {
    const xhsOnly = state({
      assets: ASSETS,
      reviews: [
        review({
          id: 'x1',
          assetId: 'a1',
          platform: 'xiaohongshu',
          metrics: {
            impressions: 1164,
            views: 165,
            likes: 5,
            comments: 4,
            shares: 1,
            saves: 8,
            followers: 0,
            completionRate: null,
          },
        }),
      ],
    });
    expect(deriveReviewView(xhsOnly, NOW).metrics[0]).toEqual({
      key: 'ops.metric.review.viewsXhs',
      value: 165,
      unit: 'count',
    });
  });

  it('总互动含赞、评、转、藏', () => {
    expect(view.metrics[1].value).toBe(1690);
  });

  it('平均完播只按有值的算，缺一个不会被当 0 拉低', () => {
    expect(view.metrics[2].value).toBeCloseTo(0.385, 5);
  });

  it('排行榜按播放严格降序', () => {
    expect(view.pool.map((r) => r.reviewId)).toEqual(['r1', 'r2', 'r3']);
    expect(view.pool.map((r) => r.views)).toEqual([12847, 8412, 2000]);
  });

  it('找不到对应素材时标题留空而不是崩', () => {
    expect(view.pool.find((r) => r.reviewId === 'r3')?.title).toBe('');
  });

  it('领跑优势是第 1 名减第 2 名，百分比以第 2 名为基数', () => {
    expect(view.dark).toMatchObject({ kind: 'review', topId: 'a5', gap: 4435, leadPct: 53 });
  });

  it('平台分布按播放量从大到小', () => {
    expect(view.dist.map((d) => [d.key, d.value])).toEqual([
      ['douyin', 14847],
      ['xiaohongshu', 8412],
    ]);
  });

  it('给出有数据的日期区间与最近一次复盘距今天数', () => {
    expect(view.range.from).not.toBeNull();
    expect(view.lastReviewDaysAgo).toBe(2);
  });
});

describe('复盘域 · 分平台聚合', () => {
  const view = deriveReviewView(FULL, NOW);

  it('只列出有复盘的平台，顺序跟平台注册表一致', () => {
    expect(view.platforms.map((p) => p.platform)).toEqual(['xiaohongshu', 'douyin']);
  });

  it('平台指标只按该平台最新复盘聚合，口径与全局一致', () => {
    const dy = view.platforms.find((p) => p.platform === 'douyin')!;
    expect(dy.count).toBe(2);
    expect(dy.views).toBe(14847);
    expect(dy.sharePct).toBe(63.8);
    expect(dy.interactionRatePct).toBe(7.3);
    // 完播只对有值的取平均：r3 没给完播，不能被当 0 拉低。
    expect(dy.completionRate).toBeCloseTo(0.41, 5);
    expect(dy.followers).toBe(67);
    expect(dy.best.reviewId).toBe('r1');
    expect(dy.top.map((r) => r.reviewId)).toEqual(['r1', 'r3']);
  });

  it('平台趋势只看该平台，按发布日聚合', () => {
    const dy = view.platforms.find((p) => p.platform === 'douyin')!;
    const day = (key: string) => dy.series.find((p) => p.date === key)?.views;
    expect(day('2026-11-10')).toBe(12847);
    expect(day('2026-11-11')).toBe(2000);
    expect(day('2026-11-05')).toBe(0);
    expect(dy.series).toHaveLength(view.series.length);
  });

  it('跨平台结论给出互动率最高与最低的平台', () => {
    const custom = state({
      assets: ASSETS,
      reviews: [
        review({
          id: 'lo',
          assetId: 'a5',
          platform: 'douyin',
          metrics: {
            impressions: null,
            views: 1000,
            likes: 10,
            comments: 0,
            shares: 0,
            saves: 0,
            followers: 0,
            completionRate: null,
          },
        }),
        review({
          id: 'hi',
          assetId: 'a6',
          platform: 'xiaohongshu',
          metrics: {
            impressions: null,
            views: 1000,
            likes: 150,
            comments: 0,
            shares: 0,
            saves: 0,
            followers: 0,
            completionRate: null,
          },
        }),
      ],
    });
    expect(deriveReviewView(custom, NOW).platformInsight).toEqual({
      high: 'xiaohongshu',
      low: 'douyin',
      highPct: 15,
      lowPct: 1,
    });
  });

  it('播放为 0 时互动率是 null 而不是 0，空复盘没有平台卡', () => {
    const zero = deriveReviewView(
      state({ assets: ASSETS, reviews: [review({ id: 'z', assetId: 'a5', platform: 'douyin' })] }),
      NOW,
    );
    expect(zero.platforms[0].interactionRatePct).toBeNull();
    expect(zero.platformInsight).toBeNull();

    const empty = deriveReviewView(state({ assets: ASSETS, reviews: [] }), NOW);
    expect(empty.platforms).toEqual([]);
    expect(empty.platformInsight).toBeNull();
  });
});

describe('曝光与点击率：null 不能退化成 0', () => {
  // 曝光是平台侧的数，不是每条都有（抖音个人号后台可能不给）。派生的点击率
  // 在分母缺失时要给 null —— 0% 读起来是「一条都没点」，和「不知道」是两回事。
  const rows = (impressions: number | null, views: number) =>
    deriveReviewView(
      state({ reviews: [review({ id: 'rx', metrics: { ...review({ id: 'x' }).metrics, impressions, views } })] }),
      NOW,
    ).pool[0];

  it('曝光有值：点击率 = 播放 ÷ 曝光 × 100，一位小数都不丢', () => {
    const row = rows(20000, 1200);
    expect(row.impressions).toBe(20000);
    expect(row.ctrPct).toBeCloseTo(6, 6);
  });

  it('曝光缺失（null）：原样带 null，点击率也是 null', () => {
    const row = rows(null, 1200);
    expect(row.impressions).toBeNull();
    expect(row.ctrPct).toBeNull();
  });

  it('曝光为 0：点击率 null 而不是 Infinity / NaN', () => {
    const row = rows(0, 1200);
    expect(row.impressions).toBe(0);
    expect(row.ctrPct).toBeNull();
  });
});

describe('复盘采样去重：三个时间点不是一个样本', () => {
  // 同一条素材按 +24h / +72h / +7d 复盘三次，台账里就有三条 review
  // （`ops add review` 只按 id 找，不按 assetId 去重）。
  // 汇总时三条都算进去 = 把这条内容的 24 小时数据和 7 天数据叠加，
  // 面板上的「总播放」按三倍虚高，「复盘过几条内容」也虚高。
  const SAMPLES: OpsReview[] = [
    review({
      id: 'rv24',
      assetId: 'a9',
      platform: 'douyin',
      publishedAt: '2026-11-10T10:00:00',
      createdAt: '2026-11-11T10:00:00',
      metrics: {
        impressions: null,
        views: 1000,
        likes: 10,
        comments: 1,
        shares: 0,
        saves: 0,
        followers: 0,
        completionRate: 0.3,
      },
    }),
    review({
      id: 'rv72',
      assetId: 'a9',
      platform: 'douyin',
      publishedAt: '2026-11-10T10:00:00',
      createdAt: '2026-11-13T10:00:00',
      metrics: {
        impressions: null,
        views: 3000,
        likes: 30,
        comments: 3,
        shares: 1,
        saves: 2,
        followers: 0,
        completionRate: 0.4,
      },
    }),
    review({
      id: 'rv7d',
      assetId: 'a9',
      platform: 'douyin',
      publishedAt: '2026-11-10T10:00:00',
      createdAt: '2026-11-17T10:00:00',
      metrics: {
        impressions: null,
        views: 9000,
        likes: 90,
        comments: 9,
        shares: 3,
        saves: 6,
        followers: 0,
        completionRate: 0.5,
      },
    }),
  ];

  it('总播放只算最新那次采样，不是三次相加', () => {
    const view = deriveReviewView(state({ reviews: SAMPLES }), NOW);
    // 1000 + 3000 + 9000 = 13000 是错的；最新那档是 9000。
    expect(view.metrics[0].value).toBe(9000);
    // 互动同理：90 + 9 + 3 + 6 = 108。
    expect(view.metrics[1].value).toBe(108);
    // 完播率也只按最新那档算（0.5，不是三次的均值）。
    expect(view.metrics[2].value).toBeCloseTo(0.5, 5);
    // 排行榜里只有一条 —— 那是这一条内容，不是三条。
    expect(view.pool.map((r) => r.reviewId)).toEqual(['rv7d']);
  });

  it('轮次视图挂最新那次复盘，不是台账里的第一条', () => {
    // `find` 拿到的是台账里的第一条 = 24 小时档。轮次面板上挂一条两小时前的
    // 成绩当「这一轮的成绩」，人看到的和现在的数对不上。
    const R1 = run({ id: 'r1' });
    const view = deriveRunView(
      state({
        runs: [R1],
        topics: [topic({ id: 't1', runId: 'r1' })],
        assets: [asset({ id: 'a9', topicId: 't1', status: 'published' })],
        reviews: SAMPLES,
      }),
      R1,
      NOW,
    );
    expect(view.outputs[0].reviewId).toBe('rv7d');
  });

  it('台账里三条都留着 —— 去重只发生在派生层，曲线还得看得见', () => {
    // 面板不该替人删数据：三条采样是这条内容的表现曲线。
    expect(state({ reviews: SAMPLES }).reviews).toHaveLength(3);
  });
});

describe('规则的新鲜度', () => {
  it('依据过期的规则不再进建议，但要说清有几条过期了', () => {
    // 过期不等于「没有」。一条靠三个月前的数据说出来的结论，被当成今天的观察
    // 去选题，比没有这条结论更糟 —— 所以它要退出建议；同时不能静默消失。
    const view = deriveReviewView(
      state({
        rules: [
          rule({ id: 'r-fresh', confidence: 0.9, sampledAt: '2026-11-12T09:00:00' }),
          rule({ id: 'r-stale', confidence: 0.8, sampledAt: '2026-08-01T09:00:00' }),
        ],
      }),
      NOW,
    );
    expect(view.advice.map((r) => r.id)).toEqual(['r-fresh']);
    expect(view.staleRules).toBe(1);
    // 退出「能照做」那摞，但仍在名单里：界面要能说出是哪一条旧了。
    expect(view.expiredAdvice.map((r) => r.id)).toEqual(['r-stale']);
  });

  it('过期的规则只补名额，不挤掉还能用的', () => {
    // 三个名额，四条新鲜 + 一条过期：过期的那条排在名单外，计数照报。
    const view = deriveReviewView(
      state({
        rules: [
          rule({ id: 'r1', confidence: 0.9 }),
          rule({ id: 'r2', confidence: 0.8 }),
          rule({ id: 'r3', confidence: 0.7 }),
          rule({ id: 'r4', confidence: 0.6 }),
          rule({ id: 'r-old', confidence: 0.99, sampledAt: '2026-08-01T09:00:00' }),
        ],
      }),
      NOW,
    );
    expect(view.advice.map((r) => r.id)).toEqual(['r1', 'r2', 'r3']);
    expect(view.expiredAdvice).toEqual([]);
    expect(view.staleRules).toBe(1);
  });

  it('没记采样时刻的规则照旧进建议', () => {
    // 老台账的规则没有采样时刻。它们不知道多久了，但也不能因此一刀切空 ——
    // 那等于升级就把所有人的规则判死刑。要修的是「从下一轮开始记时刻」。
    const view = deriveReviewView(
      state({ rules: [rule({ id: 'r-undated', confidence: 0.7 })] }),
      NOW,
    );
    expect(view.advice.map((r) => r.id)).toEqual(['r-undated']);
    expect(view.staleRules).toBe(0);
  });
});

describe('方向域', () => {
  function direction(patch: Partial<OpsDirection> & Pick<OpsDirection, 'id' | 'platform'>): OpsDirection {
    return {
      brief: '',
      positioning: '',
      audience: '',
      pillars: [],
      goal: '',
      cadence: '',
      contentTypes: [],
      status: 'draft',
      proposal: null,
      createdAt: '2026-11-01T09:00:00',
      updatedAt: '2026-11-01T09:00:00',
      finalizedAt: null,
      lastTouchedBy: null,
      dispatchedAt: null,
      ...patch,
    };
  }

  it('有内容但没立方向的平台也出现在池里，且 id 是 null', () => {
    // 这一行不存在的话，「这个号从来没定义过方向」在界面上完全不可见，
    // 而它恰恰是最该被人处理的一行。
    const view = deriveDirectionView(
      state({ topics: [topic({ id: 't1', platform: 'xiaohongshu' })] }),
      NOW,
    );
    expect(view.pool).toHaveLength(1);
    expect(view.pool[0]).toMatchObject({ id: null, platform: 'xiaohongshu', idleDays: null });
    expect(view.dark).toMatchObject({ kind: 'direction', directionId: null });
  });

  it('排序：没定义过 → 有修订待确认 → 最久没动', () => {
    const view = deriveDirectionView(
      state({
        topics: [topic({ id: 't1', platform: 'bilibili' })],
        directions: [
          direction({ id: 'dir-zhihu', platform: 'zhihu', updatedAt: '2026-11-12T09:00:00' }),
          direction({
            id: 'dir-douyin',
            platform: 'douyin',
            proposal: {
              positioning: 'x',
              audience: '',
              pillars: [],
              goal: '',
              cadence: '',
              rationale: '晚间数据更好',
              evidence: '',
              proposedAt: '2026-11-12T09:00:00',
            },
          }),
        ],
      }),
      NOW,
    );
    expect(view.pool.map((row) => row.platform)).toEqual(['bilibili', 'douyin', 'zhihu']);
    expect(view.pool[1].proposalRationale).toBe('晚间数据更好');
  });

  it('修订把定位 / 受众 / 支柱都带出来，但 proposal 只影响 sub 文案', () => {
    const view = deriveDirectionView(
      state({
        directions: [
          direction({
            id: 'dir-douyin',
            platform: 'douyin',
            status: 'active',
            brief: '想让人记住我们懂露营装备',
            positioning: '白天露营装备测评',
            audience: '入门者',
            pillars: ['装备实测'],
          }),
        ],
      }),
      NOW,
    );
    // 采纳前主字段不变——修订是待确认的，不该提前生效。
    expect(view.pool[0]).toMatchObject({
      positioning: '白天露营装备测评',
      audience: '入门者',
      pillars: ['装备实测'],
      hasProposal: false,
      proposalRationale: null,
    });
    expect(view.lead).toEqual({ active: 1, pending: 0, focusId: 'dir-douyin' });
  });

  it('台账里没有 proposal 键时，不算「有修订」', () => {
    // 老文件、手改过的文件都可能**根本没有** proposal 这个键。前端拿到的是
    // `undefined`，而 `undefined !== null` 为真 —— 用 `!== null` 判会给每一条
    // 方向都挂上采纳 / 驳回，点下去后端只能报「没有待确认的修订」。
    const withoutKey = { ...direction({ id: 'dir-douyin', platform: 'douyin' }) };
    delete (withoutKey as Partial<OpsDirection>).proposal;

    const view = deriveDirectionView(state({ directions: [withoutKey] }), NOW);

    expect(view.pool[0].hasProposal).toBe(false);
    expect(view.pool[0].proposal).toBeNull();
    expect(view.lead.pending).toBe(0);
  });

  it('有修订的行把修订本身带到界面上（采纳前要看得见「改成这样」）', () => {
    const view = deriveDirectionView(
      state({
        directions: [
          direction({
            id: 'dir-douyin',
            platform: 'douyin',
            proposal: { positioning: '夜间露营装备测评', rationale: '晚间数据更好' },
          }),
        ],
      }),
      NOW,
    );

    expect(view.pool[0].hasProposal).toBe(true);
    expect(view.pool[0].proposal).toMatchObject({
      positioning: '夜间露营装备测评',
      rationale: '晚间数据更好',
    });
    expect(view.lead.pending).toBe(1);
  });

  it('定稿进度按平台列行，没定稿的平台也占一行（空值行）', () => {
    // 空值行不是凑数：它就是「这个号还没立方向」这件事本身。少了它，
    // 只立了一条方向时整张卡只剩一行，剩下的空间全堆在卡底，看着像
    // 渲染坏了。而且卡上写的是「按平台」，列出来的也必须是平台。
    const view = deriveDirectionView(
      state({
        directions: [
          direction({ id: 'dir-douyin', platform: 'douyin', status: 'active' }),
          direction({ id: 'dir-xhs', platform: 'xiaohongshu', status: 'draft' }),
        ],
        topics: [topic({ id: 't1', platform: 'bilibili' })],
      }),
      NOW,
    );

    expect(view.finalize.map((d) => [d.platform, d.stage])).toEqual([
      ['xiaohongshu', 'brief'],
      ['douyin', 'final'],
      ['bilibili', 'none'],
    ]);
    // 只有一条方向时也要有行（不是空数组）。
    expect(view.finalize.length).toBeGreaterThan(0);
  });

  it('台账里完全没碰过的平台不占行', () => {
    // 空值行只针对「这个号在用但还没立方向」；没用过的平台不该挤进来。
    const view = deriveDirectionView(
      state({ directions: [direction({ id: 'dir-douyin', platform: 'douyin', status: 'active' })] }),
      NOW,
    );

    expect(view.finalize.map((d) => d.platform)).toEqual(['douyin']);
  });

  it('定稿进度读的是「定稿那一刻」，不是最后一次写', () => {
    // `updatedAt` 是最后一次写：Agent 提一次修订就会刷新它。拿它当「定稿于」
    // 是在撒谎 —— 方向可能三个月前就定了，昨天只是有人提了个修订。
    const view = deriveDirectionView(
      state({
        directions: [
          direction({
            id: 'dir-douyin',
            platform: 'douyin',
            status: 'active',
            createdAt: '2026-11-01T09:00:00',
            updatedAt: '2026-11-12T09:00:00',
            finalizedAt: '2026-11-10T09:00:00',
          }),
        ],
      }),
      NOW,
    );

    expect(view.finalize[0]).toMatchObject({
      stage: 'final',
      finalizedDays: 3,
      updatedDays: 1,
    });
  });

  it('定过稿但没记下时刻的老记录，finalizedDays 是 null 而不是 0', () => {
    // 0 会被读成「今天定的稿」。不知道就该说不知道。
    const view = deriveDirectionView(
      state({
        directions: [
          direction({
            id: 'dir-douyin',
            platform: 'douyin',
            status: 'active',
            updatedAt: '2026-11-01T09:00:00',
            finalizedAt: null,
          }),
        ],
      }),
      NOW,
    );

    expect(view.finalize[0]).toMatchObject({ stage: 'final', finalizedDays: null, updatedDays: 12 });
  });

  it('有修订在等时，pending 压在 stage 之上', () => {
    // 一条已定稿的方向被 Agent 提了修订，它同时是「已定稿」和「有人在等你
    // 点头」—— 卡片上要能同时说清这两件事。
    const view = deriveDirectionView(
      state({
        directions: [
          direction({
            id: 'dir-douyin',
            platform: 'douyin',
            status: 'active',
            proposal: { positioning: '夜间露营装备测评', proposedAt: '2026-11-12T09:00:00' },
          }),
        ],
      }),
      NOW,
    );

    expect(view.finalize[0]).toMatchObject({
      stage: 'final',
      pending: true,
      proposedDays: 1,
    });
  });

  it('只有原话、还没派过工时，等的是人不是 Agent', () => {
    // Agent 不知道有人让它干这个活。写成「等 Agent」就是在骗人：人以为不用管，
    // 方向就永远停在那儿 —— 静默停滞是最坏的一种坏。
    const view = deriveDirectionView(
      state({
        directions: [direction({ id: 'dir-douyin', platform: 'douyin', brief: '想让人记住我们' })],
      }),
      NOW,
    );

    expect(view.finalize[0]).toMatchObject({ stage: 'brief', waitingOn: 'user' });
  });

  it('派过工就改口等 Agent —— 派工这件事必须有事实记着', () => {
    const view = deriveDirectionView(
      state({
        directions: [
          direction({
            id: 'dir-douyin',
            platform: 'douyin',
            brief: '想让人记住我们',
            dispatchedAt: '2026-11-12T09:00:00',
          }),
        ],
      }),
      NOW,
    );

    expect(view.finalize[0]).toMatchObject({ stage: 'brief', waitingOn: 'agent' });
  });

  it('等谁看的是「该谁动」，不是「上次谁动过」', () => {
    // 四种状态各说各的：采纳 / 驳回是人的动作，结构化是 Agent 的活。
    const view = deriveDirectionView(
      state({
        directions: [
          // 已定稿，没人提修订：没人等。
          direction({ id: 'dir-a', platform: 'douyin', status: 'active' }),
          // 已定稿，有修订在等：等**人**点头。
          direction({
            id: 'dir-b',
            platform: 'xiaohongshu',
            status: 'active',
            proposal: { positioning: '夜间露营装备测评', proposedAt: '2026-11-12T09:00:00' },
          }),
          // 结构化了但没定稿：Agent 的活没干完。
          direction({ id: 'dir-c', platform: 'bilibili', positioning: '装备实测' }),
          // 完全没碰过：不占「等谁」，它不是卡住，是还没开始。
          direction({ id: 'dir-d', platform: 'zhihu', brief: '先放着' }),
        ],
        topics: [topic({ id: 't1', platform: 'kuaishou' })],
      }),
      NOW,
    );

    const waiting = Object.fromEntries(view.finalize.map((d) => [d.platform, d.waitingOn]));
    expect(waiting).toEqual({
      douyin: null,
      xiaohongshu: 'user',
      bilibili: 'agent',
      zhihu: 'user',
      kuaishou: null,
    });
  });
});

describe('分布条审计：每一根条都是真计数', () => {
  // 方向域曾经有一张「每平台有多少条已生效方向」的分布条 —— 那是**假指标**：
  // 方向是一个平台一条（store 的硬不变量），所以那个数永远是 0 或 1，条画出来
  // 不是满的就是空的，读者却以为「这根短 = 这个号弱」。它已经换成「定稿进度」
  // 那张表（见 `OpsFinalizeCard`）。
  //
  // 其余三域（选题来源 / 素材状态 / 排期平台 / 复盘平台）看着是真分布，但没逐个
  // 量过。量法只有一个：**同一条维度上落 N 条记录，那根条的值必须是 N** ——
  // 被压成 1 就说明有人在拿它当「有 / 没有」用，而它不是。

  it('选题来源分布数的是条数，不是「有没有热点」', () => {
    const view = deriveTopicView(
      state({
        topics: [
          topic({ id: 't1', source: 'hotspot' }),
          topic({ id: 't2', source: 'hotspot' }),
          topic({ id: 't3', source: 'hotspot' }),
        ],
      }),
      NOW,
    );

    expect(view.dist.map((d) => [d.key, d.value])).toEqual([['hotspot', 3]]);
  });

  it('素材状态分布数的是条数，不是「做到哪一步」', () => {
    const view = deriveAssetView(
      state({
        assets: [
          asset({ id: 'a1', status: 'draft' }),
          asset({ id: 'a2', status: 'draft' }),
          asset({ id: 'a3', status: 'draft' }),
        ],
      }),
      NOW,
    );

    expect(view.dist.map((d) => [d.key, d.value])).toEqual([['draft', 3]]);
  });

  it('排期平台分布数的是本周排期条数', () => {
    const view = deriveScheduleView(
      state({
        assets: [
          asset({ id: 'a1', platform: 'douyin', scheduledAt: '2026-11-10T10:00:00' }),
          asset({ id: 'a2', platform: 'douyin', scheduledAt: '2026-11-11T10:00:00' }),
          asset({ id: 'a3', platform: 'douyin', scheduledAt: '2026-11-12T10:00:00' }),
        ],
      }),
      NOW,
    );

    expect(view.dist.map((d) => [d.key, d.value])).toEqual([['douyin', 3]]);
  });

  it('复盘平台分布求的是播放量之和，不是条数', () => {
    const view = deriveReviewView(
      state({
        reviews: [
          // 三条内容，不是同一条内容的三次采样 —— assetId 不同。
          review({ id: 'r1', assetId: 'a1', platform: 'douyin', metrics: { impressions: null, views: 100, likes: 0, comments: 0, shares: 0, saves: 0, followers: 0, completionRate: null } }),
          review({ id: 'r2', assetId: 'a2', platform: 'douyin', metrics: { impressions: null, views: 200, likes: 0, comments: 0, shares: 0, saves: 0, followers: 0, completionRate: null } }),
          review({ id: 'r3', assetId: 'a3', platform: 'douyin', metrics: { impressions: null, views: 300, likes: 0, comments: 0, shares: 0, saves: 0, followers: 0, completionRate: null } }),
        ],
      }),
      NOW,
    );

    expect(view.dist.map((d) => [d.key, d.value])).toEqual([['douyin', 600]]);
  });

  it('方向域不再有分布条 —— 那张表是「走到哪一步」，不是计数', () => {
    // 假指标一旦被当成"真分布"搬回来，这条断言是唯一的拦截。
    const view = deriveDirectionView(
      state({
        directions: [
          {
            id: 'dir-douyin',
            platform: 'douyin',
            brief: '',
            positioning: '',
            audience: '',
            pillars: [],
            goal: '',
            cadence: '',
            contentTypes: [],
            status: 'active',
            proposal: null,
            createdAt: '2026-11-01T09:00:00',
            updatedAt: '2026-11-01T09:00:00',
            finalizedAt: null,
            lastTouchedBy: null,
            dispatchedAt: null,
          },
        ],
      }),
      NOW,
    );

    expect((view as unknown as Record<string, unknown>).dist).toBeUndefined();
    expect(view.finalize).toHaveLength(1);
  });
});

describe('分布条的长度口径：占全部的份额', () => {
  // 条长是「这一项占全部的百分之多少」，不是「它是最多的百分之多少」。
  //
  // 相对最大值编码的问题是它编码的是**排名**，却长在叫「分布」的卡上：四个
  // 来源各 1 条时四根全满，读者读成「四个来源都是大头」；两个总量差 4 倍的
  // 域，最长的那根在两张卡上一样长，量级差在条上完全看不出来。
  //
  // 份额编码把这两件事都还原成真话：各条加起来是全部，满条只在真的占满时
  // 出现（一个来源独占时）。分母是榜上各条之和 —— 份额的分母必须等于被分的
  // 那堆条，否则各条加起来不到 100%，百分比就是悬空的。

  it('条长是占总数的份额', () => {
    const view = deriveAssetView(
      state({
        assets: [
          asset({ id: 'a1', status: 'draft' }),
          asset({ id: 'a2', status: 'draft' }),
          asset({ id: 'a3', status: 'draft' }),
          asset({ id: 'a4', status: 'published' }),
        ],
      }),
      NOW,
    );

    expect(view.dist.map((d) => [d.key, d.value, d.pct])).toEqual([
      ['draft', 3, 75],
      ['published', 1, 25],
    ]);
  });

  it('榜上各条加起来是全部 —— 分母就是榜上这些条', () => {
    const view = deriveAssetView(
      state({
        assets: [
          asset({ id: 'a1', status: 'draft' }),
          asset({ id: 'a2', status: 'draft' }),
          asset({ id: 'a3', status: 'ready' }),
          asset({ id: 'a4', status: 'published' }),
          asset({ id: 'a5', status: 'published' }),
        ],
      }),
      NOW,
    );

    expect(distTotal(view.dist)).toBe(5);
    // 四舍五入会让百分比之和在 99–101 之间抖，所以断言的是「约等于 100」。
    const pctSum = view.dist.reduce((sum, d) => sum + d.pct, 0);
    expect(pctSum).toBeGreaterThanOrEqual(99);
    expect(pctSum).toBeLessThanOrEqual(101);
  });

  it('只有一个来源时那根是满条 —— 满条只在真的占满时出现', () => {
    const view = deriveTopicView(
      state({ topics: [topic({ id: 't1', source: 'hotspot' })] }),
      NOW,
    );

    expect(view.dist.map((d) => [d.key, d.pct])).toEqual([['hotspot', 100]]);
  });

  it('总量差几倍，条长照样可比 —— 份额是绝对可比的量', () => {
    // 两个域，同一个比例，条长必须一样；不同的比例，条长必须不一样。
    // 相对最大值编码下这两张卡的最长条都是 100%，量级差 4 倍在条上看不出来。
    const small = deriveAssetView(
      state({
        assets: [
          asset({ id: 'a1', status: 'draft' }),
          asset({ id: 'a2', status: 'draft' }),
          asset({ id: 'a3', status: 'draft' }),
          asset({ id: 'a4', status: 'published' }),
        ],
      }),
      NOW,
    );
    const big = deriveAssetView(
      state({
        assets: [
          asset({ id: 'b1', status: 'draft' }),
          asset({ id: 'b2', status: 'draft' }),
          asset({ id: 'b3', status: 'draft' }),
          asset({ id: 'b4', status: 'draft' }),
          asset({ id: 'b5', status: 'draft' }),
          asset({ id: 'b6', status: 'draft' }),
          asset({ id: 'b7', status: 'draft' }),
          asset({ id: 'b8', status: 'draft' }),
          asset({ id: 'b9', status: 'draft' }),
          asset({ id: 'b10', status: 'draft' }),
          asset({ id: 'b11', status: 'draft' }),
          asset({ id: 'b12', status: 'draft' }),
          asset({ id: 'b13', status: 'published' }),
          asset({ id: 'b14', status: 'published' }),
          asset({ id: 'b15', status: 'published' }),
          asset({ id: 'b16', status: 'published' }),
        ],
      }),
      NOW,
    );

    expect(distTotal(small.dist)).toBe(4);
    expect(distTotal(big.dist)).toBe(16);
    // 3/4 和 12/16 是同一个比例 → 同样长
    expect(small.dist[0].pct).toBe(big.dist[0].pct);
    // 3/4 和 4/16 不是同一个比例 → 不一样长
    expect(small.dist[0].pct).not.toBe(big.dist[1].pct);
  });

  it('一个数都没有时条长是 0，不是 NaN', () => {
    const view = deriveAssetView(state({ assets: [] }), NOW);

    expect(view.dist).toEqual([]);
    expect(distTotal(view.dist)).toBe(0);
  });
});

describe('空数据不炸', () => {
  const empty = state();

  it('五个域都能派生，且不出现 NaN', () => {
    for (const domain of ['direction', 'topic', 'asset', 'schedule', 'review'] as const) {
      const view = deriveOpsView(empty, domain, NOW);
      const values = view.metrics.map((m) => m.value);
      expect(values.some((v) => typeof v === 'number' && Number.isNaN(v))).toBe(false);
      expect(view.pool).toBeDefined();
    }
  });

  it('没有复盘时平均完播是 null，不是 0', () => {
    const view = deriveReviewView(empty, NOW);
    expect(view.metrics[2].value).toBeNull();
    expect(view.dark).toMatchObject({ gap: null, leadPct: null });
  });

  it('没有素材时状态分布为空，主角卡没有实体', () => {
    const view = deriveAssetView(empty, NOW);
    expect(view.dist).toEqual([]);
    expect(view.dark).toMatchObject({ kind: 'asset', assetId: null, idleDays: null });
  });

  it('没有排期时主角卡为空', () => {
    const view = deriveScheduleView(empty, NOW);
    expect(view.dark).toMatchObject({ kind: 'schedule', assetId: null, at: null });
    expect(view.pool).toHaveLength(7);
    expect(view.pool.every((d) => d.empty)).toBe(true);
  });

  it('选题全都没有热度时主角卡仍然是某一条，但热度是 null', () => {
    const view = deriveTopicView(state({ topics: [topic({ id: 't9' })] }), NOW);
    expect(view.dark).toMatchObject({ kind: 'topic', topicId: 't9', hotness: null });
  });
});

describe('运营轮次（run）', () => {
  const R1 = run({ id: 'r1' });

  it('一条选题都没产时 reached 是 null —— 不是 topic', () => {
    // 这一轮只看了没做。写 `topic` 会让人以为产出了一条选题草稿。
    const view = deriveRunView(state({ runs: [R1] }), R1, NOW);
    expect(view.reached).toBeNull();
    expect(view.outputs).toEqual([]);
  });

  it('走到最远的子项决定整轮走到哪，不看最近的', () => {
    // t1 只停在选题，t2 已经复盘过 —— 这一轮到过 review。
    const s = state({
      runs: [R1],
      topics: [topic({ id: 't1', runId: 'r1' }), topic({ id: 't2', runId: 'r1' })],
      assets: [
        asset({ id: 'a2', topicId: 't2', status: 'published', scheduledAt: '2026-11-10T10:00:00' }),
      ],
      reviews: [review({ id: 'rev2', assetId: 'a2' })],
    });
    const view = deriveRunView(s, R1, NOW);
    expect(view.reached).toBe('review');
    expect(view.outputs.map((o) => o.topicId)).toEqual(['t1', 't2']);
    expect(view.outputs[0].assetId).toBeNull();
    expect(view.outputs[1].reviewId).toBe('rev2');
  });

  it('排期不等于发布：有 scheduledAt 但 status 还是 ready 时停在 schedule', () => {
    const s = state({
      runs: [R1],
      topics: [topic({ id: 't1', runId: 'r1' })],
      assets: [asset({ id: 'a1', topicId: 't1', status: 'ready', scheduledAt: '2026-11-20T10:00:00' })],
    });
    expect(deriveRunView(s, R1, NOW).reached).toBe('schedule');
  });

  it('unverified 也算到过 publish —— 它比 ready 更远一步', () => {
    // 提交过但没回读证据。退回 ready 会诱使重发，而它的实际进度在 ready 之后。
    const s = state({
      runs: [R1],
      topics: [topic({ id: 't1', runId: 'r1' })],
      assets: [asset({ id: 'a1', topicId: 't1', status: 'unverified' })],
    });
    expect(deriveRunView(s, R1, NOW).reached).toBe('publish');
  });

  it('别的轮次的选题不算进这一轮', () => {
    const s = state({
      runs: [R1],
      topics: [topic({ id: 't1', runId: 'r2' }), topic({ id: 't2' })],
      assets: [asset({ id: 'a1', topicId: 't2', status: 'published' })],
    });
    const view = deriveRunView(s, R1, NOW);
    expect(view.outputs).toEqual([]);
    expect(view.reached).toBeNull();
  });

  it('列表按采样时刻倒序，没记采样时刻的排最后', () => {
    const s = state({
      runs: [
        run({ id: 'old', sampledAt: '2026-11-01T10:00:00' }),
        run({ id: 'unknown', sampledAt: '' }),
        run({ id: 'new', sampledAt: '2026-11-12T10:00:00' }),
      ],
    });
    expect(deriveRunViewList(s, NOW).map((v) => v.run.id)).toEqual(['new', 'old', 'unknown']);
  });

  it('sampledDaysAgo 从采样时刻算，不是从创建时刻', () => {
    const view = deriveRunView(
      state({ runs: [run({ id: 'r1', sampledAt: '2026-11-11T10:00:00' })] }),
      run({ id: 'r1', sampledAt: '2026-11-11T10:00:00' }),
      NOW,
    );
    expect(view.sampledDaysAgo).toBe(2);
  });
});

describe('latestUnfinishedRun', () => {
  it('按 createdAt 找最新一轮：有 conclusion 或 blockedOn 都算收尾', () => {
    const runs = [
      { ...run({ id: 'r-old' }), createdAt: '2026-11-01T00:00:00Z', conclusion: '已复盘' },
      // sampledAt 最晚但 createdAt 更早 → 不算「当前要关的那一轮」
      { ...run({ id: 'r-sampled-late' }), createdAt: '2026-11-02T00:00:00Z', sampledAt: '2026-11-20T00:00:00Z', blockedOn: '没号' },
      { ...run({ id: 'r-latest' }), createdAt: '2026-11-12T00:00:00Z' },
    ];
    expect(latestUnfinishedRun(runs)?.id).toBe('r-latest');
    runs[2] = { ...runs[2], conclusion: '   ' };
    expect(latestUnfinishedRun(runs)?.id).toBe('r-latest');
    runs[2] = { ...runs[2], conclusion: '产出 2 条' };
    expect(latestUnfinishedRun(runs)).toBeNull();
  });

  it('空列表返回 null', () => {
    expect(latestUnfinishedRun([])).toBeNull();
  });
});
