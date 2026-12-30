// 一条金线贯穿全片：先在排满的日程表上缠成一团，拉直后把课程卡切成三步台阶，再绕成 24 小时的表盘、两个考期的 8 字，最后环住手机和讲义
// 数据和文字取自需求方提供的详情页，版面、图形全部用 Canvas 2D 重画；旁白的逐句时间在 assets.json
const K = { busy: .35, noTime: 2.0, weak: 2.8, s2: 3.5, cls: 4.55, cut: 6.02, steps: [7.05, 8.1, 9.1], s4: 10.25, coach: 11.3, done: 12.65, night: 13.3, ask: 14.15, ans: 15.2, s5: 16.95, fail: 18.65, again: 20.45, s6: 21.5, app: 23.7, know: 25.6 };
const C = { ink: '#26324F', brown: '#6B3416', gold: '#C98A3C', cream: '#FFF4DF', blue: '#3F66E0', mut: '#5B6078', st: ['#96691A', '#B4562E', '#AE333B'] };
const F = "'Noto Sans SC'", VW = LAND ? 1920 : 1080, VH = LAND ? 1080 : 1920;
const pick = (a, b) => LAND ? a : b;
const N = 360;

function txt(g, s, x, y, size, o = {}) {
  g.save(); g.globalAlpha *= o.a ?? 1;
  g.font = `${o.w || 700} ${size}px ${F}`; g.textAlign = o.al || 'left'; g.textBaseline = 'middle'; g.fillStyle = o.c || C.ink;
  g.fillText(s, x, y); const w = g.measureText(s).width; g.restore(); return w;
}
function brownGrad(g, x, y, w, h) { const q = g.createLinearGradient(x, y - h / 2, x + w * .6, y + h / 2); q.addColorStop(0, '#A85E27'); q.addColorStop(.55, '#6B3416'); q.addColorStop(1, '#43200F'); return q; }
// 大标题：一字一字顶上来
function title(g, s, x, y, size, t, t0, o = {}) {
  g.save(); g.font = `900 ${size}px ${F}`; g.textBaseline = 'middle'; g.textAlign = 'left';
  const tw = g.measureText(s).width; let cx = o.al === 'center' ? x - tw / 2 : x;
  g.fillStyle = o.c || brownGrad(g, cx, y, tw, size);
  [...s].forEach((ch, i) => {
    const p = o.still ? 1 : eOutExpo(inv(0, .5, t - t0 - i * .04)), w = g.measureText(ch).width;
    if (p > 0) { g.save(); g.beginPath(); g.rect(cx - 6, y - size * .72, w + 12, size * 1.44); g.clip(); g.globalAlpha *= p; g.fillText(ch, cx, y + (1 - p) * size * .9); g.restore(); }
    cx += w;
  });
  g.restore(); return tw;
}
function card(g, x, y, w, h, r, fill, sh = 1) {
  g.save(); if (sh > 0) { g.shadowColor = `rgba(84,52,24,${.22 * sh})`; g.shadowBlur = 40; g.shadowOffsetY = 16; }
  g.fillStyle = fill; rr(g, x, y, w, h, r); g.fill(); g.restore();
}
const pop = (t, t0, d = .4) => t < t0 ? 0 : eOutBack(inv(t0, t0 + d, t), 1.4);
function scaled(g, cx, cy, s, fn) { if (s <= .001) return; g.save(); g.translate(cx, cy); g.scale(s, s); g.translate(-cx, -cy); fn(); g.restore(); }
function check(g, x, y, r, p, col) {
  g.save(); g.lineWidth = r * .2; g.strokeStyle = col; g.beginPath(); g.arc(x, y, r, 0, TAU); if (p > 0) { g.fillStyle = col; g.globalAlpha *= 1; g.save(); g.globalAlpha *= p; g.fill(); g.restore(); } g.stroke();
  if (p > 0) { g.strokeStyle = '#fff'; g.lineWidth = r * .28; g.lineCap = g.lineJoin = 'round'; drawPartial(g, [[x - r * .45, y + r * .02], [x - r * .1, y + r * .36], [x + r * .48, y - r * .34]], p); }
  g.restore();
}
const shade = (a, b, t) => { const p = hex2rgb(a), q = hex2rgb(b); return `rgb(${p.map((v, i) => lerp(v, q[i], t) | 0)})`; };

// ---------- 金线的几种形状：都是 N+1 个点，按点插值 ----------
function spline(P) {
  const o = [];
  for (let i = 0; i < P.length - 1; i++) {
    const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(P.length - 1, i + 2)];
    for (let k = 0; k < 40; k++) { const t = k / 40, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t ** 3); o.push([f(0), f(1)]); }
  }
  o.push(P[P.length - 1]); return resample(o, N).map(q => [q.x, q.y]);
}
const gen = f => Array.from({ length: N + 1 }, (_, i) => f(i / N));

// ---------- 各镜的版位 ----------
const CAL = pick({ x: 1130, y: 150, w: 660, h: 720 }, { x: 80, y: 590, w: 920, h: 770 });
const BC = pick({ x: 330, y: 210, w: 1260, h: 480 }, { x: 90, y: 500, w: 900, h: 840 });           // 课程卡
const STEP = [0, 1, 2].map(i => pick({ x: 170 + i * 540, y: 880 - 404 - i * 90, w: 500, h: 404 }, { x: 60 + i * 80, y: 1280 - i * 360, w: 800, h: 310 }));
const NODE = STEP.map(s => pick([s.x + s.w / 2, s.y], [s.x, s.y + s.h / 2]));
const PH = pick({ x: 1400, y: 500, w: 420, h: 780, r: 420 }, { x: 540, y: 1030, w: 520, h: 940, r: 465 });
const EI = pick({ x: 960, y: 558, r: 245 }, { x: 540, y: 975, r: 245 });
const HE = pick({ x: 1420, y: 500, s: 1.12 }, { x: 540, y: 960, s: 1.12 });
const CAPY = pick(995, 1700);
const DATA = [
  ['基础阶段', '2026年11月–2027年4月', 48, 'h+', '精讲班 45h'],
  ['强化阶段', '2027年4月', 14, 'h+', '考前集训 2–4 天'],
  ['冲刺阶段', '2027年5月', 4, 'h', '2 套模拟卷'],
];
const BUSY = [[0, 0, 2, 1, '开会', 0], [0, 1, 1, 2, '出差', 1], [3, 0, 2, 1, '汇报', 2], [4, 1, 1, 2, '加班', 0], [0, 3, 2, 1, '家务', 3], [3, 3, 2, 1, '陪孩子', 1], [2, 0, 1, 1, '面谈', 3], [2, 3, 1, 1, '应酬', 2], [1, 1, 1, 2, '培训', 3], [2, 2, 2, 1, '赶方案', 0], [3, 1, 1, 1, '周报', 1]];
const BCOL = ['#4A5F9E', '#6F86C9', '#8E9BB8', '#A3AFCB'];

