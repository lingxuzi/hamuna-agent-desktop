# 生成通道：谁来画、谁来拍、谁来配音

> **方法论来源**：本项目自研（Easel / Beav 都不管"用哪个工具生成"）—— 没有上游要同步。
> 图文排版一档借 `bundled-skills/huashu-design`（花叔Design，MIT），它是设计规范来源，
> 通道本身仍是本项目自己的决定。

`visual-director.md` 管**画什么**（分镜、锚点、封面表）。这份管**拿什么去画**，
以及没有工具可用时怎么办。

## 〇、先判形态，视频再判商业性

通道由**产物形状**决定；只有视频这一种形状有两条通道，图片和长文各只有一条。
视频走哪条，看**这条内容是不是商业内容** —— 这不是偏好问题：lemo 的风格与指南是
**CC-BY-NC-4.0**，商业内容用 lemo 就是侵权（§0.2）；反过来媒体中心按秒扣积分，
拿它做纯讲解既贵又画不像。

| `form` | 通道 | 产物 |
|---|---|---|
| `image_text` / `image_only` | **huashu-design HTML 排版 → `xhs_render.mjs` 出图（§3.9）**。**图文不出「正常 AI 图」** —— 交付物是有设计感的多图卡片，文字和版式是主体。真实素材取自 `ops/materials/`；AI 生图只在缺必要画面时补，且**必须带参考图** | 逐张 PNG（封面 + 内页），画布由 `formAspect` 定 |
| `text_only` | 不调生成，直接写 | 长文 |
| `video_aigc` | **媒体中心视频（§三）** | 逐镜生成 → `hamuna media concat` 拼接 |
| `video_clip` | **lemo（§0.1）** | 一次出成片，不拼接。**有档案素材就剪档案，没有就纯代码渲染** |

视频的商业性判据落在**题材**上，不落在「哪条通道顺手」上：

| 题材 | 例 | 通道 |
|---|---|---|
| **商业** | 带货、种草、品牌广告、短剧、甲方交付 | `video_aigc` → 媒体中心 |
| **非商业** | 知识讲解、科普、真实视频讲解、数据可视化、档案剪辑 | `video_clip` → lemo |

判据来自 `topic.note` / `direction.brief` 里写的内容；判不出来就问人「这条是商用吗」，
别自己挑一档。

**已经定下的 `form` 和题材对不上**（例：带货选题被定成 `video_clip`）→ **停下报人**，
说明冲突在哪、按题材应该是哪一档，让人拍板。不要硬按 `form` 走（那等于用 lemo 做商业内容），
也不要顺手改 `form` —— 就算开了「允许 Agent 自动定形态」，这里也是用户可能正因为这个冲突
才发现自己选错了档的时候。

配套两条硬约束：

- **商业视频只能走媒体中心。** 没连就停下报人，不许改用别的生成工具，更不许拿 lemo
  顶替 —— 那不只是产物不同，是**侵权**。
- **非商业视频只能走 lemo。** 不能因为「媒体中心更顺手」就换过去：那一档要的是讲清楚，
  AIGC 生成的画面只会把讲解变成配图集。

形态还没定、或视频题材看不出商业性 → 停下报人，不要自己挑一档。

### 0.1 lemo 通道怎么调

lemo 是随包带的插件（`lemo-opuscar`），库在 `$HOME/.hamuna/lemo/library`。完整用法看
`bundled-plugins/lemo-opuscar/skills/lemo-opuscar/SKILL.md`，这里只记 ops 这一侧要守的：

```bash
LIB=$HOME/.hamuna/lemo/library
ls "$LIB/AGENTS.md"          # 不在就停下报人，不要 git clone / 不要跑 setup.sh
cd "$LIB" && node core/render/video.mjs "<项目绝对路径>" --out "<项目>/out/video.mp4" --size <WxH>
```

- **画幅只从 `topic.formAspect` 映射**，不新增任何推断（`05-OPS.md` 红线）：

  | `formAspect` | `--size` |
  |---|---|
  | `9:16` | `1080x1920` |
  | `1:1` | `1080x1080` |
  | `16:9` | `1920x1080` |

  `formAspect` 为空 → 停，报人「先在面板上选画幅」。视频类形态也**不许**自己定画幅。
