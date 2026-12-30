// T-061 好评故事：把产品图里的杯子抠出来当主角，一只杯子连着走过四位顾客说的场景（窗台、抱娃、高铁背包、车里杯架），场景全部用 Canvas 2D 画，原话按动作一句句出现。
(() => {
const B = .4285;                                   // 配乐一拍
const CUT = [0, 9 * B, 16 * B, 24 * B, 31 * B];    // 五个场景的切点，都在拍子上
const PN = .24;                                    // 转场半长
const INK = '#1E2D42', ACC = '#E2572B', MARK = '#FFB84D';
const SANS = "'Noto Sans SC'";
const Q = [
  { l: [['早上六点半灌的开水，', 0], ['晚上十点到家喝，', 1.35], ['还烫嘴。', 6 * B, 1.45, '还烫嘴', 6 * B + .2]] },
  { l: [['抱着娃也能单手按开，', CUT[1] + .08, 1, '单手按开', 11 * B], ['喝完一扣就行。', 12.2 * B, 1.25, '一扣就行', 14 * B]] },
  { l: [['杯子倒着放包里跑了一趟高铁，', CUT[2] + .16], ['书和电脑都是干的，', 18.4 * B, 1, '都是干的', 20 * B], ['一滴没漏。', 20.4 * B, 1.45, '一滴没漏', 21 * B]] },
  { l: [['放车里的杯架刚刚好，', CUT[3] + .14, 1, '刚刚好', 25 * B], ['拐弯不晃，', 26 * B, 1.45, '拐弯不晃', 26.6 * B], ['也不用夹在腿中间了。', 28 * B]] },
];

// ---------- 小工具 ----------
const lg = (c, x0, y0, x1, y1, st) => { const g = c.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, k]) => g.addColorStop(o, k)); return g; };
const rg = (c, x, y, r, st) => { const g = c.createRadialGradient(x, y, 0, x, y, r); st.forEach(([o, k]) => g.addColorStop(o, k)); return g; };
const box = (c, x, y, w, h, r, f) => { rr(c, x, y, w, h, r); c.fillStyle = f; c.fill(); };
const ell = (c, x, y, a, b, f, r = 0) => { c.beginPath(); c.ellipse(x, y, a, b, r, 0, TAU); c.fillStyle = f; c.fill(); };
const line = (c, pts, w, col, cap = 'round') => { c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.lineWidth = w; c.strokeStyle = col; c.lineCap = cap; c.lineJoin = 'round'; c.stroke(); };
const mixc = (a, b, k) => { a = hex2rgb(a); b = hex2rgb(b); return `rgb(${a.map((v, i) => Math.round(lerp(v, b[i], k)))})`; };
const colAt = (keys, h) => { for (let i = 1; i < keys.length; i++) if (h <= keys[i][0]) return mixc(keys[i - 1][1], keys[i][1], inv(keys[i - 1][0], keys[i][0], h)); return keys[keys.length - 1][1]; };
const shadow = (c, x, y, a, b, al) => { c.save(); c.translate(x, y); c.scale(1, b / a); c.fillStyle = rg(c, 0, 0, a, [[0, `rgba(30,24,30,${al})`], [.55, `rgba(30,24,30,${al * .6})`], [1, 'rgba(30,24,30,0)']]); c.fillRect(-a, -a, 2 * a, 2 * a); c.restore(); };
function steam(c, x, y, t, k, s, seed = 1) {       // 热气：一团团往上飘散
  if (k <= .01) return;
  for (let i = 0; i < 26; i++) {
    const life = 1.5, ph = (t / life + hash1(i + seed * 31)) % 1, w = hash1(i * 7 + seed);
    const px = x + (w - .5) * 80 * s + Math.sin(ph * 5 + i + t * 1.2) * 34 * s * ph, py = y - ph * 330 * s, r = (26 + 80 * ph) * s;
    const a = k * .34 * Math.sin(Math.PI * Math.pow(ph, .6));
    c.fillStyle = rg(c, px, py, r, [[0, `rgba(255,252,246,${a})`], [.5, `rgba(255,252,246,${a * .45})`], [1, 'rgba(255,252,246,0)']]);
    c.fillRect(px - r, py - r, r * 2, r * 2);
  }
}

// ---------- 杯子（产品图抠出来的两层：盖顶、杯身） ----------
// 坐标：以产品图里杯子的中心为原点，单位是原图像素；杯高 970，嘴在 -411，底在 +485
function drawCup(c, S, p) {
  c.save(); c.translate(p.x, p.y); c.rotate(p.rot || 0); c.scale(p.s, p.s);
  if (p.lid > .01) {                               // 开盖后露出的杯口
    c.save();
    box(c, -138, -452, 276, 60, 16, lg(c, -138, 0, 138, 0, [[0, '#8d8a86'], [.18, '#f3f0ea'], [.42, '#bdb8b1'], [.7, '#e9e4dc'], [1, '#6f6c69']]));
    box(c, -138, -452, 276, 13, 7, 'rgba(255,255,255,.75)');
    c.fillStyle = 'rgba(20,28,40,.35)'; c.fillRect(-138, -414, 276, 12); c.restore();
  }
  c.drawImage(S.body, -200, -500);
  if (p.press) ell(c, -1, -343, 17, 17, `rgba(60,50,40,${.42 * p.press})`);
  c.save(); c.translate(168, -407); c.rotate((p.lid || 0) * 2.25); c.translate(-168, 407);
  if (p.lid > .01) box(c, -128, -410, 250, 15, 7, '#e8e2d6');
  c.drawImage(S.lid, -200, -500); c.restore();
  if (p.xray > .01) xray(c, p);
  c.restore();
}
function xray(c, p) {                              // 透视：倒着的杯子里水压在盖口，就是不漏
  c.save(); c.globalAlpha = p.xray; rr(c, -142, -232, 284, 676, 40); c.save(); c.clip();
  c.fillStyle = lg(c, -142, 0, 142, 0, [[0, '#dfe9ee'], [.5, '#f8fbfb'], [1, '#cfdde5']]); c.fillRect(-150, -240, 300, 700);
  const lev = 150, wv = (x, k) => lev + p.slosh * x * .55 + Math.sin(x * .03 + p.t * 9 + k) * 9;
  [[0, 'rgba(120,190,222,.75)'], [2, '#4FA6D0']].forEach(([k, f], n) => { c.beginPath(); c.moveTo(-150, -240); for (let x = -150; x <= 150; x += 10) c.lineTo(x, wv(x, k) - n * 14); c.lineTo(150, -240); c.closePath(); c.fillStyle = n ? lg(c, 0, 160, 0, -232, [[0, '#7CC6E4'], [1, '#2F86B8']]) : f; c.fill(); });
  for (let i = 0; i < 9; i++) { const ph = (p.t * .8 + hash1(i + 5)) % 1; ell(c, -110 + 220 * hash1(i * 3), -200 + ph * 300, 7 + 6 * hash1(i), 7 + 6 * hash1(i), 'rgba(255,255,255,.5)'); }
  c.restore(); c.lineWidth = 7; c.strokeStyle = 'rgba(255,255,255,.95)'; rr(c, -142, -232, 284, 676, 40); c.stroke();
  box(c, -150, -262, 300, 22, 11, ACC); c.restore();
}

