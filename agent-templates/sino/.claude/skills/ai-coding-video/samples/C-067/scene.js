// 四段老式特效，每段之间踩着拍子换：隧道 → 色块翻转换成棋盘地面上弹跳的半透明多面体 → 白闪切到旋转缩放贴图加扭转柱
// → 横条百叶合上，像素火焰里点球变圆环、向同好致意。
// C-067 Demoscene：低分辨率缓冲区里逐像素算隧道（按距离和角度查异或纹理、循环调色板），放大后不做平滑；
// 上面叠铜条、铬金属标志和正弦滚动字幕，都是 90 年代演示场景的老套路。由 opus40 的同名场景改写，横屏重新构图。
scene({
  id: 'C-067', name: 'Demoscene', dur: 9.75, still: 2.4,
  fonts: ["40px 'Bebas Neue'", "40px 'Press Start 2P'"],
  init() {
    const w = LAND ? 480 : 270, h = LAND ? 270 : 480, lo = mk(w, h), ang = new Float32Array(w * h), dis = new Float32Array(w * h);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const dx = x - w / 2, dy = y - h * .44; ang[y * w + x] = Math.atan2(dy, dx) / Math.PI; dis[y * w + x] = Math.sqrt(dx * dx + dy * dy); }
    const pal = []; for (let i = 0; i < 256; i++) { const a = i / 256 * TAU; pal.push([128 + 127 * Math.sin(a), 128 + 127 * Math.sin(a + 2.1), 128 + 127 * Math.sin(a + 4.2)]); }
    return { w, h, lo, ang, dis, pal, id: lo.getContext('2d').createImageData(w, h) };
  },
  draw(ctx, t, s) {
    const flash = (t0, a = 1) => { const k = t < t0 ? 0 : Math.exp(-(t - t0) / .07) * a; if (k > .02) { ctx.fillStyle = `rgba(255,255,255,${k})`; ctx.fillRect(0, 0, W, H); } };
    if (t < V1 + .2) this.tunnel(ctx, t, s);
    if (t > V1 - .2 && t < V2) { const u = inv(V1 - .2, V1 + .2, t); ctx.save(); if (u < 1) { const c = 120; ctx.beginPath(); for (let j = 0; j * c < H; j++) for (let i = 0; i * c < W; i++) if (hash2(i * 3 + 7, j * 5 + 1) < u * 1.02) ctx.rect(i * c, j * c, c, c); ctx.clip(); } solid(ctx, t - V1, s); ctx.restore(); }
    if (t >= V2) roto(ctx, t - V2, s);
    if (t >= V3 - .16) { const u = inv(V3 - .16, V3 + .12, t); ctx.save(); if (u < 1) { const n = 12; ctx.beginPath(); for (let j = 0; j < n; j++) ctx.rect(0, j * H / n, W, H / n * u); ctx.clip(); } greet(ctx, t - V3, s); ctx.restore(); }
    flash(V2); flash(V1, .5); flash(V3, .4);
  },
  tunnel(ctx, t, s) {
    const { w, h } = s, d = s.id.data;
    // 构图：竖屏沿用原版；横屏隧道缓冲区改成横向，铜条、标志、滚动字整体上移
    const P = LAND ? { bar: 690, by: 80, logo: 360, sc: 930 } : { bar: 1180, by: 110, logo: 560, sc: 1400 };
    for (let i = 0; i < w * h; i++) {
      const di = s.dis[i], u = 48 / (di + 1) + t * 1.6, v = s.ang[i] + t * .25 + Math.sin(t) * .1;
      const tx = Math.floor(u * 16) & 31, ty = Math.floor(v * 32) & 31; const c = ((tx ^ ty) * 8 + Math.floor(t * 60)) & 255;
      const sh = Math.min(1, di / 120); const p = s.pal[c];
      d[i * 4] = p[0] * sh; d[i * 4 + 1] = p[1] * sh; d[i * 4 + 2] = p[2] * sh; d[i * 4 + 3] = 255;
    }
    s.lo.getContext('2d').putImageData(s.id, 0, 0);
    ctx.imageSmoothingEnabled = false; ctx.drawImage(s.lo, 0, 0, W, H); ctx.imageSmoothingEnabled = true;
    // copper bars
    ['255,60,60', '60,255,120', '80,140,255', '255,200,60'].forEach((c, k) => {
      const y = P.bar + Math.sin(t * 3 + k * .9) * P.by; const g = ctx.createLinearGradient(0, y - 22, 0, y + 22);
      g.addColorStop(0, `rgba(${c},0)`); g.addColorStop(.5, `rgba(${c},1)`); g.addColorStop(.52, 'rgba(255,255,255,1)'); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(0, y - 22, W, 44);
    });
    // chrome logo
    const lg = ctx.createLinearGradient(0, P.logo - 190, 0, P.logo); lg.addColorStop(0, '#fff'); lg.addColorStop(.48, '#7FB6FF'); lg.addColorStop(.5, '#1B2A6B'); lg.addColorStop(1, '#E9F3FF');
    ctx.textAlign = 'center'; ctx.font = "230px 'Bebas Neue'"; const ly = P.logo + Math.abs(Math.sin(t * Math.PI / (BEAT * 2))) * -40;
    ctx.lineWidth = 12; ctx.strokeStyle = '#000'; ctx.strokeText('CODE', W / 2, ly); ctx.fillStyle = lg; ctx.fillText('CODE', W / 2, ly);
    // sine scroller
    const msg = '*** CODE DEMO *** EVERY PIXEL FROM CODE *** ONE PROMPT EACH *** GREETINGS TO ALL CODERS ***';
    ctx.font = "56px 'Press Start 2P'"; const cw = 58;
    for (let i = 0; i < msg.length; i++) {
      const x = W + 20 + i * cw - t * 520; if (x < -60 || x > W + 60) continue;
      const y = P.sc + Math.sin(x * .012 + t * 6) * 44; ctx.fillStyle = '#000'; ctx.fillText(msg[i], x + 5, y + 5);
      ctx.fillStyle = `hsl(${(x * .4 + t * 200) % 360},100%,65%)`; ctx.fillText(msg[i], x, y);
    }
    ctx.textAlign = 'left';
  }
});
const V1 = 3, V2 = 5.25, V3 = 7.5;
const blit = (ctx, s) => { s.lo.getContext('2d').putImageData(s.id, 0, 0); ctx.imageSmoothingEnabled = false; ctx.drawImage(s.lo, 0, 0, W, H); ctx.imageSmoothingEnabled = true; };
const chrome_ = (ctx, str, x, y, fs, spin = 0) => { const g = ctx.createLinearGradient(0, y - fs * .8, 0, y); g.addColorStop(0, '#fff'); g.addColorStop(.46, '#FFB65C'); g.addColorStop(.5, '#6B1240'); g.addColorStop(1, '#FFE9F3'); ctx.save(); ctx.textAlign = 'center'; ctx.font = `${fs}px 'Bebas Neue'`; ctx.lineWidth = fs * .06; ctx.lineJoin = 'round'; ctx.strokeStyle = '#000'; ctx.strokeText(str, x, y); ctx.fillStyle = g; ctx.fillText(str, x, y); ctx.restore(); };

