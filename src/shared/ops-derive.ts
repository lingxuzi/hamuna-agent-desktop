/**
 * 四域视图的纯派生。
 *
 * **口径只写这一份。** Hero 的三条指标、列表排序、分布条、深墨主角卡，全部从
 * `ops/state.json` 的四条记录派生出来，不落盘。派生值一旦存进 state.json，
 * 界面和真实数据就会各说各话——同一个数在两张卡上对不上就是这么来的。
 *
 * 与「现在」有关的判断（本周、滞留天数、下一条）全部走注入的 `now`，
 * 测试里钉死时间，周界与天数才可复现。
 *
 * 派生结果是**数据**，不是文案：标签由 renderer 走 i18n 取。
 */

import type {
  OpsActor,
  OpsAspect,
  OpsAsset,
  OpsAssetStatus,
  OpsContentForm,
  OpsContentType,
  OpsDirectionProposal,
  OpsDirectionStatus,
  OpsDomainId,
  OpsReview,
  OpsRule,
  OpsRun,
  OpsState,
  OpsTopic,
  OpsTopicSource,
  OpsTopicStatus,
} from './ops';
import { SOCIAL_PLATFORMS, type SocialPlatformId } from './socialPlatforms';
import { ruleFreshness } from './ops-freshness';

/** 指标单位：`count` 原样，`compact` 大数紧凑排（18.2 万），`percent` 0–1 的比例。 */
export type OpsMetricUnit = 'count' | 'percent';

export interface OpsMetric {
  /** i18n key，renderer 取标签。 */
  key: string;
  /** `null` = 当前没有可读数（例如一条完播率都没有），界面显示「—」而不是 0。 */
  value: number | null;
  unit: OpsMetricUnit;
}

/** 分布条的口径种类，决定 renderer 从哪个 i18n 命名空间取标签。 */
export type OpsDistKind = 'platform' | 'topicSource' | 'assetStatus';

export interface OpsDistBar {
  kind: OpsDistKind;
  /** 稳定键：平台 id / 来源 id / 状态 id。 */
  key: string;
  value: number;
  /** 0–100，占**全部**的份额。 */
  pct: number;
  /**
   * 本周上限（分母）。只有排期的平台分布有：来自该平台账号方向里的节奏原文
   * （「每周 3 条」）。`null` = 方向还没定或节奏里没写条数 —— 界面只报实数，
   * 不编一个上限出来。
   */
  limit?: number | null;
}

/**
 * 从账号方向的节奏原文里读「每周几条」。
 *
 * `cadence` 是人 / Agent 写的自由文本（「每周 3 条，周二 / 四 / 六」），不是
 * 结构化字段，所以只认两种明确写法：带「每……周 + N + 条」或「N 条/周」。
 * 读不出来就返回 `null`，绝不猜 —— 猜错的上限会让读者以为「1/3 已满」。
 */
export function parseWeeklyCadence(text: string): number | null {
  const CN: Record<string, number> = {
    一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10,
  };
  const toNum = (raw: string): number | null => {
    if (/^\d+$/.test(raw)) return Number(raw);
    return CN[raw] ?? null;
  };
  const patterns = [
    /(?:每周|每星期|每礼拜|一周|周)\s*([0-9]+|[一二两三四五六七八九十])\s*(?:条|篇|期|个)/,
    /([0-9]+|[一二两三四五六七八九十])\s*(?:条|篇|期|个)\s*[/／]\s*(?:周|星期)/,
  ];
  for (const re of patterns) {
    const m = text.match(re);
    if (m) {
      const n = toNum(m[1]);
      if (n !== null && n > 0) return n;
    }
  }
  return null;
}

export interface OpsTopicRow {
  id: string;
  title: string;
  platform: SocialPlatformId;
  /** 副文本：切入角度，没有角度就用「为什么值得做」。 */
  sub: string;
  hotness: number | null;
  /** 人确认的成品形态。`null` = 还没开工。 */
  form: OpsContentForm | null;
  /** 人确认的画幅。`null` = 纯文字或还没开工。 */
  formAspect: OpsAspect | null;
  /** 宣传的 SKU（`OpsSku.id`）。`null` = 还没定 / 纯内容选题。 */
  skuId: string | null;
  /** SKU 当前名称。SKU 被删 / 找不到时为 `null`（`skuId` 可能仍留着旧值）。 */
  skuName: string | null;
  /** 选题状态。`idea` = 还没开工 —— 只有这一档给「开工」入口。 */
  status: OpsTopicStatus;
}

export interface OpsAssetRow {
  id: string;
  title: string;
  platform: SocialPlatformId;
  progress: number;
  /** 距上次更新的天数。 */
  idleDays: number;
  /** 这一行现在卡在哪一步：该收尾 / 待排期 / 已排某天 / 已就绪。 */
  state: OpsAssetRowState;
  /** `state === 'scheduled'` 时的投放时刻（ISO）；其余为 null。 */
  scheduledAt: string | null;
}

/**
 * 素材行的状态胶囊。
 *
 * 与分布条用的 `assetSlot` 分开：那个是「六档流程位置」，用于统计；
 * 这个是「这一行现在等人做什么」，用于列表。两者不能合并 —— 统计要
 * 覆盖 `published` / `unverified` / `failed`，而这一池只装未发布的素材，
 * 那几个状态永远不会出现在这里的行上。
 */
export type OpsAssetRowState = 'due' | 'unscheduled' | 'scheduled' | 'ready';

export interface OpsScheduleEntry {
  id: string;
  title: string;
  platform: SocialPlatformId;
  /** 投放时刻（ISO）。 */
  at: string;
}

export interface OpsScheduleDay {
  /** 本地日期 `YYYY-MM-DD`。 */
  date: string;
  assets: OpsScheduleEntry[];
  empty: boolean;
}

/**
 * 本周「该补的那个空档日」：今天及以后第一个空日；没有就 `null`。
 *
 * 不能退回去取更早的空日 —— 暗卡按钮写「补 12/28 的空档」，12/28 早已过去，
 * 点进去新建一条也排不到那天（改排今天，按钮文字就成了假话）。
 * 日历高亮（OpsCards）与暗卡 CTA（deriveScheduleView）共用本规则。
 */
export function pickTargetGapDate(days: readonly OpsScheduleDay[], todayKey: string): string | null {
  return days.find((day) => day.empty && day.date >= todayKey)?.date ?? null;
}

export interface OpsReviewRow {
  reviewId: string;
  assetId: string;
  title: string;
  platform: SocialPlatformId;
  /** 曝光量。`null` = 平台不给这个指标，不要当 0 读。 */
  impressions: number | null;
  /**
   * 点击率（%）= 播放 ÷ 曝光。派生量，不存台账 —— 台账只存原始数，
   * 存两份口径迟早对不上。曝光缺失或为 0 时同样是 `null`。
   */
  ctrPct: number | null;
  views: number;
  completionRate: number | null;
  /** 互动率（%）=（赞 + 评 + 转 + 藏）÷ 播放，一位小数；播放为 0 时 null。 */
  interactionRatePct: number | null;
  followers: number;
  /** 一条观众原话（复盘时留的评论样本）。空 = 没留样。 */
  commentSample: string;
}