// ---------- 原话 ----------
function quote(c, i, t) {
  const L = LAND ? { x: 116, y: [150, 262, 160, 128][i], s: [72, 78, 60, 64][i], g: 1.5 } : { x: 74, y: 220, s: 65, g: 1.45 };
  const out = 1 - inv(CUT[i + 1] - PN - .04, CUT[i + 1] - .06, t); if (out <= 0) return; c.globalAlpha = out;
  c.textAlign = 'left'; c.textBaseline = 'alphabetic';
  box(c, L.x, L.y - 40, 10, 40, 5, ACC); c.font = `700 ${LAND ? 40 : 42}px ${SANS}`; c.fillStyle = INK; c.fillText('顾客评价', L.x + 26, L.y - 5);
  let y = L.y + 26; const ls = Q[i].l;
  ls.forEach(([s, t0, k = 1, hl, ht], n) => {
    const z = L.s * k, big = k > 1; y += z * L.g; if (t < t0 - .02 && t0 > 0) return;
    const e = t0 <= 0 ? 1 : eOutCubic(inv(t0, t0 + .3, t));
    c.save(); c.globalAlpha = e * out; c.translate(0, (1 - e) * 26);
    c.font = `${big ? 900 : 700} ${z}px ${SANS}`; const q = n ? '' : '“', x = L.x - (n ? 0 : c.measureText('“').width * (LAND ? .98 : .62));
    const shown = q + s + (n === ls.length - 1 ? '”' : '');
    if (hl) { const h0 = c.measureText(shown.slice(0, shown.indexOf(hl))).width, hw = c.measureText(hl).width, hp = eOutCubic(inv(ht, ht + .35, t)); if (hp > 0) box(c, x + h0 - 6, y - z * .26, (hw + 12) * hp, z * .36, 6, MARK); }
    c.fillStyle = INK; c.fillText(shown, x, y); c.restore();
  });
}

// ---------- 1 窗台：早上灌水到晚上 ----------
const hourAt = t => lerp(6.5, 22, eInOutCubic(inv(2.1 * B, 5.6 * B, t)));
const C1 = LAND ? { x: 1370, y: 592, s: .66 } : { x: 700, y: 1240, s: .82 };
function room(c, t) {
  const h = hourAt(t), N = inv(17.5, 20.5, h);
  const wall = colAt([[6.5, '#F6DCC4'], [10, '#F8EBD8'], [15, '#F8E8CF'], [18, '#F4C79C'], [21, '#E9B57F']], h);
  c.fillStyle = wall; c.fillRect(0, 0, W, H);
  const ty = LAND ? 850 : 1560, wx = LAND ? 1010 : 96, wy = LAND ? 70 : 640, ww = LAND ? 690 : 888, wh = LAND ? 690 : 800;
  // 窗外
  c.save(); rr(c, wx, wy, ww, wh, 26); c.clip();
  const top = colAt([[6.5, '#8FB3D6'], [10, '#6FB4E6'], [15, '#79B8E4'], [18, '#6F7FB4'], [20.5, '#17233F']], h), bot = colAt([[6.5, '#FFC9A0'], [10, '#DDF0F8'], [15, '#EAF3EE'], [18, '#FF9E5E'], [20.5, '#33456E']], h);
  c.fillStyle = lg(c, 0, wy, 0, wy + wh, [[0, top], [.85, bot]]); c.fillRect(wx, wy, ww, wh);
  for (let i = 0; i < 46; i++) ell(c, wx + hash1(i) * ww, wy + hash1(i + 99) * wh * .6, 2.4, 2.4, `rgba(255,255,255,${N * (.5 + .5 * Math.sin(t * 5 + i))})`);
  const sp = (h - 5.4) / 13.4, sx = wx + ww * (.06 + .9 * sp), sy = wy + wh * (.86 - .72 * Math.sin(Math.PI * clamp(sp))); 
  if (sp < 1.1) { c.fillStyle = rg(c, sx, sy, 230, [[0, 'rgba(255,240,200,.85)'], [.3, 'rgba(255,226,170,.35)'], [1, 'rgba(255,226,170,0)']]); c.fillRect(sx - 230, sy - 230, 460, 460); ell(c, sx, sy, 48, 48, '#FFF3CF'); }
  const mp = inv(18.5, 22, h), mx = wx + ww * .82, my = wy + wh * (.62 - .42 * mp); ell(c, mx, my, 44, 44, `rgba(255,244,214,${N})`); ell(c, mx - 18, my - 10, 38, 38, mixc('#6F7FB4', '#1B2846', N) .replace('rgb', 'rgba').replace(')', `,${N})`));
  for (let i = 0; i < 4; i++) { const x = wx + ((hash1(i + 4) * ww + h * 70 + i * 260) % (ww + 300)) - 150, y = wy + 90 + i * 74, a = .75 * (1 - N * .85); [[0, 0, 60], [55, -18, 48], [105, 4, 42]].forEach(([a1, b1, r]) => ell(c, x + a1, y + b1, r, r * .52, `rgba(255,250,244,${a})`)); }
  // 楼
  [[.30, 90, '#B7A8B4', '#24324F', 3], [.20, 74, '#8E8A9C', '#18233A', 8]].forEach(([hh, bw, d, n, sd], li) => { for (let i = 0; i * bw < ww; i++) { const q = wh * (hh * (.55 + .6 * hash1(i + sd))), x = wx + i * bw, y = wy + wh - q; c.fillStyle = mixc(d, n, N); c.fillRect(x, y, bw - 6, q); for (let a = 0; a < 3; a++) for (let b = 0; b < q / 34 - 1; b++) if (hash2(i * 5 + a + li * 40, b) > .45) { c.fillStyle = `rgba(255,209,120,${inv(.35 + .5 * hash2(a + i, b + 9), 1, N) * .95})`; c.fillRect(x + 12 + a * 22, y + 16 + b * 34, 11, 15); } } });
  c.restore();
  // 窗框
  c.strokeStyle = colAt([[6.5, '#FFF7EC'], [18, '#FFF0DC'], [21, '#F7D9B0']], h); c.lineWidth = 24; rr(c, wx, wy, ww, wh, 26); c.stroke();
  c.lineWidth = 12; c.beginPath(); c.moveTo(wx + ww * (LAND ? .2 : .3), wy); c.lineTo(wx + ww * (LAND ? .2 : .3), wy + wh); c.stroke();
  // 吊灯，晚上亮起来
  const lx = LAND ? 1806 : 236, ly = LAND ? 230 : 800, l0 = LAND ? 0 : 640, sw = Math.sin(t * 1.7) * .02;
  c.save(); c.translate(lx, l0); c.rotate(sw); const dl = ly - l0; line(c, [[0, 0], [0, dl]], 5, '#4A3A34');
  if (N > 0) { c.globalCompositeOperation = 'lighter'; c.fillStyle = rg(c, 0, dl + 50, LAND ? 620 : 560, [[0, `rgba(255,184,96,${.3 * N})`], [.35, `rgba(255,170,90,${.12 * N})`], [1, 'rgba(255,160,70,0)']]); c.fillRect(-700, dl - 650, 1400, 1400); c.globalCompositeOperation = 'source-over'; }
  ell(c, 0, dl + 48, 34, 26, mixc('#EDE3D4', '#FFF1C4', N)); c.beginPath(); c.moveTo(-26, dl - 14); c.quadraticCurveTo(-88, dl + 6, -96, dl + 48); c.lineTo(96, dl + 48); c.quadraticCurveTo(88, dl + 6, 26, dl - 14); c.closePath(); c.fillStyle = lg(c, -96, 0, 96, 0, [[0, '#D9643A'], [.4, '#EE8152'], [1, '#B94A26']]); c.fill(); c.restore();
  // 钟
  const K = LAND ? { x: 236, y: 722, r: 114 } : { x: 236, y: 1218, r: 132 }, R = K.r;
  c.save(); c.shadowColor = 'rgba(70,40,20,.3)'; c.shadowBlur = 34; c.shadowOffsetY = 16; ell(c, K.x, K.y, R, R, '#FFF9EF'); c.restore();
  c.lineWidth = R * .1; c.strokeStyle = INK; c.beginPath(); c.arc(K.x, K.y, R, 0, TAU); c.stroke();
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; line(c, [[K.x + Math.sin(a) * R * .72, K.y - Math.cos(a) * R * .72], [K.x + Math.sin(a) * R * (i % 3 ? .8 : .84), K.y - Math.cos(a) * R * (i % 3 ? .8 : .84)]], i % 3 ? 4 : 9, INK); }
  const ha = h / 12 * TAU, ma = h % 1 * TAU; line(c, [[K.x, K.y], [K.x + Math.sin(ha) * R * .44, K.y - Math.cos(ha) * R * .44]], R * .085, INK); line(c, [[K.x, K.y], [K.x + Math.sin(ma) * R * .66, K.y - Math.cos(ma) * R * .66]], R * .05, ACC); ell(c, K.x, K.y, R * .07, R * .07, ACC);
  const mm = Math.round(h * 60 / 10) * 10, dig = `${String(Math.floor(mm / 60)).padStart(2, '0')}:${String(mm % 60).padStart(2, '0')}`;
  // 桌子
  c.fillStyle = lg(c, 0, ty, 0, H, [[0, colAt([[6.5, '#D79A66'], [12, '#DBA370'], [21, '#B87445']], h)], [1, colAt([[6.5, '#B87848'], [12, '#C08253'], [21, '#8A5130']], h)]]); c.fillRect(0, ty, W, H - ty);
  c.fillStyle = 'rgba(255,236,206,.45)'; c.fillRect(0, ty, W, 5);
  for (let i = 0; i < 9; i++) { c.beginPath(); const y = ty + 24 + i * (H - ty) / 9; c.moveTo(0, y); for (let x = 0; x <= W; x += 120) c.lineTo(x, y + (vnoise(x * .004, i * 3.1) - .5) * 26); c.strokeStyle = 'rgba(96,48,22,.16)'; c.lineWidth = 3; c.stroke(); }
  const bs = lerp(-1, 1, sp); c.save(); c.globalAlpha = (1 - N) * .4; c.beginPath(); c.rect(0, ty, W, H - ty); c.clip(); const bx = wx + ww / 2 - bs * 420; c.beginPath(); c.moveTo(bx - 260, ty); c.lineTo(bx + 260, ty); c.lineTo(bx + 340 - bs * 260, H); c.lineTo(bx - 340 - bs * 260, H); c.closePath(); c.fillStyle = '#FFE9C4'; c.fill(); c.restore();
  // 数字时间
  c.textBaseline = 'alphabetic'; c.fillStyle = LAND ? INK : '#FFF6E8'; c.font = `700 ${LAND ? 112 : 104}px 'JetBrains Mono'`; c.textAlign = 'left'; c.fillText(dig, LAND ? 392 : 74, LAND ? 762 : 1732);
  shadow(c, C1.x + bs * -26, C1.y + 478 * C1.s, 300 * C1.s, 46 * C1.s, .5);
}
function kettle(c, t) {                            // 水壶在前景：倒完收走
  const o = eInCubic(inv(1.7 * B, 3 * B, t)), mouth = C1.y - 450 * C1.s, k = LAND ? .95 : 1.15;
  const pour = 1 - inv(1.45 * B, 1.8 * B, t), tilt = lerp(.1, .56, 1 - inv(1.5 * B, 2.3 * B, t)) + Math.sin(t * 7) * .008;
  const tipx = C1.x - 14, tipy = mouth - (LAND ? 74 : 110);
  if (pour > 0) { const w = 15 * pour * k; c.beginPath(); c.moveTo(tipx - w / 2, tipy); c.quadraticCurveTo(tipx + 10, tipy + 10, C1.x + 4 - w * .3, mouth + 12); c.lineTo(C1.x + 4 + w * .6, mouth + 12); c.quadraticCurveTo(tipx + 22, tipy - 6, tipx + w / 2, tipy - 6); c.closePath(); c.fillStyle = 'rgba(226,243,250,.95)'; c.fill(); line(c, [[C1.x + 5, tipy + 20], [C1.x + 5, mouth + 8]], 3, 'rgba(96,160,196,.65)'); 
    for (let i = 0; i < 6; i++) { const ph = (t * 3 + hash1(i)) % 1; ell(c, C1.x + (hash1(i + 3) - .5) * 90 * ph, mouth + 6 - Math.sin(ph * Math.PI) * 26, 4, 4, 'rgba(230,246,252,.9)'); } }
  if (o >= 1) return;
  c.save(); c.translate(tipx - o * 700, tipy - o * 560); c.scale(k, k); c.rotate(tilt); c.translate(-206, 70);
  c.lineCap = 'round'; c.lineWidth = 30; c.strokeStyle = '#B5432A'; c.beginPath(); c.moveTo(70, 44); c.bezierCurveTo(168, 50, 130, -58, 200, -66); c.stroke(); c.lineWidth = 9; c.strokeStyle = 'rgba(255,190,150,.6)'; c.beginPath(); c.moveTo(80, 36); c.bezierCurveTo(160, 40, 128, -62, 196, -72); c.stroke();
  c.lineWidth = 24; c.strokeStyle = '#3B2A26'; c.beginPath(); c.moveTo(-92, -58); c.bezierCurveTo(-210, -86, -204, 74, -104, 62); c.stroke();
  c.beginPath(); c.moveTo(-84, -78); c.quadraticCurveTo(-126, 30, -112, 90); c.quadraticCurveTo(0, 116, 112, 90); c.quadraticCurveTo(126, 30, 84, -78); c.closePath(); c.fillStyle = lg(c, -120, 0, 120, 0, [[0, '#B5432A'], [.3, '#EE7C54'], [.6, '#D65C38'], [1, '#97341F']]); c.fill();
  ell(c, 0, -78, 86, 18, '#C24E30'); ell(c, 0, -84, 70, 14, '#E87650'); ell(c, 0, -104, 16, 15, '#3B2A26'); c.restore();
}

