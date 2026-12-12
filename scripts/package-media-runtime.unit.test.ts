import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, readFile, stat, rm, copyFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

// 「锁 bump 了但没发布」的回归护栏。
//
// 锁文件（`src/shared/media-runtime.json`）是客户端的信任源：version + sha256 编译进
// 产物，客户端照着它去 CDN 取载荷。它一旦指向一个没上传的版本，本地能打包、能提交、
// 能过除 App 发布预检之外的每一道检查 —— 直到有人用这份工作副本起 App 点「下载媒体
// 运行时」拿到 404。2026-12-12 的真实事故就是这样：`94d2da58` 把锁推到 `1.0.0-r3`
// 却没跑 `publish_media_runtime.sh`，r3 在 R2 上根本不存在。
//
// 打包脚本现在在写锁之后 HEAD 回读远端，取不到就非 0 退出。这里钉住三条：
// ① 远端对得上 → 通过；② 远端 404 → 失败并给出发布命令；③ 显式跳过 → 通过但警告。
//
// 跑真的脚本（spawn node + 本地 loopback HTTP 服务），不抄一份判定逻辑来测：
// 抄的那份会跟脚本分叉，而这层存在的理由正是「判定真的被执行过」。

const SCRIPT = resolve(process.cwd(), 'scripts/package_media_runtime.mjs');

/** 一个能过 `assertPayload()` 的最小载荷。真载荷 500MB，这里只关心判定。 */
async function makePayload(root: string): Promise<string> {
  const payload = join(root, 'src-tauri', 'resources', 'media');
  for (const dir of ['wheels', 'node_modules', 'kokoro', 'asr', 'chromium_headless_shell-1234']) {
    await mkdir(join(payload, dir), { recursive: true });
  }
  for (const file of ['tts.py', 'asr.py', 'asr/model.int8.onnx', 'asr/tokens.txt', 'manifest.json']) {
    await writeFile(join(payload, file), `fixture:${file}\n`);
  }
  return payload;
}

interface Project {
  root: string;
  payload: string;
  out: string;
  /** 打包脚本按「脚本所在目录的上一级」找锁文件，所以要复制成同样的结构。 */
  script: string;
}

async function makeProject(version: string): Promise<Project> {
  const root = await mkdtemp(join(tmpdir(), 'media-pkg-verify-'));
  await mkdir(join(root, 'scripts'), { recursive: true });
  await mkdir(join(root, 'src', 'shared'), { recursive: true });
  const script = join(root, 'scripts', 'package_media_runtime.mjs');
  await copyFile(SCRIPT, script);
  await writeFile(
    join(root, 'src', 'shared', 'media-runtime.json'),
    `${JSON.stringify({ version, artifacts: {} }, null, 2)}\n`,
  );
  return { root, payload: await makePayload(root), out: join(root, 'dist', 'media'), script };
}

/**
 * loopback 上的假 CDN。`mode` 决定怎么答：
 * - `published`：按刚打出来的归档真实大小回 Content-Length（成功路径）
 * - `missing`：404
 * - `truncated`：200 但长度对不上（CDN 上的半截文件）
 *
 * **起在子进程里，不在本进程里 `import('node:http')`。**
 * `src/test/setup-no-egress.ts` 用 `vi.doMock('node:http')` 换掉模块导出，而它的
 * 工厂会往 `importOriginal()` 拿到的 ESM namespace 上赋值 —— 任何在本进程里
 * 引入 `node:http` 的测试都会在收集阶段炸掉（`Cannot assign to property
 * 'request'`）。子进程不受这份 setup 约束。
 */
