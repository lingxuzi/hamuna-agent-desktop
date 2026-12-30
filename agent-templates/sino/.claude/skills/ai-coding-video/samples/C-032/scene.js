// 四个分镜：几何块弹出、标题砸下 → 锯齿边推过去，几何家具一件件掉进房间 → 圆台上的商品跟着拍子换，
// 每换一样背景图案也换一种 → 四块图案板从四边撞进来拼成收尾海报。
// C-032 孟菲斯：撞色几何块（波点圆、三角、波浪线、锯齿条、条纹半圆、格子方块）加粗黑描边，
// 按顺序弹性放大入场，之后每拍整体轻轻一跳；标题错位叠一层黑影。由 opus40 的同名场景改写，横屏重新构图。
scene({
  id: 'C-032', name: '孟菲斯', dur: 9.75, still: 2.4,
  fonts: ["40px 'ZCOOL KuaiLe'"],
  text: '嗨！新品上线今天开卖',
  init() {
    const R = mulberry32(33), conf = [];
    for (let i = 0; i < 46; i++) conf.push({ x: R() * W, y: LAND ? 60 + R() * 960 : 320 + R() * 1400, k: Math.floor(R() * 4), c: ['#FFD23F', '#3BCEAC', '#2E86DE', '#111', '#FF5D8F'][Math.floor(R() * 5)], r: R() * TAU, s: 14 + R() * 18, d: R() * .9 });
    return { conf };
  },
  draw(ctx, t, s) {
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    if (t < M1 + .2) this.hello(ctx, t, s);
    if (t > M1 - .25 && t < M2 + .12) {                                  // 锯齿边从左下推到右上
      const k = eInOutCubic(inv(M1 - .25, M1 + .2, t)), n = 9;
      ctx.save(); if (k < 1) { const L = W + 260, x = lerp(-260, W + 160, k); ctx.beginPath(); ctx.moveTo(-60, -60); for (let i = 0; i <= n * 2; i++) ctx.lineTo(x + (i % 2 ? 110 : 0) + (1 - i / n / 2) * 160 - 80, -60 + i * (H + 120) / n / 2); ctx.lineTo(-60, H + 60); ctx.closePath(); ctx.lineWidth = 60; ctx.strokeStyle = '#111'; ctx.stroke(); ctx.lineWidth = 22; ctx.strokeStyle = '#FFD23F'; ctx.stroke(); ctx.clip(); }
      room(ctx, t - M1); ctx.restore();
    }
    if (t >= M2 - .22 && t < M3 + .5) {                                  // 波点越长越大，盖成下一镜
      const k = inv(M2 - .22, M2 + .1, t); ctx.save();
      if (k < 1) { const c = 180; ctx.beginPath(); for (let y = 0; y < H + c; y += c) for (let x = (y / c % 2) * c / 2; x < W + c; x += c) { const r = c * .8 * eInCubic(inv(0, .75, k - y / H * .25)); ctx.moveTo(x + r, y); ctx.arc(x, y, r, 0, TAU); } ctx.clip(); }
      shelf(ctx, t - M2); ctx.restore();
    }
    if (t >= M3 - .02) finale(ctx, t - M3);
  },
  hello(ctx, t, s) {
    ctx.fillStyle = '#FBC4D4'; ctx.fillRect(0, 0, W, H);
    // background dots grid
    ctx.fillStyle = 'rgba(0,0,0,.12)';
    for (let y = 0; y < H; y += 40) for (let x = (y / 40 % 2) * 20; x < W; x += 40) { ctx.beginPath(); ctx.arc(x, y, 3, 0, TAU); ctx.fill(); }
    const bt = t % BEAT, pulse = 1 + .07 * Math.exp(-bt / .09);
    const pop = d => eOutElastic(inv(d, d + .6, t));
    const put = (x, y, d, rot, fn) => { const s = pop(d) * pulse; if (s <= 0) return; ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s, s); fn(); ctx.restore(); };
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    // 构图：竖屏沿用原版；横屏标题居中，几何块分到四角，波浪线在正上方、锯齿条在标题下面
    const P = LAND ? { ci: [330, 400], tri: [1580, 330], sq: [960, 220], zz: [960, 830], hc: [1620, 840], gr: [300, 840], hd: [960, 580] }
                   : { ci: [320, 760], tri: [800, 560], sq: [560, 420], zz: [560, 1330], hc: [840, 1660], gr: [270, 1610], hd: [540, 990] };
    // teal circle with dots
    put(...P.ci, 0, t * .3, () => {
      ctx.beginPath(); ctx.arc(0, 0, 220, 0, TAU); ctx.fillStyle = '#3BCEAC'; ctx.fill(); ctx.lineWidth = 12; ctx.strokeStyle = '#111'; ctx.stroke();
      ctx.save(); ctx.clip(); ctx.fillStyle = '#111';
      for (let y = -220; y < 220; y += 44) for (let x = -220; x < 220; x += 44) { ctx.beginPath(); ctx.arc(x + (y / 44 % 2) * 22, y, 7, 0, TAU); ctx.fill(); }
      ctx.restore();
    });
    // yellow triangle
    put(...P.tri, .12, -.2 + Math.sin(t * 4) * .1, () => {
      ctx.beginPath(); ctx.moveTo(0, -150); ctx.lineTo(140, 110); ctx.lineTo(-140, 110); ctx.closePath();
      ctx.fillStyle = '#FFD23F'; ctx.fill(); ctx.lineWidth = 12; ctx.strokeStyle = '#111'; ctx.stroke();
    });
    // blue squiggle
    put(...P.sq, .24, 0, () => {
      ctx.beginPath(); for (let x = -260; x <= 260; x += 6) ctx.lineTo(x, Math.sin(x * .045 + t * 8) * 34);
      ctx.lineWidth = 26; ctx.strokeStyle = '#2E86DE'; ctx.stroke();
    });
    // zigzag band
    put(...P.zz, .36, -.08, () => {
      ctx.fillStyle = '#111'; ctx.fillRect(-380, -46, 760, 92);
      ctx.beginPath(); for (let i = 0; i <= 19; i++) ctx.lineTo(-380 + i * 40, i % 2 ? -26 : 26);
      ctx.lineWidth = 12; ctx.strokeStyle = '#FFD23F'; ctx.stroke();
    });
    // striped half circle
    put(...P.hc, .48, Math.sin(t * 3) * .2, () => {
      ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 150, Math.PI, 0); ctx.closePath(); ctx.clip();
      for (let i = -160; i < 160; i += 28) { ctx.fillStyle = (i / 28) % 2 ? '#FF5D8F' : '#fff'; ctx.fillRect(i, -160, 14, 170); }
      ctx.restore(); ctx.beginPath(); ctx.arc(0, 0, 150, Math.PI, 0); ctx.closePath(); ctx.lineWidth = 12; ctx.strokeStyle = '#111'; ctx.stroke();
    });
    // grid square
    put(...P.gr, .6, .3 + t * .2, () => {
      ctx.fillStyle = '#fff'; ctx.fillRect(-110, -110, 220, 220); ctx.strokeStyle = '#111'; ctx.lineWidth = 5;
      for (let i = -110; i <= 110; i += 36.6) { ctx.beginPath(); ctx.moveTo(i, -110); ctx.lineTo(i, 110); ctx.moveTo(-110, i); ctx.lineTo(110, i); ctx.stroke(); }
      ctx.lineWidth = 12; ctx.strokeRect(-110, -110, 220, 220);
    });
    // confetti
    s_conf(ctx, s.conf, t, pop, pulse);
    // headline
    const hs = eOutBack(inv(1.05, 1.35, t), 2.5) * (1 + .05 * Math.exp(-bt / .08));
    if (hs > 0) {
      ctx.save(); ctx.translate(...P.hd); ctx.rotate(-.06); ctx.scale(hs, hs); ctx.textAlign = 'center';
      ctx.font = "150px 'ZCOOL KuaiLe'"; ctx.lineJoin = 'round';
      ctx.fillStyle = '#111'; ctx.fillText('嗨！新品上线', 12, 12);
      ctx.lineWidth = 14; ctx.strokeStyle = '#111'; ctx.strokeText('嗨！新品上线', 0, 0);
      ctx.fillStyle = '#FFF'; ctx.fillText('嗨！新品上线', 0, 0); ctx.restore();
    }
  }
});
function s_conf(ctx, conf, t, pop, pulse) {
  for (const c of conf) {
    const s = pop(c.d) * pulse; if (s <= 0) continue;
    ctx.save(); ctx.translate(c.x, c.y + Math.sin(t * 3 + c.r) * 8); ctx.rotate(c.r + t * 1.5); ctx.scale(s, s);
    ctx.fillStyle = c.c; ctx.strokeStyle = '#111'; ctx.lineWidth = 4;
    if (c.k === 0) { ctx.beginPath(); ctx.arc(0, 0, c.s * .6, 0, TAU); ctx.fill(); ctx.stroke(); }
    else if (c.k === 1) { ctx.beginPath(); ctx.moveTo(0, -c.s); ctx.lineTo(c.s, c.s * .7); ctx.lineTo(-c.s, c.s * .7); ctx.closePath(); ctx.fill(); ctx.stroke(); }
    else if (c.k === 2) { ctx.fillRect(-c.s, -5, c.s * 2, 10); ctx.strokeRect(-c.s, -5, c.s * 2, 10); }
    else { ctx.beginPath(); for (let i = 0; i < 5; i++) ctx.lineTo(-c.s + i * c.s / 2, i % 2 ? -8 : 8); ctx.strokeStyle = c.c; ctx.lineWidth = 6; ctx.stroke(); }
    ctx.restore();
  }
}

