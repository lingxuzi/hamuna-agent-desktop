# 视频怎么逐镜拆

> **方法论来源**：rea-video（https://github.com/JuneYaooo/rea-video，Apache-2.0）的四步 pipeline
> （memory → survey → decompose → summary）与 videomd 的 taxonomy（`docs/en/what-it-detects.md`）；
> 0.1s 分镜、联系表核对与 CSV 校验来自 video-storyboard（https://github.com/pher9527/video-storyboard-skill，MIT，已内置为 `video-storyboard` skill）。
> **只搬方法论，不搬代码。** rea-video 要 Python 3.10 + UVR 模型 + `pip install videomd`，
> 本项目不依赖用户系统里装了什么运行时；分镜用内置 `video-storyboard`（Node + 随包 ffmpeg + sharp），判读用 Agent 自己看图。
>
> rea-video 那边改了这里要跟着改。这行出处别删。

---

## 一、什么时候做

**每轮对标分析里，对每个对标账号，拆它最近 7 天发布、且点赞 ≥ 该号近 30 天点赞中位数 3 倍的
视频作品。**

不是每条视频都拆，判据全在上面这一句里：

| 条件 | 不满足时 |
|---|---|
| 发布在最近 7 天内 | 不拆。别为了凑数把窗口放宽到 30 天 —— 那拆的是历史，不是他现在的打法 |
| 点赞 ≥ 该号近 30 天点赞中位数 × 3 | 不拆。**3 倍是爆款的起点**（`viral-patterns.md` 第一节），没到就是日常输出 |
| 作品是视频 | 不拆。图文走 `work-deconstruction.md` 的前四层，够用 |

**拆几条没有上限。** 「爆款清单最多 3 条」（`SKILL.md`）约束的是进台账的 `topics`；
拆解包是知识库原料，7 天内有几条爆款就拆几条。两者不冲突。

**动手前先把清单算完，再一次下完。** `hamuna browser download` 每条弹一次审批，
分析中途一条一条下，会把一轮拆解切成十几次人机往返。顺序是：读作品流 → 算倍数 →
定下要拆的 N 条 → 一次性下完 → 再开始拆。

## 二、四步

### 第 0 步：找到并筛出候选

```bash
# 1) 作品列表页（7 日内的作品都在第一屏或第二屏）。入口是台账里的 profileUrl
hamuna browser open <benchmark.profileUrl>
hamuna browser read                      # 拿标题、发布时间、约数互动量

# 2) 逐条点进详情页拿精确数（约数算倍数够用，精确数更好）。
#    在列表上点封面，不拿 id 拼 /video/
hamuna browser click --text "<作品标题前 12 字>"
hamuna browser net --match 'aweme/detail' --index 0
```

从 `aweme/detail` 里取：

| 字段 | 用途 |
|---|---|
| `statistics` | 精确互动数 → 算倍数 |
| `duration`（毫秒） | 时长 → 判镜头密度 |
| `desc` | 标题 + 文案 → memory 这一步 |
| `video.cover.url_list` | 封面原图 |
| `music.title` / `music.author` | BGM 是不是平台热曲 |

倍数 = 这条的点赞 ÷ 该号最近 30 天所有作品点赞的中位数。**同号内部算，不跨号比绝对值。**
分母至少要 10 条作品才成立；不足 10 条时中位数不稳，标 `flag low_confidence`。

### 第 1 步：memory —— 这条讲什么

一句话写清：**题材 + 切入角度 + 给谁看**。从 `desc` 读，读不到就写「desc 缺失，只能看画面」，
别猜。这一步是后面所有判读的锚点 —— 不知道它在讲什么，逐镜判读会变成一堆「他这个镜头好看」。

### 第 2 步：survey —— 整体先看一遍

**抽帧之前先看整条**，因为很多结论是「整条看完才知道」的：

- 总时长、镜数、平均镜长 → 快剪还是慢叙
- 构图方向（竖屏满屏 / 上下留白 / 分屏）
- 有没有固定版式（字幕位置、角标、片头片尾）
- 声音策略（口播 / BGM 卡点 / 没有人声）

镜数还没算出来时先用 `video-storyboard analyze` 的 `meta.json` / `cuts.json`（给出时长、分辨率、候选切点），
不必先看完整片。

### 第 3 步：decompose —— 抽帧 + 逐镜判读

