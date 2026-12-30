// 四个分镜，都是字符网格：甜甜圈渲染完 → 整屏往上滚，字符画的猫眨眼甩尾 → 磷光换成琥珀色，字符山谷低空飞行
// → 字符雨落下来堆成大字，显示器关机收成一条亮线。
// C-064 终端 ASCII：整个画面是一张等宽字符网格，旋转的甜甜圈按经典 donut 算法逐帧投影成字符，
// 再加荧光、扫描线和暗角模拟 CRT。由 opus40 的同名场景改写，网格行列按画幅调整。
scene({
  id: 'C-064', name: '终端 ASCII', dur: 9.75, still: 2.2,
  fonts: ["700 20px 'JetBrains Mono'", "900 40px 'Noto Sans SC'"],
  text: '你好世界',
  init() { return { buf: mk(W, H), tone: mk(2, 2) }; },
  draw(ctx, t, s, f) {
    const sc = eInOutCubic(inv(Z1 - .16, Z1 + .16, t));                   // 终端滚屏
    let hue = '70,255,120', bg = '#021006';
    if (sc < 1) this.donut(ctx, Math.min(t, Z1), s, f, -sc * H);
    if (sc > 0 && t < Z2) { if (sc >= 1) { const g = s.buf.getContext('2d'); g.fillStyle = bg; g.fillRect(0, 0, W, H); } cat(s, t - Z1, f, (1 - sc) * H); }
    if (t >= Z2) { const g = s.buf.getContext('2d'), a = t < Z3; bg = a ? '#120900' : '#021006'; hue = a ? '255,176,50' : '70,255,120'; g.fillStyle = bg; g.fillRect(0, 0, W, H); a ? valley(s, t - Z2, f, hue) : hello(s, t - Z3, f); }
    const off = inv(9.36, 9.7, t);                                       // 关机：竖向压成一条线，再缩成一个点
    if (off > 0) { ctx.fillStyle = '#010402'; ctx.fillRect(0, 0, W, H); const h = Math.max(6, H * Math.pow(1 - inv(0, .5, off), 3)), w = W * (1 - eInCubic(inv(.45, 1, off))); if (off < 1) { ctx.save(); ctx.shadowColor = '#7CFFB0'; ctx.shadowBlur = 60; ctx.fillStyle = '#CFFFE0'; ctx.globalAlpha = .25 + .75 * inv(0, .4, off); ctx.fillRect(W / 2 - w / 2, H / 2 - h / 2, w, h); ctx.restore(); if (off < .5) { ctx.save(); ctx.globalAlpha = 1 - off * 1.6; ctx.drawImage(s.buf, 0, H / 2 - h / 2, W, h); ctx.restore(); } } vignette(ctx, .8, .3); return; }
    ctx.drawImage(s.buf, 0, 0);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.filter = 'blur(9px)'; ctx.globalAlpha = .75; ctx.drawImage(s.buf, 0, 0); ctx.restore();
    const kick = t > Z2 ? Math.exp(-(t - Z2) / .07) : 0; if (kick > .02 && t < Z3) { ctx.fillStyle = `rgba(255,200,90,${kick * .7})`; ctx.fillRect(0, 0, W, H); }
    ctx.fillStyle = 'rgba(0,0,0,.28)'; for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 2);
    const fl = .04 * hash1(f * 7); ctx.fillStyle = `rgba(0,0,0,${fl})`; ctx.fillRect(0, 0, W, H);
    ctx.fillStyle = `rgba(${hue},.06)`; ctx.fillRect(0, ((t * 700) % (H + 200)) - 200, W, 120);
    vignette(ctx, .8, .3);
  },
  donut(ctx, t, s, f, dy) {
    // 竖屏 80×70 格；横屏 120×40 格，日志在左、甜甜圈在右
    const cols = LAND ? 120 : 80, rows = LAND ? 40 : 70, cw = W / cols, ch = H / rows;
    const Lg = LAND ? { log: 4, bar: 10, cur: 12, bin0: 16, bin1: 37, binW: 52, ox: 86, oy: 20, y0: 2, y1: 39, k: .8 }
                    : { log: 5, bar: 49, cur: 52, bin0: 56, bin1: 68, binW: 70, ox: 40, oy: 32, y0: 18, y1: 48, k: 1 };
    const grid = Array.from({ length: rows }, () => new Array(cols).fill(' '));
    const lum = Array.from({ length: rows }, () => new Float32Array(cols).fill(.85));
    const bigs = [], put = (r, c, str, l = .85, b = 1) => { if (b > 1) { bigs.push([r, c, str, l]); return; } for (let i = 0; i < str.length && c + i < cols; i++) { if (r >= 0 && r < rows && c + i >= 0) { grid[r][c + i] = str[i]; lum[r][c + i] = l; } } };
    const logs = ['$ render --style ascii --fps 30', '[ ok ] glyph atlas ........... 12 glyphs', '[ ok ] mesh: torus  R=2.0  r=1.0', `[ .. ] rasterizing frame ${String(Math.floor(t * 30)).padStart(4, '0')}/0090`];
    let chars = Math.floor(t * 95);
    logs.forEach((l, i) => { const n = clamp(chars, 0, l.length); chars -= l.length + 6; put(Lg.log + i * (LAND ? 1 : 2.2), 3, l.slice(0, n), i === 0 ? 1 : .8, BIG); });
    // donut
    const A = 1 + t * 1.6, B = .5 + t * .9, cA = Math.cos(A), sA = Math.sin(A), cB = Math.cos(B), sB = Math.sin(B);
    const zb = {}, oy = Lg.oy, ox = Lg.ox; const L = '.,-~:;=!*#$@';
    for (let j = 0; j < TAU; j += .045) {
      const ct = Math.cos(j), stt = Math.sin(j);
      for (let i = 0; i < TAU; i += .015) {
        const sp = Math.sin(i), cp = Math.cos(i), h = ct + 2, D = 1 / (sp * h * sA + stt * cA + 5), tt = sp * h * cA - stt * sA;
        const x = Math.floor(ox + 40 * Lg.k * D * (cp * h * cB - tt * sB)), y = Math.floor(oy + 20 * Lg.k * D * (cp * h * sB + tt * cB));
        const N = Math.floor(8 * ((stt * sA - sp * ct * cA) * cB - sp * ct * sA - stt * cA - cp * ct * sB));
        const k = y * cols + x;
        if (y >= Lg.y0 && y < Lg.y1 && x >= 0 && x < cols && D > (zb[k] || 0)) { zb[k] = D; grid[y][x] = L[Math.max(N, 0)]; lum[y][x] = .35 + .65 * Math.max(N, 0) / 11; }
      }
    }
    const pct = Math.floor(clamp(t / 2.8) * 100), bn = LAND ? 40 : 30, bar = Math.floor(pct / 100 * bn);
    put(Lg.bar, 3, `[${'#'.repeat(bar)}${'.'.repeat(bn - bar)}] ${String(pct).padStart(3)}%`, .9, BIG);
    put(Lg.cur, 3, '> _'.slice(0, (f % 16 < 8) ? 3 : 2), 1, BIG);
    for (let r = Lg.bin0; r < Lg.bin1; r++) { let str = ''; for (let c = 0; c < Lg.binW; c++) str += hash2(c, r + Math.floor(t * 12)) > .5 ? (hash2(c * 3, r) > .5 ? '1' : '0') : ' '; put(r, 3, str, .25); }
    const g = s.buf.getContext('2d'); g.fillStyle = '#021006'; g.fillRect(0, 0, W, H);
    g.font = `700 ${Math.round(ch * .82)}px 'JetBrains Mono'`; g.textBaseline = 'top';
    for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) { const k = grid[r][c]; if (k !== ' ') { g.fillStyle = `rgba(70,255,120,${lum[r][c]})`; g.fillText(k, c * cw + 1, r * ch + 2 + dy); } }
    g.font = `700 ${Math.round(ch * .82 * BIG)}px 'JetBrains Mono'`; for (const [r, c, str, l] of bigs) { g.fillStyle = `rgba(70,255,120,${l})`; for (let i = 0; i < str.length; i++) g.fillText(str[i], (c + i * BIG) * cw + 1, r * ch + 2 + dy); }
  }
});
const Z1 = 3, Z2 = 5.625, Z3 = 7.5;
const BIG = LAND ? 1 : 1.75;                                              // 竖屏命令行用终端的「双倍字」，手机上才看得清
const RAMP = " .`:,;-~+=o*x%#&8@";
// 字符屏：cols×rows 格，put 写字，tone 把一张小灰度画布翻成字符
function screen(s, cols, rows, hue = '70,255,120') {
  const cw = W / cols, ch = H / rows, C = new Array(cols * rows).fill(' '), L = new Float32Array(cols * rows);
  const bigs = [], S = { cols, rows, C, L, big(r, c, str, l = .85) { if (BIG === 1) return S.put(r, c, str, l); for (let y = Math.floor(r); y < r + BIG; y++) for (let x = Math.floor(c); x < c + str.length * BIG; x++) if (y >= 0 && y < rows && x < cols) C[y * cols + x] = ' '; bigs.push([r, c, str, l]); }, put(r, c, str, l = .85) { for (let i = 0; i < str.length; i++) { const x = c + i; if (r >= 0 && r < rows && x >= 0 && x < cols) { C[r * cols + x] = str[i]; L[r * cols + x] = l; } } },
    tone(fn, o = {}) { const k = s.tone; k.width = cols; k.height = rows; const g = k.getContext('2d', { willReadFrequently: true }); g.fillStyle = '#000'; g.fillRect(0, 0, cols, rows); g.setTransform(cols / W, 0, 0, rows / H, 0, 0); fn(g); g.setTransform(1, 0, 0, 1, 0, 0); const d = g.getImageData(0, 0, cols, rows).data; for (let i = 0; i < cols * rows; i++) { const v = d[i * 4] / 255; if (v < .04) continue; C[i] = RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length))]; L[i] = .4 + .6 * v; } },
    flush(dy = 0) { const g = s.buf.getContext('2d'); g.font = `700 ${Math.round(Math.min(ch * .86, cw * 1.6))}px 'JetBrains Mono'`; g.textBaseline = 'top'; for (let i = 0; i < cols * rows; i++) if (C[i] !== ' ') { g.fillStyle = L[i] > 1 ? '#E8FFF0' : `rgba(${hue},${L[i]})`; g.fillText(C[i], (i % cols) * cw + 1, Math.floor(i / cols) * ch + 2 + dy); }
      g.font = `700 ${Math.round(Math.min(ch * .86, cw * 1.6) * BIG)}px 'JetBrains Mono'`; for (const [r, c, str, l] of bigs) { g.fillStyle = `rgba(${hue},${l})`; for (let i = 0; i < str.length; i++) g.fillText(str[i], (c + i * BIG) * cw + 1, r * ch + 2 + dy); } } };
  return S;
}
const type = (str, t, v = 40) => str.slice(0, Math.max(0, Math.floor(t * v)));

