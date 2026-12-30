import { Fragment, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Check, ChevronLeft, MoreHorizontal, Pencil, Plus, X } from 'lucide-react';

import {
  getSocialPlatform,
  loginCookieGroup,
  type SocialPlatformId,
} from '../../../shared/socialPlatforms';
import type {
  OpsAspect,
  OpsAsset,
  OpsContentType,
  OpsBenchmark,
  OpsContentForm,
  OpsDomainId,
  OpsReview,
  OpsRun,
  OpsSettings,
  OpsState,
  OpsTopic,
} from '../../../shared/ops';
import { OPS_DOMAIN_IDS } from '../../../shared/ops';
import {
  deriveOpsView,
  latestUnfinishedRun,
  type OpsAssetView,
  type OpsDarkCard as OpsDarkCardData,
  type OpsDirectionRow,
  type OpsDirectionView,
  type OpsReviewView,
  type OpsScheduleView,
  type OpsTopicView,
  type OpsView,
} from '../../../shared/ops-derive';
import {
  clockTime,
  formatInteger,
  platformLabel,
  shortDate,
  viewsWord,
  weekdayShort,
} from './opsFormat';
import OpsHero from './OpsHero';
import OpsReviewPane from './OpsReviewPane';
import { OpsDistCard, OpsPoolCard } from './OpsCards';
import { OpsFinalizeCard } from './OpsFinalizeCard';
import { OpsDirectionCard } from './OpsDirectionCard';
import { DirectionBriefForm, DirectionGenreForm } from './DirectionBriefForm';
import { OpsAccountLogin, OpsAccounts } from './OpsAccounts';
import { OpsBenchmarks, BenchmarkForm } from './OpsBenchmarks';
import { OpsClues } from './OpsClues';
import { OpsHits } from './OpsHits';
import { OpsMaterials } from './OpsMaterials';
import { OpsRuns, type OpsRunsEditTarget } from './OpsRuns';
import OpsMediaCenter from './OpsMediaCenter';
import { OpsSettingsPane } from './OpsSettingsPane';
import OpsWizard, { OPS_WIZARD_STEPS, type OpsWizardStep } from './OpsWizard';
import { readOpsSettings, useOpsState } from './useOpsState';
import { AssetForm, ReviewForm, TopicForm, TopicStartForm } from './OpsForms';
import { opsDelete, opsErrorMessage, opsUpsert } from './opsWrite';
import { useToastOptional } from '@/components/Toast';
import ConfirmDialog from '@/components/ConfirmDialog';
import { Popover } from '@/components/ui/Popover';
import { useCloseLayer } from '@/hooks/useCloseLayer';
import './ops.css';

/**
 * 运营视图：选题 / 素材 / 排期 / 复盘 四域台账。
 *
 * 写入（Phase 6）：增删改走 `cmd_ops_upsert` / `cmd_ops_delete` 补丁语义。
 * **没有乐观更新** —— 写成功后 Rust emit `ops:changed`，面板经 useOpsState
 * 重读权威快照；写者本地再养一份 state 就是两套真相。
 *
 * 四域共用一副外壳：顶栏胶囊切域 / Hero 结论句 + 指标带 + 动作 / 卡片网格 /
 * 右栏深墨主角卡。差别只在内容与口径，口径全部来自 `shared/ops-derive.ts`，
 * 这里不做计算。
 */
/** 顶栏一层：五段流水线（台账）之外，只有四个辅助视图、一个媒体中心和一个设置。 */
type OpsPane = 'domains' | 'accounts' | 'clues' | 'hits' | 'materials' | 'runs' | 'media' | 'settings';


