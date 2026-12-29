---
name: ops-pipeline
description: >-
  运营主控。把 intake → direction/benchmark → topic → produce → schedule → publish → review
  串成一条可执行的闭环，决定当前该推进哪一段、什么时候交给哪个子 skill、什么时候停下来等人。
  当用户说「跑一轮运营」「从头到尾走一遍」「现在该做什么」「接着推进」「把这条做完发出去」，
  或者你需要在多个 ops-* skill 之间做路由、判断卡点、汇报整轮进度时，用这个 skill。
  它不替代子 skill 的细节规则；它负责调度、边界和交接。
---

# ops-pipeline — 运营主控

这个 skill 是运营循环的调度台，不是另一份业务细则。细则在各子 skill 里；这里决定**现在做哪一步、交给谁、什么条件才能往下走、什么情况必须停**。

台账纪律见 `05-OPS.md`：`ops/state.json` 只通过 `hamuna ops` 读写，绝不直接编辑。

## 循环总览

```text
intake → direction/benchmark → topic → produce → schedule → publish → review
   ^                                                                      |
   |                                                                      |
   +-------------------------- rules / clues / gaps -----------------------+
```

不是每次都从 intake 开头。大多数时候是从当前台账状态进入循环中段：有到点要发的就发，有 ready 没排的就排，有选题待做的就做，有数据待复盘的就复盘。

## 每轮开跑前：清过期拆解产物

对标拆解会留两类中间产物，都在工作区里：

| 路径 | 是什么 |
|---|---|
| `ops/refs/<platform>-<workId>/` | 纯文字拆解包（timeline / shots / 复刻提示词） |
| `hamuna_files/temp/benchv/` | 原片与抽帧 |

**每轮开跑先删 mtime 超过 7 天的目录。** 原片和帧是别人的版权素材，7 天是兜底上限，
拆完当场就该删；文字包过期后也清 —— 旧拆解的方法论会和新规则漂移，留着只会误导下一轮。
删之前确认目录里的结论已经落进台账（`ops add rule` 或 `topic --source benchmark`），
没落的先落再删。

**`ops/templates/video/` 不在清理范围。** 那里是对标拆解沉淀的可复刻模板（纯文字、无版权
素材），是后续选题与制作的耐久方向；它不随拆解包的 7 天 TTL 删除。同样不清理的还有
`ops/templates/content/`（图文 / 文章模板）与 `ops/library/`（素材库零件）。

## 每一轮是一张 run

`runs` 记的是**这一轮看过什么、定下什么、停在哪**。它不替代任何一段，只把「当初为什么
这么选」固定下来。七天后再看台账，没它就只剩一串 `sourceRefs` 链接 —— 热榜几分钟一刷，
点开已经是另一个东西。

**只有会出选题的轮次才开 run。** 扫热点出选题（P4）、对标拆解出选题、冷启动定方向出选题（P5）
是开一轮；把已排期的发出去、把做好的素材排上（P0–P3）是接着干已有的活，不新开。给每段操作
都套一张 run，台账里会堆满一条选题都没有的轮次，面板第一屏全被它们占掉。
**新建 run 必须带 `--goal`、`--sampledAt` 和至少 1 条 `"hotlist": true` 的 `--run-source`**
（store 会拒空 / 拒 Agent 新建的无热榜轮次，G173）：没有目标就不知道这一轮要看什么，
没有采样时刻就分不清输入过期没有，没有热榜条目就说明这一轮根本没扫全网热点
（`run-41ef0e50` 看过 5 条全是链接抓取，面板「看了什么」里一条热点都没有）。

**开新轮之前先看上一条收没收尾。** `hamuna ops list run --json` 取 `createdAt` 最新的一条：
`conclusion` 与 `blockedOn` 都空 = 它既没写结论也没交代停在哪，这一轮烂尾了。
在它上面叠一轮新的，两轮的「看过什么」会混在一起，而台账上看不出哪一轮是废的。
**store 会直接拒新建**，报错里带着上一条的 id 和处理办法 —— 不要在它上面硬开。

