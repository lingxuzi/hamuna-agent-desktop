// 四个分镜：几何海报 → 黑圆点涨满画面，接一台圆方三角的小机器（球滚下坡、压翘板、把方块弹起来）
// → 方块冲镜头变成蓝底，「点、线、面」依次长出来 → 面铺满成网格，每拍转一格的图案墙。
// C-031 包豪斯：只用圆、方、三角和红黄蓝黑，按网格定位；每个形状从画外用指数缓动猛冲进来、急停在格线上，
// 叠在一起的部分正片叠底出第三种颜色，最后标题从裁切框里升起。由 opus40 的同名场景改写，横屏重新构图。
scene({
  id: 'C-031', name: '包豪斯', dur: 9.75, still: 2.4,
  fonts: ["900 40px 'Noto Sans SC'", "40px 'Bebas Neue'"],
  text: '形式追随功能BAUHAUS点线面包豪斯',
  init() { return { paper: makePaper('#EEE6D3', { seed: 111, blot: 8, grain: 12 }) }; },
  draw(ctx, t, s) {
    if (t < B1) {
      this.poster(ctx, t, s);
      const k = eInCubic(inv(B1 - .36, B1 - .02, t));                    // 黑圆点涨满画面
      if (k > 0) { const d = LAND ? [1580, 210] : [900, 420]; ctx.fillStyle = '#161616'; ctx.beginPath(); ctx.arc(d[0], d[1], lerp(62, LONG * 1.15, k), 0, TAU); ctx.fill(); }
    } else if (t < B2) machine(ctx, t - B1);
    else if (t < B3) pointLine(ctx, t - B2, s);
    else pattern(ctx, t - B3, s);
  },
  poster(ctx, t, s) {
    ctx.drawImage(s.paper, 0, 0, W, H);
    ctx.strokeStyle = 'rgba(0,0,0,.08)'; ctx.lineWidth = 2;
    for (let x = 60; x < W; x += 160) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
    for (let y = 40; y < H; y += 160) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
    const ein = (d, dur = .5) => eOutExpo(inv(d, d + dur, t));
    const red = '#DD3326', blue = '#1D4E9E', yel = '#F2C230', blk = '#161616';
    // 构图：竖屏沿用原版；横屏图形块排在左半和中间，竖条居中偏左，标题和副标题放到右下，红线贯穿底部
    const P = LAND ? { ci: [400, 400], bar: [880, 60], sq: [1240, 380], tri: [600, 740], dot: [1580, 210], ln: [80, 1010, 1840], hd: [1010, 880], sub: [1016, 955] }
                   : { ci: [380, 560], bar: [700, 180], sq: [860, 900], tri: [320, 1120], dot: [900, 420], ln: [80, 1730, 1000], hd: [70, 1650], sub: [76, 1800] };
    // red/black split circle
    let e = ein(0); ctx.save(); ctx.translate(lerp(-400, P.ci[0], e), P.ci[1]); ctx.rotate(eInOutCubic(inv(1.5, 1.9, t)) * Math.PI / 2);
    ctx.beginPath(); ctx.arc(0, 0, 240, 0, TAU); ctx.fillStyle = red; ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, 240, -Math.PI / 2, Math.PI / 2); ctx.fillStyle = blk; ctx.fill(); ctx.restore();
    // black bar
    e = ein(.15); ctx.fillStyle = blk; ctx.fillRect(P.bar[0], lerp(-1000, P.bar[1], e), 70, 960);
    ctx.save(); ctx.translate(P.bar[0] + 35, lerp(-1000, P.bar[1], e) + 40); ctx.rotate(Math.PI / 2); ctx.fillStyle = '#EEE6D3'; ctx.font = "900 46px 'Noto Sans SC'"; ctx.fillText('形式追随功能', 0, 16); ctx.restore();
    // blue square
    e = ein(.3); ctx.save(); ctx.translate(lerp(W + 420, P.sq[0], e), P.sq[1]); ctx.rotate((1 - e) * Math.PI / 4 + eInOutCubic(inv(2.25, 2.6, t)) * Math.PI / 2); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = blue; ctx.fillRect(-160, -160, 320, 320); ctx.restore();
    // yellow triangle
    e = ein(.45); ctx.save(); ctx.translate(P.tri[0], lerp(H + 380, P.tri[1], e)); ctx.globalCompositeOperation = 'multiply';
    ctx.beginPath(); ctx.moveTo(0, -230); ctx.lineTo(250, 190); ctx.lineTo(-250, 190); ctx.closePath(); ctx.fillStyle = yel; ctx.fill(); ctx.restore();
    // small black circle and red line
    e = ein(.6); ctx.beginPath(); ctx.arc(P.dot[0], lerp(-100, P.dot[1], e), 62, 0, TAU); ctx.fillStyle = blk; ctx.fill();
    e = ein(.7); ctx.strokeStyle = red; ctx.lineWidth = 16; ctx.beginPath(); ctx.moveTo(P.ln[0], P.ln[1]); ctx.lineTo(lerp(P.ln[0], P.ln[2], e), P.ln[1]); ctx.stroke();
    // headline
    e = ein(.9, .45); ctx.fillStyle = blk; const hs = LAND ? 250 : 334; ctx.font = `${hs}px 'Bebas Neue'`;
    ctx.save(); ctx.beginPath(); ctx.rect(P.hd[0] - 10, P.hd[1] - hs * .96, 1000, hs * 1.04); ctx.clip(); ctx.fillText('BAUHAUS', P.hd[0], lerp(P.hd[1] + hs * 1.1, P.hd[1], e)); ctx.restore();
    ctx.font = `${LAND ? 44 : 58}px 'Bebas Neue'`; ctx.fillStyle = red; ctx.globalAlpha = ein(1.2); ctx.fillText('1919 — WEIMAR — FORM · COLOUR · GRID', ...P.sub); ctx.globalAlpha = 1;
  }
});