function lineShapes() {
  const cx = CAL.x + CAL.w / 2, cy = CAL.y + CAL.h * .56, L = {};
  L.tangle = gen(p => { const a = p * TAU, e = smooth(0, .12, p); return [cx + e * CAL.w * .43 * (Math.sin(a * 5 + .4) * .72 + Math.sin(a * 2.3) * .34), cy + e * CAL.h * .33 * (Math.cos(a * 4 + .9) * .7 + Math.sin(a * 3.1 + 2) * .36) - (1 - e) * CAL.h * .1]; });
  const ly = BC.y + BC.h + pick(90, 110);
  L.flat = gen(p => [lerp(-60, VW + 60, p), ly]);
  L.steps = spline(pick([[-60, 640], NODE[0], NODE[1], NODE[2], [1980, 170]], [[-60, 1690], NODE[0], NODE[1], NODE[2], [480, 480], [1140, 420]]));
  L.ring = gen(p => [PH.x + PH.r * Math.sin(p * TAU), PH.y - PH.r * Math.cos(p * TAU)]);
  L.eight = gen(p => { const s = p < .5 ? -1 : 1, a = (p < .5 ? p : p - .5) * 2 * TAU, u = s * EI.r * (1 - Math.cos(a)), v = -EI.r * Math.sin(a) * s; return LAND ? [EI.x + u, EI.y + v * -s * s * 1] : [EI.x + v, EI.y + u]; });
  L.orbit = gen(p => { const a = p * TAU + 2.6, x = 330 * Math.cos(a), y = 92 * Math.sin(a), k = -.17; return [HE.x + HE.s * (x * Math.cos(k) - y * Math.sin(k)), HE.y + HE.s * (60 + x * Math.sin(k) + y * Math.cos(k))]; });
  L.node = NODE.map(n => { let b = 0, bd = 1e9; L.steps.forEach((q, i) => { const d = Math.hypot(q[0] - n[0], q[1] - n[1]); if (d < bd) { bd = d; b = i; } }); return b / N; });
  return L;
}
function lineAt(L, t) {
  const seq = [['tangle', 0], ['flat', K.s2], ['steps', K.cut + .3], ['ring', K.s4 + .05], ['eight', K.s5], ['orbit', K.s6]];
  let pts = L.tangle;
  for (let i = 1; i < seq.length; i++) { const p = eInOutCubic(inv(seq[i][1], seq[i][1] + .8, t)); if (p <= 0) break; const q = L[seq[i][0]], b = pts; pts = p >= 1 ? q : q.map((v, j) => [lerp(b[j][0], v[0], p), lerp(b[j][1], v[1], p)]); }
  return pts;
}
// 金线走到哪（0–1）
function lineP(L, t) {
  if (t < K.s2) return eInOutCubic(inv(K.weak - .15, K.s2, t));
  if (t < K.cut + .3) return lerp(1, 0, smooth(K.s2, K.s2 + .5, t)) + smooth(K.s2 + .5, K.cut, t) * .5;
  if (t < K.s4) { const n = L.node; return keyAt([[K.cut + .3, .5], [K.steps[0] - .25, n[0] * .5], [K.steps[0] + .25, n[0]], [K.steps[1] - .3, n[0]], [K.steps[1] + .2, n[1]], [K.steps[2] - .3, n[1]], [K.steps[2] + .2, n[2]], [K.s4, 1]], t); }
  if (t < K.s5) return keyAt([[K.s4, 1], [K.s4 + .5, 0], [K.coach, .25], [K.night - .15, .52], [K.ask, .986], [K.s5, 1]], t);
  if (t < K.s6) return keyAt([[K.s5, 1], [K.s5 + .35, 0], [K.fail, .5], [K.again - .2, .5], [K.s6 - .1, 1]], t);
  return 1;
}
function stroke(g, P, i0, i1, w, col) { if (i1 <= i0) return; g.save(); g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = col; g.beginPath(); for (let i = i0; i <= i1; i++) i === i0 ? g.moveTo(P[i][0], P[i][1]) : g.lineTo(P[i][0], P[i][1]); g.stroke(); g.restore(); }
function goldLine(g, P, a, b, w, base, nite) {
  g.save();
  if (base > 0) { g.save(); g.globalAlpha *= base; stroke(g, P, 0, N, w * .55, nite ? 'rgba(255,226,170,.35)' : 'rgba(150,100,45,.28)'); g.restore(); }
  const i0 = Math.round(a * N), i1 = Math.round(b * N);
  g.shadowColor = nite ? 'rgba(255,196,96,.75)' : 'rgba(150,92,30,.4)'; g.shadowBlur = nite ? 34 : 14; g.shadowOffsetY = nite ? 0 : 7;
  stroke(g, P, i0, i1, w, '#C4832F'); g.shadowColor = 'transparent';
  g.translate(-w * .1, -w * .16); stroke(g, P, i0, i1, w * .5, '#EDBE6C'); stroke(g, P, i0, i1, w * .16, '#FFF0C8');
  g.restore();
}
function ball(g, x, y, r) {
  g.save(); g.shadowColor = 'rgba(32,58,150,.45)'; g.shadowBlur = 22; g.shadowOffsetY = 8;
  const q = g.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r); q.addColorStop(0, '#DCE8FF'); q.addColorStop(.35, '#6E93FF'); q.addColorStop(1, '#2A49B8');
  g.fillStyle = q; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.shadowColor = 'transparent'; g.lineWidth = r * .16; g.strokeStyle = '#fff'; g.stroke(); g.restore();
}

