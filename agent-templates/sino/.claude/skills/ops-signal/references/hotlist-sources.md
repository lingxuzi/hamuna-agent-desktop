# 热榜从哪读

> **方法论来源**：Easel `skills/shared/hotlist-apis.md`。
> **改动**：
> 1. **取数通道换了两轮**：
>    - 第一轮：Easel 用 `web_fetch` 打公益 API（60s / xxapi），因为它跑在服务端、IP 被平台反爬。
>      sino 跑在用户机器的内嵌浏览器里，有真实 IP 和登录态，平台自己的热榜页能直接读 ——
>      所以 60s / xxapi 的 API 清单**没有搬**。榜源清单（哪些平台值得看）搬过来了。
>    - 第二轮：补了一条 newsnow 聚合接口，用于**无人值守的会话**（心跳 / IM / 后台任务），
>      那些场景没有 Chat 标签页，`browser open/read` 会白等 15 秒再起一个没人看的采集器。它不替代交互式那套：
>      人在电脑前选题，读平台原页仍然更准。
>    **60s / xxapi 依然没搬** —— 那是每个平台一个 scraper，newsnow 一个接口就聚合了六个平台，
>   多引一个聚合依赖换掉六个平台的解析维护，这个交换是划算的；当年那批单平台 scraper 不是。
>    - 第三轮（2026-12-02）：**把 60s 补回来**，作为「要热度值」时的首选，newsnow 保留为备源。
>      上一轮换掉 60s 的理由只有一条「少一个依赖」，但漏了一件事：**newsnow 不给热度值**，
>      于是「哪条热、热多少、跨平台有没有同时上榜」全靠人肉看标题判断，排序没有依据。
>      2026-12-02 那次扫榜就是这么漏掉「中餐申遗成功」的（抖音第 36 位、头条第 3 位），
>      只按标题「读起来像不像饮食」筛，把真正可蹭的那条当成「中餐宏观、关联度低」毙了。
>      这是**判断失准**，不是依赖多少的取舍 —— 没有量级就没有排序，没有排序就没有取舍。
>    - 第四轮（2026-12-02）：**xxapi 升为首选，60s 降为备源。** 对照 Easel 源码
>      （`easel/trends/builtin.py`）发现它的每平台通道就是 `xxapi 优先 → 60s 兜底`，
>      第三轮把顺序写反了。同日实测：60s 三个端点全 `429 / error code 1027`（IP 限流），
>      xxapi 四个全 200。热度分公式同步改：单榜题不再是纯榜位，改成
>      `0.6 × 榜位分 + 0.4 × 榜内量级分`，公式与实测分布见 `hot-riding.md` 第三节。
>    > **没有「热点定时任务」。** 模板不预置任何扫榜 cron，用户创建的工作区里也没有。
>    > 热点是 `ops-topic` 开一轮时触发 `ops-signal` 拿的；无人值守轮次里看到这个文件，
>    > 是那一轮自己恰好没面板，不是有个任务替你扫好了。
> 2. URL 换成实测过的公开热榜页（2026-11-21 逐个验过状态）。
> 3. Easel 文档把响应字段写作 `hot`，**实测是 `hot_value`**（抖音 / 微博）、`score`（小红书）、`hot_value_desc`（知乎）。按实测的写。
> 4. 加了一条 Easel 没有的红线：**热榜热度值 ≠ `--hotness`**。
> Easel 那边改了这里要跟着改。这行出处别删 —— 删了就没人知道它抄的是哪。

---

## 榜源

| 平台 | 热榜页 | 备注 |
|---|---|---|
| 抖音 | `https://www.douyin.com/hot` | 页面内 fetch 出来的，`browser read` / `browser eval` 能读到；2026-12-22 本机 webview 实测通过（约 20s 打开，真实标题与「N万人在看」） |
| 微博 | `https://s.weibo.com/top/summary` | 没登录态会跳 visitor 登录页 |
| 知乎 | `https://www.zhihu.com/hot` | |
| 今日头条 | `https://www.toutiao.com/hot-event/hot-board/?origin=toutiao_pc` | 直接给榜单 HTML |
| B站 | `https://www.bilibili.com/v/popular/rank/all` | 全站热门榜，不是热搜榜 |
| 百度 | `https://top.baidu.com/board?tab=realtime` | |
| 小红书 | —— | **没有公开网页热榜**（热搜只在 App 内）。不猜 URL |
| 快手 | —— | 没有公开热榜页；`/brilliant` 是精选页，不是热榜 |
| 视频号 / 公众号 | —— | 微信生态没有公开热榜 |

