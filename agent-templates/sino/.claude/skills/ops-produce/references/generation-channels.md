# 生成通道：谁来画、谁来拍、谁来配音

> **方法论来源**：本项目自研（Easel / Beav 都不管"用哪个工具生成"）—— 没有上游要同步。
> 图文排版一档借 `bundled-skills/huashu-design`（花叔Design，MIT），它是设计规范来源，
> 通道本身仍是本项目自己的决定。

`visual-director.md` 管**画什么**（分镜、锚点、封面表）。这份管**拿什么去画**，
以及没有工具可用时怎么办。

> **无人值守总则**：本文所有「停下报人 / 问人」在无人值守轮次（`autoRun` 开着）都照 `../SKILL.md` 的「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报。

## 〇、先判形态，视频再判商业性

通道由**产物形状**决定；只有视频这一种形状有两条通道，图片和长文各只有一条。
视频走哪条，看**这条内容是不是商业内容** —— 这不是偏好问题：带货片要的是真实产品画面，
代码渲染交不出；反过来媒体中心按秒扣积分，拿它做纯讲解既贵又画不像。

| `form` | 通道 | 产物 |
|---|---|---|
| `image_text` | **huashu-design HTML 排版 → `xhs_render.mjs` 出图（§3.9）**。**图文不出「正常 AI 图」** —— 交付物是有设计感的多图卡片，文字和版式是主体。真实素材取自 `ops/materials/`；封面 / 首图按 fresh 封面规范的风格选通道：实拍风格本地无可用真实物料时用 AIGC 无字底图（有参考图就带，没有就文生图），文字仍用 huashu-design HTML 叠在底图上；其他风格走 HTML 设计，不走 AIGC 底图 | 逐张 PNG（封面 + 内页），画布由 `formAspect` 定 |
| `text_only` | 不调生成，直接写 | 长文 |
| `video_aigc` | **媒体中心视频（§三）** | 逐镜生成 → `hamuna media concat` 拼接 |
| `video_clip` | **huashu-art-motion（§0.1）** | 一次出成片。**有真实素材就满幅用素材，没有就纯代码渲染** |

视频的商业性判据落在**题材**上，不落在「哪条通道顺手」上：

| 题材 | 例 | 通道 |
|---|---|---|
| **商业** | 带货、种草、品牌广告、短剧、甲方交付 | `video_aigc` → 媒体中心 |
| **非商业** | 知识讲解、科普、真实视频讲解、数据可视化、档案剪辑 | `video_clip` → huashu-art-motion |

判据来自 `topic.note` / `direction.brief` 里写的内容；判不出来就问人「这条是商用吗」，
别自己挑一档。

**已经定下的 `form` 和题材对不上**（例：带货选题被定成 `video_clip`）→ **停下报人**，
说明冲突在哪、按题材应该是哪一档，让人拍板。不要硬按 `form` 走 —— 代码渲染交不出带货片
要的真实产品画面，做出来用户不会认；也不要顺手改 `form` —— 就算开了「允许 Agent 自动定形态」，
这里也是用户可能正因为这个冲突才发现自己选错了档的时候。

配套两条硬约束：

- **商业视频只能走媒体中心。** 没连就停下报人，不许改用别的生成工具，也不许拿
  huashu-art-motion 顶替 —— 代码画的示意图替代不了真实产品画面（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不换通道）。
- **非商业视频只能走 huashu-art-motion。** 不能因为「媒体中心更顺手」就换过去：那一档要的是
  讲清楚，AIGC 生成的画面只会把讲解变成配图集，而且按秒扣积分。

形态还没定、或视频题材看不出商业性 → 停下报人，不要自己挑一档。**无人值守轮次按 `ops-produce` 的「通则」处理**：没有人可问，「问人 / 停下报人」只适用于有人交互的会话；定不了也做不了的把这条停在 `draft`、把卡点写进当天 memory 与轮次汇报，继续本轮其它活。

### 0.1 huashu-art-motion 通道怎么调

huashu-art-motion 是随 App 带的 system skill，在 `$HOME/.hamuna/skills/huashu-art-motion`。
完整用法看它的 `SKILL.md`，这里只记 ops 这一侧要守的：

```bash
S=$HOME/.hamuna/skills/huashu-art-motion
ls "$S/SKILL.md"                          # 不在就停下报人，不要 git clone / 不要 pip install
[ -n "$MEDIA_PYTHON" ] || echo "媒体运行时未下载"   # 空就去 设置 → 媒体运行时 下载，别退回系统 python
```

- **画幅只从 `topic.formAspect` 映射**，不新增任何推断（`05-OPS.md` 红线）：

  | `formAspect` | 宽 × 高 |
  |---|---|
  | `9:16` | `1080` × `1920` |
  | `1:1` | `1080` × `1080` |
  | `16:9` | `1920` × `1080` |

  `formAspect` 为空 → 没开「允许 Agent 自动定形态」/「自动运营」时停下报人「先在面板上选画幅」；开了授权就自己按题材定并写回（同 `ops-produce` 顶栏）。视频类形态同样适用。
  整片模式给 `render.py --width/--height`，参数化片段写进 spec 的 `width` / `height`。
- **画风怎么选见 §0.3**。讲解类从 `$S/references/09-视频动画语法.md` 的选型表里挑语法，
  艺术风格从 `$S/references/风格配方/INDEX.md` 里挑卡，都不要凭记忆写名字。
  **不问人，自己定**：选了哪个、为什么，写进 plan 的 `styleRationale` 和这一轮的汇报。
  清单很长，**不要抄进 plan**，只写选中的语法名或卡名。
