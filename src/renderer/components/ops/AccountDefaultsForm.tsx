// 一个平台「开工预填默认」的内联面板（G184）。
//
// 用户原话：「运营panel账号页登录完的平台可以进入设置，包括比例，默认类型，
// 时长（如果是视频），最大图片数量（如果是图文），字数（如果是纯文字）」。
// 拍板：默认类型 = 生产形态 `form`（不是 G183 的体裁 `contentType`）；比例 /
// 时长 / 图片数 / 字数 = **仅预填**——开工表单带出来、人仍可改，不是硬约束，
// 画幅硬门不变；落点 = 账号台账（`OpsAccount` 可选字段）。
//
// 只在登录完（`loginState === 'success'`）才给入口：没登录的号谈不上
// 「这个号习惯发什么」。表单按所选形态显隐对应项，不相关的项不占地方。
// 放在账号详情台里内联渲染，不再弹对话框：改默认和看账号是同一件事。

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
import { FormOptionPreview } from './FormOptionPreview';
import { platformLabel } from './opsFormat';
import { opsErrorMessage, opsUpsert } from './opsWrite';
import { useToastOptional } from '@/components/Toast';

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
    <label className="ops-field ops-acc-num">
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

/** 「不预设」卡片的示意图：与 `FormOptionPreview` 同一套线稿语言。 */
function NonePreview() {
  return (
    <svg
      className="ops-form-preview"
      viewBox="0 0 120 72"
      fill="none"
      aria-hidden="true"
      focusable="false"
    >
      <circle cx="60" cy="36" r="20" stroke="currentColor" strokeWidth="2" />
      <line
        x1="46"
        y1="50"
        x2="74"
        y2="22"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * 账号开工默认（内联面板）。补丁语义：清空的字段显式传 `null`（merge_patch 里
 * `null` 会覆盖清空），没动的字段不出现在载荷里。
 *
 * 父组件按平台 `key` 重挂载，切换平台时草稿自动回到该账号已保存的值。
 */
export function AccountDefaultsPanel({
  workspace,
  platform,
  account,
}: {
  workspace: string;
  platform: SocialPlatformId;
  account: OpsAccount | undefined;
}) {
  const { t } = useTranslation('chat');
  const toast = useToastOptional();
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

  const reset = () => {
    setForm(account?.defaultForm ?? null);
    setAspect(account?.defaultAspect ?? null);
    setDuration(account?.defaultDurationSec ?? null);
    setMaxImages(account?.defaultMaxImages ?? null);
    setWordCount(account?.defaultWordCount ?? null);
    setError(null);
  };

  const handleSave = async () => {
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
      toast?.success(t('ops.account.defaultsSaved'));
    } catch (err) {
      setError(opsErrorMessage(err));
    } finally {
      setSaving(false);
    }
  };

  // 开工预填链路预览：一眼看出哪些已自动带出、哪些还要当场定。
  const formStep = form === null
    ? { text: t('ops.account.previewPick'), auto: false }
    : { text: t(`ops.account.formShort.${form}`), auto: true };
  const aspectStep = form === null
    ? { text: t('ops.account.previewUnset'), auto: false }
    : isTextOnly
      ? { text: t('ops.account.formShort.text_only'), auto: true }
      : aspect
        ? { text: aspect, auto: true }
        : { text: t('ops.account.previewPick'), auto: false };
  const extraLabel = isVideo
    ? t('ops.account.previewDuration')
    : isTextOnly
      ? t('ops.account.previewWords')
      : t('ops.account.previewImages');
  const extraStep = isVideo
    ? duration !== null
      ? { text: t('ops.account.previewSec', { n: duration }), auto: true }
      : { text: t('ops.account.previewPick'), auto: false }
    : isImageText
      ? maxImages !== null
        ? { text: t('ops.account.previewImg', { n: maxImages }), auto: true }
        : { text: t('ops.account.previewPick'), auto: false }
      : isTextOnly
        ? wordCount !== null
          ? { text: t('ops.account.previewWordsVal', { n: wordCount }), auto: true }
          : { text: t('ops.account.previewPick'), auto: false }
        : { text: t('ops.account.previewUnset'), auto: false };
  const steps = [
    { label: t('ops.account.previewPlatform'), text: platformLabel(t, platform), auto: true },
    { label: t('ops.account.previewForm'), ...formStep },
    { label: t('ops.account.previewAspect'), ...aspectStep },
    { label: extraLabel, ...extraStep },
  ];

  return (
    <section className="ops-acc-panel">
      <header className="ops-acc-panel-head">
        <b>{t('ops.account.defaultsHead')}</b>
        <span className="ops-acc-tag">{t('ops.account.defaultsTag')}</span>
      </header>

      <div className="ops-acc-panel-body">
        <div className="ops-acc-block">
          <span className="ops-acc-label">{t('ops.account.defaultForm')}</span>
          <div
            className="ops-choice ops-acc-forms"
            role="radiogroup"
            aria-label={t('ops.account.defaultForm')}
          >
            {/* 「不预设」排第一：清掉默认是真实动作，不该被藏在列表外。 */}
            <button
              type="button"
              role="radio"
              aria-checked={form === null}
              className="ops-choice-item ops-acc-form"
              data-form="none"
              data-active={form === null ? '' : undefined}
              title={t('ops.account.defaultNoneDesc')}
              onClick={() => setForm(null)}
            >
              <NonePreview />
              <strong>{t('ops.account.defaultNone')}</strong>
              <small>{t('ops.account.formSub.none')}</small>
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
                  className="ops-choice-item ops-acc-form"
                  data-form={opt}
                  data-active={form === opt ? '' : undefined}
                  data-unsupported={unsupported ? '' : undefined}
                  title={
                    unsupported
                      ? t('ops.form.start.unsupported', {
                          platform: t(`settings:accounts.platform.${platform}`),
                        })
                      : t(`ops.form.pick.${opt}.desc`)
                  }
                  onClick={() => {
                    if (!unsupported) setForm(opt);
                  }}
                >
                  <FormOptionPreview form={opt} />
                  <strong>{t(`ops.account.formShort.${opt}`)}</strong>
                  <small>{t(`ops.account.formSub.${opt}`)}</small>
                </button>
              );
            })}
          </div>
        </div>

        {form === null ? (
          <p className="ops-acc-hint">{t('ops.account.noFormHint')}</p>
        ) : (
          <div className="ops-acc-fields">
            {needsAspect && (
              <div className="ops-acc-block">
                <span className="ops-acc-label">{t('ops.account.defaultAspect')}</span>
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
              </div>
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
          </div>
        )}

        <div className="ops-acc-preview">
          <div className="ops-acc-preview-h">
            {t('ops.account.previewTitle')}
            <span>{t('ops.account.previewSub')}</span>
          </div>
          <div className="ops-acc-steps">
            {steps.map((step) => (
              <div className="ops-acc-step" key={step.label}>
                <small>{step.label}</small>
                <b className={step.auto ? 'auto' : 'manual'}>{step.text}</b>
              </div>
            ))}
          </div>
        </div>
      </div>

      <footer className="ops-acc-savebar">
        <p>{t('ops.account.savebarHint')}</p>
        {error && (
          <span className="ops-form-error" role="alert">
            {error}
          </span>
        )}
        <button type="button" className="ops-acc-act" onClick={reset} disabled={saving}>
          {t('ops.account.reset')}
        </button>
        <button
          type="button"
          className="ops-acc-act"
          data-tone="solid"
          disabled={saving}
          onClick={() => void handleSave()}
        >
          {t('ops.account.saveDefaults')}
        </button>
      </footer>
    </section>
  );
}
