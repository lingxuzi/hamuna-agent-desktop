// C-048 1930 年代橡皮管卡通：四肢是没有关节的弧线，身子跟着拍子压扁、弹起；每秒 12 格、灰阶平涂加粗黑线，叠胶片颗粒、划痕、闪烁和暗角。
// 片名卡 → 闹钟先生踩着拍子逛街，房子路灯都活着 → 路灯扫过换到乐队 → 铃铛大特写，圈出收场。角色为原创。
const T1 = 1.5, T2 = 4.5, T3 = 7.125;
const INK = '#141312', WHT = '#F2EEE3';
const hose = (g, x0, y0, x1, y1, bend, w = 15, col = INK) => { const mx = (x0 + x1) / 2, my = (y0 + y1) / 2, d = Math.hypot(x1 - x0, y1 - y0) || 1; g.lineCap = 'round'; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx - (y1 - y0) / d * bend, my + (x1 - x0) / d * bend, x1, y1); g.stroke(); };
const glove = (g, x, y, a = 0, s = 1, flip = 1, fist = false) => {          // 白手套：三指加拇指，先铺黑再铺白，自然成一圈粗线
  g.save(); g.translate(x, y); g.rotate(a); g.scale(s * flip, s);
  const parts = e => { const E = (x, y, rx, ry, r) => { g.beginPath(); g.ellipse(x, y, rx + e, ry + e, r, 0, TAU); g.fill(); }; E(0, 0, 30, 28, 0); if (fist) { E(-14, -20, 13, 14, 0); E(6, -23, 13, 14, 0); E(24, -13, 12, 13, 0); E(-24, 6, 12, 14, .5); } else { E(-20, -34, 11, 24, -.35); E(3, -40, 11, 26, 0); E(25, -31, 11, 23, .4); E(-32, 2, 10, 22, -1.1); } };
  g.fillStyle = INK; parts(5); g.fillStyle = WHT; parts(0);
  g.strokeStyle = INK; g.lineWidth = 4; g.lineCap = 'round'; for (const k of [-9, 3, 15]) { g.beginPath(); g.moveTo(k, -8); g.lineTo(k * .8, 10); g.stroke(); }
  g.fillStyle = INK; g.beginPath(); g.ellipse(0, 32, 27, 13, 0, 0, TAU); g.fill(); g.fillStyle = WHT; g.beginPath(); g.ellipse(0, 32, 22, 8, 0, 0, TAU); g.fill();
  g.restore();
};
const shoe = (g, x, y, a = 0, d = 1, s = 1) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(d * s, s); g.fillStyle = INK; g.beginPath(); g.moveTo(-30, 14); g.bezierCurveTo(-42, -34, 6, -40, 22, -22); g.bezierCurveTo(50, -46, 104, -26, 98, 14); g.closePath(); g.strokeStyle = '#D9D5C8'; g.lineWidth = 10; g.stroke(); g.fill(); g.fillStyle = '#8E8A80'; g.fillRect(-32, 10, 131, 9); g.fillStyle = WHT; g.beginPath(); g.ellipse(66, -16, 17, 7, .25, 0, TAU); g.fill(); g.restore(); };
const pie = (g, x, y, rx, ry, lx, ly, shut = 0) => {                         // 缺一角的黑豆眼
  if (shut) { g.strokeStyle = INK; g.lineWidth = rx * .28; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - rx, y + ry * .1); g.quadraticCurveTo(x, y - ry * .75, x + rx, y + ry * .1); g.stroke(); return; }
  g.fillStyle = WHT; g.strokeStyle = INK; g.lineWidth = Math.max(3, rx * .16); g.beginPath(); g.ellipse(x, y, rx, ry, 0, 0, TAU); g.fill(); g.stroke();
  const px = x + lx * rx * .35, py = y + ly * ry * .3 + ry * .12, pr = rx * .56, ph = ry * .62; g.fillStyle = INK; g.beginPath(); g.moveTo(px, py); g.ellipse(px, py, pr, ph, 0, -.35, TAU - 1.15); g.closePath(); g.fill();
};
// 闹钟先生：钟面是脸，时针分针是两撇胡子，铃铛是帽子
function clock(g, o) {
  const { x, y, s = 1, sq = 0, rot = 0, look = [0, 0], open = .4, hl, hr, fl, fr, al = 0, ar = 0, fist = false, ring = 0, shut = [0, 0], sticks = 0, mt = 0, bendL = 50, bendR = -50, footA = [0, 0], dir = 1 } = o;
  g.save(); g.translate(x, y); g.scale(s, s);
  if (fl) { for (const f of [fl, fr]) hose(g, f === fl ? -46 : 46, 118, f[0], f[1] - 20, 26 * dir, 25, '#D9D5C8'); hose(g, -46, 118, fl[0], fl[1] - 20, 26 * dir); hose(g, 46, 118, fr[0], fr[1] - 20, 26 * dir); shoe(g, fl[0], fl[1], footA[0], dir); shoe(g, fr[0], fr[1], footA[1], dir); }
  g.save(); g.translate(0, 130); g.rotate(rot); g.scale(1 + sq * .16, 1 - sq * .16); g.translate(0, -130);
  // 铃铛、锤子、提手
  for (const k of [-1, 1]) { g.save(); g.translate(k * 82, -142); g.rotate(k * .55 + ring * k * .12); hose(g, 0, 40, 0, 0, 0, 14); g.fillStyle = '#6E6A62'; g.strokeStyle = INK; g.lineWidth = 7; g.beginPath(); g.arc(0, 4, 58, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.fillStyle = WHT; g.beginPath(); g.ellipse(-22, -24, 8, 16, .7, 0, TAU); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(0, -58, 10, 0, TAU); g.fill(); g.restore(); }
  g.save(); g.translate(0, -140); g.rotate(ring * .5); hose(g, 0, 10, 0, -62, 0, 9); g.fillStyle = INK; g.beginPath(); g.roundRect(-20, -84, 40, 26, 10); g.fill(); g.restore();
  // 钟身和钟面
  g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 152, 0, TAU); g.fill(); g.fillStyle = '#9C978B'; g.beginPath(); g.arc(0, 0, 140, 0, TAU); g.fill(); g.fillStyle = INK; g.beginPath(); g.arc(0, 0, 124, 0, TAU); g.fill(); g.fillStyle = WHT; g.beginPath(); g.arc(0, 0, 118, 0, TAU); g.fill();
  g.strokeStyle = WHT; g.lineWidth = 7; g.lineCap = 'round'; g.beginPath(); g.arc(0, 0, 132, -2.6, -1.95); g.stroke();
  g.strokeStyle = INK; for (let k = 0; k < 12; k++) { const a = k / 12 * TAU, r = k % 3 ? 104 : 98; g.lineWidth = k % 3 ? 5 : 9; g.beginPath(); g.moveTo(Math.sin(a) * r, -Math.cos(a) * r); g.lineTo(Math.sin(a) * 111, -Math.cos(a) * 111); g.stroke(); }
  pie(g, -36, -36, 27, 42, ...look, shut[0]); pie(g, 36, -36, 27, 42, ...look, shut[1]);
  // 嘴
  const mh = 14 + open * 52; g.fillStyle = INK; g.beginPath(); g.moveTo(-54, 34); g.quadraticCurveTo(0, 54, 54, 34); g.quadraticCurveTo(44, 40 + mh, 0, 44 + mh); g.quadraticCurveTo(-44, 40 + mh, -54, 34); g.fill();
  if (open > .25) { g.save(); g.clip(); g.fillStyle = '#A9A498'; g.beginPath(); g.ellipse(4, 50 + mh, 30, 22, 0, 0, TAU); g.fill(); g.restore(); }
  // 胡子（指针）和鼻子
  for (const [a, l, w] of [[-1.42 - mt, 84, 15], [1.36 + mt * .8, 66, 19]]) { g.save(); g.translate(0, 14); g.rotate(a); g.fillStyle = INK; g.beginPath(); g.moveTo(-w * .3, 0); g.quadraticCurveTo(-w * 1.1, -l * .55, 0, -l); g.quadraticCurveTo(w * 1.1, -l * .55, w * .3, 0); g.fill(); g.restore(); }
  g.fillStyle = INK; g.beginPath(); g.ellipse(0, 10, 20, 15, 0, 0, TAU); g.fill(); g.fillStyle = WHT; g.beginPath(); g.ellipse(-6, 5, 6, 4, -.4, 0, TAU); g.fill();
  g.restore();
  if (hl) for (const [h, k, a, b] of [[hl, -1, al, bendL], [hr, 1, ar, bendR]]) {
    hose(g, k * 144, 6 + sq * 14, h[0], h[1], b);
    if (sticks) { g.save(); g.translate(h[0], h[1]); g.rotate(a); hose(g, 0, 20, 0, -128, 0, 11); g.fillStyle = WHT; g.strokeStyle = INK; g.lineWidth = 5; g.beginPath(); g.ellipse(0, -132, 13, 18, 0, 0, TAU); g.fill(); g.stroke(); g.restore(); }
    glove(g, h[0], h[1], a, 1.12, k, fist || sticks);
  }
  g.restore();
}
const note = (g, x, y, k, s = 1) => { g.save(); g.translate(x, y); g.scale(s, s); g.rotate(-.15); g.fillStyle = INK; g.beginPath(); g.ellipse(0, 0, 21, 15, -.4, 0, TAU); g.fill(); g.fillRect(13, -84, 7, 84); if (k % 2) { g.beginPath(); g.ellipse(58, -10, 21, 15, -.4, 0, TAU); g.fill(); g.fillRect(71, -94, 7, 84); g.beginPath(); g.moveTo(13, -84); g.lineTo(78, -96); g.lineTo(78, -76); g.lineTo(13, -64); g.fill(); } else { g.beginPath(); g.moveTo(16, -84); g.quadraticCurveTo(52, -62, 40, -30); g.quadraticCurveTo(40, -56, 16, -62); g.fill(); } g.restore(); };
const swing = t => Math.sin(Math.PI * t / BEAT), hop = t => Math.abs(swing(t)), hit = t => Math.pow(1 - ((t / BEAT) % 1 + 1) % 1, 3);
// 活房子：整栋左右扭，窗是眼、门是嘴、屋顶是帽子
function house(g, x, y, w, h, ph, t, tone, kind) {
  const sw = Math.sin(Math.PI * t / BEAT + ph) * .5, up = Math.abs(Math.sin(Math.PI * t / BEAT + ph));
  g.save(); g.translate(x, y); g.lineJoin = 'round'; g.scale(1 + .05 * (1 - up), 1 + .07 * up);
  const S = k => sw * 60 * k * k, L = [], Rr = []; for (let i = 0; i <= 10; i++) { const k = i / 10, b = 1 + .1 * Math.sin(k * 3.1); L.push([-w / 2 * b + S(k), -h * k]); Rr.push([w / 2 * b + S(k), -h * k]); }
  g.fillStyle = tone; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); L.forEach(p => g.lineTo(...p)); Rr.reverse().forEach(p => g.lineTo(...p)); g.closePath(); g.fill(); g.stroke();
  g.save(); g.translate(S(1), -h - up * 26); g.rotate(sw * .16);
  g.fillStyle = kind ? '#3A3834' : '#67635A'; if (!kind) { g.fillRect(w * .16, -h * .34, w * .15, h * .3); g.strokeRect(w * .16, -h * .34, w * .15, h * .3); }
  g.beginPath(); if (kind) { g.moveTo(-w * .66, 12); g.quadraticCurveTo(-w * .3, -h * .1, 0, -h * .42); g.quadraticCurveTo(w * .3, -h * .1, w * .66, 12); } else { g.moveTo(-w * .68, 14); g.quadraticCurveTo(-w * .5, -h * .3, 0, -h * .27); g.quadraticCurveTo(w * .5, -h * .3, w * .68, 14); } g.closePath(); g.fill(); g.stroke(); g.restore();
  const e = -h * .68; pie(g, -w * .21 + S(.68), e, w * .13, h * .125, sw * 2, 0); pie(g, w * .21 + S(.68), e, w * .13, h * .125, sw * 2, 0);
  const m = h * (.15 + .11 * up); g.fillStyle = INK; g.beginPath(); g.roundRect(-w * .2 + S(.25), -h * .16 - m, w * .4, m + h * .04, [w * .2, w * .2, 14, 14]); g.fill(); g.fillStyle = WHT; g.fillRect(-w * .11 + S(.25), -h * .16 - m + h * .035, w * .1, h * .05); g.fillRect(w * .01 + S(.25), -h * .16 - m + h * .035, w * .1, h * .05);
  g.restore();
}
function lamp(g, x, y, h, t, ph, s = 1) { const sw = Math.sin(Math.PI * t / BEAT + ph) * 70; hose(g, x, y, x + sw, y - h, sw * .7, 24 * s); g.fillStyle = INK; g.beginPath(); g.ellipse(x, y, 50 * s, 18 * s, 0, 0, TAU); g.fill(); g.save(); g.translate(x + sw, y - h); g.rotate(sw * .004); g.scale(s, s); g.fillStyle = 'rgba(255,253,244,.35)'; g.beginPath(); g.arc(0, -56, 104, 0, TAU); g.fill(); g.fillStyle = WHT; g.strokeStyle = INK; g.lineWidth = 8; g.beginPath(); g.arc(0, -56, 60, 0, TAU); g.fill(); g.stroke(); g.fillStyle = INK; g.beginPath(); g.moveTo(-54, -92); g.quadraticCurveTo(0, -168, 54, -92); g.fill(); pie(g, -19, -58, 13, 21, sw / 70, 0); pie(g, 19, -58, 13, 21, sw / 70, 0); g.lineWidth = 6; g.beginPath(); g.arc(0, -36, 22, .35, Math.PI - .35); g.stroke(); g.restore(); }
const wash = (g, c0, c1) => { const q = g.createLinearGradient(0, 0, 0, H); q.addColorStop(0, c0); q.addColorStop(1, c1); g.fillStyle = q; g.fillRect(-40, -40, W + 80, H + 80); };

