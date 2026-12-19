import { describe, it, expect } from 'vitest';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

// 内置版 video-storyboard 的核心契约：0.1s 时间码、时间轴闭合、校验拦住错表。
// 真片抽帧依赖 ffmpeg/sharp，这里不碰；只把纯逻辑钉住，防止移植时把校验写松。
async function load() {
  const url = pathToFileURL(
    join(process.cwd(), 'agent-templates/sino/.claude/skills/video-storyboard/scripts/video_storyboard.mjs'),
  ).href;
  // @ts-expect-error 随包 .mjs 没有类型声明，scripts/ 也不在 tsconfig include 里。
  return (await import(url)) as {
    parseTc: (v: string) => { seconds: number; decimals: number };
    fmtTc: (s: number) => string;
    validateRows: (rows: Record<string, string>[], level?: string | null, duration?: number | null) =>
      { errors: string[]; warnings: string[]; stats: Record<string, number> };
    buildMarkdown: (rows: Record<string, string>[], stats: Record<string, number>, title?: string) => string;
  };
}

const row = (id: string, start: string, end: string, dur: string) => ({
  shot_id: id,
  start,
  end,
  duration: dur,
  shot_size: '中景',
  camera_move: '固定',
  visual_action: '人物推门进入',
  audio_dialogue: '门轴声',
  transition: '硬切',
  notes: '—',
});

describe('video-storyboard（内置 Node 移植）', () => {
  it('时间码只认 0.1s 精度并保持往返', async () => {
    const m = await load();
    expect(m.parseTc('00:00:08.6')).toEqual({ seconds: 8.6, decimals: 1 });
    expect(m.fmtTc(8.64)).toBe('00:00:08.6');
    expect(m.fmtTc(3661.2)).toBe('01:01:01.2');
  });

  it('时间轴闭合的表现在零 error', async () => {
    const m = await load();
    const { errors } = m.validateRows([row('01', '00:00:00.0', '00:00:03.2', '3.2'), row('02', '00:00:03.2', '00:00:06.8', '3.6')], null, 6.8);
    expect(errors).toEqual([]);
  });

  it('空隙、超过 0.1s 精度、末镜不闭合都被拦住', async () => {
    const m = await load();
    const gap = m.validateRows([row('01', '00:00:00.0', '00:00:03.0', '3.0'), row('02', '00:00:03.2', '00:00:06.0', '2.8')], null, 6);
    expect(gap.errors.join('\n')).toContain('空隙');

    const tooPrecise = m.validateRows([row('01', '00:00:00.00', '00:00:03.25', '3.2')], null, 3.2);
    expect(tooPrecise.errors.join('\n')).toContain('0.1s 精度');

    const unclosed = m.validateRows([row('01', '00:00:00.0', '00:00:03.0', '3.0')], null, 10);
    expect(unclosed.errors.join('\n')).toContain('视频时长');
  });

  it('导出的 Markdown 含标题与镜头行', async () => {
    const m = await load();
    const rows = [row('01', '00:00:00.0', '00:00:03.2', '3.2')];
    const { errors, stats } = m.validateRows(rows);
    expect(errors).toEqual([]);
    const md = m.buildMarkdown(rows, stats, '样片分镜脚本');
    expect(md).toContain('# 样片分镜脚本');
    expect(md).toContain('人物推门进入');
  });
});
