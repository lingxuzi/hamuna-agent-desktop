// Agent Dock 的「昵称 + 头像」派生。
//
// 子 agent 在 SDK 里只有 agentType / description / tool_use_id，没有面向用户的
// 名字和头像。这里用 tool_use_id 做稳定 hash，从固定池里派生一个昵称、emoji
// 头像和色调：同一子 agent 重渲染不会换脸，不同并行子 agent 一眼能区分。
// 不引入后端字段，也不依赖随机数（随机数会让每次 commit 都改名）。

export interface AgentAvatarSpec {
  emoji: string;
  /** 预拼好的 Tailwind token 类：底色/文字/描边都从主题变量取，不写死颜色 */
  toneClass: string;
}

export interface AgentIdentity {
  name: string;
  avatar: AgentAvatarSpec;
}

const NAME_PREFIXES = [
  '机灵', '闪电', '沉稳', '好奇', '可靠', '迅捷',
  '安静', '活泼', '专注', '细心', '机智', '热情',
] as const;

const CREATURES = [
  { emoji: '🦊', name: '小狐' },
  { emoji: '🐳', name: '小鲸' },
  { emoji: '🦉', name: '小鸮' },
  { emoji: '🐝', name: '小蜂' },
  { emoji: '🐼', name: '小团' },
  { emoji: '🐙', name: '小章' },
  { emoji: '🦌', name: '小鹿' },
  { emoji: '🐧', name: '小企' },
  { emoji: '🐱', name: '小喵' },
  { emoji: '🦁', name: '小狮' },
  { emoji: '🐰', name: '小兔' },
  { emoji: '🦄', name: '小角' },
] as const;

export const AGENT_TONE_CLASSES = [
  'bg-[var(--accent)]/12 text-[var(--accent)] ring-[var(--accent)]/25',
  'bg-[var(--accent-cool)]/12 text-[var(--accent-cool)] ring-[var(--accent-cool)]/25',
  'bg-[var(--accent-warm)]/12 text-[var(--accent-warm)] ring-[var(--accent-warm)]/25',
  'bg-[var(--success)]/12 text-[var(--success)] ring-[var(--success)]/25',
] as const;

/** FNV-1a 32-bit：同一 id 永远得到同一结果，跨会话一致。 */
function hashString(value: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < value.length; i++) {
    hash ^= value.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

export function deriveAgentIdentity(id: string, agentType: string): AgentIdentity {
  // 空 id 的情况只出现在测试/异常数据里，用 agentType 兜底保持稳定。
  const hash = hashString(id || agentType || 'agent');
  const prefix = NAME_PREFIXES[hash % NAME_PREFIXES.length];
  const creature = CREATURES[(hash >>> 8) % CREATURES.length];
  return {
    name: `${prefix}${creature.name}`,
    avatar: {
      emoji: creature.emoji,
      toneClass: AGENT_TONE_CLASSES[(hash >>> 16) % AGENT_TONE_CLASSES.length],
    },
  };
}
