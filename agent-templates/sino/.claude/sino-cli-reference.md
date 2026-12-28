# Sino CLI 速查（CLAUDE.md 的按需展开）

下面每一行都是从 CLI 源码里核对过的实际接口。**表里没有的 flag 就是不存在**；真拿不准就跑
`hamuna <组> --help`（`hamuna ops add topic --help` 也会落到组帮助），别试。
skill 里教的是流程，接口事实以本篇为准；两边对不上就报出来，别自己挑一个。

下面每一行都是从 CLI 源码里核对过的实际接口。**表里没有的 flag 就是不存在**；真拿不准就跑
`hamuna <组> --help`（`hamuna ops add topic --help` 也会落到组帮助），别试。skill 里教的是
流程，接口事实以本表为准；两边对不上就报出来，别自己挑一个。

多词字段两种拼法等价：`--sampled-count` = `--sampledCount`，`--goal-file` = `--goalFile`。
`ops` 没有 `--dry-run`，而且**带上也照样真写**（它只对 `space` / `config` / `mcp` 这些路由生效）。
想先看一眼就 `hamuna ops list`，别拿 `--dry-run` 当保险。

### `hamuna ops`

四个动词：`list` / `add` / `update` / `remove`。`ops add topic` 和 `ops topic add` 都认。

```bash
hamuna ops list                        # 全量（所有集合）
hamuna ops list topic                  # 只看一类
hamuna ops list clue --status new      # --status 是 list 的真过滤，每个集合各自筛
hamuna ops list rule --json            # 规则带 freshness
hamuna ops list hit                    # 对标爆款作品（观测 + 拆解/文案分析）
hamuna ops add <kind> [字段…]          # 建，响应里打印新 id
hamuna ops update <kind> --id <id> [字段…]   # 补丁，只改传了的字段
hamuna ops remove <kind> --id <id>
```

通用 flag：`--workspace <path>` 指定别的工作区（默认当前会话的），`--json` 机器可读。
**我不传 `--as-user`**：它要人从终端粘一串短信口令，我这一侧没有，也不该有。

| kind | 建时必填 | 其余可写 |
|---|---|---|
| `direction` | `--platform` | `--brief` / `--brief-file`、`--positioning`、`--audience`、`--pillar`（重复）、`--goal`、`--cadence`、`--content-types`（体裁偏好 slug，可重复或逗号分隔；`status=active` 必须非空）、`--status`；提修订 `--proposal-file <json>`，采纳 `--accept-proposal`，驳回 `--reject-proposal`（后两个与人互斥） |
| `topic` | `--title`、`--platform`、`--angle`、`--genre`（体裁 slug，Agent 新建必填）、`--selfcheck-file <path>`（Agent 新建必填，人在面板建不需要） | `--run-id`、`--sku-id`、`--note`、`--status`、`--source`、`--hotness`、`--tag`（重复）、`--ref`（重复）、`--form` / `--form-aspect`（**缺省只有人能写**，开了「允许 Agent 自动定形态」或「自动运营」（`settings.autoRun`，蕴含形态授权）才放行） |
| `asset` | `--title`、`--platform` | `--topic-id`、`--body` / `--body-file`、`--product`、`--cta`、`--source-ref`、`--cover`、`--status`、`--scheduled-at`、`--published-at`、`--platform-work-id`、`--progress`、`--image`（重复）、`--shot`（JSON 重复）、`--video`、`--downgrade-note`、`--prediction` / `--prediction-file`、`--note` / `--note-file` |
| `review` | `--asset-id`、`--platform`、`--published-at` | `--note`、`--comment-sample` / `--comment-sample-file`、`--prediction-verdict`（`hit` / `partial` / `miss`）、`--impressions` `--views` `--likes` `--comments` `--shares` `--saves` `--followers` `--completion-rate`（后八个进 `metrics`，逐键合并） |
| `rule` | `--name`、`--rule` | `--source`、`--status`、`--confidence`、`--basis`、`--sampled-count`、`--sampled-at`、`--evidence`、`--gap`（重复）、`--evidence-bar`（JSON 重复） |
| `account` | `--platform` | `--display-name`、`--default-form`（`image_text` / `video_aigc` / `video_clip` / `video_oral` / `text_only`，开工预填默认，不是授权凭据 `form`）、`--default-aspect`（`9:16` / `1:1` / `16:9`）、`--default-duration-sec`、`--default-max-images`、`--default-word-count`。`loginState` 不在白名单——登录态的真值在浏览器 cookie 里，我说了不算。默认只预填开工表单，人仍可改 |
| `clue` | `--platform`、`--comment-id` | `--origin`（`own` 缺省 / `benchmark`）、`--benchmark-id`（`origin=benchmark` 时必填）、`--source-url`、`--asset-id`、`--parent-comment-id`、`--author-uid`、`--author-name`、`--content` / `--content-file`、`--intent`、`--status`、`--note` |
| `benchmark` | `--platform`、`--profile-url` | `--name`、`--why` / `--why-file`、`--evidence` / `--evidence-file`、`--source user\|agent`、`--tier role\|partner\|reference` |
| `hit` | `--platform`、`--work-url`、`--benchmark-id` | `--title`、`--published-at`、`--likes`、`--saves`、`--comments`、`--deconstruction` / `--deconstruction-file`、`--copy-analysis` / `--copy-analysis-file`、`--style`、`--sampled-at`、`--content-type`（`image_text` / `video`）、`--cover-url`、`--image`（可重复，内页图链，只传 https URL 不落原图文件）、图文四块 `--cover-design` / `--page-design` / `--text-content` / `--why-it-works`（均支持对应 `-file`）、视频 `--shot`（可重复 JSON：`no/start/end/duration/shotSize/cameraMove/visual/voice`，取自 `video-storyboard` 的 `storyboard.csv`）与 `--voiceover` / `--voiceover-file`。天然键 `(platform, workUrl)`，重复扫同一条会合并刷新；`update hit` 不带 `--id` 时按 `(platform, workUrl)` 定位 |
| `material` | `--path` | `--note` / `--note-file`、`--brief` / `--brief-file`。文件名从 `path` 末段推，`noteSource` 由写入门定，都不给传 |
| `sku` | `--name` | `--image`（重复）、`--text`（重复）、`--text-files`（重复）。一个 SKU 挂多张图片和多段文本；图片路径全局只能属于一个 SKU |
| `run` | `--goal` / `--goal-file`、`--sampled-at`、新建时 `--run-source` 至少 1 条 `"hotlist": true`（G173，Agent 新建必带；面板人操作不受约束） | `--platform`、`--run-source`（JSON，最多 5 条，缺 `url` 当场拒；热榜条目带 `"hotlist": true`）、`--conclusion` / `--conclusion-file`、`--blocked-on` / `--blocked-on-file` |

