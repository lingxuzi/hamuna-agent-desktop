// 模板工作区的 skill 列表瘦身（2026-12-21）。
//
// SDK 默认把工作区 .claude/skills/ 下所有 skill 的 description 塞进系统提示
// （受 skillListingBudgetFraction 默认 1% 截断，但 512K 窗口仍约 5K 字符/轮）。
// 模板工作区（sino）只把模板必需的技能设成完整 description，其余（用户级
// 同步进来的 symlink 等）设成 name-only：名字仍可发现、可按名调用，只是不占描述。
// 名单来自工作区 `.hamuna-template.json::essentialSkills`，模板自身声明，不在这写死。

export type SkillOverride = 'on' | 'name-only' | 'user-invocable-only' | 'off';

export interface TemplateManifestLike {
  essentialSkills?: unknown;
}

export function buildSkillOverrides(
  manifest: TemplateManifestLike | null | undefined,
  availableSkillNames: readonly string[],
): Record<string, SkillOverride> | undefined {
  if (!manifest || !Array.isArray(manifest.essentialSkills)) return undefined;
  const essential = new Set(manifest.essentialSkills.filter((x): x is string => typeof x === 'string'));
  // 名单为空视为没配置，避免把整个工作区的 skill 都降成 name-only。
  if (essential.size === 0) return undefined;
  const overrides: Record<string, SkillOverride> = {};
  for (const name of availableSkillNames) {
    if (!essential.has(name)) overrides[name] = 'name-only';
  }
  return Object.keys(overrides).length > 0 ? overrides : undefined;
}
