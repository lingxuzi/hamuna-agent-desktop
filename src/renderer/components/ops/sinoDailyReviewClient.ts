// `sino-daily-review` 的接线。判重 / 配置 / 启动逻辑在 `sinoTaskEnsure.ts`，
// 这里只剩「哪个 spec」。
//
// **双向**：自动复盘默认开，但用户可以关。只做「开就建」的话，用户关掉之后
// 那条任务还在每天跑 —— 一个已经关掉的开关继续产生动作，与 `sino-auto-run`
// 是同一个坏失效。所以这里和它同构：开 → 幂等 ensure；关 → 停。

import type { OpsSettings } from '../../../shared/ops';
import { ensureWorkspaceTask, stopWorkspaceTaskByName, type EnsureTaskResult } from './sinoTaskEnsure';
import { SINO_DAILY_REVIEW_SPEC } from './sinoDailyReview';

export type EnsureSinoDailyReviewResult = EnsureTaskResult;

/**
 * 按「自动复盘」开关对齐这个工作区的复盘任务。
 *
 * 幂等：已有且正常运行 → `present`。抛错而不是静默吞掉：调用方需要决定
 * 要不要告诉用户 —— 任务不存在时复盘永远不会跑，而这件事没有其他地方
 * 会暴露出来。
 */
export async function syncSinoDailyReviewTask(
  workspacePath: string,
  settings: Pick<OpsSettings, 'autoReview'>,
): Promise<EnsureTaskResult | { action: 'disabled'; taskId: null }> {
  if (!settings.autoReview) {
    await stopWorkspaceTaskByName(SINO_DAILY_REVIEW_SPEC.name, workspacePath);
    return { action: 'disabled', taskId: null };
  }
  return ensureWorkspaceTask(SINO_DAILY_REVIEW_SPEC, workspacePath);
}
