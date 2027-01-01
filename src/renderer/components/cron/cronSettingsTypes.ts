// Leaf contract + shared presets for the cron settings modal. Kept free of
// component/hook imports so Chat and the Launcher can reference /goal's preset
// without pulling the whole modal into their startup chunks.
import type { CronDelivery, CronEndConditions, CronRunMode, CronTaskConfig, ScheduledTaskKind } from '@/types/cronTask';

/** Execution target: current chat session or new standalone task */
export type ExecutionTarget = 'current_session' | 'new_task';

/** Extended config returned by onConfirm — includes executionTarget and schedule */
export type CronSettingsResult = Omit<CronTaskConfig, 'workspacePath' | 'sessionId' | 'tabId'> & {
  taskKind: ScheduledTaskKind;
  executionTarget: ExecutionTarget;
};

export type CronInitialConfig = {
  taskKind: ScheduledTaskKind;
  prompt: string;
  intervalMinutes: number;
  endConditions: CronEndConditions;
  runMode: CronRunMode;
  notifyEnabled: boolean;
  schedule?: import('@/types/cronTask').CronSchedule;
  executionTarget?: ExecutionTarget;
  delivery?: CronDelivery;
};

/** Shared preset for the /goal client action in Chat and Launcher.
 *  The objective is entered in the composer after this modal is confirmed. */
export const GOAL_SLASH_PRESET: CronInitialConfig = {
  taskKind: 'goal',
  prompt: '',
  intervalMinutes: 30,
  endConditions: { aiCanExit: true },
  runMode: 'single_session',
  notifyEnabled: true,
  schedule: { kind: 'loop' },
  executionTarget: 'current_session',
};
