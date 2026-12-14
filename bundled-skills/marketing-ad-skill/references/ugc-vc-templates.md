# UGC 口播生成模板与通道（T06 / T12 / T13）

> 本文件是 UGC 口播执行的**唯一生成通道 + 模板源**——执行时直接复制填占位符即可，无需查任何外部 skill / 仓库。

---

## 一、升级路径（铁律）

| 用户输入 | 走的模板 | 原因 |
|---|---|---|
| 上传了主播图（creator_ref）+ 上传了产品图 | **T06 video_reference_ugc** | 双锚锁脸 + 锁产品 |
| 上传了主播图 + **未上传产品图** | **T06 + 文字描述产品**（禁止）→ 走 T12 | T12 允许无产品图，但需 ack |
| 未上传主播图 + 上传了产品图 | **T12 video_text_ugc_default** | 文字生成主播脸（不锁脸） |
| **完全无图** | **T12 video_text_ugc_default** | 纯文生口播，prompt 文字描述主播 + 产品（外观可能漂移） |

**禁止**：
- ❌ T06 + 用户未上传主播图（`vc omni` 必传图）
- ❌ T12 + 用户已上传产品图（浪费产品图锁不住产品外观）
- ❌ 失败后切换 mode（T06 → T12 或 T12 → T06）→ 走失败重试 2 次停下问用户

---

## 二、通道命令（`hamuna vc`）

| 命令 | 用途 | 关键参数 |
|---|---|---|
| `hamuna vc upload <path>` | 上传本地图片 → 数字 id | stdout 只有 id |
| `hamuna vc t2i` | 文生图 | `--prompt` / `--prompt-file`，`--param k=v` |
| `hamuna vc i2i` | 图生图 / 多图合成 | `--image <id>`（必传，可重复） |
| `hamuna vc t2v` | 文生视频 | `--prompt` |
| `hamuna vc i2v` | **首帧生视频**（续拍唯一入口） | `--image <id>`：1 张 = 首帧，2 张 = 首尾帧 |
| `hamuna vc omni` | **参考图生视频**（多图组合） | `--image <id>` × N |
| `hamuna vc poll <id>` | 查状态 | `--wait` 就地等到终态 |
| `hamuna vc download <id> --out <dir>` | 下产物 | |
| `hamuna vc models --kind image\|video` | 看当前可用模型与参数 | **生成前先跑** |

**`--image` 只收 `upload` 打印的数字 id，不收路径**。传路径平台回「参考素材不存在」，读起来像模型不支持参考图。

**模型**：图片默认 `agnes-image-2.5-flash`；视频看 `vc models --kind video`。
**`i2v` 只有 `doubao-seedance-2-5-260628` 支持**，`agnes-video-2.5-flash` 只有 `t2v`/`omni`。
选错模型报「不支持该 op」。换模型：`hamuna vc select-model --kind video --key doubao-seedance-2-5-260628`。

**模型参数名以 `vc models` 输出为准**（`seconds` / `size` / `aspect_ratio` 这类名字由平台声明，不要凭印象猜）。传法：`--param <name>=<value>`，可重复。

---

## 三、三种视频生成方式

### 3.1 纯文本（`vc t2v`）— T12 用

```bash
hamuna vc t2v --prompt-file shots_script.txt \
  --param seconds=12 --param size=720P --param aspect_ratio=9:16 \
  --wait --out ./04_videos
```

**适用**：用户未上传任何图，主播 + 产品全靠 prompt 文字描述。

### 3.2 首帧驱动（`vc i2v`）— 续拍唯一入口

```bash
hamuna vc upload hero.png                              # → 1039
hamuna vc i2v --image 1039 --prompt-file shot.txt \
  --param seconds=10 --param size=720P --param aspect_ratio=9:16 \
  --wait --out ./04_videos
```

- 1 张图 = 首帧；2 张图 = 首尾帧（`--image <起点id> --image <终点id>`）。
- **多镜头续拍**：上一段末帧 → `hamuna media frame` → `vc upload` → 这一段 `vc i2v --image <id>`。
- **段长上限**：`i2v` 只有 seedance，5–10s；`agnes-video-2.5-flash` 的 `t2v`/`omni` 是 5–12s。
  续拍链每段 ≤10s，不要按 12s 设计——平台会拒绝或截断。

### 3.3 参考图组合（`vc omni`）— T06 用

