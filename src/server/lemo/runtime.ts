/**
 * lemo-opuscar 运行时的使用侧（Node）。
 *
 * 载荷（library / python / wheels / chromium / node_modules / Kokoro 模型）不再随
 * 安装包分发 —— 1.2GB 会撞 Windows NSIS 的 2GB 墙。由 Rust（`lemo_runtime.rs`）
 * 下载并原子发布到 `~/.hamuna/runtimes/lemo/<version>/`，这里只做两件事：
 *
 * 1. 解析载荷根：本地开发时 `Resources/lemo/` 存在就直接用（`npm run lemo:prepare`
 *    产出的那份），否则取下载目录下的当前版本。
 * 2. 在载荷内建 Python venv（`<payload>/library/.venv`）并离线装 wheel。lemo 的
 *    脚本硬编码 `$LIB/.venv`，所以 venv 必须落在库根下。
 *
 * **没有拷贝、没有 symlink 了**：以前那一整层存在的唯一理由是 `.app/Resources`
 * 只读。载荷离开安装包后本来就落在用户可写目录，直接原地使用。
 *
 * 什么时候建 venv：sidecar 启动后由 `src/server/index.ts` 以 `void` 后台调，
 * **不 await**；下载刚完成时由设置页触发 `POST /api/admin/lemo/runtime/ensure`，
 * 否则用户得重启 App 才能用。
 */

import {
  existsSync, readFileSync, writeFileSync, readdirSync,
  rmSync, lstatSync,
} from 'node:fs';
import { join } from 'node:path';
import { getHomeDirOrNull } from '../utils/platform';
import { getBundledResourcePath } from '../utils/runtime';
import { withFileLock } from '../utils/file-lock';
import { spawn } from '../utils/subprocess';
import lemoRuntimeLock from '../../shared/lemo-runtime.json';

/** 本构建期望的载荷版本（Rust 侧同一份锁文件）。 */
export const LEMO_RUNTIME_VERSION: string = lemoRuntimeLock.version;

/** 包内 payload 根（开发构建 / 手动 `npm run lemo:prepare` 后存在）。 */
export function getBundledLemoDir(): string | null {
  return getBundledResourcePath('lemo');
}

/**
 * 载荷根。包内那份存在时优先（本地开发直接改库方便）；否则是下载目录下
 * 当前版本的那一份。
 */
export function getLemoRuntimeRoot(): string | null {
  const bundled = getBundledLemoDir();
  if (bundled) return bundled;
  const home = getHomeDirOrNull();
  return home ? join(home, '.hamuna', 'runtimes', 'lemo', LEMO_RUNTIME_VERSION) : null;
}

export type LemoRuntimeStatus =
  | { ok: true; library: string; python: string; chrome: string; reused: boolean }
  | { ok: false; stage: string; error: string };

interface LemoManifest {
  lemoTag: string;
  pythonVersion: string;
  triple: string;
  /**
   * 语音档 + 配乐档是否随载荷。缺它就说明这份载荷是残缺的（打包脚本中断），
   * 直接报出来，别每次启动都重建一遍再在 pip 那步失败。
   */
  voiceTier?: boolean;
  /**
   * 载荷带了哪几份 requirements。**必须逐字比对**：配方只补了一档而 `lemoTag`
   * 没变时，靠 tag 判定会认为 venv 仍然新鲜 —— 缺 numba 到配乐那一步才 ImportError。
   * 打包脚本改 requirements 时必须 bump 锁文件里的 `-r<N>`，这里再兜一层。
   */
  requirements?: string[];
}

/** `tts.py` 硬找的两个模型文件（与 `scripts/prepare_lemo_runtime.mjs` 同一份清单）。 */
const TTS_MODELS = ['kokoro-v1.0.onnx', 'voices-v1.0.bin'];

/** 三档缺一不可：core 渲染 / voice 旁白与字幕 / music 配乐（pluck.py 顶层 import numba）。 */
const REQUIRED_TIERS = ['requirements.txt', 'requirements-voice.txt', 'requirements-music.txt'];

function readManifest(dir: string): LemoManifest | null {
  try {
    return JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as LemoManifest;
  } catch {
    return null;
  }
}

/** 语音档是否就位：Kokoro 模型在且有 voice 依赖清单。 */
function voiceTierPresent(libraryDir: string): boolean {
  if (!existsSync(join(libraryDir, 'requirements-voice.txt'))) return false;
  return TTS_MODELS.every((f) => existsSync(join(libraryDir, 'core', 'tts', f)));
}

