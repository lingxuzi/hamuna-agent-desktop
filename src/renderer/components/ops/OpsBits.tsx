// 制版台公共件：画幅徽章 / 工作条 / 焦点带。五域共用同一套语言，
// 不各画一遍——改一处就改全部。

import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import type { OpsAspect, OpsContentForm } from '../../../shared/ops';
import type { SocialPlatformId } from '../../../shared/socialPlatforms';

/** 小号实底平台徽章：复盘页卡片 / 排行 / 作用域标签用（与设计稿 `.p-badge.p-xs` 同档）。 */
export function PbBadge({ platform }: { platform: SocialPlatformId }) {
  const { t } = useTranslation('chat');
  return (
    <span className="ops-pb" data-p={platform} title={t(`accounts.platform.${platform}`, { ns: 'settings' })}>
      {t(`ops.platformBadge.${platform}`)}
    </span>
  );
}

/** 文字画幅徽章：有画幅写 `9:16`，纯文字写「文字」，其余「待定」。 */
export function RatioChip({
  aspect,
  form,
}: {
  aspect?: OpsAspect | null;
  form?: OpsContentForm | null;
}) {
  const { t } = useTranslation('chat');
  if (aspect === '9:16' || aspect === '1:1' || aspect === '16:9') {
    return (
      <span className="ratio-chip" title={`${t('ops.form.start.aspect')} ${aspect}`}>
        {aspect}
      </span>
    );
  }
  if (form === 'text_only') {
    return (
      <span className="ratio-chip ratio-doc" title={t('ops.run.textOnly')}>
        {t('ops.run.textOnly')}
      </span>
    );
  }
  return (
    <span className="ratio-chip ratio-tbd" title={t('ops.run.tbd')}>
      {t('ops.run.tbd')}
    </span>
  );
}

export interface WorkMetric {
  value: ReactNode;
  label: string;
}

export interface WorkDistSeg {
  key: string;
  label: string;
  value: number;
  /** 可选指定颜色（CSS color 值）；不给就用 tone-N 轮换。 */
  color?: string;
}

/** 工作条：指标数字对 + 同行分布条 + 可选动作。 */
export function WorkStrip({
  metrics,
  dist,
  distCaption,
  actions,
}: {
  metrics: WorkMetric[];
  dist?: WorkDistSeg[];
  distCaption?: string;
  actions?: ReactNode;
}) {
  const total = dist ? dist.reduce((sum, seg) => sum + Math.max(0, seg.value), 0) : 0;
  const shown = total > 0 ? (dist ?? []).filter((seg) => seg.value > 0) : [];
  return (
    <div className="work-strip">
      <div className="ws-stats">
        {metrics.map((metric) => (
          <span className="m-pair" key={metric.label}>
            <b>{metric.value}</b>
            <span>{metric.label}</span>
          </span>
        ))}
      </div>
      {shown.length > 0 && (
        <div className="dist-inline">
          {distCaption && <span className="dist-cap">{distCaption}</span>}
          <div className="dist-bar">
            {shown.map((seg, i) => (
              <i
                key={seg.key}
                className={`dist-seg tone-${i % 5}`}
                style={{
                  width: `${((seg.value / total) * 100).toFixed(2)}%`,
                  ...(seg.color ? { background: seg.color } : {}),
                }}
                title={`${seg.label} ${seg.value}`}
              />
            ))}
          </div>
          <div className="dist-legend">
            {shown.map((seg, i) => (
              <span key={seg.key}>
                <i
                  className={`tone-${i % 5}`}
                  style={seg.color ? { background: seg.color } : undefined}
                />
                {seg.label} {seg.value}
              </span>
            ))}
          </div>
        </div>
      )}
      {actions && <div className="ws-actions">{actions}</div>}
    </div>
  );
}

/** 焦点带：深色横条，写「现在最该做什么」+ 一个反色主钮。 */
export function FocusBar({
  eyebrow,
  title,
  sub,
  action,
}: {
  eyebrow: string;
  title: string;
  sub?: ReactNode;
  action?: ReactNode;
}) {
  return (
    <div className="focus-bar">
      <div className="fb-main">
        <span className="fb-eyebrow">{eyebrow}</span>
        <div className="fb-title" title={title}>
          {title}
        </div>
        {sub && <div className="fb-sub">{sub}</div>}
      </div>
      {action}
    </div>
  );
}
