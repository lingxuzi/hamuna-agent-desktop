/**
 * TalentMarket —— 首页的「人才市场 + 快捷功能面板」。
 *
 * **这个页面只显示已经存在的数据。** 名册里的每一条 = `config.agents[]` 里
 * 真实存在的 Agent（配 `config.projects[]` 里的可见工作区）；卡片上的模型 /
 * 权限 / 工具 / 心跳 / 工作区路径，全部来自 Agent 配置本身；右栏的方向与轮次
 * 来自该工作区的运营台账（`ops/state.json`，经 `useOpsState` / `readOpsState` 读）。
 *
 * **没有的东西就不画**：技能清单、每条交付记录、考勤状态、薪资 —— 当前产品
 * 没有取数口，页面上就不出现，也不暗示它们存在。
 *
 * 动作全部指向已有能力：
 * - 「开工」= 用该 Agent 的工作区开一个会话（`onLaunchProject`，与 Launcher 同一路径）
 * - 「档案」= 本页抽屉（只读展示该 Agent 的配置与方向）
 * - 右栏快捷操作 = 现存入口（新建对话 / 任务中心 / 小程序中心 / 插件市场）
 */

import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { CheckSquare, MessageSquarePlus, Puzzle, Sparkles, Users, X } from 'lucide-react';

import { useConfig } from '@/hooks/useConfig';
import { useWorkspaceSelection } from '@/context/WorkspaceSelectionContext';
import { readOpsState, useOpsState } from '@/components/ops/useOpsState';
import WorkspaceIcon from '@/components/launcher/WorkspaceIcon';
import { DEFAULT_WORKSPACE_ICON } from '@/assets/workspace-icons';
import { isProjectActiveForUser } from '@/config/types';
import type { Project } from '@/config/types';
import type { AgentConfig } from '../../shared/types/agent';
import type { OpsDirection, OpsState } from '../../shared/ops';
import type { InitialMessage, LaunchSessionBirthHint } from '@/types/tab';
import type { EntryIntent, HistoryEntrySource, Surface } from '@/analytics';
import { CUSTOM_EVENTS } from '../../shared/constants';

type LaunchProject = (
    project: Project,
    sessionId?: string,
    initialMessage?: InitialMessage,
    analyticsContext?: { surface?: Surface; entryIntent?: EntryIntent; historyEntrySource?: HistoryEntrySource },
    sessionBirthHint?: LaunchSessionBirthHint,
) => void;

interface TalentMarketProps {
    onLaunchProject: LaunchProject;
    isStarting?: boolean;
    startError?: string | null;
    isActive: boolean;
}

/** 名册筛选维度 —— 全部是配置里真有的字段，没有「职能」这种 Agent 上不存在的分类。 */
type FilterKey = 'all' | 'on' | 'off' | 'builtin' | 'own';

interface RosterEntry {
    agent: AgentConfig;
    project: Project | null;
    /** 展示名：项目显示名优先（用户在面板里改过的名字），否则 Agent 自己的名字。 */
    name: string;
    iconId: string;
    enabled: boolean;
    builtin: boolean;
    workspacePath: string;
    model: string;
    providerName: string;
    permissionMode: string;
    mcpCount: number;
    pluginCount: number;
    heartbeatEnabled: boolean;
    heartbeatInterval: number | null;
    heartbeatHours: string;
    channelLabels: string[];
}

/**
 * 装饰用的岗位色：主题里已有的三个强调色，按 Agent id 稳定分配。
 * 它不表示任何业务含义（Agent 配置里没有颜色字段），只是让名册扫起来有节奏。
 */
const STRIPE_COLORS = ['var(--button-primary-bg)', 'var(--accent-primary)', 'var(--accent-cool)'];

function stripeColorFor(id: string): string {
    let hash = 0;
    for (let i = 0; i < id.length; i += 1) {
        hash = (hash * 31 + id.charCodeAt(i)) >>> 0;
    }
    return STRIPE_COLORS[hash % STRIPE_COLORS.length];
}

function formatHeartbeatHours(hours: { start?: string; end?: string } | undefined): string {
    if (!hours?.start || !hours?.end) return '';
    return `${hours.start}–${hours.end}`;
}

