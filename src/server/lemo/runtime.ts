/**
 * lemo-opuscar 运行时落点（`~/.hamuna/lemo`）。
 *
 * 为什么要从包内拷出来：macOS 的 `.app/Contents/Resources` 在代码签名范围内，
 * 任何写入都会破坏签名。而 lemo 的渲染管线要在库根下建 `node_modules`、
 * `.venv`、`out/`。所以包内那份保持只读，用户目录这份可写。
 *
 * 拷贝什么：只有库本体（约 20MB）。`node_modules`（43MB）/ Kokoro 模型（337MB）/
 * `chromium` / `python` / `wheels` 都留在包内，用 symlink 链过去 —— 只读且体积大
 * （实测约 1.1GB），拷一份等于把安装包翻倍。
 *
 * 什么时候建：sidecar 启动后由 `src/server/index.ts` 以 `void` 后台调，
 * **不 await**。拷贝 + 建 venv 实测 16s，挂在 ready 之前会把首启推后
 * 这么多；而 SDK 只在真的要出片时才需要这些路径（环境变量按会话解析）。
 */

import {
  existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync,
  cpSync, symlinkSync, linkSync, rmSync, lstatSync,
} from 'node:fs';
import { join, sep } from 'node:path';
import { getHomeDirOrNull } from '../utils/platform';
import { getBundledResourcePath } from '../utils/runtime';
import { withFileLock } from '../utils/file-lock';
import { spawn } from '../utils/subprocess';

/** 包内 payload 根（`Resources/lemo/`）。 */
export function getBundledLemoDir(): string | null {
  return getBundledResourcePath('lemo');
}

/** 用户目录运行根（`~/.hamuna/lemo/`）。 */
export function getLemoRuntimeRoot(): string | null {
  const home = getHomeDirOrNull();
  return home ? join(home, '.hamuna', 'lemo') : null;
}

export type LemoRuntimeStatus =
  | { ok: true; library: string; python: string; chrome: string; reused: boolean }
  | { ok: false; stage: string; error: string };

interface LemoManifest {
  lemoTag: string;
  pythonVersion: string;
  triple: string;
  /**
   * 语音档 + 配乐档（kokoro-onnx / edge-tts / faster-whisper / numba + Kokoro 模型）
   * 是否随包。早期的包只有核心档；老 stamp 里没有这个字段 → 判不通过 → 重建一次。
   * 靠它而不是靠时间戳，是因为用户目录那份可能已经建好了核心档。
   */
  voiceTier?: boolean;
  /**
   * 安装包带了哪几份 requirements。**必须逐字比对**：升级只补了一档
   * （比如后加 `requirements-music.txt`）而 `lemoTag` 没变时，靠 tag 判定会认为
   * 用户目录那份仍然新鲜 —— venv 里缺 numba，`pluck.py` 到配乐那一步才 ImportError。
   */
  requirements?: string[];
}

/** `tts.py` 硬找的两个模型文件（与 `scripts/prepare_lemo_runtime.mjs` 同一份清单）。 */
const TTS_MODELS = ['kokoro-v1.0.onnx', 'voices-v1.0.bin'];

function readManifest(dir: string): LemoManifest | null {
  try {
    return JSON.parse(readFileSync(join(dir, 'manifest.json'), 'utf8')) as LemoManifest;
  } catch {
    return null;
  }
}

/** 语音档是否就位：Kokoro 模型在且有 voice 依赖清单。缺任一项就得重建。 */
function voiceTierPresent(libraryDir: string): boolean {
  if (!existsSync(join(libraryDir, 'requirements-voice.txt'))) return false;
  return TTS_MODELS.every((f) => existsSync(join(libraryDir, 'core', 'tts', f)));
}

/** 用户目录那份装的是不是当前这批依赖档。老 stamp 没有该字段 → 一律重建。 */
function requirementsMatch(stamp: LemoManifest, bundled: LemoManifest): boolean {
  return JSON.stringify(stamp.requirements) === JSON.stringify(bundled.requirements);
}

