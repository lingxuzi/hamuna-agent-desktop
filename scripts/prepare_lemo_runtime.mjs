#!/usr/bin/env node
/**
 * 准备 lemo-opuscar 运行时载荷（`src-tauri/resources/lemo/`）。
 *
 * **不再进构建链**：1.2GB 载荷随安装包分发会撞 NSIS 的 2GB 墙（makensis 是
 * 32 位进程），所以它改为按需下载（`npm run lemo:prepare` 只是本地开发 /
 * 打发布包时手动跑，见 `scripts/package_lemo_runtime.mjs`）。
 *
 * **为什么是我们自己攒**：lemo 的官方安装方式是 `git clone` + `setup.sh deps`
 * （联网 npm / pip / playwright install）。本项目两条红线都禁止：没有内置
 * git，也不依赖首次使用联网装依赖。所以库、node_modules、headless Chrome、
 * Python 全部预装成一份可分发载荷。
 *
 * **为什么按 triple 判幂等**：`build_macos.sh` 的 Both 模式串行出 arm64 和
 * x64 两个包，共用 `src-tauri/resources/lemo/`。宿主架构 ≠ 目标架构是常态
 * （arm64 主机出 x64 包），按宿主判会漏下目标那份，或者更糟——把 arm64 的
 * Chromium 打进 x64 包。`TAURI_ENV_TARGET_TRIPLE` 由 Tauri 在 beforeBuild
 * 里注入，是唯一可信来源；缺失时回退宿主三元组（同 ensure_ffmpeg.mjs）。
 *
 * **为什么不跑上游 setup.sh**：它第一件事是 `git clone`；`deps` 分支要联网。
 * 我们随包发库，`setup.sh` 的两条路径都不该走。插件 SKILL.md 也已改写，
 * 不再引用它。
 *
 * 失败即退出非 0：宁可构建失败，也不要产出一个「lemo 一跑就缺 Chrome」的包。
 */

import {
  existsSync, mkdirSync, rmSync, renameSync, lstatSync,
  writeFileSync, readFileSync, readdirSync, createReadStream, createWriteStream,
} from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lemoDir = path.join(projectDir, 'src-tauri', 'resources', 'lemo');
const manifestPath = path.join(lemoDir, 'manifest.json');

// ── 上游版本钉死 ────────────────────────────────────────────────────────
// 升级时只改这两个常量 + 跑一遍脚本记录新 SHA。
const LEMO_TAG = 'v2.0.0';
const LEMO_TARBALL_SHA256 = '9cd7c121dd804bc4c4d21d1c1d40aebbd2e32406832525339bf069978cfe2dda';

// python-build-standalone：和 scripts/download_python_mac.sh 同一个 vendor。
// lemo 要 Python 3.11+，kokoro-onnx（voice tier）要 < 3.14，3.12 是唯一安全区。
const PY_VERSION = '3.12.11';
const PY_TAG = '20250918';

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
 * 为什么是一个列表而不是一个 tag：voice tier 里的 `onnxruntime` / `ctranslate2` /
 * `av` 只发 `manylinux_2_27`+ / `macosx_13_0`+ 的 wheel，拿 `manylinux2014_x86_64`
 * 或 `macosx_10_13_x86_64` 去选会得到 `ResolutionImpossible`（缺的不是包，是 tag
 * 太老）。pip 对每个 `--platform` 只会向下展开**同一个** tag 族，不会替你试
 * `manylinux_2_28`，所以要把这一族的 tag 全列出来。
 *
 * macOS 用 14.0 而不是 10.13：`tauri.conf.json` 的 `minimumSystemVersion` 是
 * 14.0，装不上的系统本来就不是目标；而 10.13 选不到任何 cp312 的 onnxruntime
 * （最早是 `macosx_11_0_universal2` 的 1.19.2）。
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

