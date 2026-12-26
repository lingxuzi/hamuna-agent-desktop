---
name: ops-benchmark-analysis
description: >-
  拆解台账里已落库的对标账号：他靠什么涨粉、选题分布、格式节奏、爆款规律、互动结构，
  结论回流成规则和选题。当用户说「拆一下对标」「别人怎么做的」「这个号在做什么」
  「他靠什么涨粉」「我们该怎么起号」，
  或者台账里有对标账号但还没拆过时，用这个 skill。
  产出是台账里的 rules 和 topics —— 不是一份报告。
---

# ops-benchmark-analysis — 拆对标账号

对标账号是参照系，拆解是把参照系变成**能拿来做判断的结论**。

`ops-benchmark` 解决「对标谁」，这个 skill 解决「他到底怎么做的、我们能抄哪一条」。
拆过和没拆过的对标账号，在选题那一段完全不是一回事 —— 没拆的只能读主页说个「他主要做 XX」，
拆过的能说出「他的爆款集中在对比类选题，占近 30 天作品的 1/4」。

**它不是第五段。** 四段循环还是那四段。这个 skill 是 `ops-topic` 的输入准备。

## 什么时候跑

- 台账里有 benchmark，但**还没拆过**（`ops list rule` 里没有 `对标@<账号名>` 开头的涨粉规则，或没有 `对标@<账号名> 封面设计规范`）→ 拆；缺哪条补哪条
- 上次拆的结论**过期了**（那条 rule 的 `freshness` 是 `stale`）→ 重拆，**更新那一条**，不要新开一条
- 用户点名要拆某个对标 → 拆
- **要起号了**（方向定了、还没发过几条）→ 拆一次。起号方案要拿「他靠什么涨粉」当依据，
  没拆过就没有依据，`ops-direction` 只能凭空给一个节奏
- 用户丢来**单篇公众号文章链接**要参考它的排版 / 文字风格 → 走 `references/wechat-style-distill.md`（只读公开页，产出当篇参考档案；不改账号固定主题）

**不要每次巡检都拆。** 拆解要登录态 + 浏览器，是重活。结论有 30 天保鲜期，期内直接用。

## 开工前先读

```bash
hamuna ops list benchmark --json   # 拆谁
hamuna ops list rule --json        # 有没有拆过（找 `对标@` 开头的涨粉规则 + `封面设计规范`）
hamuna ops list direction --json   # 我们的方向 —— 差异化的对照面
```

再读 `.claude/rules/05-OPS.md` 的数字口径（`confidence` / `sampledCount` / `sampledAt` / `evidence` / `gap`）。

## 怎么读一个对标账号

取数层见 `references/data-collection.md`。**拆解的是台账里已经落库的账号**，不是找候选；
候选搜索只走 `ops-benchmark` 的 `bench-find`（唯一入口，支持抖音 / 小红书，`--platform` 默认 `douyin`，只收关键词 ——
它没有 `--profile-url` 参数）。

读主页：`hamuna browser open <benchmark.profileUrl>`（不是从 uid 拼的）→ `scroll` →
`browser eval` 结构化读渲染后的 DOM（带工作区登录态），只读公开页。发布日期从作品 id 推。
置顶按窗口判，不按「置顶」判：发布时间在统计窗口内的正常参与统计，窗口外的剔除。
登录态可以用，但只读不互动。
**作品详情页从主页列表点进去，不拼 `/video/<id>`。**

UI 上的互动数是约数，要精确值就进单条作品页，`hamuna browser net --match <接口片段> --index 0`
读页面自己取回的 JSON（记录在页面内存里，导航一次就没了 —— 顺序是先 open、等加载完、再 net）。

抖音的作品流**严格按发布时间倒序**，这是「最近的节奏」的准入口；搜索结果页的「最新」可能隔几周。
列表顶部的「置顶」帖可能是一年前的：发布时间在统计窗口外的要剔除，否则算不出真实的近期发帖频率；窗口内的置顶照常计入。

## 拆什么

**主线只有一个：他靠什么涨粉。** 别的维度都是这条主线的证据。

一个号有粉，不是因为「他内容做得好」，是因为**有一条通路把人带走了** ——
单篇爆款拉新、稳定输出滚雪球、系列养粉、转发扩散。找出那条通路，才知道哪部分
能抄、哪部分抄了也没用（他的粉丝不投他这类内容）。

判据在 `references/viral-patterns.md`，填表在 `references/analysis-templates.md`，
量化对照在 `references/benchmarks.md`（多快算快、哪些数在公开页上算得出来）。

