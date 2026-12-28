# 抖音（douyin）发布规范

> **方法论来源**：用户沉淀（现场实测，抖音 2026-12-10；其余平台待实测）

> 主流程在 `../SKILL.md`（1 登录态 → 2 进发布页 → 3 摸清页面 → 6 三关 → 7 租约 / 查重 / `browser publish` → 8 回读）。本文只放抖音专属的入口、选择器与字段口径。**每个数字 / 选择器都要现场 `browser fields` / `browser read` 复核**，和现场对不上以现场为准，走通后按文末「沉淀」写回本文件。

## 平台口径

- 形态：只做视频（`video_aigc` 商业 / `video_clip` 非商业 · 无出镜讲解人 / `video_oral` 非商业 · 有出镜讲解人），见 `../../ops-produce/references/platform-profiles.md`。
- 规格：`hamuna platforms douyin --json`（`limits` / `publishVerdict` / `loginProbe`；**缺字段 = 未核实，现场看**）。
- 登录态：`loginProbe` 是 `text`（扫码前后 URL 一样）。`browser state` 的 cookie `sessionid` 或 `browser read` 命中 `loginWallMarkers` 任一即未登录。
- 域：`creator.douyin.com`。

## 入口（2026-12-10 实测）

不拼深链，从 `https://creator.douyin.com/`（`creatorHomeUrl`）点进去：

- 后台首页「作品发布」卡片 → 发布页 `/creator-micro/content/upload`。
- 图文是「发布图文」标签页，不是默认的视频上传页。**平台固定形态已禁止抖音图文（只做视频），本分支仅作平台能力参考，不再用于发布。** 两条路都能到（实测记录，不作操作指引）：
  - 路 A：点文字要传完整标签（短标签匹配不上）：`发布图文 支持常用图片格式` → `/creator-micro/content/upload?default-tab=3`
  - 路 B：已在 upload 页（默认视频 tab）时切 tab：`browser click --selector ".tab-item-BcCLTS:nth-of-type(2)"`
- 切成功标志：页面文案从「点击上传 或直接将视频文件拖入此区域」变成「…将图片文件拖入此区域」。
- 传图后 URL 跳到 `/creator-micro/content/post/image?…&media_type=image` —— 那才是图文编辑页，**上传页和编辑页是两个页面**。
- 作品管理页：后台 → 作品管理，落到 `/creator-micro/content/manage`。

## 上传（第 4 步）

- （图文分支已停用，以下为能力记录）图文编辑页只有一个 file input，最后一次 `change` 读整个 `FileList`，分几次传会重复上传。最多 35 张（`limits.maxImages`），单张 ≤ 12 MiB，多图只走内联。上传后页面显示「已添加 N 张图片」。
- 视频一次只有一个，别混进多图那批。
- 视频页的发布按钮上传期间是灰的，由 `browser publish` 自己等可点。
- 2026-12-22 实测：`open https://creator.douyin.com/creator-micro/content/upload` → `upload --selector 'input[type=file]' --file <final.mp4>` 成功，URL 跳到 `/creator-micro/content/post/video?enter_from=publish_page`；页面可能出现「继续编辑 / 放弃」草稿提示。上传、填标题、选可见性 `#sino-vis-private` 已验，未点发布。

### 封面（图文页可单独传，不占配图位；图文分支已停用，仅作能力参考）

2026-12-10 实测：图文编辑页顶部「封面设置」缩略图点下去进独立封面向导页（`/creator-micro/content/publish/poster/?enter_from=publish_media&type=image`），不是弹窗：

```bash
hamuna browser eval --expr "(()=>{const c=document.querySelector('.cover-aR0IPJ');c.id='sino-cover-thumb';return 'ok'})()"
hamuna browser click --selector "#sino-cover-thumb"
```

| Tab | 干什么 | 什么时候用 |
|---|---|---|
| 选择封面 | 从已上传图里挑一张、上下滑动裁切 | 封面就在配图里（默认第一张） |
| 上传封面 | 单独传一张封面，不占配图张数 | 封面单独做了一张，或配图里没有合适的 |