const M1 = 3, M2 = 5.625, M3 = 7.875;
const INK = '#111', PNK = '#FF5D8F', YLW = '#FFD23F', MNT = '#3BCEAC', BLU = '#2E86DE', ROS = '#FBC4D4', WHT = '#FFFDF5', ORG = '#FF8A3D';
const inkUp = (c, w = 12) => { c.lineWidth = w; c.strokeStyle = INK; c.stroke(); };
// 图案：kind 0 波点 1 小波浪 2 斜条 3 碎块（水磨石） 4 格子 5 小三角
function motif(c, kind, x, y, w, h, bg, a, b, off = 0) {
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = bg; c.fillRect(x, y, w, h); c.translate(x, y);
  if (kind === 0) { c.fillStyle = a; for (let j = -1; j < h / 74 + 1; j++) for (let i = -1; i < w / 74 + 1; i++) { c.beginPath(); c.arc(i * 74 + (j & 1) * 37 + off % 74, j * 74 + 20, 15, 0, TAU); c.fill(); } }
  else if (kind === 1) { c.lineWidth = 11; for (let j = -1; j < h / 105 + 1; j++) for (let i = -1; i < w / 170 + 2; i++) { const px = i * 170 + (j & 1) * 85 + off % 170 - 85, py = j * 105 + 40, r = (hash2(i + 5, j + 9) - .5) * 1.6; c.save(); c.translate(px, py); c.rotate(r); c.strokeStyle = (i + j) & 1 ? a : b; c.beginPath(); for (let q = 0; q <= 24; q++) c.lineTo(q * 3.4 - 41, Math.sin(q * .8) * 12); c.stroke(); c.restore(); } }
  else if (kind === 2) { c.fillStyle = a; for (let i = -h; i < w + 140; i += 130) { const p = i + off % 130; c.beginPath(); c.moveTo(p, h); c.lineTo(p + h, 0); c.lineTo(p + h + 65, 0); c.lineTo(p + 65, h); c.fill(); } }
  else if (kind === 3) { const cs = [a, b, INK, WHT]; for (let j = -1; j < h / 62 + 1; j++) for (let i = -1; i < w / 62 + 1; i++) { const u = hash2(i + 11, j + 3), v = hash2(i + 41, j + 7); c.save(); c.translate(i * 62 + u * 40, j * 62 + v * 40); c.rotate(u * 9); c.fillStyle = cs[Math.floor(v * 4)]; const z = 9 + u * 13; c.beginPath(); c.moveTo(-z, -z * .5); c.lineTo(z * .4, -z * .8); c.lineTo(z, z * .3); c.lineTo(-z * .3, z * .7); c.fill(); c.restore(); } }
  else if (kind === 4) { c.strokeStyle = a; c.lineWidth = 6; for (let i = 0; i < w + 66; i += 66) { c.beginPath(); c.moveTo(i, 0); c.lineTo(i, h); c.stroke(); } for (let j = 0; j < h + 66; j += 66) { c.beginPath(); c.moveTo(0, j); c.lineTo(w, j); c.stroke(); } }
  else { for (let j = -1; j < h / 96 + 1; j++) for (let i = -1; i < w / 96 + 1; i++) { c.save(); c.translate(i * 96 + (j & 1) * 48, j * 96 + 48); c.rotate(hash2(i, j) * TAU); c.beginPath(); c.moveTo(0, -20); c.lineTo(20, 16); c.lineTo(-20, 16); c.closePath(); c.fillStyle = (i + j) & 1 ? a : b; c.fill(); c.restore(); } }
  c.restore();
}

