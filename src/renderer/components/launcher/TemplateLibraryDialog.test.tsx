/**
 * TemplateLibraryDialog "use existing workspace" mode: picking an existing
 * folder binds the new member to it without copying a template folder.
 */
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const openMock = vi.hoisted(() => vi.fn(async () => '/work/existing-workspace'));
const invokeMock = vi.hoisted(() => vi.fn(async () => {}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({ t: (key: string) => key }),
}));
vi.mock('@tauri-apps/plugin-dialog', () => ({ open: openMock }));
vi.mock('@tauri-apps/api/core', () => ({ invoke: invokeMock }));
vi.mock('@tauri-apps/api/path', () => ({
  homeDir: async () => '/home/u',
  join: async (...parts: string[]) => parts.join('/'),
  basename: async () => 'existing-workspace',
}));
vi.mock('@tauri-apps/plugin-fs', () => ({ exists: async () => true }));
vi.mock('@/config/services/templateService', () => ({
  loadUserTemplates: async () => [],
  addUserTemplate: vi.fn(),
  removeUserTemplate: vi.fn(),
  updateUserTemplate: vi.fn(),
}));
vi.mock('@/hooks/useCloseLayer', () => ({ useCloseLayer: vi.fn() }));
vi.mock('@/utils/browserMock', () => ({ isBrowserDevMode: () => false }));
vi.mock('@/utils/pathDetection', () => ({ shortenPathForDisplay: (p: string) => p }));
vi.mock('@/assets/workspace-icons', () => ({
  ALL_WORKSPACE_ICON_IDS: ['folder-open'],
  DEFAULT_WORKSPACE_ICON: 'folder-open',
}));
vi.mock('./WorkspaceIcon', () => ({ default: () => <span /> }));

import TemplateLibraryDialog from './TemplateLibraryDialog';

beforeEach(() => {
  openMock.mockClear();
  invokeMock.mockClear();
});
afterEach(() => {
  vi.clearAllMocks();
});

describe('TemplateLibraryDialog existing workspace mode', () => {
  it('creates the member on the selected existing folder without template copy', async () => {
    const onCreateWorkspace = vi.fn(async () => {});
    const onClose = vi.fn();
    render(<TemplateLibraryDialog onCreateWorkspace={onCreateWorkspace} onClose={onClose} />);

    fireEvent.click(screen.getByRole('tab', { name: 'templateLibrary.workspaceModeExisting' }));
    fireEvent.click(screen.getByRole('button', { name: 'templateLibrary.pickExistingWorkspace' }));
    await waitFor(() => expect(screen.getByText('/work/existing-workspace')).toBeTruthy());

    fireEvent.click(screen.getByRole('button', { name: /templateLibrary.createAgent/ }));
    await waitFor(() => expect(onCreateWorkspace).toHaveBeenCalledTimes(1));

    expect(invokeMock).not.toHaveBeenCalledWith('cmd_create_workspace_from_bundled_template', expect.anything());
    expect(onCreateWorkspace).toHaveBeenCalledWith(
      '/work/existing-workspace',
      expect.objectContaining({ isBuiltin: true }),
      'existing-workspace',
    );
    expect(onClose).toHaveBeenCalled();
  });

  it('blocks selecting a workspace already configured in the app', async () => {
    const onCreateWorkspace = vi.fn(async () => {});
    render(
      <TemplateLibraryDialog
        onCreateWorkspace={onCreateWorkspace}
        onClose={vi.fn()}
        existingWorkspacePaths={['/work/existing-workspace']}
      />,
    );

    fireEvent.click(screen.getByRole('tab', { name: 'templateLibrary.workspaceModeExisting' }));
    fireEvent.click(screen.getByRole('button', { name: 'templateLibrary.pickExistingWorkspace' }));
    await waitFor(() => expect(screen.getByText('templateLibrary.existingWorkspaceInUse')).toBeTruthy());

    const createButton = screen.getByRole('button', { name: /templateLibrary.createAgent/ }) as HTMLButtonElement;
    expect(createButton.disabled).toBe(true);
  });
});
