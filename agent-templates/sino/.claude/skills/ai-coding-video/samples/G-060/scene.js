// 怎么画的：一张剪纸湖景加八张剪纸贴纸，用代码做成立体书，镜头跟着团建当天的行程走，文字全部由代码排版
const DISP = 'ZCOOL KuaiLe', SANS = 'Noto Sans SC';
const C = { ink: '#1F3B34', cream: '#FFF8E7', red: '#E4472F', org: '#F58A1F', yel: '#FFCB3D', grn: '#2F7D4F', teal: '#1E8C9E', leaf: '#8DBF45' };
const T1 = 3.2, T2 = 5.85, T3 = 9.2;                    // 三次换场的时刻，跟旁白停顿对齐
let NOISE;
const pp = (t, a, d) => clamp((t - a) / d);
const pop = (t, a, d = .34) => t < a ? 0 : eOutBack(pp(t, a, d), 2);
const wob = (t, k, a = 1) => (noise1(stepT(t, 10) * 2.2 + k * 17.3) - .5) * 2 * a;   // 一拍二的纸片抖动

// 烘一张贴纸：画好 → 叠纸纹 → 带落影
function bake(w, h, fn, sh = 14) {
  const p = 40, a = mk(Math.ceil(w + p * 2), Math.ceil(h + p * 2)), g = a.getContext('2d');
  g.save(); g.translate(p, p); fn(g, w, h); g.restore();
  g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .5; g.fillStyle = g.createPattern(NOISE, 'repeat'); g.fillRect(0, 0, a.width, a.height);
  const b = mk(a.width, a.height), q = b.getContext('2d');
  q.shadowColor = 'rgba(20,45,35,.42)'; q.shadowBlur = sh; q.shadowOffsetX = sh * .35; q.shadowOffsetY = sh * .6; q.drawImage(a, 0, 0);
  b.cw = w; b.ch = h; return b;
}
const M = mk(4, 4).getContext('2d');
const wid = (s, font) => { M.font = font; return M.measureText(s).width; };
// 剪纸大字
function word(txt, size, fill, o = {}) {
  const f = `${o.wt || 900} ${size}px "${o.font || SANS}"`, bw = o.bw || size * .1, w = wid(txt, f) + bw * 2, h = size * 1.12 + bw * 2;
  return bake(w, h, g => {
    g.font = f; g.textBaseline = 'middle'; g.textAlign = 'center'; g.lineJoin = 'round'; g.lineWidth = bw * 2;
    g.strokeStyle = o.edge || '#FFFDF6'; g.strokeText(txt, w / 2, h / 2); g.fillStyle = fill; g.fillText(txt, w / 2, h / 2);
  }, size * .09 + 5);
}
// 纸条标签：segs = [[字, 颜色, 底色?], …]
function strip(segs, size, bg, o = {}) {
  const f = `900 ${size}px "${SANS}"`, px = size * .5, gap = size * .32, chip = size * .3;
  const ws = segs.map(s => wid(s[0], f) + (s[2] ? chip * 2 : 0)), w = ws.reduce((a, b) => a + b, 0) + gap * (segs.length - 1) + px * 2, h = size * 1.75;
  return bake(w, h, g => {
    g.fillStyle = '#FFFDF6'; rr(g, 0, 0, w, h, size * .34); g.fill();
    g.fillStyle = bg; rr(g, 6, 6, w - 12, h - 12, size * .26); g.fill();
    g.font = f; g.textBaseline = 'middle'; let x = px;
    segs.forEach((s, i) => {
      if (s[2]) { g.fillStyle = s[2]; rr(g, x, h * .17, ws[i], h * .66, size * .2); g.fill(); }
      g.fillStyle = s[1]; g.fillText(s[0], x + (s[2] ? chip : 0), h / 2 + size * .04); x += ws[i] + gap;
    });
  });
}
function badge(txt, r, bg, size, fg = '#FFFDF6') {      // 齿边圆贴
  return bake(r * 2, r * 2, g => {
    const star = (R, c) => { g.beginPath(); for (let i = 0; i < 64; i++) { const a = i / 64 * TAU, q = R * (i % 4 < 2 ? 1 : .93); g.lineTo(r + Math.cos(a) * q, r + Math.sin(a) * q); } g.closePath(); g.fillStyle = c; g.fill(); };
    star(r, '#FFFDF6'); star(r * .91, bg);
    const L = [].concat(txt); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `900 ${size}px "${SANS}"`;
    L.forEach((s, i) => g.fillText(s, r, r + (i - (L.length - 1) / 2) * size * 1.08));
  });
}
function put(ctx, c, x, y, s = 1, rot = 0, ay = .5, sx = 1) {   // 以贴纸中心（或 ay 处）为支点摆放
  if (s <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(s * sx, s);
  ctx.drawImage(c, -c.width / 2, -(c.height - c.ch) / 2 - c.ch * ay); ctx.restore();
}
// 立体书小人：从脚底翻起来；w 是宽度
function figure(ctx, c, x, y, w, t, t0, k, o = {}) {
  if (t < t0) return;
  const u = pop(t, t0, .36), s = w / c.cw, hop = o.hop ? Math.abs(Math.sin((t - t0) * o.hop)) * w * (o.hh || .05) : 0;
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = 'rgba(25,60,35,.20)'; ctx.beginPath(); ctx.ellipse(w * .03, -w * .02, w * .43 * clamp(u), w * .045, 0, 0, TAU); ctx.fill();
  ctx.translate(0, -hop); ctx.rotate(wob(t, k, o.sway ?? .022) + (o.rot || 0)); ctx.scale(s * (o.flip ? -1 : 1), s * Math.max(.02, u));
  ctx.drawImage(c, -c.width / 2, -(c.height - c.ch) / 2 - c.ch * .985); ctx.restore();
}
function disc(ctx, x, y, r, a) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.shadowColor = 'rgba(20,45,35,.35)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 10;
  for (const [q, c] of [[1.16, '#FFFDF6'], [1, C.org], [.72, '#FFA743'], [.62, C.org]]) { ctx.fillStyle = c; ctx.beginPath(); ctx.ellipse(0, 0, r * q, r * q * .42, 0, 0, TAU); ctx.fill(); ctx.shadowColor = 'transparent'; }
  ctx.restore();
}