- **有真实素材就满幅用素材**（`MD.cover` 这类），代码只负责标注和运镜；没有素材才纯代码画。
- **skill 自己的交付门禁照跑**：`storyboard_lint.py` → `qa.py` → `deliver.py`。`deliver.py`
  红灯不出片，照它打印的修法改完重渲，别绕过。
- **huashu-art-motion 出的片子不花积分**，但也不走媒体中心 —— 不要为了「统一账单」把
  `video_clip` 硬塞回媒体中心。
- 镜与镜拼接用 `ffmpeg -f concat`，随包的 ffmpeg 已在 PATH 上。报找不到 ffmpeg 是 PATH 问题，
  **不要退化成媒体中心**（画风完全不同，用户会以为拿到的是同一支片）。

### 0.2 许可证与素材边界

huashu-art-motion 是 **MIT**（字体 OFL，笔画数据 Arphic；花叔的角色示范素材只限演示用，
不能进商业成片）。代码渲染本身没有用途限制。

剩下的边界只有两条：

- 示范片、样例 spec、风格样片里的构图和角色**不能原样进成片**（skill 自己的红线，也是版权边界）。
- 用户给的真实素材按用户授权的范围用；没有授权就只用代码画的示意图。

台账里没有商业 / 非商业字段，所以商业性**没有机械约束**，判断依据只有 `topic.note` /
`direction.brief` 里写的内容。

- 看得出来是商用（带货、品牌广告、付费课程、甲方交付）→ **停下报人**：`video_clip` 这一档
  交不出要的产物，请人决定是改形态（`video_aigc` 走媒体中心）还是放弃。**这个改动由人拍板**，
  就算有「自动定形态」授权也不要顺手改 —— 那是在用户不知情时替他做了商业决策。
- 看不出来 → 问人一句「这条是商用吗」，别自己假定。
- 拿不准又联系不上人 → 停在 plan 阶段报人，不要先生成再补问。

### 0.3 选题 → 语法 / 画风（自己定，不问人）

**画风由我自己定。** 有人在的会话和无人值守的会话用同一套判定 —— 用户要的是拿到片子，
不是拿到一份选择题。选了什么、为什么这么选，写进 plan 的 `styleRationale` 和这一轮的
汇报，用户事后看得出来；不同意就改，改的成本比每轮等一个选择低。

只有一件事停下来报人：清单里没有能用的语法或卡（见本节末）。

讲解类先选**语法**（`$S/references/09-视频动画语法.md` 的选型表），艺术风格再决定要不要
加一张**风格卡**（`$S/references/风格配方/INDEX.md`）。下表是起点不是判据：落在两行之间时，
读那两份语法的「起手必查」再定。

| 选题在讲什么 | 首选语法 | 备选 |
|---|---|---|
| 原理 / 机制（东西怎么运作） | `y1 Kurzgesagt` 扁平科普 | `t1 3b1b`（有公式要推导时） |
| 数学 / 物理推导 | `t1 3b1b` | `y3 白板手绘` |
| 流程 / 步骤 / 推理链 | `y3 白板手绘` | `t1 3b1b` |
| 数据 / 对比 / 趋势 | `t3 财经图表` | `y5 动态文字` |
| 新闻 / 事件 / 历史（有截图、原话） | `y2 Vox 拼贴` | `y3 白板手绘` |
| 个人经历 / 翻车 / 笑点 | `y4 storytime` | — |
| 清单 / 几个阶段 / 一句金句 | `y5 动态文字` | — |
| 产品 / 界面展示 | `t2 keynote UI` | `y5 动态文字` |
| 文化 / 艺术 / 传统题材 | `风格配方/` 里的实做卡（如 `17_ink` `20_dunhuang` `34_shadowpuppet`） | 对应的 `y` 语法 |

**`video_clip` 收两种活**，按手里有没有真实素材分：

- 有真实档案影像 / 老照片 / 文档 / 产品截图 → **素材满幅放**，用 `y2 Vox` 那种调查桌把素材串起来，
  代码只负责标注和运镜。
- 没有素材，讲的是原理 / 数据 / 概念 → **纯代码渲染，不吃素材**，按上表选语法。

**三条淘汰规则，先过再挑：**

1. **研究配方不是实做档。** `风格配方/INDEX.md` 里 38–55 标的是「研究配方；有单场景原型」，
   没过 16 号协议的质量等级。做正式片优先选实做卡；一定要用研究卡，先在单场景上验证，
   别把卡名当成已经能用的场景。
2. **画面里要出现人就要 AI 生帧。** 没有生图能力时只出手和背影（`references/角色精细度.md`），
   不用通用代码小人顶替。
3. **蓝紫渐变、深紫星空、霓虹青紫**会被 `deliver.py` 判红灯（占全片 30% 以上不出片）。
   选色板时避开，题材本身要蓝紫才用 `--allow-blue-purple "理由"` 降黄。

**选卡：默认为空。**

语法已经决定了结构、节奏和画面语言，风格卡是叠在语法上的整体画风。两条同时成立才选卡：
① 题材锚定某个时代、材质或艺术传统；② 语法表的首选语法交不出这种材质感。讲露营装备的
受力结构不需要梵高笔触，讲敦煌壁画的矿物颜料才需要。