- **风格怎么选见 §0.3**。从 `$LIB/styles/README.md` 里查，不要凭记忆写风格名。用户没说
  风格时挑两三个贴题的给人选，别自己定死。风格清单很长（99 个），**不要抄进 plan**，
  只写选中的那个文件夹名。
- **`style.json` 里 `"needs": ["image-generation"]` 的风格用不了**（`styles/README.md`
  里名字后面带 ✦ 的那些）。它们要用 Codex CLI 出图，本 App 不保证装。遇到就换一个不带 ✦
  的风格，并说明为什么换。
- **lemo 出的片子不花积分**，但也不走媒体中心 —— 不要为了「统一账单」把 `video_clip`
  硬塞回媒体中心。
- lemo 的 `mux.sh` 要 `sh`。Windows 上没有可用的 `sh` 就报「lemo 通道不可用」，
  **不要退化成媒体中心**（风格完全不同，用户会以为拿到的是 lemo 的片子）。
- **`mux.sh` 只认 ffmpeg ≥ 7。** 报 `needs ffmpeg 7 or newer` 不是音频有问题，是
  PATH 上排到了系统那份旧 ffmpeg（Ubuntu 24.04 自带 6.1）。随包那份是 master 构建，
  已在 PATH 上 —— 报这句就把随包的排到前面，不要拿旧 ffmpeg 硬转（两次 loudnorm
  的增益目标对不上，成片音量会差好几 dB）。

### 0.2 许可证限制：只做非商业选题

lemo 的风格与指南是 **CC-BY-NC-4.0**，只能用于非商业用途。台账里没有商业 / 非商业字段，
所以这条**没有机械约束**，判断依据只有 `topic.note` / `direction.brief` 里写的内容。

- 看得出来是商用（带货、品牌广告、付费课程、甲方交付）→ **停下报人**：`video_clip` 这一档
  没有可用的通道，请人决定是改形态（`video_aigc` 走媒体中心）还是放弃。**这个改动由人拍板**，
  就算有「自动定形态」授权也不要顺手改 —— 那是在用户不知情时替他做了商业决策。
- 看不出来 → 问人一句「这条是商用吗」，别自己假定。
- 拿不准又联系不上人 → 停在 plan 阶段报人，不要先生成再补问。

### 0.3 选题 → 风格

99 个风格按**选题要讲什么**归并成十组。这张表是起点不是判据：同一个选题落在两组之间时，
读那两组候选的 `style.json` 里 `uses` 再定。

| 选题在讲什么 | 首选分类 | 代表 slug |
|---|---|---|
| 原理 / 机制（东西怎么运作） | 线稿图解 | `teardown` `hardcore-info` `precise-mechanism` |
| 流程 / 操作教程 | 速写板书 + 线稿图解 | `marker-paper` `ipad-sketch` `instruction-manual` |
| 数学 / 物理概念 | 速写板书 + 发光线条 | `chalkboard` `sketchnote` `oscilloscope-math` |
| 科学 / 自然科普 | 绘画插画 + 仪器实证 | `colored-pencil` `watercolor` `microscope` |
| 数据 / 对比 / 趋势 | 数据地图 | `dataviz` `data-physical` `spreadsheet` |
| 地理 / 城市 / 网络 | 数据地图 | `map-explainer` `transit-map` `white-model` |
| 历史 / 档案 / 实物考证 | 仪器实证 + 剪辑纪实 | `archive-lighttable` `newsreel` `vintage-collage` |
| 抽象方法论 / 框架 | 平面排版 | `swiss-motion` `bauhaus-shapes` `pictogram-motion` |
| 产品 / 硬件发布 | 立体微缩 + 线稿图解 | `glass-product` `teardown` `blueprint` |
| 文化 / 传统 / 节日 | 传统工艺 | `ink-wash` `papercut-red` `ukiyoe` |

**`video_clip` 收两种活**，按手里有没有档案素材分：

- 有真实档案影像 / 老照片 / 文档 → 从**剪辑纪实**那 8 个里挑（这批风格要素材，`STYLE.md`
  的 `demo/tools/` 才有 `footage.py` 这类登记脚本）。
