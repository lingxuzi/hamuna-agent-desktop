#!/usr/bin/env node
/**
 * 准备随包发布的 Agent 模板（`src-tauri/resources/agent-templates/`）。
 *
 * **为什么不能把 `agent-templates/` 直接写进 `tauri.conf.json::bundle.resources`**：
 * `bundle.resources` 的目录项由 tauri-build 用 walkdir **无过滤**遍历
 * （tauri-utils `resources.rs` → `WalkDir::new(path)`），遍历到的任何错误
 * （不可读文件、失效权限）都会经 `Err` 冒泡成 build script panic：
 *
 *   error: failed to run custom build command for `hamuna v1.0.63`
 *   Permission denied (os error 13)
 *
 * 而遍历到的**全部**内容都会被复制进安装包 —— 同一个遍历既是构建崩溃的根因，
 * 也是安装包内容的决定者。把一个仓库 clone 进模板目录（自带 `.git/`），
 * 整套 git 历史会跟着进安装包；clone 中途留下的不可读 pack 文件会让构建直接崩。
 * 两件事是同一个动作造成的，修一个必须修另一个。
 *
 * **这里的做法**：构建前把模板**过滤式**拷贝到
 * `src-tauri/resources/agent-templates/`，`tauri.conf.json` 指向那份暂存。
 * 过滤是排除清单制（VCS 元数据 / 构建垃圾 / 本地缓存 / 凭据目录 / 符号链接），
 * 拷贝只写内容变化的文件并保留源 mtime —— 否则 cargo 的 `rerun-if-changed`
 * 每次都会判定「变了」，构建无限重编。
 *
 * **运行期布局不变**：`tauri.conf.json` 的目标键仍是 `mino` / `sino`，包内仍然是
 * `<resource_dir>/<id>/CLAUDE.md`，`template_sync.rs` 一行都不用改。
 *
 * 失败即退出非 0：宁可构建失败，也不要产出一个「模板是半截的」包。
 *
 * 用法：
 *   node scripts/prepare_agent_templates.mjs                 # 暂存到默认位置
 *   node scripts/prepare_agent_templates.mjs --dest-root DIR # 暂存到别处（测试用）
 */

