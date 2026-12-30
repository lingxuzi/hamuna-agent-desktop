// C-049 80 年代赛璐璐：夜色渐变天空、两层楼群按不同速度视差卷动，车身只用亮暗两色平涂加一道高光（赛璐璐上色），
// 动作按每秒 8 格走（有限动画），外面套一层录像带扫描线、跟踪噪声条和 PLAY 字样。由 opus40 的同名场景改写，横屏重新构图。
// 五个分镜：夜街追上前车（0–3）→ 录像带跳带，切到驾驶者侧脸、路灯一道道扫过（3–4.5）→ 转速表斜切进来（4.5–5.25）
// → 速度线里冲隧道、喷蓝火（5.25–7.5）→ 出口白光漫成海边日出（7.5–9.75）。人物、车都是原创造型。
scene({
  id: 'C-049', name: '80 年代赛璐璐动画', dur: 9.75, still: 3.8,
  fonts: ["40px 'Noto Serif SC'", "40px 'Press Start 2P'"],
  text: 'PLAY▶SEP.27 1987夜行天亮了',
  init() {
    const R = mulberry32(34), bl = [];
    for (let L = 0; L < 2; L++) { let x = -100; while (x < 3200) { const w = 70 + R() * 120, h = (L ? 260 : 420) + R() * (L ? 220 : 380); const win = []; for (let yy = 30; yy < h - 20; yy += 26) for (let xx = 14; xx < w - 14; xx += 22) if (R() < .35) win.push([xx, yy, R() < .2]); bl.push({ L, x, w, h, win }); x += w + R() * 20; } }
    return { bl };
  },
  draw(ctx, t, s, f) {
    ctx.save();
    if (t < N1) street(ctx, t, s, f);
    else if (t < N3) { driver(ctx, t, s, f); if (t > N2) tacho(ctx, t, f); }
    else if (t < N4) tunnel49(ctx, t, s, f);
    else dawn(ctx, t, s, f);
    ctx.restore(); ctx.globalAlpha = 1;
    // 速度线擦过去：转速表 → 隧道
    const w = 1 - Math.abs(t - N3) / .16;
    if (w > 0) { const R = mulberry32(Math.floor(t * 24)); for (let k = 0; k < 60; k++) { ctx.fillStyle = ['#FFFFFF', '#FF8CC6', '#6FF3FF', '#12062E'][k % 4]; const h = (4 + R() * 40) * w * SHORT / 700; ctx.fillRect(0, R() * H, W, h); } }
    vhs(ctx, t, f);
  }
});

const N1 = 3, N2 = 4.5, N3 = 5.25, N4 = 7.5, UU = SHORT / 1080, poly = (ctx, c, p) => { ctx.fillStyle = c; ctx.beginPath(); p.forEach(q => ctx.lineTo(q[0], q[1])); ctx.closePath(); ctx.fill(); };

// 录像带：扫描线、跟踪噪声、PLAY；换镜头时跳带（横条错位）
function vhs(ctx, t, f) {
  const j = Math.max(1 - Math.abs(t - N1) / .2, 0), R0 = mulberry32(Math.floor(t * 15) + 9);
  if (j > 0) { ctx.shadowBlur = 0; for (let k = 0; k < 16; k++) { const y = R0() * H, h = (.02 + R0() * .07) * H, dx = (R0() - .5) * 460 * j; ctx.drawImage(ctx.canvas, 0, y, W, h, dx, y, W, h); ctx.drawImage(ctx.canvas, 0, y, W, h, dx - Math.sign(dx) * W, y, W, h); } for (let k = 0; k < 90 * j; k++) { ctx.fillStyle = `rgba(255,255,255,${R0() * .8})`; ctx.fillRect(R0() * W, R0() * H, 30 + R0() * 200, 3); } }
  ctx.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < H; y += 4) ctx.fillRect(0, y, W, 2);
  const ty = ((t * 380) % (H + 300)) - 150; ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.fillRect(0, ty, W, 26);
  const R = mulberry32(f); for (let k = 0; k < 40; k++) { ctx.fillStyle = `rgba(255,255,255,${R() * .5})`; ctx.fillRect(R() * W, ty + R() * 26, 20 + R() * 80, 2); }
  ctx.fillStyle = '#fff'; ctx.font = "44px 'Press Start 2P'"; ctx.shadowColor = '#000'; ctx.shadowOffsetX = 4; ctx.shadowOffsetY = 4; ctx.textAlign = 'left';
  if (f % 30 < 22) ctx.fillText('PLAY ▶', 70, LAND ? 110 : 190); ctx.font = "32px 'Press Start 2P'"; ctx.textAlign = 'right'; ctx.fillText('SEP.27 1987', W - 70, LAND ? 1030 : 1830); ctx.textAlign = 'left'; ctx.shadowColor = 'transparent'; ctx.shadowOffsetX = ctx.shadowOffsetY = 0;
  vignette(ctx, .55, .35);
}

