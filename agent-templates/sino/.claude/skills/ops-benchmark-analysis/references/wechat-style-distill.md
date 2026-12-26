# 公众号风格蒸馏：从一篇链接提取排版 + 文字风格

> **方法论来源**：用户沉淀（2026-12-18 用户要求「用户提供链接，蒸馏对应链接的排版还有文字风格」；排版参数承接 `ops-produce/references/wechat-mp-article.md`，文案判据承接 `copy-analysis.md` 与 `cognitive-layer.md`）。

## 什么时候用

- 用户丢来一个**公众号文章链接**，说「按这篇的排版/文风来」「蒸馏一下这篇的风格」。
- 不是替代拆对标账号（整号规律走 `SKILL.md` 主线），也不要求先把账号加进 `benchmarks`。
- 只处理**公开文章页**；只读，不点赞、不评论、不关注、不拿登录态看私域数据。

## 硬约束（每条都防一次真实翻车）

- **先参考再升格**：蒸馏出的排版默认只作**当篇**参考（`--style` 传入），不改 `wechat_html.mjs` 的 `THEMES`、不改账号固定主题。要把它升格为账号长期主题，必须**用户明确点头**（无人值守轮次没有人可点头：不升格，只作当篇 `--style` 参考，把「可升格为固定主题」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）；升格后再把 token 固化成命名主题并记进 `memory/topics/wechat-mp.md`。
- **单一来源**：同一账号同一系列默认沿用固定主题，不要每篇按链接换皮；账号口吻以 `03-USER.md` 的 `style` 为准，蒸馏出的文字风格不能覆盖它。
- **文字风格采样门槛**：1 篇链接只算**低置信度参考**（`sampledCount: 1`，`confidence: "low"`），**不落 `rule`**；同一账号块 ≥3 篇才可写成 `--confidence 0.5` 的 `rule`（rule 的 `confidence` 按 `05-OPS.md` 数字口径 0–1，档案 JSON 里的 `"low"` / `"medium"` 只是档案字段，不是 rule 字段）（`ops add rule --source manual`，若这个账号本来就在 `benchmarks` 里才用 `--source benchmark`），并写清采样数和日期。
- **不抄原文**：蒸馏的是结构、节奏、标点、风格参数，**不复制整段原句**，不搬品牌名/logo/水印/固定口号进我们的成品。
- **只收可验证的事实**：读不到（删文、验证码、非公开、正文由图片承载）就报给用户，**不凭标题猜内容**，不编数值（无人值守轮次没有人可问：不凭标题猜内容、不编数值，把「读不到」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，跳过这篇继续）。

## 步骤

1. 用内嵌浏览器打开公开链接，确认正文读得到：

```bash
hamuna browser open <文章 URL>
hamuna browser read
```

打不开 / 登录墙 / 正文是图片 → 停下报用户，不往下一步编（无人值守轮次没有人可问：照 `../../ops-produce/SKILL.md` 的「无人值守」通则处理 —— 不往下一步编，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，跳过这篇）。

2. 提取排版事实和正文文本：

```bash
cat .claude/skills/ops-benchmark-analysis/references/wechat_style_probe.js | hamuna browser eval --stdin
```

探针返回 `title` / `account` / `publishTime` / `text` / `layout`（根容器与正文段落的计算样式、候选标题与强调元素、图片渲染宽高与父级边框/旋转/阴影、背景图列表 `bgImages`、图注、边框盒子、分割线）。它只给原料，**结论由你归纳**；`interestingElements` / `boxes` / `captions` 可能有噪音，按正文实际语义筛。

探针给的是浏览器计算值（颜色是 `rgb(79, 80, 75)`、长度是 `15px`）；写档案前把颜色换算成 `#4f504b` 这种 hex，长度直接取 px 数。

3. 归纳排版 token，写进 `ops/refs/wechat-style/<slug>.json`（`<slug>` 用账号名或文章短题，纯文件运行时创建）：

```json
{
  "version": 1,
  "name": "参考文章短名",
  "source": {
    "url": "https://mp.weixin.qq.com/s/...",
    "account": "账号名",
    "sampledCount": 1,
    "sampledAt": "2026-12-18",
    "confidence": "low"
  },
  "layout": {
    "tokens": {
      "color": "#4f504b",
      "accent": "#b17816",
      "strong": "#24251f",
      "muted": "#8b8c84",
      "accentLine": "#c48a30",
      "border": "#d7d7d0",
      "codeBg": "#f4f4f4",
      "quoteColor": "#595757",
      "fontSize": "15px",
      "lineHeight": "30px",
      "paraGap": "18px",
      "chapterGap": "48px",
      "chapterFirstGap": "47px",
      "titleSize": "21px",
      "chapterNumberSize": "34px",
      "imageGap": "48px",
      "imageRadius": "5px",
      "imagePadding": "4px",
      "captionSize": "11px"
    },
    "features": {
      "chapterNumber": true,
      "chapterLabel": false,
      "imageFrame": true,
      "imageCaption": true,
      "quoteBorderLeft": true,
      "emphasis": ["bold", "accent", "underline"]
    },
    "notes": ["正文左对齐，段落无首行缩进", "章标题有编号槽"]
  },
  "writing": {
    "confidence": "low",
    "sampledCount": 1,
    "titlePatterns": ["……"],
    "openingHooks": ["……"],
    "paragraphShape": "每段 2–4 行",
    "sentenceRhythm": "长短句交替，每 3 段一个短句",
    "person": "第一人称「我」",
    "transitions": ["……"],
    "endingCta": "留一个具体问题",
    "avoid": ["……"],
    "evidence": ["……"]
  }
}
```

