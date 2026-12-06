import { mkdtempSync, rmSync, symlinkSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join, relative } from 'path';
import { pathToFileURL } from 'url';

import { afterEach, beforeEach, describe, expect, it } from 'vitest';

import { isEntrypoint } from './entrypoint';

// 这些断言钉的是「import 一个模块不能起 Sidecar」这条契约。回归症状很隐蔽：
// 测试全绿，只在统一日志里多出一串 `main() entered, argv=2 args` 后无后文的行，
// 外加一堆缺 --agent-dir 秒退的孤儿进程。
describe('isEntrypoint', () => {
  let dir = '';

  beforeEach(() => {
    dir = mkdtempSync(join(tmpdir(), 'hamuna-entrypoint-'));
  });

  afterEach(() => {
    rmSync(dir, { recursive: true, force: true });
  });

  it('is true when argv[1] is this module', () => {
    const file = join(dir, 'sidecar.js');
    writeFileSync(file, '');
    expect(isEntrypoint(pathToFileURL(file).href, file)).toBe(true);
  });

  it('is false when a different file was executed', () => {
    const self = join(dir, 'sidecar.js');
    const other = join(dir, 'test-runner.js');
    writeFileSync(self, '');
    writeFileSync(other, '');
    expect(isEntrypoint(pathToFileURL(self).href, other)).toBe(false);
  });

  it('resolves symlinks so ~/.hamuna/bin/hamuna still counts as the entrypoint', () => {
    // 安装后的 CLI 是 symlink，字符串比较会永远不等 → 真入口不启动。
    const real = join(dir, 'real.js');
    const link = join(dir, 'link.js');
    writeFileSync(real, '');
    symlinkSync(real, link);
    expect(isEntrypoint(pathToFileURL(real).href, link)).toBe(true);
  });

  it('resolves a relative argv[1] the same way --import tsx/esm passes it', () => {
    // `node --import tsx/esm src/server/index.ts` 给的是相对路径，而
    // import.meta.url 永远是绝对的。
    const file = join(dir, 'sidecar.js');
    writeFileSync(file, '');
    // tmpdir 在 macOS 上常是 /var → /private/var 的 symlink，所以用 path.relative
    // 而不是按 cwd 前缀硬切。
    expect(isEntrypoint(pathToFileURL(file).href, relative(process.cwd(), file))).toBe(true);
  });

  it('defaults to false when it cannot tell', () => {
    // 宁可真入口不启动（Sidecar 连不上，立刻可见），也不要 import 时静默起进程。
    const file = join(dir, 'sidecar.js');
    writeFileSync(file, '');
    expect(isEntrypoint(undefined, file)).toBe(false);
    expect(isEntrypoint(pathToFileURL(file).href, undefined)).toBe(false);
    expect(isEntrypoint(pathToFileURL(file).href, join(dir, 'nope.js'))).toBe(false);
  });
});
