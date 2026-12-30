// G-061 价目表转活动片：三张生成的套餐照片裁进画布慢推，热气、价签、半价算账和 1 月日历都由代码画，换镜用一块推入的面板，末帧接回首帧
const RED = '#B22D1E', DEEP = '#8E2014', CREAM = '#FBF2DF', CARD = '#FFFAEE', INK = '#3B241A', SUB = '#6B4A3A', GOLD = '#FFD46A';
const B = .6983;                                           // 配乐一拍
const CUT = [0, 3 * B, 7 * B, 11 * B, 15 * B], END = 15, WIPE = .36, BACK = END - WIPE;
const SETS = [
  { img: 'set1.jpg', who: '一人食', name: '葱油鸡腿饭套餐', items: ['葱油鸡腿饭、溏心蛋、紫菜汤'], price: 32, f0: [.52, .5], steam: [[.52, .36, 1], [.2, .24, .7]] },
  { img: 'set2.jpg', who: '两人份', name: '番茄牛腩锅套餐', items: ['番茄牛腩锅、清炒时蔬、', '米饭 2 碗、酸梅汤 2 杯'], price: 88, f0: [.5, .7], steam: [[.5, .5, 1.3], [.36, .26, .5]] },
  { img: 'set3.jpg', who: '四人份', name: '砂锅鱼头套餐', items: ['砂锅鱼头、小炒黄牛肉、', '清炒时蔬、米饭 4 碗'], price: 168, f0: [.5, .35], steam: [[.5, .36, 1.3], [.28, .68, .6]] },
];
const DAYS = [9, 10, 16, 17, 23, 24, 30, 31];              // 2027-01-09 至 01-31 的周六、周日
const RULES = ['仅限堂食，外卖不参加', '每桌限享一次', '不与店内其他优惠同时使用'];
const F = (w, s) => `${w} ${s}px 'Noto Sans SC'`, K = s => `400 ${s}px 'ZCOOL KuaiLe'`;

function txt(c, s, x, y, font, color, align = 'left') { c.font = font; c.fillStyle = color; c.textAlign = align; c.textBaseline = 'alphabetic'; c.fillText(s, x, y); return c.measureText(s).width; }
// 数字大、「元」小，整体按 align 对齐
function money(c, n, x, y, size, color, align = 'left') {
  const us = size * .5, gap = size * .08; c.font = F(900, size); const a = c.measureText(String(n)).width; c.font = F(900, us); const b = c.measureText('元').width;
  const w = a + gap + b, x0 = align === 'center' ? x - w / 2 : align === 'right' ? x - w : x;
  txt(c, String(n), x0, y, F(900, size), color); txt(c, '元', x0 + a + gap, y, F(900, us), color); return w;
}
// 以 (x,y) 为中心弹出
function pop(c, x, y, p, fn, rot = 0, from = .6) { if (p <= 0) return; c.save(); c.globalAlpha *= clamp(p * 3); c.translate(x, y); c.rotate(rot); const k = lerp(from, 1, eOutBack(p)); c.scale(k, k); c.translate(-x, -y); fn(); c.restore(); }
function rise(c, p, fn, dy = 36) { if (p <= 0) return; c.save(); c.globalAlpha *= clamp(p * 1.6); c.translate(0, dy * (1 - eOutCubic(p))); fn(); c.restore(); }

function steam(c, x, y, w, t, k, puff) {
  c.save(); c.globalCompositeOperation = 'screen';
  for (let i = 0; i < 9; i++) {
    const per = 2.6, a = (t / per + i / 9) % 1, sx = (hash1(i * 7 + 1) - .5) * w * .7, r = w * (.1 + .2 * a);
    const px = x + sx + Math.sin(t * 1.3 + i * 2.1 + a * 3) * w * .09, py = y - a * w * .85;
    c.globalAlpha = Math.sin(a * Math.PI) ** 1.4 * .26 * k; c.drawImage(puff, px - r * .75, py - r * 1.4, r * 1.5, r * 2.8);
  }
  c.restore();
}
function redBack(c, s) { c.fillStyle = s.redG; c.fillRect(0, 0, W, H); }
function sticker(c, x, y, r) {
  c.beginPath(); for (let i = 0; i < 36; i++) { const a = i / 36 * TAU, q = i % 2 ? r : r * .9; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath();
  c.fillStyle = GOLD; c.fill(); txt(c, '半价', x, y + r * .27, F(900, r * .74), RED, 'center');
}
function plate(c, s, x, y, r, t, z) {
  c.save(); c.shadowColor = 'rgba(50,8,2,.5)'; c.shadowBlur = 44; c.shadowOffsetY = 16; c.fillStyle = CREAM; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); c.restore();
  c.save(); c.beginPath(); c.arc(x, y, r * .95, 0, TAU); c.clip();
  const im = s.img[1], q = .345 * im.width / z; c.drawImage(im, .512 * im.width - q, .6 * im.width - q, q * 2, q * 2, x - r * .95, y - r * .95, r * 1.9, r * 1.9);
  steam(c, x, y - r * .05, r * 1.3, t + 5, .9, s.puff); c.restore();
}

