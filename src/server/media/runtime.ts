/**
 * 媒体运行时的使用侧（Node）。
 *
 * 载荷（python / wheels / chromium / playwright-core / Kokoro 模型）不随安装包分发
 * —— 会撞 Windows NSIS 的 2GB 墙。由 Rust（`media_runtime.rs`）下载并原子发布到
 * `~/.hamuna/runtimes/media/<version>/`，这里只做三件事：
 *
 * 1. 解析载荷根：本地开发时 `Resources/media/` 存在就直接用
 *    （`npm run media:prepare` 产出的那份），否则取下载目录下的当前版本。
 * 2. 在载荷内建 Python venv（`<payload>/.venv`）并离线装 wheel。
 * 3. 建完 venv 后导出音色清单 `voices.json`（前端 / CLI 都读它）。
 *
 * **没有拷贝、没有 symlink**：载荷本来就落在用户可写目录，直接原地使用。
 *
 * 什么时候建 venv：sidecar 启动后由 `src/server/index.ts` 以 `void` 后台调，
 * **不 await**；下载刚完成时由设置页触发 `POST /api/admin/media/runtime/ensure`，
 * 否则用户得重启 App 才能用。
 */

import {
  existsSync, readFileSync, writeFileSync, readdirSync, rmSync, lstatSync,
} from 'node:fs';
import { join } from 'node:path';
import { getHomeDirOrNull } from '../utils/platform';
import { getBundledResourcePath } from '../utils/runtime';
import { withFileLock } from '../utils/file-lock';
import { spawn } from '../utils/subprocess';
import mediaRuntimeLock from '../../shared/media-runtime.json';

/** 本构建期望的载荷版本（Rust 侧同一份锁文件）。 */
export const MEDIA_RUNTIME_VERSION: string = mediaRuntimeLock.version;

/** 包内 payload 根（开发构建 / 手动 `npm run media:prepare` 后存在）。 */
export function getBundledMediaDir(): string | null {
  return getBundledResourcePath('media');
}

/** 载荷根。包内那份存在时优先（本地开发直接改库方便）；否则是下载目录下的当前版本。 */
export function getMediaRuntimeRoot(): string | null {
  const bundled = getBundledMediaDir();
  if (bundled) return bundled;
  const home = getHomeDirOrNull();
  return home ? join(home, '.hamuna', 'runtimes', 'media', MEDIA_RUNTIME_VERSION) : null;
}

export type MediaRuntimeStatus =
  | {
    ok: true;
    root: string;
    python: string;
    venvPython: string;
    chrome: string;
    ttsScript: string;
    reused: boolean;
  }
  | { ok: false; stage: string; error: string };

interface MediaManifest {
  version: string;
  pythonVersion: string;
  /** 载荷带了哪几份 requirements。逐字比对，配方变了就重建 venv。 */
  requirements: string[];
}

function readManifest(dir: string): MediaManifest | null {
  try {
    return JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as MediaManifest;
  } catch {
    return null;
  }
}

/** 载荷内解释器路径（三平台）。 */
function payloadPythonExe(root: string): string {
  if (process.platform === 'win32') return join(root, 'python', 'python.exe');
  return join(root, 'python', 'bin', 'python3');
}

export function venvPythonExe(venvDir: string): string {
  return process.platform === 'win32'
    ? join(venvDir, 'Scripts', 'python.exe')
    : join(venvDir, 'bin', 'python');
}

/**
 * 载荷内 headless Chrome 可执行文件。
 *
 * playwright 的目录名按平台变（`chrome-headless-shell-linux64` / `-mac-arm64` /
 * `-win64`），与其维护一张表，不如直接找可执行文件。打包脚本保留了
 * `chromium_headless_shell-<rev>/` 那层，所以布局是
 * `chromium/<rev>/<platform-dir>/chrome-headless-shell[.exe]`。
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
 * 校验载荷 → （必要时）在载荷内建 venv → 导出音色清单。
 *
 * 幂等：venv 解释器在 + stamp 与载荷 manifest 的 requirements 一致即直接返回。
 * 失败时返回具体阶段名，调用方据此告诉用户「哪一步没成」。
 */