function requirementsMatch(stamp: LemoManifest, current: LemoManifest): boolean {
  return JSON.stringify(stamp.requirements) === JSON.stringify(current.requirements);
}

/** 载荷内解释器路径（三平台）。 */
function payloadPythonExe(root: string): string {
  if (process.platform === 'win32') return join(root, 'python', 'python.exe');
  return join(root, 'python', 'bin', 'python3');
}

function venvPythonExe(venvDir: string): string {
  return process.platform === 'win32'
    ? join(venvDir, 'Scripts', 'python.exe')
    : join(venvDir, 'bin', 'python');
}

/**
 * 载荷内 headless Chrome 可执行文件。
 *
 * playwright 的目录名按平台变（`chrome-headless-shell-linux64` /
 * `-mac-arm64` / `-win64`），与其维护一张表，不如直接找可执行文件。
 * 构建脚本把 `chromium_headless_shell-<rev>/` 那层剥掉了，所以实际布局是
 * `chromium/<platform-dir>/chrome-headless-shell[.exe]`；同时也容忍没剥的
 * `chromium/<rev>/<platform-dir>/...`，两处都探。
 */
function isDirectory(p: string): boolean {
  try {
    return lstatSync(p).isDirectory();
  } catch {
    return false;
  }
}

export function bundledChromeExe(root: string): string | null {
  const chromiumRoot = join(root, 'chromium');
  if (!existsSync(chromiumRoot)) return null;
  const exeName = process.platform === 'win32' ? 'chrome-headless-shell.exe' : 'chrome-headless-shell';
  for (const shellDir of readdirSync(chromiumRoot)) {
    const inner = join(chromiumRoot, shellDir);
    // chromium/ 根下还有 DEPENDENCIES_VALIDATED 之类的文件，直接 readdir 会抛 ENOTDIR。
    if (!isDirectory(inner)) continue;
    const direct = join(inner, exeName);
    if (existsSync(direct)) return direct;
    for (const sub of readdirSync(inner)) {
      if (!isDirectory(join(inner, sub))) continue;
      const p = join(inner, sub, exeName);
      if (existsSync(p)) return p;
    }
  }
  return null;
}

/**
 * 校验载荷 → （必要时）在载荷内建 venv。
 *
 * 幂等：venv 解释器在 + stamp 与载荷 manifest 的 requirements 一致即直接返回。
 * 失败时返回具体阶段名，调用方据此告诉用户「哪一步没成」，而不是笼统的
 * 「lemo 不可用」—— 静默降级到媒体中心会产出风格完全不同的片子。
 */
export async function ensureLemoRuntime(): Promise<LemoRuntimeStatus> {
  const root = getLemoRuntimeRoot();
  if (!root) {
    return { ok: false, stage: 'home', error: '无法解析用户主目录' };
  }
  const manifest = readManifest(root);
  if (!manifest) {
    // 载荷还没下载，或者下载到一半就被杀（加载目录不会出现在这里 —— 它只在
    // 完整解包并原子 rename 之后才存在）。这是默认状态，不是故障。
    return { ok: false, stage: 'not-installed', error: '视频渲染运行时尚未下载' };
  }

  const libraryDir = join(root, 'library');
  if (!manifest.voiceTier || !voiceTierPresent(libraryDir)) {
    return {
      ok: false,
      stage: 'payload',
      error: '运行时缺少语音档（Kokoro 模型或 requirements-voice.txt），请重新下载',
    };
  }
  const missingTier = REQUIRED_TIERS.find((r) => !manifest.requirements?.includes(r));
  if (missingTier) {
    return {
      ok: false,
      stage: 'payload',
      error: `运行时 wheelhouse 缺依赖档 ${missingTier}，请重新下载`,
    };
  }

  const pythonExe = payloadPythonExe(root);
  const chromeExe = bundledChromeExe(root);
  if (!existsSync(pythonExe)) {
    return { ok: false, stage: 'python', error: `运行时 Python 缺失：${pythonExe}` };
  }
  if (!chromeExe) {
    return { ok: false, stage: 'chromium', error: '运行时 headless Chrome 缺失' };
  }

  const venvDir = join(libraryDir, '.venv');
  const venvPython = venvPythonExe(venvDir);
  const stampPath = join(root, '.venv.json');

  const upToDate = (): boolean => {
    if (!existsSync(venvPython)) return false;
    if (!existsSync(join(libraryDir, 'AGENTS.md'))) return false;
    if (!existsSync(join(libraryDir, 'node_modules', 'playwright-core'))) return false;
    try {
      const stamp = JSON.parse(readFileSync(stampPath, 'utf8')) as LemoManifest;
      return stamp.lemoTag === manifest.lemoTag
        && stamp.pythonVersion === manifest.pythonVersion
        && stamp.voiceTier === true
        && requirementsMatch(stamp, manifest);
    } catch {
      return false;
    }
  };

  if (upToDate()) {
    return { ok: true, library: libraryDir, python: pythonExe, chrome: chromeExe, reused: true };
  }

  // 下载完成后设置页会立刻触发 ensure，而 sidecar 启动时还有一个后台调用；
  // 两个会话同时首次出片也会走到这里。rm + venv + pip 不是原子的 —— 锁住，
  // 第二方拿到锁后重查直接复用。
  try {
    return await withFileLock(
      { lockPath: join(root, '.venv.lock'), timeoutMs: 120_000, staleMs: 300_000 },
      async () => {
        if (upToDate()) {
          return { ok: true as const, library: libraryDir, python: pythonExe, chrome: chromeExe, reused: true };
        }
        return buildVenv(root, libraryDir, venvDir, stampPath, manifest, pythonExe, chromeExe);
      },
    );
  } catch (err) {
    return { ok: false, stage: 'lock', error: err instanceof Error ? err.message : String(err) };
  }
}

