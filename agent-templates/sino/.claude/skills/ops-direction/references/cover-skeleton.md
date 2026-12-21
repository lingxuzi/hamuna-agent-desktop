# 账号封面骨架：确认、存档与重新设计

> **方法论来源**：baoyu-cover-image（整包引入 `.claude/skills/baoyu-cover-image`，保留原 LICENSE / VERSION；六维选型菜单、26 个风格预设、确认策略与出图流程以它为准）；版式硬指标承接 用户沉淀（`ops-direction/references/launch-standard.md` 起号期封面规格）。运行期读本文件与随包 skill，不依赖本地参考仓库。

## 一、它是什么

- **一套账号级封面骨架 = 1 套视觉系统 + 各画幅骨架样张。** 冷启动时与用户确认一次，之后这个账号所有内容的封面 / 首图都按它做，风格统一。
- 骨架存档在工作区 `ops/cover-system/`：
  - `spec.md`：唯一权威的封面视觉规范（写清六维、色值、字体、版式与比例、通道、画幅矩阵、禁止项）。
  - `skeleton-<画幅>.png`：每个画幅一张骨架样张，文件名用 `x` 不用冒号（`skeleton-9x16.png` / `skeleton-1x1.png` / `skeleton-16x9.png` / `skeleton-2.35x1.png`）。
- 台账里只放一条**指针** rule（`name=自有封面骨架`），规格正文只存在 `spec.md` 一处，不复制进 rule，避免两份漂移。
- 它是账号资产，不是某条内容的成品封面。单条成品封面仍只放在 `ops/assets/<assetId>/`（见 `05-OPS.md`）。

## 二、谁说了算（优先级从高到低）

1. **`topic.formAspect` 与平台硬指标**（含 `wechat-mp` 封面固定 `2.35:1` 900×383 + `1:1` 上下双构图母图、`launch-standard.md` 的起号期封面临界规则）。任何骨架、对标规范、风格灵感都不能越过它们。
2. **账号封面骨架 `ops/cover-system/spec.md` + 对应画幅 `skeleton-*.png`**。账号级视觉的唯一权威；所有未来封面设计都依照规范。
3. **对标账号封面设计规范**（`对标@<账号名> 封面设计规范`，见 `ops-benchmark-analysis/references/cover-design.md`）。只提供参考与灵感；与骨架冲突时以骨架为准，丢掉冲突项。
4. `ops-produce/references/visual-director.md` 的吸睛机制 / 风格包 / 平台倾向。只在骨架未约束的维度里选用。

## 三、六维选型菜单

维度与预设来自 `baoyu-cover-image` skill（出图直接走它，见第五节）；选型输出落进 `spec.md`，封面出图时照 `spec.md` 的参数走 skill。

| 维度 | 含义 | 选项（推荐项带一句理由给用户） |
|---|---|---|
| **type** | 构图类型 | `hero` 大主体 + 标题叠加；`conceptual` 概念可视化；`typography` 文字为主（40%+ 面积）；`metaphor` 具象隐喻；`scene` 氛围场景；`minimal` 极简留白（60%+） |
| **palette** | 色板 | `warm` 暖橙/金/陶土；`elegant` 珊瑚/灰青/藕粉；`cool` 工程蓝/藏青/青；`dark` 暗紫黑 + 霓虹；`pastel` 柔和粉彩；`retro` 复古奶油/珊瑚/芥末黄；`earth` 森林绿/沙米/土棕；`vivid` 高饱和多色；`mono` 黑白 + 单一强调色；`duotone` 双色高对比；`macaron` 马卡龙色块 + 奶油底 |
| **rendering** | 画面质感 | `flat-vector` 扁平几何；`hand-drawn` 手绘线稿；`painterly` 笔触水彩；`digital` 精致渐变；`pixel` 像素 8-bit；`chalk` 黑板粉笔；`screen-print` 丝网印刷海报 |
| **text** | 文字量 | `none` 无字；`title-only` 只有主标题；`title-subtitle` 主标题 + 副标题；`text-rich` 多信息块（sino 封面仍须满足「一眼就懂」与字数上限） |
| **mood** | 情绪强度 | `subtle` 克制低对比；`balanced` 均衡；`bold` 高对比强冲击 |
| **font** | 字体气质 | `clean` 现代无衬线；`handwritten` 手写；`serif` 衬线；`display` 粗装饰体（只能用本机已装字体族，不下载字体文件，不指名字体文件本身） |