async function startCdn(
  project: Project,
  mode: 'published' | 'missing' | 'truncated',
): Promise<{ baseUrl: string; stop: () => void }> {
  const source = `
    const { createServer } = require('node:http');
    const { statSync } = require('node:fs');
    const mode = process.env.CDN_MODE;
    const archive = process.env.CDN_ARCHIVE;
    const server = createServer((req, res) => {
      if (mode === 'missing' || !req.url.startsWith('/runtimes/media/')) {
        res.writeHead(404).end();
        return;
      }
      let size;
      try { size = statSync(archive).size; } catch { res.writeHead(404).end(); return; }
      res.writeHead(200, { 'content-length': String(mode === 'truncated' ? size - 1 : size) });
      res.end();
    });
    server.listen(0, '127.0.0.1', () => console.log(server.address().port));
  `;
  const child = execFile(
    process.execPath,
    ['-e', source],
    {
      env: {
        ...process.env,
        CDN_MODE: mode,
        CDN_ARCHIVE: join(project.out, 'win32-x64.tar.zst'),
      },
    },
    () => {},
  );
  const port = await new Promise<number>((done, fail) => {
    let buffered = '';
    const timer = setTimeout(() => fail(new Error('fake CDN did not start')), 10_000);
    child.stdout?.on('data', (chunk: Buffer) => {
      buffered += chunk.toString();
      const line = buffered.split('\n')[0]?.trim();
      if (line && /^\d+$/.test(line)) {
        clearTimeout(timer);
        done(Number(line));
      }
    });
    child.on('error', fail);
  });
  return { baseUrl: `http://127.0.0.1:${port}`, stop: () => void child.kill() };
}

function runScript(project: Project, baseUrl: string, extra: string[] = []) {
  return new Promise<{ code: number; stdout: string; stderr: string }>((done) => {
    execFile(
      process.execPath,
      [project.script, '--platform', 'win32-x64', '--payload', project.payload, '--out', project.out, ...extra],
      { env: { ...process.env, DOWNLOAD_BASE_URL: baseUrl } },
      (err, stdout, stderr) => {
        const code = err && typeof (err as { code?: unknown }).code === 'number'
          ? (err as { code: number }).code
          : err
            ? 1
            : 0;
        done({ code, stdout, stderr });
      },
    );
  });
}

const cleanups: Array<() => Promise<void> | void> = [];
afterEach(async () => {
  while (cleanups.length) await cleanups.pop()?.();
});

describe('媒体运行时打包：锁写完之后回读远端', () => {
  it('远端有这份载荷且长度对得上 → 通过', async () => {
    const project = await makeProject('9.9.9-test');
    cleanups.push(() => rm(project.root, { recursive: true, force: true }));

    const { baseUrl, stop } = await startCdn(project, 'published');
    cleanups.push(stop);

    const { code, stdout } = await runScript(project, baseUrl);
    expect(code).toBe(0);
    expect(stdout).toMatch(/远端已发布/);
    // 锁里落的是刚打出来的这份（fake 载荷的 sha，不是仓库里那条）。
    const lock = JSON.parse(await readFile(join(project.root, 'src', 'shared', 'media-runtime.json'), 'utf8'));
    expect(lock.version).toBe('9.9.9-test');
    expect(lock.artifacts['win32-x64'].sizeBytes).toBe(
      (await stat(join(project.out, 'win32-x64.tar.zst'))).size,
    );
  });

  it('远端 404 → 非 0 退出，并给出发布命令', async () => {
    const project = await makeProject('9.9.9-test');
    cleanups.push(() => rm(project.root, { recursive: true, force: true }));

    const { baseUrl, stop } = await startCdn(project, 'missing');
    cleanups.push(stop);

    const { code, stderr } = await runScript(project, baseUrl);
    expect(code).not.toBe(0);
    // 报错要说清下一步 —— 只说「404」的话，下一个人得自己去翻发布流程。
    expect(stderr).toMatch(/publish_media_runtime\.sh/);
    expect(stderr).toMatch(/runtimes\/media/);
  });

  it('200 但长度对不上（半截文件）也算没发布', async () => {
    const project = await makeProject('9.9.9-test');
    cleanups.push(() => rm(project.root, { recursive: true, force: true }));

    const { baseUrl, stop } = await startCdn(project, 'truncated');
    cleanups.push(stop);

    const { code, stderr } = await runScript(project, baseUrl);
    expect(code).not.toBe(0);
    expect(stderr).toMatch(/Content-Length/);
  });

  it('--allow-unpublished 显式跳过：通过，但把「还没发」喊出来', async () => {
    const project = await makeProject('9.9.9-test');
    cleanups.push(() => rm(project.root, { recursive: true, force: true }));

    const { baseUrl, stop } = await startCdn(project, 'missing');
    cleanups.push(stop);

    const { code, stderr } = await runScript(project, baseUrl, ['--allow-unpublished']);
    expect(code).toBe(0);
    expect(stderr).toMatch(/跳过远端校验/);
    expect(stderr).toMatch(/publish_media_runtime\.sh/);
  });
});