/** 包内解释器路径（三平台）。 */
function bundledPythonExe(bundledDir: string): string {
  if (process.platform === 'win32') return join(bundledDir, 'python', 'python.exe');
  return join(bundledDir, 'python', 'bin', 'python3');
}

/**
 * 包内 headless Chrome 可执行文件。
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

export function bundledChromeExe(bundledDir: string): string | null {
  const root = join(bundledDir, 'chromium');
  if (!existsSync(root)) return null;
  const exeName = process.platform === 'win32' ? 'chrome-headless-shell.exe' : 'chrome-headless-shell';
  for (const shellDir of readdirSync(root)) {
    const inner = join(root, shellDir);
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
 * 建立/校验 `~/.hamuna/lemo`。幂等：manifest 版本一致且产物齐全时直接返回。
 *
 * 失败时返回具体阶段名，调用方据此告诉用户「哪一步没成」，而不是笼统的
 * 「lemo 不可用」—— 静默降级到媒体中心会产出风格完全不同的片子。
 */
export async function ensureLemoRuntime(): Promise<LemoRuntimeStatus> {
  const bundledDir = getBundledLemoDir();
  if (!bundledDir) {
    // 载荷已不随安装包分发（1.2GB 撞 NSIS 的 2GB 墙），改为按需下载到
    // `~/.hamuna/runtimes/lemo/`。这个分支在下载功能落地前是常态，不是故障：
    // 调用方按 `not-installed` 静默处理，别刷 warn。
    return { ok: false, stage: 'not-installed', error: '视频渲染运行时尚未安装' };
  }
  const runtimeRoot = getLemoRuntimeRoot();
  if (!runtimeRoot) {
    return { ok: false, stage: 'home', error: '无法解析用户主目录' };
  }
  const bundledManifest = readManifest(bundledDir);
  if (!bundledManifest) {
    return { ok: false, stage: 'manifest', error: '安装包内 lemo 缺少 manifest.json' };
  }
  // 包内都没有语音档时直接报出来。不报的话会每次启动都重建一遍、再在 pip
  // 那一步失败 —— 表现为「lemo 一直不可用」且日志里看不出为什么。
  if (!bundledManifest.voiceTier || !voiceTierPresent(join(bundledDir, 'library'))) {
    return {
      ok: false,
      stage: 'bundle',
      error: '安装包内 lemo 缺少语音档（Kokoro 模型或 requirements-voice.txt），请重新构建资源',
    };
  }
  // 同理：wheelhouse 是按 bundledManifest.requirements 下的，清单里少一档就意味着
  // 包内 wheels 缺这份的包，pip 那步必失败。提前在 bundle 阶段报，别每次启动重试。
  const REQUIRED_TIERS = ['requirements.txt', 'requirements-voice.txt', 'requirements-music.txt'];
  const missingTier = REQUIRED_TIERS.find((r) => !bundledManifest.requirements?.includes(r));
  if (missingTier) {
    return {
      ok: false,
      stage: 'bundle',
      error: `安装包内 lemo wheelhouse 缺依赖档 ${missingTier}，请重新构建资源`,
    };
  }

  const libraryDir = join(runtimeRoot, 'library');
  const venvDir = join(runtimeRoot, 'venv');
  const stampPath = join(runtimeRoot, '.manifest.json');
  const pythonExe = bundledPythonExe(bundledDir);
  const chromeExe = bundledChromeExe(bundledDir);

  if (!existsSync(pythonExe)) {
    return { ok: false, stage: 'python', error: `包内 Python 缺失：${pythonExe}` };
  }
  if (!chromeExe) {
    return { ok: false, stage: 'chromium', error: '包内 headless Chrome 缺失' };
  }

  // 幂等判据：stamp 与包内 manifest 一致 + 库 + venv 解释器 + 两个链接都在。
  const upToDate = (() => {
    try {
      const stamp = JSON.parse(readFileSync(stampPath, 'utf8')) as LemoManifest;
      if (stamp.lemoTag !== bundledManifest.lemoTag) return false;
      if (stamp.pythonVersion !== bundledManifest.pythonVersion) return false;
      if (!requirementsMatch(stamp, bundledManifest)) return false;
      if (!voiceTierPresent(libraryDir)) return false;
      if (!existsSync(join(libraryDir, 'AGENTS.md'))) return false;
      if (!existsSync(join(venvDir, process.platform === 'win32' ? 'Scripts' : 'bin', process.platform === 'win32' ? 'python.exe' : 'python'))) return false;
      if (!existsSync(join(libraryDir, 'node_modules', 'playwright-core'))) return false;
      return true;
    } catch {
      return false;
    }
  })();
  if (upToDate) {
    return { ok: true, library: libraryDir, python: pythonExe, chrome: chromeExe, reused: true };
  }

  mkdirSync(runtimeRoot, { recursive: true });

  // 两个并发会话同时首次出片会同时走到这里，而下面的 rmSync + cpSync + venv
  // 不是原子的：一方删库时另一方正在写。锁住整个重建过程，第二方拿到锁后
  // 重查幂等判据直接复用。
  try {
    return await withFileLock(
      { lockPath: join(runtimeRoot, '.lock'), timeoutMs: 120_000, staleMs: 300_000 },
      async () => {
        const stillUpToDate = (() => {
          try {
            const stamp = JSON.parse(readFileSync(stampPath, 'utf8')) as LemoManifest;
            return stamp.lemoTag === bundledManifest.lemoTag
              && stamp.pythonVersion === bundledManifest.pythonVersion
              && stamp.voiceTier === true
              && requirementsMatch(stamp, bundledManifest)
              && voiceTierPresent(libraryDir)
              && existsSync(join(libraryDir, 'AGENTS.md'))
              && existsSync(join(libraryDir, 'node_modules', 'playwright-core'));
          } catch { return false; }
        })();
        if (stillUpToDate) {
          return { ok: true as const, library: libraryDir, python: pythonExe, chrome: chromeExe, reused: true };
        }
        return buildRuntime(bundledDir, runtimeRoot, bundledManifest, pythonExe, chromeExe);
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

async function buildRuntime(
  bundledDir: string,
  runtimeRoot: string,
  bundledManifest: LemoManifest,
  pythonExe: string,
  chromeExe: string,
): Promise<LemoRuntimeStatus> {
  const libraryDir = join(runtimeRoot, 'library');
  const venvDir = join(runtimeRoot, 'venv');
  const stampPath = join(runtimeRoot, '.manifest.json');
  try {
    // 重建前先清库（版本变了，旧文件可能残留）；venv 同理由下面重新建。
    rmSync(libraryDir, { recursive: true, force: true });
    rmSync(venvDir, { recursive: true, force: true });
    rmSync(stampPath, { force: true });

    // 1) 库 —— 跳过 node_modules：它 43MB，下一步会换成 symlink 指回包内，
    //    先拷一遍再删等于每次重建白写 43MB。
    cpSync(join(bundledDir, 'library'), libraryDir, {
      recursive: true,
      filter: (src) => {
        const name = src.slice(src.lastIndexOf(sep) + 1);
        // 语音模型 337MB：同上，链接过去，别拷。
        if (name === 'node_modules' || name === '.venv') return false;
        return !TTS_MODELS.includes(name);
      },
    });

    // 2) node_modules → 包内只读副本（Windows 上 symlink 需要权限，
    //    退化时直接拷 —— 43MB 只在没有 symlink 权限的机器上付一次）。
    linkOrCopy(join(bundledDir, 'library', 'node_modules'), join(libraryDir, 'node_modules'));
    // 2b) 语音模型同样只读，同样链过去（`tts.py` 按 `core/tts/<name>` 硬找，
    //     symlink 对它是透明的）。不链的话用户目录要多占 337MB。
    for (const f of TTS_MODELS) {
      linkOrCopy(
        join(bundledDir, 'library', 'core', 'tts', f),
        join(libraryDir, 'core', 'tts', f),
      );
    }
  } catch (err) {
    return { ok: false, stage: 'copy', error: err instanceof Error ? err.message : String(err) };
  }

  // 3) venv —— 异步跑：这几秒到几十秒不能占着 Sidecar 的事件循环。
  const venv = await runCaptured(pythonExe, ['-m', 'venv', venvDir]);
  if (venv.code !== 0) {
    return { ok: false, stage: 'venv', error: `创建 venv 失败：${venv.stderr || `退出码 ${venv.code}`}` };
  }
  const venvPython = join(venvDir, process.platform === 'win32' ? 'Scripts' : 'bin', process.platform === 'win32' ? 'python.exe' : 'python');
  // 按包内 manifest 声明的档位装（`ensureLemoRuntime` 开头已校验三档齐全）：
  // - core：渲染管线本身；
  // - voice（kokoro-onnx / edge-tts / faster-whisper）是旁白与字幕检查的唯一来源；
  // - music（numba）被 `core/audio/pluck.py` 顶层 import，缺了配乐直接 ImportError。
  // 不在这里写死文件名 —— wheelhouse 是按同一份清单下的，两处各写一份必然漂移。
  const pip = await runCaptured(venvPython, [
    '-m', 'pip', 'install', '--no-index',
    '--find-links', join(bundledDir, 'wheels'),
    ...bundledManifest.requirements!.flatMap((r) => ['-r', join(libraryDir, r)]),
  ]);
  if (pip.code !== 0) {
    return { ok: false, stage: 'pip', error: `安装 Python 依赖失败：${pip.stderr.slice(-800) || `退出码 ${pip.code}`}` };
  }

  try {
    // 4) 库内 .venv → 用户目录 venv（lemo 的脚本硬编码 $LIB/.venv）
    linkOrCopy(venvDir, join(libraryDir, '.venv'));

    writeFileSync(
      stampPath,
      JSON.stringify({ ...bundledManifest, builtAt: new Date().toISOString() }, null, 2) + '\n',
    );
    return { ok: true, library: libraryDir, python: pythonExe, chrome: chromeExe, reused: false };
  } catch (err) {
    return { ok: false, stage: 'copy', error: err instanceof Error ? err.message : String(err) };
  }
}

/** symlink；不支持时退回递归拷贝。断链 symlink 先清掉（Node cpSync 的 C++ abort 红线）。 */
function linkOrCopy(source: string, dest: string): void {
  if (existsSync(source)) {
    const isDir = lstatSync(source).isDirectory();
    try {
      if (lstatSync(dest).isSymbolicLink()) rmSync(dest, { force: true });
    } catch { /* 不存在，正常 */ }
    // 只删自己的目标：目录要递归，单个文件（语音模型）force 即可 —— 用 recursive
    // 删文件在某些平台会抛，而删错一层目录的代价太大。
    if (existsSync(dest)) rmSync(dest, { recursive: isDir, force: true });
    if (isDir) {
      try {
        symlinkSync(source, dest, process.platform === 'win32' ? 'junction' : 'dir');
        return;
      } catch {
        // 无权限 / 跨卷：退化为拷贝
      }
    } else if (process.platform !== 'win32') {
      try {
        symlinkSync(source, dest, 'file');
        return;
      } catch { /* 同上 */ }
    } else {
      // Windows 上文件 symlink 要开发者模式 / 管理员，硬链接不要 —— 跨卷才失败。
      try {
        linkSync(source, dest);
        return;
      } catch { /* 跨卷 */ }
    }
  }
  if (existsSync(source)) cpSync(source, dest, { recursive: true });
}
