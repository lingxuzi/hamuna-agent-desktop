// 一个平台「开工预填默认」的对话框（G184）。
//
// 用户原话：「运营panel账号页登录完的平台可以进入设置，包括比例，默认类型，
// 时长（如果是视频），最大图片数量（如果是图文），字数（如果是纯文字）」。
// 拍板：默认类型 = 生产形态 `form`（不是 G183 的体裁 `contentType`）；比例 /
// 时长 / 图片数 / 字数 = **仅预填**——开工表单带出来、人仍可改，不是硬约束，
// 画幅硬门不变；落点 = 账号台账（`OpsAccount` 可选字段）。
//
// 只在登录完（`loginState === 'success'`）才给入口：没登录的号谈不上
// 「这个号习惯发什么」。表单按所选形态显隐对应项，不相关的项不占地方。

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import {
  OPS_ASPECTS,
  allowedFormsForPlatform,
  type OpsAccount,
  type OpsAspect,
  type OpsContentForm,
} from '../../../shared/ops';
import { getSocialPlatformSpec } from '../../../shared/socialPlatforms';
import type { SocialPlatformId } from '../../../shared/socialPlatforms';
import { FormShell, Group, SubmitRow } from './OpsForms';
import { FormOptionPreview } from './FormOptionPreview';
import { platformLabel } from './opsFormat';
import { opsErrorMessage, opsUpsert } from './opsWrite';

/** 开工单选里的形态（与 `OpsForms.tsx::FORM_OPTIONS` 同一份语义，不含 `image_only`）。 */
const FORM_OPTIONS: readonly OpsContentForm[] = [
  'image_text',
  'video_aigc',
  'video_clip',
  'video_oral',
  'text_only',
];

/** 哪些形态要画幅 / 时长 / 图片数 / 字数。与开工表单同一套判据。 */
const FORM_NEEDS_ASPECT: readonly OpsContentForm[] = [
  'image_text',
  'video_aigc',
  'video_clip',
  'video_oral',
];

/**
 * 一个可空数字的输入框：空 = 不预填（`null`）。
 *
 * 与 `OpsSettingsPane.tsx::ThresholdField` 同一条纪律：只在 blur / Enter 时
 * 落盘——数字没有「打了一半」的中间态能安全提交（`''`、`'-'` 都解析成 0 或
 * NaN）。clamp 在 blur 时做，不抢用户打字。
 */
function NullableNumberField({
  label,
  value,
  min,
  max,
  onCommit,
}: {
  label: string;
  value: number | null;
  min: number;
  max: number;
  onCommit: (next: number | null) => void;
}) {
  const [draft, setDraft] = useState(value === null ? '' : String(value));
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setDraft(value === null ? '' : String(value));
  }

  const commit = () => {
    const trimmed = draft.trim();
    if (trimmed === '') {
      if (value !== null) onCommit(null);
      setDraft('');
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed)) {
      setDraft(value === null ? '' : String(value));
      return;
    }
    const clamped = Math.min(max, Math.max(min, Math.round(parsed)));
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
        placeholder="—"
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

/**
 * 账号开工默认。补丁语义：清空的字段显式传 `null`（merge_patch 里 `null`
 * 会覆盖清空），没动的字段不出现在载荷里。
 */