import {
  copyFileSync, existsSync, lstatSync, mkdirSync, readFileSync, readdirSync,
  rmSync, statSync, utimesSync, writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const repoRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

/**
 * 随包发布的模板 id —— 与 `src-tauri/tauri.conf.json::bundle.resources` 里的
 * `resources/agent-templates/<id>` 条目一一对应（`scripts/agent-templates-packaging.unit.test.ts` 钉住）。
 */
export const TEMPLATES = ['mino', 'sino'];

/**
 * 排除的目录名（任意层级）。每条都写明「漏掉会出什么事」——
 * 排除清单的价值全在理由上，半年后没人知道为什么少了一行。
 */
export const EXCLUDED_DIRS = new Set([
  // VCS 元数据：clone 进模板目录时自带，既是构建崩溃的根因（不可读 pack 文件），
  // 也是安装包泄漏面（整套 git 历史）。
  '.git', '.hg', '.svn',
  // 依赖树：几十 MB，里面全是符号链接，还可能带着平台相关的二进制。
  'node_modules',
  // 解释器缓存 / 虚拟环境 / 类型缓存：纯本地产物。
  '__pycache__', '.venv', '.pytest_cache', '.mypy_cache',
  // 编译产物：源码进包就够了。
  'target', 'dist',
  // 本地 token 缓存（mino 里有一份 400KB+ 的 sqlite），纯本地状态。
  '.tokensave',
  // 模板自己的 `.gitignore` 声明「凭据（绝不提交）」—— 漏掉它等于把密钥打进安装包。
  '.config',
  // Claude Code 自动记忆 / 浏览器 MCP 抓取产物 / 草稿区：都是本地运行痕迹，
  // 模板的 `.gitignore` 已经声明过它们不跟踪。
  '.claude-auto-memory', '.playwright-mcp', 'workspace',
]);

/** 排除的文件名。 */
export const EXCLUDED_FILES = new Set(['.DS_Store']);

/**
 * 源目录缺失时（fork 砍掉了模板树、sparse checkout）写入的占位文件。
 * tauri-build 会校验每个 `bundle.resources` 条目都存在，缺一个就硬失败。
 */
const PLACEHOLDER_CLAUDE_MD = '# CI placeholder for Tauri resource validation\n';

/**
 * 过滤式暂存一个模板目录。
 *
 * @param {object} options
 * @param {string} options.srcDir 源模板目录
 * @param {string} options.destDir 暂存目录（会被清理成与源一致）
 * @param {(path: string) => void} [options.onSourcePath] 源路径回调（用于 emit cargo 指令）
 * @returns {{files: number, written: number, skipped: {path: string, reason: string}[], placeholder: boolean}}
 */
export function stageTemplate({ srcDir, destDir, onSourcePath = () => {} }) {
  const kept = new Set();
  const skipped = [];
  let written = 0;

  if (!existsSync(srcDir)) {
    mkdirSync(destDir, { recursive: true });
    writeFileSync(join(destDir, 'CLAUDE.md'), PLACEHOLDER_CLAUDE_MD);
    kept.add('CLAUDE.md');
    sweep(destDir, kept);
    onSourcePath(srcDir);
    return { files: 1, written: 1, skipped, placeholder: true, kept };
  }

  const stack = [''];
  while (stack.length > 0) {
    const relDir = stack.pop();
    const dir = relDir ? join(srcDir, relDir) : srcDir;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const relPath = relDir ? `${relDir}/${entry.name}` : entry.name;
      const srcPath = join(dir, entry.name);

      if (entry.isDirectory()) {
        if (EXCLUDED_DIRS.has(entry.name)) {
          skipped.push({ path: relPath, reason: 'excluded directory' });
          onSourcePath(srcPath);
          continue;
        }
        stack.push(relPath);
        continue;
      }

      if (!entry.isFile()) {
        // 符号链接 / fifo / socket：tauri-build 的复制会解引用，跟过去就把包外的
        // 内容（甚至是 /etc/passwd）拷进安装包。跳过并报出来，不猜它指向哪。
        skipped.push({ path: relPath, reason: 'not a regular file (symlink?)' });
        onSourcePath(srcPath);
        continue;
      }

      if (EXCLUDED_FILES.has(entry.name)) {
        skipped.push({ path: relPath, reason: 'excluded file' });
        onSourcePath(srcPath);
        continue;
      }

      let content;
      try {
        content = readFileSync(srcPath);
      } catch (error) {
        if (error.code === 'EACCES' || error.code === 'EPERM') {
          // 读不了的文件不能进包（walkdir 遇到它会让 build script 直接 panic），
          // 也不能拖垮整次构建 —— 跳过并报出来，让人自己去处理。
          skipped.push({ path: relPath, reason: 'unreadable' });
          onSourcePath(srcPath);
          continue;
        }
        throw error;
      }

      const destPath = join(destDir, relPath);
      if (copyIfChanged(srcPath, destPath, content)) written += 1;
      kept.add(relPath);
      onSourcePath(srcPath);
    }
  }

  sweep(destDir, kept);
  return { files: kept.size, written, skipped, placeholder: false, kept };
}

/**
 * 内容相同就不写。写了就保留源 mtime —— cargo 的 `rerun-if-changed` 靠 mtime
 * 判「变了没有」，每次重写会让每次 cargo 构建都重跑 build script。
 *
 * @returns {boolean} 是否真的写了
 */
function copyIfChanged(srcPath, destPath, content) {
  mkdirSync(dirname(destPath), { recursive: true });
  try {
    const destStat = statSync(destPath);
    if (destStat.size === content.length && readFileSync(destPath).equals(content)) {
      return false;
    }
  } catch {
    // 目标不存在 / 读不了 → 直接写。
  }
  copyFileSync(srcPath, destPath);
  const srcStat = lstatSync(srcPath);
  utimesSync(destPath, srcStat.atime, srcStat.mtime);
  return true;
}

/**
 * 清掉暂存目录里源已经没有的东西：源里删掉的文件、上一轮被排除掉的内容
 * （比如某次误 clone 进来的 `.git/`）都不能留在包里。
 */
