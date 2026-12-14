---
name: marketing-ad-skill
description: 生成 **UGC 口播短视频**——真人出镜、对镜头讲解 / 测评 / 开箱 / 带货。用内置 `hamuna vc` 通道（t2v / i2v / omni）+ 本机 `hamuna media` 拼接与抽帧。Triggers on "口播 / UGC / 真人讲解 / 真人出镜 / 测评 / 开箱 / 教程 / 演示 / 达人带货 / 信息流带货 / 批量达人 / 口播带货"。只做口播：纯产品 360° 展示、剧情种草、TVC / 品牌片、游戏买量、参考视频复刻 remix 都**不在**本 skill 范围（已移除）。短剧题材（霸总 / 重生 / 灰姑娘 / 战神 / 玄学 / 民国 / 年代文）→ 用 short-drama 系列 skill。
---

# UGC 口播短视频

一个真人站在镜头前，把产品讲清楚——这就是本 skill 的全部范围。
产出：12s（或 12s × N 拼接）竖屏口播视频 + 口播台词稿 + 分镜表。

## §1 触发与不命中

**命中**（命中任一即进入本 skill）：
口播 / UGC / 真人讲解 / 真人出镜 / 测评 / 开箱 / 教程 / 演示 / 达人带货 / 信息流带货 / 批量达人 / 口播带货

**不命中**——不要在本 skill 内实现，直接告知用户不在范围：

| 请求 | 处理 |
|---|---|
| 纯产品转圈 / 360° 展示、画面无真人 | 不做 |
| 多场景剧情种草（反转 / 逆袭） | 不做 |
| TVC / 品牌形象片 / 氛围情绪片 | 不做 |
| 游戏买量 / 动画品类宣传 | 不做 |
| 参考某条视频复刻 / 对标 / remix | 不做 |
| 霸总 / 重生 / 战神 / 年代文 等短剧题材 | 转 short-drama 系列 |

**判定口径**：画面里有真人**对镜头讲话**卖东西 = 口播（做）；纯产品、纯剧情、纯动画 = 不做。

---

## §2 执行 SOP（5 步）

1. **一次问清 3 件事**（只问这一轮）：产品是什么 / 时长与平台 / 有没有产品图和主播图。之后再无必要不问。
2. **先出文字，再动手**：输出「轻量分镜表（时间 / 画面 / 口播 / 花字 / 产品保留点 5 列）+ 完整口播稿」，等用户确认。
3. **选模板并生成**：有产品图 → T06；完全无图 → T12；需要 360° 宫格素材 → T13。命令与 prompt 模板见 `references/ugc-vc-templates.md`。
4. **抽帧自检**：0 / 3 / 6 / 9 / 11s 各抽一帧，看有没有价格字幕、产品包装是否和参考图一致。
5. **落盘交付**：按 §5 结构写文件，把视频路径 + 台词稿交给用户。

生成前必读 `references/ugc-talking-video-ref.md`（主播设定、分镜卡、硬负向模板都在那里）。

---

## §3 硬门控（每条都是「否则不许生成」）

1. **产品图门控**：必须先有产品图。用户显式说没有 → prompt 走文字描述产品，并在 `project.json.notes.product_image_gate` 记 `"bypassed-by-user"`。
2. **字幕永远 off**：视频 prompt 里禁止逐句字幕 / 自动 caption / lower-third / 口播逐字转写。要字幕只能 drawtext 后处理（模板见 `ugc-vc-templates.md` §十）。
3. **先分镜表后调视频**：用户没看到并确认分镜表之前，禁止调用 `hamuna vc t2v / i2v / omni`。
4. **台词按段分配**：每段 prompt 只列本段台词，禁止末尾粘贴整份台词表；同一句完整台词只能出现一次。
5. **价格字符不进 prompt**：`¥` / 价格 / 数字价格禁止出现，AI 会把它们画到画面上。改语义表达（性价比超高 / 百元价位 / 大牌平替）。

---

## §4 12s 4 段式（默认结构）

| Cut | 时长 | 任务 |
|---|---|---|
| 1 hook | 0-2s | 停滑开场：痛点暴击 / 反差 / 悬念 |
| 2 产品证明 | 2-5s | 拿出产品 + 试用 + 关键特写 |
| 3 反馈 | 5-9s | 体验反应 / 前后对比 / 推荐语 |
| 4 packshot+CTA | 9-12s | 产品清晰出现 + 软引导（收藏 / 看链接） |

- 每段只做一个主动作，必须有信息增量；每段 ≥3s，切镜只发生在段边界。
- **默认单段 12s**。要更长就 12s × N 段分别生成再 `hamuna media concat` 拼接。
- **续拍链（`vc i2v`）每段上限 10s**——i2v 只有 seedance 支持（5–10s），按 12s 设计会被拒。
- 口播语速 5-6 字/秒：12s ≈ 60-72 字。

---

## §5 落盘结构

```
<workspace>/market-workspace/<project-name>/
├── project.json                  # type="ugc" + style_ref 来源
├── 01_planner.md                 # brief
├── 02_storyboard.md              # 轻量分镜表
├── 03_assets/product-refs/       # 产品参考图
└── 04_videos/
    ├── segment-01.mp4
    ├── segment-01.md             # 元数据 + emphasis_text
    ├── segment-01-script.md      # 完整口播台词稿
    └── segment-01-thumb.png      # 末帧缩略图
```

---

## §6 工具通道（全部走 `hamuna` CLI）

| 要做的事 | 命令 |
|---|---|
| 上传参考图 | `hamuna vc upload <path>`（stdout 只有数字 id） |
| 文生图 | `hamuna vc t2i` |
| 改图 / 多图合成 | `hamuna vc i2i` |
| 文生视频（T12） | `hamuna vc t2v` |
| 参考图生视频（T06） | `hamuna vc omni` |
| 首帧续拍 | `hamuna vc i2v` |
| 拼接 / 抽帧 | `hamuna media concat` / `hamuna media frame` |
| 查模型与参数名 | `hamuna vc models --kind image\|video` |

- `--image` 只收 upload 的数字 id，**不收路径**。
- `i2v` 只有 `doubao-seedance-2-5-260628` 支持；`agnes-video-2.5-flash` 只有 `t2v` / `omni`。
- 不要让模型在画面里画字幕；不要自己拼 `ffmpeg`（Agent 的 PATH 里没有随包 ffmpeg）。

---

## §7 自检（交付前）

- [ ] 先出分镜表 + 口播稿，用户确认后才生成视频？
- [ ] 模板选对（有产品图 → T06 / 无图 → T12）？`--image` 传的是 id？
- [ ] 视频 prompt 里没有字幕关键词、没有价格字符？
- [ ] 台词只出现一次，按段分配，没跨段重复？
- [ ] 主播 5 维（表情 / 光线 / 服装 / 发型妆容 / 身份锚点）跨段字面一致？
- [ ] 手部镜头加了「动态 1-2 只手、每只手 5 指、无第三只手」约束？
- [ ] 抽帧看过画面，产品包装和参考图一致？
- [ ] 台词稿单独落盘成 `segment-XX-script.md`？

---

## 文件结构

```
marketing-ad-skill/
├── SKILL.md                              # 本文件
└── references/
    ├── ugc-talking-video-ref.md          # 口播权威执行版：触发/门控/主播脸谱/分镜卡/硬负向
    └── ugc-vc-templates.md               # 生成通道与模板：vc 命令、T06/T12/T13、prompt 禁忌、拼接、重试
```

**关联 skill**：短剧题材 → short-drama 系列；纯影像创作 → video-shotcraft。
