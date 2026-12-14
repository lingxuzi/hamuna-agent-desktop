---
name: aigc-video
description: >-
  带货 AIGC 短视频的风格路由：口播（真人对镜 UGC）、外星人科普带货、古代荒诞带货。
  只定风格与分段契约 —— 通道仍归 ops-produce（媒体中心），本 skill 不选通道。
  当用户说「AIGC 视频 / 带货视频 / 口播 / UGC / 真人讲解 / 外星人科普带货 /
  外星人卖货 / 科幻科普短视频 / 古代带货 / 古装卖货 / 无厘头卖货 / 古代广告短剧」
  时用这个 skill。
---

# AIGC 带货短视频 —— 风格路由

本 skill 只做两件事：**按风格选规范** + **把规范落成分段生成的执行流程**。

**它不选通道。** `video_aigc` 只有媒体中心一条路，通道判据在
`../ops-produce/references/generation-channels.md` §〇 与 §三，由 `ops-produce` 拍板。
带货片要真实产品画面，代码渲染交不出 —— 这条不由本 skill 重新论证。

## 1. 路由表

| 用户说 | 风格 | 读哪个规范 |
|---|---|---|
| 口播 / UGC / 真人讲解 / 测评 / 开箱 / 带货口播 / 信息流带货 | **口播** | `references/style-talking-head.md` |
| 外星人 / 科幻科普带货 / 外星人卖货 | **外星人科普带货** | `references/style-alien-science.md` |
| 古代带货 / 古装卖货 / 无厘头卖货 / 古代广告短剧 / POV 带货 | **古代荒诞带货** | `references/style-ancient-absurd.md` |

拿不准风格时**只问一句**：「要口播、外星人科普、还是古代荒诞？」
不要为了不问而自己挑一个 —— 风格决定了台词格式、分段方式和防崩硬锁，挑错等于整条重做。

## 2. 通用执行 SOP（所有风格共用）

1. **定风格** → 读对应规范文件，后续只按该规范工作。
2. **出文字**：按规范定义的形态输出分镜 / 剧本（含台词、时长、画幅），写进 plan（见 §6）。
3. **等确认**：plan 没过确认之前，不调用任何生成命令。有人在场就等人点头；
   无人值守按 `../ops-produce/SKILL.md`「先规划，再动手」过自审两道门。
4. **分段生成**：把总时长切成段（见 §3），每段编译成一条 prompt，逐段 `hamuna vc`。
5. **拼接 + 自检 + 落盘**：`hamuna media concat` → 抽帧检查 → 写到 `ops/assets/<assetId>/`。

## 3. 分段契约（所有风格共用）

| 规则 | 说明 |
|---|---|
| 段长上限 | 按 `hamuna vc models --kind video` 的 `seconds.max`。agnes 12s，seedance（i2v）10s |
| 30s 默认切法 | 3 段 × 10s（续拍链），或 12 + 12 + 6 |
| 段边界 = 切镜边界 | 一段内只做本段该做的事；跨场景 / 跨视角必须分段 |
| 每段自带锚点 | 段首复述身份、商品外观、场景、光线 —— 模型不跨段记忆 |
| 台词按段分配 | 每段只列本段台词；同一句完整台词只出现一次 |
| 续拍 | 上一段末帧 → `hamuna media frame` → `vc upload` → 下一段 `vc i2v --image <id>` |
| 双版本 | 双视角 = 两条独立的 30s 链（6 段）。默认只生成用户选的那一版 |

**为什么不能直接写 30s 单镜**：当前通道单次生成上限 12s（agnes）/10s（i2v），
30s 单镜不存在。剧本阶段就按段来写，别等编译时才发现要拆。

## 4. 硬门控

1. **先文字后生成**：分镜 / 剧本没被确认，禁止调用 `vc`。
2. **商品可见性**：有产品图优先上传锁外观；无图则用文字锁（型号 / 包装 / 材质 / 颜色），
   并告知会漂移。**有真实产品实拍就必须用实拍当参照**，不许拿生成画面顶替。
3. **台词让模型出声**：台词必须表达为「角色当场开口，同期声，口型与台词同步，
   不是画外解说 / 旁白 / 配音朗读」。写法按风格规范：剧情类用 `角色：「台词」`，
   口播类进 prompt 的音频块。**不要把台词列成「字幕」列。**
