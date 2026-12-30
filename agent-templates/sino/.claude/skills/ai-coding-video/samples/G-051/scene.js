// 拾温随行杯·吸管款 20 秒上新：AI 产品图抠成杯身和吸管两层，代码推拉、倒冰美式、翻吸管、手指拎起，瑞士排版编号标签和引线标注，镜头切点对配乐节拍。
(() => {
const P = (p, l) => (LAND ? l : p);             // 竖屏值、横屏值
const DUR = 20;
const C = { bg: '#EEF0F2', ink: '#1E2630', blue: '#3F6F9E', ice: '#7FB2DA', orange: '#F08A4B', grey: '#5F6B78', apricot: '#E7CDB0', line: '#C9CFD6' };
const F = "'Noto Sans SC', sans-serif";
const cl = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lp = (a, b, t) => a + (b - a) * t;
const iv = (a, b, x) => cl((x - a) / (b - a));
const eOut = t => 1 - Math.pow(1 - t, 3);
const eIO = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eIn = t => t * t * t;
const eBk = (t, s = 1.7) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);
const PI2 = Math.PI * 2;
let ctx, img, straw, gripLayer;

// 镜头切点：配乐 158 BPM（一拍 0.3798 秒，第一拍 0.058 秒），切在第 9、17、26、34、42 拍
const SHOT = [0, 3.476, 6.515, 9.933, 12.970, 16.010, DUR];
const shotOf = t => { for (let i = 0; i < 6; i++) if (t < SHOT[i + 1]) return i; return 5; };

// 抠图 cup.png：324×957，杯轴 x=161，杯底 y=952；按钮 (159,199)；钢圈 y 219–284；吸管图 straw.png 放在 (138,65)，根部 (161,154)
const CUP = { ax: 161, by: 952, btn: [159, 199], ring: [6, 219, 318, 284], grip: [161, 10], st: [138, 65], piv: [161, 154] };

// 文字栏
const TX = P(96, 150), TAGY = P(236, 200);
const L1 = P(380, 360), L2 = P(500, 480);

// 杯子位置：[秒, x(杯轴), y(杯底), 缩放, 缓动]
const lidY = P(1180, 560), lidS = P(2.1, 1.7);
const KEYS = LAND ? [
  [0, 1380, 1750, .9], [.95, 1380, 1010, .9, eOut],
  [3.476, 1380, 1010, .9], [3.93, 1380, 1025, .94, eIO], [6.47, 1380, 1025, .96],
  [6.515, 1380, 1025, .96], [6.97, 1150, 1010, .9, eIO], [9.89, 1150, 1010, .9],
  [9.933, 1150, 1010, .9], [10.38, 1380, lidY + (952 - 190) * lidS, lidS, eIO], [12.93, 1380, lidY + 762 * (lidS + .04), lidS + .04],
  [12.97, 1380, lidY + 762 * (lidS + .04), lidS + .04], [13.45, 1420, 470 + 936 * 2.6, 2.6, eIO], [14.35, 1420, 470 + 936 * 2.7, 2.7], [14.85, 1380, 1010, .85, eIO], [15.97, 1380, 1010, .85],
  [16.01, 1380, 1010, .85], [16.46, 1420, 1010, .9, eIO], [DUR, 1420, 1012, .92],
] : [
  [0, 540, 2420, 1.0], [.95, 540, 1780, 1.0, eOut],
  [3.476, 540, 1780, 1.0], [3.93, 540, 1800, 1.07, eIO], [6.47, 540, 1800, 1.1],
  [6.515, 540, 1800, 1.1], [6.97, 300, 1770, .85, eIO], [9.89, 300, 1770, .85],
  [9.933, 300, 1770, .85], [10.38, 540, lidY + 762 * lidS, lidS, eIO], [12.93, 540, lidY + 762 * (lidS + .04), lidS + .04],
  [12.97, 540, lidY + 762 * (lidS + .04), lidS + .04], [13.45, 600, 1040 + 936 * 3.0, 3.0, eIO], [14.35, 600, 1040 + 936 * 3.1, 3.1], [14.85, 720, 1790, .95, eIO], [15.97, 720, 1790, .95],
  [16.01, 720, 1790, .95], [16.46, 540, 1790, .9, eIO], [DUR, 540, 1792, .92],
];
function cupAt(t) {
  if (t <= KEYS[0][0]) return KEYS[0].slice(1, 4);
  for (let i = 1; i < KEYS.length; i++) {
    const a = KEYS[i - 1], b = KEYS[i];
    if (t <= b[0]) { const e = (b[4] || (x => x))(iv(a[0], b[0], t)); return [lp(a[1], b[1], e), lp(a[2], b[2], e), lp(a[3], b[3], e)]; }
  }
  return KEYS[KEYS.length - 1].slice(1, 4);
}
// 第 5 镜：拎起来（上移）和摆动（绕提手转）
const LIFT = P(130, 110);
const liftAt = t => LIFT * eIO(iv(14.85, 15.55, t)) + 30 * iv(15.55, 16.01, t);
const swingAt = t => { const u = t - 14.85; return u <= 0 ? 0 : .055 * Math.sin(u * 5.2) * (1 - Math.exp(-u * 6)) * Math.exp(-u * .9); };
// 吸管角度：0 是立着，第 4 镜开头倒在盖上，10.55 秒翻起
const strawAng = t => (t < SHOT[3] || t >= SHOT[4]) ? 0 : lp(1.42, 0, eBk(iv(10.55, 10.95, t), 2.2));

// 抠图坐标 → 画面坐标（含拎起和摆动）
function cupTf(t) {
  const [x, y, s] = cupAt(t), sh = shotOf(t);
  const lift = sh === 4 ? liftAt(t) : 0, rot = sh === 4 ? swingAt(t) : 0;
  return { x, y: y - lift, s, rot };
}
function toScr(T, px, py) {
  let dx = (px - CUP.ax) * T.s, dy = (py - CUP.by) * T.s;
  if (T.rot) {   // 绕提手顶点转
    const gx = (CUP.grip[0] - CUP.ax) * T.s, gy = (CUP.grip[1] - CUP.by) * T.s;
    const c = Math.cos(T.rot), s = Math.sin(T.rot), rx = dx - gx, ry = dy - gy;
    dx = gx + rx * c - ry * s; dy = gy + rx * s + ry * c;
  }
  return [T.x + dx, T.y + dy];
}
function drawCup(T, t, shadow) {
  if (shadow > 0) {
    const sy = cupAt(t)[1];   // 阴影留在桌面上，拎起来就变淡
    const k = shadow * (1 - .7 * (T.y < sy - 1 ? cl((sy - T.y) / LIFT) : 0));
    ctx.save(); ctx.globalAlpha = .32 * k;
    const g = ctx.createRadialGradient(T.x, sy, 0, T.x, sy, 200 * T.s);
    g.addColorStop(0, 'rgba(30,38,48,.55)'); g.addColorStop(1, 'rgba(30,38,48,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(T.x, sy, 220 * T.s, 28 * T.s, 0, 0, PI2); ctx.fill(); ctx.restore();
  }
  ctx.save();
  const [gx, gy] = toScr(T, CUP.grip[0], CUP.grip[1]);
  ctx.translate(gx, gy); ctx.rotate(T.rot || 0); ctx.scale(T.s, T.s); ctx.translate(-CUP.grip[0], -CUP.grip[1]);
  // 吸管先画（根部藏在盖子里）
  ctx.save(); ctx.translate(CUP.piv[0], CUP.piv[1]); ctx.rotate(strawAng(t));
  ctx.drawImage(straw, CUP.st[0] - CUP.piv[0], CUP.st[1] - CUP.piv[1]); ctx.restore();
  ctx.drawImage(img, 0, 0);
  ctx.restore();
}

// 文字进出：本镜头内第 k 行错开；出场在镜头最后 .18 秒（最后一个镜头不出场）
function textAnim(t, shot, k = 0, delay = 0) {
  const t0 = SHOT[shot] + .08 + k * .12 + delay, t1 = SHOT[shot + 1];
  const pin = eOut(iv(t0, t0 + .4, t)), pout = shot === 5 ? 1 : 1 - iv(t1 - .18, t1, t);
  return { a: pin * pout, dy: (1 - pin) * 40 };
}
function text(str, x, y, size, o = {}) {
  ctx.font = `${o.w || 900} ${size}px ${F}`; ctx.textAlign = o.align || 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = o.color || C.ink; ctx.fillText(str, x, y); return ctx.measureText(str).width;
}
function textRuns(runs, x, y, size, w = 900) {
  ctx.font = `${w} ${size}px ${F}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  for (const [s, c] of runs) { ctx.fillStyle = c; ctx.fillText(s, x, y); x += ctx.measureText(s).width; }
  return x;
}
function rrect(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function pill(str, x, y, size, bg, fg, o = {}) {
  ctx.font = `${o.w || 700} ${size}px ${F}`; const tw = ctx.measureText(str).width, ph = size * 1.7, pw = tw + size * 1.4;
  const x0 = o.align === 'center' ? x - pw / 2 : o.align === 'right' ? x - pw : x;
  rrect(x0, y - ph / 2, pw, ph, ph / 2); ctx.fillStyle = bg; ctx.fill();
  if (o.stroke) { ctx.lineWidth = 4; ctx.strokeStyle = o.stroke; ctx.stroke(); }
  ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(str, x0 + size * .7, y + size * .06);
  return pw;
}
function popPill(t0, x, y, str, size, bg, fg, o = {}, a = 1) {
  const q = iv(t0, t0 + .32, 0 + o.t); if (q <= 0) return;
  ctx.save(); ctx.globalAlpha *= cl(q * 3) * a; ctx.translate(x, y); const s = eBk(q); ctx.scale(s, s);
  pill(str, 0, 0, size, bg, fg, o); ctx.restore();
}
function withA(A, fn) { ctx.save(); ctx.globalAlpha *= A.a; ctx.translate(0, A.dy); fn(); ctx.restore(); }
// 瑞士排版的编号标签：「01 —— 保冷」
function tag(num, label, t, shot) {
  withA(textAnim(t, shot, 0), () => {
    const nw = text(num, TX, TAGY, 40, { w: 700, color: C.blue }), lx = TX + nw + 18;
    ctx.strokeStyle = C.blue; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lx, TAGY - 13);
    ctx.lineTo(lx + 70 * eOut(iv(SHOT[shot] + .1, SHOT[shot] + .6, t)), TAGY - 13); ctx.stroke();
    text(label, lx + 90, TAGY, 40, { w: 700, color: C.blue });
  });
}

// ---------- 冰块（圆角方块 + 高光） ----------
function iceCube(x, y, s, rot, a = 1) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.globalAlpha *= a;
  rrect(-s / 2, -s / 2, s, s, s * .22);
  const g = ctx.createLinearGradient(-s / 2, -s / 2, s / 2, s / 2);
  g.addColorStop(0, 'rgba(255,255,255,.95)'); g.addColorStop(1, 'rgba(170,205,232,.75)');
  ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = Math.max(2, s * .05); ctx.strokeStyle = 'rgba(79,134,184,.55)'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.95)'; rrect(-s * .32, -s * .32, s * .22, s * .4, s * .1); ctx.fill();
  ctx.restore();
}
function sparkle(x, y, r, a) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha *= a; ctx.fillStyle = '#fff'; ctx.strokeStyle = C.ice; ctx.lineWidth = 2;
  ctx.beginPath();
  for (let i = 0; i < 8; i++) { const ang = i / 8 * PI2, rr_ = i % 2 ? r * .28 : r; ctx.lineTo(x + Math.cos(ang) * rr_, y + Math.sin(ang) * rr_); }
  ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
}

// ---------- 背景 ----------
function background(t, T) {
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  // 第 1 镜冷光（冰），之后换成奶杏色的暖光
  const cold = 1 - iv(3.2, 3.8, t);
  const gx = LAND ? 1380 : 540, gy = LAND ? 600 : 1350, R = P(780, 700);
  const g = ctx.createRadialGradient(gx, gy, 0, gx, gy, R);
  g.addColorStop(0, `rgba(127,178,218,${.30 * cold})`); g.addColorStop(1, 'rgba(127,178,218,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const g2 = ctx.createRadialGradient(gx, gy, 0, gx, gy, R);
  g2.addColorStop(0, `rgba(231,190,150,${.22 * (1 - cold)})`); g2.addColorStop(1, 'rgba(231,190,150,0)');
  ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
  // 网格线：左边距
  ctx.strokeStyle = 'rgba(30,38,48,.07)'; ctx.lineWidth = 2;
  const lx = P(72, 110);
  ctx.beginPath(); ctx.moveTo(lx, P(150, 110)); ctx.lineTo(lx, P(1790, 1000)); ctx.stroke();
}

// ---------- 第 1 镜 0–3.48：冰美式放到下班，还有冰 ----------
function coldMist(T, t) {   // 冷气从杯口往下沉
  const p = iv(.6, 1.4, t), fade = 1 - iv(3.0, 3.45, t);
  if (p <= 0 || fade <= 0) return;
  const [tx, ty] = toScr(T, CUP.ax, 150);
  ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = C.ice; ctx.lineWidth = 7;
  for (const k of [-1, 1]) {
    const q = eOut(cl(p * 1.15 - (k > 0 ? .12 : 0)));
    ctx.globalAlpha = .8 * fade;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const u = i / 40; if (u > q) break;
      const x = tx + k * (175 * T.s + u * 60 + Math.sin(u * 5 + t * 3 + k) * 14), y = ty + 10 + u * 300 * T.s + Math.sin(u * 6 + t * 3.5) * 10;
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}
// 杯子周围的冰块：落进来后轻轻上下浮
const CUBES = [[-250, 330, 74, .3, .55], [235, 230, 60, -.4, .68], [-205, 620, 52, .7, .8], [250, 560, 66, .15, .92]];
function floatingIce(T, t) {
  const fade = 1 - iv(3.05, 3.45, t);
  if (fade <= 0) return;
  for (const [dx, dy, s, r0, t0] of CUBES) {
    const q = iv(t0, t0 + .45, t); if (q <= 0) continue;
    const x = T.x + dx * T.s, y = T.y - 952 * T.s + dy * T.s - (1 - eBk(q)) * 160 + Math.sin(t * 2.4 + dx) * 8;
    iceCube(x, y, s * T.s, r0 + Math.sin(t * 1.7 + dy) * .12, cl(q * 3) * fade);
  }
  for (let i = 0; i < 6; i++) {   // 冰的闪点
    const ph = (t * .9 + i * .37) % 1, ang = i * 1.9;
    sparkle(T.x + Math.cos(ang) * 230 * T.s, T.y - (500 + 300 * Math.sin(ang * 1.3)) * T.s, 18, Math.sin(ph * Math.PI) * iv(1.0, 1.4, t) * fade);
  }
}
function clockRow(t) {
  const A = textAnim(t, 0, 2, .1);
  withA(A, () => {
    const cy = P(612, 594), cx = TX + 36, r = 36;
    const p = eIO(iv(.4, 2.0, t)), hours = p * 8;
    ctx.strokeStyle = C.ink; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, PI2); ctx.stroke();
    const ha = (9 + hours) / 12 * PI2 - Math.PI / 2, ma = hours * PI2 - Math.PI / 2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ha) * 18, cy + Math.sin(ha) * 18); ctx.stroke();
    ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ma) * 27, cy + Math.sin(ma) * 27); ctx.stroke();
    const n = Math.floor(hours + 1e-6);
    text(`${n} 小时`, cx + 58, cy + 17, 50, { w: 700, color: p >= 1 ? C.blue : C.ink });
    popPill(2.05, cx + 270, cy, '保冷 8 小时以上', 42, C.blue, '#fff', { w: 900, t });
  });
}
function shot1(t) {
  tag('01', '保冷', t, 0);
  withA(textAnim(t, 0, 1), () => text('冰美式放到下班，', TX, L1, 96));
  withA(textAnim(t, 0, 2, .45), () => textRuns([['还有', C.ink], ['冰', C.blue]], TX, L2, 96));
  clockRow(t);
}

// ---------- 第 2 镜 3.48–6.52：拾温随行杯 · 吸管款 ----------
function sweep(T, t) {   // 钢圈上一道扫光
  const p = iv(3.85, 4.65, t); if (p <= 0 || p >= 1) return;
  const [x0, y0] = toScr(T, CUP.ring[0], CUP.ring[1]), [x1, y1] = toScr(T, CUP.ring[2], CUP.ring[3]);
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
  const cx = lp(x0 - 120, x1 + 120, eIO(p));
  const g = ctx.createLinearGradient(cx - 90, 0, cx + 90, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.transform(1, 0, -.4, 1, 0, 0); ctx.fillRect(cx - 90 + (y0 + y1) * .2, y0, 180, y1 - y0); ctx.restore();
}
function badge(T, t) {   // 「新品」圆标
  const q = iv(4.05, 4.45, t), out = 1 - iv(6.33, 6.5, t); if (q <= 0 || out <= 0) return;
  const [bx, by] = toScr(T, 330, 150);
  ctx.save(); ctx.translate(bx + 50, by); const s = eBk(q) * out; ctx.scale(s, s); ctx.rotate(-.18 + .04 * Math.sin(t * 3));
  ctx.fillStyle = C.orange; ctx.beginPath();
  for (let i = 0; i < 32; i++) { const a = i / 32 * PI2, r = i % 2 ? 84 : 96; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 46px ${F}`; ctx.fillText('新品', 0, -8); ctx.font = `700 24px ${F}`; ctx.fillText('NEW', 0, 32);
  ctx.restore();
}
function shot2(t) {
  tag('NEW', '上新', t, 1);
  withA(textAnim(t, 1, 1), () => text('拾温随行杯', TX, P(400, 380), 132));
  withA(textAnim(t, 1, 2, .25), () => text('吸管款', TX, P(510, 490), 64, { w: 900, color: C.blue }));
  withA(textAnim(t, 1, 3, .35), () => {
    const y = P(600, 580);
    ctx.fillStyle = C.apricot; ctx.beginPath(); ctx.arc(TX + 22, y - 17, 22, 0, PI2); ctx.fill();
    ctx.strokeStyle = 'rgba(30,38,48,.25)'; ctx.lineWidth = 2; ctx.stroke();
    text('奶杏色', TX + 62, y, 52, { w: 700, color: C.grey });
  });
}

// ---------- 第 3 镜 6.52–9.93：600ml，比上一款多喝三分之一 ----------
const FILL0 = 6.85, FILL1 = 8.95;
const fillP = t => eIO(iv(FILL0, FILL1, t));
// 倒到 450（进度 .75）的时刻：eIO 反解
const T450 = (() => { let a = FILL0, b = FILL1; for (let i = 0; i < 40; i++) { const m = (a + b) / 2; fillP(m) < .75 ? a = m : b = m; } return a; })();
const G = LAND ? { cx: 1540, yb: 1010, top: 430, rT: 132, rB: 108, base: 28, k: .17 } : { cx: 720, yb: 1770, top: 1150, rT: 140, rB: 116, base: 28, k: .17 };
G.yIn = G.yb - G.base; G.yFull = G.top + 44; G.y450 = lp(G.yIn, G.yFull, .75);
const gHalf = y => lp(G.rB, G.rT, (G.yb - y) / (G.yb - G.top));
function glassPath(inset = 0, yTop = G.top, yBot = G.yb) {
  const hT = gHalf(yTop) - inset, hB = gHalf(yBot) - inset;
  ctx.beginPath();
  ctx.moveTo(G.cx - hT, yTop); ctx.lineTo(G.cx - hB, yBot);
  ctx.ellipse(G.cx, yBot, hB, hB * G.k, 0, Math.PI, 0, true);
  ctx.lineTo(G.cx + hT, yTop);
  ctx.ellipse(G.cx, yTop, hT, hT * G.k, 0, 0, Math.PI, true);
  ctx.closePath();
}
function glass(t) {
  const A = textAnim(t, 2, 2, .1); if (A.a <= 0) return;
  const p = fillP(t), yl = lp(G.yIn, G.yFull, p);
  ctx.save(); ctx.globalAlpha = A.a;
  const sg = ctx.createRadialGradient(G.cx, G.yb, 0, G.cx, G.yb, 180);
  sg.addColorStop(0, 'rgba(30,38,48,.22)'); sg.addColorStop(1, 'rgba(30,38,48,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(G.cx, G.yb, 190, 26, 0, 0, PI2); ctx.fill();
  glassPath(); ctx.fillStyle = 'rgba(255,255,255,.38)'; ctx.fill();
  ctx.strokeStyle = 'rgba(30,38,48,.22)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(G.cx, G.top, G.rT, G.rT * G.k, 0, Math.PI, PI2); ctx.stroke();
  // 多出来的三分之一：450 到 600 之间先铺一层淡橙色的「位置」
  const band = iv(T450, T450 + .3, t);
  // 冰美式
  ctx.save(); glassPath(9, G.top, G.yIn); ctx.clip();
  if (p > 0) {
    const lg = ctx.createLinearGradient(0, G.yFull, 0, G.yIn);
    lg.addColorStop(0, '#6E4227'); lg.addColorStop(1, '#2F1B10');
    ctx.fillStyle = lg; ctx.fillRect(G.cx - G.rT, yl, G.rT * 2, G.yIn - yl + 40);
    // 450 以上那一截加一层橙色（倒过 450 之后亮起来）
    if (band > 0 && yl < G.y450) {
      ctx.fillStyle = `rgba(240,138,75,${.42 * band})`; ctx.fillRect(G.cx - G.rT, yl, G.rT * 2, G.y450 - yl);
    }
  }
  // 冰块：浮在液面上
  const ice = [[-52, .4, 50], [8, -.3, 56], [58, .9, 46]];
  ice.forEach(([dx, r, s], i) => {
    const bob = Math.sin(t * 3 + i * 2) * 4 * (1 - iv(9.0, 9.4, t) * .6);
    iceCube(G.cx + dx, yl - 4 + bob + (i === 1 ? 6 : 0), s, r + Math.sin(t * 1.3 + i) * .1, .92);
  });
  if (p > 0) {
    const hw = gHalf(yl) - 9, pouring = 1 - iv(8.85, 9.2, t), wob = Math.sin(t * 22) * 3 * pouring;
    ctx.fillStyle = 'rgba(140,92,58,.85)'; ctx.beginPath(); ctx.ellipse(G.cx, yl + wob * .3, hw, hw * G.k, 0, 0, Math.PI); ctx.fill();
  }
  ctx.restore();
  // 倒下来的咖啡柱
  const s0 = FILL0 - .1, s1 = FILL1 - .1, yTop0 = Math.max(P(40, 20), G.top - P(420, 400));
  if (t > s0 && t < s1 + .25) {
    const yTopS = t < s1 ? yTop0 : lp(yTop0, yl, eIn(iv(s1, s1 + .2, t)));
    const yBotS = Math.min(yl, lp(yTop0, yl, eOut(iv(s0, s0 + .18, t))));
    if (yBotS > yTopS) {
      const sw = 13 + 3 * Math.sin(t * 30), x0 = G.cx + 34;
      const cg = ctx.createLinearGradient(0, yTop0, 0, yTop0 + 140);
      cg.addColorStop(0, 'rgba(60,34,18,0)'); cg.addColorStop(1, 'rgba(60,34,18,1)');
      ctx.fillStyle = cg; ctx.beginPath();
      ctx.moveTo(x0 - sw / 2, yTopS); ctx.lineTo(x0 + sw / 2, yTopS);
      ctx.lineTo(x0 + sw * .38, yBotS); ctx.lineTo(x0 - sw * .38, yBotS); ctx.closePath(); ctx.fill();
    }
  }
  // 前面：杯壁轮廓、前沿、厚杯底、高光
  ctx.strokeStyle = 'rgba(30,38,48,.38)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(G.cx - G.rT, G.top); ctx.lineTo(G.cx - G.rB, G.yb); ctx.ellipse(G.cx, G.yb, G.rB, G.rB * G.k, 0, Math.PI, 0, true); ctx.lineTo(G.cx + G.rT, G.top); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(G.cx, G.top, G.rT, G.rT * G.k, 0, 0, Math.PI); ctx.stroke();
  const hB = gHalf(G.yIn);
  ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(G.cx, G.yIn, hB - 4, (hB - 4) * G.k, 0, 0, PI2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,38,48,.18)'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.5)';
  ctx.beginPath(); ctx.moveTo(G.cx - G.rT + 26, G.top + 40); ctx.lineTo(G.cx - G.rB + 24, G.yb - 50); ctx.lineTo(G.cx - G.rB + 40, G.yb - 50); ctx.lineTo(G.cx - G.rT + 44, G.top + 40); ctx.closePath(); ctx.fill();
  // 450 刻度线（虚线）和标注
  const hit = iv(T450, T450 + .25, t);
  const lx1 = G.cx + gHalf(G.y450) + 26;
  ctx.setLineDash([12, 9]); ctx.lineWidth = 4; ctx.strokeStyle = hit > 0 ? C.orange : C.grey;
  ctx.beginPath(); ctx.moveTo(G.cx - gHalf(G.y450) + 6, G.y450); ctx.lineTo(lx1, G.y450); ctx.stroke(); ctx.setLineDash([]);
  text('上一款', lx1 + 4, G.y450 + 50, 40, { w: 700, color: C.grey });
  text('450ml', lx1 + 4, G.y450 + 98, 40, { w: 700, color: C.grey });
  // 多 1/3：括号 + 标签
  const q = eOut(iv(FILL1 + .05, FILL1 + .4, t));
  if (q > 0) {
    const bx = G.cx + G.rT + 22, ya = G.y450 - 6, yb_ = lp(G.y450 - 6, G.yFull, q);
    ctx.strokeStyle = C.orange; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(bx - 12, ya); ctx.lineTo(bx, ya); ctx.lineTo(bx, yb_); ctx.lineTo(bx - 12, yb_); ctx.stroke();
    popPill(FILL1 + .3, bx + 16, (G.y450 + G.yFull) / 2 - 18, '多 1/3', 40, C.orange, '#fff', { w: 900, t });
  }
  ctx.restore();
}
function shot3(t) {
  tag('02', '容量', t, 2);
  const n = Math.round(600 * fillP(t));
  withA(textAnim(t, 2, 1), () => {
    const w = text(String(n), TX - 6, P(500, 440), 230, { color: n > 450 ? C.orange : C.blue });
    text('ml', TX - 6 + w + 14, P(500, 440), 84, { w: 700, color: n > 450 ? C.orange : C.blue });
  });
  withA(textAnim(t, 2, 2, .3), () => {
    text('比上一款', TX, P(630, 580), 88);
    textRuns([['多喝', C.ink], ['三分之一', C.orange]], TX, P(745, 695), 88);
  });
  glass(t);
}

// ---------- 第 4 镜 9.93–12.97：吸管一翻就能喝 ----------
function strawCallout(T, t) {
  const a = iv(10.2, 10.45, t) * (1 - iv(12.75, 12.95, t)); if (a <= 0) return;
  const [px, py] = toScr(T, CUP.piv[0], CUP.piv[1]);
  const len = 100 * T.s;
  ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = C.orange; ctx.fillStyle = C.orange; ctx.lineCap = 'round';
  // 翻起来的方向：一道弧线箭头（从倒着的方向画到立着）
  const R = len * 1.05, a0 = -Math.PI / 2 + 1.42, a1 = -Math.PI / 2 - .05;
  const q = eOut(iv(10.25, 10.6, t));
  ctx.lineWidth = 7; ctx.setLineDash([2, 16]);
  ctx.beginPath(); ctx.arc(px, py, R, a0, lp(a0, a1, q), true); ctx.stroke(); ctx.setLineDash([]);
  if (q > .95) {   // 箭头
    const ax = px + Math.cos(a1) * R, ay = py + Math.sin(a1) * R;
    ctx.beginPath(); ctx.moveTo(ax - 22, ay - 2); ctx.lineTo(ax + 4, ay - 18); ctx.lineTo(ax + 4, ay + 14); ctx.closePath(); ctx.fill();
  }
  // 翻起那一刻：吸管口的脉冲
  const [tx, ty] = toScr(T, 161, 70);
  for (const t0 of [10.95, 11.2]) {
    const u = iv(t0, t0 + .6, t);
    if (u > 0 && u < 1) { ctx.globalAlpha = a * (1 - u); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(tx, ty, 40 + u * 110, 0, PI2); ctx.stroke(); }
  }
  ctx.globalAlpha = a;
  popPill(10.9, LAND ? px + R + 60 : px - R - 110, py - R * .55, '一翻', 48, '#fff', C.orange, { w: 900, stroke: C.orange, align: LAND ? 'left' : 'right', t });
  ctx.restore();
}
function shot4(t) {
  tag('03', '吸管', t, 3);
  withA(textAnim(t, 3, 1), () => text('吸管一翻就能喝，', TX, L1, 96));
  withA(textAnim(t, 3, 2, .35), () => text('低头打字不用拧盖', TX, L2, 96, { color: C.blue }));
}

// ---------- 第 5 镜 12.97–16.01：粗提手，两根手指就能拎走 ----------
// 提手上沿 y=4、下沿 y=29（抠图坐标），中段直的部分 x 约 70–250
function gripCallout(T, t) {   // 特写时标出提手的厚度：上下两道刻度线 + 从外往里指的箭头，再扫一道光
  const a = iv(13.5, 13.7, t) * (1 - iv(14.2, 14.38, t)); if (a <= 0) return;
  const X = 205, [x0, yTop] = toScr(T, X, 4), [, yBot] = toScr(T, X, 29);
  // 扫光：只扫在提手上（用抠图的透明度当遮罩）
  const sp = iv(13.7, 14.3, t);
  if (sp > 0 && sp < 1) {
    const g = gripLayer.getContext('2d');
    g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, gripLayer.width, gripLayer.height);
    const cx = lp(20, 320, eIO(sp));
    const gr = g.createLinearGradient(cx - 50, 0, cx + 50, 0);
    gr.addColorStop(0, 'rgba(255,255,255,0)'); gr.addColorStop(.5, 'rgba(255,255,255,.75)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, gripLayer.width, gripLayer.height);
    g.globalCompositeOperation = 'destination-in'; g.drawImage(img, 0, 0);
    const [ox, oy] = toScr(T, 0, 0);
    ctx.save(); ctx.globalAlpha = a; ctx.drawImage(gripLayer, ox, oy, gripLayer.width * T.s, gripLayer.height * T.s); ctx.restore();
  }
  const q = eOut(iv(13.55, 13.95, t)), hw = 90 * q;
  ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = C.orange; ctx.fillStyle = C.orange; ctx.lineWidth = 5; ctx.lineCap = 'round';
  for (const y of [yTop, yBot]) { ctx.beginPath(); ctx.moveTo(x0 - hw, y); ctx.lineTo(x0 + hw, y); ctx.stroke(); }
  // 箭头：从外面指向两道刻度线
  const L = 90, k = eOut(iv(13.75, 14.05, t)), off = (1 - k) * 40;
  if (k > 0) {
    for (const [y, d] of [[yTop, -1], [yBot, 1]]) {
      const tip = y + d * (6 + off), tail = tip + d * L;
      ctx.beginPath(); ctx.moveTo(x0, tail); ctx.lineTo(x0, tip); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(x0, tip); ctx.lineTo(x0 - 14, tip + d * 22); ctx.lineTo(x0 + 14, tip + d * 22); ctx.closePath(); ctx.fill();
    }
  }
  ctx.restore();
}
function shot5(t, T) {
  tag('04', '提手', t, 4);
  withA(textAnim(t, 4, 1), () => text('粗提手，', TX, L1, 96));
  if (LAND) withA(textAnim(t, 4, 2, .3), () => text('两根手指就能拎走', TX, L2, 96, { color: C.blue }));
  else {   // 竖屏分三行，右边留给手
    withA(textAnim(t, 4, 2, .3), () => text('两根手指', TX, L2, 96, { color: C.blue }));
    withA(textAnim(t, 4, 3, .3), () => text('就能拎走', TX, L2 + 120, 96, { color: C.blue }));
  }
}

// ---------- 第 6 镜 16.01–20：产品卡 ----------
function shot6(t, T) {
  withA(textAnim(t, 5, 0), () => text('拾温随行杯', TX, P(330, 290), 120));
  withA(textAnim(t, 5, 1), () => {
    const y = P(440, 400);
    const pw = pill('新品上市', TX, y, 46, C.orange, '#fff', { w: 900 });
    text('吸管款 · 奶杏色', TX + pw + 28, y + 17, 46, { w: 700, color: C.grey });
    // 「新品上市」上的一道高光（片尾停留时也在动）
    const u = ((t - 16.9) / 1.6) % 1;
    if (t > 16.9 && u < .5) {
      ctx.save(); rrect(TX, y - 39, pw, 78, 39); ctx.clip();
      const cx = TX + lp(-60, pw + 60, u / .5);
      const g = ctx.createLinearGradient(cx - 40, 0, cx + 40, 0);
      g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g; ctx.fillRect(cx - 40, y - 40, 80, 80); ctx.restore();
    }
  });
  const items = [['8h+', '保冷'], ['600ml', '容量'], ['一翻', '吸管'], ['两指', '拎走']];
  const cw = P(204, 210), gap = P(24, 26), cy0 = P(530, 490), chh = 160;
  items.forEach(([a, b], i) => {
    withA(textAnim(t, 5, 2, i * .1), () => {
      const x = TX + i * (cw + gap), y = cy0;
      rrect(x, y, cw, chh, 22); ctx.fillStyle = '#fff'; ctx.fill();
      text(a, x + cw / 2, y + 80, a.length > 3 ? 48 : 54, { w: 900, color: i === 0 ? C.blue : C.ink, align: 'center' });
      text(b, x + cw / 2, y + 132, 40, { w: 400, color: C.grey, align: 'center' });
    });
  });
  withA(textAnim(t, 5, 3, 1.1), () => {
    const y = P(790, 750);
    ctx.fillStyle = C.blue; ctx.fillRect(TX, y - 34, 6, 44);
    text('给夏天离不开冰咖啡的上班族', TX + 26, y, 46, { w: 700, color: C.ink });
  });
  // 片尾：两颗冰块落到杯边，轻轻浮着
  for (const [dx, dy, sz, r0, t0] of [[-225, 360, 66, .35, 18.0], [232, 560, 54, -.3, 18.15]]) {
    const q = iv(t0, t0 + .45, t); if (q <= 0) continue;
    const x = T.x + dx * T.s, y = T.y - 952 * T.s + dy * T.s - (1 - eBk(q)) * 180 + Math.sin(t * 2.4 + dx) * 6;
    iceCube(x, y, sz * T.s, r0 + Math.sin(t * 1.7 + dy) * .1, cl(q * 3));
  }
  // 片尾：杯边几颗冰的闪点
  for (let i = 0; i < 4; i++) {
    const ph = (t * .7 + i * .29) % 1, ang = -1.2 + i * .8;
    sparkle(T.x + Math.cos(ang) * 230 * T.s, T.y - (560 + 260 * Math.sin(ang)) * T.s, 16, Math.sin(ph * Math.PI) * iv(16.8, 17.3, t) * .8);
  }
}

scene({
  id: 'G-051',
  name: '拾温随行杯·吸管款 上新',
  dur: 20,
  still: 17.5,
  fonts: ["400 60px 'Noto Sans SC'", "700 60px 'Noto Sans SC'", "900 60px 'Noto Sans SC'"],
  text: '01保冷冰美式放到下班，还有冰小时以上NEW上新拾温随行杯吸管款奶杏色02容量比上一款多喝三分之一ml上一款450多1/3新品03吸管一翻就能喝，低头打字不用拧盖04提手粗提手，两根手指就能拎走产品上市 ·8h+600两指拎走给夏天离不开冰咖啡的上班族',
  async init() {
    img = await loadImage('cup.png'); straw = await loadImage('straw.png');
    gripLayer = document.createElement('canvas'); gripLayer.width = img.width; gripLayer.height = 40;
    return {};
  },
  draw(c, t) {
    ctx = c;
    const T = cupTf(t), sh = shotOf(t);
    background(t, T);
    drawCup(T, t, sh === 3 ? 0 : 1);
    if (sh === 0) { coldMist(T, t); floatingIce(T, t); }
    if (sh === 1) { sweep(T, t); badge(T, t); }
    if (sh === 3) strawCallout(T, t);
    if (sh === 4) gripCallout(T, t);
    [shot1, shot2, shot3, shot4, shot5, shot6][sh](t, T);
  },
});
})();
