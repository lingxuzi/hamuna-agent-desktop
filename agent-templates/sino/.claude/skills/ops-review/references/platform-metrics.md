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
# 1. 从后台首页点进数据页（App 必须在运行；采集器用的是这个工作区的登录态）
#    起点是 creatorHomeUrl，不是拼出来的 analyticsUrl —— 理由见 05-OPS.md
#    「访问运营数据：从后台点进去，不拼 URL」
hamuna browser open <creatorHomeUrl>        # 值来自 `hamuna platforms <id> --json`
hamuna browser fields                       # 找数据 / 看板入口，菜单名以它列出来的为准
hamuna browser click --text "<数据入口>"
hamuna browser status                       # 确认真的换页了，不是还停在首页
```

`click --text` 只认「可点元素 + 完整可见文字」两件事同时成立，报
`No visible element matches text` 不代表页面上没这东西：

- 文字对但元素不是按钮 / 链接 / `li` → 用 `--selector`。
- 文字只匹配到标签的一半（`发布图文` 实际是 `发布图文 支持常用图片格式`）→ 传完整标签。
- 元素在视口外 → 先 `scroll --selector <容器>` 再点。

抖音后台左侧导航是 `li[role=menuitem]`，**有稳定 id，直接用 id 点**：

| 菜单 | 选择器 |
|---|---|
| 首页 | `#douyin-creator-master-menu-nav-home` |
| 内容管理 | `#douyin-creator-master-menu-nav-content` |
| 数据中心 | `#douyin-creator-master-menu-nav-data-center` |
| 收入变现 | `#douyin-creator-master-menu-nav-cash` |

```bash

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
| 列表里 `200 0b`，`--index` 打印 `(empty response — HTTP 200, 0 bytes …)` | 请求被拒（登录态不被接受 / 风控），**不是「这号没数据」** | 停下来查登录；**不许记 0**（无人值守轮次没有人可问：不记 0、不猜，把「请求被拒（200 0b）」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，跳过这条素材） |
| 记录里有条目但 `bodyBytes=0`，且页面上的数字明明有值 | 页面用 `XMLHttpRequest.responseType='json'` 发的请求，旧记录器只读 `responseText` 会抛异常 → 正文丢了 | 已修（`browser.rs` 记录器补了 `json` 分支）。若仍复现，用 `browser read` 的数字兜底并在 `--gap` 写「正文未捕获」 |
| 记录空了但页面刚导航过 | 记录住在页面内存里，**导航一次就全丢** | 顺序永远是「先 open → 等加载完 → 再 net」 |
| `truncated: true` | 超过 40 条上限，最旧的被丢掉了 | 缩小 match 范围；或分批 open |

---

## 已核实的端点（按平台）

> **「未实测」= 本机没跑过，先按「核实一次」验一遍再依赖。**
> 核实通过后把这一行改成「实测 YYYY-MM-DD」，并在下面记下真实响应结构。

### 抖音 · 数据看板（粉丝趋势 / 日指标）

- 页面：`https://creator.douyin.com/creator-micro/data-center/operation`
- 端点：`/janus/douyin/creator/data/overview/dashboard`（兄弟端点 `…/dashboard/fans?recent_days=7`）
- 状态：**实测 2026-12-10**

点进去的路（左侧导航是 `li[role=menuitem]`，`click --text` 认不出来，必须用 id）：

```bash
hamuna browser open https://creator.douyin.com/          # creatorHomeUrl
hamuna browser click --selector "#douyin-creator-master-menu-nav-data-center"
hamuna browser status                                     # 应落到 /creator-micro/data-center/operation
hamuna browser net --match "overview/dashboard"
hamuna browser net --match "overview/dashboard" --index 0 # 注意：index 是「过滤后」的序号
```

`--index` 数的是 `--match` 之后那一列的第几条，不是全量列表的序号。给错序号会读到隔壁的
JS bundle 正文，看着像「端点返回了压缩过的代码」。

响应 `{"metrics":[{english_metric_name, metric_name, metric_value, trends[]}], status_code, status_msg}`。
2026-12-10 一次实际返回的 13 项：

