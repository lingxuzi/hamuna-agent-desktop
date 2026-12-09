#!/usr/bin/env node
// 小红书图文 HTML → 逐张 PNG。`xhs_render.py` 的 Node 版，只依赖 App 自带的
// playwright-core + chromium（媒体运行时里那两个），不需要用户装 Python / Playwright。
//
// 为什么要有这一版：随包的 huashu-design 里所有 `.py` 渲染脚本（`xhs_render.py` /
// `design_lint.py` / `polish.py`）都 `from playwright.sync_api import ...`，而
// 媒体运行时的 venv 里不装 Python 侧的 playwright 驱动给这里用。做到
// 「App 里能直接出图」只有两条路：往 wheelhouse 塞 python playwright（还要处理
// 浏览器 revision 对齐、三平台构建），或者用已经在包里的 Node 版。后者零新增依赖。
//
// 检查项与 Python 版一致（PROBE 原样复用）：字号底线 / 字出页面 / 长卷字跨缝 /
// 字压字（✗，退出码 1），字被盖住 / 字与色块挤（!，不影响退出码）。
// `data-overlap-ok` 照旧豁免有意叠放。
//
// **画布尺寸由 HTML 决定**，不像 Python 版写死 1242×1660。单张 `.xhs-page` 写多大
// 就出多大图（sino 的 `formAspect` 是 9:16 / 1:1 / 16:9，写死 3:4 根本对不上）；
// 字号底线按实际画布宽等比换算。长卷 `.xhs-strip` 是 1242×N 横向排的，宽度推不出来，
// 所以 `--width` 只影响长卷的一页宽（默认 1242）。
//
// 用法：
//   node xhs_render.mjs 页面.html [更多.html] --out 配图/ [--jpg]
//                        [--min-body 42 --min-label 32] [--no-check]
//                        [--width 1242（仅长卷分页宽）]
//
// ponytail: 只实现 xhs 模块（`.xhs-page` / `.xhs-strip`）。deck 导出、PDF/PPTX、
// 逐屏打磨截图（`polish.py shot`）没移植 —— 真要在 App 里做那些再加。

