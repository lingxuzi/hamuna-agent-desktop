#!/usr/bin/env node
/**
 * 准备媒体运行时载荷（`src-tauri/resources/media/`）。
 *
 * **不进构建链**：载荷约 600MB，随安装包分发会撞 NSIS 的 2GB 墙（makensis 是
 * 32 位进程），所以改为按需下载（`npm run media:prepare` 只是本地开发 /
 * 打发布包时手动跑，见 `scripts/package_media_runtime.mjs`）。
 *
 * 载荷内容（全部离线，运行时不联网装任何东西）：
 *
 *   wheels/                       离线 wheelhouse（清单见 scripts/media-runtime/requirements.txt）
 *   chromium_headless_shell-<rev>/  playwright 的浏览器查找键，目录名不能改（<platform>/chrome-headless-shell）
 *   node_modules/playwright-core  `xhs_render.mjs` 的驱动（14MB，纯 JS，跨平台通用）
 *   kokoro/                       kokoro-v1.0.int8.onnx + voices-v1.0.bin
 *   asr/                          SenseVoice int8 模型 + tokens（`hamuna media transcribe`）
 *   tts.py / asr.py               配音 / 语音识别入口
 *   requirements.txt              依赖清单
 *   manifest.json                 客户端幂等判据
 *
 * **载荷里没有 Python 解释器**：venv 用 App 自带的那个建（macOS 随包
 * `Resources/python-<arch>/`，Windows 由 NSIS 装官方 3.12，Linux 用系统 python3）。
 * 载荷再塞一份是 152MB 的重复。
 *
 * **为什么按 triple 判幂等**：一台 macOS 可以交叉出 win32 包，宿主架构 ≠ 目标
 * 架构是常态。按宿主判会漏下目标那份，或者更糟 —— 把 arm64 的 Chromium 打进
 * x64 包。`TAURI_ENV_TARGET_TRIPLE` 由 Tauri 注入，缺失时回退宿主三元组。
 *
 * 失败即退出非 0：宁可构建失败，也不要产出一个「一跑就缺 Chrome / 缺模型」的包。
 */