// ② 字符画：灰度的猫，眨眼、转瞳孔、甩尾巴
function cat(s, t, f, dy) {
  const S = screen(s, LAND ? 136 : 76, LAND ? 42 : 75), cx = LAND ? 1180 : 540, cy = LAND ? 560 : 960, z = LAND ? 1.12 : 1.18, look = Math.sin(t * 2.1) * 20, bl = (t > 1.12 && t < 1.3) || (t > 2.05 && t < 2.2) ? .08 : 1, br = Math.sin(t * 3) * 6;
  S.tone(g => {
    g.translate(cx, cy); g.scale(z, z); const G = v => `rgb(${v},${v},${v})`;
    const rg = (x, y, r, a, b) => { const q = g.createRadialGradient(x, y, 5, x, y, r); q.addColorStop(0, G(a)); q.addColorStop(1, G(b)); return q; };
    g.lineCap = 'round'; g.strokeStyle = G(95); g.lineWidth = 58; g.beginPath(); g.moveTo(200, 400); for (let k = 0; k <= 12; k++) g.lineTo(230 + k * 17, 400 - k * 30 + Math.sin(t * 5 - k * .42) * k * 5); g.stroke();
    g.fillStyle = rg(-60, 330, 380, 150, 50); g.beginPath(); g.ellipse(0, 430, 280, 270 + br, 0, 0, TAU); g.fill();
    const ear = d => { g.fillStyle = G(120); g.beginPath(); g.moveTo(d * 250, -60); g.lineTo(d * 235 + (d > 0 ? Math.max(0, Math.sin(t * 9)) * 14 : 0), -345); g.lineTo(d * 60, -205); g.fill(); g.fillStyle = G(45); g.beginPath(); g.moveTo(d * 212, -130); g.lineTo(d * 210, -285); g.lineTo(d * 108, -200); g.fill(); }; ear(-1); ear(1);
    g.fillStyle = rg(-90, -90, 420, 205, 70); g.beginPath(); g.ellipse(0, 0, 285, 235, 0, 0, TAU); g.fill();
    g.strokeStyle = G(50); g.lineWidth = 17; [[-52, -205, -36, -135], [0, -218, 0, -132], [52, -205, 36, -135], [-262, -10, -205, 4], [-255, 52, -200, 52], [262, -10, 205, 4], [255, 52, 200, 52]].forEach(([a, b, c, d]) => { g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); });
    [-1, 1].forEach(d => { g.fillStyle = G(18); g.beginPath(); g.ellipse(d * 112, -14, 76, 70 * bl + 6, 0, 0, TAU); g.fill(); g.fillStyle = G(255); g.beginPath(); g.ellipse(d * 112, -14, 63, 57 * bl, 0, 0, TAU); g.fill(); g.fillStyle = G(8); g.beginPath(); g.ellipse(d * 112 + look, -14, 20 + 8 * Math.sin(t * 2.6), 50 * bl, 0, 0, TAU); g.fill(); });
    g.fillStyle = G(235); g.beginPath(); g.ellipse(-44, 108, 62, 46, 0, 0, TAU); g.ellipse(44, 108, 62, 46, 0, 0, TAU); g.fill(); g.fillStyle = G(20); g.beginPath(); g.moveTo(-28, 58); g.lineTo(28, 58); g.lineTo(0, 88); g.fill(); g.strokeStyle = G(20); g.lineWidth = 11; g.beginPath(); g.moveTo(0, 88); g.lineTo(0, 112); g.moveTo(-50, 122); g.quadraticCurveTo(-18, 142, 0, 112); g.quadraticCurveTo(18, 142, 50, 122); g.stroke();
    g.strokeStyle = G(200); g.lineWidth = 8; [-1, 1].forEach(d => [-16, 6, 28].forEach((a, i) => { g.beginPath(); g.moveTo(d * 130, 100 + i * 12); g.lineTo(d * 390, 78 + i * 40 + Math.sin(t * 6 + i) * 6); g.stroke(); }));
    g.fillStyle = G(225); [-1, 1].forEach(d => { g.beginPath(); g.ellipse(d * 92, LAND ? 420 : 640, 66, 40, 0, 0, TAU); g.fill(); });
  });
  const r0 = LAND ? 3 : 5;
  S.big(r0, 4, type('$ cat cat.txt', t - .1), 1);
  if (LAND) { ['size    1.2K', 'lines   42', 'mood    curious'].forEach((l, i) => S.put(r0 + 3 + i * 2, 4, type(l, t - .5 - i * .2), .6)); const m = t > 1.3; if (m) ['+-----------+', '|   meow.   |', '+---------+-+', '           \\\\'].forEach((l, i) => S.put(13 + i, 33, l, 1)); }
  else { S.big(r0 + 2.6, 4, type('size 1.2K   lines 75   mood curious', t - .5), .75); if (t > 1.3) ['+-----------+', '|   meow.   |', '+----+------+', '     \\\\'].forEach((l, i) => S.big(12.5 + i * BIG, 49, l, 1)); }
  S.flush(dy);
}

