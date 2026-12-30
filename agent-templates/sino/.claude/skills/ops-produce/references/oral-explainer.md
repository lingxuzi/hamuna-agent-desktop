# 口播讲解通道：口播视频 + 口播稿 → wallstreet-explainer

> **方法论来源**：wallstreet-explainer（上游 GitHub https://github.com/HeyChengC/wallstreet-explainer，MIT；2026-12-28 整包引入 `.claude/skills/wallstreet-explainer/`，保留原 LICENSE / VERSION `2.7.2-hamuna.2`；Hamuna 适配见它 `SKILL.md` 末尾「Hamuna / Sino 运行环境」一节）。

`video_oral` 的完整做法。skill 在**工作区模板里**（`.claude/skills/wallstreet-explainer/`），不是
`$HOME/.hamuna/skills` —— 命令一律用这个路径。

> **无人值守总则**：本文所有「停下报人 / 问人」在无人值守轮次（`autoRun` 开着）都照 `../SKILL.md`
> 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报。

## 一、这一档是什么，什么时候用

`video_oral` = **口播讲解**：一个出镜讲解人对着镜头把一件事讲清（财经 / 科技 / 数据解读、算一笔账、
讲一个机制），画布在她身后挂证据、巨字、图表、因果链。

| 档 | 谁在说话 / 画面是什么 | 产物 |
|---|---|---|
| `video_oral` | **出镜讲解人**（真人素材，或媒体中心生成的单机位口播视频）+ 画布包装 | wallstreet-explainer 渲染成片（渲染本地不花积分；没有真人素材、口播视频由媒体中心生成时按秒扣积分） |
| `video_aigc` | 生成的剧情 / 画面，无固定讲解人 | 商业内容（带货、种草、品牌广告、短剧、甲方交付） |
| `video_clip` | 没有出镜讲解人，纯代码动效 / 档案素材 | huashu-art-motion 成片 |

- **题材判据**：`video_oral` 收「有讲解人 + 要把一笔账 / 一个机制讲明白」的非带货内容。
  带货 / 种草 / 品牌广告 / 短剧 → 那是 `video_aigc`，`form` 写成 `video_oral` 时**停下报人**
  （说明按题材该改 `video_aigc`，不自改形态、不硬做）。
- **和 `video_clip` 的分界**：`video_clip` 没有讲解人全程说话；要出镜讲解人就是 `video_oral`。
  判不出来问人一句，别自己挑。
- **画幅只从 `topic.formAspect`**：`16:9` → 横屏版（1920×1080，`new_film.mjs` 不加参数）；
  `9:16` → 竖屏版（1080×1920，`new_film.mjs --vertical`，场景查 `kit/VERTICAL.md`）。
- **时长**：30–90 秒是常规；更长的完整账目长片写进 plan 理由并先问人（无人值守按 90 秒上限做）。

## 二、先判口播视频从哪来

**先读 `ops/materials/`（按 `note` 判）找真人口播视频**：单机位、不切、人出镜说话（真人拍的，
或人给过来的数字人成片）。找得到直接用，**不改原件的口播稿**（`script.json` 写她实际说的话）。

找不到（大多数情况）→ **用媒体中心生成单机位口播视频**，再把视频和口播稿交给
wallstreet-explainer 的**真人口播模式**（`references/presenter.md`、`kit/host.js`、
`host_timeline.py`、`mix.py` 把口播原声整条当人声）。

| 来源 | 判据 | plan `hostSource` |
|---|---|---|
| 用户真人口播视频 | `ops/materials/` 里有单机位讲解视频 | `material` |
| 媒体中心生成 | 没有上一条 | `generated` |

**生成口播视频的前置（缺一个就停）**：
1. `copy.md` 的 `## 口播` 已定稿（过完三道闸）—— 视频说什么由定稿说了算，不先做视频后补稿。
2. 媒体中心已连接（设置 → 生成通道）；`hamuna vc credits` 余额够；plan 已确认
   （生成口播视频按秒扣积分，是付费形态）。
3. 媒体运行时已下载（`$MEDIA_RUNTIME_HOME` / `$MEDIA_PYTHON` 非空，设置 → 媒体运行时）；
   `scripts/local.json` 的 `fonts_dir` 已配好（字体清单看 skill `README.md`）—— 缺任一样
   停下报人，**不 pip install、不 npm i、不私自下载字体**。