// ---------- 2 抱娃：单手按开 ----------
const G2 = LAND ? { s: 1, x: 0, y: 0 } : { s: 1.24, x: 0, y: 0 };
G2.x = LAND ? 0 : 800 - 1500 * G2.s; G2.y = LAND ? 0 : 1275 - 640 * G2.s;
const sway = t => Math.sin((t - CUT[1]) * 2.6) * 9;
const sipK = t => eInOutCubic(inv(11.55 * B, 12.4 * B, t)) * (1 - eInOutCubic(inv(13.05 * B, 13.8 * B, t)));
function cup2(t) { const k = sipK(t); return { x: lerp(1500, 1392, k) + sway(t), y: lerp(640, 538, k) - Math.sin(k * Math.PI) * 20, rot: lerp(.05, -1.0, k), s: .5 }; }
const inCup = (p, u, v) => { const a = Math.cos(p.rot), b = Math.sin(p.rot); return [p.x + (u * a - v * b) * p.s, p.y + (u * b + v * a) * p.s]; };
const SKIN = '#F3BE9C', SKIN2 = '#E3A17C', KNIT = '#E77B5B', KNIT2 = '#CE6244';
function nursery(c, t) {
  c.fillStyle = lg(c, 0, 0, 0, H, [[0, '#F9E4AE'], [1, '#F3CF86']]); c.fillRect(0, 0, W, H);
  c.save(); c.translate(G2.x, G2.y); c.scale(G2.s, G2.s);
  ell(c, 1270, 560, 480, 480, 'rgba(255,244,212,.75)');
  // 地板和小床
  c.fillStyle = '#E3B06C'; c.fillRect(-900, 960, 3600, 900); c.fillStyle = 'rgba(255,240,205,.5)'; c.fillRect(-900, 960, 3600, 6);
  const cx = LAND ? 90 : 1240; c.save(); c.translate(cx, LAND ? 0 : 60); shadow(c, 330, 1034, 420, 30, .28);
  box(c, 26, 786, 610, 150, 30, '#FFF6E6'); c.fillStyle = '#8DB6D3'; rr(c, 230, 770, 406, 170, 34); c.fill(); for (let i = 0; i < 5; i++) ell(c, 280 + i * 78, 820 + (i % 2) * 46, 9, 9, '#FFF6E6');
  c.save(); c.translate(120, 770); c.rotate(Math.sin(t * 2.6) * .03); [[-44, -62], [44, -62]].forEach(([x, y]) => { ell(c, x, y, 24, 24, '#A8703F'); ell(c, x, y, 12, 12, '#E8BE8C'); }); ell(c, 0, -14, 66, 62, '#B97F4B'); ell(c, 0, 6, 30, 23, '#F0D3AA'); ell(c, 0, -4, 9, 7, '#4A2F2A'); ell(c, -25, -22, 6, 7, '#4A2F2A'); ell(c, 25, -22, 6, 7, '#4A2F2A'); c.restore();
  for (let i = 0; i < 9; i++) box(c, 40 + i * 71, 800, 17, 180, 8, '#D08A4C'); box(c, 0, 776, 660, 28, 14, '#DE9B5C'); box(c, 0, 962, 660, 30, 14, '#C67F42'); [6, 624].forEach(x => box(c, x, 730, 30, 306, 14, '#DE9B5C')); c.restore();
  // 床铃
  const mx = LAND ? 1690 : 1540, my = LAND ? -40 : 60; line(c, [[mx, my - 300], [mx, my + 100]], 5, '#B88B4A'); 
  const tw = Math.sin(t * 1.4); line(c, [[mx - 130 * Math.cos(tw * .5), my + 100], [mx + 130 * Math.cos(tw * .5), my + 100]], 9, '#B88B4A');
  [[-1, '#5E8FB8'], [0, ACC], [1, '#6FA58A']].forEach(([k, f], i) => { const x = mx + 130 * k * Math.cos(tw * .5), l = 80 + (i % 2) * 60, a = Math.sin(t * 2.3 + i) * .14; c.save(); c.translate(x, my + 100); c.rotate(a); line(c, [[0, 0], [0, l]], 3, '#B88B4A'); c.translate(0, l + 24); c.fillStyle = f; c.beginPath(); if (i === 1) c.arc(0, 0, 27, 0, TAU); else for (let q = 0; q < 10; q++) { const r = q % 2 ? 15 : 33; c.lineTo(Math.sin(q * TAU / 10) * r, -Math.cos(q * TAU / 10) * r); } c.closePath(); c.fill(); c.restore(); });
  // 妈妈
  const sx = sway(t), k = sipK(t), nod = k * .07 + Math.sin(t * 2.6) * .012, blink = 1;
  c.save(); c.translate(sx, 0);
  c.save(); c.translate(1140, 470); c.rotate(nod); c.translate(-1140, -470);
  ell(c, 1118, 120, 66, 62, '#4A2F2A'); ell(c, 1128, 292, 158, 172, '#4A2F2A'); c.restore();
  c.beginPath(); c.moveTo(930, 1500); c.bezierCurveTo(900, 900, 900, 560, 1060, 522); c.lineTo(1215, 522); c.bezierCurveTo(1370, 555, 1372, 900, 1350, 1500); c.closePath(); c.fillStyle = lg(c, 900, 0, 1370, 0, [[0, KNIT], [.6, KNIT], [1, KNIT2]]); c.fill();
  c.strokeStyle = 'rgba(160,62,36,.22)'; c.lineWidth = 4; for (let i = 0; i < 13; i++) { c.beginPath(); c.moveTo(945 + i * 33, 600); c.quadraticCurveTo(938 + i * 34, 900, 950 + i * 32, 1500); c.stroke(); }
  c.beginPath(); c.moveTo(1086, 420); c.lineTo(1192, 420); c.lineTo(1202, 530); c.quadraticCurveTo(1140, 590, 1076, 530); c.closePath(); c.fillStyle = SKIN2; c.fill();
  c.lineWidth = 24; c.strokeStyle = KNIT2; c.lineCap = 'round'; c.beginPath(); c.moveTo(1066, 526); c.quadraticCurveTo(1140, 600, 1212, 526); c.stroke();
  c.save(); c.translate(1140, 470); c.rotate(nod); c.translate(-1140, -470);
  ell(c, 1140, 320, 122, 138, SKIN); ell(c, 1266, 330, 20, 28, SKIN2);
  c.beginPath(); c.moveTo(1008, 330); c.bezierCurveTo(1010, 150, 1180, 130, 1262, 236); c.bezierCurveTo(1276, 268, 1272, 300, 1266, 322); c.bezierCurveTo(1240, 250, 1190, 230, 1150, 228); c.bezierCurveTo(1080, 240, 1034, 270, 1008, 330); c.closePath(); c.fillStyle = '#4A2F2A'; c.fill();
  c.lineWidth = 7; c.strokeStyle = '#3A2723'; [[1096, 330], [1192, 330]].forEach(([x, y]) => { c.beginPath(); c.arc(x, y - 6, 19, .2 * Math.PI, .8 * Math.PI); c.stroke(); });
  ell(c, 1072, 372, 25, 16, 'rgba(232,110,84,.4)'); ell(c, 1216, 372, 25, 16, 'rgba(232,110,84,.4)');
  c.lineWidth = 6; c.strokeStyle = '#D08B68'; c.beginPath(); c.moveTo(1144, 340); c.quadraticCurveTo(1156, 364, 1140, 368); c.stroke();
  c.lineWidth = 7; c.strokeStyle = '#B4492F'; c.beginPath(); c.arc(1146, 386, 24, .15 * Math.PI, .85 * Math.PI); c.stroke(); c.restore();
  line(c, [[966, 640], [892, 900]], 112, KNIT2); line(c, [[966, 640], [890, 900]], 104, KNIT);
  // 娃
  c.save(); c.translate(985, 640); c.rotate(Math.sin(t * 2.6 + .5) * .02); c.translate(-985, -640);
  c.save(); c.translate(1040, 790); c.rotate(-.34); ell(c, 0, 0, 128, 212, '#FFF6E6'); c.strokeStyle = '#EBD9BC'; c.lineWidth = 6; [-40, 20, 80].forEach(y => { c.beginPath(); c.moveTo(-108, y - 50); c.quadraticCurveTo(0, y + 30, 112, y - 40); c.stroke(); }); [[-50, -80], [40, -110], [0, 20], [-60, 100], [60, 60]].forEach(([x, y]) => ell(c, x, y, 9, 9, '#8DB6D3')); c.restore();
  ell(c, 968, 596, 90, 86, '#F9CDB0'); ell(c, 884, 606, 16, 20, '#EDB593');
  c.beginPath(); c.moveTo(884, 580); c.bezierCurveTo(890, 490, 1040, 480, 1056, 580); c.bezierCurveTo(1010, 548, 930, 546, 884, 580); c.closePath(); c.fillStyle = '#6A4538'; c.fill(); line(c, [[968, 514], [976, 490], [992, 496]], 8, '#6A4538');
  c.lineWidth = 6; c.strokeStyle = '#4A2F2A'; [936, 1002].forEach(x => { c.beginPath(); c.arc(x, 600, 14, .15 * Math.PI, .85 * Math.PI); c.stroke(); });
  ell(c, 922, 632, 17, 12, 'rgba(236,112,92,.42)'); ell(c, 1018, 632, 17, 12, 'rgba(236,112,92,.42)'); ell(c, 970, 640, 9, 6 + 3 * Math.sin(t * 3), '#C4604A');
  line(c, [[1050, 690], [1078, 660]], 38, '#F9CDB0'); c.restore();
  // 抱娃的胳膊
  line(c, [[892, 905], [1010, 948]], 108, KNIT); line(c, [[1010, 948], [1080, 934]], 100, KNIT2); line(c, [[1100, 930], [1150, 918]], 74, SKIN);
  [0, 1, 2, 3].forEach(i => line(c, [[1140, 896 + i * 20], [1186, 884 + i * 20]], 19, SKIN)); line(c, [[1150, 906], [1184, 896]], 2, SKIN2);
  c.restore();
  // 拿杯子的胳膊和手掌（在杯子后面）
  const p = cup2(t), wr = inCup(p, -205, 60), sh = [1312 + sx, 650], dx = wr[0] - sh[0], dy = wr[1] - sh[1], D = Math.min(Math.hypot(dx, dy), 455), a = Math.atan2(dy, dx), l1 = 230, l2 = 230, A = Math.acos(clamp(D / (l1 + l2), -1, 1));
  const el = [sh[0] + Math.cos(a + A) * l1, sh[1] + Math.sin(a + A) * l1];
  line(c, [sh, el], 116, KNIT2); line(c, [el, [lerp(el[0], wr[0], .8), lerp(el[1], wr[1], .8)]], 100, KNIT); line(c, [[lerp(el[0], wr[0], .8), lerp(el[1], wr[1], .8)], [lerp(el[0], wr[0], .84), lerp(el[1], wr[1], .84)]], 108, KNIT2); line(c, [[lerp(el[0], wr[0], .92), lerp(el[1], wr[1], .92)], wr], 66, SKIN);
  c.translate(p.x, p.y); c.rotate(p.rot); c.scale(.5, .5); ell(c, -150, 0, 88, 150, SKIN, .12);
  if (!holding(t)) {                               // 没拿着杯子时是张开的手
    [[-60, 26], [-20, 70], [26, 84], [72, 60]].forEach(([y, l]) => { line(c, [[-120, y + 4], [-40 + l, y - 20]], 50, SKIN2); line(c, [[-120, y], [-40 + l, y - 24]], 43, SKIN); });
    line(c, [[-180, -60], [-130, -170], [-96, -214]], 54, SKIN);
  }
  c.restore();
}
const holding = t => t > CUT[1] + PN - .07 && t < CUT[2] - .28;
const pressK = t => smooth(10.4 * B, 10.95 * B, t) * (1 - smooth(11.3 * B, 11.9 * B, t));
function hand2(c, t) {                             // 手指、拇指在杯子前面
  if (!holding(t)) return;
  const p = cup2(t), g = pressK(t); c.save(); c.translate(G2.x, G2.y); c.scale(G2.s, G2.s); c.translate(p.x, p.y); c.rotate(p.rot); c.scale(.5, .5);
  [-96, -36, 24, 82].forEach((y, i) => { line(c, [[196, y + 6], [134 + i * 5, y]], 52, SKIN2); line(c, [[196, y + 3], [136 + i * 5, y - 2]], 45, SKIN); });
  const tip = [lerp(-78, -24, g), lerp(-246, -334, g)], md = [lerp(-150, -116, g), lerp(-180, -236, g)];
  c.lineCap = 'round'; [[66, SKIN2, 5], [58, SKIN, 0]].forEach(([w, f, o]) => { c.beginPath(); c.moveTo(-196, -40 + o); c.quadraticCurveTo(md[0] - 20, md[1] + o, tip[0], tip[1] + o); c.lineWidth = w; c.strokeStyle = f; c.stroke(); });
  ell(c, -196, -36, 40, 46, SKIN);
  c.save(); c.translate(tip[0] + 4, tip[1] - 4); c.rotate(.9); ell(c, 0, -8, 15, 19, '#FBE0D0'); c.restore();
  const r = inv(11 * B, 11.9 * B, t); if (r > 0 && r < 1) { c.globalAlpha = 1 - r; for (let i = 0; i < 9; i++) { const a = -Math.PI * (.1 + .8 * i / 8), q = 190 + 120 * eOutCubic(r); line(c, [[Math.cos(a) * q, -470 + Math.sin(a) * q * .7], [Math.cos(a) * (q + 60), -470 + Math.sin(a) * (q + 60) * .7]], 13, ACC); } c.globalAlpha = 1; }
  c.restore();
}

