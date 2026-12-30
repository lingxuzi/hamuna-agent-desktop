import { Fragment, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, Image as ImageIcon, Play, PlugZap, RefreshCw } from 'lucide-react';

import type {
  VideoCanvasAsset,
  VideoCanvasTaskStatus,
} from '../../../shared/videoCanvasMedia';
import { useToastOptional } from '@/components/Toast';
import { defaultVideoCanvasUrl } from '@/config/videoCanvasEndpoint';
import { useVideoCanvas } from '@/hooks/useVideoCanvas';
import { useVideoCanvasMedia } from '@/hooks/useVideoCanvasMedia';
import { openExternal } from '@/utils/openExternal';
import { formatInteger, shortDate } from './opsFormat';
import { buildHeatmapWeeks } from './mediaHeatmap';
import VideoCanvasConnectDialog from './VideoCanvasConnectDialog';

/**
 * 媒体中心：video-canvas 的工作台。
 *
 * 四态：
 *  - 未连接 → 引导卡
 *  - 已连接但还没作品 → 余额 + 空态卡
 *  - 已连接有数据 → 账本带 / 进行中 / 作品墙 + 详情 / 生成节奏
 *  - 读失败 → 保留上一次的数字，只写出失败原因
 *
 * 窄容器（≤900px）时详情卡不再占右栏，而是紧跟当前选中的作品格子，
 * 避免用户点完格子还要往下翻才能看到详情。
 */

const FRESH_MS = 60 * 60 * 1000;

const STATUS_TONE: Record<VideoCanvasTaskStatus, string> = {
  pending: 'mut',
  queued: 'mut',
  running: 'info',
  finalizing: 'info',
  succeeded: 'good',
  failed: 'crit',
  canceled: 'mut',
  expired: 'warn',
};

type KindFilter = 'all' | 'image' | 'video';

