import { mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

vi.mock('../utils/subprocess', () => ({ spawn: vi.fn() }));
vi.mock('../utils/runtime', () => ({
  getBundledPythonBinDir: vi.fn(() => null),
  getBundledResourcePath: vi.fn(() => null),
}));
vi.mock('../utils/platform', () => ({ getHomeDirOrNull: vi.fn(() => null) }));

import { spawn } from '../utils/subprocess';
import { getBundledResourcePath } from '../utils/runtime';
import { bundledChromeExe, getBundledMediaDir, resolveBasePython } from './runtime';

/**
 * `resolveBasePython()` 是「venv 用什么解释器」的唯一裁决点。
 * 它必须拒绝非 3.12 —— wheelhouse 是 cp312 打的，3.11 / 3.13 装不上原生 wheel。
 * 这里覆盖的是探测顺序与版本闸门，不碰真实进程。
 */

const realPlatform = process.platform;

function fakeHandle(stdout: string, stderr: string, code: number) {
  const enc = new TextEncoder();
  const stream = (text: string) => new ReadableStream<Uint8Array>({
    start(controller) {
      if (text) controller.enqueue(enc.encode(text));
      controller.close();
    },
  });
  return {
    pid: 1,
    stdin: null,
    stdout: stream(stdout),
    stderr: stream(stderr),
    exited: Promise.resolve(code),
    error: undefined,
    exitSignal: undefined,
    unref() {},
    kill() {},
  };
}

/** 按 `"<cmd> <args...>"` 给假进程输出。没登记的命令按 127 处理。 */
function mockSpawn(table: Record<string, { out?: string; err?: string; code?: number }>) {
  vi.mocked(spawn).mockImplementation(((argv: string[]) => {
    const e = table[argv.join(' ')];
    if (!e) return fakeHandle('', 'not found', 127);
    return fakeHandle(e.out ?? '', e.err ?? '', e.code ?? 0);
  }) as never);
}

describe('resolveBasePython', () => {
  beforeEach(() => {
    vi.mocked(spawn).mockReset();
    Object.defineProperty(process, 'platform', { value: 'linux', configurable: true });
  });

  afterEach(() => {
    Object.defineProperty(process, 'platform', { value: realPlatform, configurable: true });
  });

  it('首选候选就是 3.12 时直接用它', async () => {
    mockSpawn({ 'python3 -V': { out: 'Python 3.12.7\n' } });
    await expect(resolveBasePython()).resolves.toEqual({
      command: 'python3',
      prefixArgs: [],
      version: '3.12.7',
    });
  });

  it('首选是 3.11 时退到下一个 3.12 候选', async () => {
    mockSpawn({
      'python3 -V': { out: 'Python 3.11.8\n' },
      'python3.12 -V': { out: 'Python 3.12.7\n' },
    });
    await expect(resolveBasePython()).resolves.toEqual({
      command: 'python3.12',
      prefixArgs: [],
      version: '3.12.7',
    });
  });

  it('版本写在 stderr 也能识别', async () => {
    mockSpawn({ 'python3 -V': { err: 'Python 3.12.3\n' } });
    await expect(resolveBasePython()).resolves.toMatchObject({ version: '3.12.3' });
  });

  it('全都不合格时返回带平台指引的错误', async () => {
    mockSpawn({
      'python3 -V': { out: 'Python 3.13.1\n' },
      'python3.12 -V': { code: 127, err: 'not found' },
    });
    const r = await resolveBasePython();
    expect('error' in r).toBe(true);
    if ('error' in r) {
      expect(r.error).toContain('需要 Python 3.12');
      expect(r.error).toContain('python3.12');
      expect(r.error).toContain('3.13.1');
    }
  });

  it('Windows 首选 py -3.12', async () => {
    Object.defineProperty(process, 'platform', { value: 'win32', configurable: true });
    mockSpawn({ 'py -3.12 -V': { out: 'Python 3.12.10\n' } });
    await expect(resolveBasePython()).resolves.toEqual({
      command: 'py',
      prefixArgs: ['-3.12'],
      version: '3.12.10',
    });
  });
});

describe('getBundledMediaDir', () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'media-bundled-'));
    vi.mocked(getBundledResourcePath).mockReset();
  });

  afterEach(() => {
    vi.mocked(getBundledResourcePath).mockReturnValue(null);
    rmSync(root, { recursive: true, force: true });
  });

  it('只有占位文件的空目录（开发态 resources/media 的 .gitkeep）不算载荷', () => {
    const dir = join(root, 'media');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, '.gitkeep'), '');
    vi.mocked(getBundledResourcePath).mockReturnValue(dir);
    expect(getBundledMediaDir()).toBeNull();
  });

  it('带 manifest.json 的目录才算载荷', () => {
    const dir = join(root, 'media');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'manifest.json'), '{}');
    vi.mocked(getBundledResourcePath).mockReturnValue(dir);
    expect(getBundledMediaDir()).toBe(dir);
  });
});

describe('bundledChromeExe', () => {
  let root: string;

  beforeEach(() => {
    root = mkdtempSync(join(tmpdir(), 'media-chrome-'));
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it('按 chromium_headless_shell-<rev>/<platform>/ 找到可执行文件', () => {
    const exe = process.platform === 'win32' ? 'chrome-headless-shell.exe' : 'chrome-headless-shell';
    const dir = join(root, 'chromium_headless_shell-1243', 'chrome-headless-shell-linux64');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, exe), '');
    expect(bundledChromeExe(root)).toBe(join(dir, exe));
  });

  it('没有 revision 目录时返回 null（旧的剥层布局不再被接受）', () => {
    const dir = join(root, 'chromium', 'chrome-headless-shell-linux64');
    mkdirSync(dir, { recursive: true });
    writeFileSync(join(dir, 'chrome-headless-shell'), '');
    expect(bundledChromeExe(root)).toBeNull();
  });
});
