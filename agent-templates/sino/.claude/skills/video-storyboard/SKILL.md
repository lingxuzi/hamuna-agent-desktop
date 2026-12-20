---
name: video-storyboard
description: 把本地视频拆成精确到 0.1 秒的分镜表，支持 low / medium / high 三档详细度。用于对标爆款视频拉片、学习镜头结构与节奏，拆解结果供 ops-benchmark-analysis 沉淀成可复刻模板。当用户给视频要求分镜、拉片、镜头拆解、逐镜分析时使用。
---

# Video Storyboard · 样片分镜

把一个视频变成可校验的 **0.1 秒精度分镜 CSV**。默认中文，支持 `low / medium / high` 三档；全部本地处理，不上传视频。

> 内置版（Hamuna）：只依赖随 App 带的 Node、ffmpeg（`HAMUNA_FFMPEG_PATH`）与 sharp，不需要 Python / Pillow / openpyxl；导出只支持 Markdown（CSV 可直接导入 Excel）。

## 输入

- 视频文件路径（必填）。
- 详细度（可选）：`low` / `medium` / `high`，默认 `medium`。
- 输出目录（`analyze` 必填或默认 `storyboard_work`）。

没给视频路径就先问路径（无人值守轮次没有人可问：停下不分析，把「缺视频路径」写进当天 `memory/YYYY-MM-DD.md` 与轮次汇报）；路径含空格时整个参数加引号。

## 核心规则

1. **时间码只用 0.1 秒精度**：`HH:MM:SS.s`，例如 `00:00:08.6`，不允许 `00:00:08.63`。
2. **时间轴必须闭合**：第一镜从 `00:00:00.0` 开始，最后一镜结束在视频末尾（0.1s 取整）；镜与镜之间不允许空隙或重叠。
3. **只写看得见的内容**：画面动作 / 景别 / 运镜 / 转场必须来自抽帧或联系表；听不清的声音写 `—` 或 `[待核对]`，不编台词或音乐信息。
4. **一个镜头 = 一段连续画面**：连续推拉摇移跟环绕算一镜，用 `camera_move` 描述运动；真正的新镜头来自硬切、叠化、淡入淡出、白闪、遮挡等。
5. **`cuts.json` / `draft.csv` 只是候选**：必须看联系表并抽帧核对边界，再决定保留、合并或补切点。
6. **先校验再导出**：最终 CSV 必须 `validate` 0 error；密度 warning 按档位意图处理。

## 详细度规则

| 档位 | 定位 | 采样 / 草稿合并 | 建议密度 | 处理规则 |
|---|---|---|---|---|
| `low` | 章节 / 段落级 | 0.5 fps / 8s | 2–8 镜/分钟 | 只留关键镜头与段落转折；连续小切合并；单镜通常 8–20s。 |
| `medium` | 默认，主要镜头级 | 1 fps / 3s | 8–20 镜/分钟 | 每个主要机位 / 场景保留一镜；合并 0.5s 以下碎片、闪切；单镜通常 3–8s。 |
| `high` | 逐镜头级 | 2 fps / 0.4s | 20–50 镜/分钟 | 每个硬切、插入镜头、重要动作节点都保留；0.3–0.5s 插入镜头也保留；单镜通常 1–3s。 |

档位是指导，不是硬上限：快剪 / 动作片可以更密，访谈 / 长镜头可以更疏。时间码精度、连续性和「只写看见的内容」优先。

## 工作流

以下命令以工作区根目录为当前目录；脚本路径 `.claude/skills/video-storyboard/scripts/video_storyboard.mjs`。命令用随包 Node 执行（`node`），不需要 Python。ffmpeg 由 App 注入 `HAMUNA_FFMPEG_PATH`，手动指定可用 `--ffmpeg <路径>`；联系表需要 sharp（App 自带或用 `HAMUNA_SHARP` 指定）。

### 1. 分析视频

```bash
node .claude/skills/video-storyboard/scripts/video_storyboard.mjs analyze "<视频.mp4>" --level medium --out <工作目录>
```

产出：

- `meta.json`：时长、分辨率、帧率、档位。
- `cuts.json`：scene 检测候选切点（已四舍五入到 0.1s）。
- `frames/`：按采样率抽出的帧。
- `sheets/sheet_XX.jpg`：带时间码的 4×4 联系表。
- `draft.csv`：按候选切点自动分段的草稿（描述列留空）。
- `report.md`：本次分析摘要。

先读 `report.md` / `cuts.json`，再逐张看联系表。视频长时用 `--max-frames` 控制采样帧数（默认 360）。

### 2. 核对切点

对每个候选切点或怀疑有转场的位置，抽 `t-0.1 / t / t+0.1` 三帧确认：

```bash
node .claude/skills/video-storyboard/scripts/video_storyboard.mjs frame "<视频.mp4>" --time 00:00:08.6 --out <工作目录>/check_8_6.jpg
```

判断标准：