- **账号整体的规律** → `viral-patterns.md`（爆款判据、更新节奏、涨粉引擎）。
- **他相信什么** → `references/cognitive-layer.md`（认知层：核心信念 / 观点张力 / 思维模式 / 价值立场 / 创作禁区）。
- **他的封面系统** → `references/cover-design.md`（账号级封面设计规范：骨架 / 文字 / 文案 / 色彩 / 画面 / 品牌锤 / 可借不可借）。
- **单条爆款为什么爆** → `references/work-deconstruction.md`（五层拆法、能借什么、拆到哪停）。
- **这条具体怎么写出来的** → `references/copy-analysis.md`（标题公式 / 开头句式 / 正文分段 / 结尾引导）。
- **单篇公众号链接的排版与文字风格蒸馏** → `references/wechat-style-distill.md`（浏览器探针 + 排版 token 档案 + 文字风格；单篇低置信度，同账号 ≥3 篇才落 rule）。
- **多个对标横向比** → `analysis-templates.md` 的「竞争矩阵」一节。

**两个号要不要横向比：拆完第二个再比。** 只有一个号时矩阵没有列可比，填出来是一张
自说自话的表。拆到第二个号、且两个号都能拿到篇均互动数时才填；拿不到就写「量级不可比，
只做定性对比」。矩阵的「我方」一列读 `reviews` 和 `ops-direction` 的方向记录，
**不要留空** —— 空着就变成「竞品分析」，而选题要的是「我们跟他们差在哪」。

横向比的结论**不落台账**，它是一轮拆解的看法，直接说给用户；能变成选题的落 `ops topic`。

| 主线问题 | 靠什么回答 |
|---|---|
| **他靠什么涨粉？** | 爆款拉新还是稳定输出。看爆款篇数占比、篇均互动在涨还是在跌、互动是不是集中在少数几条 |
| **什么内容会爆？** | 爆款集中在哪类选题、哪种封面、哪种开头钩子 |
| **爆的量级够不够爆？** | 点赞 ≥ 该号近 30 天点赞中位数的 3 倍（`viral-patterns.md` 第一节）；跟平台基准对的时候看 `benchmarks.md` |

然后才是这七项证据 —— 它们合起来回答上面三个问题，缺一项结论就站不住：

| 维度 | 要回答的问题 |
|---|---|
| 选题分布 | 他主要做哪几类？各占多少？哪类是常青、哪类是蹭热点 |
| 格式与节奏 | 主力格式是什么？多久发一次？固定时段吗？有系列栏目吗 |
| 爆款规律 | 什么内容会爆？爆款集中在哪类选题、哪种封面、哪种钩子 |
| 互动结构 | 赞评藏转什么比例？收藏型（工具向）还是转发型（情绪向） |
| 涨粉引擎 | 靠单篇爆款拉新，还是靠稳定输出滚雪球 |
| 风格人设 | 专业严肃 / 亲和真实 / 搞笑玩梗 / 文艺？封面有没有视觉锤 |
| 差异化机会 | 格式、人群、平台、人设四个维度上，他没做或做得弱的在哪 |

**这七项答的是「他做了什么、效果如何」。认知层答的是「他相信什么」** ——
爆款诀窍不是「他用数字标题」，是「他相信数字标题在这个赛道能成，于是每条都用」。
**只学动作会得到一个像他的号但不像他爆的号**：动作抄到了，选题还是我们自己的直觉。

认知层（核心信念 / 观点张力 / 思维模式 / 价值立场 / 创作禁区）判据与落点见
`references/cognitive-layer.md`。三件事必须知道：

- **原料是正文和口播，不是标题和互动数。** 视频作品的**口播逐字稿优先于 `desc`**
  （抖音视频的 `desc` 通常只有 1–3 句，真正的观点在音频里）。
- **不单独跑一轮。** 它的原料（`desc` + 口播）正好在「最近爆款清单」和「视频逐镜拆解」
  这两个已经在做的动作里被读出来 —— 在它们下游顺手做，不重新采一遍。
- **评论文字一个字都不进这一层。** 评论文字有获客线索 + 需求证据两种用途，见 `ops-review`「自动抓评论」；不做内容拆解。

**「什么内容会爆」用相对倍数判**：点赞 ≥ 该号近 30 天点赞中位数的 3 倍。
**同号内部的相对倍数用约数也能算**（分子分母同口径，误差方向一致）；**跨账号比绝对值不行**。
用约数算出来的倍数标一句「按约数估算」。

**别拿大号的数对全体平均。** 小体量账号互动率天然更高（见 `benchmarks.md`），
拆一个 10w 粉的号时拿他的互动率去对平台平均，天生吃亏。

