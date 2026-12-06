# 随包 lemo-opuscar（代码渲染出片）

`tauri.conf.json::bundle.resources` 声明的两份资源：插件适配层 `bundled-plugins/lemo-opuscar/`
（进 Git），运行时 `src-tauri/resources/lemo/`（`gitignore`，本地打包资产，和
`src-tauri/binaries/`、`src-tauri/resources/nodejs/` 同待遇）。

上游：<https://github.com/lemomo-ai/lemo-opuscar>，版本钉在 `scripts/prepare_lemo_runtime.mjs`
的 `LEMO_TAG`。

## 为什么随包

`ops-produce` 原来只有一条出片通道（媒体中心 AIGC），只能生成「看起来像产品实拍」的画面，
做不了知识讲解、数据可视化、风格化概念片，也做不了「用真实档案影像剪一支」（`video_clip`
因此被硬关掉）。lemo 补的正是这两块：headless Chrome 逐帧渲染 + ffmpeg 编码，带 99 个风格包。

本项目红线是**不依赖用户系统安装的运行时**。lemo 官方装法是 `git clone` + `setup.sh deps`
（联网 npm / pip / playwright install），两条都走不通：没有内置 git，也不能首次使用才联网装
依赖。所以库、`node_modules`、headless Chrome、Python 全部构建期预装。

## 为什么是 lemo 而不是别的

- **画幅原生**：`core/render/page.mjs::takeSize()` 收 `--size WxH`（偶数、16–8192，默认
  `1920x1080`，文档示例就写着 `1080x1920`）。横竖屏不需要任何转码，也不靠 ffmpeg 补黑边。
- **不花积分**：本地渲染，和媒体中心的计费通道完全分开。
- **风格库是它的价值**：99 个风格包各有 `STYLE.md`（不变量）+ `DEMO.md` + 代码 demo。
  自己造这一套不现实。

## 为什么拷到用户目录而不是直接用包内路径

macOS 的 `.app/Contents/Resources` 在代码签名范围内，任何写入都会破坏签名。而 lemo 的渲染
管线要在库根下建 `node_modules`、`.venv`、`out/`。所以：

```
Resources/lemo/                 ← 只读，安装包内
  library/                      ← 上游仓库快照（已剪枝）+ Kokoro 语音模型 337MB
  library/node_modules/         ← three.js / playwright-core
  chromium/                     ← chromium-headless-shell
  python/                       ← python-build-standalone
  wheels/                       ← 离线 wheelhouse（核心 + 语音 + 配乐三档）
  manifest.json

~/.hamuna/lemo/                 ← 可写，sidecar 启动时由 ensureLemoRuntime() 后台建
  library/                      ← 拷贝（约 20MB，语音模型不拷，见下）
  venv/                         ← 用随包 Python + 离线 wheel 建一次
  library/node_modules → 包内只读副本（symlink，失败退化拷贝）
  library/core/tts/*.onnx|.bin → 包内只读副本（同上，337MB）
  library/.venv       → venv（lemo 脚本硬编码 $LIB/.venv）
  .manifest.json                ← 幂等戳（含 voiceTier + requirements 标记）
```

`node_modules` / Kokoro 模型 / `chromium` / `python` / `wheels` 留在包内，用 symlink
链过去 —— 拷一份等于把安装包翻倍。库本身必须拷：`ensureLemoRuntime` 会删掉 `.venv`
再重建，写入包内路径会破坏 macOS 签名。（实测两者都不能省：`core/tts/tts.py` 按
`core/tts/<name>` 硬找模型，symlink 对它透明；但 venv 是真实解压后的 869MB，
不能靠链接省掉 —— 它是每个用户一份的安装成本。）

## 剪掉了什么

| 目录 | 大小 | 为什么剪 |
|---|---|---|
| `styleboard/` | 21MB | 风格画廊的展示页，运行时用不到 |
| `docs/` | 15MB | readme 配图 |
| `.github/` | — | CI 配置 |
| `styles/*/demo/*`（除 `tools/`） | 39MB | 每个风格的 demo 源码与图片，只在学技巧时读 |
| `styles/*/poster.jpg` | — | 画廊缩略图 |

**`styles/*/demo/tools/` 必须保留**（2.3MB / 385 文件，零二进制）。Edit & Documentary
分类的风格要在写 TREATMENT 之前用其中的 `footage.py` 等脚本找素材、登记素材，上游靠
`setup.sh demo <slug>` 按需拉，我们没有 git，只能随包带。