// ---------- 3 高铁：倒着放包里 ----------
const G3 = LAND ? { x: 1490, y: 662, s: 1 } : { x: 716, y: 1330, s: 1.22 };
const bump = t => { const k = inv(17 * B, 18 * B, t); return [Math.sin(t * 23) * 2.6 * k, -Math.abs(Math.sin(t * Math.PI / B)) * 9 * k]; };
function train(c, t) {
  c.fillStyle = lg(c, 0, 0, 0, H, [[0, '#F4F1E8'], [.6, '#E3E7E2'], [1, '#CBD5D3']]); c.fillRect(0, 0, W, H);
  const wy = LAND ? 580 : 670, wh = LAND ? 300 : 500, v = (t - 6) * 1;
  const win = (x, w) => { c.save(); rr(c, x, wy, w, wh, 54); c.clip(); c.fillStyle = lg(c, 0, wy, 0, wy + wh, [[0, '#8CC8EA'], [.7, '#E2F2EE']]); c.fillRect(x, wy, w, wh);
    [[.56, 120, '#A9CDBB', 260, 1], [.7, 80, '#7DB48C', 700, 2], [.84, 50, '#559A68', 1700, 3]].forEach(([b, am, f, sp, sd]) => { c.beginPath(); c.moveTo(x, wy + wh); for (let q = 0; q <= w + 30; q += 30) c.lineTo(x + q, wy + wh * b - am * vnoise((x + q + v * sp) * .0042, sd * 9) + 30); c.lineTo(x + w + 30, wy + wh); c.fillStyle = f; c.fill(); });
    for (let i = 0; i < 9; i++) { const px = ((i * 420 - v * 3400) % 3780 + 3780) % 3780 - 300; c.fillStyle = 'rgba(52,84,88,.6)'; c.fillRect(px, wy, 15, wh); c.fillRect(px - 60, wy + 60, 135, 8); }
    for (let i = 0; i < 7; i++) { const y = wy + 30 + hash1(i) * wh * .9, px = W + 400 - ((v * 4200 + i * 900) % (W + 1300)); c.fillStyle = 'rgba(255,255,255,.5)'; c.fillRect(px, y, 340, 4); }
    c.restore(); c.lineWidth = 20; c.strokeStyle = '#FFFFFF'; rr(c, x, wy, w, wh, 54); c.stroke(); c.lineWidth = 4; c.strokeStyle = 'rgba(60,90,95,.25)'; rr(c, x - 12, wy - 12, w + 24, wh + 24, 64); c.stroke(); };
  if (LAND) { win(-120, 1010); win(1010, 1100); } else { win(70, 940); }
  // 座椅
  const sy = LAND ? 920 : 1690; c.fillStyle = '#26595E'; if (!LAND) { box(c, -40, 1190, W + 80, 600, 70, lg(c, 0, 1190, 0, 1790, [[0, '#3C8086'], [1, '#2A6268']])); line(c, [[W / 2, 1200], [W / 2, 1700]], 5, 'rgba(10,50,54,.35)'); } else { box(c, 930, 640, 1100, 420, 60, lg(c, 0, 640, 0, 1000, [[0, '#3C8086'], [1, '#2A6268']])); }
  box(c, LAND ? 880 : -40, sy, W + 80, 400, 50, lg(c, 0, sy, 0, sy + 200, [[0, '#4A969B'], [.25, '#357379'], [1, '#22535A']]));
  if (LAND) box(c, -40, 1010, 900, 200, 20, '#A9BAB9');
  const [bx, by] = bump(t); c.save(); c.translate(G3.x + bx, G3.y + by); c.scale(G3.s, G3.s);
  shadow(c, -140, 352, 440, 46, .5);
  // 包的后片和提手
  c.lineWidth = 24; c.strokeStyle = '#7A4526'; c.beginPath(); c.moveTo(-230, -330); c.bezierCurveTo(-220, -440, -60, -440, -50, -330); c.stroke();
  box(c, -470, -350, 660, 690, 90, lg(c, 0, -350, 0, 340, [[0, '#8E5F1C'], [.4, '#B78338'], [1, '#CB9A50']]));
  line(c, [[-420, 60], [120, 60]], 4, 'rgba(110,68,20,.5)');
  // 电脑、书：弹出来给人看是干的
  const e = eOutBack(inv(19.6 * B, 20.7 * B, t), 1.2) * (1 - eInCubic(inv(23.2 * B, 24 * B, t))), up = LAND ? 285 : 300;
  c.save(); c.translate(-330, 40 - e * up); c.rotate(-.05 * e); box(c, -112, -300, 260, 440, 20, lg(c, -112, -300, 150, 140, [[0, '#EDF0F2'], [.5, '#C9D0D5'], [1, '#AEB8BF']])); ell(c, 18, -90, 22, 22, 'rgba(120,132,142,.6)');
  const gl = inv(20.4 * B, 22 * B, t); c.save(); rr(c, -112, -300, 260, 440, 20); c.clip(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); const q = lerp(-420, 420, gl); c.moveTo(q, -300); c.lineTo(q + 70, -300); c.lineTo(q - 90, 140); c.lineTo(q - 160, 140); c.fill(); c.restore(); c.restore();
  const bk = LAND ? up + 10 : up + 5; c.save(); c.translate(-66 + e * 78, 10 - e * bk); c.rotate(.07 * e);
  box(c, -86, -250, 190, 350, 10, '#B93E2C'); box(c, -74, -238, 178, 326, 6, '#FBF3E2'); 
  for (let i = 0; i < 5; i++) { const f = e > .5 ? (t * 2.1 + i * .2) % 1 : 0, w = 176 * Math.cos(f * Math.PI); if (e > .5) { c.beginPath(); c.moveTo(-74, -236); c.quadraticCurveTo(-74 + w * .5, -236 - 60 * Math.sin(f * Math.PI), -74 + w, -226 - 26 * Math.sin(f * Math.PI)); c.lineTo(-74 + w, 90 - 26 * Math.sin(f * Math.PI)); c.quadraticCurveTo(-74 + w * .5, 80 - 60 * Math.sin(f * Math.PI), -74, 88); c.closePath(); c.fillStyle = w < 0 ? '#F0E2C6' : '#FFF9EC'; c.fill(); c.strokeStyle = 'rgba(150,120,80,.35)'; c.lineWidth = 2; c.stroke(); } }
  if (e <= .5) { box(c, -86, -250, 190, 350, 10, '#C9482F'); box(c, -60, -210, 138, 60, 6, '#F6E3C0'); } c.restore();
  // 一直留在包里的小本子和笔袋
  box(c, -404, 100, 176, 190, 12, '#3F8A72'); box(c, -404, 100, 26, 190, 10, '#2F6E5A'); box(c, -352, 134, 96, 34, 6, '#F6EFDC'); box(c, -214, 206, 92, 84, 22, '#D9654A'); line(c, [[-200, 228], [-136, 228]], 5, '#FFE2C8');
  c.restore();
}
let BAG;
function bagFront(c, t) {
  const [bx, by] = bump(t), k = 1.3; BAG = BAG || mk(700 * k, 760 * k); const g = BAG.getContext('2d'); g.setTransform(1, 0, 0, 1, 0, 0); g.clearRect(0, 0, BAG.width, BAG.height); g.setTransform(k, 0, 0, k, 490 * k, 390 * k);
  g.beginPath(); g.moveTo(-474, -318); g.quadraticCurveTo(-140, -284, 194, -318); g.lineTo(200, 270); g.quadraticCurveTo(200, 350, 110, 350); g.lineTo(-390, 350); g.quadraticCurveTo(-480, 350, -480, 270); g.closePath(); g.fillStyle = lg(g, -480, 0, 200, 0, [[0, '#D9942A'], [.35, '#F0B248'], [.75, '#E5A238'], [1, '#B97A1E']]); g.fill();
  g.strokeStyle = 'rgba(255,240,205,.8)'; g.lineWidth = 4; g.setLineDash([16, 12]); g.beginPath(); g.moveTo(-456, -284); g.quadraticCurveTo(-140, -250, 176, -284); g.stroke();
  const o = eOutBack(inv(17.7 * B, 18.8 * B, t), 1.1) * (1 - eInCubic(inv(23.2 * B, 23.8 * B, t)));
  // 前袋
  g.beginPath(); rr(g, -420, 30, 560, 270, 40); g.stroke(); g.setLineDash([]); box(g, -170, 40, 60, 80, 12, '#7A4526'); 
  if (o > .01) { g.save(); g.translate(-140, 14); g.scale(o, o); g.globalCompositeOperation = 'destination-out'; rr(g, -292, -262, 584, 560, 90); g.fill(); g.globalCompositeOperation = 'source-over'; g.lineWidth = 12; g.strokeStyle = '#FFF4DC'; rr(g, -292, -262, 584, 560, 90); g.stroke(); g.restore(); }
  c.save(); c.translate(G3.x + bx, G3.y + by); c.scale(G3.s, G3.s); c.drawImage(BAG, -490, -390, 700, 760); c.restore();
}

