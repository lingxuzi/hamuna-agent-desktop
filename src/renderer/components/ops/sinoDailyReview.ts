// sino 工作区的常驻定时任务的名字 / 时刻 / 提示词。
//
// 骨架（判重、时区、建了就启动）在 `sinoCronTasks.ts`，接线在 `sinoTaskEnsure.ts`。
// 这里只有「这几条任务分别是什么」。

import type { CronSchedule, CronTask, CronTaskConfig } from '@/types/cronTask';
import { findTaskByName, buildTaskConfig, type SinoTaskSpec } from './sinoCronTasks';

/** 每日复盘。App 自动建，Agent 只核对不重建。 */
export const SINO_DAILY_REVIEW_TASK_NAME = 'sino-daily-review';
export const SINO_DAILY_REVIEW_CRON = '0 10 * * *';
export const SINO_DAILY_REVIEW_PROMPT =
  '读 .claude/skills/ops-review/SKILL.md 的「每天做什么」一节，按它执行。';

export const SINO_DAILY_REVIEW_SPEC: SinoTaskSpec = {
  name: SINO_DAILY_REVIEW_TASK_NAME,
  cron: SINO_DAILY_REVIEW_CRON,
  prompt: SINO_DAILY_REVIEW_PROMPT,
};

/**
 * 自动运营。只在「自动运营」开关打开时才应该存在（`config.ops.autoRun`）。
 *
 * 排在复盘后 30 分钟：pipeline 的选题段要读复盘刚沉淀的 `rules`，
 * 同日同批数据先采后做。两条任务本身**不互相包含** —— 这条不跑复盘，
 * 复盘也不跑 pipeline；重复采集会把 `reviews` 灌成噪声。
 */
export const SINO_AUTO_RUN_TASK_NAME = 'sino-auto-run';
export const SINO_AUTO_RUN_CRON = '30 10 * * *';
export const SINO_AUTO_RUN_PROMPT =
  '读 .claude/skills/ops-pipeline/SKILL.md 的「无人值守完整一轮」一节，按它执行。';

export const SINO_AUTO_RUN_SPEC: SinoTaskSpec = {
  name: SINO_AUTO_RUN_TASK_NAME,
  cron: SINO_AUTO_RUN_CRON,
  prompt: SINO_AUTO_RUN_PROMPT,
};

/**
 * 评论采集。只在「自动抓评论」打开且频率 > 0 时存在。
 *
 * 与上面两条不同，它的触发时刻**不是常量** —— 用户可以在设置里把间隔拨到 1–168
 * 小时。所以这里的 `cron` 只是 24 小时的缺省，真正的排期由调用方按
 * `commentScan.intervalHours` 传 `{kind:'every'}` 覆盖（见 `sinoTaskEnsure`）。
 */
export const SINO_COMMENT_SCAN_TASK_NAME = 'sino-comment-scan';
export const SINO_COMMENT_SCAN_CRON = '0 11 * * *';
export const SINO_COMMENT_SCAN_PROMPT =
  '读 .claude/skills/ops-review/SKILL.md 的「自动抓评论」一节，按它执行。';

/**
 * 评论采集任务的规格。`opsModel` 不是常量 —— 它在设置里选，所以这里只建一个
 * **基线**（不带 provider），由 `syncSinoCommentScanTask` 每次对齐时把当前的
 * `providerId/model` 写进去。换了模型，下一次对齐就跟着换。
 */
export const SINO_COMMENT_SCAN_SPEC: SinoTaskSpec = {
  name: SINO_COMMENT_SCAN_TASK_NAME,
  cron: SINO_COMMENT_SCAN_CRON,
  prompt: SINO_COMMENT_SCAN_PROMPT,
};

/** 用户旋钮的小时数 → 排期。间隔由设置定，`every` 是它本来的形状。 */
export function commentScanSchedule(intervalHours: number): CronSchedule {
  return { kind: 'every', minutes: Math.max(1, Math.round(intervalHours)) * 60 };
}

/**
 * 平台规则回读。无开关、常驻：合规规则是动态文档，来源表超过 30 天就该重核一次。
 *
 * 每月 1 日 09:00（约 30 天）跑一次，prompt 指向 `compliance-gate.md` 的
 * 「规则来源回读」一节 —— 正文留在文档里，模板升级时跟着同步。
 */
export const SINO_RULE_CHECK_TASK_NAME = 'sino-rule-check';
export const SINO_RULE_CHECK_CRON = '0 9 1 * *';
export const SINO_RULE_CHECK_PROMPT =
  '读 .claude/skills/ops-produce/references/compliance-gate.md 的「规则来源回读」一节，按它执行。';

export const SINO_RULE_CHECK_SPEC: SinoTaskSpec = {
  name: SINO_RULE_CHECK_TASK_NAME,
  cron: SINO_RULE_CHECK_CRON,
  prompt: SINO_RULE_CHECK_PROMPT,
};

/** 保留给既有调用方与测试的薄包装。 */
export function findSinoDailyReviewTask(tasks: CronTask[]): CronTask | undefined {
  return findTaskByName(tasks, SINO_DAILY_REVIEW_TASK_NAME);
}

export function buildSinoDailyReviewConfig(input: {
  workspacePath: string;
  sessionId: string;
  timezone?: string;
}): CronTaskConfig {
  return buildTaskConfig(SINO_DAILY_REVIEW_SPEC, input);
}