### 2.1 媒体中心生成单机位口播视频

1. **按句子切段**：把 `## 口播` 切成每段 **5–12 秒**（按 6 字/秒估 ≈ 30–72 字）。每段对应一个
   视频任务，段与段首尾相接不重不漏。
2. **先定「她在哪个房间里讲」（场景锚点，硬要求）**：口播不是白底证件照，**必须有贴合选题的真实生活 / 工作场景**。
   按 `topic.contentType`（老选题按题材推）在 **§2.2 体裁表**里选一间具体的房间并写进场景锚点
   （写到看得见陈设的程度，不写「室内」「演播室背景」这种空词）。
   **硬禁**：纯白色背景、无缝白棚 / 灰棚、纯绿幕 / 纯蓝幕、无任何陈设的纯色墙（模型默认爱出白底影棚，必须在 prompt 里点名「背景是一间真实布置的房间，不是纯白或纯色背景」压住它），也不要 AI 电影感幻想场景（熔炉 / 神殿 / 霓虹赛博城，见上游 `lessons.md`）。
   **给画布留挂东西的位置（头肩两侧留空）**：wallstreet-explainer 会把照片 / 价签挂在**她头两侧、肩膀以上的墙上**（见 `presenter.md`），
   所以锚点里写清「头肩两侧留空，窗户 / 书架 / 挂画避开她头部两侧与肩膀上方」，人坐 / 站在房间正中、腰部以上入画、双手可见，
   服装颜色与背景拉开对比（深木色背景配浅色上衣，浅色墙配深色上衣），**暖色自然光或台灯侧光**（不刺眼、不惨白正面平光）。
   场景锚点写好后落进 `direction.md`，每段 prompt 的**人物 / 服装 / 场景 / 机位 / 景别 / 光线**描述
   **逐字复用同一段锚点**（复制粘贴，不改写），单机位、固定机位、正对镜头、不切镜、无字幕、无水印。
   **prompt 末尾固定加画质约束句**：「背景是上述真实布置的房间（浅景深、陈设自然虚化），禁止纯白背景、无缝白棚、纯色背景墙、绿幕；画面内不出现任何字幕或文字。」
   每段生成后**抽首帧看图**（`ffmpeg -i 段.mp4 -frames:v 1 首帧.jpg`）：确认背景是该房间（不是白底 / 纯色）、头肩两侧留空、人没换脸 ——
   任何一条不符就改 prompt 重生成那一段（最多重试一次，见 `../SKILL.md` 生成失败重试规则），
   外貌 / 服装 / 房间不统一的段不要拼进 `host.mp4`。要按 `presenter.md` 用 `zoom` 跳到近景（1.15–1.2 倍）时，
   720p 原片放大容易糊：模型支持 1080P 就出 1080P（费用按 `generation-channels.md` §3.6b 先核）；只能用 720p 模型时 `zoom` 限制在 1–1.1。
3. **台词写进 prompt**：该段台词原文放引号里，明确「一字不差地说出下面这句台词」。
   生成模型是单镜、无多镜能力 —— 每段一个独立任务，不要在一段里演两个场景。
4. **模型与音轨**（先 `hamuna vc status --json` 看默认 `videoModel`，`hamuna vc models --kind video --json` 读能力，不背模型名）：
   - `agnes-video-2.5-flash`：5–12 秒（默认 12）、仅 720P、**自带 aac 立体声音轨**，1 积分/秒。
   - `doubao-seedance-2-5-260628`：5–10 秒（默认 5），**必须显式传 `generate_audio=true`**
     （单价 2→3 积分/秒），1080P 收费更高（见 `generation-channels.md` §3.6）。
   - 不管哪个模型，**每段都用 `ffprobe` 确认有音轨**；没音轨的段重生成，不许拿无声段去拼
     （`mix.py` 靠口播原声当人声，没声音整条片就哑了）。
5. **拼接**：`hamuna media concat --segment <段1.mp4> --segment <段2.mp4> … --out ops/assets/<assetId>/host.mp4`
   （宽高比必须一致、音轨统一全有，否则拼接直接拒；见 `generation-channels.md` §3.6）。
   生成产物名形如 `vc-<taskid>-NN`，下载到 `ops/assets/<assetId>/host-src/NN.mp4` 再拼。
