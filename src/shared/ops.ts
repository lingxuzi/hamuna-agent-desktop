/**
 * 运营视图的共享数据契约。
 *
 * **权威写者是 Rust 侧 `src-tauri/src/ops_store.rs`**——schema、校验、原子写
 * 都在那边。本文件给 renderer / CLI / sidecar 提供类型与枚举，不提供写路径。
 *
 * 枚举在这里再写一份，是因为 Rust 与 TypeScript 之间没有共享类型机制；
 * 两侧漂移的后果是「Rust 写出一个界面读不出来的状态值」。防线是 Rust 里的
 * `ops_enum_parity` 单测反向校对这份文件的枚举字面量——所以**改这里的状态值，
 * 必须同步改 Rust 的枚举**，否则那条单测会红。
 *
 * 落盘形态见 `docs/OPS-VIEW.md`，界面见 `docs/OPS-VIEW-UI.md`。
 */

import { canPublishTo } from './socialPlatforms';
import type {
  SocialMediaKind,
  SocialPlatformId,
  SocialPlatformSpec,
} from './socialPlatforms';

/** Sino（运营 Agent 模板）的模板 id。运营视图只对它创建的工作区可见。 */
export const SINO_TEMPLATE_ID = 'sino';
/** Base display name of the per-workspace KB auto-mounted for Sino workspaces. */
export const SINO_KB_BASE_NAME = 'Sino 运营知识库';

/** `ops/state.json` 的结构版本。 */
export const OPS_STATE_VERSION = 1;

/** 状态文件在工作区内的相对路径。 */
export const OPS_STATE_RELATIVE_PATH = 'ops/state.json';

/** 素材成品（封面 / 配图 / 视频 / 导出文案）在工作区内的相对目录。 */
export const OPS_ASSETS_RELATIVE_DIR = 'ops/assets';

/**
 * 物料（人投进来的原始文件）在工作区内的相对目录。
 *
 * 和 `ops/assets/` 分开放的理由见 {@link OpsMaterial}：物料没有状态机，
 * 混进 assets 会把「制作中 / 该收尾」这类指标灌水。
 */
export const OPS_MATERIALS_RELATIVE_DIR = 'ops/materials';

/**
 * 物料图片导入时的最长边上限（1080p 档：16:9 即 1920×1080，竖图 1080×1920）。
 *
 * 原图动辄 5000px 宽，解码一次几十 MB；入库前统一缩到这个上限，后续缩略图
 * 与 Agent 读图都不必再碰原始大图。只缩不放：本来就不超过上限的图片保留原样。
 */
export const OPS_MATERIAL_IMAGE_MAX_EDGE = 1920;

/**
 * 五个域。排期不是独立实体，是素材排期字段的投影。
 *
 * `direction`（方向）是唯一一个**按平台**而不是按记录排的域：一个平台一条，
 * 讲的是「这个账号写给谁、讲什么、要达成什么」。其余四域是流水线，方向是
 * 流水线的输入。
 */
export type OpsDomainId = 'topic' | 'asset' | 'schedule' | 'review' | 'direction';

export const OPS_DOMAIN_IDS: readonly OpsDomainId[] = [
  'direction',
  'topic',
  'asset',
  'schedule',
  'review',
];

/** 台账记录类型。写入 / 删除时用来指明是哪一类。 */
export type OpsItemKind =
  | 'topic'
  | 'asset'
  | 'review'
  | 'rule'
  | 'style'
  | 'direction'
  | 'account'
  | 'clue'
  | 'hit'
  | 'benchmark'
  | 'material'
  | 'sku'
  | 'run'
  | 'settings';

export const OPS_ITEM_KINDS: readonly OpsItemKind[] = [
  'topic',
  'asset',
  'review',
  'rule',
  'style',
  'direction',
  'account',
  'clue',
  'hit',
  'benchmark',
  'material',
  'sku',
  'run',
  'settings',
];

/** 选题状态：想法 → 排进制作 → 已产出。 */
export type OpsTopicStatus = 'idea' | 'planned' | 'produced' | 'dropped';

export const OPS_TOPIC_STATUSES: readonly OpsTopicStatus[] = ['idea', 'planned', 'produced', 'dropped'];

/** 选题来源：热点 / 对标 / 手动 / 复盘回流。 */
export type OpsTopicSource = 'hotspot' | 'benchmark' | 'manual' | 'reflection';

export const OPS_TOPIC_SOURCES: readonly OpsTopicSource[] = [
  'hotspot',
  'benchmark',
  'manual',
  'reflection',
];

/**
 * 一条来源线索指向**什么东西**。
 *
 * 只有三种，因为只有这三种判得出来。「这是不是热榜条目」不是 URL 的性质 ——
 * 同一个作品链接既可能来自热榜也可能来自对标拆解，那是 `source` 管的事。
 *
 * 必须与 Rust `OpsSourceRefKind` 逐项一致（`scripts/` 下有 parity 测试钉住）。
 */
export type OpsSourceRefKind = 'work' | 'profile' | 'other';

export const OPS_SOURCE_REF_KINDS: readonly OpsSourceRefKind[] = ['work', 'profile', 'other'];

/** 一条来源线索：平台上的某个作品，或某个账号主页。 */
export interface OpsSourceRef {
  url: string;
  /** 由 store 派生，见 [`OPS_SOURCE_REF_KINDS`]。 */
  kind: OpsSourceRefKind;
}

/**
 * 内容形态：人确认选题后，要做出来的成品长什么样。
 *
 * **为什么不是 `SocialMediaKind`**：那是**发布侧**口径（「这个平台收哪种
 * 媒体」，七个平台清一色 `image-text`）；这里是**制作侧**口径（「我们要做
 * 什么」）。纯图片没有正文，不是 image-text；纯文字在多数平台也不是
 * article。把两个口径混成一个字段，「平台能不能发」就会污染「我们要做什么」，
 * 反过来也一样。
 *
 * 两个视频形态分列而不是「video + 一个来源字段」：分列没有非法组合
 * （video 不带来源），也不用在每个读它的地方补一次默认值判断。
 */
export type OpsContentForm =
  | 'image_text'
  | 'text_only'
  | 'image_only'
  | 'video_clip'
  | 'video_aigc'
  | 'video_oral';

export const OPS_CONTENT_FORMS: readonly OpsContentForm[] = [
  'image_text',
  'text_only',
  'image_only',
  'video_clip',
  'video_aigc',
  'video_oral',
];

/**
 * 内容体裁（content type）——「这条内容是什么类型的片子 / 笔记」。
 *
 * 与三个相邻概念严格分开：
 * - `OpsContentForm`（form）：生产通道 / 花不花钱（`video_oral` 用 wallstreet-explainer 渲染）。
 * - `pillar`：长期栏目名（如「装备实测」），是内容支柱，不是体裁。
 * - 60/25/15：起号期实验线配比，也不是体裁。
 *
 * 体裁偏好存在 `OpsDirection.contentTypes`（每平台 1–4 个有序偏好，越前越主做）；
 * 选题 `OpsTopic.contentType` 标这一条属于哪种体裁；制作端按体裁选结构骨架。
 * slug 用 snake_case 与 `OpsContentForm` 保持一致。
 */
export type OpsContentType =
  | 'oral_explainer'
  | 'review_compare'
  | 'avoid_pitfalls'
  | 'tutorial'
  | 'news_explainer'
  | 'drama_skit'
  | 'product_seeding'
  | 'list_roundup'
  | 'vlog_story'
  | 'qa_opinion';

