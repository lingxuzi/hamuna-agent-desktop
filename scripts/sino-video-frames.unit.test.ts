import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { describe, expect, it } from 'vitest';

// 逐镜抽帧脚本的回归护栏。
//
// 这层存在的理由：切点解析和区间合成每一个被拆的视频都要重算一遍，而 Agent 每轮
// 对「哪几帧算一镜」的理解都不一样 —— 这一轮把片尾黑场算成一镜、下一轮又不算，
// 镜头数就不可比，而镜头数正是「这条是不是快剪」的判据。
//
// **只测纯函数，不 spawn ffmpeg。** CI 上有没有 ffmpeg 不该决定这段逻辑对不对；
// 「ffmpeg 能不能跑」是环境问题，跑冒烟时人自己会看见。

interface Shot {
  index: number;
  startSec: number;
  endSec: number;
  durSec: number;
  midSec: number;
}

const FRAMES = pathToFileURL(
  resolve(
    process.cwd(),
    'agent-templates/sino/.claude/skills/ops-benchmark-analysis/references/frames.mjs',
  ),
).href;

const { parseScan, buildShots } = (await import(FRAMES)) as {
  parseScan(stderr: string): { durationSec: number | null; cuts: number[] };
  buildShots(cuts: number[], durationSec: number): Shot[];
};

/** 真实 ffmpeg 的 stderr 形状（`-vf select,showinfo -f null -`）。 */
const REAL_SCAN = `ffmpeg version 7.1 Copyright (c) 2000-2024 the FFmpeg developers
  built with gcc 13
Input #0, mov,mp4,m4a,3gp,3g2,mj2, from 'bench.mp4':
  Metadata:
    major_brand     : isom
  Duration: 00:00:31.42, start: 0.000000, bitrate: 1234 kb/s
  Stream #0:0[0x1](und): Video: h264 (High), yuv420p, 1080x1920, 30 fps
[Parsed_showinfo_1 @ 0x55a1] n:   0 pts:      0 pts_time:0       pos:      0 fmt:yuv420p
[Parsed_showinfo_1 @ 0x55a1] n:  96 pts:   98304 pts_time:3.2     pos:  10240 fmt:yuv420p
[Parsed_showinfo_1 @ 0x55a1] n: 236 pts:  241664 pts_time:7.85    pos:  25166 fmt:yuv420p
[Parsed_showinfo_1 @ 0x55a1] n: 552 pts:  565248 pts_time:18.4    pos:  58880 fmt:yuv420p
`;

describe('parseScan —— 一次 ffmpeg 同时拿时长和切点', () => {
  it('从 stderr 里解出时长与每一个 pts_time', () => {
    const { durationSec, cuts } = parseScan(REAL_SCAN);
    expect(durationSec).toBeCloseTo(31.42, 2);
    expect(cuts).toEqual([0, 3.2, 7.85, 18.4]);
  });

  it('没有 pts_time 就是没有切点 —— 不是「解析失败」', () => {
    // 固定机位长镜本来就没有场景切换。返回空数组让上层报警告；
    // 抛错会让人以为文件坏了，其实是这条片子就是一镜到底。
    const { cuts } = parseScan('Duration: 00:00:12.00, start: 0.000000\n');
    expect(cuts).toEqual([]);
  });

  it('没有 Duration 行 → null，交给上层拒绝', () => {
    // null 和 0 必须分开：0 会被当成「零长度视频」，然后切出 0 镜还显示成功。
    const { durationSec } = parseScan('[Parsed_showinfo_1 @ 0x1] n: 0 pts_time:1.0\n');
    expect(durationSec).toBeNull();
  });

  it('时长超过一小时也解得对', () => {
    const { durationSec } = parseScan('Duration: 01:02:03.50, start: 0.000000\n');
    expect(durationSec).toBeCloseTo(3723.5, 3);
  });

  it('pts_time 乱序照收 —— 排序是 buildShots 的事', () => {
    const { cuts } = parseScan(
      ['pts_time:9.0', 'pts_time:2.5', 'pts_time:5.0']
        .map((t) => `[Parsed_showinfo_1 @ 0x1] n: 0 ${t} fmt:yuv420p`)
        .join('\n'),
    );
    expect(cuts).toEqual([9.0, 2.5, 5.0]);
  });
});

describe('buildShots —— 切点补首尾成区间', () => {
  it('三个切点切出四镜，首尾严丝合缝', () => {
    const shots = buildShots([0, 3.2, 7.85, 18.4], 31.42);
    expect(shots).toHaveLength(4);
    expect(shots[0]).toMatchObject({ index: 1, startSec: 0, endSec: 3.2, durSec: 3.2 });
    expect(shots[3]).toMatchObject({ index: 4, startSec: 18.4, endSec: 31.42 });
    // 相邻区间必须首尾相接，否则「这条有几镜」是假的。
    for (let i = 1; i < shots.length; i++) {
      expect(shots[i].startSec).toBe(shots[i - 1].endSec);
    }
  });

  it('一个切点都没有 → 整条是一镜', () => {
    const shots = buildShots([], 12);
    expect(shots).toHaveLength(1);
    expect(shots[0]).toMatchObject({ startSec: 0, endSec: 12, midSec: 6 });
  });

  it('贴首尾的假切点丢掉 —— 首帧和片尾黑场不算镜头', () => {
    // 留着的话最后一镜会变成 0.02 秒，镜头数虚高，快剪的判断就跟着虚高。
    const shots = buildShots([0, 0.02, 5, 11.98, 12], 12);
    expect(shots).toHaveLength(2);
    expect(shots[0]).toMatchObject({ startSec: 0, endSec: 5 });
    expect(shots[1]).toMatchObject({ startSec: 5, endSec: 12 });
  });

  it('重复切点不会切出零长镜', () => {
    const shots = buildShots([0, 4, 4, 4, 8], 8);
    expect(shots).toHaveLength(2);
    expect(shots.every((s) => s.durSec > 0)).toBe(true);
  });

  it('五个切点切出六镜', () => {
    const shots = buildShots([0, 2, 4, 6, 8, 10], 12);
    expect(shots).toHaveLength(6);
    expect(shots.map((s) => s.index)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(shots.every((s) => s.durSec === 2)).toBe(true);
  });

  it('每镜的取帧点是区间中点', () => {
    const shots = buildShots([0, 3, 9], 12);
    expect(shots.map((s) => s.midSec)).toEqual([1.5, 6, 10.5]);
  });
});
