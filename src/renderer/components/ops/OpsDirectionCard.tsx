// 方向域的主卡：一个平台一行，每行可写原话、可交给 Agent 结构化、可采纳修订。
//
// 为什么单独一个文件而不是塞进 OpsCards.tsx 的共用卡片族：其余四域的行是
// 「看一眼」的台账行，方向行是**唯一带三个动作**的行（写原话 / 交给 Agent /
// 采纳修订）。塞进共用族会让 renderRows 那个 switch 长出第三层分支。

import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, ChevronDown, Sparkles, X } from 'lucide-react';

import type { OpsDirectionRow, OpsDirectionView } from '../../../shared/ops-derive';
import { contentTypeLabel, platformLabel, shortDate } from './opsFormat';

interface DirectionActions {
  /** 正在提交（冻结按钮，避免连点写出两个修订）。 */
  busy: boolean;
  onWriteBrief: (platform: OpsDirectionRow['platform']) => void;
  /** 把这一行的原话连同运营纪律发给 Agent，让它结构化 / 提修订。 */
  onAskAgent: (row: OpsDirectionRow) => void;
  onAcceptProposal: (row: OpsDirectionRow) => void;
  onRejectProposal: (row: OpsDirectionRow) => void;
  /** 直接改体裁偏好（`contentTypes`，G183）。只有已存在的方向记录可改。 */
  onEditGenres: (row: OpsDirectionRow) => void;
}

export interface OpsDirectionCardProps extends DirectionActions {
  view: OpsDirectionView;
}

export function OpsDirectionCard({
  view,
  busy,
  onWriteBrief,
  onAskAgent,
  onAcceptProposal,
  onRejectProposal,
  onEditGenres,
}: OpsDirectionCardProps) {
  const { t } = useTranslation('chat');
  return (
    <section className="ops-card ops-c-top">
      <div className="ops-card-head">
        <h2>{t('ops.pool.direction.title')}</h2>
      </div>
      {view.pool.length === 0 ? (
        <p className="ops-empty">{t('ops.pool.direction.empty')}</p>
      ) : (
        <ol className="ops-list ops-dirs">
          {view.pool.map((row) => (
            <DirectionRow
              // 没立过方向的平台没有记录 id，用平台当身份。直接用 row.id 会让
              // 多行共用同一个 key（null → "null"），React 对不上旧子树就会
              // 重挂载并反复报重复 key —— 在 DEV 下每次 reconcile 都报一次，
              // 叠加日志回灌就是「点方向整个 app 卡死」。
              key={row.id ?? `platform:${row.platform}`}
              row={row}
              busy={busy}
              onWriteBrief={onWriteBrief}
              onAskAgent={onAskAgent}
              onAcceptProposal={onAcceptProposal}
              onRejectProposal={onRejectProposal}
              onEditGenres={onEditGenres}
            />
          ))}
        </ol>
      )}
    </section>
  );
}