「添加文字」tab **不要用** —— 封面字应该合成在图里（`ops-produce`），发布页叠字不进 `ops/assets/`。底部「确定 / 取消」；点「取消」回编辑页，已填标题和正文不丢（SPA 内存保留，实测）。

## 写文案（第 5 步）

两个框，**不是一个**（2026-12-10 实测）：

| 框 | 选择器 | 上限 | 放什么 |
|---|---|---|---|
| 作品标题 | `input.semi-input`（2026-12-22 实测 placeholder 为「填写作品标题，为作品获得更多流量」；旧 `添加作品标题` 已失效） | 20 字节（角标 `0/20`，一个汉字 3 字节，约 6 个汉字） | 一句话标题 |
| 作品描述 | `[contenteditable=true].zone-container` | 1000 字节（角标 `0 / 1000`） | 正文 + 话题 |

`limits.maxTitleLength` 指作品标题框那 20 字节；`maxBodyLength` 指描述框 1000 字节。填框与「只从 `copy.md` 逐字取」的规则见 `../SKILL.md` 第 5 步与 `copy-consistency.md`。

```bash
hamuna browser fill --selector 'input.semi-input' --value "<标题>"
hamuna browser fill --selector '[contenteditable=true].zone-container' --value "<正文>"
```

**`fill` 是追加，不是替换**（实测 134 字 = 旧的 + 新的）。清空必须走 `execCommand('selectAll')`（`selectAllChildren` 无效，实测清完再插入正文从 248 长到 303 字）：

```bash
# 返回原文字数，非 0 才说明真的全选上了
hamuna browser eval --expr "(()=>{const ed=document.querySelector('[contenteditable=true]');ed.focus();document.execCommand('selectAll');return getSelection().toString().length})()"
# 清空 + 重写一步：
hamuna browser eval --expr "(()=>{const ed=document.querySelector('[contenteditable=true]');ed.focus();document.execCommand('selectAll');document.execCommand('insertText',false,'<正文>');return ed.innerText.length})()"
```

先试 `fill`，回读不到再退回 `eval + execCommand`。`browser press --key Backspace` 清不掉（键位不在允许表里，直接报错）。`insertText` 里的 `\n` 是软换行，平台认。填完必须回读，`fill` 失败是静默的；读不回来就换选择器重填，不要接着点发布。

**可见性单选 `click --text` 点不动**（`<label><input type="checkbox">公开</label>`，文字节点是裸 `span`）：

```bash
hamuna browser eval --expr "(()=>{const s=[...document.querySelectorAll('span')].find(x=>(x.innerText||'').trim()==='仅自己可见');s.closest('label').id='sino-vis-private';return 'ok'})()"
hamuna browser scroll --selector "#sino-vis-private"
hamuna browser click --selector "#sino-vis-private"
```

回读：`[...document.querySelectorAll('label')].map(x=>[x.innerText.trim(), x.dataset.checked])`，目标项为 `true`。

### 话题：必须点成蓝底实体，纯文本 `#` 不算

2026-12-04 / 12-10 实测：

- 用 `fill` / `insertText` 打 `#露营` 只是普通文本 span，发出去是带井号的字。
- 真话题是蓝底 span：`<span style="background: rgba(1,118,247,0.12); cursor: pointer;">#露营装备</span>`。两条路径 DOM 不同：
  1. 点推荐话题 `.semi-tag-content` → 外面多一层 `<div data-mention="#">`；
  2. 点工具栏 `#添加话题`（`.toolbar-button-spPS4r`），输入关键词从联想里选 → 只有蓝底 span，没有 `data-mention`。
- 回读不能数 `[data-mention]`，数蓝底 span：

```bash
hamuna browser eval --expr "[...document.querySelectorAll('[contenteditable=true] span')].filter(e=>e.style.cursor==='pointer').map(e=>e.textContent)"
```

先 `fill` 写完正文，再逐个点话题：

```bash
hamuna browser eval --expr "(()=>{const t=[...document.querySelectorAll('.semi-tag-content')].find(e=>e.textContent.trim()==='#露营');t.click();return t.textContent})()"
```

