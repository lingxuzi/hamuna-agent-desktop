# Sino 自动运营工作流 · 路线图与缺口清单

> **这是自动运营（sino）开发的唯一路线图。**
> 任何涉及 `agent-templates/sino/`、`ops-*` skill、运营面板的改动，动手前 MUST 先读本文件；
> 每轮结束 MUST 回写下方进度表。
>
> 为什么必须走这一份：这条流水线是七段**串行**的链。断在中间某段时，下游不会报错 ——
> 它会拿空输入照常跑完，产物「看起来是对的」。单看某一段的代码判断不出该不该改；
> 只有对着整条链清点缺口，才知道现在最该动哪一处。
>
> 原始目标（用户原话）：
> 先找热点 + 对标账号**最近流量最好的内容**结合，先出**三个**蹭热点选题，
> 然后**自我批判选出最好的一个**。然后出 AIGC 创意方向、创意脚本并进行**合规审查**，
> 如果**审查不通过自动改直到通过**。最后发给 AIGC 平台进行视频生成，视频生成内容需要
> **结合资产库里实际对应真实资产**。生成完毕后**直接按照对应平台发布**。

---

## 用法（三步，不要跳）

1. **读下面的进度表**，找**最靠前的未闭合段**。
2. **只推进那一段**。上游没闭合就去做下游 = 拿断的输入做决策，做出来的东西要重做。
   确实要并行的，只能是下表「可以并行」里点名的组合。
3. **回写**：改掉那一格的状态 + 在该段条目里补「落点」（改了什么文件、为什么这么改）。
   **进度表是入口，条目是证据** —— 只改表不写条目，半年后没人知道当时为什么这么定。

**状态只有三种**：`✅ 已闭合` / `🚧 进行中` / `⬜ 未开始`。
不写「基本完成」「大部分好了」—— 那等于没说，下一个人还得自己再判一次。

---

## 总览：按 pipeline 阶段

`ops-pipeline` 的循环：`intake → direction/benchmark → topic → produce → schedule → publish → review`。
signal（热点）是 topic 的输入，排在其前。

| 阶段 | skill | 缺口 | 状态 |
|---|---|---|---|
| 0. Intake 物料入库 | `ops-intake` | — | ✅ 已闭合（`4052ab47`） |
| 1. Direction / Benchmark | `ops-direction` / `ops-benchmark-analysis` | **G1** 对标只拆规律，不取最近爆款条目 | ✅ 已闭合 |
| 2. Signal 热点（topic 的输入） | `ops-signal` | **H6** 定时任务是幻觉<br>**H5** 简报没有落盘路径 | ✅ 已闭合（不建任务 / 不落盘） |
| 3. Topic 选题 | `ops-topic` | **H1** `candidate-batch.md` 是孤儿<br>**H2** 「最多提 3 条」约束不存在<br>**H3** 72 小时接错门<br>**H4** `--angle` 没落库<br>**G2** 三条候选没有自我批判 | ✅ 已闭合 |
| 4. Produce 制作 | `ops-produce` | **G3** 合规审查在发布前，不在生成前<br>**G4** 合规不过没有自改循环<br>**G5** AIGC 生成通道断链 | ✅ 已闭合（`2ef14e25`）<br>✅ 增量：video-canvas 通道（`c4e92341`） |
| 5. Schedule 排期 | `ops-schedule` | — | ✅ |
| 6. Publish 发布 | `ops-publish` | — | ✅ G6 |
| 7. Review 复盘 | `ops-review` | **R2** 互动率 / 爆款组 / 提升倍数全靠心算，结论没有分母 | ✅ 复盘已闭合<br>🚧 R2（2026-12-06，算分层已落成，未用真数据验证） |
| 全局 | 文档 / references | **G8** `CLAUDE.md` 目录树过期<br>**G9** `ops-topic/references/` 孤儿副本 | ✅ 已闭合 |
| 横切 | 线索 / 对标 | **G10** 线索缺「观众点题」档<br>**G11** 同一主页换个链接形态能重复添加<br>**G12** 对标获取 / 近期分析 / 冷启动分析三处口径互相矛盾 | ✅ 已闭合（`af27417a`）<br>✅ 已闭合（`canonical_benchmark_url`）<br>✅ 已闭合 |

### 未闭合（下一轮从这里开始）

