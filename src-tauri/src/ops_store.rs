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
use std::time::Duration;

use serde::{Deserialize, Serialize};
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

#[derive(Debug, Clone, Copy, PartialEq, Eq, Default, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OpsAssetStatus {
    #[default]
    Draft,
    Ready,
    Published,
    /// 已提交，但**没有平台侧证据**。只有回读到作品列表里的这一条，才升为
    /// `Published`。这个值存在的意义是不让「点过提交」冒充「发出去了」。
    Unverified,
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
}

impl OpsContentForm {
    pub fn as_str(&self) -> &'static str {
        match self {
            OpsContentForm::ImageText => "image_text",
            OpsContentForm::TextOnly => "text_only",
            OpsContentForm::ImageOnly => "image_only",
            OpsContentForm::VideoClip => "video_clip",
            OpsContentForm::VideoAigc => "video_aigc",
        }
    }
}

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
    #[serde(default)]
    pub tags: Vec<String>,
    #[serde(default)]
    pub status: OpsTopicStatus,
    #[serde(default)]
    pub source: OpsTopicSource,
    #[serde(default)]
    pub source_refs: Vec<String>,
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
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
}

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct OpsReviewMetrics {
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
}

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
    #[serde(default)]
    pub created_at: String,
    #[serde(default)]
    pub updated_at: String,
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
    /// 对标账号。天然键 `(platform, profile_url)`。
    #[serde(default)]
    pub benchmarks: Vec<OpsBenchmark>,
    /// 物料：工作区 `ops/materials/` 里的原始文件。天然键 `path`。
    ///
    /// 和 `assets` 是两件事 —— 见 [`OpsMaterial`] 的注释。
    #[serde(default)]
    pub materials: Vec<OpsMaterial>,
    #[serde(default)]
    pub style: Option<OpsStyle>,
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
            benchmarks: Vec::new(),
            materials: Vec::new(),
            style: None,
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
    Benchmark,
    Material,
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
            OpsItemKind::Benchmark => "benchmark",
            OpsItemKind::Material => "material",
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
    let merged = merge_duplicate_benchmarks(&mut state);
    validate_state(&state)?;
    Ok((state, merged))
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
    let OpsUpsert { kind, fields } = item;
    mutate_state(workspace_root, |state| match kind {
        OpsItemKind::Direction => upsert_direction(state, fields, actor),
        OpsItemKind::Account => upsert_account(state, fields),
        OpsItemKind::Topic => upsert_topic(state, fields, actor),
        OpsItemKind::Asset => upsert_asset(state, fields, actor),
        OpsItemKind::Review => upsert_review(state, fields),
        OpsItemKind::Rule => upsert_rule(state, fields),
        OpsItemKind::Style => upsert_style(state, fields),
        OpsItemKind::Clue => upsert_clue(state, fields),
        OpsItemKind::Benchmark => upsert_benchmark(state, fields),
        OpsItemKind::Material => upsert_material(state, fields, actor),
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

fn upsert_topic(
    state: &mut OpsState,
    patch: serde_json::Map<String, serde_json::Value>,
    actor: OpsActor,
) -> Result<String, String> {
    // **形态与画幅是授权凭据。** `form` 决定这一轮要不要调付费生成（图 / 视频），
    // 所以它必须由**人**写：只有人那扇门能定这一轮花不花钱。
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
        // 就是 —— 那一栏只能由人那扇门动。
        let form_changed = topic.form != existing.and_then(|old| old.form);
        let aspect_changed = topic.form_aspect != existing.and_then(|old| old.form_aspect);
        if form_changed || aspect_changed {
            return Err(
                "[ops-store] only the user can set the topic content form (form / formAspect) \
                 — the Agent reads it, it does not write it"
                    .to_string(),
            );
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
    if asset.id.trim().is_empty() {
        asset.id = generate_id("asset");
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

    // 定稿时刻：状态变成 active 的那一刻。已经有定稿时刻的方向被再次写
    // （Agent 提修订、人改字段）**不刷新** —— 「上次定稿」问的是定下来的
    // 那一刻，不是最后一次写。唯一的例外是采纳修订：那正是把新值定下来。
    //
    // 老记录没有这个值：它们定稿在这条规则之前。这种方向再次被写时补上当前
    // 时刻是错的（定稿可能发生在几个月前），所以只在「这一次写让它变成
    // active」时补。
    if direction.status == OpsDirectionStatus::Active {
        let was_active = existing
            .map(|old| old.status == OpsDirectionStatus::Active)
            .unwrap_or(false);
        if !was_active {
            finalized_now = true;
        }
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

    account.created_at =
        resolve_created_at(existing.map(|old| old.created_at.as_str()), &account.created_at);
    account.updated_at = now_iso();
    upsert_by_id(&mut state.accounts, account, |a| a.id.as_str())
}

/// 写线索。除了 id，也认 `(platform, comment_id)` 作为天然键：同一段评论被
/// 反复采集只会**合并**成一条。
///
/// `comment_id` 必填——没有它就判不了重，重复采集会把「有多少人在问价」
/// 灌上假数。`platform` 必填，理由同 `upsert_account`。
fn upsert_clue(
    state: &mut OpsState,
    patch: serde_json::Map<String, serde_json::Value>,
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
            OpsItemKind::Benchmark => {
                remove_by_id(&mut state.benchmarks, id, |b| b.id.as_str())
            }
            OpsItemKind::Material => remove_by_id(&mut state.materials, id, |m| m.id.as_str()),
            OpsItemKind::Style => {
                let matched = state.style.as_ref().map(|s| s.id == id).unwrap_or(false);
                if matched {
                    state.style = None;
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
            angle: String::new(),
            platform: "douyin".to_string(),
            tags: Vec::new(),
            status: OpsTopicStatus::Idea,
            source: OpsTopicSource::Manual,
            source_refs: Vec::new(),
            hotness: None,
            form: None,
            form_aspect: None,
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

    fn topic_upsert(item: &OpsTopic) -> OpsUpsert {
        upsert(OpsItemKind::Topic, item)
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
        let (state, _) = upsert_item(&ws, topic_upsert(&topic("t1"))).expect("upsert");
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
        upsert_item(&ws, topic_upsert(&topic("t1"))).expect("first");
        let mut updated = topic("t1");
        updated.title = "改过的标题".to_string();
        let (state, _) = upsert_item(&ws, topic_upsert(&updated)).expect("second");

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
        upsert_item_by(&ws, topic_upsert(&item), OpsActor::User).expect("upsert");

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

    /// 形态是**付费生成的授权凭据**，所以只有人那扇门能写。
    ///
    /// Agent 自己写 `form` 就等于自己给自己开了一条花钱的通道 —— 「不花钱」
    /// 那条红线会退化成提示词里的一句话。这里按门拦，跟派工同一形状。
    #[test]
    fn topic_form_cannot_be_set_by_the_agent() {
        let ws = make_test_workspace("ops-form-agent-door");
        let err = upsert_item(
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

    /// Agent 把整条选题读出来、改一个字段再写回去 —— 那种写回里会带着人已经
    /// 定好的 `form`。**值没变就不算一次授权动作**，不该被拦。
    #[test]
    fn topic_form_survives_a_whole_record_write_back_by_the_agent() {
        let ws = make_test_workspace("ops-form-writeback");
        let mut item = topic("t1");
        item.form = Some(OpsContentForm::VideoAigc);
        upsert_item_by(&ws, topic_upsert(&item), OpsActor::User).expect("人定形态");

        let mut again = item.clone();
        again.status = OpsTopicStatus::Produced;
        let (state, _) = upsert_item(&ws, topic_upsert(&again)).expect("写回");
        assert_eq!(state.topics[0].form, Some(OpsContentForm::VideoAigc));
        assert_eq!(state.topics[0].status, OpsTopicStatus::Produced);
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn state_file_is_human_readable_json() {
        let ws = make_test_workspace("ops-readable");
        upsert_item(&ws, topic_upsert(&topic("t1"))).expect("upsert");

        let raw = fs::read_to_string(ws.join("ops/state.json")).expect("read raw");
        assert!(raw.contains("\n"), "应该缩进排版而不是压成一行");
        assert!(raw.contains("\"id\": \"t1\""));
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn delete_removes_only_the_target_record() {
        let ws = make_test_workspace("ops-delete");
        upsert_item(&ws, topic_upsert(&topic("t1"))).expect("t1");
        upsert_item(&ws, topic_upsert(&topic("t2"))).expect("t2");
        upsert_item(&ws, upsert(OpsItemKind::Asset, &asset("a1"))).expect("a1");

        let state = delete_item(&ws, OpsItemKind::Topic, "t1").expect("delete");
        assert_eq!(state.topics.len(), 1);
        assert_eq!(state.topics[0].id, "t2");
        assert_eq!(state.assets.len(), 1);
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
        let write_err = upsert_item(&ws, topic_upsert(&topic("t1"))).expect_err("write should fail");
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
        let err = upsert_item(&ws, topic_upsert(&bad)).expect_err("should fail");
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
                    upsert_item(&root, topic_upsert(&topic(&format!("t{}", i))))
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
        upsert_item(&ws, topic_upsert(&topic("t1"))).expect("seed");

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
            created_at: "2026-11-01T09:00:00".to_string(),
        };
        upsert_item(&ws, upsert(OpsItemKind::Review, &review)).expect("seed");

        // 只改播放量：其余五个指标与完播率必须留着。
        let patch = serde_json::json!({
            "kind": "review",
            "id": "r1",
            "metrics": { "views": 900 },
        });
        let upsert: OpsUpsert = serde_json::from_value(patch).expect("deserialize");
        let (state, _) = upsert_item(&ws, upsert).expect("upsert");

        assert_eq!(state.reviews[0].metrics.views, 900);
        assert_eq!(state.reviews[0].metrics.likes, 10);
        assert_eq!(state.reviews[0].metrics.completion_rate, Some(0.4));
        let _ = fs::remove_dir_all(&ws);
    }

    #[test]
    fn missing_id_gets_a_generated_one() {
        let ws = make_test_workspace("ops-generate-id");
        let patch = serde_json::json!({ "kind": "topic", "title": "选题", "platform": "douyin" });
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
        upsert_item(&ws, topic_upsert(&topic("t1"))).expect("seed");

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
        upsert_item(&ws, topic_upsert(&topic("t1"))).expect("seed");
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
        upsert_item(&ws, topic_upsert(&seed)).expect("seed");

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
        for value in ["draft", "ready", "published", "unverified"] {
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