/**
 * 三档一起装，**没有可选项**：
 * - core：渲染管线本身（numpy / scipy / pillow / fonttools）
 * - voice：`tts.py` 旁白 + `asr_check.py` 字幕时间，`video_clip` 的人声全靠它
 * - music：`core/audio/pluck.py` 一 import 就 `from numba import njit`，不带就是
 *   ImportError —— 配乐是几乎所有风格的默认动作，缺它等于「能出画面但配不出乐」
 *
 * 只有 `requirements-dev.txt`（librosa，维护者重建 instruments 索引用）不带。
 */
const REQUIREMENTS = ['requirements.txt', 'requirements-voice.txt', 'requirements-music.txt'];

/** Kokoro 模型文件（不是 pip 包，走上游 release 资产包）。`tts.py` 按这两个名字硬找。 */
const TTS_MODELS = ['kokoro-v1.0.onnx', 'voices-v1.0.bin'];

const pwPlatform = playwrightHostPlatform(triple);
const pyPlatforms = pipPlatforms(triple);
if (!pwPlatform || !pyPlatforms) {
  console.error(`[lemo] 不支持的 target triple: ${triple}`);
  process.exit(1);
}

// ── 幂等短路 ────────────────────────────────────────────────────────────
// 判据：manifest 存在 + 版本/triple 匹配 + 四个 payload 目录非空。
// 只判 manifest 不够——中断的构建会留下「manifest 已写、目录半截」的状态。
function payloadDirsOk() {
  const need = ['library', 'chromium', 'python', 'wheels'];
  for (const d of need) {
    const p = path.join(lemoDir, d);
    if (!existsSync(p)) return false;
    const entries = readdirSync(p);
    if (entries.length === 0) return false;
  }
  if (!existsSync(path.join(lemoDir, 'library', 'node_modules', 'playwright-core'))) return false;
  // 语音模型是 voice tier 的另一半，不在 wheelhouse 里。早先只装了 core 的
  // 暂存目录会在这里判不通过，从而补上模型——否则它会被当成「已就位」一直缺旁白。
  return TTS_MODELS.every((f) => existsSync(path.join(lemoDir, 'library', 'core', 'tts', f)));
}

function upToDate() {
  if (!existsSync(manifestPath)) return false;
  let m;
  try { m = JSON.parse(readFileSync(manifestPath, 'utf8')); } catch { return false; }
  if (m.lemoTag !== LEMO_TAG || m.pythonVersion !== PY_VERSION || m.triple !== triple) return false;
  // 依赖档清单进 manifest：改 REQUIREMENTS（例如补 music 档）时，旧暂存目录里
  // 那个 wheelhouse 还是老的一组，必须重建 —— 否则打出来的包缺包、到运行时才炸。
  if (JSON.stringify(m.requirements) !== JSON.stringify(REQUIREMENTS)) return false;
  return payloadDirsOk();
}

if (process.env.HAMUNA_SKIP_LEMO_DOWNLOAD === '1') {
  console.log('[lemo] HAMUNA_SKIP_LEMO_DOWNLOAD=1，跳过');
  process.exit(upToDate() ? 0 : 1);
}

if (upToDate()) {
  process.exit(0);
}

console.log(`[lemo] 准备运行时（${triple}，lemo ${LEMO_TAG}，python ${PY_VERSION}）...`);

const tmpRoot = path.join(lemoDir, '.build-tmp');
rmSync(tmpRoot, { recursive: true, force: true });
mkdirSync(tmpRoot, { recursive: true });
// 目标目录整体重建——半截的 payload 比没有更危险（运行时 manifest 会误判）。
for (const d of ['library', 'chromium', 'python', 'wheels']) {
  rmSync(path.join(lemoDir, d), { recursive: true, force: true });
}
rmSync(manifestPath, { force: true });
mkdirSync(lemoDir, { recursive: true });

function fail(msg) {
  console.error(`[lemo] ${msg}`);
  rmSync(tmpRoot, { recursive: true, force: true });
  process.exit(1);
}

