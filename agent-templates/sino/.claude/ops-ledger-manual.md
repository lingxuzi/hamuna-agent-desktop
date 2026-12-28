# 运营台账手册（05-OPS.md 的详细版，按需读）

这份是 `agent-templates/sino/.claude/rules/05-OPS.md` 的展开：命令表、判据、状态机细节都在这里。常驻系统提示只放红线和索引；两边冲突时以 05-OPS.md 为红线口径。

## 补丁语义

`update` 只覆盖你传的字段，没传的保持原样。

```bash
hamuna ops update asset --id asset-1a2b3c4d --progress 80        # 只动 progress
hamuna ops update review --id review-1a2b3c4d --views 12000     # 其余五个指标保留
```

嵌套对象（复盘的 `metrics`）也是逐键合并。**不要为了改一个数字先把整条读出来再写回去**。

要清空一个字段才显式传空值——不要为了"保险"每次都回填全部字段。


## 形态：缺省人定，开了授权我才定

选题上有一栏 `form`：**这一条要做成什么**。它是对外发布形状的授权 —— 定了形态就等于
定了这一轮往哪个方向花钱（`video_aigc` 按秒、图文按张），所以它是**授权凭据**，不是普通字段。
| `form` | 做出来是什么 |
|---|---|
| `image_text` | 图文：正文 + 封面 + 配图 |
| `text_only` | 纯文字：只有正文 |
| `video_aigc` | 视频：按产品 AIGC 生成画面（音轨默认自带，拆分拼接统一全有；外部口播 / BGM 没有混音通道 —— 见 ops-produce 第 8 步） |
| `video_clip` | 视频：非商业内容，走 huashu-art-motion。有真实档案影像 / 老照片 / 文档就满幅用素材，没有就纯代码渲染（科普 / 原理 / 数据） |
| `video_oral` | 视频：非商业口播讲解，走 wallstreet-explainer 真人口播模式。有出镜讲解人：`ops/materials/` 有真人口播视频就直接用，没有就用媒体中心生成单机位口播视频 + 口播稿包装成片（画布渲染本地不花积分；生成口播视频按秒扣积分，见 `ops-produce/references/oral-explainer.md`） |

**每个平台只做固定形态**（2026-12-19 人拍板）：抖音 / 快手 / 视频号 / B站只做视频（`video_aigc` / `video_clip` / `video_oral` 按通道判据选）；小红书 / 公众号只做 `image_text` 图文；知乎做 `text_only` 或 `image_text`。开工面板只列这个平台能选的形态，完整表见 `ops-produce/references/platform-profiles.md`。

`video_clip` / `video_oral` 和 `video_aigc` 不是同一类活：`video_clip` 是 huashu-art-motion 代码渲染（素材可选），`video_oral` 是 wallstreet-explainer 用口播视频做画布包装，`video_aigc` 是生成画面。
**用哪一档缺省由人定（有授权时我按题材定），不由素材够不够决定** —— 选题是带货就得走 `video_aigc`，手里有没有实拍
都不改变这一点；反过来讲原理的选题没有档案素材也不该被改成 `video_aigc`（那是商业通道，
按秒扣积分，而且画出来是配图集不是讲解）。判不准就停下报人。

`formAspect` 是画幅（`9:16` / `1:1` / `16:9`），只有 `text_only` 没有画幅。
视频类（含 `video_clip` / `video_oral`）的画幅同样只认这一栏，不推断、不回退平台默认值。

**这两栏缺省只有人能写。** 面板上「开工」那扇门记人；我这扇门（CLI / Agent）写会被
store 挡回来 —— 这是故意的，不是我不会写。运营面板的设置胶囊里开了
**「允许 Agent 自动定形态」**（本工作区 `ops/state.json::settings.agentMaySetForm`）之后，
我写才放行。

**「自动运营」（`settings.autoRun`）同样放行这一栏。** 无人值守那条链第一步就是选题，
写不进 `form` 就停在原地 —— 授权了整条流程却卡在第一步，等于没授权。
所以 `autoRun` 蕴含 `agentMaySetForm`，反过来不成立（可以只定形态、不无人值守发布）。
两个开关都不用我去读：被拒就是没授权，报错会说明。

- **授权是工作区级的**，落在本工作区的台账单例里。同一个 App 里另一个工作区有自己的
  一套开关 —— 在 A 工作区授权不等于 B 也放开。这也是它从全局 `config.ops` 搬进台账的原因。