// ② 房间：几何家具按拍子掉进来，落地压扁再弹回
function room(ctx, t) {
  const fl = LAND ? 830 : 1400, k = LAND ? 1.12 : 1.3;
  motif(ctx, 1, 0, 0, W, fl, '#BFEFE0', PNK, WHT);
  motif(ctx, 3, 0, fl, W, H - fl, '#F7E6CF', PNK, BLU);
  ctx.fillStyle = INK; ctx.fillRect(0, fl - 8, W, 16);
  const beat = Math.exp(-((t + BEAT) % BEAT) / .09);
  const drop = (x, y, d, fn, sc = 1) => { const u = inv(d, d + .26, t); if (u <= 0) return; const land = t - d - .26, sq = land > 0 ? Math.exp(-land / .1) * Math.cos(land * 34) * .22 : -.08, b = land > .4 ? beat * .025 : 0; ctx.save(); ctx.translate(x, lerp(-900, y, u * u)); ctx.scale(k * sc * (1 + sq + b), k * sc * (1 - sq - b)); fn(); ctx.restore(); };
  const box = (x, y, w, h, c) => { ctx.beginPath(); ctx.rect(x, y, w, h); ctx.fillStyle = c; ctx.fill(); inkUp(ctx); };
  const ball = (x, y, r, c) => { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = c; ctx.fill(); inkUp(ctx); };
  const g = fl + (LAND ? 120 : 130), g2 = LAND ? g : 1740;
  // 墙上的镜子
  const mk = eOutElastic(inv(.05, .65, t)), mx = LAND ? 1400 : 770, my = LAND ? 285 : 420; ctx.save(); ctx.translate(mx, my); ctx.scale(mk * k, mk * k);
  ctx.beginPath(); for (let i = 0; i <= 72; i++) { const a = i / 72 * TAU, r = 150 + Math.sin(a * 9 + t * 3) * 15; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fillStyle = PNK; ctx.fill(); inkUp(ctx);
  ball(0, 0, 104, '#D9F3FF'); ctx.save(); ctx.beginPath(); ctx.arc(0, 0, 98, 0, TAU); ctx.clip(); ctx.fillStyle = '#fff'; ctx.rotate(-.7); const gl = ((t * 160) % 420) - 210; ctx.fillRect(gl, -120, 26, 240); ctx.fillRect(gl + 44, -120, 10, 240); ctx.restore(); ctx.restore();
  // 斜臂书架
  drop(LAND ? 400 : 330, g, .1, () => {
    box(-170, -60, 340, 60, INK); ctx.save(); ctx.beginPath(); ctx.rect(-164, -54, 328, 48); ctx.clip(); ctx.fillStyle = WHT; for (let i = -180; i < 180; i += 40) ctx.fillRect(i, -60, 18, 60); ctx.restore();
    const arm = (x, y, a, c) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); box(-20, -190, 40, 190, c); ctx.restore(); };
    arm(-60, -60, -.5, PNK); arm(60, -60, .5, BLU); box(-190, -262, 380, 34, YLW); arm(-40, -262, .42, MNT); arm(40, -262, -.42, ORG); box(-150, -470, 300, 34, PNK);
    arm(-60, -470, -.62, BLU); arm(60, -470, .62, YLW); ball(0, -498, 28, MNT);
    for (let i = 0; i < 3; i++) box(-168 + i * 34, -262 - 84 + i * 12, 34, 84 - i * 12, [WHT, ORG, BLU][i]);
  });
  // 落地灯
  drop(LAND ? 1010 : 800, g - (LAND ? 40 : 60), .85, () => {
    if (t > 1.4) { ctx.fillStyle = 'rgba(255,240,150,.55)'; ctx.beginPath(); ctx.moveTo(-90, -390); ctx.lineTo(90, -390); ctx.lineTo(190, -80); ctx.lineTo(-190, -80); ctx.fill(); }
    ball(-70, -16, 22, PNK); ball(70, -16, 22, PNK); box(-110, -66, 220, 34, MNT);
    box(-12, -380, 24, 314, WHT); ctx.fillStyle = INK; for (let i = 0; i < 8; i++) ctx.fillRect(-12, -372 + i * 40, 24, 18);
    ctx.beginPath(); ctx.arc(0, -390, 110, Math.PI, 0); ctx.closePath(); ctx.fillStyle = YLW; ctx.fill(); inkUp(ctx); ball(0, -506, 20, PNK);
  });
  // 扶手椅：圆、方、半圆拼的
  drop(LAND ? 1480 : 330, g2 + (LAND ? 60 : 0), 1.22, () => {
    ball(-110, -22, 26, YLW); ball(110, -22, 26, YLW);
    ctx.beginPath(); ctx.arc(0, -210, 140, Math.PI, 0); ctx.lineTo(140, -90); ctx.lineTo(-140, -90); ctx.closePath(); ctx.fillStyle = BLU; ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = INK; for (let y = -350; y < -80; y += 40) for (let x = -140; x < 150; x += 40) { ctx.beginPath(); ctx.arc(x + (y / 40 & 1) * 20, y, 6, 0, TAU); ctx.fill(); } ctx.restore(); inkUp(ctx);
    box(-150, -140, 300, 80, PNK); ball(-160, -170, 44, MNT); ball(160, -170, 44, MNT);
  });
  // 花瓶
  drop(LAND ? 1770 : 830, g2 - (LAND ? 70 : 0), 1.6, () => {
    const sw = Math.sin(t * 5) * .08; ctx.save(); ctx.translate(0, -190); [[-.42, PNK], [0, YLW], [.42, WHT]].forEach(([a, c], i) => { ctx.save(); ctx.rotate(a + sw); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, -150 - (i === 1 ? 50 : 0)); inkUp(ctx, 10); ctx.translate(0, -160 - (i === 1 ? 50 : 0)); for (let q = 0; q < 6; q++) { ctx.beginPath(); ctx.arc(Math.cos(q * TAU / 6) * 30, Math.sin(q * TAU / 6) * 30, 21, 0, TAU); ctx.fillStyle = c; ctx.fill(); inkUp(ctx, 8); } ball(0, 0, 18, ORG); ctx.restore(); }); ctx.restore();
    box(-34, -200, 68, 40, YLW); ball(0, -110, 62, WHT); ctx.save(); ctx.beginPath(); ctx.arc(0, -110, 56, 0, TAU); ctx.clip(); ctx.fillStyle = INK; for (let q = -60; q < 60; q += 30) ctx.fillRect(q, -180, 14, 140); ctx.restore(); ctx.beginPath(); ctx.moveTo(0, -80); ctx.lineTo(74, 0); ctx.lineTo(-74, 0); ctx.closePath(); ctx.fillStyle = PNK; ctx.fill(); inkUp(ctx);
  });
}

