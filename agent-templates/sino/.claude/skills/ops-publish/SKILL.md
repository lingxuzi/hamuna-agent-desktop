---
name: ops-publish
description: >-
  发布。把到点的 ready 素材在浏览器里投出去，再回创作者后台回读核实：
  核实到了置 published，核实不了置 unverified。
  核实之后完整消费一遍成品，再给自己点赞、收藏（只在有人看着时做）。
  用户在 Chat 里说「发出去」「这条到点了」，或者刚点完「开工」、这一轮要一路做到发布时，
  用这个 skill。发布只有一条合法通道：`hamuna browser publish`。
---

# ops-publish — 发布

## 谁在什么时候叫它

**这件事必须有东西真的来叫。** 排期只是台账上的一个时间字段，`scheduledAt` 到点
**不会自己触发任何动作** —— 没有轮询、没有倒计时、没有后台定时器。所以「到点发布」
靠的是有人 / 有 agent 在那个时刻**恰好跑到这一步**，而且那一刻**得有一个人看得见那个页面**。

### 发布要的是「有人看着」，不是「有个面板」

闸门只问一件事：**这个页面现在有没有人看得见**（`hamuna browser status` 里的
`userWatching`）。两种表面都算：

| 你在哪 | 浏览器落在哪 | 有人看得到吗 |
|---|---|---|
| Chat 会话，分屏开着、窗口在前台 | 内置 webview 面板 | 是 |
| 非 Chat 会话（定时任务 / IM / 后台），或 Chat 窗口在后台 | 隐藏采集器 | **只有被接管到采集器板上才算** |

采集器板在一块独立窗口里：托盘 → 采集器，左边选工作区，右边就是那个活的页面（cookie、
滚动位置、填了一半的表单全在）。用户在上面看着、点确认，这时发布是合法的 ——
**板子收起或采集器还藏着，`userWatching` 就是 false，发布会被拒。**

浏览器属于**会话**，`hamuna browser *` 按当前会话的 session id 找已经存在的那个：

- Chat 会话里 `browser open` 会发「请开面板」事件，只有持有同一个 session 的 Chat 标签页会认领。
- 没人认领（定时任务的 session 根本没有 Chat 标签页）→ 15 秒后自动建**隐藏采集器**，不报错。
- 采集器没有 tab 条：`browser open` 在采集器里是「换页」，不是「开新标签」。

所以：

| 场景 | 能不能发 |
|---|---|
| 用户在这个 Chat 里说「发」「这条到点了」，分屏开着 | 能 —— 直接发 |
| 会话没有 Chat 标签页（定时任务 / IM），采集器还藏着 | **不能** —— 先请用户接管到采集器板 |
| 采集器已经被用户接管到板上、板子没收起 | 能 —— 用户就在看着 |
| 板子被收起 / 采集器退回隐藏 | **不能** —— 没人看得见了 |

**「有个浏览器」不等于「有人看得见」。** 心跳 / 定时任务自己跑起来的时候，
没有人坐在屏幕前；在那种时候点了发布，发出去的东西没人核对。要先让用户看见。

**唯一例外：本工作区 `hamuna ops settings` 里的 `autoRun` 为 `true`。** 那是用户在运营面板
事先授权了「无人值守也允许发布」，此时 `userWatching` 不再是硬闸 ——
但**平台域校验、就绪等待、回读核实一条都不少**。删掉的是「必须有人在屏幕前」，
不是「必须确认真的发成了」。

没有可看的表面时的正确行为：**什么都不做，也不要声称发了。** 报「有三条到点，
我需要你在采集器板（或 Chat 分屏）里看着这一条」，把到点的素材 id 列出来，
等用户把页面亮出来再发。**不要在 `browser` 报错后改用 `click` 之类的任何动词去凑**
—— 那些同样过不了闸，而且绕过了发布这条唯一被授权过的路径。

## 开工前先读

```bash
hamuna ops list run --json                                      # 最近这几轮：上一轮停在哪
hamuna ops list asset --json                                    # 哪些到点该发
hamuna platforms douyin --json                                  # 这个平台的规格
```

**先看最近一轮。** 发布本身不建轮次 —— 它是 `asset.status`，出现在轮次视图里靠的是
`run ← topic.runId ← asset.topicId ← asset.status` 这条反指链。所以发之前先顺着链子
走一遍：