| `english_metric_name` | 页面叫法 | 对应复盘字段 | 口径 |
|---|---|---|---|
| `play_cnt` | 播放量 | —（账号级，不进单条 review） | 区间内账号总播放（不是单条） |
| `digg_cnt` | 作品点赞 | — | |
| `comment_cnt` | 作品评论 | — | |
| `share_count` | 作品分享 | — | |
| `net_fans_cnt` | 净增粉丝 | —（账号级，不进单条 review） | **日增量**，`trends[]` 求和才是区间涨粉；单条涨粉取 `work_list` 的 `subscribe_count` |
| `cancel_fans_cnt` | 取关粉丝 | — | 老清单里没有这一项 |
| `total_fans_cnt` | 粉丝 | — | 存量快照，不是涨粉 |
| `completion_rate_5s` | 5秒完播率 | —（账号级，不进单条 review） | **0–1 小数**；这是「5 秒留存」，不是逐条完播率；单条完播率取 `work_list` 的 `completion_rate` |
| `bounce_rate_2s` | 2秒跳出率 | — | 0–1 小数 |
| `avg_view_second` | 平均播放时长 | — | 秒 |
| `cover_click_ratio` | 封面点击率 | — | 0–1 小数 |
| `homepage_view_cnt` | 主页访问 | — | |
| `publish_cnt` | 投稿量 | — | |
| 收藏 | — | — | **抖音看板没有收藏指标**，账号级 `--saves` 不传 |

`trends[]` 每项是 `{date_time: "YYYYMMDD", value, douyin_value, xigua_value, yumme_value, change_rate?}`。
`value` 是三个来源（抖音 / 西瓜 / 其他）的合计，**逐条复盘要的是单条不是合计，别拿这个顶**。

**已知限制**：

- **T+1 结算**：当天数据查不到（`2026-12-10` 读到的窗口是 `12-03~12-09`）
- 日明细窗口固定约**最近 37 天**，更长区间被截断
- 超出窗口的历史**无法回溯** → 想要趋势只能靠每天采集、本地累积；
  **这也意味着「补历史数」是做不到的，没数据就空着**

### 抖音 · 作品列表（逐条精确数据）

- 页面：`https://creator.douyin.com/creator-micro/content/manage`（内容管理 → 作品）
- 端点：`GET /janus/douyin/creator/pc/work_list?status=0&count=12&max_cursor=<游标>`
  （页面实际还会带 `scene=star_atlas&creator_pc_work_manage_version=1`）
- 状态：**实测 2026-12-10**

**这一页 `browser snapshot` 就够，不用 `net`。** 逐条的播放 / 点赞 / 评论 / 分享 / 收藏 /
完播率 / 2 秒跳出率 / 吸粉量都直接渲染在列表行里：

```bash
hamuna browser open https://creator.douyin.com/          # creatorHomeUrl
hamuna browser click --selector "#douyin-creator-master-menu-nav-content"
hamuna browser status                                     # 应落到 /creator-micro/content/manage
hamuna browser snapshot                                   # 逐条数据全在里面
```

```text
text "播放" 35 | "点赞" 2 | "评论" 0 | "分享" 0 | "收藏" 0
text "完播率" 5.41% | "2秒跳出率" 38.46% | "吸粉量" 0
```

**视频行和图文行给的指标不是同一套**（2026-12 起）：

| 行类型 | 列表里给的 |
|---|---|
| 视频 | 播放 / 点赞 / 评论 / 分享 / 收藏 / **完播率** / **2秒跳出率** / 吸粉量 |
| 图文 | 播放 / 点赞 / 评论 / 分享 / 收藏 / **划走率** / **文案展开率** / **平均浏览图片数** / 吸粉量 |

图文的「划走率」和视频的「2 秒跳出率」不是同一个数，图文的 `completion_rate` 是「图文看完率」。
**两者不能并排比较**，也不要把图文的「平均浏览图片数」当成完播。

要更细的字段（下面这份）就走 `net`。响应里**有两套并列结构，别只看一套**：