// ③ 圆台换商品：墨镜、磁带、雪糕，各配一种图案
function shelf(ctx, t) {
  const i = clamp(Math.floor(t / .75), 0, 2), lt = t - i * .75, k = eOutElastic(inv(-.06, .55, lt)), b = 1 + .05 * Math.exp(-((t + BEAT) % BEAT) / .08);
  const [kd, bg, c1, c2, disc] = [[2, YLW, '#FFE68A', 0, PNK], [5, PNK, YLW, WHT, MNT], [0, BLU, '#8CC6FF', 0, YLW]][i];
  motif(ctx, kd, 0, 0, W, H, bg, c1, c2, t * 120);
  const cx = W / 2, cy = LAND ? 500 : 860, z = LAND ? 1.15 : 1.25;
  ctx.save(); ctx.translate(cx, cy); ctx.scale(z, z);
  ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(18, 18, 370 * b, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, 370 * b, 0, TAU); ctx.fillStyle = disc; ctx.fill(); inkUp(ctx, 14);
  ctx.save(); ctx.rotate(t * .8); ctx.setLineDash([26, 30]); ctx.lineWidth = 12; ctx.strokeStyle = WHT; ctx.beginPath(); ctx.arc(0, 0, 325, 0, TAU); ctx.stroke(); ctx.restore();
  // 圆台
  ctx.beginPath(); ctx.rect(-250, 300, 500, 70); ctx.fillStyle = WHT; ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = INK; for (let q = -250 - (t * 60) % 60; q < 260; q += 60) ctx.fillRect(q, 300, 28, 70); ctx.restore(); inkUp(ctx);
  ctx.beginPath(); ctx.rect(-300, 366, 600, 48); ctx.fillStyle = ORG; ctx.fill(); inkUp(ctx);
  ctx.save(); ctx.translate(0, 60 + Math.sin(t * 6) * 8); ctx.rotate(-.1 + (1 - Math.min(1, k)) * -1.4 + Math.sin(t * 4) * .04); ctx.scale(k, k);
  if (i === 0) {
    [-1, 1].forEach(q => { ctx.beginPath(); ctx.moveTo(q * 40, -70); ctx.lineTo(q * 270, -110); ctx.quadraticCurveTo(q * 280, 110, q * 150, 110); ctx.quadraticCurveTo(q * 40, 100, q * 40, -70); ctx.fillStyle = MNT; ctx.fill(); inkUp(ctx, 16); ctx.beginPath(); ctx.moveTo(q * 72, -44); ctx.lineTo(q * 236, -72); ctx.quadraticCurveTo(q * 238, 74, q * 148, 78); ctx.quadraticCurveTo(q * 74, 70, q * 72, -44); ctx.fillStyle = INK; ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = '#5A6BFF'; const gx = ((t * 500 + q * 90) % 700) - 350; ctx.beginPath(); ctx.moveTo(gx, 100); ctx.lineTo(gx + 90, -120); ctx.lineTo(gx + 150, -120); ctx.lineTo(gx + 60, 100); ctx.fill(); ctx.restore(); });
    ctx.beginPath(); ctx.moveTo(-44, -54); ctx.quadraticCurveTo(0, -90, 44, -54); ctx.lineWidth = 30; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 10; ctx.strokeStyle = MNT; ctx.stroke();
  } else if (i === 1) {
    rr(ctx, -250, -165, 500, 320, 28); ctx.fillStyle = YLW; ctx.fill(); inkUp(ctx, 16); rr(ctx, -205, -125, 410, 175, 16); ctx.fillStyle = WHT; ctx.fill(); inkUp(ctx, 10);
    ctx.fillStyle = PNK; ctx.fillRect(-200, -120, 400, 34); ctx.fillStyle = BLU; ctx.fillRect(-200, -86, 400, 18);
    rr(ctx, -140, -44, 280, 74, 37); ctx.fillStyle = INK; ctx.fill(); [-95, 95].forEach(x => { ctx.save(); ctx.translate(x, -7); ctx.rotate(t * 7); ctx.beginPath(); ctx.arc(0, 0, 27, 0, TAU); ctx.fillStyle = WHT; ctx.fill(); ctx.fillStyle = INK; for (let q = 0; q < 6; q++) { ctx.rotate(TAU / 6); ctx.fillRect(-4, 12, 8, 14); } ctx.restore(); });
    ctx.beginPath(); ctx.moveTo(-150, 154); ctx.lineTo(-120, 84); ctx.lineTo(120, 84); ctx.lineTo(150, 154); ctx.closePath(); ctx.fillStyle = ORG; ctx.fill(); inkUp(ctx, 10); [-60, 60].forEach(x => { ctx.beginPath(); ctx.arc(x, 122, 13, 0, TAU); ctx.fillStyle = INK; ctx.fill(); });
  } else {
    rr(ctx, -26, 120, 52, 130, 26); ctx.fillStyle = '#F2C999'; ctx.fill(); inkUp(ctx, 14); ctx.beginPath(); ctx.moveTo(-125, 150); ctx.lineTo(-125, -130); ctx.arc(0, -130, 125, Math.PI, 0); ctx.lineTo(125, 150); ctx.closePath(); ctx.fillStyle = PNK; ctx.fill(); ctx.save(); ctx.clip(); ctx.fillStyle = MNT; ctx.fillRect(-130, 20, 260, 140); ctx.beginPath(); ctx.moveTo(-130, 40); for (let q = 0; q <= 26; q++) ctx.lineTo(-130 + q * 10, 20 + Math.sin(q * .75 + t * 5) * 16); ctx.lineTo(130, 60); ctx.closePath(); ctx.fill(); for (let q = 0; q < 16; q++) { ctx.save(); ctx.translate(-100 + hash1(q) * 200, -220 + hash1(q + 30) * 220); ctx.rotate(q); ctx.fillStyle = [WHT, YLW, INK, BLU][q % 4]; ctx.fillRect(-15, -5, 30, 10); ctx.restore(); } ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.fillRect(-95, -130, 20, 250); ctx.restore(); inkUp(ctx, 16);
  }
  ctx.restore(); ctx.restore();
  // 角上的小块按拍换位
  const q = Math.floor((t + BEAT) / BEAT), C = LAND ? [[230, 250], [1690, 260], [240, 860], [1680, 850]] : [[190, 230], [890, 230], [200, 1660], [880, 1660]];
  C.forEach(([x, y], n) => { ctx.save(); ctx.translate(x, y); ctx.rotate(q * .5 + n + Math.sin(t * 3 + n) * .1); ctx.scale(b * 1.1, b * 1.1); const ty = (n + q) % 4; ctx.beginPath(); if (ty === 0) { ctx.arc(0, 0, 80, 0, Math.PI); ctx.closePath(); } else if (ty === 1) { ctx.moveTo(0, -90); ctx.lineTo(85, 65); ctx.lineTo(-85, 65); ctx.closePath(); } else if (ty === 2) ctx.rect(-62, -62, 124, 124); else { for (let e = 0; e <= 6; e++) ctx.lineTo(-120 + e * 40, e % 2 ? -34 : 34); ctx.lineWidth = 46; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 24; ctx.strokeStyle = MNT; ctx.stroke(); ctx.restore(); return; } ctx.fillStyle = [WHT, MNT, ORG, WHT][(n + q) % 4]; ctx.fill(); inkUp(ctx); ctx.restore(); });
}

