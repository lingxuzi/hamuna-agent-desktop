// Unit tests for src/server/plugins/bundled-seed.ts
//
// The seed's whole job is the merge contract, so every test here writes a
// config, runs the seed, and asserts what landed on disk:
//   - absent id          → row added AND enabled
//   - present id         → product fields refreshed, user's enabled flag kept
//   - same name, other id→ user's own install untouched
//   - up-to-date         → no write at all
//   - no bundle on disk  → silent no-op (older builds must still boot)
//   - installPath        → realpath'd (AppImage remounts; a stale path is
//                          silently dropped by getEnabledPluginSdkConfigs)
//
// The bundle root and the manifest reader are mocked so the tests don't
// depend on `bundled-plugins/` being staged in the checkout.

import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const BUNDLE_ROOT = { value: '' as string | null };

vi.mock('../utils/runtime', () => ({
  getBundledTopLevelResourcePath: (sub: string) => {
    if (sub !== 'bundled-plugins') return null;
    return BUNDLE_ROOT.value;
  },
}));

vi.mock('./manifest', () => ({
  readPluginManifestFromDir: () => ({
    name: 'lemo-opuscar',
    version: '1.0.0',
    description: '代码渲染出片',
    author: { name: 'hamuna' },
    license: 'MIT AND CC-BY-NC-4.0',
  }),
}));

import { bundledPluginId, seedBundledPlugins } from './bundled-seed';
import * as adminConfig from '../utils/admin-config';

const ID = 'lemo-opuscar@bundled';

let tempHome = '';
let originalHome: string | undefined;
let originalUserProfile: string | undefined;

function writeUserConfig(cfg: Record<string, unknown>): void {
  const dir = join(tempHome, '.hamuna');
  if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'config.json'), JSON.stringify(cfg, null, 2), 'utf8');
}

function readUserConfig(): Record<string, unknown> {
  return JSON.parse(readFileSync(join(tempHome, '.hamuna', 'config.json'), 'utf8'));
}

function pluginsOf(cfg: Record<string, unknown>): Array<Record<string, unknown>> {
  return (cfg.plugins as Array<Record<string, unknown>> | undefined) ?? [];
}

function flushAsync(): Promise<void> {
  return new Promise((r) => setImmediate(r));
}

beforeEach(() => {
  tempHome = mkdtempSync(join(tmpdir(), 'hamuna-plugin-seed-'));
  originalHome = process.env.HOME;
  originalUserProfile = process.env.USERPROFILE;
  process.env.HOME = tempHome;
  process.env.USERPROFILE = tempHome;

  // A plausible bundle tree: the seed requires .claude-plugin/plugin.json.
  const bundleRoot = join(tempHome, 'bundle');
  mkdirSync(join(bundleRoot, 'lemo-opuscar', '.claude-plugin'), { recursive: true });
  writeFileSync(join(bundleRoot, 'lemo-opuscar', '.claude-plugin', 'plugin.json'), '{}');
  BUNDLE_ROOT.value = bundleRoot;
});

afterEach(() => {
  if (tempHome && existsSync(tempHome)) rmSync(tempHome, { recursive: true, force: true });
  if (originalHome === undefined) delete process.env.HOME;
  else process.env.HOME = originalHome;
  if (originalUserProfile === undefined) delete process.env.USERPROFILE;
  else process.env.USERPROFILE = originalUserProfile;
  BUNDLE_ROOT.value = '';
  vi.restoreAllMocks();
});

describe('bundledPluginId', () => {
  it('suffixes the id so a user install of the same upstream plugin coexists', () => {
    expect(bundledPluginId()).toBe(ID);
    expect(bundledPluginId('other')).toBe('other@bundled');
  });
});

describe('seedBundledPlugins', () => {
  it('adds the row and turns it on when the id is absent', async () => {
    writeUserConfig({ plugins: [], enabledPlugins: {} });
    seedBundledPlugins();
    await flushAsync();

    const cfg = readUserConfig();
    const rows = pluginsOf(cfg);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: ID,
      name: 'lemo-opuscar',
      source: 'local',
      version: '1.0.0',
      license: 'MIT AND CC-BY-NC-4.0',
      builtin: true,
    });
    // realpath'd, and no symlink segment left in it
    expect(String(rows[0]!.installPath)).toContain(join('bundle', 'lemo-opuscar'));
    expect((cfg.enabledPlugins as Record<string, boolean>)[ID]).toBe(true);
  });

  it('refreshes product fields but keeps the user turning it off', async () => {
    writeUserConfig({
      plugins: [
        {
          id: ID,
          name: 'lemo-opuscar',
          source: 'local',
          installPath: '/stale/path',
          version: '0.9.0',
          description: 'old',
          installedAt: '2025-01-01T00:00:00.000Z',
          builtin: true,
        },
      ],
      enabledPlugins: { [ID]: false },
    });
    seedBundledPlugins();
    await flushAsync();

    const cfg = readUserConfig();
    const row = pluginsOf(cfg)[0]!;
    expect(row.version).toBe('1.0.0');
    expect(row.description).toBe('代码渲染出片');
    expect(String(row.installPath)).not.toBe('/stale/path');
    // user's decision + first-seen timestamp survive
    expect((cfg.enabledPlugins as Record<string, boolean>)[ID]).toBe(false);
    expect(row.installedAt).toBe('2025-01-01T00:00:00.000Z');
  });

  it('does not touch a user install of the same upstream plugin', async () => {
    writeUserConfig({
      plugins: [
        { id: 'lemo-opuscar@local', name: 'lemo-opuscar', source: 'local', installPath: '/user/path' },
      ],
      enabledPlugins: {},
    });
    seedBundledPlugins();
    await flushAsync();

    const cfg = readUserConfig();
    const ids = pluginsOf(cfg).map((p) => p.id).sort();
    expect(ids).toEqual([ID, 'lemo-opuscar@local']);
    const user = pluginsOf(cfg).find((p) => p.id === 'lemo-opuscar@local')!;
    expect(user.installPath).toBe('/user/path');
    expect(user.builtin).toBeUndefined();
  });

  it('writes nothing when the row is already current', async () => {
    seedBundledPlugins();
    await flushAsync();
    const first = readUserConfig();

    const spy = vi.spyOn(adminConfig, 'atomicModifyConfig');
    seedBundledPlugins();
    await flushAsync();

    expect(spy).not.toHaveBeenCalled();
    expect(readUserConfig()).toEqual(first);
  });

  it('is a no-op when the bundle is not on disk', async () => {
    BUNDLE_ROOT.value = null;
    writeUserConfig({ plugins: [] });
    seedBundledPlugins();
    await flushAsync();
    expect(pluginsOf(readUserConfig())).toHaveLength(0);
  });

  it('skips a bundle dir without plugin.json instead of registering a broken row', async () => {
    rmSync(join(BUNDLE_ROOT.value!, 'lemo-opuscar', '.claude-plugin', 'plugin.json'));
    writeUserConfig({ plugins: [] });
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    seedBundledPlugins();
    await flushAsync();

    expect(pluginsOf(readUserConfig())).toHaveLength(0);
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('缺少 .claude-plugin/plugin.json'));
  });

  it('swallows a config-lock failure so startup is not blocked', async () => {
    writeUserConfig({ plugins: [] });
    vi.spyOn(adminConfig, 'atomicModifyConfig').mockRejectedValueOnce(
      new adminConfig.ConfigBusyError(),
    );
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    seedBundledPlugins();
    await flushAsync();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining('写入配置失败'), expect.anything());
  });
});
