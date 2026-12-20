import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

// compliance-check 的回归护栏。
//
// 这层存在的理由：闸门要是「没记录也放行」「fail 也放行」「三天前的 pass 也放行」，
// 那它比没有更糟 —— 它给了一种「已经查过了」的错觉。所以放行（正例）和必须拦
// （缺记录 / fail / 时间不对 / 过期）两边都要钉住。
//
// 跑真的脚本（spawn node），不抄一份逻辑过来测：抄的那份会跟脚本分叉。

const SCRIPT = resolve(
  process.cwd(),
  'agent-templates/sino/.claude/skills/ops-produce/references/compliance-check.mjs',
);

interface CheckOut {
  ok: boolean;
  stage: string;
  verdict?: string;
  checkedAt?: string;
  problems?: string[];
}

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function writePlan(plan: unknown): string {
  const dir = mkdtempSync(join(tmpdir(), 'sino-compliance-'));
  dirs.push(dir);
  const file = join(dir, 'asset.plan.json');
  writeFileSync(file, typeof plan === 'string' ? plan : JSON.stringify(plan, null, 2));
  return file;
}

function runArgs(args: string[]): { exit: number; out: CheckOut | null; raw: string; stderr: string } {
  const res = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
  const raw = res.stdout ?? '';
  let out: CheckOut | null = null;
  try {
    out = JSON.parse(raw) as CheckOut;
  } catch {
    out = null;
  }
  return { exit: res.status ?? -1, out, raw, stderr: res.stderr ?? '' };
}

const run = (stage: string, file: string) => runArgs(['--stage', stage, '--file', file]);

const iso = (offsetMs = 0) => new Date(Date.now() + offsetMs).toISOString();

/** 本机常见写法：带 +08:00 偏移的 ISO 时间（换算成同一瞬间）。 */
function isoWithOffset(offsetMs = 0): string {
  const shifted = new Date(Date.now() + offsetMs + 8 * 60 * 60 * 1000);
  return shifted.toISOString().replace('Z', '+08:00');
}

function planWith(compliance: unknown, extra: Record<string, unknown> = {}) {
  return { version: 1, assetId: 'asset-a', topicId: 'topic-a', form: 'text_only', steps: {}, compliance, ...extra };
}

describe('compliance-check：--stage plan', () => {
  it('结论存在、pass、时间合法 → 放行（退出码 0）', () => {
    const file = writePlan(planWith({ plan: { verdict: 'pass', checkedAt: iso(-60_000), rounds: 1 } }));
    const { exit, out } = run('plan', file);
    expect(exit).toBe(0);
    expect(out?.ok).toBe(true);
    expect(out?.stage).toBe('plan');
    expect(out?.verdict).toBe('pass');
  });

  it('没写 compliance / 没写 plan 记录 → 拦住（退出码 7）', () => {
    const missing = run('plan', writePlan(planWith(undefined)));
    expect(missing.exit).toBe(7);
    expect(missing.out?.ok).toBe(false);
    expect(missing.out?.problems?.join('\n')).toContain('compliance.plan');

    const empty = run('plan', writePlan(planWith({})));
    expect(empty.exit).toBe(7);
    expect(empty.out?.problems?.join('\n')).toContain('compliance.plan');
  });

  it('verdict 是 fail → 拦住，不当成「还没跑」', () => {
    const file = writePlan(planWith({ plan: { verdict: 'fail', checkedAt: iso(-60_000), rounds: 3 } }));
    const { exit, out } = run('plan', file);
    expect(exit).toBe(7);
    expect(out?.problems?.join('\n')).toContain('fail');
  });

  it('checkedAt 必须带时区：裸本地时间被拒，+08:00 与 Z 都收', () => {
    const bare = run('plan', writePlan(planWith({ plan: { verdict: 'pass', checkedAt: '2026-12-20T10:30:00' } })));
    expect(bare.exit).toBe(7);
    expect(bare.out?.problems?.join('\n')).toContain('时区');

    const offset = run('plan', writePlan(planWith({ plan: { verdict: 'pass', checkedAt: isoWithOffset(-60_000) } })));
    expect(offset.exit).toBe(0);
  });

  it('结论晚于 confirmedAt → 拦住（先确认再补检查等于没查）', () => {
    const confirmed = iso(-10 * 60_000);
    const late = run('plan', writePlan(planWith({ plan: { verdict: 'pass', checkedAt: iso(-60_000) } }, { confirmedAt: confirmed })));
    expect(late.exit).toBe(7);
    expect(late.out?.problems?.join('\n')).toContain('confirmedAt');

    const early = run('plan', writePlan(planWith({ plan: { verdict: 'pass', checkedAt: iso(-20 * 60_000) } }, { confirmedAt: confirmed })));
    expect(early.exit).toBe(0);
  });

  it('rounds 超出 1–3（自改最多 3 轮）→ 拦住', () => {
    const four = run('plan', writePlan(planWith({ plan: { verdict: 'pass', checkedAt: iso(-60_000), rounds: 4 } })));
    expect(four.exit).toBe(7);
    expect(four.out?.problems?.join('\n')).toContain('rounds');
  });
});

