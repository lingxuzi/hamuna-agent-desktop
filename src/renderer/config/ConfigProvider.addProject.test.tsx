// Regression: creating a member used to render the new Agent twice until a reload.
// addAgentConfig() writes config.json and dispatches `hamuna:config-changed`, which
// asynchronously refreshes ConfigProvider state from disk. addProject() then appended
// the same Agent to whatever state was current — when the refresh landed first the
// id appeared twice in config.agents, and TalentMarket's roster rows duplicated.

import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import { ConfigProvider } from './ConfigProvider';
import { useConfigActions } from './useConfigActions';
import { useConfigData } from './useConfigData';
import type { AppConfig, Project } from './types';
import type { AgentConfig } from '../../shared/types/agent';

const mocks = vi.hoisted(() => ({
    config: undefined as AppConfig | undefined,
    projects: [] as Project[],
    resolvePatch: undefined as (() => void) | undefined,
    toggleMcpServerEnabled: vi.fn(async () => undefined),
}));

function clone<T>(value: T): T {
    return JSON.parse(JSON.stringify(value)) as T;
}

vi.mock('@/utils/browserMock', () => ({ isTauriEnvironment: () => false }));
vi.mock('@/api/apiFetch', () => ({ apiGetJson: vi.fn(async () => ({ models: [] })) }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: vi.fn(async () => undefined) }));

vi.mock('./services/appConfigService', () => ({
    loadAppConfig: vi.fn(async () => clone(mocks.config)),
    atomicModifyConfig: vi.fn(async (modify: (config: AppConfig) => AppConfig) => modify(clone(mocks.config!))),
    ensureBundledWorkspace: vi.fn(async () => false),
    ensureManagedCodexProviderDevGateDefault: vi.fn(async () => undefined),
    mergePresetCustomModels: vi.fn((providers: unknown[]) => providers),
}));

vi.mock('./services/providerService', () => ({
    getAllProviders: vi.fn(async () => []),
    loadApiKeys: vi.fn(async () => ({})),
    saveApiKey: vi.fn(),
    deleteApiKey: vi.fn(),
    loadProviderVerifyStatus: vi.fn(async () => ({})),
    saveProviderVerifyStatus: vi.fn(),
    saveCustomProvider: vi.fn(),
    deleteCustomProvider: vi.fn(),
    rebuildAndPersistAvailableProviders: vi.fn(async () => undefined),
    toggleMcpServerEnabled: vi.fn(async () => undefined),
}));
vi.mock('./services/mcpService', () => ({
    toggleMcpServerEnabled: mocks.toggleMcpServerEnabled,
}));

vi.mock('./services/projectService', () => ({
    loadProjects: vi.fn(async () => clone(mocks.projects)),
    saveProjects: vi.fn(async () => undefined),
    addProject: vi.fn(async (path: string) => {
        const project = {
            id: 'project-new',
            name: 'new',
            path,
            lastOpened: new Date().toISOString(),
            providerId: null,
            permissionMode: null,
        } satisfies Project;
        mocks.projects.push(project);
        return clone(project);
    }),
    updateProject: vi.fn(async () => undefined),
    patchProject: vi.fn(async (projectId: string, updates: Partial<Project>) => {
        await new Promise<void>(resolve => { mocks.resolvePatch = resolve; });
        const project = mocks.projects.find(item => item.id === projectId);
        if (!project) return undefined;
        Object.assign(project, updates);
        return clone(project);
    }),
    removeOrHideProject: vi.fn(),
    touchProject: vi.fn(),
}));

vi.mock('./services/agentConfigService', () => ({
    addAgentConfig: vi.fn(async (agent: AgentConfig) => {
        mocks.config!.agents = [...(mocks.config!.agents ?? []), agent];
        // Disk write happened → notify ConfigProvider like atomicModifyConfig does.
        window.dispatchEvent(new Event('hamuna:config-changed'));
    }),
    buildAgentForProject: vi.fn((project: Project) => ({
        id: 'agent-new',
        name: project.name,
        workspacePath: project.path,
        enabled: false,
        channels: [],
        permissionMode: 'plan',
    } satisfies AgentConfig)),
    configureMemoryAutoUpdateTaskForAgent: vi.fn(async () => undefined),
    configureMemoryEvolutionTasksForAgent: vi.fn(async () => undefined),
    ensureAllProjectsHaveAgent: vi.fn(() => ({ changed: false })),
    migrateImBotConfigsToAgents: vi.fn((config: AppConfig) => config),
    persistAgents: vi.fn(async () => undefined),
}));

function Probe() {
    const { config, projects, isLoading } = useConfigData();
    const { addProject } = useConfigActions();
    return (
        <>
            <div data-testid="loading">{String(isLoading)}</div>
            <div data-testid="agent-ids">{(config.agents ?? []).map(agent => agent.id).join(',')}</div>
            <div data-testid="project-count">{projects.length}</div>
            <button type="button" onClick={() => void addProject('/tmp/new')}>add</button>
            <button type="button" onClick={() => void addProject('/tmp/sino', { templateId: 'sino' })}>add-sino</button>
        </>
    );
}

describe('ConfigProvider addProject member creation', () => {
    beforeEach(() => {
        mocks.config = {
            agents: [],
        } as unknown as AppConfig;
        mocks.projects = [];
        mocks.resolvePatch = undefined;
        mocks.toggleMcpServerEnabled.mockClear();
    });

    it('appends the new Agent once even when the config-changed refresh lands first', async () => {
        render(<ConfigProvider><Probe /></ConfigProvider>);
        await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));

        fireEvent.click(screen.getByRole('button', { name: 'add' }));

        // The disk refresh triggered by addAgentConfig lands first with the new agent.
        await waitFor(() => expect(screen.getByTestId('agent-ids')).toHaveTextContent('agent-new'));
        expect(screen.getByTestId('agent-ids').textContent).toBe('agent-new');

        // Now let addProject's post-agent patch finish and update React state.
        mocks.resolvePatch?.();
        await waitFor(() => expect(screen.getByTestId('project-count')).toHaveTextContent('1'));

        expect(screen.getByTestId('agent-ids').textContent).toBe('agent-new');
    });

    it('enables playwright + kb MCP for a Sino template project and stamps the migration marker', async () => {
        render(<ConfigProvider><Probe /></ConfigProvider>);
        await waitFor(() => expect(screen.getByTestId('loading')).toHaveTextContent('false'));

        fireEvent.click(screen.getByRole('button', { name: 'add-sino' }));

        await waitFor(() => expect(mocks.toggleMcpServerEnabled).toHaveBeenCalledWith('playwright', true));
        expect(mocks.toggleMcpServerEnabled).toHaveBeenCalledWith('kb', true);
        await waitFor(() => expect(mocks.resolvePatch).toBeDefined());
        mocks.resolvePatch?.();
        await waitFor(() => expect(mocks.projects[0]?.mcpEnabledServers).toEqual(['playwright', 'kb']));
        expect(mocks.projects[0]?.sinoKbMcpInitializedAt).toBeTruthy();
        await waitFor(() => expect(screen.getByTestId('project-count')).toHaveTextContent('1'));
    });
});
