#!/usr/bin/env node
// 发布互斥锁：同一条素材同时只能有一次发布在跑。
//
// 为什么需要它，而不是复用 `ops/state.json.lock`：
// state.json 的锁只在**写盘那一瞬间**持有，跨不过「打开浏览器 → 上传 → 点发布 → 回读」
// 这一整段。两个会话同时发同一条，两次都过得了那道锁，然后在平台上真的发出两条。
// 所以要的是一把**跨分钟的租约**，落点必须在发布脚本之外。
//
// 为什么是「租约」不是「进程锁」：
// 麦田那份 publish-lock 是长驻 worker 里的模块，靠 pid 判持有者死活。sino 这边每次
// `node`/`hamuna` 调用都是新进程，acquire 的 pid 在 release 之前早就退出了 ——
// pid 探测在这里恒为「已死」，照搬会让锁一拿到就被别人判成 stale。
// 所以这里只认 `until`：持有者失联 TTL 之后才算放弃，不看 pid。
//
// 用法（三个一次性命令）：
//   node .claude/skills/ops-publish/references/publish-lock.mjs acquire --asset-id asset-x
//   node .claude/skills/ops-publish/references/publish-lock.mjs renew   --asset-id asset-x --owner <acquire 打印的那个>
//   node .claude/skills/ops-publish/references/publish-lock.mjs release --asset-id asset-x --owner <同上>
//
// `--owner` 不是装饰：每次调用都是新进程，owner 只能由调用方自己带着走。没有它，
// 「A 的租约过期 → B 接管 → A 迟到一步调 renew」会变成 A 把 B 的租约往后延，
// 两边都以为自己持着锁 —— 那正好是这把锁要防的双发。
//
// 退出码：0 = 成功；6 = 锁被别人持有（acquire / renew 时）；2 = 用法错误。
// stdout 只有 JSON，人读的提示走 stderr。