**评论区的文字不进这一节的结论。** 拆解读的是互动**数**的结构（赞评藏转的比例），
不是评论正文 —— 拿别人受众在别人选题下说的话当「什么内容会爆」的依据，是错的输入源。

**评论区文字可用于获客线索 + 需求证据**（定义在 `ops-review` 的「自动抓评论」，这一节不另立一套）：
说「多少钱 / 在哪买」的进 `clues`（`origin: benchmark`，3 天 TTL），给人跟进；
说「想看 X / 怎么做的」等可作需求证据 / `comment_demand_insight` 候选（须具体摘录 + 链接或 id +
取数时刻 + 至少两条不同评论者 + 意图类型）；不拿留言反推爆款归因，不进 `rules`。

**分开落：** 获客线索进 `clues`，内容规律进 `rules` / `topics`。
**不许拿这些线索反推「这个号靠什么涨粉」** —— 问价的人和点赞的人是两拨人。

**「选题空白」不做。** 「竞品没做但受众有需求」要赛道整体供需数据才能下结论，
那是蓝海选题的活，不在这里下判断。

## 封面设计规范（每轮对标分析同时做）

拆完账号规律后，**同一轮顺手拆出这个号的封面设计规范**，落一条专门的 `rule`，不单独跑第二轮浏览器。
做法、样本口径、八项维度和落库模板全在 `references/cover-design.md`。**它只作参考**：下游做封面时以账号封面骨架 `ops/cover-system/spec.md` 为唯一权威（骨架确认与检测见 `../ops-direction/references/cover-skeleton.md`），与骨架冲突时以骨架为准。

- 看的是近 30 天（不足 10 篇放宽 90 天）作品卡上的真实封面，至少 6 张有效样本，覆盖爆款和普通；不足就把缺口写进 `--gap`。
- `--name "对标@<账号名> 封面设计规范"`，`--source benchmark --status proposed --basis inference`；重拆时 update 同名旧规则，不新开一条。
- `--rule` 必须包含固定骨架、文字系统、文案公式、色彩、画面、品牌锤、爆款差异、可借、不可借和档位；`画面：` 开头先标 `实拍风格` 或 `设计风格`；`reference` 档只记趋势，标注不可仿。
- 只取骨架，不带原图、字体文件、他人画像或原句；拆完不把封面副本留在 `ops/`。
- 下游 `ops-produce` 做封面前会读这条 `fresh` 的规范，在 `styleRationale` 写明借了哪一项、换掉了什么；并按通道走 `baoyu-cover-image`（backend 走媒体中心 `hamuna vc`：有真实物料带参考图 `i2i`，没有就文生图 `t2i` 并写明「无真实物料，AIGC 补底图」；见 `references/cover-design.md` 第五节与 `../ops-produce/references/generation-channels.md` §3.8）。

## 爆款抓取：门槛 → 拆解 → 文案（每轮对标分析自动做）

拆完一个号的规律之后，接着把它**近期过了门槛的作品**逐条抓下来，每条做两份分析，
落成一条 `hit`。这是「他最近到底哪几条真的爆了、怎么爆的」的实体承载 ——
面板的「爆款」页读的就是它。

### 1. 先读门槛

```bash
hamuna ops settings --json   # 取 viralThreshold: { minLikes, minSaves, minComments }
```

**门槛是用户在这个工作区定下的绝对下限，不是倍数。** 三个维度里留空（`null`）的那项
不看；**要填的都达到才算爆款**。没设过时按缺省 1000 / 100 / 20。不要写死这几个数 ——
用户随时会在面板上改。

**门槛只管「哪些作品进池」，不改变「什么内容会爆」的判断。** 后者仍是
`viral-patterns.md` 第一节的相对倍数（该号近 30 天点赞中位数的 3 倍），两者不互相替代：
一条只有 800 赞但已是该号中位数 6 倍的作品，按门槛不进池，按倍数算确实爆 ——
遇到这种冲突时以**倍数**为准判断「爆不爆」，门槛只用来压采集量。

### 2. 抓哪几条

在近 30 天（不足 10 篇放宽到 90 天，见 `viral-patterns.md`）的作品流里，
按门槛筛出候选，再按相对倍数取前 N 条（`commentScan.benchmarkWorks`，默认 5）。

- **数字读不到就不填，绝不拿别的数顶替。** 抖音主页卡片只给点赞约数，收藏 / 评论
  要进作品页才有精确值；读不到就留空（`hit` 里是 `null`），不要填 0 ——
  0 与「平台没给」在判断爆款时是相反的两件事。
