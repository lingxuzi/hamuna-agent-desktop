/**
 * 媒体运行时的使用侧（Node）。
 *
 * 载荷（wheels / chromium / playwright-core / Kokoro 模型）不随安装包分发
 * —— 会撞 Windows NSIS 的 2GB 墙。由 Rust（`media_runtime.rs`）下载并原子发布到
 * `~/.hamuna/runtimes/media/<version>/`，这里只做三件事：
 *
 * 1. 解析载荷根：本地开发时 `Resources/media/` 存在就直接用
 *    （`npm run media:prepare` 产出的那份），否则取下载目录下的当前版本。
 * 2. 用 **App 自带的 Python**（不是载荷里的）在载荷内建 venv（`<payload>/.venv`），
 *    离线装 wheel。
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
import { getBundledPythonBinDir, getBundledResourcePath } from '../utils/runtime';
import { withFileLock } from '../utils/file-lock';
import { spawn } from '../utils/subprocess';
import mediaRuntimeLock from '../../shared/media-runtime.json';

/** 本构建期望的载荷版本（Rust 侧同一份锁文件）。 */
export const MEDIA_RUNTIME_VERSION: string = mediaRuntimeLock.version;

/**
 * 建 venv 时那把跨进程锁的两档时间。
 *
 * **timeoutMs 必须大于 staleMs**：`tryBreakStaleLock` 只在锁龄超过 staleMs 后才
 * 考虑回收，所以等待窗口比 stale 短时，这次调用在「能回收」之前就已经超时 ——
 * 孤儿锁永远等不到回收。2026-12-12 实测：建 venv 途中 App 重启，留下 owner 为空的
 * 锁目录，之后每次启动都报 `[lock] File busy ... within 120000ms`，venv 再也建不出来。
 *
 * 60s 的 stale 不会误伤**活着**的构建：锁主 pid 存活时 Windows 分支直接拒绝按年龄
 * 回收，Linux / macOS 还会比对 start_time；只有 owner 已死、或 owner 文件为空
 * （崩在 mkdir 与写 owner 之间）才会被回收。
 *
 * 导出它是为了让 `runtime.unit.test.ts` 把这条不等式钉成断言。
 */
export const VENV_LOCK_TIMING = { timeoutMs: 120_000, staleMs: 60_000 } as const;

/** 语音识别载荷的文件名（`prepare_media_runtime.mjs` 与这里必须逐字一致）。 */
export const ASR_SCRIPT = 'asr.py';
export const ASR_DIR = 'asr';
export const ASR_MODEL = 'model.int8.onnx';
export const ASR_TOKENS = 'tokens.txt';

/** 包内 payload 根（开发构建 / 手动 `npm run media:prepare` 后存在）。 */
export function getBundledMediaDir(): string | null {
  const dir = getBundledResourcePath('media');
  // **目录存在 ≠ 载荷在**。开发态的 `src-tauri/resources/media` 里只有
  // `.gitkeep`（打包前 prepare 才写 manifest），`getBundledResourcePath` 却会
  // 因为它存在而返回它 —— 于是 `getMediaRuntimeRoot()` 拿到一个空目录，
  // `~/.hamuna/runtimes/media/<version>` 里已下载的载荷被完全忽略，
  // 运营面板的音色下拉永远空着（2026-12-11 实测）。
  // 只认带 manifest.json 的目录，否则回落到下载目录。
  return dir && existsSync(join(dir, 'manifest.json')) ? dir : null;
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
    /** 基础解释器（App 自带的那个），形如 `/path/python3` 或 `py -3.12`。 */
    python: string;
    venvPython: string;
    chrome: string;
    ttsScript: string;
    reused: boolean;
  }
  | { ok: false; stage: string; error: string };

