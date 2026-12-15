import { describe, expect, it } from 'vitest';
import { isFreshProfileForBundledWorkspace } from './appConfigService';

describe('isFreshProfileForBundledWorkspace', () => {
    it('纯新装（无工作区、无 Agent、无默认工作区）视为冷启动，交给引导页创建首位 Agent', () => {
        expect(isFreshProfileForBundledWorkspace([], { agents: [] })).toBe(true);
        expect(isFreshProfileForBundledWorkspace([], {})).toBe(true);
    });

    it('已有工作区时不再视为冷启动，保留内置 Mino 的修复/恢复路径', () => {
        expect(isFreshProfileForBundledWorkspace([{ path: '/w/a' }], { agents: [] })).toBe(false);
    });

    it('已有 Agent 时不再视为冷启动', () => {
        expect(isFreshProfileForBundledWorkspace([], {
            agents: [{ id: 'a1' }] as never,
        })).toBe(false);
    });

    it('已设置默认工作区时不再视为冷启动', () => {
        expect(isFreshProfileForBundledWorkspace([], {
            agents: [],
            defaultWorkspacePath: '/w/mino',
        })).toBe(false);
    });
});
