#!/usr/bin/env node
// 保证 `tauri.conf.json::externalBin` 声明的 ffmpeg / ffprobe 在构建前就位。
//
// **为什么需要它**：Tauri v2 的 externalBin 是全局列表，没有 per-platform 条件。
// `tauri dev` 和 `tauri build` 都会按 `<name>-<target-triple>[.exe]` 硬校验文件
// 存在，缺一个直接失败。而 ffmpeg 二进制是本地打包资产（`src-tauri/binaries/`
// 已 gitignore），全新 checkout 上不存在。
//
// **为什么要读 TAURI_ENV_TARGET_TRIPLE**：交叉构建时（`build_macos.sh` 会在
// arm64 主机上同时出 x86_64 包）宿主架构 ≠ 目标架构，按宿主判会漏下目标那份。
// Tauri 2 在 beforeDevCommand / beforeBuildCommand 里注入该变量。
//
// 失败即退出非 0：宁可构建失败，也不要产出一个「视频拼接一跑就 ENOENT」的包。

import { existsSync, statSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const binariesDir = path.join(projectDir, 'src-tauri', 'binaries');

/** 静态 ffmpeg / ffprobe 不可能小于 10MB —— 用它拦截中断下载留下的截断文件。 */
const MIN_BINARY_BYTES = 10 * 1024 * 1024;

function hostTriple() {
  if (process.platform === 'darwin') {
    return process.arch === 'arm64' ? 'aarch64-apple-darwin' : 'x86_64-apple-darwin';
  }
  if (process.platform === 'win32') {
    return process.arch === 'arm64' ? 'aarch64-pc-windows-msvc' : 'x86_64-pc-windows-msvc';
  }
  return process.arch === 'arm64' || process.arch === 'aarch64'
    ? 'aarch64-unknown-linux-gnu'
    : 'x86_64-unknown-linux-gnu';
}

const triple = process.env.TAURI_ENV_TARGET_TRIPLE?.trim() || hostTriple();
const exeSuffix = triple.includes('windows') ? '.exe' : '';

const missing = ['ffmpeg', 'ffprobe'].filter((name) => {
  const file = path.join(binariesDir, `${name}-${triple}${exeSuffix}`);
  return !existsSync(file) || statSync(file).size < MIN_BINARY_BYTES;
});

if (missing.length === 0) {
  process.exit(0);
}

console.log(`[ffmpeg] 缺少 ${missing.join(' / ')}（${triple}），开始下载...`);

const isWindows = process.platform === 'win32';
const script = isWindows
  ? path.join(projectDir, 'scripts', 'download_ffmpeg.ps1')
  : path.join(projectDir, 'scripts', 'download_ffmpeg.sh');

// Windows 优先 pwsh（PowerShell 7）：本脚本由 beforeBuildCommand 触发，PATH 继承
// 自 `npm ci` 的 cmd 上下文；GitHub Runner 上裸 `powershell` 解析到的那个缺
// Get-FileHash 等 cmdlet → 下完 200MB 归档、校验前一步炸掉（本地能跑，CI 不行）。
// 只装 5.1 的本地 Windows 则回退到 System32 的绝对路径 —— 裸 `powershell` 正是
// CI 上坏掉的那个名字，不能再用。
function runPs(psExe) {
  return spawnSync(
    psExe,
    ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', script, '-Target', triple],
    { stdio: 'inherit' },
  );
}

const systemPowerShell = path.join(
  process.env.SystemRoot || 'C:\\Windows',
  'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe',
);

let result;
if (isWindows) {
  result = runPs('pwsh');
  if (result.error?.code === 'ENOENT' && existsSync(systemPowerShell)) {
    console.log('[ffmpeg] 未找到 pwsh，回退到 Windows PowerShell 5.1');
    result = runPs(systemPowerShell);
  }
} else {
  result = spawnSync(script, ['--target', triple], { stdio: 'inherit' });
}

if (result.error) {
  console.error(`[ffmpeg] 无法执行 ${script}: ${result.error.message}`);
  process.exit(1);
}
if (result.status !== 0) {
  console.error(`[ffmpeg] 下载脚本退出码 ${result.status}。若构建机无外网，可设 HAMUNA_SKIP_FFMPEG_DOWNLOAD=1 并预先放置二进制。`);
  process.exit(1);
}

// 下载脚本可能被 HAMUNA_SKIP_FFMPEG_DOWNLOAD=1 短路成「成功但什么都没做」。
// 在这里复查一次：缺失就立刻报错并说清该放哪个文件，而不是让 Tauri 打包阶段
// 抛一句不知道指的是什么的 externalBin 缺失。
const stillMissing = ['ffmpeg', 'ffprobe'].filter((name) => {
  const file = path.join(binariesDir, `${name}-${triple}${exeSuffix}`);
  return !existsSync(file) || statSync(file).size < MIN_BINARY_BYTES;
});
if (stillMissing.length > 0) {
  console.error(
    `[ffmpeg] 仍未就位: ${stillMissing.map((n) => `${n}-${triple}${exeSuffix}`).join(', ')}`
    + `\n  请手工放入 ${binariesDir}（每个需 >10MB），或去掉 HAMUNA_SKIP_FFMPEG_DOWNLOAD 让脚本下载。`,
  );
  process.exit(1);
}