// ---------- 4 车里：杯架 ----------
const C4 = LAND ? { x: 1370, y: 690, s: .66 } : { x: 706, y: 1262, s: .82 };
const turn = t => keyAt([[25.4 * B, 0], [26.6 * B, 1], [27.6 * B, 1], [29 * B, -1], [30.2 * B, -1], [31.2 * B, -.2]], t);
function car(c, t) {
  const k = turn(t), hz = LAND ? 570 : 830, ds = LAND ? 730 : 1130, vx = W / 2 + (LAND ? 60 : 0), run = (t - 9) * 1;
  c.save(); c.translate(W / 2, hz); c.rotate(k * .055); c.translate(-W / 2, -hz);
  c.fillStyle = lg(c, 0, -200, 0, hz, [[0, '#9CD0EA'], [.6, '#CFE8EE'], [1, '#FFE9C9']]); c.fillRect(-300, -300, W + 600, hz + 310);
  const pan = k * 260 + run * 10; for (let i = 0; i < 5; i++) { const x = ((i * 520 - pan * .8) % 2600 + 2600) % 2600 - 340, y = hz * (.72 + .1 * hash1(i)); [[0, 0, 74], [70, -20, 56], [130, 6, 46]].forEach(([a, b, r]) => ell(c, x + a, y + b, r, r * .4, 'rgba(255,255,255,.75)')); }
  [[70, '#A8CBB4', .5, 4], [36, '#7FB287', 1, 7]].forEach(([am, f, sp, sd]) => { c.beginPath(); c.moveTo(-300, hz + 10); for (let x = -300; x <= W + 300; x += 30) c.lineTo(x, hz + 6 - am * (.3 + vnoise((x + pan * 2 * sp) * .005, sd))); c.lineTo(W + 300, hz + 10); c.fillStyle = f; c.fill(); });
  c.fillStyle = lg(c, 0, hz, 0, H, [[0, '#8FBF7F'], [.5, '#6AA563']]); c.fillRect(-300, hz, W + 600, H - hz);
  const cx = p => vx + k * 760 * Math.pow(1 - p, 2.2) * (LAND ? 1 : .8), yy = p => hz + p * (ds + 220 - hz), hw = p => 14 + p * (LAND ? 860 : 620);
  const strip = (f, a, b, p0 = 0, p1 = 1) => { c.beginPath(); for (let i = 0; i <= 24; i++) { const p = lerp(p0, p1, i / 24); c.lineTo(cx(p) + hw(p) * a, yy(p)); } for (let i = 24; i >= 0; i--) { const p = lerp(p0, p1, i / 24); c.lineTo(cx(p) + hw(p) * b, yy(p)); } c.closePath(); c.fillStyle = f; c.fill(); };
  strip('#5B6470', -1, 1); strip('#F6F2E6', -.95, -.91); strip('#F6F2E6', .91, .95);
  for (let i = 0; i < 9; i++) { const z = ((i - run * 5.2) % 9 + 9) % 9, p0 = 1 / (1 + z * .9), p1 = 1 / (1 + (z + .45) * .9); strip('#FFD873', -.02, .02, p1 * p1, p0 * p0); }
  const tr = []; for (let i = 0; i < 12; i++) { const z = ((i - run * 5.2) % 12 + 12) % 12, p = Math.pow(1 / (1 + z * .9), 2); tr.push([p, i]); } tr.sort((a, b) => a[0] - b[0]).forEach(([p, i]) => { const sd = i % 2 ? 1 : -1, x = cx(p) + sd * (hw(p) * 1.25 + 20), y = yy(p), s = p * 1.5 + .05; if (LAND && sd < 0 && p > .12) return; if (!LAND && p > .3) return; c.fillStyle = '#7A5236'; c.fillRect(x - 12 * s, y - 120 * s, 24 * s, 124 * s); ell(c, x, y - 190 * s, 92 * s, 118 * s, i % 3 ? '#4E8F58' : '#5FA266'); ell(c, x - 24 * s, y - 220 * s, 46 * s, 56 * s, 'rgba(255,255,255,.14)'); });
  c.restore();
  // 车顶、立柱、后视镜
  const f = '#2B3541'; c.fillStyle = f; c.beginPath(); c.moveTo(0, 0); c.lineTo(W, 0); c.lineTo(W, LAND ? 26 : 70); c.quadraticCurveTo(W / 2, LAND ? 8 : 40, 0, LAND ? 26 : 70); c.fill();
  c.beginPath(); c.moveTo(W, 0); c.lineTo(W, ds + 60); c.lineTo(W - (LAND ? 20 : 8), ds + 60); c.quadraticCurveTo(W - (LAND ? 70 : 20), 200, W - (LAND ? 200 : 70), 0); c.fill();
  const rx = LAND ? 1370 : 800, ry = LAND ? 84 : 640; if (LAND) { line(c, [[rx, 0], [rx, 60]], 16, f); box(c, rx - 170, ry - 38, 340, 84, 34, f); box(c, rx - 156, ry - 26, 312, 60, 26, lg(c, 0, ry - 26, 0, ry + 40, [[0, '#BFDDE6'], [1, '#7F98A2']])); }
  { c.save(); if (LAND) c.translate(rx - 110, ry + 44); else { c.translate(972, 40); c.scale(1.1, 1.1); } c.rotate(-k * (LAND ? .62 : .42) + Math.sin(t * 9) * .06); line(c, [[0, 0], [0, 96]], 5, '#7A2E22'); box(c, -26, 94, 52, 60, 14, ACC); ell(c, 0, 124, 12, 12, '#FFD98E'); [-10, 0, 10].forEach(x => line(c, [[x, 154], [x * 1.3, 206]], 5, ACC)); c.restore(); }
  // 仪表台
  c.beginPath(); c.moveTo(0, ds - 40); c.bezierCurveTo(W * .25, ds - (LAND ? 90 : 80), W * .5, ds - 10, W, ds - 26); c.lineTo(W, H); c.lineTo(0, H); c.closePath(); c.fillStyle = lg(c, 0, ds - 80, 0, H, [[0, '#51616F'], [.12, '#3A4754'], [1, '#222B35']]); c.fill();
  line(c, [[W * (LAND ? .47 : .56), ds + (LAND ? 62 : 74)], [W - 40, ds + (LAND ? 62 : 74)]], 3, 'rgba(255,205,140,.55)');
  const vX = LAND ? 1610 : 830; box(c, vX, ds + (LAND ? 96 : 116), LAND ? 230 : 200, LAND ? 96 : 104, 18, '#1B232C'); for (let i = 0; i < 4; i++) line(c, [[vX + 18, ds + (LAND ? 114 : 136) + i * 20], [vX + (LAND ? 212 : 182), ds + (LAND ? 114 : 136) + i * 20]], 6, '#435160');
  if (LAND) { box(c, 860, ds + 92, 270, 150, 18, '#1B232C'); box(c, 872, ds + 104, 246, 126, 12, '#27465A'); const m = k * 40; c.save(); rr(c, 872, ds + 104, 246, 126, 12); c.clip(); c.lineWidth = 16; c.strokeStyle = '#7CC6E4'; c.beginPath(); c.moveTo(995, ds + 236); c.quadraticCurveTo(995, ds + 170, 995 + m * 2.2, ds + 96); c.stroke(); c.restore(); ell(c, 995, ds + 204, 11, 11, '#FFF'); }
  // 方向盘和手
  const wx = LAND ? 430 : 190, wY = LAND ? 960 : 1500, R = LAND ? 300 : 330; c.save(); c.translate(wx, wY); c.scale(1, .94); c.rotate(k * .85);
  c.lineCap = 'round'; line(c, [[-R, 0], [R, 0]], 54, '#1A222B'); line(c, [[0, 0], [0, R]], 54, '#1A222B'); ell(c, 0, 14, 98, 88, '#2E3A46'); ell(c, 0, 14, 40, 36, '#46545F');
  c.lineWidth = 46; c.strokeStyle = '#141B23'; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke(); c.lineWidth = 9; c.strokeStyle = 'rgba(255,255,255,.14)'; c.beginPath(); c.arc(0, 0, R + 9, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); c.restore();
  [[-1, -2.75], [1, -.4]].forEach(([sd, a0]) => { const a = a0 + k * .5, hx = wx + Math.cos(a) * R, hy = wY + Math.sin(a) * R * .94, ex = wx + sd * 230, ey = H + 160; line(c, [[ex, ey], [lerp(ex, hx, .8), lerp(ey, hy, .8)]], 104, '#5E8C74'); line(c, [[lerp(ex, hx, .84), lerp(ey, hy, .84)], [hx, hy]], 64, SKIN); c.save(); c.translate(hx, hy); c.rotate(a + Math.PI / 2); [-36, -12, 12, 36].forEach(q => { line(c, [[q, 20], [q, -24]], 25, SKIN2); line(c, [[q, 18], [q, -25]], 21, SKIN); }); c.restore(); });
  // 中控台（杯架后半边）
  const by = C4.y + 485 * C4.s - 150, hw4 = 250; c.beginPath(); c.moveTo(C4.x - hw4 + 40, by - 70); c.lineTo(C4.x + hw4 - 20, by - 70); c.lineTo(C4.x + hw4 + 90, H + 10); c.lineTo(C4.x - hw4 - 40, H + 10); c.closePath(); c.fillStyle = lg(c, 0, by - 70, 0, H, [[0, '#64748A'], [.2, '#4A586A'], [1, '#2A333F']]); c.fill();
  ell(c, C4.x, by, 188 * C4.s + 26, 44, '#8C9AAA'); ell(c, C4.x, by, 188 * C4.s + 12, 34, '#10161D');
}
function holder(c, t) {
  const by = C4.y + 485 * C4.s - 150, a = 188 * C4.s + 12; c.beginPath(); c.moveTo(C4.x - a, by); c.ellipse(C4.x, by, a, 34, 0, Math.PI, 0, true); c.lineTo(C4.x + a, H + 5); c.lineTo(C4.x - a, H + 5); c.closePath(); c.fillStyle = lg(c, C4.x - a, 0, C4.x + a, 0, [[0, '#39465A'], [.3, '#56657A'], [1, '#2C3644']]); c.fill();
  c.lineWidth = 14; c.strokeStyle = '#9DABBA'; c.beginPath(); c.ellipse(C4.x, by, a + 7, 40, 0, Math.PI, 0, true); c.stroke();
  const r = inv(25 * B, 26.4 * B, t); if (r > 0 && r < 1) { c.globalAlpha = 1 - r; c.lineWidth = 12 * (1 - r) + 2; c.strokeStyle = MARK; c.beginPath(); c.ellipse(C4.x, by, a + 12 + 120 * eOutCubic(r), 44 + 40 * eOutCubic(r), 0, Math.PI, 0, true); c.stroke(); c.globalAlpha = 1; }
}