export async function ensureMediaRuntime(): Promise<MediaRuntimeStatus> {
  const root = getMediaRuntimeRoot();
  if (!root) {
    return { ok: false, stage: 'home', error: '无法解析用户主目录' };
  }
  const manifest = readManifest(root);
  if (!manifest) {
    // 载荷还没下载，或者下载到一半就被杀（加载目录不会出现在这里 —— 它只在
    // 完整解包并原子 rename 之后才存在）。这是默认状态，不是故障。
    return { ok: false, stage: 'not-installed', error: '媒体运行时尚未下载' };
  }

  const pythonExe = payloadPythonExe(root);
  const chromeExe = bundledChromeExe(root);
  const ttsScript = join(root, 'tts.py');
  if (!existsSync(pythonExe)) {
    return { ok: false, stage: 'python', error: `运行时 Python 缺失：${pythonExe}` };
  }
  if (!chromeExe) {
    return { ok: false, stage: 'chromium', error: '运行时 headless Chrome 缺失' };
  }
  if (!existsSync(ttsScript)) {
    return { ok: false, stage: 'payload', error: '运行时缺少 tts.py' };
  }

  const venvDir = join(root, '.venv');
  const venvPython = venvPythonExe(venvDir);
  const stampPath = join(root, '.venv.json');
  const voicesPath = join(root, 'voices.json');

  const upToDate = (): boolean => {
    if (!existsSync(venvPython) || !existsSync(voicesPath)) return false;
    try {
      const stamp = JSON.parse(readFileSync(stampPath, 'utf8')) as MediaManifest;
      return stamp.version === manifest.version
        && stamp.pythonVersion === manifest.pythonVersion
        && JSON.stringify(stamp.requirements) === JSON.stringify(manifest.requirements);
    } catch {
      return false;
    }
  };

  const ready = (reused: boolean): MediaRuntimeStatus => ({
    ok: true, root, python: pythonExe, venvPython, chrome: chromeExe, ttsScript, reused,
  });

  if (upToDate()) return ready(true);

  // 下载完成后设置页会立刻触发 ensure，而 sidecar 启动时还有一个后台调用；
  // 两个会话同时首次出片也会走到这里。rm + venv + pip 不是原子的 —— 锁住，
  // 第二方拿到锁后重查直接复用。
  try {
    return await withFileLock(
      { lockPath: join(root, '.venv.lock'), timeoutMs: 120_000, staleMs: 300_000 },
      async () => {
        if (upToDate()) return ready(true);
        return buildVenv(root, manifest, pythonExe, chromeExe, ttsScript, venvDir, stampPath, voicesPath);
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
  opts: { timeoutMs?: number } = {},
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn([cmd, ...args], { stdout: 'pipe', stderr: 'pipe' });
    let stderr = '';
    let stdout = '';
    let timedOut = false;
    const timer = opts.timeoutMs
      ? setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, opts.timeoutMs)
      : null;
    const decoder = new TextDecoder();
    (async () => {
      if (!child.stderr) return;
      for await (const chunk of child.stderr) {
        if (stderr.length < 16_000) stderr += decoder.decode(chunk, { stream: true });
      }
    })().catch(() => { /* stderr 读失败不影响退出码判定 */ });
    (async () => {
      if (!child.stdout) return;
      for await (const chunk of child.stdout) {
        if (stdout.length < 64_000) stdout += decoder.decode(chunk, { stream: true });
      }
    })().catch(() => { /* stdout 读失败不影响退出码判定 */ });
    child.exited
      .then((code) => {
        if (timer) clearTimeout(timer);
        resolve({
          code: timedOut ? -1 : code,
          stdout: stdout.trim(),
          stderr: timedOut ? `超时（${opts.timeoutMs}ms）` : stderr.trim(),
        });
      })
      .catch(() => {
        if (timer) clearTimeout(timer);
        resolve({ code: -1, stdout, stderr });
      });
  });
}

