import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ExternalLink, Image as ImageIcon, Play, PlugZap, RefreshCw, Wallet, X } from 'lucide-react';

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
 * 运营面板里其它几块是「台账」（人在本地维护的选题 / 素材 / 排期），这一块是
 * **远端平台的实时状态** —— 正在生成什么、最近生成过什么、一共花了多少积分、
 * 自己的产出节奏。它存在的理由是把「等 Agent 生成完再回来看」变成「一眼知道
 * 平台那边在做什么」。
 *
 * 四态，每一态都有一个明确的主动作，而不是只有「有数据」那态才可用：
 *  - 未连接 → 引导卡：图标 + 主文案 + 主按钮（就地打开连接对话框）
 *  - 已连接但还没作品 → 空态卡：说清作品会自动出现 + 刷新
 *  - 已连接有数据 → 余额卡 / 统计带 / 进行中 / 最近作品 / 生成节奏
 *  - 读失败 → 保留上一次的数字，只在下方写清失败原因（不清空）
 *
 * 余额卡在「有数据」与「空态」两态都出现：额度用完时什么都生成不出来，
 * 空态恰恰更需要看见余额与充值入口。
 *
 * 缩略图走平台 `/files/<key>?v=thumb`（无需鉴权，key 不可猜）；视频取
 * `?v=poster` 当封面，点击用系统浏览器打开原片 —— 面板内不嵌视频播放器，
 * 那是另一个层级的复杂度，而且生成产物动辄几十 MB。
 */

/** 一小时内的「新」用陶土色点标记；超过就不再提醒。 */
const FRESH_MS = 60 * 60 * 1000;

const STATUS_TONE: Record<VideoCanvasTaskStatus, string> = {
  pending: 'queued',
  queued: 'queued',
  running: 'running',
  finalizing: 'running',
  succeeded: 'ok',
  failed: 'bad',
  canceled: 'muted',
  expired: 'muted',
};