// ---------- 湖景（坐标是原图 1536×920） ----------
function lake(ctx, s, t, cam, body) {
  let [cx, cy, z] = cam; const hw = W / 2 / z, hh = H / 2 / z;
  cx = clamp(cx, hw, 1536 - hw); cy = clamp(cy, hh, 920 - hh);
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-cx, -cy);
  ctx.drawImage(s.map, 0, 0, 1536, 920);
  ctx.save(); ctx.beginPath(); ctx.ellipse(770, 377, 515, 122, 0, 0, TAU); ctx.clip();           // 水面上漂着的纸条波纹
  for (let i = 0; i < 16; i++) {
    const y = 268 + hash1(i) * 215, x = 230 + ((hash1(i + 40) * 1100 + t * (14 + hash1(i + 9) * 16)) % 1100), w = 26 + hash1(i + 70) * 44, q = 1.6 + Math.sin(t * 3 + i) * .7;
    ctx.fillStyle = i % 3 ? 'rgba(235,250,250,.75)' : 'rgba(20,110,130,.45)'; ctx.beginPath(); ctx.ellipse(x, y, w / 2, q, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
  const X = -200 + t * 120, g = ctx.createRadialGradient(0, 0, 40, 0, 0, 260);                    // 云影扫过草坪
  g.addColorStop(0, 'rgba(20,70,40,.20)'); g.addColorStop(1, 'rgba(20,70,40,0)');
  ctx.save(); ctx.translate(X, 700); ctx.scale(1, .45); ctx.fillStyle = g; ctx.fillRect(-260, -260, 520, 520); ctx.restore();
  body && body(z); ctx.restore();
}
function birds(ctx, t, x, y, k) {
  for (let i = 0; i < 3; i++) {
    const u = Math.sin(stepT(t, 12) * 11 + i * 1.7) * 12 * k, bx = x + i * 62 * k, by = y + (i % 2) * 34 * k;
    ctx.fillStyle = '#FFFDF6'; ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(bx - 26 * k, by - 10 * k - u); ctx.lineTo(bx - 8 * k, by + 7 * k); ctx.lineTo(bx + 8 * k, by + 7 * k); ctx.lineTo(bx + 26 * k, by - 10 * k - u); ctx.closePath(); ctx.fill();
  }
}

// ---------- 1 哪天、去哪 ----------
function s1(ctx, s, t) {
  const p = t / T1;
  const P = LAND
    ? { cam: [768, 440 + p * 14, 1.26 + p * .05], hike: [330 + t * 16, 815, 250], bbq: [700, 800, 215], fam: [1010, 830, 190], fr: [1290, 830, 150] }
    : { cam: [770, 460 + p * 8, 2.1 + p * .06], hike: [630 + t * 7, 645, 190], bbq: [655, 815, 205], fam: [850, 815, 145], fr: [935, 680, 118] };
  lake(ctx, s, t, P.cam, () => {
    figure(ctx, s.hike, ...P.hike, t, .3, 1, { hop: 9, hh: .025 });
    figure(ctx, s.frisbee, ...P.fr, t, .15, 2, { hop: 5, hh: .2 });
    figure(ctx, s.bbq, ...P.bbq, t, .55, 3, {});
    figure(ctx, s.family, ...P.fam, t, .8, 4, { hop: 6, hh: .05 });
  });
  birds(ctx, t, lerp(-150, W * .6, t / 3), H * (LAND ? .07 : .105), 1);
  const Y = LAND ? [92, 268, 500, 268] : [222, 425, 822, 637];
  put(ctx, s.w.head, W / 2, Y[0] + wob(t, 9, 2), 1, wob(t, 8, .008));
  // 「4月17日」一个字一张纸，落到湖面上空
  const L = s.w.date, gap = LAND ? -26 : -30, tw = L.reduce((a, c) => a + c.cw + gap, -gap);
  let x = LAND ? W / 2 - (tw + 250) / 2 : W / 2 - tw / 2;
  L.forEach((c, i) => {
    const u = eOutBack(pp(t, -.3 + i * .05, .36), 1.5), b = Math.sin(t * 3 - i * .7) * 5;
    put(ctx, c, x + c.cw / 2, Y[1] - (1 - u) * 260 + b, 1, [-.05, .04, -.03, .05, -.04][i] + wob(t, i, .014)); x += c.cw + gap;
  });
  const bx = LAND ? x + 135 : W * .245;
  put(ctx, s.w.sat, bx, Y[3], pop(t, .95) * (1 + .05 * Math.sin(t * 6)), .1 * Math.sin(t * 2.4));
  const pl = pop(t, .42, .4);
  put(ctx, s.w.place, W / 2, Y[2] + Math.sin(t * 2.6) * 5, pl, -.018 + wob(t, 21, .006));
  put(ctx, s.w.time, LAND ? W / 2 : W * .63, LAND ? 650 : Y[3], pop(t, 1.2), .015 + wob(t, 25, .006));
  // 飞盘绕着画面飞，最后落到小人手里
  const f = pp(t, 0, 1.5), [ex, ey] = LAND ? [1600, 640] : [940, 1000];
  if (f < 1) disc(ctx, lerp(-80, ex, f), lerp(H * (LAND ? .72 : .51), ey, f) - Math.sin(f * Math.PI) * H * .03, LAND ? 64 : 62, -.25 + f * .5);
}

// ---------- 2 几点、在哪集合 ----------
function s2(ctx, s, t) {
  const l = t - T1, g0 = LAND ? 800 : 1330;
  ctx.drawImage(s.sky, 0, 0, W, H);
  const bg = (seed, base, col, k) => {                                                            // 剪纸楼群
    ctx.save(); ctx.shadowColor = 'rgba(20,60,70,.25)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 4; ctx.fillStyle = col; ctx.beginPath(); ctx.moveTo(-60, g0 + 20);
    let x = -60 - l * k, i = 0; while (x < W + 80) { const w = 90 + hash1(seed + i) * 120, h = base * (.45 + hash1(seed + i + 50) * .55); ctx.lineTo(x, g0 - h); ctx.lineTo(x + w, g0 - h); x += w; i++; }
    ctx.lineTo(W + 80, g0 + 20); ctx.fill(); ctx.restore();
  };
  bg(3, LAND ? 560 : 900, '#A9D9DC', 9); bg(200, LAND ? 380 : 560, '#7FC3C4', 20);
  ctx.fillStyle = C.leaf; ctx.fillRect(0, g0 - 26, W, 60); ctx.fillStyle = '#F2E3C4'; ctx.fillRect(0, g0 - 4, W, H);
  const ry = LAND ? 885 : 1445; ctx.fillStyle = '#5E6E6C'; ctx.fillRect(0, ry, W, LAND ? 200 : 235); ctx.fillStyle = '#FFFDF6'; ctx.fillRect(0, ry - 8, W, 10);
  if (!LAND) { ctx.fillStyle = '#F2E3C4'; ctx.fillRect(0, 1680, W, 300); ctx.fillStyle = C.leaf; ctx.fillRect(0, 1840, W, 100); }
  for (let i = -1; i < 14; i++) { ctx.fillStyle = C.yel; ctx.fillRect(i * 190 + 30, ry + (LAND ? 92 : 108), 100, 12); }
  const B = LAND ? [500, g0 + 30, 700] : [540, g0 + 30, 780];
  figure(ctx, s.lobby, ...B, t, 2.6, 1, { sway: .002 });
  // 8:30
  const cx = LAND ? 1040 : 180, cy = LAND ? 225 : 345, R = LAND ? 128 : 128, k = eInOutCubic(pp(t, 3.5, .85));
  put(ctx, s.clock, cx, cy, pop(t, 3.35), 0);
  if (t > 3.5) {
    const m = lerp(-20, 30, k) / 60 * TAU, h = (8 + lerp(-20, 30, k) / 60) / 12 * TAU;
    ctx.save(); ctx.translate(cx, cy); ctx.lineCap = 'round';
    for (const [a, len, w, c] of [[h, .46, 17, C.ink], [m, .72, 11, C.red]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a) * R * len, -Math.cos(a) * R * len); ctx.stroke(); }
    ctx.fillStyle = C.ink; ctx.beginPath(); ctx.arc(0, 0, 13, 0, TAU); ctx.fill(); ctx.restore();
  }
  put(ctx, s.w.t830, LAND ? 1430 : 605, cy, pop(t, 3.62), -.03 + wob(t, 31, .01));
  put(ctx, s.w.meet, LAND ? 1790 : 962, cy + 12, pop(t, 3.85), .1 + wob(t, 33, .02));
  put(ctx, s.w.lobby, B[0], LAND ? 190 : 655, pop(t, 4.5), -.015 + wob(t, 35, .006));
  put(ctx, s.w.busTag, LAND ? 1395 : 540, LAND ? 440 : 1706, pop(t, 5.0, .3), .01 + wob(t, 36, .006));
  // 大巴停稳 → 开走，有人追
  const go = eInCubic(pp(t, 5.3, .75)), [bx, by, bw] = LAND ? [1400, 1010, 640] : [610, 1610, 740];
  const arr = 1 - eOutCubic(pp(t, 3.55, .9)), X = bx - arr * W * 1.0 + go * W * .9;
  const run = pp(t, 4.95, 1.1), rx = LAND ? lerp(650, 1330, run) : lerp(120, 660, run);
  figure(ctx, s.bus, X, by + Math.abs(Math.sin(t * 16)) * -5, bw, t, 0, 5, { sway: .008, rot: -go * .06 });
  if (go > 0) for (let i = 0; i < 6; i++) { const q = (t * 2.2 + i / 6) % 1; ctx.fillStyle = `rgba(255,253,246,${.85 * (1 - q)})`; ctx.beginPath(); ctx.arc(X - bw * .52 - q * 190, by - 50 - q * 40 + (i % 3) * 14, 16 + q * 36, 0, TAU); ctx.fill(); }
  figure(ctx, s.run, rx, LAND ? 1040 : 1640, LAND ? 270 : 300, t, 4.95, 6, { hop: 15, hh: .13, flip: true, sway: .05 });
  put(ctx, s.w.late, LAND ? 900 : 745, LAND ? 640 : 985, pop(t, 5.12, .26), -.12 + wob(t, 38, .03));
}