import { link, mkdir, readFile, unlink, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { hostname } from 'node:os';
import { join, resolve } from 'node:path';

/** 租约有效期。是「持有者失联多久算放弃」，不是总时长上限 —— 发布慢了要 renew。 */
const LEASE_TTL_MS = 3 * 60 * 1000;

function die(msg, code = 2) {
  console.error(msg);
  process.exit(code);
}

function out(obj) {
  console.log(JSON.stringify(obj, null, 2));
}

function parseArgs(argv) {
  const [command, ...rest] = argv;
  const flags = {};
  for (let i = 0; i < rest.length; i += 1) {
    const token = rest[i];
    if (!token.startsWith('--')) die(`多出来的参数：${token}`);
    const key = token.slice(2);
    const value = rest[i + 1];
    if (value === undefined || value.startsWith('--')) die(`--${key} 缺值`);
    flags[key] = value;
    i += 1;
  }
  return { command, flags };
}

/**
 * 一个 asset 一个锁文件，靠 `wx`（O_EXCL）原子创建。
 *
 * 为什么不做成单文件里的 JSON 数组：那样每次 acquire 都是 read-modify-write，
 * 两个进程同时读到「没有锁」再各自写回，必有一个被吞 —— 而这正是要防的场景。
 * 每个 asset 一个文件，创建本身就是原子的，和 `file-lock.ts` 用 create_dir 同一思路。
 */
function lockDir() {
  return resolve(process.cwd(), 'ops', 'publish.lease');
}

/** id 进文件名前要能当文件名用：台账 id 是 `asset-1a2b3c4d` 这种形态，但别赌。 */
function lockPath(assetId) {
  const safe = /^[A-Za-z0-9._-]{1,120}$/.test(assetId)
    ? assetId
    : `h-${createHash('sha1').update(assetId).digest('hex').slice(0, 16)}`;
  return join(lockDir(), `${safe}.lock`);
}

/** 谁在持有：host + pid + 随机后缀，多会话同机也不会撞。 */
function ownerTag() {
  return `${hostname()}#${process.pid}#${Math.random().toString(36).slice(2, 8)}`;
}

function now() {
  return Date.now();
}

async function readLease(path) {
  try {
    const raw = await readFile(path, 'utf8');
    const parsed = JSON.parse(raw);
    if (parsed && typeof parsed.until === 'number') return parsed;
    return null;
  } catch {
    return null;
  }
}

/**
 * 原子的「创建并写入」。
 *
 * `open(path, 'wx')` 建出来的文件是**空的**，内容靠第二次 write 补上。并发时
 * 输的那一方会在两步之间读到零字节 —— 它看到「文件存在但读不出 lease」，把
 * 一次正常的并发争抢误判成「锁文件坏了」。这不是理论问题：两个 acquire 同时
 * 起，输的那个经常正好落在这个窗口里。
 *
 * 改成先写到临时文件、再 `link` 到目标：`link` 在目标已存在时同样报 EEXIST，
 * 但它是原子的，目标出现的那一刻内容已经完整。
 */
async function createLeaseFile(path, lease) {
  const tmp = `${path}.tmp-${process.pid}-${Math.random().toString(36).slice(2, 8)}`;
  await writeFile(tmp, JSON.stringify(lease, null, 2));
  try {
    await link(tmp, path);
  } finally {
    await unlink(tmp).catch(() => {});
  }
}

/**
 * 对外的 `until` 一律是 ISO 字符串，租约文件里的 `until` 一律是 epoch 毫秒。
 *
 * 两边不能混：租约文件里的 `until` 要跟 `Date.now()` 比大小，存字符串就得每次
 * parse 一遍；输出里的 `until` 是给人看的，epoch 数字没法直接判断「到几点过期」。
 * 所以在**边界上**转换 —— 文件里存数字，输出时转 ISO。
 */
function isoUntil(until) {
  return new Date(until).toISOString();
}

async function acquire(assetId) {
  const dir = lockDir();
  await mkdir(dir, { recursive: true });
  const path = lockPath(assetId);

  const lease = {
    assetId,
    owner: ownerTag(),
    acquiredAt: new Date(now()).toISOString(),
    until: now() + LEASE_TTL_MS,
  };

  try {
    await createLeaseFile(path, lease);
    out({
      ok: true,
      command: 'acquire',
      assetId: lease.assetId,
      owner: lease.owner,
      acquiredAt: lease.acquiredAt,
      until: isoUntil(lease.until),
      lockFile: path,
    });
    return;
  } catch (err) {
    if (err?.code !== 'EEXIST') throw err;
  }

  // 有人占着。只在 `until` 过期时接管 —— 不看 pid（理由见文件头）。
  const existing = await readLease(path);
  if (!existing) {
    die(`锁文件读不出来（${path}），先人工确认没有发布在跑，再删掉它重试。`, 6);
  }
  if (existing.until > now()) {
    out({
      ok: false,
      command: 'acquire',
      reason: 'locked',
      assetId,
      holder: existing.owner,
      acquiredAt: existing.acquiredAt,
      until: new Date(existing.until).toISOString(),
    });
    console.error(
      `asset ${assetId} 正被 ${existing.owner} 持有，租约到 ${new Date(existing.until).toISOString()}。` +
        '先确认那一次是不是已经卡死了，别直接抢。',
    );
    process.exit(6);
  }

  // 过期接管。用同一个 wx 语义的写法：先删再建，但中间可能被别人抢先 ——
  // 抢到了就重新走一遍「已存在」分支，最多几轮。
  const reclaimedFrom = existing.owner;
  await unlink(path).catch(() => {});
  try {
    await createLeaseFile(path, lease);
    out({
      ok: true,
      command: 'acquire',
      assetId: lease.assetId,
      owner: lease.owner,
      acquiredAt: lease.acquiredAt,
      until: isoUntil(lease.until),
      reclaimedFrom,
      lockFile: path,
    });
    console.error(`接管了 ${reclaimedFrom} 留下的过期租约（到 ${new Date(existing.until).toISOString()}）。`);
  } catch (err) {
    if (err?.code === 'EEXIST') {
      die(`刚好有人抢先接管了 asset ${assetId}，重新跑一次看现在谁持有。`, 6);
    }
    throw err;
  }
}

async function renew(assetId, owner) {
  const path = lockPath(assetId);
  const existing = await readLease(path);
  if (!existing) die(`asset ${assetId} 没有有效租约可续（文件不存在或读不出来）。`, 6);
  if (existing.owner !== owner) {
    out({
      ok: false,
      command: 'renew',
      reason: 'reclaimed',
      assetId,
      holder: existing.owner,
    });
    console.error(
      `asset ${assetId} 现在是 ${existing.owner} 的租约 —— 你那份已经过期并被接管了。` +
        '别当成还持着锁继续跑，先去后台回读这次发布到底发生了没有。',
    );
    process.exit(6);
  }
  if (existing.until <= now()) {
    out({
      ok: false,
      command: 'renew',
      reason: 'expired',
      assetId,
      previouslyHeldUntil: new Date(existing.until).toISOString(),
    });
    console.error(
      `asset ${assetId} 的租约已经过期。别人可能已经接管 —— 回读后台确认这次发布到底发生了没有，` +
        '别当成还持着锁继续跑。',
    );
    process.exit(6);
  }
  const next = { ...existing, until: now() + LEASE_TTL_MS };
  await writeFile(path, JSON.stringify(next, null, 2));
  out({
    ok: true,
    command: 'renew',
    assetId: next.assetId,
    owner: next.owner,
    acquiredAt: next.acquiredAt,
    until: isoUntil(next.until),
    lockFile: path,
  });
}

async function release(assetId, owner) {
  const path = lockPath(assetId);
  const existing = await readLease(path);
  // 释放是幂等的：没锁也返回成功。失败路径上一定会调它，不能因为「本来就没有」
  // 再抛一次错，把真正的失败盖掉。
  if (existing && existing.owner === owner) {
    await unlink(path).catch(() => {});
    out({ ok: true, command: 'release', assetId, released: existing.owner, lockFile: path });
    return;
  }
  if (existing) {
    // 不是你的锁就别删 —— 删掉等于把别人正在做的发布放进来再发一次。
    out({
      ok: false,
      command: 'release',
      reason: 'notOwner',
      assetId,
      holder: existing.owner,
      note: '租约已过期或被接管，没有替你删掉别人的锁',
      lockFile: path,
    });
    return;
  }
  out({ ok: true, command: 'release', assetId, released: null, note: '本来就没有锁', lockFile: path });
}

async function main() {
  const { command, flags } = parseArgs(process.argv.slice(2));
  const assetId = flags['asset-id'];
  if (typeof assetId !== 'string' || assetId.trim() === '') {
    die('必须给 --asset-id。用法：publish-lock.mjs acquire|renew|release --asset-id <id>');
  }
  const id = assetId.trim();
  if (command === 'acquire') return acquire(id);

  const owner = flags.owner;
  if (typeof owner !== 'string' || owner.trim() === '') {
    die(
      `${command} 必须给 --owner（acquire 输出的 owner 原样带过来）。` +
        '没有它，租约过期被接管之后，旧持有者会把新持有者的锁往后延。',
    );
  }
  if (command === 'renew') return renew(id, owner.trim());
  if (command === 'release') return release(id, owner.trim());
  die(`未知命令：${command ?? '(空)'}。只有 acquire / renew / release。`);
}

main().catch((err) => {
  die(err instanceof Error ? err.message : String(err));
});