// ---------- 1 日程排满 ----------
function s1(g, t) {
  const out = eInCubic(inv(K.s2 - .05, K.s2 + .4, t)); if (out >= 1) return;
  const tx = pick(150, 80), y0 = pick(300, 270);
  g.save(); g.globalAlpha = 1 - out; g.translate(-out * 160, 0);
  const r = eOutCubic(inv(0, .5, t));
  txt(g, '想考', tx, y0 + (1 - r) * 24, pick(100, 92), { w: 900 });
  title(g, '高级经济师？', tx, y0 + pick(160, 150), pick(150, 150), t, 0, { still: true });
  [['没时间', K.noTime], ['基础弱', K.weak]].forEach(([s, t0], i) => {
    const x = pick(150 + i * 360, 80 + i * 480), y = pick(640, 1410), w = pick(320, 440), h = pick(130, 130), cx = x + w / 2, cy = y + h / 2;
    scaled(g, cx, cy, pop(t, t0 - .1), () => { g.save(); g.translate(cx, cy); g.rotate((i ? .025 : -.025) + Math.sin(t * 2.2 + i * 2) * .008); g.translate(-cx, -cy); card(g, x, y, w, h, 26, i ? '#fff' : C.ink); txt(g, s, cx, cy, 72, { w: 900, al: 'center', c: i ? C.st[1] : '#fff' }); g.restore(); });
  });
  g.restore();
  // 日程表
  g.save(); g.globalAlpha = 1 - out; const { x, y, w, h } = CAL; g.translate(x + w / 2, y + h / 2 + out * 220); g.rotate(pick(.018, 0) + out * .1); g.scale(1 - out * .12, 1 - out * .12); g.translate(-x - w / 2, -y - h / 2);
  card(g, x, y, w, h, 34, '#FFFDF9');
  const px = 26, hd = 92, cw = (w - px * 2) / 5, ch = (h - hd - px) / 4, gx = x + px, gy = y + hd;
  ['一', '二', '三', '四', '五'].forEach((s, i) => txt(g, s, gx + cw * (i + .5), y + 50, 42, { al: 'center', c: C.mut }));
  g.strokeStyle = 'rgba(38,50,79,.10)'; g.lineWidth = 2; g.beginPath(); for (let i = 0; i <= 5; i++) { g.moveTo(gx + i * cw, gy); g.lineTo(gx + i * cw, gy + 4 * ch); } for (let i = 0; i <= 4; i++) { g.moveTo(gx, gy + i * ch); g.lineTo(gx + 5 * cw, gy + i * ch); } g.stroke();
  // 「备考」原来占 3×2 格，被一件件事挤成 1 格
  const g0 = keyAt([[0, [1, 1, 3, 2]], [1.72, [1, 1, 3, 2]], [1.9, [2, 1, 2, 2]], [2.0, [2, 1, 2, 2]], [2.14, [2, 1, 2, 1]], [2.24, [2, 1, 2, 1]], [2.38, [2, 1, 1, 1]]], t);
  const jit = t > 2.35 ? Math.sin(t * 46) * 5 * (1 - inv(2.35, 2.95, t)) : 0, bx = gx + g0[0] * cw + 6 + jit, by = gy + g0[1] * ch + 6, bw = g0[2] * cw - 12, bh = g0[3] * ch - 12;
  const q = g.createLinearGradient(bx, by, bx + bw, by + bh); q.addColorStop(0, '#F3CC82'); q.addColorStop(1, '#C98A3C'); g.fillStyle = q; rr(g, bx, by, bw, bh, 16); g.fill();
  txt(g, '备考', bx + bw / 2, by + bh / 2, lerp(48, pick(110, 120), inv(1, 3, g0[2])), { w: 900, al: 'center', c: '#4A2412' });
  const TB = [.3, .5, .7, .9, 1.08, 1.24, 1.4, 1.55, 1.74, 2.02, 2.36], dim = 1 - .5 * smooth(K.weak - .1, K.weak + .5, t);
  BUSY.forEach(([c, r, cs, rs, s, k], i) => {
    const p = inv(TB[i], TB[i] + .2, t); if (p <= 0) return; const e = eOutCubic(p), X = gx + c * cw + 6, Y = gy + r * ch + 6, WW = cs * cw - 12, HH = rs * ch - 12;
    g.save(); g.globalAlpha *= Math.min(1, p * 2) * dim; g.translate(0, (1 - e) * -90); scaled(g, X + WW / 2, Y + HH / 2, 1 + (1 - e) * .25, () => { g.fillStyle = BCOL[k]; rr(g, X, Y, WW, HH, 16); g.fill(); const nar = [...s].length * 44 > WW - 6; txt(g, s, X + WW / 2, Y + HH / 2, nar ? 40 : 44, { al: 'center', c: '#fff' }); }); g.restore();
  });
  g.restore();
}

