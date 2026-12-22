---
name: ops-produce
description: >-
  素材制作。把一条选题变成可以直接投放的成品：按人选的形态出正文 / 脚本、封面、配图、
  视频（真实产品实拍走媒体中心 AIGC 生成；知识讲解 / 数据 / 风格化概念片走 huashu-art-motion
  代码渲染；用真实档案影像剪一支也走它），边做边更新台账里的 progress，完成时置 ready。
  当用户说「把这条做出来」「写个稿子」「配张封面」「继续做那条」时用这个 skill。
---

# ops-produce — 素材

## 素材 id 从哪来

**素材记录由面板「开工」建好，id 就在派工消息里。** 不要自己 `hamuna ops add asset`
再回头找 id —— 那会留下两条挂同一选题的素材，发布时不知道该发哪条。

派工消息里没带 id（用户是口头让你做的、不是从面板点的开工）才自己建：

```bash
hamuna ops add asset --title "…" --platform douyin --topic-id topic-1a2b3c4d
# 输出的第一行就是 id：`✓ asset asset-1a2b3c4d`
```

拿到 id 之后，**所有后续动作都只认它**：文件放 `ops/assets/<assetId>/`，
台账走 `hamuna ops update asset <assetId>`。

## 开工前先读

```bash
hamuna ops list asset --json
hamuna ops list direction --json
hamuna ops list material --json
```

还要读跟选题绑定的 topic（方向、平台、`--note` 里的判断）。先跑 `hamuna platforms <topic.platform> --json`，拿 `mediaKinds` 和 `limits`——硬上限只认这个命令；缺字段 = 还没核实，发布前现场看表单计数，不要猜。发布目标平台的创作口径读 `references/platform-profiles.md` 对应小节；它是口径，不是平台默认画幅。

**读上游台账看机会，别读存量产物抄答案。** `ops/` 里旧稿 / 旧 plan / 旧封面是原始记录，
用来参考结构、复用判断可以，但不要把它们当模板直接填空。每条素材重新从 topic 出发。

## 长度先定下来，再动手

起号期（0–5k）所有平台都拿完播率（长文看完读率）当第一判据，所以长度是硬上限，不是风格偏好：

| 平台 · 形态 | 上限 |
|---|---|
| 小红书图文（`image_text` 卡片） | 4–5 张（封面 + 2–3 张正文 + 末张），每张只讲一件事 |
| 视频平台（`video_aigc` / `video_clip`） | 15–30 秒 |
| 公众号长文（`image_text`） | 不按张数卡；照 `references/wechat-mp-article.md`，正文 1000–3000 字推荐 |
| 知乎长文（`text_only` / `image_text`） | 不按张数卡；照 `references/content-formats.md`「长文骨架」，起号期同样一个核心观点 |
| 前三秒（视频） | 必须有钩子（结果前置 / 提问 / 数字 / 冲突） |

完整理由和「怎么压」见 `../ops-direction/references/launch-stages.md` 的「起号期一律做短」。
**超上限的要在 plan 里写明为什么要长、并先问人**；人不点头就按上限做（无人值守轮次照「无人值守」通则按上限做，写明理由）。镜头数、图数在
plan 阶段就定死，做到一半再砍会把结构砍断。

## 物料怎么挑：按 `note`，别按文件名

`ops/materials/` 是人投进来的原件（产品图、实拍、参考）。文件名不带语义，**依据是台账里
的 `note`**——「折叠桌正面产品图」「门店实拍，门口那台机器」这类。

```bash
hamuna ops list material --json   # 每条带 path / note / noteSource
```

- **`noteSource: 'user'`** —— 人写的，可以当事实用：它说这张是正面图，就是正面图。
- **`noteSource: 'agent'`** —— 我（或上一轮的我）扫出来的推测，**只能当线索**。
  要拿它当依据前先自己看一眼文件；看不出来就问人，别按推测写脚本。
- **`note` 为空** —— 还不知道是什么。别靠扩展名猜用途，直接问：「`2.jpg` 是干嘛的？」
  一次问完所有没描述的，别一个文件一轮。

挑中的物料把它的 `path` 写进 plan 的 `materialRef`（`video_aigc` 的每镜参考图挂在 `scenes[].materialRef`、
`image_text` 的每张配图参考挂在 `images[].materialRef`），并把路径记进素材的 `--source-ref`，
下一轮才知道这条成品用了哪批原图。

**缺物料就停（仅限有人交互的会话）。** 要做视频但台账里没有可用实拍，报给人「缺 X」，
不要拿生成画面顶替「真实产品实拍」——那正是用户要求「必须结合资产库里真实资产」的原因。
形态是 `video_aigc` 时可以生成画面，但产品本体仍应取自真实物料。**无人值守轮次没有人回答，
不要停在等人的那一步**：按该形态允许的兜底继续（`image_text` 实拍风格无真实物料按第 5 步文生图补底图，
plan 写明「无真实物料，AIGC 补底图」），实在没法做的把这条留在 `draft`、把卡点写进当天 `memory/YYYY-MM-DD.md`
和轮次汇报，继续本轮其它活。

## 形态：缺省由人定，开了授权就自己定

发布目标形态（`form`）记在选题上（`topic.form` / `topic.formAspect`），不在素材上 ——
素材是从选题派生的，形态跟着选题走：

**缺省只有人能写这一栏。** 运营面板的设置胶囊里开了「允许 Agent 自动定形态」（本工作区 `ops/state.json::settings.agentMaySetForm`）
之后，我才能自己写；store 会拒没授权的写入，报错里说得很清楚。**报错就停下问人，不要
换个写法绕**（比如先建一个不带 `form` 的选题再 update —— 那是最显眼的绕过）。
没开授权、`form` 又空着 → 停下问人「先在面板上选形态」。

**「自动运营」（`settings.autoRun`）也放行这一栏** —— 无人值守从选题开始，
写不进 `form` 就一步都走不了，所以那个开关蕴含形态授权。这里不用判是哪个开关，
被拒就是都没开。

就算有授权，**判不准还是问人**：形态决定这一轮花不花钱（`video_aigc` 要调付费视频），
自己定错了是花掉用户的钱做一条不对的东西。有授权只意味着「不用每条都停下来」，
不意味着「不用想」。
**无人值守轮次（`autoRun` 开着）没有人可问**：照本 skill 后面「无人值守」的通则处理 —— 被拒 / 判不准 / 形态空都停在 `draft`，卡点写进当天 memory 与轮次汇报，继续本轮其它活，不等回答。

| `form` | 是什么 | 产物形状 |
|---|---|---|
| `image_text` | 有图有文 | 封面 + 配图 + 文案 |
| `text_only` | 纯文字 / 文章 | 长文 |
| `video_aigc` | 按产品 AIGC 生成画面 | 生成画面 → 视频文件（音轨默认自带，拆分拼接统一全有；外部口播 / BGM 没有混音通道，见第 8 步） |
| `video_clip` | 非商业视频：有素材就满幅用素材，没有就纯代码渲染 | huashu-art-motion 一次出成片 |

