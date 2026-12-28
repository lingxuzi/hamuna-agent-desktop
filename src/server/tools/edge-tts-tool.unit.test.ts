import { describe, expect, it } from 'vitest';
import { generateSecMsGecToken } from './edge-tts-tool';

describe('generateSecMsGecToken (Sec-MS-GEC v2)', () => {
  // 向量由实现产生并经微软线上 WebSocket 升级 101 验证；只钉回归，不是外部标准向量。
  it('pins the v2 token for a fixed timestamp', () => {
    expect(generateSecMsGecToken(1700000000)).toBe(
      '2CD23A2CA0B2595A-F3C846C370E05F9CC83ACC5F995C5F5D87A4D0F14CE8936A0F902E64099E38A2',
    );
  });

  it('is stable inside a five-minute window and rotates at the boundary', () => {
    const base = 1700000100; // 300 的整数倍
    expect(generateSecMsGecToken(base)).toBe(generateSecMsGecToken(base + 299));
    expect(generateSecMsGecToken(base)).not.toBe(generateSecMsGecToken(base + 300));
  });
});
