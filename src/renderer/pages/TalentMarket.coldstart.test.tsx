// TalentMarket.coldstart.test.tsx — the zero-workspace cold start.
//
// Confirms the contract of the cold-start block that replaced the old dashed
// "再加一个" slot:
//   - an empty roster shows the creatable Agent templates, with the first
//     preset featured and the rest listed below;
//   - the filter row is hidden (one filter chip counting zero is a dead
//     control);
//   - picking a template opens the template library preselected on THAT
//     template — landing on a different row would make the click look like it
//     did nothing;
//   - a roster with members still renders the roster and the old slot, so the
//     block never appears on a page that already has a team.
//
// Mounted in the `dom` pool (real React + jsdom). react-i18next returns the
// key, so assertions grep stable keys instead of copy.

import { fireEvent, render, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import TalentMarket from './TalentMarket';

const { configState, dialogProps } = vi.hoisted(() => ({
  configState: {
    agents: [] as Array<Record<string, unknown>>,
    projects: [] as Array<Record<string, unknown>>,
    isLoading: false,
  },
  dialogProps: { current: null as { initialTemplateId?: string | null } | null },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (k: string) => k, i18n: { language: 'zh-CN' } }),
}));

vi.mock('@/hooks/useConfig', () => ({
  useConfig: () => ({
    config: { agents: configState.agents },
    providers: [],
    projects: configState.projects,
    isLoading: configState.isLoading,
  }),
}));

vi.mock('@/components/ops/useOpsState', () => ({
  readOpsState: vi.fn(async () => ({ directions: [] })),
}));

vi.mock('@/api/cronTaskClient', () => ({
  getAllCronTasks: vi.fn(async () => []),
  getCronRuns: vi.fn(async () => []),
}));

const addWorkspace = vi.fn();
vi.mock('@/hooks/useAddWorkspace', () => ({
  useAddWorkspace: () => ({
    addWorkspace,
    pathDialogProps: undefined,
    createFromTemplate: vi.fn(),
  }),
}));

// The library is stubbed so the test can read the preselection prop instead
// of opening a modal that needs the filesystem.
vi.mock('@/components/launcher/TemplateLibraryDialog', () => ({
  default: (props: { initialTemplateId?: string | null; onClose: () => void }) => {
    dialogProps.current = props;
    return null;
  },
}));

vi.mock('@/components/launcher/AddWorkspaceMenu', () => ({
  default: () => null,
}));

vi.mock('@/components/PathInputDialog', () => ({
  default: () => null,
}));

const AGENT = {
  id: 'agent-1',
  name: 'Mino',
  enabled: true,
  workspacePath: '/home/me/mino',
  model: 'hamuna-coding',
  permissionMode: 'auto',
  mcpEnabledServers: [],
  enabledPluginIds: [],
};

const PROJECT = {
  id: 'proj-1',
  name: 'mino',
  path: '/home/me/mino',
  providerId: null,
  permissionMode: null,
  agentId: 'agent-1',
  displayName: 'Mino',
  templateSource: 'builtin',
};

beforeEach(() => {
  configState.agents = [];
  configState.projects = [];
  configState.isLoading = false;
  dialogProps.current = null;
  addWorkspace.mockClear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('TalentMarket cold start', () => {
  it('offers the creatable Agent templates when there is no roster', async () => {
    const { container } = render(<TalentMarket isActive onLaunchProject={vi.fn()} />);

    await waitFor(() => {
      expect(container.textContent).toContain('talent.coldStart.title');
    });
    // Featured template + the rest, both named.
    expect(container.textContent).toContain('Mino');
    expect(container.textContent).toContain('Sino');
    // One filter chip counting zero is a dead control — the row is hidden.
    expect(container.textContent).not.toContain('talent.filters.all');
  });

  it('opens the template library preselected on the template that was picked', async () => {
    const { container } = render(<TalentMarket isActive onLaunchProject={vi.fn()} />);
    await waitFor(() => {
      expect(container.textContent).toContain('talent.coldStart.title');
    });

    // The featured template's own CTA.
    const hire = Array.from(container.querySelectorAll('button')).find(
      (b) => b.textContent?.includes('talent.coldStart.hire'),
    );
    expect(hire).toBeTruthy();
    fireEvent.click(hire!);

    await waitFor(() => {
      expect(dialogProps.current).not.toBeNull();
    });
    expect(dialogProps.current?.initialTemplateId).toBe('mino');
  });

  it('keeps the roster and the old slot once there are members', async () => {
    configState.agents = [AGENT];
    configState.projects = [PROJECT];

    const { container } = render(<TalentMarket isActive onLaunchProject={vi.fn()} />);

    await waitFor(() => {
      expect(container.textContent).toContain('talent.filters.all');
    });
    expect(container.textContent).not.toContain('talent.coldStart.title');
    // The "add one more" slot is still there for a roster that already exists.
    expect(container.textContent).toContain('talent.slot.title');
  });

  it('does not flash the cold-start block while the config is still loading', async () => {
    configState.isLoading = true;

    const { container } = render(<TalentMarket isActive onLaunchProject={vi.fn()} />);

    await waitFor(() => {
      expect(container.textContent).toContain('talent.title');
    });
    expect(container.textContent).not.toContain('talent.coldStart.title');
  });
});