1. 从 `ops list asset` 找到这条要发的素材，读它的 `topicId`。
2. 用 `topicId` 在 `ops list topic` 里找选题，读它的 `runId`。
3. `runId` 在 `ops list run` 里找得到，这条发布就会落在那一轮上。

任何一环断掉（素材没有 `topicId`、选题没有 `runId`、`runId` 指向不存在的轮次），
**发布照做**——素材已经在手上、到点了，拦住它只会让内容烂在台账里。但要在交接里说清
断在哪一环，并在发布后补上：`hamuna ops update topic --id <topicId> --run-id <runId>`
把选题挂回去。手动导入的素材本来就没有 `topicId`，那是合法的，不用硬塞。

选素材的条件，三条都要满足：

- `status: ready`
- `scheduledAt` 已到（没排期的不发，先回 `ops-schedule`）
- 不是 `published` / `unverified` —— 提交过的不存在重发（`05-OPS.md`）

平台规格就是 `hamuna platforms <id>` 给的那份。里面没有的字段一律当**没核实**，
去现场找，不要照记忆填一个 URL。

## 1. 先查登录态

**失效就跳过这个平台，不是可以重试的错误。**

`loginProbe` 决定怎么查（规格里给了）：

- `url` —— `hamuna browser state`，比对 `loggedInUrl.includes` / `excludes`
- `text` —— 抖音是这种：扫码前后 URL 一模一样，URL 判不出。用 `hamuna browser read`
  读正文，命中 `loginWallMarkers` 里任意一个就当没登录

没登录 → **跳过这个平台的这次发布**（素材留在 `ready`，下一轮再来），告诉用户「douyin 需要你扫一次码」。别的平台、别的步骤照跑，别因为一个平台把整轮丢掉。
**不要自己登，不要拿密码去试，不要在登录墙上继续点。**

## 2. 打开发布页

```bash
hamuna browser open <规格里的 publishUrl>
```

规格里没有 `publishUrl` → 从 `creatorHomeUrl` 进去，用 `hamuna browser fields` 找发布入口，
找到后把实际路径记进 `memory/topics/<平台>.md`，下一轮就不用再找。

## 3. 摸清这一页

```bash
hamuna browser fields
```

每个可见的输入框 / 按钮都会带一个能用的选择器。**不要猜选择器**，也不要凭上一轮的
记忆直接填 —— 平台改版是常态，`fields` 是唯一能告诉你「现在长什么样」的东西。

## 4. 传图 / 传视频

```bash
# 多图：一次把全部图片交给同一个 file input（抖音图文最多 35 张）
hamuna browser upload --selector "<file input 的选择器>" \
  --file ops/assets/asset-1a2b3c4d/01.png \
  --file ops/assets/asset-1a2b3c4d/02.png \
  --file ops/assets/asset-1a2b3c4d/03.png

# 单文件（视频 / 单张封面）还是同一条命令
hamuna browser upload --selector "<file input 的选择器>" --file <工作区里的绝对路径>
```

- 重复 `--file` = 一次多选。**必须一次传完**：页面在最后一次 `change` 时读整个
  `FileList` 才开始上传，分几次传会让它反复重扫、可能把前面的图重复上传。
- 抖音图文是**「发布图文」标签页**，不是默认的视频上传页。`browser click --text "发布图文"`
  **点不动**（它匹配的是可见文本节点，但那个 tab 被判定成不可见），要用选择器：
  `hamuna browser click --selector ".tab-item-BcCLTS:nth-of-type(2)"`。切成功后页面文案会从
  「点击上传 或直接将视频文件拖入此区域」变成「…将图片文件拖入此区域」。
  再往它的 file input 里传图。传完回读「已添加 N 张图片」确认张数，别假设「传了就对」。
- 12 MiB 以内的文件直接内联进页面；更大的走**分片**（每片 8 MiB，页面自己拼成
  一个文件），硬上限 **256 MiB**。多图只走内联这条路，**单张都不得超过 12 MiB**。
  视频一次只有一个 —— 别把视频混进多图那批。
- 图片格式按规格里的 `imageFormats`，视频按 `videoFormats`。
- **能不能投视频看规格的 `mediaKinds`**：里面有 `video` 才能传（抖音现在可以）。
  没有就是这一条通道还没打通 —— 别试，报给用户。

## 5. 写文案

### 上传的文字只能取自文案基稿，不在这里再写一遍

