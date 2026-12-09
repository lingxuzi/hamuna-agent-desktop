# 媒体运行时（按需下载，不进安装包）

承载两件事的离线载荷：**huashu-art-motion 出片**（Python 3.12 + Playwright Chromium）和
**Kokoro 本地配音**（`tts.py` + 模型）。约 600MB，**不随安装包分发**，用户在
「设置 → 视频渲染」里下载一次。

## 为什么不进安装包

Windows NSIS 的 `makensis` 是 32 位进程，2GB 是硬墙。这份 Python + Chromium + 模型的
载荷塞进安装包后，Windows 打包会撞墙；把载荷挪出去之后安装包回落到约 400MB。

代价是「首次使用要联网下载一次」，换来的是三个平台都能出包、且下载失败只影响这一块功能。

## 载荷长什么样

```
python/                          python-build-standalone 3.12
wheels/                          离线 wheelhouse（清单见 scripts/media-runtime/requirements.txt）
chromium/chromium_headless_shell-<rev>/<platform>/chrome-headless-shell[.exe]
node_modules/playwright-core/    xhs_render.mjs 的驱动（纯 JS，跨平台通用）
kokoro/kokoro-v1.0.onnx          约 338MB
kokoro/voices-v1.0.bin
tts.py                           配音入口（文本 + 音色 → wav）
requirements.txt                 与 wheels 逐字对应
manifest.json                    { version, pythonVersion, requirements[] }
```

`ffmpeg` / `ffprobe` 不在载荷里 —— 它们已在 `tauri.conf.json` 的 `externalBin` 随 App 分发。

## 两个消费方

### 1. huashu-art-motion（`$MEDIA_PYTHON`）

`agent-session.ts` 给 SDK 子进程注入四个环境变量：

| 变量 | 值 | 说明 |
|---|---|---|
| `MEDIA_RUNTIME_HOME` | 载荷根 | skill 判断「运行时装没装」的唯一依据 |
| `MEDIA_PYTHON` | `<payload>/.venv/bin/python`（Win: `Scripts\python.exe`） | skill 一律显式调用它，不把 Python 塞进 PATH |
| `PLAYWRIGHT_BROWSERS_PATH` | 载荷根 | playwright 按 `chromium_headless_shell-<rev>/` 这层目录名定位 |
| `PLAYWRIGHT_CHROME` | 浏览器可执行文件路径 | `render.py` 直接用，不再 `playwright install` |

`xhs_render.mjs`（图文渲染）也从 `MEDIA_RUNTIME_HOME` 反推 `playwright-core`，dev 下退回
`require.resolve`。所以图文和视频共用同一份浏览器，不新增依赖。

**不把随包 Python 加进 PATH**：别的工具里的 `python3` 会被悄悄换成我们的 3.12，属于跨工具
副作用。所有调用都走 `$MEDIA_PYTHON`。

### 2. Kokoro 配音（`hamuna tts`）

`tts.py` 两条命令，都只往 stdout 写一行 JSON，其余走 stderr：

```bash
python tts.py --list-voices
python tts.py --text "..." --voice zf_xiaobei --out /path/to.wav
```

音色名的首字母是 Kokoro 的语言前缀（`z`→zh、`a`→en-us、`j`→ja…），`Kokoro.create()` 要求
`lang` 与它一致，所以音色 → 语言是查表，不是猜。

建完 venv 后 sidecar 会跑一次 `--list-voices`，把结果写成 `<payload>/voices.json` ——
它是音色清单的**唯一来源**，运营面板的「配音音色」下拉和 `hamuna tts voices` 都读它。

## 安装流程（Rust）

`src-tauri/src/media_runtime.rs`：

1. **下载**：`GET {DOWNLOAD_HOST}/runtimes/media/<version>/<platform>.tar.zst`，边写边算
   SHA-256，与 `src/shared/media-runtime.json::artifacts` 比对。不匹配就删掉重来。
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
- 什么时候建：sidecar 启动后 `void` 后台调，**不 await**（首次十几秒，不能挡 ready）；
  下载刚完成时由设置页触发 `POST /api/admin/media/runtime/ensure`，否则用户得重启 App。

## 怎么构建 / 发布载荷

```bash
node scripts/prepare_media_runtime.mjs            # 幂等；产物落 src-tauri/resources/media/
node scripts/package_media_runtime.mjs --platform <triple>   # 打 .tar.zst + 算 sha256
./publish_media_runtime.sh -y                     # 传 R2，回写 artifacts
```

`TAURI_ENV_TARGET_TRIPLE` 是唯一可信的目标架构来源（一台 mac 交叉出 win 包是常态）。
它同时驱动两件事：

| 用途 | 变量 | 值示例 |
|---|---|---|
| playwright 浏览器 | `PLAYWRIGHT_HOST_PLATFORM_OVERRIDE` | `mac15-arm64` / `win64` / `ubuntu24.04-x64` |
| pip wheel 选择 | `--platform`（**一组 tag，不混架构族**） | `macosx_14_0_arm64` / `win_amd64` / `manylinux_2_28_x86_64` + 2_27 + 2014 + 2_17 |

**pip 的 tag 必须是列表，且不能混架构族**：`onnxruntime` / `ctranslate2` / `av` 只发
`manylinux_2_27`+ / `macosx_13_0`+ 的 wheel。单个旧 tag 会 `ResolutionImpossible` ——
缺的不是包，是 tag 太老。把 win + mac + linux 的 tag 写在一起，pip 会在 macOS 目录里落下
`win_amd64` 的 wheel。

**升级运行时版本**只改 `src/shared/media-runtime.json::version`，Rust、TypeScript 和打包器
都从这一个值派生。

## 依赖清单为什么是这 9 项

`scripts/media-runtime/requirements.txt` 前六项是运行时自身的（渲染 / 配音），后几项是
huashu-art-motion 的脚本直接 import 的（`film_gate.py` 用 `cv2`、`font_subset.py` 用
`fontTools`、`koubo.py` 用 `requests`、艺术史速通脚本用 `scipy`）。少一个的症状是
「下载成功、脚本一跑就 ImportError」，所以在载荷里一次备齐。

**改这份清单 MUST 把 `version` 的 `-rN` +1**：客户端按 manifest 里的清单逐字比对决定要不要
重建 venv，版本不动会拿到旧 wheel。

## 许可证

| 组件 | 许可 |
|---|---|
| Python（python-build-standalone） | PSF |
| Playwright / chromium-headless-shell | Apache-2.0 / BSD-3 |
| Kokoro 模型 | Apache-2.0 |
| huashu-art-motion 的 skill 本体 | MIT（字体 OFL，笔画数据 Arphic；角色示范素材仅演示用） |

## 已知缺口

- **首次使用要联网下载约 600MB**，下载中断不残留 staging，但**没有断点续传 / 取消**
  （`ponytail:` 结论：先要能下载，续传等真的有人抱怨再说）。
- **首次建 venv 实测十几秒**，在后台跑，不挡 ready；这期间点配音会看到「运行时还没就绪」。
- **载荷不做代码签名**：信任根是仓库里的 `src/shared/media-runtime.json`（sha256 编译期进
  产物），`publish_media_runtime.sh` 上传前校验本地字节与锁文件逐字节一致、上传后回读比对。
  `build_macos.sh` 的重签段只覆盖随 App 分发的二进制，不碰载荷。
- **Windows 真机未验**（本机是 Linux）：venv 路径是 `Scripts\` 而不是 `bin/`，代码已分支，
  但没有真机跑过。
