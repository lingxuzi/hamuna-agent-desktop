/**
 * 复盘域整页：按 `.oil-ui/ops-redesign` 交付原型 1:1 复刻。
 *
 * 结构（宽屏一张流）：工作条 → 焦点带 → 分平台表现数据板 → 两栏
 * （左：每日发布表现 + 表现最好的内容；右：给你的建议 + 依据已过期）→ 要点页脚。
 * 空态（一条复盘都没有）：工作条 + 空数据板 + 建议列，不画焦点带与两栏。
 *
 * 只做呈现：聚合、占比、互动率、趋势序列全部由 `deriveReviewView` 给出。
 */
import { useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, ChevronRight, Pencil } from 'lucide-react';

import type {
  OpsReviewPlatform,
  OpsReviewRow,
  OpsReviewView,
} from '../../../shared/ops-derive';
import type { OpsRule } from '../../../shared/ops';
import { ruleFreshness } from '../../../shared/ops-freshness';
import type { SocialPlatformId } from '../../../shared/socialPlatforms';
import OpsReviewBoard from './OpsReviewBoard';
import { OpsListMore, useOpsListPage } from './OpsListTools';
import { FocusBar, PbBadge, WorkStrip } from './OpsBits';
import {
  formatInteger,
  impressionsWord,
  platformLabel,
  shortDate,
  viewsWord,
} from './opsFormat';

/** 平台分布条配色（设计稿 workStrip 的 4 色轮换）。 */
const DIST_COLORS = ['var(--accent)', 'var(--accent-cool)', 'var(--accent-warm)', 'var(--success)'];

const CHART_H = 196;
const CHART_PAD_T = 36;
const CHART_PAD_B = 32;


/** 短括号片段整体不换行：避免「（1.2 米 / 60cm）」被空格切成两行；长括号仍可换行防溢出。 */
function renderAdviceText(text: string): ReactNode {
  const parts: ReactNode[] = [];
  let last = 0;
  for (const m of text.matchAll(/（[^（）]{1,14}）/g)) {
    const i = m.index ?? 0;
    if (i > last) parts.push(text.slice(last, i));
    parts.push(
      <span className="advice-nowrap" key={i}>
        {m[0]}
      </span>,
    );
    last = i + m[0].length;
  }
  if (last < text.length) parts.push(text.slice(last));
  return parts;
}