小红书 / 快手 / 视频号 / 公众号要热点，走下面的降级链，**别硬凑**。

## 全量喂给模型，一次出 JSON

一百多条标题塞进一次请求，量很小（三榜 149 条连链接不到 30KB）。**不要用关键词先筛再读** ——
筛一遍就丢一遍信息，而漏掉的那条往往才是唯一的机会。

### 输入什么

```json
{
  "boards": [
    { "platform": "douyin", "total": 49,
      "items": [ { "rank": 5, "title": "让世界见识到中餐的厉害", "hotValue": 9212902,
                   "url": "https://www.douyin.com/search/..." } ] }
  ],
  "direction": { "positioning": "...", "pillars": [...], "audience": "...", "brief": "..." }
}
```

`total` 一定要带 —— 榜位分 `10 × (1 - rank/total)` 要它。`hotValue` 只是给人看的量级参考，
**它不是播放量、不许进 `--hotness`**。

### 要它输出什么

两层：`seen` 是**看见的全部**，`candidates` 是**打算做的**。模型最容易犯的错是把这两件事混成一个
列表 —— 不是漏看，就是给零关联的条目硬编角度。

```json
{ "seen": [
    { "ref": "douyin#5", "title": "让世界见识到中餐的厉害",
      "relevanceScore": 8, "relevanceWhy": "申遗的落点是「怎么做着吃」，正好接菌子怎么煮" },
    { "ref": "douyin#1", "title": "詹姆斯隔扣点燃全场",
      "relevanceScore": 1, "relevanceWhy": "体育，无关" }
  ],
  "candidates": [
    { "ref": "douyin#5", "mergedFrom": ["douyin#5","douyin#37","toutiao#3"],
      "heatScore": 10, "relevanceScore": 8,
      "angle": "专业解读：申遗文件里写的不是「中餐好吃」，是「菌子下锅 40 分钟」这种操作规范",
      "stage": "衰退期", "risk": "无", "compositeScore": 9.20 }
  ] }
```

- `seen` **一条都不能漏**：149 条全在，评分和一句话理由。零关联的就写「体育，无关」，不许跳。
- `mergedFrom` 是**同事件合并的证据**：一个事件在一张榜上占多个位次时，先并成一条、
  取最佳榜位再算分。不写这列就没人知道合并过，同事件会以多条候选的形式占满名额。
- `candidates` **只能从 `seen` 里挑 `relevanceScore ≥ 4` 且有真角度的**。凑数比漏掉更坏 ——
  凑出来的候选会占掉「一次最多 3 个方向」的名额，把真正好的那条挤掉。

### 校验模型给的分，别照抄

1. **算法归我们，判断归模型。** 热度分由代码按榜位算（合并后的最佳榜位），模型只给
   `relevanceScore` 和 `relevanceWhy`。让模型自己算热度分，它会把八个位次说成 S 级。
2. **算一遍综合分，和它对一下。** 差 0.1 以上说明模型在编分，以代码为准。
3. **有角度的才要 `relevanceWhy` 写满；没角度的直说「无关」。** 实测（2026-12-02，149 条）
   模型对体育、娱乐类给的是「体育话题，零关联」这种六个字的判断 —— **这是合格的**，
   逼它给零关联的条目凑字数，只会凑出一堆编出来的理由。判据看下面一条。
4. **`relevanceScore ≥ 4` 却没有具体 `relevanceWhy` 的，一律退回。** 反过来，`angle` 为空或 `—`
   就是「不打算做」，`relevanceWhy` 一句话说清为什么不沾边即可。

### 兜底：候选可以少，覆盖必须满

这两类**每一条都要在 `mergedFrom` 里出现**，漏一条就让模型重跑：

- 任一榜前 10（三榜 = 30 条，不许漏）
- 跨平台同时上榜的事件

**但不是每条都要进 `candidates`。** 实测第一次跑，模型把体育 / 娱乐类零关联题直接丢了，
30 条前 10 只覆盖 24 条 —— 那确实是筛子。同时它给每个候选都编了 `angle`，包括关联度 1 分的
体育新闻，等于硬凑。两个毛病是同一个：**没分开「看见」和「要做」。**

正确形状是两层内层，见上面的输出 schema：

```json
{
  "seen": [ { "ref": "douyin#1", "title": "…", "relevanceScore": 1, "relevanceWhy": "体育，无关" } ],
  "candidates": [ { …带 angle、stage、risk，只放打算做的… } ]
}
```