const B1 = 3, B2 = 6, B3 = 7.875;                                      // 三次换景
const RED = '#DD3326', BLU = '#1D4E9E', YEL = '#F2C230', BLK = '#161616', CRM = '#EEE6D3';

// ② 小机器：红球沿坡道滚下，砸在翘板上，把蓝方块弹向镜头
function machine(ctx, t) {
  ctx.fillStyle = BLK; ctx.fillRect(0, 0, W, H);
  ctx.strokeStyle = 'rgba(238,230,211,.07)'; ctx.lineWidth = 2;
  for (let x = 60; x < W; x += 160) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, H); ctx.stroke(); }
  for (let y = 40; y < H; y += 160) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }
  const r = LAND ? 62 : 70, cx = W / 2 + (LAND ? 160 : 0), py = LAND ? 800 : 1420, half = LAND ? 520 : 430, floor = LAND ? 1000 : 1660;
  // 坡道 [x0,y0,x1,y1]
  const R = LAND ? [[60, 250, 760, 330], [1420, 440, 860, 540]] : [[-20, 330, 700, 440], [1000, 660, 330, 770]];
  if (LAND) R[1] = [900, 420, 1380, 500];
  const hitX = LAND ? cx + half - 70 : cx - half + 70, dir = Math.sign(hitX - cx);
  const on = (q, k) => { const [a, b, c, d] = R[q], L = Math.hypot(c - a, d - b), n = [(d - b) / L, -(c - a) / L], g = c > a ? 1 : -1; return [lerp(a, c, k) + n[0] * g * (r + 9), lerp(b, d, k) + n[1] * g * (r + 9)]; };
  const T0 = .9, T1 = 1.05, T2 = 1.6, HIT = 1.875;                       // 正好落在拍子上
  let bx, by; const a1 = on(0, 1), b0 = on(1, 0.04), b1 = on(1, 1);
  if (t < T0) [bx, by] = on(0, Math.pow(inv(-.25, T0, t), 1.7));
  else if (t < T1) { const k = inv(T0, T1, t); bx = lerp(a1[0], b0[0], k); by = lerp(a1[1], b0[1], k * k * .7 + k * .3); }
  else if (t < T2) [bx, by] = on(1, .04 + .96 * Math.pow(inv(T1, T2, t), 1.35));
  else { const k = inv(T2, HIT, t); bx = lerp(b1[0], hitX, k); by = lerp(b1[1], py + 120 - r, k * k); }
  // 翘板
  const tilt = t < HIT ? -dir * .17 : dir * lerp(-.17, .17, eOutBack(inv(HIT, HIT + .16, t), 2.2));
  if (t >= HIT) { bx = cx + Math.cos(tilt) * (half - 70) * dir; by = py - r - 14 + Math.sin(tilt) * (half - 70) * dir; }
  else if (t > T2) { const ey = py - r - 14 + Math.sin(-dir * .17) * (half - 70) * dir; by = lerp(b1[1], ey, Math.pow(inv(T2, HIT, t), 2)); }
  // 地面、支点
  ctx.fillStyle = CRM; ctx.fillRect(0, floor, W, 14);
  const inn = d => eOutExpo(inv(d, d + .45, t));
  ctx.fillStyle = YEL; ctx.beginPath(); ctx.moveTo(cx, py); ctx.lineTo(cx + 130, floor); ctx.lineTo(cx - 130, floor); ctx.fill();
  // 坡道
  ctx.lineCap = 'butt'; R.forEach(([a, b, c, d], q) => { const k = inn(q * .12); ctx.strokeStyle = q ? YEL : CRM; ctx.lineWidth = 18; ctx.beginPath(); ctx.moveTo(a, b); ctx.lineTo(lerp(a, c, k), lerp(b, d, k)); ctx.stroke(); });
  // 钟摆与转轮：每拍摆一次
  const wx = LAND ? 250 : 860, wy = LAND ? 640 : 1010, wr = LAND ? 150 : 120, wa = (Math.floor(t / BEAT) + eOutBack(inv(0, .16, t % BEAT), 2.4)) * Math.PI / 2;
  ctx.save(); ctx.translate(wx, wy); ctx.scale(inn(.05), inn(.05)); ctx.rotate(wa); for (let q = 0; q < 4; q++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, wr, q * TAU / 4, (q + 1) * TAU / 4); ctx.fillStyle = [CRM, RED, CRM, BLU][q]; ctx.fill(); } ctx.fillStyle = BLK; ctx.beginPath(); ctx.arc(0, 0, wr * .3, 0, TAU); ctx.fill(); ctx.restore();
  const px = LAND ? 1690 : 250, pt = LAND ? 0 : 860, pl = LAND ? 520 : 330, pa = Math.cos(t / BEAT * Math.PI) * .3;
  ctx.save(); ctx.translate(px, pt); ctx.rotate(pa); ctx.strokeStyle = CRM; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, pl); ctx.stroke(); ctx.fillStyle = YEL; ctx.beginPath(); ctx.arc(0, pl, 56, 0, Math.PI); ctx.fill(); ctx.fillStyle = CRM; ctx.beginPath(); ctx.arc(0, pl, 56, Math.PI, TAU); ctx.fill(); ctx.restore();
  if (!LAND) { ctx.fillStyle = CRM; ctx.fillRect(150, 850, 200, 14); }
  ctx.save(); ctx.translate(cx, py); ctx.rotate(tilt); ctx.fillStyle = CRM; ctx.fillRect(-half, -14, half * 2, 22); ctx.restore();
  // 球（半红半白，看得出在滚）
  const roll = (bx / r) * (t < T1 || LAND ? 1 : 1);
  ctx.save(); ctx.translate(bx, by); ctx.rotate(roll); ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = RED; ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI); ctx.fillStyle = CRM; ctx.fill(); ctx.restore();
  // 方块：弹起、翻转、冲镜头
  const q = 74, sx0 = cx - Math.cos(.17) * (half - 90) * dir, sy0 = py + Math.sin(.17) * (half - 90) - q - 16, k = inv(HIT, B2 - B1 - .04, t);
  const sx = lerp(sx0, W / 2, k), sy = lerp(sy0, H / 2, k) - Math.sin(k * Math.PI) * (LAND ? 330 : 560), sc = 1 + Math.pow(k, 5) * LONG / 60;
  ctx.save(); ctx.translate(sx, sy); ctx.rotate(t < HIT ? tilt : tilt + (Math.PI * 1.5 - .17 * dir) * eInOutCubic(k)); ctx.scale(sc, sc); ctx.fillStyle = BLU; ctx.fillRect(-q, -q, q * 2, q * 2); ctx.restore();
}