export default function OpsReviewPane({
  view,
  rules,
  scope,
  onSelect,
  onNewReview,
  onEditReview,
  onActivate,
}: {
  view: OpsReviewView;
  /** 全部规则：建议列按台账顺序排、过期清单列全量。 */
  rules: OpsRule[];
  /** 按平台筛选时的该平台聚合；null = 全部平台。 */
  scope: OpsReviewPlatform | null;
  onSelect: (platform: SocialPlatformId | null) => void;
  onNewReview: () => void;
  onEditReview: (reviewId: string) => void;
  onActivate: (ruleId: string) => void;
}) {
  const { t, i18n } = useTranslation('chat');
  const locale = i18n.language;
  const selected = scope?.platform ?? null;
  const total = view.lead.published;
  const top = view.pool[0] ?? null;

  const metrics = view.metrics.map((metric) => {
    let text = '—';
    if (metric.value !== null) {
      text =
        metric.unit === 'percent'
          ? `${Math.round(metric.value * 1000) / 10}%`
          : formatInteger(metric.value, locale);
    }
    return { value: text, label: t(metric.key) };
  });

  const dist = view.platforms.map((p, i) => ({
    key: p.platform,
    label: platformLabel(t, p.platform),
    value: p.count,
    color: DIST_COLORS[i % DIST_COLORS.length],
  }));

  // 原型直接按规则台账顺序切成「新鲜 / 过期」两摞；不走 view.advice（它按
  // active 优先 + 置信度重排且限量，与原型列表顺序不同）。
  const now = new Date();
  const freshRules = rules.filter((r) => ruleFreshness(r, now).freshness !== 'stale');
  const staleRules = rules.filter((r) => ruleFreshness(r, now).freshness === 'stale');
  // 建议列和过期清单都可能十几条长，只靠滚到页底看不到还有多少。每次露出 4 条，
  // 底部「展开更多」按剩余数追加。resetKey 用规则 id 串：规则集一变就回第一页。
  const freshPaged = useOpsListPage(freshRules, 4, freshRules.map((r) => r.id).join('|'));
  const stalePaged = useOpsListPage(staleRules, 4, staleRules.map((r) => r.id).join('|'));

  const leadPct = view.dark.kind === 'review' ? view.dark.leadPct : null;

  return (
    <div className="ops-body ops-rv" data-ops-pane="domains" data-ops-domain="review">
      <WorkStrip
        metrics={metrics}
        dist={dist}
        distCaption={t('ops.review.workStrip.dist')}
        actions={
          <button type="button" className="btn btn-sec" onClick={onNewReview}>
            <Pencil size={14} aria-hidden="true" />
            {t('ops.act.manualEntry')}
          </button>
        }
      />

      {total > 0 && (
        <FocusBar
          eyebrow={
            leadPct !== null && leadPct > 0
              ? t('ops.review.focus.lead', { pct: leadPct })
              : t('ops.review.focus.byViews')
          }
          title={view.dark.kind === 'review' ? (view.dark.title ?? '') : ''}
          sub={
            top ? (
              <>
                {t('ops.review.focus.sub', {
                  platform: platformLabel(t, top.platform),
                  word: viewsWord(t, top.platform),
                  views: formatInteger(top.views, locale),
                })}
                {top.completionRate !== null &&
                  t('ops.review.focus.subCompletion', {
                    pct: Math.round(top.completionRate * 1000) / 10,
                  })}
              </>
            ) : undefined
          }
        />
      )}

      <OpsReviewBoard
        view={view}
        selected={selected}
        onSelect={onSelect}
        onNewReview={onNewReview}
      />

      {total > 0 && (
        <div className="grid-2">
          <div className="stack">
            <ReviewChartSheet view={view} platform={scope} />
            <ReviewPoolSheet
              view={view}
              scope={scope}
              onSelect={onSelect}
              onEditReview={onEditReview}
            />
          </div>
          <div className="stack">
            <div className="sheet advice-sheet">
              <div className="sheet-hd">
                <h2 className="sheet-title">
                  {t('ops.advice.title')}
                  <span className="count-mut">
                    {t('ops.review.pool.count', { n: freshRules.length })}
                  </span>
                </h2>
              </div>
              <div className="advice-list">
                {freshRules.length === 0 ? (
                  <p className="step-empty">
                    {t(view.staleRules > 0 ? 'ops.advice.emptyStale' : 'ops.advice.empty')}
                  </p>
                ) : (
                  freshPaged.visible.map((rule) => (
                    <div
                      className="advice-item"
                      key={rule.id}
                      data-basis={rule.basis}
                      data-status={rule.status}
                    >
                      <div className="advice-top">
                        <div className="advice-meta">
                          <span className="advice-basis" data-basis={rule.basis}>
                            {t(`ops.basis.${rule.basis}`)}
                          </span>
                          {rule.sampledCount !== undefined && (
                            <>
                              <span className="advice-sep" aria-hidden="true">
                                ·
                              </span>
                              <span>{t('ops.rule.sample', { n: rule.sampledCount })}</span>
                            </>
                          )}
                        </div>
                        {rule.status === 'active' ? (
                          <span className="advice-written">
                            <Check size={13} strokeWidth={2.4} aria-hidden="true" />
                            {t('ops.review.advice.written')}
                          </span>
                        ) : (
                          <button
                            type="button"
                            className="btn btn-pri btn-xs"
                            onClick={() => onActivate(rule.id)}
                          >
                            {t('ops.advice.activate')}
                          </button>
                        )}
                      </div>
                      <div className="advice-text">{renderAdviceText(rule.rule)}</div>
                      {rule.gaps && rule.gaps.length > 0 && (
                        <div className="advice-gap">{rule.gaps.join('；')}</div>
                      )}
                    </div>
                  ))
                )}
              </div>
              <OpsListMore remaining={freshPaged.remaining} onMore={freshPaged.more} />
            </div>
            {staleRules.length > 0 && (
              <div className="sheet">
                <div className="sheet-hd">
                  <h2 className="sheet-title sheet-title-sm">{t('ops.advice.expiredTitle')}</h2>
                  <span className="tag">{staleRules.length}</span>
                </div>
                <p className="sub-note stale-note">
                  {t('ops.advice.staleNote', { n: staleRules.length })}
                </p>
                <div className="advice-list advice-list-stale">
                  {stalePaged.visible.map((rule) => (
                    <div className="advice-item" key={rule.id} data-basis="expired">
                      <div className="advice-top">
                        <div className="advice-meta">
                          <span className="advice-basis">{t('ops.basis.expired')}</span>
                          {rule.sampledCount !== undefined && (
                            <>
                              <span className="advice-sep" aria-hidden="true">
                                ·
                              </span>
                              <span>{t('ops.rule.sample', { n: rule.sampledCount })}</span>
                            </>
                          )}
                        </div>
                      </div>
                      <div className="advice-text advice-text-muted">
                        {renderAdviceText(rule.rule)}
                      </div>
                      {rule.gaps && rule.gaps.length > 0 && (
                        <div className="advice-gap">{rule.gaps.join('；')}</div>
                      )}
                    </div>
                  ))}
                </div>
                <OpsListMore remaining={stalePaged.remaining} onMore={stalePaged.more} />
              </div>
            )}
          </div>
        </div>
      )}

      <NotesFooter domain="review" />
    </div>
  );
}

