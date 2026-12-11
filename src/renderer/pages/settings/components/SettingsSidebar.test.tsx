// SettingsSidebar density regression. The rail used to render all 11 sections
// as one flat list of `py-2.5 text-base` rows with NO scroll container, so on
// any window shorter than ~600px the last entries were clipped with no way to
// reach them. These assertions lock in the two fixes: group headers (so the
// list is scannable) and an actual scroll container.
import { render, screen, fireEvent } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { i18n } from '@/i18n';
import { SettingsSidebar } from './SettingsSidebar';

function renderRail(activeSection: Parameters<typeof SettingsSidebar>[0]['activeSection'] = 'providers') {
  const setActiveSection = vi.fn();
  const result = render(
    <SettingsSidebar
      activeSection={activeSection}
      setActiveSection={setActiveSection}
      onShowLogs={vi.fn()}
    />,
  );
  return { ...result, setActiveSection };
}

describe('SettingsSidebar — rail density', () => {
  beforeEach(async () => {
    await i18n.changeLanguage('zh-CN');
  });

  it('groups the 11 sections under 3 headers instead of one flat list', () => {
    renderRail();
    for (const group of ['智能体', '应用', '关于']) {
      expect(screen.getByText(group)).toBeTruthy();
    }
    // Every section is still reachable — grouping must not drop entries.
    for (const label of ['模型供应商', '技能 Skills', '知识库', '插件 Plugins', '工具箱',
      '聊天机器人 Bot', '使用统计', '通用设置', '快捷键', '关于&反馈']) {
      expect(screen.getByText(label)).toBeTruthy();
    }
  });

  it('scrolls the nav so short windows can still reach the last group', () => {
    const { container } = renderRail();
    const nav = container.querySelector('.settings-nav');
    expect(nav?.className).toContain('overflow-y-auto');
  });

  it('honors the floating-ball dev gate without leaving an empty group', () => {
    render(
      <SettingsSidebar
        activeSection="providers"
        setActiveSection={vi.fn()}
        floatingBallDevGate={false}
        onShowLogs={vi.fn()}
      />,
    );
    expect(screen.queryByText('桌面宠物')).toBeNull();
    expect(screen.getByText('智能体')).toBeTruthy();
  });

  it('keeps `skills` highlighted while its `sub-agents` child section is active', () => {
    renderRail('sub-agents');
    const skills = screen.getByText('技能 Skills');
    expect(skills.className).toContain('settings-nav-active');
  });

  it('routes clicks through setActiveSection', () => {
    const { setActiveSection } = renderRail();
    fireEvent.click(screen.getByText('通用设置'));
    expect(setActiveSection).toHaveBeenCalledWith('general');
  });
});