export default function TalentMarket({ onLaunchProject, isStarting, startError }: TalentMarketProps) {
    const { t } = useTranslation(['launcher', 'settings']);
    const { config, providers, projects } = useConfig();
    const { workspace: selectedWorkspace } = useWorkspaceSelection();
    // 右栏两块面板共用同一份台账快照：一次读取 + 一个 ops:changed 监听，
    // 不是各读一次（同一工作区两次 invoke + 两个事件订阅）。
    const { state: ops, loading: opsLoading } = useOpsState(selectedWorkspace?.path ?? null);

    const [filter, setFilter] = useState<FilterKey>('all');
    const [drawerEntry, setDrawerEntry] = useState<RosterEntry | null>(null);
    const [drawerOps, setDrawerOps] = useState<OpsState | null>(null);

    const roster = useMemo<RosterEntry[]>(() => {
        const agents = config.agents ?? [];
        const visible = projects.filter(isProjectActiveForUser);
        const entries: RosterEntry[] = [];
        for (const agent of agents) {
            const project = visible.find(p => p.agentId === agent.id) ?? null;
            // 没有可见工作区的 Agent 不进名册：点「开工」无处可去。
            if (!project) continue;
            const provider = providers.find(p => p.id === (project.providerId ?? agent.providerId));
            const heartbeat = agent.heartbeat;
            entries.push({
                agent,
                project,
                name: project.displayName || project.name || agent.name,
                iconId: project.icon || agent.icon || DEFAULT_WORKSPACE_ICON,
                enabled: agent.enabled !== false,
                builtin: project.templateSource === 'builtin',
                workspacePath: project.path || agent.workspacePath,
                model: project.model || agent.model || provider?.primaryModel || '',
                providerName: provider?.name ?? '',
                permissionMode: agent.permissionMode ?? 'auto',
                mcpCount: agent.mcpEnabledServers?.length ?? 0,
                pluginCount: agent.enabledPluginIds?.length ?? 0,
                heartbeatEnabled: heartbeat?.enabled === true,
                heartbeatInterval: heartbeat?.intervalMinutes ?? null,
                heartbeatHours: formatHeartbeatHours(heartbeat?.activeHours),
                channelLabels: [],
            });
        }
        return entries;
    }, [config.agents, projects, providers]);

    const counts = useMemo(() => {
        return {
            all: roster.length,
            on: roster.filter(e => e.enabled).length,
            off: roster.filter(e => !e.enabled).length,
            builtin: roster.filter(e => e.builtin).length,
            own: roster.filter(e => !e.builtin).length,
        };
    }, [roster]);

    const visible = useMemo(() => {
        if (filter === 'all') return roster;
        return roster.filter(e =>
            filter === 'on' ? e.enabled
                : filter === 'off' ? !e.enabled
                    : filter === 'builtin' ? e.builtin
                        : !e.builtin,
        );
    }, [roster, filter]);

    // 抽屉：按被点的人读一次该工作区的台账（方向）。
    const openProfile = useCallback(async (entry: RosterEntry) => {
        setDrawerEntry(entry);
        setDrawerOps(null);
        try {
            const ops = await readOpsState(entry.workspacePath);
            setDrawerOps(ops);
        } catch {
            // 读不到方向就不显示方向节，其余配置照常展示。
        }
    }, []);

    useEffect(() => {
        if (!drawerEntry) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setDrawerEntry(null);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [drawerEntry]);

    const startChat = useCallback((entry: RosterEntry) => {
        if (!entry.project || !entry.enabled) return;
        onLaunchProject(entry.project, undefined, undefined, { surface: 'agent_card' });
    }, [onLaunchProject]);

    const permissionLabel = useCallback((mode: string) => {
        const key = mode === 'fullAgency' ? 'fullAgency' : mode === 'plan' ? 'plan' : 'auto';
        return t(`settings:agentSettings.permission.${key}`);
    }, [t]);

    const drawerDirection = drawerOps?.directions?.[0] ?? null;

    return (
        <div className="flex h-full min-h-0 flex-col overflow-hidden bg-[var(--paper)]" data-talent-market>
            {/* 顶部：一行标题 + 计数 + 主操作 */}
            <header className="flex shrink-0 items-center gap-3 border-b border-[var(--line)] px-6 py-3">
                <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">{t('talent.title')}</h1>
                <span className="text-xs text-[var(--ink-muted)]">
                    {t('talent.subtitle', {
                        on: counts.on,
                        off: counts.off,
                        builtin: counts.builtin,
                    })}
                </span>
                <div className="flex-1" />
                <button
                    type="button"
                    onClick={() => window.dispatchEvent(new CustomEvent(CUSTOM_EVENTS.OPEN_SETTINGS, { detail: { section: 'agent' } }))}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--button-primary-bg)] px-3.5 text-sm font-medium text-[var(--button-primary-text)] transition-colors hover:bg-[var(--button-primary-bg-hover)]"
                >
                    <Sparkles className="h-3.5 w-3.5" />
                    {t('talent.hire')}
                </button>
            </header>

            <div className="flex min-h-0 flex-1 gap-8 px-6 pt-4">
                {/* 名册 */}
                <section className="flex min-w-0 flex-1 flex-col" aria-label={t('talent.title')}>
                    <div className="mb-3 flex flex-wrap gap-1.5">
                        {(['all', 'on', 'off', 'builtin', 'own'] as const).map(key => (
                            <button
                                key={key}
                                type="button"
                                onClick={() => setFilter(key)}
                                className={
                                    filter === key
                                        ? 'inline-flex h-[30px] items-center rounded-full bg-[var(--ink)] px-3 text-xs text-[var(--paper)]'
                                        : 'inline-flex h-[30px] items-center rounded-full px-3 text-xs text-[var(--ink-muted)] transition-colors hover:bg-[var(--hover-bg)] hover:text-[var(--ink)]'
                                }
                            >
                                {t(`talent.filters.${key}`)}
                                <span className={filter === key ? 'ml-1.5 text-[var(--paper)]/70' : 'ml-1.5'}>
                                    {counts[key]}
                                </span>
                            </button>
                        ))}
                    </div>

                    <div className="grid min-h-0 flex-1 grid-cols-2 content-start gap-x-8 overflow-y-auto pb-6">
                        {visible.map(entry => (
                            <RosterCard
                                key={entry.agent.id}
                                entry={entry}
                                permissionLabel={permissionLabel(entry.permissionMode)}
                                onStart={() => startChat(entry)}
                                onProfile={() => void openProfile(entry)}
                            />
                        ))}

                        {/* 空位：从模板新建，或把现有工作区指定成一个员工。 */}
                        <article className="col-span-2 flex min-h-[150px] flex-col items-center justify-center gap-2 rounded-xl border-t border-dashed border-[var(--line-strong)] py-6 text-center">
                            <span className="grid h-10 w-10 place-items-center rounded-full border border-dashed border-[var(--line-strong)] text-[var(--ink-muted)]">
                                <Users className="h-4 w-4" />
                            </span>
                            <span className="text-sm text-[var(--ink-secondary)]">{t('talent.slot.title')}</span>
                            <span className="max-w-[260px] text-xs leading-relaxed text-[var(--ink-muted)]">
                                {t('talent.slot.hint')}
                            </span>
                        </article>
                    </div>
                </section>

                {/* 右栏 */}
                <aside className="flex w-[296px] shrink-0 flex-col gap-5 overflow-y-auto pb-6">
                    <section>
                        <div className="mb-1.5 flex items-baseline justify-between">
                            <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                                {t('talent.panel.quick')}
                            </h2>
                        </div>
                        <QuickAction
                            icon={<MessageSquarePlus className="h-4 w-4" />}
                            label={t('talent.panel.newChat')}
                            disabled={!selectedWorkspace}
                            onClick={() => {
                                if (selectedWorkspace) onLaunchProject(selectedWorkspace, undefined, undefined, { surface: 'agent_card' });
                            }}
                        />
                        <QuickAction
                            icon={<CheckSquare className="h-4 w-4" />}
                            label={t('talent.panel.tasks')}
                            onClick={() => window.dispatchEvent(new CustomEvent(CUSTOM_EVENTS.OPEN_TASK_CENTER))}
                        />
                        <QuickAction
                            icon={<Sparkles className="h-4 w-4" />}
                            label={t('talent.panel.miniapps')}
                            onClick={() => window.dispatchEvent(new CustomEvent(CUSTOM_EVENTS.OPEN_MINIAPP_CENTER))}
                        />
                        <QuickAction
                            icon={<Puzzle className="h-4 w-4" />}
                            label={t('talent.panel.plugins')}
                            onClick={() => window.dispatchEvent(new CustomEvent(CUSTOM_EVENTS.OPEN_MARKETPLACE))}
                        />
                    </section>

                    <DirectionPanel ops={ops} opsLoading={opsLoading} />
                    <RunsPanel ops={ops} opsLoading={opsLoading} />
                </aside>
            </div>

            {startError && (
                <div className="shrink-0 border-t border-[var(--line)] px-6 py-2 text-xs text-[var(--error)]">
                    {startError}
                </div>
            )}
            {isStarting && (
                <div className="shrink-0 border-t border-[var(--line)] px-6 py-2 text-xs text-[var(--ink-muted)]">
                    {t('talent.starting')}
                </div>
            )}

            {drawerEntry && (
                <ProfileDrawer
                    entry={drawerEntry}
                    direction={drawerDirection}
                    permissionLabel={permissionLabel(drawerEntry.permissionMode)}
                    onClose={() => setDrawerEntry(null)}
                    onOpen={() => {
                        const entry = drawerEntry;
                        setDrawerEntry(null);
                        startChat(entry);
                    }}
                />
            )}
        </div>
    );
}

