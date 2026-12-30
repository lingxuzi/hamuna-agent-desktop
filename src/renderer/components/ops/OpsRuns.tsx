// 运营轮次：每一轮看了什么、选了哪条、走到哪。
//
// **只有当下这一轮、且只有它当下那一段，可编辑。**
//
// 两条边界叠起来：
// - **轮次级**：只有最新那一轮是「当下任务」，更早的轮次是历史，整块只读。
// - **段级**：一轮里走到的最远那段（`reached`）是正在做的那段，给铅笔和加号；
//   更早的段已经定稿，锁死。走到「内容」= 选题已定稿、内容还能改。
//
// 为什么锁历史：run 记的是「当初为什么这么选」，事后改它就不再是当时的判断；
// 而它产出的选题 / 素材 / 复盘同样 —— 昨天定下的角度今天被改掉，复盘时就分不清
// 是判断错了还是后来手滑改错了。要纠正历史判断，就开下一轮。
//
// 产出全部从 `topic.runId` 反指现算（`deriveRunView`），不读 run 上任何阶段字段
// —— 那个字段不存在，存了就是第二份真相。
//
// 布局（制版台 · 套准纸）：上方版次票横轴挑轮次，中间 goal-bar 写这一轮要做什么，
// 下方左侧说明纸票（看了什么 / 结论 / 卡在哪 / 要点）+ 右侧五段轨（每段产出成行，
// 带画幅徽章和平台徽标）。

import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Clock, ExternalLink, Pencil, Plus, Trash2 } from 'lucide-react';

import type { OpsDomainId } from '../../../shared/ops';
import type { OpsRun, OpsState, OpsTopic } from '../../../shared/ops';
import {
  OPS_RUN_STEPS,
  deriveRunViewList,
  type OpsRunOutputRow,
  type OpsRunStep,
} from '../../../shared/ops-derive';
import { PlatformBadge } from './OpsCards';
import { RatioChip } from './OpsBits';
import { clockTime, platformLabel, shortDate } from './opsFormat';
import { openExternal } from '@/utils/openExternal';

/**
 * 竖轴上可编辑的那几条记录。轮次自己（`run`）不在里面 —— 它不该被事后改。
 */
export type OpsRunsEditTarget =
  | { kind: 'topic:new'; run: OpsRun }
  | { kind: 'topic:edit'; topicId: string }
  | { kind: 'asset:new'; topicId: string }
  | { kind: 'asset:edit'; assetId: string }
  | { kind: 'review:new'; assetId: string }
  | { kind: 'review:edit'; reviewId: string };

export interface OpsRunsProps {
  /** 完整台账：阶段要从子项（选题 / 素材 / 复盘）反推，单给 runs 算不出来。 */
  state: OpsState;
  /** 当前时刻。派生里所有「几天前」都走它，测试可钉死。 */
  now: Date;
  /** 空态 / goal-bar 的「看选题池」等：跳到对应域。不传域 = 默认选题。 */
  onOpenLedger?: (domain?: OpsDomainId) => void;
  /**
   * 竖轴上的行内编辑。不传 = 纯只读（测试与预览壳可以省掉）。
   */
  onEdit?: (target: OpsRunsEditTarget) => void;
  /** 选题行上的「开工」（仅当下轮的当下选题段）。 */
  onStartTopic?: (topic: OpsTopic) => void;
  /** 删除一整轮（连同它的选题 / 素材 / 复盘产出）。不传 = 不显示删除入口。 */
  onDeleteRun?: (run: OpsRun) => void;
}

/**
 * 说明纸票里的一个可折叠段。宽版（容器 > 640px）由 CSS 藏掉标题、整段摊开，
 * 窄版才收成点开式。
 *
 * 之前用的是原生 `<details>`：宽版把 `<summary>` 设成 `display: none` 后，
 * 闭合的 details 照样被浏览器把内容一起藏掉 —— 整张左纸票只剩一圈空白卡。
 * 所以要自己管开合，不能指望 `<details>`。
 */
function OpsFold({
  foldKey,
  title,
  on,
  onToggle,
  children,
}: {
  foldKey: string;
  title: string;
  on: boolean;
  onToggle: (key: string) => void;
  children: React.ReactNode;
}) {
  return (
    <div className={`ops-mfold${on ? ' on' : ''}`} key={foldKey}>
      <button
        type="button"
        className="mfold-sum"
        aria-pressed={on}
        onClick={() => onToggle(foldKey)}
      >
        {title}
      </button>
      <div className="fold-body">{children}</div>
    </div>
  );
}