// ③ 点、线、面
function pointLine(ctx, t, s) {
  ctx.fillStyle = BLU; ctx.fillRect(0, 0, W, H);
  const A = LAND ? [560, 310] : [250, 420], B = LAND ? [1010, 860] : [330, 1090], w = SHORT * .055;
  const e1 = eOutBack(inv(0, .28, t), 2.4), e2 = eInOutCubic(inv(.5, .85, t)), e3 = eInOutCubic(inv(1, 1.35, t)), fin = eInCubic(inv(1.62, 1.875, t));
  const V = LAND ? [700, -200] : [610, 170], B2_ = [lerp(A[0], B[0], e2), lerp(A[1], B[1], e2)];
  // 面：线向一侧平移扫出来
  if (e3 > 0) { const k = e3; ctx.fillStyle = YEL; ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.lineTo(B[0] + V[0] * k, B[1] + V[1] * k); ctx.lineTo(A[0] + V[0] * k, A[1] + V[1] * k); ctx.fill();
    ctx.strokeStyle = BLU; ctx.lineWidth = 5; for (let i = 1; i < 9; i++) { const u = i / 9; if (u > k) break; ctx.beginPath(); ctx.moveTo(A[0] + V[0] * u, A[1] + V[1] * u); ctx.lineTo(B[0] + V[0] * u, B[1] + V[1] * u); ctx.globalAlpha = .35 * (1 - fin); ctx.stroke(); } ctx.globalAlpha = 1; }
  if (e2 > 0) { ctx.strokeStyle = CRM; ctx.lineWidth = w * .42; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(...A); ctx.lineTo(...B2_); ctx.stroke(); }
  ctx.fillStyle = CRM; ctx.beginPath(); ctx.arc(...A, w * 1.35 * e1, 0, TAU); ctx.fill();
  if (e2 > 0) { ctx.fillStyle = RED; ctx.beginPath(); ctx.arc(...B2_, w * 1.35, 0, TAU); ctx.fill(); }
  // 字：从裁切框里升起
  const C = LAND ? [['点', 'PUNKT', 110, 420, .08], ['线', 'LINIE', 330, 960, .58], ['面', 'FLÄCHE', 1330, 1010, 1.05]] : [['点', 'PUNKT', 560, 440, .08], ['线', 'LINIE', 90, 1510, .58], ['面', 'FLÄCHE', 540, 1760, 1.05]], fs = LAND ? 270 : 290;
  C.forEach(([zh, de, x, y, d], i) => { const e = eOutExpo(inv(d, d + .4, t)); if (e <= 0) return; ctx.save(); ctx.beginPath(); ctx.rect(x - 10, y - fs * .92, fs * 2.4, fs * 1.08); ctx.clip(); ctx.fillStyle = [CRM, CRM, YEL][i]; ctx.font = `900 ${fs}px 'Noto Sans SC'`; ctx.fillText(zh, x, y + (1 - e) * fs * 1.1); ctx.font = `${fs * .27}px 'Bebas Neue'`; ctx.fillStyle = i === 2 ? CRM : YEL; if (LAND && !i) { ctx.restore(); ctx.save(); ctx.beginPath(); ctx.rect(x, y + 10, 400, fs * .4); ctx.clip(); ctx.font = `${fs * .3}px 'Bebas Neue'`; ctx.fillStyle = YEL; ctx.fillText(de, x + 10, y + fs * .36 + (1 - e) * 90); } else ctx.fillText(de, x + fs * 1.08, y + fs * .09 + (1 - e) * fs * 1.1); ctx.restore(); });
  if (fin > 0) { ctx.fillStyle = CRM; const n = LAND ? 8 : 5, m = LAND ? 5 : 9, c = LAND ? 240 : 216; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const k = eInOutCubic(inv(0, .6, fin * 1.6 - (i / n + j / m) * .5)); if (k <= 0) continue; const x = (i + .5) * c, y = (j + .5) * c + (LAND ? -60 : -12); ctx.fillRect(x - c * k / 2 - 1, y - c * k / 2 - 1, c * k + 2, c * k + 2); } }
}

