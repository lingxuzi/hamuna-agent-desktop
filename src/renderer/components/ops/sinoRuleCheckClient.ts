// `sino-rule-check` 的接线：常驻任务，没有开关 —— 进入 sino 工作区就幂等 ensure。
//
// 为什么不跟着「自动复盘」开关走：规则回读管的是合规判据过不过期，与复盘任务
// 开不开无关；关掉自动复盘的人照样要按最新平台规范做内容。

import { ensureWorkspaceTask, type EnsureTaskResult } from './sinoTaskEnsure';
import { SINO_RULE_CHECK_SPEC } from './sinoDailyReview';

export async function syncSinoRuleCheckTask(workspacePath: string): Promise<EnsureTaskResult> {
  return ensureWorkspaceTask(SINO_RULE_CHECK_SPEC, workspacePath);
}