// ④ 四块图案板撞进来，中间一条标题
function finale(ctx, t) {
  const hw = W / 2, hh = H / 2, D = [[-1, 0], [0, -1], [1, 0], [0, 1]];
  [[0, 0, 0, MNT, INK, 0], [1, 1, 0, YLW, PNK, BLU], [3, 1, 1, ROS, BLU, YLW], [4, 0, 1, BLU, '#7DB8F2', 0]].forEach(([k, i, j, bg, a, b], n) => { const e = eOutBack(inv(n * .06, n * .06 + .3, t), 1.1), [dx, dy] = D[[0, 1, 2, 3][n]]; const x = i * hw + dx * hw * (1 - e) * 1.1, y = j * hh + dy * hh * (1 - e) * 1.1; if (inv(n * .06, n * .06 + .01, t) <= 0) return; motif(ctx, k, x - 20, y - 20, hw + 40, hh + 40, bg, a, b, t * 60); });
  const c = eOutBack(inv(.1, .4, t), 1.2); ctx.fillStyle = INK; ctx.fillRect(hw - 9, hh - hh * c, 18, H * c); ctx.fillRect(hw - hw * c, hh - 9, W * c, 18);
  const b = Math.exp(-(t % BEAT) / .09), pop = d => eOutElastic(inv(d, d + .6, t)) * (1 + .06 * b);
  const put = (x, y, d, r, fn) => { const k = pop(d); if (k <= 0) return; ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.scale(k, k); fn(); ctx.restore(); };
  const S1 = LAND ? [[330, 210], [1580, 220], [1600, 850], [340, 860]] : [[270, 370], [810, 360], [810, 1560], [270, 1560]];
  put(...S1[0], .3, Math.sin(t * 4) * .15, () => { ctx.beginPath(); ctx.arc(0, 0, 130, 0, TAU); ctx.fillStyle = PNK; ctx.fill(); inkUp(ctx); ctx.beginPath(); ctx.arc(0, 0, 60, 0, TAU); ctx.fillStyle = YLW; ctx.fill(); inkUp(ctx); });
  put(...S1[1], .38, -.2 + t * .3, () => { ctx.beginPath(); ctx.moveTo(0, -150); ctx.lineTo(140, 110); ctx.lineTo(-140, 110); ctx.closePath(); ctx.fillStyle = MNT; ctx.fill(); inkUp(ctx); });
  put(...S1[2], .46, -t * .4, () => { ctx.beginPath(); for (let q = 0; q < 24; q++) { const r = q % 2 ? 96 : 150; ctx.lineTo(Math.cos(q * TAU / 24) * r, Math.sin(q * TAU / 24) * r); } ctx.closePath(); ctx.fillStyle = ORG; ctx.fill(); inkUp(ctx); });
  put(...S1[3], .54, .1, () => { ctx.beginPath(); for (let x = -170; x <= 170; x += 6) ctx.lineTo(x, Math.sin(x * .055 + t * 8) * 34); ctx.lineWidth = 50; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 26; ctx.strokeStyle = YLW; ctx.stroke(); });
  const fs = LAND ? 250 : 200; { const k = eOutBack(inv(.55, .85, t), 1.3) * (1 + .03 * b); if (k <= 0) return; ctx.save(); ctx.translate(hw, hh); ctx.rotate(-.05); ctx.scale(k, k);
    const w = fs * 4.6, h = fs * 1.6; ctx.fillStyle = INK; ctx.fillRect(-w / 2 + 20, -h / 2 + 20, w, h); ctx.beginPath(); ctx.rect(-w / 2, -h / 2, w, h); ctx.fillStyle = WHT; ctx.fill(); inkUp(ctx, 14);
    ctx.textAlign = 'center'; ctx.font = `${fs}px 'ZCOOL KuaiLe'`; '今天开卖'.split('').forEach((z, q) => { const y = fs * .35 - 26 * Math.exp(-((t - q * .06 + BEAT) % BEAT) / .1), x = (q - 1.5) * fs * 1.04; ctx.fillStyle = INK; ctx.fillText(z, x + 9, y + 9); ctx.lineWidth = 12; ctx.strokeStyle = INK; ctx.strokeText(z, x, y); ctx.fillStyle = [PNK, BLU, MNT, ORG][q]; ctx.fillText(z, x, y); });
    ctx.restore(); ctx.textAlign = 'left'; }
}
