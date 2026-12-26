import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SCRIPT = join(
  process.cwd(),
  'agent-templates/sino/.claude/skills/ops-produce/references/verify-copy-sync.mjs',
);

async function load() {
  return import(`file://${SCRIPT}`);
}

function runCli(planPath: string, topicTitle?: string): { status: number; body: Record<string, unknown> } {
  const args = [SCRIPT, '--plan', planPath];
  if (topicTitle !== undefined) args.push('--topic-title', topicTitle);
  try {
    const stdout = execFileSync('node', args, { encoding: 'utf8' });
    return { status: 0, body: JSON.parse(stdout) as Record<string, unknown> };
  } catch (err) {
    const e = err as { status?: number; stdout?: string };
    return { status: e.status ?? -1, body: JSON.parse(e.stdout || '{}') as Record<string, unknown> };
  }
}

function fixture(opts: {
  form: string;
  copySections: Record<string, string>;
  steps: Record<string, unknown>;
  scriptMd?: string;
}) {
  const dir = mkdtempSync(join(tmpdir(), 'sino-copy-sync-'));
  const assetId = 'asset-test1';
  const lines = [`# 文案基稿 · ${assetId}`];
  for (const [k, v] of Object.entries(opts.copySections)) {
    lines.push('', `## ${k}`, v);
  }
  const copyFile = join(dir, `${assetId}.copy.md`);
  writeFileSync(copyFile, lines.join('\n'), 'utf8');
  const plan = {
    version: 1,
    assetId,
    topicId: 'topic-1',
    form: opts.form,
    formAspect: opts.form === 'text_only' ? null : '9:16',
    steps: opts.steps,
  };
  const planFile = join(dir, `${assetId}.plan.json`);
  writeFileSync(planFile, JSON.stringify(plan, null, 2), 'utf8');
  if (opts.scriptMd !== undefined) {
    mkdirSync(join(dir, assetId), { recursive: true });
    writeFileSync(join(dir, assetId, 'script.md'), opts.scriptMd, 'utf8');
  }
  return { dir, planFile };
}