interface RosterCardProps {
    entry: RosterEntry;
    permissionLabel: string;
    onStart: () => void;
    onProfile: () => void;
}

function RosterCard({ entry, permissionLabel, onStart, onProfile }: RosterCardProps) {
    const { t } = useTranslation('launcher');
    return (
        <article className="relative flex flex-col gap-2 border-t border-[var(--line)] py-3 pl-4 pr-1 transition-colors hover:bg-[var(--hover-bg)]">
            <span
                aria-hidden="true"
                className="absolute left-0 top-3 bottom-3 w-[3px] rounded-full"
                style={{ background: entry.enabled ? stripeColorFor(entry.agent.id) : 'var(--line-strong)' }}
            />
            <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--paper-inset)]">
                    <WorkspaceIcon icon={entry.iconId} size={20} />
                </span>
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold leading-tight text-[var(--ink)]">
                        {entry.name}
                    </span>
                    <span className="mt-0.5 block truncate text-xs text-[var(--ink-muted)]">
                        {entry.builtin
                            ? t('talent.card.templateRole')
                            : t('talent.card.ownWorkspace')}
                    </span>
                </span>
                <span
                    className={
                        entry.enabled
                            ? 'shrink-0 text-xs text-[var(--ink-muted)]'
                            : 'shrink-0 text-xs text-[var(--ink-muted)]'
                    }
                >
                    {entry.enabled ? t('talent.card.on') : t('talent.card.off')}
                </span>
            </div>

            <dl className="grid grid-cols-[46px_minmax(0,1fr)] gap-x-2 gap-y-0.5 text-xs">
                <dt className="text-[var(--ink-muted)]">{t('talent.card.model')}</dt>
                <dd className="min-w-0 truncate text-[var(--ink-secondary)]">
                    {entry.model ? `${entry.model} · ${permissionLabel}` : '—'}
                </dd>
                <dt className="text-[var(--ink-muted)]">{t('talent.card.tools')}</dt>
                <dd className="min-w-0 truncate text-[var(--ink-secondary)]">
                    {t('talent.card.mcpCount', { count: entry.mcpCount })}
                    {entry.pluginCount > 0 ? ` · ${t('talent.card.pluginCount', { count: entry.pluginCount })}` : ''}
                </dd>
                <dt className="text-[var(--ink-muted)]">{t('talent.card.heartbeat')}</dt>
                <dd className="min-w-0 truncate text-[var(--ink-secondary)]">
                    {entry.heartbeatEnabled && entry.heartbeatInterval
                        ? t('talent.card.heartbeatOn', {
                            minutes: entry.heartbeatInterval,
                            hours: entry.heartbeatHours,
                        })
                        : t('talent.card.heartbeatOff')}
                </dd>
                <dt className="text-[var(--ink-muted)]">{t('talent.card.workspace')}</dt>
                <dd className="min-w-0 truncate text-[var(--ink-secondary)]">
                    <code className="rounded border border-[var(--line)] bg-[var(--paper-elevated)] px-1 font-mono text-xs">
                        {entry.workspacePath}
                    </code>
                </dd>
            </dl>

            <div className="mt-auto flex items-center justify-between gap-2 pt-1">
                {entry.enabled ? (
                    <button
                        type="button"
                        onClick={onStart}
                        className="inline-flex h-7 items-center gap-1 rounded-md px-0.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors hover:text-[var(--button-primary-bg)]"
                    >
                        {t('talent.card.start')}
                        <span aria-hidden="true">→</span>
                    </button>
                ) : (
                    <span className="inline-flex h-7 items-center text-xs text-[var(--ink-subtle)]">
                        {t('talent.card.disabled')}
                    </span>
                )}
                <button
                    type="button"
                    onClick={onProfile}
                    className="inline-flex h-7 items-center rounded-md px-2 text-xs text-[var(--ink-muted)] transition-colors hover:bg-[var(--paper-inset)] hover:text-[var(--ink)]"
                >
                    {t('talent.card.profile')}
                </button>
            </div>
        </article>
    );
}