- **约数用来排序可以，落库时标口径。** 用约数算出来的位置写进文案分析或拆解的开头
  「按主页约数」，不把它当精确量级。

### 3. 每条自动做两份分析 + 风格标签，落一条 hit

对每条选中的作品：

1. **分形态拆进面板可读的结构字段**（面板「爆款」详情直接渲染这些字段）：
   - **先标形态与封面**：`--content-type image_text|video`、`--cover-url <https 封面链>`，图文再逐个 `--image <https 内页图链>`。只存 https URL，不把原图/原片像素文件留在工作区。
   - **图文四块**（`work-deconstruction.md` 第七节）：`--cover-design`（封面图设计）/ `--page-design`（内容页设计，逐张作用+图上文案+构图）/ `--text-content`（文字内容，含前 6 字抓手与 50–200 字留存转折）/ `--why-it-works`（为何会抓住用户，收藏与评论触发分开归因 + `可借：` / `不可借：`）。各自走 `--xxx-file`。
   - **视频镜头设计与口播稿**（`video-decomposition.md`）：**必须用内置 `video-storyboard` skill 跑 `analyze` → 联系表核对切点 → 写 `storyboard.csv` → `validate` 0 error**，把每一行转成 `--shot '{"no":1,"start":"…","end":"…","duration":2.4,"shotSize":"景别","cameraMove":"运镜","visual":"画面（含画面来源）","voice":"口播"}'`（`--shot` 可重复，重拆时传全量镜头）；完整口播稿（烧录字幕优先，无字幕用 `hamuna media transcribe` 并在首行注「语音识别，未校对」，配乐无人声段标注时间码）写 `--voiceover-file`。
   - 同时把五层总体判断写进 `deconstruction`、文案四组写进 `copyAnalysis`（`references/copy-analysis.md`：标题公式 / 开头句式 / 正文分段 / 结尾引导），作为详情页的「总体拆解与文案公式」补充。
3. **风格标签** → 看画面/结构自动判 `--style`：`talking-head`（口播）/ `alien-science`（外星人科普）/
   `ancient-absurd`（古代荒诞）/ `brainhole`（自定义脑洞）/ `other`（判不出别硬猜）。
   Agent 拆完顺手标，不需要人确认。
4. **沉淀进知识库（每条 hit 落库后立刻做，不另起一轮）**：用 `kb_save` 把这条爆款的拆解结论
   写进当前工作区知识库，供下轮 `ops-topic` 用 `kb_query` 查素材。
   - `sourceKey`：`benchmark:<benchmarkId>:<workUrl>`（同一条作品重扫覆盖旧文，不堆重复）。
   - `title`：`对标爆款拆解 · <账号名> · <作品标题>`。
   - `text`：平台 / 账号 / 作品链接 / 标题 / 发布时间 / 点赞·收藏·评论数（读到的才写）/ `--style` /
     五层拆解结论 / 文案分析结论 / 可借与不可借 / 可复刻模板 ID（有则写）。
   - 只存结论与可复用结构；不把原视频、完整字幕、评论正文塞进知识库。
   - `kb_save` 不可用（外部 Runtime）/ 未挂载知识库 / 空库：如实记「知识库未取证」跳过，
     不编造文档、不因此中断本轮；`hit` 已落库的仍保留。

```bash
hamuna ops add hit --platform douyin \
  --benchmark-id benchmark-1a2b3c4d \
  --work-url "https://www.douyin.com/video/xxxxxxxx" \
  --title "<作品标题>" --published-at "<YYYY-MM-DD>" \
  --likes 5600 --saves 320 --comments 85 \
  --deconstruction-file /tmp/hit-decon.md \
  --copy-analysis-file /tmp/hit-copy.md \
  --style brainhole \
  --sampled-at "$(date +%FT%T%:z)"
```

- **`--style` 必标**：`talking-head`（口播）/ `alien-science`（外星人科普）/ `ancient-absurd`（古代荒诞）/ `brainhole`（自定义脑洞）/ `other`（其它）。它对应 `script-writing-studio` 的短剧 / 风格脚本规范；选题定风格时按它聚合爆款权重（见 `ops-produce/SKILL.md` 的 `video_aigc` 第 3 步）。拆完作品看不准就标 `other`，别猜。
- **天然键是 `(platform, workUrl)`。** 同一条作品下次再扫到会就地合并、刷新数字，
  不会重复。所以可以放心每轮重扫，不必先查有没有。
- **`--sampled-at` 写这一轮读数的时刻**，用 `date` 的输出，不要手填整点。
  数字会过期，这一刻是它的保鲜期起点。