interface MediaManifest {
  version: string;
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

interface BasePython {
  command: string;
  prefixArgs: string[];
  version: string;
}

/**
 * 候选基础解释器（按优先级）。
 *
 * - **macOS**：App 随包的 python-build-standalone（`Resources/python-<arch>/`）。
 *   系统 `/usr/bin/python3` 是 3.9，只作最后兜底。
 * - **Windows**：官方安装器注册的 `py -3.12` launcher。**不要先用 `python`** ——
 *   Microsoft Store 的 `python.exe` 别名会抢先命中，指向未安装的占位符。
 * - **Linux**：系统 `python3`（App 不随包 Python）。
 *
 * 为什么载荷里不再带 Python：App 本来就有，再塞一份是 152MB 的重复。
 */
function basePythonCandidates(): { command: string; prefixArgs: string[] }[] {
  if (process.platform === 'darwin') {
    const binDir = getBundledPythonBinDir();
    const bundled = binDir ? join(binDir, 'python3') : null;
    return [
      ...(bundled && existsSync(bundled) ? [{ command: bundled, prefixArgs: [] }] : []),
      { command: 'python3', prefixArgs: [] },
    ];
  }
  if (process.platform === 'win32') {
    return [
      { command: 'py', prefixArgs: ['-3.12'] },
      { command: 'python', prefixArgs: [] },
    ];
  }
  return [
    { command: 'python3', prefixArgs: [] },
    { command: 'python3.12', prefixArgs: [] },
  ];
}

function pythonVersionHint(): string {
  if (process.platform === 'darwin') return '请重新安装 HamunaAgent（安装包自带 Python 3.12）';
  if (process.platform === 'win32') return '请重新运行 HamunaAgent 安装程序并勾选 Python 3.12';
  return '请安装 python3.12（例如 sudo apt install python3.12）';
}

/**
 * 解析可用的基础解释器。
 *
 * **必须 3.12.x**：wheelhouse 是按 cp312 打的（`pip download --python-version 3.12`），
 * 3.11 / 3.13 装不上 numpy / onnxruntime 这些原生 wheel。提前探测一次，
 * 比让用户在「下载完成」之后才看到 pip 报错便宜。
 */
export async function resolveBasePython(): Promise<BasePython | { error: string }> {
  const tried: string[] = [];
  for (const cand of basePythonCandidates()) {
    const label = [cand.command, ...cand.prefixArgs].join(' ');
    const probe = await runCaptured(cand.command, [...cand.prefixArgs, '-V'], { timeoutMs: 10_000 });
    if (probe.code !== 0) {
      tried.push(`${label}（不可用）`);
      continue;
    }
    // Python 3.4+ 把 -V 写到 stdout；老版本和某些发行版写 stderr。两边都看。
    const version = /Python (\d+\.\d+\.\d+)/.exec(probe.stdout + probe.stderr)?.[1];
    if (!version) {
      tried.push(`${label}（读不出版本）`);
      continue;
    }
    if (!version.startsWith('3.12.')) {
      tried.push(`${label} → ${version}`);
      continue;
    }
    return { ...cand, version };
  }
  return {
    error: `媒体运行时需要 Python 3.12，当前找到：${tried.join('；') || '无'}。${pythonVersionHint()}`,
  };
}

export function venvPythonExe(venvDir: string): string {
  return process.platform === 'win32'
    ? join(venvDir, 'Scripts', 'python.exe')
    : join(venvDir, 'bin', 'python');
}

/**
 * 载荷内 headless Chrome 可执行文件。
 *
 * playwright 的平台目录名按平台变（`chrome-headless-shell-linux64` / `-mac-arm64` /
 * `-win64`），与其维护一张表，不如直接找可执行文件。载荷布局是
 * `chromium_headless_shell-<rev>/<platform-dir>/chrome-headless-shell[.exe]` ——
 * revision 那一层是 playwright 的查找键，不能剥掉。
 */
function isDirectory(p: string): boolean {
  try {
    return lstatSync(p).isDirectory();
  } catch {
    return false;
  }
}

export function bundledChromeExe(root: string): string | null {
  if (!existsSync(root)) return null;
  const exeName = process.platform === 'win32' ? 'chrome-headless-shell.exe' : 'chrome-headless-shell';
  // 目录名必须是 `chromium_headless_shell-<rev>` —— playwright（Node 与 Python
  // 两侧）靠它定位浏览器。这里不硬编码 revision，遍历找第一个匹配。
  for (const shellDir of readdirSync(root)) {
    if (!/^chromium_headless_shell-\d+$/.test(shellDir)) continue;
    const inner = join(root, shellDir);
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

  const chromeExe = bundledChromeExe(root);
  const ttsScript = join(root, 'tts.py');
  if (!chromeExe) {
    return { ok: false, stage: 'chromium', error: '运行时 headless Chrome 缺失' };
  }
  if (!existsSync(ttsScript)) {
    return { ok: false, stage: 'payload', error: '运行时缺少 tts.py' };
  }
  if (!existsSync(join(root, ASR_SCRIPT)) || !existsSync(join(root, ASR_DIR, ASR_MODEL))) {
    return { ok: false, stage: 'payload', error: '运行时缺少语音识别载荷（asr.py / 模型）' };
  }

  const venvDir = join(root, '.venv');
  const venvPython = venvPythonExe(venvDir);
  const stampPath = join(root, '.venv.json');
  const voicesPath = join(root, 'voices.json');

  // 判据只含真正决定 venv 内容的两个量：载荷版本 + 配方。
  // **不比对解释器路径**：venv 自带解释器副本，App 升级换了个 3.12.x 不影响已建好的 venv。
  const readStamp = (): (MediaManifest & { basePythonCommand?: string }) | null => {
    try {
      return JSON.parse(readFileSync(stampPath, 'utf8')) as MediaManifest & { basePythonCommand?: string };
    } catch {
      return null;
    }
  };

  const upToDate = (): boolean => {
    if (!existsSync(venvPython) || !existsSync(voicesPath)) return false;
    const stamp = readStamp();
    return stamp?.version === manifest.version
      && JSON.stringify(stamp?.requirements) === JSON.stringify(manifest.requirements);
  };

  const ready = (reused: boolean): MediaRuntimeStatus => ({
    ok: true,
    root,
    python: readStamp()?.basePythonCommand ?? venvPython,
    venvPython,
    chrome: chromeExe,
    ttsScript,
    reused,
  });

  if (upToDate()) return ready(true);

  // 下载完成后设置页会立刻触发 ensure，而 sidecar 启动时还有一个后台调用；
  // 两个会话同时首次出片也会走到这里。rm + venv + pip 不是原子的 —— 锁住，
  // 第二方拿到锁后重查直接复用。
  try {
    return await withFileLock(
      // **staleMs 必须小于 timeoutMs。** `tryBreakStaleLock` 在锁龄没到 staleMs
      // 之前一律拒绝回收（连 owner 都不读），所以 timeout 短于 stale 时，
      // 这次调用在能回收之前就超时了 —— 孤儿锁只能等下一次热重启、
      // 而每次热重启又同样超时。2026-12-12 实测：venv 建到一半 App 重启，
      // 留下 owner 为空的锁目录，之后每次启动都报 `[lock] File busy ... within
      // 120000ms`，venv 永远建不出来。
      //
      // 60s 不会误伤**活着**的构建：锁主 pid 存活时，Windows 分支直接拒绝
      // 按年龄回收（见 `tryBreakStaleLock`），Linux/macOS 还会校验 start_time。
      // 只有 owner 已死 / owner 文件为空（崩在 mkdir 与写 owner 之间）才会被回收。
      { lockPath: join(root, '.venv.lock'), ...VENV_LOCK_TIMING },
      async () => {
        if (upToDate()) return ready(true);
        const base = await resolveBasePython();
        if ('error' in base) return { ok: false, stage: 'python', error: base.error };
        return buildVenv(root, manifest, base, chromeExe, ttsScript, venvDir, stampPath, voicesPath);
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
export function runCaptured(
  cmd: string,
  args: string[],
  opts: { timeoutMs?: number; signal?: AbortSignal } = {},
): Promise<{ code: number; stdout: string; stderr: string }> {
  return new Promise((resolve) => {
    const child = spawn([cmd, ...args], { stdout: 'pipe', stderr: 'pipe' });
    let stderr = '';
    let stdout = '';
    let timedOut = false;
    const onAbort = () => { child.kill('SIGKILL'); };
    opts.signal?.addEventListener('abort', onAbort, { once: true });
    const timer = opts.timeoutMs
      ? setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, opts.timeoutMs)
      : null;
    const decoder = new TextDecoder();
    const readStderr = (async () => {
      if (!child.stderr) return;
      for await (const chunk of child.stderr) {
        if (stderr.length < 16_000) stderr += decoder.decode(chunk, { stream: true });
      }
    })().catch(() => { /* stderr 读失败不影响退出码判定 */ });
    const readStdout = (async () => {
      if (!child.stdout) return;
      for await (const chunk of child.stdout) {
        if (stdout.length < 64_000) stdout += decoder.decode(chunk, { stream: true });
      }
    })().catch(() => { /* stdout 读失败不影响退出码判定 */ });
    // 必须等两个 reader 排空再 resolve。`exited` 由 close 事件 resolve，
    // 而 `for await` 的收尾是另一条微任务链 —— 先 resolve 会让短输出（`python -V`
    // 只有 12 字节）读成空串，版本探测静默失败。
    child.exited
      .then(async (code) => {
        await Promise.all([readStdout, readStderr]);
        if (timer) clearTimeout(timer);
        opts.signal?.removeEventListener('abort', onAbort);
        resolve({
          code: timedOut ? -1 : code,
          stdout: stdout.trim(),
          stderr: timedOut ? `超时（${opts.timeoutMs}ms）` : stderr.trim(),
        });
      })
      .catch(() => {
        if (timer) clearTimeout(timer);
        opts.signal?.removeEventListener('abort', onAbort);
        resolve({ code: -1, stdout, stderr });
      });
  });
}

async function buildVenv(
  root: string,
  manifest: MediaManifest,
  base: BasePython,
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

  const venv = await runCaptured(base.command, [...base.prefixArgs, '-m', 'venv', venvDir]);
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
      JSON.stringify({
        ...manifest,
        basePythonCommand: [base.command, ...base.prefixArgs].join(' '),
        basePythonVersion: base.version,
        builtAt: new Date().toISOString(),
      }, null, 2) + '\n',
    );
  } catch (err) {
    return { ok: false, stage: 'stamp', error: err instanceof Error ? err.message : String(err) };
  }
  return {
    ok: true,
    root,
    python: [base.command, ...base.prefixArgs].join(' '),
    venvPython,
    chrome: chromeExe,
    ttsScript,
    reused: false,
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

/**
 * 已就绪的语音识别路径（不建 venv，只读）。
 *
 * 与 TTS 分开判断：TTS 可用不代表 ASR 载荷在 —— 老版本载荷里根本没有
 * `asr.py` / 模型，拿同一个 `getReadyMediaRuntime()` 会把「没装 ASR」说成
 * 「没装运行时」。
 */
export function getReadyAsrRuntime(): {
  root: string; venvPython: string; asrScript: string; modelDir: string;
} | null {
  const root = getMediaRuntimeRoot();
  if (!root) return null;
  const venvPython = venvPythonExe(join(root, '.venv'));
  const asrScript = join(root, ASR_SCRIPT);
  const modelDir = join(root, ASR_DIR);
  if (!existsSync(venvPython) || !existsSync(asrScript) || !existsSync(join(modelDir, ASR_MODEL))) {
    return null;
  }
  return { root, venvPython, asrScript, modelDir };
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
  if (!paths) throw new Error('媒体运行时尚未就绪，请到 设置 → 媒体运行时 下载');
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
