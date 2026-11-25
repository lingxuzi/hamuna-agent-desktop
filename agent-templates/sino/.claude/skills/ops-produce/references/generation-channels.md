# 生成通道：谁来画、谁来拍、谁来配音

> **方法论来源**：本项目自研（Easel / Beav 都不管"用哪个工具生成"，两边没有对应文件）——
> 没有上游要同步，改这里不用看别处。

`visual-director.md` 管**画什么**（分镜、锚点、封面表）。这份管**拿什么去画**，
以及没有工具可用时怎么办。

## 一、先看开了哪条通道，再决定怎么调

两条通道，**只看当前真的开着的**：

| 通道 | 怎么算开着 | 适合 |
|---|---|---|
| MCP 工具 | 工具列表里真有 `mcp__*` 生成工具 | 交互式会话，用户在场 |
| video-canvas（HTTP） | 工作区里有 `.config/video-canvas.json` | 无人值守轮次 / 要指定画幅和生成方式 |

两条都开着就**让用户挑**，不要自己替他选（价格和产物形状不一样）。
两条都没开 → 这一轮做不了 `video_aigc`，走第四节。

**不要凭记忆写工具名。** 当前会话里能用的生成工具，就是工具列表里真实存在的那些 `mcp__*`。

1. 看工具列表，按能力分三档：**出图** / **出视频** / **出语音**（TTS）。
2. 每一档可能不止一个来源（内置的、用户自己装的第三方）。挑**当前会话真的有**的那个。
3. 工具的参数怎么传，以它的**工具描述**为准 —— 版本会改参数名，记忆里的签名不作数。

**sino 常见的 MCP 三档（供对照，不是唯一答案）：**

| 能力 | 工具名前缀 | 典型工具 | 备注 |
|---|---|---|---|
| 出图 | `mcp__multimedia-creator__` | `agnes25_image_generate` / `agnes25_image_edit` | 跟随工作区默认启用；`_edit` 才是能带参考图的那个 |
| 出视频 | `mcp__multimedia-creator__` | `agnes25_video_generate` | 有 `text` / `keyframe` / `reference` 三种模式 |
| 出语音 | `mcp__edge-tts__` | `text_to_speech` / `list_voices` | 内置，需用户开启 |
| 出图（备选） | `mcp__gemini-image__` | `generate_image` / `edit_image` | 内置，需用户开启；**只能文生图，收不了参考图** |

## 二、真实物料怎么进画面

用户的要求是**画面里的产品必须是资产库里真实的那个**，不是"长得像"。

流程始终是：`ops/materials/` 里的原件 → 当**参考图**传进生成工具 → 生成。

**参考图必须真的传进去，不能只在 prompt 里描写。** 每张要在 prompt 里写明角色
（`visual-director.md`「主体锚点与环境锚点」）：

```
图 1：产品形状与材质参照（折叠桌，桌面纹理和卡扣结构以此为准）
图 2：场景氛围参照
```

- **视频**：用参考图引导模式（`reference` 类），把产品图放进 `images[]`，prompt 里用
  `<Picture 1>` 这类占位符指回它。有明确起终点语义的两张图才用首尾帧模式。
- **图片**：必须用**能接收本地文件路径**的工具（`agnes25_image_generate` / `agnes25_image_edit`
  都有 `image_paths`），而不是纯文生图 —— 纯文生图必然把产品画歪。
  ⚠️ `gemini-image` 的 `edit_image` **不能**当参考图通道：它只接受自己上一轮生成的 `contextId`，
  传不进 `ops/materials/` 的原件。没装 multimedia-creator 时它只能做纯文生图，不能做产品图。
- **没有产品实拍**（只翻到描述性 note、或者原件根本不在）→ 停下问人。**不要用生成画面
  顶替真实产品**，那正是这条流水线要解决的问题。

## 三、video-canvas 通道（`.config/video-canvas.json` 存在时才走）

这是用户自己搭的生成平台，走 HTTP。**它只是通道之一，不是默认通道** —— 文件不在就整条跳过。

### 3.1 凭据从哪来

`.config/video-canvas.json`（`.gitignore` 已把它划成凭据区，**绝不提交**）：

```json
{
  "baseUrl": "https://canvas.vbing.site",
  "username": "…",
  "password": "…"
}
```

也接受只放令牌的形式：`{"baseUrl": "…", "token": "…", "expireAt": 1765700000}`。
两种都写了优先用令牌，过期了再拿账号密码换。

**这个文件归用户建，我不建。** 缺文件 = 这条通道没开，别猜地址、别猜账号。
缺字段就在汇报里点名要哪个。

### 3.2 用附带的小脚本调用，不要手写 curl

`references/video-canvas.mjs` 是这条通道的唯一入口。**不要手写 curl**，也不要假设系统有 `jq`
（Windows 默认没有，而应用自带 Node，`node` 在 PATH 里）：

```bash
VC="node .claude/skills/ops-produce/references/video-canvas.mjs"
```

它替你做三件手写 curl 会做错的事：包 `{code,msg,data}` 的判断（`code !== 0` 即失败）、
令牌缓存（72 小时，`401` 只重登一次）、把素材 id 当数字而不是路径（传路径直接报错并给出正确做法）。

**取令牌不用单独跑一步** —— 每个子命令内部先取，缺失或快过期才登录。