`ops/assets/<assetId>.copy.md`（`ops-produce` 过完 `shuorenhua` 写下的那份）是唯一来源：
**作品标题、描述里的正文、要放进描述的话题，逐字从这里取**。这里有三个框，各自过闸：

| 框 | 送 `shuorenhua` 的轮次 | 保留原文的片段 |
|---|---|---|
| 作品标题（20 字） | 每一次都送。标题短，AI 腔在这里最显眼（「揭秘 / 必看 / 干货满满」） | 数字、价格、产品名 |
| 描述正文 | 每次上传前送一次；成品若在 `copy.md` 之后改过（合规改字、平台截断补句），**只送改过的那几段** | 引用原话、价格数字 |
| 话题标签 | **不送**。标签是平台词表里的名词，不是句子 | 全部 |

- **稿进了框就不再改**。标题框 20 字 / 描述 1000 字都按**字节**算，`copy.md` 里量过的长度
  和中文字符实际占位不是一回事 —— 到了框里被截断，`copy.md` 就和平台上的字对不上。
  发布这一步只做「取出来填」；要改就退回 `ops-produce` 改 `copy.md` 重新取。
- 送 `shuorenhua` 的指令写明目标框：「这是抖音作品标题，角标 0/20 按字节计，保留数字和
  产品名」。它不负责截断 —— **标题在 `copy.md` 里就压到安全长度**，填框时读角标复核，
  口径见 `references/copy-consistency.md`。
- 跑完把最终写进框的文字**追加到 `copy.md` 末尾的「最终发布稿」节**，附时间与平台。
  下一轮复盘读的是平台上的数，读不到当时框里的字；`copy.md` 是唯一的本地记录。

抖音图文页有两个框，**不是**一个：

| 框 | 选择器 | 上限 | 放什么 |
|---|---|---|---|
| 作品标题 | `input[placeholder="添加作品标题"]` | **20 字**（角标 `0/20`） | 一句话标题 |
| 作品描述 | `[contenteditable]`（`.editor-comp-publish`） | 1000 字（角标 `0 / 1000`） | 正文 + 话题 |

**`limits.maxTitleLength` 现在指的是标题框那 20 字**，不是描述框。描述框的 1000 字对应
`maxBodyLength`。

描述框是富文本 `contenteditable`，不是 input —— `browser fill` 对它无效，要用 `eval`：

```bash
hamuna browser eval --expr "(()=>{const ed=document.querySelector('[contenteditable]');ed.focus();const s=getSelection();s.selectAllChildren(ed);s.deleteFromDocument();document.execCommand('insertText',false,'<正文>');return ed.textContent})()"
```

标题框是普通 input，可以 `browser fill`：

```bash
hamuna browser fill --selector 'input[placeholder=\"添加作品标题\"]' --value "<标题>"
```

**换行**在 `insertText` 里用 `\n` 会变成软换行，平台照样认；要多段就用多个 `ace-line`
—— 实测不必要，正文一段到底也能发。

填完必须回读（`browser eval` 读 `textContent`），`fill` / `execCommand` 失败都是静默的。
读不回来 → 换选择器重填，不要接着点发布。

### 话题：写进简介，但纯文本 `#` 不算话题

抖音的话题挂在简介正文里，**但不是把 `#xxx` 当普通文字打进去就行**。实测（2026-12-04）：

- 用 `fill` / `execCommand('insertText')` 打进 `#露营` 之后，编辑器里是**普通文本 span**，
  不是话题实体 —— 平台不认，发出去就是一个带井号的字。
- 真正的话题实体在 DOM 里是 `<div data-mention="#">…</div>`。只有两种办法能产生它：
  1. 点推荐话题标签（`.semi-tag-content`，编辑器下方「推荐」那一排）；
  2. 点工具栏的 `#添加话题` 按钮（`.toolbar-button-spPS4r`），再输入关键词从联想里选。

所以流程是：**先用 `fill` 把正文写完，再逐个点话题**。

```bash
# 推荐话题直接点
hamuna browser eval --expr "(()=>{const t=[...document.querySelectorAll('.semi-tag-content')].find(e=>e.textContent.trim()==='#露营');t.click();return t.textContent})()"

# 回读：数 data-mention 个数，这才是「真话题」
hamuna browser eval --expr "document.querySelector('[contenteditable]').querySelectorAll('[data-mention]').length"
```

