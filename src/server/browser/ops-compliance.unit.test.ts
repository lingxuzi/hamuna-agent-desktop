import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import {
  checkPublishCompliance,
  isOpsWorkspace,
  planPathForAsset,
  resolveOpsPublishWorkspace,
  validatePublishCompliance,
} from './ops-compliance';

// 服务端发布合规闸门（G136）的回归护栏。
//
// 两层测试：
// 1. 纯校验规则 —— 放行（pass）与必须拦（缺记录 / fail / 裸时间 / 未来 /
//    顺序反了 / 超过 24 小时 / rounds 越界 / 坏 assetId）两边都钉住。
// 2. 与工作区脚本 `compliance-check.mjs --stage publish` 的 cross-check ——
//    两份实现（TS 服务端闸门 + 模板 .mjs 自检脚本）必须对同一批 fixture
//    给出一致的放行 / 拦截结论。只改一边会在这里红。

const SCRIPT = resolve(
  process.cwd(),
  'agent-templates/sino/.claude/skills/ops-produce/references/compliance-check.mjs',
);

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function makeDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'ops-compliance-'));
  dirs.push(dir);
  return dir;
}

const iso = (offsetMs = 0) => new Date(Date.now() + offsetMs).toISOString();

function isoWithOffset(offsetMs = 0): string {
  const shifted = new Date(Date.now() + offsetMs + 8 * 60 * 60 * 1000);
  return shifted.toISOString().replace('Z', '+08:00');
}

function planWith(compliance: unknown, extra: Record<string, unknown> = {}) {
  return {
    version: 1,
    assetId: 'asset-a',
    topicId: 'topic-a',
    form: 'text_only',
    steps: {},
    compliance,
    ...extra,
  };
}

describe('validatePublishCompliance：规则', () => {
  const now = Date.parse('2026-12-20T10:00:00+08:00');

  it('plan 与 publish 都 pass、时间合法 → 放行', () => {
    const res = validatePublishCompliance(
      planWith({
        plan: { verdict: 'pass', checkedAt: '2026-12-20T09:00:00+08:00', rounds: 1 },
        publish: { verdict: 'pass', checkedAt: '2026-12-20T09:50:00+08:00', rounds: 2 },
      }),
      now,
    );
    expect(res).toEqual({
      ok: true,
      problems: [],
      verdict: 'pass',
      checkedAt: '2026-12-20T09:50:00+08:00',
    });
  });

  it('plan.json 不是对象 / 没写 compliance / 没写 publish 记录 → 拦', () => {
    expect(validatePublishCompliance(null, now).ok).toBe(false);
    expect(validatePublishCompliance([], now).ok).toBe(false);
    expect(validatePublishCompliance(planWith(undefined), now).ok).toBe(false);
    const onlyPlan = validatePublishCompliance(
      planWith({ plan: { verdict: 'pass', checkedAt: '2026-12-20T09:00:00+08:00' } }),
      now,
    );
    expect(onlyPlan.ok).toBe(false);
    expect(onlyPlan.problems.join('\n')).toContain('compliance.publish');
  });

  it('verdict 是 fail / 不认识的值 → 拦', () => {
    const fail = validatePublishCompliance(
      planWith({
        plan: { verdict: 'fail', checkedAt: '2026-12-20T09:00:00+08:00', rounds: 3 },
        publish: { verdict: 'pass', checkedAt: '2026-12-20T09:50:00+08:00' },
      }),
      now,
    );
    expect(fail.ok).toBe(false);
    expect(fail.problems.join('\n')).toContain('compliance.plan');
    expect(fail.problems.join('\n')).toContain('fail');

    const weird = validatePublishCompliance(
      planWith({
        plan: { verdict: 'pass', checkedAt: '2026-12-20T09:00:00+08:00' },
        publish: { verdict: 'ok', checkedAt: '2026-12-20T09:50:00+08:00' },
      }),
      now,
    );
    expect(weird.ok).toBe(false);
    expect(weird.problems.join('\n')).toContain('compliance.publish.verdict');
  });

  it('checkedAt 必须带时区，且不能在未来（允许 5 分钟偏差）', () => {
    const bare = validatePublishCompliance(
      planWith({
        plan: { verdict: 'pass', checkedAt: '2026-12-20T09:00:00' },
        publish: { verdict: 'pass', checkedAt: '2026-12-20T09:50:00+08:00' },
      }),
      now,
    );
    expect(bare.ok).toBe(false);
    expect(bare.problems.join('\n')).toContain('时区');

    const future = validatePublishCompliance(
      planWith({
        plan: { verdict: 'pass', checkedAt: '2026-12-20T09:00:00+08:00' },
        publish: { verdict: 'pass', checkedAt: '2026-12-20T10:10:00+08:00' },
      }),
      now,
    );
    expect(future.ok).toBe(false);
    expect(future.problems.join('\n')).toContain('未来');

    const slightSkew = validatePublishCompliance(
      planWith({
        plan: { verdict: 'pass', checkedAt: '2026-12-20T09:00:00+08:00' },
        publish: { verdict: 'pass', checkedAt: '2026-12-20T10:02:00+08:00' },
      }),
      now,
    );
    expect(slightSkew.ok).toBe(true);
  });

  it('publish 早于 plan / 超过 24 小时 → 拦', () => {
    const reversed = validatePublishCompliance(
      planWith({
        plan: { verdict: 'pass', checkedAt: '2026-12-20T09:30:00+08:00' },
        publish: { verdict: 'pass', checkedAt: '2026-12-20T09:20:00+08:00' },
      }),
      now,
    );
    expect(reversed.ok).toBe(false);
    expect(reversed.problems.join('\n')).toContain('早于');

    const stale = validatePublishCompliance(
      planWith({
        plan: { verdict: 'pass', checkedAt: '2026-12-18T09:00:00+08:00' },
        publish: { verdict: 'pass', checkedAt: '2026-12-19T09:30:00+08:00' },
      }),
      now,
    );
    expect(stale.ok).toBe(false);
    expect(stale.problems.join('\n')).toContain('24 小时');
  });

  it('rounds 只能是 1–3 的整数', () => {
    for (const rounds of [0, 4, 1.5, '2']) {
      const res = validatePublishCompliance(
        planWith({
          plan: { verdict: 'pass', checkedAt: '2026-12-20T09:00:00+08:00' },
          publish: { verdict: 'pass', checkedAt: '2026-12-20T09:50:00+08:00', rounds },
        }),
        now,
      );
      expect(res.ok, `rounds=${JSON.stringify(rounds)}`).toBe(false);
      expect(res.problems.join('\n')).toContain('rounds');
    }
  });
});

