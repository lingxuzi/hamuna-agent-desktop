# 各平台表现数据的端点清单（复盘取数用）

> **方法论来源**：取数思路参考 `~/Projects/referer/MatrixMedia` 的
> `src/main/services/dataStats/adapters.js` 与 `docs/data-stats-design.md` §11（该仓库在
> Electron + Chromium 里实测过 7 个平台的创作者后台接口）。
> **改了什么**：它靠「在页面里自己发 fetch」取数；我们没有页面内 JS 执行能力，
> 改成「打开数据页 → 页面自己会发请求 → `browser net` 读那份响应」。
> 端点路径照抄，**本机 webview 未复测** —— 用之前先按下面的「核实一次」跑一遍。
> 上游改了这里要跟着改。

---

## 为什么需要这份清单

`ops-review/SKILL.md` 的旧做法是「进数据页 → `browser read` → 从 markdown 里抠数字」。
这条路有两个硬问题：

1. **页面上的数字是约数**（`1.2w`、`10万+`），而且抖音看板根本不给收藏数；
2. **`browser read` 是把整页 HTML 转 markdown**，没有按 selector 取结构化字段的能力，
   每换一次平台改版就要让 LLM 重新认一遍版式。

精确值只存在于页面自己发出的 JSON 响应里。`browser net` 读的就是那一份 ——
不是「替页面再请求一次」（端点带签名，第二遍请求必然失败），而是「页面已经取回了，
把它记下来的读出来」。

---

## 通用步骤（所有平台一样）

```bash
# 1. 打开平台的数据页（App 必须在运行；采集器用的是这个工作区的登录态）
hamuna browser open <analyticsUrl>          # 值来自 `hamuna platforms <id> --json`

# 2. 先不带 match 看一眼页面都发了什么，找端点。第一次摸页面才这么做，
#    之后一定带上 match —— 一页几十条埋点噪音。
hamuna browser net

# 3. 按端点过滤，再按 index 读正文
hamuna browser net --match '<端点关键字>'
hamuna browser net --match '<端点关键字>' --index 0
```

### 读之前必须对上的现象

| 现象 | 含义 | 处理 |
|---|---|---|
| 输出 `(this page was loaded before recording started …)` | 记录器没在记 | 重新 `browser open` 同一 URL 整页重载。`browser read` 只读不跳转，解决不了 |
| 列表里 `200 0b`，`--index` 打印 `(empty response — HTTP 200, 0 bytes …)` | 请求被拒（登录态不被接受 / 风控），**不是「这号没数据」** | 停下来查登录；**不许记 0** |
| 记录里有条目但 `bodyBytes=0`，且页面上的数字明明有值 | 页面用 `XMLHttpRequest.responseType='json'` 发的请求，旧记录器只读 `responseText` 会抛异常 → 正文丢了 | 已修（`browser.rs` 记录器补了 `json` 分支）。若仍复现，用 `browser read` 的数字兜底并在 `--gap` 写「正文未捕获」 |
| 记录空了但页面刚导航过 | 记录住在页面内存里，**导航一次就全丢** | 顺序永远是「先 open → 等加载完 → 再 net」 |
| `truncated: true` | 超过 40 条上限，最旧的被丢掉了 | 缩小 match 范围；或分批 open |

---

## 已核实的端点（按平台）

> **「未实测」= 本机没跑过，先按「核实一次」验一遍再依赖。**
> 核实通过后把这一行改成「实测 YYYY-MM-DD」，并在下面记下真实响应结构。

### 抖音 · 数据看板（粉丝趋势 / 日指标）

- 页面：`https://creator.douyin.com/creator-micro/data-center/operation`
- 端点：`POST /janus/douyin/creator/data/overview/dashboard`
- 状态：**未实测（2026-12-01）** — 端点来自 MatrixMedia 的 Chromium 实测

```bash
hamuna browser open https://creator.douyin.com/creator-micro/data-center/operation
hamuna browser net --match 'overview/dashboard'
hamuna browser net --match 'overview/dashboard' --index 0
```

响应里 `metrics[]`，每项 `english_metric_name` + `metric_value` + `trends[]`：

| `english_metric_name` | 对应复盘字段 | 口径 |
|---|---|---|
| `total_fans_cnt` | （账号粉丝存量，不是 `--followers`） | 存量快照 |
| `net_fans_cnt` | — | **日增量**，按区间求和才是这周涨的粉 |
| `digg_cnt` | `--likes` | |
| `comment_cnt` | `--comments` | |
| `share_count` | `--shares` | |
| `play_cnt`（看板口径以实际为准） | `--views` | |
| 收藏 | — | **抖音看板没有收藏指标**，`--saves` 不传 |

