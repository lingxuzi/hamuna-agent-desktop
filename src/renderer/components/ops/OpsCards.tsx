import { Pencil } from 'lucide-react';
import { RatioChip } from './OpsBits';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { OPS_LIST_PAGE, OpsListMore, OpsListTools, opsListMatches, useOpsListPage } from './OpsListTools';

import { pickTargetGapDate } from '../../../shared/ops-derive';
import type {
  OpsAssetRow,
  OpsAssetView,
  OpsDistBar,
  OpsReviewPlatform,
  OpsReviewRow,
  OpsReviewView,
  OpsScheduleDay,
  OpsScheduleView,
  OpsTopicRow,
  OpsTopicView,
} from '../../../shared/ops-derive';
import {
  clockTime,
  formatHotness,
  formatInteger,
  formLabel,
  impressionsWord,
  platformLabel,
  shortDate,
  viewsWord,
  weekdayShort,
} from './opsFormat';

/* 四域共用的卡片族。结构只有五种：标题壳 / 分布条 / 主列表 / 深墨卡 / 要点。
   每个域换的是内容与口径，不是布局 —— 布局一域一变，窄栏摊平的 order 槽位
   就对不上了。 */

export function OpsCard({
  title,
  note,
  action,
  className,
  children,
}: {
  title: React.ReactNode;
  /** 卡头右端的注记：列表卡放数值列的单位，分布卡不放。 */
  note?: string;
  /** 卡头右端的动作（如筛选后「看全部平台」）。 */
  action?: React.ReactNode;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`ops-card ${className ?? ''}`}>
      <div className="ops-card-head">
        <h2>{title}</h2>
        {note && <span className="ops-meta">{note}</span>}
        {action}
      </div>
      {children}
    </section>
  );
}

function distLabel(
  bar: OpsDistBar,
  t: (key: string, options?: Record<string, unknown>) => string,
): string {
  if (bar.kind === 'platform') return platformLabel(t, bar.key as never);
  return t(`ops.dist.${bar.kind}.${bar.key}`);
}

export function OpsDistCard({
  view,
  className,
}: {
  view: OpsTopicView | OpsAssetView | OpsScheduleView | OpsReviewView;
  className?: string;
}) {
  const { t, i18n } = useTranslation('chat');
  // 百分比的分母是榜单之和（份额编码的诚实前提），不是台账全量 ——
  // 见 `ops-derive.ts::distTotal` 的注释。
  const total = view.dist.reduce((sum, bar) => sum + bar.value, 0);
  if (view.domain === 'schedule') {
    // 条宽的分母：有上限就对着上限画（「1 / 3 条」这根条还没满），没上限就
    // 对着榜上最高那条画（只比相对多少）。上限来自方向里写的节奏原文。
    return (
      <OpsCard
        title={t(`ops.dist.${view.domain}.title`)}
        note={t('ops.pool.schedule.quotaNote')}
        className={`ops-c-bars ops-quota ${className ?? ''}`}
      >
        {view.dist.length === 0 ? (
          <p className="empty step-empty">{t('ops.pool.schedule.empty')}</p>
        ) : (
          view.dist.map((bar) => {
            const limit = bar.limit ?? null;
            const scale = limit !== null ? limit : Math.max(1, ...view.dist.map((b) => b.value));
            const width = Math.min(100, Math.round((bar.value / scale) * 100));
            return (
              <div className="quota-row" key={`${bar.kind}:${bar.key}`}>
                <div className="quota-top">
                  <span>{distLabel(bar, t)}</span>
                  <span>
                    {limit !== null
                      ? t('ops.pool.schedule.quotaCountLimit', { n: bar.value, limit })
                      : t('ops.pool.schedule.quotaCount', { n: bar.value })}
                  </span>
                </div>
                <div className="qbar">
                  <i style={{ width: `${width}%` }} />
                </div>
              </div>
            );
          })
        )}
      </OpsCard>
    );
  }
  return (
    <OpsCard
      title={t(`ops.dist.${view.domain}.title`)}
      className={`ops-c-bars ${className ?? ''}`}
    >
      {view.dist.length === 0 ? (
        <p className="ops-empty">{t('ops.dist.empty')}</p>
      ) : (
        <>
          {/* 分段条：每段 = 一项占总量的份额，首尾相接合起来是一根完整的条。
              对读屏器隐藏 —— 下面的图例把同一份数据用「名字 / 绝对值 /
              百分比」逐条念了一遍，条本身只是它的视觉摘要，念两遍是噪音。 */}
          <div className="ops-comp-bar" aria-hidden="true">
            {view.dist.map((bar) => (
              <i
                key={`${bar.kind}:${bar.key}`}
                data-key={bar.key}
                style={{ flexGrow: bar.value, flexBasis: 0 }}
              />
            ))}
          </div>
          <ul className="ops-bars ops-comp">
            {view.dist.map((bar) => (
              <li key={`${bar.kind}:${bar.key}`} data-key={bar.key}>
                <span className="name">{distLabel(bar, t)}</span>
                {/* 千分位原值，不缩写：这一栏和右边的百分比是同一件事的两种
                    写法，缩成「6万」之后跟「58%」对不上账 —— 读者没法验证
                    这个百分比是怎么来的。设计稿同样是 `num()` 千分位。 */}
                <span className="val">{formatInteger(bar.value, i18n.language)}</span>
                <span className="pct">{total > 0 ? Math.round((bar.value / total) * 100) : 0}%</span>
              </li>
            ))}
          </ul>
        </>
      )}
    </OpsCard>
  );
}