### `video_clip` 走 huashu-art-motion

这一档收两种非商业视频，**区别在手里有没有真实素材**，不在题材：

| 手里的东西 | 怎么画 | 例子 |
|---|---|---|
| 档案影像 / 老照片 / 文档 / 产品截图 | 素材满幅放，用 `y2 Vox` 那种调查桌串起来，代码只做标注和运镜 | 品牌史、事件还原、实物考证 |
| 什么都没有，要把一件事讲清楚 | 按 §0.3 选语法（`y1` 科普 / `t1` 推导 / `y3` 白板 / `t3` 图表…），纯代码画 | 科普、原理、数据、方法论 |

不是「把用户已有的成片剪短」—— 那不在这一档。

做法：

1. 先看 `ops/materials/`（`--note` 是判据）。有可用素材就按素材拍片；没有就照选题
   写纯代码渲染的 plan，**不要拿生成画面顶替真实产品**（那是 `video_aigc` 的活，且要钱）。
2. 按 `references/generation-channels.md` §0.3 挑一个语法写进 plan 的 `grammar`；要艺术风格
   再挑一张风格卡写进 `styleCard`。都从 skill 的清单里查，不凭记忆写。
3. 照 skill 的流程走：写镜头表 → `storyboard_lint.py` 过 lint → 逐镜出片 → 拼接 →
   `qa.py` → `deliver.py`。红灯不交付，照它打印的修法改完重渲。
4. 画幅只从 `formAspect` 映射（§0.1）。

**不许自己找替代**：拿图拼成视频、用生成画面顶替真实档案、改成交付一批图片 —— 那等于
让人以为拿到了代码渲染的片子。台账上这一档要么按 huashu-art-motion 真做出来，要么报人停下。

改形态要授权：没开「允许 Agent 自动定形态」或「自动运营」（后者蕴含形态授权）时只有人能改（形态是付费授权凭据），
开了也不要拿它当「随便改」的许可 —— 前面那条规矩照旧：判不准就问人。

**门禁：**
- `topic.form` 为空、且「允许 Agent 自动定形态」与「自动运营」都没开 → 这条先别做。报给人"先在面板上选形态"，停在这。开了任一授权就自己按题材定，写进 `--form` / `--form-aspect`。
- `form` 不在这个平台「只做的形态」里（见 `references/platform-profiles.md`「平台 × 形态」：抖音 / 快手 / 视频号 / B站只做视频，小红书 / 公众号只做图文，知乎纯文本或图文）或和平台 `mediaKinds` 对不上 → 直接停，报 blocker，不要做完才发现发不出去。**这时不许自己改 `form` 去凑平台** —— 那是替人做取舍。
- `form` 是 `image_text / video_aigc / video_clip` 且 `topic.formAspect` 为空 → 报给人"先在面板上选画幅"，停在这（有授权时同样自己定，同上）。
- **`formAspect` 没有平台默认值。** 画幅缺省由人在面板上按这条内容定（开了「允许 Agent 自动定形态」/「自动运营」就由我按题材定，见 `05-OPS.md`），agent 不推断、不回退。

## 先规划，再动手

`form` 明确、且对应的画幅门禁已过之后，**先出内容脚本草稿**（还不写进 plan），脚本定稿前不许
生成任何图片 / 视频 / 音频。`video_aigc` / `video_clip` 的 `script` 是可直接配音的全文字；
`image_text` 的 `body` 与每张图的 `prompt` / `text_on_image`；
`text_only` 的 `outline` + 正文。**不许写「这里讲三个点」这种占位** —— 脚本要能原样拿去念、
拿去排版。

**写完的第一件事是跑 `shuorenhua`，不是自查。** AIGC 生成器（包括我）的默认文风就是 AI 味
本身 —— 绕过它先写、再自己「去」一遍，等于用一把不准的尺子量它。先草稿（**写稿前读
`references/ai-flavor-gate.md` 的「活人感层」（G151）：具体号主视角、体感、八条红线**）→ 过
`references/ai-flavor-gate.md` 第零层（真实素材）与第一层（用 `Skill` 工具调 `shuorenhua` —— 不是找 CLI，调不到就停，不许手工改稿冒充）
→ 产出即为 **文案基稿**，写进 `ops/assets/<assetId>.copy.md`（`shuorenhua` 交回后按活人感层验收：
命中禁用套词 / 对举 / 固定四段模板就回草稿改再重跑第一层，不手工改定稿）。**顺序固定：草稿 → `shuorenhua` → `copy.md` 定稿 → 从 `copy.md` 逐字回填 plan（`title` / `body` / `script` / `narration` / `scenes[]`）→ 排图 / 分镜 / 生成**，不能让 plan 先于 `copy.md`。
**选题标题已在 `ops-topic` 定稿并过 `shuorenhua`，这里不改** —— `copy.md` 的标题逐字取 `topic.title`。**具体文案（正文 / 话题 / 口播）在这一步（出内容前）定下来并过 `shuorenhua`**；发布时上传的标题和正文**逐字**取自这份基稿，发布步骤不再送 `shuorenhua`、不再改字（见 `ops-publish` 第 5 步）。要改标题回 `ops-topic` 改 `topic.title`，别在 produce 改。
**视频形态一样**：旁白 / 字幕定稿写进 `copy.md` 的 `## 口播` 节（与 `script.md` 一致），
plan 的 `script` / `narration` 逐字取它，不许只在 `script.md` 里过门。

- 读 `topic.note` / `topic.angle`，在 `03-USER.md` 里确认受众和口吻（用户没写就用中性口吻，不自作主张加人设）。
- `topic.note` 里有对标拆解的「可借」时，plan 必须写明借了哪条骨架、换掉了什么；没有可借就明说
  「从零起」。借的是骨架，字节不借 —— 判据见
  `../ops-benchmark-analysis/references/work-deconstruction.md` 第四节（视频）与第七节（图文）。
  若 `topic.note` 指向 `ops/templates/video/VT-*.md`，做视频（`video_aigc` / `video_clip`）前先读该模板：
  按槽位顺序、镜数区间、节奏与不变量规划，把变量槽换成这条选题的主题 / 产品 / 卖点 / 台词；
  在 `ops/assets/<assetId>/direction.md` 写明借了哪条模板、换了哪些变量、保留了哪些不变量。
  模板只借结构，不复制原片像素 / 音轨 / 字体 / 台词；格式与边界见
  `../ops-benchmark-analysis/references/video-template.md`。
