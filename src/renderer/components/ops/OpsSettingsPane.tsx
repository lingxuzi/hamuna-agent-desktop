// 运营面板的「设置」视图：这个工作区要不要自动跑、自动复盘、自动抓评论。
//
// 三条纪律：
//  1. **写入只走 `opsUpsert({kind:'settings'})`。** Rust 侧只认 `OpsActor::User`
//     —— Agent 不能给自己开无人值守发布。面板本身就是人的门，不需要额外确认。
//  2. **没有乐观更新。** 写成功后 Rust emit `ops:changed`，面板经 `useOpsState`
//     重读权威快照（与其它域同一条纪律）。
//  3. **数字输入不边打边写。** 清空输入框的那一瞬间 `Number('') === 0`，边打
//     边写会把「作品数」写成 0 再写回来；只在 blur / 回车时提交，且拒非法值。

import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { ChevronDown } from 'lucide-react';

import {
  OPS_COMMENT_SCAN_LIMITS,
  OPS_DEFAULT_CLUE_HINTS,
  type OpsSettings,
} from '../../../shared/ops';
import { opsErrorMessage, opsUpsert } from './opsWrite';
import { useToastOptional } from '@/components/Toast';
import CustomSelect, { type SelectOption } from '@/components/CustomSelect';
import { useTabApiOptional } from '@/context/TabContext';
import { useAvailableProviders } from '@/hooks/useAvailableProviders';
import { useConfig } from '@/hooks/useConfig';

