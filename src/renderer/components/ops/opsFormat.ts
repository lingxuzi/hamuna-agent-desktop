// 运营视图的数值格式化。
//
// 只做「数据 → 可读字符串」，不做文案：标签一律由调用方从 i18n 取。
// 所有函数收 `locale`，不读全局状态 —— 语言切换后不必重挂整个面板。

import type { SocialPlatformId } from '../../../shared/socialPlatforms';
import type { OpsContentForm, OpsContentType } from '../../../shared/ops';
import type { OpsMetric } from '../../../shared/ops-derive';

/** 一个指标拆成「数值 + 单位」两段：Hero 里数值走衬线大字，单位小一号跟在后面。 */
export interface OpsMetricParts {
  text: string;
  unit: string;
}

/** 千分位，用于榜单里的精确播放量。 */
export function formatInteger(value: number, locale: string): string {
  return new Intl.NumberFormat(locale).format(value);
}

/**
 * 坐标轴刻度：一律千分位原值。
 *
 * 不用 compact：这根轴的三个刻度是「峰值长什么样」的量级参照，`4.1万`
 * 和下面峰值标签的 `41,208` 是同一个数却长得不一样，读者得先在脑子里
 * 换算一次才敢比。过万的刻度也就多两位数字，40px 的轴宽装得下。
 */
export function formatTick(value: number, locale: string): string {
  return formatInteger(Math.round(value), locale);
}

export function formatMetric(metric: OpsMetric, locale: string): OpsMetricParts {
  if (metric.value === null) return { text: '—', unit: '' };
  if (metric.unit === 'percent') {
    return { text: String(Math.round(metric.value * 100)), unit: '%' };
  }
  // 精确值走千分位：复盘的总播放是五位数，「102053」一位一位数会读错，
  // 缩写成「10.2万」又把「到底多少」藏掉了。千分位两者都不丢。
  return { text: formatInteger(metric.value, locale), unit: '' };
}

/**
 * 热度：没有可比参考时是 `—` 而不是 0。
 *
 * 用千分位而不是 compact：热度是榜单里的排名量，同列上下对比时要能一位
 * 一位地读（8,412 vs 6,230）；compact 的「8412」不带分隔符，四位数一多就
 * 读不成数。中文 compact 还会在万位以上给「1.2万」，同一列里两种形态并排。
 */
export function formatHotness(value: number | null, locale: string): string {
  return value === null ? '—' : formatInteger(value, locale);
}

/**
 * 体裁 slug → 人话。文案在 chat.json `ops.form.topic.genre.<slug>`，
 * 词表本身在 `OPS_CONTENT_TYPES`（TS / Rust / CLI 三处同源，别在这里另立一份）。
 */
export function contentTypeLabel(
  t: (key: string) => string,
  slug: OpsContentType,
): string {
  return t(`ops.form.topic.genreSlugs.${slug}`);
}

/** 平台显示名。复用设置页已有的平台表，不另开一份平台文案。 */
export function platformLabel(
  t: (key: string, options?: Record<string, unknown>) => string,
  platform: SocialPlatformId | null | undefined,
): string {
  if (!platform) return '';
  return t(`accounts.platform.${platform}`, { ns: 'settings' });
}

/**
 * 成品形态的短标签。列表行上的徽章用——要能一眼认出「这轮做的是什么」，
 * 但不能长到把标题挤没。
 */
export function formLabel(
  t: (key: string, options?: Record<string, unknown>) => string,
  form: OpsContentForm | null | undefined,
): string {
  if (!form) return '';
  return t(`ops.form.kind.${form}`);
}

/**
 * 小红书的指标叫法不同：曝光叫「曝光数」，观看叫「观看」—— 不叫播放。
 * 文案里凡是要说「播放 / 曝光」的地方都过这两个 helper，别硬编码词。
 */
const isXiaohongshu = (platform: SocialPlatformId | null | undefined) =>
  platform === 'xiaohongshu';

export function viewsWord(
  t: (key: string, options?: Record<string, unknown>) => string,
  platform: SocialPlatformId | null | undefined,
): string {
  return t(isXiaohongshu(platform) ? 'ops.term.viewsXhs' : 'ops.term.views');
}

export function impressionsWord(
  t: (key: string, options?: Record<string, unknown>) => string,
  platform: SocialPlatformId | null | undefined,
): string {
  return t(isXiaohongshu(platform) ? 'ops.term.impressionsXhs' : 'ops.term.impressions');
}

/** `2026-11-14` 或 ISO → `11/14`。 */
export function shortDate(iso: string, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(locale, { month: 'numeric', day: 'numeric' }).format(d);
}

/** `2026-11-14` → `2026-12-07`。账号卡「上次确认」用完整日期：
    那一行只出现一次，省掉年份换不来任何东西，反而让人猜是哪一年。

    **分隔符固定是 `-`，不交给 locale。** `Intl.DateTimeFormat` 在 zh-CN 下
    给 `2026/12/07`、en-US 下给 `12/07/2026` —— 同一句话换语言后日期还在原位
    换了个形状，而这一行和右侧「去登录」按钮挤在同一行，宽度一变按钮就抖。
    年月日的顺序与分隔符都由这里定，locale 只负责数字形态。 */
export function fullDate(iso: string, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const parts = new Intl.DateTimeFormat(locale, {
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(d);
  const pick = (type: Intl.DateTimeFormatPartTypes) =>
    parts.find((p) => p.type === type)?.value ?? '';
  return `${pick('year')}-${pick('month')}-${pick('day')}`;
}

/** `2026-11-14` 或 ISO → 星期几（短）。 */
export function weekdayShort(iso: string, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(locale, { weekday: 'short' }).format(d);
}

/** `2026-11-14T20:00` → `20:00`。排期列表的副文本用。 */
export function clockTime(iso: string, locale: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hour12: false }).format(d);
}