**token 只能取上表这几个名字，值只能是 `#rgb` / `#rrggbb` 颜色或 `0–200px` 长度**；`wechat_html.mjs` 会校验，未知 key 或注入样式（带分号等）直接拒绝退出码 2。

`layout.features` 是转换器开关：`chapterNumber` / `chapterLabel`（章节头是否显示编号槽 / PART 标签）、`imageFrame`（图片是否套细框）、`imageCaption`（是否渲染图注）、`quoteBorderLeft`（引用是否带左边框）；布尔值，默认 `true`。

`layout.roles` 用来复刻**复杂排版**（参考文章里不只是字号/颜色，还有气泡标题、拍立得白框、彩色提示卡、行内高亮 chip、旋转与阴影时）：

```json
"roles": {
  "title": { "backgroundColor": "#f7f7f7", "border": "2px solid #8ec965", "borderRadius": "14px", "padding": "6px 16px" },
  "imageFrame": { "backgroundColor": "#ffffff", "border": "1px solid #e5e5e5", "padding": "10px 10px 26px", "boxShadow": "0 6px 16px rgba(0,0,0,0.08)" },
  "note": { "backgroundColor": "#5d81d5", "color": "#ffffff", "padding": "14px 16px", "borderRadius": "10px", "fontWeight": "700" },
  "inlineHighlight": { "backgroundColor": "#aad8ff", "borderRadius": "4px", "padding": "1px 4px" }
}
```

- 角色名只能取：`root` / `chapter` / `title` / `body` / `number` / `metadata` / `image` / `imageFrame` / `imageEl` / `caption` / `quote` / `note` / `inlineHighlight` / `h1` / `h3` / `hr` / `list`。
- 属性白名单（追加在内置样式之后，冲突时角色覆盖）：`fontSize` `fontWeight` `lineHeight` `letterSpacing` `color` `textAlign` `textDecoration` `fontStyle` `margin` `padding` `backgroundColor` `border*` `borderRadius` `boxShadow` `textShadow` `width` `maxWidth` `display` `transform`（只允许 `rotate(Xdeg)`）`opacity` `backgroundImage` `backgroundSize` `backgroundRepeat` `backgroundPosition`。
- 颜色只收 `#rgb` / `#rrggbb` / `none` / `transparent`；`backgroundImage` 只收 `none` 或本地/相对/http(s) `url(...)`；未知角色或属性、分号/花括号/`!important` 等注入值退出码 2。
- 贴纸、折纸纹理、撕纸边这类**位图素材**不要凭 CSS 硬画：从参考页下载到 `ops/refs/wechat-style/assets/<slug>/` 或 `ops/assets/`，在角色里写相对路径 `url(...)`。带品牌 logo / 水印 / 固定口号的贴纸不搬，按「不抄原文」红线换成中性素材或不复刻。
- **不可 token 化边界**：绝对定位的拼贴主视觉、手绘描边字、胶带贴纸、往期精选页脚等模板固定块。这些在档案 `notes` 里写明「原文有、转换器不生成」，需要时用 AIGC 重新生成等效素材并在排版外单独拼。

`features` / `roles` / `notes` 都由转换器读取（`notes` 仅给人看）；结构特性仍用正文里的 Markdown 语法表达（如 `## 01 标题 | LABEL`、`::: note … :::`、`{{重点}}`、`![图注](路径)`）。

4. 吸收文字风格：用 `text` 对照 `copy-analysis.md` 的四组（标题公式 / 开头句式 / 正文分段 / 结尾引导）与 `cognitive-layer.md` 的认知层，只写**可迁移规则**，并在 `evidence` 里留短摘元素（不是整段原文）作为依据；单篇标 `low`，同账号累计 ≥3 篇再标 `medium` 并考虑落 `rule`。

5. 用到当前稿：

```bash
node .claude/skills/ops-produce/references/wechat_html.mjs ops/assets/<id>.copy.md \
  --style ops/refs/wechat-style/<slug>.json \
  --out ops/assets/<id>/wechat.html \
  --preview ops/assets/<id>/wechat-preview.html
```

`--theme` 仍可指定底版（`preset` / `blue` / `warm`），`--style` 的 token 覆盖叠在底版之上。生成后照常跑 `wechat_layout_audit.cjs` 体检（`wechat-mp-article.md` §4.1）。排版档案只是参数；正文仍逐字来自按 `liveness.md` 过完活人感与去 AI 味门的 `copy.md`。

6. 升格（只有用户明确说「以后就用这个主题」时才做）：

- 把 `layout.tokens` 固化成 `wechat_html.mjs` 里一个新的命名主题（或保留 JSON 作为该账号的固定 `--style` 引用），同步记到 `memory/topics/wechat-mp.md`。
- 同一账号 ≥3 篇的 `writing` 结论落 `rule`：`hamuna ops add rule --name "风格@<账号名>" --source manual --status active --basis inference --confidence 0.5 --sampled-count 3 --sampled-at YYYY-MM-DD --rule "<可执行规则>" --evidence "<证据摘要>"`。
- 升格前不动 `THEMES`，不写 `03-USER.md`。

## 交付

- 产物路径：`ops/refs/wechat-style/<slug>.json`（复杂排版另附 `ops/refs/wechat-style/assets/<slug>/` 下的纹理/贴纸素材）；当前稿的 `wechat.html` / `wechat-preview.html` 仍在 `ops/assets/<id>/`。
- 回给用户一句话：蒸馏了什么（排版参数 + 文字风格），置信度（单篇 low），以及它是当篇参考还是已升格。
- 浏览器用完就关：`hamuna browser close`。