**用户说「另开一件新工作 / 换件事做」时（G189），不要等走到 `ops add run` 才看上一轮。** 同一个
工作区只有一张台账，新会话不是新工作：最新一轮没收尾（`conclusion` 与 `blockedOn` 都空）时，
先用 `AskUserQuestion` 问人 —— 题目说清「上一轮还没收尾：<`goal` 一句话>」，选项「废掉上一轮，
开新工作」（推荐）/「继续上一轮」；选了废掉再问一题「上一轮没做完的选题怎么办」：「一起丢掉」
（逐条 `ops update topic --id <id> --status dropped`）/「留着」。不许闷头顺着台账接着做旧活，
也不许不处理旧轮就硬开新轮。最新一轮已收尾就直接按新工作开新轮，不问。无人值守没人可问，不适用。

三种处理，按「知不知道上一轮怎么结束的」分，不按新旧分：

| 情况 | 怎么做 |
|---|---|
| 知道（干到哪、为什么停） | **补写**：`ops update run --id <上一条> --conclusion-file …`，再开新轮。补记不是替人决策 |
| 不知道，有人在 | **停下问人**：继续用这一轮，还是作废 |
| 用户要另开新工作，有人在（G189） | **`AskUserQuestion`**：继续上一轮 / 废掉上一轮开新工作；废掉后再问旧轮没做完的选题一起丢掉还是留着 |

**无人值守这一档根本不进入上面两步。** `autoRun` / 定时任务 / IM 从不新开 run —— 它接着
最新一条干，`--run-id` 指向它，结束时照常回写 `conclusion`。所以「旧轮没执行完就叠新一轮」
在无人值守里不存在，它留下的 run 总有结论，下一次有人在的会话不会被这道闸拦下。

**续跑不碰 `sources`。** 它是**开轮那一刻**的榜的快照（≤5 条，写入即整体替换）。续跑每天
把新扫到的榜再写一次，就会覆盖掉上一轮「当初为什么这么选」——那正是 run 存在的理由。
续跑看到的新东西写进 `memory/YYYY-MM-DD.md` 和这一轮的汇报。

人答「作废」也**不要 `ops remove run`**：

```bash
hamuna ops update run --id run-xxxxxxxx \
  --conclusion "作废：用户决定另开新工作"
```

store 要求旧轮先有 `conclusion` 才放开新建，所以作废先写这一句，`ops add run` 拿到新轮 id 后
再把「；由 <新轮 id> 接替」补进旧轮 `conclusion`。选了「一起丢掉」的旧轮选题逐条
`hamuna ops update topic --id <id> --status dropped`。

选题的 `runId` 指着这一轮，删了 run 那条选题就从所有轮次里消失，而 store 不会拦 ——
留下的是一条谁也不属于的选题，面板轮次视图里空一块，台账本身没有异常可查。

**开一轮的顺序：**

1. **定目标。** 一句话写清这一轮要拿到什么（「给干菌子找一条能做的角度」），不写成清单。
2. **扫输入。先跑 `ops-signal` 扫全网热榜（G173，每轮必跑，不是可选）。** 没跑过
   `ops-signal`、手上没有本轮简报就没有资格开 run —— `--run-source` 里**至少 1 条必须来自
   本轮热点简报并标 `"hotlist": true`**，store 和 CLI 都会拒 Agent 新建的无热榜轮次。
   交互式扫榜用 browser（Chat 分屏就是）；无人值守轮次（心跳 / IM / 定时任务）用 `curl`
   打聚合接口，见 `ops-signal` 的 `hotlist-sources.md`。**落库只记综合分最高的 5 条**
   （`--run-source` 最多 5 个，store 和 CLI 都会拒第 6 个；其中至少 1 条是热榜条目）。
   扫榜仍是全量喂给模型 —— 少喂一条就漏一条机会，别因为这里有个 5 就把预筛加回扫榜。
3. **开 run**，把目标、采样时刻、输入快照一次写进去（热榜条目带 `"hotlist": true`）：

```bash
hamuna ops add run \
  --workspace ~/.hamuna/projects/sino \
  --platform douyin \
  --goal-file goal.md \
  --sampledAt "2026-12-02T21:43:18+08:00" \
  --run-source '{"url":"https://www.douyin.com/hot/2775989","title":"为这口中国味道打call","metric":"newsnow 无热度值","hotlist":true}' \
  --json
```

