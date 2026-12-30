// T-063 社区生鲜店的一个周一晚上：Canvas 2D 逐帧画的暖色插画，店员是双骨 IK 小人，夜色和灯光用正片叠底的光照层做，画面跟着旁白逐句的时间走
(() => {
const C = { ink: '#13262B', cream: '#FFF4DE', green: '#2F7D55', dgreen: '#1F5A40', leaf: '#6FAF45', red: '#E5533C', amber: '#FFBE55', wood: '#B97F4C', dwood: '#8A5A34', wall: '#EFE3C8', tile: '#CFC3A8', steel: '#8FA3A4' };
const u = SHORT / 1080, FL = LAND ? 850 : 1470, CAPY = LAND ? 972 : 1650;
const mixc = (a, b, p) => { const A = hex2rgb(a), B = hex2rgb(b); return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], p))).join(',')})`; };
const F = (g, c) => { g.fillStyle = c; g.fill(); };
const box = (g, x, y, w, h, r, c) => { rr(g, x, y, w, h, r); F(g, c); };
const ell = (g, x, y, a, b, c, r = 0) => { g.beginPath(); g.ellipse(x, y, a, b, r, 0, TAU); F(g, c); };
const ln = (g, pts, w, c) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.strokeStyle = c; g.stroke(); };
const poly = (g, pts, c) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); F(g, c); };
const at = (g, x, y, s, fn, r = 0) => { g.save(); g.translate(x, y); g.rotate(r); if (Array.isArray(s)) g.scale(s[0], s[1]); else g.scale(s, s); fn(g); g.restore(); };
const txt = (g, s, x, y, size, c, al = 'center', w = 900) => { g.font = `${w} ${size}px 'Noto Sans SC'`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = c; g.fillText(s, x, y); };
const CACHE = {}; const cached = (k, fn) => { if (!CACHE[k]) { const c = mk(W, H); fn(c.getContext('2d')); CACHE[k] = c; } return CACHE[k]; };

// ---------- 商品（约 100 宽，底边在 y=0） ----------
function leafy(g, wilt = 0, tone = 0) {
  const dark = mixc(tone ? '#3C8A45' : '#4C9A3E', '#8A7A3A', wilt), lite = mixc(tone ? '#74B75A' : '#8CC653', '#B9A455', wilt), st = mixc('#EAF3D2', '#CDBE8C', wilt);
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) * (.25 + wilt * .23), L = 86 - Math.abs(i - 3) * 5 - wilt * 16, order = i % 2;
    at(g, (i - 3) * 5, -20, 1, () => {
      g.beginPath(); g.moveTo(-5, 0); g.quadraticCurveTo(-6, -L * .4, 0, -L * .55); g.quadraticCurveTo(6, -L * .4, 5, 0); F(g, st);
      g.beginPath(); g.moveTo(0, -L * .3); g.bezierCurveTo(-27, -L * .42, -24, -L * .95, 0, -L); g.bezierCurveTo(24, -L * .95, 27, -L * .42, 0, -L * .3); F(g, order ? lite : dark);
      ln(g, [[0, -L * .32], [0, -L * .86]], 2.5, st);
    }, a);
  }
  poly(g, [[-22, -30], [22, -30], [17, 0], [-17, 0]], st); box(g, -23, -27, 46, 9, 3, C.red);
}
function tofu(g, bad = 0) {
  box(g, -46, -46, 92, 46, 7, '#D9E6E4'); box(g, -40, -56, 80, 40, 5, mixc('#FFFBEF', '#DCCB93', bad)); box(g, -40, -56, 80, 10, 5, '#fff');
  box(g, -46, -26, 92, 26, 7, 'rgba(160,200,205,.55)'); box(g, -24, -40, 48, 20, 4, C.green);
}
const ITEMS = [
  g => leafy(g), g => tofu(g),
  g => { for (const [x, y] of [[-24, -20], [22, -20], [0, -48]]) { ell(g, x, y, 25, 22, '#DF4A33'); ell(g, x - 8, y - 8, 7, 5, '#F58B6B'); poly(g, [[x - 9, y - 20], [x, y - 14], [x + 9, y - 21], [x + 2, y - 23]], '#4C8A3A'); } },
  g => { for (let i = -1; i < 2; i++) at(g, i * 24, 0, 1, () => { ln(g, [[0, -66], [-8, -88]], 5, '#5D9A3E'); ln(g, [[0, -66], [7, -90]], 5, '#7DB64F'); g.beginPath(); g.moveTo(-14, -62); g.quadraticCurveTo(0, -76, 14, -62); g.quadraticCurveTo(8, -20, 0, 0); g.quadraticCurveTo(-8, -20, -14, -62); F(g, '#EF8432'); ln(g, [[-7, -48], [2, -46]], 2.5, '#C9621E'); }, i * .13); },
  g => { for (let i = -1; i < 2; i++) at(g, i * 27, -4, 1, () => { ell(g, 0, -34, 17, 34, i ? '#5B3B78' : '#6D478D'); ell(g, -6, -40, 4, 16, '#9A78B8'); poly(g, [[-12, -62], [12, -62], [3, -76], [-3, -76]], '#5D8A3E'); }, i * .1); },
  g => { for (const x of [-25, 25]) { box(g, x - 21, -76, 42, 76, 3, '#F9F6EA'); poly(g, [[x - 21, -74], [x + 21, -74], [x + 13, -92], [x - 13, -92]], '#4F93B8'); box(g, x - 21, -44, 42, 22, 0, '#4F93B8'); } },
  g => { for (const [x, y, r] of [[-26, -18, .2], [24, -18, -.3], [-2, -42, .1]]) { ell(g, x, y, 27, 19, '#C99A5E', r); ell(g, x - 8, y - 6, 3, 2, '#8F6435'); ell(g, x + 9, y + 3, 3, 2, '#8F6435'); } },
  g => { box(g, -48, -30, 96, 30, 5, '#A9A08C'); for (let i = 0; i < 4; i++) ell(g, -34 + i * 23, -34, 11, 15, i % 2 ? '#E9C79D' : '#DDB283'); },
  g => { for (const [x, y] of [[-24, -21], [23, -21], [0, -52]]) { ell(g, x, y, 24, 23, y < -40 ? '#E9B63C' : '#D9A02E'); ell(g, x - 7, y - 8, 7, 5, '#F8DD84'); ln(g, [[x, y - 20], [x + 3, y - 30]], 3, '#7A5327'); } },
  g => { for (let i = -1; i < 2; i++) at(g, i * 24, 0, 1, () => { box(g, -11, -84, 22, 84, 11, i ? '#3F8C4A' : '#52A058'); ln(g, [[-3, -70], [-3, -16]], 3, '#8CCB7C'); }, i * .06); },
  g => leafy(g, 0, 1),
];
// 一格货：木箱 + 堆起来的商品 + 价签；(x,y) 是左下角
function slot(g, x, y, w, h, kind, seed, o = {}) {
  const lip = h * .27, R = mulberry32(seed * 97 + 5), s = Math.min(h * .74 / 92, w / 150), n = Math.max(2, Math.round(w / (96 * s)) + 1);
  g.save(); g.beginPath(); g.rect(x, y - h * 1.02, w, h * 1.02); g.clip();
  for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) at(g, x + w * (i + .5) / n + (R() - .5) * 10 * s + (r ? 0 : 12 * s), y - lip * (r ? .55 : 1.0), s * (r ? 1 : .94), gg => ITEMS[kind](gg), (R() - .5) * .16);
  g.restore();
  box(g, x + w * .02, y - lip, w * .96, lip, 3, o.crate || C.wood); g.fillStyle = 'rgba(0,0,0,.16)'; g.fillRect(x + w * .02, y - lip * .5, w * .96, lip * .1); g.fillRect(x + w * .02, y - lip * .1, w * .96, lip * .1);
  box(g, x + w / 2 - w * .17, y - lip * .86, w * .34, lip * .66, 2, C.cream); g.fillStyle = C.red; g.fillRect(x + w / 2 - w * .1, y - lip * .64, w * .2, lip * .22);
}
function shelf(g, x, y1, w, cols, rows, th, seed, pick) {
  const top = y1 - rows * th; box(g, x - 12, top - 16, w + 24, rows * th + 16, 5, '#6E4B30'); g.fillStyle = '#4A3425'; g.fillRect(x, top, w, rows * th);
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) slot(g, x + c * w / cols, top + (r + 1) * th - th * .08, w / cols, th * .9, pick ? pick(c, r) : Math.floor(hash2(c * 3 + seed, r * 7 + seed) * 11), c * 31 + r * 7 + seed, { crate: r % 2 ? C.wood : '#A9713F' });
  for (let r = 0; r <= rows; r++) { g.fillStyle = '#94643C'; g.fillRect(x - 6, top + r * th - th * .08, w + 12, th * .08); }
}
function room(g, wall = C.wall) {
  g.fillStyle = wall; g.fillRect(-60, -60, W + 120, FL + 60);
  g.strokeStyle = 'rgba(120,95,60,.13)'; g.lineWidth = 2; for (let y = FL - 60; y > -60; y -= 54) for (let x = -60 + ((y / 54 | 0) % 2) * 54; x < W + 60; x += 108) g.strokeRect(x, y, 108, 54);
  floor(g);
}
function floor(g, c = C.tile) {
  g.fillStyle = c; g.fillRect(-60, FL, W + 120, H - FL + 60); g.fillStyle = 'rgba(60,40,20,.28)'; g.fillRect(-60, FL, W + 120, 10);
  g.strokeStyle = 'rgba(90,70,45,.25)'; g.lineWidth = 3; for (let i = -14; i <= 14; i++) { g.beginPath(); g.moveTo(W / 2 + i * 130, FL); g.lineTo(W / 2 + i * 330, H); g.stroke(); }
  for (const d of [34, 84, 160, 270]) { g.beginPath(); g.moveTo(-60, FL + d); g.lineTo(W + 60, FL + d); g.stroke(); }
}
function lamp(g, x, y, on = 1) {
  ln(g, [[x, -60], [x, y - 40]], 5, '#3B4A48'); g.beginPath(); g.moveTo(x - 62, y); g.quadraticCurveTo(x - 50, y - 48, x, -48 + y); g.quadraticCurveTo(x + 50, y - 48, x + 62, y); F(g, C.dgreen); ell(g, x, y, 34, 11, on ? '#FFF1C2' : '#8A9A92');
}
function clock(g, x, y, r, h) { // h 小时
  ell(g, x + 5, y + 7, r, r, 'rgba(0,0,0,.25)'); ell(g, x, y, r, r, C.dgreen); ell(g, x, y, r * .84, r * .84, '#FFFBEF');
  for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; ln(g, [[x + Math.sin(a) * r * .68, y - Math.cos(a) * r * .68], [x + Math.sin(a) * r * .75, y - Math.cos(a) * r * .75]], r * .06, C.ink); }
  const a = h / 12 * TAU, b = (h % 1) * TAU; ln(g, [[x, y], [x + Math.sin(a) * r * .42, y - Math.cos(a) * r * .42]], r * .1, C.ink); ln(g, [[x, y], [x + Math.sin(b) * r * .64, y - Math.cos(b) * r * .64]], r * .06, C.red); ell(g, x, y, r * .07, r * .07, C.ink);
}

// ---------- 人 ----------
function ik(ax, ay, bx, by, l1, l2, s) { const d0 = Math.hypot(bx - ax, by - ay) || 1, d = Math.min(d0, l1 + l2 - .5), a = Math.atan2(by - ay, bx - ax), k = a + s * Math.acos(clamp((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)); return [[ax + Math.cos(k) * l1, ay + Math.sin(k) * l1], [ax + Math.cos(a) * d, ay + Math.sin(a) * d]]; }
const CAST = {
  xm: { skin: '#F2C29B', hair: '#33231C', hs: 'pony', shirt: '#F4E6C9', pants: '#3E5663', cap: 1 },
  lz: { skin: '#D99F72', hair: '#241A17', hs: 'short', shirt: '#C9DCE0', pants: '#39424B', cap: 1 },
  aj: { skin: '#EBB68C', hair: '#4A3026', hs: 'bun', shirt: '#E58A5B', pants: '#4B4458' },
  wb: { skin: '#C98E62', hair: '#77706A', hs: 'short', shirt: '#E9D9B4', pants: '#50473C', glasses: 1 },
  yy: { skin: '#F4CBA8', hair: '#1F1B22', hs: 'bob', shirt: '#EFC4B8', pants: '#33506B' },
  dz: { skin: '#E3AB80', hair: '#2B211E', hs: 'short', shirt: '#2F6B78', pants: '#34393F', noapron: 1, glasses: 1 },
  c1: { skin: '#EDBE98', hair: '#8B8580', hs: 'bun', shirt: '#A8485A', pants: '#4D4A55', noapron: 1 },
  c2: { skin: '#D9A077', hair: '#2A201D', hs: 'short', shirt: '#E2A53A', pants: '#3C5265', noapron: 1 },
  yl: { skin: '#EFC09A', hair: '#2C2220', hs: 'bob', shirt: '#D3694B', pants: '#2F3E4C', noapron: 1 },
};
// 局部坐标：脚底中心为原点，面朝 +x，身高约 300
function person(g, who, x, y, s, f, o = {}) {
  const P = CAST[who], hx = o.hx || 0, hy = o.hy ?? -120, le = o.lean || 0, sh = [hx + Math.sin(le) * 92, hy - Math.cos(le) * 92];
  const fA = o.fA || [-16, 0], fB = o.fB || [20, 0], hA = o.hA || [sh[0] - 8, sh[1] + 88], hB = o.hB || [sh[0] + 26, sh[1] + 86], sd = c => mixc(c, '#1B2230', .16);
  g.save(); g.translate(x, y); if (!o.noshadow) ell(g, 0, 4, 74 * s, 11 * s, 'rgba(20,15,20,.28)'); g.scale(s * f, s);
  const leg = (ft, c, ox) => { const [k, e] = ik(hx + ox, hy, ft[0], ft[1] - 12, 55, 55, -1); ln(g, [[hx + ox, hy], k, e], 29, c); at(g, e[0], e[1] + 12, 1, () => { g.beginPath(); g.moveTo(-15, 0); g.lineTo(-15, -14); g.quadraticCurveTo(0, -20, 12, -12); g.quadraticCurveTo(29, -9, 29, 0); g.closePath(); F(g, '#2A2B30'); g.fillStyle = '#F1EADC'; g.fillRect(-15, -4, 44, 4); }, ft[2] || 0); };
  const arm = (h, ox, far) => { const S0 = [sh[0] + ox * Math.cos(le), sh[1] + 14 + ox * Math.sin(le)], [k, e] = ik(S0[0], S0[1], h[0], h[1], 47, 45, o.elbow || 1), sk = far ? sd(P.skin) : P.skin, c = far ? sd(P.shirt) : P.shirt; ln(g, [k, e], 15, sk); ln(g, [S0, k, [lerp(k[0], e[0], .22), lerp(k[1], e[1], .22)]], 22, c); ell(g, e[0], e[1], 10.5, 10.5, sk); return e; };
  leg(fB, sd(P.pants), 9); const eB = arm(hB, 20, 1); if (o.holdFar) at(g, eB[0], eB[1], 1, o.holdFar);
  leg(fA, P.pants, -9);
  g.save(); g.translate(hx, hy); g.rotate(le); // 身体
  g.beginPath(); g.moveTo(-28, 14); g.lineTo(-31, -74); g.quadraticCurveTo(-30, -96, -8, -98); g.lineTo(12, -98); g.quadraticCurveTo(32, -96, 32, -72); g.lineTo(29, 14); g.closePath(); F(g, P.shirt);
  box(g, -10, -112, 21, 24, 8, sd(P.skin));
  if (!P.noapron) { g.beginPath(); if (o.back) { g.moveTo(-31, -30); g.lineTo(31, -30); g.lineTo(31, -22); g.lineTo(-31, -22); } else { g.moveTo(-10, -78); g.lineTo(28, -78); g.lineTo(32, -36); g.lineTo(34, 40); g.quadraticCurveTo(4, 50, -27, 40); g.lineTo(-29, -36); g.closePath(); } F(g, C.green); if (!o.back) { ln(g, [[-10, -78], [-4, -98]], 6, C.dgreen); ln(g, [[24, -78], [16, -98]], 6, C.dgreen); ln(g, [[-29, -34], [32, -34]], 5, C.dgreen); box(g, -8, -18, 32, 24, 5, C.dgreen); ell(g, 10, -58, 8, 8, C.cream); } }
  else { ln(g, [[8, -94], [10, 8]], 3, sd(P.shirt)); }
  g.restore();
  // 头
  at(g, sh[0] + Math.sin(le + (o.head || 0)) * 40 + 2, sh[1] - 42 + (o.nod || 0), 1, () => {
    if (P.hs === 'pony') { g.beginPath(); g.moveTo(-22, -14); g.bezierCurveTo(-58, -14, -48, 26, -38 + (o.sway || 0), 42); g.bezierCurveTo(-34, 18, -22, 12, -18, 4); F(g, P.hair); }
    if (P.hs === 'bun') ell(g, -26, -25, 15, 15, P.hair); if (P.hs === 'bob') { rr(g, -34, -32, 52, 66, 20); F(g, P.hair); }
    if (o.back) { ell(g, 0, 0, 31, 33, P.hair); box(g, -30, 4, 60, 14, 6, P.hair); } else {
      rr(g, -26, -31, 54, 62, 25); F(g, P.skin); ell(g, 28, 5, 6, 6, P.skin); // 鼻
      g.beginPath(); g.moveTo(-29, 8); g.bezierCurveTo(-38, -42, 6, -46, 28, -22); g.bezierCurveTo(10, -18, -2, -16, -9, -9); g.lineTo(-13, 9); g.closePath(); F(g, P.hair); ell(g, -14, 6, 6, 8, P.skin); ell(g, -14, 6, 2.5, 4, sd(P.skin));
      const e = o.eyes || 'open'; for (const ex of [6, 21]) { if (e === 'open') ell(g, ex, -1, 3, 4.2, C.ink); else if (e === 'smile') { g.beginPath(); g.arc(ex, 2, 5, Math.PI * 1.1, Math.PI * 1.9); g.lineWidth = 3; g.strokeStyle = C.ink; g.stroke(); } else ln(g, [[ex - 5, 1], [ex + 4, 2]], 3, C.ink); if (e !== 'open' && e !== 'smile') ln(g, [[ex - 4, 9], [ex + 3, 9]], 1.6, 'rgba(80,50,60,.45)'); }
      const bw = o.brow || 0; ln(g, [[2, -11 + bw * 4], [10, -11 - bw * 3]], 3, P.hair); ln(g, [[18, -11 - bw * 3], [25, -11 + bw * 4]], 3, P.hair);
      if (P.glasses) { g.lineWidth = 2.6; g.strokeStyle = '#2B2B2B'; for (const ex of [5, 22]) { g.beginPath(); g.arc(ex, 0, 8, 0, TAU); g.stroke(); } ln(g, [[-3, 0], [-14, 1]], 2.6, '#2B2B2B'); }
      const m = o.mouth || 'flat'; g.lineWidth = 3; g.strokeStyle = '#8A3B34'; g.beginPath(); if (m === 'smile') { g.arc(14, 12, 8, .15, Math.PI - .3); g.stroke(); } else if (m === 'sad') { g.arc(15, 23, 7, Math.PI + .4, TAU - .4); g.stroke(); } else if (m === 'yawn') ell(g, 15, 17, 6, 8.5, '#7A2E2B'); else { g.moveTo(10, 17); g.lineTo(20, 17); g.stroke(); }
      ell(g, 0, 11, 6, 4, 'rgba(229,100,70,.22)');
    }
    if (P.cap && !o.nocap) { g.beginPath(); g.moveTo(-31, -10); g.bezierCurveTo(-34, -48, 24, -50, 29, -17); g.closePath(); F(g, C.green); if (!o.back) { g.beginPath(); g.moveTo(8, -20); g.quadraticCurveTo(38, -24, 48, -13); g.quadraticCurveTo(28, -14, 8, -11); F(g, C.dgreen); } ln(g, [[-31, -12], [28, -17]], 5, C.dgreen); }
  }, (o.head || 0) + le * .6);
  const eA = arm(hA, -14, 0); if (o.hold) at(g, eA[0], eA[1], 1, o.hold);
  g.restore();
}
const walk = (ph, st = 34) => { const q = p => { p = ((p % 1) + 1) % 1; return p < .5 ? [lerp(st, -st, p * 2), 0, 0] : [lerp(-st, st, (p - .5) * 2), -20 * Math.sin((p - .5) * TAU), .25 * Math.sin((p - .5) * TAU)]; }; return { fA: q(ph), fB: q(ph + .5), hy: -118 + Math.abs(Math.sin(ph * TAU)) * 4 }; };
const board = (n = 5) => g => at(g, 8, -6, 1, () => { box(g, -26, -32, 56, 70, 5, '#8A5A34'); box(g, -21, -24, 46, 57, 2, '#FFFDF3'); box(g, -8, -37, 20, 11, 3, C.steel); for (let i = 0; i < n; i++) ln(g, [[-15, -14 + i * 9], [-15 + 14 + 18 * hash1(i + 3), -14 + i * 9]], 2.4, '#7B8790'); }, -.25);
const pen = g => ln(g, [[-3, 3], [9, -17]], 4.5, C.red);
const phone = (c = '#BFF0D2') => g => at(g, 8, -12, 1, () => { box(g, -15, -28, 31, 56, 6, '#1C2528'); box(g, -11, -23, 23, 45, 2, c); }, .15);
const basket = g => { ln(g, [[-34, 16], [0, -4], [34, 16]], 5, '#7C2D22'); poly(g, [[-42, 16], [42, 16], [34, 56], [-34, 56]], C.red); at(g, -10, 24, .5, leafy); at(g, 18, 22, .45, tofu); poly(g, [[-42, 18], [42, 18], [34, 56], [-34, 56]], '#D94A35'); for (let i = -2; i < 3; i++) ln(g, [[i * 14, 26], [i * 12, 48]], 4, '#A8321F'); };

// ---------- 光 ----------
const LM = mk(W / 4, H / 4), LG = LM.getContext('2d');
function light(ctx, base, Ls, amt = 1) { // 正片叠底的光照层：base 是环境色，Ls 是 [x,y,半径,颜色,强度]
  if (amt <= 0) return; LG.globalCompositeOperation = 'source-over'; LG.fillStyle = base; LG.fillRect(0, 0, W / 4, H / 4); LG.globalCompositeOperation = 'lighter';
  for (const [x, y, r, c, a] of Ls) { const q = LG.createRadialGradient(x / 4, y / 4, 0, x / 4, y / 4, r / 4), k = hex2rgb(c); q.addColorStop(0, rgba(k, a)); q.addColorStop(.45, rgba(k, a * .55)); q.addColorStop(1, rgba(k, 0)); LG.fillStyle = q; LG.fillRect(0, 0, W / 4, H / 4); }
  ctx.save(); ctx.globalAlpha = amt; ctx.globalCompositeOperation = 'multiply'; ctx.drawImage(LM, 0, 0, W, H); ctx.restore();
}
function glow(ctx, x, y, r, c, a) { const q = ctx.createRadialGradient(x, y, 0, x, y, r), k = hex2rgb(c); q.addColorStop(0, rgba(k, a)); q.addColorStop(1, rgba(k, 0)); ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = q; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore(); }
const cam = (ctx, z, fx, fy, fn) => { ctx.save(); ctx.translate(fx, fy); ctx.scale(z, z); ctx.translate(-fx, -fy); fn(); ctx.restore(); };

// ---------- 店面 ----------
function shopFront(g, x, y, w, h, o = {}) { // (x,y) 左下角
  const lit = o.lit ?? 1, sg = o.sign ?? 1, sh = h * .17; g.fillStyle = '#C97B5A'; g.fillRect(x, y - h, w, h); g.fillStyle = '#A9604A'; g.fillRect(x, y - h, w, h * .03);
  box(g, x + w * .03, y - h * .97, w * .94, sh, 8, sg ? C.dgreen : '#24403A'); txt(g, '禾里生鲜', x + w * .5, y - h * .97 + sh * .52, sh * .7, sg ? '#FFF0C4' : '#6E8478');
  const ay = y - h * .77, n = 14; for (let i = 0; i < n; i++) { const a = x + w * i / n, b = w / n; g.beginPath(); g.moveTo(a + b * .1, ay); g.lineTo(a + b * .9, ay); g.lineTo(a + b, ay + h * .1); g.arc(a + b / 2, ay + h * .1, b / 2, 0, Math.PI); g.closePath(); F(g, i % 2 ? C.cream : C.green); }
}
// ---------- 分镜 ----------
function shotA(ctx, t) { // 店门口：灯还亮着，卷帘门拉下一半
  const sx = LAND ? 250 : 40, sw = LAND ? 1420 : 1000, sh = LAND ? 760 : 900, wy = FL - sh * .6, cut = smooth(1.9, 2.05, t);
  const wx = sx + sw * .04, ww = sw * .58, dx = sx + sw * .67, dw = sw * .28;
  cam(ctx, 1 + t * .018, wx + ww * .6, FL - 200, () => {
    ctx.fillStyle = '#5E7487'; ctx.fillRect(-60, -60, W + 120, H + 120);
    if (LAND) { for (const [bx, bw, bh] of [[-60, 300, 700], [1680, 320, 620]]) { ctx.fillStyle = '#7F6E68'; ctx.fillRect(bx, FL - bh, bw, bh); for (let i = 0; i < 6; i++) box(ctx, bx + 50 + (i % 2) * 120, FL - bh + 60 + (i / 2 | 0) * 150, 80, 96, 4, i === 1 ? '#F5D48A' : '#4B5C6B'); } }
    else { ctx.fillStyle = '#A88C7C'; ctx.fillRect(0, 60, W, FL); for (let r = 0; r < 2; r++) for (let i = 0; i < 4; i++) { const X = 70 + i * 250, Y = 160 + r * 190; box(ctx, X - 8, Y - 8, 186, 146, 4, '#8A6F62'); box(ctx, X, Y, 170, 130, 3, (i + r * 3) % 4 === 1 && t < 2.3 ? '#F5D48A' : '#56687A'); ctx.fillStyle = '#8A6F62'; ctx.fillRect(X + 82, Y, 7, 130); box(ctx, X - 14, Y + 134, 198, 13, 3, '#D8C2A8'); if ((i + r) % 3 === 0) for (let k = 0; k < 4; k++) ell(ctx, X + 24 + k * 38, Y + 128, 20, 16, k % 2 ? '#5F8F4A' : '#7FAF58'); } }
    floor(ctx, '#9AA3A5'); shopFront(ctx, sx, FL, sw, sh, { sign: 1 - cut });
    // 橱窗里还在忙的人
    ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, FL - wy - 70); ctx.clip(); ctx.fillStyle = '#F6DFA6'; ctx.fillRect(wx, wy, ww, 800);
    shelfWin(ctx, wx, FL - 70, ww, wy); const k = LAND ? 1.3 : 1.42;
    person(ctx, 'wb', wx + ww * .2, FL - 8, k, 1, { noshadow: 1, hA: [44, -160 + Math.sin(t * 13) * 4], hB: [52, -176], holdFar: board(), hold: pen, head: .16, eyes: 'tired' });
    person(ctx, 'aj', wx + ww * .53, FL - 8, k, 1, { noshadow: 1, hA: [58, -238 + Math.sin(t * 5) * 14], hB: [46, -165], holdFar: board(), eyes: 'tired', head: -.12 });
    person(ctx, 'yy', wx + ww * .83, FL - 8, k, -1, { noshadow: 1, hA: [42, -158 + Math.sin(t * 11) * 4], hB: [50, -170], holdFar: board(), hold: pen, eyes: 'tired', head: .2 }); ctx.restore();
    ctx.lineWidth = 14; ctx.strokeStyle = '#5B3A2A'; ctx.strokeRect(wx, wy, ww, FL - wy - 70); ctx.fillStyle = '#5B3A2A'; ctx.fillRect(wx + ww * .36, wy, 9, FL - wy - 70); ctx.fillRect(wx + ww * .68, wy, 9, FL - wy - 70); ctx.fillStyle = '#8D4F3D'; ctx.fillRect(wx - 7, FL - 70, ww + 14, 70);
    // 门和卷帘
    ctx.fillStyle = '#FBE3A8'; ctx.fillRect(dx, wy, dw, FL - wy); const p = eInOutCubic(inv(.35, 1.75, t)), bot = lerp(wy + 40, FL - 235, p) + Math.sin(clamp((t - 1.75) * 5, 0, 3) * 5) * 5 * (1 - inv(1.75, 2.4, t));
    ctx.save(); ctx.beginPath(); ctx.rect(dx, wy, dw, FL - wy + 30); ctx.clip();
    const py = bot + 6 - FL; person(ctx, 'lz', dx + dw * .5, FL + 4, LAND ? 1.36 : 1.5, 1, { hA: [30, Math.max(-285, Math.min(-120, (py) / 1.42))], hB: [48, Math.max(-285, Math.min(-120, py / 1.42))], hy: -120 + p * 16, eyes: 'tired', mouth: t > 2 ? 'yawn' : 'flat' });
    ctx.restore();
    ctx.fillStyle = '#A7B3B2'; ctx.fillRect(dx, wy, dw, bot - wy); for (let y = bot; y > wy; y -= 26) { ctx.fillStyle = '#7F8D8D'; ctx.fillRect(dx, y - 7, dw, 6); } box(ctx, dx - 4, bot - 16, dw + 8, 18, 4, '#5F6D6D');
    ctx.strokeStyle = '#5B3A2A'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(dx, FL); ctx.lineTo(dx, wy); ctx.lineTo(dx + dw, wy); ctx.lineTo(dx + dw, FL); ctx.stroke();
    // 路边黑板
    const bx = LAND ? 1755 : 560, by = FL + (LAND ? 60 : 78), bs = LAND ? 1 : .87; at(ctx, bx, by, bs, g => { poly(g, [[-95, 0], [-80, -232], [80, -232], [95, 0]], '#7A4C2C'); poly(g, [[-76, -24], [-66, -216], [66, -216], [76, -24]], '#24363A'); txt(g, '周一', 0, -160, 62, '#FFE9B0'); txt(g, t < .8 ? '营业中' : '已打烊', 0, -80, 46, t < .8 ? '#9ED08A' : '#F1937E', 'center', 700); });
  });
  light(ctx, '#3B4B78', [[wx + ww / 2, FL - 200, ww * .95, '#FFD28A', .95], [dx + dw / 2, FL - 60, dw * 1.5, '#FFD28A', .9], [LAND ? 1755 : 560, FL - 40, 230, '#FFE0B0', .5], [W / 2, FL - sh * .87, sw * .5, '#FFE2A8', .6 * (1 - cut)]], .92);
  glow(ctx, wx + ww / 2, FL - 200, ww * .8, '#FFB858', .2);
}
function shelfWin(ctx, x, y, w, top) { ctx.save(); ctx.translate(x, 0); ctx.globalAlpha = .75; const key = 'win'; if (!CACHE[key]) { const c = mk(Math.ceil(w), Math.ceil(y - top)); shelf(c.getContext('2d'), 0, y - top, w, 7, 4, (y - top) / 4, 5); CACHE[key] = c; } ctx.drawImage(CACHE[key], 0, top); ctx.restore(); }
function storeBG(seed, cols, rows, y0) { return cached('store' + seed, g => { room(g); const th = (FL - 24 - y0) / rows; shelf(g, 20, FL - 14, W - 40, cols, rows, th, seed); }); }

function shotB(ctx, t, d) { // 五个人数货，墙上的钟在转
  const y0 = LAND ? 232 : 430, bg = storeBG(3, LAND ? 10 : 6, LAND ? 4 : 7, y0), k = LAND ? 1.62 : 1.75, q = t * 1.0;
  cam(ctx, 1.02 + t * .012, W / 2, FL * .7, () => {
    ctx.drawImage(bg, 0, 0); const cx = W / 2, cy = LAND ? 124 : 275, cr = LAND ? 78 : 118; clock(ctx, cx, cy, cr, 9 + 3 * eInOutCubic(inv(0, d, t)));
    for (const lx of LAND ? [420, 1500] : [170, 910]) lamp(ctx, lx, LAND ? 130 : 240);
    // 梯子上的人
    const L = LAND ? 330 : 240, ly = FL + 8, lh = LAND ? 330 : 520; for (const L of LAND ? [330] : [240, 850]) { const lh = LAND ? 330 : L > 500 ? 390 : 520; for (const o of [-62, 62]) ln(ctx, [[L + o, ly], [L + o * .7, ly - lh]], 13, '#C9CFCB'); for (let i = 1; i <= lh / 66; i++) ln(ctx, [[L - 60 + i * 2, ly - i * 66], [L + 60 - i * 2, ly - i * 66]], 10, '#9FAAA6'); }
    person(ctx, 'lz', L, ly - (LAND ? 198 : 396), LAND ? 1.5 : 1.6, LAND ? -1 : 1, { noshadow: 1, back: 1, hA: [40, -270 + Math.sin(q * 7) * 16], hB: [-20, -190], elbow: 1, sway: 0 });
    // 后排
    const w1 = walk(t * 1.1);
    person(ctx, 'wb', LAND ? 690 : 540, FL + 10, k, 1, { hA: [42, -158 + Math.sin(t * 17) * 4], hB: [50, -172], holdFar: board(3 + (t * 1.4 | 0)), hold: pen, head: .22, eyes: 'tired' });
    person(ctx, 'xm', LAND ? 1420 : 850, LAND ? FL + 14 : ly - 264, LAND ? k : 1.6, -1, { hA: [66, -232 + Math.sin(t * 9) * 12], hB: [44, -160], holdFar: board(), head: -.15, eyes: 'open', mouth: 'flat', sway: Math.sin(t * 9) * 3 });
    // 蹲着数底层的人
    person(ctx, 'aj', LAND ? 1060 : 300, FL + (LAND ? 40 : 60), k * 1.05, -1, { hy: -52, hx: -22, lean: .28, fA: [-26, 0], fB: [22, 0], hA: [70, -78 + Math.sin(t * 10) * 9], hB: [52, -106], holdFar: board(4), head: .1, eyes: 'tired' });
    // 前景抱着一摞纸走过去
    const X = LAND ? lerp(1800, 1660, inv(0, d, t)) : lerp(1020, 790, inv(0, d, t));
    person(ctx, 'yy', X, FL + (LAND ? 66 : 96), k * 1.12, -1, { ...w1, hA: [48, -150], hB: [56, -146], eyes: 'tired', mouth: 'yawn', hold: g => at(g, 2, 4, 1, () => { for (let i = 0; i < 9; i++) box(g, -34 + hash1(i) * 7, -i * 6 - 6, 64, 5, 1, i % 2 ? '#E8E2D0' : '#FFFDF4'); }) });
  });
  light(ctx, '#55618A', LAND ? [[420, 260, 800, '#FFDDA0', .8], [1500, 260, 800, '#FFDDA0', .8], [960, 700, 700, '#FFDDA0', .3]] : [[170, 400, 800, '#FFDDA0', .7], [910, 400, 800, '#FFDDA0', .7], [540, 1100, 700, '#FFDDA0', .5]], .85);
}
function laptop(g, on = 1) { poly(g, [[-120, 0], [70, 0], [60, -12], [-110, -12]], '#7E8B8E'); poly(g, [[38, -10], [122, -34], [146, -168], [62, -150]], '#2C383C'); poly(g, [[46, -20], [117, -41], [138, -158], [68, -142]], '#EAF7EF'); for (let i = 0; i < 7; i++) { const a = i / 7, X = lerp(68, 46, a), Y = lerp(-142, -20, a); ln(g, [[X, Y], [X + 70, Y - 17]], i ? 1.6 : 7, i ? '#8DB8A0' : C.green); } for (const c of [.33, .66]) ln(g, [[lerp(68, 138, c), lerp(-142, -158, c)], [lerp(46, 117, c), lerp(-20, -41, c)]], 1.6, '#8DB8A0'); }
function shotC(ctx, t, d) { // 抄好的纸再一张张录进电脑
  const k = LAND ? 2.35 : 2.75, bx = LAND ? 700 : 350, dy = LAND ? 610 : 1130, bg = storeBG(3, LAND ? 10 : 6, LAND ? 4 : 7, LAND ? 232 : 430), S = LAND ? 1 : 1.12;
  cam(ctx, 1.5, W * .5, FL * .45, () => ctx.drawImage(bg, 0, 0)); ctx.fillStyle = 'rgba(30,30,50,.35)'; ctx.fillRect(0, 0, W, H);
  cam(ctx, 1 + t * .03, bx + 100, dy, () => {
    if (LAND) clock(ctx, 1580, 200, 120, 12.02 + t * .1); else clock(ctx, 800, 340, 140, 12.02 + t * .1);
    person(ctx, 'wb', LAND ? 1500 : 900, FL - (LAND ? 10 : 110), 1.9, -1, { hA: [10, -205], hB: [40, -170], hy: -110, lean: .15, head: .35 + Math.sin(t * 2) * .06, eyes: 'closed', noshadow: 1 });
    const ty = Math.sin(t * 34); person(ctx, 'aj', bx, dy + 90 * k, k, 1, { noshadow: 1, lean: .16, head: .14 + Math.sin(t * 3) * .02, eyes: 'tired', hA: [88, -110 + ty * 3], hB: [104, -110 - ty * 3], brow: 1 });
    ctx.fillStyle = '#9A6A41'; ctx.fillRect(-80, dy, W + 160, 34); ctx.fillStyle = '#7A5030'; ctx.fillRect(-80, dy + 34, W + 160, H);
    for (let i = 0; i < 9; i++) { ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(i * 240 - 40, dy + 34, 5, H); }
    at(ctx, bx + (LAND ? 340 : 285) * S, dy, 2.0 * S, laptop);
    const st = (X, n, sd) => { for (let i = 0; i < n; i++) at(ctx, X + (hash1(i + sd) - .5) * 22, dy - i * 12 * S, S, () => box(ctx, -120, -11, 240, 10, 2, i % 3 ? '#FFFBEF' : '#DED6C0'), (hash1(i * 3 + sd) - .5) * .05); };
    st(LAND ? 300 : 90, 22 - (t * 3 | 0), 4); st(LAND ? 1440 : 1010, 5 + (t * 3 | 0), 9);
    const fp = (t * 3) % 1; at(ctx, lerp(LAND ? 300 : 90, LAND ? 1440 : 1010, fp), dy - (LAND ? 300 : 330) - Math.sin(fp * Math.PI) * (LAND ? 130 : 420), S, () => { box(ctx, -100, -66, 200, 132, 3, '#FFFDF4'); for (let i = 0; i < 4; i++) ln(ctx, [[-76, -40 + i * 26], [40 + hash1(i) * 36, -40 + i * 26]], 5, '#8C979C'); }, -.3 + fp * .7);
  });
  light(ctx, '#46507C', [[bx + 200, dy - 200, 620, '#BFE3FF', .75], [LAND ? 330 : 200, dy - 200, 500, '#FFD9A0', .5], [W * .75, 260, 500, '#FFD9A0', .3]], .9);
}
// 十二家店的街区
const TOWN = (() => { const L = [], c = LAND ? 4 : 3, r = LAND ? 3 : 4; for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) L.push({ i, j, x: LAND ? 250 + i * 455 + (j % 2 ? 50 : 0) : 190 + i * 330 + (j % 2 ? 26 : -6), y: LAND ? 300 + j * 262 : 500 + j * 325 }); return L; })();
function town(ctx, t, off) { // off(n) → 第 n 家的灯还亮几成
  const q = ctx.createLinearGradient(0, 0, 0, H * .5); q.addColorStop(0, '#16233F'); q.addColorStop(1, '#2C4560'); ctx.fillStyle = q; ctx.fillRect(-900, -900, W + 1800, H + 1800);
  for (let i = 0; i < 70; i++) ell(ctx, hash1(i) * W, hash1(i + 200) * (LAND ? 210 : 360), 1.5 + hash1(i + 9) * 2, 1.5 + hash1(i + 9) * 2, `rgba(255,240,205,${.35 + .4 * noise1(t * 1.5 + i * 7)})`);
  const mx = LAND ? 1825 : 880, my = LAND ? 72 : 215; ell(ctx, mx, my, 52, 52, '#FFE9B8'); ell(ctx, mx - 22, my - 10, 46, 46, '#1B2A47');
  const rows = LAND ? 3 : 4, hh = LAND ? 178 : 208, ww = LAND ? 290 : 246;
  for (let j = 0; j < rows; j++) {
    const gy = TOWN[j * (LAND ? 4 : 3)].y; // 坡地
    for (let i = 0; i < (LAND ? 9 : 6); i++) { const bw = 120 + hash2(i, j) * 80, bh = hh * (j ? .62 + hash2(i + 5, j) * .32 : .95 + hash2(i + 5, j) * .55), X = i * (LAND ? 228 : 205) - 40 + hash2(j, i) * 40; ctx.fillStyle = ['#31455C', '#2A3C54', '#384A5E'][(i + j) % 3]; ctx.fillRect(X, gy - bh, bw, bh); poly(ctx, [[X - 10, gy - bh], [X + bw / 2, gy - bh - 44], [X + bw + 10, gy - bh]], '#22334A'); for (let k = 0; k < 2; k++) box(ctx, X + 22 + k * (bw - 70), gy - bh + 18, 26, 30, 2, hash2(i * 2 + k, j + 9) > .72 && off.home > hash2(k + i, j) ? '#D9B66E' : '#1D2C42'); }
    ctx.fillStyle = ['#22384A', '#1D3142', '#192B3A', '#15242F'][j]; ctx.beginPath(); ctx.moveTo(-900, gy - 3); for (let x = -60; x <= W + 60; x += 60) ctx.lineTo(x, gy - 3 + Math.sin(x * .006 + j * 2) * 3); ctx.lineTo(W + 900, gy); ctx.lineTo(W + 900, gy + 900); ctx.lineTo(-900, gy + 900); ctx.fill();
    ctx.fillStyle = 'rgba(180,200,210,.10)'; ctx.fillRect(-900, gy + 22, W + 1800, 20);
    for (const s of TOWN.filter(s => s.j === j)) {
      const n = TOWN.indexOf(s), a = off(n), x = s.x - ww / 2, y = s.y;
      box(ctx, x, y - hh, ww, hh, 5, mixc('#4C4148', '#9A5F4C', a)); box(ctx, x - 6, y - hh - 6, ww + 12, 44, 5, mixc('#1D3B35', C.dgreen, a)); txt(ctx, '禾里生鲜', s.x, y - hh + 17, 32, mixc('#5C7A70', '#FFF0C4', a));
      for (let i = 0; i < 9; i++) { ctx.fillStyle = i % 2 ? mixc('#7C8480', C.cream, a) : mixc('#22483A', C.green, a); ctx.fillRect(x + i * ww / 9, y - hh + 40, ww / 9 + .5, 20); }
      box(ctx, x + 14, y - hh + 70, ww * .62, hh - 92, 3, mixc('#1D2B3C', '#FFCF75', a)); box(ctx, x + ww * .73, y - hh + 70, ww * .22, hh - 70, 3, mixc('#1A2634', '#F3B557', a));
      if (a > .05) { ctx.save(); ctx.globalAlpha = a; ctx.beginPath(); ctx.rect(x + 14, y - hh + 70, ww * .62, hh - 92); ctx.clip(); for (let k = 0; k < 3; k++) ctx.fillStyle = '#C78B45', ctx.fillRect(x + 14, y - hh + 96 + k * 26, ww * .62, 4); const cs = ['aj', 'lz', 'xm', 'wb', 'yy'];
        for (let k = 0; k < 2; k++) person(ctx, cs[(n + k * 2) % 5], x + 50 + k * 86 + Math.sin(t * .8 + n + k) * 8, y - 8, .34, k ? -1 : 1, { noshadow: 1, hA: [50, -175 + Math.sin(t * 9 + n * 2 + k) * 26], hB: [44, -165], holdFar: board() }); ctx.restore(); glow(ctx, x + ww * .38, y - 60, 150, '#FFB04A', .26 * a); glow(ctx, s.x, y + 12, 170, '#FFB04A', .13 * a); }
    }
  }
}
function shotD(ctx, t, d) { const s = TOWN[LAND ? 5 : 4], z = lerp(LAND ? 4.2 : 3.4, 1, eInOutCubic(inv(.1, 2.2, t))), off = () => 1; off.home = 1 - inv(1, d, t) * .8; ctx.save(); const p = (z - 1) / ((LAND ? 4.2 : 3.4) - 1); ctx.translate(W / 2, H * .43); ctx.scale(z, z); ctx.translate(-lerp(W / 2, s.x, p), -lerp(H * .43, s.y - 70, p)); town(ctx, t, off); ctx.restore(); }

// 夜里菜蔫了没人知道 → 早上才发现，只能扔
function shotE(ctx, t, d, m) { // m：天亮的时刻
  const day = smooth(m - .35, m + .1, t), wl = smooth(0, m, t), sx = LAND ? 150 : 40, sw = LAND ? 900 : 690, ty = LAND ? 610 : 1080, S = LAND ? 2.0 : 1.95, bgk = cached('E', g => { room(g, '#E9DCC0'); const X = LAND ? 170 : 120, Y = LAND ? 70 : 250, w = LAND ? 520 : 480, h = LAND ? 330 : 420; box(g, X - 18, Y - 18, w + 36, h + 36, 6, '#8A5A34'); g.fillStyle = '#A9D3E2'; g.fillRect(X, Y, w, h); g.save(); g.beginPath(); g.rect(X, Y, w, h); g.clip(); for (let i = 0; i < 5; i++) { g.fillStyle = i % 2 ? '#8FB3B5' : '#9FBFBB'; g.fillRect(X + i * w / 5, Y + h * (.45 + .12 * (i % 3)), w / 5 - 6, h); } g.restore(); g.fillStyle = '#8A5A34'; g.fillRect(X + w / 2 - 7, Y, 14, h); const th = LAND ? 190 : 210; shelf(g, LAND ? 900 : 700, FL - 14, LAND ? 1100 : 420, LAND ? 6 : 2, LAND ? 3 : 5, th, 21); });
  const T = [m + .55, m + 1.05, m + 1.55], binX = LAND ? 1640 : 905, binY = FL + 70, n = 4, px = LAND ? 1290 : 800;
  cam(ctx, 1 + t * .012, W * .5, FL * .8, () => {
    ctx.drawImage(bgk, 0, 0);
    // 展台
    poly(ctx, [[sx, ty], [sx + sw, ty], [sx + sw - 24, FL + 30], [sx + 24, FL + 30]], C.wood); ctx.fillStyle = '#94643C'; ctx.fillRect(sx - 14, ty - 14, sw + 28, 34); for (let i = 1; i < 5; i++) { ctx.fillStyle = 'rgba(0,0,0,.13)'; ctx.fillRect(sx + 20, ty + 20 + i * (FL - ty) / 5, sw - 40, 6); }
    const back = LAND ? 6 : 5; for (let i = 0; i < back; i++) at(ctx, sx + sw * (i + .5) / back, ty - 58, S * .8, g => i < back / 2 ? leafy(g, wl * .85) : tofu(g, wl)); ctx.fillStyle = '#7A5030'; ctx.fillRect(sx, ty - 60, sw, 14);
    const pos = i => [sx + sw * (i + .5) / n, ty - 12], order = [3, 1, 2];
    for (let i = 0; i < n; i++) { const o = order.indexOf(i); if (o >= 0 && t > T[o]) continue; const [X, Y] = pos(i); at(ctx, X, Y, S, g => i < 2 ? leafy(g, wl) : tofu(g, wl), Math.sin(i * 5) * .03); }
    for (const [i, s] of [[0, '叶菜'], [1, '豆制品']]) { const X = sx + sw * (i ? (LAND ? .75 : .68) : .25), Y = ty + 74; box(ctx, X - 112, Y - 40, 224, 80, 8, C.cream); txt(ctx, s, X, Y + 1, 52, C.dgreen); }
    // 桶
    // 店员：天亮后走进来
    if (t > m - .3) {
      const w = inv(m - .3, m + .4, t), X = lerp(W + 180, px, eOutCubic(w)), wk = w < 1 ? walk(t * 1.8) : {}, th = T.findIndex((v, i) => t < v + .3 && t > v - .35), v = T[th], a = th >= 0 ? inv(v - .3, v, t) : 0, b = th >= 0 ? inv(v, v + .28, t) : 0;
      const reach = th >= 0 ? (b > 0 ? [lerp(82, -52, eOutCubic(b)), lerp(-150, -190, b)] : [lerp(40, 82, a), lerp(-130, -150, a)]) : [36, -122];
      person(ctx, 'xm', X, FL + 46, LAND ? 2.1 : 2.2, -1, { ...wk, hA: reach, hB: th >= 0 ? [reach[0] + 8, reach[1] + 10] : [44, -118], lean: .1 + a * .16 - b * .16, head: .2, eyes: 'open', brow: 1, mouth: 'sad' });
    }
    at(ctx, binX, binY, LAND ? 1.25 : 1.15, g => { T.forEach((v, i) => { if (t > v + .5) at(g, -36 + i * 36, -196, 1.1, q => i ? leafy(q, 1) : tofu(q, 1), i - 1); }); poly(g, [[-92, -200], [92, -200], [76, 0], [-76, 0]], '#4E5E63'); box(g, -100, -212, 200, 22, 8, '#3B494E'); for (let i = -2; i < 3; i++) ln(g, [[i * 32, -172], [i * 27, -22]], 7, '#3F4E53'); });
    T.forEach((v, i) => { const p = inv(v, v + .5, t); if (p <= 0 || p >= 1) return; const a = pos(order[i]), X = lerp(a[0], binX, p), Y = lerp(a[1] - 40, binY - 250, p) - Math.sin(p * Math.PI) * (LAND ? 300 : 340); at(ctx, X, Y, S * .92, g => order[i] < 2 ? leafy(g, 1) : tofu(g, 1), p * 3.4); });
  });
  const mo = sx + sw * .3 + t * 70; light(ctx, '#38466F', [[mo, ty - 120, 620, '#A9C4F0', .7]], (1 - day) * .95); if (day > 0) light(ctx, '#C6C2C4', [[LAND ? 430 : 360, 300, 1300, '#FFE9C0', .5]], day);
}
// 一整面墙的货，只亮起 60 格
const WALL = (() => { const c = LAND ? 20 : 10, r = LAND ? 7 : 14, y0 = LAND ? 60 : 170, th = (FL - 20 - y0) / r, cw = (W - 24) / c, free = [], S = []; for (let j = 0; j < r; j++) for (let i = 0; i < c; i++) { const s = { i, j, x: 12 + i * cw, y: y0 + (j + 1) * th - th * .08, w: cw, h: th * .9 }, X = s.x + cw / 2, Y = s.y - th / 2; s.hid = Math.abs(X - (LAND ? 960 : 540)) < (LAND ? 250 : 300) && Y > FL - (LAND ? 620 : 710); S.push(s); if (!s.hid) free.push(s); } shuffle(free, 11); free.slice(0, 60).forEach((s, k) => { s.pick = k + 1; }); return { c, r, y0, th, S }; })();
function shotF(ctx, t, d, m) {
  const kd = s => s.pick ? [0, 1, 10][s.pick % 3] : [2, 3, 4, 5, 6, 7, 8, 9][hash2(s.i, s.j + 40) * 8 | 0];
  const bg = cached('F', g => { room(g); const S = WALL; shelf(g, 12, FL - 20, W - 24, S.c, S.r, S.th, 1, (c, r) => kd(S.S[r * S.c + c])); });
  const k = LAND ? 1.95 : 2.15, X = LAND ? 960 : 540, dm = smooth(m - .5, m - .1, t);
  cam(ctx, 1, X, FL, () => {
    ctx.drawImage(bg, 0, 0); ctx.fillStyle = `rgba(16,34,44,${.72 * dm})`; ctx.fillRect(0, 0, W, FL);
    for (const s of WALL.S) if (s.pick) { const dl = m - .1 + Math.hypot(s.x + s.w / 2 - X, s.y - (FL - 420)) / (LAND ? 1000 : 1100) * 1.0, p = inv(dl, dl + .3, t); if (p <= 0) continue; const z = 1 + .16 * Math.sin(p * Math.PI) + .015 * Math.sin(t * 5 + s.pick), cx = s.x + s.w / 2, cy = s.y - s.h / 2; ctx.save(); ctx.globalAlpha = Math.min(1, p * 2); ctx.translate(cx, cy); ctx.scale(z, z); ctx.drawImage(bg, s.x * 1, s.y - s.h, s.w, s.h, -s.w / 2, -s.h / 2, s.w, s.h); rr(ctx, -s.w / 2 + 3, -s.h / 2, s.w - 6, s.h, 9); ctx.lineWidth = 7; ctx.strokeStyle = C.amber; ctx.stroke(); ctx.restore(); }
    // 手机发出的一圈光
    const sp = inv(m - .2, m + 1, t); if (sp > 0 && sp < 1) { ctx.beginPath(); ctx.arc(X + 90, FL - 420, sp * 1100, 0, TAU); ctx.lineWidth = 10 * (1 - sp) + 2; ctx.strokeStyle = `rgba(190,245,210,${.8 * (1 - sp)})`; ctx.stroke(); }
    const th = inv(.45, .8, t), up = eOutBack(inv(1.0, 1.5, t));
    if (t > .62) { const p = inv(.62, 1.35, t); if (p < 1) at(ctx, X - 60 - p * (LAND ? 700 : 520), FL - 330 * k / 1.95 - Math.sin(p * 2.4) * 330 + p * p * 420, k, board(5), -p * 6); }
    person(ctx, 'xm', X, FL + 50, k, 1, { back: 0, hA: t < .62 ? [lerp(48, -40, eInOutCubic(th)), lerp(-160, -200, th)] : [lerp(-40, 62, up), lerp(-200, -196, up)], hB: [lerp(40, 58, up), lerp(-120, -170, up)], hold: t < .62 ? board(5) : up > .1 ? phone() : null, head: -.08 * up, eyes: up > .5 ? 'smile' : 'open', mouth: up > .5 ? 'smile' : 'flat', hy: -120 + Math.sin(t * 3) * 1.5 });
    lamp(ctx, LAND ? 480 : 200, LAND ? 40 : 130); lamp(ctx, LAND ? 1440 : 880, LAND ? 40 : 130);
  });
  light(ctx, '#D8CDBE', [[W / 2, 200, W, '#FFE6B4', .4]], 1);
}
const check = (g, s, c = C.green) => { ell(g, 0, 0, 34 * s, 34 * s, c); ln(g, [[-14 * s, 1 * s], [-4 * s, 12 * s], [16 * s, -11 * s]], 8 * s, '#fff'); };
function bigPhone(ctx, x, y, w, h, fn, r = 0) { at(ctx, x, y, 1, g => { box(g, -w / 2 + 12, -h / 2 + 18, w, h, 46, 'rgba(20,20,20,.25)'); box(g, -w / 2, -h / 2, w, h, 46, '#18272B'); rr(g, -w / 2 + 16, -h / 2 + 16, w - 32, h - 32, 32); F(g, '#FFFCF3'); g.save(); g.clip(); fn(g, w - 32, h - 32); g.restore(); }, r); }
function shotG(ctx, t, d) { // 沿着货架扫过去，手机上一项项打勾
  const k = LAND ? 2.05 : 1.95, n = 4, sx = LAND ? 60 : 20, sw = LAND ? 1160 : 1040, ty = LAND ? 640 : 1225, NM = ['小白菜', '老豆腐', '菠菜', '豆腐干'], IT = [0, 1, 10, 1], hit = i => .35 + i * .62;
  const bg = cached('G', g => { room(g); if (LAND) shelf(g, 20, FL - 14, 1880, 9, 4, 180, 33); else shelf(g, 20, FL - 14, 1040, 5, 6, 190, 33); });
  cam(ctx, 1.02, W / 2, FL, () => {
    ctx.drawImage(bg, 0, 0); ctx.fillStyle = 'rgba(255,240,205,.28)'; ctx.fillRect(-60, -60, W + 120, FL + 60); lamp(ctx, LAND ? 330 : 200, LAND ? 60 : 100);
    const X = lerp(sx + sw * .02, sx + sw * .75, inv(0, 2.4, t)), wk = walk(t * 1.25, 28), cur = NM.findIndex((_, i) => Math.abs(t - hit(i)) < .22), sc = cur >= 0 ? Math.sin(inv(hit(cur) - .22, hit(cur) + .22, t) * Math.PI) : 0;
    person(ctx, 'xm', X, FL + 6, k, 1, { ...(t < 2.4 ? wk : {}), hA: [70, -178 + sc * 10], hB: [50, -150], hold: phone(), head: .1, eyes: 'smile', mouth: 'smile', sway: Math.sin(t * 8) * 4, noshadow: 1 });
    // 前排货架
    poly(ctx, [[sx, ty], [sx + sw, ty], [sx + sw, FL + 40], [sx, FL + 40]], '#8A5A34'); for (let i = 0; i < n; i++) slot(ctx, sx + i * sw / n + 6, ty + (LAND ? 120 : 130), sw / n - 12, LAND ? 210 : 220, IT[i], i + 60); ctx.fillStyle = 'rgba(0,0,0,.15)'; ctx.fillRect(sx, ty + 135, sw, 10);
    NM.forEach((_, i) => { const cx = sx + (i + .5) * sw / n, p = inv(hit(i), hit(i) + .25, t), sc = inv(hit(i) - .2, hit(i) + .05, t); if (sc > 0 && sc < 1) { ctx.fillStyle = 'rgba(120,235,170,.35)'; ctx.fillRect(cx - sw / n * .46, ty - 90, sw / n * .92, 210); ctx.fillStyle = '#4BE08F'; ctx.fillRect(cx - sw / n * .46, ty - 90 + 210 * sc, sw / n * .92, 7); } if (p > 0) at(ctx, cx, ty + 84, eOutBack(p) * 1.25, g => check(g, 1)); });
  });
  light(ctx, '#E4DDD4', [[LAND ? 300 : 200, 200, 1200, '#FFE9BE', .4]], 1);
  const pw = LAND ? 520 : 680, ph = LAND ? 700 : 640, pin = eOutBack(inv(0, .4, t), 1.1), px = LAND ? 1540 : 640, py = LAND ? 440 : 490;
  bigPhone(ctx, px, lerp(py + (LAND ? 900 : -900), py, pin), pw, ph, (g, w, h) => {
    const hh = LAND ? 160 : 140; g.fillStyle = C.green; g.fillRect(-w / 2, -h / 2, w, hh); txt(g, '库小满盘点', -w / 2 + 34, -h / 2 + (LAND ? 48 : 40), 40, '#CDEBD6', 'left', 700); txt(g, '今天先盘 60 种', -w / 2 + 34, -h / 2 + (LAND ? 108 : 92), 50, '#fff', 'left');
    const rh = (h - hh) / 4; NM.forEach((s, i) => { const y = -h / 2 + hh + rh * (i + .5), p = inv(hit(i) + .06, hit(i) + .3, t); g.fillStyle = `rgba(47,125,85,${.12 * p})`; g.fillRect(-w / 2, y - rh / 2, w, rh); g.fillStyle = '#E4DCC8'; g.fillRect(-w / 2 + 24, y + rh / 2 - 3, w - 48, 3); at(g, -w / 2 + 78, y + 32, .8, ITEMS[IT[i]]); txt(g, s, -w / 2 + 146, y, 48, C.ink, 'left', 700); g.beginPath(); g.arc(w / 2 - 60, y, 26, 0, TAU); g.lineWidth = 5; g.strokeStyle = '#C6BDA6'; g.stroke(); if (p > 0) at(g, w / 2 - 60, y, eOutBack(p), q => check(q, .82)); });
  }, LAND ? .02 : 0);
}
function shotH(ctx, t, d, m) { // 店长收到提醒，贴上打折牌，顾客拿走
  const k = LAND ? 2.05 : 2.15, sx = LAND ? 640 : 330, sw = LAND ? 760 : 640, ty = LAND ? 630 : 1190, bg = cached('H', g => { room(g); if (LAND) shelf(g, 20, FL - 14, 1880, 10, 4, 175, 52); else shelf(g, 20, FL - 14, 1040, 6, 6, 185, 52); });
  cam(ctx, 1 + t * .012, sx + sw / 2, ty, () => {
    ctx.drawImage(bg, 0, 0); ctx.fillStyle = 'rgba(255,238,200,.34)'; ctx.fillRect(-60, -60, W + 120, FL + 60);
    const X = LAND ? 470 : 200, a = eInOutCubic(inv(m - .25, m + .15, t)), b = inv(m + .15, m + .5, t), bz = inv(.25, .75, t), sh = bz > 0 && bz < 1 ? Math.sin(t * 70) * 3 : 0;
    // 顾客
    const c = eOutCubic(inv(m - .3, m + .6, t)), take = eInOutCubic(inv(m + .75, m + 1.15, t)), CX = lerp(W + 200, LAND ? 1550 : 950, c);
    // 展台
    poly(ctx, [[sx, ty], [sx + sw, ty], [sx + sw - 20, FL + 50], [sx + 20, FL + 50]], C.wood); ctx.fillStyle = '#94643C'; ctx.fillRect(sx - 14, ty - 14, sw + 28, 34);
    const n = LAND ? 6 : 5; for (let r = 0; r < 2; r++) for (let i = 0; i < n; i++) { if (r && i === n - 1 && take > .5) continue; at(ctx, sx + sw * (i + .5) / n, ty - (r ? 8 : 62), r ? 1.42 : 1.25, g => i < n / 2 ? leafy(g, .12) : tofu(g)); } if (take > .5 && take < 1) at(ctx, CX - 170, ty - 40, 1.3, tofu);
    person(ctx, 'c1', CX, FL + 20, k * .96, -1, { ...(c < .97 ? walk(t * 1.6) : {}), hA: [lerp(60, 84, Math.sin(take * Math.PI)), lerp(-120, -150, Math.sin(take * Math.PI))], hB: [30, -96], holdFar: basket, eyes: 'smile', mouth: 'smile' });
    person(ctx, 'dz', X, FL + 20, k, 1, { hA: t < m - .25 ? [62 + sh, -214] : [lerp(62, 96, a) - b * 40, lerp(-214, -122, a) - b * 10], hB: [44, -140], hold: t < m - .25 ? phone(bz > 0 ? '#FFD36B' : '#BFF0D2') : null, lean: a * .14 * (1 - b), head: .1, eyes: t > m ? 'smile' : 'open', mouth: t > m ? 'smile' : 'flat', brow: t < m ? .4 : 0 });
    // 打折牌
    const p = inv(m - .05, m + .3, t); if (p > 0) at(ctx, sx + sw * (LAND ? .5 : .4), ty + (LAND ? 118 : 140), lerp(1.6, 1, eOutBack(p)), g => { g.globalAlpha = Math.min(1, p * 3); box(g, -190, -66, 380, 132, 14, C.red); g.lineWidth = 5; g.strokeStyle = '#FFE1A8'; rr(g, -178, -54, 356, 108, 9); g.stroke(); txt(g, '今日打折', 0, 2, 76, '#FFF4DE'); }, -.05 + Math.sin(t * 6) * .012 * (1 - p));
    lamp(ctx, LAND ? 1000 : 640, LAND ? 50 : 110);
  });
  light(ctx, '#E6DDD0', [[W / 2, 200, 1300, '#FFE9BE', .4]], 1);
  // 提醒气泡
  const p = eOutBack(inv(.2, .55, t), 1.3), q = 1 - eInCubic(inv(m - .1, m + .15, t)); if (p * q > .01) at(ctx, LAND ? 930 : 600, LAND ? 260 : 540, p * q * (LAND ? 1 : 1.15), g => { poly(g, [[-250, 60], [-180, 60], [-290, 150]], C.cream); box(g, -330, -110, 660, 190, 30, C.cream); at(g, -235, 40, 1.25, leafy); ell(g, 285, -92, 34, 34, C.red); txt(g, '!', 285, -93, 48, '#fff'); txt(g, '快到期提醒', -130, -52, 44, C.red, 'left', 700); txt(g, '小白菜 · 老豆腐', -130, 22, 52, C.ink, 'left'); }, Math.sin(clamp(t - .2, 0, 1) * 26) * .025 * (1 - inv(.2, 1.1, t)));
}
function shotI(ctx, t, d) { // 三轮车把菜送去另一家店
  const p = t / d; ctx.fillStyle = '#BFDDDD'; ctx.fillRect(0, 0, W, H); const cam0 = lerp(0, LAND ? 520 : 420, eInOutCubic(p));
  const sw = LAND ? 1000 : 900, sh = LAND ? 640 : 760; ctx.save(); ctx.translate(-cam0, 0);
  for (let i = 0; i < 14; i++) { const bh = (LAND ? 560 : 1000) + hash1(i) * 220; ctx.fillStyle = ['#D9C6AC', '#CFB79C', '#C7CDBE'][i % 3]; ctx.fillRect(i * 210 - 120, FL - bh, 204, bh); for (let r = 0; r < 6; r++) for (let c = 0; c < 2; c++) box(ctx, i * 210 - 90 + c * 84, FL - bh + 40 + r * 140, 56, 74, 3, '#8FAFB5'); }
  floor(ctx, '#A9ADA8');
  for (const [x, w] of LAND ? [[-420, 'lz'], [1230, 'yy']] : [[-560, 'lz'], [640, 'yy']]) { shopFront(ctx, x, FL, sw, sh); const wy = FL - sh * .6; box(ctx, x + sw * .05, wy, sw * .6, sh * .52, 4, '#FBE7B4'); at(ctx, x + sw * .05, 0, 1, g => { g.save(); g.beginPath(); g.rect(0, wy, sw * .6, sh * .52); g.clip(); shelf(g, 0, FL - sh * .08, sw * .6, 5, 3, sh * .17, 71); g.restore(); }); box(ctx, x + sw * .71, wy, sw * .23, sh * .6, 4, '#6B4632'); person(ctx, w, x + sw * .83, FL + 22, LAND ? 1.5 : 1.65, x > 0 ? -1 : 1, { hA: [74 + Math.sin(t * 14) * 10, -262], eyes: 'smile', mouth: 'smile' }); }
  const X = lerp(LAND ? 520 : 200, LAND ? 1560 : 940, eInOutCubic(p)), Y = FL + (LAND ? 58 : 80), s = LAND ? 1.55 : 1.6, wr = X / 60;
  at(ctx, X, Y + Math.sin(t * 22) * 2, s, g => {
    ell(g, -40, 4, 260, 12, 'rgba(20,20,20,.25)'); box(g, -240, -122, 190, 62, 6, C.green); g.fillStyle = C.dgreen; g.fillRect(-240, -84, 190, 8); for (let i = 0; i < 4; i++) at(g, -214 + i * 46, -112, .74, i % 2 ? tofu : leafy); box(g, -246, -124, 202, 26, 5, C.wood);
    ln(g, [[-52, -78], [20, -66], [100, -132]], 10, '#C2402F'); ln(g, [[100, -132], [122, -36]], 10, '#C2402F'); ln(g, [[92, -150], [112, -148]], 9, '#2B3134'); box(g, -44, -112, 44, 13, 6, '#2B3134'); ln(g, [[-22, -100], [-10, -62]], 9, '#C2402F');
    for (const x of [-145, 122]) { ell(g, x, -36, 38, 38, '#2B3134'); ell(g, x, -36, 28, 28, '#D9DED8'); for (let k = 0; k < 4; k++) ln(g, [[x + Math.cos(wr + k * .785) * 27, -36 + Math.sin(wr + k * .785) * 27], [x - Math.cos(wr + k * .785) * 27, -36 - Math.sin(wr + k * .785) * 27]], 3, '#7E8B8E'); }
    const pd = wr * 1.2; person(g, 'aj', -22, 0, .92, 1, { noshadow: 1, hy: -128, lean: .24, hx: 0, fA: [36 + Math.cos(pd) * 17, -46 + Math.sin(pd) * 17], fB: [36 - Math.cos(pd) * 17, -46 - Math.sin(pd) * 17], hA: [122, -158], hB: [128, -160], eyes: 'smile', mouth: 'smile', head: -.1 });
  });
  ctx.restore(); light(ctx, '#EDE6DC', [[W * .7, 100, 1300, '#FFEBC4', .4]], 1);
}
const CARDS = [['每店每周盘点用时', '3 小时', '40 分钟'], ['库存差异率', '6.2%', '1.4%'], ['报损率', '8.6%', '5.1%']];
function shotJ(ctx, t, d, fl) { // 店员用挑杆把吊牌一张张翻到「上线后」
  const bg = cached('J', g => { room(g); if (LAND) shelf(g, 20, FL - 14, 1880, 11, 3, 150, 82); else shelf(g, 20, FL - 14, 1040, 6, 3, 150, 82); }), cw = LAND ? 592 : 880, ch = LAND ? 222 : 225;
  const cp = i => LAND ? [W / 2 + (i - 1) * 620, 280] : [500, 385 + i * 250];
  ctx.drawImage(bg, 0, 0); ctx.fillStyle = 'rgba(255,238,200,.22)'; ctx.fillRect(0, 0, W, FL);
  CARDS.forEach(([a, b, c], i) => {
    const [x, y] = cp(i), en = eOutBack(inv(.12 + i * .14, .7 + i * .14, t), 1.2), p = eInOutCubic(inv(fl[i], fl[i] + .42, t)), sw = Math.sin((t - fl[i] - .3) * 9) * .05 * Math.exp(-Math.max(0, t - fl[i] - .3) * 2.2) * (t > fl[i] + .3 ? 1 : 0) + Math.sin(t * 1.5 + i) * .006, top = y - ch / 2;
    ctx.save(); ctx.translate(x, lerp(-400, top, en)); ctx.rotate(sw); for (const o of [-cw * .36, cw * .36]) ln(ctx, [[o, LAND ? -90 : -30], [o, 6]], 5, '#6E5A44');
    ctx.translate(0, ch / 2); const sy = Math.abs(Math.cos(p * Math.PI)), aft = p > .5; ctx.scale(1, Math.max(.03, sy)); box(ctx, -cw / 2 + 7, -ch / 2 + 11, cw, ch, 18, 'rgba(40,25,10,.3)'); box(ctx, -cw / 2, -ch / 2, cw, ch, 18, aft ? '#FFF9E8' : '#D5D3C8'); box(ctx, -cw / 2, -ch / 2, cw, 72, 18, aft ? C.green : '#6E7C7C'); ctx.fillStyle = aft ? C.green : '#6E7C7C'; ctx.fillRect(-cw / 2, -ch / 2 + 50, cw, 22); txt(ctx, a, 0, -ch / 2 + 37, 46, '#fff', 'center', 700);
    const my = 36; if (!aft) txt(ctx, b, 0, my, 92, '#4A5557'); else { txt(ctx, b, -cw / 2 + (LAND ? 104 : 200), my + 6, LAND ? 52 : 58, '#8A8878', 'center', 700); txt(ctx, '→', LAND ? -78 : -90, my + 4, 54, '#8A8878', 'center', 700); txt(ctx, c, LAND ? 118 : 160, my, LAND ? 88 : 108, C.red); }
    ctx.restore();
  });
  const hd = eOutCubic(inv(0, .45, t)); at(ctx, W / 2, lerp(-120, LAND ? 92 : 200, hd), 1, g => { const w = LAND ? 1130 : 960; box(g, -w / 2, -42, w, 84, 14, C.dgreen); txt(g, '上线前 3 个月平均 → 上线后 3 个月平均', 0, 1, LAND ? 50 : 46, '#FFF0C4', 'center', 700); });
  const k = LAND ? 1.62 : 1.72;
  // 理货、挑菜的人
  const cx = LAND ? 1740 : 640; person(ctx, 'lz', LAND ? 185 : 165, FL + 14, k * .94, LAND ? -1 : -1, { back: 0, hA: [62, -150 - 40 * Math.abs(Math.sin(t * 1.6))], hB: [56, -140 - 40 * Math.abs(Math.sin(t * 1.6))], hold: g => at(g, 14, 10, .62, leafy), eyes: 'smile', mouth: 'smile' });
  person(ctx, 'c1', cx, FL + 20, k * .92, -1, { hA: [62, -170 + Math.sin(t * 2.2) * 14], hB: [28, -96], holdFar: basket, hold: g => at(g, 6, 8, .5, tofu), eyes: 'smile', mouth: 'smile', head: .1 });
  person(ctx, 'c2', cx - (LAND ? 235 : 235), FL + 8, k * .96, 1, { hA: [48, -200 + Math.sin(t * 3) * 10], hB: [26, -100], eyes: 'smile', mouth: Math.sin(t * 12) > 0 ? 'smile' : 'flat', head: Math.sin(t * 2.4) * .05 });
  // 拿挑杆的店员
  const near = i => cp(i)[0], X = LAND ? keyAt([[0, near(0) + 130], [fl[0] + .4, near(0) + 130], [fl[1] - .2, near(1) - 60], [fl[1] + .5, near(1) - 60], [fl[2] - .3, near(2) - 360], [d, near(2) - 360]], t) : 880, mv = LAND && ((t > fl[0] + .4 && t < fl[1] - .2) || (t > fl[1] + .5 && t < fl[2] - .3));
  const i = fl.findIndex(v => t < v + .35), n = i < 0 ? 2 : i, [ax, ay] = cp(n), hit = i < 0 ? 0 : Math.max(0, 1 - Math.abs(t - fl[n]) / .4), tipX = LAND ? X + 90 + (n === 2 ? 110 * inv(fl[1] + .5, fl[2] - .3, t) : 0) : lerp(1010, 950, hit), tipY = LAND ? lerp(450, ay + ch / 2 + 6, eOutCubic(hit)) : keyAt([[0, cp(0)[1] + 60], [fl[0] + .3, cp(0)[1] + 60], [fl[1] - .15, cp(1)[1] + 60], [fl[1] + .5, cp(1)[1] + 60], [fl[2] - .4, cp(2)[1] + 60]], t), py = FL + 60, hx = X + 44 * k * 1.1, hy = py - 200 * k;
  { ln(ctx, [[hx - (tipX - hx) * .3, hy + (hy - tipY) * .3], [hx, hy], [tipX, tipY]], 10, '#8A5A34'); ell(ctx, tipX, tipY, 11, 11, C.red); }
  person(ctx, 'xm', X, py, k * 1.1, 1, { ...(mv ? walk(t * 1.7) : {}), hA: [42, -190 - hit * 12], hB: [44, -158], head: -.2, eyes: 'smile', mouth: 'smile', sway: Math.sin(t * 5) * 4 });
  light(ctx, '#E9E0D4', [[W / 2, 200, 1400, '#FFE9BE', .4]], 1);
}
function shotK(ctx, t, d, q0, q1) { // 运营负责人：以前守着电话，现在关灯下班
  const now = smooth(q1 - .3, q1 + .1, t), ring = t > q0 - .2 && t < q1 - .35, sh = ring ? Math.sin(t * 75) * 4 * (Math.sin(t * 7) > -.3 ? 1 : 0) : 0, k = LAND ? 2.1 : 2.45, dy = LAND ? 640 : 1200, DX = LAND ? 1130 : 640, go = inv(q1 + .75, d + .5, t);
  const bg = cached('K', g => { g.fillStyle = '#DCCFB6'; g.fillRect(-60, -60, W + 120, H + 120); const X = LAND ? 760 : 420, Y = LAND ? 90 : 420, w = LAND ? 760 : 560, h = LAND ? 400 : 480; box(g, X - 18, Y - 18, w + 36, h + 36, 6, '#7C5A3E'); g.save(); g.beginPath(); g.rect(X, Y, w, h); g.clip(); g.fillStyle = '#2F4666'; g.fillRect(X, Y, w, h); for (let i = 0; i < 8; i++) { const bh = h * (.3 + hash1(i + 3) * .45); g.fillStyle = i % 2 ? '#22344F' : '#283C58'; g.fillRect(X + i * w / 8, Y + h - bh, w / 8, bh); for (let r = 0; r < 4; r++) if (hash2(i, r) > .4) box(g, X + i * w / 8 + 24, Y + h - bh + 24 + r * 50, 26, 26, 2, '#FFCF75'); } g.restore(); g.fillStyle = '#7C5A3E'; g.fillRect(X + w / 2 - 7, Y, 14, h); floor(g, '#B9A789'); box(g, LAND ? 60 : 60, FL - (LAND ? 700 : 900), LAND ? 270 : 260, LAND ? 700 : 900, 4, '#8D6B4B'); ell(g, LAND ? 292 : 285, FL - 330, 14, 14, C.amber); });
  cam(ctx, 1.03 - now * .02 + (1 - now) * t * .01, W / 2, FL * .7, () => {
    ctx.drawImage(bg, 0, 0); clock(ctx, LAND ? 520 : 780, LAND ? 160 : 275, LAND ? 96 : 116, now > .5 ? 9.72 + (t - q1) * .03 : 11.4 + t * .05);
    const X = lerp(LAND ? 840 : 345, LAND ? 420 : 190, eInOutCubic(go)), wk = go > 0 && go < 1 ? walk(t * 1.5) : {};
    if (now < .5) { person(ctx, 'yl', LAND ? 850 : 330, FL + 20, k, 1, { hA: [28, -236 + Math.sin(t * 18) * 2], hB: [38, -228 - Math.sin(t * 16) * 2], hy: -112, lean: .1, head: .16, eyes: 'open', brow: 1.4, mouth: 'sad', nod: sh * .3 }); }
    else person(ctx, 'yl', X, FL + 20, k, go > 0 ? -1 : 1, { ...wk, hA: go > 0 ? [18, -110] : [lerp(28, 78, inv(q1, q1 + .4, t)), lerp(-190, -165, inv(q1, q1 + .4, t))], hB: go > 0 ? [36, -112] : [30, -112], eyes: 'smile', mouth: 'smile', hold: go > 0 ? g => { ln(g, [[-14, 26], [0, 0], [14, 26]], 5, '#6B3B28'); box(g, -34, 24, 68, 52, 9, '#9A5A38'); box(g, -34, 24, 68, 18, 9, '#7C4329'); } : null });
    // 桌子、台灯、电话
    ctx.fillStyle = '#8A5A34'; ctx.fillRect(DX - 160 - (LAND ? 0 : 40), dy, LAND ? 820 : 640, 30); ctx.fillStyle = '#6E4629'; ctx.fillRect(DX - 130 - (LAND ? 0 : 40), dy + 30, 26, FL - dy); ctx.fillRect(DX + (LAND ? 560 : 380), dy + 30, 26, FL - dy); box(ctx, DX + 190, dy + 30, 200, FL - dy - 60, 4, '#7A5030');
    at(ctx, DX + 20 + sh, dy, LAND ? 1.25 : 1.3, g => { poly(g, [[-70, 0], [70, 0], [52, -56], [-52, -56]], '#C2402F'); ell(g, 0, -27, 20, 20, '#FFF4DE'); at(g, 0, -62 - (ring ? Math.abs(sh) * 2 : 0), 1, () => { ln(g, [[-56, 0], [56, 0]], 18, '#8F2A1E'); ell(g, -58, 6, 19, 15, '#8F2A1E'); ell(g, 58, 6, 19, 15, '#8F2A1E'); }, ring ? sh * .02 : 0); });
    if (ring) for (let i = 0; i < 3; i++) { const p = (t * 2.2 + i / 3) % 1; ctx.beginPath(); ctx.arc(DX + 20, dy - 60, 90 + p * 120, -2.5, -.64); ctx.lineWidth = 9 * (1 - p); ctx.strokeStyle = `rgba(255,120,90,${1 - p})`; ctx.stroke(); }
    const lx = DX + (LAND ? 430 : 300), off = go > .02; ln(ctx, [[lx, dy], [lx + 16, dy - 130], [lx - 60, dy - 220]], 11, '#39514C'); poly(ctx, [[lx - 40, dy - 256], [lx - 20, dy - 206], [lx - 130, dy - 164], [lx - 118, dy - 218]], C.dgreen); ell(ctx, lx, dy - 3, 48, 9, '#39514C'); if (!off) ell(ctx, lx - 78, dy - 184, 40, 11, '#FFF1C2', -.36);
  });
  const lo = go > .02 ? 0 : 1; light(ctx, now > .5 ? '#70688A' : '#424C7C', [[DX + (LAND ? 340 : 200), dy - 100, 700, '#FFD795', (now > .5 ? .8 : .55) * lo], [LAND ? 380 : 250, 560, 700, '#FFD795', now * .65], [DX, dy, 420, '#FF8A6A', ring ? .3 + .2 * Math.sin(t * 14) : 0]], .92);
  if (LAND) { const p = eOutCubic(inv(.1, .5, t)); ctx.save(); ctx.globalAlpha = p; ctx.fillStyle = C.amber; ctx.fillRect(1590, 200, 8, 126 * p); txt(ctx, '禾里生鲜', 1622, 230, 46, C.cream, 'left', 700); txt(ctx, '运营负责人', 1622, 296, 46, C.cream, 'left', 700); ctx.restore(); }
}
function shotL(ctx, t, d) { // 十二家店一家家关灯，人走回家
  const order = shuffle([...Array(12).keys()], 5), off = n => 1 - smooth(0, .3, t - .15 - order.indexOf(n) * .125); off.home = 1; const z = 1 + .012 * t; ctx.save(); ctx.translate(W / 2, H * .43); ctx.scale(z, z); ctx.translate(-W / 2, -H * .43); town(ctx, t + 3, off);
  TOWN.forEach((s, n) => { const st = .2 + order.indexOf(n) * .125, w = t - st; if (w < 0) return; const f = n % 2 ? 1 : -1, cs = ['aj', 'lz', 'xm', 'wb', 'yy']; for (let j = 0; j < 2; j++) person(ctx, cs[(n + j) % 5], s.x + 80 + f * (w * 62 + j * 44), s.y + 26 + j * 5, .36, f, { ...walk(w * 1.6 + j * .4), eyes: 'smile', mouth: 'smile', nocap: 1 }); }); ctx.restore();
  // 产品名
  const p = eOutCubic(inv(1.3, 1.8, t)); if (p > 0) { ctx.save(); ctx.globalAlpha = p; const y = LAND ? H * .43 : H * .432, w = LAND ? 720 : 760, h = LAND ? 176 : 190; at(ctx, W / 2, y + (1 - p) * 40, 1, g => { box(g, -w / 2, -h / 2 + 8, w, h, 30, 'rgba(8,16,24,.45)'); box(g, -w / 2, -h / 2, w, h, 30, C.cream); at(g, -w / 2 + 104, 0, 1.55, q => check(q, 1)); txt(g, '库小满盘点', -w / 2 + 182, 2, LAND ? 98 : 104, C.dgreen, 'left'); }); ctx.restore(); }
}
// ---------- 字幕：压在画面下方的地面上 ----------
function subs(ctx, L, t) {
  const g0 = ctx.createLinearGradient(0, FL + 20, 0, FL + (LAND ? 84 : 95)); g0.addColorStop(0, 'rgba(16,32,37,0)'); g0.addColorStop(1, 'rgb(16,32,37)'); ctx.fillStyle = g0; ctx.fillRect(0, FL + 20, W, H - FL);
  const i = t < 1 ? 0 : L.findIndex((l, n) => t >= l.t0 - .08 && t < (L[n + 1] ? L[n + 1].t0 - .08 : 99)); if (i < 0) return; let rows = [L[i].text], quote = 0;
  if (i === 14 || i === 15) { rows = [L[14].text, L[15].text]; quote = 1; }
  const size = LAND ? 56 : quote ? 54 : 62, p = i === 15 || i === 0 ? 1 : eOutCubic(inv(-.08, .12, t - L[i].t0)); ctx.save(); ctx.globalAlpha = p;
  const seg = s => s.split(/[{}]/).map((x, k) => [x, k % 2]).filter(x => x[0]); ctx.font = `900 ${size}px 'Noto Sans SC'`; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  let lines = []; for (const [ri, r] of rows.entries()) { const plain = r.replace(/[{}]/g, ''); if (ctx.measureText(plain).width <= W * .9) lines.push([r, ri]); else { // 在标点处断成两行
    const half = plain.length / 2; let best = -1, bd = 99; [...r].forEach((c, k) => { if (k < r.length - 1 && '，：'.includes(c)) { const v = Math.abs(r.slice(0, k + 1).replace(/[{}]/g, '').length - half); if (v < bd) bd = v, best = k; } }); if (best < 0) best = r.indexOf('挑') - 1; lines.push([r.slice(0, best + 1), ri], [r.slice(best + 1).trim(), ri]); } }
  const lh = size * 1.36, y0 = (quote && !LAND ? CAPY - 36 : CAPY + (quote ? 6 : 0)) - (lines.length - 1) * lh / 2;
  lines.forEach(([l, ri], k) => { const S = seg(l), tw = S.reduce((a, [x]) => a + ctx.measureText(x).width, 0); let x = (W - tw) / 2; const dim = quote && ri === 1 && i === 14 ? 0 : quote && ri === 0 && i === 15 ? .6 : 1; ctx.globalAlpha = p * dim; for (const [s, h] of S) { ctx.fillStyle = h ? C.amber : C.cream; ctx.fillText(s, x, y0 + k * lh); x += ctx.measureText(s).width; } });
  if (quote && !LAND) { ctx.globalAlpha = 1; txt(ctx, '—— 禾里生鲜 运营负责人', W / 2, y0 + (lines.length - 1) * lh + size * 1.22, 42, '#B9D3C2', 'center', 700); }
  ctx.restore();
}
scene({
  id: 'T-063', name: '社区生鲜店的周一晚上', dur: 43.1, still: 19.2, fonts: ["900 40px 'Noto Sans SC'", "700 40px 'Noto Sans SC'"],
  text: '禾里生鲜营业中已打烊周一叶菜豆制品库小满盘点今天先盘60种小白菜老豆腐菠菜豆腐干快到期提醒今日打折上线前后个月平均→每店用时小时分钟库存差异率报损%0123456789.·!“”——运营负责人以晚上最怕接到店里的电话，现在十点我就能下班。，？：关了门还走不五抄纸录进表格家都是这样临没知道第二早才发只扔不再全系统挑出容易坏员开扫码些自动醒长当或者调去别们几',
  async init() { const A = await loadAssets(), v = A.items[0], L = v.lines.map(l => ({ text: l.text, t0: l.t0 + v.at, t1: l.t1 + v.at })); const c = i => L[i].t0 - .1; return { L, cuts: [0, c(1), c(2) - .15, c(3), c(4), c(6), c(8), c(9), L[10].t0 + .98, c(11), c(13), c(16), 43.1] }; },
  draw(ctx, t, s, f) {
    const q = s.cuts, L = s.L; let i = 0; while (i < 11 && t >= q[i + 1]) i++; const lt = t - q[i], d = q[i + 1] - q[i], r = n => L[n].t0 - q[i];
    ctx.save(); [() => shotA(ctx, lt), () => shotB(ctx, lt, d), () => shotC(ctx, lt, d), () => shotD(ctx, lt, d), () => shotE(ctx, lt, d, r(5)), () => shotF(ctx, lt, d, r(7)), () => shotG(ctx, lt, d), () => shotH(ctx, lt, d, r(10)), () => shotI(ctx, lt, d), () => shotJ(ctx, lt, d, [r(11) + 2.75, r(11) + 3.55, r(12) + 1.9]), () => shotK(ctx, lt, d, r(14), r(15)), () => shotL(ctx, lt, d)][i](); ctx.restore();
    subs(ctx, L, t); grain(ctx, 0, .12);
  }
});
})();
