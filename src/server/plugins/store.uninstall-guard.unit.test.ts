// Uninstall guard for bundled plugins.
//
// `uninstallPlugin` ends with `removeInstallPath(entry.installPath)`. For a
// plugin that ships inside the installer that path is `Resources/bundled-plugins/<name>/`
// — inside the app bundle. Deleting it on Windows really removes files the
// installer owns (the running app keeps going from memory, the next launch is
// broken); on macOS it breaks the code signature.
//
// Two layers, both tested here:
//   1. `builtin: true` on the entry (written by the seed)
//   2. installPath under the bundle root — the backstop for when someone edits
//      `builtin` out of the user-writable config.json
//
// What must NOT be blocked: toggling it off. That is a user decision, stored in
// `enabledPlugins`, and never touches the bundle.

import { existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const BUNDLE_ROOT = { value: '' as string | null };

vi.mock('../utils/runtime', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../utils/runtime')>()),
  getBundledTopLevelResourcePath: (sub: string) => (sub === 'bundled-plugins' ? BUNDLE_ROOT.value : null),
}));

import { PluginStoreError, uninstallPlugin } from './store';

let tempHome = '';
let originalHome: string | undefined;
let originalUserProfile: string | undefined;

function writeUserConfig(cfg: Record<string, unknown>): void {
  const dir = join(tempHome, '.hamuna');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'config.json'), JSON.stringify(cfg, null, 2), 'utf8');
}

beforeEach(() => {
  tempHome = mkdtempSync(join(tmpdir(), 'hamuna-plugin-guard-'));
  originalHome = process.env.HOME;
  originalUserProfile = process.env.USERPROFILE;
  process.env.HOME = tempHome;
  process.env.USERPROFILE = tempHome;

  BUNDLE_ROOT.value = join(tempHome, 'bundle', 'bundled-plugins');
  mkdirSync(join(BUNDLE_ROOT.value, 'lemo-opuscar'), { recursive: true });
  writeFileSync(join(BUNDLE_ROOT.value, 'lemo-opuscar', 'plugin.json'), '{}');
});

afterEach(() => {
  if (tempHome && existsSync(tempHome)) rmSync(tempHome, { recursive: true, force: true });
  if (originalHome === undefined) delete process.env.HOME;
  else process.env.HOME = originalHome;
  if (originalUserProfile === undefined) delete process.env.USERPROFILE;
  else process.env.USERPROFILE = originalUserProfile;
  BUNDLE_ROOT.value = '';
});

describe('uninstallPlugin — bundled plugin guard', () => {
  it('refuses when the entry is flagged builtin, and leaves the bundle intact', async () => {
    writeUserConfig({
      plugins: [{
        id: 'lemo-opuscar@bundled',
        name: 'lemo-opuscar',
        source: 'local',
        installPath: join(BUNDLE_ROOT.value!, 'lemo-opuscar'),
        installedAt: '2026-01-01T00:00:00.000Z',
        builtin: true,
      }],
      enabledPlugins: { 'lemo-opuscar@bundled': true },
    });

    const err = await uninstallPlugin('lemo-opuscar@bundled').then(
      () => null,
      (e: unknown) => e,
    );

    expect(err).toBeInstanceOf(PluginStoreError);
    expect((err as PluginStoreError).code).toBe('BUNDLED_PLUGIN');
    // The whole point: the directory inside the app bundle still exists.
    expect(existsSync(join(BUNDLE_ROOT.value!, 'lemo-opuscar', 'plugin.json'))).toBe(true);
  });

  it('refuses by path when the builtin flag was stripped from config.json', async () => {
    // `builtin` lives in user-writable config.json. Deleting the flag must not
    // turn a bundle path into a deletable one.
    writeUserConfig({
      plugins: [{
        id: 'lemo-opuscar@bundled',
        name: 'lemo-opuscar',
        source: 'local',
        installPath: join(BUNDLE_ROOT.value!, 'lemo-opuscar'),
        installedAt: '2026-01-01T00:00:00.000Z',
      }],
      enabledPlugins: {},
    });

    await expect(uninstallPlugin('lemo-opuscar@bundled')).rejects.toMatchObject({
      code: 'BUNDLED_PLUGIN',
    });
    expect(existsSync(join(BUNDLE_ROOT.value!, 'lemo-opuscar', 'plugin.json'))).toBe(true);
  });

  it('still uninstalls a plugin outside the bundle', async () => {
    // Control: the guard must not swallow every uninstall.
    const userPath = join(tempHome, '.hamuna', 'plugins', 'mine');
    mkdirSync(userPath, { recursive: true });
    writeUserConfig({
      plugins: [{
        id: 'mine@local',
        name: 'mine',
        source: 'local',
        installPath: userPath,
        installedAt: '2026-01-01T00:00:00.000Z',
      }],
      enabledPlugins: { 'mine@local': true },
    });

    await expect(uninstallPlugin('mine@local')).resolves.toMatchObject({
      removed: { id: 'mine@local' },
    });
    expect(existsSync(userPath)).toBe(false);
  });
});