export default function OpsMediaCenter() {
  const { t, i18n } = useTranslation('chat');
  const toast = useToastOptional();
  const vc = useVideoCanvas();
  const media = useVideoCanvasMedia(vc.connected);
  const [dialogOpen, setDialogOpen] = useState(false);
  const [filter, setFilter] = useState<KindFilter>('all');
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [narrow, setNarrow] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const locale = i18n.language || 'zh-CN';

  useEffect(() => {
    const el = rootRef.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver((entries) => {
      const width = entries[0]?.contentRect.width;
      if (typeof width === 'number') setNarrow(width <= 900);
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, [vc.connected]);

  const notifyError = useCallback(
    (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      if (toast) toast.error(msg);
    },
    [toast],
  );

  const embeddedUrl = defaultVideoCanvasUrl();

  const topUpUrl = useMemo(() => {
    const base = vc.status?.baseUrl;
    if (!base) return null;
    return `${base.replace(/\/+$/, '')}/profile?tab=credits`;
  }, [vc.status?.baseUrl]);

  const openTopUp = useCallback(() => {
    if (topUpUrl) void openExternal(topUpUrl);
  }, [topUpUrl]);

  const handleConnect = useCallback(
    async (url: string) => {
      try {
        await vc.connect(url.trim());
        setDialogOpen(false);
      } catch (err) {
        notifyError(err);
      }
    },
    [vc, notifyError],
  );

  const startConnect = useCallback(() => {
    if (embeddedUrl) void handleConnect(embeddedUrl);
    else setDialogOpen(true);
  }, [embeddedUrl, handleConnect]);

  const heatmap = useMemo(() => {
    if (!media.activity) return [];
    const days = media.activity.days.map((d) => ({ date: d.date, count: d.count }));
    return buildHeatmapWeeks(media.activity.start, media.activity.end, days);
  }, [media.activity]);

  const openAsset = useCallback((asset: VideoCanvasAsset) => {
    void openExternal(asset.url);
  }, []);

  const [openAt] = useState(() => Date.now());
  const { tasks, assets, stats } = media;

  const filteredAssets = useMemo(() => {
    if (filter === 'all') return assets;
    return assets.filter((asset) => asset.kind === filter);
  }, [assets, filter]);

  const selected =
    filteredAssets.find((asset) => asset.id === selectedId) ?? filteredAssets[0] ?? null;

  const isFresh = (createdAt: string) => {
    const ts = Date.parse(createdAt);
    return Number.isFinite(ts) && openAt - ts < FRESH_MS;
  };

  const refreshAll = useCallback(() => {
    void media.refresh();
    void vc.refreshCredits();
  }, [media, vc]);

  // 读失败只说「没读到 + 重试」，不把 HTTP 码 / 网关名 / 内部路径印给用户。
  const errorBanner = media.error && (
    <p className="ops-media-error" role="alert">
      <span>{t('ops.media.readFailed')}</span>
      <button type="button" className="ops-act sm" onClick={refreshAll}>
        {t('ops.media.retry')}
      </button>
    </p>
  );

  if (!vc.connected) {
    return (
      <section className="ops-card ops-media-intro">
        <span className="ops-media-intro-icon" aria-hidden="true">
          <PlugZap size={22} />
        </span>
        <h2 className="ops-media-intro-title">{t('ops.media.introTitle')}</h2>
        <p className="ops-media-intro-desc">{t('ops.media.disconnected')}</p>
        <div className="ops-acts">
          <button
            type="button"
            className="ops-act solid"
            onClick={startConnect}
            disabled={vc.waiting || vc.busy === 'connect'}
          >
            <PlugZap size={14} aria-hidden="true" />
            {vc.waiting || vc.busy === 'connect'
              ? t('ops.channel.waiting')
              : t('ops.media.connectCta')}
          </button>
        </div>
        {dialogOpen && (
          <VideoCanvasConnectDialog
            isOpen={dialogOpen}
            defaultUrl={vc.status?.baseUrl ?? ''}
            busy={vc.busy === 'connect'}
            onConfirm={(url) => void handleConnect(url)}
            onCancel={() => setDialogOpen(false)}
          />
        )}
      </section>
    );
  }

  const isEmpty =
    stats !== null &&
    stats.total === 0 &&
    assets.length === 0 &&
    tasks.length === 0;

  const ledger = (
    <section className="ops-media-ledger" aria-label={t('ops.media.statsLabel')}>
      <div className="ops-media-credits">
        <div>
          <div className="ops-media-credits-label">{t('ops.media.credits')}</div>
          <div className="ops-media-credits-value">
            <span>{vc.credits === null ? '—' : formatInteger(vc.credits, locale)}</span>
            <small>{t('ops.media.creditsUnit')}</small>
          </div>
        </div>
        <button
          type="button"
          className="ops-media-topup"
          onClick={openTopUp}
          disabled={!topUpUrl}
        >
          {t('ops.media.topUp')}
        </button>
      </div>
      {!isEmpty && (
        <dl className="ops-media-stats">
          <div className="ops-media-stat">
            <dd>{stats ? formatInteger(stats.total, locale) : '—'}</dd>
            <dt>{t('ops.media.total')}</dt>
          </div>
          <div className="ops-media-stat">
            <dd>{stats ? formatInteger(stats.last7d, locale) : '—'}</dd>
            <dt>{t('ops.media.last7d')}</dt>
          </div>
          <div className="ops-media-stat">
            <dd>{stats ? formatInteger(stats.spentCredits, locale) : '—'}</dd>
            <dt>{t('ops.media.spent')}</dt>
          </div>
          <div className="ops-media-stat">
            <dd>{stats ? formatInteger(stats.canvasCount, locale) : '—'}</dd>
            <dt>{t('ops.media.canvases')}</dt>
          </div>
        </dl>
      )}
      <button
        type="button"
        className="ops-media-refresh"
        aria-label={t('ops.media.refresh')}
        title={t('ops.media.refresh')}
        onClick={refreshAll}
        disabled={media.loading}
      >
        <RefreshCw size={14} aria-hidden="true" className={media.loading ? 'ops-spin' : ''} />
      </button>
    </section>
  );

  if (isEmpty) {
    return (
      <div className="ops-media" ref={rootRef}>
        {ledger}
        {errorBanner}
        {/* 读失败时不能同时说「还没有作品」—— 那是「没读到」，不是「没有」。 */}
        {!media.error && (
          <section className="ops-card ops-media-empty-card">
            <div className="ops-card-head">
              <h2>{t('ops.media.emptyTitle')}</h2>
            </div>
            <p className="ops-empty">{t('ops.media.emptyDesc')}</p>
          </section>
        )}
      </div>
    );
  }

  const inspector = selected && (
    <section className="ops-media-inspector" aria-label={t('ops.media.detailLabel')}>
      <div className="ops-media-inspector-preview">
        {selected.kind === 'video' ? (
          <video
            src={`${selected.url}#t=0.1`}
            poster={thumbUrl(selected)}
            preload="metadata"
            muted
            playsInline
            aria-hidden="true"
            tabIndex={-1}
          />
        ) : (
          <img src={thumbUrl(selected)} alt="" loading="lazy" decoding="async" />
        )}
        <span className="ops-media-inspector-kind">
          {selected.kind === 'video' ? (
            <Play size={12} fill="currentColor" aria-hidden="true" />
          ) : (
            <ImageIcon size={12} aria-hidden="true" />
          )}
          {t(`ops.media.kind.${selected.kind}`)}
        </span>
      </div>
      <div className="ops-media-inspector-body">
        <div className="ops-media-inspector-title">
          {selected.prompt || t(`ops.media.kind.${selected.kind}`)}
        </div>
        <div className="ops-media-inspector-meta">
          {[
            selected.modelLabel,
            selected.width && selected.height ? `${selected.width}×${selected.height}` : '',
            shortDate(selected.createdAt, locale),
          ]
            .filter(Boolean)
            .join(' · ')}
        </div>
      </div>
      <div className="ops-media-inspector-acts">
        <button type="button" className="ops-act sm solid" onClick={() => openAsset(selected)}>
          <ExternalLink size={14} aria-hidden="true" />
          {t('ops.media.openFile')}
        </button>
      </div>
    </section>
  );

  const heat = heatmap.length > 0 && (
    <section className="ops-media-heat" aria-label={t('ops.media.activity')}>
      <div className="ops-media-heat-head">
        <h4>{t('ops.media.activity')}</h4>
        <span className="ops-media-heat-meta">
          {t('ops.media.activityMeta', {
            weeks: heatmap.length,
            count: media.activity ? formatInteger(media.activity.total, locale) : 0,
          })}
        </span>
      </div>
      <div className="ops-media-weeks" role="img" aria-label={t('ops.media.activity')}>
        {heatmap.map((week, wi) => (
          <div key={wi} className="ops-media-week">
            {week.cells.map((cell, ci) => (
              <span
                key={ci}
                className={`ops-media-cell ${cell ? `lv-${cell.level}` : 'lv-none'}`}
                title={
                  cell
                    ? t('ops.media.cellTitle', { date: cell.date, count: cell.count })
                    : undefined
                }
              />
            ))}
          </div>
        ))}
      </div>
      <div className="ops-media-heat-legend" aria-hidden="true">
        <span>{t('ops.media.legendLow')}</span>
        {[0, 1, 2, 3, 4].map((lv) => (
          <span key={lv} className={`ops-media-cell lv-${lv}`} />
        ))}
        <span>{t('ops.media.legendHigh')}</span>
      </div>
    </section>
  );

  const filters: Array<{ key: KindFilter; label: string }> = [
    { key: 'all', label: t('ops.media.filterAll') },
    { key: 'image', label: t('ops.media.kind.image') },
    { key: 'video', label: t('ops.media.kind.video') },
  ];

  return (
    <div className="ops-media" ref={rootRef}>
      {ledger}
      {errorBanner}

      {tasks.length > 0 && (
        <section className="ops-media-running" aria-label={t('ops.media.running', { count: tasks.length })}>
          <div className="ops-media-running-head">
            <h3>
              <span className="ops-media-pulse-dot" aria-hidden="true" />
              {t('ops.media.running', { count: tasks.length })}
            </h3>
          </div>
          <ul className="ops-media-tasks">
            {tasks.map((task) => (
              <li key={task.id} className="ops-media-task">
                <span className={`ops-chip ${STATUS_TONE[task.status]}`}>
                  {t(`ops.media.status.${task.status}`)}
                </span>
                <span className="ops-media-task-kind">{t(`ops.media.kind.${task.kind}`)}</span>
                <span className="ops-media-task-model">{task.modelId}</span>
                <span className="ops-media-bar" aria-hidden="true">
                  {task.progress !== null && (
                    <span style={{ width: `${clampPct(task.progress)}%` }} />
                  )}
                </span>
                <span className="ops-media-task-pct">
                  {task.status === 'failed' ||
                  task.status === 'canceled' ||
                  task.status === 'expired'
                    ? null
                    : task.progress === null
                      ? t('ops.media.waiting')
                      : t('ops.media.progress', { value: task.progress })}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 读失败且一条旧数据都没有：只留账本与错误条，别摆一张空白的「最近作品」卡。 */}
      {(!media.error || assets.length > 0 || tasks.length > 0) && (
      <div className="ops-media-layout">
        <section className="ops-media-wall" aria-label={t('ops.media.recent')}>
          <div className="ops-media-wall-head">
            <h3>{t('ops.media.recent')}</h3>
            <div
              className="ops-seg ops-media-seg"
              role="group"
              aria-label={t('ops.media.filterLabel')}
            >
              {filters.map((item) => (
                <button
                  key={item.key}
                  type="button"
                  aria-pressed={filter === item.key}
                  onClick={() => setFilter(item.key)}
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>
          {filteredAssets.length === 0 ? (
            media.error ? null : (
              <p className="ops-empty">{t('ops.media.filterEmpty')}</p>
            )
          ) : (
            <div className="ops-media-wall-grid">
              {filteredAssets.map((asset) => (
                <Fragment key={asset.id}>
                  <button
                    type="button"
                    className="ops-media-tile"
                    aria-selected={selected?.id === asset.id}
                    aria-label={asset.prompt || t(`ops.media.kind.${asset.kind}`)}
                    onClick={() => setSelectedId(asset.id)}
                  >
                    {asset.kind === 'video' ? (
                      <>
                        <video
                          src={`${asset.url}#t=0.1`}
                          poster={thumbUrl(asset)}
                          preload="metadata"
                          muted
                          playsInline
                          aria-hidden="true"
                          tabIndex={-1}
                        />
                        <span className="ops-media-tile-play" aria-hidden="true">
                          <Play size={13} fill="currentColor" />
                        </span>
                      </>
                    ) : (
                      <img src={thumbUrl(asset)} alt="" loading="lazy" />
                    )}
                    {isFresh(asset.createdAt) && (
                      <span className="ops-media-tile-badge">{t('ops.media.fresh')}</span>
                    )}
                    <span className="ops-media-tile-meta">
                      <span>{shortDate(asset.createdAt, locale)}</span>
                      {asset.durationMs > 0 && (
                        <span>{formatDuration(asset.durationMs)}</span>
                      )}
                    </span>
                  </button>
                  {narrow && selected?.id === asset.id && inspector && (
                    <div className="ops-media-inspector-cell">{inspector}</div>
                  )}
                </Fragment>
              ))}
            </div>
          )}
        </section>

        <aside className="ops-media-inspector-col">
          {!narrow && inspector}
          {heat}
        </aside>
      </div>
      )}
    </div>
  );
}

function clampPct(value: number): number {
  return Math.max(0, Math.min(100, value));
}

function thumbUrl(asset: VideoCanvasAsset): string {
  const variant = asset.kind === 'video' ? 'poster' : 'thumb';
  const sep = asset.url.includes('?') ? '&' : '?';
  return `${asset.url}${sep}v=${variant}`;
}

function formatDuration(ms: number): string {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
