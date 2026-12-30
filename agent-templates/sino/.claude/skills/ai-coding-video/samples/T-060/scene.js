// 全片用 Canvas 2D 画一架书：书脊拼出名字、书脊当换场的幕布；会员群、打卡的人、会员分类、复购率都按简历里的真实数量一个一个画出来，时刻跟着旁白走
const C = { green: '#0F4A3C', deep: '#0A382E', ink: '#10231E', light: '#E8F0EC', white: '#FFFFFF', yellow: '#FFC83D', red: '#F2583E', pink: '#F9C6CF', sky: '#BFE0F2', blue: '#3E6FD9', navy: '#1B2550', mint: '#58B893', dim: '#46538F' };
const CLS = [C.red, C.blue, C.mint, '#E9A400', '#A05BC8'];
const F = "'Noto Sans SC'", NUM = "'Bebas Neue'", MONO = "'JetBrains Mono','Noto Sans SC'";
const P = (a, b) => LAND ? a : b;
const pop = (t, t0, d = .4) => t <= t0 ? 0 : eOutBack(inv(t0, t0 + d, t));
const ease = (t, t0, d = .5) => eOutCubic(inv(t0, t0 + d, t));
const bump = (t, t0, d = .35) => { const p = inv(t0, t0 + d, t); return p > 0 && p < 1 ? Math.sin(p * Math.PI) : 0; };

// 换场时刻
const T = { shop: 3.75, group: 7.1, card: 12.55, five: 19.3, buy: 24.15, tool: 27.7, why: 31.95, end: 37.6 };

// 字幕：起点按旁白的逐字时间
const SUB = [
  [.25, 1.95, '你好，我是许一禾'], [1.95, 3.75, '想应聘用户运营'],
  [4.2, 5.1, '过去三年'], [5.1, 7.15, '我在木格书店做会员运营'], [7.25, 8.8, '负责会员群的日常'],
  [8.95, 11.05, '群从 12 个做到 86 个'], [11.15, 12.65, '覆盖 1.9 万人'],
  [12.8, 15.3, '我策划过「21 天读完一本书」打卡'], [15.4, 17.05, '1,240 人报名'], [17.2, 19.3, '769 人坚持到了最后'],
  [19.8, 21.0, '我还按购买记录'], [21.05, 22.6, '把会员分成 5 类'], [22.7, 24.2, '分别发不同的书单'],
  [24.35, 25.55, '会员半年复购率'], [25.6, 27.75, '从 18% 提高到 31%'],
  [27.95, 29.1, '平时整理会员数据'], [29.1, 32.0, 'Excel 和 SQL 基础查询，我都能用'],
  [32.2, 33.85, '我相信，用户留下来'], [33.9, 35.3, '不是因为群里消息多'], [35.4, 37.55, '而是因为每次来都有收获'],
  [37.75, 38.75, '我的邮箱在这里'], [38.85, 42.4, '期待和你聊聊'],
];

