import { describe, expect, it } from 'vitest';
import { decideBrowserOpenRequest } from './browserOpenRequest';

describe('decideBrowserOpenRequest', () => {
  const real = '3f6c2a4e-1b7d-4c55-9f2e-8a0d6c1b7e42';

  it('claims the request once the tab holds the real id', () => {
    expect(decideBrowserOpenRequest(real, real)).toBe('claim');
  });

  // The bug: a request issued during the first turn arrives before the
  // pending-<tabId> → real upgrade, and dropping it left the agent with
  // "no browser is open" for a panel the user did own.
  it('holds the request while this tab is still pending', () => {
    expect(decideBrowserOpenRequest('pending-tab-1', real)).toBe('hold');
  });

  it('drops the request for a different real session', () => {
    expect(decideBrowserOpenRequest(real, 'another-session')).toBe('drop');
    expect(decideBrowserOpenRequest('pending-tab-1', 'pending-tab-2')).toBe('drop');
  });

  it('drops a request with no session id', () => {
    expect(decideBrowserOpenRequest(real, undefined)).toBe('drop');
    expect(decideBrowserOpenRequest(real, '')).toBe('drop');
  });
});
