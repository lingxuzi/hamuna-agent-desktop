/**
 * Regression test: the floating browser card portals into the app shell, which
 * bypasses the inactive tab container's `invisible` / content-visibility
 * hiding. The card must therefore follow its tab's `isVisible` flag itself —
 * otherwise switching tabs leaves the card (and the OS webview on top of it)
 * on screen. It stays mounted while hidden so the webview keeps its state.
 */
import { cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import BrowserFloatingCard from './BrowserFloatingCard';

vi.mock('@/components/Tip', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));

vi.mock('@/components/BrowserPanel', () => ({
  default: ({ isVisible }: { isVisible: boolean }) => (
    <div data-testid="browser-panel" data-visible={String(isVisible)} />
  ),
}));

function renderCard(isVisible: boolean) {
  return (
    <BrowserFloatingCard
      tabId="tab-browser"
      url="https://example.com"
      isVisible={isVisible}
      expanded={false}
      onExpandedChange={() => undefined}
      onClose={() => undefined}
      onCreateFailed={() => undefined}
    />
  );
}

function cardElement(shell: HTMLElement): HTMLElement {
  const card = shell.firstElementChild as HTMLElement | null;
  if (!card) throw new Error('floating card was not portaled into the app shell');
  return card;
}

describe('BrowserFloatingCard tab visibility', () => {
  let shell: HTMLElement;

  beforeEach(() => {
    shell = document.createElement('div');
    shell.setAttribute('data-app-shell', '');
    document.body.appendChild(shell);
  });

  afterEach(() => {
    cleanup();
    shell.remove();
  });

  it('hides the card when its tab is inactive and keeps it mounted', async () => {
    const view = render(renderCard(false));

    await screen.findByTestId('browser-panel');
    const card = cardElement(shell);
    expect(card.className).toContain('invisible');
    expect(card.className).toContain('pointer-events-none');
    expect(screen.getByTestId('browser-panel').dataset.visible).toBe('false');

    view.rerender(renderCard(true));
    expect(cardElement(shell).className).not.toContain('invisible');
    expect(cardElement(shell).className).toContain('pointer-events-auto');
    expect(screen.getByTestId('browser-panel').dataset.visible).toBe('true');
  });
});
