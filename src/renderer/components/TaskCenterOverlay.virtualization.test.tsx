/**
 * The history overlay lists every session the account has. Rendering all of
 * them as plain DOM rows made opening the overlay expensive and kept the
 * whole history mounted. The list is now virtualized with Virtuoso and each
 * row is memoized, so only the rows in the viewport are mounted.
 */
import { render, screen } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { VirtuosoMockContext } from 'react-virtuoso';

import { i18n } from '@/i18n';
import type { SessionMetadata } from '@/api/sessionClient';
import type { Project } from '@/config/types';
import type { TaskCenterData } from '@/hooks/useTaskCenterData';

vi.mock('@/hooks/useCloseLayer', () => ({ useCloseLayer: vi.fn() }));
vi.mock('@/components/Toast', () => ({ useToast: () => ({ success: vi.fn(), error: vi.fn() }) }));
vi.mock('@/components/OverlayBackdrop', () => ({
  default: ({ children }: { children: React.ReactNode }) => <div>{children}</div>,
}));
vi.mock('@/components/launcher/WorkspaceIcon', () => ({ default: () => null }));
vi.mock('@/components/Tip', () => ({
  default: ({ children }: { children: React.ReactNode }) => <>{children}</>,
}));
vi.mock('@/api/searchClient', () => ({ searchSessions: vi.fn().mockResolvedValue({ hits: [] }) }));

import TaskCenterOverlay from './TaskCenterOverlay';

const project: Project = {
  id: 'p1',
  name: 'ws',
  displayName: 'ws',
  path: '/tmp/ws',
  providerId: null,
  permissionMode: null,
};

function session(i: number): SessionMetadata {
  return {
    id: `s-${i}`,
    agentDir: project.path,
    title: `会话 ${i}`,
    createdAt: new Date(1_700_000_000_000 + i).toISOString(),
    lastActiveAt: new Date(1_700_000_000_000 + i).toISOString(),
  };
}

function makeData(sessions: SessionMetadata[]): TaskCenterData {
  return {
    sessions,
    cronTasks: [],
    protectedSchedulerSessionIds: new Set(),
    tasks: [],
    sessionTagsMap: new Map(),
    cronBotInfoMap: new Map(),
    isLoading: false,
    isSessionsLoading: false,
    error: null,
    refresh: vi.fn(),
    actions: {
      deleteSession: vi.fn(),
      setSessionFavorite: vi.fn(),
      refreshSessions: vi.fn(),
      refreshCronTasks: vi.fn(),
      refreshTasks: vi.fn(),
    },
  };
}

beforeEach(async () => {
  await i18n.changeLanguage('zh-CN');
});

describe('TaskCenterOverlay history list', () => {
  it('mounts only the rows inside the viewport out of a long session history', () => {
    const sessions = Array.from({ length: 200 }, (_, i) => session(i));
    render(
      <VirtuosoMockContext.Provider value={{ viewportHeight: 400, itemHeight: 40 }}>
        <TaskCenterOverlay
          projects={[project]}
          onOpenTask={vi.fn()}
          onClose={vi.fn()}
          taskCenterData={makeData(sessions)}
        />
      </VirtuosoMockContext.Provider>,
    );

    expect(screen.getByText('会话 0')).toBeInTheDocument();
    // 10 rows fit in 400px; the tail of the history must not be mounted.
    expect(screen.queryByText('会话 199')).not.toBeInTheDocument();
  });
});