// ③ 低空飞过字符山谷：逐列投影高度场，越远越淡
function valley(s, t, f, hue) {
  const S = screen(s, LAND ? 136 : 76, LAND ? 42 : 75, hue), { cols, rows, C, L } = S, hz = Math.floor(rows * (LAND ? .42 : .4)), sun = [cols * .5, hz - (LAND ? 4 : 6), LAND ? 18 : 19], ar = (W / cols) / (H / rows);
  for (let y = 0; y < hz + 3; y++) for (let x = 0; x < cols; x++) { const dx = (x - sun[0]) * ar, dy = y - sun[1], d = Math.hypot(dx, dy) / (sun[2] * ar); if (d < 1 && ((y + Math.floor(t * 6)) % 4 || dy < -2)) S.put(y, x, d < .8 ? '@' : '#', .95 - d * .3); else if (d >= 1 && hash2(x, y) > .985) S.put(y, x, hash2(x, y + 9) > .5 ? '.' : '+', .3 + .5 * hash2(y, x + Math.floor(t * 6))); }
  const bank = Math.sin(t * 1.6) * .16, cam = Math.sin(t * 1.6) * 3;
  for (let x = 0; x < cols; x++) {
    const u = (x / cols - .5) * (LAND ? 2.4 : 1.35); let top = rows, prev = 0;
    for (let z = 1.2; z < 34; z *= 1.045) {
      const wx = u * z + cam, wz = z + t * 9, va = Math.abs(wx - Math.sin(wz * .16) * 2.2 * (z / 20)), h = Math.min(5.5, Math.pow(Math.max(0, va - 1.1), 1.15) * (.35 + .85 * fbm(wx * .45, wz * .45, 3))) - .1, y = Math.floor(hz + (2 - h) / z * rows * .62 + u * bank * rows * .5);
      if (y < top) { const lit = clamp(1.3 - z / 36) * (.6 + .5 * clamp((h - prev) * 2.2 + .5)), grid = Math.floor(wz * 1.3) % 2 === 0; const ch = h < .02 ? (grid ? '=' : '-') : h > 3.6 ? '^' : h - prev > .18 ? '/' : h - prev < -.18 ? '\\' : grid ? '#' : '+'; for (let q = Math.max(0, y); q < top; q++) { C[q * cols + x] = q === y ? ch : grid ? ch : ':'; L[q * cols + x] = Math.min(1, lit * (q === y ? 1 : .62)); } top = Math.max(0, y); }
      prev = h;
    }
  }
  const r0 = LAND ? 3 : 5; for (let q = -1; q < 3 + BIG; q++) S.put(r0 + q, 0, ' '.repeat(LAND ? 29 : 40), 0); S.big(r0, 4, type('$ fly --theme amber', t + .1, 50), 1); S.big(r0 + (LAND ? 2 : 2.6), 4, `ALT ${String(120 + Math.floor(40 * Math.sin(t * 3))).padStart(4, '0')}  SPD ${String(840 + Math.floor(t * 60)).padStart(4, '0')}`, .8);
  const c = Math.floor(cols / 2), r = Math.floor(rows * (LAND ? .62 : .58)); S.put(r, c - 9, '<----==[ + ]==---->', 1.2 > 1 ? .98 : 1); S.put(r + 1, c - 2, '\\_|_/', .98); S.flush();
}