| # | 缺口 | 状态 | 说明 |
|---|---|---|---|
| **G13** | Global Sidecar 的 `agentDir` 随 pid 变化，采集器分到假工作区的 profile | ✅ 已闭合 | 见下方条目；两个垃圾 profile 已隔离 |
| **O1** | 整条链**从没真跑过一遍** | 🚧 进行中 | 2026-11-29 真跑通 **signal → topic 段**（热点扫 51 条 + 对标 54 条 DOM 采集 + 两支爆款视频下载拆帧 + 3 候选 → 四门 → 七维 → 自我批判 → 落库 1 条 `source=benchmark` 选题）。剩下 produce → schedule → publish → review 未跑。详见下方 O1 条目。 |
| **O2** | video-canvas 通道未端到端验证 | 🚧 进行中 | OAuth 连接已真实接通（授权码 → 换令牌 → `models`/`credits` 200 → refresh 自愈实测）。**还差 `upload → create → poll → download`**：要等用户在面板定 `form=video_aigc` 并投真实物料。详见下方 O2 条目。 |
| **R2** | 复盘缺确定性算分层：互动率 / 爆款组 / 提升倍数全靠心算，`--sampledCount` / `--confidence` 说的分母只能靠嘴说 | 🚧 进行中 | 2026-12-06 落了 `references/scoring.mjs`（去重 + 互动分 + 平台分组 + 爆款组 + 分组对比），但**还没用真实复盘数据验证** —— 台账里还没有真 review。详见下方 R2 条目。 |
| **G20** | 采完不关浏览器：agent 侧根本没有 close 入口 | ✅ 已闭合（2026-12-05） | 三层都缺：CLI 无 `close` 动词、Sidecar 无 `close` 分支、Rust Management API 无 `/api/browser/close`。唯一的兜底是 idle reaper，而它**只收隐藏采集器**（面板永不回收、被板子接管的采集器也不回收）。详见下方 G20 条目。 |

**O1 要在 O2 之后或同时做** —— O1 跑到 `video_canvas` 那一步就会撞上 O2。

### O1 · 整条链真跑一遍 🚧

**2026-11-29 跑通了 signal → topic 这一段。** 这是第一次用真数据、真台账走完，不是文档对齐。

**生成的产物（全部落地，可复核）：**

| 段 | 产物 | 落点 |
|---|---|---|
| signal | 抖音热榜 51 条；判定**零条与食材/饮食相关** → 关联度「无」，本轮无热点可借 | 本轮会话（H5：简报不落盘） |
| benchmark | @菌彩 主页 54 条作品卡片（`open` + `scroll --down 10`×5 + `read`，Beav 同款 DOM 法）；中位 67.5，3 倍阈 202 | `rule-c986c6f9` 的 `evidence` |
| benchmark 视频 | 两支爆款下载 + 逐帧分析：boom1（5633 赞，反常识辩论结构）/ boom2（4681 赞，工序纪录片+专利背书结构） | `/tmp/benchv/`（临时，非台账） |
| topic | 3 候选 → 四门 → 七维 → 自我批判 → **1 条落库** | `topic-03a0dd43`（`source=benchmark`，另两条 `dropped`：`topic-1fea4ff5` / `topic-11ba12dd`） |
| rule | 爆款共性公式（反常识/数字钩子 + 可验证的物/技法 + 落到具体卖点） | `rule-c986c6f9`（conf 0.6，n=73，fresh） |

**本轮暴露的真缺口（都已当轮处理或记进 `gap`）：**

1. **`browser net --match aweme/post` 是死路径**（`data-collection.md` 旧版教的就是它）。
   抖音主页是服务端渲染 + DOM 懒加载，页面**从不**自己请求 `/aweme/post/` JSON，`--match` 永远零命中。
   已改写 `data-collection.md`：主页走 DOM 读；精确统计进单条作品页读 `aweme/detail` 的 `statistics`。
2. **主页卡片数字是点赞约数，不是播放量。** 判爆款倍数用它做相对比较有效（同页口径一致），
   但不能当 `--hotness`（口径是播放量）。`topic-03a0dd43` 的 `hotness=5632` 是点赞数，
   因 CLI `--hotness` 无清空入口、删重建代价更大（要 bump 版本 + 重装 bin），
   故保留并在 `note` 里写明口径，爆款判定改用相对倍数（5632/67.5≈83x）不依赖该字段。
3. **采集器依赖 App 运行。** 17:30 用户手动退 App（`Tray Exit menu clicked`）后
   `hamuna browser` 全断 —— 这不是 bug，是 `browser` 命令的固有前提。O1 后续段（produce/publish）
   必须在 App 开着时跑，否则第一步就撞墙。

**还没跑的段**：produce（AIGC 生成 → 撞 O2）、schedule、publish、review。
这一段跑通只能证明「选题能从真数据里长出来」，证明不了「能出片」。

**残留**：两支爆款视频在 `/tmp/benchv/`，重启即失。视频的**叙事结构结论**已进 `rule-c986c6f9`，
但逐帧截图本身没有归进工作区 —— 以后要复用这些画面参考，得重新下。要不要把关键帧
存进 `ops/materials/` 是下一轮的决定。

---

### O2 · video-canvas 通道真跑一次 🚧

**2026-11-29 接通了 OAuth 连接，但还没生成过一个视频。**

**已实测通过的（全部是真实请求，不是文档对齐）：**

| 步骤 | 结果 |
|---|---|
| `.well-known/oauth-authorization-server` | 200，拿到 authorize / token / register 端点 |
| `POST /api/v1/oauth/register`（RFC 7591） | 201，`client_id` 拿到，`token_endpoint_auth_method: none` |
| PKCE S256 | verifier 86 / challenge 43，平台强制 S256 不收 plain |
| `GET /api/v1/oauth/authorize` | 302 → 前端 SPA `localhost:5173/oauth/authorize`（**8080 直接访问是 404 `资源不存在`**） |
| 用户同意 → `POST /api/v1/oauth/token` | 200，Bearer + `expires_in 3600` + `refresh_token` |
| `GET /api/v1/models?kind=video` | 200，1 个模型 |
| `GET /api/v1/credits` | 200，available 995328 |
| **refresh 自愈** | 把 `token` 置坏 + `expireAt=1` → 脚本自动 refresh → cache 落盘、指纹变化（轮换生效）、复跑 exit 0 |

