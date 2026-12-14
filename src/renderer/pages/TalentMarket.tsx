/**
 * TalentMarket —— 首页的「人才市场」。
 *
 * **这个页面只显示已经存在的数据。** 名册里的每一条 = `config.agents[]` 里
 * 真实存在的 Agent（配 `config.projects[]` 里可见且未归档的工作区）；每行的
 * 模型 / 权限 / 工具 / 心跳 / 工作区路径，全部来自 Agent 配置本身；右栏的方向、
 * 待验证的规律、轮次来自该工作区的运营台账（`ops/state.json`，经
 * `readOpsState` 读）。
 *
 * **没有的东西就不画**：技能清单、每条交付记录、考勤状态、薪资 —— 当前产品
 * 没有取数口，页面上就不出现，也不暗示它们存在。
 *
 * 导航不在这里重复：左栏（全局 sidebar）已经有新建对话 / 任务中心 / 小程序中心 /
 * 设置，这里只放「这一摊活的现状」。
 *
 * 动作全部指向已有能力：
 * - 「开工」= 用该 Agent 的工作区开一个会话（`onLaunchProject`，与 Launcher 同一路径）
 * - 「档案」= 本页抽屉（只读展示该 Agent 的配置与方向）
 */

import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Sparkles, Users, X } from 'lucide-react';

import { useConfig } from '@/hooks/useConfig';
import { readOpsState } from '@/components/ops/useOpsState';
import PathInputDialog from '@/components/PathInputDialog';
import TemplateLibraryDialog from '@/components/launcher/TemplateLibraryDialog';
import AddWorkspaceMenu from '@/components/launcher/AddWorkspaceMenu';
import WorkspaceIcon from '@/components/launcher/WorkspaceIcon';
import { useAddWorkspace } from '@/hooks/useAddWorkspace';
import { getAllCronTasks, getCronRuns } from '@/api/cronTaskClient';
import type { CronRunRecord, CronTask } from '@/types/cronTask';
import { PRESET_TEMPLATES, isProjectActiveForUser } from '@/config/types';
import type { Project, WorkspaceTemplate } from '@/config/types';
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

/**
 * 名册一行的宽度账。行里三样东西抢宽度：固定的格子、方向标签、定位句。
 *
 * - 固定格：徽标(46) + 姓名(190) + 状态(24) + 操作(148) + 5 个间距(80)
 *   + 行内边距(32) = 520。这部分永远不缩。
 * - 方向标签：CSS 里 max-w-[30%]，最多吃行宽的 30%。
 * - 定位句：flex-1 吃剩下的，是这句话存在的理由 —— 但它排在最后退让。
 *
 * 宽度不够时的退让顺序：定位句先换到下一行，再砍方向标签。
 */
const ROW_FIXED_CELLS = 520;
const PILLARS_MAX_RATIO = 0.3;
/** 定位句留在主线上时至少要有的宽度（≈17 个汉字），窄于此就换行。 */
const DUTY_MIN_WIDTH = 250;
/** 名册一行的最小可用宽：固定格 + 定位句底线（方向标签先让位）。 */
const ROSTER_MIN_WIDTH = ROW_FIXED_CELLS + DUTY_MIN_WIDTH;

/** 右栏宽与两栏间距 —— 与 index.css 里 .talent-layout 的 304px / gap 32 一致，改那边要改这里。 */
const SIDE_COLUMN_WIDTH = 304;
const COLUMN_GAP = 32;

/**
 * 左右排列时页面内容盒至少要有的宽度：名册那栏(770) + 右栏(304) +
 * 两栏间距(32) = 1106。窄于此就上下排列 —— 名册那栏窄到一行读不下去时，
 * 不如把整块内容给它，右栏挪到下面。
 */
const SIDE_BY_SIDE_MIN_WIDTH = ROSTER_MIN_WIDTH + SIDE_COLUMN_WIDTH + COLUMN_GAP;

interface RosterEntry {
    agent: AgentConfig;
    project: Project | null;
    /** 展示名：项目显示名优先（用户在面板里改过的名字），否则 Agent 自己的名字。 */
    name: string;
    initial: string;
    /** 岗位色：主题里已有的几个强调色，按 Agent id 稳定分配。 */
    color: string;
    stripe: string;
    role: string;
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
    direction: OpsDirection | null;
}

