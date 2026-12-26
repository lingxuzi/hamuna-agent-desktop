import { describe, expect, it } from 'vitest';
import {
  shouldRetryPrewarmWhileActive,
  shouldSchedulePrewarmAfterConfigUpdate,
} from './prewarm-schedule-policy';

describe('shouldSchedulePrewarmAfterConfigUpdate', () => {
  it('schedules when the config actually changed', () => {
    expect(shouldSchedulePrewarmAfterConfigUpdate({
      changed: true, applied: true, hasQuerySession: true,
    })).toBe(true);
  });

  it('schedules the first pre-warm even for an unchanged push', () => {
    expect(shouldSchedulePrewarmAfterConfigUpdate({
      changed: false, applied: true, hasQuerySession: false,
    })).toBe(true);
  });

  it('ignores identical pushes against a live session', () => {
    expect(shouldSchedulePrewarmAfterConfigUpdate({
      changed: false, applied: true, hasQuerySession: true,
    })).toBe(false);
  });

  it('never schedules when snapshot authority rejected the update', () => {
    expect(shouldSchedulePrewarmAfterConfigUpdate({
      changed: true, applied: false, hasQuerySession: true,
    })).toBe(false);
    expect(shouldSchedulePrewarmAfterConfigUpdate({
      changed: false, applied: false, hasQuerySession: false,
    })).toBe(false);
  });
});

describe('shouldRetryPrewarmWhileActive', () => {
  it('stops on a settled live session (the 500ms loop regression)', () => {
    expect(shouldRetryPrewarmWhileActive({
      abortRequested: false, preWarming: false, sdkControlReady: true,
    })).toBe(false);
  });

  it('retries while an abort/cleanup is in flight', () => {
    expect(shouldRetryPrewarmWhileActive({
      abortRequested: true, preWarming: false, sdkControlReady: true,
    })).toBe(true);
  });

  it('retries while pre-warm or startup is still in progress', () => {
    expect(shouldRetryPrewarmWhileActive({
      abortRequested: false, preWarming: true, sdkControlReady: false,
    })).toBe(true);
    expect(shouldRetryPrewarmWhileActive({
      abortRequested: false, preWarming: false, sdkControlReady: false,
    })).toBe(true);
  });
});
