// Bundled plugin auto-registration — runs at sidecar startup so a plugin that
// ships inside the installer is present and enabled on first launch without
// the user installing it by hand.
//
// Why a seed instead of a "builtin" branch inside installPlugin: installPlugin
// copies the plugin tree into ~/.hamuna/plugins/<name>/ and 409s when the
// target exists. A bundled plugin already lives in the app bundle
// (Resources/bundled-plugins/), which is the right place for it — copying it
// out every launch would duplicate the tree and, on macOS, write into a
// code-signed bundle. The seed only writes the *index row* (AppConfig.plugins)
// pointing at the in-bundle directory.
//
// Merge contract (mirrors src/server/mcp-bundled-seed.ts):
//   - id absent            → ADD the entry, enabledPlugins[id] = true
//   - id present           → refresh product fields (installPath / version /
//                            description / author / homepage / repository /
//                            license); keep the user's installedAt and the
//                            enabledPlugins[id] decision (a user who turned it
//                            off stays off — flipping back is a UI action)
//   - same name, other id  → untouched (a user-installed `lemo-opuscar@local`
//                            coexists; ids differ so neither shadows the other)
//
// installPath is recomputed every launch and realpath'd: AppImage mounts at a
// new path each run, and `getEnabledPluginSdkConfigs` hard-checks
// `realpath(installPath) === installPath` — a stale path is silently skipped.
//
// Failure semantics: best-effort. A missing bundle must NOT stop the sidecar;
// the plugin simply won't appear.

import { existsSync, lstatSync, realpathSync } from 'node:fs';
import { join } from 'node:path';
import { atomicModifyConfig, loadConfig } from '../utils/admin-config';
import { getBundledTopLevelResourcePath } from '../utils/runtime';
import type { PluginEntry } from '../../shared/types/plugin';
import { readPluginManifestFromDir } from './manifest';

/** Directory name under the bundle root; also the on-disk folder name. */
const BUNDLED_PLUGIN_DIR = 'lemo-opuscar';

/**
 * Id suffix that keeps a bundled plugin from colliding with a user install of
 * the same upstream plugin. `PluginSourceType` stays `'local'` — introducing a
 * `'bundled'` source would force every existing switch over `source` to grow a
 * branch for a case that behaves identically to a local directory.
 */
const BUNDLED_ID_SUFFIX = '@bundled';

/** Fields the seed owns. Anything else on an existing entry is preserved. */
const PRODUCT_FIELDS = [
  'name', 'source', 'sourceUrl', 'installPath', 'version',
  'description', 'author', 'homepage', 'repository', 'license', 'builtin',
] as const;

export function bundledPluginId(name = BUNDLED_PLUGIN_DIR): string {
  return `${name}${BUNDLED_ID_SUFFIX}`;
}

/**
 * Absolute path to the bundled plugin dir, or null when the bundle predates
 * this feature (older builds / dev checkout without the directory).
 *
 * Uses `getBundledTopLevelResourcePath` (walks up to the repo root in dev),
 * NOT `getBundledResourcePath` (which only knows `src-tauri/resources/`).
 */
export function resolveBundledPluginDir(name = BUNDLED_PLUGIN_DIR): string | null {
  const root = getBundledTopLevelResourcePath('bundled-plugins');
  if (!root) return null;
  const dir = join(root, name);
  if (!existsSync(dir)) return null;
  // The SDK loader rejects symlinked plugin roots; store the canonical path so
  // `realpath(installPath) === installPath` holds for every install layout.
  try {
    if (lstatSync(dir).isSymbolicLink()) return null;
    return realpathSync(dir);
  } catch {
    return null;
  }
}

function mergeEntry(bundled: PluginEntry, existing: PluginEntry): PluginEntry {
  const next: PluginEntry = { ...existing, ...bundled };
  // Keep the user's first-seen timestamp; the bundled row has no meaningful one.
  next.installedAt = existing.installedAt || bundled.installedAt;
  return next;
}

