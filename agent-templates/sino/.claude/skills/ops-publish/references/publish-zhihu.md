# 知乎（zhihu）发布规范

> **方法论来源**：用户沉淀（现场实测，抖音 2026-12-10；其余平台待实测）

> 主流程在 `../SKILL.md`（1 登录态 → 2 进发布页 → 3 摸清页面 → 6 三关 → 7 租约 / 查重 / `browser publish` → 8 回读）。本文放知乎专属的入口、字段与实测记录。**每个字段 / 选择器都要现场 `browser fields` / `browser read` 复核，和现场对不上以现场为准；走通后按文末「沉淀」写回本文件。**

## 平台口径

- 形态：`text_only`（纯文字，文章 / 想法）或 `image_text`（带图文章 / 想法），见 `../../ops-produce/references/platform-profiles.md`。**不做视频。**
- 规格：`hamuna platforms zhihu --json`。规格只核实了创作中心首页，**发布页待实测** —— 从 `creatorHomeUrl` 现场找入口，不猜 URL。
- 登录态：`loginProbe` 是 `url`（`zhihu.com` 且不含 `signin` / `login`）。
- 域：`www.zhihu.com`。

## 入口与发布步骤（现场发现）

1. `browser open https://www.zhihu.com/creator`（`creatorHomeUrl`）。
2. `browser fields` 找「写文章 / 发布 / 创作」入口，按这条素材的形态（`text_only` 走文章 / 想法纯文字，`image_text` 走带图文章）点进去；每步用 `browser status` 确认 URL 变了。
3. `browser fields` + `browser read` 摸清编辑页：标题框、正文编辑器（是否 `contenteditable`）、图片上传入口、话题 / 封面、必填项、发布按钮文字。纯文字形态不传图，页面要图就停下报人（无人值守轮次没有人可问：停在 `ready`，不改状态、不临时补图凑数，把「页面要图」写进 `--note`、当天 `memory/YYYY-MM-DD.md` 与轮次汇报），**不要临时补图凑数**。
4. 写文案：标题 / 正文 / 话题逐字取自 `ops/assets/<id>.copy.md`（规则见 `../SKILL.md` 第 5 步与 `copy-consistency.md`）；填完回读。
5. 上传（仅 `image_text`）：图片一次传给同一个 file input（通用规则见 `../SKILL.md` 第 4 步）；张数与格式以 `hamuna platforms zhihu --json` 的 `limits` 为准，缺字段以页面现场为准。
6. 过三关（`../SKILL.md` 第 6 步）。
7. 发布：`hamuna browser publish --platform zhihu --asset-id <assetId> --text "<现场看到的发布按钮文字>"`。**不要用 `browser click` 点发布。**
8. 回读：从创作中心点进「内容管理」，按标题找到这条、读作品 id，写 `published --platform-work-id … --published-at …`；找不到写 `unverified`。

## 已实测记录

| 项 | 实测内容 | 日期 |
|---|---|---|
| 登录态 | 仅 URL 判定，无 DOM 探针实测 | — |
| 创作中心首页 | 已核实（`verifiedAt: 2026-11-15`） | 2026-11-15 |
| 发布入口路径 | **待实测** | — |
| 正文编辑器 / 标题框与上限 | **待实测** | — |
| 图片上传（`image_text`） | **待实测** | — |
| 话题 / 封面 | **待实测** | — |
| 发布按钮文字 / 判词 | **待实测**（`publishVerdict` 缺字段 = 未核实） | — |
| 内容管理 / 回读 | 待实测 | — |
| 自互动入口与按钮 | **待实测**（从首页搜索进作品页，见 `../SKILL.md` 第 9 步） | — |

## 沉淀（实测走通 / 用户纠偏后必须写回）

把实测到的内容写进上面「已实测记录」表并替换对应「待实测」，标日期：入口路径（从 `creatorHomeUrl` 点了哪几步）、控件选择器或可见文字、字段上限（以页面角标为准）、上传方式、必填项、发布按钮文字与判词、回读路径与作品 id 来源、自互动选择器。**没走通的不写「应该」句式**，保持「待实测」。

工作区里的现场入口路径同时记 `memory/topics/zhihu.md`。用户纠偏后：先按纠偏走通，立刻把正确做法写回本文件，再继续。