// ④ 图案墙：每格一种基本形，每拍转 90°，中间留出字块
function pattern(ctx, t, s) {
  ctx.drawImage(s.paper, 0, 0, W, H);
  const n = LAND ? 8 : 5, m = LAND ? 5 : 9, c = LAND ? 240 : 216, oy = LAND ? -60 : -12, mid = LAND ? [3, 1, 2, 3] : [1, 3, 3, 3];
  const pal = [RED, BLU, YEL, BLK];
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) {
    if (i >= mid[0] && i < mid[0] + mid[2] && j >= mid[1] && j < mid[1] + mid[3]) continue;
    const h = hash2(i * 3 + 1, j * 7 + 2), h2 = hash2(i + 20, j + 5), h3 = hash2(i + 9, j * 5 + 31), d = (i + j) * .028, k = eOutBack(inv(d, d + .3, t), 1.6); if (k <= 0) continue;
    let ci = Math.floor(h2 * 4), cj = (ci + 1 + Math.floor(h3 * 3)) % 4;
    const beat = Math.floor(t / BEAT), move = (q => hash2(i * 5 + q, j * 3 + q * 7) > .45 ? 1 : 0); let a = Math.floor(h * 4); for (let q = 1; q <= beat; q++) a += move(q) * (q === beat ? eOutBack(inv(0, .2, t - q * BEAT - (i + j) * .008), 1.8) : 1);
    ctx.save(); ctx.translate((i + .5) * c, (j + .5) * c + oy); ctx.beginPath(); ctx.rect(-c / 2, -c / 2, c + .5, c + .5); ctx.clip();
    if (h3 > .45) { ctx.fillStyle = pal[cj]; ctx.globalAlpha = Math.min(1, k); ctx.fillRect(-c / 2, -c / 2, c + 1, c + 1); ctx.globalAlpha = 1; }
    ctx.rotate(a * Math.PI / 2); ctx.scale(Math.min(k, 1.05), Math.min(k, 1.05)); ctx.fillStyle = pal[ci]; const u = c / 2, ty = Math.floor(h * 6.99);
    ctx.beginPath();
    if (ty === 0) { ctx.moveTo(-u, -u); ctx.arc(-u, -u, c, 0, Math.PI / 2); ctx.fill(); }
    else if (ty === 1) { ctx.moveTo(-u, -u); ctx.lineTo(u, u); ctx.lineTo(-u, u); ctx.fill(); }
    else if (ty === 2) { ctx.arc(0, -u, u, 0, Math.PI); ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, u, 0, Math.PI); ctx.fill(); }
    else if (ty === 3) { ctx.arc(0, 0, u * .82, 0, TAU); ctx.fill(); ctx.fillStyle = CRM; ctx.beginPath(); ctx.arc(0, 0, u * .82, 0, Math.PI); ctx.fill(); }
    else if (ty === 4) { for (let q = 0; q < 4; q++) ctx.fillRect(-u, -u + q * c / 4, c, c / 8); }
    else if (ty === 5) { for (let q = 4; q > 0; q--) { ctx.beginPath(); ctx.moveTo(-u, u); ctx.arc(-u, u, c * q / 4, -Math.PI / 2, 0); ctx.fillStyle = q % 2 ? CRM : pal[ci]; ctx.fill(); } }
    else { ctx.moveTo(-u, u); ctx.lineTo(0, -u); ctx.lineTo(u, u); ctx.fill(); }
    ctx.restore();
  }
  const e = eOutExpo(inv(.28, .7, t)), x = mid[0] * c, y = mid[1] * c + oy, w = mid[2] * c, h = mid[3] * c;
  if (e > 0) { ctx.fillStyle = BLK; ctx.fillRect(x, y + h * (1 - e), w + 1, h * e + 1); }
  const go = d => eOutExpo(inv(d, d + .4, t));
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h * 1); ctx.clip(); ctx.textAlign = 'center';
  const fz = LAND ? 180 : 184; ctx.font = `900 ${fz}px 'Noto Sans SC'`; ctx.fillStyle = CRM;
  if (LAND) ['包', '豪', '斯'].forEach((z, q) => ctx.fillText(z, x + w * .36, y + 200 + q * 205 + (1 - go(.5 + q * .09)) * h));
  else ['包', '豪', '斯'].forEach((z, q) => ctx.fillText(z, x + w * (.2 + q * .3), y + h * .46 + (1 - go(.5 + q * .09)) * h));
  ctx.fillStyle = RED; const g = go(.8);
  if (LAND) { ctx.save(); ctx.translate(x + w * .78, y + 62); ctx.rotate(Math.PI / 2); ctx.textAlign = 'left'; ctx.font = "150px 'Bebas Neue'"; ctx.fillText('BAUHAUS', 0, 44 - (1 - g) * 300); ctx.restore(); }
  else { ctx.font = "204px 'Bebas Neue'"; ctx.fillText('BAUHAUS', x + w / 2, y + h * .86 + (1 - g) * h * .5); }
  ctx.restore(); ctx.textAlign = 'left';
}