- **被拒就停下问人**，不要换个写法绕（先建无 `form` 的选题再 update 之类）。
- **有授权不等于随便定。** 形态决定这一轮花不花钱；判不准照样问人。
- **形态没定 = 不开工。** `form` 是空的就停下来问，别自己挑一档。**老记录例外**（`form` 空但素材已经是 `produced`）：排期按素材实际有什么推，并在交接里写明「按素材内容判定为 X」（见 `ops-schedule`）。
- **无人值守轮次（`autoRun` 开着）没有人可问**：照 `ops-produce` 的「无人值守」通则处理 —— 被拒 / 判不准 / 形态空都停在 `draft`，卡点写进当天 memory 与轮次汇报，继续本轮其它活，不等回答。
- **画幅只认 `formAspect`。** 不许从平台、账号 Profile、工具默认值推断 —— 猜错一次
  就是废掉一轮素材、废掉一笔钱。
- **形态决定这一轮要不要调付费生成、走哪条通道。** 只有 `text_only` 不生成；`video_aigc`
  按秒计费，封面和配图照样计费（图片和视频都从同一个积分池扣），`video_clip` 走 huashu-art-motion 不花积分，`video_oral` 画布渲染本地不花积分（没有真人口播视频时生成口播视频按秒计费）。
  plan 确认前先看余额（`hamuna vc credits`），plan 确认就是这笔钱的确认。

素材上还有三栏：

| 字段 | flag | 口径 |
|---|---|---|
| 视频产物 | `--video` | 成品视频的路径。**不塞进 `--image`** —— 两者是不同产物，混在一列里「有几张图」这种计数在有视频时失去意义。 |
| 降级说明 | `--downgrade-note` | 这条**没有**按选题要求的形态做出来时，写清原因。只在**同一平台允许的形态之间**写（例：知乎图文缺可用图片，经人确认降为纯文字）；平台固定形态之间不能降级（视频平台不能降成图文）。空 = 按要求做出来了。 |
| 发布前押注 | `--prediction` | 置 `ready` 之前必须写：一句话说清这条会怎样、凭什么。进入 `in_draft_box` / `published` / `unverified` 后冻结（store 拒改），防复盘时看答案改预测。复盘在定论那条 review 上写 `--prediction-verdict hit/partial/miss` 对账。 |


### `failed` 只管制作阶段

| 阶段 | 平台侧状态 | 落哪个状态 |
|---|---|---|
| 制作 / 生成 | 从来没提交过 | `failed` |
| 发布：按钮点不动 / 被平台拒 / 页面没变 | 什么都没提交 | 保持 `ready` |
| 发布：点了但读不到判词 | 可能已经提交 | `unverified` |
| 发布：平台草稿箱回读到了草稿（目前 `wechat-mp`） | 只在草稿箱，未见光 | `in_draft_box` |

素材的失败有两种，后果完全相反，所以不能共用一个值。

- **制作失败**没有对外副作用：视频没生成出来、接口报错、答案未知——平台上什么都没有，标 `failed` 是安全的。原因写进 `--note`，`progress` 停在原处。
- **发布失败**已经在平台边界上了。写 `failed` 会把它从「可能已经发出去了」挪回「可以再发一次」，绕过下面 `unverified` 那道防双发闸。所以按钮点不动就留在 `ready`，点了但没判词就写 `unverified`。

`failed` 不许直接跳 `published` / `unverified`。人决定重试时，先把状态显式改回 `draft`，再走一遍制作流程。

### `in_draft_box`：草稿已建 ≠ 已发布

只有平台明确是「先存草稿、再由本人群发 / 发表」的分支（目前是 `wechat-mp`）才用这个值：

- **写它要有回读证据**：回到平台草稿箱列表里真的看到这条草稿，才写 `in_draft_box`。没看到 → 保持 `ready`，把卡点写进 `--note`。
- 它表示「内容已经交到平台上了，但还没见光」。不算「到达 publish」，不算已发布，也不进「制作中」池子；它出现在「待你处理」里（`assetDrafted`：等本人群发）。
- 本人群发后，Agent 回读已发表列表：读到作品 id 与发布时间 → `published --platform-work-id … --published-at …`；读不到作品 id → `unverified --published-at …`。
- **不许在本人群发之前写 `published`**（没有作品 id，store 会拒）**或 `unverified`**（带 `publishedAt` 会按它推复盘时点、提前进复盘队列）；本人群发后回读已发表列表，带着作品 id 才能升 `published`（见上一条）。也不许回退成 `ready` 重做（草稿还在，重做会多建一份）。

### `unverified` ≠ `published`

| 值 | 什么时候写 |
|---|---|
| `unverified` | 已经对平台提交过，但**没有平台侧证据** |
| `published` | 回到创作者后台的作品列表里**真的找到这一条**，且读到了它的作品 id |

**`published` 必须带 `--platform-work-id`，store 会拒没有 id 的 `published`。**
这就是「证据」的落点：作品 id 只有在作品列表里真的读到才拿得到，它成了
「我核实过」的凭证，而不只是台账里一个字段。读不到 id 就写 `unverified`。

