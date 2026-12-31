// Cross-platform esbuild driver for the three Node bundles we ship
// (server, plugin-bridge, CLI).
//
// Why this script exists: the previous inline `npm run build:*` commands
// embedded the esbuild banner via `--banner:js='...'` with single quotes.
// That worked under bash/zsh on macOS/Linux but **broke under Windows
// `cmd.exe`**, which doesn't recognise single quotes — it just split the
// banner arg on whitespace, and esbuild aborted with:
//
//   ✘ ERROR  Must use "outdir" when there are multiple input files
//
// Switching to the JS API removes shell-quoting entirely and gives us
// one source of truth for everything that defines a Node bundle: entry,
// banner, format, externals, sourcemap. Per-target post-build steps
// (e.g. CLI launcher copy, server-side hardcoded-path validation) live
// here too — used to be duplicated across build_macos.sh / build_linux.sh
// / build_windows.ps1, now centralised so a missed update can't ship a
// half-fixed bundle.

import { build } from 'esbuild';
import { existsSync } from 'node:fs';
import { copyFile, readFile, mkdir, readdir, rm } from 'node:fs/promises';
import { dirname, join } from 'node:path';

// Read package.json version once and inject as a compile-time constant.
// This is the ONLY way `hamuna version` can show the real shipped
// version in production: the runtime `process.env.npm_package_version`
// is set by `npm run …` (dev), not by Tauri's sidecar spawn (prod), so
// without compile-time injection the admin-api falls back to a stale
// hardcoded string. Issue #149 follow-up — users couldn't tell whether
// they were running the patched build.
const PKG_VERSION = JSON.parse(
  await readFile(new URL('../package.json', import.meta.url), 'utf8'),
).version;

// Banner content kept as plain string literals here — no shell parsing
// involved, so single/double quotes mean what they say.
//
// Aliasing `createRequire` here is load-bearing, not stylistic: at least one
// bundled source file (`src/server/utils/imageResize.ts`) uses
// `import { createRequire } from 'module'` at top level, and esbuild keeps
// that import literally in the output. If our banner *also* binds the bare
// name `createRequire`, Node ≥22's ESM loader rejects the module on first
// load with `SyntaxError: Identifier 'createRequire' has already been
// declared` — Sidecar dies before answering /health, the renderer hangs at
// "loading history". A unique alias here permanently sidesteps the
// collision regardless of how many depths-deep deps re-import the symbol.
const ESM_INTEROP_BANNER =
  'import { createRequire as __myAgentsCreateRequire } from "module"; const require = __myAgentsCreateRequire(import.meta.url);';
const CLI_SHEBANG_BANNER = '#!/usr/bin/env node';

