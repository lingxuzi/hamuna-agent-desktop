// C-065 科幻 HUD：冷青色线框，几圈刻度环和虚线环按不同速度反向旋转，雷达用锥形渐变做扫描尾迹，
// 目标锁定框从大到小旋转收紧、锁定后变橙闪字，周围是跳动的读数、电平和波形。由 opus40 的同名场景改写，横屏重新构图。
// 四个分镜：雷达锁定（0–3）→ 锁定框撑开成取景框，框里是线框行星和航线（3–6）→ 扫描线扫过，换成座舱准星和地形网格，
// 一拍穿一道门（6–9）→ 刻度环合拢，抵达（9–9.75）。
scene({
  id: 'C-065', name: '科幻 HUD 界面', dur: 9.75, still: 4.9,
  fonts: ["700 40px 'JetBrains Mono'", "900 40px 'Noto Sans SC'"],
  text: '已抵达TARGET LOCKED0123456789',
  init() { const R = mulberry32(14), bl = []; for (let i = 0; i < 9; i++) bl.push([R() * TAU, 30 + R() * 110]); 
    // 行星表面：球面上均匀撒点，噪声高的地方算陆地
    const land = []; for (let i = 0; i < 5200; i++) { const y = 1 - 2 * (i + .5) / 5200, a = i * 2.399963, r = Math.sqrt(1 - y * y), x = r * Math.cos(a), z = r * Math.sin(a); if (fbm(x * 1.7 + 5, y * 1.7 + z * 1.3 + 9, 4) > .53) land.push([x, y, z]); }
    return { bl, land }; },
  draw(ctx, t, s, f) {
    ctx.fillStyle = '#03101C'; ctx.fillRect(0, 0, W, H);
    if (t < M1) {                                                         // 末尾朝锁定框里推进去
      const z = eInCubic(inv(M1 - .5, M1, t)), P = LAND ? [W / 2, H / 2] : [540, 960], tx = P[0] + (150 + Math.sin(t * 1.3) * 20) * KP, ty = P[1] + (-120 + Math.cos(t * 1.1) * 14) * KP, k = 1 + z * 4.2;
      ctx.save(); ctx.translate(lerp(tx, GP[0], z), lerp(ty, GP[1], z)); ctx.scale(k, k); ctx.translate(-tx, -ty); ctx.globalAlpha = 1; this.radar(ctx, t, s, f); ctx.restore();
      ctx.fillStyle = `rgba(3,16,28,${inv(.55, 1, z) * .9})`; ctx.fillRect(0, 0, W, H);
    } else if (t < M2) globe(ctx, t, s, f);
    else {
      const e = eInOutCubic(inv(M2, M2 + .5, t)), y = e * H;              // 扫描线从上往下，扫过的地方换成座舱
      if (e < 1) { globe(ctx, t, s, f); ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, y); ctx.clip(); }
      cockpit(ctx, t, s, f);
      if (e < 1) { ctx.restore(); const g = ctx.createLinearGradient(0, y - 160, 0, y); g.addColorStop(0, CA(0)); g.addColorStop(1, CA(.35)); ctx.fillStyle = g; ctx.fillRect(0, y - 160, W, 160); ctx.fillStyle = '#D8FBFF'; ctx.fillRect(0, y - 3, W, 6); }
    }
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
    ctx.fillStyle = CA(.08); ctx.fillRect(0, (t * 900) % H, W, 6);
    vignette(ctx, .7, .35);
  },
  radar(ctx, t, s, f) {
    ctx.fillStyle = '#03101C'; ctx.fillRect(0, 0, W, H);
    // 构图：竖屏沿用原版；横屏刻度环和雷达居中，读数放左上，波形放左下，柱状电平放右下
    const P = LAND ? { c: [W / 2, H / 2], rd: [80, 220], bars: [1500, 960], wv: [80, 660, 900] } : { c: [540, 960], rd: [60, 170], bars: [60, 1800], wv: [60, 1020, 1540] };
    const [cx0, cy0] = P.c, C = '#52E8FF', Ca = a => `rgba(82,232,255,${a})`, OR = '#FF7A45';
    ctx.strokeStyle = Ca(.06); ctx.lineWidth = 1;
    for (let y = 0; y < H; y += 52) for (let x = (y / 52 % 2) * 30; x < W; x += 60) { ctx.beginPath(); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; ctx.lineTo(x + Math.cos(a) * 28, y + Math.sin(a) * 28); } ctx.closePath(); ctx.stroke(); }
    ctx.shadowColor = C; ctx.shadowBlur = 14; ctx.strokeStyle = C; ctx.fillStyle = C;
    const boot = eOutCubic(t / .6); ctx.save(); ctx.translate(cx0, cy0); ctx.scale(KP, KP); ctx.translate(-cx0, -cy0);
    ctx.save(); ctx.translate(cx0, cy0); ctx.scale(boot, boot);
    ctx.lineWidth = 2; ctx.rotate(t * .4);
    for (let k = 0; k < 72; k++) { const a = k / 72 * TAU, l = k % 6 ? 12 : 26; ctx.beginPath(); ctx.moveTo(Math.cos(a) * 360, Math.sin(a) * 360); ctx.lineTo(Math.cos(a) * (360 - l), Math.sin(a) * (360 - l)); ctx.stroke(); }
    ctx.rotate(-t * 1.1); ctx.lineWidth = 4; ctx.setLineDash([40, 18]); ctx.beginPath(); ctx.arc(0, 0, 300, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
    ctx.rotate(t * 2); ctx.lineWidth = 12; for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(0, 0, 245, k * TAU / 3, k * TAU / 3 + 1.2); ctx.stroke(); }
    ctx.restore();
    // radar
    ctx.save(); ctx.translate(cx0, cy0); const sa = t * 3;
    const cg = ctx.createConicGradient(sa - 1.2, 0, 0); cg.addColorStop(0, Ca(0)); cg.addColorStop(.19, Ca(.45)); cg.addColorStop(.191, Ca(0)); cg.addColorStop(1, Ca(0));
    ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, 190 * boot, 0, TAU); ctx.fill();
    ctx.lineWidth = 2; [190, 130, 70].forEach(r => { ctx.beginPath(); ctx.arc(0, 0, r * boot, 0, TAU); ctx.stroke(); });
    ctx.beginPath(); ctx.moveTo(-200, 0); ctx.lineTo(200, 0); ctx.moveTo(0, -200); ctx.lineTo(0, 200); ctx.globalAlpha = .4; ctx.stroke(); ctx.globalAlpha = 1;
    for (const [a, r] of s.bl) { const d = ((sa - a) % TAU + TAU) % TAU; const al = Math.exp(-d * 1.2); ctx.globalAlpha = al; ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 7, 0, TAU); ctx.fill(); }
    ctx.globalAlpha = 1; ctx.restore();
    // lock-on
    const tx = cx0 + 150 + Math.sin(t * 1.3) * 20, ty = cy0 - 120 + Math.cos(t * 1.1) * 14; const lk = eInOutCubic(inv(.4, 1.8, t)), sz = lerp(260, 70, lk);
    ctx.strokeStyle = lk >= 1 ? OR : C; ctx.shadowColor = ctx.strokeStyle; ctx.lineWidth = 5;
    for (let k = 0; k < 4; k++) { ctx.save(); ctx.translate(tx, ty); ctx.rotate(k * Math.PI / 2 + (1 - lk) * 1.5); ctx.beginPath(); ctx.moveTo(-sz, -sz + 36); ctx.lineTo(-sz, -sz); ctx.lineTo(-sz + 36, -sz); ctx.stroke(); ctx.restore(); }
    if (lk >= 1 && (f >> 2) % 4 !== 3) { ctx.fillStyle = OR; ctx.font = "700 40px 'JetBrains Mono'"; ctx.fillText('TARGET LOCKED', LAND ? tx + 160 : tx - 32, ty - 232); }
    ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + 150, ty - 170); ctx.lineTo(tx + 280, ty - 170); ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = ctx.strokeStyle; ctx.font = "700 26px 'JetBrains Mono'"; ctx.fillText(`ID-${(4096 + Math.floor(t * 30) * 7).toString(16).toUpperCase()}`, tx + 160, ty - 182);
    ctx.restore();
    // side readouts
    ctx.fillStyle = ctx.strokeStyle = C; ctx.shadowColor = C; ctx.font = `700 ${LAND ? 26 : 38}px 'JetBrains Mono'`;
    const rows = ['ALT', 'VEL', 'HDG', 'TMP', 'PWR', 'SIG'];
    rows.forEach((r, i) => { const v = (Math.floor(1000 + 8000 * hash2(i, Math.floor(t * 10)))).toString(); ctx.globalAlpha = .9; ctx.fillText(`${r}  ${v.padStart(5, '0')}`, P.rd[0], P.rd[1] + i * (LAND ? 40 : 56)); });
    for (let i = 0; i < (LAND ? 12 : 30); i++) { const h = 20 + 120 * Math.abs(Math.sin(t * 3 + i * .7)); ctx.globalAlpha = .7; ctx.fillRect(P.bars[0] + i * (LAND ? 22 : 32.4), P.bars[1] - h, LAND ? 14 : 21, h); }
    ctx.globalAlpha = 1; ctx.lineWidth = 3; ctx.beginPath();
    for (let x = P.wv[0]; x < P.wv[1]; x += 4) ctx.lineTo(x, P.wv[2] + Math.sin(x * .05 - t * 10) * 30 * Math.sin(x * .007 + t));
    ctx.stroke();
    ctx.shadowBlur = 0;
  }
});