**已知限制（实测自 MatrixMedia，本机未复验）**：

- **T+1 结算**：当天数据查不到，`end_date` 传今天会报 `status_code=5 参数不合法`
- 日明细窗口固定约**最近 37 天**，更长区间被截断
- 超出窗口的历史**无法回溯** → 想要趋势只能靠每天采集、本地累积；
  **这也意味着「补历史数」是做不到的，没数据就空着**

### 抖音 · 作品列表（逐条精确数据）

- 页面：`https://creator.douyin.com/creator-micro/content/manage`（作品管理）
- 端点：`GET /janus/douyin/creator/pc/work_list?status=0&count=12&max_cursor=<游标>`
- 状态：**未实测（2026-12-01）**

响应 `items[].metrics`：

| 字段 | 对应复盘字段 |
|---|---|
| `view_count` | `--views`（精确播放） |
| `like_count` | `--likes` |
| `comment_count` | `--comments` |
| `share_count` | `--shares` |
| `favorite_count` | `--saves` |
| **`subscribe_count`** | **`--followers`（这条作品带来的涨粉，正是台账要的「净增」口径）** |

游标分页：`has_more` + `max_cursor`。**翻页 = 页面自己发请求**，
所以要在页面上点「下一页 / 滚动」，再对每条响应做 `net --index`。

### 曝光量（`--impressions`）：单作品这一层还没有端点

曝光量是「平台把这条推给了多少次」，和 `--views`（点了多少次进来看）是两个口径。
复盘靠两者之比（点击率）把三种情况分开：没给量、给了量没人点、点了没看完。

**这份清单里没有任何一个端点确认给过单作品的曝光量。** 账号级的
`overview/dashboard` 是日指标（见上一节），不是单作品的；`work_list` 的
`items[].metrics` 里也没有曝光字段。

要采就现场找，按「核实一次」那套流程：

```bash
# 打开某一条作品的数据详情页，不是作品列表页
hamuna browser open https://creator.douyin.com/creator-micro/data-center/content
hamuna browser net --match '<端点关键字>'
```

候选字段名（**都未核实**，别按名字硬套）：`show_count` / `exposure_count` /
`impression_count` / `exposure_cnt`。读到真实响应后，把字段名、端点、日期写进本节，
并删掉这一段「未核实」。

**采不到就留给 `null`，不要拿播放量冒充曝光。** 两者相等时点击率永远是 100%，
而 100% 不是「点击率很高」，是「这个数不存在」。没有曝光，交叉判据只跑后三段
（完播 / 互动），前面那两段判不了 —— 判不了就说判不了。

### 视频号 · 粉丝趋势 + 作品列表

- 页面：`https://channels.weixin.qq.com/platform`
- 端点 A：`POST /cgi-bin/mmfinderassistant-bin/statistic/fans_trend`
  （`startTs`/`endTs` 秒，UTC+8 零点对齐，`interval:3`，**支持回 365 天历史**）
- 端点 B：`POST /micro/content/cgi-bin/mmfinderassistant-bin/post/post_list`
- 状态：**未实测（2026-12-01）**

⚠️ **视频号字段与直觉相反，抄错就是把点赞和收藏对调**：

| 响应字段 | 真实含义 |
|---|---|
| `likeCount` | **收藏** |
| `favCount` | **推荐（点赞）** |
| `readCount` | 播放 |
| `forwardCount` | 分享 |
| `followCount` | 单视频涨粉 → `--followers` |

粉丝趋势会回填**账号创建前的填充点**（实测恒为 1）。裁剪规则：只保留
「最早作品发布日」之后的点；没有作品时只留最近 7 天。**分页没拉全时不要裁** ——
宁可放过假历史，也不要误裁真历史。

### 哔哩哔哩 · 账号总量 + 稿件列表

- 页面：`https://member.bilibili.com/platform/home`
- 端点 A：`GET /x/web/data/index/stat` — 账号 8 项总量 + `incr_*` 昨日增量
- 端点 B：`GET /x/web/archives?status=is_pubing,pubed,not_pubed&pn=<页>&ps=20`
- 状态：**未实测（2026-12-01）**

稿件 `stat`：`view`→`--views`、`like`→`--likes`、`reply`→`--comments`、
`share`→`--shares`、`favorite`→`--saves`。**无单视频涨粉** → `--followers` 不传。
多出 `danmaku`（弹幕）/ `coin`（投币），不进统一口径。

### 快手 · 用户信息 + 作品列表