/**
 * Node ≥20.12（CVE-2024-27980）拒绝在 `shell: false` 下 spawn `.cmd` / `.bat`：
 * Windows 上的 `npm` 就是 `npm.cmd`，无扩展名时 `CreateProcess` 找不到它，
 * spawnSync 直接返回 ENOENT（本机手动构建从没触发过，GH Actions 的 Windows
 * runner 一跑就挂在 `[lemo] 无法执行 npm`）。与 `scripts/setup-tsx-runtime.mjs`
 * 同一处理：显式 `.cmd` + `shell`。
 *
 * `shell: true` 会让 cmd.exe 重新拼接命令行，参数里带空格或元字符就要自己引号。
 * 这里只有 npm 走这条分支，参数全是无空格的 `--flag`，安全。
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

// 流式落盘：voice 资产包 337MB，`arrayBuffer()` 会先整体进内存（峰值 ~700MB）。
async function download(url, dest) {
  const res = await fetch(url, { redirect: 'follow' });
  if (!res.ok) fail(`下载失败 ${res.status}: ${url}`);
  await pipeline(Readable.fromWeb(res.body), createWriteStream(dest));
}

function sha256(file) {
  return new Promise((resolve, reject) => {
    const h = crypto.createHash('sha256');
    createReadStream(file)
      .on('data', (c) => h.update(c))
      .on('error', reject)
      .on('end', () => resolve(h.digest('hex')));
  });
}

// ── 1. 库快照 ───────────────────────────────────────────────────────────
// 按 tag 下 tarball 而不是 git clone：构建机可能没有 git，Windows 上更不可靠。
// 剪枝规则对齐上游 setup.sh 的 sparse-checkout，但**保留 styles/*/demo/tools/**
// ——Edit & Documentary 风格要在写 TREATMENT 之前用其中的 footage.py 找素材，
// 上游靠 `setup.sh demo <slug>` 按需拉，我们没有 git，只能随包带（2.3MB）。
async function stageLibrary() {
  console.log('[lemo] 下载库快照...');
  const tarPath = path.join(tmpRoot, 'lemo.tar.gz');
  await download(
    `https://codeload.github.com/lemomo-ai/lemo-opuscar/tar.gz/refs/tags/${LEMO_TAG}`,
    tarPath,
  );
  const actual = await sha256(tarPath);
  if (actual !== LEMO_TARBALL_SHA256) {
    fail(`库归档 SHA-256 不匹配：期望 ${LEMO_TARBALL_SHA256}，实得 ${actual}`);
  }

  const extractDir = path.join(tmpRoot, 'extract');
  mkdirSync(extractDir, { recursive: true });
  run('tar', ['-xzf', tarPath, '-C', extractDir]);
  const root = readdirSync(extractDir).find((n) => n.startsWith('lemo-opuscar-'));
  if (!root) fail('解包后找不到 lemo-opuscar-* 根目录');
  const src = path.join(extractDir, root);

  // 剪枝：画廊 21MB、文档图片 15MB、每个风格的 demo 源码 39MB 图片，都不进包。
  rmSync(path.join(src, 'styleboard'), { recursive: true, force: true });
  rmSync(path.join(src, 'docs'), { recursive: true, force: true });
  rmSync(path.join(src, '.github'), { recursive: true, force: true });
  const stylesDir = path.join(src, 'styles');
  if (existsSync(stylesDir)) {
    // `styles/` 下不全是风格目录 —— 还有 README.md。只认目录，否则
    // `styles/README.md/poster.jpg` 会抛 ENOTDIR 把整个构建打挂。
    const styleDirs = readdirSync(stylesDir)
      .map((name) => path.join(stylesDir, name))
      .filter((p) => lstatSync(p).isDirectory());
    for (const styleDir of styleDirs) {
      const demo = path.join(styleDir, 'demo');
      if (existsSync(demo)) {
        for (const entry of readdirSync(demo)) {
          if (entry === 'tools') continue; // 素材工具必须留
          rmSync(path.join(demo, entry), { recursive: true, force: true });
        }
      }
      rmSync(path.join(styleDir, 'poster.jpg'), { force: true });
    }
  }

  const dest = path.join(lemoDir, 'library');
  renameSync(src, dest);
  console.log(`[lemo] 库就位：${dest}`);
}

// ── 2. node_modules ─────────────────────────────────────────────────────
// three.js（30MB）与 playwright-core（14MB）都是纯 JS，跨平台通用，只装一份。
// 用宿主 npm：不引入额外运行时，且这两个包没有 native binding。
function stageNodeModules() {
  console.log('[lemo] 安装 node_modules...');
  const libDir = path.join(lemoDir, 'library');
  run('npm', ['ci', '--omit=dev', '--no-audit', '--no-fund'], { cwd: libDir });
  if (!existsSync(path.join(libDir, 'node_modules', 'playwright-core'))) {
    fail('npm ci 后没有 playwright-core');
  }
}

// ── 3. headless Chrome ──────────────────────────────────────────────────
// 用 playwright-core 自己的 cli 安装，保证 revision 与 playwright-core 版本对齐
// （用 `npx playwright install` 会装另一个版本的浏览器，启动时报 revision 不匹配）。
// PLAYWRIGHT_HOST_PLATFORM_OVERRIDE 让交叉构建下对目标平台而非宿主。
function stageChromium() {
  console.log('[lemo] 安装 chromium-headless-shell...');
  const libDir = path.join(lemoDir, 'library');
  const browsersPath = path.join(tmpRoot, 'browsers');
  mkdirSync(browsersPath, { recursive: true });
  run(
    process.execPath,
    [path.join('node_modules', 'playwright-core', 'cli.js'), 'install', 'chromium-headless-shell'],
    {
      cwd: libDir,
      env: {
        ...process.env,
        PLAYWRIGHT_BROWSERS_PATH: browsersPath,
        PLAYWRIGHT_HOST_PLATFORM_OVERRIDE: pwPlatform,
      },
    },
  );
  const shellDir = readdirSync(browsersPath).find((n) => n.startsWith('chromium_headless_shell-'));
  if (!shellDir) fail('playwright 没有产出 chromium_headless_shell-* 目录');
  // locales 48MB 里只有 en-US.pak 会被用到；lemo 的页面全是自绘，不依赖系统语言包。
  // 保留整个 chromium_headless_shell-<rev>/ 层（运行时按这个结构找 exe）。
  const inner = path.join(browsersPath, shellDir);
  for (const sub of readdirSync(inner)) {
    const locales = path.join(inner, sub, 'locales');
    if (existsSync(locales)) {
      for (const f of readdirSync(locales)) {
        if (!/^en-US\.pak$/.test(f)) rmSync(path.join(locales, f), { force: true });
      }
    }
  }
  renameSync(inner, path.join(lemoDir, 'chromium'));
  console.log('[lemo] chromium 就位');
}

// ── 4. Python ───────────────────────────────────────────────────────────
// python-build-standalone 的 install_only 包：自带 pip，无需系统 Python。
// 这是本项目「不依赖用户系统安装的运行时」红线的唯一合规解。
async function stagePython() {
  console.log('[lemo] 下载 python-build-standalone...');
  const tarball = `cpython-${PY_VERSION}+${PY_TAG}-${triple}-install_only.tar.gz`;
  const url = `https://github.com/astral-sh/python-build-standalone/releases/download/${PY_TAG}/${encodeURIComponent(tarball)}`;
  const tarPath = path.join(tmpRoot, 'python.tar.gz');
  await download(url, tarPath);
  const extractDir = path.join(tmpRoot, 'pyextract');
  mkdirSync(extractDir, { recursive: true });
  run('tar', ['-xzf', tarPath, '-C', extractDir]);
  const pyDir = path.join(extractDir, 'python');
  if (!existsSync(pyDir)) fail('python 归档里找不到 python/ 目录');
  renameSync(pyDir, path.join(lemoDir, 'python'));
  console.log('[lemo] python 就位');
}

// ── 5. 离线 wheelhouse ──────────────────────────────────────────────────
// 目标平台的 native wheel（numpy/scipy/pillow）必须按 --platform 选，
// 否则在 macOS 上为 Windows 包下到的是 .dylib。
// pip 用宿主解释器即可：--platform 只影响选择逻辑。
function stageWheels() {
  console.log('[lemo] 下载 wheelhouse...');
  const libDir = path.join(lemoDir, 'library');
  const wheelsDir = path.join(lemoDir, 'wheels');
  mkdirSync(wheelsDir, { recursive: true });
  const pip = process.platform === 'win32' ? 'python' : 'python3';
  run(pip, [
    '-m', 'pip', 'download',
    ...REQUIREMENTS.flatMap((r) => ['-r', path.join(libDir, r)]),
    '-d', wheelsDir,
    '--only-binary=:all:',
    ...pyPlatforms.flatMap((p) => ['--platform', p]),
    '--python-version', '3.12',
  ], { cwd: libDir });
  if (readdirSync(wheelsDir).length === 0) fail('wheelhouse 为空');
  console.log(`[lemo] wheels 就位：${readdirSync(wheelsDir).length} 个`);
}

// ── 5b. Kokoro 模型（voice tier 的另一半） ───────────────────────────────
// 语音模型不是 pip 包，是上游 GitHub release 里的 337MB 资产包（`tools/assets.json`
// 的 `voice`）。缺它时 `tts.py` 会报「install the voice tier」—— 因为上游的
// 安装命令同时装了 wheel 和模型，我们这条离线路径必须自己把模型也带上。
// 只取 tar 里 TTS 用得到的两个文件：整包（含示例音频）解出来是 353MB。
async function stageVoiceModel() {
  console.log('[lemo] 下载 Kokoro 语音模型...');
  const libDir = path.join(lemoDir, 'library');
  const assets = JSON.parse(readFileSync(path.join(libDir, 'tools', 'assets.json'), 'utf8'));
  const pack = assets.packs?.voice;
  if (!pack?.file || !pack?.sha256) fail('tools/assets.json 里没有 voice 资产条目');

  const tarPath = path.join(tmpRoot, 'voice.tar');
  await download(
    `https://github.com/${assets.repo}/releases/download/${assets.tag}/${pack.file}`,
    tarPath,
  );
  const actual = await sha256(tarPath);
  if (actual !== pack.sha256) fail(`voice 资产 SHA-256 不匹配：期望 ${pack.sha256}，实得 ${actual}`);

  const extractDir = path.join(tmpRoot, 'voiceextract');
  mkdirSync(extractDir, { recursive: true });
  run('tar', ['-xf', tarPath, '-C', extractDir]);
  // 资产包内布局可能带一层 core/tts/，也可能平铺；两个都认。
  let found = 0;
  const walk = (dir) => {
    for (const name of readdirSync(dir)) {
      const p = path.join(dir, name);
      if (lstatSync(p).isDirectory()) { walk(p); continue; }
      if (TTS_MODELS.includes(name)) {
        renameSync(p, path.join(libDir, 'core', 'tts', name));
        found++;
      }
    }
  };
  walk(extractDir);
  if (found !== TTS_MODELS.length) fail(`voice 资产包里缺文件（找到 ${found}/${TTS_MODELS.length}）`);
  console.log('[lemo] Kokoro 模型就位');
}

// ── 6. manifest ─────────────────────────────────────────────────────────
function writeManifest() {
  const manifest = {
    lemoTag: LEMO_TAG,
    pythonVersion: PY_VERSION,
    pythonTag: PY_TAG,
    triple,
    voiceTier: true,
    requirements: REQUIREMENTS,
    builtAt: new Date().toISOString(),
  };
  writeFileSync(manifestPath, JSON.stringify(manifest, null, 2) + '\n');
  console.log(`[lemo] manifest 已写：${manifestPath}`);
}

try {
  await stageLibrary();
  stageNodeModules();
  stageChromium();
  await stagePython();
  stageWheels();
  await stageVoiceModel();
  writeManifest();
  rmSync(tmpRoot, { recursive: true, force: true });
  console.log('[lemo] 完成');
} catch (err) {
  fail(`未捕获异常：${err?.stack || err}`);
}