// ② 棋盘地面 + 弹跳的半透明二十面体 + 星空，全在低分辨率缓冲里画
function solid(ctx, t, s) {
  const { w, h } = s, d = s.id.data, hz = Math.floor(h * (LAND ? .56 : .6));
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const o = (y * w + x) * 4; let r, g, b;
    if (y < hz) { const v = Math.floor(y / hz * 9) / 9; r = 14 + v * 120; g = 8 + v * 20; b = 60 + v * 80; }
    else { const z = 60 / (y - hz + 1.5), u = (x - w / 2) * z * .02 + Math.sin(t * 1.3) * 2, q = z * 1.6 + t * 5, c = (Math.floor(u) + Math.floor(q)) & 1, f = clamp((y - hz) / (h - hz) * 2.2); r = lerp(134, c ? 255 : 30, f); g = lerp(28, c ? 240 : 20, f); b = lerp(140, c ? 120 : 130, f); }
    d[o] = r; d[o + 1] = g; d[o + 2] = b; d[o + 3] = 255;
  }
  for (let i = 0; i < 170; i++) { const z = ((hash1(i * 3) - t * .55) % 1 + 1) % 1 + .04, x = Math.floor(w / 2 + (hash1(i * 5 + 1) - .5) * w * .8 / z), y = Math.floor(hz * .5 + (hash1(i * 7 + 2) - .5) * hz * .8 / z), c = 255 * (1 - z), n = z < .3 ? 2 : 1; for (let q = 0; q < n * n; q++) { const X = x + q % n, Y = y + (q / n | 0); if (X >= 0 && X < w && Y >= 0 && Y < hz) { const o = (Y * w + X) * 4; d[o] = d[o + 1] = d[o + 2] = Math.max(c, d[o]); } } }
  const L = s.lo.getContext('2d'); L.putImageData(s.id, 0, 0);
  const p = (1 + Math.sqrt(5)) / 2, V = []; for (const a of [-1, 1]) for (const b of [-p, p]) V.push([0, a, b], [a, b, 0], [b, 0, a]);
  const F = []; for (let i = 0; i < 12; i++) for (let j = i + 1; j < 12; j++) for (let k = j + 1; k < 12; k++) { const D = (a, b) => Math.hypot(V[a][0] - V[b][0], V[a][1] - V[b][1], V[a][2] - V[b][2]); if (D(i, j) < 2.1 && D(j, k) < 2.1 && D(i, k) < 2.1) F.push([i, j, k]); }
  const ph = (t % (BEAT * 2)) / (BEAT * 2), hop = 4 * ph * (1 - ph), R = (LAND ? 47 : 50), fy = h * (LAND ? .8 : .78), cy = fy - R * 1.75 - hop * h * (LAND ? .17 : .22), cx = w / 2 + Math.sin(t * 1.7) * w * (LAND ? .16 : .07), sq = 1 - .22 * Math.exp(-ph / .07) - .1 * Math.exp(-(1 - ph) / .05);
  L.fillStyle = `rgba(20,0,40,${.6 - hop * .3})`; L.beginPath(); L.ellipse(cx, fy, R * (1.7 - hop * .5), R * .32, 0, 0, TAU); L.fill();
  const a = t * 2.4, b = t * 1.7, P = V.map(([x, y, z]) => { [x, z] = [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)]; [y, z] = [y * Math.cos(b) - z * Math.sin(b), y * Math.sin(b) + z * Math.cos(b)]; const k = 6 / (6 + z); return [cx + x * R * k / sq ** .5, cy + y * R * k * sq, z]; });
  F.map((f, i) => ({ f, i, z: P[f[0]][2] + P[f[1]][2] + P[f[2]][2] })).sort((m, n) => n.z - m.z).forEach(({ f, i }) => { const [A, B, C] = f.map(q => P[q]), n = (B[0] - A[0]) * (C[1] - A[1]) - (B[1] - A[1]) * (C[0] - A[0]), front = Math.abs(n) / (R * R * 2.2), red = i % 2; L.beginPath(); L.moveTo(A[0], A[1]); L.lineTo(B[0], B[1]); L.lineTo(C[0], C[1]); L.closePath(); L.fillStyle = red ? `rgba(${200 + 55 * front},${40 + 60 * front},90,.62)` : `rgba(${190 + 65 * front},${220 + 35 * front},255,.5)`; L.fill(); L.strokeStyle = 'rgba(255,255,255,.75)'; L.lineWidth = 1; L.stroke(); });
  ctx.imageSmoothingEnabled = false; ctx.drawImage(s.lo, 0, 0, W, H); ctx.imageSmoothingEnabled = true;
  const str = 'GLENZ VECTORS', fs = LAND ? 62 : 58; ctx.font = `${fs}px 'Press Start 2P'`; for (let i = 0; i < str.length; i++) { const x = W / 2 + (i - (str.length - 1) / 2) * fs * 1.12 - fs / 2, y = (LAND ? 1010 : 1730) + Math.sin(t * 6 + i * .5) * 20, k = eOutBack(inv(i * .03, i * .03 + .3, t)); ctx.fillStyle = '#000'; ctx.fillText(str[i], x + 6, y + 6 + (1 - k) * 400); ctx.fillStyle = `hsl(${(i * 26 + t * 240) % 360},100%,68%)`; ctx.fillText(str[i], x, y + (1 - k) * 400); }
}