4. **选题带着 `--run-id` 落库**，把上一步打印的 id 传进去，这一轮才和产出接上。
5. **收尾回写 `conclusion` / `blockedOn`**：

```bash
hamuna ops update run --id run-xxxxxxxx --conclusion-file conclusion.md --blockedOn-file blocked.md
```

这一轮停在哪个门、为什么停，不回写就没人知道 —— 面板上这一轮会停在「看过什么」，
读的人以为你还没干完。

> **`sampledAt` 填数据自己的时间，不是 `now`。** newsnow 的响应带 `updatedTime`，
> 缓存 30 分钟；拿 `date` 填等于把这份榜说成比它实际更新的样子。
>
> **`sources` 存快照，不是只存链接。** `url` / `title` / `metric` 都是当时读到的原文。
> `metric` 不解析成数字 —— 播放、点赞、算法分是三种量，解析了就得回答「是哪一种」。
>
> **最多 5 条，按综合分取前 5，不是先来先记。** 一轮扫榜动辄上百条，全存下来面板
> 「看了什么」就是一堵墙，而其中绝大多数关联度是个位数，对「当初为什么这么选」没有
> 贡献。快照的用途是**复核决策**：留那 5 条真正在候选池里的。
>
> **这不是「只扫 5 条」。** 采集和落库是两层：采集全量（漏一条就漏一个机会），落库取前 5。
>
> **run 没有阶段字段，也没有 `--stage`。** 走到哪由产出反推（`topic.runId` → 素材 →
> 排期 → 发布 → 复盘）。写一份就是第二份真相，改挂子项时两边必然漂移。
>
> **`conclusion` 是方案草稿，不是 `form` 的后门。** `form` / `formAspect` 缺省仍只有人能写（开了「允许 Agent 自动定形态」**或「自动运营」（`settings.autoRun`，它蕴含形态授权）** 才放行），
> store 会挡住 Agent 的写入。

## 先看现场，再决定动作

每次接手先拿事实，不凭印象：

```bash
hamuna ops list --json          # 全量，一次拿齐
hamuna ops list run --json      # 最近这几轮走到哪
hamuna ops list asset --json    # 只看素材
hamuna ops list topic --json    # 只看选题
```

> **kind 必须用单数**：`direction / benchmark / run / topic / asset / review / rule / account / clue`。
> 写复数（`assets`）不会报错 —— `ops` 的动词只有 `list / add / update / remove`，认不出的
> 词静默兜底成「读全量」，你会拿到全部记录并误以为是单个 kind 的结果。`stats`、`get`、
> `due` 同理，全都不存在。要看某条细节自己从 `--json` 里挑。

只拉当前决策需要的范围。

扫完后按下面的优先级判断当前动作：

| 优先级 | 信号 | 动作 | 交给 |
|---|---|---|---|
| 冷启动（最先） | 冷启动初始化未完成（按 `../ops-direction/references/cold-start.md` 检测：画像必填项 / 已登录平台 active 方向 / 封面骨架任缺一） | 优先续接冷启动 grilling（从第一缺项问起、答一项写一项；无人值守只写 memory + 轮次汇报，不假装问人） | `ops-direction` |
| P0 | 有 `ready` 且 `scheduledAt` 已过，且用户看得见浏览器页面（Chat 分屏在前台 / 采集器被接管到板上，`surface:` 显示 `user can see it`）；或本工作区 `settings.autoRun` 为 `true`（不管有没有人看；`autoRun` 只放行「有人在看」，平台「允许自动发布」审批闸仍要设置页开着，我读不到，卡审批就停下写 memory 报人，见自动档引用块） | 走发布 | `ops-publish` |
| P0 | 有 `ready` 且 `scheduledAt` 已过，但没人在看页面（`settings.autoRun` 为 `false` 时） | **只提醒，不发布** | 向用户报告，等页面亮出来 |
| P1 | 有已投放素材缺复盘（投放后有数据窗口） | 补复盘 | `ops-review` |
| P2 | 有 `planned` 选题或用户点名要做的素材 | 做素材 | `ops-produce` |
| P3 | 有 `ready` 但没排期 | 排期 | `ops-schedule` |
| P4 | 有方向但缺可执行选题；或热点有更新但没出简报 | 选题 / 扫热点 | `ops-topic` / `ops-signal` |
| P5 | 冷启动/方向缺失/方向过期 | 定方向、找对标 | `ops-direction` / `ops-benchmark` |
| P6 | `ops/materials/` 有文件没登记 / 有登记没描述 | 物料入库 | `ops-intake` |

