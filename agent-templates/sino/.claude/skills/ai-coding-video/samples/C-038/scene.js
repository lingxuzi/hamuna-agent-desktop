// C-038 科普扁平：饱和渐变、圆润的几何造型，每个东西都有亮边、月牙形暗部和 45° 长投影，前中后景按不同速度走。
// 四个分镜是一次连续放大：行星（0–2.25）→ 叶尖的水滴（2.25–4.5）→ 水滴里的微生物（4.5–6.75）→ 水分子聚成一滴水（6.75–9.75）。
// 转场不切：画面中间撑开一个圆镜头，外面的世界往外冲，里面的世界长大。底部标尺一直在，指针跟着尺度滑。
const Z1 = 2.25, Z2 = 4.5, Z3 = 6.75, U8 = SHORT / 1080;
scene({
  id: 'C-038', name: '科普扁平', dur: 9.75, still: 5.6,
  fonts: ["900 40px 'Noto Sans SC'", "700 40px 'Noto Sans SC'"],
  text: '一滴水里有什么？行星水滴微生物水分子1.3万千米5毫米0.2毫米0.3纳米约0.05毫升草履虫变形虫硅藻绿藻17万亿亿个水分子挤在这一滴水里0123456789',
  init() {
    const R = mulberry32(38);
    // 水滴形里排点：收尾时水分子的落点
    const drop = [], sp = LAND ? 84 : 98;
    for (let r = -5; r <= 5; r++) for (let c = -5; c <= 5; c++) { const x = (c + (r & 1) * .5) * sp, y = r * sp * .87; if (dropIn(x, y, LAND ? 285 : 345)) drop.push([x, y]); }
    return { stars: Array.from({ length: 130 }, () => [R() * W, R() * H, R() * 3 + 1, R()]), drop, far: Array.from({ length: 26 }, () => [R(), R(), R(), R()]) };
  },
  draw(ctx, t, s) {
    const shots = [space8, leaf8, micro8, mole8], cut = [Z1, Z2, Z3], h = .36;
    let k = 0; while (k < 3 && t >= cut[k] + h) k++;
    const at = i => t - (i ? cut[i - 1] - h : 0);
    if (k < 3 && t > cut[k] - h) {
      const z = inv(cut[k] - h, cut[k] + h, t), e = z * z * (3 - 2 * z), [fx, fy, r0] = FOC[k], g = Math.pow(LONG * .72 / r0, Math.pow(e, 1.25)), cx = lerp(fx, W / 2, e), cy = lerp(fy, H / 2, e), r = r0 * g * smooth(0, .22, z);
      ctx.save(); ctx.translate(cx, cy); ctx.scale(g, g); ctx.translate(-fx, -fy); shots[k](ctx, at(k), s, t); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.clip(); const q = lerp(.3, 1, eOutCubic(e)); ctx.translate(cx, cy); ctx.scale(q, q); ctx.translate(-W / 2, -H / 2); ctx.fillStyle = BG[k + 1]; ctx.fillRect(-W * 2, -H * 2, W * 5, H * 5); shots[k + 1](ctx, at(k + 1), s, t); ctx.restore();
      ctx.strokeStyle = '#FFF6E0'; ctx.lineWidth = 16 * U8 * (1 - e * .5); ctx.beginPath(); ctx.arc(cx, cy, r, 0, TAU); ctx.stroke();
      ctx.strokeStyle = 'rgba(255,246,224,.35)'; ctx.lineWidth = 8 * U8; ctx.beginPath(); ctx.arc(cx, cy, r * 1.08, 0, TAU); ctx.stroke();
    } else shots[k](ctx, at(k), s, t);
    ruler8(ctx, t);
  }
});

