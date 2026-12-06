// `sino-auto-run` 的接线：开关打开 → 建并启动；开关关掉 → 停。
//
// **不是幂等 ensure 一个方向就完事**：开关是双向的。只做「打开就建」，
// 用户关掉之后那条任务还在跑 —— 一个已经撤销的授权继续每天发布内容，
// 这是这类开关最坏的一种失效方式。

import type { OpsSettings } from '../../../shared/ops';
import { ensureWorkspaceTask, stopWorkspaceTaskByName, type EnsureTaskResult } from './sinoTaskEnsure';
import { SINO_AUTO_RUN_SPEC } from './sinoDailyReview';

/**
 * 按开关状态对齐这个工作区的自动运营任务。
 *
 * 只在 sino 工作区调用。返回 `'disabled'` 表示这次调用把任务停了（或本来就没有）。
 */
export async function syncSinoAutoRunTask(
  workspacePath: string,
  settings: Pick<OpsSettings, 'autoRun'>,
): Promise<EnsureTaskResult | { action: 'disabled'; taskId: null }> {
  if (!settings.autoRun) {
    await stopWorkspaceTaskByName(SINO_AUTO_RUN_SPEC.name, workspacePath);
    return { action: 'disabled', taskId: null };
  }
  return ensureWorkspaceTask(SINO_AUTO_RUN_SPEC, workspacePath);
}
