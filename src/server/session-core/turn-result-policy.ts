export type BuiltinInjectedTurnTerminal =
  | {
      status: 'complete';
      assistantMessagePresent: boolean;
      text: string;
      error?: string;
    }
  | {
      status: 'stopped' | 'error';
      assistantMessagePresent: boolean;
      text: string;
      error?: string;
    };

export type InjectedTurnDecision = {
  success: boolean;
  assistantMessagePresent?: boolean;
  text?: string;
  error?: string;
  status?: number;
};

export type TransientProviderTextErrorKind =
  | 'concurrency_limit'
  | 'rate_limit'
  | 'temporarily_overloaded'
  | 'connection_lost';

export type TransientProviderTextError = {
  kind: TransientProviderTextErrorKind;
  rawText: string;
  userMessage: string;
};

export type TransientProviderTextRetryDecision =
  | {
      retry: true;
      error: TransientProviderTextError;
      attempt: number;
      maxRetries: number;
      delayMs: number;
    }
  | {
      retry: false;
      error: TransientProviderTextError | null;
      exhausted: boolean;
      maxRetries: number;
    };

export const TRANSIENT_PROVIDER_TEXT_RETRY_DELAYS_MS = [15_000, 30_000, 60_000] as const;
export const TRANSIENT_CONNECTION_RETRY_DELAYS_MS = [1_000, 3_000, 8_000] as const;

function normalizeProviderErrorText(text: string): string {
  return text
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function hasAny(text: string, needles: readonly string[]): boolean {
  return needles.some(needle => text.includes(needle));
}

export function classifyTransientProviderTextError(text: string): TransientProviderTextError | null {
  const rawText = text.trim();
  if (!rawText || rawText.length > 800 || rawText.split(/\r?\n/).length > 8) {
    return null;
  }

  const normalized = normalizeProviderErrorText(rawText);
  const hasErrorPrefix = /^(?:\[?error\]?|api error|provider error|upstream error)\s*[:：-]/i.test(rawText);
  const mentionsRetryLater = hasAny(normalized, [
    'please retry later',
    'try again later',
    'retry later',
  ]);

  if (
    (hasErrorPrefix || normalized.startsWith('connection lost')) &&
    normalized.includes('connection lost')
  ) {
    return {
      kind: 'connection_lost',
      rawText,
      userMessage: '与模型服务的连接中断，回答可能不完整。',
    };
  }

  if (
    normalized.includes('concurrency limit exceeded') &&
    (hasErrorPrefix || normalized.startsWith('concurrency limit exceeded') || mentionsRetryLater)
  ) {
    return {
      kind: 'concurrency_limit',
      rawText,
      userMessage: '上游模型服务达到账号并发限制，请稍后重试。',
    };
  }

  if (
    (
      normalized.includes('rate_limit_exceeded') ||
      normalized.includes('rate limit exceeded') ||
      normalized.includes('too many requests') ||
      (hasErrorPrefix && normalized.includes('rate limit'))
    ) && (
      hasErrorPrefix ||
      normalized.startsWith('rate_limit_exceeded') ||
      normalized.startsWith('rate limit exceeded') ||
      normalized.startsWith('too many requests') ||
      mentionsRetryLater
    )
  ) {
    return {
      kind: 'rate_limit',
      rawText,
      userMessage: '上游模型服务触发临时限流，请稍后重试。',
    };
  }

  if (
    (
      normalized.includes('temporarily overloaded') ||
      normalized.includes('temporarily unavailable') ||
      (hasErrorPrefix && hasAny(normalized, ['overloaded', 'service unavailable']))
    ) && (
      hasErrorPrefix ||
      normalized.startsWith('temporarily overloaded') ||
      normalized.startsWith('temporarily unavailable') ||
      mentionsRetryLater
    )
  ) {
    return {
      kind: 'temporarily_overloaded',
      rawText,
      userMessage: '上游模型服务临时过载，请稍后重试。',
    };
  }

  return null;
}

export function decideTransientProviderTextRetry(params: {
  resultText: string;
  isError: boolean;
  isAbortResult?: boolean;
  apiErrorStatus?: number | null;
  toolUseCount?: number;
  currentAttempt: number;
  retryDelaysMs?: readonly number[];
}): TransientProviderTextRetryDecision {
  const error = classifyTransientProviderTextError(params.resultText);
  const connectionLostRetry = error?.kind === 'connection_lost';

  if (params.isAbortResult || params.apiErrorStatus != null) {
    return {
      retry: false,
      error: null,
      exhausted: false,
      maxRetries: params.retryDelaysMs?.length ?? TRANSIENT_PROVIDER_TEXT_RETRY_DELAYS_MS.length,
    };
  }

  // Connection loss surfaces as an SDK error result with no HTTP status; other
  // provider text errors still rely on the existing success-shaped-only path.
  if (params.isError && !connectionLostRetry) {
    return {
      retry: false,
      error: null,
      exhausted: false,
      maxRetries: params.retryDelaysMs?.length ?? TRANSIENT_PROVIDER_TEXT_RETRY_DELAYS_MS.length,
    };
  }

  const retryDelaysMs = params.retryDelaysMs
    ?? (connectionLostRetry ? TRANSIENT_CONNECTION_RETRY_DELAYS_MS : TRANSIENT_PROVIDER_TEXT_RETRY_DELAYS_MS);
  const maxRetries = retryDelaysMs.length;
  if (!error) {
    return { retry: false, error: null, exhausted: false, maxRetries };
  }

  if ((params.toolUseCount ?? 0) > 0) {
    return { retry: false, error, exhausted: false, maxRetries };
  }

  if (params.currentAttempt >= maxRetries) {
    return { retry: false, error, exhausted: true, maxRetries };
  }

  return {
    retry: true,
    error,
    attempt: params.currentAttempt + 1,
    maxRetries,
    delayMs: retryDelaysMs[params.currentAttempt],
  };
}

export function decideBuiltinInjectedTurnResult(params: {
  idleCompleted: boolean;
  outcome?: BuiltinInjectedTurnTerminal;
}): InjectedTurnDecision {
  if (!params.idleCompleted) {
    return { success: false, error: 'Execution timed out', status: 408 };
  }
  if (!params.outcome) {
    return {
      success: false,
      error: 'Injected turn finished without a recorded outcome',
      status: 503,
    };
  }
  if (params.outcome.status !== 'complete') {
    return {
      success: false,
      error: params.outcome.error ?? `Injected turn ${params.outcome.status}`,
      status: 503,
    };
  }
  return {
    success: true,
    assistantMessagePresent: params.outcome.assistantMessagePresent,
    text: params.outcome.text,
  };
}

export function decideExternalInjectedTurnResult(params: {
  idleCompleted: boolean;
  turnSucceeded?: boolean;
  text?: string;
  error?: string;
}): InjectedTurnDecision {
  if (!params.idleCompleted) {
    return { success: false, error: 'Execution timed out', status: 408 };
  }
  if (!params.turnSucceeded) {
    return {
      success: false,
      error: params.error ?? 'External runtime turn failed',
      status: 503,
    };
  }
  return { success: true, text: params.text };
}