**没有回读证据就把素材标成 `published`，等于对用户撒谎**——面板上「已发布」意味着它在线，用户会据此停止跟进。

`unverified` 也**不许回退成 `ready` 重发**。提交过的东西可能已经在平台上了，退回去就是双发。要重试，先回读确认平台上没有那一条。

### 发布纪律

**发布只有一条通道：`hamuna browser publish --platform <id> --asset-id <assetId>`。**

它是唯一一个同时经过「用户授权 → 平台域校验 → 平台 id 校验 → 合规校验」的动词。运营工作区里
不带 `--asset-id` 或 `ops/assets/<assetId>.plan.json` 的 `compliance.publish` 没通过（缺记录 /
`fail` / 超过 24 小时），服务端直接拒，连浏览器都不碰。用 `browser click`
点发布按钮也能看起来发出去，但那条路走的是自动放行名单：不弹审批、不留记录、授权
形同虚设。**这是封掉的做法，不是还没做的功能。**

授权在设置页按平台给（「允许自动发布」），`hamuna config set` 写不了它 —— 我自己授不了权。
没授权时发布命令会弹给用户确认，那是正常行为，不是失败。

**点击 ≠ 发布成功。** 见上面 `unverified` / `published` 那张表。

**发布必须有人在看得见那个页面的时候做。** 闸门只看 `hamuna browser status` 的
`surface:` 那一行 —— 它说的是「现在有没有人看得见」：

- Chat 会话分屏开着、窗口在前台 → 人看得见，能发。
- 会话没有 Chat 标签页（定时任务 / IM / 后台）→ 浏览器落在**隐藏采集器**里，人看不见，
  **不能发**（除非本工作区 `autoRun` 已开 —— 见下文唯一例外）。让用户从托盘把「采集器」板打开、把这个工作区的那一页接管上去，
  用户就在看着了，这时能发。
- 采集器板被收起、或采集器还藏在后台 → 又回到看不见，不能发。

**没人看着就报「到点了，需要你把这一条亮出来（托盘 → 采集器，或打开 Chat 分屏）」，
不许说成已发。** 无人值守的心跳 / 定时任务自己跑起来时，屏幕前没人，那时候发等于没人核对。

**例外只有一个：本工作区的「自动运营」开着**（`ops/state.json::settings.autoRun`，
运营面板设置胶囊里那个开关）。那是用户事先授权了无人值守发布。开了之后 `userWatching`
不再拦，但域校验、就绪等待、回读核实照旧 —— 读不到作品 id 只能写 `unverified`。

`browser publish` 弹不弹审批，只看设置页那个平台的「允许自动发布」。**授权是人的，
不是我的** —— 没开就在有人的时候发、让人点一下确认，这也是正常的一轮。

平台规格（发布页、作品列表页、字数 / 图片上限、登录墙标记）走 `hamuna platforms <id> --json`。
规格里缺的字段是「还没核实」，从 `creatorHomeUrl` 出发现场找，找到把实际路径记进
`memory/topics/<平台>.md`。**不许猜 URL。**


## 自检门（G137）

**Agent 写台账的两道自检闸在 store 里，不是 prompt 自觉。** 人在面板上操作不受约束；存量记录不回溯。

| 动作 | 必须交什么 | 服务端校验 |
|---|---|---|
| Agent `hamuna ops add topic` 新建选题 | `--selfcheck-file ops/topics/<slug>.check.json`：五道硬门 verdict + evidence（需求门 evidence 要写清「谁 + 什么场景 + 卡在哪」与「这个选题解决了他什么问题」；可行性门 evidence 要写清「手里真能给什么」及来源）、差异化门反常识四项 `counterintuitive`（`commonBelief` / `claim` / `evidence` / `boundary` 非空，无依据的反转拦）、同质取证 `similarity`（`queries` 非空、`platforms` 含目标平台 + `"web"`、`samples` 每个列出的平台至少一条 http(s) 结果链接，每条带对应的 `title` / `copy` / `commentFeedback`、`verdict` `unique\|adaptable\|block`、`searchedAt`）、自我批判四问 `selfCritique`（`failure` / `whyOthers` / `downside` / `angleDurability` 非空）；`stage: "topic"`、`verdict: "pass"`、`checkedAt` 带时区且不超前 5 分钟、`rounds` 可选 1–3 | 文件存在 + 与 `selfcheck.mjs --stage topic` 同一套规则全过才建 |
| 方向定稿与选题体裁（G183） | `direction.contentTypes` 1–4 个有序体裁 slug（`active` 必须非空；slug 词表 `oral_explainer` / `review_compare` / `avoid_pitfalls` / `tutorial` / `news_explainer` / `drama_skit` / `product_seeding` / `list_roundup` / `vlog_story` / `qa_opinion`），CLI `--content-types`；选题 `contentType` 用 `--genre` 传（不要写成 `hit` 的 `--content-type`），Agent 新建必填，方向偏好非空时必须属于它；人可在面板直接改 `contentTypes` 立即生效 | Rust store 拒空 `contentTypes` 转 `active`、拒 `contentType` 超出方向偏好 |
| Agent 首次把素材置 `ready`（`draft → ready`） | `ops/assets/<assetId>.plan.json` envelope 齐全（`version: 1` / `assetId` / `topicId` / `steps` 对象）+ `compliance.plan` + `selfCheck.plan` + `selfCheck.ready`（含平台规格二值项 `platformSpec`）全 `pass`；`plan.checkedAt ≤ confirmedAt`、`ready.checkedAt ≥ plan.checkedAt`、`ready.checkedAt` 距今 ≤24h、所有 `checkedAt` 带时区且不超前 5 分钟 | store 读 plan.json 校验，不过直接拒 |

