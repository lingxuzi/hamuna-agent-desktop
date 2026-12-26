import { describe, expect, it } from 'vitest';

import { translateError } from './errors';

describe('translateError — permanent balance/quota errors are remapped to 402', () => {
  it('remaps an upstream 503 with a Chinese insufficient-balance body to 402', () => {
    // Observed in the wild from an OpenAI-compat relay (cbn-sandmeta): HTTP 503,
    // `upstream_insufficient_balance`. The SDK retried the 503 until verify hit
    // its 30s timeout; 402 is non-retryable and surfaces the provider message.
    const out = translateError(
      503,
      JSON.stringify({
        type: 'error',
        error: {
          message: '上游模型渠道余额不足，请联系平台管理员',
          type: 'api_error',
          code: 'upstream_insufficient_balance',
        },
      }),
    );
    expect(out.status).toBe(402);
    expect(out.body.error.message).toBe('上游模型渠道余额不足，请联系平台管理员');
  });

  it('still remaps the classic 429 quota exhaustion to 402', () => {
    const out = translateError(
      429,
      JSON.stringify({ error: { message: 'You exceeded your current quota', type: 'insufficient_quota' } }),
    );
    expect(out.status).toBe(402);
  });

  it('keeps a transient 429 rate limit as 429', () => {
    const out = translateError(
      429,
      JSON.stringify({ error: { message: 'Rate limit reached, try again in 20s', type: 'rate_limit_error' } }),
    );
    expect(out.status).toBe(429);
    expect(out.body.error.type).toBe('rate_limit_error');
  });

  it('keeps a transient 503 gateway error as 503', () => {
    const out = translateError(503, JSON.stringify({ error: { message: 'Service temporarily unavailable' } }));
    expect(out.status).toBe(503);
    expect(out.body.error.type).toBe('api_error');
  });
});