// ③ 旋转缩放贴图 + 扭转柱
const HEART = ['.RR...RR.', 'RWRR.RRRR', 'RWRRRRRRR', 'RRRRRRRRR', '.RRRRRRR.', '..RRRRR..', '...RRR...', '....R....'];
function roto(ctx, t, s) {
  const { w, h, pal } = s, d = s.id.data, a = Math.sin(t * .9) * 2.2 + t * .5, z = .16 + .11 * Math.sin(t * 2.3 + 1.2), ca = Math.cos(a) * z, sa = Math.sin(a) * z;
  for (let y = 0; y < h; y++) { const wob = Math.sin(y * .05 + t * 4) * 6; for (let x = 0; x < w; x++) {
    const X = x - w / 2 + wob, Y = y - h / 2, u = X * ca - Y * sa + t * 9, v = X * sa + Y * ca - t * 5, iu = Math.floor(u), iv = Math.floor(v), tu = ((iu % 12) + 12) % 12, tv = ((iv % 12) + 12) % 12, ci = Math.floor(iu / 12), cj = Math.floor(iv / 12), o = (y * w + x) * 4, k = tv > 1 && tv < 10 && tu > 1 && tu < 11 ? HEART[tv - 2][tu - 2] : '.', p = pal[((ci * 37 + cj * 61) * 4 + Math.floor(t * 90) & 255)];
    if (k === 'R') { d[o] = 255; d[o + 1] = 50; d[o + 2] = 110; } else if (k === 'W') d[o] = d[o + 1] = d[o + 2] = 255; else { const e = tu === 0 || tv === 0 ? .25 : .62; d[o] = p[0] * e; d[o + 1] = p[1] * e; d[o + 2] = p[2] * e; } d[o + 3] = 255;
  } }
  const put = (cx, amp, ph, C) => { for (let y = 0; y < h; y++) { const an = Math.sin(y * .012 + t * 1.8 + ph) * 3 + t * 2.4, wd = amp * (1 + .18 * Math.sin(y * .02 - t * 3)), ox = cx + Math.sin(y * .017 + t * 2.6 + ph) * 16; for (let q = 0; q < 4; q++) { const x0 = ox + Math.cos(an + q * Math.PI / 2) * wd, x1 = ox + Math.cos(an + (q + 1) * Math.PI / 2) * wd; if (x1 <= x0) continue; const sh = (x1 - x0) / (wd * 1.42); for (let x = Math.ceil(x0); x < x1; x++) { if (x < 0 || x >= w) continue; const u = (x - x0) / (x1 - x0), o = (y * w + x) * 4, e = u < .06 || u > .94 || (((Math.floor(u * 4) + ((y - t * 60) >> 4)) & 1) === 0), c = C[q]; const k = sh * (e ? 1 : .55); d[o] = c[0] * k; d[o + 1] = c[1] * k; d[o + 2] = c[2] * k; } } if (0) break; } };
  const Q = [[255, 210, 60], [80, 230, 255], [255, 110, 200], [150, 255, 110]];
  if (LAND) { put(w * .2, 42, 0, Q); put(w * .8, 42, 2, Q); } else put(w * .5, 58, 0, Q);
  blit(ctx, s);
  const b = Math.exp(-(t % BEAT) / .1), k = eOutBack(inv(.05, .35, t), 2) * (1 + .08 * b); ctx.save(); ctx.translate(W / 2, LAND ? 610 : 1040); ctx.rotate(Math.sin(t * 3) * .06); ctx.scale(k, k); chrome_(ctx, 'ROTOZOOM', 0, 0, LAND ? 250 : 270); ctx.restore();
}

