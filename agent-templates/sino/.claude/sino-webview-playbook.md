# 内置 webview 运营流程手册（可复用）

> 2026-12-22 全量实测记录。只写**跑通过、拿到真实数据**的路径；每个平台的登录态前提不满足时停下报人，不伪造数据。
> 平台改版先以现场为准，走通后回写本文件。

## 公共约定

- 【必做】每次 `browser` 操作前带 `--workspace ~/.hamuna/projects/sino`（CLI 需要 `HAMUNA_PORT`，App 运行时天然有）。
- 流程结束前最后一条命令：`hamuna browser close`（发布回读期间除外）。
- `browser eval` 单条表达式走 `--expr` 或 `--stdin`；SPA 跳转是异步的，`status` 立即读可能还是旧 URL，等 1–2 秒或轮询。
- `browser net` 只保留**最近 40 条**请求，按页面导航清空；先 `open` → 等加载完 → 立刻 `net --match '<端点>' --index <过滤后序号>`。读完再用下一句，别先做别的动作把缓冲挤掉。
- `net --index` 是**过滤后**序号。body 为 `null` 多半是被挤出缓冲或响应过大。
- `browser read` 会输出整页 HTML（含大段 base64/script），结构化读取优先 `browser eval`、`browser snapshot`、`browser fields`、`browser net`。
- 页面坏了（`Browser returned malformed JSON` / status 也报错）→ `hamuna browser close` 后重新 `open`，不要在坏状态上硬重试。

## `browser search`（站外关键词搜索，ops-topic 必做）

- 默认引擎是 **bing**（`--engine 360` / `baidu` 可换），不需要传 `--engine`。
- 用法：`hamuna browser search "<词>" [--json]`。结果含标题 / 链接 / 摘要。
- 返回后页面停在搜索结果页；要细读某条再 `browser open <url>`。
- 话题热度排序：同一个本质词分别跑 `browser search`（站外）与目标平台站内搜索（抖音搜索页 / 小红书搜索页），把看到的高赞内容并入关键词地图。**这是 ops-topic 的必须步骤，不能只靠热榜或脑内判断。**

## 抖音（douyin）

登录态：`https://creator.douyin.com/` 不跳登录页；后台首页可读。

### 创作者后台首页

- `open https://creator.douyin.com/` → 自动落到 `/creator-micro/home`（约 20s，等 status 变 complete）。
- 首页概况栏粉丝数读取（**「关注」数不是粉丝数**：实测 2026-12-26 概况栏是 `关注\n45\n\n粉丝指数\n9\n\n获赞\n0`，标签在前数字在后，两行式布局最容易把关注数配给粉丝）：
  ```bash
  hamuna browser eval --expr "(()=>{const lines=(document.body.innerText||'').split('\n').map(s=>s.trim()).filter(Boolean);const i=lines.findIndex(s=>/^(粉丝指数|粉丝数|粉丝)$/.test(s));if(i>=0){const m=/^([\d.]+(?:万|w|W|亿)?)$/.exec(lines[i+1]||'');if(m)return m[1];}const m=(document.body.innerText||'').match(/(?:^|\n)\s*(?:粉丝指数|粉丝数|粉丝)[\s:：]*([\d.]+(?:万|w|W|亿)?)/);return m?m[1]:''})()"
  ```
  只认「粉丝指数 / 粉丝数 / 粉丝」标签紧跟的那个数（先查独立标签行，再查同一行 标签+数字），不跨标签、不跨行；返回空串就是读不到 → 问用户，不拿关注数顶替。

### 数据中心（复盘取数）

```bash
hamuna browser open https://creator.douyin.com/
hamuna browser click --selector "#douyin-creator-master-menu-nav-data-center"
hamuna browser status                         # /creator-micro/data-center/operation
hamuna browser net --match 'overview/dashboard' --index 0
```

返回 `metrics[]` 真实 JSON（字段映射见 `skills/ops-review/references/platform-metrics.md`）。

### 内容管理 / 作品列表（复盘 + 回读）

```bash
hamuna browser click --selector "#douyin-creator-master-menu-nav-content"
hamuna browser status                         # /creator-micro/content/manage
hamuna browser snapshot                       # 作品行结构化文本
```

当前实测账号页面显示 `作品 (1)` 但列表为空（`work_list` 返回 `aweme_list: []`），这不是流程失败，是账号没有可见作品；真实账号有作品时逐行读 `snapshot`。

### 评论管理

```bash
hamuna browser open https://creator.douyin.com/
hamuna browser click --text '评论管理'        # 异步跳转，稍等再 status
hamuna browser status                         # /creator-micro/interactive/comment
```

无可见作品时页面显示「选择作品 / 没有更多的作品」，不会发评论接口。有作品后用页面「选择作品」切目标。

### 发布上传（不点发布，验证到表单可填）

