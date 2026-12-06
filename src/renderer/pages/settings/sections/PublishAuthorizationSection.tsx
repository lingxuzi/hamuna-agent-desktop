import { useCallback, useMemo } from 'react';
import { useTranslation } from 'react-i18next';

import {
  SOCIAL_PLATFORMS,
  withSocialAccount,
  type SocialAccount,
  type SocialPlatformId,
} from '../../../../shared/socialPlatforms';
import { atomicModifyConfig } from '@/config/configService';
import { useConfigData } from '@/config/useConfigData';
import { useToast } from '@/components/Toast';

/**
 * 发布授权：每个平台一个「允许自动发布」开关（`socialAccounts.<id>.autoPublish`）。
 *
 * 这里只管**平台级的逐条确认豁免**，不管账号。账号（哪个号、叫什么、登录没登录）
 * 是工作区级的，搬到了运营工作台的账号视图 —— 新建一个工作区就是一套新的账号
 * 管理体系，两个工作区的登录态互不可见。
 *
 * 「自动运营 / 自动定形态」那两格**不在这里**：它们是工作区级的运营授权，住在本
 * 工作区的台账里（`ops/state.json::settings`），开关在运营面板的设置胶囊。
 * 早先这两格也放在这一页、写全局 `config.ops` —— 发布闸门改成先读台账之后，
 * 这里的开关会「看起来开着、实际不生效」。两个入口两个写者必然漂移，删掉重复
 * 的那一个。
 */
export function PublishAuthorizationSection() {
  const { t } = useTranslation('settings');
  const { config } = useConfigData();
  const toast = useToast();

  const accounts = useMemo(() => config.socialAccounts ?? {}, [config.socialAccounts]);

  const writeAutoPublish = useCallback(
    async (platformId: SocialPlatformId, autoPublish: boolean) => {
      try {
        // MUST be atomicModifyConfig: `updateConfig({ socialAccounts })` shallow-
        // merges at the ROOT, so writing one platform drops every other platform.
        await atomicModifyConfig((latest) => ({
          ...latest,
          socialAccounts: withSocialAccount(latest.socialAccounts, platformId, { autoPublish }),
        }));
      } catch (err) {
        toast.error(t('accounts.saveFailed', { message: String(err) }));
      }
    },
    [t, toast],
  );

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-8 py-8">
      <div>
        <h2 className="text-lg font-semibold text-[var(--ink)]">{t('accounts.title')}</h2>
        <p className="mt-1 text-xs text-[var(--ink-muted)]">{t('accounts.description')}</p>
      </div>

      <div className="space-y-3">
        {SOCIAL_PLATFORMS.map((platform) => {
          const account = accounts[platform.id] as SocialAccount | undefined;
          return (
            <GrantRow
              key={platform.id}
              badge={platform.badge}
              label={t(`accounts.platform.${platform.id}`)}
              switchLabel={t('accounts.autoPublish')}
              hint={t('accounts.autoPublishHint')}
              granted={account?.autoPublish === true}
              onChange={(next) => {
                void writeAutoPublish(platform.id, next);
              }}
            />
          );
        })}
      </div>

    </div>
  );
}

/** 一行授权：左侧徽标 + 名称 + 开关与它的说明。三种授权共用这一个形状。 */
function GrantRow({
  badge,
  label,
  switchLabel,
  hint,
  granted,
  onChange,
}: {
  badge: string;
  label: string;
  switchLabel: string;
  hint: string;
  granted: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="flex items-center gap-4 rounded-[var(--card-radius)] border border-[var(--line)] bg-[var(--paper-elevated)] px-5 py-4">
      <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-[var(--radius-md)] bg-[var(--paper-inset)] text-xs font-medium text-[var(--ink-secondary)]">
        {badge}
      </div>

      <div className="min-w-0 flex-1">
        <span className="text-sm font-medium text-[var(--ink)]">{label}</span>
        {/* 开关和它的说明共用同一条 20px 行盒，这一对读起来是一个控件。 */}
        <div className="mt-1.5 flex items-center gap-2">
          <button
            type="button"
            role="switch"
            aria-checked={granted}
            aria-label={switchLabel}
            title={hint}
            onClick={() => onChange(!granted)}
            className={`relative inline-flex h-5 w-9 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors focus:outline-none ${
              granted ? 'bg-[var(--accent)]' : 'bg-[var(--line-strong)]'
            }`}
          >
            <span
              className={`pointer-events-none inline-block h-3.5 w-3.5 rounded-full bg-[var(--toggle-thumb)] shadow-sm ring-0 transition-transform ${
                granted ? 'translate-x-4' : 'translate-x-0.5'
              }`}
            />
          </button>
          <span className="text-xs leading-5 text-[var(--ink-muted)]">{switchLabel}</span>
        </div>
      </div>
    </div>
  );
}