- 长文本一律走 `--deconstruction-file` / `--copy-analysis-file`：中文多行塞进 shell
  引号，丢字符的方式事后看不出来。

### 4. 用户在爆款详情点「让 AI 拆解 / 重新拆解」时

面板会把一条明确指令发进对话，包含：`hitId`、`platform`、`workUrl`、`benchmarkId`。收到这条指令时**不要新开 run、不要顺手产出选题**，只针对这一条作品执行：

1. `hamuna ops list hit --json` 核对它当前是否已有拆解字段（用户点「重新拆解」就整段重做，`--shot` 传全量镜头）。
2. 图文按 `work-deconstruction.md` 第七节拿原图 → 逐张看 → 回写 `--content-type image_text` + `--cover-url` + `--image` + 四块字段。
3. 视频按 `video-decomposition.md` 下原片 → 跑 `video-storyboard` 全流程并 `validate` 0 error → 回写 `--content-type video` + `--cover-url` + 全量 `--shot` + `--voiceover-file`。
4. 拆完回读 `hamuna ops list hit --json` 确认字段非空（没写回面板就只显示「待拆解」），向用户用一句话汇报落点；清理 `hamuna_files/temp/benchv/` 下的原片、帧与原图。

### 5. 不产出的东西

- **不做成选题。** `hit` 是观测，选题是「我们要做的」。要不要把它变成选题，
  由下面「最近爆款清单」从 hit 里挑，最多 3 条。
- **不再单独开一轮采集。** 抓 hit 和「最近爆款清单」「视频逐镜拆解」是同一轮里
  同一批作品的下游动作，不重复登录态 + 滚动。

## 最近爆款清单（从 hit 里挑进选题）

「规律」回答「他靠什么涨粉」，「清单」回答「他最近哪几条真的爆了」。选题两样都要：
规律告诉你往哪个方向做，清单给你具体的钩子、封面、开头去改。

**清单是 `hit` 的下游挑选，不是另一轮采集。** 上一步已经把过了门槛的作品逐条落成
`hit`（带拆解与文案分析）；这一节只是从 `ops list hit --json` 里挑最多 3 条，
改写成能落库的选题。

**只在拆解那一轮产出，不单独跑一趟。** 拆解本来就在读近 30 天作品流（不足 10 篇放宽到
90 天，口径见 `viral-patterns.md`），从中挑爆款条目
是顺手的事；为此再开一轮登录态 + 浏览器是白花时间。

- 判据就是 `viral-patterns.md` 第一节的**相对倍数**：点赞 ≥ 该号近 30 天点赞中位数的 3 倍。
  **约数可以算倍数，但不许跨账号比绝对值。** 同一账号内部，分子分母来自同一个 DOM 口径
  （都是「1.2w」这种约数），误差方向一致，相除之后方向仍成立；跨账号比「1.2w vs 8000」
  才是真的假的，因为两个号的约数取整规则可能不同。
- **必须标口径。** 用约数算出来的倍数写进 `--note` 时带上「按约数估算」，
  `--gap` 里写一句「互动数为约数，倍数为估算」。不标的话，下一个人会把它当精确结论继承。
- **最多 3 条**。爆款清单不是作品列表；挑多了等于把「他发了什么」整个搬过来。
  这条只管**台账产出**；评论采集读几条是另一件事（`commentScan.benchmarkWorks`，默认 5 条），
  两者不冲突：**读 5 条的评论区是为了捞线索，进台账的选题仍最多 3 条。**
- 每条落一条 `topic`，`--source benchmark`，**`--ref` 用这条作品的链接**（不是主页）。
  这是和下面「写 topic」那节的分工：那一节写的是「他这一类选题」，`--ref` 是主页；
  这里写的是「他这一条作品」，`--ref` 是作品页。
- `--note` 按 **`references/work-deconstruction.md` 第五节**的卡片写：
  倍数 / 选题 / 开头钩子 / 封面 / 结构 / **可借** / **不可借**。
  写「这条很火」等于没写；写「不可借」是因为只写可借，读的人会以为整套都能照搬 ——
  抄了他的题材、抄不动他的粉丝盘子，还可能踩搬运。
- **拆到「能直接改写成一句 `--angle`」就停。** 拆三层还找不到这样一句，这条不进清单
  （`work-deconstruction.md` 第三节）。
- `--hotness` 填这条的播放量（读得到才填，读不到不传）。热榜热度值不填。
  抖音播放量恒为 0，所以抖音清单几乎不填 —— 倍数用互动数算、写进 `--note`。

