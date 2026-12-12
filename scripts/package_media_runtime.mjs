#!/usr/bin/env node
/**
 * 把 媒体运行时载荷打成可发布的 `.tar.zst`，并回写
 * `src/shared/media-runtime.json`（客户端信任的唯一权威）。
 *
 * 用法：
 *   node scripts/package_media_runtime.mjs --platform darwin-arm64
 *   node scripts/package_media_runtime.mjs --platform win32-x64 --force
 *
 * 为什么是 `.tar.zst` 而不是 zip：载荷里有上千个 symlink（python 的
 * `bin/python3 → python3.12`、`node_modules/.bin/*`、chromium 框架链接），
 * zip 对 symlink 的支持各家解压器不一致，解出来会变成内容拷贝或直接失败。
 *
 * 为什么 win32 用 `-h` 解引用：交叉打包（macOS 上出 win32 包）时 `npm ci`
 * 会产出 unix 风格的 symlink，Windows 客户端解出来是悬空链接。真实 Windows
 * 上的 `npm ci` 本来就不产 symlink，所以按目标平台解引用是等价还原。
 *
 * 失败即非 0：宁可打包失败，也不要发布一份解出来缺文件、客户端装到一半才炸的归档。
 */

import {
  existsSync, mkdirSync, renameSync, rmSync, statSync, lstatSync,
  readdirSync, readFileSync, writeFileSync, createReadStream, createWriteStream,
} from 'node:fs';
import { spawn } from 'node:child_process';
import path from 'node:path';
import crypto from 'node:crypto';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { pipeline } from 'node:stream/promises';

const projectDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
let payloadDir = path.join(projectDir, 'src-tauri', 'resources', 'media');
const lockPath = path.join(projectDir, 'src', 'shared', 'media-runtime.json');

/**
 * 客户端会去哪个主机取载荷。与 `publish_release.sh` 的预检同源（它读 `.env`
 * 的 `DOWNLOAD_BASE_URL`），与 `media_runtime.rs::DOWNLOAD_HOST` 的缺省一致 ——
 * 三处指向同一个 bucket，改一处等于改信任源。
 */
const DOWNLOAD_BASE_URL = (
  process.env.DOWNLOAD_BASE_URL ?? 'https://pub-2d5b7e0153e94f999bdfea020fb31629.r2.dev'
).replace(/\/+$/, '');

/** 与 `media_runtime.rs::download_url` 逐段一致：`<base>/runtimes/media/<version>/<platform>.tar.zst`。 */
function artifactUrl(platform, version) {
  return `${DOWNLOAD_BASE_URL}/runtimes/media/${version}/${platform}.tar.zst`;
}

/** 平台键是客户端 `platform_key()`（`src-tauri/src/media_runtime.rs`）的唯一对端，必须逐字一致。 */
const PLATFORMS = {
  'darwin-arm64': 'aarch64-apple-darwin',
  'darwin-x64': 'x86_64-apple-darwin',
  'win32-x64': 'x86_64-pc-windows-msvc',
  'linux-x64': 'x86_64-unknown-linux-gnu',
  'linux-arm64': 'aarch64-unknown-linux-gnu',
};

function usage(msg) {
  if (msg) console.error(`[media-pkg] ${msg}`);
  console.error(`[media-pkg] 用法: --platform <${Object.keys(PLATFORMS).join('|')}> [--out <dir>] [--payload <dir>] [--level N] [--force] [--allow-unpublished]`);
  process.exit(2);
}

function parseArgs(argv) {
  const out = { out: path.join(projectDir, 'dist', 'media'), level: 3, force: false, allowUnpublished: false, platform: null, payload: null };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--platform') out.platform = argv[++i];
    else if (a === '--out') out.out = path.resolve(argv[++i]);
    else if (a === '--level') out.level = Number(argv[++i]);
    else if (a === '--force') out.force = true;
    else if (a === '--allow-unpublished') out.allowUnpublished = true;
    else if (a === '--payload') out.payload = path.resolve(argv[++i]);
    else if (a === '-h' || a === '--help') usage();
    else usage(`未知参数: ${a}`);
  }
  if (!out.platform) usage('缺少 --platform');
  if (!PLATFORMS[out.platform]) usage(`不支持的平台键: ${out.platform}`);
  if (!Number.isInteger(out.level) || out.level < 1 || out.level > 19) usage('--level 需为 1..19');
  return out;
}

const args = parseArgs(process.argv.slice(2));
const triple = PLATFORMS[args.platform];
// --payload 指向已备好的载荷目录（CI 里载荷由上一个 job 产出），默认用本仓库暂存位。
if (args.payload) payloadDir = args.payload;

function fail(msg) {
  console.error(`[media-pkg] ${msg}`);
  process.exit(1);
}

