import { cleanup, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Message as MessageType } from '@/types/chat';
import { __resetAnswerPageCacheForTest } from '@/components/tools/AnswerPageRenderer';

const { invokeMock } = vi.hoisted(() => ({
  invokeMock: vi.fn<(cmd: string, args?: Record<string, unknown>) => Promise<unknown>>(),
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: (cmd: string, args?: Record<string, unknown>) => invokeMock(cmd, args),
}));
vi.mock('@/utils/openExternal', () => ({ openExternal: async () => {} }));
vi.mock('@/context/ImagePreviewContext', () => ({ useImagePreview: () => ({ openPreview: vi.fn() }) }));
vi.mock('@/analytics', () => ({ track: vi.fn() }));

import Message from './Message';

const PAGE_PATH = '/home/user/.answer-me-with-html/pages/answer-1.html';
const HTML = '<!doctype html><html><body>page</body></html>';
const UNCLOSED = `Intro\n<answer-page src="${PAGE_PATH}" title="Page">`;
const CLOSED = `${UNCLOSED}</answer-page>`;

function msg(content: MessageType['content']): MessageType {
  return {
    id: 'm-answer',
    role: 'assistant',
    content,
    timestamp: new Date(),
  } as MessageType;
}

beforeEach(() => {
  __resetAnswerPageCacheForTest();
  invokeMock.mockReset();
  invokeMock.mockResolvedValue(HTML);
});

afterEach(() => cleanup());

describe('Message answer-page rendering', () => {
  it('waits for the closing tag before invoking, then renders the page', async () => {
    const { container, rerender } = render(
      <Message message={msg(UNCLOSED)} isLoading />,
    );

    expect(invokeMock).not.toHaveBeenCalled();
    expect(container.querySelector('iframe')).toBeNull();
    expect(container.textContent).toContain('Intro');
    expect(container.textContent).not.toContain('<answer-page');

    rerender(<Message message={msg(CLOSED)} isLoading={false} />);

    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull());
    expect(invokeMock).toHaveBeenCalledWith('cmd_read_answer_page', { path: PAGE_PATH });
    expect(container.querySelector('iframe')?.getAttribute('sandbox')).toBe('allow-scripts');
    expect(container.querySelector('iframe')?.getAttribute('srcdoc')).toBe(HTML);
  });

  it('renders an answer page from a text content block', async () => {
    const { container } = render(
      <Message message={msg([{ type: 'text', text: CLOSED }])} isLoading={false} />,
    );

    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull());
    expect(invokeMock).toHaveBeenCalledWith('cmd_read_answer_page', { path: PAGE_PATH });
  });
});
