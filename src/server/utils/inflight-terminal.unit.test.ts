import { describe, it, expect } from 'vitest';
import {
  decideCommandLifecycleAction,
  decideInFlightActionOnResult,
  decideInFlightCancelSettlement,
  shouldSurfaceInFlightAtAssistantTurnStart,
  shouldDropInFlightAfterLateInterruptReceipt,
  terminalEventMatchesInFlight,
} from './inflight-terminal';

describe('decideInFlightActionOnResult (issue #289 — force-send must surface, not drop)', () => {
  it('FORCE-send (the bug): interrupting + forced + has meta → surface (show the bubble)', () => {
    // This is the regression for #289: force was dropping the in-flight item even though
    // the SDK processes it. It MUST surface now.
    expect(decideInFlightActionOnResult({ isInterrupting: true, forced: true, hasMeta: true })).toBe('surface');
  });

  it('plain STOP: preserve when the SDK receipt lists the queued uuid as a survivor', () => {
    // The receipt is authoritative — this message WILL run, so dropping it deletes
    // a message the runtime is about to answer. That is the "mid-turn message
    // vanishes on Stop" bug.
    expect(decideInFlightActionOnResult({
      isInterrupting: true, forced: false, hasMeta: true, survivedInterrupt: true,
    })).toBe('await-replay');
  });

  it('plain STOP: preserve when the CLI sent no receipt at all (older SDK)', () => {
    // Stop owns only the current turn; it must not invent a cancellation the
    // runtime never reported.
    expect(decideInFlightActionOnResult({
      isInterrupting: true, forced: false, hasMeta: true, survivedInterrupt: null,
    })).toBe('await-replay');
  });

  it('plain STOP: drop only when the receipt explicitly omits this uuid', () => {
    expect(decideInFlightActionOnResult({
      isInterrupting: true, forced: false, hasMeta: true, survivedInterrupt: false,
    })).toBe('drop');
  });

  it('plain STOP with no receipt argument at all still preserves (fail-safe)', () => {
    expect(decideInFlightActionOnResult({ isInterrupting: true, forced: false, hasMeta: true }))
      .toBe('await-replay');
  });

  it('natural completion: not interrupting + has meta → await replay (no false queue:started)', () => {
    expect(decideInFlightActionOnResult({ isInterrupting: false, forced: false, hasMeta: true })).toBe('await-replay');
  });

  it('force but no meta (cannot build a bubble) → noop (defensive)', () => {
    expect(decideInFlightActionOnResult({ isInterrupting: true, forced: true, hasMeta: false })).toBe('noop');
  });

  it('natural completion but no meta → await replay', () => {
    expect(decideInFlightActionOnResult({ isInterrupting: false, forced: false, hasMeta: false })).toBe('await-replay');
  });

  it('forced wins over the stop drop even if both flags are set (force is the explicit intent)', () => {
    // forced=true must NOT be dropped by the `isInterrupting && !forced` stop rule.
    expect(decideInFlightActionOnResult({ isInterrupting: true, forced: true, hasMeta: true })).not.toBe('drop');
  });
});

describe('decideInFlightCancelSettlement', () => {
  it('SDK cancelled=true is the only path that clears local in-flight state and removes the queue pill', () => {
    expect(decideInFlightCancelSettlement('cancelled')).toEqual({
      cancelled: true,
      removePendingRequest: true,
      clearSlot: true,
      broadcastCancelled: true,
      promoteNext: true,
    });
  });

  it.each(['not-cancelled', 'unavailable', 'error'] as const)(
    'SDK %s keeps the in-flight item waiting for replay or assistant-start confirmation',
    (result) => {
      expect(decideInFlightCancelSettlement(result)).toEqual({
        cancelled: false,
        removePendingRequest: false,
        clearSlot: false,
        broadcastCancelled: false,
        promoteNext: false,
      });
    },
  );
});

describe('terminalEventMatchesInFlight', () => {
  it('does not apply an interrupt terminal event to a newly promoted in-flight item', () => {
    expect(terminalEventMatchesInFlight({
      currentQueueId: 'queue-b',
      isInterrupting: true,
      interruptTargetQueueId: 'queue-a',
    })).toBe(false);
  });

  it('applies an interrupt terminal event to the item that was in-flight when interrupt started', () => {
    expect(terminalEventMatchesInFlight({
      currentQueueId: 'queue-a',
      isInterrupting: true,
      interruptTargetQueueId: 'queue-a',
    })).toBe(true);
  });

  it('applies non-interrupt terminal events to the current in-flight item', () => {
    expect(terminalEventMatchesInFlight({
      currentQueueId: 'queue-a',
      isInterrupting: false,
      interruptTargetQueueId: null,
    })).toBe(true);
  });
});

