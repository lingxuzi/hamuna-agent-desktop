/**
 * The history dropdown can hold hundreds of sessions; every row carries tags,
 * stats and a hover toolbar. Rendering all of them on open was expensive, so
 * the list is virtualized with Virtuoso and only viewport rows mount.
 */
import { createRef } from 'react';
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VirtuosoMockContext } from 'react-virtuoso';

import type { SessionMetadata } from '@/api/sessionClient';
import { ToastProvider } from './Toast';

const mocks = vi.hoisted(() => ({
    getSessions: vi.fn(),
    updateSession: vi.fn(),
    deleteSession: vi.fn(),
    exportSessionAsMarkdown: vi.fn(),
    getWorkspaceCronTasks: vi.fn(),
    getBackgroundSessions: vi.fn(),
}));

vi.mock('@/api/sessionClient', () => ({
    getSessions: mocks.getSessions,
    updateSession: mocks.updateSession,
    deleteSession: mocks.deleteSession,
}));
vi.mock('@/utils/sessionExport', () => ({ exportSessionAsMarkdown: mocks.exportSessionAsMarkdown }));
vi.mock('@/api/cronTaskClient', () => ({
    getWorkspaceCronTasks: mocks.getWorkspaceCronTasks,
    getBackgroundSessions: mocks.getBackgroundSessions,
}));
vi.mock('@/utils/browserMock', () => ({ isTauriEnvironment: () => false }));
vi.mock('@/config/configService', () => ({ loadAppConfig: vi.fn().mockResolvedValue({}) }));

import SessionHistoryDropdown from './SessionHistoryDropdown';

const BASE = Date.parse('2026-06-06T08:00:00.000Z');

function session(i: number): SessionMetadata {
    return {
        id: `s-${i}`,
        agentDir: '/ws',
        title: `会话 ${i}`,
        createdAt: new Date(BASE - i * 1000).toISOString(),
        lastActiveAt: new Date(BASE - i * 1000).toISOString(),
    };
}

beforeEach(() => {
    vi.clearAllMocks();
    // Node 25's --localstorage-file stub can leave jsdom's Storage without
    // methods; give this suite a working in-memory Storage.
    const store = new Map<string, string>();
    Object.defineProperty(window, 'localStorage', {
        configurable: true,
        value: {
            getItem: (k: string) => store.get(k) ?? null,
            setItem: (k: string, v: string) => { store.set(k, v); },
            removeItem: (k: string) => { store.delete(k); },
            clear: () => { store.clear(); },
        },
    });
    mocks.getWorkspaceCronTasks.mockResolvedValue([]);
    mocks.getBackgroundSessions.mockResolvedValue([]);
});

describe('SessionHistoryDropdown virtualization', () => {
    it('mounts only the rows inside the viewport out of a long session history', async () => {
        const sessions = Array.from({ length: 200 }, (_, i) => session(i));
        mocks.getSessions.mockResolvedValue(sessions);
        const triggerRef = createRef<HTMLButtonElement>();

        render(
            <ToastProvider>
                <VirtuosoMockContext.Provider value={{ viewportHeight: 400, itemHeight: 40 }}>
                    <button ref={triggerRef}>历史</button>
                    <SessionHistoryDropdown
                        agentDir="/ws"
                        currentSessionId={null}
                        onSelectSession={vi.fn()}
                        prepareCurrentSessionForDelete={vi.fn().mockResolvedValue(true)}
                        isOpen
                        onClose={vi.fn()}
                        triggerRef={triggerRef}
                    />
                </VirtuosoMockContext.Provider>
            </ToastProvider>,
        );

        expect(await screen.findByText('会话 0')).toBeInTheDocument();
        // 10 rows fit in 400px; the tail of the history must not be mounted.
        expect(screen.queryByText('会话 199')).not.toBeInTheDocument();
    });
});
