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
import { afterEach, describe, expect, it, vi } from 'vitest';

import { createVideoSubmitQueue, generateInputError, generateParamError, mergeRecent, resolveAssetUrl } from './video-canvas';
import type { VideoCanvasCreateResult } from './video-canvas';
import type { VideoCanvasAsset, VideoCanvasTask } from '../shared/videoCanvasMedia';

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

/**
 * 平台 `storage.local.base_url` 默认是空串，作品地址只给相对路径
 * `/files/<key>`。相对路径在 Tauri WebView 里会按应用自己的 origin 解析，
 * 图片和「打开」都会失败 —— 真机表现是「最近作品一片空白」，控制台里没有任何
 * 报错指向这里。补齐必须发生在 sidecar 这一层，下游才拿得到公网地址。
 */
describe('resolveAssetUrl', () => {
  it('turns the platform relative path into a public absolute URL', () => {
    expect(resolveAssetUrl('/files/u1/a.mp4', 'https://drama.example.com')).toBe(
      'https://drama.example.com/files/u1/a.mp4',
    );
  });

  it('leaves signed / CDN absolute URLs untouched', () => {
    const signed =
      'https://bucket.r2.example.com/a.mp4?X-Amz-Signature=abc&X-Amz-Expires=3600';
    expect(resolveAssetUrl(signed, 'https://drama.example.com')).toBe(signed);
  });

  it('resolves protocol-relative URLs against the site scheme', () => {
    expect(resolveAssetUrl('//cdn.example.com/a.png', 'https://drama.example.com')).toBe(
      'https://cdn.example.com/a.png',
    );
  });

  it('passes the raw value through when the site root is unknown', () => {
    // 地址未知时至少不要把值改成另一个坏形状；读接口本身会在更早的地方报错。
    expect(resolveAssetUrl('/files/u1/a.mp4', null)).toBe('/files/u1/a.mp4');
  });
});

/**
 * 生成请求的闸门。
 *
 * 这一层存在的理由：平台对这些组合的拒绝是**泛化的** —— 传错 kind 或拿路径当
 * 参考图 id，回的都是「参考素材不存在」或 500，读起来像模型不支持多图。用户在
 * 那里会放弃能力，而不是修正参数。所以每条非法组合都要在发请求之前，以能照着
 * 修的文字退回来。
 */
describe('generateParamError', () => {
  // 2026-12-20 实战：Agent 传 --param ratio=9:16，模型认的是 aspect_ratio。
  // 平台静默丢弃未知参数 → 7 段视频全按默认 16:9 出成横屏，积分照扣。
  const model = {
    key: 'agnes-video-2.5-flash',
    capabilities: {
      params: {
        aspect_ratio: {
          type: 'enum' as const,
          open: true,
          options: ['16:9', '9:16'],
          default: '16:9',
        },
        duration: { type: 'number' as const, open: true, default: 12, min: 5, max: 12 },
        generate_audio: { type: 'boolean' as const, open: false, default: false },
        count: { type: 'enum' as const, open: false, options: [1], default: 1 },
      },
    },
  };

  it('accepts valid params and no params at all', () => {
    expect(generateParamError({ aspect_ratio: '9:16', duration: 8 }, model)).toBeNull();
    expect(generateParamError({}, model)).toBeNull();
  });

  it('rejects an unknown key and names the usable parameters', () => {
    const error = generateParamError({ ratio: '9:16' }, model);
    expect(error).toContain('ratio');
    expect(error).toContain('aspect_ratio');
    expect(error).toContain('9:16');
  });

  it('rejects open:false parameters instead of letting the platform drop them', () => {
    expect(generateParamError({ generate_audio: true }, model)).toContain('generate_audio');
    expect(generateParamError({ count: 1 }, model)).toContain('count');
  });

  it('rejects enum values outside the declared options', () => {
    expect(generateParamError({ aspect_ratio: '2:1' }, model)).toContain('16:9 / 9:16');
  });

  it('checks number type and range', () => {
    expect(generateParamError({ duration: '8' }, model)).toContain('数字');
    expect(generateParamError({ duration: 3 }, model)).toContain('下限 5');
    expect(generateParamError({ duration: 20 }, model)).toContain('上限 12');
  });

  it('rejects params when the model declares none or is unknown', () => {
    expect(generateParamError({ aspect_ratio: '9:16' }, { key: 'plain', capabilities: {} }))
      .toContain('没有可调参数');
    expect(generateParamError({ aspect_ratio: '9:16' }, undefined)).toBeNull();
  });
});

