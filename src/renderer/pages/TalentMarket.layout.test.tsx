// TalentMarket.layout.test.tsx — 窄了必须上下排列，名册行必须读得下去。
//
// 回归：团队页（launcher 标签）以前用视口断点（@media max-width: 1280px）决定
// 要不要把「名册 + 定时任务时间轴」折成上下排列。视口宽度里含着全局侧栏
// （56–320px）—— 侧栏一展开、页面被挤窄，断点还没到，右栏照样横着摆，
// 名册的定位句被压成 0 宽，那行只剩「Mino · 在岗 · 开工」。
//
// 现在改成量这一页自己的宽度（见 TalentMarket.tsx::SIDE_BY_SIDE_MIN_WIDTH），
// 名册行内的退让（定位句换行、砍方向标签）也由同一个测量结果决定，
// 不再各看各的视口断点。
// 这里断言的是「量出来的宽度 → 挂了哪些 class」这条决策；
// CSS 那侧的行为（折成上下后整页一起滚、名册不塌成 0 高）由浏览器实测兜底。

import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import TalentMarket from './TalentMarket';

// 这些 mock 必须是稳定引用：组件的 useMemo 依赖 config.agents / projects / t，
// 每次渲染都换新引用会让读台账的 effect 反复重跑（无限循环）。
const { configMock, tMock } = vi.hoisted(() => ({
    configMock: {
        config: { agents: [{ id: 'agent-1', name: 'Mino', enabled: true }] },
        providers: [],
        projects: [{
            id: 'project-1',
            agentId: 'agent-1',
            name: 'Mino 的工作区',
            displayName: 'Mino',
            path: '/tmp/mino',
        }],
        isLoading: false,
    },
    tMock: (key: string) => key,
}));

vi.mock('react-i18next', () => ({
    useTranslation: () => ({ t: tMock, i18n: { language: 'zh-CN' } }),
}));

vi.mock('@/hooks/useConfig', () => ({
    useConfig: () => configMock,
}));

vi.mock('@/components/ops/useOpsState', () => ({
    readOpsState: vi.fn(async () => ({ directions: [] })),
}));

vi.mock('@/api/cronTaskClient', () => ({
    getAllCronTasks: vi.fn(async () => []),
    getCronRuns: vi.fn(async () => []),
}));

vi.mock('@/hooks/useAddWorkspace', () => ({
    useAddWorkspace: () => ({
        addWorkspace: vi.fn(),
        pathDialogProps: null,
        createFromTemplate: vi.fn(),
    }),
}));

/** 页面有多宽（内容盒宽度；测试里 padding 算 0）。 */
let pageWidth = 1400;

beforeEach(() => {
    pageWidth = 1400;
    // jsdom 不做布局，clientWidth 恒为 0 —— 换成可控值。
    Object.defineProperty(Element.prototype, 'clientWidth', {
        configurable: true,
        get() { return pageWidth; },
    });
});

afterEach(() => {
    delete (Element.prototype as unknown as Record<string, unknown>).clientWidth;
});

function renderLayout() {
    const { container } = render(
        <TalentMarket isActive={true} onLaunchProject={vi.fn()} />,
    );
    const layout = container.querySelector('.talent-layout');
    expect(layout).not.toBeNull();
    return layout as HTMLElement;
}

/** 名册一行的固定格 + 方向标签(≤30%) 之外留给定位句的宽度够不够。 */
function classesAt(contentWidth: number) {
    pageWidth = contentWidth;
    const layout = renderLayout();
    return {
        stacked: layout.classList.contains('talent-layout-stacked'),
        compact: layout.classList.contains('talent-rows-compact'),
        tight: layout.classList.contains('talent-rows-tight'),
    };
}

describe('团队页两栏拆分', () => {
    it('页面不够宽就上下排列（名册在上、时间轴在下）', () => {
        expect(classesAt(1000).stacked).toBe(true);
    });

    it('页面够宽就左右排列', () => {
        expect(classesAt(1400).stacked).toBe(false);
    });

    it('门槛就在 1106：1105 折、1106 不折', () => {
        expect(classesAt(1105).stacked).toBe(true);
        expect(classesAt(1106).stacked).toBe(false);
    });
});

describe('名册一行的退让顺序', () => {
    it('定位句在主线上放不下就换到下一行', () => {
        // 1435：左右排列，名册那栏 1099 —— 定位句挤不掉标签就不留在主线。
        expect(classesAt(1435).compact).toBe(true);
        // 1436：名册那栏 1100，定位句留得住。
        expect(classesAt(1436).compact).toBe(false);
    });

    it('标签放不下就砍标签（定位句照旧换行）', () => {
        const narrow = classesAt(742);
        expect(narrow.tight).toBe(true);
        expect(narrow.compact).toBe(true);
        // 743：标签刚好塞得下。
        expect(classesAt(743).tight).toBe(false);
    });

    it('上下排列时名册拿到整块内容，标签留得住', () => {
        const stacked = classesAt(1000);
        expect(stacked.stacked).toBe(true);
        expect(stacked.tight).toBe(false);
    });
});