爆款清单跟着拆解一起过期：`--sampledAt` 写这一轮读的时刻，30 天后当历史看。
**一条 3 天前爆的作品今天还是那条作品** —— 清单里的条目本身不会变性质，变的是
「他还在这条赛道上吗」。后者归规律管。

## 视频逐镜拆解（每轮对标分析自动做）

对标账号的作品流里，**视频作品**满足两个条件就直接逐镜拆：发布在最近 7 天内、
点赞 ≥ 该号近 30 天点赞中位数 3 倍（口径见 `viral-patterns.md` 第一节）。这是分析对标这一步自己的产物，不等用户点名。

- 走 `references/video-decomposition.md`：四步（memory → survey → decompose → summary）、
  taxonomy、拆解包格式全在那里。
- **分镜主引擎是 `video-storyboard` skill**（`.claude/skills/video-storyboard/SKILL.md`）：
  `analyze` 产候选切点 / 联系表，`frame` 做 `t-0.1 / t / t+0.1` 三帧核对，写
  `storyboard.csv` 后 `validate` 必须 0 error，再 `export --format md`。旧的
  `references/frames.mjs` 只作历史兼容，不再作为主流程。
- **镜头级产物（storyboard.csv / timeline / shots / 复刻提示词）落
  `ops/refs/<platform>-<workId>/`**，不进台账 —— 那是逐镜细节，按 7 天 TTL 清掉。
  同一轮的**结论**（为什么爆、怎么写）进 `hit.deconstruction` / `hit.copyAnalysis`，
  两者不混：`ops/refs/` 是工作底稿，`hit` 是留在台账里的观测。
- **拆完沉淀可复刻模板**：按 `references/video-template.md` 提炼槽位骨架 / 同款配方 / 变量槽 /
  复刻提示词骨架，落 `ops/templates/video/<platform>-<workId>.md`（模板 ID
  `VT-<platform>-<workId>`）。该目录**不在 7 天 TTL 内**，是后续选题和制作的耐久输入。
  模板落盘后同步 `kb_save` 一份（`sourceKey=video-template:<VT-id>`，title 带模板 ID 与账号名，
  text 为模板正文）；同模板重拆覆盖旧文，不重复入库。新模板开头写 `状态：草稿`，只有用户点头才改 `已确认`（确认与三栏 / 表单见 `references/content-template.md`）。
- **可复用碎片**：拆出的单个零件（钩子 / 转折 / 金句 / 封面文案公式等）按 `../ops-intake/references/library-parts.md` 存 `ops/library/fragments/<platform>-<workId>/`；只留文字，不带原片字节，评论原文不进碎片。
- **图文笔记 / 文章**拆完若形式可迁移（口播讲解 / AI 动画讲解 / AI 混剪讲解 / 图文笔记 / 文章），按 `references/content-template.md` 产 `ops/templates/content/<platform>-<workId>.md`（`CT-`，`状态：草稿`）；剧情、舞蹈、纯音乐不建模板。
- 跨条规律照旧进 `rules`；拆解包只放单条的事实（镜头表、复刻提示词），模板只放可复用结构，三者不混。
- **审批次数 = 要拆的条数。** 先把这一轮要拆的清单算完，再一次下完原片。
- 帧、联系表和原片在 `hamuna_files/temp/`，拆完立刻删；`ops/` 下只留纯文字。
- 拆完一句交接：「这条的可复刻模板已落 `ops/templates/video/<platform>-<workId>.md`，
  镜头表能填进 `video_aigc` 的 `scenes[]`；要现在进制作吗」—— 制作不在这一步做。

## 结论落到哪

结论落现有台账或工作区耐久文件，不新造台账集合。

