import { execFileSync } from 'node:child_process';
import {
  chmodSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

/**
 * 随包 Agent 模板的打包护栏。
 *
 * 背景：`bundle.resources` 的目录项由 tauri-build 用 walkdir **无过滤**遍历，
 * 遍历到的错误会冒泡成 build script panic（`Permission denied (os error 13)`），
 * 遍历到的全部内容都会被复制进安装包。所以模板的打包输入不能是「随手就能被
 * 污染的活动工作树」——`scripts/prepare_agent_templates.mjs` 负责过滤式暂存，
 * 这里钉住它的三条不变量：
 *
 *   1. 配置与磁盘同步（新增模板必须同时改 tauri.conf.json，否则构建期才炸）；
 *   2. 源码树里不出现嵌套 VCS 元数据（clone 进来 = 构建崩 + 安装包泄漏整套历史）；
 *   3. 暂存确实过滤掉了该过滤的东西，且不产生「每次构建都重编」的文件 churn。
 */

const repoRoot = process.cwd();
const script = join(repoRoot, 'scripts/prepare_agent_templates.mjs');
const tauriConf = JSON.parse(readFileSync(join(repoRoot, 'src-tauri/tauri.conf.json'), 'utf8')) as {
  build: { beforeBuildCommand: string; beforeDevCommand: string };
  bundle: { resources: Record<string, string> };
};

const STAGED_PREFIX = 'resources/agent-templates/';

/** tauri.conf.json 里指向暂存目录的模板条目 → 模板 id。 */
function stagedTemplateIds(): string[] {
  return Object.keys(tauriConf.bundle.resources)
    .filter((key) => key.startsWith(STAGED_PREFIX))
    .map((key) => key.slice(STAGED_PREFIX.length))
    .sort();
}

/** 递归找同名目录（任意层级）。 */
function findDirsNamed(root: string, name: string): string[] {
  const hits: string[] = [];
  const stack = [root];
  while (stack.length > 0) {
    const dir = stack.pop() as string;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      if (!entry.isDirectory()) continue;
      const path = join(dir, entry.name);
      if (entry.name === name) hits.push(path);
      else stack.push(path);
    }
  }
  return hits;
}

const tempDirs: string[] = [];
function tempDir(prefix: string): string {
  const dir = join(repoRoot, 'node_modules', '.cache', `agent-templates-test-${prefix}-${process.pid}-${tempDirs.length}`);
  rmSync(dir, { force: true, recursive: true });
  mkdirSync(dir, { recursive: true });
  tempDirs.push(dir);
  return dir;
}

afterEach(() => {
  for (const dir of tempDirs.splice(0)) rmSync(dir, { force: true, recursive: true });
});

function runStaging(srcRoot: string, destRoot: string, bundleResourceDir?: string): void {
  execFileSync(process.execPath, [script, '--src-root', srcRoot, '--dest-root', destRoot], {
    cwd: repoRoot,
    encoding: 'utf8',
    stdio: ['ignore', 'pipe', 'pipe'], // 脚本的告警别刷测试日志
    env: {
      ...process.env,
      HAMUNA_BUNDLE_RESOURCE_DIR: bundleResourceDir ?? '',
    },
  });
}