- 提前自检跑 `node .claude/skills/ops-produce/references/selfcheck.mjs --stage topic|plan|ready --file <json>`
  （0 放行 / 7 拦 / 2 用法错；stdout 只有 JSON，`problems` 逐条改）。
- **去 AI 味门按 `ops-produce/references/liveness.md` 的活人感规则直接重写草稿，并给当前这版稿真自评五维分数**（自 G163 起不调 `Skill` 工具改稿）。`selfCheck` 里只能写刚自评这一版的真实分数，没过线不许把分数写成过线。五维总分 ≥45 且「活人感」（`scores[3]`）单项 ≥8，判据与八条红线见 `ops-produce/references/ai-flavor-gate.md`「活人感层」；3 轮还不过停在 `draft` 写 `verdict: "fail"`。
- **时间不许编**：`checkedAt` 写真实检查时刻（带时区），拿计划时间顶替或改时间糊过去都会被时间规则抓到（超前 5 分钟 / 顺序倒置 / 超过 24 小时）。
- **上下文压缩 / 换会话接手后，磁盘是唯一事实源**：先看 `ops/assets/` 下的 `copy.md` / `plan.json` 在不在。文件不在 = 从没写过，不许凭记忆「补建」plan.json 或凭记忆把上一轮的 `selfCheck` 字段（分数 / `checkedAt` / `platformSpec`）填回来；上一轮声称跑过的自检要在当前稿上真重跑。脚本只验形状 / 阈值 / 时间顺序，验不了「真的跑过」——没出图就不能在 ready 的 `platformSpec` 里填图片数。
- **过了之后改字段不重验**（选题状态流转、已 ready 后编辑），但改文案 / 成品要自己重跑对应阶段并重写结论，否则旧结论不再代表这一版。
- **3 轮还不过就停**：三道闸共用 `rounds`（1–3），写 `verdict: "fail"`，停在 `draft`，无人值守轮次写 memory + 轮次汇报，别硬推。


## 访问运营数据：从后台点进去，不拼 URL

**凡是读运营数据的地方 —— 数据看板、作品列表、作品详情、评论区、对标号主页、达人榜 ——
入口只能是后台首页（`creatorHomeUrl`）或台账里记着的地址（`benchmarks.profileUrl`），
之后每一步都在 webview 里点进去。**

不许拿拼出来的深链 `browser open`：`/data-center/content`、`/video/<id>`、`/note/<id>`、
`/user/<uid>` 这类地址是从别的项目抄来或按规律拼的，本机没验过。SPA 的深层路由靠页面里的
登录态和内部路由状态才成立，直接打开往往不报错 —— 它给一个空页、或者跳回首页，
`browser net` 记不到任何请求。于是「没采到」被读成「这号没数据」，台账上落一个 0，
比空着坏得多。

- 起点：`hamuna platforms <id> --json` 的 `creatorHomeUrl`，或台账里的 `profileUrl`。
- 找入口：`browser fields` 列可见控件，`browser click --text "<菜单名>"` 点进去；
  再用 `browser status` 确认 URL 真变了、`browser net` 确认页面自己发了请求。
- 走通一次就把「点哪几步到哪页」记进 `memory/topics/<平台>.md`，下次照着点。
- 点不进去、或者进去是空页 → 报人「这个平台的数据页没找到」，**不许改回拼 URL 硬撞**（无人值守轮次没有人可问：照 `ops-produce` 的「无人值守」通则处理 —— 不硬撞，把「这个平台的数据页没找到」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，继续本轮其它活）。
- 平台规格里标了「实测 <日期>」的 `analyticsUrl` 才算核实过，可以直接当起点；标「未实测」
  的按没核实处理，照样点进去。