6. **ASR 核对台词**（拼完立刻做）：
   `$MEDIA_PYTHON .claude/skills/wallstreet-explainer/scripts/host_asr_sensevoice.py ops/assets/<assetId>/host.mp4 ops/assets/<assetId>/host.asr.json`
   打印识别文本，和 `copy.md ## 口播` 逐句核对：**漏句 / 多句 / 念错数字或专有名词**就重生成
   那一段再拼；同音字（识别错、口播没说错）不算。**对不上不许往下渲。**
7. **失败与额度**：生成超时 / 无音轨 / 台词对不上 → 照 `generation-channels.md` 错误处理表，
   最多自动重试一次，之后写 `failed` + `--note` 报人。生成花了多少积分写进 `direction.md`。

### 2.2 按体裁定画面与声音（`topic.contentType`）

同一支口播，讲财经账、讲教程步骤、讲热点、讲观点，画面重点不一样。开工前读 `topic.contentType`
（老选题没有就按 `angle` / `note` 推一个，不回填台账），按下表定四样：**房间（场景锚点）、
画布主打场景族、她 vs 证据的分量、`bgmMood`**。画的货色本身固定（深蓝织物舞台 + 金数字 + 品牌色换光），
变的是「房间里挂什么、她在画面里占多重、声音什么调」—— 场景名照 `kit/README.md` 分组与 `kit/VERTICAL.md` 组件表。

| 体裁 | 房间（场景锚点） | 画布主打场景族 | 她 vs 证据 | `bgmMood` |
|---|---|---|---|---|
| `oral_explainer` 口播讲解 | 书房 / 私人办公室（木质书架与书脊、暖光台灯、桌角咖啡杯，浅景深虚化） | 数和钱 `number` `equation` `change` `chart` `bars` + 关系 `flow` `chain` | 她和画布轮换；关键数字换世界 `swap` | 沉稳有推进 |
| `news_explainer` 热点解读 | 编辑部工位 / 简约书房（背景书架 + 一台亮着的电脑屏幕虚化） | 证据 `article` `desk` `headlines` `footage` `popup` + `timeline` | 证据镜多用 `host:'window'` / `pip`，她始终在画里 | 紧凑新闻感 |
| `tutorial` 干货教程 | 书桌 / 居家工作台（笔记本、便签、台灯） | 流程 `flow` `timeline` + 证据 `device` `headlines` | 证据为主，她用 `pip` 圆窗跟讲 | 轻快明快 |
| `avoid_pitfalls` 避坑清单 | 客厅一角 / 居家（沙发、原木柜、绿植，自然窗光） | 逐条 `cards3d` `ranking` `compare` + 人 `quote` | 她为主；每坑挂一张后果图在墙上 `items` | 轻快有节奏 |
| `list_roundup` 盘点合集 | 客厅 / 书房（陈设简洁） | `ranking` `cards3d` `stats` + `quote` | 她为主，逐条挂东西 | 轻快有节奏 |
| `qa_opinion` 观点问答 | 客厅卧谈角 / 阳台（沙发、暖灯、窗） | `statement` `quote` `cards3d` + `flow` | 她为主；开头先把问题打出来 | 安静钢琴 / 温暖 |
| `vlog_story` 日常纪实 | 家里 / 厨房操作台旁 / 餐桌（窗光、生活痕迹） | 真画面 `footage` `montage` `frames` + `timeline` | 真画面优先；她在房间里讲 `host` | 温暖原声 |
| `review_compare` 测评对比 | 书房 / 工作台（桌面能摆东西） | `compare` `versus` `bars` `frames` | 对比镜头为主，两个东西并排 | 利落中性 |
| 科技 / 数码 / AI 题材 | 居家工作台或书房一角（显示器 / 机械键盘虚影、置物架、暖白环境光） | 关系 `network` `flow` `board` + 证据 `device` | 图形演关系，真画面演产品 | 现代极简电子 |
| 健康 / 运动 | 客厅或阳台一角（瑜伽垫、绿植、自然窗光） | `chain` `flow` `timeline` + `stats` | 她为主，示意图挂墙 | 清爽轻快 |
| 历史 / 文化 / 书评 | 书房（旧书、暖光、地图 / 宣纸） | `timeline` `map` `profile` `article` | 证据 + 时间线为主 | 沉稳弦乐 / 纪录片感 |