/** 这一轮走到哪一段（五段轨道用）。没产出选题 = 第 0 段都没到。 */
function reachedIndex(reached: OpsRunStep | null): number {
  return reached ? OPS_RUN_STEPS.indexOf(reached) : -1;
}

/** 一条产出在某一阶段的一句话。空串 = 这一阶段还没发生。 */
function stageNote(
  output: OpsRunOutputRow,
  step: OpsRunStep,
  reviewNote: (id: string) => string,
  t: (key: string, options?: Record<string, unknown>) => string,
): string {
  switch (step) {
    case 'topic':
      return output.topicTitle;
    case 'asset':
      return output.assetTitle ?? '';
    case 'schedule':
      return output.scheduledAt
        ? t('ops.run.scheduledAt', { at: output.scheduledAt.slice(0, 10) })
        : '';
    case 'publish':
      return output.assetStatus === 'published' || output.assetStatus === 'unverified'
        ? t('ops.run.publishedAt', { platform: platformLabel(t, output.platform) })
        : '';
    case 'review':
      return output.reviewId ? reviewNote(output.reviewId) || t('ops.run.reviewed') : '';
  }
}

const LEDGER_DOMAIN: Record<OpsRunStep, OpsDomainId> = {
  topic: 'topic',
  asset: 'asset',
  schedule: 'schedule',
  publish: 'asset',
  review: 'review',
};