// ---------- 3 去了玩什么 ----------
function s3(ctx, s, t) {
  const z0 = LAND ? 1.27 : 2.1;
  const cam = LAND
    ? keyAt([[5.7, [540, 450, 1.8]], [6.75, [580, 470, 1.8]], [7.15, [640, 583, 1.6]], [7.75, [670, 583, 1.6]], [8.2, [768, 452, z0]], [9.6, [768, 458, z0 * 1.03]]], t)
    : keyAt([[5.7, [690, 418, 2.32]], [6.75, [710, 422, 2.32]], [7.15, [705, 492, 2.32]], [7.75, [715, 492, 2.32]], [8.2, [770, 460, z0]], [9.6, [770, 460, z0 * 1.03]]], t);
  const P = LAND
    ? { hike: [450, 560, 235], hl: [470, 325], bbq: [670, 768, 235], bl: [670, 806], pad: [1020, 445, 215], fr: [1240, 775, 140], al: [1185, 806], pick: [1052, 640] }
    : { hike: [625, 552, 185], hl: [770, 205], bbq: [640, 752, 210], bl: [650, 776], pad: [890, 442, 180], fr: [925, 765, 122], al: [770, 827], pick: [800, 610] };
  lake(ctx, s, t, cam, () => {
    // 环湖 5 公里：虚线沿步道走一圈
    const q = eInOutCubic(pp(t, 6.25, 2.5)), a0 = LAND ? 2.0 : 1.75; ctx.save(); ctx.lineCap = 'round'; ctx.setLineDash([13, 13]);
    for (const [w, c] of [[11, '#FFFDF6'], [6.5, C.red]]) { ctx.strokeStyle = c; ctx.lineWidth = w; ctx.beginPath(); ctx.ellipse(770, 378, 587, 142, 0, a0, a0 - TAU * Math.max(.001, q), true); ctx.stroke(); }
    ctx.restore();
    const dx = clamp((t - 6) * (LAND ? 26 : 14), 0, 90);
    figure(ctx, s.paddle, P.pad[0] + Math.sin((t - 8) * 1.6) * 22, P.pad[1], P.pad[2], t, 8.38, 12, { sway: .05 });
    figure(ctx, s.hike, P.hike[0] + dx, P.hike[1], P.hike[2], t, 5.7, 11, { hop: 9, hh: .03 });
    figure(ctx, s.bbq, ...P.bbq, t, 6.95, 13, {});
    if (t > 7.1) for (let i = 0; i < 5; i++) { const u = (t * .8 + i / 5) % 1; ctx.fillStyle = `rgba(255,253,246,${.7 * Math.sin(u * Math.PI)})`; ctx.beginPath(); ctx.arc(P.bbq[0] - P.bbq[2] * .15 + Math.sin(u * 7 + i) * 9, P.bbq[1] - P.bbq[2] * .62 - u * 62, 5 + u * 10, 0, TAU); ctx.fill(); }
    figure(ctx, s.frisbee, ...P.fr, t, 7.92, 14, { hop: 5.5, hh: .24 });
    const lab = (c, [x, y], a, k) => put(ctx, c, x, y, pop(t, a) / z0, wob(t, k, .007));
    lab(s.w.am, P.hl, 6.15, 41); lab(s.w.noon, P.bl, 7.0, 42); lab(s.w.pm, P.al, 7.98, 43);
    put(ctx, s.w.pick, ...P.pick, pop(t, 8.72) / z0 * (1 + .04 * Math.sin(t * 9)), -.1 + wob(t, 44, .03));
  });
  put(ctx, s.w.bring, W / 2, LAND ? 88 : 225, eOutBack(pp(t, 8.15, .35)) , wob(t, 45, .005));
}