- 个数按 `limits.topicMaxCount`（抖音 5 个）。超了平台会截断，被截掉的那个等于白写。
- 选词跟内容对得上，**不要拿热门标签硬蹭** —— 话题和内容不匹配的推送，完播率会把它按下去。
- 别在话题里堆同义词（`#露营 #露营装备 #露营好物` 里前两个基本同义）。

### 背景音乐：图文也能加，必须先选再发

**抖音的「发布图文」页有音乐入口**，不加就是静音图文，完播和停留都吃亏。这是**发布这一步
必须做的动作**，不是可选项。

真机走通过（2026-12-04，抖音创作者中心），下面是当时的路径。**类名带哈希后缀，会随平台
发版变** —— 用 `browser eval` 按可见文字定位，不要照抄下面这些 class：

```
扩展信息 → 选择音乐 → 点击添加合适作品风格音乐 → 选择音乐
```

`browser fields` **看不到这个入口**（它不是 input / button），所以要用 eval 找：

```bash
# 1. 点开音乐面板
hamuna browser eval --expr "(()=>{const e=[...document.querySelectorAll('span')].find(x=>x.textContent.trim()==='选择音乐'&&x.closest('.container-JngpiB'));e.click();return 'ok'})()"

# 2. 切分类（semi-tabs-tab，分类有：推荐/热门榜/收藏/飙升榜/原创榜/卡点/纯音乐/旅行/DJ/搞笑/流行/伤感）
hamuna browser eval --expr "(()=>{[...document.querySelectorAll('.semi-tabs-tab')].find(x=>x.textContent.trim()==='纯音乐').click();return 'ok'})()"

# 3. 每首曲子是一张 .card-container-tmocjc，曲名在 .song-name-oRge4d，
#    右边那个「使用」按钮是 .apply-btn-LUPP0D
hamuna browser eval --expr "(()=>{const c=[...document.querySelectorAll('.card-container-tmocjc')].find(e=>e.querySelector('.song-name-oRge4d')?.textContent.includes('<曲名片段>'));c.querySelector('.apply-btn-LUPP0D').click();return c.querySelector('.song-name-oRge4d').textContent})()"

# 4. 关面板（右上角 X，是 .semi-sidesheet-close）
hamuna browser eval --expr "document.querySelector('.semi-sidesheet-close').click()"
```

**回读确认**：入口卡片会变成「曲名 + 时长 + 修改音乐」。

```bash
hamuna browser eval --expr "document.querySelector('.container-JngpiB')?.textContent.trim()"
# → "POLSKA JUMP（Slap House）（剪辑版）00:16修改音乐"
```

回读到的还是「点击添加合适作品风格音乐」= **没确认选上**，点发布就是静音发出去。
发出去再补音乐的成本是删稿重发。

挑曲子的原则：**节奏跟内容匹配，不是挑最火的**。图文类适合轻快、无人声、循环不刺耳的；
口播/讲解类不要选有人声的，会跟正文打架。

**版权红线**：只用**平台自带曲库**里能直接选的曲子。**不要下载外部音乐再上传** ——
商业音乐版权风险极高（见 `../ops-produce/references/compliance-gate.md` 的「版权音乐」节），
而且抖音对非曲库音频有单独的识别和限流。

**选不到合适的曲子怎么办**：宁可不加，也不拿一条明显不搭的凑。在交接里说一句
「这条没找到合适的 BGM，先静音发了」，让用户知道这一条少了什么。

## 6. 发布前三关

发布之前必须过三关。**任何一关不过就不发** —— 发出去再改的成本是删稿，不是改稿。
细则在 `references/publish-gates.md`。

| 关 | 查什么 | 不过怎么办 |
|---|---|---|
| 一、完整性 | 该有的都有：正文、封面 / 配图（张数按 `limits.maxImages`）、话题（`#` 写进简介）、**背景音乐**（图文也要选，见第 5 步）、格式硬要求 | 补齐再发 |
| 二、合规 | 规则在 `../ops-produce/references/compliance-gate.md`。文案在 plan 阶段已经过了一遍，这里补**画面本身**：首帧、封面实际渲染出来的字、字幕、素材实际用了哪一批。再跑一遍 `../ops-produce/references/content-guard.mjs` 扫内部设置泄露：`node …/content-guard.mjs --file ops/assets/<id>.plan.json`，同时把最终文案拼进去 | 改掉再发；改不动就停。脚本退出码 7 = BLOCK 命中，**不发** |
| 三、原创度与版权 | 洗稿特征、引用出处、素材授权、品牌商标 | 补引用 / 换素材 / 重写 |