const BG = ['#1B1250', '#1E9E7A', '#0E7FB8', '#5A1E9C'];
// 每次放大对准的地方 [x, y, 圆镜头起始半径]：海面、水滴、草履虫的核
const FOC = LAND ? [[1210, 560, 60], [1130, 640, 120], [960, 500, 60]] : [[430, 1140, 60], [600, 1090, 130], [540, 930, 60]];
const disc = (ctx, x, y, r, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, Math.max(0, r), 0, TAU); ctx.fill(); };
const grad8 = (ctx, x0, y0, x1, y1, a, b) => { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, a); g.addColorStop(1, b); return g; };
const fillBG = (ctx, a, b) => { ctx.fillStyle = grad8(ctx, 0, 0, W * .4, H, a, b); ctx.fillRect(-W, -H, W * 3, H * 3); };
// 45° 长投影：一条和物体一样宽的带子，越远越淡
function shade8(ctx, x, y, r, len, c = '10,4,50', a = .32) { const g = ctx.createLinearGradient(x, y, x + len * .7, y + len * .7); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; const d = r * .707; ctx.beginPath(); ctx.moveTo(x - d, y + d); ctx.lineTo(x - d + len * .7, y + d + len * .7); ctx.lineTo(x + d + len * .7, y - d + len * .7); ctx.lineTo(x + d, y - d); ctx.fill(); }
// 圆球：渐变底、右下月牙暗部、左上亮边和高光点
function ball8(ctx, x, y, r, a, b, o = {}) {
  if (o.sh) shade8(ctx, x, y, r, o.sh, o.sc, o.sa);
  disc(ctx, x, y, r, grad8(ctx, x - r, y - r, x + r, y + r, a, b));
  ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip(); if (o.in) o.in(); ctx.fillStyle = o.dark || 'rgba(30,8,80,.26)'; ctx.beginPath(); ctx.arc(x, y, r * 1.2, 0, TAU); ctx.arc(x - r * .2, y - r * .2, r * 1.02, 0, TAU, true); ctx.fill('evenodd'); ctx.restore();
  ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.lineCap = 'round'; ctx.lineWidth = r * .055; ctx.beginPath(); ctx.arc(x, y, r * .87, Math.PI * 1.06, Math.PI * 1.42); ctx.stroke(); ctx.lineCap = 'butt';
}
const dropPath = (ctx, x, y, r) => { ctx.beginPath(); ctx.moveTo(x, y - r * 1.55); ctx.bezierCurveTo(x + r * .28, y - r * 1.05, x + r, y - r * .5, x + r, y + r * .08); ctx.arc(x, y + r * .08, r, 0, Math.PI); ctx.bezierCurveTo(x - r, y - r * .5, x - r * .28, y - r * 1.05, x, y - r * 1.55); };
function dropIn(x, y, r) { if (y > r * .08) return Math.hypot(x, y - r * .08) < r * .92; const v = (y + r * 1.4) / (r * 1.48); return v > 0 && Math.abs(x) < r * .92 * Math.pow(v, .92); }
const text8 = (ctx, txt, x, y, px, c = '#fff', al = 'left', w = 900) => { ctx.font = `${w} ${px}px 'Noto Sans SC'`; ctx.textAlign = al; ctx.fillStyle = c; ctx.fillText(txt, x, y); ctx.textAlign = 'left'; };
// 标签：引线从物体伸出来，胶囊牌弹开
function tag8(ctx, x0, y0, x1, y1, a, b, p, c) {
  if (p <= 0) return; const e = eOutCubic(clamp(p * 1.8)), q = eOutBack(clamp(p * 1.8 - .8), 1.4), px = LAND ? 34 : 42;
  ctx.strokeStyle = '#fff'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(lerp(x0, x1, e), lerp(y0, y1, e)); ctx.stroke(); disc(ctx, x0, y0, 11, '#fff'); if (q <= 0) return;
  ctx.font = `900 ${px}px 'Noto Sans SC'`; const wa = ctx.measureText(a).width, wb = b ? ctx.measureText(b).width + 26 : 0, w = wa + wb + 60, h = px * 1.8; ctx.save(); ctx.translate(x1, y1); ctx.scale(q, q);
  ctx.fillStyle = 'rgba(20,6,60,.25)'; rr(ctx, -w / 2 + 9, -h / 2 + 9, w, h, h / 2); ctx.fill(); ctx.fillStyle = '#fff'; rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill(); text8(ctx, a, -w / 2 + 30, px * .36, px, '#2A1660'); if (b) text8(ctx, b, w / 2 - 30, px * .36, px, c, 'right'); ctx.restore();
}