// ---------- 4 怎么报名 ----------
const ease01 = (t, a, d = .25) => eOutCubic(pp(t, a, d));
function phone(ctx, s, t, x, y, w) {
  const h = w * 1.62, r = w * .1;
  ctx.save(); ctx.translate(x, y); ctx.rotate(-.02 + wob(t, 51, .005));
  ctx.save(); ctx.shadowColor = 'rgba(90,50,0,.4)'; ctx.shadowBlur = 40; ctx.shadowOffsetX = 14; ctx.shadowOffsetY = 22; ctx.fillStyle = '#FFFDF6'; rr(ctx, -w / 2 - 12, -12, w + 24, h + 24, r + 12); ctx.fill(); ctx.restore();
  ctx.fillStyle = C.ink; rr(ctx, -w / 2, 0, w, h, r); ctx.fill();
  const m = w * .035; rr(ctx, -w / 2 + m, m, w - m * 2, h - m * 2, r * .72); ctx.clip(); ctx.fillStyle = '#EAF3EE'; ctx.fillRect(-w / 2, 0, w, h);
  const F = (sz, wt = 900) => ctx.font = `${wt} ${sz}px "${SANS}"`, k = w / 560;
  const head = (txt, dx) => { ctx.fillStyle = C.teal; ctx.fillRect(-w / 2 + dx, 0, w, 118 * k); ctx.fillStyle = '#fff'; F(46 * k); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, dx, 72 * k); };
  const card = (yy, hh, dx, c = '#FFFFFF') => { ctx.fillStyle = c; rr(ctx, -w / 2 + 40 * k + dx, yy * k, w - 80 * k, hh * k, 22 * k); ctx.fill(); };
  const L = (txt, yy, dx, c = C.ink, sz = 44) => { F(sz * k); ctx.fillStyle = c; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, -w / 2 + 68 * k + dx, yy * k); };
  const sl = eInOutCubic(pp(t, 11.78, .3)), a = -sl * w, b = (1 - sl) * w;
  if (sl < 1) {
    head('企业微信', a);
    [[160, 0], [310, 1], [460, 0], [610, 0], [760, 0]].forEach(([yy, on], i) => {
      card(yy, 126, a, on ? (t > 11.66 ? '#FFD977' : '#FFF0C4') : '#fff'); ctx.fillStyle = on ? C.org : ['#BFD9CF', '', '#C9DDE0', '#D9DCC6', '#BFD9CF'][i]; rr(ctx, -w / 2 + 64 * k + a, (yy + 24) * k, 78 * k, 78 * k, 18 * k); ctx.fill();
      if (on) { F(48 * k); ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.fillText('团建报名', -w / 2 + 170 * k + a, (yy + 65) * k); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-w / 2 + 103 * k + a, (yy + 38) * k); ctx.lineTo(-w / 2 + 130 * k + a, (yy + 86) * k); ctx.lineTo(-w / 2 + 76 * k + a, (yy + 86) * k); ctx.fill(); }
      else { ctx.fillStyle = '#DDE7E2'; rr(ctx, -w / 2 + 170 * k + a, (yy + 36) * k, 210 * k, 20 * k, 10 * k); ctx.fill(); rr(ctx, -w / 2 + 170 * k + a, (yy + 74) * k, 140 * k, 16 * k, 8 * k); ctx.fill(); }
    });
  }
  if (sl > 0) {
    head('团建报名', b);
    card(160, 124, b); L('我参加', 224, b); const c1 = ease01(t, 12.25);
    ctx.fillStyle = c1 > 0 ? C.grn : '#D5E0DA'; ctx.beginPath(); ctx.arc(w / 2 - 98 * k + b, 222 * k, 34 * k, 0, TAU); ctx.fill();
    if (c1 > 0) { ctx.strokeStyle = '#fff'; ctx.lineWidth = 10 * k; ctx.lineCap = ctx.lineJoin = 'round'; drawPartial(ctx, [[w / 2 - 114 * k + b, 223 * k], [w / 2 - 102 * k + b, 236 * k], [w / 2 - 82 * k + b, 209 * k]], c1); ctx.stroke(); }
    card(306, 124, b); L('带家属', 370, b); const n = t > 13.1 ? 1 : 0, bp = n ? 1 + .35 * (1 - ease01(t, 13.1, .3)) : 1;
    ctx.textAlign = 'center'; F(54 * k * bp); ctx.fillStyle = n ? C.red : '#8FA39A'; ctx.fillText(n + ' 名', w / 2 - 190 * k + b, 370 * k);
    ctx.fillStyle = C.org; ctx.beginPath(); ctx.arc(w / 2 - 98 * k + b, 368 * k, 34 * k, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillRect(w / 2 - 116 * k + b, 363 * k, 36 * k, 10 * k); ctx.fillRect(w / 2 - 103 * k + b, 350 * k, 10 * k, 36 * k);
    card(452, 170, b); L('有忌口、不适合', 508, b, '#5C746A', 42); L('徒步，在这备注', 568, b, '#5C746A', 42);
    const ok = t > 14.02, pr = t > 13.96 && t < 14.1 ? .95 : 1;
    ctx.save(); ctx.translate(b, 716 * k); ctx.scale(pr, pr); ctx.fillStyle = ok ? C.grn : C.red; rr(ctx, -w / 2 + 40 * k, -58 * k, w - 80 * k, 116 * k, 58 * k); ctx.fill();
    F(52 * k); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(ok ? '报名成功！' : '提交', 0, 3 * k); ctx.restore();
  }
  ctx.restore();
}
function finger(ctx, x, y, press, k) {
  ctx.save(); ctx.translate(x, y); if (press > 0 && press < 1) { ctx.strokeStyle = `rgba(228,71,47,${1 - press})`; ctx.lineWidth = 9; ctx.beginPath(); ctx.arc(0, 0, 20 + press * 62, 0, TAU); ctx.stroke(); }
  ctx.rotate(-.42); ctx.scale(k, k); ctx.shadowColor = 'rgba(60,30,0,.35)'; ctx.shadowBlur = 16; ctx.shadowOffsetX = 8; ctx.shadowOffsetY = 12;
  ctx.fillStyle = '#FFFDF6'; rr(ctx, -35, -10, 70, 215, 35); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.fillStyle = '#F6BE94'; rr(ctx, -27, -2, 54, 200, 27); ctx.fill();
  ctx.fillStyle = '#FFE3CC'; rr(ctx, -15, 6, 30, 36, 15); ctx.fill(); ctx.fillStyle = '#FFFDF6'; rr(ctx, -52, 146, 104, 150, 16); ctx.fill(); ctx.fillStyle = C.org; rr(ctx, -44, 154, 88, 134, 10); ctx.fill(); ctx.restore();
}
function s4(ctx, s, t) {
  ctx.fillStyle = C.yel; ctx.fillRect(0, 0, W, H);
  const px = LAND ? 1420 : 715, top = LAND ? 70 : 815, pw = LAND ? 560 : 590, py = LAND ? 520 : 1300;
  ctx.save(); ctx.translate(px, py); ctx.rotate(t * .09); ctx.fillStyle = '#FFDA6B'; for (let i = 0; i < 14; i++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, LONG * 1.2, i / 14 * TAU, (i + .5) / 14 * TAU); ctx.fill(); } ctx.restore();
  ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = .55; ctx.drawImage(s.paper, 0, 0, W, H); ctx.restore();
  const hill = (y0, amp, ph, c) => { ctx.save(); ctx.shadowColor = 'rgba(60,70,0,.3)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = -5; ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, H + 30); for (let x = 0; x <= W; x += 30) ctx.lineTo(x, y0 - Math.sin(x / W * 4 + ph) * amp); ctx.lineTo(W, H + 30); ctx.fill(); ctx.restore(); };
  hill(LAND ? 975 : 1700, 30, .4, C.leaf); hill(LAND ? 1030 : 1790, 22, 2.4, '#5FA04A');
  // 日历一页页撕到 9 日，再换成手机
  const out = eInCubic(pp(t, 10.6, .3));
  if (out < 1) {
    const cw = LAND ? 600 : 620, cx = LAND ? px : W / 2, cy = (LAND ? 215 : 900) + out * H;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(.03 + out * .3); const sc = pop(t, 9.28, .32); ctx.scale(sc, sc);
    put(ctx, s.cal[2], 0, 300);
    [0, 1].forEach(i => { const u = pp(t, 9.55 + i * .25, .34); if (u < 1) { ctx.save(); ctx.globalAlpha = 1 - u * u; put(ctx, s.cal[i], u * u * 420, 300 - Math.sin(u * 2.6) * 170, 1, u * .8); ctx.restore(); } });
    put(ctx, s.cal[3], 0, 300);
    ctx.restore();
  }
  // 左边（竖屏上边）的要点
  const X = LAND ? 545 : W / 2, Y = LAND ? [100, 268, 440, 628] : [205, 365, 530, 700];
  put(ctx, s.w.recap, X, Y[0], ease01(t, 9.35, .3), wob(t, 60, .004));
  put(ctx, s.w.dl1, X, Y[1], pop(t, 9.42), -.015 + wob(t, 61, .006));
  put(ctx, s.w.dl2, X, Y[2], pop(t, 9.72) * (1 + .018 * Math.sin(t * 5)), .012 + wob(t, 62, .006));
  put(ctx, s.w.app, X, Y[3], pop(t, 10.95), -.01 + wob(t, 63, .006));
  const fam = LAND ? [820, 1040, 300] : [212, 1735, 330];
  if (t > 10.65) phone(ctx, s, t, px, top + (1 - eOutBack(pp(t, 10.68, .42), 1.1)) * H, pw);
  figure(ctx, s.family, ...fam, t, 12.98, 15, { hop: 6, hh: .06 });
  put(ctx, s.w.kin, LAND ? 350 : 212, LAND ? 790 : 1240, pop(t, 13.02), -.03 + wob(t, 64, .01));
  const fr = pp(t, 13.62, .2); if (fr > 0) put(ctx, s.w.free, LAND ? 350 : 212, LAND ? 945 : 1040, lerp(2.2, 1, eOutCubic(fr)) * (1 + .03 * Math.sin(t * 7)), -.08 + wob(t, 65, .012));
  // 手指依次点：进入报名 → 我参加 → 加家属 → 提交
  if (t > 11.2) {
    const k = pw / 560, taps = [[11.7, 150, 375], [12.25, 184, 224], [13.1, 184, 370], [14.0, 165, 726]];
    const [fx, fy] = keyAt([[11.2, [220, 1100]], [11.62, [150, 378]], [11.8, [150, 378]], [12.18, [184, 224]], [12.4, [184, 224]], [13.02, [184, 370]], [13.25, [184, 372]], [13.92, [165, 726]], [14.15, [165, 726]], [14.75, [520, 1450]]], t);
    const near = taps.find(q => t >= q[0] - .1 && t < q[0] + .4), dn = near ? Math.sin(clamp((t - near[0] + .1) / .2) * Math.PI) : 0;
    finger(ctx, px + fx * k, top + fy * k + 6 - dn * 4, near ? pp(t, near[0], .4) : 0, .84 - dn * .06);
  }
  if (t > 14.02) {                                                                                // 纸屑
    const l = t - 14.02; for (let i = 0; i < 90; i++) {
      const a = -Math.PI / 2 + (hash1(i) - .5) * 2.6, v = 700 + hash1(i + 200) * 1000, x = px + Math.cos(a) * v * l * .75, y = top + pw * 1.29 + Math.sin(a) * v * l + 900 * l * l;
      ctx.save(); ctx.translate(x, y); ctx.rotate(i + l * 7); ctx.scale(1, Math.cos(l * 9 + i)); ctx.fillStyle = [C.red, C.teal, C.grn, '#FFFDF6', C.org][i % 5]; ctx.fillRect(-11, -7, 22, 14); ctx.restore();
    }
  }
}