- **做封面 / 首图前先检测账号封面骨架（硬闸）**：`hamuna ops list rule --json` 找 `name=自有封面骨架`、`source=manual`、`status=active`（账号级永久资产，**不看 `freshness`**），再确认 `ops/cover-system/spec.md` 与选题所需画幅的 `ops/cover-system/skeleton-<画幅>.png`（`wechat-mp` 还要 `skeleton-2.35x1.png` + `skeleton-1x1.png`）都存在。**任一缺失 = 没有默认封面骨架**：有人的会话立刻按 `../ops-direction/references/cover-skeleton.md` 的重新设计流程先请用户确认并存档，再回来做封面；无人值守轮次不能自己确认骨架 → 停在 `draft`，把「缺封面骨架」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，继续本轮其它活。检测通过后**所有封面设计都依照 `ops/cover-system/spec.md`**（唯一账号级视觉权威；`topic.formAspect` 与平台硬指标永远最高），在 `styleRationale` 写明遵循骨架的哪几项、本条只换了什么。
- **对标规范只作参考**：再读 `hamuna ops list rule --json`，找出 `source=benchmark`、名称形如 `对标@<账号名> 封面设计规范` 且 `freshness=fresh` 的规则（`stale` / `unknown` 不用）；`--rule` 里标了 `reference` 档的不当模板。只在骨架不冲突的 `可借` 范围内参考，冲突时以骨架为准并在 `styleRationale` 说明丢掉哪项；没有适用对标规范就写「无可用对标参考」，别硬套。判据见 `../ops-benchmark-analysis/references/cover-design.md`。**封面设计走 `baoyu-cover-image` skill**（随包模板 `.claude/skills/baoyu-cover-image`），图片 backend 固定为媒体中心 `hamuna vc`（`generation-channels.md` §3.8）：按 `ops/cover-system/spec.md` 的六维选型，骨架 spec 的通道字段（`实拍风格` / `设计风格` / 两套并行，对标规范 `画面：` 标记只作对照）决定是否优先带真实物料 —— 实拍风格先用本地真实物料（`hamuna vc upload` 拿素材 id，`i2i --image` 带参考图），本地确实没有可用真实物料才 `t2i` 并在 plan 写明「无真实物料，AIGC 补底图」，不许把生成画面说成实拍；其他风格直接 `t2i`。**raster-only**，文字由图片模型画（真值逐字取 `copy.md`）；**⛔ No bitmap text patching** —— 错字 / 溢出改 prompt 重生成并换新 `--key` 保留旧候选，不用 ImageMagick / Pillow / Canvas / HTML 改位图。
- 文案基稿过完 `shuorenhua` 后，按 `form` 把定稿写进 plan（`title` / `body` / `script` / `narration` 逐字取自 `copy.md`），写到 `ops/assets/<assetId>.plan.json`（schema 见下）。
- **脚本过三道闸：合规关 + 去 AI 味门 + 综合质量闸**，都过了才往下走。见下面「合规关跑两次」、
  「制作自检：三闸落盘」与 `references/ai-flavor-gate.md` —— 写前先过第零层真实素材闸门（没真东西就停下问人，不编经历），
  写完过陌生人视角开头验收、跑 `shuorenhua`、人话保真，按 `references/ai-flavor-gate.md` 活人感层
  逐条验收（含八条红线与内部自检六问），交付时附 3–4 行自审简报；
  不过就重喂 `shuorenhua`，改到过为止。三闸结论都要落盘（`compliance.plan` + `selfCheck.plan`）
  并用 `selfcheck.mjs --stage plan` 校验通过，才算「文字阶段自检过了」，plan 才可确认。
- **付费形态在 plan 确认前先看余额**：`image_text` / `video_aigc` 先跑 `hamuna vc credits`；plan 确认就是这笔钱的确认（`05-OPS.md`），估算费用写进 `direction.md` 与 plan 摘要，不另设「生成前报人」确认闸。
- **有人在的会话**：把 plan 摘要报给人，等确认后再开做（付费生成前仍过预览硬门，等人点头）。
- **无人值守（仅 `settings.autoRun` 开着时）**：没有人回答确认。先按 `ops-pipeline` 的授权档位确认 `settings.autoRun` 为 `true` —— 只有这一档允许进制作；`autoRun` 没开时定时任务 / IM / 心跳属保守档，只能做低风险巡检和提醒（唯一例外是有人看着页面时发布到点素材），不要进制作、不要调付费生成。`autoRun` 开着时，脚本自审三道闸都
  过了就把 plan 视为已确认（`plan.json` 标 `"autoApproved": true`，依据哪几条写进 `autoApprovedBasis`，`confirmedAt` 留空），拼图 / 素材覆盖自检照做，
  再按后续步骤进制作（含付费生成）；把「自审通过、依据哪几条」写进这一轮的汇报，卡在门上的写明卡在哪。
  这不是跳过门，是把确认人从「人」换成「门」—— 全分支（图文 / 视频 / 纯文字）的 plan 确认都按这一条。
  **通则：所有「问人 / 等确认 / 停下报人」都只适用于有人交互的会话。** 无人值守轮次没有人可问，
  不要停下来等人：能按既定判据自己定的自己定并写进汇报，能用该分支兜底的用兜底，
  定不了也做不了的把这条停在 `draft`、把卡点写进当天 memory 与轮次汇报，继续本轮其它活。

> `ops/assets/<assetId>.plan.json` 在，就说明这条规划过了。**不要重新规划**，接着做就行。只有人明确说"重做规划 / 换方案"，才覆盖 plan。

## 合规关跑两次

规则只有一份：`references/compliance-gate.md`。选题阶段已由 `ops-topic` 第 4 步按同一份规则筛过「一票否决」；这里再跑两次，两处都不过就不往下走。

| 时机 | 查什么 |
|---|---|
| **plan 确认前**（文字已经写出来，还没生成 / 剪辑） | 标题、正文、旁白、字幕、画面描述、封面大字里的违规表述；再用 `content-guard.mjs` 扫一遍内部设置泄露 |
| **发布前**（成品在手，发布时由 `ops-publish` 第 6 步跑） | 上面这些已经查过，这里补**画面本身**：首帧、封面实际渲染的字、素材实际用了哪一批；`content-guard.mjs` 再扫一遍 |

**两道闸并行跑，不是二选一。** 人读的那套查「会不会被平台处理」；`content-guard.mjs`
查「有没有把 API key / 本地路径 / 内网 IP 写进稿子」。后者是机器判据，退出码 7 就是不许发：

```bash
node .claude/skills/ops-produce/references/content-guard.mjs --file ops/assets/<id>.plan.json
```

**结论要落盘，机器闸门才认。** 跑完这一关把结论写进 plan 的 `compliance.plan`
（`{ verdict: "pass" | "fail", checkedAt: "<带时区 ISO>", rounds?: 1–3 }`），再跑：

```bash
node .claude/skills/ops-produce/references/compliance-check.mjs --stage plan --file ops/assets/<id>.plan.json
```

退出码 7 = 结论缺失 / `fail` / 时间不对，**不许确认 plan**（不写 `confirmedAt`，无人值守不写 `autoApproved`）。
形状与判据见 `references/compliance-gate.md`「结论落盘与校验（机器闸门）」。

**为什么第一次必须在花钱之前**：媒体中心按张、按秒、按分镜各自扣积分 —— 图片和视频一样计费。
文字先审、过了再生成，和先生成、发布前再审，差的是整套图的积分（视频差一整条）；
而且改文字便宜，改图和重跑视频都是钱。