## 怎么获取

构建脚本自动处理，不需要手工下载：

```bash
node scripts/prepare_lemo_runtime.mjs      # 幂等：manifest 与目标 triple 一致就秒退
```

`tauri.conf.json` 的 `beforeDevCommand` / `beforeBuildCommand` 已经串上了，`npm run tauri:dev` /
`npm run tauri:build` 会自己补齐。无外网环境设 `HAMUNA_SKIP_LEMO_DOWNLOAD=1` 跳过（此时
`upToDate()` 不成立则构建失败，避免产出「lemo 一跑就缺 Chrome」的包）。

### 交叉构建

`TAURI_ENV_TARGET_TRIPLE` 由 Tauri 在 beforeBuild 里注入，是唯一可信来源。它同时驱动两件事：

| 用途 | 变量 | 值示例 |
|---|---|---|
| playwright 浏览器 | `PLAYWRIGHT_HOST_PLATFORM_OVERRIDE` | `mac15-arm64` / `win64` / `ubuntu24.04-x64` |
| pip wheel 选择 | `--platform`（**一组 tag**） | `macosx_14_0_arm64` / `win_amd64` / `manylinux_2_28_x86_64` + 2_27 + 2014 + 2_17 |

所以 `build_macos.sh` 的 Both 模式可以串行出 arm64 与 x64 两个包，共用同一个暂存目录 ——
按宿主架构判会漏下目标那份，更糟的是把 arm64 的 Chromium 打进 x64 包。

**pip 的 tag 必须是列表，且不能混架构族**：语音档的 `onnxruntime` / `ctranslate2` / `av`
只发 `manylinux_2_27`+ / `macosx_13_0`+ 的 wheel。单个旧 tag（`manylinux2014`、
`macosx_10_13`）会 `ResolutionImpossible` —— 缺的不是包，是 tag 太老；pip 对每个
`--platform` 只向下展开同一个 tag 族，不会替你试更新的。macOS 用 14.0 是因为
`tauri.conf.json::minimumSystemVersion` 就是 14.0；而 x64 上 13.0 以下没有任何 cp312 的
onnxruntime（最早是 `macosx_11_0_universal2` 的 1.19.2）。

**多族 tag 写在一起会下错架构的 wheel**：把 win + mac + linux 的 tag 一起传，pip 会在
macOS 目录里落下 `win_amd64` 的 `av`。所以 `pipPlatforms()` 一个 triple 只返回一个族。

## 来源与校验

