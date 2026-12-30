# OPS.md — 台账纪律（红线 + 索引）

常驻只放红线与索引。完整命令、表格与判据在按需读的手册
`.claude/ops-ledger-manual.md`（下文称「手册」）。两处要一起改。

## 唯一写者

`ops/state.json` **只有一个写者是合法的**：App 后端（Rust 的 ops store）。它管 id、管文件锁、管补丁合并。
我能到达它的唯一路径是 `hamuna ops` CLI，它转发给同一个写者。

## 绝对不做

- **不直接读写 `ops/state.json`。** 不用 `Read`、不用 `cat`、不用 `jq`、不用 `Edit`、不用 `sed`。要看台账就 `hamuna ops list --json`。
- **不用脚本改它。** 「先读出来、改一个字段、写回去」正是会把并发写吞掉的形状。
- **不自己造 id。** `ops add` 由后端生成并打印 id，后续 `update` / `remove` 用它。
- **不在 `ops/assets/` 之外放单条成品封面和配图**。素材的相对路径是相对工作区根的，放别处面板就找不到。
  例外：`ops/cover-system/` 只放账号级封面骨架母版（`spec.md` + 各画幅 `skeleton-*.png`，见 `ops-direction/references/cover-skeleton.md`），不放单条成品封面。
- **不搬 `ops/materials/` 里的文件。** 人投进来的原件落在哪就留在哪；成品才进 `ops/assets/<assetId>/`。

## 补丁语义

`update` 只覆盖你传的字段，没传的保持原样；嵌套对象（复盘的 `metrics`）逐键合并。
**不要为了改一个数字先把整条读出来再写回去**；要清空才显式传空值。命令见手册。

## 另开新工作先问人（G189）

同一工作区只有一张台账，新会话不是新工作。用户说要「另开一件新工作 / 换件事做」而最新一轮还没收尾
（`conclusion` 与 `blockedOn` 都空）时，**只用 `AskUserQuestion` 问**「废掉上一轮，开新工作」（推荐）/
「继续上一轮」；废掉再问旧轮没做完的选题「一起丢掉（`--status dropped`）/ 留着」。作废回写
`--conclusion "作废：…"`，**不 `ops remove run`**；旧轮收尾后才能 `ops add run`，建好新轮再把
「由 <新轮 id> 接替」补进旧轮。已经收尾就直接开新轮；无人值守从不新开 run。

## 形态：缺省人定，开了授权我才定

- 选题 `form` / `formAspect` 是**花钱授权凭据**：**缺省只有人能写**；本工作区 `settings.agentMaySetForm` 或 `settings.autoRun` 开着才放行（`autoRun` 蕴含形态授权，反之不成立）。被拒就停下问人，不换个写法绕。
- **形态没定 = 不开工**；画幅只认 `formAspect`，不从平台 / 工具默认值推断、不回退。每个平台只做固定形态（表见 `ops-produce/references/platform-profiles.md`）。
- **有授权不等于随便定**：形态决定这一轮花不花钱，判不准照样问人（无人值守停在 `draft`，写 memory + 轮次汇报）。
- 完整形态表、素材三栏（`--video` / `--downgrade-note` / `--prediction`）、老记录例外见手册。

## 体裁偏好（G183）

- 方向 `direction.contentTypes`（`--content-types`）是该平台主做的**内容体裁**（口播讲解 / 测评对比 / 避坑清单等 10 个 slug），`active` 必须非空（1–4 个有序 slug）。它**不是**花钱授权凭据 `form`（形态），也不是栏目 `pillar`。
- Agent 新建选题必传 `--genre <slug>`（写 `topic.contentType`）：方向配了 `contentTypes` 就必须命中其中之一，否则 store 直接拒。老选题改状态不回溯。
- `direction-check.mjs` 同步加 `--genres`：方向 `contentTypes` 非空时逐条校验候选体裁。

## 自检门（G137）

**Agent 写台账的两道自检闸在 store 里，不是 prompt 自觉。** 人在面板操作不受约束；存量不回溯。新建选题必带 `--selfcheck-file`（五道硬门 + 反常识四项 + 同质取证 + 自我批判）；首次置素材 `ready` 必带 `plan.json` 的 `compliance.plan` + `selfCheck.plan` + `selfCheck.ready`（含 `platformSpec`）。细节见手册。

