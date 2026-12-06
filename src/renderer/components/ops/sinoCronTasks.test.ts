import { describe, expect, it } from 'vitest';

import {
  buildTaskConfig,
  findTaskByName,
  scheduleMatches,
  shouldStartExistingTask,
  type SinoTaskSpec,
} from './sinoCronTasks';
import type { CronTask } from '@/types/cronTask';

const SPEC: SinoTaskSpec = {
  name: 'sino-test-task',
  cron: '0 10 * * *',
  prompt: '读 .claude/skills/ops-review/SKILL.md 的「每天做什么」一节，按它执行。',
};

function makeTask(overrides: Partial<CronTask> = {}): CronTask {
  return {
    id: 'task-1',
    workspacePath: '/w/sino',
    sessionId: 'cron-standalone-x',
    prompt: SPEC.prompt,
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

describe('常驻任务的骨架', () => {
  it('按 name 判重，不看别的任务', () => {
    const other = makeTask({ id: 'a', name: 'some-other-task' });
    expect(findTaskByName([other], SPEC.name)).toBeUndefined();

    const ours = makeTask({ id: 'b', name: SPEC.name });
    expect(findTaskByName([other, ours], SPEC.name)?.id).toBe('b');
  });

  it('没有 name 的任务不匹配 —— name 缺省时 Rust 取 prompt 第一行，不能靠它认任务', () => {
    expect(findTaskByName([makeTask({ id: 'c' })], SPEC.name)).toBeUndefined();
  });

  it('时区必须显式给：Rust 在 tz 缺省时退回 UTC，10:00 会变成北京时间 18:00', () => {
    const config = buildTaskConfig(SPEC, {
      workspacePath: '/w/sino',
      sessionId: 'sess',
      timezone: 'Asia/Shanghai',
    });
    expect(config.schedule).toEqual({ kind: 'cron', expr: SPEC.cron, tz: 'Asia/Shanghai' });
  });

  it('调用方没给时区时从 Intl 取，不留空', () => {
    const config = buildTaskConfig(SPEC, { workspacePath: '/w/sino', sessionId: 'sess' });
    const schedule = config.schedule;
    expect(schedule?.kind).toBe('cron');
    if (schedule?.kind === 'cron') {
      expect(schedule.tz).toBeTruthy();
    }
  });

  it('配置形状：name 跟着 spec、不写 permissionMode（留空串哨兵给 runtime 最大值兜底）、aiCanExit=false', () => {
    const config = buildTaskConfig(SPEC, {
      workspacePath: '/w/sino',
      sessionId: 'sess',
      timezone: 'Asia/Shanghai',
    });
    expect(config.name).toBe(SPEC.name);
    expect(config.prompt).toBe(SPEC.prompt);
    expect(config.permissionMode).toBeUndefined();
    expect(config.model).toBeUndefined();
    expect(config.providerId).toBeUndefined();
    expect(config.runtime).toBeUndefined();
    expect(config.endConditions.aiCanExit).toBe(false);
    expect(config.runMode).toBe('new_session');
    expect(config.intervalMinutes).toBe(1440);
  });

  it('调用方给了 every 排期时整条覆盖，且 intervalMinutes 跟着它走', () => {
    // `Every` 走 interval_minutes、cron 走表达式。两者不一致时 Rust 读回来的
    // `intervalMinutes` 会让 `scheduleMatches` 永远判不等 → 每次挂载都重启任务。
    const config = buildTaskConfig(SPEC, {
      workspacePath: '/w/sino',
      sessionId: 'sess',
      schedule: { kind: 'every', minutes: 360 },
    });
    expect(config.schedule).toEqual({ kind: 'every', minutes: 360 });
    expect(config.intervalMinutes).toBe(360);
  });

  it('排期相同才算「不用动」：只比触发节奏，不比 startAt', () => {
    expect(
      scheduleMatches({ kind: 'every', minutes: 360 }, { kind: 'every', minutes: 360 }),
    ).toBe(true);
    expect(
      scheduleMatches({ kind: 'every', minutes: 360 }, { kind: 'every', minutes: 720 }),
    ).toBe(false);
    expect(
      scheduleMatches({ kind: 'cron', expr: '0 10 * * *', tz: 'Asia/Shanghai' }, {
        kind: 'cron',
        expr: '0 10 * * *',
        tz: 'UTC',
      }),
    ).toBe(true);
    // 形状不同一律不等 —— 从 every 换成 cron 必须真的改任务。
    expect(
      scheduleMatches({ kind: 'every', minutes: 1440 }, { kind: 'cron', expr: '0 10 * * *' }),
    ).toBe(false);
    // 从没排过（老任务没有 schedule 字段）也算不等。
    expect(scheduleMatches(undefined, { kind: 'every', minutes: 60 })).toBe(false);
  });

  it('建过但从没跑起来的才补启动；跑过被停的不复活', () => {
    // 上次 start 失败：status 已停、一次没跑过 → 补启动。
    expect(shouldStartExistingTask(makeTask({ status: 'stopped', executionCount: 0 }))).toBe(true);
    // 正常运行 → 不动。
    expect(shouldStartExistingTask(makeTask({ status: 'running', executionCount: 3 }))).toBe(false);
    // 用户手动停的 / 结束条件停的 → 那是显式意图，不复活。
    expect(shouldStartExistingTask(makeTask({ status: 'stopped', executionCount: 5 }))).toBe(false);
  });
});