要选时从 INDEX.md 的「材料层」（17 张，可盖任何题材）和「时代标本」（19 张，速通 / 穿越 /
致敬）里挑，按三件事打分：质量星级（★ 不进正式片）× 题材契合 × 角色处理难度（画面里
有人就要 AI 生帧）。取分最高的一张写进 plan 的 `styleCard`。

**研究配方（38–55）默认不用。** 它们只有单场景原型，没过 16 号协议的 95 分验收，多场景
成片会崩在没验证过的地方。实做卡全部打不到题材时才允许启用，理由写两处：plan 的
`styleRationale` 里写「实做卡为什么都不行」和「这张只在单场景验证过」，这一轮的汇报里
再说一遍给用户看。启用后先渲 2 张静帧检查，再跑整片。

**已知的坑，选之前先排除：**

| 卡 | 问题 |
|---|---|
| `32_rembrandt` | ★，人物扁平（审片 5/10），有人的镜头不用 |
| `09_postimp` | 每帧 120ms，全片最重，长片或当天要发的不选 |
| `34_shadowpuppet` | ★★★，但 121ms 偏慢，同样避开赶时间的排期 |
| 样片与 `全风格总览.jpg` | 35 张共用同一个房间构图，那是艺术史速通片的机制，新题材必须重新构图 |

**不发明新的风格方向。** huashu 的三方向硬门要求新方向先出三个构图不同的方案给人挑；
自动运营里没人能挑，所以只从既有清单里选。清单里确实没有贴题的 → 停下报人，说明题材
卡在哪、看过哪些语法和卡，别自己造一个方向硬上。

## 一、通道只有两条，没有第三条

| 通道 | 怎么算开着 | 谁用 |
|---|---|---|
| 媒体中心（video-canvas） | App 的 设置 → 生成通道 已连接 | 商业内容的全部图片与视频（含 `image_text` / `video_aigc`） |
| huashu-art-motion（随 App 带的 skill） | `$HOME/.hamuna/skills/huashu-art-motion/SKILL.md` 存在，且 `$MEDIA_PYTHON` 非空 | 非商业内容的 `video_clip` |

**媒体中心没连就停，不要换通道。** 报人「video-canvas 未连接，去 设置 → 生成通道 连接」，
然后停在这一步（无人值守轮次没有人可问：照上文「无人值守」通则处理 —— 停在 `draft`，把卡点写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报，不换通道）。会话里装了什么 `mcp__*` 生成工具都不作数 —— 这条流水线的生成一律走
上面两条，凭据、积分账单、产物落点都靠它们统一。

为什么不给 MCP 兜底：媒体中心按张、按秒计费，积分账单在面板上看得见；换成 MCP 工具后
费用跑到另一个地方，用户不知道这轮花了多少，也不知道产物在哪。同一条流水线出现两套
计费口径，比「暂时做不了」坏得多。

## 二、真实物料怎么进画面

用户的要求是**画面里的产品必须是资产库里真实的那个**，不是"长得像"。

流程始终是：`ops/materials/` 里的原件 → **上传换成素材 id** → 当参考图传进生成。

**参考图必须真的传进去，不能只在 prompt 里描写。** 每张要在 prompt 里写明角色
（`visual-director.md`「主体锚点与环境锚点」）：

```
图 1：产品形状与材质参照（折叠桌，桌面纹理和卡扣结构以此为准）
图 2：场景氛围参照
```

媒体中心（§三）：

- 先 `$VC upload <path>` 拿数字 id，再 `$VC i2i` / `$VC omni --image <id>`。**路径和 id 不能混**，
  见 §3.3。
- 视频带参考图只有 `omni` 一档：本平台两个视频模型的 `capabilities.ops` 是 `t2v` / `omni`，
  **没有 `i2v`**。`t2v` 是纯文生视频，传了参考图也不起作用。
- 图片：同样要上传原图，用**能收参考图的那一档**（`$VC models --kind image` 里
  `refs.image: on` 且 `ops` 不止文生图）。只有纯文生图能力的模型会**必然把产品画歪**，
  不能拿来做产品图 —— 换模型，不要凑。
- **没有产品实拍**（只翻到描述性 note、或者原件根本不在）→ 停下问人。**不要用生成画面
  顶替真实产品**，那正是这条流水线要解决的问题。

## 三、媒体中心通道（App 的 设置 → 生成通道 已连接时走）

这是用户自己搭的生成平台，走 HTTP。**所有图片和 `video_aigc` 视频都走它**，没有别的候选。

### 3.1 凭据从哪来：App 管，CLI 只借一个 Bearer

**凭据不落在工作区里。** 整台机器上只有 App 的 Global Sidecar 持有 video-canvas 的
OAuth 凭据（`~/.hamuna/mcp_oauth_state.json` 里 `serverId='video-canvas'` 那一格，mode 600），
续期也是它一个进程在做。

**为什么不能放工作区自己 refresh**：平台每次 refresh 都轮换 refresh token、旧的立即撤销。
App 和第二个持有者各持一把、各自 refresh，就会每小时互相撤销对方刚拿到的那一把 —— 表现为
「跑着跑着突然要求重新授权」，且看不出是谁干的。所以 CLI **没有 refresh 能力**，
每次用之前向 App 要一份**已经可用的** Bearer：

```bash
hamuna vc token --json
# → { "success": true, "data": { "accessToken": "…", "baseUrl": "https://canvas.vbing.site" } }
```

`hamuna vc` 的每个子命令内部都先向 App 要这一步，你**不用手动取令牌**，更不要把
token 打进日志、提示词或产物里。