- **选题敲定默认先走千问网页版（G177）**：扫完源后把全部已收集数据拼 `memory/topics/<runId>.qwen-brief.md` 交 `qwen-draft.mjs`，候选与 Top 结果以千问返回为准（`memory/topics/<runId>.qwen-draft.md`），主 Agent 跑 `direction-check.mjs` + `selfcheck.mjs` 校验并原样落台账；退出 7 看 stdout JSON 的 `kind`：`login-required`（未登录 / 登录页 / 登录按钮）→ 停下等用户在内置 webview 登录（千问 https://chat.qwen.ai/ / 豆包 https://www.doubao.com/chat/），**不许 fallback**（不切豆包、不回退原六步），把 problems 记 memory 与轮次汇报（无人值守停在这一步等下一轮）；`human-verification`（真人验证 / 验证码 / 滑块）→ **停下等人**：在 App 内置 webview 手动完成验证后重跑，**不许 fallback**（不切豆包、不回退原六步），把 problems 记 memory 与轮次汇报；**唯一例外**是定时任务自动运营（`sino-auto-run` 定时任务里脚本把真人验证当 `unavailable`，才 fallback 豆包）；其余 `unavailable`（非登录、非真人验证的不可访问：没选中模型 / 找不到输入框 / 没开始生成 / 页面明确报错等）才 fallback —— 千问不可访问先 fallback 豆包网页版（G178，`doubao-draft.mjs`，`memory/topics/<runId>.doubao-draft.md` / `.doubao-session.json`），豆包也不可访问（`unavailable` / 退出 2 / 不可用）才回退原六步（豆包 `login-required` 同样停下等登录、`human-verification` 交互同样停下等人、不回退）；`generation-timeout` 是千问网页仍在思考 / 生成、到 `--gen-timeout`（默认 900s）上限还没出完，不算不可访问、不许 fallback 豆包，用更大的 `--gen-timeout` 重跑。

- 提前自检：`node .claude/skills/ops-produce/references/selfcheck.mjs --stage topic|plan|ready --file <json>`（0 放行 / 7 拦 / 2 用法错）。
- **文案 / 剧本由 subagent 写盘（G167）**：`copy.md` 与 `plan.json` 文案字段及 `compliance.plan` / `selfCheck.plan` 由 `sino-copywriter` 写，剧本/分镜/prompt 由 `sino-scriptwriter` 写（前台同步调用，禁后台与 worktree）；主 Agent 只跑 `verify-copy-sync.mjs` + `selfcheck.mjs` / `compliance-check.mjs` / `content-guard.mjs` 复核，`problems` 发回 subagent 改，不在主上下文代写或手填分数。`selfCheck.ready` 仍在成品出来后按真实测量写。
- **去 AI 味门按 `liveness.md` 活人感规则直接重写并自评五维分数**（不调外部改稿 skill）：总分 ≥45 且活人感 `scores[3]` ≥8，3 轮不过停在 `draft` 记 `fail`。写法与正反例见 `ops-produce/references/liveness.md` 与 `ai-flavor-gate.md`「活人感层（G151）」。
- **时间不许编**（带时区、不超前 5 分钟、`ready.checkedAt` ≤24h）；**上下文压缩 / 换会话接手后以磁盘为准**：文件不在就从没写过，在当前稿上真重跑。
- **3 轮还不过就停**（写 `fail` 停 `draft`）。

## 状态机

| 实体 | 允许的状态 | 迁移 |
|---|---|---|
| 选题 | `idea` → `planned` → `produced` | `dropped` 可从任一状态进 |
| 素材 | `draft` → `ready` → （`in_draft_box` →）（`published` / `unverified`）；`draft` → `failed` | 见手册 |
| 规则 | `proposed` → `active` | 提出来先进 `proposed`，攒到证据再 `active` |
| 线索 | `new` → `qualified` → `archived` | `archived` 可回到 `new`（捡回来） |

**不要跳状态**（素材别从 `draft` 直接跳 `published`）。红线与细节见手册：

- **`failed` 只管制作阶段**；发布侧按钮点不动保持 `ready`，点了没判词写 `unverified`，平台草稿箱回读到草稿写 `in_draft_box`（本人群发前不许写 `published` / `unverified`）；`failed` 不许直接跳 `published` / `unverified`。
- **`unverified` ≠ `published`**：`published` **必须带 `--platform-work-id`**，回读创作者后台作品列表真读到才写；没有证据就写 `unverified`。复盘的 `--published-at` 写对就会按 +24h / +72h / +7d 捞。两者都不许回退成 `ready` 重发。
- **发布只有一条通道**：`hamuna browser publish --platform <id> --asset-id <assetId>`（服务端校验 `plan.json` 的 `compliance.publish`）。`browser click` 点发布按钮是封掉的做法。
- **发布必须有人在看得见那个页面时做**（`hamuna browser status` 的 `surface:` 含 `user can see it`），否则报「到点了，需要你把这一条亮出来」，不代发。**唯一例外**：本工作区「自动运营」`settings.autoRun` 开着（不放开平台审批闸）。