function sweep(destDir, kept) {
  if (!existsSync(destDir)) return;
  const dirs = [];
  const stack = [''];
  while (stack.length > 0) {
    const relDir = stack.pop();
    const dir = relDir ? join(destDir, relDir) : destDir;
    for (const entry of readdirSync(dir, { withFileTypes: true })) {
      const relPath = relDir ? `${relDir}/${entry.name}` : entry.name;
      const path = join(dir, entry.name);
      if (entry.isDirectory()) {
        dirs.push(relPath);
        stack.push(relPath);
        continue;
      }
      if (!kept.has(relPath)) rmSync(path, { force: true, recursive: true });
    }
  }
  // 深度倒序删空目录（文件删完才空）。
  dirs.sort((a, b) => b.split('/').length - a.split('/').length);
  for (const rel of dirs) {
    const path = join(destDir, rel);
    try {
      if (readdirSync(path).length === 0) rmSync(path, { force: true, recursive: true });
    } catch {
      // 已经被上面删掉了。
    }
  }
}

/**
 * 暂存全部模板。
 *
 * @param {object} options
 * @param {string} options.srcRoot 模板源根目录（`agent-templates/`）
 * @param {string} options.destRoot 暂存根目录
 * @param {string[]} [options.templates] 模板 id 列表
 * @param {(path: string) => void} [options.onSourcePath] 源路径回调
 * @param {string} [options.bundleResourceDir] tauri-build 的资源落地目录
 *   （`<target>/<profile>/`）。tauri-build 只覆盖、不删除，所以上一轮漏进包里的
 *   内容（比如某次误 clone 进来的 `.git/`）会一直留在那儿 —— 这里顺手清掉。
 */
export function stageTemplates({
  srcRoot, destRoot, templates = TEMPLATES, onSourcePath = () => {}, bundleResourceDir = '',
}) {
  return templates.map((id) => {
    const result = stageTemplate({
      srcDir: join(srcRoot, id),
      destDir: join(destRoot, id),
      onSourcePath,
    });
    if (bundleResourceDir) sweep(join(bundleResourceDir, id), result.kept);
    return { id, ...result };
  });
}

function parseArgs(argv) {
  const options = { srcRoot: join(repoRoot, 'agent-templates'), destRoot: join(repoRoot, 'src-tauri', 'resources', 'agent-templates') };
  for (let i = 0; i < argv.length; i += 1) {
    if (argv[i] === '--src-root' && argv[i + 1]) options.srcRoot = resolve(argv[i + 1]);
    if (argv[i] === '--dest-root' && argv[i + 1]) options.destRoot = resolve(argv[i + 1]);
  }
  return options;
}

function main() {
  const options = parseArgs(process.argv.slice(2));
  // 只有被 build.rs 调用时才 emit cargo 指令：cargo 会解析 build script stdout 里
  // 以 `cargo:` 开头的行；手动跑时这些行只是噪音。
  const emitDirectives = process.env.HAMUNA_EMIT_CARGO_DIRECTIVES === '1';
  const onSourcePath = emitDirectives ? (path) => console.log(`cargo:rerun-if-changed=${path}`) : () => {};
  // build.rs 告诉脚本 tauri-build 的资源落地目录，用来清掉上一轮的残留副本。
  const bundleResourceDir = process.env.HAMUNA_BUNDLE_RESOURCE_DIR ?? '';

  const summary = stageTemplates({ ...options, onSourcePath, bundleResourceDir });

  for (const entry of summary) {
    if (entry.placeholder) {
      console.warn(`[agent-templates] ${entry.id}: 源目录不存在，已写入占位 CLAUDE.md（${options.srcRoot}/${entry.id}）`);
      continue;
    }
    console.log(
      `[agent-templates] ${entry.id}: ${entry.files} 个文件（${entry.written} 个有变化）→ ${options.destRoot}/${entry.id}`,
    );
    for (const skip of entry.skipped) {
      console.warn(`[agent-templates] ${entry.id}: 跳过 ${skip.path}（${skip.reason}）`);
    }
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  main();
}