interface QuickActionProps {
    icon: React.ReactNode;
    label: string;
    disabled?: boolean;
    onClick: () => void;
}

function QuickAction({ icon, label, disabled, onClick }: QuickActionProps) {
    return (
        <button
            type="button"
            disabled={disabled}
            onClick={onClick}
            className="flex h-[38px] w-full items-center gap-2.5 rounded-lg px-2 text-left text-sm text-[var(--ink-secondary)] transition-colors hover:bg-[var(--hover-bg)] hover:text-[var(--ink)] disabled:cursor-not-allowed disabled:opacity-50"
        >
            <span className="text-[var(--ink-muted)]">{icon}</span>
            <span className="truncate">{label}</span>
        </button>
    );
}

/** 右栏「运营方向」：当前工作区台账里的方向记录（真实字段，没有就明说没有）。 */
function DirectionPanel({ ops, opsLoading }: { ops: OpsState; opsLoading: boolean }) {
    const { t } = useTranslation('launcher');
    const { workspace } = useWorkspaceSelection();
    const loading = opsLoading;
    const direction = ops.directions?.[0] ?? null;

    return (
        <section>
            <div className="mb-1.5 flex items-baseline justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                    {t('talent.panel.direction')}
                </h2>
                {direction && (
                    <button
                        type="button"
                        onClick={() => window.dispatchEvent(new CustomEvent(CUSTOM_EVENTS.OPEN_SETTINGS, { detail: { section: 'agent' } }))}
                        className="text-xs text-[var(--ink-muted)] underline-offset-2 hover:text-[var(--ink)] hover:underline"
                    >
                        {t('talent.panel.setDirection')}
                    </button>
                )}
            </div>
            <div className="rounded-xl border border-[var(--line)] bg-[var(--paper-elevated)] px-4 py-3">
                {loading && <p className="text-xs text-[var(--ink-muted)]">{t('talent.panel.loading')}</p>}
                {!loading && !direction && (
                    <p className="text-xs leading-relaxed text-[var(--ink-muted)]">
                        {t('talent.panel.noDirection')}
                    </p>
                )}
                {!loading && direction && (
                    <>
                        <p className="text-xs text-[var(--ink-muted)]">
                            {t('talent.panel.directionOf', { name: workspace?.displayName || workspace?.name || '' })}
                        </p>
                        <h3 className="mt-1.5 text-sm font-semibold leading-snug text-[var(--ink)]">
                            {direction.positioning}
                        </h3>
                        <dl className="mt-2 grid grid-cols-[46px_minmax(0,1fr)] gap-x-2 gap-y-1 text-xs">
                            <dt className="text-[var(--ink-muted)]">{t('talent.drawer.audience')}</dt>
                            <dd className="text-[var(--ink-secondary)]">{direction.audience}</dd>
                            <dt className="text-[var(--ink-muted)]">{t('talent.drawer.pillars')}</dt>
                            <dd className="text-[var(--ink-secondary)]">
                                {(direction.pillars ?? []).join(' · ')}
                            </dd>
                        </dl>
                    </>
                )}
            </div>
        </section>
    );
}

