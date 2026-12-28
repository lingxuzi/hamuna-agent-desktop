---
name: ops-publish
description: >-
  发布。把到点的 ready 素材在浏览器里投出去，再回创作者后台回读核实：
  核实到了置 published，核实不了置 unverified。
  核实之后从首页搜索进作品页，完整消费一遍成品，再给自己点赞、收藏、留一条评论钩子
  （只在有人看着时做；仅自己可见的作品做不了这一步）。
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
| 会话没有 Chat 标签页（定时任务 / IM），采集器还藏着 | **不能**（除非本工作区 `autoRun` 已开 —— 见下「唯一例外」）—— 先请用户接管到采集器板 |
| 采集器已经被用户接管到板上、板子没收起 | 能 —— 用户就在看着 |
| 板子被收起 / 采集器退回隐藏 | **不能** —— 没人看得见了 |

**「有个浏览器」不等于「有人看得见」。** 心跳 / 定时任务自己跑起来的时候，
没有人坐在屏幕前；在那种时候点了发布，发出去的东西没人核对。要先让用户看见。

**唯一例外：本工作区 `hamuna ops settings` 里的 `autoRun` 为 `true`。** 那是用户在运营面板
事先授权了「无人值守也允许发布」，此时 `userWatching` 不再是硬闸 ——
但**平台域校验、就绪等待、回读核实一条都不少**。删掉的是「必须有人在屏幕前」，
不是「必须确认真的发成了」。**平台审批闸也不归它管**：设置页该平台还要开「允许自动发布」
才不弹确认（我读不到那个开关，CLI 没有入口），没开时无人值守会卡在审批 —— 撞上就停下，
把「请到设置页给 <平台> 打开『允许自动发布』」写进当天 memory 与轮次汇报，不重试、不用 `click` 绕过。

> **无人值守总则**：本文所有「报给用户 / 问人 / 等确认」在无人值守轮次（`autoRun` 开着）都照 `ops-produce` 的「无人值守」通则处理 —— 停在 `ready`，不改状态、不重试、不抢锁，把卡点写进 `--note`、当天 `memory/YYYY-MM-DD.md` 与轮次汇报，继续本轮其它活。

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

选素材的条件，四条都要满足：

- `status: ready`
- `scheduledAt` 已到（没排期的不发，先回 `ops-schedule`）
- 不是 `published` / `unverified` —— 提交过的不存在重发（`05-OPS.md`）
- `prediction` 已写（老台账里 ready 但没押注的，发布前补一句；发布后再也不许改）

**发布前先确认押注在。** 新素材置 `ready` 时 store 已强制写过 `prediction`；旧素材若为空，
在第一次提交之前补上：

```bash
hamuna ops update asset --id asset-1a2b3c4d \
  --prediction "说中折叠桌痛点，播放能过同题材中位（约 2 万）"
```

一句话，写「会怎样 + 凭什么」。发出去之后别再动它 —— 进入 `published` / `unverified` /
`in_draft_box` 后 store 直接拒改，这是防马后炮的闸。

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

## 2. 打开发布页 + 读该平台的发布规范

**每个平台一份独立发布规范**，放在 `references/publish-<平台 id>.md`。主流程（本文）只管
跨平台通用的步骤，入口、选择器、字段上限、按钮文字这些因平台而异的东西都在各自规范里：

| 平台 id | 发布规范 | 形态 |
|---|---|---|
| `douyin` | `references/publish-douyin.md` | 只做视频（`video_aigc` / `video_clip` / `video_oral`） |
| `xiaohongshu` | `references/publish-xiaohongshu.md` | 只做 `image_text` |
| `kuaishou` | `references/publish-kuaishou.md` | 只做视频 |
| `weixin-channels` | `references/publish-weixin-channels.md` | 只做视频 |
| `bilibili` | `references/publish-bilibili.md` | 只做视频 |
| `zhihu` | `references/publish-zhihu.md` | `text_only` 或 `image_text` |
| `wechat-mp` | `references/wechat-mp-publish.md` | 只做 `image_text`；存草稿 → 本人群发 → 回读 |

