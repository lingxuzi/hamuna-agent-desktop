// 冷启动向导：只做「登录账号」这一件只有人能做的事。
//
// **为什么只剩一步**：方向原话和物料以前也在向导里填，但那是 Agent 在对话里
// 逐条问就能收齐的东西 —— 塞进入向导等于让人预先填一张表，而 Agent 本来可以
// 一项一项问。向导只保留登录（接管原生浏览器，只有人能扫码），关掉向导后
// 自动发一条对话消息，让 Sino 接着引导方向与初始化必填项。

import { useCallback, useState } from 'react';
import { useTranslation } from 'react-i18next';

import type { SocialPlatformId } from '../../../shared/socialPlatforms';
import type { OpsState } from '../../../shared/ops';
import { OpsAccounts } from './OpsAccounts';
import { useToastOptional } from '@/components/Toast';

/* ── 步骤 ─────────────────────────────────────────── */

export const OPS_WIZARD_STEPS = ['login'] as const;

export type OpsWizardStep = (typeof OPS_WIZARD_STEPS)[number];

export const OPS_WIZARD_STEP_COUNT = OPS_WIZARD_STEPS.length;

export interface OpsWizardProps {
  workspace: string;
  /** 台账快照。面板是唯一读它的地方（`useOpsState`），向导不自己再读一遍。 */
  state: OpsState;
  step: OpsWizardStep;
  /** 点「去登录」：父组件切到浏览器接管。 */
  onLogin: (platform: SocialPlatformId) => void;
  /**
   * 把活交给 Agent。
   *
   * **派工之后面板就关了**：Agent 的提问卡在对话区，而运营台是浮在对话区上的
   * —— 面板盖着，用户看不见问题就答不了。
   */
  onSendToAgent: (text: string) => void;
  /** 确认关闭向导：父组件记下「这个工作区引导过了」，下次冷启动不再自动弹。 */
  onDone: () => void;
  /**
   * 「以后再说」：父组件记下标记并关掉面板。
   *
   * 这是冷启动向导唯一的逃生阀 —— 一个还没开始经营的工作区不该在每次进
   * 对话时都弹一次向导。
   */
  onDefer: () => void;
}

export default function OpsWizard({
  workspace,
  state,
  step,
  onLogin,
  onSendToAgent,
  onDone,
  onDefer,
}: OpsWizardProps) {
  const { t } = useTranslation('chat');
  const toast = useToastOptional();
  /** 防止连点两下「完成」= 派两次工（两遍提问、两遍找对标）。 */
  const [dispatching, setDispatching] = useState(false);

  const finish = useCallback(() => {
    if (dispatching) return;
    setDispatching(true);
    onSendToAgent(t('ops.wizard.dispatch.afterLogin'));
    toast?.success(t('ops.wizard.dispatched'));
    onDone();
  }, [dispatching, onSendToAgent, onDone, toast, t]);

  return (
    <div className="ops-wiz">
      <div className="ops-wiz-head">
        <h2>{t(`ops.wizard.step.${step}`)}</h2>
        <p>{t(`ops.wizard.hint.${step}`)}</p>
      </div>

      <OpsAccounts workspace={workspace} accounts={state.accounts} onLogin={onLogin} />

      <div className="ops-wiz-foot">
        {/* 逃生阀放在最左边：它不是导航的一步，是「我现在不想走这条路」。 */}
        <button type="button" className="ops-act" onClick={onDefer}>
          {t('ops.wizard.defer')}
        </button>
        <span className="ops-sp" />
        <button type="button" className="ops-act solid" disabled={dispatching} onClick={finish}>
          {t('ops.wizard.finish')}
        </button>
      </div>
    </div>
  );
}