/**
 * 列表首列的平台色块：品牌色的浅底 + 深字 + 一圈同色描边，写平台短名。
 *
 * 原来是一块灰底方块里放标题首字，靠右下角一个小色点暗示平台 —— 那套编码
 * 要读两处才能认出平台，而「这条是发到哪个平台」正是台账行最要紧的信息。
 * 直接写平台短名 + 品牌色底，一眼就够。
 */
export function PlatformBadge({ platform }: { platform: string | null }) {
  const { t } = useTranslation('chat');
  return (
    <span className="ops-lg" data-p={platform ?? undefined}>
      {platform ? t(`ops.platformBadge.${platform}`) : '·'}
    </span>
  );
}

/**
 * 素材行的右列：这一行在等什么。
 *
 * 三种状态三种答法（设计稿 `mt.js:289-291`）：还在做的给完成度（35% 一眼
 * 看出卡在哪），做完没排的给「待排期」（它等的是人定日子），已排的给日期
 * （它谁都不等）。全列写「100%」的话，一条排进周五的素材和一条卡在 35%
 * 的草稿长得一样 —— 完成度只在它还有意义的时候出现。
 *
 * 只有「该收尾」留在标题行做暖色胶囊：那是唯一需要现在动手的一类，其余
 * 一律弱化，否则整列都在喊。
 */
function AssetRowRight({ row }: { row: OpsAssetRow }) {
  const { t, i18n } = useTranslation('chat');
  if (row.state === 'scheduled') {
    return row.scheduledAt ? (
      <span className="ops-chip info">
        {t('ops.row.scheduledOn', { date: shortDate(row.scheduledAt, i18n.language) })}
      </span>
    ) : null;
  }
  if (row.state === 'unscheduled') {
    return <span className="ops-chip mut">{t('ops.row.waiting')}</span>;
  }
  return <span className="n">{t('ops.row.progress', { n: row.progress })}</span>;
}

/**
 * 素材行的副行：平台 + 多久没动。
 *
 * 三种状态说的不是同一件事（设计稿 `mt.js:290`）：草稿是「已滞留 N 天」
 * （催它），做完没排的是「做完 N 天还没排」（催排期），已排的什么都不说
 * —— 它已经排进日程，再挂一个「已滞留 6 天」会让人去催一条早就做完的
 * 内容。`null` 表示这一行没有副文，只留平台名。
 */
function assetRowSub(row: OpsAssetRow, t: (key: string, values?: Record<string, unknown>) => string) {
  switch (row.state) {
    case 'scheduled':
      return null;
    case 'unscheduled':
      return t('ops.row.idleWaiting', { days: row.idleDays });
    case 'due':
    case 'ready':
    default:
      return t('ops.row.idle', { days: row.idleDays });
  }
}

/** 可编辑行的壳：给标题旁一个铅笔入口。排期行不传 onEdit，原样渲染。 */
function RowShell({
  onEdit,
  editLabel,
  children,
}: {
  onEdit?: () => void;
  editLabel?: string;
  children: React.ReactNode;
}) {
  const { t } = useTranslation('chat');
  if (!onEdit) return <div className="ops-list-row">{children}</div>;
  const label = editLabel ?? t('ops.row.edit');
  return (
    <div className="ops-list-row editable">
      {children}
      <button
        type="button"
        className="row-edit"
        onClick={onEdit}
        aria-label={label}
        title={label}
      >
        <Pencil size={14} aria-hidden="true" />
      </button>
    </div>
  );
}

