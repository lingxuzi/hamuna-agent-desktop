import type { Dispatch, SetStateAction } from 'react';
import { useTranslation } from 'react-i18next';

import type { SettingsSection } from '../settingsSections';

interface SettingsSidebarProps {
  activeSection: SettingsSection;
  setActiveSection: Dispatch<SetStateAction<SettingsSection>>;
  showDevTools?: boolean;
  floatingBallDevGate?: boolean;
  onShowLogs: () => void;
}

type NavItem = { section: SettingsSection; labelKey: string; activeSections?: SettingsSection[] };

// Grouped so the 14-entry rail stays scannable; the group headers keep the
// single-list feel for the handful of entries most users touch daily.
const NAV_GROUPS: Array<{ labelKey: string; items: NavItem[] }> = [
  {
    labelKey: 'sidebar.groups.agent',
    items: [
      { section: 'providers', labelKey: 'sidebar.nav.providers' },
      { section: 'skills', labelKey: 'sidebar.nav.skills', activeSections: ['skills', 'sub-agents'] },
      { section: 'kb', labelKey: 'sidebar.nav.kb' },
      { section: 'plugins', labelKey: 'sidebar.nav.plugins' },
      { section: 'mcp', labelKey: 'sidebar.nav.tools' },
      { section: 'agent', labelKey: 'sidebar.nav.bots' },
      { section: 'desktop-pet', labelKey: 'sidebar.nav.floatingBall' },
    ],
  },
  {
    labelKey: 'sidebar.groups.apps',
    items: [
      { section: 'accounts', labelKey: 'sidebar.nav.accounts' },
      { section: 'video-canvas', labelKey: 'sidebar.nav.videoCanvas' },
      { section: 'video-runtime', labelKey: 'sidebar.nav.videoRuntime' },
      { section: 'usage-stats', labelKey: 'sidebar.nav.usageStats' },
    ],
  },
  {
    labelKey: 'sidebar.groups.about',
    items: [
      { section: 'general', labelKey: 'sidebar.nav.general' },
      { section: 'shortcuts', labelKey: 'sidebar.nav.shortcuts' },
      { section: 'about', labelKey: 'sidebar.nav.about' },
    ],
  },
];

export function SettingsSidebar({
  activeSection,
  setActiveSection,
  showDevTools,
  floatingBallDevGate,
  onShowLogs,
}: SettingsSidebarProps) {
  const { t } = useTranslation('settings');

  return (
    <div className="settings-sidebar flex w-52 shrink-0 flex-col p-6">
      <div className="mb-6 flex items-center justify-between">
        <h1 className="text-xl font-semibold text-[var(--ink)]">{t('sidebar.title')}</h1>
        {showDevTools && (
          <button
            onClick={onShowLogs}
            className="rounded-lg px-2.5 py-1.5 text-sm font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--paper-inset)] hover:text-[var(--ink)]"
            title={t('sidebar.logsTitle')}
          >
            Logs
          </button>
        )}
      </div>

      {/* overflow-y-auto + min-h-0 lets short windows scroll to the last group
          instead of clipping it with no way to reach it (density redesign). */}
      <nav className="settings-nav min-h-0 flex-1 space-y-1 overflow-y-auto">
        {NAV_GROUPS.map((group) => {
          const items = group.items.filter(
            (item) => !(item.section === 'desktop-pet' && floatingBallDevGate === false),
          );
          if (items.length === 0) return null;
          return (
            <div key={group.labelKey} className="settings-nav-group">
              <div className="settings-nav-group-label px-3 pb-1 pt-3 text-xs font-semibold uppercase tracking-wider text-[var(--ink-subtle)]">
                {t(group.labelKey)}
              </div>
              {items.map((item) => {
                const activeSections = item.activeSections ?? [item.section];
                const isActive = activeSections.includes(activeSection);
                return (
                  <button
                    key={item.section}
                    onClick={() => setActiveSection(item.section)}
                    className={`w-full rounded-lg px-3 py-2.5 text-left text-base font-medium transition-colors ${
                      isActive
                        ? 'settings-nav-active bg-[var(--hover-bg)] text-[var(--ink)]'
                        : 'text-[var(--ink-muted)] hover:text-[var(--ink)]'
                    }`}
                  >
                    {t(item.labelKey)}
                  </button>
                );
              })}
            </div>
          );
        })}
      </nav>
    </div>
  );
}