- 没有素材，讲的是原理 / 数据 / 概念 → 走上面表里任意一组，**纯代码渲染，不吃素材**。
  `scenes[]` 里 `materialRef` 留空，用 `onScreenText` + `narration` 撑内容。

这张表里不出现的风格也能选（比如做游戏主题内容挑 `pixel-rpg`），表只覆盖最常见的十类。

**三条淘汰规则，先过再挑：**

1. `style.json` 里 `"needs": ["image-generation"]` 的用不了 —— 就是 `styles/README.md`
   名字后面带 ✦ 的 3 个（`comic-history` / `manga-panels` / `text-flash-cuts`）。它们要
   外部出图工具，本 App 不保证装。选中了就换，并说明为什么换。
2. `my-style` 不是风格，是用户自建风格的模板（`uses` 写的是「Use one / Use two」）。跳过。
3. `flow-field` 只在**有阈值可比**的流量上讲得通（季风、洋流、洪水水位）。拿它讲抽象概念
   （「复利的力量」）会得到一屏没有意义的乱线 —— 换 `dataviz` 或 `swiss-motion`。

## 一、通道只有两条，没有第三条

| 通道 | 怎么算开着 | 谁用 |
|---|---|---|
| 媒体中心（video-canvas） | App 的 设置 → 生成通道 已连接 | 商业内容的全部图片与视频（含 `image_text` / `image_only` / `video_aigc`） |
| lemo（随包插件） | `$HOME/.hamuna/lemo/library/AGENTS.md` 存在 | 非商业内容的 `video_clip` |

**媒体中心没连就停，不要换通道。** 报人「video-canvas 未连接，去 设置 → 生成通道 连接」，
然后停在这一步。会话里装了什么 `mcp__*` 生成工具都不作数 —— 这条流水线的生成一律走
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

- 先 `$VC upload <path>` 拿数字 id，再 `create --image <id>`。**路径和 id 不能混**，
  见 §3.3。
- 视频多镜 / 首尾帧：模型 `capabilities.ops` 里含 `i2v` / `omni` 才收参考图；
  有明确起终点语义的两张图才用首尾帧那一档。
- 图片：同样要上传原图，用**能收参考图的那一档**（`$VC models --kind image` 里
  `refs.image: on` 且 `ops` 不止文生图）。只有纯文生图能力的模型会**必然把产品画歪**，
  不能拿来做产品图 —— 换模型，不要凑。
- **没有产品实拍**（只翻到描述性 note、或者原件根本不在）→ 停下问人。**不要用生成画面
  顶替真实产品**，那正是这条流水线要解决的问题。

## 三、媒体中心通道（App 的 设置 → 生成通道 已连接时走）

这是用户自己搭的生成平台，走 HTTP。**所有图片和 `video_aigc` 视频都走它**，没有别的候选。

### 3.1 凭据从哪来：App 管，脚本只借一个 Bearer

**凭据不落在工作区里。** 整台机器上只有 App 的 Global Sidecar 持有 video-canvas 的
OAuth 凭据（`~/.hamuna/mcp_oauth_state.json` 里 `serverId='video-canvas'` 那一格，mode 600），
续期也是它一个进程在做。

**为什么不能放工作区自己 refresh**：平台每次 refresh 都轮换 refresh token、旧的立即撤销。
App 和脚本各持一把、各自 refresh，就会每小时互相撤销对方刚拿到的那一把 —— 表现为
「跑着跑着突然要求重新授权」，且看不出是谁干的。所以脚本**没有 refresh 能力**，
每次用之前向 App 要一份**已经可用的** Bearer：

```bash
hamuna vc token --json
# → { "success": true, "data": { "accessToken": "…", "baseUrl": "https://canvas.vbing.site" } }
```

脚本 `video-canvas.mjs` 每个子命令内部都先跑这一步，你**不用手动取令牌**，更不要把
token 打进日志、提示词或产物里。

**连接 / 断开 / 换账号，都在 App 的 设置 → 生成通道 里做**（OAuth 登录，用户在
video-canvas 注册的账号）。Agent 不连接、不建凭据、不猜地址：

