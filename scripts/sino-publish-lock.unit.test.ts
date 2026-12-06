import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, writeFile, readFile, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';

// 发布互斥锁的回归护栏。
//
// 这层存在的理由只有一个：**并发 acquire 只有一个能成功**。这条性质靠读代码看不出来
// （`wx` 的原子性、接管窗口里的抢跑、renew 的 owner 校验），只有真的同时起两个进程才
// 说得清。剩下的用例都是围着这一条，把它的边界钉住：过期能接管、别人的锁不能删、
// 不同 asset 互不阻塞。
//
// 跑真的脚本（spawn node），不抄一份逻辑过来测：抄的那份会跟脚本分叉。

const SCRIPT = resolve(
  process.cwd(),
  'agent-templates/sino/.claude/skills/ops-publish/references/publish-lock.mjs',
);

interface LockOut {
  ok: boolean;
  command: string;
  reason?: string;
  assetId: string;
  owner?: string;
  until?: string;
  reclaimedFrom?: string;
  holder?: string;
  released?: string | null;
  note?: string | null;
}

interface RunResult {
  exit: number;
  out: LockOut | null;
  stderr: string;
}

function run(cwd: string, args: string[]): Promise<RunResult> {
  return new Promise((done) => {
    execFile(
      process.execPath,
      [SCRIPT, ...args],
      { cwd },
      (err, stdout, stderr) => {
        let parsed: LockOut | null = null;
        try {
          parsed = JSON.parse(stdout) as LockOut;
        } catch {
          parsed = null;
        }
        done({
          exit: typeof err?.code === 'number' ? err.code : 0,
          out: parsed,
          stderr,
        });
      },
    );
  });
}

const acquire = (cwd: string, assetId: string) => run(cwd, ['acquire', '--asset-id', assetId]);
const renew = (cwd: string, assetId: string, owner: string) =>
  run(cwd, ['renew', '--asset-id', assetId, '--owner', owner]);
const release = (cwd: string, assetId: string, owner: string) =>
  run(cwd, ['release', '--asset-id', assetId, '--owner', owner]);

let ws: string;

beforeEach(async () => {
  ws = await mkdtemp(join(tmpdir(), 'sino-lock-'));
});

afterEach(async () => {
  await rm(ws, { recursive: true, force: true });
});

/** 手写一份过期租约，省掉真等 3 分钟。 */
async function writeStaleLease(assetId: string, owner: string) {
  const dir = join(ws, 'ops', 'publish.lease');
  await mkdir(dir, { recursive: true });
  const until = Date.now() - 60_000;
  await writeFile(
    join(dir, `${assetId}.lock`),
    JSON.stringify({ assetId, owner, acquiredAt: new Date(until - 180_000).toISOString(), until }),
  );
}

describe('publish-lock：拿到锁', () => {
  it('首次 acquire 成功，返回 owner 和租约到期时间', async () => {
    const { exit, out } = await acquire(ws, 'asset-a');
    expect(exit).toBe(0);
    expect(out?.ok).toBe(true);
    expect(out?.owner).toBeTruthy();
    expect(Date.parse(out!.until!)).toBeGreaterThan(Date.now());
  });

  it('第二次同 assetId 失败，退出码 6，并报出持有者 —— 不是笼统的「失败」', async () => {
    const first = await acquire(ws, 'asset-a');
    const second = await acquire(ws, 'asset-a');
    expect(second.exit).toBe(6);
    expect(second.out?.reason).toBe('locked');
    expect(second.out?.holder).toBe(first.out?.owner);
  });

  it('不同 assetId 互不阻塞', async () => {
    const a = await acquire(ws, 'asset-a');
    const b = await acquire(ws, 'asset-b');
    expect(a.exit).toBe(0);
    expect(b.exit).toBe(0);
  });
});

describe('publish-lock：过期接管', () => {
  it('until 过期后 acquire 成功，并说明从谁手里接管', async () => {
    await writeStaleLease('asset-a', 'ghost#1#abcdef');
    const { exit, out } = await acquire(ws, 'asset-a');
    expect(exit).toBe(0);
    expect(out?.ok).toBe(true);
    expect(out?.reclaimedFrom).toBe('ghost#1#abcdef');
  });

  it('过期的锁不能被原持有者续 —— 过期就是放弃，不是「还能拿回来」', async () => {
    await writeStaleLease('asset-a', 'ghost#1#abcdef');
    const { exit, out } = await renew(ws, 'asset-a', 'ghost#1#abcdef');
    expect(exit).toBe(6);
    expect(out?.reason).toBe('expired');
  });

  it('续约看 owner：别人的租约不会被你延后', async () => {
    const mine = await acquire(ws, 'asset-a');
    const theirs = await renew(ws, 'asset-a', 'ghost#9#zzzzzz');
    expect(theirs.exit).toBe(6);
    expect(theirs.out?.reason).toBe('reclaimed');
    // 我自己的还能正常续
    const ok = await renew(ws, 'asset-a', mine.out!.owner!);
    expect(ok.exit).toBe(0);
  });
});