> **P2 的状态是 `planned`**，不是 `approved/doing` —— 选题状态只有
> `idea / planned / produced / dropped` 四个值。
>
> **P4 每条路都先过 `ops-signal`**：`ops-topic` 每轮开工必先跑 `ops-signal` 扫全网热榜
> （G173），不自己另写扫榜流程；「热点有更新但没出简报」也由 P4 直接引到 `ops-signal`。

优先级是默认路由，不是死锁。用户明确指定“先做 X”时，按用户指定走，但要把跳过的前置风险说清楚；
用户说“另开一件新工作 / 换件事做”时，先按「开新轮之前先看上一条收没收尾」用 `AskUserQuestion`
问清继续上一轮还是废掉上一轮开新轮（G189），不要被 P2 的旧 `planned` 选题带回旧活。

## 阶段契约

每一段只认自己的输入、产出和完成信号。不要跨段偷做。

### 1. Intake — 物料入库

- **进**：`ops/materials/` 里有文件还没登记，或登记了但没描述。
- **做**：一个文件一条 `material`，写清「这是什么」；判不出的留空并问人（无人值守轮次没有人可问：照 `ops-intake/SKILL.md` 的「只在有人在场时扫」不扫不猜，把文件名写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再问）。
- **出**：台账里每个物料文件都有记录，Agent 挑素材时有依据。
- **不做**：不建 `asset`（那是成品，`ops-produce` 的事），不搬文件。
- **交接**：入库完成后回到主控；是否立刻做选题看用户意图和方向是否清楚。
- **Skill**：`ops-intake`

### 2. Direction / Benchmark — 方向与参照

- **进**：用户给了模糊方向、账号冷启动、或现有方向缺数据支撑。
- **做**：方向拆解、阶段打法、对标候选与拆解。
- **出**：`directions` / `benchmarks` / 可复用 `rules` / 候选 `topics`。
- **门槛**：候选对标、方向修订、起号打法要让用户确认后再落“生效”状态；候选可先落库但要标清状态（无人值守轮次没有人可问：不落“生效”状态，把候选与结论写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人时再提请点头）。
- **Skill**：`ops-direction`、`ops-benchmark`、`ops-benchmark-analysis`

### 3. Topic — 选题

- **进**：方向明确，有素材/规则/热点/对标输入。
- **做**：判断值不值得做，给出选题记录。
- **出**：台账里的 topic，带判断依据。
- **门槛**：不写正文、不画封面、不改已有选题状态。有人交互时用户点头后才进入制作；`autoRun` 开着（自动档）由主控按 `ops-topic` 选一条落 `topic` 直接交 `ops-produce`，中间不停下来问。**Agent 新建选题必须过自检门**：写 `ops/topics/<slug>.check.json`（五道硬门 + 需求门写清「这个选题解决了我什么问题」并自检题够不够小 + 可行性门写清手里真能给什么 + 同质取证 + 自我批判四问）、`selfcheck.mjs --stage topic` 退出码 0、落库带 `--selfcheck-file`；缺文件 / 不过 store 直接拒（`ops-topic/SKILL.md`「自检门」）。
- **Skill**：`ops-topic`

### 4. Produce — 制作

- **进**：用户确认的 topic（`autoRun` 开着时含主控在自动档落下的 `topic`），或用户明确点名的素材。
- **做**：按形态出正文/脚本/封面/配图/视频，更新 progress。
- **出**：内容成品落盘，asset 变 `ready`（或明确阻塞原因）。
- **门槛**：形态/画幅未定不调付费生成；不伪造完成；未授权时不自己改 `form/formAspect`（开了「允许 Agent 自动定形态」或「自动运营」才放行，见 `05-OPS.md`）。做封面 / 首图前先检测账号封面骨架（`ops/cover-system/spec.md` + 画幅样张 + `自有封面骨架` rule）；缺失时有人在先走重新设计确认，无人值守停 `draft`（见 `../ops-direction/references/cover-skeleton.md`）。**Agent 首次置素材 `ready` 前**，`ops/assets/<assetId>.plan.json` 的 `compliance.plan` + `selfCheck.plan` + `selfCheck.ready`（含 `platformSpec`）必须全 `pass` 且过时间规则（`selfcheck.mjs --stage plan|ready`）；store 校验不过直接拒（`ops-produce/SKILL.md`「制作自检：三闸落盘」）。
- **Skill**：`ops-produce`