export function AccountDefaultsForm({
  workspace,
  platform,
  account,
  onClose,
  onDone,
}: {
  workspace: string;
  platform: SocialPlatformId;
  account: OpsAccount | undefined;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const { t } = useTranslation('chat');
  const spec = getSocialPlatformSpec(platform);
  const limits = spec.limits;
  const allowed = allowedFormsForPlatform(spec);
  const [form, setForm] = useState<OpsContentForm | null>(account?.defaultForm ?? null);
  const [aspect, setAspect] = useState<OpsAspect | null>(account?.defaultAspect ?? null);
  const [duration, setDuration] = useState<number | null>(
    account?.defaultDurationSec ?? null,
  );
  const [maxImages, setMaxImages] = useState<number | null>(
    account?.defaultMaxImages ?? null,
  );
  const [wordCount, setWordCount] = useState<number | null>(
    account?.defaultWordCount ?? null,
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const needsAspect = form !== null && FORM_NEEDS_ASPECT.includes(form);
  const isVideo = form === 'video_aigc' || form === 'video_clip' || form === 'video_oral';
  const isImageText = form === 'image_text';
  const isTextOnly = form === 'text_only';
  const maxImagesCap = limits?.maxImages ?? 18;
  const wordCountCap = limits?.maxBodyLength ?? 20_000;

  const handleSubmit = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await opsUpsert(workspace, {
        kind: 'account',
        platform,
        defaultForm: form,
        defaultAspect: needsAspect ? aspect : null,
        defaultDurationSec: isVideo ? duration : null,
        defaultMaxImages: isImageText ? maxImages : null,
        defaultWordCount: isTextOnly ? wordCount : null,
      });
      onDone(t('ops.account.defaultsSaved'));
    } catch (err) {
      setError(opsErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <FormShell
      title={t('ops.account.defaultsTitle', { platform: platformLabel(t, platform) })}
      onClose={onClose}
    >
      <p className="ops-form-hint">{t('ops.account.defaultsHint')}</p>
      <Group label={t('ops.account.defaultForm')}>
        <div className="ops-choice" role="radiogroup" aria-label={t('ops.account.defaultForm')}>
          {/* 「不预设」排第一：清掉默认是真实动作，不该被藏在列表外。 */}
          <button
            type="button"
            role="radio"
            aria-checked={form === null}
            className="ops-choice-item"
            data-active={form === null ? '' : undefined}
            onClick={() => setForm(null)}
          >
            <strong>{t('ops.account.defaultNone')}</strong>
            <small>{t('ops.account.defaultNoneDesc')}</small>
          </button>
          {FORM_OPTIONS.map((opt) => {
            const unsupported = !allowed.includes(opt);
            return (
              <button
                key={opt}
                type="button"
                role="radio"
                aria-checked={form === opt}
                aria-disabled={unsupported}
                className="ops-choice-item"
                data-active={form === opt ? '' : undefined}
                data-unsupported={unsupported ? '' : undefined}
                onClick={() => {
                  if (!unsupported) setForm(opt);
                }}
              >
                <FormOptionPreview form={opt} />
                <strong>{t(`ops.form.pick.${opt}.title`)}</strong>
                <small>
                  {unsupported
                    ? t('ops.form.start.unsupported', {
                        platform: t(`settings:accounts.platform.${platform}`),
                      })
                    : t(`ops.form.pick.${opt}.desc`)}
                </small>
              </button>
            );
          })}
        </div>
      </Group>
      {needsAspect && (
        <Group label={t('ops.account.defaultAspect')}>
          <div
            className="ops-choice-inline"
            role="radiogroup"
            aria-label={t('ops.account.defaultAspect')}
          >
            {OPS_ASPECTS.map((a) => (
              <button
                key={a}
                type="button"
                role="radio"
                aria-checked={aspect === a}
                className="ops-choice-pill"
                data-active={aspect === a ? '' : undefined}
                onClick={() => setAspect(a)}
              >
                {a}
              </button>
            ))}
          </div>
        </Group>
      )}
      {isVideo && (
        <NullableNumberField
          label={t('ops.account.defaultDuration')}
          value={duration}
          min={1}
          max={600}
          onCommit={setDuration}
        />
      )}
      {isImageText && (
        <NullableNumberField
          label={t('ops.account.defaultMaxImages', { max: maxImagesCap })}
          value={maxImages}
          min={1}
          max={maxImagesCap}
          onCommit={setMaxImages}
        />
      )}
      {isTextOnly && (
        <NullableNumberField
          label={t('ops.account.defaultWordCount', { max: wordCountCap })}
          value={wordCount}
          min={1}
          max={wordCountCap}
          onCommit={setWordCount}
        />
      )}
      <p className="ops-form-hint">{t('ops.account.defaultsPrefillHint')}</p>
      <SubmitRow
        label={t('ops.form.save')}
        saving={saving}
        onCancel={onClose}
        onSubmit={handleSubmit}
        error={error}
      />
    </FormShell>
  );
}
