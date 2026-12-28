# 媒体运行时（按需下载，不进安装包）

承载四件事的离线载荷：**huashu-art-motion 出片**（Playwright Chromium + Python 依赖）、
**Kokoro 本地配音**（`tts.py` + int8 模型，保留但 `hamuna tts` 已改走 Edge TTS）、**SenseVoice 本地语音识别**
（`asr.py` + int8 模型）、**Sino 的 Playwright MCP**（复用同一份浏览器）。
压缩后约 520MB，**不随安装包分发**，用户在「设置 → 媒体运行时」里下载一次。

## 为什么不进安装包

Windows NSIS 的 `makensis` 是 32 位进程，2GB 是硬墙。这份 Chromium + wheelhouse + 模型的
载荷塞进安装包后，Windows 打包会撞墙；把载荷挪出去之后安装包回落到约 400MB。

代价是「首次使用要联网下载一次」，换来的是三个平台都能出包、且下载失败只影响这一块功能。

## 载荷长什么样

```
wheels/                          离线 wheelhouse（清单见 scripts/media-runtime/requirements.txt）
chromium_headless_shell-<rev>/<platform>/chrome-headless-shell[.exe]
node_modules/playwright-core/    xhs_render.mjs 的驱动（纯 JS，跨平台通用）
kokoro/kokoro-v1.0.int8.onnx     int8 量化，88MB（fp32 是 310MB）
kokoro/voices-v1.0.bin
asr/model.int8.onnx              SenseVoice int8，约 228MB（中文 / 英 / 日 / 韩 / 粤）
asr/tokens.txt
tts.py                           配音入口（文本 + 音色 → wav）
asr.py                           语音识别入口（16k 单声道 wav → text + segments）
requirements.txt                 与 wheels 逐字对应
manifest.json                    { version, playwrightCoreVersion, triple, requirements[] }
```

**载荷里没有 Python 解释器。** venv 用 App 自带的那个建：

| 平台 | 基础解释器 |
|---|---|
| macOS | `Resources/python-<arch>/bin/python3`（python-build-standalone 3.12） |
| Windows | `py -3.12`（官方安装器注册的 launcher，NSIS 安装时写入） |
| Linux | 系统 `python3`（**必须 3.12.x**，wheelhouse 是按 cp312 打的） |

`resolveBasePython()`（`src/server/media/runtime.ts`）按上表顺序探测，**必须 3.12.x** ——
3.11 / 3.13 装不上 numpy / onnxruntime 的原生 wheel。探测失败时按平台给出指引。

`ffmpeg` / `ffprobe` 不在载荷里 —— 它们已在 `tauri.conf.json` 的 `externalBin` 随 App 分发。

## 三个消费方

### 1. huashu-art-motion（`$MEDIA_PYTHON`）

`agent-session.ts` 给 SDK 子进程注入四个环境变量：

| 变量 | 值 | 说明 |
|---|---|---|
| `MEDIA_RUNTIME_HOME` | 载荷根 | skill 判断「运行时装没装」的唯一依据 |
| `MEDIA_PYTHON` | `<payload>/.venv/bin/python`（Win: `Scripts\python.exe`） | skill 一律显式调用它，不把 Python 塞进 PATH |
| `PLAYWRIGHT_BROWSERS_PATH` | 载荷根 | playwright 按 `chromium_headless_shell-<rev>/` 这层目录名定位 |
| `PLAYWRIGHT_CHROME` | 浏览器可执行文件路径 | **只有 `xhs_render.mjs`（Node 侧）用** |

**huashu 的 Python 脚本不读 `PLAYWRIGHT_CHROME`。** `scripts/engine/render.py`、`scripts/qa.py`
和两个 `reference_films/*/render.py` 全是裸 `p.chromium.launch()`，只靠
`PLAYWRIGHT_BROWSERS_PATH` 下的目录名找浏览器。所以真正的前提是：

> 载荷里 `chromium_headless_shell-<rev>` 的 revision == Python playwright wheel 期望的 revision。

