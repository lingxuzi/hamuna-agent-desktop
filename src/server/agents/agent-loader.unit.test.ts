import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';

import { loadEnabledAgents, scanAgents } from './agent-loader';

const roots: string[] = [];

function makeRoot(): string {
  const dir = mkdtempSync(join(tmpdir(), 'hamuna-agent-loader-'));
  roots.push(dir);
  return dir;
}

function writeAgent(filePath: string, name: string, description: string, body: string): void {
  mkdirSync(join(filePath, '..'), { recursive: true });
  writeFileSync(
    filePath,
    `---\nname: ${name}\ndescription: ${description}\n---\n\n${body}\n`,
    'utf-8',
  );
}

afterEach(() => {
  for (const root of roots.splice(0)) rmSync(root, { recursive: true, force: true });
});

describe('loadEnabledAgents', () => {
  it('reuses scanned content for SDK definitions and honours workspace disable flags', () => {
    const root = makeRoot();
    const projectRoot = join(root, 'project');
    const projectAgentsDir = join(projectRoot, '.claude', 'agents');
    const userAgentsDir = join(root, 'user-agents');

    writeAgent(join(projectAgentsDir, 'local-a', 'local-a.md'), 'local-a', 'Local A', 'local prompt body');
    writeAgent(join(projectAgentsDir, 'off-agent', 'off-agent.md'), 'off-agent', 'Disabled', 'off body');
    writeAgent(join(userAgentsDir, 'shared.md'), 'shared', 'Global shadowed', 'global body');
    writeAgent(join(userAgentsDir, 'global-only.md'), 'global-only', 'Global only', 'global only body');
    writeAgent(join(userAgentsDir, 'local-a.md'), 'local-a', 'Global duplicate', 'should be skipped');
    // Doc without frontmatter is silently skipped.
    writeFileSync(join(userAgentsDir, 'README.md'), '# Docs\n', 'utf-8');

    writeFileSync(
      join(projectAgentsDir, '_workspace.json'),
      JSON.stringify({ local: { 'off-agent': { enabled: false } }, global_refs: {} }),
      'utf-8',
    );

    const agents = loadEnabledAgents(projectAgentsDir, userAgentsDir);

    expect(Object.keys(agents).sort()).toEqual(['global-only', 'local-a', 'shared']);
    expect(agents['shared']).toMatchObject({ scope: 'user', folderName: 'shared', prompt: 'global body' });
    expect(agents['local-a']).toMatchObject({
      description: 'Local A',
      prompt: 'local prompt body',
      scope: 'project',
      folderName: 'local-a',
    });
    expect(agents['global-only']).toMatchObject({
      description: 'Global only',
      prompt: 'global only body',
      scope: 'user',
      folderName: 'global-only',
    });
  });

  it('keeps folder layout precedence over flat layout with the same folderName', () => {
    const root = makeRoot();
    const userAgentsDir = join(root, 'user-agents');
    writeAgent(join(userAgentsDir, 'reviewer.md'), 'reviewer-flat', 'Flat layout', 'flat body');
    writeAgent(join(userAgentsDir, 'reviewer', 'reviewer.md'), 'reviewer-folder', 'Folder layout', 'folder body');

    const scanned = scanAgents(userAgentsDir, 'user');
    expect(scanned.map(a => a.folderName)).toEqual(['reviewer']);
    expect(scanned[0]).toMatchObject({ layout: 'folder', description: 'Folder layout' });

    const agents = loadEnabledAgents('', userAgentsDir);
    expect(agents['reviewer-folder']).toMatchObject({ prompt: 'folder body', folderName: 'reviewer' });
  });

  it('respects global_refs disable flags', () => {
    const root = makeRoot();
    const projectRoot = join(root, 'project');
    const projectAgentsDir = join(projectRoot, '.claude', 'agents');
    const userAgentsDir = join(root, 'user-agents');

    writeAgent(join(userAgentsDir, 'muted', 'muted.md'), 'muted', 'Muted', 'muted body');
    mkdirSync(projectAgentsDir, { recursive: true });
    writeFileSync(
      join(projectAgentsDir, '_workspace.json'),
      JSON.stringify({ local: {}, global_refs: { muted: { enabled: false } } }),
      'utf-8',
    );

    expect(loadEnabledAgents(projectAgentsDir, userAgentsDir)).toEqual({});
  });
});
