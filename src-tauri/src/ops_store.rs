//! 运营台账（工作区内的 `ops/state.json`）的唯一写者。
//!
//! 三个写者会碰到同一个文件：运营视图（renderer）、`hamuna ops` CLI、跑 skill
//! 的 Agent 进程。三者都从这里读写，所以四条纪律：
//!
//! 1. **锁内读-改-写**（`with_file_lock_blocking`）——裸 read-modify-write 会丢记录。
//! 2. **原子发布**——临时文件 + rename，读者永远看到完整的旧版或新版。
//! 3. **坏文件不覆盖**——解析失败直接报错，绝不拿空状态盖掉用户手写的台账。
//! 4. **不认 symlink**——`ops/` 或 `ops/state.json` 是 symlink 就拒绝读写，
//!    否则一次写就能把台账打到工作区外面去。
//!
//! 数据契约见 `src/shared/ops.ts`（类型 + 枚举），派生口径见
//! `src/shared/ops-derive.ts`（纯函数，不落盘）。两侧枚举靠本文件的
//! `parity_tests` 反向校对——Rust 写出一个界面读不出来的状态值是这个方向
//! 最危险的漂移。

use std::collections::{HashMap, HashSet};
use std::fs;
use std::path::{Path, PathBuf};
use std::time::{Duration, SystemTime};

use serde::{Deserialize, Serialize};
use serde_json::Value;
use tauri::Emitter;

use crate::utils::bom::strip_bom;
use crate::utils::file_lock::{with_file_lock_blocking, FileLockError, FileLockOptions};
use crate::utils::fs_atomic;
use crate::workspace_files::path_safety::{
    resolve_inside_workspace, validate_workspace_root,
};

/// 状态文件在工作区内的相对路径。
pub const OPS_STATE_RELATIVE_PATH: &str = "ops/state.json";

/// 状态文件所在目录（相对路径）。
pub const OPS_DIR_RELATIVE_PATH: &str = "ops";

/// `ops/state.json` 的结构版本。与 `src/shared/ops.ts::OPS_STATE_VERSION` 对齐。
pub const OPS_STATE_VERSION: u32 = 1;

/// 一轮最多记多少条输入快照。
///
/// 一轮扫榜动辄 149 条，全存下来面板上「看了什么」就成了一堵墙，而其中 140 多条
/// 关联度是个位数 —— 它们对「当初为什么这么选」没有贡献。快照的用途是**事后复核
/// 决策**，不是复刻整个榜。
///
/// 上限只管**落库**，不管采集：扫榜仍要全量喂给模型（少喂一条就漏一条机会，
/// 2026-12-02 正是那么漏掉「中餐申遗成功」的）。别因为这里有个 5 就把预筛加回去。
pub const OPS_RUN_MAX_SOURCES: usize = 5;

/// 平台 id 白名单。注册表本身在 `src/shared/socialPlatforms.ts`，这里只做**写侧
/// 校验**；两侧靠 `parity_tests::platform_ids_exist_in_ts_registry` 保持同步。
pub const OPS_PLATFORM_IDS: &[&str] = &[
    "xiaohongshu",
    "douyin",
    "kuaishou",
    "weixin-channels",
    "bilibili",
    "zhihu",
    "wechat-mp",
];

// ── 枚举 ────────────────────────────────────────────────────────────

/// 状态 / 来源的缺省值。写者只发自己动过的字段，没发的那几个由这里的 default
/// 兜住——所以这些 default 必须落在「最保守」的那一档（想法 / 草稿 / 提议 /
/// 手动），而不是某个业务上更好看的值。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OpsTopicStatus {
    #[default]
    Idea,
    Planned,
    Produced,
    Dropped,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OpsTopicSource {
    Hotspot,
    Benchmark,
    #[default]
    Manual,
    Reflection,
}

/// 一条来源线索指向**什么东西**。
///
/// 只有三种，因为只有这三种判得出来。曾经想加 `hotspot`，但「这是不是热榜
/// 条目」不是 URL 的性质 —— 同一个作品链接既可能来自热榜也可能来自对标拆解，
/// 那是 `topic.source` 管的事。硬塞进 URL 分类只会造出一个猜出来的值。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OpsSourceRefKind {
    /// 一条具体作品 / 文章。
    Work,
    /// 一个账号主页。
    Profile,
    /// 解析不出来，或不是这两个中的一个（热榜页、搜索页、一整段笔记）。
    ///
    /// **老台账里会有它**：`--ref` 曾经不校验形状，条目里混进了「URL + 日期 +
    /// 一段中文说明」。读的时候不能报错（那会让整份台账读不出来），写新值时
    /// 也不许再产生它。
    #[default]
    Other,
}

/// 选题的一条来源线索。
///
/// `kind` **由 store 从 `url` 派生，写者碰不到**。反序列化时无论线上传的是
/// 裸字符串还是带 `kind` 的对象，都只取 `url` 重新分类一遍 —— 所以
/// 「kind 和 URL 不一致」这种状态在数据里根本不可能存在，不需要校验去兜。
///
/// 为什么不是裸 `Vec<String>`：`ops-topic` 靠「这条 ref 是作品链接」来认
/// 「对标爆款清单」，而两份 skill 文档对这个字段的定义互相打架（一份说填作品、
/// 一份说填主页），字符串又看不出是哪一种，于是四类来源里那一类永远是空的。
/// 让 store 判定种类，文档就不再需要「靠形状猜」。
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsSourceRef {
    pub url: String,
    pub kind: OpsSourceRefKind,
}

impl OpsSourceRef {
    pub fn classify(url: impl Into<String>) -> Self {
        let url = url.into();
        let kind = classify_source_url(&url);
        OpsSourceRef { url, kind }
    }
}

impl<'de> Deserialize<'de> for OpsSourceRef {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        /// 线上可能来两种形状：老台账 / CLI 的裸字符串，和带上 kind 的对象。
        /// 对象的 `kind` 故意不读 —— 它是派生值，信它就会出现「URL 是主页、
        /// kind 写着 work」这种谁也修不好的数据。
        #[derive(Deserialize)]
        #[serde(untagged)]
        enum Raw {
            Legacy(String),
            Object { url: String },
        }
        let url = match Raw::deserialize(deserializer)? {
            Raw::Legacy(url) => url,
            Raw::Object { url } => url,
        };
        Ok(OpsSourceRef::classify(url))
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum OpsAssetStatus {
    #[default]
    Draft,
    Ready,
    /// 平台草稿箱里已经有这一条，但**还没群发 / 发表**。唯一能回读到的证据
    /// 是草稿箱列表里那条草稿本身 —— 所以它既不是「已发布」也不是「待发布」。
    /// 目前在 `wechat-mp` 分支用：Agent 保存草稿并回读成功后置此态，等本人群发。
    InDraftBox,
    Published,
    /// 已提交，但**没有平台侧证据**。只有回读到作品列表里的这一条，才升为
    /// `Published`。这个值存在的意义是不让「点过提交」冒充「发出去了」。
    Unverified,
    /// 制作/生成阶段失败或结果未知。**平台侧从未提交过**，没有对外副作用，
    /// 所以标失败是安全的。发布阶段的失败不走这个值（见 `05-OPS.md` 阶段分流：
    /// 发布失败保持 `Ready`，防双发）。
    Failed,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OpsRuleStatus {
    #[default]
    Proposed,
    Active,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OpsRuleSource {
    Reflection,
    #[default]
    Manual,
    Dialog,
    /// 竞品拆解得来的规律 —— 拆的是**别人**的号，结论是关于他的打法。
    ///
    /// 单独一档，因为这条规律在台账里的权重不同：它描述的是对手在做什么，
    /// 不是我们该照抄的。复盘验证过、`status` 转 `active` 之后才是我们的规律。
    Benchmark,
}

/// 规则的证据性质：这条结论**凭什么**这么说。
///
/// `confidence` 是强度（0–1 浮点），回答「多可信」；这个回答「凭的是什么」。
/// 两者不能互相替代：一个 0.9 的推断仍然是推断——只给强度，界面上分不出
/// 「核实过的 0.5」和「推出来的 0.9」哪个更该当依据。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum OpsRuleBasis {
    /// 平台侧数据或回读核实过。
    Verified,
    /// 人（或作者）自己说的，没有独立核实。
    AuthorReport,
    /// 从已有数据推断出来的，没有直接对照。
    Inference,
    /// 还没有结论。旧记录没有这个键时落这里——不替旧结论补证据。
    #[default]
    Unresolved,
}

/// 成品形态：人确认选题后要做出来的东西长什么样。
///
/// 跟发布侧的媒体种类（`SocialMediaKind`）**分开**：那边回答「这个平台收
/// 哪种媒体」，这边回答「我们要做什么」。纯图片没有正文，不是图文；纯文字
/// 在多数平台也不是长文。合成一个字段，发布限制就会污染制作意图。
///
/// 两个视频形态分列而不是「video + 一个来源字段」：分列没有非法组合，
/// 读它的地方也不用各自补一次默认值判断。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum OpsContentForm {
    /// 图文：正文 + 配图。
    ImageText,
    /// 纯文字：只有正文。
    TextOnly,
    /// 纯图片：只有图，没有正文。
    ImageOnly,
    /// 视频：剪辑已有素材 + 配音。
    VideoClip,
    /// 视频：按产品 AIGC 生成画面 + 配音。
    VideoAigc,
    /// 视频：口播讲解（财经 / 科技解读，wallstreet-explainer 画布渲染 + 配音）。
    VideoOral,
}

impl OpsContentForm {
    pub fn as_str(&self) -> &'static str {
        match self {
            OpsContentForm::ImageText => "image_text",
            OpsContentForm::TextOnly => "text_only",
            OpsContentForm::ImageOnly => "image_only",
            OpsContentForm::VideoClip => "video_clip",
            OpsContentForm::VideoAigc => "video_aigc",
            OpsContentForm::VideoOral => "video_oral",
        }
    }
}

/// 内容体裁（内容类型）——「这条是什么类型的片子 / 笔记」。
///
/// 与 `OpsContentForm`（生产通道 / 花不花钱）和 `pillars`（长期栏目名）分开：
/// 偏好存在 `OpsDirection.content_types`（有序，越前越主做），选题标 `OpsTopic.content_type`。
/// 词表与 `src/shared/ops.ts::OPS_CONTENT_TYPES` 一致，slug 用 snake_case。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum OpsContentType {
    /// 口播讲解：出镜讲解人讲清一笔账 / 一个机制。
    OralExplainer,
    /// 测评对比：横向对比多款产品 / 方案，给结论。
    ReviewCompare,
    /// 避坑清单：盘点常见误区、雷区、踩坑点。
    AvoidPitfalls,
    /// 干货教程：一步步教会一个方法 / 技能。
    Tutorial,
    /// 热点解读：借热点事件讲清来龙去脉与影响。
    NewsExplainer,
    /// 剧情短剧：有角色、有冲突、有反转的故事化演绎。
    DramaSkit,
    /// 种草带货：围绕具体产品卖点促成购买。
    ProductSeeding,
    /// 清单盘点：合集、榜单、好物清单。
    ListRoundup,
    /// 生活记录 / 故事：vlog、日常记录、个人经历叙事。
    VlogStory,
    /// 问答观点：回答一个具体问题或亮明观点立场。
    QaOpinion,
}

impl OpsContentType {
    pub fn as_str(&self) -> &'static str {
        match self {
            OpsContentType::OralExplainer => "oral_explainer",
            OpsContentType::ReviewCompare => "review_compare",
            OpsContentType::AvoidPitfalls => "avoid_pitfalls",
            OpsContentType::Tutorial => "tutorial",
            OpsContentType::NewsExplainer => "news_explainer",
            OpsContentType::DramaSkit => "drama_skit",
            OpsContentType::ProductSeeding => "product_seeding",
            OpsContentType::ListRoundup => "list_roundup",
            OpsContentType::VlogStory => "vlog_story",
            OpsContentType::QaOpinion => "qa_opinion",
        }
    }
}

/// 去重并保持首次出现顺序；体裁偏好最多 4 个（超过说明没做取舍）。
fn normalize_content_types(types: Vec<OpsContentType>) -> Vec<OpsContentType> {
    let mut out = Vec::with_capacity(types.len());
    for t in types {
        if !out.contains(&t) {
            out.push(t);
        }
    }
    out
}

const MAX_CONTENT_TYPE_PREFS: usize = 4;

/// 画幅。
///
/// 存在的理由是**画幅硬门**：付费生成前必须由人定死横竖，不能从平台默认值
/// 默默推断——猜错一次就是白花的钱、废掉一轮素材。人面板上点一次，
/// Agent 就不用中途停下来问。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum OpsAspect {
    #[serde(rename = "9:16")]
    Vertical,
    #[serde(rename = "1:1")]
    Square,
    #[serde(rename = "16:9")]
    Horizontal,
}

impl OpsAspect {
    pub fn as_str(&self) -> &'static str {
        match self {
            OpsAspect::Vertical => "9:16",
            OpsAspect::Square => "1:1",
            OpsAspect::Horizontal => "16:9",
        }
    }
}

/// 形态 / 画幅的全集。parity 测试拿它跟 TS 契约对账——加了一档却忘了同步
/// TS，测试会红，而不是等到界面读不出那个值才坏。
pub const OPS_CONTENT_FORMS: &[OpsContentForm] = &[
    OpsContentForm::ImageText,
    OpsContentForm::TextOnly,
    OpsContentForm::ImageOnly,
    OpsContentForm::VideoClip,
    OpsContentForm::VideoAigc,
    OpsContentForm::VideoOral,
];

pub const OPS_ASPECTS: &[OpsAspect] = &[
    OpsAspect::Vertical,
    OpsAspect::Square,
    OpsAspect::Horizontal,
];

// ── 实体 ────────────────────────────────────────────────────────────

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsTopic {
    /// 空 = 让 store 生成。id 由 store 拥有，三个写者不各自造。
    #[serde(default)]
    pub id: String,
    pub title: String,
    #[serde(default)]
    pub note: String,
    #[serde(default)]
    pub angle: String,
    pub platform: String,
    /// 这条选题是哪一轮运营产出的（`runs[].id`）。`None` = 老记录或临时起意。
    ///
    /// **从子项反指，不在 run 里存 topic id 列表**：一个 topic 只属于一轮，
    /// 而一轮可以产出 0..n 条。列表存两份就要在删除 / 改挂时同步两处，
    /// 反指只存一处，改挂就是改一条记录的一个字段。
    #[serde(default)]
    pub run_id: Option<String>,
    /// 这条选题要宣传的 SKU（`skus[].id`）。`None` = 还没定 / 纯内容选题。
    ///
    /// 反指而不是在 SKU 里存 topic 列表：一个 SKU 可以被多条选题反复宣传，
    /// 列表存两份就要在删除 / 改挂时同步两处。SKU 被删除时这里会被清空
    /// （见 [`delete_item`]），不让选题挂着一个不存在的 id。
    #[serde(default)]
    pub sku_id: Option<String>,
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub status: OpsTopicStatus,
    #[serde(default)]
    pub source: OpsTopicSource,
    /// 来源线索。`kind` 由 store 从 URL 派生（见 [`OpsSourceRef`]）。
    #[serde(default)]
    pub source_refs: Vec<OpsSourceRef>,
    /// 参考内容的播放量。`None` = 没有可比的参考内容，界面显示「—」而不是 0。
    #[serde(default)]
    pub hotness: Option<u64>,
    /// 人确认的成品形态。`None` = 还没开工。
    ///
    /// 这个字段同时是**付费生成的授权凭据**：它在「人点了开工」那一刻写下，
    /// 写它的是人不是 Agent。没有它，Agent 分不清「人要求出视频」和
    /// 「我自己觉得出视频更好」——这两者的钱不是一回事。
    #[serde(default)]
    pub form: Option<OpsContentForm>,
    /// 人确认的画幅。`None` = 纯文字（没有画面）或还没开工。
    #[serde(default)]
    pub form_aspect: Option<OpsAspect>,
    /// 这条选题的体裁（内容类型）。不是付费授权凭据，所以不像 `form` 限制只能人写。
    #[serde(default)]
    pub content_type: Option<OpsContentType>,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsShot {
    pub no: u32,
    pub visual: String,
    pub voice: String,
    pub seconds: f64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsAsset {
    #[serde(default)]
    pub id: String,
    /// 素材来自哪条选题。`None` = 手动导入的稿件，不挂选题。
    #[serde(default)]
    pub topic_id: Option<String>,
    pub title: String,
    #[serde(default)]
    pub body: String,
    /// 这条内容要宣传的产品 / 服务。空 = 纯内容，不带转化。
    #[serde(default)]
    pub product: String,
    /// 期望观众做的动作。和 `product` 一起构成 CTA 的锚。
    #[serde(default)]
    pub cta: String,
    /// 原始物料在工作区里的位置，如 `ops/assets/imported/2026-11-15/折叠桌批次/`。
    #[serde(default)]
    pub source_ref: Option<String>,
    /// 工作区内的相对路径，如 `ops/assets/cover.png`。
    #[serde(default)]
    pub cover: Option<String>,
    #[serde(default)]
    pub images: Vec<String>,
    /// 视频文件在工作区内的相对路径，如 `ops/assets/clip.mp4`。
    ///
    /// `None` = 这条素材不是视频形态。视频和图片是**两种产物**，塞进同一个
    /// `images` 列表会让「有几张图」这种计数在有视频时失去意义。
    #[serde(default)]
    pub video: Option<String>,
    #[serde(default)]
    pub shots: Vec<OpsShot>,
    /// 降级说明：这条素材**没有**按选题要求的形态做出来时，写清原因。
    ///
    /// 例：「视频生成返回余额不足，已降级为图文」。空 = 按要求做出来了。
    /// 降级本身必须看得见：素材卡上摆着一条图文，而选题要的是视频，
    /// 中间那次降级不写下来就等于没发生过。
    #[serde(default)]
    pub downgrade_note: Option<String>,
    /// 这条成品是干什么用的 / 适合什么场景。空 = 还不知道。
    ///
    /// 和物料的 `note` 回答的是不同问题：物料那里问「这个文件是什么」，
    /// 这里问「这条成品拿去怎么用」。复用同一批字段名，是为了让下游不用记
    /// 两套；语义差别写在注释里，不写进类型。
    #[serde(default)]
    pub note: String,
    /// `note` 是谁写的 —— 口径同 [`OpsMaterial::note_source`]：由写入门决定。
    #[serde(default)]
    pub note_source: Option<OpsActor>,
    pub platform: String,
    /// 排期时间。`None` = 未排期。
    #[serde(default)]
    pub scheduled_at: Option<String>,
    #[serde(default)]
    pub status: OpsAssetStatus,
    #[serde(default)]
    pub published_at: Option<String>,
    /// 平台侧作品 id。发布后回读到才填得出来，所以 `None` 是常态。
    #[serde(default)]
    pub platform_work_id: Option<String>,
    /// 制作完成度 0–100。Agent 每次改素材更新一次。
    #[serde(default)]
    pub progress: u32,
    /// 发布前的一句话押注：这条发出去会怎样、凭什么。
    ///
    /// 置 `Ready` 之前必须写；`InDraftBox` / `Published` / `Unverified` 之后
    /// 冻结，防止拿结果改预测（马后炮）。
    #[serde(default)]
    pub prediction: String,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsReviewMetrics {
    /// 曝光量。`None` = 平台不给这个指标。
    ///
    /// 和 `views` 是两个口径：曝光是推出去，播放是点进来看。点评率（views / impressions）
    /// 是复盘把「没给量」和「给了量但没人点」分开的唯一依据。
    #[serde(default)]
    pub impressions: Option<u64>,
    #[serde(default)]
    pub views: u64,
    #[serde(default)]
    pub likes: u64,
    #[serde(default)]
    pub comments: u64,
    #[serde(default)]
    pub shares: u64,
    #[serde(default)]
    pub saves: u64,
    #[serde(default)]
    pub followers: u64,
    /// 完播率 0–1。`None` = 平台不给这个指标。
    #[serde(default)]
    pub completion_rate: Option<f64>,
}

/// 发布前押注的复盘对账结果。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OpsPredictionVerdict {
    Hit,
    Partial,
    Miss,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsReview {
    #[serde(default)]
    pub id: String,
    pub asset_id: String,
    pub platform: String,
    pub published_at: String,
    /// 表现数据可以后补——刚投放还没数据就是全 0。所以这里要 `default`：
    /// 补丁语义下「先建一条复盘、稍后再填指标」是正常用法，缺 `metrics`
    /// 不该让整条记录反序列化失败。
    #[serde(default)]
    pub metrics: OpsReviewMetrics,
    #[serde(default)]
    pub note: String,
    /// 一条观众原话。复盘结论的证据常常就是这一句——「多少人问价」要有原话
    /// 才算证据。留**原文**，不改写。空 = 没留样。
    #[serde(default)]
    pub comment_sample: String,
    /// 对发布前押注的对账结果。`None` = 还没对账 / 非定论复盘。
    #[serde(default)]
    pub prediction_verdict: Option<OpsPredictionVerdict>,
    #[serde(default)]
    pub created_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsEvidenceBar {
    pub name: String,
    /// 展示值，如 `1.8×`。
    pub val: String,
    /// 条长 0–100。
    pub pct: f64,
    /// 次要项（对照组）。`mut` 是 Rust 关键字，字段名要显式 rename。
    #[serde(rename = "mut", default, skip_serializing_if = "Option::is_none")]
    pub mut_: Option<bool>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsRule {
    #[serde(default)]
    pub id: String,
    pub name: String,
    pub rule: String,
    #[serde(default)]
    pub source: OpsRuleSource,
    #[serde(default)]
    pub status: OpsRuleStatus,
    #[serde(default)]
    pub confidence: f64,
    /// 证据性质。强度之外的另一半：这条结论凭什么这么说。
    #[serde(default)]
    pub basis: OpsRuleBasis,
    /// 样本量。这条结论基于多少个样本 —— `confidence` 的分母。
    ///
    /// 没有它，`confidence` 是自说自话：谁也不知道这条 0.7 是看了 3 条还是 30 条。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sampled_count: Option<u64>,
    /// 这条结论的依据是在什么时刻采到的（ISO）。
    ///
    /// 样本量说「看了多少」，这个说「什么时候看的」。少了它，结论会一直是
    /// 结论 —— 半个月前那批数据说的话，被当成今天的观察继续继承下去。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub sampled_at: Option<String>,
    #[serde(default)]
    pub evidence: String,
    /// 这条结论还缺什么。
    ///
    /// 「我没看到什么」原来只在上下文里，下一轮就蒸发了。写进台账，它才是一等公民：
    /// 下一轮读规则时，缺的那块是看得见的欠账。
    #[serde(default, skip_serializing_if = "Vec::is_empty")]
    pub gaps: Vec<String>,
    /// 对照条。由反思侧算好存下，前端只渲染。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub evidence_bars: Option<Vec<OpsEvidenceBar>>,
    #[serde(default)]
    pub created_at: String,
}

/// 一条运营方向：**一个平台一条**。
///
/// 字段分工不对称：`brief` 是人写的原话（可以很模糊），其余是 Agent 结构化
/// 出来的产物。两个方向共用同一平台会被 `validate_state` 拒掉——「每平台一条」
/// 是结构性的不变量，不是调用方约定。
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsDirection {
    #[serde(default)]
    pub id: String,
    pub platform: String,
    #[serde(default)]
    pub brief: String,
    #[serde(default)]
    pub positioning: String,
    #[serde(default)]
    pub audience: String,
    #[serde(default)]
    pub pillars: Vec<String>,
    #[serde(default)]
    pub goal: String,
    #[serde(default)]
    pub cadence: String,
    /// 内容类型（体裁）偏好：有序 slug，越前越主做。`active` 必须非空。
    #[serde(default)]
    pub content_types: Vec<OpsContentType>,
    #[serde(default)]
    pub status: OpsDirectionStatus,
    /// 待确认的修订。嵌套在记录里，所以采纳修订是一次原子写。
    ///
    /// **永远写出来**（没有就写 `null`），不能 `skip_serializing_if`：前端类型是
    /// `proposal: OpsDirectionProposal | null` —— 键缺失在前端拿到的是
    /// `undefined` 而不是 `null`，而 `undefined !== null` 为真，「有修订」就会
    /// 对每一条方向都成立：界面给每行都挂上「采纳 / 驳回」，点下去后端只能
    /// 报「没有待确认的修订」。
    #[serde(default)]
    pub proposal: Option<OpsDirectionProposal>,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
    /// 最近一次「定稿（生效）」的时刻。
    ///
    /// **永远写出来**（没有就写 `null`），理由同 `proposal`：前端类型是
    /// `finalizedAt: string | null`，键缺失在前端拿到 `undefined` 而不是
    /// `null`，而 `undefined !== null` 为真，「已定稿」就会对每一条方向都成立。
    ///
    /// 它跟 `updated_at` 不是一回事：`updated_at` 是「最后一次写」，Agent 提一次
    /// 修订就会刷新它 —— 拿它当「定稿于」是在撒谎。这个字段只记状态变成
    /// `active` 的那一刻，之后再写也不刷新。
    #[serde(default)]
    pub finalized_at: Option<String>,
    /// 最后一次写这条方向的是谁。
    ///
    /// **由 store 记，调用方写不了**（`upsert_direction` 开头就把补丁里的同名键
    /// 摘掉）—— 否则 Agent 能给自己造一个「人定的稿」的假事实，而界面上显示的
    /// 就是它。
    ///
    /// 它记的是**最后一次写**，不是「定稿那一刻是谁点的」：定稿之后谁又改了
    /// 别的字段，这两件事就分开了。「谁定的稿」是 `finalized_at` 那一刻的事，
    /// 「谁在改」是此刻的事 —— 界面要问的是后者。
    ///
    /// **永远写出来**（没有就写 `null`），理由同 `proposal` / `finalized_at`。
    #[serde(default)]
    pub last_touched_by: Option<OpsActor>,
    /// 最近一次「这条方向被交给 Agent 整理」的时刻。
    ///
    /// **由 store 记，调用方写不了**（`upsert_direction` 开头就把补丁里的同名键
    /// 摘掉）；派工本身是一个**动作**（补丁里的 `dispatch` 键），不是字段。
    ///
    /// 它回答的是「这条方向卡在谁那儿」：台账里没有派工这个事实时，一句原话
    /// 摆在那里既可能等人派给 Agent，也可能 Agent 正在整 —— 界面只能瞎猜，
    /// 猜成「等 Agent」的话人以为不用管，方向就永远停在那儿。
    ///
    /// 它记的是「至少派过一次」，不是「派的是哪一版原话」：人后来改了原话而
    /// 还没重新派，Agent 读到的是台账里的当前版本，语义不会错。
    ///
    /// **永远写出来**（没有就写 `null`），理由同 `proposal` / `finalized_at`。
    #[serde(default)]
    pub dispatched_at: Option<String>,
}

/// 谁动了这条记录。
///
/// **不是调用方自称的**：actor 由**进来的门**决定 —— 界面上的操作走 Tauri 命令
/// （`cmd_ops_upsert`），CLI 与 Agent 工具走管理 API（`ops_upsert_handler`）。
/// 载荷里没有这个键，Agent 想自称「用户」也没有地方自称。
///
/// 人手动跑 CLI 也记成 `Agent`：两个方向搞错的代价不一样 —— 把人的操作记成
/// Agent 只是让人多看一眼，把 Agent 的操作记成人会让人以为这事已经有人拍过
/// 板。宁可记错成 Agent。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OpsActor {
    User,
    #[default]
    Agent,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OpsDirectionStatus {
    #[default]
    Draft,
    Active,
}

/// 一条待确认的修订。
///
/// **没提到的字段 = 这次不改它**（`None`），不是「要清空」。修订常常只动一两个
/// 字段（`--proposal '{"positioning":"…","rationale":"…"}'`），拿空值覆盖会把
/// 方向里没参与讨论的内容整段抹掉。
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsDirectionProposal {
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub positioning: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub audience: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub pillars: Option<Vec<String>>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub goal: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub cadence: Option<String>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub content_types: Option<Vec<OpsContentType>>,
    /// 为什么要改。
    #[serde(default)]
    pub rationale: String,
    /// 支撑这次修订的证据。
    #[serde(default)]
    pub evidence: String,
    /// 提议时刻。写台账时若为空由 store 补上——界面要显示「什么时候提的」。
    #[serde(default)]
    pub proposed_at: String,
}

/// 一个工作区里、某个平台的账号：**一个平台一条**。
///
/// 这是「账号体系跟着工作区走」的落点。同一个平台在两个工作区里是两个不同的
/// 账号——各自的登录态存在各自的浏览器 profile 里（见
/// `src-tauri/src/browser_profile.rs`），互不可见。
///
/// `login_state` 是**缓存的确认**，不是实时状态：登录态的真正权威是浏览器
/// cookie，界面显示的是「上次确认登录成功」。cookie 掉了而这里还写着
/// `success` 是可能的，所以字段名不叫 `loggedIn`。
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsAccount {
    #[serde(default)]
    pub id: String,
    pub platform: String,
    /// 人给这个号起的名字（「露营装备小王」）。空 = 还没起。
    #[serde(default)]
    pub display_name: String,
    #[serde(default)]
    pub login_state: OpsLoginState,
    /// 上次确认登录状态的时刻（ISO 8601）。`None` = 从没确认过。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub last_checked_at: Option<String>,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
    /// 这个平台的开工预填默认。**不是**选题的 `form` / `formAspect`：那两个是
    /// 花钱授权凭据，缺省只有人能写；这里只是登录完的人给平台先定一档，
    /// 开工表单带出来、人仍可改。画幅硬门不变。`default_form` 为空时其余
    /// 默认不生效（没有「默认画幅」却不选形态的形状）。`None` = 清空。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub default_form: Option<OpsContentForm>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub default_aspect: Option<OpsAspect>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub default_duration_sec: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub default_max_images: Option<u32>,
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub default_word_count: Option<u32>,
}

/// 账号开工默认的取值范围。上限压着平台能力（`maxImages` / `maxBodyLength`）
/// 在 `upsert_account` 里逐平台查；这里的档位只拦明显离谱的数（0 张图 / 0 秒
/// 片子 / 百万字），让「填错了」在保存那一刻就报出来，而不是等下一轮开工。
const ACCOUNT_DEFAULT_LIMITS: (u32, u32, u32) = (600, 120, 20_000);

/// 登录态的缓存值。默认 `unknown` —— 最保守的那一档：没确认过就当没登录。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OpsLoginState {
    #[default]
    Unknown,
    Success,
    Expired,
}

/// 一条**评论线索**：观众在我们自己作品下面说的话。
///
/// 为什么单独存一条：复盘里只有 `metrics.comments`（评论**数**），那是结果。
/// 观众问「多少钱 / 哪里买 / 怎么用」才是需求本身——选题最该读的东西。
///
/// `comment_id` 是平台侧的评论 id，天然键是 `(platform, comment_id)`：同一段
/// 评论被反复采集只会合并成一条，不会堆出几十条重复。
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsClue {
    #[serde(default)]
    pub id: String,
    /// 平台 id。空 = 非法（线索必须知道是哪个平台的话）。
    #[serde(default)]
    pub platform: String,
    /// 我们自己那条素材（作品）。`None` = 还没归到具体素材。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub asset_id: Option<String>,
    /// 平台侧评论 id。**天然键的一半**，空 = 非法。
    #[serde(default)]
    pub comment_id: String,
    /// 楼中楼的上级评论 id。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub parent_comment_id: Option<String>,
    /// 评论者的平台 uid。没读到就空着——别拿昵称当身份，昵称会改。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub author_uid: Option<String>,
    #[serde(default)]
    pub author_name: String,
    /// 评论正文原文。截断也留着原文，不要改写。
    #[serde(default)]
    pub content: String,
    /// 这条评论在**谁的**作品下面。
    ///
    /// `own` = 我们自己的作品，是复盘输入；`benchmark` = 对标号的作品，
    /// 是获客线索。两件事的寿命不同（见 `prune_stale_benchmark_clues`），
    /// 所以必须分开存。老台账里没有这个字段，一律按 `own` 读 —— 那时
    /// 采集只有自己作品的评论这一条路。
    #[serde(default)]
    pub origin: OpsClueOrigin,
    /// 来源对标号。只有 `origin = benchmark` 时有值。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub benchmark_id: Option<String>,
    /// 这条评论所在作品的链接。对标号的作品下面才有，用来回看原文。
    #[serde(default, skip_serializing_if = "Option::is_none")]
    pub source_url: Option<String>,
    #[serde(default)]
    pub intent: OpsClueIntent,
    #[serde(default)]
    pub status: OpsClueStatus,
    /// 跟进备注。状态之外人工补充的判断。
    #[serde(default)]
    pub note: String,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

/// 线索来自**谁的作品**。
///
/// 不是「评论属于哪个平台」，而是这条评论挂在谁的作品下面 —— 它决定了这条
/// 线索是复盘材料还是获客线索，也决定了它能活多久：自己作品下的评论是长期
/// 复盘输入，对标号下面的意向客户只值几天（评论一直在变，三天前的「多少钱」
/// 今天再去回已经没有意义）。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OpsClueOrigin {
    /// 我们自己作品下的评论。默认档 —— 老台账没有这个字段，那时只有这一条路。
    #[default]
    Own,
    /// 对标号作品下的评论：采集意向客户，进获客清单。
    Benchmark,
}

/// 线索的**意图**分类：观众到底在问什么。
///
/// 不做细粒度 NLP：分类的用处是聚合（「这批线索里有多少人在问价」），
/// 档位越多，写的人越纠结、聚合越稀碎。
///
/// `Topic` 不是第五种"问法"，是另一种**信号**：前四类都在问这件商品，
/// `topic` 是在问我们「下一次拍什么」。它和 `price` 并列而不是另立集合，
/// 因为选题时要扫的是一张表 —— 两张表就要读两次，而 `intent` 已经够区分。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OpsClueIntent {
    /// 说不清在问什么。默认档——宁可归到「其他」也别硬猜。
    #[default]
    Other,
    /// 问价格 / 多少钱 / 有没有优惠。
    Price,
    /// 问在哪买 / 链接 / 有没有货。
    Where,
    /// 问怎么用 / 怎么装 / 适不适合我。
    HowTo,
    /// 想看这个题材 —— 观众自己点名要的内容。**不是**问商品。
    ///
    /// 选题的最强输入：它绕开了「我们猜受众要什么」，是受众直接说的。
    Topic,
}

/// 线索的处理状态。
///
/// `new` → `qualified` → `archived` 是流水；`qualified` = 值得拿来做选题的
/// 那几条。没进 `qualified` 的不是垃圾，可能只是还没看。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OpsClueStatus {
    #[default]
    New,
    /// 值得跟进。
    Qualified,
    /// 处理完了，留档。
    Archived,
}

/// 对标账号的来源。
///
/// `agent` = 我找的候选。这种**要等人点头**才落库——方向是策略，对标是
/// 策略的参照系，我自选自用等于没人复核。`user` = 人直接给的，人给的话
/// 本身就是授权。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OpsBenchmarkSource {
    #[default]
    User,
    Agent,
}

/// 对标账号的**参照档位**：我们跟它学什么。
///
/// 这是「怎么用这条记录」的机器可读标记，不是粉丝数快照——档位决定下游
/// （找选题 / 做稿 / 复盘）能不能直接照抄，还是只能看趋势：
/// - `role`（可选对象，×1–×5）：动作能直接学，选题与结构可仿。
/// - `partner`（伙伴，×1–×3）：同量级、同赛道，抄它的做法成本最低。
/// - `reference`（大佬，×100+）：只做趋势参照，**禁止**拿它的选题/封面/节奏当模板。
///
/// 默认 `role` 兼容存量记录（存量都来自「方向相近」的初始对标）。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OpsBenchmarkTier {
    #[default]
    Role,
    Partner,
    Reference,
}

/// 一条**对标账号**：方向相近、规模更大的参照系。
///
/// 只存「为什么对标它」和「核实到的证据」，**不存粉丝数快照**——存了就是个
/// 会过期的数字，过期后它变成一句谎。规模写进 `evidence`（"2026-11-16 公开页
/// 读到 38.2w 粉"），时间在文字里。
///
/// 天然键是 `(platform, profile_url)`：同一个主页反复加只合并成一条。
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsBenchmark {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub platform: String,
    /// 账号名 / 昵称。
    #[serde(default)]
    pub name: String,
    /// 主页链接。**天然键的一半**，空 = 非法。
    #[serde(default)]
    pub profile_url: String,
    /// 为什么对标它：定位上的相似点，不是「内容好」。
    #[serde(default)]
    pub why: String,
    /// 核实到的证据（规模、受众、更新频率……）。空 = 还没核实过。
    #[serde(default)]
    pub evidence: String,
    #[serde(default)]
    pub source: OpsBenchmarkSource,
    /// 参照档位：`role` / `partner` / `reference`。默认 `role`。
    #[serde(default)]
    pub tier: OpsBenchmarkTier,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

/// 一条**对标账号的爆款作品**：过了用户设的门槛、且在该号里排进前 N 的作品，
/// 连同它的互动数与两份分析。
///
/// **它不是选题**（`topics` 是「我们要做的东西」，`angle` 必填、`runId` 必挂一轮），
/// 也不是结论（`rules` 是从多条作品归纳出来的规律）。它是**观测**：某一条别人家的
/// 作品，在某个时刻读到的数，以及我们对这条作品的读解。
///
/// 为什么要有它：门槛和「爆款倍数」是两个问题。门槛是用户自己定的**绝对下限**
/// （「点赞过 500 的我才有兴趣拆」），倍数是**同号内部**的相对位置
/// （「这条是他自己平常的 8 倍」）。少了这一条记录，门槛判定的结果无处可查 ——
/// 面板上看不出「为什么这条进了清单、那条没进」。
///
/// 天然键是 `(platform, work_url)`：同一条作品被反复扫到只合并成一条，
/// 数字刷新、拆分更新。
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsHit {
    #[serde(default)]
    pub id: String,
    /// 属于哪个对标账号（`benchmarks[].id`）。空 = 非法。
    #[serde(default)]
    pub benchmark_id: String,
    #[serde(default)]
    pub platform: String,
    /// 作品页链接。**天然键的一半**，空 = 非法。
    #[serde(default)]
    pub work_url: String,
    /// 作品标题 / 封面文字。
    #[serde(default)]
    pub title: String,
    /// 作品发布时间。读不到就空着（不拿采集时刻冒充发布时间）。
    #[serde(default)]
    pub published_at: String,
    /// 点赞。`None` = 平台不给这个数（**不是 0**）。
    #[serde(default)]
    pub likes: Option<u64>,
    /// 收藏。`None` = 平台不给这个数。抖音主页卡片只给点赞约数，
    /// 收藏 / 评论要进作品页才有精确值。
    #[serde(default)]
    pub saves: Option<u64>,
    /// 评论。`None` = 平台不给这个数。
    #[serde(default)]
    pub comments: Option<u64>,
    /// 拆解分析（五层：选题 / 钩子 / 封面 / 结构 / 可借不可借）。
    #[serde(default)]
    pub deconstruction: String,
    /// 文案分析（标题公式 / 开头句式 / 正文分段 / 结尾引导）。
    #[serde(default)]
    pub copy_analysis: String,
    /// 视频风格标签：`talking-head` / `alien-science` / `ancient-absurd` /
    /// `brainhole` / `other`，空 = 还没标。对应 `aigc-video` 的四份
    /// `references/style-*.md`。选题定风格时按这个字段聚合爆款权重。
    #[serde(default)]
    pub style: String,
    /// 采样时刻：这些数字是什么时候读到的。数字会过期，这一刻是它的保鲜期起点。
    #[serde(default)]
    pub sampled_at: String,
    /// 内容形态：`image_text`（图文）/ `video`（视频），空串 = 未标。
    #[serde(default)]
    pub content_type: String,
    /// 封面图 https 链接。只存 URL 不落像素文件（原图/原片版权拆完即删；图链过期前端回退占位）。
    #[serde(default)]
    pub cover_url: String,
    /// 图文内页 https 图链。
    #[serde(default)]
    pub images: Vec<String>,
    /// 图文拆解 · 封面图设计。
    #[serde(default)]
    pub cover_design: String,
    /// 图文拆解 · 内容页设计（页序骨架）。
    #[serde(default)]
    pub page_design: String,
    /// 图文拆解 · 文字内容。
    #[serde(default)]
    pub text_content: String,
    /// 图文拆解 · 为何会抓住用户（留存 + 收藏/评论触发 + 可借/不可借）。
    #[serde(default)]
    pub why_it_works: String,
    /// 视频拆解 · 镜头设计表（`video-storyboard` 校验通过的 storyboard.csv）。
    #[serde(default)]
    pub shots: Vec<OpsHitShot>,
    /// 视频拆解 · 完整口播稿。
    #[serde(default)]
    pub voiceover: String,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

/// 爆款视频的一个镜头。所有字段带 `#[serde(default)]`，因为 `--shot` 传进来的
/// JSON 对象在 `merge_patch` 里只走整体反序列化、不会逐字段补默认值。
#[derive(Debug, Clone, Default, PartialEq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsHitShot {
    #[serde(default)]
    pub no: i64,
    #[serde(default)]
    pub start: String,
    #[serde(default)]
    pub end: String,
    #[serde(default)]
    pub duration: Option<f64>,
    #[serde(default)]
    pub shot_size: String,
    #[serde(default)]
    pub camera_move: String,
    #[serde(default)]
    pub visual: String,
    #[serde(default)]
    pub voice: String,
}

/// 一条**物料**：工作区里一个真实的原始文件（产品图、视频、竞品截图…）。
///
/// **和素材（`OpsAsset`）不是一回事。** 素材是「一条内容成品」——有正文、有封面、
/// 有状态机（`draft → ready → published`），是被制作出来的东西。物料是人投进来的
/// 原料，永远不会「ready」，也没有达成度。混进同一个集合的后果是面板指标被原料
/// 灌水：「制作中 +10」里九条是刚上传的产品图，「最该收尾」指向一张没人动过的图。
///
/// 所以物料**没有状态机**。「这个文件被哪条内容用过」是从素材侧反推的事实
/// （素材的 `sourceRef` / `topicId` 指向它），不是需要人来维护的字段——维护它
/// 就得在每次素材改动时同步，而漏同步的那一次会让一个用过的物料看起来没人用。
///
/// 天然键是 `path`：同一个工作区相对路径只该有一条记录。
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsMaterial {
    #[serde(default)]
    pub id: String,
    /// 文件名（带扩展名）。面板上直接显示，不截断也不改写。
    #[serde(default)]
    pub file_name: String,
    /// 工作区相对路径，如 `ops/materials/1.jpg`。**天然键**，空 = 非法。
    #[serde(default)]
    pub path: String,
    /// 这个文件是什么。人写的就是事实，Agent 扫描出来的只是推测。
    ///
    /// 空 = 还没人说过。**空不是「没有信息」，是「不知道」** —— 下游读到空
    /// 描述时该去问 / 去看，不该自己编一个填上。
    #[serde(default)]
    pub note: String,
    /// `note` 是谁写的。**由写入门决定，调用方写不了**（同 `OpsState` 里
    /// 方向的 `lastTouchedBy`）。
    ///
    /// 存在的理由：心跳 / 定时任务里 Agent 扫描产出的描述，如果和用户手写的
    /// 长得一模一样，下一轮 Agent 读到就**分不清哪些是自己猜的**，然后拿它去
    /// 写脚本、挑素材。这和「没有回读证据就置 published」是同一类错误 ——
    /// 让推测在事实源里伪装成事实。标出来之后，下游能区分「用户说的」和
    /// 「Agent 看着像」。
    ///
    /// `note` 为空时是 `None`（没有作者，不是「Agent 写的空串」）。
    #[serde(default)]
    pub note_source: Option<OpsActor>,
    /// 批次说明的原文（`brief.md` 之类）。空 = 这批没有说明。
    ///
    /// 存的是**原文**不摘编：入库时 Agent 摘一遍、做稿时再摘一遍，两次会不一样，
    /// 而人写的那段话才是唯一权威描述。
    #[serde(default)]
    pub brief: String,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

/// 一个 **SKU**：把同一商品的图片和文本资料聚成一组。
///
/// 图片和文本文件存的是 `ops/materials/` 下的工作区相对路径；一个文件最多
/// 属于一个 SKU（`validate_state` 和 `upsert_sku` 都拦），否则「这张图是哪个
/// 商品」会有两个答案。文本是规格、卖点、价格等说明，按给定顺序保存。
///
/// 天然键是 `name`：SKU 名称或编码全局唯一。
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsSku {
    #[serde(default)]
    pub id: String,
    #[serde(default)]
    pub name: String,
    #[serde(default)]
    pub images: Vec<String>,
    #[serde(default)]
    pub text_files: Vec<String>,
    #[serde(default)]
    pub texts: Vec<String>,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

/// 一次运营轮次里**看见的**一条输入：热榜上的一条热点，或对标号的一篇作品。
///
/// 存的是**当时的快照**，不是链接：热榜 5–10 分钟一刷，对标号的作品数据天天变。
/// 只存链接的话，下一轮点开看到的是另一个东西，而这条 run 会宣称「我当初是
/// 看这个做的」——那是假证据。
///
/// `kind` 和 [`OpsSourceRef`] 一样由 store 从 `url` 派生，写者碰不到。
#[derive(Debug, Clone, PartialEq, Eq, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsRunSource {
    pub url: String,
    pub kind: OpsSourceRefKind,
    /// 当时看到的标题原文。空 = 没读到标题（只拿到了链接）。
    pub title: String,
    /// 当时看到的那颗数字的原文，如 `"5633 赞"` / `"热度 86000"`。
    ///
    /// **不解析成数字**：同一个字段在不同平台是不同的量（播放 / 点赞 / 算法
    /// 分），解析出来就必须回答「这是哪一种」，而写的人往往不知道。留着原文，
    /// 读的人才判得出口径。
    pub metric: String,
    /// 这条输入来自哪条对标账号（`benchmarks[].id`）。`None` = 不是对标来的。
    pub benchmark_id: Option<String>,
    /// 这条输入来自本轮 `ops-signal` 扫的全网热榜（G173）。
    ///
    /// 不从 `url` / `kind` 推断：同一个作品链接既可能来自热榜也可能来自对标
    /// 拆解。Agent 新建 run 时至少一条要标 `true`（见 `upsert_run` 第 4 道门）。
    /// 旧数据没有这个字段，按 `false` 读。
    pub hotlist: bool,
}

/// 反序列化中转：`kind` 不读，从 `url` 重算；`hotlist` 是写者显式标的。
#[derive(Deserialize)]
#[serde(rename_all = "camelCase")]
struct RawRunSource {
    url: String,
    #[serde(default)]
    title: String,
    #[serde(default)]
    metric: String,
    #[serde(default)]
    benchmark_id: Option<String>,
    #[serde(default)]
    hotlist: bool,
}

impl<'de> Deserialize<'de> for OpsRunSource {
    fn deserialize<D>(deserializer: D) -> Result<Self, D::Error>
    where
        D: serde::Deserializer<'de>,
    {
        let raw = RawRunSource::deserialize(deserializer)?;
        Ok(OpsRunSource {
            kind: classify_source_url(&raw.url),
            url: raw.url,
            title: raw.title,
            metric: raw.metric,
            benchmark_id: raw.benchmark_id,
            hotlist: raw.hotlist,
        })
    }
}

/// 一次**运营轮次**：从「这一轮看了什么」到「这一轮做出来什么」的容器。
///
/// **为什么要有它**：选题、素材、复盘都是单条记录，串得起来（`asset.topicId`、
/// `review.assetId`），但「这一轮为什么选了这条、另一条为什么毙了、当时参考的
/// 是哪条热点和哪几篇对标作品」无处可落 —— hotspot 简报明确不落库（H5），
/// 对标分析结论沉在 `rules` 里，选题方案在 `form` 授权之前没有落点（O1）。
/// 结果是一周后回看台账，只能看到「有这几条内容」，还原不出当时的判断过程。
///
/// **不存「阶段」字段。** 这一轮走到哪一段，从它产出的选题（→ 素材 → 复盘）
/// 派生得出来；存一份就是第二份真相，两边一旦不同步，界面显示的和实际做的
/// 是两回事。容器只存**输入**和**当时的判断**，产出全部由子项反指（`topic.runId`）。
///
/// 「每个 run 走完整个流程」结构上做不到：`form` 只有人能写、发布要有人看着
/// 页面并回读证据、对标候选要人点头 —— 三道门都会让一轮提前结束。所以一轮的
/// 正常终态是「停在哪 + 为什么停」，不是「完成 / 未完成」。
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsRun {
    #[serde(default)]
    pub id: String,
    /// 这一轮针对的平台。空 = 通盘扫、还没定平台。
    #[serde(default)]
    pub platform: String,
    /// 这一轮要达成什么（「给干菌子找一条能做的角度」）。一句话，不写成清单。
    #[serde(default)]
    pub goal: String,
    /// 采样时刻：这批输入是**什么时候**看见的（ISO 8601）。
    ///
    /// 和 `createdAt` 分开：补录上一轮时这两个不是同一个值，而「输入是什么时候
    /// 看到的」决定了它是不是已经过期（热榜半衰期 0–4 小时）。
    #[serde(default)]
    pub sampled_at: String,
    /// 这一轮看见的输入，封盘快照。顺序即当时的浏览顺序。
    #[serde(default)]
    pub sources: Vec<OpsRunSource>,
    /// 这一轮的结论：为什么推这条 / 为什么这一轮不推。
    #[serde(default)]
    pub conclusion: String,
    /// 停在哪、为什么停（「抖音登录态失效，对标段整段空转」）。空 = 没提前停。
    #[serde(default)]
    pub blocked_on: String,
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsStyle {
    #[serde(default)]
    pub id: String,
    pub name: String,
    #[serde(default)]
    pub summary: String,
    #[serde(default)]
    pub tone: String,
    #[serde(default)]
    pub sentences: Vec<String>,
    #[serde(default)]
    pub opening: String,
    #[serde(default)]
    pub structure: String,
    #[serde(default)]
    pub words: Vec<String>,
    #[serde(default)]
    pub avoid: Vec<String>,
    #[serde(default)]
    pub samples: Vec<String>,
    #[serde(default)]
    pub updated_at: String,
}

/// 工作区级的运营自动化设置。**单例**，形状同 [`OpsStyle`]：固定 id
/// `"settings"`，补丁合并，没有第二份。
///
/// 为什么放在台账里而不是 `~/.hamuna/config.json`：这台机器上可以有几个工作区，
/// 各自卖不同的东西、用不同的号。「无人值守发布」授权到号、授权到内容，
/// 不是授权到这台机器 —— 放全局等于在 A 工作区授权，B 工作区也一起放开。
///
/// `auto_run` 同时也是**形态授权**（见 [`OpsSettings::agent_may_set_form`]）：
/// 无人值守那条链的第一步就是写选题形态，授权了整条流程却卡在第一步等于没授权。
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsSettings {
    #[serde(default)]
    pub id: String,
    /// 允许 Agent 自己定选题形态（`form` / `formAspect`）。窄授权。
    #[serde(default)]
    pub agent_may_set_form: bool,
    /// 无人值守跑完整一轮，含发布。宽授权，蕴含 `agent_may_set_form`。
    #[serde(default)]
    pub auto_run: bool,
    /// 每天自动复盘。默认开 —— 复盘是只读的，不开反而让闭环断掉。
    #[serde(default = "default_true")]
    pub auto_review: bool,
    /// 自动采集对标号作品下的评论，找意向客户。
    #[serde(default)]
    pub auto_fetch_comments: bool,
    /// 评论采集的范围。没有它「自动抓评论」就是一个没有刻度的开关。
    #[serde(default)]
    pub comment_scan: OpsCommentScan,
    /// 爆款门槛：一条对标作品要达到多少互动量才算「值得拆」。
    ///
    /// **绝对下限**，不是倍数 —— 用户能拿它对着自己心里的数（这条得有一万赞
    /// 才值得我拆）。倍数口径（该号中位数的 N 倍）由采集那一步负责，见
    /// `OpsViralThreshold`。
    #[serde(default)]
    pub viral_threshold: OpsViralThreshold,
    /// 判线索用的模型。`null`（或空 provider） = 跟会话用同一个 provider。
    ///
    /// 只存**引用**（provider id + model id），不存 baseUrl / apiKey：那份密钥
    /// 住在 `~/.hamuna/config.json`，台账会被 git 同步、会被人拷走，密钥进来
    /// 就等于带出去了。
    #[serde(default)]
    pub ops_model: Option<OpsModelRef>,
    /// 给判线索模型看的提示词：我们认为哪些话是在问价 / 问在哪买 / 点题。
    ///
    /// 它是**提示**，不是正则。写成词表是让人能直接改，判不判得出来由模型读
    /// 完整句意决定 —— 退回到字面匹配就失去换模型的意义了。
    #[serde(default)]
    pub clue_hints: String,
    /// 默认配音音色（Edge TTS 的 voice id，如 `zh-CN-XiaoxiaoNeural`）。空串 = 用
    /// 内置 edge-tts 的默认音色，所以这里不强制非空 —— 但**必须**带
    /// `serde(default)`：漏了它，老台账（没有这个字段）会整份反序列化失败。
    #[serde(default = "default_tts_voice")]
    pub tts_voice: String,
    #[serde(default)]
    pub updated_at: String,
}

fn default_true() -> bool {
    true
}

/// 判线索用的模型引用。两个字段都是 id，不是配置本身。
#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsModelRef {
    /// provider id，如 `custom-1795411164697-71lz4k7`。空 = 跟会话。
    #[serde(default)]
    pub provider_id: String,
    /// 模型 id，如 `hamuna-coding`。空 = 用该 provider 的 primary model。
    #[serde(default)]
    pub model: String,
}

/// 默认音色：Edge TTS 中文女声（与内置 edge-tts MCP 的默认音色一致）。
fn default_tts_voice() -> String {
    "zh-CN-XiaoxiaoNeural".to_string()
}

/// 旧版 Kokoro 音色 id 没有连字符（如 `zf_xiaobei`）；读到这类存量值时回落到默认音色。
fn migrate_legacy_tts_voice(voice: &str) -> String {
    let trimmed = voice.trim();
    if trimmed.is_empty() || trimmed.contains('-') {
        voice.to_string()
    } else {
        default_tts_voice()
    }
}

/// 一轮评论采集看多少。
///
/// 三个刻度缺一不可：只看一个号看不出行业，只看一条作品看不出人，跑太勤
/// 既浪费采集时间也把同一批评论反复读一遍（虽然有天然键去重）。
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsCommentScan {
    /// 每个对标号看几条**爆款**作品（不是「最近几条」，按互动量排序）。
    #[serde(default = "default_benchmark_works")]
    pub benchmark_works: u32,
    /// 每条作品看前多少条评论。
    #[serde(default = "default_comments_per_work")]
    pub comments_per_work: u32,
    /// 每隔几小时跑一次。
    #[serde(default = "default_interval_hours")]
    pub interval_hours: u32,
    /// 只看这个号**最近多少天**发布的作品。
    ///
    /// 跟保鲜期 `BENCHMARK_CLUE_TTL_DAYS` 是两件事：那个管「线索留多久」，
    /// 这个管「该号哪些作品值得进候选池」。置顶的半年老爆款评论区早没人看了，
    /// 采来只是一份过期名单。
    #[serde(default = "default_scan_window_days")]
    pub window_days: u32,
}

impl Default for OpsCommentScan {
    fn default() -> Self {
        Self {
            benchmark_works: default_benchmark_works(),
            comments_per_work: default_comments_per_work(),
            interval_hours: default_interval_hours(),
            window_days: default_scan_window_days(),
        }
    }
}

fn default_benchmark_works() -> u32 {
    5
}
fn default_comments_per_work() -> u32 {
    20
}
fn default_interval_hours() -> u32 {
    24
}
fn default_scan_window_days() -> u32 {
    30
}

/// 爆款门槛：一条对标作品要达到多少互动量才算「值得拆」。
///
/// **三个数都是下限，全都要达到**（某一项设 `None` = 不看这一维，只看设了的那几项）。
/// 为什么是「全部」而不是「任一」：三项的量级天然不同（点赞 ≫ 收藏 ≫ 评论），
/// 任一项达标就放行等于「评论够多就算爆款」—— 一条 20 评论的日常作品照样进池，
/// 采集量翻几倍而样本质量下降。三个维度都要够大，才是「这条作品真的炸了」。
///
/// 只关心一个信号时，把另外两项设 `None` —— 于是「只看点赞过万的」就是
/// `minLikes=10000`、另两项 `None`。**没有「关掉一项」这个动作**：用户想要
/// 「只看点赞」时会以为门槛是叠加的，结果一条点赞 12000 收藏 3 的作品被丢掉，
/// 而那恰恰是只关心点赞时最该看的样本。
///
/// 每个指标可以单独留空（`None` = 平台不给这个数 / 不看这一维）。抖音主页卡片
/// 只给点赞约数，收藏与评论要进作品页才有精确值 —— 采集时读到什么就存什么，
/// 不拿别的数顶替。
///
/// 门槛是**用户口径**：由这个工作区的人定，改了立刻生效。它只决定「哪些作品
/// 进采集范围」，不改变「什么内容会爆」的判断口径 —— 那是相对倍数的事
/// （见 `ops-benchmark-analysis/references/viral-patterns.md` 第一节）。
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsViralThreshold {
    /// 点赞下限。`None` = 不看这一维。
    ///
    /// **「键缺失」与「显式 null」是两件事**：键缺失 = 没写过这一项 → 用缺省；
    /// 显式 `null` = 用户在这一维留空 → 不看这一维。`#[serde(default = ...)]`
    /// 而不是 `#[serde(default)]` 就是为了分开这两者 —— 后者让「只改了点赞门槛」
    /// 的补丁把另外两维悄悄变成「不看」，而用户以为自己只动了一项。
    #[serde(default = "default_min_likes")]
    pub min_likes: Option<u64>,
    /// 收藏下限。`None` = 不看这一维。
    #[serde(default = "default_min_saves")]
    pub min_saves: Option<u64>,
    /// 评论下限。`None` = 不看这一维。
    #[serde(default = "default_min_comments")]
    pub min_comments: Option<u64>,
}

impl Default for OpsViralThreshold {
    fn default() -> Self {
        Self {
            min_likes: default_min_likes(),
            min_saves: default_min_saves(),
            min_comments: default_min_comments(),
        }
    }
}

/// 默认点赞下限。对应「这条作品得有人推才值得拆」。
///
/// 返回 `Option` 而不是裸 `u64`：它同时是 `#[serde(default = ...)]` 的钩子，
/// 而 serde 那个位置要的是 `Option<u64>`（缺键 → 缺省，显式 `null` → 不看这一维）。
fn default_min_likes() -> Option<u64> {
    Some(1000)
}
/// 默认收藏下限。收藏是「内容有用」的信号，门槛比点赞低一档。
fn default_min_saves() -> Option<u64> {
    Some(100)
}
/// 默认评论下限。评论是「有人接话」的信号，门槛最低。
fn default_min_comments() -> Option<u64> {
    Some(20)
}

/// 获客线索的保鲜期。**只对 `origin = benchmark` 且仍是 `new` 的线索生效**：
/// 别人作品下的「多少钱」三天后再回已经没意义，而人已经判过的（`qualified`）
/// 和留档的（`archived`）是人做出的判断，不能按时间抹掉。
pub const BENCHMARK_CLUE_TTL_DAYS: i64 = 3;

/// 对标拆解中间产物的兜底寿命。`ops-pipeline/SKILL.md`「每轮开跑前：清过期
/// 拆解产物」里的 7 天是同一个数 —— 改一处必须改另一处。
pub const BENCHMARK_REF_TTL_DAYS: i64 = 7;

impl OpsSettings {
    /// 形态授权：窄授权，或宽授权蕴含。
    pub fn agent_may_set_form(&self) -> bool {
        self.agent_may_set_form || self.auto_run
    }
}

/// `ops/state.json` 的完整形态。
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsState {
    pub version: u32,
    /// 每平台一条。唯一性由 `validate_state` 守。
    #[serde(default)]
    pub directions: Vec<OpsDirection>,
    /// 每平台一条。账号清单是**工作区级**的——新建工作区就是一套新账号体系。
    #[serde(default)]
    pub accounts: Vec<OpsAccount>,
    #[serde(default)]
    pub topics: Vec<OpsTopic>,
    #[serde(default)]
    pub assets: Vec<OpsAsset>,
    #[serde(default)]
    pub reviews: Vec<OpsReview>,
    #[serde(default)]
    pub rules: Vec<OpsRule>,
    /// 评论线索（观众在我们作品下面说的话）。天然键 `(platform, comment_id)`。
    #[serde(default)]
    pub clues: Vec<OpsClue>,
    /// 对标账号的爆款作品。天然键 `(platform, work_url)`。见 [`OpsHit`]。
    #[serde(default)]
    pub hits: Vec<OpsHit>,
    /// 对标账号。天然键 `(platform, profile_url)`。
    #[serde(default)]
    pub benchmarks: Vec<OpsBenchmark>,
    /// 物料：工作区 `ops/materials/` 里的原始文件。天然键 `path`。
    ///
    /// 和 `assets` 是两件事 —— 见 [`OpsMaterial`] 的注释。
    #[serde(default)]
    pub materials: Vec<OpsMaterial>,
    /// SKU：商品图片 + 文本的分组。天然键 `name`。见 [`OpsSku`]。
    #[serde(default)]
    pub skus: Vec<OpsSku>,
    /// 运营轮次：输入快照 + 结论。产出通过 `topic.runId` 反指。
    #[serde(default)]
    pub runs: Vec<OpsRun>,
    #[serde(default)]
    pub style: Option<OpsStyle>,
    /// 工作区级的自动化设置。单例，见 [`OpsSettings`]。
    #[serde(default)]
    pub settings: Option<OpsSettings>,
}

impl OpsState {
    /// 合法空骨架。文件不存在时用它——不因为「读不到」就顺手建一个文件，
    /// 那是第二个写者。
    pub fn empty() -> Self {
        Self {
            version: OPS_STATE_VERSION,
            directions: Vec::new(),
            accounts: Vec::new(),
            topics: Vec::new(),
            assets: Vec::new(),
            reviews: Vec::new(),
            rules: Vec::new(),
            clues: Vec::new(),
            hits: Vec::new(),
            benchmarks: Vec::new(),
            materials: Vec::new(),
            skus: Vec::new(),
            runs: Vec::new(),
            style: None,
            settings: None,
        }
    }
}

/// 记录类型。删除时用来指明删哪一条。
#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub enum OpsItemKind {
    Direction,
    Account,
    Topic,
    Asset,
    Review,
    Rule,
    Style,
    Clue,
    /// 对标账号的爆款作品（观测 + 两份分析）。见 [`OpsHit`]。
    Hit,
    Benchmark,
    Material,
    Sku,
    Run,
    Settings,
}

impl OpsItemKind {
    pub fn as_str(&self) -> &'static str {
        match self {
            OpsItemKind::Direction => "direction",
            OpsItemKind::Account => "account",
            OpsItemKind::Topic => "topic",
            OpsItemKind::Asset => "asset",
            OpsItemKind::Review => "review",
            OpsItemKind::Rule => "rule",
            OpsItemKind::Style => "style",
            OpsItemKind::Clue => "clue",
            OpsItemKind::Hit => "hit",
            OpsItemKind::Benchmark => "benchmark",
            OpsItemKind::Material => "material",
            OpsItemKind::Sku => "sku",
            OpsItemKind::Run => "run",
            OpsItemKind::Settings => "settings",
        }
    }
}

/// 写入载荷：一个 JSON 对象。`kind` 指明实体类型，其余键是这次要写的字段。
///
/// **为什么是「补丁」而不是「完整实体」**：写者有三种（`hamuna ops` CLI、
/// 运营界面、跑 skill 的 Agent），它们几乎从不是「重建整条记录」，而是
/// 「改其中几个字段」。让写者负责回填没改的字段，等于把实体结构复制到每个
/// 写者里——加一个字段要改三处，而且三处迟早漂移。合并在 store 里做一次
/// （在锁内），写者只发自己动过的那几个键。
///
/// 合并是**深一层**的：嵌套对象（如复盘的 `metrics`）逐键合并，否则
/// 「只改播放量」会把其余五个指标抹掉。
#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsUpsert {
    pub kind: OpsItemKind,
    /// 实体字段。`kind` 之外的键都在这里。
    #[serde(flatten)]
    pub fields: serde_json::Map<String, serde_json::Value>,
}

// ── 校验 ────────────────────────────────────────────────────────────

fn check_ids<'a>(kind: &str, ids: impl Iterator<Item = &'a str>) -> Result<(), String> {
    let mut seen: HashSet<&str> = HashSet::new();
    for id in ids {
        if id.trim().is_empty() {
            return Err(format!("{} id cannot be empty", kind));
        }
        if !seen.insert(id) {
            return Err(format!("Duplicate {} id: {}", kind, id));
        }
    }
    Ok(())
}

fn check_platform(platform: &str) -> Result<(), String> {
    if OPS_PLATFORM_IDS.contains(&platform) {
        Ok(())
    } else {
        Err(format!("Unknown platform id: {}", platform))
    }
}

/// 对标主页链接的**规范形态**：天然键只用它比，不用原串比。
///
/// 为什么不能只 `trim()` 后比原串：同一个小红书主页，用户复制一次带
/// `?from_tab_name=main`，Agent 记一次不带，面板再手打一次少个 `www.` ——
/// 三条记录长得不一样但指向同一个号，去重就形同虚设（「我们有 3 个对标」
/// 其实是一家）。这几个变体在真实链接里全都会出现，不是理论情形。
///
/// 归一化只做**不改变指向**的动作：小写 scheme/host、去掉 `www.`、去掉默认端口、
/// 去掉 fragment、去掉尾斜杠、去掉追踪参数。**path 原样保留**（`/user/MS4wLj`
/// 里的大小写是账号 id 的一部分，改了就认错人）。
///
/// 解析失败的串退回 `trim()` 原值 —— 手写的台账里可能有非 URL 的东西（老数据 /
/// 笔记式备注），把它变成空串会让整份台账读不出来，那比重复一条更坏。
pub fn canonical_benchmark_url(raw: &str) -> String {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return String::new();
    }
    let Ok(mut url) = tauri::Url::parse(trimmed) else {
        return trimmed.to_string();
    };
    if url.scheme() != "http" && url.scheme() != "https" {
        return trimmed.to_string();
    }
    // **http 一律升 https。** 这五个平台现在全站 301 到 https，同一个号不可能
    // 一半只在 http 上；留着两种 scheme 就等于「旧链接复制一条、新链接再一条」，
    // 去重又回到原点。这是归一化里唯一一处改了 scheme 的动作 —— 它不改指向。
    // 残留：只服务 http 的站会被改写成 https，可能 404。支持的 7 个平台都不是。
    let _ = url.set_scheme("https");
    url.set_fragment(None);
    // 平台在分享链接里塞的定位参数：去掉不影响指向，留着就会让同一个主页算两条。
    let kept: Vec<(String, String)> = url
        .query_pairs()
        .filter(|(key, _)| !is_tracking_param(key))
        .map(|(key, value)| (key.into_owned(), value.into_owned()))
        .collect();
    if kept.is_empty() {
        url.set_query(None);
    } else {
        url.query_pairs_mut().clear().extend_pairs(kept);
    }
    // `www.` 只去一次：`www.douyin.com` 与 `douyin.com` 是同一个站
    // （实测都 301 到 www），但 `www2.` 之类不是。
    if let Some(bare) = url
        .host_str()
        .and_then(|host| host.strip_prefix("www."))
        .filter(|bare| !bare.is_empty())
        .map(|bare| bare.to_string())
    {
        let _ = url.set_host(Some(&bare));
    }
    // `Url::to_string()` 会把 scheme/host 小写、补默认端口、根路径补尾斜杠。
    // 只脱一层尾斜杠 —— `trim_end_matches` 会把 `/a//` 也吃掉，改掉 path。
    let canonical = url.to_string();
    canonical.strip_suffix('/').unwrap_or(&canonical).to_string()
}

/// 分享链接里的定位 / 埋点参数。只列确定无意义的：`from_tab_name`（从哪个 Tab
/// 点进来的）、`share_token` / `share_from` / `utm_*`（渠道来源）。
/// **不碰 `id` / `user` / `sec_uid` 这类**——它们是账号身份本身。
fn is_tracking_param(key: &str) -> bool {
    matches!(
        key,
        "from_tab_name" | "share_token" | "share_from" | "share_source" | "timestamp" | "xsec_source"
    ) || key.starts_with("utm_")
}

/// 写入时校一条来源线索。
///
/// 只要求「单个可解析的 http(s) URL」：这条规则同时挡住了「URL + 日期 + 一段
/// 中文说明（待补）」那种整段笔记，也正是它让 [`classify_source_url`] 的分类
/// 有意义 —— 一串混着说明文字的字符串既不是作品也不是主页。
///
/// 相对路径（`ops/assets/imported/...`）在这里被拒：来源线索指的是**平台上的
/// 东西**，指回工作区内部的原料是素材的 `sourceRef` 字段，不是这里。
fn validate_source_ref(raw: &str) -> Result<(), String> {
    let trimmed = raw.trim();
    if trimmed.is_empty() {
        return Err("[ops-store] sourceRefs entry cannot be empty".to_string());
    }
    // 先把「URL 后面跟了一段说明」挡掉。`Url::parse` 会把空格和中文当成 path
    // 的一部分（百分号编码），`https://www.douyin.com/hot 2026-11-23 条目…`
    // 解析成功、scheme 也对，单看 parse 结果根本分不出来 —— 但单个 URL 里
    // 不会有空白字符，这是唯一实测管用的判据。
    if trimmed.chars().any(char::is_whitespace) {
        return Err(format!(
            "[ops-store] sourceRefs entry must be a single http(s) URL, got: {} — \
             put the note in --note instead",
            trimmed
        ));
    }
    match tauri::Url::parse(trimmed) {
        Ok(url) if url.scheme() == "http" || url.scheme() == "https" => Ok(()),
        _ => Err(format!(
            "[ops-store] sourceRefs entry must be a single http(s) URL, got: {} — \
             put the note in --note instead",
            trimmed
        )),
    }
}

/// 一条来源线索指向作品还是主页。
///
/// **判据是 host 属于已知平台 + path 的形状**，不是「path 里有没有 `/user/`」。
/// 只认 path 会让 `https://docs.example.com/user/guide` 这种被认成主页；只认
/// host 又分不出同一个域下的作品页和主页。两个一起才够。
///
/// 认不出的（非 http(s)、非已知平台、整段笔记文字）一律 `Other` —— 分类器
/// 只做能确定的事，猜错的代价是「爆款清单」里混进一条主页，那不是它能修的。
pub fn classify_source_url(raw: &str) -> OpsSourceRefKind {
    let trimmed = raw.trim();
    // 含空白 = 不是单个 URL，多半是「URL + 说明」的老笔记。`Url::parse` 会把
    // 后半段当 path 编码进去而不报错，所以必须显式挡。
    if trimmed.chars().any(char::is_whitespace) {
        return OpsSourceRefKind::Other;
    }
    let Ok(url) = tauri::Url::parse(trimmed) else {
        return OpsSourceRefKind::Other;
    };
    if url.scheme() != "http" && url.scheme() != "https" {
        return OpsSourceRefKind::Other;
    }
    let Some(host) = url.host_str().map(|h| h.strip_prefix("www.").unwrap_or(h)) else {
        return OpsSourceRefKind::Other;
    };
    if !is_known_platform_host(host) {
        return OpsSourceRefKind::Other;
    }
    // 平台主页的 path 特征。各平台改版会换路径，这张表是**当前实测**的形状；
    // 认不出宁可归 `other`（对 z 类路径），也不要把作品页误标成主页（那会让
    // 爆款清单漏掉它）。
    //
    // 分段按**大小写不敏感**比：`/User/xxx` 也是同一个主页，URL path 大小写
    // 敏感所以不能靠它；但 `sec_uid` 里的大小写是账号 id 的一部分，所以只
    // 拿分段来比、不碰后面的片段。
    //
    // 三个看不出「首段 + 最多两段」的平台：
    // - 小红书主页是 `/user/profile/<id>`，三段。
    // - B 站主页是**独立子域** `space.bilibili.com/<mid>`，path 首段是数字。
    // - 公众号主页是 `mp.weixin.qq.com/profile?...`（查询串不进 path）。
    // 判据是**首段**，不看总段数：作品页的首段是 `video` / `explore` / `note` /
    // `item` / `question` 这类，没有任何平台把作品挂在 `user` / `profile` /
    // `people` / `space` 下面。所以首段命中就是主页，几段都算。
    let path = url.path();
    let head = path
        .split('/')
        .find(|s| !s.is_empty())
        .map(|s| s.to_ascii_lowercase());
    let is_profile = host == "space.bilibili.com"
        || head
            .as_deref()
            .is_some_and(|head| matches!(head, "user" | "profile" | "people" | "space"));
    if is_profile {
        OpsSourceRefKind::Profile
    } else {
        OpsSourceRefKind::Work
    }
}

/// 七个平台及其常见播放域。清单本身在 `src/shared/socialPlatforms.ts`；这里
/// 只记「指向这个站的链接算不算线索」，不重复平台规格里的任何业务字段。
fn is_known_platform_host(host: &str) -> bool {
    matches!(
        host,
        "douyin.com"
            | "iesdouyin.com"
            | "xiaohongshu.com"
            | "xhslink.com"
            | "kuaishou.com"
            | "channels.weixin.qq.com"
            | "bilibili.com"
            | "b23.tv"
            | "zhihu.com"
            | "mp.weixin.qq.com"
    ) || host.ends_with(".douyin.com")
        || host.ends_with(".xiaohongshu.com")
        || host.ends_with(".kuaishou.com")
        || host.ends_with(".bilibili.com")
        || host.ends_with(".zhihu.com")
}

/// 合并台账里已经写进去的重复对标。返回是否真的合并过（调用方据此决定写回）。
///
/// **为什么要在读侧合并**：去重规则是这轮才有的，老台账里已经躺着重复记录。
/// 只加校验的话，用户一打开面板就是 `Duplicate benchmark` 报错，整份台账读不出来
/// —— 那是拿一个新规则把用户的数据锁死。
///
/// 合并口径（保留最早的那条，空字段从其余条补齐）：
/// - 留 `created_at` 最早的，它代表「我们什么时候开始对标这个号」。
/// - `name` / `why` / `evidence` 空的从被删的那些补上；**非空的不覆盖** ——
///   后来的记录不该改写先到的那条。
/// - `source` 只要有一条是 `user` 就是 `user`（人给过的话本身就是授权）。
/// - 被删掉的 id 直接丢；台账里没有任何字段引用 benchmark id。
fn merge_duplicate_benchmarks(state: &mut OpsState) -> bool {
    if state.benchmarks.len() < 2 {
        return false;
    }
    // 按规范键分组，同时记住首次出现的位置，保持台账原有顺序。
    let mut groups: HashMap<(String, String), Vec<usize>> = HashMap::new();
    for (index, benchmark) in state.benchmarks.iter().enumerate() {
        groups
            .entry((
                benchmark.platform.clone(),
                canonical_benchmark_url(&benchmark.profile_url),
            ))
            .or_default()
            .push(index);
    }
    if groups.len() == state.benchmarks.len() {
        return false;
    }

    let mut merged: Vec<OpsBenchmark> = Vec::with_capacity(groups.len());
    let mut consumed = vec![false; state.benchmarks.len()];
    for index in 0..state.benchmarks.len() {
        if consumed[index] {
            continue;
        }
        let key = (
            state.benchmarks[index].platform.clone(),
            canonical_benchmark_url(&state.benchmarks[index].profile_url),
        );
        let indices = groups.get(&key).cloned().unwrap_or_default();
        // 组内按 createdAt 升序；空 createdAt 视为最晚（没有时间不等于更早）。
        let mut ordered = indices.clone();
        ordered.sort_by(|a, b| {
            let left = &state.benchmarks[*a].created_at;
            let right = &state.benchmarks[*b].created_at;
            match (left.is_empty(), right.is_empty()) {
                (true, true) => std::cmp::Ordering::Equal,
                (true, false) => std::cmp::Ordering::Greater,
                (false, true) => std::cmp::Ordering::Less,
                (false, false) => left.cmp(right),
            }
        });
        let keeper = ordered[0];
        let mut record = state.benchmarks[keeper].clone();
        for duplicate_index in ordered.iter().skip(1) {
            let duplicate = &state.benchmarks[*duplicate_index];
            if record.name.is_empty() {
                record.name = duplicate.name.clone();
            }
            if record.why.is_empty() {
                record.why = duplicate.why.clone();
            }
            if record.evidence.is_empty() {
                record.evidence = duplicate.evidence.clone();
            }
            if duplicate.source == OpsBenchmarkSource::User {
                record.source = OpsBenchmarkSource::User;
            }
        }
        record.profile_url = canonical_benchmark_url(&record.profile_url);
        for duplicate_index in &ordered {
            consumed[*duplicate_index] = true;
        }
        merged.push(record);
    }
    state.benchmarks = merged;
    true
}

/// 读回来的数据必须先过这一关。`state.json` 是人可编辑的文件，坏数据要**报错**
/// 而不是悄悄被当成合法值继续用。
///
/// 不做引用完整性校验（复盘指向不存在的素材不报错）：删一条选题不该连带删掉
/// 它的素材，界面也会把「找不到素材」显示成空标题而不是崩掉。
pub fn validate_state(state: &OpsState) -> Result<(), String> {
    if state.version != OPS_STATE_VERSION {
        return Err(format!(
            "Unsupported ops state version {} (expected {})",
            state.version, OPS_STATE_VERSION
        ));
    }

    check_ids("topic", state.topics.iter().map(|t| t.id.as_str()))?;
    check_ids("asset", state.assets.iter().map(|a| a.id.as_str()))?;
    check_ids("review", state.reviews.iter().map(|r| r.id.as_str()))?;
    check_ids("rule", state.rules.iter().map(|r| r.id.as_str()))?;
    check_ids("direction", state.directions.iter().map(|d| d.id.as_str()))?;
    check_ids("account", state.accounts.iter().map(|a| a.id.as_str()))?;
    check_ids("clue", state.clues.iter().map(|c| c.id.as_str()))?;
    check_ids("benchmark", state.benchmarks.iter().map(|b| b.id.as_str()))?;
    check_ids("material", state.materials.iter().map(|m| m.id.as_str()))?;
    check_ids("sku", state.skus.iter().map(|s| s.id.as_str()))?;
    check_ids("run", state.runs.iter().map(|r| r.id.as_str()))?;

    // 轮次的输入是**快照**，URL 是一次性读完就再也不变的证据。形状不正的
    // URL（带说明文字的老笔记、空串）在读的时候不报错（那会让整份台账读不
    // 出来），但新写入的值里混进这种条目，这一轮「参考了什么」就永远指不回
    // 去。所以只在**这一轮真的动了 sources 的那次写**里校验 —— 见
    // `upsert_run`；这里不按整份记录校验。
    for run in &state.runs {
        for source in &run.sources {
            if source.url.trim().is_empty() {
                return Err(format!("Run {} has a source with an empty url", run.id));
            }
        }
    }

    // 天然键是 `path`：同一路径两条记录会让上传流程按路径查到其中一条、
    // 覆盖另一条，而「查到哪条」决定了用户写的描述会不会被 Agent 的覆盖掉。
    let mut seen_material_paths: HashSet<&str> = HashSet::new();
    for material in &state.materials {
        if material.path.trim().is_empty() {
            return Err(format!("Material {} requires a path", material.id));
        }
        if !seen_material_paths.insert(material.path.as_str()) {
            return Err(format!("Duplicate material path: {}", material.path));
        }
    }

    // SKU 名称是天然键；图片和文本文件跨 SKU 唯一，同一文件不能同时挂在两个商品下。
    let mut seen_sku_names: HashSet<&str> = HashSet::new();
    let mut seen_sku_images: HashSet<&str> = HashSet::new();
    let mut seen_sku_text_files: HashSet<&str> = HashSet::new();
    for sku in &state.skus {
        if sku.name.trim().is_empty() {
            return Err(format!("SKU {} requires a name", sku.id));
        }
        if !seen_sku_names.insert(sku.name.as_str()) {
            return Err(format!("Duplicate SKU name: {}", sku.name));
        }
        for image in &sku.images {
            if image.trim().is_empty() {
                return Err(format!("SKU {} has an empty image path", sku.id));
            }
            if !seen_sku_images.insert(image.as_str()) {
                return Err(format!("Duplicate SKU image: {}", image));
            }
        }
        for path in &sku.text_files {
            if path.trim().is_empty() {
                return Err(format!("SKU {} has an empty text file path", sku.id));
            }
            if !seen_sku_text_files.insert(path.as_str()) {
                return Err(format!("Duplicate SKU text file: {}", path));
            }
        }
    }

    // 「一个平台一条账号」和方向同理：同平台出现两条账号时，界面按平台查会
    // 静默取到其中一条，而取到哪条决定了「发布发到哪个号」。
    let mut seen_account_platforms: HashSet<&str> = HashSet::new();
    for account in &state.accounts {
        check_platform(&account.platform)?;
        if !seen_account_platforms.insert(account.platform.as_str()) {
            return Err(format!(
                "Duplicate account for platform: {} (one account per platform)",
                account.platform
            ));
        }
    }

    // 「一个平台一条方向」在这里守。放进 validate 而不是 upsert，是因为
    // state.json 是人手可编辑的——手抄一份进来也得被拒，否则同一个平台出现
    // 两条方向时，界面按平台查会静默取到其中一条。
    let mut seen_platforms: HashSet<&str> = HashSet::new();
    for direction in &state.directions {
        check_platform(&direction.platform)?;
        if !seen_platforms.insert(direction.platform.as_str()) {
            return Err(format!(
                "Duplicate direction for platform: {} (one direction per platform)",
                direction.platform
            ));
        }
    }

    for topic in &state.topics {
        check_platform(&topic.platform)?;
    }
    for asset in &state.assets {
        check_platform(&asset.platform)?;
        if asset.progress > 100 {
            return Err(format!("Asset {} progress must be 0-100", asset.id));
        }
    }
    for review in &state.reviews {
        check_platform(&review.platform)?;
        if let Some(rate) = review.metrics.completion_rate {
            if !(0.0..=1.0).contains(&rate) {
                return Err(format!(
                    "Review {} completionRate must be between 0 and 1",
                    review.id
                ));
            }
        }
    }
    for rule in &state.rules {
        if !(0.0..=1.0).contains(&rule.confidence) {
            return Err(format!("Rule {} confidence must be between 0 and 1", rule.id));
        }
        if let Some(bars) = &rule.evidence_bars {
            for bar in bars {
                if !(0.0..=100.0).contains(&bar.pct) {
                    return Err(format!(
                        "Rule {} evidence bar pct must be between 0 and 100",
                        rule.id
                    ));
                }
            }
        }
    }

    // 线索的天然键是 `(platform, comment_id)`。同一段评论被采两次就得是一条，
    // 否则「有多少人在问价」会被重复采集的次数灌水。
    let mut seen_clues: HashSet<(&str, &str)> = HashSet::new();
    for clue in &state.clues {
        check_platform(&clue.platform)?;
        if clue.comment_id.trim().is_empty() {
            return Err(format!("Clue {} requires a commentId", clue.id));
        }
        if !seen_clues.insert((clue.platform.as_str(), clue.comment_id.as_str())) {
            return Err(format!(
                "Duplicate clue for platform {} and commentId {}",
                clue.platform, clue.comment_id
            ));
        }
    }

    // 爆款作品的天然键是 `(platform, work_url)`：同一条作品只能有一条记录。
    // 重复的代价不是「面板多一行」——是「门槛判定读到两条数不一样的同一件作品」，
    // 哪条被当成过线的那条取决于写入顺序。
    //
    // 比的是**规范形态**，不是原串：`?from_tab_name=main` / 尾斜杠这两个变体
    // 各自算一条的话，同一条作品会进两次台账。
    let mut seen_hits: HashSet<(String, String)> = HashSet::new();
    for hit in &state.hits {
        check_platform(&hit.platform)?;
        if hit.benchmark_id.trim().is_empty() {
            return Err(format!("Hit {} requires a benchmarkId", hit.id));
        }
        if hit.work_url.trim().is_empty() {
            return Err(format!("Hit {} requires a workUrl", hit.id));
        }
        let key = (hit.platform.clone(), canonical_benchmark_url(&hit.work_url));
        if !seen_hits.insert(key) {
            return Err(format!(
                "Duplicate hit for platform {} and workUrl {}",
                hit.platform, hit.work_url
            ));
        }
    }

    // 对标账号的天然键是 `(platform, profile_url)`：同一个主页只能有一条，
    // 否则「我们有 3 个对标」可能其实是同一家记了三遍。
    //
    // 比的是**规范形态**（`canonical_benchmark_url`），不是原串 —— 否则
    // `?from_tab_name=main` / 尾斜杠 / `www.` 这三个变体各自算一条。
    let mut seen_benchmarks: HashSet<(String, String)> = HashSet::new();
    for benchmark in &state.benchmarks {
        check_platform(&benchmark.platform)?;
        if benchmark.profile_url.trim().is_empty() {
            return Err(format!("Benchmark {} requires a profileUrl", benchmark.id));
        }
        let key = (
            benchmark.platform.clone(),
            canonical_benchmark_url(&benchmark.profile_url),
        );
        if !seen_benchmarks.insert(key) {
            return Err(format!(
                "Duplicate benchmark for platform {} and profileUrl {}",
                benchmark.platform, benchmark.profile_url
            ));
        }
    }

    Ok(())
}

// ── 路径 ────────────────────────────────────────────────────────────

/// 拒绝 symlink 的目录 / 文件。`fs::symlink_metadata` **不跟随** symlink，
/// 所以这里能看见链接本身；用 `Path::exists()` 探路会跟着链接走，看不见。
fn ensure_not_symlink(path: &Path, what: &str) -> Result<(), String> {
    match fs::symlink_metadata(path) {
        Ok(meta) if meta.file_type().is_symlink() => Err(format!(
            "[ops-store] Refusing to use symlinked {}: {}",
            what,
            path.display()
        )),
        Ok(_) => Ok(()),
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => Ok(()),
        Err(e) => Err(format!(
            "[ops-store] Cannot stat {}: {}",
            what, e
        )),
    }
}

struct OpsPaths {
    dir: PathBuf,
    state: PathBuf,
}

fn resolve_ops_paths(workspace_root: &Path) -> Result<OpsPaths, String> {
    let dir = resolve_inside_workspace(workspace_root, OPS_DIR_RELATIVE_PATH)?;
    let state = resolve_inside_workspace(workspace_root, OPS_STATE_RELATIVE_PATH)?;
    ensure_not_symlink(&dir, "ops directory")?;
    ensure_not_symlink(&state, "ops state file")?;
    Ok(OpsPaths { dir, state })
}

// ── 读 ──────────────────────────────────────────────────────────────

/// 读工作区的运营台账。文件不存在 → 空骨架；存在但坏了 → 报错。
///
/// 走 `resolve_existing_inside_workspace`（canonical 读侧）挡住 symlink 逃逸：
/// 仓库里放一个 `ops/state.json → /etc/passwd` 的链接，读一次就把内容带出去了。
///
/// 读到重复的旧对标时会就地合并，**并且写回磁盘** —— 只在内存里合会让每次
/// 打开面板都重算一遍，而面板上仍显示三条。写回走 `mutate_state` 的同一条锁
/// 路径（不许裸写）：合并本身是一次正常的台账变更，要排队。
///
/// **写回失败不让读失败**：合并是修补，磁盘只读 / 锁被长期占用时读到的仍是
/// 可用的台账，报错反而把用户挡在门外。
pub fn read_state(workspace_root: &Path) -> Result<OpsState, String> {
    // 先做一次拆解产物的过期清理。挂在读路径而不是建定时任务，理由同
    // `prune_stale_benchmark_clues`：面板刷新、`hamuna ops list` 都会走到这里，
    // 而定时任务要跑一整轮 AI 才做一次 `rm`。
    gc_benchmark_refs(workspace_root);
    let paths = resolve_ops_paths(workspace_root)?;
    let (state, merged) = read_state_at(&paths.state)?;
    if !merged {
        return Ok(state);
    }
    // 写回走空 mutator，不把上面那份**锁外快照**塞回去 —— 快照和加锁之间
    // 可能有人写了一条新记录，整份覆盖就是把它抹掉。`mutate_state` 自己会
    // 在锁内重读并再合并一次，这里只需要它落盘。
    match mutate_state(workspace_root, |_| -> Result<(), String> { Ok(()) }) {
        Ok((written, ())) => Ok(written),
        Err(e) => {
            crate::ulog_warn!(
                "[ops-store] 合并重复对标后写回失败，本次只返回内存结果: {}",
                e
            );
            Ok(state)
        }
    }
}

/// 读已解析好的路径。锁内复用时不重复做路径解析。
///
/// 顺序是 **parse → 合并旧重复 → validate**，不能反过来：去重校验是本轮才加的，
/// 老台账里已有重复，先 validate 会让整份台账读不出来。
///
/// 返回值第二项是「是否合并过」，调用方据此决定要不要写回。
fn read_state_at(state_path: &Path) -> Result<(OpsState, bool), String> {
    match fs::symlink_metadata(state_path) {
        Ok(_) => {}
        Err(e) if e.kind() == std::io::ErrorKind::NotFound => return Ok((OpsState::empty(), false)),
        Err(e) => {
            return Err(format!("[ops-store] Cannot stat ops state: {}", e));
        }
    }

    let raw = fs::read_to_string(state_path)
        .map_err(|e| format!("[ops-store] Cannot read ops state: {}", e))?;
    // 容忍 Windows 编辑器加的 UTF-8 BOM——否则手改过的台账解析失败，
    // 而这个文件本来就是给人手改的。
    let mut state: OpsState = serde_json::from_str(strip_bom(&raw))
        .map_err(|e| format!("[ops-store] Cannot parse ops state: {}", e))?;
    let mut changed = merge_duplicate_benchmarks(&mut state);
    // 获客线索的保鲜期在**读**的时候也执行：用户只打开面板、不写任何东西时，
    // 过期的获客线索也该消失。清掉了就标脏，让调用方走同一条写回路径。
    changed |= prune_stale_benchmark_clues(&mut state);
    validate_state(&state)?;
    Ok((state, changed))
}

// ── 写 ──────────────────────────────────────────────────────────────

fn to_io_err(msg: String) -> FileLockError {
    FileLockError::Io(std::io::Error::other(msg))
}

/// 锁内读-改-写，然后原子发布。mutator 的返回值原样带回——upsert 用它把
/// 「刚写的那条记录的 id」交回调用方，省得调用方写完再 list 一遍找自己刚
/// 写的那条。
fn mutate_state<F, T>(workspace_root: &Path, mutator: F) -> Result<(OpsState, T), String>
where
    F: FnOnce(&mut OpsState) -> Result<T, String>,
{
    let paths = resolve_ops_paths(workspace_root)?;
    fs::create_dir_all(&paths.dir)
        .map_err(|e| format!("[ops-store] Cannot create ops directory: {}", e))?;

    let lock_path = paths.dir.join("state.json.lock");
    let state_path = paths.state.clone();

    let result = with_file_lock_blocking(
        &lock_path,
        FileLockOptions {
            timeout: Duration::from_secs(5),
            ..Default::default()
        },
        move || -> Result<(OpsState, T), FileLockError> {
            let (mut state, _merged) = read_state_at(&state_path).map_err(to_io_err)?;
            let value = mutator(&mut state).map_err(to_io_err)?;
            // 获客清单的保鲜期在这里也清一遍：拆记录那次写不该背着过期线索
            // 落盘。读路径（`read_state_at`）已经清过，这里是幂等兜底。
            prune_stale_benchmark_clues(&mut state);
            validate_state(&state).map_err(to_io_err)?;
            let content = serde_json::to_string_pretty(&state)
                .map_err(|e| to_io_err(format!("[ops-store] Cannot serialize ops state: {}", e)))?;
            fs_atomic::atomic_publish(&state_path, &content, "ops-store").map_err(to_io_err)?;
            Ok((state, value))
        },
    );

    result.map_err(|e| match e {
        FileLockError::Busy { .. } => e.to_string(),
        FileLockError::Io(io_err) => format!("[ops-store] {}", io_err),
    })
}

/// 写入或更新一条记录。返回写入后的台账与**这条记录的 id**。
///
/// 载荷是**补丁**：只有出现的键会覆盖已有值（嵌套对象深合并）。同 id 覆盖，
/// 新 id 新建。id 留空时由 store 生成——三个写者各自造 id 迟早撞车，撞了就
/// 是覆盖别人的记录。
///
/// **按 Agent 记**：这是管理 API（CLI / Agent 工具）那条门用的入口。界面上
/// 的操作走 [`upsert_item_by`] 并显式传 `OpsActor::User`。
pub fn upsert_item(
    workspace_root: &Path,
    item: OpsUpsert,
) -> Result<(OpsState, String), String> {
    upsert_item_by(workspace_root, item, OpsActor::Agent)
}

/// 同 [`upsert_item`]，但显式说明这次写是谁做的。
///
/// actor **由门决定，不由载荷自称**：载荷里没有这个键，调用方想冒充也没有
/// 地方冒充。界面那扇门（Tauri 命令 `cmd_ops_upsert`）记 `User`，管理 API
/// 那扇门（CLI / Agent 工具）记 `Agent`。
pub fn upsert_item_by(
    workspace_root: &Path,
    item: OpsUpsert,
    actor: OpsActor,
) -> Result<(OpsState, String), String> {
    // 授权现读一次，而不是让 `upsert_topic` 自己读盘：`mutate_state` 可能在外层
    // 持着台账文件锁，让它再去读 `config.json` 是把两条不相干的锁叠在一起。
    let agent_form_grant = agent_may_set_form(workspace_root);
    upsert_item_with_grant(workspace_root, item, actor, agent_form_grant)
}

/// 同 [`upsert_item_by`]，但授权由调用方给定。
///
/// 只有测试需要它：真实路径下授权必须从 `config.json` 现读，测试却必须
/// deterministic —— 不能让「这台开发机碰巧开着开关」改变断言结果。
fn upsert_item_with_grant(
    workspace_root: &Path,
    item: OpsUpsert,
    actor: OpsActor,
    agent_form_grant: bool,
) -> Result<(OpsState, String), String> {
    let OpsUpsert { kind, fields } = item;
    mutate_state(workspace_root, |state| match kind {
        OpsItemKind::Direction => upsert_direction(state, fields, actor),
        OpsItemKind::Account => upsert_account(state, fields),
        OpsItemKind::Topic => upsert_topic(workspace_root, state, fields, actor, agent_form_grant),
        OpsItemKind::Asset => upsert_asset(workspace_root, state, fields, actor),
        OpsItemKind::Review => upsert_review(state, fields),
        OpsItemKind::Rule => upsert_rule(state, fields),
        OpsItemKind::Style => upsert_style(state, fields),
        // 设置里装着授权位（`autoRun` 直接等于「允许无人值守发布」）。授权
        // 只能由人给：Agent 能写它 = 能给自己开一条无人值守发布的通道，
        // 同 `config.ops` 在管理 API 里被列进 `protectedKeys` 是一个道理。
        OpsItemKind::Settings => {
            if actor != OpsActor::User {
                return Err(
                    "[ops-store] only the user can change workspace settings \
                     — the Agent cannot grant itself unattended publishing"
                        .to_string(),
                );
            }
            upsert_settings(state, fields)
        }
        OpsItemKind::Clue => upsert_clue(state, fields, actor),
        OpsItemKind::Hit => upsert_hit(state, fields),
        OpsItemKind::Benchmark => upsert_benchmark(state, fields),
        OpsItemKind::Material => upsert_material(state, fields, actor),
        OpsItemKind::Sku => upsert_sku(state, fields),
        OpsItemKind::Run => upsert_run(state, fields, actor),
    })
}

/// 生成台账记录 id。带类型前缀，肉眼能看出是选题还是素材。
fn generate_id(kind: &str) -> String {
    format!("{}-{}", kind, &uuid::Uuid::new_v4().simple().to_string()[..8])
}

/// 台账里的时间戳统一走 ISO 8601（UTC），**毫秒精度**。
///
/// `to_rfc3339()` 会输出 9 位小数（纳秒）。V8（Node / Chromium）宽松地接受，
/// WebKit 不保证——而这里的值最终喂给 renderer 的 `new Date(...)`，macOS 上
/// 只有 WebKit。ES 规范只认 3 位小数，多出来的位数属于实现自选。
fn now_iso() -> String {
    chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true)
}

/// 从补丁里取出 id。没有 / 空串 = 新建。
fn patch_id(patch: &serde_json::Map<String, serde_json::Value>) -> Option<String> {
    patch
        .get("id")
        .and_then(|value| value.as_str())
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
}

/// 深合并：两边都是对象就逐键合并，否则补丁值整体覆盖。
///
/// 深一层是为了复盘的 `metrics`——只改播放量时如果整体替换 `metrics`，
/// 其余五个指标就丢了。
fn merge_values(base: &mut serde_json::Value, patch: &serde_json::Value) {
    match (base, patch) {
        (serde_json::Value::Object(base_map), serde_json::Value::Object(patch_map)) => {
            for (key, value) in patch_map {
                match base_map.get_mut(key) {
                    Some(existing) => merge_values(existing, value),
                    None => {
                        base_map.insert(key.clone(), value.clone());
                    }
                }
            }
        }
        (base, patch) => *base = patch.clone(),
    }
}

/// 把补丁合并到已有记录上（`existing` 为 `None` 时就是新建），再反序列化成
/// 实体。反序列化这一步就是 schema 校验：字段类型不对 / 必填缺失会在这里
/// 报错，而不是等到落盘后才发现台账坏了。
fn merge_patch<T>(existing: Option<&T>, patch: &serde_json::Map<String, serde_json::Value>) -> Result<T, String>
where
    T: Serialize + serde::de::DeserializeOwned,
{
    let mut merged = match existing {
        Some(record) => serde_json::to_value(record)
            .map_err(|e| format!("[ops-store] Cannot re-encode record: {}", e))?,
        None => serde_json::Value::Object(serde_json::Map::new()),
    };
    if let Some(base) = merged.as_object_mut() {
        for (key, value) in patch {
            match base.get_mut(key) {
                Some(existing_value) => merge_values(existing_value, value),
                None => {
                    base.insert(key.clone(), value.clone());
                }
            }
        }
    }
    serde_json::from_value(merged)
        .map_err(|e| format!("[ops-store] Invalid record payload: {}", e))
}

/// 决定一条记录的 `created_at`：已有记录保留最初的时间（改字段不该改「何时
/// 创建」），新记录用补丁里的，没有就现在。
fn resolve_created_at(existing_created_at: Option<&str>, patched: &str) -> String {
    match existing_created_at {
        Some(original) => original.to_string(),
        None if patched.trim().is_empty() => now_iso(),
        None => patched.to_string(),
    }
}

/// 读一次本工作区「允许 Agent 自动定形态」的授权。
///
/// 每次写选题时现读台账而不缓存：写选题本身就要拿文件锁、读写整份台账；多这一次
/// 读不影响量级。反过来缓存它，用户在面板关掉开关后得等进程重启才生效 ——
/// 一个「关了还在生效」的授权开关比慢几十微秒糟得多。
///
/// 判据是 [`OpsSettings::agent_may_set_form`]：`autoRun` 也算数。无人值守那条链的
/// 第一道门就是写选题形态，只授权「跑完整流程」却不许定形态，等于授权了一条走不到
/// 第二天的流水线。
///
/// **授权是工作区级的**（`ops/state.json::settings`），不是全局的。这台机器上可以
/// 有几个工作区，各自卖不同的东西、用不同的号 —— 在 A 工作区授权「无人值守发布」，
/// 不该让 B 工作区也一起放开。
fn agent_may_set_form(workspace_root: &Path) -> bool {
    // 先看本工作区的设置。0.2.x 之前的用户把授权开在全局 config 里，那份
    // 授权不能因为升级就静默失效 —— 所以「本工作区从没写过 settings，且全局
    // autoRun 为真」时，视为已开（见 `workspace_settings`）。
    let global_auto_run = crate::app_dirs::hamuna_data_dir()
        .map(|dir| crate::config_io::read_auto_run(&dir.join("config.json")))
        .unwrap_or(false);
    match read_state(workspace_root) {
        Ok(state) => workspace_settings(&state, global_auto_run).agent_may_set_form(),
        Err(_) => global_auto_run,
    }
}

/// 读本工作区的**有效**设置：没写过就带上从全局迁移的初值。
///
/// 面板与定时任务接线都读这一份，而不是直接读 `state.settings` —— 后者在
/// 老工作区里是 `None`，会让「原来开着的自动运营」看起来被关掉了。
pub fn effective_settings(workspace_root: &Path) -> Result<OpsSettings, String> {
    let global_auto_run = crate::app_dirs::hamuna_data_dir()
        .map(|dir| crate::config_io::read_auto_run(&dir.join("config.json")))
        .unwrap_or(false);
    read_state(workspace_root).map(|state| workspace_settings(&state, global_auto_run))
}

/// 取本工作区的有效设置，并把存量全局授权迁移进来。
///
/// 迁移是**读的时候做**的，不是启动时做一次：工作区可能是在旧版本里建好的，
/// 也可能用户根本还没打开过面板。只要这份台账从没写过 `settings`，就沿用
/// 全局那一份作为初值；一旦写了（哪怕只是打开开关又关掉），之后只认工作区
/// 自己的。这样迁移天然只发生一次，也不需要另存一个 `migratedAt` 字段去判重。
fn workspace_settings(state: &OpsState, global_auto_run: bool) -> OpsSettings {
    match state.settings.as_ref() {
        Some(settings) => {
            let mut settings = settings.clone();
            settings.tts_voice = migrate_legacy_tts_voice(&settings.tts_voice);
            settings
        }
        None => OpsSettings {
            id: "settings".to_string(),
            agent_may_set_form: false,
            auto_run: global_auto_run,
            auto_review: true,
            auto_fetch_comments: false,
            comment_scan: OpsCommentScan::default(),
            viral_threshold: OpsViralThreshold::default(),
            // 没选模型 = 跟会话用同一个 provider。缺省不把「当前 provider id」
            // 抄进来：那份是会话的属性，抄一份进来等于在台账里冻住一个快照，
            // 用户换 provider 后台账还指着旧的那个。
            ops_model: None,
            clue_hints: String::new(),
            tts_voice: default_tts_voice(),
            updated_at: String::new(),
        },
    }
}

// ---- 自检门（G137）----
//
// 「选题有没有过硬门 / 同质取证」「制作有没有过去 AI 味门和综合质量闸」是模型
// 说了算，机器判不了；机器能卡的是**结论有没有落盘、是不是 pass、分数够不够、
// 时间对不对**。规则与工作区脚本 `ops-produce/references/selfcheck.mjs` 同源，
// 两边用 `scripts/fixtures/sino-selfcheck/cases.json` 做 cross-check。
//
// 只拦 Agent 那扇门（`OpsActor::Agent`）—— 人不需要写自检文件，面板零改动。
// 存量已有选题 / 已 ready 的老素材不回溯。

const SELFCHECK_FUTURE_SKEW_MS: i64 = 5 * 60 * 1000;
const READY_RECORD_MAX_AGE_MS: i64 = 24 * 60 * 60 * 1000;
const TOPIC_SELFCHECK_GATES: [&str; 5] = [
    "demand",
    "difference",
    "feasibility",
    "compliance",
    "series",
];
const TOPIC_COUNTERINTUITIVE_KEYS: [&str; 4] =
    ["commonBelief", "claim", "evidence", "boundary"];
const TOPIC_SELFCHECK_CRITIQUE: [&str; 4] =
    ["failure", "whyOthers", "downside", "angleDurability"];
const SCORE_GATES: [(&str, f64); 2] = [("aiFlavor", 45.0), ("quality", 35.0)];
// 去 AI 味门五维顺序：直接性 / 节奏 / 信任度 / 活人感 / 精炼度。
// 总分够不等于活人感够（G151）：活人感单项 ≥8，selfcheck.mjs 同规则。
const SCORE_DIMENSION_FLOORS: [(&str, usize, f64, &str); 1] = [("aiFlavor", 3, 8.0, "活人感")];

fn now_ms() -> i64 {
    chrono::Utc::now().timestamp_millis()
}

/// 带时区的 ISO 8601（`Z` 或 `±HH:MM`）。裸时间没有绝对时刻，返回 None。
fn parse_iso_with_tz(value: Option<&Value>) -> Option<i64> {
    let text = value?.as_str()?.trim();
    let bytes = text.as_bytes();
    let has_tz = text.ends_with('Z')
        || (bytes.len() >= 6
            && (bytes[bytes.len() - 6] == b'+' || bytes[bytes.len() - 6] == b'-')
            && bytes[bytes.len() - 3] == b':');
    if !has_tz {
        return None;
    }
    chrono::DateTime::parse_from_rfc3339(text)
        .ok()
        .map(|dt| dt.timestamp_millis())
}

fn non_empty_str(value: Option<&Value>) -> bool {
    value
        .and_then(|v| v.as_str())
        .is_some_and(|s| !s.trim().is_empty())
}

fn finite_number(value: Option<&Value>) -> Option<f64> {
    value.and_then(|v| v.as_f64()).filter(|n| n.is_finite())
}

fn is_integer_number(value: Option<&Value>) -> Option<f64> {
    finite_number(value).filter(|n| n.fract() == 0.0)
}

/// 校验一条带 verdict / checkedAt / rounds 的自检结论。返回 checkedAt 的 epoch 毫秒。
fn check_selfcheck_stamp(
    record: Option<&Value>,
    label: &str,
    now: i64,
    problems: &mut Vec<String>,
) -> Option<i64> {
    let Some(record) = record.filter(|r| r.is_object()) else {
        problems.push(format!("{label} 缺失：自检还没跑，或跑了没把结论写进文件"));
        return None;
    };
    match record.get("verdict").and_then(|v| v.as_str()) {
        Some("pass") => {}
        Some("fail") => problems.push(format!(
            "{label}.verdict 是 fail：自检没过，不许往下走（改不动就停 draft / 换题报人）"
        )),
        other => problems.push(format!(
            "{label}.verdict 只能是 \"pass\" 或 \"fail\"，当前是 {:?}",
            other
        )),
    }
    let checked_at = parse_iso_with_tz(record.get("checkedAt"));
    if checked_at.is_none() {
        problems.push(format!("{label}.checkedAt 必须是带时区的 ISO 时间"));
    }
    if let Some(rounds) = record.get("rounds") {
        let ok = is_integer_number(Some(rounds)).is_some_and(|n| (1.0..=3.0).contains(&n));
        if !ok {
            problems.push(format!("{label}.rounds 只能是 1–3 的整数（自改循环最多 3 轮）"));
        }
    }
    if let Some(at) = checked_at {
        if at > now + SELFCHECK_FUTURE_SKEW_MS {
            problems.push(format!(
                "{label}.checkedAt 在未来：写错了时间，或拿计划时间顶替了实际检查时间"
            ));
        }
    }
    checked_at
}

fn check_evidence_gate<'a>(
    gates: Option<&'a Value>,
    key: &str,
    label: &str,
    problems: &mut Vec<String>,
) -> Option<&'a Value> {
    let gate = gates.and_then(|g| g.get(key)).filter(|g| g.is_object());
    let Some(gate) = gate else {
        problems.push(format!("{label}.gates.{key} 缺失：五道硬门缺一不可"));
        return None;
    };
    match gate.get("verdict").and_then(|v| v.as_str()) {
        Some("pass") => {}
        Some("fail") => problems.push(format!("{label}.gates.{key}.verdict 是 fail：这道门没过")),
        other => problems.push(format!(
            "{label}.gates.{key}.verdict 只能是 \"pass\" 或 \"fail\"，当前是 {:?}",
            other
        )),
    }
    if !non_empty_str(gate.get("evidence")) {
        problems.push(format!("{label}.gates.{key}.evidence 不能为空：结论要附证据"));
    }
    Some(gate)
}

/// http(s) 链接：有协议、有主机名、无空白。与 selfcheck.mjs 的 isHttpUrl 同口径；
/// 只看形状，不校验可达。
fn is_http_url(value: Option<&Value>) -> bool {
    let Some(s) = value.and_then(|v| v.as_str()) else {
        return false;
    };
    if s.chars().any(|c| c.is_whitespace()) {
        return false;
    }
    let rest = s
        .strip_prefix("https://")
        .or_else(|| s.strip_prefix("http://"));
    match rest {
        Some(r) => r
            .split(['/', '?', '#'])
            .next()
            .is_some_and(|host| !host.is_empty()),
        None => false,
    }
}

/// 差异化门的反常识四项：常识 / 反转 / 依据 / 边界。四项都要非空 ——
/// 只反转没依据就是标题党或造谣，机器卡住「写了没有」，语义真假仍由模型与复核兜底。
fn check_counterintuitive(difference_gate: Option<&Value>, label: &str, problems: &mut Vec<String>) {
    let Some(contrast) = difference_gate
        .and_then(|g| g.get("counterintuitive"))
        .filter(|g| g.is_object())
    else {
        problems.push(format!(
            "{label}.gates.difference.counterintuitive 缺失：差异化门要交反常识四项（commonBelief / claim / evidence / boundary）。写不出有依据的反转就换角度或换方向，不许用常识版占位"
        ));
        return;
    };
    let hints = [
        ("commonBelief", "目标观众真的相信 / 正在做的那句常识"),
        ("claim", "与常识相反的一句话判断，和 --angle 同一句"),
        ("evidence", "至少一条可验证依据 + 一句机制解释"),
        ("boundary", "在什么条件下成立、什么条件下反过来"),
    ];
    for key in TOPIC_COUNTERINTUITIVE_KEYS {
        if !non_empty_str(contrast.get(key)) {
            let hint = hints
                .iter()
                .find(|(name, _)| *name == key)
                .map(|(_, hint)| *hint)
                .unwrap_or("");
            problems.push(format!(
                "{label}.gates.difference.counterintuitive.{key} 不能为空：{hint}"
            ));
        }
    }
}

fn check_similarity(
    difference_gate: Option<&Value>,
    label: &str,
    expected_platform: Option<&str>,
    now: i64,
    problems: &mut Vec<String>,
) {
    let sim = difference_gate
        .and_then(|g| g.get("similarity"))
        .filter(|s| s.is_object());
    let Some(sim) = sim else {
        problems.push(format!(
            "{label}.gates.difference.similarity 缺失：同质搜索是差异化门的取证"
        ));
        return;
    };
    let queries_ok = sim
        .get("queries")
        .and_then(|q| q.as_array())
        .is_some_and(|arr| !arr.is_empty() && arr.iter().all(|v| non_empty_str(Some(v))));
    if !queries_ok {
        problems.push(format!(
            "{label}.gates.difference.similarity.queries 必须是非空的搜索词数组"
        ));
    }
    let platforms: Option<Vec<&str>> = sim.get("platforms").and_then(|p| p.as_array()).and_then(
        |arr| {
            let mut out = Vec::with_capacity(arr.len());
            for value in arr {
                match value.as_str() {
                    Some(s) if !s.trim().is_empty() => out.push(s),
                    _ => return None,
                }
            }
            Some(out)
        },
    );
    match &platforms {
        None => problems.push(format!(
            "{label}.gates.difference.similarity.platforms 必须是平台 id 数组"
        )),
        Some(list) => {
            if !list.contains(&"web") {
                problems.push(format!(
                    "{label}.gates.difference.similarity.platforms 必须包含 \"web\"（站外通用检索）"
                ));
            }
            if !list.iter().any(|p| *p != "web") {
                problems.push(format!(
                    "{label}.gates.difference.similarity.platforms 必须包含目标发布平台"
                ));
            }
            if let Some(expected) = expected_platform {
                if !list.contains(&expected) {
                    problems.push(format!(
                        "{label}.gates.difference.similarity.platforms 必须包含本条选题的目标发布平台 {expected}"
                    ));
                }
            }
        }
    }
    // 同质取证的样本：只有 queries + verdict 时 Agent 写个 unique 就能过，
    // 事后没人能复查它到底搜了什么。每个列出的平台至少一条真实结果链接，
    // 链接要带对应的标题、文案、评论反馈，光贴 URL 说明不了它跟本题什么关系。
    let listed: Vec<&str> = platforms.unwrap_or_default();
    let sample_fields = [("title", "标题"), ("copy", "文案"), ("commentFeedback", "评论反馈")];
    match sim.get("samples").and_then(|s| s.as_array()) {
        Some(arr) if !arr.is_empty() => {
            let mut covered: Vec<&str> = Vec::new();
            for (i, sample) in arr.iter().enumerate() {
                let at = format!("{label}.gates.difference.similarity.samples[{i}]");
                if !sample.is_object() {
                    problems.push(format!(
                        "{at} 必须是对象 {{ platform, url, title, copy, commentFeedback }}"
                    ));
                    continue;
                }
                match sample.get("platform").and_then(|p| p.as_str()) {
                    Some(p) if !p.trim().is_empty() && listed.contains(&p) => covered.push(p),
                    other => problems.push(format!(
                        "{at}.platform 必须是 platforms 里列出的平台 id，当前是 {other:?}"
                    )),
                }
                if !is_http_url(sample.get("url")) {
                    problems.push(format!(
                        "{at}.url 必须是真实结果的 http(s) 链接，当前是 {:?}",
                        sample.get("url")
                    ));
                }
                for (key, label2) in sample_fields {
                    if !non_empty_str(sample.get(key)) {
                        problems.push(format!("{at}.{key} 必须是非空字符串（{label2}）"));
                    }
                }
            }
            for p in &listed {
                if !p.trim().is_empty() && !covered.contains(p) {
                    problems.push(format!(
                        "{label}.gates.difference.similarity.samples 缺平台 {p} 的样本：platforms 里列了它就得给一条搜到的结果链接"
                    ));
                }
            }
        }
        _ => problems.push(format!(
            "{label}.gates.difference.similarity.samples 必须是非空的结果样本数组（每项 {{ platform, url, title, copy, commentFeedback }}）"
        )),
    }
    match sim.get("verdict").and_then(|v| v.as_str()) {
        Some("unique") | Some("adaptable") => {}
        Some("block") => problems.push(format!(
            "{label}.gates.difference.similarity.verdict 是 block：同类内容已被占位，差异化门没过"
        )),
        other => problems.push(format!(
            "{label}.gates.difference.similarity.verdict 只能是 \"unique\" / \"adaptable\" / \"block\"，当前是 {:?}",
            other
        )),
    }
    let searched_at = parse_iso_with_tz(sim.get("searchedAt"));
    match searched_at {
        None => problems.push(format!(
            "{label}.gates.difference.similarity.searchedAt 必须是带时区的 ISO 时间"
        )),
        Some(at) if at > now + SELFCHECK_FUTURE_SKEW_MS => problems.push(format!(
            "{label}.gates.difference.similarity.searchedAt 在未来：取证时间不能早于现在"
        )),
        _ => {}
    }
}

fn check_score_gate(
    gates: Option<&Value>,
    key: &str,
    min: f64,
    label: &str,
    problems: &mut Vec<String>,
) {
    let gate = gates.and_then(|g| g.get(key)).filter(|g| g.is_object());
    let Some(gate) = gate else {
        problems.push(format!("{label}.gates.{key} 缺失"));
        return;
    };
    match gate.get("verdict").and_then(|v| v.as_str()) {
        Some("pass") => {}
        Some("fail") => problems.push(format!("{label}.gates.{key}.verdict 是 fail：这道闸没过")),
        other => problems.push(format!(
            "{label}.gates.{key}.verdict 只能是 \"pass\" 或 \"fail\"，当前是 {:?}",
            other
        )),
    }
    let mut sum: Option<f64> = None;
    match gate.get("scores").and_then(|s| s.as_array()) {
        None => problems.push(format!("{label}.gates.{key}.scores 必须是 5 维分数的数组")),
        Some(scores) if scores.len() != 5 => {
            problems.push(format!("{label}.gates.{key}.scores 必须是 5 维分数的数组"))
        }
        Some(scores) => {
            let mut total = 0.0;
            let mut valid = true;
            for score in scores {
                match is_integer_number(Some(score)) {
                    Some(n) if (1.0..=10.0).contains(&n) => total += n,
                    _ => {
                        problems.push(format!(
                            "{label}.gates.{key}.scores 每项必须是 1–10 的整数"
                        ));
                        valid = false;
                        break;
                    }
                }
            }
            if valid {
                for (gate_key, index, min, dim) in SCORE_DIMENSION_FLOORS {
                    if gate_key == key {
                        if let Some(score) = scores
                            .get(index)
                            .and_then(|s| is_integer_number(Some(s)))
                        {
                            if score < min {
                                problems.push(format!(
                                    "{label}.gates.{key}.scores[{index}]（{dim}）{score} 低于单项门槛 {min}"
                                ));
                            }
                        }
                    }
                }
                sum = Some(total);
            }
        }
    }
    if let Some(sum) = sum {
        match is_integer_number(gate.get("total")) {
            Some(total) if total == sum => {
                if total < min {
                    problems.push(format!(
                        "{label}.gates.{key}.total {total} 低于门槛 {min}（满分 50）"
                    ));
                }
            }
            _ => problems.push(format!(
                "{label}.gates.{key}.total 必须等于五维分数之和（{sum}）"
            )),
        }
    }
}

fn check_platform_spec(gates: Option<&Value>, problems: &mut Vec<String>) {
    let spec = gates
        .and_then(|g| g.get("platformSpec"))
        .filter(|g| g.is_object());
    let Some(spec) = spec else {
        problems.push(
            "selfCheck.ready.gates.platformSpec 缺失：成品阶段要填平台规格二值项（标题 / 正文字数、图片数、时长）"
                .to_string(),
        );
        return;
    };
    match spec.get("verdict").and_then(|v| v.as_str()) {
        Some("pass") => {}
        Some("fail") => problems.push(
            "selfCheck.ready.gates.platformSpec.verdict 是 fail：成品不满足平台规格".to_string(),
        ),
        other => problems.push(format!(
            "selfCheck.ready.gates.platformSpec.verdict 只能是 \"pass\" 或 \"fail\"，当前是 {:?}",
            other
        )),
    }
    let checks = spec
        .get("checks")
        .and_then(|c| c.as_array())
        .filter(|c| !c.is_empty());
    let Some(checks) = checks else {
        problems.push("selfCheck.ready.gates.platformSpec.checks 必须是非空数组".to_string());
        return;
    };
    for (index, check) in checks.iter().enumerate() {
        let prefix = format!("selfCheck.ready.gates.platformSpec.checks[{index}]");
        let Some(map) = check.as_object() else {
            problems.push(format!("{prefix} 必须是对象"));
            continue;
        };
        if !non_empty_str(map.get("item")) {
            problems.push(format!("{prefix}.item 必须是非空字符串"));
        }
        match (
            finite_number(map.get("measured")),
            finite_number(map.get("limit")),
        ) {
            (Some(measured), Some(limit)) => {
                if measured > limit {
                    problems.push(format!(
                        "{prefix}.measured {measured} 超过上限 {limit}"
                    ));
                }
                if let Some(min_value) = map.get("min") {
                    match finite_number(Some(min_value)) {
                        Some(min) => {
                            if measured < min {
                                problems.push(format!(
                                    "{prefix}.measured {measured} 低于下限 {min}"
                                ));
                            }
                        }
                        None => problems.push(format!("{prefix}.min 必须是数字")),
                    }
                }
            }
            _ => problems.push(format!("{prefix}.measured 和 .limit 必须是数字")),
        }
    }
}

fn validate_topic_selfcheck(
    record: &Value,
    expected_platform: Option<&str>,
    now: i64,
) -> Vec<String> {
    let mut problems = Vec::new();
    if !record.is_object() {
        problems.push("选题自检文件不是 JSON 对象".to_string());
        return problems;
    }
    if record.get("stage").and_then(|v| v.as_str()) != Some("topic") {
        problems.push(format!(
            "stage 必须是 \"topic\"，当前是 {:?}",
            record.get("stage").and_then(|v| v.as_str())
        ));
    }
    check_selfcheck_stamp(Some(record), "check", now, &mut problems);
    let gates = record.get("gates");
    for key in TOPIC_SELFCHECK_GATES {
        let gate = check_evidence_gate(gates, key, "check", &mut problems);
        if key == "difference" {
            check_counterintuitive(gate, "check", &mut problems);
            check_similarity(gate, "check", expected_platform, now, &mut problems);
        }
    }
    let critique = record.get("selfCritique");
    if !critique.is_some_and(|c| c.is_object()) {
        problems.push("selfCritique 缺失：自我批判四问要逐条写答案".to_string());
    } else if let Some(critique) = critique {
        for key in TOPIC_SELFCHECK_CRITIQUE {
            if !non_empty_str(critique.get(key)) {
                problems.push(format!("selfCritique.{key} 不能为空"));
            }
        }
    }
    problems
}

fn validate_plan_part(plan: &Value, now: i64, problems: &mut Vec<String>) -> Option<i64> {
    // envelope 不是装饰：只写 selfCheck 的壳 plan.json 不是 plan（G144 实战里 Agent
    // 从记忆里补建了一个没有 version / assetId / topicId / steps 的文件，自检脚本放行）。
    if plan.get("version").and_then(|v| v.as_i64()) != Some(1) {
        problems.push(format!(
            "plan.json 的 version 必须是 1，当前是 {:?}",
            plan.get("version")
        ));
    }
    for key in ["assetId", "topicId"] {
        if !non_empty_str(plan.get(key)) {
            problems.push(format!(
                "plan.json 的 {key} 必须是非空字符串（envelope 字段）；只装 selfCheck 的壳不是 plan"
            ));
        }
    }
    if !plan.get("steps").is_some_and(|v| v.is_object()) {
        problems.push(
            "plan.json 的 steps 必须是对象（按 form 写的 title / body / script / scenes 等正文内容）；只写 selfCheck 的 plan.json 不是 plan"
                .to_string(),
        );
    }
    let self_check = plan.get("selfCheck");
    let plan_record = self_check.and_then(|s| s.get("plan"));
    let plan_at = check_selfcheck_stamp(plan_record, "selfCheck.plan", now, problems);
    if plan_record.is_some_and(|r| r.is_object()) {
        for (key, min) in SCORE_GATES {
            check_score_gate(
                plan_record.and_then(|r| r.get("gates")),
                key,
                min,
                "selfCheck.plan",
                problems,
            );
        }
    }
    let confirmed_at = parse_iso_with_tz(plan.get("confirmedAt"));
    if let (Some(plan_at), Some(confirmed_at)) = (plan_at, confirmed_at) {
        if plan_at > confirmed_at {
            problems.push(
                "selfCheck.plan.checkedAt 晚于 confirmedAt：结论要在确认 plan 之前写".to_string(),
            );
        }
    }
    plan_at
}

fn validate_produce_selfcheck(plan: &Value, stage: &str, now: i64) -> Vec<String> {
    let mut problems = Vec::new();
    if !plan.is_object() {
        problems.push("plan.json 不是对象".to_string());
        return problems;
    }
    match stage {
        "plan" => {
            validate_plan_part(plan, now, &mut problems);
        }
        "ready" => {
            let compliance_plan = plan.get("compliance").and_then(|c| c.get("plan"));
            check_selfcheck_stamp(compliance_plan, "compliance.plan", now, &mut problems);
            let plan_at = validate_plan_part(plan, now, &mut problems);
            let ready_record = plan.get("selfCheck").and_then(|s| s.get("ready"));
            let ready_at = check_selfcheck_stamp(ready_record, "selfCheck.ready", now, &mut problems);
            if ready_record.is_some_and(|r| r.is_object()) {
                for (key, min) in SCORE_GATES {
                    check_score_gate(
                        ready_record.and_then(|r| r.get("gates")),
                        key,
                        min,
                        "selfCheck.ready",
                        &mut problems,
                    );
                }
                check_platform_spec(
                    ready_record.and_then(|r| r.get("gates")),
                    &mut problems,
                );
            }
            if let (Some(plan_at), Some(ready_at)) = (plan_at, ready_at) {
                if ready_at < plan_at {
                    problems.push(
                        "selfCheck.ready.checkedAt 早于 selfCheck.plan.checkedAt：成品阶段这一遍要在 plan 之后重跑"
                            .to_string(),
                    );
                }
            }
            if let Some(ready_at) = ready_at {
                if now - ready_at > READY_RECORD_MAX_AGE_MS {
                    problems.push(
                        "selfCheck.ready.checkedAt 超过 24 小时：成品可能已经改过，置 ready 前这一遍要重跑并重写结论"
                            .to_string(),
                    );
                }
            }
        }
        other => problems.push(format!("未知的 selfcheck stage: {other}")),
    }
    problems
}

/// 读 `--selfcheck-file` 指向的选题自检文件。必须落在 `ops/topics/` 内且以
/// `.check.json` 结尾（取证留在工作区里，路径穿越 / 随手指到别处都拒）。
fn read_topic_selfcheck_file(
    workspace_root: &Path,
    field: Option<&Value>,
) -> Result<Value, String> {
    let raw = field
        .and_then(|v| v.as_str())
        .map(str::trim)
        .filter(|s| !s.is_empty())
        .ok_or_else(|| {
            "[ops-store] creating a topic as the Agent requires --selfcheck-file <ops/topics/<slug>.check.json> — run `node .claude/skills/ops-produce/references/selfcheck.mjs --stage topic --file ops/topics/<slug>.check.json` first (rules: ops-topic/SKILL.md 「自检门」)."
                .to_string()
        })?;
    let path = Path::new(raw);
    let resolved = if path.is_absolute() {
        path.to_path_buf()
    } else {
        workspace_root.join(path)
    };
    let topics_dir = workspace_root.join("ops").join("topics");
    let dir_canon = fs::canonicalize(&topics_dir).map_err(|e| {
        format!(
            "[ops-store] Cannot read topic check file {raw}: ops/topics directory unavailable ({e})"
        )
    })?;
    let file_canon = fs::canonicalize(&resolved)
        .map_err(|e| format!("[ops-store] Cannot read topic check file {raw}: {e}"))?;
    if !file_canon.starts_with(&dir_canon) {
        return Err(format!(
            "[ops-store] topic check file must live under ops/topics/ (got {raw}) — evidence stays with the workspace"
        ));
    }
    let file_name = file_canon
        .file_name()
        .and_then(|n| n.to_str())
        .unwrap_or("");
    if !file_name.ends_with(".check.json") {
        return Err(
            "[ops-store] topic check file must be named ops/topics/<slug>.check.json".to_string(),
        );
    }
    let text = fs::read_to_string(&file_canon)
        .map_err(|e| format!("[ops-store] Cannot read topic check file {raw}: {e}"))?;
    serde_json::from_str(strip_bom(&text))
        .map_err(|e| format!("[ops-store] topic check file {raw} is not valid JSON: {e}"))
}

fn is_valid_asset_id(id: &str) -> bool {
    let mut chars = id.chars();
    match chars.next() {
        Some(first) if first.is_ascii_alphanumeric() => {}
        _ => return false,
    }
    chars.all(|c| c.is_ascii_alphanumeric() || c == '_' || c == '-')
}

/// 成品阶段（置 `ready`）的机器闸：读 `ops/assets/<assetId>.plan.json`，要求
/// `compliance.plan` + `selfCheck.plan` + `selfCheck.ready` 都 pass，且 ready
/// 结论 24 小时内。只拦 Agent 首次把手里的 asset 置 `ready`。
fn check_asset_ready_selfcheck(workspace_root: &Path, asset_id: &str) -> Result<(), String> {
    if !is_valid_asset_id(asset_id) {
        return Err(format!(
            "[ops-store] asset id {asset_id} is not safe to use as a plan file name"
        ));
    }
    let assets_dir = workspace_root.join("ops").join("assets");
    let dir_canon = fs::canonicalize(&assets_dir).map_err(|_| {
        format!(
            "[ops-store] cannot mark asset {asset_id} ready: ops/assets/{asset_id}.plan.json does not exist yet — write the plan file with compliance.plan + selfCheck.plan + selfCheck.ready first (rules: ops-produce/SKILL.md 「自检门」)."
        )
    })?;
    let file = assets_dir.join(format!("{asset_id}.plan.json"));
    let file_canon = fs::canonicalize(&file).map_err(|e| {
        format!(
            "[ops-store] cannot mark asset {asset_id} ready without ops/assets/{asset_id}.plan.json: {e} — run selfcheck.mjs --stage plan / --stage ready and write the结论 into the plan file first (rules: ops-produce/SKILL.md 「自检门」)."
        )
    })?;
    if !file_canon.starts_with(&dir_canon) {
        return Err(format!(
            "[ops-store] ops/assets/{asset_id}.plan.json resolves outside ops/assets/"
        ));
    }
    let text = fs::read_to_string(&file_canon)
        .map_err(|e| format!("[ops-store] cannot read ops/assets/{asset_id}.plan.json: {e}"))?;
    let plan: Value = serde_json::from_str(strip_bom(&text))
        .map_err(|e| format!("[ops-store] ops/assets/{asset_id}.plan.json is not valid JSON: {e}"))?;
    let problems = validate_produce_selfcheck(&plan, "ready", now_ms());
    if !problems.is_empty() {
        return Err(format!(
            "[ops-store] asset self-check (ready) failed:\n- {}\nFix the plan.json selfCheck fields (compliance.plan + selfCheck.plan + selfCheck.ready) and retry — rules: ops-produce/SKILL.md 「自检门」.",
            problems.join("\n- ")
        ));
    }
    Ok(())
}

fn upsert_topic(
    workspace_root: &Path,
    state: &mut OpsState,
    mut patch: serde_json::Map<String, serde_json::Value>,
    actor: OpsActor,
    agent_form_grant: bool,
) -> Result<String, String> {
    let selfcheck_file = patch.remove("selfcheckFile");
    // **形态与画幅是授权凭据。** `form` 决定这一轮要不要调付费生成（图 / 视频），
    // 所以缺省只有**人**能写：只有人那扇门能定这一轮花不花钱。
    //
    // Agent 自己宣称「这题要花钱」就能给自己开一条付费通道 —— 于是「不花钱」
    // 这条红线就只剩提示词一句话撑着。这里按门拦，跟派工（`dispatch`）同一
    // 形状：Agent 读 `form`，写不了。
    let id = patch_id(&patch);
    let existing = id
        .as_deref()
        .and_then(|id| state.topics.iter().find(|topic| topic.id == id));
    let mut topic: OpsTopic = merge_patch(existing, &patch)?;
    if actor != OpsActor::User {
        // 判的是「**值真的变了**」，不是「补丁里有没有这个键」：
        // 把整条选题读出来、改一个字段再写回去是常见写法，那种写回里会带着
        // 人已经定好的 `form`。值没变就不算一次授权动作；变了（哪怕是清空）
        // 就是。
        //
        // **人可以在设置页预授权**（`ops.agentMaySetForm`，形状同
        // `socialAccounts.*.autoPublish`）：开了之后 Agent 能自己定形态，
        // 用户不必逐条点。没开就照旧拒 —— 缺省是关，坏掉的 config 也按关算。
        let form_changed = topic.form != existing.and_then(|old| old.form);
        let aspect_changed = topic.form_aspect != existing.and_then(|old| old.form_aspect);
        if (form_changed || aspect_changed) && !agent_form_grant {
            return Err(
                "[ops-store] only the user can set the topic content form (form / formAspect) \
                 — enable 「允许 Agent 自动定形态」 in Settings → Ops first"
                    .to_string(),
            );
        }
    }
    // 新写入的来源线索必须是单个可解析的 http(s) URL。这里只校验**这一轮真的
    // 传了 sourceRefs 的那次写**，不校验整条记录：老台账里混着「URL + 日期 +
    // 一段中文说明」那种条目（`--ref` 曾经不校验形状），按「整条记录」校验会
    // 让用户一打开面板就报错、整份台账读不出来。不动 `sourceRefs` 的更新不受
    // 影响；显式清空（传 `[]`）也不受影响。
    if let Some(serde_json::Value::Array(values)) = patch.get("sourceRefs") {
        for value in values {
            match value {
                serde_json::Value::String(url) => validate_source_ref(url)?,
                // 对象形状（带 kind）也允许来自 CLI，但同样只信它的 url。
                serde_json::Value::Object(map) => match map.get("url") {
                    Some(serde_json::Value::String(url)) => validate_source_ref(url)?,
                    _ => return Err("[ops-store] sourceRefs entries require a url".to_string()),
                },
                other => {
                    return Err(format!(
                        "[ops-store] Invalid sourceRefs entry: {}",
                        other
                    ));
                }
            }
        }
    }
    // `angle` 是必填。CLI 那扇门早就在拦，但真正裁决的应该是 store ——
    // 面板新建表单只校验 title，Agent 直接 upsert 也绕过 CLI。三扇门各拦一次
    // 等于三份会漂移的规则；这里拦一次，谁写都一样。
    //
    // 新建一律要求非空；更新只在**这一轮真的传了 `angle`** 时要求。
    // 后者与 sourceRefs 同理：老台账里有空 angle 的选题，按整条记录校验会让
    // 面板一打开就报错。不传 angle 的 update 照常放行；显式写空串被拒。
    let angle_touched = existing.is_none() || patch.contains_key("angle");
    if angle_touched && topic.angle.trim().is_empty() {
        return Err(
            "topic.angle is required — ops-produce uses it to write the opening hook"
                .to_string(),
        );
    }
    // `runId` 必须指向**真的存在**的那一轮。之前只存不查：填一个打错的 id
    // 一路静默通过，选题在轮次视图里永远不出现（`deriveRunView` 按 id 精确
    // 匹配），而台账上看不出任何异常。断链的成本落在下游 —— 素材做完了、发
    // 出去了，第一屏还是空的那一轮。
    //
    // 只在**这一轮真的动了 runId** 时校验，理由同 sourceRefs：老台账里可能
    // 留着指向已删轮次的 id，按整条记录校验会让面板一打开就报错。清空
    // （`null` / 空串）是合法的「脱钩」，不校验存在性。
    if patch.contains_key("runId") {
        if let Some(run_id) = topic.run_id.as_deref().map(str::trim).filter(|id| !id.is_empty()) {
            if !state.runs.iter().any(|run| run.id == run_id) {
                return Err(format!(
                    "[ops-store] runId {} does not exist in this ledger — a topic that points at a missing run never shows up in the run view. Create the run first (hamuna ops add run) and pass its id, or drop --run-id for a standalone topic.",
                    run_id
                ));
            }
        }
    }
    // `skuId` 必须指向真的存在的 SKU。只在**这一轮真的动了 skuId** 时校验，
    // 理由同 runId：老台账里可能留着指向已删 SKU 的 id，按整条记录校验会让
    // 面板一打开就报错。清空（`null` / 空串）是合法的「脱钩」。
    if patch.contains_key("skuId") {
        if let Some(sku_id) = topic.sku_id.as_deref().map(str::trim).filter(|id| !id.is_empty()) {
            if !state.skus.iter().any(|sku| sku.id == sku_id) {
                return Err(format!(
                    "[ops-store] skuId {} does not exist in this ledger — list SKUs with `hamuna ops list sku --json` and pass an existing id, or omit --sku-id.",
                    sku_id
                ));
            }
        }
    }
    // 体裁偏好闸（G183）：新建选题必须标体裁（Agent 新建强制；人若显式传了也校验合法）；
    // 该平台 active 方向配了非空 `contentTypes` 时，体裁必须落在里面（方向还没配体裁的
    // 存量台账不强制属于空集合，避免方向闸把 Agent 锁死成「建不了题、也提不了修订」）。
    // 老选题只改状态不重验，理由同 `angle` / `runId`。
    if existing.is_none() {
        check_platform(&topic.platform)?;
    }
    let content_type_touched = existing.is_none() || patch.contains_key("contentType");
    if content_type_touched && (actor != OpsActor::User || topic.content_type.is_some()) {
        let Some(content_type) = topic.content_type else {
            return Err(
                "[ops-store] topic.contentType is required when creating a topic — pass one of: \
                 oral_explainer / review_compare / avoid_pitfalls / tutorial / news_explainer / \
                 drama_skit / product_seeding / list_roundup / vlog_story / qa_opinion \
                 (--genre on hamuna ops add topic). It is the content genre, not form."
                    .to_string(),
            );
        };
        let preferred = state
            .directions
            .iter()
            .find(|d| d.platform == topic.platform && d.status == OpsDirectionStatus::Active)
            .map(|d| d.content_types.as_slice())
            .unwrap_or(&[]);
        if !preferred.is_empty() && !preferred.contains(&content_type) {
            let allowed: Vec<&str> = preferred.iter().map(OpsContentType::as_str).collect();
            return Err(format!(
                "[ops-store] topic.contentType '{}' is not in this platform's direction contentTypes [{}]. \
                 Pick one of the preferred genres, or ask the user to update the direction's contentTypes first.",
                content_type.as_str(),
                allowed.join(", ")
            ));
        }
    }
    // 选题自检门（G137）：Agent 新建选题必须带一份通过校验的 check 文件。
    // 更新已有选题（状态流转 / 改字段）不重验；人那扇门豁免。
    // 先查平台：平台写错时仍报「Unknown platform」，别被自检门的报错遮住。
    if existing.is_none() && actor != OpsActor::User {
        check_platform(&topic.platform)?;
        let value = read_topic_selfcheck_file(workspace_root, selfcheck_file.as_ref())?;
        let problems = validate_topic_selfcheck(&value, Some(&topic.platform), now_ms());
        if !problems.is_empty() {
            return Err(format!(
                "[ops-store] topic self-check failed:\n- {}\nFix the check file and retry with --selfcheck-file <ops/topics/<slug>.check.json> (rules: ops-topic/SKILL.md 「自检门」).",
                problems.join("\n- ")
            ));
        }
    }
    if topic.id.trim().is_empty() {
        topic.id = generate_id("topic");
    }
    topic.created_at = resolve_created_at(
        existing.map(|old| old.created_at.as_str()),
        &topic.created_at,
    );
    topic.updated_at = now_iso();
    upsert_by_id(&mut state.topics, topic, |t| t.id.as_str())
}

/// 一条 `note` 该记谁写的。
///
/// 物料和素材都有「谁说的」这一栏，规则完全一样，所以只有这一份：
///
/// - 描述空 → 没有作者（不是「Agent 写的空串」）
/// - 描述变了 → 这次写的门说了算（人门 = `User`，CLI = `Agent`）
/// - 描述没变 → 沿用原作者。`update` 是补丁，把整条读出来、只改别的字段再
///   写回去是常见写法，那种写回会把用户写好的描述原样带回来；原样回填不该
///   把用户的描述降级成 Agent 的推测。
fn resolve_note_source(
    note: &str,
    previous_note: &str,
    previous_source: Option<OpsActor>,
    actor: OpsActor,
) -> Option<OpsActor> {
    if note.trim().is_empty() {
        None
    } else if note != previous_note {
        Some(actor)
    } else {
        previous_source
    }
}

fn upsert_asset(
    workspace_root: &Path,
    state: &mut OpsState,
    patch: serde_json::Map<String, serde_json::Value>,
    actor: OpsActor,
) -> Result<String, String> {
    let id = patch_id(&patch);
    let existing = id
        .as_deref()
        .and_then(|id| state.assets.iter().find(|asset| asset.id == id));
    let previous_note = existing.map(|old| old.note.clone()).unwrap_or_default();
    let previous_source = existing.and_then(|old| old.note_source);
    let mut asset: OpsAsset = merge_patch(existing, &patch)?;
    // id 先定下来：自检门要按 `ops/assets/<assetId>.plan.json` 找 plan 文件。
    if asset.id.trim().is_empty() {
        asset.id = generate_id("asset");
    }
    // `published` 是**有平台侧证据**才配得上的状态。之前它只是一个可写的字符串：
    // 谁把 `--status published` 敲进去，台账就记一条「发出去了」，而发布这一步
    // 真正要防的恰恰是「点过提交」冒充「发出去了」。证据就是回读到的作品 id，
    // 所以升 `published` 必须带着它；核实不了就走 `unverified`，那个值本来就是
    // 为这种情况留的。
    //
    // 校验合并后的值，但放过「老台账里本来就脏」的记录：那种 record 连改个进度
    // 都要经过这里，按整条拦会把一条历史记录彻底锁死。判的是「是不是这一轮
    // 变成/保持 published」，不是「补丁里有没有这个键」—— 把整条读出来改一个
    // 字段再写回去是常见写法，不该因此报错。
    let has_work_id = asset
        .platform_work_id
        .as_deref()
        .is_some_and(|id| !id.trim().is_empty());
    if asset.status == OpsAssetStatus::Published && !has_work_id {
        let legacy_dirty = existing.is_some_and(|old| {
            old.status == OpsAssetStatus::Published
                && old.platform_work_id.as_deref().map_or(true, |id| id.trim().is_empty())
        });
        if !legacy_dirty {
            return Err(
                "asset cannot be marked published without a platformWorkId read back \
                 from the platform — use status unverified if you have not confirmed the work exists"
                    .to_string(),
            );
        }
    }
    // 发布前押注是复盘对账的锚：没有它，后面所有「有效动作 / 无效动作」
    // 都是看答案编出来的解释。
    let existing_prediction = existing.map(|old| old.prediction.trim()).unwrap_or("");
    let prediction_changed = asset.prediction.trim() != existing_prediction;
    let prediction_frozen = existing.is_some_and(|old| {
        matches!(
            old.status,
            OpsAssetStatus::InDraftBox | OpsAssetStatus::Published | OpsAssetStatus::Unverified
        )
    });
    if prediction_changed && prediction_frozen {
        return Err(
            "asset prediction is frozen once it enters draft box / published / unverified \
             — write the prediction before marking ready"
                .to_string(),
        );
    }
    if asset.status == OpsAssetStatus::Ready && asset.prediction.trim().is_empty() {
        // 老台账里已经 ready 且没押注的记录允许继续改进度 / 其它字段，
        // 但不能由非 ready 新升成无押注的 ready。
        let legacy_ready_without_prediction =
            existing.is_some_and(|old| old.status == OpsAssetStatus::Ready);
        if !legacy_ready_without_prediction {
            return Err(
                "asset cannot be marked ready without a one-sentence prediction \
                 (use --prediction \"...\") — write what you expect and why before publishing"
                    .to_string(),
            );
        }
    }
    // 制作自检门（G137）：Agent 首次把 asset 置 ready 时，plan.json 里
    // compliance.plan + selfCheck.plan + selfCheck.ready 必须都 pass 且在保鲜期内。
    // 只拦「非 ready → ready」这一跳；已 ready 后的编辑、人那扇门都豁免。
    let became_ready = asset.status == OpsAssetStatus::Ready
        && existing.map_or(true, |old| old.status != OpsAssetStatus::Ready);
    if became_ready && actor != OpsActor::User {
        check_asset_ready_selfcheck(workspace_root, &asset.id)?;
    }
    asset.note_source = resolve_note_source(
        &asset.note,
        &previous_note,
        previous_source,
        actor,
    );
    asset.created_at = resolve_created_at(
        existing.map(|old| old.created_at.as_str()),
        &asset.created_at,
    );
    asset.updated_at = now_iso();
    upsert_by_id(&mut state.assets, asset, |a| a.id.as_str())
}

fn upsert_review(
    state: &mut OpsState,
    patch: serde_json::Map<String, serde_json::Value>,
) -> Result<String, String> {
    let id = patch_id(&patch);
    let existing = id
        .as_deref()
        .and_then(|id| state.reviews.iter().find(|review| review.id == id));
    let mut review: OpsReview = merge_patch(existing, &patch)?;
    if review.id.trim().is_empty() {
        review.id = generate_id("review");
    }
    review.created_at = resolve_created_at(
        existing.map(|old| old.created_at.as_str()),
        &review.created_at,
    );
    upsert_by_id(&mut state.reviews, review, |r| r.id.as_str())
}

fn upsert_rule(
    state: &mut OpsState,
    patch: serde_json::Map<String, serde_json::Value>,
) -> Result<String, String> {
    let id = patch_id(&patch);
    let existing = id
        .as_deref()
        .and_then(|id| state.rules.iter().find(|rule| rule.id == id));
    let mut rule: OpsRule = merge_patch(existing, &patch)?;
    if rule.id.trim().is_empty() {
        rule.id = generate_id("rule");
    }
    rule.created_at = resolve_created_at(existing.map(|old| old.created_at.as_str()), &rule.created_at);
    upsert_by_id(&mut state.rules, rule, |r| r.id.as_str())
}

/// 写方向。除了 id，**也认 `platform` 作为天然键**：Agent 从来不知道方向记录
/// 的 id，但一定知道平台；要求它先 list 一次再 upsert 是白跑一轮。
///
/// 采纳修订也走这里：一次 payload 里同时给新字段和 `proposal: null`，锁内一次
/// 写完——分两次（先改值再清 proposal）中间崩掉会留下「已采纳但仍在等你确认」
/// 的状态。
fn upsert_direction(
    state: &mut OpsState,
    patch: serde_json::Map<String, serde_json::Value>,
    actor: OpsActor,
) -> Result<String, String> {
    // 采纳 / 驳回修订是**动作**，不是字段：这两个键不进补丁合并，先取出来。
    // 让调用方自己把 proposal 的每个字段抄一遍等于把字段清单复制到每个写者里。
    let accept = patch
        .get("acceptProposal")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    let reject = patch
        .get("rejectProposal")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    // 派工同样是**动作**：补丁里说「这条交给 Agent」，store 记下那一刻。
    let dispatch = patch
        .get("dispatch")
        .and_then(|v| v.as_bool())
        .unwrap_or(false);
    let mut fields = patch;
    fields.remove("acceptProposal");
    fields.remove("rejectProposal");
    fields.remove("dispatch");
    // 定稿时刻由 store 记，调用方写不了。否则 Agent 能给自己造一个
    // 「三天前定稿」的假事实，而这张卡显示的就是它。
    fields.remove("finalizedAt");
    // 「谁在改」同理：由 store 按进来的门记，调用方写不了。
    fields.remove("lastTouchedBy");
    // 派工时刻同理：调用方能自称「我派过了」，但那是**人**的动作，写的是
    // 「已经派给 Agent 了」这个事实，Agent 自己不该往这个字段里填。
    fields.remove("dispatchedAt");

    // `proposal` 不走通用合并：它是**一整版新值**，深合并会把上一版残留的字段
    // （尤其 rationale）揉进新修订里，人看到的就不是 Agent 刚提的那一版。
    // 这里单独取出来，采纳 / 驳回之后再决定怎么落。
    let patched_proposal = match fields.remove("proposal") {
        None | Some(serde_json::Value::Null) => None,
        Some(serde_json::Value::Object(map)) => Some(map),
        Some(other) => {
            return Err(format!("[ops-store] Invalid direction proposal: {}", other));
        }
    };
    if patched_proposal.is_some() && (accept || reject) {
        return Err(
            "[ops-store] a new proposal cannot be combined with acceptProposal / rejectProposal"
                .to_string(),
        );
    }

    let id = patch_id(&fields);
    let platform = fields
        .get("platform")
        .and_then(|value| value.as_str())
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());

    let existing = match id.as_deref() {
        Some(id) => state.directions.iter().find(|d| d.id == id),
        None => platform
            .as_deref()
            .and_then(|p| state.directions.iter().find(|d| d.platform == p)),
    };

    let mut direction: OpsDirection = merge_patch(existing, &fields)?;
    if direction.id.trim().is_empty() {
        direction.id = match platform.as_deref() {
            // id 从平台派生：同平台重复 upsert 落在同一条上，不靠调用方记 id。
            Some(p) => format!("dir-{}", p),
            None => generate_id("direction"),
        };
    }

    // 本次写有没有产生「新的定稿」：采纳修订（把新值定下来），或者方向第一次
    // 变成 active。
    let mut finalized_now = false;

    if accept {
        let proposal = direction
            .proposal
            .take()
            .ok_or_else(|| format!("Direction {} has no pending revision to accept", direction.id))?;
        // 修订没提到的字段**保持原样**。拿空值覆盖 = 把方向里没参与讨论的
        // 内容整段抹掉，而人点「采纳」时看到的只是被改的那几项。
        if let Some(value) = proposal.positioning {
            direction.positioning = value;
        }
        if let Some(value) = proposal.audience {
            direction.audience = value;
        }
        if let Some(value) = proposal.pillars {
            direction.pillars = value;
        }
        if let Some(value) = proposal.goal {
            direction.goal = value;
        }
        if let Some(value) = proposal.cadence {
            direction.cadence = value;
        }
        if let Some(value) = proposal.content_types {
            direction.content_types = value;
        }
        // 采纳即生效：人点了头就是「定下来了」，不需要再点一次。
        direction.status = OpsDirectionStatus::Active;
        finalized_now = true;
    } else if reject {
        // 驳回只丢修订，其余字段保持原样——驳回的是「改成这样」，不是方向本身。
        direction.proposal = None;
    } else if let Some(map) = patched_proposal {
        let mut proposal: OpsDirectionProposal = serde_json::from_value(serde_json::Value::Object(map))
            .map_err(|e| format!("[ops-store] Invalid direction proposal: {}", e))?;
        // 提议时刻由 store 兜底：Agent 不写也得有个时间给人看。
        if proposal.proposed_at.trim().is_empty() {
            proposal.proposed_at = now_iso();
        }
        direction.proposal = Some(proposal);
    }

    direction.content_types = normalize_content_types(direction.content_types.clone());
    if let Some(proposal) = direction.proposal.as_mut() {
        if let Some(types) = proposal.content_types.take() {
            proposal.content_types = Some(normalize_content_types(types));
        }
    }
    // 内容体裁偏好（G183）：本次把方向写成 active（新建即 active / draft 转 active /
    // 采纳修订后 active）必须定了非空 contentTypes。已经 active 的老方向改别的字段
    // 不追溯；但谁显式改了 contentTypes 就不能把它清空（清空 = 放弃体裁约束）。
    let active_now = direction.status == OpsDirectionStatus::Active;
    let was_active = existing
        .map(|old| old.status == OpsDirectionStatus::Active)
        .unwrap_or(false);
    let content_types_touched = fields.contains_key("contentTypes");
    if active_now
        && direction.content_types.is_empty()
        && (!was_active || content_types_touched)
    {
        return Err(
            "[ops-store] an active direction requires a non-empty contentTypes (1-4 content genres). \
             Set it with `--content-types <genre>` (repeatable, or comma-separated) on hamuna ops add direction, \
             or propose it in proposal.contentTypes and acceptProposal."
                .to_string(),
        );
    }
    if direction.content_types.len() > MAX_CONTENT_TYPE_PREFS {
        return Err(format!(
            "[ops-store] contentTypes allows at most {} genres in priority order — keep only what this account will actually make.",
            MAX_CONTENT_TYPE_PREFS
        ));
    }

    // 定稿时刻：状态变成 active 的那一刻。已经有定稿时刻的方向被再次写
    // （Agent 提修订、人改字段）**不刷新** —— 「上次定稿」问的是定下来的
    // 那一刻，不是最后一次写。唯一的例外是采纳修订：那正是把新值定下来。
    //
    // 老记录没有这个值：它们定稿在这条规则之前。这种方向再次被写时补上当前
    // 时刻是错的（定稿可能发生在几个月前），所以只在「这一次写让它变成
    // active」时补。
    if direction.status == OpsDirectionStatus::Active && !was_active {
        finalized_now = true;
    }
    if finalized_now {
        direction.finalized_at = Some(now_iso());
    }

    direction.created_at =
        resolve_created_at(existing.map(|old| old.created_at.as_str()), &direction.created_at);
    // 派工时刻：人把这条方向交给 Agent 的那一刻。没有原话就没什么可派 ——
    // 让人先去写原话，而不是让 Agent 去猜这个号要做什么。
    //
    // **只有人那扇门能派工。** Agent 自己宣称「派过了」就能让这一行从「等你派」
    // 变成「等 Agent」—— 人于是以为不用管，方向就永远停在那儿。派工是人的
    // 动作，跟采纳修订一样。
    if dispatch {
        if actor != OpsActor::User {
            return Err(
                "[ops-store] only the user can hand a direction to the Agent".to_string()
            );
        }
        if direction.brief.trim().is_empty() {
            return Err(format!(
                "Direction {} has no brief to hand to the Agent",
                direction.id
            ));
        }
        direction.dispatched_at = Some(now_iso());
    }
    direction.updated_at = now_iso();
    // 「谁在改」记的是**这一次写**，不是「定稿那一刻是谁点的」：定稿之后谁又
    // 改了别的字段，这两件事就分开了。「谁定的稿」是 `finalized_at` 那一刻的事，
    // 「谁在改」是此刻的事 —— 界面要问的是后者。
    direction.last_touched_by = Some(actor);
    upsert_by_id(&mut state.directions, direction, |d| d.id.as_str())
}

/// 写账号。除了 id，**也认 `platform` 作为天然键**：账号天然是「一个平台一个
/// 号」，调用方（尤其是 Agent）知道平台就够了，不必先 list 一遍找 id。
///
/// 平台是必填的：没有平台的账号既没法找到登录页，也没法校验唯一性。
fn upsert_account(
    state: &mut OpsState,
    patch: serde_json::Map<String, serde_json::Value>,
) -> Result<String, String> {
    let id = patch_id(&patch);
    let platform = patch
        .get("platform")
        .and_then(|value| value.as_str())
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty());

    let existing = match id.as_deref() {
        Some(id) => state.accounts.iter().find(|a| a.id == id),
        None => platform
            .as_deref()
            .and_then(|p| state.accounts.iter().find(|a| a.platform == p)),
    };

    let mut account: OpsAccount = merge_patch(existing, &patch)?;
    if account.platform.trim().is_empty() {
        return Err("account requires a platform".to_string());
    }
    if account.id.trim().is_empty() {
        // id 从平台派生：同平台重复 upsert 落在同一条上，不靠调用方记 id。
        account.id = format!("acc-{}", account.platform);
    }
    validate_account_defaults(&account)?;

    account.created_at =
        resolve_created_at(existing.map(|old| old.created_at.as_str()), &account.created_at);
    account.updated_at = now_iso();
    upsert_by_id(&mut state.accounts, account, |a| a.id.as_str())
}

/// 开工默认对**合并后的整条记录**校验（新增字段在老台账里全为 `None`，
/// 老记录零误伤；改动某一默认项时顺手清掉不相关的残留也一并被检查）：
/// 预填值一旦落库就会被每次开工带出来，留着不合法的组合只会悄悄害人。
///
/// 形态表与 `OpsForms.tsx::FORM_OPTIONS` / `shared/ops.ts::OPS_PLATFORM_FORMS`
/// 保持一致：`image_only` 不在开工单选里，平台不做的形态也不给预填。
/// 这里只管「能不能选这档形态」，数值上限（时长 600s / 图片 120 张 /
/// 字数 20000）取各平台 limits 与兜底的共同外边界；平台更严的上限由前端
/// 输入框 clamp，不做硬约束。
fn validate_account_defaults(account: &OpsAccount) -> Result<(), String> {
    if let Some(form) = account.default_form {
        let allowed: &[OpsContentForm] = match account.platform.as_str() {
            "douyin" | "kuaishou" | "weixin-channels" | "bilibili" => &[
                OpsContentForm::VideoClip,
                OpsContentForm::VideoAigc,
                OpsContentForm::VideoOral,
            ],
            "xiaohongshu" | "wechat-mp" => &[OpsContentForm::ImageText],
            "zhihu" => &[OpsContentForm::TextOnly, OpsContentForm::ImageText],
            // 平台合法性由 check_platform / 状态校验统一报错，这里不重复拦。
            _ => &[],
        };
        if !allowed.contains(&form) {
            return Err(format!(
                "[ops-store] account.defaultForm {} is not offered for platform {} — \
                 account defaults prefill the start form, so it must be one of that \
                 platform's form options (and never image_only)",
                form.as_str(),
                account.platform
            ));
        }
    }
    let (max_duration, max_images_cap, max_words) = ACCOUNT_DEFAULT_LIMITS;
    if let Some(sec) = account.default_duration_sec {
        if sec == 0 || sec > max_duration {
            return Err(format!(
                "[ops-store] account.defaultDurationSec must be 1-{max_duration} seconds"
            ));
        }
    }
    if let Some(n) = account.default_max_images {
        if n == 0 || n > max_images_cap {
            return Err(format!(
                "[ops-store] account.defaultMaxImages must be 1-{max_images_cap}"
            ));
        }
    }
    if let Some(n) = account.default_word_count {
        if n == 0 || n > max_words {
            return Err(format!(
                "[ops-store] account.defaultWordCount must be 1-{max_words}"
            ));
        }
    }
    Ok(())
}

/// 写线索。除了 id，也认 `(platform, comment_id)` 作为天然键：同一段评论被
/// 反复采集只会**合并**成一条。
///
/// `comment_id` 必填——没有它就判不了重，重复采集会把「有多少人在问价」
/// 灌上假数。`platform` 必填，理由同 `upsert_account`。
fn upsert_clue(
    state: &mut OpsState,
    patch: serde_json::Map<String, serde_json::Value>,
    actor: OpsActor,
) -> Result<String, String> {
    let id = patch_id(&patch);
    let platform = patch
        .get("platform")
        .and_then(|value| value.as_str())
        .map(|value| value.trim())
        .filter(|value| !value.is_empty());
    let comment_id = patch
        .get("commentId")
        .and_then(|value| value.as_str())
        .map(|value| value.trim())
        .filter(|value| !value.is_empty());

    let existing = match id.as_deref() {
        Some(id) => state.clues.iter().find(|clue| clue.id == id),
        None => comment_id.and_then(|comment_id| {
            state.clues.iter().find(|clue| {
                clue.comment_id == comment_id
                    && platform.map(|p| clue.platform == p).unwrap_or(true)
            })
        }),
    };

    let mut clue: OpsClue = merge_patch(existing, &patch)?;
    if clue.platform.trim().is_empty() {
        return Err("clue requires a platform".to_string());
    }
    if clue.comment_id.trim().is_empty() {
        return Err("clue requires a commentId".to_string());
    }
    // 获客线索必须指得出是哪个对标号的作品下的。少了它，一条线索在面板上
    // 看不出该去回谁、三天后也无从复核；而且它与「我们自己作品下的评论」
    // 在寿命上完全不同（见 `prune_stale_benchmark_clues`）。
    if clue.origin == OpsClueOrigin::Benchmark
        && clue
            .benchmark_id
            .as_deref()
            .map(|value| value.trim().is_empty())
            .unwrap_or(true)
    {
        return Err(
            "a benchmark clue requires benchmarkId — it has to point at which \
             benchmark account's work the comment came from"
                .to_string(),
        );
    }
    // **线索离开 `new` 这一步归人。** `qualified` 是「值得跟进」，`archived` 是
    // 「处理完了」——两个都是对人的注意力下的判断。Agent 采到一条线索时连它
    // 是不是需求都不知道；它自己标掉，面板上那条「待处理」的计数就凭空少一条，
    // 人再也不会看到。
    //
    // 已经被人判过的线索（qualified）Agent 可以归档：那只是把处理完的东西收尾。
    // 只拦「这一轮真的动了 status」的写：整条读出来改个 note 再写回去是常见
    // 写法，那种回填里带着人已标好的状态，不该报错。
    let leaving_new = existing.map_or(true, |old| old.status == OpsClueStatus::New);
    if actor != OpsActor::User
        && patch.contains_key("status")
        && leaving_new
        && clue.status != OpsClueStatus::New
    {
        return Err(
            "only the user can take a clue out of 'new' — the Agent records clues, \
             it does not decide which ones are worth following up or already handled"
                .to_string(),
        );
    }
    if clue.id.trim().is_empty() {
        clue.id = generate_id("clue");
    }
    clue.created_at = resolve_created_at(
        existing.map(|old| old.created_at.as_str()),
        &clue.created_at,
    );
    clue.updated_at = now_iso();
    upsert_by_id(&mut state.clues, clue, |c| c.id.as_str())
}

/// 写对标账号的爆款作品。除了 id，也认 `(platform, work_url)` 作为天然键：
/// 同一条作品被反复扫到只合并成一条，数字刷新、拆分更新。
///
/// `benchmark_id` 与 `work_url` 都必填：前者说清「谁家的」，后者说清「哪一条」。
/// 少了任一个，这条记录在面板上就只剩一个孤零零的链接，没法回答「这是谁爆的」。
///
/// **门槛判定不在这里做。** 这层只负责存事实：门槛由用户在设置里定，采集时
/// 由 Agent 按门槛筛过一遍再写进来。把判定搬到 store 会让「为什么这条进了清单」
/// 变成只有 store 知道的事 —— 而门槛是可以改的，改完旧记录就不该被重判。
fn upsert_hit(
    state: &mut OpsState,
    patch: serde_json::Map<String, serde_json::Value>,
) -> Result<String, String> {
    let id = patch_id(&patch);
    // 补丁里带了 workUrl 就先归一化再合并 —— 同一条作品从分享面板复制一次带
    // 追踪参数、Agent 记一次不带，天然键就认不回来，同一条会进两次台账。
    // 归一化规则与对标主页共用 `canonical_benchmark_url`：它只做不改变指向的
    // 动作（scheme 升 https、小写 host、去追踪参数、去尾斜杠），作品 id 在
    // path 里，原样保留。
    let mut patch = patch;
    if let Some(raw) = patch
        .get("workUrl")
        .and_then(|value| value.as_str())
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
    {
        patch.insert(
            "workUrl".to_string(),
            serde_json::Value::String(canonical_benchmark_url(&raw)),
        );
    }

    let platform = patch
        .get("platform")
        .and_then(|value| value.as_str())
        .map(|value| value.trim())
        .filter(|value| !value.is_empty());
    let work_url = patch
        .get("workUrl")
        .and_then(|value| value.as_str())
        .filter(|value| !value.is_empty());

    let existing = match id.as_deref() {
        Some(id) => state.hits.iter().find(|hit| hit.id == id),
        None => work_url.and_then(|work_url| {
            state.hits.iter().find(|hit| {
                let platform_matches = platform.map_or(true, |p| hit.platform == p);
                platform_matches && canonical_benchmark_url(&hit.work_url) == work_url
            })
        }),
    };

    let mut hit: OpsHit = merge_patch(existing, &patch)?;
    if hit.platform.trim().is_empty() {
        return Err("hit requires a platform".to_string());
    }
    if hit.benchmark_id.trim().is_empty() {
        return Err(
            "hit requires a benchmarkId — it has to say whose work this is".to_string(),
        );
    }
    if hit.work_url.trim().is_empty() {
        return Err("hit requires a workUrl".to_string());
    }
    hit.style = hit.style.trim().to_string();
    if !hit.style.is_empty()
        && !matches!(
            hit.style.as_str(),
            "talking-head" | "alien-science" | "ancient-absurd" | "brainhole" | "other"
        )
    {
        return Err(
            "hit style must be one of talking-head / alien-science / ancient-absurd / brainhole / other"
                .to_string(),
        );
    }
    hit.content_type = hit.content_type.trim().to_string();
    if !hit.content_type.is_empty()
        && !matches!(hit.content_type.as_str(), "image_text" | "video")
    {
        return Err("hit contentType must be image_text or video (or empty)".to_string());
    }
    if hit.id.trim().is_empty() {
        hit.id = generate_id("hit");
    }
    hit.created_at = resolve_created_at(
        existing.map(|old| old.created_at.as_str()),
        &hit.created_at,
    );
    hit.updated_at = now_iso();
    upsert_by_id(&mut state.hits, hit, |h| h.id.as_str())
}

/// 写对标账号。除了 id，也认 `(platform, profile_url)` 作为天然键：同一个主页
/// 反复加只合并成一条。
///
/// `profile_url` 必填——它是对标账号的身份，没有它就分不清「同一家」和
/// 「两个撞名的号」。
///
/// **落库前把它归一化**（`canonical_benchmark_url`），这样台账里只存一种形态，
/// 面板上看得见、手也改得动。查询同样用规范形态，两个方向共用同一个函数 ——
/// 只归一化一边的话，写进去的是规范形态、查的是原串，照样认不回来。
fn upsert_benchmark(
    state: &mut OpsState,
    patch: serde_json::Map<String, serde_json::Value>,
) -> Result<String, String> {
    let id = patch_id(&patch);
    // 补丁里带了 profileUrl 就先归一化再合并 —— 合并完再改也能对，但那时
    // 已经拿着原串查过一遍了，等于白查。
    let mut patch = patch;
    if let Some(raw) = patch
        .get("profileUrl")
        .and_then(|value| value.as_str())
        .map(|value| value.trim().to_string())
        .filter(|value| !value.is_empty())
    {
        patch.insert(
            "profileUrl".to_string(),
            serde_json::Value::String(canonical_benchmark_url(&raw)),
        );
    }

    let platform = patch
        .get("platform")
        .and_then(|value| value.as_str())
        .map(|value| value.trim())
        .filter(|value| !value.is_empty());
    let profile_url = patch
        .get("profileUrl")
        .and_then(|value| value.as_str())
        .filter(|value| !value.is_empty());

    let existing = match id.as_deref() {
        Some(id) => state
            .benchmarks
            .iter()
            .find(|benchmark| benchmark.id == id),
        // 补丁带了 platform 就两段都比；没带就只按 URL 找 —— 合并后
        // platform 沿用的是已有记录那条，所以「同 URL 不同平台」时命中哪条
        // 都一样（各平台一条是合法的，天然键不冲突）。
        None => profile_url.and_then(|profile_url| {
            state.benchmarks.iter().find(|benchmark| {
                let platform_matches = platform.map_or(true, |p| benchmark.platform == p);
                platform_matches && canonical_benchmark_url(&benchmark.profile_url) == profile_url
            })
        }),
    };

    // **按天然键合并时，空串 = 「没填」，不是「清空」。**
    //
    // 面板的「新增」表单把 `name` / `why` / `evidence` 一律提交（没填就是空串）。
    // 一旦这条 URL 已经躺着一条 Agent 记过的记录，直接合并就会拿空串盖掉
    // 「同赛道，讲解式开头」这类理由 —— 用户只是想加一条，结果悄悄抹了别人的证据。
    //
    // 带了 `id` 的写入是**编辑**，那时空串是「我要清掉这一栏」，照常覆盖。
    if existing.is_some() && id.is_none() {
        for key in ["name", "why", "evidence"] {
            let is_blank = patch
                .get(key)
                .and_then(|value| value.as_str())
                .is_some_and(|value| value.trim().is_empty());
            if is_blank {
                patch.remove(key);
            }
        }
    }

    let mut benchmark: OpsBenchmark = merge_patch(existing, &patch)?;
    if benchmark.platform.trim().is_empty() {
        return Err("benchmark requires a platform".to_string());
    }
    if benchmark.profile_url.trim().is_empty() {
        return Err("benchmark requires a profileUrl".to_string());
    }
    // 老数据 / 手改过的台账里可能还是原串形态，顺手拉齐。
    benchmark.profile_url = canonical_benchmark_url(&benchmark.profile_url);
    if benchmark.id.trim().is_empty() {
        benchmark.id = generate_id("benchmark");
    }
    benchmark.created_at = resolve_created_at(
        existing.map(|old| old.created_at.as_str()),
        &benchmark.created_at,
    );
    benchmark.updated_at = now_iso();
    upsert_by_id(&mut state.benchmarks, benchmark, |b| b.id.as_str())
}

/// 写物料。除了 id，**也认 `path` 作为天然键**：上传流程只知道自己刚把文件
/// 放到哪个路径，让它先 list 一遍找 id 是白跑一轮。
///
/// `noteSource` **由写入门决定**，不是字段：补丁里带了同名键会被丢弃，然后按
/// `actor` 重写。理由和方向记录的 `lastTouchedBy` 一样 —— Agent 能自称「这是我
/// 猜的」没问题，但它不该能自称「这是用户说的」。
///
/// 「值真的变了才改作者」这一条同样照搬方向的门控写法：把整条记录读出来、
/// 只改 `brief` 再写回去，是常见写法，那种写回里会带着用户已经写好的 `note`。
/// 原样回填不该把用户写的描述记成 Agent 的推测。
fn upsert_material(
    state: &mut OpsState,
    patch: serde_json::Map<String, serde_json::Value>,
    actor: OpsActor,
) -> Result<String, String> {
    let id = patch_id(&patch);
    let path = patch
        .get("path")
        .and_then(|value| value.as_str())
        .map(|value| value.trim())
        .filter(|value| !value.is_empty())
        .map(|value| value.to_string());

    let existing = match id.as_deref() {
        Some(id) => state.materials.iter().find(|material| material.id == id),
        None => path
            .as_deref()
            .and_then(|path| state.materials.iter().find(|material| material.path == path)),
    };
    let previous_note = existing.map(|old| old.note.clone()).unwrap_or_default();
    let previous_source = existing.and_then(|old| old.note_source);

    let mut material: OpsMaterial = merge_patch(existing, &patch)?;
    if material.path.trim().is_empty() {
        return Err("material requires a path".to_string());
    }
    if material.file_name.trim().is_empty() {
        // 文件名从路径末段推。调用方（上传流程）手上只有路径，要求它自己
        // 再算一遍是把它该做的事复制到第二个地方。
        material.file_name = material
            .path
            .rsplit(['/', '\\'])
            .next()
            .unwrap_or_default()
            .to_string();
    }
    if material.id.trim().is_empty() {
        material.id = generate_id("material");
    }

    material.note_source = resolve_note_source(
        &material.note,
        &previous_note,
        previous_source,
        actor,
    );

    material.created_at = resolve_created_at(
        existing.map(|old| old.created_at.as_str()),
        &material.created_at,
    );
    material.updated_at = now_iso();
    upsert_by_id(&mut state.materials, material, |m| m.id.as_str())
}

/// 写 SKU。除了 id，**也认 `name` 作为天然键**：面板与 CLI 通常只知道
/// 名称或编码，先 list 一次抄 id 是白跑一轮。
///
/// `images` 去空白、去重并按原顺序保存；同一张图片若已属于别的 SKU，直接
/// 拒绝而不是静默从别人那里抢走。`texts` 去空白空串。
fn upsert_sku(
    state: &mut OpsState,
    patch: serde_json::Map<String, serde_json::Value>,
) -> Result<String, String> {
    let id = patch_id(&patch);
    let name = patch
        .get("name")
        .and_then(|value| value.as_str())
        .map(|value| value.trim())
        .filter(|value| !value.is_empty())
        .map(|value| value.to_string());

    let existing = match id.as_deref() {
        Some(id) => state.skus.iter().find(|sku| sku.id == id),
        None => name
            .as_deref()
            .and_then(|name| state.skus.iter().find(|sku| sku.name == name)),
    };

    let mut sku: OpsSku = merge_patch(existing, &patch)?;
    sku.name = sku.name.trim().to_string();
    if sku.name.is_empty() {
        return Err("sku requires a name".to_string());
    }
    if state
        .skus
        .iter()
        .any(|other| other.id != sku.id && other.name == sku.name)
    {
        return Err(format!("SKU name already exists: {}", sku.name));
    }
    if sku.id.trim().is_empty() {
        sku.id = generate_id("sku");
    }

    let mut seen_images: HashSet<String> = HashSet::new();
    let mut images = Vec::new();
    for image in &sku.images {
        let image = image.trim();
        if image.is_empty() {
            continue;
        }
        if !seen_images.insert(image.to_string()) {
            continue;
        }
        if let Some(owner) = state
            .skus
            .iter()
            .find(|other| other.id != sku.id && other.images.iter().any(|p| p == image))
        {
            return Err(format!("Image {} already belongs to SKU {}", image, owner.name));
        }
        images.push(image.to_string());
    }
    sku.images = images;

    let mut seen_text_files: HashSet<String> = HashSet::new();
    let mut text_files = Vec::new();
    for path in &sku.text_files {
        let path = path.trim();
        if path.is_empty() || !seen_text_files.insert(path.to_string()) {
            continue;
        }
        if let Some(owner) = state
            .skus
            .iter()
            .find(|other| other.id != sku.id && other.text_files.iter().any(|p| p == path))
        {
            return Err(format!("Text file {} already belongs to SKU {}", path, owner.name));
        }
        text_files.push(path.to_string());
    }
    sku.text_files = text_files;

    let mut seen_texts: HashSet<String> = HashSet::new();
    let mut texts = Vec::new();
    for text in &sku.texts {
        let text = text.trim();
        if text.is_empty() || !seen_texts.insert(text.to_string()) {
            continue;
        }
        texts.push(text.to_string());
    }
    sku.texts = texts;

    sku.created_at = resolve_created_at(
        existing.map(|old| old.created_at.as_str()),
        &sku.created_at,
    );
    sku.updated_at = now_iso();
    upsert_by_id(&mut state.skus, sku, |s| s.id.as_str())
}

/// 写一轮运营记录。
///
/// `sources` 是唯一有额外规矩的字段：每条都必须是**单个 http(s) URL**（可带
/// `title` / `metric` / `benchmarkId`），且一轮最多 [`OPS_RUN_MAX_SOURCES`] 条。
/// 这一轮「参考了什么」的全部价值就在于事后能点回去看；混进「URL + 一段中文说明」
/// 这种条目就点不回去了。校验只做在**真的传了 `sources` 的这次写**上，理由同
/// `sourceRefs`：老数据不许让整份台账读不出来。
///
/// `kind` 由 [`OpsRunSource`] 的反序列化从 `url` 重算，调用方传什么都会被丢弃。
///
/// 新建（不是 update）还有四道门，和 `topic.angle` 一样落在 store 而不是只靠
/// prompt：谁写都一样，CLI / 管理 API / 测试都逃不掉。
///
/// 1. `goal` 与 `sampledAt` 非空 —— 一轮的价值是「当时要拿到什么」「看清输入的
///    时刻」，缺任何一个都只是一条查不出用途的空记录。老台账里可能有空值，
///    所以只在真的动了这个字段时校验（新建一律算动了），不按整条记录查。
/// 2. 上一轮没收尾不许叠新轮（G34）—— 判据只能是 `conclusion` 与 `blockedOn`
///    都空（run 没有 status 字段）。之前只写在 `ops-pipeline` 里，Agent 照样
///    叠出两条半成品轮次；现在由 store 拒绝，报错给出上一轮 id 和补写命令。
/// 3. 只有会产出选题的轮次才该开 run —— 「这一轮会不会出选题」store 判不了，
///    仍靠 SOP 约束；这里只管字段完整性与不叠轮。
/// 4. **Agent 新建的 run 至少要有一条热榜输入**（`hotlist: true`，G173）——
///    `run-41ef0e50` 的 sources 有 5 条（链接抓取 + 对标），但一条热榜都没有，
///    因为 `ops-topic` 把「没有热点简报不要自己扫热榜」当成了跳过 `ops-signal`
///    的许可，全程没扫全网热点。人面板手加选题会经 `TopicForm` 开一条无
///    sources 的 run（`OpsActor::User`），所以这道门只拦 Agent。
fn upsert_run(
    state: &mut OpsState,
    patch: serde_json::Map<String, serde_json::Value>,
    actor: OpsActor,
) -> Result<String, String> {
    let id = patch_id(&patch);
    let existing = id.as_deref().and_then(|id| state.runs.iter().find(|run| run.id == id));
    let creating = existing.is_none();

    if let Some(serde_json::Value::Array(values)) = patch.get("sources") {
        if values.len() > OPS_RUN_MAX_SOURCES {
            return Err(format!(
                "[ops-store] run records at most {} input snapshots, got {}. Keep the highest-scoring ones: the snapshot exists to show why this round decided what it did, not to mirror the whole board.",
                OPS_RUN_MAX_SOURCES,
                values.len()
            ));
        }
        for value in values {
            let url = match value {
                serde_json::Value::String(url) => url.as_str(),
                serde_json::Value::Object(map) => match map.get("url") {
                    Some(serde_json::Value::String(url)) => url.as_str(),
                    _ => return Err("[ops-store] run sources entries require a url".to_string()),
                },
                other => return Err(format!("[ops-store] Invalid run source entry: {}", other)),
            };
            validate_source_ref(url)?;
        }
    }

    let mut run: OpsRun = merge_patch(existing, &patch)?;
    run.platform = run.platform.trim().to_string();
    // 空 = 通盘扫、还没定平台，合法。非空就得是注册表里的 id：轮次的平台会
    // 决定面板把它归到哪一栏，写个「抖音」进去等于建了第八个平台。
    if !run.platform.is_empty() {
        check_platform(&run.platform)?;
    }
    if creating || patch.contains_key("goal") {
        if run.goal.trim().is_empty() {
            return Err(
                "[ops-store] a run requires a goal — one sentence on what this round set out to produce (e.g. 给干菌子找一条能做的角度). Pass --goal-file goal.md."
                    .to_string(),
            );
        }
    }
    if creating || patch.contains_key("sampledAt") {
        if run.sampled_at.trim().is_empty() {
            return Err(
                "[ops-store] a run requires sampledAt — when these inputs were actually seen (ISO 8601), not now. Pass --sampledAt <iso>."
                    .to_string(),
            );
        }
    }
    if creating && actor != OpsActor::User && !run.sources.iter().any(|s| s.hotlist) {
        return Err(
            "[ops-store] a new run needs at least one hot-list input snapshot from this round's ops-signal scan (G173) — a round with no hot-list source means nobody scanned the web's hot lists, so the run's \"what I looked at\" timeline shows no heat at all. Run ops-signal first (interactive: browser; unattended: curl xxapi → 60s → newsnow, see ops-signal/references/hotlist-sources.md), then pass at least one --run-source with \"hotlist\": true, e.g. --run-source '{\"url\":\"https://www.douyin.com/hot/…\",\"title\":\"…\",\"metric\":\"…\",\"hotlist\":true}'."
                .to_string(),
        );
    }
    if creating {
        // 最近一条按 createdAt（与面板 `deriveRunViewList` 的 sampledAt 排序不同，
        // 这里守的是开轮时刻的先后：谁最后建的谁就是「上一轮」）。
        if let Some(prev) = state.runs.iter().max_by(|a, b| a.created_at.cmp(&b.created_at)) {
            if prev.conclusion.trim().is_empty() && prev.blocked_on.trim().is_empty() {
                return Err(format!(
                    "[ops-store] previous run {} is unfinished — it has neither conclusion nor blockedOn, and a new run on top of it would mix two rounds' inputs. Close it first: if you know how it ended, write it back (hamuna ops update run --id {} --conclusion-file … / --blocked-on-file …); if you don't and someone is there, ask them whether to continue that run or void it (void = update --conclusion \"作废：…\", never remove the run). If this is production/publishing work on existing topics, reuse that run's id instead of opening a new round — only rounds that produce topics open a run.",
                    prev.id, prev.id
                ));
            }
        }
    }
    if run.id.trim().is_empty() {
        run.id = generate_id("run");
    }
    run.created_at = resolve_created_at(
        existing.map(|old| old.created_at.as_str()),
        &run.created_at,
    );
    run.updated_at = now_iso();
    upsert_by_id(&mut state.runs, run, |r| r.id.as_str())
}

fn upsert_style(
    state: &mut OpsState,
    patch: serde_json::Map<String, serde_json::Value>,
) -> Result<String, String> {
    let existing = state.style.as_ref();
    let mut style: OpsStyle = merge_patch(existing, &patch)?;
    if style.id.trim().is_empty() {
        style.id = "style".to_string();
    }
    style.updated_at = now_iso();
    let id = style.id.clone();
    state.style = Some(style);
    Ok(id)
}

fn upsert_settings(
    state: &mut OpsState,
    patch: serde_json::Map<String, serde_json::Value>,
) -> Result<String, String> {
    let existing = state.settings.as_ref();
    let mut settings: OpsSettings = merge_patch(existing, &patch)?;
    if settings.id.trim().is_empty() {
        settings.id = "settings".to_string();
    }
    settings.updated_at = now_iso();
    let id = settings.id.clone();
    state.settings = Some(settings);
    Ok(id)
}

/// 删掉超过保鲜期的**对标号获客线索**。
///
/// 「只保留 3 天内的」指获客清单：别人作品下面的「多少钱 / 在哪买」三天后
/// 再去回已经没有意义，留着只会把面板灌满。自己作品下的评论是复盘材料，
/// 人已经判过的（`qualified`）和留档的（`archived`）也是人做出的判断 ——
/// 这两类都不按时间抹。
///
/// 判的是 `createdAt`（**我们第一次采到它的时间**），不是评论自己发布的
/// 时间：一条三个月前的老评论今天才被发现，它对获客的价值从今天算起。
fn prune_stale_benchmark_clues(state: &mut OpsState) -> bool {
    let cutoff = chrono::Utc::now() - chrono::Duration::days(BENCHMARK_CLUE_TTL_DAYS);
    let before = state.clues.len();
    state.clues.retain(|clue| {
        if clue.origin != OpsClueOrigin::Benchmark || clue.status != OpsClueStatus::New {
            return true;
        }
        match chrono::DateTime::parse_from_rfc3339(clue.created_at.trim()) {
            Ok(created) => created.with_timezone(&chrono::Utc) >= cutoff,
            // 时间读不出来就不删：宁可多留一条，也不能因为格式怪就删掉线索。
            Err(_) => true,
        }
    });
    state.clues.len() != before
}

/// 清掉过期的拆解中间产物。
///
/// 两处：`ops/refs/<platform>-<workId>/`（文字拆解包）与
/// `hamuna_files/temp/benchv/`（原片与抽帧）。原片是别人的版权素材，
/// 留着既占空间也是风险 —— 7 天是兜底上限，正常拆完当场就该删。
///
/// 判据用**目录自身 mtime**，不递归取最新子项：拆解是一次性写入，写完
/// 那一刻目录 mtime 就是最后一次被碰的时间；真要说偏差，也只是多留几天。
///
/// symlink 一律跳过。`remove_dir_all` 对链接本身会报错，但更根本的是：
/// 跟随删除会把工作区外的东西删掉。
///
/// 失败只记日志。清理是维护动作，不能因为它失败让台账读不出来 —— 和
/// `read_state` 里合并写回失败的处理一样。
fn gc_benchmark_refs(workspace_root: &Path) {
    let Some(cutoff) = SystemTime::now()
        .checked_sub(Duration::from_secs(BENCHMARK_REF_TTL_DAYS as u64 * 86_400))
    else {
        return;
    };
    gc_benchmark_refs_before(workspace_root, cutoff);
}

/// `gc_benchmark_refs` 的可测内核：cutoff 由调用方给，测试才不用改文件的
/// mtime（Rust std 改不了 mtime，为一条删除规则加个依赖不划算）。
fn gc_benchmark_refs_before(workspace_root: &Path, cutoff: SystemTime) {
    const REF_DIRS: [&str; 2] = ["ops/refs", "hamuna_files/temp/benchv"];

    for relative in REF_DIRS {
        // 目录不存在（还没拆过）就走开，这是常态，不是错误。
        let Ok(dir) = resolve_inside_workspace(workspace_root, relative) else {
            continue;
        };
        let Ok(entries) = fs::read_dir(&dir) else {
            continue;
        };
        for entry in entries.flatten() {
            let path = entry.path();
            let Ok(meta) = fs::symlink_metadata(&path) else {
                continue;
            };
            if meta.file_type().is_symlink() {
                continue;
            }
            let Ok(modified) = meta.modified() else {
                continue;
            };
            if modified >= cutoff {
                continue;
            }
            let result = if meta.is_dir() {
                fs::remove_dir_all(&path)
            } else {
                fs::remove_file(&path)
            };
            if let Err(e) = result {
                crate::ulog_warn!(
                    "[ops-store] 清理过期拆解产物失败 {}: {}",
                    path.display(),
                    e
                );
            }
        }
    }
}

/// 删除一条记录。找不到就报错——静默成功会让调用方以为删掉了。
pub fn delete_item(
    workspace_root: &Path,
    kind: OpsItemKind,
    id: &str,
) -> Result<OpsState, String> {
    mutate_state(workspace_root, |state| {
        let removed = match kind {
            OpsItemKind::Direction => {
                remove_by_id(&mut state.directions, id, |d| d.id.as_str())
            }
            OpsItemKind::Account => {
                remove_by_id(&mut state.accounts, id, |a| a.id.as_str())
            }
            OpsItemKind::Topic => remove_by_id(&mut state.topics, id, |t| t.id.as_str()),
            OpsItemKind::Asset => remove_by_id(&mut state.assets, id, |a| a.id.as_str()),
            OpsItemKind::Review => remove_by_id(&mut state.reviews, id, |r| r.id.as_str()),
            OpsItemKind::Rule => remove_by_id(&mut state.rules, id, |r| r.id.as_str()),
            OpsItemKind::Clue => remove_by_id(&mut state.clues, id, |c| c.id.as_str()),
            OpsItemKind::Hit => remove_by_id(&mut state.hits, id, |h| h.id.as_str()),
            OpsItemKind::Benchmark => {
                remove_by_id(&mut state.benchmarks, id, |b| b.id.as_str())
            }
            OpsItemKind::Material => remove_by_id(&mut state.materials, id, |m| m.id.as_str()),
            OpsItemKind::Sku => {
                let removed = remove_by_id(&mut state.skus, id, |s| s.id.as_str());
                if removed {
                    for topic in &mut state.topics {
                        if topic.sku_id.as_deref() == Some(id) {
                            topic.sku_id = None;
                        }
                    }
                }
                removed
            }
            OpsItemKind::Run => {
                let removed = remove_by_id(&mut state.runs, id, |r| r.id.as_str());
                if removed {
                    // 轮次的产出靠 topic.run_id 反指，不在 run 上存 id 列表。
                    // 删除轮次必须沿这条链把产出一起删掉，否则选题 / 素材 / 复盘
                    // 会变成没主的历史孤儿；线索不是产出，只摘掉指向已删素材的引用。
                    let mut dead_topics = std::collections::HashSet::new();
                    state.topics.retain(|topic| {
                        let dead = topic.run_id.as_deref() == Some(id);
                        if dead {
                            dead_topics.insert(topic.id.clone());
                        }
                        !dead
                    });
                    let mut dead_assets = std::collections::HashSet::new();
                    state.assets.retain(|asset| {
                        let dead = asset
                            .topic_id
                            .as_deref()
                            .map(|topic_id| dead_topics.contains(topic_id))
                            .unwrap_or(false);
                        if dead {
                            dead_assets.insert(asset.id.clone());
                        }
                        !dead
                    });
                    state.reviews.retain(|review| !dead_assets.contains(&review.asset_id));
                    for clue in &mut state.clues {
                        if clue
                            .asset_id
                            .as_deref()
                            .map(|asset_id| dead_assets.contains(asset_id))
                            .unwrap_or(false)
                        {
                            clue.asset_id = None;
                        }
                    }
                }
                removed
            }
            OpsItemKind::Style => {
                let matched = state.style.as_ref().map(|s| s.id == id).unwrap_or(false);
                if matched {
                    state.style = None;
                }
                matched
            }
            OpsItemKind::Settings => {
                let matched = state
                    .settings
                    .as_ref()
                    .map(|s| s.id == id)
                    .unwrap_or(false);
                if matched {
                    state.settings = None;
                }
                matched
            }
        };
        if removed {
            Ok(())
        } else {
            Err(format!("No {} record with id {}", kind.as_str(), id))
        }
    })
    .map(|(state, _)| state)
}

fn upsert_by_id<T, F>(list: &mut Vec<T>, item: T, id_of: F) -> Result<String, String>
where
    F: Fn(&T) -> &str,
{
    let id = id_of(&item).to_string();
    if id.trim().is_empty() {
        return Err("id cannot be empty".to_string());
    }
    match list.iter_mut().find(|existing| id_of(existing) == id) {
        Some(slot) => *slot = item,
        None => list.push(item),
    }
    Ok(id)
}

fn remove_by_id<T, F>(list: &mut Vec<T>, id: &str, id_of: F) -> bool
where
    F: Fn(&T) -> &str,
{
    let before = list.len();
    list.retain(|item| id_of(item) != id);
    list.len() != before
}

// ── 事件 ────────────────────────────────────────────────────────────

/// 写成功后通知前端刷新面板。
///
/// 用全局 AppHandle（`logger::init_app_handle` 在 setup 里塞好的那个），这样
/// Tauri command 与管理 API（CLI 走的那条）共用同一个通知点，不需要把
/// AppHandle 穿到 axum 的 router state 里。
pub fn emit_changed(workspace: &str) {
    let Some(app) = crate::logger::get_app_handle() else {
        return;
    };
    let payload = serde_json::json!({ "workspace": workspace });
    if let Err(e) = app.emit("ops:changed", payload) {
        crate::ulog_warn!("[ops-store] Failed to emit ops:changed: {}", e);
    }
}

// ── Tauri 命令 ──────────────────────────────────────────────────────

#[tauri::command]
pub async fn cmd_ops_read(workspace: String) -> Result<OpsState, String> {
    let root = validate_workspace_root(&workspace)?;
    tauri::async_runtime::spawn_blocking(move || read_state(&root))
        .await
        .map_err(|e| format!("[ops-store] read task failed: {}", e))?
}

/// 写入结果：台账快照 + 刚写入那条记录的 id。
///
/// id 是新建时由 store 生成的——写者造不出它，只能由 store 回传。少了这个
/// 回传，写者就得写完再 list 一遍去找自己刚写的那条。
#[derive(Debug, Clone, Serialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsUpsertOutcome {
    pub state: OpsState,
    pub id: String,
}

/// 界面上的写入。**这是「人」那扇门** —— 只有 WebView 能调 Tauri 命令，
/// 管理 API（CLI / Agent 工具）走 `upsert_item`，记成 Agent。
///
/// actor 按门记、不按动作推断：CLI 也能 `--accept-proposal`，所以「采纳 ⇒ 人」
/// 这个推断不成立，只有门才算数。
#[tauri::command]
pub async fn cmd_ops_upsert(workspace: String, item: OpsUpsert) -> Result<OpsUpsertOutcome, String> {
    let root = validate_workspace_root(&workspace)?;
    let (state, id) =
        tauri::async_runtime::spawn_blocking(move || upsert_item_by(&root, item, OpsActor::User))
            .await
            .map_err(|e| format!("[ops-store] upsert task failed: {}", e))??;
    emit_changed(&workspace);
    Ok(OpsUpsertOutcome { state, id })
}

/// 这个工作区**生效**的设置（含存量全局授权的一次性迁移，见
/// `workspace_settings`）。
///
/// 为什么不复用 `cmd_ops_read` 让前端自己判：迁移规则（「没写过 settings
/// 就沿用全局 `autoRun`」）只有一份权威实现，在 Rust。前端再写一份缺省合并，
/// 就会在「面板显示关着、任务却还在跑」这种地方静默分叉。
#[tauri::command]
pub async fn cmd_ops_settings(workspace: String) -> Result<OpsSettings, String> {
    let root = validate_workspace_root(&workspace)?;
    tauri::async_runtime::spawn_blocking(move || effective_settings(&root))
        .await
        .map_err(|e| format!("[ops-store] settings task failed: {}", e))?
}

#[tauri::command]
pub async fn cmd_ops_delete(
    workspace: String,
    kind: OpsItemKind,
    id: String,
) -> Result<OpsState, String> {
    let root = validate_workspace_root(&workspace)?;
    let state = tauri::async_runtime::spawn_blocking(move || delete_item(&root, kind, &id))
        .await
        .map_err(|e| format!("[ops-store] delete task failed: {}", e))??;
    emit_changed(&workspace);
    Ok(state)
}

// ── 测试 ────────────────────────────────────────────────────────────

#[cfg(test)]
mod tests {
    use super::*;
    use crate::workspace_files::test_support::make_test_workspace;

    fn topic(id: &str) -> OpsTopic {
        OpsTopic {
            id: id.to_string(),
            title: format!("选题 {}", id),
            note: String::new(),
            // 非空：`upsert_topic` 拦新建时空 angle。单个测试要验证「老台账空
            // angle」时自己清空。
            angle: format!("{} 的角度", id),
            platform: "douyin".to_string(),
            run_id: None,
            sku_id: None,
            tags: Vec::new(),
            status: OpsTopicStatus::Idea,
            source: OpsTopicSource::Manual,
            source_refs: Vec::new(),
            hotness: None,
            form: None,
            form_aspect: None,
            content_type: Some(OpsContentType::OralExplainer),
            created_at: "2026-11-01T09:00:00".to_string(),
            updated_at: "2026-11-01T09:00:00".to_string(),
        }
    }

    fn asset(id: &str) -> OpsAsset {
        OpsAsset {
            id: id.to_string(),
            topic_id: None,
            title: format!("素材 {}", id),
            body: String::new(),
            product: String::new(),
            cta: String::new(),
            source_ref: None,
            cover: None,
            images: Vec::new(),
            video: None,
            shots: Vec::new(),
            platform: "xiaohongshu".to_string(),
            scheduled_at: None,
            status: OpsAssetStatus::Draft,
            published_at: None,
            platform_work_id: None,
            progress: 0,
            prediction: String::new(),
            downgrade_note: None,
            note: String::new(),
            note_source: None,
            created_at: "2026-11-01T09:00:00".to_string(),
            updated_at: "2026-11-01T09:00:00".to_string(),
        }
    }

    /// 把一个完整实体转成写入载荷（补丁）。
    fn upsert(kind: OpsItemKind, item: &impl Serialize) -> OpsUpsert {
        let value = serde_json::to_value(item).expect("serialize");
        let fields = value
            .as_object()
            .cloned()
            .expect("entity must serialize to a JSON object");
        OpsUpsert { kind, fields }
    }

    /// 默认合法的选题自检记录（五道硬门 + 自我批判 + 同质取证全过）。
    fn valid_topic_check(platform: &str) -> serde_json::Value {
        let now = chrono::Utc::now().to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
        serde_json::json!({
            "version": 1,
            "stage": "topic",
            "verdict": "pass",
            "checkedAt": now.clone(),
            "rounds": 1,
            "gates": {
                "demand": { "verdict": "pass", "evidence": "有需求" },
                "difference": {
                    "verdict": "pass",
                    "evidence": "有差异",
                    "counterintuitive": {
                        "commonBelief": "露营桌越便宜越划算",
                        "claim": "租房党第一张露营桌最不该先买便宜的",
                        "evidence": "实测 6 款折叠桌，低价款平均用 4 次就松垮",
                        "boundary": "一年只用一次时低价款够用"
                    },
                    "similarity": {
                        "queries": ["q"],
                        "platforms": [platform, "web"],
                        "samples": [
                            {
                                "platform": platform,
                                "url": "https://www.xiaohongshu.com/explore/abc",
                                "title": "折叠桌实测",
                                "copy": "实测 6 款折叠桌的承重与收纳",
                                "commentFeedback": "评论多问承重"
                            },
                            {
                                "platform": "web",
                                "url": "https://www.bing.com/search?q=q",
                                "title": "折叠桌 露营 测评",
                                "copy": "搜索结果页，无同题内容",
                                "commentFeedback": "暂未读到评论"
                            }
                        ],
                        "verdict": "unique",
                        "searchedAt": now
                    }
                },
                "feasibility": { "verdict": "pass", "evidence": "能做" },
                "compliance": { "verdict": "pass", "evidence": "合规" },
                "series": { "verdict": "pass", "evidence": "挂连载" }
            },
            "selfCritique": {
                "failure": "a",
                "whyOthers": "b",
                "downside": "c",
                "angleDurability": "d"
            }
        })
    }

    /// 在 `ws/ops/topics/<slug>.check.json` 落一份合法选题自检，返回相对路径。
    fn seed_topic_check(ws: &Path, slug: &str, platform: &str) -> String {
        let dir = ws.join("ops/topics");
        fs::create_dir_all(&dir).expect("mkdir ops/topics");
        let path = dir.join(format!("{slug}.check.json"));
        fs::write(
            &path,
            serde_json::to_string_pretty(&valid_topic_check(platform)).expect("serialize check"),
        )
        .expect("write topic check");
        format!("ops/topics/{slug}.check.json")
    }

    fn topic_upsert(ws: &Path, item: &OpsTopic) -> OpsUpsert {
        let mut upsert = upsert(OpsItemKind::Topic, item);
        let rel = seed_topic_check(ws, &item.id, &item.platform);
        upsert
            .fields
            .entry("contentType".to_string())
            .or_insert_with(|| serde_json::json!("oral_explainer"));
        upsert
            .fields
            .insert("selfcheckFile".to_string(), serde_json::json!(rel));
        upsert
    }

    /// 在 `ws/ops/assets/<asset_id>.plan.json` 落一份合法的成品阶段自检结论。
    fn seed_ready_plan(ws: &Path, asset_id: &str) {
        let now = chrono::Utc::now().timestamp_millis();
        let iso = |offset_ms: i64| {
            chrono::DateTime::<chrono::Utc>::from_timestamp_millis(now + offset_ms)
                .expect("timestamp")
                .to_rfc3339_opts(chrono::SecondsFormat::Millis, true)
        };
        let plan = serde_json::json!({
            "version": 1,
            "assetId": asset_id,
            "topicId": "t1",
            "steps": {},
            "compliance": {
                "plan": { "verdict": "pass", "checkedAt": iso(-40 * 60 * 1000), "rounds": 1 }
            },
            "selfCheck": {
                "plan": {
                    "verdict": "pass",
                    "checkedAt": iso(-30 * 60 * 1000),
                    "rounds": 1,
                    "gates": {
                        "aiFlavor": { "scores": [9, 9, 9, 9, 9], "total": 45, "verdict": "pass" },
                        "quality": { "scores": [7, 7, 7, 7, 7], "total": 35, "verdict": "pass" }
                    }
                },
                "ready": {
                    "verdict": "pass",
                    "checkedAt": iso(-60 * 1000),
                    "rounds": 2,
                    "gates": {
                        "aiFlavor": { "scores": [9, 9, 9, 9, 9], "total": 45, "verdict": "pass" },
                        "quality": { "scores": [8, 8, 8, 8, 8], "total": 40, "verdict": "pass" },
                        "platformSpec": {
                            "verdict": "pass",
                            "checks": [
                                { "item": "bodyLength", "measured": 320, "limit": 1000 }
                            ]
                        }
                    }
                }
            }
        });
        let dir = ws.join("ops/assets");
        fs::create_dir_all(&dir).expect("mkdir ops/assets");
        fs::write(
            dir.join(format!("{asset_id}.plan.json")),
            serde_json::to_string_pretty(&plan).expect("serialize plan"),
        )
        .expect("write plan");
    }

    fn direction(platform: &str, brief: &str) -> serde_json::Map<String, serde_json::Value> {
        serde_json::json!({ "platform": platform, "brief": brief })
            .as_object()
            .cloned()
            .expect("object")
    }

    #[test]
    fn direction_upsert_keys_on_platform_when_no_id_is_given() {
        let ws = make_test_workspace("ops-direction-key");
        let (_, first) = upsert_item(
            &ws,
            OpsUpsert { kind: OpsItemKind::Direction, fields: direction("douyin", "先做露营装备") },
        )
        .expect("first");
        // 第二次不带 id，只带平台 + 新字段：必须落在同一条上。
        let (state, second) = upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Direction,
                fields: direction("douyin", "改成做城市露营"),
            },
        )
        .expect("second");

        assert_eq!(first, second, "同平台必须复用同一条方向");
        assert_eq!(state.directions.len(), 1);
        assert_eq!(state.directions[0].brief, "改成做城市露营");
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn direction_accepting_a_proposal_clears_it_in_one_write() {
        let ws = make_test_workspace("ops-direction-accept");
        upsert_item(
            &ws,
            OpsUpsert { kind: OpsItemKind::Direction, fields: direction("douyin", "露营装备") },
        )
        .expect("seed");

        // Agent 提议一版修订。
        let propose = serde_json::json!({
            "platform": "douyin",
            "proposal": {
                "positioning": "夜间露营装备测评",
                "contentTypes": ["oral_explainer"],
                "rationale": "近两周晚间发布的内容表现更好",
                "evidence": "3 条晚 9 点内容完播率高 40%",
                "proposedAt": "2026-11-15T10:00:00.000Z",
            },
        })
        .as_object()
        .cloned()
        .expect("object");
        let (state, _) =
            upsert_item(&ws, OpsUpsert { kind: OpsItemKind::Direction, fields: propose })
                .expect("propose");
        assert!(state.directions[0].proposal.is_some());

        // 人确认：一个动作键，store 在锁内把 proposal 的值搬进正文字段并清掉修订。
        let accept = serde_json::json!({ "platform": "douyin", "acceptProposal": true })
            .as_object()
            .cloned()
            .expect("object");
        let (state, _) =
            upsert_item(&ws, OpsUpsert { kind: OpsItemKind::Direction, fields: accept })
                .expect("accept");

        assert!(state.directions[0].proposal.is_none(), "采纳后修订必须清掉");
        assert_eq!(state.directions[0].positioning, "夜间露营装备测评");
        assert!(matches!(state.directions[0].status, OpsDirectionStatus::Active));
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn direction_records_the_moment_it_was_finalized() {
        let ws = make_test_workspace("ops-direction-finalized-at");
        let (state, _) = upsert_item(
            &ws,
            OpsUpsert { kind: OpsItemKind::Direction, fields: direction("douyin", "露营装备") },
        )
        .expect("seed");
        assert!(state.directions[0].finalized_at.is_none(), "还没定稿就没有定稿时刻");

        // Agent 结构化并定稿。
        let finalize = serde_json::json!({
            "platform": "douyin",
            "positioning": "白天露营装备实测",
            "status": "active",
            "contentTypes": ["oral_explainer"],
        })
        .as_object()
        .cloned()
        .expect("object");
        let (state, _) =
            upsert_item(&ws, OpsUpsert { kind: OpsItemKind::Direction, fields: finalize })
                .expect("finalize");
        let finalized_at = state.directions[0].finalized_at.clone().expect("定稿时刻");
        assert!(!finalized_at.trim().is_empty(), "定稿时刻不能是空串");

        // 再写一次（人改字段 / Agent 提修订）：**不刷新**定稿时刻 ——
        // 「上次定稿」问的是定下来的那一刻，不是最后一次写。
        let touch = serde_json::json!({ "platform": "douyin", "goal": "涨粉" })
            .as_object()
            .cloned()
            .expect("object");
        let (state, _) =
            upsert_item(&ws, OpsUpsert { kind: OpsItemKind::Direction, fields: touch }).expect("touch");
        assert_eq!(
            state.directions[0].finalized_at.as_deref(),
            Some(finalized_at.as_str()),
            "再写一次不该刷新定稿时刻"
        );
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn direction_finalized_at_is_not_writable_by_the_caller() {
        let ws = make_test_workspace("ops-direction-finalized-at-owned");
        // 调用方（Agent）不能自己编一个「三天前定稿」：这张卡显示的就是它。
        let forge = serde_json::json!({
            "platform": "douyin",
            "status": "active",
            "contentTypes": ["oral_explainer"],
            "finalizedAt": "2020-01-01T00:00:00.000Z",
        })
        .as_object()
        .cloned()
        .expect("object");
        let (state, _) =
            upsert_item(&ws, OpsUpsert { kind: OpsItemKind::Direction, fields: forge }).expect("forge");

        assert_ne!(
            state.directions[0].finalized_at.as_deref(),
            Some("2020-01-01T00:00:00.000Z"),
            "定稿时刻必须由 store 记，不能由调用方写"
        );
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn direction_records_who_touched_it_by_the_door_it_came_in_through() {
        let ws = make_test_workspace("ops-direction-actor");
        // 管理 API（CLI / Agent 工具）那扇门：记 Agent。
        let (state, _) = upsert_item(
            &ws,
            OpsUpsert { kind: OpsItemKind::Direction, fields: direction("douyin", "露营装备") },
        )
        .expect("seed");
        assert_eq!(
            state.directions[0].last_touched_by,
            Some(OpsActor::Agent),
            "管理 API 那扇门必须记 Agent"
        );

        // 界面（Tauri 命令）那扇门：记 User。
        let (state, _) = upsert_item_by(
            &ws,
            OpsUpsert { kind: OpsItemKind::Direction, fields: direction("douyin", "城市露营") },
            OpsActor::User,
        )
        .expect("from the UI");
        assert_eq!(
            state.directions[0].last_touched_by,
            Some(OpsActor::User),
            "界面那扇门必须记 User"
        );

        // 落盘再读回来还是它 —— 不能只在内存里对。
        let reread = read_state(&ws).expect("reread");
        assert_eq!(reread.directions[0].last_touched_by, Some(OpsActor::User));
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn direction_last_touched_by_is_not_writable_by_the_caller() {
        let ws = make_test_workspace("ops-direction-actor-owned");
        // 调用方（Agent）不能自己宣称「这是人定的」：卡片显示的就是它。
        let forge = serde_json::json!({
            "platform": "douyin",
            "lastTouchedBy": "user",
        })
        .as_object()
        .cloned()
        .expect("object");
        let (state, _) =
            upsert_item(&ws, OpsUpsert { kind: OpsItemKind::Direction, fields: forge }).expect("forge");

        assert_eq!(
            state.directions[0].last_touched_by,
            Some(OpsActor::Agent),
            "「谁在改」必须由 store 按门记，不能由调用方写"
        );
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn direction_dispatch_records_the_moment_it_was_handed_to_the_agent() {
        let ws = make_test_workspace("ops-direction-dispatch");
        let (state, _) = upsert_item(
            &ws,
            OpsUpsert { kind: OpsItemKind::Direction, fields: direction("douyin", "露营装备") },
        )
        .expect("seed");
        assert!(
            state.directions[0].dispatched_at.is_none(),
            "还没派过工时不能有派工时刻"
        );

        // 人点「交给 Agent 整理」：这是一个动作，不是字段。
        let dispatch = serde_json::json!({ "platform": "douyin", "dispatch": true })
            .as_object()
            .cloned()
            .expect("object");
        let (state, _) = upsert_item_by(
            &ws,
            OpsUpsert { kind: OpsItemKind::Direction, fields: dispatch },
            OpsActor::User,
        )
        .expect("dispatch");
        assert!(
            state.directions[0].dispatched_at.is_some(),
            "派工那一刻必须记下来：否则界面分不清「还没派」和「Agent 正在整」"
        );

        // 落盘再读回来还是它 —— 不能只在内存里对。
        let reread = read_state(&ws).expect("reread");
        assert!(reread.directions[0].dispatched_at.is_some());
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn direction_dispatched_at_is_not_writable_by_the_caller() {
        let ws = make_test_workspace("ops-direction-dispatch-owned");
        let forge = serde_json::json!({
            "platform": "douyin",
            "brief": "露营装备",
            "dispatchedAt": "2020-01-01T00:00:00.000Z",
        })
        .as_object()
        .cloned()
        .expect("object");
        let (state, _) = upsert_item_by(
            &ws,
            OpsUpsert { kind: OpsItemKind::Direction, fields: forge },
            OpsActor::User,
        )
        .expect("forge");

        assert!(
            state.directions[0].dispatched_at.is_none(),
            "派工时刻必须由 store 按动作记，不能由调用方写"
        );
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn direction_dispatch_without_a_brief_is_refused() {
        let ws = make_test_workspace("ops-direction-dispatch-empty");
        let dispatch = serde_json::json!({ "platform": "douyin", "dispatch": true })
            .as_object()
            .cloned()
            .expect("object");
        let err = upsert_item_by(
            &ws,
            OpsUpsert { kind: OpsItemKind::Direction, fields: dispatch },
            OpsActor::User,
        )
        .expect_err("没有原话就不该派得出去");

        assert!(
            err.contains("brief"),
            "报错要说出缺的是原话：{err}"
        );
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn direction_cannot_be_dispatched_by_the_agent() {
        let ws = make_test_workspace("ops-direction-dispatch-agent");
        let (_, _) = upsert_item(
            &ws,
            OpsUpsert { kind: OpsItemKind::Direction, fields: direction("douyin", "露营装备") },
        )
        .expect("seed");

        // Agent 自称「派过了」→ 这一行会从「等你派」变成「等 Agent」，人于是以为
        // 不用管，方向就永远停在那儿。派工是人的动作。
        let dispatch = serde_json::json!({ "platform": "douyin", "dispatch": true })
            .as_object()
            .cloned()
            .expect("object");
        let err = upsert_item(
            &ws,
            OpsUpsert { kind: OpsItemKind::Direction, fields: dispatch },
        )
        .expect_err("Agent 不能自己派工");
        assert!(err.contains("only the user"), "报错要说清是人的动作：{err}");

        let state = read_state(&ws).expect("reread");
        assert!(
            state.directions[0].dispatched_at.is_none(),
            "被拒的派工不能留下痕迹"
        );
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn direction_accepting_a_revision_finalizes_again() {
        let ws = make_test_workspace("ops-direction-finalized-accept");
        let finalize = serde_json::json!({
            "platform": "douyin",
            "positioning": "白天露营装备实测",
            "status": "active",
            "contentTypes": ["oral_explainer"],
        })
        .as_object()
        .cloned()
        .expect("object");
        let (state, _) =
            upsert_item(&ws, OpsUpsert { kind: OpsItemKind::Direction, fields: finalize })
                .expect("finalize");
        let first = state.directions[0].finalized_at.clone().expect("定稿时刻");

        // 时刻只到毫秒，两次写挨得太近会撞成同一个串。
        std::thread::sleep(std::time::Duration::from_millis(5));

        // Agent 提修订 → 人采纳：采纳就是把新值定下来，定稿时刻刷新。
        let propose = serde_json::json!({
            "platform": "douyin",
            "proposal": { "positioning": "夜间露营装备测评" },
        })
        .as_object()
        .cloned()
        .expect("object");
        upsert_item(&ws, OpsUpsert { kind: OpsItemKind::Direction, fields: propose }).expect("propose");
        let accept = serde_json::json!({ "platform": "douyin", "acceptProposal": true })
            .as_object()
            .cloned()
            .expect("object");
        let (state, _) =
            upsert_item(&ws, OpsUpsert { kind: OpsItemKind::Direction, fields: accept }).expect("accept");

        assert_ne!(
            state.directions[0].finalized_at.as_deref(),
            Some(first.as_str()),
            "采纳修订是一次新的定稿，时刻要刷新"
        );
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn rejecting_a_proposal_keeps_the_direction_itself() {
        let ws = make_test_workspace("ops-direction-reject");
        upsert_item(
            &ws,
            OpsUpsert { kind: OpsItemKind::Direction, fields: direction("douyin", "露营装备") },
        )
        .expect("seed");
        let propose = serde_json::json!({
            "platform": "douyin",
            "proposal": { "positioning": "不该采纳的定位", "rationale": "猜的" },
        })
        .as_object()
        .cloned()
        .expect("object");
        upsert_item(&ws, OpsUpsert { kind: OpsItemKind::Direction, fields: propose })
            .expect("propose");

        let reject = serde_json::json!({ "platform": "douyin", "rejectProposal": true })
            .as_object()
            .cloned()
            .expect("object");
        let (state, _) =
            upsert_item(&ws, OpsUpsert { kind: OpsItemKind::Direction, fields: reject })
                .expect("reject");

        assert!(state.directions[0].proposal.is_none());
        // 驳回的是修订，不是方向：原话和已有定位都还在。
        assert_eq!(state.directions[0].brief, "露营装备");
        assert_eq!(state.directions[0].positioning, "");
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn accepting_a_proposal_when_none_exists_reports_error() {
        let ws = make_test_workspace("ops-direction-accept-none");
        upsert_item(
            &ws,
            OpsUpsert { kind: OpsItemKind::Direction, fields: direction("douyin", "露营装备") },
        )
        .expect("seed");
        let accept = serde_json::json!({ "platform": "douyin", "acceptProposal": true })
            .as_object()
            .cloned()
            .expect("object");
        let err = upsert_item(&ws, OpsUpsert { kind: OpsItemKind::Direction, fields: accept })
            .expect_err("should fail");
        assert!(err.contains("no pending revision"), "错误要说清原因: {}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn direction_state_always_carries_the_proposal_key() {
        // 前端类型是 `proposal: OpsDirectionProposal | null`。键缺失在前端就是
        // `undefined`，而 `undefined !== null` 为真 —— 「有修订」会对每一条方向
        // 都成立，界面给每行都挂上采纳 / 驳回，点下去只能报「没有待确认的修订」。
        let ws = make_test_workspace("ops-direction-proposal-key");
        upsert_item(
            &ws,
            OpsUpsert { kind: OpsItemKind::Direction, fields: direction("douyin", "露营装备") },
        )
        .expect("seed");

        let raw = fs::read_to_string(ws.join("ops/state.json")).expect("read raw");
        assert!(raw.contains("\"proposal\": null"), "方向记录必须带 proposal 键: {}", raw);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn accepting_a_partial_proposal_keeps_the_fields_it_never_mentioned() {
        // 修订常常只动一两个字段。拿空值覆盖 = 把方向里没参与讨论的内容抹掉，
        // 而人点「采纳」时看到的只是被改的那几项。
        let ws = make_test_workspace("ops-direction-partial-accept");
        let seed = serde_json::json!({
            "platform": "douyin",
            "brief": "露营装备",
            "positioning": "白天露营装备测评",
            "audience": "入门露营者",
            "goal": "涨粉",
            "cadence": "每周三条",
            "contentTypes": ["oral_explainer"],
        })
        .as_object()
        .cloned()
        .expect("object");
        upsert_item(&ws, OpsUpsert { kind: OpsItemKind::Direction, fields: seed }).expect("seed");

        let propose = serde_json::json!({
            "platform": "douyin",
            "proposal": { "positioning": "夜间露营装备测评", "rationale": "晚间数据更好" },
        })
        .as_object()
        .cloned()
        .expect("object");
        upsert_item(&ws, OpsUpsert { kind: OpsItemKind::Direction, fields: propose }).expect("propose");

        let accept = serde_json::json!({ "platform": "douyin", "acceptProposal": true })
            .as_object()
            .cloned()
            .expect("object");
        let (state, _) =
            upsert_item(&ws, OpsUpsert { kind: OpsItemKind::Direction, fields: accept })
                .expect("accept");

        assert_eq!(state.directions[0].positioning, "夜间露营装备测评");
        // 没提到的字段保持原样。
        assert_eq!(state.directions[0].audience, "入门露营者");
        assert_eq!(state.directions[0].goal, "涨粉");
        assert_eq!(state.directions[0].cadence, "每周三条");
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn a_second_proposal_replaces_the_first_instead_of_merging_into_it() {
        // 深合并会把上一版的 rationale 揉进新修订：人看到的就不是 Agent 刚提的
        // 那一版，改的到底是哪一版就说不清了。
        let ws = make_test_workspace("ops-direction-proposal-replace");
        upsert_item(
            &ws,
            OpsUpsert { kind: OpsItemKind::Direction, fields: direction("douyin", "露营装备") },
        )
        .expect("seed");

        let first = serde_json::json!({
            "platform": "douyin",
            "proposal": { "positioning": "第一版", "rationale": "第一版的理由" },
        })
        .as_object()
        .cloned()
        .expect("object");
        upsert_item(&ws, OpsUpsert { kind: OpsItemKind::Direction, fields: first }).expect("first");

        let second = serde_json::json!({
            "platform": "douyin",
            "proposal": { "positioning": "第二版" },
        })
        .as_object()
        .cloned()
        .expect("object");
        let (state, _) =
            upsert_item(&ws, OpsUpsert { kind: OpsItemKind::Direction, fields: second })
                .expect("second");

        let proposal = state.directions[0].proposal.as_ref().expect("proposal");
        assert_eq!(proposal.positioning.as_deref(), Some("第二版"));
        assert_eq!(proposal.rationale, "", "上一版的理由不能被揉进新修订");
        assert!(!proposal.proposed_at.trim().is_empty(), "提议时刻由 store 兜底");
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn duplicate_direction_for_one_platform_is_rejected() {
        // 手写一份 state.json：同一平台两条方向。
        let ws = make_test_workspace("ops-direction-dup");
        let ops_dir = ws.join("ops");
        fs::create_dir_all(&ops_dir).expect("mkdir");
        let raw = serde_json::json!({
            "version": OPS_STATE_VERSION,
            "directions": [
                { "id": "dir-a", "platform": "douyin", "brief": "a" },
                { "id": "dir-b", "platform": "douyin", "brief": "b" },
            ],
        })
        .to_string();
        fs::write(ops_dir.join("state.json"), raw).expect("write");

        let err = read_state(&ws).expect_err("must reject");
        assert!(err.contains("Duplicate direction"), "错误要说清是重复: {}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn account_upsert_keys_on_platform_when_no_id_is_given() {
        let ws = make_test_workspace("ops-account-key");
        let (_, first) = upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Account,
                fields: serde_json::json!({ "platform": "douyin", "displayName": "露营小王" })
                    .as_object()
                    .cloned()
                    .expect("object"),
            },
        )
        .expect("first");
        // 第二次不带 id，只带平台 + 新名字：必须落在同一条上。
        let (state, second) = upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Account,
                fields: serde_json::json!({ "platform": "douyin", "displayName": "露营小李" })
                    .as_object()
                    .cloned()
                    .expect("object"),
            },
        )
        .expect("second");

        assert_eq!(first, second, "同平台必须复用同一条账号");
        assert_eq!(state.accounts.len(), 1);
        assert_eq!(state.accounts[0].display_name, "露营小李");
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn account_name_upsert_does_not_clobber_the_login_state() {
        // 只改名字不该把登录态冲掉——登录态是界面确认的结果，Agent 改个名
        // 就把它重置成 unknown，等于逼人重新登录一次。
        let ws = make_test_workspace("ops-account-merge");
        upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Account,
                fields: serde_json::json!({
                    "platform": "douyin",
                    "displayName": "露营小王",
                    "loginState": "success",
                    "lastCheckedAt": "2026-11-15T10:00:00.000Z",
                })
                .as_object()
                .cloned()
                .expect("object"),
            },
        )
        .expect("seed");

        let (state, _) = upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Account,
                fields: serde_json::json!({ "platform": "douyin", "displayName": "露营小李" })
                    .as_object()
                    .cloned()
                    .expect("object"),
            },
        )
        .expect("rename");

        assert_eq!(state.accounts.len(), 1);
        assert_eq!(state.accounts[0].display_name, "露营小李");
        assert_eq!(state.accounts[0].login_state, OpsLoginState::Success);
        assert_eq!(
            state.accounts[0].last_checked_at.as_deref(),
            Some("2026-11-15T10:00:00.000Z")
        );
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn account_without_a_platform_is_rejected() {
        let ws = make_test_workspace("ops-account-no-platform");
        let err = upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Account,
                fields: serde_json::json!({ "displayName": "无名号" })
                    .as_object()
                    .cloned()
                    .expect("object"),
            },
        )
        .expect_err("must reject");
        assert!(err.contains("platform"), "错误要说清缺平台: {}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn account_defaults_roundtrip_and_clear() {
        let ws = make_test_workspace("ops-account-defaults");
        upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Account,
                fields: serde_json::json!({
                    "platform": "douyin",
                    "displayName": "露营小王",
                    "loginState": "success",
                    "defaultForm": "video_aigc",
                    "defaultAspect": "9:16",
                    "defaultDurationSec": 45,
                })
                .as_object()
                .cloned()
                .expect("object"),
            },
        )
        .expect("seed");

        let (state, _) = upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Account,
                fields: serde_json::json!({
                    "platform": "douyin",
                    "defaultForm": null,
                    "defaultAspect": null,
                    "defaultDurationSec": null,
                })
                .as_object()
                .cloned()
                .expect("object"),
            },
        )
        .expect("clear");

        let account = &state.accounts[0];
        assert!(account.default_form.is_none());
        assert!(account.default_aspect.is_none());
        assert!(account.default_duration_sec.is_none());
        // 没动过的字段照旧：补丁语义不是整条重建。
        assert_eq!(account.display_name, "露营小王");
        assert_eq!(account.login_state, OpsLoginState::Success);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn account_defaults_reject_out_of_range_and_image_only() {
        let ws = make_test_workspace("ops-account-defaults-bad");
        for (fields, needle) in [
            (
                serde_json::json!({ "platform": "douyin", "defaultForm": "image_only" }),
                "image_only",
            ),
            (
                serde_json::json!({ "platform": "douyin", "defaultDurationSec": 0 }),
                "defaultDurationSec",
            ),
            (
                serde_json::json!({ "platform": "douyin", "defaultMaxImages": 999 }),
                "defaultMaxImages",
            ),
            (
                serde_json::json!({ "platform": "douyin", "defaultWordCount": 999_999 }),
                "defaultWordCount",
            ),
        ] {
            let err = upsert_item(
                &ws,
                OpsUpsert {
                    kind: OpsItemKind::Account,
                    fields: fields.as_object().cloned().expect("object"),
                },
            )
            .expect_err("must reject");
            assert!(
                err.contains(needle),
                "错误要点名违规字段 {needle}: {}",
                err
            );
        }
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn duplicate_account_for_one_platform_is_rejected() {
        // 手写一份 state.json：同一平台两个账号。
        let ws = make_test_workspace("ops-account-dup");
        let ops_dir = ws.join("ops");
        fs::create_dir_all(&ops_dir).expect("mkdir");
        let raw = serde_json::json!({
            "version": OPS_STATE_VERSION,
            "accounts": [
                { "id": "acc-a", "platform": "douyin" },
                { "id": "acc-b", "platform": "douyin" },
            ],
        })
        .to_string();
        fs::write(ops_dir.join("state.json"), raw).expect("write");

        let err = read_state(&ws).expect_err("must reject");
        assert!(err.contains("Duplicate account"), "错误要说清是重复: {}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn missing_state_file_reads_as_empty_skeleton() {
        let ws = make_test_workspace("ops-empty");
        let state = read_state(&ws).expect("read");
        assert_eq!(state.version, OPS_STATE_VERSION);
        assert!(state.topics.is_empty());
        assert!(state.style.is_none());
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn upsert_writes_then_reads_back() {
        let ws = make_test_workspace("ops-upsert");
        let (state, _) = upsert_item(&ws, topic_upsert(&ws, &topic("t1"))).expect("upsert");
        assert_eq!(state.topics.len(), 1);

        let reread = read_state(&ws).expect("read");
        assert_eq!(reread.topics.len(), 1);
        assert_eq!(reread.topics[0].id, "t1");
        assert_eq!(reread.topics[0].title, "选题 t1");
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn upsert_with_same_id_updates_instead_of_duplicating() {
        let ws = make_test_workspace("ops-replace");
        upsert_item(&ws, topic_upsert(&ws, &topic("t1"))).expect("first");
        let mut updated = topic("t1");
        updated.title = "改过的标题".to_string();
        let (state, _) = upsert_item(&ws, topic_upsert(&ws, &updated)).expect("second");

        assert_eq!(state.topics.len(), 1);
        assert_eq!(state.topics[0].title, "改过的标题");
        let _ = fs::remove_dir_all(&ws);
    }

    /// 形态 + 画幅：这两格是人点的开工凭据，写进去就得原样读回来。
    #[test]
    fn topic_form_and_aspect_survive_a_roundtrip() {
        let ws = make_test_workspace("ops-form");
        let mut item = topic("t1");
        item.form = Some(OpsContentForm::VideoAigc);
        item.form_aspect = Some(OpsAspect::Vertical);
        upsert_item_by(&ws, topic_upsert(&ws, &item), OpsActor::User).expect("upsert");

        let reread = read_state(&ws).expect("read");
        assert_eq!(reread.topics[0].form, Some(OpsContentForm::VideoAigc));
        assert_eq!(reread.topics[0].form_aspect, Some(OpsAspect::Vertical));
        let _ = fs::remove_dir_all(&ws);
    }

    /// 形态是**枚举**，不是自由字符串：写进一个不存在的值必须被挡下，
    /// 而不是塞进台账等界面去显示一个看不懂的标签。
    #[test]
    fn topic_form_rejects_an_unknown_value() {
        let ws = make_test_workspace("ops-form-bad");
        let err = upsert_item_by(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Topic,
                fields: serde_json::json!({
                    "id": "t1",
                    "title": "选题",
                    "platform": "douyin",
                    "form": "video",
                })
                .as_object()
                .cloned()
                .expect("object"),
            },
            OpsActor::User,
        )
        .expect_err("不存在的形态必须被挡下");
        assert!(
            err.contains("expected one of"),
            "错误要说清有哪些合法值: {}",
            err
        );
        let _ = fs::remove_dir_all(&ws);
    }

    /// 形态是**付费生成的授权凭据**，缺省只有人那扇门能写。
    ///
    /// Agent 自己写 `form` 就等于自己给自己开了一条花钱的通道 —— 「不花钱」
    /// 那条红线会退化成提示词里的一句话。这里按门拦，跟派工同一形状。
    ///
    /// **测试显式传 `agent_form_grant: false`**，不走 `agent_may_set_form()`：
    /// 那条路读的是这台机器真实的 `~/.hamuna/config.json`，开发机上开着开关就会
    /// 让断言随机变绿/变红。
    #[test]
    fn topic_form_cannot_be_set_by_the_agent() {
        let ws = make_test_workspace("ops-form-agent-door");
        let err = upsert_item_with_grant(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Topic,
                fields: serde_json::json!({
                    "id": "t1",
                    "title": "选题",
                    "platform": "douyin",
                    "form": "video_aigc",
                })
                .as_object()
                .cloned()
                .expect("object"),
            },
            OpsActor::Agent,
            false,
        )
        .expect_err("Agent 不能自己定形态");

        assert!(err.contains("only the user"), "报错要说清是人的动作：{err}");
        let state = read_state(&ws).expect("reread");
        assert!(
            state.topics.is_empty(),
            "被拒的形态不能留下痕迹：{:?}",
            state.topics
        );
        let _ = fs::remove_dir_all(&ws);
    }

    /// 设置页开了「允许 Agent 自动定形态」之后，Agent 那扇门就真的能写形态了 ——
    /// 否则那个开关只是文案。
    #[test]
    fn topic_form_can_be_set_by_the_agent_when_granted() {
        let ws = make_test_workspace("ops-form-agent-granted");
        let mut item = topic("t1");
        item.form = Some(OpsContentForm::VideoAigc);
        item.form_aspect = Some(OpsAspect::Vertical);
        let (_state, id) =
            upsert_item_with_grant(&ws, topic_upsert(&ws, &item), OpsActor::Agent, true)
                .expect("授权后 Agent 能定形态");
        assert_eq!(id, "t1");

        let state = read_state(&ws).expect("reread");
        let topic = state.topics.first().expect("写进去了");
        assert_eq!(topic.form, Some(OpsContentForm::VideoAigc));
        assert_eq!(topic.form_aspect, Some(OpsAspect::Vertical));
        let _ = fs::remove_dir_all(&ws);
    }

    /// Agent 把整条选题读出来、改一个字段再写回去 —— 那种写回里会带着人已经
    /// 定好的 `form`。**值没变就不算一次授权动作**，不该被拦。
    #[test]
    fn topic_form_survives_a_whole_record_write_back_by_the_agent() {
        let ws = make_test_workspace("ops-form-writeback");
        let mut item = topic("t1");
        item.form = Some(OpsContentForm::VideoAigc);
        upsert_item_by(&ws, topic_upsert(&ws, &item), OpsActor::User).expect("人定形态");

        let mut again = item.clone();
        again.status = OpsTopicStatus::Produced;
        let (state, _) = upsert_item(&ws, topic_upsert(&ws, &again)).expect("写回");
        assert_eq!(state.topics[0].form, Some(OpsContentForm::VideoAigc));
        assert_eq!(state.topics[0].status, OpsTopicStatus::Produced);
        let _ = fs::remove_dir_all(&ws);
    }

    /// 设置里装着授权位，Agent 能写它就能给自己开一条无人值守发布的通道。
    #[test]
    fn settings_cannot_be_written_by_the_agent() {
        let ws = make_test_workspace("ops-settings-agent-door");
        let err = upsert_item_by(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Settings,
                fields: serde_json::json!({ "autoRun": true })
                    .as_object()
                    .cloned()
                    .expect("object"),
            },
            OpsActor::Agent,
        )
        .expect_err("Agent 不能自己开自动运营");
        assert!(err.contains("only the user"), "报错要说清是人的动作：{err}");

        let state = read_state(&ws).expect("reread");
        assert!(state.settings.is_none(), "被拒的写入不能留下痕迹");
        let _ = fs::remove_dir_all(&ws);
    }

    /// 设置是单例：反复写落在同一份上，补丁没带的字段保持原样。
    #[test]
    fn settings_is_a_singleton_patched_field_by_field() {
        let ws = make_test_workspace("ops-settings-singleton");
        upsert_item_by(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Settings,
                fields: serde_json::json!({ "autoRun": true })
                    .as_object()
                    .cloned()
                    .expect("object"),
            },
            OpsActor::User,
        )
        .expect("人开自动运营");

        let (state, id) = upsert_item_by(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Settings,
                fields: serde_json::json!({ "autoFetchComments": true })
                    .as_object()
                    .cloned()
                    .expect("object"),
            },
            OpsActor::User,
        )
        .expect("再改一个字段");

        assert_eq!(id, "settings");
        let settings = state.settings.expect("设置写进去了");
        assert!(settings.auto_run, "没传的字段保持原样");
        assert!(settings.auto_fetch_comments);
        assert!(settings.auto_review, "自动复盘默认开");
        assert_eq!(settings.comment_scan.benchmark_works, 5, "默认刻度：爆款 top5");
        let _ = fs::remove_dir_all(&ws);
    }

    /// 爆款门槛：默认三项都在；补丁只改传了的那一项，另外两项保持原值。
    #[test]
    fn viral_threshold_is_patched_field_by_field() {
        let ws = make_test_workspace("ops-viral-threshold");
        upsert_item_by(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Settings,
                fields: serde_json::json!({ "autoReview": false })
                    .as_object()
                    .cloned()
                    .expect("object"),
            },
            OpsActor::User,
        )
        .expect("建设置（没传门槛 → 缺省）");

        let (state, _) = upsert_item_by(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Settings,
                fields: serde_json::json!({ "viralThreshold": { "minLikes": 5000 } })
                    .as_object()
                    .cloned()
                    .expect("object"),
            },
            OpsActor::User,
        )
        .expect("只改点赞门槛");

        let settings = state.settings.expect("设置写进去了");
        assert_eq!(settings.viral_threshold.min_likes, Some(5000), "改的那一项生效");
        assert_eq!(
            settings.viral_threshold.min_saves,
            default_min_saves(),
            "没传的项保持原值，不是被抹成 null"
        );

        // 显式 null = 这一维不看，和「没传」是两件事：面板上清空一个输入框
        // 说的是「我不看收藏」，不是「收藏门槛维持原值」。
        let (state, _) = upsert_item_by(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Settings,
                fields: serde_json::json!({ "viralThreshold": { "minSaves": null } })
                    .as_object()
                    .cloned()
                    .expect("object"),
            },
            OpsActor::User,
        )
        .expect("把收藏这一维关掉");

        let settings = state.settings.expect("设置写进去了");
        assert_eq!(settings.viral_threshold.min_saves, None, "显式 null = 不看这一维");
        assert_eq!(
            settings.viral_threshold.min_likes,
            Some(5000),
            "另外两维不受影响"
        );
        let _ = fs::remove_dir_all(&ws);
    }

    /// 爆款作品按 `(platform, workUrl)` 合并：同一条作品反复扫只留一条，
    /// 且数字刷新时不会被拆成两条。缺 benchmarkId / workUrl 一律拒。
    #[test]
    fn hit_upsert_merges_by_natural_key_and_requires_identity() {
        let ws = make_test_workspace("ops-hit-natural-key");
        let first = upsert_item_by(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Hit,
                fields: serde_json::json!({
                    "platform": "douyin",
                    "benchmarkId": "benchmark-1a2b3c4d",
                    "workUrl": "https://www.douyin.com/video/111",
                    "likes": 1200,
                    "saves": 80,
                })
                .as_object()
                .cloned()
                .expect("object"),
            },
            OpsActor::Agent,
        )
        .expect("第一条爆款");

        let (state, second) = upsert_item_by(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Hit,
                fields: serde_json::json!({
                    "platform": "douyin",
                    "benchmarkId": "benchmark-1a2b3c4d",
                    "workUrl": "https://www.douyin.com/video/111",
                    "likes": 5600,
                })
                .as_object()
                .cloned()
                .expect("object"),
            },
            OpsActor::Agent,
        )
        .expect("同一条作品第二次扫到");

        assert_eq!(first.1, second, "天然键命中同一条，不新建");
        assert_eq!(state.hits.len(), 1, "只有一条记录");
        assert_eq!(state.hits[0].likes, Some(5600), "数字刷新");
        assert_eq!(state.hits[0].saves, Some(80), "没传的字段保持原样");

        // 同一条作品换个链接形态（分享面板带追踪参数 / 尾斜杠）也是同一条 ——
        // 只比原串的话它会进两次台账，而两条数不一样的同一件作品会让
        // 「门槛判定读到哪条」取决于写入顺序。
        let (state, third) = upsert_item_by(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Hit,
                fields: serde_json::json!({
                    "platform": "douyin",
                    "benchmarkId": "benchmark-1a2b3c4d",
                    "workUrl": "https://www.douyin.com/video/111/?from_tab_name=main",
                    "comments": 42,
                })
                .as_object()
                .cloned()
                .expect("object"),
            },
            OpsActor::Agent,
        )
        .expect("换个链接形态再扫一次");
        assert_eq!(third, first.1, "规范形态相同 → 还是那一条");
        assert_eq!(state.hits.len(), 1, "链接形态不同不该多一条");
        assert_eq!(state.hits[0].comments, Some(42), "数字照样刷新");

        let err = upsert_item_by(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Hit,
                fields: serde_json::json!({
                    "platform": "douyin",
                    "workUrl": "https://www.douyin.com/video/222",
                })
                .as_object()
                .cloned()
                .expect("object"),
            },
            OpsActor::Agent,
        )
        .expect_err("缺 benchmarkId 必须被拒");
        assert!(err.contains("benchmarkId"), "报错点名缺的是哪个字段：{}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    /// 爆款风格标签：合法值落库、非法值被拒、不传保持空（老台账无字段照常读）。
    #[test]
    fn hit_style_is_validated_against_known_styles() {
        let ws = make_test_workspace("ops-hit-style");
        let (state, _) = upsert_item_by(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Hit,
                fields: serde_json::json!({
                    "platform": "douyin",
                    "benchmarkId": "benchmark-1a2b3c4d",
                    "workUrl": "https://www.douyin.com/video/333",
                    "style": "brainhole",
                })
                .as_object()
                .cloned()
                .expect("object"),
            },
            OpsActor::Agent,
        )
        .expect("合法风格");
        assert_eq!(state.hits[0].style, "brainhole");

        let err = upsert_item_by(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Hit,
                fields: serde_json::json!({
                    "platform": "douyin",
                    "benchmarkId": "benchmark-1a2b3c4d",
                    "workUrl": "https://www.douyin.com/video/334",
                    "style": "口播",
                })
                .as_object()
                .cloned()
                .expect("object"),
            },
            OpsActor::Agent,
        )
        .expect_err("非法风格必须被拒");
        assert!(err.contains("style"), "报错点名 style：{}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn hit_breakdown_fields_roundtrip_and_patch_keeps_untouched_fields() {
        let ws = std::env::temp_dir().join(format!("hamuna-hit-breakdown-{}", std::process::id()));
        let hit_patch = |extra: serde_json::Value| {
            let mut map = serde_json::json!({
                "platform": "douyin",
                "benchmarkId": "benchmark-1a2b3c4d",
                "workUrl": "https://www.douyin.com/video/901",
            })
            .as_object()
            .cloned()
            .expect("object");
            for (k, v) in extra.as_object().expect("extra object") {
                map.insert(k.clone(), v.clone());
            }
            map
        };

        let state = upsert_item_by(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Hit,
                fields: hit_patch(serde_json::json!({
                    "contentType": "video",
                    "coverUrl": "https://p3-sign.douyinpic.com/cover.jpeg",
                    "shots": [{
                        "no": 1, "start": "00:00:00.0", "end": "00:00:02.5", "duration": 2.5,
                        "shotSize": "近景", "cameraMove": "固定", "visual": "手持折叠桌", "voice": "只带两件"
                    }],
                    "voiceover": "只带两件。其它都放下。",
                })),
            },
            OpsActor::Agent,
        )
        .expect("video hit")
        .0;
        assert_eq!(state.hits[0].content_type, "video");
        assert_eq!(state.hits[0].cover_url, "https://p3-sign.douyinpic.com/cover.jpeg");
        assert_eq!(state.hits[0].shots.len(), 1);
        assert_eq!(state.hits[0].shots[0].shot_size, "近景");
        assert_eq!(state.hits[0].shots[0].duration, Some(2.5));
        assert_eq!(state.hits[0].voiceover, "只带两件。其它都放下。");

        // 只回写一张内页图：未传的 shots / voiceover / coverUrl 必须原样保留。
        let state = upsert_item_by(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Hit,
                fields: hit_patch(serde_json::json!({ "images": ["https://img.example/p2.jpg"] })),
            },
            OpsActor::Agent,
        )
        .expect("patch")
        .0;
        assert_eq!(state.hits.len(), 1);
        assert_eq!(state.hits[0].images, vec!["https://img.example/p2.jpg".to_string()]);
        assert_eq!(state.hits[0].shots.len(), 1);
        assert_eq!(state.hits[0].voiceover, "只带两件。其它都放下。");

        let err = upsert_item_by(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Hit,
                fields: hit_patch(serde_json::json!({ "contentType": "note" })),
            },
            OpsActor::Agent,
        )
        .expect_err("非法 contentType 必须被拒");
        assert!(err.contains("contentType"), "报错点名 contentType：{}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    /// 存量 Kokoro 音色 id 读到即迁移成 Edge 默认音色；空串（自动）与 Edge id 原样保留。
    #[test]
    fn legacy_kokoro_tts_voice_migrates_to_edge_default() {
        assert_eq!(migrate_legacy_tts_voice("zf_xiaobei"), "zh-CN-XiaoxiaoNeural");
        assert_eq!(migrate_legacy_tts_voice(""), "");
        assert_eq!(migrate_legacy_tts_voice("zh-CN-YunxiNeural"), "zh-CN-YunxiNeural");
        assert_eq!(default_tts_voice(), "zh-CN-XiaoxiaoNeural");
    }

    /// `autoRun` 蕴含形态授权，反过来不成立。
    #[test]
    fn auto_run_implies_the_form_grant_in_settings() {
        let bare = OpsSettings {
            id: "settings".into(),
            agent_may_set_form: true,
            auto_run: false,
            auto_review: true,
            auto_fetch_comments: false,
            comment_scan: OpsCommentScan::default(),
            viral_threshold: OpsViralThreshold::default(),
            ops_model: None,
            clue_hints: String::new(),
            tts_voice: default_tts_voice(),
            updated_at: String::new(),
        };
        assert!(bare.agent_may_set_form());

        let wide = OpsSettings {
            agent_may_set_form: false,
            auto_run: true,
            ..bare
        };
        assert!(wide.agent_may_set_form());

        let none = OpsSettings {
            agent_may_set_form: false,
            auto_run: false,
            ..OpsSettings {
                id: "settings".into(),
                agent_may_set_form: false,
                auto_run: false,
                auto_review: true,
                auto_fetch_comments: false,
                comment_scan: OpsCommentScan::default(),
                viral_threshold: OpsViralThreshold::default(),
                ops_model: None,
                clue_hints: String::new(),
                tts_voice: default_tts_voice(),
                updated_at: String::new(),
            }
        };
        assert!(!none.agent_may_set_form());
    }

    /// 获客线索只留 3 天内的：自己作品下的、人已经判过的、留档的都不动。
    #[test]
    fn stale_benchmark_clues_are_pruned_but_judged_ones_are_kept() {
        let ws = make_test_workspace("ops-clue-ttl");
        let old = (chrono::Utc::now() - chrono::Duration::days(5))
            .to_rfc3339_opts(chrono::SecondsFormat::Millis, true);
        let fresh = now_iso();

        let mut state = OpsState::empty();
        state.clues = vec![
            clue("c-old-benchmark", OpsClueOrigin::Benchmark, OpsClueStatus::New, &old),
            clue("c-fresh-benchmark", OpsClueOrigin::Benchmark, OpsClueStatus::New, &fresh),
            clue("c-qualified", OpsClueOrigin::Benchmark, OpsClueStatus::Qualified, &old),
            clue("c-own", OpsClueOrigin::Own, OpsClueStatus::New, &old),
        ];
        assert!(prune_stale_benchmark_clues(&mut state), "应报告发生了清理");

        let ids: Vec<&str> = state.clues.iter().map(|c| c.id.as_str()).collect();
        assert_eq!(
            ids,
            vec!["c-fresh-benchmark", "c-qualified", "c-own"],
            "只删过期的 benchmark + new"
        );
        let _ = fs::remove_dir_all(&ws);
    }

    /// 获客线索必须说清是哪个对标号的作品下的。
    #[test]
    fn benchmark_clue_requires_a_benchmark_id() {
        let ws = make_test_workspace("ops-clue-benchmark-id");
        let err = upsert_item_by(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Clue,
                fields: serde_json::json!({
                    "platform": "douyin",
                    "commentId": "c-1",
                    "origin": "benchmark",
                })
                .as_object()
                .cloned()
                .expect("object"),
            },
            OpsActor::Agent,
        )
        .expect_err("缺 benchmarkId 必须被拒");
        assert!(err.contains("benchmarkId"), "报错要点名字段：{err}");
        let _ = fs::remove_dir_all(&ws);
    }

    /// 老台账里没有 `origin`，读出来必须仍是「自己作品下的评论」。
    #[test]
    fn clues_without_origin_load_as_own_works() {
        let ws = make_test_workspace("ops-clue-legacy-origin");
        let raw = serde_json::json!({
            "version": OPS_STATE_VERSION,
            "clues": [{
                "id": "c-legacy",
                "platform": "douyin",
                "commentId": "c-1",
                "authorName": "",
                "content": "多少钱",
                "createdAt": "2026-01-01T00:00:00.000Z",
                "updatedAt": "2026-01-01T00:00:00.000Z",
            }],
        });
        let paths = resolve_ops_paths(&ws).expect("paths");
        fs::create_dir_all(&paths.dir).expect("dir");
        fs::write(&paths.state, serde_json::to_string_pretty(&raw).expect("json")).expect("write");

        let state = read_state(&ws).expect("老台账能读");
        assert_eq!(state.clues[0].origin, OpsClueOrigin::Own);
        // 且老线索不会被保鲜期清掉。
        let mut state = state;
        assert!(!prune_stale_benchmark_clues(&mut state), "老线索不该被清");
        assert_eq!(state.clues.len(), 1);
        let _ = fs::remove_dir_all(&ws);
    }

    fn clue(
        id: &str,
        origin: OpsClueOrigin,
        status: OpsClueStatus,
        created_at: &str,
    ) -> OpsClue {
        OpsClue {
            id: id.to_string(),
            platform: "douyin".into(),
            asset_id: None,
            comment_id: format!("{}-comment", id),
            parent_comment_id: None,
            author_uid: None,
            author_name: "观众".into(),
            content: "多少钱".into(),
            origin,
            benchmark_id: None,
            source_url: None,
            intent: OpsClueIntent::Price,
            status,
            note: String::new(),
            created_at: created_at.to_string(),
            updated_at: created_at.to_string(),
        }
    }

    #[test]
    fn state_file_is_human_readable_json() {
        let ws = make_test_workspace("ops-readable");
        upsert_item(&ws, topic_upsert(&ws, &topic("t1"))).expect("upsert");

        let raw = fs::read_to_string(ws.join("ops/state.json")).expect("read raw");
        assert!(raw.contains("\n"), "应该缩进排版而不是压成一行");
        assert!(raw.contains("\"id\": \"t1\""));
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn delete_removes_only_the_target_record() {
        let ws = make_test_workspace("ops-delete");
        upsert_item(&ws, topic_upsert(&ws, &topic("t1"))).expect("t1");
        upsert_item(&ws, topic_upsert(&ws, &topic("t2"))).expect("t2");
        upsert_item(&ws, upsert(OpsItemKind::Asset, &asset("a1"))).expect("a1");

        let state = delete_item(&ws, OpsItemKind::Topic, "t1").expect("delete");
        assert_eq!(state.topics.len(), 1);
        assert_eq!(state.topics[0].id, "t2");
        assert_eq!(state.assets.len(), 1);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn deleting_a_run_cascades_to_its_topics_assets_and_reviews() {
        let ws = make_test_workspace("ops-delete-run-cascade");
        let now = "2026-12-24T10:00:00";
        upsert_item_by(
            &ws,
            upsert(
                OpsItemKind::Run,
                &serde_json::json!({
                    "id": "r1", "goal": "找一条能做的角度", "sampledAt": now,
                    "conclusion": "定了", "createdAt": now, "updatedAt": now,
                }),
            ),
            OpsActor::User,
        )
        .expect("run");
        upsert_item_by(
            &ws,
            upsert(
                OpsItemKind::Run,
                &serde_json::json!({
                    "id": "r2", "goal": "另一轮", "sampledAt": now,
                    "conclusion": "定了", "createdAt": now, "updatedAt": now,
                }),
            ),
            OpsActor::User,
        )
        .expect("run2");
        upsert_item_by(
            &ws,
            upsert(
                OpsItemKind::Topic,
                &serde_json::json!({
                    "id": "t1", "title": "选题一", "angle": "角度一", "platform": "douyin",
                    "runId": "r1", "status": "produced",
                }),
            ),
            OpsActor::User,
        )
        .expect("topic1");
        upsert_item_by(
            &ws,
            upsert(
                OpsItemKind::Topic,
                &serde_json::json!({
                    "id": "t2", "title": "选题二", "angle": "角度二", "platform": "douyin",
                    "runId": "r2", "status": "idea",
                }),
            ),
            OpsActor::User,
        )
        .expect("topic2");
        upsert_item_by(
            &ws,
            upsert(
                OpsItemKind::Asset,
                &serde_json::json!({
                    "id": "a1", "topicId": "t1", "title": "素材一", "platform": "douyin",
                    "status": "draft",
                }),
            ),
            OpsActor::User,
        )
        .expect("asset1");
        upsert_item_by(
            &ws,
            upsert(
                OpsItemKind::Asset,
                &serde_json::json!({
                    "id": "a2", "topicId": "t2", "title": "素材二", "platform": "douyin",
                    "status": "draft",
                }),
            ),
            OpsActor::User,
        )
        .expect("asset2");
        upsert_item_by(
            &ws,
            upsert(
                OpsItemKind::Review,
                &serde_json::json!({
                    "id": "rv1", "assetId": "a1", "platform": "douyin",
                    "publishedAt": now, "metrics": { "views": 10, "likes": 1, "comments": 0, "shares": 0, "saves": 0 },
                }),
            ),
            OpsActor::User,
        )
        .expect("review1");
        upsert_item_by(
            &ws,
            upsert(
                OpsItemKind::Review,
                &serde_json::json!({
                    "id": "rv2", "assetId": "a2", "platform": "douyin",
                    "publishedAt": now, "metrics": { "views": 5, "likes": 0, "comments": 0, "shares": 0, "saves": 0 },
                }),
            ),
            OpsActor::User,
        )
        .expect("review2");

        let state = delete_item(&ws, OpsItemKind::Run, "r1").expect("delete run");
        assert_eq!(state.runs.len(), 1);
        assert_eq!(state.topics.len(), 1);
        assert_eq!(state.topics[0].id, "t2");
        assert_eq!(state.assets.len(), 1);
        assert_eq!(state.assets[0].id, "a2");
        assert_eq!(state.reviews.len(), 1);
        assert_eq!(state.reviews[0].id, "rv2");
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn deleting_a_missing_record_reports_error() {
        let ws = make_test_workspace("ops-delete-missing");
        let err = delete_item(&ws, OpsItemKind::Topic, "nope").expect_err("should fail");
        assert!(err.contains("nope"), "错误信息里要带上 id: {}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn corrupt_json_is_reported_and_never_overwritten() {
        let ws = make_test_workspace("ops-corrupt");
        let ops_dir = ws.join("ops");
        fs::create_dir_all(&ops_dir).expect("mkdir");
        let state_path = ops_dir.join("state.json");
        fs::write(&state_path, "{ this is not json").expect("seed");

        let err = read_state(&ws).expect_err("read should fail");
        assert!(err.contains("Cannot parse"), "错误信息: {}", err);

        // 坏文件绝不能被空状态盖掉——用户手写的台账比我们的默认值贵。
        let write_err = upsert_item(&ws, topic_upsert(&ws, &topic("t1"))).expect_err("write should fail");
        assert!(write_err.contains("Cannot parse"), "错误信息: {}", write_err);
        assert_eq!(
            fs::read_to_string(&state_path).expect("read raw"),
            "{ this is not json"
        );
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn unknown_platform_is_rejected() {
        let ws = make_test_workspace("ops-platform");
        let mut bad = topic("t1");
        bad.platform = "tiktok".to_string();
        let err = upsert_item(&ws, topic_upsert(&ws, &bad)).expect_err("should fail");
        assert!(err.contains("Unknown platform"), "错误信息: {}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn out_of_range_progress_is_rejected() {
        let ws = make_test_workspace("ops-progress");
        let mut bad = asset("a1");
        bad.progress = 120;
        let err = upsert_item(&ws, upsert(OpsItemKind::Asset, &bad)).expect_err("should fail");
        assert!(err.contains("progress"), "错误信息: {}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn duplicate_ids_in_the_file_are_rejected() {
        let ws = make_test_workspace("ops-dup");
        let ops_dir = ws.join("ops");
        fs::create_dir_all(&ops_dir).expect("mkdir");
        let mut state = OpsState::empty();
        state.topics.push(topic("t1"));
        state.topics.push(topic("t1"));
        fs::write(
            ops_dir.join("state.json"),
            serde_json::to_string_pretty(&state).expect("serialize"),
        )
        .expect("seed");

        let err = read_state(&ws).expect_err("should fail");
        assert!(err.contains("Duplicate"), "错误信息: {}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    #[cfg(unix)]
    fn symlinked_state_file_is_refused() {
        let ws = make_test_workspace("ops-symlink");
        let outside = ws.join("outside.json");
        fs::write(&outside, "{}").expect("seed");
        let ops_dir = ws.join("ops");
        fs::create_dir_all(&ops_dir).expect("mkdir");
        std::os::unix::fs::symlink(&outside, ops_dir.join("state.json")).expect("symlink");

        let err = read_state(&ws).expect_err("should fail");
        assert!(err.contains("symlink"), "错误信息: {}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn concurrent_writes_do_not_lose_records() {
        let ws = make_test_workspace("ops-concurrent");
        let root = ws.clone();
        let handles: Vec<_> = (0..8)
            .map(|i| {
                let root = root.clone();
                std::thread::spawn(move || {
                    upsert_item(&root, topic_upsert(&root, &topic(&format!("t{}", i))))
                        .expect("upsert should succeed");
                })
            })
            .collect();
        for handle in handles {
            handle.join().expect("thread should not panic");
        }

        let state = read_state(&ws).expect("read");
        assert_eq!(state.topics.len(), 8, "并发写不该丢记录");
        let _ = fs::remove_dir_all(&ws);
    }

    fn run_upsert(fields: serde_json::Value) -> OpsUpsert {
        OpsUpsert {
            kind: OpsItemKind::Run,
            fields: fields.as_object().cloned().expect("object"),
        }
    }

    #[test]
    fn run_sources_get_their_kind_from_the_store_not_the_writer() {
        let ws = make_test_workspace("ops-run-source-kind");
        // 写者自称 kind=work，但 URL 是个主页 —— store 必须重新判。
        let (state, id) = upsert_item(
            &ws,
            run_upsert(serde_json::json!({
                "goal": "这周做什么",
                "sampledAt": "2026-12-16T09:00:00+08:00",
                "sources": [
                    { "url": "https://www.douyin.com/user/MS4wLjABAAAA", "kind": "work", "title": "菌彩" },
                    { "url": "https://www.douyin.com/video/7300000000000000000", "title": "翻车", "hotlist": true }
                ]
            })),
        )
        .expect("upsert run");

        let run = state.runs.iter().find(|r| r.id == id).expect("run written");
        assert_eq!(run.sources[0].kind, OpsSourceRefKind::Profile);
        assert_eq!(run.sources[1].kind, OpsSourceRefKind::Work);
        assert_eq!(run.sources[0].title, "菌彩");
        assert_eq!(run.sources[0].metric, "");
        assert_eq!(run.sources[0].benchmark_id, None);
        // hotlist 是写者显式标的，不从 URL 推；旧数据不带这个字段 → false。
        assert!(!run.sources[0].hotlist);
        assert!(run.sources[1].hotlist);
    }

    #[test]
    fn agent_run_requires_a_hot_list_source_but_a_user_run_does_not() {
        // G173：`run-41ef0e50` 有 5 条 sources 却一条热榜都没有 —— 因为全程没扫
        // 全网热点。Agent 新建的 run 至少一条 `hotlist: true`；人面板手加选题
        // 会经 TopicForm 开一条无 sources 的 run，User actor 不受约束。
        let ws = make_test_workspace("ops-run-hotlist-gate");
        let base = |sources: serde_json::Value| {
            run_upsert(serde_json::json!({
                "goal": "找角度",
                "sampledAt": "2026-12-16T09:00:00+08:00",
                "sources": sources,
            }))
        };

        let err = upsert_item(&ws, base(serde_json::json!([]))).expect_err("Agent 无热榜必须被拒");
        assert!(err.contains("hot-list"), "unexpected error: {}", err);
        assert!(err.contains("hotlist"), "error should tell the writer the field: {}", err);

        let err = upsert_item(
            &ws,
            base(serde_json::json!([{ "url": "https://www.douyin.com/video/1", "hotlist": false }])),
        )
        .expect_err("Agent 只有非热榜条目必须被拒");
        assert!(err.contains("hot-list"), "unexpected error: {}", err);

        upsert_item(
            &ws,
            base(serde_json::json!([{ "url": "https://www.douyin.com/hot/1", "title": "上榜", "hotlist": true }])),
        )
        .expect("Agent 带热榜条目放行");

        // 下一轮：User actor 无 sources 也放行（先收尾上一轮）。
        let prev = read_state(&ws).expect("read").runs[0].id.clone();
        upsert_item(&ws, run_upsert(serde_json::json!({ "id": prev, "conclusion": "定了" })))
            .expect("close");
        upsert_item_by(&ws, base(serde_json::json!([])), OpsActor::User)
            .expect("User 手开无 sources 的轮次放行");
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn run_rejects_a_source_that_is_not_a_single_url() {
        let ws = make_test_workspace("ops-run-source-shape");
        let err = upsert_item(
            &ws,
            run_upsert(serde_json::json!({
                "goal": "x",
                "sampledAt": "2026-12-16T09:00:00+08:00",
                "sources": [{ "url": "https://www.douyin.com/video/1 这条爆了" }]
            })),
        )
        .expect_err("URL + 说明文字必须被拒");
        assert!(err.contains("single http(s) URL"), "unexpected error: {}", err);
    }

    #[test]
    fn run_caps_input_snapshots_at_five() {
        // 一轮扫榜上百条，全落库面板就成了一堵墙，而其中绝大多数关联度是个位数。
        // 上限 5 只约束**落库**：采集仍全量（漏一条机会比多存几条严重得多）。
        let ws = make_test_workspace("ops-run-source-cap");
        let make = |n: usize| -> serde_json::Value {
            let sources: Vec<_> = (0..n)
                .map(|i| serde_json::json!({ "url": format!("https://www.douyin.com/hot/{}", i), "hotlist": i == 0 }))
                .collect();
            serde_json::json!({ "goal": "cap", "sampledAt": "2026-12-16T09:00:00+08:00", "sources": sources })
        };

        upsert_item(&ws, run_upsert(make(5))).expect("exactly five is fine");

        let err = upsert_item(&ws, run_upsert(make(6))).expect_err("six must be rejected");
        assert!(err.contains("at most 5 input snapshots"), "unexpected error: {}", err);
        // 报错必须说清下一步：留分高的，不是把榜缩水。
        assert!(err.contains("highest-scoring"), "error should say what to keep: {}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn run_platform_is_optional_but_checked_when_present() {
        let ws = make_test_workspace("ops-run-platform");
        // 空平台 = 通盘扫，合法。
        upsert_item(
            &ws,
            run_upsert(serde_json::json!({ "goal": "通盘", "sampledAt": "2026-12-16T09:00:00+08:00", "sources": [{ "url": "https://www.douyin.com/hot/1", "hotlist": true }] })),
        )
        .expect("platformless run");

        let err = upsert_item(
            &ws,
            run_upsert(serde_json::json!({ "goal": "x", "sampledAt": "2026-12-16T09:00:00+08:00", "platform": "抖音", "sources": [{ "url": "https://www.douyin.com/hot/1", "hotlist": true }] })),
        )
        .expect_err("中文平台名必须被拒");
        assert!(err.contains("Unknown platform"), "unexpected error: {}", err);
    }

    #[test]
    fn run_requires_goal_and_sampled_at() {
        let ws = make_test_workspace("ops-run-required");
        let err = upsert_item(
            &ws,
            run_upsert(serde_json::json!({ "sampledAt": "2026-12-16T09:00:00+08:00" })),
        )
        .expect_err("缺 goal 必须被拒");
        assert!(err.contains("requires a goal"), "unexpected error: {}", err);

        let err = upsert_item(&ws, run_upsert(serde_json::json!({ "goal": "找角度" })))
            .expect_err("缺 sampledAt 必须被拒");
        assert!(err.contains("requires sampledAt"), "unexpected error: {}", err);

        // 显式写空串也不行 —— 必填 = 不能空。update 把必填清回去同样要被拒。
        let (_, id) = upsert_item(
            &ws,
            run_upsert(serde_json::json!({ "goal": "找角度", "sampledAt": "2026-12-16T09:00:00+08:00", "sources": [{ "url": "https://www.douyin.com/hot/1", "hotlist": true }] })),
        )
        .expect("valid run");
        let err = upsert_item(
            &ws,
            run_upsert(serde_json::json!({ "id": id, "goal": "  " })),
        )
        .expect_err("update 不能把 goal 清空");
        assert!(err.contains("requires a goal"), "unexpected error: {}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn new_run_is_rejected_while_previous_run_is_unfinished() {
        let ws = make_test_workspace("ops-run-unfinished-gate");
        let hot = || serde_json::json!([{ "url": "https://www.douyin.com/hot/1", "hotlist": true }]);
        let (_, first) = upsert_item(
            &ws,
            run_upsert(serde_json::json!({
                "goal": "找角度",
                "sampledAt": "2026-12-16T09:00:00+08:00",
                "sources": hot(),
            })),
        )
        .expect("first run");

        let err = upsert_item(
            &ws,
            run_upsert(serde_json::json!({
                "goal": "第二轮",
                "sampledAt": "2026-12-17T09:00:00+08:00",
                "sources": hot(),
            })),
        )
        .expect_err("上一轮没收尾必须被拒");
        assert!(err.contains(&first), "error should name the unfinished run: {}", err);
        assert!(err.contains("unfinished"), "unexpected error: {}", err);

        // 补写 conclusion 或 blockedOn 任一就算收尾，之后可以开新轮。
        upsert_item(
            &ws,
            run_upsert(serde_json::json!({ "id": first, "conclusion": "这一轮没有值得做的选题" })),
        )
        .expect("close previous run");

        upsert_item(
            &ws,
            run_upsert(serde_json::json!({
                "goal": "第二轮",
                "sampledAt": "2026-12-17T09:00:00+08:00",
                "sources": hot(),
            })),
        )
        .expect("second run allowed after previous is closed");

        // 只要 blockedOn 非空也算收尾。
        let (_, second) = {
            let state = read_state(&ws).expect("read");
            let id = state
                .runs
                .iter()
                .find(|r| r.goal == "第二轮")
                .expect("second run")
                .id
                .clone();
            (state, id)
        };
        upsert_item(
            &ws,
            run_upsert(serde_json::json!({ "id": second, "blockedOn": "等用户补 SKU 卖点" })),
        )
        .expect("close via blockedOn");
        upsert_item(
            &ws,
            run_upsert(serde_json::json!({
                "goal": "第三轮",
                "sampledAt": "2026-12-18T09:00:00+08:00",
                "sources": hot(),
            })),
        )
        .expect("third run allowed after blockedOn is written");

        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn a_topic_can_point_at_the_run_that_produced_it() {
        let ws = make_test_workspace("ops-topic-run-id");
        let (_, run_id) = upsert_item(
            &ws,
            run_upsert(serde_json::json!({ "goal": "找角度", "sampledAt": "2026-12-16T09:00:00+08:00", "sources": [{ "url": "https://www.douyin.com/hot/1", "hotlist": true }] })),
        )
        .expect("run");

        let check = seed_topic_check(&ws, "run-topic", "douyin");
        let patch = serde_json::json!({
            "kind": "topic",
            "title": "干菌子",
            "platform": "douyin",
            "angle": "反常识",
            "runId": run_id,
            "contentType": "oral_explainer",
            "selfcheckFile": check,
        });
        let upsert: OpsUpsert = serde_json::from_value(patch).expect("deserialize");
        let (state, topic_id) = upsert_item(&ws, upsert).expect("topic");

        let topic = state.topics.iter().find(|t| t.id == topic_id).expect("topic");
        assert_eq!(topic.run_id.as_deref(), Some(run_id.as_str()));
    }

    #[test]
    fn a_topic_can_point_at_the_sku_it_promotes() {
        let ws = make_test_workspace("ops-topic-sku-id");
        let (_, sku_id) = upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Sku,
                fields: serde_json::json!({ "name": "折叠桌-胡桃木" })
                    .as_object()
                    .cloned()
                    .expect("object"),
            },
        )
        .expect("sku");

        let topic_patch = |extra: serde_json::Value| -> OpsUpsert {
            let mut fields = serde_json::json!({
                "title": "干菌子",
                "platform": "douyin",
                "angle": "反常识",
            })
            .as_object()
            .cloned()
            .expect("object");
            fields.extend(extra.as_object().cloned().expect("object"));
            OpsUpsert {
                kind: OpsItemKind::Topic,
                fields,
            }
        };

        let (state, topic_id) = upsert_item(
            &ws,
            topic_patch(serde_json::json!({
                "skuId": sku_id,
                "contentType": "oral_explainer",
                "selfcheckFile": seed_topic_check(&ws, "sku-topic", "douyin"),
            })),
        )
        .expect("topic with sku");
        let topic = state.topics.iter().find(|t| t.id == topic_id).expect("topic");
        assert_eq!(topic.sku_id.as_deref(), Some(sku_id.as_str()));

        let err = upsert_item(&ws, topic_patch(serde_json::json!({ "skuId": "sku-missing" })))
            .expect_err("missing sku must be rejected");
        assert!(err.contains("skuId sku-missing"), "unexpected error: {}", err);

        // 删除 SKU 后，选题上的反指被清空，不留悬空 id。
        let state = delete_item(&ws, OpsItemKind::Sku, &sku_id).expect("delete sku");
        let topic = state.topics.iter().find(|t| t.id == topic_id).expect("topic");
        assert_eq!(topic.sku_id, None);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn upsert_payload_round_trips_through_json() {
        let payload = serde_json::json!({
            "kind": "topic",
            "id": "t1",
            "title": "选题",
            "platform": "douyin",
            "status": "idea",
            "source": "hotspot",
            "createdAt": "2026-11-01T09:00:00",
            "updatedAt": "2026-11-01T09:00:00",
        });
        let upsert: OpsUpsert = serde_json::from_value(payload).expect("deserialize");
        assert_eq!(upsert.kind, OpsItemKind::Topic);
        assert_eq!(upsert.fields.get("id").and_then(|v| v.as_str()), Some("t1"));
        assert_eq!(
            upsert.fields.get("source").and_then(|v| v.as_str()),
            Some("hotspot")
        );
    }

    #[test]
    fn source_ref_kind_is_derived_from_the_url_not_from_the_writer() {
        // 分类器只做判定，没被写者影响。
        assert_eq!(
            classify_source_url("https://www.douyin.com/user/MS4wLjABAAAA"),
            OpsSourceRefKind::Profile
        );
        assert_eq!(
            classify_source_url("https://www.douyin.com/video/7686818617886887222"),
            OpsSourceRefKind::Work
        );
        assert_eq!(
            classify_source_url("https://www.xiaohongshu.com/explore/abc123"),
            OpsSourceRefKind::Work
        );
        // 三个「首段 + 两段」判据会漏掉的主页形状：小红书是 `/user/profile/<id>`
        // 三段，B 站主页在独立子域 `space.bilibili.com`，公众号文章是 `/s/…`。
        assert_eq!(
            classify_source_url("https://www.xiaohongshu.com/user/profile/5f0a1b2c3d"),
            OpsSourceRefKind::Profile
        );
        assert_eq!(
            classify_source_url("https://space.bilibili.com/12345678"),
            OpsSourceRefKind::Profile
        );
        assert_eq!(
            classify_source_url("https://mp.weixin.qq.com/s/AbCdEfGhIjK"),
            OpsSourceRefKind::Work
        );
        // 大小写不敏感：`/User/xxx` 是同一个主页。
        assert_eq!(
            classify_source_url("https://www.douyin.com/User/MS4wLjABAAAA"),
            OpsSourceRefKind::Profile
        );
        // 非 http(s) / 读不出 / 非已知平台 → other，不猜。
        assert_eq!(classify_source_url("ops/assets/imported/2026-11-15"), OpsSourceRefKind::Other);
        assert_eq!(classify_source_url("https://example.com/hot"), OpsSourceRefKind::Other);
        assert_eq!(
            classify_source_url("https://www.douyin.com/hot 2026-11-23 条目「…」+ 主页（待补）"),
            OpsSourceRefKind::Other
        );

        // 写者传了错误的 kind 也没用：反序列化只取 url，重新分类。
        let forged: OpsSourceRef = serde_json::from_value(serde_json::json!({
            "url": "https://www.douyin.com/video/1",
            "kind": "profile"
        }))
        .expect("deserialize object form");
        assert_eq!(forged.kind, OpsSourceRefKind::Work);

        // 老台账的裸字符串照旧能读出来。
        let legacy: OpsSourceRef =
            serde_json::from_value(serde_json::json!("https://www.douyin.com/user/abc"))
                .expect("deserialize legacy string");
        assert_eq!(legacy.kind, OpsSourceRefKind::Profile);
    }

    #[test]
    fn a_new_source_ref_must_be_a_single_http_url() {
        let ws = make_test_workspace("ops-source-ref-shape");
        let mut t = topic("t1");
        t.source_refs = vec![OpsSourceRef::classify(
            "https://www.douyin.com/hot 2026-11-23 条目「冬天必解冻」+ 主页（待补）",
        )];
        let err = upsert_item(&ws, upsert(OpsItemKind::Topic, &t)).unwrap_err();
        assert!(
            err.contains("single http(s) URL"),
            "连整段笔记都被放行了: {}",
            err
        );

        // 单个作品链接 / 主页链接都能写入，种类由 store 判定。
        let mut ok = topic("t2");
        ok.source_refs = vec![
            OpsSourceRef::classify("https://www.douyin.com/video/7686818617886887222"),
            OpsSourceRef::classify("https://www.douyin.com/user/MS4wLjABAAAA"),
        ];
        upsert_item(&ws, topic_upsert(&ws, &ok)).expect("upsert valid refs");
        let reread = read_state(&ws).expect("read");
        let kinds: Vec<OpsSourceRefKind> =
            reread.topics[0].source_refs.iter().map(|r| r.kind).collect();
        assert_eq!(kinds, vec![OpsSourceRefKind::Work, OpsSourceRefKind::Profile]);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn a_legacy_source_ref_survives_an_unrelated_update() {
        // 老台账里那条「URL + 一段说明」不能阻塞**别的**字段的更新 ——
        // 那是拿一个新规则把用户的数据锁死。只有真的再传 sourceRefs 才拦。
        let ws = make_test_workspace("ops-source-ref-legacy");
        let ops_dir = ws.join("ops");
        fs::create_dir_all(&ops_dir).expect("mkdir");
        fs::write(
            ops_dir.join("state.json"),
            r#"{
              "version": 1,
              "topics": [{
                "id": "t1",
                "title": "老选题",
                "platform": "douyin",
                "status": "idea",
                "sourceRefs": ["https://www.douyin.com/hot 2026-11-23 条目「…」+ 对标账号主页（待补）"],
                "createdAt": "2026-11-01T09:00:00",
                "updatedAt": "2026-11-01T09:00:00"
              }]
            }"#,
        )
        .expect("write legacy state");

        // 只改 status —— 老条目原样读出来，不报错。
        let patch = serde_json::json!({ "kind": "topic", "id": "t1", "status": "planned" });
        let item: OpsUpsert = serde_json::from_value(patch).expect("deserialize patch");
        upsert_item_by(&ws, item, OpsActor::Agent).expect("status-only patch must not be blocked");
        let reread = read_state(&ws).expect("read");
        assert_eq!(reread.topics[0].status, OpsTopicStatus::Planned);
        assert_eq!(reread.topics[0].source_refs[0].kind, OpsSourceRefKind::Other);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn a_topic_needs_an_angle_but_a_legacy_one_still_updates() {
        // 新建：空 angle 被 store 拒，不管哪扇门写进来的。CLI 之前已经拦了，
        // 但面板新建表格并不要求——那扇门的漏项在台账里留下了空 angle 的选题。
        let ws = make_test_workspace("ops-topic-angle-required");
        let no_angle = serde_json::json!({
            "kind": "topic", "title": "选题", "platform": "douyin", "angle": "  "
        });
        let item: OpsUpsert = serde_json::from_value(no_angle).expect("deserialize");
        let err = upsert_item(&ws, item).expect_err("creating without an angle must fail");
        assert!(err.contains("angle"), "unexpected error: {}", err);
        // 完全不传 angle 也算空——不能靠省略必填项绕过去。
        let omitted = serde_json::json!({ "kind": "topic", "title": "选题", "platform": "douyin" });
        let item: OpsUpsert = serde_json::from_value(omitted).expect("deserialize");
        assert!(upsert_item(&ws, item).is_err(), "omitting angle must fail too");

        // 老台账：手写一条空 angle 的选题，改别的字段必须能过。
        let ops_dir = ws.join("ops");
        fs::create_dir_all(&ops_dir).expect("mkdir");
        fs::write(
            ops_dir.join("state.json"),
            r#"{
              "version": 1,
              "topics": [{
                "id": "t1", "title": "老选题", "platform": "douyin",
                "status": "idea",
                "createdAt": "2026-11-01T09:00:00", "updatedAt": "2026-11-01T09:00:00"
              }]
            }"#,
        )
        .expect("write legacy state");
        let status_only = serde_json::json!({ "kind": "topic", "id": "t1", "status": "planned" });
        let item: OpsUpsert = serde_json::from_value(status_only).expect("deserialize");
        let (state, _) =
            upsert_item_by(&ws, item, OpsActor::Agent).expect("legacy record must still update");
        assert_eq!(state.topics[0].status, OpsTopicStatus::Planned);
        // 但显式把 angle 清空仍然是错的——那是补一次必填字段的清除。
        let clear = serde_json::json!({ "kind": "topic", "id": "t1", "angle": "" });
        let item: OpsUpsert = serde_json::from_value(clear).expect("deserialize");
        assert!(upsert_item(&ws, item).is_err(), "clearing angle must fail");
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn published_needs_a_platform_work_id() {
        let ws = make_test_workspace("ops-asset-published-evidence");

        // 无证据就标 published：拒。`unverified` 就是为这种"提交了但没核实"
        // 的情况准备的，用它。
        let claim = serde_json::json!({
            "kind": "asset", "title": "素材", "platform": "douyin", "status": "published"
        });
        let item: OpsUpsert = serde_json::from_value(claim).expect("deserialize");
        let err = upsert_item(&ws, item).expect_err("published without evidence must fail");
        assert!(err.contains("platformWorkId"), "unexpected error: {}", err);

        let unverified = serde_json::json!({
            "kind": "asset", "title": "素材", "platform": "douyin", "status": "unverified"
        });
        let item: OpsUpsert = serde_json::from_value(unverified).expect("deserialize");
        upsert_item(&ws, item).expect("unverified needs no evidence");

        // 带着回读到的作品 id 才能升 published。
        let mut a = asset("a1");
        a.status = OpsAssetStatus::Published;
        a.platform_work_id = Some("7462xxxxxxxx".to_string());
        upsert_item(&ws, upsert(OpsItemKind::Asset, &a)).expect("published with evidence");

        // 老台账里已经脏着（published 无 id）的那条，改进度不能被锁死。
        let ops_dir = ws.join("ops");
        fs::create_dir_all(&ops_dir).expect("mkdir");
        fs::write(
            ops_dir.join("state.json"),
            r#"{
              "version": 1,
              "assets": [{
                "id": "legacy", "title": "老素材", "platform": "douyin",
                "status": "published",
                "createdAt": "2026-11-01T09:00:00", "updatedAt": "2026-11-01T09:00:00"
              }]
            }"#,
        )
        .expect("write legacy state");
        let progress = serde_json::json!({ "kind": "asset", "id": "legacy", "progress": 100 });
        let item: OpsUpsert = serde_json::from_value(progress).expect("deserialize");
        upsert_item(&ws, item).expect("legacy published record must still update");
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn prediction_is_required_before_ready_and_frozen_after_publish() {
        let ws = make_test_workspace("ops-asset-prediction");
        let draft = serde_json::json!({
            "kind": "asset", "title": "折叠桌", "platform": "douyin"
        });
        let item: OpsUpsert = serde_json::from_value(draft).expect("deserialize");
        let (_, asset_id) = upsert_item(&ws, item).expect("create draft");

        // 没有押注不能置 ready。
        let no_prediction = serde_json::json!({
            "kind": "asset", "id": asset_id, "status": "ready"
        });
        let item: OpsUpsert = serde_json::from_value(no_prediction).expect("deserialize");
        let err = upsert_item(&ws, item).expect_err("ready without prediction must fail");
        assert!(err.contains("prediction"), "unexpected error: {}", err);

        // 写了押注 + plan.json 自检结论齐了才能置 ready。
        seed_ready_plan(&ws, &asset_id);
        let with_prediction = serde_json::json!({
            "kind": "asset", "id": asset_id, "status": "ready",
            "prediction": "说中折叠桌痛点，播放能过同题材中位"
        });
        let item: OpsUpsert = serde_json::from_value(with_prediction).expect("deserialize");
        let (state, _) = upsert_item(&ws, item).expect("ready with prediction");
        assert_eq!(state.assets[0].prediction, "说中折叠桌痛点，播放能过同题材中位");

        // 发布（有回读证据）后不许改押注 —— 否则就是看答案编预测。
        let published = serde_json::json!({
            "kind": "asset", "id": asset_id, "status": "published",
            "platformWorkId": "7462xxxxxxxx"
        });
        let item: OpsUpsert = serde_json::from_value(published).expect("deserialize");
        upsert_item(&ws, item).expect("publish with evidence");

        let rewrite = serde_json::json!({
            "kind": "asset", "id": asset_id, "prediction": "我早就知道会爆"
        });
        let item: OpsUpsert = serde_json::from_value(rewrite).expect("deserialize");
        let err = upsert_item(&ws, item).expect_err("must not rewrite prediction after publish");
        assert!(err.contains("prediction"), "unexpected error: {}", err);

        // 复盘对账结果落库。
        let review = serde_json::json!({
            "kind": "review", "assetId": asset_id, "platform": "douyin",
            "publishedAt": "2026-11-16T20:00:00+08:00", "predictionVerdict": "miss"
        });
        let item: OpsUpsert = serde_json::from_value(review).expect("deserialize");
        let (state, _) = upsert_item(&ws, item).expect("review with verdict");
        assert_eq!(
            state.reviews[0].prediction_verdict,
            Some(OpsPredictionVerdict::Miss)
        );

        // 枚举外的值被 serde 拒。
        let bad = serde_json::json!({
            "kind": "review", "assetId": asset_id, "platform": "douyin",
            "publishedAt": "2026-11-16T20:00:00+08:00", "predictionVerdict": "maybe"
        });
        let item: OpsUpsert = serde_json::from_value(bad).expect("shape ok");
        assert!(
            upsert_item(&ws, item).is_err(),
            "unknown verdict must be rejected by merge_patch"
        );

        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn only_the_user_can_qualify_a_clue() {
        let ws = make_test_workspace("ops-clue-qualified");
        let add = serde_json::json!({
            "kind": "clue", "platform": "xiaohongshu", "commentId": "c-1", "content": "多少钱？"
        });
        let item: OpsUpsert = serde_json::from_value(add).expect("deserialize");
        let (_, clue_id) = upsert_item_by(&ws, item, OpsActor::Agent).expect("agent records clue");

        // Agent 不能替人下「值得跟进」的判断。
        let qualify = serde_json::json!({ "kind": "clue", "id": clue_id, "status": "qualified" });
        let item: OpsUpsert = serde_json::from_value(qualify).expect("deserialize");
        let err = upsert_item_by(&ws, item, OpsActor::Agent)
            .expect_err("agent must not qualify a clue");
        assert!(err.contains("clue"), "unexpected error: {}", err);

        // 归档同样是人的判断：线索还没人看过，Agent 不该替人关掉它。
        let archive_unseen =
            serde_json::json!({ "kind": "clue", "id": clue_id, "status": "archived" });
        let item: OpsUpsert = serde_json::from_value(archive_unseen).expect("deserialize");
        assert!(
            upsert_item_by(&ws, item, OpsActor::Agent).is_err(),
            "agent must not archive a clue nobody has triaged"
        );

        // 人那扇门可以。归档 Agent 也能做——那只是关掉已经被人处理过的线索。
        let qualify = serde_json::json!({ "kind": "clue", "id": clue_id, "status": "qualified" });
        let item: OpsUpsert = serde_json::from_value(qualify).expect("deserialize");
        upsert_item_by(&ws, item, OpsActor::User).expect("user qualifies");
        let archive = serde_json::json!({ "kind": "clue", "id": clue_id, "status": "archived" });
        let item: OpsUpsert = serde_json::from_value(archive).expect("deserialize");
        upsert_item_by(&ws, item, OpsActor::Agent).expect("agent may archive");
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn asset_source_ref_round_trips_through_the_ledger() {
        let ws = make_test_workspace("ops-asset-source-ref");
        let mut a = asset("a1");
        a.source_ref = Some("ops/assets/imported/2026-11-15/折叠桌".to_string());
        upsert_item(&ws, upsert(OpsItemKind::Asset, &a)).expect("upsert");

        let reread = read_state(&ws).expect("read");
        assert_eq!(reread.assets.len(), 1);
        assert_eq!(
            reread.assets[0].source_ref.as_deref(),
            Some("ops/assets/imported/2026-11-15/折叠桌")
        );
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn ledger_written_before_the_intake_fields_still_loads() {
        // 老台账没有 product / cta / sourceRef / platformWorkId。这些字段是
        // `#[serde(default)]` 的原因：升级不能让用户已有的台账直接解析失败。
        let ws = make_test_workspace("ops-legacy-asset");
        let ops_dir = ws.join("ops");
        fs::create_dir_all(&ops_dir).expect("mkdir");
        fs::write(
            ops_dir.join("state.json"),
            r#"{
              "version": 1,
              "topics": [],
              "assets": [{
                "id": "a1",
                "topicId": null,
                "title": "老素材",
                "body": "正文",
                "cover": null,
                "images": [],
                "shots": [],
                "platform": "douyin",
                "scheduledAt": null,
                "status": "published",
                "publishedAt": "2026-11-01T09:00:00",
                "progress": 100,
                "createdAt": "2026-11-01T09:00:00",
                "updatedAt": "2026-11-01T09:00:00"
              }],
              "reviews": [],
              "rules": [],
              "style": null
            }"#,
        )
        .expect("write");

        let state = read_state(&ws).expect("read");
        assert_eq!(state.assets.len(), 1);
        let a = &state.assets[0];
        assert_eq!(a.title, "老素材");
        assert_eq!(a.product, "");
        assert_eq!(a.cta, "");
        assert!(a.source_ref.is_none());
        assert!(a.platform_work_id.is_none());
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn patch_merges_into_existing_record_without_dropping_other_fields() {
        let ws = make_test_workspace("ops-patch-merge");
        upsert_item(&ws, topic_upsert(&ws, &topic("t1"))).expect("seed");

        // 只发要改的字段：标题之外的字段必须原样留下。
        let patch = serde_json::json!({ "kind": "topic", "id": "t1", "status": "planned" });
        let upsert: OpsUpsert = serde_json::from_value(patch).expect("deserialize");
        let (state, _) = upsert_item(&ws, upsert).expect("upsert");

        assert_eq!(state.topics.len(), 1);
        assert_eq!(state.topics[0].status, OpsTopicStatus::Planned);
        assert_eq!(state.topics[0].title, "选题 t1", "没发的字段不能被抹掉");
        assert_eq!(state.topics[0].platform, "douyin");
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn nested_object_patch_merges_one_level_deep() {
        let ws = make_test_workspace("ops-patch-nested");
        let review = OpsReview {
            id: "r1".to_string(),
            asset_id: "a1".to_string(),
            platform: "douyin".to_string(),
            published_at: "2026-11-01T09:00:00".to_string(),
            metrics: OpsReviewMetrics {
                impressions: Some(2000),
                views: 100,
                likes: 10,
                comments: 2,
                shares: 3,
                saves: 4,
                followers: 50,
                completion_rate: Some(0.4),
            },
            note: String::new(),
            comment_sample: String::new(),
            prediction_verdict: None,
            created_at: "2026-11-01T09:00:00".to_string(),
        };
        upsert_item(&ws, upsert(OpsItemKind::Review, &review)).expect("seed");

        // 只改播放量：其余指标（曝光 / 赞 / 评 / 转 / 藏 / 涨粉 / 完播）必须留着。
        let patch = serde_json::json!({
            "kind": "review",
            "id": "r1",
            "metrics": { "views": 900 },
        });
        let upsert: OpsUpsert = serde_json::from_value(patch).expect("deserialize");
        let (state, _) = upsert_item(&ws, upsert).expect("upsert");

        assert_eq!(state.reviews[0].metrics.views, 900);
        assert_eq!(state.reviews[0].metrics.likes, 10);
        assert_eq!(
            state.reviews[0].metrics.impressions,
            Some(2000),
            "曝光量没在补丁里，不能被抹成 None"
        );
        assert_eq!(state.reviews[0].metrics.completion_rate, Some(0.4));
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn missing_id_gets_a_generated_one() {
        let ws = make_test_workspace("ops-generate-id");
        let check = seed_topic_check(&ws, "generated", "douyin");
        let patch = serde_json::json!({
            "kind": "topic",
            "title": "选题",
            "platform": "douyin",
            "angle": "角度",
            "contentType": "oral_explainer",
            "selfcheckFile": check,
        });
        let upsert: OpsUpsert = serde_json::from_value(patch).expect("deserialize");
        let (state, id) = upsert_item(&ws, upsert).expect("upsert");

        assert_eq!(state.topics.len(), 1);
        assert!(
            state.topics[0].id.starts_with("topic-"),
            "id 应该由 store 生成并带类型前缀: {}",
            state.topics[0].id
        );
        assert!(!state.topics[0].created_at.is_empty());
        assert!(!state.topics[0].updated_at.is_empty());
        assert_eq!(id, state.topics[0].id, "回传的 id 必须就是刚写入那条的 id");
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn review_can_be_created_before_the_numbers_arrive() {
        let ws = make_test_workspace("ops-review-no-metrics");
        // 刚投放还没数据：只给必填字段，不给 metrics。
        let patch = serde_json::json!({
            "kind": "review",
            "assetId": "a1",
            "platform": "douyin",
            "publishedAt": "2026-11-01T09:00:00+00:00",
        });
        let upsert: OpsUpsert = serde_json::from_value(patch).expect("deserialize");
        let (state, id) = upsert_item(&ws, upsert).expect("upsert");

        assert_eq!(state.reviews.len(), 1);
        assert_eq!(state.reviews[0].metrics.views, 0, "缺 metrics 要补零而不是反序列化失败");
        assert_eq!(state.reviews[0].metrics.likes, 0);
        assert_eq!(id, state.reviews[0].id);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn upsert_returns_the_id_of_the_record_it_wrote() {
        let ws = make_test_workspace("ops-upsert-id");
        upsert_item(&ws, topic_upsert(&ws, &topic("t1"))).expect("seed");

        let patch = serde_json::json!({ "kind": "topic", "id": "t1", "status": "produced" });
        let upsert: OpsUpsert = serde_json::from_value(patch).expect("deserialize");
        let (state, id) = upsert_item(&ws, upsert).expect("upsert");

        assert_eq!(id, "t1");
        assert_eq!(state.topics[0].id, "t1");
        let _ = fs::remove_dir_all(&ws);
    }

    /// 时间戳精度必须是毫秒。`to_rfc3339()` 默认输出 9 位小数，renderer 在
    /// macOS 的 WebKit 里 `new Date(...)` 不保证解析得了——ES 规范只认 3 位。
    #[test]
    fn timestamps_are_millisecond_precision() {
        let ws = make_test_workspace("ops-timestamp-precision");
        upsert_item(&ws, topic_upsert(&ws, &topic("t1"))).expect("seed");
        let state = read_state(&ws).expect("read");
        // 看 `updated_at`：`created_at` 可以由写者自带（fixture 就是），
        // 只有 store 自己盖的 `updated_at` 才反映 `now_iso()` 的格式。
        let created = &state.topics[0].updated_at;

        let fractional = created
            .split('.')
            .nth(1)
            .and_then(|rest| rest.split(['+', 'Z']).next())
            .unwrap_or_else(|| panic!("时间戳缺少小数部分: {}", created));
        assert_eq!(
            fractional.len(),
            3,
            "时间戳必须是毫秒精度（3 位小数），实际 {}: {}",
            fractional.len(),
            created
        );
        assert!(created.ends_with('Z'), "UTC 时间戳用 Z 后缀: {}", created);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn update_preserves_created_at_and_refreshes_updated_at() {
        let ws = make_test_workspace("ops-timestamps");
        let mut seed = topic("t1");
        seed.created_at = "2026-01-01T00:00:00+00:00".to_string();
        seed.updated_at = "2026-01-01T00:00:00+00:00".to_string();
        upsert_item(&ws, topic_upsert(&ws, &seed)).expect("seed");

        let patch = serde_json::json!({ "kind": "topic", "id": "t1", "status": "produced" });
        let upsert: OpsUpsert = serde_json::from_value(patch).expect("deserialize");
        let (state, _) = upsert_item(&ws, upsert).expect("upsert");

        assert_eq!(
            state.topics[0].created_at, "2026-01-01T00:00:00+00:00",
            "改字段不该改「何时创建」"
        );
        assert_ne!(
            state.topics[0].updated_at, "2026-01-01T00:00:00+00:00",
            "改字段必须刷新「何时更新」——派生的「本周完成」靠它"
        );
        let _ = fs::remove_dir_all(&ws);
    }

    // ── 线索（评论信号）───────────────────────────────────────────────

    fn clue_patch(fields: serde_json::Value) -> OpsUpsert {
        OpsUpsert {
            kind: OpsItemKind::Clue,
            fields: fields.as_object().cloned().expect("object"),
        }
    }

    fn benchmark_patch(fields: serde_json::Value) -> OpsUpsert {
        OpsUpsert {
            kind: OpsItemKind::Benchmark,
            fields: fields.as_object().cloned().expect("object"),
        }
    }

    /// 同一段评论被采两次 → 一条，且后一次的内容补上去。
    #[test]
    fn clue_upsert_merges_the_same_comment_id() {
        let ws = make_test_workspace("ops-clue-key");
        let (state, first) = upsert_item(
            &ws,
            clue_patch(serde_json::json!({
                "platform": "douyin",
                "commentId": "c-1",
                "authorName": "小王",
                "content": "多少钱？",
                "intent": "price",
            })),
        )
        .expect("first");
        assert_eq!(state.clues.len(), 1);
        assert!(first.starts_with("clue-"), "id 应当带类型前缀: {}", first);

        // 第二次采集同一条评论（不同 id 都不给，只给天然键）：必须落在同一条。
        let (state, second) = upsert_item(
            &ws,
            clue_patch(serde_json::json!({
                "platform": "douyin",
                "commentId": "c-1",
                "content": "多少钱？有优惠吗？",
            })),
        )
        .expect("second");

        assert_eq!(first, second, "同一条评论必须复用同一条记录");
        assert_eq!(state.clues.len(), 1, "重复采集不该堆出第二条");
        assert_eq!(state.clues[0].author_name, "小王", "没传的字段要留着");
        assert_eq!(state.clues[0].content, "多少钱？有优惠吗？", "传了的字段要更新");
        assert_eq!(state.clues[0].intent, OpsClueIntent::Price);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn different_comment_ids_stay_separate_clues() {
        let ws = make_test_workspace("ops-clue-distinct");
        upsert_item(
            &ws,
            clue_patch(serde_json::json!({
                "platform": "douyin", "commentId": "c-1", "content": "多少钱？"
            })),
        )
        .expect("first");
        let (state, _) = upsert_item(
            &ws,
            clue_patch(serde_json::json!({
                "platform": "douyin", "commentId": "c-2", "content": "哪里买？"
            })),
        )
        .expect("second");

        assert_eq!(state.clues.len(), 2, "不同的评论是两条线索");
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn clue_without_comment_id_is_rejected() {
        let ws = make_test_workspace("ops-clue-no-comment-id");
        let err = upsert_item(
            &ws,
            clue_patch(serde_json::json!({ "platform": "douyin", "content": "多少钱？" })),
        )
        .expect_err("must reject");
        assert!(err.contains("commentId"), "错误要说清缺什么: {}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    /// 手写一份 state.json：同平台同 commentId 两条线索 —— 读的时候就得拒。
    #[test]
    fn duplicate_clue_comment_id_in_state_file_is_rejected() {
        let ws = make_test_workspace("ops-clue-dup");
        let ops_dir = ws.join("ops");
        fs::create_dir_all(&ops_dir).expect("mkdir");
        let raw = serde_json::json!({
            "version": OPS_STATE_VERSION,
            "clues": [
                { "id": "c1", "platform": "douyin", "commentId": "x-1" },
                { "id": "c2", "platform": "douyin", "commentId": "x-1" },
            ],
        })
        .to_string();
        fs::write(ops_dir.join("state.json"), raw).expect("write");

        let err = read_state(&ws).expect_err("must reject");
        assert!(err.contains("Duplicate clue"), "错误要说清是重复: {}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    /// 对标账号：同一个主页反复加只合并成一条。
    #[test]
    fn benchmark_upsert_merges_the_same_profile_url() {
        let ws = make_test_workspace("ops-benchmark-key");
        let (state, first) = upsert_item(
            &ws,
            benchmark_patch(serde_json::json!({
                "platform": "douyin",
                "name": "露营老王",
                "profileUrl": "https://www.douyin.com/user/abc",
                "source": "user",
            })),
        )
        .expect("first");
        assert!(first.starts_with("benchmark-"), "id 应当带类型前缀: {}", first);

        let (state, second) = upsert_item(
            &ws,
            benchmark_patch(serde_json::json!({
                "platform": "douyin",
                "profileUrl": "https://www.douyin.com/user/abc",
                "why": "同赛道，讲解式开头",
            })),
        )
        .expect("second");

        assert_eq!(first, second, "同一个主页必须复用同一条对标");
        assert_eq!(state.benchmarks.len(), 1);
        assert_eq!(state.benchmarks[0].name, "露营老王", "没传的字段要留着");
        assert_eq!(state.benchmarks[0].why, "同赛道，讲解式开头");
        assert_eq!(state.benchmarks[0].source, OpsBenchmarkSource::User);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn benchmark_without_profile_url_is_rejected() {
        let ws = make_test_workspace("ops-benchmark-no-url");
        let err = upsert_item(
            &ws,
            benchmark_patch(serde_json::json!({ "platform": "douyin", "name": "露营老王" })),
        )
        .expect_err("must reject");
        assert!(err.contains("profileUrl"), "错误要说清缺什么: {}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    /// 主页链接的规范形态：同一个号的几个常见变体必须归到一起，
    /// 而**账号 id 本身**不许被动（那是身份，改了就认错人）。
    fn canonical_benchmark_url_collapses_only_meaningless_differences() {
        let expected = "https://douyin.com/user/MS4wLj";
        for raw in [
            "https://www.douyin.com/user/MS4wLj",
            "https://www.douyin.com/user/MS4wLj/",
            "https://www.douyin.com/user/MS4wLj?from_tab_name=main",
            "https://www.douyin.com/user/MS4wLj/?from_tab_name=main#top",
            "http://www.douyin.com/user/MS4wLj",
            "  https://WWW.Douyin.com/user/MS4wLj  ",
            "https://www.douyin.com:443/user/MS4wLj",
            "https://www.douyin.com/user/MS4wLj?utm_source=share&utm_medium=copy",
        ] {
            assert_eq!(
                canonical_benchmark_url(raw),
                expected,
                "这个变体必须归到同一个主页: {}",
                raw
            );
        }

        // 大小写不同的 path 是**不同的账号 id**，不能合并。
        assert_ne!(
            canonical_benchmark_url("https://www.douyin.com/user/MS4wLj"),
            canonical_benchmark_url("https://www.douyin.com/user/ms4wlj")
        );
        // 带着身份的参数不能当追踪参数删掉。
        assert!(canonical_benchmark_url("https://x.com/u?id=42").contains("id=42"));
        // 解析不了的串（老台账里的手写备注）原样留着，不许变空串。
        assert_eq!(canonical_benchmark_url("  露营老张主页  "), "露营老张主页");
    }

    /// 用户报的那个 bug：同一个主页换个链接形态就能再加一条。
    /// 写入口归一化后，三种形态必须合并成一条记录。
    #[test]
    fn adding_the_same_benchmark_in_a_different_url_form_merges() {
        let ws = make_test_workspace("ops-benchmark-merge-forms");
        let (mut state, first) = upsert_item(
            &ws,
            benchmark_patch(serde_json::json!({
                "platform": "douyin",
                "name": "露营老王",
                "profileUrl": "https://www.douyin.com/user/MS4wLj",
                "why": "同赛道，讲解式开头",
                "source": "user",
            })),
        )
        .expect("first");

        for variant in [
            "https://www.douyin.com/user/MS4wLj/?from_tab_name=main",
            "https://douyin.com/user/MS4wLj#top",
        ] {
            let (next, id) = upsert_item(
                &ws,
                benchmark_patch(serde_json::json!({
                    "platform": "douyin",
                    "profileUrl": variant,
                    "evidence": format!("2026-11-26 读到 {}", variant),
                })),
            )
            .expect("merge");
            assert_eq!(id, first, "换个链接形态不该新建记录: {}", variant);
            assert_eq!(next.benchmarks.len(), 1, "台账里只该有一条: {}", variant);
            state = next;
        }

        assert_eq!(state.benchmarks.len(), 1);
        let benchmark = &state.benchmarks[0];
        assert_eq!(
            benchmark.profile_url, "https://douyin.com/user/MS4wLj",
            "落库的必须是规范形态"
        );
        assert_eq!(benchmark.name, "露营老王", "没传的字段要留着");
        assert_eq!(benchmark.why, "同赛道，讲解式开头");
        assert!(
            benchmark.evidence.contains("douyin.com/user/MS4wLj"),
            "两次写入的 evidence 都该进这一条，实际: {}",
            benchmark.evidence
        );
        let _ = fs::remove_dir_all(&ws);
    }

    /// 面板「新增」重加一个已存在的号：空着的栏位不许把已有内容盖掉，
    /// 但**带着 id 的编辑**里空串就是「清空」，照常生效。
    #[test]
    fn re_adding_a_benchmark_by_url_does_not_wipe_existing_fields() {
        let ws = make_test_workspace("ops-benchmark-radd-blank");
        let (_, id) = upsert_item(
            &ws,
            benchmark_patch(serde_json::json!({
                "platform": "douyin",
                "name": "露营老王",
                "profileUrl": "https://www.douyin.com/user/MS4wLj",
                "why": "同赛道，讲解式开头",
                "evidence": "12.8w 粉",
            })),
        )
        .expect("first");

        // 面板新增表单提交的形态：空栏位是空串。
        let (state, again) = upsert_item(
            &ws,
            benchmark_patch(serde_json::json!({
                "platform": "douyin",
                "name": "",
                "profileUrl": "https://douyin.com/user/MS4wLj/",
                "why": "",
                "evidence": "",
            })),
        )
        .expect("re-add");
        assert_eq!(again, id, "同一条记录");
        let benchmark = &state.benchmarks[0];
        assert_eq!(benchmark.name, "露营老王", "空串不该盖掉已有的名字");
        assert_eq!(benchmark.why, "同赛道，讲解式开头", "空串不该盖掉已有的理由");
        assert_eq!(benchmark.evidence, "12.8w 粉", "空串不该盖掉已有的证据");

        // 带着 id 就是编辑：空串表示「清空这一栏」。
        let (state, _) = upsert_item(
            &ws,
            benchmark_patch(serde_json::json!({
                "id": id,
                "evidence": "",
            })),
        )
        .expect("edit");
        assert_eq!(state.benchmarks[0].evidence, "", "编辑时清空是人的明确动作");
        assert_eq!(state.benchmarks[0].why, "同赛道，讲解式开头", "别的栏位不动");
        let _ = fs::remove_dir_all(&ws);
    }

    /// 不同平台用同一个 URL 是**两条合法记录** —— 天然键是两段。
    #[test]
    fn same_profile_url_on_two_platforms_stays_two_records() {
        let ws = make_test_workspace("ops-benchmark-two-platforms");
        upsert_item(
            &ws,
            benchmark_patch(serde_json::json!({
                "platform": "douyin",
                "profileUrl": "https://www.douyin.com/user/MS4wLj",
            })),
        )
        .expect("douyin");
        let (state, _) = upsert_item(
            &ws,
            benchmark_patch(serde_json::json!({
                "platform": "xiaohongshu",
                "profileUrl": "https://www.douyin.com/user/MS4wLj",
            })),
        )
        .expect("xiaohongshu");
        assert_eq!(state.benchmarks.len(), 2, "天然键是 (platform, url)，平台不同就是两条");
        let _ = fs::remove_dir_all(&ws);
    }

    /// 老台账里已经躺着的重复：读到就合并、**并写回磁盘**，不能报错把用户挡在门外。
    #[test]
    fn legacy_duplicate_benchmarks_are_merged_and_written_back() {
        let ws = make_test_workspace("ops-benchmark-legacy-dup");
        let ops_dir = ws.join("ops");
        fs::create_dir_all(&ops_dir).expect("mkdir");
        let raw = serde_json::json!({
            "version": OPS_STATE_VERSION,
            "benchmarks": [
                {
                    "id": "b-late", "platform": "douyin",
                    "profileUrl": "https://www.douyin.com/user/MS4wLj/?from_tab_name=main",
                    "name": "露营老王", "why": "同赛道",
                    "createdAt": "2026-11-20T00:00:00.000Z", "source": "agent",
                },
                {
                    "id": "b-early", "platform": "douyin",
                    "profileUrl": "https://douyin.com/user/MS4wLj",
                    "evidence": "2026-11-10 公开页读到 38.2w 粉",
                    "createdAt": "2026-11-10T00:00:00.000Z", "source": "user",
                },
                {
                    "id": "b-other", "platform": "douyin",
                    "profileUrl": "https://www.douyin.com/user/OTHER",
                    "name": "另一个号",
                    "createdAt": "2026-11-01T00:00:00.000Z",
                },
            ],
        })
        .to_string();
        fs::write(ops_dir.join("state.json"), raw).expect("write");

        let state = read_state(&ws).expect("老台账不能因为去重规则而读不出来");
        assert_eq!(state.benchmarks.len(), 2, "重复的两条要合成一条");

        let merged = state
            .benchmarks
            .iter()
            .find(|b| b.profile_url.contains("MS4wLj"))
            .expect("合并后的那条还在");
        assert_eq!(merged.id, "b-early", "留 createdAt 最早的那条");
        assert_eq!(merged.name, "露营老王", "空字段要从被删的那条补上");
        assert_eq!(merged.why, "同赛道");
        assert!(merged.evidence.contains("38.2w"));
        assert_eq!(
            merged.source,
            OpsBenchmarkSource::User,
            "只要有一条是人给的，就算人给的"
        );
        assert_eq!(
            merged.profile_url, "https://douyin.com/user/MS4wLj",
            "顺手拉齐成规范形态"
        );

        // 结果必须落盘 —— 只在内存里合，面板下次打开还是三条。
        let on_disk = fs::read_to_string(ops_dir.join("state.json")).expect("read back");
        assert!(
            !on_disk.contains("b-late"),
            "被合并掉的记录要从磁盘上消失: {}",
            on_disk
        );
        assert!(on_disk.contains("b-early"));
        assert!(on_disk.contains("MS4wLj"));
        let _ = fs::remove_dir_all(&ws);
    }

    /// 老台账里没有 `basis` / `commentSample` 这两个键 —— 加字段不能把老
    /// 工作区读成坏掉。
    #[test]
    fn records_written_before_the_evidence_fields_still_load() {
        let ws = make_test_workspace("ops-evidence-legacy");
        let ops_dir = ws.join("ops");
        fs::create_dir_all(&ops_dir).expect("mkdir");
        let raw = serde_json::json!({
            "version": OPS_STATE_VERSION,
            "rules": [
                {
                    "id": "rule-1",
                    "name": "标题里写清数字",
                    "rule": "封面写清数字的笔记点击率更高",
                    "source": "reflection",
                    "status": "active",
                    "confidence": 0.6,
                    "createdAt": "2026-11-12T00:00:00.000Z",
                    "updatedAt": "2026-11-12T00:00:00.000Z",
                },
            ],
            "reviews": [
                {
                    "id": "review-1",
                    "assetId": "asset-1",
                    "platform": "douyin",
                    "publishedAt": "2026-11-12T00:00:00.000Z",
                    "metrics": { "views": 1200 },
                    "createdAt": "2026-11-12T00:00:00.000Z",
                    "updatedAt": "2026-11-12T00:00:00.000Z",
                },
            ],
        })
        .to_string();
        fs::write(ops_dir.join("state.json"), raw).expect("write");

        let state = read_state(&ws).expect("老台账必须读得出来");

        // 旧规则不该被补上证据 —— 补上就是把「没查过」显示成「核实过」。
        assert_eq!(state.rules[0].basis, OpsRuleBasis::Unresolved);
        // 旧复盘没有留样，就是没有，不能凭空造一句。
        assert_eq!(state.reviews[0].comment_sample, "");
        let _ = fs::remove_dir_all(&ws);
    }

    /// 规则的样本量与缺口要能整条存下来。
    ///
    /// 样本量是 `confidence` 的分母；缺口是下一轮要补的欠账 —— 只留一两条
    /// 「还缺什么」就变成半句话，欠账还是欠账，只是没人知道欠的是哪一块。
    #[test]
    fn rule_sample_count_and_gaps_round_trip() {
        let ws = make_test_workspace("ops-rule-sample");
        let (state, id) = upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Rule,
                fields: serde_json::json!({
                    "name": "开头 3 秒给数字",
                    "rule": "标题 / 前 3 秒抛出具体数字，比抽象描述起量明显",
                    "confidence": 0.4,
                    "sampledCount": 3,
                    "gaps": ["只有 3 条样本，没有跨平台对照", "评论只读到前 20 条"]
                })
                .as_object()
                .cloned()
                .expect("object"),
            },
        )
        .expect("upsert");

        assert_eq!(state.rules[0].sampled_count, Some(3));
        assert_eq!(state.rules[0].gaps.len(), 2);
        assert_eq!(state.rules[0].gaps[0], "只有 3 条样本，没有跨平台对照");

        // 补缺口是**替换**整份列表，不是追加：补丁说的是「我看到的就是全部」。
        let (state, _) = upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Rule,
                fields: serde_json::json!({ "id": id, "gaps": ["只欠同题材对照组"] })
                    .as_object()
                    .cloned()
                    .expect("object"),
            },
        )
        .expect("update");

        assert_eq!(state.rules[0].gaps, vec!["只欠同题材对照组".to_string()]);
        assert_eq!(
            state.rules[0].sampled_count,
            Some(3),
            "只改缺口不该动样本量"
        );
        let _ = fs::remove_dir_all(&ws);
    }

    /// 竞品拆解得来的规则走 `source: "benchmark"`。
    ///
    /// 这一档存在的理由是**权重不同**：它描述的是对手在做什么，不是我们该照抄的。
    /// 枚举加了一档，但写路径也必须认它 —— 枚举认了、写路径不认的话，Agent 拆完
    /// 对标想落库时会被 store 挡回来，而台账里那条结论就没了。
    #[test]
    fn rule_source_benchmark_round_trips() {
        let ws = make_test_workspace("ops-rule-benchmark-source");
        let (state, _id) = upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Rule,
                fields: serde_json::json!({
                    "name": "对标@露营老张 爆款集中在装备对比",
                    "rule": "他的 4 篇爆款里 3 篇是两款装备的对比实测",
                    "source": "benchmark",
                    "confidence": 0.6,
                    "sampledCount": 12
                })
                .as_object()
                .cloned()
                .expect("object"),
            },
        )
        .expect("upsert");

        assert_eq!(state.rules[0].source, OpsRuleSource::Benchmark);

        // 落盘形态是小写字符串 —— 前端读的就是这个形态。
        let reread = read_state(&ws).expect("read");
        assert_eq!(
            reread.rules[0].source,
            OpsRuleSource::Benchmark,
            "写进去再读出来得还是 benchmark"
        );
        let raw = serde_json::to_value(&reread.rules[0].source).expect("serialize");
        assert_eq!(raw, serde_json::json!("benchmark"));

        let _ = fs::remove_dir_all(&ws);
    }

    /// 老台账的规则没有样本量与缺口 —— 升级不能让它解析失败，
    /// 也不能凭空补出「样本量 0」或「什么都不缺」。
    #[test]
    fn rules_written_before_the_sample_fields_still_load() {
        let ws = make_test_workspace("ops-rule-legacy");
        let ops_dir = ws.join("ops");
        fs::create_dir_all(&ops_dir).expect("mkdir");
        let raw = serde_json::json!({
            "version": OPS_STATE_VERSION,
            "rules": [
                {
                    "id": "rule-1",
                    "name": "标题里写清数字",
                    "rule": "封面写清数字的笔记点击率更高",
                    "source": "reflection",
                    "status": "active",
                    "confidence": 0.6,
                    "createdAt": "2026-11-12T00:00:00.000Z",
                },
            ],
            "reviews": [],
        })
        .to_string();
        fs::write(ops_dir.join("state.json"), raw).expect("write");

        let state = read_state(&ws).expect("老台账必须读得出来");
        assert_eq!(state.rules[0].sampled_count, None);
        assert_eq!(
            state.rules[0].sampled_at, None,
            "老台账没有采样时刻，不能凭空补一个"
        );
        assert!(state.rules[0].gaps.is_empty());
        let _ = fs::remove_dir_all(&ws);
    }

    /// 采样时刻要能整条存下来，并且**只改别的字段时不能被冲掉**。
    ///
    /// 时刻是结论的「保鲜期起点」：下一轮重新采样会更新它，中途改个置信度
    /// 不该把它抹掉——抹掉等于把这条结论变成「不知道多久前的观察」。
    #[test]
    fn rule_sampled_at_round_trip() {
        let ws = make_test_workspace("ops-rule-sampled-at");
        let (state, id) = upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Rule,
                fields: serde_json::json!({
                    "name": "开头 3 秒给数字",
                    "rule": "前 3 秒抛出具体数字，比抽象描述起量明显",
                    "confidence": 0.4,
                    "sampledCount": 3,
                    "sampledAt": "2026-11-12T09:30:00.000Z"
                })
                .as_object()
                .cloned()
                .expect("object"),
            },
        )
        .expect("upsert");

        assert_eq!(
            state.rules[0].sampled_at.as_deref(),
            Some("2026-11-12T09:30:00.000Z")
        );

        let (state, _) = upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Rule,
                fields: serde_json::json!({ "id": id, "confidence": 0.6 })
                    .as_object()
                    .cloned()
                    .expect("object"),
            },
        )
        .expect("update");

        assert_eq!(
            state.rules[0].sampled_at.as_deref(),
            Some("2026-11-12T09:30:00.000Z"),
            "只改置信度不该动采样时刻"
        );
        let _ = fs::remove_dir_all(&ws);
    }

    fn material_patch(fields: serde_json::Value) -> OpsUpsert {
        OpsUpsert {
            kind: OpsItemKind::Material,
            fields: fields.as_object().cloned().expect("object"),
        }
    }

    /// 同一个路径重复登记只合并成一条：上传流程按文件建记录，人再点一次不
    /// 该在台账里出现两条指向同一张图的记录。
    #[test]
    fn material_upsert_merges_the_same_path() {
        let ws = make_test_workspace("ops-material-key");
        let (state, first) = upsert_item(
            &ws,
            material_patch(serde_json::json!({
                "path": "ops/materials/1.jpg",
                "note": "折叠桌正面",
            })),
        )
        .expect("first");
        assert!(first.starts_with("material-"), "id 应当带类型前缀: {}", first);
        assert_eq!(state.materials[0].file_name, "1.jpg", "文件名从路径末段推");

        let (state, second) = upsert_item(
            &ws,
            material_patch(serde_json::json!({
                "path": "ops/materials/1.jpg",
                "note": "折叠桌正面，主图用这张",
            })),
        )
        .expect("second");

        assert_eq!(first, second, "同一个路径必须复用同一条物料");
        assert_eq!(state.materials.len(), 1);
        assert_eq!(state.materials[0].note, "折叠桌正面，主图用这张");
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn material_without_path_is_rejected() {
        let ws = make_test_workspace("ops-material-no-path");
        let err = upsert_item(&ws, material_patch(serde_json::json!({ "note": "随便什么" })))
            .expect_err("must reject");
        assert!(err.contains("path"), "错误要说清缺什么: {}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    /// 描述的作者由**写入门**决定，不由载荷自称。
    ///
    /// 这条不变量撑起整个分层：Agent 扫出来的描述必须留在 `agent` 档，否则
    /// 下一轮它读不出哪些是自己猜的，会拿推测当事实写脚本。
    #[test]
    fn material_note_source_follows_the_write_door() {
        let ws = make_test_workspace("ops-material-note-source");

        // 人写 → user。
        let (state, id) = upsert_item_by(
            &ws,
            material_patch(serde_json::json!({ "path": "ops/materials/a.jpg", "note": "产品图" })),
            OpsActor::User,
        )
        .expect("user write");
        assert_eq!(state.materials[0].note_source, Some(OpsActor::User));

        // Agent 原样重传同一个描述 → 作者不变（那不算它改的）。
        let (state, _) = upsert_item_by(
            &ws,
            material_patch(serde_json::json!({ "id": id, "note": "产品图" })),
            OpsActor::Agent,
        )
        .expect("agent no-op");
        assert_eq!(
            state.materials[0].note_source,
            Some(OpsActor::User),
            "没改内容不该抢走作者"
        );

        // Agent 改写 → 降级成 agent。最后一次写的是它。
        let (state, _) = upsert_item_by(
            &ws,
            material_patch(serde_json::json!({ "id": id, "note": "大概是产品图" })),
            OpsActor::Agent,
        )
        .expect("agent rewrite");
        assert_eq!(state.materials[0].note_source, Some(OpsActor::Agent));

        // 人再改写 → 升回 user。
        let (state, _) = upsert_item_by(
            &ws,
            material_patch(serde_json::json!({ "id": id, "note": "折叠桌正面产品图" })),
            OpsActor::User,
        )
        .expect("user rewrite");
        assert_eq!(state.materials[0].note_source, Some(OpsActor::User));

        // 清空描述 → 没有作者。空描述是「没人说过」，不是「Agent 说过空话」。
        let (state, _) = upsert_item_by(
            &ws,
            material_patch(serde_json::json!({ "id": id, "note": "" })),
            OpsActor::Agent,
        )
        .expect("clear");
        assert_eq!(state.materials[0].note_source, None);

        let _ = fs::remove_dir_all(&ws);
    }

    /// 物料没有状态机：传状态字段不该写进去，也不该报错（老调用方还在传）。
    #[test]
    fn material_has_no_status() {
        let ws = make_test_workspace("ops-material-no-status");
        let (state, _) = upsert_item(
            &ws,
            material_patch(serde_json::json!({
                "path": "ops/materials/a.jpg",
                "status": "ready",
            })),
        )
        .expect("upsert");
        let raw = serde_json::to_value(&state.materials[0]).expect("serialize");
        assert!(
            raw.get("status").is_none(),
            "物料不该有 status 字段: {}",
            raw
        );
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn duplicate_material_path_in_state_file_is_rejected() {
        let ws = make_test_workspace("ops-material-dup");
        let ops_dir = ws.join("ops");
        fs::create_dir_all(&ops_dir).expect("mkdir");
        let raw = serde_json::json!({
            "version": OPS_STATE_VERSION,
            "materials": [
                { "id": "m1", "path": "ops/materials/a.jpg" },
                { "id": "m2", "path": "ops/materials/a.jpg" },
            ],
        })
        .to_string();
        fs::write(ops_dir.join("state.json"), raw).expect("write");

        let err = read_state(&ws).expect_err("must reject");
        assert!(err.contains("Duplicate material"), "错误要说清是重复: {}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    fn sku_patch(fields: serde_json::Value) -> OpsUpsert {
        OpsUpsert {
            kind: OpsItemKind::Sku,
            fields: fields.as_object().cloned().expect("object"),
        }
    }

    /// 同一个名称的 SKU 只合并成一条；图片和文本可以多条，顺序保留。
    #[test]
    fn sku_upsert_merges_by_name_and_keeps_multiple_images_and_texts() {
        let ws = make_test_workspace("ops-sku-key");
        let (state, first) = upsert_item(
            &ws,
            sku_patch(serde_json::json!({
                "name": "折叠桌-胡桃木",
                "images": ["ops/materials/a.jpg", " ops/materials/b.jpg ", "ops/materials/a.jpg"],
                "textFiles": ["ops/materials/spec.md", " ops/materials/spec.md "],
                "texts": ["尺寸 120×60", "承重 50kg"],
            })),
        )
        .expect("first");
        assert!(first.starts_with("sku-"), "id 应当带类型前缀: {}", first);
        let sku = &state.skus[0];
        assert_eq!(sku.images, vec!["ops/materials/a.jpg", "ops/materials/b.jpg"]);
        assert_eq!(sku.text_files, vec!["ops/materials/spec.md"]);
        assert_eq!(sku.texts, vec!["尺寸 120×60", "承重 50kg"]);

        let (state, second) = upsert_item(
            &ws,
            sku_patch(serde_json::json!({
                "name": "折叠桌-胡桃木",
                "texts": ["尺寸 120×60", "承重 50kg", "包邮"],
            })),
        )
        .expect("second");
        assert_eq!(first, second, "同一个名称必须复用同一条 SKU");
        assert_eq!(state.skus.len(), 1);
        assert_eq!(state.skus[0].images.len(), 2, "只改文本不该冲掉图片");
        assert_eq!(state.skus[0].text_files.len(), 1, "只改文本不该冲掉文本文件");
        assert_eq!(state.skus[0].texts.len(), 3);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn sku_rejects_missing_name_and_image_claimed_by_another_sku() {
        let ws = make_test_workspace("ops-sku-conflict");
        let err = upsert_item(&ws, sku_patch(serde_json::json!({ "images": [] })))
            .expect_err("must reject");
        assert!(err.contains("name"), "错误要说清缺什么: {}", err);

        upsert_item(
            &ws,
            sku_patch(serde_json::json!({
                "name": "A",
                "images": ["ops/materials/a.jpg"],
            })),
        )
        .expect("create A");
        let err = upsert_item(
            &ws,
            sku_patch(serde_json::json!({
                "name": "B",
                "images": ["ops/materials/a.jpg"],
            })),
        )
        .expect_err("must reject shared image");
        assert!(err.contains("already belongs"), "错误要说清冲突: {}", err);

        let err = upsert_item(
            &ws,
            sku_patch(serde_json::json!({ "name": "A" })),
        );
        // 同名更新走合并，不重复建一条。
        assert!(err.is_ok());
        let state = read_state(&ws).expect("read");
        assert_eq!(state.skus.len(), 1);
        let _ = fs::remove_dir_all(&ws);
    }

    /// 删 SKU 只是拆掉分组，不删盘上的物料文件（material 记录也保留）。
    #[test]
    fn deleting_sku_keeps_materials() {
        let ws = make_test_workspace("ops-sku-delete");
        upsert_item(
            &ws,
            material_patch(serde_json::json!({ "path": "ops/materials/a.jpg", "note": "主图" })),
        )
        .expect("material");
        let (_, sku_id) = upsert_item(
            &ws,
            sku_patch(serde_json::json!({
                "name": "A",
                "images": ["ops/materials/a.jpg"],
                "texts": ["卖点"],
            })),
        )
        .expect("sku");

        let state = delete_item(&ws, OpsItemKind::Sku, &sku_id).expect("delete");
        assert!(state.skus.is_empty());
        assert_eq!(state.materials.len(), 1);
        assert_eq!(state.materials[0].note, "主图");
        let _ = fs::remove_dir_all(&ws);
    }

    /// 拼错的性质必须报错，不能静默落成默认值 —— 默认值是「未定」，
    /// 而 Agent 拼错时以为自己标的是「已核实」。
    #[test]
    fn an_unknown_evidence_kind_is_rejected() {
        let ws = make_test_workspace("ops-evidence-bad-basis");
        let err = upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Rule,
                fields: serde_json::json!({
                    "name": "标题里写清数字",
                    "rule": "封面写清数字的笔记点击率更高",
                    "basis": "verifiedd",
                })
                .as_object()
                .cloned()
                .expect("object"),
            },
        )
        .expect_err("must reject");
        // serde 的报错要说清：写错了什么，以及该写什么。
        assert!(err.contains("verifiedd"), "错误要点名写错的值: {}", err);
        assert!(err.contains("author_report"), "错误要列出可选值: {}", err);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn gc_removes_expired_ref_dirs_only() {
        // 拆解产物按 7 天兜底清理。测三件事：过期的删、没过期的不动、
        // symlink 不跟随。cutoff 由测试给，所以不用改文件 mtime。
        let ws = make_test_workspace("ops_gc");
        let refs = ws.join("ops").join("refs");
        let benchv = ws.join("hamuna_files").join("temp").join("benchv");
        fs::create_dir_all(refs.join("douyin-123")).unwrap();
        fs::write(refs.join("douyin-123").join("timeline.md"), "x").unwrap();
        fs::create_dir_all(&benchv).unwrap();
        fs::write(benchv.join("raw.mp4"), "x").unwrap();

        // cutoff 在未来：所有条目都算过期。
        gc_benchmark_refs_before(&ws, SystemTime::now() + Duration::from_secs(60));
        assert!(!refs.join("douyin-123").exists(), "过期拆解包应被删掉");
        assert!(!benchv.join("raw.mp4").exists(), "过期原片应被删掉");
        // 两处父目录本身留着：下次拆解还要往这里写。
        assert!(refs.exists());
        assert!(benchv.exists());

        // cutoff 在过去：全都不该动。
        fs::create_dir_all(refs.join("douyin-456")).unwrap();
        gc_benchmark_refs_before(&ws, SystemTime::now() - Duration::from_secs(60));
        assert!(refs.join("douyin-456").exists(), "没过期的不能删");

        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn gc_skips_symlinks() {
        // 跟随链接删除会把工作区外的东西删掉，所以 symlink 一律跳过。
        #[cfg(unix)]
        {
            let ws = make_test_workspace("ops_gc_symlink");
            let refs = ws.join("ops").join("refs");
            fs::create_dir_all(&refs).unwrap();
            let outside = ws.join("outside");
            fs::create_dir_all(&outside).unwrap();
            std::os::unix::fs::symlink(&outside, refs.join("evil-link")).unwrap();

            gc_benchmark_refs_before(&ws, SystemTime::now() + Duration::from_secs(60));
            assert!(refs.join("evil-link").exists(), "symlink 本身不该被删");
            assert!(outside.exists(), "symlink 指向的目录绝不能被删");

            let _ = fs::remove_dir_all(&ws);
        }
    }

    /// 把 fixture 里的 `{{now}}` / `{{now-10m}}` / `{{now+10m}}` / `{{now-25h}}`
    /// 替换成带 +08:00 的 ISO 时间 —— 与 vitest 侧 `sino-selfcheck.unit.test.ts` 同规则。
    fn resolve_fixture_times(value: &mut Value, now: i64) {
        match value {
            Value::String(text) => {
                let Some(rest) = text.strip_prefix("{{now").and_then(|r| r.strip_suffix("}}")) else {
                    return;
                };
                let offset_ms = if rest.is_empty() {
                    0
                } else {
                    let sign = if rest.starts_with('-') { -1 } else { 1 };
                    let body = &rest[1..];
                    let unit = body.chars().last().expect("unit");
                    let amount: i64 = body[..body.len() - 1].parse().expect("amount");
                    sign * amount * if unit == 'h' { 3_600_000 } else { 60_000 }
                };
                let tz = chrono::FixedOffset::east_opt(8 * 3600).expect("tz");
                let dt = chrono::DateTime::<chrono::Utc>::from_timestamp_millis(now + offset_ms)
                    .expect("timestamp")
                    .with_timezone(&tz);
                *text = dt.to_rfc3339_opts(chrono::SecondsFormat::Millis, false);
            }
            Value::Array(items) => {
                for item in items {
                    resolve_fixture_times(item, now);
                }
            }
            Value::Object(map) => {
                for item in map.values_mut() {
                    resolve_fixture_times(item, now);
                }
            }
            _ => {}
        }
    }

    /// 跨语言 cross-check：共享 fixture 同时喂给 `selfcheck.mjs`（vitest）与这里。
    /// 只改一边的规则会让其中一边红。
    #[test]
    fn selfcheck_rules_match_the_shared_script_fixtures() {
        let raw = include_str!("../../scripts/fixtures/sino-selfcheck/cases.json");
        let fixture: Value = serde_json::from_str(raw).expect("fixture json");
        let now = now_ms();
        let mut checked = 0;
        for (section, stage) in [
            ("topic", "topic"),
            ("producePlan", "plan"),
            ("produceReady", "ready"),
        ] {
            let cases = fixture
                .get(section)
                .and_then(|v| v.as_array())
                .expect("fixture section");
            for case in cases {
                let name = case.get("name").and_then(|v| v.as_str()).unwrap_or("?");
                let expected = case
                    .get("expectedOk")
                    .and_then(|v| v.as_bool())
                    .expect("expectedOk");
                let payload_key = if section == "topic" { "record" } else { "plan" };
                let mut payload = case
                    .get(payload_key)
                    .cloned()
                    .expect("fixture payload");
                resolve_fixture_times(&mut payload, now);
                let problems = if section == "topic" {
                    validate_topic_selfcheck(&payload, None, now)
                } else {
                    validate_produce_selfcheck(&payload, stage, now)
                };
                assert_eq!(
                    problems.is_empty(),
                    expected,
                    "[{section}] {name}: {problems:?}"
                );
                checked += 1;
            }
        }
        assert!(checked >= 30, "fixture 是不是被截断了：{checked}");
    }

    #[test]
    fn content_types_gate_active_direction_and_agent_topic_genre() {
        let ws = make_test_workspace("ops-content-types-g183");

        // draft 允许暂缺 contentTypes。
        upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Direction,
                fields: direction("douyin", "露营装备"),
            },
        )
        .expect("draft without contentTypes ok");

        // draft 直接转 active 缺 contentTypes → 拒，错误里带 --content-types 指引。
        let err = upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Direction,
                fields: serde_json::json!({ "platform": "douyin", "status": "active" })
                    .as_object()
                    .unwrap()
                    .clone(),
            },
        )
        .expect_err("active without contentTypes must fail");
        assert!(err.contains("--content-types"), "错误信息: {err}");

        // 去重 + 最多 4 个 + 非法 slug 被拒。
        let (state, _) = upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Direction,
                fields: serde_json::json!({
                    "platform": "douyin",
                    "contentTypes": ["review_compare", "oral_explainer", "review_compare"],
                    "status": "active"
                })
                .as_object()
                .unwrap()
                .clone(),
            },
        )
        .expect("dedup contentTypes and activate");
        assert_eq!(state.directions[0].content_types, vec![
            OpsContentType::ReviewCompare,
            OpsContentType::OralExplainer,
        ]);
        assert!(upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Direction,
                fields: serde_json::json!({ "platform": "douyin", "contentTypes": ["not-a-genre"] })
                    .as_object()
                    .unwrap()
                    .clone(),
            },
        )
        .is_err(), "非法体裁 slug 必须被拒");
        assert!(upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Direction,
                fields: serde_json::json!({ "platform": "douyin", "contentTypes": [] })
                    .as_object()
                    .unwrap()
                    .clone(),
            },
        )
        .is_err(), "active 方向清空 contentTypes 必须被拒");

        // proposal 带 contentTypes，采纳后生效并转 active。
        upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Direction,
                fields: serde_json::json!({ "platform": "bilibili", "brief": "数码测评" })
                    .as_object()
                    .unwrap()
                    .clone(),
            },
        )
        .unwrap();
        upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Direction,
                fields: serde_json::json!({
                    "platform": "bilibili",
                    "proposal": { "contentTypes": ["review_compare", "avoid_pitfalls"], "rationale": "按数据" }
                })
                .as_object()
                .unwrap()
                .clone(),
            },
        )
        .unwrap();
        let (state, _) = upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Direction,
                fields: serde_json::json!({ "platform": "bilibili", "acceptProposal": true })
                    .as_object()
                    .unwrap()
                    .clone(),
            },
        )
        .expect("accept proposal with contentTypes");
        let bili = state.directions.iter().find(|d| d.platform == "bilibili").unwrap();
        assert_eq!(bili.content_types.len(), 2);
        assert!(matches!(bili.status, OpsDirectionStatus::Active));

        // Agent 新建选题：缺 contentType 拒；不在方向偏好内拒；命中放行；更新老选题改状态不追溯。
        let mk_topic = |extra: serde_json::Value| {
            let mut f = serde_json::json!({
                "title": "选题",
                "platform": "douyin",
                "angle": "角度",
                "selfcheckFile": seed_topic_check(&ws, "g183-topic", "douyin"),
            })
            .as_object()
            .unwrap()
            .clone();
            f.extend(extra.as_object().unwrap().clone());
            OpsUpsert { kind: OpsItemKind::Topic, fields: f }
        };
        let err = upsert_item(&ws, mk_topic(serde_json::json!({}))).expect_err("missing genre");
        assert!(err.contains("topic.contentType"), "错误信息: {err}");
        let err = upsert_item(&ws, mk_topic(serde_json::json!({ "contentType": "tutorial" })))
            .expect_err("genre outside preference");
        assert!(err.contains("contentTypes"), "错误信息: {err}");
        let (state, id) = upsert_item(
            &ws,
            mk_topic(serde_json::json!({ "contentType": "review_compare" })),
        )
        .expect("allowed genre");
        // 之后方向偏好被收窄到 tutorial，该选题只改 status 不被追溯拦死。
        upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Direction,
                fields: serde_json::json!({ "platform": "douyin", "contentTypes": ["tutorial"] })
                    .as_object()
                    .unwrap()
                    .clone(),
            },
        )
        .unwrap();
        upsert_item(
            &ws,
            OpsUpsert {
                kind: OpsItemKind::Topic,
                fields: serde_json::json!({ "id": id, "status": "planned" })
                    .as_object()
                    .unwrap()
                    .clone(),
            },
        )
        .expect("legacy topic status update not retroactively blocked");
        let _ = state;
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn agent_topic_create_requires_a_passing_selfcheck_file() {
        let ws = make_test_workspace("ops-topic-selfcheck-door");
        let mut item = topic("t1");
        item.content_type = Some(OpsContentType::OralExplainer);

        // 不带 --selfcheck-file：拒，台账不留痕。
        let err = upsert_item(&ws, upsert(OpsItemKind::Topic, &item))
            .expect_err("Agent 新建选题必须带自检文件");
        assert!(err.contains("--selfcheck-file"), "错误信息: {err}");
        assert!(read_state(&ws).expect("read").topics.is_empty());

        // 文件里 verdict = fail：拒。
        let dir = ws.join("ops/topics");
        fs::create_dir_all(&dir).expect("mkdir");
        let mut failing = valid_topic_check("douyin");
        failing["verdict"] = serde_json::json!("fail");
        fs::write(
            dir.join("fail.check.json"),
            serde_json::to_string(&failing).expect("json"),
        )
        .expect("write");
        let mut with_fail = upsert(OpsItemKind::Topic, &item);
        with_fail.fields.insert(
            "selfcheckFile".to_string(),
            serde_json::json!("ops/topics/fail.check.json"),
        );
        let err = upsert_item(&ws, with_fail).expect_err("fail 结论必须被拦");
        assert!(err.contains("self-check failed"), "错误信息: {err}");

        // 同质取证没覆盖目标发布平台：拒。
        fs::write(
            dir.join("mismatch.check.json"),
            serde_json::to_string(&valid_topic_check("xiaohongshu")).expect("json"),
        )
        .expect("write");
        let mut with_mismatch = upsert(OpsItemKind::Topic, &item);
        with_mismatch.fields.insert(
            "selfcheckFile".to_string(),
            serde_json::json!("ops/topics/mismatch.check.json"),
        );
        let err = upsert_item(&ws, with_mismatch).expect_err("平台不匹配必须被拦");
        assert!(err.contains("目标发布平台"), "错误信息: {err}");

        // 文件不在 ops/topics/ 下：拒（取证留在工作区目录里）。
        fs::write(
            ws.join("ops/stray.check.json"),
            serde_json::to_string(&valid_topic_check("douyin")).expect("json"),
        )
        .expect("write");
        let mut with_stray = upsert(OpsItemKind::Topic, &item);
        with_stray.fields.insert(
            "selfcheckFile".to_string(),
            serde_json::json!("ops/stray.check.json"),
        );
        let err = upsert_item(&ws, with_stray).expect_err("目录外的 check 必须被拒");
        assert!(err.contains("ops/topics"), "错误信息: {err}");

        // 合法 check：放行。
        let rel = seed_topic_check(&ws, "t1", "douyin");
        let mut ok = upsert(OpsItemKind::Topic, &item);
        ok.fields
            .insert("selfcheckFile".to_string(), serde_json::json!(rel));
        let (state, id) = upsert_item(&ws, ok).expect("合法自检应放行");
        assert_eq!(id, "t1");
        assert_eq!(state.topics.len(), 1);

        // 更新已有选题（Agent，不带 selfcheckFile）不重验。
        item.status = OpsTopicStatus::Planned;
        let (state, _) = upsert_item(&ws, upsert(OpsItemKind::Topic, &item))
            .expect("更新已有选题不重验");
        assert_eq!(state.topics[0].status, OpsTopicStatus::Planned);

        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn user_can_create_a_topic_without_a_selfcheck_file() {
        let ws = make_test_workspace("ops-topic-selfcheck-user");
        let (state, id) = upsert_item_by(
            &ws,
            upsert(OpsItemKind::Topic, &topic("u1")),
            OpsActor::User,
        )
        .expect("人不需要自检文件");
        assert_eq!(id, "u1");
        assert_eq!(state.topics.len(), 1);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn agent_asset_ready_requires_a_passing_plan_selfcheck() {
        let ws = make_test_workspace("ops-asset-selfcheck-door");
        let mut a = asset("a1");
        a.prediction = "说中折叠桌痛点".to_string();
        a.status = OpsAssetStatus::Ready;

        // 没有 plan.json：拒。
        let err = upsert_item(&ws, upsert(OpsItemKind::Asset, &a)).expect_err("缺 plan.json 必须被拦");
        assert!(err.contains("plan.json"), "错误信息: {err}");

        // plan.json 里自检结论不全：拒。
        let dir = ws.join("ops/assets");
        fs::create_dir_all(&dir).expect("mkdir");
        fs::write(dir.join("a1.plan.json"), "{\"selfCheck\":{}}").expect("write");
        let err = upsert_item(&ws, upsert(OpsItemKind::Asset, &a)).expect_err("自检不全必须被拦");
        assert!(err.contains("self-check (ready) failed"), "错误信息: {err}");

        // 结论齐全：放行。
        seed_ready_plan(&ws, "a1");
        let (state, _) = upsert_item(&ws, upsert(OpsItemKind::Asset, &a)).expect("合法结论应放行");
        assert_eq!(state.assets[0].status, OpsAssetStatus::Ready);

        // 已 ready 之后再编辑（哪怕 plan 文件被删了）不重验。
        fs::remove_file(dir.join("a1.plan.json")).expect("remove plan");
        let patch = serde_json::json!({ "kind": "asset", "id": "a1", "progress": 50 });
        let upsert_patch: OpsUpsert = serde_json::from_value(patch).expect("deserialize");
        let (state, _) = upsert_item(&ws, upsert_patch).expect("已 ready 后的编辑不重验");
        assert_eq!(state.assets[0].progress, 50);

        // 人那扇门豁免。
        let mut u = asset("u-asset");
        u.prediction = "押注".to_string();
        u.status = OpsAssetStatus::Ready;
        upsert_item_by(&ws, upsert(OpsItemKind::Asset, &u), OpsActor::User)
            .expect("人置 ready 不需要 plan 自检");

        let _ = fs::remove_dir_all(&ws);
    }
}

#[cfg(test)]
mod parity_tests {
    use super::*;

    const TS_OPS: &str = include_str!("../../src/shared/ops.ts");
    const TS_PLATFORMS: &str = include_str!("../../src/shared/socialPlatforms.ts");

    /// 取 TS 里 `const NAME: readonly ... = [...];` 那一段的字面量。
    ///
    /// 找的是**声明**，不是第一个出现：同名常量常常先在别处被引用
    /// （`isOneOf(value, OPS_DIRECTION_STATUSES)` 就排在声明前面），命中引用
    /// 会把「字面量」截成一句函数调用，断言随之永远失败——方向状态那条
    /// parity 测试已经这么红了一段时间。
    fn ts_array_literal(source: &str, name: &str) -> String {
        let decl = format!("export const {}:", name);
        let idx = source
            .find(decl.as_str())
            .unwrap_or_else(|| panic!("TS 契约里找不到 {}", name));
        let rest = &source[idx..];
        let end = rest.find(';').unwrap_or(rest.len());
        rest[..end].to_string()
    }

    fn assert_ts_array_has(source: &str, name: &str, value: &str) {
        let literal = ts_array_literal(source, name);
        assert!(
            literal.contains(&format!("'{}'", value)),
            "Rust 侧有 '{}'，但 TS 的 {} 里没有——两侧枚举漂移了",
            value,
            name
        );
    }

    #[test]
    fn topic_status_values_exist_in_ts_contract() {
        for value in ["idea", "planned", "produced", "dropped"] {
            assert_ts_array_has(TS_OPS, "OPS_TOPIC_STATUSES", value);
        }
    }

    #[test]
    fn topic_source_values_exist_in_ts_contract() {
        for value in ["hotspot", "benchmark", "manual", "reflection"] {
            assert_ts_array_has(TS_OPS, "OPS_TOPIC_SOURCES", value);
        }
    }

    #[test]
    fn source_ref_kind_values_exist_in_ts_contract() {
        for value in ["work", "profile", "other"] {
            assert_ts_array_has(TS_OPS, "OPS_SOURCE_REF_KINDS", value);
        }
    }

    /// 形态 / 画幅：拿 Rust 的全集去对账 TS 的数组，而不是抄一份字符串再对——
    /// 抄的那份会跟 Rust 一起漂移，两边都"对"但对的是不同的东西。
    #[test]
    fn content_form_values_exist_in_ts_contract() {
        for form in OPS_CONTENT_FORMS {
            assert_ts_array_has(TS_OPS, "OPS_CONTENT_FORMS", form.as_str());
        }
    }

    #[test]
    fn aspect_values_exist_in_ts_contract() {
        for aspect in OPS_ASPECTS {
            assert_ts_array_has(TS_OPS, "OPS_ASPECTS", aspect.as_str());
        }
    }

    #[test]
    fn asset_status_values_exist_in_ts_contract() {
        for value in ["draft", "ready", "in_draft_box", "published", "unverified", "failed"] {
            assert_ts_array_has(TS_OPS, "OPS_ASSET_STATUSES", value);
        }
    }

    #[test]
    fn rule_status_and_source_values_exist_in_ts_contract() {
        for value in ["proposed", "active"] {
            assert_ts_array_has(TS_OPS, "OPS_RULE_STATUSES", value);
        }
        for value in ["reflection", "manual", "dialog", "benchmark"] {
            assert_ts_array_has(TS_OPS, "OPS_RULE_SOURCES", value);
        }
    }

    #[test]
    fn rule_basis_values_exist_in_ts_contract() {
        for value in ["verified", "author_report", "inference", "unresolved"] {
            assert_ts_array_has(TS_OPS, "OPS_RULE_BASES", value);
        }
    }

    #[test]
    fn direction_status_values_exist_in_ts_contract() {
        for value in ["draft", "active"] {
            assert_ts_array_has(TS_OPS, "OPS_DIRECTION_STATUSES", value);
        }
    }

    #[test]
    fn login_state_values_exist_in_ts_contract() {
        for value in ["unknown", "success", "expired"] {
            assert_ts_array_has(TS_OPS, "OPS_LOGIN_STATES", value);
        }
    }

    #[test]
    fn clue_intent_values_exist_in_ts_contract() {
        for value in ["price", "where", "howto", "topic", "other"] {
            assert_ts_array_has(TS_OPS, "OPS_CLUE_INTENTS", value);
        }
    }

    #[test]
    fn clue_status_values_exist_in_ts_contract() {
        for value in ["new", "qualified", "archived"] {
            assert_ts_array_has(TS_OPS, "OPS_CLUE_STATUSES", value);
        }
    }

    #[test]
    fn benchmark_source_values_exist_in_ts_contract() {
        for value in ["user", "agent"] {
            assert_ts_array_has(TS_OPS, "OPS_BENCHMARK_SOURCES", value);
        }
    }

    /// 台账记录类型的枚举两侧必须一致：Rust 多一种而 TS 没有，界面就写不出
    /// 那条记录（或反过来读出一个不认识的 kind）。
    #[test]
    fn item_kinds_exist_in_ts_contract() {
        for kind in [
            OpsItemKind::Topic,
            OpsItemKind::Asset,
            OpsItemKind::Review,
            OpsItemKind::Rule,
            OpsItemKind::Style,
            OpsItemKind::Direction,
            OpsItemKind::Account,
            OpsItemKind::Clue,
            OpsItemKind::Benchmark,
        ] {
            assert_ts_array_has(TS_OPS, "OPS_ITEM_KINDS", kind.as_str());
        }
    }

    #[test]
    fn platform_ids_exist_in_ts_registry() {
        for platform in OPS_PLATFORM_IDS {
            assert!(
                TS_PLATFORMS.contains(&format!("'{}'", platform)),
                "Rust 侧允许平台 '{}'，但 TS 平台注册表里没有",
                platform
            );
        }
    }

    #[test]
    fn state_version_matches_ts_contract() {
        assert!(
            TS_OPS.contains(&format!("OPS_STATE_VERSION = {}", OPS_STATE_VERSION)),
            "Rust 与 TS 的 state 版本号不一致"
        );
    }
}