```bash
# 1) 下原片（每条弹一次审批）。先在这个作品页上，从列表点进去，不拼 /video/
hamuna browser click --text "<作品标题前 12 字>"
hamuna browser net --match 'aweme/detail' --index 0 | jq -r '.video.download_addr.url_list[0]'
hamuna browser download "<上一步的 URL>" --output hamuna_files/temp/benchv/<id>.mp4

# 2) 0.1s 分镜：元数据 + 候选切点 + 抽帧 + 联系表 + draft.csv
#    工作目录放 benchv 下，拆完随原片一起删
node .claude/skills/video-storyboard/scripts/video_storyboard.mjs analyze \
  hamuna_files/temp/benchv/<id>.mp4 --level medium \
  --out hamuna_files/temp/benchv/<id>-storyboard

# 3) 口播内容要逐句台词时，用本地语音识别（离线 SenseVoice，不花积分）
hamuna media transcribe hamuna_files/temp/benchv/<id>.mp4 --out hamuna_files/temp/benchv/<id>.txt
```

**台词以画面里烧录的字幕为准。** 没有字幕时才用 `media transcribe` 的机器听写 —— 它会同音
错字、把专有名词听错；引用台词时注明「语音识别，未校对」。转写产物的时间码是近似的
（按句末标点切段），不要当逐字字幕的时间轴用。

`analyze` 产出 `meta.json` / `cuts.json` / `frames/` / `sheets/sheet_XX.jpg` / `draft.csv` /
`report.md`。默认 `medium`；快剪、逐镜复刻用 `--level high`，长片粗拆才用 `low`。

- **切点候选不是最终答案**：先读 `report.md` 和 `cuts.json`，再逐张看 `sheets/`。
- **核对边界**：对可疑切点用 `frame` 抽 `t-0.1 / t / t+0.1` 三帧确认：
  `node .claude/skills/video-storyboard/scripts/video_storyboard.mjs frame <mp4> --time 00:00:08.6 --out <work>/check.jpg`
- **连续运镜算一镜**；极短闪切在 `medium` 可合并、`high` 按独立画面判断。
- 写 `storyboard.csv`（列名固定：`shot_id,start,end,duration,shot_size,camera_move,visual_action,audio_dialogue,transition,notes`），
  然后 `validate --level <档位> --duration <meta 时长>` 必须 0 error；通过后再
  `export --format md --out <work>/storyboard.md`。把 `storyboard.csv` / `storyboard.md` 复制进拆解包，并按下文「回写 `hit` 台账」把每镜转成 `--shot` 参数落库。
- 旧的 `references/frames.mjs` 只作历史兼容，不再作为主流程入口。

然后**逐张读帧 / 联系表**（Agent 的读图能力）：

```bash
ls hamuna_files/temp/benchv/<id>-storyboard/sheets/
ls hamuna_files/temp/benchv/<id>-storyboard/frames/
```

每一镜判：

- **画面里有什么**（产品 / 人 / 场景 / 文字 / 特效）
- **production method**（这张画面是拍出来的、生成的、还是渲染的）
- **camera**（机位与运动）
- **字幕 / 版式**（有没有、什么位置、什么风格）
- **这一镜在整条里干什么**（钩子 / 卖点 / 演示 / 转折 / CTA）

**看不出来的标 `~`（推断），别写成事实。** 缩略图 640px 宽，字体和细节常常看不清 ——
看不清就写「看不清」，这是 `flag low_confidence` 的来源。

### 第 4 步：summary —— 写拆解包

按第五节的三文件格式落 `ops/refs/<platform>-<workId>/`（含 `storyboard.csv` / `storyboard.md`），
并按 `video-template.md` 把结构提炼成耐久可复刻模板 `ops/templates/video/<platform>-<workId>.md`
（含槽位骨架与**同款配方**；新模板写 `状态：草稿`）：

```bash
mkdir -p ops/refs/<platform>-<workId>/video/shots ops/templates/video
```

**目录是运行时创建的，不是模板文件。** 模板 manifest 把 `ops/` 整个标成 `userOwned`，
写进模板也不会同步到已有工作区；拆解包是数据产物，和 `ops/assets/` 一样由 Agent 自己建。

## 三、taxonomy

枚举照抄 videomd，**不发明新值**。写不进枚举的就写描述 + `flag uncertain`，不硬塞。

### production method（11）

判的是**这一镜画面怎么来的**，不是题材。