// ── 1 开场：一锅变两锅，第二份盖上「半价」
function hook(c, s, t) {
  redBack(c, s);
  const m = eOutBack(inv(.12, .6, t), 1.1), st = inv(B, B + .3, t), z = 1 + .05 * t / CUT[1];
  const [cx, cy, dx, dy, r] = LAND ? [1436, 540, 164, 130, 288] : [540, 1150, 196, 150, 318];
  plate(c, s, cx + dx * m, cy + dy * m, r, t + 1, z);
  plate(c, s, cx - dx * m, cy - dy * m, r, t, z);
  pop(c, cx + dx + r * .5, cy + dy - r * .84, st, () => sticker(c, cx + dx + r * .5, cy + dy - r * .84, r * .44), .16 + .04 * Math.sin(t * 5), 2.2);
  const push = 1 + .035 * Math.sin(clamp((t - B) / .4) * Math.PI);
  const x = LAND ? 100 : W / 2, al = LAND ? 'left' : 'center';
  const Y = LAND ? [236, 440, 660, 800] : [250, 392, 610, 1722];
  txt(c, '阿满小馆', x, Y[0], K(LAND ? 92 : 92), CREAM, al);
  txt(c, '周末同款套餐', x, Y[1], F(900, LAND ? 104 : 104), CREAM, al);
  c.save(); c.translate(x, Y[2]); c.scale(push, push); txt(c, '第二份半价', 0, 0, F(900, LAND ? 164 : 192), GOLD, al); c.restore();
  const d = '1 月 9 日至 1 月 31 日  每周六、周日', fs = LAND ? 46 : 50; c.font = F(700, fs); const w = c.measureText(d).width + 60;
  const px = LAND ? x : x - w / 2; c.fillStyle = CREAM; rr(c, px, Y[3] - fs * 1.22, w, fs * 1.75, fs * .4); c.fill(); txt(c, d, px + 30, Y[3], F(700, fs), RED);
}