**联想列表带播放量、按相关度排序**（2026-12-10 实测）：容器 `.mention-suggest-F02Ddw`、每项 `.tag-dVUDkJ`、名字 `[class*=view-name]`、热度 `[class*=view-count]`。列表存活很短，要在同一个 `eval` 里读完；先点 `#添加话题` 再 `insertText` 关键词，两步不超过 1 秒：

```bash
hamuna browser eval --expr "[...document.querySelectorAll('.mention-suggest-F02Ddw .tag-dVUDkJ')].map(e=>({t:(e.querySelector('[class*=view-name]')||{}).textContent,c:(e.querySelector('[class*=view-count]')||{}).textContent}))"
```

- 取词按 `../../ops-produce/references/hashtag-strategy.md` 层级，不按纯热度取前三（最热的 `#露营` 746 亿太泛）；用核心词搜，读 10 条降序，跳过与核心词完全相同的、去同义词，取前 3。抖音给的是**播放量**，层级框架说的是参与量，口径别混比。
- 个数 ≤ `limits.topicMaxCount`（抖音 5 个）。别硬蹭、别堆同义词。

### 扩展信息区（图文页固定五项，2026-12-10 实测；图文分支已停用，仅作能力参考）

必填只有音乐：

| 项 | 必填 | 说明 |
|---|---|---|
| 合集 | 否 | 有系列才挂 |
| 自主声明 | 否 | 商业推广等才选 |
| **选择音乐** | **是**（无音轨视频） | 见下；视频有原声 / 口播不加 |
| 添加标签 → 位置 | 否 | 地点，只有明确地理落点才填 |
| 关联热点 | **必搜** | 拿搜索词搜热榜，top3 有就挂、没有就放弃 |

音乐 / 位置 / 热点填什么，`ops-produce` 定稿时写进 `copy.md` 的 `## 发布设置`，发布只照填。

**背景音乐**（视频有原声 / 口播不加，无音轨 AIGC 视频要加；抖音已不做图文，图文平台没有 BGM 字段）：

```
扩展信息 → 选择音乐 → 点击添加合适作品风格音乐 → 选择音乐
```

`browser fields` 看不到这个入口（不是 input/button），用 eval 按可见文字找（类名带哈希，改版会变，2026-12-04 路径）：

```bash
# 1. 点开音乐面板
hamuna browser eval --expr "(()=>{const e=[...document.querySelectorAll('span')].find(x=>x.textContent.trim()==='选择音乐'&&x.closest('.container-JngpiB'));e.click();return 'ok'})()"
# 2. 切分类（semi-tabs-tab：推荐/热门榜/收藏/飙升榜/原创榜/卡点/纯音乐/旅行/DJ/搞笑/流行/伤感）
hamuna browser eval --expr "(()=>{[...document.querySelectorAll('.semi-tabs-tab')].find(x=>x.textContent.trim()==='纯音乐').click();return 'ok'})()"
# 3. 每张卡 .card-container-tmocjc，曲名 .song-name-oRge4d，使用按钮 .apply-btn-LUPP0D
hamuna browser eval --expr "(()=>{const c=[...document.querySelectorAll('.card-container-tmocjc')].find(e=>e.querySelector('.song-name-oRge4d')?.textContent.includes('<曲名片段>'));c.querySelector('.apply-btn-LUPP0D').click();return c.querySelector('.song-name-oRge4d').textContent})()"
# 4. 关面板（右上角 X，.semi-sidesheet-close）
hamuna browser eval --expr "document.querySelector('.semi-sidesheet-close').click()"
```

回读：`document.querySelector('.container-JngpiB')?.textContent.trim()`，应变成「曲名 + 时长 + 修改音乐」；还是「点击添加合适作品风格音乐」= **没确认选上**，点发布就是**静音**发出去，别发布。选曲原则：节奏跟内容匹配，不是挑最火；无音轨视频宜轻快无人声；口播不要人声。**版权红线**：只用**平台自带曲库**里能直接选的曲子，**不要下载外部音乐**再上传（商业音乐版权风险极高，且抖音对非曲库音频单独识别限流）。选不到合适的就**换分类继续找，不许静音发**（纯音乐 → 卡点/推荐/流行 → 热门榜/飙升榜）；仍挑不出按「节奏不打架」最低线选一条并在交接写明。