**动手前先读这一条素材所属平台的那份规范**（`hamuna platforms <id> --json` 看规格，规范看
入口与字段）。然后：

```bash
hamuna browser open <creatorHomeUrl>          # 后台首页，不是拼出来的 publishUrl
hamuna browser fields                         # 找发布入口，菜单名以它列出来的为准
hamuna browser click --text "<发布入口>"
```

`publishUrl` 只有在平台规格里标了「实测 <日期>」时才能直接 `open`；标「未实测」的按没核实
处理，照样点进去。

**规范里写的选择器 / 路径也要现场核对**（平台改版是常态）。现场跟规范对不上、或者规范里
还是「待实测」：

1. 用 `browser fields` / `browser read` 现场找，按通用规则先走通；
2. 走通之后**把实测结果沉淀回该平台的发布规范文件**（入口路径、选择器或可见文字、字段上限、
   上传方式、必填项、发布按钮文字、回读路径、自互动入口，都要标实测日期），同时记
   `memory/topics/<平台>.md`；
3. 现场走不通、或拿不准该点哪个 → **停下来报给用户**，等用户纠偏。用户纠偏之后按他说的
   走通，立刻把正确做法写回该平台规范，再继续。**不要猜、不要编造没测过的选择器，也不要把
   别平台的选择器套过来。** **无人值守轮次（`autoRun` 开着）没有人可纠偏**：照 `ops-produce`
   的「无人值守」通则处理 —— 停下，把卡点写进当天 memory 与轮次汇报，不改状态、不重试、不绕路
   （不用 `click` 硬点、不拼 URL）。

**平台是 `wechat-mp` 时，整个流程改走它的规范**（`references/wechat-mp-publish.md`，
也在后面「公众号（wechat-mp）分支」有摘要）—— 不传图文、不点群发，只把草稿箱填好。

## 3. 摸清这一页

```bash
hamuna browser fields
```

每个可见的输入框 / 按钮都会带一个能用的选择器。**不要猜选择器**，也不要凭上一轮的
记忆直接填 —— 平台改版是常态，`fields` 是唯一能告诉你「现在长什么样」的东西。

## 4. 传图 / 传视频

```bash
# 多图：一次把全部图片交给同一个 file input（张数上限以平台规格为准）
hamuna browser upload --selector "<file input 的选择器>" \
  --file ops/assets/asset-1a2b3c4d/01.png \
  --file ops/assets/asset-1a2b3c4d/02.png \
  --file ops/assets/asset-1a2b3c4d/03.png

# 单文件（视频 / 单张封面）还是同一条命令
hamuna browser upload --selector "<file input 的选择器>" --file <工作区里的绝对路径>
```

- 重复 `--file` = 一次多选。**必须一次传完**：页面在最后一次 `change` 时读整个
  `FileList` 才开始上传，分几次传会让它反复重扫、可能把前面的图重复上传。
- **平台专属的上传入口 / 封面流程 / 限制以该平台发布规范为准**（抖音只做视频，见
  `references/publish-douyin.md`；其它平台未实测前按规范里的「现场发现」步骤走，
  走通后写回规范）。封面原则不变：用哪张、字写什么由 `ops-produce` 定，发布只核对第一张是不是
  要当封面的那张。
- 12 MiB 以内的文件直接内联进页面；更大的走**分片**（每片 8 MiB，页面自己拼成
  一个文件），硬上限 **256 MiB**。多图只走内联这条路，**单张都不得超过 12 MiB**。
  视频一次只有一个 —— 别把视频混进多图那批。
- 图片格式按规格里的 `imageFormats`，视频按 `videoFormats`。
- **能不能投视频看规格的 `mediaKinds`**：里面有 `video` 才能传。
  没有就是这一条通道还没打通 —— 别试，报给用户。

## 5. 写文案

