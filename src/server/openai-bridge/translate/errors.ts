// Error format translation: OpenAI → Anthropic

import type { AnthropicErrorResponse } from '../types/anthropic';

/** Map HTTP status code to Anthropic error type */
function statusToErrorType(status: number): string {
  switch (status) {
    case 400: return 'invalid_request_error';
    case 401: return 'authentication_error';
    case 403: return 'permission_error';
    case 404: return 'not_found_error';
    case 429: return 'rate_limit_error';
    // 529 is overloaded_error on the Anthropic wire (SDK 0.3.150+ classifies
    // it as 'overloaded', distinct from 429 'rate_limit'). Mapping it to the
    // generic api_error would hide the overload signal from the SDK's retry
    // classification.
    case 529: return 'overloaded_error';
    case 500:
    case 502:
    case 503:
      return 'api_error';
    default:
      return status >= 500 ? 'api_error' : 'invalid_request_error';
  }
}

/** Extract error message from various upstream response formats */
function extractErrorMessage(body: string, status: number): string {
  const fallback = `Upstream error (${status})`;

  try {
    const parsed = JSON.parse(body);

    // OpenAI format: { error: { message, type, code } }
    if (parsed?.error?.message) {
      return parsed.error.message;
    }

    // FastAPI / some providers: { detail: "..." } or { detail: [{ msg: "..." }] }
    if (parsed?.detail) {
      if (typeof parsed.detail === 'string') return parsed.detail;
      if (Array.isArray(parsed.detail) && parsed.detail[0]?.msg) {
        return parsed.detail.map((d: { msg: string }) => d.msg).join('; ');
      }
    }

    // Simple format: { message: "..." }
    if (typeof parsed?.message === 'string') {
      return parsed.message;
    }

    // Nested error object: { error: "string" }
    if (typeof parsed?.error === 'string') {
      return parsed.error;
    }

    return fallback;
  } catch {
    // Not JSON — use raw body (truncated)
    if (body) return body.slice(0, 500);
    return fallback;
  }
}

/** Detect non-retryable balance / quota exhaustion errors (permanent account
 *  state vs a temporary rate limit). Claude Agent SDK retries 429 and 5xx
 *  indefinitely with backoff — wrong for an empty wallet. Providers report
 *  wallet exhaustion with arbitrary statuses, not just 429: an OpenAI-compat
 *  relay in the wild returned HTTP 503 with
 *  `{"code":"upstream_insufficient_balance","message":"上游模型渠道余额不足，请联系平台管理员"}`,
 *  which the SDK retried until verify timed out at 30s. We match the failure
 *  text / code across the whole error body and remap to 402 so the SDK
 *  surfaces the error immediately. */
function isQuotaExhausted(message: string, body: string): boolean {
  const lower = `${message}\n${body}`.toLowerCase();
  return lower.includes('exceeded your current quota')
    || lower.includes('quota exceeded')
    || lower.includes('insufficient_quota')
    || lower.includes('insufficient_balance')
    || lower.includes('insufficient balance')
    || lower.includes('payment required')
    || lower.includes('billing_not_active')
    || lower.includes('billing hard limit')
    || lower.includes('good standing')
    || lower.includes('overdue')
    || lower.includes('余额不足')
    || lower.includes('欠费');
}

/** Translate an upstream error to Anthropic error format */
export function translateError(status: number, body: string): { status: number; body: AnthropicErrorResponse } {
  const message = extractErrorMessage(body, status);

  // Non-retryable balance/quota errors: remap to 402 so SDK won't retry
  // infinitely. The SDK treats 429 and 5xx as transient and retries, but an
  // exhausted wallet / quota is permanent regardless of the status the
  // provider chose to report it with.
  if (isQuotaExhausted(message, body)) {
    return {
      status: 402,
      body: {
        type: 'error',
        error: {
          type: 'invalid_request_error',
          message,
        },
      },
    };
  }

  // Map OpenAI status codes to Anthropic equivalents
  const anthropicStatus = status === 402 ? 400 : status;

  return {
    status: anthropicStatus,
    body: {
      type: 'error',
      error: {
        type: statusToErrorType(status),
        message,
      },
    },
  };
}