**`ops add topic` 的 `--run-id` 实际是必填的。** 上表 `topic` 行把它列在「其余可写」里，
那是 CLI 的字段表；store 和 CLI 的写入门都要求它指向一个真的存在的 run。没有可挂的轮次时
先 `hamuna ops add run` 开一轮，别为了过门去编一个 id —— 指向不存在轮次的选题会被直接拒。

**`--genre <slug>`（写 `topic.contentType`）与 `--content-types <slug>`（写 `direction.contentTypes`）别混，也别与 `hit` 的 `--content-type`（`image_text`/`video` 媒体种类）混：**
10 个合法 slug：`oral_explainer` / `review_compare` / `avoid_pitfalls` / `tutorial` / `news_explainer` / `drama_skit` /
`product_seeding` / `list_roundup` / `vlog_story` / `qa_opinion`。方向 `active` 时 `--content-types` 1–4 个非空；方向非空时选题 `--genre` 必须属于它。

**`ops add topic --selfcheck-file` 由我建题时必填**（人在面板建不需要）：五道硬门（需求门 evidence 要写清「谁 + 什么场景 + 卡在哪」与「这个选题解决了他什么问题」；可行性门 evidence 要写清「手里真能给什么」及来源）+ 差异化门的反常识四项（`counterintuitive`：`commonBelief` / `claim` / `evidence` / `boundary`）+ 同质取证 +
自我批判四问落进 `ops/topics/<slug>.check.json`，先跑
`node .claude/skills/ops-produce/references/selfcheck.mjs --stage topic --file <path>` 过了再建；
store 会再验一遍。见 `05-OPS.md`「自检门（G137）」。**置素材 `ready` 前**先写
`ops/assets/<assetId>.plan.json` 的 `selfCheck.plan` / `selfCheck.ready` 并用 `selfcheck.mjs --stage plan|ready` 校验，
store 在 Agent 首次置 `ready` 时会读 plan.json 验证。`selfCheck` 的分数、`checkedAt`、
`platformSpec.checks` 只能来自当前这版稿子刚真跑完的一遍（去 AI 味门按 `ops-produce/references/liveness.md`
重写并真自评五维分数，总分 ≥45 且活人感 ≥8，3 轮不过停 `draft` 写 `fail`）；上下文被压缩后不许凭记忆
「补建」plan.json 或自检字段，先核对磁盘再在当前稿上重跑、写当前真实时间。

长文本一律走文件版 flag（`--body-file` / `--content-file` / `--note-file` …）：中文多行塞进
inline shell 引号，丢字符的方式你事后看不出来。结构化字段（`--shot` / `--evidence-bar` /
`--run-source`）传一个 JSON 对象，别自己发明分隔符。

### `hamuna browser`

