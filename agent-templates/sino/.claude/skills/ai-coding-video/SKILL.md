---
name: ai-coding-video
description: 用代码逐帧做视频（Coding Video）的风格库与方法：上百种纯代码可实现的视觉风格（C 类，标题材和技术：Canvas 2D、WebGL、SVG、Three.js、p5.js、Manim、Remotion 等），以及用真实素材（T 类：录像、录屏、照片、数据）和 AI 生成素材（G 类：生图、生视频、语音合成）由代码剪辑合成的做法，按内容类型分（科普、口播、带货、宣传片、短剧、MV、新闻、纪录片、教程、旅行、体育、儿童绘本）；每种一句可复制的风格提示词；选风格的索引；提示词写法、素材的来源和处理、配乐与旁白指南；以及两条线：风格演示（选样式 → 出样片 → 沉淀成风格包）和完整出片（定内容 → 分段、分镜与样式 → 逐字稿 → 用户确认 → 典型样片 → 整片）。给视频定风格、写风格提示词、让 AI 写渲染代码出片、用素材做视频、问“有哪些风格 / 哪种适合 X”、配声音时使用。内容策划用 ai-content-planner。
version: 0.53.0
display_name: AI Coding Video 风格库
display_name_en: AI Coding Video
description_en: "A style library for videos made frame by frame in code: a hundred-plus styles that pure code can render (class C, tagged by topic and tech: Canvas 2D, WebGL, SVG, Three.js, p5.js, Manim, Remotion and more), plus ways to cut real material (class T: footage, screen recordings, photos, data) and AI-generated material (class G: images, video clips, speech) into a film with code, sorted by content type (explainers, talking heads, product ads, brand films, short dramas, music videos, news, documentaries, tutorials, travel, sports, picture books); a copy-ready style prompt for each; lookup indexes; guides to prompts, sourcing and preparing material, music and narration; and two tracks: a style demo (pick a look, make a sample clip, turn it into a reusable style pack) and a full film (content, storyboard and looks, script, user sign-off, a typical segment with narration, the whole film)."
---

# AI Coding Video：用代码做视频的风格库

内容和维护方法见 [README.md](README.md)。这份文件只讲 AI 助手怎么查、怎么用。

## 什么时候用

先分清用户要哪条线，拿不准就问：

