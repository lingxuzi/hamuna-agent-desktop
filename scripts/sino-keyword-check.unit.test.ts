import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

// 对标搜索词闸门（G170）护栏。
// 背景：方向是「AI 薅羊毛」时，拆词稿漂成了「AI 工具」（只保大类丢细分）。
// 拆词模型改成两级（大类 × 细分）：每个词必须同时含 ≥1 大类 + ≥1 细分，
// 细分不能是泛内容词、至少 1 个出自方向原文。
const SCRIPT = resolve(
  process.cwd(),
  'agent-templates/sino/.claude/skills/ops-benchmark/references/keyword-check.mjs',
);

const dirs: string[] = [];

afterEach(() => {
  for (const d of dirs.splice(0)) rmSync(d, { recursive: true, force: true });
});

interface RunResult {
  status: number | null;
  json: {
    ok?: boolean;
    categories?: string[];
    sub?: string[];
    keywords?: Array<{ word: string; category: string | null; sub: string | null }>;
    problems?: string[];
  };
  stderr: string;
}

function setup(): { cwd: string; directionFile: string } {
  const dir = mkdtempSync(join(tmpdir(), 'sino-keyword-check-'));
  dirs.push(dir);
  mkdirSync(join(dir, '.claude/rules'), { recursive: true });
  writeFileSync(
    join(dir, '.claude/rules/03-USER.md'),
    [
      '# USER.md',
      '- **账号名：** 测试号',
      '- **一句话定位：** 我为想省钱的普通人提供AI省钱实测，区别于同类账号的点是只讲自己验证过的',
      '- **赛道：** AI省钱',
      '- **差异点：** 实测各种AI省钱方法',
      '',
    ].join('\n'),
  );
  const directionFile = join(dir, 'direction.json');
  writeFileSync(
    directionFile,
    JSON.stringify({
      platform: 'douyin',
      positioning: '想省钱的人怎么用 AI，只做省钱和免费额度',
      audience: '想用 AI 但不想花钱的普通人',
      pillars: ['免费额度实测', '薅羊毛避坑', '省钱方法'],
      goal: '3 个月 5000 粉',
    }),
  );
  return { cwd: dir, directionFile };
}

function run(
  args: string[],
  options: { cwd: string; directionFile?: string; env?: NodeJS.ProcessEnv } = { cwd: '' },
): RunResult {
  const full = [
    SCRIPT,
    ...(options.directionFile ? ['--direction-file', options.directionFile] : []),
    ...args,
  ];
  const res = spawnSync(process.execPath, full, {
    cwd: options.cwd,
    encoding: 'utf8',
    env: options.env ?? process.env,
  });
  let json: RunResult['json'] = {};
  try {
    json = JSON.parse(res.stdout ?? '{}');
  } catch {
    json = {};
  }
  return { status: res.status, json, stderr: res.stderr ?? '' };
}