describe('随包 Agent 模板的打包', () => {
  it('tauri build / dev 前都会重新暂存模板 —— 构建入口漏调会打进去上一轮的旧模板', () => {
    // 暂存目录是 gitignored 的，构建入口不跑 prepare 脚本时，安装包里的
    // resources/agent-templates/ 是上一次手动暂存的快照（或根本不存在）——
    // 升级包于是带着旧版 sino 规范，而运行时 template_sync 再勤也只能同步到旧内容。
    for (const [key, command] of [
      ['beforeBuildCommand', tauriConf.build.beforeBuildCommand],
      ['beforeDevCommand', tauriConf.build.beforeDevCommand],
    ] as const) {
      expect(command, key).toContain('node scripts/prepare_agent_templates.mjs');
    }
  });

  it('tauri.conf.json 的模板条目与 agent-templates/ 下的目录一一对应', () => {
    const onDisk = readdirSync(join(repoRoot, 'agent-templates'), { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    // 新增模板只改 agent-templates/ 而忘了改 tauri.conf.json → 这里红，
    // 而不是等到 tauri-build 在构建期报「资源不存在」。
    expect(stagedTemplateIds()).toEqual(onDisk);
    for (const id of onDisk) {
      expect(existsSync(join(repoRoot, 'agent-templates', id, 'CLAUDE.md')), `${id}/CLAUDE.md`).toBe(true);
    }
  });

  it('包内目标键仍是模板 id —— 运行期按 <resource_dir>/<id>/CLAUDE.md 找模板', () => {
    // template_sync.rs::resolve_template_source 拼的是 resource_dir/<id>/CLAUDE.md。
    // 目标键一改，运行期就找不到模板，而构建期不会报错。
    for (const id of stagedTemplateIds()) {
      expect(tauriConf.bundle.resources[`${STAGED_PREFIX}${id}`]).toBe(id);
    }
  });

  it('源码树里没有嵌套 VCS 元数据 —— clone 进来会同时炸掉构建与安装包', () => {
    // walkdir 遍历资源目录时遇到 `.git/objects/pack/*.pack` 里的不可读文件 →
    // build script panic（Permission denied (os error 13)）；
    // 同一个遍历还会把整套 git 历史复制进安装包。
    for (const name of ['.git', '.hg', '.svn']) {
      expect(findDirsNamed(join(repoRoot, 'agent-templates'), name), name).toEqual([]);
    }
  });

  it('暂存脚本产出的模板集合与配置一致（脚本漏掉一个模板 → 构建期资源缺失）', () => {
    const srcRoot = tempDir('src');
    const destRoot = tempDir('dest');
    for (const id of stagedTemplateIds()) {
      mkdirSync(join(srcRoot, id), { recursive: true });
      writeFileSync(join(srcRoot, id, 'CLAUDE.md'), `# ${id}\n`);
    }
    runStaging(srcRoot, destRoot);
    const produced = readdirSync(destRoot, { withFileTypes: true })
      .filter((entry) => entry.isDirectory())
      .map((entry) => entry.name)
      .sort();
    expect(produced).toEqual(stagedTemplateIds());
  });

  it('暂存过滤掉 VCS 元数据 / 依赖树 / 本地缓存 / 凭据目录 / 符号链接', () => {
    const srcRoot = tempDir('src');
    const destRoot = tempDir('dest');
    const templateDir = join(srcRoot, 'sino');
    mkdirSync(join(templateDir, '.claude', 'skills'), { recursive: true });
    writeFileSync(join(templateDir, 'CLAUDE.md'), '# sino\n');
    writeFileSync(join(templateDir, '.claude', 'skills', 'SKILL.md'), 'skill\n');
    // 各条排除规则各放一个「不该进包」的东西。
    mkdirSync(join(templateDir, '.git'), { recursive: true });
    writeFileSync(join(templateDir, '.git', 'config'), '[core]\n');
    mkdirSync(join(templateDir, 'node_modules'), { recursive: true });
    writeFileSync(join(templateDir, 'node_modules', 'pkg.js'), 'module.exports = 1;\n');
    mkdirSync(join(templateDir, '.config'), { recursive: true });
    writeFileSync(join(templateDir, '.config', 'credentials'), 'SECRET=1\n');
    mkdirSync(join(templateDir, '__pycache__'), { recursive: true });
    writeFileSync(join(templateDir, '__pycache__', 'x.pyc'), 'pyc\n');
    mkdirSync(join(templateDir, '.tokensave'), { recursive: true });
    writeFileSync(join(templateDir, '.tokensave', 'tokensave.db'), 'sqlite\n');
    mkdirSync(join(templateDir, 'workspace'), { recursive: true });
    writeFileSync(join(templateDir, 'workspace', 'draft.md'), 'draft\n');
    try {
      symlinkSync('/etc/passwd', join(templateDir, 'leak-link'));
    } catch {
      // Windows 上没有建符号链接的权限就跳过这一条；其它断言不受影响。
    }

    runStaging(srcRoot, destRoot);

    const staged = join(destRoot, 'sino');
    expect(existsSync(join(staged, 'CLAUDE.md'))).toBe(true);
    expect(existsSync(join(staged, '.claude', 'skills', 'SKILL.md'))).toBe(true);
    for (const excluded of ['.git', 'node_modules', '.config', '__pycache__', '.tokensave', 'workspace']) {
      expect(existsSync(join(staged, excluded)), excluded).toBe(false);
    }
    // 符号链接：tauri-build 复制资源时会解引用，跟着走就把包外内容拷进安装包。
    expect(existsSync(join(staged, 'leak-link'))).toBe(false);
  });

  it('源文件内容变了，暂存副本跟着变（构建期拿到的必须是最新内容）', () => {
    const srcRoot = tempDir('src');
    const destRoot = tempDir('dest');
    const templateDir = join(srcRoot, 'sino');
    mkdirSync(templateDir, { recursive: true });
    writeFileSync(join(templateDir, 'CLAUDE.md'), '# sino v1\n');

    runStaging(srcRoot, destRoot);
    expect(readFileSync(join(destRoot, 'sino', 'CLAUDE.md'), 'utf8')).toBe('# sino v1\n');

    writeFileSync(join(templateDir, 'CLAUDE.md'), '# sino v2\n');
    runStaging(srcRoot, destRoot);
    expect(readFileSync(join(destRoot, 'sino', 'CLAUDE.md'), 'utf8')).toBe('# sino v2\n');
  });

  it('资源落地目录里的上一轮残留被清掉（tauri-build 只覆盖、不删除）', () => {
    const srcRoot = tempDir('src');
    const destRoot = tempDir('dest');
    const bundleDir = tempDir('bundle');
    const templateDir = join(srcRoot, 'sino');
    mkdirSync(templateDir, { recursive: true });
    writeFileSync(join(templateDir, 'CLAUDE.md'), '# sino\n');
    // 模拟上一轮构建漏进包里的东西：clone 进来的仓库历史。
    mkdirSync(join(bundleDir, 'sino', '.git', 'objects'), { recursive: true });
    writeFileSync(join(bundleDir, 'sino', '.git', 'objects', 'pack-id'), 'deadbeef\n');

    runStaging(srcRoot, destRoot, bundleDir);

    expect(existsSync(join(bundleDir, 'sino', '.git'))).toBe(false);
  });

  it('内容没变就不重写 —— 每次构建都重写会让 cargo 永远判定「变了」', () => {
    const srcRoot = tempDir('src');
    const destRoot = tempDir('dest');
    const templateDir = join(srcRoot, 'sino');
    mkdirSync(templateDir, { recursive: true });
    writeFileSync(join(templateDir, 'CLAUDE.md'), '# sino\n');

    runStaging(srcRoot, destRoot);
    const first = statSync(join(destRoot, 'sino', 'CLAUDE.md')).mtimeMs;

    runStaging(srcRoot, destRoot);
    expect(statSync(join(destRoot, 'sino', 'CLAUDE.md')).mtimeMs).toBe(first);
  });

  it('源里删掉的文件不会留在包里（陈旧副本 = 装进用户机器的幽灵技能）', () => {
    const srcRoot = tempDir('src');
    const destRoot = tempDir('dest');
    const templateDir = join(srcRoot, 'sino');
    mkdirSync(join(templateDir, '.claude', 'skills'), { recursive: true });
    writeFileSync(join(templateDir, 'CLAUDE.md'), '# sino\n');
    writeFileSync(join(templateDir, '.claude', 'skills', 'old.md'), 'old\n');

    runStaging(srcRoot, destRoot);
    expect(existsSync(join(destRoot, 'sino', '.claude', 'skills', 'old.md'))).toBe(true);

    rmSync(join(templateDir, '.claude', 'skills', 'old.md'));
    runStaging(srcRoot, destRoot);
    expect(existsSync(join(destRoot, 'sino', '.claude', 'skills', 'old.md'))).toBe(false);
  });

  it('读不了的源文件被跳过而不是让构建崩掉', () => {
    if (typeof process.getuid === 'function' && process.getuid() === 0) return; // root 能读任何文件，测不了
    const srcRoot = tempDir('src');
    const destRoot = tempDir('dest');
    const templateDir = join(srcRoot, 'sino');
    mkdirSync(templateDir, { recursive: true });
    writeFileSync(join(templateDir, 'CLAUDE.md'), '# sino\n');
    const locked = join(templateDir, 'locked.bin');
    writeFileSync(locked, 'binary\n');
    chmodSync(locked, 0o000);

    try {
      runStaging(srcRoot, destRoot);
      expect(existsSync(join(destRoot, 'sino', 'CLAUDE.md'))).toBe(true);
      expect(existsSync(join(destRoot, 'sino', 'locked.bin'))).toBe(false);
    } finally {
      chmodSync(locked, 0o644);
    }
  });

  it('暂存目录在版本库之外（不进 git）', () => {
    // 暂存是构建产物，提交它 = 把两份模板塞进仓库，改一处漏一处。
    execFileSync('git', ['check-ignore', '-q', 'src-tauri/resources/agent-templates/'], { cwd: repoRoot });
  });
});