**连接 / 断开 / 换账号，都在 App 的 设置 → 生成通道 里做**（OAuth 登录，用户在
video-canvas 注册的账号）。Agent 不连接、不建凭据、不猜地址：

- 报「video-canvas 未连接」→ 让用户去 设置 → 生成通道 → 填平台地址 → 连接。
- 别自己造一个 `baseUrl`、别去猜账号密码 —— 那是对着一个不存在的通道空转。

**不要打印 token / accessToken 的任何片段到输出。** 汇报只说布尔值（有没有拿到）和 baseUrl。

### 3.2 用 `hamuna vc` 调用，不要手写 curl

`hamuna vc` 是这条通道的唯一入口。**不要手写 curl**，也不要假设系统有 `jq`
（Windows 默认没有）：

```bash
VC="hamuna vc"
```

它替你做四件手写 curl 会做错的事：包 `{code,msg,data}` 的判断（`code !== 0` 即失败）、
取 Bearer（每次向 App 要，`401` 时重取一次，不自己 refresh）、把素材 id 当数字而不是路径
（传路径直接报错并给出正确做法）、提交前过参考图编号硬闸（`图 N：角色` 的编号必须和
`--image` 的传入顺序一一对齐）。

**为什么不能再有第二个实现：** 2026-12-13 这条流水线自己写过一个直连平台 API 的脚本，
它绕过了 Sidecar。同一天产出的 4 个视频在媒体中心**一条记录都没有** —— 没有历史、没有
扣费凭证、产物也不在平台上，事后只能从本机 `ops/assets/` 里找。任何绕过 `hamuna vc` 的
调用方式都不作数，**包括"平台连不上时换个地址自己发"**：curl 打平台可能被 TLS 重置，
Node / CLI 链路却是通的，curl 失败不等于通道不可用。

**取令牌不用单独跑一步** —— 每个子命令内部先向 App 要。要不到就按「未连接」报人，
让用户去 设置 → 生成通道 连。

### 3.3 上传真实物料，拿素材 id

```bash
IMAGE_ID=$($VC upload "ops/materials/折叠桌-正面.jpg")   # 打印数字 id
```

- 单文件上限 200MB；只收 image / video / audio。
- 打印的是**数字 id**，`--image` 要的就是它，**不是路径**。
  这是最容易错的一步：把路径传进去，后端按「素材不存在」拒，报错长得像「模型不支持参考图」，
  接着就会被误判成「只能文生视频」，产品于是画歪。
- 参考图在这个平台上只有 `--image` 一条路（数量按 `capabilities.refs.image.max` 收）。
  图片和视频文件走同一条上传接口。

### 3.4 先看模型能力，再决定怎么生成

```bash
$VC models --kind video --json        # 视频模型（默认，含 capabilities）
$VC models --kind image --json        # 图片模型
```

**图片和视频各看各的** —— 两个模型列表不通用，`--kind image` 的模型不能用 `--kind video` 的
参数名，反过来也一样。

人读的 `$VC models --kind video` 只打 `key  label`，**能力字段必须加 `--json`** 才看得到。每个模型给 `key` / `label` / `pricing` / `capabilities`。**从能力里选，不要背模型名**：

| 字段 | 怎么用 |
|---|---|
| `capabilities.ops` | 能用的生成方式，也就是 `hamuna vc` 的子命令。要带产品图就必须含图生那档（视频是 `omni`，图片是 `i2i`）；只有 `t2v` / `t2i` 的模型做不了产品图 |
| `capabilities.refs.image` | `on` + `max`：能否带参考图、每个任务最多收几张参考图（角色 + 场景 + 道具 + 首帧等合计） |
| `capabilities.prompt.max_length` | 提示词字符上限，超了会被拒 |
| `capabilities.params` | 可传的生成参数（画幅 / 时长 / 分辨率…），`open` / `default` / `min` / `max` **取值范围只认这里** |
| `capabilities.prompt_format` | `seedance` / `h3` = 支持多镜写法（见 3.6，只有视频有） |

命中多个就选 `label` 里明确写着产品/参考图的那个；说不清就问人，**不要按价格猜**。

**用哪个模型，默认听用户在 设置 → 生成通道 里选的那一个**：`hamuna vc status --json` 的
`imageModel` / `videoModel` 就是它，不传 `--model` 时用的也是它（人读输出没有「当前选择」尾注，能力也打不出来）。`videoModel: null` 表示平台默认，但接口不告诉默认是哪一项：只有一个视频模型就直接用它；多个就停下来问人（或让他在 设置 → 生成通道 选定），无人值守按全部视频模型的最严交集规划并记录，不许自己猜一个当默认。只有当这一镜确实需要换一个模型（用户说要换，或能力对不上）才显式写 `--model`，并在汇报里说明换成了哪个、为什么。分镜阶段的时长 / 参考图上限规划见 `model-capability-gate.md`（两处共用同一份判据）。

### 3.5 提交生成

子命令就是平台的 op，选哪一档看模型的 `capabilities.ops`：

| 子命令 | 干什么 | 要参考图 |
|---|---|---|
| `t2i` | 纯文生图 | 不要 |
| `i2i` | 带参考图出图 | 要 |
| `t2v` | 纯文生视频 | 不要 |
| `omni` | 带参考图出视频 | 要 |

视频：

