// C-002 水彩：每块颜色先画出形状，再用噪声推歪边缘、在边上积一圈深色、按纸的凹凸留出颗粒，两种颜料在湿纸上互相渗；
// 颜色从落笔处往外洇开，整幅只用正片叠底。湖边风景 → 清水刷过，罂粟一瓣瓣开 → 拉远，花落进一张手绘地图。
const T1 = 3.75, T2 = 6.4;                                   // 分镜切换：清水刷过、镜头拉远
let NF = null;                                                // 半尺寸的公用噪声场（镜像取值，没有接缝）：大块深浅、细边、纸的凹凸
function noiseFields() {
  const w = W / 2, h = H / 2, a = new Float32Array(w * h), b = new Float32Array(w * h), c = new Float32Array(w * h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x;
    a[i] = fbm(x * .009 + 3, y * .009 + 8, 4); b[i] = fbm(x * .045 + 40, y * .045, 3); c[i] = .6 * vnoise(x * .55, y * .55) + .4 * vnoise(x * 1.3 + 9, y * 1.3);
  }
  NF = { w, h, a, b, c, at(f, x, y) { x = Math.abs(x | 0) % (2 * w); y = Math.abs(y | 0) % (2 * h); if (x >= w) x = 2 * w - 1 - x; if (y >= h) y = 2 * h - 1 - y; return f[y * w + x]; } };
}
// 一块颜色：fn(g) 用整幅坐标画形状；o：c1 c2 两种颜料、box 范围、warp 边缘歪多少、soft 湿画的虚边、k 浓度、rim 边缘积色、from 从哪一点洇开、t0 d 何时落笔、洇多久
function wash(fn, o) {
  const { c1, c2 = c1, box, warp = 26, soft = 0, k = .8, rim = .5, seed = 1, t0 = 0, d = .8, grain = .3 } = o;
  const [X0, Y0, X1, Y1] = box, w = Math.ceil((X1 - X0) / 2), h = Math.ceil((Y1 - Y0) / 2);
  const shape = blur => { const c = mk(w, h), g = c.getContext('2d'); g.filter = blur ? `blur(${blur}px)` : 'none'; const s = mk(w, h), q = s.getContext('2d'); q.scale(.5, .5); q.translate(-X0, -Y0); q.fillStyle = q.strokeStyle = '#000'; fn(q); g.drawImage(s, 0, 0); return g.getImageData(0, 0, w, h).data; };
  const M = shape(soft / 2 || .8), B = shape(9 + soft / 2), a = hex2rgb(c1), b = hex2rgb(c2);
  const out = mk(w, h), g = out.getContext('2d'), id = g.createImageData(w, h), D = id.data, sx = seed * 131, sy = seed * 77;
  const ml = Math.ceil(w / 4), mh = Math.ceil(h / 4), ord = new Float32Array(ml * mh), [fx, fy] = o.from || [(X0 + X1) / 2, (Y0 + Y1) / 2];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const n1 = NF.at(NF.a, x + sx, y + sy) - .5, n2 = NF.at(NF.a, x + sx + 211, y + sy + 97) - .5, f1 = NF.at(NF.b, x + sx, y + sy) - .5, f2 = NF.at(NF.b, x + sx + 77, y + sy + 31) - .5;
    const u = clamp(Math.round(x + n1 * warp * 1.6 + f1 * warp * .8), 0, w - 1), v = clamp(Math.round(y + n2 * warp * 1.6 + f2 * warp * .8), 0, h - 1), j = (v * w + u) * 4 + 3;
    let m = M[j] / 255; if (m < .02) continue;
    if (!soft) m = smooth(.3, .7, m);
    const e = Math.pow(clamp((1 - B[j] / 255) * 1.9), 1.6) * (soft ? .25 : 1), fl = NF.at(NF.a, x + sx + 400, y + sy + 160), mix = smooth(.32, .68, NF.at(NF.a, x * .8 + sx + 90, y * .8 + sy + 300) + f1 * .25);
    const tooth = NF.at(NF.c, x + (X0 >> 1), y + (Y0 >> 1));
    const den = m * k * clamp(.5 + (fl - .5) * 1.1 + e * rim + (tooth - .5) * grain, .06, 1.15), i = (y * w + x) * 4, dk = 1 - e * .22 * rim;
    D[i] = lerp(a[0], b[0], mix) * dk; D[i + 1] = lerp(a[1], b[1], mix) * dk; D[i + 2] = lerp(a[2], b[2], mix) * dk; D[i + 3] = den * 255;
  }
  g.putImageData(id, 0, 0);
  const far = Math.max(...[[X0, Y0], [X1, Y0], [X0, Y1], [X1, Y1]].map(p => Math.hypot(p[0] - fx, p[1] - fy)));
  for (let y = 0; y < mh; y++) for (let x = 0; x < ml; x++) ord[y * ml + x] = Math.hypot(X0 + x * 8 - fx, Y0 + y * 8 - fy) / far * .72 + (NF.at(NF.b, x * 4 + sx, y * 4 + sy) - .3) * .55;
  return { out, X0, Y0, w, h, ord, ml, mh, t0, d, mask: mk(ml, mh), tmp: mk(w, h) };
}
function putWash(g, s, t) {
  const p = inv(s.t0, s.t0 + s.d, t); if (p <= 0) return;
  let src = s.out;
  if (p < 1) {
    const q = s.mask.getContext('2d'), id = q.createImageData(s.ml, s.mh), D = id.data, e = eOutCubic(p) * 1.25;
    for (let i = 0; i < s.ord.length; i++) D[i * 4 + 3] = 255 * smooth(0, .16, e - s.ord[i]);
    q.putImageData(id, 0, 0);
    const u = s.tmp.getContext('2d'); u.globalCompositeOperation = 'copy'; u.drawImage(s.out, 0, 0); u.globalCompositeOperation = 'destination-in'; u.imageSmoothingQuality = 'high'; u.drawImage(s.mask, 0, 0, s.w, s.h); src = s.tmp;
  }
  g.drawImage(src, s.X0, s.Y0, s.w * 2, s.h * 2);
}
const poly = (g, pts) => { g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.closePath(); g.fill(); };
const ridge = (y0, amp, f, sd, yb, cut) => g => { const p = [[-60, yb]]; for (let x = -60; x <= W + 60; x += 12) p.push([x, y0 - amp * Math.pow(fbm(x * f + sd, sd, 4), 1.5) * 2]); p.push([W + 60, yb]); poly(g, p); if (cut) { g.globalCompositeOperation = 'destination-out'; cut(g); } };
const blobs = L => g => { for (const [x, y, rx, ry, a = 0] of L) { g.beginPath(); g.ellipse(x, y, rx, ry, a, 0, TAU); g.fill(); } };
const pencil = (g, pts, p, wd = 2.4, al = .62) => { if (p <= 0) return; g.strokeStyle = `rgba(66,58,56,${al})`; g.lineWidth = wd; g.lineCap = g.lineJoin = 'round'; drawPartial(g, pts, p); };
const petal = (cx, cy, a, len, wid) => g => { g.save(); g.translate(cx, cy); g.rotate(a); g.beginPath(); g.moveTo(0, -len * .1); g.bezierCurveTo(-wid * .5, -len * .25, -wid * .85, -len * .95, -wid * .2, -len); g.bezierCurveTo(-wid * .05, -len * 1.04, wid * .05, -len * .9, wid * .2, -len * .98); g.bezierCurveTo(wid * .85, -len * .92, wid * .5, -len * .2, 0, -len * .1); g.fill(); g.restore(); };
const FULL = [-60, -60, W + 60, H + 60];

