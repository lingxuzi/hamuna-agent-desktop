// 爆款作品视图：按平台分的封面卡片墙（grid）+ 点卡片进的详情（图文拆解 / 视频拆解）。
//
// 为什么单独一页而不是塞进「对标账号」卡：那条卡是「参照系是谁」（账号级，
// 每平台 2–3 个），这一页是「他们最近哪几条真的爆了、怎么爆的」（作品级，
// 每个号 N 条）。混在一张卡里，账号数和作品数会被读成一件事。
//
// 卡片墙只摆「封面 + 标题 + 账号 + 赞/藏/评」，拆解读详情才铺开 —— 一屏塞十条散文
// 谁也读不完（Beav 参考库画廊 + 麦田详情整页的同一思路）。
//
// 封面只放远程 https URL（`coverUrl` / `images`），不下载原图存进工作区：版权红线
// 是「原图原片拆完即删」，且图床链接过期后 `onError` 回退首字色牌，不会破图。

import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  ArrowLeft,
  ExternalLink,
  Heart,
  Image as ImageIcon,
  MessageSquare,
  Play,
  Sparkles,
  Star,
  Trash2,
} from 'lucide-react';

import type { OpsBenchmark, OpsHit } from '../../../shared/ops';
import type { SocialPlatformId } from '../../../shared/socialPlatforms';
import { SOCIAL_PLATFORMS } from '../../../shared/socialPlatforms';
import { platformLabel } from './opsFormat';
import { openExternal } from '@/utils/openExternal';
import {
  OPS_LIST_PAGE,
  OpsListMore,
  OpsListTools,
  opsListMatches,
  useOpsListPage,
} from './OpsListTools';

export interface OpsHitsProps {
  /** 台账里的全部爆款作品。 */
  hits: OpsHit[];
  /** 对标账号清单：hit 的 benchmarkId 要翻成账号名，人才知道「谁爆的」。 */
  benchmarks: OpsBenchmark[];
  /** 删除走面板的确认框（确认框由 OpsPanel 持有）。 */
  onDelete: (hit: OpsHit) => void;
  /** 点「让 AI 拆解 / 重新拆解」时把指令交给当前 Agent 会话。 */
  onAnalyze?: (hit: OpsHit) => void;
}

/** 数字缺失时为「—」不是 0：0 与「平台没给这个数」在判断爆款时是相反的两件事。 */
function metric(value: number | null, locale: string): string {
  return value === null ? '—' : new Intl.NumberFormat(locale).format(value);
}

/** 卡片墙上的紧凑数字（过万写「3.4万」，英文用 K/M）：墙上只判量级，精确值留给详情页。
 *  窄屏双列下一格只有 ~40px 宽，完整写「128,000」一定溢出。 */
function cardMetric(value: number | null, locale: string): string {
  if (value === null) return '—';
  if (value < 10000) return new Intl.NumberFormat(locale).format(value);
  if (locale.startsWith('zh')) {
    const wan = value / 10000;
    const rounded = wan >= 100 ? Math.round(wan).toString() : wan.toFixed(1).replace(/\.0$/, '');
    return `${rounded}万`;
  }
  return new Intl.NumberFormat(locale, { notation: 'compact', maximumFractionDigits: 1 }).format(value);
}

/** 详情形态：已标的 `contentType` 优先；没标时按有没有镜头 / 图文四块推断。 */
function resolvedKind(hit: OpsHit): 'image_text' | 'video' {
  if (hit.contentType === 'video' || hit.contentType === 'image_text') return hit.contentType;
  if ((hit.shots?.length ?? 0) > 0 || (hit.voiceover ?? '').trim()) return 'video';
  return 'image_text';
}

function hasBreakdown(hit: OpsHit, kind: 'image_text' | 'video'): boolean {
  if (kind === 'video') return (hit.shots?.length ?? 0) > 0 || Boolean(hit.voiceover?.trim());
  return Boolean(
    hit.coverDesign?.trim() ||
      hit.pageDesign?.trim() ||
      hit.textContent?.trim() ||
      hit.whyItWorks?.trim(),
  );
}

function avgDurationText(shots: NonNullable<OpsHit['shots']>): string | null {
  const durations = shots.map((s) => s.duration).filter((d): d is number => typeof d === 'number' && d > 0);
  if (!durations.length) return null;
  const avg = durations.reduce((a, b) => a + b, 0) / durations.length;
  return avg.toFixed(1);
}

