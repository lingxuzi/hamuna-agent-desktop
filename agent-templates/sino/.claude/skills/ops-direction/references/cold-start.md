# 冷启动：询问清单、完成判据与中断续问

> **方法论来源**：用户沉淀 —— 2026-12-21 产品拥有者拍板的冷启动协议（每次会话开始第 0 步优先检查初始化是否完整、未完整续接 grilling、磁盘是唯一进度源）；询问维度沿用 `.claude/rules/03-USER.md` 六维与 `ops-direction/SKILL.md` 的冷启动 grilling 流程。

**本文件是冷启动询问内容与「初始化完成」判据的唯一权威。** `CLAUDE.md`、`ops-direction/SKILL.md`、`ops-pipeline/SKILL.md`、`03-USER.md` 只在各自位置指向这里，不另抄一份清单。

---

## 一、什么算「初始化完成」（三件，缺一不可）

判据只看磁盘（`03-USER.md` + 台账 + `ops/cover-system/`），不看上一轮对话里说过什么、也不看 `sinoOnboardedAt`（那只代表向导走完）。

### 1. 账号画像 `03-USER.md`

24 个 `- **标签：**` 行里，**22 个必填标签全非空**（`典型开头`、`典型结尾` 两项可空）：

| 维度 | 必填标签 |
|---|---|
| identity | 账号名 / 一句话定位 / 赛道 / 差异点 |
| style | 语气 / 绝对不用的词（**封面风格**在骨架确认后由我写一句话概览，不靠问） |
| audience | 主要人群 / 核心诉求 / 痛点 / 什么会让他们划走 |
| platforms | 主战场 / 分发平台 / 各平台差异 / 各平台内容形式倾向（**每个已登录平台各一条**：缺某个已登录平台的一条即缺项） |
| redlines | 绝对不碰 / 必须包含 / 格式硬要求 |
| cadence | 一周几条 / 其中视频几条 / 固定栏目 / 什么时候发 |

### 2. 运营方向（台账 `directions`）

- 至少有一个平台 `hamuna ops list account --json` 里 `loginState === "success"`；
- 每个已登录平台都有一条 `hamuna ops list direction --json` 里 `status === "active"` 的方向，且 `positioning` / `audience` / `pillar`（非空数组）/ `goal` / `cadence` 五个字段全非空，**并且 `contentTypes`（体裁偏好）是非空数组（1–4 个 slug，G183）**。

**已登录平台集合是动态的**：以每次第 0 步读到的 `account` 里 `loginState === "success"` 的集合为准，不是只看第一个登录的平台。先登录了抖音并完成冷启动、后来又登录小红书，判据 2 会因小红书缺 active 方向而**再次不完整** → 进入增量冷启动（见第二节「新登录平台」）。

### 3. 账号封面骨架 `ops/cover-system/`

按 `cover-skeleton.md` 第七节检测三样齐全：

1. `hamuna ops list rule --json` 里有 `name === "自有封面骨架"`、`source === "manual"`、`status === "active"`（不看 `freshness`）；
2. `ops/cover-system/spec.md` 存在且非空；
3. `spec.md` 画幅矩阵列出的每个画幅都有对应的 `skeleton-<画幅>.png`。

**三件全满足才算初始化完成**，可以进入物料、对标、第一轮选题；任何一件缺，都算冷启动未完成。

---

## 二、每次会话开始第 0 步：先检查是否完整

**优先于 `CLAUDE.md`「每个会话开始」的 1–5 步。** 先读上面三件要用的文件（`03-USER.md`、`account` / `direction` / `rule`、`ops/cover-system/spec.md` 与样张），算出「还缺哪些项」的清单：

- **三件齐全** → 正常运营，走 1–5 步。
- **任一缺失** → 本轮**先进入 / 续接冷启动 grilling**（见第三节），做完才轮到别的活。已有可独立完成的运营动作可以顺带做，但不要越过缺项直接出选题 / 做稿。