describe('checkPublishCompliance：读工作区', () => {
  it('合法 assetId 才拼路径；路径穿越 / 空串一律拒', () => {
    const ws = '/tmp/sino';
    expect(planPathForAsset(ws, 'asset-1a2b3c4d')).toBe(
      join(ws, 'ops/assets/asset-1a2b3c4d.plan.json'),
    );
    for (const bad of ['../state', 'a/b', '', '.hidden', 'asset id']) {
      expect(planPathForAsset(ws, bad), bad).toBeNull();
    }
  });

  it('读不到文件 / 坏 JSON → 拦，不静默放行', async () => {
    const ws = makeDir();
    mkdirSync(join(ws, 'ops/assets'), { recursive: true });
    const missing = await checkPublishCompliance(ws, 'asset-nope');
    expect(missing.ok).toBe(false);
    expect(missing.problems.join('\n')).toContain('读不到');

    writeFileSync(join(ws, 'ops/assets/asset-broken.plan.json'), '{ not json');
    const broken = await checkPublishCompliance(ws, 'asset-broken');
    expect(broken.ok).toBe(false);
    expect(broken.problems.join('\n')).toContain('读不到');

    const traversal = await checkPublishCompliance(ws, '../state');
    expect(traversal.ok).toBe(false);
    expect(traversal.problems.join('\n')).toContain('assetId 不合法');
  });

  it('读到合法 plan.json → 放行', async () => {
    const ws = makeDir();
    mkdirSync(join(ws, 'ops/assets'), { recursive: true });
    writeFileSync(
      join(ws, 'ops/assets/asset-ok.plan.json'),
      JSON.stringify(
        planWith({
          plan: { verdict: 'pass', checkedAt: iso(-30 * 60_000) },
          publish: { verdict: 'pass', checkedAt: iso(-60_000) },
        }),
      ),
    );
    const res = await checkPublishCompliance(ws, 'asset-ok');
    expect(res.ok).toBe(true);
  });

  it('isOpsWorkspace 只看 ops/state.json 在不在', () => {
    const ws = makeDir();
    expect(isOpsWorkspace(ws)).toBe(false);
    expect(isOpsWorkspace('')).toBe(false);
    mkdirSync(join(ws, 'ops'), { recursive: true });
    writeFileSync(join(ws, 'ops/state.json'), '{}');
    expect(isOpsWorkspace(ws)).toBe(true);
  });

  it('resolveOpsPublishWorkspace：显式 --workspace 优先，非运营工作区落回会话工作区', () => {
    const isOps = (ws: string) => ws === 'sino' || ws === 'global-scope';
    expect(resolveOpsPublishWorkspace('global-scope', 'sino', isOps)).toBe('sino');
    expect(resolveOpsPublishWorkspace('global-scope', 'empty-dir', isOps)).toBe('global-scope');
    expect(resolveOpsPublishWorkspace('not-ops', 'also-not-ops', isOps)).toBeUndefined();
    expect(resolveOpsPublishWorkspace(undefined, 'sino', isOps)).toBe('sino');
  });
});

