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
import { buildFrameArgs, VideoConcatError, validateSegments, type ProbeResult } from './videoConcat';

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

describe('buildFrameArgs', () => {
  it('末帧用 -sseof -0.1，不用 0', () => {
    // `-sseof 0` 落在容器结尾之后：ffmpeg 以 0 退出、写出 0 字节。
    // 下游拿空图去 i2v，平台回「参考素材不存在」—— 报错指错方向。
    const args = buildFrameArgs('shot1.mp4', 'last.png', 'last');
    expect(args.slice(0, 2)).toEqual(['-sseof', '-0.1']);
    expect(args).toContain('shot1.mp4');
    expect(args).toContain('last.png');
    expect(args).not.toContain('-ss');
  });

  it('首帧不带 seek', () => {
    const args = buildFrameArgs('shot1.mp4', 'first.png', 'first');
    expect(args).not.toContain('-sseof');
    expect(args).not.toContain('-ss');
    expect(args[0]).toBe('-i');
  });

  it('秒数走 -ss 且在 -i 之前', () => {
    const args = buildFrameArgs('shot1.mp4', 't.png', 2.5);
    expect(args.slice(0, 2)).toEqual(['-ss', '2.5']);
    expect(args.indexOf('-ss')).toBeLessThan(args.indexOf('-i'));
  });

  it('单帧输出：-frames:v 1 必须带上，否则会写出整段序列', () => {
    expect(buildFrameArgs('a.mp4', 'b.png', 'last')).toContain('-frames:v');
  });
});
