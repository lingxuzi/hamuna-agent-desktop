// 三个分镜：金砖聚成鱼、摆尾 → 推进鱼眼，近看石片一圈圈嵌进灰泥 → 小砖从中心一片片翻面，
// 变成一整面海景壁画，鱼跃出水面，光从墙上扫过。
// C-023 金色马赛克：在鱼的轮廓里按网格取点，每点一块金色方砖，砖从四周旋转着飞来拼成鱼；
// 拼好后整条鱼按正弦波摆尾，每块砖各自按相位闪一下高光。由 opus40 的同名场景改写，横屏重新构图。
scene({
  id: 'C-023', name: '金色马赛克', dur: 9.75, still: 2.4,
  fonts: [],
  init() {
    // 构图：竖屏鱼放在画面正中；横屏鱼放大 1.2 倍放在画面正中，马赛克从四周飞来的范围横向拉开
    const k = LAND ? 1.2 : 1.22, cx = LAND ? W / 2 : 560, cy = LAND ? H / 2 : 960, M = (x, y) => [(x - 620) * k + cx, (y - 830) * k + cy];
    const [ex, ey] = M(330, 770), [bx, by] = M(700, 850), tailX = M(230, 0)[0];
    const pts = samplePoints(g => {
      g.translate(cx, cy); g.scale(k, k); g.translate(-620, -830);
      g.fillStyle = '#000'; g.beginPath(); g.moveTo(230, 800); g.bezierCurveTo(250, 640, 520, 600, 700, 700); g.bezierCurveTo(780, 740, 830, 760, 880, 700);
      g.lineTo(980, 610); g.quadraticCurveTo(960, 700, 1010, 780); g.lineTo(890, 780); g.bezierCurveTo(820, 860, 600, 960, 420, 930); g.bezierCurveTo(300, 910, 225, 880, 230, 800); g.fill();
      g.beginPath(); g.moveTo(440, 900); g.quadraticCurveTo(420, 1030, 520, 1060); g.quadraticCurveTo(500, 980, 520, 910); g.fill();
    }, 15, 32);
    const R = mulberry32(32), tiles = pts.map(([x, y], i) => {
      const a = R() * TAU, r = 300 + R() * 900; const eye = Math.hypot(x - ex, y - ey) < 22 * k, belly = y > by && x < bx;
      return { x, y, sx: W / 2 + Math.cos(a) * r * (LAND ? 1.4 : 1), sy: H / 2 + Math.sin(a) * r * (LAND ? 1 : 1.4), d: R() * .6, c: eye ? [20, 40, 90] : belly ? hex2rgb(['#F6E7B6', '#EBD79A'][i % 2]) : hex2rgb(['#C9982E', '#E8C15A', '#F6DC8C', '#A87A22', '#D9AE45'][Math.floor(R() * 5)]), ph: R() * TAU, s: 12 + R() * 3 };
    });
    const bub = []; for (let i = 0; i < 90; i++) bub.push([R() * W, R() * H, R(), R() * TAU]);
    // 竖屏上下各添一条小鱼，反着游
    const mini = LAND ? [] : [[760, 400, -.62], [330, 1560, .62]].map(([mx, my, q], n) => ({ q, mx, my, pts: samplePoints(g => { g.translate(mx, my); g.scale(q, Math.abs(q)); g.translate(-620, -830); fishPath(g); g.fill(); }, 15, 40 + n).map(([x, y]) => ({ x, y, a: R() * TAU, r: 500 + R() * 600, d: .25 + R() * .6, ph: R() * TAU, c: hex2rgb(['#C9982E', '#E8C15A', '#F6DC8C', '#A87A22', '#5F8FA8'][Math.floor(R() * 5)]) })) }));
    return { tiles, bub, tailX, span: 780 * k, mini, eye: [ex, ey], macro: macroInit(), wall: wallInit() };
  },
  draw(ctx, t, s) {
    if (t < G1) {
      const z = eInCubic(inv(G1 - .5, G1, t)), sc = lerp(1, 4.2, z);      // 推向鱼眼
      ctx.fillStyle = '#070504'; ctx.fillRect(0, 0, W, H); ctx.save(); ctx.translate(lerp(s.eye[0], W / 2, z), lerp(s.eye[1], H / 2, z)); ctx.scale(sc, sc); ctx.translate(-s.eye[0], -s.eye[1]); this.school(ctx, t, s); ctx.restore();
      const f = inv(G1 - .14, G1, t); if (f > 0) { ctx.globalAlpha = f; macro(ctx, 0, s.macro, .8 + .2 * f); ctx.globalAlpha = 1; }
    } else {
      if (t < G2 + .8) macro(ctx, t - G1, s.macro);
      if (t > G2 - .1) wall(ctx, t - G2, s.wall);
    }
  },
  school(ctx, t, s) {
    const g = ctx.createRadialGradient(W / 2, H / 2, 50, W / 2, H / 2, 1100); g.addColorStop(0, '#2A1E10'); g.addColorStop(1, '#070504'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    for (const [x, y, r, p] of s.bub) { const yy = ((y - t * 60 * (r + .3)) % H + H) % H; ctx.fillStyle = `rgba(232,193,90,${.15 + .25 * r})`; ctx.fillRect(x + Math.sin(t * 2 + p) * 10, yy, 7, 7); }
    for (const m of s.mini) for (const q of m.pts) {
      const k = eInOutCubic(inv(q.d, q.d + 1.1, t)), wv = Math.sin(q.x * .02 * Math.sign(m.q) - t * 5) * 14 * Math.abs(q.x - m.mx) / 240 * k, x = lerp(m.mx + Math.cos(q.a) * q.r, q.x + t * 24 * Math.sign(m.q) - 30 * Math.sign(m.q), k), y = lerp(m.my + Math.sin(q.a) * q.r, q.y + wv, k);
      const gl = Math.pow(Math.max(0, Math.sin(t * 3 + q.x * .02 + q.ph * .3)), 12), L = .7 + .6 * gl; ctx.fillStyle = `rgb(${q.c.map(v => Math.min(255, v * L + gl * 60)).join(',')})`; ctx.fillRect(x - 6.5, y - 6.5, 13, 13);
    }
    const swim = t;
    for (const q of s.tiles) {
      const k = eInOutCubic(inv(q.d, q.d + 1.1, t));
      const wave = Math.sin(q.x * .012 - swim * 4) * 26 * ((q.x - s.tailX) / s.span) * k;
      const tx = q.x + Math.sin(swim * 1.2) * 20, ty = q.y + wave - 30 * Math.sin(swim * .9);
      const va = (1 - k) * 4 + q.ph; const x = lerp(q.sx, tx, k) + Math.cos(va) * (1 - k) * 80, y = lerp(q.sy, ty, k) + Math.sin(va) * (1 - k) * 80;
      const glint = Math.pow(Math.max(0, Math.sin(t * 3 + q.x * .02 - q.y * .01 + q.ph * .3)), 12);
      const L = .75 + .6 * glint; ctx.fillStyle = `rgb(${q.c.map(v => Math.min(255, v * L + glint * 60)).join(',')})`;
      const w = q.s * (.7 + .3 * Math.abs(Math.cos(q.ph + t * 2 * (1 - k))));
      ctx.fillRect(x - w / 2, y - q.s / 2, w, q.s);
    }
  }
});

const G1 = 3, G2 = 6;                                                  // 两次换景
function fishPath(g) {
  g.fillStyle = '#000'; g.beginPath(); g.moveTo(230, 800); g.bezierCurveTo(250, 640, 520, 600, 700, 700); g.bezierCurveTo(780, 740, 830, 760, 880, 700); g.lineTo(980, 610); g.quadraticCurveTo(960, 700, 1010, 780); g.lineTo(890, 780); g.bezierCurveTo(820, 860, 600, 960, 420, 930); g.bezierCurveTo(300, 910, 225, 880, 230, 800);
  g.moveTo(440, 900); g.quadraticCurveTo(420, 1030, 520, 1060); g.quadraticCurveTo(500, 980, 520, 910);
}

// ② 近看：一圈圈石片。每片是不规则四边形，有厚度、亮边、金箔的斑驳
function macroInit() {
  const R = mulberry32(231), T = [], st = 66, C = [W / 2, H / 2];
  const pal = i => i < 2 ? ['#0E1838', '#17264F', '#0B1230'] : i === 2 ? ['#1F4E8C', '#2C6DB0', '#183D73'] : i === 3 ? ['#3E93B8', '#2B7AA6', '#62B3C9'] : i === 4 ? ['#F2E9CF', '#E3D5AE', '#FFF8E2'] : i === 5 ? ['#7E1F1C', '#A3302A', '#5F1512'] : i === 9 || i === 13 ? ['#B8542E', '#D0713C', '#983E22'] : ['#C9982E', '#E8C15A', '#F6DC8C', '#A87A22', '#D9AE45'];
  const n = Math.ceil(Math.hypot(W, H) / 2 / st) + 1;
  for (let i = 0; i < n; i++) {
    const r = i * st, m = i ? Math.round(TAU * r / st) : 1, a0 = R() * TAU, P = pal(i);
    for (let j = 0; j < m; j++) {
      const a = a0 + (j + .5) / m * TAU, x = C[0] + Math.cos(a) * r, y = C[1] + Math.sin(a) * r; if (x < -80 || x > W + 80 || y < -80 || y > H + 80) continue;
      const hw = (i ? TAU * r / m / 2 : 34) - 5, hh = st / 2 - 5, jt = () => (R() - .5) * 9, k = i ? 1 + hh / r * .9 : 1, q = i ? 1 - hh / r * .9 : 1;
      const quad = i ? [[-hw * q + jt(), -hh + jt()], [hw * q + jt(), -hh + jt()], [hw * Math.min(k, 1.3) + jt(), hh + jt()], [-hw * Math.min(k, 1.3) + jt(), hh + jt()]] : circlePts(0, 0, 30, 9);
      const inner = i <= 7, d = inner ? .1 + (7 - i) * .3 + j / m * .34 : -9 + R();
      T.push({ x, y, rot: a - Math.PI / 2, quad, c: hex2rgb(P[Math.floor(R() * P.length)]), gold: i > 5 && i !== 9 && i !== 13, d, ph: R() * TAU, tl: R(), u: R() * 180, v: R() * 180, off: R() * .5 });
    }
  }
  const leaf = mk(256, 256), g = leaf.getContext('2d'), im = g.createImageData(256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) { const v = fbm(x * .05, y * .05, 4), w = vnoise(x * .25, y * .25), o = (y * 256 + x) * 4, dk = v < .42; im.data[o] = im.data[o + 1] = im.data[o + 2] = dk ? 30 : 255; im.data[o + 3] = dk ? (0.42 - v) * 420 : Math.max(0, v - .55) * 320 + w * 26; }
  g.putImageData(im, 0, 0);
  return { T, leaf, bed: makePaper('#9A8D78', { seed: 235, blot: 26, grain: 40, fiber: .2 }) };
}
function macro(ctx, t, M, z0 = 1) {
  ctx.save(); const z = (LAND ? 1.12 : 1.2) - .1 * eInOutCubic(inv(0, 3.4, t)); ctx.fillStyle = '#5E5344'; ctx.fillRect(0, 0, W, H);
  ctx.translate(W / 2, H / 2); ctx.rotate(-.12 + t * .05); ctx.scale(z * z0, z * z0); ctx.translate(-W / 2, -H / 2);
  ctx.drawImage(M.bed, -400, -400, W + 800, H + 800);
  const sw = lerp(-.3, 1.5, (t % 1.9) / 1.9) * (W + H), lift = [];
  const tile = (q, k) => {
    const e = eOutCubic(k), s = lerp(1.9, 1, e), up = (1 - e);
    ctx.save(); ctx.translate(q.x + up * 60, q.y - up * 190); ctx.rotate(q.rot + up * (q.tl - .5) * 3); ctx.scale(s, s);
    const path = (dx, dy) => { ctx.beginPath(); q.quad.forEach(([x, y]) => ctx.lineTo(x + dx, y + dy)); ctx.closePath(); };
    const c = Math.cos(-q.rot), sn = Math.sin(-q.rot), of = 5 + up * 40, sx = c * of - sn * of * 1.2, sy = sn * of + c * of * 1.2;
    ctx.globalAlpha *= 1; ctx.fillStyle = `rgba(30,20,10,${.62 - up * .35})`; path(sx, sy); ctx.fill();
    const gl = Math.pow(Math.max(0, 1 - Math.abs((q.x + q.y + (q.off - .25) * 260) - sw) / 300), 2) * (q.gold ? 1 : .55) + Math.pow(Math.max(0, Math.sin(t * 2.6 + q.ph)), 16) * .4, L = .74 + q.tl * .3;
    ctx.fillStyle = `rgb(${q.c.map(v => Math.min(255, v * L + gl * 120 | 0)).join(',')})`; path(0, 0); ctx.fill();
    ctx.save(); ctx.clip(); ctx.globalAlpha *= q.gold ? .5 : .28; ctx.drawImage(M.leaf, q.u * .4, q.v * .4, 90, 90, -48, -48, 96, 96); ctx.restore();
    // 亮边、暗边：光从左上来
    const Q = q.quad, N = Q.length; ctx.lineWidth = 4; for (let i = 0; i < N; i++) { const a = Q[i], b = Q[(i + 1) % N], nx = b[1] - a[1], ny = a[0] - b[0], l = Math.hypot(nx, ny) || 1, wx = (nx * Math.cos(q.rot) - ny * Math.sin(q.rot)) / l, wy = (nx * Math.sin(q.rot) + ny * Math.cos(q.rot)) / l, v = -(wx + wy) * .7; ctx.strokeStyle = v > 0 ? `rgba(255,248,215,${v * .75})` : `rgba(25,12,0,${-v * .6})`; ctx.beginPath(); ctx.moveTo(a[0] * .95, a[1] * .95); ctx.lineTo(b[0] * .95, b[1] * .95); ctx.stroke(); }
    ctx.restore();
  };
  for (const q of M.T) { const k = inv(q.d, q.d + .24, t); if (k >= 1) tile(q, 1); else if (k > 0) lift.push([q, k]); else { ctx.save(); ctx.translate(q.x, q.y); ctx.rotate(q.rot); ctx.beginPath(); q.quad.forEach(([x, y]) => ctx.lineTo(x * .94, y * .94)); ctx.closePath(); ctx.strokeStyle = 'rgba(60,45,30,.32)'; ctx.lineWidth = 2; ctx.stroke(); ctx.restore(); } }
  lift.forEach(([q, k]) => tile(q, k));
  // 最后一片白石：眼睛的高光
  const hk = inv(2.3, 2.5, t); if (hk > 0) tile({ x: W / 2 - 44, y: H / 2 - 50, rot: .3, quad: [[-24, -22], [22, -26], [26, 20], [-20, 25]], c: [255, 252, 240], d: 0, ph: 1, tl: 1, u: 0, v: 0, off: 0 }, hk);
  ctx.restore(); vignette(ctx, .5, .3);
}

// ③ 整面壁画：小画布上每个像素就是一片小砖，画面动，砖就一片片换颜色
const TS = 15;
function wallInit() {
  const n = Math.ceil(W / TS), m = Math.ceil(H / TS), R = mulberry32(777), T = new Float32Array(n * m * 5);
  for (let i = 0; i < n * m; i++) { T[i * 5] = (R() - .5) * 2.6; T[i * 5 + 1] = (R() - .5) * 2.6; T[i * 5 + 2] = R(); T[i * 5 + 3] = R() * TAU; T[i * 5 + 4] = 11 + R() * 2.6; }
  const c = mk(n, m); return { n, m, T, c, g: c.getContext('2d', { willReadFrequently: true }) };
}
function mural(g, t) {                                                    // 用 W×H 坐标画
  const sea = LAND ? 650 : 1130, S = LAND ? [1420, 330] : [540, 520], sr = LAND ? 150 : 190;
  g.fillStyle = '#D8A83C'; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 24; k++) { const a = k / 24 * TAU + t * .22; g.fillStyle = k % 2 ? '#F7DF94' : '#C4872C'; g.beginPath(); g.moveTo(...S); const L = LONG * 1.2; g.lineTo(S[0] + Math.cos(a - .075) * L, S[1] + Math.sin(a - .075) * L); g.lineTo(S[0] + Math.cos(a + .075) * L, S[1] + Math.sin(a + .075) * L); g.fill(); }
  [[1.5, '#FFF3C4'], [1.28, '#B8402A'], [1.1, '#F0B53E'], [.8, '#FFF6D6']].forEach(([q, c]) => { g.fillStyle = c; g.beginPath(); g.arc(...S, sr * q, 0, TAU); g.fill(); });
  // 云带
  [[.16, .2, 1], [.72, .74, -1]].forEach(([u, v, d], i) => { const x = (LAND ? u * W * .7 : u * W) + t * 18 * d, y = LAND ? 150 + i * 200 : (i ? 860 : 170); g.fillStyle = '#FFFBEA'; [[0, 0, 70], [80, -22, 82], [165, 0, 66]].forEach(([a, b, r]) => { g.beginPath(); g.arc(x + a, y + b, r, Math.PI, TAU); g.fill(); }); g.fillStyle = '#3E93B8'; g.fillRect(x - 74, y, 310, 16); });
  const bandCol = ['#8FD0D2', '#3E93B8', '#1F4E8C', '#2C6DB0', '#17264F', '#0E1838'], bh = (H - sea) / 6;
  const wave = (j, x) => sea + j * bh + Math.sin(x * .0085 + t * (1.6 + j * .22) * (j % 2 ? -1 : 1) + j * 1.7) * (26 + j * 5);
  // 跃出的鱼
  const u = inv(.7, 3.2, t), fx = LAND ? lerp(180, 1240, u) : lerp(190, 890, u), fy = sea + 190 - Math.sin(u * Math.PI) * (LAND ? 480 : 560), an = lerp(.95, -.95, u) * (LAND ? 1 : 1.1);
  const band = j => { g.fillStyle = bandCol[j]; g.beginPath(); g.moveTo(-20, H + 20); for (let x = -20; x <= W + 20; x += 20) g.lineTo(x, wave(j, x)); g.lineTo(W + 20, H + 20); g.fill(); g.strokeStyle = j % 2 ? '#E8C15A' : '#F7FBF4'; g.lineWidth = 17; g.beginPath(); for (let x = -20; x <= W + 20; x += 20) g.lineTo(x, wave(j, x)); g.stroke(); };
  band(0);
  if (u > 0 && u < 1) { const k = LAND ? .78 : .85; g.save(); g.translate(fx, fy); g.scale(-k, k); g.rotate(an); g.transform(1, Math.sin(t * 9) * .08, 0, 1, 0, 0); g.translate(-590, -800); fishPath(g); g.lineWidth = 26; g.strokeStyle = '#5F1512'; g.stroke(); g.fillStyle = '#E2622F'; g.fill(); g.clip(); g.fillStyle = '#FFE9A8'; g.fillRect(200, 850, 640, 300); g.fillStyle = '#B8402A'; for (let q = 0; q < 6; q++) g.fillRect(480 + q * 70, 600, 26, 250); g.fillStyle = '#FFF6D6'; g.beginPath(); g.arc(330, 770, 44, 0, TAU); g.fill(); g.fillStyle = '#0E1838'; g.beginPath(); g.arc(330, 770, 26, 0, TAU); g.fill(); g.restore(); }
  // 入水、出水的水花
  [[.86, 0.13], [2.88, .87]].forEach(([d, v]) => { const e = inv(d, d + .8, t); if (e <= 0 || e >= 1) return; const x = LAND ? lerp(180, 1240, v) : lerp(190, 890, v); for (let q = 0; q < 9; q++) { const a = -Math.PI * (.12 + q / 8 * .76), L = 330 * e; g.fillStyle = q % 2 ? '#FFFBEA' : '#8FD0D2'; g.beginPath(); g.arc(x + Math.cos(a) * L * .8, sea + 20 + Math.sin(a) * L + 330 * e * e, 24 * (1 - e) + 7, 0, TAU); g.fill(); } });
  for (let j = 1; j < 6; j++) band(j);
}
function wall(ctx, t, S) {
  const { n, m, T, g } = S; g.setTransform(n / W, 0, 0, n / W, 0, 0); mural(g, Math.max(0, t)); g.setTransform(1, 0, 0, 1, 0, 0);
  const d = g.getImageData(0, 0, n, m).data, bw = 4, full = t > .75; if (full) { ctx.fillStyle = '#3A2A18'; ctx.fillRect(0, 0, W, H); }
  const sw = lerp(-.25, 1.35, inv(1.9, 3.7, t)) * (W + H * .5);
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const o = j * n + i, q = o * 5, x = (i + .5) * TS, y = (j + .5) * TS, dl = Math.hypot(x - W / 2, y - H / 2) / LONG * .95 + T[q + 2] * .1 - .1, k = full ? 1 : inv(dl, dl + .16, t); if (k <= 0) continue;
    let r = d[o * 4], gg = d[o * 4 + 1], b = d[o * 4 + 2];
    const e = Math.min(i, j, n - 1 - i, m - 1 - j); if (e < bw) { const w = i < bw || i >= n - bw ? j : i, z = e === 0 || e === 3 ? [94, 21, 18] : ((w + (e === 1 ? 0 : 2)) >> 1) % 3 === 0 ? [247, 223, 148] : [28, 62, 116]; [r, gg, b] = z; }   // 花边
    const gl = Math.pow(Math.max(0, Math.sin(t * 2.4 + T[q + 3] + x * .004)), 22) * .5 + Math.pow(Math.max(0, 1 - Math.abs(x + y * .5 - sw + (T[q + 2] - .5) * 200) / 230), 2) * (.35 + T[q + 2] * .75), L = .72 + T[q + 2] * .38 + gl * .5, a = gl * 85, s = T[q + 4];
    if (!full) { ctx.fillStyle = '#3A2A18'; ctx.fillRect(x - TS / 2, y - TS / 2, TS + .5, TS + .5); }
    const w = s * (k < 1 ? Math.abs(Math.cos((1 - k) * Math.PI)) : 1);
    ctx.fillStyle = `rgb(${Math.min(255, r * L + a) | 0},${Math.min(255, gg * L + a * .92) | 0},${Math.min(255, b * L + a * .7) | 0})`; ctx.fillRect(x + T[q] * .5 - w / 2, y + T[q + 1] * .5 - s / 2, w, s);
    if (k === 1) { ctx.fillStyle = 'rgba(255,250,225,.16)'; ctx.fillRect(x + T[q] * .5 - s / 2, y + T[q + 1] * .5 - s / 2, s, 2); ctx.fillStyle = 'rgba(20,8,0,.24)'; ctx.fillRect(x + T[q] * .5 - s / 2, y + T[q + 1] * .5 + s / 2 - 2, s, 2); }
  }
  if (full) vignette(ctx, .38, .45);
}
