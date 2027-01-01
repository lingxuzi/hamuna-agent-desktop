import { act, render } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { ThemeRegistry, ThemeRuntimeProvider } from '@/theme';
import { syntheticTheme } from '@/theme/__tests__/syntheticTheme';
import { myAgentsDefaultTheme } from '@/theme/themes/hamuna-default';

const highlighterCapture = vi.hoisted(() => ({ rendered: [] as string[] }));

vi.mock('react-syntax-highlighter', () => {
  const MockHighlighter = ({ children }: { children: string }) => {
    highlighterCapture.rendered.push(children);
    return <pre data-testid="highlighted">{children}</pre>;
  };
  return {
    Prism: MockHighlighter,
    PrismLight: Object.assign(MockHighlighter, { registerLanguage: () => {} }),
  };
});

import CodeBlock from './CodeBlock';

const registry = new ThemeRegistry([myAgentsDefaultTheme, syntheticTheme]);

function wrap(node: React.ReactNode) {
  return (
    <ThemeRuntimeProvider
      registry={registry}
      selection={{ themeId: 'hamuna-default', appearanceMode: 'light' }}
    >
      {node}
    </ThemeRuntimeProvider>
  );
}

describe('CodeBlock streaming highlight deferral', () => {
  afterEach(() => {
    vi.useRealTimers();
    highlighterCapture.rendered.length = 0;
  });

  it('keeps a changing streaming tail on the plain pre until the text settles', () => {
    vi.useFakeTimers();
    const view = render(wrap(<CodeBlock language="ts" deferHighlight>const a = 1;</CodeBlock>));
    expect(highlighterCapture.rendered.length).toBe(0);
    expect(view.getByText('const a = 1;')).toBeTruthy();

    for (const next of ['const a = 1;\nconst b = 2;', 'const a = 1;\nconst b = 2;\nconst c = 3;']) {
      act(() => {
        vi.advanceTimersByTime(33);
      });
      view.rerender(wrap(<CodeBlock language="ts" deferHighlight>{next}</CodeBlock>));
      expect(highlighterCapture.rendered.length).toBe(0);
    }

    act(() => {
      vi.advanceTimersByTime(150);
    });
    expect(highlighterCapture.rendered.length).toBe(1);
    expect(view.getByTestId('highlighted').textContent).toContain('const c = 3;');
  });

  it('highlights immediately when not in the streaming tail', () => {
    render(wrap(<CodeBlock language="ts">const answer = 42;</CodeBlock>));
    expect(highlighterCapture.rendered.length).toBe(1);
  });
});
