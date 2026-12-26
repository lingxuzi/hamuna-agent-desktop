import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';

const mocks = vi.hoisted(() => ({
  checkPaths: vi.fn(),
  checkLocalPaths: vi.fn(),
  openImagePreview: vi.fn(),
  openWithDefault: vi.fn(),
  openPathWithDefault: vi.fn(),
  openPathExternal: vi.fn(),
  openInFinder: vi.fn(),
  readPreview: vi.fn(),
  readLocalPreview: vi.fn(),
  readFileAsBlobUrl: vi.fn(),
  readLocalFileAsBlobUrl: vi.fn(),
  onInsertReference: vi.fn(),
  onFilePreviewExternal: vi.fn(),
  onOpenHamunaAgentPreview: vi.fn(),
  writeText: vi.fn(),
}));

vi.mock('@/context/ImagePreviewContext', () => ({
  useImagePreview: () => ({ openPreview: mocks.openImagePreview }),
}));

vi.mock('@/hooks/useWorkspaceFileService', () => ({
  useWorkspaceFileService: () => ({
    isAvailable: true,
    checkPaths: mocks.checkPaths,
    checkLocalPaths: mocks.checkLocalPaths,
    openWithDefault: mocks.openWithDefault,
    openPathWithDefault: mocks.openPathWithDefault,
    openPathExternal: mocks.openPathExternal,
    openInFinder: mocks.openInFinder,
    readPreview: mocks.readPreview,
    readLocalPreview: mocks.readLocalPreview,
    readFileAsBlobUrl: mocks.readFileAsBlobUrl,
    readLocalFileAsBlobUrl: mocks.readLocalFileAsBlobUrl,
  }),
}));

import { FileActionProvider } from '@/context/FileActionContext';

import Markdown from './Markdown';

const WORKSPACE = '/Users/zhihu/Documents/project/mino';
const REL = '.claude/rules/04-MEMORY.md';
const ABS = `${WORKSPACE}/${REL}`;

function renderMarkdown(markdown: string) {
  render(
    <FileActionProvider
      workspacePath={WORKSPACE}
      onInsertReference={mocks.onInsertReference}
      onFilePreviewExternal={mocks.onFilePreviewExternal}
    >
      <Markdown>{markdown}</Markdown>
    </FileActionProvider>,
  );
}

function renderFloatingMarkdown(markdown: string) {
  render(
    <FileActionProvider
      workspacePath={WORKSPACE}
      onInsertReference={mocks.onInsertReference}
      menuProfile="floatingBall"
      onOpenHamunaAgentPreview={mocks.onOpenHamunaAgentPreview}
    >
      <Markdown>{markdown}</Markdown>
    </FileActionProvider>,
  );
}