- 报「video-canvas 未连接」→ 让用户去 设置 → 生成通道 → 填平台地址 → 连接。
- 别自己造一个 `baseUrl`、别去猜账号密码 —— 那是对着一个不存在的通道空转。

**不要打印 token / accessToken 的任何片段到输出。** 汇报只说布尔值（有没有拿到）和 baseUrl。

### 3.2 用附带的小脚本调用，不要手写 curl

`references/video-canvas.mjs` 是这条通道的唯一入口。**不要手写 curl**，也不要假设系统有 `jq`
（Windows 默认没有，而应用自带 Node，`node` 在 PATH 里）：

```bash
VC="node .claude/skills/ops-produce/references/video-canvas.mjs"
```

它替你做三件手写 curl 会做错的事：包 `{code,msg,data}` 的判断（`code !== 0` 即失败）、
取 Bearer（每次向 `hamuna vc token` 要，`401` 时重取一次，不自己 refresh）、
把素材 id 当数字而不是路径（传路径直接报错并给出正确做法）。

**取令牌不用单独跑一步** —— 每个子命令内部先向 App 要。要不到就按「未连接」报人，
让用户去 设置 → 生成通道 连。

### 3.3 上传真实物料，拿素材 id

```bash
IMAGE_ID=$($VC upload "ops/materials/折叠桌-正面.jpg")   # 打印数字 id
```

- 单文件上限 200MB；只收 image / video / audio。
- 打印的是**数字 id**，后面 `--image` / `--video` / `--audio` 要的就是它，**不是路径**。
  这是最容易错的一步：把路径传进去，后端按「素材不存在」拒，报错长得像「模型不支持参考图」，
  接着就会被误判成「只能文生视频」，产品于是画歪。
- **图片和视频同一条上传路径**，返回的 id 在两个 `kind` 里都能用。

### 3.4 先看模型能力，再决定怎么生成

```bash
$VC models --kind video        # 视频模型（默认）
$VC models --kind image        # 图片模型
```

**图片和视频各看各的** —— 两个模型列表不通用，`--kind image` 的模型不能用 `--kind video` 的
参数名，反过来也一样。

每个模型给 `key` / `label` / `capabilities`。**从能力里选，不要背模型名**：

| 字段 | 怎么用 |
|---|---|
| `capabilities.ops` | 能用的生成方式。要带产品图就必须含图生那档（视频 `i2v` / `omni`，图片同理）；只有纯文生（`t2v` / `t2i`）的模型做不了产品图 |
| `capabilities.refs.image` | `on` + `max`：能收几张参考图、单张多少 MB |
| `capabilities.prompt.max_length` | 提示词字符上限，超了会被拒 |
| `capabilities.params` | 可传的生成参数（画幅 / 时长 / 分辨率…），**取值范围只认这里** |
| `capabilities.prompt_format` | `seedance` / `h3` = 支持多镜写法（见 3.6，只有视频有） |

命中多个就选 `label` 里明确写着产品/参考图的那个；说不清就问人，**不要按价格猜**。

**用哪个模型，默认听用户在 设置 → 生成通道 里选的那一个**（`hamuna vc status` 的
`imageModel` / `videoModel`）。`models` 末尾那行「当前选择」就是它，`create` 不传
`--model` 时用的也是它。只有当这一镜确实需要换一个模型（用户说要换，或能力对不上）
才在 `create` 上显式写 `--model`，并在汇报里说明换成了哪个、为什么。

### 3.5 提交生成

视频：

```bash
TASK_ID=$($VC create --kind video \
  --op i2v \
  --prompt-file /tmp/shot-01.txt \
  --image "$IMAGE_ID" \
  --param ratio=9:16 \
  --key "$ASSET_ID-shot-01")
```

图片：

```bash
TASK_ID=$($VC create --kind image \
  --op "<从 models --kind image 的 ops 里挑的图生那档>" \
  --prompt-file /tmp/cover.txt \
  --image "$IMAGE_ID" \
  --param "<该模型 params 里 open:true 的画幅参数>=<formAspect>" \
  --key "$ASSET_ID-cover")
```

