// 爆款作品视图：对标账号里过了门槛、且值得拆的那几条作品，连同拆解与文案分析。
//
// 为什么单独一页而不是塞进「对标账号」卡：那条卡是「参照系是谁」（账号级，
// 每平台 2–3 个），这一页是「他们最近哪几条真的爆了、怎么爆的」（作品级，
// 每个号 N 条）。混在一张卡里，账号数和作品数会被读成一件事。
//
// 人在这里只做两件事：**看**（拆解 / 文案分析）和**删**（这条已经不值得留）。
// 没有「新建」按钮 —— 爆款的数只能从平台读，人手填一个点赞数没有意义。
// 采集是 Agent 的活（`ops-benchmark-analysis` + `hamuna ops add hit`）。

import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, Trash2 } from 'lucide-react';

import type { OpsBenchmark, OpsHit } from '../../../shared/ops';
import { platformLabel } from './opsFormat';
import { openExternal } from '@/utils/openExternal';

export interface OpsHitsProps {
  /** 台账里的全部爆款作品。 */
  hits: OpsHit[];
  /** 对标账号清单：hit 的 benchmarkId 要翻成账号名，人才知道「谁爆的」。 */
  benchmarks: OpsBenchmark[];
  /** 删除走面板的确认框（确认框由 OpsPanel 持有）。 */
  onDelete: (hit: OpsHit) => void;
}

/** 数字缺失时为「—」不是 0：0 与「平台没给这个数」在判断爆款时是相反的两件事。 */
function metric(value: number | null, locale: string): string {
  return value === null ? '—' : new Intl.NumberFormat(locale).format(value);
}

export function OpsHits({ hits, benchmarks, onDelete }: OpsHitsProps) {
  const { t, i18n } = useTranslation('chat');
  const locale = i18n.language;

  const benchmarkName = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of benchmarks) map.set(b.id, b.name.trim() || b.profileUrl);
    return map;
  }, [benchmarks]);

  // 按对标账号分组，组内保持台账顺序（后扫到的在下），和线索页同一种排法。
  const groups = useMemo(() => {
    const map = new Map<string, OpsHit[]>();
    for (const hit of hits) {
      const list = map.get(hit.benchmarkId);
      if (list) list.push(hit);
      else map.set(hit.benchmarkId, [hit]);
    }
    return [...map.entries()];
  }, [hits]);

  return (
    <section className="ops-card ops-c-hit">
      <div className="ops-card-head">
        <h2>{t('ops.hit.title')}</h2>
        <span className="ops-sp" />
        <span className="ops-meta">{t('ops.hit.summary', { count: hits.length })}</span>
      </div>
      <p className="ops-acc-scope">{t('ops.hit.scopeHint')}</p>

      {hits.length === 0 ? (
        <p className="ops-empty">{t('ops.hit.empty')}</p>
      ) : (
        <div className="ops-hit-groups">
          {groups.map(([benchmarkId, list]) => (
            <div className="ops-hit-group" key={benchmarkId}>
              <h3 className="ops-hit-group-title">
                {benchmarkName.get(benchmarkId) ?? t('ops.hit.unknownBenchmark')}
              </h3>
              <ol className="ops-list ops-hits">
                {list.map((hit) => (
                  <li key={hit.id} className="ops-hit">
                    <div className="ops-hit-head">
                      <span className="ops-thumb" data-platform={hit.platform} aria-hidden="true">
                        {(hit.title.trim() || '·').charAt(0)}
                      </span>
                      <span className="t">
                        <span className="ttl">
                          <strong>{hit.title.trim() || t('ops.hit.noTitle')}</strong>
                        </span>
                        <small>
                          {[
                            platformLabel(t, hit.platform),
                            hit.publishedAt ? t('ops.hit.published', { date: hit.publishedAt }) : '',
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </small>
                      </span>
                      <button
                        type="button"
                        className="row-edit"
                        onClick={() => onDelete(hit)}
                        aria-label={t('ops.hit.delete')}
                        title={t('ops.hit.delete')}
                      >
                        <Trash2 size={14} aria-hidden="true" />
                      </button>
                    </div>

                    {/* 三个数并排：为什么进清单读得出来。缺失显示「—」。 */}
                    <div className="ops-hit-metrics">
                      <span>
                        <b>{metric(hit.likes, locale)}</b>
                        <small>{t('ops.hit.likes')}</small>
                      </span>
                      <span>
                        <b>{metric(hit.saves, locale)}</b>
                        <small>{t('ops.hit.saves')}</small>
                      </span>
                      <span>
                        <b>{metric(hit.comments, locale)}</b>
                        <small>{t('ops.hit.comments')}</small>
                      </span>
                      {hit.sampledAt && (
                        <span className="ops-hit-sampled">
                          {t('ops.hit.sampledAt', { at: hit.sampledAt })}
                        </span>
                      )}
                    </div>

                    {hit.deconstruction.trim() && (
                      <div className="ops-hit-analysis">
                        <span className="ops-hit-label">{t('ops.hit.deconstruction')}</span>
                        <p>{hit.deconstruction.trim()}</p>
                      </div>
                    )}
                    {hit.copyAnalysis.trim() && (
                      <div className="ops-hit-analysis">
                        <span className="ops-hit-label">{t('ops.hit.copyAnalysis')}</span>
                        <p>{hit.copyAnalysis.trim()}</p>
                      </div>
                    )}

                    <button
                      type="button"
                      className="ops-bm-link"
                      onClick={() => void openExternal(hit.workUrl)}
                      title={hit.workUrl}
                    >
                      <ExternalLink aria-hidden="true" />
                      <span>{hit.workUrl}</span>
                    </button>
                  </li>
                ))}
              </ol>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