// ---------- 2 课程卡，切成三块；3 三步台阶 ----------
function brandFace(g, t) {
  const { x, y, w, h } = BC, cx = x + w / 2, q = g.createLinearGradient(x, y, x + w, y + h);
  q.addColorStop(0, '#8E4B20'); q.addColorStop(.5, '#6B3416'); q.addColorStop(1, '#43200F'); g.fillStyle = q; g.fillRect(x, y, w, h);
  const sx = x - 300 + ((t - K.s2) / 2.4) * (w + 600), sh = g.createLinearGradient(sx - 160, 0, sx + 160, 90); sh.addColorStop(0, 'rgba(255,226,170,0)'); sh.addColorStop(.5, 'rgba(255,226,170,.26)'); sh.addColorStop(1, 'rgba(255,226,170,0)'); g.fillStyle = sh; g.fillRect(x, y, w, h);
  const ys = pick([84, 224, 398], [140, 420, 700]).map(v => y + v);
  txt(g, '环球青藤', cx, ys[0], pick(68, 84), { w: 700, al: 'center', c: '#F6D9A2' });
  title(g, '全程无忧班', cx, ys[1], pick(196, 164), t, K.cls - .55, { al: 'center', c: C.cream });
  const pw = pick(560, 640), ph = pick(92, 108), p = pop(t, K.cls + .2); scaled(g, cx, ys[2], p, () => { g.fillStyle = '#F2CB84'; rr(g, cx - pw / 2, ys[2] - ph / 2, pw, ph, ph / 2); g.fill(); txt(g, '2027 高级经济师', cx, ys[2], pick(56, 66), { w: 900, al: 'center', c: '#4A2412' }); });
}
function stepFace(g, i, X, Y, w, h, t, a) {
  const [n, d, hrs, unit, det] = DATA[i], t0 = K.steps[i], p = smooth(t0 - .1, t0 + .3, t), col = shade('#B9A78F', C.st[i], p), cnt = Math.round(hrs * eOutCubic(inv(t0, t0 + .6, t)));
  g.save(); g.globalAlpha *= a; g.fillStyle = shade('#F3E9DC', '#FFFDF9', p); g.fillRect(X, Y, w, h); g.fillStyle = col;
  if (LAND) {
    g.fillRect(X, Y, w, 122); txt(g, n, X + w / 2, Y + 76, 60, { w: 900, al: 'center', c: '#fff' });
    g.globalAlpha *= p; const cx = X + w / 2; txt(g, d, cx, Y + 168, 40, { al: 'center', c: C.mut });
    const nw = (g.font = `900 122px ${F}`, g.measureText(String(cnt)).width), uw = (g.font = `900 64px ${F}`, g.measureText(unit).width), s = cx - (nw + uw + 8) / 2; txt(g, String(cnt), s, Y + 258, 122, { w: 900, c: col }); txt(g, unit, s + nw + 8, Y + 280, 64, { w: 900, c: col });
    txt(g, det, cx, Y + 356, 46, { al: 'center' });
  } else {
    g.fillRect(X, Y, 240, h); txt(g, n.slice(0, 2), X + 138, Y + h / 2 - 42, 70, { w: 900, al: 'center', c: '#fff' }); txt(g, n.slice(2), X + 138, Y + h / 2 + 42, 70, { w: 900, al: 'center', c: '#fff' });
    g.globalAlpha *= p; const x = X + 280; txt(g, d, x, Y + 56, 43, { c: C.mut });
    const nw = txt(g, String(cnt), x, Y + 152, 128, { w: 900, c: col }); txt(g, unit, x + nw + 10, Y + 176, 68, { w: 900, c: col });
    txt(g, det, x, Y + 256, 50);
  }
  g.restore();
}
function s23(g, t) {
  if (t < K.s2 + .1 || t > K.s4 + .7) return;
  const inn = eOutExpo(inv(K.s2 + .15, K.s2 + .9, t)), gap = eOutCubic(inv(K.cut, K.cut + .22, t)), m = eInOutCubic(inv(K.cut + .3, K.cut + .95, t));
  const hdA = smooth(K.cut + .6, K.cut + 1, t) * (1 - smooth(K.s4 - .1, K.s4 + .2, t));
  if (hdA > 0) { g.save(); g.globalAlpha = hdA; title(g, '备考，拆成 3 步', pick(170, 80), pick(170, 330), pick(92, 122), t, K.cut + .55); g.restore(); }
  for (let i = 0; i < 3; i++) {
    const j = LAND ? i : 2 - i;                                                  // 竖屏横着切，最下面一块是第一步
    const a = LAND ? { x: BC.x + BC.w / 3 * j, y: BC.y, w: BC.w / 3, h: BC.h } : { x: BC.x, y: BC.y + BC.h / 3 * j, w: BC.w, h: BC.h / 3 }, b = STEP[i];
    const off = (j - 1) * 34 * gap * (1 - m), ex = eInCubic(inv(K.s4 - .15 + i * .08, K.s4 + .35 + i * .08, t)); if (ex >= 1) continue;
    const lift = Math.sin(Math.PI * inv(K.steps[i] - .1, K.steps[i] + .35, t)) * -22;
    let X = lerp(a.x, b.x, m) + (LAND ? off : 0), Y = lerp(a.y, b.y, m) + (LAND ? 0 : off) - (1 - inn) * pick(900, 1500) + lift, w = lerp(a.w, b.w, m), h = lerp(a.h, b.h, m); X += LAND ? -ex * 1900 : ex * (i % 2 ? -1200 : 1200);
    const R = 30, cut = gap, ro = R, ri = R * cut, rad = LAND ? [j === 0 ? ro : ri, j === 2 ? ro : ri, j === 2 ? ro : ri, j === 0 ? ro : ri] : [j === 0 ? ro : ri, j === 0 ? ro : ri, j === 2 ? ro : ri, j === 2 ? ro : ri];
    if (LAND && i && m > .6) { const H2 = i * 90 * smooth(.6, 1, m), by = Y + h; g.save(); const q = g.createLinearGradient(0, by, 0, by + H2); q.addColorStop(0, '#E9C88F'); q.addColorStop(1, '#D9AE69'); g.fillStyle = q; rr(g, X + 14, by - 30, w - 28, H2 + 30, 18); g.fill(); g.restore(); }
    g.save(); g.shadowColor = 'rgba(84,52,24,.26)'; g.shadowBlur = 40; g.shadowOffsetY = 16; g.fillStyle = m > .5 ? '#FFFDF9' : '#5A2A12'; g.beginPath(); g.roundRect(X, Y, w, h, rad); if (cut > .05 || i === 1) g.fill(); else g.fill(); g.restore();
    g.save(); g.beginPath(); g.roundRect(X, Y, w + (cut > 0 ? 0 : 1), h + (cut > 0 ? 0 : 1), rad); g.clip();
    if (m < 1) { g.save(); g.translate(X - a.x, Y - a.y); if (m > 0) { g.translate(a.x, a.y); g.scale(w / a.w, h / a.h); g.translate(-a.x, -a.y); } brandFace(g, t); g.restore(); }
    if (m > .15) stepFace(g, i, X, Y, w, h, t, smooth(.15, .65, m));
    g.restore();
  }
  // 切刀的亮线
  for (let k = 1; k < 3; k++) { const p = inv(K.cut - .14 + k * .04, K.cut + .06 + k * .04, t); if (p > 0 && p < 1) { g.save(); g.strokeStyle = '#FFE9B8'; g.lineWidth = 7 * (1 - p) + 2; g.shadowColor = '#FFC860'; g.shadowBlur = 30; g.beginPath(); if (LAND) { const x = BC.x + BC.w / 3 * k; g.moveTo(x, BC.y - 60); g.lineTo(x, BC.y - 60 + (BC.h + 120) * eOutCubic(p)); } else { const y = BC.y + BC.h / 3 * k; g.moveTo(BC.x - 60, y); g.lineTo(BC.x - 60 + (BC.w + 120) * eOutCubic(p), y); } g.stroke(); g.restore(); } }
}
function nodes(g, t) {
  const out = smooth(K.s4 - .15, K.s4 + .1, t); if (out >= 1) return;
  NODE.forEach((n, i) => { const p = pop(t, K.steps[i] - .05, .35) * (1 - out), [x, y] = [n[0], n[1] + Math.sin(Math.PI * inv(K.steps[i] - .1, K.steps[i] + .35, t)) * -22]; scaled(g, x, y, p, () => { g.save(); g.shadowColor = 'rgba(84,52,24,.4)'; g.shadowBlur = 16; g.shadowOffsetY = 6; g.fillStyle = '#F2CB84'; g.beginPath(); g.arc(x, y, 38, 0, TAU); g.fill(); g.restore(); g.strokeStyle = '#fff'; g.lineWidth = 5; g.beginPath(); g.arc(x, y, 38, 0, TAU); g.stroke(); txt(g, String(i + 1), x, y - 1, 48, { w: 900, al: 'center', c: '#4A2412' }); }); });
}

