// 评论线索视图。台账里的线索有两个来源，寿命不同：
//  - `own`：观众在**我们自己作品**下说的话，长期复盘材料；
//  - `benchmark`：对标号作品下「多少钱 / 在哪买」这类意向留言，即获客清单，
//    只保留 3 天（保鲜期在 Rust 读 / 写路径上执行，见 `ops_store`）。
//
// 人在这一页只有两个动作：**标状态** 和 **删**。没有「新建线索」按钮 ——
// 线索是 Agent 从评论页采上来的，人手写一条没有意义（commentId 是平台
// 侧的东西，人编不出来），所以这里只做**读与处置**。
//
// 状态是三态循环（new → qualified → archived → new）：点一次往前推一格。
// 「值得跟进」是人的判断，Agent 不替人标 —— 它连自己采到的线索是不是需求都
// 还不知道。获客线索离开 `new` 之后也不再按时间清 —— 人已经判过了。

import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';

import type { OpsAsset, OpsClue, OpsClueStatus } from '../../../shared/ops';
import { platformLabel } from './opsFormat';
import { opsErrorMessage, opsUpsert } from './opsWrite';
import { useToastOptional } from '@/components/Toast';
import { ExternalLink } from '@/components/ExternalLink';

/** 状态往后推一格。循环回 new —— 归档后想捡回来，点一次就行。 */
const NEXT_STATUS: Record<OpsClueStatus, OpsClueStatus> = {
  new: 'qualified',
  qualified: 'archived',
  archived: 'new',
};

export interface OpsCluesProps {
  workspace: string;
  /** 台账里的全部线索。 */
  clues: OpsClue[];
  /** 素材清单：线索的 assetId 要翻成标题，人才知道这条评论挂在哪条内容下。 */
  assets: OpsAsset[];
  /** 删除走面板的确认框（确认框由 OpsPanel 持有）。 */
  onDelete: (clue: OpsClue) => void;
}

export function OpsClues({ workspace, clues, assets, onDelete }: OpsCluesProps) {
  const { t } = useTranslation('chat');
  const toast = useToastOptional();

  const assetTitle = useMemo(() => {
    const map = new Map<string, string>();
    for (const asset of assets) map.set(asset.id, asset.title);
    return map;
  }, [assets]);

  const pending = useMemo(
    () => clues.filter((clue) => clue.status === 'new').length,
    [clues],
  );
  /** 获客线索条数。汇总行要把两个来源分开说 —— 一个是复盘材料，一个是
      三天就过期的获客清单，混成一个数读不出任何事。 */
  const leads = useMemo(
    () => clues.filter((clue) => clue.origin === 'benchmark' && clue.status === 'new').length,
    [clues],
  );

  const setStatus = useCallback(
    async (clue: OpsClue, status: OpsClueStatus) => {
      try {
        await opsUpsert(workspace, { kind: 'clue', id: clue.id, status });
      } catch (err) {
        toast?.error(t('ops.toast.saveFailed', { reason: opsErrorMessage(err) }));
      }
    },
    [workspace, toast, t],
  );

  return (
    <section className="ops-card ops-c-clue">
      <div className="ops-card-head">
        <h2>{t('ops.clue.title')}</h2>
        <span className="ops-sp" />
        <span className="ops-meta">{t('ops.clue.summary', { count: pending, leads })}</span>
      </div>
      <p className="ops-acc-scope">{t('ops.clue.scopeHint')}</p>

      {clues.length === 0 ? (
        <p className="ops-empty">{t('ops.clue.empty')}</p>
      ) : (
        <ol className="ops-list ops-clues">
          {clues.map((clue) => {
            const next = NEXT_STATUS[clue.status];
            const author = clue.authorName.trim() || t('ops.clue.noAuthor');
            // 获客线索挂在对标号的作品下，翻不成自己的素材标题；它要说的
            // 是「来源不同」。副行里换成来源标签，回看原文靠 `sourceUrl`。
            const linked =
              clue.origin === 'benchmark'
                ? t('ops.clue.origin.benchmark')
                : clue.assetId
                  ? t('ops.clue.asset', { name: assetTitle.get(clue.assetId) ?? clue.assetId })
                  : null;
            return (
              <li key={clue.id}>
                <div className="ops-list-row editable">
                  <span className="ops-thumb" data-platform={clue.platform} aria-hidden="true">
                    {author.charAt(0) || '·'}
                  </span>
                  <span className="t">
                    <strong>{clue.content.trim() || t('ops.clue.noContent')}</strong>
                    {/* 副行分两段：谁 · 哪来的 · 想干什么，是这条线索的身份；
                        关联哪条作品是另一件事，用一道分隔符分开。四段用同一个
                        「·」串成一句时，读的人分不清「成片」是素材名还是标签。 */}
                    <small>
                      {[author, platformLabel(t, clue.platform), t(`ops.clue.intent.${clue.intent}`)]
                        .filter(Boolean)
                        .join(' · ')}
                      {/* 获客线索点得回原文（`sourceUrl`）；自己作品下的
                          评论没有外部地址，只显示关联的素材标题。 */}
                      {clue.sourceUrl ? (
                        <ExternalLink className="ops-clue-linked" href={clue.sourceUrl}>
                          {linked}
                        </ExternalLink>
                      ) : (
                        linked && <span className="ops-clue-linked">{linked}</span>
                      )}
                    </small>
                  </span>
                  <button
                    type="button"
                    className={`ops-clue-status is-${clue.status}`}
                    onClick={() => void setStatus(clue, next)}
                    title={t('ops.clue.statusNext', { status: t(`ops.clue.status.${next}`) })}
                  >
                    {t(`ops.clue.status.${clue.status}`)}
                  </button>
                  <button
                    type="button"
                    className="row-edit row-del"
                    onClick={() => onDelete(clue)}
                    aria-label={t('ops.clue.delete')}
                    title={t('ops.clue.delete')}
                  >
                    <Trash2 size={13} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