```bash
TASK_ID=$($VC omni \
  --prompt-file /tmp/shot-01.txt \
  --image "$IMAGE_ID" \
  --param "<该模型 params 里 open:true 的画幅参数>=<formAspect>" \
  --key "$ASSET_ID-shot-01")
```

图片：

```bash
TASK_ID=$($VC i2i \
  --prompt-file /tmp/cover.txt \
  --image "$IMAGE_ID" \
  --param "<该模型 params 里 open:true 的画幅参数>=<formAspect>" \
  --key "$ASSET_ID-cover")
```

图片模型的画幅参数名和视频不一样（有的叫 `ratio`、有的叫 `aspect_ratio`、有的只给几档枚举），
**照 `$VC models --kind image` 打出来的那一行写**，别照抄视频那条命令。

- **`--key` 一定要给，且要稳定。** 它是 `Idempotency-Key`：同一个键重发返回同一个任务、
  只冻结一次积分，所以网络抖动重试是安全的。键用 `<素材id>-<角色>-<镜号>`；
  **不给的话 CLI 会退回时间戳**，那等于每次重试都新建一条并再扣一次费。
- `--image` 是**素材 id**，可重复；数量按 `capabilities.refs.image.max` 收。
- `--param k=v` 的参数名**只认 `capabilities.params` 里 `open: true` 的**（图片模型和视频
  模型的参数名常常不一样，别照抄）。`open: false` 的传了会被静默丢掉、按它的 `default` 跑 ——
  `open` 真假在 `$VC models --kind video --json` 的 `capabilities.params` 里读（人读输出不打这些字段）。数字参数写数字（`--param duration=5`），CLI 会转成数值 ——
  平台的 number 参数不收字符串。
- **一次提交 = 一个任务 = 一个产物。** 当前两个视频模型的 `params` 里没有数量 / fanout 参数；
  多镜头就分多次提交，每次换 `--key`。
- **提示词用 `--prompt-file`**：多行、含引号、含反引号时命令行会把它嚼坏。长提示词一律走文件。
- 成功时打印 task id 到 stdout，状态与积分到 stderr。**每个任务单独判** ——
  平台收下请求就回 202，`402` 积分不足 / `429` 并发满都藏在结果里。
  任何一个任务失败，CLI 以 `2` 退出。

### 3.6 轮询与取产物

```bash
$VC poll "$TASK_ID" --wait      # 阻塞到终态，超出预期的长任务自己带 --interval 30
$VC download "$TASK_ID" --out "ops/assets/$ASSET_ID"
```

提交时直接带 `--wait --out "ops/assets/$ASSET_ID"` 也能一步到位，少两次往返。

`status` 到 `succeeded` 才有产物；`failed` / `canceled` / `expired` 都按失败处理，
`error_message` 是原因。`outputs[]` 每项 `{asset_id, url, media_type, duration_ms, width, height}`，
CLI 按 `vc-<taskid>-01.mp4` 这类名字下到 `--out`，并把落盘路径逐行打印。

**还有一档「不知道」**：`poll` 超时、status 卡在 `queued` / `running`、网络断在提交之后、
CLI 非 0 退出但 stderr 里没有 `error_message`、产物下不下来。这几种都归到素材的
`failed` 状态，原因写进 `--note`，**最多自动重新提交一次**；重提可能双扣积分，超过
一次必须等人确认（见下面错误处理表；无人值守轮次没有人可确认，不重试、写 `failed`，把卡点写进当天 memory 与轮次汇报）。台账怎么写见 `ops-produce/SKILL.md` 的「生成结果未知就写 `failed`」。

**下载名是 `vc-<taskid>-NN`，不带角色。** 下完按角色改名（`cover.png` / `illustration-01.png` /
`shot-01.mp4`）—— 台账和下一轮都按角色找文件，`vc-123-01.png` 说不出它是封面还是配图。

`url` **可能是相对路径** `/files/...`（平台本地存储默认不给站点前缀），CLI 会用 `baseUrl` 补齐。
自己手写下载就得拼 `baseUrl + url`，直接 `fetch(url)` 在 Node 里会抛 `Failed to parse URL`。

**一次生成 = 一个视频文件。拼接在本机做**（随 App 打包的 ffmpeg，`hamuna media concat`，零积分）：

- 模型 `prompt_format` 是 `seedance` / `h3` 时，可以在**一个 prompt 里**写完整分镜序列，
  一次出一个多镜视频 —— 一条消息一个文件，省掉拼接。
- 拆成多个任务 = 得到 N 个单独文件。**这不再意味着做不到成片**：

  ```bash
  hamuna media concat --segment shot-01.mp4 --segment shot-02.mp4 --segment shot-03.mp4 \
    --out "ops/assets/$ASSET_ID/final.mp4"
  ```

  `--segment` 可重复，**顺序就是播放顺序**；至少 2 个。分辨率不同会自动统一到第一个片段的
  尺寸（等比缩放 + 补黑边）。但两件事会直接拒：

  - **宽高比必须一致**（都竖屏或都横屏）。混着拼等于裁掉画面内容，不是能自动救的。
  - **音轨统一全有**（默认全部带音轨）。混拼会让音画在无声片段处错位。agnes 的产物
    **自带音轨**（2026-12-05 实测，见 §3.7）；seedance 显式传 `generate_audio=true` 出音轨。
    整批必须同档位，别一半开一半关。

  输出是重编码后的 H.264/AAC，不是原样拼接 —— 这是为了能统一不同模型的产物。
  拼完才算 `--video` 的落点；**没拼出来的 N 个文件不是成片，不许当 `--video` 交**。

