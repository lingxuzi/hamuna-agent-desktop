import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { apiPostJson } from '@/api/apiFetch';

/**
 * 运营面板顶栏的生成通道一行：额度 + 当前模型。
 *
 * 为什么信息放顶栏而不是开一个 pane：运营面板的 pane 是「取一份台账看细节」，
 * 而额度是一眼要看、随时会变的状态 —— 跟 `ops-pills` 同级才对得上它的用途。
 * 开成 pane 会让人每次查余额都离开当前域再回来。
 *
 * 为什么只读：连接 / 换账号 / 选模型都在设置里。这里是 Agent 花的那笔钱的结果，
 * 不是配置入口 —— 放一个「断开」按钮在这里，误点的后果是整台机器的生成通道断掉。
 *
 * 为什么没有依赖时静默消失：这个组件挂在 Chat Tab 里，而 Launcher 下的运营面板
 * 也可能被打开。没连上就什么都不显示，比显示「未连接」更有用 —— 后者会让从未用过
 * 这个功能的人以为有东西坏了。
 */

interface StatusPayload {
  connected: boolean;
  status: 'disconnected' | 'connecting' | 'connected' | 'expired';
  baseUrl: string | null;
  imageModel: string | null;
  videoModel: string | null;
}

interface AdminEnvelope<T> {
  success: boolean;
  data?: T;
}

export default function OpsChannelBar() {
  const { t } = useTranslation('chat');
  const [available, setAvailable] = useState<number | null>(null);
  const [status, setStatus] = useState<StatusPayload | null>(null);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      try {
        const res = await apiPostJson<AdminEnvelope<StatusPayload>>('/api/admin/video-canvas/status', {});
        if (cancelled || !res.success || !res.data) return;
        setStatus(res.data);
        if (!res.data.connected) return;
        const credits = await apiPostJson<AdminEnvelope<{ available: number }>>(
          '/api/admin/video-canvas/credits',
          {},
        );
        if (cancelled || !credits.success || !credits.data) return;
        setAvailable(credits.data.available);
      } catch {
        // 没连上 / Sidecar 没起 —— 这一行本来就不该出现。
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // expired 也是「连过」：refresh 凭据还在，Sidecar 会续。当成未连接会让人重复
  // 点连接、把一把还能用的 refresh token 换掉。
  if (!status || status.status === 'disconnected' || status.status === 'connecting') return null;

  // 模型显示原始 key：Agent 在脚本里用的就是它，界面上换一个更漂亮的说法会让
  // 人对不上「设置里选的」和「日志里用的」是不是同一个。
  const model = status.imageModel ?? status.videoModel;

  return (
    <div className="ops-channel" aria-label={t('ops.channel.label')}>
      <span className="ops-channel-item">
        {t('ops.channel.credits')}
        <b>{available === null ? '—' : available.toLocaleString()}</b>
      </span>
      <span className="ops-channel-item" title={status.baseUrl ?? undefined}>
        {t('ops.channel.model')}
        <b>{model ?? t('ops.channel.default')}</b>
      </span>
    </div>
  );
}