- **风格演示**：用户要「看看效果、挑风格、定一套风格」——给视频定风格、问“有哪些风格 / 哪种风格适合 X”、要一句风格描述去写提示词或渲染代码、想先看某种风格在自己项目里的效果（出样片）、想把选中的风格固定下来（做风格包）。走下面「两条线」的风格演示。
- **完整出片**：用户说要「做一支 X 分钟的片子」。走完整出片，读 [film.md](film.md)。
  - 项目里有 `plans/<短名>/content.md`，格式行 `格式：ai-content-planner/5`（或 `plan.md` 写着 `/4`、`/3`、旧的 `/2`）、状态「已交接」，总则（格式 4：形式）的「输出形式和规格」是视频 → 第 1 步照 [storyboard.md](storyboard.md) 接策划（格式 5 只读 `content.md`，不读 `plan.md`；格式 1 的先请用户用策划转成格式 5）。
  - 内容还没定（只有想法，资料没整理，主线和段落没定）→ 装了 [ai-content-planner](https://github.com/Chans-gh/AI-content-planner) 的可以先用它做策划，再回来；没装的不用装，照 `film.md` 第 1 步和用户一起把内容定下来。本 Skill 不要求有 `plan.md`。
  - 项目里已有风格包，或用户已在 `~/aicv-my-styles/` 保存过个人风格包（先查 `~/aicv-my-styles/README.md` 或跑 `python3 new_pack.py --list`）的，优先列在最前面直接复用，不用重新选。

两条线都会用到：

- 用户手上有录像、录屏、照片、数据，或者要用 AI 生图、生视频、语音合成做素材，想由代码剪成片子。
- 要给视频挑配乐、音效或中文旁白音色。

## 两条线

```
风格演示：0 级 选样式 → 1 级 出样片（3–5 秒） → 2 级 风格包（轻量起步 → 按需扩充）
完整出片：定内容 → 分段、分镜与样式 → 逐字稿 → 用户确认 → 典型样片（含配音） → 渲染整片
```

两条线衔接支持两种路径：
- **先出包再出片**：选样式 → 定 1 个分化方向 → 出轻量风格包（1 套配置、最小骨架 + 4–8 核心部件）验收 → 进完整出片并边做边按需补部件；
- **先出片后抽包**：单支片子或多样式混搭，直接进完整出片（用 `unify` 统住全片、靠典型样片验收），确认要长期做系列后再把跑通的镜头抽成风格包。

**C 类主风格混入 T / G 素材**分两级（详述见 [film.md](film.md#hybrid-l1-l2) 与 [making.md](making.md#media-slots)）：**L1 风格内嵌**（约 80%，留在 C 主包内通过插件式 `media_slots.js` 装入实拍/AI 素材，100% 沿用主包外壳）；**L2 技法客串**（约 20%，或「闭环」风格确需放素材时，分镜直接写 `ref: "T-xxx"` / `"G-xxx"` 借专属技法，色板/字体/字幕服从 `unify`）。

每一步都要用户点头才往下；停在哪一步都行。两条线查风格的方法相同（见「怎么查」）。

词的意思：库里的条目叫**风格**（编号 `C-013` 这样）；**样式**是一段或一支片子实际用的东西——一个或几个风格编号（或一个风格包），加技术路线和素材类型；**风格包**是通过的风格做成的可复用代码和风格说明；**样片**是风格演示里 3–5 秒的片段；**典型样片**是完整出片开工前先做的 1–2 段，带配音；**全片统一**是一支片子所有段共用的一层：色板、字体、字幕、转场、配乐、旁白音色。

完整出片里片子分两级，名字不混用：

| 词 | 指什么 | 在哪 |
|---|---|---|
| **段** | 按内容分的一块，一般 10–60 秒，讲框架里的一段；一段一个场景文件 | 分镜脚本 `segments` 的一项，段号 `P1` |
| **分镜**（也叫**镜头**） | 段里的一个画面，从这一刀到下一刀；一段可以有好几个 | 每段 `shots` 的一项，分镜号「段序号-分镜序号」（`2-4` 是第 2 段第 4 个） |
| **分镜脚本** | `storyboard.json` 整份：需求、全片统一、每段和段里的分镜 | `videos/<短名>/storyboard.json` |
| **段落表**、**分镜表** | 检查脚本打印给用户确认的两张表：一段一行；一个分镜一行 | `check_storyboard.py --table` |

不说「一段分镜」「分镜 10 段」：说「10 段」「48 个分镜」。风格包的完整演示片没有段，一行就是一个分镜（[making.md「2 级：风格包」](making.md)）。

### 风格演示

| 级别 | 做什么 | 产出 | 什么时候 |
|---|---|---|---|
| 0 级：选样式 | 还没定风格时先看 `~/aicv-my-styles/`，再在本库选 2–3 个候选；**已选定样式时，用三档可改边界与口语翻译表帮用户定清 1 个分化方向（每轮 ≤5 项，记进 `CHANGES.md`）** | 候选样式：风格编号 + 技术路线 + 素材类型，或已定样式的 1 个分化方向与改动清单 | 用户还没定风格，或已选样式待定分化方向 |
| 1 级：出样片 | 把候选套上品牌色、字体和真实内容跑 3–5 秒（已选定 1 个样式时只做这 1 个；分化方向拿不准时用 `batch.py --vs` 出 1 张左右单帧对比图先拍板） | 横屏 16:9 和竖屏 9:16 各一段样片 + 抽帧拼图（或单帧左右对比图） | 项目要换风格、加风格，或锁死分化方向时 |
| 2 级：风格包 | 用 `new_pack.py` 从**轻量起步包**做起（选定的 **1 套**配置，不盲出 A/B/C 三套；最小骨架 + 4–8 核心部件；代码留切换参数口子），验收后可 `--save` 存进 `~/aicv-my-styles/` 跨项目复用；多样式混搭用 1 个主包 + 局部样式客串 | 可复用的代码模块 + `STYLE.md` + `CHANGES.md` + 轻量验证片（或首片典型样片） | 1 级通过以后（先出包），或首片验收通过以后（先出片后抽包） |

1 级样片之前先确认这条技术路径在用户项目里跑得通（有没有浏览器、GPU、Python 环境等）。做法见 `making.md`。

### 完整出片

六步和 `storyboard.json`（分镜脚本，含全片统一 `unify`、每段的样式 `uses` 和可选的分镜 `shots`）、`script.json`（逐字稿）的格式、事实的规矩、检查脚本都在 [film.md](film.md)；有策划时第 1 步另读 [storyboard.md](storyboard.md)。

## 怎么查（按顺序，不要一上来读全部）

1. **不知道用哪种，或用户给了一份材料** → 有材料的（简历、菜单、官网网址、录像……）先查 `index.md` 开头的「按手上的材料找样片」，对上了就把这种材料能做成的几种视频列给用户挑（用户已经说清想要哪种就直接用那支），动手前确认表里写的那一点。用户一次给了几样材料（产品照片加价目表加好评）的，合起来做一支，不拆成几支。**只说了要做哪类片子、没说手上有什么**的，查同一份 `index.md` 的「按想做的片子备材料」：先问「最少要有」的那一样，再问「有了更好」的有没有，缺的照「没有怎么办」办，不编。没对上再分清三类：画面全部由代码算出（C 类）、用真实素材（T 类）、用 AI 生成素材（G 类）。用户说了要做哪种视频（口播、带货、MV、新闻……）就先查 `index.md` 的「按内容类型」表，T、G 两列对照着给；要纯代码的，在其余索引表（题材、业务用途、受众、情绪、平台与格式、制作条件）里各找对应的一行，几张表里重复出现的是首选。若要**以 C 类为主并局部穿插真实/AI 素材**，先查 [index.md「C 类为主 + 穿插真实/AI 素材」](index.md#c-hybrid-media) 或 `data/styles.json` 的 `media_fit`（优先选 `原生`，`条件` 须受控融合，`闭环` 禁止开媒体槽）。给用户 2–3 个候选并说明理由。
2. **已知风格名或编号** → 在 `index.md` 的「风格目录」里找到编号（如 `C-013`、`T-007`），打开对应的 `styles/*.md`（C 类按技术分文件，T 类在 `styles/footage.md`，G 类在 `styles/generated.md`），按锚点 `#C-013` 定位条目。用户按介绍页的分类说（「介绍页 05 类里的」「知识科普那一类」）→ 在 `data/by-use.json` 里按类型的 `id` 或 `name` 找，`samples` 就是那一类的样片编号；页面上的通俗名写在 `show_name`。
3. **要写完整提示词或渲染代码** → 读 `prompting.md`：8 个控制要点、通用模板、制作路径、示例、常见翻车与对策。
4. **要按技术筛选**（例如“只用 SVG”“要 Three.js 的”）→ 读 `tags.md` 和 `data/styles.json`，每条有 `id / name / theme / media_fit / media_family / content_type / materials / fit / prompt / layer / suggested / verified / render_code / pack / refs`（C 类有 `theme`、`media_fit`、`media_family`，T、G 类有 `content_type` 和 `materials`）。
5. **要配声音** → 读 `sound.md`：先按题材定配乐和音效，再按用途挑旁白音色。
6. **要用素材（T 类、G 类）** → 读 `materials.md`：素材从哪来、许可怎么查、怎么生成、怎么统一处理再交给代码、C 类主风格混入 T / G 素材的融合公式、声音怎么配。
7. **要出样片（1 级）或做风格包（2 级）** → 读 `making.md`：动手前的检查、样片写法和自检、风格包的两种路径（先出包 / 先出片）、样式分化与切换维度、轻量起步与完整部件目录、六条做法和 STYLE.md 写什么。
8. **要写渲染代码** → 先看本 Skill 自带的代码：`samples/API.md`（样片骨架和函数速查）、`samples/<编号>/`（每个已验证风格的 `scene.js`、`sound.py`）、`packs/<名字>/`（风格包）。条目「样片代码」「风格包」链接文字里的路径就是它在本 Skill 目录里的位置，不用联网去 GitHub 取。

## 取用规则

- 条目里 `text` 代码块就是那句风格提示词，原样使用，再按 `prompting.md` 的模板补上主题、规格、声音和流程。
- 「技术（已验证）」表示本库仓库里有能跑出样片的代码；「技术（建议）」只是推荐写法，没验证过，向用户说明时要分清。
- 只写风格名会退化成通用扁平风：必须带 3–5 个标志元素、禁止项和参考作品。
- 参考作品只学构图、节奏、配色逻辑，不照搬角色、Logo、音乐。名字带作品或作者的「致敬风格」（如 C-187 吉卜力式）也一样：只学画法，角色、场景、标志、台词全部原创。
- 提示词只定方向，同一句话每次出来的画面不会一模一样。要复现同一个效果，用「技术（已验证）」条目的样片代码改，不要只靠提示词，也不要从零重新设计：先把 `samples/<编号>/` 拷到用户项目里跑通，再换内容（做法见 `making.md`「1 级：样片」）。有「风格包」的直接用包。
- 样片代码给的是**管线和画法**，不是内容：出片管线（`lib.js`、`synth.py`、`batch.py`）照用；镂空、光影、纹理这类画法可以借；样片里的角色、构图、配色、文字不能原样搬进用户的片子，换成用户自己的题材和品牌。
- 案例里的工具链、费用、用时是原作者自述，未经核实，不要当成保证向用户承诺。
- C 类画面全部由代码算出，不用任何素材。写实人脸、真人口播这类效果纯代码做不到，改走 T 类（用户自己的素材）或 G 类（AI 生成素材），并告诉用户要准备什么。
- T 类只用用户确认有权用的素材，或公共领域、开放许可的素材，出处和许可逐份记下；G 类可以用任何一家生图、生视频、语音合成服务，按 [materials.md「配置生成服务」](materials.md#配置生成服务) 配好；哪一类没配置，先告诉用户要配什么，不需要生成的部分照常做；不生成真实人物。克隆声音本 Skill 不做，见 [sound.md「完整出片的配音流程」](sound.md#完整出片的配音流程)。

## 改内容

新增或修改风格的步骤见 [README.md](README.md) 的「维护」。改完必须运行并通过：

```bash
python3 scripts/build_index.py          # 由 styles/*.md 生成 data/styles.json 和 index.md 的风格目录、材料表
python3 scripts/build_index.py --check  # 编号、标签、图片、链接、目录一致性
```

编号只增不改；`data/styles.json`、风格目录和材料表是生成物，不要手改。
