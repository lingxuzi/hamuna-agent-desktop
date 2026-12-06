/**
 * `validateSegments` 的契约测试。
 *
 * 这些拒绝条件不是"防御性编程"，是实测踩过的：ffmpeg 的 concat filter 对
 * 分辨率不一致会静默容忍（产出看着正常、播放器里比例歪），对音轨有无混拼
 * 会让音画在无声片段处错位 —— 两者都不报错。所以必须提前拒，且拒的理由要
 * 能让调用方（AI）知道下一步该做什么。
 *
 * 只测纯函数；真正调 ffmpeg 的 `concatVideos` 需要二进制，不进 unit 池。
 */
import { describe, expect, it } from 'vitest';
import { VideoConcatError, validateSegments, type ProbeResult } from './videoConcat';

const probe = (over: Partial<ProbeResult> = {}): ProbeResult => ({
  durationSec: 3,
  width: 720,
  height: 1280,
  hasAudio: true,
  videoCodec: 'h264',
  ...over,
});

describe('validateSegments', () => {
  it('接受同画幅同音轨的多段', () => {
    expect(() => validateSegments([probe(), probe(), probe()])).not.toThrow();
  });

  it('接受分辨率不同但宽高比相同（会统一尺寸）', () => {
    expect(() => validateSegments([
      probe({ width: 720, height: 1280 }),
      probe({ width: 1080, height: 1920 }),
    ])).not.toThrow();
  });

  it('接受全部无音轨', () => {
    expect(() => validateSegments([probe({ hasAudio: false }), probe({ hasAudio: false })])).not.toThrow();
  });

  it('少于 2 段拒绝', () => {
    expect(() => validateSegments([probe()])).toThrow(VideoConcatError);
    expect(() => validateSegments([])).toThrow(/至少需要 2 个片段/);
  });

  it('读不出尺寸拒绝', () => {
    expect(() => validateSegments([probe(), probe({ width: 0, height: 0 })]))
      .toThrow(/读不出画面尺寸/);
  });

  it('宽高比不一致拒绝，并逐段报出尺寸', () => {
    const err = (() => {
      try {
        validateSegments([probe(), probe({ width: 1280, height: 720 })]);
      } catch (e) { return e as VideoConcatError; }
      return null;
    })();
    expect(err).toBeInstanceOf(VideoConcatError);
    expect(err!.message).toMatch(/画幅不一致/);
    // 逐段尺寸是修复线索：不说清哪一段是横的，调用方无从下手。
    expect(err!.message).toContain('#1 720x1280');
    expect(err!.message).toContain('#2 1280x720');
  });

  it('音轨有无混拼拒绝，并给出模型选择建议', () => {
    expect(() => validateSegments([probe(), probe({ hasAudio: false })]))
      .toThrow(/1\/2 个片段有音轨/);
    expect(() => validateSegments([probe(), probe({ hasAudio: false })]))
      .toThrow(/seedance/);
  });

  it('拒绝是 400 而不是 500 —— 这是调用方的输入问题，不是服务故障', () => {
    try {
      validateSegments([probe()]);
    } catch (e) {
      expect((e as VideoConcatError).status).toBe(400);
    }
  });
});
