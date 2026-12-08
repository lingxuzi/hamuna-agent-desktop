---
name: lemo-opuscar
description: >-
  用代码渲染一支短片，走 Lemo-Opuscar 风格库里的某一款风格（油画厚涂、水彩笔刷、浮世绘、
  卫星简报、产品拆解等）。当用户要一支视频 / 短片 / 动画 / 宣传片，并且指定了风格、
  或者内容适合用图形、数据、文字动效讲清楚时用它。也用于用真实档案影像和文档剪一支纪实片。
  不适合：把用户已有的视频剪短、裁剪、转码。
---

# Lemo-Opuscar

风格、指南和工具都在 Lemo-Opuscar 库里（github.com/lemomo-ai/lemo-opuscar）。
**这份运行时不在安装包里，用户要先去 设置 → 视频渲染 点「下载」装一次。**
装好之后不需要克隆、不需要安装任何依赖。

## 库在哪

运行时落在 `~/.hamuna/runtimes/lemo/<版本>/`，库是其中的 `library/`。
App 会把绝对路径注入环境变量 `LEMO_OPUSCAR_HOME`，优先用它：

```bash
LIB=${LEMO_OPUSCAR_HOME:-$(ls -d "$HOME"/.hamuna/runtimes/lemo/*/library 2>/dev/null | sort -V | tail -1)}
```

先确认它真的在：

```bash
ls "$LIB/AGENTS.md" && echo "LIB ready"
```

**不在就停下报人**，告诉用户：「视频渲染运行时还没下载，打开 设置 → 视频渲染 → 下载」。
不要自己 `git clone`，不要跑任何 `setup.sh`，也不要试图手工解包。本 App 没有内置 git，
联网装依赖也违反产品红线。

## 怎么跑

从库里执行，项目路径给绝对路径：

```bash
cd "$LIB" && node core/render/still.mjs "<项目绝对路径>" 1.5 3
```

| 动作 | 命令 |
|---|---|
| 出单帧预览 | `node core/render/still.mjs <项目> <秒> [张数]` |
| 出成片 | `node core/render/video.mjs <项目> --out <项目>/out/video.mp4` |
| 旁白（离线 Kokoro） | `$LIB/.venv/bin/python core/tts/tts.py lines.json voices` |
| 旁白（在线 edge-tts） | `$LIB/.venv/bin/python core/tts/tts_zh.py lines.json voices` |
| 逐句校对 + 词级时间 | `$LIB/.venv/bin/python core/tts/asr_check.py lines.json voices` |
| 加音轨混音 | `sh core/render/mux.sh <项目>/out/video.mp4 <mix.wav> <输出.mp4>` |

语音参数（`lines.json` 的 `voice` / `speed` / `lang`、模型目录、`HF_ENDPOINT`）见
`$LIB/core/README.md` 的 audio 一节。

**画幅用 `--size WxH`**，宽高必须是偶数，16–8192。横屏 `1920x1080`，竖屏 `1080x1920`，
方图 `1080x1080`。不给就是横屏。

页面里的库文件用绝对 URL：`/core/lib.js`、`/node_modules/three/…`（项目挂在 `/@film/`）。
脚本和 `build.sh` 里用 `$LIB/…`，不要写 `../..`。

## 依赖都已经在运行时里

- `$LIB/node_modules`（three / playwright-core）与运行时同目录的 `chromium-headless-shell`
  一起下载下来的，不需要 `npm install`
- Python 环境在 `$LIB/.venv`，App 在下完运行时后自动建好；**核心 + 语音 + 配乐三档
  一起装**（kokoro-onnx / edge-tts / faster-whisper / numba）。`pluck.py` 顶层就
  `from numba import njit`，缺配乐档时配乐直接 ImportError
- Kokoro 语音模型 `core/tts/kokoro-v1.0.onnx` + `voices-v1.0.bin` 在运行时里
  （`tts.py` 按这个名字直接读）
- ffmpeg / ffprobe 随 App 带（master 构建，≥ 7），已在 PATH 上。
  **`mux.sh` 会校验主版本号**：系统里若还有一份旧 ffmpeg（Ubuntu 24.04 自带的 6.1）
  排在 PATH 前面，它会报 `needs ffmpeg 7 or newer` 并拒绝出片 —— 那不是音频坏了，
  是拿错了 ffmpeg。报这句就换 PATH 顺序，不要去转码凑合。

**`asr_check.py` 的 Whisper 模型是唯一需要联网的**（首次运行从 Hugging Face 下 `small`
≈ 480MB）。下不动就设 `HF_ENDPOINT=https://hf-mirror.com`，或先手动把模型目录下好再用
`--model <目录>` / `WHISPER_MODEL` 指过去。别因为这一步失败就跳过校对——旁白听错字是
最常见的翻车形状。

缺了任一项就报人，不要自己 `npm install` / `pip install`。

## 许可证

库代码是 MIT；**所有 `STYLE.md` 和指南是 CC-BY-NC-4.0** —— 只能用于非商业用途。
商用素材不要走这条通道，改用媒体中心生成。

## 然后

读 `$LIB/AGENTS.md`，按它说的做，从 **Start** 开始：用户自己的风格在
`~/lemo-my-styles/`；没写清楚想要什么时，先问语言，再给几条入门的路。

交付什么看 `$LIB/DIRECTOR.md` §11，放在项目文件夹里，然后告诉用户在哪。