**不过就自己改，不要报给人然后停下。** 改完重跑整关（改 A 处常带出 B 处的新问题），
最多 3 轮；3 轮还不过才停，报人时带上「哪条规则没过、试过哪几种改法、还剩哪一句」。
这个 3 轮与 `selfCheck` 的去 AI 味门 / 综合质量闸**共用同一个 `rounds` 记账**（三道闸合计最多 3 轮，
不是每道闸各 3 次）。上限和三个兜底选项（放弃 / 换形态 / 人工改写）全在 `compliance-gate.md` 里，别在这里另定一套。

**画面里的字在 plan 阶段就要写出来**（封面大字、首帧标题），那时一起审。
等生成完才发现封面写着「全网最低价」，那笔钱已经花了。

## 制作自检：三闸落盘（G137）

**三闸（合规关 / 去 AI 味门 ≥45/50 / 综合质量闸 ≥35/50）的结论要落盘，机器闸门才认。**
合规关写 `compliance`（见上节与 `references/compliance-gate.md`）；去 AI 味门与综合质量闸
写 `selfCheck`。两道评分各管各的，plan 阶段和成品阶段各跑一遍：

| 时机 | 写哪一格 | 校验命令 |
|---|---|---|
| 文字阶段（plan 确认前） | `selfCheck.plan` | `node .claude/skills/ops-produce/references/selfcheck.mjs --stage plan --file ops/assets/<id>.plan.json` |
| 成品阶段（置 `ready` 前） | `selfCheck.ready` | `node .claude/skills/ops-produce/references/selfcheck.mjs --stage ready --file ops/assets/<id>.plan.json` |

退出码与 `compliance-check.mjs` 同构：0 = 放行；7 = 不许往下走；2 = 用法错。stdout 只有 JSON
（`{ ok, stage, problems:[…], verdict?, checkedAt? }`），被拦就按 `problems` 逐条改。

形状（`plan.json` 顶层，与 `version` / `steps` 并列）：

```json
"selfCheck": {
  "plan": {
    "verdict": "pass",
    "checkedAt": "2026-12-20T10:30:00+08:00",
    "rounds": 1,
    "gates": {
      "aiFlavor": { "scores": [9, 9, 9, 9, 9], "total": 45, "verdict": "pass" },
      "quality":  { "scores": [7, 7, 7, 7, 7], "total": 35, "verdict": "pass" }
    }
  },
  "ready": {
    "verdict": "pass",
    "checkedAt": "2026-12-20T12:00:00+08:00",
    "rounds": 2,
    "gates": {
      "aiFlavor": { "scores": [9, 9, 9, 9, 9], "total": 45, "verdict": "pass" },
      "quality":  { "scores": [8, 8, 8, 8, 8], "total": 40, "verdict": "pass" },
      "platformSpec": {
        "verdict": "pass",
        "checks": [
          { "item": "titleLength", "measured": 18, "limit": 20 },
          { "item": "bodyLength", "measured": 320, "limit": 1000, "min": 1 },
          { "item": "imageCount", "measured": 4, "limit": 18 }
        ]
      }
    }
  }
}
```

规则（脚本和服务端同一套）：

- **envelope 必须齐全**：`version: 1`、`assetId`、`topicId` 非空、`steps` 是对象（按 form 写的
  `title` / `body` / `script` / `scenes` 等正文内容）。只写 `selfCheck` 的壳 `plan.json` 不是
  plan，脚本和 store 都会拦。
- `verdict` 只有 `pass` / `fail`。3 轮还不过就写 `fail`（配合 `rounds`），停 `draft` 报人；
  不通过也要写，别留着旧记录冒充「没跑过」。
- `scores` 是五维整数分数数组（各 1–10，长度 5），`total` 必须等于五维之和；
  `aiFlavor.total ≥ 45` 且 `aiFlavor.scores[3]`（活人感）单项 ≥8、`quality.total ≥ 35`。
- `rounds` 可选，1–3 的整数。**自改循环最多 3 轮，三道闸共用同一个 `rounds` 记账** ——
  合规、去 AI 味、综合质量不是每道闸各能改 3 次。
- `checkedAt` 带时区的 ISO 时间（`+08:00` 或 `Z`），不能比现在晚超过 5 分钟；
  `selfCheck.plan.checkedAt` 不晚于 `confirmedAt`（已确认时）；`selfCheck.ready.checkedAt`
  不早于 `selfCheck.plan.checkedAt`，且距现在不超过 24 小时（超过说明成品可能改过，要重跑）。
- `ready` 阶段的 `platformSpec` 必填：`checks` 非空数组，每项 `item` 非空字符串、
  `measured` / `limit` 为数字且 `measured ≤ limit`，带 `min` 时 `measured ≥ min`。

**服务端闸门**：Agent 首次把素材置 `ready`（`draft → ready`，`OpsActor::Agent`）时，
store 会读 `ops/assets/<assetId>.plan.json` 并校验 `compliance.plan` + `selfCheck.plan` +
`selfCheck.ready` 全部 `pass` 且满足上面的时间规则；缺 plan.json、任一项 `fail`、时间不对
都直接拒。人在面板上改状态不走这道闸；已 `ready` 之后再编辑不重验；`draft → failed` 也不验。
plan 阶段没有服务端闸，靠脚本 `--stage plan` 自检。

**上下文被压缩 / 换会话接手：磁盘是唯一事实源，不是记忆。** 开工前先看磁盘与台账
（`ops/assets/<assetId>.copy.md`、`.plan.json` 在不在、`hamuna ops list asset --json`），
再决定下一步。文件不在 = 从没写过，**不许凭记忆断言「刚才建过、只是没保存」然后直接补建
`plan.json` / `selfCheck` 字段**；上一轮说过跑过的自检（含 `shuorenhua`）不算数 —— 在当前这版
稿子上真重跑一遍，`checkedAt` 写当前真实时间再落盘。不核对磁盘就把自检结论写进文件是伪造记录。

**改过文案 / 成品后**：plan 阶段改了就重跑 `--stage plan` 并重写 `selfCheck.plan`；
成品阶段改了就重跑 `--stage ready` 并重写 `selfCheck.ready`（`checkedAt` 刷新）。旧结论不算数。
**脚本只验形状、阈值和时间顺序，验不了「真的跑过」。** `selfCheck` 里的分数、`checkedAt`、
`platformSpec.checks` 的 `measured`（如图片数）必须是这一版稿子当前真实测出来的：没出图就
不能在 ready 的 `platformSpec` 里填图片张数；不许填一个刚好过线的分数；也不许把所有 `checkedAt`
填成同一个记忆里的时间。

### Plan schema（v1）

所有 plan 共用 envelope：`version: 1`、`assetId`、`topicId`、`form`、`formAspect`（`image_text` / `video_aigc` / `video_clip` 必填，仅 `text_only` 可空）、`confirmedAt`（人确认时写入，未确认为空）、`autoApproved?`（无人值守自审通过时写 `true`；有人确认就不写）、`autoApprovedBasis?`（自审通过依据的条目名，`string[]`；仅 `autoApproved: true` 时填）、`compliance?`（合规关结论：`{ plan?: {verdict, checkedAt, rounds?}, publish?: {verdict, checkedAt, rounds?} }`；plan 确认前写 `plan`，发布前由 `ops-publish` 第 6 步写 `publish`，见 `references/compliance-gate.md`「结论落盘与校验（机器闸门）」）、`selfCheck?`（去 AI 味门 + 综合质量闸结论：`{ plan?: SelfCheckRecord, ready?: SelfCheckRecord }`，见上节「制作自检：三闸落盘」）、`steps`。