// ---------- 5 收尾 ----------
const C5 = LAND ? { x: 1330, y: 566, s: .84 } : { x: 530, y: 1200, s: .98 };
function studio(c, t) {
  const fy = C5.y + 380 * C5.s; c.fillStyle = lg(c, 0, 0, 0, fy, [[0, '#F1E7DA'], [1, '#FBF4EA']]); c.fillRect(0, 0, W, H); c.fillStyle = lg(c, 0, fy, 0, H, [[0, '#E9D9C4'], [1, '#D9C2A6']]); c.fillRect(0, fy, W, H - fy);
  c.fillStyle = lg(c, 0, fy - 40, 0, fy + 40, [[0, 'rgba(233,217,196,0)'], [.5, 'rgba(225,207,184,.9)'], [1, 'rgba(233,217,196,0)']]); c.fillRect(0, fy - 40, W, 80);
  c.save(); c.globalAlpha = .75; const d = (t - CUT[4]) * 46; for (let i = 0; i < 3; i++) for (let j = 0; j < 2; j++) { const x = C5.x - 420 + i * 270 + d, y = C5.y - 420 * C5.s + j * 330; c.beginPath(); c.moveTo(x, y); c.lineTo(x + 220, y - 60); c.lineTo(x + 220, y + 220); c.lineTo(x, y + 280); c.closePath(); c.fillStyle = 'rgba(255,214,150,.5)'; c.fill(); } c.restore();
  shadow(c, C5.x + 130, C5.y + 476 * C5.s, 460 * C5.s, 60 * C5.s, .3); shadow(c, C5.x, C5.y + 480 * C5.s, 230 * C5.s, 34 * C5.s, .55);
  const x = LAND ? 116 : W / 2; c.textAlign = LAND ? 'left' : 'center'; c.textBaseline = 'alphabetic';
  const a = eOutCubic(inv(CUT[4] - .02, 32.3 * B, t)), b = eOutCubic(inv(32 * B, 33 * B, t)); const y0 = LAND ? 530 : 400;
  c.save(); c.globalAlpha = a; c.fillStyle = INK; c.font = `900 ${LAND ? 152 : 158}px ${SANS}`; c.fillText('拾温随行杯', x, y0 + (1 - a) * 40); c.restore();
  const lw = LAND ? 760 : 790; box(c, LAND ? x + 6 : x - lw / 2, y0 + 46, lw * b, 10, 5, ACC);
  c.save(); c.globalAlpha = b; c.fillStyle = '#3F648F'; c.font = `700 ${LAND ? 64 : 66}px ${SANS}`; c.fillText('雾蓝色  450 毫升', LAND ? x + 4 : x, y0 + 152 + (1 - b) * 30); c.restore();
}

