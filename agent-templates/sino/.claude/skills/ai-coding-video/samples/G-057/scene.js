// 拾温随行杯 15 秒上新：一张 AI 产品图抠出杯子，代码推拉、扫光、落进杯架，旁边的玻璃杯倒满咖啡时数字正好数到 450；瑞士排版的编号标签和细线，切镜踩在 120 BPM 的拍子上。
(() => {
const DUR = 15;
const C = { bg: '#EEF0F2', ink: '#1E2630', blue: '#4A6E96', orange: '#F08A4B', grey: '#6B7684', line: '#C9CFD6' };
const F = "'Noto Sans SC', sans-serif";
let ctx;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const lerp = (a, b, t) => a + (b - a) * t;
const inv = (a, b, x) => clamp((x - a) / (b - a));
const eOut = t => 1 - Math.pow(1 - t, 3);
const eInOut = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const eIn = t => t * t * t;
const eBack = (t, s = 1.7) => 1 + (s + 1) * Math.pow(t - 1, 3) + s * Math.pow(t - 1, 2);

// 镜头：起点秒
const SHOT = [0, 3, 6, 9, 11.5, 13.5, 15];
const shotOf = t => { for (let i = 0; i < 6; i++) if (t < SHOT[i + 1]) return i; return 5; };

// 抠图 cup.png：407×976，杯轴 x=181，杯底 y=971；按钮 (181,149)；钢圈 y 183–235
const CUP = { ax: 181, by: 971, btn: [181, 149], ring: [6, 183, 357, 235], top: 4 };
let img;

// 横版：文字在左、杯子在右。杯架和玻璃杯沿用竖版坐标，整组平移缩放过去
const HK = LAND ? .86 : 1, HX = x => LAND ? (x - 545) * HK + 1390 : x, HY = y => LAND ? (y - 1330) * HK + 760 : y;
const GK = LAND ? .8 / .92 : 1;
const holderTf = () => { if (LAND) { ctx.translate(HX(0), HY(0)); ctx.scale(HK, HK); } };
const glassTf = () => { if (LAND) { ctx.translate(1600, 1000); ctx.scale(GK, GK); ctx.translate(-790, -1770); } };
// 文字组整体平移：[x, y]，按镜头让左栏上下居中
const TXT = LAND ? [[54, 130], [54, 170], [54, 100], [54, 180], [54, 180], [54, 90]] : [[0, 0], [0, 0], [0, 0], [0, 0], [0, 0], [0, 0]];

// 杯子的位置：[秒, x(杯轴), y(杯底), 缩放, 缓动]
const KEYS = LAND ? [
  [0, 1390, 1700, .8], [0.95, 1390, 1005, .8, eOut],
  [3.0, 1390, 1005, .8], [3.45, 1390, 1010, .84, eInOut], [5.95, 1390, 1010, .87],
  [6.0, 1390, 1010, .87], [6.45, 1180, 1000, .8, eInOut], [8.95, 1180, 1000, .8],
  [9.0, 1180, 1000, .8], [9.45, 1390, 520 + 822 * 1.9, 1.9, eInOut], [11.45, 1390, 520 + 822 * 1.94, 1.94],
  [11.5, 1390, 520 + 822 * 1.94, 1.94], [11.85, HX(400), HY(1160), .62 * HK, eInOut], [11.95, HX(400), HY(1160), .62 * HK], [12.3, HX(400), HY(1420), .62 * HK, eIn], [13.55, HX(400), HY(1420), .62 * HK],
  [13.95, 1500, 1000, .84, eInOut], [15, 1500, 1000, .86],
] : [
  [0, 540, 2350, 1.0], [0.95, 540, 1780, 1.0, eOut],
  [3.0, 540, 1780, 1.0], [3.45, 540, 1800, 1.08, eInOut], [5.95, 540, 1800, 1.13],
  [6.0, 540, 1800, 1.13], [6.45, 370, 1770, .92, eInOut], [8.95, 370, 1770, .92],
  [9.0, 370, 1770, .92], [9.45, 540, 1080 + (971 - 149) * 2.0, 2.0, eInOut], [11.45, 540, 1080 + 822 * 2.04, 2.04],
  [11.5, 540, 1080 + 822 * 2.04, 2.04], [11.85, 400, 1160, .62, eInOut], [11.95, 400, 1160, .62], [12.3, 400, 1420, .62, eIn], [13.55, 400, 1420, .62],
  [13.95, 540, 1790, .9, eInOut], [15, 540, 1790, .92],
];
function cupAt(t) {
  if (t <= KEYS[0][0]) return KEYS[0].slice(1, 4);
  for (let i = 1; i < KEYS.length; i++) {
    const a = KEYS[i - 1], b = KEYS[i];
    if (t <= b[0]) { const e = (b[4] || (x => x))(inv(a[0], b[0], t)); return [lerp(a[1], b[1], e), lerp(a[2], b[2], e), lerp(a[3], b[3], e)]; }
  }
  return KEYS[KEYS.length - 1].slice(1, 4);
}
// 抠图坐标 → 画面坐标
const toScr = (P, px, py) => [P[0] + (px - CUP.ax) * P[2], P[1] + (py - CUP.by) * P[2]];

function drawCup(P, shadow = 1) {
  const [x, y, s] = P;
  if (shadow > 0) {   // 接触阴影
    ctx.save(); ctx.globalAlpha = .35 * shadow;
    const g = ctx.createRadialGradient(x, y, 0, x, y, 200 * s);
    g.addColorStop(0, 'rgba(30,38,48,.55)'); g.addColorStop(1, 'rgba(30,38,48,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.ellipse(x, y, 230 * s, 30 * s, 0, 0, TAU); ctx.fill(); ctx.restore();
  }
  ctx.drawImage(img, x - CUP.ax * s, y - CUP.by * s, img.width * s, img.height * s);
}

// 文字进出：本镜头内 lt，第 k 行错开；出场在镜头最后 .18 秒（最后一个镜头不出场）
function textAnim(t, shot, k = 0, delay = 0) {
  const t0 = SHOT[shot] + .08 + k * .12 + delay, t1 = SHOT[shot + 1];
  const pin = eOut(inv(t0, t0 + .4, t)), pout = shot === 5 ? 1 : 1 - inv(t1 - .18, t1, t);
  return { a: pin * pout, dy: (1 - pin) * 40 };
}
function text(str, x, y, size, o = {}) {
  ctx.font = `${o.w || 900} ${size}px ${F}`; ctx.textAlign = o.align || 'left'; ctx.textBaseline = 'alphabetic';
  ctx.fillStyle = o.color || C.ink; ctx.fillText(str, x, y); return ctx.measureText(str).width;
}
// 一行里分段上色：[[文字, 颜色], …]
function textRuns(runs, x, y, size, w = 900) {
  ctx.font = `${w} ${size}px ${F}`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  for (const [s, c] of runs) { ctx.fillStyle = c; ctx.fillText(s, x, y); x += ctx.measureText(s).width; }
  return x;
}
function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect(x, y, w, h, r); }
function pill(str, x, y, size, bg, fg, o = {}) {
  ctx.font = `${o.w || 700} ${size}px ${F}`; const tw = ctx.measureText(str).width, ph = size * 1.7, pw = tw + size * 1.4;
  rr(x, y - ph / 2, pw, ph, ph / 2); ctx.fillStyle = bg; ctx.fill();
  if (o.stroke) { ctx.lineWidth = 3; ctx.strokeStyle = o.stroke; ctx.stroke(); }
  ctx.fillStyle = fg; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(str, x + size * .7, y + size * .06);
  return pw;
}
// 瑞士排版的编号标签：「01 —— 保温」
function tag(num, label, t, shot) {
  const A = textAnim(t, shot, 0); ctx.save(); ctx.globalAlpha = A.a; ctx.translate(0, A.dy);
  const nw = text(num, 96, 236, 34, { w: 700, color: C.blue }), lx = 96 + nw + 18;
  ctx.strokeStyle = C.blue; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(lx, 224); ctx.lineTo(lx + 70 * eOut(inv(SHOT[shot] + .1, SHOT[shot] + .6, t)), 224); ctx.stroke();
  text(label, lx + 90, 236, 34, { w: 700, color: C.blue });
  ctx.restore();
}
function withA(A, fn) { ctx.save(); ctx.globalAlpha = A.a; ctx.translate(0, A.dy); fn(); ctx.restore(); }

// ---------- 背景 ----------
const GLOW = LAND ? [1390, 640] : [540, 1350];
function background(t) {
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  // 暖光：第 1 镜「热」，之后换成冷一点的雾蓝光
  const warm = 1 - inv(2.8, 3.4, t);
  const g = ctx.createRadialGradient(...GLOW, 0, ...GLOW, 760);
  g.addColorStop(0, `rgba(240,138,75,${.16 * warm})`); g.addColorStop(1, 'rgba(240,138,75,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const g2 = ctx.createRadialGradient(...GLOW, 0, ...GLOW, 800);
  g2.addColorStop(0, `rgba(74,110,150,${.10 * (1 - warm)})`); g2.addColorStop(1, 'rgba(74,110,150,0)');
  ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H);
  // 网格线：左边距和底部基线
  ctx.strokeStyle = 'rgba(30,38,48,.07)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(...(LAND ? [126, 100] : [72, 150])); ctx.lineTo(...(LAND ? [126, 980] : [72, 1790])); ctx.stroke();
}

// ---------- 第 1 镜 0–3：早上装的热咖啡，下午还是热的 ----------
function steam(P, t) {
  const p = inv(.7, 1.6, t), fade = 1 - inv(2.9, 3.25, t);
  if (p <= 0 || fade <= 0) return;
  const [tx, ty] = toScr(P, CUP.ax, CUP.top);
  ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = C.orange; ctx.lineWidth = 7;
  for (let k = -1; k <= 1; k++) {
    const x0 = tx + k * 62, len = 150 + (k === 0 ? 40 : 0), q = eOut(clamp(p * 1.2 - Math.abs(k) * .15));
    ctx.globalAlpha = .85 * fade;
    ctx.beginPath();
    for (let i = 0; i <= 40; i++) {
      const u = i / 40; if (u > q) break;
      const y = ty - 26 - u * len, x = x0 + Math.sin(u * 5.5 + t * 4 + k * 1.3) * 16 * (0.4 + u);
      i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    }
    ctx.stroke();
  }
  ctx.restore();
}
function clockRow(t) {
  const A = textAnim(t, 0, 2, .1);
  withA(A, () => {
    const cx = 132, cy = 600, r = 36;
    const p = eInOut(inv(.4, 1.9, t)), mins = 480 + p * 360;
    ctx.strokeStyle = C.ink; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
    const ha = (mins / 720) * TAU - Math.PI / 2, ma = (mins / 60) * TAU - Math.PI / 2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ha) * 18, cy + Math.sin(ha) * 18); ctx.stroke();
    ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(ma) * 27, cy + Math.sin(ma) * 27); ctx.stroke();
    const hh = Math.floor(mins / 60), mm = Math.floor(mins % 60);
    const lab = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
    text(lab, 190, 618, 50, { w: 700, color: p >= 1 ? C.orange : C.ink });
    // 「保温 6 小时以上」在时钟走完后弹出
    const q = inv(1.95, 2.35, t);
    if (q > 0) { ctx.save(); const s = eBack(q); ctx.translate(360, 600); ctx.scale(s, s); ctx.globalAlpha *= clamp(q * 3); pill('保温 6 小时以上', 0, 0, 40, C.orange, '#fff', { w: 900 }); ctx.restore(); }
  });
}
function shot1(t) {
  tag('01', '保温', t, 0);
  withA(textAnim(t, 0, 1), () => text('早上装的热咖啡，', 96, 380, 96));
  withA(textAnim(t, 0, 2, .55), () => textRuns([['下午还是', C.ink], ['热', C.orange], ['的', C.ink]], 96, 500, 96));
  clockRow(t);
}

