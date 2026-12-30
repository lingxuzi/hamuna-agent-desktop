# AI Coding Video 风格库

用代码逐帧做视频时，选风格、写风格提示词、配声音用的资料库。画面可以全部由代码算出（C 类），也可以由代码剪辑真实素材（T 类）或 AI 生成的素材（G 类）。每种风格有一句可直接复制的风格提示词和适合的场景；C 类标题材和技术，T、G 类标内容类型和用到的素材。已经做过样片的，还配有样片和能复现它的代码。

给 AI 助手用时见 [SKILL.md](SKILL.md)。

## 里面有什么

| 路径 | 内容 |
|---|---|
| [`index.md`](index.md) | 风格目录（C 类按题材，T、G 类按内容类型）+ 按手上的材料找样片 + 选风格索引表（题材、业务用途、受众、情绪、平台与格式、制作条件） |
| [`styles/`](styles/) | 风格条目。C 类按「画在哪」分文件：Canvas 2D、WebGL、SVG 与 HTML/CSS、终端字符、外部程序、视频框架；T 类在 `footage.md`，G 类在 `generated.md` |
| [`tags.md`](tags.md) | 技术标签体系：7 层标签各是什么、怎么标 |
| [`prompting.md`](prompting.md) | 提示词怎么写（8 个要点 + 通用模板）、制作路径、示例、常见翻车与对策 |
| [`materials.md`](materials.md) | 用素材做视频（T 类、G 类）：素材从哪来、许可、生成、统一处理、声音 |
| [`sound.md`](sound.md) | 配乐与音效按题材匹配；Kokoro-82M v1.1-zh 的 100 个中文音色和选音色建议、调用代码 |
| [`making.md`](making.md) | 出样片（1 级）和做风格包（2 级）：动手前的检查、样片写法和自检、风格包的两种路径、样式分化维度与三档可改边界、单帧对比、轻量起步与完整部件目录、跨项目复用 |
| [`film.md`](film.md) | 完整出片的六步（定内容 → 分段、分镜与样式 → 逐字稿 → 用户确认 → 典型样片 → 渲染整片），分镜脚本 `storyboard.json`（段和段里的分镜）和逐字稿 `script.json` 的格式、事实的规矩 |
| [`storyboard.md`](storyboard.md) | 接内容策划（[ai-content-planner](https://github.com/Chans-gh/AI-content-planner)，交接格式 5，也认 4、3、2）：认格式和状态、读 `content.md`（总则、红线、约束、每段的念什么、看什么、信息）、按风格包的查表定样式、`seg`、`say`、`view`、`part`、`ref`、`rule` 怎么填、冲突时的六级和字数、怎么写下游回报 |
| [`samples/`](samples/)、[`packs/`](packs/) | 已验证风格的样片代码和出片工具、风格包代码（从本仓库根目录的 `samples/`、`packs/` 同步来，生成物，不要手改） |
| [`sources.md`](sources.md) | 风格条目的来源，以及可以直接安装的其他风格库 |
| [`legacy-ids.md`](legacy-ids.md) | 旧编号对照 |
| [`CHANGELOG.md`](CHANGELOG.md) | 更新记录 |
| [`images/`](images/) | 样片缩略图，文件名 = 风格编号（只有做过样片的风格才有） |
| [`data/styles.json`](data/styles.json) | 所有风格的机器可读索引（生成物，不要手改） |
| [`data/by-material.json`](data/by-material.json) | 「按手上的材料找样片」的正本：每种材料能做成的几种视频（`want`）、各看哪支样片、一句指令（`say`），以及动手前要确认的事（中英）；一支只放一处；`index.md` 的表和介绍页都从它生成 |
| [`data/by-use.json`](data/by-use.json) | 介绍页「样片查看」按用途分类的正本：6 组 17 类，每支有样片的风格正好归一类，先后就是页面的先后。`show_name`、`en_show_name` 是页面上的通俗名（名字带技术词的才写），`show_fit` 是页面上的「适合」（原文带技术词的才写），`en_fit` 是英文的「适合」。每类的 `prep` 写做这类片子先准备什么：最少要有（`need`）、有了更好（`plus`）、没有怎么办（`lack`）、几样一起给可以这么说（`say`）、常用的材料（`mats`，填 `by-material.json` 的 `key`），`index.md`「按想做的片子备材料」的表和介绍页都从它生成 |
| [`data/tags.json`](data/tags.json) | 技术标签、题材、内容类型、素材种类的合法取值 |
| [`scripts/build_index.py`](scripts/build_index.py) | 生成 `styles.json`、风格目录和材料表，并做完整性自检 |
| [`scripts/check_storyboard.py`](scripts/check_storyboard.py) | 完整出片的通用检查：分镜脚本和逐字稿对得上、样式、分镜、全片统一、事实的出处；`--ready` 查用户确认过了，`--table` 打印段落表和分镜表，见 [film.md「检查」](film.md#检查) |
| [`scripts/check_plan.py`](scripts/check_plan.py) | 接策划时的检查：认交接格式和状态，查分镜脚本、逐字稿的段号和事实编号，格式 3 起另查约束 `rule`、素材能不能送生成、说法和形式，格式 4 再查画面认领（`view`）、制作条件和原句，格式 5（`scripts/plan5.py`）再查 `say`、红线、信息去向、版式查表、下游回报，带 `--timing` 查配音后的时间，通用的部分调 `check_storyboard.py`；离线测试在 `scripts/tests/`（`python3 -m unittest discover -s scripts/tests`），`build_index.py --check` 一并跑 |

## 分类与编号

- **C 类：纯代码。** 画面全部由代码算出，不用任何素材，编号 `C-001` 起，按题材分。
- **T 类：真实素材。** 录像（含口播）、录屏、照片、数据（表格、地图、卫星图、点云）、三维模型，由代码剪辑合成，编号 `T-001` 起。本库样片用公共领域、CC0 或 CC BY（画面里署名）的素材，数据可以是自编的虚构数据，在素材清单里写明。
- **G 类：AI 生成素材。** 生图、生视频、语音合成，也可以搭配 T 类的公开素材（如 CC0 三维模型），由代码剪辑合成，编号 `G-001` 起。

T 类、G 类按内容类型分（用户要做哪种视频），两类共用 `data/tags.json` 的 `content_types`；每个条目标出用到的素材种类。

编号只增不改，和放在哪个文件无关。

## 怎么用

分两条线，每一步都要用户点头才往下：

| 线 | 步骤 | 读哪份 |
|---|---|---|
| 风格演示 | 0 级 选样式 → 1 级 出样片（通常 3–5 秒，官方多镜头样片可到 10 秒） → 2 级 风格包 | 下面 1–6、[`making.md`](making.md) |
| 完整出片 | 定内容 → 分段、分镜与样式 → 逐字稿 → 用户确认 → 典型样片（含配音） → 渲染整片 | [`film.md`](film.md)；有策划时另读 [`storyboard.md`](storyboard.md) |

1. **不知道用哪种**：手上已经有材料（简历、菜单、官网、录像……）的，先看 [`index.md`](index.md) 的「按手上的材料找样片」；知道要做哪种视频（口播、带货、MV……）就看 [`index.md`](index.md) 的「按内容类型」表；要纯代码的，在其余索引表里各找对应的一行，几张表里重复出现的风格就是首选。
2. **已经知道风格名**：在 [`index.md`](index.md) 的「风格目录」里点名字，跳到条目。
3. **取提示词**：复制条目里的那句风格提示词，填进 [`prompting.md`](prompting.md) 的通用模板；按条目的技术标签选制作路径。
4. **配声音**：先在 [`sound.md`](sound.md) 按题材定配乐，再按用途挑旁白音色。
5. **用素材**：按 [`materials.md`](materials.md) 找素材、查许可、生成和处理。
6. **出样片、做风格包**：按 [`making.md`](making.md)；有「样片代码」「风格包」的条目，先把本 Skill 里的 `samples/<编号>/` 或 `packs/<名字>/` 拷进项目跑通，再改。

## 使用须知

- 风格提示词是起点，不是保证。只写风格名常常退化成通用扁平风，写法见 [`prompting.md`](prompting.md)。
- 「技术（已验证）」才有样片和代码；「技术（建议）」是推荐写法，没有验证过。
- 参考链接里案例的制作方式（工具链、费用、用时）多为作者自述，未经独立核实。
- 风格提示词是整理者用自己的话写的，来源见 [`sources.md`](sources.md)；本库不收录任何来源的图片，缩略图都由本仓库的代码渲染（T 类样片里的公共领域素材也经本仓库的代码合成）。

## 维护：新增一种风格

1. 按「画在哪」选好 `styles/` 里的文件，在末尾追加一个条目，编号接着本类现有最大编号往后排（不要改旧编号）：

   ````markdown
   <a id="C-106"></a>

   ## C-106 风格名

   ```text
   用【风格名】风格：……一句可直接复制的风格提示词……
   ```

   - 题材：手绘与绘画
   - 适合：场景 A、场景 B、场景 C
   - 技术（建议）：Canvas 2D · p5.js
   - 参考：[链接文字](https://…) · [链接文字](https://…)
   ````

   题材和技术标签只能用 [`data/tags.json`](data/tags.json) 里有的；要加新标签，先在 `tags.json` 登记（标签不是英文的，在 `tags_en` 里配上英文名）。

   T 类、G 类的条目不写「题材」，改写「内容类型」和「素材」（素材之间用 ` · ` 隔开），取值同样在 `tags.json`：

   ```markdown
   - 内容类型：新闻资讯解说
   - 素材：照片 · 数据
   ```

   有样片的 T、G 类条目，`--check` 还会核对 `samples/<编号>/assets.json`：每份素材有出处和许可（生成的有模型和提示词），文件都在，合计不超过 20 MB（`meta.json` 声明 `extended` 的加长样片 80 MB），「素材」和实际用到的一致。

2. 做了样片的条目，标题下面的缩略图和「技术（已验证）」「样片代码」两行（做了风格包的再加「风格包」一行）由 `samples/tools/mark.py` 写，不用手写。缩略图存成 `images/<编号>.jpg`（JPEG，宽 640 以内，100 KB 以内），必须由本仓库的代码渲染。样片和风格包的代码在仓库里 Skill 文件夹之外，所以写成 GitHub 链接，Skill 单独装进别的项目也能点开；仓库地址只在 `scripts/build_index.py` 的 `CODE_BASE` 里改。

3. 需要的话，把它补进 [`index.md`](index.md) 的索引表；适合某种现成材料的，补进 [`data/by-material.json`](data/by-material.json)（`index.md` 的材料表由它生成，不手改）。新加了一种材料的，把它的 `key` 写进 `data/by-use.json` 里对应类的 `prep.mats`，漏了 `--check` 报错。
   做了样片的，还要在 [`data/by-use.json`](data/by-use.json) 里归类：按「这条片子拿去干什么」选 17 类里最合适的一类，在 `samples` 里加一行 `{ "id": "C-220", "en_fit": "…" }`（`en_fit` 是「适合」的英文短句）；名字里有技术词的，再加通俗名 `show_name`、`en_show_name`。每支只归一类，漏了 `--check` 报错。类型编号 `01`–`17` 只增不改。
4. 改文件标题里的「（N 种）」，在 [`CHANGELOG.md`](CHANGELOG.md) 记一行。
5. 运行自检，通过后再提交：

   ```bash
   python3 scripts/build_index.py
   python3 scripts/build_index.py --check
   ```

## 维护：版本号

版本号以 `SKILL.md` 开头的 `version` 为准（WorkBuddy 上传时要求有这一项）。改版本时，同步改 `skills/.claude-plugin/plugin.json` 和 `skills/.codex-plugin/plugin.json` 里的 `version`，`--check` 会核对三处是否一致。

发版：版本号加一档、在 [`CHANGELOG.md`](CHANGELOG.md) 那一行开头写上「<版本>：」，推到 `main` 后，仓库的 `.github/workflows/skill-release.yml` 自动打 Release「v<版本>」，挂上 `scripts/install.sh zip` 打的 `ai-coding-video.zip`，说明取 CHANGELOG 的那一行；这个版本发过就跳过，所以只加样片、不升版本的推送不发包。下载地址固定是 `releases/latest/download/ai-coding-video.zip`。