/**
 * 深墨主角卡。四个域共用一张卡，换的是内容——每个域给「这一域此刻最该看的那条」。
 *
 * `title` 由派生侧查好一并给出：renderer 再拿 id 去数组里找一遍，等于把同一份
 * 查找写第二遍，且两处对「找不到时怎么办」的处理迟早不一致。
 */
export type OpsDarkCard =
  | {
      kind: 'topic';
      topicId: string | null;
      title: string | null;
      platform: SocialPlatformId | null;
      source: OpsTopicSource | null;
      hotness: number | null;
      idleDays: number | null;
    }
  | {
      kind: 'asset';
      assetId: string | null;
      title: string | null;
      platform: SocialPlatformId | null;
      progress: number | null;
      idleDays: number | null;
    }
  | {
      kind: 'schedule';
      assetId: string | null;
      title: string | null;
      platform: SocialPlatformId | null;
      at: string | null;
      /** 本周今天及以后第一个空档日（`YYYY-MM-DD`），规则见 `pickTargetGapDate`。有值 = 焦点卡的按钮是「补这天的空档」；`null` = 不出补档按钮。 */
      gapDate: string | null;
    }
  | {
      kind: 'review';
      topId: string | null;
      title: string | null;
      platform: SocialPlatformId | null;
      topViews: number | null;
      /** 领跑差距 = 第 1 名 − 第 2 名。不足两条时为 null。 */
      gap: number | null;
      /** 领先百分比 = 差距 ÷ 第 2 名。 */
      leadPct: number | null;
    }
  | {
      kind: 'direction';
      directionId: string | null;
      /** 定位；还没结构化时回落到人给的原话。 */
      title: string | null;
      platform: SocialPlatformId | null;
      /** 待确认修订的提议时刻。`null` = 没有修订在等。 */
      proposedAt: string | null;
      /** 距上次更新的天数。 */
      idleDays: number | null;
    };

export interface OpsTopicView {
  domain: 'topic';
  metrics: OpsMetric[];
  lead: { pending: number; fromHotspot: number; focusId: string | null };
  pool: OpsTopicRow[];
  dist: OpsDistBar[];
  dark: OpsDarkCard;
}

export interface OpsAssetView {
  domain: 'asset';
  metrics: OpsMetric[];
  lead: { producing: number; dueToday: number; blockedId: string | null };
  pool: OpsAssetRow[];
  dist: OpsDistBar[];
  dark: OpsDarkCard;
}

export interface OpsScheduleView {
  domain: 'schedule';
  metrics: OpsMetric[];
  lead: { thisWeek: number; emptyDays: number; nextId: string | null };
  pool: OpsScheduleDay[];
  dist: OpsDistBar[];
  dark: OpsDarkCard;
}

/** 趋势图的一天：按**发布日**聚合的播放量。 */
export interface OpsTrendPoint {
  /** 本地日期 `YYYY-MM-DD`。 */
  date: string;
  views: number;
}

/** 趋势图窗口天数。 */
export const OPS_TREND_DAYS = 15;

/** 建议卡最多放几条规则：新鲜的和过期的共用这三个名额。 */
const ADVICE_SLOTS = 3;

/** 复盘页「分平台表现」的一张平台卡：只按该平台最新复盘聚合，口径与全局一致。 */
export interface OpsReviewPlatform {
  platform: SocialPlatformId;
  /** 该平台的复盘条数（每条素材只取最新一次）。 */
  count: number;
  views: number;
  /** 占全部复盘播放的比例（0–100，一位小数）。 */
  sharePct: number;
  /** 互动率（%）=（赞 + 评 + 转 + 藏）÷ 播放，一位小数；播放为 0 时 null。 */
  interactionRatePct: number | null;
  /** 平均完播率（0–1，只对有值的取平均）；平台都没给时 null。 */
  completionRate: number | null;
  followers: number;
  /** 该平台播放最高的一条。 */
  best: OpsReviewRow;
  /** 该平台播放前 5 条（点平台卡筛选时排行列表用）。 */
  top: OpsReviewRow[];
  /** 该平台近 `OPS_TREND_DAYS` 天按发布日聚合的播放量。 */
  series: OpsTrendPoint[];
}

/** 跨平台互动率高/低对照；只有一个有互动率的平台时 high 与 low 相同。 */
export interface OpsReviewPlatformInsight {
  high: SocialPlatformId;
  low: SocialPlatformId;
  highPct: number;
  lowPct: number;
}

export interface OpsReviewView {
  domain: 'review';
  metrics: OpsMetric[];
  lead: { published: number; totalViews: number; bestId: string | null };
  pool: OpsReviewRow[];
  /** 按 `SOCIAL_PLATFORMS` 顺序，只含至少有 1 条复盘的平台。 */
  platforms: OpsReviewPlatform[];
  /** 有互动率的平台不足 2 个时只给那 1 个（high === low）；一个都没有时 null。 */
  platformInsight: OpsReviewPlatformInsight | null;
  dist: OpsDistBar[];
  /**
   * 近 `OPS_TREND_DAYS` 天按发布日聚合的播放量，缺数据的日子补 0。
   *
   * 口径是「这天发布的内容有多少播放」，不是「这天的播放量」——台账只有每条
   * 内容的累计播放，没有逐日曲线。写成「每日播放」会是假仪表盘。
   */
  series: OpsTrendPoint[];
  /**
   * 建议卡：沉淀下来的规则，按置信度降序。
   *
   * 建议不是渲染层现算的洞察——它读的是 `rules`，也就是上一轮复盘真的写下来的
   * 结论。没有规则就是空卡，不编。
   */
  advice: OpsRule[];
  /**
   * 依据已过期的规则，只填 `advice` 没用满的名额。
   *
   * 过期的规则**不能当建议用** —— 一条靠三周前的数据说出来的结论，被当成今天的
   * 观察去选题，比没有这条结论更糟。所以它们不进 `advice`（那一栏是「现在能照做
   * 的」）。但也不能静默消失：人得看见是哪几条过期了，才能决定去复盘重新验证。
   */
  expiredAdvice: OpsRule[];
  /** 依据已过期的规则总数（可能多于 `expiredAdvice` 里展示的）。 */
  staleRules: number;
  /** 有数据的日期区间，给列表副标题用。 */
  range: { from: string | null; to: string | null };
  /** 距最近一次复盘的天数；null = 一条复盘都没有。 */
  lastReviewDaysAgo: number | null;
  dark: OpsDarkCard;
}

export type OpsView =
  | OpsTopicView
  | OpsAssetView
  | OpsScheduleView
  | OpsReviewView
  | OpsDirectionView;

/* ── 方向域 ───────────────────────────────────────────────────── */

/**
 * 一个平台的方向行。
 *
 * `draft` 与「没有方向」是两件事：没有方向 = 这个账号还没被定义过（写一句原话
 * 就行）；`draft` = 有原话但还没结构化（点一次「交给 Agent 整理」）。
 */