describe('generateInputError', () => {
  const base = { kind: 'image', op: 't2i', prompt: '一只猫', images: [], paramKeys: [] };

  it('accepts the four advertised combinations', () => {
    expect(generateInputError(base)).toBeNull();
    expect(generateInputError({
      ...base, op: 'i2i', images: [1], prompt: '图 1：产品形状与材质参照，放在木桌上',
    })).toBeNull();
    expect(generateInputError({ ...base, kind: 'video', op: 't2v' })).toBeNull();
    expect(generateInputError({
      ...base, kind: 'video', op: 'omni', images: [1, 2],
      prompt: '图 1：产品形状参照；图 2：场景氛围参照。把图 1 放进图 2 的营地。',
    })).toBeNull();
  });

  it('rejects an unknown kind and an op that belongs to the other kind', () => {
    expect(generateInputError({ ...base, kind: 'audio' })).toContain('image 或 video');
    // t2i 是 image 的 op，拿去做 video 必须拦 —— 否则平台按默认 op 跑了
    // 一个用户没要的生成，积分照扣。
    expect(generateInputError({ ...base, kind: 'video', op: 't2i' })).toContain('t2v');
  });

  it('requires a prompt', () => {
    expect(generateInputError({ ...base, prompt: '  \n ' })).toContain('提示词');
  });

  it('requires a reference image for the image-driven ops', () => {
    for (const [kind, op] of [['image', 'i2i'], ['video', 'i2v'], ['video', 'omni']]) {
      expect(generateInputError({ ...base, kind, op })).toContain(op);
    }
  });

  it('accepts only positive integer ids as reference images', () => {
    expect(generateInputError({ ...base, op: 'i2i', images: ['12'] })).toContain('数字 id');
    expect(generateInputError({ ...base, op: 'i2i', images: [0] })).toContain('数字 id');
    expect(generateInputError({ ...base, op: 'i2i', images: [1.5] })).toContain('数字 id');
  });

  it('reserves the keys the CLI owns so a --param cannot clobber them', () => {
    for (const key of ['prompt', 'op', 'images']) {
      expect(generateInputError({ ...base, paramKeys: [key] })).toContain(key);
    }
  });

  /** 资产参考规范是全局硬闸：编号与 `--image` 顺序错位时平台不报错，只会用错图。 */
  it('rejects a passed image the prompt never labels', () => {
    const error = generateInputError({ ...base, op: 'i2i', images: [1] });
    expect(error).toContain('第 1 张参考图');
    expect(error).toContain('图 N：角色');
  });

  it('rejects a skipped number when several images are passed', () => {
    const error = generateInputError({
      ...base, op: 'i2i', images: [1, 2], prompt: '图 1：产品形状参照',
    });
    expect(error).toContain('第 2 张参考图');
  });

  it('rejects a prompt that references an image that was not passed', () => {
    const error = generateInputError({
      ...base, op: 'i2i', images: [1], prompt: '图 1：产品；图 2：场景',
    });
    expect(error).toContain('不存在的图 2');
  });

  it('rejects a prose mention without a role label', () => {
    const error = generateInputError({
      ...base, op: 'i2i', images: [1], prompt: '把图 1 的产品放在木桌上',
    });
    expect(error).toContain('图 1：');
  });

  it('rejects a prompt that references images when none were passed', () => {
    const error = generateInputError({ ...base, prompt: '参考图 1：产品正面' });
    expect(error).toContain('没有用 --image 传入');
  });

  it('accepts both colon widths and a missing space', () => {
    expect(generateInputError({
      ...base, op: 'i2i', images: [1], prompt: '图1:产品正面',
    })).toBeNull();
    expect(generateInputError({
      ...base, op: 'i2i', images: [1], prompt: '图 1：产品正面',
    })).toBeNull();
  });
});
describe('createVideoSubmitQueue', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  function task(id: number, kind: VideoCanvasTask['kind'], status: VideoCanvasTask['status'] = 'running'): VideoCanvasTask {
    return {
      id, taskRef: `t${id}`, kind, modelId: 'm', status,
      progress: null, credits: 0, createdAt: '2026-12-30T00:00:00Z',
    };
  }
  function created(id: number): VideoCanvasCreateResult {
    return {
      modelId: 'm',
      idempotencyKey: `k${id}`,
      tasks: [{ id, status: 'pending', credits: 1 }],
      failures: [],
    };
  }

  it('名额空闲时立即提交并返回任务', async () => {
    vi.useFakeTimers();
    const queue = createVideoSubmitQueue({ listActive: async () => [], pollMs: 1000 });
    const { ticket } = queue.enqueue(async () => created(11));
    await queue.pump();
    expect(queue.status(ticket)).toMatchObject({ state: 'done', result: { tasks: [{ id: 11 }] } });
  });

  it('2 个视频在跑时排队不提交，返回位置与在跑任务 id', async () => {
    vi.useFakeTimers();
    const queue = createVideoSubmitQueue({
      listActive: async () => [task(1, 'video'), task(2, 'video')],
      pollMs: 1000,
    });
    let submitted = 0;
    const { ticket } = queue.enqueue(async () => { submitted += 1; return created(11); });
    await queue.pump();
    expect(submitted).toBe(0);
    const st = queue.status(ticket);
    expect(st.state).toBe('waiting');
    expect(st.position).toBe(1);
    expect(st.runningTaskIds).toEqual([1, 2]);
  });

  it('空出名额后自动提交', async () => {
    vi.useFakeTimers();
    let active = [task(1, 'video'), task(2, 'video')];
    const queue = createVideoSubmitQueue({ listActive: async () => active, pollMs: 1000 });
    const { ticket } = queue.enqueue(async () => created(11));
    await queue.pump();
    expect(queue.status(ticket).state).toBe('waiting');
    active = [task(1, 'video')];
    await queue.pump();
    expect(queue.status(ticket)).toMatchObject({ state: 'done', result: { tasks: [{ id: 11 }] } });
  });

  it('按 FIFO 排队，且一轮只提交一个（防平台 active 列表延迟导致超发）', async () => {
    vi.useFakeTimers();
    const queue = createVideoSubmitQueue({ listActive: async () => [], pollMs: 1000 });
    const order: number[] = [];
    const first = queue.enqueue(async () => { order.push(1); return created(1); });
    const second = queue.enqueue(async () => { order.push(2); return created(2); });
    expect(second.position).toBe(2);
    await queue.pump();
    expect(order).toEqual([1]);
    await queue.pump();
    expect(order).toEqual([1, 2]);
    expect(queue.status(first.ticket).state).toBe('done');
    expect(queue.status(second.ticket).state).toBe('done');
  });

  it('图片任务不占视频并发名额', async () => {
    vi.useFakeTimers();
    const queue = createVideoSubmitQueue({
      listActive: async () => [task(1, 'image'), task(2, 'image'), task(3, 'image')],
      pollMs: 1000,
    });
    const { ticket } = queue.enqueue(async () => created(11));
    await queue.pump();
    expect(queue.status(ticket).state).toBe('done');
  });

  it('查不到进行中任务时排队项失败、不提交', async () => {
    vi.useFakeTimers();
    const queue = createVideoSubmitQueue({
      listActive: async () => { throw new Error('platform down'); },
      pollMs: 1000,
    });
    let submitted = 0;
    const { ticket } = queue.enqueue(async () => { submitted += 1; return created(11); });
    await queue.pump();
    expect(submitted).toBe(0);
    const st = queue.status(ticket);
    expect(st.state).toBe('failed');
    expect(st.error).toContain('platform down');
  });

  it('取消排队后不会再提交；未知票据返回 expired', async () => {
    vi.useFakeTimers();
    const queue = createVideoSubmitQueue({
      listActive: async () => [task(1, 'video'), task(2, 'video')],
      pollMs: 1000,
    });
    let submitted = 0;
    const { ticket } = queue.enqueue(async () => { submitted += 1; return created(11); });
    expect(queue.cancel(ticket)).toBe(true);
    expect(queue.status(ticket).state).toBe('cancelled');
    await queue.pump();
    expect(submitted).toBe(0);
    expect(queue.status('nope').state).toBe('expired');
  });
});
