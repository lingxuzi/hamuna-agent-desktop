// 四个分镜：剧院门开、灯泡追逐 → 电梯门合上，楼层指针从 1 扫到 12 → 门开在天台，阶梯摩天楼、探照灯和飞艇
// → 孔雀扇从底下一根根撑开，收在字牌上。
// C-024 装饰艺术：阶梯形金边门框、放射线、扇形纹和中轴塔楼全是对称的直线和圆弧，金色用竖向多段渐变假装金属反光；
// 两扇雕花门从中轴打开，一圈灯泡沿门框追逐闪烁。由 opus40 的同名场景改写，横屏重新构图。
scene({
  id: 'C-024', name: '装饰艺术（Art Deco）', dur: 9.75, still: 2.4,
  fonts: ["40px 'Limelight'", "700 40px 'Noto Serif SC'"],
  text: 'THE GRAND盛大开幕夜色正好1929',
  draw(ctx, t, s, f) {
    if (t < D1) this.front(ctx, t, s, f);
    if (t >= D1 && t < D2) { lift(ctx, t); }
    if (t >= D2) { city(ctx, t - D2); if (t > D3 - .05) peacock(ctx, t - D3); }
    // 电梯门：先合上，到顶楼再打开
    const c = t < D1 + .1 ? eInOutCubic(inv(D1 - .5, D1 - .03, t)) : 0;
    if (c > 0) liftDoors(ctx, c);
    if (t >= D2 && t < D2 + .6) liftDoors(ctx, 1 - eInOutCubic(inv(D2 + .02, D2 + .55, t)));
  },
  front(ctx, t, s, f) {
    ctx.fillStyle = '#0B0A08'; ctx.fillRect(0, 0, W, H);
    const gold = (y0, y1) => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#8C6B1F'); g.addColorStop(.35, '#F7DD8A'); g.addColorStop(.6, '#C39A3A'); g.addColorStop(1, '#F2D27A'); return g; };
    const cx = 540;
    // 构图：竖屏沿用原版；横屏整座拱门上移居中，两边空处加两根阶梯顶的金色壁柱
    const k0 = LAND ? .93 : 1, dx = W / 2 - 540 * k0, dy = LAND ? -174 : 190;
    if (LAND) {
      ctx.strokeStyle = gold(0, H); ctx.lineWidth = 4;
      for (const x of [200, W - 200]) for (let j = 0; j < 3; j++) {
        const w = 120 - j * 40, top = 260 - j * 70; ctx.strokeRect(x - w / 2, top, w, H - top + 10);
        for (let y = top + 60; y < H; y += 90) { ctx.beginPath(); ctx.moveTo(x - w / 2 + 10, y); ctx.lineTo(x, y + 30); ctx.lineTo(x + w / 2 - 10, y); ctx.stroke(); }
      }
    }
    if (!LAND) { scallops(ctx, 0, 0, W, 400, t); scallops(ctx, 0, 1500, W, H - 1500, t); ctx.fillStyle = '#0B0A08'; ctx.fillRect(0, 400, W, 1100); ctx.strokeStyle = gold(390, 1510); ctx.lineWidth = 5; [404, 420, 1480, 1496].forEach(y => { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(W, y); ctx.stroke(); }); }
    ctx.save(); ctx.translate(dx, dy); ctx.scale(k0, k0);
    ctx.save(); ctx.beginPath(); ctx.rect(90, 520, 900, 740); ctx.clip();
    ctx.strokeStyle = 'rgba(230,195,106,.35)'; ctx.lineWidth = 3;
    for (let k = 0; k <= 36; k++) { const a = Math.PI + k / 36 * Math.PI; ctx.beginPath(); ctx.moveTo(cx, 1250); ctx.lineTo(cx + Math.cos(a) * 1200, 1250 + Math.sin(a) * 1200); ctx.stroke(); }
    ctx.restore();
    // stepped frame
    const steps = [[90, 520, 900], [150, 470, 780], [220, 420, 640], [300, 370, 480]];
    ctx.lineWidth = 5; ctx.strokeStyle = gold(360, 1260);
    const framePath = () => { ctx.beginPath(); ctx.moveTo(90, 1260); steps.forEach(([x, y, w], i) => { ctx.lineTo(x, y + 50); ctx.lineTo(x, y); if (i < 3) ctx.lineTo(steps[i + 1][0], y); }); ctx.lineTo(780, 370); [...steps].reverse().forEach(([x, y, w], i) => { ctx.lineTo(x + w, y); ctx.lineTo(x + w, y + 50); if (i < 3) ctx.lineTo(x + w + ([80, 70, 60][i] ?? 0), y + 50); }); ctx.lineTo(990, 1260); };
    framePath(); ctx.stroke();
    // tower
    ctx.fillStyle = '#0B0A08'; ctx.strokeStyle = gold(420, 1260); ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(420, 1260); ctx.lineTo(420, 820); ctx.lineTo(460, 820); ctx.lineTo(460, 720); ctx.lineTo(500, 720); ctx.lineTo(500, 620); ctx.lineTo(530, 620); ctx.lineTo(540, 470); ctx.lineTo(550, 620); ctx.lineTo(580, 620); ctx.lineTo(580, 720); ctx.lineTo(620, 720); ctx.lineTo(620, 820); ctx.lineTo(660, 820); ctx.lineTo(660, 1260); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 2; for (let x = 440; x <= 640; x += 20) { ctx.beginPath(); ctx.moveTo(x, x < 470 || x > 610 ? 830 : x < 510 || x > 570 ? 730 : 630); ctx.lineTo(x, 1250); ctx.stroke(); }
    // fans
    [[90, 1260, 1], [990, 1260, -1]].forEach(([x, y, d]) => { for (let r = 60; r <= 240; r += 45) { ctx.beginPath(); ctx.arc(x, y, r, d > 0 ? -Math.PI / 2 : Math.PI, d > 0 ? 0 : -Math.PI / 2); ctx.stroke(); } });
    // bulbs chasing along frame
    const pts = []; steps.forEach(([x, y, w]) => { for (let k = 0; k <= 12; k++) pts.push([x + w * k / 12, y - 22]); });
    for (let y = 560; y < 1250; y += 58) { pts.push([62, y], [1018, y]); }
    pts.forEach(([x, y], i) => { const on = ((i + Math.floor(t * 16)) % 4) < 2 || t > 2.4; ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fillStyle = on ? '#FFF1C2' : '#4A3A18'; if (on) { ctx.shadowColor = '#FFD66B'; ctx.shadowBlur = 26; } ctx.fill(); ctx.shadowBlur = 0; });
    // title
    ctx.textAlign = 'center'; ctx.fillStyle = '#0B0A08'; ctx.fillRect(170, 1105, 740, 130); ctx.strokeStyle = gold(1100, 1240); ctx.lineWidth = 3; ctx.strokeRect(170, 1105, 740, 130);
    ctx.fillStyle = gold(1120, 1220); ctx.font = "104px 'Limelight'"; ctx.fillText('THE GRAND', cx, 1208);
    ctx.font = "700 34px 'Noto Serif SC'"; ctx.fillStyle = '#E6C36A'; ctx.fillText('盛 大 开 幕  ·  1 9 2 9', cx, 296); ctx.textAlign = 'left';
    ctx.restore();
    // doors opening on the axis
    const o = eInOutCubic(inv(.1, .9, t)), dw = W / 2 * (1 - o);
    if (dw > 1) for (const side of [-1, 1]) {
      ctx.save(); const x0 = side < 0 ? 0 : W - dw; ctx.fillStyle = '#12100C'; ctx.fillRect(x0, 0, dw, H);
      ctx.beginPath(); ctx.rect(x0, 0, dw, H); ctx.clip(); ctx.strokeStyle = gold(0, H); ctx.lineWidth = 4;
      const ex = side < 0 ? dw : W - dw; for (let k = 0; k < 30; k++) { ctx.beginPath(); ctx.moveTo(ex - side * 20, k * 70); ctx.lineTo(ex - side * 140, k * 70 + 60); ctx.lineTo(ex - side * 20, k * 70 + 120); ctx.stroke(); }
      ctx.fillStyle = gold(0, H); ctx.fillRect(ex - (side < 0 ? 8 : 0), 0, 8, H); ctx.restore();
    }
  }
});