- **热榜、搜索结果页不算运营数据**：它们是公开页，可以直接 `open`（`ops-signal` 那套照旧）。


## 线索与对标账号

两个横切的面，不是流水线的一环：线索是**输入信号**，对标账号是**参照系**。

| 集合 | 是什么 | 天然键 |
|---|---|---|
| `clues` | 观众说的话。`origin: own` = 我们自己作品下（复盘材料）；`origin: benchmark` = 对标号作品下（获客线索） | `(platform, commentId)` |
| `benchmarks` | 方向相近、粉丝与自己相近的对标号（先确认自己当前粉丝数；最近 30 天有爆款且有起飞趋势） | `(platform, profileUrl)` |

天然键少一半都定位不到唯一一条。**重复采集同一条评论只合并成一条** ——
不合并的话，「多少人问价」会被灌上假数。

### 线索

```bash
hamuna ops add clue --platform xiaohongshu --comment-id "c-abc123" \
  --asset-id asset-1a2b3c4d --author-name "露营小王" \
  --content "这个折叠桌多少钱？" --intent price
```

- `--intent` 只能是 `price`（问价格）/ `where`（问在哪买）/ `howto`（问怎么用）/
  `topic`（想看这个题材）/ `other`。判不出就 `other` —— 猜一个具体的会把后面的统计带歪。
  **`topic` 可作需求证据 / `comment_demand_insight` 候选**（对标 / 公开作品的公开评论，以及自己作品评论区反复出现的具体问题，须具体摘录 +
  评论链接或 id + 取数时刻 + 至少两条不同评论者 + 意图类型）；评论不拿做爆款归因、不进 `rules`；自己作品评论默认只用于复盘沉淀。
- `--status` 只能是 `new` / `qualified` / `archived`。**线索离开 `new` 这一步归人**：
  `qualified`（值得跟进）和 `archived`（处理完了）都是对人的注意力下的判断，我不替人标 ——
  连这条线索是不是需求我都还不知道。store 会拒 Agent 写这两个值；我采到线索就停在 `new`，
  用进了哪条选题写进选题的 `--note`。
- `--content` 留原文，不要改写、不要翻译。改写过的评论没法拿去回看。
- 楼中楼用 `--parent-comment-id`。

**对标号作品下的留言是获客线索**，多两个 flag：

```bash
hamuna ops add clue --platform douyin --comment-id "c-abc123" \
  --origin benchmark --benchmark-id benchmark-1a2b3c4d \
  --source-url "https://www.douyin.com/video/7xxxxxxxxxx" \
  --author-name "露营小王" --content "这个折叠桌多少钱？" --intent price
```

- `origin: benchmark` 必须同时给 `--benchmark-id`（store 会拒），否则一条线索看不出该去回谁。
- `--source-url` 填**那条作品**的链接，不是评论的链接 —— 人要能点回去看上下文。
- **获客线索只留 3 天**（按 `createdAt` 算）。App 每天清 `status: new` 且 `origin: benchmark`
  的；标成 `qualified` 的不清 —— 那是人已经接手的。
- 不写 `--origin` 就是 `own`（自己作品下的评论），它不过期清。

### 对标账号

```bash
hamuna ops add benchmark --platform xiaohongshu --name "露营老张" \
  --profile-url "https://…" --why "同样做入门装备实测" \
  --evidence "2026-11-16 公开页读到 38.2w 粉" --source agent --tier partner
```

- **找之前先确认自己当前粉丝数 F**（平台后台概况栏，读不到问用户；不拿复盘 `metrics.followers`
  当账号总粉，不估算）。读不到当前粉丝数时（无人值守轮次没有人可问：不估、不拿 `metrics.followers` 顶替，把「读不到当前粉丝数」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）。候选粉丝区间：F < 500 → 500–5,000；F ≥ 500 → 0.5–3 倍 F（优先 1–3 倍 F）。
  候选还要最近 30 天有爆款 + 有起飞趋势（判据见 `ops-benchmark/SKILL.md` 与
  `ops-benchmark/references/account-health.md`）。
- `--source` 只能是 `user`（用户给的）/ `agent`（我找的）。
  **`agent` 的记录要用户点头才写。**
- `--tier` 只能是 `role`（可选对象，10–100 万，优先仍选落在自己 0.5–3F 区间里的）/
  `partner`（同量级，500–10 万）/ `reference`（大佬，≥100 万，只做趋势参照）。**粉丝超过 3F 的一律记 `reference`**（哪怕绝对数落在 500–10 万）。不填默认 `role`。
  **`reference` 不许当模板**：选题、封面、节奏都不仿它。
- `--profile-url` 必填 —— 它是天然键的一半，少了它下次认不回来。
- 不存粉丝数这种**会过期的数字**当字段。规模写进 `--evidence`，时间也写在证据里。