// ── 2–4 三个套餐：照片 + 价格 + 第二份半价算账
function setShot(c, s, t, i) {
  const d = SETS[i], D = 4 * B + WIPE, im = s.img[i], half = d.price / 2;
  c.fillStyle = CREAM; c.fillRect(0, 0, W, H);
  const [pw, ph] = LAND ? [1180, 1080] : [1080, 972], sh = im.height * .893, base = Math.min(im.width / pw, sh / ph);   // 只取图的上 89%
  const e = eOutCubic(inv(0, 1.5, t)), z = lerp(1.3, 1.0, e) + .045 * (t / D), fw = pw * base / z, fh = ph * base / z;
  const fx = lerp(d.f0[0], .5, e), fy = lerp(d.f0[1], .5, e), sx = (im.width - fw) * fx, sy = (sh - fh) * fy;
  c.save(); c.beginPath(); c.rect(0, 0, pw, ph); c.clip(); c.drawImage(im, sx, sy, fw, fh, 0, 0, pw, ph);
  for (const [ax, ay, k] of d.steam) steam(c, (ax * im.width - sx) / fw * pw, (ay * im.width - sy) / fh * ph, 330 * k * z, t + i * 3, .9, s.puff);
  c.restore();
  c.fillStyle = RED; LAND ? c.fillRect(pw, 0, 10, H) : c.fillRect(0, ph, W, 10);
  const x = LAND ? pw + 58 : 70, iw = W - x - (LAND ? 48 : 70);
  const y0 = LAND ? 96 : 1020;
  // 人数、名字、内容
  rise(c, inv(.12, .4, t), () => {
    if (LAND) { c.fillStyle = RED; rr(c, x, y0, 190, 72, 16); c.fill(); txt(c, d.who, x + 95, y0 + 53, F(900, 46), CREAM, 'center'); txt(c, d.name, x, y0 + 182, F(900, 88), INK); }
    else { c.fillStyle = RED; rr(c, x, y0 + 6, 190, 80, 16); c.fill(); txt(c, d.who, x + 95, y0 + 63, F(900, 48), CREAM, 'center'); txt(c, d.name, x + 220, y0 + 76, F(900, 88), INK); }
  });
  rise(c, inv(.28, .56, t), () => d.items.forEach((q, k) => txt(c, q, x, (LAND ? y0 + 258 : y0 + 160) + k * 64 + (d.items.length < 2 ? 28 : 0), F(700, LAND ? 47 : 50), SUB)));
  // 第一份 + 第二份
  const ty = LAND ? 448 : 1280, th = LAND ? 236 : 214, g = 24, tw = (iw - g) / 2, big = LAND ? 106 : 126;
  const ticket = (X, label, n, hot) => {
    c.fillStyle = hot ? '#FFE9B0' : CARD; rr(c, X, ty, tw, th, 22); c.fill(); c.strokeStyle = RED; c.lineWidth = 5; c.stroke();
    txt(c, label, X + tw / 2, ty + 64, F(900, 46), hot ? RED : INK, 'center'); money(c, n, X + tw / 2, ty + th - 38, big, RED, 'center');
  };
  pop(c, x + tw / 2, ty + th / 2, inv(.36, .66, t), () => ticket(x, '第一份', d.price, false));
  const p2 = inv(B + .1, B + .45, t);
  if (p2 > 0) {
    c.save(); c.beginPath(); c.rect(x + tw + g / 2, ty - 20, W, th + 40); c.clip(); c.translate(-(tw + g) * (1 - eOutBack(p2, 1.2)), 0); ticket(x + tw + g, '第二份半价', half, true); c.restore(); }
  pop(c, x + tw + g / 2, ty + th / 2, inv(B + .35, B + .6, t), () => { const X = x + tw + g / 2, Y = ty + th / 2; c.fillStyle = RED; c.beginPath(); c.arc(X, Y, 31, 0, TAU); c.fill(); c.fillStyle = CREAM; c.fillRect(X - 17, Y - 4, 34, 8); c.fillRect(X - 4, Y - 17, 8, 34); });
  // 两份一共、省多少
  const sy0 = ty + th + 26, shh = LAND ? 266 : 230, p3 = inv(2 * B, 2 * B + .32, t), beat = 1 + .025 * Math.sin(clamp((t - 3 * B) / .35) * Math.PI);
  pop(c, x + iw / 2, sy0 + shh / 2, p3, () => {
    c.fillStyle = RED; rr(c, x, sy0, iw, shh, 22); c.fill();
    const l = tw + g / 2, sz = big;
    txt(c, '两份一共', x + l / 2, sy0 + 68, F(900, 46), CREAM, 'center'); money(c, d.price + half, x + l / 2, sy0 + shh - (LAND ? 58 : 40), sz, CREAM, 'center');
    c.save(); const X = x + l + 4, w = iw - l - 20; c.translate(X + w / 2, sy0 + shh / 2); c.scale(beat, beat); c.translate(-X - w / 2, -sy0 - shh / 2);
    c.fillStyle = GOLD; rr(c, X, sy0 + 16, w, shh - 32, 14); c.fill();
    txt(c, '省', X + w / 2, sy0 + 74, F(900, 50), RED, 'center'); money(c, half, X + w / 2, sy0 + shh - (LAND ? 58 : 40), sz, RED, 'center'); c.restore();
  }, 0, .8);
}