/* ── 每日发布表现 ─────────────────────────────────────────────── */

function ReviewChartSheet({
  view,
  platform,
}: {
  view: OpsReviewView;
  platform: OpsReviewPlatform | null;
}) {
  const { t, i18n } = useTranslation('chat');
  const series = platform ? platform.series : view.series;
  const chartPlatform =
    platform?.platform ?? (view.platforms.length === 1 ? view.platforms[0].platform : null);
  const word = viewsWord(t, chartPlatform);
  const hasData = series.some((p) => p.views > 0);
  const max = Math.max(...series.map((p) => p.views), 1);
  const lastIndex = Math.max(series.length - 1, 1);

  const xp = (i: number) => 6 + 88 * (i / lastIndex);
  const yp = (v: number) => CHART_PAD_T + (CHART_H - CHART_PAD_T - CHART_PAD_B) * (1 - v / max);
  const yPct = (v: number) => (yp(v) / CHART_H) * 100;

  const points = series
    .map((p, i) => `${(xp(i) * 10).toFixed(1)},${yp(p.views).toFixed(1)}`)
    .join(' ');

  let peakIndex = 0;
  for (let i = 1; i < series.length; i += 1) {
    if (series[i].views > series[peakIndex].views) peakIndex = i;
  }
  const peak = series[peakIndex];
  const peakLabel = formatInteger(peak.views, i18n.language);
  const peakLblLeft = Math.min(84, Math.max(10, xp(peakIndex)));

  return (
    <div className="sheet">
      <div className="sheet-hd">
        <h2 className="sheet-title">
          {t('ops.chart.title')}
          {platform && (
            <span className="pc-scope">
              <PbBadge platform={platform.platform} />
              {platformLabel(t, platform.platform)}
            </span>
          )}
        </h2>
        <span className="sub-note">
          {platform
            ? t('ops.chart.scopeNote', { word })
            : t('ops.chart.allNote', { word })}
        </span>
      </div>
      {hasData ? (
        <div
          className="trend-plot"
          role="img"
          aria-label={t('ops.chart.aria', { peak: peakLabel, word })}
        >
          <div
            className="trend-grid-line"
            style={{
              left: '6%',
              right: '6%',
              bottom: `${((CHART_PAD_B / CHART_H) * 100).toFixed(2)}%`,
            }}
          />
          <div
            className="trend-grid-line dashed"
            style={{
              left: '6%',
              right: '6%',
              bottom: `${(100 - yPct(max / 2)).toFixed(2)}%`,
            }}
          />
          <svg
            className="trend-svg"
            viewBox={`0 0 1000 ${CHART_H}`}
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polyline
              points={points}
              fill="none"
              stroke="var(--accent)"
              strokeWidth="2.4"
              strokeLinejoin="round"
              strokeLinecap="round"
              vectorEffect="non-scaling-stroke"
            />
          </svg>
          {series.map((p, i) => (
            <span
              key={p.date}
              className={`trend-dot${i === peakIndex ? ' peak' : p.views ? '' : ' zero'}`}
              aria-hidden="true"
              style={{
                left: `${xp(i).toFixed(2)}%`,
                top: `${yPct(p.views).toFixed(2)}%`,
              }}
            />
          ))}
          <span
            className="trend-peak-lab"
            aria-hidden="true"
            style={{
              left: `${peakLblLeft.toFixed(1)}%`,
              top: `max(2px, calc(${yPct(peak.views).toFixed(2)}% - 27px))`,
            }}
          >
            {t('ops.chart.peak', { value: peakLabel })}
          </span>
          {series.map((p, i) => {
            const isMid = i === Math.floor(lastIndex / 2);
            const cls =
              i === 0
                ? 'x-tick first'
                : i === lastIndex
                  ? 'x-tick last'
                  : isMid
                    ? 'x-tick mid'
                    : i % 2 === 0
                      ? 'x-tick step2'
                      : 'x-tick skip';
            return (
              <span
                key={`tick-${p.date}`}
                className={cls}
                aria-hidden="true"
                style={{ left: `${xp(i).toFixed(2)}%` }}
              >
                {shortDate(p.date, i18n.language)}
              </span>
            );
          })}
        </div>
      ) : (
        <p className="step-empty">{t('ops.chart.noPublish')}</p>
      )}
    </div>
  );
}

/* ── 表现最好的内容 ───────────────────────────────────────────── */