```bash
hamuna vc omni --image 41 --image 42 --prompt-file shot.txt \
  --param seconds=12 --param size=720P --param aspect_ratio=9:16 \
  --wait --out ./04_videos
```

**适用**：产品图 + 主播图双锚（锁产品外观 + 锁脸）。
**约束**：图片数量上限看 `vc models --kind video` 的 `refs.image.max`（当前 4）。

### 3.4 多图重映射（`<Picture N>`）

**核心契约**：`<Picture N>` 的 N 必须与 `--image` 的传入顺序对齐。只传 prompt 实际引用的资产，按引用顺序排列，N 从 1 连续编号。

```text
# ✓ 正确：传 2 张，prompt 从 1 连续编号
--image <主播id> --image <产品id>
prompt: <Picture 1>(主播) 手持 <Picture 2>(产品) 向镜头展示

# ✗ 错误：多传了没引用的图 → 模型误用
--image <主播id> --image <场景id> --image <产品id>
prompt: <Picture 1>(主播) ... <Picture 3>(产品) ...
```

| 规则 | 写法 |
|---|---|
| 单资产 | `<Picture 1>` |
| 资产关系 | `<Picture 1>(主播) 在 <Picture 2>(场景) 中` |
| 多资产并列 | `<Picture 1>(主播) 手持 <Picture 2>(产品)` |
| 括号注释 | 必须写角色名 / 物体名，便于模型理解 |

**资产超过上限时**（当前 4）：先用 `vc i2i` 合成 2×2 / 3×2 contact sheet 再传，prompt 写 `2x3 grid contact sheet of 6 reference images, [style], 9:16 vertical layout`。

### 3.5 段内离散分镜（"X秒"文字驱动）

单段 12s 只有 1 个大动作会"全程空转"。每段 prompt 内拆 3-4 个 1-4s 子镜头，子镜头秒数**写在 prompt 文字里**驱动节奏；传给平台的 `seconds` 仍是**段总秒数**。

```text
## 段1：hook → 产品证明
<子镜头1 2s>主播面对镜头说话，表情惊讶，手举起产品。
<子镜头2 3s>产品特写，主播手指轻点包装。
<子镜头3 3s>主播试用产品，镜头推近面部。
<子镜头4 4s>主播看向镜头推荐，产品在画面中央。
```

跨场景 / 跨视角 / 无过渡的子镜头禁止合并进同一段。

---

## 四、prompt 写作禁忌（口播必跑）

### 4.1 台词只能用 `{具体台词}`，禁止字幕

- 口播台词**只**用 `{具体台词}` 包裹，写进 `Monologue` / `Audio` 字段，**不进画面文字**。
- `Dynamic Description` 只写"正在说话、口型同步、表情动作"，**不写完整台词文本**。
- prompt 里出现 `Subtitle` / `Caption` / `字幕` / `lower-third` 等词 → AI 自动把台词叠加成字幕。
- **多段口播台词按段分配**：每段 prompt 只列本段负责的台词，禁止末尾粘贴完整台词表（模型会把全部台词念一遍）。
- **同一句完整台词只能归属 1 段**，禁止拆成"首段 + 续段"念两次。

**口播的台词呈现方式**：主播**面对镜头说话**（不是画外音）。prompt 措辞用「主播面对镜头口播台词句①②③」。

### 4.2 道具文字 vs 字幕

| 类型 | 例子 | 是否允许 |
|---|---|---|
| 产品包装文字 | 包装上印着品牌名 / 成分表 | ✅ 允许（以参考图为准） |
| 场景文字 | 背景招牌、货架标签 | ✅ 允许 |
| 字幕叠加 | 画面下方显示卖点句 | ❌ 禁止 |
| 水印 | 画面角落有账号名 | ❌ 禁止 |

**推荐动词**：`刻着 / 印着 / 写着`。**反面写法**：`字幕写着"..."` ← 直接触发字幕。

**反向声明模板**（prompt 含文字描写时末尾加粗）：

```text
**严禁在画面上叠加任何字幕、严禁屏幕文字、严禁任何文字元素以字幕形式出现在画面中。**
**严禁水印、Logo、时间码、进度条等任何 UI 元素叠加。**
**只允许产品包装/场景道具上自然存在的文字。**
```

### 4.3 配音 6 层约束

