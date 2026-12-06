// 常驻任务规格 + 幂等 ensure 的唯一实现。两条任务共用（见 `sinoCronTasks.ts` 的文件头）。

import {
  createCronTask,
  getWorkspaceCronTasks,
  startCronTask,
  stopCronTask,
  updateCronTaskFields,
} from '@/api/cronTaskClient';
import {
  buildTaskConfig,
  findTaskByName,
  scheduleMatches,
  shouldStartExistingTask,
  type SinoTaskSpec,
} from './sinoCronTasks';
import type { CronSchedule } from '@/types/cronTask';

export type EnsureTaskResult =
  | { action: 'created'; taskId: string }
  | { action: 'started'; taskId: string }
  | { action: 'updated'; taskId: string }
  | { action: 'present'; taskId: string };

/**
 * 保证这个工作区里有且只有一条 `spec.name` 的任务。
 *
 * 幂等：已有且正常运行 → `present`，什么都不做。调用方可以随便重复调
 * （每次 Tab 切回来都会调一次），不会建出第二条。
 *
 * `schedule` 给了就同时对齐频率 —— 用户把评论采集从 24 小时改成 6 小时，
 * 只改设置不碰任务的话，那个旋钮就是个装饰。判定用 `scheduleMatches`：
 * 不等才 update，相等一个 IPC 都不打。
 *
 * 抛错而不是静默吞掉：调用方需要决定要不要告诉用户。任务不存在时
 * 那条定时流程永远不会跑，而这件事本身没有任何其他地方会暴露出来。
 */
export async function ensureWorkspaceTask(
  spec: SinoTaskSpec,
  workspacePath: string,
  schedule?: CronSchedule,
): Promise<EnsureTaskResult> {
  const tasks = await getWorkspaceCronTasks(workspacePath);
  const existing = findTaskByName(tasks, spec.name);

  if (existing) {
    if (schedule && !scheduleMatches(existing.schedule, schedule)) {
      // Rust 侧自会处理「跑着就先停再起」，这里不再手工 start。
      const updated = await updateCronTaskFields(existing.id, { schedule });
      return { action: 'updated', taskId: updated.id };
    }
    if (!shouldStartExistingTask(existing)) {
      return { action: 'present', taskId: existing.id };
    }
    // 建过但从没跑起来（上次 start 失败 / 建完就崩了）。再启动一次。
    const started = await startCronTask(existing.id);
    return { action: 'started', taskId: started.id };
  }

  const task = await createCronTask(
    buildTaskConfig(spec, {
      workspacePath,
      sessionId: `cron-standalone-${crypto.randomUUID()}`,
      schedule,
    }),
  );
  // `cmd_create_cron_task` 只写 store，不启动调度。漏了这一步，任务永远不会触发。
  await startCronTask(task.id);
  return { action: 'created', taskId: task.id };
}

/** 按名字停掉一条任务。开关关掉时用；任务不存在视为已停。 */
export async function stopWorkspaceTaskByName(
  name: string,
  workspacePath: string,
): Promise<void> {
  const tasks = await getWorkspaceCronTasks(workspacePath);
  const existing = findTaskByName(tasks, name);
  if (!existing || existing.status !== 'running') return;
  await stopCronTask(existing.id, 'auto-run disabled');
}