function reviewRowSub(
  row: OpsReviewRow,
  t: (key: string, options?: Record<string, unknown>) => string,
  locale: string,
): string {
  const parts = [platformLabel(t, row.platform)];
  if (row.impressions !== null) {
    parts.push(
      t('ops.row.impressions', {
        n: formatInteger(row.impressions, locale),
        word: impressionsWord(t, row.platform),
      }),
    );
  }
  if (row.ctrPct !== null) {
    parts.push(t('ops.row.ctr', { rate: Math.round(row.ctrPct * 10) / 10 }));
  }
  if (row.completionRate !== null) {
    parts.push(t('ops.row.completion', { rate: Math.round(row.completionRate * 1000) / 10 }));
  }
  if (row.interactionRatePct !== null) {
    parts.push(t('ops.row.interRate', { pct: row.interactionRatePct }));
  }
  return parts.join(' · ');
}

function ReviewPoolSheet({
  view,
  scope,
  onSelect,
  onEditReview,
}: {
  view: OpsReviewView;
  scope: OpsReviewPlatform | null;
  onSelect: (platform: SocialPlatformId | null) => void;
  onEditReview: (reviewId: string) => void;
}) {
  const { t, i18n } = useTranslation('chat');
  const locale = i18n.language;
  const allRows = scope ? scope.top : view.pool;
  const count = scope ? scope.count : view.lead.published;
  const word = viewsWord(t, scope?.platform ?? null);
  // 表现榜原来一次画全量（30 条 = 一整屏的行）。露出 12 条 + 展开更多，与
  // 台账列表同一页大小；切平台（resetKey）回第一页。
  const paged = useOpsListPage(allRows, 12, scope ? scope.platform : 'all');
  const listRef = useRef<HTMLUListElement>(null);
  useLayoutEffect(() => {
    const el = listRef.current;
    if (!el) return;
    el.style.scrollBehavior = 'auto';
    el.scrollTop = 0;
    el.style.scrollBehavior = '';
  }, [paged.visible.length]);

  return (
    <div className="sheet">
      <div className="sheet-hd">
        <h2 className="sheet-title">
          {t('ops.review.pool.title')}
          <span className="count-mut">{t('ops.review.pool.count', { n: count })}</span>
        </h2>
        {scope ? (
          <button type="button" className="btn btn-sec btn-xs" onClick={() => onSelect(null)}>
            {t('ops.reviewBoard.clear')}
          </button>
        ) : (
          <span className="sub-note">{word}</span>
        )}
      </div>
      {allRows.length === 0 ? (
        <p className="step-empty">{t('ops.review.pool.empty')}</p>
      ) : (
        <>
          <ul className="row-list" ref={listRef}>
            {paged.visible.map((row, i) => (
            <li className="rl-row review-row" key={row.reviewId}>
              <span className="rank-num">{i + 1}</span>
              <PbBadge platform={row.platform} />
              <div className="rl-main">
                <div className="rl-title" title={row.title}>
                  {row.title}
                </div>
                <div className="rl-sub">{reviewRowSub(row, t, locale)}</div>
                {row.commentSample && (
                  <div className="quote-line">
                    <b>{t('ops.row.quote')}</b> <span>{row.commentSample}</span>
                  </div>
                )}
              </div>
              <div className="rl-side">
                <div className="review-views">
                  <b>{formatInteger(row.views, locale)}</b>
                  <span>{viewsWord(t, row.platform)}</span>
                </div>
                <button
                  type="button"
                  className="icon-btn"
                  aria-label={t('ops.row.editReview', { title: row.title })}
                  title={t('ops.row.editReview', { title: row.title })}
                  onClick={() => onEditReview(row.reviewId)}
                >
                  <Pencil size={15} aria-hidden="true" />
                </button>
              </div>
            </li>
            ))}
          </ul>
          <OpsListMore remaining={paged.remaining} onMore={paged.more} />
        </>
      )}
    </div>
  );
}

/* ── 要点页脚 ─────────────────────────────────────────────────── */

function NotesFooter({ domain }: { domain: 'review' }) {
  const { t } = useTranslation('chat');
  const [open, setOpen] = useState(false);
  const notes = [1, 2, 3, 4].map((n) => t(`ops.notes.${domain}.${n}`));
  return (
    <footer className="notes-footer">
      <button
        type="button"
        className="notes-toggle"
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        {t('ops.notes.titleToggle', { n: notes.length })}
        {open ? <ChevronDown size={14} aria-hidden="true" /> : <ChevronRight size={14} aria-hidden="true" />}
      </button>
      <div className={`notes-4${open ? '' : ' collapsed'}`}>
        {notes.map((note, i) => (
          <div key={i}>
            <i aria-hidden="true" />
            <span>{note}</span>
          </div>
        ))}
      </div>
    </footer>
  );
}
