// Hamuna / Sino 适配：render.mjs 与 snap_news.mjs 共用。
// 上游原本要求 `npm i playwright` + 自带的 Chromium 浏览器；在 Hamuna App 里两者都在
// 媒体运行时载荷里（节点模块 `node_modules/playwright-core`，浏览器由 App 注入
// `PLAYWRIGHT_CHROME` 指向 headless shell）。先找载荷，找不到再退回上游的
// PLAYWRIGHT_FROM / local.json / 本地 node_modules，保证在仓库外单独用也好使。
import { createRequire } from 'node:module';
import fsSync from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = path.dirname(fileURLToPath(import.meta.url));

/** 解析 playwright 模块：媒体运行时载荷优先，其次上游的自定义位置。 */
export function loadPlaywright() {
  const req = createRequire(import.meta.url);
  const bases = [];
  if (process.env.MEDIA_RUNTIME_HOME) {
    bases.push(path.join(process.env.MEDIA_RUNTIME_HOME, 'node_modules', 'playwright-core'));
  }
  const mediaRoot = path.join(os.homedir(), '.hamuna', 'runtimes', 'media');
  try {
    for (const v of fsSync.readdirSync(mediaRoot)) {
      bases.push(path.join(mediaRoot, v, 'node_modules', 'playwright-core'));
    }
  } catch {}
  for (const b of bases) {
    if (!fsSync.existsSync(b)) continue;
    try { return req(b); } catch {}
  }
  let local = {};
  try { local = JSON.parse(fsSync.readFileSync(path.join(HERE, 'local.json'), 'utf8')); } catch {}
  for (const t of [process.env.PLAYWRIGHT_FROM, local.playwright_from, path.join(process.cwd(), 'package.json'), fileURLToPath(import.meta.url)].filter(Boolean)) {
    for (const mod of ['playwright', 'playwright-core']) {
      try { return createRequire(t)(mod); } catch {}
    }
  }
  throw new Error('找不到 playwright / playwright-core：装媒体运行时（设置 → 媒体运行时），或在 scripts/local.json 写 playwright_from 指向装了它的 package.json');
}

/** 给 chromium.launch 的选项补上 App 注入的 headless shell（PLAYWRIGHT_CHROME）。 */
export function launchOptions(opt = {}) {
  const exe = process.env.PLAYWRIGHT_CHROME;
  if (exe && fsSync.existsSync(exe)) return {...opt, executablePath: exe};
  return opt;
}
