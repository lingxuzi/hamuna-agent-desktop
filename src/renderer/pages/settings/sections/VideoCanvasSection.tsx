import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PlugZap } from 'lucide-react';

import CustomSelect, { type SelectOption } from '@/components/CustomSelect';
import { useToast } from '@/components/Toast';
import { defaultVideoCanvasUrl } from '@/config/videoCanvasEndpoint';
import { useVideoCanvas } from '@/hooks/useVideoCanvas';
import { modelPriceParts, type ModelPriceParts } from '../../../../shared/videoCanvasModels';

/**
 * video-canvas 连接 + 积分 + 模型选择（设置页完整版）。
 *
 * 状态机在 `useVideoCanvas` 里 —— 运营面板顶栏用的是同一份，两边不再各写一套
 * status/credits 轮询（那会漂移成「设置里连着、面板里显示断开」）。这一层只
 * 负责把 hook 的状态摆成设置页的布局。
 *
 * 为什么凭据不在这一层：整个 App 只有**一个**进程能写 `mcp_oauth_state.json`（Global
 * Sidecar 的 refresh scheduler）。前端如果也拿到 refresh token 自己续，两边会轮流
 * 撤销对方的令牌，每小时踢死一次。所以这里只调 Sidecar，token 从不出现在 renderer。
 */