**平台硬指标以 `hamuna platforms <id> --json` 为准**（`limits.maxTitleLength` / `maxBodyLength` /
`maxImages`）。命令里没有的字段就是「还没核实」，去发布页现场看，别拿记忆里的数字发。

三关都给「通过 / 不通过 + 要改什么」，**不给分数百分比**。编一个「相似度 87%」出来比不给更坏 ——
它让人以为查过了。

## 7. 发布

### 先领发布租约

同一条素材同时只能有一次发布在跑。台账的写入锁拦不住这件事 —— 它只在写盘那一瞬间持有，
跨不过「打开浏览器 → 上传 → 点发布 → 回读」这十几分钟。两个会话同时发同一条，两次都过得了
写入锁，然后在平台上真发出两条。

```bash
node .claude/skills/ops-publish/references/publish-lock.mjs acquire --asset-id asset-1a2b3c4d
```

输出里有一个 `owner`。**从这一刻起它就是这条素材的发布凭据**，后面每一次 `renew` / `release`
都要原样带回来 —— 每次调用都是新进程，它只能靠你带着走。

| 输出 | 怎么办 |
|---|---|
| `ok: true` | 继续 |
| 退出码 6，`reason: locked` | 别人正持着（`holder` / `until`）。**停手，不要抢** —— 抢的代价是平台上两条一样的作品。`until` 快到了就等它过期，否则报给用户 |
| `reclaimedFrom` 非空 | 接过了一个过期租约。上一次发布多半中途断了 —— 动手前先去作品列表看它到底发出去没有（见下一节）。已经发了就别再发 |

租约 3 分钟有效，指的是「持有者失联多久算放弃」，不是总时长上限。所以按阶段续：

| 时刻 | 命令 |
|---|---|
| 点击发布按钮之前 | `renew` |
| 点击之后、等页面结算时 | `renew` |
| 回读作品列表之前 | `renew` |

```bash
node .claude/skills/ops-publish/references/publish-lock.mjs renew --asset-id asset-1a2b3c4d --owner <owner>
```

`renew` 退出码 6（`reason: expired` / `reclaimed`）表示**你已经不是这条素材的发布者了**。
先回读后台确认这次发布到底发生了没有，别当成还持着锁继续往下走 —— 那边可能已经在发了。

### 平台侧查重

领到租约只说明没有别的会话正在发，不代表平台上没有这一条。上一次发布可能发成功了但台账没写上
（会话崩了、回读超时），这时再发就是重复。

在创作者后台的作品列表里按**标题前 12 字**找一遍（`hamuna browser open <规格里的 workListUrl>`
再 `hamuna browser read`，或 `browser net` 读列表接口）：

| 读到什么 | 怎么办 |
|---|---|
| 找到了，时间也对得上 | **不再发**。直接走第 8 步读它的作品 id，置 `published` |
| 找到了，但明显是更早的那条 | 记下 id，正常发新的 |
| **列表读不到**（登录墙 / 没加载出来 / `workListUrl` 缺失） | **停住，保持 `ready`**，原因写进 `--note`，报给用户 |

**读不到不等于没有。** 把「查重失败」当成「没重复」继续发，正是这一节要防的事 ——
它和「回读不到就写 `unverified`」是同一条纪律：没有证据时，只有保守的那个方向是安全的。

### 点发布

```bash
hamuna browser publish --platform douyin --text "发布"
```

这是**唯一**允许的发布方式。它有三道自己的闸：

1. 审批 —— 用户在设置里给这个平台开了「允许自动发布」才不弹；没开就会弹给用户点
2. 范围 —— 当前页面必须在 `creator.douyin.com` 域内，否则直接拒
3. 平台 id —— 拼错的 id 当场报错

**不要用 `browser click --text "发布"` 代替。** `click` 走的是自动放行名单，不弹审批、
不留审批记录，等于绕过上面三道闸。这条路是被明确封掉的，不是还没做。

**命令会先等按钮真的能点再点。** 上传期间发布按钮一直可见、只是灰着，素材处理完才解除。
等不到（30 秒）就**不点**，报 `The publish control never became clickable after Ns (reason)`：