**这轮踩到的坑（都已写进 `generation-channels.md` §3.1 并由测试钉住）：**

1. **令牌端点返回扁平 JSON**，不是本站业务接口的 `{code,msg,data}` 包裹。按后者解析
   得到 `access_token=undefined`，脚本报 `code=undefined (HTTP 200)`。
2. **refresh token 轮换** —— 平台每次 refresh 撤销旧的、新的只在那份响应里。我第一版
   脚本「先解析、后落盘」，解析一失败就永久烧掉一把 refresh，OAuth 连接当场失效，
   只能让用户重新授权一次。现在脚本改成「响应一到先解析并写回，解析失败带原始 body 报人」，
   并把「不许打印 token 片段」写进文档（只输出布尔和剩余秒数）。
3. **同意页在另一个端口**：`GET /api/v1/oauth/authorize` 302 到 vite dev 的 5173，
   后端 8080 直接访问返回 `{"code":10002,"msg":"资源不存在"}`。看到 404 先看 `Location`。
4. **`redirect_uris` 完全相等匹配**（OAuth 2.1），回调必须是 `http://127.0.0.1:<port>` 或 https，
   差一个尾斜杠都不行。

**凭据落点**：`~/.hamuna/projects/sino/.config/video-canvas.json`（mode 600，
OAuth 四件套 `token`/`expireAt`/`refreshToken`/`clientId` + `tokenEndpoint`）。
**凭据区，绝不提交。**

**还没跑的**：`upload → create → poll → download`。挡在三处，都不在我这边：

1. `form` 是空的 —— 只有人能写（`05-OPS.md`），`video_aigc` 才是付费开关。
2. `ops/materials/` 不存在 —— 没有真实门店 / 产品资产可投。
3. 模型 `agnes-video-2.5-flash` **没有 `prompt_format`**，不能在一个 prompt 里写完整分镜序列：
   一次生成 = 一个文件，且平台不对外给拼接、本机没 ffmpeg → 多个镜头接不起来。

**残留**：`video-canvas.mjs` 的 refresh 分支只在这台机器上跑过一次真自愈；跨机器 / 平台
换成别的 OAuth 服务器（不同 TTL、不同轮换策略）时，仍需现场核一次 `.well-known`。
文档里硬编码的默认 TTL（3600 / 30 天）来自 video-canvas 的 `config.WithDefaults`，别当成 OAuth 规范。

---

### R2 · 复盘加确定性算分层 🚧

**断点**：复盘这一步的结论（互动率、爆款组、提升倍数）全靠 Agent 心算。
心算的数每次都不一样，没法复核，也没法验证；`--sampledCount` / `--confidence`
要求结论带分母，而分母现在只能靠嘴说。

**决定：算分落成脚本，不落成 CLI 动词。**
算分是**纯函数**（输入台账 JSON，输出分析 JSON），不新增状态、不改 CLI surface。
落成 CLI 动词要 bump `CLI_VERSION` / `SYSTEM_SKILLS_VERSION` 并同步
`bundled-skills/hamuna-cli/SKILL.md`；落成脚本则随模板分发，Agent 直接
`hamuna ops list --json | node …scoring.mjs` 就拿到可复算的数。

**落点**：

| 文件 | 改了什么 |
|---|---|
| `agent-templates/sino/.claude/skills/ops-review/references/scoring.mjs` | NEW。确定性算分层：按 `assetId` 去重、互动分 / 互动率、按平台分组、爆款组（组内前 20%）、维度对比（`liftVsGlobal`）、样本量门 |
| `agent-templates/sino/.claude/skills/ops-review/references/scoring-and-benchmarks.md` | NEW。方法论 + 国内基准 + 六维标尺（数值判据只住这一处） |
| `agent-templates/sino/.claude/skills/ops-review/SKILL.md` | 「打分与分组对比」一节 + 四段式结论 + 六维归因 + `--confidence` 上限表 |
| `scripts/sino-review-scoring.unit.test.ts` | NEW。脚本的回归测试（去重 / 爆款组 / 提升倍数 / 样本量门 / 档位混用） |
| `scripts/sino-template-references.unit.test.ts` | 钉住「SKILL.md 与 reference 说的必须是同一件事」+ 脚本指针不断 |

**顺带修的两个真 bug**（同一类缺陷：重复采样没去重 / 两端口径不同源）：

1. `deriveReviewView` 把同一条素材的 3 条 review（+24h / +72h / +7d）求和 →
   面板「总播放」按三倍虚高、「复盘过几条内容」也虚高。改成按 `assetId` 只留
   `createdAt` 最新的一条（台账里三条都还在，曲线仍然看得见）。
2. `hamuna ops list review` 人类可读行的 `interactions` 不含 `saves`，
   而面板的 `totalInteractions` 含 → 同一份数据两处显示不同的数。