/**
 * 跑一个子进程并收集输出。
 *
 * **不用 `spawnSync`**：建 venv + 装 wheel 是几秒到几十秒的 CPU/IO 活，
 * 同步跑会阻塞 Sidecar 事件循环 —— 这期间 SDK 消息不 drain、SSE 不发、
 * 所有 Tab 的请求都排队。异步 + 收集 stderr 足够，反正整段在 withFileLock 里。
 */
function runCaptured(
  cmd: string,
  args: string[],
): Promise<{ code: number; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn([cmd, ...args], { stdout: 'ignore', stderr: 'pipe' });
    let stderr = '';
    const decoder = new TextDecoder();
    (async () => {
      if (!child.stderr) return;
      for await (const chunk of child.stderr) {
        if (stderr.length < 16_000) stderr += decoder.decode(chunk, { stream: true });
      }
    })().catch(() => { /* stderr 读失败不影响退出码判定 */ });
    child.exited.then((code) => resolve({ code, stderr: stderr.trim() })).catch(() => resolve({ code: -1, stderr }));
  });
}

async function buildVenv(
  root: string,
  libraryDir: string,
  venvDir: string,
  stampPath: string,
  manifest: LemoManifest,
  pythonExe: string,
  chromeExe: string,
): Promise<LemoRuntimeStatus> {
  try {
    rmSync(venvDir, { recursive: true, force: true });
    rmSync(stampPath, { force: true });
  } catch (err) {
    return { ok: false, stage: 'venv', error: err instanceof Error ? err.message : String(err) };
  }

  const venv = await runCaptured(pythonExe, ['-m', 'venv', venvDir]);
  if (venv.code !== 0) {
    return { ok: false, stage: 'venv', error: `创建 venv 失败：${venv.stderr || `退出码 ${venv.code}`}` };
  }

  // 按载荷 manifest 声明的档位装（上面已校验三档齐全）。不在这里写死文件名 ——
  // wheelhouse 是按同一份清单打的，两处各写一份必然漂移。
  const pip = await runCaptured(venvPythonExe(venvDir), [
    '-m', 'pip', 'install', '--no-index',
    '--find-links', join(root, 'wheels'),
    ...manifest.requirements!.flatMap((r) => ['-r', join(libraryDir, r)]),
  ]);
  if (pip.code !== 0) {
    return { ok: false, stage: 'pip', error: `安装 Python 依赖失败：${pip.stderr.slice(-800) || `退出码 ${pip.code}`}` };
  }

  try {
    writeFileSync(
      stampPath,
      JSON.stringify({ ...manifest, builtAt: new Date().toISOString() }, null, 2) + '\n',
    );
  } catch (err) {
    return { ok: false, stage: 'stamp', error: err instanceof Error ? err.message : String(err) };
  }
  return { ok: true, library: libraryDir, python: pythonExe, chrome: chromeExe, reused: false };
}
