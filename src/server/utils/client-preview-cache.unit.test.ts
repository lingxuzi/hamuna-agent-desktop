import { describe, expect, it } from 'vitest';
import type { MessageWire } from '../builtin-session/types';
import { getCachedClientPreview, setCachedClientPreview } from './client-preview-cache';

function wire(content: MessageWire['content']): MessageWire {
  return { id: 'm1', role: 'assistant', content, timestamp: '2026-01-01T00:00:00.000Z' };
}

describe('client-preview-cache', () => {
  it('shares serialized and replay previews for the same message content', () => {
    const message = wire([{ type: 'text', text: 'hello' }]);
    expect(getCachedClientPreview(message, 'serialized')).toBeUndefined();

    setCachedClientPreview(message, { serialized: '[{"type":"text","text":"hello"}]' });
    expect(getCachedClientPreview(message, 'serialized')).toBe('[{"type":"text","text":"hello"}]');

    setCachedClientPreview(message, { replay: [{ type: 'text', text: 'hello' }] });
    expect(getCachedClientPreview(message, 'replay')).toEqual([{ type: 'text', text: 'hello' }]);
  });

  it('drops entries when the message content reference changes', () => {
    const message = wire([{ type: 'text', text: 'before' }]);
    setCachedClientPreview(message, { serialized: 'before' });

    message.content = [{ type: 'text', text: 'after' }];
    expect(getCachedClientPreview(message, 'serialized')).toBeUndefined();

    setCachedClientPreview(message, { serialized: 'after' });
    expect(getCachedClientPreview(message, 'serialized')).toBe('after');
  });
});