// 一、行星
function space8(ctx, u, s, t) {
  fillBG(ctx, '#1B1250', '#5A3FC8');
  for (const [x, y, r, p] of s.stars) { ctx.globalAlpha = .35 + .65 * Math.abs(Math.sin(t * 2 + p * 30)); disc(ctx, (x - t * 14 + W) % W, y, r, '#fff'); } ctx.globalAlpha = 1;
  const [ax, ay] = LAND ? [1850, 60] : [1010, 150];                                                 // 太阳：两圈光瓣反着转
  for (const [n, r, d, c] of [[14, 330, .16, 'rgba(255,180,70,.28)'], [10, 270, -.22, 'rgba(255,200,80,.5)']]) { ctx.fillStyle = c; ctx.beginPath(); for (let i = 0; i < n * 2; i++) { const a = i * Math.PI / n + t * d; ctx.lineTo(ax + Math.cos(a) * (i % 2 ? r * .8 : r), ay + Math.sin(a) * (i % 2 ? r * .8 : r)); } ctx.fill(); }
  disc(ctx, ax, ay, 190, grad8(ctx, ax - 190, ay - 190, ax + 190, ay + 190, '#FFE27A', '#FF9F3F'));
  const x = LAND ? 1290 : 540, y = LAND ? 520 : 1060, r = (LAND ? 340 : 400) * eOutBack(inv(0, .7, u), 1.3), sc = r / 340;
  const ma = t * 1.05 + 2.6, mx = x + Math.cos(ma) * r * (LAND ? 1.42 : 1.2), my = y + Math.sin(ma) * r * .5, moon = () => ball8(ctx, mx, my, 52 * sc, '#FFE9C8', '#F7A9A0', { in() { disc(ctx, mx - 12, my + 10, 11, 'rgba(190,80,110,.35)'); disc(ctx, mx + 16, my - 12, 8, 'rgba(190,80,110,.35)'); } });
  if (Math.sin(ma) < 0) moon();
  shade8(ctx, x, y, r, 1500, '8,2,50', .5);
  ball8(ctx, x, y, r, '#4FE0F5', '#2456E0', { dark: 'rgba(20,10,90,.42)', in() {                    // 陆地：几团圆拼成，跟着自转往左走
    ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
    for (let k = -1; k < 3; k++) { const ox = k * 760 - ((t * 70) % 760); for (const [c, d] of [['#1FA77E', 10], ['#5FE08A', 0]]) { ctx.fillStyle = c; for (const [bx, by, br] of [[40, -190, 90], [130, -150, 74], [90, -80, 62], [-20, -120, 50], [330, 60, 96], [420, 120, 80], [360, 170, 66], [300, 140, 50], [560, -130, 60], [620, -96, 46], [90, 190, 54], [150, 214, 40]]) { ctx.beginPath(); ctx.arc(bx + ox + d, by + d, br, 0, TAU); ctx.fill(); } } }
    for (let k = -1; k < 3; k++) { const ox = k * 760 - ((t * 120) % 760); ctx.fillStyle = 'rgba(255,255,255,.92)'; for (const [bx, by, w] of [[0, -230, 200], [60, -196, 150], [360, -40, 230], [300, -6, 160], [200, 130, 190], [250, 164, 240], [560, 220, 180]]) { rr(ctx, bx + ox, by, w, 34, 17); ctx.fill(); } }
    ctx.restore(); } });
  if (Math.sin(ma) >= 0) moon();
  const f = FOC[0], fp = inv(1.2, 1.7, u); if (fp > 0 && u < Z1 - .3) { ctx.strokeStyle = '#FFF6E0'; ctx.lineWidth = 9; ctx.setLineDash([26, 16]); ctx.lineDashOffset = -t * 60; ctx.beginPath(); ctx.arc(f[0], f[1], f[2] * lerp(2.4, 1, eOutBack(fp)), 0, TAU); ctx.stroke(); ctx.setLineDash([]); }
  const T = LAND ? ['一滴水里', '有什么？'] : ['一滴水里', '有什么？']; T.forEach((q, i) => { const e = eOutBack(inv(.25 + i * .16, .7 + i * .16, u), 1.3); ctx.save(); ctx.translate(LAND ? 130 : 80, (LAND ? 480 : 330) + i * (LAND ? 170 : 190)); ctx.scale(e, e); text8(ctx, q, 7, 9, LAND ? 146 : 168, 'rgba(10,2,50,.45)'); text8(ctx, q, 0, 0, LAND ? 146 : 168, i ? '#FFD94F' : '#fff'); ctx.restore(); });
}