**未完成**：

- **未用真实复盘数据验证。** 台账里还没有真 review，脚本只在 fixture 上跑过。
  等复盘取数端点复测后回来验并闭合。
- 面板还没接这层指标（爆款组 / `liftVsGlobal`），暂时只在 CLI 与 skill 里可见。

---

## 可以并行的组合

- G1（benchmark 取爆款）与阶段 2 无依赖。
- G5（生成通道）与 G3（合规位置）互不依赖。
- 机械清理（G8 / G9）随时可做，但 **G9 要在 H3 定稿之后**（否则可能删掉正要改的那份）。

**必须串行的**：H6 → H5（不建任务，落盘就降级）；H2 → G2（先定 3 条，才能定谁毙）；G3 → G4（先抽出合规关，才能写自改循环）。

---

# 已闭合条目

> 以下每条保留「当时的现状 + 决定 + 落点」，**不删**。
> 半年后想知道「为什么当时不建那个定时任务」，答案在这里。

## 阶段 1 · Direction / Benchmark

### G1 · 对标「最近流量最好的内容」 ✅

**决定**：落 `ops-benchmark-analysis/SKILL.md`「最近爆款清单（拆解时顺手产出）」，三个选择：

1. **放 benchmark-analysis，只在拆解那一轮顺手产出**，不单独跑一趟 —— 拆解本身就要看最近的作品。
2. **落 `topics`，`--source benchmark`**，`--ref` 用**作品链接**（不是主页）。
   集合存账号，选题存具体那条作品，两者不混。
3. **跟随拆解的 30 天保鲜**，没有独立刷新节奏。

判据用相对倍数（≥ 该号近期中位数 3–5 倍）；拿不到精确互动数就不产清单、只产规律并在 `--gap` 写明。
最多 3 条，`--note` 写可借的具体物（钩子 / 封面 / 开头）。

**当时的断点**：`ops-topic` 输入表里「对标账号」一栏只写「看对手最近在做什么」，没有「取流量最好的 M 条」这个动作。

**增量（2026-11-29）· 空响应 ≠ 没数据**：G1 依赖的精确互动数只能从 `browser net` 读页面自己取回的 JSON。但抖音 `/aweme/post/` 在登录态不被接受时返回 200 + 0 字节（页面显示「服务异常」），旧 `net --index` 把这种响应当 `(empty body)` 打印，agent 读成「这号没作品」→ 拿编的 0 往下做，正好是「下游拿空输入照常跑完」这个断点。修在 CLI 读侧：0 字节且 200 = 请求被拒，点名登录墙、作品数标未知，禁止记 0；平台从 URL 的 cookie 域反推（数据域名 `www.douyin.com` 与发布域 `creator.douyin.com` 不同）。落点 `src/cli/hamuna.ts::formatNetBody` + `--index`/列表输出 + `data-collection.md`。**注意：这只堵了「静默骗成 0」，没解决「为什么被拒」**——sino profile 拿真 cookie 仍被拒（设备级风控），采集通道本身仍不通，O1 跑起来会继续撞。提交 `7c2eaa65`。

---

## 阶段 2 · Signal（热点）

### H6 · `sino-hotspot-topic` 定时任务不存在（幻觉） ✅

**决定：不建这个任务。** `config-types.ts` 的 `PRESET_TEMPLATES` 只带 `agentDefaults`，
`WorkspaceTemplate` 没有任何任务定义字段，Rust 侧也没有读模板任务的代码 ——
「建」它等于新造一套模板带任务的机制，为一个可以不要的能力加一整个概念。

改法：把「定时任务」的措辞全部撤掉。`hotlist-sources.md` 明写「没有热点定时任务」；
`ops-signal/SKILL.md` 明写「没有定时任务替你扫」。无人值守轮次真要扫时走 `curl` + newsnow 通道。

**当时的断点**：`ops-topic/SKILL.md:40` 写「等定时任务产出的简报」，而全仓库 grep `sino-hotspot-topic` 零命中。
Agent 会一直等一个不会来的东西，或者每轮重扫。

### H5 · 简报没有落盘路径 ✅

**决定：不落盘，只同轮传递。**

落盘本身是坑：热榜 5–10 分钟一刷、热点半衰期 0–4 小时，一份存下来的简报到下一轮
看起来和今天的榜一模一样，拿它选题会产出一条过期选题且没人看得出。

下一轮没有简报 = 重扫一遍，代价是一次 `browser open` + `browser read`。

---

## 阶段 3 · Topic（选题）

### H1 · `candidate-batch.md` 是孤儿 ✅

`ops-topic/SKILL.md`「选题怎么来」改成「一次出一批，不是撞上一个算一个」，显式指向
`references/candidate-batch.md`；输入表加「对标爆款清单」一行（消费 G1 的产出）。

**当时的断点**：`candidate-batch.md` 127 行方法论，`ops-topic/SKILL.md` 全文零引用。
Agent 实际执行的只有 5 行来源列表，等于「一次评估眼前撞上的那一个热点」。

### H2 · 「一次最多提 3 条」的硬约束不存在 ✅

