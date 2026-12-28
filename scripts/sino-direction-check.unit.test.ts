import { spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

// 选题方向匹配闸门（G171）护栏。
// 背景：方向是「大模型 API Token 平台免费额度实测」时，2026-12-26 那轮的三条选题
// （Claude 被降级 / 美区 Apple 礼品卡充值 / 20 美元会员换算）全漂成 AI 会员订阅，
// 七维 profileFit 却全是 2/2 自评。闸门用 G170 同一个两级拆词模型：
// 候选的「标题 + 角度」必须同时含 ≥1 大类 + ≥1 细分。
const SCRIPT = resolve(
  process.cwd(),
  'agent-templates/sino/.claude/skills/ops-topic/references/direction-check.mjs',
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
    contentTypes?: string[];
    candidates?: Array<{
      text: string;
      category: string | null;
      sub: string | null;
      contentType?: string | null;
    }>;
    problems?: string[];
  };
  stderr: string;
}

const BASE_ARGS = ['--category', 'API,Token', '--sub', '免费额度,薅羊毛,实测,平台'];

function setup(): { cwd: string; directionFile: string } {
  const dir = mkdtempSync(join(tmpdir(), 'sino-direction-check-'));
  dirs.push(dir);
  mkdirSync(join(dir, '.claude/rules'), { recursive: true });
  writeFileSync(
    join(dir, '.claude/rules/03-USER.md'),
    [
      '# USER.md',
      '- **一句话定位：** Token 薅羊毛 —— 找免费或高性价比的 token 平台',
      '- **赛道：** 大模型 API Token 省钱',
      '- **差异点：** 每天实测一个免费或高性价比的平台，只推自己验证过还能用的',
      '',
    ].join('\n'),
  );
  const directionFile = join(dir, 'direction.json');
  writeFileSync(
    directionFile,
    JSON.stringify({
      platform: 'douyin',
      positioning: '每天实测一个免费或高性价比的大模型 API Token 平台，只推自己验证过还能用的',
      audience: '预算有限、想用大模型 API 写代码搭应用的个人开发者和 AI 新手，怕注册一堆却用不了',
      pillars: ['免费额度实测', '性价比平台对比', '薅羊毛时效播报', '避坑'],
      goal: '3 个月发满 90 条，涨粉到 5000',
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

describe('direction-check.mjs（G171 选题方向匹配闸门）', () => {
  it('方向 大模型 API Token 免费额度实测：两级都带 → 放行', () => {
    const { cwd, directionFile } = setup();
    const res = run(
      [
        ...BASE_ARGS,
        'DeepSeek 免费额度实测：12 月还能白嫖多少 Token',
        '5 个免费 API 平台实测：哪个还能用',
      ],
      { cwd, directionFile },
    );
    expect(res.status).toBe(0);
    expect(res.json.ok).toBe(true);
    expect(res.json.categories).toEqual(['API', 'Token']);
    expect(res.json.sub).toEqual(['免费额度', '薅羊毛', '实测', '平台']);
    expect(res.json.candidates?.[0]).toMatchObject({ category: 'Token', sub: '免费额度' });
    expect(res.json.candidates?.[0]?.text).toContain('DeepSeek 免费额度实测');
    expect(res.json.candidates?.[1]).toMatchObject({ category: 'API', sub: '实测' });
    expect(res.json.problems).toEqual([]);
  });

  it('2026-12-26 真实漂移的三条选题（会员订阅 / 礼品卡）→ 全拦退出 7', () => {
    const { cwd, directionFile } = setup();
    const res = run(
      [
        ...BASE_ARGS,
        'Claude被降级 不是你说错话——safeguard 会把「帮我微调一个 4B 小模型」这种普通问题判成 frontier_llm 研究，整条会话被换成低一档模型；同一句话走 API、换个账号就没事。',
        '充值别反复试 美区充值被拒是卡和地区不匹配，反复重试只会让订单更容易被风控取消',
        '20刀别信换算图 20 美元别按 token 总量选：三家的额度 90–97% 是缓存重放，扣掉之后 Gemini 从第三升到第二',
      ],
      { cwd, directionFile },
    );
    expect(res.status).toBe(7);
    expect(res.json.ok).toBe(false);
    const problems = res.json.problems ?? [];
    // Claude 被降级：只沾了 API 这个大类，没有细分
    expect(
      problems.some((p) => p.includes('不含细分词') && p.includes('Claude被降级')),
    ).toBe(true);
    expect(
      problems.some((p) => p.includes('不含大类词') && p.includes('Claude被降级')),
    ).toBe(false);
    // 礼品卡：大类 + 细分都没有
    expect(
      problems.some((p) => p.includes('不含大类词') && p.includes('充值别反复试')),
    ).toBe(true);
    expect(
      problems.some((p) => p.includes('不含细分词') && p.includes('充值别反复试')),
    ).toBe(true);
    // 20 美元会员：token 只是计量单位，不带细分
    expect(
      problems.some((p) => p.includes('不含细分词') && p.includes('20刀别信换算图')),
    ).toBe(true);
  });

  it('只保大类（API 中转站哪个好）→ 拦下', () => {
    const { cwd, directionFile } = setup();
    const res = run([...BASE_ARGS, 'API 中转站哪个好'], { cwd, directionFile });
    expect(res.status).toBe(7);
    expect(
      res.json.problems?.some((p) => p.includes('不含细分词') && p.includes('API 中转站哪个好')),
    ).toBe(true);
  });

  it('只保细分丢大类（免费额度实测）→ 拦下', () => {
    const { cwd, directionFile } = setup();
    const res = run([...BASE_ARGS, '免费额度实测'], { cwd, directionFile });
    expect(res.status).toBe(7);
    expect(
      res.json.problems?.some((p) => p.includes('不含大类词') && p.includes('免费额度实测')),
    ).toBe(true);
  });

  it('泛内容词当细分 / 大类 → 拦下', () => {
    const { cwd, directionFile } = setup();
    const genericSub = run(
      ['--category', 'API', '--sub', '工具,实测', 'API工具实测'],
      { cwd, directionFile },
    );
    expect(genericSub.status).toBe(7);
    expect(genericSub.json.problems?.some((p) => p.includes('细分词「工具」是泛内容词'))).toBe(true);

    const genericCat = run(
      ['--category', '工具,API', '--sub', '实测,平台', '工具实测'],
      { cwd, directionFile },
    );
    expect(genericCat.status).toBe(7);
    expect(genericCat.json.problems?.some((p) => p.includes('大类词「工具」是泛内容词'))).toBe(true);
  });

  it('细分全都不出自方向原文（白嫖 / 平替，且没读 audience）→ 拦下', () => {
    const { cwd, directionFile } = setup();
    const res = run(
      ['--category', 'API', '--sub', '白嫖,平替', 'API白嫖实测', 'API平替实测'],
      { cwd, directionFile },
    );
    expect(res.status).toBe(7);
    expect(
      res.json.problems?.some((p) => p.includes('细分词里至少 1 个要出自方向原文')),
    ).toBe(true);

    // 只出现在 audience 里的词不算方向原文（不读人群字段）
    const audienceOnly = run(
      ['--category', 'API', '--sub', '开发者,新手', 'API开发者实测'],
      { cwd, directionFile },
    );
    expect(audienceOnly.status).toBe(7);
    expect(
      audienceOnly.json.problems?.some((p) => p.includes('细分词里至少 1 个要出自方向原文')),
    ).toBe(true);
  });

  it('读不到方向（无 hamuna 且无 direction-file）→ 拦下退出 7 而不是放行', () => {
    const { cwd } = setup();
    const res = run([...BASE_ARGS, 'DeepSeek 免费额度实测 Token'], {
      cwd,
      env: { ...process.env, PATH: '' },
    });
    expect(res.status).toBe(7);
    expect(res.json.problems?.some((p) => p.includes('读不到方向记录'))).toBe(true);
  });

  it('用法错误 → 退出 2', () => {
    const { cwd, directionFile } = setup();
    const res = run(BASE_ARGS, { cwd, directionFile });
    expect(res.status).toBe(2);
    expect(res.stderr).toContain('至少传一条候选');
  });
});

describe('direction-check.mjs 体裁闸（G183 contentTypes）', () => {
  function withContentTypes(contentTypes: string[], status = 'active') {
    const base = setup();
    writeFileSync(
      base.directionFile,
      JSON.stringify({
        platform: 'douyin',
        status,
        positioning: '每天实测一个免费或高性价比的大模型 API Token 平台，只推自己验证过还能用的',
        audience: '预算有限、想用大模型 API 写代码搭应用的个人开发者和 AI 新手，怕注册一堆却用不了',
        pillars: ['免费额度实测', '性价比平台对比', '薅羊毛时效播报', '避坑'],
        goal: '3 个月发满 90 条，涨粉到 5000',
        contentTypes,
      }),
    );
    return base;
  }

  it('active 方向配了 contentTypes：没传 --genres 拦下（提示 --genres）', () => {
    const { cwd, directionFile } = withContentTypes(['review_compare', 'avoid_pitfalls']);
    const res = run(
      [...BASE_ARGS, 'DeepSeek 免费额度实测：12 月还能白嫖多少 Token'],
      { cwd, directionFile },
    );
    expect(res.status).toBe(7);
    expect(res.json.ok).toBe(false);
    expect(res.json.problems?.some((p) => p.includes('--genres'))).toBe(true);
  });

  it('active 方向配了 contentTypes：命中放行并在候选回带 contentType；超偏好拦下', () => {
    const { cwd, directionFile } = withContentTypes(['review_compare', 'avoid_pitfalls']);
    const ok = run(
      [
        ...BASE_ARGS,
        '--genres',
        'review_compare,avoid_pitfalls',
        'DeepSeek 免费额度实测：12 月还能白嫖多少 Token',
        '5 个免费 API 平台实测：哪个还能用',
      ],
      { cwd, directionFile },
    );
    expect(ok.status).toBe(0);
    expect(ok.json.contentTypes).toEqual(['review_compare', 'avoid_pitfalls']);
    expect(ok.json.candidates?.map((c) => c.contentType)).toEqual([
      'review_compare',
      'avoid_pitfalls',
    ]);

    const off = run(
      [
        ...BASE_ARGS,
        '--genres',
        'oral_explainer',
        'DeepSeek 免费额度实测：12 月还能白嫖多少 Token',
      ],
      { cwd, directionFile },
    );
    expect(off.status).toBe(7);
    expect(off.json.problems?.some((p) => p.includes('oral_explainer') && p.includes('体裁偏好'))).toBe(
      true,
    );

    const badSlug = run(
      [
        ...BASE_ARGS,
        '--genres',
        'video',
        'DeepSeek 免费额度实测：12 月还能白嫖多少 Token',
      ],
      { cwd, directionFile },
    );
    expect(badSlug.status).toBe(7);
    expect(badSlug.json.problems?.some((p) => p.includes('非法体裁 slug'))).toBe(true);
  });

  it('direction.contentTypes 去重口径：重复传 --genres 按逗号与多次 flag 合并；draft 方向不作 active 强校验', () => {
    const draft = withContentTypes(['review_compare'], 'draft');
    const res = run(
      [
        ...BASE_ARGS,
        '--genres',
        'review_compare',
        '--genres',
        'avoid_pitfalls',
        'DeepSeek 免费额度实测：12 月还能白嫖多少 Token',
        '5 个免费 API 平台实测：哪个还能用',
      ],
      { cwd: draft.cwd, directionFile: draft.directionFile },
    );
    expect(res.status).toBe(0);
    expect(res.json.candidates?.map((c) => c.contentType)).toEqual([
      'review_compare',
      'avoid_pitfalls',
    ]);
  });

  it('存量方向未配 contentTypes：不传 --genres 照旧放行；传了非法 slug 仍拦', () => {
    const { cwd, directionFile } = setup();
    const pass = run(
      [...BASE_ARGS, 'DeepSeek 免费额度实测：12 月还能白嫖多少 Token'],
      { cwd, directionFile },
    );
    expect(pass.status).toBe(0);
    expect(pass.json.contentTypes).toEqual([]);
    expect(pass.json.candidates?.[0]?.contentType).toBeNull();

    const invalid = run(
      [
        ...BASE_ARGS,
        '--genres',
        'image_text',
        'DeepSeek 免费额度实测：12 月还能白嫖多少 Token',
      ],
      { cwd, directionFile },
    );
    expect(invalid.status).toBe(7);
  });

  it('词表与 src/shared/ops.ts::OPS_CONTENT_TYPES 同源（契约不漂移）', async () => {
    const { OPS_CONTENT_TYPES } = await import('../src/shared/ops');
    const src = readFileSync(
      resolve(
        process.cwd(),
        'agent-templates/sino/.claude/skills/ops-topic/references/direction-check.mjs',
      ),
      'utf8',
    );
    for (const slug of OPS_CONTENT_TYPES) {
      expect(src).toContain(`'${slug}'`);
    }
  });
});