`seen` 覆盖全部 149 条（或至少前 10 + 跨平台 + 关联度 ≥ 3 的），只带 ref / 分 / 一句理由。
`candidates` 从 `seen` 里挑关联度和角度都站得住的，才写 `angle`。校验器两个都查：
`seen` 的覆盖率 100%，`candidates` 里不许出现 `relevanceScore ≤ 3` 的条目。

2026-12-02 那次翻车，就是先按「标题像不像饮食」筛了一遍，把抖音 #36 的「中餐申遗成功」筛掉了 ——
而它是那一轮唯一能出具体选题的。**全量喂进去，是为了让「看见」这一步不可能漏。**

## 怎么读

**首选：xxapi（带热度值，Easel 的第一顺位）**

```bash
curl -s -H 'User-Agent: Mozilla/5.0' 'https://v2.xxapi.cn/api/weibohot'    # 50 条，hot:"180万"
curl -s -H 'User-Agent: Mozilla/5.0' 'https://v2.xxapi.cn/api/douyinhot'   # 49 条，hot_value:12112366
curl -s -H 'User-Agent: Mozilla/5.0' 'https://v2.xxapi.cn/api/baiduhot'    # 51 条，hot:"790万"
```

返回 `{"code":200,"data":[…]}`，字段按平台不同：

| 端点 | 标题字段 | 热度字段 | 链接字段 |
|---|---|---|---|
| `weibohot` | `title` | `hot`（`"180万"` 字符串） | `url` |
| `douyinhot` | `word` | `hot_value`（整数） | 无，用 `sentence_id` 拼 `https://www.douyin.com/hot/<sentence_id>` |
| `baiduhot` | `title` | `hot`（`"790万"` 字符串） | `url` |

`hot` 是带「万」的中文量级串，**必须先换成数字**才能算分（`"180万"` → `1800000`）。
`douyinhot` 的 `sentence_id` 才是能拼出平台链接的 id，`group_id` 不是。

**`bilibilihot` 不能当榜源用**：它只返回 50 个纯字符串标题，没有热度、没有链接。
B站要走榜位只能读官方热门页，见下面。

**B站和头条走官方接口（xxapi / 60s 都不稳定）：**

```bash
curl -s -H 'User-Agent: Mozilla/5.0' 'https://api.zhihu.com/topstory/hot-list?limit=50'          # 30 条，只给 follower_count，无榜级热度
curl -s -H 'User-Agent: Mozilla/5.0' 'https://www.toutiao.com/hot-event/hot-board/?origin=toutiao_pc'  # 50 条，HotValue
```

头条的 `data[].HotValue` 是整数（榜首 3493 万）；知乎的 `data[].target` 里只有 `follower_count`，
**不是榜热度**，只能当关联度参考，不进热度分。

**备源：60s（Easel 同源）**

```bash
curl -s -H 'User-Agent: Mozilla/5.0' 'https://60s.viki.moe/v2/douyin'    # 49 条，带 hot_value
curl -s -H 'User-Agent: Mozilla/5.0' 'https://60s.viki.moe/v2/weibo'     # 50 条
curl -s -H 'User-Agent: Mozilla/5.0' 'https://60s.viki.moe/v2/toutiao'   # 50 条
curl -s -H 'User-Agent: Mozilla/5.0' 'https://60s.viki.moe/v2/rednote'   # 20 条（无热度值）
curl -s -H 'User-Agent: Mozilla/5.0' 'https://60s.viki.moe/v2/baidu/hot' # 50 条
curl -s -H 'User-Agent: Mozilla/5.0' 'https://60s.viki.moe/v2/bili'      # 不稳定
```

返回 `{"code":200,"data":[{"title","hot_value","link",…}]}`，部分端点嵌套在 `data.data`，解析时两种都判。

**为什么它比读平台原页好**：一条命令拿到多平台的**热度值**，能算榜内量级分。
`browser open` 读原页拿不到这种排序依据。原页只在需要**进入某一条具体内容**
（读正文 / 播放量 / 评论）时才开。

```bash
hamuna browser open "https://www.douyin.com/hot/2775989"   # 进单条热点，读里面的作品和正文
hamuna browser read
```

**第二备源：newsnow（无热度值，只给标题和链接）**，见本文末尾「无人值守时怎么取」。
只有 xxapi 和 60s 都挂了才用它，**且必须在简报里写明「这份没有热度值，热度分只按榜位算」**。
拿不到 `hot_value` 时热度分退化成纯榜位分 `10 × (1 - 榜位/榜长)` —— 这仍然能排序，
只是看不到「榜首领先第二名多少」。