### 5. Schedule — 排期

- **进**：`ready` 素材，用户给了时间或要求排期建议。
- **做**：写 `scheduledAt` / `platform`。
- **出**：素材有明确投放时间和平台。
- **门槛**：排期不是发布。`autoRun` 没开时不要写「到点自动发布」；开了则由到点的心跳 / 定时任务按 Publish 门槛无人值守发（平台「允许自动发布」未开时会卡审批，见「自动档」引用块）。
- **Skill**：`ops-schedule`

### 6. Publish — 发布

- **进**：`ready` + `scheduledAt` 到点 + 下面**任一**：有人看得见那个页面（`hamuna browser status` 的 `surface:` 显示 `user can see it`）；**或** `hamuna ops settings --json` 里 `settings.autoRun` 为 `true`（本工作区已授权无人值守发布；发布那步仍要设置页该平台开「允许自动发布」，`autoRun` 不放开平台审批闸，见「自动档」引用块）。
- **做**：通过 `hamuna browser publish` 发布并回读核实。
- **出**：`published`（有回读证据）或 `unverified`（发出但核实失败）。
- **硬门槛**：
  - 只有 `hamuna browser publish` 是合法发布动作。
  - 没人看得见那个页面就不发布（**除非**本工作区的 `autoRun` 已开）。采集器还藏着、或板子被收起，都算看不见 —— 那是「请用户接管到采集器板」，不是终点。
  - 没有回读证据不写 `published`。
  - 心跳、定时任务、无人值守流程**在没开「自动运营」开关时**，只有 `surface:` 显示 `user can see it`（有人正看着那个页面）才能发布，否则只能提醒；开了则视为事先授权、无人看也能发（见「心跳 / 定时任务 / 无人值守」两档）。**平台「允许自动发布」审批闸不归 `autoRun` 管**：没开时无人值守会卡审批，停下写 memory 报人。
  - 一轮只发当前确认的那条，不顺手批量发。
- **Skill**：`ops-publish`

### 7. Review — 复盘

- **进**：已发布/已投放素材有表现数据或评论线索。
- **做**：录 reviews、提 clues、沉淀 rules。
- **出**：可复用规则和下一轮选题缺口。
- **门槛**：不编数据；样本弱就低 confidence；过期规则不能直接当依据。
- **Skill**：`ops-review`

## 状态与检查点

台账状态是事实来源；聊天里的“感觉做完了”不是。

| 对象 | 关键状态/字段 | 谁能推进 | 说明 |
|---|---|---|---|
| Topic | 选题记录、状态 | 有人交互时用户确认进入制作，`autoRun` 开着时主控按 `ops-topic` 落 `topic` 直接进制作；Agent 不擅自改状态语义 | 选题是决策记录，不是成品 |
| Asset | `draft` / `ready` / `in_draft_box` / `published` / `unverified` / `failed`（只有这六个） | 子 skill 按规则通过 CLI 更新 | `ready` 只表示可投放，不表示已投放；`in_draft_box` 只表示平台草稿箱已有、等人群发；`failed` 只用于制作阶段 |
| Schedule | `scheduledAt`, `platform` | `ops-schedule` | 到点是触发提醒条件，不是发布完成 |
| Review | `reviews` / `clues` / `rules` | `ops-review` | 规则要带采样/置信度/过期意识 |

用户检查点默认保留在这些地方：

- 方向/对标候选：人点头才当作生效依据。
- 选题：有人交互时人选了才做；`autoRun` 开着（自动档）由主控按 `ops-topic` 选一条落 `topic` 直接交 `ops-produce`，中间不停下来问。
- 发布：人明确同意、且有人看得见那个页面才发；或本工作区 `autoRun` 已开着（`hamuna ops settings --json` 的 `settings.autoRun: true`），到点无人值守发（仍要设置页该平台开了「允许自动发布」，否则卡审批，见「自动档」引用块）。
- 方向修订：有数据才提，没数据不提。