// ---------- 4 督学、答疑 ----------
function bubble(g, x, y, w, h, side, fill, p, fn) {
  const ox = side > 0 ? x + w : x, oy = y + h; scaled(g, ox, oy, p, () => { card(g, x, y, w, h, 34, fill, 1.4); g.fillStyle = fill; g.beginPath(); const e = side > 0 ? x + w : x; g.moveTo(e - side * 60, y + h - 6); g.lineTo(e - side * 22, y + h + 28); g.lineTo(e - side * 20, y + h - 26); g.fill(); fn(); });
}
function person(g, x, y, r) { g.save(); g.fillStyle = '#DCE6FF'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); g.clip(); g.fillStyle = C.blue; g.beginPath(); g.arc(x, y - r * .22, r * .34, 0, TAU); g.fill(); g.beginPath(); g.ellipse(x, y + r * .78, r * .66, r * .6, 0, 0, TAU); g.fill(); g.restore(); }
function s4txt(g, t, a, s1, s2, t0) {
  if (a <= 0) return; const x = pick(150, 80), y = pick(420, 290), nite = t0 > K.night; g.save(); g.globalAlpha = a;
  title(g, s1, x, y, pick(100, 116), t, t0, { c: nite ? '#FFE3AE' : null });
  const p = eOutCubic(inv(t0 + .35, t0 + .75, t)); g.fillStyle = C.gold; rr(g, x, y + pick(92, 98), 90 * p, 8, 4); g.fill();
  txt(g, s2, x + (1 - p) * 30, y + pick(152, 158), pick(54, 58), { a: p, c: nite ? '#DCE4FF' : C.ink }); g.restore();
}
function s4(g, t) {
  if (t < K.s4 || t > K.s5 + .6) return;
  const p = eOutExpo(inv(K.s4 + .1, K.s4 + .9, t)), out = eInCubic(inv(K.s5 - .1, K.s5 + .45, t)), n = smooth(K.night, K.night + .6, t);
  s4txt(g, t, smooth(K.coach - .5, K.coach - .4, t) * (1 - smooth(K.night - .15, K.night + .1, t)), '班主任 1v1 督学', '课程进度提醒，学习不掉队', K.coach - .5);
  s4txt(g, t, smooth(K.night + .1, K.night + .2, t) * (1 - smooth(K.s5 - .1, K.s5 + .2, t)), '24 小时答疑系统', '知识提问及时回复', K.night + .15);
  g.save(); g.translate((1 - p) * pick(900, 1100) + out * pick(900, -1200), 0); const fl = Math.sin(t * 1.5) * 5; g.translate(0, fl);
  const { w, h } = PH, x = PH.x - w / 2, y = PH.y - h / 2;
  card(g, x, y, w, h, 62, '#1B2440', 1.8); g.strokeStyle = '#8FA6E8'; g.lineWidth = 3; rr(g, x + 2, y + 2, w - 4, h - 4, 60); g.stroke();
  g.save(); rr(g, x + 14, y + 14, w - 28, h - 28, 50); g.clip();
  const q = g.createLinearGradient(0, y, 0, y + h); q.addColorStop(0, shade('#EAF0FF', '#1D2B5C', n)); q.addColorStop(1, shade('#FFFFFF', '#0F1735', n)); g.fillStyle = q; g.fillRect(x, y, w, h);
  g.fillStyle = shade('#1B2440', '#070B1C', n); rr(g, PH.x - 62, y + 28, 124, 30, 15); g.fill();
  // 时钟：中午 12:30 一路转到夜里 23:40，和表盘上的球同步
  const mins = Math.round(lerp(750, 1420, eInOutCubic(inv(K.night - .15, K.ask, t)))), clk = `${mins / 60 | 0}:${String(mins % 60).padStart(2, '0')}`;
  txt(g, clk, PH.x, y + pick(138, 156), pick(104, 128), { w: 900, al: 'center', c: shade(C.ink, '#FFE3AE', n) });
  // 白天：学习进度
  if (n < 1) {
    g.save(); g.globalAlpha *= 1 - n; const lx = x + 46, top = y + pick(260, 290), rh = pick(92, 116), ok = eOutCubic(inv(K.done, K.done + .4, t));
    ['第 1 讲', '第 2 讲', '第 3 讲'].forEach((s, i) => { const v = i < 2 ? eOutCubic(inv(K.s4 + .7 + i * .2, K.s4 + 1 + i * .2, t)) : ok; txt(g, s, lx, top + i * rh, pick(48, 58)); check(g, x + w - 76, top + i * rh, pick(25, 30), v, v > .5 ? C.blue : '#B9C2DA'); });
    const bw = w - 92, by = top + rh * 2 + pick(62, 78), pr = lerp(lerp(0, .67, eInOutCubic(inv(K.s4 + .6, K.s4 + 1.4, t))), 1, ok); g.fillStyle = '#D8E0F3'; rr(g, lx, by, bw, 20, 10); g.fill(); g.fillStyle = C.blue; rr(g, lx, by, Math.max(20, bw * pr), 20, 10); g.fill(); g.restore();
  }
  g.restore();
  // 弹出的消息
  const a1 = pop(t, K.coach) * (1 - smooth(K.night - .1, K.night + .15, t)), bw = pick(600, 800), bh = pick(168, 186), bx = PH.x - pick(330, 410), b1 = y + h - pick(230, 290);
  if (a1 > 0) bubble(g, bx, b1, bw, bh, -1, '#FFFFFF', a1, () => { person(g, bx + 80, b1 + bh / 2, pick(48, 54)); const X = bx + pick(152, 164); txt(g, '班主任', X, b1 + bh * .32, pick(42, 48), { c: C.blue, w: 900 }); const sw = smooth(K.done + .1, K.done + .3, t); txt(g, sw < .5 ? '第 3 讲还没学，补上吧' : '补上了，进度跟上啦', X, b1 + bh * .69, pick(42, 52), { a: Math.abs(1 - 2 * sw) }); });
  const qa = pop(t, K.ask), qw = pick(520, 640), qh = pick(112, 130), qx = PH.x + pick(340, 440) - qw, qy = y + pick(240, 290);
  if (qa > 0) bubble(g, qx, qy, qw, qh, 1, C.blue, qa, () => txt(g, '这道题怎么解？', qx + qw / 2, qy + qh / 2, pick(56, 68), { al: 'center', c: '#fff' }));
  const an = pop(t, K.ask + .45, .3), aw = pick(560, 720), ax = PH.x - pick(330, 430), ay = y + pick(420, 500), full = eInOutCubic(inv(K.ans - .1, K.ans + .3, t)), ah = lerp(100, pick(300, 350), full), www = lerp(190, aw, full);
  if (an > 0) bubble(g, ax, ay, www, ah, -1, '#FFFFFF', an, () => {
    if (full < .5) for (let i = 0; i < 3; i++) { g.fillStyle = C.blue; g.globalAlpha = .35 + .65 * Math.max(0, Math.sin(t * 11 - i * .9)); g.beginPath(); g.arc(ax + 55 + i * 40, ay + 50, 12, 0, TAU); g.fill(); g.globalAlpha = 1; }
    else { const fs = pick(46, 56), lh = pick(82, 98); ['先看考点', '再理思路', '对照答案'].forEach((s, i) => { const v = eOutCubic(inv(K.ans + .25 + i * .32, K.ans + .55 + i * .32, t)), Y = ay + pick(70, 80) + i * lh; if (v <= 0) return; g.save(); g.globalAlpha *= v; check(g, ax + 64, Y, 24, v, C.gold); txt(g, s, ax + 112 + (1 - v) * 24, Y, fs); g.fillStyle = '#E3E8F5'; rr(g, ax + pick(330, 380), Y - 9, (pick(180, 280) - i * 34) * v, 18, 9); g.fill(); g.restore(); }); }
  });
  g.restore();
}
function ticks(g, t, n) {   // 24 小时刻度
  const a = smooth(K.s4 + .7, K.s4 + 1.1, t) * (1 - smooth(K.s5 - .1, K.s5 + .15, t)); if (a <= 0) return;
  g.save(); g.globalAlpha = a; g.lineCap = 'round'; for (let i = 0; i < 24; i++) { const b = i / 24 * TAU, r0 = PH.r + 24, r1 = r0 + (i % 6 ? 14 : 28); g.lineWidth = i % 6 ? 5 : 8; g.strokeStyle = n > .5 ? 'rgba(255,227,174,.8)' : 'rgba(107,52,22,.45)'; g.beginPath(); g.moveTo(PH.x + r0 * Math.sin(b), PH.y - r0 * Math.cos(b)); g.lineTo(PH.x + r1 * Math.sin(b), PH.y - r1 * Math.cos(b)); g.stroke(); } g.restore();
}