describe('Markdown inline-code file paths', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.writeText.mockResolvedValue(undefined);
    mocks.checkPaths.mockResolvedValue({ results: {} });
    mocks.checkLocalPaths.mockResolvedValue({ results: {} });
    mocks.readPreview.mockResolvedValue({ name: '04-MEMORY.md', content: '# memory', size: 8 });
    mocks.readLocalPreview.mockResolvedValue({ name: '04-MEMORY.md', content: '# memory', size: 8 });
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText: mocks.writeText },
      configurable: true,
    });
  });

  it('makes a workspace-relative path in backticks an interactive chip and opens it on click', async () => {
    mocks.checkPaths.mockResolvedValue({ results: { [REL]: { exists: true, type: 'file' } } });
    renderMarkdown(`v4 已存到 \`${REL}\` 。`);

    const chip = await waitFor(() => {
      const el = screen.getByText(REL);
      expect(el).toHaveClass('cursor-pointer');
      return el;
    });
    expect(mocks.checkPaths).toHaveBeenCalledWith({ paths: [REL] });
    fireEvent.click(chip);
    await waitFor(() => {
      expect(mocks.onFilePreviewExternal).toHaveBeenCalledWith(expect.objectContaining({
        name: '04-MEMORY.md',
        path: REL,
        content: '# memory',
      }));
    });
  });

  it('opens the action menu on right-click instead of left-click', async () => {
    mocks.checkPaths.mockResolvedValue({ results: { [REL]: { exists: true, type: 'file' } } });
    renderMarkdown(`v4 已存到 \`${REL}\` 。`);

    const chip = await waitFor(() => {
      const el = screen.getByText(REL);
      expect(el).toHaveClass('cursor-pointer');
      return el;
    });
    expect(screen.queryByText('预览')).not.toBeInTheDocument();
    fireEvent.contextMenu(chip);
    expect(screen.getByText('预览')).toBeInTheDocument();
  });

  it('left-clicking a video path plays it in the in-app video overlay', async () => {
    const VIDEO = 'ops/assets/a/final.mp4';
    mocks.checkPaths.mockResolvedValue({ results: { [VIDEO]: { exists: true, type: 'file' } } });
    const revoke = vi.fn();
    mocks.readFileAsBlobUrl.mockResolvedValue({ blobUrl: 'blob:video-1', revoke });
    renderMarkdown(`成片在 \`${VIDEO}\` 。`);

    const chip = await waitFor(() => {
      const el = screen.getByText(VIDEO);
      expect(el).toHaveClass('cursor-pointer');
      return el;
    });
    fireEvent.click(chip);
    await waitFor(() => {
      expect(document.querySelector('video')?.getAttribute('src')).toBe('blob:video-1');
    });
    expect(mocks.openWithDefault).not.toHaveBeenCalled();
  });

  it('detects a bare video filename in backticks as clickable', async () => {
    const VIDEO = 'final.mp4';
    mocks.checkPaths.mockResolvedValue({ results: { [VIDEO]: { exists: true, type: 'file' } } });
    mocks.readFileAsBlobUrl.mockResolvedValue({ blobUrl: 'blob:video-2', revoke: vi.fn() });
    renderMarkdown(`成片：\`${VIDEO}\``);

    const chip = await waitFor(() => {
      const el = screen.getByText(VIDEO);
      expect(el).toHaveClass('cursor-pointer');
      return el;
    });
    fireEvent.click(chip);
    await waitFor(() => expect(mocks.readFileAsBlobUrl).toHaveBeenCalledWith({ path: VIDEO }));
  });

  // Regression: an ABSOLUTE in-workspace path written in backticks used to stay
  // a plain <code> because the absolute form was sent straight to the Rust
  // resolver, which rejects absolute paths. The chip must DISPLAY the absolute
  // text but check existence against the workspace-relative form.
  it('normalizes an in-workspace absolute path in backticks before the existence check', async () => {
    mocks.checkPaths.mockResolvedValue({ results: { [REL]: { exists: true, type: 'file' } } });
    renderMarkdown(`见 \`${ABS}\` 。`);

    const chip = await waitFor(() => {
      const el = screen.getByText(ABS);
      expect(el).toHaveClass('cursor-pointer');
      return el;
    });
    // Backend was hit with the relative form, never the absolute one.
    expect(mocks.checkPaths).toHaveBeenCalledWith({ paths: [REL] });
    expect(mocks.checkPaths).not.toHaveBeenCalledWith({ paths: [ABS] });
    // The chip still shows the original absolute text.
    expect(chip.getAttribute('title')).toBe(`文件: ${ABS}`);

    // 复制 copies the VERBATIM shown text (absolute here) — not the relative
    // action form the menu uses internally for backend calls.
    fireEvent.contextMenu(chip);
    fireEvent.click(screen.getByText('复制'));
    expect(mocks.writeText).toHaveBeenCalledWith(ABS);
  });

  it('leaves an absolute path OUTSIDE the workspace as plain code', async () => {
    const OUTSIDE = '/etc/hosts';
    mocks.checkLocalPaths.mockResolvedValue({ results: { [OUTSIDE]: { exists: false, type: 'file' } } });
    renderMarkdown(`见 \`${OUTSIDE}\` 。`);

    await waitFor(() => expect(mocks.checkLocalPaths).toHaveBeenCalled());
    expect(mocks.checkLocalPaths).toHaveBeenCalledWith({ paths: [OUTSIDE], workspace: WORKSPACE });
    const chip = screen.getByText(OUTSIDE);
    expect(chip).not.toHaveClass('cursor-pointer');
  });

  it('offers 复制 below 预览 and copies the shown text verbatim', async () => {
    mocks.checkPaths.mockResolvedValue({ results: { [REL]: { exists: true, type: 'file' } } });
    renderMarkdown(`v4 已存到 \`${REL}\` 。`);

    const chip = await waitFor(() => {
      const el = screen.getByText(REL);
      expect(el).toHaveClass('cursor-pointer');
      return el;
    });
    fireEvent.contextMenu(chip);

    // 复制 sits directly after 预览 in the menu.
    const labels = screen.getAllByRole('button').map((b) => b.textContent);
    expect(labels).toEqual(['预览', '复制', '引用', '打开', '打开所在文件夹']);

    fireEvent.click(screen.getByText('复制'));
    // Copies exactly the shown text (relative here, as the model wrote it).
    expect(mocks.writeText).toHaveBeenCalledWith(REL);
  });

  it('uses the floating-ball four-action menu profile', async () => {
    mocks.checkPaths.mockResolvedValue({ results: { [REL]: { exists: true, type: 'file' } } });
    renderFloatingMarkdown(`v4 已存到 \`${REL}\` 。`);

    const chip = await waitFor(() => {
      const el = screen.getByText(REL);
      expect(el).toHaveClass('cursor-pointer');
      return el;
    });
    fireEvent.contextMenu(chip);

    const labels = screen.getAllByRole('button').map((b) => b.textContent);
    expect(labels).toEqual(['复制', '引用', '打开所在文件夹', '打开 HamunaAgent 预览']);

    fireEvent.click(screen.getByText('打开 HamunaAgent 预览'));
    expect(mocks.onOpenHamunaAgentPreview).toHaveBeenCalledWith(REL, { displayPath: REL });

    // Left-click opens directly through the companion preview bridge.
    fireEvent.click(chip);
    expect(mocks.onOpenHamunaAgentPreview).toHaveBeenCalledWith(REL, {
      displayPath: REL,
      initialLineNumber: undefined,
    });
  });
});