// ---------- 第 2 镜 3–6：拾温随行杯 · 雾蓝色 ----------
function sweep(P, t) {   // 钢圈上一道扫光
  const p = inv(3.35, 4.15, t); if (p <= 0 || p >= 1) return;
  const [x0, y0] = toScr(P, CUP.ring[0], CUP.ring[1]), [x1, y1] = toScr(P, CUP.ring[2], CUP.ring[3]);
  ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, x1 - x0, y1 - y0); ctx.clip();
  const cx = lerp(x0 - 120, x1 + 120, eInOut(p));
  const g = ctx.createLinearGradient(cx - 90, 0, cx + 90, 0);
  g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.5, 'rgba(255,255,255,.85)'); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g; ctx.transform(1, 0, -.4, 1, 0, 0); ctx.fillRect(cx - 90 + (y0 + y1) * .2, y0, 180, y1 - y0); ctx.restore();
}
function badge(P, t) {   // 「新品」圆标
  const q = inv(3.55, 3.95, t), out = 1 - inv(5.82, 6.0, t); if (q <= 0 || out <= 0) return;
  const [bx, by] = toScr(P, 370, 60);
  ctx.save(); ctx.translate(bx + 40, by - 40); const s = eBack(q) * out; ctx.scale(s, s); ctx.rotate(-.18 + .04 * Math.sin(t * 3));
  ctx.fillStyle = C.orange; ctx.beginPath();
  for (let i = 0; i < 32; i++) { const a = i / 32 * TAU, r = i % 2 ? 84 : 96; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.font = `900 46px ${F}`; ctx.fillText('新品', 0, -8); ctx.font = `700 22px ${F}`; ctx.fillText('NEW', 0, 32);
  ctx.restore();
}
function shot2(t) {
  tag('NEW', '上新', t, 1);
  withA(textAnim(t, 1, 1), () => text('拾温随行杯', 96, 400, 132));
  withA(textAnim(t, 1, 2, .25), () => {
    ctx.fillStyle = C.blue; ctx.beginPath(); ctx.arc(118, 488, 22, 0, TAU); ctx.fill();
    text('雾蓝色', 158, 506, 52, { w: 700, color: C.grey });
  });
}

// ---------- 第 3 镜 6–9：450ml 刚好一大杯 ----------
// 倒满进度：数字和液面共用这一条，倒满那一刻数字正好 450
const fillP = t => eInOut(inv(6.35, 7.9, t));
// 透明玻璃杯：和随行杯同一比例尺，杯底对齐（随行杯杯底 y=1770）
const G = { cx: 790, yb: 1770, top: 1230, rT: 136, rB: 112, base: 28, k: .17 };
const gHalf = y => lerp(G.rB, G.rT, (G.yb - y) / (G.yb - G.top));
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
  const p = fillP(t), yIn = G.yb - G.base, yFull = G.top + 46, yl = lerp(yIn, yFull, p);
  ctx.save(); glassTf(); ctx.globalAlpha = A.a;
  // 接触阴影
  const sg = ctx.createRadialGradient(G.cx, G.yb, 0, G.cx, G.yb, 180);
  sg.addColorStop(0, 'rgba(30,38,48,.22)'); sg.addColorStop(1, 'rgba(30,38,48,0)');
  ctx.fillStyle = sg; ctx.beginPath(); ctx.ellipse(G.cx, G.yb, 190, 26, 0, 0, TAU); ctx.fill();
  // 杯身：一层很淡的玻璃色
  glassPath(); ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fill();
  // 后沿
  ctx.strokeStyle = 'rgba(30,38,48,.22)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(G.cx, G.top, G.rT, G.rT * G.k, 0, Math.PI, TAU); ctx.stroke();
  // 咖啡
  if (p > 0) {
    ctx.save(); glassPath(9, G.top, yIn); ctx.clip();
    const lg = ctx.createLinearGradient(0, yl, 0, yIn);
    lg.addColorStop(0, '#7A4A2A'); lg.addColorStop(1, '#3E2414');
    ctx.fillStyle = lg; ctx.fillRect(G.cx - G.rT, yl, G.rT * 2, yIn - yl + 40);
    // 液面：浅色的咖啡油脂，倒的时候轻轻晃
    const hw = gHalf(yl) - 9, pouring = 1 - inv(7.8, 8.2, t), wob = Math.sin(t * 22) * 3 * pouring;
    ctx.fillStyle = '#B27A4C'; ctx.beginPath(); ctx.ellipse(G.cx, yl + wob * .3, hw, hw * G.k, 0, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(232,196,150,.55)'; ctx.beginPath(); ctx.ellipse(G.cx - 14, yl - 2 + wob * .3, hw * .55, hw * G.k * .5, 0, 0, TAU); ctx.fill();
    ctx.restore();
  }
  // 倒下来的咖啡柱：顶部渐隐，像从画面上方倒下来；7.85 秒收住，尾巴落进杯里
  const s0 = 6.25, s1 = 7.85;
  if (t > s0 && t < s1 + .25) {
    const yTopS = t < s1 ? 760 : lerp(760, yl, eIn(inv(s1, s1 + .2, t)));
    const yBotS = Math.min(yl, lerp(760, yl, eOut(inv(s0, s0 + .18, t))));
    if (yBotS > yTopS) {
      const sw = 12 + 3 * Math.sin(t * 30), x0 = G.cx - 18;
      const cg = ctx.createLinearGradient(0, 760, 0, 900);
      cg.addColorStop(0, 'rgba(74,42,22,0)'); cg.addColorStop(1, 'rgba(74,42,22,1)');
      ctx.fillStyle = cg; ctx.beginPath();
      ctx.moveTo(x0 - sw / 2, yTopS); ctx.lineTo(x0 + sw / 2, yTopS);
      ctx.lineTo(x0 + sw * .38, yBotS); ctx.lineTo(x0 - sw * .38, yBotS); ctx.closePath(); ctx.fill();
      // 落点溅起的小水花
      if (t < s1 + .1 && yBotS >= yl - 1) {
        ctx.fillStyle = '#5A341C';
        for (let i = 0; i < 6; i++) {
          const ph = (t * 3.2 + i / 6) % 1, ang = Math.PI * (1.15 + .7 * (i / 5));
          ctx.globalAlpha = A.a * (1 - ph);
          ctx.beginPath(); ctx.arc(x0 + Math.cos(ang) * 40 * ph, yl - 6 + Math.sin(ang) * 30 * ph + 40 * ph * ph, 4, 0, TAU); ctx.fill();
        }
        ctx.globalAlpha = A.a;
      }
    }
  }
  // 倒满后杯口冒一点热气
  const st = inv(7.9, 8.3, t);
  if (st > 0) {
    ctx.strokeStyle = 'rgba(240,138,75,.75)'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    for (let k = -1; k <= 1; k += 2) {
      ctx.beginPath();
      for (let i = 0; i <= 24; i++) {
        const u = i / 24; if (u > eOut(st)) break;
        const y = G.top - 24 - u * 110, x = G.cx + k * 40 + Math.sin(u * 5 + t * 4 + k) * 12 * (.4 + u);
        i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  }
  // 前面：杯壁轮廓、前沿、厚杯底、高光
  ctx.strokeStyle = 'rgba(30,38,48,.38)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(G.cx - G.rT, G.top); ctx.lineTo(G.cx - G.rB, G.yb); ctx.ellipse(G.cx, G.yb, G.rB, G.rB * G.k, 0, Math.PI, 0, true); ctx.lineTo(G.cx + G.rT, G.top); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(G.cx, G.top, G.rT, G.rT * G.k, 0, 0, Math.PI); ctx.stroke();
  const hB = gHalf(yIn);
  ctx.fillStyle = 'rgba(255,255,255,.45)'; ctx.beginPath(); ctx.ellipse(G.cx, yIn, hB - 4, (hB - 4) * G.k, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(30,38,48,.18)'; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,.55)';
  ctx.beginPath(); ctx.moveTo(G.cx - G.rT + 26, G.top + 40); ctx.lineTo(G.cx - G.rB + 24, G.yb - 50); ctx.lineTo(G.cx - G.rB + 40, G.yb - 50); ctx.lineTo(G.cx - G.rT + 44, G.top + 40); ctx.closePath(); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.3)';
  ctx.fillRect(G.cx + G.rB - 34, G.top + 90, 8, G.yb - G.top - 170);
  ctx.restore();
}
function shot3(t) {
  tag('02', '容量', t, 2);
  const n = Math.round(450 * fillP(t));
  withA(textAnim(t, 2, 1), () => {
    const w = text(String(n), 90, 500, 230, { color: C.blue });
    text('ml', 90 + Math.max(w, 0) + 14, 500, 84, { w: 700, color: C.blue });
  });
  withA(textAnim(t, 2, 2, .3), () => text('刚好一大杯', 96, 640, 96));
}

// ---------- 第 4 镜 9–11.5：一键开盖，单手就能喝 ----------
function btnCallout(P, t) {
  const a = inv(9.4, 9.7, t) * (1 - inv(11.3, 11.5, t)); if (a <= 0) return;
  const [bx, by] = toScr(P, CUP.btn[0], CUP.btn[1]);
  ctx.save(); ctx.globalAlpha = a;
  ctx.strokeStyle = C.orange; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.arc(bx, by, 46, -Math.PI / 2, -Math.PI / 2 + TAU * eOut(inv(9.4, 9.85, t))); ctx.stroke();
  // 按下那一刻的脉冲
  for (const t0 of [9.9, 10.15]) {
    const q = inv(t0, t0 + .6, t);
    if (q > 0 && q < 1) { ctx.globalAlpha = a * (1 - q); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(bx, by, 46 + q * 90, 0, TAU); ctx.stroke(); }
  }
  ctx.globalAlpha = a;
  // 引线 + 标签
  const q = eOut(inv(9.75, 10.15, t)), ex = bx - 230, ey = by + 210;
  if (q > 0) {
    ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(bx - 34, by + 32); ctx.lineTo(lerp(bx - 34, ex, q), lerp(by + 32, ey, q)); ctx.stroke();
    ctx.fillStyle = C.orange; ctx.beginPath(); ctx.arc(bx - 34, by + 32, 7, 0, TAU); ctx.fill();
    if (q > .9) { ctx.save(); const s = eBack(inv(10.05, 10.35, t)); ctx.translate(ex, ey); ctx.scale(s, s); pill('一键', -120, 30, 44, '#fff', C.orange, { w: 900, stroke: C.orange }); ctx.restore(); }
  }
  ctx.restore();
}
function shot4(t) {
  tag('03', '开盖', t, 3);
  withA(textAnim(t, 3, 1), () => text('一键开盖，', 96, 380, 104));
  withA(textAnim(t, 3, 2, .35), () => text('单手就能喝', 96, 510, 104, { color: C.blue }));
}

// ---------- 第 5 镜 11.5–13.5：车载杯架放得下 ----------
const HOLD = { x: 400, x2: 690, y: 1330, rx: 136, ry: 36, d: 150 };
function holderA(t) { return inv(11.78, 11.98, t) * (1 - inv(13.5, 13.6, t)); }   // 杯子缩小、升到杯架上方之后才出现；离场要快
function holderBack(t) {
  const a = holderA(t); if (a <= 0) return;
  const { x: hx, x2, y, rx, ry, d } = HOLD, x = 545;
  ctx.save(); holderTf(); ctx.globalAlpha = a; ctx.strokeStyle = C.ink; ctx.lineWidth = 5; ctx.lineJoin = 'round';
  // 中控台面：一块透视的圆角板
  ctx.fillStyle = '#E2E6EA'; ctx.beginPath();
  ctx.moveTo(x - 380, y - 70); ctx.lineTo(x + 380, y - 70); ctx.quadraticCurveTo(x + 430, y - 70, x + 450, y + 40);
  ctx.lineTo(x + 470, y + 120); ctx.lineTo(x - 470, y + 120); ctx.lineTo(x - 450, y + 40); ctx.quadraticCurveTo(x - 430, y - 70, x - 380, y - 70);
  ctx.closePath(); ctx.fill(); ctx.stroke();
  // 杯架口：里面深一点
  for (const cx of [hx, x2]) { ctx.fillStyle = '#B9C2CC'; ctx.beginPath(); ctx.ellipse(cx, y, rx, ry, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
  // 空的那个杯孔里看得见杯底的弧线
  ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(30,38,48,.35)'; ctx.beginPath(); ctx.ellipse(x2, y + 20, rx * .8, ry * .6, 0, 0, Math.PI); ctx.stroke();
  ctx.restore();
}
function holderFront(t) {
  const a = holderA(t); if (a <= 0) return;
  const { x, y, rx, ry, d } = HOLD, X = 545;
  ctx.save(); holderTf(); ctx.globalAlpha = a;
  // 盖住杯子下半截：杯架口前半圈以下画成台面颜色（台面以下用前挡板）
  ctx.fillStyle = '#E2E6EA'; ctx.beginPath();
  ctx.ellipse(x, y, rx + 3, ry + 3, 0, 0, Math.PI); ctx.lineTo(x - rx - 3, y + 120); ctx.lineTo(x + rx + 3, y + 120); ctx.closePath(); ctx.fill();
  ctx.strokeStyle = C.ink; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, Math.PI); ctx.stroke();
  // 台面前沿和前挡板
  ctx.fillStyle = '#D3D9DF'; ctx.beginPath(); ctx.moveTo(X - 470, y + 120); ctx.lineTo(X + 470, y + 120); ctx.lineTo(X + 470, y + 190); ctx.lineTo(X - 470, y + 190); ctx.closePath(); ctx.fill(); ctx.stroke();
  text('车载杯架示意图', X + 460, y + 250, 28, { w: 400, color: C.grey, align: 'right' });
  ctx.restore();
}
function shot5(t) {
  tag('04', '车载', t, 4);
  withA(textAnim(t, 4, 1), () => text('车载杯架', 96, 380, 104));
  withA(textAnim(t, 4, 2, .3), () => textRuns([['放得下', C.blue]], 96, 510, 104));
}

// ---------- 第 6 镜 13.5–15：产品卡 ----------
function shot6(t) {
  withA(textAnim(t, 5, 0), () => text('拾温随行杯', 96, 330, 120));
  withA(textAnim(t, 5, 1), () => pill('新品上市', 96, 430, 46, C.orange, '#fff', { w: 900 }));
  const items = [['6h+', '保温'], ['450ml', '容量'], ['一键', '开盖'], ['车载', '杯架可放']];
  items.forEach(([a, b], i) => {
    const A = textAnim(t, 5, 2, i * .07);
    withA(A, () => {
      const x = 96 + i * 228, y = 530;
      rr(x, y, 204, 150, 22); ctx.fillStyle = '#fff'; ctx.fill();
      text(a, x + 102, y + 78, a.length > 3 ? 46 : 50, { w: 900, color: C.blue, align: 'center' });
      text(b, x + 102, y + 124, 28, { w: 400, color: C.grey, align: 'center' });
    });
  });
}

scene({
  id: 'G-057', name: '拾温随行杯 上新', dur: DUR, still: 8.4,
  fonts: ["400 60px 'Noto Sans SC'", "700 60px 'Noto Sans SC'", "900 60px 'Noto Sans SC'"],
  text: '早上装的热咖啡，下午还是热的保温6小时以上0123456789:拾温随行杯雾蓝色上新NEW新品容量ml刚好一大杯一键开盖，单手就能喝车载杯架放得下示意图新品上市h+可',
  async init() { img = await loadImage('cup.png'); return {}; },
  draw(c, t) {
    ctx = c;
    background(t);
    const P = cupAt(t), sh = shotOf(t);
    holderBack(t);
    drawCup(P, sh === 3 || sh === 4 ? 0 : 1);      // 特写和落进杯架时不画接触阴影
    if (sh <= 1) { steam(P, t); sweep(P, t); badge(P, t); }
    holderFront(t);
    if (sh === 3) btnCallout(P, t);
    if (sh === 2) glass(t);
    ctx.save(); ctx.translate(...TXT[sh]);
    [shot1, shot2, shot3, shot4, shot5, shot6][sh](t);
    ctx.restore();
  },
});
})();
