// 运营面板的「设置」视图：这个工作区要不要自动跑、自动复盘、自动抓评论。
//
// 三条纪律：
//  1. **写入只走 `opsUpsert({kind:'settings'})`。** Rust 侧只认 `OpsActor::User`
//     —— Agent 不能给自己开无人值守发布。面板本身就是人的门，不需要额外确认。
//  2. **没有乐观更新。** 写成功后 Rust emit `ops:changed`，面板经 `useOpsState`
//     重读权威快照（与其它域同一条纪律）。
//  3. **数字输入不边打边写。** 清空输入框的那一瞬间 `Number('') === 0`，边打
//     边写会把「作品数」写成 0 再写回来；只在 blur / 回车时提交，且拒非法值。

import { useCallback, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { OpsCommentScan, OpsSettings } from '../../../shared/ops';
import { opsErrorMessage, opsUpsert } from './opsWrite';
import { useToastOptional } from '@/components/Toast';
import CustomSelect, { type SelectOption } from '@/components/CustomSelect';
import { useTabApiOptional } from '@/context/TabContext';

/** `GET /api/admin/tts/voices` 的音色条目（Kokoro）。 */
interface TtsVoice {
  id: string;
  label: string;
  lang: string;
}

/** 三个刻度的合法区间。0 或负数没有意义，过大的值只是白白多跑采集。 */
const SCAN_LIMITS: Record<keyof OpsCommentScan, { min: number; max: number }> = {
  benchmarkWorks: { min: 1, max: 20 },
  commentsPerWork: { min: 1, max: 100 },
  intervalHours: { min: 1, max: 168 },
};

export interface OpsSettingsPaneProps {
  workspace: string;
  /** 生效设置（已含「没写过就取缺省」的迁移规则）。 */
  settings: OpsSettings;
  /** 这个工作区改过自动运营设置没有。用于决定「撤回全局默认」的措辞。 */
  inherited: boolean;
}

export function OpsSettingsPane({ workspace, settings, inherited }: OpsSettingsPaneProps) {
  const { t } = useTranslation('chat');
  const toast = useToastOptional();
  const tabApi = useTabApiOptional();

  // 音色清单来自媒体运行时的 venv（`tts.py --list-voices` 的缓存），运行时没
  // 下载时是空的 —— 这时把选择器压成禁用态并说明去哪儿装，而不是让用户对着
  // 一个空下拉框猜。`apiGet` 是 TabProvider 里 memo 过的稳定引用，可作依赖。
  const [voices, setVoices] = useState<TtsVoice[]>([]);
  const [voicesUnavailable, setVoicesUnavailable] = useState(false);
  const apiGet = tabApi?.apiGet;
  useEffect(() => {
    if (!apiGet) return;
    let cancelled = false;
    void apiGet<{ success: boolean; data?: { voices?: TtsVoice[] } }>('/api/admin/tts/voices')
      .then((res) => {
        if (cancelled) return;
        if (res.success && res.data?.voices?.length) setVoices(res.data.voices);
        else setVoicesUnavailable(true);
      })
      .catch(() => {
        if (!cancelled) setVoicesUnavailable(true);
      });
    return () => {
      cancelled = true;
    };
  }, [apiGet]);

  const write = useCallback(
    async (patch: Partial<OpsSettings>) => {
      try {
        await opsUpsert(workspace, { kind: 'settings', ...patch });
      } catch (err) {
        toast?.error(t('ops.toast.saveFailed', { reason: opsErrorMessage(err) }));
      }
    },
    [workspace, toast, t],
  );

  // 空串 = 跟随运行时第一个可用音色（后端同一条优先级），显式列出来，别让
  // 用户以为「没选」是坏了。
  const voiceOptions: SelectOption[] = [
    { value: '', label: t('ops.settings.ttsVoiceAuto') },
    ...voices.map((v) => ({ value: v.id, label: v.label })),
  ];

  return (
    <section className="ops-card ops-c-settings">
      <div className="ops-card-head">
        <h2>{t('ops.settings.title')}</h2>
        <span className="ops-sp" />
        <span className="ops-meta">{t('ops.settings.scope')}</span>
      </div>
      <p className="ops-acc-scope">{t('ops.settings.scopeHint')}</p>
      {/* 这条进「继承」提示站在设置清单**上方**：先说清「你现在看到的是全局默认」，
          再读那四行；写在卡底的话，用户已经按着本工作区的设定看完了整页。 */}
      {inherited && <p className="ops-settings-inherited">{t('ops.settings.inherited')}</p>}

      <div className="ops-settings-list">
        {/* 形态授权是窄的、可为真的独立一格：只让 Agent 自己定形态（决定这一轮
            要不要花积分），不等于允许它无人值守发布。自动运营开着时这一格被蕴含，
            显示为开且不可单独拨 —— 显示成关会让用户以为得再开一次。 */}
        <SettingRow
          label={t('ops.settings.agentMaySetForm')}
          hint={
            settings.autoRun
              ? t('ops.settings.agentMaySetFormImplied')
              : t('ops.settings.agentMaySetFormHint')
          }
          granted={settings.agentMaySetForm || settings.autoRun}
          locked={settings.autoRun}
          onChange={(next) => void write({ agentMaySetForm: next })}
        />
        <SettingRow
          label={t('ops.settings.autoRun')}
          hint={t('ops.settings.autoRunHint')}
          granted={settings.autoRun}
          onChange={(next) => void write({ autoRun: next })}
        />
        <SettingRow
          label={t('ops.settings.autoReview')}
          hint={t('ops.settings.autoReviewHint')}
          granted={settings.autoReview}
          onChange={(next) => void write({ autoReview: next })}
        />
        <SettingRow
          label={t('ops.settings.autoFetchComments')}
          hint={t('ops.settings.autoFetchCommentsHint')}
          granted={settings.autoFetchComments}
          onChange={(next) => void write({ autoFetchComments: next })}
        />
      </div>

      {/* 旋钮跟开关同存亡：关着的时候整块压暗，避免「调了刻度却不生效」。 */}
      <div className="ops-settings-scan" data-enabled={settings.autoFetchComments}>
        <h3>{t('ops.settings.scan.title')}</h3>
        <div className="ops-settings-scan-grid">
          <ScanField
            label={t('ops.settings.scan.benchmarkWorks')}
            value={settings.commentScan.benchmarkWorks}
            limits={SCAN_LIMITS.benchmarkWorks}
            onCommit={(next) => void write({ commentScan: { ...settings.commentScan, benchmarkWorks: next } })}
          />
          <ScanField
            label={t('ops.settings.scan.commentsPerWork')}
            value={settings.commentScan.commentsPerWork}
            limits={SCAN_LIMITS.commentsPerWork}
            onCommit={(next) => void write({ commentScan: { ...settings.commentScan, commentsPerWork: next } })}
          />
          <ScanField
            label={t('ops.settings.scan.intervalHours')}
            value={settings.commentScan.intervalHours}
            limits={SCAN_LIMITS.intervalHours}
            onCommit={(next) => void write({ commentScan: { ...settings.commentScan, intervalHours: next } })}
          />
        </div>
      </div>

      {/* 配音音色不属于自动化授权，单列一块 —— 塞进上面那份清单会被读成
          「第五个开关」。 */}
      <div className="ops-settings-voice" data-enabled={!voicesUnavailable}>
        <h3>{t('ops.settings.ttsVoice')}</h3>
        <CustomSelect
          value={settings.ttsVoice}
          options={voiceOptions}
          onChange={(next) => void write({ ttsVoice: next })}
          ariaLabel={t('ops.settings.ttsVoice')}
          disabled={voicesUnavailable}
          placeholder={voicesUnavailable ? t('ops.settings.ttsVoiceMissing') : undefined}
        />
        <small>
          {voicesUnavailable ? t('ops.settings.ttsVoiceMissing') : t('ops.settings.ttsVoiceHint')}
        </small>
      </div>
    </section>
  );
}

/**
 * 一行开关。形状与设置页的授权行一致：左侧标签，右侧开关。
 *
 * `locked` = 这一格的值由另一个开关蕴含（自动运营蕴含形态授权）。锁住而不是
 * 隐藏：用户要能看见「它现在是开的、为什么」。
 */
function SettingRow({
  label,
  hint,
  granted,
  locked = false,
  onChange,
}: {
  label: string;
  hint: string;
  granted: boolean;
  locked?: boolean;
  onChange: (next: boolean) => void;
}) {
  return (
    <div className="ops-settings-row">
      <span className="t">
        <strong>{label}</strong>
        <small>{hint}</small>
      </span>
      <button
        type="button"
        role="switch"
        aria-checked={granted}
        aria-label={label}
        disabled={locked}
        onClick={() => onChange(!granted)}
        className={`ops-switch${granted ? ' is-on' : ''}`}
      >
        <span className="thumb" />
      </button>
    </div>
  );
}

/**
 * 一个刻度。输入框只在 blur / Enter 时提交 —— 数字没有「打了一半」的中间态
 * 能安全落盘（`''`、`'-'` 都解析成 0 或 NaN）。
 */
function ScanField({
  label,
  value,
  limits,
  onCommit,
}: {
  label: string;
  value: number;
  limits: { min: number; max: number };
  onCommit: (next: number) => void;
}) {
  const [draft, setDraft] = useState(String(value));
  // 台账被别处改了（另一个 Tab / Agent 读后重算）时跟上权威值。写成
  // 「渲染期比对上一轮的值」而不是 effect：effect 里同步 setState 会多排一轮
  // 渲染，而且输入框会闪一下旧值。
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setDraft(String(value));
  }

  const commit = () => {
    const parsed = Number(draft);
    if (!Number.isFinite(parsed)) {
      setDraft(String(value));
      return;
    }
    const clamped = Math.min(limits.max, Math.max(limits.min, Math.round(parsed)));
    setDraft(String(clamped));
    if (clamped !== value) onCommit(clamped);
  };

  return (
    <label className="ops-field">
      <span>{label}</span>
      <input
        className="ops-input"
        inputMode="numeric"
        value={draft}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault();
            commit();
          }
        }}
      />
    </label>
  );
}
