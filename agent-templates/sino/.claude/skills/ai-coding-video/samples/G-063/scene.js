// 人物是一张水粉画抠出来的，礼服、球场、湖边草坪、请柬文字全用 Canvas 2D 画；一只羽毛球从头飞到尾，把几个分镜串成一条
const C = { cream: '#FFF4E1', coral: '#EC5B45', deep: '#D3452F', peach: '#FFC9A6', butter: '#FFCF5C', orange: '#F49A3F', leaf: '#6FA46A', grass: '#7DB06F', court: '#5C9A78', forest: '#2C5F54', lake: '#8FCBCB', teal: '#2E6169', ink: '#43282A', ivory: '#FFFAEF', skin: '#FBB48F' };
const u = SHORT / 1080, SERIF = '"Noto Serif SC"', SANS = '"Noto Sans SC"';
// 时间表，跟着配乐的拍子（一拍 0.652 秒）
const T = { swing: 1.36, s2: 1.62, smash: 3.30, hit: 3.95, fall: 5.12, land: 5.91, chat: [6.36, 6.72, 7.05], toss: 7.72, s5: 7.80, head: 9.17, names: 8.42, date: 8.70, plates: [9.17, 9.50, 9.83], place: 9.75, rsvp: 10.05 };
const TX = {
  title: '我们要结婚了', groom: '江予舟', bride: '林晚禾',
  c1: ['我们是 2021 年秋天', '在小区羽毛球场认识的'], c2: ['她一拍把球', '打到了我头上'], c3: ['捡球的时候', '加了微信'],
  times: [['4:30', '迎宾'], ['5:18', '仪式'], ['6:00', '晚宴']], rsvp: '麻烦大家 5 月 1 日前回复我们来几位。',
};
const font = (w, s, f = SERIF) => `${w} ${s}px ${f}`;

/* ---------- 画图小工具 ---------- */
function curve(g, p, closed = true) {            // 过点的圆滑曲线
  const n = p.length, at = i => closed ? p[(i + n) % n] : p[clamp(i, 0, n - 1)];
  g.beginPath(); g.moveTo(...p[0]);
  for (let i = 0; i < (closed ? n : n - 1); i++) {
    const a = at(i - 1), b = at(i), c = at(i + 1), d = at(i + 2);
    g.bezierCurveTo(b[0] + (c[0] - a[0]) / 6, b[1] + (c[1] - a[1]) / 6, c[0] - (d[0] - b[0]) / 6, c[1] - (d[1] - b[1]) / 6, c[0], c[1]);
  }
  if (closed) g.closePath();
}
const blob = (g, p, c) => { curve(g, p); g.fillStyle = c; g.fill(); };
const line = (g, p, c, w) => { curve(g, p, false); g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(); };
const disc = (g, x, y, r, c, ry = r) => { g.beginPath(); g.ellipse(x, y, r, ry, 0, 0, TAU); g.fillStyle = c; g.fill(); };
function gouache(cv, seed, k = 1) {              // 只在已有颜色上叠水粉的干笔触
  const g = cv.getContext('2d'), R = mulberry32(seed), n = cv.width * cv.height / 1500 * k;
  g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.lineCap = 'round';
  for (let i = 0; i < n; i++) {
    const x = R() * cv.width, y = R() * cv.height, l = 14 + R() * 60, a = -.5 + R() * .5;
    g.strokeStyle = R() < .5 ? `rgba(255,248,225,${.03 + R() * .07})` : `rgba(110,45,30,${.015 + R() * .035})`;
    g.lineWidth = 1 + R() * 5;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y + l * a * .3, x + l * Math.cos(a), y + l * Math.sin(a)); g.stroke();
  }
  g.restore(); return cv;
}
function layer(w, h, seed, fn, k) { const c = mk(w, h); fn(c.getContext('2d')); return gouache(c, seed, k); }
function tree(g, x, y, r, c1, c2, seed) {
  const R = mulberry32(seed);
  line(g, [[x, y + r * 1.9], [x + r * .04, y + r], [x - r * .03, y]], '#8A5A44', r * .13);
  for (let i = 0; i < 9; i++) { const a = i / 9 * TAU, q = r * (.5 + R() * .18); disc(g, x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .5, q, c1); }
  for (let i = 0; i < 26; i++) { const a = R() * TAU, d = Math.sqrt(R()) * r * .92; g.save(); g.translate(x + Math.cos(a) * d, y + Math.sin(a) * d); g.rotate(R() * 3); disc(g, 0, 0, r * .13, c2, r * .055); g.restore(); }
}
function flower(g, x, y, r, c, core, rot = 0) {
  for (let i = 0; i < 5; i++) { const a = rot + i / 5 * TAU; disc(g, x + Math.cos(a) * r * .55, y + Math.sin(a) * r * .55, r * .5, c); }
  disc(g, x, y, r * .3, core);
}
function shuttle(g, x, y, s, rot) {              // 羽毛球：rot=0 时球头朝下
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s);
  for (let i = 0; i < 7; i++) {
    const a = (i - 3) / 3, X = a * 33;
    g.beginPath(); g.moveTo(a * 9, 4); g.lineTo(X - 7, -52 + Math.abs(a) * 5); g.quadraticCurveTo(X, -68 + Math.abs(a) * 9, X + 7, -52 + Math.abs(a) * 5); g.closePath();
    g.fillStyle = i % 2 ? '#FFFDF6' : '#F6E7D2'; g.fill(); g.strokeStyle = 'rgba(150,95,75,.5)'; g.lineWidth = 1.4; g.stroke();
  }
  line(g, [[-21, -26], [0, -22], [21, -26]], '#EC5B45', 3.4); line(g, [[-15, -11], [0, -7], [15, -11]], '#EC5B45', 3);
  g.beginPath(); g.moveTo(-14, 2); g.quadraticCurveTo(0, -4, 14, 2); g.quadraticCurveTo(17, 24, 0, 25); g.quadraticCurveTo(-17, 24, -14, 2); g.closePath();
  g.fillStyle = '#FFF8E8'; g.fill(); g.strokeStyle = 'rgba(150,95,75,.6)'; g.lineWidth = 1.6; g.stroke();
  g.fillStyle = '#EC5B45'; g.fillRect(-14.5, 2, 29, 5); g.restore();
}
function heart(g, x, y, s, c, rot = 0) {
  g.save(); g.translate(x, y); g.rotate(rot); g.scale(s, s); g.beginPath(); g.moveTo(0, 9);
  g.bezierCurveTo(-16, -2, -11, -14, -4, -12); g.quadraticCurveTo(-1, -11, 0, -7); g.quadraticCurveTo(1, -11, 4, -12); g.bezierCurveTo(11, -14, 16, -2, 0, 9);
  g.fillStyle = c; g.fill(); g.restore();
}
function sprite(g, im, x, foot, s, o = {}) {     // 以脚底中点为轴，可以压扁、歪斜
  g.save(); g.translate(x, foot); g.rotate(o.rot || 0); g.transform(1, 0, o.skew || 0, 1, 0, 0); g.scale(s * (o.sx || 1), s * (o.sy || 1));
  g.drawImage(im, -im.width * (o.ax ?? .5), -im.height); g.restore();
}
const shadow = (g, x, y, w) => disc(g, x, y, w, 'rgba(38,72,58,.28)', w * .13);
function txt(g, s, x, y, f, c, al = 'center') { g.font = f; g.fillStyle = c; g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillText(s, x, y); }