export const OPS_CONTENT_TYPES: readonly OpsContentType[] = [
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

export function isOpsContentType(value: unknown): value is OpsContentType {
  return typeof value === 'string' && (OPS_CONTENT_TYPES as readonly string[]).includes(value);
}

/**
 * 画幅。
 *
 * 存在的理由是**画幅硬门**：付费生成前必须由人定死横竖，不能从平台默认值
 * 默默推断——猜错一次就是白花的钱、废掉一轮素材。人面板上点一次，
 * Agent 就不用中途停下来问，生成过程全程无人值守。
 */
export type OpsAspect = '9:16' | '1:1' | '16:9';

export const OPS_ASPECTS: readonly OpsAspect[] = ['9:16', '1:1', '16:9'];

/**
 * 一种成品形态能走哪几条发布通道。
 *
 * 两个轴本来就说两件事：`OpsContentForm` 是「做什么」，`SocialMediaKind` 是
 * 「平台收什么」。不映射的后果是**做完才发现发不出去**——纯文字排到知乎
 * （只收 `article`）看起来天经地义，但它的 `scheduledAt` 写了、文案写完了，
 * 发布时才卡在形态上。
 *
 * 是**一组**而不是一个值，因为纯文字本来就有两条路：抖音 / 小红书的正文框
 * 走 `image-text`（不配图也发得出去），知乎 / 公众号走 `article`。映射成一
 * 个值就会把其中一半的平台错拦。
 *
 * 有损的地方（故意有损）：
 * - `image_only` → `image-text`：图文本来就允许不写字，平台没有单独的纯图通道。
 * - 三个视频形态都 → `video`：剪辑 / AIGC / 口播讲解只差画面从哪来，平台侧是同一种媒体。
 * - `image_text` **不**走 `article`：带封面配图的图文在只收文章的平台上是另一种
 *   产物，不能为了「都能发」把它放宽。
 */
export function mediaKindsForForm(form: OpsContentForm): readonly SocialMediaKind[] {
  switch (form) {
    case 'image_text':
    case 'image_only':
      return ['image-text'];
    case 'text_only':
      return ['image-text', 'article'];
    case 'video_clip':
    case 'video_aigc':
    case 'video_oral':
      return ['video'];
  }
}

/**
 * 做出来的这条，这个平台收不收。
 *
 * 排期阶段就该问这一句：形态和平台对不上时，白做一轮比晚一天发更贵。
 */
export function canPublishFormTo(spec: SocialPlatformSpec, form: OpsContentForm): boolean {
  return mediaKindsForForm(form).some((kind) => canPublishTo(spec, kind));
}

/**
 * Sino 每个平台只做的形态（内容口径），比平台能力更窄。
 *
 * 2026-12-19 用户拍板：抖音 / 快手 / 视频号 / B站只做视频；小红书 / 公众号只做图文；
 * 知乎做纯文本或图文。视频三档（2026-12-28 起加 `video_oral` 口播讲解）的选法见
 * platform-profiles.md / ops-produce。
 * 平台能力仍在 `SOCIAL_PLATFORM_SPECS.mediaKinds`；这里只在「开工」时挡掉不做的形态，
 * 免得生成完才发现这个号根本不做这个平台的那一档。
 */
export const OPS_PLATFORM_FORMS: Record<SocialPlatformId, readonly OpsContentForm[]> = {
  douyin: ['video_clip', 'video_aigc', 'video_oral'],
  xiaohongshu: ['image_text'],
  kuaishou: ['video_clip', 'video_aigc', 'video_oral'],
  'weixin-channels': ['video_clip', 'video_aigc', 'video_oral'],
  bilibili: ['video_clip', 'video_aigc', 'video_oral'],
  zhihu: ['text_only', 'image_text'],
  'wechat-mp': ['image_text'],
};

/** 这个平台「我们做」且「平台收」的形态。开工面板只从这里选。 */
export function allowedFormsForPlatform(spec: SocialPlatformSpec): OpsContentForm[] {
  return OPS_PLATFORM_FORMS[spec.id].filter((form) => canPublishFormTo(spec, form));
}

/**
 * 素材状态：草稿 → 定稿 →（平台草稿已建 →）（已投放 | 未核实）。
 *
 * `in_draft_box` = 平台草稿箱里已经有这条内容的草稿（回读草稿箱确认过），
 * 但**还没群发 / 发表**。微信公众号是唯一走这一态的路径：Agent 只能存草稿，
 * 群发留给本人（见 `ops-publish/references/wechat-mp-publish.md`）。
 * 它和 `ready` 的区别是「内容已经交到平台上了，只是等人按群发」，和
 * `published` 的区别是「还没见光」。
 *
 * `unverified` = 已经点过提交，但**没有平台侧证据**证明它真的发出去了。
 * 它和 `published` 的区别就是这一条证据：`published` 只由发布后的回读
 * （到创作者后台的作品列表里找到这条）置位。界面上两者必须视觉可分——
 * 把「提交了」显示成「发出去了」是这套自动化里唯一不可逆的谎。
 *
 * `failed` 只覆盖**制作/生成阶段**：平台侧从未有过任何提交，没有对外副作用，
 * 标失败安全。**发布阶段的失败不写 `failed`**（见 `05-OPS.md` 的阶段分流）。
 */
export type OpsAssetStatus =
  | 'draft'
  | 'ready'
  | 'in_draft_box'
  | 'published'
  | 'unverified'
  | 'failed';

export const OPS_ASSET_STATUSES: readonly OpsAssetStatus[] = [
  'draft',
  'ready',
  'in_draft_box',
  'published',
  'unverified',
  'failed',
];

/** 规则状态：提议 → 生效。 */
export type OpsRuleStatus = 'proposed' | 'active';

export const OPS_RULE_STATUSES: readonly OpsRuleStatus[] = ['proposed', 'active'];

/**
 * 规则来源：反思 / 手动 / 对话 / 对标拆解。
 *
 * `benchmark` 单独一档，因为它在台账里的**权重**不同：它描述的是**对手**
 * 在做什么，不是我们该照抄的。选题读规则时不能把它当筛选条件用 ——
 * 复盘验证过（`status` 转 `active`）之后才是我们的规律。
 */
export type OpsRuleSource = 'reflection' | 'manual' | 'dialog' | 'benchmark';

export const OPS_RULE_SOURCES: readonly OpsRuleSource[] = [
  'reflection',
  'manual',
  'dialog',
  'benchmark',
];

/**
 * 规则的证据性质：这条结论**凭什么**这么说。
 *
 * `confidence` 是强度（0–1 的浮点），回答「多可信」；这个回答「凭的是什么」。
 * 两者不能互相替代：一个 0.9 的推断仍然是推断——只给强度，界面上分不出
 * 「核实过的 0.5」和「推出来的 0.9」哪个更该当依据。
 *
 * - `verified` — 平台侧数据或回读核实过。
 * - `author_report` — 人（或作者）自己说的，没有独立核实。
 * - `inference` — 从已有数据推断出来的，合理但没有直接对照。
 * - `unresolved` — 还没有结论。
 *
 * 旧记录没有这个键时落 `unresolved`：不替旧结论补证据。
 */
export type OpsRuleBasis = 'verified' | 'author_report' | 'inference' | 'unresolved';

export const OPS_RULE_BASES: readonly OpsRuleBasis[] = [
  'verified',
  'author_report',
  'inference',
  'unresolved',
];

function isOneOf<T extends string>(value: unknown, allowed: readonly T[]): value is T {
  return typeof value === 'string' && (allowed as readonly string[]).includes(value);
}

export const isOpsTopicStatus = (value: unknown): value is OpsTopicStatus =>
  isOneOf(value, OPS_TOPIC_STATUSES);

export const isOpsTopicSource = (value: unknown): value is OpsTopicSource =>
  isOneOf(value, OPS_TOPIC_SOURCES);

export const isOpsContentForm = (value: unknown): value is OpsContentForm =>
  isOneOf(value, OPS_CONTENT_FORMS);

export const isOpsAspect = (value: unknown): value is OpsAspect =>
  isOneOf(value, OPS_ASPECTS);

export const isOpsAssetStatus = (value: unknown): value is OpsAssetStatus =>
  isOneOf(value, OPS_ASSET_STATUSES);

export const isOpsRuleStatus = (value: unknown): value is OpsRuleStatus =>
  isOneOf(value, OPS_RULE_STATUSES);

export const isOpsRuleSource = (value: unknown): value is OpsRuleSource =>
  isOneOf(value, OPS_RULE_SOURCES);

export const isOpsRuleBasis = (value: unknown): value is OpsRuleBasis =>
  isOneOf(value, OPS_RULE_BASES);

export const isOpsDirectionStatus = (value: unknown): value is OpsDirectionStatus =>
  isOneOf(value, OPS_DIRECTION_STATUSES);

export const isOpsLoginState = (value: unknown): value is OpsLoginState =>
  isOneOf(value, OPS_LOGIN_STATES);

export const isOpsClueIntent = (value: unknown): value is OpsClueIntent =>
  isOneOf(value, OPS_CLUE_INTENTS);

export const isOpsClueStatus = (value: unknown): value is OpsClueStatus =>
  isOneOf(value, OPS_CLUE_STATUSES);

export const isOpsBenchmarkSource = (value: unknown): value is OpsBenchmarkSource =>
  isOneOf(value, OPS_BENCHMARK_SOURCES);

/** 一条选题：值得做成什么，还不含成品。 */
export interface OpsTopic {
  id: string;
  title: string;
  /** 为什么值得做。 */
  note: string;
  /** 切入角度。 */
  angle: string;
  platform: SocialPlatformId;
  /**
   * 这条选题是哪一轮运营产出的（`OpsRun.id`）。
   *
   * `null` = 老记录或临时起意。**从子项反指**，不在 run 里存 topic id 列表：
   * 一个 topic 只属于一轮，一轮可以产 0..n 条，反指只存一处。
   */
  runId?: string | null;
  /**
   * 这条选题要宣传的 SKU（`OpsSku.id`）。
   *
   * `null` = 还没定 / 纯内容选题。反指：SKU 删除时 store 会清空这里。
   */
  skuId?: string | null;
  tags: string[];
  status: OpsTopicStatus;
  source: OpsTopicSource;
  /**
   * 热点 / 对标的来源线索。
   *
   * `kind` 由 Rust store 从 URL 派生（[`OPS_SOURCE_REF_KINDS`]），**写者传什么都
   * 会被重算**。所以不要在这里「修正」kind，改了也不会落盘。
   */
  sourceRefs: OpsSourceRef[];
  /**
   * 参考内容的播放量。`null` = 没有可比的参考内容，界面显示「—」而不是 0。
   */
  hotness: number | null;
  /**
   * 人确认的成品形态。`null` = 还没开工。
   *
   * 这个字段同时是**付费生成的授权凭据**：它在「人点了开工」那一刻写下，
   * 写它的是人不是 Agent。没有它，Agent 无法区分「人要求出视频」和
   * 「我自己觉得出视频更好」——而这两者的钱不是一回事。
   *
   * 可选：旧记录里没有这个键（Rust 侧 `#[serde(default)]`）。
   */
  form?: OpsContentForm | null;
  /**
   * 人确认的画幅。`null` = 纯文字（没有画面）或还没开工。
   */
  formAspect?: OpsAspect | null;
  /**
   * 这条选题的体裁（内容类型）。Agent 新建选题必填，且须在该平台方向
   * `contentTypes` 非空时属于它；`form` 由人定（花不花钱），`contentType` 不是授权凭据。
   * 可选：旧记录没有（Rust 侧 `#[serde(default)]`）。
   */
  contentType?: OpsContentType | null;
  createdAt: string;
  updatedAt: string;
}

/** 一段分镜。 */
export interface OpsShot {
  no: number;
  visual: string;
  voice: string;
  seconds: number;
}

/** 一条素材：正文 + 封面 + 配图（+ 分镜），到「可以直接投放」为止。 */
export interface OpsAsset {
  id: string;
  /**
   * 素材来自哪条选题。`null` = 手动导入的稿件，不挂选题——导入的素材是常见
   * 起点，不该被迫先建一条选题才能记。
   */
  topicId: string | null;
  title: string;
  /** 正文 / 脚本。 */
  body: string;
  /**
   * 这条内容要宣传的产品 / 服务。空 = 纯内容，不带转化。
   *
   * **为什么挂在素材上而不是选题上**：选题的 `angle` 是「从哪个角度切」，
   * 而产品和转化目标是这条内容最终要对齐的东西——同一条选题换个产品就是
   * 另一条内容。两边都放等于同一个字符串有两个权威，迟早不一致。
   */
  product: string;
  /** 期望观众做的动作（关注 / 进店 / 领券…）。和 `product` 一起构成 CTA 的锚。 */
  cta: string;
  /**
   * 原始物料在工作区里的位置，如 `ops/assets/imported/2026-11-15/折叠桌批次/`。
   *
   * **为什么需要它**：入库时人是丢一批原件进来的（产品图 + 卖点说明 + 禁用词），
   * 素材字段放的是成品。做稿子时得回原件看卖点，没有这个指针就只能靠记忆猜——
   * 而记忆活不过一轮对话。落在账本里，跨会话、跨心跳都还在。
   */
  sourceRef: string | null;
  /** 工作区内的相对路径，如 `ops/assets/cover.png`。 */
  cover: string | null;
  images: string[];
  /**
   * 视频文件在工作区内的相对路径，如 `ops/assets/clip.mp4`。
   *
   * `null` = 这条素材不是视频形态。视频和图片是**两种产物**，塞进同一个
   * `images` 列表会让「有几张图」这种计数在有视频时失去意义。
   *
   * 可选：旧记录里没有这个键（Rust 侧 `#[serde(default)]`）。
   */
  video?: string | null;
  shots: OpsShot[];
  /**
   * 降级说明：这条素材**没有**按选题要求的形态做出来时，写清原因。
   *
   * 例：「视频生成返回余额不足，已降级为图文」。空 = 按要求做出来了。
   * 有这个字段的理由是——降级本身必须看得见：素材卡上摆着一条图文，
   * 而选题要的是视频，中间那次降级不写下来就等于没发生过。
   *
   * 可选：旧记录里没有这个键（Rust 侧 `#[serde(default)]`）。
   */
  downgradeNote?: string | null;
  /**
   * 这条成品是干什么用的 / 适合什么场景。空 = 还不知道。
   *
   * 和物料的 `note` 回答不同问题：物料那里问「这个文件是什么」，这里问
   * 「这条成品拿去怎么用」。字段名故意对齐，让下游只记一套。
   */
  note?: string;
  /** `note` 是谁写的 —— 口径同 {@link OpsMaterial.noteSource}。 */
  noteSource?: OpsActor | null;
  platform: SocialPlatformId;
  /** 排期时间。`null` = 未排期。 */
  scheduledAt: string | null;
  status: OpsAssetStatus;
  publishedAt: string | null;
  /**
   * 平台侧的作品 id。发布后回读（在创作者后台的作品列表里匹配到这一条）才
   * 填得出来，所以 `null` 是常态：提交了但没核实，就还没有它。
   */
  platformWorkId: string | null;
  /** 制作完成度 0–100。Agent 每次改素材更新一次。 */
  progress: number;
  /**
   * 发布前的「一句话押注」：这条发出去之后会怎样、凭什么。
   *
   * **必须在置 `ready` 之前写下，发布后冻结。** 没有它，复盘看到的永远是
   * 「事后解释」，规则置信度也没法对账。Rust store 在置 `ready` 时拒绝空值，
   * 在 `in_draft_box` / `published` / `unverified` 之后拒绝修改。
   */
  prediction: string;
  createdAt: string;
  updatedAt: string;
}

/** 一条素材的表现数据。 */
export interface OpsReviewMetrics {
  /**
   * 曝光量：平台把这条内容推给了多少次。`null` = 平台不给这个指标。
   *
   * 和 `views` 是两个口径：曝光是推出去，播放是点进来看。两者之比就是封面点击率，
   * 复盘靠它把「没给量」和「给了量但没人点」分开。
   */
  impressions: number | null;
  views: number;
  likes: number;
  comments: number;
  shares: number;
  saves: number;
  followers: number;
  /** 完播率 0–1。`null` = 平台不给这个指标。 */
  completionRate: number | null;
}

/**
 * 发布前押注的复盘对账结果。
 *
 * - `hit` — 数据兑现了押注。
 * - `partial` — 方向对或部分兑现，量级 / 程度没到。
 * - `miss` — 没兑现。
 */
export type OpsPredictionVerdict = 'hit' | 'partial' | 'miss';

export const OPS_PREDICTION_VERDICTS: readonly OpsPredictionVerdict[] = [
  'hit',
  'partial',
  'miss',
];

export const isOpsPredictionVerdict = (value: unknown): value is OpsPredictionVerdict =>
  isOneOf(value, OPS_PREDICTION_VERDICTS);

/** 一条复盘：已投放素材的表现 + 人工结论。 */
export interface OpsReview {
  id: string;
  assetId: string;
  platform: SocialPlatformId;
  publishedAt: string;
  metrics: OpsReviewMetrics;
  note: string;
  /**
   * 一条观众原话。
   *
   * 复盘结论的证据常常就是这一句：「多少人问价」要有原话才算证据，光有
   * 一个数字下次谁也复核不了。留**原文**，不改写——改写过的评论没法拿去回看。
   * 空 = 这次没留样。
   */
  commentSample?: string;
  /**
   * 这条复盘对发布前押注的对账结果。空 = 还没对账 / 这条不是定论复盘。
   * 在定论（+7d）那条复盘上写，和 `asset.prediction` 一起构成绩效证据。
   */
  predictionVerdict?: OpsPredictionVerdict | null;
  createdAt: string;
}

/** 规则卡下方的对照条。 */
export interface OpsEvidenceBar {
  name: string;
  /** 展示值，如 `1.8×`。 */
  val: string;
  /** 条长 0–100。 */
  pct: number;
  /** 次要项（对照组）。 */
  mut?: boolean;
}

/** 一条沉淀下来的规则，反哺选题与制作。 */
export interface OpsRule {
  id: string;
  name: string;
  rule: string;
  source: OpsRuleSource;
  status: OpsRuleStatus;
  confidence: number;
  /** 证据性质。强度之外的另一半：这条结论凭什么这么说。 */
  basis: OpsRuleBasis;
  /**
   * 样本量。这条结论基于多少个样本 —— `confidence` 的分母。
   *
   * 没有它，`confidence` 是自说自话：谁也不知道这条 0.7 是看了 3 条还是 30 条。
   */
  sampledCount?: number;
  /**
   * 这条结论的依据是在什么时刻采到的（ISO）。
   *
   * 样本量说「看了多少」，这个说「什么时候看的」。少了它，结论会一直是结论
   * —— 半个月前那批数据说的话，被当成今天的观察继续继承下去。
   */
  sampledAt?: string;
  evidence: string;
  /**
   * 这条结论还缺什么。空 = 什么都不缺。
   *
   * 「我没看到什么」原来只在上下文里，下一轮就蒸发了。写进台账，它才是一等公民。
   */
  gaps?: string[];
  /**
   * 对照条。**由反思侧算好存下**，前端只渲染——按属性分组跨内容求均值是
   * 一台分析引擎，放在渲染层算等于把业务逻辑塞进组件里。
   */
  evidenceBars?: OpsEvidenceBar[];
  createdAt: string;
}

/**
 * 一条运营方向：**一个平台一条**。
 *
 * 分工不对称，这是这张卡存在的全部理由：
 * - `brief` 是人写的原话，可以很模糊（「想让人记住我们是懂露营装备的」）。
 * - `positioning` / `audience` / `pillars` / `goal` / `cadence` 是 Agent 把这句
 *   模糊的话结构化出来的产物，人只在采纳修订时点头。
 *
 * 没有 `brief` 的方向是凭空编的，没有结构化字段的方向是不能执行的。两者都
 * 允许暂时缺失（`status: 'draft'`），但只有 `active` 的方向才算「定下来了」。
 */
export interface OpsDirection {
  id: string;
  platform: SocialPlatformId;
  /** 人给的原话。可以很模糊 —— 结构化是 Agent 的活。 */
  brief: string;
  /** 这个账号一句话定位。空 = 还没结构化。 */
  positioning: string;
  /** 写给谁看。 */
  audience: string;
  /** 内容支柱：反复讲的几件事。选题从这里长出来。 */
  pillars: string[];
  /** 要达成什么（涨粉 / 转化 / 品牌认知…）。 */
  goal: string;
  /** 节奏，如「每周 3 条，周二 / 四 / 六」。 */
  cadence: string;
  /**
   * 内容类型（体裁）偏好：1–4 个有序 slug，越前越主做。
   * `draft` 可空；转成 `active` 必须非空（冷启动逐平台 grilling 拍板）。
   */
  contentTypes: OpsContentType[];
  /** `draft` = 还没结构化，`active` = 定下来了。 */
  status: OpsDirectionStatus;
  /**
   * Agent 提请的修订。**嵌套在记录里而不是第二条记录**：采纳修订必须是
   * 一次原子操作（写新值 + 清 proposal），拆成两条记录就要靠跨记录的不变量
   * 保证「每平台只有一条 active」，并发写守不住。
   */
  proposal: OpsDirectionProposal | null;
  createdAt: string;
  updatedAt: string;
  /**
   * 最近一次「定稿（生效）」的时刻。
   *
   * 与 `updatedAt` 不是一回事：`updatedAt` 是最后一次写（Agent 提一次修订就会
   * 刷新它），`finalizedAt` 是定下来的那一刻。老记录没有这个值（`null`）——
   * 那时定过稿、但没人记下是几号，界面这时只能说「N 天前更新」。
   */
  finalizedAt: string | null;
  /**
   * 最后一次写这条方向的是谁。
   *
   * **不是调用方自称的** —— 由 store 按「进来的门」记：界面上的操作走 Tauri
   * 命令记 `user`，CLI / Agent 工具走管理 API 记 `agent`。老记录没有这个值
   * （`null`），那时没人记下是谁动的。
   *
   * 它记的是**最后一次写**，不是「定稿那一刻是谁点的」：定稿之后谁又改了别的
   * 字段，这两件事就分开了。
   */
  lastTouchedBy: OpsActor | null;
  /**
   * 最近一次「这条方向被交给 Agent 整理」的时刻。
   *
   * `null` = 还没派过工。老记录没有这个值。
   *
   * 它是「这条卡在谁那儿」的依据：只有原话的方向，可能是等人派给 Agent，也
   * 可能是 Agent 正在整 —— 没有这个事实就只能猜，猜错的方向是「静默停滞」。
   */
  dispatchedAt: string | null;
}

/**
 * 谁动了这条记录。
 *
 * `user` = 人（界面上的操作）；`agent` = Agent 或 CLI。人手动跑 CLI 也记成
 * `agent` —— 两个方向搞错的代价不一样，把人的操作记成 Agent 只是让人多看一眼，
 * 把 Agent 的操作记成人会让人以为这事已经有人拍过板。
 */
export type OpsActor = 'user' | 'agent';

export const OPS_ACTORS: readonly OpsActor[] = ['user', 'agent'];

/** 方向状态：草稿 → 生效。 */
export type OpsDirectionStatus = 'draft' | 'active';

export const OPS_DIRECTION_STATUSES: readonly OpsDirectionStatus[] = ['draft', 'active'];

/**
 * 登录态的**缓存值**。
 *
 * `unknown` 是默认档，也是最保守的一档：没确认过就当没登录——宁可多问一次人，
 * 也不要拿一个可能是假的「已登录」去自动发布。
 */
export type OpsLoginState = 'unknown' | 'success' | 'expired';

export const OPS_LOGIN_STATES: readonly OpsLoginState[] = ['unknown', 'success', 'expired'];

/**
 * 线索的**意图**分类：观众到底在问什么。
 *
 * 不做细粒度 NLP：分类的用处是聚合（「这批线索里有多少人在问价」），
 * 档位越多，写的人越纠结、聚合越稀碎。
 *
 * `topic` 不是第五种"问法"，是另一种**信号**：前四类都在问这件商品，
 * `topic` 是在问我们「下一次拍什么」。它和 `price` 并列而不是另立集合，
 * 因为选题时要扫的是一张表 —— 两张表就要读两次。
 */
export type OpsClueIntent = 'price' | 'where' | 'howto' | 'topic' | 'other';

export const OPS_CLUE_INTENTS: readonly OpsClueIntent[] = [
  'price',
  'where',
  'howto',
  'topic',
  'other',
];

/** 线索状态：刚采到 → 值得跟进 → 处理完留档。 */
export type OpsClueStatus = 'new' | 'qualified' | 'archived';

export const OPS_CLUE_STATUSES: readonly OpsClueStatus[] = ['new', 'qualified', 'archived'];

/**
 * 对标账号的来源。
 *
 * `agent` = Agent 找的候选。这种**要等人点头**才落库——方向是策略，对标是
 * 策略的参照系，Agent 自选自用等于没人复核。`user` = 人直接给的，人给的话
 * 本身就是授权。
 */
export type OpsBenchmarkSource = 'user' | 'agent';

export const OPS_BENCHMARK_SOURCES: readonly OpsBenchmarkSource[] = ['user', 'agent'];

/**
 * 对标账号的参照档位：我们跟它学什么。
 *
 * 机器可读的用途标记，决定下游能不能直接仿：
 * - `role`（可选对象，×1–×5）：动作能直接学，选题与结构可仿。
 * - `partner`（伙伴，×1–×3）：同量级、同赛道，抄做法成本最低。
 * - `reference`（大佬，×100+）：只做趋势参照，禁止当选题/封面/节奏模板。
 */
export type OpsBenchmarkTier = 'role' | 'partner' | 'reference';

export const OPS_BENCHMARK_TIERS: readonly OpsBenchmarkTier[] = ['role', 'partner', 'reference'];

/** 对标爆款的视频风格标签，与 `aigc-video/references/style-*.md` 一一对应。 */
export type OpsHitStyle = 'talking-head' | 'alien-science' | 'ancient-absurd' | 'brainhole' | 'other';

export const OPS_HIT_STYLES: readonly OpsHitStyle[] = [
  'talking-head',
  'alien-science',
  'ancient-absurd',
  'brainhole',
  'other',
];

/**
 * 一条待确认的修订。
 *
 * **没提到的字段 = 这次不改它**（键缺失），不是「要清空」。修订常常只动一两个
 * 字段，拿空值覆盖会把方向里没参与讨论的内容整段抹掉。
 *
 * 采纳时**逐字段整段替换**（不是逐键深合并）：Agent 提第二版时，上一版残留的
 * 说明不该被揉进新修订 —— 人看到的必须是 Agent 刚提的那一版。
 */
export interface OpsDirectionProposal {
  /** 建议的新定位 / 受众 / 支柱 / 目标 / 节奏。没提到就不改。 */
  positioning?: string;
  audience?: string;
  pillars?: string[];
  goal?: string;
  cadence?: string;
  contentTypes?: OpsContentType[];
  /** 为什么要改。 */
  rationale?: string;
  /** 支撑这次修订的证据，如「近 14 天 3 条晚 9 点发布的内容完播率高 40%」。 */
  evidence?: string;
  /** 提议时刻。 */
  proposedAt?: string;
}

/**
 * 一个工作区里、某个平台的账号：**一个平台一条**。
 *
 * 这是「账号体系跟着工作区走」的落点。同一个平台在两个工作区里是两个不同的
 * 账号——各自的登录态存在各自的浏览器 profile 里，互不可见。
 *
 * `loginState` 是**缓存的确认**，不是实时状态：登录态的真正权威是浏览器
 * cookie，界面显示的是「上次确认登录成功」。cookie 掉了而这里还写着
 * `success` 是可能的，所以字段名不叫 `loggedIn`。
 */
export interface OpsAccount {
  id: string;
  platform: SocialPlatformId;
  /** 人给这个号起的名字（「露营装备小王」）。空 = 还没起。 */
  displayName: string;
  /** 上次确认的登录态。默认 `unknown` = 从没确认过。 */
  loginState: OpsLoginState;
  /** 上次确认登录状态的时刻（ISO 8601）。`null` = 从没确认过。 */
  lastCheckedAt: string | null;
  createdAt: string;
  updatedAt: string;
  /**
   * 这个平台的开工预填默认（仅预填，不是硬约束，也不是授权凭据）。
   *
   * 与选题上的 `form` / `formAspect` 分开：那两个是**这一轮花不花钱**的授权
   * 凭据，缺省只有人能写；这里只是「登录完的人给这个平台先定一档」，开工
   * 表单带出来，人仍然可以改。画幅硬门不变——不从默认值默默推断成交付值。
   *
   * `defaultForm` 为空时其余四个默认都不生效（没有「默认画幅」却不选形态
   * 的形状）。`null` = 清空这一项。
   */
  defaultForm?: OpsContentForm | null;
  defaultAspect?: OpsAspect | null;
  /** 视频类开工的目标时长（秒），拼进 produce brief 的预填。 */
  defaultDurationSec?: number | null;
  /** 图文开工的配图张数预填，不超过平台 `limits.maxImages`。 */
  defaultMaxImages?: number | null;
  /** 纯文字开工的正文字数预填，不超过平台 `limits.maxBodyLength`。 */
  defaultWordCount?: number | null;
}

/**
 * 一条**评论线索**：观众在我们自己作品下面说的话。
 *
 * 为什么单独存一条：复盘里只有 `metrics.comments`（评论**数**），那是结果。
 * 观众问「多少钱 / 哪里买 / 怎么用」才是需求本身——选题最该读的东西。
 *
 * `commentId` 是平台侧的评论 id，天然键是 `(platform, commentId)`：同一段
 * 评论被反复采集只会合并成一条。
 */
export interface OpsClue {
  id: string;
  platform: SocialPlatformId;
  /** 我们自己那条素材（作品）。`null` = 还没归到具体素材。 */
  assetId: string | null;
  /** 平台侧评论 id。天然键的一半。 */
  commentId: string;
  /** 楼中楼的上级评论 id。 */
  parentCommentId: string | null;
  /** 评论者的平台 uid。没读到就是 `null`——昵称会改，不能当身份。 */
  authorUid: string | null;
  authorName: string;
  /** 评论正文原文。截断也留着原文，不要改写。 */
  content: string;
  /**
   * 这条评论在**谁的**作品下面。
   *
   * `own` = 我们自己的作品，是复盘输入；`benchmark` = 对标号的作品，是获客
   * 线索。两件事的寿命不同：获客线索只留 3 天（见 `OPS_BENCHMARK_CLUE_TTL_DAYS`），
   * 自己作品下的评论是长期复盘材料。老台账没有这个字段，一律按 `own` 读。
   */
  origin: OpsClueOrigin;
  /** 来源对标号。只有 `origin = benchmark` 时有值，且必填。 */
  benchmarkId: string | null;
  /** 这条评论所在作品的链接，用来回看原文。对标号的作品下才有。 */
  sourceUrl: string | null;
  intent: OpsClueIntent;
  status: OpsClueStatus;
  /** 跟进备注。 */
  note: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * 一条**对标账号**：方向相近、规模更大的参照系。
 *
 * 只存「为什么对标它」和「核实到的证据」，**不存粉丝数快照**——存了就是个
 * 会过期的数字，过期后它变成一句谎。规模写进 `evidence`。
 *
 * 天然键是 `(platform, profileUrl)`。
 */
export interface OpsBenchmark {
  id: string;
  platform: SocialPlatformId;
  /** 账号名 / 昵称。 */
  name: string;
  /** 主页链接。天然键的一半。 */
  profileUrl: string;
  /** 为什么对标它：定位上的相似点，不是「内容好」。 */
  why: string;
  /** 核实到的证据（规模、受众、更新频率……）。空 = 还没核实过。 */
  evidence: string;
  source: OpsBenchmarkSource;
  /** 参照档位。默认 `role`（兼容存量）。 */
  tier: OpsBenchmarkTier;
  createdAt: string;
  updatedAt: string;
}

/**
 * 一条**对标账号的爆款作品**：过了用户设的门槛、且在该号里排进前 N 的作品，
 * 连同它的互动数与两份分析。
 *
 * **它不是选题**（`topics` 是「我们要做的东西」，`angle` 必填、`runId` 必挂一轮），
 * 也不是结论（`rules` 是从多条作品归纳出来的规律）。它是**观测**：某一条别人家的
 * 作品，在某个时刻读到的数，以及我们对这条作品的读解。
 *
 * 为什么要有它：门槛和「爆款倍数」是两个问题。门槛是用户自己定的**绝对下限**
 * （「点赞过 500 的我才有兴趣拆」），倍数是**同号内部**的相对位置
 * （「这条是他自己平常的 8 倍」）。少了这一条记录，门槛判定的结果无处可查 ——
 * 面板上看不出「为什么这条进了清单、那条没进」。
 *
 * 天然键是 `(platform, workUrl)`：同一条作品被反复扫到只合并成一条，
 * 数字刷新、拆分更新。
 */
/** 爆款作品形态：`image_text` 图文 / `video` 视频。 */
export type OpsHitContentType = 'image_text' | 'video';

/**
 * 爆款视频的一个镜头（`video-storyboard` 的 `storyboard.csv` 校验通过后落回台账的一行）。
 * 时间码用 `HH:MM:SS.s` 字符串原样存，面板不做二次舍入。
 */
export interface OpsHitShot {
  no: number;
  start: string;
  end: string;
  /** 秒；读不到为 null。 */
  duration: number | null;
  /** 景别（特写 / 近景 / 中景 / 全景…）。 */
  shotSize: string;
  /** 运镜（推 / 拉 / 摇 / 移 / 固定…）。 */
  cameraMove: string;
  /** 画面与动作（含画面来源：真人口播 / 实拍 / 空镜 / 录屏 / 字卡 / AI）。 */
  visual: string;
  /** 这一镜的口播 / 台词 / 烧录字幕。 */
  voice: string;
}

export interface OpsHit {
  id: string;
  /** 属于哪个对标账号（`benchmarks[].id`）。 */
  benchmarkId: string;
  platform: SocialPlatformId;
  /** 作品页链接。天然键的一半。 */
  workUrl: string;
  /** 作品标题 / 封面文字。 */
  title: string;
  /** 作品发布时间。读不到就空着（不拿采集时刻冒充发布时间）。 */
  publishedAt: string;
  /** 点赞。`null` = 平台不给这个数（**不是 0**）。 */
  likes: number | null;
  /** 收藏。`null` = 平台不给这个数。抖音主页卡片只给点赞约数，收藏 / 评论要进作品页才有精确值。 */
  saves: number | null;
  /** 评论。`null` = 平台不给这个数。 */
  comments: number | null;
  /** 拆解分析（五层：选题 / 钩子 / 封面 / 结构 / 可借不可借）。 */
  deconstruction: string;
  /** 文案分析（标题公式 / 开头句式 / 正文分段 / 结尾引导）。 */
  copyAnalysis: string;
  /** 视频风格标签（对应 `aigc-video` 的四份 `style-*.md`）。空 = 还没标。 */
  style: OpsHitStyle | '';
  /** 采样时刻：这些数字是什么时候读到的。数字会过期，这一刻是它的保鲜期起点。 */
  sampledAt: string;
  /** 内容形态：`image_text` / `video`，空串 = 未标（详情按 shots / 拆解内容回落判断）。 */
  contentType?: OpsHitContentType | '';
  /**
   * 封面图 https 链接。只存 URL 不下载像素文件进工作区：
   * 原图/原片是版权素材（拆完即删红线），且图床链接过期后由前端回退首字占位。
   */
  coverUrl?: string;
  /** 图文内页 https 图链（同样只存链接，不落像素文件）。 */
  images?: string[];
  /** 图文拆解 · 封面图设计（注意力机制 / 标题层级 / 主色构图 / 250px 可读性）。 */
  coverDesign?: string;
  /** 图文拆解 · 内容页设计（页序骨架：每张作用 / 论点 / 字图比 / 留白 / 统一视觉锚点）。 */
  pageDesign?: string;
  /** 图文拆解 · 文字内容（标题句式 / 正文结构与前 200 字留存转折 / 槽位公式 / 原文摘录）。 */
  textContent?: string;
  /** 图文拆解 · 为何会抓住用户（留存钩子 + 收藏触发与评论触发分开归因 + 可借/不可借）。 */
  whyItWorks?: string;
  /** 视频拆解 · 镜头设计表（`video-storyboard` 校验通过的 storyboard.csv）。 */
  shots?: OpsHitShot[];
  /** 视频拆解 · 完整口播稿（烧录字幕优先，否则 `hamuna media transcribe` 并注明未校对）。 */
  voiceover?: string;
  createdAt: string;
  updatedAt: string;
}

/** 风格卡：工作区级，单条。 */
/** 线索来自谁的作品。见 {@link OpsClue.origin}。 */
export type OpsClueOrigin = 'own' | 'benchmark';

export const OPS_CLUE_ORIGINS: readonly OpsClueOrigin[] = ['own', 'benchmark'];

/**
 * 获客线索的保鲜期（天）。只对 `origin = benchmark` 且仍是 `new` 的线索生效。
 *
 * 别人作品下的「多少钱」三天后再回已经没有意义，留着只会把面板灌满。人已经
 * 判过的（`qualified`）和留档的（`archived`）是人做出的判断，不按时间抹。
 */
export const OPS_BENCHMARK_CLUE_TTL_DAYS = 3;

/**
 * 一轮评论采集看多少。没有它「自动抓评论」就是一个没有刻度的开关。
 *
 * 三个刻度缺一不可：只看一个号看不出行业，只看一条作品看不出人，跑太勤
 * 既浪费采集时间也把同一批评论反复读一遍（虽然有天然键去重）。
 */
export interface OpsCommentScan {
  /**
   * 每个对标号看几条**爆款**作品（不是「最近几条」）。
   *
   * 为什么按互动排序而不是按发布时间：获客要的是「有人在这条下面问价」，而问价的人
   * 集中在真有流量的作品下面。最新一条可能刚发还没人看，评论区的样本撑不起名单。
   *
   * 排序依据是**相对倍数**（该条互动量 ÷ 该号近 30 天中位数），不是绝对互动量 ——
   * 抖音的精确数读不到，DOM 只有约数，拿约数和约数比绝对值等于比谁粉丝多。
   */
  benchmarkWorks: number;
  /** 每条作品看前多少条评论。 */
  commentsPerWork: number;
  /** 每隔几小时跑一次。 */
  intervalHours: number;
  /**
   * 只看该号**最近多少天**发布的作品。
   *
   * 与获客线索的保鲜期（`OPS_BENCHMARK_CLUE_TTL_DAYS`）是两件事：那个管线索留
   * 多久，这个管哪些作品进候选池。置顶半年的老爆款评论区早没人看了。
   */
  windowDays: number;
}

/** 评论采集三个刻度 + 窗口天数的合法区间。面板与脚本共用同一份。 */
export const OPS_COMMENT_SCAN_LIMITS: Record<keyof OpsCommentScan, { min: number; max: number }> = {
  benchmarkWorks: { min: 1, max: 20 },
  commentsPerWork: { min: 1, max: 100 },
  intervalHours: { min: 1, max: 168 },
  windowDays: { min: 1, max: 90 },
};

/**
 * 爆款门槛：一条对标作品要达到多少互动量才算「值得拆」。
 *
 * **三个数都是下限，全都要达到**（某一项 `null` = 不看这一维）。为什么是「全部」
 * 而不是「任一」：三项的量级天然不同（点赞 ≫ 收藏 ≫ 评论），任一项达标就放行
 * 等于「评论够多就算爆款」—— 一条 20 评论的日常作品照样进池，采集量翻几倍而样本
 * 质量下降。三个维度都要够大，才是「这条作品真的炸了」。
 *
 * 只关心一个信号时，把另外两项设 `null` —— 于是「只看点赞过万的」就是
 * `minLikes = 10000`、另两项 `null`。**没有「关掉一项」这个动作**：用户想要
 * 「只看点赞」时会以为门槛是叠加的，结果一条点赞 12000 收藏 3 的作品被丢掉，
 * 而那恰恰是只关心点赞时最该看的样本。
 *
 * 这是**用户口径**（绝对下限），只决定「哪些作品进采集范围」。「什么内容会爆」
 * 的判断口径是相对倍数（该号中位数的 N 倍），两者不互相替代 ——
 * 见 `ops-benchmark-analysis/references/viral-patterns.md` 第一节。
 */
export interface OpsViralThreshold {
  /** 点赞下限。`null` = 不看这一维。 */
  minLikes: number | null;
  /** 收藏下限。`null` = 不看这一维。 */
  minSaves: number | null;
  /** 评论下限。`null` = 不看这一维。 */
  minComments: number | null;
}

/**
 * 爆款门槛三个刻度的合法区间。面板与脚本共用同一份。
 *
 * 上限给得宽（100 万赞）是因为头部账号的单条作品能到那个量级，而门槛
 * 本身不该被上限卡住 —— 卡住的表现是「设了 200 万却存成 100 万」，
 * 用户看不出自己设的值没生效。
 */
export const OPS_VIRAL_THRESHOLD_LIMITS: Record<
  keyof OpsViralThreshold,
  { min: number; max: number }
> = {
  minLikes: { min: 0, max: 1_000_000 },
  minSaves: { min: 0, max: 1_000_000 },
  minComments: { min: 0, max: 1_000_000 },
};

/** 门槛缺省值。与 Rust 侧 `OpsViralThreshold::default()` 必须一致。 */
export const OPS_DEFAULT_VIRAL_THRESHOLD: OpsViralThreshold = {
  minLikes: 1000,
  minSaves: 100,
  minComments: 20,
};

/** 判线索用的模型。两个字段都是 id，不是配置本身。 */
export interface OpsModelRef {
  /** provider id。空串 = 跟会话用同一个 provider。 */
  providerId: string;
  /** 模型 id。空串 = 用该 provider 的 primary model。 */
  model: string;
}

/**
 * `clueHints` 的缺省值：给判线索模型看的**提示**，不是正则。
 *
 * 写成逗号分隔的短句，人能在面板里直接改。模型读完整句意判，所以
 * 「这锅子几个钱」「哪儿能搞到」这种不在词表里的说法也能认出来。
 */
export const OPS_DEFAULT_CLUE_HINTS =
  '问价格、问有没有优惠、问在哪买、问怎么买；' +
  '问怎么用、尺寸多大、质量怎么样；' +
  '点题想看什么内容、求教程、求测评。' +
  '「哈哈」「好看」「学到了」这类纯围观不算。';

/**
 * 工作区级的运营自动化设置。**单例**，形状同 {@link OpsStyle}：固定 id
 * `settings`，补丁合并，没有第二份。
 *
 * 为什么在台账里而不是全局 `config.json`：这台机器上可以有几个工作区，各自
 * 卖不同的东西、用不同的号。「无人值守发布」授权到号、授权到内容，不是授权到
 * 这台机器 —— 放全局等于在 A 工作区授权，B 工作区也一起放开。
 */
export interface OpsSettings {
  id: string;
  /** 允许 Agent 自动定形态（`form` / `formAspect`）。窄授权。 */
  agentMaySetForm: boolean;
  /** 无人值守跑完整一轮，含发布。宽授权，蕴含 `agentMaySetForm`。 */
  autoRun: boolean;
  /** 每天自动复盘。默认开 —— 复盘只读，不开反而让闭环断掉。 */
  autoReview: boolean;
  /** 自动采集对标号作品下的评论，找意向客户。 */
  autoFetchComments: boolean;
  /** 评论采集的范围。 */
  commentScan: OpsCommentScan;
  /** 爆款门槛：一条对标作品要达到多少互动量才算「值得拆」。 */
  viralThreshold: OpsViralThreshold;
  /** 判线索用的模型。`null` = 跟会话用同一个 provider。只存 id，不存密钥。 */
  opsModel: OpsModelRef | null;
  /** 判线索的提示词（见 `OPS_DEFAULT_CLUE_HINTS`）。空串 = 用缺省。 */
  clueHints: string;
  /** 默认配音音色（Edge TTS voice id，如 `zh-CN-XiaoxiaoNeural`）。空串 = 用 Edge 默认音色。 */
  ttsVoice: string;
  updatedAt: string;
}

export interface OpsStyle {
  id: string;
  name: string;
  summary: string;
  tone: string;
  sentences: string[];
  opening: string;
  structure: string;
  words: string[];
  avoid: string[];
  samples: string[];
  updatedAt: string;
}

/**
 * 一条**物料**：工作区 `ops/materials/` 里的一个真实原始文件。
 *
 * 和素材（`OpsAsset`）是两件事，判据是**有没有状态机**：
 * 素材是内容成品，`draft → ready → published` 是一条真有意义的进度；物料是
 * 人投进来的原料，一张产品图永远不会「ready」，也没有达成度。
 *
 * 混成一个集合的代价是面板指标被原料灌水：「制作中 +10」里九条是刚上传的图，
 * 「最该收尾」指向一张没人动过的产品图，真在做的那条被淹没。
 *
 * 物料**没有状态**。「这个文件被哪条内容用过」是能从素材侧反推的事实
 * （素材的 `sourceRef` / `topicId` 指向它），不是需要人维护的字段——维护它
 * 就得在每次素材改动时同步，漏同步的那一次会让用过的物料看起来没人用。
 */
export interface OpsMaterial {
  id: string;
  /** 文件名（带扩展名）。空时由 store 从 `path` 末段推。 */
  fileName: string;
  /** 工作区相对路径，如 `ops/materials/1.jpg`。**天然键**。 */
  path: string;
  /** 这个文件是什么。空 = 还没人说过，不是「没有信息」。 */
  note: string;
  /**
   * `note` 是谁写的。`null` = 描述为空，没有作者。
   *
   * **由写入门决定，调用方写不了**（和方向的 `lastTouchedBy` 同一机制）。
   * 存在的理由：Agent 扫描产出的描述如果和用户手写的长得一模一样，下一轮
   * Agent 就读不出哪些是自己猜的，然后拿它当事实用来写脚本、挑素材。
   */
  noteSource: OpsActor | null;
  /** 批次说明原文（`brief.md` 之类）。存原文不摘编：摘两次会不一样。 */
  brief: string;
  createdAt: string;
  updatedAt: string;
}

/**
 * 一个 **SKU**（最小库存单位）：把同一商品的图片和文本资料聚成一组。
 *
 * 图片指向 `ops/materials/` 下的文件路径；一个文件最多属于一个 SKU，
 * 这样「这张图是哪个商品」只有一个答案。文本是 SKU 自己的规格、卖点、
 * 价格等说明，按顺序保存；文本文件是原始资料，拆解结果写进 `texts`。
 */
export interface OpsSku {
  id: string;
  /** SKU 名称或编码。**天然键**，全局唯一。 */
  name: string;
  /** 属于这个 SKU 的图片路径（`ops/materials/...`）。全局只能属于一个 SKU。 */
  images: string[];
  /** 属于这个 SKU 的文本文件路径（`ops/materials/...`）。全局只能属于一个 SKU。 */
  textFiles: string[];
  texts: string[];
  createdAt: string;
  updatedAt: string;
}

/**
 * 一轮运营里**看见的**一条输入：热榜的一条热点，或对标号的一篇作品。
 *
 * 存的是**当时的快照**（`title` / `metric` 是那一轮读到的原文），不是只存链接。
 * 热榜 5–10 分钟一刷、对标作品的数据天天变，只存链接的话下一轮点开看到的是
 * 另一个东西，而这轮会宣称「我当初是看这个做的」——那是假证据。
 *
 * **一轮最多 5 条**（store 与 CLI 都拦）。全量扫榜照旧，但只有最高分的那几条
 * 进快照 —— 快照的用途是复核决策，不是复刻整个榜。
 */
export interface OpsRunSource {
  url: string;
  /** 由 store 从 `url` 派生，写者传什么都重算。 */
  kind: OpsSourceRefKind;
  /** 当时读到的标题原文。空 = 没读到标题。 */
  title: string;
  /**
   * 当时读到的那颗数字的原文，如 `"5633 赞"` / `"热度 86000"`。
   *
   * 不解析成数字：同一个字段在不同平台是不同的量（播放 / 点赞 / 算法分），
   * 解析了就得回答「是哪种」，而写的人往往不知道。
   */
  metric: string;
  /** 来源对标账号（`OpsBenchmark.id`）。`null` = 不是对标来的。 */
  benchmarkId: string | null;
  /**
   * 这条输入来自本轮 `ops-signal` 扫的全网热榜（G173）。
   *
   * 不从 `url` / `kind` 推断：同一个作品链接既可能来自热榜也可能来自对标拆解。
   * Agent 新建 run 时至少一条要标 `true`（store 与 CLI 都拦），否则「看了什么」
   * 里一条热点都没有 = 这一轮没扫全网热点（`run-41ef0e50` 就是这么发生的）。
   * 面板里的人操作不受约束。旧数据没有这个字段，按 `false` 读。
   */
  hotlist: boolean;
}

/**
 * 一次**运营轮次**：输入快照 + 结论的容器。
 *
 * **不存阶段字段。** 这一轮走到哪，从它产出的选题（→ 素材 → 复盘）派生；
 * 存一份就是第二份真相。产出通过 `OpsTopic.runId` 反指。
 */
export interface OpsRun {
  id: string;
  /** 针对的平台。空串 = 通盘扫、还没定平台。 */
  platform: SocialPlatformId | '';
  /** 这一轮要达成什么，一句话。 */
  goal: string;
  /** 这批输入是什么时候看见的（ISO 8601），决定它是否已过期。 */
  sampledAt: string;
  sources: OpsRunSource[];
  /** 这一轮的结论：为什么推这条 / 为什么这一轮不推。 */
  conclusion: string;
  /** 停在哪、为什么停。空串 = 没提前停。 */
  blockedOn: string;
  createdAt: string;
  updatedAt: string;
}

/** `ops/state.json` 的完整形态。 */
export interface OpsState {
  version: number;
  /** 每平台一条。key 是 `platform`，由 Rust 侧校验唯一。 */
  directions: OpsDirection[];
  /** 每平台一条。账号清单是**工作区级**的——新建工作区就是一套新账号体系。 */
  accounts: OpsAccount[];
  topics: OpsTopic[];
  assets: OpsAsset[];
  reviews: OpsReview[];
  rules: OpsRule[];
  /** 评论线索（观众在我们作品下面说的话）。天然键 `(platform, commentId)`。 */
  clues: OpsClue[];
  /** 对标账号的爆款作品。天然键 `(platform, workUrl)`。见 {@link OpsHit}。 */
  hits: OpsHit[];
  /** 对标账号。天然键 `(platform, profileUrl)`。 */
  benchmarks: OpsBenchmark[];
  /** 物料：`ops/materials/` 里的原始文件。天然键 `path`。见 {@link OpsMaterial}。 */
  materials: OpsMaterial[];
  /** SKU：商品图片 + 文本的分组。天然键 `name`。见 {@link OpsSku}。 */
  skus: OpsSku[];
  /** 运营轮次：输入快照 + 结论。产出通过 `topic.runId` 反指。 */
  runs: OpsRun[];
  style: OpsStyle | null;
  /** 工作区级的自动化设置。单例，见 {@link OpsSettings}。 */
  settings: OpsSettings | null;
}

/** 合法空骨架。模板初始化与「文件不存在」时用它，不产生第二个写者。 */
export function emptyOpsState(): OpsState {
  return {
    version: OPS_STATE_VERSION,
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
  };
}

/**
 * 每种记录可写的字段。写入载荷是**补丁**：只有出现的键会被写进去。
 *
 * 写者有三种（`hamuna ops` CLI、运营面板、跑 skill 的 Agent），它们几乎从不是
 * 「重建整条记录」，而是「改其中几个字段」。让写者回填没改的字段，等于把实体
 * 结构复制到每个写者里——加一个字段要改三处，三处迟早漂移。合并在 Rust 的
 * `ops_store` 里做一次（锁内），写者只发自己动过的键。
 */
export interface OpsUpsertFieldMap {
  topic: Partial<OpsTopic>;
  asset: Partial<OpsAsset>;
  review: Partial<Omit<OpsReview, 'metrics'>> & { metrics?: Partial<OpsReviewMetrics> };
  rule: Partial<OpsRule>;
  style: Partial<OpsStyle>;
  settings: Partial<OpsSettings>;
  direction: Partial<OpsDirection> & { dispatch?: boolean };
  account: Partial<OpsAccount>;
  clue: Partial<OpsClue>;
  hit: Partial<OpsHit>;
  benchmark: Partial<OpsBenchmark>;
  material: Partial<OpsMaterial>;
  sku: Partial<OpsSku>;
  run: Partial<OpsRun>;
}

/** 写入载荷：`kind` + 这次要动的字段。 */
export type OpsUpsertPayload = {
  [K in OpsItemKind]: { kind: K } & OpsUpsertFieldMap[K];
}[OpsItemKind];