```bash
hamuna browser open https://creator.douyin.com/          # creatorHomeUrl
# 从后台首页点「作品发布」进入上传页（2026-12-22 实测入口，不拼深链）
# 落点 /creator-micro/content/upload；若有「继续编辑 / 放弃」草稿提示，按现场处理（验证时选放弃）
hamuna browser upload --selector 'input[type=file]' --file '<视频绝对路径>'
# URL 自动变为 /creator-micro/content/post/video?enter_from=publish_page
hamuna browser fill --selector 'input.semi-input' --value '<标题>'
```

- 标题 placeholder 已改为 `填写作品标题，为作品获得更多流量`（旧文档的 `添加作品标题` 已失效）；定位统一用 `input.semi-input` 或 `input[placeholder*="作品标题"]`。
- 可见性：`browser eval` 找到文本为「公开 / 好友可见 / 仅自己可见」的 span，给 `closest('label')` 设 id（如 `sino-vis-private`），再 `browser click --selector '#sino-vis-private'`；回读 label 的 `dataset.checked`。
- **真正提交只走 `hamuna browser publish --platform douyin --asset-id <id> ...`**（服务端校验 plan）；验证流程不点发布。

### 作品详情 + 评论区（评论线索）

- 入口：公开主页 `https://www.douyin.com/user/<secUid>` → `browser scroll --down 2` → 点第一个 `a[href*="/video/"]`（或 `eval` 点击），URL 变 `...?modal_id=<awemeId>`。
- 作品描述：`browser eval --expr "document.querySelector('[data-e2e=\"video-desc\"]')?.textContent"`。
- 打开评论：`[data-e2e="feed-comment-icon"]` 有多个，`browser eval` 点第一个可见的 `.click()`；评论区出现 `[data-e2e="comment-list"]`。
- 评论 DOM：`[data-e2e="comment-item"]` 的 `textContent` 可读（`innerText` 可能为空）。
- 接口：`https://www-hj.douyin.com/aweme/v1/web/comment/list/`（200）。**点完立刻** `browser net --match 'comment/list' --index 0 --json > /tmp/dy-c0.json`，再跑 `scan-comments.mjs --platform douyin`。从 profile 进 modal 的场景不一定发 `aweme/detail`，不要等它。
- 注意：视频流请求很多，`net` 缓冲 40 条，容易被挤掉。

### 主页作品采集

- 用 `hamuna browser profile-works --url <profileUrl> --platform douyin --limit 10`（内部等待水合，输出真实标题 / 点赞 / 均赞与中位数）。
- 或 `bench-find --platform douyin "<关键词>" --fast`（搜索页 → 主页预筛 → 候选；实测通过）。
- 主页头部统计：`[data-e2e="user-info-fans"]` / `[data-e2e="user-info-like"]` 取最后一个非空行；简介从 `[data-e2e="user-info"]` 叶子节点拼接。

### 热榜

- `hamuna browser open https://www.douyin.com/hot`（约 20s）→ `browser eval` / `browser read` 读热榜标题和「N万人在看」。公开页，无需登录。

## 小红书（xiaohongshu）

登录态：`https://creator.xiaohongshu.com/new/home` 可读（不跳登录）。

### 创作者后台首页与菜单

- `open https://creator.xiaohongshu.com/new/home`。
- 左侧菜单在 `.d-menu-item__title`（`首页 / 笔记管理 / 数据看板 / 内容分析 / 粉丝数据 ...`）。

### 内容分析（复盘取数）

```bash
hamuna browser open https://creator.xiaohongshu.com/new/home
hamuna browser eval --expr "(()=>{const el=[...document.querySelectorAll('.d-menu-item__title')].find(e=>e.textContent.trim()==='内容分析');(el.closest('.d-menu-item')||el).click();return 'clicked';})()"
hamuna browser status                         # /statistics/data-analysis
hamuna browser net --match 'permission/query' --index 0
hamuna browser net --match 'note/analyze/list' --index 0
```

- 第一次 eval 点击若报 `Browser returned malformed JSON: EOF...`，`browser close` 重开后再执行即可恢复。
- 端点字段映射见 `skills/ops-review/references/platform-metrics.md`。
- **取数只认 `note/analyze/list` 的接口 JSON**：`imp_count` = **曝光数** → `--impressions`；`read_count` = **观看数** → `--views`（小红书不叫播放量）。**不许用 `browser eval` / `browser read` 抠页面表格数字**（表头顺序 `曝光 | 观看 | 封面点击率 | 点赞 | 评论 | 收藏 | 涨粉 | 分享 | 人均观看时长 | 弹幕`，涨粉在分享**前**，抠 DOM 已读反过）；没读到就留空，禁止编造/估算。

### 笔记管理 / 回读

- `open https://creator.xiaohongshu.com/new/note-manager`。
- `browser eval` 读 `[data-impression]` 卡片；`noteTarget.value.noteId` 是作品 id；正文列有标题 / 时间 / 数字（DOM 数字顺序：观看 | 评论 | 点赞 | 收藏 | 分享；这里的观看是**观看数**，不是播放量，精确值读 `user/posted` 接口 JSON 的 `view_count`）。

