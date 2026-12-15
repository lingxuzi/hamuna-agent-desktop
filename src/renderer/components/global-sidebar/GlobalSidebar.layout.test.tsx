import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('@/components/Toast', () => ({
  useToast: () => ({ success: vi.fn(), error: vi.fn(), warning: vi.fn(), info: vi.fn() }),
}));
// The workspace tree pulls in the config/workspace-action hooks; this file
// only asserts the toggle's own geometry.
vi.mock('./SidebarWorkspaceTree', () => ({
  SidebarWorkspaceTree: () => <div data-testid="workspace-tree" />,
}));

import { i18n } from '@/i18n';
import {
  GLOBAL_SIDEBAR_MACOS_TOGGLE_INSET,
  GLOBAL_SIDEBAR_TOGGLE_INSET,
} from '@/utils/globalSidebarPreference';
import GlobalSidebar from './GlobalSidebar';

function renderSidebar() {
  return render(
    <GlobalSidebar
      expanded
      width={256}
      onToggleExpanded={() => {}}
      onCommitWidth={() => {}}
      projects={[]}
      isProjectsLoading={false}
      selectedWorkspaceId={null}
      onSelectWorkspace={() => {}}
      onNewChat={() => {}}
      activeView={null}
      notificationCount={0}
    />,
  );
}

function brandRow(container: HTMLElement): HTMLElement | null {
  return container.querySelector('.gs-brand');
}

describe('GlobalSidebar — 收起/展开', () => {
  let userAgentSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(async () => {
    await i18n.changeLanguage('zh-CN');
    userAgentSpy = vi.spyOn(navigator, 'userAgent', 'get');
  });

  afterEach(() => {
    userAgentSpy.mockRestore();
  });

  // The toggle moved into the 52px brand row (mockup geometry). On macOS the
  // native traffic lights float over that corner, so the row — not a positioned
  // button — carries the reserved inset.
  it('避开 macOS 红绿灯，品牌行落在让位坐标上', () => {
    userAgentSpy.mockReturnValue('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)');
    const { container } = renderSidebar();
    expect(brandRow(container)?.style.paddingLeft).toBe(`${GLOBAL_SIDEBAR_MACOS_TOGGLE_INSET}px`);
  });

  it('非 macOS 落在侧栏内的导航图标轴上', () => {
    userAgentSpy.mockReturnValue('Mozilla/5.0 (X11; Linux x86_64)');
    const { container } = renderSidebar();
    expect(brandRow(container)?.style.paddingLeft).toBe(`${GLOBAL_SIDEBAR_TOGGLE_INSET}px`);
  });

  // Collapsed, the rail is 64px and hovering is the way out of it — the mockup
  // has no toggle at all. Rendering a 28px button next to the 32px brand mark
  // would overflow the rail.
  it('收起态不渲染折叠按钮，展开态渲染同一个图标', () => {
    userAgentSpy.mockReturnValue('Mozilla/5.0 (X11; Linux x86_64)');
    const { container, rerender } = renderSidebar();
    const glyph = () => container.querySelector('[data-no-drag] svg');
    expect(glyph()?.innerHTML).toBeTruthy();

    rerender(
      <GlobalSidebar
        expanded={false}
        width={256}
        onToggleExpanded={() => {}}
        onCommitWidth={() => {}}
        projects={[]}
        isProjectsLoading={false}
        selectedWorkspaceId={null}
        onSelectWorkspace={() => {}}
        onNewChat={() => {}}
        activeView={null}
        notificationCount={0}
      />,
    );
    expect(glyph()).toBeNull();
  });

  it('收起态品牌行不保留展开态的 inset，中心轴线回到 rail 中线', () => {
    userAgentSpy.mockReturnValue('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)');
    const { container } = render(
      <GlobalSidebar
        expanded={false}
        width={256}
        onToggleExpanded={() => {}}
        onCommitWidth={() => {}}
        projects={[]}
        isProjectsLoading={false}
        selectedWorkspaceId={null}
        onSelectWorkspace={() => {}}
        onNewChat={() => {}}
        activeView={null}
        notificationCount={0}
      />,
    );
    expect(brandRow(container)?.style.paddingLeft).toBe('0px');
  });

  it('展开态保留可访问名称入口', () => {
    userAgentSpy.mockReturnValue('Mozilla/5.0 (X11; Linux x86_64)');
    renderSidebar();
    expect(screen.getByRole('button', { name: '收起侧栏' })).toBeTruthy();
  });
});

describe('GlobalSidebar — 设置入口在 footer', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('zh-CN');
    vi.spyOn(navigator, 'userAgent', 'get').mockReturnValue('Mozilla/5.0 (X11; Linux x86_64)');
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('设置按钮在 footer 里，且不在 nav 列表中', () => {
    const { container } = renderSidebar();
    const settings = screen.getByRole('button', { name: '设置' });

    const nav = container.querySelector('nav');
    expect(nav?.contains(settings)).toBe(false);

    const footer = container.querySelector('.global-sidebar-footer-action');
    expect(footer?.contains(settings)).toBe(true);
  });

  it('设置与铃铛同属一个 footer 行，设置在前（flex row 下即左侧）', () => {
    const { container } = renderSidebar();
    const footer = container.querySelector('.global-sidebar-footer');
    const settings = screen.getByRole('button', { name: '设置' });
    const bell = screen.getByRole('button', { name: '通知' });

    expect(footer).toBeTruthy();
    expect(footer?.contains(settings)).toBe(true);
    expect(footer?.contains(bell)).toBe(true);
    // Same row: the footer is a flex row pinned to both edges, so DOM order
    // is left-to-right order.
    expect(footer?.className).toContain('justify-between');
    expect(
      settings.compareDocumentPosition(bell) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });
});