describe('publish-lock：释放', () => {
  it('release 之后可以重新 acquire', async () => {
    const first = await acquire(ws, 'asset-a');
    const rel = await release(ws, 'asset-a', first.out!.owner!);
    expect(rel.out?.ok).toBe(true);
    expect(rel.out?.released).toBe(first.out!.owner);
    const again = await acquire(ws, 'asset-a');
    expect(again.exit).toBe(0);
  });

  it('release 幂等：本来没锁也算成功 —— 失败路径一定会调它', async () => {
    const { exit, out } = await release(ws, 'asset-a', 'ghost#1#abcdef');
    expect(exit).toBe(0);
    expect(out?.ok).toBe(true);
    expect(out?.released).toBeNull();
  });

  it('别人的锁不删：删了等于把别人正在做的发布放进来再发一次', async () => {
    const holder = await acquire(ws, 'asset-a');
    const rel = await release(ws, 'asset-a', 'ghost#9#zzzzzz');
    expect(rel.out?.ok).toBe(false);
    expect(rel.out?.reason).toBe('notOwner');
    // 锁还在，持有者没变
    const still = await acquire(ws, 'asset-a');
    expect(still.exit).toBe(6);
    expect(still.out?.holder).toBe(holder.out!.owner);
  });
});

describe('publish-lock：并发', () => {
  it('同时起两个 acquire，只有一个成功 —— 整个文件存在的理由', async () => {
    const [a, b] = await Promise.all([
      acquire(ws, 'asset-race'),
      acquire(ws, 'asset-race'),
    ]);
    const winners = [a, b].filter((r) => r.exit === 0);
    const losers = [a, b].filter((r) => r.exit === 6);
    expect(winners).toHaveLength(1);
    expect(losers).toHaveLength(1);
    expect(losers[0].out?.holder).toBe(winners[0].out?.owner);
  });

  it('十个并发抢同一把锁，仍然只有一个赢', async () => {
    const results = await Promise.all(
      Array.from({ length: 10 }, () => acquire(ws, 'asset-storm')),
    );
    expect(results.filter((r) => r.exit === 0)).toHaveLength(1);
    expect(results.filter((r) => r.exit === 6)).toHaveLength(9);
  });
});

describe('publish-lock：参数与台账外的东西', () => {
  it('缺 --asset-id 直接用法错误（退出码 2），不静默退化成某个默认 id', async () => {
    const { exit } = await run(ws, ['acquire']);
    expect(exit).toBe(2);
  });

  it('renew / release 缺 --owner 也拒绝 —— 没有它就会把别人的锁往后延', async () => {
    const { exit } = await run(ws, ['release', '--asset-id', 'asset-a']);
    expect(exit).toBe(2);
  });

  it('锁文件落在 ops/publish.lease/ 下，一个 asset 一个文件', async () => {
    const { out } = await acquire(ws, 'asset-a');
    const raw = await readFile(join(ws, 'ops', 'publish.lease', 'asset-a.lock'), 'utf8');
    expect(JSON.parse(raw).owner).toBe(out!.owner);
  });

  it('不碰 state.json —— 台账只有一个写者', async () => {
    await acquire(ws, 'asset-a');
    await expect(readFile(join(ws, 'ops', 'state.json'), 'utf8')).rejects.toThrow();
  });

  it('id 里有路径分隔符时退化成哈希文件名，不逃出锁目录', async () => {
    const { exit } = await acquire(ws, '../../etc/x');
    expect(exit).toBe(0);
    // 第二次同 id 仍然认得出是同一把锁 —— 说明没有两次写到不同文件
    expect((await acquire(ws, '../../etc/x')).exit).toBe(6);
    const files = await readdir(join(ws, 'ops', 'publish.lease'));
    expect(files).toHaveLength(1);
    expect(files[0]).toMatch(/^h-[0-9a-f]{16}\.lock$/);
    // 锁目录外没被写出任何东西
    await expect(readFile(join(ws, 'etc', 'x.lock'), 'utf8')).rejects.toThrow();
  });
});