/* ---------- 新人：头取自人物画，礼服现画 ---------- */
function headOf(im, poly) { const c = mk(im.width, im.height), g = c.getContext('2d'); g.beginPath(); poly.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.clip(); g.drawImage(im, 0, 0); return c; }
function makeCouple(gp, bp) {
  const K = 1.25, w = 900, h = 1000, cv = mk(w * K, h * K), G = cv.getContext('2d');
  const part = (seed, fn) => { const c = mk(w * K, h * K), g = c.getContext('2d'); g.scale(K, K); fn(g); gouache(c, seed, .8); G.drawImage(c, 0, 0); };
  const gh = headOf(gp, [[0, 0], [347, 0], [347, 152], [330, 168], [285, 168], [264, 176], [250, 178], [215, 135], [158, 163], [134, 181], [96, 196], [0, 214]]);
  const bh = headOf(bp, [[20, 0], [245, 0], [245, 148], [234, 156], [190, 218], [181, 211], [160, 203], [128, 220], [60, 205], [20, 120]]);
  // 头纱（在最后面）
  part(3, g => {
    blob(g, [[205, 225], [160, 330], [105, 560], [52, 800], [30, 955], [150, 968], [255, 900], [285, 600], [262, 330]], 'rgba(255,252,243,.78)');
    for (const d of [0, 32, 66]) line(g, [[205 + d * .3, 260], [150 + d * .8, 520], [75 + d, 940]], 'rgba(226,196,176,.55)', 3);
  });
  // 新郎
  part(5, g => {
    const shoe = (x, c) => { blob(g, [[x + 62, 914], [x + 6, 922], [x - 34, 944], [x - 42, 966], [x + 10, 970], [x + 68, 968], [x + 72, 936]], c); line(g, [[x - 40, 966], [x + 68, 966]], '#D9B28C', 6); line(g, [[x - 4, 932], [x + 10, 942]], '#D9B28C', 3); line(g, [[x + 8, 927], [x + 22, 937]], '#D9B28C', 3); };
    const leg = (p, c) => { g.beginPath(); p.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); g.fillStyle = c; g.fill(); g.strokeStyle = c; g.lineWidth = 14; g.lineJoin = 'round'; g.stroke(); };
    shoe(550, '#FFF3DC'); leg([[545, 600], [538, 760], [546, 928], [606, 930], [618, 760], [640, 610]], '#24505A');
    shoe(640, '#FFF7E6'); leg([[585, 600], [612, 760], [634, 928], [702, 928], [706, 760], [702, 600]], C.teal);
    line(g, [[664, 680], [672, 800], [676, 915]], 'rgba(20,50,58,.4)', 4);
  });
  part(6, g => {
    blob(g, [[600, 292], [565, 318], [538, 380], [528, 500], [530, 640], [610, 662], [712, 640], [722, 500], [714, 385], [690, 325], [650, 296]], C.teal);
    blob(g, [[588, 300], [560, 332], [552, 400], [560, 455], [600, 395], [640, 312]], C.ivory);
    blob(g, [[632, 298], [646, 320], [606, 400], [566, 475], [574, 408], [600, 340]], '#24505A');
    line(g, [[566, 475], [556, 560], [560, 648]], 'rgba(20,50,58,.45)', 4); disc(g, 552, 520, 5, C.butter); disc(g, 550, 570, 5, C.butter);
    blob(g, [[656, 252], [636, 284], [616, 316], [660, 330], [690, 332], [680, 284]], '#24505A');
    flower(g, 640, 396, 17, C.ivory, C.butter, .4);
  });
  // 新娘
  part(8, g => {
    line(g, [[278, 372], [330, 470], [405, 540]], '#EFA17E', 30);
    blob(g, [[276, 280], [318, 284], [328, 318], [324, 356], [268, 352], [272, 318]], C.skin);
    blob(g, [[262, 332], [232, 352], [228, 420], [246, 505], [340, 505], [352, 430], [346, 362], [318, 338], [292, 352]], C.ivory);
    blob(g, [[246, 496], [205, 620], [150, 800], [104, 955], [240, 976], [390, 972], [470, 946], [432, 800], [376, 620], [340, 496]], C.ivory);
    for (const [a, b, c] of [[262, 215, 165], [278, 262, 232], [296, 312, 310], [312, 352, 386], [326, 388, 438]]) line(g, [[a, 540], [b, 730], [c, 945]], 'rgba(224,188,160,.6)', 5);
    line(g, [[243, 500], [295, 510], [343, 500]], C.coral, 15);
    line(g, [[258, 510], [238, 570], [246, 622]], C.coral, 9); line(g, [[252, 510], [214, 562], [212, 600]], C.coral, 9);
    line(g, [[108, 950], [240, 970], [390, 966], [466, 942]], 'rgba(236,150,120,.35)', 5);
  });
  G.save(); G.scale(K, K); G.drawImage(gh, 60, 156); G.drawImage(bh, 428, 86); G.restore();
  part(9, g => {
    line(g, [[262, 338], [292, 356], [318, 342]], '#F0D3B6', 4);
    blob(g, [[236, 346], [206, 392], [212, 446], [258, 456], [290, 428], [284, 372]], '#FFFDF6'); line(g, [[214, 440], [250, 450], [284, 428]], 'rgba(224,188,160,.7)', 4);
    line(g, [[250, 440], [312, 530], [408, 566]], C.skin, 32); disc(g, 418, 568, 20, C.skin);
    line(g, [[676, 372], [652, 500]], C.teal, 74); line(g, [[652, 500], [560, 555], [500, 572]], C.teal, 58); line(g, [[690, 400], [684, 500], [628, 562], [530, 598]], 'rgba(20,50,58,.4)', 4);
    line(g, [[506, 552], [500, 592]], C.ivory, 13); disc(g, 478, 574, 22, '#F3A47F');
    blob(g, [[618, 304], [590, 290], [586, 318], [616, 316], [634, 338], [650, 316]], C.coral); disc(g, 614, 310, 9, C.deep);   // 领结
    for (const [x, y, r, c] of [[196, 196, 14, C.ivory], [218, 178, 15, C.ivory], [242, 166, 13, C.ivory]]) flower(g, x, y, r, c, C.butter, x);
  });
  // 手捧花，盖住两只手
  part(11, g => {
    for (const [a, b] of [[430, 648], [452, 662], [474, 646]]) line(g, [[450, 560], [a, b]], C.leaf, 8);
    line(g, [[430, 606], [472, 606]], C.coral, 14);
    for (let i = 0; i < 11; i++) { const a = i / 11 * TAU; g.save(); g.translate(448 + Math.cos(a) * 64, 530 + Math.sin(a) * 52); g.rotate(a); disc(g, 0, 0, 24, i % 2 ? C.leaf : '#8DBB7C', 10); g.restore(); }
    const F = [[448, 528, 34, C.coral], [404, 520, 28, C.butter], [494, 520, 28, C.ivory], [424, 562, 26, C.ivory], [474, 562, 28, C.orange], [426, 490, 27, C.ivory], [472, 488, 28, C.butter], [396, 552, 18, C.coral], [502, 552, 18, C.coral]];
    F.forEach(([x, y, r, c], i) => { flower(g, x, y, r + 3, 'rgba(120,50,35,.18)', 'rgba(0,0,0,0)', i); flower(g, x, y, r, c, c === C.butter ? C.coral : C.butter, i); });
  });
  return cv;
}