function txt(g, s, x, y, size, o = {}) {
  g.save(); g.globalAlpha *= o.a ?? 1; g.font = `${o.w || 700} ${size}px ${o.f || F}`; g.textAlign = o.al || 'left'; g.textBaseline = 'middle';
  g.fillStyle = o.c || C.ink; g.fillText(s, x, y); const w = g.measureText(s).width; g.restore(); return w;
}
function tw(g, s, size, w = 700, f = F) { g.save(); g.font = `${w} ${size}px ${f}`; const v = g.measureText(s).width; g.restore(); return v; }
// 从下往上推出来的一行字
function rise(g, s, x, y, size, t, t0, o = {}) {
  const p = eOutExpo(inv(t0, t0 + .5, t)); if (p <= 0) return;
  const w = tw(g, s, size, o.w || 700, o.f || F), x0 = o.al === 'center' ? x - w / 2 : x;
  g.save(); g.beginPath(); g.rect(x0 - 20, y - size * .7, w + 40, size * 1.4); g.clip(); txt(g, s, x, y + (1 - p) * size * 1.3, size, o); g.restore();
}
function box(g, x, y, w, h, r, c) { g.fillStyle = c; rr(g, x, y, w, h, r); g.fill(); }
function disc(g, x, y, r, c) { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
function pill(g, s, x, y, size, bg, fg, p = 1) {
  if (p <= 0) return; const w = tw(g, s, size, 900) + size * 1.1, h = size * 1.6;
  g.save(); g.translate(x + w / 2, y); g.scale(p, p); box(g, -w / 2, -h / 2, w, h, h * .24, bg); txt(g, s, 0, size * .02, size, { c: fg, w: 900, al: 'center' }); g.restore(); return w;
}
// 一本立着的书，(x, y) 是书脊左下角
function spine(g, x, y, w, h, c, o = {}) {
  g.save(); g.translate(x + w / 2, y); g.rotate(o.rot || 0); g.translate(-w / 2, 0);
  box(g, 0, -h, w, h, Math.min(10, w * .12), c);
  g.fillStyle = 'rgba(0,0,0,.13)'; g.fillRect(w * .84, -h + 4, w * .16, h - 4);
  g.fillStyle = o.band || 'rgba(255,255,255,.55)';
  if (o.style !== 9) { const b = Math.max(3, h * .018); g.fillRect(0, -h * .92, w * .84, b); g.fillRect(0, -h * .1, w * .84, b); if (o.style % 3 === 1) g.fillRect(0, -h * .88, w * .84, b); }
  if (o.style !== 9 && o.style % 3 === 0) disc(g, w * .42, -h * .5, w * .16, o.band || 'rgba(255,255,255,.55)');
  if (o.style % 3 === 2) { rr(g, w * .24, -h * .72, w * .36, h * .3, 4); g.fill(); }
  if (o.ch) txt(g, o.ch, w * .43, -h * .5, w * .7, { c: o.cc || C.white, w: 900, al: 'center' });
  g.restore();
}
function person(g, x, y, s, c) { disc(g, x, y - s * .38, s * .27, c); g.fillStyle = c; g.beginPath(); g.arc(x, y + s * .42, s * .44, Math.PI, 0); g.closePath(); g.fill(); }
function bubble(g, x, y, w, h, c, dot, t, k) {
  box(g, x - w / 2, y - h / 2, w, h, h * .28, c); g.beginPath(); g.moveTo(x - w * .3, y + h * .4); g.lineTo(x - w * .36, y + h * .7); g.lineTo(x - w * .02, y + h * .45); g.fill();
  for (let i = -1; i < 2; i++) disc(g, x + i * w * .22, y - Math.max(0, Math.sin(t * 7 - i * -.9 + k)) * h * .1, h * .1, dot);
}
function tickMark(g, x, y, s, c, p = 1) { g.strokeStyle = c; g.lineWidth = s * .2; g.lineCap = 'round'; g.lineJoin = 'round'; drawPartial(g, [[x - s * .42, y], [x - s * .1, y + s * .32], [x + s * .46, y - s * .34]], p); }

// ---------- 1 名字：三本书脊 ----------
const NAME = [['许', C.red], ['一', C.yellow], ['禾', C.sky]];
function shelfRow(g, t, base, x0, x1, hmin, hmax, seed, t0) {
  const R = mulberry32(seed); let x = x0, i = 0;
  while (x < x1 - 20) {
    const w = Math.min(34 + R() * 46, x1 - x), h = lerp(hmin, hmax, R()), c = ['#1D6B57', '#2B8069', '#175A49', '#3A927A'][i % 4];
    const p = pop(t, t0 + i * .035, .45), hop = bump(t, t0 + .9 + i * .09, .5) * 14;
    if (p > 0) spine(g, x + 2, base + (1 - p) * h * 1.05 - hop, w - 4, h, c, { style: i, band: 'rgba(255,255,255,.2)' });
    x += w; i++;
  }
}
function board(g, base) { g.fillStyle = C.deep; g.fillRect(0, base, W, H - base); g.fillStyle = '#2B8069'; g.fillRect(0, base, W, 14); }
function nameBooks(g, t, x, base, w, h, says, t0) {
  NAME.forEach(([ch, c], i) => {
    const p = eOutBack(inv(0, .55, t - t0 + .22 - i * .09)), hop = bump(t, says[i], .3) * 46, sway = Math.sin(t * 1.7 + i) * .006;
    const hh = h * [1, .9, .96][i];
    g.save(); g.beginPath(); g.rect(0, 0, W, base); g.clip();
    spine(g, x + i * (w + 8), base + (1 - p) * hh * 1.05 - hop, w, hh, c, { ch, cc: i === 0 ? C.white : C.ink, style: 9, rot: sway });
    g.fillStyle = i === 0 ? 'rgba(255,255,255,.7)' : 'rgba(16,35,30,.55)'; const yy = base + (1 - p) * hh * 1.05 - hop;
    for (const k of [.9, .87, .13, .1]) g.fillRect(x + i * (w + 8), yy - hh * k, w * .84, 7);
    g.restore();
  });
}
function sName(g, t) {
  g.fillStyle = C.green; g.fillRect(0, 0, W, H);
  const base = P(870, 1560), bw = P(236, 262), bh = P(730, 800), x = P(170, 139);
  g.save(); g.beginPath(); g.rect(0, 0, W, base); g.clip();
  shelfRow(g, t, base, P(-20, -30), x - 6, P(330, 330), P(560, 560), 3, 0); shelfRow(g, t, base, x + 3 * (bw + 8) + 4, W + 30, P(150, 330), P(280, 560), 8, .05);
  g.restore();
  nameBooks(g, t, x, base, bw, bh, [1.36, 1.47, 1.63], 0); board(g, base);
  const tx = P(1010, 146), ty = P(250, 255);
  txt(g, '应聘', tx, ty, P(92, 92), { c: C.yellow, w: 900 });
  const s = P(196, 196); txt(g, '用户运营', tx - 8, ty + P(180, 175), s, { c: C.white, w: 900 });
  const p = eOutCubic(inv(2.55, 3.05, t)); if (p > 0) box(g, tx, ty + P(302, 297), P(780, 780) * p, 18, 9, C.red);
}
// ---------- 2 木格书店：9 家门店 ----------
function shop(g, x, y, s, i, t) {   // (x, y) 底边中点
  g.save(); g.translate(x, y); g.scale(s, s);
  box(g, -120, -210, 240, 210, 10, C.white); g.fillStyle = C.green; g.fillRect(-120, -210, 240, 46);
  // 招牌上的木格
  g.strokeStyle = C.yellow; g.lineWidth = 5; for (let k = -2; k <= 2; k++) g.strokeRect(k * 30 - 12, -199, 24, 24);
  for (let k = 0; k < 6; k++) { g.fillStyle = k % 2 ? C.white : C.red; g.beginPath(); g.moveTo(-126 + k * 42, -164); g.lineTo(-126 + k * 42 + 42, -164); g.lineTo(-126 + k * 42 + 42, -128); g.arc(-126 + k * 42 + 21, -128, 21, 0, Math.PI); g.fill(); }
  box(g, -106, -98, 126, 78, 4, C.sky); const R = mulberry32(i + 5); let bx = -102; let n = 0; while (bx < 6) { const w = 9 + R() * 8, h = 34 + R() * 30; g.fillStyle = [C.red, C.blue, C.green, C.yellow][(n++ + i) % 4]; g.fillRect(bx, -20 - h, w, h); bx += w + 2; }
  g.strokeStyle = C.green; g.lineWidth = 5; g.strokeRect(-106, -98, 126, 78); g.beginPath(); g.moveTo(-43, -98); g.lineTo(-43, -20); g.stroke();
  box(g, 40, -98, 62, 98, 4, C.green); disc(g, 90, -46, 5, C.yellow);
  g.restore();
}
function sShop(g, t) {
  const l = t - T.shop; g.fillStyle = C.yellow; g.fillRect(0, 0, W, H);
  const cx = P(1070, 215), dx = P(320, 325), y0 = P(300, 1000), dy = P(284, 315), s = P(1.13, 1.2);
  for (let r = 0; r < 3; r++) { const yb = y0 + r * dy; g.fillStyle = 'rgba(16,35,30,.14)'; const w = eOutCubic(inv(-.2, .6, l - r * .1)); g.fillRect(P(890, 50), yb, P(1000, 980) * w, 10); }
  for (let i = 0; i < 9; i++) { const p = pop(l, -.12 + i * .085, .4); if (p <= 0) continue; const x = cx + i % 3 * dx, y = y0 + (i / 3 | 0) * dy; const j = bump(t, 5.45 + i * .07, .35) * 18; g.save(); g.translate(x, y - j); g.scale(1, p); shop(g, 0, 0, s, i, t); g.restore(); }
  const x = P(120, 90), y = P(270, 240);
  rise(g, '木格书店', x - 6, y, P(172, 196), l, 0, { w: 900 });
  pill(g, '会员运营', x, y + P(190, 188), P(84, 84), C.green, C.white, pop(t, 6.1, .4) || .0001);
  rise(g, '2023.07 – 2026.11', x, y + P(350, 336), P(58, 54), l, .2, { w: 700 });
  rise(g, '连锁书店，9 家门店', x, y + P(440, P(0, 416)), P(58, 54), l, .32, { w: 700 });
}
// ---------- 3 会员群：12 → 86 ----------
const gN = t => t < 9.75 ? 12 : Math.round(lerp(12, 86, eInOutCubic(inv(9.75, 10.7, t))));
function sGroup(g, t, s) {
  g.fillStyle = C.light; g.fillRect(0, 0, W, H);
  const l = t - T.group, n = gN(t), m = eInOutCubic(inv(9.4, 9.8, t));
  const col = P(11, 9), ax = P(840, 78), ay = P(76, 735), cw = P(90, 103), ch = P(103, 93);
  const bc = P(4, 3), bw = P(248, 306), bh = P(272, 232);
  for (let i = 85; i >= 0; i--) {
    const sx = ax + (i % col + .5) * cw, sy = ay + ((i / col | 0) + .5) * ch;
    let x = sx, y = sy, k = 1, p;
    if (i < 12) { x = lerp(ax + (i % bc + .5) * bw, sx, m); y = lerp(ay + ((i / bc | 0) + .5) * bh, sy, m); k = lerp(2.5, 1, m); p = pop(l, -.1 + i * .04, .4); }
    else { p = i < n ? pop(t, 9.75 + .95 * invN(i), .3) : 0; }
    if (p <= 0) continue;
    const wave = bump(t, 11.2 + (i % col + (i / col | 0)) * .035, .4), hit = i < 12 ? bump(t, 9.38, .3) * .12 : 0;
    g.save(); g.translate(x, y - wave * 14); g.scale(p * k * (1 + hit), p * k * (1 + hit)); bubble(g, 0, -5, 76, 60, i < 12 ? C.green : [C.mint, C.yellow, C.red, C.blue, '#7CC5E8'][(i * 7 + (i / col | 0)) % 5], i < 12 ? C.yellow : C.white, t, i); g.restore();
  }
  const x = P(110, 90), y = P(175, 225);
  rise(g, '会员群', x, y, P(84, 84), l, 0, { w: 900 });
  const nx = x, ny = y + P(230, 210), sz = P(300, 280), k = 1 + bump(t, 10.65, .3) * .06;
  g.save(); g.translate(nx, ny + 20); g.scale(k, k); const nw = txt(g, String(n), 0, 0, sz, { f: NUM, w: 400, c: n > 12 ? C.red : C.green }); txt(g, '个', nw + 26, sz * .2, P(92, 92), { w: 900 }); g.restore();
  rise(g, '三年里，从 12 个做到 86 个', x, P(610, 655), P(50, 50), t, 10.6, { w: 700 });
  if (t > 11.1) { if (LAND) { rise(g, '覆盖', x, 755, 64, t, 11.15, { w: 900 }); rise(g, '1.9 万人', x + 160, 750, 116, t, 11.45, { w: 900, c: C.green }); } else { rise(g, '覆盖', 640, 330, 64, t, 11.15, { w: 900 }); rise(g, '1.9 万人', 636, 440, 96, t, 11.45, { w: 900, c: C.green }); } }
}
function invN(i) { const v = (i + 1 - 12) / 74; return v < .5 ? Math.cbrt(v / 4) : 1 - Math.cbrt((1 - v) / 4); }  // 第 i 个群出现的进度（eInOutCubic 的反函数）
// ---------- 4 打卡：21 天、1240 人、769 人 ----------
function initDots() {
  const idx = shuffle([...Array(1240).keys()], 21), lit = new Uint8Array(1240); for (let i = 0; i < 769; i++) lit[idx[i]] = 1;
  const cols = P(62, 31), rows = P(20, 40), a = []; let L = 0, D = 769;
  const cell = P(k => [k / rows | 0, k % rows], k => [k % cols, k / cols | 0]);   // 横屏一列列排，竖屏一行行排
  for (let i = 0; i < 1240; i++) a.push({ a: cell(i), b: cell(lit[i] ? L++ : D++), lit: lit[i], r: hash1(i + 9) });
  return a;
}
function sCard(g, t, s) {
  g.fillStyle = C.navy; g.fillRect(0, 0, W, H);
  const l = t - T.card, z = eInOutCubic(inv(15.05, 15.6, t));
  if (z < 1) {   // 摊开的书，21 格打卡
    g.save(); g.globalAlpha = 1 - inv(.02, .3, z); g.translate(0, -z * 90);
    const bx = P(770, 70), by = P(170, 660), bw = P(1050, 940), bh = P(660, 860), op = eOutCubic(inv(-.2, .4, l));
    const cx = bx + bw / 2; g.save(); g.translate(cx, 0); g.scale(op, 1); g.translate(-cx, 0);
    box(g, bx - 18, by + 18, bw + 36, bh + 14, 18, C.red); box(g, bx, by, bw / 2, bh, 14, C.white); box(g, cx, by, bw / 2, bh, 14, '#F4F6FB');
    g.fillStyle = 'rgba(27,37,80,.16)'; g.fillRect(cx - 14, by, 28, bh);
    // 21 格：左页 12 天、右页 9 天
    const c = 3, rows = 4, gw = (bw / 2 - 60) / c, gh = (bh - 60) / rows, r = Math.min(gw, gh) * .4;
    for (let i = 0; i < 21; i++) {
      const pg = i < 12 ? 0 : 1, j = pg ? i - 12 : i, x = bx + pg * bw / 2 + 30 + (j % c + .5) * gw, y = by + 30 + ((j / c | 0) + .5) * gh;
      const p = pop(t, 13.35 + i * .066, .25); g.lineWidth = 5; g.strokeStyle = '#C5CCE3'; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke();
      if (p <= 0) txt(g, String(i + 1), x, y + 2, 46, { f: NUM, w: 400, c: '#8C97C0', al: 'center' });
      else { disc(g, x, y, r * p, i === 20 ? C.red : C.yellow); tickMark(g, x, y, r * .95 * p, C.navy); }
    }
    const f = pop(t, 14.5, .4); if (f > 0) { const x = bx + bw * .75, y = by + 30 + 3.5 * gh; pill(g, '读完', x - 78, y, 70, C.red, C.white, f); }
    g.restore();
    const x = P(110, 90), y = P(250, 240);
    rise(g, '我策划的打卡活动', x, y, P(60, 60), l, 0, { c: C.yellow, w: 700 });
    if (LAND) { rise(g, '21 天', x - 4, y + 150, 176, t, 13.45, { c: C.white, w: 900 }); rise(g, '读完', x - 4, y + 330, 130, t, 13.95, { c: C.white, w: 900 }); rise(g, '一本书', x - 4, y + 480, 130, t, 14.2, { c: C.white, w: 900 }); }
    else { rise(g, '21 天', x - 4, y + 140, 160, t, 13.45, { c: C.white, w: 900 }); rise(g, '读完一本书', x - 4, y + 306, 130, t, 13.95, { c: C.white, w: 900 }); }
    g.restore();
  }
  if (z <= 0) return;
  const cols = P(62, 31), rows = P(20, 40), st = P(28, 29), ox = (W - cols * st) / 2 + st / 2, oy = P(330, 480) + st / 2, r0 = P(9.6, 10);
  for (const d of s.dots) {
    const p = pop(t, 15.3 + d.r * .8, .3); if (p <= 0) continue;
    const q = eInOutCubic(inv(18.0 + d.r * .12, 18.75 + d.r * .12, t)), off = d.lit ? 0 : inv(17.15 + d.r * .7, 17.35 + d.r * .7, t);
    const x = ox + lerp(d.a[0], d.b[0], q) * st, y = oy + lerp(d.a[1], d.b[1], q) * st - (d.lit ? bump(t, 18.8 + d.b[P(0, 1)] * .006, .3) * 5 : 0);
    disc(g, x, y, r0 * p * lerp(1, .55, off), off > .5 ? C.dim : C.yellow);
  }
  const n = Math.round(1240 * eOutCubic(inv(15.35, 16.4, t))), y = P(190, 0);
  const a1 = inv(17.2, 17.5, t);
  if (LAND) {
    txt(g, n.toLocaleString('en-US'), 92, y, 176, { f: NUM, w: 400, c: C.white, a: lerp(1, .55, a1) * inv(.4, .75, z) }); txt(g, '人报名', 92 + tw(g, '1,240', 176, 400, NUM) + 24, y + 48, 60, { c: C.white, w: 900, a: lerp(1, .6, a1) * inv(.4, .75, z) });
    if (t > 17.2) { const w = tw(g, '769', 176, 400, NUM); rise(g, '769', 700, y, 176, t, 17.25, { f: NUM, w: 400, c: C.yellow }); rise(g, '人坚持到最后', 700 + w + 24, y + 48, 60, t, 17.4, { c: C.yellow, w: 900 }); }
    pill(g, '完成率 62%', 1400, y + 14, 64, C.red, C.white, pop(t, 18.35, .4));
  } else {
    const a = inv(.4, .75, z);
    txt(g, n.toLocaleString('en-US'), 88, 228, 128, { f: NUM, w: 400, c: C.white, a: lerp(1, .6, a1) * a }); txt(g, '人报名', 88 + tw(g, '1,240', 128, 400, NUM) + 22, 258, 60, { c: C.white, w: 900, a: lerp(1, .65, a1) * a });
    if (t > 17.2) { const w = tw(g, '769', 128, 400, NUM); rise(g, '769', 88, 392, 128, t, 17.25, { f: NUM, w: 400, c: C.yellow }); rise(g, '人坚持到最后', 88 + w + 22, 420, 60, t, 17.4, { c: C.yellow, w: 900 }); }
    pill(g, '完成率 62%', 620, 234, 58, C.red, C.white, pop(t, 18.35, .4));
  }
}
// ---------- 5 分成 5 类，分别发书单 ----------
function sFive(g, t, s) {
  g.fillStyle = C.light; g.fillRect(0, 0, W, H);
  const l = t - T.five, x0 = P(110, 90), y0 = P(150, 220);
  if (LAND) { rise(g, '按购买记录，把会员分成 5 类', x0, y0, 88, l, 0, { w: 900 }); }
  else { rise(g, '按购买记录', x0, y0, 96, l, 0, { w: 900 }); rise(g, '把会员分成 5 类', x0, y0 + 126, 96, l, .1, { w: 900 }); }
  const lane = i => P([110 + i * 344, 250, 324, 640], [90, 440 + i * 238, 900, 222]);
  for (let i = 0; i < 5; i++) { const [x, y, w, h] = lane(i), p = eOutCubic(inv(21.45 + i * .07, 21.85 + i * .07, t)); if (p <= 0) continue; g.save(); g.globalAlpha = .17 * p; if (LAND) box(g, x, y + h * (1 - p), w, h * p, 20, CLS[i]); else box(g, x, y, w * p, h, 20, CLS[i]); g.restore(); }
  const pc = P(3, 5), sz = P(82, 88);
  for (const m of s.mem) {
    const [x, y] = lane(m.c), j = m.j, tx = x + (P(56, 66) + j % pc * P(106, 104)), ty = y + (P(62, 62) + (j / pc | 0) * P(108, 100));
    const p = pop(l, -.1 + m.r * .5, .4), q = eInOutCubic(inv(21.3 + m.r * .25, 21.95 + m.r * .25, t)), k = inv(20.05 + m.r * .65, 20.3 + m.r * .65, t);
    if (p <= 0) continue;
    const px = lerp(m.x, tx, q), py = lerp(m.y + Math.sin(t * 2 + m.r * 9) * 6, ty, q) - Math.sin(q * Math.PI) * 60;
    g.save(); g.translate(px, py); const sc = p * lerp(1.12, 1, q); g.scale(sc, sc); person(g, 0, 0, sz, q > .5 ? CLS[m.c] : '#9DB0A8');
    if (k > 0) { g.save(); g.translate(sz * .4, sz * .22); g.rotate(.14); g.scale(eOutBack(k), eOutBack(k)); box(g, -17, -22, 34, 44, 4, CLS[m.c]); g.fillStyle = C.white; g.fillRect(-10, -12, 20, 5); g.fillRect(-10, -3, 14, 5); g.lineWidth = 3; g.strokeStyle = C.white; rr(g, -17, -22, 34, 44, 4); g.stroke(); g.restore(); }
    g.restore();
  }
  for (let i = 0; i < 5; i++) {   // 书单卡
    const [x, y, w, h] = lane(i), p = eOutBack(inv(22.6 + i * .16, 23.0 + i * .16, t)); if (p < .001) continue;
    const cw = P(w - 32, 310), ch = P(270, 190), cx = P(x + 16, x + w - cw - 16), cy = P(y + h - ch - 16, y + 16);
    g.save(); g.translate(P(0, (1 - p) * 760), P((1 - p) * 760, 0)); box(g, cx, cy, cw, ch, 16, C.white); box(g, cx, cy, cw, 74, 16, CLS[i]); g.fillStyle = CLS[i]; g.fillRect(cx, cy + 40, cw, 34); txt(g, `书单 ${i + 1}`, cx + 24, cy + 38, 46, { c: C.white, w: 900 });
    for (let k = 0; k < P(4, 2); k++) { const yy = cy + P(104, 106) + k * P(42, 44), R = hash2(i, k); box(g, cx + 24, yy - 13, 22, 28, 3, CLS[(i + k * 2) % 5]); box(g, cx + 62, yy - 5, (cw - 100) * lerp(.55, 1, R) * ease(t, 22.9 + i * .16 + k * .08, .3), 12, 6, '#CBD8D2'); }
    g.restore();
  }
}
function initMem() {
  const a = [], R = mulberry32(77), n = P(9, 10), tot = n * 5, cols = P(9, 5), ids = shuffle([...Array(tot).keys()], 5);
  for (let i = 0; i < tot; i++) { const k = ids[i], rows = Math.ceil(tot / cols); a.push({ c: i / n | 0, j: i % n, r: R(), x: P(110, 90) + (k % cols + .5 + (R() - .5) * .3) * P(1700 / cols, 900 / cols), y: P(270, 450) + ((k / cols | 0) + .5 + (R() - .5) * .3) * P(620 / rows, 1190 / rows) }); }
  return a;
}
// ---------- 6 复购率 18% → 31%：100 本书里亮起来的 ----------
function sBuy(g, t) {
  g.fillStyle = C.pink; g.fillRect(0, 0, W, H);
  const l = t - T.buy, per = P(50, 25), st = P(34.4, 36), x0 = P(100, 90), bases = P([632, 888], [900, 1132, 1364, 1596]), hh = P(196, 178);
  const v = t < 26.2 ? 18 * eOutCubic(inv(25.4, 26.05, t)) : lerp(18, 31, eInOutCubic(inv(26.3, 27.25, t)));
  bases.forEach((b, r) => { g.fillStyle = C.ink; g.fillRect(0, b, W * eOutCubic(inv(-.2, .4, l - r * .06)), 10); });
  for (let i = 0; i < 100; i++) {
    const r = i / per | 0, p = pop(l, -.12 + (i % per) * P(.007, .012) + r * .06, .35); if (p <= 0) continue;
    const on = clamp(v - i), h = hh * lerp(.82, 1, hash1(i + 3)), up = eOutBack(on) * 24 + (on >= 1 ? bump(t, 27.3 + i * .012, .3) * 12 : 0);
    g.save(); g.beginPath(); g.rect(0, 0, W, bases[r]); g.clip(); spine(g, x0 + (i % per) * st + 1.5, bases[r] + (1 - p) * h - 0, st - 3, h + up, on > .5 ? (i < 18 ? C.red : C.green) : '#E9A3B0', { style: i, band: on > .5 ? 'rgba(255,255,255,.75)' : 'rgba(255,255,255,.4)' }); g.restore();
  }
  const x = P(110, 90), y = P(140, 220);
  rise(g, '会员半年复购率', x, y, P(80, 84), l, 0, { w: 900 });
  if (t > 25.35) {
    const ny = P(270, 440), a = P(150, 190), b = P(230, 290), by = P(230, 420), x1 = P(840, 90), w = tw(g, '18%', a, 400, NUM);
    txt(g, Math.round(Math.min(v, 18)) + '%', x1, P(by + 30, by + 44), a, { f: NUM, w: 400, c: C.red });
    const p = eOutCubic(inv(26.3, 26.7, t)), ax = x1 + w + 40, ay = P(by + 34, by + 50), aw = P(150, 110);
    if (p > 0) { g.strokeStyle = C.ink; g.lineWidth = 14; g.lineCap = 'round'; g.lineJoin = 'round'; g.beginPath(); g.moveTo(ax, ay); g.lineTo(ax + aw * p, ay); g.moveTo(ax + aw * p - 32, ay - 32); g.lineTo(ax + aw * p, ay); g.lineTo(ax + aw * p - 32, ay + 32); g.stroke();
      const k = 1 + bump(t, 27.2, .3) * .07; g.save(); g.translate(ax + aw + 46, by); g.scale(k, k); txt(g, Math.round(Math.max(v, 18)) + '%', 0, 0, b, { f: NUM, w: 400, c: C.green, a: inv(26.35, 26.55, t) }); g.restore(); }
  }
}
// ---------- 7 数据 ----------
const ORD = [3, 7, 1, 9, 5, 2, 8, 4, 6];
function sTool(g, t) {
  g.fillStyle = C.sky; g.fillRect(0, 0, W, H);
  const l = t - T.tool, x = P(110, 90);
  rise(g, '每月整理门店会员数据', x, P(130, 225), P(84, 86), l, 0, { w: 900 });
  // 表格：9 家门店，乱序排成顺序
  const sx = x, sy = P(220, 320), sw = P(900, 900), rh = P(62, 62), hd = P(100, 96), p = eOutCubic(inv(-.2, .3, l)), k1 = bump(t, 29.15, .4) * .025;
  const sh = hd + rh * 9 + 12;
  g.save(); g.translate(sx + sw / 2, sy + sh / 2 + (1 - p) * 200); g.scale(1 + k1, 1 + k1); g.translate(-sx - sw / 2, -sy - sh / 2);
  box(g, sx, sy, sw, sh, 20, C.white); box(g, sx, sy, sw, hd, 20, '#1E8A5A'); g.fillStyle = '#1E8A5A'; g.fillRect(sx, sy + hd / 2, sw, hd / 2);
  txt(g, 'Excel', sx + 34, sy + hd / 2, 58, { c: C.white, w: 900 }); txt(g, '透视表、常用函数', sx + sw - 34, sy + hd / 2 + 2, 44, { c: C.white, al: 'right' });
  ORD.forEach((n, i) => {
    const q = eInOutCubic(inv(28.25 + i * .05, 28.95 + i * .05, t)), y = sy + hd + lerp(i, n - 1, q) * rh + rh / 2 + 4, c = CLS[(n - 1) % 5];
    if (q > 0 && q < 1) { g.fillStyle = '#EAF6FD'; g.fillRect(sx + 8, y - rh / 2, sw - 16, rh); }
    txt(g, `门店 ${n}`, sx + 34, y, 42, { w: 700 });
    for (let k = 0; k < 4; k++) box(g, sx + 230 + k * 160, y - 19, 142, 38, 8, q >= 1 || k === 0 ? rgba(hex2rgb(c), k === 0 ? 1 : .32) : '#DCE6EA');
  });
  g.restore();
  // SQL
  const qx = P(1060, 90), qy = P(220, 1006), qw = P(750, 900), qh = P(364, 326), k2 = bump(t, 30.0, .4) * .03, p2 = eOutCubic(inv(-.1, .4, l));
  g.save(); g.translate(qx + qw / 2, qy + qh / 2 + (1 - p2) * 260); g.scale(1 + k2, 1 + k2); g.translate(-qx - qw / 2, -qy - qh / 2);
  box(g, qx, qy, qw, qh, 20, C.navy); txt(g, 'SQL', qx + 34, qy + 56, 58, { c: C.yellow, w: 900 }); txt(g, '基础查询', qx + qw - 34, qy + 58, 44, { c: C.white, al: 'right' });
  const code = ['SELECT 门店, COUNT(*)', 'FROM 会员', 'GROUP BY 门店;']; let left = Math.floor(Math.max(0, t - 28.6) * 24);
  code.forEach((c, i) => { const s = c.slice(0, Math.max(0, left)), y = qy + P(146, 136) + i * P(72, 64); left -= c.length; const w = txt(g, s, qx + 34, y, P(46, 46), { f: MONO, w: 700, c: i === 1 ? '#9FD3FF' : C.white }); if (left < 0 && left + c.length >= 0 || (i === 2 && left >= 0)) if (Math.floor(t * 4) % 2 === 0) box(g, qx + 40 + w, y - 24, 22, 48, 3, C.yellow); });
  g.restore();
  // 小程序：协助
  const mx = qx, my = P(612, 1360), mw = qw, mh = P(278, 236), p3 = eOutBack(inv(28.9, 29.4, t)); if (p3 < .001) return;
  g.save(); g.translate(0, (1 - p3) * 620); box(g, mx, my, mw, mh, 20, C.yellow);
  const ph = P(90, 86), px = mx + 36, py = my + (mh - ph * 1.9) / 2; box(g, px, py, ph, ph * 1.9, 14, C.ink); box(g, px + 8, py + 12, ph - 16, ph * 1.9 - 24, 6, C.white); tickMark(g, px + ph / 2, py + ph * .95, 44, C.red, inv(30.95, 31.3, t));
  const ux = px + ph + 36; txt(g, '书店小程序上线', ux, my + mh / 2 - 38, P(60, 62), { w: 900 }); txt(g, '协助测试、收集反馈', ux, my + mh / 2 + 44, P(48, 50), { w: 700 }); g.restore();
}
// ---------- 8 为什么留下来 ----------
function sWhy(g, t) {
  g.fillStyle = C.light; g.fillRect(0, 0, W, H);
  const l = t - T.why, x = P(110, 90), y = P(230, 235);
  rise(g, '用户留下来', x - 4, y, P(136, 140), l, 0, { w: 900 });
  const s1 = '不是因为群里消息多', z1 = P(66, 72), y1 = y + P(190, 168);
  rise(g, s1, x, y1, z1, t, 33.8, { c: '#5C716A' }); const st = eOutCubic(inv(35.2, 35.6, t)); if (st > 0) box(g, x - 8, y1 - 4, (tw(g, s1, z1) + 16) * st, 10, 5, C.red);
  rise(g, '而是因为每次来', x, y + P(330, 290), P(84, 88), t, 35.75, { w: 900 }); rise(g, '都有收获', x - 4, y + P(480, 436), P(136, 150), t, 36.5, { w: 900, c: C.red });
  const ax = P(880, 60), ay = P(70, 540), aw = P(970, 960), ah = P(820, 1070), R = mulberry32(12);
  // 刷屏的消息
  const nB = P(36, 48);
  const cols = P(4, 4);
  for (let i = 0; i < nB; i++) {
    const r1 = R(), r2 = R(), r3 = R(), t0 = 31.8 + 3.0 * i / nB, p = pop(t, t0, .22), fall = eInCubic(inv(0, .5, t - 35.2 - r1 * .22)); if (p <= 0 || fall >= 1) continue;
    const bw = aw / cols * lerp(.82, 1.12, r2), bh = P(86, 86), rows = nB / cols, k = i * 7 % nB, bx = ax + (k % cols + .5) * aw / cols + (r3 - .5) * 30, by = ay + ((k / cols | 0) + .5) * ah / rows + Math.sin(t * 24 + i) * 3 * inv(33.6, 34.8, t);
    g.save(); g.translate(bx, by + fall * (H - ay)); g.rotate(fall * (r1 - .5) * 1.6); g.scale(p, p); box(g, -bw / 2 - 3, -bh / 2 - 3, bw + 6, bh + 6, 25, C.light); box(g, -bw / 2, -bh / 2, bw, bh, 22, ['#B9C8C1', '#A8BAB2', '#CAD6D0'][i % 3]); box(g, -bw / 2 + 24, -20, bw * lerp(.4, .7, r3), 12, 6, 'rgba(255,255,255,.85)'); box(g, -bw / 2 + 24, 8, bw * lerp(.25, .55, r1), 12, 6, 'rgba(255,255,255,.85)'); g.restore();
  }
  const bd = pop(t, 33.6, .35) * (1 - inv(35.2, 35.45, t)); if (bd > 0) { const k = 1 + .06 * Math.sin(t * 22); g.save(); g.translate(P(1760, 920), P(130, 590)); g.scale(bd * k, bd * k); box(g, -86, -52, 172, 104, 52, C.red); txt(g, '99+', 0, 2, 62, { c: C.white, w: 900, al: 'center' }); g.restore(); }
  // 书堆成的台阶，每来一次高一层
  if (t < 35.35) return;
  const base = P(900, 1620), sw = P(188, 188), bh = P(62, 74), n = 5, x0 = ax + (aw - n * sw) / 2;
  g.fillStyle = C.ink; g.fillRect(P(ax - 20, 0), base, P(W, W) * ease(t, 35.35, .4), 10);
  for (let i = 0; i < n; i++) for (let j = 0; j <= i * 1; j++) for (let q = 0; q < 2; q++) {
    const lv = j * 2 + q; if (lv > i * 2) continue; const p = eOutCubic(inv(0, .3, t - 35.35 - i * .05 - lv * .045)); if (p <= 0) continue;
    const bx = x0 + i * sw + (hash2(i, lv) - .5) * 14, by = base - lv * bh - (1 - p) * 700; g.save(); g.globalAlpha = inv(0, .4, p);
    box(g, bx + 4, by - bh + 2, sw - 8, bh - 4, 8, CLS[(i * 2 + lv) % 5]); g.fillStyle = C.white; g.fillRect(bx + sw - 34, by - bh + 11, 30, bh - 22); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(bx + 30, by - bh + 2, 9, bh - 4); g.restore();
  }
  const hops = [35.85, 36.12, 36.4, 36.68, 36.96], top = i => base - (i * 2 + 1) * bh; let px = x0 - 60, py = base - 40, k = 0;
  if (t < hops[0]) { px = lerp(ax - P(60, 140), x0 + sw * .5, 0); }
  hops.forEach((h, i) => { const p = inv(h, h + .24, t); if (p <= 0) return; const fx = i ? x0 + (i - .5) * sw : ax - P(60, 140), fy = i ? top(i - 1) : base; const tx = x0 + (i + .5) * sw, ty = top(i); px = lerp(fx, tx, p); py = lerp(fy, ty, p) - Math.sin(p * Math.PI) * 90; k = i; });
  const sz = P(118, 128); if (t > hops[0]) { const br = t > 37.2 ? Math.sin((t - 37.2) * 9) * 6 : 0; person(g, px, py - sz * .42 - Math.abs(br), sz, C.ink); }
  hops.forEach((h, i) => { const p = inv(h + .22, h + .5, t); if (p <= 0 || p >= 1) return; const cx = x0 + (i + .5) * sw, cy = top(i); g.strokeStyle = C.yellow; g.lineWidth = 9 * (1 - p); g.lineCap = 'round'; for (let a = 0; a < 7; a++) { const an = Math.PI * (1 + (a + .5) / 7), r = 125 + p * 45; g.beginPath(); g.moveTo(cx + Math.cos(an) * r, cy + Math.sin(an) * r); g.lineTo(cx + Math.cos(an) * (r + 26), cy + Math.sin(an) * (r + 26)); g.stroke(); } });
}
// ---------- 9 邮箱 ----------
function sEnd(g, t) {
  g.fillStyle = C.green; g.fillRect(0, 0, W, H);
  const l = t - T.end, base = P(870, 1560), bw = P(196, 222), bh = P(600, 640), x = P(120, 199);
  g.save(); g.beginPath(); g.rect(0, 0, W, base); g.clip(); shelfRow(g, t, base, P(-20, -30), x - 6, P(280, 280), P(460, 480), 3, T.end - .1); shelfRow(g, t, base, x + 3 * (bw + 8) + 4, W + 30, P(130, 280), P(250, 480), 8, T.end - .05); g.restore();
  const w3 = [39.95, 40.1, 40.25]; nameBooks(g, t, x, base, bw, bh, w3, T.end); board(g, base);
  const tx = P(820, 90), ty = P(170, 240);
  rise(g, '应聘 用户运营', tx, ty, P(116, 124), l, 0, { c: C.white, w: 900 });
  // 邮箱卡
  const cw = P(980, 900), ch = P(270, 330), cy = P(280, 370), p = eOutBack(inv(37.75, 38.2, t), 1.1), fl = Math.sin(t * 2.2) * 4; if (p <= 0) return;
  g.save(); g.translate((1 - p) * W, fl); g.translate(tx + cw / 2, cy + ch / 2); g.rotate((1 - p) * .1); g.translate(-tx - cw / 2, -cy - ch / 2);
  box(g, tx + 10, cy + 12, cw, ch, 24, C.deep); box(g, tx, cy, cw, ch, 24, C.white);
  const ex = tx + 44, ey = cy + P(38, 50); box(g, ex, ey, 92, 64, 10, C.red); g.strokeStyle = C.white; g.lineWidth = 7; g.lineJoin = 'round'; drawPartial(g, [[ex + 10, ey + 12], [ex + 46, ey + 40], [ex + 82, ey + 12]], 1);
  txt(g, '邮箱', ex + 116, ey + 34, 56, { w: 900 });
  const em = 'xuyihe@example.com', es = P(80, 73); const ew = txt(g, em, ex - 2, cy + P(182, 218), es, { w: 700 }); const u = eOutCubic(inv(38.2, 38.8, t)); box(g, ex, cy + P(236, 278), ew * u, 10, 5, C.yellow); g.restore();
}
const SC_ = [[0, sName, 0], [T.shop, sShop, 0], [T.group, sGroup, 1], [T.card, sCard, 0], [T.five, sFive, 1], [T.buy, sBuy, 0], [T.tool, sTool, 1], [T.why, sWhy, 0], [T.end, sEnd, 1]];
const WIPE = [C.red, C.white, C.yellow, C.blue, C.mint, C.pink, C.sky];
function subtitle(g, t) {
  const q = SUB.find(a => t >= a[0] && t < a[1]); if (!q) return; const size = P(48, 50), w = tw(g, q[2], size) + 56, h = size * 1.62, cx = W / 2, cy = P(990, 1716);
  const p = eOutCubic(inv(q[0], q[0] + .12, t)); g.save(); g.globalAlpha = p; box(g, cx - w / 2, cy - h / 2, w, h, 14, 'rgba(16,35,30,.92)'); txt(g, q[2], cx, cy + 1, size, { c: C.white, al: 'center' }); g.restore();
}
scene({
  id: 'T-060', name: '用户运营自我介绍', dur: 41.4, still: 10.9,
  fonts: ["900 80px 'Noto Sans SC'", "700 50px 'Noto Sans SC'", "400 200px 'Bebas Neue'", "700 40px 'JetBrains Mono'"],
  text: '许一禾应聘用户运营木格书店会员连锁家门群个覆盖万人三年里从做到我策划的打卡活动天读完一本坚持最后成率报名按购买记录把分类单半复每月整理数据透视表常函协助测试收集反馈小程序上线基础查询留下来不是因为消息多而次都有获邮箱期待和你聊在这想过去负责日相信能平时提高别发同「」，。、%–',
  init() { return { dots: initDots(), mem: initMem() }; },
  draw(ctx, t, s) {
    let i = 0; while (i + 1 < SC_.length && t >= SC_[i + 1][0] - .24) i++;
    const [t0, fn, dir] = SC_[i], w = t - (t0 - .24);
    if (i === 0 || w >= .56) { ctx.save(); fn(ctx, t, s); ctx.restore(); }
    else {   // 书脊换场：一排书脊依次推过，后面跟着下一场
      ctx.save(); SC_[i - 1][1](ctx, t, s); ctx.restore();
      const n = P(dir ? 5 : 8, dir ? 8 : 5), L = dir ? W : H, B = (dir ? H : W) / n, band = L * .16, ps = [];
      for (let k = 0; k < n; k++) ps.push(eInOutCubic(inv(0, .4, w - k * .16 / n)) * (L + band));
      ctx.save(); ctx.beginPath(); ps.forEach((p, k) => { const v = Math.max(0, p - band); if (dir) ctx.rect(W - v, k * B, v, B + 1); else ctx.rect(k * B, H - v, B + 1, v); }); ctx.clip(); fn(ctx, t, s); ctx.restore();
      ps.forEach((p, k) => { ctx.fillStyle = WIPE[(k + i) % WIPE.length]; if (dir) ctx.fillRect(W - p, k * B, Math.min(p, band), B + 1); else ctx.fillRect(k * B, H - p, B + 1, Math.min(p, band)); });
    }
    subtitle(ctx, t);
  },
});