（`drama_skit` / `product_seeding` 是商业体裁，走 `video_aigc`，不是这一档。）

**竖屏（9:16，vpro）按体裁选组件**（`kit/VERTICAL.md` 组件表；新片默认 `vp-` 组件，一组件一两次、
相邻两镜进场不重复；默认一个主色取自口播画面 + 3 伴色，`pick_accent.py` 抽色，不默认金色）：

| 体裁 | 主打组件 |
|---|---|
| 口播讲解 | `vp-words`（重音词）、`vp-chain`（因果）、`vp-verdict`（结论，只用一次） |
| 热点解读 | `vp-newspile`、`vp-paper`（原文刷黄）、`vp-quote` / `vp-person` |
| 避坑清单 | `vp-list`（`mark:'no'`）、`vp-versus`、`vp-verdict` |
| 盘点合集 | `vp-rank`、`vp-number`、`vp-list` |
| 测评对比 | `vp-versus`、`vp-bars`、`vp-share` |
| 教程 | `vp-list`（`mark:'ok'`）、`vp-timeline`、`vp-photo` |
| 日常纪实 | `vp-photo`、`vp-timeline`、`vp-words` |
| 观点问答 | `vp-ask`、`vp-verdict`、`vp-quote` |

**节奏**（`references/presenter.md` + skill 镜头表规矩）：开头 4 秒只做一件事（把最反常的那个数 / 词
砸出来，不是片名）；一段最多一种大动作；她的样子只在段落门上换；音效约 30 个 / 分钟、撞击全片 ≤2–3 次；
`bgmMood` 从表里取，写进 plan 给发布 / 混音用。画面素材要真 —— 图形只演钱和关系；镜头的场景族与她的
出镜比例照本节表排，顺序照 `content-formats.md` 的体裁骨架（画面把骨架里每句话翻成「她 + 一个画面事件」）。

## 三、交给 wallstreet-explainer（真人口播模式）

```bash
S=.claude/skills/wallstreet-explainer
A=ops/assets/<assetId>
W=$A/film
```

先读 skill 的三份：`references/presenter.md`（先读）、`references/rules.md`、
`kit/README.md`（竖屏读 `kit/VERTICAL.md`），再读 `references/thinking.md` 与 `references/motion.md`；
写文字动效 / 自定义场景读 `references/text-effects.md`，写导演表前看 `references/paired-examples.md`（好坏成对样例 + 每镜候选与淘汰理由）与 `references/grammar.md`（交接三问 + 对象过渡）。

1. **建片子目录**：`node "$S/scripts/new_film.mjs" "$W"`（9:16 加 `--vertical`）。
   目录不许非空（已存在就 `--sync` 只更新 `lib/`，或换 `$W`）。
2. **口播源就位**：
   - `material`：把用户那条视频拷进 `$W/host.mp4`（原件留在 `ops/materials/`，不移动）。
   - `generated`：`$A/host.mp4` 拷进 `$W/host.mp4`。
3. **按原片帧率抽帧**（不要硬抽 30fps：24fps 口播抽 30 会每 5 帧重复一帧，人一动就卡）：
   ```bash
   ffprobe -v error -select_streams v:0 -show_entries stream=r_frame_rate -of csv=p=0 "$W/host.mp4"
   ffmpeg -v error -y -i "$W/host.mp4" -vf scale=1920:1080 "$W/assets/clips/host/%04d.jpg"   # 竖屏 scale=1080:1920
   ```
   帧数写进 `$W/assets/clips/counts.json` 的 `"host": <帧数>`（不登记会取到不存在的帧）。