| 结构 | 内容 |
|---|---|
| `aweme_list[]` | `aweme_id` / `desc` / `create_time`（epoch 秒）/ `statistics`（只有 6 项）/ `status`（`is_private` / `in_reviewing` / `reviewed` / `is_prohibited`） |
| `items[]` | `id` / `create_time` / `description` / `type`（1=图文, 2=视频）/ `visibility` / `review` / **`metrics`（25–29 项，复盘要的全在这）** |

`items[].metrics`（2026-12-10 实测）：

| 字段 | 对应复盘字段 | 口径 |
|---|---|---|
| `view_count` | `--views` | 精确播放 |
| `like_count` | `--likes` | |
| `comment_count` | `--comments` | |
| `share_count` | `--shares` | |
| `favorite_count` | `--saves` | |
| `subscribe_count` | `--followers` | **这条作品带来的涨粉**，台账要的「净增」口径 |
| `unsubscribe_count` | — | 取关 |
| `completion_rate` | `--completionRate` | 0–1 小数（`0.054054` = 5.41%）；**视频=完播率，图文=图文看完率** |
| `completion_rate_5s` | — | 5 秒留存 |
| `bounce_rate_2s` | — | 2 秒跳出率 |
| `avg_view_second` | — | 平均播放时长（秒） |
| `avg_view_proportion` | — | 平均观看进度 |
| `description_completion_rate` / `description_spread_rate` | — | 图文专属：文案展开率 |
| `image_avg_view_count` | — | 图文专属：平均浏览图片数 |
| `cover_show` / `cover_click_rate` | — | **口径不明，别当曝光量**（实测 `cover_show` 小于 `view_count`，不可能是曝光） |
| `dislike_count` / `dislike_rate` / `download_count` / `danmaku_count` / `fan_view_proportion` / `homepage_visit_count` | — | 不进统一口径 |

`aweme_list[].statistics` 只有 `play_count` / `digg_count` / `comment_count` / `share_count` /
`collect_count` / `forward_count` —— **没有完播率、没有涨粉**。要复盘就取 `items[].metrics`。

游标分页：`has_more` + `max_cursor`。**翻页 = 页面自己发请求**，
所以要在页面上点「下一页 / 滚动」，再对每条响应做 `net --index`。

> 2026-12-22 复盘：抖音数据中心 `overview/dashboard` 与内容管理页 `browser snapshot` 在本机 webview 复测通过（当前测试账号无可见作品，`work_list` 返回空列表）；小红书内容分析 `permission/query` + `note/analyze/list` 复测拿到真实笔记数据。完整可复用操作步骤见 `.claude/sino-webview-playbook.md`（相对 references 为 `../../../sino-webview-playbook.md`）。

### 抖音 · 评论区

- 页面：`https://creator.douyin.com/creator-micro/interactive/comment`
- 入口：后台首页「互动管理 → 作品评论」→「评论管理」按钮
- 端点：`GET /web/api/third_party/aweme/api/comment/read/aweme/v1/web/comment/list/select/?aweme_id=<作品id>&cursor=0&count=10`
- 状态：**实测 2026-12-10**

```bash
hamuna browser open https://creator.douyin.com/          # creatorHomeUrl
hamuna browser click --text "评论管理"                    # 首页互动管理卡片里的按钮
hamuna browser status                                     # 应落到 /creator-micro/interactive/comment
hamuna browser net --match "comment/list/select"
```

评论按作品拉：`aweme_id` 是必带的查询参数，**所以要先把作品 id 拿到**（见上一节的
`items[].id`），再在页面上点「选择作品」换目标。`cursor` 分页、`count` 默认 10。

页面结构（2026-12-10）：顶部一条作品选择器 + 评论列表，右侧有 `搜索评论关键词` 输入框和
`选择作品` 按钮。**只读**：不回复、不点赞、不置顶（`05-OPS.md` 红线）。

页面上另有一条 `GET /aweme/v1/creator/comment/info?aid=2906`（95 字节），是评论总数之类的
汇总，不是评论正文。

### 曝光量（`--impressions`）：抖音单作品这一层还没有端点

曝光量是「平台把这条推给了多少次」，和 `--views`（点了多少次进来看）是两个口径。
复盘靠两者之比（点击率）把三种情况分开：没给量、给了量没人点、点了没看完。