// 撕纸边换场：新画面从左边（或下边）推进来
function tear(ctx, u, vertical, draw) {
  const n = 40, e = [], d = vertical ? lerp(H + 60, -60, u) : lerp(-60, W + 60, u);
  for (let i = 0; i <= n; i++) { const j = (hash1(i * 3 + 7) - .5) * 46; e.push(vertical ? [i / n * W, d + j] : [d + j, i / n * H]); }
  const path = o => { ctx.beginPath(); e.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](vertical ? x : x + o, vertical ? y - o : y)); vertical ? (ctx.lineTo(W, H + 90), ctx.lineTo(0, H + 90)) : (ctx.lineTo(-90, H), ctx.lineTo(-90, 0)); ctx.closePath(); };
  ctx.save(); ctx.shadowColor = 'rgba(20,45,35,.45)'; ctx.shadowBlur = 30; path(18); ctx.fillStyle = '#FFFDF6'; ctx.fill(); ctx.restore();
  ctx.save(); path(0); ctx.clip(); draw(); ctx.restore();
}

scene({
  id: 'G-060', name: '剪纸立体书通知', dur: 15, still: 2.6,
  fonts: [`400 100px "${DISP}"`, `900 60px "${SANS}"`],
  text: '2027春季团建人力资源部4月17日周六青禾湖露营地9:00–17:008:30集合公司一楼大堂统一乘大巴前往过时不候！上午环湖徒步5公里中午草坪烧烤下午飞盘或桨板二选一自备运动鞋·防晒换洗衣物4月9日（周五）18:00前报名企业微信「团建报名」里填可带1名家属全部免费我参加有忌口、不适合，在这备注提交成功费用承担同样0123456789',
  async init() {
    NOISE = mk(256, 256); const g = NOISE.getContext('2d'), d = g.createImageData(256, 256), R = mulberry32(5);
    for (let i = 0; i < 65536; i++) { const v = R() < .5 ? 0 : 255; d.data.set([v, v, v, R() * 26], i * 4); } g.putImageData(d, 0, 0);
    const s = { map: await loadImage('map.jpg'), w: {} };
    for (const n of ['bus', 'lobby', 'hike', 'run', 'bbq', 'frisbee', 'paddle', 'family']) { const im = await loadImage(n + '.png'); s[n] = bake(im.width, im.height, q => q.drawImage(im, 0, 0), 20); }
    s.sky = makePaper('#D8EFEF', { seed: 4, grain: 10, fiber: 0, blot: 4 }); s.paper = makePaper('#FFFFFF', { seed: 6, grain: 12, blot: 8 });
    const w = s.w, wh = '#FFFDF6';
    w.head = strip([['2027 春季团建', wh], ['人力资源部', C.red, wh]], LAND ? 50 : 50, C.red);
    w.date = [...'4月17日'].map((c, i) => word(c, LAND ? 250 : 222, i === 1 || i === 4 ? C.org : C.red));
    w.sat = badge('周六', LAND ? 128 : 106, C.teal, LAND ? 92 : 78);
    w.place = word('青禾湖露营地', LAND ? 150 : 146, C.grn);
    w.time = strip([['9:00–17:00', C.ink]], LAND ? 60 : 68, C.cream);
    s.clock = bake(290, 290, q => { for (const [r, c] of [[145, wh], [131, C.org], [112, C.cream]]) { q.fillStyle = c; q.beginPath(); q.arc(145, 145, r * .95, 0, TAU); q.fill(); } q.fillStyle = C.ink; for (let i = 0; i < 12; i++) { q.save(); q.translate(145, 145); q.rotate(i / 12 * TAU); q.fillRect(-4, -102, 8, i % 3 ? 10 : 20); q.restore(); } });
    w.t830 = word('8:30', LAND ? 240 : 232, C.red); w.meet = badge('集合', LAND ? 98 : 92, C.teal, LAND ? 70 : 64);
    w.lobby = word('公司一楼大堂', LAND ? 108 : 132, C.grn); w.busTag = strip([['统一乘大巴前往', C.ink]], LAND ? 62 : 62, C.cream); w.late = word('过时不候！', LAND ? 100 : 104, C.red);
    const z = LAND ? 54 : 52;
    w.am = strip([['上午', wh, C.teal], ['环湖徒步 5 公里', C.ink]], z, C.cream); w.noon = strip([['中午', wh, C.org], ['草坪烧烤', C.ink]], z, C.cream);
    w.pm = strip([['下午', wh, C.red], ['飞盘 / 桨板', C.ink]], z, C.cream); w.pick = badge('二选一', LAND ? 98 : 100, C.red, 52);
    w.bring = strip([['自备', wh, C.grn], ['运动鞋 · 防晒 · 换洗衣物', C.ink]], LAND ? 46 : 46, C.cream);
    w.recap = strip([['4月17日（周六）9:00–17:00', wh], ['青禾湖露营地', C.grn, wh]], 42, C.grn);
    w.dl1 = word('4月9日（周五）', LAND ? 118 : 116, C.ink); w.dl2 = word('18:00 前报名', LAND ? 152 : 150, C.red);
    w.app = strip([['企业微信', wh], ['「团建报名」', C.teal, wh], ['里填', wh]], LAND ? 58 : 58, C.teal);
    w.kin = strip([['可带 1 名家属', C.ink]], LAND ? 58 : 48, C.cream); w.free = word('全部免费！', LAND ? 104 : 72, C.red);
    const page = n => bake(560, 600, q => { q.fillStyle = wh; rr(q, 0, 0, 560, 600, 26); q.fill(); q.fillStyle = C.ink; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `900 360px "${SANS}"`; q.fillStyle = n === 9 ? C.red : C.ink; q.fillText(n, 280, 330); q.font = `900 62px "${SANS}"`; q.fillStyle = C.ink; q.fillText({ 7: '周三', 8: '周四', 9: '周五' }[n], 280, 545); }, 18);
    s.cal = [page(7), page(8), page(9), bake(560, 600, q => { q.fillStyle = C.red; rr(q, 0, 0, 560, 124, 26); q.fill(); q.fillStyle = wh; q.font = `900 66px "${SANS}"`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText('4月', 280, 66); for (const x of [110, 450]) { q.beginPath(); q.arc(x, 62, 18, 0, TAU); q.fill(); } }, 6)];
    return s;
  },
  draw(ctx, t, s) {
    ctx.clearRect(0, 0, W, H);
    if (t < T1 + .62) {
      s1(ctx, s, t);
      const u = pp(t, T1 - .02, .6); if (u > 0) { const e = eInOutCubic(u); tear(ctx, e, false, () => s2(ctx, s, t)); figure(ctx, s.bus, lerp(-60, W + 60, e) + (LAND ? 260 : 240) - (1 - e) * 500, LAND ? 1060 : 1560, LAND ? 1000 : 900, t, 0, 5, { sway: .01, rot: -.03 }); }
    } else if (t < T2 + .4) {
      const e = eInOutCubic(pp(t, T2, .4));                                                       // 镜头跟着大巴横移到湖边
      ctx.save(); ctx.translate(-e * W, 0); s2(ctx, s, t); ctx.restore();
      if (e > 0) { ctx.save(); ctx.translate((1 - e) * W, 0); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip(); s3(ctx, s, t); ctx.restore(); }
    } else if (t < T3 + .4) {
      s3(ctx, s, t); const u = pp(t, T3, .4); if (u > 0) tear(ctx, eInOutCubic(u), true, () => s4(ctx, s, t));
    } else s4(ctx, s, t);
  },
});
