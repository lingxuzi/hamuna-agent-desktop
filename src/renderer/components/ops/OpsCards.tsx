import { Pencil } from 'lucide-react';
import { useTranslation } from 'react-i18next';

import type {
  OpsAssetRow,
  OpsAssetView,
  OpsDistBar,
  OpsReviewRow,
  OpsReviewView,
  OpsScheduleView,
  OpsTopicView,
} from '../../../shared/ops-derive';
import {
  clockTime,
  formatHotness,
  formatInteger,
  formLabel,
  platformLabel,
  shortDate,
  weekdayShort,
} from './opsFormat';

/* 四域共用的卡片族。结构只有五种：标题壳 / 分布条 / 主列表 / 深墨卡 / 要点。
   每个域换的是内容与口径，不是布局 —— 布局一域一变，窄栏摊平的 order 槽位
   就对不上了。 */

export function OpsCard({
  title,
  note,
  className,
  children,
}: {
  title: string;
  /** 卡头右端的注记：列表卡放数值列的单位，分布卡不放。 */
  note?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <section className={`ops-card ${className ?? ''}`}>
      <div className="ops-card-head">
        <h2>{title}</h2>
        {note && <span className="ops-meta">{note}</span>}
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
function Thumb({ platform }: { platform: string | null }) {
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

/** 可编辑行的壳：给标题旁一个铅笔入口。排期 / 复盘行不传 onEdit，原样渲染。 */
function RowShell({
  onEdit,
  children,
}: {
  onEdit?: () => void;
  children: React.ReactNode;
}) {
  const { t } = useTranslation('chat');
  if (!onEdit) return <div className="ops-list-row">{children}</div>;
  return (
    <div className="ops-list-row editable">
      {children}
      {onEdit && (
        <button
          type="button"
          className="row-edit"
          onClick={onEdit}
          aria-label={t('ops.row.edit')}
          title={t('ops.row.edit')}
        >
          <Pencil size={14} aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function OpsPoolCard({
  view,
  className,
  onEditTopic,
  onEditAsset,
  onStartTopic,
}: {
  view: OpsTopicView | OpsAssetView | OpsScheduleView | OpsReviewView;
  className?: string;
  /** 选题 / 素材行的编辑入口。排期与复盘行的编辑入口在素材 / 复盘域。 */
  onEditTopic?: (topicId: string) => void;
  onEditAsset?: (assetId: string) => void;
  /** 选题行的「开工」入口：确认形态后直接派工生成。 */
  onStartTopic?: (topicId: string) => void;
}) {
  const { t, i18n } = useTranslation('chat');
  const head = `ops.pool.${view.domain}`;
  return (
    <OpsCard
      title={t(`${head}.title`)}
      // 数值列的单位（热度 / 状态 / 平台 / 播放）收进卡头右端：列表里每行都是
      // 同一个数，写一次比每行重复一次清楚。
      note={t(`${head}.col2`)}
      className={`ops-c-top ${className ?? ''}`}
    >
      {view.pool.length === 0 ? (
        <p className="ops-empty">{t(`${head}.empty`)}</p>
      ) : (
        <ol className="ops-list">
          {renderRows(view, t, i18n.language, { onEditTopic, onEditAsset, onStartTopic })}
        </ol>
      )}
    </OpsCard>
  );
}

function renderRows(
  view: OpsTopicView | OpsAssetView | OpsScheduleView | OpsReviewView,
  t: (key: string, options?: Record<string, unknown>) => string,
  locale: string,
  handlers: {
    onEditTopic?: (topicId: string) => void;
    onEditAsset?: (assetId: string) => void;
    onStartTopic?: (topicId: string) => void;
  },
): React.ReactNode[] {
  switch (view.domain) {
    case 'topic':
      return view.pool.map((row) => (
        <li key={row.id}>
          <RowShell onEdit={handlers.onEditTopic ? () => handlers.onEditTopic?.(row.id) : undefined}>
            <Thumb platform={row.platform} />
            <span className="t">
              <span className="ttl">
                <strong>{row.title}</strong>
                {row.skuName && <span className="ops-form-chip">{row.skuName}</span>}
                {row.form && (
                  <span className="ops-form-chip">
                    {formLabel(t, row.form)}
                    {row.formAspect && ` · ${row.formAspect}`}
                  </span>
                )}
                {/* 开工入口放在标题列里，不放行尾 —— 行尾位置一动，
                    右侧热度列就跟着每行飘。

                    `planned` 也给这个入口：它可能是一次**没跑完**的开工（Agent
                    崩了 / 派工消息丢了 / 形态选错了要换）。只有 `idea` 才给的话，
                    用户点了开工就再也没有入口回到这里，那条选题就卡死在
                    `planned` —— 面板上没有别的按钮能把它推下去。 */}
                {(row.status === 'idea' || row.status === 'planned') && handlers.onStartTopic && (
                  <button
                    type="button"
                    className="ops-row-start"
                    onClick={() => handlers.onStartTopic?.(row.id)}
                  >
                    {t('ops.row.start')}
                  </button>
                )}
              </span>
              <small>
                {/* angle / note 都可能为空。空着时只印平台，不留一个悬空的「·」——
                    模板是 "{{platform}} · {{detail}}"，没有 detail 就拼出「B站 · 」。 */}
                {row.sub
                  ? t('ops.row.platformSub', {
                      platform: platformLabel(t, row.platform),
                      detail: row.sub,
                    })
                  : platformLabel(t, row.platform)}
              </small>
            </span>
            <span className="n">{formatHotness(row.hotness, locale)}</span>
          </RowShell>
        </li>
      ));
    case 'asset':
      return view.pool.map((row) => {
        const sub = assetRowSub(row, t);
        return (
          <li key={row.id}>
            <RowShell onEdit={handlers.onEditAsset ? () => handlers.onEditAsset?.(row.id) : undefined}>
              <Thumb platform={row.platform} />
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
    case 'schedule':
      return view.pool.flatMap((day) =>
        day.assets.length === 0
          ? [
              // 空档行右侧不填东西：那一列的列头是「平台」，塞一个「空缺」
              // 胶囊进去，读起来像某个平台叫空缺。空缺本身已经由整行压暗 +
              // 标题「还没排」说清，第三遍重复只是噪音。
              <li key={day.date} className="empty">
                <div className="ops-list-row">
                  <span className="date">
                    <b>{shortDate(day.date, locale)}</b>
                    <small>{weekdayShort(day.date, locale)}</small>
                  </span>
                  <span className="t">
                    <strong>{t('ops.pool.schedule.gapTitle')}</strong>
                    <small>{t('ops.pool.schedule.gapSub')}</small>
                  </span>
                </div>
              </li>,
            ]
          : day.assets.map((entry) => (
              <li key={entry.id}>
                <div className="ops-list-row">
                  <span className="date">
                    <b>{shortDate(day.date, locale)}</b>
                    <small>{weekdayShort(day.date, locale)}</small>
                  </span>
                  <span className="t">
                    <strong>{entry.title}</strong>
                    {/* 只写时间：平台已经在右端那一列，写两遍等于同一行里
                        念了两次同一个词。 */}
                    <small>{clockTime(entry.at, locale)}</small>
                  </span>
                  {/* 右列是平台名，不是数字 —— 用 `.r`（14px / 600 / 右对齐），
                      不用 `.n`（serif 16px 的数值列）。两者同宽同右缘，切域时
                      列表右界不跳，但一个印「抖音」、一个印「12.4 万」。 */}
                  <span className="r">{platformLabel(t, entry.platform)}</span>
                </div>
              </li>
            )),
      );
    case 'review':
      return view.pool.map((row, index) => (
        <li key={row.reviewId}>
          <div className="ops-list-row">
            <span className="rank">{index + 1}</span>
            <Thumb platform={row.platform} />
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
          </div>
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
    parts.push(t('ops.row.impressions', { n: formatInteger(row.impressions, locale) }));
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