/* ---------- 底图 ---------- */
function makeCourtBg(w, h) {                      // 小区羽毛球场，秋天；w 比画面宽，镜头要横着甩
  return layer(w, h, 21, g => {
    const gy = h * (LAND ? .66 : .68), R = mulberry32(5);
    g.fillStyle = '#FFE2B4'; g.fillRect(0, 0, w, h);
    disc(g, w * .72, h * .3, 120 * u, '#FFF1CF');
    for (let x = -40 * u, i = 0; x < w; i++) {
      const bw = (230 + R() * 130) * u, bh = (LAND ? 250 + R() * 190 : 380 + R() * 300) * u, col = ['#F6B892', '#F3C79C', '#EFA98A', '#F7CFA8'][i % 4];
      g.fillStyle = col; g.fillRect(x, gy - bh, bw, bh); g.fillStyle = 'rgba(160,80,60,.35)'; g.fillRect(x - 6 * u, gy - bh - 12 * u, bw + 12 * u, 14 * u);
      for (let yy = gy - bh + 40 * u; yy < gy - 90 * u; yy += 72 * u) for (let xx = x + 28 * u; xx < x + bw - 50 * u; xx += 66 * u) { g.fillStyle = R() < .3 ? '#FFE9A8' : 'rgba(255,248,232,.62)'; g.fillRect(xx, yy, 34 * u, 40 * u); }
      x += bw + (40 + R() * 90) * u;
    }
    for (let x = 0, i = 0; x < w + 200 * u; i++) { const r = (105 + R() * 70) * u; tree(g, x, gy - r * 1.35, r, ['#F6B73C', '#F0913A', '#E8763F', '#FFC94F'][i % 4], ['#FFD977', '#FFB65C', '#F79A62', '#FFE08A'][i % 4], i + 3); x += r * (1.7 + R() * 1.3); }
    g.fillStyle = '#8DB57A'; g.fillRect(0, gy - 26 * u, w, 40 * u);
    g.fillStyle = C.court; g.fillRect(0, gy, w, h - gy);
    g.fillStyle = '#FFF6E2'; g.fillRect(0, gy + (h - gy) * .16, w, 8 * u); g.fillRect(0, gy + (h - gy) * .80, w, 14 * u);
  }, .3);
}
function net(g, x0, y0, x1, y1, hgt) {
  g.strokeStyle = 'rgba(255,250,235,.55)'; g.lineWidth = 2 * u;
  for (let i = 0; i <= 26; i++) { const p = i / 26, x = lerp(x0, x1, p), y = lerp(y0, y1, p); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y + hgt * .55); g.stroke(); }
  for (let i = 0; i < 7; i++) { g.beginPath(); g.moveTo(x0, y0 + hgt * .55 * i / 6); g.lineTo(x1, y1 + hgt * .55 * i / 6); g.stroke(); }
  line(g, [[x0, y0], [x1, y1]], '#FFFAEF', 12 * u);
  line(g, [[x0, y0 - 8 * u], [x0, y0 + hgt]], C.forest, 13 * u); line(g, [[x1, y1 - 8 * u], [x1, y1 + hgt]], C.forest, 13 * u);
}
// 湖边草坪：横屏把天空留给左边的字，竖屏留给上边的字
const L5 = LAND ? { lake: H * .80, lawn: H * .872, cx: W * .822, foot: H * .965, s: .86, tx: W * .33 } : { lake: H * .725, lawn: H * .80, cx: W * .5, foot: H * .945, s: .67, tx: W * .5 };
function makeLakeBg() {
  return layer(W, H, 31, g => {
    const { lake: a, lawn: b } = L5;
    g.fillStyle = '#FFF1DB'; g.fillRect(0, 0, W, H);
    const s = LAND ? [W * .815, H * .40, 330 * u] : [W * .5, H * .70, 400 * u];
    disc(g, s[0], s[1], s[2] * 1.22, '#FFE7C2'); disc(g, s[0], s[1], s[2], '#FFD49A');
    const hills = (y, amp, c, sd) => { g.beginPath(); g.moveTo(0, a + 4); for (let x = 0; x <= W; x += 12) g.lineTo(x, y - amp * (.35 + .9 * noise1(x / (300 * u) + sd))); g.lineTo(W, a + 4); g.closePath(); g.fillStyle = c; g.fill(); };
    hills(a - 14 * u, 78 * u, '#F2C3A6', 4); hills(a - 4 * u, 52 * u, '#A9C4A4', 9);
    g.fillStyle = C.lake; g.fillRect(0, a, W, b - a + 30 * u);
    // 湖边的酒店
    const hx = LAND ? W * .545 : W * .045, k = u * (LAND ? .74 : .70);
    for (const [x, y, w, hh] of [[0, -74, 330, 74], [70, -122, 190, 52]]) {
      g.fillStyle = '#FFF8E8'; g.fillRect(hx + x * k, a + y * k, w * k, hh * k);
      g.beginPath(); g.moveTo(hx + (x - 22) * k, a + y * k); g.lineTo(hx + (x + 26) * k, a + (y - 32) * k); g.lineTo(hx + (x + w - 26) * k, a + (y - 32) * k); g.lineTo(hx + (x + w + 22) * k, a + y * k); g.closePath(); g.fillStyle = '#D9634A'; g.fill();
      for (let i = 14; i < w - 24; i += 34) { g.fillStyle = '#F6B95C'; g.fillRect(hx + (x + i) * k, a + (y + 20) * k, 17 * k, (hh - 34) * k); }
    }
    for (const [x, r, sd] of LAND ? [[.525, 40, 1], [.70, 34, 2], [.955, 58, 3], [.02, 44, 4], [.985, 46, 5]] : [[.02, 40, 1], [.29, 34, 2], [.90, 60, 3], [.99, 72, 4]]) tree(g, x * W, a - r * 1.5 * u, r * u, sd % 2 ? '#83AF78' : '#6FA06C', '#A6C98F', sd);
    g.beginPath(); g.moveTo(0, b + 14 * u); for (let x = 0; x <= W; x += 20) g.lineTo(x, b + Math.sin(x / (260 * u)) * 9 * u); g.lineTo(W, H); g.lineTo(0, H); g.closePath(); g.fillStyle = C.grass; g.fill();
    const R = mulberry32(8);
    for (let i = 0; i < 150; i++) { const x = R() * W, y = b + 26 * u + R() * (H - b); line(g, [[x, y], [x + 4 * u, y - 13 * u]], R() < .5 ? '#5F9560' : '#9CC889', 3 * u); }
  }, .22);
}
function lawnFlowers(g) {
  const R = mulberry32(12);
  for (let i = 0; i < 46; i++) {
    const x = R() * W, y = lerp(L5.lawn + 40 * u, H - 8 * u, R());
    if (LAND ? (x < W * .60 && y > H * .875 && y < H * .985) : false) continue;
    if (Math.abs(x - L5.cx) < 260 * u && y > L5.foot - 60 * u && y < L5.foot + 14 * u) continue;
    flower(g, x, y, (7 + R() * 8) * u, [C.ivory, C.coral, C.butter][i % 3], i % 3 === 2 ? C.coral : C.butter, i);
  }
}

