import { describe, expect, it } from 'vitest';

import { parseSkuTextAnalysis } from './ops-sku-text';

describe('parseSkuTextAnalysis', () => {
  it('解析标准 JSON，并去掉列表符号、去重、截断上限', () => {
    const result = parseSkuTextAnalysis(
      JSON.stringify({
        selling_points: ['- 轻便易折叠', '1. 轻便易折叠', '承重 50kg'],
        features: ['* 材质：胡桃木', '尺寸 120×60'],
      }),
    );
    expect(result).toEqual({
      sellingPoints: ['轻便易折叠', '承重 50kg'],
      features: ['材质：胡桃木', '尺寸 120×60'],
    });
  });

  it('接受 ```json 代码块和前后说明文字', () => {
    const raw = '结果如下：\n```json\n{"sellingPoints":["省空间"],"features":["可折叠"]}\n```\n以上。';
    expect(parseSkuTextAnalysis(raw)).toEqual({
      sellingPoints: ['省空间'],
      features: ['可折叠'],
    });
  });

  it('兼容中文键名', () => {
    const raw = '{"卖点":["好收纳"],"特性":["桌面 120cm"]}';
    expect(parseSkuTextAnalysis(raw)).toEqual({
      sellingPoints: ['好收纳'],
      features: ['桌面 120cm'],
    });
  });

  it('空输出、非 JSON、无有效条目都报错', () => {
    expect(() => parseSkuTextAnalysis('')).toThrow('没有返回内容');
    expect(() => parseSkuTextAnalysis('我不知道')).toThrow('不是 JSON');
    expect(() => parseSkuTextAnalysis('{"selling_points":[],"features":[]}')).toThrow('未返回卖点或特性');
  });

  it('单条超过 120 字截断', () => {
    const result = parseSkuTextAnalysis(
      JSON.stringify({ selling_points: ['卖'.repeat(200)], features: [] }),
    );
    expect(result.sellingPoints[0]).toHaveLength(120);
  });
});
