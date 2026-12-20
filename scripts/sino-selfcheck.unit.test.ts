import { spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

// 自检门脚本（G137）的 cross-check 护栏。
// 共享 fixture `scripts/fixtures/sino-selfcheck/cases.json` 同时喂给：
// - 这个测试里的 selfcheck.mjs（工作区脚本）
// - `src-tauri/src/ops_store.rs` 的 validate_topic_selfcheck / validate_produce_selfcheck
// 只改一边规则会在这里或 cargo test 红。

const SCRIPT = resolve(
  process.cwd(),
  'agent-templates/sino/.claude/skills/ops-produce/references/selfcheck.mjs',
);

const FIXTURE = JSON.parse(
  readFileSync(resolve(process.cwd(), 'scripts/fixtures/sino-selfcheck/cases.json'), 'utf8'),
) as {
  topic: Case[];
  producePlan: Case[];
  produceReady: Case[];
};

interface Case {
  name: string;
  expectedOk: boolean;
  record?: unknown;
  plan?: unknown;
}

const dirs: string[] = [];

afterEach(() => {
  for (const dir of dirs.splice(0)) rmSync(dir, { recursive: true, force: true });
});

function makeDir(): string {
  const dir = mkdtempSync(join(tmpdir(), 'sino-selfcheck-'));
  dirs.push(dir);
  return dir;
}

function toOffsetIso(ms: number): string {
  return new Date(ms + 8 * 3600_000).toISOString().replace('Z', '+08:00');
}

function resolveTokens(value: unknown, now: number): unknown {
  if (typeof value === 'string') {
    const match = /^\{\{now(?:([+-])(\d+)([mh]))?\}\}$/.exec(value);
    if (!match) return value;
    const amount = match[2]
      ? Number(match[2]) * (match[3] === 'h' ? 3_600_000 : 60_000) * (match[1] === '-' ? -1 : 1)
      : 0;
    return toOffsetIso(now + amount);
  }
  if (Array.isArray(value)) return value.map((v) => resolveTokens(v, now));
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value).map(([k, v]) => [k, resolveTokens(v, now)]),
    );
  }
  return value;
}

function runScript(stage: string, payload: unknown): { status: number | null; json: { ok?: boolean } } {
  const dir = makeDir();
  const file = join(dir, 'input.json');
  const now = Date.now();
  writeFileSync(file, JSON.stringify(resolveTokens(payload, now), null, 2));
  const res = spawnSync(process.execPath, [SCRIPT, '--stage', stage, '--file', file], {
    encoding: 'utf8',
  });
  let json: { ok?: boolean } = {};
  try {
    json = JSON.parse(res.stdout ?? '{}');
  } catch {
    json = {};
  }
  return { status: res.status, json };
}

describe('selfcheck.mjs --stage topic 对照 fixture', () => {
  for (const c of FIXTURE.topic) {
    it(c.name, () => {
      const { status, json } = runScript('topic', c.record);
      expect(status === 0, `exit=${status}`).toBe(c.expectedOk);
      expect(json.ok).toBe(c.expectedOk);
    });
  }
});

describe('selfcheck.mjs --stage plan 对照 fixture', () => {
  for (const c of FIXTURE.producePlan) {
    it(c.name, () => {
      const { status, json } = runScript('plan', c.plan);
      expect(status === 0, `exit=${status}`).toBe(c.expectedOk);
      expect(json.ok).toBe(c.expectedOk);
    });
  }
});

describe('selfcheck.mjs --stage ready 对照 fixture', () => {
  for (const c of FIXTURE.produceReady) {
    it(c.name, () => {
      const { status, json } = runScript('ready', c.plan);
      expect(status === 0, `exit=${status}`).toBe(c.expectedOk);
      expect(json.ok).toBe(c.expectedOk);
    });
  }
});

describe('selfcheck.mjs 用法错误', () => {
  it('缺 stage / 未知 stage → 退出码 2', () => {
    const dir = makeDir();
    const file = join(dir, 'x.json');
    writeFileSync(file, '{}');
    expect(spawnSync(process.execPath, [SCRIPT, '--file', file]).status).toBe(2);
    expect(
      spawnSync(process.execPath, [SCRIPT, '--stage', 'publish', '--file', file]).status,
    ).toBe(2);
  });

  it('文件读不到 → 退出码 7 且 stdout 是 JSON', () => {
    const res = spawnSync(process.execPath, [SCRIPT, '--stage', 'topic', '--file', '/nope.json'], {
      encoding: 'utf8',
    });
    expect(res.status).toBe(7);
    expect(JSON.parse(res.stdout).ok).toBe(false);
  });
});
