# 抖音 — 平台实测记录

模板只收**来自平台的稳定事实**（会随平台改版变的就用日期标住）。工作区自己的
踩坑流水记在 live 工作区的同名文件里，不回流模板。

## 2026-12-10 公开发测试帖：自互动实测（mid=7717563833195187507）

用户要求：发布后从首页搜索进作品页 → 完整看一遍 → 点赞 → 收藏 → 留一条评论钩子。

| 步骤 | 结果 | 证据 |
|---|---|---|
| 首页搜索找到这条 | ✗ | 多次下拉无结果，作者主页网格里也没有 —— 刚过审的新作品还没进搜索索引 |
| 进作品页完整看 | ✓ | 注：本次实际是直接 `open` 作品页看的，搜索入口没走通 |
| 点赞 | ✓ | `[data-e2e=video-player-digg]` → `video-player-is-digged`，点赞数变 1 |
| 收藏 | ✓ | `[data-e2e=video-player-collect]` → `video-player-is-collected` |
| 留评论 | ✗ | 见下 |

### 作品页（`/note/<id>`）评论区在窄视口是收起的

- 右侧评论栏 `.ayyuDOMc` 在 692 宽的视口里是 `display:none`。评论编辑器
  `.public-DraftEditor-content` 宽度 0，点不动、`focus()` 拿不到。
- 强推 `display:flex; width:340px; position:fixed` 之后，`.comment-input-inner-container`
  有一个 `readonly` 的占位 `input`（0×0），点占位区会生成可编辑的
  `div.notranslate.public-DraftEditor-content`，可以直接 `innerText=` + 派发 `input` 写进草稿。
- **发送控件是一个无 role、无文案的 `svg`**（`.comment-input-inner-container` 内第 2 个 `svg`
  的 `parentElement`）。`PointerEvent` 序列、`click()`、`browser click`、回车全部不提交，
  评论区一直「暂无评论」，草稿还在。
- `browser press --key Enter` 其实可用（之前记的「所有键都拒」是错的；拒的是 Backspace 之类）。

### 回读判据

评论发没发出去，只看 `.comment-mainContent`：出现自己那条、且「暂无评论」消失才算。

### 关不掉的采集器

`browser close` 报 `kept … the collector board is showing this page`。首页搜索链（`ops-signal`）
结束时会停在 `live.douyin.com/ucenter/security/storage-bridge/index.html`，这页还在采集器板上
显示时，`close` 就会为它保留整个浏览器 —— 连当前这条 `www.douyin.com` 也一起关不掉。
**要让 Agent 能关，用户得先收起采集器板。**

## 2026-12-21 作品详情 modal 评论区默认收起（评论线索采集）

- 从主页点作品封面进入 `?modal_id=…` 后，评论区默认不展开，页面也不会发 `comment/list`。
- 必须再点 `[data-e2e="feed-comment-icon"]`（页面可能有多个，点第一个即可）→ 弹出「全部评论」面板 → 页面发出 `aweme/v1/web/comment/list/`。
- 取响应体：`hamuna browser net --match comment/list --index 0 --json > /tmp/c0.json`，喂 `scan-comments.mjs --platform douyin --file /tmp/c0.json`。
- 采集完 `hamuna browser close`。

## 待补

- 公开作品页的首页搜索入口（新帖进索引要一段时间，还没在搜索结果里点到过）。
- 宽视口（≥1200）下评论栏是否常驻、发送键能否点动。