/* ---------- 字幕：一张撕下来的纸条 ---------- */
function caption(g, lines, t, t0, t1, seed) {
  if (t < t0 || t > t1) return;
  const p = eOutBack(inv(t0, t0 + .32, t), 1.3), q = eInCubic(inv(t1 - .16, t1, t)), S = (LAND ? 70 : 74) * u, lh = S * 1.36;
  g.font = font(900, S); const ls = lines;
  const w = Math.max(...ls.map(s => g.measureText(s).width)) + S * 1.2, h = lh * ls.length + S * .5, cx = LAND ? W * .245 : W / 2, cy = LAND ? H * .19 : H * .175;
  g.save(); g.translate(cx, cy - (1 - p) * 260 * u - q * 420 * u); g.rotate((LAND ? -.012 : -.022) + Math.sin(t * 2.2 + seed) * .004);
  const R = mulberry32(seed), pts = [];
  for (let i = 0; i <= 24; i++) pts.push([-w / 2 + w * i / 24, -h / 2 + (R() - .5) * 7 * u]); for (let i = 0; i <= 5; i++) pts.push([w / 2 + (R() - .5) * 9 * u, -h / 2 + h * i / 5]);
  for (let i = 24; i >= 0; i--) pts.push([-w / 2 + w * i / 24, h / 2 + (R() - .5) * 7 * u]); for (let i = 5; i >= 0; i--) pts.push([-w / 2 + (R() - .5) * 9 * u, -h / 2 + h * i / 5]);
  const path = d => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y + d) : g.moveTo(x, y + d)); g.closePath(); };
  path(9 * u); g.fillStyle = 'rgba(110,50,35,.22)'; g.fill(); path(0); g.fillStyle = C.cream; g.fill();
  ls.forEach((s, i) => txt(g, s, 0, -h / 2 + S * .25 + lh * (i + .5) + S * .36, font(900, S), C.ink)); g.restore();
}
function streaks(g, a, vert) {                   // 甩镜头时的速度线
  if (a < .03) return; g.save(); g.globalAlpha = a;
  for (let i = 0; i < 26; i++) { const p = hash2(i, 3), q = hash2(i, 7), l = (.25 + hash2(i, 9) * .5) * (vert ? H : W), c = i % 3 ? '#FFF8E6' : C.butter; g.fillStyle = c; vert ? g.fillRect(p * W, q * H - l / 2, (3 + 7 * hash2(i, 5)) * u, l) : g.fillRect(q * W - l / 2, p * H, l, (3 + 7 * hash2(i, 5)) * u); }
  g.restore();
}
function leaves(g, t, n, cols, sd, y0 = 0, y1 = H) {
  for (let i = 0; i < n; i++) {
    const v = .05 + hash2(i, sd) * .06, p = (hash2(i, sd + 1) + t * v) % 1, x = ((hash2(i, sd + 2) + .03 * Math.sin(t * 1.3 + i)) * 1.1 - .05) * W, y = lerp(y0, y1, p), r = (11 + 10 * hash2(i, sd + 4)) * u;
    g.save(); g.translate(x, y); g.rotate(t * (.8 + hash2(i, sd + 3)) + i); g.scale(1, .35 + .65 * Math.abs(Math.sin(t * 1.7 + i))); g.globalAlpha = Math.min(1, p * 8, (1 - p) * 8);
    disc(g, 0, 0, r, cols[i % cols.length], r * .5); g.restore();
  }
}
const squash = (t, t0, a = .16) => t < t0 ? 0 : a * Math.exp(-(t - t0) * 6) * Math.sin((t - t0) * 22) * 1.5;

