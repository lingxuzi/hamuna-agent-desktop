// sino 工作区的两条常驻定时任务：`sino-daily-review`（复盘）与
// `sino-auto-run`（自动运营）。
//
// 两条任务的**形状完全一样**：按 name 判重、时区显式给、建了必须启动、
// 建过没跑起来的补启动、跑过被停的不复活。差别只在名字 / cron / 提示词。
// 所以这里只写一份骨架，各自的名字与内容由 `SinoTaskSpec` 提供。
//
// 为什么不各写一份：这两条任务都曾因为「创建时机没接上」而从未真正跑起来
// （复盘那条 G18 残留 #2 的真实成因）。两套各自演化的 ensure 逻辑，
// 下次修一个漏一个。

import type { CronSchedule, CronTask, CronTaskConfig } from '@/types/cronTask';

/** 一条常驻任务的静态描述。可以安全地写在模块顶层被多次读。 */
export interface SinoTaskSpec {
  /** 判重用的唯一键。Rust 的 `cron add` 不按名字去重，判重只能自己按 name 过滤。 */
  name: string;
  /** 标准 cron 表达式。 */
  cron: string;
  /**
   * 这条任务自己的 provider（`opsModel`）。**只给确实需要单独模型的用**：
   * 判线索要一个便宜、快的分类模型，跟会话用的那家可能不是同一个。
   * 缺省（不填）= 跟工作区的 Agent 走。
   */
  providerId?: string;
  /** 与 `providerId` 成对。 */
  model?: string;
  /** 只指路不抄正文：正文留在 SKILL.md，模板升级时跟着同步。 */
  prompt: string;
}

/** 判断「这条任务是不是我们的」——只认 name。 */
export function findTaskByName(tasks: CronTask[], name: string): CronTask | undefined {
  return tasks.find((task) => task.name === name);
}

/**
 * 时区解析。
 *
 * `src/renderer/utils/timezone-init.ts` 把 `Intl.DateTimeFormat` 代理成了恒
 * `Asia/Shanghai`，所以这里拿到的就是应用统一时区，而不是宿主 OS 的。
 * **必须显式传**：Rust 的 `next_cron_fire_time` 在 tz 为空时退回 `Utc::now()`，
 * `0 10 * * *` 会变成北京时间 18:00 跑。
 */
export function resolveCronTimezone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone;
}

export interface BuildTaskConfigInput {
  workspacePath: string;
  sessionId: string;
  timezone?: string;
  /**
   * 覆盖 spec 的固定 cron。
   *
   * 复盘 / 自动运营的时刻是常量，写进 spec 就够；评论采集的频率是用户在设置里
   * 拨的旋钮（1–168 小时），表达不成 cron 表达式 —— `Every` 才是它本来的形状。
   */
  schedule?: CronSchedule;
}

export function buildTaskConfig(spec: SinoTaskSpec, input: BuildTaskConfigInput): CronTaskConfig {
  const schedule: CronSchedule = input.schedule ?? {
    kind: 'cron',
    expr: spec.cron,
    tz: input.timezone ?? resolveCronTimezone(),
  };
  return {
    workspacePath: input.workspacePath,
    sessionId: input.sessionId,
    prompt: spec.prompt,
    // `Every` 走 intervalMinutes，cron 走表达式；两者同时给时 Rust 以
    // `schedule` 为准（`manager.rs::task_input_from_cron_config`），但读回来
    // 的 `intervalMinutes` 来自 task.interval_minutes —— 对不上会让
    // `scheduleMatches` 永远判不等，每次挂载都 stop→update→start 一次。
    intervalMinutes: schedule.kind === 'every' ? schedule.minutes : 1440,
    endConditions: { aiCanExit: false },
    runMode: 'new_session',
    notifyEnabled: true,
    // `permissionMode` 故意不传：空串哨兵让执行时走 `resolveCronPermissionMode`
    // 的「取该 runtime 的最大权限」兜底。写死一个档位会让无人值守任务在
    // 需要写文件的步骤上被自己的权限挡住。
    schedule,
    name: spec.name,
    // 空串 = 跟 Agent 走。只在 spec 真的点名了模型时才写 —— 写 `undefined`
    // 和不写等价，但显式区分让读代码的人知道这是有意的缺省。
    ...(spec.providerId && spec.model ? { providerId: spec.providerId, model: spec.model } : {}),
  };
}

/**
 * 现有任务的排期是不是就和想要的一致。
 *
 * 只比「何时触发」，不比 `startAt` —— 那是首次触发时刻，Rust 在建任务时补，
 * 用户改频率不该被它判成不等，否则每挂载一次就重启一次任务。
 */
export function scheduleMatches(current: CronSchedule | undefined, desired: CronSchedule): boolean {
  if (!current || current.kind !== desired.kind) return false;
  if (current.kind === 'every' && desired.kind === 'every') {
    return current.minutes === desired.minutes;
  }
  if (current.kind === 'cron' && desired.kind === 'cron') {
    return current.expr.trim() === desired.expr.trim();
  }
  if (current.kind === 'at' && desired.kind === 'at') {
    return current.at === desired.at;
  }
  return current.kind === 'loop' && desired.kind === 'loop';
}

/**
 * 已经存在的那条要不要补启动。
 *
 * 只有「建过但从没跑起来」才补 —— 上次 start 失败、或者建完进程就退了。
 * 跑过再被停的是**显式意图**（用户手动停、或结束条件触发），复活它等于
 * 无视那个决定。
 */
export function shouldStartExistingTask(task: CronTask): boolean {
  return task.status !== 'running' && (task.executionCount ?? 0) === 0;
}