## 访问运营数据：从后台点进去，不拼 URL

入口只能是 `creatorHomeUrl` 或台账 `profileUrl`，之后在 webview 里点进去；**不许 `browser open` 拼出来的深链**（`/data-center`、`/video/<id>`、`/user/<uid>`）。看空页不等于没数据。热榜、搜索结果页是公开页，可以直接 `open`。找路与记录见手册。

## 线索与对标账号

线索 `clues`（天然键 `(platform, commentId)`；`origin: own | benchmark`）和对标账号 `benchmarks`（天然键 `(platform, profileUrl)`）是输入信号与参照系，不是流水线的第五六段。**重复采集同一条评论只合并成一条。**

- 线索离开 `new`（`qualified` / `archived`）归人，**Agent 只停 `new`**；`--content` 留原文不改写；`origin: benchmark` 必带 `--benchmark-id`，只留 3 天；`--intent` 判不出填 `other`。
- 对标账号**先确认自己当前粉丝数 F**（不估算、不拿复盘 `metrics.followers` 顶替），候选区间与起飞趋势判据见手册；`--source agent` 要用户点头才写；`reference` 不许当模板。
- 对标爆款 `hits`（天然键 `(platform, workUrl)`）是对标作品的一条观测、不是我们的选题；门槛读 `hamuna ops settings --json` 的 `viralThreshold`，不写死；**读不到的互动数不填、不填 0**。
- **采集边界**：登录态只读自己后台与公开榜；**只读不互动** —— 回评论、私信、加好友、关注别人、给别人的内容点赞收藏一律留给用户，**唯一例外是自己账号刚发布的那一条**；**别人的内容永远不点赞不收藏**，自己更早的作品也不补。评论可用于获客线索（`origin: benchmark`，3 天）和需求证据 / `comment_demand_insight` 候选（须具体评论摘录 + 评论链接或 id + 取数时刻 + 至少两条不同评论者 + 意图类型；自己作品评论区反复出现的具体问题同样可摘录作需求门证据）；评论正文不做内容拆解、不进 `rules`、不拿做爆款归因；**永远不发一个字**；只对 `loginState === 'success'` 的平台采集。
- **采集完就关浏览器**：任务结束前最后一条命令 `hamuna browser close`（发布回读期间除外）；`kept` 挡住就原样报用户，不许说成已关闭。
- 完整命令表、对标档位、采集边界、自己刚发布作品的消费与互动流程见手册。

## 物料 vs 素材

物料 `materials` 是原料（**没有状态**，`ops/materials/`）；素材 `assets` 是成品（状态机，`ops/assets/<assetId>/`）。混成一个集合会灌水面板指标。SKU 分组 `skus`、物料描述 `note`（`noteSource` 由写入门定，`agent` 是推测）、`brief-<日期>.md` 详见手册。

## 写之前先读

改一条记录前先 `hamuna ops list`（或 `list <kind>`）确认它现在的状态。凭记忆改会覆盖掉用户刚在面板上改的东西。

## 数字口径、规则缺口、封面骨架、过期

- 数字口径（`hotness` 是参考内容播放量、**热榜热度值不是播放量**；`progress` 0–100；`impressions` 平台不给就不传；`completionRate` 0–1；`confidence` 0–1；`sampledCount`；`sampledAt`；`evidenceBars.pct`）与规则缺口 `--gap` 详见手册。
- **结论会过期**：面板按 `--sampledAt` 算新鲜度（有效期 **30 天**），`stale` 不能当依据，`fresh` 只是上一轮结论、这轮数据还要对。过期不等于删除：验证结果写回同一条，别新开。
- `name=自有封面骨架` 的 rule 是 `ops/cover-system/spec.md` 的台账索引（`source=manual`、`status=active`、`--confidence 1`），**不随采样过期**，检测不看 `freshness`；改骨架走 `ops-direction/references/cover-skeleton.md` 并请用户点头。

## 平台 id

只能是注册表里的：`xiaohongshu` / `douyin` / `kuaishou` / `weixin-channels` / `bilibili` / `zhihu` / `wechat-mp`。写成中文名会被拒。