| 值 | 中文 | 判据 |
|---|---|---|
| `live_action` | 实拍 | 真实场景、真人、真物 |
| `ai_video` | AI 生成视频 | 生成画面的典型痕迹：手指、文字、布料褶皱、运动不连续 |
| `avatar` | 数字人 | 一张人像跟着音频口型动 |
| `cg_3d` | 3D 渲染 | 建模感的光影、光滑表面、产品动画 |
| `code_render` | 代码 / 模板渲染 | 数据图、文字动画、UI 录屏式卡片、白板式图文 |
| `screen_capture` | 录屏 / 截图 | 软件界面、网页、手机界面 |
| `still_motion` | 静图推拉 | 一张照片被平移或缩放（Ken Burns） |
| `static_hold` | 静帧停留 | 一张图或卡片停在屏幕上不动 |
| `anim_2d` | 2D 动画 | 手绘、Live2D、AE 角色动画 |
| `stop_motion` | 定格动画 | 黏土、毛毡、纸偶，一帧一帧拍 |
| `film_footage` | 影视素材 | 电影、剧集、短剧片段被复用 |

### camera（6）

| 值 | 判据 |
|---|---|
| `static` | 机位不动，画面里也没有主体运动 |
| `static_with_subject_motion` | 机位不动，画面里有东西在动（人走动、产品旋转） |
| `planar_zoom_pan` | 平面内的推 / 拉 / 摇 / 移（没有纵深变化） |
| `handheld_like` | 手持感的轻微晃动 |
| `smooth_move` | 稳定器 / 轨道 / 摇臂的顺滑运动 |
| `unknown` | 判不出。**别猜** |

### overlays（三组，混着用）

| 组 | 值 |
|---|---|
| 版式 | `subtitles`（定时字幕）/ `styled_text`（装饰文字）/ `titles`（常驻顶部标题）/ `stickers`（贴纸 / GIF / 画中画）/ `layout_templates`（可复用的画框版式） |
| 文字类型 | `subtitle` / `styled_text` / `title` / `text_callout`（章节卡 / 跟随物体的标签）/ `text_in_scene`（场景里本来就有的字） |
| 入场 / 出场 | `direct`（直接出现）/ `scale_pop`（缩放弹出）/ `fade`（淡入淡出）/ `slide`（滑入滑出）/ `character_by_character`（逐字）/ `bounce`（弹跳）/ `color_change`（行内变色） |

### flags（2）

| 值 | 什么时候标 |
|---|---|
| `low_confidence` | 缩略图看不清、帧数不够、判据不足 |
| `uncertain` | 两个判断都说得通，选了一个另一个也要记 |

**taxonomy 只用来让不同轮次的描述可比。** 一轮拆解的价值在于「这个号现在靠什么爆」，
不在于枚举填得多整齐；填不出就留空 + flag，别为了填满而编。

## 四、通道映射：production method → sino 的 `form`

复刻走哪个通道，由**画面生产方式**决定，不是由题材决定：

| production method | `form` | 理由 |
|---|---|---|
| `ai_video` / `avatar` / `cg_3d` / `anim_2d` / `stop_motion` | `video_aigc` | 画面要重新生成，走媒体中心 |
| `code_render` / `screen_capture` / `still_motion` / `static_hold` | `video_clip` | huashu-art-motion 代码渲染，不花积分 |
| `live_action` / `film_footage` | 缺省**停下问人**；有授权时我定 | 可以重拍，也可以生成 —— 缺省由人定；有形态授权（「允许 Agent 自动定形态」/「自动运营」）时我按题材 / 商业性选 `video_aigc` 或 `video_clip`（有出镜讲解人的非商业口播讲解选 `video_oral`：有真人口播视频直接用，没有按 `oral-explainer.md` 用媒体中心生成单机位口播视频）并记理由；无人值守不停下，照通则定不了就停在 `draft` + 写 memory |

**一条视频里不同镜头可以是不同通道**，拆解包按通道分批（见第五节「复刻概要」）。
`form` 的授权纪律见 `05-OPS.md`：缺省只有人能写，批量复刻也要一次授权一次确认。

## 五、拆解包格式

```
ops/refs/<platform>-<workId>/
├── VIDEO.md              # 卡片 + 结论 + 复刻概要 + 地图
├── storyboard.csv        # 0.1s 分镜表（video-storyboard validate 通过）
├── storyboard.md         # 同表的可读导出
└── video/
    ├── timeline.md       # 一行一镜（taxonomy 判读）
    └── shots/
        ├── 001.md        # 每镜一页，按需展开
        └── 002.md

ops/templates/video/<platform>-<workId>.md   # 耐久可复刻模板（跨 7 天 TTL）
```

只留纯文字。**帧、联系表和原片都在 `hamuna_files/temp/`，写完就删**（第七节）。

### `VIDEO.md` 四块