- 页面：`https://cp.kuaishou.com/article/manage/video`
- 端点 A：`POST /rest/cp/creator/pc/home/userInfo`（`fansNum`，不验签）
- 端点 B：`POST /rest/cp/works/v2/video/pc/photo/list`（`playCount`/`likeCount`/`commentCount`）
- 状态：**未实测（2026-12-01）**

⚠️ 端点 B 的 `__NS_sig3` **与请求体绑定**，换 cursor 就 500002 —— 这条不可重放。
只能「滚动列表 → 页面自己发 → `net` 读」。**无收藏、无分享、无单视频涨粉。**

### 小红书 · 个人信息 + 笔记列表

- 页面：`https://creator.xiaohongshu.com/new/home`
- 端点 A：`GET /api/galaxy/creator/home/personal_info`（`fans_count`）
- 端点 B：`GET /api/galaxy/v2/creator/note/user/posted?tab=0&page=<N>`
- 状态：**未实测（2026-12-01）**

笔记：`view_count`→`--views`、`likes`→`--likes`、`comments_count`→`--comments`、
`collected_count`→`--saves`、`shared_count`→`--shares`。

⚠️ 需 `x-s` / `x-t` 签名头，由页面自带的 `window._webmsxyw` 生成。
我们**不实现签名**，只读页面已经发出的那份。

### 头条 / 百家号

- 头条：`https://mp.toutiao.com/profile_v4/index`
  → `GET /mp/fe_api/home/merge_v2?app_id=1231`（`total_subscribe_count` / `total_read_play_count`）
- 百家号：`https://baijiahao.baidu.com/builder/rc/home`
  → `GET /pcui/home/index`（`data.coreData.fansCount` / `viewCount`）
- 状态：**未实测（2026-12-01）**

### 受众画像（年龄 / 性别 / 地域 / 活跃时段）

**没有已核实的端点。** 这条留在这里当「已找过」的证据，免得下一轮再翻一遍。

- 抖音：`https://creator.douyin.com/creator-micro/data-center/operation` 有「粉丝画像」页，
  端点**未核实**。已知看板端点（`overview/dashboard`）只回总量和趋势，不含人群维度。
- 小红书：`https://creator.xiaohongshu.com/statistics/fans-data` 是粉丝数据页；
  麦田只从它取 `fans/overall_new`（总量 + 涨掉粉），**没有人群维度**。
- 快手 / 视频号 / B站：同样只知道地址，**没核实过是否有受众页**。

**为什么没写端点：** 参考实现（MatrixMedia / 麦田 / Easel）里**一个都没有** —— 三家都只采
总量和作品级指标。写一个没验过的路径进这份清单，比空着更坏：下一轮会照着它去请求，
拿回空响应后误判成「这号没有受众数据」。

**核实方法：** 打开上面那个页面，`hamuna browser net`（不带 match）看它自己发了什么；
找到人群维度的端点就补进来，把这里改成「实测 <日期>」；找不到就在这段下面记一笔
「只有页面文案，没有结构化接口，只能截图让人读」。

**落到台账前先想清楚：** 受众数据是**账号级**的，不是单条作品级。台账的 `reviews` 挂在
`assetId` 上，装的是「这一条表现如何」。**不要把账号级受众硬塞进作品级复盘** ——
那是两个分母。要存就等 `reviews` 之外有承载位置（见 `docs/sino-pipeline-gaps.md` G28）。

---

## 核实一次（照这个顺序跑，不要跳）

平台改版是常态，清单会腐化。第一次用某个平台、或隔了很久再用，先跑这三步：

1. `hamuna browser open <analyticsUrl>`，等页面渲染出数字；
2. `hamuna browser net`（不带 match），看端点清单里有没有本文件写的那个；
3. 有 → `--index 0` 读正文，对照本文件的字段表核对一遍；对不上就**当场改本文件**，
   把「未实测」改成「实测 <日期>」并写下真实字段。
   没有 → 说明端点换了，同样改本文件；**不要按旧字段名猜着取数**。

---

## 落到台账的口径（与 `ops-review/SKILL.md` 一致，这里只强调易错的三条）

1. **`--followers` 是单条作品的涨粉净增**，不是账号总粉丝数。抖音用
   `subscribe_count`，视频号用 `followCount`，其余平台没有就不传。
2. **`--completionRate` 是 0–1 小数**。这些端点里都没有完播率 → **不传**。
3. **平台不给的指标一律不传，不许填 0。** 0 会被当成「确实是零」。
   抖音无收藏、B 站无涨粉、快手无收藏无分享 —— 这几格就是空的。