describe('compliance-check：--stage publish', () => {
  const goodPlan = { verdict: 'pass', checkedAt: iso(-30 * 60_000), rounds: 1 };

  it('plan 与 publish 都 pass、publish 在 24 小时内 → 放行', () => {
    const file = writePlan(planWith({ plan: goodPlan, publish: { verdict: 'pass', checkedAt: iso(-60_000), rounds: 1 } }));
    const { exit, out } = run('publish', file);
    expect(exit).toBe(0);
    expect(out?.ok).toBe(true);
    expect(out?.stage).toBe('publish');
    expect(out?.verdict).toBe('pass');
  });

  it('只有 plan 记录、没有 publish 记录 → 拦住（发布前这一遍没跑）', () => {
    const file = writePlan(planWith({ plan: goodPlan }));
    const { exit, out } = run('publish', file);
    expect(exit).toBe(7);
    expect(out?.problems?.join('\n')).toContain('compliance.publish');
  });

  it('plan 阶段 fail 但 publish 写 pass → 拦住', () => {
    const file = writePlan(
      planWith({ plan: { verdict: 'fail', checkedAt: iso(-30 * 60_000), rounds: 3 }, publish: { verdict: 'pass', checkedAt: iso(-60_000) } }),
    );
    const { exit, out } = run('publish', file);
    expect(exit).toBe(7);
    expect(out?.problems?.join('\n')).toContain('compliance.plan');
  });

  it('publish 结论超过 24 小时 → 拦住（成品 / 文案可能改过，要重跑）', () => {
    const file = writePlan(
      planWith({
        plan: { verdict: 'pass', checkedAt: iso(-48 * 60 * 60_000) },
        publish: { verdict: 'pass', checkedAt: iso(-25 * 60 * 60_000) },
      }),
    );
    const { exit, out } = run('publish', file);
    expect(exit).toBe(7);
    expect(out?.problems?.join('\n')).toContain('24 小时');
  });

  it('publish 结论早于 plan 结论 → 拦住', () => {
    const file = writePlan(
      planWith({
        plan: { verdict: 'pass', checkedAt: iso(-60_000) },
        publish: { verdict: 'pass', checkedAt: iso(-120_000) },
      }),
    );
    const { exit, out } = run('publish', file);
    expect(exit).toBe(7);
    expect(out?.problems?.join('\n')).toContain('早于');
  });

  it('checkedAt 在未来 → 拦住', () => {
    const file = writePlan(
      planWith({ plan: goodPlan, publish: { verdict: 'pass', checkedAt: iso(60 * 60_000) } }),
    );
    const { exit, out } = run('publish', file);
    expect(exit).toBe(7);
    expect(out?.problems?.join('\n')).toContain('未来');
  });
});

describe('compliance-check：输入与用法', () => {
  it('文件不存在 / 不是 JSON → 拦住（退出码 7），不静默放行', () => {
    const missing = run('plan', join(tmpdir(), 'definitely-not-there-sino-plan.json'));
    expect(missing.exit).toBe(7);
    expect(missing.out?.ok).toBe(false);
    expect(missing.out?.problems?.join('\n')).toContain('读不到');

    const broken = run('plan', writePlan('{ not json'));
    expect(broken.exit).toBe(7);
    expect(broken.out?.problems?.join('\n')).toContain('读不到');
  });

  it('位置参数等价于 --file', () => {
    const file = writePlan(planWith({ plan: { verdict: 'pass', checkedAt: iso(-60_000) } }));
    const { exit, out } = runArgs(['--stage', 'plan', file]);
    expect(exit).toBe(0);
    expect(out?.ok).toBe(true);
  });

  it('缺 --stage / 不认识的 stage / 缺文件 → 用法错误（退出码 2）', () => {
    const file = writePlan(planWith({ plan: { verdict: 'pass', checkedAt: iso(-60_000) } }));
    expect(runArgs(['--file', file]).exit).toBe(2);
    expect(runArgs(['--stage', 'topic', '--file', file]).exit).toBe(2);
    expect(runArgs(['--stage', 'plan']).exit).toBe(2);
  });
});
