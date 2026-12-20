# 公众号（wechat-mp）发布分支：存草稿 → 本人群发 → 回读

> **方法论来源**：Easel（`skill-wechat-publisher`：草稿箱 API 与封面 / 摘要字段）+ Maitian（公众号草稿箱与素材字段校验）+ Beav（公众号发布前的文案与排版核对）

**公众号和别的平台不是一条发布路径。** 别的平台点完发布、回读作品列表就结束；公众号
是「Agent 把草稿箱填好 → 本人在订阅号后台点群发 → Agent 回读已发表列表」。这一分支
**替代 `ops-publish` 第 4–9 步**（传图 / 写文案 / 三关 / 点发布 / 回读 / 消费 + 自互动）；第 10 步定复盘时间照主流程。

## 为什么不能自己点群发

- 平台规格 `src/shared/socialPlatforms.ts` 的 `wechat-mp` 只有 `creatorHomeUrl`，没有
  核实的 `publishUrl` / `workListUrl` / `publishVerdict`；`browser publish` 点下去只会得到
  `? … nothing confirmed it` 或 `✗ the click … did not change the page`，无法判断发没发出去。
- 群发是每天 1 次的额度，发出去不能撤回。一次误点就占掉当天额度。
- 现状是「只建草稿、不替本人按群发」。

## 1. 查登录态

按 `hamuna platforms wechat-mp --json` 的 `loginProbe`：`loggedInUrl.includes` 含
`cgi-bin/home` 即已登录。未登录 → 跳过该平台这次发布并报「wechat-mp 需要扫码」，不重试、
不自己登。

## 2. 进后台找入口（不猜 URL）

```bash
hamuna browser open https://mp.weixin.qq.com/      # creatorHomeUrl
hamuna browser read                                 # 确认登录态，看后台首页
hamuna browser fields                               # 找「草稿箱 / 新的创作 / 图文消息」入口
```

微信公众号后台是 SPA，`/cgi-bin/appmsg?action=...` 这类深链从别的项目抄来不可靠。每走
一步用 `browser status` 确认 URL 变了，用 `browser fields` 确认控件还在。**把最终走通的
入口路径写进 `memory/topics/wechat-mp.md`**（例：「后台首页 → 草稿箱 → 新的创作 → 图文
消息」），下一轮照着点。走不通就报人，不要拼 URL 硬撞（无人值守轮次没有人可纠偏：停下，把卡点写进当天 memory 与轮次汇报，不改状态、不重试）。

## 3. 领发布租约 + 查重

同 `ops-publish` §7：租约 `publish-lock.mjs acquire --asset-id <id> --owner <owner>`，
**回读或失败后 finally 里 `release`**。

查重先读草稿箱列表，再读（如果进得去）已发表列表，按标题前 12 字比对：

- 草稿箱已有同标题草稿 → 不新建，核对内容是否就是这条素材，不是就报人（无人值守轮次没有人可问：停下，把卡点写进当天 memory 与轮次汇报，不改状态、不新建）。
- 已发表列表已有 → 这条可能已发，停下报人，不写 `published` 也不新建（无人值守同样停下，把卡点写进当天 memory 与轮次汇报，不改状态、不新建）。

## 4. 填草稿

字段与上限（`hamuna platforms wechat-mp --json` 有 `limits` 时以它为准；缺字段以发布页
现场看到的计数为准）：

| 字段 | 内容 |
|---|---|
| 标题 | 逐字取自 `ops/assets/<id>.copy.md` 的标题，1–64 字 |
| 作者 | 账号配置有就填，没有不填 |
| 摘要 | 0–120 字，同样取自 `copy.md`；没有单独摘要就按**全文提炼**写 1–2 句完整的话，**不能直接复制正文第一段**（见 `../../ops-produce/references/wechat-mp-article.md` §1） |
| 正文 | 粘贴 `ops/assets/<id>/wechat.html` 的片段（内联样式）；**编辑器会剥掉 `<style>` 和 class**，只认内联样式 |
| 正文配图 | 本地图片不会自动上传：按 `wechat.html` 里的占位顺序用 `browser upload` 上传替换 |
| 封面 | `ops/assets/<id>/` 里的封面；横版 2.35:1（900×383）+ 1:1 方版分别构图后上下拼成一张上传母图，后台横框取上部、方框取下部；两裁切预览都要看 |
| 原文链接 | 有「阅读原文」指向就填（逐字取自 `copy.md` 的链接），没有就空着 |