export interface OpsDirectionRow {
  /**
   * 记录 id。`null` = 这个平台还没有方向记录 —— 账号在台账里出现过（有选题或
   * 素材），但没被定义过。这种行只能「写方向」，没有可采纳的修订。
   */
  id: string | null;
  platform: SocialPlatformId;
  brief: string;
  positioning: string;
  audience: string;
  pillars: string[];
  goal: string;
  cadence: string;
  contentTypes: OpsContentType[];
  status: OpsDirectionStatus;
  /** 有修订在等确认。 */
  hasProposal: boolean;
  /** 待确认的修订本身。采纳 / 驳回之前必须让人看到「改成这样」。 */
  proposal: OpsDirectionProposal | null;
  /** 修订的理由，列表副文本优先用它 —— 人此刻要判断的正是这次改动。 */
  proposalRationale: string | null;
  /** 距上次更新的天数。没有记录时为 null。 */
  idleDays: number | null;
}

export interface OpsDirectionView {
  domain: 'direction';
  metrics: OpsMetric[];
  lead: {
    /** 已生效的方向数。 */
    active: number;
    /** 有修订待确认的方向数。 */
    pending: number;
    /** 拿到焦点的那条（有修订的优先，其次最久没动的）。 */
    focusId: string | null;
  };
  pool: OpsDirectionRow[];
  finalize: OpsFinalizeRow[];
  dark: OpsDarkCard;
}

/**
 * 一个平台的定稿进度。
 *
 * 之前这张卡画的是「每平台有多少条已生效的方向」的分布条 —— 但方向是**一个
 * 平台一条**（store 的硬不变量），所以那个数永远是 0 或 1，条画出来是满的或
 * 空的，没有信息。真正要看的是「这个号走到哪一步了、卡在谁那儿、多久没动」。
 */
export type OpsFinalizeStage = 'none' | 'brief' | 'structured' | 'final';

export interface OpsFinalizeRow {
  platform: SocialPlatformId;
  /**
   * 走到哪一步：
   * - `none` —— 平台上还没有方向记录
   * - `brief` —— 有原话，Agent 还没结构化
   * - `structured` —— 有结构化产物，但还没定稿（status 不是 active）
   * - `final` —— 已定稿
   */
  stage: OpsFinalizeStage;
  /**
   * 有修订等确认。压在 stage 之上：一条已定稿的方向被 Agent 提了修订，它同时
   * 是「已定稿」和「有人在等你点头」。
   */
  pending: boolean;
  /** 距上次定稿几天。`null` = 没定过稿，或定过但没记下时刻（老记录）。 */
  finalizedDays: number | null;
  /** 距最后一次写几天。 */
  updatedDays: number | null;
  /** 距修订提议几天。 */
  proposedDays: number | null;
  /**
   * 最后一次写这条方向的是谁。`null` = 没记下（老记录）。
   *
   * 它跟 `updatedDays` 说的是同一件事的两面：那是「多久没动」，这是「谁动的」。
   */
  touchedBy: OpsActor | null;
  /**
   * 这一行**现在等谁**。`null` = 没人等（还没开始，或已经定稿且没人提修订）。
   *
   * 它跟 `touchedBy` 不是一回事：`touchedBy` 是历史（上次谁动的），这是当下
   * （该谁动）。两件事各说各的，混在一列里就变成「Agent 动过所以等 Agent」——
   * Agent 动过恰恰说明它已经干完了。
   */
  waitingOn: OpsActor | null;
}

/**
 * 这一行现在等谁。
 *
 * 判据是**台账里已有的事实**，不猜：
 * - 有修订在等 → 等**人**点头：采纳 / 驳回是人的动作，Agent 不能自己点头。
 * - 有原话、还没派过工 → 等**人**派：Agent 不知道有人让它干这个活，说「等
 *   Agent」就是在骗人（人以为不用管，方向就永远停在那儿）。
 * - 有原话、派过工 → 等**Agent** 整理。
 * - 半张方向（结构化了但没定稿）→ 等**Agent** 补齐。
 * - 已定稿且没人提修订 → 没人等。
 */
function waitingOnOf(
  stage: OpsFinalizeStage,
  hasProposal: boolean,
  dispatchedAt: string | null,
): OpsActor | null {
  if (stage === 'final') return hasProposal ? 'user' : null;
  if (stage === 'structured') return 'agent';
  if (stage === 'brief') return dispatchedAt ? 'agent' : 'user';
  return null;
}

export function deriveDirectionView(state: OpsState, now: Date): OpsDirectionView {
  const { directions } = state;
  const active = directions.filter((d) => d.status === 'active').length;
  // 真值判定而不是 `!== null`：台账里可能**根本没有** proposal 键（老文件、
  // 手改过的文件），`undefined !== null` 为真会把每一条方向都算成「有修订」，
  // 界面于是给每行都挂上采纳 / 驳回，点下去后端只能报「没有待确认的修订」。
  const pending = directions.filter((d) => Boolean(d.proposal)).length;

  const rows: OpsDirectionRow[] = directions.map((d) => ({
    id: d.id,
    platform: d.platform,
    brief: d.brief,
    positioning: d.positioning,
    audience: d.audience,
    pillars: d.pillars,
    goal: d.goal,
    cadence: d.cadence,
    contentTypes: d.contentTypes ?? [],
    status: d.status,
    hasProposal: Boolean(d.proposal),
    proposal: d.proposal ?? null,
    proposalRationale: d.proposal?.rationale ?? null,
    idleDays: idleDays(d.updatedAt, now),
  }));

  // 有内容但还没立方向的平台也要出现，否则「这个号没定义过」在界面里根本
  // 不可见 —— 而它恰恰是人最该处理的一行。平台清单从台账里已有的记录推，
  // 不另养一份。
  const covered = new Set(rows.map((row) => row.platform));
  const platformsInUse = new Set<SocialPlatformId>();
  for (const topic of state.topics) platformsInUse.add(topic.platform);
  for (const asset of state.assets) platformsInUse.add(asset.platform);
  for (const platform of [...platformsInUse].sort()) {
    if (covered.has(platform)) continue;
    rows.push({
      id: null,
      platform,
      brief: '',
      positioning: '',
      audience: '',
      pillars: [],
      goal: '',
      cadence: '',
      contentTypes: [],
      status: 'draft',
      hasProposal: false,
      proposal: null,
      proposalRationale: null,
      idleDays: null,
    });
  }

  // 排序：没定义过的先上（一步就能做完），其次有修订要点头的（在等人做事），
  // 最后是最久没动过的（越久越可能已经偏了）。
  const pool = [...rows].sort((a, b) => {
    const rank = (row: OpsDirectionRow) => {
      if (row.id === null) return 0;
      if (row.hasProposal) return 1;
      return 2;
    };
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    return (b.idleDays ?? 0) - (a.idleDays ?? 0);
  });

  // 焦点 = 有修订的那条（真等人动手），没有才轮到池子第一位。
  // 与 lead / 右栏焦点卡同一个口径 —— 三处说不同的人，用户得自己对一遍。
  const focus = pool.find((row) => row.hasProposal) ?? pool[0] ?? null;
  const focusSource = focus?.id ? directions.find((d) => d.id === focus.id) : undefined;

  // 定稿进度按**平台**列行，而且没定稿的平台也要占一行（空值行）。
  //
  // 之前这里数的是「每平台有多少条已生效的方向」，可方向是**一个平台一条**
  // （store 的硬不变量），那个数永远是 0 或 1 —— 条画出来不是满的就是空的，
  // 没有信息。真正能看的是「这个号走到哪一步、卡在谁那儿、多久没动」。
  //
  // 空值行不是凑数：它就是「这个号还没立方向」这件事本身，跟上面的方向列表
  // 逐行对得上。
  const usedPlatforms = new Set<SocialPlatformId>([
    ...directions.map((d) => d.platform),
    ...platformsInUse,
  ]);
  const platformRows = SOCIAL_PLATFORMS.map((p) => p.id).filter((id) => usedPlatforms.has(id));

  const finalize: OpsFinalizeRow[] = platformRows.map((platform) => {
    const d = directions.find((x) => x.platform === platform);
    if (!d) {
      return {
        platform,
        stage: 'none',
        pending: false,
        finalizedDays: null,
        updatedDays: null,
        proposedDays: null,
        touchedBy: null,
        waitingOn: null,
      };
    }
    const stage: OpsFinalizeStage =
      d.status === 'active' ? 'final' : d.positioning.trim() !== '' ? 'structured' : 'brief';
    const hasProposal = Boolean(d.proposal);
    return {
      platform,
      stage,
      pending: hasProposal,
      finalizedDays: daysSince(d.finalizedAt, now),
      updatedDays: daysSince(d.updatedAt, now),
      proposedDays: daysSince(d.proposal?.proposedAt, now),
      // `?? null` 而不是直接取值：老台账里可能**根本没有**这个键，前端拿到的是
      // `undefined` 而不是 `null`，而 `undefined !== null` 为真 —— 「没人动过」
      // 会被读成「有人动过」。
      touchedBy: d.lastTouchedBy ?? null,
      // 派工时刻同理：老台账里没这个键 = 还没派过。
      waitingOn: waitingOnOf(stage, hasProposal, d.dispatchedAt ?? null),
    };
  });

  return {
    domain: 'direction',
    metrics: [
      { key: 'ops.metric.direction.active', value: active, unit: 'count' },
      { key: 'ops.metric.direction.pending', value: pending, unit: 'count' },
      // 「覆盖平台」数的是**用到的平台**，不是方向记录数 —— 一个平台只有一条
      // 方向记录，两个数在这份台账里恰好相等，但口径不同：将来手动补进一条
      // 没选题没素材的平台方向时，它仍是「覆盖到的平台」。
      { key: 'ops.metric.direction.covered', value: platformRows.length, unit: 'count' },
    ],
    lead: { active, pending, focusId: focus?.id ?? null },
    pool,
    finalize,
    dark: {
      kind: 'direction',
      directionId: focus?.id ?? null,
      title: focus ? focus.positioning || focus.brief || null : null,
      platform: focus?.platform ?? null,
      proposedAt: focusSource?.proposal?.proposedAt ?? null,
      idleDays: focus?.idleDays ?? null,
    },
  };
}

