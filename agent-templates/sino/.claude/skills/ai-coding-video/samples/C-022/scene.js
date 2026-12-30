// C-022 彩色玻璃窗：窗格是一张随机扰动的网格，切成三角和四边形，每格一种宝石色，铅条是粗黑描边；
// 一道斜向光带扫过，每块玻璃按到光带的距离变亮，光束和浮尘只在亮处显出。
// 整扇窗 → 碎玻璃飞拢，拼成一只翠鸟，一片片被光点亮 → 镜头退开，翠鸟是玫瑰窗的圆心，彩色光斑落在教堂石地上。首镜由 opus40 的同名场景改写，横屏重新构图。
const T1 = 3.0, T2 = 6.375, LEAD = '#12100E', curve = P => { const p = new Path2D(); P.forEach((c, i) => i ? (c.length === 2 ? p.lineTo(...c) : c.length === 4 ? p.quadraticCurveTo(...c) : p.bezierCurveTo(...c)) : p.moveTo(...c)); p.closePath(); return p; };
// 维诺格：站点 → 多边形（逐条中垂线裁切）
function voronoi(S, x0, y0, x1, y1) { return S.map((s, i) => { let P = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; for (let j = 0; j < S.length && P.length; j++) { if (j === i) continue; const q = S[j], dx = q[0] - s[0], dy = q[1] - s[1], d2 = dx * dx + dy * dy; if (d2 > 360000) continue; const c = (q[0] * q[0] + q[1] * q[1] - s[0] * s[0] - s[1] * s[1]) / 2, f = p => p[0] * dx + p[1] * dy - c, o = []; for (let k = 0; k < P.length; k++) { const a = P[k], b = P[(k + 1) % P.length], fa = f(a), fb = f(b); if (fa <= 0) o.push(a); if (fa * fb < 0) { const u = fa / (fa - fb); o.push([lerp(a[0], b[0], u), lerp(a[1], b[1], u)]); } } P = o; } return P; }); }
// 翠鸟的画稿：坐标以 (0,0) 为中心，高约 1000；每块形状一组色，里面再切碎
function birdRegions() {
  const R = [], add = (cols, p, n = 0) => R.push({ cols, p: curve(p), n }), disc = (x, y, r) => { const p = new Path2D(); p.arc(x, y, r, 0, TAU); return p; };
  R.push({ cols: ['#F2B632', '#F7CB55', '#E99A24'], p: disc(150, -150, 300), n: 3 }); R.push({ cols: ['#FFE48A', '#FBD46A'], p: disc(150, -150, 190), n: 2 });
  add(['#1B6F55', '#2C9068', '#5FAE5A'], [[-620, 420], [-500, 250, -330, 260, -230, 372], [-360, 470, -500, 480, -620, 420]]); add(['#2C9068', '#7DBB4C'], [[600, 300], [490, 160, 340, 190, 250, 300], [360, 400, 500, 400, 600, 300]]); add(['#1B6F55', '#5FAE5A'], [[-560, -180], [-470, -300, -350, -290, -290, -190], [-380, -110, -480, -110, -560, -180]]);
  add(['#7A4A2A', '#8F5B32', '#5E371F'], [[-900, 392], [-500, 330, -200, 420, 100, 352], [400, 296, 640, 330, 900, 250], [900, 300], [640, 384, 400, 350, 110, 408], [-200, 480, -500, 392, -900, 452]]);
  add(['#123F8C', '#1D57B0'], [[-120, 300], [-200, 420, -250, 520, -262, 640], [-196, 660], [-150, 540, -90, 430, -20, 330]]);                       // 尾
  add(['#E8752A', '#F08C34', '#D65A1E', '#F5A347'], [[96, -186], [230, -120, 240, 60, 150, 220], [90, 320, -40, 372, -120, 322], [-60, 200, -80, 0, 20, -120]]);   // 胸腹
  add(['#0F7FA8', '#1597B8', '#14609E', '#1FA9B4'], [[-20, -190], [-150, -110, -220, 60, -190, 250], [-176, 330, -140, 352, -110, 340], [-20, 260, 90, 120, 90, -30], [90, -120, 50, -190, -20, -190]]);   // 翅
  add(['#1B4FB0', '#2E6FD0', '#0F7FA8'], [[-60, -230], [-90, -360, 20, -440, 140, -420], [250, -400, 280, -300, 250, -240], [200, -170, 90, -140, 0, -160]]);   // 头
  add(['#F2E6CC', '#FFF3DA'], [[70, -190], [130, -230, 220, -230, 262, -214], [230, -120, 160, -90, 96, -120]]); add(['#E8752A', '#F5A347'], [[56, -300], [110, -330, 190, -320, 230, -276], [170, -240, 90, -240, 56, -262]]);
  add(['#2A2C38', '#3B3F50'], [[246, -320], [400, -300, 560, -250, 690, -196], [560, -206, 400, -214, 252, -232]]); add(['#D65A1E'], [[70, 352], [96, 300], [128, 300], [120, 366]]); add(['#D65A1E'], [[-30, 372], [-10, 316], [28, 318], [24, 384]]);
  return R;
}
scene({
  id: 'C-022', name: '彩色玻璃窗', dur: 9.75, still: 5.8,
  fonts: [],
  init() {
    // 构图：竖屏沿用原版（细高的尖拱窗）；横屏窗子加宽、拱顶压到画面上缘，玫瑰窗跟着上移
    const [x0, x1, y0, y1, r, sy, cols, rows] = LAND ? [480, 1440, 40, 1120, 624, 680, 8, 9] : [150, 930, 300, 1760, 507, 840, 6, 12];
    const hw = (x1 - x0) / 2, R = mulberry32(77), win = new Path2D();
    win.moveTo(x0, y1); win.lineTo(x0, sy); win.arc(x0 + r, sy, r, Math.PI, Math.PI + Math.acos((r - hw) / r), false);
    win.arc(x1 - r, sy, r, -Math.acos((r - hw) / r), 0, false); win.lineTo(x1, y1); win.closePath();
    const pts = [];
    for (let j = 0; j <= rows; j++) { pts.push([]); for (let i = 0; i <= cols; i++) { const x = x0 + i * (x1 - x0) / cols, y = y0 + j * (y1 - y0) / rows; const e = (i > 0 && i < cols && j > 0 && j < rows); pts[j].push([x + (e ? (R() - .5) * 90 : 0), y + (e ? (R() - .5) * 80 : 0)]); } }
    const jewels = ['#B3122E', '#1E4FB8', '#138A5A', '#E8A317', '#6B2FA3', '#D2531C', '#1C8FB3'];
    const cells = [];
    for (let j = 0; j < rows; j++) for (let i = 0; i < cols; i++) {
      const q = [pts[j][i], pts[j][i + 1], pts[j + 1][i + 1], pts[j + 1][i]];
      if (R() < .5) { cells.push({ p: [q[0], q[1], q[2]], c: jewels[Math.floor(R() * 7)] }); cells.push({ p: [q[0], q[2], q[3]], c: jewels[Math.floor(R() * 7)] }); }
      else cells.push({ p: q, c: jewels[Math.floor(R() * 7)] });
    }
    cells.forEach(c => { c.cx = c.p.reduce((a, p) => a + p[0], 0) / c.p.length; c.cy = c.p.reduce((a, p) => a + p[1], 0) / c.p.length; c.rgb = hex2rgb(c.c); });
    const rose = [];
    for (let ring = 0; ring < 3; ring++) { const n = [8, 16, 16][ring], r0 = [60, 120, 190][ring], r1 = [120, 190, 250][ring]; for (let k = 0; k < n; k++) rose.push({ r0, r1, a0: k / n * TAU + ring * .2, a1: (k + 1) / n * TAU + ring * .2, rgb: hex2rgb(jewels[(k + ring * 3) % 7]) }); }
    const dust = []; for (let i = 0; i < 120; i++) dust.push([R() * W, R() * H, R() * 2 + 1, R()]);
    // 玻璃纹：竖向波纹、气泡、锤痕，做成一张明暗图
    const gl = mk(512, 512), q = gl.getContext('2d'), I = q.createImageData(512, 512); for (let y = 0; y < 512; y++) for (let x = 0; x < 512; x++) { const v = 128 + (fbm(x * .02 + fbm(x * .01, y * .03, 2) * 3, y * .008, 3) - .5) * 150 + (vnoise(x * .16, y * .16) - .5) * 46, k = (y * 512 + x) * 4; I.data[k] = I.data[k + 1] = I.data[k + 2] = v; I.data[k + 3] = 255; } q.putImageData(I, 0, 0); for (let i = 0; i < 60; i++) { q.fillStyle = 'rgba(255,255,255,.5)'; q.beginPath(); q.ellipse(hash1(i) * 512, hash1(i * 3) * 512, 1.5 + hash1(i * 7) * 2.5, 2 + hash1(i * 5) * 4, 0, 0, TAU); q.fill(); }
    // 翠鸟窗：先画成亮、暗两张整图，碎片动画只管裁
    const Z = LAND ? 1.02 : 1.16, ox = LAND ? 830 : 440, oy = LAND ? 500 : 960, SR2 = mulberry32(5), S = []; const cw = LAND ? 128 : 135; for (let y = -cw / 2, r = 0; y < H + cw; y += cw * .9, r++) for (let x = (r % 2) * cw / 2 - cw / 2; x < W + cw; x += cw) S.push([x + (SR2() - .5) * cw * .75, y + (SR2() - .5) * cw * .75]);
    const V = voronoi(S, -40, -40, W + 40, H + 40), SM = []; for (let y = -560; y < 700; y += 74) for (let x = -640; x < 720; x += 78) SM.push([x + (SR2() - .5) * 66, y + (SR2() - .5) * 62]); const VM = voronoi(SM, -960, -600, 960, 720);
    const sky = ['#17327A', '#1E4FB8', '#2A3F9C', '#3B2A86', '#1C6FB3', '#23479F'], low = ['#0F5A63', '#138A5A', '#17747F', '#0D4B6B'], regs = birdRegions();
    const paint = lit => { const c = mk(W, H), g = c.getContext('2d'); g.fillStyle = LEAD; g.fillRect(0, 0, W, H); const shade = (hex, k) => { const [r, gg, b] = hex2rgb(hex), j = .82 + .36 * hash1(k * 7 + 3), u = lit ? 1.12 : .3; return `rgb(${[r, gg, b].map(v => Math.min(255, v * j * u + (lit ? 16 : 3))).join(',')})`; }; const tr = (P, f) => { g.beginPath(); P.forEach(p => g.lineTo(p[0], p[1])); g.closePath(); f && f(); };
      V.forEach((P, i) => { if (!P.length) return; const cy = S[i][1], set = cy > oy + 380 * Z + 60 * Math.sin(S[i][0] * .006) ? low : sky; tr(P); g.fillStyle = shade(set[Math.floor(hash1(i * 13 + 1) * set.length)], i); g.fill(); g.lineWidth = 9; g.strokeStyle = LEAD; g.stroke(); });
      g.save(); g.translate(ox, oy); g.scale(Z, Z); regs.forEach((R, ri) => { g.save(); g.clip(R.p); VM.forEach((P, i) => { if (!P.length) return; tr(P); g.fillStyle = shade(R.cols[Math.floor(hash1(i * 5 + ri * 31) * R.cols.length)], i + ri * 97); g.fill(); g.lineWidth = 6; g.strokeStyle = LEAD; g.stroke(); }); g.restore(); g.lineWidth = 13; g.lineJoin = 'round'; g.strokeStyle = LEAD; g.stroke(R.p); }); g.fillStyle = LEAD; g.beginPath(); g.arc(178, -322, 26, 0, TAU); g.fill(); g.fillStyle = lit ? '#FFF6DC' : '#4a463c'; g.beginPath(); g.arc(186, -330, 9, 0, TAU); g.fill();
      if (1) { g.strokeStyle = LEAD; g.lineWidth = 7; for (let i = 0; i < 4; i++) { g.beginPath(); g.moveTo(-150 + i * 34, -20 - i * 34); g.quadraticCurveTo(-150 + i * 40, 120, -120 + i * 34, 300 - i * 70); g.stroke(); } } g.restore();
      g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = lit ? .75 : .4; g.fillStyle = g.createPattern(gl, 'repeat'); g.fillRect(0, 0, W, H); g.restore(); g.globalCompositeOperation = 'source-over'; return c; };
    const lit = paint(1), dark = paint(0);
    // 玫瑰窗：圆心是翠鸟，外面三圈花瓣格；另出一张只有颜色的投影图
    const RR = 460, rw = mk(RR * 2, RR * 2), g = rw.getContext('2d'); g.translate(RR, RR); g.fillStyle = LEAD; g.beginPath(); g.arc(0, 0, RR, 0, TAU); g.fill(); const RP = mulberry32(12), cellp = (r0, r1, a0, a1, c, dot) => { g.beginPath(); g.arc(0, 0, r1, a0, a1); g.arc(0, 0, r0, a1, a0, true); g.closePath(); g.fillStyle = c; g.fill(); g.lineWidth = 6; g.strokeStyle = LEAD; g.stroke(); };
    const N = 12; for (let k = 0; k < N; k++) { const a = k / N * TAU, da = TAU / N; for (const [r0, r1, m, set] of [[196, 250, 2, ['#E8A317', '#F7CB55']], [250, 310, 2, ['#B3122E', '#D2531C']], [404, 446, 3, ['#1E4FB8', '#1C8FB3', '#6B2FA3']]]) for (let i = 0; i < m; i++) cellp(r0, r1, a + i * da / m, a + (i + 1) * da / m, set[(i + k) % set.length]); cellp(310, 404, a, a + da, ['#16398F', '#4A2590'][k % 2]); } for (let k = 0; k < N; k++) { const a = k / N * TAU, da = TAU / N; g.save(); g.rotate(a + da / 2); for (const [x, y, r, c] of [[0, -372, 25, '#E8A317'], [-27, -345, 22, '#C81E3C'], [27, -345, 22, '#C81E3C'], [0, -331, 14, '#2BA46C']]) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = c; g.fill(); g.lineWidth = 6; g.stroke(); } g.restore(); }
    g.save(); g.globalCompositeOperation = 'overlay'; g.globalAlpha = .6; g.beginPath(); g.arc(0, 0, RR, 0, TAU); g.clip(); g.fillStyle = g.createPattern(gl, 'repeat'); g.fillRect(-RR, -RR, RR * 2, RR * 2); g.restore();
    const med = 190, sc = med / (SHORT * .43), bx = ox + (LAND ? 60 : 60), by = oy - 30 * Z; const proj = mk(RR * 2, RR * 2), pg = proj.getContext('2d'); pg.filter = 'blur(5px)'; pg.drawImage(rw, 0, 0); pg.save(); pg.beginPath(); pg.arc(RR, RR, med, 0, TAU); pg.clip(); pg.translate(RR, RR); pg.scale(sc, sc); pg.drawImage(lit, -bx, -by); pg.restore();
    const cs = V.map((P, i) => ({ P, i, x: S[i][0], y: S[i][1] })).filter(c => c.P.length > 2);
    return { win, cells, rose, dust, rc: LAND ? [960, 400] : [540, 640], wall: makePaper('#2B2723', { seed: 7, grain: 14, blot: 16 }), stone: makePaper('#3A342F', { seed: 17, grain: 18, blot: 20 }), lit, dark, cs, rw, RR, proj, med, sc, bx, by };
  },
  windowS(ctx, t, s) {
    ctx.drawImage(s.wall, 0, 0, W, H);
    ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 3;
    for (let y = 0; y < H; y += 120) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); for (let x = (y / 120 % 2) * 110; x < W; x += 220) { ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + 120); ctx.stroke(); } }
    const pos = lerp(-500, 2400, t / 3);
    const light = (x, y) => { const d = (x * .55 + y * .83) - pos; const beam = Math.exp(-d * d / (2 * 260 * 260)); const passed = smooth(0, 500, -d); return Math.max(beam, .55 * passed); };
    const col = (rgb, L) => `rgb(${rgb.map(v => Math.min(255, v * (.18 + 1.05 * L) + 190 * Math.pow(L, 4))).join(',')})`;
    ctx.save(); ctx.clip(s.win);
    for (const c of s.cells) { ctx.beginPath(); c.p.forEach(p => ctx.lineTo(p[0], p[1])); ctx.closePath(); ctx.fillStyle = col(c.rgb, light(c.cx, c.cy)); ctx.fill(); }
    const [cx, cy] = s.rc;
    ctx.beginPath(); ctx.arc(cx, cy, 262, 0, TAU); ctx.fillStyle = '#111'; ctx.fill();
    for (const r of s.rose) { const am = (r.a0 + r.a1) / 2, rm = (r.r0 + r.r1) / 2; ctx.beginPath(); ctx.arc(cx, cy, r.r1, r.a0, r.a1); ctx.arc(cx, cy, r.r0, r.a1, r.a0, true); ctx.closePath(); ctx.fillStyle = col(r.rgb, light(cx + Math.cos(am) * rm, cy + Math.sin(am) * rm)); ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = '#141210'; ctx.stroke(); }
    ctx.beginPath(); ctx.arc(cx, cy, 60, 0, TAU); ctx.fillStyle = col([240, 190, 60], light(cx, cy)); ctx.fill(); ctx.stroke();
    ctx.lineJoin = 'round';
    for (const c of s.cells) { if (Math.hypot(c.cx - cx, c.cy - cy) < 250) continue; ctx.beginPath(); c.p.forEach(p => ctx.lineTo(p[0], p[1])); ctx.closePath(); ctx.lineWidth = 9; ctx.strokeStyle = '#141210'; ctx.stroke(); ctx.lineWidth = 2; ctx.strokeStyle = 'rgba(120,110,100,.5)'; ctx.stroke(); }
    ctx.restore();
    ctx.lineWidth = 22; ctx.strokeStyle = '#4A433C'; ctx.stroke(s.win); ctx.lineWidth = 4; ctx.strokeStyle = '#1A1714'; ctx.stroke(s.win);
    // god rays
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (let k = 0; k < 5; k++) {
      const x = pos * .6 - 300 + k * 120; const g = ctx.createLinearGradient(x, 0, x + 700, H);
      g.addColorStop(0, 'rgba(255,220,150,0)'); g.addColorStop(.5, 'rgba(255,220,150,.07)'); g.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + 90, 0); ctx.lineTo(x + 900, H); ctx.lineTo(x + 700, H); ctx.fill();
    }
    for (const [x, y, r, p] of s.dust) { const yy = (y + t * 30 * (p + .3)) % H, xx = x + Math.sin(t + p * 9) * 20; const L = light(xx, yy); if (L > .3) { ctx.fillStyle = `rgba(255,235,190,${L * .7})`; ctx.beginPath(); ctx.arc(xx, yy, r, 0, TAU); ctx.fill(); } }
    ctx.restore();
  },
  // 近看翠鸟窗：k 是一片片亮起来的时间
  panel(ctx, t, s, fly = false) {
    if (!fly) ctx.drawImage(s.dark, 0, 0); const LX = LAND ? 1000 : 620, LY = LAND ? 330 : 760;
    for (const c of s.cs) {
      const d = Math.hypot(c.x - LX, c.y - LY), h = hash1(c.i * 11 + 2), on = inv(.74 + d / (LAND ? 1050 : 1000) * .95 + h * .16, .99 + d / (LAND ? 1050 : 1000) * .95 + h * .16, t); let dx = 0, dy = 0, r = 0, z = 1, a = on > 0 ? (.8 + .2 * Math.sin(on * Math.PI)) * Math.min(1, on * 1.2) + .0 : 0; const sw = (c.x * .6 + c.y * .8) - lerp(-600, 3000, inv(1.6, 3.6, t)); const beam = Math.exp(-sw * sw / 70000);
      if (fly) { const q = eInOutCubic(inv(h * .28, .55 + h * .3, t)); if (q <= 0) continue; const an = hash1(c.i * 3) * TAU; dx = (1 - q) * Math.cos(an) * W * .55; dy = (1 - q) * (Math.sin(an) * H * .4 + H * .3); r = (1 - q) * (h - .5) * 7; z = lerp(.5, 1, q); if (q > .995) { dx = dy = r = 0; z = 1; } }
      if (!fly && a <= 0) continue; ctx.save(); ctx.translate(c.x + dx, c.y + dy); ctx.rotate(r); ctx.scale(z, z); ctx.beginPath(); c.P.forEach(p => ctx.lineTo(p[0] - c.x, p[1] - c.y)); ctx.closePath(); ctx.save(); ctx.clip(); const m = 150, X = c.x - m, Y = c.y - m; if (fly) { ctx.drawImage(s.dark, X, Y, 2 * m, 2 * m, -m, -m, 2 * m, 2 * m); a = Math.max(a, .75 * Math.exp(-(((t - .25 - h * .3) / .2) ** 2))); } if (a > 0) { ctx.globalAlpha = a; ctx.drawImage(s.lit, X, Y, 2 * m, 2 * m, -m, -m, 2 * m, 2 * m); if (beam > .03 && t > 1.3) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = beam * .42 * a; ctx.drawImage(s.lit, X, Y, 2 * m, 2 * m, -m, -m, 2 * m, 2 * m); } } ctx.restore(); if (fly && (dx || dy)) { ctx.lineWidth = 8; ctx.strokeStyle = LEAD; ctx.stroke(); } ctx.restore();
    }
  },
  // 教堂里：窗在高处，石地上落着它的影子
  nave(ctx, t, s) {
    const z = lerp(LAND ? 5.6 : 5.2, 1, eInOutCubic(inv(0, 1.15, t))) * lerp(1.05, 1, inv(1, 3.4, t)), [rx, ry, r] = LAND ? [960, 372, 316] : [540, 600, 420], fy = LAND ? 770 : 1290, k = r / s.RR, gx = rx, gy = lerp(ry, H / 2, inv(5, 1, z)); ctx.save(); ctx.fillStyle = '#0C0A0B'; ctx.fillRect(0, 0, W, H); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-lerp(W / 2, rx, (z - 1) / 4), -lerp(H / 2, ry, clamp((z - 1) / 3.6)));
    ctx.drawImage(s.wall, 0, 0, W, H); ctx.fillStyle = 'rgba(8,7,12,.5)'; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = 'rgba(0,0,0,.4)'; ctx.lineWidth = 3; for (let y = 0, j = 0; y < fy; y += 74, j++) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); for (let x = (j % 2) * 80; x < W; x += 160) { ctx.moveTo(x, y); ctx.lineTo(x, y + 74); } ctx.stroke(); }
    // 地面：透视石板
    ctx.save(); ctx.beginPath(); ctx.rect(0, fy, W, H - fy); ctx.clip(); ctx.drawImage(s.stone, 0, fy, W, H - fy); const vg = ctx.createLinearGradient(0, fy, 0, H); vg.addColorStop(0, 'rgba(5,5,10,.72)'); vg.addColorStop(1, 'rgba(5,5,10,.25)'); ctx.fillStyle = vg; ctx.fillRect(0, fy, W, H - fy); const vy = fy - (LAND ? 170 : 260); ctx.strokeStyle = 'rgba(0,0,0,.5)'; ctx.lineWidth = 3; ctx.beginPath(); for (let i = -16; i <= 16; i++) { ctx.moveTo(rx + i * 70, fy); ctx.lineTo(rx + i * 70 * (H - vy) / (fy - vy), H); } for (let i = 1; i < 14; i++) { const y = vy + (fy - vy) * 14 / (14 - i * .98); if (y > H + 200) break; ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();
    // 彩色光斑：把玫瑰窗压扁斜铺在地上，随日头慢慢挪
    const on = smooth(.7, 1.7, t), dx = lerp(-150, 40, inv(.6, 3.4, t)), py = fy + (H - fy) * (LAND ? .53 : .46), pw = (LAND ? 560 : 500); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .95 * on; ctx.save(); ctx.translate(rx + dx, py); ctx.transform(1, 0, -.75, (LAND ? .235 : .46), 0, 0); ctx.drawImage(s.proj, -pw, -pw, pw * 2, pw * 2); ctx.restore(); ctx.globalAlpha = .35 * on; const gg = ctx.createRadialGradient(rx + dx, py, 20, rx + dx, py, pw * 1.5); gg.addColorStop(0, 'rgba(255,170,90,.5)'); gg.addColorStop(1, 'rgba(120,90,200,0)'); ctx.fillStyle = gg; ctx.fillRect(0, fy, W, H - fy); ctx.restore();
    // 玫瑰窗
    ctx.save(); ctx.translate(rx, ry); ctx.save(); ctx.globalCompositeOperation = 'lighter'; const hg = ctx.createRadialGradient(0, 0, r * .8, 0, 0, r * 2); hg.addColorStop(0, `rgba(150,120,220,${.5 * on + .1})`); hg.addColorStop(1, 'rgba(120,80,160,0)'); ctx.fillStyle = hg; ctx.fillRect(-r * 2, -r * 2, r * 4, r * 4); ctx.restore(); ctx.beginPath(); ctx.arc(0, 0, r + 34, 0, TAU); ctx.fillStyle = '#4A433C'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = '#1A1714'; for (const q of [34, 22, 8]) { ctx.beginPath(); ctx.arc(0, 0, r + q, 0, TAU); ctx.stroke(); } for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; ctx.beginPath(); ctx.moveTo(Math.cos(a) * (r + 8), Math.sin(a) * (r + 8)); ctx.lineTo(Math.cos(a) * (r + 34), Math.sin(a) * (r + 34)); ctx.stroke(); }
    ctx.scale(k, k); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(s.rw, -s.RR, -s.RR); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = .3 + .1 * Math.sin(t * 2.4); ctx.drawImage(s.rw, -s.RR, -s.RR); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.save(); ctx.beginPath(); ctx.arc(0, 0, s.med, 0, TAU); ctx.clip(); ctx.scale(s.sc, s.sc); ctx.drawImage(s.lit, -s.bx, -s.by); ctx.restore(); ctx.lineWidth = 9; ctx.strokeStyle = LEAD; ctx.beginPath(); ctx.arc(0, 0, s.med, 0, TAU); ctx.stroke(); ctx.restore();
    // 两侧的柱子和拱
    for (const sd of LAND ? [-1, 1, -2, 2] : [-1, 1]) { const w = LAND ? 128 : 116, x = LAND ? rx + Math.sign(sd) * (Math.abs(sd) === 1 ? 560 : 840) : rx + sd * 505, by2 = fy + (LAND ? (Math.abs(sd) === 1 ? 26 : 120) : 50), g = ctx.createLinearGradient(x - w / 2, 0, x + w / 2, 0), li = sd < 0 ? [.1, .9] : [.9, .1]; g.addColorStop(0, sd > 0 ? '#5B4E4A' : '#16120F'); g.addColorStop(.5, '#2B2522'); g.addColorStop(1, sd > 0 ? '#16120F' : '#5B4E4A'); ctx.fillStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.ellipse(x + sd * 20, by2 + 14, w * .9, 18, 0, 0, TAU); ctx.fill(); ctx.fillStyle = g; ctx.fillRect(x - w / 2, -400, w, by2 + 400); ctx.fillRect(x - w * .66, by2 - 34, w * 1.32, 46); ctx.fillRect(x - w * .58, by2 - 58, w * 1.16, 24); ctx.strokeStyle = 'rgba(0,0,0,.35)'; ctx.lineWidth = 5; for (const q of [-.25, .02, .28]) { ctx.beginPath(); ctx.moveTo(x + q * w, -400); ctx.lineTo(x + q * w, by2 - 60); ctx.stroke(); } }
    // 光束和浮尘
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const cols = ['255,190,90', '230,70,80', '90,130,255', '90,210,190', '200,110,240']; for (let i = 0; i < 9; i++) { const a = (i - 4) / 4.5, x0 = rx + a * r * .86, x1 = rx + dx + a * pw * .92, g = ctx.createLinearGradient(0, ry, 0, py); g.addColorStop(0, `rgba(${cols[i % 5]},${.2 * on})`); g.addColorStop(1, `rgba(${cols[i % 5]},${.03 * on})`); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x0 - r * .1, ry + r * .3); ctx.lineTo(x0 + r * .1, ry + r * .3); ctx.lineTo(x1 + pw * .15, py); ctx.lineTo(x1 - pw * .15, py); ctx.fill(); } s.dust.forEach(([x, y, q, p], i) => { const u = (p + t * .04) % 1, X = lerp(rx + (x / W - .5) * r * 1.6, rx + dx + (x / W - .5) * pw * 1.7, u) + Math.sin(t + i) * 12, Y = lerp(ry + r * .5, py, u); ctx.fillStyle = `rgba(255,235,200,${.5 * on * (.4 + .6 * Math.sin(t * 2 + i) ** 2)})`; ctx.beginPath(); ctx.arc(X, Y, q, 0, TAU); ctx.fill(); }); ctx.restore();
    // 走进光里的人
    const wx = rx + (LAND ? lerp(-760, -230, inv(.9, 3.4, t)) : lerp(-430, -150, inv(.9, 3.4, t))), wy = fy + (H - fy) * (LAND ? .42 : .5), st = Math.sin(t * 7), hh = LAND ? 1 : 1.35; ctx.save(); ctx.translate(wx, wy); ctx.scale(hh, hh); ctx.fillStyle = 'rgba(0,0,0,.5)'; ctx.beginPath(); ctx.ellipse(16, 2, 46, 8, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#0B0A0D'; ctx.lineCap = 'round'; ctx.strokeStyle = '#0B0A0D'; ctx.lineWidth = 12; for (const q of [1, -1]) { ctx.beginPath(); ctx.moveTo(0, -60); ctx.lineTo(q * st * 18, -4); ctx.stroke(); } ctx.beginPath(); ctx.moveTo(-15, -138); ctx.quadraticCurveTo(0, -150, 15, -138); ctx.lineTo(26, -38); ctx.lineTo(-26, -38); ctx.fill(); ctx.beginPath(); ctx.arc(2, -160, 15, 0, TAU); ctx.fill(); ctx.strokeStyle = 'rgba(255,190,130,.7)'; ctx.lineWidth = 3; ctx.globalAlpha = on; ctx.beginPath(); ctx.arc(2, -160, 15, -1.3, .9); ctx.moveTo(15, -138); ctx.lineTo(26, -42); ctx.stroke(); ctx.restore(); ctx.restore();
  },
  draw(ctx, t, s) {
    if (t < T1 - .4) this.windowS(ctx, t, s);
    else if (t < T1 + .55) { this.windowS(ctx, t, s); const a = smooth(T1 - .35, T1 + .35, t); ctx.fillStyle = `rgba(10,8,9,${.86 * a})`; ctx.fillRect(0, 0, W, H); this.panel(ctx, t - T1 + .35, s, true); }
    else if (t < T2) { const u = t - T1 - .25, z = lerp(1.07, 1, eOutCubic(inv(.3, 3, u))); ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2); this.panel(ctx, u + .35, s); ctx.restore(); ctx.save(); ctx.globalCompositeOperation = 'lighter'; const x = lerp(-900, W + 700, inv(1.2, 3.2, u)); for (let k = 0; k < 4; k++) { const g = ctx.createLinearGradient(x + k * 150, 0, x + k * 150 + 160, 60); g.addColorStop(0, 'rgba(255,225,160,0)'); g.addColorStop(.5, 'rgba(255,225,160,.09)'); g.addColorStop(1, 'rgba(255,225,160,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(x + k * 150 + 300, 0); ctx.lineTo(x + k * 150 + 430, 0); ctx.lineTo(x + k * 150 - 200, H); ctx.lineTo(x + k * 150 - 420, H); ctx.fill(); } ctx.restore(); }
    else this.nave(ctx, t - T2, s);
    vignette(ctx, .4, .45);
  }
});