**抖音这份清单里没有任何一个端点确认给过单作品的曝光量**（小红书有，见下方「小红书 · 内容分析」的
`imp_count` → `--impressions`）。账号级的
`overview/dashboard` 是日指标（见上一节），不是单作品的；`work_list` 的
`items[].metrics` 里也没有曝光字段。

2026-12-10 把 `work_list` 的 `items[].metrics` 25–29 项逐项过了一遍，唯一名字像曝光的只有
`cover_show`。但实测 `cover_show=6` 而 `view_count=59`，**曝光不可能小于播放**，
所以它不是曝光量，口径未明。

要采就现场找，按「核实一次」那套流程：

```bash
# 从内容管理页点某一条作品进去，不是拿 id 拼深链
hamuna browser open https://creator.douyin.com/       # creatorHomeUrl
hamuna browser click --selector "#douyin-creator-master-menu-nav-content"
hamuna browser click --text "<作品标题前 12 字>"
hamuna browser net --match '<端点关键字>'
```

候选字段名（**都未核实**，别按名字硬套）：`show_count` / `exposure_count` /
`impression_count` / `exposure_cnt`。读到真实响应后，把字段名、端点、日期写进本节，
并删掉这一段「未核实」。

**采不到就留给 `null`，不要拿播放量冒充曝光。** 两者相等时点击率永远是 100%，
而 100% 不是「点击率很高」，是「这个数不存在」。没有曝光，交叉判据只跑后两段
（完播率 / 互动率），前面那两段判不了 —— 判不了就说判不了。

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
- 状态：**实测 2026-12-14**

笔记：`view_count`（**小红书叫「观看数」，不是播放量**）→`--views`、`likes`→`--likes`、
`comments_count`→`--comments`、`collected_count`→`--saves`、`shared_count`→`--shares`。

⚠️ 需 `x-s` / `x-t` 签名头，由页面自带的 `window._webmsxyw` 生成。
我们**不实现签名**，只读页面已经发出的那份。

**端点 B 的实测结构（2026-12-14）**：`data.notes[]`，每条带
`id`（作品 id）/ `display_title` / `time`（`YYYY-MM-DD HH:mm`）/ `view_count` /
`likes` / `comments_count` / `collected_count` / `shared_count` / `tab_status` /
`visible_time`（秒）/ `xsec_token`。作品 id 不在链接里，在 DOM 的
`.note-card[data-impression]` 属性里（`noteTarget.value.noteId`）。

⚠️ **作品列表页的 DOM 数字顺序是 观看 | 评论 | 点赞 | 收藏 | 分享**，跟直觉不一样
（12-14 实测：水槽那条 DOM 显示 `44 0 1 2 2`，接口是 likes 1 / comments 0）。
**读精确值一律读接口，不抠 DOM。**

### 小红书 · 内容分析（逐条曝光与停留）—— 复盘取数走这里

- 页面：创作后台首页 → 左侧「数据看板」→ 展开 →「内容分析」
  （URL `https://creator.xiaohongshu.com/statistics/data-analysis`，由点击到达，不是拼出来的）
- 端点 A：`GET /api/galaxy/creator/datacenter/permission/query`
- 端点 B：`GET /api/galaxy/creator/datacenter/note/analyze/list?post_begin_time=<ms>&post_end_time=<ms>&type=0&page_size=10&page_num=1`
- 状态：**实测 2026-12-14**

**端点 A 是权限开关，先读它**：`status: 2` + `display_more_data: 1` = 数据权限已开通。
没开通时（`status` 不是 2）内容分析页给不出曝光分项，笔记列表页仍能给观看数 ——
这时候**不许拿观看数冒充曝光**。

**端点 B 的字段映射（`data.note_infos[]`）**：

> **小红书术语（硬口径）**：`imp_count` 是**曝光数**（平台把这条推出去多少次），
> `read_count` 是**观看数**（不是播放量）。录复盘时 `--impressions` 只能填 `imp_count`、
> `--views` 只能填 `read_count`，两者不许互换，也不许把曝光数当「总播放」。
> **数值只能从 `browser net` 读到的接口 JSON 里取**；不许用 `browser eval` / `browser read`
> 抠页面表格（DOM 表头顺序是 `曝光 | 观看 | 封面点击率 | 点赞 | 评论 | 收藏 | 涨粉 | 分享 | 人均观看时长 | 弹幕`，
> 涨粉在分享**前** —— 2026-12-24 就因抠 DOM 把涨粉/分享读反，还编出了接口里不存在的 4123/1837）。
> 没读到就留空，不许编造或用旧记忆补。

