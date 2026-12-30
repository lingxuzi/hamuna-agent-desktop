// C-001 水墨：宣纸上三层浓淡不同的山，墨晕化开露出画面，竖排题字逐字浮现，落朱印；
// 之后墨滴在湿纸上洇开换景：一节一节画出的墨竹（飞白、撇叶）→ 泼墨荷叶下游过的鱼 → 淡墨烘出的月亮和归雁。前半由 opus40 的同名场景改写。
const T1 = 3.0, T2 = 5.35, T3 = 7.5;
const tone = a => `rgba(20,19,23,${a})`;
// 墨滴洇开的遮罩：离落点的距离加噪声，边上一圈积墨。返回 {内部遮罩, 墨边}，都是 1/6 尺寸
function bloom(s, t, x, y, seed) {
  const w = s.bw, h = s.bh, q = s.bm.getContext('2d'), e = s.be.getContext('2d'), A = q.createImageData(w, h), B = e.createImageData(w, h), R = LONG * 1.25 * Math.pow(inv(0, .95, t), 1.5) / 6, dry = 1 - smooth(.5, 1, t);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const k = j * w + i, n = s.n1[(seed & 2 ? h - 1 - j : j) * w + (seed & 1 ? w - 1 - i : i)], d = Math.hypot(i - x / 6, j - y / 6) - R * (.62 + n * .76) - 2, a = smooth(2.5, -2.5, d);
    A.data[k * 4 + 3] = 255 * a; const ed = Math.exp(-Math.pow((d + 3) / (5 + R * .05), 2)); B.data[k * 4] = 20; B.data[k * 4 + 1] = 19; B.data[k * 4 + 2] = 23; B.data[k * 4 + 3] = 255 * ed * dry * (.45 + n * .55);
  }
  q.putImageData(A, 0, 0); e.putImageData(B, 0, 0);
}
// 一片竹叶：按笔、提笔出尖
function leaf(g, x, y, a, l, w, p, ink) {
  if (p <= 0) return; g.save(); g.translate(x, y); g.rotate(a); const L = l * eOutCubic(p); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * .12, -w * 1.1, L * .45, -w * .9, L, w * .25); g.bezierCurveTo(L * .5, w * .75, l * .14, w * .8, 0, 0);
  const q = g.createLinearGradient(0, 0, l, 0); q.addColorStop(0, tone(ink)); q.addColorStop(.6, tone(ink * .85)); q.addColorStop(1, tone(ink * .45)); g.fillStyle = q; g.fill();
  g.globalCompositeOperation = 'destination-out'; g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(l * .3, 0); g.lineTo(L * .9, w * .1); g.stroke(); g.restore();
}
function stalk(g, S, p) {                                       // 一竿竹：一节一笔，中间淡、两边浓，节处留白再勾
  const n = S.n, seg = S.len / n;
  for (let i = 0; i < n; i++) {
    const k = inv(i / n, (i + .95) / n, p); if (k <= 0) break;
    const y0 = S.y - i * seg, y1 = y0 - (seg - 11) * eOutCubic(k), x0 = S.x + S.lean * (i / n), x1 = S.x + S.lean * ((i + (S.y - i * seg - y1) / seg) / n), w = S.w * (1 - i * .05), R = mulberry32(S.seed + i * 13);
    for (let j = 0; j < 30; j++) { const u = j / 29, e = Math.pow(Math.abs(u - .42) * 2, 1.5), dry = R(); g.strokeStyle = tone(S.ink * (.28 + .72 * e) * (.75 + .4 * R())); g.lineWidth = w / 30 * 1.7; const off = (u - .5) * w, cut = dry > .78 ? .35 + R() * .5 : 1, bul = 3 * (e > .6 ? 1 : 0) * Math.sign(off); g.beginPath(); g.moveTo(x0 + off + bul, y0); g.quadraticCurveTo((x0 + x1) / 2 + off, (y0 + y1) / 2, lerp(x0, x1, cut) + off + bul, lerp(y0, y1, cut)); g.stroke(); }
    if (k >= 1 && i < n - 1) { g.strokeStyle = tone(Math.min(1, S.ink * 1.15)); g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1 - w * .52, y1 - 2); g.quadraticCurveTo(x1, y1 - 12, x1 + w * .54, y1 - 6); g.stroke(); }
  }
}
scene({
  id: 'C-001', name: '水墨', dur: 9.75, still: 2.5, text: '山高水长墨清风见月归',
  fonts: ["108px 'Ma Shan Zheng'"],
  init() {
    const paper = makePaper('#EDE3CC', { seed: 11, blot: 12, fiber: .8 });
    const bw = Math.ceil(W / 6), bh = Math.ceil(H / 6), n1 = new Float32Array(bw * bh); for (let y = 0; y < bh; y++) for (let x = 0; x < bw; x++) n1[y * bw + x] = fbm(x * .035 + 4, y * .035 + 2, 5);
    // 构图参数：竖屏沿用原版；横屏把山峦纹理改成横幅，题字移到右侧
    const Lo = LAND
      ? { lw: 1100, lh: 560, bases: [250, 325, 410], amps: [125, 110, 80], dx: -40, dy: -40, dw: 2200, dh: 1120,
          boat: [800, 840], bird: [300, 250], bloom: [860, 500], col: [1680, 300], seal: 790 }
      : { lw: 700, lh: 960, bases: [330, 430, 540], amps: [190, 170, 120], dx: -40, dy: 60, dw: 1400, dh: 1920,
          boat: [600, 1135], bird: [180, 470], bloom: [540, 820], col: [940, 430], seal: 930 };
    const lw = Lo.lw, lh = Lo.lh, land = mk(lw, lh), g = land.getContext('2d'), id = g.createImageData(lw, lh), d = id.data;
    const layers = [
      { base: Lo.bases[0], amp: Lo.amps[0], f: .0055, s: 3.1, dark: .30, fall: 70 },
      { base: Lo.bases[1], amp: Lo.amps[1], f: .0070, s: 7.7, dark: .50, fall: 55 },
      { base: Lo.bases[2], amp: Lo.amps[2], f: .0085, s: 1.3, dark: .78, fall: 40 },
    ];
    const ridges = layers.map(L => { const a = new Float32Array(lw); for (let x = 0; x < lw; x++) a[x] = L.base - L.amp * Math.pow(fbm(x * L.f + L.s, L.s, 5), 1.8) * 2.2; return a; });
    for (let y = 0; y < lh; y++) for (let x = 0; x < lw; x++) {
      let keep = 1;
      layers.forEach((L, i) => {
        const dd = y - ridges[i][x]; if (dd < 0) return;
        const tex = .65 + .7 * (fbm(x * .05 + i * 9, y * .012, 3) - .5) + .35 * (fbm(x * .3, y * .02, 2) - .5);
        let a = L.dark * (Math.exp(-dd / L.fall) * .9 + .1 * Math.exp(-dd / (L.fall * 5))) * clamp(tex, .2, 1.3);
        if (dd < 1.6) a = Math.max(a, L.dark * .95);
        keep *= 1 - clamp(a);
      });
      const i4 = (y * lw + x) * 4; d[i4] = 22; d[i4 + 1] = 20; d[i4 + 2] = 24; d[i4 + 3] = (1 - keep) * 255;
    }
    g.putImageData(id, 0, 0);
    return { paper, land, layer: mk(W, H), Lo, bw, bh, n1, bm: mk(bw, bh), be: mk(bw, bh), A: mk(W, H), B: mk(W, H), ...this.prep() };
  },
  prep() {
    // 竹：主竿浓、后竿淡；叶子三五成组，个字、介字
    const L = LAND, R = mulberry32(21), st = L ? [{ x: 1010, y: 1120, len: 1240, lean: 60, w: 34, ink: .34, n: 5, seed: 2 }, { x: 640, y: 1120, len: 1260, lean: -50, w: 58, ink: .9, n: 5, seed: 1 }] : [{ x: 700, y: 1960, len: 2050, lean: 80, w: 40, ink: .32, n: 6, seed: 2 }, { x: 300, y: 1960, len: 2080, lean: -30, w: 74, ink: .9, n: 6, seed: 1 }];
    const G = L ? [[830, 300, 1.15, .95], [980, 420, 1.05, .9], [1160, 300, .95, .5], [640, 180, .9, .8], [420, 420, 1.0, .85], [1300, 470, .85, .42], [330, 250, .8, .45]] : [[560, 520, 1.3, .95], [740, 760, 1.2, .9], [840, 480, 1.05, .45], [420, 1120, 1.15, .85], [660, 1290, 1.0, .45], [250, 330, 1.0, .6]];
    const lv = []; G.forEach(([x, y, z, ink], gi) => { const n = 4 + gi % 2; for (let i = 0; i < n; i++) lv.push([x + (R() - .5) * 24, y + (R() - .5) * 20, 1.5 + (i - (n - 1) / 2) * .46 + (R() - .5) * .18, (170 + R() * 95) * z, (17 + R() * 7) * z, ink * (.8 + R() * .25), 1.14 + gi * .1 + i * .035]); });
    const tw = L ? [[[610, 560], [720, 400], [980, 420]], [[600, 330], [700, 260], [830, 300]], [[640, 620], [520, 500], [420, 420]], [[1040, 400], [1100, 330], [1300, 470]]] : [[[300, 960], [460, 720], [740, 760]], [[290, 620], [400, 520], [560, 520]], [[300, 1300], [360, 1160], [420, 1120]], [[740, 660], [780, 520], [840, 480]]];
    // 荷叶：泼墨的大块，边缘不齐，中间留叶脉
    const pad = (sd, r, k) => { const c = mk(r, r), g = c.getContext('2d'), id = g.createImageData(r, r), h = r / 2; for (let y = 0; y < r; y++) for (let x = 0; x < r; x++) { const dx = (x - h) / h, dy = (y - h) / h, a = Math.atan2(dy, dx), d = Math.hypot(dx, dy), rim = .78 + .17 * (fbm(Math.cos(a) * 2 + sd, Math.sin(a) * 2 + sd, 3) - .5) * 2, m = smooth(rim + .015, rim - .02, d); if (m <= 0) continue; const vein = Math.abs(((a / TAU * 11 + .13 * Math.sin(d * 5 + sd)) % 1 + 1) % 1 - .5), v = smooth(.5 - .028 / (d + .08), .5, vein) * smooth(.1, .2, d) * .6, n = fbm(x * .018 + sd, y * .018, 4), e = smooth(rim - .16, rim, d); id.data.set([22, 21, 25, 255 * m * k * clamp((.35 + n * .95 + e * .3) * (1 - v), 0, 1)], (y * r + x) * 4); } g.putImageData(id, 0, 0); return c; };
    const pads = L ? [[pad(3, 560, .95), 1520, 330, 1150, .56, 0], [pad(9, 420, .6), 330, 880, 700, .5, .5], [pad(15, 340, .34), 420, 190, 460, .5, 1.4]] : [[pad(3, 560, .95), 760, 520, 1050, .62, 0], [pad(9, 420, .6), 170, 1610, 800, .56, .5], [pad(15, 340, .34), 170, 210, 520, .5, 1.4]];
    // 月：留白的圆，四周淡墨烘托
    const c = mk(W / 3, H / 3), g = c.getContext('2d'), id = g.createImageData(c.width, c.height), M = L ? [700, 420, 205] : [560, 620, 245];
    for (let y = 0; y < c.height; y++) for (let x = 0; x < c.width; x++) { const px = x * 3, py = y * 3, d = Math.hypot(px - M[0], py - M[1]) - M[2], n = fbm(x * .013 + 30, y * .02 + 4, 5), k = smooth(-3, 5, d) * Math.exp(-Math.max(0, d) / (SHORT * .5)) * (.25 + n * .85) * smooth(L ? 900 : 1500, L ? 560 : 950, py); id.data.set([26, 27, 34, 255 * clamp(k * .82)], (y * c.width + x) * 4); } g.putImageData(id, 0, 0);
    return { st, lv, tw, pads, moon: c, M, tmp: mk(W, H) };
  },
  bamboo(g, t, s) {
    s.st.forEach((S, i) => stalk(g, S, inv(i ? .05 : .25, i ? .95 : 1.1, t)));
    s.tw.forEach((p, i) => { const k = inv(.85 + i * .08, 1.1 + i * .08, t); if (k > 0) brushStroke(g, resample([p[0], ...Array.from({ length: 6 }, (_, j) => { const u = (j + 1) / 7; return [(1 - u) ** 2 * p[0][0] + 2 * u * (1 - u) * p[1][0] + u * u * p[2][0], (1 - u) ** 2 * p[0][1] + 2 * u * (1 - u) * p[1][1] + u * u * p[2][1]]; }), p[2]], 20).map(q => [q.x, q.y]), 9, k, { color: tone(i === 3 ? .4 : .85), dry: .2, bristles: 5, seed: i + 3 }); });
    const wind = Math.sin(t * 2.6) * .05 * smooth(1.2, 1.8, t); s.lv.forEach(([x, y, a, l, w, ink, t0]) => leaf(g, x, y, a + wind * (1 + l * .002), l, w, inv(t0, t0 + .14, t), ink));
    this.words(g, t, '清风', LAND ? [1640, 330] : [900, 1500], LAND ? 170 : 170, 1.45);
  },
  pond(g, t, s) {
    const fish = (k, x, y, a, z, ink) => {                      // 没骨鱼：一笔身子，尾鳍两笔，身子随游动弯
      const u = i => { const q = i / 14, b = Math.sin(t * 6.5 + k * 2 - q * 3.4) * 26 * q * q; return [(.5 - q) * 300, b]; }; g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z);
      const wd = i => { const q = i / 14; return 46 * Math.pow(Math.sin(Math.PI * Math.min(1, q * .92 + .045)), .75) * (1 - q * .35); };
      const top = [], bot = []; for (let i = 0; i <= 14; i++) { const [px, py] = u(i); top.push([px, py - wd(i)]); bot.unshift([px, py + wd(i) * .9]); }
      const q = g.createLinearGradient(0, -46, 0, 46); q.addColorStop(0, tone(ink)); q.addColorStop(.45, tone(ink * .75)); q.addColorStop(1, tone(ink * .16)); g.fillStyle = q; g.beginPath(); g.moveTo(156, 0); [...top, ...bot].forEach(p => g.lineTo(...p)); g.closePath(); g.fill();
      const [ex, ey] = u(14), fl = Math.sin(t * 6.5 + k * 2 - 3.9) * .45; g.save(); g.translate(ex, ey); g.rotate(-fl); for (const d of [-1, 1]) { g.fillStyle = tone(ink * .6); g.beginPath(); g.moveTo(14, 0); g.quadraticCurveTo(-50, d * 10, -118, d * 62); g.quadraticCurveTo(-88, d * 16, -74, 0); g.closePath(); g.fill(); } g.restore();
      for (const d of [-1, 1]) { g.fillStyle = tone(ink * .42); g.beginPath(); g.moveTo(66, d * 32); g.quadraticCurveTo(30, d * (84 + 10 * Math.sin(t * 5 + k)), -16, d * 82); g.quadraticCurveTo(18, d * 50, 34, d * 34); g.fill(); }
      g.fillStyle = '#EDE3CC'; g.beginPath(); g.arc(122, -14, 10, 0, TAU); g.fill(); g.fillStyle = tone(1); g.beginPath(); g.arc(124, -14, 5.5, 0, TAU); g.fill(); g.strokeStyle = 'rgba(237,227,204,.55)'; g.lineWidth = 3; g.beginPath(); g.arc(76, 0, 40, -.9, .9); g.stroke(); g.restore();
    };
    const L = LAND, P = L ? [[lerp(250, 1000, t / 2.6), 560 + Math.sin(t * 1.5) * 26, -.1, 1.5, .95], [lerp(700, 1330, t / 2.6), 850 - t * 18, -.16, 1.02, .62], [lerp(1050, 760, t / 2.6), 250 + t * 12, Math.PI - .12, .78, .42]] : [[lerp(260, 660, t / 2.6), 1160 - t * 22, -.16, 1.75, .95], [lerp(480, 840, t / 2.6), 1480 - t * 30, -.22, 1.2, .62], [lerp(720, 420, t / 2.6), 940 + t * 10, Math.PI + .1, .85, .4]];
    for (const k of [2, 1, 0]) fish(k, ...P[k]);
    s.pads.forEach(([c, x, y, w, sq, t0], i) => { const p = inv(t0 * .3, t0 * .3 + .7, t); if (p <= 0) return; const z = w * lerp(.72, 1, eOutCubic(p)), dr = Math.sin(t * 1.1 + i) * 6; g.save(); g.globalAlpha = p; g.translate(x + dr, y); g.rotate(-.12 + i * .2); g.scale(1, sq); g.drawImage(c, -z / 2, -z / 2, z, z); g.restore(); });
    // 荷梗、一枝半开的荷花（淡墨勾瓣）和水纹
    const [fx, fy] = L ? [1760, 760] : [860, 1700]; const sw = Math.sin(t * 1.3) * 8, fp = smooth(.5, 1.2, t); g.save(); g.globalAlpha = fp; g.strokeStyle = tone(.55); g.lineWidth = 9; g.lineCap = 'round'; g.beginPath(); g.moveTo(fx + 20, H + 30); g.quadraticCurveTo(fx + 40, fy + 160, fx + sw, fy + 20); g.stroke(); g.translate(fx + sw, fy); g.scale(L ? 1 : 1.2, L ? 1 : 1.2); for (const [a, l, w] of [[-1.05, 120, 40], [1.05, 120, 40], [-.62, 150, 46], [.62, 150, 46], [-.24, 168, 44], [.28, 164, 44], [0, 160, 40]]) { g.save(); g.rotate(a); g.fillStyle = 'rgba(240,232,214,.96)'; g.strokeStyle = tone(.72); g.lineWidth = 3.4; g.beginPath(); g.moveTo(0, 24); g.bezierCurveTo(-w, -l * .3, -w * .7, -l * .8, 0, -l); g.bezierCurveTo(w * .7, -l * .8, w, -l * .3, 0, 24); g.fill(); g.stroke(); g.fillStyle = tone(.2); g.beginPath(); g.moveTo(0, -l); g.quadraticCurveTo(-w * .34, -l * .74, 0, -l * .45); g.quadraticCurveTo(w * .34, -l * .74, 0, -l); g.fill(); g.restore(); } g.restore();
    for (let k = 0; k < 3; k++) { const u = (t * .45 + k * .34) % 1, [x, y] = P[0]; g.strokeStyle = tone(.24 * (1 - u)); g.lineWidth = 3; g.beginPath(); g.ellipse(x + 160, y - 10, 60 + u * 330, 18 + u * 96, 0, 0, TAU); g.stroke(); }
  },
  moonNight(g, t, s) {
    const L = LAND, [mx, my] = s.M; g.globalAlpha = smooth(0, .6, t); g.drawImage(s.moon, 0, 0, W, H); g.globalAlpha = 1;
    // 归雁：排成人字，从月前飞过
    const bx = lerp(L ? 260 : 120, L ? 1150 : 760, t / 2.25), by = lerp(L ? 560 : 860, L ? 350 : 500, t / 2.25); for (let k = 0; k < 9; k++) { const r = Math.ceil(k / 2), d = k % 2 ? -1 : 1, x = bx - r * (L ? 62 : 58), y = by + r * (d > 0 ? 40 : 6) + r * 8, w = (L ? 34 : 38) - r * 3, fl = Math.sin(t * 9 + k * .9) * 14; g.strokeStyle = tone(.92 - r * .09); g.lineCap = 'round'; for (const m of [-1, 1]) { g.lineWidth = 5.5 - r * .5; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + m * w * .5, y - 14 - fl * .5, x + m * w, y - fl); g.stroke(); } g.lineWidth = 6 - r * .5; g.beginPath(); g.moveTo(x - 9, y + 3); g.lineTo(x + 13, y - 3); g.stroke(); }
    // 近处一脉坡岸，一人一杖望月
    const gy = L ? 880 : 1480, pt = [], p = smooth(.15, .9, t); for (let i = 0; i <= 30; i++) pt.push([-60 + i * (W + 120) / 30, gy + 60 * Math.sin(i * .28 + 1.2) - i * (L ? 1 : 3) + 14 * (noise1(i * .9) - .5)]);
    g.save(); g.lineCap = 'round'; for (let k = 0; k < 34; k++) { const xe = -60 + (W + 160) * clamp(p * 1.7 - (k < 4 ? k * .05 : .1 + hash1(k * 3) * .6)); const y = k * (L ? 7 : 12); g.strokeStyle = tone(.5 * Math.exp(-k / 13) * (.6 + .5 * hash1(k * 5))); g.lineWidth = L ? 9 : 15; g.beginPath(); pt.forEach(q => { if (q[0] <= xe) g.lineTo(q[0], q[1] + y + 8 * (noise1(q[0] * .01 + k * 2) - .5) * k * .4); }); g.stroke(); } g.restore();
    brushStroke(g, pt, L ? 20 : 26, p, { dry: .5, seed: 6, color: tone(.9), bristles: 16 });
    const hx = L ? 1290 : 560, gi = clamp((hx + 60) / (W + 120)) * 30, hy = gy + 60 * Math.sin(gi * .28 + 1.2) - gi * (L ? 1 : 3) - 2, z = L ? 1.1 : 1.45, k = smooth(.7, 1.05, t); g.save(); g.globalAlpha = k; g.translate(hx, hy); g.scale(z, z); g.fillStyle = tone(.94); g.beginPath(); g.moveTo(-6, -104); g.quadraticCurveTo(-34, -60, -38, 0); g.lineTo(32, 0); g.quadraticCurveTo(26, -64, 10, -104); g.closePath(); g.fill(); g.beginPath(); g.arc(-2, -118, 15, 0, TAU); g.fill(); g.beginPath(); g.moveTo(-36, -118); g.quadraticCurveTo(-4, -152, 28, -112); g.closePath(); g.fill(); g.strokeStyle = tone(.9); g.lineWidth = 4.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(-54, -128); g.quadraticCurveTo(-50, -60, -58, 4); g.moveTo(-10, -78); g.lineTo(-52, -70); g.stroke(); g.restore();
    this.words(g, t, '月归', LAND ? [1660, 300] : [890, 1010], LAND ? 170 : 150, .9);
    const st = inv(1.45, 1.62, t), [ax, ay] = L ? [1660, 610] : [890, 1290]; if (st > 0) this.seal(g, ax, ay, st);
  },
  words(g, t, w, [x, y], z, t0) { g.font = `${z}px 'Ma Shan Zheng'`; g.textAlign = 'center'; [...w].forEach((c, k) => { const a = smooth(t0 + k * .2, t0 + .28 + k * .2, t); g.fillStyle = tone(a * .92); g.save(); g.translate(x, y + k * z * 1.06); g.scale(1, lerp(.85, 1, a)); g.fillText(c, 0, 0); g.restore(); }); g.textAlign = 'left'; },
  seal(g, x, y, st) { const sc = lerp(1.8, 1, eOutCubic(st)); g.save(); g.translate(x, y); g.scale(sc, sc); g.globalAlpha = st; g.fillStyle = '#B3261E'; g.beginPath(); g.roundRect(-46, -46, 92, 92, 8); g.fill(); g.strokeStyle = '#EDE3CC'; g.lineWidth = 4; g.strokeRect(-36, -36, 72, 72); g.fillStyle = '#EDE3CC'; g.font = "62px 'Ma Shan Zheng'"; g.textAlign = 'center'; g.fillText('墨', 0, 22); g.restore(); },
  draw(ctx, t, s, f) {
    ctx.drawImage(s.paper, 0, 0, W, H);
    // 换景：先落一滴浓墨，再洇开；旧画在里面淡掉，新画从墨里长出来
    const D = LAND ? [[T1, 640, 620], [T2, 1180, 600], [T3, 700, 420]] : [[T1, 330, 1150], [T2, 620, 1150], [T3, 560, 620]], fn = [this.hills, this.bamboo, this.pond, this.moonNight], T = [0, T1, T2, T3, 99];
    let i = t < T1 ? 0 : t < T2 ? 1 : t < T3 ? 2 : 3; const put = (n, m) => { const L = s.B, g = L.getContext('2d'); g.save(); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1; g.clearRect(0, 0, W, H); fn[n].call(this, g, n ? t - T[n] : t, s); g.restore(); if (m) { g.save(); g.globalCompositeOperation = m; g.drawImage(s.bm, 0, 0, W, H); g.restore(); } ctx.drawImage(L, 0, 0); };
    const lt = i ? t - T[i] : 9;
    if (lt < 1) { bloom(s, lt, D[i - 1][1], D[i - 1][2], i); put(i - 1, 'destination-out'); put(i, 'destination-in'); ctx.drawImage(s.be, 0, 0, W, H); } else put(i);
    const nx = i < 3 ? D[i] : null; if (nx && t > nx[0] - .16) { const k = inv(nx[0] - .16, nx[0], t); ctx.fillStyle = tone(.95); const y = nx[2] - (1 - k * k) * 300; ctx.beginPath(); ctx.moveTo(nx[1], y - 34); ctx.bezierCurveTo(nx[1] + 4, y - 14, nx[1] + 12, y - 8, nx[1] + 12, y + 3); ctx.arc(nx[1], y + 3, 12, 0, Math.PI); ctx.bezierCurveTo(nx[1] - 12, y - 8, nx[1] - 4, y - 14, nx[1], y - 34); ctx.fill(); }
  },
  hills(ctx, t, s) {
    const pan = -t * 70;
    const Lo = s.Lo, L = s.layer, g = L.getContext('2d'); g.clearRect(0, 0, W, H);
    g.drawImage(s.land, pan + Lo.dx, Lo.dy, Lo.dw, Lo.dh);
    // 小船和水纹
    const bx = Lo.boat[0] + pan * .6, by = Lo.boat[1];
    g.strokeStyle = 'rgba(20,20,24,.9)'; g.lineCap = 'round';
    g.lineWidth = 7; g.beginPath(); g.moveTo(bx - 70, by); g.quadraticCurveTo(bx, by + 22, bx + 80, by - 8); g.stroke();
    g.lineWidth = 4; g.beginPath(); g.moveTo(bx + 10, by - 4); g.lineTo(bx + 16, by - 48); g.stroke();
    g.beginPath(); g.arc(bx + 18, by - 56, 9, 0, TAU); g.fillStyle = 'rgba(20,20,24,.9)'; g.fill();
    g.lineWidth = 2.5; g.beginPath(); g.moveTo(bx + 20, by - 40); g.lineTo(bx + 110, by - 110); g.stroke();
    g.lineWidth = 2; for (let k = 0; k < 4; k++) { g.globalAlpha = .5 - k * .1; g.beginPath(); g.moveTo(bx - 120 - k * 30, by + 20 + k * 14); g.lineTo(bx + 60 + k * 40, by + 20 + k * 14); g.stroke(); }
    g.globalAlpha = 1;
    // 飞鸟
    for (let k = 0; k < 3; k++) {
      const x = Lo.bird[0] + t * 110 + k * 70, y = Lo.bird[1] + k * 34 + Math.sin(t * 6 + k) * 6, w = 22 - k * 3, fl = Math.sin(t * 14 + k * 2) * 8;
      g.lineWidth = 3.5; g.beginPath(); g.moveTo(x - w, y - fl); g.quadraticCurveTo(x - w / 2, y - 10, x, y); g.quadraticCurveTo(x + w / 2, y - 10, x + w, y - fl); g.stroke();
    }
    // 墨晕揭开画面
    const R = eOutCubic(t / 1.1) * 1500;
    g.globalCompositeOperation = 'destination-in'; g.beginPath();
    for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU; const r = R * (1 + .22 * (fbm(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + t * .5, 3) - .5)); g.lineTo(Lo.bloom[0] + Math.cos(a) * r, Lo.bloom[1] + Math.sin(a) * r); }
    g.fill(); g.globalCompositeOperation = 'source-over';
    ctx.drawImage(L, 0, 0);
    if (!LAND) {                                                // 竖版近处：一丛芦苇压住下方的留白
      const R = mulberry32(5), k = smooth(.7, 1.6, t); for (let i = 0; i < 22; i++) { const x = -20 + R() * 460, h = 260 + R() * 420, b = 60 + R() * 170, a = .3 + R() * .55; const e = .93 + R() * .1; brushStroke(ctx, Array.from({ length: 13 }, (_, j) => { const u = j / 12; return [x + b * u ** 3, 1960 - h * e * (1 - (1 - u) ** 1.5)]; }), 8, k, { color: tone(a), dry: .25, bristles: 4, seed: i + 2 }); }
    }
    if (t < 1.2) { // 湿墨边缘
      ctx.save(); ctx.filter = 'blur(10px)'; ctx.globalAlpha = .35 * (1 - t / 1.2); ctx.strokeStyle = '#141418'; ctx.lineWidth = 26; ctx.beginPath();
      for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU; const r = R * (1 + .22 * (fbm(Math.cos(a) * 2 + 5, Math.sin(a) * 2 + t * .5, 3) - .5)); ctx.lineTo(Lo.bloom[0] + Math.cos(a) * r, Lo.bloom[1] + Math.sin(a) * r); }
      ctx.stroke(); ctx.restore();
    }
    // 竖排题字
    ctx.font = "108px 'Ma Shan Zheng'"; ctx.textAlign = 'center';
    '山高水长'.split('').forEach((c, k) => {
      const a = smooth(.45 + k * .22, .75 + k * .22, t); ctx.fillStyle = `rgba(18,16,20,${a * .92})`;
      ctx.save(); ctx.translate(Lo.col[0], Lo.col[1] + k * 112); ctx.scale(1, lerp(.85, 1, a)); ctx.fillText(c, 0, 0); ctx.restore();
    });
    // 朱印
    const st = inv(1.75, 1.95, t);
    if (st > 0) {
      this.seal(ctx, Lo.col[0], Lo.seal, st);
    }
    ctx.textAlign = 'left';
  }
});