| # | 层级 | 关键句式 |
|---|---|---|
| 1 | 角色独白 | 「画面中只允许出现一个主播」「绝对禁止出现任何其他人物」 |
| 2 | **配音语言** | **默认中文（普通话）**，每段对白前加「中文（普通话）」前缀；除非 brief 明确指定其他语言 |
| 3 | 字幕抑制 | 加粗「严禁字幕 / 严禁屏幕文字」 |
| 4 | 音频纯度 | 禁止人声混入 BGM / 环境音；BGM 必须是纯器乐 |
| 5 | 旁白抑制 | 禁止「用中文讲述 / 旁白：」句式，改为镜头动作描写 |
| 6 | 道具文字 | 用「刻着 / 印着 / 写着」动词描写场景文字 |

**语言铁律落地模板**：

```text
中文（普通话）配音。
全程中文对白，禁止英文/日文/粤语音节混入。
主播说话前再次声明「中文（普通话）」。
```

### 4.4 手部解剖约束（产品展示必跑）

**触发场景**：prompt 含手部动作（拿 / 举 / 拧 / 涂抹 / 指向 / 开盒）。

**三类真实 bug**：
- ❌ 双源手叠加：reference 给了主播图（含手），prompt 又写"手拿起产品" → 两只手
- ❌ 镜像反手：侧身镜头左右手错位
- ❌ 多余手 / 第三只手：手部动作 + 背景物体，模型额外生成"扶东西的手"

**正确约束（按场景现实，不要硬写"只允许一只手"）**：

```text
**手部解剖约束**：人手数量按现实需要动态 1-2 只（单手持产品 / 双手捧产品均可），
但每只手必须 5 指正确；严禁出现第三只手；严禁镜像反手（左右手结构错乱）；
严禁多只手重叠执行同一动作；per-scene realistic hand count, five fingers per hand,
no third hand, no mirror-flip, no overlapping hands, anatomically correct hands.
```

**`vc omni` 额外约束**：手部镜头 prompt 必须显式写"单手 / 右手 / 左手"，禁止只写"手部"。

---

## 五、T06 · video_reference_ugc（首选）

**用途**：产品图 + 主播图双锚，锁脸 + 锁产品。

```bash
hamuna vc upload product_ref.png                        # → 41
hamuna vc omni --image 41 --prompt-file shots_script.txt \
  --param seconds=12 --param size=720P --param aspect_ratio=9:16 \
  --wait --out ./04_videos
```

**`--image` 必传**：
1. `product_ref` 的**数字 id**（2+ 张则先用 contact sheet 合成 1 张再 upload）
2. **可选**：creator_ref（若需锁脸）；产品图单元素已能锁产品，但主播脸仍可能漂移

**为什么是 `omni` 不是 `i2v`**：`omni` 把参考图当「画面素材」组合进新镜头（锁产品外观）；
`i2v` 把图当「时间起点」，会把第一帧原样演出来。UGC 口播要的是前者。

**prompt 必含**：
- `Monologue`: `{完整口播台词}`（仅声音/口型，不进画面文字）
- `Creator description`: 主播身份锚点（模板/性别/肤色/发色/服装/年龄 五维固定）
- `Product name` + `Selling points`: 产品名 + 3 个核心卖点
- `Shots description`: Cut1 hook 0-2s / Cut2 产品证明 2-5s / Cut3 反馈 5-9s / Cut4 packshot+CTA 9-12s
- `Style & Mood`: 真实感强 / 自然光 vlog / UGC scroll-stopping
- `Narrative Summary`: 痛点 → 产品 → 反馈 → CTA 4 步叙事弧
- `Dynamic Description`: 正在说话 + 口型同步 + 表情和动作（**不**写完整台词文本）
- `Static Description`: 镜头构图 / 光线 / 场景布局
- `Audio`: BGM + SFX + 配音人声说明
- `Constraints`: 硬负向末尾模板（见 `ugc-talking-video-ref.md` §11）

**subtitle_policy 强制**：
- 视频 prompt **不含** "Subtitle / MANDATORY BOTTOM / Caption" 等字幕关键词
- 口播台词**仅**用 `{具体台词}` 包裹，进 Monologue / Audio 字段
- 重点花字（≤2 次、2-6 字）进 `emphasis_text` 字段，**不**进视频 prompt
- drawtext 后处理字幕在 UGC 默认 **off**；若用户显式要字幕，见 §十

---

## 六、T12 · video_text_ugc_default（无图降级）

**用途**：纯文生口播，用户未上传任何图。主播脸 + 产品外观全靠 prompt 文字。