`ops-topic/SKILL.md` 新增「一次最多 3 条候选（硬约束）」：上限 3、不够不凑、
用户当轮明确要三条才放开。`candidate-batch.md` 与 `hotlist-sources.md` 的
「硬约束在 SKILL.md」指针这才指到实处。

### H3 · 72 小时接错门 ✅

72 小时从「四道硬门第 3 条」（实际是可行性门）改成**分类规则**：
超过 72 小时不算热点题，改判常青题（`--source manual`）或毙掉，不拿它卡可行性。
阶段边界（4 小时 / 24 小时 / 72 小时）只在 `ops-signal/references/hot-riding.md` 定义一次。

**当时的断点**：`hot-riding.md` 说「接到硬门第 3 条」，而第 3 条是可行性 ——
照做会拿「素材够不够」去卡「热点新不新」。同一份文档里还有「衰退期 24–72 小时」
和 `ops-signal/SKILL.md` 的「1–3 天」两个口径。

### H4 · `--angle` 字段存在但没让用 ✅

落台账示例带上 `--angle`，并写明**必填**、「四个字是分类，不是角度」——
`ops-produce` 靠这句话定开头钩子。

顺带修掉三处「文档对着不存在的东西说话」：`--source` 曾写成
`system | clue | evolution`（Rust 枚举只有四个值，写别的会被拒）；
`--competitor` 在命令示例里但 `OPS_FIELDS.topic` 没有，写了被静默丢弃。

### G2 · 三条候选里自我批判选一条 ✅

`ops-topic/SKILL.md` 新增「自我批判：先把候选毙到自己只剩一条」——
四问（最可能怎么失败 / 别人为什么没做 / 扑了损失什么 / `--angle` 三天后还站得住吗），
答不上来就换一条重问，三条都答不上来这一轮不推。
产物是**默认只推 1 条**，另外两条不推不删不落库。

**当时的断点**：3 条全推给用户让他选 —— 而用户要的是 Agent 先自己毙掉两条。

---

## 阶段 4 · Produce（制作）

### G3 · 合规审查的位置 ✅

抽成 `ops-produce/references/compliance-gate.md`（**唯一一份规则**），
`publish-gates.md` §二 改为指向它，只留发布前才做得到的部分
（画面本身：首帧 / 封面实际渲染的字 / 字幕 / 实际用了哪一批素材）。

三个决定：① 放 `ops-produce/references/`（生产侧更早用到）。
② **跑两次**：plan 确认前 + 发布前。③ 第一次在**花钱之前**。

**当时的断点**：合规关只在发布前。一条违规脚本会先走完整个制作（含付费视频生成）才被拦下 ——
位置不同，差一整条视频的钱。

### G4 · 合规不通过「自动改直到通过」 ✅

自改循环写进 `compliance-gate.md` + `ops-produce/SKILL.md`「合规关跑两次」：
**最多 3 轮**，改完重跑整关（改 A 处常带出 B 处）；第 2 轮卡的是**不同**项 → 回 plan 重想。
3 轮不过 → 停、报人，带三样（哪条规则 / 试过什么改法 / 还剩哪一句）。

到上限的三个兜底**由人定**：放弃 / 换形态（必写 `--downgrade-note`）/ 人工改写后重跑。
明文禁止「删掉不过的项假装通过」。不新建 `ops-compliance` skill ——
规则是一份文件，循环是一段流程，再开一个 skill 只多一层调用。

### G5 · AIGC 平台生成通道 ✅

**原本的断点**：`ops-produce` 第 4 步只写「确认后再生成；默认出带音画成片」，
没说拿什么生成、真实物料怎么进去。Agent 走到这一步会自己编一个做法。

**第一版（`2ef14e25`）**：写成 `ops-produce/references/generation-channels.md`，四个决定：

1. **软绑**：写「先看这个会话里真的有哪个工具」，列表供对照，不硬绑 —— MCP 是否可用取决于 session 配置。
2. 参考图**必须真的传进去**（`images[]` + prompt 里 `<Picture 1>` 指回），不能只在 prompt 描写。
3. 工具缺 / 报错 → 报人；**降级只能由人决定**，且要写 `--downgrade-note`。
4. `gemini-image` 的 `edit_image` **不能**当参考图通道（只接受自己生成的 `contextId`），明文标注。

**第二版（`c4e92341`）**：接上第二条通道 video-canvas（用户自建的 HTTP 生成平台）。

- 新增 `references/video-canvas.mjs`，六个子命令 `login / models / upload / create / poll / download`。
  为什么是脚本而不是文档里一段段 curl：解析 JSON 要 `jq`，Windows 默认没有 ——
  写 `curl | jq` 就是在依赖用户系统装的运行时，踩项目红线。内置 Node 一定有。
- 产物形状改成诚实版本：**一次生成 = 一个文件，没有拼接能力**（平台不对外给 compose，
  本机没 ffmpeg）。只有 `prompt_format` 是 `seedance` / `h3` 的模型能在一个 prompt 里写完整分镜序列。