function DirectionRow({
  row,
  busy,
  onWriteBrief,
  onAskAgent,
  onAcceptProposal,
  onRejectProposal,
  onEditGenres,
}: DirectionActions & { row: OpsDirectionRow }) {
  const { t, i18n } = useTranslation('chat');
  // 结构化过的行才可折叠（chevron）；没有结构化内容的行**常展开**。
  //
  // 这一处刻意偏离设计稿：设计稿给「没有结构化内容」的行也挂了 disabled
  // 的 toggle，于是那一行折起来又打不开，只剩标题和副文本 —— 「写方向」和
  // 「交给 Agent 整理」两个按钮就此没有入口，功能丢了。面板的原则是每个
  // 动作都要能落盘，所以这类行保留展开态。
  const hasBody = row.positioning !== '' || row.pillars.length > 0 || row.contentTypes.length > 0;
  const [expanded, setExpanded] = useState(false);
  // 有修订待确认时**强制展开**：修订内容和「采纳 / 驳回」都在折叠区里，默认
  // 折起来等于让人看不见 Agent 改了什么、也点不到采纳 —— 而这正是这一行此刻
  // 唯一该做的事。人折叠过也不给（`hasProposal` 优先）：折起来的 pending 行在
  // 视觉上和「没东西可做」的行一模一样。
  const open = row.hasProposal ? true : hasBody ? expanded : true;
  const headline = row.positioning || row.brief || t('ops.direction.noBrief');
  // 副文本按「此刻这一行最该说的事」排：有修订就说修订理由，有原话就说原话，
  // 都没有（没定义过的平台）就说没定义 —— 不能拿 null 天数列进句子。
  const sub =
    row.proposalRationale !== null
      ? t('ops.direction.proposalSub', { reason: row.proposalRationale })
      : row.brief
        ? t('ops.direction.briefSub', { brief: row.brief })
        : row.idleDays !== null
          ? t('ops.direction.idleSub', { days: row.idleDays })
          : t('ops.direction.needBrief');

  return (
    <li
      className={row.hasProposal ? 'pending' : undefined}
      data-open={open}
      // 焦点卡的「去处理修订」靠这个属性找到要滚过去的那一行。
      data-platform={row.platform}
    >
      <div className="ops-dir-row">
        <div className="ops-dir-head">
          <span className="ops-lg" data-p={row.platform} data-size="lg" aria-hidden="true">
            {t(`ops.platformBadge.${row.platform}`)}
          </span>
          <div className="t">
            <button
              type="button"
              className="ops-dir-toggle"
              aria-expanded={open}
              // 无内容可折 / 有修订必须摊开 —— 两种情况下折叠按钮都不该可点。
              disabled={!hasBody || row.hasProposal}
              onClick={() => setExpanded((v) => !v)}
            >
              <span>{headline}</span>
              {hasBody && !row.hasProposal && <ChevronDown className="chev" aria-hidden="true" />}
            </button>
            <small>{sub}</small>
          </div>
          {/* 右列印平台名 —— 用 `.r`（14px / 600）而不是 `.n`（serif 16px 数值列）。
              两者的右缘对齐，切域时列表右界不跳；但衬线 16px 套在汉字上会比
              标题还大一档。 */}
          <span className="r">{platformLabel(t, row.platform)}</span>
        </div>

        {open && (
          <div className="ops-dir-inner">
            {(row.audience || row.goal || row.cadence || row.pillars.length > 0) && (
              <dl className="ops-dir-body">
                {row.audience && (
                  <>
                    <dt>{t('ops.direction.audience')}</dt>
                    <dd>{row.audience}</dd>
                  </>
                )}
                {row.goal && (
                  <>
                    <dt>{t('ops.direction.goal')}</dt>
                    <dd>{row.goal}</dd>
                  </>
                )}
                {row.cadence && (
                  <>
                    <dt>{t('ops.direction.cadence')}</dt>
                    <dd>{row.cadence}</dd>
                  </>
                )}
                {row.pillars.length > 0 && (
                  <>
                    <dt>{t('ops.direction.pillars')}</dt>
                    <dd className="ops-dir-pillars">
                      {row.pillars.map((pillar) => (
                        <span key={pillar} className="ops-dir-pillar">
                          {pillar}
                        </span>
                      ))}
                    </dd>
                  </>
                )}
                {row.id !== null && (
                  <>
                    <dt>{t('ops.direction.contentTypes')}</dt>
                    <dd className="ops-dir-pillars">
                      {row.contentTypes.length === 0 ? (
                        <span className="ops-dir-pillar is-empty">
                          {t('ops.direction.contentTypesEmpty')}
                        </span>
                      ) : (
                        row.contentTypes.map((slug) => (
                          <span key={slug} className="ops-dir-pillar">
                            {contentTypeLabel(t, slug)}
                          </span>
                        ))
                      )}
                    </dd>
                  </>
                )}
              </dl>
            )}

            {/* 采纳之前必须让人看到「改成这样」。只有一句理由就让人点头，等于
                让人在自己看不见的地方替 Agent 拍板。修订没提到的字段不列 ——
                列出来会让人以为那些也要被清空。 */}
            {row.proposal && (
              <div className="ops-dir-proposal">
                <div className="ops-dir-proposal-head">
                  <strong>{t('ops.direction.proposalTitle')}</strong>
                  {row.proposal.proposedAt && (
                    <span>{shortDate(row.proposal.proposedAt, i18n.language)}</span>
                  )}
                </div>
                <dl className="ops-dir-body">
                  {row.proposal.positioning !== undefined && (
                    <>
                      <dt>{t('ops.direction.positioning')}</dt>
                      <dd>{row.proposal.positioning || '—'}</dd>
                    </>
                  )}
                  {row.proposal.audience !== undefined && (
                    <>
                      <dt>{t('ops.direction.audience')}</dt>
                      <dd>{row.proposal.audience || '—'}</dd>
                    </>
                  )}
                  {row.proposal.pillars !== undefined && (
                    <>
                      <dt>{t('ops.direction.pillars')}</dt>
                      <dd className="ops-dir-pillars">
                        {row.proposal.pillars.length === 0 ? (
                          '—'
                        ) : (
                          row.proposal.pillars.map((pillar) => (
                            <span key={pillar} className="ops-dir-pillar">
                              {pillar}
                            </span>
                          ))
                        )}
                      </dd>
                    </>
                  )}
                  {row.proposal.goal !== undefined && (
                    <>
                      <dt>{t('ops.direction.goal')}</dt>
                      <dd>{row.proposal.goal || '—'}</dd>
                    </>
                  )}
                  {row.proposal.cadence !== undefined && (
                    <>
                      <dt>{t('ops.direction.cadence')}</dt>
                      <dd>{row.proposal.cadence || '—'}</dd>
                    </>
                  )}
                  {row.proposal.contentTypes !== undefined && (
                    <>
                      <dt>{t('ops.direction.contentTypes')}</dt>
                      <dd className="ops-dir-pillars">
                        {row.proposal.contentTypes.length === 0 ? (
                          '—'
                        ) : (
                          row.proposal.contentTypes.map((slug) => (
                            <span key={slug} className="ops-dir-pillar">
                              {contentTypeLabel(t, slug)}
                            </span>
                          ))
                        )}
                      </dd>
                    </>
                  )}
                </dl>
                {row.proposal.rationale && (
                  <p className="ops-dir-proposal-why">{row.proposal.rationale}</p>
                )}
              </div>
            )}

            {/* 修订在等：人此刻只需要两个动作，其余按钮先让开。 */}
            {row.hasProposal ? (
              <div className="ops-dir-acts">
                <button
                  type="button"
                  className="ops-act solid"
                  disabled={busy}
                  onClick={() => onAcceptProposal(row)}
                >
                  <Check aria-hidden="true" />
                  {t('ops.direction.accept')}
                </button>
                <button
                  type="button"
                  className="ops-act"
                  disabled={busy}
                  onClick={() => onRejectProposal(row)}
                >
                  <X aria-hidden="true" />
                  {t('ops.direction.reject')}
                </button>
              </div>
            ) : (
              <div className="ops-dir-acts">
                <button
                  type="button"
                  className="ops-act"
                  disabled={busy}
                  onClick={() => onWriteBrief(row.platform)}
                >
                  {row.brief ? t('ops.direction.editBrief') : t('ops.direction.writeBrief')}
                </button>
                <button
                  type="button"
                  className="ops-act solid"
                  disabled={busy || row.brief.trim() === ''}
                  onClick={() => onAskAgent(row)}
                  title={row.brief.trim() === '' ? t('ops.direction.needBrief') : undefined}
                >
                  <Sparkles aria-hidden="true" />
                  {hasBody ? t('ops.direction.revise') : t('ops.direction.structure')}
                </button>
                {row.id !== null && (
                  <button
                    type="button"
                    className="ops-act"
                    disabled={busy}
                    onClick={() => onEditGenres(row)}
                  >
                    {t('ops.direction.editGenres')}
                  </button>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </li>
  );
}