import {
  existsSync, mkdirSync, rmSync, renameSync, statSync, cpSync,
  writeFileSync, readFileSync, readdirSync, copyFileSync, createWriteStream, createReadStream,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const mediaDir = path.join(projectDir, 'src-tauri', 'resources', 'media');
const manifestPath = path.join(mediaDir, 'manifest.json');
const recipeDir = path.join(projectDir, 'scripts', 'media-runtime');

// ── 版本钉死 ────────────────────────────────────────────────────────────
// playwright-core 与 chromium 的 revision 必须成对升级：浏览器目录名里的
// `chromium_headless_shell-<rev>` 由 playwright-core 自己决定，两边漂了会
// 在启动时报 revision 不匹配。
const PLAYWRIGHT_CORE_VERSION = '1.63.0';

// 载荷版本号的唯一权威是仓库里的锁文件 —— Rust、TypeScript 和这里都从它派生。
const MEDIA_VERSION = JSON.parse(
  readFileSync(path.join(projectDir, 'src', 'shared', 'media-runtime.json'), 'utf8'),
).version;

// Kokoro 模型不是 pip 包，是上游 release 的资产。
// int8 量化：88MB，fp32 是 310MB。音质差别在配音这种用途上听不出来。
// 允许构建机覆盖：GitHub release 资产会重定向到 objects.githubusercontent.com，
// 部分地区直连不通（`fetch failed`），用镜像前缀（如 https://ghproxy.net/https://github.com/...）。
const KOKORO_BASE = process.env.KOKORO_MODEL_BASE?.trim()
  || 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0';
const KOKORO_MODELS = ['kokoro-v1.0.int8.onnx', 'voices-v1.0.bin'];

// SenseVoice 是语音识别（`hamuna media transcribe`）的离线模型。和 Kokoro 一样
// 不是 pip 包，是上游 release 的资产；int8 约 228MB。国内构建机默认走
// HuggingFace 常被墙，用 `SENSEVOICE_MODEL_BASE` 指到镜像（hf-mirror.com）。
const ASR_BASE = process.env.SENSEVOICE_MODEL_BASE?.trim()
  || 'https://huggingface.co/csukuangfj/sherpa-onnx-sense-voice-zh-en-ja-ko-yue-2024-07-17/resolve/main';
const ASR_MODELS = [
  {
    file: 'model.int8.onnx',
    sizeBytes: 239233841,
    sha256: 'c71f0ce00bec95b07744e116345e33d8cbbe08cef896382cf907bf4b51a2cd51',
  },
  {
    file: 'tokens.txt',
    sizeBytes: 315894,
    sha256: 'f449eb28dc567533d7fa59be34e2abca8784f771850c78a47fb731a31429a1dc',
  },
];

const REQUIREMENTS = ['requirements.txt'];

// ── 三元组解析 ──────────────────────────────────────────────────────────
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

/** triple → playwright 的 hostPlatform 覆盖值（交叉构建时按目标而非宿主下载）。 */
function playwrightHostPlatform(t) {
  switch (t) {
    case 'aarch64-apple-darwin': return 'mac15-arm64';
    case 'x86_64-apple-darwin': return 'mac15';
    case 'x86_64-pc-windows-msvc': return 'win64';
    case 'aarch64-pc-windows-msvc': return 'win64'; // playwright 不提供 win-arm64 headless shell
    case 'x86_64-unknown-linux-gnu': return 'ubuntu24.04-x64';
    case 'aarch64-unknown-linux-gnu': return 'ubuntu24.04-arm64';
    default: return null;
  }
}

/**
 * triple → pip 的 platform tag **列表**（`--platform` 只影响选择，不需要目标平台解释器）。
 *
 * 为什么是一个列表：onnxruntime / opencv 只发 `manylinux_2_27`+ / `macosx_13_0`+
 * 的 wheel，拿 `manylinux2014_x86_64` 去选会得到 `ResolutionImpossible`（缺的不是包，
 * 是 tag 太老）。pip 对每个 `--platform` 只会向下展开**同一个** tag 族。
 *
 * 顺序有意义：pip 按给出的顺序挑，新的在前。
 */
function pipPlatforms(t) {
  switch (t) {
    case 'aarch64-apple-darwin': return ['macosx_14_0_arm64'];
    case 'x86_64-apple-darwin': return ['macosx_14_0_x86_64'];
    case 'x86_64-pc-windows-msvc': return ['win_amd64'];
    case 'aarch64-pc-windows-msvc': return ['win_arm64'];
    case 'x86_64-unknown-linux-gnu':
      return ['manylinux_2_28_x86_64', 'manylinux_2_27_x86_64', 'manylinux2014_x86_64', 'manylinux_2_17_x86_64'];
    case 'aarch64-unknown-linux-gnu':
      return ['manylinux_2_28_aarch64', 'manylinux_2_27_aarch64', 'manylinux2014_aarch64', 'manylinux_2_17_aarch64'];
    default: return null;
  }
}

const pwPlatform = playwrightHostPlatform(triple);
const pyPlatforms = pipPlatforms(triple);
if (!pwPlatform || !pyPlatforms) {
  console.error(`[media] 不支持的 target triple: ${triple}`);
  process.exit(1);
}

/** requirements.txt 的逐字节摘要 —— 清单变了必须重建 wheelhouse。 */
const requirementsDigest = crypto
  .createHash('sha256')
  .update(readFileSync(path.join(recipeDir, 'requirements.txt')))
  .digest('hex');

// ── 幂等短路 ────────────────────────────────────────────────────────────
// 判据：manifest 存在 + 版本/triple/配方匹配 + 各目录非空。
// 只判 manifest 不够 —— 中断的构建会留下「manifest 已写、目录半截」的状态。
/**
 * 浏览器目录名必须保留 `chromium_headless_shell-<rev>`。
 *
 * playwright（Python 与 Node 两侧都一样）按 `PLAYWRIGHT_BROWSERS_PATH` 下的
 * 这个**目录名**定位浏览器：`<root>/chromium_headless_shell-<rev>/<platform>/`。
 * 把 revision 层剥成 `chromium/` 会让 huashu 的四个 Python 脚本（裸
 * `p.chromium.launch()`，没有任何 executablePath 覆盖）在出片时炸
 * `Executable doesn't exist` —— 而且只在用户机器上炸。
 */
const CHROMIUM_DIR_RE = /^chromium_headless_shell-\d+$/;

function chromiumDir() {
  if (!existsSync(mediaDir)) return null;
  return readdirSync(mediaDir).find((n) => CHROMIUM_DIR_RE.test(n)) ?? null;
}

function payloadDirsOk() {
  for (const d of ['wheels', 'node_modules', 'kokoro', 'asr']) {
    const p = path.join(mediaDir, d);
    if (!existsSync(p) || readdirSync(p).length === 0) return false;
  }
  const c = chromiumDir();
  if (!c || readdirSync(path.join(mediaDir, c)).length === 0) return false;
  if (!existsSync(path.join(mediaDir, 'node_modules', 'playwright-core'))) return false;
  if (!existsSync(path.join(mediaDir, 'tts.py')) || !existsSync(path.join(mediaDir, 'asr.py'))) return false;
  if (!KOKORO_MODELS.every((f) => existsSync(path.join(mediaDir, 'kokoro', f)))) return false;
  return ASR_MODELS.every((m) => existsSync(path.join(mediaDir, 'asr', m.file)));
}

function upToDate() {
  if (!existsSync(manifestPath)) return false;
  let m;
  try { m = JSON.parse(readFileSync(manifestPath, 'utf8')); } catch { return false; }
  if (m.version !== MEDIA_VERSION || m.triple !== triple) return false;
  if (m.requirementsDigest !== requirementsDigest) return false;
  if (m.playwrightCoreVersion !== PLAYWRIGHT_CORE_VERSION) return false;
  return payloadDirsOk();
}

if (process.env.HAMUNA_SKIP_MEDIA_DOWNLOAD === '1') {
  console.log('[media] HAMUNA_SKIP_MEDIA_DOWNLOAD=1，跳过');
  process.exit(upToDate() ? 0 : 1);
}

if (upToDate()) {
  process.exit(0);
}

console.log(`[media] 准备运行时（${triple}，${MEDIA_VERSION}）...`);

const tmpRoot = path.join(mediaDir, '.build-tmp');
rmSync(tmpRoot, { recursive: true, force: true });
mkdirSync(tmpRoot, { recursive: true });
// 目标目录整体重建 —— 半截的 payload 比没有更危险（运行时 manifest 会误判）。
for (const d of ['wheels', 'chromium', 'node_modules', 'kokoro', 'asr']) {
  rmSync(path.join(mediaDir, d), { recursive: true, force: true });
}
// 浏览器目录带 revision，名字不固定；连同旧的剥层布局 `chromium/` 一起清掉。
for (const n of existsSync(mediaDir) ? readdirSync(mediaDir) : []) {
  if (CHROMIUM_DIR_RE.test(n)) rmSync(path.join(mediaDir, n), { recursive: true, force: true });
}
for (const f of ['manifest.json', 'tts.py', 'asr.py', 'requirements.txt', 'voices.json']) {
  rmSync(path.join(mediaDir, f), { force: true });
}
mkdirSync(mediaDir, { recursive: true });

function fail(msg) {
  console.error(`[media] ${msg}`);
  rmSync(tmpRoot, { recursive: true, force: true });
  process.exit(1);
}

/**
 * Node ≥20.12（CVE-2024-27980）拒绝在 `shell: false` 下 spawn `.cmd` / `.bat`：
 * Windows 上的 `npm` 就是 `npm.cmd`。与 `scripts/setup-tsx-runtime.mjs` 同一处理。
 */
const IS_WINDOWS = process.platform === 'win32';

function run(cmd, args, opts = {}) {
  const useShell = IS_WINDOWS && cmd === 'npm';
  const r = spawnSync(useShell ? 'npm.cmd' : cmd, args, {
    stdio: 'inherit',
    ...(useShell ? { shell: true } : {}),
    ...opts,
  });
  if (r.error) fail(`无法执行 ${cmd}: ${r.error.message}`);
  if (r.status !== 0) fail(`${cmd} 退出码 ${r.status}`);
  return r;
}

// 流式落盘：Kokoro 模型 325MB，`arrayBuffer()` 会先整体进内存。
async function download(url, dest) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) fail(`下载失败 ${res.status}: ${url}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dest));
}

async function sha256Of(file) {
  const h = crypto.createHash('sha256');
  for await (const chunk of createReadStream(file)) h.update(chunk);
  return h.digest('hex');
}

/** 模型资产必须按哈希校验：镜像 / 重定向链上任何一环换了字节都不能进载荷。 */
async function downloadVerified(url, dest, expectedSha, expectedSize) {
  await download(url, dest);
  const st = statSync(dest);
  if (expectedSize && st.size !== expectedSize) {
    fail(`大小不符（期望 ${expectedSize}，实际 ${st.size}）：${url}`);
  }
  const actual = await sha256Of(dest);
  if (actual !== expectedSha) {
    fail(`sha256 不符（期望 ${expectedSha}，实际 ${actual}）：${url}`);
  }
}

// ── 1. playwright-core ──────────────────────────────────────────────────
// 只装这一个包：huashu-art-motion 的 Python 侧自己带 playwright wheel，
// Node 侧只有 xhs_render.mjs 需要驱动。用临时 package.json 而不是在仓库根
// npm install，避免把整个项目依赖拖进来。
function stageNodeModules() {
  console.log('[media] 安装 playwright-core...');
  const pkgDir = path.join(tmpRoot, 'pkg');
  mkdirSync(pkgDir, { recursive: true });
  writeFileSync(
    path.join(pkgDir, 'package.json'),
    JSON.stringify({ name: 'media-runtime', private: true, dependencies: { 'playwright-core': PLAYWRIGHT_CORE_VERSION } }, null, 2),
  );
  run('npm', ['install', '--omit=dev', '--no-audit', '--no-fund'], { cwd: pkgDir });
  const src = path.join(pkgDir, 'node_modules');
  if (!existsSync(path.join(src, 'playwright-core'))) fail('npm install 后没有 playwright-core');
  renameSync(src, path.join(mediaDir, 'node_modules'));
  console.log('[media] playwright-core 就位');
}

// ── 2. 离线 wheelhouse ──────────────────────────────────────────────────
// 目标平台的 native wheel（numpy / onnxruntime / opencv）必须按 --platform 选，
// 否则在 macOS 上为 Windows 包下到的是 .dylib。pip 用宿主解释器即可。
function stageWheels() {
  console.log('[media] 下载 wheelhouse...');
  const wheelsDir = path.join(mediaDir, 'wheels');
  mkdirSync(wheelsDir, { recursive: true });
  const pip = process.platform === 'win32' ? 'python' : 'python3';
  run(pip, [
    '-m', 'pip', 'download',
    '-r', path.join(recipeDir, 'requirements.txt'),
    '-d', wheelsDir,
    '--only-binary=:all:',
    ...pyPlatforms.flatMap((p) => ['--platform', p]),
    '--python-version', '3.12',
  ], { cwd: recipeDir });
  if (readdirSync(wheelsDir).length === 0) fail('wheelhouse 为空');
  console.log(`[media] wheels 就位：${readdirSync(wheelsDir).length} 个`);
}

// ── 3. headless Chrome ──────────────────────────────────────────────────
/**
 * 从 wheelhouse 里的 playwright wheel 读出它期望的 headless-shell revision。
 *
 * huashu 的四个 Python 脚本全是裸 `p.chromium.launch()`，没有一个读
 * `PLAYWRIGHT_CHROME` —— 它们只靠 `PLAYWRIGHT_BROWSERS_PATH` 下的
 * `chromium_headless_shell-<rev>/` 目录名定位浏览器。revision 与 Node 侧
 * playwright-core 下载的不一致，用户机器上就是 `Executable doesn't exist`，
 * 而且只在真正出片时才炸。构建期先验，比发版后排查便宜。
 */
function pythonPlaywrightRevision() {
  const wheelsDir = path.join(mediaDir, 'wheels');
  const whl = readdirSync(wheelsDir).find((n) => /^playwright-\d/.test(n) && n.endsWith('.whl'));
  if (!whl) fail('wheelhouse 里没有 playwright wheel');
  const py = IS_WINDOWS ? 'python' : 'python3';
  const script = [
    'import json, sys, zipfile',
    'z = zipfile.ZipFile(sys.argv[1])',
    'd = json.loads(z.read("playwright/driver/package/browsers.json"))',
    'print(next(b["revision"] for b in d["browsers"] if b["name"] == "chromium-headless-shell"))',
  ].join('\n');
  const r = spawnSync(py, ['-c', script, path.join(wheelsDir, whl)], { encoding: 'utf8' });
  if (r.status !== 0) fail(`读 playwright wheel 失败：${r.stderr || r.error?.message}`);
  return r.stdout.trim();
}

/** locales 48MB 里只有 en-US.pak 会被用到。下载与种子两条路径共用。 */
function trimChromiumLocales(shellDirAbs) {
  for (const sub of readdirSync(shellDirAbs)) {
    const locales = path.join(shellDirAbs, sub, 'locales');
    if (existsSync(locales)) {
      for (const f of readdirSync(locales)) {
        if (!/^en-US\.pak$/.test(f)) rmSync(path.join(locales, f), { force: true });
      }
    }
  }
}

// 用 playwright-core 自己的 cli 安装，保证 revision 与 playwright-core 版本对齐
// （用 `npx playwright install` 会装另一个版本的浏览器，启动时报 revision 不匹配）。
//
// `PLAYWRIGHT_BROWSER_SEED`：指向一个已装好的媒体运行时载荷（`~/.hamuna/runtimes/media/<v>`）。
// 浏览器下载源（cdn.playwright.dev）在部分网络下反复 ECONNRESET；种子里已经有一份
// revision 相同的浏览器，复制比重新下载可靠，也让离线构建可用。复制前仍校验 revision。
function stageChromium() {
  const expectedRev = pythonPlaywrightRevision();
  const seed = process.env.PLAYWRIGHT_BROWSER_SEED?.trim();

  if (seed) {
    if (!existsSync(seed)) fail(`PLAYWRIGHT_BROWSER_SEED 不存在: ${seed}`);
    const shellDir = readdirSync(seed).find((n) => CHROMIUM_DIR_RE.test(n));
    if (!shellDir) fail(`PLAYWRIGHT_BROWSER_SEED 里没有 chromium_headless_shell-<rev>: ${seed}`);
    if (shellDir !== `chromium_headless_shell-${expectedRev}`) {
      fail(
        `种子浏览器 revision 不一致：种子是 ${shellDir}，Python playwright 期望 ${expectedRev}。`
        + '换一份与当前 playwright wheel 对齐的载荷，或去掉 PLAYWRIGHT_BROWSER_SEED 走下载。',
      );
    }
    console.log(`[media] 复用种子浏览器（${shellDir}）...`);
    cpSync(path.join(seed, shellDir), path.join(mediaDir, shellDir), { recursive: true });
    trimChromiumLocales(path.join(mediaDir, shellDir));
    console.log(`[media] chromium 就位（${shellDir}）`);
    return;
  }

  console.log('[media] 安装 chromium-headless-shell...');
  const browsersPath = path.join(tmpRoot, 'browsers');
  mkdirSync(browsersPath, { recursive: true });
  run(
    process.execPath,
    [path.join('node_modules', 'playwright-core', 'cli.js'), 'install', 'chromium-headless-shell'],
    {
      cwd: mediaDir,
      env: {
        ...process.env,
        PLAYWRIGHT_BROWSERS_PATH: browsersPath,
        PLAYWRIGHT_HOST_PLATFORM_OVERRIDE: pwPlatform,
      },
    },
  );
  const shellDir = readdirSync(browsersPath).find((n) => CHROMIUM_DIR_RE.test(n));
  if (!shellDir) fail('playwright 没有产出 chromium_headless_shell-* 目录');
  if (shellDir !== `chromium_headless_shell-${expectedRev}`) {
    fail(
      `浏览器 revision 不一致：playwright-core 装了 ${shellDir}，`
      + `Python playwright 期望 ${expectedRev}。`
      + 'huashu 的 render.py / qa.py 只按目录名找浏览器，发出去必然 Executable doesn\'t exist。'
      + '对齐两个 playwright 版本，或改用 Python playwright 的 cli 装浏览器。',
    );
  }
  const inner = path.join(browsersPath, shellDir);
  trimChromiumLocales(inner);
  // 整个 `chromium_headless_shell-<rev>/` 搬到载荷根 —— 目录名就是
  // playwright 的查找键，不能改名、不能剥层。
  renameSync(inner, path.join(mediaDir, shellDir));
  console.log(`[media] chromium 就位（${shellDir}）`);
}

// ── 4. Kokoro 模型 ──────────────────────────────────────────────────────
async function stageKokoro() {
  console.log('[media] 下载 Kokoro 语音模型...');
  const kokoroDir = path.join(mediaDir, 'kokoro');
  mkdirSync(kokoroDir, { recursive: true });
  for (const f of KOKORO_MODELS) {
    await download(`${KOKORO_BASE}/${f}`, path.join(kokoroDir, f));
  }
  console.log('[media] Kokoro 模型就位');
}

// ── 5. SenseVoice ASR 模型 ─────────────────────────────────────────────
async function stageAsr() {
  console.log('[media] 下载 SenseVoice 语音识别模型...');
  const asrDir = path.join(mediaDir, 'asr');
  mkdirSync(asrDir, { recursive: true });
  for (const m of ASR_MODELS) {
    await downloadVerified(
      `${ASR_BASE}/${m.file}`,
      path.join(asrDir, m.file),
      m.sha256,
      m.sizeBytes,
    );
  }
  console.log('[media] SenseVoice 模型就位');
}

// ── 6. 配方文件 + manifest ──────────────────────────────────────────────
function stageRecipe() {
  copyFileSync(path.join(recipeDir, 'tts.py'), path.join(mediaDir, 'tts.py'));
  copyFileSync(path.join(recipeDir, 'asr.py'), path.join(mediaDir, 'asr.py'));
  copyFileSync(path.join(recipeDir, 'requirements.txt'), path.join(mediaDir, 'requirements.txt'));
  const manifest = {
    version: MEDIA_VERSION,
    playwrightCoreVersion: PLAYWRIGHT_CORE_VERSION,
    triple,
    requirements: REQUIREMENTS,
    requirementsDigest,
    builtAt: new Date().toISOString(),
  };
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`[media] manifest 已写：${manifestPath}`);
}

try {
  stageNodeModules();
  stageWheels();
  stageChromium();
  await stageKokoro();
  await stageAsr();
  stageRecipe();
  rmSync(tmpRoot, { recursive: true, force: true });
  console.log('[media] 完成');
} catch (err) {
  fail(`未捕获异常：${err?.stack || err}`);
}