/** `GET /api/admin/tts/voices` 的音色条目（Kokoro）。 */
interface TtsVoice {
  id: string;
  label: string;
  lang: string;
}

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
  const availableProviders = useAvailableProviders();
  const { providers: allProviders } = useConfig();

  // 收起哪些组。只记在组件状态里：它是「这一眼想先看哪几组」，不是设置项，
  // 不该写进台账（也不值得为它加一个持久化键）。
  const [collapsed, setCollapsed] = useState<ReadonlySet<string>>(new Set());
  const toggleGroup = (id: string) =>
    setCollapsed((prev) => {
      const next = new Set(prev);
      if (!next.delete(id)) next.add(id);
      return next;
    });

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

  // 「跟当前对话相同」= 不写 opsModel（跟会话 provider）。值用 `providerId/model`
  // 拼成一个字符串：两个下拉分开存会出现「换了 provider 但模型还是上一个家的」，
  // 一次选完就原子写进补丁。
  const opsModelRef = settings.opsModel;
  const opsModelValue = opsModelRef?.providerId ? `${opsModelRef.providerId}/${opsModelRef.model}` : '';
  const opsModelOptions: SelectOption[] = [
    { value: '', label: t('ops.settings.scan.opsModelAuto') },
    ...availableProviders.flatMap((p) =>
      (p.models ?? []).map((m) => ({ value: `${p.id}/${m.model}`, label: `${p.name} · ${m.modelName || m.model}` })),
    ),
  ];
  // 存着的那一对不在可用清单里（provider 被删 / 没 key）：补成一行，否则下拉会
  // 退到第一项、看起来像「跟会话相同」，用户一碰别的设置就被静默改掉。
  if (opsModelRef?.providerId && !opsModelOptions.some((o) => o.value === opsModelValue)) {
    const p = allProviders.find((q) => q.id === opsModelRef.providerId);
    opsModelOptions.push({ value: opsModelValue, label: `${p?.name ?? opsModelRef.providerId} · ${opsModelRef.model}` });
  }

  // 设置按**功能组**分块，分组跟着运营流水线（发布 → 复盘 → 线索 → 分析），
  // 不按控件类型排成一条清单：一项新功能（比如「自动回评」「投流策略」）只往
  // 对应的组里加一块，不跟已有控件挤成一份清单。组内的一块要用 `Subgroup` 包，
  // 它自带「这一块随某个开关生效」的压暗，联动（关掉抓评论 → 采集范围和判线索
  // 一起失效）靠它表达，不靠把控件藏起来。
  const groups: Group[] = [
    {
      id: 'publish',
      title: t('ops.settings.group.publish'),
      hint: t('ops.settings.group.publishHint'),
      content: (
        <>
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
          {/* 音色在发布组末尾、单独一块：它跟上面的开关不是同一类授权
              （不是「允不允许」，是「产出什么样」），塞进开关清单会被读成
              第三个开关。 */}
          <Subgroup title={t('ops.settings.group.outputTitle')} enabled={!voicesUnavailable}>
            <CustomSelect
              value={settings.ttsVoice}
              options={voiceOptions}
              onChange={(next) => void write({ ttsVoice: next })}
              ariaLabel={t('ops.settings.ttsVoice')}
              disabled={voicesUnavailable}
              placeholder={voicesUnavailable ? t('ops.settings.ttsVoiceMissing') : undefined}
            />
            <small>{voicesUnavailable ? t('ops.settings.ttsVoiceMissing') : t('ops.settings.ttsVoiceHint')}</small>
          </Subgroup>
        </>
      ),
    },
    {
      id: 'review',
      title: t('ops.settings.group.review'),
      hint: t('ops.settings.group.reviewHint'),
      content: (
        <SettingRow
          label={t('ops.settings.autoReview')}
          hint={t('ops.settings.autoReviewHint')}
          granted={settings.autoReview}
          onChange={(next) => void write({ autoReview: next })}
        />
      ),
    },
    {
      id: 'clues',
      title: t('ops.settings.group.clues'),
      hint: t('ops.settings.group.cluesHint'),
      content: (
        <>
          <SettingRow
            label={t('ops.settings.autoFetchComments')}
            hint={t('ops.settings.autoFetchCommentsHint')}
            granted={settings.autoFetchComments}
            onChange={(next) => void write({ autoFetchComments: next })}
          />
          <Subgroup title={t('ops.settings.scan.title')} enabled={settings.autoFetchComments}>
            <div className="ops-settings-scan-grid">
              <ScanField
                label={t('ops.settings.scan.benchmarkWorks')}
                value={settings.commentScan.benchmarkWorks}
                limits={OPS_COMMENT_SCAN_LIMITS.benchmarkWorks}
                onCommit={(next) => void write({ commentScan: { ...settings.commentScan, benchmarkWorks: next } })}
              />
              <ScanField
                label={t('ops.settings.scan.commentsPerWork')}
                value={settings.commentScan.commentsPerWork}
                limits={OPS_COMMENT_SCAN_LIMITS.commentsPerWork}
                onCommit={(next) => void write({ commentScan: { ...settings.commentScan, commentsPerWork: next } })}
              />
              <ScanField
                label={t('ops.settings.scan.windowDays')}
                value={settings.commentScan.windowDays}
                limits={OPS_COMMENT_SCAN_LIMITS.windowDays}
                onCommit={(next) => void write({ commentScan: { ...settings.commentScan, windowDays: next } })}
              />
              <ScanField
                label={t('ops.settings.scan.intervalHours')}
                value={settings.commentScan.intervalHours}
                limits={OPS_COMMENT_SCAN_LIMITS.intervalHours}
                onCommit={(next) => void write({ commentScan: { ...settings.commentScan, intervalHours: next } })}
              />
            </div>
          </Subgroup>
        </>
      ),
    },
    {
      id: 'analysis',
      title: t('ops.settings.group.analysis'),
      hint: t('ops.settings.group.analysisHint'),
      content: (
        <>
          {/* 判线索：谁判、按什么说法判。 */}
          <Subgroup title={t('ops.settings.scan.opsModel')} enabled={settings.autoFetchComments}>
            <div className="ops-settings-scan-grid">
              <CustomSelect
                value={opsModelValue}
                options={opsModelOptions}
                onChange={(next) => {
                  if (!next) {
                    void write({ opsModel: null });
                    return;
                  }
                  const i = next.indexOf('/');
                  void write({ opsModel: { providerId: next.slice(0, i), model: next.slice(i + 1) } });
                }}
                ariaLabel={t('ops.settings.scan.opsModel')}
              />
              <ScanText
                label={t('ops.settings.scan.clueHints')}
                value={settings.clueHints}
                placeholder={OPS_DEFAULT_CLUE_HINTS}
                onCommit={(next) => void write({ clueHints: next })}
              />
            </div>
            <small>{t('ops.settings.scan.opsModelHint')} {t('ops.settings.scan.clueHintsHint')}</small>
          </Subgroup>
        </>
      ),
    },
  ];

  return (
    <section className="ops-card ops-c-settings">
      <div className="ops-card-head">
        <h2>{t('ops.settings.title')}</h2>
        <span className="ops-sp" />
        <span className="ops-meta">{t('ops.settings.scope')}</span>
      </div>
      <p className="ops-acc-scope">{t('ops.settings.scopeHint')}</p>
      {/* 这条进「继承」提示站在各组**上方**：先说清「你现在看到的是全局默认」，
          再读下面各组；写在卡底的话，用户已经按着本工作区的设定看完了整页。 */}
      {inherited && <p className="ops-settings-inherited">{t('ops.settings.inherited')}</p>}

      {groups.map((g) => {
        const open = !collapsed.has(g.id);
        return (
          <section key={g.id} className="ops-settings-group" data-group={g.id} data-open={open}>
            {/* 组标题就是折叠把手：点标题收/开，而不是在右侧再挂一个小三角。
                开着时标题下方那句说明一起收进去 —— 收起的组只留一行标题。 */}
            <button
              type="button"
              className="ops-settings-group-head"
              aria-expanded={open}
              onClick={() => toggleGroup(g.id)}
            >
              <h3>{g.title}</h3>
              <ChevronDown className="ops-settings-chevron" aria-hidden="true" />
            </button>
            {/* 收起时是 `hidden`，不是卸载：切组来回点不该把正在打字的刻度输入框
                重置成权威值 —— 组件卸载后 `draft` 丢掉，重开会闪一下旧值。 */}
            <div hidden={!open}>
              {g.hint && <p className="ops-settings-group-hint">{g.hint}</p>}
              <div className="ops-settings-group-body" data-enabled={g.enabled ?? true}>
                {g.content}
              </div>
            </div>
          </section>
        );
      })}
    </section>
  );
}