// 侧面车：亮暗两色平涂加一道高光。pal = [亮, 暗, 高光]；lamp 是路灯的光在车身上的位置（-1 到 1）
function carSide(ctx, x, y, k, st, pal, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); ctx.rotate(o.rot || 0);
  if (!o.off) { ctx.save(); ctx.shadowColor = '#FF2A4A'; ctx.shadowBlur = 40; ctx.fillStyle = '#FF3355'; ctx.fillRect(-300, -70, 18, 16); ctx.restore(); const g = ctx.createLinearGradient(300, 0, 760, 0); g.addColorStop(0, 'rgba(255,240,180,.5)'); g.addColorStop(1, 'rgba(255,240,180,0)'); poly(ctx, g, [[300, -84], [760, -130], [760, 24], [300, -70]]); }
  const body = [[-300, -40], [-290, -86], [-130, -100], [-70, -160], [90, -160], [170, -104], [300, -86], [310, -40]];
  poly(ctx, pal[0], body); poly(ctx, pal[1], [[-300, -40], [-296, -66], [306, -62], [310, -40]]);
  poly(ctx, '#1D2A5C', [[-110, -104], [-60, -150], [80, -150], [150, -104]]); poly(ctx, '#6FD6FF', [[-30, -150], [0, -150], [-40, -104], [-70, -104]]);
  if (o.head !== 0) { ctx.fillStyle = '#0B0B1A'; ctx.beginPath(); ctx.arc(40, -126, 20, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(20, -130); ctx.quadraticCurveTo(-10, -110 + Math.sin(st * .75) * 5, -40, -112); ctx.lineTo(24, -118); ctx.fill(); }
  ctx.fillStyle = pal[1]; ctx.fillRect(8, -152, 10, 50); ctx.fillStyle = '#FFE9A8'; ctx.fillRect(284, -86, 20, 10);
  if (o.lamp !== undefined) { ctx.save(); ctx.beginPath(); body.forEach(q => ctx.lineTo(q[0], q[1])); ctx.clip(); const c = o.lamp * 420; poly(ctx, 'rgba(255,226,150,.55)', [[c, -170], [c + 70, -170], [c + 10, -30], [c - 60, -30]]); poly(ctx, 'rgba(255,226,150,.4)', [[c + 90, -170], [c + 104, -170], [c + 44, -30], [c + 30, -30]]); ctx.restore(); }
  for (const w of [-190, 190]) { ctx.fillStyle = '#0B0B1A'; ctx.beginPath(); ctx.arc(w, -30, 50, 0, TAU); ctx.fill(); ctx.fillStyle = '#B9C0D6'; ctx.beginPath(); ctx.arc(w, -30, 28, 0, TAU); ctx.fill(); ctx.strokeStyle = '#555C77'; ctx.lineWidth = 5; for (let q = 0; q < 3; q++) { const a = (o.off ? 0 : st * .9) + q * TAU / 3; ctx.beginPath(); ctx.moveTo(w, -30); ctx.lineTo(w + Math.cos(a) * 26, -30 + Math.sin(a) * 26); ctx.stroke(); } }
  ctx.strokeStyle = pal[2]; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-285, -88); ctx.lineTo(-130, -101); ctx.lineTo(-70, -161); ctx.lineTo(90, -161); ctx.stroke();
  ctx.restore();
}
const RED = ['#E23B4A', '#9E1F33', '#FF9DB8'], TEAL = ['#3E8FA8', '#235A78', '#A8ECF5'];

