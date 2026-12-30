// C-015 窗花剪纸：整张红纸先画好再用 destination-out 镂空出对称纹样，扇形裁切模拟展开，洞里透出暖光。
// 展开的团花 → 风琴折收成一叠，剪刀沿折边剪、拉开成手拉手的一串 → 一刀剪开画面，窗格上贴满窗花。前半由 opus40 的同名场景改写，横屏重新构图。
const T1 = 3.0, T2 = 5.8, RED = '#D42A20', PW = 240;
// 折线和三次曲线混写的轮廓 → 点列：[x,y] 直线，[x1,y1,x2,y2,x,y] 曲线
const outline = (P, sx = 1) => { const o = [[...P[0]]]; let q = P[0]; for (const c of P.slice(1)) { if (c.length === 2) { o.push(c); q = c; continue; } for (let i = 1; i <= 14; i++) { const u = i / 14, v = 1 - u; o.push([v ** 3 * q[0] + 3 * v * v * u * c[0] + 3 * v * u * u * c[2] + u ** 3 * c[4], v ** 3 * q[1] + 3 * v * v * u * c[1] + 3 * v * u * u * c[3] + u ** 3 * c[5]]); } q = [c[4], c[5]]; } return o; };
const KID = outline([[0, 72], [30, 72, 50, 80, 58, 90], [46, 40, 126, 20, 132, 75], [134, 120, 108, 132, 90, 130], [102, 172, 92, 215, 62, 245], [38, 258], [42, 282], [90, 285, 160, 310, 240, 290], [240, 356], [190, 374, 140, 372, 98, 364], [120, 440, 150, 540, 188, 606], [150, 634, 130, 600, 104, 628], [104, 664], [144, 662, 142, 690, 112, 690], [28, 690], [28, 628], [0, 622]]);
const BUN = outline([[0, 150], [14, 146, 22, 136, 27, 122], [12, 40, 36, 8, 60, 12], [98, 20, 92, 90, 82, 128], [124, 160, 124, 232, 84, 262], [120, 284, 170, 306, 240, 290], [240, 356], [196, 372, 160, 372, 134, 362], [196, 440, 196, 600, 136, 650], [184, 648, 184, 690, 142, 690], [0, 690]]);
const LAN = outline([[0, 34], [80, 40, 160, 30, 240, 8], [240, 28], [160, 50, 90, 56, 46, 56], [46, 76], [160, 92, 160, 222, 46, 238], [46, 256], [24, 256], [30, 330], [0, 330]]);
// 剪纸的几种镂空：月牙、锯齿、水滴、圆点
const CUT = {
  moon(g, x, y, r, a, k = .5) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.arc(0, 0, r, -1.35, 1.35); g.quadraticCurveTo(r * k, 0, r * Math.cos(1.35), -r * Math.sin(1.35)); g.fill(); g.restore(); },
  drop(g, x, y, l, w, a) { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w, -l * .4, w, -l, 0, -l); g.bezierCurveTo(-w, -l, -w, -l * .4, 0, 0); g.fill(); g.restore(); },
  teeth(g, x, y, r, a0, a1, n, d) { for (let i = 0; i < n; i++) { const a = lerp(a0, a1, (i + .5) / n), h = Math.abs(a1 - a0) / n * .38; g.beginPath(); g.moveTo(x + Math.cos(a - h) * r, y + Math.sin(a - h) * r); g.lineTo(x + Math.cos(a) * (r + d), y + Math.sin(a) * (r + d)); g.lineTo(x + Math.cos(a + h) * r, y + Math.sin(a + h) * r); g.fill(); } },
  dot(g, x, y, r) { g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
};
const kidCut = g => { CUT.moon(g, 38, 172, 17, -Math.PI / 2, .3); for (let i = 0; i < 5; i++) CUT.dot(g, 62 + Math.cos(i / 5 * TAU) * 9, 206 + Math.sin(i / 5 * TAU) * 9, 4.5); CUT.moon(g, 0, 210, 20, Math.PI / 2, .3); for (let i = 0; i < 3; i++) CUT.drop(g, 14 + i * 19, 116 - i * 3, 24, 7, .3 + i * .28); CUT.dot(g, 98, 78, 13);
  CUT.teeth(g, 0, 262, 42, .3, 1.5, 5, 18); for (let i = 0; i < 4; i++) { CUT.moon(g, 128 + i * 28, 328 - i * 1.5, 18, Math.PI, .35); }
  for (let i = 0; i < 8; i++) CUT.drop(g, Math.sin(i / 8 * TAU) * 16, 450 - Math.cos(i / 8 * TAU) * 16, 48, 17, i / 8 * TAU); CUT.dot(g, 0, 450, 8); CUT.teeth(g, 0, 450, 74, -1.2, 1.5, 9, 16); for (let i = 0; i < 5; i++) CUT.drop(g, 14 + i * 32, 606 - i * 3, 42, 11, .05 + i * .07); CUT.moon(g, 70, 672, 16, -Math.PI / 2, .3); };