### 上传的文字只能取自文案基稿，不在这里再改

`ops/assets/<assetId>.copy.md`（标题逐字取 `ops-topic` 已过活人感规则定稿的 `topic.title`；具体文案由 `ops-produce` 出内容前按 `liveness.md` 写好并过五维自评）是唯一来源：**作品标题、描述里的正文、要放进描述的话题，逐字从这里取**。
**发布这一步不润色、不改写，也不允许现场改字** —— 发布只做「取出来填」。

- **稿进了框就不再改**。标题框 20 字节 / 描述 1000 字节，`copy.md` 里量过的长度
  和中文字符实际占位不是一回事 —— 到了框里被截断，`copy.md` 就和平台上的字对不上。
  填框时读角标复核；超长、被截断、合规要改字 → 正文 / 话题**退回 `ops-produce` 改 `copy.md` 并按 `liveness.md` 重过活人感与去 AI 味自评**；标题**退回 `ops-topic` 改 `topic.title`（重过活人感规则）并同步 `copy.md`**，再回来发布，不在页面上现改。口径见 `references/copy-consistency.md`。
- 跑完把最终写进框的文字**按 `copy-consistency.md` 的时机追加到 `copy.md` 末尾的「最终发布稿」节**：
  **回读核实之后才追加**（附时间与平台）；填框后、发布按钮没点动、发布失败都不追加 ——
  「没写=没发过」。下一轮复盘读的是平台上的数，读不到当时框里的字；`copy.md` 是唯一的本地记录。

### 平台专属的框 / 话题 / 设置项

标题框、描述框、话题输入方式、话题热度排序、扩展信息（音乐 / 位置 / 热点）、可见性等
**因平台而异**，全部看该平台的发布规范（`references/publish-<平台 id>.md`）。这里只留跨平台
通用的纪律：

- 填完必须回读（`browser eval` 读 `innerText` / `value`），`fill` 失败是静默的；读不回来
  就换选择器重填，不要接着点发布。
- `fill` 可能是追加而不是替换；整段重写前按该平台规范里的清空方式处理，并确认真的清空了。
- 话题 / 标签必须是平台认的实体（不是打一段 `#xxx` 纯文本就算），选词按
  `../ops-produce/references/hashtag-strategy.md`，个数按 `limits.topicMaxCount`。
- 音乐 / 位置 / 热点等设置项在 `ops-produce` 定稿时就写进 `copy.md` 的 `## 发布设置` 节，
  发布只照填，不在页面上现挑。
- 平台没有独立设置项、或规范里没写的字段 → 现场 `browser fields` / `browser read` 确认，
  拿不准就报人（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `ready`，不改状态，把「哪个字段拿不准」写进 `--note`、当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不发布）。

## 6. 发布前三关

发布之前必须过三关。**任何一关不过就不发** —— 发出去再改的成本是删稿，不是改稿。
细则在 `references/publish-gates.md`。

| 关 | 查什么 | 不过怎么办 |
|---|---|---|
| 一、完整性 | 该有的都有：正文、封面 / 配图（张数按 `limits.maxImages`）、话题（`#` 写进简介）、**背景音乐**（只有无音轨视频必选，有原声 / 口播不加；小红书 / 公众号 / 知乎图文没有 BGM 字段，见第 5 步）、格式硬要求。**封面走「一眼就懂」三问**（`../ops-produce/references/visual-director.md`）：缩到 200px 读得出主标题、读完知道这条讲什么、底图和字说同一件事。**关联热点必搜一次**（搜到才挂、搜不到放弃，见第 5 步）；位置是可选，`## 发布设置` 没写就不填 | 补齐再发 |
| 二、合规 | 规则在 `../ops-produce/references/compliance-gate.md`。文案在 plan 阶段已经过了一遍，这里补**画面本身**：首帧、封面实际渲染出来的字、字幕、素材实际用了哪一批。再跑一遍 `../ops-produce/references/content-guard.mjs` 扫内部设置泄露：`node …/content-guard.mjs --file ops/assets/<id>.plan.json`，同时把最终文案拼进去。跑完把结论写进 plan 的 `compliance.publish`（`{ verdict, checkedAt, rounds? }`），再跑 `node .claude/skills/ops-produce/references/compliance-check.mjs --stage publish --file ops/assets/<id>.plan.json` | 改掉再发；改不动就停。脚本退出码 7 = BLOCK 命中或合规结论缺失 / `fail` / 超过 24 小时没重跑，**不发**。第 7 步的 `browser publish` 服务端还会按同一套规则再校验这条记录，不过直接拒 |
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
| 退出码 6，`reason: locked` | 别人正持着（`holder` / `until`）。**停手，不要抢** —— 抢的代价是平台上两条一样的作品。`until` 快到了就等它过期，否则报给用户（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 不抢锁、不重试，停在 `ready`，把 `holder` / `until` 写进 `--note`、当天 `memory/YYYY-MM-DD.md` 与轮次汇报） |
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

