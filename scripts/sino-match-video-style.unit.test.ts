import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const SCRIPT = join(
  process.cwd(),
  'agent-templates/sino/.claude/skills/ops-produce/references/match-video-style.mjs',
);

function run(args: string[]) {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
  let json: Record<string, unknown> | null = null;
  try { json = JSON.parse(r.stdout); } catch { /* 保留 null，由断言报错 */ }
  return { status: r.status, json, stderr: r.stderr, stdout: r.stdout };
}

describe('G192 match-video-style：选题 → ai-coding-video 风格匹配', () => {
  it('tutorial + 照片/数据 → ai-coding-video，候选按分降序且带理由 / 提示词 / 样片路径', () => {
    const { status, json } = run([
      '--content-type', 'tutorial', '--materials', '照片,数据',
      '--title', '三步搭好工作台', '--aspect', '9:16',
    ]);
    expect(status).toBe(0);
    expect(json!.engine).toBe('ai-coding-video');
    expect(json!.aspect).toBe('9:16');
    expect(json!.detectedMaterials).toEqual(expect.arrayContaining(['照片', '数据']));
    expect(json!.candidates.length).toBeGreaterThan(0);
    const [first, second] = json!.candidates;
    expect(first.score).toBeGreaterThanOrEqual(second?.score ?? -1);
    for (const c of json!.candidates) {
      expect(c.id).toMatch(/^[CTG]-\d{3}$/);
      expect(c.why.length).toBeGreaterThan(0);
      expect(c.prompt.length).toBeGreaterThan(0);
      expect(c.samplePath).toBe(`samples/${c.id}/`);
      expect(c.score).toBeGreaterThanOrEqual(30);
    }
    expect(json!.styleRationale).toContain('ai-coding-video');
    expect(json!.styleRationale).toContain(first.id);
  });

  it('oral_explainer 没有任何材料线索 → 默认生图 + 语音合成，仍给出候选', () => {
    const { status, json } = run(['--content-type', 'oral_explainer', '--title', '为什么水会结冰']);
    expect(status).toBe(0);
    expect(json!.engine).toBe('ai-coding-video');
    expect(json!.detectedMaterials).toEqual(expect.arrayContaining(['生图', '语音合成']));
    expect(json!.candidates.length).toBeGreaterThan(0);
  });

  it('商业体裁 drama_skit / product_seeding → 退出 3，指回 video_aigc，不自改形态', () => {
    for (const ct of ['drama_skit', 'product_seeding']) {
      const { status, json } = run(['--content-type', ct]);
      expect(status).toBe(3);
      expect(json!.engine).toBe('video_aigc');
      expect(json!.reason).toContain('video_aigc');
    }
  });

  it('缺 contentType 且无可识别内容 → engine=huashu 回退，并在 notes 提示', () => {
    const { status, json } = run(['--title', '随便看看']);
    expect(status).toBe(0);
    expect(['huashu', 'ai-coding-video']).toContain(json!.engine);
    expect(json!.notes.join('\n')).toContain('contentType');
  });

  it('formAspect 为空时在 notes 提示画幅未定（不猜）', () => {
    const { status, json } = run(['--content-type', 'news_explainer', '--materials', '录屏']);
    expect(status).toBe(0);
    expect(json!.notes.join('\n')).toContain('formAspect');
  });

  it('--topic <file> --id <id> 支持数组选题，按 id 取题', () => {
    const dir = mkdtempSync(join(tmpdir(), 'sino-match-style-'));
    try {
      const file = join(dir, 'topics.json');
      writeFileSync(file, JSON.stringify([
        { id: 't1', contentType: 'list_roundup', title: '一年十件事', formAspect: '16:9' },
        { id: 't2', contentType: 'drama_skit', title: '短剧' },
      ]));
      const { status, json } = run(['--topic', file, '--id', 't1']);
      expect(status).toBe(0);
      expect(json!.contentType).toBe('list_roundup');
      expect(json!.aspect).toBe('16:9');
      expect(json!.engine).toBe('ai-coding-video');

      const commercial = run(['--topic', file, '--id', 't2']);
      expect(commercial.status).toBe(3);

      const missing = run(['--topic', file, '--id', 'nope']);
      expect(missing.status).toBe(2);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it('无参数退出 2（用法错）', () => {
    const { status } = run([]);
    expect(status).toBe(2);
  });
});