`prepare_media_runtime.mjs` 在打包期直接读 wheel 里的 `browsers.json` 对比目录名，
不一致就构建失败 —— 这个不一致只会在用户真正出片时炸成 `Executable doesn't exist`，
发版后排查代价远高于构建期 fail。

**不把随包 Python 加进 PATH**：别的工具里的 `python3` 会被悄悄换成我们的 3.12，属于跨工具
副作用。所有调用都走 `$MEDIA_PYTHON`。

### 2. Kokoro 配音（载荷仍带，`hamuna tts` 已不用它）

> `hamuna tts` / 运营面板「默认配音」已改走 Edge TTS（复用 builtin `edge-tts` MCP，在线，
> 输出 mp3）；下面这段保留描述载荷里的 `tts.py` 与 Kokoro 模型本身。

`tts.py` 两条命令，都只往 stdout 写一行 JSON，其余走 stderr：

```bash
python tts.py --list-voices
python tts.py --text "..." --voice zf_xiaobei --out /path/to.wav
```

音色名的首字母是 Kokoro 的语言前缀（`z`→**cmn**、`a`→en-us、`j`→ja…），`Kokoro.create()`
要求 `lang` 与它一致，所以音色 → 语言是查表，不是猜。中文必须写 `cmn`：phonemizer 的
espeak 后端不认 `zh`，传错会抛 `language "zh" is not supported by the espeak backend`。

建完 venv 后 sidecar 会跑一次 `--list-voices`，把结果写成 `<payload>/voices.json` ——
目前只供媒体运行时内部的 Kokoro 能力使用；运营面板的「配音音色」下拉和 `hamuna tts voices`
读的是 Edge TTS 音色清单。

### 3. SenseVoice 语音识别（`hamuna media transcribe`）

`asr.py` 只接 16k 单声道 16-bit wav —— 视频 / m4a / mp3 的解码由 Sidecar 用随包 ffmpeg
先做（`src/server/media/asr.ts`），所以 Agent 不需要自己装 ffmpeg 或拼命令。

```bash
python asr.py --input /path/to/audio.wav --model-dir <payload>/asr --language auto
python asr.py --self-check          # 纯函数自检，不需要模型
```

stdout 一行 JSON：`{ backend, language, durationSec, text, segments[{start,end,text}] }`。
段按句末标点切分；**时间码是近似值** —— SenseVoice 只给 token 起点，段末取下一段起点，
不是强制对齐。要逐字字幕得另做对齐。

模型是 SenseVoice-Small int8（约 228MB），随载荷离线分发，运行时不联网下载。

### 4. Playwright MCP（Sino 默认开启）

`@playwright/mcp` 默认用系统 Chrome。这里让它用载荷里的 headless shell：

| 变量 | 值 |
|---|---|
| `PLAYWRIGHT_MCP_EXECUTABLE_PATH` | 载荷里的 `chrome-headless-shell` |
| `PLAYWRIGHT_MCP_HEADLESS` | `1`（载荷里只有 headless shell，只能无头） |

给可执行文件路径而不是靠 revision 目录：MCP 自带的 playwright 与载荷不是同一版本，
按 revision 找必然落空。

## 安装流程（Rust）

`src-tauri/src/media_runtime.rs`：

1. **下载**：`GET {DOWNLOAD_HOST}/runtimes/media/<version>/<platform>.tar.zst` 到
   `.download-<version>-<platform>.tar.zst.part`，**支持 Range 续传**（本地已有 `.part`
   就带 `Range: bytes=<len>-`，校验 206 的 `Content-Range` 起点；服务端返回 200 则 truncate
   重下）。收完后整文件重算 SHA-256（续传的增量哈希跨进程恢复不了），与
   `src/shared/media-runtime.json::artifacts` 比对，不匹配就删掉 `.part` 重来。
2. **解包**：逐条校验 tar entry 路径（拒 `..`、绝对路径、symlink / hardlink 逃逸），
   条目数上限 `MAX_ARCHIVE_ENTRIES = 200_000`。解到 staging 目录。
3. **原子发布**：staging → `~/.hamuna/runtimes/media/<version>/` 一次 `rename`，中断不会
   留下半个载荷。整个过程在 `with_file_lock_blocking` 里，两个入口并发点也只跑一遍。
