import { describe, expect, it } from 'vitest';
import { paginateMessageList } from './session-message-pagination';

const make = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `m${i + 1}` }));

describe('paginateMessageList', () => {
  it('returns the tail page and reports hasMoreBefore', () => {
    const page = paginateMessageList(make(10), 3);
    expect(page.messages.map(m => m.id)).toEqual(['m8', 'm9', 'm10']);
    expect(page.totalCount).toBe(10);
    expect(page.hasMoreBefore).toBe(true);
  });

  it('pages backwards from the before cursor without including it', () => {
    const page = paginateMessageList(make(10), 3, 'm6');
    expect(page.messages.map(m => m.id)).toEqual(['m3', 'm4', 'm5']);
    expect(page.totalCount).toBe(10);
    expect(page.hasMoreBefore).toBe(true);
  });

  it('returns an empty page for an unknown before cursor', () => {
    expect(paginateMessageList(make(10), 3, 'missing')).toEqual({
      messages: [],
      totalCount: 10,
      hasMoreBefore: false,
    });
  });

  it('returns the full list when limit is not positive and clamps to 500', () => {
    expect(paginateMessageList(make(3), 0).messages).toHaveLength(3);
    expect(paginateMessageList(make(600), 9999).messages).toHaveLength(500);
  });
});