| reason | 意思 | 怎么办 |
|---|---|---|
| `disabled` / `aria-disabled` | 还在处理素材 | 等一会儿再来，别改页面 |
| `covered by another element` | 被弹层 / 遮罩挡住 | `browser read` 看是什么在挡，先关掉 |
| `not visible` | 元素在 DOM 里但看不见（只有 `--selector` 才报得出） | 可能在折叠区里，先展开 |
| `not found` | 页面上找不到发布按钮（文字匹配只认可见控件） | 先确认在发布页、不是草稿箱，再 `browser read` |

这种报错是**什么都没提交**，素材留在 `ready`，不是 `unverified`。

**点完之后命令会读平台的判词，所以结果有四档：**

| 输出 | 意思 | 台账怎么写 |
|---|---|---|
| `✓ publish accepted` | 平台说成功，或已经跳去作品列表 | 仍然**不算发出去**，去第 8 步回读 |
| `✗ … refused the publish — <toast 原文>` | 平台明确拒绝（「请上传图片」「不支持该格式」） | 什么都没提交。按它说的改页面，**别原样再点一次** |
| `✗ the click … did not change the page` | 点到了，页面毫无反应 | 什么都没提交。先 `browser read` 看还缺什么，别原地再点 |
| `? publish clicked …, but nothing confirmed it` | 页面变了，但没给判词 | 可能还没刷新，去回读一次；仍然看不到就写 `unverified` |
| `? clicked …, but the page state could not be read` | 点击发出去了，但前后快照读不回来 | 先 `browser status` 确认浏览器还活着，再回读 |

拒绝和成功在页面上长得一样（都是一条 toast、页面都有变化），所以**不能靠「点完页面变了」
判断成功**。抖音的拒绝话术表和作品列表 URL 在平台规格里，命令负责比对。

## 8. 回读核实（这一步才算数）

点了按钮不等于发出去了。回作品列表页看：

```bash
hamuna browser open <规格里的 workListUrl>
hamuna browser read
```

在列表里按标题找到这一条，且时间对得上（发布后 10 分钟内出现在列表里），
并且从列表链接里读出它的作品 id —— **两样都对上才写 `published`**：

```bash
hamuna ops update asset --id asset-1a2b3c4d \
  --status published \
  --published-at 2026-11-16T20:03:00+08:00 \
  --platform-work-id 7462xxxxxxxx
```

**`--published-at` 写这一条真实的发布时间，不是点击的那一刻。** 复盘时间是按它推的
（`publishedAt` + 24h / 72h / 7d，见 `ops-review`），写错就会在错误的时间点被叫去复盘。
`published` 之后立刻按下面的「复盘时间」核对一遍，别等到下一次会话才想起来。

**`published` 不带 `--platform-work-id` 会被 store 拒**——作品 id 就是「我核实过」
的凭证。读不到 id 就不要编，走下面的 `unverified`。

找不到 / 列表还没刷新 / `workListUrl` 缺失：

```bash
hamuna ops update asset --id asset-1a2b3c4d --status unverified --published-at 2026-11-16T20:03:00+08:00
```

`unverified` = 提交过、没证据。它在面板上和「已发布」视觉可分，用户知道还要跟进。
**不要为了好看写 `published`。** `unverified` 也不许退回 `ready` —— 那可能就是双发。

拿不准是"还没刷新"还是"压根没发上"→ 写 `unverified`，下一轮再回读一次。

### 发布证据写进 note

`browser publish` 的输出里已经有 `url` / `toasts` / `verdict`，回读拿到的是作品 id。把这三样
连同偏差一起写进 `--note` —— 半年后有人问「这条到底怎么发出去的」，答案在这里，不在会话记录里：

```bash
hamuna ops update asset --id asset-1a2b3c4d \
  --status published --platform-work-id 7462xxxxxxxx \
  --note "verdict: accepted · url: <发布后落地页> · toasts: <平台原文>"
```

**定时偏差超过 1 分钟要告警。** 发布页读回的定时（如果这条是定时投放）和 `scheduledAt` 差出
一分钟以上，说明平台按它的时钟排了另一个时间 —— 写进 `--note` 并报给用户，别默认它会在
台账记的那一刻发。

### 交还租约

**回读完成（或确认失败）之后，不管结果如何都要 `release`。** 只等租约自己过期的话，
下一次发布要白等最多 3 分钟，而那时多半正好是「热点要赶紧发」的时候。

```bash
node .claude/skills/ops-publish/references/publish-lock.mjs release --asset-id asset-1a2b3c4d --owner <owner>
```

