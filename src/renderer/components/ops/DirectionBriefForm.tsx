// 写「运营初始方向」的对话框。
//
// **只有一句话要填。** 方向的结构化是 Agent 的活（用户明确要求「用户提供模糊
// 方向，Agent 自动结构化冷启动」），所以这里不做定位 / 受众 / 支柱这些字段 ——
// 让用户填一张结构化表单，等于把 Agent 该干的活推回给人。
//
// 保存后不自动触发 Agent：人可能要连写两个平台再一起交。触发出在主卡按钮上。

import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { OPS_CONTENT_TYPES, type OpsContentType } from '../../../shared/ops';
import type { SocialPlatformId } from '../../../shared/socialPlatforms';
import { opsErrorMessage, opsUpsert } from './opsWrite';
import { contentTypeLabel } from './opsFormat';
import { Field, FormShell, PlatformSelect, SubmitRow } from './OpsForms';

export function DirectionBriefForm({
  workspace,
  platform: initialPlatform,
  brief: initialBrief,
  platformLocked,
  onClose,
  onDone,
}: {
  workspace: string;
  platform: SocialPlatformId;
  brief: string;
  /** 已有方向的平台不能在这里改平台 —— 改平台等于换一条记录。 */
  platformLocked: boolean;
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const { t } = useTranslation('chat');
  const [platform, setPlatform] = useState<SocialPlatformId>(initialPlatform);
  const [brief, setBrief] = useState(initialBrief);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canSubmit = brief.trim().length > 0 && !saving;

  const handleSubmit = async () => {
    if (!canSubmit) return;
    setSaving(true);
    setError(null);
    try {
      // 只发 brief 和 platform。补丁语义下没出现的字段保持原值，所以已有方向
      // 不会被这一句原话抹掉结构化结果。
      await opsUpsert(workspace, { kind: 'direction', platform, brief: brief.trim() });
      onDone(t('ops.toast.directionSaved'));
    } catch (err) {
      setError(opsErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <FormShell title={t('ops.direction.formTitle')} onClose={onClose}>
      {platformLocked ? (
        <Field label={t('ops.form.topic.platform')}>
          <p className="ops-form-hint">{t(`settings:accounts.platform.${platform}`)}</p>
        </Field>
      ) : (
        <PlatformSelect
          label={t('ops.form.topic.platform')}
          value={platform}
          onChange={setPlatform}
        />
      )}
      <Field label={t('ops.direction.brief')}>
        <textarea
          className="ops-input"
          rows={4}
          maxLength={400}
          value={brief}
          onChange={(e) => setBrief(e.target.value)}
          placeholder={t('ops.direction.briefPh')}
        />
      </Field>
      <p className="ops-form-hint">{t('ops.direction.briefHint')}</p>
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

/**
 * 改一个平台方向的体裁偏好（`direction.contentTypes`，G183）。
 *
 * 只动这一个字段：补丁语义下其它五字段原样保留。体裁是「拍什么类型」
 * （口播讲解 / 测评对比…），不是生产形态 `form`，也不是栏目 `pillar`。
 * 1–4 个有序 slug，先选的排前面（主做）；选满 4 个后其余点击不生效。
 */
export function DirectionGenreForm({
  workspace,
  platform,
  initial,
  onClose,
  onDone,
}: {
  workspace: string;
  platform: SocialPlatformId;
  initial: OpsContentType[];
  onClose: () => void;
  onDone: (message: string) => void;
}) {
  const { t } = useTranslation('chat');
  const [selected, setSelected] = useState<OpsContentType[]>(initial);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggle = (slug: OpsContentType) => {
    setSelected((prev) =>
      prev.includes(slug)
        ? prev.filter((item) => item !== slug)
        : prev.length >= 4
          ? prev
          : [...prev, slug],
    );
  };

  const handleSubmit = async () => {
    if (saving) return;
    setSaving(true);
    setError(null);
    try {
      await opsUpsert(workspace, { kind: 'direction', platform, contentTypes: selected });
      onDone(t('ops.toast.directionSaved'));
    } catch (err) {
      setError(opsErrorMessage(err));
      setSaving(false);
    }
  };

  return (
    <FormShell title={t('ops.direction.editGenres')} onClose={onClose}>
      <Field label={t('ops.direction.contentTypes')}>
        <div className="ops-genre-grid" role="group" aria-label={t('ops.direction.contentTypes')}>
          {OPS_CONTENT_TYPES.map((slug) => {
            const index = selected.indexOf(slug);
            return (
              <button
                key={slug}
                type="button"
                className="ops-genre-chip"
                aria-pressed={index >= 0}
                disabled={saving}
                onClick={() => toggle(slug)}
              >
                {index >= 0 && <span className="ops-genre-order">{index + 1}</span>}
                {contentTypeLabel(t, slug)}
              </button>
            );
          })}
        </div>
      </Field>
      <p className="ops-form-hint">
        {selected.length === 0
          ? t('ops.direction.genreHintEmpty')
          : t('ops.direction.genreHint', { count: selected.length })}
      </p>
      <SubmitRow
        label={t('ops.direction.genreSave')}
        saving={saving}
        onCancel={onClose}
        onSubmit={handleSubmit}
        error={error}
      />
    </FormShell>
  );
}