```
# <账号名> · <作品标题>

## 卡片
来源：<作品链接>
发布：<YYYY-MM-DD> · 时长 <N>s · <M> 镜（切点阈值 0.3）
倍数：<点赞数> / 该号近 30 天点赞中位 <中位数> = <N>x
口径：<精确数 / 按约数估算> · <看过原片 / 部分帧>

## 它靠什么爆
<一句结论 + 两三条证据。证据要指到某一镜或某一组镜。>

## 复刻概要
<form>（<k> 镜）：
  01–03  钩子，<一句话讲这三镜要做什么>
  04–08  卖点演示，<一句话>
  09      CTA，<一句话>

## 地图
| 路径 | 约 token | 里面有什么 · 什么时候读 |
|---|---|---|
| video/timeline.md | ~1.5k | 全部镜头的一行摘要 · 判断节奏时读 |
| video/shots/001-003.md | ~2k | 钩子三镜的逐镜细节 · 复刻开头时读 |
```

卡片控制在几百 token —— 它是「要不要读下去」的判断依据，不是正文。

### `timeline.md` 一行一镜

```
#03  00:07.85–00:18.40 (10.6s)  seen <画面描述>  camera smooth_move  made~ ai_video 80%  · runner-up code_render 15%  flag low_confidence
```

- `~` 后缀 = 推断；没有后缀 = 画面直接可见或可测（照 videomd 约定）
- `made` 写生产方式的概率判断；第二候选写 `runner-up`，两个都说得通时标 `flag uncertain`
- 每镜那一列直接决定它进哪个 plan 的 `scenes[]`

### `shots/NNN.md` 每镜一页

```
# 03 · 00:07.85–00:18.40 (10.6s)

inferred: made~ ai_video 80% / runner-up code_render 15%
camera: smooth_move
flags: low_confidence

## 画面可见内容
<这一帧里真的有什么。产品角度、人物动作、文字内容、颜色。>

## 推断与依据
<为什么判成 ai_video。指到具体痕迹，比如「手指关节数量」不写「有 AI 感」。>

## 复刻提示词
<video_aigc：一段可直接用的 prompt，含主体 / 构图 / 光线 / 运动>
<form 是 video_clip 时改写成：>
onScreenText: <这一镜屏幕上要出现的字>
narration: <这一镜要配的旁白>
<form 是 video_oral 时改写成：>
onScreenText: <这一镜画布上要出现的字 / 证据画面>
narration: <这一镜出镜讲解人要说的口播>
```

**这一页的唯一目的：下一轮复刻时不用再看原片。** 读的人（或 Agent）拿着它就能生成画面。

## 六、换皮边界

**能带走的**：镜数、切点时刻、每镜时长、构图关系、镜头运动、字幕版式的描述、信息节奏、钩子结构。

**不能带走的**：原始像素、原始音轨 / BGM 波形、原片字幕的字体文件、他人的实拍片段。

判据只有一条：**搬运的判据是复用了别人的字节。** 换皮复刻的画面与音频全部重新生成，
结构照搬不构成搬运。

**复刻成片与原片像素级相似 = 失败。** 那是搬运，不是换皮 —— 平台判重、限流、封号都是从这里来的。
完整的红线措辞见 `work-deconstruction.md` 第四节，两处不许分叉。

## 七、帧与原片的处置

- 原片落 `hamuna_files/temp/benchv/<id>.mp4`，**拆完立刻删**：
  `rm hamuna_files/temp/benchv/<id>.mp4`
- 分镜工作目录落 `hamuna_files/temp/benchv/<id>-storyboard/`（帧 / 联系表 / 草稿），**写完拆解包和模板立刻删**：
  `rm -rf hamuna_files/temp/benchv/<id>-storyboard`
- `ops/refs/` 下**只有文字**。原片和帧是别人的版权素材，留在工作区等于留了一份可被误用的副本。
- 模板在 `ops/templates/video/`，同样是纯文字，不嵌帧、不嵌音频、不嵌字体文件。
- 帧不进 `ops/materials/`、不做封面、不做素材、不进 `ops/assets/`、不二次上传。

**删帧前确认拆解包已经写完。** 帧是唯一能回看的证据；没写完就删，下一轮要复用只能重下、
重抽、重新猜 —— 而第二次的判读不会和第一次一致。

## 八、拆完落哪

