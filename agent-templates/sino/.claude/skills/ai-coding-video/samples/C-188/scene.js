// C-188 新海诚式光影：逆光窗边的背影、风里的侧脸、玻璃上的水珠、屋顶上的人和积雨云，四个镜头。
// 云不是贴图：大球面上长小球、小球上再长更小的球，逐像素取最靠前的球面法线算受光，坐标用噪声扭一下，就成了花椰菜状的积雨云；
// 同一份法线各上一遍白天和傍晚的颜色，最后一镜在两者之间过渡。人物是平涂加「形状减去朝背光方向平移的形状」得到的暖色轮廓光。
const CUT188 = [2.8, 5.2, 6.7];                                                     // sound.py 用同一组镜头时间
const mix188 = (a, b, k) => { const A = hex2rgb(a), B = hex2rgb(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], clamp(k)))).join()})`; };

// 层级球体云：roots 每项 [x, y, r]；返回白天、傍晚两张
function cloud188(w, h, roots, seed, base) {
  const R = mulberry32(seed), n = w * h, Z = new Float32Array(n).fill(-1e6), NX = new Float32Array(n), NY = new Float32Array(n), NZ = new Float32Array(n);
  const put = (x, y, z, r, d, N) => {
    const x0 = Math.max(0, Math.ceil(x - r)), x1 = Math.min(w - 1, Math.floor(x + r)), y0 = Math.max(0, Math.ceil(y - r)), y1 = Math.min(h - 1, Math.floor(y + r)), m = [.0, .30, .46, .56][d];
    for (let j = y0; j <= y1; j++) for (let i = x0; i <= x1; i++) { const dx = i - x, dy = j - y, q = r * r - dx * dx - dy * dy; if (q <= 0) continue; const dz = Math.sqrt(q), k = j * w + i, zz = z + dz; if (zz > Z[k]) { Z[k] = zz; NX[k] = lerp(dx / r, N[0], m); NY[k] = lerp(dy / r, N[1], m); NZ[k] = lerp(dz / r, N[2], m); } }
    if (d >= 3 || r < 9) return;
    const c = [15, 10, 7][d];
    for (let i = 0; i < c; i++) { const a = R() * TAU, e = Math.asin(R() * 1.15 - .15), D = [Math.cos(a) * Math.cos(e), Math.sin(a) * Math.cos(e) - .12, Math.sin(e)], M = d ? [lerp(D[0], N[0], .5), lerp(D[1], N[1], .5), lerp(D[2], N[2], .5)] : D; put(x + D[0] * r * .80, y + D[1] * r * .80, z + D[2] * r * .80, r * (.27 + .26 * R()), d + 1, M); }
  };
  for (const [x, y, r, z = 0] of roots) put(x, y, z, r, 0, [0, 0, 1]);
  // 凹处：和周围平均高度比，低的地方暗
  const q = 6, cw = Math.ceil(w / q), ch = Math.ceil(h / q); let B = new Float32Array(cw * ch); for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) B[j * cw + i] = Math.max(-60, Z[Math.min(h - 1, j * q) * w + Math.min(w - 1, i * q)]);
  for (let p = 0; p < 3; p++) { const C = new Float32Array(cw * ch); for (let j = 0; j < ch; j++) for (let i = 0; i < cw; i++) { let a = 0, c = 0; for (let v = -2; v <= 2; v++) for (let o = -2; o <= 2; o++) { const X = i + o, Y = j + v; if (X >= 0 && Y >= 0 && X < cw && Y < ch) { a += B[Y * cw + X]; c++; } } C[j * cw + i] = a / c; } B = C; }
  const pal = { day: [[98, 128, 198], [168, 194, 236], [255, 252, 242]], dusk: [[98, 82, 150], [226, 134, 142], [255, 226, 170]] }, out = {};
  const im = {}; for (const k in pal) im[k] = new ImageData(w, h);
  const lx = .62, ly = -.62, lz = .48;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const wx = (fbm(i * .022, j * .022, 3) - .5) * 26 + (vnoise(i * .16, j * .16) - .5) * 5, wy = (fbm(i * .022 + 40, j * .022 + 9, 3) - .5) * 26 + (vnoise(i * .16 + 7, j * .16) - .5) * 5;
    const X = Math.round(i + wx), Y = Math.round(j + wy); if (X < 1 || Y < 1 || X >= w - 1 || Y >= h - 1) continue; const k = Y * w + X; if (Z[k] < -1e5) continue;
    let cov = 0; for (const o of [0, 1, -1, w, -w]) if (Z[k + o] > -1e5) cov++;
    const nl = NX[k] * lx + NY[k] * ly + NZ[k] * lz, ao = clamp((B[Math.min(ch - 1, (Y / q) | 0) * cw + Math.min(cw - 1, (X / q) | 0)] - Z[k]) / 60), v = clamp((j - base * .35) / (base * .65)), s = clamp(smooth(-.05, .72, nl) - .42 * ao - .16 * v), a = 255 * (cov / 5) * (1 - smooth(base * .84, base, j + (wx + wy) * 1.5)), id = (j * w + i) * 4;
    for (const p in pal) { const [c0, c1, c2] = pal[p], D = im[p].data; for (let c = 0; c < 3; c++) D[id + c] = s < .5 ? lerp(c0[c], c1[c], s * 2) : lerp(c1[c], c2[c], s * 2 - 1); D[id + 3] = a; }
  }
  for (const p in pal) { const raw = mk(w, h); raw.getContext('2d').putImageData(im[p], 0, 0); out[p] = mk(w, h); const og = out[p].getContext('2d'); og.filter = 'blur(.9px)'; og.drawImage(raw, 0, 0); }
  return out;
}

scene({
  id: 'C-188', name: '新海诚式光影', dur: 9.8, still: 4.3, fonts: [],
  init() {
    const u = SHORT / 1080, R = mulberry32(188), s = { u };
    // ---- 云：一座高塔、一排矮云 ----
    const tw = 1240, th = 1300, roots = [[620, 1120, 210], [330, 1160, 170], [930, 1150, 190], [560, 880, 200], [790, 860, 170], [640, 640, 190], [470, 690, 130], [830, 610, 120], [700, 420, 170], [560, 400, 130], [860, 400, 110], [690, 250, 120], [170, 1200, 110], [1090, 1190, 110]];
    s.big = cloud188(tw, th, roots, 7, 1270);
    const low = []; for (let i = 0; i < 17; i++) { const x = 60 + i * 105 + R() * 40, p = .5 + .5 * Math.sin(i * 1.7 + 1); low.push([x, 400 - p * 110, 62 + p * 62]); low.push([x + 30, 430, 90]); } s.low = cloud188(1840, 520, low, 21, 490);
    // 卷云：横向拉长的噪声
    const ci = mk(480, 270), cg = ci.getContext('2d'), id = cg.createImageData(480, 270); for (let y = 0; y < 270; y++) for (let x = 0; x < 480; x++) { const v = fbm(x * .010 + y * .02, y * .055 - x * .006, 5), i = (y * 480 + x) * 4; id.data[i] = id.data[i + 1] = id.data[i + 2] = 255; id.data[i + 3] = 190 * smooth(.50, .82, v); } cg.putImageData(id, 0, 0); s.ci = ci;
    // ---- 城市：远山、三层楼房、高架、电线杆；白天、傍晚各一张 ----
    const cw = Math.ceil(LONG * (LAND ? 1.25 : .8)), chh = Math.ceil(430 * u); s.cw = cw; s.chh = chh;
    s.city = {}; for (const mode of ['day', 'dusk']) {
      const D = mode === 'day', c = mk(cw, chh), g = c.getContext('2d'), Q = mulberry32(5); s.city[mode] = c;
      g.fillStyle = D ? '#7fa6d8' : '#8a5f93'; g.beginPath(); g.moveTo(0, chh); for (let x = 0; x <= cw; x += 8) g.lineTo(x, (150 - 90 * fbm(x * .003 / u, 3, 4) + 20) * u); g.lineTo(cw, chh); g.fill();
      for (let l = 0; l < 3; l++) { const wall = D ? ['#8fb0da', '#6f8fc0', '#4d6699'] : ['#93648f', '#6d4a7e', '#46345f'], side = D ? ['#a9c6e8', '#92afd9', '#7490c0'] : ['#d98c8c', '#b26a80', '#80507a'], roof = D ? ['#7d9ecd', '#5877ac', '#38507f'] : ['#7f5686', '#573b6c', '#35274e']; let x = -20 * u;
        while (x < cw) { const w = (46 + Q() * 62) * (1 + l * .55) * u, hi = Q() < .2 && l < 2, h = (hi ? 110 + Q() * 60 : 34 + Q() * 34) * (1 + l * .22) * u, by = (250 + l * 74) * u, y = by - h; g.fillStyle = wall[l]; g.fillRect(x, y, w, chh); g.fillStyle = side[l]; g.fillRect(x + w * .72, y, w * .28, chh);
          if (hi) { g.fillStyle = roof[l]; g.fillRect(x - 2 * u, y - 5 * u, w + 4 * u, 6 * u); if (Q() < .6) g.fillRect(x + w * .3, y - 24 * u, w * .22, 20 * u); } else { g.fillStyle = roof[l]; g.beginPath(); g.moveTo(x - 8 * u, y + 2 * u); g.lineTo(x + w * .25, y - w * .26); g.lineTo(x + w * .8, y - w * .26); g.lineTo(x + w + 8 * u, y + 2 * u); g.fill(); g.strokeStyle = D ? 'rgba(255,250,232,.85)' : 'rgba(255,205,140,.95)'; g.lineWidth = 2.2 * u; g.beginPath(); g.moveTo(x + w * .25, y - w * .26); g.lineTo(x + w * .8, y - w * .26); g.lineTo(x + w + 8 * u, y + 2 * u); g.stroke(); }
          const nx = Math.max(2, Math.round(w * .66 / (17 * u))), ny = Math.floor((h + 20 * u) / (21 * u)); for (let a = 0; a < nx; a++) for (let b = 0; b < ny; b++) { const on = Q() < (D ? .12 : .5); g.fillStyle = on ? (D ? '#e8f6ff' : '#ffd890') : (D ? 'rgba(40,66,120,.42)' : 'rgba(34,22,58,.5)'); g.fillRect(x + (6 + a * 17) * u, y + (12 + b * 21) * u, 9 * u, 11 * u); }
          if (Q() < .45) { g.fillStyle = D ? ['#5f9a8c', '#457f78', '#2c5f62'][l] : ['#6a5570', '#4d4160', '#322b48'][l]; for (let k = 0; k < 7; k++) { g.beginPath(); g.arc(x + w + (Q() - .5) * 46 * u, by - (8 + Q() * 30) * u, (13 + Q() * 12) * u, 0, TAU); g.fill(); } } x += w + (Q() < .3 ? 18 : 3) * u; } }
      g.strokeStyle = g.fillStyle = D ? '#22335c' : '#231a3c'; g.lineWidth = 1.8 * u; const P = []; for (let x = cw * .07; x < cw; x += 470 * u) { P.push(x); g.fillRect(x - 5 * u, 70 * u, 10 * u, chh); for (const [y, w] of [[92, 58], [118, 46]]) g.fillRect(x - w * u, y * u, 2 * w * u, 6 * u); g.fillRect(x + 12 * u, 140 * u, 22 * u, 34 * u); }
      for (let i = -1; i < P.length; i++) for (const [o, y, sg] of [[-54, 90, 52], [54, 90, 60], [-42, 116, 66], [42, 116, 74]]) { const a = (P[i] ?? P[0] - 470 * u) + o * u, b = a + 470 * u; g.beginPath(); g.moveTo(a, y * u); g.quadraticCurveTo((a + b) / 2, (y + sg) * u, b, y * u); g.stroke(); }
    }
    // ---- 室内：窗、地板 ----
    const L = LAND ? { wl: W * .30, wr: W * .97, wt: -H * .02, wb: H * .66, fy: H * .80, cols: 3, rows: 2 } : { wl: W * .06, wr: W * 1.02, wt: -H * .01, wb: H * .60, fy: H * .74, cols: 2, rows: 3 }; L.ww = L.wr - L.wl; L.wh = L.wb - L.wt; s.L = L;
    const mw = 16 * u; s.panes = []; for (let i = 0; i < L.cols; i++) for (let j = 0; j < L.rows; j++) s.panes.push([L.wl + L.ww * i / L.cols + mw / 2, L.wt + L.wh * j / L.rows + mw / 2, L.ww / L.cols - mw, L.wh / L.rows - mw]);
    const fl = mk(W, H), h = fl.getContext('2d'); let gr = h.createLinearGradient(0, L.fy, 0, H); gr.addColorStop(0, '#6a4d4c'); gr.addColorStop(1, '#34273a'); h.fillStyle = gr; h.fillRect(0, L.fy, W, H - L.fy); h.save(); h.beginPath(); h.rect(0, L.fy, W, H); h.clip(); const vx = W * .6, vy = L.fy - H * .5;
    for (let i = -26; i <= 26; i++) { const b = W * .5 + i * W * .085, b2 = b + W * .085, y1 = H * 1.1, e = (L.fy - vy) / (y1 - vy); h.fillStyle = `rgba(${R() < .5 ? '255,190,140' : '20,10,30'},${.03 + .07 * R()})`; h.beginPath(); h.moveTo(lerp(vx, b, e), L.fy); h.lineTo(lerp(vx, b2, e), L.fy); h.lineTo(b2, y1); h.lineTo(b, y1); h.fill(); h.strokeStyle = 'rgba(20,12,26,.5)'; h.lineWidth = 1.6 * u; h.beginPath(); h.moveTo(lerp(vx, b, e), L.fy); h.lineTo(b, y1); h.stroke(); } h.restore(); s.fl = fl;
    s.motes = Array.from({ length: 120 }, () => ({ x: R() * W, y: R() * H, r: (1 + R() * 2.6) * u, sp: .3 + R(), ph: R() * TAU }));
    // ---- 天空底图（室内、近景、水珠用）：清楚的一张和虚焦的两张 ----
    const S = mk(W, H), g = S.getContext('2d'); sky188(s, g, 0, W, H, LAND ? { x: W * .60, y: H * .80, k: H * .78 / th } : { x: W * .60, y: H * .88, k: W * 1.10 / tw }, LAND ? H * .80 : H * .88); s.sky = S;
    const cy = (LAND ? .80 : .88) * H; g.drawImage(s.city.day, 0, cy - 190 * u);
    const bl = (px) => { const c = mk(W / 2, H / 2), q = c.getContext('2d'); q.filter = `blur(${px * u / 2}px)`; q.drawImage(S, -W * .02, -H * .02, W * .54, H * .54); return c; }; s.soft = bl(14); s.softer = bl(26);
    s.mini = mk(200, 200); const mq = s.mini.getContext('2d'); mq.translate(100, 100); mq.scale(-1, -1); mq.drawImage(S, W * .1, LAND ? 0 : H * .1, SHORT, SHORT, -100, -100, 200, 200);
    // 水珠：大小不一，大的先滑
    s.drops = []; const nd = 250; for (let i = 0; i < nd; i++) { const r = (4 + 62 * Math.pow(R(), 5) + 13 * R() * R()) * u, x = R() * W, y = R() * H; if (s.drops.some(d => Math.hypot(d.x - x, d.y - y) < (d.r + r) * 1.06)) continue; s.drops.push({ x, y, r, sl: r > 13 * u && R() < .30 ? .05 + R() * .7 : 0, sq: .9 + R() * .25, rot: R() * .5 - .25 }); }
    s.A = mk(W, H); s.B = mk(W, H); s.C = mk(W, H); s.small = mk(W / 4, H / 4);
    return s;
  },
  draw(ctx, t, s, f) {
    const { u } = s, sh = CUT188.filter(c => t >= c).length;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    [room188, face188, drops188, roof188][sh](ctx, t, s);
    // ---- 泛光、冷暖分离、颗粒 ----
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.filter = 'none';
    const q = s.small.getContext('2d'); q.globalCompositeOperation = 'source-over'; q.filter = `blur(${7 * u}px)`; q.drawImage(ctx.canvas, 0, 0, W / 4, H / 4); q.filter = 'none'; q.globalCompositeOperation = 'multiply'; q.drawImage(s.small, 0, 0); q.drawImage(s.small, 0, 0);
    ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = .34; ctx.drawImage(s.small, 0, 0, W, H); ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'soft-light'; const gr = ctx.createLinearGradient(W, 0, 0, H); gr.addColorStop(0, 'rgba(255,190,110,.42)'); gr.addColorStop(.5, 'rgba(128,128,128,0)'); gr.addColorStop(1, 'rgba(36,60,170,.50)'); ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
    ctx.globalCompositeOperation = 'source-over'; const cut = CUT188.reduce((a, c) => Math.max(a, t >= c ? Math.exp(-(t - c) * 9) : 0), 0); if (cut > .02) { ctx.fillStyle = `rgba(255,246,226,${.5 * cut})`; ctx.fillRect(0, 0, W, H); }
    grain(ctx, f, .035); vignette(ctx, .22, .5, '10,15,50');
  }
});

// 天空：渐变 + 卷云 + 矮云 + 云塔；k 从白天 0 到傍晚 1
function sky188(s, g, k, w, h, C, hz, t = 0) {
  const { u } = s, gr = g.createLinearGradient(0, 0, 0, hz), st = [[0, '#0a3fae', '#1f2a78'], [.42, '#1f78dc', '#6d559f'], [.78, '#74c0f6', '#f0948a'], [1, '#d6f1fb', '#ffd79a']]; for (const [p, a, b] of st) gr.addColorStop(p, mix188(a, b, k)); g.fillStyle = gr; g.fillRect(0, 0, w, h);
  g.globalAlpha = .55; g.drawImage(s.ci, -w * .05 - t * 5 * u, 0, w * 1.2, hz * .72); g.globalAlpha = 1;
  const two = (im, x, y, ww, hh) => { g.globalAlpha = 1; g.drawImage(im.day, x, y, ww, hh); if (k > .01) { g.globalAlpha = k; g.drawImage(im.dusk, x, y, ww, hh); g.globalAlpha = 1; } };
  const lw = Math.max(w * 1.15, 1500 * u), lh = lw * 520 / 1840; two(s.low, -w * .08 - t * 4 * u, hz - lh * .80, lw, lh);
  two(s.big, C.x - 620 * C.k - t * 7 * u, C.y - 1270 * C.k, 1240 * C.k, 1300 * C.k);
  two(s.low, -w * .30 + t * 5 * u, hz - lh * .42, lw * 1.25, lh * .62);
  const b = g.createLinearGradient(0, hz - 240 * u, 0, hz); b.addColorStop(0, 'rgba(255,255,255,0)'); b.addColorStop(1, k > .5 ? 'rgba(255,214,160,.62)' : `rgba(${Math.round(lerp(226, 255, k * 2))},${Math.round(lerp(244, 214, k * 2))},${Math.round(lerp(255, 160, k * 2))},.62)`); g.fillStyle = b; g.fillRect(0, hz - 240 * u, w, 240 * u);
}
function sun188(ctx, x, y, r, a, c = '255,238,200') {
  ctx.save(); ctx.globalCompositeOperation = 'screen'; let g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,252,240,${a})`); g.addColorStop(.09, `rgba(255,248,226,${a * .9})`); g.addColorStop(.24, `rgba(${c},${a * .34})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r);
  const CX = W / 2, CY = H / 2, u = SHORT / 1080; for (const [p, q, col, o] of [[.4, 34, '120,255,200', .10], [.66, 66, '255,170,90', .08], [1.28, 48, '160,140,255', .08], [1.6, 120, '120,200,255', .05]]) { const X = x + (CX - x) * p, Y = y + (CY - y) * p, R = q * u; g = ctx.createRadialGradient(X, Y, R * .5, X, Y, R); g.addColorStop(0, `rgba(${col},${o * .5 * a})`); g.addColorStop(.88, `rgba(${col},${o * a})`); g.addColorStop(1, `rgba(${col},0)`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(X, Y, R, 0, TAU); ctx.fill(); } ctx.restore();
}
// 把 fn 画到离屏层，再加一道轮廓光：形状减去朝背光方向平移 (dx,dy) 的形状
function rim188(ctx, s, fn, dx, dy, col, a, soft = 0) {
  const A = s.A.getContext('2d'), B = s.B.getContext('2d'); A.setTransform(1, 0, 0, 1, 0, 0); A.clearRect(0, 0, W, H); fn(A); A.setTransform(1, 0, 0, 1, 0, 0);
  B.setTransform(1, 0, 0, 1, 0, 0); B.globalCompositeOperation = 'source-over'; B.clearRect(0, 0, W, H); B.drawImage(s.A, 0, 0); B.globalCompositeOperation = 'source-in'; B.fillStyle = col; B.fillRect(0, 0, W, H); B.globalCompositeOperation = 'destination-out'; if (soft) B.filter = `blur(${soft}px)`; B.drawImage(s.A, -dx, -dy); B.filter = 'none';
  A.globalCompositeOperation = 'source-atop'; A.globalAlpha = a; A.drawImage(s.B, 0, 0); A.globalAlpha = 1; A.globalCompositeOperation = 'source-over'; ctx.drawImage(s.A, 0, 0);
}
const P188 = d => new Path2D(d);
function fs188(g, d, c, l, w = 2) { const p = typeof d === 'string' ? P188(d) : d; g.fillStyle = c; g.fill(p); if (l) { g.strokeStyle = l; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.stroke(p); } return p; }
// 一绺头发：从 (x,y) 朝 a0 出发，越往梢越顺着风向 a1，带行进的波
function lock188(g, t, x, y, a0, a1, len, w, ph, col, line, o = {}) {
  const n = 16, P = [[x, y]], amp = o.amp ?? .30; let X = x, Y = y; for (let i = 1; i <= n; i++) { const v = i / n, a = lerp(a0, a1, smooth(0, o.bend ?? .8, v)) + amp * v * Math.sin(t * 3.6 - v * 4.2 + ph); X += Math.cos(a) * len / n; Y += Math.sin(a) * len / n; P.push([X, Y]); }
  const l = [], r = []; for (let i = 0; i <= n; i++) { const v = i / n, a = P[Math.max(0, i - 1)], b = P[Math.min(n, i + 1)], m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, q = w * (o.root ? Math.min(1, .45 + v * 3) : 1) * Math.pow(1 - v, .62) * .5; l.push([P[i][0] - (b[1] - a[1]) / m * q, P[i][1] + (b[0] - a[0]) / m * q]); r.push([P[i][0] + (b[1] - a[1]) / m * q, P[i][1] - (b[0] - a[0]) / m * q]); }
  const p = new Path2D(); p.moveTo(...l[0]); for (const q of l) p.lineTo(...q); for (const q of r.reverse()) p.lineTo(...q); p.closePath(); fs188(g, p, col, line, o.lw ?? 1.4);
}
function curve188(g, P, c, w) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.stroke(P188(P)); }

// ---- 背影：全身，脚底在 (0,0)，身高 1000；reach 为右手要扶的点 ----
function back188(g, t, reach, wind = 1) {
  const sk = '#c39497', skl = '#8a5a68', sh = '#a9b8dc', shl = '#55648f', nv = '#2b3560', nvl = '#161c3a', b = Math.sin(t * 1.7) * 2.5;
  // 腿、袜、鞋
  for (const [x, k] of [[-30, -1], [30, 1]]) { fs188(g, `M${x - 30} -450C${x - 32} -380 ${x - 25} -330 ${x - 22} -290C${x - 27} -240 ${x - 22} -170 ${x - 15} -60H${x + 15}C${x + 22} -170 ${x + 27} -240 ${x + 22} -290C${x + 25} -330 ${x + 32} -380 ${x + 30} -450Z`, sk, skl, 2); curve188(g, `M${x - 13} -296Q${x} -286 ${x + 13} -296`, 'rgba(120,70,85,.6)', 2.5); fs188(g, `M${x - 25} -205C${x - 23} -150 ${x - 18} -90 ${x - 15} -40H${x + 15}C${x + 18} -90 ${x + 23} -150 ${x + 25} -205Q${x} -198 ${x - 25} -205Z`, '#2a3158', nvl, 2); fs188(g, `M${x - 19} -48C${x - 24} -20 ${x - 24} -6 ${x - 20} 0H${x + 20}C${x + 24} -6 ${x + 24} -20 ${x + 19} -48Q${x} -40 ${x - 19} -48Z`, '#3a2a35', nvl, 2); }
  g.save(); g.translate(0, b);
  // 百褶裙：下摆按波起伏
  const n = 13, hem = i => { const v = i / n, w = Math.sin(t * 3.1 + v * 5) * 9 * wind; return [lerp(-122, 112, v) - 20 * wind * (1 - v * .6) + w, -392 + Math.sin(t * 3.4 + v * 7) * 7 * wind + 10 * Math.sin(v * Math.PI) - 12 * wind * (1 - v)]; }, sk1 = new Path2D(); sk1.moveTo(-54, -622); for (let i = 0; i <= n; i++) { const [x, y] = hem(i); if (i) sk1.lineTo(x - 5, y + 5); else sk1.lineTo(x, y); sk1.lineTo(x, y - (i % 2 ? 4 : 0)); } sk1.lineTo(54, -622); sk1.closePath(); fs188(g, sk1, nv, nvl, 2.4);
  for (let i = 1; i < n; i++) { const [x, y] = hem(i), x0 = lerp(-52, 52, i / n); g.fillStyle = i % 2 ? 'rgba(12,16,40,.42)' : 'rgba(120,145,220,.16)'; g.beginPath(); g.moveTo(x0, -620); g.lineTo(x, y); g.lineTo(x + 13, y); g.closePath(); g.fill(); }
  // 左臂垂着，肘微弯
  const arm = (S, E, H2, wd, k) => { const q = new Path2D(), an = (a, c) => Math.atan2(c[1] - a[1], c[0] - a[0]), a1 = an(S, E), a2 = an(E, H2), am = (a1 + a2) / 2 + (Math.abs(a1 - a2) > Math.PI ? Math.PI : 0), o = (p, a, w) => [p[0] - Math.sin(a) * w, p[1] + Math.cos(a) * w], L1 = o(S, a1, wd), L2 = o(E, am, wd * .78), L3 = o(H2, a2, wd * .46), R1 = o(S, a1, -wd), R2 = o(E, am, -wd * .78), R3 = o(H2, a2, -wd * .46); const mid = (a, c, w, an2, sg) => { const p = [lerp(a[0], c[0], .38), lerp(a[1], c[1], .38)]; return o(p, an2, sg * w); }; q.moveTo(...L1); q.lineTo(...L2); q.quadraticCurveTo(...mid(E, H2, wd * .80, a2, 1), ...L3); q.lineTo(...R3); q.quadraticCurveTo(...mid(E, H2, wd * .80, a2, -1), ...R2); q.lineTo(...R1); q.closePath(); fs188(g, q, sk, skl, 2.2); return a2; };
  const hand = (p, a, fl, grip) => { g.save(); g.translate(...p); g.rotate(a); g.scale(1, fl); fs188(g, 'M4 9C14 17 24 20 30 15L25 7Z', sk, skl, 1.8); fs188(g, 'M-3 -10C8 -14 22 -13 30 -10V9C20 13 6 12 -3 10Z', sk, skl, 1.8); for (let i = 0; i < 4; i++) { g.save(); g.translate(28, -7.5 + i * 5); g.rotate((i - 1.5) * .09 + grip * .5); fs188(g, `M-3 -3.1H${[17, 21, 20, 15][i]}a3 3 0 0 1 0 6H-3Z`, sk, skl, 1.4); g.restore(); } g.restore(); };
  const S1 = [-78, -778], E1 = [-104, -648], H1 = [-92, -528]; arm(S1, E1, H1, 20); hand(H1, 1.45, 1, .15);
  const S2 = [78, -778], dd = Math.hypot(reach[0] - 78, reach[1] - b + 778), RL = Math.min(258, dd), rr = [78 + (reach[0] - 78) * RL / dd, -778 + (reach[1] - b + 778) * RL / dd], am = (132 * 132 - 128 * 128 + RL * RL) / (2 * RL), hh = Math.sqrt(Math.max(0, 132 * 132 - am * am)), ux = (rr[0] - 78) / RL, uy = (rr[1] + 778) / RL, E2 = [78 + ux * am - uy * hh, -778 + uy * am + ux * hh]; const a2 = arm(S2, E2, rr, 20); hand(rr, a2, -1, -.1);
  // 衬衫：肩、短袖、腰，后背褶
  const bod = fs188(g, 'M-24 -842C-50 -826 -84 -818 -98 -792C-100 -740 -78 -690 -68 -650C-64 -630 -62 -618 -60 -606Q0 -594 60 -606C62 -618 64 -630 68 -650C78 -690 100 -740 98 -792C84 -818 50 -826 24 -842Z', sh, shl, 2.4); g.save(); g.clip(bod); g.fillStyle = 'rgba(78,92,150,.45)'; g.fill(P188('M-110 -820L-60 -600H-20C-50 -680 -58 -740 -56 -800Z')); g.fill(P188('M20 -600C34 -660 40 -700 34 -730C56 -690 60 -640 58 -600Z')); curve188(g, 'M-4 -700C-8 -670 -8 -640 -2 -608M-46 -640C-30 -628 -20 -618 -16 -606M50 -660C38 -640 30 -624 28 -606', 'rgba(60,72,125,.8)', 2.4); g.restore();
  for (const [Sx, E] of [[S1, E1], [S2, E2]]) { const a = Math.atan2(E[1] - Sx[1], E[0] - Sx[0]); g.save(); g.translate(...Sx); g.rotate(a); fs188(g, 'M-24 -24C-6 -34 40 -33 66 -31L70 30C40 32 -4 34 -24 22Z', sh, shl, 2.2); g.fillStyle = 'rgba(78,92,150,.35)'; g.fill(P188('M-10 4C20 12 50 12 69 6L70 29C40 31 0 32 -16 22Z')); g.restore(); }
  // 脖子、水手领
  fs188(g, 'M-24 -900L-26 -836Q0 -822 26 -836L24 -900Z', sk, skl, 2); fs188(g, 'M-30 -846C-48 -836 -70 -826 -82 -816L-66 -716Q0 -704 66 -716L82 -816C70 -826 48 -836 30 -846Q0 -830 -30 -846Z', nv, nvl, 2.2); curve188(g, 'M-70 -806L-57 -728Q0 -717 57 -728L70 -806', '#dfe6f8', 3);
  // 头：露一点右脸和耳朵，头发顺风往左飘
  g.save(); g.translate(0, -905); g.rotate(.05 * Math.sin(t * 1.1) + .04);
  const c0 = '#262541', c1 = '#34345a', cl = '#12122a'; fs188(g, 'M18 -40C58 -40 70 -14 67 6C72 14 68 20 64 22C62 44 44 60 20 62Z', sk, skl, 2); 
  const ws = lerp(Math.PI * .52, Math.PI * .78, wind); for (let i = 0; i < 13; i++) { const v = i / 12; lock188(g, t, lerp(38, -52, v), lerp(6, -4, v) + 18, 1.62, ws + .10 * Math.sin(i * 2.2), 190 + 46 * Math.sin(i * 1.7 + 1), 38, i * .55, i % 3 ? c0 : c1, cl, { root: 1 }); }
  fs188(g, 'M-62 40C-82 -4 -72 -62 -18 -76C30 -86 62 -58 60 -16C58 6 50 24 42 48C20 64 -36 66 -62 40Z', c0, cl, 2.2); fs188(g, 'M-50 -28C-34 -58 14 -66 42 -44C16 -52 -22 -42 -50 -28Z', '#6f78b4');
  for (let i = 0; i < 6; i++) curve188(g, `M${-6 + i * 3} -74C${-46 + i * 15} -40 ${-54 + i * 17} 0 ${-50 + i * 17} 44`, 'rgba(100,108,170,.35)', 2); lock188(g, t, 50, -20, 1.5, ws, 118, 16, 2, c1, cl, { root: 1 }); g.restore(); g.restore();
}

// ---- 镜头一：室内逆光 ----
function room188(ctx, t, s) {
  const { u, L, panes } = s, p = t / CUT188[0], z = 1 + .085 * eInOutCubic(p), FX = W * .55, FY = H * .38; ctx.setTransform(z, 0, 0, z, FX * (1 - z), FY * (1 - z));
  let gr = ctx.createLinearGradient(0, 0, W, 0); gr.addColorStop(0, '#252b52'); gr.addColorStop(1, '#4c5a92'); ctx.fillStyle = gr; ctx.fillRect(-W * .1, -H * .1, W * 1.2, H * 1.2);
  ctx.save(); ctx.beginPath(); ctx.rect(L.wl, L.wt, L.ww, L.wh); ctx.clip(); ctx.drawImage(s.sky, L.wl - L.ww * .02 - t * 3 * u, L.wt + (L.wh - H * (L.ww * 1.06 / W)) * (LAND ? .98 : .98), L.ww * 1.06, H * (L.ww * 1.06 / W)); const top = L.wt + (L.wh - H * (L.ww * 1.06 / W)) * .98; if (top > L.wt) { ctx.fillStyle = '#0a3fae'; ctx.fillRect(L.wl, L.wt, L.ww, top - L.wt + 1); } ctx.restore();
  // 窗框
  const fw = 28 * u, mw = 16 * u, fr = '#28325c', bar = (x, y, w, h) => { ctx.fillStyle = fr; ctx.fillRect(x, y, w, h); if (h > w) { ctx.fillStyle = 'rgba(255,226,176,.75)'; ctx.fillRect(x + w - 3 * u, y, 3 * u, h); } else { ctx.fillStyle = 'rgba(255,226,176,.6)'; ctx.fillRect(x, y, w, 3 * u); } };
  bar(L.wl - fw, L.wt - fw, fw, L.wh + fw * 2); for (let i = 1; i < L.cols; i++) bar(L.wl + L.ww * i / L.cols - mw / 2, L.wt, mw, L.wh); for (let j = 1; j < L.rows; j++) bar(L.wl, L.wt + L.wh * j / L.rows - mw / 2, L.ww, mw); bar(L.wr, L.wt - fw, fw, L.wh + 2 * fw);
  // 窗台、窗下墙、窗台上的东西
  ctx.fillStyle = '#39457a'; ctx.fillRect(L.wl - 2 * fw, L.wb, L.ww + 5 * fw, 34 * u); ctx.fillStyle = '#ffe2ae'; ctx.fillRect(L.wl - 2 * fw, L.wb, L.ww + 5 * fw, 6 * u); ctx.fillStyle = 'rgba(16,20,50,.4)'; ctx.fillRect(L.wl - 2 * fw, L.wb + 34 * u, L.ww + 5 * fw, 14 * u);
  ctx.save(); ctx.translate(L.wl + L.ww * (LAND ? .80 : .86), L.wb); ctx.scale(u, u); for (let i = 0; i < 15; i++) { const a = -Math.PI / 2 + (i - 7) * .19 + .07 * Math.sin(t * 2.6 + i), l = 74 + 30 * Math.sin(i * 2.1); ctx.save(); ctx.translate(0, -62); ctx.rotate(a); fs188(ctx, `M0 0C${l * .3} -15 ${l * .8} -12 ${l} 0C${l * .8} 10 ${l * .3} 12 0 0Z`, i % 2 ? '#2f6a62' : '#3f8570', '#173a44', 1.6); curve188(ctx, `M4 -1Q${l * .5} -5 ${l - 6} -1`, 'rgba(230,255,190,.7)', 1.6); ctx.restore(); } fs188(ctx, 'M-38 -66H38L29 0H-29Z', '#a8695f', '#4a2838', 2); fs188(ctx, 'M20 -64H36L28 -2H16Z', '#ffc58c'); fs188(ctx, 'M-43 -76H43V-60H-43Z', '#b87468', '#4a2838', 2);
  for (const [x, w, h, c] of [[-190, 20, 120, '#48639f'], [-168, 26, 132, '#b85f6a'], [-140, 16, 112, '#e0cda8'], [-122, 24, 126, '#3b7c86']]) { fs188(ctx, `M${x} 0V${-h}H${x + w}V0Z`, c, '#1d2348', 1.8); ctx.fillStyle = 'rgba(255,240,210,.5)'; ctx.fillRect(x + w - 4, -h + 2, 3, h - 2); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(x + 4, -h + 16, w - 9, 5); } ctx.restore();
  ctx.drawImage(s.fl, 0, 0); ctx.fillStyle = '#2c3663'; ctx.fillRect(-W * .1, L.fy - 20 * u, W * 1.2, 22 * u); ctx.fillStyle = 'rgba(255,220,170,.25)'; ctx.fillRect(-W * .1, L.fy - 20 * u, W * 1.2, 2 * u);
  // 地上的窗格亮块
  const A = LAND ? .50 : .34, C = LAND ? .30 : .34, proj = (x, y, q) => { const h = L.fy - y; return [x - A * h * q, y + (h + C * h) * q]; }, quad = (g, [x, y, w, h], q) => { const a = proj(x, y, q), b = proj(x + w, y, q), c = proj(x + w, y + h, q), d = proj(x, y + h, q); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.lineTo(...c); g.lineTo(...d); g.closePath(); };
  ctx.save(); ctx.beginPath(); ctx.rect(-W, L.fy + 2 * u, W * 3, H * 2); ctx.clip(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = 'rgba(255,190,122,.72)'; for (const q of panes) { quad(ctx, q, 1); ctx.fill(); } ctx.restore();
  // 光柱
  const c = s.C.getContext('2d'); c.setTransform(.25, 0, 0, .25, 0, 0); c.clearRect(0, 0, W, H); c.transform(z, 0, 0, z, FX * (1 - z), FY * (1 - z)); c.globalCompositeOperation = 'lighter'; panes.forEach((pn, i) => { const a = .0085 + .003 * Math.sin(t * .8 + i * 1.9); for (let k = 1; k <= 46; k++) { const q = k / 47; c.fillStyle = `rgba(255,220,170,${a * (1 - q * .55)})`; quad(c, pn, q); c.fill(); } });
  // 窗帘：左边一幅被风鼓起，一褶一褶
  const cx = L.wl - 70 * u, cwid = (LAND ? 230 : 150) * u, N = 9, edge = (v, y) => { const q = y, puff = Math.sin(q * Math.PI * .9) * (.55 + .45 * Math.sin(t * 1.9 - q * 2.2)); return cx + v * cwid * (1 + .10 * Math.sin(t * 1.3)) + puff * (60 + 150 * v) * u + Math.sin(t * 2.6 + v * 7 - q * 5) * 11 * u * q; }, yb = L.wb + 96 * u;
  ctx.save(); for (let i = 0; i < N; i++) { const a = i / N, b = (i + 1) / N, pa = new Path2D(); for (let j = 0; j <= 14; j++) { const q = j / 14, y = lerp(-H * .06, yb + 16 * u * Math.sin(t * 2.4 + a * 6), q); j ? pa.lineTo(edge(a, q), y) : pa.moveTo(edge(a, q), y); } for (let j = 14; j >= 0; j--) { const q = j / 14; pa.lineTo(edge(b, q) + 1, lerp(-H * .06, yb + 16 * u * Math.sin(t * 2.4 + b * 6), q)); } pa.closePath(); const g = ctx.createLinearGradient(edge(a, .5), 0, edge(b, .5), 0); g.addColorStop(0, 'rgba(172,190,236,.80)'); g.addColorStop(.55, 'rgba(236,240,255,.70)'); g.addColorStop(1, 'rgba(255,247,228,.80)'); ctx.fillStyle = g; ctx.fill(pa); } ctx.restore();
  // 女孩
  const gk = H * (LAND ? .96 : .74) / 1000, gx = W * (LAND ? .50 : .46), gy = H * (LAND ? 1.13 : 1.02);
  const rx = LAND ? 238 : 232, ry = (L.wb - gy) / gk - 6; const T = g => { g.setTransform(z, 0, 0, z, FX * (1 - z), FY * (1 - z)); g.translate(gx, gy); g.scale(gk, gk); };
  ctx.save(); ctx.translate(gx - 150 * gk, gy); ctx.fillStyle = 'rgba(20,14,40,.45)'; ctx.filter = `blur(${14 * u}px)`; ctx.beginPath(); ctx.ellipse(0, 0, 210 * gk, 26 * gk, 0, 0, TAU); ctx.fill(); ctx.filter = 'none'; ctx.restore();
  ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); rim188(ctx, s, g => { T(g); back188(g, t, [rx, Math.max(-770, ry)], 1); }, 5 * u, -3.5 * u, '#ffe6b8', .95); ctx.globalCompositeOperation = 'screen'; ctx.imageSmoothingQuality = 'high'; ctx.drawImage(s.C, 0, 0, W / 4, H / 4, 0, 0, W, H); ctx.restore();
  motes188(ctx, t, s, .7); ctx.setTransform(1, 0, 0, 1, 0, 0); sun188(ctx, LAND ? W * .93 : W * .95, H * .05, LONG * .52, .95);
}
function motes188(ctx, t, s, a) { const { u } = s; ctx.save(); ctx.globalCompositeOperation = 'screen'; for (const m of s.motes) { const x = ((m.x - t * 34 * u * m.sp + Math.sin(t * m.sp + m.ph) * 20 * u) % W + W) % W, y = m.y + Math.sin(t * .7 * m.sp + m.ph * 2) * 30 * u, tw = .5 + .5 * Math.sin(t * 4 * m.sp + m.ph); ctx.fillStyle = `rgba(255,238,205,${a * (.15 + .7 * tw)})`; ctx.beginPath(); ctx.arc(x, y, m.r * (.6 + .5 * tw), 0, TAU); ctx.fill(); } ctx.restore(); }

// ---- 镜头二：四分之三侧脸 ----
function face188(ctx, t, s) {
  const { u } = s, q = t - CUT188[0], p = q / (CUT188[1] - CUT188[0]); ctx.drawImage(s.softer, -W * .06 - W * .03 * p, -H * .10, W * 1.16, H * 1.16);
  // 虚焦窗框
  ctx.save(); ctx.filter = `blur(${9 * u}px)`; const bx = W * (LAND ? .80 : .90) - 26 * u * p; ctx.fillStyle = '#33406f'; ctx.fillRect(bx, -20, 58 * u, H + 40); ctx.fillStyle = '#ffe9c4'; ctx.fillRect(bx + 50 * u, -20, 9 * u, H + 40); ctx.filter = 'none'; ctx.restore();
  // 虚焦窗帘
  ctx.save(); ctx.filter = `blur(${7 * u}px)`; for (let i = 0; i < 6; i++) { const w = W * (LAND ? .055 : .07), x = i * w - w * .6, pf = (v) => (40 + 70 * i / 5) * u * Math.sin(v * 2.6) * (.6 + .4 * Math.sin(t * 1.9 - v * 2 + i * .2)); const P = new Path2D(); for (let j = 0; j <= 10; j++) P.lineTo(x + pf(j / 10), H * j / 10); for (let j = 10; j >= 0; j--) P.lineTo(x + w + 2 + pf(j / 10), H * j / 10); const g = ctx.createLinearGradient(x, 0, x + w * 1.6, 0); g.addColorStop(0, 'rgba(160,180,232,.85)'); g.addColorStop(1, 'rgba(250,246,240,.85)'); ctx.fillStyle = g; ctx.fill(P); } ctx.filter = 'none'; ctx.restore();
  const k = u * (LAND ? 2.05 : 1.98) * (1 + .05 * p), X = W * (LAND ? .47 : .47), Y = H * (LAND ? .47 : .46), blink = Math.max(0, 1 - Math.abs(q - .75) / .11), look = eInOutCubic(clamp((q - .8) / .7));
  rim188(ctx, s, g => { g.translate(X, Y + 6 * u * Math.sin(t * 1.7)); g.scale(k, k); g.rotate(-.05 - .035 * look); head188(g, t, s, blink, look); }, 6.5 * u, -5 * u, '#fff0cd', .95, 1.2 * u);
  ctx.save(); ctx.globalCompositeOperation = 'screen'; const g = ctx.createLinearGradient(W, 0, W * .3, H * .7); g.addColorStop(0, 'rgba(255,226,170,.55)'); g.addColorStop(1, 'rgba(255,210,150,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
  motes188(ctx, t, s, .9); sun188(ctx, W * (LAND ? .97 : 1.0), H * .05, LONG * .42, .85);
}
function head188(g, t, s, blink, look) {
  const c0 = '#2a2747', c1 = '#3c3a68', c2 = '#5a5a98', cl = '#141228', sk = '#fbd9c8', sd = '#d99fa4', ln = '#8a4a58', wd = Math.PI * .93;
  // 后面的长发，顺风往左
  for (let i = 0; i < 17; i++) { const v = i / 16; lock188(g, t, lerp(-60, -150, v) + 40 * Math.sin(v * Math.PI), lerp(170, -120, v), lerp(1.9, 2.9, v), wd + .22 * (.5 - v) + .06 * Math.sin(i * 2.4), 430 + 90 * Math.sin(i * 1.9), 74, i * .5, i % 4 === 1 ? c1 : c0, cl, { amp: .34 }); }
  // 脖子、肩、水手领
  fs188(g, 'M-86 60C-84 130 -92 178 -112 214L60 240C36 208 32 176 40 130Z', sk, ln, 2); fs188(g, 'M-86 60C-84 130 -92 178 -112 214L-40 224C-10 200 26 190 38 160L40 130Z', sd);
  fs188(g, 'M-104 196C-190 222 -300 250 -360 330L-420 620H330C330 480 290 330 214 278C160 246 96 232 48 212C30 250 -30 262 -104 196Z', '#dbe4f8', '#5d6a98', 2.2); fs188(g, 'M-360 330L-420 620H-120C-180 520 -210 400 -200 300C-260 306 -320 312 -360 330Z', '#a4b3de');
  fs188(g, 'M-108 192C-170 214 -250 236 -300 268L-262 372C-170 350 -90 372 6 452L34 420C60 372 110 344 170 326L190 270C140 246 90 232 50 208C36 262 -40 276 -108 192Z', '#2f3a6c', '#151b3c', 2.2); curve188(g, 'M-268 284L-240 354C-160 336 -76 360 6 430C44 366 98 330 156 312L170 276', '#e6ecfb', 4);
  fs188(g, 'M-26 446C-60 470 -100 540 -106 620H-10C0 560 8 500 14 452Z', '#c4545f', '#6d2438', 2); fs188(g, 'M34 446C60 470 92 540 96 620H26C16 560 10 500 12 452Z', '#d9636a', '#6d2438', 2); fs188(g, 'M-24 424C-10 412 30 410 42 424C48 444 40 462 32 470C10 478 -12 476 -24 466C-32 452 -30 436 -24 424Z', '#d9636a', '#6d2438', 2);
  // 脸
  const F = 'M-112 -70C-122 -10 -116 50 -92 96C-66 138 -18 178 34 194C50 198 62 194 72 182C92 156 112 124 121 88C126 72 131 58 129 46C127 34 119 26 119 14C120 0 130 -20 130 -52C130 -120 90 -170 10 -170C-60 -170 -104 -130 -112 -70Z', fp = fs188(g, F, sk, ln, 2.2);
  g.save(); g.clip(fp); fs188(g, 'M-140 -190C-150 40 -100 140 30 200L-30 210L-160 100ZM-130 -160V-10C-104 2 -92 30 -84 62C-70 104 -30 150 30 196C-40 180 -110 130 -130 60Z', sd); fs188(g, 'M-130 -180H150V-66C120 -34 98 -58 74 -34C52 -62 24 -40 6 -24C-14 -54 -40 -40 -62 -18C-76 -36 -90 -10 -130 10Z', sd);
  let gr = g.createRadialGradient(-26, 92, 4, -26, 92, 46); gr.addColorStop(0, 'rgba(240,110,110,.38)'); gr.addColorStop(1, 'rgba(240,110,110,0)'); g.fillStyle = gr; g.fillRect(-90, 40, 130, 110); gr = g.createRadialGradient(106, 92, 3, 106, 92, 30); gr.addColorStop(0, 'rgba(240,110,110,.38)'); gr.addColorStop(1, 'rgba(240,110,110,0)'); g.fillStyle = gr; g.fillRect(70, 50, 80, 90); curve188(g, 'M-40 86l-6 12M-28 86l-6 12M-16 87l-6 12', 'rgba(214,90,96,.5)', 2); g.restore();
  // 耳朵
  fs188(g, 'M-104 14C-122 -4 -138 4 -134 30C-130 58 -114 74 -98 66Z', sd, ln, 2); curve188(g, 'M-124 20C-116 18 -110 30 -112 48', ln, 1.8);
  // 眼睛
  eye188(g, s, -16, 34, 42, 40, 1, blink, look); eye188(g, s, 92, 34, 25, 38, .62, blink, look);
  // 眉、鼻、嘴
  const by = -3 * look; g.save(); g.translate(0, by); fs188(g, 'M-62 -34C-40 -52 -8 -54 20 -43C-6 -47 -36 -44 -62 -34Z', '#3a2f4e', '#3a2f4e', 2.4); fs188(g, 'M78 -44C94 -52 108 -50 119 -40C108 -45 94 -45 78 -44Z', '#3a2f4e', '#3a2f4e', 2.2); g.restore();
  curve188(g, 'M75 66C80 78 85 88 80 95C77 98 72 98 68 97', ln, 2.4); fs188(g, 'M66 98C72 103 80 101 82 94C78 98 72 99 66 98Z', 'rgba(200,110,115,.7)');
  const o = 2 + 5 * smooth(.2, 1, look); fs188(g, `M44 135C54 133 60 134 66 135C72 134 77 134 83 134C78 ${137 + o} 71 ${140 + o} 63 ${140 + o}C55 ${140 + o} 48 ${138 + o} 44 135Z`, '#c4626c', '#94505a', 1.8); fs188(g, `M53 ${137 + o * .9}C60 ${133 + o} 68 ${133 + o} 75 ${136 + o * .9}C70 ${140 + o} 58 ${140 + o} 53 ${137 + o * .9}Z`, '#ee9a98'); curve188(g, 'M57 157Q63 159 70 157', 'rgba(190,100,110,.5)', 1.8);
  // 头顶、刘海、鬓发
  fs188(g, 'M132 -62C140 -150 92 -226 -6 -232C-120 -238 -196 -150 -186 -30C-182 36 -160 96 -128 132C-116 96 -112 60 -118 28C-128 2 -122 -22 -108 -44C-60 -110 60 -140 132 -62Z', c0, cl, 2.4);
  for (let i = 0; i < 6; i++) curve188(g, `M${8 - i * 4} -228C${-70 - i * 18} -${200 - i * 6} ${-130 - i * 9} ${-120 + i * 12} ${-150 - i * 4} ${-20 + i * 14}`, i % 2 ? 'rgba(110,112,186,.5)' : 'rgba(18,16,40,.55)', 2.4);
  const w = Math.sin(t * 3.4), lk = (x0, y0, cx, cy, x1, y1, wi, c) => { const dx = 7 * Math.sin(t * 3.6 + x1 * .03) - 6, X = x1 + dx, Y = y1 + 3 * Math.sin(t * 3 + x1 * .05); fs188(g, `M${x0 - wi * .5} ${y0}Q${cx - wi * .62} ${cy} ${X} ${Y}Q${cx + wi * .55} ${cy - 6} ${x0 + wi * .5} ${y0}Z`, c, cl, 2); };
  lk(66, -196, 140, -110, 138, 40, 40, c0); lk(56, -200, 118, -100, 104, 0, 46, c1); lk(40, -206, 84, -96, 58, 2, 56, c0); lk(20, -210, 42, -100, 12, -2, 60, c1); lk(0, -210, -6, -100, -42, 12, 62, c0); lk(-20, -206, -56, -100, -84, 34, 60, c1); lk(-40, -196, -96, -90, -112, 96, 62, c0);
  // 头发高光带
  { const up = [], dn = [], N = 26; for (let i = 0; i <= N; i++) { const a = lerp(3.42, 5.72, i / N), q = Math.sin(i / N * Math.PI), z = i % 2 ? 1 : -1; up.push([-24 + Math.cos(a) * (132 + 6 * q), -58 + Math.sin(a) * (134 + 8 * q)]); dn.push([-24 + Math.cos(a) * (132 - (7 + (i % 2) * (7 + 6 * Math.sin(i * 1.9))) * q), -58 + Math.sin(a) * (134 - (8 + (i % 2) * (13 + 9 * Math.sin(i * 1.9))) * q)]); } const h = new Path2D(); for (const v of up) h.lineTo(...v); for (const v of dn.reverse()) h.lineTo(...v); h.closePath(); g.save(); g.globalAlpha = .6; g.fillStyle = '#7f8ace'; g.fill(h); g.restore(); }
  lock188(g, t, -116, -30, 1.55, 2.75, 320, 40, 1.2, c1, cl, { amp: .3, root: 1 }); lock188(g, t, -104, -40, 1.55, 2.5, 260, 20, 2.1, c1, cl, { amp: .34, root: 1 });
}
function eye188(g, s, x, y, w, h, k, blink, look) {
  const ol = '#2a1c34', o = 1 - blink * .96, top = -h * .82 * o + h * .30 * (1 - o), bot = h * .62; g.save(); g.translate(x, y);
  const sh = P188(`M${-w} ${h * .10}C${-w * .78} ${top} ${-w * .1} ${top - h * .14 * o} ${w * .42} ${top + h * .06}C${w * .82} ${top + h * .26} ${w} ${h * -.02} ${w * .98} ${h * .20}C${w * .74} ${bot} ${-w * .54} ${bot + 3} ${-w * .80} ${h * .40}Z`);
  g.save(); g.fillStyle = '#fffaf6'; g.fill(sh); g.clip(sh); g.fillStyle = 'rgba(150,150,205,.55)'; g.fillRect(-w, top - 12, w * 2, h * .34 + 10);
  const ix = (.10 + .10 * look) * w, iy = -h * .10 - 3 * look, iw = w * (k < 1 ? .66 : .55), ih = h * .70; const gr = g.createLinearGradient(0, iy - ih, 0, iy + ih); gr.addColorStop(0, '#1b2358'); gr.addColorStop(.45, '#2f5fb0'); gr.addColorStop(1, '#8fe0f2'); g.beginPath(); g.ellipse(ix, iy, iw, ih, 0, 0, TAU); g.fillStyle = gr; g.fill(); g.lineWidth = 3; g.strokeStyle = '#17193f'; g.stroke();
  // 瞳孔里映着窗外的云
  g.save(); g.beginPath(); g.ellipse(ix, iy, iw * .9, ih * .9, 0, 0, TAU); g.clip(); g.globalAlpha = .55; g.globalCompositeOperation = 'screen'; g.translate(ix, iy + ih * .32); g.scale(1, -1); g.drawImage(s.mini, -iw, -ih * .62, iw * 2, ih * 1.24); g.restore();
  g.fillStyle = '#11122e'; g.beginPath(); g.ellipse(ix, iy, iw * .36, ih * .40, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.ellipse(ix + iw * .34, iy - ih * .42, iw * .30, ih * .22, .2, 0, TAU); g.fill(); g.beginPath(); g.ellipse(ix - iw * .40, iy + ih * .42, iw * .14, ih * .11, 0, 0, TAU); g.fill(); g.restore();
  // 上眼线、睫毛、双眼皮、下眼线
  fs188(g, `M${-w * 1.10} ${h * .16}C${-w * .82} ${top - 5} ${-w * .1} ${top - h * .14 * o - 8} ${w * .44} ${top + h * .06 - 6}C${w * .86} ${top + h * .24 - 4} ${w * 1.02} ${h * -.06} ${w * 1.02} ${h * .20}C${w * .90} ${h * .02} ${w * .74} ${top + h * .34} ${w * .40} ${top + h * .13}C${-w * .1} ${top - h * .05 * o} ${-w * .70} ${top + 7} ${-w * .96} ${h * .14}Z`, ol, ol, 1.4);
  if (k === 1) curve188(g, `M${-w * .98} ${h * .06}L${-w * 1.26} ${h * -.06}M${-w * .84} ${top * .45}L${-w * 1.10} ${top * .72}`, ol, 3); else curve188(g, `M${w} ${h * .04}L${w * 1.22} ${h * -.10}`, ol, 2.6);
  curve188(g, `M${-w * .74} ${top - 7}C${-w * .3} ${top - h * .32} ${w * .3} ${top - h * .30} ${w * .74} ${top - 1}`, '#a8606c', 1.8); curve188(g, `M${-w * .50} ${bot - 1}Q${w * .1} ${bot + 6} ${w * .66} ${bot - 7}`, '#8a4a58', 2); g.restore();
}

// ---- 镜头三：玻璃上的水珠，窗扇推开 ----
function drops188(ctx, t, s) {
  const { u } = s, q = t - CUT188[1], op = eInOutCubic(clamp((q - .72) / .62)), ex = op * (W + 90 * u), z = 1.12 + .03 * q; const im = (c) => ctx.drawImage(c, W * (1 - z) / 2, H * (1 - z) / 2, W * z, H * z); im(s.sky);
  ctx.save(); ctx.beginPath(); ctx.rect(ex, 0, W, H); ctx.clip(); im(s.soft); ctx.fillStyle = 'rgba(190,220,255,.14)'; ctx.fillRect(0, 0, W, H); ctx.translate(ex, 0);
  for (const d of s.drops) { const dy = d.sl && q > d.sl ? 420 * u * Math.pow(q - d.sl, 1.7) * (.7 + d.r / (40 * u)) : 0, wob = dy ? Math.sin(dy * .03 / u) * 5 * u : 0, x = d.x + wob, y = d.y + dy; if (y - d.r > H) continue;
    if (dy) { const g = ctx.createLinearGradient(0, d.y, 0, y); g.addColorStop(0, 'rgba(225,240,255,0)'); g.addColorStop(1, 'rgba(225,240,255,.42)'); ctx.strokeStyle = g; ctx.lineWidth = d.r * 1.1; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(x, y); ctx.stroke(); for (let i = 1; i < 6; i++) { const yy = d.y + dy * i / 6.5; ctx.fillStyle = 'rgba(240,250,255,.75)'; ctx.beginPath(); ctx.arc(d.x + Math.sin(i * 7) * d.r * .3, yy, d.r * (.10 + .04 * (i % 3)), 0, TAU); ctx.fill(); } }
    ctx.save(); ctx.translate(x, y); ctx.rotate(dy ? 0 : d.rot); ctx.scale(d.sq * (dy ? .9 : 1), dy ? 1.12 : 1); const r = d.r; ctx.fillStyle = 'rgba(14,30,80,.28)'; ctx.beginPath(); ctx.arc(-r * .10, r * .16, r * 1.03, 0, TAU); ctx.fill(); ctx.save(); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.clip(); ctx.drawImage(s.mini, -r * 1.05, -r * 1.05, r * 2.1, r * 2.1);
    let g = ctx.createRadialGradient(r * .1, r * .1, r * .45, 0, 0, r); g.addColorStop(0, 'rgba(10,30,90,0)'); g.addColorStop(.8, 'rgba(10,30,90,.34)'); g.addColorStop(1, 'rgba(8,20,70,.72)'); ctx.fillStyle = g; ctx.fillRect(-r, -r, 2 * r, 2 * r); ctx.restore();
    ctx.strokeStyle = 'rgba(255,246,220,.92)'; ctx.lineWidth = r * .10; ctx.beginPath(); ctx.arc(0, 0, r * .82, .75, 2.45); ctx.stroke(); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.ellipse(r * .36, -r * .42, r * .20, r * .13, .6, 0, TAU); ctx.fill(); ctx.restore(); }
  ctx.restore();
  if (op > .001) { const x = ex - 74 * u; let g = ctx.createLinearGradient(x, 0, x + 74 * u, 0); g.addColorStop(0, '#5a6aa4'); g.addColorStop(.2, '#33407a'); g.addColorStop(.86, '#26305e'); g.addColorStop(.9, '#ffe6b6'); g.addColorStop(1, '#ffd592'); ctx.fillStyle = g; ctx.fillRect(x, 0, 74 * u, H); }
  sun188(ctx, W * .92, H * .06, LONG * .48, .8 + .2 * op);
}

// ---- 镜头四：屋顶上的人和积雨云，镜头后退上仰，天色由蓝转金 ----
function roof188(ctx, t, s) {
  const { u } = s, q = t - CUT188[2], D = 9.8 - CUT188[2], p = clamp(q / D), e = 1 - Math.pow(1 - p, 2.2), k = smooth(.18, .92, p), HH = H * 1.34, z = lerp(LAND ? 1.42 : 1.34, 1, e), fx = W * (LAND ? .36 : .42), camY = lerp(HH - H * .985, HH - H, e);
  const top = HH - H, sx = W / 2, sy = H; ctx.save(); ctx.translate(fx * (1 - z), H * (1 - z) * lerp(1, 1, e)); ctx.scale(z, z); ctx.translate(0, -top + 0 * camY);
  const hz = HH - H * (LAND ? .20 : .17); const C = LAND ? { x: W * .64, y: hz - 10 * u, k: H * .86 / 1300 } : { x: W * .56, y: hz - 10 * u, k: H * .60 / 1300 }; ctx.save(); ctx.translate(0, top); sky188(s, ctx, k, W * 1.02, H, { ...C, y: C.y - top }, hz - top, q * 1.6); ctx.restore();
  // 飞机拉线
  { const a = clamp(q / 3.4), x0 = W * (LAND ? .20 : .06), y0 = hz - H * (LAND ? .30 : .42), x1 = x0 + W * (LAND ? .36 : .62) * a, y1 = y0 - H * (LAND ? .34 : .26) * a, g = ctx.createLinearGradient(x0, y0, x1, y1), c = k > .4 ? '255,226,190' : '255,255,255'; g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(1, `rgba(${c},.95)`); ctx.strokeStyle = g; ctx.lineCap = 'round'; for (const [w, o] of [[9, .25], [3.4, 1]]) { ctx.lineWidth = w * u; ctx.globalAlpha = o; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); } ctx.globalAlpha = 1; ctx.save(); ctx.translate(x1, y1); ctx.rotate(Math.atan2(y1 - y0, x1 - x0)); ctx.scale(u, u); fs188(ctx, 'M16 0C10 -3 -8 -3 -12 0C-8 3 10 3 16 0ZM2 0L-6 -14H-2L7 0L-2 14H-6ZM-9 0L-14 -6H-11L-6 0L-11 6H-14Z', '#fff'); ctx.restore(); }
  // 城市、电车
  const cx = -W * (LAND ? .15 : .04) - q * 9 * u, cy = hz - 185 * u; ctx.drawImage(s.city.day, cx, cy); ctx.globalAlpha = k; ctx.drawImage(s.city.dusk, cx, cy); ctx.globalAlpha = 1;
  const vy = hz + 58 * u; ctx.fillStyle = mix188('#8aa2cc', '#5a4070', k); ctx.fillRect(-W * .1, vy, W * 1.3, 16 * u); ctx.fillStyle = mix188('#e9f3ff', '#ffca92', k); ctx.fillRect(-W * .1, vy, W * 1.3, 3 * u); for (let x = -W * .1; x < W * 1.2; x += 150 * u) { ctx.fillStyle = mix188('#7189b8', '#46325e', k); ctx.fillRect(x - q * 9 * u, vy + 16 * u, 20 * u, 90 * u); }
  const tx = lerp(W * 1.05, -W * .5, p); for (let i = 0; i < 5; i++) { const x = tx + i * 172 * u; ctx.fillStyle = mix188('#eef4ff', '#c99aa6', k); rr(ctx, x, vy - 40 * u, 166 * u, 38 * u, 6 * u); ctx.fill(); ctx.fillStyle = mix188('#3a8f86', '#3a5f7e', k); ctx.fillRect(x, vy - 13 * u, 166 * u, 5 * u); for (let j = 0; j < 6; j++) { ctx.fillStyle = mix188('#4a6fa8', '#ffe39a', k); ctx.fillRect(x + (11 + j * 25) * u, vy - 33 * u, 18 * u, 15 * u); } }
  // 屋顶平台、栏杆、女孩
  const ry = HH - (LAND ? 66 : 96) * u, cc = (a, b) => mix188(a, b, k); let g = ctx.createLinearGradient(0, ry - 8 * u, 0, HH); g.addColorStop(0, cc('#8e9fc8', '#8a5c7c')); g.addColorStop(1, cc('#46568a', '#3a2850')); ctx.fillStyle = g; ctx.fillRect(-W * .1, ry, W * 1.2, HH); ctx.fillStyle = cc('#eaf1ff', '#ffc68e'); ctx.fillRect(-W * .1, ry, W * 1.2, 5 * u); for (let i = 0; i < 9; i++) { ctx.fillStyle = 'rgba(30,30,80,.22)'; const x = W * i / 8; ctx.beginPath(); ctx.moveTo(x, ry + 5 * u); ctx.lineTo(x + (x - W * .45) * .3, HH); ctx.lineTo(x + (x - W * .45) * .3 + 3 * u, HH); ctx.lineTo(x + 2 * u, ry + 5 * u); ctx.fill(); }
  const rh = 128 * u; ctx.fillStyle = cc('#34436f', '#2c1f42'); for (let x = -W * .02; x < W * 1.05; x += 30 * u) ctx.fillRect(x, ry - rh, 4 * u, rh); for (const [y, h] of [[-rh, 9], [-14 * u, 6]]) { ctx.fillStyle = cc('#34436f', '#2c1f42'); ctx.fillRect(-W * .1, ry + y, W * 1.2, h * u); ctx.fillStyle = cc('#fff6dd', '#ffcf94'); ctx.fillRect(-W * .1, ry + y, W * 1.2, 2.4 * u); }
  const gk = (LAND ? .26 : .30) * u, gx = W * (LAND ? .30 : .36); const M = ctx.getTransform(); ctx.save(); ctx.setTransform(1, 0, 0, 1, 0, 0); rim188(ctx, s, G => { G.setTransform(M); G.translate(gx, ry + 24 * u); G.scale(gk, gk); back188(G, t, [214, -(rh + 24 * u) / gk + 4], 1); G.setTransform(1, 0, 0, 1, 0, 0); G.globalCompositeOperation = 'source-atop'; G.fillStyle = `rgba(80,36,84,${.32 * k})`; G.fillRect(0, 0, W, H); G.globalCompositeOperation = 'source-over'; }, 2.6 * u, -2 * u, k > .5 ? '#ffd9a0' : '#fff3d6', .95); ctx.restore(); ctx.restore();
  // 飞鸟、太阳
  for (let i = 0; i < 7; i++) { const x = W * (LAND ? .12 : .1) + q * (60 + 8 * i) * u + (i * 47 % 130) * u, y = H * (LAND ? .55 : .52) - i * 17 * u - q * 22 * u + Math.sin(i * 3) * 18 * u, fl = Math.sin(t * 9 + i * 1.3) * 9; ctx.strokeStyle = cc('#27365f', '#2a1c3e'); ctx.lineWidth = 2.6 * u; ctx.beginPath(); ctx.moveTo(x - 13 * u, y - fl * u); ctx.quadraticCurveTo(x - 5 * u, y - 5 * u, x, y); ctx.quadraticCurveTo(x + 5 * u, y - 5 * u, x + 13 * u, y - fl * u); ctx.stroke(); }
  sun188(ctx, W * (LAND ? .90 : .92), H * lerp(.10, LAND ? .44 : .50, eInOutCubic(p)), LONG * lerp(.40, .52, k), .95, k > .4 ? '255,190,120' : '255,232,190');
}
