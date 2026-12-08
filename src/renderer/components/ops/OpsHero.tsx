import { useTranslation } from 'react-i18next';

import type { OpsMetric } from '../../../shared/ops-derive';
import { formatMetric } from './opsFormat';

interface OpsHeroProps {
  /** 左上角的小标签：这一句结论属于哪个域。 */
  eyebrow: string;
  /** 结论句：由调用方按域拼好（含数字与产品名），这里只负责排版。 */
  lead: React.ReactNode;
  metrics: OpsMetric[];
  /** 动作行，排在标签右侧。缺省不渲染——只读场景不给空按钮。 */
  actions?: React.ReactNode;
}

/**
 * Hero：一句结论 + 三等分指标带（+ 动作行）。
 *
 * 结论句在调用方拼，因为四个域的句式不同（待加工几条 / 本周排了几条 / 带了多少
 * 播放），塞进一个模板会变成四种条件分支。这里只管排版。
 *
 * 版式照麦田：`标签 ……… 动作` / 大字结论 / `数字 数字 数字` 三等分带。
 * 数字在上、标签在下 —— 指标带里读的是数，不是词。
 */
export default function OpsHero({ eyebrow, lead, metrics, actions }: OpsHeroProps) {
  const { t, i18n } = useTranslation('chat');
  return (
    <section className="ops-hero">
      <div className="ops-hero-top">
        <span className="ops-eyebrow">{eyebrow}</span>
        {actions && <div className="ops-acts">{actions}</div>}
      </div>
      <h1>{lead}</h1>
      <dl className="ops-metrics">
        {metrics.map((metric) => {
          const parts = formatMetric(metric, i18n.language);
          return (
            <div key={metric.key}>
              <dd>{`${parts.text}${parts.unit}`}</dd>
              <dt>{t(metric.key)}</dt>
            </div>
          );
        })}
      </dl>
    </section>
  );
}