在创作者后台的作品列表里按**标题前 12 字**找一遍（从 `creatorHomeUrl` 点进作品管理页，
再 `hamuna browser read`，或 `browser net` 读列表接口。**别直接 `open <workListUrl>`** ——
那是没实测的深层路由，打开是空页，会把「列表读不到」误判成「平台上没有这条」）：

| 读到什么 | 怎么办 |
|---|---|
| 找到了，时间也对得上 | **不再发**。直接走第 8 步读它的作品 id，置 `published` |
| 找到了，但明显是更早的那条 | 记下 id，正常发新的 |
| **列表读不到**（登录墙 / 没加载出来 / `workListUrl` 缺失） | **停住，保持 `ready`**，原因写进 `--note`，报给用户（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `ready`，不改状态、不发布，把「查重列表读不到」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报） |

**读不到不等于没有。** 把「查重失败」当成「没重复」继续发，正是这一节要防的事 ——
它和「回读不到就写 `unverified`」是同一条纪律：没有证据时，只有保守的那个方向是安全的。

### 点发布

```bash
hamuna browser publish --platform <平台 id> --asset-id <assetId> --text "<发布按钮文字>"
```

这是**唯一**允许的发布方式。它有五道自己的闸：

1. 审批 —— 用户在设置里给这个平台开了「允许自动发布」才不弹；没开就会弹给用户点
2. 范围 —— 当前页面必须在该平台的发布域内（`hamuna platforms <id> --json` 的 host），否则直接拒
3. 平台 id —— 拼错的 id 当场报错
4. **有人在看** —— `browser status` 的 `surface:` 括号里不是 `user can see it` 时直接拒
   （`autoRun` 开着才放行；第 1 条审批闸不归 `autoRun` 管）。实测原文（2026-12-10）：

   ```text
   Error: Publishing needs the user to be watching this page — take the collecting
   browser over onto the collector board first.
   ```

   **这不是失败，也不是重试能过的。** 什么都还没提交，素材留在 `ready`。把这句话原样
   报给用户：「到点了，需要你把这一条亮出来（托盘 → 采集器）」。
5. **合规** —— 服务端在点之前读 `ops/assets/<assetId>.plan.json` 的 `compliance.publish`，按
   `compliance-check.mjs --stage publish` 同一套规则校验：没带 `--asset-id`、记录缺失、`fail`、
   超过 24 小时或时间顺序不对都直接拒，连浏览器都不碰。

**不要用 `browser click --text "发布"` 代替。** `click` 走的是自动放行名单，不弹审批、
不留审批记录，等于绕过上面五道闸。这条路是被明确封掉的，不是还没做。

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
判断成功**。各平台的拒绝话术表（`publishVerdict`）和作品列表 URL 在 `hamuna platforms <id> --json` 里，命令负责比对；平台规范里记了现场看到的按钮文字与判词。

## 8. 回读核实（这一步才算数）

点了按钮不等于发出去了。回作品列表页看：

