---
name: creative-aigc
description: >
  创意 AIGC 视频前期工作台：短剧 / 创意叙事片的创意工作流（主题、大纲、分集剧本、人物小传）、
  剧本诊断与台词精修、资产库设计、按用户在媒体中心选定的默认视频模型能力编译分镜与 plan。
  当用户说「写个短剧」「创意短片」「故事大纲」「剧本诊断」「改台词」「人物设定」「资产设计」
  「分镜」「故事板」时使用。带货 30s 四风格走 ../aigc-video/SKILL.md；通道 / 形态 / 计费归 ops-produce。
---

> **方法论来源**：用户沉淀（本仓库 docs/story_brainstorm.md）+ script-writing-studio（方法论蒸馏，未复制原文件与版权声明）

# creative-aigc — 创意 AIGC 前期工作台

## 0. 边界（先读）

- 本 skill 只做**前期文字与参考资产**：创意 → 剧本诊断 → 资产库 → 模型感知分镜 → 编译 `video_aigc` plan。**不调用付费生成**；plan 确认/自审后由 `ops-produce` 调 `hamuna vc`。
- 通道、形态、画幅、plan schema 归 `ops-produce`：产物必须符合 `ops-produce/SKILL.md` 的 `video_aigc` plan v1，不新增字段。
- 带货 30s 四风格（`style-talking-head` / `style-alien-science` / `style-ancient-absurd` / `style-brainhole`）走 `../aigc-video/SKILL.md`。本 skill 承接**叙事 / 短剧 / 创意片**；剧本里有商品时，商品规则仍沿用 `aigc-video/SKILL.md` §2「商品优势先行」与真实产品参照，不另造一套。
- 字数与时长是两回事：`450–550 字/集` 是**文学剧本正文长度**，不是视频时长。分镜时长由当前默认模型 `params.duration` 决定；若总时长与起号期 15–30s 上限冲突，先报人定总时长/集数，不静默砍结构。
- 上游 `script-writing-studio` 无 LICENSE 且自带版权声明与固定开场白：**只蒸馏方法论，不复制原文件、版权声明、开场白**。

## 1. 路由

| 用户想要 | 读 |
|---------|----|
| 创意选题 / 核心设定 / 分集大纲 / 分集剧本 / 人物小传 / 故事梗概 | `references/creative-workflow.md` |
| 剧本医生会诊 / 台词精修（七维） | `references/script-diagnosis.md` |
| 角色 / 场景 / 道具 / 风格 / 色彩光影 / 负面词资产库 | `references/asset-library.md` |
| **分镜前必读**：默认视频模型能力门（时长区间 / 参考图上限 / prompt_format） | `references/model-capability-gate.md` |
| 分镜 / 故事板 / 11 字段镜头 / 衔接 / 编译 plan | `references/storyboard.md` |

标准顺序：创意 → 诊断（可选，剧本定稿前）→ 资产 → 分镜 + plan。用户只要其中一环时直接读对应 reference，不强迫跑全流程。

## 2. 模型能力门（分镜硬前置）

**生成分镜时必须考虑当前选定的默认视频模型能力**：先把本轮能力换算成分镜约束表（时长区间 / 参考图上限 / prompt 长度 / 能否多镜 / 可用参数），再写节拍、镜头与 plan；不得先写分镜再回头套模型限制。每次分镜、修订分镜、改时长、改参考图数、编译 plan 之前**重新读**，不缓存上一次结果：

```bash
hamuna vc status --json
hamuna vc models --kind video --json
```

- `connected: false` → 停，告诉用户去「设置 → 生成通道」连接，不换通道。
- 默认模型取 `status --json` 的 `videoModel`；非空则按 `key` 精确匹配 `models --json`。`null` = 平台默认但接口不告诉是哪一项：只有 1 个视频模型就用它；多个时有人在场问用户（或让他在媒体中心选定）；无人值守按全部视频模型的最严交集规划并在 `direction.md` / `memory/YYYY-MM-DD.md` 记录「未知平台默认，按最严交集规划」。**禁止**把任意一个 key 说成平台默认。
- 时长：`capabilities.params.duration` 的 `min` / `max` / `default` / `open`。每段 `durationSec` 必须落在区间内；`open !== true` 时只能取 `default` 固定值并标注。
- 参考图：`capabilities.refs.image.on` 与 `capabilities.refs.image.max`。`on !== true` 即 0 张；`max` 是**每个视频任务的全部参考图总数**（角色 + 场景 + 道具 + 首帧 + SCV/MAP/FF… 合计）。
- 文本：`capabilities.prompt.max_length` 字符上限，超限不许静默截断；`capabilities.prompt_format` 存在（如 `seedance` / `h3`）才允许一段多镜，不存在就一镜一任务 + `hamuna media concat`（同画幅、音轨全有或全无）。
- 其他参数只传 `open: true` 的，字段名照 JSON，不硬编码。
- 计费按 `pricing` 估算，生成前报人。

