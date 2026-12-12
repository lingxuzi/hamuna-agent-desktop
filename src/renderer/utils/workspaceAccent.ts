/**
 * 工作区徽标的底色：从产品已有的三个深色强调色里按 id 稳定取一个。
 *
 * 必须是「白字能读」的深色 —— 所以不用 `--accent-primary`（#7b8f6b 上白字只有
 * 3.5:1）。设计稿用的是同族更深的一档，这里用主题里现成的三个 token 代替，
 * 不新增色值。
 */
const WORKSPACE_ACCENTS = [
  'var(--button-primary-bg)',
  'var(--accent-cool)',
  'var(--ink)',
] as const;

export function workspaceAccent(id: string): string {
  let hash = 0;
  for (let i = 0; i < id.length; i += 1) {
    hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
  }
  return WORKSPACE_ACCENTS[hash % WORKSPACE_ACCENTS.length];
}

/** 徽标里那个字：显示名首字，与设计稿的「一个字母」一致。 */
export function workspaceInitial(name: string): string {
  return name.trim().slice(0, 1).toUpperCase() || '·';
}