// 二、叶尖的水滴
function leaf8(ctx, u, s, t) {
  fillBG(ctx, '#FFE27A', '#1E9E7A');
  for (const [a, b, c, d] of s.far) disc(ctx, a * W * 1.2 - 100 - u * 30 * c, b * H, (40 + c * 130) * U8, d > .5 ? 'rgba(255,255,255,.13)' : 'rgba(20,120,90,.14)');
  const [fx, fy] = FOC[1], sw = Math.sin(u * 2.6) * .02;
  // 远处的草
  for (let k = 0; k < 9; k++) { const x = (k + .3) * W / 8.4 - 60, h = (LAND ? 360 : 560) + 200 * hash1(k), a = Math.sin(t * 1.6 + k) * 26; ctx.fillStyle = k % 2 ? '#3FC08A' : '#2FAE80'; ctx.beginPath(); ctx.moveTo(x - 40, H + 40); ctx.quadraticCurveTo(x - 30, H - h * .5, x + a, H - h); ctx.quadraticCurveTo(x + 46, H - h * .5, x + 56, H + 40); ctx.fill(); }
  ctx.save(); ctx.translate(-60, LAND ? 160 : 420); ctx.rotate(sw - (1 - eOutBack(inv(0, .8, u), 1.2)) * .25);
  const X = fx + 60, Y = fy - (LAND ? 160 : 420) - (LAND ? 215 : 235), L = (o = 0) => { ctx.beginPath(); ctx.moveTo(-80, -60 + o); ctx.bezierCurveTo(X * .3, -260 + o, X * .85, -120 + o, X, Y + o); ctx.bezierCurveTo(X * .72, Y + 170 + o, X * .22, Y + 190 + o, -80, 160 + o); ctx.closePath(); };
  ctx.save(); ctx.translate(70, 90); L(); ctx.fillStyle = 'rgba(8,70,70,.2)'; ctx.fill(); ctx.restore();
  L(); ctx.fillStyle = grad8(ctx, 0, -200, X, Y + 100, '#8DF07A', '#1FA86A'); ctx.fill(); ctx.save(); ctx.clip();
  ctx.fillStyle = 'rgba(0,90,80,.28)'; ctx.beginPath(); ctx.moveTo(-80, 40); ctx.quadraticCurveTo(X * .5, -20, X, Y); ctx.lineTo(X, Y + 400); ctx.lineTo(-80, Y + 400); ctx.fill();
  ctx.strokeStyle = 'rgba(230,255,200,.75)'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(-80, 40); ctx.quadraticCurveTo(X * .5, -20, X, Y); ctx.stroke(); ctx.lineWidth = 7; for (let k = 1; k < 7; k++) { const v = k / 7, a = lerp(lerp(-80, X * .5, v), lerp(X * .5, X, v), v), b = lerp(lerp(40, -20, v), lerp(-20, Y, v), v); const ta = Math.atan2(lerp(-60, Y + 20, v), lerp(X * .5 + 80, X * .5, v)), ve = (g, l) => { ctx.moveTo(a, b); ctx.quadraticCurveTo(a + Math.cos(ta + g * .9) * l * .5, b + Math.sin(ta + g * .9) * l * .5, a + Math.cos(ta + g * .72) * l, b + Math.sin(ta + g * .72) * l); }; ctx.beginPath(); ve(-1, 230); ve(1, 230); ctx.stroke(); } ctx.restore();
  // 瓢虫沿叶脉走
  { const v = lerp(.12, .56, inv(0, 2.8, u)), a = lerp(lerp(-80, X * .5, v), lerp(X * .5, X, v), v), b = lerp(lerp(40, -20, v), lerp(-20, Y, v), v) - 34; ctx.save(); ctx.translate(a, b); ctx.rotate(.02 + v * .25); const k = LAND ? 1 : 1.1; ctx.scale(k, k); ctx.strokeStyle = '#2A1240'; ctx.lineWidth = 8; ctx.lineCap = 'round'; for (let i = 0; i < 3; i++) { const g = Math.sin(t * 18 + i * 2) * 10; ctx.beginPath(); ctx.moveTo(-34 + i * 32, 10); ctx.lineTo(-38 + i * 34 + g, 42); ctx.stroke(); } ctx.lineCap = 'butt'; disc(ctx, 62, -4, 26, '#2A1240'); disc(ctx, 72, -10, 6, '#fff'); ctx.fillStyle = grad8(ctx, -60, -70, 50, 30, '#FF7A5C', '#D9264E'); ctx.beginPath(); ctx.arc(0, 14, 66, Math.PI, 0); ctx.closePath(); ctx.fill(); for (const [p, q, r] of [[-34, -8, 11], [2, -26, 12], [32, -4, 10], [-4, 4, 8]]) disc(ctx, p, q, r, '#2A1240'); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(0, 14, 54, Math.PI * 1.12, Math.PI * 1.42); ctx.stroke(); ctx.restore(); }
  ctx.restore();
  // 水滴：先鼓起来，再挂着晃；里面是倒过来的小风景
  const r = (LAND ? 150 : 165) * eOutElastic(inv(.35, 1.5, u)), sx = 1 + Math.sin(u * 7) * .025; if (r > 1) {
    const y = fy + r * .1 - (1 - r / (LAND ? 150 : 165)) * 150; shade8(ctx, fx, y, r, 1100, '0,60,70', .28);
    ctx.save(); ctx.translate(fx, fy - r * 1.4); ctx.scale(sx, 1 / sx); ctx.translate(-fx, -(fy - r * 1.4)); dropPath(ctx, fx, y, r); ctx.fillStyle = grad8(ctx, fx - r, y - r, fx + r, y + r, '#C8FBFF', '#1E8FE0'); ctx.fill(); ctx.save(); ctx.clip();
    ctx.fillStyle = 'rgba(40,190,130,.55)'; ctx.beginPath(); ctx.arc(fx, y - r * 1.25, r * 1.25, 0, TAU); ctx.fill(); disc(ctx, fx + r * .3, y + r * .5, r * .2, 'rgba(255,226,122,.85)'); ctx.fillStyle = 'rgba(10,50,150,.32)'; ctx.beginPath(); ctx.arc(fx, y, r * 1.9, 0, TAU); ctx.arc(fx - r * .22, y - r * .1, r * 1.02, 0, TAU, true); ctx.fill('evenodd'); ctx.restore();
    ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineWidth = r * .09; ctx.beginPath(); ctx.arc(fx, y + r * .08, r * .78, Math.PI * .98, Math.PI * 1.28); ctx.stroke(); ctx.lineCap = 'butt'; disc(ctx, fx - r * .42, y - r * .72, r * .07, '#fff'); ctx.restore();
  }
  LAND ? tag8(ctx, fx + 100, fy - 40, fx + 420, fy - 210, '1 滴水', '约 0.05 毫升', inv(1, 1.6, u), '#1E8FE0') : tag8(ctx, fx + 20, fy + 130, 560, fy + 300, '1 滴水', '约 0.05 毫升', inv(1, 1.6, u), '#1E8FE0');
}