**降级顺序**：xxapi → 60s → newsnow。每一级都要在简报里写清用的哪一级。

## 热度值 ≠ 播放量（红线）

榜上给的是**平台的热度分**（抖音字段 `hot_value`，量级是八位数），**不是播放量**。

`--hotness` 填的是**参考内容的播放量**（口径见 `05-OPS.md`）。

**热榜热度值不许填进 `--hotness`。** 想要 `--hotness` 就打开一条具体的参考内容，
读它的播放量；读不到就**不传**。

## 扫几个、扫多久

- 一次最多扫 2–3 个榜。默认**抖音 + 微博**；单平台号只扫自己那个平台的榜。
- 热榜 5–10 分钟刷新一次。反复刷同一个榜拿不到新信息。
- 一次选题最多归并出 3 个方向（硬约束在 `SKILL.md`）。扫 5 个榜提 20 条，等于没提。

## 降级链

榜读不到 → `browser search` 找公开榜页 → 还是没有 → **问用户**（截图，或者直接说他看到的热点）（无人值守轮次没有人可问：不试 `browser search`、不问用户，按下文「无人值守时怎么取」走 newsnow 接口；仍读不到就跳过这个榜，把「榜没取到」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）
→ 换榜源。

不要用没核实过的第三方接口充数，也不要把接口挂了说成「今天没热点」。

（newsnow 是**核实过**的那一个，下面单独写。除此之外不要临时找别的接口顶上来。）

---

## 无人值守时怎么取（定时任务 / 后台）

定时任务跑在 headless sidecar 里，**没有 Chat 的浏览器窗口**：`hamuna browser open` 会去要
一个永远不会有人开的面板（15 秒超时），`browser read` 直接报
「No browser is open for session X」。所以后台场景**不用**上面那套 `browser open/read`。

改用 newsnow 的公开聚合接口（本项目新增，不是 Easel 搬来的）：

```bash
curl -s \
  -H 'User-Agent: Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36' \
  -H 'Accept: application/json' \
  'https://newsnow.busiyi.world/api/s?id=douyin'
```

**两个头缺一不可。** 不带 `User-Agent`（或带默认的 `curl/x.y`）会被 403 —— 实测过。

返回：

```json
{ "status": "cache", "id": "douyin", "updatedTime": 1795247749687,
  "items": [ { "id": "2756443", "title": "…", "url": "https://www.douyin.com/hot/2756443" } ] }
```

| 字段 | 用法 |
|---|---|
| `status` | `success`（刚抓的）/ `cache`（默认 30 分钟缓存）。两种都能用 |
| `updatedTime` | 这份数据是什么时候的（毫秒）。**拿它判新鲜度**，别拿 `Date.now()` |
| `items[].title` / `.url` | 条目标题 + 平台原链接。`url` 是打开具体内容读播放量的入口 |
| `items[].id` | 平台侧条目 id，不是播放量 |

可用的 `id`（2026-11-21 逐个实测）：

| id | 平台 | 实测 |
|---|---|---|
| `douyin` | 抖音 | ✅ 30 条 |
| `weibo` | 微博 | ✅ 30 条 |
| `zhihu` | 知乎 | ✅ 20 条 |
| `bilibili` | B站热搜 | ✅ 30 条 |
| `toutiao` | 今日头条 | ✅ 30 条 |
| `baidu` | 百度热搜 | ✅ 30 条 |
| ~~`kuaishou`~~ / ~~`xiaohongshu`~~ | 快手 / 小红书 | ❌ 该源不存在，返回 0 条 |

**它不给热度值，只给标题和链接。** 这正好：`--hotness` 要的是播放量，接口里根本没有能
填进去的数 —— 想填就得按 `items[].url` 打开那条具体内容去读播放量，读不到就不传。

三条纪律：

- **未知 `id` 会返回 500**（`Invalid source id`）。宁可少扫一个榜，不要猜 id。
- **接口 403 / 500 / 空列表 → 跳过这个榜，不重试、不换榜硬凑。** 反复重试会把这个第三方
  服务的 IP 拉黑，而且拿不到的东西重试十次也拿不到。
- **返回空列表 ≠ 今天没热点。** 永远说「榜没取到」，不要把它说成「今天没热点」。

它是第三方聚合，不是平台官方 —— 榜位顺序和平台自己的一致，但**延迟 30 分钟量级**（缓存）。
爆发期（0-4 小时）的榜要抢，就还是得靠有浏览器的交互式选题。