/* ---------- 分镜 1：开门见山 ---------- */
function shot1(g, s, t) {
  g.fillStyle = C.coral; g.fillRect(0, 0, W, H);
  const cx = W * (LAND ? .73 : .5), cy = H * (LAND ? .56 : .66), Rr = LONG * 1.2;
  g.save(); g.translate(cx, cy); g.rotate(t * .12);
  for (let i = 0; i < 16; i++) { g.rotate(TAU / 16); g.beginPath(); g.moveTo(0, 0); g.lineTo(Rr, -Rr * .098); g.lineTo(Rr, Rr * .098); g.closePath(); g.fillStyle = 'rgba(255,190,130,.20)'; g.fill(); }
  g.restore();
  const p = eOutBack(inv(-.12, .42, t), 1.2), b = Math.sin((t - .04) / .652 * TAU) * .008;
  disc(g, cx, cy, 440 * u * (.8 + .2 * p), C.butter); disc(g, cx, cy, 398 * u * (.8 + .2 * p), '#FFDD86');
  const foot = H * (LAND ? 1.12 : .985), sc = (LAND ? 1.02 : .98) * u / 1.25;
  sprite(g, s.couple, cx, foot + (1 - p) * 200 * u, sc, { rot: b, sy: 1 + b });
  // 彩纸
  for (let i = 0; i < 46; i++) {
    const a = hash2(i, 1) * TAU, v = (.4 + hash2(i, 2)) * 1150 * u, tt = t + .16, x = cx + Math.cos(a) * v * (1 - Math.exp(-2.2 * tt)), y = cy - 120 * u + Math.sin(a) * v * (1 - Math.exp(-2.2 * tt)) + 170 * u * tt * tt;
    g.save(); g.translate(x, y); g.rotate(i + t * 4 * (hash2(i, 4) - .5)); g.scale(1, Math.cos(t * 6 + i)); g.fillStyle = [C.cream, C.butter, '#8FD0C4', '#FFB59A'][i % 4]; g.fillRect(-13 * u, -8 * u, 26 * u, 16 * u); g.restore();
  }
  // 标题：一个字一个字盖上来
  const S = (LAND ? 196 : 232) * u, rows = LAND ? ['我们要', '结婚了'] : ['我们要', '结婚了'], tx = LAND ? W * .29 : W * .5, ty = LAND ? H * .44 : H * .155; let k = 0;
  rows.forEach((r, j) => [...r].forEach((c, i) => {
    const q = eOutBack(inv(-.1 + k * .055, .16 + k * .055, t), 1.8), x = tx + (i - 1) * S * 1.06, y = ty + j * S * 1.2; k++;
    g.save(); g.translate(x, y + Math.sin(t * 4.8 + k) * 5 * u); g.rotate((hash2(k, 8) - .5) * .13); g.scale(q, q);
    txt(g, c, 6 * u, S * .36 + 9 * u, font(900, S), 'rgba(140,35,25,.45)'); txt(g, c, 0, S * .36, font(900, S), C.cream); g.restore();
  }));
}

/* ---------- 分镜 2、3：球场，镜头跟着球甩过去 ---------- */
const GX = LAND ? W * .68 : W * .60, BOYX = LAND ? W * .64 : W * .50;
function courtWorld(g, s, t) {
  const pan = eInOutCubic(inv(T.smash + .06, T.hit - .02, t)), D = LAND ? W * 1.25 : W * 1.9, drift = (t - 2) * 14 * u;
  const off = -D * (1 - pan) - drift;                      // 男生在左、女生在右
  const foot = H * (LAND ? .93 : .845), gs = (LAND ? .86 : 1.10) * u;
  g.save(); g.drawImage(s.court, -(s.court.width - W) * (1 - pan) * .92 - 40 * u - drift * .4, 0);
  const nx = off + D + GX - D * .5; net(g, nx - 70 * u, H * (LAND ? .60 : .62), nx + 90 * u, H * (LAND ? .56 : .60), 330 * u);
  leaves(g, t, 16, ['#F6B73C', '#F0913A', '#FFD25E', '#E8763F'], 41, H * .1, H * .96);
  // 女生
  const gx = off + D + GX, ready = t < T.smash - .05, bob = Math.sin(t * 9.6) * .012;
  if (gx > -900 * u && gx < W + 900 * u) {
    const wind = smooth(T.smash - .5, T.smash - .08, t), jump = t > T.smash - .05 ? Math.sin(Math.PI * inv(T.smash - .05, T.smash + .42, t)) * 60 * u : 0;
    shadow(g, gx, foot, 150 * u);
    // 挥拍的弧
    const a = inv(T.smash - .07, T.smash + .02, t), z = 1 - inv(T.smash + .05, T.smash + .28, t);
    if (a > 0 && z > 0) { g.save(); g.globalAlpha = z * .85; g.beginPath(); g.arc(gx - 30 * u, foot - 560 * gs, 400 * gs, -1.25, -1.25 - 2.3 * a, true); g.arc(gx - 60 * u, foot - 540 * gs, 330 * gs, -1.25 - 2.3 * a, -1.25, false); g.closePath(); g.fillStyle = '#FFF8E6'; g.fill(); g.restore(); }
    if (ready) sprite(g, s.ready, gx, foot, gs, { rot: wind * .10, sy: 1 + bob - wind * .045, sx: 1 - bob + wind * .03 });
    else sprite(g, s.smash, gx - 50 * u, foot - 26 * u - jump, gs, { rot: -.05 * (1 - inv(T.smash, T.smash + .4, t)) });
  }
  // 男生
  const bx = off + BOYX + drift, bs = (LAND ? .80 : 1.18) * u, q = squash(t, T.hit, .2);
  if (t > T.smash) {
    shadow(g, bx - 20 * u, foot, 190 * u);
    const wob = t > T.hit ? Math.sin((t - T.hit) * 9) * .045 * Math.exp(-(t - T.hit) * .9) : 0;
    sprite(g, s.hit, bx, foot, bs, { sy: 1 - q, sx: 1 + q * .7, rot: wob, ax: .5 });
    const hx = bx + 5 * u, hy = foot - 915 * bs;
    const e = t - T.hit;
    if (e > 0 && e < .42) { const r = eOutCubic(e / .42); g.save(); g.translate(hx, hy); for (let i = 0; i < 11; i++) { const a = -Math.PI + i / 10 * Math.PI; line(g, [[Math.cos(a) * (70 + 130 * r) * u, Math.sin(a) * (70 + 130 * r) * u], [Math.cos(a) * (110 + 190 * r) * u, Math.sin(a) * (110 + 190 * r) * u]], i % 2 ? C.coral : C.cream, 15 * u * (1 - r) + 1); } g.restore(); }
    if (e > .12) for (let i = 0; i < 5; i++) {              // 头顶转圈的小星星
      const a = t * 4.2 + i / 5 * TAU, k = eOutBack(clamp((e - .12) / .3)), x = hx + 14 * u + Math.cos(a) * 185 * u, y = hy - 34 * u + Math.sin(a) * 34 * u; g.save(); g.translate(x, y); g.rotate(a); const r = (17 + 8 * Math.sin(a)) * k * u;
      g.beginPath(); for (let j = 0; j < 10; j++) { const rr2 = j % 2 ? r * .45 : r * 1.25; g.lineTo(Math.cos(j / 10 * TAU) * rr2, Math.sin(j / 10 * TAU) * rr2); } g.closePath(); g.fillStyle = i % 2 ? '#FFFDF0' : C.coral; g.fill(); g.restore();
    }
  }
  g.restore();
  // 球：从上面落下来 → 被拍 → 飞过去 → 弹起
  const rk = [GX - 215 * gs - drift, foot - 985 * gs], hd = [BOYX + 6 * u, foot - 925 * bs - 30 * u], z = 1.35 * u;
  if (t < T.smash) { const p = inv(1.85, T.smash, t); shuttle(g, lerp(rk[0] - 60 * u, rk[0], p), lerp(-90 * u, rk[1], p * p), z, .25 * Math.sin(t * 5)); }
  else if (t < T.hit) { const p = inv(T.smash, T.hit, t), arc = Math.sin(Math.PI * p); const x = lerp(rk[0], hd[0], p) + (LAND ? -70 : 0) * u * arc, y = lerp(rk[1], hd[1], p) + (LAND ? 170 : 210) * u * arc; for (let i = 1; i < 6; i++) disc(g, x + i * 42 * u * arc, y - i * 5 * u, (22 - i * 3) * u, `rgba(255,250,235,${.4 - i * .06})`); shuttle(g, x, y, z * (1 + .35 * arc), 1.45 + p * -1.3); }
  else { const e = t - T.hit, x = hd[0] - 215 * u * e, y = hd[1] - (430 * e - 372 * e * e) * u * 1.15; shuttle(g, x, y, z * 1.05, -e * 5.2); s.lastY = y; }
}