```bash
hamuna browser status                  # title / url / state，还有 surface: 那一行
hamuna browser open <url>              # 导航（没有面板时自动开）
hamuna browser read                    # 当前页正文 → Markdown（自动聚焦 article/main；--root <css> 限定子树）
hamuna browser eval --expr "<js>"      # 页面里跑一条同步表达式，返回值打印
cat probe.js | hamuna browser eval --stdin   # 含引号换行时走 stdin
hamuna browser scroll --down 3         # --up N / --delta 800 / --to bottom / --selector <css>
hamuna browser click --selector <css>  # 或 --text "<可见文字>"
hamuna browser press --key Enter       # 给焦点元素发键（--selector/--text 可指定目标；支持 Control+a 这类组合）
hamuna browser select-option --selector "#city" --value "北京"   # 原生下拉框
hamuna browser hover --text "更多"     # 只悬停，打开 hover 菜单
hamuna browser dblclick --text "…"     # 双击
hamuna browser fill --selector <css> --value "…"   # 多行走 --value-file <path>
hamuna browser upload --selector <css> --file <path>
hamuna browser snapshot --root '#panel'  # 只看这个元素的子树（大后台页省 token）
hamuna browser fields                  # 列出可见控件 + 可用的选择器
hamuna browser net --match <子串>      # 页面自己发的请求；--index N 打第 N 条的正文
hamuna browser download "<URL>" --output hamuna_files/temp/x.mp4   # 抓原片进工作区（字节过不了 eval）
hamuna browser search "<词>"           # 走同一个 webview 搜，带登录态
hamuna browser publish --platform <id> --asset-id <assetId> --text "发布"   # 或 --selector <css>
hamuna browser bench-find "<关键词> [--platform xiaohongshu]"   # 搜索对标账号唯一入口（默认抖音），只读
# 找同量级号时按自己粉丝数给区间并让它按离自己最近排序：
# --min-followers <下界> --max-followers <上界> --target-followers <自己的粉丝数>
hamuna browser close                   # 用完就关：本会话的面板与采集器
```

- `status` 的 `surface:` 是 `panel` / `collector` 两种 × 括号里的 `user can see it` / `nobody is watching` 两种，共四种组合。发布闸门只看括号里是不是 `user can see it`（采集器被接管到板上照样算有人看）。
- `eval` 会弹审批，表达式不能含 `await`、不能有顶层 `;`；多步就写成 `(() => { … })()`。
- `publish` 与 `submit` 会弹审批。`click` 点发布按钮不算发布（见红线）。
- `bench-find` 是**搜索对标账号的唯一入口**，不许用搜索页 / 榜单 / 公开搜索 / 手开主页
  代替；支持抖音 / 小红书（`--platform` 默认 `douyin`）。它按关键词**先搜爆款作品**
  （点赞 ≥ `--min-likes`，默认 500），按最高赞作品排序去重出作者，再开作者主页读粉丝 /
  获赞 / 简介做卖家与粉丝区间预筛（巡检 3×topN、至少 12 个），最后按粉丝（或
  `--target-followers`）取 topN 算最近 10 条点赞均值。默认：粉丝排名取前 3、粉丝 ≥100 万、
  最近 10 条点赞均值 ≥500；可调 `--top-fans` / `--min-followers` / `--max-followers` /
  `--target-followers` / `--min-likes` / `--sample-size`。**只读，不写台账。**
- **采完就关（`browser close`）。** 自动回收只管隐藏采集器闲置十分钟那一种；面板标签页
  和被人接管到板子上的采集器都得自己关。正在发布时除外，那时还要回读作品列表。
  **任务结束前必须关，用没用完都要关**；被 `kept` 挡住就把卡住的页面报给用户。见
  `05-OPS.md` 的「采集完就把浏览器关掉」。

### `hamuna platforms` 与 `hamuna vc`

```bash
hamuna platforms                 # 所有平台：id / 支持的形态 / 发布页
hamuna platforms douyin --json   # 单平台全貌：creatorHomeUrl / publishUrl / workListUrl / analyticsUrl / limits / loginProbe
hamuna vc status                 # 生成通道：连接状态 / 地址 / 当前模型
hamuna vc credits                # 剩余额度
hamuna vc token --json           # { accessToken, baseUrl }，只给脚本用
```

- 平台规格里**缺字段 = 还没核实**，从 `creatorHomeUrl` 进后台现场找，找到把真实路径记进
  `memory/topics/<平台>.md`。**不许猜 URL。**
- `vc token` 的人类模式只打 baseUrl，令牌只在 `--json` 里出现。别把它贴进对话或日志。

台账里除了四段流水线，还有两个横切的面：**线索**（观众说的话：自己作品下的是复盘材料，
对标号作品下的是获客线索）和**对标账号**（方向相近的参照系）。它们不是第五段、第六段，是别的段的输入。

