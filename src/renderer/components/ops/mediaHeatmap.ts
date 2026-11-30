/**
 * 生成热力图的纯逻辑。
 *
 * 平台只返回 `count > 0` 的日子（`days`），没有的日子要自己补 —— 补错一格就是
 * 「明明那天没干活，图上却有一个空格子」，而这种错在视觉上完全看不出来。
 *
 * 日期一律按 **UTC 日历** 解析（`Date.UTC`），不用 `new Date('2026-11-30')`：
 * 后者在 UTC+8 下是本地 08:00，往西的时区会退到前一天，整张图左移一格。
 * 平台给的 `start` / `end` 本来就是用户时区下的日历日期，我们只把它们当
 * 「年-月-日」三个数字用。
 */

export interface HeatmapDay {
  date: string;
  count: number;
  /** 0 = 无生成，1–4 由本区间峰值归一。 */
  level: number;
}

/** 一列 = 一周（周一开始），格子在周内按星期排列。`null` 是范围外 / 未来。 */
export interface HeatmapWeek {
  cells: Array<HeatmapDay | null>;
}

const DAY_MS = 24 * 60 * 60 * 1000;

function parseDate(date: string): number | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(date);
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  if (mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return Date.UTC(y, mo - 1, d);
}

function formatDate(ms: number): string {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

/** 周一 = 0 … 周日 = 6。`Date#getUTCDay` 是周日 = 0，所以要挪一格。 */
function weekdayIndex(ms: number): number {
  return (new Date(ms).getUTCDay() + 6) % 7;
}

/**
 * 把稀疏的 `days` 铺成按周的网格。
 *
 * `maxCount` 用于定档，由调用方传入（通常是区间内最大的 count）—— 让亮度的
 * 参照系在同一个面板内稳定，不随后端返回的条数变化而跳。
 */
export function buildHeatmapWeeks(
  start: string,
  end: string,
  days: Array<{ date: string; count: number }>,
  maxCount?: number,
): HeatmapWeek[] {
  const startMs = parseDate(start);
  const endMs = parseDate(end);
  if (startMs === null || endMs === null || endMs < startMs) return [];

  const byDate = new Map<string, number>();
  for (const d of days) {
    if (d.count > 0) byDate.set(d.date, (byDate.get(d.date) ?? 0) + d.count);
  }
  const peak = maxCount && maxCount > 0 ? maxCount : Math.max(1, ...byDate.values());
  const level = (count: number): number =>
    count <= 0 ? 0 : Math.min(4, Math.max(1, Math.ceil((count / peak) * 4)));

  const weeks: HeatmapWeek[] = [];
  // 对齐到包含 start 的那一周的周一。
  let cursor = startMs - weekdayIndex(startMs) * DAY_MS;
  let week: Array<HeatmapDay | null> = [];

  while (cursor <= endMs) {
    if (cursor < startMs) {
      week.push(null);
    } else {
      const date = formatDate(cursor);
      const count = byDate.get(date) ?? 0;
      week.push({ date, count, level: level(count) });
    }
    if (week.length === 7) {
      weeks.push({ cells: week });
      week = [];
    }
    cursor += DAY_MS;
  }
  if (week.length > 0) {
    while (week.length < 7) week.push(null);
    weeks.push({ cells: week });
  }
  return weeks;
}