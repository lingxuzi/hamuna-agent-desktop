/**
 * 媒体中心合并逻辑的回归。
 *
 * 存在的理由是一个不会报错的错误：平台的生成历史按 kind 分接口（`kind` 必填，
 * 没有「全部」），界面要的是**一条按时间倒序的流**。如果实现写成
 * `image 页 + video 页` 直接 concat，界面在半天生成量下看起来正常 ——
 * 只有图比视频新的时候顺序才对，而那种顺序错误没有任何异常可抓。
 *
 * `mergeRecent` 是那条规则的唯一落点，这里钉住三件事：时间倒序、截断在
 * 合并之后（不是每 kind 截断）、无画面项被丢弃。
 */
import { describe, expect, it } from 'vitest';

import { mergeRecent } from './video-canvas';
import type { VideoCanvasAsset } from '../shared/videoCanvasMedia';

function asset(id: number, kind: VideoCanvasAsset['kind'], createdAt: string): VideoCanvasAsset {
  return {
    id,
    kind,
    url: `https://canvas.example.com/files/${id}`,
    width: 0,
    height: 0,
    durationMs: 0,
    prompt: '',
    modelLabel: '',
    createdAt,
  };
}

describe('mergeRecent', () => {
  it('interleaves kinds by real time instead of grouping by kind', () => {
    const page = [
      asset(1, 'image', '2026-11-29T10:00:00Z'),
      asset(2, 'image', '2026-11-29T08:00:00Z'),
      asset(3, 'video', '2026-11-29T09:00:00Z'),
    ];
    expect(mergeRecent(page, 10).map((a) => a.id)).toEqual([1, 3, 2]);
  });

  it('applies the limit after merging, not per kind', () => {
    const page = [
      asset(1, 'image', '2026-11-29T10:00:00Z'),
      asset(2, 'image', '2026-11-29T09:00:00Z'),
      asset(3, 'video', '2026-11-29T08:00:00Z'),
      asset(4, 'video', '2026-11-29T07:00:00Z'),
    ];
    expect(mergeRecent(page, 2).map((a) => a.id)).toEqual([1, 2]);
  });

  it('drops items without a renderable asset (text-only generations)', () => {
    const page = [asset(1, 'image', '2026-11-29T10:00:00Z'), null];
    expect(mergeRecent(page, 10).map((a) => a.id)).toEqual([1]);
  });

  it('keeps unparseable dates from crashing the sort', () => {
    const page = [
      asset(1, 'image', 'not-a-date'),
      asset(2, 'video', '2026-11-29T10:00:00Z'),
    ];
    // 坏日期排到最后而不是抛异常 —— 新作品照常在最前面。
    expect(mergeRecent(page, 10).map((a) => a.id)).toEqual([2, 1]);
  });
});