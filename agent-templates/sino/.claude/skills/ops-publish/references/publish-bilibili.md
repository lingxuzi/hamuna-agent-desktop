# B站（bilibili）发布规范

> **方法论来源**：用户沉淀（现场实测，抖音 2026-12-10；其余平台待实测）

> 主流程在 `../SKILL.md`（1 登录态 → 2 进发布页 → 3 摸清页面 → 6 三关 → 7 租约 / 查重 / `browser publish` → 8 回读）。本文放 B站专属的入口、字段与实测记录。**每个字段 / 选择器都要现场 `browser fields` / `browser read` 复核，和现场对不上以现场为准；走通后按文末「沉淀」写回本文件。**

## 平台口径

- 形态：只做视频（`video_aigc` 商业 / `video_clip` 非商业 · 无出镜讲解人 / `video_oral` 非商业 · 有出镜讲解人），见 `../../ops-produce/references/platform-profiles.md`。
- 规格：`hamuna platforms bilibili --json`。`publishUrl` 在规格里标「参考实现，本机未实测」—— 按未核实处理，**从 `creatorHomeUrl` 点进去**。
- 登录态：`loginProbe` 是 `url`（`bilibili.com` 且不含 `passport`）。
- 域：`member.bilibili.com`。

## 入口与发布步骤（现场发现）

1. `browser open https://member.bilibili.com/`（`creatorHomeUrl`）。
2. `browser fields` 找「投稿 / 发布视频」入口，点进去；每步用 `browser status` 确认 URL 变了。
3. `browser fields` + `browser read` 摸清投稿页：视频上传 file input、封面设置、标题框、简介框、标签（分区 / 活动 / 创作声明）、必填项、发布按钮文字。
4. 上传：视频单文件一次传（通用规则见 `../SKILL.md` 第 4 步）；格式与大小上限以 `hamuna platforms bilibili --json` 的 `limits` 为准，缺字段以页面现场为准。传完回读确认上传 / 转码完成再往下。
5. 写文案：标题 / 简介 / 标签逐字取自 `ops/assets/<id>.copy.md`（规则见 `../SKILL.md` 第 5 步与 `copy-consistency.md`）；填完回读。
6. 过三关（`../SKILL.md` 第 6 步）。
7. 发布：`hamuna browser publish --platform bilibili --asset-id <assetId> --text "<现场看到的发布按钮文字>"`。**不要用 `browser click` 点发布。**
8. 回读：从创作中心首页点进「内容管理 / 稿件管理」，按标题找到这条、读作品 id，写 `published --platform-work-id … --published-at …`；找不到写 `unverified`。

## 已实测记录

| 项 | 实测内容 | 日期 |
|---|---|---|
| 登录态 | 仅 URL 判定，无 DOM 探针实测 | — |
| 后台首页 | 已核实（`verifiedAt: 2026-11-15`） | 2026-11-15 |
| 发布入口路径 | **待实测** | — |
| 上传控件 / 上限 | **待实测** | — |
| 标题 / 简介框与上限 | **待实测** | — |
| 封面 | **待实测** | — |
| 标签 / 分区 | **待实测** | — |
| 发布按钮文字 / 判词 | **待实测**（`publishVerdict` 缺字段 = 未核实） | — |
| 作品管理 / 回读 | 待实测 | — |
| 自互动入口与按钮 | **待实测**（从首页搜索进作品页，见 `../SKILL.md` 第 9 步） | — |

## 沉淀（实测走通 / 用户纠偏后必须写回）

把实测到的内容写进上面「已实测记录」表并替换对应「待实测」，标日期：入口路径（从 `creatorHomeUrl` 点了哪几步）、控件选择器或可见文字、字段上限（以页面角标为准）、上传方式、必填项、发布按钮文字与判词、回读路径与作品 id 来源、自互动选择器。**没走通的不写「应该」句式**，保持「待实测」。

工作区里的现场入口路径同时记 `memory/topics/bilibili.md`。用户纠偏后：先按纠偏走通，立刻把正确做法写回本文件，再继续。