**2026-12-04 实测：这条通道当前两个视频模型都没有 `prompt_format` 字段。**
`agnes-video-2.5-flash` 与 `doubao-seedance-2-5-260628` 的 `capabilities` 只有
`ops` / `refs` / `prompt` / `params` 四项，**不存在多镜写法**。所以「一条消息出一个多镜视频」
在这条通道上做不到，不是「换个模型就有」—— 换模型得先看它的 `capabilities` 里真的出现
`prompt_format`，没出现就还是单镜。多镜头成片靠拆成多个任务再 `hamuna media concat` 拼。

**单镜时长上限只认模型各自的 `params.duration.max`：**

| 模型 | 时长范围 | 说明 |
|---|---|---|
| `agnes-video-2.5-flash` | 5–12 秒 | 默认 12 |
| `doubao-seedance-2-5-260628` | 5–10 秒 | 默认 5 |

真按超过模型 max 的时长写进 plan，会被拒或被截断。**上表只是 2026-12-04 的快照，每次仍以 `hamuna vc status --json` + `hamuna vc models --kind video --json` 的实时读数为准**（用户换了默认模型就变了）。

### 3.6b 计费：按秒，且和 `generate_audio` / `resolution` 挂钩

`pricing.billing = per_second`，但单价随档位变（2026-12-04 实测）：

| 模型 | 基础 | 开音频 | 1080P | 音频+1080P | 4K |
|---|---|---|---|---|---|
| `agnes-video-2.5-flash` | 1 积分/秒 | 无此开关（产物本来就带音轨，见 §3.7） | 不支持（只给 720P） | — | — |
| `doubao-seedance-2-5-260628` | 2 积分/秒 | 3 | 4 | 5 | 8 |

**`generate_audio` 只有 seedance 能控。** `agnes-video-2.5-flash` 在 `params` 里把
`generate_audio` 标成 `open: false`，传了会被静默丢弃（见 §3.5）—— 那是说**开关不可控**，
不是「不出音轨」。2026-12-05 实测 agnes 的产物带 aac 立体声（RMS -15.2 dB），音轨随画面
一起生成，没有单独计费档。要**决定**有没有声音才需要换 seedance。

### 3.7 音轨

`outputs[].media_type` 只说 `video`，**分辨不出有没有声音**。所以不要凭接口字段推断，
下完用 `ffprobe` 看有没有 audio stream，再决定怎么报。

**2026-12-05 实测：`agnes-video-2.5-flash` 出的 MP4 带音轨。** 720×1280 / 5184ms 的产物
是 h264 + aac 32kHz 立体声 127kb/s，`volumedetect` 读 RMS -15.2 dB / peak -1.9 dB，
`astats` 的 Flat factor 是 0（数字静音会是满值），所以是真实音频内容，不是静音占位。
`generate_audio: open: false` 只说明这个开关改不了，不说明没有音轨。

- 报音轨前先 `ffprobe` 确认，别按模型名猜。
- 需要**明确控制**声音有无、或要 1080P / 4K 时，才换 `doubao-seedance-2-5-260628` 并
  `--param generate_audio=true`，单价从 2 涨到 3 积分/秒。
- 需要口播 / 配音时：`edge-tts` 出的音轨**没有通道能合进 mp4**。`hamuna media concat`
  只接视频片段（每段自带的音轨会跟着拼），**没有**「把一条外部音轨混进视频」的动词。
  → 报人「模型没出音轨，且没有混音通道」，不要假装已经合成了。
- **BGM 同理合不进去。** 视频的 BGM 只能在**视频发布页**用平台曲库选（`ops-publish` 第 5 步
  的 `## 发布设置` 定风格，发布时照填；图文平台没有 BGM 字段，不写）。生成阶段写进 plan 的 `bgmMood`
  只是给发布时挑曲子用的意图记录，**不是**生成参数，也没有任何通道能把音频文件
  合进 mp4。

### 3.8 封面文字：huashu-design HTML 叠字，不进模型

图片模型写中文几乎必然出错（错字、缺笔画、糊成一团），而且一次付费生成改不了。所以
**模型只出无字底图，文字用 `huashu-design` skill 写 HTML 浮在底图上**，再走 `xhs_render.mjs` 渲染。

**底图 prompt 必须写**「画面中不要出现任何文字、字母、数字、水印、logo」。出图后先看：
底图上多出任何一个字，这张就作废重跑 —— 叠上去的字和模型画出来的字会叠在一起。

```bash
cat > /tmp/cover.txt <<'EOF'
<底图 prompt，含上面那句禁止文字>
EOF

$VC i2i --prompt-file /tmp/cover.txt \
  --image "$PRODUCT_ID" --param "<画幅参数>=<formAspect>" --key "$ASSET_ID-cover-base" \
  --wait --out "ops/assets/$ASSET_ID"
mv "ops/assets/$ASSET_ID"/vc-*.png "ops/assets/$ASSET_ID/cover-base.png"

# 写 HTML：cover-base.png 作 background-image 铺满画布，标题/副标题/版式都在 HTML/CSS/SVG 里
node "$HOME/.hamuna/skills/huashu-design/scripts/xhs_render.mjs" \
  "ops/assets/$ASSET_ID/cover.html" --out "ops/assets/$ASSET_ID" --jpg
```