describe('G167：verify-copy-sync.mjs 文案三处逐字一致性机械校验', () => {
  it('纯函数校验图文正文逐字一致，报错不泄露正文原文', async () => {
    const { verifyCopySync } = await load();
    const good = verifyCopySync({
      plan: { form: 'image_text', steps: { title: '选帐篷先看杆子', body: '第一段话\n\n第二段话', hashtags: '#露营 #装备' } },
      copyMd: '# 文案基稿 · asset-1\n\n## 标题\n选帐篷先看杆子\n\n## 正文\n第一段话\n\n第二段话\n\n## 话题\n#露营 #装备\n',
      topicTitle: '选帐篷先看杆子',
    });
    expect(good.ok).toBe(true);
    expect(good.wordCounts.body).toBe(9);

    const bad = verifyCopySync({
      plan: { form: 'image_text', steps: { title: '选帐篷先看杆子', body: '主 Agent 偷偷换了一句超机密正文', hashtags: '#露营 #装备' } },
      copyMd: '## 标题\n选帐篷先看杆子\n\n## 正文\n原定的秘密正文内容不要外泄\n\n## 话题\n#露营 #装备\n',
    });
    expect(bad.ok).toBe(false);
    const joined = bad.problems.join('|');
    expect(joined).not.toContain('超机密正文');
    expect(joined).not.toContain('原定的秘密正文内容不要外泄');
    expect(joined).toContain('plan.steps.body');
  });

  it('改标题会被 topic-title 拦下', () => {
    const f = fixture({
      form: 'text_only',
      copySections: { 标题: '知乎体自拟标题', 正文: '完整正文内容在这里' },
      steps: { title: '知乎体自拟标题', body: '完整正文内容在这里', outline: ['一'], estimatedWordCount: 9, cta: '' },
    });
    const r = runCli(f.planFile, '台账原定标题');
    expect(r.status).toBe(7);
    expect((r.body.problems as string[]).join('|')).toContain('topic.title');
  });

  it('video_clip 要求 scenes[].narration 拼接与口播逐字一致', async () => {
    const { verifyCopySync } = await load();
    const ok = verifyCopySync({
      plan: { form: 'video_clip', steps: { title: '演示', script: '第一句讲问题。\n第二句给答案。', scenes: [{ narration: '第一句讲问题。' }, { narration: '第二句给答案。' }] } },
      copyMd: '## 标题\n演示\n\n## 正文\n简介\n\n## 口播\n第一句讲问题。\n\n第二句给答案。\n\n## 话题\n#科普\n',
    });
    expect(ok.ok).toBe(true);

    const bad = verifyCopySync({
      plan: { form: 'video_clip', steps: { title: '演示', script: '第一句讲问题。\n第二句给答案。', scenes: [{ narration: '旧版第一句。' }, { narration: '第二句给答案。' }] } },
      copyMd: '## 标题\n演示\n\n## 口播\n第一句讲问题。\n\n第二句给答案。\n',
    });
    expect(bad.ok).toBe(false);
    expect(bad.problems.join('|')).toContain('scenes[].narration');
  });

  it('video_aigc 核对 plan、copy.md 口播与 script.md 三处同步，允许说话人前缀和标点差异', () => {
    const scriptMd = [
      '## 镜 01（5s）',
      '画面：两个人在桌前。',
      '阿哲：这箱子才四百八十克，比我充电宝重不了多少。',
      '',
      '## 镜 02（5s）',
      '画面：拉开拉链。',
      '小雨：充满电连开六小时会，中间真没找过插座。',
    ].join('\n');
    const good = fixture({
      form: 'video_aigc',
      copySections: {
        标题: '出差箱子里少装一件是一件',
        正文: '出差箱子少装一件是一件',
        口播: '这箱子才四百八十克，比我充电宝重不了多少\n充满电连开六小时会，中间真没找过插座',
        话题: '#出差 #好物',
      },
      steps: {
        title: '出差箱子里少装一件是一件',
        script: '这箱子才四百八十克，比我充电宝重不了多少\n充满电连开六小时会，中间真没找过插座',
        scenes: [
          { prompt: '桌前对话', durationSec: 5, narration: '这箱子才四百八十克，比我充电宝重不了多少。' },
          { prompt: '拉拉链', durationSec: 5, narration: '充满电连开六小时会，中间真没找过插座。' },
        ],
        estimatedDurationSec: 10,
      },
      scriptMd,
    });
    const r1 = runCli(good.planFile, '出差箱子里少装一件是一件');
    expect(r1.status).toBe(0);
    expect(r1.body.sceneCount).toBe(2);
    expect(r1.body.durationSum).toBe(10);

    // copy 口播改了但没回写 script.md → 拦截
    const badScript = scriptMd.replace('没找过插座', '没充过电');
    const bad = fixture({
      form: 'video_aigc',
      copySections: {
        标题: '出差箱子里少装一件是一件',
        正文: '出差箱子少装一件是一件',
        口播: '这箱子才四百八十克，比我充电宝重不了多少\n充满电连开六小时会，中间真没找过插座',
        话题: '#出差 #好物',
      },
      steps: {
        title: '出差箱子里少装一件是一件',
        script: '这箱子才四百八十克，比我充电宝重不了多少\n充满电连开六小时会，中间真没找过插座',
        scenes: [
          { prompt: '桌前对话', durationSec: 5, narration: '这箱子才四百八十克，比我充电宝重不了多少。' },
          { prompt: '拉拉链', durationSec: 5, narration: '充满电连开六小时会，中间真没找过插座。' },
        ],
      },
      scriptMd: badScript,
    });
    const r2 = runCli(bad.planFile);
    expect(r2.status).toBe(7);
    expect((r2.body.problems as string[]).join('|')).toContain('未同步回 script.md');
  });
});