4. **逐帧抠像（按镜头表决定）**：
   - **不需要抠像**：`scene:'host'` 全屏（含 `zoom` 景别跳）、任何场景的 `host:'pip'` / `host:'window'` —— 讲解人就在她自己的房间里讲。
     **`generated` 镜头表应以 `scene:'host'` 为地面**（`presenter.md`：全屏在房间占 31–60%），别整条片只放圆窗让人看不清场景。
   - **需要抠像**：`items`（照片 / 价签挂墙，头发要压在前面，`roomHTML` 有 `mid` 就叠 `assets/cut/host/`）与 `swap`（身后换世界，要 `box.json`）。
     要排这两种，必须先跑 `matte.py`（要 `onnxruntime` + `~/.rembg/models/<名>/<名>.onnx`）→ `matte_clean.py`；
     环境缺 onnxruntime / 抠像模型 → **不排 `items` / `swap`**（改用 `scene:'host'` + 真房间、`pip` / `window` 承载证据），或在镜头表必须靠它们时再停下报人补模型，**不硬排不带抠像的 items/swap**（人会挡住照片、swap 不换底）。
5. **写 `$W/script.json`**：`lines` 写她**实际说的话**，逐字取自 `copy.md ## 口播`（一句一个 id，
   字幕就用这份；`title` / `bite` 写法看 `scripts/temp_voice.py` 开头或 skill `SKILL.md`）。
6. **ASR 与逐字对齐**（用媒体运行时自带的 SenseVoice，不走 faster-whisper）：
   ```bash
   $MEDIA_PYTHON "$S/scripts/host_asr_sensevoice.py" "$W/host.mp4" "$W/asr.json"
   $MEDIA_PYTHON "$S/scripts/host_timeline.py" "$W/host.mp4" "$W/script.json" "$W/timeline.json" --asr "$W/asr.json"
   ```
   打印「对上 N%」**低于 80% = `script.json` 与口播不一致** → 停下核对 `copy.md` / 重新生成
   口播视频，**不许硬渲**。
7. **写 `$W/film.js`**：`FB.init → KIT.use → await KIT_HOST.use(K,{faceY: 讲解人脸中心在原片里的 y})
   → K.film([...])`。每一镜写 `says`，时刻挂在字上（`'@s01:黄金'`）不写死秒数；开头 0.5 秒内开口、
   第一帧就有东西。画面素材要真（新闻原文截图、官方画面、当事人实拍），图形只演钱和关系；
   `kit/assets/ph/` 的占位图正式片一张都不能留。每一镜的场景族与她的出镜比例照 §2.2 体裁表排；
   每一镜「手法」先列 2–3 个候选再写选中 / 淘汰理由
   （`references/paired-examples.md`）；文字出现 / 换词按 `references/text-effects.md`，对象交接按
   `references/grammar.md`（三问：旧对象退到哪、谁接管、什么留下）。
8. **自检与 720p**：
   ```bash
   node "$S/scripts/render.mjs" --dir "$W" --check        # 有错误不许往下走；提醒要么改要么能说出为什么不改
   node "$S/scripts/render.mjs" --dir "$W" --sheet        # 自己先看过 sheet.png
   node "$S/scripts/render.mjs" --dir "$W" --video --h 720
   ```
   `--check` 报错不交付；修好重跑。720p 抽帧和 `examples/ai-burn-money/frames_1fps.jpg`
   并排比过再往下（skill 五条硬规矩第 5 条）。再照 `references/review.md` 查：成对样例三问；动作连续帧
   中间态（交接帧、文字五个时刻、过冲、退成背景是否还读得清）；音效全片次数（撞击 ≤2–3 次、同一刻
   只留一声、读稳处静音）；推近读稳窗口（到位停 0.85–1.65 秒）；同载体交接接缝没有空帧。
9. **音效与混音**（口播原声整条当人声，`mix.py` 认 `timeline.host`）：
   ```bash
   $MEDIA_PYTHON "$S/scripts/sfx_synth.py" "$S/library/sfx/synth"   # 一次就行
   # 写 $W/sfx.json：配乐 + 音效卡在换样子的地方（见 references/presenter.md「声音」）
   $MEDIA_PYTHON "$S/scripts/mix.py" "$W" --check                   # 量各段响度；开头太轻钩子就弱
   ```