const TARGETS = {
  server: {
    // Splitting keeps the initial parse small: only the statically reachable
    // graph loads with the entry (~2MB instead of the full 13MB bundle), while
    // the heavy lazy imports (pdfjs, xlsx, typegraph, SDK, undici) stay in
    // content-hashed chunks loaded on demand. Every sidecar process used to
    // parse and retain the entire 13MB source just to answer /health — measured
    // 273ms / 136MB RSS before vs 146ms / 92MB RSS after per sidecar.
    entryPoints: { 'server-dist': 'src/server/index.ts' },
    outfile: 'src-tauri/resources/server-dist.js',
    outdir: 'src-tauri/resources',
    splitting: true,
    chunkNames: 'server-chunks/[name]-[hash]',
    format: 'esm',
    // Chunk maps would be packed with the directory resource mapping; the
    // previous single-file map was never shipped either (not in tauri.conf).
    sourcemap: false,
    banner: { js: ESM_INTEROP_BANNER },
    // NEVER inline these into the ESM bundle. Both are CJS and resolve native
    // files relative to `__dirname` (better-sqlite3 → prebuilds/*.node,
    // jieba-wasm → jieba_rs_wasm_bg.wasm); inlined into ESM, `__dirname`
    // doesn't exist (ReferenceError) AND the .node/.wasm files aren't beside
    // the bundle anyway. Ship them as a real node_modules root instead:
    // setup-kb-runtime.mjs + tauri.conf `"kb-runtime": "node_modules"`.
    // Keep this list in sync with KB_RUNTIME_PACKAGES in that script.
    external: ['better-sqlite3', 'jieba-wasm'],
    /** Post-build: catch hardcoded `__dirname = "<dev-machine path>"` leaks.
     *  esbuild treats a top-level `__dirname` as a compile-time constant; the
     *  source must use `import.meta.url` / `getScriptDir()` instead. If anyone
     *  regresses that contract, fail the build here so the bad bundle never
     *  ships (used to be a separate `grep` step in each .sh / .ps1 build
     *  script — three near-identical copies before the consolidation).
     */
    postBuild: async (outfile) => {
      const chunkDir = join(dirname(outfile), 'server-chunks');
      const filesToCheck = [outfile];
      if (existsSync(chunkDir)) {
        for (const name of await readdir(chunkDir)) {
          if (name.endsWith('.js')) filesToCheck.push(join(chunkDir, name));
        }
      }
      for (const file of filesToCheck) {
        const code = await readFile(file, 'utf8');
        // Match Mac/Linux absolute (`/Users/...`, `/home/...`) and Windows
        // (`C:\...` or forward-slash form `C:/...`, both upper- and lower-
        // case drives) — esbuild has been observed to emit either slash
        // style on Windows depending on path-normalize internals.
        const m = code.match(/var __dirname = "((?:\/Users|\/home|[A-Za-z]:[\\/])[^"]+)"/);
        if (m) {
          console.error(
            `✘ ${file}: hardcoded __dirname → ${m[1]}\n` +
              `  Source must use import.meta.url / utils.getScriptDir(), not __dirname.`,
          );
          process.exit(1);
        }
      }

      // MiniApp worker-thread entries are **separate bundles**, not part of
      // server-dist.js. Each kind's `entryPath` is loaded by `new Worker(...)`,
      // which needs a real file on disk — so they must be emitted next to the
      // server bundle. Nothing in the import graph reaches
      // `worker-entry-*.ts` (the entries are loaded by *path*, never
      // imported), so esbuild cannot follow them into the main bundle and this
      // second pass is the only thing that produces them.
      //
      // This was silently missing: `npm run build:server` succeeded, and every
      // test passed, while `worker-entry-git-graph.js` existed nowhere on
      // disk. `new Worker(<missing path>)` does NOT throw — it returns a
      // Worker that emits `error` asynchronously — so `pool.spawn()` reported
      // success and handed the MiniApp a worker id that could never answer.
      // Both worker MiniApps were dead in production with no failing signal.
      // Wipe the previously-emitted worker entries before building, matched by
      // pattern rather than by list. Two earlier shapes of this clean both failed
      // the same way: inside the build loop it disappears when a kind is dropped
      // from that loop, and driven by a shared `workerKinds` variable it
      // disappears for the same reason — the one mutation that matters edits the
      // very list the clean reads. Either way the artifact left by the *previous*
      // build is still on disk, `verify-miniapp-workers` finds a file at
      // `entryPath`, reports success, and both worker MiniApps are dead again
      // with no signal anywhere. A pattern has no list to go stale, so whatever
      // this build fails to produce is simply absent afterwards, and the
      // independent check fails for the real reason.
      const resDir = dirname(outfile);
      for (const name of await readdir(resDir)) {
        if (/^worker-entry-.*\.js$/.test(name)) await rm(join(resDir, name), { force: true });
      }

      for (const kind of ['git-graph', 'file-explorer']) {
        const entry = `src/server/miniapp-worker/worker-entry-${kind}.ts`;
        // `outdir` (not `outfile`): the entry is the only input, but esbuild
        // keeps the name it derives from the entry unless told otherwise, and
        // an explicit `outfile` is what makes the emitted filename exactly
        // match what `entryPath` joins.
        const workerOut = join(dirname(outfile), `worker-entry-${kind}.js`);
        await build({
          bundle: true,
          platform: 'node',
          target: 'node22',
          format: 'esm',
          sourcemap: false,
          entryPoints: [entry],
          outfile: workerOut,
          // Same CJS natives the sidecar can't inline: they resolve real files
          // relative to their own location inside `kb-runtime/node_modules`.
          external: ['better-sqlite3', 'jieba-wasm'],
          banner: { js: ESM_INTEROP_BANNER },
        });
        console.log(`  ↳ built ${entry} → ${workerOut}`);
      }
    },
  },
  bridge: {
    entryPoints: ['src/server/plugin-bridge/index.ts'],
    // `.mjs` is load-bearing, not stylistic. Plugin Bridge is spawned with
    // `--import tsx/esm` so tsx's loader hooks see every module load. When
    // the bundle lives somewhere with no `package.json` above declaring
    // `"type": "module"` (e.g. a Windows production install at
    // `C:\Users\hackl\AppData\Local\HamunaAgent\`), Node's default classifier
    // returns `format: "commonjs"` for the `.js` entry. tsx's hook then
    // detects ESM syntax in the CJS-classified file, transpiles it to CJS
    // via esbuild, and re-serves it as a `data:text/javascript` URL — which
    // ends up triggering an ERR_REQUIRE_CYCLE_MODULE on the still-loading
    // entry. Renaming the output to `.mjs` short-circuits the whole path:
    // Node treats `.mjs` as ESM unconditionally per spec, tsx's CJS branch
    // never fires. Verified against a real Windows 0.2.0 install log.
    // server-dist.js stays `.js` because the sidecar spawn doesn't pass
    // `--import` (no tsx in the chain), so the same trap doesn't apply.
    outfile: 'src-tauri/resources/plugin-bridge-dist.mjs',
    format: 'esm',
    sourcemap: true,
    banner: { js: ESM_INTEROP_BANNER },
    external: ['openclaw'],
  },
  cli: {
    entryPoints: ['src/cli/hamuna.ts'],
    outfile: 'src-tauri/resources/cli/hamuna.js',
    format: 'cjs',
    sourcemap: false,
    banner: { js: CLI_SHEBANG_BANNER },
    /** Post-build: drop the Windows launcher next to the bundle. Rust's
     *  `cmd_sync_cli` reads `resources/cli/hamuna.js` AND `hamuna.cmd`,
     *  so both have to be present in every release artifact regardless of
     *  the host OS doing the build. Doing the copy here means a single
     *  `npm run build:cli` invocation produces a complete CLI deliverable —
     *  no follow-up shell step in mac/linux/windows builders.
     */
    postBuild: async () => {
      const src = 'src/cli/hamuna.cmd';
      const dst = 'src-tauri/resources/cli/hamuna.cmd';
      await copyFile(src, dst);
      console.log(`  ↳ copied ${src} → ${dst}`);
    },
  },
};