/* ---------- 分镜 4：蹲下捡球 ---------- */
function shot4(g, s, t) {
  g.fillStyle = '#66A584'; g.fillRect(0, 0, W, H);
  g.drawImage(s.court4, 0, 0);
  leaves(g, t, 12, ['#F6B73C', '#F0913A', '#FFD25E'], 61, 0, H);
  const sc = (LAND ? .92 : 1.0) * u, foot = H * (LAND ? .92 : .76), cx = W * (LAND ? .60 : .5), near = eOutCubic(inv(T.land, T.land + .5, t)), gap = (LAND ? 230 : 236) * u - near * 24 * u;
  const nod = (k) => Math.sin(t * 3.4 + k) * .012, hop = squash(t, T.chat[0], .05) + squash(t, T.chat[2], .05);
  shadow(g, cx - gap, foot - 6 * u, 190 * u); shadow(g, cx + gap, foot - 6 * u, 200 * u);
  sprite(g, s.gp, cx - gap, foot - 18 * u, sc, { rot: nod(0), sy: 1 + hop }); sprite(g, s.bp, cx + gap, foot, sc, { rot: nod(1.6), sy: 1 - hop });
  // 球落在两人中间，弹两下
  const e = t - T.land, by = e < 0 ? -Math.pow(-e / .6, 1) * H * .95 : -Math.abs(Math.sin(e * 6.4)) * 120 * u * Math.exp(-e * 3.2);
  if (t < T.toss) { shadow(g, cx, foot + 34 * u, 44 * u); shuttle(g, cx, foot + 8 * u + by, 1.3 * u, e < 0 ? e * 6 : .5 * Math.exp(-e * 2) * Math.sin(e * 9) + smooth(0, .8, e) * 1.1); }
  // 手机上冒出来的气泡
  const hy = foot - (LAND ? 560 : 640) * u;
  const B = LAND ? [[-520, 0, C.peach, 1, 96], [420, -150, C.butter, -1, 100], [-62, -215, C.coral, 0, 92]] : [[-330, -215, C.peach, 1, 100], [350, -262, C.butter, -1, 104], [-20, -225, C.coral, 0, 108]];
  B.forEach(([x, y, c, d, r], i) => {
    const p = eOutBack(inv(T.chat[i], T.chat[i] + .3, t), 2.2); if (t < T.chat[i]) return;
    g.save(); g.translate(cx + x * u, hy + y * u + Math.sin(t * 3 + i * 2) * 8 * u); g.scale(p * u, p * u); g.rotate(d * -.05);
    if (d) { for (const [o, col] of [[9, 'rgba(40,70,55,.25)'], [0, c]]) { rr(g, -r * 1.15, -r * .7 + o, r * 2.3, r * 1.4, 38); g.fillStyle = col; g.fill(); g.beginPath(); g.moveTo(d * r * .5, r * .6 + o); g.lineTo(d * r * 1.02, r * 1.12 + o); g.lineTo(d * r * .95, r * .4 + o); g.closePath(); g.fill(); }
      if (i === 0) shuttle(g, 0, 16, 1.0, .5); else { for (let j = 0; j < 3; j++) disc(g, (j - 1) * 48, 0 + Math.sin(t * 9 - j) * 8, 14, C.ink); } }
    else heart(g, 0, 0, 5.2 * r / 92 * (1 + .07 * Math.sin((t - .04) / .652 * TAU)), c);
    g.restore();
  });
  for (let i = 0; i < 9; i++) { const e2 = t - T.chat[2] - i * .05; if (e2 < 0) continue; const k = eOutCubic(clamp(e2 / 1)); heart(g, cx + (hash2(i, 5) - .5) * 760 * u * k, hy + (-20 - 330 * k * (.4 + hash2(i, 6))) * u, (1.1 + hash2(i, 3)) * u, i % 2 ? C.cream : '#FF9C84', (hash2(i, 2) - .5)); }
}