// ---------- 5 两个考期 ----------
function s5(g, t) {
  if (t < K.s5 || t > K.s6 + .5) return; const out = smooth(K.s6 - .05, K.s6 + .3, t); g.save(); g.globalAlpha = 1 - out;
  title(g, '2 考期学习保障', VW / 2, pick(170, 300), pick(120, 134), t, K.s5 + .25, { al: 'center' });
  [0, 1].forEach(i => {
    const s = i ? 1 : -1, cx = EI.x + (LAND ? s * EI.r : 0), cy = EI.y + (LAND ? 0 : s * EI.r), on = i ? smooth(K.again - .1, K.again + .4, t) : smooth(K.s5 + .5, K.s5 + .9, t), sc = pop(t, K.s5 + .5 + i * .18, .5);
    const tagT = i ? K.again + .1 : K.fail, tg = pop(t, tagT, .35), up = 38 * smooth(tagT - .1, tagT + .2, t);
    scaled(g, cx, cy, sc, () => {
      card(g, cx - EI.r + 28, cy - EI.r + 28, EI.r * 2 - 56, EI.r * 2 - 56, EI.r - 28, `rgba(255,253,249,${.45 + .55 * on})`, on);
      txt(g, `第 ${i + 1} 考期`, cx, cy - up, pick(70, 76), { w: 900, al: 'center', a: .5 + .5 * on, c: i && on > .3 ? C.brown : C.ink });
      scaled(g, cx, cy + 54, tg, () => { const w = i ? 232 : 190; g.fillStyle = i ? C.gold : '#DDE2EE'; rr(g, cx - w / 2, cy + 18, w, 76, 38); g.fill(); txt(g, i ? '申请重学' : '未通过', cx, cy + 56, 48, { al: 'center', c: i ? '#fff' : C.ink }); });
    });
  });
  const p = eOutCubic(inv(K.fail + .5, K.fail + .95, t)); g.globalAlpha *= p; g.translate(0, (1 - p) * 24);
  if (LAND) txt(g, '考试未通过：成绩公布之日起 30 日内，凭成绩单按要求申请', VW / 2, 878, 44, { al: 'center' });
  else { txt(g, '考试未通过：成绩公布之日起', VW / 2, 1530, 46, { al: 'center' }); txt(g, '30 日内，凭成绩单按要求申请', VW / 2, 1596, 46, { al: 'center' }); }
  g.restore();
}

