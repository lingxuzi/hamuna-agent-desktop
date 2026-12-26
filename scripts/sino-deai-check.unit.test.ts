import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SCRIPT = join(
  process.cwd(),
  'agent-templates/sino/.claude/skills/ops-produce/references/deai-check.mjs',
);

async function load() {
  return import(`file://${SCRIPT}`);
}

function runCli(args: string[], cwd = process.cwd()): { status: number; stdout: string } {
  try {
    const stdout = execFileSync('node', [SCRIPT, ...args], { cwd, encoding: 'utf8' });
    return { status: 0, stdout };
  } catch (err) {
    const e = err as { status?: number; stdout?: string };
    return { status: e.status ?? 1, stdout: e.stdout ?? '' };
  }
}

/** hard 12 类各一条命中句。 */
const HARD_SAMPLES: Array<{ id: string; text: string }> = [
  { id: 'not-but', text: '这款锅不是涂层好，而是火候难控。' },
  { id: 'rather-than', text: '与其说是懒，不如说是不会挑。' },
  { id: 'not-in-but-in', text: '问题不在于钱多钱少，而在于会不会挑。' },
  { id: 'you-think-but-actually', text: '你以为越贵越好，其实这个价位就有好货。' },
  { id: 'not-only-more', text: '这不只是省时间，更是一种生活方式。' },
  { id: 'only-not-enough', text: '只换锅不够，还要会养锅。' },
  { id: 'only-then-is', text: '只有铁锅才是会做饭。' },
  { id: 'x-not-problem-y-is', text: '价格不是问题，手感才是。' },
  { id: 'not-call-but-call', text: '这不叫省事，这叫糊弄。' },
  { id: 'deictic-contrast', text: '不难，难的是坚持。' },
  { id: 'both-and', text: '这款锅既轻便又耐用。' },
  { id: 'on-one-hand', text: '一方面想省钱，另一方面又怕踩坑。' },
];

describe('deai-check.mjs scanDeai 硬拦 12 类假对比骨架', () => {
  it.each(HARD_SAMPLES)('hard: $id 命中', async ({ id, text }) => {
    const { scanDeai } = await load();
    const r = scanDeai(text);
    expect(r.ok).toBe(false);
    expect(r.hard.map((h: { ruleId: string }) => h.ruleId)).toContain(id);
  });

  it('liveness 正例口语不硬拦：「不是贵，是光圈小了一档」', async () => {
    const { scanDeai } = await load();
    const r = scanDeai('不是贵，是光圈小了一档。');
    expect(r.hard).toHaveLength(0);
    // 进 soft 提醒，不毙稿
    expect(r.soft.some((s: { ruleId: string }) => s.ruleId === 'not-a-but-b')).toBe(true);
    expect(r.ok).toBe(true);
  });

  it('liveness 正例不硬拦：「既然…那…」与「不在客厅，在阳台」', async () => {
    const { scanDeai } = await load();
    expect(scanDeai('既然要开火，那先把抽油烟机打开。').hard).toHaveLength(0);
    expect(scanDeai('不在客厅，在阳台。').hard).toHaveLength(0);
  });

  it('白名单只豁免 hard，不豁免 soft', async () => {
    const { scanDeai } = await load();
    const text = '这款锅不是涂层好，而是火候难控。本质上还是火候问题。';
    const bare = scanDeai(text);
    expect(bare.hard.length).toBeGreaterThan(0);
    const allowed = scanDeai(text, { allow: ['不是涂层好，而是火候难控'] });
    expect(allowed.hard).toHaveLength(0);
    expect(allowed.suppressedCount).toBe(1);
    // soft 仍报
    expect(allowed.soft.some((s: { excerpt: string }) => s.excerpt === '本质上')).toBe(true);
  });

  it('跨句不误拼：两句正常话拼不成假对比', async () => {
    const { scanDeai } = await load();
    const r = scanDeai('这款锅不是涂层好。而是我后来换了油。');
    // 分句后「而是我后来换了油」不含「不是」，不应命中 not-but
    expect(r.hard.filter((h: { ruleId: string }) => h.ruleId === 'not-but')).toHaveLength(0);
  });

  it('markdown 标题行跳过', async () => {
    const { scanDeai } = await load();
    const r = scanDeai('## 口播\n# 不是标题而是标题行');
    expect(r.hard).toHaveLength(0);
  });

  it('soft 词表命中不毙稿', async () => {
    const { scanDeai } = await load();
    const r = scanDeai('他不禁愣住了，空气中仿佛凝固了一般。让我们一起来回顾一下。');
    expect(r.ok).toBe(true);
    expect(r.hard).toHaveLength(0);
    expect(r.softCount).toBeGreaterThanOrEqual(3);
  });

  it('破折号超过 5 处进 soft', async () => {
    const { scanDeai } = await load();
    const r = scanDeai('好——坏——多——少——快——慢——中。');
    expect(r.dashCount).toBe(6);
    expect(r.soft.some((s: { ruleId: string }) => s.ruleId === 'dash-overuse')).toBe(true);
    expect(r.ok).toBe(true);
  });

  it('一句 4 个「的」进 soft（de-chain）', async () => {
    const { scanDeai } = await load();
    const r = scanDeai('我昨天在楼下的那家店买的很贵的进口的锅。');
    expect(r.soft.some((s: { ruleId: string }) => s.ruleId === 'de-chain')).toBe(true);
    expect(r.ok).toBe(true);
  });

  it('parseAllowlist 忽略空行与注释', async () => {
    const { parseAllowlist } = await load();
    expect(parseAllowlist('# 注释\n\n不是涂层好，而是火候难控\n')).toEqual([
      '不是涂层好，而是火候难控',
    ]);
  });
});