- 音轨：接口不单独说，模型不一定出 → 拿不准按默片报，不许写「带音画成片」。
- 四处静默失败点写死在文档里并由测试钉住：素材要**数字 id** 不是路径；
  `Idempotency-Key` 不给就退回时间戳 = 重试双扣费；
  `capabilities.params` 只认 `open: true` 的（`open: false` 静默取默认值）；
  `outputs[].url` 可能是相对路径 `/files/...`，直接 `fetch` 会抛 `Failed to parse URL`。

---

## 阶段 5–7 · Schedule / Publish / Review ✅

**G6 · 生成后直接发布**：`ops-publish` + `unverified` / `published` 回读核实已完备。

---

## 横切

### G10 · 线索缺「观众点题」这一档 ✅（`af27417a`）

`intent` 原本只有 `price / where / howto / other`，全是「在问这件商品」。
观众说「想看露营灯测评」只能塞 `other`，与表情包刷屏同一档，选题时扫不到。
补第五档 `topic`：与价格并列而不是另立集合 —— 选题要扫的是一张表。

同时修掉：`ops-topic` 教 Agent 把线索标成 `used`，而枚举只有 `new / qualified / archived`，
写 `used` 会被 serde 拒；`ops list clue --status` 在 CLI 被解析后直接丢弃，返回全量。

### G11 · 同一个主页换个链接形态能重复添加 ✅

**当时的断点**：对标账号的天然键是 `(platform, profileUrl)`，但 `profileUrl` 只做了
`trim()`。同一个小红书主页，人从分享面板复制一次带 `?from_tab_name=main`，Agent 记
一次不带，面板再手打一次少个 `www.` —— 三条记录长得不一样，指向同一个号，去重完全
失效（「我们有 3 个对标」其实是一家）。`validate_state` 也比原串，所以它同样拦不住。

**落点**：`src-tauri/src/ops_store.rs` 新增唯一权威函数 `canonical_benchmark_url()`，
写入口 `upsert_benchmark` 与读侧 `validate_state` **共用它**——两处各写一套必然分叉。

归一化只做**不改变指向**的动作：scheme 升 https（七个平台全站 301 到 https）、小写
host、去 `www.` 一次、去默认端口、去 fragment、去尾斜杠一层、去追踪参数
（`from_tab_name` / `share_*` / `utm_*`）。**path 原样保留** —— `/user/MS4wLj` 里的大小写
是账号 id 的一部分，改了就认错人。`id` / `user` / `sec_uid` 这类参数不碰。解析失败的串
退回 `trim()` 原值：老台账里可能有手写的非 URL 备注，把它变成空串会让整份台账读不出来，
那比重复一条更坏。

**旧数据怎么办**：只加校验 = 用户一打开面板就是 `Duplicate benchmark`，拿新规则把
已有数据锁死。所以读侧先 `merge_duplicate_benchmarks()` 再 `validate_state()`
（顺序不能反），分组键就是规范形态。合并口径：留 `createdAt` 最早的一条，
`name` / `why` / `evidence` 空的从被删的补齐（非空不覆盖），`source` 有一条是 `user`
就是 `user`。合并过就经 `mutate_state` 的空 mutator **写回磁盘**——不把锁外快照塞回去，
否则会抹掉读与加锁之间别人写进来的新记录；写回失败降级为只返回内存结果并打 warn。

**为什么要合并而不是让人手动删**：被删记录没有任何字段引用（全仓库 grep
`benchmarkId` 零命中），删除不会孤立任何东西；而让人面对一份读不出来的台账，
他只会以为应用坏了。

**残留**：只服务 http 的站会被改写成 https，可能 404——支持的 7 个平台都不是。
平台若改用新的分享参数，需补进 `is_tracking_param`，否则同一主页又会被算成两条。

### G12 · 对标获取 / 近期分析 / 冷启动分析三处口径互相矛盾 ✅

**当时的断点**（四个，全是「文档对着不存在的东西说话」或「两边说话打架」）：

1. **「对标」有两个互斥定义**：`ops-benchmark` 说「方向相近、规模更大，2–3 个」，
   `launch-stages.md` 的 0-500 档又说「对标 3 个同层账号」——而它自己承认
   「sino 里没有现成的一档」，同层与否只能从 `evidence` 的散文里猜。
2. **「近期」有三个窗口**：近 10–20 篇（`SKILL.md` / `data-collection.md`）、
   近 30 天（`viral-patterns.md`）、近 30–90 天（`analysis-templates.md`）。
   爆款判据的分母是「近期中位数」——窗口不同，同一篇作品一会儿爆一会儿不爆。
3. **`benchmarkEntry` 被教成可回填**：它是 `src/shared/socialPlatforms.ts` 里的
   编译期静态常量，全仓库 grep 无任何写者。三处「找到入口就回填」是 Agent
   物理上做不到的指令，只有 `memory/topics/<平台>.md` 真的可写。
4. **小红书没有精确数通道**：`benchmarks.md` 明说曝光量不公开、互动率算不了。
   想现场探一次接口，`hamuna browser status` 报 `HAMUNA_PORT not set`（App 没跑），
   探测没做成——诚实记录，不编结论。

**决定**（用户拍板 Q1a / Q2a / Q3a）：