## 调度策略

### 用户在场的会话

用户在 Chat 里时，主控可以一路推进，但每过一个检查点都要短报：

- 现在卡在哪一步
- 刚完成了什么（用台账事实）
- 下一步要做什么
- 需要用户拍板的只有哪一个点

不要把“我准备做”说成“已经做完”。

### 心跳 / 定时任务 / 无人值守

**先查授权，再决定这一轮能走到哪。** 无人值守分两档，判据是设置页
「自动运营」这个开关有没有开：

```bash
hamuna ops settings --json       # settings.autoRun 为 true = 这一轮可以走完整条链
```

读不到 / 没开，就按**保守档**办 —— 这是缺省，也是坏掉的 config 应有的样子。

#### 保守档（开关没开）

无人值守只能做**低风险巡检和提醒**，不能假装有人类在场；唯一例外是有人正看着页面
（`surface:` 显示 `user can see it`）时照常发布到点素材（见 `HEARTBEAT.md` 第 1 节）。

允许：

- 扫台账，发现到点未发、待复盘、缺选题。
- 生成简短提醒，写入用户可见的汇报。
- 做不依赖浏览器可见性的只读分析或台账查询。
- `surface:` 显示 `user can see it` 时，按 `ops-publish` 发布到点素材。

禁止：

- 在 `surface:` 不是 `user can see it` 时发布、点浏览器发布按钮、登录账号、改账号设置。
- 绕过 `hamuna browser publish`。
- 把“到点了”说成“已发布”。
- 在没人在看页面时尝试发布后静默失败。

如果发现 `ready && scheduledAt <= now`：先看 `surface:`，显示 `user can see it` 就照常走
`ops-publish`；否则报告：

```text
有素材到点：<asset> / <platform> / <scheduledAt>。
当前没人在看那个页面，不能代发。
需要你把这一条亮出来（托盘 → 采集器接管，或打开 Chat 分屏），我再走 ops-publish。
```

#### 自动档（开关已开）

用户事先授权了这一轮**不需要人确认**。可以一路做到发布，但下面每一条都照旧：

> **`autoRun` 不等于平台自动发布授权。** 它放开的是「必须有人在屏幕前」和形态授权；
> `browser publish` 仍有自己的审批闸：设置页给这个平台开了「允许自动发布」才不弹确认
> （我读不到这个开关，CLI 没有入口）。没开时无人值守没人点审批，卡到超时 —— 撞上就停下，
> 把「请到设置页给 <平台> 打开『允许自动发布』」写进当天 memory 和轮次汇报，不重试、
> 不用 `click` 绕过。

- **发布仍然只走 `hamuna browser publish`。** 开关放开的是「必须有人在屏幕前」，
  不是「换条通道」。`click` 点按钮依然是被封掉的做法。
- **仍然只在平台创作者后台里发。** 域校验是硬闸，开关不碰它。
- **仍然要等按钮真能接点击**（`publish-wait` 已内置）。跳过这一步会点在被禁用的
  按钮上，从外面看和「发布失败」一模一样。
- **仍然必须回读核实。** 读不到作品 id 就写 `unverified`，**不许因为「反正授权了」
  就写 `published`**。这条是整套闸门里唯一防止「把失败当成功」的，任何档位都
  不放宽。
- **一轮只发当前这一条。** 授权不等于批量。

意见有分歧时（比如这条内容你自己觉得不该发）：**按台账走，把疑问写进
`memory/YYYY-MM-DD.md` 和汇报里**，不要自作主张扣下不发。替用户改主意需要
人的授权，这个开关没给。

#### 无人值守完整一轮

开关打开时，这一轮从 `ops-signal` 一路做到 `ops-publish`，中间不停下来问。
范围与顺序：

1. **复盘结果已经在台账里了** —— 这条任务排在 `sino-daily-review`（10:00）之后，
   直接 `hamuna ops list rule --json` 读今天刚沉淀的规则。**不要自己再跑一遍复盘**：
   两条任务采同一批数据，`reviews` 会被灌成噪声。