```bash
hamuna vc t2v --prompt-file shots_script.txt \
  --param seconds=12 --param size=720P --param aspect_ratio=9:16 \
  --wait --out ./04_videos
```

**降级条件**（必须满足 1 条）：
1. 用户**明确表示**"没有产品图/主播图"
2. 用户**未上传**任何图片 + `project.json.notes.product_image_gate: "bypassed-by-user"`

**prompt 必加 2 句**（产品/主播视觉保真）：
```
product_visual_lock: <产品名> 外观必须 = <品牌/包装/SKU/材质/颜色详描>，禁止修改包装、禁止假 logo、禁止新增标签
creator_visual_lock: 主播 = <5 维身份锚点>（模板 + 性别 + 肤色 + 发色 + 服装主色 + 妆造），跨镜头字面一致
```

**失败模式预告**（T12 vs T06）：
- T12 主播脸可能**轻微漂移**（不同镜头脸型/发色轻微变）→ 接受（UGC 真实感不强求）
- T12 产品外观可能**轻微漂移** → 接受 if 用户已 ack
- 若用户要求严格锁脸/锁产品 → **必须**升级到 T06 + 让用户上传图

---

## 七、T13 · image_generate_multiview_grid（opt-in · 特殊触发）

**用途**：产品 360° reveal / 多角度 packshot / 宫格展示。

**触发条件**（满足任 1 才调）：
1. 用户要求"产品 360° 旋转 / 多角度展示"
2. 段结构含 `Cut4 packshot+CTA` 且产品视觉变化要求高
3. 多 SKU 一次性展示（如 3 色口红 / 5 件套礼盒）

```bash
# 一张宫格图（不是 6 张分图）；参数名以 `hamuna vc models --kind image` 为准
hamuna vc t2i --prompt "<产品名> 多视角宫格：<角度列表>，<风格>，<背景>。<产品外观锁定描述>。" \
  --param size=2K --param ratio=1:1 \
  --wait --out ./assets
```

**角度列表**（典型）：
- 3x3 宫格：正面 / 左 45° / 右 45° / 顶视 / 仰视 / 包装展开 / 质地特写 / 使用中 / 包装背面
- 2x2 宫格：正面 / 左 45° / 右 45° / 包装
- 2x3 宫格：正面 / 左 / 右 / 顶视 / 仰视 / 包装

**ratio 派生规则**：3x3 / 2x2 → `1:1`；2x3 → `3:4`。

**prompt 必含**：产品名 + 品牌 + 包装 + 颜色 + 材质 5 项外观锁定；宫格描述 + 角度列表；风格统一；背景纯净。

**输出用**：T13 输出图 → `vc upload` 拿 id → 喂给 **T06** 作 `--image`（product_ref）。

---

## 八、`vc t2i` / `vc i2i` 参数

### 8.1 size 与 ratio

| ratio | 适用平台 | 备注 |
|---|---|---|
| 9:16 | 抖音/视频号/竖屏 | 默认推荐 |
| 16:9 | B站/横屏 | 横屏内容 |
| 3:4 | 主播立绘 / 人物资产 | 与 9:16 视频裁切兼容 |
| 1:1 | 小红书/Instagram | 产品图 / 宫格 |

传法：`--param size=1K --param ratio=9:16`。**参数名以 `vc models --kind image` 输出为准**。

### 8.2 一次一张

| 参数 | 推荐值 | 说明 |
|---|---|---|
| `size` | `1K` 起步，资产图 `2K` 更稳 | 2K 给视频截帧留余量 |
| 一次几张 | **平台一次只出一张** | 要 4 张就串行 4 次，别指望批量参数 |

产物落到 `--out <dir>`，文件名由平台给；要固定命名就在下载后重命名。

### 8.3 风格一致性

资产图的**色调 / 光线 / 噪点 / 焦段**必须统一，否则视频里"换场景就换美术风格"。

1. 第一张资产出图后，立刻锁定风格关键词（如 `冷白色侧光`、`低饱和青灰冷调`、`85mm焦段浅景深`）
2. 后续资产图 prompt **复用同一组风格关键词**，只换主体/动作/场景
3. 风格关键词放 prompt **末尾**（模型视觉权重高的位置）

**材质色陷阱**：道具放在暖色材质（木桌/纸堆）上，整图会被拉偏。修复：换冷色背景，或末尾加「整体色调严格保持冷青灰，禁止暖色调混入」。