const D1 = 3, D2 = 5.625, D3 = 7.875;
const NIGHT = '#0B0A08', EMR = '#0F4D45', EMD = '#082E2A', IVR = '#F6E8C3';
function goldG(ctx, y0, y1) { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#8C6B1F'); g.addColorStop(.3, '#F7DD8A'); g.addColorStop(.55, '#B98D2E'); g.addColorStop(.8, '#F2D27A'); g.addColorStop(1, '#8C6B1F'); return g; }
// 扇贝鳞纹
function scallops(ctx, x, y, w, h, t) {
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.fillStyle = NIGHT; ctx.fillRect(x, y, w, h); const r = 108;
  for (let j = -1; j * r * .5 < h + r * 2; j++) for (let i = -1; i * r * 2 < w + r * 2; i++) { const px = x + i * r * 2 + (j & 1) * r, py = y + j * r * .5, sh = .5 + .5 * Math.sin(px * .006 + py * .004 - t * 3); ctx.beginPath(); ctx.arc(px, py, r, 0, TAU); ctx.fillStyle = (j & 1) ? EMD : NIGHT; ctx.fill(); for (let q = 0; q < 4; q++) { ctx.beginPath(); ctx.arc(px, py, r - q * 24, 0, TAU); ctx.strokeStyle = `rgba(${lerp(170, 250, sh)},${lerp(130, 222, sh)},${lerp(50, 140, sh)},${1 - q * .16})`; ctx.lineWidth = q ? 2.5 : 5; ctx.stroke(); } }
  ctx.restore();
}
// 电梯门：c 是合上的程度，门板上是对拼的放射光
function liftDoors(ctx, c) {
  if (c <= 0) return; const hw = W / 2;
  for (const d of [-1, 1]) {
    ctx.save(); ctx.translate(d < 0 ? -hw * (1 - c) : W + hw * (1 - c), 0); ctx.scale(-d, 1);                // 本地坐标：0 是外侧，hw 是门缝
    ctx.beginPath(); ctx.rect(0, 0, hw + .5, H); ctx.clip(); ctx.fillStyle = EMD; ctx.fillRect(0, 0, hw + 1, H);
    const cy = H * .56; for (let k = 0; k < 40; k++) { const a0 = Math.PI / 2 + k / 40 * Math.PI, a1 = a0 + Math.PI / 80, L = LONG * 1.2; ctx.beginPath(); ctx.moveTo(hw, cy); ctx.lineTo(hw + Math.cos(a0) * L, cy + Math.sin(a0) * L); ctx.lineTo(hw + Math.cos(a1) * L, cy + Math.sin(a1) * L); ctx.closePath(); ctx.fillStyle = goldG(ctx, 0, H); ctx.globalAlpha = k % 2 ? .85 : .4; ctx.fill(); } ctx.globalAlpha = 1;
    for (let q = 0; q < 5; q++) { const r = SHORT * (.42 - q * .075); ctx.beginPath(); ctx.arc(hw, cy, r, 0, TAU); ctx.fillStyle = q % 2 ? goldG(ctx, cy - r, cy + r) : NIGHT; ctx.fill(); ctx.strokeStyle = '#F7DD8A'; ctx.lineWidth = 5; ctx.stroke(); }
    ctx.fillStyle = NIGHT; ctx.fillRect(0, 0, 44, H); ctx.strokeStyle = goldG(ctx, 0, H); ctx.lineWidth = 6; ctx.strokeRect(22, 22, hw - 34, H - 44); ctx.lineWidth = 3; ctx.strokeRect(38, 38, hw - 66, H - 76);
    ctx.fillStyle = goldG(ctx, 0, H); ctx.fillRect(hw - 7, 0, 8, H); ctx.restore();
  }
}
// ② 楼层指针盘
function lift(ctx, t) {
  liftDoors(ctx, 1); const lt = t - D1, z = eInOutCubic(inv(0, .3, lt)), R = LAND ? 690 : 490, cx = W / 2, cy = lerp(H + R * 1.6, LAND ? 900 : 1130, eOutCubic(inv(-.05, .4, lt)));
  ctx.fillStyle = `rgba(8,7,5,${.72 * z})`; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(cx, cy);
  ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 60; const half = (r, y = 0) => { ctx.beginPath(); ctx.arc(0, y, r, Math.PI, 0); ctx.closePath(); };
  half(R + 46, 46); ctx.fillStyle = goldG(ctx, -R, 60); ctx.fill(); ctx.shadowBlur = 0; half(R + 18, 30); ctx.fillStyle = NIGHT; ctx.fill(); half(R, 14); ctx.fillStyle = EMR; ctx.fill();
  ctx.save(); half(R, 14); ctx.clip(); for (let k = 0; k < 44; k += 2) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, R, Math.PI + k / 44 * Math.PI, Math.PI + (k + 1) / 44 * Math.PI); ctx.fillStyle = 'rgba(247,221,138,.1)'; ctx.fill(); } ctx.restore();
  // 一层一层走：每步急走急停，越往上越快
  const FL = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], pos = 11 * inv(.42, 2.25, lt), fl = Math.floor(pos), at = Math.min(11, fl + eOutBack(inv(.15, .85, pos - fl), 1.6)), ang = v => Math.PI + (v + .7) / 12.4 * Math.PI;
  FL.forEach((v, i) => { const a = ang(i), on = Math.abs(at - i) < .5, r = R * .82; ctx.save(); ctx.translate(Math.cos(a) * r, Math.sin(a) * r); ctx.rotate(a + Math.PI / 2); if (on) { ctx.shadowColor = '#FFD66B'; ctx.shadowBlur = 30; } ctx.beginPath(); ctx.arc(0, 0, R * .088, 0, TAU); ctx.fillStyle = on ? '#FFF1C2' : NIGHT; ctx.fill(); ctx.shadowBlur = 0; ctx.lineWidth = 4; ctx.strokeStyle = '#E6C36A'; ctx.stroke(); ctx.fillStyle = on ? '#3A2A08' : '#E6C36A'; ctx.font = `${R * .1}px 'Limelight'`; ctx.textAlign = 'center'; ctx.fillText(String(v), 0, R * .036); ctx.restore(); });
  [.66, .63, .4].forEach((q, i) => { half(R * q); ctx.strokeStyle = '#E6C36A'; ctx.lineWidth = i ? 3 : 7; ctx.stroke(); });
  for (let k = 0; k <= 60; k++) { const a = Math.PI + k / 60 * Math.PI, l = k % 5 ? .03 : .06; ctx.beginPath(); ctx.moveTo(Math.cos(a) * R * .62, Math.sin(a) * R * .62); ctx.lineTo(Math.cos(a) * R * (.62 - l), Math.sin(a) * R * (.62 - l)); ctx.lineWidth = 3; ctx.stroke(); }
  ctx.save(); ctx.rotate(ang(at) + Math.PI / 2); ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 16; ctx.shadowOffsetX = 8; ctx.shadowOffsetY = 8; ctx.fillStyle = goldG(ctx, -R * .7, 40); ctx.beginPath(); ctx.moveTo(0, -R * .7); ctx.lineTo(R * .045, -R * .52); ctx.lineTo(R * .016, -R * .5); ctx.lineTo(R * .03, 0); ctx.lineTo(-R * .03, 0); ctx.lineTo(-R * .016, -R * .5); ctx.lineTo(-R * .045, -R * .52); ctx.fill(); ctx.restore();
  half(R * .17, 8); ctx.fillStyle = goldG(ctx, -R * .17, 10); ctx.fill(); half(R * .1, 8); ctx.fillStyle = NIGHT; ctx.fill();
  // 底座阶梯
  [[1.18, 0], [1.02, 1], [.86, 2]].forEach(([w, i]) => { ctx.fillStyle = NIGHT; ctx.strokeStyle = '#E6C36A'; ctx.lineWidth = 5; const y = 46 + i * 44; ctx.beginPath(); ctx.rect(-R * w, y, R * w * 2, 44); ctx.fill(); ctx.stroke(); });
  if (!LAND) { ctx.beginPath(); ctx.rect(-R * .5, 230, R, 190); ctx.fillStyle = NIGHT; ctx.fill(); ctx.stroke(); }
  ctx.restore();
  // 竖版下方加上行箭头和楼层大字
  if (!LAND) { ctx.textAlign = 'center'; ctx.fillStyle = goldG(ctx, cy + 240, cy + 420); ctx.font = "150px 'Limelight'"; ctx.fillText(String(Math.round(at) + 1), cx + 70, cy + 380); for (let k = 0; k < 3; k++) { const y = cy + 390 - k * 44, on = (Math.floor(t * 8) % 3) === k; ctx.beginPath(); ctx.moveTo(cx - 170, y); ctx.lineTo(cx - 120, y - 38); ctx.lineTo(cx - 70, y); ctx.lineTo(cx - 70, y - 16 + 0); ctx.lineTo(cx - 120, y - 56); ctx.lineTo(cx - 170, y - 16); ctx.closePath(); ctx.fillStyle = on ? '#FFF1C2' : '#6A5320'; ctx.fill(); } ctx.textAlign = 'left'; }
}
// ③ 天台上的城：三层阶梯摩天楼往上升，探照灯交叉扫
function city(ctx, t) {
  const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#06100F'); g.addColorStop(.6, EMR); g.addColorStop(1, '#C39A3A'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  const M = LAND ? [960, 430, 170] : [540, 620, 190], rise = 1 - eOutCubic(inv(0, 1.9, t));
  for (let k = 0; k < 48; k++) { const a = k / 48 * TAU + t * .05, L = (k % 2 ? 1.05 : .72) * LONG * .62 * eOutCubic(inv(.1, .9, t)); ctx.beginPath(); ctx.moveTo(M[0], M[1]); ctx.lineTo(M[0] + Math.cos(a) * L, M[1] + Math.sin(a) * L); ctx.strokeStyle = `rgba(247,221,138,${k % 2 ? .4 : .2})`; ctx.lineWidth = 3; ctx.stroke(); }
  [[1.22, NIGHT], [1.12, '#E6C36A'], [1, IVR]].forEach(([q, c]) => { ctx.beginPath(); ctx.arc(M[0], M[1], M[2] * q, 0, TAU); ctx.fillStyle = c; ctx.fill(); });
  // 探照灯
  (LAND ? [[260, .5], [1660, -.5]] : [[120, .42], [960, -.42]]).forEach(([x, b], i) => { const a = -Math.PI / 2 + b + Math.sin(t * 1.5 + i * 2) * .32, L = LONG * 1.2; const lg = ctx.createRadialGradient(x, H * .85, 10, x, H * .85, L); lg.addColorStop(0, 'rgba(255,241,194,.55)'); lg.addColorStop(1, 'rgba(255,241,194,0)'); ctx.fillStyle = lg; ctx.beginPath(); ctx.moveTo(x, H * .85); ctx.lineTo(x + Math.cos(a - .06) * L, H * .85 + Math.sin(a - .06) * L); ctx.lineTo(x + Math.cos(a + .06) * L, H * .85 + Math.sin(a + .06) * L); ctx.fill(); });
  // 飞艇横过月亮
  const ax = lerp(W * (LAND ? .12 : -.1), W * (LAND ? .8 : .95), inv(0, 2.6, t)), ay = M[1] - (LAND ? 60 : 40); ctx.save(); ctx.translate(ax, ay); ctx.fillStyle = NIGHT; ctx.beginPath(); ctx.ellipse(0, 0, 190, 50, 0, 0, TAU); ctx.fill(); ctx.strokeStyle = '#F7DD8A'; ctx.lineWidth = 4; ctx.stroke(); [-26, -9, 9, 26].forEach(y => { ctx.beginPath(); ctx.ellipse(0, 0, 190, Math.abs(y), 0, y < 0 ? Math.PI : 0, y < 0 ? TAU : Math.PI); ctx.lineWidth = 2; ctx.stroke(); }); ctx.beginPath(); ctx.moveTo(-160, -20); ctx.lineTo(-215, -62); ctx.lineTo(-215, 62); ctx.lineTo(-160, 20); ctx.fill(); ctx.lineWidth = 4; ctx.stroke(); ctx.fillStyle = '#E6C36A'; ctx.fillRect(-40, 52, 90, 20); ctx.restore();
  const tower = (x, w, top, L) => {                                       // 五级阶梯 + 尖顶
    const col = [[EMD, '#4F8F7E'], ['#1A1509', '#C39A3A'], [NIGHT, '#F2D27A']][L], y0 = top + rise * (260 + L * 330), lv = 5;
    ctx.fillStyle = col[0]; ctx.strokeStyle = col[1]; ctx.lineWidth = 3 + L; ctx.beginPath(); ctx.moveTo(x - w / 2, H + 10);
    for (let i = 0; i < lv; i++) { const hw = w / 2 * (1 - i * .19), y = y0 + (H - y0) * [.62, .4, .24, .12, .04][i]; ctx.lineTo(x - hw, y); ctx.lineTo(x - w / 2 * (1 - (i + 1) * .19), y); } ctx.lineTo(x, y0 - w * .55); for (let i = lv - 1; i >= 0; i--) { const hw = w / 2 * (1 - i * .19), y = y0 + (H - y0) * [.62, .4, .24, .12, .04][i]; ctx.lineTo(x + w / 2 * (1 - (i + 1) * .19), y); ctx.lineTo(x + hw, y); } ctx.lineTo(x + w / 2, H + 10); ctx.closePath(); ctx.fill(); ctx.stroke();
    ctx.lineWidth = 2; for (const q of [-.03, .03]) { ctx.beginPath(); ctx.moveTo(x + q * w, y0 + (H - y0) * .04); ctx.lineTo(x + q * w, H); ctx.stroke(); }
    for (let r = 0; r < 3; r++) { const y = y0 + (H - y0) * .06; ctx.beginPath(); ctx.arc(x, y + r * 4, w * (.05 + r * .03), Math.PI, 0); ctx.stroke(); }
    const s = 26 - L * 0; for (let c = -4; c <= 4; c++) { if (Math.abs(c) < 1) continue; const cx = x + c * w * .1, lim = [.05, .05, .13, .25, .42][Math.abs(c)]; for (let y = y0 + (H - y0) * lim + 16; y < H; y += s * 1.5) { const h = hash2(c * 7 + x, Math.round((y - y0) / s) + L * 31), on = h > .42 && t > h * .9; ctx.fillStyle = on ? (h > .9 ? '#9FE3D0' : '#FFE49B') : 'rgba(0,0,0,.35)'; ctx.fillRect(cx - w * .025, y, w * .05, s); } }
  };
  const A = LAND ? [[[150, 200, 420], [420, 170, 520], [690, 190, 380], [1230, 190, 400], [1500, 180, 500], [1780, 210, 400]], [[280, 250, 560], [600, 230, 640], [1320, 230, 620], [1650, 260, 540]], [[70, 260, 760], [960, 330, 430], [1840, 280, 740]]] : [[[90, 180, 860], [330, 170, 960], [760, 170, 930], [990, 190, 830]], [[210, 230, 1130], [880, 230, 1100]], [[60, 230, 1450], [540, 360, 860], [1030, 240, 1420]]];
  A.forEach((row, L) => row.forEach(([x, w, y]) => tower(x + (x - W / 2) * L * .03 * t, w, y, L)));
}
// ④ 孔雀扇
function peacock(ctx, t) {
  const cx = W / 2, cy = LAND ? 985 : 1370, R = LAND ? 1180 : 1330, op = eInOutCubic(inv(0, .62, t)), span = Math.PI * (LAND ? 1.06 : 1.02), a0 = -Math.PI / 2;
  const n = 15; ctx.save(); ctx.translate(cx, cy);
  for (let L = 0; L < 3; L++) for (let q = 0; q < n; q++) {               // 从后往前三层羽毛
    const rr0 = R * [1, .74, .5][L], u = (q + (L & 1 ? .5 : 0)) / (n - 1) - .5; if (Math.abs(u) > .52) continue; const a = a0 + u * span * op, w = rr0 * .118, pulse = 1 + .012 * Math.sin(t * 5 - Math.abs(u) * 8 + L);
    ctx.save(); ctx.rotate(a + Math.PI / 2); ctx.scale(pulse, pulse); const sh = .5 + .5 * Math.sin(u * 9 - t * 4 + L);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-w, -rr0 + w); ctx.arc(0, -rr0 + w, w, Math.PI, 0); ctx.closePath(); ctx.fillStyle = [EMD, NIGHT, EMR][L]; ctx.fill(); ctx.strokeStyle = `rgb(${lerp(180, 250, sh)},${lerp(140, 222, sh)},${lerp(58, 140, sh)})`; ctx.lineWidth = 5; ctx.stroke();
    ctx.lineWidth = 2.5; [-.5, 0, .5].forEach(k => { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(k * w, -rr0 + w * 2); ctx.stroke(); });
    [[.74, '#E6C36A'], [.58, NIGHT], [.42, '#2FA58E'], [.22, IVR]].forEach(([k, c]) => { ctx.beginPath(); ctx.arc(0, -rr0 + w, w * k, 0, TAU); ctx.fillStyle = c; ctx.fill(); }); ctx.restore();
  }
  const m = eOutBack(inv(.35, .75, t), 1.2), rr = SHORT * .23 * Math.max(0, m); for (let q = 0; q < 5; q++) { ctx.beginPath(); ctx.arc(0, 0, rr * (1 - q * .17), 0, TAU); ctx.fillStyle = q % 2 ? goldG(ctx, -rr, rr) : NIGHT; ctx.fill(); ctx.strokeStyle = '#F7DD8A'; ctx.lineWidth = 4; ctx.stroke(); }
  ctx.restore();
  // 字牌
  const e = eOutCubic(inv(.55, .95, t)); if (e <= 0) return; const w = (LAND ? 1060 : 900) * e, h = LAND ? 250 : 290, y = LAND ? 760 : 1270;
  ctx.save(); ctx.beginPath(); ctx.rect(cx - w / 2 - 20, y - 20, w + 40, h + 40); ctx.clip(); ctx.fillStyle = NIGHT; ctx.fillRect(cx - w / 2, y, w, h); ctx.strokeStyle = goldG(ctx, y, y + h); ctx.lineWidth = 8; ctx.strokeRect(cx - w / 2 + 4, y + 4, w - 8, h - 8); ctx.lineWidth = 3; ctx.strokeRect(cx - w / 2 + 20, y + 20, Math.max(0, w - 40), h - 40);
  ctx.textAlign = 'center'; ctx.fillStyle = goldG(ctx, y + 40, y + h - 40); ctx.font = `700 ${LAND ? 150 : 150}px 'Noto Serif SC'`; '夜色正好'.split('').forEach((z, q) => ctx.fillText(z, cx + (q - 1.5) * (LAND ? 215 : 185), y + (LAND ? 178 : 196))); ctx.textAlign = 'left'; ctx.restore();
  if (!LAND) { ctx.save(); ctx.globalAlpha = e; scallops(ctx, 0, 1600, W, H - 1600, t); ctx.fillStyle = goldG(ctx, 1590, 1606); ctx.fillRect(0, 1592, W, 10); ctx.restore(); }
  const bl = LAND ? 24 : 18; for (let q = 0; q <= bl; q++) for (const yy of [y - 26, y + h + 26]) { const x = cx - w / 2 + w * q / bl, on = (q + Math.floor(t * 14)) % 3 > 0; ctx.beginPath(); ctx.arc(x, yy, 9, 0, TAU); ctx.fillStyle = on ? '#FFF1C2' : '#4A3A18'; if (on) { ctx.shadowColor = '#FFD66B'; ctx.shadowBlur = 24; } ctx.fill(); ctx.shadowBlur = 0; }
}