**位置**：点「添加标签」才出现位置搜索框（`input.semi-input`，2026-12-10）：

```bash
hamuna browser eval --expr "(()=>{const c=[...document.querySelectorAll('.content-obt4oA')].find(e=>(e.innerText||'').includes('输入相关位置'));c.click();return 'ok'})()"
```

只在内容有明确地理落点时填；纯线上不填。**页面没有商品 / 游戏 / 内容分类标签位**，内容分类由描述里的 `#话题` 承担。

**关联热点**（每条必搜一次，搜不到就放弃）：`copy.md` 给的是搜索词不是热词，现场过滤热榜：下拉项 `.semi-select-option`、热点词 `.select-word`、热度 `.hot-count`（形如 `1043.1万在看`）、过滤框是 `.semi-select` 里的 `input.semi-input`：

```bash
# 1. 点开（按「点击输入热点词」定位）
hamuna browser eval --expr "(()=>{const s=[...document.querySelectorAll('.semi-select')].find(e=>(e.innerText||'').includes('热点词'));s.click();return 'ok'})()"
# 2. 输入搜索词过滤
hamuna browser eval --expr "(()=>{const s=[...document.querySelectorAll('.semi-select')].find(e=>(e.innerText||'').includes('热点词'));const i=s.querySelector('input');i.focus();i.select();document.execCommand('insertText',false,'<搜索词>');return 'ok'})()"
# 3. 读结果（默认全榜 50 多条，过滤后可能 0 条）
hamuna browser eval --expr "(()=>{const os=[...document.querySelectorAll('.semi-select-option')];return os.map(o=>o.innerText.replace(/\n/g,' ')).join(' | ')||'NONE'})()"
```

返回 `NONE` → 放弃不挂，交接写一句「今天热榜没有和「<搜索词>」对得上的词」。有结果 → 按 `.hot-count` 降序选第一条。**单选，选了清不掉**：点之前确认选哪条；选错只能再选对的替换；真要清掉只能刷新重填表单。关闭下拉：点标题框派发 mousedown（点 body / Escape 关不掉）：

```bash
hamuna browser eval --expr "(()=>{const t=document.querySelector('input.semi-input');t.focus();t.dispatchEvent(new MouseEvent('mousedown',{bubbles:true}));return 'ok'})()"
```

红线：搜到才挂，搜不到不硬蹭。2026-12-10 实测：搜「露营」→ 0 条；搜「英伟达」→ 4 条。

## 点发布（第 7 步）

```bash
hamuna browser publish --platform douyin --asset-id <assetId> --text "发布"
```

平台域 `creator.douyin.com`，拒绝话术表与 `workListUrl` 在 `hamuna platforms douyin --json` 的 `publishVerdict` / `workListUrl` 里，命令负责比对。按钮灰着等处理素材：30 秒内不可点会报 `The publish control never became clickable after Ns (reason)`（`disabled` / `covered by another element` / `not visible` / `not found`），这种报错什么都没提交，素材留 `ready`。

## 回读（第 8 步）

后台首页 → 作品管理 → `/creator-micro/content/manage`，按标题找到这一条、时间对得上、从列表链接读作品 id 才写 `published --platform-work-id … --published-at …`。

## 自互动（第 9 步）

**入口**：平台首页搜索框搜标题 → 结果里点进去（公开页 `www.douyin.com`）。搜不到新作品（2026-12-10 实测刚过审的新帖有段时间进不了搜索索引）→ 报「搜索暂未收录」，问用户要不要用作品页看完（无人值守轮次照 `../../../rules/05-OPS.md`「没人在看就不做」跳过自互动，把「搜索暂未收录」写进 `--note` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报），**不许改回拼 `/video/<id>` 深链**（进不了登录态详情页，`eval` 拿不到 `video`）。私密帖不进公开搜索、也没有点赞收藏入口 → 跳过。