4. **进度**：`media-runtime:progress` 事件，200ms 节流。

Tauri 命令：`cmd_media_runtime_status` / `cmd_media_runtime_install`。

## 幂等与重建（Node）

`src/server/media/runtime.ts`：

- **载荷根**：包内 `Resources/media/` 存在时优先（本地开发直接改库方便），否则取
  `~/.hamuna/runtimes/media/<version>/`。
- **没有拷贝、没有 symlink**：载荷本来就落在用户可写目录，原地建 venv。
- **venv 在 `<payload>/.venv`**，`pip install --no-index --find-links wheels/`，全程离线。
- **幂等戳**比对 `manifest.json` 的 `version` + `requirements[]` 逐字内容：配方改了
  （`scripts/media-runtime/requirements.txt` 变了）就自动重建一次，否则复用。
  **不比对解释器路径** —— venv 自带解释器副本，App 升级换个 3.12.x 不影响已建好的 venv。
- 什么时候建：sidecar 启动后 `void` 后台调，**不 await**（首次十几秒，不能挡 ready）；
  下载刚完成时由设置页触发 `POST /api/admin/media/runtime/ensure`，否则用户得重启 App。

## 怎么构建 / 发布载荷

```bash
node scripts/prepare_media_runtime.mjs            # 幂等；产物落 src-tauri/resources/media/
node scripts/package_media_runtime.mjs --platform <triple>   # 打 .tar.zst + 算 sha256 + 写锁
./publish_media_runtime.sh -y                     # 传 R2，回读校验
```

**打包最后一步会 HEAD 回读远端**（200 且 `Content-Length` 等于锁里的 `sizeBytes`），
取不到就非 0 退出并给出发布命令。所以新版本第一次打出来时**这一步必然失败** ——
锁必须先写（发布脚本从锁里读版本），产物才能发。顺序是：打包（失败，锁已就位）→
`./publish_media_runtime.sh -y` → 结束。跨平台打包、稍后统一发布时加
`--allow-unpublished` 显式跳过。

这条断言挡的是「锁 bump 了但没发布」：2026-12-12 就是 `94d2da58` 把锁推到
`1.0.0-r3` 却没跑发布脚本，r3 在 R2 上根本不存在（r2 还在），用这份工作副本起的
App 点「下载媒体运行时」直接 404，而除了 App 发布预检之外没有任何检查会发现它。

浏览器下载源不稳时，`PLAYWRIGHT_BROWSER_SEED=<已装载荷根>` 让 prepare 直接复制那份
`chromium_headless_shell-<rev>`，仍然校验 revision 与 Python playwright wheel 一致。
它只省下载，不改变产物内容。

模型资产的两个下载源都可以用环境变量覆盖：`KOKORO_MODEL_BASE`（默认 GitHub release）与
`SENSEVOICE_MODEL_BASE`（默认 HuggingFace；国内构建机指到
`https://hf-mirror.com/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/resolve/main`）。
SenseVoice 的两个文件在下载后按 `prepare_media_runtime.mjs` 里钉住的 sha256 / 字节数校验，
镜像换了字节会构建失败。

`TAURI_ENV_TARGET_TRIPLE` 是唯一可信的目标架构来源（一台 mac 交叉出 win 包是常态）。
它同时驱动两件事：

| 用途 | 变量 | 值示例 |
|---|---|---|
| playwright 浏览器 | `PLAYWRIGHT_HOST_PLATFORM_OVERRIDE` | `mac15-arm64` / `win64` / `ubuntu24.04-x64` |
| pip wheel 选择 | `--platform`（**一组 tag，不混架构族**） | `macosx_14_0_arm64` / `win_amd64` / `manylinux_2_28_x86_64` + 2_27 + 2014 + 2_17 |

**pip 的 tag 必须是列表，且不能混架构族**：`onnxruntime` / `opencv` 只发
`manylinux_2_27`+ / `macosx_13_0`+ 的 wheel。单个旧 tag 会 `ResolutionImpossible` ——
缺的不是包，是 tag 太老。把 win + mac + linux 的 tag 写在一起，pip 会在 macOS 目录里落下
`win_amd64` 的 wheel。

