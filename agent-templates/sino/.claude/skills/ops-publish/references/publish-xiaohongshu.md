# 小红书（xiaohongshu）发布规范

> **方法论来源**：用户沉淀（现场实测，抖音 2026-12-10；其余平台待实测）

> 主流程在 `../SKILL.md`（1 登录态 → 2 进发布页 → 3 摸清页面 → 6 三关 → 7 租约 / 查重 / `browser publish` → 8 回读）。本文放小红书专属的入口、字段与实测记录。**每个字段 / 选择器都要现场 `browser fields` / `browser read` 复核，和现场对不上以现场为准；走通后按文末「沉淀」写回本文件。**

## 平台口径

- 形态：只做 `image_text` 图文（2026-12-19 人拍板），见 `../../ops-produce/references/platform-profiles.md`。
- 规格：`hamuna platforms xiaohongshu --json`。`publishUrl` 初值在 2026-12-21 实测过，但直接 `open` 默认落在「上传视频」tab；图文发布仍**从 `creatorHomeUrl` 点卡片进去**，不直接 `open`。2026-12-22 实测：直接 `open https://creator.xiaohongshu.com/publish/publish` 后，用 `browser eval` 点可见的 `.creator-tab`（innerText 为「上传图文」，`getBoundingClientRect().x > 0`；隐藏 duplicate 不能 `click --text`）可切到 `?from=tab_switch` 并上传 `input.upload-input` 成功，但正常流程仍优先从首页卡片进。
- 限制值（`limits`）：标题 20 字、正文 1000 字、图片 18 张，图片格式 jpg / jpeg / png / webp（2026-12-21 页面角标实测）。
- 登录态：`loginProbe` 是 `url`（`creator.xiaohongshu.com` 且 URL 不含 `login`）。
- 域：`creator.xiaohongshu.com`。

## 入口与发布步骤（现场发现）

1. `browser open https://creator.xiaohongshu.com/new/home`（`creatorHomeUrl`）。
2. 点 `.group-list .publish-card .box`（首页「发布图文笔记」卡片）；每步用 `browser status` 确认 URL 变了。实测落点 `https://creator.xiaohongshu.com/publish/publish?from=homepage&target=image&openFilePicker=true`（默认图文 tab）。
3. `browser fields` + `browser read` 摸清发布页：封面 / 多图上传的 file input、标题框、正文框、话题、必填设置项、发布按钮文字。
4. 上传：多图一次传给同一个 file input（通用规则见 `../SKILL.md` 第 4 步）；张数与格式以 `hamuna platforms xiaohongshu --json` 的 `limits` 为准，缺字段以页面现场计数为准。
5. 写文案：标题 / 正文 / 话题逐字取自 `ops/assets/<id>.copy.md`（规则见 `../SKILL.md` 第 5 步与 `copy-consistency.md`）；填完回读。
6. 过三关（`../SKILL.md` 第 6 步）。
7. 发布：`hamuna browser publish --platform xiaohongshu --asset-id <assetId> --text "<现场看到的发布按钮文字>"`。**不要用 `browser click` 点发布。**
8. 回读：从后台首页点进笔记管理页，按标题找到这条、从卡片 `data-impression` 的 `noteTarget.value.noteId` 读作品 id，写 `published --platform-work-id … --published-at …`；找不到写 `unverified`。

## 已实测记录

| 项 | 实测内容 | 日期 |
|---|---|---|
| 登录态 | 仅 URL 判定，无 DOM 探针实测 | — |
| 后台首页 | 规格标为已核实（`verifiedAt: 2026-11-15`） | 2026-11-15 |
| 发布入口路径 | 首页点 `.group-list .publish-card .box` → `/publish/publish?from=homepage&target=image&openFilePicker=true`（图文 tab）；直接 `open publishUrl` 默认是「上传视频」tab | 2026-12-21 |
| 上传控件 / 上限 | `input.upload-input[type=file]`（多选；accept `.jpg,.jpeg,.png,.webp`）；图片角标 `1/18`，上限 18 张 | 2026-12-21 |
| 标题 / 正文框与上限 | 标题 `input.d-text`（placeholder「填写标题会有更多赞哦」）角标 `0 / 20`；正文 tiptap contenteditable 角标 `0 /1000` | 2026-12-21 |
| 封面 | **待实测**（页面有「获取封面建议」「编辑」控件） | — |
| 话题 | **待实测** | — |
| 发布按钮文字 / 判词 | 按钮文字「发布」「暂存离开」，在 `<xhs-publish-btn>` closed shadow root 内，`browser fields` 可见。点「发布」后**没有 toast**，页面跳回 `/publish/publish?source=&published=true`；`publishVerdict.successUrlMarkers = ['published=true']`。失败话术未实测 | 2026-12-21 |
| 作品管理 / 回读 | 侧栏「笔记管理」→ `/new/note-manager`；卡片 `data-impression` 里 `noteTarget.value.noteId` 是作品 id；刚发完显示「审核中」+ 发布时间 | 2026-12-21 |
| 自互动入口与按钮 | **待实测**（从首页搜索进作品页，见 `../SKILL.md` 第 9 步） | — |

## 沉淀（实测走通 / 用户纠偏后必须写回）

把实测到的内容写进上面「已实测记录」表并替换对应「待实测」，标日期：入口路径（从 `creatorHomeUrl` 点了哪几步）、控件选择器或可见文字、字段上限（以页面角标为准）、上传方式、必填项、发布按钮文字与判词、回读路径与作品 id 来源、自互动选择器。**没走通的不写「应该」句式**，保持「待实测」。

工作区里的现场入口路径同时记 `memory/topics/xiaohongshu.md`。用户纠偏后：先按纠偏走通，立刻把正确做法写回本文件，再继续。
