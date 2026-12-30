// 录屏：照 spec 的 steps 操作页面，录下 webm，同时记鼠标轨迹。由 tools/assets.py 的 record() 调用：
//   node tools/record.js <spec.json> <输出目录>      spec = {url, size: [宽, 高], steps}
// 输出目录里写 video.webm 和 track.json（[[秒, x, y, 是否按下], …]，坐标是 0–1）。
// spec 里写 scale（像素倍率，如 2）就改成逐帧录：页面时钟由脚本推进，每 1/30 秒截一张图，画面不掉帧、文字清晰，输出 video.mkv。
// 这时页面里的动画要走 requestAnimationFrame 或定时器，CSS transition 不受时钟控制
// 用 Node 版 Playwright：它和云端容器预装的 Chromium、录像用的 ffmpeg 版本配套；CHROME 可指定浏览器
const fs = require('fs'), path = require('path');
const { chromium } = require('playwright');
const [specFile, out] = process.argv.slice(2);
const spec = JSON.parse(fs.readFileSync(specFile, 'utf8'));
const [w, h] = spec.size || [1280, 720];
const sleep = ms => new Promise(r => setTimeout(r, ms));
// 逐帧录制：和实时录制走同一套 steps，时间由虚拟时钟给
async function frames(b) {
  const { spawn } = require('child_process'), FPS = 30;
  const ctx = await b.newContext({ locale: spec.locale || 'zh-CN', viewport: { width: w, height: h }, deviceScaleFactor: spec.scale });
  const pg = await ctx.newPage(), track = [], pos = [w / 2, h / 2]; let n = 0;
  await pg.clock.install({ time: 0 }); await pg.goto(spec.url); await pg.waitForLoadState('load'); await pg.evaluate(() => document.fonts.ready); await pg.clock.pauseAt(1000);
  const ff = spawn(process.env.FFMPEG || 'ffmpeg', ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'png', '-i', '-', '-c:v', 'ffv1', path.join(out, 'video.mkv')], { stdio: ['pipe', 'inherit', 'inherit'] });
  const done = new Promise((ok, no) => ff.on('close', c => (c ? no(new Error('ffmpeg ' + c)) : ok())));
  const shot = async (down = 0) => { track.push([+(n / FPS).toFixed(3), +(pos[0] / w).toFixed(4), +(pos[1] / h).toFixed(4), down]); const img = await pg.screenshot({ type: 'png' }); if (!ff.stdin.write(img)) await new Promise(r => ff.stdin.once('drain', r)); n++; await pg.clock.runFor(Math.round(n * 1000 / FPS) - Math.round((n - 1) * 1000 / FPS)); };
  for (const [op, ...a] of spec.steps) {
    if (op === 'wait') for (let i = Math.round(a[0] * FPS); i > 0; i--) await shot();
    else if (op === 'move' || op === 'click') {
      const bb = await pg.locator(a[0]).first().boundingBox(), x1 = bb.x + bb.width / 2, y1 = bb.y + bb.height / 2, [x0, y0] = pos, m = Math.max(2, Math.round((a[1] ?? .7) * FPS));
      for (let i = 1; i <= m; i++) { const q = i / m, k = q * q * (3 - 2 * q); pos[0] = x0 + (x1 - x0) * k; pos[1] = y0 + (y1 - y0) * k; await pg.mouse.move(pos[0], pos[1]); await shot(); }
      if (op === 'click') { await pg.mouse.down(); await shot(1); await shot(1); await shot(1); await pg.mouse.up(); }
    } else if (op === 'key') { await pg.keyboard.press(a[0]); await shot(); }
    else throw new Error('逐帧录制不支持 ' + op);
  }
  ff.stdin.end(); await done; await b.close(); fs.writeFileSync(path.join(out, 'track.json'), JSON.stringify(track));
}

(async () => {
  const exe = process.env.CHROME;
  const b = await chromium.launch(exe ? { executablePath: exe } : {});
  if (spec.scale) return frames(b);
  const ctx = await b.newContext({ locale: spec.locale || 'zh-CN', viewport: { width: w, height: h }, recordVideo: { dir: out, size: { width: w, height: h } } });
  const t0 = Date.now(), track = [], pos = [w / 2, h / 2];
  const pg = await ctx.newPage();
  await pg.goto(spec.url); await pg.waitForLoadState('load');
  const log = (down = 0) => track.push([+((Date.now() - t0) / 1000).toFixed(3), +(pos[0] / w).toFixed(4), +(pos[1] / h).toFixed(4), down]);
  const ease = k => k * k * (3 - 2 * k);
  async function glide(x, y, dur) {
    const n = Math.max(2, Math.round(dur * 30)), [x0, y0] = pos;
    for (let i = 1; i <= n; i++) { const k = ease(i / n); pos[0] = x0 + (x - x0) * k; pos[1] = y0 + (y - y0) * k; await pg.mouse.move(pos[0], pos[1]); log(); await sleep(dur * 1000 / n); }
  }
  async function center(sel) { const bb = await pg.locator(sel).first().boundingBox(); return [bb.x + bb.width / 2, bb.y + bb.height / 2]; }
  log();
  for (const [op, ...a] of spec.steps) {
    if (op === 'wait') { const end = Date.now() + a[0] * 1000; while (Date.now() < end) { log(); await sleep(1000 / 30); } }
    else if (op === 'move' || op === 'click') {
      const [x, y] = await center(a[0]); await glide(x, y, a[1] ?? .7);
      if (op === 'click') { await pg.mouse.down(); log(1); await sleep(80); await pg.mouse.up(); log(); }
    } else if (op === 'scroll') {
      const y = await pg.evaluate(([s, off]) => document.querySelector(s).getBoundingClientRect().top + scrollY - off, [a[0], a[1] || 0]);
      await pg.evaluate(v => scrollTo({ top: v, behavior: 'smooth' }), y);     // 浏览器自己平滑滚动（逐帧调 scrollTo 在大页面上太慢）
      const end = Date.now() + (a[2] ?? 1.2) * 1000; while (Date.now() < end) { log(); await sleep(1000 / 30); }
    } else if (op === 'key') { await pg.keyboard.press(a[0]); log(); }
  }
  log();
  const v = pg.video();
  await pg.close(); await ctx.close(); await b.close();
  fs.renameSync(await v.path(), path.join(out, 'video.webm'));
  fs.writeFileSync(path.join(out, 'track.json'), JSON.stringify(track));
})().catch(e => { console.error(e.message); process.exit(1); });