各 `form` 的 `steps` 形状固定，内容自由发挥：

- **`image_text`**：`title`、`body`（分段）、`hashtags`、`images[]`（每张 `{role: cover|illustration, prompt, text_on_image?, composition?, materialRef?}`，role=cover 恰好 1 张；`materialRef` 指向 `ops/materials/` 的真实物料，用 AIGC 补底图时留空）、`paradigm`（`baoyu-xhs-images` 选中的 style / layout 组合名，如 `minimal / balanced`）、`styleRationale`（为什么选它、另两个候选为什么没选）、`cta`
- **`text_only`**：`outline[]`（章节标题 + 每节要点）、`title`、`body`（正文，逐字取自 `copy.md`）、`estimatedWordCount`、`cta`
- **`video_aigc`**：`script`（旁白/字幕全文）、`scenes[]`（`{prompt, durationSec, transition?, narration?, materialRef?}`，≥1；`materialRef` 指向 `ops/materials/` 的产品 / 参考图原件，有产品实拍时必填）、`bgmMood?`、`estimatedDurationSec`
- **`video_clip`**：`grammar`（语法名，如 `y1 Kurzgesagt`）、`styleCard?`（风格配方卡名，纯讲解可空）、`styleRationale`（为什么选这个语法；用了卡再写为什么选它；启用研究配方必须写明实做卡为何都不行）、`script`（旁白/字幕全文）、`scenes[]`（`{durationSec, materialRef?, onScreenText?, narration?}`，≥1；有真实素材时 `materialRef` 指向 `ops/materials/` 的原件，纯代码渲染时留空）、`bgmMood?`、`estimatedDurationSec`

`steps` 之外的字段不要加——下游渲染和检查只认这个 schema（envelope 与 `compliance` / `selfCheck` 是固定字段，不在 `steps` 里）。

## 做的时候按形态走

**不管哪种形态，先读对应的 `references/`**，别凭感觉出。

### `image_text`

**交付物是有设计感的多图卡片**（`baoyu-xhs-images` 选型出图）。文字和版式是主体，画面是配料。

1. **先定文案**：标题逐字取 `topic.title`（已在 `ops-topic` 过 `shuorenhua`，不另拟、不改）；`copy-frameworks.md` 选框架 → `content-formats.md` 选结构（只有带货 / 详情页 / 信息流这类明确推产品时才用 `copy-structure-templates.md`） → `hook-title-formulas.md` 写钩子 → `hashtag-strategy.md` 配话题，写成文案草稿（**还不写进 plan**）。平台口径看 `platform-profiles.md`。
2. **文案先过三道闸，再动图**（按「合规关 → 去 AI 味门 → 综合质量闸」的顺序：先过合规关（`references/compliance-gate.md`，文字部分先审）→ `ai-flavor-gate.md` 第零层真实素材 → 陌生人视角 → 真跑 `shuorenhua` 得到 `ops/assets/<id>.copy.md` → 人话保真 → 自审简报 → 过质量闸（`quality-gate.md`））。`copy.md` 的标题逐字取 `topic.title`，正文 / 话题逐字取本步定稿；定稿后再写 plan，`title` / `body` / `hashtags` 逐字取自 `copy.md`；命中过 `phrases-to-remove.md` / `structures-to-avoid.md` / `zh-ai-markers.md` 的，重喂 `shuorenhua` 再往下。**不过不许排图 / 出图，也不许调任何付费生成** —— 先改文字便宜，改图是钱。
3. **再定一组图怎么排**：几张、每张讲什么、哪张是封面。画幅**只用 `topic.formAspect`**（9:16 → 1080×1920，1:1 → 1080×1080，16:9 → 1920×1080），不要自己挑。封面照样走 `baoyu-cover-image`（§3.8），版式照 `ops/cover-system/spec.md` 与对应画幅骨架（检测见「先规划，再动手」）；确需偏离骨架先请用户点头并更新 `spec.md`，无人值守不许偏离。
4. **图文卡片走 `baoyu-xhs-images` skill**（随包模板 `.claude/skills/baoyu-xhs-images`）：读它的 `SKILL.md` 与 references 选 style / layout / palette / preset 与 outline 策略（A Story-Driven / B Information-Dense / C Visual-First）。**三个方向在内部想完、自己挑一个，不问人**；选中的 style / layout 组合写进 plan 的 `paradigm`，另两个各写一句为什么没选，和选中理由一起进 `styleRationale`。调 `hamuna vc` 前把每张的最终 prompt 写进 `ops/assets/<id>/prompts/NN-{type}-{slug}.md`（skill 的 hard 要求）。非交互参数照传 `--yes`。
5. **画面从哪来（图片 backend 固定为媒体中心 `hamuna vc`，见 `generation-channels.md` §3.9）**：骨架 spec 通道为实拍风格时优先用 `ops/materials/` 与 SKU `images` 的真实产品 / 场景原件（`hamuna vc upload` 拿素材 id，用 `i2i --image` 带参考图）；本地确实没有可用真实物料才 `t2i` 文生图，在 plan 写明「无真实物料，AIGC 补底图」，不许把生成画面说成实拍。其他风格（海报 / 纯文字 / 插画 / 3D / 拼贴 / AI 场景等）直接 `t2i`。
6. **出图**：先出封面作 anchor，后续 2+ 张带封面作 `--ref` 走 `i2i`；每张 `hamuna vc t2i|i2i --prompt-file <prompt> --param "<画幅参数>=<formAspect>" --key "$ASSET_ID-NN" --wait --out "ops/assets/<id>"`（画幅参数名照 `hamuna vc models --kind image` 写；失败只重试失败项一次）。**⛔ Raster only**：不用 HTML / SVG / CSS 渲染替代位图。**⛔ No bitmap text patching**：错字 / 缺笔画 / 溢出不许用 ImageMagick / Pillow / Canvas / HTML / OCR 改位图 —— 改 prompt 重生成并**换新 `--key` 保留旧候选**。出完逐张看原尺寸（字对不对、有没有溢出、整组节奏），实际渲染的字过合规关。
7. **缺真实素材 / 需要真实视频展示**：实拍风格无真实物料按第 5 步 `t2i`，不停，plan 写明「无真实物料，AIGC 补底图」。**需要真实视频展示的，图文做不了，停下报人并给出拍摄方法**（拍什么、多长、什么画幅；无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `draft`，把「需要真实视频展示、图文做不了」与拍摄方法写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不等回答）。
8. **平台是 `wechat-mp` 时正文排版走这一条，不走上面对 `baoyu-xhs-images` 的卡片**：先读 `references/wechat-mp-article.md`，正文按它的结构 / 钩子 / 反 AI 9 条写完并跑过 `shuorenhua`，再用
   `node .claude/skills/ops-produce/references/wechat_html.mjs ops/assets/<id>.copy.md --theme <preset|blue|warm> [--style ops/refs/wechat-style/<slug>.json] --out ops/assets/<id>/wechat.html --preview ops/assets/<id>/wechat-preview.html`
   生成内联样式排版；用户给了参考链接要按它的排版来时才传 `--style`（蒸馏流程见 `../ops-benchmark-analysis/references/wechat-style-distill.md`，默认只作当篇参考）。封面按文章 §1 / §5 准备（2.35:1，900×383 + 1:1 上下双构图母图，两种裁切预览都要看，不由 `formAspect` 推出；`formAspect` 仍必填，只作用于正文配图比例；封面走 `baoyu-cover-image`，见 §3.8），图片上传与封面在发布阶段处理。