const KP = 1.15, M1 = 3, M2 = 6, M3 = 9, CY = '#52E8FF', CA = a => `rgba(82,232,255,${a})`, OR = '#FF7A45', OA = a => `rgba(255,122,69,${a})`;
const GP = LAND ? [960, 540] : [540, 900], GR = LAND ? 330 : 370;
const glow = (ctx, c, b = 14) => { ctx.shadowColor = c; ctx.shadowBlur = b; ctx.strokeStyle = ctx.fillStyle = c; };
const mono = (ctx, px, txt, x, y, al = 'left') => { ctx.font = `700 ${px}px 'JetBrains Mono'`; ctx.textAlign = al; ctx.fillText(txt, x, y); ctx.textAlign = 'left'; };
const typed = (txt, p) => txt.slice(0, Math.ceil(txt.length * clamp(p)));

// 分镜二：线框行星。四角取景框就是上一镜的锁定框
function globe(ctx, t, s, f) {
  const u = t - M1, on = eOutCubic(inv(0, .7, u)), ang = u * .55 + .6, tilt = .38, ca = Math.cos(ang), sa = Math.sin(ang), ct = Math.cos(tilt), st = Math.sin(tilt), [gx, gy] = GP, r = GR * lerp(.55, 1, on);
  const pj = (x, y, z) => { const X = x * ca + z * sa, Z = -x * sa + z * ca; return [gx + X * r, gy - (y * ct - Z * st) * r, y * st + Z * ct]; };
  const at = (la, lo, k = 1) => pj(Math.cos(la) * Math.cos(lo) * k, Math.sin(la) * k, Math.cos(la) * Math.sin(lo) * k);
  // 背景星点和标尺
  for (let i = 0; i < 90; i++) { ctx.fillStyle = CA(.12 + .3 * hash1(i)); ctx.fillRect(hash1(i + 100) * W, hash1(i + 300) * H, 3, 3); }
  // 经纬线：背面暗、正面亮，一圈圈画出来
  for (const front of [0, 1]) {
    ctx.beginPath();
    const line = (fn, n, p) => { let pen = 0; for (let i = 0; i <= n * p; i++) { const q = fn(i / n); if ((q[2] >= 0) == front) { pen ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); pen = 1; } else pen = 0; } };
    for (let k = -5; k <= 5; k++) line(v => at(k * Math.PI / 12, v * TAU), 72, inv(.05 * (k + 5), .05 * (k + 5) + .5, u));
    for (let k = 0; k < 12; k++) line(v => at((v - .5) * Math.PI, k * TAU / 12), 36, inv(.03 * k, .03 * k + .5, u));
    ctx.strokeStyle = CA(front ? .5 : .13); ctx.lineWidth = front ? 2 : 1.5; ctx.stroke();
    if (!front) { const g = ctx.createRadialGradient(gx - r * .3, gy - r * .3, 0, gx, gy, r); g.addColorStop(0, 'rgba(20,90,120,.55)'); g.addColorStop(1, 'rgba(4,22,38,.72)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(gx, gy, r, 0, TAU); ctx.fill(); }
  }
  ctx.fillStyle = CY; const scan = lerp(-1.1, 1.1, inv(.3, 1.3, u));                       // 陆地点阵：扫到哪亮到哪
  for (const [x, y, z] of s.land) { if (-y > scan) continue; const q = pj(x, y, z); if (q[2] < .04) continue; const hot = 1 - clamp((scan + y) * 5); ctx.globalAlpha = .3 + q[2] * .7; const d = 3 + q[2] * 3 + hot * 4; ctx.fillRect(q[0] - d / 2, q[1] - d / 2, d, d); }
  ctx.globalAlpha = 1;
  glow(ctx, CY); ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(gx, gy, r, 0, TAU); ctx.stroke();
  // 刻度外圈
  ctx.lineWidth = 2; ctx.beginPath(); for (let k = 0; k < 120; k++) { const a = k / 120 * TAU - t * .25, l = k % 10 ? 10 : 24; if (k / 120 > on) break; ctx.moveTo(gx + Math.cos(a) * r * 1.13, gy + Math.sin(a) * r * 1.13); ctx.lineTo(gx + Math.cos(a) * (r * 1.13 + l), gy + Math.sin(a) * (r * 1.13 + l)); } ctx.stroke();
  // 轨道和卫星
  for (let k = 0; k < 2; k++) {
    const o = a => { const x = Math.cos(a) * 1.32, z = Math.sin(a) * 1.32, i = k ? -.55 : .5; return [gx + (x * Math.cos(i) - z * .22 * Math.sin(i)) * r, gy + (x * Math.sin(i) + z * .3 * Math.cos(i)) * r, z]; };
    const p = eInOutCubic(inv(.4 + k * .2, 1.2 + k * .2, u)); ctx.lineWidth = 2;
    for (let i = 0; i < 90 * p; i++) { const a = o(i / 90 * TAU), b = o((i + .6) / 90 * TAU); if (a[2] < 0 && Math.hypot(a[0] - gx, a[1] - gy) < r) continue; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.stroke(); }
    if (p >= 1) { const q = o(u * (k ? -1.5 : 1.8) + k * 2); if (q[2] > 0 || Math.hypot(q[0] - gx, q[1] - gy) > r) { ctx.beginPath(); ctx.arc(q[0], q[1], 9, 0, TAU); ctx.fill(); ctx.strokeRect(q[0] - 20, q[1] - 20, 40, 40); } }
  }
  // 航线：橙色弧从 A 点跳到 B 点
  const p = eInOutCubic(inv(1.1, 2.3, u)), A = [-.3, 2.6], B = [.55, 3.75];
  const arc = v => at(lerp(A[0], B[0], v), lerp(A[1], B[1], v), 1 + .28 * Math.sin(v * Math.PI));
  if (u > 1) {
    glow(ctx, OR, 18); ctx.lineWidth = 6; ctx.beginPath(); for (let i = 0; i <= 40; i++) { const q = arc(p * i / 40); ctx.lineTo(q[0], q[1]); } ctx.stroke();
    const h = arc(p); ctx.beginPath(); ctx.arc(h[0], h[1], 11, 0, TAU); ctx.fill();
    for (const [v, T0] of [[0, 1], [1, 2.3]]) if (u > T0) { const q = arc(v), w = (u - T0) * 1.4 % 1; ctx.lineWidth = 3; ctx.beginPath(); ctx.ellipse(q[0], q[1], 14 + w * 40, 10 + w * 26, 0, 0, TAU); ctx.globalAlpha = 1 - w; ctx.stroke(); ctx.globalAlpha = 1; }
  }
  // 取景框：从锁定框的大小撑开
  const bx = lerp(LAND ? 330 : 350, LAND ? 500 : 480, eOutBack(inv(0, .5, u))), by = lerp(330, LAND ? 450 : 540, eOutBack(inv(0, .5, u)));
  glow(ctx, u < .5 || u > 2.3 ? OR : CY); ctx.lineWidth = 6;
  for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { ctx.beginPath(); ctx.moveTo(gx + a * (bx - 70), gy + b * by); ctx.lineTo(gx + a * bx, gy + b * by); ctx.lineTo(gx + a * bx, gy + b * (by - 70)); ctx.stroke(); }
  // 读数：横屏左右两栏，竖屏上下两块
  glow(ctx, CY, 10);
  const q = i => inv(.3 + i * .12, .7 + i * .12, u), rows = [['RADIUS', '5930 KM'], ['GRAVITY', '0.92 G'], ['WATER', '61 %'], ['WIND', `${120 + Math.floor(40 * Math.sin(Math.floor(t * 8)))} KM/H`], ['ORBIT', 'STABLE']];
  const fs = LAND ? 30 : 36, X = LAND ? 80 : 60, Y = LAND ? 330 : 190;
  mono(ctx, LAND ? 46 : 60, typed('PLANET K-07', inv(.15, .6, u)), X, LAND ? 250 : 130);
  rows.forEach(([a, b], i) => { if (!LAND && i > 2) return; const y = Y + i * (LAND ? 74 : 56); ctx.globalAlpha = .6; mono(ctx, fs, typed(a, q(i)), X, y); ctx.globalAlpha = 1; mono(ctx, fs, typed(b, q(i)), X + (LAND ? 160 : 200), y); if (LAND) { ctx.globalAlpha = .5; ctx.fillRect(X, y + 18, 300 * q(i), 2); ctx.globalAlpha = 1; } });
  const BX = LAND ? 1530 : 60, BY = LAND ? 330 : 1560, bw = LAND ? 310 : 960, n = LAND ? 16 : 40;          // 光谱柱
  mono(ctx, fs, typed('SPECTRUM', q(1)), BX, BY - 20);
  for (let i = 0; i < n; i++) { const h = (20 + 120 * Math.pow(vnoise(i * .7 + 3, t * 3), 1.4)) * inv(.4 + i * .015, .8 + i * .015, u); ctx.globalAlpha = .75; ctx.fillRect(BX + i * bw / n, BY + 150 - h, bw / n - 6, h); } ctx.globalAlpha = 1;
  if (u > 1.1) { glow(ctx, OR); const y = LAND ? 660 : 1810; mono(ctx, fs, 'ROUTE A-B', BX, y); mono(ctx, LAND ? 60 : 84, `${String(Math.floor(p * 8240)).padStart(4, '0')} KM`, LAND ? BX : W - 60, LAND ? y + 74 : y + 10, LAND ? 'left' : 'right'); ctx.fillRect(BX, LAND ? y + 110 : y + 44, bw * p, 10); }
  ctx.shadowBlur = 0;
}

// 分镜三、四：座舱。地形是远到近一条条填底色的折线，近的压住远的
const GATES = [6.75, 7.5, 8.25, 9];
function cockpit(ctx, t, s, f) {
  const u = t - M2, F = LAND ? 900 : 1000, V = 14, z0 = u * V, hor = LAND ? 470 : 800, end = eOutCubic(inv(M3, M3 + .45, t));
  const px = z => Math.sin(z * .11) * 3.2, cx = px(z0), bank = -(px(z0 + 3) - px(z0)) * .085, dir = (px(z0 + 5) - px(z0)) / 5;
  const ht = (x, z) => { const d = Math.abs(x - px(z)); return (fbm(x * .22 + 40, z * .22, 3) * 5.4) * smooth(1.6, 7, d) - 1.5 + .25 * vnoise(x, z); };
  const pj = (x, y, z) => { const d = Math.max(.25, z - z0); return [W / 2 + (x - cx - dir * d * .8) / d * F, hor - y / d * F, d]; };
  ctx.fillStyle = '#03101C'; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(W / 2, hor); ctx.rotate(bank); ctx.translate(-W / 2, -hor);
  const g = ctx.createLinearGradient(0, hor - 420, 0, hor + 40); g.addColorStop(0, CA(0)); g.addColorStop(1, CA(.22)); ctx.fillStyle = g; ctx.fillRect(-W, hor - 420, W * 3, 460);
  const N = 34, zs = 1, first = Math.floor(z0) + 1, xs = LAND ? 1 : .9, M = LAND ? 24 : 15; let prev = null, gk = GATES.length - 1;
  const gate = (T0, k) => {                                             // 六边形门：进门那一拍闪橙
    const z = (T0 - M2) * V + .3, d = z - z0; if (d < .3 || d > 30) return;
    const [x, y] = pj(px(z), .1, z), R = (k === 3 ? 1.7 : 1.35) * F / d, hot = d < 6;
    glow(ctx, hot ? OR : CY, 20); ctx.globalAlpha = clamp((30 - d) / 8) * clamp(d / .8); ctx.lineWidth = clamp(40 / d, 3, 16);
    ctx.beginPath(); for (let i = 0; i < 6; i++) { const a = i * TAU / 6 + t * .6 * (k % 2 ? 1 : -1); ctx.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); } ctx.closePath(); ctx.stroke();
    ctx.lineWidth = 2; ctx.beginPath(); for (let i = 0; i < 36; i++) { const a = i * TAU / 36; ctx.moveTo(x + Math.cos(a) * R * 1.12, y + Math.sin(a) * R * 1.12); ctx.lineTo(x + Math.cos(a) * R * (i % 3 ? 1.17 : 1.24), y + Math.sin(a) * R * (i % 3 ? 1.17 : 1.24)); } ctx.stroke();
    ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  };
  for (let k = N; k >= 0; k--) {
    const z = first + k * zs, c0 = Math.round(cx + dir * k * .8), row = [];
    const m = Math.min(M, Math.ceil((k + 2) * (LAND ? 1.35 : .72)) + 3);
    for (let i = -m; i <= m; i++) row.push(pj(c0 + i * xs, ht(c0 + i * xs, z), z).concat(c0 + i));
    while (gk >= 0 && (GATES[gk] - M2) * V + .3 > z) { gate(GATES[gk], gk); gk--; }
    const a = clamp((N - k) / 12) * .75 + .05;
    ctx.beginPath(); row.forEach(q => ctx.lineTo(q[0], q[1])); ctx.lineTo(row[row.length - 1][0], H * 1.6); ctx.lineTo(row[0][0], H * 1.6); ctx.closePath(); ctx.fillStyle = '#041726'; ctx.fill();
    ctx.beginPath(); row.forEach((q, i) => i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]));
    ctx.strokeStyle = CA(a); ctx.lineWidth = clamp(9 / (z - z0), 1.4, 4); ctx.stroke();
    // 竖向网格线：接到近一排
    const zn = z - zs; if (k > 0) { ctx.beginPath(); for (const q of row) { const x = q[3] === undefined ? 0 : c0 + (q[3] - c0) * xs, n = pj(x, ht(x, zn), zn); ctx.moveTo(q[0], q[1]); ctx.lineTo(n[0], n[1]); } ctx.strokeStyle = CA(a * .55); ctx.stroke(); }
  }
  while (gk >= 0) { gate(GATES[gk], gk); gk--; }
  // 俯仰梯
  glow(ctx, CY, 10); ctx.lineWidth = 3; const fade = 1 - end;
  ctx.globalAlpha = .8 * fade; for (const k of [-2, -1, 1, 2]) { const y = hor + k * 120 + Math.sin(t * 1.7) * 24, w = LAND ? 230 : 190; ctx.beginPath(); ctx.moveTo(W / 2 - w, y); ctx.lineTo(W / 2 - w + 90, y); ctx.moveTo(W / 2 + w - 90, y); ctx.lineTo(W / 2 + w, y); ctx.stroke(); mono(ctx, 22, String(-k * 10), W / 2 + w + 14, y + 8); }
  ctx.restore();
  // 准星和刻度环；最后一拍从外面合拢成一整圈
  glow(ctx, end > 0 ? OR : CY, 18); const rr0 = lerp(LAND ? 92 : 110, LAND ? 300 : 380, eOutBack(end, 1.2)), cy = lerp(hor, LAND ? 520 : 860, end); ctx.lineWidth = 4;
  if (end > 0) { ctx.save(); ctx.shadowBlur = 0; ctx.fillStyle = `rgba(3,16,28,${.86 * end})`; ctx.beginPath(); ctx.arc(W / 2, cy, rr0, 0, TAU); ctx.fill(); ctx.restore(); }
  ctx.beginPath(); ctx.arc(W / 2, cy, rr0, 0, TAU); ctx.stroke(); ctx.lineWidth = 2;
  ctx.beginPath(); for (let k = 0; k < 72; k++) { const a = k / 72 * TAU + t * (1 - end) * .8, r1 = rr0 + 14, l = k % 6 ? 10 : 24; ctx.moveTo(W / 2 + Math.cos(a) * r1, cy + Math.sin(a) * r1); ctx.lineTo(W / 2 + Math.cos(a) * (r1 + l), cy + Math.sin(a) * (r1 + l)); } ctx.stroke();
  if (!end) { ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(W / 2 - 210, cy); ctx.lineTo(W / 2 - 60, cy); ctx.lineTo(W / 2, cy + 40); ctx.lineTo(W / 2 + 60, cy); ctx.lineTo(W / 2 + 210, cy); ctx.stroke(); }
  // 航向带
  glow(ctx, CY, 8); const hd = 214 + bank * 260, hy = LAND ? 90 : 200; ctx.save(); ctx.beginPath(); ctx.rect(W / 2 - 400, hy - 70, 800, 110); ctx.clip(); ctx.lineWidth = 3;
  for (let d = Math.floor(hd) - 45; d < hd + 45; d++) if (d % 5 === 0) { const x = W / 2 + (d - hd) * 10; ctx.beginPath(); ctx.moveTo(x, hy); ctx.lineTo(x, hy + (d % 10 ? 14 : 26)); ctx.stroke(); if (d % 10 === 0) mono(ctx, 28, String(d), x, hy - 14, 'center'); } ctx.restore();
  ctx.beginPath(); ctx.moveTo(W / 2, hy + 34); ctx.lineTo(W / 2 - 14, hy + 58); ctx.lineTo(W / 2 + 14, hy + 58); ctx.fill();
  // 速度带、高度带
  const tape = (x, v, side, lab) => { const cyT = LAND ? 540 : 1330, hh = LAND ? 250 : 210; ctx.save(); ctx.beginPath(); ctx.rect(x - 200, cyT - hh, 400, hh * 2); ctx.clip(); ctx.lineWidth = 3; ctx.fillStyle = 'rgba(3,16,28,.6)'; ctx.fillRect(side > 0 ? x - 10 : x - 140, cyT - hh, 150, hh * 2); ctx.fillStyle = CY;
    for (let d = Math.floor(v / 20) - 8; d < v / 20 + 8; d++) { const y = cyT - (d * 20 - v) * 1.7, l = d % 5 ? 16 : 34; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + side * l, y); ctx.stroke(); if (d % 5 === 0) mono(ctx, 26, String(d * 20), x + side * 44, y + 9, side > 0 ? 'left' : 'right'); } ctx.restore();
    ctx.fillStyle = '#03101C'; ctx.fillRect(side > 0 ? x : x - 130, cyT - 28, 130, 56); ctx.strokeRect(side > 0 ? x : x - 130, cyT - 28, 130, 56); ctx.fillStyle = CY; mono(ctx, 34, String(Math.floor(v)), x + side * 65, cyT + 12, 'center'); mono(ctx, 28, lab, x + side * 65, cyT - hh - 18, 'center'); };
  tape(LAND ? 250 : 190, 860 + u * 140 - end * 60, -1, 'SPD'); tape(LAND ? W - 250 : W - 190, 420 - u * 60 + Math.sin(t * 2) * 12, 1, 'ALT');
  // 门数
  const got = GATES.filter(x => t >= x).length, last = got ? t - GATES[got - 1] : 9, y4 = LAND ? 985 : 1690;
  for (let k = 0; k < 4; k++) { const on = k < got, x = W / 2 + (k - 1.5) * (LAND ? 74 : 110), R = (LAND ? 24 : 36) * (on && k === got - 1 ? 1 + .6 * Math.exp(-last * 8) : 1); glow(ctx, on ? OR : CY, 12); ctx.lineWidth = 4; ctx.beginPath(); for (let i = 0; i < 6; i++) ctx.lineTo(x + Math.cos(i * TAU / 6) * R, y4 + Math.sin(i * TAU / 6) * R); ctx.closePath(); on ? ctx.fill() : ctx.stroke(); }
  if (last < .25) { ctx.shadowBlur = 0; ctx.fillStyle = OA(.28 * (1 - last / .25)); ctx.fillRect(0, 0, W, H); }
  if (end > 0) { const e = eOutCubic(inv(M3 + .12, M3 + .4, t)); ctx.globalAlpha = e; glow(ctx, OR, 24); ctx.font = `900 ${LAND ? 150 : 190}px 'Noto Sans SC'`; ctx.textAlign = 'center'; ctx.fillText('已抵达', W / 2, cy + (LAND ? 30 : 40)); ctx.textAlign = 'left'; glow(ctx, CY, 10); mono(ctx, LAND ? 40 : 50, typed('POINT B / 8240 KM', inv(M3 + .2, M3 + .5, t)), W / 2, cy + (LAND ? 120 : 150), 'center'); ctx.globalAlpha = 1; }
  ctx.shadowBlur = 0;
}