function lake() {                                             // 分镜一：湖边
  const L = LAND, hz = L ? 640 : 1010, wt = L ? 790 : 1240, hs = L ? [560, 690] : [250, 1080], bt = L ? [1290, 860] : [700, 1420], S = 1, t = (a, b) => ({ t0: a, d: b });
  const sun = L ? [1440, 250] : [760, 420];
  const cut = g => { const [x, y] = hs; poly(g, [[x - 22, y + 8], [x + 46, y - 74], [x + 114, y - 74], [x + 174, y + 8], [x + 148, y + 8], [x + 148, y + 94], [x + 2, y + 94], [x + 2, y + 8]]); poly(g, [[bt[0] + 14, bt[1] - 166], [bt[0] + 14, bt[1] - 18], [bt[0] + 94, bt[1] - 18]]); };
  const w = [
    wash(g => { const q = g.createLinearGradient(0, 0, 0, hz); q.addColorStop(0, '#000'); q.addColorStop(.75, 'rgba(0,0,0,.35)'); q.addColorStop(1, 'rgba(0,0,0,.05)'); g.fillStyle = q; g.fillRect(-80, -80, W + 160, hz + 80); g.globalCompositeOperation = 'destination-out'; g.fillStyle = 'rgba(0,0,0,.9)'; blobs(L ? [[620, 230, 260, 60], [790, 190, 150, 70], [470, 260, 170, 40], [1650, 420, 220, 46], [sun[0], sun[1], 190, 190]] : [[300, 560, 230, 60], [420, 510, 130, 64], [820, 760, 220, 46], [sun[0], sun[1], 190, 190]])(g); }, { c1: '#3F8FC9', c2: '#6FB2DC', box: [-60, -60, W + 60, hz + 60], soft: 46, k: .95, warp: 60, seed: 2, from: [W * .2, 0], ...t(0, 1.3) }),
    wash(blobs([[sun[0], sun[1], 175, 170]]), { c1: '#F7B94A', c2: '#F39A5C', box: [sun[0] - 340, sun[1] - 340, sun[0] + 340, sun[1] + 340], soft: 60, k: .8, seed: 3, ...t(.25, .9) }),
    wash(blobs([[sun[0], sun[1], 84, 82]]), { c1: '#F08A3C', c2: '#EE6E4A', box: [sun[0] - 150, sun[1] - 150, sun[0] + 150, sun[1] + 150], k: .85, seed: 4, warp: 14, ...t(.5, .6) }),
    wash(ridge(hz - 60, L ? 230 : 300, .0034, 5.2, hz + 40), { c1: '#7F8FCB', c2: '#A79BD2', box: [-60, hz - 460, W + 60, hz + 70], k: .72, seed: 5, from: [W * .75, hz - 200], ...t(.55, .9) }),
    wash(ridge(hz + 10, L ? 130 : 170, .0052, 21, hz + 90, cut), { c1: '#4E8FA0', c2: '#7FB58A', box: [-60, hz - 260, W + 60, hz + 120], k: .8, seed: 6, from: [W * .1, hz], ...t(.8, .9) }),
    wash(ridge(hz + 96, L ? 60 : 90, .004, 9, wt, cut), { c1: '#8DB84A', c2: '#C9BE4E', box: [-60, hz - 40, W + 60, wt + 40], k: .85, seed: 7, from: [W * .5, wt], ...t(1.05, .8) }),
    // 湖水：上沿留一道纸白，往下变深；倒影是竖着抖开的软色
    wash(g => { const q = g.createLinearGradient(0, wt, 0, H); q.addColorStop(0, 'rgba(0,0,0,.35)'); q.addColorStop(1, '#000'); g.fillStyle = q; g.fillRect(-80, wt + 16, W + 160, H); g.globalCompositeOperation = 'destination-out'; const R = mulberry32(5); g.fillStyle = '#000'; for (let i = 0; i < 26; i++) { const x = sun[0] + (R() - .5) * 340, y = wt + 40 + i * (H - wt) / 28; g.beginPath(); g.ellipse(x, y, 40 + R() * 130, 3 + i * .3, 0, 0, TAU); g.fill(); } }, { c1: '#2F7FB8', c2: '#4FA5B8', box: [-60, wt - 20, W + 60, H + 60], k: .95, seed: 8, warp: 20, from: [0, wt], ...t(1.2, 1) }),
    wash(g => { g.fillStyle = 'rgba(0,0,0,.75)'; for (let i = 0; i < 9; i++) blobs([[hs[0] - 60 + i * 34, wt + 60 + (i % 3) * 16, 24, 62 - (i % 4) * 9]])(g); }, { c1: '#3C6F55', c2: '#2F6880', box: [hs[0] - 220, wt - 20, hs[0] + 420, wt + 240], soft: 22, k: .7, seed: 9, ...t(1.6, .7) }),
  ];
  // 树丛、小屋、小船
  const tr = L ? [[330, 668, 74, 92], [405, 690, 52, 66], [790, 690, 60, 78], [860, 704, 46, 56], [1740, 700, 84, 96], [1650, 724, 54, 58]] : [[90, 1060, 86, 108], [530, 1090, 66, 86], [610, 1108, 48, 60], [980, 1100, 90, 110]];
  tr.forEach(([x, y, a, b], i) => w.push(wash(blobs([[x, y, a, b], [x - a * .5, y + b * .3, a * .6, b * .6], [x + a * .5, y + b * .25, a * .6, b * .6]]), { c1: i % 2 ? '#3F8A4E' : '#1F6A52', c2: i % 3 ? '#7DA33C' : '#2C7F86', box: [x - a * 2, y - b * 1.7, x + a * 2, y + b * 1.8], k: .95, rim: .6, seed: 20 + i, warp: 24, from: [x, y + b], ...t(1.35 + i * .07, .55) })));
  const [hx, hy] = hs;
  w.push(wash(g => poly(g, [[hx, hy], [hx + 150, hy], [hx + 150, hy + 96], [hx, hy + 96]]), { c1: '#E9C98F', c2: '#E2A878', box: [hx - 60, hy - 60, hx + 220, hy + 160], k: .8, seed: 31, warp: 8, ...t(1.65, .4) }));
  w.push(wash(g => poly(g, [[hx - 26, hy + 8], [hx + 44, hy - 78], [hx + 116, hy - 78], [hx + 178, hy + 8]]), { c1: '#CF3F34', c2: '#E2703A', box: [hx - 90, hy - 140, hx + 250, hy + 60], k: 1, rim: .6, seed: 32, warp: 8, ...t(1.75, .45) }));
  w.push(wash(g => { poly(g, [[hx + 60, hy + 40], [hx + 92, hy + 40], [hx + 92, hy + 96], [hx + 60, hy + 96]]); poly(g, [[hx + 108, hy + 34], [hx + 132, hy + 34], [hx + 132, hy + 60], [hx + 108, hy + 60]]); }, { c1: '#3D4A73', box: [hx - 10, hy, hx + 170, hy + 120], k: .9, seed: 33, warp: 4, ...t(1.95, .3) }));
  const [bx, by] = bt;
  w.push(wash(g => { g.beginPath(); g.moveTo(bx - 90, by); g.quadraticCurveTo(bx, by + 62, bx + 104, by - 8); g.lineTo(bx + 60, by + 2); g.closePath(); g.fill(); }, { c1: '#8A3B3F', c2: '#5B3A66', box: [bx - 150, by - 50, bx + 160, by + 90], k: 1.05, seed: 34, warp: 8, ...t(1.9, .4) }));
  w.push(wash(g => poly(g, [[bx + 12, by - 170], [bx + 12, by - 18], [bx + 96, by - 18]]), { c1: '#F0A93C', c2: '#E9764A', box: [bx - 50, by - 220, bx + 150, by + 30], k: .9, seed: 35, warp: 8, ...t(2.0, .4) }));
  w.push(wash(blobs([[bx, by + 74, 96, 12], [bx + 26, by + 104, 60, 9], [bx - 6, by + 130, 40, 7]]), { c1: '#6E4A60', c2: '#B8674A', box: [bx - 170, by + 40, bx + 190, by + 170], k: .55, soft: 8, seed: 36, warp: 14, ...t(2.15, .5) }));
  // 近处的芦苇：干笔
  const reeds = [], R = mulberry32(44); for (let i = 0; i < (L ? 26 : 30); i++) { const x = L ? (i < 15 ? R() * 420 : 1660 + R() * 260) : (i < 17 ? R() * 420 : 720 + R() * 360), hgt = (L ? 150 : 260) + R() * (L ? 200 : 300), b = (R() - .5) * 110; reeds.push([[x, H + 20], [x + b * .15, H - hgt * .5], [x + b, H - hgt]]); }
  const line = [[[hx - 30, hy + 14], [hx + 40, hy - 84], [hx + 122, hy - 82], [hx + 186, hy + 10], [hx + 156, hy + 6], [hx + 154, hy + 102], [hx - 6, hy + 100], [hx - 4, hy + 12]], circlePts(sun[0] + 8, sun[1] - 6, 92, 50, .3, TAU + .2, .06, 2), [[bx + 8, by - 182], [bx + 10, by - 6]], [[bx - 96, by - 4], [bx + 4, by + 54], [bx + 110, by - 14], [bx - 96, by - 4]], [[bx + 8, by - 176], [bx + 106, by - 22], [bx + 6, by - 22]]];
  return { w, reeds, line, title: L ? [150, 210] : [110, 270] };
}
function drawLake(g, t, s) {
  g.globalCompositeOperation = 'multiply';
  s.w.forEach(w => putWash(g, w, t));
  s.reeds.forEach((p, i) => { const k = inv(1.7 + i * .02, 2.2 + i * .02, t); if (k > 0) { g.strokeStyle = ['rgba(60,98,60,.8)', 'rgba(118,122,48,.8)', 'rgba(44,84,92,.75)'][i % 3]; const Q = resample(p, 16), n = Math.round(16 * k); g.fillStyle = g.strokeStyle; g.beginPath(); for (let j = 0; j <= n; j++) g.lineTo(Q[j].x - lerp(5, 1, j / 16), Q[j].y); for (let j = n; j >= 0; j--) g.lineTo(Q[j].x + lerp(5, 1, j / 16), Q[j].y); g.fill(); if (i % 3 === 1 && k > .95) { const e = Q[16]; g.fillStyle = 'rgba(134,82,44,.85)'; g.beginPath(); g.ellipse(e.x, e.y, 8, 32, .1, 0, TAU); g.fill(); } } });
  s.line.forEach((l, i) => pencil(g, l, smooth(1.0 + i * .12, 1.9 + i * .12, t)));
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = 'rgba(62,54,58,.92)'; g.font = "92px 'Ma Shan Zheng'"; textReveal(g, '午后 · 湖边', ...s.title, inv(2.15, 2.85, t));
}
function poppy() {                                            // 分镜二：花的特写。时间从分镜开头算
  const L = LAND, w = [], pc = [], add = (cx, cy, r, t0, sd, hue) => {
    [[0, 1.02, 1.0], [2.15, .95, 1.05], [-2.1, .98, 1.0], [1.05, .86, .92], [-1.0, .9, .95]].forEach(([a, l, wd], i) => w.push(wash(petal(cx, cy, a + sd * .3, r * l, r * wd), { c1: hue[i % hue.length], c2: hue[(i + 1) % hue.length], box: [cx - r * 1.35, cy - r * 1.35, cx + r * 1.35, cy + r * 1.35], k: .82, rim: .75, warp: r * .085, seed: sd * 7 + i, from: [cx, cy], t0: t0 + i * .13, d: .75, grain: .35 })));
    w.push(wash(blobs([[cx, cy, r * .2, r * .18], [cx + r * .12, cy - r * .1, r * .1, r * .1]]), { c1: '#1F2148', c2: '#4A1F4E', box: [cx - r * .5, cy - r * .5, cx + r * .5, cy + r * .5], k: 1.15, soft: r * .05, seed: sd * 7 + 6, warp: r * .12, t0: t0 + .75, d: .5 }));
    pc.push({ cx, cy, r, t0: t0 + .95, sd });
  };
  const F = L ? [[1230, 480, 400, .2], [560, 700, 220, .55], [300, 330, 130, .8]] : [[560, 700, 440, .2], [300, 1350, 240, .55], [850, 1330, 150, .8]];
  const stems = L ? [[[1236, 850], [1262, 960], [1200, 1130]], [[566, 890], [596, 990], [560, 1130]], [[300, 446], [250, 700], [330, 1130]]] : [[[575, 1110], [640, 1450], [560, 1980]], [[306, 1560], [350, 1730], [300, 1980]], [[850, 1462], [800, 1680], [870, 1980]]];
  stems.forEach((p, i) => { const xs = p.map(a => a[0]), ys = p.map(a => a[1]); w.push(wash(g => { g.lineWidth = i ? 13 : 20; g.lineCap = 'round'; g.beginPath(); g.moveTo(...p[0]); g.quadraticCurveTo(...p[1], ...p[2]); g.stroke(); }, { c1: '#4E8A3E', c2: '#2F7466', box: [Math.min(...xs) - 60, Math.min(...ys) - 20, Math.max(...xs) + 60, H + 60], k: .95, seed: 60 + i, warp: 8, from: p[0], t0: F[i][3] + .5, d: .7 })); });
  const leaf = (x, y, a, l, wd) => g => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); for (let i = 1; i <= 6; i++) { g.lineTo(l * i / 6 - l * .06, -wd * Math.sin(i / 6.6 * Math.PI) * 1.2); g.lineTo(l * i / 6, -wd * Math.sin(i / 6.6 * Math.PI) * .55); } g.lineTo(l * 1.06, 0); for (let i = 6; i >= 1; i--) { g.lineTo(l * i / 6, wd * Math.sin(i / 6.6 * Math.PI) * .55); g.lineTo(l * i / 6 - l * .06, wd * Math.sin(i / 6.6 * Math.PI) * 1.2); } g.closePath(); g.fill(); g.restore(); };
  const LV = L ? [[1250, 985, -.45, 300, 62], [1235, 1020, 3.5, 290, 58], [570, 1010, -.7, 210, 46], [300, 900, 3.7, 200, 44], [320, 960, -.6, 190, 40]] : [[610, 1500, -.6, 350, 74], [590, 1660, 3.6, 330, 70], [320, 1760, 3.9, 230, 50], [840, 1690, -.8, 220, 46]];
  LV.forEach(([x, y, a, l, wd], i) => w.push(wash(leaf(x, y, a, l, wd), { c1: '#6BA047', c2: i % 2 ? '#2D7C7A' : '#3A7A3C', box: [x - l * 1.2, y - l * 1.2, x + l * 1.2, y + l * 1.2], k: .9, rim: .65, warp: 12, seed: 70 + i, from: [x, y], t0: .8 + i * .1, d: .6 })));
  const hue = [['#E2382E', '#F2703A', '#D42A55'], ['#F08A34', '#E8503A', '#F2B04A'], ['#D93A6A', '#E2503A']];
  F.forEach(([x, y, r, t0], i) => add(x, y, r, t0, i + 3, hue[i]));
  const R = mulberry32(88), sp = []; for (let i = 0; i < 90; i++) { const a = R() * TAU, q = 1.05 + Math.pow(R(), 1.4) * 1.1; const x = F[0][0] + Math.cos(a) * F[0][2] * q, y = F[0][1] + Math.sin(a) * F[0][2] * q, z = [2 + Math.pow(R(), 4) * 20, R()]; if (L ? x > 1540 && y > 890 : x < 440 && y < 380) continue; sp.push([x, y, ...z]); }
  return { w, pc, F, sp, note: L ? [1550, 1000] : [90, 200] };
}
function drawPoppy(g, t, s, note = 1) {
  g.globalCompositeOperation = 'multiply';
  s.w.forEach(w => putWash(g, w, t));
  for (const [x, y, r, k] of s.sp) { const a = inv(.5 + k * .5, .62 + k * .5, t); if (a > 0) { g.fillStyle = k > .6 ? 'rgba(226,80,50,.6)' : 'rgba(214,50,80,.5)'; g.beginPath(); g.ellipse(x, y, r * (.6 + .4 * a), r * (.55 + .4 * a), k * 6, 0, TAU); g.fill(); } }
  for (const f of s.pc) { const n = 26, k = inv(f.t0, f.t0 + .45, t); for (let i = 0; i < n * k; i++) { const a = i / n * TAU, l = f.r * (.26 + .1 * hash2(i, f.sd)), x = f.cx + Math.cos(a) * l, y = f.cy + Math.sin(a) * l; g.strokeStyle = 'rgba(40,26,60,.75)'; g.lineWidth = f.r * .008 + 1; g.beginPath(); g.moveTo(f.cx + Math.cos(a) * f.r * .16, f.cy + Math.sin(a) * f.r * .16); g.lineTo(x, y); g.stroke(); g.fillStyle = 'rgba(36,24,58,.9)'; g.beginPath(); g.ellipse(x, y, f.r * .022 + 1, f.r * .016 + 1, a, 0, TAU); g.fill(); } }
  for (const f of s.pc) for (let i = 0; i < 5; i++) pencil(g, circlePts(f.cx + 6, f.cy - 4, f.r * (.98 - (i % 2) * .08), 14, i * 1.257 + f.sd * .3 - 1.95, i * 1.257 + f.sd * .3 - 1.1, .12, i + f.sd), smooth(1.0 + i * .06, 1.6 + i * .06, t), 2.2, .5);
  g.globalCompositeOperation = 'source-over';
  if (note > 0) { g.globalAlpha = note; g.fillStyle = 'rgba(62,54,58,.92)'; g.font = "76px 'Ma Shan Zheng'"; textReveal(g, '开得正好', ...s.note, inv(1.5, 2.0, t)); g.globalAlpha = 1; }
}
function island() {                                           // 分镜三：手绘地图。罂粟落在 A 点，周围的岛洇出来
  const L = LAND, c = L ? [960, 560] : [540, 1000], A = L ? [1235, 640] : [700, 1010], rx = L ? 720 : 440, ry = L ? 400 : 660;
  const isl = k => g => { g.beginPath(); for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU, r = k * (.86 + .3 * (fbm(Math.cos(a) * 1.4 + 6, Math.sin(a) * 1.4 + 4, 3) - .5) * 2); g.lineTo(c[0] + Math.cos(a) * rx * r, c[1] + Math.sin(a) * ry * r); } g.fill(); };
  const q = (x, y) => [c[0] + x * rx, c[1] + y * ry], [mx, my] = q(-.3, -.42), [lx, ly] = q(-.25, .22), [tx, ty] = q(.42, -.42), [px, py] = q(-.05, .62), t = (a, b) => ({ t0: a, d: b });
  const w = [
    wash(g => { g.fillRect(-90, -90, W + 180, H + 180); g.globalCompositeOperation = 'destination-out'; isl(1.02)(g); }, { c1: '#4FA0C4', c2: '#7CC0CC', box: FULL, k: .8, soft: 0, rim: .9, seed: 81, warp: 30, from: A, ...t(.1, 1.3) }),
    wash(g => { isl(1.13)(g); g.globalCompositeOperation = 'destination-out'; isl(1.02)(g); }, { c1: '#2F84A8', c2: '#58A8B8', box: FULL, k: .45, soft: 10, seed: 82, warp: 30, from: A, ...t(.35, 1.2) }),
    wash(isl(.98), { c1: '#E8D08A', c2: '#D9C77A', box: FULL, k: .62, rim: .7, seed: 83, warp: 26, from: A, ...t(.2, 1.0) }),
    wash(isl(.8), { c1: '#8FBF62', c2: '#C4CC6A', box: FULL, k: .62, soft: 34, seed: 84, warp: 60, from: A, ...t(.4, .9) }),
    wash(blobs([[lx, ly, rx * .2, ry * .13, -.2], [lx + rx * .12, ly + ry * .06, rx * .13, ry * .1, .3]]), { c1: '#3F93C8', c2: '#5CB0C0', box: [lx - rx * .5, ly - ry * .4, lx + rx * .5, ly + ry * .45], k: .95, rim: .8, seed: 85, warp: 20, ...t(.8, .6) }),
  ];
  for (let i = 0; i < 5; i++) { const x = mx + (i - 2) * rx * .13, y = my + (i % 2) * 34, hh = (L ? 120 : 130) * (1 - Math.abs(i - 2) * .14), b = 72; w.push(wash(g => poly(g, [[x - b, y + 40], [x - 10, y - hh], [x + 12, y - hh + 12], [x + b, y + 40]]), { c1: i % 2 ? '#7C86C4' : '#9A86BE', c2: '#5F9AA8', box: [x - b - 60, y - hh - 50, x + b + 60, y + 90], k: .9, rim: .7, seed: 90 + i, warp: 14, ...t(.65 + i * .07, .5) })); }
  const tree = [], R = mulberry32(9); for (let i = 0; i < 16; i++) { const a = R() * TAU, r = Math.sqrt(R()); tree.push([tx + Math.cos(a) * rx * .17 * r, ty + Math.sin(a) * ry * .15 * r]); } tree.sort((a, b) => a[1] - b[1]);
  tree.forEach(([x, y], i) => w.push(wash(blobs([[x, y, 25, 32]]), { c1: '#2F7A50', c2: '#6E9F3E', box: [x - 60, y - 70, x + 60, y + 70], k: .9, rim: .7, seed: 100 + i, warp: 14, ...t(.8 + i * .03, .4) })));
  w.push(wash(g => poly(g, [[px - 34, py], [px, py - 40], [px + 40, py]]), { c1: '#D2453A', c2: '#E2703A', box: [px - 80, py - 80, px + 90, py + 40], k: 1, seed: 120, warp: 6, ...t(1.1, .4) }));
  w.push(wash(g => poly(g, [[px - 24, py], [px + 28, py], [px + 28, py + 38], [px - 24, py + 38]]), { c1: '#E9C98F', c2: '#D9A070', box: [px - 60, py - 30, px + 70, py + 80], k: .9, seed: 121, warp: 5, ...t(1.0, .4) }));
  const route = resample([[px + 20, py + 50], [px + rx * .2, py + 10], q(.2, .42), q(.32, .3), [A[0] - 40, A[1] + 90]].reduce((o, p, i, a) => { if (i === 0 || i === a.length - 1) return o.concat([p]); const n = a[i + 1], b = a[i - 1]; for (let k = 0; k <= 6; k++) { const u = k / 6, s0 = [(b[0] + p[0]) / 2, (b[1] + p[1]) / 2], s1 = [(p[0] + n[0]) / 2, (p[1] + n[1]) / 2]; o.push([(1 - u) ** 2 * s0[0] + 2 * u * (1 - u) * p[0] + u * u * s1[0], (1 - u) ** 2 * s0[1] + 2 * u * (1 - u) * p[1] + u * u * s1[1]]); } return o; }, []), 24);
  return { w, A, route, mx, my, cp: L ? [1720, 870] : [890, 1700], isl: (() => { const p = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * TAU, r = .99 * (.86 + .3 * (fbm(Math.cos(a) * 1.4 + 6, Math.sin(a) * 1.4 + 4, 3) - .5) * 2); p.push([c[0] + Math.cos(a) * rx * r + 6, c[1] + Math.sin(a) * ry * r - 5]); } return p; })(),
    lab: [['蓝山', mx - 60, my + 140], ['湖', lx - 6, ly + 20], ['松林', tx - 60, ty + ry * .15 + 90], ['小屋', px - 150, py + 30], ['花田', A[0] + (L ? 100 : -205), A[1] + (L ? 40 : 20)]], head: L ? [130, 170] : [110, 210] };
}
function drawIsland(g, t, s) {
  g.globalCompositeOperation = 'multiply'; s.w.forEach(w => putWash(g, w, t));
  pencil(g, s.isl, smooth(.7, 1.7, t), 2.6);
  const n = inv(1.2, 1.9, t) * (s.route.length - 1); g.strokeStyle = 'rgba(176,44,40,.9)'; g.lineWidth = 7; g.lineCap = 'round';
  for (let i = 0; i < n; i++) if (i % 2 === 0 && s.route[i + 1]) { g.beginPath(); g.moveTo(s.route[i].x, s.route[i].y); g.lineTo(s.route[i + 1].x, s.route[i + 1].y); g.stroke(); }
  const [x, y] = s.cp, k = smooth(1.2, 1.8, t); pencil(g, circlePts(x, y, 74, 40, 0, TAU, .04, 1), k); pencil(g, [[x, y - 108], [x + 18, y], [x, y + 96], [x - 18, y], [x, y - 108]], k, 3, .8); pencil(g, [[x - 92, y], [x, y - 14], [x + 92, y], [x, y + 14], [x - 92, y]], k);
  g.globalCompositeOperation = 'source-over'; g.fillStyle = 'rgba(52,46,54,.95)';
  g.font = "54px 'Ma Shan Zheng'"; s.lab.forEach(([w, a, b], i) => textReveal(g, w, a, b, inv(1.35 + i * .1, 1.65 + i * .1, t)));
  g.textAlign = 'center'; if (k > .9) g.fillText('北', x, y - 118); g.textAlign = 'left';
  g.font = "104px 'Ma Shan Zheng'"; textReveal(g, '画一张地图', ...s.head, inv(1.75, 2.4, t));
}
scene({
  id: 'C-002', name: '水彩', dur: 9.6, still: 2.95,
  fonts: ["40px 'Ma Shan Zheng'"],
  text: '午后·湖边开得正好蓝山松林小屋花田画一张地图北',
  init() {
    noiseFields();
    const A = lake(), B = poppy(), C = island(), paper = makePaper('#FAF5EA', { seed: 131, blot: 7, grain: 15, fiber: .12 });
    const g = paper.getContext('2d'), id = g.getImageData(0, 0, W / 2, H / 2); for (let i = 0; i < NF.c.length; i++) { const k = (NF.c[i] - .5) * 13; id.data[i * 4] += k; id.data[i * 4 + 1] += k; id.data[i * 4 + 2] += k; } g.putImageData(id, 0, 0);
    const bake = fn => { const c = mk(W, H), q = c.getContext('2d'); fn(q); return c; };
    const Af = bake(g => { drawLake(g, 9, A); }), As = mk(W / 4, H / 4), q = As.getContext('2d'); q.filter = 'blur(9px)'; q.drawImage(Af, 0, 0, W / 4, H / 4);
    const m = mk(W / 8, H / 8);
    return { A, B, C, paper, Af, As, Bf: bake(g => { drawPoppy(g, 9, B, 0); g.globalCompositeOperation = 'destination-in'; const q = g.createLinearGradient(0, H * .86, 0, H); q.addColorStop(0, '#000'); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(0, 0, W, H); }), m, tmp: mk(W, H) };
  },
  draw(ctx, t, s) {
    ctx.drawImage(s.paper, 0, 0, W, H);
    if (t < T1 - .35) { const z = 1 + .035 * t / T1; ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2); drawLake(ctx, t, s.A); ctx.restore(); }
    else if (t < T1 + 1.1) {                                  // 清水刷过：刷过的地方颜色化开、变淡，只剩湿痕
      const p = inv(T1 - .35, T1 + .4, t), mw = s.m.width, mh = s.m.height, q = s.m.getContext('2d'), z = 1 + .035 * t / T1;
      const sweep = (inside) => { const id = q.createImageData(mw, mh); for (let y = 0; y < mh; y++) for (let x = 0; x < mw; x++) { const e = lerp(-.25, 1.3, eInOutCubic(p)) - (LAND ? x / mw + .1 * Math.sin(y / mh * 5) : y / mh + .08 * Math.sin(x / mw * 5)) - (NF.a[(y * 4) * NF.w + x * 4] - .5) * .3, a = smooth(-.03, .05, e); id.data[(y * mw + x) * 4 + 3] = 255 * (inside ? a : 1 - a); } q.putImageData(id, 0, 0); };
      const part = (img, inside, al) => { sweep(inside); const u = s.tmp.getContext('2d'); u.globalCompositeOperation = 'copy'; u.globalAlpha = 1; u.drawImage(img, 0, 0, W, H); u.globalCompositeOperation = 'destination-in'; u.drawImage(s.m, 0, 0, W, H); ctx.globalAlpha = al; ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(s.tmp, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; };
      ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
      if (p < 1) part(s.Af, false, 1);
      const al = .75 * (1 - smooth(T1 + .05, T1 + 1.0, t)); if (al > 0) part(s.As, true, al);
      ctx.restore();
    }
    const [fx, fy] = s.B.F[0];
    if (t >= T1 && t < T2) { const z = lerp(1.06, 1, eOutCubic(inv(T1, T2, t))); ctx.save(); ctx.translate(fx, fy); ctx.scale(z, z); ctx.translate(-fx, -fy); drawPoppy(ctx, t - T1, s.B); ctx.restore(); }
    if (t >= T2) {                                            // 拉远：整张花缩成地图上的一片花田，纸不动，岛从花旁边洇开
      const lt = t - T2, e = eInOutCubic(inv(0, .85, lt)), k = lerp(1, LAND ? .2 : .19, e), [ax, ay] = s.C.A;
      ctx.save(); ctx.globalAlpha = 1; drawIsland(ctx, lt, s.C); ctx.restore();
      ctx.save(); ctx.translate(lerp(fx, ax, e), lerp(fy, ay, e)); ctx.scale(k, k); ctx.translate(-fx, -fy); ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(s.Bf, 0, 0); ctx.restore();
      const na = 1 - inv(0, .2, lt); if (na > 0) { ctx.globalAlpha = na; ctx.fillStyle = 'rgba(62,54,58,.92)'; ctx.font = "76px 'Ma Shan Zheng'"; ctx.fillText('开得正好', ...s.B.note); ctx.globalAlpha = 1; }
    }
  }
});