图片模型的画幅参数名和视频不一样（有的叫 `ratio`、有的叫 `aspect_ratio`、有的只给几档枚举），
**照 `$VC models --kind image` 打出来的那一行写**，别照抄视频那条命令。

- **`--kind` 不给就是 `video`。** 出图必须显式写 `--kind image`，否则平台按视频模型去建任务，
  报的是「模型不存在」，看着像模型被下架了。
- **`--key` 一定要给，且要稳定。** 它是 `Idempotency-Key`：同一个键重发返回同一个任务、
  只冻结一次积分，所以网络抖动重试是安全的。键用 `<素材id>-<角色>-<镜号>`；
  **不给的话脚本会退回时间戳**，那等于每次重试都新建一条并再扣一次费。
- `--op` 不带时取 `capabilities.ops` 第一种。带产品图必须显式写图生那一档。
- `--image` / `--video` / `--audio` 都是**素材 id**，可重复；种类和数量按 `capabilities.refs` 收。
- `--param k=v` 的参数名**只认 `capabilities.params` 里 `open: true` 的**（图片模型和视频
  模型的参数名常常不一样，别照抄）。`open: false` 的传了会被静默丢掉、按它的 `default` 跑 ——
  `$VC models` 把这两类分两行打出来。数字参数写数字（`--param seconds=5`），脚本会转成数值 ——
  平台的 number 参数不收字符串。
- **模型的「生成数量」参数（`fanout`，常叫 `count`）>1 时，`--node-id` 要给同样多条**：
  平台按节点逐个建任务、条数必须等于生成数量，少一条整单被拒。一次只生一个可以不传。
- **提示词用 `--prompt-file`**：多行、含引号、含反引号时命令行会把它嚼坏。长提示词一律走文件。
- 成功时打印 task id 到 stdout，逐节点结果到 stderr。**每个节点单独判** ——
  平台收下请求就回 202，`402` 积分不足 / `429` 并发满都藏在 item 的 `error` 里。
  任何一个节点失败，脚本以 `2` 退出。

### 3.6 轮询与取产物

```bash
$VC poll "$TASK_ID" --wait      # 阻塞到终态，超出预期的长任务自己带 --interval 30
$VC download "$TASK_ID" --out "ops/assets/$ASSET_ID"
```

`status` 到 `succeeded` 才有产物；`failed` / `canceled` / `expired` 都按失败处理，
`error_message` 是原因。`outputs[]` 每项 `{asset_id, url, media_type, duration_ms, width, height}`，
脚本按 `shot-01.mp4` / `shot-01.png` 这类名字下到 `--out`，并把落盘路径逐行打印。

**还有一档「不知道」**：`poll` 超时、status 卡在 `queued` / `running`、网络断在提交之后、
脚本非 0 退出但 stderr 里没有 `error_message`、产物下不下来。这几种都归到素材的
`failed` 状态，原因写进 `--note`，**不许自动重新提交** —— 生成按次扣积分，结果未知时
重提等于赌一次双扣。台账怎么写见 `ops-produce/SKILL.md` 的「生成结果未知就写 `failed`」。

**脚本给的是 `shot-NN`，不带角色。** 下完按角色改名（`cover.png` / `illustration-01.png` /
`shot-01.mp4`）—— 台账和下一轮都按角色找文件，`shot-01.png` 说不出它是封面还是配图。

`url` **可能是相对路径** `/files/...`（平台本地存储默认不给站点前缀），脚本会用 `baseUrl` 补齐。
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
  - **音轨必须全有或全无**。混拼会让音画在无声片段处错位。agnes 的产物**自带音轨**
    （2026-12-05 实测，见 §3.7），所以「都走 agnes」天然满足这一条；seedance 是否出音轨
    取决于 `generate_audio`，要混就整批同档位，别一半开一半关。

  输出是重编码后的 H.264/AAC，不是原样拼接 —— 这是为了能统一不同模型的产物。
  拼完才算 `--video` 的落点；**没拼出来的 N 个文件不是成片，不许当 `--video` 交**。