10. **成片 1080p 只渲一次 + 合成音轨**：
    ```bash
    node "$S/scripts/render.mjs" --dir "$W" --video --h 1080
    $MEDIA_PYTHON "$S/scripts/mix.py" "$W"
    ffmpeg -v error -y -i "$W/out/visual_1080.mp4" -i "$W/mix_master.wav" \
      -c:v copy -c:a aac -b:a 192k "$A/final.mp4"
    ffprobe -v error -show_entries format=duration:stream=codec_type,width,height -of json "$A/final.mp4"
    ```
    产物 `ops/assets/<assetId>/final.mp4`，台账 `--video` 指向它；`final.mp4` 的分辨率与
    `topic.formAspect` 一致，时长和 `timeline.json` 的 `duration` 一致。
11. **审阅副本**：把 `final.mp4` 拷到 `ops/assets/<assetId>/review/` 并带中文命名（重新交付时
    旧版加 `旧_` 前缀），交付说明写清这版改了什么、哪些量过、哪些要用户自己听或看。

## 四、闸门对齐到 Sino

| wallstreet-explainer 站 | Sino 对应 | 说明 |
|---|---|---|
| 站 1 文案 | `copy.md ## 口播` + 三道闸 | 口播定稿**先于**口播视频生成；`script.json` 的 `lines` 逐字取自它 |
| 站 2 导演表 | plan `scenes[]` | `{durationSec, onScreenText?, narration?, materialRef?}`；`narration` 顺序拼接 = `## 口播`；每镜先列 2–3 个候选手法并写选中 / 淘汰理由（`paired-examples.md` 选型留痕），过动手前自查三问 |
| 站 4 时间线 | `host_timeline.py --asr` | 对齐 <80% 停下；口播的 t 就是片子的 t |
| 站 6 全片 720p | `render.mjs --check / --sheet / --video --h 720` | `--check` 有错误不出片；`--sheet` 自己先看；照 `review.md` 查连续帧中间态、文字五个时刻、音效次数、读稳窗口、交接接缝 |
| 站 7 成片 | `render.mjs --video --h 1080` + `mix.py` + mux | 1080p 只渲一次；产物 `final.mp4` |

- plan 的 `steps`：`script`（口播全文，逐字 = `copy.md ## 口播`）、`scenes[]`（可空元素，≥1）、
  `hostSource`（`'material'` | `'generated'`）、`styleRationale`（按 `topic.contentType` 选了什么房间 /
  场景族 / 她在画面的分量、淘汰了哪个候选）、
  `bgmMood?`（照 §2.2 体裁表的调子写）、`estimatedDurationSec`。验证走 `verify-copy-sync.mjs`（与 `video_clip` 同口径）。
- 英文 / 日文口播：`host_timeline.py` 的 `PUN` 与对齐按上游默认中文；非中文口播先做 5 秒小样验对齐，
  对不上停下报人。

## 五、花钱、边界与不要做

- **渲染不花积分**（本地 Playwright + ffmpeg）；**生成口播视频花积分**（按秒，`hamuna vc credits`）。
  `hostSource: 'material'` 时不走媒体中心生成视频（只可能为配图 / 封面走图片 `hamuna vc`）。
- **不伪造真人出镜**：media 来源只能是人给的真实口播视频；generated 来源必须明确是媒体中心
  生成的单机位口播（plan / `direction.md` 写明 `generated`），不许把生成视频说成真人实拍。
  头像侵权、名人拟声、未经授权的人脸参考图 —— 一律不做，停下报人。
- **不私自替换通道**：找不到 `$MEDIA_PYTHON`、缺字体、缺 playwright-core、缺 ASR 模型 →
  停下报人「去 设置 → 媒体运行时 下载」，不 pip install、不 npm i、不用系统 python 顶替、
  不换回 `video_aigc` / `video_clip`。
- **不跳过 `--check` / `--sheet` / ASR 对齐**：「看着差不多就渲」不算数；`--check` 有错误、
  对齐 <80%、有空白画面提醒未处理 → 不交片。
- **正式片不留占位图**：`kit/assets/ph/` 的占位图、`examples/` 的构图 / 角色只能读写法，不许原样进成片。
- **`gen_prop.sh`（本机 codex 生图额度）与 `footage.py get`（下载外部素材）** 先得用户许可；
  无人值守轮次停 `draft` 报人。`snap_news.mjs` 截新闻原文页遇到验证码就停下，不硬截。
- **版权素材**：新闻截图保留出处，用户给的真实素材按授权范围用；交片说明里标出哪些是版权素材。