/* ---------- 分镜 5：请柬 ---------- */
function plate(g, x, y, w, h, tm, nm, p, bob) {  // 翻分牌：上半片翻下来
  g.save(); g.translate(x, y); g.rotate(bob);
  rr(g, -w / 2, -h / 2 + 9 * u, w, h, 16 * u); g.fillStyle = 'rgba(120,55,35,.2)'; g.fill();
  const face = on => {
    rr(g, -w / 2, -h / 2, w, h, 16 * u); g.fillStyle = on ? C.coral : '#F9B79B'; g.fill(); if (!on) return;
    txt(g, tm, 0, h * .06, font(900, h * .43), C.cream); txt(g, nm, 0, h * .37, font(900, h * .25), '#FFE3A3');
  };
  const half = (top, on, k) => { g.save(); g.scale(1, k); g.beginPath(); g.rect(-w, top ? -h : 0, w * 2, h); g.clip(); face(on); g.restore(); };
  if (p >= 1) face(true); else if (p <= 0) face(false); else { half(true, true, 1); half(false, false, 1); if (p < .5) half(true, false, Math.max(.01, Math.cos(p * Math.PI))); else half(false, true, Math.max(.01, -Math.cos(p * Math.PI))); }
  for (const d of [-1, 1]) { disc(g, d * w * .27, -h / 2 + 3 * u, 8 * u, '#A93522'); line(g, [[d * w * .27, -h / 2 - 15 * u], [d * w * .27, -h / 2 + 5 * u]], '#FFF1D6', 6 * u); }
  g.restore();
}
function rise(g, t, t0, y, fn) { const p = eOutBack(inv(t0, t0 + .42, t), 1.25); if (t < t0) return; g.save(); g.globalAlpha = inv(t0, t0 + .15, t); g.translate(0, y + (1 - p) * 46 * u); fn(); g.restore(); }
function shot5(g, s, t) {
  g.drawImage(s.lake, 0, 0);
  const { lake: a, lawn: b, cx, foot } = L5, z = L5.s * u;
  for (let i = 0; i < 34; i++) { const y = lerp(a + 8 * u, b - 14 * u, hash2(i, 71)), x = hash2(i, 72) * W + Math.sin(t * .9 + i) * 16 * u, w = (22 + 60 * hash2(i, 73)) * u * (.6 + .4 * Math.sin(t * 1.8 + i * 2)); g.fillStyle = 'rgba(255,250,235,.6)'; g.fillRect(x - w / 2, y, w, 4 * u); }
  // 球网变成草坪上的花门
  const nw = (LAND ? 300 : 440) * u, ny = foot - (LAND ? 470 : 330) * u, nh = (LAND ? 420 : 285) * u;
  net(g, cx - nw, ny, cx + nw, ny, nh);
  for (let i = 0; i <= 14; i++) { const p = i / 14, x = cx - nw + 2 * nw * p, y = ny + Math.sin(p * Math.PI) * 22 * u; if (i < 14) disc(g, x + nw / 14, y + 12 * u, 8.5 * u, `rgba(255,214,104,${.55 + .45 * Math.sin(t * 3.5 + i * 1.9)})`); flower(g, x, y, (i % 2 ? 15 : 21) * u, [C.coral, C.ivory, C.butter][i % 3], i % 3 === 2 ? C.coral : C.butter, i + Math.sin(t * 1.2 + i) * .15); }
  for (const d of [-1, 1]) for (let i = 0; i < 6; i++) flower(g, cx + d * nw + Math.sin(i * 2.3) * 24 * u, ny - 6 * u + i * 19 * u, (25 - i * 2) * u, [C.coral, C.butter, C.ivory][i % 3], i % 3 === 1 ? C.coral : C.butter, i);
  lawnFlowers(g);
  const inn = eOutBack(inv(T.s5 + .2, T.s5 + .75, t), 1.1), sway = Math.sin((t - .04) / 1.304 * TAU) * .009, sq = squash(t, T.head, .05);
  shadow(g, cx - 10 * u, foot - 26 * z, 330 * z);
  const cs = z / 1.25, cf = foot + (1 - inn) * 260 * u;
  sprite(g, s.couple, cx, cf, cs, { rot: sway * .8, sy: 1 - sq + sway * .5, sx: 1 + sq * .6 });
  // 球最后又落在他头上
  const hx = cx + (548 - 450) * z, hy = foot - (1000 - 96) * z;
  { const p = inv(T.s5 + .1, T.head, t), e = t - T.head;
    if (e < 0) shuttle(g, lerp(W * .5, hx, eInOutCubic(p)), lerp(H * .42, hy, p) - Math.sin(Math.PI * p) * H * (LAND ? .26 : .20) , 1.25 * u * lerp(1.25, 1, p), Math.PI * 2 * (1 - p) * 1.2);
    else shuttle(g, hx + sway * 850 * z, hy - 6 * z - Math.abs(Math.sin(e * 6)) * 60 * u * Math.exp(-e * 3.6), 1.12 * u, Math.sin(t * 2.4) * .07 + .35 * Math.exp(-e * 2.6) * Math.sin(e * 9)); 
    if (e > 0) for (let i = 0; i < 5; i++) { const q = ((t - T.head) * .28 + i / 5) % 1; if (e * .28 + i / 5 < 1 && i) continue; g.globalAlpha = Math.sin(Math.PI * q) * .9; heart(g, cx + (Math.sin(i * 2.4 + q * 3) * 60 - 20) * u, hy + (90 - 190 * q) * u, 1.25 * u, i % 2 ? C.coral : '#FF9C84', Math.sin(q * 6 + i) * .2); g.globalAlpha = 1; } }
  leaves(g, t, 9, ['#FFB59A', C.butter, '#FFFDF6'], 91, a - 60 * u, LAND ? b + 40 * u : H);
  // 文字
  const X = L5.tx, Y = LAND ? { kick: 106, name: 220, date: 394, plate: 532, place: 706, rsvp: 1018 } : { kick: 204, name: 330, date: 600, plate: 766, place: 948, rsvp: 1044 };
  const nS = 100 * u, dS = (LAND ? 140 : 150) * u;
  rise(g, t, T.names - .15, Y.kick * u, () => { const S = 46 * u; txt(g, TX.title, X, 0, font(900, S), C.coral); g.font = font(900, S); const w = g.measureText(TX.title).width / 2 + 26 * u; for (const d of [-1, 1]) line(g, [[X + d * w, -16 * u], [X + d * (w + 45 * u), -22 * u], [X + d * (w + 90 * u), -14 * u]], C.coral, 5 * u); });
  rise(g, t, T.names, Y.name * u, () => {
    g.font = font(900, nS); const w = g.measureText(TX.groom).width, l = 42 * u, gp = 62 * u;
    txt(g, TX.groom, X - gp - w / 2, 0, font(900, nS), C.ink); txt(g, TX.bride, X + gp + w / 2, 0, font(900, nS), C.ink);
    heart(g, X, -30 * u, 2.7 * u * (1 + .08 * Math.sin((t - .04) / .652 * TAU)), C.coral);
    [...'新郎'].forEach((c, i) => txt(g, c, X - gp - w - l * .85, (-48 + i * 44) * u, font(700, 39 * u, SANS), '#9A5B4A')); [...'新娘'].forEach((c, i) => txt(g, c, X + gp + w + l * .85, (-48 + i * 44) * u, font(700, 39 * u, SANS), '#9A5B4A'));
  });
  rise(g, t, T.date, Y.date * u, () => {
    const big = '5 月 15 日', sm = 54 * u; g.font = font(900, dS); const wb = g.measureText(big).width; g.font = font(900, sm); const ws = g.measureText('2027 年').width;
    if (LAND) { const w3 = g.measureText('星期六').width + 36 * u, tot = ws + wb + w3 + 60 * u, x0 = X - tot / 2; txt(g, '2027 年', x0, 0, font(900, sm), C.ink, 'left'); txt(g, big, x0 + ws + 28 * u, 0, font(900, dS), C.coral, 'left'); tag(g, x0 + ws + wb + 60 * u + w3 / 2, -sm * .36, w3, sm, t); }
    else { const w3 = g.measureText('星期六').width + 36 * u, tot = wb + 34 * u + w3; txt(g, '2027 年', X, -dS * .98, font(900, 62 * u), C.ink); txt(g, big, X - tot / 2, 0, font(900, dS), C.coral, 'left'); tag(g, X + tot / 2 - w3 / 2, -sm * .7, w3, sm, t); }
  });
  const pw = 246 * u, ph = 164 * u, pg = 22 * u, lab = 62 * u, x0 = X - (pw * 3 + pg * 3 + lab) / 2;
  rise(g, t, T.plates[0] - .5, Y.plate * u, () => {
    [...'下午'].forEach((c, i) => txt(g, c, x0 + lab / 2, (-6 + i * 58) * u, font(900, 50 * u), C.ink));
    TX.times.forEach(([a1, b1], i) => plate(g, x0 + lab + pg + pw / 2 + i * (pw + pg), 0, pw, ph, a1, b1, inv(T.plates[i], T.plates[i] + .3, t), Math.sin(t * 1.9 + i * 1.3) * .007));
  });
  rise(g, t, T.place, Y.place * u, () => { txt(g, '青屿市 云栖湖酒店，湖边草坪', X, 0, font(900, (LAND ? 66 : 64) * u), C.ink); });
  rise(g, t, T.rsvp, Y.rsvp * u, () => txt(g, TX.rsvp, X, 0, font(LAND ? 900 : 700, 44 * u, SANS), LAND ? '#123429' : '#8A4437'));
}
function tag(g, x, y, w, sm, t) { g.save(); g.translate(x, y); g.rotate(-.04 + Math.sin(t * 2) * .01); rr(g, -w / 2, -sm * .72, w, sm * 1.44, sm * .3); g.fillStyle = C.butter; g.fill(); txt(g, '星期六', 0, sm * .36, font(900, sm), C.ink); g.restore(); }