**2026-12-04 实测：这条通道当前两个视频模型都没有 `prompt_format` 字段。**
`agnes-video-2.5-flash` 与 `doubao-seedance-2-5-260628` 的 `capabilities` 只有
`ops` / `refs` / `prompt` / `params` 四项，**不存在多镜写法**。所以「一条消息出一个多镜视频」
在这条通道上做不到，不是「换个模型就有」—— 换模型得先看它的 `capabilities` 里真的出现
`prompt_format`，没出现就还是单镜。多镜头成片靠拆成多个任务再 `hamuna media concat` 拼。

**单镜时长上限也不是 15 秒，是两个模型各自的 `params.duration.max`：**

| 模型 | 时长范围 | 说明 |
|---|---|---|
| `agnes-video-2.5-flash` | 5–12 秒 | 默认 12 |
| `doubao-seedance-2-5-260628` | 5–10 秒 | 默认 5 |

`SKILL.md` 里「单镜控制在 15 秒内」说的是**不得超过**，不是「能生成 15 秒」。
真按 15 秒写进 plan，会撞到模型的 max 被拒或被截断。**写 plan 时按上表的 max 排时长。**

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
- **BGM 同理合不进去。** 视频的 BGM 只能在**发布时**用平台曲库选（`ops-publish` 第 5 步
  的图文音乐入口；视频发布页有自己的音乐入口）。生成阶段写进 plan 的 `bgmMood`
  只是给发布时挑曲子用的意图记录，**不是**生成参数，也没有任何通道能把音频文件
  合进 mp4。

### 3.8 封面文字：本地合成，不进模型

图片模型写中文几乎必然出错（错字、缺笔画、糊成一团），而且一次付费生成改不了。所以
**模型只出无字底图，文字由本机 sharp 叠上去**。

**底图 prompt 必须写**「画面中不要出现任何文字、字母、数字、水印、logo」。出图后先看：
底图上多出任何一个字，这张就作废重跑 —— 叠上去的字和模型画出来的字会叠在一起。

```bash
cat > /tmp/cover.txt <<'EOF'
<底图 prompt，含上面那句禁止文字>
EOF

$VC create --kind image --op <图生那档> --prompt-file /tmp/cover.txt \
  --image "$PRODUCT_ID" --param "<画幅参数>=<formAspect>" --key "$ASSET_ID-cover-base"
$VC poll "$TASK_ID" --wait
$VC download "$TASK_ID" --out "ops/assets/$ASSET_ID"
mv "ops/assets/$ASSET_ID/shot-01.png" "ops/assets/$ASSET_ID/cover-base.png"

node .claude/skills/ops-produce/references/cover-text.mjs \
  --in "ops/assets/$ASSET_ID/cover-base.png" \
  --out "ops/assets/$ASSET_ID/cover.png" \
  --title "主标题" --subtitle "可选副标题" --position bottom
```

| 参数 | 用法 |
|---|---|
| `--title` | 必填。压到 12 字以内（`hook-title-formulas.md` 挑），超了自动折行 |
| `--subtitle` | 可选。一行补充；字号是标题的 55% |
| `--position` | `top` / `bottom`，默认 `bottom`。**必须和底图留的负空间对上** —— 底图左上留了空就往 `top` |
| `--color` | 字色，默认 `#ffffff`。浅底上用深色字（`#1a1a1a`），描边跟着字色走 |

**字号按短边 6.5% 算，不写死 px**，所以 9:16 / 1:1 / 16:9 同一份命令都能用。
描边跟字色同色，作用是在缩略图上把字形撑粗一号；能不能读得出靠的是底图留的负空间。

**出图后自己看一眼再报人**：字有没有溢出、贴不贴边、缩略图上认不认得出。
`cover-base.png` 留着 —— 换文案重叠不用再花一次积分。

### 3.9 图文：huashu-design 排版出图，不出「正常 AI 图」

`image_text` / `image_only` 的交付物是**有设计感的多图卡片**，文字和版式是主体。
需求原话是「不要出正常图，有设计感的多图拼接+文字」。所以：

| 要什么 | 走哪 |
|---|---|
| 版式、字体、网格、色彩系统 | **`huashu-design` skill**（随包，`~/.hamuna/skills/huashu-design`） |
| 真实产品 / 场景 / 人物画面 | `ops/materials/` 里的原件，或带参考图生成（§二） |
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
16:9 是横版，小红书用不上 —— 那是给视频号和公众号配图的。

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

