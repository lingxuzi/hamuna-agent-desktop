---
name: ops-schedule
description: >-
  排期。给 ready 的素材定投放时间和目标平台，写进台账的 scheduledAt / platform。
  当用户说「什么时候发」「排一下这周的」「这条定周六」时用这个 skill。
  排期不是独立实体，是素材的两个字段。
---

# ops-schedule — 排期

排期不是一张独立的表，是素材的 `scheduledAt` 和 `platform` 两个字段。所以这里所有操作都是 `ops update asset`。

## 开工前先读

```bash
hamuna ops list asset --json     # 哪些 ready 还没排、哪些已排什么时候
```

只看 `status: ready` 且 `scheduledAt` 为空的——那是待排的。`draft` 的没做完不该排。

## 先确认这个平台收这种形态

排期前做的第一件事：**拿素材所属选题的 `form` 对这个平台的形态口径**。

```bash
hamuna ops list topic --json         # 找到 asset.topicId 对应的 form
hamuna platforms <id> --json         # 这个平台收哪些形态
```

平台 × 形态只认 `../ops-produce/references/platform-profiles.md` 的「平台 × 形态」表：抖音 / 快手 / 视频号 / B站只做视频（`video_aigc` / `video_clip` / `video_oral` 按通道判据选），小红书 / 公众号只做 `image_text`，知乎做 `text_only` 或 `image_text`。表里的 `mediaKinds` 以 `hamuna platforms <id> --json` 为准，命令返回和表对不上时命令赢。

用户对各平台的**内容形式倾向**（视频平台 `video_aigc` / `video_clip` / `video_oral` 各占多少、知乎选 `text_only` 还是 `image_text`）来自冷启动时 `ops-direction` 的逐平台 grilling，写在该平台方向的 `--cadence` 和 `03-USER.md`「各平台内容形式倾向」。倾向只在平台允许的形态里生效；平台固定形态仍为准。

**对不上就停，别排。** 一条 `image_text` 的素材排到抖音（或 `video_clip` 排到知乎），
到点发布时平台根本没有那个表单，这一轮白做。停下来告诉用户「这条是图文，抖音收不了，
换平台还是改形态」，让人决定（无人值守轮次没有人可问：不排这条，把「这条是图文，抖音收不了」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，等下一轮有人时再定）—— 形态变更要人拍板：形态授权只用于开工时定形态，
不用于追溯改已做好的素材。

**纯文字只在知乎（`text_only`）**：发布页表单项以现场为准，不要猜字段；填不进去就回来报，不要临时补一张图凑数 —— 形态是定下来的，缺什么就报什么。

选题上没有 `form`（老记录）：按素材实际有什么推 —— 有视频就是视频，有封面
配图就是图文，只有正文就是纯文字。**推完要在交接里说一句「按素材内容判定为
X」**，不要默默当成某个形态。

## 定时间

判断依据，按重要性排：

1. **用户已有的节奏** — `03-USER.md` 的 `cadence`（一周几条、什么时候发）。先顺着它，别自作主张改节奏。
2. **不撞车** — 同一天同一平台已经有一条了，默认换天。`03-USER.md` 的 `cadence` 明确写了当天发多条时，允许同天多条，但两条之间至少错开 4 小时；cadence 没写就换天。两条同平台同天同一时段发会互相抢流量。`../ops-direction/references/pillar-and-cadence.md` 的频率表只是行业参考，不覆盖用户 cadence。
3. **观众什么时候在** — 平台差异很大（抖音晚 8–10 点、小红书中午和晚 9 点、B 站晚 6 点后）。不知道就按用户现有数据最好的时段。
4. **热点时效** — 蹭热点的内容有半衰期，过了时间就没意义，优先排最近的时间槽。

时间用带时区的 ISO 8601：

```bash
hamuna ops update asset --id asset-1a2b3c4d \
  --scheduled-at 2026-11-16T20:00:00+08:00 \
  --platform douyin
```

**给用户看的永远是本地时间**（"周六晚 8 点"），不要甩一个 UTC 时间戳让用户自己换算。

## 调整

```bash
hamuna ops update asset --id asset-1a2b3c4d --scheduled-at 2026-11-18T12:00:00+08:00
```

改期只传 `--scheduled-at`，其余字段不动。取消排期才显式传空值。

## 交接

排完把一个周期的时间表整体报给用户（一行一条：日期 + 时间 + 平台 + 标题）（无人值守轮次没有人可问：写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不等确认），不要一条条问"这条行吗"。

## 划清这轮到哪为止

排期只写时间字段，**写完了不会自己发** —— 没有任何东西在轮询 `scheduledAt`。
到点谁来发，取决于那一刻**有没有人看得见那个页面**（`ops-publish` 的「谁在什么时候叫它」）：

- **时间就是「现在」**（蹭热点、马上要上）→ 排完这一轮直接接着走 `ops-publish`，
  在这个 Chat 里发出去、回读核实。这是唯一能一路自动跑到底的情况。
- **时间在未来** → 这一轮停在 `ready` + `scheduledAt`，分成两种情况：
  - **`autoRun` 没开**：**明说「到点需要你把这一条亮出来说一声」**。定时任务和心跳那个时刻屏前都不一定有人（采集器多半还藏着），指望它们在无人值守时发出去是不成立的。
  - **`autoRun` 已开**（`hamuna ops settings --json` 里 `settings.autoRun: true`）：到点由心跳 / 定时任务按 `ops-publish` 无人值守发（`surface:` 不再拦，域校验、就绪等待、回读核实照旧；**平台审批闸不归它管** —— 设置页该平台还要开「允许自动发布」，否则到点弹审批没人点、卡到超时，见 `ops-publish`「点发布」），发完回写台账。汇报写明「已排到 X 时间，自动运营开着，到点无人值守发」。

`autoRun` 没开时不要写「已排期，到点自动发布」这种话 —— 它把「有个时间字段」说成了「有个人会去发」。

## 不要做

- **发布不归这个 skill。** 排期只写时间字段，发不发、什么时候发是 `ops-publish` 的事。
- 不在用户没同意的情况下改动已定的排期。
- **不要直接编辑 `ops/state.json`** —— 排期就是 asset 的两个字段，走 `ops update asset`。
- 不为了填满日历硬排没做完的素材。