### 发布（图文，不点发布）

```bash
hamuna browser open https://creator.xiaohongshu.com/publish/publish   # 默认落「上传视频」tab
# 点可见的「上传图文」tab（隐藏 duplicate x=-9758，不能直接 click --text）
hamuna browser eval --expr "(()=>{const t=[...document.querySelectorAll('.creator-tab')].find(e=>e.innerText.trim()==='上传图文'&&e.getBoundingClientRect().x>0);t.click();return 'ok';})()"
# URL 变 ?from=tab_switch
hamuna browser upload --selector 'input.upload-input' --file '<图片绝对路径>'
hamuna browser fill --selector 'input.d-text' --value '<标题>'
```

- 正文框是 `.tiptap.ProseMirror` contenteditable。
- 发布按钮在 `<xhs-publish-btn>` 的 **closed shadow root** 内，`browser fields` 可见但 eval 读不到内部；`browser publish` 已处理。真正提交只走 `hamuna browser publish --platform xiaohongshu --asset-id <id> ...`。
- 若有「继续编辑 / 放弃」提示按现场处理。

### 搜索页 + 笔记详情 + 评论线索

- 搜索页：`open https://www.xiaohongshu.com/search_result?keyword=<urlencoded>&source=web_search_result_notes`（公开页）。
- 每张卡有隐藏的 `a[href*="/explore/<id>"]` 和可见的 `a[href*="/search_result/<id>?xsec_token=..."]`。**必须点可见的带 `xsec_token` 的 `/search_result/` 链接**；点隐藏 `/explore/` 会 404（error_code 300031）。
- 点击后落 `https://www.xiaohongshu.com/explore/<id>?xsec_token=...`，评论自动加载；接口 `//edith.xiaohongshu.com/api/sns/web/v2/comment/page?note_id=...`。
- 立刻 `browser net --match 'comment/page' --index 0 --json > /tmp/xhs-c0.json`，再 `scan-comments.mjs --platform xiaohongshu`。
- 评论 DOM 也可读（如「共 N 条评论」）。

### 主页作品 / 对标候选

- `hamuna browser profile-works --url <profileUrl> --platform xiaohongshu --limit 6`（实测 10s 级，真实标题 / 点赞）。
- `hamuna browser bench-find --platform xiaohongshu "<关键词>" --fast` 可用，但单次可能 2–3 分钟（每个主页 6–10s × 12 个）；CLI 超时给足 250s。
- 主页统计 DOM 是相邻两行（数字行 / 标签行，如 `45 / 关注 / 411 / 粉丝 / 1.2万 / 获赞与收藏`）；`PROFILE_HEADER_QUERY` 已做相邻行拼接修复。

### 图片下载

- `browser images` 列可见图片 URL → `browser download '<url>' --output hamuna_files/temp/<name>.jpg`。

## 其它平台（2026-12-22 实测，2026-12-25 复测仍同）

以下平台当前工作区**未登录**，只能停到登录页，按红线停下报人（不重试、不猜数据）：

| 平台 | 打开后落点 |
|---|---|
| 快手 | `creatorHomeUrl` `https://cp.kuaishou.com/` 落 `cp.kuaishou.com/profile`（平台介绍页，显示「立即登录」） |
| 视频号 | `https://channels.weixin.qq.com/login.html` |
| B站 | `https://passport.bilibili.com/login?gourl=https%3A%2F%2Fmember.bilibili.com%2F` |
| 知乎 | `https://www.zhihu.com/signin?next=%2Fcreator` |
| 公众号 | 跳 `open.weixin.qq.com/cgi-bin/mpqrconnect?...` 扫码页 |

公开页（无登录态）2026-12-25 实测同样受限，不能当采集替代：

| 平台 | 公开页结果 |
|---|---|
| 快手 | `www.kuaishou.com/new-reco` 可打开（title「精彩推荐」），但正文只有登录提示与站点页脚，无作品数据；`www.kuaishou.com/profile/<id>` 能打开且 title 带用户名，但作品流被登录墙挡住（scroll 后正文仍无作品、`cards = 0`、`a[href*=video]` = 0） |
| B站 | `space.bilibili.com` 跳 `passport.bilibili.com/pc/passport/login?gourl=...` |
| 知乎 | `www.zhihu.com` 跳 `signin` |

用户扫码登录后按同法补测并回写本文件（重点：创作者后台数据页端点、作品列表 DOM、发布表单、公开主页作品流）。

## 未执行的边界

- 真实 `browser publish`（点发布提交）需要有人在场 + 平台审批开关，并且属于不可逆外部动作；本次只验证到表单可填，不点提交。
- 发布后的回读（作品管理页出现新作品）、自互动（播放 / 点赞 / 收藏 / 评论钩子）尚未在真实新帖上执行。