/** 右栏「最近的轮次」：台账里的 run 记录。未采样的轮次按产品自己的未完成态显示。 */
function RunsPanel({ ops, opsLoading }: { ops: OpsState; opsLoading: boolean }) {
    const { t } = useTranslation('launcher');
    const loading = opsLoading;
    const runs = (ops.runs ?? []).slice(0, 3);

    return (
        <section>
            <div className="mb-1.5 flex items-baseline justify-between">
                <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                    {t('talent.panel.runs')}
                </h2>
            </div>
            {loading && <p className="text-xs text-[var(--ink-muted)]">{t('talent.panel.loading')}</p>}
            {!loading && runs.length === 0 && (
                <p className="text-xs text-[var(--ink-muted)]">{t('talent.panel.noRuns')}</p>
            )}
            {!loading && runs.map(run => (
                <div key={run.id} className="border-t border-[var(--line)] py-2">
                    <p className="text-sm leading-snug text-[var(--ink-secondary)]">{run.goal}</p>
                    {run.conclusion ? (
                        <p className="mt-0.5 text-xs leading-relaxed text-[var(--ink-muted)]">{run.conclusion}</p>
                    ) : (
                        <p className="mt-0.5 text-xs text-[var(--button-primary-bg)]">{t('talent.panel.notSampled')}</p>
                    )}
                    {run.sampledAt && (
                        <p className="mt-0.5 font-mono text-xs text-[var(--ink-muted)]">{run.sampledAt}</p>
                    )}
                </div>
            ))}
        </section>
    );
}