/**
 * 装饰用的岗位色：主题里已有的三个强调色，按 Agent id 稳定分配。
 * 它不表示任何业务含义（Agent 配置里没有颜色字段），只是让名册扫起来有节奏。
 */
const BADGE_COLORS = ['#b05e2d', '#5c6b52', '#2e6f5e', '#6f6156'];

function badgeColorFor(index: number): string {
    return BADGE_COLORS[index % BADGE_COLORS.length];
}

function formatHeartbeatHours(hours: { start?: string; end?: string } | undefined): string {
    if (!hours?.start || !hours?.end) return '';
    return `${hours.start}–${hours.end}`;
}

/**
 * 定时任务执行时间轴：按任务分组，组内是最近几次执行。
 *
 * 数据来自产品里已有的两条通道：`getAllCronTasks()`（任务列表，含工作区与会话）
 * 与 `getCronRuns(taskId)`（该任务的执行记录）。任务**没有标题字段**，显示名从
 * prompt 首句派生 —— 这是当前唯一真实存在的名字。
 */
interface CronTimelineEntry {
    task: CronTask;
    name: string;
    workspace: string;
    runs: CronRunRecord[];
}

function cronDisplayName(task: CronTask): string {
    // Tasks carry a real name; the prompt head is only a fallback for legacy
    // rows written before the field existed.
    const named = (task.name ?? '').trim();
    if (named) return named;
    const firstLine = (task.prompt ?? '').split(/\r?\n/)[0].trim();
    return firstLine.length > 28 ? `${firstLine.slice(0, 28)}…` : firstLine || task.id.slice(0, 8);
}

function workspaceName(workspacePath: string): string {
    const parts = workspacePath.split(/[\\/]/).filter(Boolean);
    return parts[parts.length - 1] ?? workspacePath;
}

function formatRunTime(ts: number): string {
    const d = new Date(ts);
    const p = (n: number) => String(n).padStart(2, '0');
    return `${p(d.getMonth() + 1)}-${p(d.getDate())} ${p(d.getHours())}:${p(d.getMinutes())}`;
}

function formatDuration(ms: number): string {
    if (ms < 1000) return `${ms}ms`;
    const seconds = Math.round(ms / 1000);
    if (seconds < 60) return `${seconds}s`;
    return `${Math.floor(seconds / 60)}m ${seconds % 60}s`;
}

/** 时间轴只留最近 7 天的执行：更早的是一次性的历史，不是「现在在发生什么」。 */
const CRON_WINDOW_DAYS = 7;

function useCronTimeline(active: boolean): CronTimelineEntry[] {
    const [entries, setEntries] = useState<CronTimelineEntry[]>([]);
    useEffect(() => {
        if (!active) return;
        let cancelled = false;
        const since = Date.now() - CRON_WINDOW_DAYS * 24 * 60 * 60 * 1000;
        void (async () => {
            try {
                const tasks = await getAllCronTasks({ includeManaged: true });
                const withRuns = await Promise.all(tasks.map(async task => {
                    let runs: CronRunRecord[] = [];
                    try {
                        runs = await getCronRuns(task.id, 20, { includeManaged: true });
                    } catch {
                        runs = [];
                    }
                    return {
                        task,
                        name: cronDisplayName(task),
                        workspace: workspaceName(task.workspacePath),
                        runs: runs
                            .filter(run => run.ts >= since)
                            .sort((a, b) => b.ts - a.ts)
                            .slice(0, 3),
                    };
                }));
                if (cancelled) return;
                setEntries(
                    withRuns
                        .filter(entry => entry.runs.length > 0)
                        .sort((a, b) => (b.runs[0]?.ts ?? 0) - (a.runs[0]?.ts ?? 0)),
                );
            } catch {
                if (!cancelled) setEntries([]);
            }
        })();
        return () => { cancelled = true; };
    }, [active]);
    return entries;
}

/**
 * 冷启动的「先招一个人」块 —— 零工作区时占住名册区。
 *
 * 为什么不是一张模板卡片墙：这一页的本职是名册。零工作区只是「名册还是空
 * 的」，所以它用一句开场白 + 一个主推模板把「这里该有个人」说清楚，其余模板
 * 退成一行行文字 —— 冷启动时用户还没有理由比较，给他一个默认选择就够了。
 *
 * 模板来自 `PRESET_TEMPLATES`（数据），不硬编码 Mino / Sino：用户装了自定义
 * 模板后，主推位自动换成列表里的第一个。
 */
