// `sino-comment-scan` 的接线：开 → 建并启动（频率跟着旋钮走）；关 → 停。
//
// 与另外两条常驻任务同构，唯一多出来的是**频率会变**。用户把间隔从 24 改成 6
// 小时，这里负责把任务也改掉 —— 否则那个旋钮只是个装饰，采集还是按旧节奏跑，
// 而面板上看不出任何异常。

import type { OpsModelRef, OpsSettings } from '../../../shared/ops';
import { ensureWorkspaceTask, stopWorkspaceTaskByName, type EnsureTaskResult } from './sinoTaskEnsure';
import { SINO_COMMENT_SCAN_SPEC, commentScanSchedule } from './sinoDailyReview';

/**
 * 按「自动抓评论」开关与采集频率对齐这条任务。
 *
 * 只在 sino 工作区调用。`intervalHours` 同时决定触发间隔，所以开关真开着时
 * 每次都会比一次排期（相等才跳过，见 `scheduleMatches`）。
 */
export async function syncSinoCommentScanTask(
  workspacePath: string,
  settings: Pick<OpsSettings, 'autoFetchComments' | 'commentScan' | 'opsModel'>,
  /** 设置里选的是「跟当前对话相同」时，用它补全出实际要写的 provider/model。 */
  chatProvider: OpsModelRef | null,
): Promise<EnsureTaskResult | { action: 'disabled'; taskId: null }> {
  if (!settings.autoFetchComments) {
    await stopWorkspaceTaskByName(SINO_COMMENT_SCAN_SPEC.name, workspacePath);
    return { action: 'disabled', taskId: null };
  }
  // `opsModel` 为 null = 面板上「跟当前对话相同」。任务**不能**真的「跟当前对话」——
  // 定时任务跑在独立 session 里，没有当前对话可跟。所以要取会话默认 provider 写实。
  // 两个都取不到（没配默认）就不写覆盖，让任务沿用自己的缺省。
  const resolved = settings.opsModel ?? chatProvider;
  return ensureWorkspaceTask(
    {
      ...SINO_COMMENT_SCAN_SPEC,
      ...(resolved ? { providerId: resolved.providerId, model: resolved.model } : {}),
    },
    workspacePath,
    commentScanSchedule(settings.commentScan.intervalHours),
  );
}