正文 HTML 必须过 `wechat_layout_audit.cjs`（有 Playwright 时）并逐屏看过 `wechat-preview.html`；填完点「保存为草稿」。**不要点群发 / 发表**。

## 5. 唯一保存命令

```bash
hamuna browser publish --platform wechat-mp --asset-id <assetId> --text "保存为草稿"
```

「保存为草稿」是按钮可见文字，**以 `browser fields` 当前列出的为准**；页面改版以现场文字
为原文，同步更新本文件。**不要用 `browser click` 自己点**（绕过审批，见 `05-OPS.md` 发布
纪律）。

`browser publish` 对 wechat-mp 没有判词词表，输出可能是：

- `? publish clicked on wechat-mp, but nothing confirmed it` —— 点了，但没证据
- `✗ the click ... did not change the page` —— 点了没变化

**两种输出都不能当作成功。** 必须回读草稿箱。

## 6. 回读草稿箱（草稿已建的唯一证据）

回到草稿箱列表，按标题找到这一条草稿，确认它的标题 / 摘要正确。看到才算草稿已建。

**草稿已建 ≠ 已发布。** 回读到草稿后写状态 `in_draft_box`（语义 = 平台草稿箱里已有，等本人群发），
`--note` 记下时间和保存命令输出：

```bash
hamuna ops update asset --id asset-1a2b3c4d \
  --status in_draft_box \
  --note "草稿已建 2026-12-18T10:00+08:00（未群发，等本人群发）；publish: ? nothing confirmed it"
```

`in_draft_box` 会进「待你处理」等本人群发，不算「已发布」也不算「到达 publish」。
**不要写 `published`**（store 会拒没有 `--platform-work-id` 的 published）；**不要写
`unverified`**（它的语义是「可能已经发出去了」：带 `publishedAt` 会按它推复盘时点、进复盘队列，
草稿还没群发就被采样；而且 `unverified` 不许回退成 `ready` 重发，见 `05-OPS.md` 状态机）。
草稿没建成 → 保持 `ready`，把 `browser publish` 的输出写进 `--note` 报人（无人值守轮次没有人可问：停在 `ready`，不改状态、不重试、不换写法，把输出写进 `--note`、当天 `memory/YYYY-MM-DD.md` 与轮次汇报）；按钮点不动不是
失败状态，见 `05-OPS.md`「`failed` 只管制作阶段」。

## 7. 本人群发之后（下一轮或用户告知时）

用户在后台点了群发后，Agent 回读「已发表」列表，按标题找到这一条：

- 读到作品链接 / 作品 id 和真实发布时间 →
  `hamuna ops update asset --id <id> --status published --published-at <真实发布时间> --platform-work-id <id> --note "草稿已建…；本人群发；已回读"`
- 读不到作品 id → `--status unverified --published-at <发布时间>`，说明缺证据。

不要替本人决定什么时候群发；不要因为「草稿已建」就去写 `published`。

## 8. 自互动 / 复盘

本人群发并回读置 `published` 之后，按 `ops-publish` §9 做完整消费 + 自互动（入口按现场
`browser fields` 找，能做就做，做不了的在 `--note` 记 `self-engage: skipped (...)`）；
置 `unverified` 时不做自互动。`publishedAt` 写入后按主流程第 10 步定复盘时间。
存草稿阶段（`in_draft_box`）不做自互动、不进复盘队列。

## 9. 状态对照

| 情况 | 状态 | 证据 |
|---|---|---|
| 草稿没建成 / 按钮点不动 | `ready` | 无；输出写 `--note` 报人（无人值守轮次没有人可问：停在 `ready`，把输出写进 `--note`、当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不重试） |
| 回读草稿箱看到这条草稿 | `in_draft_box` | 草稿箱列表里看到；等本人群发 |
| 本人群发后回读到作品 id | `published` | 作品 id + 真实发布时间（`--platform-work-id` / `--published-at`） |
| 本人群发后读不到作品 id | `unverified` | `--published-at`，说明缺证据 |

## 10. 沉淀（实测走通 / 用户纠偏后必须写回）

现场发现新的入口路径、按钮文字、字段上限或回读方式 → 先按现场走通，再把实测结果写回本文件并标日期（同时记 `memory/topics/wechat-mp.md`）。用户纠偏后立刻把正确做法写回本文件；没走通的不写「应该」句式。