| 拆出什么 | 落到哪 |
|---|---|
| **他靠什么涨粉**（爆款拉新 / 稳定输出 / 系列养粉）、爆款选题类型、开头钩子、互动结构 | `hamuna ops add rule --source benchmark` |
| **可复刻视频模板**（槽位骨架 / 节奏 / 同款配方 / 变量槽 / 复刻提示词骨架） | `ops/templates/video/<platform>-<workId>.md`（见 `references/video-template.md`）；图文笔记 / 文章模板落 `ops/templates/content/<platform>-<workId>.md`（见 `references/content-template.md`） |
| **拆解碎片**（钩子 / 转折 / 金句 / 封面文案公式 / 版式片段等零件） | `ops/library/fragments/<platform>-<workId>/<nn>-<slug>.md`（见 `../ops-intake/references/library-parts.md`） |
| **账号级封面设计规范**（骨架 / 文字 / 文案公式 / 色彩 / 画面 / 品牌锤 / 爆款差异 / 可借不可借） | `hamuna ops add rule --source benchmark`，名称 `对标@<账号名> 封面设计规范`（已有则 update，见 `references/cover-design.md`） |
| **他近期过了门槛的单条作品**（含拆解 + 文案分析） | `hamuna ops add hit ...`（天然键 `(platform, workUrl)`，见上面「爆款抓取」） |
| **爆款拆解与视频模板进知识库**（供下轮 `ops-topic` 查） | `kb_save`：单条 `sourceKey=benchmark:<benchmarkId>:<workUrl>`；模板 `sourceKey=video-template:<VT-id>`；同 key 覆盖，不可用就跳过不编造 |
| 具体能做的选题（他做过、我们没做、且值得做） | `hamuna ops add topic --source benchmark`（Agent 落库先过 `ops-topic/SKILL.md`「自检门」，带 `--selfcheck-file`） |
| **最近爆款清单**（这一轮里真的爆了的那几条作品） | 同上，`ops add topic --source benchmark`，`--ref` 用作品链接，带 `--selfcheck-file` |
| 我们自己的起号方案（目标 / 节奏 / 支柱 / 前 10 条测试发什么） | 走 `ops-direction` —— **要人点头**（无人值守轮次没有人可问：不自己写方案，把结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再走 `ops-direction`） |

### 写 rule

```bash
hamuna ops add rule \
  --name "对标@露营老张 靠装备对比爆款拉新" \
  --rule "他的 4 篇爆款里 3 篇是两款装备的对比实测，占近 30 天作品的 1/4；篇均互动靠这几条拉起来，其余 8 条基本不动 —— 爆款拉新型，不是稳定输出型" \
  --source benchmark \
  --status proposed \
  --basis inference \
  --confidence 0.6 \
  --sampledCount 12 \
  --sampledAt "2026-11-20T15:00:00+08:00" \
  --evidence "2026-11-20 读 https://www.douyin.com/user/xxx 主页 12 篇（DOM 约数初筛），爆款 4 篇（来源：主页直取 + 点进单条作品页读页面自己取回的 aweme/detail 精确互动数）" \
  --gap "只读了最近 12 篇，没覆盖 3 个月"
```

硬要求：

- **`--source benchmark`** —— 这条规律是拆**别人**的号得来的。台账里它跟「我们自己复盘出的规律」
  是两回事：它描述的是对手在做什么，不是我们该照抄的。选题时它只能当**线索**，
  我们自己的复盘验证过、`status` 转 `active` 之后，才配当筛选条件。
- **`--status proposed`** —— 竞品规律默认就是提议。凭什么转 `active`？见 `ops-review`。
- **`--name` 以 `对标@<账号名>` 开头** —— 下次重拆时靠它认出「这条是拆这个号得的」，
  然后 **update 那一条**，不新开一条。台账里躺着两份说法相反的结论，比一条旧的更坏。
  「他靠什么涨粉」与「封面设计规范」各占一条，名称和落库方式见 `references/cover-design.md`。
- **`--rule` 要写得出「靠什么涨粉」** —— 「他主要做装备对比」是描述，
  「爆款拉新型：4 篇爆款里 3 篇是装备对比，篇均互动靠这几条拉起来」才是结论。
  `ops-direction` 要靠这条规则定起号方案，描述它用不上。
- **`--confidence` 按样本量给** —— 1 条样本 ≤ 0.3，2–3 条 0.5 左右，多次复现才给 0.7 以上。
  别硬写 0.9。
- **`--sampledCount` 是样本量** —— 看了多少**篇作品**。不是读了多少条评论（评论不读）。
  不写样本量，那个 0.6 是自说自话。
- **`--sampledAt` 写这一轮读数据的时刻** —— 保鲜期的起点。
- **规模（粉丝量级这类会过期的数字）写进 `--evidence`，不单开字段**，时间也写在证据里。
- **`--gap` 写这轮还欠什么** —— 「只读了 12 篇」「没拿到精确互动数」「评论区没看（不采）」。
  没看到的东西写进缺口，别猜数字填。

### 写 topic

```bash
hamuna ops add topic \
  --title "两款露营椅对比：哪把能塞进后备箱" \
  --platform douyin \
  --run-id run-xxxxxxxx \
  --source benchmark \
  --angle "实测视角：两把椅子收起来只差 2 厘米，后备箱放不放得下差在这一处" \
  --selfcheck-file ops/topics/<slug>.check.json \
  --ref "https://www.douyin.com/video/xxxxxxxx" \
  --note "对标@露营老张 的爆款选题类型，他的对比类篇均互动是其它类型的 3 倍"
```