// ── 打归档时要排除的路径 ────────────────────────────────────────────────
// 这些都是「本机跑过 App 之后才出现」的本地产物：venv 里是解释器软链与
// site-packages（客户端会自己重建），.build-tmp 是 prepare 的暂存目录。
// 它们与目标平台无关，进包只会让客户端拿 Linux/macOS 的 venv 去跑。
const EXCLUDE_SEGMENTS = new Set(['.build-tmp', '.venv', '__pycache__', '.DS_Store']);
const EXCLUDE_FILES = new Set(['.venv.json', '.venv.lock', '.hamuna-installed.json']);

function excluded(relPosix) {
  const segs = relPosix.split('/');
  if (segs.some((s) => EXCLUDE_SEGMENTS.has(s))) return true;
  return EXCLUDE_FILES.has(segs[segs.length - 1]);
}

function runPrepare() {
  console.log(`[media-pkg] 准备载荷（${triple}）...`);
  const child = spawn(process.execPath, [path.join(projectDir, 'scripts', 'prepare_media_runtime.mjs')], {
    stdio: 'inherit',
    env: { ...process.env, TAURI_ENV_TARGET_TRIPLE: triple },
  });
  return new Promise((resolve, reject) => {
    child.on('error', reject);
    child.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`prepare 退出码 ${code}`))));
  });
}

function assertPayload() {
  for (const d of ['wheels', 'node_modules', 'kokoro', 'asr']) {
    if (!existsSync(path.join(payloadDir, d))) fail(`载荷缺目录: ${d}`);
  }
  for (const f of ['tts.py', 'asr.py', 'asr/model.int8.onnx', 'asr/tokens.txt']) {
    if (!existsSync(path.join(payloadDir, f))) fail(`载荷缺文件: ${f}`);
  }
  // 浏览器目录名带 revision（playwright 按它定位），不能写成固定的 `chromium/`。
  const hasChromium = existsSync(payloadDir)
    && readdirSync(payloadDir).some((n) => /^chromium_headless_shell-\d+$/.test(n));
  if (!hasChromium) fail('载荷缺 chromium_headless_shell-<rev> 目录');
  if (!existsSync(path.join(payloadDir, 'manifest.json'))) fail('载荷缺 manifest.json');
}

/**
 * 解包后总字节 = 唯一 inode 的常规文件大小之和。
 *
 * 为什么按 inode 去重：tar 对硬链接只把**首个**条目写成完整数据，后续条目
 * size 记 0。客户端 Rust 侧的上限判定累加的正是条目 size，所以这里必须用
 * 同一口径 —— 否则硬链接多的目录（python 里不少）会把上限算大几倍，闸门形同虚设。
 */
function measureUnpacked() {
  const seen = new Set();
  let bytes = 0;
  let files = 0;
  const walk = (dir, rel) => {
    for (const name of readdirSync(dir)) {
      const abs = path.join(dir, name);
      const relPosix = rel ? `${rel}/${name}` : name;
      if (excluded(relPosix)) continue;
      const st = lstatSync(abs);
      if (st.isSymbolicLink()) continue;
      if (st.isDirectory()) { walk(abs, relPosix); continue; }
      if (!st.isFile()) continue;
      files++;
      const key = `${st.dev}:${st.ino}`;
      if (seen.has(key)) continue;
      seen.add(key);
      bytes += st.size;
    }
  };
  walk(payloadDir, '');
  return { bytes, files };
}

async function sha256(file) {
  const h = crypto.createHash('sha256');
  for await (const chunk of createReadStream(file)) h.update(chunk);
  return h.digest('hex');
}

/** tar → zstd → 文件。tar 的退出码要单独看：pipeline 只反映 zstd 侧的成功。 */
async function pack(target) {
  const zstd = zlib.createZstdCompress({ params: { [zlib.constants.ZSTD_c_compressionLevel]: args.level } });
  const tarArgs = [
    '-cf', '-',
    ...(args.platform === 'win32-x64' ? ['-h'] : []),
    ...Array.from(EXCLUDE_SEGMENTS, (s) => `--exclude=${s}`),
    ...Array.from(EXCLUDE_FILES, (s) => `--exclude=${s}`),
    '-C', payloadDir, '.',
  ];
  const tar = spawn('tar', tarArgs, { stdio: ['ignore', 'pipe', 'inherit'] });
  const tarDone = new Promise((resolve) => {
    tar.on('error', (err) => resolve(err));
    tar.on('close', (code) => resolve(code === 0 ? null : new Error(`tar 退出码 ${code}`)));
  });
  await pipeline(tar.stdout, zstd, createWriteStream(target));
  const tarErr = await tarDone;
  if (tarErr) throw tarErr;
}