完整规则（`baoyu-xhs-images` / `baoyu-cover-image` 调用、画幅、批次、文字边界、prompts 落盘）见 `generation-channels.md` §3.8 / §3.9；`huashu-design` 与 `xhs_render.mjs` 不再用于封面和图文卡片。

### `text_only`

1. 结构：从 `content-formats.md`「长文骨架」的 8 种里选一个，`copy-frameworks.md` 定论证方式。
2. 正文：按 outline 写草稿（**还不写进 plan**），章节之间要有过渡，不要 bullet 拼盘。知乎口径看 `platform-profiles.md`。
3. 过三道闸：按「合规关 → 去 AI 味门 → 综合质量闸」的顺序，先过合规关（`references/compliance-gate.md`，文字部分先审）→ 去 AI 味门（同上，先跑 `shuorenhua` 得到 `copy.md`）→ 过质量闸（`quality-gate.md`）；过了之后再把 `outline` / `title` / `body` 写进 plan，`title` / `body` 逐字取自 `copy.md`。`body` 是完整正文（章节之间按 `outline` 展开），不是要点占位。长文额外看事实密度和段落节奏。

### `video_aigc`

**`video_aigc` 是商业内容的通道，只有媒体中心一条路。** 没有「换成 huashu-art-motion 更划算」
这条路：带货片要真实产品画面，代码渲染交不出；产物形态也不同。
形态本身是人定的（缺省）或我按授权定的，但**通道由题材的商业性决定**，不由「哪条顺手」
决定 —— 判据和完整对照表在 `generation-channels.md` §〇。

照下面做：

1. **画幅还没定就停**。
2. **商品优势先行**：带货片的卖点必须长在剧情和场景里，不能只是台词里的一句夸奖。
   取事实（`ops/materials/brief-<日期>.md` 里的卖点与禁用词、台账物料的 `note`；**没人写过卖点就停下问人**，别自己编；无人值守轮次缺卖点事实来源就停在 draft 并写 `memory/YYYY-MM-DD.md`，不编卖点）→ 用 FAB 提炼（判据看 `references/copy-frameworks.md` 的 FAB 一节，**不另定一套**）→ 定主打卖点 1 个 + 辅助 2-3 个 → 每个卖点变成剧情 / 场景里的一个具体元素（动作 / 道具 / 场景变化 / 反转的成因 / 人物处境）。
3. **必须调用 `../script-writing-studio/SKILL.md` 端到端做完**：`video_aigc` 的剧本、资产表与资产图、分镜、视频提示词和最终成片全部由这个 skill 产出，**不许跳过它，也不许由 ops-produce 自己写剧本、自己按 `visual-director.md` 另起草分镜或 prompt**。
   - 先读它的 `../script-writing-studio/references/00-short-drama-workflow.md` 的「sino 流水线」模式：题材已由选题给定，跳过开场白与反问，自动走完 `02 → 03 → 05 → 04 → 06 → 07`（子 Agent 写单集剧本 → 会诊 / 台词 → 资产表与资产提示词 → 分镜 → 视频提示词 → 媒体中心生成）。
   - 带货片同样先经该 skill 的 workflow 定设定与脚本；有商品时先过本节第 2 条「商品优势先行」，并按其「带货 / 种草单集」节：必须先拿到产品资料或产品图，分析产品特点—使用场景—用户痛点，再设计单集；未获得前不编造产品特点。
   - **风格名不另立 plan 字段**：它体现在每段 `prompt` 的锚点里（身份 / 商品 / 场景复述）。题面没点名风格时，按 `ops list hit` 里同平台爆款的 `style` 权重排序（`role` / `partner`、30 天内、样本 ≥3）并结合卖点与素材自判，把选择依据写进 `ops/assets/<assetId>/direction.md`；只有「有人在场且判据与权重打架」才问一句，无人值守直接选。
   - 产物全部落 `ops/assets/<assetId>/`：`script.md`（剧本）、`diagnosis.md`、`assets.md` + `assets/`（资产图）、`prompts/`（可直接投喂的资产 / 视频 prompt）、`storyboard.md`、`direction.md`（含模型能力快照与取舍）；ops-produce 只做验收与 plan，不重写这些产物。分镜前必须重读当前默认视频模型能力（`hamuna vc status --json` + `hamuna vc models --kind video --json`），判据见 `references/model-capability-gate.md`。
   - **付费生成也由该 skill 执行**（资产图 + 每镜视频 + `hamuna media concat` 拼成 `ops/assets/<assetId>/final.mp4`），但必须在步骤 4 三道闸、plan 与步骤 5 预览硬门放行之后（`settings.autoRun` 下由自审代点头）；调用规则照 `references/generation-channels.md` §三，不另起通道、不绕过闸门。
   - 选题 `--note` 指向 `ops/templates/video/VT-*.md` 时，写 `scenes[]` 前先按 `video-template.md` 的「可复刻骨架 / 变量槽」逐槽展开，把借用与替换写进 `direction.md`；模板不替代 `script-writing-studio`，剧本与分镜仍走它。
4. **过三道闸并写 plan**：`ops/assets/<assetId>/script.md` 的旁白逐字写入 `copy.md` 的 `## 口播`，
   按「合规关 → 去 AI 味门 → 综合质量闸」的顺序：先过合规关（`references/compliance-gate.md`，文字部分先审）→
   过 `references/ai-flavor-gate.md`（第零层真实素材 → 陌生人视角 → 真跑 `shuorenhua` → 人话保真
   → 自审简报）→ 过质量闸（`quality-gate.md`）。**不过不许往下走**，改到过为止。
   过了之后写 plan：`script` 与每镜 `narration` 逐字取自 `copy.md`（与 `script.md` 一致），`scenes[]` 按定稿分镜填。
