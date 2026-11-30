/**
 * 热力图铺格的回归。
 *
 * 平台只返回有生成的日子（稀疏数组）。补空格是纯算术，但错法全都「看起来正常」：
 * 少补一天 → 整列错位一格；用 `new Date('YYYY-MM-DD')` 解析 → UTC 以西的时区
 * 整体左移；档位按单日 count 而非区间峰值 → 同一张图里深浅没有可比性。
 */
import { describe, expect, it } from 'vitest';

import { buildHeatmapWeeks } from './mediaHeatmap';

describe('buildHeatmapWeeks', () => {
  it('fills missing days with zero instead of collapsing the grid', () => {
    // 2026-11-30 是周一。区间 3 天，只有第一天有生成。
    const weeks = buildHeatmapWeeks('2026-11-30', '2026-12-02', [{ date: '2026-11-30', count: 2 }]);
    expect(weeks).toHaveLength(1);
    const cells = weeks[0].cells;
    expect(cells).toHaveLength(7);
    expect(cells[0]).toMatchObject({ date: '2026-11-30', count: 2 });
    expect(cells[1]).toMatchObject({ date: '2026-12-01', count: 0, level: 0 });
    expect(cells[2]).toMatchObject({ date: '2026-12-02', count: 0, level: 0 });
    // 区间之后是 null（范围外），不是 0 —— 两者在视觉上要能分开。
    expect(cells[3]).toBeNull();
  });

  it('pads the leading week with nulls so the first day lands on its real weekday', () => {
    // 2026-12-02 是周三 → 前两格（周一、周二）应当是 null。
    const weeks = buildHeatmapWeeks('2026-12-02', '2026-12-02', [{ date: '2026-12-02', count: 1 }]);
    expect(weeks[0].cells[0]).toBeNull();
    expect(weeks[0].cells[1]).toBeNull();
    expect(weeks[0].cells[2]).toMatchObject({ date: '2026-12-02', count: 1 });
  });

  it('parses dates as UTC calendar days, not local time', () => {
    // 若用 `new Date('2026-12-02')` 再取本地星期，UTC 以西的时区会退一天。
    const weeks = buildHeatmapWeeks('2026-01-01', '2026-01-07', []);
    // 2026-01-01 是周四 → 第一个非 null 格在第 4 格（索引 3）。
    expect(weeks[0].cells[0]).toBeNull();
    expect(weeks[0].cells[3]).toMatchObject({ date: '2026-01-01', count: 0 });
  });

  it('scales levels against the interval peak, not against a single day', () => {
    const weeks = buildHeatmapWeeks(
      '2026-11-30',
      '2026-12-03',
      [
        { date: '2026-11-30', count: 8 },
        { date: '2026-12-01', count: 2 },
      ],
      8,
    );
    expect(weeks[0].cells[0]?.level).toBe(4); // 峰值
    expect(weeks[0].cells[1]?.level).toBe(1); // 2/8 → 1
  });

  it('returns nothing for a bad or inverted range rather than a garbage grid', () => {
    expect(buildHeatmapWeeks('', '2026-01-01', [])).toEqual([]);
    expect(buildHeatmapWeeks('2026-01-05', '2026-01-01', [])).toEqual([]);
  });
});