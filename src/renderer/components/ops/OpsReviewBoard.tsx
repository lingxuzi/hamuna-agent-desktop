import { useTranslation } from 'react-i18next';
import { Pencil } from 'lucide-react';

import type { OpsReviewPlatform, OpsReviewPlatformInsight, OpsReviewView } from '../../../shared/ops-derive';
import type { SocialPlatformId } from '../../../shared/socialPlatforms';
import { PbBadge } from './OpsBits';
import { formatInteger, platformLabel, viewsWord } from './opsFormat';

/**
 * 复盘页「分平台表现」数据板：每个有复盘记录的平台一张卡。
 *
 * 点击卡 = 只看该平台的折线图与排行；再点一次或点「看全部平台」恢复。
 * 只做呈现：聚合、占比、互动率、趋势序列全部由 `deriveReviewView` 给出。
 */
export default function OpsReviewBoard({
  view,
  selected,
  onSelect,
  onNewReview,
}: {
  view: OpsReviewView;
  selected: SocialPlatformId | null;
  onSelect: (platform: SocialPlatformId | null) => void;
  onNewReview: () => void;
}) {
  const { t, i18n } = useTranslation('chat');
  if (view.platforms.length === 0) {
    return (
      <section className="sheet plat-board">
        <div className="empty-block">
          <div className="empty-mark" aria-hidden="true">
            <i />
            <i />
          </div>
          <div className="empty-title">{t('ops.reviewBoard.emptyTitle')}</div>
          <p className="empty-desc">{t('ops.reviewBoard.emptyDesc')}</p>
          <button type="button" className="btn btn-pri" onClick={onNewReview}>
            <Pencil size={14} aria-hidden="true" />
            {t('ops.act.manualEntry')}
          </button>
        </div>
      </section>
    );
  }
  return (
    <section className="sheet plat-board">
      <div className="sheet-hd">
        <h2 className="sheet-title">
          {t('ops.reviewBoard.title')}
          <span className="count-mut">
            {t('ops.reviewBoard.platformCount', { n: view.platforms.length })}
          </span>
        </h2>
        {view.platformInsight && (
          <span className="sub-note">
            {insightText(view.platformInsight, (p) => platformLabel(t, p), t)}
          </span>
        )}
      </div>
      <div className="ops-plat-grid">
        {view.platforms.map((p) => (
          <PlatformCard
            key={p.platform}
            data={p}
            on={selected === p.platform}
            locale={i18n.language}
            onToggle={() => onSelect(selected === p.platform ? null : p.platform)}
          />
        ))}
      </div>
    </section>
  );
}

function insightText(
  insight: OpsReviewPlatformInsight,
  name: (p: SocialPlatformId) => string,
  t: (key: string, values?: Record<string, unknown>) => string,
): string {
  if (insight.high === insight.low) {
    return t('ops.reviewBoard.insightSingle', { platform: name(insight.high), pct: insight.highPct });
  }
  return t('ops.reviewBoard.insightHighLow', {
    high: name(insight.high),
    highPct: insight.highPct,
    low: name(insight.low),
    lowPct: insight.lowPct,
  });
}

function PlatformCard({
  data,
  on,
  locale,
  onToggle,
}: {
  data: OpsReviewPlatform;
  on: boolean;
  locale: string;
  onToggle: () => void;
}) {
  const { t } = useTranslation('chat');
  const name = platformLabel(t, data.platform);
  const completion =
    data.completionRate !== null ? `${Math.round(data.completionRate * 1000) / 10}%` : '—';
  // 原型占比取整（15.8% → 16%），进度条宽度与文字同数。
  const share = Math.round(data.sharePct);
  return (
    <button
      type="button"
      className="ops-plat-card"
      aria-pressed={on}
      onClick={onToggle}
      title={t(on ? 'ops.reviewBoard.clearHint' : 'ops.reviewBoard.onlyHint', { platform: name })}
    >
      <span className="ops-pc-top">
        <span className="ops-pc-id">
          <PbBadge platform={data.platform} />
          <span className="ops-pc-name">{name}</span>
        </span>
        {on ? (
          <span className="ops-pc-on">{t('ops.reviewBoard.viewing')}</span>
        ) : (
          <span className="ops-pc-count">{t('ops.reviewBoard.countReviews', { n: data.count })}</span>
        )}
      </span>
      <span className="ops-pc-main">
        <span className="ops-pc-views">
          <b>{formatInteger(data.views, locale)}</b>
          <small>{viewsWord(t, data.platform)}</small>
        </span>
        <span className="ops-pc-share">{t('ops.reviewBoard.share', { pct: share })}</span>
      </span>
      <span className="ops-pc-bar" aria-hidden="true">
        <i style={{ width: `${share}%` }} />
      </span>
      <span className="ops-pc-grid">
        <span>
          <small>{t('ops.reviewBoard.interRate')}</small>
          <b>{data.interactionRatePct !== null ? `${data.interactionRatePct}%` : '—'}</b>
        </span>
        <span>
          <small>{t('ops.reviewBoard.completion')}</small>
          <b>{completion}</b>
        </span>
        <span>
          <small>{t('ops.reviewBoard.followers')}</small>
          <b>{data.followers > 0 ? `+${formatInteger(data.followers, locale)}` : '—'}</b>
        </span>
      </span>
      <Sparkline series={data.series} />
      <span className="ops-pc-best">
        <span className="ops-pc-best-top">
          <small>{t('ops.reviewBoard.best')}</small>
          <small>
            {t('ops.reviewBoard.bestViews', {
              n: formatInteger(data.best.views, locale),
              word: viewsWord(t, data.platform),
            })}
          </small>
        </span>
        <span className="ops-pc-best-t" title={data.best.title}>
          {data.best.title || '—'}
        </span>
      </span>
    </button>
  );
}

/** 近 15 天迷你趋势：SVG 只画线，线宽用 non-scaling-stroke 保持恒定。 */
function Sparkline({ series }: { series: { date: string; views: number }[] }) {
  const max = Math.max(0, ...series.map((s) => s.views));
  if (max === 0) return <span className="ops-pc-spark" aria-hidden="true" />;
  const H = 40;
  const pad = 4;
  const last = Math.max(series.length - 1, 1);
  const pts = series
    .map((s, i) => `${((i / last) * 100).toFixed(1)},${(pad + (H - pad * 2) * (1 - s.views / max)).toFixed(1)}`)
    .join(' ');
  return (
    <span className="ops-pc-spark" aria-hidden="true">
      <svg className="ops-pc-spark-svg" viewBox={`0 0 100 ${H}`} preserveAspectRatio="none">
        <polygon points={`0,${H} ${pts} 100,${H}`} className="spark-area" />
        <polyline points={pts} className="spark-line" vectorEffect="non-scaling-stroke" />
      </svg>
    </span>
  );
}