describe('shouldDropInFlightAfterLateInterruptReceipt', () => {
  const base = {
    postInterruptOutcome: 'result-claimed' as const,
    interruptTargetQueueId: 'queue-a',
    currentQueueId: 'queue-a',
    stillQueued: new Set<string>(),
  };

  it('drops a preserved pill when the late receipt excludes that exact uuid', () => {
    // Preserving while the receipt is unknown is only safe if the late receipt can
    // still retract it — otherwise a genuinely cancelled message strands forever.
    expect(shouldDropInFlightAfterLateInterruptReceipt(base)).toBe(true);
  });

  it('keeps the pill when the receipt lists the uuid as a survivor', () => {
    expect(shouldDropInFlightAfterLateInterruptReceipt({
      ...base, stillQueued: new Set(['queue-a']),
    })).toBe(false);
  });

  it('never touches an item that is not the interrupt target', () => {
    expect(shouldDropInFlightAfterLateInterruptReceipt({ ...base, currentQueueId: 'queue-b' })).toBe(false);
  });

  it('only reconciles once the result already claimed the terminal', () => {
    expect(shouldDropInFlightAfterLateInterruptReceipt({
      ...base, postInterruptOutcome: null,
    })).toBe(false);
    expect(shouldDropInFlightAfterLateInterruptReceipt({
      ...base, postInterruptOutcome: 'session-ended',
    })).toBe(false);
  });
});

describe('stop-means-stop vs force-send', () => {
  it('never cancels the item a force-send targeted — that one must run', () => {
    // The interrupt receipt may list it as a survivor; that is exactly what
    // force-send wants. Cancellation is only for a plain Stop.
    expect(decideInFlightActionOnResult({
      isInterrupting: true, forced: true, hasMeta: true, survivedInterrupt: true,
    })).toBe('surface');
  });

  it('a plain Stop preserves until the explicit cancel confirms, then drops', () => {
    // Step 1: receipt lists the uuid → the SDK kept it, so do not invent a drop.
    expect(decideInFlightActionOnResult({
      isInterrupting: true, forced: false, hasMeta: true, survivedInterrupt: true,
    })).toBe('await-replay');
    // Step 2: the follow-up cancel_async_message confirms → the item is dead and
    // the pill must go.
    expect(decideInFlightCancelSettlement('cancelled')).toMatchObject({
      clearSlot: true, broadcastCancelled: true, promoteNext: true,
    });
  });

  it('leaves the pill alone when the cancel was refused or unavailable', () => {
    for (const result of ['not-cancelled', 'unavailable', 'error'] as const) {
      expect(decideInFlightCancelSettlement(result).broadcastCancelled).toBe(false);
    }
  });
});

describe('shouldSurfaceInFlightAtAssistantTurnStart (awaiting-ack slot rescue)', () => {
  const base = { awaitingAckQueueId: 'q1', inFlightQueueId: 'q1' };

  it('CLI started a fresh turn autonomously (not streaming, assistant msg reused) → surface', () => {
    expect(shouldSurfaceInFlightAtAssistantTurnStart({
      ...base, isStreaming: false, hasAssistantMessage: true,
    })).toBe(true);
  });

  it('admission race: generator set streaming=true before the previous result landed, no assistant yet → surface', () => {
    // The bug: the old guard `if (isStreamingMessage) return;` bailed here, the
    // awaiting-ack slot leaked, and every later steering message deadlocked.
    expect(shouldSurfaceInFlightAtAssistantTurnStart({
      ...base, isStreaming: true, hasAssistantMessage: false,
    })).toBe(true);
  });

  it('mid-turn: streaming with an assistant message already present → do not surface', () => {
    expect(shouldSurfaceInFlightAtAssistantTurnStart({
      ...base, isStreaming: true, hasAssistantMessage: true,
    })).toBe(false);
  });

  it('no awaiting-ack for the current slot → never surfaces', () => {
    expect(shouldSurfaceInFlightAtAssistantTurnStart({
      isStreaming: false, hasAssistantMessage: false,
      awaitingAckQueueId: null, inFlightQueueId: 'q1',
    })).toBe(false);
    expect(shouldSurfaceInFlightAtAssistantTurnStart({
      isStreaming: false, hasAssistantMessage: false,
      awaitingAckQueueId: 'q1', inFlightQueueId: null,
    })).toBe(false);
  });
});

describe('decideCommandLifecycleAction (replay ≠ consumption)', () => {
  it('started for the in-flight command is the real consumption signal', () => {
    expect(decideCommandLifecycleAction({
      commandUuid: 'q1', state: 'started', inFlightQueueId: 'q1',
    })).toBe('consume');
  });

  it('completed without started is a duplicate-ack — must still release the slot', () => {
    expect(decideCommandLifecycleAction({
      commandUuid: 'q1', state: 'completed', inFlightQueueId: 'q1',
    })).toBe('dedup-ack');
  });

  it('ignores queued / cancelled / discarded and foreign uuids', () => {
    for (const state of ['queued', 'cancelled', 'discarded', undefined]) {
      expect(decideCommandLifecycleAction({
        commandUuid: 'q1', state, inFlightQueueId: 'q1',
      })).toBe('none');
    }
    expect(decideCommandLifecycleAction({
      commandUuid: 'other', state: 'started', inFlightQueueId: 'q1',
    })).toBe('none');
    expect(decideCommandLifecycleAction({
      commandUuid: 'q1', state: 'started', inFlightQueueId: null,
    })).toBe('none');
  });
});