/** 镜头时间码去掉无用的 00: 小时位（`00:00:02.4` → `00:02.4`），窄表里少占一列宽。 */
export function formatShotTime(value: string): string {
  const m = value.trim().match(/^(?:(\d+):)?(\d{1,2}):(\d{1,2}(?:\.\d+)?)$/);
  if (!m) return value;
  const hours = Number(m[1] ?? 0);
  const mins = Number(m[2]);
  const secs = m[3].padStart(4, '0');
  return hours > 0
    ? `${hours}:${String(mins).padStart(2, '0')}:${secs}`
    : `${String(hours * 60 + mins).padStart(2, '0')}:${secs}`;
}

/** 封面失效时色牌显示标题前 8 字，比一个孤立首字更能认出是哪条作品。 */
function coverFallbackText(title: string): string {
  return Array.from(title.replace(/\s+/g, '')).slice(0, 8).join('');
}

export function OpsHits({ hits, benchmarks, onDelete, onAnalyze }: OpsHitsProps) {
  const { t, i18n } = useTranslation('chat');
  const locale = i18n.language;

  const [platform, setPlatform] = useState<'all' | SocialPlatformId>('all');
  const [sortBy, setSortBy] = useState<'latest' | 'likes'>('latest');
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [brokenCovers, setBrokenCovers] = useState<ReadonlySet<string>>(() => new Set());

  const markBroken = (id: string) => {
    setBrokenCovers((prev) => (prev.has(id) ? prev : new Set(prev).add(id)));
  };

  const benchmarkName = useMemo(() => {
    const map = new Map<string, string>();
    for (const b of benchmarks) map.set(b.id, b.name.trim() || b.profileUrl);
    return map;
  }, [benchmarks]);

  // 平台胶囊：只列台账里真有爆款的平台（外加「全部」），顺序按平台注册表，避免一排空胶囊。
  const presentPlatforms = useMemo(() => {
    const set = new Set(hits.map((h) => h.platform));
    const ordered = SOCIAL_PLATFORMS.map((p) => p.id).filter((id) => set.has(id));
    for (const id of set) if (!ordered.includes(id)) ordered.push(id);
    return ordered;
  }, [hits]);

  // 当前选中的平台已没有爆款时（比如刚删掉该平台最后一条），派生回「全部」，不开 effect 级联渲染。
  const activePlatform: 'all' | SocialPlatformId =
    platform !== 'all' && !presentPlatforms.includes(platform) ? 'all' : platform;

  const selected = useMemo(
    () => (selectedId ? (hits.find((h) => h.id === selectedId) ?? null) : null),
    [hits, selectedId],
  );

  const filtered = useMemo(() => {
    const list = hits.filter(
      (h) =>
        (activePlatform === 'all' || h.platform === activePlatform) &&
        opsListMatches(`${h.title} ${benchmarkName.get(h.benchmarkId) ?? ''}`, query),
    );
    return [...list].sort((a, b) =>
      sortBy === 'likes'
        ? (b.likes ?? -1) - (a.likes ?? -1)
        : (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0),
    );
  }, [hits, activePlatform, sortBy, query, benchmarkName]);
  const paged = useOpsListPage(
    filtered,
    OPS_LIST_PAGE,
    `${activePlatform}|${sortBy}|${query}`,
  );

  if (selected) {
    const kind = resolvedKind(selected);
    const account = benchmarkName.get(selected.benchmarkId) ?? t('ops.hit.unknownBenchmark');
    const shots = selected.shots ?? [];
    const avg = avgDurationText(shots);
    const images = [selected.coverUrl ?? '', ...(selected.images ?? [])]
      .map((u) => u.trim())
      .filter(Boolean);
    const analyzed = hasBreakdown(selected, kind);
    const legacyOnly = !analyzed && Boolean(selected.deconstruction.trim());
    const kindLabel = kind === 'video' ? t('ops.hit.kindVideo') : t('ops.hit.kindImageText');
    const pendingCard = onAnalyze ? (
      <section className="ops-hit-sec ops-hit-pending" role="status">
        <div className="ops-hit-pending-copy">
          <strong>{t('ops.hit.pendingTitle')}</strong>
          <p>{kind === 'video' ? t('ops.hit.pendingVideoHint') : t('ops.hit.pendingImageHint')}</p>
        </div>
        <button type="button" className="ops-act solid" onClick={() => onAnalyze(selected)}>
          <Sparkles aria-hidden="true" />
          {t('ops.hit.analyze')}
        </button>
      </section>
    ) : null;
    return (
      <section className="ops-c-hit ops-hit-detail" data-testid="ops-hit-detail">
        <div className="ops-hit-detail-top">
          <button type="button" className="ops-act sm" onClick={() => setSelectedId(null)}>
            <ArrowLeft aria-hidden="true" />
            {t('ops.hit.back')}
          </button>
          <span className="ops-chip" data-platform={selected.platform}>
            {platformLabel(t, selected.platform)}
          </span>
          <button
            type="button"
            className="row-edit"
            onClick={() => onDelete(selected)}
            aria-label={t('ops.hit.delete')}
            title={t('ops.hit.delete')}
          >
            <Trash2 size={14} aria-hidden="true" />
          </button>
        </div>

        <div className="ops-hit-detail-hero">
          <div className="ops-hit-detail-cover">
            {selected.coverUrl && !brokenCovers.has(selected.id) ? (
              <img
                src={selected.coverUrl}
                alt={selected.title.trim() || t('ops.hit.noTitle')}
                referrerPolicy="no-referrer"
                onError={() => markBroken(selected.id)}
              />
            ) : (
              <div className="ops-hit-cover-fallback" data-platform={selected.platform} aria-hidden="true">
                {coverFallbackText(selected.title.trim()) || '·'}
              </div>
            )}
          </div>

          <div className="ops-hit-detail-summary">
            <h2 className="ops-hit-detail-title">{selected.title.trim() || t('ops.hit.noTitle')}</h2>
            <p className="ops-hit-detail-sub">
              {[
                account,
                selected.publishedAt ? t('ops.hit.published', { date: selected.publishedAt }) : '',
                kindLabel,
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
            <div className="ops-hit-detail-stats">
              <div>
                <b>{metric(selected.likes, locale)}</b>
                <small>{t('ops.hit.likes')}</small>
              </div>
              <div>
                <b>{metric(selected.saves, locale)}</b>
                <small>{t('ops.hit.saves')}</small>
              </div>
              <div>
                <b>{metric(selected.comments, locale)}</b>
                <small>{t('ops.hit.comments')}</small>
              </div>
            </div>
            {selected.sampledAt && (
              <p className="ops-hit-sampled">{t('ops.hit.sampledAt', { at: selected.sampledAt })}</p>
            )}

            <div className="ops-hit-detail-actions">
              {onAnalyze && analyzed && (
                <button type="button" className="ops-act solid" onClick={() => onAnalyze(selected)}>
                  <Sparkles aria-hidden="true" />
                  {t('ops.hit.reanalyze')}
                </button>
              )}
              <button
                type="button"
                className="ops-act"
                onClick={() => void openExternal(selected.workUrl)}
              >
                <ExternalLink aria-hidden="true" />
                {t('ops.hit.openOriginal')}
              </button>
            </div>
          </div>
        </div>

        <div className="ops-hit-detail-body">
          {kind === 'image_text' ? (
            <>
              {pendingCard}
              {images.length > 0 && (
                <section className="ops-hit-sec">
                  <h3>{t('ops.hit.galleryTitle', { count: images.length })}</h3>
                  <div className="ops-hit-gallery">
                    {images.map((url, idx) => (
                      <figure key={`${url}-${idx}`}>
                        {brokenCovers.has(`${selected.id}-${idx}`) ? (
                          <div className="ops-hit-cover-fallback small" data-platform={selected.platform}>
                            {idx + 1}
                          </div>
                        ) : (
                          <img
                            src={url}
                            alt={t('ops.hit.pageImageAlt', { n: idx + 1 })}
                            loading="lazy"
                            referrerPolicy="no-referrer"
                            onError={() => markBroken(`${selected.id}-${idx}`)}
                          />
                        )}
                        <figcaption>{t('ops.hit.pageLabel', { n: idx + 1 })}</figcaption>
                      </figure>
                    ))}
                  </div>
                </section>
              )}
              <BreakdownSection title={t('ops.hit.coverDesign')} text={selected.coverDesign} />
              <BreakdownSection title={t('ops.hit.pageDesign')} text={selected.pageDesign} />
              <BreakdownSection title={t('ops.hit.textContent')} text={selected.textContent} />
              <BreakdownSection title={t('ops.hit.whyItWorks')} text={selected.whyItWorks} />
            </>
          ) : (
            <>
              {shots.length > 0 ? (
                <section className="ops-hit-sec">
                  <div className="ops-hit-sec-head">
                    <h3>{t('ops.hit.shotsTitle')}</h3>
                    <span className="ops-meta">
                      {[
                        t('ops.hit.shotsCount', { count: shots.length }),
                        avg ? t('ops.hit.avgDuration', { avg }) : '',
                      ]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </div>
                  <div className="ops-hit-shots-wrap">
                    <table className="ops-hit-shots">
                      <thead>
                        <tr>
                          <th>{t('ops.hit.colNo')}</th>
                          <th>{t('ops.hit.colTime')}</th>
                          <th>{t('ops.hit.colSize')}</th>
                          <th>{t('ops.hit.colMove')}</th>
                          <th>{t('ops.hit.colVisual')}</th>
                          <th>{t('ops.hit.colVoice')}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {shots.map((shot, idx) => (
                          <tr key={`${shot.no}-${idx}`}>
                            <td className="num">{shot.no}</td>
                            <td className="time">
                              {formatShotTime(shot.start)}–{formatShotTime(shot.end)}
                            </td>
                            <td className="size">{shot.shotSize || '—'}</td>
                            <td className="move">{shot.cameraMove || '—'}</td>
                            <td className="visual">{shot.visual || '—'}</td>
                            <td className="voice">{shot.voice || '—'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </section>
              ) : (
                pendingCard ?? (
                  <section className="ops-hit-sec">
                    <h3>{t('ops.hit.shotsTitle')}</h3>
                    <p className="ops-hit-sec-empty">{t('ops.hit.shotsEmpty')}</p>
                  </section>
                )
              )}
              {shots.length > 0 && (
                <BreakdownSection title={t('ops.hit.voiceoverTitle')} text={selected.voiceover} />
              )}
            </>
          )}

          {(selected.deconstruction.trim() || selected.copyAnalysis.trim()) && (
            <details className="ops-hit-legacy" open={legacyOnly}>
              <summary>{t('ops.hit.moreAnalysis')}</summary>
              {selected.deconstruction.trim() && (
                <BreakdownSection title={t('ops.hit.deconstruction')} text={selected.deconstruction} />
              )}
              {selected.copyAnalysis.trim() && (
                <BreakdownSection title={t('ops.hit.copyAnalysis')} text={selected.copyAnalysis} />
              )}
            </details>
          )}
        </div>
      </section>
    );
  }

  return (
    <section className="ops-card ops-c-hit">
      <div className="ops-card-head">
        <h2>{t('ops.hit.title')}</h2>
        <span className="ops-sp" />
        <span className="ops-meta">{t('ops.hit.summary', { count: hits.length })}</span>
      </div>

      {hits.length === 0 ? (
        <div className="ops-hit-empty">
          <p className="ops-empty">{t('ops.hit.empty')}</p>
          <p className="ops-hit-empty-sub">{t('ops.hit.emptySub')}</p>
        </div>
      ) : (
        <>
          <div className="ops-hit-platforms" role="tablist" aria-label={t('ops.hit.platformFilter')}>
            <button
              type="button"
              role="tab"
              aria-selected={activePlatform === 'all'}
              onClick={() => setPlatform('all')}
            >
              {t('ops.hit.allPlatforms')}
              <small>{hits.length}</small>
            </button>
            {presentPlatforms.map((id) => (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activePlatform === id}
                onClick={() => setPlatform(id)}
              >
                {platformLabel(t, id)}
                <small>{hits.filter((h) => h.platform === id).length}</small>
              </button>
            ))}
          </div>

          <OpsListTools
            query={query}
            onQuery={setQuery}
            searchPlaceholder={t('ops.hit.searchPlaceholder')}
            filters={[
              { key: 'latest', label: t('ops.hit.sortLatest') },
              { key: 'likes', label: t('ops.hit.sortLikes') },
            ]}
            activeFilter={sortBy}
            onFilter={setSortBy}
            filterLabel={t('ops.hit.sortLabel')}
            shown={paged.visible.length}
            total={filtered.length}
          />

          {filtered.length === 0 ? (
            <p className="ops-empty">{t('ops.list.noMatch')}</p>
          ) : (
          <div className="ops-hit-wall">
            {paged.visible.map((hit) => {
              const kind = resolvedKind(hit);
              const ready = hasBreakdown(hit, kind);
              return (
                <article key={hit.id} className="ops-hit-card" data-testid={`ops-hit-card-${hit.id}`}>
                  <button
                    type="button"
                    className="ops-hit-card-open"
                    onClick={() => setSelectedId(hit.id)}
                    aria-label={t('ops.hit.openDetail', { title: hit.title.trim() || t('ops.hit.noTitle') })}
                  >
                    <div className="ops-hit-cover">
                      {hit.coverUrl && !brokenCovers.has(hit.id) ? (
                        <img
                          src={hit.coverUrl}
                          alt={hit.title.trim() || t('ops.hit.noTitle')}
                          loading="lazy"
                          referrerPolicy="no-referrer"
                          onError={() => markBroken(hit.id)}
                        />
                      ) : (
                        <div className="ops-hit-cover-fallback" data-platform={hit.platform} aria-hidden="true">
                          {coverFallbackText(hit.title.trim()) || '·'}
                        </div>
                      )}
                      <span className={`ops-hit-state ${ready ? 'ready' : ''}`}>
                        {ready ? t('ops.hit.analyzed') : t('ops.hit.unanalyzed')}
                      </span>
                    </div>
                    <div className="ops-hit-card-body">
                      <h3 className="ops-hit-card-title">{hit.title.trim() || t('ops.hit.noTitle')}</h3>
                      <p className="ops-hit-card-meta">
                        <span className="ops-hit-card-author">
                          {benchmarkName.get(hit.benchmarkId) ?? t('ops.hit.unknownBenchmark')}
                        </span>
                        <span className="ops-hit-card-plat" title={`${kind === 'video' ? t('ops.hit.kindVideo') : t('ops.hit.kindImageText')} · ${platformLabel(t, hit.platform)}`}>
                          {kind === 'video' ? (
                            <Play aria-hidden="true" />
                          ) : (
                            <ImageIcon aria-hidden="true" />
                          )}
                          <span className="ops-hit-card-plat-text">
                            {activePlatform === 'all'
                              ? `${kind === 'video' ? t('ops.hit.kindVideo') : t('ops.hit.kindImageText')} · ${platformLabel(t, hit.platform)}`
                              : kind === 'video'
                                ? t('ops.hit.kindVideo')
                                : t('ops.hit.kindImageText')}
                          </span>
                        </span>
                      </p>
                      <div className="ops-hit-card-metrics">
                        <span title={t('ops.hit.likes')}>
                          <small>
                            <Heart aria-hidden="true" />
                            <span>{t('ops.hit.likes')}</span>
                          </small>
                          <b>{cardMetric(hit.likes, locale)}</b>
                        </span>
                        <span title={t('ops.hit.saves')}>
                          <small>
                            <Star aria-hidden="true" />
                            <span>{t('ops.hit.saves')}</span>
                          </small>
                          <b>{cardMetric(hit.saves, locale)}</b>
                        </span>
                        <span title={t('ops.hit.comments')}>
                          <small>
                            <MessageSquare aria-hidden="true" />
                            <span>{t('ops.hit.comments')}</span>
                          </small>
                          <b>{cardMetric(hit.comments, locale)}</b>
                        </span>
                      </div>
                    </div>
                  </button>
                  <button
                    type="button"
                    className="row-edit ops-hit-card-del"
                    onClick={() => onDelete(hit)}
                    aria-label={t('ops.hit.delete')}
                    title={t('ops.hit.delete')}
                  >
                    <Trash2 size={14} aria-hidden="true" />
                  </button>
                </article>
              );
            })}
          </div>
          )}
          <OpsListMore remaining={paged.remaining} onMore={paged.more} />
        </>
      )}
    </section>
  );
}

function BreakdownSection({ title, text }: { title: string; text?: string }) {
  const value = text?.trim() ?? '';
  if (!value) return null;
  return (
    <section className="ops-hit-sec">
      <h3>{title}</h3>
      <p className="ops-hit-prose">{value}</p>
    </section>
  );
}
