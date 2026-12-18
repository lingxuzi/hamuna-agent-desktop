/**
 * video-canvas 模型清单的契约 + 价格文案的取数逻辑。
 *
 * 为什么单独一个文件：这份形状被三个人读 —— Sidecar 透传（`src/server/video-canvas.ts`）、
 * 设置页模型选择器、以及价格文案的单测。以前服务端和 renderer 各自只声明了
 * `{ key, label }`，平台下发的 `hint` / `pricing` 被静默丢掉，界面就拿不到「这个模型
 * 擅长什么、一次扣多少积分」——用户在设置页选模型时只能看名字猜。
 *
 * 字段用平台原始形状（snake_case）。这里刻意不做 camelCase 映射：透传层不加工，
 * 多一层改名只会制造「平台改了字段名，我们这边静默变空」的第二处故障点。
 */

/** 平台定价。`cost`（内部成本）已被平台在面向画布的接口里剥掉，这里也不该出现。 */
export interface VideoCanvasModelPricing {
  /** 计费方式。缺失说明平台没配价格，界面按「未标价」处理。 */
  billing?: 'per_call' | 'per_second' | 'token';
  /** per_call：积分 / 次 */
  unit?: number;
  /** per_second：积分 / 秒 */
  per_second?: number;
  /** token：积分 / 百万 Token */
  token?: { in?: number; out?: number };
  /**
   * 规格价：满足 `when` 里的全部条件时覆盖默认价，条件最多的一条胜出。
   * 界面只需要知道「有没有更便宜/更高的档」和最低档多少，`when` 不展示 ——
   * 把每个规格拆给用户读是一张参数表，不是模型选择器该干的事。
   */
  tiers?: { on?: boolean; unit?: number }[];
}

/** 参考素材的一种：是否接收、最多几个、单个最大多少 MB。 */
export interface VideoCanvasRefSpec {
  on?: boolean;
  /** 一次任务能带几个这种素材（参考图上限即 `refs.image.max`）。 */
  max?: number;
  /** 单个文件最大 MB。 */
  max_mb?: number;
}

/** 生成参数的一项（平台 `capabilities.params.<name>`）。 */
export interface VideoCanvasParamField {
  type?: 'enum' | 'number' | 'boolean';
  label?: string;
  /** 只接受 `true`；`false` 不在面板出现，传了也按 default 走。 */
  open?: boolean;
  /** enum 可选值。 */
  options?: unknown[];
  default?: unknown;
  /** number 参数的最小值。 */
  min?: number;
  /** number 参数的最大值。 */
  max?: number;
  unit?: string;
}

/** GET /api/v1/models 的一项（只列界面 / Agent 用到的字段，其余透传）。 */
export interface VideoCanvasModel {
  key: string;
  label?: string;
  /** 平台写的一句话说明，如「支持文生、图生与全能参考，时长可调」。 */
  hint?: string;
  pricing?: VideoCanvasModelPricing;
  capabilities?: {
    ops?: string[];
    prompt?: { max_length?: number };
    prompt_format?: string;
    /** 参考素材能力：`on` 开关、`max` 数量上限（能收几张）、`max_mb` 单个大小上限。 */
    refs?: {
      image?: VideoCanvasRefSpec;
      video?: VideoCanvasRefSpec;
      audio?: VideoCanvasRefSpec;
    };
    /**
     * 参数清单；只有 `open: true` 的会被接受，`open: false` 的传了静默取默认。
     * number 参数（如 `duration`）的 `min` / `max` 是平台配置的合法区间，分镜时长必须落在其中。
     */
    params?: Record<string, VideoCanvasParamField>;
  };
}

/** 价格拆成可翻译的三段：计费方式 + 最低单价 + 是否有更便宜的规格价。 */
export interface ModelPriceParts {
  billing: 'per_call' | 'per_second' | 'token';
  /** 最低单价（积分）。按 Token 计费没有单一单价，为 null。 */
  amount: number | null;
  /** 规格价与默认价不同 → 文案要带「起」，否则用户以为所有规格都这个价。 */
  from: boolean;
}

/**
 * 价格 → 可翻译的结构。
 *
 * 只做取数，不拼字符串：单位（次 / 秒 / 百万 Token）在三种语言里的词序不同，
 * 拼死的字符串翻译不了。文案在调用方按 `billing` 选 i18n key。
 *
 * 返回 null = 平台没配价格，界面不显示价格标签（不是显示 0 积分 —— 0 会让用户
 * 以为免费）。
 */
export function modelPriceParts(
  pricing: VideoCanvasModelPricing | null | undefined,
): ModelPriceParts | null {
  const billing = pricing?.billing;
  if (!billing) return null;
  if (billing === 'token') return { billing, amount: null, from: false };

  const base = billing === 'per_second' ? pricing?.per_second ?? 0 : pricing?.unit ?? 0;
  const tiers = (pricing?.tiers ?? [])
    .filter((tier) => tier.on)
    .map((tier) => tier.unit ?? 0);

  return {
    billing,
    // 空数组时 Math.min 返回 base —— 没有规格价就是默认价。
    amount: Math.min(base, ...tiers),
    from: tiers.some((unit) => unit !== base),
  };
}