**26 个风格预设**（`type` 之外可快速定 `palette + rendering`）：

| 预设 | palette | rendering | 预设 | palette | rendering |
|---|---|---|---|---|---|
| `elegant` | elegant | hand-drawn | `retro` | retro | digital |
| `blueprint` | cool | digital | `sketch-notes` | warm | hand-drawn |
| `chalkboard` | dark | chalk | `vector-illustration` | retro | flat-vector |
| `dark-atmospheric` | dark | digital | `vintage` | retro | hand-drawn |
| `editorial-infographic` | cool | digital | `warm` | warm | hand-drawn |
| `fantasy-animation` | pastel | painterly | `warm-flat` | warm | flat-vector |
| `flat-doodle` | pastel | flat-vector | `hand-drawn-edu` | macaron | hand-drawn |
| `intuition-machine` | retro | digital | `watercolor` | earth | painterly |
| `minimal` | mono | flat-vector | `poster-art` | retro | screen-print |
| `nature` | earth | hand-drawn | `mondo` | mono | screen-print |
| `notion` | mono | digital | `art-deco` | elegant | screen-print |
| `pixel-art` | vivid | pixel | `propaganda` | vivid | screen-print |
| `playful` | pastel | hand-drawn | `cinematic` | duotone | screen-print |

**还要叠加 sino 自己的两维**：画面通道（`实拍风格` / `设计风格` / `实拍风格+设计风格`，含义见 `ops-benchmark-analysis/references/cover-design.md`）与版式骨架（分区、字号层级、安全区、品牌锤）。色板只借用关系，最终要落成具体色值写进 `spec.md`；换成品牌色时按用户给的品牌色定。

## 四、什么时候确认 / 重新设计

三个入口，跑的是同一套流程：

1. **冷启动**：`ops-direction/SKILL.md` 方向落库后、找对标前，和用户确认默认封面骨架。
2. **制作前检测缺失**：`ops-produce` 做任何封面 / 首图前检测到没有骨架（见第六节）。
3. **用户主动要改**：用户说要换账号封面风格 / 某画幅骨架不合用。

### 确认流程（最多 4 题）

基于已落库的方向、`03-USER.md`、`ops/materials/` 物料与已有品牌色先做判断，把选项收成一次 `AskUserQuestion`，**不超过 4 题**，每题 3 选 1 左右、推荐项放第一并标「推荐」+ 一句理由：

1. **风格系统** —— 推荐 1 个「预设 + type」组合，另给 2 个差异明显的备选（如保存型 editorial / 实拍型 warm / 高冲击 bold）。用户选「Other」按他的描述调整。
2. **画面通道** —— `实拍风格` / `设计风格` / `实拍风格+设计风格`（按账号题材与本地物料情况推荐）。
3. **版式骨架** —— 给出 1 个推荐版式（分区 + 字位 + 品牌锤）与 2 个备选；起号期必须把 `launch-standard.md` 的「左上角账号名 + 中部一句完整钩子 + 右下角当期数字」结构作为默认 / 推荐。
4. **画幅矩阵** —— 列出这条账号会用到的画幅（`9:16` / `1:1` / `16:9`，`wechat-mp` 追加 `2.35:1` + `1:1` 双构图），默认全选；让用户去掉不用的、补上遗漏的。