- 画布由 HTML 决定（9:16 写 1080×1920），底图按 `background-size: cover` 铺满；文字自己排版，不用固定模板。
- 底图上方要留出文字负空间：深色图可在 HTML 里叠一层渐变保证字可读。
- `cover-base.png` 留着 —— 换文案重排 HTML 不用再花一次积分。
- `cover-text.mjs` 只在没有 `huashu-design` 或只要纯文字兜底时用，默认不走它。

**出图后自己看一眼再报人**：字有没有溢出、贴不贴边、缩略图上认不认得出。

### 3.9 图文：huashu-design 排版出图，不出「正常 AI 图」

`image_text` 的交付物是**有设计感的多图卡片**，文字和版式是主体。
需求原话是「不要出正常图，有设计感的多图拼接+文字」。所以：

| 要什么 | 走哪 |
|---|---|
| 版式、字体、网格、色彩系统 | **`huashu-design` skill**（随包，`~/.hamuna/skills/huashu-design`） |
| 真实产品 / 场景 / 人物画面 | `ops/materials/` 里的原件；实拍风格且无可用真实物料时按封面规范用 AIGC 无字底图（有参考图就带，没有就文生图），文字用 `huashu-design` HTML 叠在底图上 |
| 纯文字卡片、数据、图解、封面大字 | HTML 直接排，**不进模型** |

**顺序反过来会白花钱**：先想清楚这一组图要怎么排（几张、每张讲什么、字放哪），
再决定哪几张需要真实画面；需要就 `$VC` 生成（带参考图），不需要就不生成。

#### 画布：由 `formAspect` 定，写进 HTML

`huashu-design` 的小红书模块默认 1242×1660（3:4），但 ops 的画幅只有三档，
**以 `formAspect` 为准**，直接把它们写成 `.xhs-page` 的宽高：

| `formAspect` | `.xhs-page` 宽高 | 字号底线（正文 / 标签） |
|---|---|---|
| `9:16` | `1080px × 1920px` | 36 / 28 |
| `1:1` | `1080px × 1080px` | 36 / 28 |
| `16:9` | `1920px × 1080px` | 58 / 44 |

字号底线按 1242 宽的 42 / 32 等比换算（`xhs_render.mjs` 也会按实际宽度再查一遍）。
16:9 是横版，小红书用不上。

#### 出图命令

```bash
HD="$HOME/.hamuna/skills/huashu-design"
node "$HD/scripts/xhs_render.mjs" "ops/assets/$ASSET_ID/cards.html" \
  --out "ops/assets/$ASSET_ID/export" --jpg
```

- **单张画布由 HTML 决定**，不需要传宽高；`--width` 只影响长卷（`.xhs-strip`）的切页宽。
- 输出是 `01.png`… 逐张，`--jpg` 同时出一份 JPEG（小红书用 jpg 更小）。
- 脚本会查四件会静默毁掉成图的事：字号低于底线、字出了页面、长卷字跨缝、字压字（✗，退出码 1）；
  另有「字被盖住 / 字和色块挤」（`!`，不影响退出码）。**✗ 必须改完重跑。**
- 它靠 App 随包的 playwright-core + chromium，不需要用户装 Python 或 Playwright。

#### 素材：真实画面从哪来

- **实拍风格 + 有真实产品图** → 先 `$VC upload` 拿素材 id（§3.3），当底图或参考图传进去，不要纯文生图；文字用 `huashu-design` HTML 叠在底图上。
- **实拍风格 + 本地确实没有可用真实物料** → 用 AIGC 生图补**无字底图**（有参考图就带，没有就文生图），文字用 `huashu-design` HTML 叠在底图上；plan 写明「无真实物料，AIGC 补底图」，不许把生成画面说成实拍。
- **其他风格**（海报 / 纯文字 / 插画 / 3D / 拼贴 / AI 场景等，含纯氛围 / 背景 / 抽象纹理）→ 用 `huashu-design` skill 写 HTML 设计封面（CSS + SVG 排版），**不走 AIGC 底图**。
- **需要真实视频展示** → 图文做不了这件事。停下报人，并给出拍摄方法（拍什么、怎么拍、
  多长、什么画幅），让人决定是拍一段还是换形态。

#### AI 生图的限制

1. **只走实拍风格**：只有对标封面规范是实拍风格、且本地确实没有可用真实物料时才用 AIGC 生图；其他风格一律走 `huashu-design` HTML 设计。
2. **有参考图就带**：把 `ops/materials/` 里的产品 / 场景原件上传成素材 id 再传进去；确实没有任何可用真实物料时才纯文生图，并在 plan 写明「无真实物料，AIGC 补底图」。不许把生成画面说成实拍。
3. **画面里不能有字**：底图 prompt 写明「画面中不要出现任何文字、字母、数字、水印、logo」，
   文字一律用 `huashu-design` HTML 排（§3.8 是同一个道理）。

#### 设计纪律（不遵守会一眼看出是 AI 拼的）

- **三个方向在内部走完，不给人选。** `huashu-design` 的规矩是先想三个**不同范式**的方向
  （骨架不同，不是只换配色），各出封面 + 一张最难内页并排给人挑。没人挑的会话里只渲染
  选中的那个，另外两个各写一句为什么没选，进 plan 的 `styleRationale`。三个候选本身不省，
  省下来的是并排图和等人回答的时间。候选必须落在不同气质（`大胆` / `中性` / `安静`），
  都落同一种等于只想了三个同款。
- **模板装饰要删**：每个标题上方的全大写小标签、`A · B · C` 中点连接、`01/02/03` 编号
  （内容本身不是序列时）、按钮尾巴的 `→`。