function ColdStartTemplates({
    templates,
    onPick,
    onAddFolder,
    onOpenLibrary,
}: {
    templates: WorkspaceTemplate[];
    /** `null` = 打开模板库，不预选具体模板。 */
    onPick: (templateId: string | null) => void;
    onAddFolder: () => void;
    onOpenLibrary: () => void;
}) {
    const { t } = useTranslation('launcher');
    const [featured, ...rest] = templates;

    return (
        <div className="max-w-[560px] pt-6">
            <div className="flex items-center gap-2 text-xs font-semibold text-[var(--ink-muted)]">
                <span className="h-1.5 w-1.5 rounded-[2px] bg-[var(--accent)]" />
                {t('talent.coldStart.eyebrow')}
            </div>
            <h2 className="mt-3 text-3xl font-semibold leading-[1.3] text-[var(--ink)]">
                {t('talent.coldStart.title')}
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                {t('talent.coldStart.lede')}
            </p>

            {/* 主推：竖排 —— 图标、名字、说明、动作共用容器左缘。
                横排（图标在左、文字在右）会让「标题 / 主推文字 / 次行文字」
                落在三条互不相干的位置上，读起来是锯齿；竖排把它们收成一条线，
                同时把主推从「一行列表」抬成「一句主张」。 */}
            {featured && (
                <div className="coldstart-feature-in mt-9">
                    <span className="grid h-[52px] w-[52px] place-items-center rounded-[14px] bg-[var(--accent-warm-subtle)] text-[var(--accent)]">
                        <WorkspaceIcon icon={featured.icon} size={27} />
                    </span>
                    <div className="mt-4 flex items-center gap-2 text-lg font-semibold text-[var(--ink)]">
                        {featured.name}
                        <span className="rounded-full border border-[var(--line)] px-1.5 py-px text-xs font-medium text-[var(--ink-muted)]">
                            {t('talent.card.templateRole')}
                        </span>
                    </div>
                    {featured.description && (
                        <p className="mt-1.5 text-sm leading-relaxed text-[var(--ink-muted)]">
                            {featured.description}
                        </p>
                    )}
                    <button
                        type="button"
                        onClick={() => onPick(featured.id)}
                        className="mt-4 inline-flex h-9 items-center gap-1.5 rounded-[var(--radius-md)] bg-[var(--button-primary-bg)] px-4 text-sm font-medium text-[var(--button-primary-text)] transition-[background-color,transform,box-shadow] duration-150 hover:bg-[var(--button-primary-bg-hover)] hover:shadow-sm active:scale-[0.97]"
                    >
                        {t('talent.coldStart.hire')} →
                    </button>
                </div>
            )}

            {/* 次选：图标回到容器左缘，文字落在第二条锚线上，和主推右侧不再打架。 */}
            {rest.map(template => (
                <div
                    key={template.id}
                    className="mt-7 flex items-center gap-3 border-t border-[var(--line)] pt-4"
                >
                    <span className="grid h-[30px] w-[30px] shrink-0 place-items-center rounded-[9px] bg-[var(--accent-warm-subtle)] text-[var(--accent)]">
                        <WorkspaceIcon icon={template.icon} size={16} />
                    </span>
                    <div className="min-w-0 flex-1">
                        <b className="block text-sm font-semibold text-[var(--ink)]">
                            {template.name}
                        </b>
                        {template.description && (
                            <span className="block truncate text-xs text-[var(--ink-muted)]">
                                {template.description}
                            </span>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={() => onPick(template.id)}
                        className="shrink-0 whitespace-nowrap border-b border-[var(--line-strong)] text-xs text-[var(--ink-secondary)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
                    >
                        {t('talent.coldStart.see', { name: template.name })}
                    </button>
                </div>
            ))}

            <div className="mt-6 flex flex-wrap items-center gap-2 text-xs text-[var(--ink-muted)]">
                <span>{t('talent.coldStart.or')}</span>
                <span className="text-[var(--line-strong)]">·</span>
                <button
                    type="button"
                    onClick={onAddFolder}
                    className="border-b border-[var(--line-strong)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
                >
                    {t('talent.coldStart.addFolder')}
                </button>
                <span className="text-[var(--line-strong)]">·</span>
                <button
                    type="button"
                    onClick={onOpenLibrary}
                    className="border-b border-[var(--line-strong)] text-[var(--ink-secondary)] transition-colors hover:border-[var(--ink)] hover:text-[var(--ink)]"
                >
                    {t('talent.coldStart.importTemplate')}
                </button>
            </div>
        </div>
    );
}

export default function TalentMarket({ onLaunchProject, isStarting, startError, isActive }: TalentMarketProps) {
    const { t } = useTranslation(['launcher', 'settings']);
    const { config, providers, projects, isLoading } = useConfig();
    const cronTimeline = useCronTimeline(isActive);
    // 选内置模板 → 建工作区 + Agent。侧栏的「+」走的是同一条路，不另造一套。
    const { addWorkspace, pathDialogProps, createFromTemplate } = useAddWorkspace();
    const [showTemplates, setShowTemplates] = useState(false);
    // 从冷启动块点进模板库时要预选的那个模板。`null` = 不预选（走历史行为）。
    const [initialTemplateId, setInitialTemplateId] = useState<string | null>(null);
    const openTemplateLibrary = useCallback((templateId: string | null) => {
        setInitialTemplateId(templateId);
        setShowTemplates(true);
    }, []);

    // 每个员工的方向属于**他自己那个工作区**的台账（方向是平台/工作区级的，
    // 不是 Agent 级的）。所以每行的定位句来自各自工作区的 direction，不是当前
    // 选中的那个 —— 否则名册会齐刷刷说「没方向」。
    const [directionsByPath, setDirectionsByPath] = useState<Map<string, OpsDirection>>(new Map());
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
                initial: (project.displayName || project.name || agent.name).trim().slice(0, 1).toUpperCase(),
                color: badgeColorFor(entries.length),
                // The stripe IS the badge colour: two different hues for the same
                // member read as "these are unrelated things".
                stripe: badgeColorFor(entries.length),
                role: project.templateSource === 'builtin'
                    ? t('talent.card.templateRole')
                    : t('talent.card.ownWorkspace'),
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
                direction: null,
            });
        }
        return entries;
    }, [config.agents, projects, providers, t]);

    // 读每个可见工作区的台账（一次 mount 读一轮，本地文件读，N 个工作区）。
    useEffect(() => {
        let cancelled = false;
        const paths = Array.from(new Set(roster.map(entry => entry.workspacePath)));
        if (paths.length === 0) return () => { cancelled = true; };
        void Promise.all(paths.map(async (path) => {
            try {
                const state = await readOpsState(path);
                return [path, state.directions?.[0] ?? null] as const;
            } catch {
                return [path, null] as const;
            }
        })).then(entries => {
            if (cancelled) return;
            const map = new Map<string, OpsDirection>();
            for (const [path, direction] of entries) {
                if (direction) map.set(path, direction);
            }
            setDirectionsByPath(map);
        });
        return () => { cancelled = true; };
    }, [roster]);

    const rosterWithDirection = useMemo<RosterEntry[]>(() => (
        roster.map(entry => ({
            ...entry,
            direction: directionsByPath.get(entry.workspacePath) ?? null,
        }))
    ), [roster, directionsByPath]);

    const counts = useMemo(() => ({
        all: rosterWithDirection.length,
        on: rosterWithDirection.filter(e => e.enabled).length,
        off: rosterWithDirection.filter(e => !e.enabled).length,
        builtin: rosterWithDirection.filter(e => e.builtin).length,
        own: rosterWithDirection.filter(e => !e.builtin).length,
    }), [rosterWithDirection]);

    const visible = useMemo(() => {
        if (filter === 'all') return rosterWithDirection;
        return rosterWithDirection.filter(e =>
            filter === 'on' ? e.enabled
                : filter === 'off' ? !e.enabled
                    : filter === 'builtin' ? e.builtin
                        : !e.builtin,
        );
    }, [rosterWithDirection, filter]);

    // 零名册 = 冷启动。`isLoading` 必须一起判：配置还没读回来时 `projects`
    // 也是空的，只按 counts 判会让这块在启动瞬间闪一下再被真实数据顶掉。
    const isColdStart = !isLoading && counts.all === 0;

    // 两栏的拆分点量的是「这一页真正能分给两栏的宽度」，不是窗口宽度：全局
    // 侧栏会占掉 56–320px，视口宽度里含着这块 —— 侧栏一展开、页面被挤窄，
    // 视口断点还没到，右栏就照样横着摆，把名册压到定位句塌成 0 宽。
    // 宽度变化不重渲染（改 class 而不改 state），否则拖窗口时整页名单跟着重画。
    const layoutRef = useRef<HTMLDivElement>(null);

    useLayoutEffect(() => {
        const element = layoutRef.current;
        if (!element) return;

        const apply = (contentWidth: number) => {
            const stacked = contentWidth < SIDE_BY_SIDE_MIN_WIDTH;
            element.classList.toggle('talent-layout-stacked', stacked);

            // 名册一行的实际宽度：左右排列时是名册那栏（内容宽 - 右栏 - 间距），
            // 上下排列时整块内容都是它的。
            const rowWidth = stacked
                ? contentWidth
                : contentWidth - SIDE_COLUMN_WIDTH - COLUMN_GAP;
            // 方向标签最多吃 30%，留给固定格和定位句的是那 70%。
            const room = rowWidth * (1 - PILLARS_MAX_RATIO);
            // 定位句在主线上放不下就换到下一行：一行扫过去比的是人，不是这句定位。
            element.classList.toggle('talent-rows-compact', room < ROW_FIXED_CELLS + DUTY_MIN_WIDTH);
            // 方向标签是加料：连它都塞不下就先砍它。
            element.classList.toggle('talent-rows-tight', room < ROW_FIXED_CELLS);
        };

        // 内容盒宽度（去掉左右 padding）= 两栏真正能分到的宽度。
        const measure = () => {
            const style = getComputedStyle(element);
            // `|| 0`：拿不到 padding 时（无样式表的环境）按 0 算，别让 NaN 把整条判断废掉。
            const padding = (parseFloat(style.paddingLeft) || 0) + (parseFloat(style.paddingRight) || 0);
            apply(element.clientWidth - padding);
        };

        measure();

        if (typeof ResizeObserver === 'undefined') {
            window.addEventListener('resize', measure);
            return () => window.removeEventListener('resize', measure);
        }

        const observer = new ResizeObserver((entries) => {
            const entry = entries[0];
            if (entry) apply(entry.contentRect.width);
        });
        observer.observe(element);
        return () => observer.disconnect();
        // isColdStart 变了会改 className —— React 重写 class 属性时会把这里手动
        // 加的 stacked 类抹掉，所以跟着它重跑一次。
    }, [isColdStart]);

    // 抽屉：按被点的人读一次该工作区的台账（方向）。
    const openProfile = useCallback(async (entry: RosterEntry) => {
        setDrawerEntry(entry);
        setDrawerOps(null);
        try {
            const state = await readOpsState(entry.workspacePath);
            setDrawerOps(state);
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
            {/* 顶部：标题 + 两个大数字 + 主操作。
                冷启动时后两个都不出现：
                - 大数字会把「0 位在岗 0 个来自内置模板」变成全屏最粗的读点，
                  而这一屏要说的是「先招一个人」，不是「你什么都没有」；
                - 「新建成员」和主推的「招进来」是同一个目的地的两个黑底主按钮，
                  两个等重 CTA 等于没有主操作 —— 冷启动只留主推那一个。 */}
            <header className="flex shrink-0 items-center gap-4 border-b border-[var(--line)] px-6 py-3">
                <h1 className="text-2xl font-semibold tracking-tight text-[var(--ink)]">{t('talent.title')}</h1>
                {!isColdStart && (
                <>
                <span className="whitespace-nowrap text-xs text-[var(--ink-muted)]">
                    <b className="num mr-1 text-3xl font-semibold tracking-tight text-[var(--ink)]">{counts.on}</b>
                    {t('talent.count.on')}
                </span>
                <span className="whitespace-nowrap text-xs text-[var(--ink-muted)]">
                    <b className="num mr-1 text-3xl font-semibold tracking-tight text-[var(--ink)]">{counts.builtin}</b>
                    {t('talent.count.builtin')}
                </span>
                </>
                )}
                <div className="flex-1" />
                {!isColdStart && (
                <button
                    type="button"
                    onClick={() => setShowTemplates(true)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[var(--button-primary-bg)] px-3.5 text-sm font-medium text-[var(--button-primary-text)] transition-colors hover:bg-[var(--button-primary-bg-hover)]"
                >
                    <Sparkles className="h-3.5 w-3.5" />
                    {t('talent.hire')}
                </button>
                )}
            </header>

            {/* 两栏：名册 + 定时任务时间轴。布局用 .talent-layout（index.css）而不是
                Tailwind 断点 —— 断点依赖 CSS 视口宽度，实测它和窗口宽度对不上时
                右栏会被推到窗口外而不是折到下方。窄了改上下排列这件事也不交给
                视口断点：上面那个 effect 量的是这一页自己的宽度，侧栏占掉多少
                都算进去了。
                冷启动时右栏不渲染：一个 Agent 都没有的时候，「定时任务执行 /
                还没有记录」占掉三分之一宽度，却没有任何东西可看，反而把「先招
                一个人」挤窄。 */}
            <div
                ref={layoutRef}
                className={isColdStart ? 'talent-layout talent-layout-coldstart' : 'talent-layout'}
            >
                {/* 名册 */}
                <section data-talent-main aria-label={t('talent.title')}>
                    {/* 筛选条在冷启动时没有意义：一个筛选项、计数全 0，
                        只是给一块空区域加了个看起来能点的控件。 */}
                    {!isColdStart && (
                    <div className="mb-3 flex flex-wrap gap-1.5">
                        {(['all', 'on', 'off', 'builtin', 'own'] as const)
                            // 计数为 0 的筛选项没有意义（占位还让人以为漏了人）。
                            .filter(key => key === 'all' || counts[key] > 0)
                            .map(key => (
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
                    )}

                    {/* 冷启动竖排居中、横排仍贴左：纵向把开场白放进版面里（而不是
                        顶在左上角留一大片空），横向保持与页头「团队」同一条左缘 ——
                        居中会把它推离页头，读起来像另一个页面。 */}
                    <div className={isColdStart
                        ? 'talent-roster flex min-h-0 flex-1 flex-col justify-center overflow-y-auto pb-10'
                        : 'talent-roster flex min-h-0 flex-1 flex-col overflow-y-auto pb-6'}>
                        {isColdStart ? (
                            <ColdStartTemplates
                                templates={PRESET_TEMPLATES}
                                onPick={openTemplateLibrary}
                                onAddFolder={addWorkspace}
                                onOpenLibrary={() => openTemplateLibrary(null)}
                            />
                        ) : (
                        <>
                        {visible.map(entry => (
                            <RosterRow
                                key={entry.agent.id}
                                entry={entry}
                                onStart={() => startChat(entry)}
                                onProfile={() => void openProfile(entry)}
                            />
                        ))}

                        {/* 空位：从模板新建，或把现有文件夹指定成一个成员。
                            两条路都在这里 —— 和侧栏的「+」是同一个菜单组件。 */}
                        <article className="flex flex-col items-center justify-center gap-2 border-t border-dashed border-[var(--line-strong)] px-4 py-6 text-center">
                            <button
                                type="button"
                                onClick={() => setShowTemplates(true)}
                                className="grid h-[42px] w-[42px] place-items-center rounded-full border border-dashed border-[var(--line-strong)] text-[var(--ink-muted)] transition-colors hover:border-[var(--ink-muted)] hover:text-[var(--ink)]"
                                aria-label={t('talent.slot.title')}
                            >
                                <Users className="h-4 w-4" />
                            </button>
                            <span className="text-sm text-[var(--ink-secondary)]">{t('talent.slot.title')}</span>
                            <span className="max-w-[320px] text-xs leading-relaxed text-[var(--ink-muted)]">
                                {t('talent.slot.hint')}
                            </span>
                            <AddWorkspaceMenu
                                onAddFolder={addWorkspace}
                                onCreateFromTemplate={() => setShowTemplates(true)}
                            />
                        </article>
                        </>
                        )}
                    </div>
                </section>

                {/* 右栏：定时任务执行时间轴。运营方向不在这 ——
                    方向是「选内容角度」的输入，已经在每行的定位句里出现过一次，
                    再摆一块卡片只是重复。 */}
                {!isColdStart && (
                <aside data-talent-side aria-label={t('talent.panel.cronRuns')}>
                    <section>
                        <div className="mb-1 flex items-baseline justify-between">
                            <h2 className="text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                                {t('talent.panel.cronRuns')}
                            </h2>
                            <button
                                type="button"
                                onClick={() => window.dispatchEvent(new CustomEvent(CUSTOM_EVENTS.OPEN_TASK_CENTER))}
                                className="text-xs text-[var(--ink-muted)] underline-offset-2 hover:text-[var(--ink)] hover:underline"
                            >
                                {t('talent.panel.cronAll')}
                            </button>
                        </div>
                        <p className="mb-2 text-xs text-[var(--ink-muted)]">{t('talent.panel.cronHint')}</p>
                        <CronTimeline entries={cronTimeline} />
                    </section>
                </aside>
                )}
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

            {/* 「新建成员」= 从内置模板建一个工作区 + Agent（侧栏的「+」用的是同一条路）。
                原来这里跳设置页的 Agent 区块 —— 那是去改已有成员，不是新建。 */}
            {showTemplates && (
                <TemplateLibraryDialog
                    onCreateWorkspace={createFromTemplate}
                    onClose={() => setShowTemplates(false)}
                    initialTemplateId={initialTemplateId}
                />
            )}
            {pathDialogProps && <PathInputDialog {...pathDialogProps} />}
        </div>
    );
}

interface RosterRowProps {
    entry: RosterEntry;
    onStart: () => void;
    onProfile: () => void;
}

/** 名册的一行 = 一个员工。横向排列：一行扫过去就能比。 */
function RosterRow({ entry, onStart, onProfile }: RosterRowProps) {
    const { t } = useTranslation('launcher');
    const pillars = entry.direction?.pillars ?? [];
    return (
        <article
            className="talent-row group relative flex items-center gap-4 border-t border-[var(--line)] py-3 pl-6 pr-2 transition-colors hover:bg-[var(--hover-bg)]"
            data-role={`${entry.enabled ? 'on' : 'off'} ${entry.builtin ? 'builtin' : 'own'}`}
        >
            <span
                aria-hidden="true"
                className="absolute left-0 top-1/2 h-[26px] w-1 -translate-y-1/2 rounded-full transition-all group-hover:h-10 group-hover:w-[7px]"
                style={{ background: entry.stripe }}
            />
            <span
                className="grid h-[46px] w-[46px] shrink-0 place-items-center overflow-hidden rounded-lg text-lg font-semibold text-white shadow-[0_3px_8px_-4px_rgb(28_22_18/0.45)]"
                style={{ background: entry.color }}
            >
                {entry.initial}
            </span>
            <span className="w-[190px] shrink-0 min-w-0">
                <span className="block truncate text-sm font-semibold leading-tight text-[var(--ink)]">{entry.name}</span>
                <span className="mt-0.5 block truncate text-xs text-[var(--ink-muted)]">{entry.role}</span>
            </span>
            <span className="shrink-0 whitespace-nowrap text-xs text-[var(--ink-muted)]">
                {entry.enabled
                    ? t('talent.card.on')
                    : t('talent.card.off')}
            </span>
            <span className="talent-row-duty min-w-0 flex-1 truncate text-sm text-[var(--ink-secondary)]">
                {entry.direction?.positioning || t('talent.card.noDirectionHint')}
            </span>
            {pillars.length > 0 && (
                <span className="talent-row-pillars flex max-w-[30%] shrink-0 gap-1.5 overflow-hidden">
                    {pillars.map(pillar => (
                        <span
                            key={pillar}
                            className="whitespace-nowrap rounded-full border border-[var(--line)] bg-[var(--paper-elevated)] px-2.5 py-1.5 text-xs leading-none text-[var(--ink-muted)]"
                        >
                            {pillar}
                        </span>
                    ))}
                </span>
            )}
            <span className="flex w-[148px] shrink-0 items-center justify-end gap-1">
                {entry.enabled ? (
                    <button
                        type="button"
                        onClick={onStart}
                        className="inline-flex h-7 items-center gap-1 rounded-md px-0.5 text-xs font-medium text-[var(--ink-secondary)] transition-colors group-hover:text-[var(--accent-strong)]"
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
            </span>
        </article>
    );
}

/** 定时任务执行时间轴：按任务分组，点一条进入那次的会话。 */
function CronTimeline({ entries }: { entries: CronTimelineEntry[] }) {
    const { t } = useTranslation('launcher');
    const [collapsed, setCollapsed] = useState<Set<string>>(() => new Set());
    if (entries.length === 0) {
        return <p className="text-xs text-[var(--ink-muted)]">{t('talent.panel.cronEmpty')}</p>;
    }
    const toggle = (id: string) => setCollapsed(prev => {
        const next = new Set(prev);
        if (next.has(id)) next.delete(id); else next.add(id);
        return next;
    });
    return (
        <div className="flex flex-col">
            {entries.map(entry => (
                <section key={entry.task.id} className="border-t border-[var(--line)] py-2">
                    <button
                        type="button"
                        onClick={() => toggle(entry.task.id)}
                        aria-expanded={!collapsed.has(entry.task.id)}
                        className="flex w-full flex-col gap-0.5 rounded-md text-left"
                    >
                        {/* Two lines, not one: the mockup's task names are short and its
                            workspace names are one word, but a real workspace is
                            "hamuna-agent-desktop" — on a single line the task name got
                            squeezed to "Me…". The task name is the subject, so it gets
                            its own line and the meta (workspace · last run) sits below. */}
                        <span className="flex items-center gap-2">
                            <span
                                aria-hidden="true"
                                className="grid h-[18px] w-[18px] shrink-0 place-items-center rounded-full text-xs font-semibold text-white"
                                style={{ background: badgeColorFor(entry.task.id.length + entry.name.charCodeAt(0)) }}
                            >
                                {entry.name.slice(0, 1).toUpperCase()}
                            </span>
                            <span className="min-w-0 flex-1 truncate text-sm font-semibold text-[var(--ink)]">
                                {entry.name}
                            </span>
                        </span>
                        <span className="flex items-baseline gap-2 pl-[26px]">
                            <span className="min-w-0 flex-1 truncate text-xs text-[var(--ink-muted)]">
                                {entry.workspace}
                            </span>
                            <span className="shrink-0 font-mono text-xs text-[var(--ink-muted)]">
                                {formatRunTime(entry.runs[0].ts)}
                            </span>
                            <ChevronRight
                                className={`h-3 w-3 shrink-0 translate-y-[2px] text-[var(--ink-muted)] transition-transform ${collapsed.has(entry.task.id) ? '' : 'rotate-90'}`}
                                aria-hidden="true"
                            />
                        </span>
                    </button>
                    <div className={`mt-1 flex flex-col ${collapsed.has(entry.task.id) ? 'hidden' : ''}`}>
                        {entry.runs.map(run => (
                            <button
                                key={run.ts}
                                type="button"
                                onClick={() => window.dispatchEvent(new CustomEvent(CUSTOM_EVENTS.OPEN_SESSION_IN_NEW_TAB, {
                                    detail: {
                                        sessionId: entry.task.sessionId,
                                        workspacePath: entry.task.workspacePath,
                                    },
                                }))}
                                className="flex items-baseline gap-2 rounded-md px-1 py-1 text-left transition-colors hover:bg-[var(--hover-bg)]"
                            >
                                <span className="shrink-0 font-mono text-xs text-[var(--ink-muted)]">
                                    {formatRunTime(run.ts).slice(-5)}
                                </span>
                                <span className={`shrink-0 text-xs ${run.ok ? 'text-[var(--success)]' : 'text-[var(--error)]'}`}>
                                    {run.ok ? t('talent.panel.cronOk') : t('talent.panel.cronFail')}
                                </span>
                                <span className="shrink-0 text-xs text-[var(--ink-muted)]">
                                    {formatDuration(run.durationMs)}
                                </span>
                                {(run.content || run.error) && (
                                    <span className="min-w-0 flex-1 truncate text-xs text-[var(--ink-muted)]">
                                        {run.error || run.content}
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>
                </section>
            ))}
        </div>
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
                    <span
                        className="grid h-11 w-11 shrink-0 place-items-center overflow-hidden rounded-lg text-lg font-semibold text-white"
                        style={{ background: entry.color }}
                    >
                        {entry.initial}
                    </span>
                    <span className="min-w-0 flex-1">
                        <span className="block truncate text-lg font-semibold text-[var(--ink)]">{entry.name}</span>
                        <span className="block truncate text-xs text-[var(--ink-muted)]">{entry.role}</span>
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
                        <dl className="grid grid-cols-[84px_minmax(0,1fr)] gap-x-2.5 gap-y-1.5 text-xs">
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
                        </dl>
                    </section>

                    {direction && (
                        <section className="py-4">
                            <h3 className="mb-2 text-xs font-semibold uppercase tracking-[0.06em] text-[var(--ink-muted)]">
                                {t('talent.drawer.direction')}
                            </h3>
                            <dl className="grid grid-cols-[84px_minmax(0,1fr)] gap-x-2.5 gap-y-1.5 text-xs">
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