describe('与 compliance-check.mjs --stage publish 对照', () => {
  // 同一批 fixture 同时跑服务端校验与工作区脚本，两边结论必须一致。
  // 时间都用远离边界（>5 分钟）的相对偏移，避免两次调用之间时钟抖动。
  const fixtures: Array<{ name: string; plan: unknown; expectedOk: boolean }> = [
    {
      name: 'plan + publish 都 pass 且在 24h 内',
      plan: planWith({
        plan: { verdict: 'pass', checkedAt: iso(-30 * 60_000), rounds: 1 },
        publish: { verdict: 'pass', checkedAt: iso(-60_000), rounds: 1 },
      }),
      expectedOk: true,
    },
    {
      name: '带 +08:00 时区且无 rounds',
      plan: planWith({
        plan: { verdict: 'pass', checkedAt: isoWithOffset(-30 * 60_000) },
        publish: { verdict: 'pass', checkedAt: isoWithOffset(-60_000) },
      }),
      expectedOk: true,
    },
    {
      name: '没有 compliance 字段',
      plan: planWith(undefined),
      expectedOk: false,
    },
    {
      name: '只有 plan 记录、缺 publish 记录',
      plan: planWith({ plan: { verdict: 'pass', checkedAt: iso(-30 * 60_000) } }),
      expectedOk: false,
    },
    {
      name: 'publish verdict 是 fail',
      plan: planWith({
        plan: { verdict: 'pass', checkedAt: iso(-30 * 60_000) },
        publish: { verdict: 'fail', checkedAt: iso(-60_000), rounds: 3 },
      }),
      expectedOk: false,
    },
    {
      name: 'checkedAt 不带时区',
      plan: planWith({
        plan: { verdict: 'pass', checkedAt: iso(-30 * 60_000) },
        publish: { verdict: 'pass', checkedAt: '2026-12-20T10:30:00' },
      }),
      expectedOk: false,
    },
    {
      name: 'publish 结论在未来',
      plan: planWith({
        plan: { verdict: 'pass', checkedAt: iso(-30 * 60_000) },
        publish: { verdict: 'pass', checkedAt: iso(60 * 60_000) },
      }),
      expectedOk: false,
    },
    {
      name: 'publish 早于 plan',
      plan: planWith({
        plan: { verdict: 'pass', checkedAt: iso(-60_000) },
        publish: { verdict: 'pass', checkedAt: iso(-120_000) },
      }),
      expectedOk: false,
    },
    {
      name: 'publish 超过 24 小时',
      plan: planWith({
        plan: { verdict: 'pass', checkedAt: iso(-48 * 60 * 60_000) },
        publish: { verdict: 'pass', checkedAt: iso(-25 * 60 * 60_000) },
      }),
      expectedOk: false,
    },
    {
      name: 'rounds 超 3',
      plan: planWith({
        plan: { verdict: 'pass', checkedAt: iso(-30 * 60_000) },
        publish: { verdict: 'pass', checkedAt: iso(-60_000), rounds: 4 },
      }),
      expectedOk: false,
    },
  ];

  for (const fixture of fixtures) {
    it(fixture.name, () => {
      const dir = makeDir();
      const file = join(dir, 'asset.plan.json');
      writeFileSync(file, JSON.stringify(fixture.plan, null, 2));

      const res = spawnSync(process.execPath, [SCRIPT, '--stage', 'publish', '--file', file], {
        encoding: 'utf8',
      });
      const scriptOut = JSON.parse(res.stdout ?? '{}') as { ok?: boolean };
      const scriptOk = res.status === 0 && scriptOut.ok === true;
      const serverOk = validatePublishCompliance(fixture.plan, Date.now()).ok;

      expect(scriptOk, `脚本结论（exit=${res.status}）`).toBe(fixture.expectedOk);
      expect(serverOk, '服务端结论').toBe(fixture.expectedOk);
      expect(serverOk, '两边必须一致').toBe(scriptOk);
    });
  }
});