describe('keyword-check.mjs（G170 两级拆词闸门）', () => {
  it('方向 AI省钱：大类 AI + 细分 省钱/白嫖/薅羊毛/免费 → 放行', () => {
    const { cwd, directionFile } = setup();
    const res = run(
      [
        '--platform', 'douyin',
        '--category', 'AI',
        '--sub', '省钱,白嫖,薅羊毛,免费',
        'AI省钱',
        'AI白嫖',
        'AI薅羊毛',
        'AI免费额度',
        '上班族AI省钱',
      ],
      { cwd, directionFile },
    );
    expect(res.status).toBe(0);
    expect(res.json.ok).toBe(true);
    expect(res.json.categories).toEqual(['AI']);
    expect(res.json.sub).toEqual(['省钱', '白嫖', '薅羊毛', '免费']);
    expect(res.json.keywords?.find((k) => k.word === 'AI薅羊毛')).toEqual({
      word: 'AI薅羊毛',
      category: 'AI',
      sub: '薅羊毛',
    });
    expect(res.json.problems).toEqual([]);
  });

  it('只保大类丢细分（AI工具避坑）→ 拦下退出 7', () => {
    const { cwd, directionFile } = setup();
    const res = run(
      ['--category', 'AI', '--sub', '省钱,白嫖,薅羊毛,免费', 'AI工具避坑', 'AI工具', 'AI推荐', 'AI测评'],
      { cwd, directionFile },
    );
    expect(res.status).toBe(7);
    expect(res.json.ok).toBe(false);
    const problems = res.json.problems ?? [];
    for (const word of ['AI工具避坑', 'AI工具', 'AI推荐', 'AI测评']) {
      expect(problems.some((p) => p.includes(`「${word}」不含细分词`))).toBe(true);
    }
  });

  it('只保细分丢大类（省钱攻略）→ 拦下退出 7', () => {
    const { cwd, directionFile } = setup();
    const res = run(
      ['--category', 'AI', '--sub', '省钱,白嫖,薅羊毛,免费', '省钱攻略', '白嫖资源', '薅羊毛技巧', 'AI省钱'],
      { cwd, directionFile },
    );
    expect(res.status).toBe(7);
    const problems = res.json.problems ?? [];
    for (const word of ['省钱攻略', '白嫖资源', '薅羊毛技巧']) {
      expect(problems.some((p) => p.includes(`「${word}」不含大类词`))).toBe(true);
    }
  });

  it('细分是泛内容词 / 大类是泛内容词 → 拦下', () => {
    const { cwd, directionFile } = setup();
    const genericSub = run(
      ['--category', 'AI', '--sub', '工具,省钱', 'AI工具', 'AI省钱', 'AI省钱实测', 'AI省钱避坑'],
      { cwd, directionFile },
    );
    expect(genericSub.status).toBe(7);
    expect(genericSub.json.problems?.some((p) => p.includes('细分词「工具」是泛内容词'))).toBe(true);

    const genericCat = run(
      ['--category', '工具', '--sub', '省钱,白嫖', '工具省钱', '工具白嫖', '工具省钱实测', '工具白嫖攻略'],
      { cwd, directionFile },
    );
    expect(genericCat.status).toBe(7);
    expect(genericCat.json.problems?.some((p) => p.includes('大类词「工具」是泛内容词'))).toBe(true);
  });

  it('细分全都不出自方向原文 → 拦下（至少 1 个原词）', () => {
    const { cwd, directionFile } = setup();
    const res = run(
      ['--category', 'AI', '--sub', '白嫖,平替', 'AI白嫖', 'AI平替', '白嫖AI', '平替AI'],
      { cwd, directionFile },
    );
    expect(res.status).toBe(7);
    expect(
      res.json.problems?.some((p) => p.includes('细分词里至少 1 个要出自方向原文')),
    ).toBe(true);
  });

  it('数量 / 长度 / 重复违规 → 拦下', () => {
    const { cwd, directionFile } = setup();
    const tooFew = run(
      ['--category', 'AI', '--sub', '省钱,白嫖', 'AI省钱', 'AI白嫖'],
      { cwd, directionFile },
    );
    expect(tooFew.status).toBe(7);
    expect(tooFew.json.problems?.some((p) => p.includes('搜索词必须 4–6 个'))).toBe(true);

    const longWord = '上班族AI省钱白嫖薅羊毛免费实测避坑全攻略合集';
    const res = run(
      ['--category', 'AI', '--sub', '省钱,白嫖', 'AI省钱', 'AI白嫖', longWord, 'AI省钱'],
      { cwd, directionFile },
    );
    expect(res.status).toBe(7);
    expect(res.json.problems?.some((p) => p.includes('长度'))).toBe(true);
    expect(res.json.problems?.some((p) => p.includes('「AI省钱」重复'))).toBe(true);
  });

  it('读不到方向（无 hamuna 且无 direction-file）→ 拦下退出 7 而不是放行', () => {
    const { cwd } = setup();
    const res = run(['--category', 'AI', '--sub', '省钱,白嫖', 'AI省钱', 'AI白嫖', 'AI薅羊毛', 'AI免费'], {
      cwd,
      env: { ...process.env, PATH: '' },
    });
    expect(res.status).toBe(7);
    expect(res.json.problems?.some((p) => p.includes('读不到方向记录'))).toBe(true);
  });

  it('用法错误 → 退出 2', () => {
    const { cwd, directionFile } = setup();
    const res = run(['--category', 'AI', '--sub', '省钱,白嫖'], { cwd, directionFile });
    expect(res.status).toBe(2);
    expect(res.stderr).toContain('至少传一个搜索词');
  });
});