- **Q2a：删掉「同层」概念。** 对标只留一个语义「方向相近」。同层唯一有用的地方是
  爆款倍数的分母，而分母改成「每个号**自己**的近期中位数」后，大号小号各自跟自己比，
  小号互动率天然偏高的问题自动消失——给台账加规模档位是在补一个不存在的问题。
- **Q3a：「近期」= 固定近 30 天**，不足 10 篇放宽到 90 天并注明。口径只在
  `viral-patterns.md` 定义一次，其余文件引用。
- **Q1a：「冷启动分析」= 拿对标帮 0 档的自己定打法**，不是拆对标自己的
  0→500 历史——那段公开页拿不到，`launch-stages.md` 的旧警告保留并改成正向表述。

**落点**：`launch-stages.md`（「同层对标」节重写为「没有同层这一档」）+
`ops-direction/SKILL.md`（表格与涨粉逻辑两处镜像）；`viral-patterns.md` 定窗口口径 +
`ops-benchmark-analysis/SKILL.md` / `analysis-templates.md` / `data-collection.md`
三处旧窗口替换；`ops-benchmark/SKILL.md` + `data-collection.md` 的回填指令改为
「写进 `memory/topics/<平台>.md`，`benchmarkEntry` 是编译期常量写不回去」。
测试钉三条：单窗口、无同层、无回填指令（`sino-template-references.unit.test.ts` 28 条全过）。

**残留**：小红书精确数通道未核实（App 未运行，探测没做成）；Q1a 的「冷启动引导问法」
本身在 `ops-benchmark` 四步里已够用，没另加流程。

### G20 · 采完不关浏览器：agent 侧根本没有 close 入口 ✅ 已闭合（2026-12-05）

**故障模式**：Sino 每一轮都要开浏览器 —— 扫热榜、读对标主页、拉数据页、抓评论。
每一页都是一整个 WebKit / WebView2 进程，还押着这个工作区的浏览器数据目录。

采完之后没有任何东西收得回来。agent 侧三层都缺这个动词：

| 层 | 现状 |
|---|---|
| CLI | `hamuna browser` 有 open / tabs / select / read / …，没有 close |
| Sidecar | `handleBrowserAction` 的 switch 没有 `close` 分支 |
| Rust Management API | 18 条 `/api/browser/*` 路由，没有 close |

Rust 里确实有 `cmd_browser_close_tab` / `cmd_browser_close_owner`，但它们是 Tauri command，
只给渲染器用（关面板、面板卸载时清理），agent 拿不到 browser tab id。

**唯一兜底是 idle reaper，它只覆盖三分之一的情况。** `stale_collectors` 收的是
`headless && !board_visible` 且带时间戳的：面板标签页永远不回收（面板关了走的是
`cmd_browser_close_owner`，面板开着就一直活）；采集器一旦被用户从托盘接管到板子上
（`board_visible`）也不再回收。会话结束也不回收 —— `session_lifecycle.rs` 与
`sidecar/manager.rs` 都不引用 browser。所以一次采集中途停止、或者用户接管看了一眼之后
就把板子收起来，那个 webview 会一直活到 App 退出。

**改成什么**：

- Rust `browser_api.rs::browser_close_handler`（`POST /api/browser/close`）。要求非空
  session id —— `resolve_owner` 空 id 会兜底到 `any_owner()`（全 App 最近用过的浏览器），
  关掉那个可能就是别的工作区正在登录的页面。逐条 `BrowserManager::close_tab` 出注册表，
  走的是与 `close_tab` command、reaper 相同的那条路，不留幽灵 tab。
- **保留一条：`board_visible` 的采集器。** 板子正显示那一页，人可能正在扫码 / 输验证码，
  那是人的页面。跳过的条目带原因回给调用方，否则下一次 `browser list` 看起来像没关。
  判据用 `board_visible` 而不是 `is_user_watching`：面板分屏是 agent 这次任务开出来的，
  「做完了」就该还回去，拿 `is_user_watching` 会让 Chat 会话里的 close 永远无效。
- `BrowserManager::close_tab` 补 emit `browser:tab-closed:{owner}`。原来它只对 headless
  发 `collector-board:changed`，非 headless 一个事件都不发 —— 因为以前只有渲染器自己调
  close，strip 自己就更新了。现在 Rust 能单方面关面板 tab，不发事件 strip 就留下一个
  指向已销毁 webview 的行。`BrowserPanel.tsx` 监听该事件：从列表移除、活动 tab 被关时
  提升 `remaining.at(-1)`（与 `close_tab` 的提升规则一致，`tabs_of_owner` 按 createdAt 升序）、
  最后一个被关时 `onClose()`。
- Sidecar `handleBrowserClose` + `case 'close'` + default 文案补动词。
- CLI `buildRoute` 默认分支已经能产出 `browser/close`，`buildRequestBody` 靠 browser 分支
  末尾的 `return base` 兜住，实际只改 `printBrowserResult`（打 closed / kept 两段）与
  `TOP_HELP`。
- 文档：`hamuna-cli/SKILL.md` 的 browser 段（新增「采集完自己关掉」+ close 边界）、
  sino `CLAUDE.md` 速查表、`05-OPS.md` 新节「采集完就把浏览器关掉」、
  `ops-signal`（取数表第三步）、`ops-review`（取数段）。