// ---------- 杯子一路的位置 ----------
function cupPose(t) {
  const p2 = tt => { const p = cup2(tt); return { x: G2.x + p.x * G2.s, y: G2.y + p.y * G2.s, s: .5 * G2.s, rot: p.rot }; };
  const p3 = tt => { const [a, b] = bump(tt); return { x: G3.x + a, y: G3.y + b, s: .6 * G3.s, rot: Math.PI + Math.sin(tt * 11) * .012 * inv(17 * B, 18 * B, tt) }; };
  const mixp = (a, b, k, lift = 0) => ({ x: lerp(a.x, b.x, k), y: lerp(a.y, b.y, k) - Math.sin(k * Math.PI) * lift, s: lerp(a.s, b.s, k), rot: lerp(a.rot || 0, b.rot || 0, k) });
  let p; const T = CUT;
  if (t < T[1] - PN) p = { ...C1, rot: 0 };
  else if (t < T[1] + PN) p = mixp({ ...C1, rot: 0 }, p2(t), eInOutCubic(inv(T[1] - PN, T[1] + PN, t)), 30);
  else if (t < T[2] - .3) p = p2(t);
  else if (t < 17 * B) {                           // 翻过来、掉进包里
    const a = p2(t), up = { x: G3.x, y: G3.y - (LAND ? 560 : 490), s: .6 * G3.s, rot: Math.PI }, k1 = eInOutCubic(inv(T[2] - .3, T[2] + .13, t)), k2 = eInCubic(inv(T[2] + .13, 17 * B, t)); p = mixp(mixp(a, up, k1), p3(t), k2);
  } else if (t < T[3] - .32) p = p3(t);
  else if (t < 25 * B) { const up = { x: C4.x, y: C4.y - (LAND ? 420 : 320), s: C4.s, rot: Math.PI * 2 }, k1 = eInOutCubic(inv(T[3] - .32, T[3] + .16, t)), k2 = eInCubic(inv(T[3] + .16, 25 * B, t)); p = mixp(mixp(p3(t), up, k1), { ...C4, rot: Math.PI * 2 }, k2); }
  else if (t < T[4] - PN) p = { ...C4, rot: 0 };
  else p = mixp({ ...C4, rot: 0 }, { ...C5, s: C5.s * (1 + .02 * inv(T[4], 15, t)), rot: 0 }, eInOutCubic(inv(T[4] - PN, T[4] + PN + .1, t)), 60);
  const op = (a, b) => eOutBack(inv(a, a + .26, t), 1.5) * (1 - eInCubic(inv(b, b + .16, t)));
  p.lid = t < 1.75 * B + .3 ? 1 - eInCubic(inv(1.95 * B - .14, 1.95 * B + .02, t)) : t < T[1] ? op(5.8 * B, T[1] - .3) : op(11 * B, 14 * B - .16);
  p.press = Math.max(pressK(t), 0); p.t = t;
  p.xray = smooth(18.2 * B, 19 * B, t) * (1 - smooth(23 * B, 23.5 * B, t)); p.slosh = Math.sin(t * 6.3) * .55 + Math.sin(t * 10.1) * .2;
  return p;
}