// 分镜一：夜街。红车从左边冲进来，换道超过前面的青色车，再加速冲出画
function street(ctx, t, s, f) {
  const st = Math.floor(t * 8), q = stepT(t, 24), base = LAND ? 700 : 1120, moon = LAND ? [1420, 270] : [760, 520], rd = LAND ? H - base : 420;
  const sky = ctx.createLinearGradient(0, base - 760, 0, base + 90); sky.addColorStop(0, '#12062E'); sky.addColorStop(.5, '#5A1768'); sky.addColorStop(.85, '#E8517A'); sky.addColorStop(1, '#FFA46B'); ctx.fillStyle = sky; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.shadowColor = '#FFE7B0'; ctx.shadowBlur = 90; ctx.fillStyle = '#FFF0CC'; ctx.beginPath(); ctx.arc(...moon, 150, 0, TAU); ctx.fill(); ctx.restore();
  poly(ctx, 'rgba(90,23,104,.55)', [[moon[0] - 230, moon[1] + 40], [moon[0] + 190, moon[1] + 40], [moon[0] + 250, moon[1] + 62], [moon[0] - 160, moon[1] + 62]]);
  for (const b0 of s.bl) {
    const b = LAND ? { ...b0, h: b0.h * .64, win: b0.win.filter(q => q[1] < b0.h * .64 - 20) } : b0, x = b.x - t * (b.L ? 380 : 150) - (b.L ? 0 : 100); if (x > W || x + b.w < 0) continue;
    ctx.fillStyle = b.L ? '#1A0A2E' : '#35164F'; ctx.fillRect(x, base - b.h, b.w, b.h); ctx.fillStyle = b.L ? '#2B1146' : '#4A2168'; ctx.fillRect(x + b.w - 14, base - b.h, 14, b.h);
    for (const [wx, wy, c] of b.win) { ctx.fillStyle = c ? '#6FF3FF' : '#FFD46B'; ctx.fillRect(x + wx, base - b.h + wy, 10, 12); }
  }
  // 霓虹招牌
  const nx = (LAND ? 620 : 420) - t * 380;
  ctx.save(); ctx.fillStyle = '#12062E'; ctx.fillRect(nx - 25, base - 450, 190, 170); ctx.fillRect(nx + 60, base - 280, 14, 280); ctx.shadowColor = '#FF4F9A'; ctx.shadowBlur = 30; ctx.fillStyle = (st % 6) ? '#FF8CC6' : '#6B2A4F'; ctx.font = "140px 'Noto Serif SC'"; ctx.fillText('夜', nx, base - 313); ctx.shadowColor = '#4FF0FF'; ctx.strokeStyle = '#9FFBFF'; ctx.lineWidth = 6; ctx.strokeRect(nx - 25, base - 450, 190, 170); ctx.restore();
  // 公路
  ctx.fillStyle = '#1B0B26'; ctx.fillRect(0, base, W, rd); ctx.fillStyle = '#2C1238'; ctx.fillRect(0, base + rd * .42, W, rd * .58); ctx.fillStyle = '#FF4F9A'; ctx.fillRect(0, base, W, 6);
  for (let k = 0; k < 9; k++) { const x = ((k * 300 - q * 1500) % 2700 + 2700) % 2700 - 300; ctx.fillStyle = '#FFE49B'; ctx.fillRect(x, base + rd * .4, 150, 9); }
  // 路灯：灯杆掠过，光斑跟着在路面上走
  for (let k = 0; k < 4; k++) { const x = ((k * 760 - q * 1500) % 3040 + 3040) % 3040 - 400; ctx.fillStyle = '#0D0518'; ctx.fillRect(x, base - 330, 12, 330); ctx.fillRect(x, base - 330, 90, 10); ctx.save(); ctx.shadowColor = '#FFE49B'; ctx.shadowBlur = 40; ctx.fillStyle = '#FFF2C4'; ctx.fillRect(x + 56, base - 322, 44, 10); ctx.restore(); ctx.fillStyle = 'rgba(255,226,150,.13)'; ctx.beginPath(); ctx.ellipse(x + 78, base + rd * .4, 230, rd * .24, 0, 0, TAU); ctx.fill(); }
  for (let k = 0; k < 14; k++) { ctx.fillStyle = 'rgba(255,200,230,.35)'; const y = base + 40 + k * rd / 15, x = ((k * 330 - q * (1700 + k * 60)) % (W + 700) + W + 700) % (W + 700) - 400; ctx.fillRect(x, y, 300, 3); }
  // 竖屏路下面是海湾：楼和霓虹的倒影，每秒 8 格地晃
  if (!LAND) {
    const y0 = base + rd; const g = ctx.createLinearGradient(0, y0, 0, H); g.addColorStop(0, '#3A1458'); g.addColorStop(1, '#0E0524'); ctx.fillStyle = g; ctx.fillRect(0, y0, W, H - y0);
    for (let k = 0; k < 90; k++) { const y = y0 + 30 + (k / 90) ** 1.3 * (H - y0 - 30), c = Math.floor(hash1(k) * 5), x = ((hash1(k + 50) * 1500 - t * 200) % 1500 + 1500) % 1500 - 200 + ((st + k) % 3) * 10; ctx.fillStyle = ['#FF8CC6', '#FFD46B', '#6FF3FF', '#FFA46B', '#7A3AA0'][c]; ctx.globalAlpha = .55; ctx.fillRect(x, y, 60 + hash1(k + 9) * 130, 7); } ctx.globalAlpha = 1;
    ctx.fillStyle = '#0D0518'; ctx.fillRect(0, y0 - 14, W, 26); ctx.fillStyle = '#C93B78'; ctx.fillRect(0, y0 - 14, W, 5); for (let k = 0; k < 8; k++) ctx.fillRect(((k * 180 - q * 1500) % 1440 + 1440) % 1440 - 180, y0 - 14, 16, 60);
  }
  const sp = stepT(t, 12), k0 = LAND ? 1.25 : 1.05, lane = eInOutCubic(inv(1, 1.7, sp)), lamp = u => 1 - ((u * 1500 / 760 + .3) % 1) * 2, bob = (st % 2) * 4;
  carSide(ctx, lerp(W + 420, -560, inv(.9, 2.5, sp)), base + rd * .25 - bob, k0 * .82, st, TEAL, { lamp: lamp(t + .1) });
  const x = lerp(-520, W * (LAND ? .42 : .46), eOutCubic(inv(0, .8, sp))) + eInOutCubic(inv(1.1, 2, sp)) * W * .1 + eInCubic(inv(2.45, 3, sp)) * W * 1.1;
  if (sp > 2.45) for (let k = 1; k < 4; k++) { ctx.globalAlpha = .22 / k; carSide(ctx, x - k * 90, base + rd * .72 - bob, k0 * 1.08, st, RED); } ctx.globalAlpha = 1;
  carSide(ctx, x, base + rd * lerp(.38, .72, lane) - bob, k0 * lerp(.92, 1.08, lane), st, RED, { rot: Math.sin(lane * Math.PI) * .035 - (sp > 2.4 ? .03 : 0), lamp: lamp(t) });
}

