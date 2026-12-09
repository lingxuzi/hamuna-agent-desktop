# 随包 ffmpeg / ffprobe

`tauri.conf.json::bundle.externalBin` 声明的两个 sidecar 二进制。**二进制本身不提交到
Git** —— `src-tauri/binaries/` 整体在 `.gitignore` 里，属于本地打包资产（和 `cuse`
同一处理）。本文档放在 `docs/` 才进版本库，`src-tauri/binaries/` 里不留说明文件。

## 为什么随包

视频拼接（`hamuna media concat`，见 `src/server/utils/videoConcat.ts`）是产品能力。
本项目红线：不依赖用户系统安装的运行时 —— 用户没装 ffmpeg 也得能用。

## 为什么是 ffmpeg 而不是纯 JS

2026-12-04 实测：纯 JS 方案（mediabunny）只能做 `-c copy` 等价物。片段分辨率
不一致时它**不报错**，直接把 1080x1920 的包塞进 720x1280 容器，播放画面错乱。
而流水线里 agnes 只出 720P、seedance 出 720P/1080P/4K，混分辨率是常态。
统一分辨率必须重编码，那是 ffmpeg 的能力。

## 文件命名

Tauri 约定 `<name>-<target-triple>[.exe]`：

| 平台 | 文件名 |
|------|--------|
| macOS arm64 | `ffmpeg-aarch64-apple-darwin` / `ffprobe-aarch64-apple-darwin` |
| macOS x64 | `ffmpeg-x86_64-apple-darwin` / `ffprobe-x86_64-apple-darwin` |
| Windows x64 | `ffmpeg-x86_64-pc-windows-msvc.exe` / `ffprobe-x86_64-pc-windows-msvc.exe` |
| Windows arm64 | `ffmpeg-aarch64-pc-windows-msvc.exe` / `ffprobe-aarch64-pc-windows-msvc.exe` |
| Linux x64（开发） | `ffmpeg-x86_64-unknown-linux-gnu` / `ffprobe-x86_64-unknown-linux-gnu` |
| Linux arm64（开发） | `ffmpeg-aarch64-unknown-linux-gnu` / `ffprobe-aarch64-unknown-linux-gnu` |

## 怎么获取

构建脚本自动处理，不需要手工下载：

```bash
node scripts/ensure_ffmpeg.mjs                 # 幂等：缺什么下什么
./scripts/download_ffmpeg.sh --target <triple> # 直接指定目标
./scripts/download_ffmpeg.sh --force           # 已存在也重下
```

Windows 用 `scripts\download_ffmpeg.ps1 -Target x86_64-pc-windows-msvc`。
`tauri.conf.json` 的 `beforeDevCommand` / `beforeBuildCommand` 已经串了
`ensure_ffmpeg.mjs`，所以 `npm run tauri:dev` / `npm run tauri:build` 会自己补齐。

无外网环境：设 `HAMUNA_SKIP_FFMPEG_DOWNLOAD=1`，自己把两个文件放进
`src-tauri/binaries/`（≥10MB 才算有效，脚本会拦截断文件）。

## 来源与校验

每次下载都校验 SHA-256，来源可复现：

- **macOS** — [ffmpeg.martin-riedl.de](https://ffmpeg.martin-riedl.de) 的静态构建。
  脚本先把 `redirect/latest/...` 解析成版本化 URL，再从同目录取 `.sha256`。
  版本化 URL 把「这次下到的是哪个构建」钉死，不随上游发版漂移。
- **Windows（x64 与 arm64）/ Linux** — [FFmpeg-Builds/FFmpeg-Builds](https://github.com/FFmpeg-Builds/FFmpeg-Builds)
  的 gpl 构建。release 根目录有 `checksums.sha256`，一次下载同时装 ffmpeg 与 ffprobe。
  Windows x64 一度考虑 gyan.dev essentials（106MB/个，比 BtbN 的 173MB 小 39%），
  2026-12-04 实测单连接只有 ~11KB/s、119MB 要三小时，构建脚本等不起；BtbN 走
  GitHub CDN 实测 18MB/s。

## 许可证

两家都是 **GPL 构建**（含 libx264）。作为独立可执行文件随包分发、经子进程调用，
属于"聚合"而非链接；但发行包必须同时附带 ffmpeg 的 LICENSE。

**随包的那份是 `src-tauri/resources/FFMPEG-LICENSE.txt`**（GPLv3 全文，已提交），
在 `tauri.conf.json::bundle.resources` 里声明，三个平台都会带上。放在这里而不是
`binaries/` 的原因：那个目录 gitignore，macOS 的 martin-riedl 包内又没有 LICENSE，
只靠下载脚本抽取的话 macOS 包会一份许可都不带。

下载脚本仍会把归档里的 LICENSE 抽到 `src-tauri/binaries/FFMPEG-LICENSE.txt`
（本地参考、gitignore）。它和 resources 那份是同一份 GPLv3 —— 哪天上游换了许可，
这个差异能当场看见。

换成 LGPL 构建可以免掉这部分义务，代价是失去 libx264 —— 那就没法编码 H.264 了，
不可接受。

## 运行时如何被找到

不需要在代码里拼资源目录。`src-tauri/src/system_binary.rs::append_app_local_runtime_dirs()`
把可执行文件同目录（即 externalBin 的落点）加进了 Sidecar 的 PATH，
Sidecar 及其所有子进程都能直接 `spawn('ffmpeg')`。

- macOS：`App.app/Contents/MacOS/`
- Windows：安装目录
- 开发：`src-tauri/target/debug/`

`videoConcat.ts::resolveMediaBinary()` 只做两件事：读 `HAMUNA_FFMPEG_PATH` /
`HAMUNA_FFPROBE_PATH` 覆盖（本地调试用），否则按名字走 PATH。