interface ProfileDrawerProps {
    entry: RosterEntry;
    direction: OpsDirection | null;
    permissionLabel: string;
    onClose: () => void;
    onOpen: () => void;
}

function ProfileDrawer({ entry, direction, permissionLabel, onClose, onOpen }: ProfileDrawerProps) {
    const { t } = useTranslation('launcher');
    return (
        <>
            <div
                className="fixed inset-0 z-[200] bg-[rgb(28_22_18/0.18)]"
                onClick={onClose}
                aria-hidden="true"
            />
            <aside
                className="fixed bottom-0 right-0 top-0 z-[201] flex w-[440px] flex-col border-l border-[var(--line)] bg-[var(--paper)] shadow-[-24px_0_48px_-32px_rgb(24_18_14/0.45)]"
                aria-label={t('talent.drawer.title')}
            >
                <div className="flex items-center gap-3 border-b border-[var(--line)] px-5 py-4">
                    <span className="grid h-11 w-11 shrink-0 place-items-center rounded-lg bg-[var(--paper-inset)]">
                        <WorkspaceIcon icon={entry.iconId} size={24} />
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-lg font-semibold text-[var(--ink)]">{entry.name}</span>
                        <span className="block truncate text-xs text-[var(--ink-muted)]">
                            {entry.builtin ? t('talent.card.templateRole') : t('talent.card.ownWorkspace')}
                        </span>
                    </span>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label={t('talent.drawer.close')}
                        className="grid h-[30px] w-[30px] place-items-center rounded-full text-[var(--ink-muted)] transition-colors hover:bg-[var(--hover-bg)] hover:text-[var(--ink)]"
                    >
                        <X className="h-4 w-4" />
                    </button>
                </div>

                <div className="flex-1 overflow-y-auto px-5 pb-6">
                    <section className="border-b border-[var(--line)] py-4">
                        <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                            {t('talent.drawer.duty')}
                        </h3>
                        <p className="text-sm leading-relaxed text-[var(--ink-secondary)]">
                            {direction?.positioning || t('talent.card.noDirectionHint')}
                        </p>
                    </section>

                    <section className="border-b border-[var(--line)] py-4">
                        <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                            {t('talent.drawer.config')}
                        </h3>
                        <dl className="grid grid-cols-[88px_minmax(0,1fr)] gap-x-2.5 gap-y-1.5 text-xs">
                            <dt className="text-[var(--ink-muted)]">{t('talent.drawer.workspace')}</dt>
                            <dd className="break-all text-[var(--ink-secondary)]">
                                <code className="rounded border border-[var(--line)] bg-[var(--paper-elevated)] px-1 font-mono">
                                    {entry.workspacePath}
                                </code>
                            </dd>
                            <dt className="text-[var(--ink-muted)]">{t('talent.drawer.model')}</dt>
                            <dd className="text-[var(--ink-secondary)]">{entry.model || '—'}</dd>
                            <dt className="text-[var(--ink-muted)]">{t('talent.drawer.provider')}</dt>
                            <dd className="text-[var(--ink-secondary)]">{entry.providerName || '—'}</dd>
                            <dt className="text-[var(--ink-muted)]">{t('talent.drawer.permission')}</dt>
                            <dd className="text-[var(--ink-secondary)]">{permissionLabel}</dd>
                            <dt className="text-[var(--ink-muted)]">{t('talent.drawer.heartbeat')}</dt>
                            <dd className="text-[var(--ink-secondary)]">
                                {entry.heartbeatEnabled && entry.heartbeatInterval
                                    ? t('talent.card.heartbeatOn', {
                                        minutes: entry.heartbeatInterval,
                                        hours: entry.heartbeatHours,
                                    })
                                    : t('talent.card.heartbeatOff')}
                            </dd>
                            <dt className="text-[var(--ink-muted)]">{t('talent.drawer.mcp')}</dt>
                            <dd className="text-[var(--ink-secondary)]">
                                {t('talent.card.mcpCount', { count: entry.mcpCount })}
                            </dd>
                            <dt className="text-[var(--ink-muted)]">{t('talent.drawer.channels')}</dt>
                            <dd className="text-[var(--ink-secondary)]">
                                {entry.channelLabels.length > 0 ? entry.channelLabels.join('、') : t('talent.drawer.noChannels')}
                            </dd>
                        </dl>
                    </section>

                    {direction && (
                        <section className="py-4">
                            <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                                {t('talent.drawer.direction')}
                            </h3>
                            <dl className="grid grid-cols-[88px_minmax(0,1fr)] gap-x-2.5 gap-y-1.5 text-xs">
                                <dt className="text-[var(--ink-muted)]">{t('talent.drawer.platform')}</dt>
                                <dd className="text-[var(--ink-secondary)]">{direction.platform}</dd>
                                <dt className="text-[var(--ink-muted)]">{t('talent.drawer.audience')}</dt>
                                <dd className="text-[var(--ink-secondary)]">{direction.audience}</dd>
                                <dt className="text-[var(--ink-muted)]">{t('talent.drawer.pillars')}</dt>
                                <dd className="text-[var(--ink-secondary)]">
                                    {(direction.pillars ?? []).join(' · ')}
                                </dd>
                            </dl>
                        </section>
                    )}
                </div>

                <div className="flex gap-2 border-t border-[var(--line)] bg-[var(--paper)] px-5 py-3.5">
                    <button
                        type="button"
                        disabled={!entry.enabled}
                        onClick={onOpen}
                        className="inline-flex h-[38px] flex-1 items-center justify-center rounded-lg bg-[var(--button-primary-bg)] px-4 text-sm font-medium text-[var(--button-primary-text)] transition-colors hover:bg-[var(--button-primary-bg-hover)] disabled:cursor-not-allowed disabled:bg-[var(--paper-inset)] disabled:text-[var(--ink-muted)]"
                    >
                        {entry.enabled ? t('talent.drawer.open') : t('talent.card.disabled')}
                    </button>
                </div>
            </aside>
        </>
    );
}