```bash
hamuna browser open <creatorHomeUrl>        # 后台首页，不是拼出来的 workListUrl
hamuna browser click --text "<作品列表入口>"  # 菜单名以 `browser fields` 列出来的为准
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

## 公众号（wechat-mp）分支：存草稿 → 本人群发 → 回读

完整步骤见 `references/wechat-mp-publish.md`。要点：

1. **进后台现场找入口**（`browser open https://mp.weixin.qq.com/` → `browser fields` 找草稿箱 / 新的创作），不拼深链；走通的路径写 `memory/topics/wechat-mp.md`。
2. **草稿箱查重**（按标题前 12 字），必要时先看已发表列表。
3. **填草稿**：标题 / 摘要逐字取 `copy.md`；正文粘贴 `ops/assets/<id>/wechat.html` 的片段（编辑器剥掉 `<style>` / class，只认内联样式）；图片按占位逐张上传；封面 2.35:1（900×383）；有「阅读原文」链接就填。
4. **保存只用** `hamuna browser publish --platform wechat-mp --asset-id <assetId> --text "保存为草稿"`（按钮文字以 `browser fields` 现场为准），**不点群发**。wechat-mp 没有判词词表，输出必然不是 `accepted`。
5. **必须回读草稿箱**看到这条草稿，才算草稿已建。
6. **回读看到草稿就是草稿已建**：写 `--status in_draft_box --note "草稿已建 <时间>（未群发，等本人群发）"`。`in_draft_box` 的语义是「平台草稿箱里有了，等本人群发」——不算已发布，也不要写 `unverified`（语义是「可能已发出去」）。草稿没建成 → 保持 `ready` + note 写错误。
7. **用户本人群发后**：回读「已发表」列表，按标题找到 → 读到作品 id 和真实发布时间写 `published --platform-work-id ... --published-at ...`；读不到 id 写 `unverified --published-at ...`。`publishedAt` 写真实发布时间。不要替本人点群发，不要因为「草稿已建」就写 `published`。
8. 回读置 `published` 之后按第 9 步做完整消费 + 自互动（`unverified` 不做）；`publishedAt` 写入后第 10 步复盘照主流程起算。存草稿阶段（`in_draft_box`）不做自互动、不进复盘队列。

## 9. 完整消费 + 自互动

**只在第 8 步置成 `published` 之后做。** `unverified` 时手上没有确切的作品页，做不了也不该做。
这一步的产物只有两样：互动记录写进 `--note`，以及一个判断 —— 这条成品到底能不能正常消费。

### 先判该不该做

| 条件 | 做不做 |
|---|---|
| `surface:` 是 `user can see it` | 做 —— 第一步的 `browser eval` 会弹审批，有人才点得到 |
| 无人值守（定时任务 / IM / `autoRun`） | **跳过**，`--note` 写 `self-engage: skipped (unattended)` |
| 已经是 `published` 的历史作品 | **不补** —— 例外只覆盖发布那一轮的那一条 |
| 这条是「仅自己可见」发的 | **跳过**，`--note` 写 `self-engage: skipped (private post has no like/save entry)` |

### 拿到作品页：从首页搜索进去

**唯一入口是平台首页的搜索框**：搜这条作品的标题，在结果里点进去。进去的是观众看到的
那一页，点赞 / 收藏 / 评论都在。

不走另外两条：

- 创作者后台的作品管理页没有点赞 / 收藏按钮。
- 不拿作品 id 拼详情页深链（各平台深链格式不一，登录态下不稳）。

```bash
hamuna browser open <平台首页>
hamuna browser click --selector '<搜索框>'
hamuna browser fill --selector '<搜索框>' --value "<作品标题>"
hamuna browser press --key Enter
hamuna browser status    # 确认落在公开页，不是后台
```