### 8.4 资产图内中文渲染

中文短词（≤3 字）写具体内容，命中率 ≤30%（形近字替换，"档案室"→"拭除室"）。

**推荐策略**：让模型生成"文字凸起的视觉暗示"，不写具体内容，后期用 drawtext 叠真实文字：

```text
产品包装上有黑色宋体字（具体内容后期合成）
```

**实战原则**：不为"字形不出错"而改文案。字错了就接受；要精确文字就后期叠。

### 8.5 资产命名

```
asset<N>_<类型>_<主体>_<状态>.png
```
`类型` = `char` / `prop` / `scene`；`状态` 可选（`front` / `side` / `closeup`）。
示例：`asset1_char_host_front.png` / `asset3_prop_product_closeup.png`。

---

## 九、拼接与抽帧（本机，零积分）

### 9.1 拼接

```bash
hamuna media concat --segment seg1.mp4 --segment seg2.mp4 --segment seg3.mp4 --out final.mp4
```

- `--segment` 顺序就是播放顺序，至少 2 个。
- 分辨率不同会自动统一到第一段尺寸（等比缩放 + 补黑边）。
- **宽高比必须一致**；**音轨必须全有或全无** —— 混拼会音画错位。
- 内部是重编码（H.264/AAC），不是 `-c copy`；`-c copy` 会静默产出画面错乱的文件。

### 9.2 抽帧

```bash
hamuna media frame seg1.mp4 --out lastframe.png        # 末帧（默认）
hamuna media frame seg1.mp4 --out first.png --at first
```

抽到的图再 `vc upload` 拿 id，喂给下一段的 `vc i2v --image <id>`。

**Agent 的 bash PATH 里没有随包 ffmpeg**，不要自己拼 `ffmpeg -sseof ...` —— `media frame` / `media concat` 是唯一入口。

---

## 十、字幕（默认 off）

### 10.1 默认 off

`subtitle_policy = off` 固定。视频 prompt 禁止逐句字幕 / 自动 caption / lower-third / 口播逐字转写。重点花字只走 `emphasis_text` 字段（≤2 次、2-6 字），不进 prompt。

**价格字符铁律**：视频 prompt 内禁止出现 `¥129` / `价格` / `价格对比` 等字符——AI 会自动把价格渲染成画面文字。改用语义表达（`性价比超高` / `百元价位` / `大牌平替`）。要价格花字就走 drawtext 后处理。

### 10.2 用户显式要字幕 → drawtext 后处理

```bash
ffmpeg -i seg.mp4 -vf \
  "drawtext=text='字幕内容':fontfile=/path/font.ttf:fontsize=52:fontcolor=white:\
box=1:boxcolor=black@0.7:boxborderw=10:x=(w-tw)/2:y=h-th-50:enable='between(t,T1,T2)'" \
  -c:a copy seg_with_subtitle.mp4
```

时间码精确、0 重复、0 配音冲突。**绝对不要**让模型内嵌字幕。

---

## 十一、调用时机与并发

| 阶段 | 调用 |
|---|---|
| 分镜表 / 口播稿 | 不调用（仅产出文字） |
| 资产图 | `vc t2i`（主播图 / 宫格图） |
| 视频 | `vc omni`（T06）/ `vc t2v`（T12）/ `vc i2v`（续拍） |

**并发建议**：
- 多个 `vc t2i` 可并行（主播图 + 宫格图 + 场景图）
- `vc omni` / `vc i2v` 默认串行（续拍依赖上一段产物；并发也容易撞速率限制）
- drawtext 后处理在视频生成完成后串行

**速率限制**（平台侧）：`vc t2i` 约 5-10 秒/次；`vc omni` / `vc i2v` 约 3-8 分钟/段；`vc upload` 秒级。

---

## 十二、`vc i2i` 改图（可选）

适用：产品包装换色 / 主播服装换色 / 场景细节调整。

```bash
hamuna vc upload original.png                            # → 41
hamuna vc i2i --image 41 --prompt "图 1：产品包装从红色改为黑色" --wait --out ./out
```

平台当前没有 mask 参数。局部修改在 prompt 里用文字限定（「只改图 1 的包装颜色，其余保持不变」），或出图后人工修。

---

## 十三、错误速查