/** 一组设置：标题 + 一句这句组管什么 + 若干行控件。 */
interface Group {
  id: string;
  title: string;
  hint?: string;
  /** 整组是否生效；false 时压暗（仍可读，说明为什么）。 */
  enabled?: boolean;
  content: ReactNode;
  /** 组底的说明（如音色不可用时去哪儿装）。 */
  footnote?: string;
}

/**
 * 组内的一个子块：一段控件配自己的小标题（「采集范围」四个刻度），`enabled`
 * 表达「这一块随某个开关生效」—— 关着时整块压暗，避免「调了刻度却不生效」。
 * 「不采集就没有评论可判」这类联动就靠它，不靠把控件藏起来。
 */
function Subgroup({ title, enabled, children }: { title: string; enabled: boolean; children: ReactNode }) {
  return (
    <div className="ops-settings-sub" data-enabled={enabled}>
      <h4>{title}</h4>
      {children}
    </div>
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
 * 一行多行文本。同 ScanField：只在 blur / Ctrl+Enter 提交，不在打字过程中写盘。
 * 空串 = 用缺省提示词，placeholder 显示的就是缺省原文。
 */
function ScanText({
  label,
  value,
  placeholder,
  onCommit,
}: {
  label: string;
  value: string;
  placeholder: string;
  onCommit: (next: string) => void;
}) {
  const [draft, setDraft] = useState(value);
  const [lastValue, setLastValue] = useState(value);
  if (value !== lastValue) {
    setLastValue(value);
    setDraft(value);
  }

  const commit = () => {
    const next = draft.trim();
    if (next !== value) onCommit(next);
  };

  return (
    <label className="ops-field ops-settings-scan-wide">
      <span>{label}</span>
      <textarea
        className="ops-input"
        rows={3}
        value={draft}
        placeholder={placeholder}
        onChange={(e) => setDraft(e.target.value)}
        onBlur={commit}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) {
            e.preventDefault();
            commit();
          }
        }}
      />
    </label>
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