**先出样张再确认**：问之前用 `baoyu-cover-image` skill（backend 走媒体中心 `hamuna vc`，见第五节）生成 3 个风格候选的骨架样张给用户看（可以让用户看后再点头；样张消耗积分，出之前先 `hamuna vc credits` 看余额。有真实物料就带参考图，没有就文生图 + 占位文案）。用户点头的那一套才进存档。

**用户点头才算确认。** 只自己给方案、用户没明确选，不算确认。

**无人值守轮次（`autoRun` / 定时任务 / 心跳 / IM）没有人可点头**：不自己定骨架、不落 `spec.md`、不建 rule。把「缺封面骨架，待用户确认」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报；正在做的这条素材停在 `draft`，继续本轮其它活。`autoRun` 只授权形态与发布，不授权替用户定账号视觉系统。

### 重新设计（部分缺失时）

如果 `spec.md` 已有、只是缺某个画幅的 `skeleton-*.png`，只补那一张并同步更新 `spec.md` 的画幅矩阵；已有且用户确认过的部分不推翻。整份都没有（或用户要换风格）才整套重做。

## 五、出图通道：走 `baoyu-cover-image`，图片 backend 走媒体中心

所有封面 / 首图 / 骨架样张都走 `baoyu-cover-image` skill（随包 `.claude/skills/baoyu-cover-image`），**图片 backend 固定为媒体中心 `hamuna vc`**（调用细节见 `ops-produce/references/generation-channels.md` §3.8）。skill 自带的 Codex / Cursor / `baoyu-image-gen` 等 backend 本机不存在，不找、不装、不换、不问人。**raster-only**：不拿 HTML / SVG / CSS 渲染替代位图；文字由图片模型画（真值逐字取 `copy.md`）；**⛔ No bitmap text patching**：错字 / 溢出改 prompt 重生成并换新 `--key` 保留旧候选，不用 ImageMagick / Pillow / Canvas / HTML / OCR 改位图。

- **实拍风格**：优先用 `ops/materials/` 与 SKU `images` 的真实物料（`$VC upload` 拿素材 id，`i2i --image` 带参考图）；本地确实没有可用真实物料才 `t2i` 文生图，plan 写明「无真实物料，AIGC 补底图」，不许把生成画面说成实拍。
- **设计风格**：`baoyu-cover-image` 按 `spec.md` 六维选型 + `hamuna vc` `t2i`。
- **实拍风格+设计风格**：按本条选题选用其中一套，写进 `styleRationale`。
- 样张（骨架 `skeleton-*.png`）也走这一条通道生成（消耗积分，先 `hamuna vc credits` 看余额），按 `spec.md` 参数生成一张 cover 存 `ops/cover-system/skeleton-<画幅>.png`。

## 六、存档与台账

### 1. 写 `ops/cover-system/spec.md`

至少包含这些节，全部可执行、不写「有质感」「高级」这类空话：

```markdown
# 账号封面骨架规范（<账号名 / 平台>）
确认日期：YYYY-MM-DD
## 1. 视觉系统
- type：…；palette：…；rendering：…；text：…；mood：…；font：…
- 实际色值：底色 … / 主文字 … / 强调 … / 辅助 …（hex 写全）
- 字体族与字重：…（仅本机已装字体）
## 2. 画面通道
- 实拍风格 / 设计风格 / 实拍风格+设计风格（选一套并写选择规则）
## 3. 版式骨架（按画布短边比例）
- 分区与安全区：边距短边约 7%；主标题区…；账号名位…；角标 / 数字位…
- 字号：账号名约短边 6%、中部钩子约短边 9%、右下角标约短边 4%（起号期硬指标；非起号期按实际调整并写百分比）
- 主标题：≤15 字、最多 2 行、字重 / 颜色 / 描边或底板…
- 品牌锤：固定不变的识别元素…
- 变体：允许换的只有…
## 4. 画幅矩阵
| 画幅 | 像素 | 骨架样张 | 用途 |
|---|---|---|---|
| 9:16 | 1080×1920 | skeleton-9x16.png | … |
| 1:1 | 1080×1080 | skeleton-1x1.png | … |
| 16:9 | 1920×1080 | skeleton-16x9.png | … |
| 2.35:1 | 900×383 | skeleton-2.35x1.png | wechat-mp 封面（另需 1:1 双构图） |
## 5. 禁止项
- …
## 6. 来源
- 用户确认记录（日期、选了哪套）、依据的方向 / 物料 / 品牌色
```