import { createRequire } from 'node:module';
import { existsSync, mkdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { basename, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

// 单张（`.xhs-page`）的画布尺寸**由 HTML 自己决定**：模板写成 1080×1920 就出
// 1080×1920，写成 1242×1660 就出 3:4。sino 的 `formAspect` 是 9:16 / 1:1 / 16:9
// 三档，写死在 1242×1660 上根本对不上。
//
// 只有长卷（`.xhs-strip`）需要知道一页多宽 —— 它是 1242×N 横向排的，宽度推不出来。
// 默认 1242，用 `--width` 覆盖。
const DEFAULT_STRIP_PAGE_W = 1242;
// 字号底线按 1242 宽算：正文 42px / 标签 32px（= 1080 宽的 36 / 28）。
// 实际画布宽不是 1242 时按比例换算，否则 1080 宽会拿 1242 的尺子放过偏小的字。
const BASE_W = 1242;

function die(msg) {
  console.error(msg);
  process.exit(1);
}

function parseArgs(argv) {
  const files = [];
  const flags = {
    out: 'xhs-out',
    jpg: false,
    'no-check': false,
    width: DEFAULT_STRIP_PAGE_W,
    'min-body': 42,
    'min-label': 32,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (!a.startsWith('--')) {
      files.push(a);
    } else if (a === '--jpg' || a === '--no-check') {
      flags[a.slice(2)] = true;
    } else {
      const v = argv[++i];
      if (['--min-body', '--min-label', '--width'].includes(a)) flags[a.slice(2)] = Number(v);
      else flags[a.slice(2)] = v;
    }
  }
  return { files, flags };
}

/**
 * 找随包的 playwright-core。App 注入的 `PLAYWRIGHT_CHROME` 已经指向 chromium，
 * 这里只需要它的模块；从 `$MEDIA_RUNTIME_HOME` 反推，dev 下退回 require.resolve。
 */
function resolvePlaywright() {
  const require = createRequire(import.meta.url);
  const bases = [];
  const runtime = process.env.MEDIA_RUNTIME_HOME;
  if (runtime) bases.push(join(runtime, 'node_modules', 'playwright-core'));
  bases.push(join(homedir(), '.hamuna', 'runtimes', 'media', 'node_modules', 'playwright-core'));
  for (const b of bases) {
    if (existsSync(b)) return require(b);
  }
  try {
    return require('playwright-core');
  } catch {
    die(
      '找不到 playwright-core。它随媒体运行时发出（~/.hamuna/runtimes/media/<version>/node_modules）。' +
        '先让 App 把媒体运行时建起来（设置 → 媒体运行时），或用 MEDIA_RUNTIME_HOME=<载荷根> 指过去。',
    );
  }
}

/** 只报事实，改不改由调用方定。与 `xhs_render.py::PROBE` 逐行一致。 */
const PROBE = `([minBody, minLabel, PW, baseW]) => {
  const secs = [...document.querySelectorAll('.xhs-page, .xhs-strip')];
  const out = [];
  secs.forEach((sec, si) => {
    window.scrollTo(0, 0);
    const sr = sec.getBoundingClientRect();
    const n = sec.classList.contains('xhs-strip') ? Math.round(sr.width / PW) : 1;
    // 字号底线按这一节自己的宽度换算（单张宽度就是它自己，长卷按一页宽）。
    const k = sr.width / (n * baseW);
    const items = [];
    const walk = document.createTreeWalker(sec, NodeFilter.SHOW_TEXT);
    let node;
    while ((node = walk.nextNode())) {
      const t = node.textContent.replace(/\\s+/g, ' ').trim();
      if (!t) continue;
      const el = node.parentElement, cs = getComputedStyle(el);
      if (cs.visibility === 'hidden' || cs.display === 'none' || parseFloat(cs.opacity) === 0) continue;
      const range = document.createRange(); range.selectNodeContents(node);
      const rects = [...range.getClientRects()].filter(r => r.width > 1 && r.height > 1);
      if (!rects.length) continue;
      let k = 1, p = el; while (p && p !== sec) { const tf = getComputedStyle(p).transform; if (tf && tf !== 'none') { const d = new DOMMatrix(tf); k *= Math.hypot(d.a, d.b); } p = p.parentElement; }
      const px = parseFloat(cs.fontSize) * k;
      const lines = new Set(rects.map(r => Math.round(r.top / (px * 0.6)))).size;
      items.push({ el, t: t.slice(0, 24), len: t.length, lines, px: Math.round(px * 10) / 10, ok: !!el.closest('[data-overlap-ok]'),
                   rects: rects.map(r => [r.left - sr.left, r.top - sr.top, r.right - sr.left, r.bottom - sr.top]) });
    }
    const issues = [];
    for (const it of items) {
      if (it.px < minLabel * k) issues.push(['✗', '字号 ' + it.px + 'px < 标签底线 ' + Math.round(minLabel * k) + 'px', it.t]);
      else if (it.lines >= 2 && it.len >= 16 && it.px < minBody * k) issues.push(['✗', '段落字号 ' + it.px + 'px < 正文底线 ' + Math.round(minBody * k) + 'px', it.t]);
      for (const [l, t, r, b] of it.rects) {
        if (l < -2 || t < -2 || r > sr.width + 2 || b > sr.height + 2) { issues.push(['✗', '字出了页面', it.t]); break; }
      }
      if (n > 1) for (const [l, t, r, b] of it.rects) {
        const seam = [...Array(n - 1)].map((_, j) => (j + 1) * PW).find(x => l < x - 4 && r > x + 4);
        if (seam) { issues.push(['✗', '字跨第 ' + seam / PW + ' 道缝', it.t]); break; }
      }
    }
    const core = ([l, t, r, b]) => { const d = (b - t) * 0.2; return [l + 2, t + d, r - 2, b - d]; };
    const hit = (a, b) => { a = core(a); b = core(b); return a[0] < b[2] && b[0] < a[2] && a[1] < b[3] && b[1] < a[3]; };
    for (let i = 0; i < items.length; i++) for (let j = i + 1; j < items.length; j++) {
      const a = items[i], b = items[j];
      if (a.ok || b.ok || a.el.contains(b.el) || b.el.contains(a.el)) continue;
      if (a.rects.some(x => b.rects.some(y => hit(x, y)))) issues.push(['✗', '字压字', a.t + ' ／ ' + b.t]);
    }
    for (const it of items) {
      if (it.ok) continue;
      let found = null;
      for (const [l, t, r, b] of it.rects) {
        const w = r - l, h = b - t, vert = h > w * 1.5;
        const pts = vert ? [t + w * 0.3, (t + b) / 2, b - w * 0.3].map(y => [sr.left + (l + r) / 2, sr.top + y])
                         : [l + h * 0.3, (l + r) / 2, r - h * 0.3].map(x => [sr.left + x, sr.top + (t + b) / 2]);
        for (const [cx, cy] of pts) {
          window.scrollTo(cx - innerWidth / 2, cy - innerHeight / 2);
          const px = cx - window.scrollX, py = cy - window.scrollY, hitEl = document.elementFromPoint(px, py);
          if (!hitEl || hitEl === it.el || it.el.contains(hitEl) || hitEl.contains(it.el) || hitEl.closest('[data-overlap-ok]')) continue;
          const hb = hitEl.getBoundingClientRect();
          if (px < hb.left || px > hb.right || py < hb.top || py > hb.bottom) continue;
          found = hitEl; break;
        }
        if (found) break;
      }
      if (found) issues.push(['!', found.tagName === 'IMG' ? '字压在图片框里（透明边也算，看一眼）' : '字被别的元素盖住', it.t]);
    }
    const shapes = [...sec.querySelectorAll('*')].filter(e => {
      if (e.closest('[data-overlap-ok]') || e.textContent.trim() || e.children.length || e.closest('svg')) return false;
      const q = e.getBoundingClientRect();
      if (Math.max(q.width, q.height) >= 120) return false;
      const bg = getComputedStyle(e).backgroundColor;
      return bg && !/rgba\\(.*,\\s*0\\)$/.test(bg) && bg !== 'transparent';
    });
    window.scrollTo(0, 0);
    for (const it of items) {
      if (it.ok) continue;
      const hitShape = shapes.find(e => {
        const q = e.getBoundingClientRect(), g = [q.left - sr.left, q.top - sr.top, q.right - sr.left, q.bottom - sr.top];
        return q.width > 0 && q.height > 0 && it.rects.some(x => hit(x, g));
      });
      if (hitShape) issues.push(['!', '字和图形挤在一起', it.t]);
    }
    out.push({ index: si, n, w: Math.round(sr.width), h: Math.round(sr.height), issues });
  });
  return out;
}`;

/** 等页面真的渲染出来，而不是等 load。空白页截图不会报错，会骗过后面看图。 */
const READY_JS = `() => {
  const b = document.body;
  if (!b || document.readyState !== 'complete') return false;
  if (document.fonts && document.fonts.status !== 'loaded') return false;
  if ([...document.images].some(i => !i.complete)) return false;
  return b.innerText.replace(/\\s+/g, '').length > 20 || b.querySelectorAll('img, svg, canvas, video').length > 0;
}`;

async function main() {
  const { files, flags } = parseArgs(process.argv.slice(2));
  if (!files.length) {
    die('用法：node xhs_render.mjs <页面.html…> --out <目录> [--jpg] [--width 1242（仅长卷分页宽）]');
  }
  for (const f of files) if (!existsSync(f)) die(`找不到文件：${f}`);

  const stripPageW = flags.width;
  if (!(stripPageW > 0)) die(`--width 必须是正数，收到 ${stripPageW}`);

  const out = resolve(flags.out);
  mkdirSync(out, { recursive: true });

  const { chromium } = resolvePlaywright();
  const exe = process.env.PLAYWRIGHT_CHROME;
  if (exe && !existsSync(exe)) die(`PLAYWRIGHT_CHROME 指向的浏览器不存在：${exe}`);

  const browser = await chromium.launch(exe ? { executablePath: exe } : {}).catch((e) => {
    die(`Chromium 启动失败：${String(e.message).split('\n')[0]}`);
  });

  const made = [];
  let bad = 0;
  try {
    // 视口只影响布局，不影响出图尺寸（截图走 clip + fullPage）。给得比常见画布宽，
    // 免得 1242 宽的页面在窄视口里被压成一列。
    const page = await browser.newPage({ viewport: { width: 1600, height: 1200 }, deviceScaleFactor: 1 });
    for (const f of files) {
      const src = pathToFileURL(resolve(f));
      try {
        await page.goto(src.href, { waitUntil: 'networkidle', timeout: 30000 });
      } catch {
        console.log(`  ! ${basename(f)}：30 秒内网络资源没加载完（多半是字体外链），按系统字体兜底继续出图`);
      }
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(400);
      const ready = await page.waitForFunction(READY_JS, null, { timeout: 15000 }).then(() => true).catch(() => false);
      if (!ready) console.log(`  ! ${basename(f)}：页面 15 秒内还没渲染出内容，截图可能是空白，打开看一眼`);

      const secs = page.locator('.xhs-page, .xhs-strip');
      const count = await secs.count();
      if (count === 0) {
        console.log(`✗ ${basename(f)}：没有 .xhs-page / .xhs-strip`);
        bad++;
        continue;
      }
      const report = flags['no-check']
        ? []
        : await page.evaluate(PROBE, [flags['min-body'], flags['min-label'], stripPageW, BASE_W]);

      for (let i = 0; i < count; i++) {
        // 单张按它自己的盒子出图 —— 画布尺寸由 HTML 决定（9:16 就写 1080×1920）。
        // 长卷（`.xhs-strip`）一张是 N 页宽，按 `--width` 切段，和 Python 版一致。
        // 切法用 page.screenshot({clip}) + 页面坐标，不引 sharp：PROBE 可能把页面滚到
        // 某处，所以每次重新用 rect+scroll 算绝对位置。
        const r = await secs.nth(i).evaluate((el) => {
          const b = el.getBoundingClientRect();
          return {
            x: b.left + scrollX, y: b.top + scrollY, w: b.width, h: b.height,
            strip: el.classList.contains('xhs-strip'),
          };
        });
        const pageW = r.strip ? stripPageW : r.w;
        const n = r.strip ? Math.max(1, Math.round(r.w / stripPageW)) : 1;
        const cols = Math.max(1, Math.round(r.w / pageW));
        const first = made.length + 1;
        for (let k = 0; k < cols; k++) {
          const name = join(out, `${String(made.length + 1).padStart(2, '0')}.png`);
          const clip = { x: r.x + k * pageW, y: r.y, width: pageW, height: r.h };
          await page.screenshot({ path: name, clip, fullPage: true });
          if (flags.jpg) await page.screenshot({ path: name.replace(/\.png$/, '.jpg'), type: 'jpeg', quality: 92, clip, fullPage: true });
          made.push(name);
        }

        const label = n === 1 ? `${String(first).padStart(2, '0')}` : `${String(first).padStart(2, '0')}–${String(made.length).padStart(2, '0')}`;
        for (const [lvl, what, txt] of report?.[i]?.issues ?? []) {
          console.log(`  ${lvl} 第${label}张  ${what}：${txt}`);
          if (lvl === '✗') bad++;
        }
      }
    }
  } finally {
    await browser.close();
  }

  console.log(
    `${bad ? '✗' : '✓'} ${made.length} 张 → ${out}/${bad ? `，${bad} 处要改` : ''}`,
  );
  if (made.length > 18) console.log('  ! 小红书一篇最多 18 张');
  process.exit(bad ? 1 : 0);
}

main().catch((e) => die(String(e?.stack ?? e)));