export function OpsPoolCard({
  view,
  className,
  onEditTopic,
  onEditAsset,
  onStartTopic,
  onEditReview,
  reviewScope,
  onClearReviewScope,
}: {
  view: OpsTopicView | OpsAssetView | OpsScheduleView | OpsReviewView;
  className?: string;
  /** 选题 / 素材行的编辑入口。排期行的编辑入口在素材域。 */
  onEditTopic?: (topicId: string) => void;
  onEditAsset?: (assetId: string) => void;
  /** 选题行的「开工」入口：确认形态后直接派工生成。 */
  onStartTopic?: (topicId: string) => void;
  /** 复盘行的编辑入口。 */
  onEditReview?: (reviewId: string) => void;
  /** 按平台筛选复盘排行时传入该平台聚合（`deriveReviewView` 的 `platforms` 项）。 */
  reviewScope?: OpsReviewPlatform | null;
  onClearReviewScope?: () => void;
}) {
  const { t, i18n } = useTranslation('chat');
  const head = `ops.pool.${view.domain}`;
  const [query, setQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const searchable = view.domain === 'topic' || view.domain === 'asset';
  const allRows =
    view.domain === 'review' && reviewScope ? reviewScope.top : view.pool;
  // 搜索 + 状态筛选只给台账列表（选题 / 素材）；复盘是榜前 5、排期是日历，不筛。
  let matched: ReadonlyArray<
    OpsTopicRow | OpsAssetRow | OpsScheduleDay | OpsReviewRow
  > = allRows;
  if (view.domain === 'topic') {
    matched = view.pool.filter(
      (r) =>
        (statusFilter === 'all' || r.status === statusFilter) &&
        opsListMatches(`${r.title} ${r.sub}`, query),
    );
  } else if (view.domain === 'asset') {
    matched = view.pool.filter(
      (r) =>
        (statusFilter === 'all' || r.state === statusFilter) &&
        opsListMatches(r.title, query),
    );
  }
  const paged = useOpsListPage(
    matched,
    OPS_LIST_PAGE,
    `${query}|${statusFilter}`,
  );
  const rows = searchable ? paged.visible : allRows;
  const filters =
    view.domain === 'topic'
      ? [
          { key: 'all', label: t('ops.list.all') },
          { key: 'idea', label: t('ops.topic.status.idea') },
          { key: 'planned', label: t('ops.topic.status.planned') },
        ]
      : view.domain === 'asset'
        ? [
            { key: 'all', label: t('ops.list.all') },
            { key: 'due', label: t('ops.row.due') },
            { key: 'unscheduled', label: t('ops.row.waiting') },
            { key: 'scheduled', label: t('ops.row.scheduled') },
          ]
        : undefined;
  const title =
    view.domain === 'review' && reviewScope ? (
      <>
        {t(`${head}.title`)}
        <span className="ops-scope">
          <PlatformBadge platform={reviewScope.platform} />
          {platformLabel(t, reviewScope.platform)}
        </span>
      </>
    ) : (
      t(`${head}.title`)
    );
  return (
    <OpsCard
      title={title}
      // 数值列的单位（热度 / 状态 / 平台 / 播放）收进卡头右端：列表里每行都是
      // 同一个数，写一次比每行重复一次清楚。复盘列只有单一平台时按平台的叫法
      // （小红书叫「观看」不叫「播放」）。
      note={
        view.domain === 'review' && reviewScope
          ? t('ops.reviewBoard.countReviews', { n: reviewScope.count })
          : view.domain === 'review'
            ? viewsWord(t, view.platforms.length === 1 ? view.platforms[0].platform : null)
            : view.domain === 'schedule'
              ? t('ops.pool.schedule.subNote')
              : t(`${head}.col2`)
      }
      action={
        view.domain === 'review' && reviewScope && onClearReviewScope ? (
          <button type="button" className="ops-act sm" onClick={onClearReviewScope}>
            {t('ops.reviewBoard.clear')}
          </button>
        ) : undefined
      }
      className={`ops-c-top ${className ?? ''}`}
    >
      {searchable && allRows.length > 0 && (
        <OpsListTools
          query={query}
          onQuery={setQuery}
          searchPlaceholder={t(`ops.list.search.${view.domain}`)}
          filters={filters}
          activeFilter={statusFilter}
          onFilter={setStatusFilter}
          filterLabel={t('ops.list.filterLabel')}
          shown={rows.length}
          total={allRows.length}
        />
      )}
      {rows.length === 0 ? (
        <p className="ops-empty">
          {searchable && allRows.length > 0
            ? t('ops.list.noMatch')
            : t(`${head}.empty`)}
        </p>
      ) : (
        <ol className="ops-list">
          {renderRows(view, rows, t, i18n.language, {
            onEditTopic,
            onEditAsset,
            onStartTopic,
            onEditReview,
            reviewRows: view.domain === 'review' && reviewScope ? reviewScope.top : undefined,
          })}
        </ol>
      )}
      {searchable && (
        <OpsListMore remaining={paged.remaining} onMore={paged.more} />
      )}
    </OpsCard>
  );
}

function renderRows(
  view: OpsTopicView | OpsAssetView | OpsScheduleView | OpsReviewView,
  rows: ReadonlyArray<OpsTopicRow | OpsAssetRow | OpsScheduleDay | OpsReviewRow>,
  t: (key: string, options?: Record<string, unknown>) => string,
  locale: string,
  handlers: {
    onEditTopic?: (topicId: string) => void;
    onEditAsset?: (assetId: string) => void;
    onStartTopic?: (topicId: string) => void;
    onEditReview?: (reviewId: string) => void;
    reviewRows?: OpsReviewRow[];
  },
): React.ReactNode[] {
  switch (view.domain) {
    case 'topic':
      return (rows as OpsTopicView['pool']).map((row) => (
        <li key={row.id}>
          <RowShell onEdit={handlers.onEditTopic ? () => handlers.onEditTopic?.(row.id) : undefined}>
            <RatioChip aspect={row.formAspect} form={row.form} />
            <PlatformBadge platform={row.platform} />
            <span className="t">
              <span className="ttl">
                <strong>{row.title}</strong>
              </span>
              <small title={row.sub ?? undefined}>
                {row.sub
                  ? t('ops.row.platformSub', {
                      platform: platformLabel(t, row.platform),
                      detail: row.sub,
                    })
                  : platformLabel(t, row.platform)}
              </small>
            </span>
            <span className="ops-row-side">
              {/* `planned` 也给这个入口：它可能是一次没跑完的开工（Agent
                  崩了 / 派工消息丢了 / 形态选错了要换）。只有 `idea` 才给的话，
                  用户点了开工就再也没有入口回到这里，那条选题就卡死在
                  `planned`。 */}
              {(row.status === 'idea' || row.status === 'planned') && handlers.onStartTopic && (
                <button
                  type="button"
                  className="ops-row-start"
                  onClick={() => handlers.onStartTopic?.(row.id)}
                >
                  {t('ops.row.start')}
                </button>
              )}
              {row.skuName && <span className="tag">{row.skuName}</span>}
              {row.form && (
                <span className="tag">
                  {formLabel(t, row.form)}
                  {row.formAspect && ` · ${row.formAspect}`}
                </span>
              )}
              <span className="num-inline">
                <b>{formatHotness(row.hotness, locale)}</b>
                {t('ops.pool.topic.col2')}
              </span>
            </span>
          </RowShell>
        </li>
      ));
    case 'asset':
      return (rows as OpsAssetView['pool']).map((row) => {
        const sub = assetRowSub(row, t);
        return (
          <li key={row.id}>
            <RowShell onEdit={handlers.onEditAsset ? () => handlers.onEditAsset?.(row.id) : undefined}>
              <PlatformBadge platform={row.platform} />
              <span className="t">
                <span className="ttl">
                  <strong>{row.title}</strong>
                  {row.state === 'due' && <span className="ops-chip warn">{t('ops.row.due')}</span>}
                </span>
                <small>
                  {sub
                    ? t('ops.row.platformSub', {
                        platform: platformLabel(t, row.platform),
                        detail: sub,
                      })
                    : platformLabel(t, row.platform)}
                </small>
              </span>
              <AssetRowRight row={row} />
            </RowShell>
          </li>
        );
      });
    case 'schedule': {
      // 本地今天（YYYY-MM-DD），与 day.date 同一口径。
      const d = new Date();
      const todayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
        d.getDate(),
      ).padStart(2, '0')}`;
      // 与暗卡 CTA（`deriveScheduleView.gapDate`）同一规则：今天及以后第一个空日。
      const targetGap = pickTargetGapDate(view.pool, todayKey);
      const cols = view.pool.map((day) => {
        const items = day.assets;
        const isToday = day.date === todayKey;
        const isPast = day.date < todayKey;
        const isTarget =
          targetGap !== null && day.empty && day.date === targetGap;
        const cls = [
          'day-col',
          items.length === 0 ? 'gap' : '',
          isToday ? 'today' : '',
          isPast && items.length === 0 ? 'past-gap' : '',
          isTarget ? 'target-gap' : '',
        ]
          .filter(Boolean)
          .join(' ');
        const emptyLabel = isPast
          ? t('ops.pool.schedule.gapPast')
          : isToday
            ? t('ops.pool.schedule.gapToday')
            : t('ops.pool.schedule.gapTitle');
        return (
          <div className={cls} key={day.date}>
            <div className="day-hd">
              <span>{weekdayShort(day.date, locale)}</span>
              {isToday ? (
                <span className="today-tag">{t('ops.pool.schedule.today')}</span>
              ) : (
                <small>{shortDate(day.date, locale)}</small>
              )}
            </div>
            {items.map((entry) => (
              <div className="day-item" key={entry.id}>
                <div className="day-time">
                  <PlatformBadge platform={entry.platform} />
                  <span>{clockTime(entry.at, locale)}</span>
                </div>
                <div className="day-item-title" title={entry.title}>
                  {/* 按「·」切成词组段：CJK 没有词边界，直接排会在词中间断
                      （「露营天幕怎 / 么选」）。段是 nowrap 的 inline-block，
                      换行只发生在段与段之间。 */}
                  {entry.title
                    .split(/\s*·\s*/)
                    .filter(Boolean)
                    .map((seg, i) => (
                      <span className="day-item-seg" key={i}>
                        {i > 0 ? ' · ' : ''}
                        {seg}
                      </span>
                    ))}
                </div>
              </div>
            ))}
            {items.length === 0 && <div className="day-gap-label">{emptyLabel}</div>}
          </div>
        );
      });
      return [<div className="sched-grid" key="sched-grid">{cols}</div>];
    }
    case 'review':
      return (handlers.reviewRows ?? view.pool).map((row, index) => (
        <li key={row.reviewId}>
          <RowShell
            onEdit={handlers.onEditReview ? () => handlers.onEditReview?.(row.reviewId) : undefined}
            editLabel={t('ops.row.editReview', { title: row.title })}
          >
            <span className="rank">{index + 1}</span>
            <PlatformBadge platform={row.platform} />
            <span className="t">
              <strong>{row.title}</strong>
              <small>{reviewSub(row, t, locale)}</small>
              {/* 观众原话：复盘的证据常常就是这一句。有就显示，没有就不占位 ——
                  空行会把整列往下推，读起来像漏了东西。 */}
              {row.commentSample && (
                <span className="ops-quote">
                  <span className="ops-quote-label">{t('ops.row.quote')}</span>
                  <span>「{row.commentSample}」</span>
                </span>
              )}
            </span>
            <span className="n">{formatInteger(row.views, locale)}</span>
          </RowShell>
        </li>
      ));
  }
}

function reviewSub(
  row: OpsReviewRow,
  t: (key: string, options?: Record<string, unknown>) => string,
  locale: string,
): string {
  const parts = [platformLabel(t, row.platform)];
  // 曝光和点击率成对出现：单看点击率判不出「没给量」（曝光只有几百时，
  // 点击率再高也不说明封面好），单看曝光判不出「没人点」。
  if (row.impressions !== null) {
    parts.push(
      t('ops.row.impressions', {
        n: formatInteger(row.impressions, locale),
        word: impressionsWord(t, row.platform),
      }),
    );
  }
  if (row.ctrPct !== null) {
    // 一位小数：短视频点击率常见 2–10%，取整会把 1.4% 显示成 1%、0.6% 显示成 1%。
    parts.push(t('ops.row.ctr', { rate: Math.round(row.ctrPct * 10) / 10 }));
  }
  if (row.completionRate !== null) {
    parts.push(t('ops.row.completion', { rate: Math.round(row.completionRate * 100) }));
  }
  if (row.followers !== 0) {
    parts.push(t('ops.row.followers', { n: formatInteger(row.followers, locale) }));
  }
  return parts.join(' · ');
}