// 分镜二：驾驶者侧脸。路灯的硬边光一道道扫过，墨镜里映出后退的街灯，头发每秒 8 格地飘
function driver(ctx, t, s, f) {
  const u = t - N1, st = Math.floor(t * 8), k = (LAND ? 1.72 : 1.95) * (1 + u * .03), bg = ctx.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, '#1A0A40'); bg.addColorStop(.6, '#6A1D78'); bg.addColorStop(1, '#C93B78'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  for (let i = 0; i < 46; i++) { const y = hash1(i) * H * .86, w = 140 + hash1(i + 7) * 420, x = ((hash1(i + 20) * 3000 - t * (1300 + hash1(i + 3) * 1500)) % 3000 + 3000) % 3000 - 560; ctx.fillStyle = ['#FFD46B', '#FF8CC6', '#6FF3FF', '#8A3AA8'][i % 4]; ctx.globalAlpha = .25 + .4 * hash1(i + 60); rr(ctx, x, y, w, 8 + hash1(i + 90) * 22, 14); ctx.fill(); } ctx.globalAlpha = 1;
  // 车窗框
  poly(ctx, '#140726', LAND ? [[0, 0], [W, 0], [W, 70], [1500, 60], [330, 60], [0, 190]] : [[0, 0], [W, 0], [W, 330], [820, 300], [240, 300], [0, 420]]);
  poly(ctx, '#140726', LAND ? [[1500, 60], [1590, 60], [W, 610], [W, 800]] : [[820, 300], [900, 300], [W, 660], [W, 860]]);
  ctx.fillStyle = '#FF6FA8'; ctx.fillRect(LAND ? 330 : 240, LAND ? 60 : 300, LAND ? 1170 : 580, 5);
  const bob = (st % 2) * 5; ctx.save(); ctx.translate(LAND ? 850 : 500, (LAND ? 500 : 930) + bob); ctx.scale(k, k);
  const lamp = ((t * 1.35) % 1), lit = lamp < .42;                                          // 路灯扫过时整块受光面变暖，硬边
  const SK = lit ? '#FFD3A8' : '#D98AA0', SH = lit ? '#D8806E' : '#8A4585', HA = lit ? '#3C5FC8' : '#2A2F86', HS = lit ? '#24307E' : '#170F48';
  const wv = i => Math.sin(st * 1.1 + i * 1.7) * 14;
  const hairBack = [[70, -238], [-40, -262], [-150, -222], [-290 + wv(0), -236], [-222, -160], [-372 + wv(1), -128], [-250, -72], [-398 + wv(2), 6], [-240, 24], [-342 + wv(3), 118], [-190, 92], [-226 + wv(4), 190], [-96, 128], [-40, 40]];
  poly(ctx, HS, hairBack);
  // 座椅、夹克
  poly(ctx, '#210C3A', [[-560, 640], [-430, 120], [-330, 60], [-240, 90], [-230, 640]]);
  poly(ctx, SH, [[-60, 60], [70, 160], [76, 300], [-110, 300]]);                               // 脖子
  poly(ctx, '#C22F48', [[-330, 640], [-280, 300], [-120, 206], [-96, 262], [40, 330], [84, 236], [150, 300], [260, 420], [330, 640]]);
  poly(ctx, '#7E1836', [[-330, 640], [-280, 300], [-200, 254], [-170, 400], [-190, 640]]); poly(ctx, '#7E1836', [[40, 330], [84, 236], [110, 260], [80, 400], [20, 640], [-20, 640]]);
  poly(ctx, '#FFE9D8', [[-96, 262], [40, 330], [84, 236], [70, 226], [36, 296], [-90, 236]]);
  ctx.strokeStyle = '#FF9DB8'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-270, 300); ctx.lineTo(-122, 212); ctx.stroke(); ctx.beginPath(); ctx.moveTo(156, 304); ctx.lineTo(262, 420); ctx.stroke();
  // 脸
  const face = () => { ctx.beginPath(); ctx.moveTo(96, -210); ctx.quadraticCurveTo(140, -160, 136, -96); ctx.quadraticCurveTo(130, -66, 142, -44); ctx.lineTo(182, 14); ctx.quadraticCurveTo(186, 30, 150, 34); ctx.lineTo(160, 56); ctx.lineTo(148, 68); ctx.lineTo(156, 88); ctx.quadraticCurveTo(140, 104, 146, 122); ctx.quadraticCurveTo(154, 168, 112, 176); ctx.quadraticCurveTo(40, 172, -60, 92); ctx.lineTo(-90, -40); ctx.lineTo(-60, -200); ctx.closePath(); };
  ctx.fillStyle = SK; face(); ctx.fill(); ctx.save(); face(); ctx.clip();
  poly(ctx, SH, [[-120, -220], [16, -220], [-14, -60], [10, 20], [-6, 70], [60, 128], [150, 158], [150, 220], [-120, 220]]);
  if (lit) { const c = lerp(260, -160, lamp / .42); poly(ctx, 'rgba(255,248,214,.75)', [[c, -230], [c + 60, -230], [c, 200], [c - 60, 200]]); }
  ctx.restore();
  ctx.fillStyle = SH; ctx.beginPath(); ctx.ellipse(-46, -4, 24, 38, -.2, 0, TAU); ctx.fill(); ctx.fillStyle = SK; ctx.beginPath(); ctx.ellipse(-42, -6, 14, 26, -.2, 0, TAU); ctx.fill(); ctx.fillStyle = '#FFE07A'; ctx.beginPath(); ctx.arc(-42, 44, 10, 0, TAU); ctx.fill();
  ctx.strokeStyle = '#6A2348'; ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(148, 68); ctx.quadraticCurveTo(122, 70 - inv(.9, 1.2, u) * 0, 104, 66 - inv(.9, 1.2, stepT(u, 8)) * 14); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(150, 34); ctx.quadraticCurveTo(140, 34, 138, 24); ctx.stroke();
  // 墨镜：镜片里街灯后退
  poly(ctx, '#0B0B1A', [[158, -84], [40, -92], [-58, -56], [-58, -40], [44, -60], [58, 4], [128, 6], [158, -40]]);
  ctx.save(); ctx.beginPath(); [[150, -76], [50, -82], [66, -4], [124, -2], [150, -42]].forEach(q => ctx.lineTo(q[0], q[1])); ctx.clip(); const lg = ctx.createLinearGradient(0, -84, 0, 4); lg.addColorStop(0, '#2A1470'); lg.addColorStop(.6, '#E8517A'); lg.addColorStop(1, '#FFB46B'); ctx.fillStyle = lg; ctx.fillRect(40, -90, 120, 100);
  for (let i = 0; i < 4; i++) { const x = 170 - ((t * 260 + i * 42) % 168); ctx.fillStyle = '#FFF6D0'; ctx.beginPath(); ctx.ellipse(x, -52 + i % 2 * 20, 12, 5, -.2, 0, TAU); ctx.fill(); } poly(ctx, 'rgba(255,255,255,.7)', [[70, -90], [86, -90], [76, 6], [62, 6]]); ctx.restore();
  // 前面的头发
  const bang = [[110, -204], [152, -150 + wv(1) * .3], [104, -164], [108, -104 + wv(2) * .4], [58, -160], [30, -96 + wv(3) * .5], [-4, -150], [-34, -50], [-66, -20], [-108, 60 + wv(4)], [-120, -40], [-190 + wv(2), 30], [-172, -80], [-262 + wv(1), -50], [-200, -150], [-120, -226], [-20, -256], [70, -240]];
  poly(ctx, HA, bang); ctx.strokeStyle = lit ? '#BFD4FF' : '#7C7CE0'; ctx.lineWidth = 11; ctx.beginPath(); ctx.moveTo(74, -206); ctx.quadraticCurveTo(-30, -226, -122, -158); ctx.stroke(); ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(40, -182); ctx.quadraticCurveTo(-30, -196, -92, -148); ctx.stroke();
  // 方向盘和手
  const tu = Math.sin(stepT(u, 8) * 3) * .12; ctx.save(); ctx.translate(430, 380); ctx.rotate(-.35 + tu); ctx.strokeStyle = '#0B0B1A'; ctx.lineWidth = 34; ctx.beginPath(); ctx.ellipse(0, 0, 90, 210, 0, 0, TAU); ctx.stroke(); ctx.strokeStyle = '#4A3A78'; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(-6, 0, 94, 216, 0, Math.PI * .8, Math.PI * 1.5); ctx.stroke(); ctx.restore();
  poly(ctx, '#C22F48', [[210, 640], [240, 440], [330, 330], [386, 376], [340, 640]]); poly(ctx, '#7E1836', [[300, 640], [330, 440], [386, 376], [340, 640]]);
  ctx.fillStyle = '#0B0B1A'; rr(ctx, 318, 272, 88, 100, 26); ctx.fill(); ctx.fillStyle = '#3A3560'; for (let i = 0; i < 4; i++) { rr(ctx, 336, 278 + i * 23, 72, 18, 9); ctx.fill(); }
  ctx.restore(); ctx.lineCap = 'butt';
}

