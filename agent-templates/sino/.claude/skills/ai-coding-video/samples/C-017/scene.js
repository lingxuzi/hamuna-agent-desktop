// C-017 麻胶版画：红黑两色平涂，刀痕是一组留白的线，整版用固定的随机墨点抠出斑驳，动作按每秒 8 格顿挫。
// 海报（揭版露出）→ 凑近看刻刀沿轮廓一圈圈刻出鹤 → 拉开，滚筒给整块版上红墨 → 覆纸揭起，一张张印出来。前半由 opus40 的同名场景改写。
const T1 = 3.0, T2 = 5.625, T3 = 7.5, PAPER = '#ECE4D2', RED = '#C8302A', BLK = '#141210';
// 鹤头轮廓（以画面中心为原点）和向外一圈圈的刀痕
const crane = (() => {
  const P = [[-330, 1150], [-370, 600, -240, 220, -130, 90], [-60, 0, -90, -90, -66, -160], [-40, -262, 80, -278, 132, -206], [240, -176, 380, -150, 452, -108], [350, -104, 220, -104, 138, -104], [96, -60, 72, 10, 60, 90], [30, 260, -90, 480, -60, 1150]], o = [[...P[0]]]; let q = P[0];
  for (const c of P.slice(1)) { for (let i = 1; i <= 16; i++) { const u = i / 16, v = 1 - u; o.push([v ** 3 * q[0] + 3 * v * v * u * c[0] + 3 * v * u * u * c[2] + u ** 3 * c[4], v ** 3 * q[1] + 3 * v * v * u * c[1] + 3 * v * u * u * c[3] + u ** 3 * c[5]]); } q = [c[4], c[5]]; }
  const O = resample(o, 150).map(p => [p.x, p.y]), dist = (x, y) => { let m = 1e9; for (const p of O) { const d = (p[0] - x) ** 2 + (p[1] - y) ** 2; if (d < m) m = d; } return Math.sqrt(m); };
  const rings = []; for (let k = 0; k < 15; k++) { const d = 34 + k * 56, pts = []; for (let i = 0; i <= 150; i++) { const a = -Math.PI * 1.5 + i / 150 * TAU + .0001, cx = 20, cy = -60; let r = 1500; while (r > 0 && dist(cx + Math.cos(a) * r, cy + Math.sin(a) * r) > d) r -= 9; pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]); } rings.push(pts.map((p, i) => { const a = pts[Math.max(0, i - 2)], b = pts[Math.max(0, i - 1)], c = pts[Math.min(150, i + 1)], e = pts[Math.min(150, i + 2)]; return [(a[0] + b[0] + p[0] + c[0] + e[0]) / 5, (a[1] + b[1] + p[1] + c[1] + e[1]) / 5]; })); }
  return { O, rings };
})();
// 在黑底（或红底）上刻：p 0–1；返回刀尖位置。cut 是刻掉的颜色
function carve(g, p, cut, ink, cap) {
  const cuts = []; let tip = null; const nB = 37, nR = crane.rings.length, pb = inv(0, .3, p), pr = inv(.26, 1, p);
  if (pb > 0) { g.save(); g.beginPath(); crane.O.forEach((q, i) => g.lineTo(q[0] + (hash1(i) - .5) * 7, q[1] + (hash1(i + 400) - .5) * 7)); g.closePath(); g.clip(); g.fillStyle = cut; const n = pb * nB; for (let i = 0; i < n; i++) { const y = -290 + i * 40, w = 900 * Math.min(1, n - i); g.beginPath(); g.moveTo(-420, y); g.lineTo(-420 + w, y - 14); g.lineTo(-420 + w + 20, y + 14); g.lineTo(-420 + w, y + 44); g.lineTo(-420, y + 46); g.fill(); if (n - i <= 1) tip = [clamp(-420 + w, -330, 300), y]; }
    if (pb >= 1) { g.fillStyle = ink; g.beginPath(); g.moveTo(-10, 40); g.bezierCurveTo(10, 200, -120, 330, -130, 1160); g.lineTo(80, 1160); g.bezierCurveTo(60, 460, 90, 240, 80, 60); g.closePath(); g.fill(); g.strokeStyle = cut; g.lineCap = 'round'; for (let i = 0; i < 22; i++) { g.lineWidth = 3 + (i % 3) * 2; g.beginPath(); g.moveTo(-40 - i * 4, 120 + i * 46); g.quadraticCurveTo(0 - i * 5, 128 + i * 46, 34 - i * 6, 104 + i * 46); g.stroke(); }
      g.fillStyle = ink; g.beginPath(); g.moveTo(140, -156); g.lineTo(440, -118); g.lineTo(150, -138); g.fill(); g.beginPath(); g.arc(70, -168, 23, 0, TAU); g.fill(); g.fillStyle = cut; g.beginPath(); g.arc(77, -175, 8, 0, TAU); g.fill(); g.strokeStyle = ink; g.lineWidth = 6; for (let i = 0; i < 9; i++) { g.beginPath(); g.moveTo(-40 + i * 5 - i * i * 1.2, -110 + i * 26); g.lineTo(-14 + i * 6 - i * i * 1.2, -84 + i * 26); g.stroke(); }
      if (cap) { g.fillStyle = cap; g.beginPath(); g.ellipse(48, -240, 84, 42, .12, 0, TAU); g.fill(); } }
    g.restore(); }
  const m = pr * nR; for (let k = 0; k < m; k++) { const R = crane.rings[k], q = Math.min(1, m - k), n = q * 150, w = 17 - k * .35; g.fillStyle = cut;
    let i = 0, seg = 0; while (i < n) { const L = 9 + Math.floor(hash2(k, seg) * 15), e = Math.min(i + L, n, 150); if (e - i > 1.5) { const a = [], b = []; for (let j = i; j <= e; j++) { const u = (j - i) / L, h = w * .5 * Math.min(1, u * 5 + .1, (1 - u) * 2.2 + .12) * (.85 + .3 * hash2(j, k)), c = R[Math.floor(j)], d = R[Math.min(150, Math.floor(j) + 1)], z = R[Math.max(0, Math.floor(j) - 1)], l = Math.hypot(d[0] - z[0], d[1] - z[1]) || 1, nx = -(d[1] - z[1]) / l, ny = (d[0] - z[0]) / l; a.push([c[0] + nx * h, c[1] + ny * h]); b.unshift([c[0] - nx * h, c[1] - ny * h]); } g.beginPath(); [...a, ...b].forEach(c => g.lineTo(...c)); g.closePath(); g.fill(); } i += L + 1.2; seg++; }
    if (m - k <= 1) { const j = Math.floor(n), c = R[Math.min(150, j)], z = R[Math.max(0, j - 2)]; tip = [c[0], c[1], Math.atan2(c[1] - z[1], c[0] - z[0])]; } }
  return tip;
}
function gouge(g, x, y, a, t) {                                 // 木柄刻刀，也用红黑平涂画
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = BLK; g.strokeStyle = PAPER; g.lineWidth = 9; g.lineJoin = 'round';
  const sh = (f, p) => { g.beginPath(); p.forEach(q => g.lineTo(...q)); g.closePath(); g.stroke(); g.fillStyle = f; g.fill(); };
  sh('#8E867A', [[0, 0], [44, -20], [190, -20], [190, 20], [44, 20]]); g.fillStyle = PAPER; g.fillRect(52, -5, 136, 8); sh(BLK, [[186, -32], [226, -36], [226, 36], [186, 32]]);
  g.beginPath(); g.moveTo(226, -36); g.bezierCurveTo(330, -76, 420, -62, 540, -58); g.quadraticCurveTo(600, 0, 540, 58); g.bezierCurveTo(420, 62, 330, 76, 226, 36); g.closePath(); g.stroke(); g.fillStyle = RED; g.fill(); g.strokeStyle = PAPER; g.lineWidth = 5; for (const k of [-26, 0, 26]) { g.beginPath(); g.moveTo(262, k * .8); g.quadraticCurveTo(400, k * 1.3, 540, k); g.stroke(); } g.restore();
}
function brayer(g, x, y, w) {                                   // 滚筒
  g.save(); g.translate(x, y); g.fillStyle = BLK; g.strokeStyle = BLK; g.lineWidth = 22; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-w / 2 - 34, 0); g.lineTo(-w / 2 - 34, 116); g.lineTo(-60, 176); g.lineTo(60, 176); g.lineTo(w / 2 + 34, 116); g.lineTo(w / 2 + 34, 0); g.stroke(); g.fillRect(-w / 2 - 34, -10, w + 68, 20);
  g.fillStyle = BLK; g.fillRect(-w / 2 - 6, -64, w + 12, 128); g.fillStyle = RED; g.fillRect(-w / 2, -56, w, 112); g.fillStyle = 'rgba(236,228,210,.5)'; for (let i = 0; i < 30; i++) g.fillRect(-w / 2 + hash1(i * 3) * w * .9, -40 + hash1(i * 7) * 24, 20 + hash1(i) * 90, 4); g.fillStyle = 'rgba(20,18,16,.35)'; g.fillRect(-w / 2, 26, w, 30);
  g.fillStyle = BLK; g.beginPath(); g.roundRect(-34, 168, 68, 330, 30); g.fill(); g.strokeStyle = PAPER; g.lineWidth = 5; for (const k of [-14, 4]) { g.beginPath(); g.moveTo(k, 210); g.lineTo(k + 4, 460); g.stroke(); } g.restore();
}
scene({
  id: 'C-017', name: '麻胶版画', dur: 9.375, still: 2.4,
  fonts: ["900 40px 'Noto Sans SC'"],
  text: '一句话就够刀印第张',
  init() {
    const spk = mk(W, H), g = spk.getContext('2d'), R = mulberry32(26);
    for (let i = 0; i < 9000; i++) { g.fillStyle = '#000'; g.globalAlpha = .5 + R() * .5; g.fillRect(R() * W, R() * H, 1 + R() * 4, 1 + R() * 2); }
    const mkp = (ink, cap) => { const c = mk(720, 900), u = c.getContext('2d'); u.beginPath(); for (const [x, y] of [...linePts(6, 6, 714, 6, 20, 9, 1), ...linePts(714, 6, 714, 894, 24, 9, 2), ...linePts(714, 894, 6, 894, 20, 9, 3), ...linePts(6, 894, 6, 6, 24, 9, 4)]) u.lineTo(x, y); u.fillStyle = ink; u.fill(); u.save(); u.clip(); u.translate(340, 400); u.scale(.8, .8); carve(u, 1, PAPER, ink, cap); u.restore(); u.globalCompositeOperation = 'destination-out'; const Z = mulberry32(77); for (let i = 0; i < 2600; i++) { u.globalAlpha = .5 + Z() * .5; const z = 1 + Z() * 3; u.fillRect(Z() * 720, Z() * 900, z, z); } return c; };
    return { paper: makePaper('#ECE4D2', { seed: 261, grain: 16, blot: 10 }), spk, L: mk(W, H), A: mkp(BLK, RED), R: mkp(RED, BLK), lino: mkp('#6E5646', '#6E5646') };
  },
  speckle(g, s, st, a = 1) { g.save(); g.globalAlpha = a; g.globalCompositeOperation = 'destination-out'; g.translate((st % 3) * 7, (st % 2) * 5); g.drawImage(s.spk, 0, 0); g.restore(); },
  // 刻：整版黑，刀沿轮廓一圈圈往外走
  cutting(ctx, t, s) {
    const tt = stepT(t, 8), st = Math.floor(t * 8), g = s.L.getContext('2d'), z = LAND ? 1.12 : 1.3, cx = LAND ? 900 : 470, cy = LAND ? 520 : 860; g.clearRect(0, 0, W, H); g.fillStyle = BLK; g.fillRect(0, 0, W, H);
    g.save(); g.translate(cx, cy); g.scale(z, z); g.rotate(-.02); const p = clamp(tt / 2.35), tip = carve(g, .04 + .96 * p, PAPER, BLK, null); g.restore(); this.speckle(g, s, st, .6); ctx.drawImage(s.L, 0, 0);
    if (tip && p < 1) { const x = cx + tip[0] * z, y = cy + tip[1] * z, X = clamp(x, 40, W - 60), Y = clamp(y, 60, H - 80), a = .85 + .12 * Math.sin(st * 1.9) + (X > W * .72 ? 1.2 : 0) - (Y > H * .7 ? 1.7 : 0), R = mulberry32(st + 5); for (let i = 0; i < 9; i++) { const q = R() * TAU, d = 30 + R() * 130; ctx.save(); ctx.translate(X + Math.cos(q) * d, Y + Math.sin(q) * d - 30); ctx.rotate(R() * 6); ctx.strokeStyle = i % 3 ? PAPER : RED; ctx.lineWidth = 8 + R() * 6; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 0, 14 + R() * 14, 0, 2.2 + R() * 2); ctx.stroke(); ctx.restore(); } gouge(ctx, X, Y, a, t); }
  },
  // 滚墨：拉开看到整块版，滚筒压过的地方变红
  inking(ctx, t, s) {
    const tt = stepT(t, 8); ctx.fillStyle = '#D8CDB6'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = .55; ctx.drawImage(s.paper, 0, 0, W, H); ctx.globalAlpha = 1;
    const bh = LAND ? 940 : 1290, bw = bh * .8, x = W / 2, y = LAND ? 540 : 830, z = lerp(1.5, 1, eOutCubic(inv(0, .5, tt))); ctx.save(); ctx.translate(x, y); ctx.scale(z, z); ctx.rotate(LAND ? -.03 : -.02);
    ctx.fillStyle = 'rgba(20,18,16,.85)'; ctx.fillRect(-bw / 2 + 22, -bh / 2 + 26, bw, bh); ctx.drawImage(s.lino, -bw / 2, -bh / 2, bw, bh);
    const pass = [[inv(.45, .95, tt), 0, 1], [inv(1.05, 1.55, tt), 1, 0]], rw = LAND ? .54 : .54; let roll = null;
    pass.forEach(([p, c, up], i) => { if (p <= 0) return; const x0 = -bw / 2 + (c ? bw * (1 - rw) : 0), w = bw * rw, Y = up ? lerp(bh / 2 + 60, -bh / 2 - 40, p) : lerp(-bh / 2 - 40, bh / 2 + 60, p); ctx.save(); ctx.beginPath(); up ? ctx.rect(x0, Y, w, bh * 2) : ctx.rect(x0, -bh, w, Y + bh); ctx.clip(); ctx.drawImage(s.R, -bw / 2, -bh / 2, bw, bh); ctx.restore(); if (p < 1 || i === 1) roll = [x0 + w / 2, Y, w]; });
    if (!roll) roll = [-bw / 2 + bw * rw / 2, bh / 2 + 60, bw * rw]; if (tt < 1.7) brayer(ctx, roll[0], roll[1], roll[2]); ctx.restore();
  },
  // 印：纸揭起后一张张落下，最后一条压字
  edition(ctx, t, s) {
    const st = Math.floor(t * 8); ctx.drawImage(s.paper, 0, 0, W, H); const N = LAND ? [4, 1] : [2, 2], w = LAND ? 410 : 480, h = w * 1.25, gx = LAND ? 44 : 32, gy = 60, x0 = (W - N[0] * w - (N[0] - 1) * gx) / 2, y0 = LAND ? 120 : 130; const n = N[0] * N[1];
    for (let i = 0; i < n; i++) { const a = -.14 + i * .24, k = inv(a, a + .12, t); if (k <= 0) continue; const x = x0 + (i % N[0]) * (w + gx) + w / 2, y = y0 + Math.floor(i / N[0]) * (h + gy + 30) + h / 2, z = lerp(1.35, 1, eOutCubic(k)), im = i % 2 ? s.R : s.A; ctx.save(); ctx.translate(x, y); ctx.rotate([-.035, .02, -.015, .03][i % 4]); ctx.scale(z, z); ctx.globalAlpha = k; ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(im, -w / 2, -h / 2, w, h); ctx.restore(); if (k >= 1) { ctx.fillStyle = BLK; ctx.font = "700 34px 'Noto Sans SC'"; ctx.textAlign = 'center'; ctx.fillText(`${i + 1} / ${n}`, x, y + h / 2 + 52); } }
    const k = inv(.95, 1.08, t); if (k > 0) { const g = s.L.getContext('2d'), by = LAND ? 760 : 1520, bh = LAND ? 236 : 260; g.clearRect(0, 0, W, H); g.fillStyle = BLK; g.beginPath(); [...linePts(LAND ? 110 : 60, by, W - (LAND ? 110 : 60), by - 10, 30, 14, 3), ...linePts(W - (LAND ? 110 : 60), by + bh, LAND ? 110 : 60, by + bh + 8, 30, 14, 5)].forEach(p => g.lineTo(...p)); g.fill(); g.font = `900 ${LAND ? 186 : 200}px 'Noto Sans SC'`; g.textAlign = 'center'; g.fillStyle = PAPER; const W1 = '一刀一印'; [...W1].forEach((c, i) => g.fillText(c, W / 2 + (i - 1.5) * (LAND ? 300 : 226), by + bh / 2 + (LAND ? 66 : 72))); this.speckle(g, s, st); const z = lerp(1.18, 1, eOutCubic(k)); ctx.save(); ctx.translate(W / 2, by + bh / 2); ctx.scale(z, z); ctx.translate(-W / 2, -by - bh / 2); ctx.globalAlpha = k; ctx.drawImage(s.L, 0, 0); ctx.restore(); }
    ctx.textAlign = 'left';
  },
  draw(ctx, t, s, f) {
    const sh = k => { const a = 1 - inv(k, k + .3, t); return t >= k && a > 0 ? [(hash1(f * 3) - .5) * 22 * a, (hash1(f * 5) - .5) * 22 * a] : [0, 0]; }, q = [T1, 7.62, 8.45].map(sh).reduce((a, b) => [a[0] + b[0], a[1] + b[1]]);
    ctx.save(); ctx.translate(...q);
    if (t < T1) this.poster(ctx, t, s, f); else if (t < T2) this.cutting(ctx, t - T1, s); else if (t < T3) this.inking(ctx, t - T2, s); else this.edition(ctx, t - T3, s);
    ctx.restore();
    // 海报 → 刻版：黑版从上面压下来；滚墨 → 印：盖上的纸向上揭走
    if (t >= T1 - .25 && t < T1) { const k = eInCubic(inv(T1 - .25, T1, t)); ctx.fillStyle = BLK; ctx.fillRect(0, -10, W, H * k + 10); ctx.fillStyle = RED; ctx.fillRect(0, H * k, W, 26); }
    if (t >= T3 - .3 && t < T3 + .44) { const a = eOutCubic(inv(T3 - .3, T3 - .04, t)), b = eInOutCubic(inv(T3 + .08, T3 + .44, t)), y0 = H * (1 - a), y1 = H * (1 - b) + 40; ctx.save(); ctx.fillStyle = 'rgba(20,18,16,.35)'; ctx.fillRect(0, y0 - 14, W, y1 - y0 + 34); ctx.beginPath(); ctx.rect(0, y0, W, y1 - y0); ctx.clip(); ctx.drawImage(s.paper, 0, 0, W, H); { const bh = LAND ? 940 : 1290, k = inv(T3 - .2, T3 + .02, t); ctx.save(); ctx.globalAlpha = .34 * k; ctx.globalCompositeOperation = 'multiply'; ctx.translate(W / 2, LAND ? 540 : 830); ctx.rotate(LAND ? -.03 : -.02); ctx.drawImage(s.R, -bh * .4, -bh / 2, bh * .8, bh); ctx.restore(); } if (b > 0) { const c = ctx.createLinearGradient(0, y1 - 90, 0, y1); c.addColorStop(0, 'rgba(120,104,80,0)'); c.addColorStop(.7, 'rgba(120,104,80,.55)'); c.addColorStop(1, 'rgba(250,244,230,.9)'); ctx.fillStyle = c; ctx.fillRect(0, y1 - 90, W, 90); } ctx.restore(); }
  },
  poster(ctx, t, s, f) {
    const tt = stepT(t, 8), st = Math.floor(t * 8);
    ctx.drawImage(s.paper, 0, 0, W, H);
    const L = s.L, g = L.getContext('2d'); g.clearRect(0, 0, W, H);
    const red = '#C8302A', blk = '#141210';
    // 构图：竖屏沿用原版（标题在上、太阳居中、山在下）；横屏标题放左上，太阳移到右侧，山横向拉开、整体上移
    const P = LAND ? { sun: [1330, 450], sx: W / 1080, dy: -330, hd: [560, 300], cy: 560, r0: 0, rs: 1180 } : { sun: [540, 820], sx: 1, dy: 0, hd: [540, 470], cy: 236, r0: 250, rs: 1700 };
    const [ux, uy] = P.sun, M = (x, y) => [x * P.sx, y + P.dy];
    // red sun + rays
    g.fillStyle = red; g.save(); g.translate(ux, uy); g.rotate(tt * .15);
    for (let k = 0; k < 16; k++) { g.rotate(TAU / 16); g.beginPath(); g.moveTo(0, 0); g.lineTo(-40, -900); g.lineTo(40, -900); g.closePath(); if (k % 2) g.fill(); }
    g.restore(); // 标题四周留白，光芒到这里断开，边缘是刀口
    { const n = 26, bx = P.hd[0], by = P.hd[1] - (LAND ? 46 : 6), rx = LAND ? 450 : 640, ry = LAND ? 150 : 195; g.fillStyle = '#ECE4D2'; g.globalCompositeOperation = 'destination-out'; g.beginPath(); for (let i = 0; i < n * 4; i++) { const a = i / (n * 4) * TAU, k = Math.pow(Math.pow(Math.abs(Math.cos(a)), 5) + Math.pow(Math.abs(Math.sin(a)), 5), -1 / 5) * (1 + (i % 2) * .035); g.lineTo(bx + Math.cos(a) * rx * k, by + Math.sin(a) * ry * k); } g.fill(); g.globalCompositeOperation = 'source-over'; }
    g.fillStyle = '#ECE4D2'; g.beginPath(); g.arc(ux, uy, 330, 0, TAU); g.fill();
    g.fillStyle = red; g.beginPath(); for (let i = 0; i <= 80; i++) { const a = i / 80 * TAU; const r = 290 + (hash1(i * 7 + (st % 2)) - .5) * 10; g.lineTo(ux + Math.cos(a) * r, uy + Math.sin(a) * r); } g.fill();
    // black mountains with gouge marks
    const mp = new Path2D(); [[0, LAND ? 1480 : 2000], [0, 1000], [220, 860], [360, 960], [560, 780], [760, 980], [900, 900], [1080, 1010], [1080, LAND ? 1480 : 2000]].forEach(([x, y], i) => mp[i ? 'lineTo' : 'moveTo'](...M(x, y))); mp.closePath();
    g.fillStyle = blk; g.fill(mp);
    g.save(); g.clip(mp); g.strokeStyle = '#ECE4D2'; g.lineCap = 'round';
    for (let k = 0; k < (LAND ? 22 : 42); k++) { g.lineWidth = 2 + (k % 3) * 2; g.beginPath(); for (let x = -20; x <= W + 20; x += 30) g.lineTo(x, 900 + P.dy + k * 26 + Math.sin(x * .01 + k) * 20 + (x % 60 === 0 ? 4 : -4) + Math.abs(x / P.sx - 560) * .25); g.stroke(); }
    g.restore();
    // crane
    const cx = lerp(-100, W + 100, t / 3), cy = P.cy - Math.sin(t) * 40, fl = (st % 2) ? 1 : -.6;
    g.save(); g.translate(cx, cy); g.fillStyle = blk;
    g.beginPath(); g.ellipse(0, 0, 70, 22, -.1, 0, TAU); g.fill();
    g.beginPath(); g.moveTo(-20, -5); g.lineTo(-120, -150 * fl); g.lineTo(-40, -150 * fl); g.lineTo(30, -5); g.fill();
    g.lineWidth = 8; g.strokeStyle = blk; g.beginPath(); g.moveTo(60, -10); g.quadraticCurveTo(110, -30, 140, -20); g.stroke(); g.beginPath(); g.moveTo(-60, 5); g.lineTo(-170, 30); g.stroke();
    g.fillStyle = red; g.beginPath(); g.arc(140, -26, 9, 0, TAU); g.fill(); g.restore();
    // headline
    g.fillStyle = blk; g.font = "900 150px 'Noto Sans SC'"; g.textAlign = 'center'; g.fillText('一句话就够', ...P.hd);
    g.fillStyle = red; g.fillRect(P.hd[0] - 370, P.hd[1] + 35, 740, 18);
    g.save(); g.globalCompositeOperation = 'destination-out'; g.translate((st % 3) * 7, (st % 2) * 5); g.drawImage(s.spk, 0, 0); g.restore();
    // print-pull reveal
    const rv = eOutCubic(inv(0, .55, t)); g.save(); g.globalCompositeOperation = 'destination-in'; g.fillRect(0, 0, W, P.r0 + rv * P.rs); g.restore();
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(L, 0, 0); ctx.restore();
    if (rv < 1) { const ry = P.r0 + rv * P.rs - 30; ctx.fillStyle = '#2A2622'; ctx.fillRect(0, ry, W, 60); ctx.fillStyle = '#5C544C'; ctx.fillRect(0, ry, W, 12); }
  }
});