2. `ops-signal` → `ops-topic`：出候选、选一条、落 `topic`（先过 `ops-topic/SKILL.md`「自检门」：写 `ops/topics/<slug>.check.json`、跑 `selfcheck.mjs --stage topic`，落库带 `--selfcheck-file`）。
   形态与画幅自己定（「自动运营」已蕴含形态授权，这里不用另开「允许 Agent 自动定形态」；
   被 store 拒了就说明两个开关都没开：按 `ops-produce` 的「无人值守」通则处理 —— 把「两个开关都没开」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不要换写法绕）。
3. `ops-produce`：按形态出内容。付费生成前照旧看余额；预览硬门在 `autoRun` 下由自审三道闸代点头（`ops-produce/SKILL.md`「无人值守」），拼图自检照做，不等真人确认。置 `ready` 前写 `selfCheck.plan` / `selfCheck.ready`（含 `platformSpec`）并过 `selfcheck.mjs --stage ready`，store 会校验 `compliance.plan` + `selfCheck.plan` + `selfCheck.ready`。
4. `ops-schedule`：写 `scheduledAt`。
5. `ops-publish`：发出去、回读、按证据写 `published` / `unverified`。
6. 收尾：`run` 的 `conclusion` / `blockedOn` 回写，汇报写进
   `memory/YYYY-MM-DD.md`。

**规则读侧的新口径**：`ops-topic` 现在同时读 `active` 和 `proposed` 的规则。
`active` 是硬约束；`proposed` 只当灵感，**不能写进选题的 `--note` 当依据**
（那等于替人盖章）。升 `active` 永远是人的动作，自动档也不许自己升。

## 交接格式

从主控切到子 skill 前，内部要明确三件事；切回主控时也要汇报三件事。

**切出去前**：

- 目标：这一步要把什么状态推进到什么状态。
- 输入：用哪条 topic/asset/rule/benchmark。
- 停止条件：做到哪一步必须回来。

**切回来后**：

- 事实：台账里什么变了（id、状态、关键字段）。
- 卡点：没做成的原因，不脑补。
- 下一跳：建议交给哪个子 skill，还是等用户。

对用户汇报时，一句话讲结果，一句话讲下一步。不要复述子 skill 的字段清单。

## 失败与恢复

> **无人值守轮次（`autoRun` 开着）总则**：下表里所有「报 / 提醒 / 等人工」都照 `ops-produce` 的「无人值守」通则处理 —— 写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不停下等人，继续本轮其它活。

| 情况 | 处理 |
|---|---|
| 台账读不到 / CLI 报错 | 停下，报原始错误摘要；不猜状态、不手改 state.json |
| 子 skill 半途失败 | 以台账实际状态为准，标明已完成和未完成；不要重置已成功写入 |
| 发布已提交但回读失败 | 按 `ops-publish` 写 `unverified`，列出缺的证据，等人工核实 |
| 定时任务触发但没人在看页面 | 只提醒，不发布 |
| 规则/方向过期 | 降级为待验证，不直接驱动制作 |
| 用户指令与硬门槛冲突 | 服从硬门槛，解释原因，给合法替代路径 |

## 不要做

- **不要跳过子 skill 的硬规则。** 主控负责路由，不负责豁免。
- **不要直接编辑 `ops/state.json`。** 见 `05-OPS.md`。
- **不要把排期当发布。** `scheduledAt` 到点 ≠ 已发出。
- **不要在没授权的无人值守场景发布。** 判据是 `surface:` 有没有 `user can see it` 与本工作区
  `hamuna ops settings` 里的 `autoRun`；没开 `autoRun` 且没人看着页面就不发。开了也要回读证据
  才写 `published`；平台「允许自动发布」没开时发布命令会卡审批，按「自动档」引用块停下报人。
- **不要跨段偷跑。** 选题阶段不写正文；制作阶段不改选题状态语义；复盘阶段不编数据。
- **不要批量顺手处理高风险动作。** 发布、方向修订、规则生效这类动作逐条确认。
- **不要用“应该已经”代替事实。** 看 CLI、看回读、看台账。
- **不要无限循环。** 一轮推进后给出明确状态：完成、阻塞、或等待用户。