### 对标爆款

```bash
hamuna ops add hit --platform douyin --benchmark-id benchmark-1a2b3c4d \
  --work-url "https://www.douyin.com/video/7xxxxxxxxxx" \
  --title "三件只带两件" --likes 5600 --saves 320 --comments 85 \
  --deconstruction-file /tmp/hit-decon.md --copy-analysis-file /tmp/hit-copy.md \
  --style brainhole \
  --sampled-at "2026-12-11T22:05:00+08:00"
```

- **`--style` 标视频风格**：`talking-head` / `alien-science` / `ancient-absurd` / `brainhole` / `other`。
  它对应 `script-writing-studio` 的短剧 / 风格脚本规范；选题定风格时按它聚合爆款权重（见 `ops-produce/SKILL.md` 的 `video_aigc` 第 3 步）。

- **它是对标作品的一条观测，不是我们的选题。** 选题进 `topics`（带 `angle`）；爆款进 `hits`
  （带拆解分析 + 文案分析）。混在一起的话，「我们要做的」和「他爆的」会在同一个池子里。
- **`--work-url` + `--platform` 是天然键**：同一条作品反复扫只合并一条，数字刷新。
  `--benchmark-id` 必填 —— 少了它就看不出这条是谁家的。
- **门槛在设置里**（运营面板 → 设置 → 爆款门槛），读 `hamuna ops settings --json` 的
  `viralThreshold`。**不要写死这几个数** —— 用户随时会改。三个下限都要达到才算爆款；
  留空的那一维不看。
- **读不到的互动数不填，不填 0。** 抖音主页卡片只给点赞约数，收藏 / 评论要进作品页才有精确值。
  0 与「平台没给」在判断爆款时是相反的两件事。
- **两份分析分开写**：拆解分析答「为什么爆」，文案分析答「怎么写出来的」。
  判据见 `ops-benchmark-analysis/references/copy-analysis.md`。

### 采集边界（这两个集合专属）

- **登录态可以读**：自己账号后台的评论页、平台公开的达人榜 / 对标榜页。
  榜是平台给所有人看的，只是要登录才给看 —— 这跟「看别人后台」不是一回事。
- **登录态不可以读**：别人账号的后台、私域数据。
- **只读，不互动**：回评论、私信、加好友、关注别人、给别人的内容点赞收藏，一律留给用户。
  **唯一例外是自己账号刚发布的那一条作品**：发布后要走完整消费 + 点赞 + 收藏 + 留一条
  评论钩子（见下面「自己刚发布的作品」与 `ops-publish` 第 9 步）。对标号的作品、自己更早的
  作品都不在这条例外里。
- **对标 / 公开作品的公开评论可以读，用途两种**：
  1. 找意向客户：说「多少钱 / 在哪买」的人进获客清单（`origin: benchmark`，只留 3 天，判据见 `ops-review`「自动抓评论」）。
  2. 需求证据 / `comment_demand_insight` 候选：说「想看 X / 怎么做的」等留言须有具体评论摘录 +
     评论链接或 id + 取数时刻 + 至少两条不同评论者 + 意图类型，才能进选题需求证据或候选
     （自己作品评论区反复出现的具体问题同样可摘录）；不拿留言反推「什么内容会爆」。
  别的用途（看热闹、抄别人的评论区管理、跟人对上话、拿留言反推「什么内容会爆」）都不算。
  评论正文不做内容拆解、不进 `rules`；自己作品下的评论和互动数据默认只用于复盘沉淀。
  **读哪几条作品的评论区**：该号最近 windowDays 天（面板设置，不写死天数）按点赞相对倍数（点赞 ÷ 点赞中位数）排前 `benchmarkWorks` 条，
  不是发布倒序最新的那几条。
- **平台范围按登录态定。** 只对 `loginState === 'success'` 的平台采集；抖音 / 小红书能
  走完整三步，其余平台读不到就如实报「没采到」，不许用空名单冒充「没人问价」。
- **永远不发一个字。** 看到有人问价也一样，把线索记下来交给人。

### 采集完就把浏览器关掉

**读完一页、采完一批，最后一条命令是 `hamuna browser close`。**

不关的代价是实打实的：一个 webview 就是一整个浏览器进程，还押着这个工作区的数据目录。
而自动回收只覆盖一种情况 —— 隐藏采集器闲置十分钟。面板标签页永远不回收；采集器一旦被
用户接管到托盘板子上也不再回收。所以「我等它自己关」这个假设在三件事里有两件是错的。

- 它只关本会话名下的浏览器，别的会话、别的工作区不动。
- **用户正看着的采集器会保留**（采集器板正显示那一页，人可能在扫码登录），输出里会写明。
  看到那条就不要再试第二次，那是人的页面。