5. **预览硬门**：先拼**分镜拼图**给人看，确认构图、节奏、主体一致性；人没点头不调付费生成。
   **例外**：`settings.autoRun` 下由自审三道闸代点头（见上文「无人值守」），拼图自检照做，做完直接进第 6 步。
   有真实物料时优先拼**素材覆盖拼图**（本地 sharp 拼，零积分，`visual-director.md` §六有代码），
   它能先暴露「某镜没有实拍」这类硬缺口。
   单镜时长要同时过两关：叙事需要（默认 1–3 秒，未获同意不超 5 秒）和**当前默认模型的
   `capabilities.params.duration` 的 `[min, max]` 区间**（`hamuna vc status --json` 看 `videoModel`，`hamuna vc models --kind video --json` 读能力，不背模型名；实测两模型 min 都是 5 秒 —— 1–3 秒是叙事切点，单个任务落不进区间，按 min 生成、剪辑时再切）。
   单镜时长上限只认当前默认模型的 `capabilities.params.duration.max`（实时读数），不另设流水线封顶。
6. **确认后由 `script-writing-studio` 执行生成并成片**：同一轮 skill 调用继续按 `references/generation-channels.md` §三 调媒体中心（App 的
   设置 → 生成通道）。没连就停下报人，**不换通道**（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不换通道）。放行后由 skill 先生成资产图、再逐镜生成视频，最后 `hamuna media concat` 拼 `ops/assets/<assetId>/final.mp4`；ops-produce 只验收产物和回填台账，不自己写生成 prompt。产物要吸收 `ops/materials/` 里的
   真实产品图（先上传换成素材 id，再当参考图传进去，不是在 prompt 里描写）。
   **有产品实拍就必须用实拍当参照**，不许拿生成画面顶替真实产品。
   **先核对当前模型有没有多镜能力**：`capabilities` 里没有 `prompt_format` 就是单镜 ——
   拆成多个任务得到 N 个独立文件，最后要用 `hamuna media concat` 接成成片
   （见 `generation-channels.md` §3.6）。2026-12-04 实测两个视频模型**都没有** `prompt_format`。
   **拆分时守住两条**，否则拼接会直接拒：所有镜头的宽高比一致；音轨**统一全有**（默认
   全部带音轨：agnes 自带；seedance 显式传 `generate_audio=true`，单价 2→3 积分/秒）。
   不拼无声片段。
7. 生成完过 QA（首帧钩子、节奏、字幕可读、AI 味硬伤）。主体变形就加死锚点重跑：
   **有人在交互的会话重跑前问一句；无人值守轮次没有人可问，自己判断重跑并把原因与次数写进轮次汇报。**
   工具缺 / 余额不足 → 有人时报人，无人值守停在这条 `draft` 写进 memory 与汇报，**不要自己降级形态**。
8. **音轨按实际有没有报，用 `ffprobe` 查，别按模型名猜。** 2026-12-05 实测默认模型
   `agnes-video-2.5-flash` 的产物**自带音轨**（aac 立体声，RMS -15.2 dB，不是静音占位）：
   `generate_audio: open: false` 说的是这个开关改不了，不是没有音轨。
   `hamuna media concat` 只让每段**自带的**音轨跟着拼，**没有**任何动词能把外部音轨（TTS 口播 / BGM 文件）混进 mp4，要自己配口播就报人「模型没出音轨，且没有混音通道」，别假装已经合成了（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不假装已经合成了）。
   要**明确控制**声音有无或要 1080P / 4K，换 `doubao-seedance-2-5-260628` 并显式传
   `generate_audio=true`，单价 2→3 积分/秒。
   plan 里的 `bgmMood` 只是给**发布时**挑平台曲库曲子用的意图，不是生成参数。

### `video_clip`

1. **先看手里有没有档案素材**。读 `ops/materials/`，按 `note` 挑。有就走档案剪辑；
   没有就走纯代码渲染，`materialRef` 留空 —— 不要为了「看起来像剪辑」硬塞无关素材。
2. **选风格**：按 `generation-channels.md` §0.3 自己定语法，必要时再加一张风格卡，写进
   plan 的 `grammar` / `styleCard`，理由写进 `styleRationale`。**不问人** —— 研究配方
   默认不用，只有实做卡全打不到时才启用，并在 `styleRationale` 里写明理由。
3. **起草分镜**：`scenes[]` 每项起草 `durationSec` + `onScreenText` / `narration`；有档案素材
   再加 `materialRef`（原件路径，写进 plan 的 `materialRef`）。**先不写进 plan**；画幅只认 envelope 的 `formAspect`（即 `topic.formAspect`）。
   选题 `--note` 指向 `ops/templates/video/VT-*.md` 时，先读模板按槽位骨架规划 `scenes[]`，
   在 `styleRationale` 写明借了哪条模板、替换了哪些变量槽、保留了哪些不变量；
   模板不替代 `generation-channels.md` 的语法选择。
4. **过三道闸并写 plan**：`scenes[]` 的旁白 / 字幕写入 `copy.md` 的 `## 口播`，按「合规关 → 去 AI 味门 → 综合质量闸」的顺序：先过合规关（`references/compliance-gate.md`，文字部分先审）→
   过 `references/ai-flavor-gate.md`（第零层 → 陌生人视角 → 真跑 `shuorenhua` → 人话保真 → 自审简报）
   → 过质量闸（`quality-gate.md`）。**不过不许出片**，改到过为止。过了之后把 `copy.md` 的口播逐字回填到 plan 的 `script` / `scenes[].narration`，再写到 `ops/assets/<assetId>.plan.json`。
5. **出片**：按 `references/generation-channels.md` §0.1 跑 huashu-art-motion。画幅从 `formAspect`
   映射；研究配方（38–55）不是实做档，做正式片优先选实做卡。
6. **产物落 `ops/assets/<assetId>/final.mp4`**，台账 `--video` 指向它。huashu-art-motion 不花积分；
   报找不到 ffmpeg 是 PATH 问题，**不要退化成媒体中心**。

## 产物放哪

素材落盘到 `ops/assets/<assetId>/`（相对工作区）。plan 在 `ops/assets/<assetId>.plan.json`。
**`ops/assets/<assetId>.copy.md` 是文案基稿**：标题逐字取 `ops-topic` 定稿并过过 `shuorenhua` 的
`topic.title`；正文 / 话题在这一步定稿并过 `shuorenhua`
（视频形态另含 `## 口播`，与 `script.md` / `scenes[]` 旁白一致），
发布时上传的文字逐字取自它（格式与发布侧写入规则见 `../ops-publish/references/copy-consistency.md`）。

定稿时**顺手把 `## 发布设置` 一节写完**：背景音乐、热点搜索词、位置。

BGM 风格和位置是内容决策，发布时只照着填 —— 临时挑一个等于拿曝光入口赌运气。热点不一样：
热榜几小时一刷，这里定的是**拿什么词去搜**，不是挂哪个词。真正挂哪条到发布时才定，
搜不到就放弃，不硬蹭（热词和内容对不上会被推给不相关的人，完播率比不关联更差）。

| 项 | 怎么写 |
|---|---|
| 背景音乐 | 只填无音轨视频：写风格（轻快无人声 / 温柔 / 有节奏…）；视频有原声 / 口播写「不加」；图文平台没有 BGM 字段，不写 |
| 热点搜索词 | 这条内容的核心词（如「露营装备」）。**不要写具体热词** —— 热榜几小时一刷，发布时拿这个词现搜 |
| 位置 | 有明确地理落点（实体店 / 景区 / 线下活动）才写，否则「不填」 |