**落库前先过选题自检门**（`ops-topic/SKILL.md`「自检门」）：对标拆解只提供需求 / 差异化证据，
五道硬门的 verdict + evidence、差异化门的 `similarity` 同质取证（`queries`、目标平台 + `"web"`、
每个平台至少一条 http(s) 结果链接、带对应标题 / 文案 / 评论反馈的 `samples`、`verdict`、`searchedAt`）、`selfCritique` 四问照样要补齐写进 `ops/topics/<slug>.check.json`，
跑 `node .claude/skills/ops-produce/references/selfcheck.mjs --stage topic --file ops/topics/<slug>.check.json`
退出码 0 再落库。Agent 新建不带 `--selfcheck-file` 会被 store 直接拒。

`--run-id` 指向拆对标这一轮的 run。拆对标本身就是「开一轮」的一种（P4 / P5 都算），
所以这一轮应该在 `ops-pipeline` 里已经建好；没建就先建，再回来落选题。

`--ref` 只放**一个 http(s) 链接**，说明文字写进 `--note`，不要拼成「URL + 一段话」。
store 会按域名和路径自动判 `kind`：

- 填**作品页**（`.../video/...`、`.../explore/...`）→ `kind=work`，这是「他这一条作品」。
- 填**主页**（`.../user/...`、`.../profile/...`）→ `kind=profile`，这是「他这一类选题」。

两条路都对，区别是这一条选题到底指「某一条爆款」还是「某个账号的选题类型」。
落爆款清单时必须用作品页，否则下游按 `kind=work` 筛爆款时这一条会被漏掉。

`--note` 说清是哪个对标的什么给了启发 ——「参考了对标账号」等于没说，下一轮没人知道该去看谁。

### 交出起号方案

拆完别自己写方案。**方案是方向，方向要人点头。**（无人值守轮次没有人可问：不自己写方案，把结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再走 `ops-direction` 提交）

这一段交给 `ops-direction`：它读 `ops list rule --json` 里 `source: benchmark` 的规则
（就是上面那条「他靠什么涨粉」），配上我们的定位和所处阶段，落成 goal / cadence / pillars。

交接时把这三样说清楚，`ops-direction` 才接得上：

1. **他靠什么涨粉** —— 单篇爆款拉新 / 稳定输出滚雪球 / 系列养粉，一句话。
2. **我们能借的那一条** —— 只有一条。七维全搬过去等于没拆。
3. **这条结论的样本量和采样时刻** —— 规则里的 `sampledCount` / `sampledAt`，
   它们决定这条结论还有多少天新鲜（30 天）。

同理，拆出「我们其实应该往 X 方向走」这类结论时，**不要自己改方向** ——
走 `ops-direction` 的修订流程，要人点头（无人值守轮次没有人可问：不自己改方向，把结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再提修订）。

## 红线

- **只读，不互动**：回评论、私信、加好友、点赞关注 —— 一律留给用户。
- **别人作品下的评论文字可用于获客线索 + 需求证据，不做内容拆解。** 这一节判爆款、判互动结构只看互动**数**；
  评论正文是 `ops-review`「自动抓评论」的输入，落成 `clues` 或需求证据；评论不进 `rules`。
- **不碰别人账号后台 / 私域数据**。公开主页、公开达人榜、用户贴的链接可以读。
- **规模写证据，不写字段**。粉丝量级这类数字会过期，过期后就是一句谎。
- **拿数据说话**。没数据就写进 `--gap`，别把推断写成结论。

## 不要做

- **不替 `ops-benchmark` 找对标** —— 找谁、落库、点头是那个 skill 的事。这里只拆已经落库的。
- **不替 `ops-topic` 选题** —— 这里只提供依据。七维打分是那一段的事。
- **不拆自己的号** —— 拆自己看 `ops-review`（那边有现成的口径和复现逻辑）。
- **不出报告文件**。结论落台账就够了，别再写一份 markdown 躺在那没人读。

## 交接

一句话说清**拆出了什么可用的结论**，不逐条复述字段：

「拆了@露营老张：他是爆款拉新型 —— 4 篇爆款里 3 篇是装备对比，占近 30 天作品的 1/4，
其余篇目不动。封面固定左上账号名 + 大字报主标题，爆款封面字更短、对比更强；周更 3 条固定周三晚上。
已落成 2 条规则（涨粉 + 封面设计规范）、2 条选题。要不要照着这个打法起号，你点一下 —— 我把方案提给方向那一段。」
