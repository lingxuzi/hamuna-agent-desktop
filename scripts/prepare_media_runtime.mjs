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
 *   python/                       python-build-standalone 3.12
 *   wheels/                       离线 wheelhouse（清单见 scripts/media-runtime/requirements.txt）
 *   chromium/                     chromium_headless_shell-<rev>/<platform>/chrome-headless-shell
 *   node_modules/playwright-core  `xhs_render.mjs` 的驱动（14MB，纯 JS，跨平台通用）
 *   kokoro/                       kokoro-v1.0.onnx + voices-v1.0.bin
 *   tts.py / requirements.txt     配音入口与依赖清单
 *   manifest.json                 客户端幂等判据
 *
 * **为什么按 triple 判幂等**：一台 macOS 可以交叉出 win32 包，宿主架构 ≠ 目标
 * 架构是常态。按宿主判会漏下目标那份，或者更糟 —— 把 arm64 的 Chromium 打进
 * x64 包。`TAURI_ENV_TARGET_TRIPLE` 由 Tauri 注入，缺失时回退宿主三元组。
 *
 * 失败即退出非 0：宁可构建失败，也不要产出一个「一跑就缺 Chrome / 缺模型」的包。
 */

import {
  existsSync, mkdirSync, rmSync, renameSync,
  writeFileSync, readFileSync, readdirSync, copyFileSync, createWriteStream,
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

// python-build-standalone：和 scripts/download_python_mac.sh 同一个 vendor。
const PY_VERSION = '3.12.11';
const PY_TAG = '20250918';

// Kokoro 模型不是 pip 包，是上游 release 的资产。
const KOKORO_BASE = 'https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.0';
const KOKORO_MODELS = ['kokoro-v1.0.onnx', 'voices-v1.0.bin'];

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
function payloadDirsOk() {
  for (const d of ['python', 'wheels', 'chromium', 'node_modules', 'kokoro']) {
    const p = path.join(mediaDir, d);
    if (!existsSync(p) || readdirSync(p).length === 0) return false;
  }
  if (!existsSync(path.join(mediaDir, 'node_modules', 'playwright-core'))) return false;
  if (!existsSync(path.join(mediaDir, 'tts.py'))) return false;
  return KOKORO_MODELS.every((f) => existsSync(path.join(mediaDir, 'kokoro', f)));
}

function upToDate() {
  if (!existsSync(manifestPath)) return false;
  let m;
  try { m = JSON.parse(readFileSync(manifestPath, 'utf8')); } catch { return false; }
  if (m.pythonVersion !== PY_VERSION || m.triple !== triple) return false;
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

console.log(`[media] 准备运行时（${triple}，python ${PY_VERSION}）...`);

const tmpRoot = path.join(mediaDir, '.build-tmp');
rmSync(tmpRoot, { recursive: true, force: true });
mkdirSync(tmpRoot, { recursive: true });
// 目标目录整体重建 —— 半截的 payload 比没有更危险（运行时 manifest 会误判）。
for (const d of ['python', 'wheels', 'chromium', 'node_modules', 'kokoro']) {
  rmSync(path.join(mediaDir, d), { recursive: true, force: true });
}
for (const f of ['manifest.json', 'tts.py', 'requirements.txt', 'voices.json']) {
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

// ── 1. Python ───────────────────────────────────────────────────────────
// python-build-standalone 的 install_only 包：自带 pip，无需系统 Python。
async function stagePython() {
  console.log('[media] 下载 python-build-standalone...');
  const tarball = `cpython-${PY_VERSION}+${PY_TAG}-${triple}-install_only.tar.gz`;
  const url = `https://github.com/astral-sh/python-build-standalone/releases/download/${PY_TAG}/${encodeURIComponent(tarball)}`;
  const tarPath = path.join(tmpRoot, 'python.tar.gz');
  await download(url, tarPath);
  const extractDir = path.join(tmpRoot, 'pyextract');
  mkdirSync(extractDir, { recursive: true });
  run('tar', ['-xzf', tarPath, '-C', extractDir]);
  const pyDir = path.join(extractDir, 'python');
  if (!existsSync(pyDir)) fail('python 归档里找不到 python/ 目录');
  renameSync(pyDir, path.join(mediaDir, 'python'));
  console.log('[media] python 就位');
}

// ── 2. playwright-core ──────────────────────────────────────────────────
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

// ── 3. headless Chrome ──────────────────────────────────────────────────
// 用 playwright-core 自己的 cli 安装，保证 revision 与 playwright-core 版本对齐
// （用 `npx playwright install` 会装另一个版本的浏览器，启动时报 revision 不匹配）。
function stageChromium() {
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
  const shellDir = readdirSync(browsersPath).find((n) => n.startsWith('chromium_headless_shell-'));
  if (!shellDir) fail('playwright 没有产出 chromium_headless_shell-* 目录');
  // locales 48MB 里只有 en-US.pak 会被用到。保留整个
  // `chromium_headless_shell-<rev>/` 层 —— 客户端靠 PLAYWRIGHT_BROWSERS_PATH
  // 直接命中这个布局，剥掉 revision 层会让 playwright 找不到浏览器。
  const inner = path.join(browsersPath, shellDir);
  for (const sub of readdirSync(inner)) {
    const locales = path.join(inner, sub, 'locales');
    if (existsSync(locales)) {
      for (const f of readdirSync(locales)) {
        if (!/^en-US\.pak$/.test(f)) rmSync(path.join(locales, f), { force: true });
      }
    }
  }
  renameSync(inner, path.join(mediaDir, 'chromium'));
  console.log('[media] chromium 就位');
}

// ── 4. 离线 wheelhouse ──────────────────────────────────────────────────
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

// ── 5. Kokoro 模型 ──────────────────────────────────────────────────────
async function stageKokoro() {
  console.log('[media] 下载 Kokoro 语音模型...');
  const kokoroDir = path.join(mediaDir, 'kokoro');
  mkdirSync(kokoroDir, { recursive: true });
  for (const f of KOKORO_MODELS) {
    await download(`${KOKORO_BASE}/${f}`, path.join(kokoroDir, f));
  }
  console.log('[media] Kokoro 模型就位');
}

// ── 6. 配方文件 + manifest ──────────────────────────────────────────────
function stageRecipe() {
  copyFileSync(path.join(recipeDir, 'tts.py'), path.join(mediaDir, 'tts.py'));
  copyFileSync(path.join(recipeDir, 'requirements.txt'), path.join(mediaDir, 'requirements.txt'));
  const manifest = {
    pythonVersion: PY_VERSION,
    pythonTag: PY_TAG,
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
  await stagePython();
  stageNodeModules();
  stageChromium();
  stageWheels();
  await stageKokoro();
  stageRecipe();
  rmSync(tmpRoot, { recursive: true, force: true });
  console.log('[media] 完成');
} catch (err) {
  fail(`未捕获异常：${err?.stack || err}`);
}
