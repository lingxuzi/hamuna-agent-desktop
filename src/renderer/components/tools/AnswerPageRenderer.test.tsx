import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { dismissTopmost } from '@/utils/closeLayer';

const { invokeMock, openExternalMock } = vi.hoisted(() => ({
  invokeMock: vi.fn<(cmd: string, args?: Record<string, unknown>) => Promise<unknown>>(),
  openExternalMock: vi.fn<(target: string) => Promise<void>>(async () => {}),
}));

vi.mock('@tauri-apps/api/core', () => ({
  invoke: (cmd: string, args?: Record<string, unknown>) => invokeMock(cmd, args),
}));
vi.mock('@/utils/openExternal', () => ({
  openExternal: (target: string) => openExternalMock(target),
}));

import AnswerPageRenderer, { __resetAnswerPageCacheForTest } from './AnswerPageRenderer';

const PAGE_PATH = '/home/user/.answer-me-with-html/pages/answer-123.html';
const HTML = '<!doctype html><html><body><h1>Answer</h1></body></html>';

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (reason?: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

beforeEach(() => {
  __resetAnswerPageCacheForTest();
  invokeMock.mockReset();
  openExternalMock.mockReset();
  openExternalMock.mockResolvedValue(undefined);
});

afterEach(() => cleanup());

describe('AnswerPageRenderer', () => {
  it('reads the page and renders it in a scripts-only sandboxed srcDoc iframe', async () => {
    invokeMock.mockResolvedValue(HTML);

    const { container } = render(
      <AnswerPageRenderer path={PAGE_PATH} title="Architecture" />,
    );

    expect(screen.getByText('页面加载中…')).toBeInTheDocument();
    expect(invokeMock).toHaveBeenCalledWith('cmd_read_answer_page', { path: PAGE_PATH });

    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull());
    const iframe = container.querySelector('iframe')!;
    expect(iframe.getAttribute('sandbox')).toBe('allow-scripts');
    expect(iframe.getAttribute('sandbox')).not.toContain('allow-same-origin');
    expect(iframe.getAttribute('srcdoc')).toBe(HTML);
    expect(iframe.getAttribute('src')).toBeNull();
    expect(screen.getByText('Architecture')).toBeInTheDocument();
  });

  it('falls back to the default title when no title is provided', async () => {
    invokeMock.mockResolvedValue(HTML);

    const { container } = render(<AnswerPageRenderer path={PAGE_PATH} />);

    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull());
    expect(screen.getByText('页面')).toBeInTheDocument();
  });

  it('shows a retryable fallback for unavailable pages and does not cache failures', async () => {
    invokeMock
      .mockRejectedValueOnce('answer_page_unavailable')
      .mockResolvedValueOnce(HTML);

    const { container } = render(<AnswerPageRenderer path={PAGE_PATH} />);

    expect(await screen.findByText('页面无法显示')).toBeInTheDocument();
    expect(screen.queryByText(/answer_page_unavailable/)).not.toBeInTheDocument();
    expect(screen.queryByText(PAGE_PATH)).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: '重试' }));

    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull());
    expect(invokeMock).toHaveBeenCalledTimes(2);
  });

  it('shows the too-large fallback and still allows opening externally', async () => {
    invokeMock.mockRejectedValue('answer_page_too_large');

    render(<AnswerPageRenderer path={PAGE_PATH} />);

    expect(await screen.findByText('页面内容过大，无法内嵌显示')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: '在外部浏览器打开' }));
    expect(openExternalMock).toHaveBeenCalledWith(PAGE_PATH);
  });

  it('shares one in-flight read across concurrent renders and reuses the cached page', async () => {
    const read = deferred<string>();
    invokeMock.mockReturnValue(read.promise);

    const first = render(<AnswerPageRenderer path={PAGE_PATH} />);
    const second = render(<AnswerPageRenderer path={PAGE_PATH} />);

    expect(invokeMock).toHaveBeenCalledTimes(1);
    await act(async () => {
      read.resolve(HTML);
      await read.promise;
    });

    await waitFor(() => {
      expect(first.container.querySelector('iframe')).not.toBeNull();
      expect(second.container.querySelector('iframe')).not.toBeNull();
    });

    cleanup();

    const third = render(<AnswerPageRenderer path={PAGE_PATH} />);
    await waitFor(() => expect(third.container.querySelector('iframe')).not.toBeNull());
    expect(invokeMock).toHaveBeenCalledTimes(1);
  });

  it('does not update state after unmounting before the read resolves', async () => {
    const read = deferred<string>();
    invokeMock.mockReturnValue(read.promise);
    const errorSpy = vi.spyOn(console, 'error').mockImplementation(() => {});

    const view = render(<AnswerPageRenderer path={PAGE_PATH} />);
    view.unmount();
    await act(async () => {
      read.resolve(HTML);
      await read.promise;
    });

    expect(errorSpy).not.toHaveBeenCalled();
    errorSpy.mockRestore();
  });

  it('opens fullscreen in a dialog via the close layer, closes on Escape, and returns focus', async () => {
    invokeMock.mockResolvedValue(HTML);
    const { container } = render(
      <AnswerPageRenderer path={PAGE_PATH} title="Architecture" />,
    );
    await waitFor(() => expect(container.querySelector('iframe')).not.toBeNull());

    const trigger = screen.getByRole('button', { name: '全屏查看' });
    fireEvent.click(trigger);

    const dialog = screen.getByRole('dialog', { name: 'Architecture' });
    expect(dialog).toHaveAttribute('aria-modal', 'true');
    const closeButton = screen.getByRole('button', { name: '关闭' });
    expect(document.activeElement).toBe(closeButton);
    expect(dialog.querySelector('iframe')?.getAttribute('sandbox')).toBe('allow-scripts');
    act(() => {
      expect(dismissTopmost()).toBe(true);
    });
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    fireEvent.click(trigger);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(document.activeElement).toBe(trigger);
    expect(dismissTopmost()).toBe(false);
  });
});
