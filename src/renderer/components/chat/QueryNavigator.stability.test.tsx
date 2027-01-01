/**
 * QueryNavigator derives its query list from `messages`, which streams a new
 * array on every chunk while only assistant text changes. Without a stable
 * query list identity the observer effect rebuilt both observers and re-rendered
 * every rail row on each chunk. This guards the identity across assistant-only
 * updates and that a new user query still rebuilds the observers.
 */
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import QueryNavigator from './QueryNavigator';
import type { Message } from '../../types/chat';

const observerCounts = vi.hoisted(() => ({ intersection: 0, mutation: 0 }));

class IntersectionObserverMock {
    constructor() {
        observerCounts.intersection += 1;
    }
    observe() {}
    disconnect() {}
}

class MutationObserverMock {
    constructor() {
        observerCounts.mutation += 1;
    }
    observe() {}
    disconnect() {}
}

function userMessage(id: string, content: string): Message {
    return {
        id,
        role: 'user',
        content,
        timestamp: new Date('2026-05-26T00:00:00Z'),
    };
}

function assistantMessage(id: string, content: string): Message {
    return {
        id,
        role: 'assistant',
        content,
        timestamp: new Date('2026-05-26T00:00:01Z'),
    };
}

describe('QueryNavigator query list stability', () => {
    beforeEach(() => {
        observerCounts.intersection = 0;
        observerCounts.mutation = 0;
        vi.stubGlobal('IntersectionObserver', IntersectionObserverMock);
        vi.stubGlobal('MutationObserver', MutationObserverMock);
    });

    afterEach(() => {
        vi.unstubAllGlobals();
    });

    it('keeps the observers stable while only assistant messages stream in', () => {
        const scrollContainerRef = { current: document.createElement('div') };
        const pauseAutoScroll = vi.fn();
        const base: Message[] = [
            userMessage('u1', 'First question'),
            userMessage('u2', 'Second question'),
            userMessage('u3', 'Third question'),
        ];

        const { container, rerender } = render(
            <QueryNavigator
                messages={base}
                scrollContainerRef={scrollContainerRef}
                pauseAutoScroll={pauseAutoScroll}
            />,
        );
        const afterMount = { ...observerCounts };
        expect(afterMount.intersection).toBe(1);

        // A streamed assistant chunk produces a fresh messages array while the
        // user queries stay identical.
        rerender(
            <QueryNavigator
                messages={[...base, assistantMessage('a1', 'Streaming answer')]}
                scrollContainerRef={scrollContainerRef}
                pauseAutoScroll={pauseAutoScroll}
            />,
        );
        expect(observerCounts).toEqual(afterMount);

        // A genuinely new user query must rebuild the observers.
        rerender(
            <QueryNavigator
                messages={[...base, assistantMessage('a1', 'Answer'), userMessage('u4', 'Fourth question')]}
                scrollContainerRef={scrollContainerRef}
                pauseAutoScroll={pauseAutoScroll}
            />,
        );
        expect(observerCounts.intersection).toBe(afterMount.intersection + 1);
        expect(container).toHaveTextContent('Fourth question');
    });
});