// ── 5 日历圈出每个能用的日子，规则逐条落下
const DAY0 = .45, DSTEP = B / 4, RT = [.3, 1.35, 1.8, 2.25, 2.8];
function rules(c, s, t) {
  redBack(c, s);
  const [x, y, w, h] = LAND ? [96, 96, 800, 888] : [70, 168, 940, 740], hd = LAND ? 128 : 112;
  rise(c, inv(.02, .35, t), () => {
    c.fillStyle = CARD; rr(c, x, y, w, h, 30); c.fill();
    c.save(); rr(c, x, y, w, h, 30); c.clip(); c.fillStyle = GOLD; c.fillRect(x, y, w, hd); c.restore();
    txt(c, '2027 年 1 月', x + w / 2, y + hd * .68, F(900, 64), RED, 'center');
    const cw = (w - 50) / 7, X = k => x + 25 + cw * (k + .5), ry = y + hd + (LAND ? 74 : 62), rh = (y + h - ry - 24) / 5;
    '一二三四五六日'.split('').forEach((q, k) => txt(c, q, X(k), ry, F(900, 44), k > 4 ? RED : SUB, 'center'));
    for (let d = 1; d <= 31; d++) {
      const k = (d + 3) % 7, row = Math.floor((d + 3) / 7), cx = X(k), cy = ry + 24 + rh * (row + .5), j = DAYS.indexOf(d);   // 1 月 1 日是周五
      const on = j < 0 ? 0 : inv(DAY0 + j * DSTEP, DAY0 + j * DSTEP + .25, t);
      if (on > 0) { const pulse = 1 + .05 * Math.max(0, Math.sin((t - 2) * TAU / (2 * B) - j * .5)) * (t > 2 ? 1 : 0); pop(c, cx, cy, on, () => { c.fillStyle = RED; c.beginPath(); c.arc(cx, cy, Math.min(cw, rh) * .44 * pulse, 0, TAU); c.fill(); }, 0, .3); }
      txt(c, String(d), cx, cy + 17, F(on > 0 ? 900 : 400, 48), on > 0 ? CREAM : '#8A7264', 'center');
    }
  });
  const X = LAND ? 972 : 70, Y = LAND ? 150 : 986, R = LAND ? 852 : 940;
  rise(c, inv(.1, .4, t), () => txt(c, '周末同款套餐，第二份半价', X, Y, F(900, LAND ? 56 : 60), GOLD));
  rise(c, inv(RT[0], RT[0] + .3, t), () => {
    txt(c, '2027 年 1 月 9 日至 1 月 31 日', X, Y + 100, F(900, LAND ? 56 : 60), CREAM);
    txt(c, '每周六、周日', X, Y + 184, F(900, LAND ? 56 : 60), CREAM);
  });
  const y1 = Y + (LAND ? 244 : 226), gh = LAND ? 118 : 104;
  RULES.forEach((q, k) => rise(c, inv(RT[k + 1], RT[k + 1] + .3, t), () => {
    const yy = y1 + k * gh; c.fillStyle = CREAM; rr(c, X, yy, R, gh - 16, 18); c.fill();
    c.fillStyle = RED; c.beginPath(); c.arc(X + 48, yy + (gh - 16) / 2, 12, 0, TAU); c.fill();
    txt(c, q, X + 84, yy + (gh - 16) / 2 + 19, F(900, 54), RED);
  }));
  rise(c, inv(RT[4], RT[4] + .3, t), () => {
    const yy = y1 + 3 * gh + (LAND ? 100 : 84);
    txt(c, '阿满小馆', X, yy, K(LAND ? 92 : 84), CREAM);
    if (LAND) { txt(c, '青石巷 18 号', X + 400, yy - 6, F(700, 50), CREAM); txt(c, '营业时间 11:00–21:00', X, yy + 90, F(700, 50), CREAM); }
    else { txt(c, '青石巷 18 号', X + R, yy - 6, F(700, 50), CREAM, 'right'); txt(c, '营业时间 11:00–21:00', X, yy + 78, F(700, 50), CREAM); }
  });
}

// 换镜：下一镜整块推进来，前沿一道金边
function slide(c, p, fn) {
  if (p >= 1) return fn(); const q = 1 - eInOutCubic(p), dx = LAND ? W * q : 0, dy = LAND ? 0 : H * q;
  c.save(); c.translate(dx, dy); c.beginPath(); c.rect(0, 0, W, H); c.clip(); fn(); c.restore();
  c.fillStyle = GOLD; LAND ? c.fillRect(dx - 14, 0, 14, H) : c.fillRect(0, dy - 14, W, 14);
}
scene({
  id: 'G-061', name: '价目表转活动片', dur: END, still: 6.9,
  fonts: ["900 40px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "400 40px 'Noto Sans SC'", "400 40px 'ZCOOL KuaiLe'"],
  text: '阿满小馆周末同款套餐第二份半价一共省元加每六、日至年月营业时间青石巷号：–，五四三0123456789' + RULES.join('') + SETS.map(d => d.who + d.name + d.items.join('')).join(''),
  async init() {
    const img = []; for (const d of SETS) img.push(await loadImage(d.img));
    const puff = mk(128, 128), g = puff.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64);
    q.addColorStop(0, 'rgba(255,250,240,.9)'); q.addColorStop(.5, 'rgba(255,250,240,.35)'); q.addColorStop(1, 'rgba(255,250,240,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128);
    const redG = mk(2, 2).getContext('2d').createRadialGradient(W * .6, H * .5, 0, W * .6, H * .5, LONG * .75); redG.addColorStop(0, '#C23726'); redG.addColorStop(1, '#A02818');
    return { img, puff, redG };
  },
  draw(c, t, s) {
    c.imageSmoothingQuality = 'high';
    const shots = [u => hook(c, s, u), u => setShot(c, s, u, 0), u => setShot(c, s, u, 1), u => setShot(c, s, u, 2), u => rules(c, s, u)];
    let i = 0; while (i < 4 && t >= CUT[i + 1]) i++;
    const lt = t - CUT[i];
    if (i && lt < WIPE) { shots[i - 1](t - CUT[i - 1]); slide(c, lt / WIPE, () => shots[i](lt)); }
    else if (t > BACK) { shots[4](lt); slide(c, (t - BACK) / (WIPE - 1 / FPS), () => hook(c, s, 0)); }
    else shots[i](lt);
  },
});