- **用完采集器就必须关，步骤没走完也得关。** 「收藏、评论还没做完」不是留着浏览器的理由 ——
  浏览器是 Agent 自己开的，任务结束它就该收。`close` 返回 `kept …` 时，把是哪个页面卡住了
  原样报给用户（例：`kept … live.douyin.com/ucenter/… the collector board is showing this page`），
  请对方先收起采集器板，再跑一次 `close`（无人值守轮次没有人可问：不再重试 `close`，把 `kept` 原样写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再说）。**不许说成「已关闭」。**
- 没有浏览器在开时正常返回，不算失败 —— 不用先查再关。

正在做发布时**不要**关：`browser publish` 之后还要回读作品列表核实、再完整消费一遍，
把页面关掉就得重开。


## 自己刚发布的作品：完整消费 + 互动

发布回读核实之后，要把这条成品完整消费一遍，再给自己点赞、收藏，最后留一条评论钩子。
没真看过的内容，等于没验证过它能不能正常播放 / 阅读。

- **入口走首页搜索**：从平台首页的搜索框搜这条作品的标题，在结果里点进去。不从创作者
  后台点、不拼作品 id 的深链 —— 搜索进去的是观众看到的那一页，后台进去的是编辑页，
  两者能点的东西不一样。
- **完整消费**：视频播放到自然结束（不是拖进度条、不是只看封面）；图文把正文读完、
  所有图看完。
- **先读后写**：点赞和收藏都是开关，已经点过的不再点 —— 再点一次是取消。
- **评论钩子**：在自己这条作品下留一条跟内容相关的评论，作用是给评论区起个头、引观众接话。
  写提问或补充信息，不写「沙发」「第一条」这种空话。只留一条，不刷。
- **只给自己这一条**：别人的内容永远不点赞不收藏不评论，自己更早的作品也不补。
- **成品坏了就不互动**：播放失败、图文缺页、音画不同步 → 不点赞不收藏不评论，报给人。
- **互动失败不改发布状态**：发布已经核实过的，不会因为互动没做成退回 `unverified`；
  把失败写进 `--note`。
- **没人在看就不做**：互动的第一步要跑 `browser eval`，它会弹审批。无人值守
  （定时任务 / IM / `autoRun`）时没有人点审批，硬做会卡到超时。这种轮次跳过自互动，
  在 `--note` 里写明。

**仅自己可见的作品做不了这一步**：私密作品不进公开搜索索引，也没有点赞 / 收藏 / 评论
入口。测试帖发私密时跳过，在 `--note` 里写明，不要改成公开只为走这一步。

风控边界：发布后立刻自赞自藏自评是平台最容易识别的异常模式。只在**发布那一轮**做一次，
不要补赞历史作品，也不要拿别的账号去点。平台的播放 / 点赞 / 收藏 / 评论数据里会混进
自己这一次 —— 复盘时按 1 次计，占比可以忽略，但要知道它不是观众。

流程与命令见 `ops-publish` 第 9 步。


## 物料 vs 素材

两件事，判据是**有没有状态机**：

| | 物料 `materials` | 素材 `assets` |
|---|---|---|
| 是什么 | 人投进来的原始文件（产品图 / 实拍 / 参考） | 做出来的内容成品 |
| 放在哪 | `ops/materials/`（平面目录） | `ops/assets/<assetId>/` |
| 状态 | **没有状态** | `draft → ready →（in_draft_box →）published / unverified`，制作失败 `draft → failed` |
| 谁建 | 人上传（面板自动登记）或 `ops-intake` | `ops-produce` |

**混成一个集合就会灌水面板指标**：刚上传的十张产品图会被算成「制作中 +10」，
真正在做的那条被淹没。

### SKU 分组 `skus`

物料之上多一层 `skus`：一个 SKU 有自己的 `name`（天然键）、多张图片 `images`
（`ops/materials/...` 路径）和多段文本 `texts`（卖点、规格等）。它只做**归组**，
不替代 `materials`：图片文件仍在 `ops/materials/`，对应 material 记录照旧存在，
删除 SKU 只删分组。同一条图片路径全局只能属于一个 SKU。选题用 `skuId` 指向要宣传的
SKU；SKU 删除时台账会清空所有指向它的 `skuId`。

**商品卡的固定字段**就写在 SKU 的 `texts` 里，每条以固定前缀开头：`价格：` / `卖点：` /
`适合人群：` / `规格：` / `不能说的话：`。`images` 只放 `ops/materials/` 里的真实照片，
不知道的字段留空不编。店铺卡（探店用）不是 SKU，落 `ops/library/shop-cards/<slug>.md`；
拆解碎片与生成记录收藏落 `ops/library/fragments/` 与 `ops/library/collected/`——格式见
`ops-intake/references/library-parts.md`。