这是 **finally 语义**：第 7 步失败退出来（按钮点不动、平台拒绝、页面没变）、第 8 步中途
出任何问题，都要先 `release` 再报错。释放是幂等的，没有锁时调用也返回成功，所以失败路径上
直接调，不用先判断。

`release` 返回 `ok: false, reason: notOwner` 说明租约已经过期并被别人接管了 —— 别人的锁不删
是正确行为。这时先去看那条素材现在被别人发到哪一步了，别再动手。

## 9. 完整消费 + 自互动

**只在第 8 步置成 `published` 之后做。** `unverified` 时手上没有确切的作品页，做不了也不该做。
这一步的产物只有两样：互动记录写进 `--note`，以及一个判断 —— 这条成品到底能不能正常消费。

### 先判该不该做

| 条件 | 做不做 |
|---|---|
| `surface:` 是 `user can see it` | 做 —— 第一步的 `browser eval` 会弹审批，有人才点得到 |
| 无人值守（定时任务 / IM / `autoRun`） | **跳过**，`--note` 写 `self-engage: skipped (unattended)` |
| 已经是 `published` 的历史作品 | **不补** —— 例外只覆盖发布那一轮的那一条 |

### 拿到作品页

点赞和收藏按钮只在公开作品页上，创作者后台的作品管理页没有。抖音用第 8 步回读到的
作品 id 拼：

- 视频：`https://www.douyin.com/video/<platform-work-id>`
- 图文：`https://www.douyin.com/note/<platform-work-id>`

`browser publish` 输出的 `url` 多半是后台落地页，先用 `browser status` 看域名，落在
`creator.douyin.com` 就按上面的规则自己拼作品页。别的平台从后台作品列表点进公开页，
把真实 URL 记进 `memory/topics/<平台>.md`。**不要猜 URL。**

```bash
hamuna browser open "<作品页>"
hamuna browser status    # 确认落在公开页，不是后台
```

### 视频：播到自然结束

一次 `eval` 把播放和进度挂到页面标题上。之后用 `browser status`（不弹审批）轮询，
不再反复 `eval`：

```bash
hamuna browser eval --expr "(()=>{const v=document.querySelector('video');if(!v)return 'no-video';v.muted=true;v.play();const d=Number.isFinite(v.duration)?v.duration:-1;const t=setInterval(()=>{document.title=v.ended?'SINO_WATCHED '+d:'SINO_WATCH '+v.currentTime.toFixed(1)+'/'+d;if(v.ended)clearInterval(t)},1000);return d})()"
```

- 返回 `no-video` → 这不是视频作品，按图文流程走。
- 返回 `-1` / `Infinity` → 直播或异常页，**停**，报人。
- 返回正常时长 → 每 10–15 秒跑一次 `hamuna browser status`，读 `title`：

| title | 意思 |
|---|---|
| `SINO_WATCH <k>/<d>` | 播到第 k 秒，继续等 |
| `SINO_WATCHED <d>` | 播完了，做完了 |
| 标题里没有 `SINO_` | 被页面自己的脚本覆盖了。重新跑一次上面那条 `eval`，别当成播完 |
| 60 秒后 `currentTime` 还没动 | 自动播放被拒。`hamuna browser click --selector 'video'` 点一下播放器再等 |
| 超过 `duration + 60` 秒还没结束 | **停**，报「视频播不完」，不点赞 |

`play()` 被拒时 muted 已经设好，通常点一次播放器就能起来。点了还不动就是真播不了。

### 图文：正文读完、所有图看完

```bash
hamuna browser read                    # 正文全文
hamuna browser scroll --to bottom      # 把图都滚出来
hamuna browser eval --expr "(()=>{const imgs=[...document.querySelectorAll('img')].filter(x=>x.naturalWidth>=300);return {count:imgs.length,alts:imgs.map(x=>x.alt)}})()"
```

对照 `ops/assets/<assetId>/` 里的成品：

- 正文与导出的文案一致（平台自动补的话题、换行差异不算）。缺段、截断 → 成品坏了。
- 图片张数 = 素材里的图片数，且没有加载失败的破图。少了 → 成品坏了。

**成品坏了就不互动。** 把「播放失败 / 缺图 / 正文截断」写进 `--note` 报给人，点赞收藏都不做 ——
给一条坏内容点赞，等于替它背书。

### 点赞：先读后写

点赞是开关。已经点过还再点一次，会把赞取消。

