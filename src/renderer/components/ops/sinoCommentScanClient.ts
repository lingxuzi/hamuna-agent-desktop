// `sino-comment-scan` 的接线：开 → 建并启动（频率跟着旋钮走）；关 → 停。
//
// 与另外两条常驻任务同构，唯一多出来的是**频率会变**。用户把间隔从 24 改成 6
// 小时，这里负责把任务也改掉 —— 否则那个旋钮只是个装饰，采集还是按旧节奏跑，
// 而面板上看不出任何异常。

import type { OpsSettings } from '../../../shared/ops';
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
  settings: Pick<OpsSettings, 'autoFetchComments' | 'commentScan'>,
): Promise<EnsureTaskResult | { action: 'disabled'; taskId: null }> {
  if (!settings.autoFetchComments) {
    await stopWorkspaceTaskByName(SINO_COMMENT_SCAN_SPEC.name, workspacePath);
    return { action: 'disabled', taskId: null };
  }
  return ensureWorkspaceTask(
    SINO_COMMENT_SCAN_SPEC,
    workspacePath,
    commentScanSchedule(settings.commentScan.intervalHours),
  );
}