async function main() {
  if (typeof zlib.createZstdCompress !== 'function') {
    fail(`当前 Node ${process.version} 没有 zlib.createZstdCompress（需要 ≥22.15 / ≥23.8）`);
  }

  if (!args.payload) await runPrepare();
  assertPayload();

  const { bytes: unpackedBytes, files } = measureUnpacked();
  console.log(`[media-pkg] 解包体积 ${(unpackedBytes / 1024 ** 3).toFixed(2)} GB（${files} 个文件）`);

  mkdirSync(args.out, { recursive: true });
  const finalPath = path.join(args.out, `${args.platform}.tar.zst`);
  const tmpPath = `${finalPath}.tmp`;
  rmSync(tmpPath, { force: true });
  await pack(tmpPath);

  const sizeBytes = statSync(tmpPath).size;
  const digest = await sha256(tmpPath);
  console.log(`[media-pkg] ${path.basename(finalPath)}: ${(sizeBytes / 1024 ** 2).toFixed(1)} MB, sha256 ${digest}`);

  const lock = JSON.parse(readFileSync(lockPath, 'utf8'));
  const prev = lock.artifacts?.[args.platform];
  if (prev && prev.sha256 !== digest && !args.force) {
    rmSync(tmpPath, { force: true });
    fail(
      `锁文件里 ${args.platform} 已有不同产物（sha256 ${prev.sha256}）。\n` +
      `         同一 version 重打包会让已安装客户端的 marker 失配。\n` +
      `         确认要覆盖时加 --force，并把 version 的 -rN 配方号 +1。`,
    );
  }
  // 先落产物再写锁：锁文件是客户端的信任源，产物没就位时绝不能先改它。
  rmSync(finalPath, { force: true });
  renameSync(tmpPath, finalPath);

  lock.artifacts = { ...(lock.artifacts ?? {}), [args.platform]: { sha256: digest, sizeBytes, unpackedBytes } };
  // 键排序：锁文件是人工 review + git diff 的对象，稳定顺序才看得出改了什么。
  lock.artifacts = Object.fromEntries(Object.entries(lock.artifacts).sort(([a], [b]) => a.localeCompare(b)));
  writeFileSync(lockPath, `${JSON.stringify(lock, null, 2)}\n`);

  console.log(`[media-pkg] 产物: ${finalPath}`);
  console.log(`[media-pkg] 锁文件: ${path.relative(projectDir, lockPath)}（version ${lock.version}）`);

  await verifyPublished(args.platform, lock.version, sizeBytes, args.allowUnpublished);
}

/**
 * 锁文件写完之后，确认**客户端会去取的那个地址**真的取得到。
 *
 * WHY：锁文件是客户端的信任源（version + sha256 编译进产物）。它一旦指向一个
 * 还没上传的版本，本地能打包、能提交、能通过除 App 发布预检之外的每一道检查 ——
 * 直到有人用这份工作副本起 App，点「下载媒体运行时」拿到 404，或者 CI 打出的包
 * 装到用户机器上才发现。2026-12-12 就是这样：`94d2da58` 把锁 bump 到 `1.0.0-r3`
 * 却没跑 `publish_media_runtime.sh`，r3 在 R2 上根本不存在（r2 还在，字节数
 * 与锁里 r2 那条逐字节相同）。
 *
 * 判据与 `publish_release.sh` 的媒体运行时预检一致：**200 且 Content-Length
 * 等于锁里的 sizeBytes**。只看 200 不够 —— CDN 上可能是一个半截文件。
 *
 * 跨平台打包（在 Mac 上出 win32 包、稍后统一发布）时用 `--allow-unpublished`
 * 显式跳过；跳过意味着「我知道它现在取不到，我会发」。默认失败，因为
 * 「打包完了」这个状态里，产物取不到就是没完。
 */
async function verifyPublished(platform, version, expectedSize, allowUnpublished) {
  const url = artifactUrl(platform, version);
  let status = null;
  let actualSize = null;
  let reason = null;
  try {
    const res = await fetch(url, { method: 'HEAD', signal: AbortSignal.timeout(30_000) });
    status = res.status;
    const length = res.headers.get('content-length');
    actualSize = length === null ? null : Number(length);
  } catch (err) {
    reason = err?.message ?? String(err);
  }

  const ok = status === 200 && actualSize === expectedSize;
  if (ok) {
    console.log(`[media-pkg] ✓ 远端已发布: ${url}（${actualSize} bytes）`);
    return;
  }

  const detail =
    reason !== null
      ? `请求失败: ${reason}`
      : status !== 200
        ? `HTTP ${status}`
        : `Content-Length ${actualSize ?? '缺失'}，锁文件写的是 ${expectedSize}`;
  const message =
    `远端取不到这份载荷（${detail}）。\n` +
    `         ${url}\n` +
    `         锁文件指向一个没发布的版本 = 客户端点下载必然失败。\n` +
    `         发布: ./publish_media_runtime.sh -y（上传后会自己回读校验）\n` +
    `         跨平台打包、稍后统一发布时: 加 --allow-unpublished 跳过这一步。`;

  if (allowUnpublished) {
    console.warn(`[media-pkg] ⚠️  跳过远端校验（--allow-unpublished）：${detail}`);
    console.warn(`[media-pkg]    发布前必须跑 ./publish_media_runtime.sh -y，否则这个版本取不到。`);
    return;
  }
  fail(message);
}

try {
  await main();
} catch (err) {
  fail(err?.stack || String(err));
}