```bash
# 1. 读当前状态
hamuna browser eval --expr "(()=>{const b=document.querySelector('[data-e2e=\"video-player-digg\"]');if(!b)return null;return {pressed:b.getAttribute('aria-pressed'),active:b.className.includes('active')}})()"

# 2. 只有明确「没点过」才点
hamuna browser click --selector '[data-e2e="video-player-digg"]'

# 3. 回读确认
hamuna browser eval --expr "(()=>{const b=document.querySelector('[data-e2e=\"video-player-digg\"]');return b?b.getAttribute('aria-pressed'):null})()"
```

- 返回 `null`（找不到按钮）或读不到状态 → **不点**，`--note` 写 `self-engage: like-state-unknown`。
- `data-e2e` 比哈希 class 稳，但仍然会随改版变。找不到就 `hamuna browser fields` 现场找，
  别照抄旧选择器硬点。

### 收藏：开分享面板再点

收藏在分享面板里，面板是异步渲染的，分两步：

```bash
hamuna browser click --selector '[data-e2e="video-player-share"]'   # 打开分享面板
hamuna browser fields                                               # 确认「收藏」真的出来了
hamuna browser click --selector '[data-e2e="video-player-collect"]' # 点收藏
```

- 点开面板后先 `fields` 看一遍，**面板没渲染出来就点，等于点在空气上**。
- 收藏同样是开关。先看按钮文案 / 选中态，已经是「已收藏」就不再点。
- 点完回读一次，确认变成「已收藏」/ 选中态，再关面板。

### 把证据写进 note

互动结果要能被复盘看见。先读当前 `note`，拼上这一次再写回（`--note` 是整字段覆盖）：

```bash
hamuna ops list asset --json    # 找到这条，读出当前 note
hamuna ops update asset --id asset-1a2b3c4d \
  --note "<原 note> · self-engage: watched 62/62s · liked · saved"
```

写什么：视频 `watched <实际秒数>/<总时长>s`，图文 `read <图数> images`，互动结果
`liked` / `saved` / `like-state-unknown` / `skipped (unattended)` / `skipped (broken)`。

**互动失败不改发布状态。** 第 8 步已经核实过 `published` 的，不会因为点赞没点成退回
`unverified` —— 发布和自互动是两件事。失败就写进 note，下一轮也不用补。

### 风控边界

- 只做一次。不要重试到「点上为止」—— 重试最容易把已经点上的赞又取消掉。
- 不补赞历史作品，不拿别的账号点，不在别人的内容上试手。
- 发布后立刻自赞自藏本来就是平台最容易识别的模式；同一账号连续多条都这样，权重会掉。
  这条是用户明确要的初始互动，照做，但不要扩大范围。

## 10. 定复盘时间

**发布不是终点，复盘才是。** 没有 `publishedAt` 的素材不会进复盘队列 —— 复盘时间是从
它推出来的，不是另存一个字段：

| 节点 | 时间 | 干什么 |
|---|---|---|
| 首复 | `publishedAt` + 24h | 拿第一天的数，看有没有起来 |
| 补数 | `publishedAt` + 72h | 数据基本定型，补一次 |
| 定论 | `publishedAt` + 7d | 写结论、提炼规则 |

所以这一步只有一件事：**确认 `--published-at` 写对了**（真实的发布时间，不是点击时刻）。
写对了，每日复盘任务自己会按这个时间点把这条捞出来；写错了或漏了，这条永远不会被复盘，
面板上它就停在「已发布」不动。

`unverified` 同样要带 `--published-at` —— 提交过就是投出去了，数据照样在跑。

这条不需要额外建任何东西。汇报里说一句「这条 12-05 20:03 发，12-06 复盘」，
用户就知道什么时候会被叫。

## 交接

说了什么就报什么：哪条、发到哪、核到什么程度。三行以内。

## 不要做

- **不要用 `click` / `submit` 点发布按钮**，只有 `browser publish` 是发布。
- **没有回读证据不写 `published`。**
- **不给别人的内容点赞、收藏**，也不补赞自己更早的作品。自互动只覆盖刚发布的那一条。
- 不在登录失效时重试、不自己登录、不碰账号设置。
- 不改 `ops/state.json`（`05-OPS.md`）。
- 不在同一轮里发第二条：平台限流和重复内容判定都在你这边。
- 规格里没核实的 URL 不去猜；从 `creatorHomeUrl` 出发现场找，找到记进记忆。