const bunCut = g => { CUT.drop(g, 56, 118, 78, 13, .06); CUT.dot(g, 46, 190, 12); CUT.moon(g, 0, 232, 16, Math.PI / 2, .2); for (let i = 0; i < 3; i++) CUT.drop(g, 62, 216 + i * 3, 38, 4, 1.25 + i * .28); for (let i = 0; i < 4; i++) CUT.moon(g, 128 + i * 28, 328 - i * 1.5, 18, Math.PI, .35); CUT.teeth(g, 0, 272, 36, .2, 1.5, 5, 18);
  for (let i = 0; i < 6; i++) { CUT.drop(g, Math.sin(i / 6 * TAU) * 22, 480 - Math.cos(i / 6 * TAU) * 22, 58, 24, i / 6 * TAU); CUT.moon(g, 118 - Math.abs(i - 2.5) * 5, 400 + i * 38, 17, 0, .4); } CUT.dot(g, 0, 480, 11); for (let i = 0; i < 4; i++) CUT.drop(g, 16 + i * 30, 640, 34, 10, 0); };
const lanCut = g => { for (let i = 0; i < 4; i++) CUT.moon(g, 14 + i * 26, 157, 46 - i * 8, 0, .75); CUT.moon(g, 60 + 80, 40, 8, -1.5, .2); CUT.dot(g, 196, 26, 5); g.fillRect(8, 62, 30, 6); g.fillRect(8, 246, 30, 5); for (let i = 0; i < 3; i++) g.fillRect(4 + i * 9, 270, 3, 54); };
function half(P, cut, h, col) { const c = mk(PW * 2, h * 2), g = c.getContext('2d'); g.scale(2, 2); g.fillStyle = col; g.beginPath(); P.forEach(p => g.lineTo(...p)); g.fill(); g.globalCompositeOperation = 'destination-out'; cut(g); return c; }
// 窗上的小团花：种子决定层数、瓣数和镂空，折几折剪出来的样子
function rosette(seed, r = 200) {
  const c = mk(r * 2 + 8, r * 2 + 8), g = c.getContext('2d'), R = mulberry32(seed), n = [8, 6, 12, 10][seed % 4]; g.translate(r + 4, r + 4); g.fillStyle = RED; g.beginPath(); const sq = seed % 3 === 2; for (let i = 0; i <= 360; i++) { const a = i / 360 * TAU, k = sq ? .92 / Math.pow(Math.abs(Math.cos(a)) ** 1.35 + Math.abs(Math.sin(a)) ** 1.35, 1 / 1.35) * 1.05 : .93 + .07 * Math.abs(Math.cos(a * n / 2)) - .02 * (i % 6 < 3); g.lineTo(Math.cos(a) * r * Math.min(1, k), Math.sin(a) * r * Math.min(1, k)); } g.fill(); g.globalCompositeOperation = 'destination-out';
  for (let k = 0; k < n; k++) { g.save(); g.rotate(k / n * TAU); CUT.drop(g, 0, -r * .13, r * (.24 + .05 * (seed % 3)), r * .075 * 8 / n, 0); g.rotate(Math.PI / n); if (seed % 2) CUT.moon(g, 0, -r * .42, r * .13, -Math.PI / 2, .3); else { CUT.drop(g, 0, -r * .34, r * .2, r * .06, .0); CUT.dot(g, 0, -r * .27, r * .025); } CUT.drop(g, 0, -r * (sq ? .58 : .64), r * .19, r * .05, 0); g.rotate(-Math.PI / n); if (seed % 4 < 2) { CUT.dot(g, 0, -r * .52, r * .05); CUT.moon(g, 0, -r * .72, r * .14, -Math.PI / 2, .45); } else { CUT.moon(g, -r * .07, -r * .56, r * .1, Math.PI, .3); CUT.moon(g, r * .07, -r * .56, r * .1, 0, .3); CUT.drop(g, 0, -r * .7, r * .15, r * .05, 0); } g.restore(); }
  CUT.teeth(g, 0, 0, r * .47, 0, TAU, n * 4, r * .035); CUT.dot(g, 0, 0, r * .05); return c;
}
// 正中的大窗花：鲤鱼跃过莲花
function carp() {
  const c = mk(900, 900), g = c.getContext('2d'); g.translate(450, 450); g.fillStyle = RED; g.strokeStyle = RED;
  g.lineWidth = 26; g.beginPath(); g.arc(0, 0, 420, 0, TAU); g.stroke(); for (let i = 0; i < 48; i++) { const a = i / 48 * TAU; g.beginPath(); g.arc(Math.cos(a) * 420, Math.sin(a) * 420, 21, 0, TAU); g.fill(); }
  // 水浪托底
  for (let i = 0; i < 5; i++) { const x = -270 + i * 135, y = 330 - (2 - Math.abs(i - 2)) * -18; for (const r of [96, 62, 28]) { g.lineWidth = 15; g.beginPath(); g.arc(x, y - 6, r, Math.PI, TAU); g.stroke(); } }
  // 莲花、莲叶
  g.save(); g.translate(215, 190); for (let i = -3; i <= 3; i++) { g.save(); g.rotate(i * .38); g.beginPath(); g.moveTo(0, 60); g.bezierCurveTo(56, 0, 44, -90, 0, -132); g.bezierCurveTo(-44, -90, -56, 0, 0, 60); g.fill(); g.restore(); } g.restore();
  // 鱼身
  const body = outline([[-300, -40], [-250, -190, -20, -250, 110, -110], [190, -30, 190, 30, 214, 60], [250, 0, 330, -40, 372, -30], [330, 20, 330, 60, 350, 130], [290, 100, 240, 100, 196, 104], [110, 120, 20, 60, -60, 70], [-160, 90, -270, 60, -300, -40]]);
  const D = g.globalCompositeOperation; g.globalCompositeOperation = 'destination-out'; g.lineWidth = 34; g.lineJoin = 'round'; g.beginPath(); body.forEach(p => g.lineTo(...p)); g.closePath(); g.stroke(); g.globalCompositeOperation = D; g.fill();
  const fin = P => { g.globalCompositeOperation = 'source-over'; g.beginPath(); outline(P).forEach(p => g.lineTo(...p)); g.closePath(); g.fill(); }; fin([[-110, -190], [-80, -290, 40, -330, 110, -300], [70, -260, 90, -200, 70, -140]]); fin([[-90, 62], [-120, 120, -90, 190, -40, 214], [-30, 170, 0, 130, 10, 66]]);
  g.globalCompositeOperation = 'destination-out'; g.lineWidth = 9;
  CUT.dot(g, -212, -70, 27); g.globalCompositeOperation = 'source-over'; CUT.dot(g, -208, -72, 13); g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(-240, -46, 120, -.85, .95); g.lineWidth = 12; g.stroke(); CUT.moon(g, -262, -6, 22, 1.9, .2);
  for (let r = 0; r < 5; r++) for (let i = 0; i < 6 - (r > 2 ? r - 2 : 0); i++) { const x = -72 + r * 50 + (i % 2) * 3, y = -158 + r * 14 + i * 36 + (r % 2) * 16; if (y < 62 + r * 8) CUT.moon(g, x, y, 18, 0, .45); }
  for (let i = 0; i < 5; i++) { CUT.drop(g, 226 + i * 6, 40 + i * 14, 70 + i * 4, 6, 1.05 + i * .24); CUT.drop(g, -60 + i * 30, -190 - i * 4, 66, 7, .2 + i * .1); } for (let i = 0; i < 4; i++) CUT.drop(g, -76 + i * 20, 82, 74 - i * 10, 6, Math.PI - .2 - i * .06 + .2);
  g.save(); g.translate(215, 190); for (let i = -3; i <= 3; i++) { g.save(); g.rotate(i * .38); CUT.drop(g, 0, -40, 66, 10, 0); g.restore(); } g.restore();
  g.globalCompositeOperation = 'source-over'; for (const [x, y, r] of [[-250, -250, 34], [-300, -180, 20], [230, -250, 30], [280, -170, 18], [-200, 160, 24], [-280, 130, 15]]) { g.lineWidth = 10; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); }
  return c;
}
function scissors(g, x, y, a, open, z) {
  g.save(); g.translate(x, y); g.rotate(a); g.scale(z, z); g.shadowColor = 'rgba(60,20,10,.4)'; g.shadowBlur = 16; g.shadowOffsetY = 14;
  for (const s of [1, -1]) { g.save(); g.translate(-170, 0); g.rotate(s * open); g.scale(1, s); g.fillStyle = s > 0 ? '#3A3942' : '#4B4A55'; g.beginPath(); g.moveTo(190, -2); g.quadraticCurveTo(80, -34, -20, -24); g.lineTo(-20, 10); g.lineTo(188, 2); g.fill(); g.strokeStyle = g.fillStyle; g.lineWidth = 26; g.lineCap = 'round'; g.beginPath(); g.moveTo(-10, -4); g.quadraticCurveTo(-60, 6, -90, 36); g.stroke(); g.lineWidth = 22; g.beginPath(); g.ellipse(-168, 66, 88, 52, .2, 0, TAU); g.stroke(); g.shadowColor = 'transparent'; g.strokeStyle = '#D9A441'; g.lineWidth = 6; g.beginPath(); g.ellipse(-168, 66, 88, 52, .2, .6, 2.6); g.stroke(); g.restore(); }
  g.fillStyle = '#D9A441'; g.beginPath(); g.arc(-170, 0, 13, 0, TAU); g.fill(); g.restore();
}
scene({
  id: 'C-015', name: '窗花剪纸', dur: 9.375, still: 9.0,
  fonts: ["900 150px 'Noto Serif SC'"],
  text: '福',
  init() {
    const pc = mk(900, 900), g = pc.getContext('2d');
    g.translate(450, 450); g.fillStyle = '#D42A20'; g.beginPath(); g.arc(0, 0, 420, 0, TAU); g.fill();
    g.globalCompositeOperation = 'destination-out'; g.fillStyle = '#000';
    const N = 16;
    for (let k = 0; k < N; k++) {
      g.save(); g.rotate(k / N * TAU);
      // teardrops
      g.beginPath(); g.moveTo(0, -300); g.bezierCurveTo(40, -330, 30, -380, 0, -395); g.bezierCurveTo(-30, -380, -40, -330, 0, -300); g.fill();
      // sawtooth edge
      for (let j = 0; j < 4; j++) { const a = (j / 4 - .5) * (TAU / N); g.save(); g.rotate(a); g.beginPath(); g.moveTo(-10, -421); g.lineTo(0, -404); g.lineTo(10, -421); g.fill(); g.restore(); }
      // crescents
      g.save(); g.rotate(Math.PI / N); g.beginPath(); g.arc(0, -250, 30, 0, TAU); g.fill(); g.restore();
      // petals
      g.beginPath(); g.ellipse(0, -185, 16, 48, 0, 0, TAU); g.fill();
      g.save(); g.rotate(Math.PI / N); g.beginPath(); g.arc(0, -140, 11, 0, TAU); g.fill(); g.restore();
      g.restore();
    }
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#D42A20';
    for (let k = 0; k < N; k++) { g.save(); g.rotate((k + .5) / N * TAU); g.beginPath(); g.arc(0, -250, 18, 0, TAU); g.fill(); g.restore(); }
    g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(0, 0, 112, 0, TAU); g.fill();
    g.globalCompositeOperation = 'source-over'; g.fillStyle = '#D42A20'; g.lineWidth = 14; g.strokeStyle = '#D42A20'; g.beginPath(); g.arc(0, 0, 100, 0, TAU); g.stroke();
    g.font = "900 150px 'Noto Serif SC'"; g.textAlign = 'center'; g.fillText('福', 0, 52);
    const R = mulberry32(10), sn = []; for (let i = 0; i < 70; i++) sn.push([R() * W, R() * H, 2 + R() * 4, R()]);
    // 花边：横屏是两个角花，竖屏是上下两条
    const bd = mk(W, H), b = bd.getContext('2d'); b.fillStyle = '#C8261C';
    if (LAND) [[0, H], [W, H]].forEach(([x, y], i) => { b.save(); b.translate(x, y); b.scale(i ? -1 : 1, -1); b.beginPath(); b.moveTo(0, 0); b.lineTo(300, 0); b.quadraticCurveTo(120, 60, 0, 300); b.closePath(); b.fill(); b.globalCompositeOperation = 'destination-out'; for (let k = 0; k < 5; k++) { b.beginPath(); b.arc(40 + k * 36, 40 + (4 - k) * 8, 12, 0, TAU); b.fill(); } b.restore(); });
    else for (const [y, s, h] of [[0, 1, 200], [H, -1, 380]]) { b.save(); b.translate(0, y); b.scale(1, s); b.beginPath(); b.moveTo(0, 0); b.lineTo(W, 0); for (let i = 9; i > 0; i--) { const x = i * 120; b.quadraticCurveTo(x, h, x - 60, h); b.quadraticCurveTo(x - 120, h, x - 120, h - 70); } b.closePath(); b.fill(); b.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 9; i++) { const x = 60 + i * 120; CUT.drop(b, x, h - 76, -62 * -1, 20, Math.PI); for (const q of [-1, 1]) CUT.moon(b, x + q * 30, h - 100, 24, q > 0 ? 0 : Math.PI, .4); CUT.dot(b, x + 60, h - 100, 11); if (h > 300) { for (let k = 0; k < 8; k++) CUT.drop(b, x + Math.sin(k / 8 * TAU) * 9, h - 200 - Math.cos(k / 8 * TAU) * 9, 34, 11, k / 8 * TAU); CUT.dot(b, x + 60, h - 200, 9); CUT.dot(b, x + 60, h - 230, 6); CUT.dot(b, x + 60, h - 170, 6); CUT.moon(b, x, h - 300, 46, Math.PI / 2, .75); CUT.moon(b, x, h - 296, 26, Math.PI / 2, .6); } } b.restore(); }
    const mkh = (P, c, h) => [half(P, c, h, '#DB3226'), half(P, c, h, '#B8211A')];
    return { pc, bd, F: mk(W, H), paper: makePaper('#1C2A4E', { seed: 101, blot: 14, fiber: .9 }), desk: makePaper('#EFD9AC', { seed: 55, blot: 16, fiber: .8 }), wall: makePaper('#17213E', { seed: 9, blot: 18, grain: 14 }), sn, kid: mkh(KID, kidCut, 700), bun: mkh(BUN, bunCut, 700), lan: mkh(LAN, lanCut, 340), ros: Array.from({ length: 12 }, (_, i) => rosette(i + 3)), carp: carp() };
  },
  disc(ctx, t, s) {
    ctx.drawImage(s.paper, 0, 0, W, H);
    const cx = W / 2, cy = LAND ? H / 2 : 830, glow = smooth(.9, 2.0, t);
    const unf = eInOutCubic(inv(0, 1.05, t)), ang = lerp(TAU / 16, TAU, unf);
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(-Math.PI / 2 - ang / 2 + Math.PI / 2 * 0);
    ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 470, -Math.PI / 2 - ang / 2, -Math.PI / 2 + ang / 2); ctx.closePath(); ctx.restore();
    const clipPath = new Path2D(); clipPath.moveTo(cx, cy); clipPath.arc(cx, cy, 470, -Math.PI / 2 - ang / 2, -Math.PI / 2 + ang / 2); clipPath.closePath();
    // glow behind
    if (glow > 0) { ctx.save(); ctx.clip(clipPath); const g = ctx.createRadialGradient(cx, cy, 0, cx, cy, 440); g.addColorStop(0, `rgba(255,214,120,${glow})`); g.addColorStop(.7, `rgba(255,150,60,${glow * .85})`); g.addColorStop(1, `rgba(255,120,40,${glow * .4})`); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, 425, 0, TAU); ctx.fill(); ctx.restore(); }
    ctx.save(); ctx.clip(clipPath);
    const sc = lerp(.92, 1, eOutCubic(t / 1.2)); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.rotate(Math.sin(t * .8) * .02);
    ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 18;
    ctx.drawImage(s.pc, -450, -450); ctx.restore();
    // outer glow halo
    if (glow > 0) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; const g = ctx.createRadialGradient(cx, cy, 380, cx, cy, 640); g.addColorStop(0, `rgba(255,140,60,${.35 * glow})`); g.addColorStop(1, 'rgba(255,140,60,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    // gold flecks drifting
    for (const [x, y, r, p] of s.sn) { const yy = (y + t * 60 * (p + .4)) % H; ctx.fillStyle = `rgba(255,210,120,${.3 + .5 * Math.abs(Math.sin(t * 3 + p * 20))})`; ctx.beginPath(); ctx.arc(x + Math.sin(t + p * 8) * 16, yy, r, 0, TAU); ctx.fill(); }
    ctx.drawImage(s.bd, 0, 0);
  },
  // 一串剪纸：n 个折面，e 是拉开的程度
  chain(ctx, im, cx, y, z, h, e, t, ph) {
    const n = LAND ? 10 : 8, c = lerp(1, .955 + .045 * Math.sin(t * 5 + ph), e), w = PW * z * c, pit = w * lerp(.02, 1, e), x0 = cx - (pit * (n - 1) + w) / 2, d = lerp(.02, .1, Math.sin(e * Math.PI)) + .035 * e * (1.2 - c) * 8;
    ctx.save(); ctx.shadowColor = 'rgba(90,30,10,.38)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 16; ctx.shadowOffsetX = 6;
    for (let k = n - 1; k >= 0; k--) { const o = k % 2, x = x0 + k * pit; ctx.save(); ctx.translate(x, y + Math.sin(t * 3.4 + k * .55 + ph) * 9 * e); ctx.transform(1, (o ? -1 : 1) * d, 0, 1, 0, o ? d * w : 0); if (o) { ctx.translate(w, 0); ctx.scale(-1, 1); } ctx.drawImage(im[o], 0, 0, w + .6, h * z); ctx.restore(); }
    ctx.restore();
  },
  cutting(ctx, t, s) {
    ctx.drawImage(s.desk, 0, 0, W, H); const g0 = ctx.createRadialGradient(W * .4, H * .3, 100, W * .5, H * .5, LONG * .7); g0.addColorStop(0, 'rgba(255,250,225,.5)'); g0.addColorStop(1, 'rgba(150,80,30,.35)'); ctx.fillStyle = g0; ctx.fillRect(0, 0, W, H);
    const big = LAND ? 1.36 : 2.0, sp = inv(1.42, 2.05, t), e = eOutBack(sp, .9), zr = LAND ? 1.0 : .75, z = lerp(big, zr, eInOutCubic(sp)), yb = (H - 700 * big) / 2, y = lerp(yb, LAND ? 350 : 660, eInOutCubic(sp));
    if (sp > 0) { const e2 = eOutBack(inv(1.62, 2.2, t), .9), e3 = eOutBack(inv(1.75, 2.35, t), .9); if (e3 > 0) this.chain(ctx, s.lan, W / 2, lerp(-300, LAND ? 26 : 210, Math.min(1, e3)), LAND ? .9 : .95, 340, e3, t, 2); if (!LAND && e2 > 0) this.chain(ctx, s.bun, W / 2, lerp(H + 50, 1260, Math.min(1, e2)), .75, 700, e2, t, 1); this.chain(ctx, s.kid, W / 2, y, z, 700, clamp(e, 0, 1.06), t, 0); return; }
    // 折好的一叠：剪过的部分掉下去
    const w = PW * z, x0 = (W - w) / 2, p = inv(.12, 1.32, t), O = KID, L = polyLen(O), iA = O.findIndex(q => q[0] === 240), pts = resample(O, 160), at = clamp(p * 160, 0, 159.9), i0 = Math.floor(at), tip = pts[i0], nx = pts[Math.min(160, i0 + 3)];
    ctx.save(); ctx.translate(x0, y); ctx.scale(z, z); ctx.shadowColor = 'rgba(90,30,10,.4)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 20;
    for (let k = 3; k > 0; k--) { ctx.fillStyle = k % 2 ? '#A81D16' : '#C92A20'; ctx.fillRect(k * 5, k * 3, PW, 700); ctx.shadowColor = 'transparent'; }
        const reg = [[...O.slice(0, iA + 1), [240, 0], [0, 0]], [...O.slice(iA + 1), [0, 700], [240, 700]]], frac = polyLen(O.slice(0, iA + 1)) / L, fall = [inv(frac, frac + .01, p) ? t - (.12 + frac * 1.2) : 0, p >= 1 ? t - 1.32 : 0];
    ctx.fillStyle = '#DB3226'; ctx.beginPath(); O.forEach(q => ctx.lineTo(...q)); ctx.closePath(); ctx.fill();
    if (fall[0] > 0) { ctx.save(); ctx.beginPath(); O.slice(0, iA + 1).forEach(q => ctx.lineTo(...q)); ctx.lineTo(264, 290); ctx.lineTo(264, -8); ctx.lineTo(-4, -8); ctx.lineTo(-4, 72); ctx.closePath(); ctx.shadowColor = 'transparent'; ctx.clip(); ctx.scale(1 / z, 1 / z); ctx.translate(-x0, -y); ctx.drawImage(s.desk, 0, 0, W, H); ctx.fillStyle = g0; ctx.fillRect(0, 0, W, H); ctx.restore(); }
    reg.forEach((r, i) => { const f = Math.max(0, fall[i]); ctx.save(); ctx.shadowColor = f ? 'rgba(90,30,10,.35)' : 'transparent'; ctx.translate(120 + f * 500, 100 + i * 480 + f * f * 2600 - f * 300 * (1 - i)); ctx.rotate(f * (i ? 2.2 : 3)); ctx.translate(-120, -100 - i * 480); ctx.fillStyle = '#DB3226'; ctx.beginPath(); r.forEach(q => ctx.lineTo(...q)); ctx.closePath(); ctx.fill(); if (!f) { ctx.strokeStyle = '#DB3226'; ctx.lineWidth = 1.5; ctx.stroke(); } ctx.restore(); });
    ctx.shadowColor = 'transparent'; ctx.strokeStyle = 'rgba(255,220,170,.55)'; ctx.setLineDash([12, 9]); ctx.lineWidth = 2.5; ctx.beginPath(); O.forEach(q => ctx.lineTo(...q)); ctx.stroke(); ctx.setLineDash([]);
    if (p > 0 && p < 1) { ctx.strokeStyle = '#6E0F0A'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; drawPartial(ctx, O, p); }
    ctx.restore();
    // 碎纸屑
    for (let i = 0; i < 26; i++) { const b = .2 + i * .045, q = t - b; if (q < 0) continue; const k = pts[Math.floor(clamp((b - .12) / 1.2) * 160)], R = mulberry32(i + 3), x = x0 + k.x * z + (R() - .2) * 420 * q, yy = y + k.y * z + 1500 * q * q - 260 * q; ctx.save(); ctx.translate(x, yy); ctx.rotate(q * 9 + i); ctx.fillStyle = i % 2 ? '#DB3226' : '#A81D16'; ctx.beginPath(); ctx.moveTo(-12, -9); ctx.lineTo(15, 0); ctx.lineTo(-9, 12); ctx.fill(); ctx.restore(); }
    if (t < 1.42) { const a = Math.atan2(nx.y - tip.y, nx.x - tip.x); let aa = 0; for (let k = -9; k <= 9; k++) { const u = pts[clamp(i0 + k, 0, 159)], v = pts[clamp(i0 + k + 1, 1, 160)]; aa += Math.atan2(v.y - u.y, v.x - u.x) / 19; } const out = eInCubic(inv(1.3, 1.42, t)), inn = 1 - eOutCubic(inv(0, .14, t)); scissors(ctx, x0 + tip.x * z - out * 500 - inn * 500, y + tip.y * z + out * 700, clamp(aa, -.7, 1.5) * .8, .08 + .2 * Math.abs(Math.sin(t * 15)), LAND ? 1.15 : 1.3); }
  },
  // 夜里的窗：木格糊白纸，屋里的灯把红纸映透
  windowS(ctx, t, s) {
    ctx.drawImage(s.wall, 0, 0, W, H); const nx = LAND ? 6 : 4, ny = LAND ? 3 : 6, p = LAND ? 292 : 244, gw = nx * p, gh = ny * p, x0 = (W - gw) / 2, y0 = LAND ? (H - gh) / 2 : 190, z = lerp(1.13, 1, eOutCubic(inv(0, 2.6, t))), cx = W / 2, cy = y0 + gh / 2;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(z, z); ctx.translate(-cx, -cy); const br = .72 + .28 * smooth(1.2, 2.2, t) + .025 * Math.sin(t * 9);
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; const hg = ctx.createRadialGradient(cx, cy, gh * .3, cx, cy, LONG * .72); hg.addColorStop(0, `rgba(255,150,60,${.5 * br})`); hg.addColorStop(1, 'rgba(255,120,40,0)'); ctx.fillStyle = hg; ctx.fillRect(-200, -200, W + 400, H + 400); ctx.restore();
    const lx = cx + Math.sin(t * .8) * 120, lg = ctx.createRadialGradient(lx, cy + 40, 40, lx, cy, LONG * .52); lg.addColorStop(0, '#FFF3C8'); lg.addColorStop(.45, '#FFD27C'); lg.addColorStop(1, '#D9843A'); ctx.globalAlpha = br; ctx.fillStyle = '#7A3A14'; ctx.globalAlpha = 1; ctx.fillRect(x0, y0, gw, gh); ctx.globalAlpha = br; ctx.fillStyle = lg; ctx.fillRect(x0, y0, gw, gh); ctx.globalAlpha = 1;
    // 木格
    const wood = '#3B1B10', bar = (x, y, w, h) => { ctx.fillStyle = wood; ctx.fillRect(x, y, w, h); ctx.fillStyle = 'rgba(255,190,110,.35)'; w > h ? ctx.fillRect(x, y, w, 2.5) : ctx.fillRect(x, y, 2.5, h); };
    const big = LAND ? [2, .5, 2, 2] : [1, 2, 2, 2], inBig = (i, j) => LAND ? (i >= 2 && i < 4) : (i >= 1 && i < 3 && j >= 2 && j < 4);
    for (let i = 0; i <= nx; i++) for (let j = 0; j < ny; j++) if (!(inBig(i, j) && inBig(i - 1, j))) bar(x0 + i * p - 7, y0 + j * p - 7, 14, p + 14);
    for (let j = 0; j <= ny; j++) for (let i = 0; i < nx; i++) if (!(inBig(i, j) && inBig(i, j - 1))) bar(x0 + i * p - 7, y0 + j * p - 7, p + 14, 14);
    const B = LAND ? [x0 + 2 * p, y0 + (gh - 2 * p) / 2, 2 * p] : [x0 + p, y0 + 2 * p, 2 * p]; if (LAND) { bar(B[0], B[1] - 7, B[2], 14); bar(B[0], B[1] + B[2] - 7, B[2], 14); for (let k = 1; k < 8; k++) for (const yy of [y0, B[1] + B[2]]) bar(B[0] + k * B[2] / 8 - 3, yy, 6, p / 2); }
    ctx.lineWidth = 30; ctx.strokeStyle = '#2A120A'; ctx.strokeRect(x0 - 14, y0 - 14, gw + 28, gh + 28); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(255,170,90,.4)'; ctx.strokeRect(x0 - 29, y0 - 29, gw + 58, gh + 58);
    // 贴窗花
    const put = (im, x, y, d, t0, k) => { const a = inv(t0, t0 + .16, t); if (a <= 0) return; const q = lerp(1.35, 1, eOutCubic(a)); ctx.save(); ctx.translate(x, y); ctx.rotate(lerp(.35, 0, eOutCubic(a)) * (k % 2 ? 1 : -1)); ctx.scale(q, q); ctx.globalAlpha = a; ctx.shadowColor = 'rgba(120,30,0,.45)'; ctx.shadowBlur = 12; ctx.shadowOffsetX = 5; ctx.shadowOffsetY = 7; ctx.drawImage(im, -d / 2, -d / 2, d, d); ctx.restore(); };
    put(s.carp, B[0] + B[2] / 2, B[1] + B[2] / 2, B[2] * .95, .3, 0); const cells = []; for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if (!inBig(i, j)) cells.push([i, j]); cells.sort((a, b) => Math.hypot(a[0] + .5 - nx / 2, a[1] + .5 - ny / 2) - Math.hypot(b[0] + .5 - nx / 2, b[1] + .5 - ny / 2) || a[0] - b[0]);
    cells.forEach(([i, j], k) => put(s.ros[(i * 5 + j * 7) % 12], x0 + (i + .5) * p, y0 + (j + .5) * p, p * .84, .56 + k * (LAND ? .094 : .0625), k)); ctx.restore();
    // 檐下的雪、窗台
    if (!LAND) { const y = y0 + gh + 60; ctx.fillStyle = '#24130D'; ctx.fillRect(0, y, W, 34); ctx.fillStyle = '#E8EDF6'; ctx.beginPath(); ctx.moveTo(0, y + 6); for (let x = 0; x <= W; x += 30) ctx.lineTo(x, y - 14 - 14 * noise1(x * .013)); ctx.lineTo(W, y + 6); ctx.fill(); }
    for (let i = 0; i < 90; i++) { const [x, y, r, p2] = s.sn[i % 70], q = 1 + (i % 3) * .7, yy = (y + i * 37 + t * 130 * q) % (H + 40) - 20, xx = (x + i * 53 + Math.sin(t * 1.3 + p2 * 9) * 30) % W; ctx.fillStyle = `rgba(245,248,255,${.35 + .2 * q})`; ctx.beginPath(); ctx.arc(xx, yy, r * q * .8, 0, TAU); ctx.fill(); }
  },
  draw(ctx, t, s) {
    const f1 = inv(T1 - .4, T1 + .06, t), f2 = t - (T2 - .3), F = s.F, g = F.getContext('2d');
    if (f1 <= 0) this.disc(ctx, t, s);
    else if (f1 < 1) {                                          // 整幅画面当一张纸，折成风琴
      g.clearRect(0, 0, W, H); this.disc(g, t, s); ctx.drawImage(s.desk, 0, 0, W, H); ctx.fillStyle = 'rgba(150,80,30,.12)'; ctx.fillRect(0, 0, W, H); const big = LAND ? 1.36 : 2, tw = PW * big, th = 700 * big, k = eInOutCubic(f1), n = 10, total = lerp(W, tw, k), hh = lerp(H, th, eInCubic(f1)), sw = total / n, d = Math.sin(f1 * Math.PI) * .38; ctx.save(); ctx.translate((W - total) / 2, (H - hh) / 2);
      for (let i = 0; i < n; i++) { const o = i % 2; ctx.save(); ctx.translate(i * sw, 0); ctx.transform(1, (o ? -1 : 1) * d, 0, 1, 0, o ? d * sw : 0); ctx.drawImage(F, i * W / n, 0, W / n, H, 0, 0, sw + .7, hh); ctx.fillStyle = `rgba(219,50,38,${smooth(.45, .95, f1)})`; ctx.fillRect(0, 0, sw + .7, hh); ctx.fillStyle = `rgba(20,5,20,${(o ? .42 : .06) * Math.sin(f1 * Math.PI)})`; ctx.fillRect(0, 0, sw + .7, hh); ctx.restore(); } ctx.restore();
    } else if (f2 < 0) this.cutting(ctx, t - T1, s);
    else if (f2 < .85) {                                        // 斜着一刀，两半滑开
      this.windowS(ctx, t - T2, s); g.clearRect(0, 0, W, H); this.cutting(g, t - T1, s); const c = inv(0, .32, f2), o = eInCubic(inv(.3, .85, f2)), A = LAND ? [0, H * .74] : [0, H * .62], B = LAND ? [W, H * .22] : [W, H * .36], zig = i => (i % 2 ? 1 : -1) * 13, ln = []; for (let i = 0; i <= 40; i++) ln.push([lerp(A[0], B[0], i / 40), lerp(A[1], B[1], i / 40) + zig(i)]);
      for (const sd of [-1, 1]) { ctx.save(); ctx.translate(sd * o * W * .16, sd * o * H * .95); ctx.rotate(sd * o * .12); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = o > 0 ? 30 : 0; ctx.beginPath(); ln.forEach(q => ctx.lineTo(...q)); ctx.lineTo(W + 5, sd < 0 ? -5 : H + 5); ctx.lineTo(-5, sd < 0 ? -5 : H + 5); ctx.closePath(); ctx.fillStyle = '#EFD9AC'; if (o > 0) ctx.fill(); ctx.shadowColor = 'transparent'; ctx.clip(); ctx.drawImage(F, 0, 0); ctx.restore(); }
      if (o <= 0) { ctx.strokeStyle = '#6B2A14'; ctx.lineWidth = 6; ctx.lineJoin = 'round'; drawPartial(ctx, ln, c); } const q = lerp(-.02, 1.35, inv(0, .42, f2)); scissors(ctx, lerp(A[0], B[0], q), lerp(A[1], B[1], q), Math.atan2(B[1] - A[1], B[0] - A[0]), .08 + .2 * Math.abs(Math.sin(f2 * 24)), 1.5);
    } else this.windowS(ctx, t - T2, s);
  }
});