// ---------- 6 收尾 ----------
function hero(g, t, p) {
  const s = HE.s * (.6 + .4 * p); g.save(); g.globalAlpha = Math.min(1, p * 1.5); g.translate(HE.x, HE.y + Math.sin(t * 1.4) * 8 + (1 - p) * 110); g.scale(s, s); g.rotate(-.03 + Math.sin(t * .9) * .012);
  const slab = (x, y, w, h, r, a, b, side, d) => { g.save(); g.shadowColor = 'rgba(50,50,110,.28)'; g.shadowBlur = 46; g.shadowOffsetY = 26; g.fillStyle = side; rr(g, x + d, y + d * .5, w, h, r); g.fill(); g.restore(); g.fillStyle = side; for (let k = d; k > 0; k -= 2) { rr(g, x + k, y + k * .5, w, h, r); g.fill(); } const q = g.createLinearGradient(x, y, x + w, y + h); q.addColorStop(0, a); q.addColorStop(1, b); g.fillStyle = q; rr(g, x, y, w, h, r); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 3; g.stroke(); };
  const o = i => (1 - eOutBack(inv(K.s6 + .25 + i * .14, K.s6 + .85 + i * .14, t), 1.2));
  // 手机
  g.save(); g.translate(60 + o(0) * 240, -20); g.transform(1, .06, 0, 1, 0, 0); slab(-90, -300, 310, 610, 46, '#7F9BFF', '#3A57D2', '#2A3FA6', 22);
  g.fillStyle = 'rgba(255,255,255,.9)'; rr(g, 20, -276, 90, 16, 8); g.fill();
  g.fillStyle = 'rgba(255,255,255,.2)'; for (let i = 0; i < 4; i++) { rr(g, 142, -220 + i * 110, 56, 56, 14); g.fill(); } g.restore();
  // 讲义
  g.save(); g.translate(-20 - o(1) * 170, -20); g.transform(1, .05, 0, 1, 0, 0); g.rotate(-.03); slab(-190, -230, 320, 430, 16, '#FBE3AF', '#EDBE6C', '#C98A3C', 16); g.restore();
  g.save(); g.translate(-40 - o(2) * 170, 20); g.transform(1, .05, 0, 1, 0, 0); slab(-190, -190, 300, 400, 12, '#FFFFFF', '#F3EEE6', '#D9CFC1', 12);
  g.restore();
  // 文件夹
  g.save(); g.translate(-60, 60 + o(3) * 50); g.transform(1, .05, 0, 1, 0, 0); g.globalAlpha *= .93; slab(-200, -150, 372, 390, 22, '#CFE2FF', '#86AEF5', '#5F86DA', 14);
  g.globalAlpha = 1; const v0 = eOutCubic(inv(K.s6 + 1, K.s6 + 1.5, t)); if (v0 > 0) { g.fillStyle = '#4F74E6'; rr(g, -168, -112, Math.max(24, 270 * v0), 24, 12); g.fill(); }
  // 三行空白横线，说到「了解」前后逐条换成三个卖点
  ['3 步备考', '1v1 督学', '2 考期学习保障'].forEach((c, i) => {
    const Y = [-42, 34, 148][i], v = eOutCubic(inv(K.s6 + 1.12 + i * .12, K.s6 + 1.6 + i * .12, t)), k = eOutCubic(inv(K.app + .9 + i * .5, K.app + 1.25 + i * .5, t));
    if (v > 0 && k < 1) { g.save(); g.globalAlpha *= 1 - k; g.fillStyle = '#fff'; rr(g, -168, Y - 8, Math.max(16, [220, 250, 180][i] * v), 16, 8); g.fill(); g.restore(); }
    if (k > 0) { g.save(); g.globalAlpha *= k; check(g, -148, Y, 19, k, C.blue); txt(g, c, -118 + (1 - k) * 20, Y, 38, { w: 900, c: '#1F2F66' }); g.restore(); }
  });
  g.restore(); g.restore();
}
function s6(g, t) {
  if (t < K.s6) return; const x = pick(150, 540), al = pick('left', 'center'), y = pick(270, 260), p = pop(t, K.s6 + .3), pw = pick(560, 600), px = LAND ? x : x - pw / 2;
  scaled(g, px + pw / 2, y, p, () => { card(g, px, y - 48, pw, 96, 48, '#F2CB84', .7); txt(g, '2027 高级经济师', px + pw / 2, y, pick(56, 60), { w: 900, al: 'center', c: '#4A2412' }); });
  title(g, '全程无忧班', x, y + pick(180, 175), pick(176, 176), t, K.s6 + .55, { al });
  const bw = pick(760, 820), bh = pick(142, 156), bx = LAND ? x : x - bw / 2, by = pick(610, 1400), q = pop(t, K.app - .05, .45), pulse = 1 + .018 * Math.sin((t - K.app) * 5) * smooth(K.app + .5, K.app + 1, t);
  scaled(g, bx + bw / 2, by + bh / 2, q * pulse, () => {
    card(g, bx, by, bw, bh, bh / 2, brownGrad(g, bx, by + bh / 2, bw, bh), 1.6);
    g.save(); rr(g, bx, by, bw, bh, bh / 2); g.clip(); const sx = bx - 200 + ((t - K.app - .6) / 1.3) % 2.2 * (bw + 400), sh = g.createLinearGradient(sx - 90, 0, sx + 90, 50); sh.addColorStop(0, 'rgba(255,230,180,0)'); sh.addColorStop(.5, 'rgba(255,230,180,.35)'); sh.addColorStop(1, 'rgba(255,230,180,0)'); g.fillStyle = sh; g.fillRect(bx, by, bw, bh); g.restore();
    txt(g, '下载「环球青藤」App', bx + bw / 2, by + bh / 2 - 2, pick(66, 70), { w: 900, al: 'center', c: C.cream });
  });
}