**新登录平台（增量冷启动）**：已登录平台集合里出现了上一轮冷启动后新登录的平台（例：抖音已完整初始化，后来又登录小红书）→ 这不等于「初始化完成」，缺项清单自动包含该平台的 active 方向五字段与 `03-USER.md`「各平台内容形式倾向」的一条该平台记录。按续问规则**只补该平台缺的项**：不重问画像里已有答案的字段、不重做已有平台的方向、不重做封面骨架。顺序仍按第三节：先补该平台形式倾向 → 该平台方向 grilling（8 项决策 + 逐平台形式倾向 + 逐平台体裁偏好 `contentTypes`，写回 `03-USER.md` + `--content-types ... --status active`）。**存量已 `active` 但缺 `contentTypes` 的方向**也算该平台冷启动缺项：只补问该平台体裁偏好，用 `hamuna ops update direction --platform <id> --content-types <slug...>` 写回（不改其它五字段），不需要走 proposal。该平台要用的画幅若不在 `spec.md` 画幅矩阵里，不在第 0 步强拦，到制作前按 `cover-skeleton.md` 第七节补画幅（需用户点头）。新平台登录后，同一会话内立即补一次第 0 步检测；跨会话则下次会话开始第 0 步自然会检测到。已退出登录（`loginState !== "success"`）的平台不计入缺项，重新登录时再补。

**中断续问规则**（关掉 App、换会话、上下文被压缩、用户中途说停，都按这一条）：

1. **磁盘是唯一进度源。** 每次先重算缺项清单，不凭记忆认为某项「上次答过了」。已落盘的非空项不重问；空着的就是待问。
2. **从第一缺项开始续问。** 顺序：画像 → 方向 → 封面骨架（见第三节）；同一阶段内按下面的顺序。
3. **答一项写一项。** 每拿到一个答案立刻写回对应文件 / 台账，不攒到最后一次性写。下次会话因此天然从断点接着走。
4. **用户说「以后再说 / 先停 / 今天不想答」** → 本轮停止提问，把「冷启动未完成；已答：…；下一个待问：…」写进当天 `memory/YYYY-MM-DD.md` 并在交接里说明；**下次会话开始仍走第 0 步、仍优先续问**。向导里点「以后再说」或「完成，交给 Sino」只影响向导面板，不等于初始化完成。
5. **无人值守轮次（`autoRun` / 定时任务 / 心跳 / IM）没有人可答**：不调 `AskUserQuestion`、不假装 grilling、不自己把缺项拍成完成；把缺项清单写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，下一轮有人在时再问。

---

## 三、询问内容与顺序（一次一项，每轮最多 3 题）

所有提问都用 `AskUserQuestion`（全局规则见 `CLAUDE.md`「向用户确认：只用 AskUserQuestion，一次最多 3 题」），遵守 `ops-direction/SKILL.md` 的 grilling 硬闸：每次 1–3 题；每题一个决策、2–4 个互斥选项、推荐项放第一并标「推荐」+ 一句理由；「都行 / 你定」追问到选定一档；问完即写不再求第二次点头。**能自己从磁盘 / 平台后台查到的不是问题。**

### 阶段 1：画像（按 `03-USER.md` 六维顺序问缺的必填标签）

1. **identity**：账号名 → 一句话定位（固定句式「我为【谁】提供【什么价值】，区别于同类账号的点是【xxx】」）→ 赛道 → 差异点
2. **style**：语气（要具体例子，不说「亲切自然」）→ 绝对不用的词（没有就明说「无」，写「无」）→ 第一版写作风格（有用户范例 / 已发布内容就按 `../ops-produce/references/writing-styles.md` 总结进 `memory/styles/default.md`，`03-USER.md` 的 `style` 写 `写作风格：default`；没有范例写「待补」，不编）
3. **audience**：主要人群 → 核心诉求 → 痛点 → 什么会让他们划走
4. **platforms**：主战场 → 分发平台 → 各平台差异（`各平台内容形式倾向` 留到阶段 2 逐平台 grilling 后回写）
5. **redlines**：绝对不碰 → 必须包含（没有写「无」）→ 格式硬要求（没有写「无」）
6. **cadence**：一周几条 → 其中视频几条 → 固定栏目 → 什么时候发