| 错误 | 原因 | 修复 |
|---|---|---|
| 退出码 1（连接/模型类） | 网络 / 模型不可用 | 重试 1-2 次；`vc status` 看连接状态 |
| `content_policy_violation` | prompt 含违规关键词 | 删除敏感词（wrinkles/smile/chubby/middle-aged） |
| 视频生成超时 | 队列等待过长 | 加 `--timeout <sec>`（默认 600s） |
| 字幕重复渲染 | prompt 含 AI 内嵌字幕关键词 | 删除（§十） |
| 角色配音漂移 | 多角色段未声明 narrator | 加 `Use consistent narrator voice` |
| 场景漂移 | 多场景未锁定 | 段首加场景锁定指令 |
| 「参考素材不存在」 | `--image` 传了路径不是 id | 先 `vc upload` 拿数字 id |
| 「不支持该 op」 | 当前视频模型没有 `i2v` | 换 `doubao-seedance-2-5-260628` |
| 「图 N 未在提示词中引用」 | prompt 漏标某张传入的图 | 按 `--image` 顺序补「图 N：角色」 |
| 退出码 2（任务失败） | 生成失败 / 取消 / 过期 | **不要盲目重发**（再扣一次积分）；先看 stderr |
| 字幕"丢失"误判 | 抽帧漏掉短字幕中心点 | 按字幕中心点 ±0.1s 单独抽帧 |

---

## 十四、重试 SOP（3 模板共用）

| 失败次数 | 动作 |
|---|---|
| 第 1 次失败 | **等 60-120s** 单段重试，**0 微调**（prompt 不变） |
| 第 2 次失败 | 再等 60-120s 重试，**0 微调** |
| 第 3 次失败 | **停下问用户**："生成队列连续 3 次失败（错误信息 XXX），是否降级或调整？候选：① 等更长再试 ② 简化 prompt ③ 换 mode（仅 T12 ↔ T06） ④ 放弃本段" |

**禁止**：
- ❌ 失败后立刻换 mode（T06 → T12 或反向）
- ❌ 失败后修改 prompt（"微调"）——生成失败多为队列 / 额度问题，prompt 没问题
- ❌ 失败后跳过本段——12s 4 段式缺一段就破坏完整叙事
- ❌ 跨段串行失败（段 1 失败 → 段 2/3 也失败）→ `vc models --kind video` 确认当前模型声明了该 op + 检查 prompt 是否含字幕关键词

---

## 十五、输出归档

每次调用结果必须落 4 项：

```
04_videos/
├── segment-01.mp4                  # 视频
├── segment-01.md                   # 元数据 + emphasis_text 字段（不进视频 prompt）
├── segment-01-script.md            # 完整口播台词稿（独立文件，方便用户复制/二次创作）
└── segment-01-thumb.png            # 末帧缩略图（hamuna media frame）
```

完整落盘结构见 `references/ugc-talking-video-ref.md` §12。

---

## 十六、自检清单

### 16.1 生成前

- [ ] 先输出分镜表 / 口播稿，用户确认后才调 `vc`？
- [ ] 模板选择正确（有产品图 → T06 / 无图 → T12 / 360° 展示 → T13）？
- [ ] `--image` 传的是 `vc upload` 数字 id，不是路径？
- [ ] `<Picture N>` 从 1 连续编号，且与 `--image` 顺序一致？
- [ ] prompt 含 10 块名（Monologue / Selling points / Creator description / Shots description / Style & Mood / Narrative Summary / Dynamic Description / Static Description / Audio / Constraints）？
- [ ] 台词只出现在 `{...}` 中，未粘贴完整台词表，未跨段重复？
- [ ] 已加 6 层配音约束（含中文普通话声明）？

### 16.2 生成后

- [ ] 视频 prompt 内无字幕关键词、无价格字符？
- [ ] 主播 5 维跨镜一致（表情/光线/服装/发型妆容/身份锚点）？
- [ ] 手部镜头已加解剖约束（动态 1-2 手、5 指、无第三只手）？
- [ ] 抽帧 5 个时间点（0/3/6/9/11s）验证画面无价格字幕、产品包装与参考图一致？

### 16.3 验证经验

⚠️ **单帧抽帧 ≠ 视频真实质量**。单子镜的中段帧可能看起来像别的画面（前后伏笔）或缺少主体（主体在动态中段）。

正确验证：① 用户完整观看判断连贯性（首选）② 抽帧只校验时长/分辨率/音频流/资产出现。

---

**完整模板即本文件正文**——T06/T12/T13 与通道参数全部内化，直接按模板执行，无需查任何外部 skill / 仓库。