export function OpsRuns({ state, now, onOpenLedger, onEdit, onStartTopic, onDeleteRun }: OpsRunsProps) {
  const { t, i18n } = useTranslation('chat');
  const [pickedId, setPickedId] = useState<string | null>(null);
  const stripRef = useRef<HTMLDivElement>(null);
  // 30 轮横轴在窄面板里一屏只放得下 1–3 张，其余只能靠横滚。箭头原来只在
  // 悬停时浮现、≤640 直接 display:none，用户看不出「后面还有」。实测溢出后
  // 常显淡箭头并在标题旁提示可横滑。
  const views = useMemo(() => deriveRunViewList(state, now), [state, now]);
  const runKey = views.map((v) => v.run.id).join(',');
  // 宽版整页摊开说明纸票（CSS 隐藏标题），窄版才收成点开式 —— 开合状态只给窄版用。
  const [openFolds, setOpenFolds] = useState<ReadonlySet<string>>(() => new Set());
  const toggoleFold = (key: string) =>
    setOpenFolds((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  const [scrollable, setScrollable] = useState(false);
  useLayoutEffect(() => {
    const el = stripRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const measure = () => setScrollable(el.scrollWidth > el.clientWidth + 1);
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, [runKey]);

  const benchmarkName = useMemo(() => {
    const map = new Map<string, string>();
    for (const benchmark of state.benchmarks) map.set(benchmark.id, benchmark.name);
    return (id: string) => map.get(id) ?? '';
  }, [state.benchmarks]);

  /** 选题的「方案」（角度 / 平台 / 画幅）不在 run 上，按 id 回台账取。 */
  const topicById = useMemo(() => {
    const map = new Map(state.topics.map((topic) => [topic.id, topic]));
    return (id: string) => map.get(id);
  }, [state.topics]);

  /** 复盘的结论也不在 run 上：`output.reviewId` 反指。 */
  const reviewNote = useMemo(() => {
    const map = new Map(state.reviews.map((review) => [review.id, review]));
    return (id: string) => map.get(id)?.note.trim() ?? '';
  }, [state.reviews]);

  if (views.length === 0) {
    return (
      <section className="ops-runs-pane">
        <div className="sheet">
          <div className="empty-block">
            <div className="empty-mark" aria-hidden="true">
              <i />
              <i />
            </div>
            <div className="empty-title">{t('ops.run.noRunTitle')}</div>
            <p className="empty-desc">{t('ops.run.empty')}</p>
            {onOpenLedger && (
              <button
                type="button"
                className="btn btn-sec"
                onClick={() => onOpenLedger('topic')}
              >
                {t('ops.run.backToLedger')}
              </button>
            )}
          </div>
        </div>
      </section>
    );
  }

  const activeId = pickedId && views.some((v) => v.run.id === pickedId) ? pickedId : views[0].run.id;
  const active = views.find((v) => v.run.id === activeId) ?? views[0];

  const activeIsCurrent = active.run.id === views[0].run.id;
  const editableStep: OpsRunStep | null = active.reached ?? 'topic';
  const ledgerDomain = LEDGER_DOMAIN[editableStep];
  const notesDomain = ledgerDomain;
  const reachedIdx = reachedIndex(active.reached);
  const notesLabel = activeIsCurrent
    ? t('ops.run.notesDomain', { domain: t(`ops.domain.${notesDomain}`) })
    : t('ops.run.notesGeneral');

  const scrollStrip = (dir: number) => {
    const el = stripRef.current;
    if (el && typeof el.scrollBy === 'function') {
      el.scrollBy({ left: dir * 320, behavior: 'smooth' });
    }
  };

  const srcHtml =
    active.run.sources.length === 0 ? (
      <p className="step-empty">{t('ops.run.noInputs')}</p>
    ) : (
      <ul className="src-list">
        {active.run.sources.map((source, index) => {
          const meta = [
            source.hotlist ? t('ops.run.fromHotlist') : '',
            source.metric,
            benchmarkName(source.benchmarkId ?? ''),
          ]
            .filter(Boolean)
            .join(' · ');
          return (
            <li key={`${source.url}-${index}`}>
              <button
                type="button"
                className="src-item"
                onClick={() => void openExternal(source.url)}
                title={source.url}
              >
                <span className="src-title">
                  <span>{source.title || source.url}</span>
                  <ExternalLink size={12} aria-hidden="true" />
                </span>
                {meta && <span className="src-meta">{meta}</span>}
              </button>
            </li>
          );
        })}
      </ul>
    );

  const conclHtml = active.run.conclusion ? (
    <p className="concl-text">{active.run.conclusion}</p>
  ) : (
    <p className="step-empty">{t('ops.run.noConclusion')}</p>
  );

  const notesHtml = (
    <ul className="notes-list">
      {[1, 2, 3, 4].map((n) => (
        <li key={n}>
          <i aria-hidden="true" />
          <span>{t(`ops.notes.${notesDomain}.${n}`)}</span>
        </li>
      ))}
    </ul>
  );

  return (
    <section className="ops-runs-pane">
      <div className="runs-axis">
        <div className="axis-hd">
          <div className="axis-title">
            {t('ops.run.title')}
            <span className="axis-count">{t('ops.run.axisCount', { count: views.length })}</span>
          </div>
          <div className="axis-hint">
            {scrollable ? t('ops.run.axisHintScroll') : t('ops.run.axisHint')}
          </div>
        </div>
        <div className={`tickets-wrap ${scrollable ? 'ops-scrollable' : ''}`}>
          <div
            className="tickets"
            ref={stripRef}
            role="list"
            aria-label={t('ops.run.axisLabel')}
          >
            {views.map((view, index) => {
              const { run } = view;
              const isActive = run.id === activeId;
              const when = run.sampledAt || run.createdAt;
              const goal = run.goal.trim() || t('ops.run.noGoal');
              const stage = view.reached
                ? t(`ops.run.step.${view.reached}`)
                : t('ops.run.step.none');
              return (
                <div className="tk-item" role="listitem" key={run.id}>
                  <button
                    type="button"
                    className={`tk${isActive ? ' sel' : ''}`}
                    aria-pressed={isActive}
                    onClick={() => setPickedId(run.id)}
                  >
                    <span className="tk-top">
                      <span className="tk-date">{shortDate(when, i18n.language) || '—'}</span>
                      {run.platform && <PlatformBadge platform={run.platform} />}
                      <span className="tk-plat">
                        {platformLabel(t, run.platform || null) || t('ops.run.allPlatforms')}
                      </span>
                      {index === 0 && (
                        <span className="tk-cur">
                          <i className="dot-cur" aria-hidden="true" />
                          {t('ops.run.curTag')}
                        </span>
                      )}
                    </span>
                    <span className="tk-goal" title={goal}>
                      {goal}
                    </span>
                    <span className="tk-meta">
                      {run.blockedOn && (
                        <span className="tag tag-warn">{t('ops.run.blocked')}</span>
                      )}
                      <span className="txt">
                        {[
                          t('ops.run.reached', { stage }),
                          t('ops.run.inputs', { count: view.sourceCount }),
                          t('ops.run.outputs', { count: view.outputs.length }),
                        ].join(' · ')}
                      </span>
                    </span>
                  </button>
                  {onDeleteRun && (
                    <button
                      type="button"
                      className="tk-del"
                      aria-label={t('ops.run.deleteRun')}
                      title={t('ops.run.deleteRun')}
                      onClick={() => onDeleteRun(run)}
                    >
                      <Trash2 size={14} aria-hidden="true" />
                    </button>
                  )}
                  {index < views.length - 1 && <span className="tk-wire" aria-hidden="true" />}
                </div>
              );
            })}
          </div>
          <button
            type="button"
            className="tk-scroll prev"
            aria-label={t('ops.run.axisLabel')}
            onClick={() => scrollStrip(-1)}
          >
            ‹
          </button>
          <button
            type="button"
            className="tk-scroll next"
            aria-label={t('ops.run.axisLabel')}
            onClick={() => scrollStrip(1)}
          >
            ›
          </button>
        </div>
      </div>

      <div className="goal-bar">
        <h1 className="goal-h1" key={active.run.id}>
          <span className="goal-h1-txt">{active.run.goal.trim() || t('ops.run.noGoal')}</span>
          {activeIsCurrent ? (
            <span className="tag tag-accent">{t('ops.run.curTag')}</span>
          ) : (
            <span className="tag">
              {t('ops.run.oldTag', {
                stage: active.reached
                  ? t(`ops.run.step.${active.reached}`)
                  : t('ops.run.step.none'),
              })}
            </span>
          )}
          {active.run.blockedOn && (
            <span className="blocked-line">
              <Clock size={13} aria-hidden="true" />
              {t('ops.run.blockedPrefix')}
              {active.run.blockedOn}
            </span>
          )}
        </h1>
        {onOpenLedger && (
          <button
            type="button"
            className="link-btn"
            onClick={() => onOpenLedger(ledgerDomain)}
          >
            {t(`ops.run.ledger.${ledgerDomain}`)}
            <ChevronRight size={14} aria-hidden="true" />
          </button>
        )}
      </div>

      <div className="runs-cols">
        <aside className="left-sheet">
          <OpsFold
            foldKey={`${active.run.id}-src`}
            title={`▸ ${t('ops.run.inputsTitle')}（${active.run.sources.length}）`}
            on={openFolds.has(`${active.run.id}-src`)}
            onToggle={toggoleFold}
          >
            <h4 className="sec-lab">
              <span>{t('ops.run.inputsTitle')}</span>
              <span>{t('ops.run.srcCount', { count: active.run.sources.length })}</span>
            </h4>
            {srcHtml}
          </OpsFold>

          <OpsFold
            foldKey={`${active.run.id}-concl`}
            title={`▸ ${t('ops.run.conclusion')}`}
            on={openFolds.has(`${active.run.id}-concl`)}
            onToggle={toggoleFold}
          >
            <h4 className="sec-lab">
              <span>{t('ops.run.conclusion')}</span>
            </h4>
            {conclHtml}
          </OpsFold>

          <OpsFold
            foldKey={`${active.run.id}-notes`}
            title={`▸ ${notesLabel}`}
            on={openFolds.has(`${active.run.id}-notes`)}
            onToggle={toggoleFold}
          >
            <h4 className="sec-lab">
              <span>{notesLabel}</span>
            </h4>
            {notesHtml}
          </OpsFold>

          {active.run.blockedOn && (
            <div className="blocked-card">
              <div className="sec-lab">
                <span>{t('ops.run.blockedCardTitle')}</span>
              </div>
              <p>{active.run.blockedOn}</p>
            </div>
          )}
        </aside>

        <div className="rail" aria-label={t('ops.run.track')} key={active.run.id}>
          {OPS_RUN_STEPS.map((step, si) => {
            const rows = active.outputs
              .map((output) => ({ output, note: stageNote(output, step, reviewNote, t) }))
              .filter((row) => row.note !== '');
            const isDone = si < reachedIdx;
            const isOpen = step === editableStep;
            const editable = activeIsCurrent && isOpen;
            const add = editable && onEdit ? addTarget(step, active.outputs, active.run) : null;
            const subLabel =
              isOpen && activeIsCurrent
                ? t('ops.run.inProgress')
                : isOpen
                  ? t('ops.run.stopHere')
                  : '';
            const compact = rows.length === 0 && !isOpen;
            const addLabel = t(`ops.run.add.${step}`);

            if (compact) {
              return (
                <div className="step compact" key={step}>
                  <span className="step-node" aria-hidden="true" />
                  <div className="step-hd">
                    <h4 className="step-title">{t(`ops.run.step.${step}`)}</h4>
                    <span className="step-sub">{t('ops.run.notReached')}</span>
                  </div>
                </div>
              );
            }

            return (
              <div
                className={`step${isDone ? ' done' : ''}${isOpen ? ' cur' : ''}${
                  isOpen && !activeIsCurrent ? ' old-stop' : ''
                }`}
                key={step}
              >
                <span className="step-node" aria-hidden="true" />
                <div className="step-hd">
                  <h4 className="step-title">
                    {t(`ops.run.step.${step}`)}
                    {subLabel && <span className="step-sub">{subLabel}</span>}
                  </h4>
                  <span className="step-actions">
                    {add && (
                      <button
                        type="button"
                        className="btn btn-pri btn-xs"
                        onClick={() => onEdit?.(add)}
                      >
                        <Plus size={14} aria-hidden="true" />
                        {addLabel}
                      </button>
                    )}
                  </span>
                </div>
                {rows.length === 0 ? (
                  <p className="step-empty">
                    {isOpen ? t('ops.run.continueHint') : t('ops.run.noOutput')}
                  </p>
                ) : (
                  <ul className="out-rows">
                    {rows.map(({ output, note }) => {
                      const target = editTarget(step, output);
                      const topic = topicById(output.topicId);
                      const aspect = topic?.formAspect ?? null;
                      const form = topic?.form ?? null;
                      const platform =
                        step === 'topic' ? topic?.platform : (output.platform ?? topic?.platform);
                      let sideMeta = '';
                      if (step === 'topic' && topic?.source) {
                        sideMeta = t(`ops.dist.topicSource.${topic.source}`);
                      } else if (step === 'asset' && output.assetStatus) {
                        sideMeta = t(`ops.dist.assetStatus.${output.assetStatus}`);
                      } else if (step === 'schedule' && output.scheduledAt) {
                        sideMeta = clockTime(output.scheduledAt, i18n.language);
                      } else if (step === 'publish' && output.platform) {
                        sideMeta =
                          output.assetStatus === 'unverified'
                            ? t('ops.dist.assetStatus.unverified')
                            : t('ops.run.publishedConfirmed');
                      }
                      const canStart =
                        step === 'topic' &&
                        activeIsCurrent &&
                        isOpen &&
                        topic &&
                        onStartTopic &&
                        (output.topicStatus === 'idea' || output.topicStatus === 'planned');
                      return (
                        <li className="out-row" key={output.topicId}>
                          <RatioChip aspect={aspect} form={form} />
                          {platform && <PlatformBadge platform={platform} />}
                          <div className="out-main">
                            <div className="out-title" title={note}>
                              {note}
                            </div>
                            {step === 'topic' && topic?.angle.trim() && (
                              <div className="out-angle" title={topic.angle}>
                                {topic.angle}
                              </div>
                            )}
                          </div>
                          {sideMeta && <span className="out-meta">{sideMeta}</span>}
                          {canStart && (
                            <button
                              type="button"
                              className="btn btn-sec btn-xs out-start"
                              onClick={() => onStartTopic?.(topic)}
                            >
                              {t('ops.row.start')}
                            </button>
                          )}
                          {onEdit && editable && target && (
                            <button
                              type="button"
                              className="icon-btn ops-run-row-edit"
                              aria-label={t('ops.run.editRow', { title: note })}
                              title={t('ops.run.editRow', { title: note })}
                              onClick={() => onEdit(target)}
                            >
                              <Pencil size={15} aria-hidden="true" />
                            </button>
                          )}
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}

/**
 * 这一行能编辑什么。`null` = 这一层还没有记录，没有可编辑的东西。
 */
function editTarget(step: OpsRunStep, output: OpsRunOutputRow): OpsRunsEditTarget | null {
  switch (step) {
    case 'topic':
      return { kind: 'topic:edit', topicId: output.topicId };
    case 'asset':
      return output.assetId ? { kind: 'asset:edit', assetId: output.assetId } : null;
    case 'review':
      return output.reviewId ? { kind: 'review:edit', reviewId: output.reviewId } : null;
    case 'schedule':
    case 'publish':
      return output.assetId ? { kind: 'asset:edit', assetId: output.assetId } : null;
  }
}

/**
 * 这一段的「再加一条」往哪加。不加 = `null`。
 */
function addTarget(
  step: OpsRunStep,
  outputs: OpsRunOutputRow[],
  run: OpsRun,
): OpsRunsEditTarget | null {
  switch (step) {
    case 'topic':
      return { kind: 'topic:new', run };
    case 'asset': {
      const bare = outputs.find((o) => o.assetId === null);
      return bare ? { kind: 'asset:new', topicId: bare.topicId } : null;
    }
    case 'review': {
      const reviewable = outputs.find(
        (o) =>
          o.assetId &&
          o.reviewId === null &&
          (o.assetStatus === 'published' || o.assetStatus === 'unverified'),
      );
      return reviewable?.assetId ? { kind: 'review:new', assetId: reviewable.assetId } : null;
    }
    case 'schedule':
    case 'publish':
      return null;
  }
}