完整判据、快照格式、异常处理见 `references/model-capability-gate.md`。快照写进 `ops/assets/<assetId>/direction.md`。

## 3. 产物落盘

`ops/assets/<assetId>/`：

- `script.md` — 梗概 + 人物小传 + 分集剧本（含前三秒钩子与集尾钩子）
- `diagnosis.md` — 剧本会诊 / 台词精修报告（做过才写）
- `assets.md` — 资产表（ID / 版本 / 状态 / 图 N 映射 / 说明）
- `storyboard.md` — 段落表、情绪锚点、11 字段镜头、跨段衔接卡、参考图映射
- `direction.md` — 路由选择、模型能力快照、取舍理由
- `refs/` — 参考图文件或对 `ops/materials/` 的引用（只读引用，不搬原件）
- plan：`ops/assets/<assetId>.plan.json`（由 `storyboard.md` 编译）

## 4. 有人 / 无人值守

- **有人**：一次最多问 3 个会改变方向的问题；没想法时先给 2–3 个候选创意；关键节点（大纲、剧本定稿、资产表、plan）给用户确认。
- **无人值守**：自审过门（创意 / 资产 / 分镜自检 + 合规检查），结论写 `memory/YYYY-MM-DD.md` 与 `direction.md`；不编事实、不编卖点、不虚构用户确认；`confirmedAt` 留空由 `ops-produce` 按自审门处理。
- 开场直接用当前任务说话，不用任何固定招呼语。

## 5. 硬规则

- **先文字后生成**：创意未定不写分镜，资产未定不写生成 prompt（ST/CL/NP 三把锁见 `asset-library.md`）。
- **不猜模型**：时长 / 参考图 / 多镜能力只来自本轮 `--json` 实测；禁止背模型名写死数字。
- **分镜硬闸**：未取得本轮选定默认视频模型的能力快照不出分镜；模型中途改变则作废旧分镜，重读能力并重排时长、镜头密度与参考图预算。
- **plan 只写 schema 内字段**：`version / assetId / topicId / form / formAspect / confirmedAt / steps`；`video_aigc` step 只含 `script / scenes[{prompt, durationSec, transition?, narration?}] / bgmMood? / aspectRatio / estimatedDurationSec`。参考图映射写在 `storyboard.md`，prompt 里用 `图 N：<角色>` 且顺序与 `--image` 一致。
- **不越权**：不代替 `ops-produce` 选通道 / 形态；不调用付费生成；不手改 `ops/state.json`。
- **不搬运版权内容**：只落方法论，不出现原作版权声明、开场白原文。
- 文案合规：不夸大功效、不用绝对化用语，价格字符不进 prompt（沿用 `aigc-video` 红线）。

## 6. 自检

- [ ] 剧本满足短剧清单：不铺垫 / 强冲突 / 快节奏 / 每集 ≥1 爽点或反转 / 前三秒钩子 / 集尾钩子 / 450–550 字？
- [ ] 剧本诊断若做过：结论有原文证据、有优先级、没有打分与代写？
- [ ] 资产表有 ST / CL / NP 三把锁？角色有识别锚点？场景 master 空镜？PR 单实例锁？
- [ ] 本轮能力快照是否重新读？未连接是否已停？`videoModel: null` 是否按规则处理且没冒充平台默认？
- [ ] 每个任务 `durationSec` 在 `params.duration` 区间内？`open !== true` 是否固定 `default`？
- [ ] 每个任务参考图总数 ≤ `refs.image.max`？`图 N` 与 `--image` 顺序一一对应？
- [ ] prompt 长度 ≤ `prompt.max_length`？无 `prompt_format` 时是否一镜一任务 + `media concat`？
- [ ] plan 字段未超出 schema？`estimatedDurationSec` 等于各段之和？`aspectRatio` 来自 `topic.formAspect`？
- [ ] 无版权声明、无固定开场白、无硬编码模型参数数字？