| 产物 | 落点 | 不进哪 |
|---|---|---|
| 逐镜事实（storyboard.csv / timeline / shots / 复刻提示词） | `ops/refs/<platform>-<workId>/`（底稿）**+ 回写 `hit` 台账的 `shots` / `voiceover`**（面板详情读这里，不受 7 天 TTL 影响） | 不把原片帧缩略图存进工作区或台账 |
| **可复刻模板**（槽位骨架 / 同款配方 / 变量槽 / 复刻提示词骨架） | `ops/templates/video/<platform>-<workId>.md` | 不进 `ops/refs/`（会随 TTL 被清）；格式见 `video-template.md` |
| **拆解碎片**（单个可复用零件） | `ops/library/fragments/<platform>-<workId>/<nn>-<slug>.md` | 不进 `ops/refs/`、不带原片字节；见 `../ops-intake/references/library-parts.md` |
| 跨条规律（「他每条前 3 秒必出产品」） | `hamuna ops add rule --source benchmark` | 不进 `ops/refs/` —— 那里只放单条的事实 |
| 值得做的选题（≤3 条） | `hamuna ops add topic --source benchmark`（先过 `ops-topic/SKILL.md`「自检门」，带 `--selfcheck-file`） | 见 `SKILL.md`「最近爆款清单」 |


### 回写 `hit` 台账：镜头设计 + 口播稿（面板爆款详情直接读）

`video-storyboard validate` 0 error 之后，把 `storyboard.csv` 逐行转成 `--shot` JSON 对象写回 `hit`，
再把完整口播稿写进 `voiceover`。**时间码用 `start` / `end` 原串（`HH:MM:SS.s`），不要只存秒数丢精度**；
`shot_size`（景别）、`camera_move`（运镜）、`visual_action`（开头标画面来源：真人口播 / 实拍 / 空镜 / 录屏 / 字卡 / AI 生成）分别放进 `shotSize` / `cameraMove` / `visual`，`audio_dialogue` 放进 `voice`：

```bash
# 用脚本读校验通过的 CSV 生成 --shot 参数（每行一个 JSON 对象）；长口播稿写文件走 --voiceover-file
hamuna ops add hit --platform <platform> \
  --benchmark-id <benchmarkId> \
  --work-url "<workUrl>" \
  --content-type video \
  --cover-url "<封面 https URL>" \
  --shot '{"no":1,"start":"00:00:00.0","end":"00:00:02.4","duration":2.4,"shotSize":"近景","cameraMove":"固定","visual":"真人口播：人物正对镜头举起折叠桌","voice":"三件套你只带两件就够了"}' \
  --shot '{"no":2,"start":"00:00:02.4","end":"00:00:05.1","duration":2.7,"shotSize":"特写","cameraMove":"推","visual":"实拍：桌面展开过程","voice":"剩下的交给这张桌子"}' \
  --voiceover-file /tmp/hit-voiceover.txt \
  --deconstruction-file /tmp/hit-decon.md \
  --style talking-head \
  --sampled-at "$(date +%FT%T%:z)"
```

- **口播稿 `voiceover`**：优先拼画面里逐镜核过的烧录字幕（按时间顺序连句成段，保留语气停顿）；
  没有烧录字幕时用第 3 步的 `hamuna media transcribe <mp4> --out <txt>` 全文，**首行注明「语音识别，未校对」**。
  配乐无人声段在口播稿里标 `[配乐 / 无口播 00:00:SS.s–00:00:SS.s]`，别留一片空白让人以为漏字。
- **`shots` 是整体替换语义**（`--shot` 传新数组覆盖旧数组）：重拆时一次把所有镜头传全，别只传新增的一两镜。
- **钩子与节奏写进 `deconstruction`**（前 3 秒静音可读画面证据、留存转折时间点、平均镜长与节奏带；
  平均镜长 = 总时长 / 镜数，前端也会按 `shots` 现算，不用额外落字段）。

**模板和拆解包分开放的理由**：拆解包是 7 天工作底稿，模板是后续选题 / 制作的耐久输入；
混在一起，一周后 TTL 一清，学到的结构就没了。模板不是新台账集合，不进 `ops/state.json`。

**规律和事实分开放的理由**：规律会过期（30 天，`05-OPS.md`「结论会过期」），事实不会 ——
一条视频的镜头表十年后还是那样。混在一起写，过期判断会连带把事实丢掉。

## 九、这一节不管什么

- **爆款怎么判**（相对倍数、30 天窗口）— `viral-patterns.md` 第一节
- **图文的拆解** — `work-deconstruction.md`
- **复刻怎么生成** — `ops-produce` 的 `generation-channels.md`
- **下原片的审批与安全边界** — `work-deconstruction.md` 第六、七节
