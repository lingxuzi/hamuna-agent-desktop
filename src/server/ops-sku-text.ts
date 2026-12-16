/**
 * SKU 文本资料拆解：把一份商品说明拆成「卖点」和「特性」。
 *
 * 复用 `runMiniAppAiComplete` 的一次性补全通道，而不是另写一套模型调用：
 * `tools: []` + `mcpServers: {}` + `maxTurns: 1` + `persistSession: false`
 * 那组安全参数只应有一份实现。这里只负责提示词、输出解析和边界校验。
 */
import { randomUUID } from 'node:crypto';

export interface SkuTextAnalysis {
  sellingPoints: string[];
  features: string[];
}

export const MAX_SKU_TEXT_CHARS = 50_000;
const MAX_SELLING_POINTS = 12;
const MAX_FEATURES = 20;
const MAX_POINT_CHARS = 120;

const SYSTEM_PROMPT =
  '你是电商商品资料整理助手。只输出 JSON，不要输出解释、Markdown 或代码块。';

export function buildSkuTextPrompt(text: string): string {
  return `请从下面的商品资料中拆解出卖点和特性。
- selling_points（卖点）：面向消费者的购买理由、使用收益、差异化优势，3-8 条，每条一句话，不超过 60 字。
- features（特性）：材质、规格、尺寸、参数、功能、配件等客观信息，3-10 条，每条一句话，不超过 60 字。
要求：只保留原文明确出现或可直接归纳的信息，不要编造；去重；用中文；只输出 JSON：
{"selling_points":["..."],"features":["..."]}

<商品资料>
${text}
</商品资料>`;
}

function cleanPoint(value: unknown): string {
  if (typeof value !== 'string') return '';
  return value
    .replace(/^[\s\-*•·\d.、)）]+/, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, MAX_POINT_CHARS);
}

function uniquePoints(value: unknown, limit: number): string[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of value) {
    const point = cleanPoint(item);
    if (!point || seen.has(point)) continue;
    seen.add(point);
    out.push(point);
    if (out.length >= limit) break;
  }
  return out;
}

function tryParseJson(raw: string): unknown {
  try {
    return JSON.parse(raw);
  } catch {
    return undefined;
  }
}

/**
 * 解析模型输出。模型偶尔会包一层 ```json 或前后带一句话，所以先按原文解析，
 * 再退到第一个 `{` 到最后一个 `}` 的片段；两种都失败就明确报错，不猜。
 */
export function parseSkuTextAnalysis(raw: string): SkuTextAnalysis {
  const trimmed = raw.trim();
  if (!trimmed) throw new Error('模型没有返回内容');
  const unfenced = trimmed
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  let parsed = tryParseJson(unfenced);
  if (parsed === undefined) {
    const start = unfenced.indexOf('{');
    const end = unfenced.lastIndexOf('}');
    if (start >= 0 && end > start) parsed = tryParseJson(unfenced.slice(start, end + 1));
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('模型返回的不是 JSON');
  }
  const record = parsed as Record<string, unknown>;
  const sellingPoints = uniquePoints(
    record.selling_points ?? record.sellingPoints ?? record['卖点'],
    MAX_SELLING_POINTS,
  );
  const features = uniquePoints(
    record.features ?? record['特性'],
    MAX_FEATURES,
  );
  if (sellingPoints.length === 0 && features.length === 0) {
    throw new Error('模型未返回卖点或特性');
  }
  return { sellingPoints, features };
}

export async function analyzeSkuText(text: string): Promise<SkuTextAnalysis> {
  const cleaned = text.trim();
  if (!cleaned) throw new Error('文本文件为空');
  if (cleaned.length > MAX_SKU_TEXT_CHARS) {
    throw new Error(`文本过长（超过 ${MAX_SKU_TEXT_CHARS} 字）`);
  }
  const { runMiniAppAiComplete } = await import('./miniapp-ai');
  const outcome = await runMiniAppAiComplete({
    appId: 'ops-sku-text',
    runId: randomUUID(),
    prompt: buildSkuTextPrompt(cleaned),
    systemPrompt: SYSTEM_PROMPT,
    timeoutMs: 60_000,
  });
  if (!outcome.ok) throw new Error(outcome.error?.message ?? 'AI 分析失败');
  const result = outcome.result as { text?: unknown } | undefined;
  const raw = typeof result?.text === 'string' ? result.text : '';
  return parseSkuTextAnalysis(raw);
}