**播放**（`video` 元素，一次 eval 挂 title，之后 `browser status` 轮询）：

```bash
hamuna browser eval --expr "(()=>{const v=document.querySelector('video');if(!v)return 'no-video';v.muted=true;v.play();const d=Number.isFinite(v.duration)?v.duration:-1;const t=setInterval(()=>{document.title=v.ended?'SINO_WATCHED '+d:'SINO_WATCH '+v.currentTime.toFixed(1)+'/'+d;if(v.ended)clearInterval(t)},1000);return d})()"
```

`no-video` → 按图文流程；`-1` / `Infinity` → 停，报人（无人值守轮次照 `../../../rules/05-OPS.md`「没人在看就不做」跳过自互动，把「视频时长读不出」写进 `--note` 与当天 `memory/YYYY-MM-DD.md` 与轮次汇报）。title 没有 `SINO_` 被页面覆盖 → 重跑 eval；60 秒没动 → `click --selector 'video'` 点一下；超过 `duration + 60` 秒 → 停，报「视频播不完」，不点赞。

**点赞**（开关，先读后写）：

```bash
hamuna browser eval --expr "(()=>{const b=document.querySelector('[data-e2e=\"video-player-digg\"]');if(!b)return null;return {pressed:b.getAttribute('aria-pressed'),active:b.className.includes('active')}})()"
hamuna browser click --selector '[data-e2e="video-player-digg"]'
```

读不到 → 不点，`--note` 写 `self-engage: like-state-unknown`。`data-e2e` 会随改版变，找不到就 `browser fields` 现场找。

**收藏**（在分享面板里，异步渲染，分两步）：

```bash
hamuna browser click --selector '[data-e2e="video-player-share"]'
hamuna browser fields                                               # 确认「收藏」真的出来了再点
hamuna browser click --selector '[data-e2e="video-player-collect"]'
```

同样是开关，已是「已收藏」不再点；点完回读确认再关面板。

**评论钩子**（在自己作品下留一条与内容相关的提问 / 补充，不写空话，只留一条）。2026-12-10 实测窄视口下评论栏 `.ayyuDOMc` 是 `display:none`，评论编辑器宽 0；发送控件是无 role / 无文案 svg，合成点击、`browser click`、回车都不触发提交。先探输入区有没有尺寸：

```bash
hamuna browser eval --expr "(()=>{const i=document.querySelector('.comment-input-inner-container');const r=i&&i.getBoundingClientRect();return r&&[r.width,r.height]})()"
```

读不到 / `[0,0]` → 不做，`--note` 写 `comment: failed (comment pane collapsed at this viewport)` 并把拟好的评论写进 note，交给人或等宽视口。回读判据：`.comment-mainContent` 出现自己那条（「暂无评论」消失）。**只试一次，不连点。**

**强钩子置顶**（仅选题标了「强钩子」）：从作品管理页点「置顶」，不拼深链；刷新作品列表看这条出现在第一位才算成功；只在有人看着时做，无人值守写 `pin: skipped (unattended)`；失败不改发布状态，写 `pin: failed`，不重试。

## 沉淀（实测走通 / 用户纠偏后必须写回）

把下面这些**实测过**的内容补进本文件对应小节，并标日期；没走通的写「待实测」，不要编：

- 入口路径（从 `creatorHomeUrl` 点了哪几步到了哪页）；
- 控件定位（选择器 / 可见文字，优先写不易变的文字定位）；
- 字段名与上限（以页面角标为准，与 `limits` 不一致就记下来）；
- 上传方式、必填项、发布按钮文字、判词；
- 回读路径与作品 id 从哪读；
- 自互动选择器（若与上面不同）。

工作区里的现场入口路径同时记 `memory/topics/douyin.md`。用户纠偏（「不是这么点的」「应该选这个」）后：先按纠偏走通，立刻把正确做法写回本文件，再继续。