// 三、水滴里的微生物
function micro8(ctx, u, s, t) {
  fillBG(ctx, '#2FD6D0', '#1546B8');
  for (let k = 0; k < 5; k++) { ctx.fillStyle = 'rgba(255,255,255,.07)'; const x = W * (.1 + k * .22) + Math.sin(t + k) * 40; ctx.beginPath(); ctx.moveTo(x, -50); ctx.lineTo(x + 130 * U8, -50); ctx.lineTo(x - LONG * .1, H + 50); ctx.lineTo(x - LONG * .1 - 260 * U8, H + 50); ctx.fill(); }
  for (const [a, b, c, d] of s.far) { const y = ((b * 1.2 - t * (.03 + c * .05)) % 1.2 + 1.2) % 1.2 * H - 60, r = (10 + d * 30) * U8, x = a * W + Math.sin(t * 1.4 + c * 9) * 20; disc(ctx, x, y, r, 'rgba(255,255,255,.14)'); ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(x, y, r * .75, Math.PI, Math.PI * 1.5); ctx.stroke(); }
  const G = LAND ? { am: [1480, 330, 1], di: [[330, 730, 1], [1690, 780, .8], [560, 210, .7]], al: [1210, 830, 0], pa: 1.12 } : { am: [800, 420, 1.05], di: [[230, 1330, 1.05], [880, 1370, .9], [180, 700, .75]], al: [560, 1560, 0], pa: 1.12 };
  // 绿藻：一串圆角方块
  ctx.save(); ctx.translate(G.al[0], G.al[1]); ctx.rotate(-.12 + Math.sin(t * .8) * .04); for (let i = -3; i <= 3; i++) { const y = Math.sin(t * 2 + i * .7) * 16; shade8(ctx, i * 84, y, 34, 260, '0,20,90', .2); ctx.fillStyle = grad8(ctx, i * 84 - 40, y - 34, i * 84 + 40, y + 34, '#C6F56A', '#3DB85A'); rr(ctx, i * 84 - 40, y - 34, 80, 68, 20); ctx.fill(); disc(ctx, i * 84 - 8, y - 4, 13, '#1F8A52'); ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(i * 84 - 24, y - 25); ctx.lineTo(i * 84 + 14, y - 25); ctx.stroke(); } ctx.restore();
  // 硅藻：梭形壳，肋纹对称
  G.di.forEach(([x, y, k], n) => { ctx.save(); ctx.translate(x + Math.sin(t + n) * 18, y + Math.cos(t * .9 + n) * 14); shade8(ctx, 0, 0, 70 * k, 460, '0,20,90', .22); ctx.rotate(-.6 + n * .9 + t * .15); ctx.scale(k, k); const sh = () => { ctx.beginPath(); ctx.moveTo(-170, 0); ctx.quadraticCurveTo(0, -128, 170, 0); ctx.quadraticCurveTo(0, 128, -170, 0); }; sh(); ctx.fillStyle = grad8(ctx, -120, -60, 120, 60, '#FFE27A', '#FF9238'); ctx.fill(); ctx.save(); ctx.clip(); ctx.strokeStyle = 'rgba(190,70,20,.55)'; ctx.lineWidth = 7; for (let i = -6; i <= 6; i++) { ctx.beginPath(); ctx.moveTo(i * 24, -14); ctx.lineTo(i * 26, -80); ctx.moveTo(i * 24, 14); ctx.lineTo(i * 26, 80); ctx.stroke(); } ctx.fillStyle = '#FFF3C0'; ctx.fillRect(-130, -5, 260, 10); ctx.restore(); ctx.restore(); });
  // 变形虫：边缘按正弦鼓出伪足
  { const [x, y, k] = G.am; const amp = a => (120 + 34 * Math.sin(a * 3 + t * 1.6) + 22 * Math.sin(a * 5 - t * 2.1)) * k; shade8(ctx, x, y, 110 * k, 700, '0,20,90', .24); ctx.beginPath(); for (let i = 0; i <= 80; i++) { const a = i / 80 * TAU; ctx.lineTo(x + Math.cos(a) * amp(a), y + Math.sin(a) * amp(a)); } ctx.fillStyle = grad8(ctx, x - 120, y - 120, x + 120, y + 120, '#FF9FB8', '#F0407A'); ctx.fill(); ctx.strokeStyle = 'rgba(255,235,240,.8)'; ctx.lineWidth = 7; ctx.beginPath(); for (let i = 41; i < 58; i++) { const a = i / 80 * TAU; ctx.lineTo(x + Math.cos(a) * (amp(a) - 16), y + Math.sin(a) * (amp(a) - 16)); } ctx.stroke(); ball8(ctx, x + 18, y + 14, 36 * k, '#FFE0A0', '#FF9A5A'); disc(ctx, x - 50, y - 26, 13, '#FFD0DC'); disc(ctx, x - 20, y + 66, 10, '#FFD0DC'); disc(ctx, x + 66, y - 30, 9, '#FFD0DC'); }
  // 草履虫：从左游进来，纤毛一波波划水
  { const e = eOutCubic(inv(.2, 2.1, u)), [fx, fy] = FOC[2], x = lerp(fx - (LAND ? 900 : 700), fx, e) - 20, y = fy + Math.sin((1 - e) * 5) * 90 + Math.sin(t * 2.4) * 8, rot = Math.cos((1 - e) * 5) * (1 - e) * .5 - .16, k = G.pa * (LAND ? 1 : .98);
    const P = a => { const c = Math.cos(a), q = Math.sin(a); return [c * 310, q * (112 + 22 * c) + 26 * Math.sin(c * 2.2)]; };
    ctx.save(); ctx.translate(x, y); shade8(ctx, 0, 0, 200 * k, 900, '0,20,90', .28); ctx.rotate(rot); ctx.scale(k, k);
    ctx.strokeStyle = '#E6F0FF'; ctx.lineWidth = 6; ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, [px, py] = P(a), [qx, qy] = P(a + .01), n = Math.atan2(qy - py, qx - px) - Math.PI / 2 + Math.sin(t * 16 - i * .55) * .55 + .3; ctx.moveTo(px, py); ctx.lineTo(px + Math.cos(n) * 34, py + Math.sin(n) * 34); } ctx.stroke(); ctx.lineCap = 'butt';
    const body = (q = 1) => { ctx.beginPath(); for (let i = 0; i <= 72; i++) { const [px, py] = P(i / 72 * TAU); ctx.lineTo(px * q, py * q); } ctx.closePath(); }; body(); ctx.fillStyle = grad8(ctx, -260, -120, 260, 120, '#D9C2FF', '#7A4BE8'); ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = 'rgba(50,10,130,.3)'; ctx.beginPath(); ctx.ellipse(10, 74, 330, 96, 0, 0, TAU); ctx.ellipse(-30, -10, 340, 128, 0, 0, TAU, true); ctx.fill('evenodd'); ctx.restore();
    ctx.strokeStyle = 'rgba(80,30,170,.55)'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(70, -108); ctx.quadraticCurveTo(76, -30, -14, 6); ctx.stroke(); ctx.lineCap = 'butt';
    for (const [vx, n] of [[-196, 0], [196, 1.6]]) { const b = .7 + .3 * Math.sin(t * 5 + n); ctx.fillStyle = '#A8F0FF'; ctx.beginPath(); for (let i = 0; i < 16; i++) { const a = i * TAU / 16, r = i % 2 ? 17 : 40 * b; ctx.lineTo(vx + Math.cos(a) * r, 6 + Math.sin(a) * r); } ctx.fill(); disc(ctx, vx, 6, 15, '#fff'); }
    for (const [a, b, r, c] of [[-110, -50, 17, '#8AF0B0'], [-120, 46, 14, '#FFD94F'], [120, 52, 18, '#8AF0B0'], [128, -46, 13, '#FFD94F'], [-60, 74, 11, '#FF9FB8']]) ball8(ctx, a, b, r, c, c);
    ball8(ctx, 20, 6, 62, '#FFB46B', '#F0407A'); ball8(ctx, 74, 48, 18, '#FFE27A', '#FF9238'); body(.92); ctx.strokeStyle = 'rgba(255,255,255,.65)'; ctx.lineWidth = 9; ctx.setLineDash([300, 5000]); ctx.lineDashOffset = -940; ctx.stroke(); ctx.setLineDash([]); ctx.restore();
    const p = inv(1.35, 1.95, u); LAND ? tag8(ctx, x - 120, y - 120, x - 300, y - 230, '草履虫', '0.2 毫米', p, '#7A4BE8') : tag8(ctx, x - 100, y + 130, 360, y + 260, '草履虫', '0.2 毫米', p, '#7A4BE8');
    if (LAND) tag8(ctx, G.am[0] + 60, G.am[1] - 90, G.am[0] + 160, G.am[1] - 190, '变形虫', '', inv(.7, 1.3, u)); else tag8(ctx, G.am[0] - 90, G.am[1] - 70, 460, 250, '变形虫', '', inv(.7, 1.3, u));
    if (LAND) tag8(ctx, 330, 760, 270, 870, '硅藻', '', inv(.9, 1.5, u)); else tag8(ctx, 230, 1350, 230, 1480, '硅藻', '', inv(.9, 1.5, u)); }
}

