import { useCallback, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import CustomSelect, { type SelectOption } from '@/components/CustomSelect';
import { useToastOptional } from '@/components/Toast';
import { useVideoCanvas } from '@/hooks/useVideoCanvas';
import VideoCanvasConnectDialog from './VideoCanvasConnectDialog';

/**
 * 运营面板的生成通道面板：一直可见，用户可以在这里连接 video-canvas（OAuth）、
 * 看积分、换当前模型、断开。
 *
 * 为什么放面板里（而不再只是一个只读的顶栏行）：用户要「随时看得见」，还要能
 * 直接从面板发起 OAuth —— 不必再绕去设置页。设置页仍保留完整版（地址编辑、
 * 刷新、模型下拉），这里是与运营动作同屏的轻量版。
 *
 * 为什么仍然只有一个凭据持有者：这里所有动作都只是调 Global Sidecar 的 admin
 * 端点，token 从不出现在 renderer。连接就是打开 Sidecar 返回的授权 URL，回调
 * 落在本机后 Sidecar 自己换令牌并落盘。
 *
 * 状态分三态渲染：
 *  - 未连接 → 显示「未连接」+ 连接按钮
 *  - 等待回调 → 显示「等待授权…」，轮询到 connected 自动切过去
 *  - 已连接（含 expired）→ 积分 + 生图/生视频模型下拉 + 断开
 */
export default function OpsChannelBar() {
  const { t } = useTranslation('chat');
  const toast = useToastOptional();
  const vc = useVideoCanvas();
  const [dialogOpen, setDialogOpen] = useState(false);

  const notifyError = useCallback(
    (err: unknown) => {
      const msg = err instanceof Error ? err.message : String(err);
      if (toast) toast.error(msg);
    },
    [toast],
  );

  const handleConnect = useCallback(
    async (url: string) => {
      try {
        await vc.connect(url);
        setDialogOpen(false);
      } catch (err) {
        notifyError(err);
      }
    },
    [vc, notifyError],
  );

  const handleDisconnect = useCallback(async () => {
    try {
      await vc.disconnect();
    } catch (err) {
      notifyError(err);
    }
  }, [vc, notifyError]);

  const handleModel = useCallback(
    async (kind: 'image' | 'video', key: string) => {
      try {
        await vc.selectModel(kind, key);
      } catch (err) {
        notifyError(err);
      }
    },
    [vc, notifyError],
  );

  // 「平台默认」是空值，不是某个 key —— 平台会换默认模型，写死一个 key 会过期。
  //
  // 兜底：已选的 key 若不在平台返回的列表里（平台下线了那个模型、或列表按账号
  // 过滤），下拉会掉进 placeholder 显示「请选择」—— 而同一屏的「进行中」正在用
  // 这个模型跑任务，两处自相矛盾。把当前值补进选项，宁可显示原始 key。
  const toOptions = useCallback(
    (kind: 'image' | 'video'): SelectOption[] => {
      const list = vc.models[kind];
      const current = kind === 'image' ? vc.status?.imageModel : vc.status?.videoModel;
      const options: SelectOption[] = [
        { value: '', label: t('ops.channel.default') },
        ...list.map((m) => ({
          value: m.key,
          label: m.label ? `${m.label} · ${m.key}` : m.key,
        })),
      ];
      if (current && !list.some((m) => m.key === current)) {
        options.push({ value: current, label: current });
      }
      return options;
    },
    [vc.models, vc.status?.imageModel, vc.status?.videoModel, t],
  );
  const imageOptions = useMemo(() => toOptions('image'), [toOptions]);
  const videoOptions = useMemo(() => toOptions('video'), [toOptions]);

  const connected = vc.connected;
  const waiting = vc.waiting;

  return (
    <div className="ops-channel" aria-label={t('ops.channel.label')}>
      <span className="ops-channel-item">
        <span
          className={`ops-channel-dot ${connected ? 'is-on' : ''}`}
          aria-hidden="true"
        />
        {connected
          ? t('ops.channel.connected')
          : waiting
            ? t('ops.channel.waiting')
            : t('ops.channel.disconnected')}
      </span>

      {connected ? (
        <>
          <span className="ops-channel-item">
            {t('ops.channel.credits')}
            <b>{vc.credits === null ? '—' : vc.credits.toLocaleString()}</b>
          </span>
          <label className="ops-channel-field">
            <span>{t('ops.channel.imageModel')}</span>
            <CustomSelect
              size="sm"
              value={vc.status?.imageModel ?? ''}
              options={imageOptions}
              onChange={(v) => void handleModel('image', v)}
              disabled={vc.busy !== null || vc.models.image.length === 0}
              ariaLabel={t('ops.channel.imageModel')}
            />
          </label>
          <label className="ops-channel-field">
            <span>{t('ops.channel.videoModel')}</span>
            <CustomSelect
              size="sm"
              value={vc.status?.videoModel ?? ''}
              options={videoOptions}
              onChange={(v) => void handleModel('video', v)}
              disabled={vc.busy !== null || vc.models.video.length === 0}
              ariaLabel={t('ops.channel.videoModel')}
            />
          </label>
          <button
            type="button"
            className="ops-ghost"
            onClick={() => void handleDisconnect()}
            disabled={vc.busy !== null}
          >
            {t('ops.channel.disconnect')}
          </button>
        </>
      ) : (
        <button
          type="button"
          className="ops-ghost"
          onClick={() => setDialogOpen(true)}
          disabled={waiting}
        >
          {waiting ? t('ops.channel.waiting') : t('ops.channel.connect')}
        </button>
      )}

      <VideoCanvasConnectDialog
        isOpen={dialogOpen}
        defaultUrl={vc.status?.baseUrl ?? ''}
        busy={vc.busy === 'connect'}
        onConfirm={(url) => void handleConnect(url)}
        onCancel={() => setDialogOpen(false)}
      />
    </div>
  );
}