describe('deai-check.mjs CLI 退出码与白名单文件', () => {
  const dir = mkdtempSync(join(tmpdir(), 'deai-check-'));

  it('hard 命中退出码 7，干净文案退出码 0，用法错退出码 2', async () => {
    const bad = join(dir, 'bad.md');
    writeFileSync(bad, '这款锅不是涂层好，而是火候难控。\n', 'utf8');
    expect(runCli(['--file', bad], dir).status).toBe(7);

    const good = join(dir, 'good.md');
    writeFileSync(good, '光圈小了一档，画面暗了一截。清单放在置顶评论了。\n', 'utf8');
    expect(runCli(['--file', good], dir).status).toBe(0);

    expect(runCli([], dir).status).toBe(2);
    expect(runCli(['--file', join(dir, 'missing.md')], dir).status).toBe(2);
  });

  it('ops/deai-allow.txt 默认白名单生效', async () => {
    mkdirSync(join(dir, 'ops'), { recursive: true });
    writeFileSync(join(dir, 'copy.md'), '这款锅不是涂层好，而是火候难控。\n', 'utf8');
    writeFileSync(
      join(dir, 'ops', 'deai-allow.txt'),
      '# 事实纠正\n不是涂层好，而是火候难控\n',
      'utf8',
    );
    // cwd=dir 时默认读 ops/deai-allow.txt
    const r = runCli(['--file', join(dir, 'copy.md')], dir);
    expect(r.status).toBe(0);
    const parsed = JSON.parse(r.stdout) as { suppressedCount: number; hardCount: number };
    expect(parsed.hardCount).toBe(0);
    expect(parsed.suppressedCount).toBe(1);
  });

  it('--allow 指定白名单文件', async () => {
    const allow = join(dir, 'allow.txt');
    writeFileSync(allow, '不是涂层好，而是火候难控\n', 'utf8');
    const r = runCli(['--file', join(dir, 'copy.md'), '--allow', allow], dir);
    expect(r.status).toBe(0);
  });

  it('stdout 是可解析 JSON', async () => {
    const cleanDir = mkdtempSync(join(tmpdir(), 'deai-clean-'));
    const bad = join(cleanDir, 'bad-json.md');
    writeFileSync(bad, '这款锅不是涂层好，而是火候难控。\n', 'utf8');
    const r = runCli(['--file', bad], cleanDir);
    const parsed = JSON.parse(r.stdout) as { ok: boolean; hardCount: number };
    expect(parsed.ok).toBe(false);
    expect(parsed.hardCount).toBeGreaterThan(0);
  });
});

describe('G166：soft 四字排比只查顿号列举，不误伤正常短句', () => {
  it('正常逗号短句不报 four-char-stack', async () => {
    const { scanDeai } = await load();
    const r = scanDeai('一个人住、手腕没劲的，这锅别买，端着确实费劲。');
    expect(r.soft.some((s: { ruleId: string }) => s.ruleId === 'four-char-stack')).toBe(false);
  });

  it('三个四字词组顿号连排仍报 soft，但不毙稿', async () => {
    const { scanDeai } = await load();
    const r = scanDeai('使用起来省时省力、方便快捷、高效稳定。');
    expect(r.soft.some((s: { ruleId: string }) => s.ruleId === 'four-char-stack')).toBe(true);
    expect(r.ok).toBe(true);
  });
});