/** Admin API 的统一外壳（`/models` 的 `data` 是裸数组）。 */
export function VideoCanvasSection() {
  const { t } = useTranslation('settings');
  const toast = useToast();
  const vc = useVideoCanvas();

  // 平台地址是**部署事实**，不是用户配置：它来自构建期 `.env`（该文件被 git
  // 忽略），用户在本机改不了，也没有第二个合理的取值。所以界面上只留一个动作
  // ——「连接并授权」，地址根本不出现在屏幕上。
  //
  // 只有在构建时没注入地址时（本地开发 / 自建环境）才回退成手填，因为那时确实
  // 没有别的办法；正式安装包永远走不到这个分支。
  const embeddedUrl = defaultVideoCanvasUrl();
  const needsUrlInput = embeddedUrl === '';
  const [baseUrlInput, setBaseUrlInput] = useState<string | null>(null);
  const urlValue = baseUrlInput ?? vc.status?.baseUrl ?? '';

  // 连接发起后，等 hook 的 waiting 转 false 且已连上，提示一次成功。
  const awaitingAuth = useRef(false);
  useEffect(() => {
    if (awaitingAuth.current && !vc.waiting) {
      awaitingAuth.current = false;
      if (vc.connected) toast.success(t('videoCanvas.connected'));
    }
  }, [vc.waiting, vc.connected, toast, t]);

  const handleConnect = useCallback(async () => {
    const target = needsUrlInput ? urlValue.trim() : embeddedUrl;
    if (!target) return;
    try {
      awaitingAuth.current = true;
      await vc.connect(target);
    } catch (err) {
      awaitingAuth.current = false;
      toast.error(err instanceof Error ? err.message : String(err));
    }
  }, [vc, needsUrlInput, urlValue, embeddedUrl, toast]);

  const handleDisconnect = useCallback(async () => {
    try {
      await vc.disconnect();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : String(err));
    }
  }, [vc, toast]);

  const handleModelChange = useCallback(
    async (kind: 'image' | 'video', key: string) => {
      try {
        await vc.selectModel(kind, key);
      } catch (err) {
        toast.error(err instanceof Error ? err.message : String(err));
      }
    },
    [vc, toast],
  );

  /**
   * 价格文案。
   *
   * 平台只给结构化定价（billing + 单价 + 规格价），单位词在三种语言里的位置
   * 不一样，所以文案按 `billing` 拆成 i18n key，不在这里拼死字符串。
   */
  const formatPrice = useCallback(
    (price: ModelPriceParts): string => {
      if (price.billing === 'token' || price.amount === null) {
        return t('videoCanvas.price.token');
      }
      const amount = price.amount.toLocaleString();
      const unit =
        price.billing === 'per_second'
          ? t('videoCanvas.price.perSecond', { amount })
          : t('videoCanvas.price.perCall', { amount });
      // 有更便宜的规格价时说「起」，否则用户会以为所有参数组合都这个价。
      return price.from ? t('videoCanvas.price.from', { price: unit }) : unit;
    },
    [t],
  );

  // 「平台默认」是空值，不是某个 key —— 平台会换掉默认模型，写死一个 key 会过期。
  //
  // 每一行除了名字还带两样用户真正需要的：积分消耗（右侧）和一句话说明（下一行）。
  // 下单前看不见价格，选模型就只能是猜名字。
  const toOptions = useCallback(
    (kind: 'image' | 'video'): SelectOption[] => [
      { value: '', label: t(`videoCanvas.modelDefault.${kind}`) },
      ...vc.models[kind].map((m) => {
        const name = m.label ?? m.key;
        const price = modelPriceParts(m.pricing);
        const priceText = price ? formatPrice(price) : '';
        return {
          value: m.key,
          // `label` 是给读屏用的纯文本 —— 屏幕上的三样（名字 / 说明 / 价格）
          // 都要在这里，否则关闭态触发器的无障碍名会漏掉价格。
          label: [m.label ? `${m.label} · ${m.key}` : m.key, m.hint ?? '', priceText]
            .filter(Boolean)
            .join(' — '),
          // 关闭态只放名字（+ 价格，见 showSelectedSuffix）。说明留在展开列表里 ——
          // 触发器跟着变高会破坏「并排控件等高」。
          content: <span className="block truncate">{name}</span>,
          description: m.hint || undefined,
          suffix: priceText ? (
            <span className="whitespace-nowrap text-xs tabular-nums text-[var(--ink-secondary)]">
              {priceText}
            </span>
          ) : undefined,
        };
      }),
    ],
    [vc.models, t, formatPrice],
  );
  const imageOptions = useMemo(() => toOptions('image'), [toOptions]);
  const videoOptions = useMemo(() => toOptions('video'), [toOptions]);

  const { connected, waiting, busy } = vc;

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-8 py-8">
      <div>
        <h2 className="text-lg font-semibold text-[var(--ink)]">{t('videoCanvas.title')}</h2>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">{t('videoCanvas.description')}</p>
      </div>

      {connected ? (
        <div className="flex items-center gap-4 rounded-[var(--card-radius)] border border-[var(--line)] bg-[var(--paper-elevated)] px-5 py-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--paper-inset)] text-[var(--accent)]">
            <PlugZap size={20} />
          </div>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2">
              <span className="inline-block h-2 w-2 shrink-0 rounded-full bg-[var(--accent)]" />
              <span className="truncate text-sm font-medium text-[var(--ink)]">
                {t('videoCanvas.statusConnected')}
              </span>
            </div>
            {/* 这里原来回显 `vc.status.baseUrl`。已连接的人不需要知道自己连的是哪个
                域名 —— 那是部署细节；真要排查，统一日志里有。 */}
            <p className="mt-0.5 truncate text-xs text-[var(--ink-muted)]">
              {t('videoCanvas.connectedHint')}
            </p>
          </div>
          <button
            type="button"
            disabled={busy !== null}
            onClick={() => void handleDisconnect()}
            className="h-9 shrink-0 rounded-lg border border-[var(--line)] px-4 text-sm font-medium text-[var(--ink-secondary)] transition-colors hover:bg-[var(--paper-inset)] hover:text-[var(--ink)] disabled:opacity-60"
          >
            {t('videoCanvas.disconnect')}
          </button>
        </div>
      ) : (
        /* 未连接不是「一个状态」，是这一页的全部内容 —— 用引导卡交代要做什么、
           为什么值得做，然后把唯一的动作放进卡里。地址不出现：这是一次授权，
           不是一次配置。 */
        <div className="rounded-[var(--card-radius)] border border-[var(--line)] bg-[var(--paper-elevated)] px-5 py-5">
          <div className="flex items-start gap-4">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--paper-inset)] text-[var(--ink-secondary)]">
              <PlugZap size={20} />
            </div>
            <div className="min-w-0 flex-1">
              <h3 className="text-sm font-semibold text-[var(--ink)]">{t('videoCanvas.introTitle')}</h3>
              <p className="mt-1 text-xs leading-relaxed text-[var(--ink-muted)]">
                {t('videoCanvas.introDesc')}
              </p>
              <div className="mt-4 flex items-center gap-3">
                {needsUrlInput && (
                  <input
                    type="url"
                    value={urlValue}
                    onChange={(e) => setBaseUrlInput(e.target.value)}
                    placeholder="https://canvas.example.com"
                    aria-label={t('videoCanvas.baseUrl')}
                    className="h-9 min-w-0 flex-1 rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 text-sm text-[var(--ink)] outline-none focus-visible:border-[var(--focus-border)]"
                  />
                )}
                <button
                  type="button"
                  disabled={busy !== null || waiting || (needsUrlInput && !urlValue.trim())}
                  onClick={() => void handleConnect()}
                  className="inline-flex h-9 shrink-0 items-center gap-2 rounded-lg bg-[var(--button-primary-bg)] px-4 text-sm font-medium text-[var(--button-primary-text)] transition-colors hover:opacity-90 disabled:opacity-60"
                >
                  <PlugZap size={16} aria-hidden="true" />
                  {waiting ? t('videoCanvas.waiting') : t('videoCanvas.connect')}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {connected && (
        <div className="space-y-3">
          <div className="flex items-center justify-between rounded-[var(--card-radius)] border border-[var(--line)] bg-[var(--paper-elevated)] px-5 py-4">
            <div>
              <span className="text-sm font-medium text-[var(--ink)]">{t('videoCanvas.credits')}</span>
              <p className="mt-1 text-xs text-[var(--ink-muted)]">{t('videoCanvas.creditsHint')}</p>
            </div>
            <div className="flex items-center gap-3">
              <span className="text-xl font-semibold tabular-nums text-[var(--ink)]">
                {vc.credits === null ? '—' : vc.credits.toLocaleString()}
              </span>
              <button
                type="button"
                onClick={() => void vc.refreshCredits()}
                className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-[var(--ink-muted)] transition-colors hover:bg-[var(--paper-inset)] hover:text-[var(--ink)]"
              >
                {t('videoCanvas.refresh')}
              </button>
            </div>
          </div>

          <div className="rounded-[var(--card-radius)] border border-[var(--line)] bg-[var(--paper-elevated)] px-5 py-4">
            <span className="text-sm font-medium text-[var(--ink)]">{t('videoCanvas.models')}</span>
            <p className="mt-1 text-xs text-[var(--ink-muted)]">{t('videoCanvas.modelsHint')}</p>

            <div className="mt-4 grid grid-cols-2 gap-4">
              <label className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs text-[var(--ink-muted)]">{t('videoCanvas.modelImage')}</span>
                <CustomSelect
                  size="md"
                  value={vc.status?.imageModel ?? ''}
                  options={imageOptions}
                  onChange={(v) => void handleModelChange('image', v)}
                  disabled={busy !== null || vc.models.image.length === 0}
                  ariaLabel={t('videoCanvas.modelImage')}
                  showSelectedSuffix
                />
              </label>
              <label className="flex min-w-0 flex-col gap-1.5">
                <span className="text-xs text-[var(--ink-muted)]">{t('videoCanvas.modelVideo')}</span>
                <CustomSelect
                  size="md"
                  value={vc.status?.videoModel ?? ''}
                  options={videoOptions}
                  onChange={(v) => void handleModelChange('video', v)}
                  disabled={busy !== null || vc.models.video.length === 0}
                  ariaLabel={t('videoCanvas.modelVideo')}
                  showSelectedSuffix
                />
              </label>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