const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * 素材在管线里的位置。`pending` / `scheduled` 由 `scheduledAt` 派生，不是存储
 * 状态；`in_draft_box` 是存储状态（`OpsAssetStatus`），单独成一档是因为它和
 * `unverified` / `published` 之间差的不是流程位置，而是「平台那边到哪一步了」：
 * 草稿箱里有了但还没见光。`unverified` 同样是存储状态，单独成一档是因为它和
 * `published` 之间差的不是流程位置，而是「有没有平台侧证据」——混在一起显示
 * 会让「提交了」看起来像「发出去了」。
 *
 * `failed` 是制作阶段失败（平台侧从未提交）。它排在 `draft` 之后而不是末尾：
 * 流程上它和草稿同属「还没准备好发」，只是原因是「做不成」而非「还没做」。
 */
export type OpsAssetSlot =
  | 'draft'
  | 'failed'
  | 'pending'
  | 'scheduled'
  | 'in_draft_box'
  | 'unverified'
  | 'published';

const TOPIC_SOURCE_ORDER: readonly OpsTopicSource[] = ['hotspot', 'benchmark', 'reflection', 'manual'];

const ASSET_SLOT_ORDER: readonly OpsAssetSlot[] = [
  'draft',
  'failed',
  'pending',
  'scheduled',
  'in_draft_box',
  'unverified',
  'published',
];

function parseDate(value: string | null | undefined): Date | null {
  if (!value) return null;
  const t = new Date(value);
  return Number.isNaN(t.getTime()) ? null : t;
}

function startOfLocalDay(d: Date): Date {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate());
}

/** 本周一 00:00（本地时区）。周一是一周的第一天。 */
export function startOfWeek(d: Date): Date {
  const day = startOfLocalDay(d);
  const dow = (day.getDay() + 6) % 7; // 周一 = 0
  day.setDate(day.getDate() - dow);
  return day;
}

function addDays(d: Date, days: number): Date {
  const next = new Date(d.getTime());
  next.setDate(next.getDate() + days);
  return next;
}

