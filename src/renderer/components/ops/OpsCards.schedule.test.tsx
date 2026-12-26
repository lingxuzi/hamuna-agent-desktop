import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { OpsPoolCard } from './OpsCards';
import type { OpsScheduleView } from '../../../shared/ops-derive';

function localKey(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

describe('OpsPoolCard · 排期七天槽', () => {
  it('七天各一列，今天高亮，空档标记目标补位', () => {
    const today = new Date();
    const past = new Date(today.getFullYear(), today.getMonth(), today.getDate() - 1);
    const future = new Date(today.getFullYear(), today.getMonth(), today.getDate() + 2);
    const view: OpsScheduleView = {
      domain: 'schedule',
      metrics: [],
      lead: { thisWeek: 1, emptyDays: 6, nextId: null },
      pool: [
        { date: localKey(past), assets: [], empty: true },
        { date: localKey(today), assets: [], empty: true },
        { date: localKey(future), assets: [], empty: true },
      ],
      dist: [],
      dark: { kind: 'schedule', assetId: null, title: null, platform: null, at: null, gapDate: null },
    };
    const { container } = render(
      <OpsPoolCard view={view} />,
    );
    expect(container.querySelectorAll('.day-col')).toHaveLength(3);
    expect(container.querySelector('.day-col.today')).not.toBeNull();
    expect(container.querySelector('.day-col.past-gap')).not.toBeNull();
    expect(container.querySelector('.day-col.target-gap')).not.toBeNull();
    expect(screen.getByText('今天还没排')).toBeDefined();
  });
});