| 组件 | 来源 | 校验 |
|---|---|---|
| 库快照 | `codeload.github.com/lemomo-ai/lemo-opuscar/tar.gz/refs/tags/v2.0.0` | SHA-256 钉在脚本常量里 |
| node_modules | 上游 `package-lock.json` + `npm ci --omit=dev` | lockfile |
| chromium | `node node_modules/playwright-core/cli.js install chromium-headless-shell` | 与 playwright-core 版本对齐 |
| python | [python-build-standalone](https://github.com/astral-sh/python-build-standalone) `20250918` 的 `3.12.11` install_only 包 | 与 `scripts/download_python_mac.sh` 同一 vendor |
| 依赖档 | `requirements.txt`（core）+ `requirements-voice.txt`（旁白 / 字幕检查）+ `requirements-music.txt`（numba，`pluck.py` 顶层 import） | dev 档（librosa）不带 |
| wheels | `pip download -r requirements.txt -r requirements-voice.txt -r requirements-music.txt --only-binary=:all: --platform <tags> --python-version 3.12` | 无源码包 |
| Kokoro 模型 | 上游 release 资产 `assets/voice.tar`（`library/tools/assets.json` 的 `packs.voice`） | SHA-256 取自 `assets.json` |

**为什么用 playwright-core 自己的 cli 装浏览器**：`npx playwright install` 装的是另一个版本
的浏览器，和 `playwright-core` 的 revision 对不上，启动时报 revision 不匹配。

**为什么 chromium 只留 `en-US.pak`**：locales 目录 48MB，lemo 的页面全是自绘，不依赖系统
语言包。

**为什么 Python 是 3.12**：lemo 要 3.11+，`kokoro-onnx`（voice tier）要 `< 3.14`，3.12 是
唯一安全区。

## 许可证

- 库代码 **MIT**。
- 所有 `**.md`、`styles/*/STYLE.md` 与演示 prompt 是 **CC-BY-NC-4.0** —— 只能用于非商业用途。
- 上游仓库根自带 `LICENSE` 与 `LICENSES/`（REUSE 规范），随 `library/` 一起进包。

**NC 限制没有机械约束**：台账里没有商业 / 非商业字段，判断依据只有 `topic.note` /
`direction.brief`。这条写在 `ops-produce/references/generation-channels.md` §0.4，靠人判断。
商用选题改走媒体中心。

## 运行时如何被找到

`src/server/lemo/runtime.ts`：

- `getBundledLemoDir()` — 包内 `Resources/lemo/`
- `getLemoRuntimeRoot()` — `~/.hamuna/lemo/`
- `ensureLemoRuntime()` — 幂等建用户目录那份，包在 `withFileLock` 里（两个会话同时首次出片
  会同时走到 `rmSync` + `cpSync`）。**在 sidecar 启动时 `void` 掉，不 await**：首次建实测
  16.1s，挂在 ready 之前会把首启推后这么多；venv 那两步用异步 `spawn` 而不是 `spawnSync`，
  否则这几秒里整个事件循环停摆
- `bundledChromeExe()` — 搜 `chromium/<platform-dir>/chrome-headless-shell[.exe]`（构建脚本
  剥掉了 `chromium_headless_shell-<rev>/` 那层）；`chromium/` 根下还躺着
  `DEPENDENCIES_VALIDATED` / `INSTALLATION_COMPLETE` 两个文件，`readdir` 时必须先判目录，
  否则 `ENOTDIR`

`src/server/agent-session.ts` 注入两个环境变量给 SDK 子进程：

| 变量 | 值 | 说明 |
|---|---|---|
| `LEMO_OPUSCAR_HOME` | `~/.hamuna/lemo/library` | lemo 自己读的库根 |
| `PLAYWRIGHT_CHROME` | 包内 `chrome-headless-shell` 路径 | lemo 自有变量，playwright 本身不读它 |

**不把随包 Python 加进 PATH**：lemo 一律用 `$LIB/.venv/bin/python` 显式调用，把随包 Python
塞进 PATH 会让别处的 `python3` 悄悄换成我们的 3.12，属于跨工具副作用。

## macOS 重签

`resources/lemo/chromium/` 和 `resources/lemo/python/` 里全是 Mach-O。`build_macos.sh` 的
重签步骤必须覆盖这两个目录，否则公证失败。ffmpeg 那边已有先例（`binaries/*-apple-darwin`）。

## 已知缺口

- **`mux.sh` 需要 `sh`**：上游用 `sh` 跑混音脚本。Windows 上 SDK 已有 Git Bash 依赖
  （`CLAUDE_CODE_GIT_BASH_PATH`），这条路径存在但未在真机验证。真机不通时退化为
  「lemo 通道不可用」，不产出错误产物。
- **安装包增重约 1.2GB / 平台**（实测 Linux x64：chromium 214M + python 340M + wheels 238M
  + 库 400M（其中 Kokoro 模型 337M、node_modules 43M），未压缩）。
- **用户目录约 890MB**（实测：库拷贝 20M + venv 869M）。venv 是解压后的真实占用，压缩包
  238M 展开成 869M 主要来自 `llvmlite` 173M / `scipy` 109M / `av.libs` 101M /
  `ctranslate2.libs` 83M / `onnxruntime` 78M。Kokoro 模型与 `node_modules` 不拷，
  symlink 到包内只读副本，否则还要再加 380M。
- **首次使用要建 venv**：实测 16.1s（拷 20MB 库 + 建 venv + 装 49 个离线 wheel，语音档的
  onnxruntime / av / ctranslate2 占大头）。它在 sidecar 启动后后台跑，不挡 ready；这期间要
  出片的会话会看到「库没就绪」，重试即可。
- **`asr_check.py` 的 Whisper 模型不在包里**：`--model` 默认 `small`（中文）/ `base.en`
  （英文），首次运行从 HuggingFace 下 480MB / 145MB。离线或墙内要么设
  `HF_ENDPOINT=https://hf-mirror.com`，要么先把模型目录下好用 `--model <目录>` 指过去。
  **不随包**：它是唯一能离线替代的一次性资产，塞进去每平台再加 480MB。
- **✦ 风格用不了**：`style.json` 里 `"needs": ["image-generation"]` 的风格要 Codex CLI 出图，
  本 App 不保证装。文档已说明换一个不带 ✦ 的风格。