const targetName = process.argv[2];
const cfg = TARGETS[targetName];
if (!cfg) {
  const known = Object.keys(TARGETS).join(', ');
  console.error(`Usage: node scripts/esbuild-bundle.mjs <${known}>`);
  process.exit(1);
}

// Ensure the outfile's directory exists. esbuild creates the file but
// requires the parent dir; on a clean checkout (or after `cargo clean`
// nuked target/), `src-tauri/resources/cli/` may not exist yet.
await mkdir(dirname(cfg.outfile), { recursive: true });

// Splitting outputs content-hashed chunks. Without wiping the directory first,
// chunks from older builds linger and get packed into the app bundle forever.
if (cfg.splitting) await rm(join(cfg.outdir, 'server-chunks'), { recursive: true, force: true });

await build({
  bundle: true,
  platform: 'node',
  target: 'node22',
  define: {
    // Compile-time version constant. Replaces `process.env.npm_package_version`
    // fallbacks across the codebase so `hamuna version` reports the real
    // shipped build instead of a stale hardcoded string in production.
    __HAMUNA_VERSION__: JSON.stringify(PKG_VERSION),
  },
  // `postBuild` is our own hook — strip it before handing config to esbuild.
  // `outfile` is only our nominal entry path (logging / postBuild); esbuild
  // rejects outfile + splitting, so drop it when outdir drives the output.
  ...(({ postBuild: _strip, outfile: _outfile, ...rest }) => rest)(cfg),
});

if (cfg.postBuild) {
  await cfg.postBuild(cfg.outfile);
}

console.log(`✓ ${targetName} → ${cfg.outfile}`);
