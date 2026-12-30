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

import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Trash2 } from 'lucide-react';

import type { OpsAsset, OpsBenchmark, OpsClue, OpsClueStatus } from '../../../shared/ops';
import { platformLabel } from './opsFormat';
import { opsErrorMessage, opsUpsert } from './opsWrite';
import {
  OPS_LIST_PAGE,
  OpsListMore,
  OpsListTools,
  opsListMatches,
  useOpsListPage,
} from './OpsListTools';
import { useToastOptional } from '@/components/Toast';
import { ExternalLink } from '@/components/ExternalLink';
import { ExternalLink as ExternalLinkIcon } from 'lucide-react';

/** 状态往后推一格。循环回 new —— 归档后想捡回来，点一次就行。 */
const NEXT_STATUS: Record<OpsClueStatus, OpsClueStatus> = {
  new: 'qualified',
  qualified: 'archived',
  archived: 'new',
};

/** 状态色相。与 `.ops-chip` 的修饰类一一对应，不在此处写颜色。 */
const CLUE_TONE: Record<OpsClueStatus, string> = {
  new: 'info',
  qualified: 'good',
  archived: 'mut',
};

export interface OpsCluesProps {
  workspace: string;
  /** 台账里的全部线索。 */
  clues: OpsClue[];
  /** 素材清单：线索的 assetId 要翻成标题，人才知道这条评论挂在哪条内容下。 */
  assets: OpsAsset[];
  /** 对标账号清单：获客线索的 benchmarkId 要翻成账号名（「对标号获客 · 某某」）。 */
  benchmarks: OpsBenchmark[];
  /** 删除走面板的确认框（确认框由 OpsPanel 持有）。 */
  onDelete: (clue: OpsClue) => void;
}

export function OpsClues({ workspace, clues, assets, benchmarks, onDelete }: OpsCluesProps) {
  const { t } = useTranslation('chat');
  const toast = useToastOptional();

  const assetTitle = useMemo(() => {
    const map = new Map<string, string>();
    for (const asset of assets) map.set(asset.id, asset.title);
    return map;
  }, [assets]);
  const benchmarkName = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of benchmarks) map.set(b.id, b.name);
    return map;
  }, [benchmarks]);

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

  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<'all' | OpsClueStatus>('all');
  const statusCounts = useMemo(
    () => ({
      new: clues.filter((c) => c.status === 'new').length,
      qualified: clues.filter((c) => c.status === 'qualified').length,
      archived: clues.filter((c) => c.status === 'archived').length,
    }),
    [clues],
  );
  const filtered = useMemo(
    () =>
      clues.filter((clue) => {
        if (statusFilter !== 'all' && clue.status !== statusFilter) return false;
        return opsListMatches(`${clue.authorName} ${clue.content}`, query);
      }),
    [clues, statusFilter, query],
  );
  const paged = useOpsListPage(
    filtered,
    OPS_LIST_PAGE,
    `${query}|${statusFilter}`,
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

      {clues.length > 0 && (
        <OpsListTools
          query={query}
          onQuery={setQuery}
          searchPlaceholder={t('ops.clue.searchPlaceholder')}
          filters={[
            { key: 'all', label: t('ops.list.all'), count: clues.length },
            { key: 'new', label: t('ops.clue.status.new'), count: statusCounts.new },
            {
              key: 'qualified',
              label: t('ops.clue.status.qualified'),
              count: statusCounts.qualified,
            },
            {
              key: 'archived',
              label: t('ops.clue.status.archived'),
              count: statusCounts.archived,
            },
          ]}
          activeFilter={statusFilter}
          onFilter={setStatusFilter}
          filterLabel={t('ops.list.filterLabel')}
          shown={paged.visible.length}
          total={clues.length}
        />
      )}
      {clues.length === 0 ? (
        <p className="ops-empty">{t('ops.clue.empty')}</p>
      ) : filtered.length === 0 ? (
        <p className="ops-empty">{t('ops.list.noMatch')}</p>
      ) : (
        <ol className="ops-list ops-clues">
          {paged.visible.map((clue) => {
            const next = NEXT_STATUS[clue.status];
            const author = clue.authorName.trim() || t('ops.clue.noAuthor');
            // 两行两件事：第一行是评论本身，第二行是它从哪来。
            //
            // 获客线索挂在对标号的作品下，翻不成自己的素材标题；它要说的
            // 是「来源不同」，所以给对标号的名字 + 回原文的链接。自己作品
            // 下的评论没有外部地址，只说挂在哪条素材下。
            const linked =
              clue.origin === 'benchmark'
                ? t('ops.clue.benchmarkSource', {
                    name:
                      (clue.benchmarkId && benchmarkName.get(clue.benchmarkId)) ||
                      t('ops.clue.origin.benchmark'),
                  })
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
                    {/* 标题单独包一层 flex（设计稿 `.row .ttl`，mt.css:211）。
                        不是装饰：`strong` 是行内元素，`overflow: hidden` 对行内
                        盒无效 —— 长线索会把整行撑出卡片（实测 scrollWidth 1620
                        对卡片 1144），既没有省略号也横向溢出。进了 flex 容器
                        它才被块级化，`text-overflow` 才生效。 */}
                    <span className="ttl">
                      <strong>{clue.content.trim() || t('ops.clue.noContent')}</strong>
                    </span>
                    {/* 副行是这条线索的身份：谁 · 哪来的 · 想干什么。关联作品
                        另起一行 —— 混进同一句「·」串里，读的人分不清「成片」
                        是素材名还是标签。 */}
                    <span className="ops-clue-sub">
                      <small>
                        {[author, platformLabel(t, clue.platform), t(`ops.clue.intent.${clue.intent}`)]
                          .filter(Boolean)
                          .join(' · ')}
                      </small>
                      {/* 状态胶囊贴着线索自己的身份行：放在行最右时它跟评论之间隔着一整片
                          空白，眼睛要横跨半屏才把「这条 / 什么状态」配起来。它是这条
                          线索的状态，不是整行的尾部操作。 */}
                      <button
                        type="button"
                        className={`ops-chip ${CLUE_TONE[clue.status]} ops-clue-status`}
                        onClick={() => void setStatus(clue, next)}
                        title={t('ops.clue.statusNext', { status: t(`ops.clue.status.${next}`) })}
                      >
                        {t(`ops.clue.status.${clue.status}`)}
                      </button>
                    </span>
                    {/* 获客线索点得回原文（`sourceUrl`）；没有地址就只有一行文字。 */}
                    {linked &&
                      (clue.sourceUrl ? (
                        <ExternalLink className="ops-clue-linked" href={clue.sourceUrl}>
                          {linked}
                          {/* 设计稿 `.assoc` 在文末挂一个 12px 的外链图标
                              （`icon('external','sm')`）。纯文字看不出「点了会
                              离开应用」，图标顺手补上这个提示。 */}
                          <ExternalLinkIcon size={12} aria-hidden="true" />
                        </ExternalLink>
                      ) : (
                        <span className="ops-clue-linked muted">{linked}</span>
                      ))}
                  </span>
                  <button
                    type="button"
                    className="row-edit"
                    onClick={() => onDelete(clue)}
                    aria-label={t('ops.clue.delete')}
                    title={t('ops.clue.delete')}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {clues.length > 0 && (
        <OpsListMore remaining={paged.remaining} onMore={paged.more} />
      )}
    </section>
  );
}