scene({
  id: 'G-063', name: '羽毛球请柬', dur: 15, still: 13,
  fonts: ['900 100px "Noto Serif SC"', '700 60px "Noto Sans SC"'],
  text: JSON.stringify(TX) + '新郎新娘下午年月日星期六青屿市云栖湖酒店，湖边草坪。5:18',
  async init() {
    const [ready, smash, hit, gp, bp] = await Promise.all(['girl_ready', 'girl_smash', 'boy_hit', 'girl_phone', 'boy_phone'].map(n => loadImage(n + '.png')));
    const court4 = layer(W, H, 25, g => { g.fillStyle = '#66A584'; g.fillRect(0, 0, W, H); g.save(); g.translate(W / 2, H * .5); g.rotate(-.05); g.fillStyle = '#5C9A78'; g.fillRect(-W, H * .02, W * 2, H); g.fillStyle = '#FFF6E2'; g.fillRect(-W, H * .02, W * 2, 16 * u); g.fillRect(W * (LAND ? .36 : .30), -H, 16 * u, H * 2); g.restore(); }, .8);
    const paper = makePaper('#FFFFFF', { grain: 26, fiber: .5, blot: 6, seed: 4 });
    return { ready, smash, hit, gp, bp, court: makeCourtBg(Math.round(W * (LAND ? 1.8 : 2.2)), H), court4, lake: makeLakeBg(), couple: makeCouple(gp, bp), paper };
  },
  draw(ctx, t, s) {
    if (t < T.s2 + .02) shot1(ctx, s, t);
    else if (t < 5.72) {
      const p = eInOutCubic(inv(T.fall, 5.72, t));          // 球往下掉，镜头跟着往下摇
      ctx.save(); ctx.translate(0, -p * H); courtWorld(ctx, s, t); ctx.restore();
      if (p > 0) { ctx.save(); ctx.translate(0, (1 - p) * H); shot4(ctx, s, t); ctx.restore(); streaks(ctx, Math.sin(Math.PI * p) * .5, true); }
      streaks(ctx, Math.sin(Math.PI * inv(T.smash + .08, T.hit, t)) * .6, false);
    } else if (t < 8.36) {
      const p = eInOutCubic(inv(T.s5, 8.36, t));            // 球抛上天，镜头往上摇
      if (p < 1) { ctx.save(); ctx.translate(0, p * H); shot4(ctx, s, t); ctx.restore(); }
      if (p > 0) { ctx.save(); ctx.translate(0, -(1 - p) * H); shot5(ctx, s, t); ctx.restore(); streaks(ctx, Math.sin(Math.PI * p) * .5, true); }
    } else shot5(ctx, s, t);
    // 第一个转场：球冲着镜头飞来，羽毛盖满画面
    const w = inv(T.swing, T.s2, t), o = inv(T.s2, T.s2 + .26, t);
    if (t > .55 && t < T.s2) { const p = inv(.55, T.s2, t), k = 1.2 + 40 * Math.pow(p, 7); shuttle(ctx, lerp(-80 * u, W * .5, eOutCubic(clamp(p * 1.25))), lerp(H * (LAND ? .30 : .47), H * .5, p) - Math.sin(Math.PI * p) * (LAND ? 210 : 90) * u + 40 * u * k * inv(.7, 1, p), k * u, -5 * (1 - p)); }
    if (w > .75 || (o > 0 && o < 1)) { ctx.globalAlpha = o > 0 ? 1 - o : inv(.75, 1, w); ctx.fillStyle = '#FFFBF0'; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; }
    caption(ctx, TX.c1, t, T.s2 - .04, LAND ? 3.62 : T.hit - .02, 2); caption(ctx, TX.c2, t, T.hit + .02, T.fall + .14, 5); caption(ctx, TX.c3, t, 5.62, T.s5 + .12, 7);
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = .5; ctx.drawImage(s.paper, 0, 0, W, H); ctx.restore();
  },
});