async function buildVenv(
  root: string,
  manifest: MediaManifest,
  pythonExe: string,
  chromeExe: string,
  ttsScript: string,
  venvDir: string,
  stampPath: string,
  voicesPath: string,
): Promise<MediaRuntimeStatus> {
  try {
    rmSync(venvDir, { recursive: true, force: true });
    rmSync(stampPath, { force: true });
    rmSync(voicesPath, { force: true });
  } catch (err) {
    return { ok: false, stage: 'venv', error: err instanceof Error ? err.message : String(err) };
  }

  const venv = await runCaptured(pythonExe, ['-m', 'venv', venvDir]);
  if (venv.code !== 0) {
    return { ok: false, stage: 'venv', error: `创建 venv 失败：${venv.stderr || `退出码 ${venv.code}`}` };
  }

  const venvPython = venvPythonExe(venvDir);
  // 按载荷 manifest 声明的档位装。不在这里写死文件名 ——
  // wheelhouse 是按同一份清单打的，两处各写一份必然漂移。
  const pip = await runCaptured(venvPython, [
    '-m', 'pip', 'install', '--no-index',
    '--find-links', join(root, 'wheels'),
    ...manifest.requirements.flatMap((r) => ['-r', join(root, r)]),
  ]);
  if (pip.code !== 0) {
    return { ok: false, stage: 'pip', error: `安装 Python 依赖失败：${pip.stderr.slice(-800) || `退出码 ${pip.code}`}` };
  }

  // 音色清单必须由装了依赖的解释器导出：`import kokoro_onnx` 在这一步之前必然失败。
  const voices = await runCaptured(venvPython, [ttsScript, '--list-voices']);
  if (voices.code !== 0) {
    return { ok: false, stage: 'voices', error: `导出音色清单失败：${voices.stderr.slice(-800) || `退出码 ${voices.code}`}` };
  }
  try {
    JSON.parse(voices.stdout);
    writeFileSync(voicesPath, voices.stdout + '\n');
  } catch {
    return { ok: false, stage: 'voices', error: `音色清单不是合法 JSON：${voices.stdout.slice(0, 200)}` };
  }

  try {
    writeFileSync(
      stampPath,
      JSON.stringify({ ...manifest, builtAt: new Date().toISOString() }, null, 2) + '\n',
    );
  } catch (err) {
    return { ok: false, stage: 'stamp', error: err instanceof Error ? err.message : String(err) };
  }
  return {
    ok: true, root, python: pythonExe, venvPython, chrome: chromeExe, ttsScript, reused: false,
  };
}

/**
 * 已就绪的运行时路径（不建 venv，只读）。TTS / 渲染调用方用它拿解释器。
 * 未安装或 venv 还没建好时返回 null —— 调用方转成「去设置页下载」。
 */
export function getReadyMediaRuntime(): {
  root: string; venvPython: string; ttsScript: string; voicesPath: string; chrome: string | null;
} | null {
  const root = getMediaRuntimeRoot();
  if (!root) return null;
  const venvPython = venvPythonExe(join(root, '.venv'));
  const ttsScript = join(root, 'tts.py');
  if (!existsSync(venvPython) || !existsSync(ttsScript)) return null;
  return {
    root,
    venvPython,
    ttsScript,
    voicesPath: join(root, 'voices.json'),
    chrome: bundledChromeExe(root),
  };
}

/** 音色清单（`tts.py --list-voices` 的产物）。没装运行时返回空数组。 */
export function listMediaVoices(): { id: string; label: string; lang: string }[] {
  const paths = getReadyMediaRuntime();
  if (!paths) return [];
  try {
    return JSON.parse(readFileSync(paths.voicesPath, 'utf8')) as { id: string; label: string; lang: string }[];
  } catch {
    return [];
  }
}

/**
 * 本地配音（Kokoro）。子进程跑 `tts.py`，产出 wav。
 *
 * 超时按「每 100 字 60s」估：CPU 上 1x 实时量级，短句通常几秒；给够余量，
 * 但卡死必须能失败（同 `cancellableFetch` 的纪律）。
 */
export async function synthesizeKokoro(input: {
  text: string;
  voice: string;
  output: string;
}): Promise<{ output: string; durationSeconds: number | null }> {
  const paths = getReadyMediaRuntime();
  if (!paths) throw new Error('媒体运行时尚未就绪，请到 设置 → 视频渲染 下载');
  const timeoutMs = 60_000 + Math.ceil(input.text.length / 100) * 60_000;
  const run = await runCaptured(
    paths.venvPython,
    [paths.ttsScript, '--text', input.text, '--voice', input.voice, '--out', input.output],
    { timeoutMs },
  );
  if (run.code !== 0) {
    throw new Error(`配音失败：${run.stderr.slice(-800) || `退出码 ${run.code}`}`);
  }
  let durationSeconds: number | null = null;
  try {
    durationSeconds = (JSON.parse(run.stdout) as { durationSeconds?: number }).durationSeconds ?? null;
  } catch {
    // tts.py 正常会回一行 JSON；解析不出来不影响产物已经写盘。
  }
  return { output: input.output, durationSeconds };
}