4. **字幕默认 off**：视频 prompt 禁止逐句字幕 / 自动 caption / lower-third / 口播逐字转写。
5. **价格字符不进 prompt**：`¥` / 价格 / 数字价格会被画进画面；改语义表达
   （性价比超高 / 百元价位 / 大牌平替）。
6. **成本先报**：生成前报「共 N 段、预计每段 3-8 分钟」，双版本要额外确认。

## 5. 通道速查

```bash
hamuna vc upload <path>                    # 上传本地图 → 数字 id（--image 只收 id）
hamuna vc t2v   --prompt-file p.txt --param seconds=10 --param aspect_ratio=9:16 --wait --out ./videos
hamuna vc i2v   --image <id> --prompt-file p.txt --wait --out ./videos
hamuna vc omni  --image <id> --image <id> --prompt-file p.txt --wait --out ./videos
hamuna vc models --kind video              # 先看模型与参数名
hamuna media frame <mp4> --out last.png    # 末帧（续拍接缝）
hamuna media concat --segment a.mp4 --segment b.mp4 --out final.mp4
```

完整参数、计费、429 退避、产物落盘见
`../ops-produce/references/generation-channels.md` §三。

## 6. 写进 plan 的形状（`video_aigc` schema）

`ops-produce` 的 plan schema 是固定的（`../ops-produce/SKILL.md`「Plan schema（v1）」），
**`steps` 之外的字段不要加** —— 下游渲染和检查只认这个 schema。

**风格不另立字段**（不要 `style` / `template`），它体现在每段 `prompt` 的锚点里。

| plan 字段 | 放什么 |
|---|---|
| `script` | 台词全文：口播 = 口播稿；剧情类 = 全部原声台词（`角色：「台词」`） |
| `scenes[]` | 每段一条：`prompt`（编译好的整段提示词，含身份 / 商品 / 场景锚点）、`durationSec`、`transition?`、`narration?`（该段台词）；≥1 |
| `bgmMood?` | 发布时挑平台曲库的意图（**不是**生成参数） |
| `aspectRatio` | 由人定（`topic.formAspect`），不推断、不回退平台默认 |
| `estimatedDurationSec` | 各段 `durationSec` 之和 |

plan 落在 `ops/assets/<assetId>.plan.json`，assetId 来自派工消息
（见 `../ops-produce/SKILL.md`「素材 id 从哪来」）。

## 7. 落盘结构

```
ops/assets/<assetId>/
├── final.mp4               # 成片（拼接后）
├── segment-01.mp4          # 分段
├── segment-01.md           # 该段的 prompt + 元数据
└── segment-01-script.md    # 该段台词稿
```

台账 `--video` 指向 `ops/assets/<assetId>/final.mp4`。
**不在 `ops/assets/` 之外放产物** —— 面板按这个路径找成品。

## 8. 扩展新风格

1. 新建 `references/style-<name>.md`，按下面的契约写完整。
2. 本文件 §1 路由表加一行；frontmatter description 加触发词。

**风格规范契约**（每份 style 文件必须包含 7 节）：

| 节 | 内容 |
|---|---|
| 触发与输入 | 触发词、默认参数（时长 / 画幅 / 场景），缺省时问什么 |
| 创作基因 | 不可变的风格铁律 |
| 节拍 → 段映射 | 总时长如何切成段，每段承担哪个节拍 |
| 台词规则 | 说话人格式、密度、长度、语言 |
| 防崩硬锁 | 跨镜一致性、商品锁、场景锁 |
| 自检 | 生成前 / 生成后各查什么 |

## 9. 自检（交付前）

- [ ] 风格路由对了吗？读了对应规范吗？
- [ ] 分镜 / 剧本先给用户确认过吗？
- [ ] 每段 ≤ 模型 `seconds.max`，段边界和切镜边界对齐？
- [ ] 每段都复述了身份 / 商品 / 场景锚点？
- [ ] 台词全用 `角色：「台词」`（口播走音频块），同句没跨段重复？
- [ ] 视频 prompt 里没有字幕关键词、没有价格字符？
- [ ] plan 用的是 `video_aigc` schema，没多字段？
- [ ] 拼接后比例一致、音轨一致、总时长对得上？
- [ ] 抽帧看过画面（产品外观、有无价格字幕、有无水印）？