封面也在这一步定，不在发布页挑。验收走 `references/visual-director.md` 的「一眼就懂」三问：
缩到 200px 读得出主标题、读完知道这条讲什么、底图和字说同一件事。
`hamuna ops update asset` 只改台账字段，**不负责搬文件**。

## 更新台账

开始做：

```bash
hamuna ops update asset <id> --progress 10
```

做到一半，随手推：

```bash
hamuna ops update asset <id> --progress 60
```

`progress` 是 0–100 的整数，**只升不降**。卡住了**不要乱改状态**——素材状态只有
`draft / ready / in_draft_box / published / unverified / failed` 六个，没有 `making` / `blocked`；
`--blocked` 这个 flag 也不存在，传了会被拒。`in_draft_box` 是发布侧（公众号存草稿）才写的状态，制作阶段不写它。

### 生成结果未知就写 `failed`，最多自动重试一次

下面这几种，都算「这次制作已经结束了，结果是失败或者不知道」：

- `hamuna vc poll` 超时，`status` 一直是 `queued` / `running`
- 网络断在提交之后、`status` 回来之前
- 脚本退出码非 0，但 stderr 里没有明确的 `error_message`
- 产物下不下来（`download` 报错、文件 0 字节）

**这些情况一律写 `failed`**，把原始错误写进 `--note`：

```bash
hamuna ops update asset <id> --status failed \
  --note "vc poll 超时 30min，task $TASK_ID 停在 running；无产物"
```

**最多自动重新提交一次**（见 `references/generation-channels.md` 的错误处理表）；重提
可能双扣积分，超过一次必须等人看过 `--note` 再说；人决定再重试，先把状态显式改回
`draft` 再走一遍。**无人值守轮次没有人可看**：不重试，写 `failed`，把「已重提一次、卡在双扣积分闸」写进当天 memory 与轮次汇报。

这条边界只管**生成任务**。`browser publish` 的失败按发布纪律走 —— 按钮点不动留在
`ready`、点了没判词写 `unverified`，**都不写 `failed`**。发布失败可能已经在平台上，
标成 `failed` 等于给双发开了口子。见 `05-OPS.md` 的「`failed` 只管制作阶段」。

卡住但又没到失败（还在等模型、等审核）就只推 `progress`、不动状态，卡点写进
`memory/YYYY-MM-DD.md` 并在汇报里说清楚。

做完：

```bash
# 先把成品阶段自检结论写进 ops/assets/<id>.plan.json 的 selfCheck.ready 并校验通过：
node .claude/skills/ops-produce/references/selfcheck.mjs --stage ready --file ops/assets/<id>.plan.json
hamuna ops update asset <id> --status ready --progress 100 \
  --prediction "说中打工人折叠桌痛点，播放能过同题材中位（约 2 万）"
hamuna ops update topic --id <topicId> --status produced
```

**置 `ready` 之前，Agent 走的 `hamuna ops update asset --status ready` 会被 store 校验 `plan.json`**：
`compliance.plan` + `selfCheck.plan` + `selfCheck.ready` 全 `pass` 且时间规则成立才放行
（见上面「制作自检：三闸落盘」）。脚本 `--stage ready` 是提前自检，store 这道才是拦得住的。

**`--prediction` 是发布前的一句话押注，置 `ready` 之前必须写。** 一句话说清两件事：这条发出去会怎样 + 凭什么这么赌。不是复述选题，也不是 Markdown 小作文。store 会拒空押注的 `ready`，而且素材进入 `in_draft_box` / `published` / `unverified` 之后押注就冻结，不能再改 —— 防止复盘时看答案编预测。复盘会拿它对账（见 `ops-review`「先对账：发布前押注」）。

**两条都要写。** 只写素材、不写选题，选题会永远停在 `planned` —— 主控每轮
扫台账都会把「有 `planned` 选题」判成待办，同一条选题被反复派工，第二次派工
还会新建一条素材盖在旧的上面。`produced` 是这条选题已经出过成品的信号，
跟素材是否发出去无关（发布是另一条动作，看素材状态）。

`ready` 是「可以发了」的信号——**不是「已经发了」**。发布是另一条动作。

## 发布前自检

`ready` 之前过一遍：

- 标题 / 正文 / 话题符合 `platform-profiles.md` 对应平台口径；硬上限已用 `hamuna platforms <id> --json` 核过。
- 封面 / 首帧缩略图可读（小字在手机上看得清），且依照 `ops/cover-system/spec.md` 的对应画幅骨架（检测通过，`styleRationale` 写了遵循与变体）。
- 事实、数字、引述有来源；没有就别写死。
- 标题逐字来自 `topic.title`（`ops-topic` 过过 `shuorenhua`），正文 / 话题逐字来自 `ops/assets/<assetId>.copy.md`（这一步过过 `shuorenhua`）；`copy.md` 与实际交付一致。
- 综合质量闸成品阶段跑过：按 `references/quality-gate.md` 查图片 / 视频类产物（文件存在、尺寸 / 格式、内容匹配、时长、拼接）并复评五维；不过不置 `ready`。结论写进 `selfCheck.ready.gates.quality`，平台规格二值项填 `selfCheck.ready.gates.platformSpec`。
- 去 AI 味门真跑过：`copy.md`（视频含 `## 口播`）存在且与 plan / 成品逐字一致；第零层真实素材、
  陌生人视角、`shuorenhua`、人话保真都过；自审简报已给（无人值守写进轮次汇报）。分数结论写进 `selfCheck.ready.gates.aiFlavor`。
- `node .claude/skills/ops-produce/references/selfcheck.mjs --stage ready --file ops/assets/<id>.plan.json` 退出码 0。
- 画幅符合 `topic.formAspect`；时长 / 文件格式符合平台要求（拿不准就现场看发布页）。
- `prediction` 已写：一句话说明这条会怎样、凭什么，不是空话或事后才知道的结论。

## 不要做

- 不要把 `ready` 当成 `published`；发布动作走 `ops-schedule` / 浏览器发布流，发完再回写 published。
- 不要漏写 `topic --status produced`。留在 `planned` 等于告诉主控「这条还没做」，下一轮会被重新派工。
- 不要跳过 `form` / `formAspect` 门禁；也不要自己脑补默认画幅。
- 不要跳过封面骨架检测：没骨架不自己定（有人请用户确认、无人值守停 `draft`），有骨架不偏离 `ops/cover-system/spec.md`。
- 不要跳过 `ai-flavor-gate.md`（含视频两条分支）：没写过 `copy.md`、没真跑 `shuorenhua` 的稿不许置 `ready`。
- 不要在没确认 plan 的情况下开始产出成品（确认 = 有人点头，或 `autoRun` 下自审三道闸通过并标 `autoApproved`）。
- 不要直接改 `ops/state.json`。所有字段变更走 `hamuna ops update asset`。
- 不要为了"显得完整"虚构数据、截图、评论、播放量。
- 不要把别人的原文大段抄进正文；参考可以，改写要彻底。