export default function OpsPanel({
  workspace,
  onClose,
  onSendToAgent,
  wizardStep,
  onWizardStep,
  onWizardDone,
  onWizardDefer,
}: {
  workspace: string;
  onClose: () => void;
  /**
   * 把一条普通用户消息送进本 Tab 的会话。
   *
   * 方向域需要它：结构化方向是 Agent 的活，面板只负责把「这句话 + 纪律」
   * 交给它。**不在这里拼 CLI 命令** —— 拼了就是把 skill 的步骤复制进组件，
   * 那边改一步这里就错一步。
   */
  onSendToAgent: (text: string) => void;
  /** 向导当前步骤。`undefined` = 不在向导模式。 */
  wizardStep?: OpsWizardStep;
  /** 切换向导步骤。传 `undefined` = 退出向导，回到台账。 */
  onWizardStep?: (step: OpsWizardStep | undefined) => void;
  /** 向导走完：父组件记下「这个工作区引导过了」。 */
  onWizardDone?: () => void;
  /**
   * 向导里的「以后再说」：父组件记下标记并关掉面板。
   *
   * 没给这个回调时退回「走完」—— 点下去不能什么也不发生。
   */
  onWizardDefer?: () => void;
}) {
  const { t, i18n } = useTranslation('chat');
  /** 顶栏品牌位的副标题：这个面板读的是谁的台账。取路径末段（Win / POSIX 都认）。 */
  const workspaceName = useMemo(
    () => workspace.split(/[\\/]/).filter(Boolean).pop() ?? '',
    [workspace],
  );
  // 展开动效：先挂载再翻 class，否则 transition 不会播（与知识看板同一手法）。
  const [unfolded, setUnfolded] = useState(false);
  useEffect(() => {
    const raf = requestAnimationFrame(() => setUnfolded(true));
    return () => cancelAnimationFrame(raf);
  }, []);
  const [domain, setDomain] = useState<OpsDomainId>('topic');
  // 账号、线索、素材库不是流水线域，不塞进 `OPS_DOMAIN_IDS`：那是「选题 / 素材 / 排期 /
  // 复盘 / 方向」的流水线，这几样是工作区辅助视图。顶栏按钮切过去，胶囊行让位给「返回」。
  // **默认落在轮次。** 人打开运营面板问的第一个问题是「最近这一轮做了什么」，
  // 不是「给我四张可写的表」。四域没有消失，只是降成顶栏的台账入口。
  const [pane, setPane] = useState<OpsPane>('runs');
  /** 正在登录的平台。非空 = 面板让给浏览器。 */
  const [loginPlatform, setLoginPlatform] = useState<SocialPlatformId | null>(null);
  /**
   * 点了「重新登录」但还没确认的平台。确认框开着 = 面板还留在台账里。
   */
  const [reloginTarget, setReloginTarget] = useState<SocialPlatformId | null>(null);
  /**
   * 这一次是「重新登录」：接管时要先清掉这些 cookie 域。
   *
   * 与 `loginPlatform` 分开存，是因为「登录哪个平台」和「这次要不要先退出」
   * 是两件事 —— 第一次登录没有可退出的会话，没什么可清的。
   */
  const [relogin, setRelogin] = useState<{ platform: SocialPlatformId; domains: string[] } | null>(
    null,
  );
  const [form, setForm] = useState<FormRequest | null>(null);
  /** 「手动新建」撞见上一轮还没收尾：先确认要不要删掉它再开新轮。 */
  const [runGate, setRunGate] = useState<{ run: OpsRun; next: NewRequest } | null>(null);
  /** 方向动作一个在飞时冻结全部方向按钮，避免连点写出两个修订。 */
  const [directionBusy, setDirectionBusy] = useState(false);
  const [deleting, setDeleting] = useState<{
    kind: 'topic' | 'asset' | 'clue' | 'hit' | 'benchmark' | 'run';
    id: string;
    title: string;
  } | null>(null);
  const { state, loading, error, reload } = useOpsState(workspace);
  const toast = useToastOptional();

  /**
   * 设置视图要的是**生效值**（含存量迁移），不是 `state.settings`（可能是
   * `null`）。按 `state` 重新拉一次：`null` 与「全关」是两件事，只有 Rust 的
   * `workspace_settings` 分得清。每次台账变化都重读，读写共用同一条刷新信号。
   */
  const [settings, setSettings] = useState<OpsSettings | null>(null);
  useEffect(() => {
    let cancelled = false;
    if (pane !== 'settings') return;
    void (async () => {
      try {
        const next = await readOpsSettings(workspace);
        if (!cancelled) setSettings(next);
      } catch {
        // 读失败就保持上一份；写入会经 toast 报错，这里不再重复打扰。
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [pane, workspace, state]);

  /** 向导模式：顶栏换成步骤条，主体交给 OpsWizard。 */
  const inWizard = wizardStep !== undefined && onWizardStep !== undefined;

  /**
   * 顶栏那个「返回」按层退：先退出登录接管回账号清单，再从账号清单回四域台账。
   * 两层共用一个按钮，是因为它们是同一次「往回走」的两步 —— 分成两个按钮会
   * 让用户以为「返回」有两种含义。
   */
  const goBack = useCallback(() => {
    if (loginPlatform) {
      setLoginPlatform(null);
      return;
    }
    setPane('domains');
  }, [loginPlatform]);

  // 顶栏的辅助视图入口。已经停在这个视图时再点一次退回台账 —— 同一颗按钮
  // 既是「去这里」也是「离开这里」，不需要额外的返回按钮。
  // 宽容器里四个按钮平铺；窄容器里（ops.css @container）收成一个图标 + 下拉，
  // 否则它们会被顶栏横向滚动挤出视野。
  const auxEntries: [Exclude<OpsPane, 'domains' | 'media'>, string][] = [
    ['clues', 'ops.clue.open'],
    ['hits', 'ops.hit.open'],
    ['accounts', 'ops.account.open'],
    ['materials', 'ops.material.open'],
  ];
  const togglePane = (target: Exclude<OpsPane, 'domains' | 'media'>) =>
    setPane(pane === target ? 'domains' : target);
  const auxEntry = (target: Exclude<OpsPane, 'domains' | 'media'>, labelKey: string) => (
    <button
      type="button"
      className="ops-ghost"
      aria-pressed={pane === target}
      onClick={() => togglePane(target)}
    >
      {t(labelKey)}
    </button>
  );
  const [auxOpen, setAuxOpen] = useState(false);
  /** 复盘页按平台筛选（点平台卡切换；`null` = 全部平台）。 */
  const [reviewPlatform, setReviewPlatform] = useState<SocialPlatformId | null>(null);
  const auxBtnRef = useRef<HTMLButtonElement>(null);
  /**
   * ≤460 时「媒体中心 / 设置」也收进「⋯」菜单：390 宽下两颗工具按钮跟品牌、
   * 更多、关闭挤同一行，每颗点击目标只有 ~50px，`×` 贴着「设置」经常误触。
   * 用 ResizeObserver 实测面板宽，菜单项只在窄时才出现在 DOM 里（宽时两颗
   * 按钮本来就平铺可见，菜单里再摆一份是重复控制）。
   */
  const rootRef = useRef<HTMLDivElement>(null);
  const [narrow, setNarrow] = useState(false);
  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (typeof width === 'number') setNarrow(width <= 460);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  const narrowTools: [OpsPane, string][] = [
    ['media', 'ops.media.title'],
    ['settings', 'ops.settings.open'],
  ];
  const auxLabelKey =
    auxEntries.find(([target]) => pane === target)?.[1] ??
    (narrow && pane === 'media'
      ? 'ops.media.title'
      : narrow && pane === 'settings'
        ? 'ops.settings.open'
        : null);
  const auxActive = auxLabelKey !== null;

  const notify = useCallback(
    (message: string) => {
      toast?.success(message);
    },
    [toast],
  );

  const fail = useCallback(
    (err: unknown) => {
      toast?.error(t('ops.toast.saveFailed', { reason: opsErrorMessage(err) }));
    },
    [toast, t],
  );

  /**
   * 台账里点「新建选题 / 新建素材」：先看最新一轮收没收尾。
   * 没收尾 → 弹确认（删旧轮并开新轮 / 取消）；已收尾或没有轮次 → 直接以「新轮」模式开表单。
   * 轮次竖轴上的「再加一条」不走这里：那是往指定那一轮里补产出。
   */
  const requestNew = useCallback(
    (next: NewRequest) => {
      const open = latestUnfinishedRun(state.runs);
      if (open) {
        setRunGate({ run: open, next });
      } else {
        setForm(freshRunForm(next));
      }
    },
    [state.runs],
  );

  /**
   * 点「去登录 / 重新登录」。
   *
   * 台账里没有登录记录 = 第一次登录，没有可退出的会话，直接接管。
   * 有记录 = 有一场会话要退出 → 先把风险说清楚，用户点了才清。
   */
  const startLogin = useCallback(
    (platform: SocialPlatformId) => {
      const account = state.accounts.find((a) => a.platform === platform);
      const loginState = account?.loginState ?? 'unknown';
      if (loginState === 'unknown') {
        setRelogin(null);
        setLoginPlatform(platform);
        return;
      }
      setReloginTarget(platform);
    },
    [state.accounts],
  );

  /** 确认「退出并重新登录」：记住要清哪些域，然后进接管。 */
  const confirmRelogin = useCallback(() => {
    const target = reloginTarget;
    setReloginTarget(null);
    if (!target) return;
    setRelogin({ platform: target, domains: loginCookieGroup(getSocialPlatform(target)).domains });
    setLoginPlatform(target);
  }, [reloginTarget]);

  /**
   * cookie 清完了：台账改成「已失效」。
   *
   * 受牵连的兄弟平台一起改 —— 它们的会话是同一条 cookie，清掉就是真掉线了。
   * 台账还写着「已登录」而发布时撞登录墙，比多登一次号糟得多。
   */
  const onReloginCleared = useCallback(async () => {
    if (!relogin) return;
    const platform = getSocialPlatform(relogin.platform);
    const siblings = loginCookieGroup(platform).siblings;
    const now = new Date().toISOString();
    try {
      for (const id of [platform.id, ...siblings]) {
        // 兄弟平台里只有「本来记着已登录」的那些要改：没记录过的平台本来
        // 就是未登录，凭空给它记一条「已失效」是造了个没发生过的状态。
        const account = state.accounts.find((a) => a.platform === id);
        if (id !== platform.id && account?.loginState !== 'success') continue;
        await opsUpsert(workspace, {
          kind: 'account',
          platform: id,
          loginState: 'expired',
          lastCheckedAt: now,
        });
      }
    } catch (err) {
      // 台账写失败不牵连已经完成的退出：cookie 真的没了，账本没跟上而已。
      fail(err);
    }
  }, [relogin, state.accounts, workspace, fail]);

  /** 确认框里那段风险说明。 */
  const reloginMessage = useMemo(() => {
    if (!reloginTarget) return '';
    const platform = platformLabel(t, reloginTarget);
    const siblings = loginCookieGroup(getSocialPlatform(reloginTarget)).siblings;
    if (siblings.length === 0) {
      return t('ops.account.reloginRisk', { platform });
    }
    const others = new Intl.ListFormat(i18n.language, {
      style: 'short',
      type: 'conjunction',
    }).format(siblings.map((id) => platformLabel(t, id)));
    return t('ops.account.reloginRiskShared', { platform, others });
  }, [reloginTarget, t, i18n.language]);

  // `now` 只在数据或域变化时重算：每次 render 都 new Date() 会让派生结果不稳，
  // 且 useMemo 依赖里塞 Date 等于每帧失效。
  const view = useMemo(() => deriveOpsView(state, domain, new Date()), [state, domain]);
  // 选中的平台若在数据变化后消失了（复盘被删），自然回落到「全部平台」。
  const reviewScope =
    view.domain === 'review' && reviewPlatform
      ? (view.platforms.find((p) => p.platform === reviewPlatform) ?? null)
      : null;
  // 轮次视图的「现在」。和 view 同一个理由：台账变了才重算，否则每次 render
  // 都换一个新 Date，下游的派生 memo 会每帧失效。
  // eslint-disable-next-line react-hooks/exhaustive-deps -- 依赖 `state` 就是"台账变了才重算"，函数体刻意不读它
  const runsNow = useMemo(() => new Date(), [state]);

  /** 建议卡「写进规则」：proposed → active，原地完成，不弹窗。 */
  const activateRule = useCallback(
    async (ruleId: string) => {
      try {
        await opsUpsert(workspace, { kind: 'rule', id: ruleId, status: 'active' });
        notify(t('ops.toast.ruleActivated'));
      } catch (err) {
        fail(err);
      }
    },
    [workspace, notify, fail, t],
  );

  /**
   * 把一行方向交给 Agent。
   *
   * 消息里放的是**人的原话 + 要 Agent 做什么**，不放字段清单：结构化口径在
   * `ops-direction` skill 里，那边改口径这里不用跟着改。平台 id 必须带上 ——
   * 会话里可能有多个账号，Agent 从对话里推不出用户在说哪一个。
   */
  const askAgentAboutDirection = useCallback(
    async (row: OpsDirectionRow) => {
      setDirectionBusy(true);
      try {
        // 先在台账里记下「派过工」，再把活派出去。
        //
        // 顺序反过来就留下一个说不清的状态：Agent 已经在整了，台账却没记下派过
        // 那一行只能显示「等 Agent」——可派工那一刻到底有没有发生，没人知道。
        // 记下它，这一行才能说清「现在等谁」。
        await opsUpsert(workspace, {
          kind: 'direction',
          platform: row.platform,
          dispatch: true,
        });
      } catch (err) {
        // 没记上派工就不派活：台账与实际脱节比晚一步更糟。
        fail(err);
        return;
      } finally {
        setDirectionBusy(false);
      }
      onSendToAgent(
        t('ops.direction.askAgent', {
          platform: t(`settings:accounts.platform.${row.platform}`),
          platformId: row.platform,
          brief: row.brief.trim(),
        }),
      );
    },
    [fail, onSendToAgent, t, workspace],
  );

  /** 采纳 / 驳回修订。两种都是 store 侧一个动作键，不再发字段值。 */
  const resolveProposal = useCallback(
    async (row: OpsDirectionRow, action: 'accept' | 'reject') => {
      setDirectionBusy(true);
      try {
        await opsUpsert(workspace, {
          kind: 'direction',
          platform: row.platform,
          [action === 'accept' ? 'acceptProposal' : 'rejectProposal']: true,
        });
        notify(
          action === 'accept'
            ? t('ops.toast.proposalAccepted')
            : t('ops.toast.proposalRejected'),
        );
      } catch (err) {
        fail(err);
      } finally {
        setDirectionBusy(false);
      }
    },
    [workspace, notify, fail, t],
  );

  /**
   * 开工派工：把一条选题交给 Agent 生成内容。
   *
   * 台账先写、活后派 —— 顺序反过来就留下一条说不清的状态：Agent 已经在做
   * 了，台账里却没有形态，那条记录既不能再开工，Agent 也不知道这份形态是
   * **人要的**还是它自己想的（这两者的钱不是一回事）。没写上就不派工：
   * 台账与实际脱节比晚一步更糟。
   */
  const startTopic = useCallback(
    (topic: OpsTopic, form: OpsContentForm, aspect: OpsAspect | null, assetId: string) => {
      onSendToAgent(
        t('ops.form.start.brief', {
          title: topic.title,
          platform: t(`settings:accounts.platform.${topic.platform}`),
          form: t(`ops.form.kind.${form}`),
          aspect: aspect ? `（${aspect}）` : '',
          assetId,
        }),
      );
      notify(t('ops.toast.topicStarted'));
    },
    [notify, onSendToAgent, t],
  );

  return (
    <div
      className={`ops ops-pop ${unfolded ? 'ops-pop-open' : ''} ${
        loginPlatform ? 'ops-takeover-mode' : ''
      }`}
      ref={rootRef}
    >
      <header className="ops-top">
        {/* 接管中：面板整个让给浏览器，只留一个「返回」出口。 */}
        {loginPlatform ? (
          <button type="button" className="ops-ghost" onClick={goBack}>
            <ChevronLeft size={14} aria-hidden="true" />
            {t('ops.back')}
          </button>
        ) : (
          <>
            {/* 品牌位：面板名 + 当前工作区。工作区名是「这是谁的台账」的唯一线索，
                没有它，两块工作区各自打开的面板长得一模一样。 */}
            <div className="ops-brand">
              <b>{t('ops.title')}</b>
              {workspaceName && <span>{workspaceName}</span>}
            </div>
            <div className="ops-navwrap">
              {inWizard ? (
                <div className="ops-steps" role="tablist" aria-label={t('ops.wizard.title')}>
                  {OPS_WIZARD_STEPS.map((id, i) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={wizardStep === id}
                      onClick={() => onWizardStep?.(id)}
                    >
                      <span className="n" aria-hidden="true">
                        {i + 1}
                      </span>
                      {t(`ops.wizard.step.${id}`)}
                    </button>
                  ))}
                </div>
              ) : (
                <div className="ops-pills" role="tablist" aria-label={t('ops.title')}>
                  {/* 轮次排第一：打开面板的默认视图，也是「最近干了什么」的入口。
                      四域胶囊退到它后面 —— 还在同一排，但不再是首屏主角。 */}
                  <button
                    type="button"
                    role="tab"
                    className="ops-pill-lead"
                    aria-selected={pane === 'runs'}
                    onClick={() => setPane('runs')}
                  >
                    {t('ops.run.open')}
                  </button>
                  {/* 分组线：轮次 = 这一轮；五域 = 这类东西整体；
                      媒体中心 + 设置 = 面板自己的配置。三种时间尺度。 */}
                  <span className="ops-sep" aria-hidden="true" />
                  {/* 五颗域胶囊都留着，**但不再只是「记账入口」**。
                      选题 / 素材 / 复盘的日常读、改已经搬进轮次竖轴（每行一支铅笔）；
                      这五颗的价值在于各自的**全量视图**：复盘的趋势图与规律卡、素材池
                      按停滞天数排、选题池按平台分组。竖轴是「这一轮做了什么」，胶囊是
                      「这类东西整体什么样」—— 两件事，删掉任何一边都会缺一块。 */}
                  {OPS_DOMAIN_IDS.map((id) => (
                    <button
                      key={id}
                      type="button"
                      role="tab"
                      aria-selected={pane === 'domains' && domain === id}
                      onClick={() => {
                        // 从媒体中心点域胶囊要一并回到台账，否则只换了 domain，
                        // 主体还停在媒体中心 —— 点了没反应。
                        setPane('domains');
                        setDomain(id);
                      }}
                    >
                      {t(`ops.domain.${id}`)}
                    </button>
                  ))}
                </div>
              )}
            </div>
            {/* 工具区：媒体中心 / 设置 / 辅助视图 / 关闭。和六颗胶囊分开——
                胶囊回答「现在看哪一块」，工具区回答「面板本身怎么配」。 */}
            <div className="ops-tools">
              {auxActive && (
                <span className="ops-aux-cur">{t(auxLabelKey ?? 'ops.aux.more')}</span>
              )}
              {inWizard ? (
                <button
                  type="button"
                  className="ops-ghost"
                  onClick={() => onWizardStep?.(undefined)}
                >
                  {t('ops.wizard.exit')}
                </button>
              ) : (
                <>
                  {/* 媒体中心不是流水线域：它展示远端平台的实时状态，不进
                      `deriveOpsView` 的域派生。摆在工具区，是因为用户找的是
                      「面板里的一块」，不是「另一个页面」。 */}
                  <button
                    type="button"
                    role="tab"
                    className="ops-ghost ops-tool-btn"
                    aria-selected={pane === 'media'}
                    onClick={() => setPane('media')}
                  >
                    {t('ops.media.title')}
                  </button>
                  {/* 设置也是「面板里的一块」：它是这个工作区要不要自动跑的总闸。 */}
                  <button
                    type="button"
                    role="tab"
                    className="ops-ghost ops-tool-btn"
                    aria-selected={pane === 'settings'}
                    onClick={() => setPane('settings')}
                  >
                    {t('ops.settings.open')}
                  </button>
                  <span className="ops-tool-sep" aria-hidden="true" />
                  {/* 三个辅助视图跟域胶囊平级：进了辅助视图域胶囊还在，
                      点任意一个就回台账。pressed 态表示当前正停在这个视图；
                      再点一次退回台账。宽容器平铺，窄容器收进「更多」菜单。 */}
                  <>
                    <div className="ops-aux-inline">
                      {auxEntries.map(([target, labelKey]) => (
                        <Fragment key={target}>{auxEntry(target, labelKey)}</Fragment>
                      ))}
                    </div>
                    <div className="ops-aux-menu">
                      <button
                        ref={auxBtnRef}
                        type="button"
                        className="ops-ghost ops-aux-trigger"
                        aria-label={t('ops.aux.more')}
                        title={t('ops.aux.more')}
                        aria-haspopup="menu"
                        aria-expanded={auxOpen}
                        aria-pressed={auxActive}
                        onClick={() => setAuxOpen((v) => !v)}
                      >
                        <MoreHorizontal size={16} aria-hidden="true" />
                      </button>
                      <Popover
                        open={auxOpen}
                        onClose={() => setAuxOpen(false)}
                        anchorRef={auxBtnRef}
                        placement="bottom-end"
                        className="ops-aux-pop"
                        style={{ minWidth: 140 }}
                      >
                        {narrow &&
                          narrowTools.map(([target, labelKey]) => {
                            const active = pane === target;
                            return (
                              <button
                                key={target}
                                type="button"
                                role="menuitemradio"
                                aria-checked={active}
                                className="ops-aux-item"
                                onClick={() => {
                                  setAuxOpen(false);
                                  setPane(target);
                                }}
                              >
                                <Check size={14} aria-hidden="true" />
                                {t(labelKey)}
                              </button>
                            );
                          })}
                        {auxEntries.map(([target, labelKey]) => {
                          const active = pane === target;
                          return (
                            <button
                              key={target}
                              type="button"
                              role="menuitemradio"
                              aria-checked={active}
                              className="ops-aux-item"
                              onClick={() => {
                                setAuxOpen(false);
                                togglePane(target);
                              }}
                            >
                              <Check size={14} aria-hidden="true" />
                              {t(labelKey)}
                            </button>
                          );
                        })}
                      </Popover>
                    </div>
                  </>
                </>
              )}
              <button
                type="button"
                className="ops-x"
                onClick={onClose}
                aria-label={t('ops.close')}
                title={t('ops.close')}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
          </>
        )}
      </header>

      {loginPlatform ? (
        <OpsAccountLogin
          workspace={workspace}
          platform={getSocialPlatform(loginPlatform)}
          reloginDomains={relogin?.platform === loginPlatform ? relogin.domains : undefined}
          onReloginCleared={onReloginCleared}
          onClose={() => setLoginPlatform(null)}
        />
      ) : loading ? (
        <p className="ops-status">{t('ops.status.loading')}</p>
      ) : error ? (
        <div className="ops-status">
          <span>{t('ops.status.error', { reason: error })}</span>
          <button type="button" className="ops-ghost" onClick={reload}>
            {t('ops.status.retry')}
          </button>
        </div>
      ) : wizardStep && onWizardStep ? (
        <div className="ops-body" data-ops-pane="wizard">
          <div className="ops-main">
            <OpsWizard
              workspace={workspace}
              state={state}
              step={wizardStep}
              onLogin={startLogin}
              // 向导的交接走**同一条**普通交接：面板先关，Agent 的提问卡才看得见。
              // 面板浮在对话区上方，留着它 = 提问卡被盖住，人答不了 —— 那正是
              // 派工之后唯一要做的事。
              onSendToAgent={onSendToAgent}
              onDone={() => onWizardDone?.()}
              onDefer={() => (onWizardDefer ? onWizardDefer() : onWizardDone?.())}
            />
          </div>
        </div>
      ) : pane === 'accounts' ? (
        <div className="ops-body" data-ops-pane="accounts">
          <div className="ops-main">
            <OpsAccounts
              workspace={workspace}
              accounts={state.accounts}
              onLogin={startLogin}
              showDefaults
            />
          </div>
        </div>
      ) : pane === 'media' ? (
        <div className="ops-body" data-ops-pane="media">
          <div className="ops-main">
            <OpsMediaCenter />
          </div>
        </div>
      ) : pane === 'materials' ? (
        <div className="ops-body" data-ops-pane="materials">
          <div className="ops-main">
            <OpsMaterials workspace={workspace} materials={state.materials} skus={state.skus} />
          </div>
        </div>
      ) : pane === 'settings' ? (
        <div className="ops-body" data-ops-pane="settings">
          <div className="ops-main">
            {settings ? (
              <OpsSettingsPane
                workspace={workspace}
                settings={settings}
                inherited={state.settings === null}
              />
            ) : (
              <p className="ops-status">{t('ops.status.loading')}</p>
            )}
          </div>
        </div>
      ) : pane === 'runs' ? (
        <div className="ops-body" data-ops-pane="runs">
          <div className="ops-main">
            <OpsRuns
              state={state}
              now={runsNow}
              onOpenLedger={(target) => {
                setPane('domains');
                if (target) setDomain(target);
              }}
              onStartTopic={(topic) => setForm({ kind: 'topic:start', topic })}
              onDeleteRun={(run) =>
                setDeleting({
                  kind: 'run',
                  id: run.id,
                  title: run.goal.trim() || run.id,
                })
              }
              // 竖轴上的行内编辑：把「改哪一条记录」翻译成台账那套表单。
              // 表单本身不区分「从轮次进来的」还是「从台账进来的」—— 写的是
              // 同一条记录、同一条 `opsUpsert`，没有第二条写入路径。
              onEdit={(target) => {
                const request = runEditToForm(target, state);
                if (request) setForm(request);
              }}
            />
          </div>
        </div>
      ) : pane === 'hits' ? (
        <div className="ops-body" data-ops-pane="hits">
          <div className="ops-main">
            <OpsHits
              hits={state.hits}
              benchmarks={state.benchmarks}
              onDelete={(hit) =>
                setDeleting({
                  kind: 'hit',
                  id: hit.id,
                  title: hit.title.trim() || hit.workUrl,
                })
              }
              onAnalyze={(hit) =>
                onSendToAgent(
                  t('ops.hit.analyzePrompt', {
                    id: hit.id,
                    platform: hit.platform,
                    workUrl: hit.workUrl,
                    benchmarkId: hit.benchmarkId,
                    title: hit.title.trim() || hit.workUrl,
                  }),
                )
              }
            />
          </div>
        </div>
      ) : pane === 'clues' ? (
        <div className="ops-body" data-ops-pane="clues">
          <div className="ops-main">
            <OpsClues
              workspace={workspace}
              clues={state.clues}
              assets={state.assets}
              benchmarks={state.benchmarks}
              onDelete={(clue) =>
                setDeleting({
                  kind: 'clue',
                  id: clue.id,
                  title: clue.content.trim() || t('ops.clue.noContent'),
                })
              }
            />
          </div>
        </div>
      ) : (
        <>
          {/* 台账页 = 滚动区 + 页脚。宽屏时要点条在 `.ops-body` **外面**：它一旦
              进网格，就分走了滚动容器的高度，图表/建议卡被压矮（设计稿里它是面板
              页脚，不是最后一行卡片）。

              窄屏反过来（设计稿 `mt.js:213` 按 `#ops.clientWidth > 860` 分两支）：
              页脚变成 1 栏 4 行要占 130px，列表只剩半屏 —— 那时它跟着内容一起滚。
              `.ops-scroll` 就是这两支的开关：宽屏 `display: contents`（等于没有
              这一层），窄屏成为真正的滚动容器（见 ops.css 860 断点）。 */}
          <div className="ops-scroll">
            {view.domain === 'review' ? (
              <OpsReviewPane
                view={view}
                rules={state.rules}
                scope={reviewScope}
                onSelect={setReviewPlatform}
                onNewReview={() => setForm({ kind: 'review:new' })}
                onEditReview={(reviewId) => {
                  const review = state.reviews.find((r) => r.id === reviewId);
                  if (review) setForm({ kind: 'review:edit', review });
                }}
                onActivate={activateRule}
              />
            ) : (
            <>
            <div className="ops-body" data-ops-pane="domains" data-ops-domain={domain}>
            <div className="ops-main">
              <OpsHero
                eyebrow={t(`ops.domain.${domain}`)}
                lead={<Lead view={view} />}
                metrics={view.metrics}
                actions={
                  <HeroActions
                    domain={domain}
                    busy={form !== null || deleting !== null || runGate !== null}
                    onNewTopic={() => requestNew({ kind: 'topic:new' })}
                    onNewAsset={() => requestNew({ kind: 'asset:new' })}
                    onNewReview={() => setForm({ kind: 'review:new' })}
                  />
                }
              />
              <div className="ops-grid">
                {view.domain === 'direction' ? (
                  <OpsDirectionCard
                    view={view}
                    busy={directionBusy || form !== null || deleting !== null}
                    onWriteBrief={(platform) => {
                      const row = view.pool.find((r) => r.platform === platform);
                      setForm({ kind: 'direction:brief', platform, brief: row?.brief ?? '' });
                    }}
                    onAskAgent={(row) => void askAgentAboutDirection(row)}
                    onAcceptProposal={(row) => void resolveProposal(row, 'accept')}
                    onRejectProposal={(row) => void resolveProposal(row, 'reject')}
                    onEditGenres={(row) => {
                      if (row.id) {
                        setForm({ kind: 'direction:genres', platform: row.platform, initial: row.contentTypes });
                      }
                    }}
                  />
                ) : (
                  <OpsPoolCard
                    view={view}
                    onEditTopic={(topicId) => {
                      const topic = state.topics.find((tp) => tp.id === topicId);
                      if (topic) setForm({ kind: 'topic:edit', topic });
                    }}
                    onStartTopic={(topicId) => {
                      const topic = state.topics.find((tp) => tp.id === topicId);
                      if (topic) setForm({ kind: 'topic:start', topic });
                    }}
                    onEditAsset={(assetId) => {
                      const asset = state.assets.find((a) => a.id === assetId);
                      if (asset) setForm({ kind: 'asset:edit', asset });
                    }}
                    onEditReview={(reviewId) => {
                      const review = state.reviews.find((r) => r.id === reviewId);
                      if (review) setForm({ kind: 'review:edit', review });
                    }}
                    reviewScope={null}
                    onClearReviewScope={() => setReviewPlatform(null)}
                  />
                )}
                {/* 方向域不用分布条：一个平台一条方向，「每平台几条已生效」永远是
                    0 或 1。换成按平台的定稿状态（走到哪一步 / 卡在谁那儿）。 */}
                {view.domain !== 'direction' && <OpsDistCard view={view} />}
                {view.domain === 'direction' && <OpsFinalizeCard view={view} />}
                {/* 对标账号收在右栏：方向卡通栏时右栏正好是对标，两边像不像一眼看到。
                    平台还没立方向时也能先加。 */}
                {view.domain === 'direction' && (
                  <OpsBenchmarks
                    benchmarks={state.benchmarks}
                    onAdd={() => setForm({ kind: 'benchmark:new' })}
                    onEdit={(benchmark: OpsBenchmark) =>
                      setForm({ kind: 'benchmark:edit', benchmark })
                    }
                    onDelete={(benchmark: OpsBenchmark) =>
                      setDeleting({
                        kind: 'benchmark',
                        id: benchmark.id,
                        title: benchmark.name.trim() || benchmark.profileUrl,
                      })
                    }
                  />
                )}
              </div>
              <aside className="ops-rail">
                <DarkCard
                  dark={view.dark}
                  action={focusAction(view, state, setForm, i18n.language, requestNew)}
                />
              </aside>
            </div>
            </div>
            {/* NotesCard 在 .ops-body 之外、.ops-scroll 之内：宽屏时它仍是面板
                页脚（.ops-scroll 是 display:contents），窄屏时它跟着列表一起
                滚（.ops-scroll 成为滚动容器）。 */}
            <NotesCard domain={view.domain} />
            </>
            )}
          </div>
        </>
      )}

      {form && (
        <FormHost
          workspace={workspace}
          request={form}
          state={state}
          onClose={() => setForm(null)}
          onStartTopic={startTopic}
          onDone={(message) => {
            setForm(null);
            notify(message);
          }}
        />
      )}

      {reloginTarget && (
        <ConfirmDialog
          title={t('ops.account.reloginTitle', { platform: platformLabel(t, reloginTarget) })}
          message={reloginMessage}
          confirmText={t('ops.account.reloginConfirm')}
          cancelText={t('ops.form.cancel')}
          confirmVariant="danger"
          onConfirm={confirmRelogin}
          onCancel={() => setReloginTarget(null)}
        />
      )}

      {runGate && (
        <ConfirmDialog
          title={t('ops.runGate.title')}
          message={t('ops.runGate.message', {
            name: runGate.run.goal.trim() || runGate.run.id,
          })}
          confirmText={t('ops.runGate.confirm')}
          cancelText={t('ops.form.cancel')}
          confirmVariant="danger"
          onConfirm={() => {
            const target = runGate;
            setRunGate(null);
            void (async () => {
              try {
                await opsDelete(workspace, 'run', target.run.id);
                setForm(freshRunForm(target.next));
              } catch (err) {
                fail(err);
              }
            })();
          }}
          onCancel={() => setRunGate(null)}
        />
      )}

      {deleting && (
        <ConfirmDialog
          title={t('ops.delete.title')}
          message={
            deleting.kind === 'run'
              ? t('ops.delete.runMessage', { name: deleting.title })
              : t('ops.delete.message', { name: deleting.title })
          }
          confirmText={t('ops.delete.confirm')}
          cancelText={t('ops.form.cancel')}
          confirmVariant="danger"
          onConfirm={() => {
            const target = deleting;
            setDeleting(null);
            void (async () => {
              try {
                const { opsDelete } = await import('./opsWrite');
                await opsDelete(workspace, target.kind, target.id);
                notify(t('ops.toast.deleted'));
              } catch (err) {
                fail(err);
              }
            })();
          }}
          onCancel={() => setDeleting(null)}
        />
      )}
    </div>
  );
}

/* ── 表单调度：一个 state 槽位挂三域对话框 ─────────── */

type FormRequest =
  | { kind: 'topic:new'; runId?: string; freshRun?: boolean }
  | { kind: 'topic:edit'; topic: OpsTopic }
  | { kind: 'topic:start'; topic: OpsTopic }
  | { kind: 'asset:new'; topicId?: string; freshRun?: boolean }
  | { kind: 'asset:edit'; asset: OpsAsset }
  | { kind: 'review:new'; assetId?: string }
  | { kind: 'review:edit'; review: OpsReview }
  | { kind: 'benchmark:new' }
  | { kind: 'benchmark:edit'; benchmark: OpsBenchmark }
  | { kind: 'direction:brief'; platform: SocialPlatformId; brief: string }
  | { kind: 'direction:genres'; platform: SocialPlatformId; initial: OpsContentType[] };

/** 「新建选题 / 新建素材」这两种允许由表单顺带开一轮新 run 的请求。 */
type NewRequest = Extract<FormRequest, { kind: 'topic:new' | 'asset:new' }>;

function freshRunForm(next: NewRequest): FormRequest {
  return next.kind === 'topic:new'
    ? { kind: 'topic:new', runId: next.runId, freshRun: true }
    : { kind: 'asset:new', topicId: next.topicId, freshRun: true };
}

/**
 * 轮次竖轴上点的那一下，落到哪张表单。
 *
 * 竖轴给的是 **id**（它只有 id），表单要的是**整条记录**（编辑态要回填）。
 * 转换放在这里而不是 `OpsRuns` 里：那边不该知道表单长什么样，否则轮次视图就
 * 跟写入层绑死了，以后换表单要改两个文件。
 *
 * 找不到 = 台账刚被别的 writer 改过、这条已经没了。此时**静默不开表单**，
 * 而不是开一个空白的新建表单 —— 人点的是「编辑这条」，弹出一个新建框会让他
 * 以为自己刚才点错了。
 */
function runEditToForm(target: OpsRunsEditTarget, state: OpsState): FormRequest | null {
  switch (target.kind) {
    case 'topic:new':
      return { kind: 'topic:new', runId: target.run.id };
    case 'topic:edit': {
      const topic = state.topics.find((item) => item.id === target.topicId);
      return topic ? { kind: 'topic:edit', topic } : null;
    }
    case 'asset:new':
      return { kind: 'asset:new', topicId: target.topicId };
    case 'asset:edit': {
      const asset = state.assets.find((item) => item.id === target.assetId);
      return asset ? { kind: 'asset:edit', asset } : null;
    }
    case 'review:new':
      return { kind: 'review:new', assetId: target.assetId };
    case 'review:edit': {
      const review = state.reviews.find((item) => item.id === target.reviewId);
      return review ? { kind: 'review:edit', review } : null;
    }
  }
}

function FormHost({
  workspace,
  request,
  state,
  onClose,
  onStartTopic,
  onDone,
}: {
  workspace: string;
  request: FormRequest;
  state: ReturnType<typeof useOpsState>['state'];
  onClose: () => void;
  /** 「开工」台账写成功后派工。 */
  onStartTopic: (topic: OpsTopic, form: OpsContentForm, aspect: OpsAspect | null, assetId: string) => void;
  onDone: (message: string) => void;
}) {
  switch (request.kind) {
    case 'topic:new':
    case 'topic:edit':
      return (
        <TopicForm
          workspace={workspace}
          initial={request.kind === 'topic:edit' ? request.topic : undefined}
          runId={request.kind === 'topic:new' ? request.runId : undefined}
          freshRun={request.kind === 'topic:new' ? request.freshRun : undefined}
          skus={state.skus}
          directions={state.directions}
          onClose={onClose}
          onDone={onDone}
        />
      );
    case 'topic:start':
      return (
        <TopicStartForm
          workspace={workspace}
          topic={request.topic}
          assets={state.assets}
          accounts={state.accounts}
          onClose={onClose}
          onStart={(form, aspect, assetId) => onStartTopic(request.topic, form, aspect, assetId)}
        />
      );
    case 'asset:new':
    case 'asset:edit':
      return (
        <AssetForm
          workspace={workspace}
          initial={request.kind === 'asset:edit' ? request.asset : undefined}
          topics={state.topics.filter((tp) => tp.status !== 'dropped')}
          defaultTopicId={request.kind === 'asset:new' ? request.topicId : undefined}
          freshRun={request.kind === 'asset:new' ? request.freshRun : undefined}
          onClose={onClose}
          onDone={onDone}
        />
      );
    case 'review:new':
    case 'review:edit':
      return (
        <ReviewForm
          workspace={workspace}
          initial={request.kind === 'review:edit' ? request.review : undefined}
          assets={state.assets}
          defaultAssetId={request.kind === 'review:new' ? request.assetId : undefined}
          onClose={onClose}
          onDone={onDone}
        />
      );
    case 'benchmark:new':
    case 'benchmark:edit':
      return (
        <BenchmarkForm
          workspace={workspace}
          initial={request.kind === 'benchmark:edit' ? request.benchmark : undefined}
          onClose={onClose}
          onDone={onDone}
        />
      );
    case 'direction:brief':
      return (
        <DirectionBriefForm
          workspace={workspace}
          platform={request.platform}
          brief={request.brief}
          // 已经有这条记录了：改平台等于换一条记录，所以锁住。
          platformLocked={state.directions.some((d) => d.platform === request.platform)}
          onClose={onClose}
          onDone={onDone}
        />
      );
    case 'direction:genres':
      return (
        <DirectionGenreForm
          workspace={workspace}
          platform={request.platform}
          initial={request.initial}
          onClose={onClose}
          onDone={onDone}
        />
      );
  }
}

/* ── Hero 动作：按域给「这域此刻最该做的三件事」 ──────────────── */

interface HeroActionsProps {
  domain: OpsDomainId;
  /** 任一对话框 / 确认框开着时冻结 Hero 按钮，避免叠出两个编辑态。 */
  busy: boolean;
  onNewTopic: () => void;
  onNewAsset: () => void;
  onNewReview: () => void;
}

/** 只画**真能落盘**的动作：新建走表单对话框，写进台账。
 *
 * 拉热点 / 导入对标 / 同步日历是 Phase 8（采集段）的活，这一步不画——画了
 * 没有处理函数，等于给一个点了没反应的按钮（Phase 5 的老教训）。排期域同理
 * 不放 Hero 按钮：排期在素材行的铅笔入口与素材表单里完成。
 */
function HeroActions({ domain, busy, onNewTopic, onNewAsset, onNewReview }: HeroActionsProps) {
  const { t } = useTranslation('chat');
  // 方向域的「新动作」就在每一行上（写方向 / 交给 Agent），Hero 再放一个
  // 重复入口只会让人以为它和行上的按钮不同。等方向为空时需要引导看空态文案。
  if (domain === 'direction') return null;
  // 中性底，不是实心强调色：Hero 顶栏是「新建一条」这类日常入口，每域都有，
  // 而这一屏真正的主动作已经在下面的焦点卡里（实心）。两个同色实心按钮并排，
  // 读者判断不出先点哪个。
  if (domain === 'topic') {
    return (
      <button type="button" className="ops-act" disabled={busy} onClick={onNewTopic}>
        <Plus aria-hidden="true" />
        {t('ops.act.newTopic')}
      </button>
    );
  }
  if (domain === 'asset') {
    return (
      <button type="button" className="ops-act" disabled={busy} onClick={onNewAsset}>
        <Plus aria-hidden="true" />
        {t('ops.act.newAsset')}
      </button>
    );
  }
  if (domain === 'schedule') {
    return null;
  }
  return (
    <button type="button" className="ops-act" disabled={busy} onClick={onNewReview}>
      <Pencil aria-hidden="true" />
      {t('ops.act.manualEntry')}
    </button>
  );
}

/* ── Hero 结论句：四域句式不同，逐域写死，不套模板 ─────────────── */

function Lead({ view }: { view: OpsView }) {
  switch (view.domain) {
    case 'direction':
      return <DirectionLead view={view} />;
    case 'topic':
      return <TopicLead view={view} />;
    case 'asset':
      return <AssetLead view={view} />;
    case 'schedule':
      return <ScheduleLead view={view} />;
    case 'review':
      return <ReviewLead view={view} />;
  }
}

/** lead 只写判断（为什么是它），数量交给下面三个大数字。 */
function DirectionLead({ view }: { view: OpsDirectionView }) {
  const { t } = useTranslation('chat');
  // 有修订的优先：那一条是真等人动手的。没有修订才轮到池子第一位
  // （`pool[0]` 已经是「没写过方向的最久没动」）。
  const focus = view.pool.find((row) => row.hasProposal) ?? view.pool[0];
  if (!focus) return <>{t('ops.lead.directionEmpty')}</>;
  return (
    <Trans
      i18nKey={focus.hasProposal ? 'ops.lead.direction' : 'ops.lead.directionNoBrief'}
      ns="chat"
      components={LEAD_COMPONENTS}
      values={{ name: platformLabel(t, focus.platform) }}
    />
  );
}

/** 数字走衬线大字、产品名整体不断行——两处 `<Trans>` 共用的组件表。 */
const LEAD_COMPONENTS = {
  b: <b />,
  num: <span className="ops-num" />,
  who: <b className="ops-who" />,
};

function TopicLead({ view }: { view: OpsTopicView }) {
  const { t } = useTranslation('chat');
  const focus = view.pool.find((row) => row.id === view.lead.focusId);
  if (!focus) return <>{t('ops.lead.topicEmpty')}</>;
  // 没有切入角度的选题，`sub` 是空串 —— 把空串填进模板会剩一个悬空冒号。
  return (
    <Trans
      i18nKey={focus.sub ? 'ops.lead.topic' : 'ops.lead.topicNoSub'}
      ns="chat"
      components={LEAD_COMPONENTS}
      values={{ name: focus.title, sub: focus.sub }}
    />
  );
}

function AssetLead({ view }: { view: OpsAssetView }) {
  const { t } = useTranslation('chat');
  const blocked = view.pool.find((row) => row.id === view.lead.blockedId);
  if (!blocked) return <>{t('ops.lead.assetEmpty')}</>;
  // 0 天说「今天该收尾」：停滞天数是「距上次更新」，0 写成「卡了 0 天」
  // 读起来像没卡住。
  return (
    <Trans
      i18nKey={blocked.idleDays > 0 ? 'ops.lead.asset' : 'ops.lead.assetToday'}
      ns="chat"
      components={LEAD_COMPONENTS}
      values={{ idle: blocked.idleDays, name: blocked.title }}
    />
  );
}

function ScheduleLead({ view }: { view: OpsScheduleView }) {
  const { t } = useTranslation('chat');
  const next = view.pool.flatMap((day) => day.assets).find((a) => a.id === view.lead.nextId);
  if (!next) return <>{t('ops.lead.scheduleEmpty')}</>;
  return (
    <Trans
      i18nKey={view.lead.emptyDays > 0 ? 'ops.lead.schedule' : 'ops.lead.scheduleFull'}
      ns="chat"
      components={LEAD_COMPONENTS}
      values={{ name: next.title }}
    />
  );
}

function ReviewLead({ view }: { view: OpsReviewView }) {
  const { t, i18n } = useTranslation('chat');
  const best = view.pool.find((row) => row.assetId === view.lead.bestId);
  if (!best) return <>{t('ops.lead.reviewEmpty')}</>;
  return (
    <Trans
      i18nKey="ops.lead.review"
      ns="chat"
      components={LEAD_COMPONENTS}
      values={{
        count: view.lead.published,
        views: formatInteger(view.lead.totalViews, i18n.language),
        name: best.title,
      }}
    />
  );
}

/* ── 右栏：焦点卡 + 该域要点 ─────────────────────────────────── */

interface DarkParts {
  top: string;
  when: string;
  /** 卡头的脉动圆点。它是「有个东西在等你处理」的信号 —— 排期卡上是
   *  一个已定档的未来时间，不是待办，亮着点会让人以为卡住了。 */
  quiet?: boolean;
  big: string;
  name: string;
  foot: string;
}

/** 焦点卡底部那颗按钮：这一域「现在该做的那件事」。 */
interface FocusAction {
  /** i18n key；文案在卡里取，好跟界面语言一起切。 */
  labelKey: string;
  labelValues?: Record<string, string | number>;
  run: () => void;
}

/**
 * 按域挑出焦点卡的动作，与卡片内容同源（都读 `view.dark`）。
 *
 * 只画**真能落盘**的动作：每一个都打开已有的那张表单。方向域在有待确认
 * 修订时画「去处理修订」—— 它不落盘，但采纳 / 驳回在方向卡那一行上，而
 * 那一行常常被挤到折叠线以下，不给入口等于让人看不见 Agent 改了什么。
 */
function focusAction(
  view: OpsView,
  state: OpsState,
  setForm: (request: FormRequest) => void,
  locale: string,
  requestNew: (request: NewRequest) => void,
): FocusAction | null {
  switch (view.domain) {
    case 'topic': {
      const { focusId } = view.lead;
      const topic = state.topics.find((tp) => tp.id === focusId);
      return focusId && topic
        ? {
            labelKey: 'ops.next.topic',
            run: () => setForm({ kind: 'topic:start', topic }),
          }
        : null;
    }
    case 'asset': {
      const { blockedId } = view.lead;
      const asset = state.assets.find((a) => a.id === blockedId);
      return blockedId && asset
        ? {
            labelKey: 'ops.next.asset',
            run: () => setForm({ kind: 'asset:edit', asset }),
          }
        : null;
    }
    case 'schedule': {
      const dark = view.dark;
      if (dark.kind !== 'schedule' || !dark.gapDate) return null;
      const gapDate = dark.gapDate;
      return {
        labelKey: 'ops.next.schedule',
        labelValues: { date: shortDate(gapDate, locale) },
        run: () => requestNew({ kind: 'asset:new' }),
      };
    }
    case 'direction': {
      const dark = view.dark;
      if (dark.kind !== 'direction' || !dark.platform) return null;
      const platform = dark.platform;
      // 有修订在等：焦点卡给的是「去处理修订」（设计稿 `mt.js:244`），把人
      // 带回方向卡那一行 —— 采纳 / 驳回都在那一行上，但焦点卡在首屏、方向行
      // 常常被挤到折叠线以下，不给入口等于「Agent 改了什么」看不见也点不到。
      if (dark.proposedAt !== null) {
        return {
          labelKey: 'ops.next.directionFocus',
          run: () => {
            const row = document.querySelector<HTMLElement>(
              `.ops-dirs > li[data-platform='${platform}']`,
            );
            row?.scrollIntoView({ block: 'center' });
            row?.querySelector<HTMLElement>('.ops-dir-acts .ops-act')?.focus();
          },
        };
      }
      const row = view.pool.find((r) => r.platform === platform);
      return {
        labelKey: 'ops.next.direction',
        run: () =>
          setForm({ kind: 'direction:brief', platform, brief: row?.brief ?? '' }),
      };
    }
    default:
      return null;
  }
}

function DarkCard({
  dark,
  action,
}: {
  dark: OpsDarkCardData;
  action: FocusAction | null;
}) {
  const { t, i18n } = useTranslation('chat');
  const locale = i18n.language;
  const parts = darkParts(dark, t, locale);
  const [expanded, setExpanded] = useState(false);
  const [overflowing, setOverflowing] = useState(false);
  const nameRef = useRef<HTMLDivElement>(null);

  // 「展开全文」只在真的被截断时才出现 —— 没得展开还摆个按钮，就是个坏掉的
  // 功能。判定靠实测（scrollHeight > clientHeight），不靠字数猜：卡片宽度
  // 会变（面板拉宽、窄栏摊平），同一段文字在不同宽度下截断与否不一样。
  useLayoutEffect(() => {
    const el = nameRef.current;
    if (!el || expanded) return;
    const measure = () => setOverflowing(el.scrollHeight > el.clientHeight + 1);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [parts.name, expanded]);

  // Cmd+W 收起展开的全文。没展开时返回 false —— 这一层不吃掉关闭键，
  // 面板该关还得关。
  useCloseLayer(() => {
    if (!expanded) return false;
    setExpanded(false);
    return true;
  }, 300);

  return (
    <section className="ops-next">
      <span className="top">
        <span>{parts.top}</span>
        {/* 没有时间可说时整段不渲染：留一个脉动圆点配「暂无」，看起来像
            正在加载某个会出现的值。 */}
        {parts.when && (
          <span>
            {!parts.quiet && <span className="pulse" />} <span>{parts.when}</span>
          </span>
        )}
      </span>
      <div className="big">{parts.big}</div>
      <div className={`name ${expanded ? 'open' : ''}`} ref={nameRef}>
        {parts.name}
      </div>
      {overflowing && (
        <button type="button" className="ops-more" onClick={() => setExpanded((v) => !v)}>
          {expanded ? t('ops.dark.collapse') : t('ops.dark.expand')}
        </button>
      )}
      {parts.foot && <div className="foot">{parts.foot}</div>}
      {action && (
        <button type="button" className="ops-act solid" onClick={action.run}>
          {t(action.labelKey, action.labelValues)}
        </button>
      )}
    </section>
  );
}

function darkParts(
  dark: OpsDarkCardData,
  t: (key: string, options?: Record<string, unknown>) => string,
  locale: string,
): DarkParts {
  const empty: DarkParts = {
    top: t(`ops.dark.${dark.kind}.top`),
    // 空卡不写「暂无」：上面那个脉动圆点配一句「暂无」，像在等一个会出现的值。
    when: '',
    big: '—',
    name: dark.kind === 'schedule' ? t('ops.dark.schedule.emptyName') : t('ops.dark.emptyName'),
    foot: '',
  };

  switch (dark.kind) {
    case 'direction': {
      // 占位行（平台有选题 / 素材但没立方向）本来就没有 title —— 那不是
      // 「这一域没有内容」，恰恰是这一域最该先处理的一行。标题位写「还没写
      // 方向」，跟列表里那一行同一个说法，卡片于是有内容可指。
      // 只有连平台都没有（台账里一条方向记录都没有）才算真的空。
      if (!dark.platform) return empty;
      return {
        top: t('ops.dark.direction.top'),
        when:
          dark.proposedAt !== null
            ? t('ops.dark.direction.pending')
            : dark.idleDays === null
              ? ''
              : t('ops.dark.idleDays', { days: dark.idleDays }),
        // 方向域没有数字指标，「大数」位置放平台名——它是这张卡的身份。
        big: platformLabel(t, dark.platform),
        name: dark.title ?? t('ops.direction.noBrief'),
        foot: dark.proposedAt !== null ? t('ops.dark.direction.footPending') : '',
      };
    }
    case 'topic': {
      if (!dark.title) return empty;
      return {
        top: t('ops.dark.topic.top'),
        when:
          dark.idleDays === null
            ? ''
            : t('ops.dark.idleDays', { days: dark.idleDays }),
        // 与列表里那一列同一个格式（千分位），不然焦点卡的 8412 和下面
        // 列表的 8,412 像是两个数。
        big: dark.hotness === null ? '—' : formatInteger(dark.hotness, locale),
        name: dark.title,
        foot: [platformLabel(t, dark.platform), dark.source && t(`ops.dist.topicSource.${dark.source}`)]
          .filter(Boolean)
          .join(' · '),
      };
    }
    case 'asset': {
      if (!dark.title) return empty;
      return {
        top: t('ops.dark.asset.top'),
        when:
          dark.idleDays === null
            ? ''
            : t('ops.dark.idleDays', { days: dark.idleDays }),
        big: dark.progress === null ? '—' : `${dark.progress}%`,
        name: dark.title,
        foot: platformLabel(t, dark.platform),
      };
    }
    case 'schedule': {
      if (!dark.title || !dark.at) return empty;
      return {
        top: t('ops.dark.schedule.top'),
        // 星期 + 时间：单写「19:30」读者得先回列表对是哪天。quiet = 不亮脉动点。
        when: `${weekdayShort(dark.at, locale)} ${clockTime(dark.at, locale)}`,
        quiet: true,
        big: shortDate(dark.at, locale),
        name: dark.title,
        foot: platformLabel(t, dark.platform),
      };
    }
    case 'review': {
      if (!dark.title) return empty;
      // 大数是**百分比**不是绝对差距：`+53%` 说的是「领先了一多半」，`+14,268`
      // 说的是「多了一万四」，后者不跟第二名比就读不出量级。绝对数在下面一行
      // 的榜单里本来就有。
      return {
        top: t('ops.dark.review.top'),
        when: t('ops.dark.review.when', { word: viewsWord(t, dark.platform) }),
        big: dark.leadPct === null ? '—' : `+${dark.leadPct}%`,
        name:
          dark.leadPct === null
            ? t('ops.dark.review.namePlain')
            : t('ops.dark.review.name', { pct: dark.leadPct }),
        foot: [
          dark.title,
          dark.topViews === null ? null : formatInteger(dark.topViews, locale),
          platformLabel(t, dark.platform),
        ]
          .filter(Boolean)
          .join(' · '),
      };
    }
  }
}

const NOTES_COUNT = 4;

function NotesCard({ domain }: { domain: OpsDomainId }) {
  const { t } = useTranslation('chat');
  return (
    <section className="ops-card ops-c-note">
      <div className="ops-card-head">
        <h2>{t('ops.notes.title')}</h2>
      </div>
      <ul className="ops-notes">
        {Array.from({ length: NOTES_COUNT }, (_, i) => (
          <li key={i}>
            <span className="dot" aria-hidden="true" />
            <span>{t(`ops.notes.${domain}.${i + 1}`)}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}