// 分镜三：转速表斜切进画面，指针每秒 12 格地往红区顶
function tacho(ctx, t, f) {
  const u = t - N2, e = eOutExpo(inv(0, .3, u)), q = stepT(u, 12), c = LAND ? [1330, 560] : [560, 1360], R = LAND ? 330 : 390, sh = (1 - e) * (LAND ? 1500 : 1300);
  ctx.save(); LAND ? ctx.translate(sh, 0) : ctx.translate(0, sh); const cut = LAND ? [[1010, -20], [W + 20, -20], [W + 20, H + 20], [700, H + 20]] : [[-20, 1060], [W + 20, 860], [W + 20, H + 20], [-20, H + 20]];
  poly(ctx, '#0B0618', cut); ctx.save(); ctx.beginPath(); cut.forEach(p => ctx.lineTo(...p)); ctx.clip();
  const g = ctx.createRadialGradient(...c, 60, ...c, R * 1.5); g.addColorStop(0, '#2A1050'); g.addColorStop(1, '#0B0618'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.translate(...c); if (q > .35) ctx.translate((f % 2) * 6 - 3, 0); ctx.lineWidth = 16; ctx.strokeStyle = '#5A3A9A'; ctx.beginPath(); ctx.arc(0, 0, R, 0, TAU); ctx.stroke();
  const A = v => Math.PI * .75 + v / 9 * Math.PI * 1.5; ctx.lineWidth = 34; ctx.strokeStyle = '#FF3355'; ctx.beginPath(); ctx.arc(0, 0, R - 40, A(7), A(9)); ctx.stroke();
  ctx.textAlign = 'center'; ctx.font = `${LAND ? 42 : 50}px 'Press Start 2P'`;
  for (let k = 0; k <= 45; k++) { const a = A(k / 5), b = k % 5 === 0; ctx.strokeStyle = '#9FFBFF'; ctx.lineWidth = b ? 8 : 4; ctx.beginPath(); ctx.moveTo(Math.cos(a) * (R - 22), Math.sin(a) * (R - 22)); ctx.lineTo(Math.cos(a) * (R - (b ? 66 : 48)), Math.sin(a) * (R - (b ? 66 : 48))); ctx.stroke(); if (b) { ctx.fillStyle = k >= 35 ? '#FF8CA0' : '#DFFCFF'; ctx.fillText(k / 5, Math.cos(a) * (R - 108), Math.sin(a) * (R - 108) + 20); } }
  ctx.font = "26px 'Press Start 2P'"; ctx.fillStyle = '#FFD46B'; ctx.fillText('x1000', 0, R * .42); ctx.fillText('RPM', 0, R * .54); ctx.textAlign = 'left';
  const v = lerp(2.4, 8.3, eInOutCubic(inv(.1, .62, q))) + (q > .5 ? Math.sin(q * 90) * .15 : 0); ctx.rotate(A(v)); ctx.shadowColor = '#FF7A45'; ctx.shadowBlur = 24; poly(ctx, '#FF7A45', [[-50, -12], [R - 60, -4], [R - 60, 4], [-50, 12]]); ctx.shadowBlur = 0; ctx.fillStyle = '#1B0B26'; ctx.beginPath(); ctx.arc(0, 0, 34, 0, TAU); ctx.fill();
  ctx.restore(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 12; ctx.beginPath(); LAND ? (ctx.moveTo(1010, -20), ctx.lineTo(700, H + 20)) : (ctx.moveTo(-20, 1060), ctx.lineTo(W + 20, 860)); ctx.stroke(); ctx.restore();
}

// 分镜四：隧道车尾视角。灯带冲过镜头，车左右甩尾，尾管喷蓝火，出口的光越来越大
function tunnel49(ctx, t, s, f) {
  const u = t - N3, st = Math.floor(t * 12), sp = stepT(u, 12), ex = eInCubic(inv(.9, 2.25, u)), vx = W / 2 + Math.sin(sp * 2.6) * 60 * UU, vy = LAND ? 430 : 800, ry = LAND ? 1 : 1.5;
  ctx.fillStyle = '#1B0B26'; ctx.fillRect(0, 0, W, H);
  const N = 16, F = LAND ? 900 : 820, off = (u * 9 + u * u * 1.5) % 2;
  const sec = z => ({ r: F / z, x: vx, y: vy });
  for (let k = 0; k <= N; k++) {                                                             // 一圈圈拱壁，亮暗两色交替
    const z = .55 + k - off / 2 * 1 + .0, z2 = Math.max(.3, z), { r } = sec(z2), odd = (k + Math.floor((u * 9 + u * u * 1.5) / 2)) % 2;
    ctx.fillStyle = odd ? '#4A2168' : '#3A1656'; ctx.beginPath(); ctx.ellipse(vx, vy, r, r * ry * .9, 0, Math.PI, 0); ctx.lineTo(vx + r, vy + r * .5); ctx.lineTo(vx - r, vy + r * .5); ctx.fill();
    ctx.fillStyle = odd ? '#241034' : '#1D0B2B'; poly(ctx, ctx.fillStyle, [[vx - r, vy + r * .5], [vx + r, vy + r * .5], [vx + r * 9, vy + r * 4.5], [vx + r * 9, H + r], [vx - r * 9, H + r], [vx - r * 9, vy + r * 4.5]]);
    ctx.save(); ctx.shadowColor = '#FFA46B'; ctx.shadowBlur = 20; ctx.strokeStyle = '#FFD890'; ctx.lineWidth = clamp(r * .035, 2, 26);
    for (const sx of [-1, 1]) { const a = sx < 0 ? Math.PI * 1.24 : Math.PI * 1.76; ctx.beginPath(); ctx.ellipse(vx, vy, r * .985, r * ry * .885, 0, a - .1, a + .1); ctx.stroke(); } ctx.restore();
  }
  for (let k = N; k >= 0; k--) { const z2 = Math.max(.3, .55 + k - off / 2), r = F / z2; if ((k + Math.floor((u * 9 + u * u * 1.5) / 2)) % 2) for (const sx of [-.33, .33]) { const r2 = F / (z2 + .55); poly(ctx, '#FFE49B', [[vx + sx * r - r * .012, vy + r * .5], [vx + sx * r + r * .012, vy + r * .5], [vx + sx * r2 + r2 * .012, vy + r2 * .5], [vx + sx * r2 - r2 * .012, vy + r2 * .5]]); } }
  // 出口
  const er = lerp(34, LONG * .9, ex) * UU ** .5; ctx.save(); ctx.shadowColor = '#FFF0CC'; ctx.shadowBlur = 80; ctx.fillStyle = '#FFF6DC'; ctx.beginPath(); ctx.ellipse(vx, vy, er, er * ry * .9, 0, Math.PI, 0); ctx.lineTo(vx + er, vy + er * .45); ctx.lineTo(vx - er, vy + er * .45); ctx.fill(); ctx.restore();
  // 速度线：从消失点往外
  const R = mulberry32(st * 7 + 1); for (let k = 0; k < 44; k++) { const a = R() * TAU, r0 = (300 + R() * 500) * UU, w = .006 + R() * .012; if (Math.sin(a) > .25) continue; ctx.globalAlpha = .75; poly(ctx, k % 3 ? '#FFFFFF' : '#FF8CC6', [[vx + Math.cos(a) * r0, vy + Math.sin(a) * r0], [vx + Math.cos(a - w) * LONG, vy + Math.sin(a - w) * LONG], [vx + Math.cos(a + w) * LONG, vy + Math.sin(a + w) * LONG]]); } ctx.globalAlpha = 1;
  // 车尾
  const dr = Math.sin(sp * 3.4 + .4), cx = W / 2 + dr * (LAND ? 210 : 90) , cy = LAND ? 890 : 1480, k = (LAND ? 1.32 : 1.42) * (1 - ex * .25), boost = u > .75;
  ctx.save(); ctx.translate(cx, cy - (st % 2) * 6 - ex * 90); ctx.scale(k, k); ctx.rotate(dr * .05);
  ctx.fillStyle = 'rgba(8,2,16,.6)'; ctx.beginPath(); ctx.ellipse(0, 66, 330, 34, 0, 0, TAU); ctx.fill();
  for (let i = 0; i < 9; i++) { const g = ((st * .13 + i * .111) % 1), sx = i % 2 ? 1 : -1; ctx.fillStyle = i % 3 ? '#D9A8D8' : '#A66BB5'; ctx.globalAlpha = (1 - g) * .8; ctx.beginPath(); ctx.arc(sx * (250 + g * 210) - dr * g * 160, 56 - g * 70, 26 + g * 62, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1;
  for (const sx of [-1, 1]) { ctx.fillStyle = '#0B0B1A'; rr(ctx, sx * 226 - 46, -10, 92, 86, 14); ctx.fill(); }
  poly(ctx, '#E23B4A', [[-290, 28], [-300, -60], [-262, -106], [262, -106], [300, -60], [290, 28]]); poly(ctx, '#9E1F33', [[-290, 28], [-297, -20], [297, -20], [290, 28]]);
  poly(ctx, '#E23B4A', [[-224, -104], [-150, -208], [150, -208], [224, -104]]); poly(ctx, '#1D2A5C', [[-196, -108], [-134, -194], [134, -194], [196, -108]]);
  ctx.fillStyle = '#0B0B1A'; ctx.beginPath(); ctx.arc(-62, -140, 28, 0, TAU); ctx.fill(); poly(ctx, '#0B0B1A', [[-90, -140], [-110 + Math.sin(st) * 6, -110], [-30, -108], [-34, -140]]); poly(ctx, '#6FD6FF', [[40, -194], [72, -194], [50, -108], [10, -108]]);
  poly(ctx, '#7E1836', [[-280, -126], [280, -126], [270, -108], [-270, -108]]); ctx.strokeStyle = '#FF9DB8'; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(-280, -127); ctx.lineTo(280, -127); ctx.stroke(); ctx.beginPath(); ctx.moveTo(-150, -209); ctx.lineTo(150, -209); ctx.stroke();
  ctx.fillStyle = '#0B0B1A'; ctx.fillRect(-272, -78, 544, 48); ctx.save(); ctx.shadowColor = '#FF2A4A'; ctx.shadowBlur = 46; ctx.fillStyle = '#FF4A66'; for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) ctx.fillRect(sx * (232 - i * 52) - 22, -72, 44, 36); ctx.restore(); ctx.fillStyle = '#FFC3CC'; for (const sx of [-1, 1]) for (let i = 0; i < 3; i++) ctx.fillRect(sx * (232 - i * 52) - 18, -68, 36, 7);
  ctx.fillStyle = '#FFE9A8'; ctx.fillRect(-64, -74, 128, 40); ctx.fillStyle = '#1B0B26'; ctx.font = "15px 'Press Start 2P'"; ctx.textAlign = 'center'; ctx.fillText('NITE-87', 0, -46); ctx.textAlign = 'left';
  for (const sx of [-110, 110]) { ctx.fillStyle = '#B9C0D6'; ctx.beginPath(); ctx.arc(sx, 22, 17, 0, TAU); ctx.fill(); ctx.fillStyle = '#0B0B1A'; ctx.beginPath(); ctx.arc(sx, 22, 11, 0, TAU); ctx.fill(); if (boost) { const l = 80 + (st % 3) * 34; ctx.save(); ctx.shadowColor = '#4FF0FF'; ctx.shadowBlur = 40; poly(ctx, '#4F9CFF', [[sx - 26, 22], [sx - 34, 22 + l * .5], [sx, 22 + l * 1.3], [sx + 34, 22 + l * .5], [sx + 26, 22]]); ctx.restore(); poly(ctx, '#DFFCFF', [[sx - 13, 22], [sx - 15, 22 + l * .35], [sx, 22 + l * .8], [sx + 15, 22 + l * .35], [sx + 13, 22]]); } }
  ctx.restore();
  ctx.fillStyle = `rgba(255,246,220,${smooth(1.85, 2.22, u)})`; ctx.fillRect(0, 0, W, H);
}

// 分镜五：海边日出。车停在护栏边，人靠着车，风吹头发；镜头慢慢抬，前中后景按不同速度走
function dawn(ctx, t, s, f) {
  const u = t - N4, st = Math.floor(t * 8), pan = (1 - eOutCubic(inv(0, 2.2, u))), hz0 = LAND ? 640 : 1120, sx = LAND ? 1240 : 560, sr = LAND ? 230 : 300, L = d => pan * d * UU;
  const g = ctx.createLinearGradient(0, 0, 0, hz0); g.addColorStop(0, '#2B3F8E'); g.addColorStop(.45, '#B0649E'); g.addColorStop(.8, '#FF9A7A'); g.addColorStop(1, '#FFD890'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.shadowColor = '#FFE7B0'; ctx.shadowBlur = 110; ctx.fillStyle = '#FFF3CF'; ctx.beginPath(); ctx.arc(sx, hz0 - (LAND ? 60 : 90) + L(160) - u * 14, sr, 0, TAU); ctx.fill(); ctx.restore();
  const cloud = (x, y, k, a, b) => { ctx.save(); ctx.translate(x - u * 16 * k, y + L(60)); ctx.scale(k, k); for (const [c, d] of [[b, 0], [a, -14]]) { ctx.fillStyle = c; ctx.beginPath(); for (const [px, py, r] of [[-190, 0, 46], [-110, -30, 66], [0, -56, 86], [104, -26, 64], [190, 0, 44]]) { ctx.moveTo(px + r, py + d); ctx.arc(px, py + d, r, 0, TAU); } ctx.rect(-200, -10 + d, 400, 54); ctx.fill(); } ctx.fillStyle = b; ctx.fillRect(-250, 30, 500, 12); ctx.restore(); };
  if (LAND) { cloud(250, 520, .7, '#FFE2D0', '#D9809C'); cloud(1690, 250, .8, '#FFD6D0', '#C06A9C'); cloud(900, 500, .45, '#FFE2C0', '#E88A80'); } else { cloud(230, 800, .8, '#FFE2D0', '#D9809C'); cloud(900, 640, .7, '#FFD6D0', '#C06A9C'); cloud(820, 1000, .4, '#FFE2C0', '#E88A80'); }
  // 海：太阳下面一路碎光，每秒 8 格地闪
  const sy = hz0 + L(90), sg = ctx.createLinearGradient(0, sy, 0, sy + 420); sg.addColorStop(0, '#FFA87A'); sg.addColorStop(.25, '#B85C98'); sg.addColorStop(1, '#3A3F94'); ctx.fillStyle = sg; ctx.fillRect(0, sy, W, H);
  for (let k = 0; k < 110; k++) { const d = hash1(k + 4) ** 1.4, y = sy + 6 + d * 330, near = k % 3 > 0, w = (30 + 170 * d) * (.5 + hash1(k)), x = near ? sx + (hash1(k + 70) - .5) * (260 + d * 520) : hash1(k + 33) * W; if (hash2(k, st >> 1) < .3) continue; ctx.fillStyle = near ? '#FFF0C0' : '#7A5CB8'; ctx.fillRect(x - w / 2, y, w, 3 + d * 6); }
  poly(ctx, '#7A4A98', LAND ? [[0, sy], [0, sy - 90], [160, sy - 130], [330, sy - 70], [520, sy - 24], [640, sy]] : [[0, sy], [0, sy - 110], [120, sy - 90], [250, sy - 30], [330, sy]]);
  // 海鸥
  ctx.strokeStyle = '#4A2A70'; ctx.lineWidth = 6 * UU; ctx.lineCap = 'round'; for (let k = 0; k < 5; k++) { const x = (LAND ? 820 : 420) + k * 88 + u * 46, y = (LAND ? 330 : 640) - Math.abs(k - 2) * -26 - u * 18 + L(60), w = 30, fl = ((st + k) % 4 < 2 ? -16 : 6); ctx.beginPath(); ctx.moveTo(x - w, y + fl); ctx.quadraticCurveTo(x - w * .4, y - 14, x, y); ctx.quadraticCurveTo(x + w * .4, y - 14, x + w, y + fl); ctx.stroke(); } ctx.lineCap = 'butt';
  // 路面和护栏
  const ry = (LAND ? 850 : 1500) + L(190); ctx.fillStyle = '#3A1C5C'; ctx.fillRect(0, ry, W, H); ctx.fillStyle = '#FFB08A'; ctx.fillRect(0, ry, W, 7); poly(ctx, '#2A1246', [[0, ry + (LAND ? 150 : 210)], [W, ry + (LAND ? 120 : 180)], [W, H + 300], [0, H + 300]]);
  for (let k = 0; k < 12; k++) { ctx.fillStyle = '#5A2A7A'; ctx.fillRect(k * 190 + 30, ry - 74, 22, 80); } ctx.fillStyle = '#F4E4EC'; ctx.fillRect(0, ry - 92, W, 34); ctx.fillStyle = '#C48AB4'; ctx.fillRect(0, ry - 70, W, 12);
  const cx = LAND ? 620 : 470, cy = ry + (LAND ? 96 : 130), ck = LAND ? 1.35 : 1.28;
  poly(ctx, 'rgba(20,6,40,.5)', [[cx - 400 * ck, cy + 22], [cx + 300 * ck, cy + 22], [cx + 120 * ck, cy + 110], [cx - 620 * ck, cy + 110]]);
  carSide(ctx, cx, cy, ck, st, ['#E8505A', '#8E2050', '#FFD8C0'], { off: 1, head: 0 });
  // 人：背光，靠在车头
  ctx.save(); ctx.translate(cx + 285 * ck, cy + 8); ctx.scale(ck * 1.12, ck * 1.12); const w = Math.sin(st * .9) * 7, w2 = Math.sin(st * .9 + 1.4) * 9;
  poly(ctx, '#2B1A5A', [[-22, -150], [22, -150], [40, -4], [14, -4], [0, -98], [-6, -4], [-34, -4]]); poly(ctx, '#120A2A', [[-36, -4], [-4, -4], [2, 8], [-38, 8]]); poly(ctx, '#120A2A', [[12, -4], [42, -4], [56, 8], [12, 8]]);
  poly(ctx, '#C22F48', [[-26, -148], [-34, -232], [-14, -250], [16, -250], [32, -232], [27, -148]]); poly(ctx, '#7E1836', [[-26, -148], [-34, -232], [-14, -250], [-6, -250], [-10, -148]]); poly(ctx, '#7E1836', [[30, -230], [48, -186], [28, -160], [18, -172], [28, -188], [18, -214]]);
  ctx.fillStyle = '#FFC49A'; ctx.fillRect(-7, -262, 14, 16); ctx.beginPath(); ctx.ellipse(4, -284, 22, 27, 0, 0, TAU); ctx.fill(); ctx.fillStyle = '#C8707A'; ctx.beginPath(); ctx.ellipse(-3, -282, 15, 24, 0, 0, TAU); ctx.fill();
  poly(ctx, '#2A2F86', [[24, -304], [12, -318], [-14, -320], [-32, -302], [-66 + w2, -304 + w], [-44, -286], [-84 + w, -272 + w2], [-46, -264], [-70 + w2, -240 + w], [-22, -254], [-10, -284], [8, -300]]); ctx.strokeStyle = '#FFD8A8'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(26, -290); ctx.quadraticCurveTo(24, -314, 4, -319); ctx.stroke(); ctx.beginPath(); ctx.moveTo(33, -232); ctx.lineTo(28, -150); ctx.stroke(); ctx.restore();
  // 前景椰子树
  const px = LAND ? 1760 : 1030, pb = H + 60 + L(320), pt = LAND ? 250 : 760; ctx.strokeStyle = '#180A34'; ctx.lineWidth = 40 * (LAND ? 1 : 1.1); ctx.beginPath(); ctx.moveTo(px + 60, pb); ctx.quadraticCurveTo(px + 70, (pb + pt) / 2, px, pt + L(320)); ctx.stroke();
  for (let k = 0; k < 8; k++) { const a = -Math.PI * .5 + (k - 3.5) * .62 + Math.sin(st * .7 + k) * .035, l = 300 * (LAND ? 1 : 1.05), x0 = px, y0 = pt + L(320), ex = x0 + Math.cos(a) * l, ey = y0 + Math.sin(a) * l * .7 + 110; ctx.fillStyle = '#180A34'; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.quadraticCurveTo(x0 + Math.cos(a) * l * .6, y0 + Math.sin(a) * l * .8 - 40, ex, ey); ctx.quadraticCurveTo(x0 + Math.cos(a) * l * .5, y0 + Math.sin(a) * l * .5 + 40, x0, y0 + 26); ctx.fill(); }
  // 片名
  const e = inv(.75, 1.05, stepT(u, 12)); if (e > 0) { ctx.save(); ctx.globalAlpha = e; ctx.font = `${LAND ? 170 : 230}px 'Noto Serif SC'`; ctx.textAlign = 'center'; ctx.lineJoin = 'round'; const x = LAND ? 520 : W / 2, y = LAND ? 330 : 470; ctx.shadowColor = '#7A1F5A'; ctx.shadowOffsetX = 8; ctx.shadowOffsetY = 8; ctx.fillStyle = '#FFF6DC'; ctx.fillText('天亮了', x, y); ctx.restore(); }
  ctx.fillStyle = `rgba(255,246,220,${1 - smooth(0, .5, u)})`; ctx.fillRect(0, 0, W, H);
}