function productFieldsDiffer(a: PluginEntry, b: PluginEntry): boolean {
  for (const f of PRODUCT_FIELDS) {
    const av = (a as unknown as Record<string, unknown>)[f];
    const bv = (b as unknown as Record<string, unknown>)[f];
    if (JSON.stringify(av) !== JSON.stringify(bv)) return true;
  }
  return false;
}

interface MergePlan {
  next: PluginEntry[];
  added: boolean;
  upgraded: boolean;
}

function planMerge(bundled: PluginEntry, existing: PluginEntry[]): MergePlan {
  const idx = existing.findIndex((e) => e.id === bundled.id);
  if (idx === -1) {
    return { next: [...existing, bundled], added: true, upgraded: false };
  }
  const cur = existing[idx]!;
  if (!productFieldsDiffer(bundled, cur)) {
    return { next: existing, added: false, upgraded: false };
  }
  const next = existing.slice();
  next[idx] = mergeEntry(bundled, cur);
  return { next, added: false, upgraded: true };
}

function buildBundledEntry(name: string, installPath: string): PluginEntry {
  const manifest = readPluginManifestFromDir(installPath);
  return {
    id: bundledPluginId(name),
    name,
    source: 'local',
    sourceUrl: `bundled:${name}`,
    installPath,
    version: manifest?.version,
    description: manifest?.description,
    author: manifest?.author?.name,
    homepage: manifest?.homepage,
    repository: manifest?.repository,
    license: manifest?.license,
    installedAt: new Date().toISOString(),
    builtin: true,
  };
}

/**
 * Register / refresh every bundled plugin. Call once at sidecar startup, after
 * `ensurePluginsDirs()`. Never throws.
 */
export function seedBundledPlugins(): void {
  const installPath = resolveBundledPluginDir();
  if (!installPath) {
    // Expected on builds that predate the bundle, and on a dev checkout where
    // the resources weren't staged. Not an error.
    return;
  }
  if (!existsSync(join(installPath, '.claude-plugin', 'plugin.json'))) {
    console.warn(`[plugin-seed] ${installPath} 缺少 .claude-plugin/plugin.json，跳过`);
    return;
  }

  const bundled = buildBundledEntry(BUNDLED_PLUGIN_DIR, installPath);

  // Fast path: synchronous read, no lock. atomicModifyConfig re-reads under its
  // own lock below, so a race here only costs one wasted plan.
  const config = loadConfig();
  const existing = (config.plugins as PluginEntry[] | undefined) ?? [];
  const preview = planMerge(bundled, existing);
  const enabledMap = (config.enabledPlugins as Record<string, boolean> | undefined) ?? {};
  if (!preview.added && !preview.upgraded && enabledMap[bundled.id] === true) {
    return;
  }

  atomicModifyConfig((cfg) => {
    const cur = (cfg.plugins as PluginEntry[] | undefined) ?? [];
    const plan = planMerge(bundled, cur);
    const enabled = { ...((cfg.enabledPlugins as Record<string, boolean> | undefined) ?? {}) };
    let changed = plan.added || plan.upgraded;
    // Only ADD turns the plugin on. An existing entry's enabled flag is the
    // user's decision and survives upgrades (same rule as MCP seeds).
    if (plan.added && enabled[bundled.id] === undefined) {
      enabled[bundled.id] = true;
      changed = true;
    }
    if (!changed) return cfg;
    console.log(
      `[plugin-seed] ${plan.added ? '注册' : '刷新'}内置插件 ${bundled.id} → ${installPath}`,
    );
    return { ...cfg, plugins: plan.next, enabledPlugins: enabled };
  }).catch((err) => {
    // ConfigBusyError / FileBusyError — the next startup retries and the user
    // can still toggle the plugin in Settings.
    console.warn('[plugin-seed] 写入配置失败（下次启动重试）:', err);
  });
}