私密帖子不进搜索索引 → 跳过，`--note` 写 `self-engage: skipped (private post has no like/save entry)`。
刚过审的新帖有段时间进不了搜索索引 → 报「搜索暂未收录」给用户，问要不要先看作品页，
**不许改回拼深链**。搜索框 / 结果项 / 互动按钮的选择器见该平台发布规范的「自互动」节，
没有记录就现场 `browser fields` 找，别照抄别的平台的选择器。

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

点赞是开关。已经点过还再点一次，会把赞取消。先读按钮当前状态，只有明确「没点过」才点，
点完回读确认。读不到按钮或状态 → **不点**，`--note` 写 `self-engage: like-state-unknown`。
按钮选择器见该平台发布规范的「自互动」节。

### 收藏：先读后写

收藏同样是开关，已经是「已收藏」就不再点；点完回读确认。有的平台收藏藏在分享面板里，
先确认面板真的渲染出来再点。选择器见平台规范。

### 评论钩子

在自己这条作品下留**一条**跟内容相关的评论，作用是给评论区起个头、引观众接话。

- **跟内容相关**，写提问或补充信息；**不写空话**（「沙发」「第一条」「欢迎关注」）。
- **只留一条**，不刷、不连发、不回复自己；内容不能和正文矛盾或承诺正文里没有的东西。
- 按钮 / 输入框结构见该平台发布规范的「自互动」节；规范里没有就现场 `browser fields` 找。
- 评论框被折叠 / 发送点不动时按平台规范里的探法先探一次，`--note` 写
  `comment: failed (...)` 并把拟好的评论交给人 —— **只试一次，不连点。**

### 强钩子置顶（只有在选题标了「强钩子」时）

起号期第 10、20 条前各有一条强钩子（选题时 `--note` 写了「强钩子」，见
`../ops-direction/references/launch-standard.md` 第二节）。发布回读核实之后：

- 从创作者后台的作品管理页找到这一条，点「置顶」。**不拼深链**（`05-OPS.md` 的入口纪律）。
- 回读：刷新作品列表或看主页，**这条出现在第一位**才算置顶成功。
- 置顶是账号级动作，只在**有人看着页面**时做；无人值守的轮次跳过，在 `--note` 写
  `pin: skipped (unattended)`。
- 置顶失败不改发布状态（发布已经核实过），把结果写进 note：`pin: done` / `pin: failed`。
  失败不重试第二次，报给人。

主页 1 屏内新观众看到置顶 2 条 + 最新 3 条、3 秒内看出账号定位 —— 这是置顶的验收口径。

### 把证据写进 note

互动结果要能被复盘看见。先读当前 `note`，拼上这一次再写回（`--note` 是整字段覆盖）：

```bash
hamuna ops list asset --json    # 找到这条，读出当前 note
hamuna ops update asset --id asset-1a2b3c4d \
  --note "<原 note> · self-engage: watched 62/62s · liked · saved"
```

写什么：视频 `watched <实际秒数>/<总时长>s`，图文 `read <图数> images`，互动结果
`liked` / `saved` / `commented` / `like-state-unknown` / `comment: failed` /
`skipped (unattended)` / `skipped (broken)` / `skipped (private post has no like/save entry)`。

**互动失败不改发布状态。** 第 8 步已经核实过 `published` 的，不会因为点赞没点成退回
`unverified` —— 发布和自互动是两件事。失败就写进 note，下一轮也不用补。

### 风控边界

- 只做一次。不要重试到「点上为止」—— 重试最容易把已经点上的赞又取消掉。
- 不补赞历史作品，不拿别的账号点，不在别人的内容上试手。
- 评论只留一条，不刷、不连发、不回复自己。
- 发布后立刻自赞自藏自评本来就是平台最容易识别的模式；同一账号连续多条都这样，权重会掉。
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
- 规格里没核实的 URL 不去猜；从 `creatorHomeUrl` 出发现场找，找到记进该平台发布规范和 `memory/topics/<平台>.md`。
- **公众号不点群发**：只存草稿；回读草稿箱确认后写 `in_draft_box`（等本人群发），本人群发并回读后才置 `published` / `unverified`。