- **可读性底线不豁免**：正文对比度 ≥4.5:1，字与控件边框留边距，缩略图上认得出。
- **出完自己看原尺寸**：`xhs_render.mjs` 查不出版式塌掉（网格挤成一列、图表没画出来）。
  逐张打开看，再并排看整组节奏是不是每张一样。

**选题 → 范式（不问人）。** 小红书图文有 8 种范式（`design-styles.md`「小红书图文」），
按选题对：

| 选题在讲什么 | 首选范式 | 备选 |
|---|---|---|
| 原理 / 自然 / 文化长文，要权威感 | 标本志 Specimen Journal | 日报 Daily Paper |
| 自家产品 / App / 品牌露出 | 贴纸本 Product Notebook | 集换卡 Trading Cards |
| 数字结论 / 排行 / 清单 / 对比 | 索引 Index Ink | 信息图 Area Infographic |
| 时间线 / 流水线 / 一组对象排成线 | 长卷 Panorama Strip | 集换卡 Trading Cards |
| 发布 / 复盘 / 方法稿 / 年度总结 | 日报 Daily Paper | 标本志 Specimen Journal |
| 一项一卡、可收集的清单 | 集换卡 Trading Cards | 索引 Index Ink |
| 故事 / 单对象特写 / 金句 | 留白 Blank & Vertical | 标本志 Specimen Journal |
| 构成 / 分布 / 达标率 | 信息图 Area Infographic | 索引 Index Ink |

三个候选按三件事打分：**题材契合**（首选 > 备选 > 其它）× **素材可用度**（范式要真照片 /
截图而素材库里没有，就换一个，别拿占位图当成品）× **还原度**（<90% 的范式要写明哪部分用
纯色块降级，如日报 80%）。前两名同分就用 `date +%S` 取 `S % 候选数` 抽一个；抽到和最近
3 篇交付同范式的，顺延下一个。这条借的是 `huashu-design` 的秒数轮盘，用来抵消模型每次都
往同一个安静极简上偏。

选中的范式名写进 plan 的 `paradigm`，理由和落选的两个写进 `styleRationale`。

#### huashu-design 里跑不了的部分

随包的 huashu-design 有一批 `.py` 脚本要 Python 版 playwright。媒体运行时里有 playwright 和
Chromium，但这些脚本没在它下面验证过。**能用的只有 `scripts/xhs_render.mjs`**（本项目的
Node 移植）。这些不要试：
`polish.py shot`（逐屏打磨截图）、`design_lint.py check`（通用体检）、`offline.py`（内联 CDN）、
`export_deck_*.mjs`（deck 导出，要 pdf-lib / pptxgenjs，本 App 没装）。

替代做法：打磨就看 `xhs_render.mjs` 出的原尺寸 PNG；体检就用它的 ✗ / ! 输出。

## 四、工具不在 / 生成失败：三条路，别自己选第三条

| 情况 | 怎么办 |
|---|---|
| 媒体中心没连 | 报人「去 设置 → 生成通道 连一下」，停在这一步。**不要换通道，不要降级成自己拼** |
| `video_clip` 但 `$MEDIA_PYTHON` 为空 / skill 不在 | 报人「去 设置 → 媒体运行时 下载媒体运行时」，停。**不要换成媒体中心**，也不要退回系统 python（风格和产物都不同） |
| 调用报错（余额不足 / 参数不合法 / 超时） | 重试**最多一次**；还失败就报人，带原始错误。余额不足可以说「去媒体中心看积分」，但不要替用户充值 |
| 生成出来主体变形 / 产品认不出 | 加死锚点重跑，**有人在交互的会话重跑前问一句**（每张都是时间和钱）；无人值守自己判断重跑并写进轮次汇报。见 `visual-director.md` 第七节 |

**换形态不能自己定。** 跨平台的固定形态之间不能降级（抖音 / 快手 / 视频号 / B站只做视频，
不能降成图文，见 `compliance-gate.md`）。只有同一平台允许的形态之间才可换，且必须人点头，
并按 `compliance-gate.md` 的兜底选项走、在台账上写 `--downgrade-note`（`05-OPS.md` 有口径）。
自己悄悄换 = 用户以为拿到的是要求的形态。

## 五、产物落盘

1. 媒体中心通道直接 `$VC download "$TASK_ID" --out "ops/assets/$ASSET_ID"`，图片和视频同一句；
   huashu-art-motion 通道的 `deliver.py --out` 指到同一个目录。**产物只能落在 `ops/assets/<assetId>/`**，文件名带角色
   （`cover.png` / `shot-01.mp4` / `vo.mp3`）。
2. 台账里图片走 `--image`，成片走 `--video` —— **两者不同列**，别把视频塞进 `--image`。
3. 源物料的路径记进 `--source-ref`，下一轮才知道这条成品用了哪批原图。

```bash
hamuna ops update asset "$ASSET_ID" \
  --video "ops/assets/$ASSET_ID/shot-01.mp4" \
  --source-ref "ops/materials/折叠桌-正面.jpg"
```

## 六、本文件不管什么

- **画什么、怎么构图、锚点怎么写** — `visual-director.md`。
- **什么时候可以调付费生成** — `SKILL.md` 的预览硬门（拼图确认过才行）。
- **生成前的合规** — `compliance-gate.md`。脚本没过关就调生成 = 花钱做一个不能发的东西。