| 字段 | 对应复盘字段 | 口径 |
|---|---|---|
| `imp_count` | `--impressions` | **曝光数**（平台把这条推出去多少次） |
| `read_count` | `--views` | **观看数**（不是播放量） |
| `like_count` | `--likes` | |
| `fav_count` | `--saves` | 收藏 |
| `comment_count` | `--comments` | |
| `share_count` | `--shares` | |
| `increase_fans_count` | `--followers` | **这条内容带来的涨粉**（不是账号总粉丝） |
| `coverClickRate` | —（脚本自己算 `ctrPct`） | 平台给的封面点击率，0–1 小数（0.074 = 7.4%）。分母跟 `read_count / imp_count` 不完全一致，以平台这个为准 |
| `view_time_avg` | — | 平均浏览时长（秒）。**图文没有完播率**，这个不是完播率 |
| `audit_status` | — | 1 = 已过审 |
| `post_time` / `update_time` / `user_update_time` | — | 毫秒时间戳（发布 / 数据更新时间 / 内容更新时间） |
| `danmaku_count` | — | 弹幕，小红书恒 0 |

**没有的字段**：曝光以外的曝光分项（封面曝光、页内曝光）平台不给；
**单条完播率平台不给**，`--completionRate` 一律不传。

`post_begin_time` / `post_end_time` 默认是最近 30 天；`total` 给符合条件的笔记总数。
翻页靠页面自己发请求（`page_num` +1），一次一页 10 条。

**怎么走到这一页**（`click --text` 认不出侧边栏，那些是 div 不是 button）：

```bash
hamuna browser open "https://creator.xiaohongshu.com/new/home"
# 左侧「数据看板」要先点开子菜单；browser click --text 认不出 span/div，
# 用 eval 触发页面自己的点击（同一套路由，页面自己跳）：
#   [...document.querySelectorAll('.d-menu-item__title')].find(e=>e.textContent.trim()==='内容分析').closest('.d-menu-item').click()
hamuna browser status                                    # 落到 /statistics/data-analysis
hamuna browser net --match "permission/query" --index 0  # 先确认权限
hamuna browser net --match "note/analyze/list" --index 0  # 逐条数据
```

⚠️ `browser net` 的记录住在页面内存里，**导航一次就全丢**：先 open → 等加载完 → 再 net。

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

1. `hamuna browser open <creatorHomeUrl>` → `browser fields` 找数据入口 → `browser click`
   点进去，等页面渲染出数字；
2. `hamuna browser net`（不带 match），看端点清单里有没有本文件写的那个；
3. 有 → `--index 0` 读正文，对照本文件的字段表核对一遍；对不上就**当场改本文件**，
   把「未实测」改成「实测 <日期>」并写下真实字段。
   没有 → 说明端点换了，同样改本文件；**不要按旧字段名猜着取数**。

---

## 落到台账的口径（与 `ops-review/SKILL.md` 一致，这里只强调易错的三条）

1. **`--followers` 是单条作品的涨粉净增**，不是账号总粉丝数。抖音用
   `subscribe_count`，视频号用 `followCount`，其余平台没有就不传。抖音看板的
   `net_fans_cnt` 是账号级日增量，**不进单条 review**。
2. **`--completionRate` 是 0–1 小数**。抖音单条取 `items[].metrics.completion_rate`
   （视频=完播率，图文=图文看完率），其余平台没有这个字段 → **不传**；抖音看板
   5 秒留存 `completion_rate_5s` 不改写单条 `--completionRate`。
3. **平台不给的指标一律不传，不许填 0。** 0 会被当成「确实是零」。
   抖音单条有收藏（`favorite_count` → `--saves`）；B 站无涨粉、快手无收藏无分享 ——
   这几格就是空的。