export default function OpsMediaCenter() {
  const { t, i18n } = useTranslation('chat');
  const toast = useToastOptional();
  const vc = useVideoCanvas();
  const media = useVideoCanvasMedia(vc.connected);
  const [preview, setPreview] = useState<VideoCanvasAsset | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);

  const locale = i18n.language || 'zh-CN';

  const notifyError = useCallback(
    (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      if (toast) toast.error(msg);
    },
    [toast],
  );

  // 平台地址是构建期注进包的部署事实，用户改不了也不该看见，所以主按钮直接连，
  // 不走「填地址」对话框。只有构建时没注入地址（本地开发 / 自建环境）才回退
  // 到那个对话框 —— 那时确实没有别的办法。
  const embeddedUrl = defaultVideoCanvasUrl();

  // 充值只能在平台自己那儿完成（积分商城是它的弹窗，受它自己的支付开关控制）。
  // 所以这里只负责把用户送到平台的积分页；地址同样不显示，只当跳转目标用。
  // ponytail: 落到 `/profile?tab=credits`，用户还要再点一次「充值积分」。
  // 要一步到位得让平台 SPA 认一个 `?pay=1` 参数，那是另一个仓库的改动。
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

  // 星期标注（行）、月份刻度（列顶）：用 Intl 按界面语言出窄名，不写死中文。
  // 热力图周一为第一行；2024-01-01 恰好是周一，作取名的锚点。
  const weekdayLabels = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(locale, { weekday: 'narrow' });
    const base = Date.UTC(2024, 0, 1);
    return [0, 2, 4].map((d) => fmt.format(new Date(base + d * 86400000)));
  }, [locale]);

  const monthLabels = useMemo(() => {
    const fmt = new Intl.DateTimeFormat(locale, { month: 'short' });
    const out: { week: number; label: string }[] = [];
    let last = -1;
    heatmap.forEach((week, wi) => {
      const first = week.cells.find((c) => c !== null);
      if (!first) return;
      const m = Number(first.date.slice(5, 7));
      if (m !== last) {
        out.push({ week: wi, label: fmt.format(new Date(Date.UTC(2000, m - 1, 1))) });
        last = m;
      }
    });
    return out;
  }, [heatmap, locale]);

  const openAsset = useCallback((asset: VideoCanvasAsset) => {
    // 作品地址是稳定公开 URL（后端注释明确「key 不可猜测，不做鉴权」），
    // 交给系统浏览器比在 WebView 里嵌 <img>/<video> 更省事，也不受 CSP 影响。
    void openExternal(asset.url);
  }, []);

  // 渲染期不能读 `Date.now()`（React purity 红线，eslint react-hooks/purity 直接报错）：
  // 挂载时取一次当参照。面板长时间挂着未刷新时提示会偏旧，新鲜度提示本身不是数据。
  const [openAt] = useState(() => Date.now());
  const { tasks, assets, stats } = media;
  const newest = assets[0]?.createdAt ? Date.parse(assets[0].createdAt) : 0;
  const isFresh = newest > 0 && openAt - newest < FRESH_MS;

  // 未连接：一张引导卡。图标 + 主文案 + 主按钮（不是顶栏那颗小胶囊），
  // 主按钮就地完成连接 —— 用户在这一屏就能连上，不必先回顶栏。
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
        {/* 只有没有内置地址时才需要这张对话框 —— 正式包里它永远不会打开。 */}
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

  // 已连接但平台还什么都没生成：不摆一排 0 的统计格和一张空热力图占面积，
  // 只留一张说清「作品会自动出现」的空态卡 + 刷新出口。
  // 余额卡照常出现 —— 什么都没生成，恰恰可能是额度用完了。
  const isEmpty =
    stats !== null &&
    stats.total === 0 &&
    assets.length === 0 &&
    tasks.length === 0;

  // 余额是这一页唯一「可操作」的数字（其余都是历史统计），所以单独一张卡：
  // 左边余额，右边刷新 + 充值。统计带里再塞一格会让 4 列变 5 列。
  const balanceCard = (
    <section className="ops-card ops-media-balance">
      <div className="ops-media-balance-main">
        <span className="ops-media-balance-label">{t('ops.media.credits')}</span>
        <span className="ops-media-balance-value">
          {vc.credits === null ? '—' : formatInteger(vc.credits, locale)}
        </span>
      </div>
      <span className="ops-sp" />
      <button
        type="button"
        className="ops-ghost"
        onClick={() => void vc.refreshCredits()}
        aria-label={t('ops.media.refreshCredits')}
        title={t('ops.media.refreshCredits')}
      >
        <RefreshCw size={14} aria-hidden="true" />
      </button>
      <button
        type="button"
        className="ops-act solid"
        onClick={openTopUp}
        disabled={!topUpUrl || !vc.connected}
      >
        <Wallet size={14} aria-hidden="true" />
        {t('ops.media.topUp')}
      </button>
    </section>
  );

  if (isEmpty) {
    return (
      <div className="ops-media">
        <section className="ops-card ops-media-intro">
          <span className="ops-media-intro-icon" aria-hidden="true">
            <ImageIcon size={22} />
          </span>
          <h2 className="ops-media-intro-title">{t('ops.media.emptyTitle')}</h2>
          <p className="ops-media-intro-desc">{t('ops.media.emptyDesc')}</p>
          <div className="ops-acts">
            <button
              type="button"
              className="ops-act"
              onClick={() => void media.refresh()}
              disabled={media.loading}
            >
              <RefreshCw
                size={14}
                aria-hidden="true"
                className={media.loading ? 'ops-spin' : ''}
              />
              {t('ops.media.refresh')}
            </button>
          </div>
        </section>
        {balanceCard}
      </div>
    );
  }

  return (
    <div className="ops-media">
      {balanceCard}
      {/* 统计带：一行四个数，口径来自平台 /me/stats（排除试跑）。
          标题写「生成统计」而不是「媒体中心」—— 胶囊已经说明了这一页是什么，
          卡里再重复一遍等于白占一行。 */}
      <section className="ops-card ops-media-stats">
        <div className="ops-media-head">
          <h2>{t('ops.media.statsLabel')}</h2>
          <span className="ops-sp" />
          <button
            type="button"
            className="ops-ghost"
            onClick={() => void media.refresh()}
            disabled={media.loading}
            aria-label={t('ops.media.refresh')}
            title={t('ops.media.refresh')}
          >
            <RefreshCw size={14} aria-hidden="true" className={media.loading ? 'ops-spin' : ''} />
          </button>
        </div>
        <dl className="ops-media-metrics">
          <div>
            <dt>{t('ops.media.total')}</dt>
            <dd>{stats ? formatInteger(stats.total, locale) : '—'}</dd>
          </div>
          <div>
            <dt>{t('ops.media.last7d')}</dt>
            <dd>{stats ? formatInteger(stats.last7d, locale) : '—'}</dd>
          </div>
          <div>
            <dt>{t('ops.media.spent')}</dt>
            <dd>{stats ? formatInteger(stats.spentCredits, locale) : '—'}</dd>
          </div>
          <div>
            <dt>{t('ops.media.canvases')}</dt>
            <dd>{stats ? formatInteger(stats.canvasCount, locale) : '—'}</dd>
          </div>
        </dl>
        {media.error && (
          <p className="ops-media-error">{t('ops.media.readFailed', { reason: media.error })}</p>
        )}
      </section>

      {/* 进行中：平台 ?status=active 的唯一非终态列表。空时整块收起。 */}
      {tasks.length > 0 && (
        <section className="ops-card">
          <div className="ops-media-head">
            <h2>{t('ops.media.running', { count: tasks.length })}</h2>
          </div>
          <ul className="ops-media-tasks">
            {tasks.map((task) => (
              <li key={task.id} className="ops-media-task">
                <span className={`ops-media-tone ops-media-tone-${STATUS_TONE[task.status]}`}>
                  {t(`ops.media.status.${task.status}`)}
                </span>
                <span className="ops-media-task-kind">
                  {t(`ops.media.kind.${task.kind}`)}
                </span>
                <span className="ops-media-task-model">{task.modelId}</span>
                <span className="ops-sp" />
                {/* 平台不给进度时写「等待中」，不给一条 0% 的假进度条；有进度就给
                    一条细条 + 百分比，比一个孤零零的「62%」更容易读。 */}
                <span className="ops-media-task-progress">
                  {task.progress === null ? (
                    <span className="ops-media-task-wait">{t('ops.media.waiting')}</span>
                  ) : (
                    <>
                      <span className="ops-media-bar" aria-hidden="true">
                        <span style={{ width: `${clampPct(task.progress)}%` }} />
                      </span>
                      <span className="ops-media-task-pct">
                        {t('ops.media.progress', { value: task.progress })}
                      </span>
                    </>
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      )}

      {/* 最近作品：图与视频混排，按真实生成时间倒序（合并规则在服务端）。 */}
      <section className="ops-card">
        <div className="ops-media-head">
          <h2>{t('ops.media.recent')}</h2>
          <span className="ops-sp" />
          {isFresh && <span className="ops-media-fresh">{t('ops.media.fresh')}</span>}
        </div>
        {assets.length === 0 ? (
          <p className="ops-empty">{t('ops.media.noAssets')}</p>
        ) : (
          <ul className="ops-media-grid">
            {assets.map((asset) => (
              <li key={asset.id}>
                <button
                  type="button"
                  className="ops-media-tile"
                  onClick={() => setPreview(asset)}
                  aria-label={asset.prompt || t(`ops.media.kind.${asset.kind}`)}
                >
                  {asset.kind === 'video' ? (
                    <>
                      <img
                        src={thumbUrl(asset)}
                        alt=""
                        loading="lazy"
                        onError={(e) => {
                          // poster 变体可能不可用（后端注释：视频没有可回退的原图）。
                          // 退回原片地址会拉几十 MB —— 宁可留占位，也不让一格拖慢整板。
                          (e.currentTarget as HTMLImageElement).style.visibility = 'hidden';
                        }}
                      />
                      <span className="ops-media-play" aria-hidden="true">
                        <Play size={14} />
                      </span>
                    </>
                  ) : (
                    <img src={thumbUrl(asset)} alt="" loading="lazy" />
                  )}
                </button>
                <span className="ops-media-tile-meta">
                  <span>{shortDate(asset.createdAt, locale)}</span>
                  {asset.durationMs > 0 && (
                    <span>{formatDuration(asset.durationMs)}</span>
                  )}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* 生成节奏：一张真正的日历热力图 —— 左侧星期、顶部月份、底部色阶图例、
          右上「近 N 周 · N 次」。整图用一个 CSS grid 排，行=星期、列=周，
          保证星期标签和格子严丝合缝，不用手工猜偏移。补格逻辑在 mediaHeatmap.ts。 */}
      {heatmap.length > 0 && (
        <section className="ops-card">
          <div className="ops-media-head">
            <h2>{t('ops.media.activity')}</h2>
            <span className="ops-sp" />
            <span className="ops-media-heat-meta">
              {t('ops.media.activityMeta', {
                weeks: heatmap.length,
                count: media.activity ? formatInteger(media.activity.total, locale) : 0,
              })}
            </span>
          </div>
          <div className="ops-media-heat-scroll">
            <div
              className="ops-media-heat"
              role="img"
              aria-label={t('ops.media.activity')}
              style={{
                gridTemplateColumns: `auto repeat(${heatmap.length}, var(--ops-media-cell))`,
              }}
            >
              {monthLabels.map((m) => (
                <span
                  key={`m-${m.week}`}
                  className="ops-media-month"
                  style={{ gridColumn: m.week + 2, gridRow: 1 }}
                >
                  {m.label}
                </span>
              ))}
              {[0, 1, 2, 3, 4, 5, 6].map((r) => (
                <span
                  key={`d-${r}`}
                  className="ops-media-weekday"
                  style={{ gridColumn: 1, gridRow: r + 2 }}
                >
                  {r % 2 === 0 && r <= 4 ? weekdayLabels[r / 2] : ''}
                </span>
              ))}
              {heatmap.map((week, wi) =>
                week.cells.map((cell, ci) => (
                  <span
                    key={`${wi}-${ci}`}
                    className={`ops-media-cell ${cell ? `lv-${cell.level}` : 'lv-none'}`}
                    style={{ gridColumn: wi + 2, gridRow: ci + 2 }}
                    title={
                      cell
                        ? t('ops.media.cellTitle', { date: cell.date, count: cell.count })
                        : undefined
                    }
                  />
                )),
              )}
            </div>
          </div>
          <div className="ops-media-heat-legend" aria-hidden="true">
            <span className="ops-media-legend-label">{t('ops.media.legendLow')}</span>
            {[0, 1, 2, 3, 4].map((lv) => (
              <span key={lv} className={`ops-media-cell lv-${lv}`} />
            ))}
            <span className="ops-media-legend-label">{t('ops.media.legendHigh')}</span>
          </div>
        </section>
      )}

      {/* 预览：点一下看大图 / 原片信息。遮罩点外关闭。 */}
      {preview && (
        <div
          className="ops-media-preview"
          role="dialog"
          aria-label={preview.prompt || t('ops.media.preview')}
          onClick={() => setPreview(null)}
        >
          <div className="ops-media-preview-body" onClick={(e) => e.stopPropagation()}>
            <div className="ops-media-preview-head">
              <span className="ops-media-preview-kind">
                {preview.kind === 'video' ? <Play size={14} /> : <ImageIcon size={14} />}
                {t(`ops.media.kind.${preview.kind}`)}
              </span>
              <span className="ops-sp" />
              <button
                type="button"
                className="ops-ghost"
                onClick={() => void openAsset(preview)}
              >
                <ExternalLink size={14} aria-hidden="true" />
                {t('ops.media.openFile')}
              </button>
              <button
                type="button"
                className="ops-ghost"
                onClick={() => setPreview(null)}
                aria-label={t('ops.close')}
              >
                <X size={14} aria-hidden="true" />
              </button>
            </div>
            <div className="ops-media-preview-media">
              {preview.kind === 'video' ? (
                <video
                  src={preview.url}
                  poster={thumbUrl(preview)}
                  controls
                  autoPlay
                  muted
                  loop
                  playsInline
                />
              ) : (
                <img src={preview.url} alt={preview.prompt || ''} />
              )}
            </div>
            <div className="ops-media-preview-meta">
              {preview.prompt && <p className="ops-media-prompt">{preview.prompt}</p>}
              <p className="ops-meta">
                {[preview.modelLabel, preview.width && preview.height
                  ? `${preview.width}×${preview.height}`
                  : '', shortDate(preview.createdAt, locale)].filter(Boolean).join(' · ')}
              </p>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/** 进度条宽度收进 0–100，防平台偶尔返回 101 / 负数。 */
function clampPct(value: number): number {
  return Math.max(0, Math.min(100, value));
}

/**
 * 变体地址：`?v=thumb` 只对图片有效，`?v=poster` 只对视频有效 —— 传错变体
 * 后端按 404 处理（`asset_variant.go` 的 variant/kind 校验在前）。
 *
 * 直接给 `<img src=原图>` 会把一张 4K 生成图拉进 110px 的格子里，平台有变体
 * 服务就该用。变体不可用时 img 的 onError 会隐藏，不留破图。
 */
function thumbUrl(asset: VideoCanvasAsset): string {
  const variant = asset.kind === 'video' ? 'poster' : 'thumb';
  const sep = asset.url.includes('?') ? '&' : '?';
  return `${asset.url}${sep}v=${variant}`;
}

function formatDuration(ms: number): string {
  const total = Math.round(ms / 1000);
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}