// ④ 字符雨落到大字的笔画上就停住
function hello(s, t, f) {
  const S = screen(s, LAND ? 160 : 90, LAND ? 50 : 89), { cols, rows, C, L } = S, k = s.tone; k.width = cols; k.height = rows; const g = k.getContext('2d', { willReadFrequently: true });
  g.fillStyle = '#000'; g.fillRect(0, 0, cols, rows); g.setTransform(cols / W, 0, 0, rows / H, 0, 0); g.fillStyle = '#fff'; g.textAlign = 'center'; const fs = LAND ? 430 : 470; g.font = `900 ${fs}px 'Noto Sans SC'`;
  if (LAND) g.fillText('你好世界', W / 2, H / 2 + 155); else { g.fillText('你好', W / 2, 900); g.fillText('世界', W / 2, 1400); } g.setTransform(1, 0, 0, 1, 0, 0);
  const d = g.getImageData(0, 0, cols, rows).data, P = '01<>/[]{}$#*+=%&', T = Math.floor(t * 15);
  for (let x = 0; x < cols; x++) {
    const sp = 34 + hash1(x * 7) * 40, o = hash1(x * 3 + 1) * .55, head = (t - o) * sp * (rows / 60), end = 1 - inv(.95, 1.35, t);
    for (let y = 0; y < rows; y++) {
      const i = y * cols + x, v = d[i * 4] / 255, on = v > .45 && head > y;
      if (on) { const a = (head - y) / rows; const Q = a < .3 ? P : '#%&@$8#@'; C[i] = Q[Math.floor(hash2(x, y + (a < .3 ? T : 0)) * Q.length)]; L[i] = a < .06 ? 2 : .8 + .2 * Math.sin(x * .12 + y * .1 - t * 7); continue; }
      const per = rows * 1.25, u = ((head - y) % per + per) % per, tail = 14 + hash1(x) * 14; if (head > y && u < tail && end > 0) { C[i] = P[Math.floor(hash2(x, y + T) * P.length)]; L[i] = (u < 1 ? .8 : .42 * (1 - u / tail)) * end; }
    }
  }
  const r = LAND ? 43 : 71; if (t > 1) { S.big(r, Math.floor(cols / 2 - 13 * BIG), type('$ echo "hello, world" ', t - 1, 60) + (f % 10 < 6 ? '_' : ''), 1); }
  if (t > 1.5) S.big(r + (LAND ? 2 : 3), Math.floor(cols / 2 - 13 * BIG), type('$ shutdown now', t - 1.5, 60), .8); S.flush();
}
