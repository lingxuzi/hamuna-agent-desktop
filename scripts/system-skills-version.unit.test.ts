import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = process.cwd();

/**
 * Rust 写 `~/.hamuna/.system-skills-version`，Node 用 TS 常量比对
 * （`assertOfficialSystemSkillExposed`）。只一边 bump 会让所有 managed
 * workflow 派发整批被拒（2026-12-28 d34214ec 只改了 Rust 152→153，TS 停在 152，
 * Memory Auto-Update 每次派发被拒 → 每 30 分钟反复唤醒候选会话）。
 *
 * Rust 侧有同款断言，但它依赖 cargo test 才会跑；这条在同池 unit 里即时反馈。
 */
describe('SYSTEM_SKILLS_VERSION 两侧一致性', () => {
  it('src/shared/systemSkills.ts 与 src-tauri/src/commands.rs 数值相同', () => {
    const ts = readFileSync(resolve(ROOT, 'src/shared/systemSkills.ts'), 'utf8');
    const rs = readFileSync(resolve(ROOT, 'src-tauri/src/commands.rs'), 'utf8');

    const tsVersion = ts.match(/export const SYSTEM_SKILLS_VERSION = '(\d+)'/)?.[1];
    const rsVersion = rs.match(/const SYSTEM_SKILLS_VERSION: &str = "(\d+)"/)?.[1];

    expect(tsVersion).toBeTruthy();
    expect(rsVersion).toBeTruthy();
    expect(tsVersion).toBe(rsVersion);
  });
});