/** 本地日期键 `YYYY-MM-DD`。 */
export function localDateKey(d: Date): string {
  const y = d.getFullYear();
  const mo = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${mo}-${day}`;
}

function isInWeek(date: Date | null, weekStart: Date, weekEnd: Date): boolean {
  if (!date) return false;
  const t = date.getTime();
  return t >= weekStart.getTime() && t < weekEnd.getTime();
}

/** 距某个时刻过去了多少天（向下取整）。 */
export function idleDays(since: string, now: Date): number {
  const from = parseDate(since);
  if (!from) return 0;
  const diff = now.getTime() - from.getTime();
  if (diff <= 0) return 0;
  return Math.floor(diff / DAY_MS);
}

/**
 * 距某个时刻过去了多少天。**没有这个时刻就是 `null`**，不是 0。
 *
 * `idleDays` 把「没有 / 解析不了」都算成 0 天（它只回答「多久没动」，0 天就是
 * 今天动过）。这里不行：「上次定稿」没有这个时刻，界面要能说出「不知道」，
 * 0 天会被读成「今天定的稿」。
 */
function daysSince(since: string | null | undefined, now: Date): number | null {
  if (!since) return null;
  if (!parseDate(since)) return null;
  return idleDays(since, now);
}

interface DistEntry {
  key: string;
  value: number;
}

/**
 * 分布条。`pct` 是**占总数的份额**，不是相对最大值。
 *
 * 为什么不是相对最大值：那张卡叫「分布」，分布的定义是各部分加起来是全部。
 * 相对最大值编码的是**排名**（谁最多），它冒充分布 —— 四个来源各 1 条时，
 * 相对最大值给出四根满条，界面上读起来像「四个来源都是大头」，实际每个都
 * 只占四分之一。份额编码下同一组数据是四根 25%，加上就是 100%。
 *
 * 份额的分母是**榜上这些条的总和**（`distTotal`），不是整个台账 —— 分母必须
 * 等于被分的那堆东西，否则各条加起来不到 100%，份额就成了悬空的百分比。
 *
 * **收到的条目一条不落全进榜**，包括值为 0 的。留不留 0 值行由调用方定：
 * `countEntries` 先把没数到的维度滤掉（来源、状态这类「没发生就不该占行」）；
 * 方向域的「定稿进度」反过来**故意**留下 0 值行——「这个号还没立方向」本身
 * 就是要看见的一件事，滤掉就等于把没定义过的平台藏起来。
 */
function buildBars(kind: OpsDistKind, entries: DistEntry[]): OpsDistBar[] {
  const total = entries.reduce((sum, e) => sum + e.value, 0);
  return entries.map((e) => ({
    kind,
    key: e.key,
    value: e.value,
    pct: total > 0 ? Math.round((e.value / total) * 100) : 0,
  }));
}

/**
 * 一张分布卡的总 —— 份额的分母。
 *
 * 就是榜上各条之和：份额编码的诚实前提是「这些条加起来是全部」，所以分母
 * 必须是**被分的那堆条**。台账里被滤掉的条目（还没发生的来源、还没排的素材）
 * 不在这张卡的口径里，进了分母就成了另一个口径。
 */
export function distTotal(bars: OpsDistBar[]): number {
  return bars.reduce((sum, b) => sum + b.value, 0);
}

/** 按固定顺序数条数（来源、状态这类有流程含义的维度）。 */
function countEntries<T>(items: T[], keyOf: (item: T) => string, order: readonly string[]): DistEntry[] {
  const counts = new Map<string, number>();
  for (const item of items) {
    const key = keyOf(item);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return order
    .filter((key) => (counts.get(key) ?? 0) > 0)
    .map((key) => ({ key, value: counts.get(key) ?? 0 }));
}

/** 按值求和后从大到小排（平台这类排名维度）。 */
function sumEntries<T>(items: T[], keyOf: (item: T) => string, valueOf: (item: T) => number): DistEntry[] {
  const sums = new Map<string, number>();
  for (const item of items) {
    const key = keyOf(item);
    sums.set(key, (sums.get(key) ?? 0) + valueOf(item));
  }
  return [...sums.entries()]
    .filter(([, value]) => value > 0)
    .map(([key, value]) => ({ key, value }))
    .sort((a, b) => b.value - a.value);
}

/** 素材在管线里的位置。排期不是独立实体，是素材字段的投影。 */
export function assetSlot(asset: OpsAsset): OpsAssetSlot {
  if (asset.status === 'published') return 'published';
  if (asset.status === 'unverified') return 'unverified';
  if (asset.status === 'in_draft_box') return 'in_draft_box';
  // 必须排在兜底之前：否则失败件被当成草稿，混进「制作中」池。
  if (asset.status === 'failed') return 'failed';
  if (asset.status === 'ready') return asset.scheduledAt ? 'scheduled' : 'pending';
  return 'draft';
}

/**
 * 素材行的状态胶囊：这一行现在等人做什么。
 *
 * 与 `assetSlot` 分开 —— 那个回答「统计上它算哪一档」，这个回答「列表上它
 * 在等什么」。`draft` 且今天之前没动过的叫「该收尾」；`draft` 慢慢放着不说
 * 话的，用闲置天数提醒；`ready` 没排的是「待排期」；`ready` 排了的是
 * 「已排 MM/DD」。
 *
 * 顺序有讲究：`scheduledAt` 先判，因为排了期的素材进度可能还是 0
 * （先排期后开工是允许的），不能被「该收尾」抢走。
 */
function assetRowState(asset: OpsAsset, now: Date): OpsAssetRowState {
  if (asset.scheduledAt) return 'scheduled';
  if (asset.status === 'ready') return 'unscheduled';
  const updated = parseDate(asset.updatedAt);
  if (updated !== null && updated.getTime() < startOfLocalDay(now).getTime()) return 'due';
  return 'ready';
}

function topicPriority(a: OpsTopic, b: OpsTopic): number {
  const ha = a.hotness ?? -1;
  const hb = b.hotness ?? -1;
  if (ha !== hb) return hb - ha;
  return b.updatedAt.localeCompare(a.updatedAt);
}

export function deriveTopicView(state: OpsState, now: Date): OpsTopicView {
  // 选题池 = 还没产出、也没被放弃的选题。`planned` 留在池子里，因为它还在路上。
  const poolTopics = state.topics.filter((t) => t.status === 'idea' || t.status === 'planned');
  const pending = state.topics.filter((t) => t.status === 'idea').length;
  const produced = state.topics.filter((t) => t.status === 'produced').length;
  const fromHotspot = poolTopics.filter((t) => t.source === 'hotspot').length;

  const sorted = [...poolTopics].sort(topicPriority);
  const skuNames = new Map(state.skus.map((sku) => [sku.id, sku.name]));
  const pool: OpsTopicRow[] = sorted.map((t) => ({
    id: t.id,
    title: t.title,
    platform: t.platform,
    sub: t.angle || t.note,
    hotness: t.hotness,
    form: t.form ?? null,
    formAspect: t.formAspect ?? null,
    skuId: t.skuId ?? null,
    skuName: t.skuId ? (skuNames.get(t.skuId) ?? null) : null,
    status: t.status,
  }));

  const top = sorted[0] ?? null;

  return {
    domain: 'topic',
    metrics: [
      { key: 'ops.metric.topic.pending', value: pending, unit: 'count' },
      { key: 'ops.metric.topic.produced', value: produced, unit: 'count' },
      { key: 'ops.metric.topic.hotspot', value: fromHotspot, unit: 'count' },
    ],
    lead: { pending, fromHotspot, focusId: top?.id ?? null },
    pool,
    dist: buildBars('topicSource', countEntries(poolTopics, (t) => t.source, TOPIC_SOURCE_ORDER)),
    dark: {
      kind: 'topic',
      topicId: top?.id ?? null,
      title: top?.title ?? null,
      platform: top?.platform ?? null,
      source: top?.source ?? null,
      hotness: top?.hotness ?? null,
      idleDays: top ? idleDays(top.updatedAt, now) : null,
    },
  };
}

export function deriveAssetView(state: OpsState, now: Date): OpsAssetView {
  const weekStart = startOfWeek(now);
  const weekEnd = addDays(weekStart, 7);
  const todayStart = startOfLocalDay(now);

  const drafts = state.assets.filter((a) => a.status === 'draft');
  const producing = drafts.length;
  // 「今天该收尾」= 开工了但今天还没动过。用更新时间代理，state.json 不另存完成时间。
  const dueToday = drafts.filter((a) => {
    const updated = parseDate(a.updatedAt);
    return updated !== null && updated.getTime() < todayStart.getTime();
  }).length;

  // 白名单：只有真正推进到「可发 / 已发」才算完成。`draft` 没做完，`failed`
  // 做失败了 —— 两者都不算业绩，黑名单写法会把 `failed` 漏成「本周完成」。
  const doneStatuses: readonly OpsAsset['status'][] = [
    'ready',
    'in_draft_box',
    'published',
    'unverified',
  ];
  const doneThisWeek = state.assets.filter((a) => {
    if (!doneStatuses.includes(a.status)) return false;
    const updated = parseDate(a.updatedAt);
    return isInWeek(updated, weekStart, weekEnd);
  }).length;

  // 制作中的池子只放「还在做」的。`unverified` 不是在做——内容已经提交出去了，
  // 差的是核实，混进来会让「卡在 100% 好几天」看起来像制作停滞。
  // `failed` 也不是在做——做砸了，等的是人决定，不是等进度条。
  // `in_draft_box` 也不是在做 —— 内容已经交到平台草稿箱，等的是本人按群发，
  // 混进「制作中」会让人以为还要动进度条。
  // ponytail: 未核实 / 失败 / 草稿已建素材目前只在状态分布条与「待你处理」聚合视图可见；
  // 需要一个专门的角落时再加。
  const notPublished = state.assets.filter(
    (a) =>
      a.status !== 'published' &&
      a.status !== 'unverified' &&
      a.status !== 'failed' &&
      a.status !== 'in_draft_box',
  );
  // 三段排序 = 三件不同的事（设计稿 `mt.js:287`）：草稿等人动手、做完没排
  // 等人定日子、已排的谁都不等。两段（草稿 / 非草稿）会把「已排」和「待排期」
  // 混进同一段按滞留时长排，于是排进周五的素材压在待排期的前面 —— 列表读起来
  // 像「最急的在后面」。段内仍按滞留时长倒序：同一段里最久没动的先说话。
  const bucket = (x: OpsAsset) => (x.status === 'draft' ? 0 : x.scheduledAt ? 2 : 1);
  const pool: OpsAssetRow[] = [...notPublished]
    .sort((a, b) => {
      if (bucket(a) !== bucket(b)) return bucket(a) - bucket(b);
      return idleDays(b.updatedAt, now) - idleDays(a.updatedAt, now);
    })
    .map((a) => ({
      id: a.id,
      title: a.title,
      platform: a.platform,
      progress: a.progress,
      idleDays: idleDays(a.updatedAt, now),
      state: assetRowState(a, now),
      scheduledAt: a.scheduledAt,
    }));

  // 最该收尾 = 制作中、且停滞最久的那条。
  const stalled = [...drafts].sort(
    (a, b) => idleDays(b.updatedAt, now) - idleDays(a.updatedAt, now),
  )[0];

  const pendingSchedule = state.assets.filter((a) => assetSlot(a) === 'pending').length;

  return {
    domain: 'asset',
    metrics: [
      { key: 'ops.metric.asset.producing', value: producing, unit: 'count' },
      { key: 'ops.metric.asset.pendingSchedule', value: pendingSchedule, unit: 'count' },
      { key: 'ops.metric.asset.doneThisWeek', value: doneThisWeek, unit: 'count' },
    ],
    lead: { producing, dueToday, blockedId: stalled?.id ?? null },
    pool,
    dist: buildBars(
      'assetStatus',
      countEntries(state.assets, (a) => assetSlot(a), ASSET_SLOT_ORDER),
    ),
    dark: {
      kind: 'asset',
      assetId: stalled?.id ?? null,
      title: stalled?.title ?? null,
      platform: stalled?.platform ?? null,
      progress: stalled?.progress ?? null,
      idleDays: stalled ? idleDays(stalled.updatedAt, now) : null,
    },
  };
}

export function deriveScheduleView(state: OpsState, now: Date): OpsScheduleView {
  const weekStart = startOfWeek(now);
  const weekEnd = addDays(weekStart, 7);

  const scheduled = state.assets
    .map((asset) => ({ asset, at: parseDate(asset.scheduledAt) }))
    .filter((x): x is { asset: OpsAsset; at: Date } => x.at !== null);

  const inWeek = scheduled.filter((x) => isInWeek(x.at, weekStart, weekEnd));
  const upcomingInWeek = inWeek.filter((x) => x.at.getTime() >= now.getTime());

  const days: OpsScheduleDay[] = [];
  for (let i = 0; i < 7; i += 1) {
    const day = addDays(weekStart, i);
    const entries = inWeek
      .filter((x) => localDateKey(x.at) === localDateKey(day))
      .sort((a, b) => a.at.getTime() - b.at.getTime())
      .map((x) => ({
        id: x.asset.id,
        title: x.asset.title,
        platform: x.asset.platform,
        at: x.asset.scheduledAt as string,
      }));
    days.push({ date: localDateKey(day), assets: entries, empty: entries.length === 0 });
  }

  const emptyDays = days.filter((d) => d.empty).length;

  // 下一条 = 全量排期里最早的那条未到时间的素材（不限本周）。
  const next = scheduled
    .filter((x) => x.at.getTime() >= now.getTime())
    .sort((a, b) => a.at.getTime() - b.at.getTime())[0];

  const pendingSchedule = state.assets.filter((a) => assetSlot(a) === 'pending').length;

  // 每个平台的本周上限来自它 active 方向的节奏原文。没有方向的平台不设上限。
  const limits = new Map<string, number>();
  for (const d of state.directions) {
    if (d.status !== 'active') continue;
    const limit = parseWeeklyCadence(d.cadence);
    if (limit !== null) limits.set(d.platform, limit);
  }

  return {
    domain: 'schedule',
    metrics: [
      { key: 'ops.metric.schedule.thisWeek', value: upcomingInWeek.length, unit: 'count' },
      { key: 'ops.metric.schedule.pending', value: pendingSchedule, unit: 'count' },
      { key: 'ops.metric.schedule.emptyDays', value: emptyDays, unit: 'count' },
    ],
    lead: { thisWeek: inWeek.length, emptyDays, nextId: next?.asset.id ?? null },
    pool: days,
    dist: buildBars(
      'platform',
      sumEntries(
        inWeek.map((x) => x.asset),
        (a) => a.platform,
        () => 1,
      ),
    ).map((bar) => ({ ...bar, limit: limits.get(bar.key) ?? null })),
    dark: {
      kind: 'schedule',
      assetId: next?.asset.id ?? null,
      title: next?.asset.title ?? null,
      platform: next?.asset.platform ?? null,
      at: next?.asset.scheduledAt ?? null,
      // 空台账（一条素材都没有）不催补档：整个日历都是空的，「补某一天」没有意义。
      gapDate: state.assets.length === 0 ? null : pickTargetGapDate(days, localDateKey(now)),
    },
  };
}

/**
 * 每条素材只留**最新的一条**复盘。
 *
 * 同一条素材按 +24h / +72h / +7d 复盘三次，台账里就有三条 review（`ops add review`
 * 只按 id 找，不按 assetId 去重）。求和、去重样条数、算平台分布的时候，
 * 三条都算进去等于把同一条内容的 24 小时数据和 7 天数据叠加 —— 面板上的
 * 「总播放」按三倍虚高，「复盘过几条内容」也虚高。
 *
 * 留 `createdAt` 最晚的那条（定论档）。台账里三条都还在，曲线仍然看得见，
 * 只是派生的汇总不再把它们当三个样本。
 */
export function latestReviewsByAsset(reviews: OpsReview[]): OpsReview[] {
  const byAsset = new Map<string, OpsReview>();
  for (const review of reviews) {
    const key = review.assetId;
    const prev = byAsset.get(key);
    if (!prev || isLaterReview(review, prev)) byAsset.set(key, review);
  }
  return [...byAsset.values()];
}

function isLaterReview(a: OpsReview, b: OpsReview): boolean {
  const ta = parseDate(a.createdAt)?.getTime();
  const tb = parseDate(b.createdAt)?.getTime();
  if (ta !== tb) return (ta ?? -Infinity) > (tb ?? -Infinity);
  const pa = parseDate(a.publishedAt)?.getTime();
  const pb = parseDate(b.publishedAt)?.getTime();
  if (pa !== pb) return (pa ?? -Infinity) > (pb ?? -Infinity);
  return false;
}

export function deriveReviewView(state: OpsState, now: Date): OpsReviewView {
  // 每条素材只算最新那次采样 —— 见 `latestReviewsByAsset` 的注释。
  const reviews = latestReviewsByAsset(state.reviews);
  // 全部复盘都来自小红书时，这个聚合数是「总观看」不是「总播放」——
  // 小红书叫观看数（read_count）。混合平台保持中性的「总播放」。
  const allXhs = reviews.length > 0 && reviews.every((r) => r.platform === 'xiaohongshu');
  const totalViews = reviews.reduce((sum, r) => sum + r.metrics.views, 0);
  const totalInteractions = reviews.reduce(
    (sum, r) => sum + r.metrics.likes + r.metrics.comments + r.metrics.shares + r.metrics.saves,
    0,
  );

  // 完播率只按有值的算——平台不给这个指标时不能当 0 拉低均值。
  const rates = reviews
    .map((r) => r.metrics.completionRate)
    .filter((r): r is number => typeof r === 'number' && Number.isFinite(r));
  const completion =
    rates.length > 0 ? rates.reduce((sum, r) => sum + r, 0) / rates.length : null;

  const titleOf = (review: OpsReview): string =>
    state.assets.find((a) => a.id === review.assetId)?.title ?? '';

  const toRow = (r: OpsReview): OpsReviewRow => ({
    reviewId: r.id,
    assetId: r.assetId,
    title: titleOf(r),
    platform: r.platform,
    impressions: r.metrics.impressions,
    // 曝光为 null / 0 时不给 0%：0% 读起来像「一个都没点」，而事实是
    // 「没有曝光数，比值算不出来」。和 `completionRate` 的约定一致。
    ctrPct:
      r.metrics.impressions != null && r.metrics.impressions > 0
        ? (r.metrics.views / r.metrics.impressions) * 100
        : null,
    views: r.metrics.views,
    completionRate: r.metrics.completionRate,
    interactionRatePct:
      r.metrics.views > 0
        ? Math.round(
            ((r.metrics.likes + r.metrics.comments + r.metrics.shares + r.metrics.saves) /
              r.metrics.views) *
              1000,
          ) / 10
        : null,
    followers: r.metrics.followers,
    commentSample: r.commentSample ?? '',
  });

  const pool: OpsReviewRow[] = [...reviews]
    .sort((a, b) => b.metrics.views - a.metrics.views)
    .slice(0, 5)
    .map(toRow);

  const ranked = [...reviews].sort((a, b) => b.metrics.views - a.metrics.views);
  const top = ranked[0] ?? null;
  const second = ranked[1] ?? null;
  const gap = top && second ? top.metrics.views - second.metrics.views : null;
  const leadPct =
    gap !== null && second && second.metrics.views > 0
      ? Math.round((gap / second.metrics.views) * 100)
      : null;

  const publishedDates = reviews
    .map((r) => parseDate(r.publishedAt))
    .filter((d): d is Date => d !== null)
    .sort((a, b) => a.getTime() - b.getTime());
  const latest = publishedDates[publishedDates.length - 1] ?? null;

  const buildTrendSeries = (list: OpsReview[]): OpsTrendPoint[] => {
    const byDay = new Map<string, number>();
    for (const r of list) {
      const published = parseDate(r.publishedAt);
      if (!published) continue;
      const key = localDateKey(published);
      byDay.set(key, (byDay.get(key) ?? 0) + r.metrics.views);
    }
    const points: OpsTrendPoint[] = [];
    for (let i = OPS_TREND_DAYS - 1; i >= 0; i -= 1) {
      const key = localDateKey(addDays(startOfLocalDay(now), -i));
      points.push({ date: key, views: byDay.get(key) ?? 0 });
    }
    return points;
  };
  const series = buildTrendSeries(reviews);

  // 分平台聚合：平台顺序跟注册表走（卡片位置不随数据抖动），空平台不占卡。
  const platforms: OpsReviewPlatform[] = [];
  for (const spec of SOCIAL_PLATFORMS) {
    const list = reviews.filter((r) => r.platform === spec.id);
    if (list.length === 0) continue;
    const sorted = [...list].sort((a, b) => b.metrics.views - a.metrics.views);
    const views = list.reduce((sum, r) => sum + r.metrics.views, 0);
    const interactions = list.reduce(
      (sum, r) => sum + r.metrics.likes + r.metrics.comments + r.metrics.shares + r.metrics.saves,
      0,
    );
    const platRates = list
      .map((r) => r.metrics.completionRate)
      .filter((r): r is number => typeof r === 'number' && Number.isFinite(r));
    platforms.push({
      platform: spec.id,
      count: list.length,
      views,
      sharePct: totalViews > 0 ? Math.round((views / totalViews) * 1000) / 10 : 0,
      interactionRatePct:
        views > 0 ? Math.round((interactions / views) * 1000) / 10 : null,
      completionRate:
        platRates.length > 0 ? platRates.reduce((sum, r) => sum + r, 0) / platRates.length : null,
      followers: list.reduce((sum, r) => sum + (r.metrics.followers || 0), 0),
      best: toRow(sorted[0]),
      top: sorted.slice(0, 5).map(toRow),
      series: buildTrendSeries(list),
    });
  }
  const rated = platforms
    .filter(
      (p): p is OpsReviewPlatform & { interactionRatePct: number } =>
        p.interactionRatePct !== null,
    )
    .sort((a, b) => b.interactionRatePct - a.interactionRatePct);
  const platformInsight: OpsReviewPlatformInsight | null =
    rated.length > 0
      ? {
          high: rated[0].platform,
          low: rated[rated.length - 1].platform,
          highPct: rated[0].interactionRatePct,
          lowPct: rated[rated.length - 1].interactionRatePct,
        }
      : null;

  // 规则按「还能不能用」切成两摞，各自排好序。生效的先于待定，同档内按置信度
  // 降序。过期的那摞也用同一套排序 —— 它们是附注，但同样要让人一眼认出
  // 「哪条最该重验」。
  const rankThenConfidence = (a: OpsRule, b: OpsRule) => {
    const rank = (r: OpsRule) => (r.status === 'active' ? 0 : 1);
    if (rank(a) !== rank(b)) return rank(a) - rank(b);
    return b.confidence - a.confidence;
  };
  const freshRules: OpsRule[] = [];
  const expiredRules: OpsRule[] = [];
  for (const rule of state.rules) {
    (ruleFreshness(rule, now).freshness === 'stale' ? expiredRules : freshRules).push(rule);
  }
  freshRules.sort(rankThenConfidence);
  expiredRules.sort(rankThenConfidence);

  return {
    domain: 'review',
    metrics: [
      // 精确值，不是 compact：复盘的总播放/总互动是唯一需要「读到个位」的
      // 聚合数（判定哪条跑赢之前先看总量），`10.2万` 把 102,053 抹成一位小数。
      { key: allXhs ? 'ops.metric.review.viewsXhs' : 'ops.metric.review.views', value: totalViews, unit: 'count' },
      { key: 'ops.metric.review.interactions', value: totalInteractions, unit: 'count' },
      { key: 'ops.metric.review.completion', value: completion, unit: 'percent' },
    ],
    lead: { published: reviews.length, totalViews, bestId: top?.assetId ?? null },
    pool,
    platforms,
    platformInsight,
    dist: buildBars(
      'platform',
      sumEntries(reviews, (r) => r.platform, (r) => r.metrics.views),
    ),
    series,
    advice: freshRules.slice(0, ADVICE_SLOTS),
    // 过期规则只补新鲜规则没占满的名额：这张卡是「现在照做什么」，不能让
    // 已经不能用的把还能用挤下去。
    expiredAdvice: expiredRules.slice(0, Math.max(0, ADVICE_SLOTS - freshRules.length)),
    staleRules: expiredRules.length,
    range: {
      from: publishedDates[0] ? publishedDates[0].toISOString() : null,
      to: latest ? latest.toISOString() : null,
    },
    lastReviewDaysAgo: latest ? idleDays(latest.toISOString(), now) : null,
    dark: {
      kind: 'review',
      topId: top?.assetId ?? null,
      title: top ? titleOf(top) : null,
      platform: top?.platform ?? null,
      topViews: top?.metrics.views ?? null,
      gap,
      leadPct,
    },
  };
}

/* ── 运营轮次 ───────────────────────────────────────────────────── */

/**
 * 一轮走到了哪一段。
 *
 * **派生不存字段**：run 只存输入和结论，产出是 `topic.runId` 指回来的。存一份
 * `stage` 就有两份真相，而这两份必然会漂——比如人把素材删了，run 里还写着
 * 「已发布」。
 *
 * 顺序即流水线的实际推进顺序，`review` 之后不再有下一段。
 */
export const OPS_RUN_STEPS = [
  'topic',
  'asset',
  'schedule',
  'publish',
  'review',
] as const;

export type OpsRunStep = (typeof OPS_RUN_STEPS)[number];

export interface OpsRunOutputRow {
  topicId: string;
  topicTitle: string;
  topicStatus: OpsTopicStatus;
  /** 这条选题的素材（`asset.topicId` 反指）。`null` = 还没做。 */
  assetId: string | null;
  assetTitle: string | null;
  assetStatus: OpsAssetStatus | null;
  platform: SocialPlatformId | null;
  scheduledAt: string | null;
  /** 复盘 id。`null` = 还没复盘。 */
  reviewId: string | null;
}

export interface OpsRunView {
  run: OpsRun;
  /** 走到的最远一步。`null` = 一条选题都没产（这一轮纯看没做）。 */
  reached: OpsRunStep | null;
  /** 这一轮产出的选题，按台账顺序。 */
  outputs: OpsRunOutputRow[];
  /**
   * 落库的输入快照条数（每轮上限 5 条）。**不是扫了多少条** —— 全量扫榜不落库，
   * 这里只数留下来的那几条。文案写「记下 N 条」，别写成「看了 N 条」。
   */
  sourceCount: number;
  /** 采样时刻距今天数。`null` = 没记（老记录）。 */
  sampledDaysAgo: number | null;
}

/**
 * 从台账反推一轮走到哪。
 *
 * 一条选题都没有 = `null`，不是 `topic`：这一轮只看了没做，写 `topic` 会让人
 * 以为产出了一条选题草稿。素材 / 排期 / 发布 / 复盘逐级看**最远的那条**——
 * 一轮里有一条发出去过，这一轮就到过 `publish`，不管其它几条停在哪。
 */
export function deriveRunView(state: OpsState, run: OpsRun, now: Date): OpsRunView {
  const outputs: OpsRunOutputRow[] = [];
  let reached: OpsRunStep | null = null;

  // 一条素材复盘过多次时取最新那次 —— `find` 拿到的是台账里的第一条，
  // 也就是 24 小时档，那不是这条素材现在的成绩。
  const latestReviews = latestReviewsByAsset(state.reviews);

  const bump = (step: OpsRunStep) => {
    if (reached === null || OPS_RUN_STEPS.indexOf(step) > OPS_RUN_STEPS.indexOf(reached)) {
      reached = step;
    }
  };

  for (const topic of state.topics) {
    if (topic.runId !== run.id) continue;
    const asset = state.assets.find((a) => a.topicId === topic.id) ?? null;
    const review = asset ? (latestReviews.find((r) => r.assetId === asset.id) ?? null) : null;
    outputs.push({
      topicId: topic.id,
      topicTitle: topic.title,
      topicStatus: topic.status,
      assetId: asset?.id ?? null,
      assetTitle: asset?.title ?? null,
      assetStatus: asset?.status ?? null,
      platform: asset?.platform ?? null,
      scheduledAt: asset?.scheduledAt ?? null,
      reviewId: review?.id ?? null,
    });

    bump('topic');
    if (!asset) continue;
    bump('asset');
    if (asset.scheduledAt) bump('schedule');
    // 排期在 `scheduledAt`，发布在 `status`：定过时间不等于发过。`unverified`
    // 也算到过 publish —— 它是「提交过但没有回读证据」，比 `ready` 更远一步。
    if (asset.status === 'published' || asset.status === 'unverified') bump('publish');
    if (review) bump('review');
  }

  return {
    run,
    reached,
    outputs,
    sourceCount: run.sources.length,
    sampledDaysAgo: run.sampledAt ? idleDays(run.sampledAt, now) : null,
  };
}

/** 全部轮次，最新的在前。没有采样时刻的排最后。 */
export function deriveRunViewList(state: OpsState, now: Date): OpsRunView[] {
  return [...state.runs]
    .map((run) => deriveRunView(state, run, now))
    .sort((a, b) => {
      // **只用 `sampledAt`。** 回落 `createdAt` 会让「没记采样时刻」的老记录
      // 按建档时间排到最前，看起来比昨天那一轮还新 —— 而它的输入可能是三周
      // 前看到的。没采样时刻就是不可排序，统一压到底。
      const at = a.run.sampledAt;
      const bt = b.run.sampledAt;
      if (!at && !bt) return 0;
      if (!at) return 1;
      if (!bt) return -1;
      return bt.localeCompare(at);
    });
}

/**
 * 开新工作（新选题 / 新内容）前要看的那一轮：按 `createdAt` 最新的一轮。
 *
 * 只在它还没收尾（`conclusion` 与 `blockedOn` 都空）时返回它，否则返回 `null`。
 * 口径与 Rust `upsert_run` 的「上一轮没收尾不许叠新轮」一致——那边也是看
 * `createdAt` 最晚的那条，不看面板按 `sampledAt` 的展示顺序。
 */
export function latestUnfinishedRun(runs: OpsRun[]): OpsRun | null {
  // 带时区偏移的 ISO 字符串按字典序比会误判先后，统一按解析后的时刻比。
  const time = (iso: string) => {
    const ms = Date.parse(iso);
    return Number.isNaN(ms) ? 0 : ms;
  };
  const latest = runs.reduce<OpsRun | null>((best, run) => {
    if (!best) return run;
    return time(run.createdAt) > time(best.createdAt) ? run : best;
  }, null);
  if (!latest) return null;
  return latest.conclusion.trim() || latest.blockedOn.trim() ? null : latest;
}

/** 按域取视图。 */
export function deriveOpsView(state: OpsState, domain: OpsDomainId, now: Date): OpsView {
  switch (domain) {
    case 'direction':
      return deriveDirectionView(state, now);
    case 'topic':
      return deriveTopicView(state, now);
    case 'asset':
      return deriveAssetView(state, now);
    case 'schedule':
      return deriveScheduleView(state, now);
    case 'review':
      return deriveReviewView(state, now);
  }
}