// 四、水分子：先满屏乱撞，再聚成一滴水
function mole8(ctx, u, s, t) {
  fillBG(ctx, '#FF5C9A', '#4B1FA8');
  for (const [a, b, c, d] of s.far) { const r = (16 + c * 34) * U8, x = ((a + t * .02 * (d - .5)) % 1) * W * 1.1, y = b * H; ctx.globalAlpha = .16; disc(ctx, x, y, r, '#fff'); disc(ctx, x + r * .9, y + r * .6, r * .6, '#fff'); disc(ctx, x - r * .9, y + r * .6, r * .6, '#fff'); } ctx.globalAlpha = 1;
  const e0 = u - 1.25, [cx, cy] = LAND ? [1390, 530] : [540, 690], n = s.drop.length, P = [];
  for (let i = 0; i < n; i++) {
    const a = hash1(i + 3) * TAU, q = eInOutCubic(inv(e0 >= 0 ? 0 : 0, 1, clamp((e0 - hash1(i + 40) * .28) / .75))), gx = W * (.04 + .92 * ((i * .618034) % 1)), gy = H * (.03 + .84 * ((i + .5) / n));
    const x = lerp(gx + Math.sin(t * 2.1 + a) * 60 + Math.cos(t * 1.3 + a * 3) * 40, cx + s.drop[i][0] + Math.sin(t * 5 + a) * 4, q), y = lerp(gy + Math.cos(t * 1.9 + a * 2) * 56, cy + s.drop[i][1] + Math.cos(t * 5 + a) * 4, q);
    P.push([x, y, a + t * (1.4 + hash1(i)) * (1 - q * .7), lerp(.62 + hash1(i + 9) * .75, LAND ? .56 : .64, q), q, i]);
  }
  const done = smooth(1.75, 2.3, u); if (done > 0) { shade8(ctx, cx, cy, LAND ? 300 : 370, 1500 * done, '30,0,90', .3); dropPath(ctx, cx, cy, (LAND ? 325 : 415) * lerp(.9, 1, eOutBack(done))); ctx.globalAlpha = done; ctx.fillStyle = grad8(ctx, cx - 350, cy - 400, cx + 350, cy + 400, 'rgba(150,225,250,.93)', 'rgba(48,96,226,.93)'); ctx.fill(); ctx.strokeStyle = 'rgba(255,255,255,.85)'; ctx.lineWidth = 10; ctx.stroke(); ctx.globalAlpha = 1; }
  // 氢键：靠得近的连虚线
  ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.lineWidth = 5; ctx.setLineDash([4, 12]); ctx.lineCap = 'round'; ctx.beginPath(); for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) if (Math.hypot(P[i][0] - P[j][0], P[i][1] - P[j][1]) < (P[i][4] > .9 ? (LAND ? 94 : 110) : 230)) { ctx.moveTo(P[i][0], P[i][1]); ctx.lineTo(P[j][0], P[j][1]); } ctx.stroke(); ctx.setLineDash([]); ctx.lineCap = 'butt';
  P.sort((a, b) => a[3] - b[3] || a[5] - b[5]);
  for (const [x, y, a, k, q] of P) { const R = 50 * k; if (q < .5) shade8(ctx, x, y, R, 260 * k, '40,0,90', .3 * (1 - q * 2)); for (const d of [-.91, .91]) ball8(ctx, x + Math.cos(a + d) * R * 1.12, y + Math.sin(a + d) * R * 1.12, R * .6, '#FFFFFF', '#C9DBFF', { dark: 'rgba(60,40,160,.25)' }); ball8(ctx, x, y, R, '#FF9A5A', '#F0305C'); }
  const p = eOutBack(inv(1.9, 2.3, u), 1.3); if (p > 0) {
    const num = Math.max(1, Math.round(17 * eOutCubic(inv(1.9, 2.55, u)))), x = LAND ? 110 : W / 2, y = LAND ? 480 : 1360, al = LAND ? 'left' : 'center', A = LAND ? 168 : 196, B = LAND ? 66 : 76;
    ctx.save(); ctx.translate(x, y); ctx.scale(p, p); text8(ctx, `${num} 万亿亿`, 8, 10, A, 'rgba(40,0,90,.4)', al); text8(ctx, `${num} 万亿亿`, 0, 0, A, '#FFE45C', al); ctx.restore();
    const e = eOutCubic(inv(2.15, 2.5, u)); ctx.globalAlpha = e; text8(ctx, LAND ? '个水分子，' : '个水分子，挤在这一滴里', x, y + B * 1.75 + (1 - e) * 40, B, '#fff', al); if (LAND) text8(ctx, '挤在这一滴里', x, y + B * 3.1 + (1 - e) * 40, B, '#fff', al); ctx.globalAlpha = 1;
  }
}