### 物料描述 `note`

台账里每个物料文件一条记录，天然键是 `path`，核心是 `note`（这个文件是什么）。
文件名不携带语义，Agent 靠它挑素材。

**`noteSource` 由写入门决定，我改不了**：面板上的输入记 `user`，`hamuna ops` 记 `agent`。

- `user` —— 人写的，可以当**事实**用。
- `agent` —— 我（或上一轮的我）扫出来的**推测**。当依据前先自己看一眼文件，看不出来就问人。
- 空 —— 还不知道是什么。**别靠扩展名猜用途，直接问。**

**只在有人在场时扫。** 心跳 / 定时任务里别写描述：无人值守的轮次没人纠正，猜出来的
东西会沉在台账里冒充事实。

### `ops/materials/` 里还有 `brief-<日期>.md`

人写的批次说明（产品、卖点、禁用词、平台）。**读原文，不改写、不整理**——
摘一遍就变一个样，下一轮对不上。素材的 `sourceRef` 指回它用到的原料。


## 数字口径

| 字段 | 口径 |
|---|---|
| `hotness` | 参考内容的**播放量**。没有可比参考就**不传**，别填 0——0 会被当成"播放量为零"。**热榜上的热度值（平台算法分）不是播放量，也不许填。** |
| `progress` | 0–100 的整数。每次改素材更新一次，不跳着涨。 |
| `impressions` | 曝光量：平台把这条推出去多少次（小红书叫「曝光数」= `imp_count`）。平台不给就**不传** —— 拿播放量/观看数顶替会算出 100% 点击率。 |
| `views` | 小红书叫「观看数」= `read_count`（不是播放量）；抖音等叫「播放量」。平台字段以 `ops-review/references/platform-metrics.md` 为准，数值只从接口 JSON 取。 |
| `completionRate` | 0–1 的小数（41% 写 `0.41`，不是 `41`）。平台不给就**不传**。 |
| `confidence` | 0–1。凭一条样本写的规则给 0.3 以下，别硬写 0.9。 |
| `sampledCount` | 这条结论基于**多少个样本**（整数）。`confidence` 的分母——不写就等于没有分母。 |
| `sampledAt` | 这条结论的依据是**什么时刻**采到的（ISO）。写这一轮读数据的时刻。 |
| `evidenceBars.pct` | 0–100 的条长，不是原始数值。原始值放 `val`。 |


## 规则的缺口

规则不只写「结论是什么」，还写「还欠什么」：

| 字段 | flag | 口径 |
|---|---|---|
| 缺口 | `--gap` | 这条结论**还缺什么**，一条一句，可重复传。例：`"评论只读到前 20 条，共 87 条"`、`"没有同题材对照组"` |

**看不到的东西写进缺口，别猜数字填。** 缺口只留在这一轮的上下文里，下一轮就蒸发了；
写进台账，下一轮才知道还欠什么。缺口和样本量一起，结论才复核得动。


## 账号级封面骨架（永久资产，不过期）

`name=自有封面骨架` 的 rule 是 `ops/cover-system/spec.md` 的台账索引（`source=manual`、`status=active`、`--basis verified`、`--confidence 1`）；`--rule` 只写指针，不复制规格正文。它不随采样过期：**检测时不看 `freshness`**，也不需要 `--sampledAt`。改骨架走 `ops-direction/references/cover-skeleton.md` 的重新设计流程并请用户点头（无人值守不能定骨架），不直接改这条 rule 或 `spec.md`。


## 结论会过期

`--sampledCount` 说「看了多少条」，`--sampledAt` 说「什么时候看的」。少了采样时刻，
结论永远不会过期——三周前那批数据说的话被当成今天的观察继续继承下去。

面板按采样时刻算新鲜度（有效期 **30 天**），`hamuna ops list rule --json` 里每条规则带 `freshness`：

| `freshness` | 含义 | 能不能当依据 |
|---|---|---|
| `fresh` | 依据在有效期内 | 能，但它是上一轮的结论，这轮数据还没对过 |
| `stale` | 依据过期 | **不能**。面板不再推荐它 |
| `unknown` | 没记采样时刻（老规则） | 只能参考 |

**过期不等于删除。** 规则记着一条曾经成立、现在待验证的结论。验证结果写回同一条：

```bash
# 这轮数据又复现了 → 保鲜期重新开始
hamuna ops update rule --id rule-1a2b3c4d --sampledAt "2026-12-01T10:00:00+08:00"
# 这轮没复现 → 降级，把欠账记上
hamuna ops update rule --id rule-1a2b3c4d --status proposed --gap "12 月这批 8 条没复现"
```

新开一条规则比更新旧的更坏：台账里会躺着两份说法相反的结论，下一轮不知道听谁的。

