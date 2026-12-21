import { describe, expect, it } from 'vitest';
import { buildSkillOverrides } from './skill-listing';

describe('buildSkillOverrides', () => {
  it('keeps essential skills full and downgrades the rest to name-only', () => {
    expect(buildSkillOverrides({ essentialSkills: ['ops-pipeline', 'shuorenhua'] }, ['ops-pipeline', 'shuorenhua', 'ppt-master', 'gsap-core']))
      .toEqual({ 'ppt-master': 'name-only', 'gsap-core': 'name-only' });
  });

  it('returns undefined without a template manifest or an empty/non-array allowlist', () => {
    expect(buildSkillOverrides(null, ['a'])).toBeUndefined();
    expect(buildSkillOverrides({}, ['a'])).toBeUndefined();
    expect(buildSkillOverrides({ essentialSkills: [] }, ['a'])).toBeUndefined();
    expect(buildSkillOverrides({ essentialSkills: ['a'] }, ['a'])).toBeUndefined();
  });

  it('ignores non-string entries in the allowlist', () => {
    expect(buildSkillOverrides({ essentialSkills: ['a', 42] }, ['a', 'b'])).toEqual({ b: 'name-only' });
  });
});