- **硬切**：相邻帧主体 / 机位 / 背景 / 光线突然变化，取交界时间并四舍五入到 0.1s。
- **渐隐 / 叠化 / 白闪**：取变化开始或结束的 0.1s 边界，转场写入 `transition`。
- **连续运镜**：没有剪辑点就是一镜，在 `camera_move` 描述运动。
- **极短闪切**：`low/medium` 可并入相邻镜头；`high` 若是独立画面或节奏点则单列，否则写进 `notes`。

### 3. 建立最终时间轴

复制 `draft.csv` 为 `storyboard.csv`，按核对结果增删 / 合并 / 拆分镜头。列名固定：

```text
shot_id,start,end,duration,shot_size,camera_move,visual_action,audio_dialogue,transition,notes
```

字段要求：

- `shot_id`：`01`、`02`… 或 `S01`；唯一。
- `start` / `end`：`HH:MM:SS.s`，1 位小数。
- `duration`：`end - start`，1 位小数。
- `shot_size`：远景 / 全景 / 中景 / 中近景 / 近景 / 特写 / 大特写 / 插入镜头 / 空镜等。
- `camera_move`：固定 / 推 / 拉 / 摇 / 移 / 跟 / 升降 / 环绕 / 手持 / 变焦，可加「慢、微、快速、由…到…」。
- `visual_action`：主体、动作、表情、道具、服装、屏幕文字、空间关系；写具体动词。
- `audio_dialogue`：台词、旁白、音效、音乐变化；没有写 `—`。
- `transition`：到下一镜的转场：硬切 / 叠化 / 淡入 / 淡出 / 白闪 / 遮挡 / 匹配剪辑等。
- `notes`：布光 / 色调 / 节奏 / 待核对项；没有写 `—`，不确定标 `[待核对]`。

### 4. 校验

```bash
node .claude/skills/video-storyboard/scripts/video_storyboard.mjs validate <storyboard.csv> --level medium --duration <meta.json 的时长>
```

校验内容：

- 时间码超过 0.1s 精度（error）
- 镜头不连续、空隙 / 重叠（error）
- 首镜不是 0.0s、末镜未对齐视频末尾（error）
- `duration` 与 `end - start` 不一致（error）
- `shot_size / camera_move / visual_action` 为空（error）
- 镜头密度偏离档位建议（warning）
- `audio_dialogue` 为空（warning）

有 error 必须修；warning 可接受，但要判断是否符合档位意图。

### 5. 导出

```bash
node .claude/skills/video-storyboard/scripts/video_storyboard.mjs export <storyboard.csv> --format md --out <storyboard.md> --title "样片分镜脚本"
```

导出前会自动再跑一次校验，有 error 会拒绝导出。需要表格就用 `storyboard.csv` 直接导入 Excel；内置版不导出 xlsx，避免依赖 Python / openpyxl。

### 6. 交付

说明：详细度、镜头数、总时长；CSV / Markdown 路径；哪些切点高置信、哪些 `[待核对]`；密度偏离建议区间的原因。

## 与对标模板的关系

- 本 skill 只负责「这条视频每一镜是什么」的**事实层**。
- 要沉淀成可复刻模板（镜头骨架、槽位、变量、复刻提示词），走 `../ops-benchmark-analysis/references/video-template.md`，耐久落 `ops/templates/video/<platform>-<workId>.md`。
- 拆解工作底稿（帧 / 联系表 / 原片）放临时目录，用完清理；不得把原片像素 / 音轨 / 字体 / 他人实拍片段带进模板。

## 注意事项

- 联系表标签与帧文件名都用 `HH:MM:SS.s`；抽帧时间戳四舍五入到 0.1s，切点以 `cuts.json` + 逐帧核对为准。
- scene 检测在舞蹈快剪 / 闪光 / 大面积运动下会误报或漏报，必须视觉复核。
- 视频 >5 分钟时提高 `--max-frames` 或分段处理。
- `analyze` 不改原视频，只写 `--out` 目录。
- 不把视频、帧、台词发到外部服务；除非用户明确要求并遵守隐私 / 版权要求。
- 台词、屏幕文字按原语言记录，必要时在 `notes` 翻译。
- 只需要粗剪参考用 `low`；逐镜执行清单用 `high`；不确定用 `medium`。

## 输出示例

| 镜号 | 入点 | 出点 | 时长 | 景别 | 运镜 | 画面 / 动作 | 声音 / 台词 | 转场 | 备注 |
|---|---|---|---|---|---|---|---|---|---|
| 01 | 00:00:00.0 | 00:00:03.2 | 3.2 | 远景 | 缓慢前推 | 夜色中的城市天际线，镜头向楼群靠近 | 环境底噪渐入 | 硬切 | 冷蓝调 |
| 02 | 00:00:03.2 | 00:00:06.8 | 3.6 | 中近景 | 固定 | 人物推门进入，停在门框旁看向画外 | 门轴声；对白：“到了。” | 硬切 | 室内暖光 |

示例只演示格式，实际内容必须来自视频画面。
