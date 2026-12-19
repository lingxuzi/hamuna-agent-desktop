// 把 subagent 嵌套工具调用压成一句「正在干什么」。
//
// 输入来自 SDK 的 SubagentToolCall（name + input/parsedInput）。不同工具字段
// 不一样，这里只挑最能代表意图的字段；读不到就退回空字符串，UI 只显示工具名，
// 不猜测也不拼接原始 JSON（原始 JSON 在只读详情里没有可读性）。

const SUMMARY_KEYS = [
  'description',
  'prompt',
  'query',
  'pattern',
  'file_path',
  'notebook_path',
  'path',
  'command',
  'skill',
  'url',
  'content',
] as const;

export function summarizeToolInput(input: unknown): string {
  if (!input || typeof input !== 'object') return '';
  const record = input as Record<string, unknown>;
  for (const key of SUMMARY_KEYS) {
    const value = record[key];
    if (typeof value === 'string' && value.trim()) {
      const singleLine = value.replace(/\s+/g, ' ').trim();
      return singleLine.length > 72 ? `${singleLine.slice(0, 71)}…` : singleLine;
    }
  }
  return '';
}