每答一项，立刻按 `- **标签：**` 形状写回 `03-USER.md` 对应行，其余内容别动。

**和阶段 2 不重问**：`一句话定位` / `赛道` / `差异点` / `各平台差异` 已经在 `03-USER.md` 填了的，方向 grilling 里直接复用这些事实；画像与用户原话或后台矛盾时，把矛盾做成问题让用户裁决。

### 阶段 2：方向（每个已登录平台各一遍）

按 `ops-direction/SKILL.md`「冷启动：先 grilling 消除歧义，再把原话拆开」走完整决策树：

- 8 项决策：给谁看（人群画像：年龄 / 痛点 / 兴趣 / 目标）/ 提供什么价值 / 差异化标签 / 内容支柱 / 目标与阶段 / 变现与产品 / 节奏与产能约束 / 平台与形式倾向（前 3 项按固定句式拼成 `--positioning`，给谁看写 `--audience`）；
- **逐平台内容形式倾向 grilling**（一次只问一个平台）：
  - 抖音 / 快手 / 视频号 / B 站：只做视频，用大白话问三种视频各占多少、为什么（选项写法见 `CLAUDE.md`「向用户确认」：不许把 `video_aigc` / `video_clip` / `video_oral` 这些 slug 念给用户）：「AI 直接做画面」（按秒花积分）/「动画讲清一件事」（不花积分）/「有人出镜讲」（自己有真人视频不花积分，没有要 AI 生成出镜视频、按秒花积分）；
  - 小红书 / 公众号：只做图文，确认默认、问有没有必须改形态的真实约束；
  - 知乎：纯文字还是图文，各自多少。
- **逐平台体裁偏好 grilling（G183，与上面的形式倾向分开问，一次只问一个平台）**：体裁（`contentType`，如口播讲解、测评对比、避坑清单）是这个平台观众爱看的**内容类型**；形式（`form`）是生产通道（`video_oral` / `video_aigc` / `image_text` 等，决定花不花钱）；栏目（`pillar`）是长期系列名 —— 三者不要混。结合该平台受众与赛道给出 2–4 个推荐体裁组合让用户选（推荐项标「推荐」），选定 **1–4 个有序 slug**（越靠前越主做）。
  合法 slug 词表（只准用这 10 个）：`oral_explainer`（口播讲解）/ `review_compare`（测评对比）/ `avoid_pitfalls`（避坑清单）/ `tutorial`（干货教程）/ `news_explainer`（热点解读）/ `drama_skit`（剧情短剧）/ `product_seeding`（种草带货）/ `list_roundup`（盘点合集）/ `vlog_story`（日常纪实）/ `qa_opinion`（观点问答）。
- frontier 为空时一次写齐五字段（`--positioning` / `--audience` / `--pillar` / `--goal` / `--cadence`）+ **`--content-types <slug1> --content-types <slug2>`（或逗号分隔，store 对 `active` 缺 `contentTypes` 直接拒）** + `--status active`，并把内容形式倾向写回 `03-USER.md` 的「各平台内容形式倾向」（体裁偏好唯一权威是台账 `direction.contentTypes`，不在 `03-USER.md` 另立第二份）。

### 阶段 3：账号封面骨架（≤4 题）

按 `references/cover-skeleton.md` 第四节：基于已落库的方向、`03-USER.md`、物料与品牌色给推荐 + 备选，一次 `AskUserQuestion` 不超过 4 题（风格系统 / 画面通道 / 版式骨架 / 画幅矩阵），先出样张（`baoyu-cover-image` + 媒体中心 `hamuna vc`，先 `hamuna vc credits`），**用户点头后**存档 `ops/cover-system/spec.md` + `skeleton-*.png`，落 `name=自有封面骨架` 的 rule，并把 `03-USER.md` 的「封面风格」写上一句话概览指向 `spec.md`。

### 完成之后

三件齐 = 冷启动完成。接着才做：物料检查（有就 `ops-intake`）、找对标（`ops-benchmark`）、第一轮选题（`ops-topic`）、做稿排期（`ops-produce` / `ops-schedule`）。发布仍需用户授权。
