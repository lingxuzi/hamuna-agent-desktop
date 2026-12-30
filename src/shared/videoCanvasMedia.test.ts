/**
 * 视频轮询间隔的回归。
 *
 * 上游对分钟级频次限流 —— 视频状态轮询必须落在 60–80 秒区间里随机（抖动是为了
 * 多个任务不要同时打在同一个整点），不能因为 random 返回 1 或 NaN 越界。
 */
import { describe, expect, it } from 'vitest';

import { nextVideoPollDelayMs, VIDEO_POLL_MAX_MS, VIDEO_POLL_MIN_MS } from './videoCanvasMedia';

describe('nextVideoPollDelayMs', () => {
  it('spans the inclusive 60-80s window', () => {
    expect(VIDEO_POLL_MIN_MS).toBe(60_000);
    expect(VIDEO_POLL_MAX_MS).toBe(80_000);
    expect(nextVideoPollDelayMs(() => 0)).toBe(60_000);
    expect(nextVideoPollDelayMs(() => 1)).toBe(80_000);
  });

  it('clamps out-of-range and non-finite random values', () => {
    expect(nextVideoPollDelayMs(() => -1)).toBe(60_000);
    expect(nextVideoPollDelayMs(() => 99)).toBe(80_000);
    expect(nextVideoPollDelayMs(() => Number.NaN)).toBe(60_000);
  });

  it('stays inside the window for real randomness', () => {
    for (let i = 0; i < 50; i++) {
      const d = nextVideoPollDelayMs();
      expect(d >= VIDEO_POLL_MIN_MS && d <= VIDEO_POLL_MAX_MS).toBe(true);
    }
  });
});
