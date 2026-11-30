/**
 * 模型价格取数的回归。
 *
 * 这段逻辑唯一的坑是「规格价会不会把默认价盖掉」：平台里 `tiers` 是「满足条件
 * 时覆盖默认价」，所以界面上要显示的是**最低可能价**，不是默认价 —— 直接读
 * `pricing.unit` 会把「1 积分起」的模型标成 10 积分。
 */
import { describe, expect, it } from 'vitest';

import { modelPriceParts } from './videoCanvasModels';

describe('modelPriceParts', () => {
  it('returns null when the platform did not configure pricing', () => {
    expect(modelPriceParts(undefined)).toBeNull();
    expect(modelPriceParts(null)).toBeNull();
    expect(modelPriceParts({})).toBeNull();
  });

  it('reads per_call unit as the price', () => {
    expect(modelPriceParts({ billing: 'per_call', unit: 10 })).toEqual({
      billing: 'per_call',
      amount: 10,
      from: false,
    });
  });

  it('reads per_second rate, not a per-call unit', () => {
    expect(modelPriceParts({ billing: 'per_second', per_second: 2 })).toEqual({
      billing: 'per_second',
      amount: 2,
      from: false,
    });
  });

  it('reports "from" when an active tier is cheaper than the base price', () => {
    expect(
      modelPriceParts({ billing: 'per_call', unit: 10, tiers: [{ on: true, unit: 6 }] }),
    ).toEqual({ billing: 'per_call', amount: 6, from: true });
  });

  it('ignores disabled tiers and tiers that equal the base price', () => {
    // 关掉的档不是可用价格；与默认价相同的档不构成「起」。
    expect(
      modelPriceParts({
        billing: 'per_call',
        unit: 4,
        tiers: [{ on: false, unit: 1 }, { on: true, unit: 4 }],
      }),
    ).toEqual({ billing: 'per_call', amount: 4, from: false });
  });

  it('still says "from" when every tier is more expensive', () => {
    // 「起」= 至少这个价，最低档就是默认价，所以仍然准确；平台自己的
    // `priceLabel` 也是这么判的（`varies`），两边口径必须一致。
    expect(
      modelPriceParts({ billing: 'per_call', unit: 4, tiers: [{ on: true, unit: 16 }] }),
    ).toEqual({ billing: 'per_call', amount: 4, from: true });
  });

  it('has no single amount for token billing', () => {
    expect(modelPriceParts({ billing: 'token', token: { in: 1, out: 2 } })).toEqual({
      billing: 'token',
      amount: null,
      from: false,
    });
  });
});