**升级运行时版本**只改 `src/shared/media-runtime.json::version`，Rust、TypeScript、
prepare 脚本和打包器都从这一个值派生。

## 依赖清单为什么是这 10 项

`scripts/media-runtime/requirements.txt` 前七项是运行时自身的（渲染 / 配音 / 语音识别），
后几项是 huashu-art-motion 的脚本直接 import 的（`film_gate.py` 用 `cv2`、`font_subset.py` 用
`fontTools`、`koubo.py` 用 `requests`、艺术史速通脚本用 `scipy`）。少一个的症状是
「下载成功、脚本一跑就 ImportError」，所以在载荷里一次备齐。

**改这份清单 MUST 把 `version` 的 `-rN` +1**：客户端按 manifest 里的清单逐字比对决定要不要
重建 venv，版本不动会拿到旧 wheel。

## 许可证

| 组件 | 许可 |
|---|---|
| Playwright / chromium-headless-shell | Apache-2.0 / BSD-3 |
| Kokoro 模型 | Apache-2.0 |
| sherpa-onnx（Python 包） | Apache-2.0 |
| SenseVoice 模型 | MIT（上游 `FunAudioLLM/SenseVoice`） |
| huashu-art-motion 的 skill 本体 | MIT（字体 OFL，笔画数据 Arphic；角色示范素材仅演示用） |

## 已知缺口

- **首次使用要联网下载约 520MB**。下载器支持**断点续传**（`Accept-Ranges: bytes`，实测 206）：
  中断后 `.part` 保留，下次从断点续；代理链路只试 1 次就转直连（`.part` 跨链路复用），
  直连给 3 次退避重试。时间约束是**停滞超时**（30s 无数据即判死）而不是总时长 —— 慢速但
  活着的连接不会被砍。仍**没有取消**：点了下载只能等它自己失败或完成。
  （2026-12-14 修：此前 `cleanup_abandoned` 把 `.part` 当垃圾清掉，导致每次点下载都从 0
  重传 546MB，弱网下等于永远下不完。）
- **语音识别的时间码是近似的**：SenseVoice 只给 token 起点，段末按下一段起点推。要逐字
  字幕得另做强对齐；现在够「知道视频说了什么」这一档。
- **首次建 venv 实测十几秒**，在后台跑，不挡 ready；这期间点配音会看到「运行时还没就绪」。
- **Linux 依赖系统 python3.12**：App 不随包 Python，系统版本不对会明确报错而不是静默失败。
- **int8 音质略降**：换回 fp32 只改 `prepare_media_runtime.mjs` 的 `KOKORO_MODELS` 一行 +
  `version` `-rN` +1。
- **载荷不做代码签名**：信任根是仓库里的 `src/shared/media-runtime.json`（sha256 编译期进
  产物），`publish_media_runtime.sh` 上传前校验本地字节与锁文件逐字节一致、上传后回读比对。
  `build_macos.sh` 的重签段只覆盖随 App 分发的二进制，不碰载荷。
- **Playwright MCP 需要联网拉 npm 包**：`@playwright/mcp` 走 `npx` 预设，没打进载荷。
- **MCP 的 playwright 与载荷 Chromium 版本不严格对齐**：靠显式可执行文件路径绕过 revision
  查找，真机验证通过才算完。
- **中文渲染回退系统字体**：huashu 自带字体只有拉丁 / 日文，中文黑体按 `font_subset.py`
  的说明要用户自己生成（普惠体许可不允许转换后分发）。
- **`koubo.py` 不是离线能力**：走火山引擎豆包声音复刻，要联网 + 用户自己的凭证。
- **Windows 真机已验（2026-12-11）**：`py -3.12` 建 venv、离线 wheelhouse 装
  `sherpa-onnx`、Kokoro 中文配音（`cmn`）、SenseVoice 转写都跑通。macOS 仍只验到
  「下载脚本逻辑 + 交叉打包」，未在真机建 venv。