- **有真实产品图** → 先 `$VC upload` 拿素材 id（§3.3），生成时当参考图传进去。不要纯文生图。
- **画面只是氛围 / 背景 / 抽象纹理** → HTML + CSS 自己画（渐变、噪点、网格、SVG 图形）。
  这一档本来就更像设计稿，比生成图更可控。
- **必须有真实画面但 `ops/materials/` 里没有** → **停下报人**，说清缺什么（「缺产品正面图」），
  不要拿生成图顶替。§二 那条「不许用生成画面顶替真实产品」在这里同样成立。
- **需要真实视频展示** → 图文做不了这件事。停下报人，并给出拍摄方法（拍什么、怎么拍、
  多长、什么画幅），让人决定是拍一段还是换形态。

#### AI 生图的三条限制

1. **只在必要时**：缺一张必须有的真实画面，且素材库里没有。
2. **必须带参考图**：把 `ops/materials/` 里的产品 / 场景原件上传成素材 id 再传进去。
   纯文生图一定画歪，且没法解释给用户。
3. **画面里不能有字**：底图 prompt 写明「画面中不要出现任何文字、字母、数字、水印、logo」，
   文字一律 HTML 排（§3.8 是同一个道理）。

#### 设计纪律（不遵守会一眼看出是 AI 拼的）

- **先过设计三方向门再动手**：`huashu-design` 要求出三个方向给人选。图文素材不豁免 ——
  这是它整份 skill 的核心纪律，跳过就会做出「AI 模板味」的东西。
- **模板装饰要删**：每个标题上方的全大写小标签、`A · B · C` 中点连接、`01/02/03` 编号
  （内容本身不是序列时）、按钮尾巴的 `→`。
- **可读性底线不豁免**：正文对比度 ≥4.5:1，字与控件边框留边距，缩略图上认得出。
- **出完自己看原尺寸**：`xhs_render.mjs` 查不出版式塌掉（网格挤成一列、图表没画出来）。
  逐张打开看，再并排看整组节奏是不是每张一样。

#### huashu-design 里跑不了的部分

随包的 huashu-design 有一批 `.py` 脚本要 Python 版 playwright，lemo 的 venv 里没有。
**能用的只有 `scripts/xhs_render.mjs`**（本项目的 Node 移植）。这些不要试：
`polish.py shot`（逐屏打磨截图）、`design_lint.py check`（通用体检）、`offline.py`（内联 CDN）、
`export_deck_*.mjs`（deck 导出，要 pdf-lib / pptxgenjs，本 App 没装）。

替代做法：打磨就看 `xhs_render.mjs` 出的原尺寸 PNG；体检就用它的 ✗ / ! 输出。

## 四、工具不在 / 生成失败：三条路，别自己选第三条

| 情况 | 怎么办 |
|---|---|
| 媒体中心没连 | 报人「去 设置 → 生成通道 连一下」，停在这一步。**不要换通道，不要降级成自己拼** |
| `video_clip` 但 lemo 库不在 | 报人「lemo 通道不可用」，停。**不要换成媒体中心**（风格完全不同） |
| 调用报错（余额不足 / 参数不合法 / 超时） | 重试**最多一次**；还失败就报人，带原始错误。余额不足可以说「去媒体中心看积分」，但不要替用户充值 |
| 生成出来主体变形 / 产品认不出 | 加死锚点重跑，**需要重跑问一句再跑**（每张都是时间和钱），见 `visual-director.md` 第七节 |

**降级只能由人决定。** 真要退回 `image_text` 做，必须人点头，并在台账上写
`--downgrade-note`（`05-OPS.md` 有口径）。自己悄悄降级 = 用户以为拿到的是视频。

## 五、产物落盘

1. 媒体中心通道直接 `$VC download "$TASK_ID" --out "ops/assets/$ASSET_ID"`，图片和视频同一句；
   lemo 通道由 `--out` 指到同一个目录。**产物只能落在 `ops/assets/<assetId>/`**，文件名带角色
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