- 版本：`CLI_VERSION` **82** / `SYSTEM_SKILLS_VERSION` **109**（Rust 常量、Rust 断言、TS 常量）。

**为什么不是「定时清理」**：加一个更勤的 reaper 是在症状上叠一层 scheduler —— 它依然猜
不到「这一轮用完了」，只是猜得更频繁，代价是可能关掉用户刚接管的那一页。缺的是动词，
补的是动词。

### G13 · 采集器 cookie 没共享工作区 ✅

**当时的断点**：我上次从外部终端跑 `hamuna browser` 探测平台数据时，采集器拿到的
browser profile 每次 App 重启都变：日志里 12:31 的 `5bfa3f31…` 对应
`/tmp/hamuna-global-2886962`，12:49 的 `dcc9016f…` 对应
`/tmp/hamuna-global-3023994`，而真正的工作区 `/home/hmcz/.hamuna/projects/sino`
是 `67e95691…`。三个 profile 各有一套 cookie，互不共享。

根因不在浏览器层：`getBuiltinWorkspacePath()` 读 `getAgentState().agentDir`，
Session Sidecar 的 `agentDir` 就是任务的工作区（`session_lifecycle.rs:711` 传
`--agent-dir <workspace_path>`）——**所以定时任务 / IM 走的采集器本来就是对的**；坏的是
Global Sidecar 把 `/tmp/hamuna-global-<pid>` 当工作区传给 Node，pid 一变就换 profile。
这正是我从终端连 Global Sidecar 探测时踩到的路径。

**决定**（用户拍板 Q1a / Q2改 / Q3删）：

- **Q1a 无需改代码** —— 任务的 `workspacePath` 已经一路传到 profile 派生；
  没有第二个「采集器工作区」来源需要合并。
- **Q2改：Global Sidecar 用稳定 scope 目录**，不用 pid 临时目录。Global Sidecar
  本来就没有「唯一工作区」，给它安一个具体工作区是错的；正确归置是让它拥有
  `~/.hamuna/global-scope` 这个独立、跨重启稳定的 scope。
- **Q3删：垃圾 profile 不再留在 profile 目录** —— 两个对应已消失 pid 的目录
  隔离到 `~/.hamuna/browser-profiles-retired-2026-11-26/`，保留真实工作区那份。

**落点**：`src-tauri/src/sidecar/instances.rs`（`global_scope_dir()` 纯函数 + 用
`~/.hamuna/global-scope` 取代 pid 临时目录）+ `src-tauri/src/sidecar/types.rs`
（`Drop` 不再删这个持久目录，否则每次退出都 wipe 掉它的浏览器登录态）+ 一条 Rust
单测钉「scope 只由 data root 派生，不含 pid / 时间，且不等于工作区」。

**运行时验证（2026-11-26，两次真实重启）**：

- Global Sidecar 的 argv 从 `--agent-dir /tmp/hamuna-global-<pid>` 变成
  `--agent-dir /home/hmcz/.hamuna/global-scope`，重启后同一路径。
- 采集器派生的 profile key 两次都是 `17c2c6a47516daea9e21d7a5e578d237`
  （= `sha256("/home/hmcz/.hamuna/global-scope")[:32]`），重启前 14:22 / 重启后 14:26
  同值。修复前这两个时刻会得到两个不同 key。
- Global Sidecar 的 cron scope 报 `/home/hmcz/.hamuna/global-scope`（`source: default`），
  不再是 `/tmp/hamuna-global-*`。
- sino 任务会话的 profile 仍是 `67e95691...`（= `~/.hamuna/projects/sino`，434 MB 真实登录态），
  未被本次改动碰到 —— 任务侧本来就是对的。

**残留**：两个隔离目录没有被永久 `rm`，确认无用后可手动删除。Global scope 的浏览器登录态
是新的，与任何工作区都不共享——这是刻意的：它没有工作区，不该冒充工作区。


### G8 · `CLAUDE.md` 目录树过期 ✅

树补到 11 个 skill，并加测试（`CLAUDE.md` 的树 ←→ 磁盘目录一一对应，`└──` 和 `├──` 都匹配）。

### G9 · `ops-topic/references/` 孤儿副本 ✅

两份内容完全相同的副本已删（确认无入站引用），测试的出处白名单同步去掉，
并加「`hot-riding.md` / `hotlist-sources.md` 各只能有一份、且在 `ops-signal` 下」的断言。

**为什么副本是危险的**：改一处忘了另一处，Agent 读到哪份取决于 glob 顺序，
两条互相矛盾的判据同时成立。

---

## 防线

`scripts/sino-template-references.unit.test.ts` 把上面大部分结论钉成了断言：
references 必须有出处行、断开指针必须为零、合规关只能有一份、
`video_clip` 不许被写成能做、video-canvas 的四处静默失败点不许被写松。

**改 sino 文档后 MUST 跑**：`npx vitest run --project unit scripts/sino-template-references.unit.test.ts`

改本文件的进度表不影响测试 —— 但把某条从「已闭合」改回「未开始」时，
对应的测试断言要一起看，否则会出现「文档说做不了、测试说能做」的分叉。