scene({
  id: 'T-059', name: '长详情页变介绍片', dur: 28.4, still: 9.95,
  fonts: ["400 60px 'Noto Sans SC'", "700 60px 'Noto Sans SC'", "900 60px 'Noto Sans SC'"],
  text: '想考高级经济师？没时间基础弱一二三四五备考开会出差汇报加班家务陪孩子面谈应酬培训赶方案周报环球青藤全程无忧班2027备考，拆成步基础阶段强化冲刺年月–h+精讲班集训天套模拟卷班主任1v1督学课程进度提醒，学习不掉队小时答疑系统知识提问及时回复第讲还没学，补上吧了，进度跟啦这道题怎么解？先看考点再理思路对照答案期保障未通过申请重学考试：成绩公布之日起内，凭单按要求下载「」App，。、又怕把打牢到哪卡住了帮你解能，上了解两个: ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz',
  async init() {
    const A = await loadAssets();
    const mkbg = nite => {
      const c = mk(W, H), g = c.getContext('2d'); g.scale(W / VW, H / VH);
      let q = g.createLinearGradient(0, 0, VW, VH); (nite ? ['#16204A', '#0D1433', '#1D2148'] : ['#F7F1EA', '#E9DDD0', '#D5C3B3']).forEach((v, i) => q.addColorStop(i / 2, v)); g.fillStyle = q; g.fillRect(0, 0, VW, VH);
      q = g.createRadialGradient(VW * .18, VH * .1, 0, VW * .18, VH * .1, 1100); q.addColorStop(0, nite ? 'rgba(110,140,255,.25)' : 'rgba(255,255,255,.85)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, VW, VH);
      g.strokeStyle = nite ? 'rgba(160,180,255,.06)' : 'rgba(255,255,255,.4)'; g.lineWidth = 2; for (let x = 60; x < VW; x += 160) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, VH); g.stroke(); } for (let y = 60; y < VH; y += 160) { g.beginPath(); g.moveTo(0, y); g.lineTo(VW, y); g.stroke(); }
      if (nite) { const R = mulberry32(5); for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(255,240,210,${.15 + R() * .5})`; g.beginPath(); g.arc(R() * VW, R() * VH, 1 + R() * 2.2, 0, TAU); g.fill(); } }
      return c;
    };
    return { A, L: lineShapes(), day: mkbg(false), nite: mkbg(true) };
  },
  draw(ctx, t, s) {
    const g = ctx, L = s.L; g.save(); g.scale(W / VW, H / VH);
    const n = smooth(K.night, K.night + .7, t) * (1 - smooth(K.s5, K.s5 + .6, t));
    g.drawImage(s.day, 0, 0, VW, VH); if (n > 0) { g.globalAlpha = n; g.drawImage(s.nite, 0, 0, VW, VH); g.globalAlpha = 1; }
    // 缓慢移动的光斑和底部的弧带
    const lx = VW * (.5 + .4 * Math.sin(t * .5 + 1)), ly = VH * (.45 + .25 * Math.cos(t * .37)); let q = g.createRadialGradient(lx, ly, 0, lx, ly, 620); q.addColorStop(0, n > .5 ? 'rgba(120,150,255,.16)' : 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, VW, VH);
    const ay = pick(1064, 1830) + Math.sin(t * .8) * 10; g.save(); g.globalAlpha = .5 - .3 * n; g.fillStyle = '#C9A177'; g.beginPath(); g.moveTo(-40, ay - 130); g.quadraticCurveTo(VW * .45, ay + 150, VW + 40, ay - 190); g.quadraticCurveTo(VW * .45, ay + 200, -40, ay - 130); g.fill(); g.restore();

    const P = lineAt(L, t), p = lineP(L, t), B = P[Math.round(p * N)], orb = smooth(K.s6 + .4, K.s6 + .8, t);
    const base = t < K.s2 + .5 ? 0 : (1 - .0) * smooth(K.s2 + .5, K.s2 + .9, t);
    s1(g, t);
    ticks(g, t, n);
    if (t >= K.s2 && orb <= 0) goldLine(g, P, 0, p, 13, base, n > .5);
    s23(g, t); if (t < K.s4 + .3) nodes(g, t);
    s4(g, t); s5(g, t);
    if (t >= K.s5 + .42 && t < K.s6 + .4) goldLine(g, P, 0, p, 13, base, n > .5);
    if (t < K.s2 && p > 0) goldLine(g, P, 0, p, 12, 0, false);
    if (t >= K.s6) {
      const hp = eOutExpo(inv(K.s6 + .2, K.s6 + 1.2, t));
      // 环的后半圈在物体后面，前半圈在前面
      const half = i => Math.sin(i / N * TAU + 2.6) < 0, seg = back => { let a = -1; for (let i = 0; i <= N; i++) { const h = half(i) === back; if (h && a < 0) a = i; if (a >= 0 && (!h || i === N)) { goldLine(g, P, a / N, i / N, 13, 0, false); a = -1; } } };
      const ph = ((t - K.s6) * .22 + .1) % 1, b = P[Math.round(ph * N)], bk = half(Math.round(ph * N));
      if (orb > 0) { g.save(); seg(true); if (bk) ball(g, b[0], b[1], 24); g.restore(); }
      hero(g, t, hp);
      if (orb > 0) { seg(false); if (!bk) ball(g, b[0], b[1], 24); }
      s6(g, t);
    } else if (t > K.weak - .1) ball(g, B[0], B[1], t < K.s2 ? 20 : 26);
    // 字幕
    const c = cueAt(s.A, t);
    if (c) { g.save(); g.font = `700 ${pick(46, 46)}px ${F}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = n > .5 ? 'rgba(13,20,51,.8)' : 'rgba(255,250,243,.85)'; g.strokeText(c.text, VW / 2, CAPY); g.fillStyle = n > .5 ? '#fff' : C.ink; g.fillText(c.text, VW / 2, CAPY); g.restore(); }
    g.restore();
  },
});