function title(g, t) {
  g.fillStyle = '#1B1A18'; g.fillRect(-40, -40, W + 80, H + 80); const j = swing(t) * .02, cx = W / 2, cy = H / 2;
  g.strokeStyle = '#CFCABC'; g.lineWidth = 9; g.beginPath(); g.roundRect(70, 70, W - 140, H - 140, 60); g.stroke(); g.lineWidth = 3; g.beginPath(); g.roundRect(94, 94, W - 188, H - 188, 44); g.stroke();
  for (const [x, y] of [[160, 160], [W - 160, 160], [160, H - 160], [W - 160, H - 160]]) { g.save(); g.translate(x, y); g.rotate(Math.floor(t * 12) * .13); g.fillStyle = '#CFCABC'; g.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 18 : 42, a = i / 10 * TAU; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.fill(); g.restore(); }
  const ty = LAND ? cy + 60 : cy + 40, L = LAND ? ['闹钟先生逛街'] : ['闹钟先生', '逛街'], z = LAND ? 220 : 196; g.textAlign = 'center'; g.font = `${z}px 'ZCOOL KuaiLe'`;
  L.forEach((l, r) => [...l].forEach((c, i) => { const x = cx + (i - (l.length - 1) / 2) * z * 1.06, y = ty + r * z * 1.25 + (LAND ? 0 : -40) + Math.sin((i - (l.length - 1) / 2) * .5) * 0 - Math.cos((i - (l.length - 1) / 2) * .42) * 46 - hit(t - i * .06) * 26; g.save(); g.translate(x, y); g.rotate((i - (l.length - 1) / 2) * .05 + j); g.fillStyle = '#77736A'; g.fillText(c, 9, 11); g.fillStyle = WHT; g.fillText(c, 0, 0); g.restore(); }));
  g.fillStyle = '#CFCABC'; g.font = "64px 'ZCOOL KuaiLe'"; g.fillText('黑白有声短片', cx, ty + (LAND ? 160 : 400)); g.textAlign = 'left';
  // 片名上方：一对铃铛
  g.save(); g.translate(cx, LAND ? 285 : 560); for (const k of [-1, 1]) { g.save(); g.translate(k * 66, 0); g.rotate(k * .5 + Math.sin(t * 60) * .08); g.fillStyle = '#CFCABC'; g.beginPath(); g.arc(0, 0, 54, Math.PI, 0); g.fill(); g.beginPath(); g.arc(0, -56, 10, 0, TAU); g.fill(); g.restore(); } g.restore();
}
function street(g, t) {
  const G = LAND ? 890 : 1500, v = 330; wash(g, '#C9C5B9', '#EDE9DD');
  // 远山、会眨眼的太阳、云
  const sx = LAND ? 330 : 240, sy = LAND ? 230 : 380; g.save(); g.translate(sx, sy); g.fillStyle = WHT; g.strokeStyle = INK; for (let i = 0; i < 12; i++) { g.save(); g.rotate(i / 12 * TAU + Math.floor(t * 12) * .04); g.lineWidth = 11; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -112); g.lineTo(0, -138 - 22 * (i % 2 ? hop(t) : 1 - hop(t))); g.stroke(); g.restore(); } g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 90, 0, TAU); g.fill(); g.stroke(); pie(g, -26, -14, 18, 28, .8, .3); pie(g, 26, -14, 18, 28, .8, .3); g.lineWidth = 7; g.beginPath(); g.arc(0, 18, 36, .25, Math.PI - .25); g.stroke(); g.restore();
  for (let i = 0; i < 4; i++) { const x = ((i * 640 - t * 60) % 2560 + 2560) % 2560 - 300, y = (LAND ? 170 : 330) + (i % 2) * (LAND ? 120 : 330); if (Math.abs(x - sx) < 320 && Math.abs(y - sy) < 200) continue; g.fillStyle = WHT; g.beginPath(); for (const [a, b, r] of [[0, 0, 46], [58, -22, 58], [120, 0, 48], [60, 14, 50]]) { g.moveTo(x + a + r, y + b); g.arc(x + a, y + b, r, 0, TAU); } g.fill(); }
  g.fillStyle = '#B4B0A4'; g.beginPath(); g.moveTo(-40, H); for (let x = -40; x <= W + 40; x += 20) g.lineTo(x, G - 210 + Math.sin((x + t * 90) * .0045) * 80); g.lineTo(W + 40, H); g.fill();
  if (!LAND) { g.fillStyle = '#A29E92'; g.beginPath(); g.moveTo(-40, H); for (let x = -40; x <= W + 40; x += 20) g.lineTo(x, G - 90 + Math.sin((x + t * 160) * .007 + 2) * 50); g.lineTo(W + 40, H); g.fill(); }
  const span = LAND ? 2680 : 2100, wrap = x => ((x - t * v) % span + span) % span - 320, z = LAND ? 1 : 1.35;
  const row = LAND ? [[120, 260, 380, 0, '#A8A498', 0], [660, 230, 480, 1.2, '#D6D2C6', 1], [1260, 290, 340, 2.2, '#8F8B80', 0], [1800, 240, 450, .6, '#C4C0B4', 1], [2300, 270, 380, 1.7, '#B2AEA2', 0]] : [[200, 340, 620, 0, '#A8A498', 0], [740, 300, 760, 1.2, '#D6D2C6', 1], [1260, 370, 560, 2.2, '#8F8B80', 0], [1760, 300, 700, .6, '#C4C0B4', 1]];
  row.forEach(([x, w, h, ph, c, k]) => house(g, wrap(x), G - 14, w, h, ph, t, c, k));
  g.fillStyle = '#7F7B70'; g.fillRect(-40, G - 18, W + 80, 60); g.fillStyle = INK; g.fillRect(-40, G - 22, W + 80, 8);
  g.fillStyle = '#D9D5C8'; g.fillRect(-40, G + 34, W + 80, H); g.fillStyle = INK; g.fillRect(-40, G + 32, W + 80, 6);
  g.strokeStyle = '#8A867B'; g.lineWidth = 7; for (let i = 0; i < 9; i++) { const x = ((i * 300 - t * v * 1.35) % 2700 + 2700) % 2700 - 300; g.beginPath(); g.moveTo(x, G + 150); g.lineTo(x + 130, G + 150); g.stroke(); if (!LAND) { g.beginPath(); g.moveTo(x + 80, G + 290); g.lineTo(x + 250, G + 290); g.stroke(); } }
  const lx = ((420 - t * v * 1.1) % (LAND ? 1500 : 1700) + 1700) % (LAND ? 1500 : 1700) - 100; lamp(g, lx, G + 24, LAND ? 460 : 640, t, 1, 1);
  // 甩开胳膊走：一拍一步
  const ph = Math.PI * t / BEAT, ft = k => { const a = ph + k * Math.PI, c = Math.cos(a), s = Math.sin(a); return [c * 118, 330 - Math.max(0, s) * 92]; }, fa = k => { const s = Math.sin(ph + k * Math.PI), c = Math.cos(ph + k * Math.PI); return s > 0 ? -.5 * c - .1 : -.05; };
  const cx = LAND ? 1020 : 540, S = LAND ? 1.02 : 1.42, by = G + 62 - 346 * S; g.fillStyle = 'rgba(20,19,18,.35)'; g.beginPath(); g.ellipse(cx, G + 70, (180 - hop(t) * 30) * S, 20 * S, 0, 0, TAU); g.fill();
  clock(g, { x: cx, y: by - hop(t) * 34 * S, s: S, sq: .55 - hop(t) * 1.0, rot: .08 + swing(t) * .1, look: [.8, 0], open: .3 + .5 * hop(t), fl: [ft(0)[0], ft(0)[1] + hop(t) * 34], fr: [ft(1)[0], ft(1)[1] + hop(t) * 34], footA: [fa(0), fa(1)], hl: [-232 - Math.cos(ph) * 62, 120 - Math.abs(Math.cos(ph)) * 60], hr: [232 + Math.cos(ph) * 62, 100 - Math.abs(Math.cos(ph)) * 90], al: -2.6 - Math.cos(ph) * .7, ar: 2.6 + Math.cos(ph) * .7, bendL: 46, bendR: 46, mt: hop(t) * .22, ring: swing(t) * .4 });
  for (let k = 0; k < 4; k++) { const u = (t * .7 + k * .25) % 1; g.globalAlpha = smooth(0, .12, u) * (1 - smooth(.75, 1, u)); note(g, cx + (LAND ? 190 : 210) + u * 220 + Math.sin(u * 9 + k) * 34, by - 160 * S - u * 260, k, LAND ? 1 : 1.3); } g.globalAlpha = 1;
}
function band(g, t) {
  const F = LAND ? 880 : 1590; wash(g, '#8F8B80', '#BDB9AC');
  // 幕布和舞台
  g.fillStyle = '#A8A498'; for (let i = 0; i < 14; i++) { const x = i * W / 13 - 40, a = Math.sin(Math.PI * t / BEAT / 2 + i * .5) * 8; g.fillStyle = i % 2 ? '#7C786E' : '#9A968A'; g.beginPath(); g.moveTo(x - 80, -40); g.lineTo(x + 80, -40); g.quadraticCurveTo(x + 80 + a * 3, F * .5, x + 80 + a, F); g.lineTo(x - 80 + a, F); g.quadraticCurveTo(x - 80 + a * 3, F * .5, x - 80, -40); g.fill(); }
  g.fillStyle = 'rgba(255,252,240,.34)'; const px = W / 2; g.beginPath(); g.moveTo(px - 130, -40); g.lineTo(px + 130, -40); g.lineTo(px + (LAND ? 560 : 520), F + 80); g.lineTo(px - (LAND ? 560 : 520), F + 80); g.fill();
  g.fillStyle = '#D9D5C8'; g.fillRect(-40, F, W + 80, H); g.fillStyle = INK; g.fillRect(-40, F - 4, W + 80, 9); g.fillStyle = '#56524A'; g.fillRect(-40, H - (LAND ? 60 : 130), W + 80, 200);
  g.fillStyle = '#4A463F'; g.beginPath(); g.moveTo(-40, -40); for (let i = 0; i <= 12; i++) g.quadraticCurveTo((i - .5) * W / 12, (LAND ? 170 : 220) + (i % 2) * 14, i * W / 12, LAND ? 84 : 120); g.lineTo(W + 40, -40); g.fill();
  const up = hop(t), sw = swing(t);
  // 水龙头吹喇叭
  const tap = (x, y, s) => { g.save(); g.translate(x, y); g.scale(s, s); const b = hit(t + BEAT / 2), l = sw * 24;
    g.lineCap = 'round'; for (const [c, w] of [[INK, 78], ['#B9B5A9', 58]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(-40, 0); g.quadraticCurveTo(-40 - l * 1.4, -200, -40 + l, -400); g.stroke(); }
    g.save(); g.translate(-40 + l, -420); g.rotate(-.12 - b * .16); g.lineWidth = 9; g.strokeStyle = INK; g.fillStyle = '#B9B5A9'; g.beginPath(); g.ellipse(0, 0, 88 + b * 14, 84 + b * 14, 0, 0, TAU); g.fill(); g.stroke();
    g.save(); g.translate(0, -86); g.rotate(t * 5); g.fillStyle = INK; for (let k = 0; k < 4; k++) { g.save(); g.rotate(k * TAU / 4); g.scale(1, .5); g.beginPath(); g.arc(44, 0, 24, 0, TAU); g.fill(); g.restore(); } g.restore(); g.fillStyle = INK; g.fillRect(-13, -108, 26, 34);
    pie(g, -30, -20, 21, 33, -.9, .2, b > .5 ? 1 : 0); pie(g, 22, -20, 21, 33, -.9, .2, b > .5 ? 1 : 0); g.fillStyle = '#D9D5C8'; g.beginPath(); g.arc(-46, 40, 20 + b * 12, 0, TAU); g.fill(); g.stroke();
    g.translate(-64, 40); g.rotate(-.05 + b * .1); g.strokeStyle = INK; g.lineWidth = 20; g.beginPath(); g.moveTo(0, 0); g.lineTo(-90, 0); g.stroke(); g.fillStyle = '#D0CCBF'; g.lineWidth = 8; g.beginPath(); g.moveTo(-72, -12); g.quadraticCurveTo(-140, -16, -176 - b * 26, -74 - b * 22); g.lineTo(-176 - b * 26, 74 + b * 22); g.quadraticCurveTo(-140, 16, -72, 12); g.closePath(); g.fill(); g.stroke(); g.fillStyle = INK; g.beginPath(); g.ellipse(-176 - b * 26, 0, 20, 72 + b * 22, 0, 0, TAU); g.fill();
    g.restore(); hose(g, -14, -240, -168 + l, -346 + b * 10, 50, 14); glove(g, -168 + l, -356 + b * 10, .2, 1, -1, true); g.restore(); };
  // 钢琴自己弹自己：琴键是一口牙
  const piano = (x, y, s) => { g.save(); g.translate(x, y); g.scale(s * (1 + .05 * (1 - up)), s * (.95 + .09 * up)); g.rotate(sw * .05); g.fillStyle = '#3C3933'; g.strokeStyle = INK; g.lineWidth = 9; g.lineJoin = 'round';
    g.fillRect(-150, -40, 34, 40); g.fillRect(116, -40, 34, 40); g.beginPath(); g.moveTo(-190, -40); g.lineTo(-200, -440); g.quadraticCurveTo(0, -500, 200, -440); g.lineTo(190, -40); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = '#8E8A7E'; g.lineWidth = 5; g.beginPath(); g.moveTo(-176, -426); g.quadraticCurveTo(0, -478, 176, -426); g.stroke();
    pie(g, -62, -366, 34, 46, .8, .1); pie(g, 62, -366, 34, 46, .8, .1);
    g.fillStyle = INK; g.beginPath(); g.roundRect(-176, -216, 352, 122, 40); g.fill(); for (let i = 0; i < 9; i++) { const d = i % 3 === Math.floor(t / BEAT * 2) % 3 ? 12 : 0; g.fillStyle = WHT; g.fillRect(-162 + i * 36, -204 + d, 33, 96 - d); if (i % 7 !== 2 && i < 8) { g.fillStyle = INK; g.fillRect(-162 + i * 36 + 23, -204 + d, 20, 52); } }
    for (const k of [-1, 1]) { const u = Math.abs(Math.sin(Math.PI * t / BEAT + (k > 0 ? 1.57 : 0))); hose(g, k * 196, -300, k * 92, -268 - u * 36, -k * 90, 14); glove(g, k * 92, -232 - u * 36, Math.PI, .95, k); }
    g.restore(); };
  if (LAND) { piano(272, F + 60, 1.12); tap(1730, F + 60, 1.2); } else { g.fillStyle = '#6B675D'; g.fillRect(-40, 900, W + 80, 40); g.fillStyle = INK; g.fillRect(-40, 896, W + 80, 9); piano(262, 900, 1.12); tap(930, 900, 1.05); }
  // 中间：闹钟先生敲两只垃圾桶，左右手各一拍
  const S = LAND ? 1.18 : 1.36, cx = W / 2, cy = LAND ? 520 : 1210, a = hit(t), b = Math.floor(t / BEAT) % 2, lh = b ? 0 : a, rh = b ? a : 0, pre = 1 - a;
  clock(g, { x: cx, y: cy - up * 18, s: S, sq: a * .7 - .1, rot: sw * .1, look: [b ? .8 : -.8, .7], open: .35 + .5 * up, hl: [-250, 30 + lh * 60 - (b ? pre * 80 : 0)], hr: [250, 30 + rh * 60 - (b ? 0 : pre * 80)], al: -.4 - lh * 2.45, ar: .4 + rh * 2.45, bendL: -50, bendR: 50, sticks: 1, mt: up * .25, ring: sw * .5 });
  for (const k of [-1, 1]) { const h = k < 0 ? lh : rh, x = cx + k * (LAND ? 312 : 345), y = F + (LAND ? 80 : 130), s = LAND ? 1.1 : 1.3; g.save(); g.translate(x, y); g.scale(s * (1 + h * .16), s * (1 - h * .2)); g.fillStyle = '#ADA99D'; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.moveTo(-104, -190); g.lineTo(-84, 0); g.quadraticCurveTo(0, 26, 84, 0); g.lineTo(104, -190); g.closePath(); g.fill(); g.stroke(); g.strokeStyle = '#7E7A6F'; g.lineWidth = 6; for (const q of [-66, 0, 66]) { g.beginPath(); g.moveTo(q * 1.05, -174); g.lineTo(q * .9, 4); g.stroke(); } pie(g, -32, -112, 22, 32, -k * .8, -.7, h > .55 ? 1 : 0); pie(g, 32, -112, 22, 32, -k * .8, -.7, h > .55 ? 1 : 0); g.fillStyle = INK; g.beginPath(); g.ellipse(0, -50, 22, 10 + h * 18, 0, 0, TAU); g.fill();
    g.save(); g.translate(0, -196 - h * 44); g.rotate(h * k * .12); g.fillStyle = '#D0CCBF'; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.ellipse(0, 0, 118, 25, 0, 0, TAU); g.fill(); g.stroke(); g.fillStyle = INK; g.beginPath(); g.arc(0, -24, 13, 0, TAU); g.fill(); g.restore();
    if (h > .3) { g.strokeStyle = INK; g.lineWidth = 9; g.lineCap = 'round'; for (let i = -2; i <= 2; i++) { const q = -Math.PI / 2 + i * .42; g.beginPath(); g.moveTo(Math.cos(q) * 170, -190 + Math.sin(q) * 100); g.lineTo(Math.cos(q) * 215, -190 + Math.sin(q) * 146); g.stroke(); } } g.restore(); }
  for (let k = 0; k < 5; k++) { const u = (t * .8 + k * .2) % 1; g.globalAlpha = smooth(0, .12, u) * (1 - smooth(.7, 1, u)); const o = LAND ? [k % 2 ? 1270 : 620, 420] : [k % 2 ? 600 : 560, 560]; note(g, o[0] + Math.sin(u * 8 + k) * 44 + (k - 2) * 22, o[1] - u * (LAND ? 300 : 330), k, LAND ? 1.05 : 1.35); } g.globalAlpha = 1;
}
function close(g, t) {
  const cx = W / 2, cy = LAND ? 610 : 1040, fr = Math.floor(t * 12), S = LAND ? 2.05 : 2.05, on = t < 1.5; g.fillStyle = '#C9C5B9'; g.fillRect(-40, -40, W + 80, H + 80);
  g.save(); g.translate(cx, cy); g.rotate(fr * .035); for (let i = 0; i < 16; i++) { g.fillStyle = i % 2 ? '#8A867B' : '#DFDBCF'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, LONG * 1.2, i / 16 * TAU, (i + 1) / 16 * TAU); g.fill(); } g.restore();
  const k = on ? (fr % 2 ? 1 : -1) : 0, amp = on ? 1 : 0, wk = inv(1.62, 1.72, t);
  clock(g, { x: cx + k * 14, y: cy + (fr % 3) * 5 * amp, s: S, sq: on ? k * .35 : lerp(.5, 0, eOutBack(inv(1.5, 1.85, t))), rot: k * .05 + (on ? 0 : wk * .1), look: on ? [k * .5, -.5] : [.2, .2], open: on ? .85 + .15 * k : .32, ring: k * 1.1, shut: [0, wk > .5 && t < 2.35 ? 1 : 0], hl: on ? [-190, -90 + k * 10] : [LAND ? -206 : -192, 60], hr: on ? [190, -90 - k * 10] : lerp(0, 1, wk) > .5 ? [LAND ? 206 : 194, -40] : [206, 60], al: on ? .35 : -.4, ar: on ? -.35 : .2, bendL: 60, bendR: -60, mt: on ? k * .3 + .25 : .15 });
  if (on) { g.textAlign = 'center'; const P = LAND ? [[330, 420, -.18], [1600, 380, .16], [1650, 850, -.1]] : [[215, 470, -.16], [540, 310, .05], [865, 470, .16]]; ['叮', '铃', '铃'].forEach((c, i) => { const p = eOutBack(inv(i * .19, i * .19 + .2, t)); if (p <= 0) return; g.save(); g.translate(P[i][0] + (hash1(fr + i * 9) - .5) * 16, P[i][1] + (hash1(fr * 3 + i) - .5) * 16); g.rotate(P[i][2]); g.scale(p, p); g.font = `${LAND ? 270 : 260}px 'ZCOOL KuaiLe'`; g.lineJoin = 'round'; g.lineWidth = 34; g.strokeStyle = INK; g.strokeText(c, 0, 90); g.fillStyle = WHT; g.fillText(c, 0, 90); g.restore(); }); g.textAlign = 'left'; }
}
scene({
  id: 'C-048', name: '1930 年代橡皮管卡通', dur: 9.75, still: 3.2,
  fonts: ["40px 'ZCOOL KuaiLe'"],
  text: '闹钟先生逛街黑白有声短片叮铃铃完',
  draw(ctx, t, s, f) {
    const tt = stepT(t, 12), fr = Math.floor(t * 12);
    ctx.fillStyle = '#0B0A09'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate((hash1(fr * 3) - .5) * 7, (hash1(fr * 5) - .5) * 7);
    if (tt < T1) title(ctx, tt); else if (tt < T2) street(ctx, tt); else if (tt < T3) band(ctx, tt); else close(ctx, tt - T3);
    // 路灯扫过：灯杆右边还是街上，左边已经是乐队……杆子走完就换好了
    const w0 = T2 - .42, w = inv(w0, T2 + .18, tt);
    if (w > 0 && w < 1) { const x = lerp(W + 180, -180, w); ctx.save(); ctx.beginPath(); ctx.rect(x, -40, W + 400, H + 80); ctx.clip(); band(ctx, tt); ctx.restore(); if (tt >= T2) { ctx.save(); ctx.beginPath(); ctx.rect(-40, -40, x + 40, H + 80); ctx.clip(); street(ctx, tt); ctx.restore(); } ctx.fillStyle = INK; ctx.fillRect(x - 58, -40, 116, H + 80); ctx.fillStyle = '#57534B'; ctx.fillRect(x - 30, -40, 16, H + 80); }
    // 圈入圈出
    const iris = (r, x, y) => { ctx.fillStyle = '#0B0A09'; ctx.beginPath(); ctx.rect(-60, -60, W + 120, H + 120); ctx.arc(x, y, Math.max(0, r), 0, TAU, true); ctx.fill('evenodd'); };
    const far = Math.hypot(W, H) * .62, cy = LAND ? 620 : 1100;
    if (tt < T1 && tt > T1 - .3) iris(far * (1 - inv(T1 - .3, T1 - .02, tt)), W / 2, H / 2);
    if (tt >= T1 && tt < T1 + .5) iris(far * eInCubic(inv(T1, T1 + .5, tt)) + 10, LAND ? 1020 : 540, LAND ? 600 : 1000);
    if (tt >= T3 - .25 && tt < T3) iris(far * (1 - inv(T3 - .25, T3 - .02, tt)), W / 2, LAND ? 520 : 1210);
    if (tt >= T3 && tt < T3 + .25) iris(far * inv(T3 - .08, T3 + .25, tt), W / 2, cy);
    if (tt > 8.85) { const e = [W / 2, cy - (LAND ? 20 : 40)], a = eInOutCubic(inv(8.85, 9.08, tt)), b = inv(9.14, 9.26, tt); iris(lerp(lerp(far, SHORT * .3, a), 0, b), ...e); if (tt >= 9.28) { ctx.textAlign = 'center'; ctx.fillStyle = WHT; ctx.font = `${SHORT * .26}px 'ZCOOL KuaiLe'`; ctx.fillText('完', W / 2, H / 2 + SHORT * .09); ctx.textAlign = 'left'; } }
    ctx.restore();
    // 老胶片：闪烁、划痕、尘点、颗粒、暗角
    ctx.fillStyle = `rgba(0,0,0,${.03 + .07 * hash1(fr * 11)})`; ctx.fillRect(0, 0, W, H);
    for (let k = 0; k < 3; k++) if (hash1(fr * 7 + k * 31) > .45) { const x = hash1(Math.floor(fr / 5) * 13 + k * 77) * W; ctx.fillStyle = k % 2 ? 'rgba(255,255,255,.22)' : 'rgba(0,0,0,.28)'; ctx.fillRect(x + (hash1(fr + k) - .5) * 6, 0, 2.5, H); }
    for (let k = 0; k < 9; k++) { ctx.fillStyle = k % 3 ? 'rgba(15,12,10,.6)' : 'rgba(255,255,255,.55)'; ctx.beginPath(); ctx.ellipse(hash2(fr, k) * W, hash2(k, fr + 9) * H, 2 + hash2(fr, k + 40) * 5, 2 + hash2(fr, k + 60) * 3, k, 0, TAU); ctx.fill(); }
    grain(ctx, fr, .17); vignette(ctx, .55, .5);
  }
});