### 2. 保存骨架样张

`ops/cover-system/skeleton-9x16.png`、`skeleton-1x1.png`、`skeleton-16x9.png`、`skeleton-2.35x1.png`（只存实际用到的画幅）。文件名固定用 `x` 连接比例，不用冒号（Windows 不兼容）。

### 3. 落一条台账 rule 当索引

先 `hamuna ops list rule --json` 按 `name` 找，已有则 `update`，没有才 `add`：

```bash
hamuna ops add rule \
  --name "自有封面骨架" \
  --rule "账号级封面骨架的唯一权威是 ops/cover-system/spec.md（含各画幅 skeleton-*.png）；所有封面 / 首图制作前先检测并依照它，缺失走 ops-direction/references/cover-skeleton.md 重新设计流程；与对标规范冲突以骨架为准，formAspect 与平台硬指标最高。" \
  --source manual \
  --status active \
  --basis verified \
  --confidence 1 \
  --evidence "YYYY-MM-DD 用户确认账号封面骨架；存档 ops/cover-system/spec.md + skeleton-*.png"
```

- **`source=manual`、`status=active`**：这是人确认的账号规范，不是待提议的推论。
- **不传 `--sampledAt`，检测时也不看 `freshness`**：永久资产不按 30 天过期；`stale` / `unknown` 都不影响它有效。
- `--rule` **只写指针**，不要把完整规格抄一遍；改骨架只改 `spec.md` + 样张并同步 `evidence`，不维护两份正文。
- 已有的 `ops/cover-system/spec.md` 被用户修改或替换后，补记 `--evidence` 的确认日期，不新开第二条 rule。

## 七、制作前检测（硬闸）

`ops-produce` 做**任何**封面 / 首图 / 视频封面（含 `image_text` 封面、`wechat-mp` 双构图、视频封面 / 首帧）前必须检测，三样齐全才算有骨架：

1. `hamuna ops list rule --json` 里存在 `name === "自有封面骨架"`、`source === "manual"`、`status === "active"` 的规则（**忽略 `freshness`**）。
2. `ops/cover-system/spec.md` 文件存在且非空。
3. 本条选题所需画幅的骨架样张存在：`topic.formAspect` 对应的 `skeleton-9x16.png` / `skeleton-1x1.png` / `skeleton-16x9.png`；平台是 `wechat-mp` 时必须有 `skeleton-2.35x1.png` 和 `skeleton-1x1.png`。

**任一缺失 = 没有默认封面骨架 → 走重新设计流程：**

- **有人在场的会话**：立刻停下手上的封面，按第四节的确认流程出候选并请用户确认；确认后按第六节存档，再回来做这条封面。不要先按自己的审美做完再问。
- **无人值守轮次（`autoRun` / 定时任务 / 心跳 / IM）**：没有人可确认，不能自己定稿。把这条素材停在 `draft`，把「缺封面骨架（缺哪一样写清）」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，继续本轮其它活。

**检测通过后**：一切封面设计依照 `ops/cover-system/spec.md` 与对应 `skeleton-*.png`——色值、字体、字位、安全区、品牌锤、通道都不得自创；`styleRationale` 写明遵循骨架的哪些项、本条只替换了什么（底图内容 / 钩子文案）。确需偏离骨架（栏目变体、新画幅、品牌升级）时，先让用户点头并更新 `spec.md`；无人值守不许偏离。