### 3.3 上传真实物料，拿素材 id

```bash
IMAGE_ID=$($VC upload "ops/materials/折叠桌-正面.jpg")   # 打印数字 id
```

- 单文件上限 200MB；只收 image / video / audio。
- 打印的是**数字 id**，后面 `--image` 要的就是它，**不是路径**。
  这是最容易错的一步：把路径传进去，后端按「素材不存在」拒，报错长得像「模型不支持参考图」，
  接着就会被误判成「只能文生视频」，产品于是画歪。

### 3.4 先看模型能力，再决定怎么生成

```bash
$VC models                     # 默认 kind=video
```

每个模型给 `key` / `label` / `capabilities`。**从能力里选，不要背模型名**：

| 字段 | 怎么用 |
|---|---|
| `capabilities.ops` | 能用的生成方式。要带产品图就必须含 `i2v` 或 `omni`；只有 `t2v` 的模型做不了产品图 |
| `capabilities.refs.image` | `on` + `max`：能收几张参考图、单张多少 MB |
| `capabilities.prompt.max_length` | 提示词字符上限，超了会被拒 |
| `capabilities.params` | 可传的生成参数（画幅 / 时长 / 分辨率…），**取值范围只认这里** |
| `capabilities.prompt_format` | `seedance` / `h3` = 支持多镜写法（见 3.6） |

命中多个就选 `label` 里明确写着产品/参考图的那个；说不清就问人，**不要按价格猜**。

### 3.5 提交生成

```bash
TASK_ID=$($VC create \
  --model "<从 models 里挑的 key>" \
  --op i2v \
  --prompt-file /tmp/shot-01.txt \
  --image "$IMAGE_ID" \
  --param ratio=9:16 \
  --key "$ASSET_ID-shot-01")
```

- **`--key` 一定要给，且要稳定。** 它是 `Idempotency-Key`：同一个键重发返回同一个任务、
  只冻结一次积分，所以网络抖动重试是安全的。键用 `<素材id>-shot-<镜号>`；
  **不给的话脚本会退回时间戳**，那等于每次重试都新建一条并再扣一次费。
- `--op` 不带时取 `capabilities.ops` 第一种。带产品图必须显式写 `i2v` / `omni`。
- `--image` / `--video` / `--audio` 都是**素材 id**，可重复；种类和数量按 `capabilities.refs` 收。
- `--param k=v` 的参数名**只认 `capabilities.params` 里 `open: true` 的**。`open: false` 的
  传了会被静默丢掉、按它的 `default` 跑 —— `$VC models` 把这两类分两行打出来。
  不要照抄别的模型的参数名。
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
脚本按 `shot-01.mp4` 这类名字下到 `--out`，并把落盘路径逐行打印。

`url` **可能是相对路径** `/files/...`（平台本地存储默认不给站点前缀），脚本会用 `baseUrl` 补齐。
自己手写下载就得拼 `baseUrl + url`，直接 `fetch(url)` 在 Node 里会抛 `Failed to parse URL`。

**一次生成 = 一个视频文件。这块没有拼接能力**（平台不对外提供，本机也没有 ffmpeg）：

- 模型 `prompt_format` 是 `seedance` / `h3` 时，可以在**一个 prompt 里**写完整分镜序列，
  一次出一个多镜视频 —— 这是唯一「一条消息一个文件」的多镜做法。
- 拆成多个任务 = 得到 N 个单独文件，**没有任何通道能把它们接起来**。
  那不是成片，不许当 `--video` 交、不许说「已经拼好了」。停下报人：
  「这个模型不支持多镜，要么换成 seedance / h3 写法，要么这条只做一个镜头」。

### 3.7 音轨

`outputs[].media_type` 只说 `video`，**分辨不出有没有声音**。所以：

- 不确定就**按默片报**，不要写「带音画成片」。
- 需要口播 / 配音时：`edge-tts` 出的音轨**没有通道能合进 mp4**（同 3.6，没有拼接）。
  → 报人「模型没出音轨，且没有合成通道」，不要假装已经合成了。

## 四、工具不在 / 生成失败：三条路，别自己选第三条

| 情况 | 怎么办 |
|---|---|
| 没有对应能力的工具（未启用） | 报给人「缺出视频通道，需要开启 X」。**不要降级成自己拼** |
| 调用报错（余额不足 / 参数不合法 / 超时） | 重试**最多一次**；还失败就报人，带原始错误 |
| 生成出来主体变形 / 产品认不出 | 加死锚点重跑，**需要重跑问一句再跑**（每张都是时间和钱），见 `visual-director.md` 第七节 |

**降级只能由人决定。** 真要退回 `image_text` 做，必须人点头，并在台账上写
`--downgrade-note`（`05-OPS.md` 有口径）。自己悄悄降级 = 用户以为拿到的是视频。

## 五、产物落盘

生成工具通常写到它自己的输出目录（默认 `~/HamunaAgent/agnes-output` 之类），
**那不是工作区**。拿到结果后：

1. 复制 / 下载到 `ops/assets/<assetId>/`，文件名带角色（`cover.png` / `shot-01.mp4` / `vo.mp3`）。
   video-canvas 通道直接 `download --out "ops/assets/$ASSET_ID"`。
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