// 底部标尺：四个尺度，指针跟着放大往右滑
function ruler8(ctx, t) {
  const N = ['行星', '水滴', '微生物', '水分子'], S8 = ['1.3 万千米', '5 毫米', '0.2 毫米', '0.3 纳米'], C = ['#4FC3FF', '#2FB88A', '#7A4BE8', '#F0407A'];
  const e = eOutBack(inv(.5, 1, t), 1.2); if (e <= 0) return; let v = 0; [Z1, Z2, Z3].forEach(z => { v += eInOutCubic(inv(z - .36, z + .36, t)); });
  const w = LAND ? 1060 : 960, h = LAND ? 74 : 92, x0 = (W - w) / 2, y0 = (LAND ? 972 : 1690) + (1 - e) * 260, cw = w / 4, px = LAND ? 32 : 40;
  ctx.fillStyle = 'rgba(16,6,60,.3)'; rr(ctx, x0 + 8, y0 + 10, w, h, h / 2); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.95)'; rr(ctx, x0, y0, w, h, h / 2); ctx.fill();
  const i = Math.round(v); ctx.fillStyle = C[i]; rr(ctx, x0 + 7 + v * (cw - 0) * (w - 14 - cw) / (w - cw), y0 + 7, cw, h - 14, h / 2 - 7); ctx.fill();
  N.forEach((n, k) => text8(ctx, n, x0 + 7 + (k * (w - 14 - cw) / 3) + cw / 2, y0 + h / 2 + px * .36, px, Math.abs(v - k) < .5 ? '#fff' : '#8A7FB0', 'center'));
  const q = 1 - Math.min(1, Math.abs(v - i) * 4), bx = x0 + 7 + i * (w - 14 - cw) / 3 + cw / 2; if (q > 0) { ctx.save(); ctx.translate(bx, y0 - (LAND ? 34 : 42)); ctx.scale(q, q); ctx.font = `900 ${px}px 'Noto Sans SC'`; const tw = ctx.measureText(S8[i]).width + 44; ctx.fillStyle = '#2A1660'; rr(ctx, -tw / 2, -px * .8, tw, px * 1.6, px * .8); ctx.fill(); ctx.beginPath(); ctx.moveTo(-14, px * .75); ctx.lineTo(0, px * .75 + 16); ctx.lineTo(14, px * .75); ctx.fill(); text8(ctx, S8[i], 0, px * .36, px, '#FFE45C', 'center'); ctx.restore(); }
}