scene({
  id: 'T-061', name: '好评故事', dur: 15, still: 3.2,
  fonts: ["700 60px 'Noto Sans SC'", "900 90px 'Noto Sans SC'", "700 100px 'JetBrains Mono'"],
  text: Q.map(q => q.l.map(l => l[0]).join('')).join('') + '“”顾客评价拾温随行杯雾蓝色450 毫升0123456789:',
  async init() { return { body: await loadImage('cup-body.png'), lid: await loadImage('cup-lid.png') }; },
  draw(ctx, t, S) {
    const back = [room, nursery, train, car, studio], front = [null, hand2, bagFront, holder, null];
    const dir = [null, [1, 0], [0, 1], [1, 0], [0, -1]];  // 下一个场景从哪边进来
    let vis = []; let i = 0; while (i < 4 && t >= CUT[i + 1] + PN) i++;
    const j = i + 1; if (j < 5 && t > CUT[j] - PN) { const e = eInOutCubic(inv(CUT[j] - PN, CUT[j] + PN, t)), [dx, dy] = dir[j]; vis = [[i, -dx * W * e, -dy * H * e], [j, dx * W * (1 - e), dy * H * (1 - e)]]; } else vis = [[i, 0, 0]];
    const layer = (n, ox, oy, fn) => { ctx.save(); ctx.translate(Math.round(ox), Math.round(oy)); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip(); fn(); ctx.restore(); };
    vis.forEach(([n, ox, oy]) => layer(n, ox, oy, () => { ctx.save(); back[n](ctx, t, S); ctx.restore(); if (n < 4) { ctx.save(); quote(ctx, n, t); ctx.restore(); } }));
    const p = cupPose(t), hot = 1 - inv(1.6 * B, 2.3 * B, t), hot2 = smooth(5.9 * B, 6.4 * B, t) * (1 - inv(CUT[1] - .4, CUT[1] - .1, t));
    if (t < CUT[1]) { steam(ctx, C1.x, C1.y - 440 * C1.s, t, hot * .8 + hot2 * 1.5, C1.s * (LAND ? 1.45 : 1.15)); }
    drawCup(ctx, S, p);
    if (t < 3.2 * B) kettle(ctx, t);
    if (t < CUT[1]) steam(ctx, C1.x, C1.y - 450 * C1.s, t + .4, hot2 * .7, C1.s * 1.2, 2);
    if (t > 11.2 * B && t < 14 * B) { const m = inCup(p, 0, -460); steam(ctx, m[0], m[1], t, .9 * smooth(11.2 * B, 11.6 * B, t) * (1 - inv(13.7 * B, 14 * B, t)), .5 * G2.s, 3); }
    vis.forEach(([n, ox, oy]) => front[n] && layer(n, ox, oy, () => front[n](ctx, t, S)));
  }
});
})();