// ④ 像素火 + 点球/圆环变形 + 致意
const PAL_F = v => v < .33 ? [v * 3 * 200, 0, v * 60] : v < .66 ? [200 + (v - .33) * 165, (v - .33) * 3 * 170, 10] : [255, 170 + (v - .66) * 250, (v - .66) * 3 * 230];
function greet(ctx, t, s) {
  const { w, h } = s, d = s.id.data, fh = h * (LAND ? .62 : .5);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const o = (y * w + x) * 4, u = (h - y) / fh; let v = 0; if (u < 1.2) { const n = fbm(x * .035 + Math.sin(y * .05 + t * 3) * .3, y * .028 + t * 3.4, 3) * 1.25 + vnoise(x * .11, y * .07 + t * 7) * .3; v = clamp((n - u * .95) * 1.55); v = Math.floor(v * 14) / 14; } const c = PAL_F(v), bg = 1 - v; d[o] = c[0] + 10 * bg; d[o + 1] = c[1] + 4 * bg; d[o + 2] = c[2] + 34 * bg; d[o + 3] = 255; }
  blit(ctx, s);
  // 点阵：球 ↔ 圆环
  const m = eInOutCubic(inv(.75, 1.2, t)), n = 520, a = t * 1.9, b = .5 + t * 1.1, cx = W / 2, cy = LAND ? 400 : 760, R = LAND ? 270 : 360, D = [];
  for (let i = 0; i < n; i++) { const y0 = 1 - 2 * (i + .5) / n, r0 = Math.sqrt(1 - y0 * y0), p = i * 2.39996; const A = [Math.cos(p) * r0, y0, Math.sin(p) * r0], j = i % 40, q = Math.floor(i / 40) / 13 * TAU, e = j / 40 * TAU, B = [(1 + .42 * Math.cos(q)) * Math.cos(e) * .95, .42 * Math.sin(q) * .95, (1 + .42 * Math.cos(q)) * Math.sin(e) * .95]; let [x, y, z] = A.map((v, k) => lerp(v, B[k], m)); [x, z] = [x * Math.cos(a) - z * Math.sin(a), x * Math.sin(a) + z * Math.cos(a)]; [y, z] = [y * Math.cos(b) - z * Math.sin(b), y * Math.sin(b) + z * Math.cos(b)]; D.push([x, y, z, i]); }
  D.sort((p, q) => q[2] - p[2]); const beat = 1 + .1 * Math.exp(-(t % BEAT) / .1); for (const [x, y, z] of D) { const k = 3.2 / (3.2 + z), X = Math.round((cx + x * R * k * beat) / 4) * 4, Y = Math.round((cy + y * R * k * beat) / 4) * 4, r = (LAND ? 11 : 14) * k, v = clamp(.6 - z * .5); ctx.fillStyle = `rgb(${40 + 60 * v},${90 + 165 * v},${150 + 105 * v})`; ctx.beginPath(); ctx.arc(X, Y, r, 0, TAU); ctx.fill(); ctx.fillStyle = `rgba(255,255,255,${v * .9})`; ctx.fillRect(X - r * .5, Y - r * .5, 4, 4); }
  const k = eOutBack(inv(.15, .5, t), 1.8); chrome_(ctx, 'GREETINGS', W / 2, (LAND ? 920 : 1400) + (1 - k) * 700 - 20 * Math.exp(-(t % BEAT) / .1), LAND ? 270 : 300);
  ctx.font = `${LAND ? 34 : 36}px 'Press Start 2P'`; ctx.textAlign = 'center'; const l = 'SEE YOU AT THE NEXT PARTY'; const parts = LAND ? [l] : ['SEE YOU AT', 'THE NEXT PARTY']; { const e = eOutCubic(inv(.65, .8, t)), bh = LAND ? 70 : 150; ctx.fillStyle = 'rgba(10,4,34,.88)'; ctx.fillRect(0, (LAND ? 983 : 1500) - bh * .5 * e + (LAND ? 0 : 14), W, bh * e); } parts.forEach((q, i) => { const str = q.slice(0, Math.floor(clamp((t - .75 - i * .3) / .5) * q.length)), y = (LAND ? 1000 : 1500) + i * 64; ctx.fillStyle = '#000'; ctx.fillText(str, W / 2 + 4, y + 4); ctx.fillStyle = '#fff'; ctx.fillText(str, W / 2, y); }); ctx.textAlign = 'left';
}
