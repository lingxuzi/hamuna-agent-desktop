import { describe, expect, it } from 'vitest';

import {
  SINO_AUTO_RUN_CRON,
  SINO_AUTO_RUN_PROMPT,
  SINO_AUTO_RUN_TASK_NAME,
  SINO_DAILY_REVIEW_CRON,
  SINO_DAILY_REVIEW_PROMPT,
  SINO_DAILY_REVIEW_TASK_NAME,
  SINO_RULE_CHECK_CRON,
  SINO_RULE_CHECK_PROMPT,
  SINO_RULE_CHECK_SPEC,
  SINO_RULE_CHECK_TASK_NAME,
  buildSinoDailyReviewConfig,
  findSinoDailyReviewTask,
} from './sinoDailyReview';
import { shouldStartExistingTask } from './sinoCronTasks';
import type { CronTask } from '@/types/cronTask';

function makeTask(overrides: Partial<CronTask> = {}): CronTask {
  return {
    id: 'task-1',
    workspacePath: '/w/sino',
    sessionId: 'cron-standalone-x',
    prompt: SINO_DAILY_REVIEW_PROMPT,
    intervalMinutes: 1440,
    endConditions: { aiCanExit: false },
    runMode: 'new_session',
    status: 'running',
    executionCount: 0,
    createdAt: '2026-12-05T10:00:00+08:00',
    notifyEnabled: true,
    ...overrides,
  };
}

describe('sino-daily-review 的判重与配置', () => {
  it('按 name 判重，不看别的任务', () => {
    const other = makeTask({ id: 'a', name: 'some-other-task' });
    expect(findSinoDailyReviewTask([other])).toBeUndefined();

    const ours = makeTask({ id: 'b', name: SINO_DAILY_REVIEW_TASK_NAME });
    expect(findSinoDailyReviewTask([other, ours])?.id).toBe('b');
  });

  it('没有 name 的任务不匹配 —— name 缺省时 Rust 取 prompt 第一行，不能靠它认任务', () => {
    const unnamed = makeTask({ id: 'c' });
    expect(findSinoDailyReviewTask([unnamed])).toBeUndefined();
  });

  it('时区必须显式给：Rust 在 tz 缺省时退回 UTC，10:00 会变成北京时间 18:00', () => {
    const config = buildSinoDailyReviewConfig({
      workspacePath: '/w/sino',
      sessionId: 'sess',
      timezone: 'Asia/Shanghai',
    });
    expect(config.schedule).toEqual({
      kind: 'cron',
      expr: SINO_DAILY_REVIEW_CRON,
      tz: 'Asia/Shanghai',
    });
  });

  it('配置形状：name 固定、不写 permissionMode（留空串哨兵给 runtime 最大值兜底）、aiCanExit=false', () => {
    const config = buildSinoDailyReviewConfig({
      workspacePath: '/w/sino',
      sessionId: 'sess',
      timezone: 'Asia/Shanghai',
    });
    expect(config.name).toBe(SINO_DAILY_REVIEW_TASK_NAME);
    expect(config.permissionMode).toBeUndefined();
    expect(config.endConditions.aiCanExit).toBe(false);
    expect(config.runMode).toBe('new_session');
    expect(config.intervalMinutes).toBe(1440);
  });

  it('提示词只指路，不抄正文 —— 抄进去就钉死一份副本', () => {
    expect(SINO_DAILY_REVIEW_PROMPT).toContain('ops-review/SKILL.md');
    expect(SINO_DAILY_REVIEW_PROMPT).toContain('每天做什么');
    // 正文里「最近三个 run」这类细节不该出现在 prompt 里。
    expect(SINO_DAILY_REVIEW_PROMPT).not.toContain('最近三个');
  });

  it('建过但从没跑起来的才补启动；跑过被停的不复活', () => {
    expect(shouldStartExistingTask(makeTask({ status: 'stopped', executionCount: 0 }))).toBe(true);
    expect(shouldStartExistingTask(makeTask({ status: 'running', executionCount: 3 }))).toBe(false);
    expect(shouldStartExistingTask(makeTask({ status: 'stopped', executionCount: 5 }))).toBe(false);
  });
});

describe('sino-auto-run 与复盘的时序', () => {
  it('自动运营排在复盘之后 —— 选题要读复盘刚沉淀的规则', () => {
    // 复盘 10:00，自动运营 10:30。反过来（或同一时刻）就等于用昨天的规则选题。
    expect(SINO_DAILY_REVIEW_CRON).toBe('0 10 * * *');
    expect(SINO_AUTO_RUN_CRON).toBe('30 10 * * *');
    const reviewMinute = Number(SINO_DAILY_REVIEW_CRON.split(' ')[0]);
    const autoMinute = Number(SINO_AUTO_RUN_CRON.split(' ')[0]);
    expect(autoMinute).toBeGreaterThan(reviewMinute);
  });

  it('自动运营的提示词指向 pipeline，不指向 review —— 复盘只由 sino-daily-review 跑', () => {
    expect(SINO_AUTO_RUN_PROMPT).toContain('ops-pipeline/SKILL.md');
    expect(SINO_AUTO_RUN_PROMPT).not.toContain('ops-review');
  });

  it('两条任务名字不同 —— 同名会被判重逻辑认成同一条', () => {
    expect(SINO_AUTO_RUN_TASK_NAME).not.toBe(SINO_DAILY_REVIEW_TASK_NAME);
  });
});

describe('sino-rule-check 平台规则回读', () => {
  it('每月 1 日 09:00 跑一次（约 30 天），名字与其它常驻任务不撞', () => {
    expect(SINO_RULE_CHECK_CRON).toBe('0 9 1 * *');
    expect(SINO_RULE_CHECK_TASK_NAME).toBe('sino-rule-check');
    expect(SINO_RULE_CHECK_TASK_NAME).not.toBe(SINO_DAILY_REVIEW_TASK_NAME);
    expect(SINO_RULE_CHECK_TASK_NAME).not.toBe(SINO_AUTO_RUN_TASK_NAME);
  });

  it('提示词只指路到 compliance-gate.md 的「规则来源回读」一节', () => {
    expect(SINO_RULE_CHECK_PROMPT).toContain('ops-produce/references/compliance-gate.md');
    expect(SINO_RULE_CHECK_PROMPT).toContain('规则来源回读');
    expect(SINO_RULE_CHECK_SPEC.prompt).toBe(SINO_RULE_CHECK_PROMPT);
  });
});
