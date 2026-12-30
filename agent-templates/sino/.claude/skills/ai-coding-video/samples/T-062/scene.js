// T-062 错题讲解：从练习照片上揭下做错的算式贴在方格纸上，用按真实比例画的纸条比大小、切份数，再回到照片写出订正；照片、纸条和手写笔迹都用 Canvas 2D 画。
(() => {
const DUR = 42.4;
const OR = '#E8863A', BL = '#3F86C8', GR = '#8D9097', RED = '#D8402F', PEN = '#454A52';
const SANS = "'Noto Sans SC'";
const E = (a, b, t) => eInOutCubic(inv(a, b, t)), O = (a, b, t) => eOutCubic(inv(a, b, t)), Bk = (a, b, t) => t <= a ? 0 : eOutBack(inv(a, b, t), 1.3);

// ---------- 版面：整条长 L，正好 30 个方格，2、3、5、6 份都落在格线上 ----------
const L = LAND ? 1500 : 900, X0 = (W - L) / 2, CELL = L / 30, BH = LAND ? 190 : 300;
const R2 = LAND ? 715 : 1190, TOP = LAND ? 360 : 640, MID = LAND ? 520 : 900;
let R1 = TOP;                                                       // 第一条纸条的位置：只有它一条时放中间，第二条来了往上让（每帧按 t 重算）
const FS = LAND ? 70 : 84;                                         // 分数里的数字大小
const SLIP = { w: LAND ? 660 : 880, cy: LAND ? 158 : 340 }, BIG = { w: LAND ? 1060 : 980, cy: LAND ? 560 : 900 };

// ---------- 照片上的坐标（显示坐标 → 裁切后的像素） ----------
const K = 1.085, px = x => x * K, py = y => y * K - 530;
const CUTR = { x: px(336), y: py(922), w: 436 * K, h: 148 * K };     // 第 2 题算式
const Z = LAND ? 1.72 : 1.1;
const CAM = LAND
  ? { a: [px(690), py(965), 1.3], b: [px(640), py(990), 1.66], q4: [px(758), py(1645), 1.68], q2: [px(745), py(1000), 1.78] }
  : { a: [px(700), 990, .97], b: [px(690), 950, 1.04], q4: [px(708), 1075, 1.01], q2: [px(708), 1040, 1.02] };

// ---------- 手写笔迹：0–1 的小框里几个点，平滑成一笔 ----------
const G = {
  1: [[[.52, 0], [.42, 1]]],
  2: [[[.1, .2], [.38, 0], [.72, .12], [.66, .42], [.36, .72], [.08, .97], [.4, .96], [.8, .93]]],
  3: [[[.14, .1], [.5, 0], [.76, .16], [.62, .38], [.34, .46], [.66, .54], [.74, .8], [.44, 1], [.06, .9]]],
  5: [[[.26, .04], [.2, .42], [.52, .38], [.74, .62], [.62, .9], [.34, 1], [.06, .88]], [[.26, .04], [.78, .02]]],
  6: [[[.62, 0], [.3, .3], [.12, .68], [.28, .97], [.58, .95], [.7, .7], [.5, .52], [.24, .6], [.14, .74]]],
  '?': [[[.1, .24], [.28, .02], [.62, 0], [.8, .22], [.62, .46], [.44, .58], [.42, .76]], [[.4, .95], [.42, .97]]],
  '+': [[[.05, .52], [.85, .48]], [[.46, .14], [.43, .88]]],
  '=': [[[.05, .36], [.85, .32]], [[.05, .68], [.85, .64]]],
  '-': [[[0, .5], [1, .47]]],
  v: [[[0, .55], [.3, 1], [1, 0]]],
};
const curve = p => {
  if (p.length < 3) return p;
  const o = [];
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    for (let k = 0; k < 8; k++) { const u = k / 8, f = j => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u); o.push([f(0), f(1)]); }
  }
  o.push(p[p.length - 1]); return o;
};
function pen(c, pts, p, col, w) { if (p <= 0) return; c.strokeStyle = col; c.lineWidth = w; c.lineCap = c.lineJoin = 'round'; drawPartial(c, pts, clamp(p)); }
// 写一个字：(x,y) 左上角，h 高
function glyph(c, ch, x, y, h, p, col, w = h * .115, wd = h * .62) {
  const s = G[ch], n = s.length;
  s.forEach((q, i) => pen(c, curve(q.map(([a, b]) => [x + a * wd, y + b * h])), p * n - i, col, w));
}
// 手写分数，中心 (x,y)，数字高 h
function hfrac(c, a, b, x, y, h, p, col) {
  glyph(c, a, x - h * .3, y - h * 1.22, h, p * 3, col);
  pen(c, [[x - h * .52, y + 1], [x + h * .52, y - 1]], p * 3 - 1, col, h * .09);
  glyph(c, b, x - h * .3, y + h * .22, h, p * 3 - 2, col);
}
function frac(c, a, b, x, y, s, col, al = 1) {
  if (al <= 0) return;
  c.save(); c.globalAlpha *= al; c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = `900 ${s}px ${SANS}`;
  c.fillText(a, x, y - s * .6); c.fillText(b, x, y + s * .7); rr(c, x - s * .5, y - s * .045, s, s * .09, s * .04); c.fill(); c.restore();
}
function txt(c, s, x, y, size, col, al = 1, align = 'center') {
  if (al <= 0) return;
  c.save(); c.globalAlpha *= al; c.fillStyle = col; c.textAlign = align; c.textBaseline = 'middle'; c.font = `900 ${size}px ${SANS}`; c.fillText(s, x, y); c.restore();
}
// 彩纸条
function strip(c, x, y, w, h, col, tex, al = 1) {
  if (w <= 1 || al <= 0) return;
  c.save(); c.globalAlpha *= al;
  c.shadowColor = 'rgba(70,50,30,.32)'; c.shadowBlur = 14; c.shadowOffsetY = 6; c.fillStyle = col; rr(c, x, y, w, h, Math.min(7, w / 2)); c.fill();
  c.shadowColor = 'transparent'; c.clip(); c.globalAlpha *= .5; c.globalCompositeOperation = 'multiply'; c.drawImage(tex, 0, 0, Math.min(tex.width, w), Math.min(tex.height, h), x, y, w, h);
  c.globalCompositeOperation = 'source-over'; c.globalAlpha = .28 * al; c.fillStyle = '#fff'; c.fillRect(x, y, w, 4); c.restore();
}
function outline(c, y, p, al = 1) {                                 // 一整条的虚线框，从左画到右
  if (p <= 0 || al <= 0) return;
  c.save(); c.globalAlpha *= al; c.beginPath(); c.rect(X0 - 8, y - 8, (L + 16) * p, BH + 16); c.clip();
  c.fillStyle = 'rgba(255,255,255,.55)'; rr(c, X0, y, L, BH, 7); c.fill(); c.setLineDash([16, 11]); c.lineWidth = 4; c.strokeStyle = '#8B8576'; c.stroke(); c.restore();
}
function hatch(c, x, y, w, h, col, al) {
  if (al <= 0) return;
  c.save(); c.globalAlpha *= al; c.beginPath(); c.rect(x, y, w, h); c.clip(); c.fillStyle = rgba(hex2rgb(col), .16); c.fillRect(x, y, w, h);
  c.strokeStyle = col; c.lineWidth = 6; for (let k = -h; k < w; k += 26) { c.beginPath(); c.moveTo(x + k, y + h); c.lineTo(x + k + h, y); c.stroke(); } c.restore();
  c.save(); c.globalAlpha *= al; c.strokeStyle = col; c.lineWidth = 5; c.strokeRect(x, y, w, h); c.restore();
}
function mark(c, x0, x1, y, h, p, col) {                            // 荧光笔
  if (p <= 0) return;
  c.save(); c.globalCompositeOperation = 'multiply'; c.fillStyle = col; rr(c, x0, y - h / 2, (x1 - x0) * clamp(p), h, h * .3); c.fill(); c.restore();
}

scene({
  id: 'T-062', name: '错题讲解', dur: DUR, still: 31.7, fonts: [`900 60px ${SANS}`], text: '一半不一样大切成份差这么多0123456789+=/',
  async init() {
    const A = await loadAssets(), q = A.items.find(i => i.file === 'assets/vo.mp3').cues, photo = await loadImage('paper.jpg');
    const tex = makePaper('#ffffff', { w: 900, h: 280, grain: 34, fiber: 1, blot: 20, seed: 5 });
    const paper = makePaper('#FBF5E6', { grain: 9, fiber: .12, blot: 5, seed: 9 });
    const sheet = mk(W, H + 60), g = sheet.getContext('2d');
    g.drawImage(paper, 0, 0, W, H + 60); g.strokeStyle = 'rgba(96,150,180,.26)'; g.lineWidth = 2;
    for (let x = X0 % CELL; x < W; x += CELL) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, H + 60); g.stroke(); }
    for (let y = TOP % CELL; y < H + 60; y += CELL) { g.beginPath(); g.moveTo(0, y); g.lineTo(W, y); g.stroke(); }
    return { q, photo, tex, sheet };
  },
  draw(ctx, t, s) {
    const q = s.q; R1 = lerp(MID, TOP, E(q.two5 - .55, q.two5 + .15, t));
    ctx.imageSmoothingQuality = 'high';
    const up = E(1.45, 2.15, t), dn = E(q.q4 - .75, q.q4 - .1, t), sheetY = (1 - up + dn) * (H + 40);

    // ---------- 照片 ----------
    const cam = t < 10 ? keyAt([[0, CAM.a], [1.5, CAM.b]], t) : keyAt([[q.q4 - .6, CAM.q4], [q.know + .75, CAM.q4], [q.q2 - .15, CAM.q2]], t);
    const dz = t < 10 ? 1 + .012 * t : t < q.know + .75 ? 1 + .006 * (t - q.q4) : 1 + .006 * (q.know + .75 - q.q4) + .004 * (t - q.know - .75);
    const z = cam[2] * (LAND ? dz : 1 + (dz - 1) * .6), S = (x, y) => [(px(x) - cam[0]) * z + W / 2, (py(y) - cam[1]) * z + H / 2], u = K * z;
    if (sheetY > 0) {
      ctx.fillStyle = '#7a5636'; ctx.fillRect(0, 0, W, H);
      ctx.drawImage(s.photo, W / 2 - cam[0] * z, H / 2 - cam[1] * z, s.photo.width * z, s.photo.height * z);
      if (t < 10) {                                                // 圈出第 2 题
        const [cx, cy] = S(520, 993), pts = circlePts(cx, cy, 1, 70, -2.2, -2.2 + TAU * 1.06).map(([a, b], i) => [cx + (a - cx) * (278 + i * .16) * u, cy + (b - cy) * (98 + i * .1) * u]);
        pen(ctx, pts, E(.25, 1.05, t), RED, 7);
      } else this.back(ctx, t, q, S, u);
    }

    // ---------- 方格纸 ----------
    if (sheetY < H) {
      ctx.save(); ctx.translate(0, sheetY);
      ctx.shadowColor = 'rgba(30,18,8,.5)'; ctx.shadowBlur = 40; ctx.drawImage(s.sheet, 0, 0); ctx.shadowColor = 'transparent';
      const zk = E(q.yi - .2, q.notHalf + .3, t) * (1 - E(q.top - .85, q.top - .3, t)), zz = 1 + .1 * zk + .003 * Math.sin(t * 1.3), fx = X0 + L * .45, fy = R2 + BH / 2;
      ctx.save(); ctx.translate(lerp(W / 2, fx, zk), fy); ctx.scale(zz, zz); ctx.translate(-lerp(W / 2, fx, zk), -fy);
      this.bars(ctx, t, q, s.tex); ctx.restore(); ctx.restore();
    }

    // ---------- 揭下来的算式 ----------
    if (t > 1.2 && sheetY < H + 30) {
      const [ax, ay] = S(336 + 218, 922 + 74), k = E(1.25, 2.1, t), b = E(q.top - .75, q.top - .15, t) * (1 - E(q.diff - .75, q.diff - .15, t));
      const w = lerp(lerp(CUTR.w * z, SLIP.w, k), BIG.w, b), cx = lerp(ax, W / 2, k), cy = lerp(lerp(ay, SLIP.cy, k), BIG.cy, b) + (dn > 0 ? sheetY : 0);
      this.slip(ctx, t, q, s, cx, cy, w, inv(1.2, 1.5, t), (k * -.012 + Math.sin(t * 1.1) * .003) * (1 - b), b);
    }
  },

  slip(c, t, q, s, cx, cy, w, al, rot, big) {
    const h = w * CUTR.h / CUTR.w, k = w / 436, X = x => (x - 336 - 218) * k, Y = y => (y - 922 - 74) * k;
    c.save(); c.globalAlpha = al; c.translate(cx, cy); c.rotate(rot);
    c.shadowColor = 'rgba(60,40,20,.4)'; c.shadowBlur = 22; c.shadowOffsetY = 9; c.fillStyle = '#e4dcc8'; c.fillRect(-w / 2, -h / 2, w, h); c.shadowColor = 'transparent';
    c.drawImage(s.photo, CUTR.x, CUTR.y, CUTR.w, CUTR.h, -w / 2, -h / 2, w, h);
    c.fillStyle = 'rgba(240,205,120,.75)'; c.save(); c.translate(0, -h / 2); c.rotate(-.03); c.fillRect(-52, -15, 104, 30); c.restore();
    if (big > .02) {                                                // 上面加上面、下面加下面
      c.globalAlpha = al * clamp(big * 1.5);
      const a = E(q.top, q.top + .75, t), b = E(q.bottom, q.bottom + .75, t);
      mark(c, X(356), X(738), Y(962), 52 * k, a, 'rgba(255,214,92,.75)'); mark(c, X(356), X(738), Y(1033), 52 * k, b, 'rgba(150,205,245,.8)');
      const g = LAND ? 82 : 86, gy = LAND ? 40 : 60;
      const row = (str, y, p, col) => [...str].forEach((ch, i) => glyph(c, ch, (i - 2.5) * g * .92 + g * .12, y, g, p * 5 - i, col));
      row('1+1=2', -h / 2 - gy - g, inv(q.top + .1, q.top + 1, t), '#B07A00'); row('2+3=5', h / 2 + gy, inv(q.bottom + .1, q.bottom + 1, t), '#2B72AE');
    }
    c.restore();
  },

  bars(c, t, q, tex) {
    const dim = 1 - .92 * E(q.top - .75, q.top - .2, t) * (1 - E(q.diff - .75, q.diff - .2, t));
    const back = q.diff - .85;                                      // 讲完「上加上、下加下」，两块分开比
    const cut = i => q.cut + .1 + i * .4, open = E(q.cut + 2.1, q.cut + 2.5, t);
    const fly = i => E(q.five + i * .3, q.five + .55 + i * .3, t), flown = E(q.five + .45, q.five + .85, t);
    c.save(); c.globalAlpha = dim;

    // 一整条
    outline(c, R1, E(1.95, 2.6, t));
    const r2a = E(q.two5 + .1, q.two5 + .8, t) * (1 - E(back - .35, back, t)), r2b = E(q.cut - .35, q.cut + .1, t) * (1 - flown);
    outline(c, R2, 1, Math.max(r2a, r2b));

    // 一半的线
    const hl = E(q.isHalf - .1, q.isHalf + .45, t), ext = E(q.below, q.below + .7, t), ha = 1 - E(back - .35, back, t);
    const yb = lerp(R1 + BH + 26, R2 + BH + 26, ext);

    // 你写的 2/5
    const g5 = E(q.two5 + .35, q.two5 + 1.15, t);
    if (r2a > 0) {
      c.save(); c.globalAlpha *= r2a; strip(c, X0, R2, L * .4 * g5, BH, GR, tex);
      c.strokeStyle = 'rgba(90,86,78,.5)'; c.lineWidth = 3; for (let i = 1; i < 5; i++) { const p = O(q.two5 + .3 + i * .1, q.two5 + .6 + i * .1, t), x = X0 + L * i / 5; c.beginPath(); c.moveTo(x, R2); c.lineTo(x, R2 + BH * p); c.stroke(); }
      hfrac(c, 2, 5, X0 + L * .2, R2 + BH / 2, FS * 1.0, inv(q.two5 + .7, q.two5 + 1.3, t), '#fff');
      const gp = E(q.notHalf, q.notHalf + .3, t);
      hatch(c, X0 + L * .4, R2, L * .1, BH, RED, gp * (.8 + .2 * Math.cos((t - q.notHalf) * 7)));
      const qp = inv(q.less, q.less + .6, t);
      if (qp > 0) { c.save(); c.translate(X0 + L * .75, R2 + BH / 2); c.rotate(.05 * Math.sin((t - q.less) * 4)); glyph(c, '?', -BH * .24, -BH * .36, BH * .72, qp, RED, BH * .075); c.restore(); }
      c.restore();
    }

    // 二分之一、三分之一
    const inH = O(q.half - .1, q.half + .45, t), inT = Bk(q.third - .1, q.third + .45, t), drop = E(back, back + .6, t);
    const pop = 1 + .07 * Math.sin(Math.PI * inv(q.added, q.added + .5, t));
    const wob = Math.sin(inv(q.nocount, q.nocount + .7, t) * TAU * 2) * 9 * (t < q.nocount + .7 ? 1 : 0);
    if (t < q.cut) {
      if (inH > 0) { const x = lerp(-L * .55, X0, inH); strip(c, x, R1, L / 2, BH, OR, tex); frac(c, 1, 2, x + L / 4 + wob, R1 + BH / 2, FS, '#fff'); }
      if (inT > 0) {
        const x = lerp(lerp(W + 40, X0 + L / 2, Math.min(inT, 1)), X0, drop), y = lerp(R1, R2, drop), w = L / 3;
        c.save(); c.translate(x + w / 2, y + BH / 2); c.scale(pop, pop); strip(c, -w / 2, -BH / 2, w, BH, BL, tex); frac(c, 1, 3, wob, 0, FS, '#fff'); c.restore();
      }
    }
    // 比一半多出来的那截
    const mo = E(q.more, q.more + .4, t) * (1 - E(q.two5 - .3, q.two5, t));
    if (mo > 0) { c.save(); c.globalAlpha *= mo; pen(c, [[X0 + L / 2 + 6, R1 - 26], [X0 + L * 5 / 6 - 4, R1 - 26]], mo, RED, 10); pen(c, [[X0 + L * 5 / 6 - 28, R1 - 46], [X0 + L * 5 / 6 - 4, R1 - 26], [X0 + L * 5 / 6 - 28, R1 - 6]], inv(.6, 1, mo), RED, 8); c.restore(); }
    // 两块不一样大
    const df = E(q.diff, q.diff + .4, t) * (1 - E(q.cut - .35, q.cut, t));
    if (df > 0) {
      hatch(c, X0 + L / 3, R2, L / 6, BH, RED, df);
      c.save(); c.globalAlpha *= df; c.setLineDash([14, 10]); c.strokeStyle = RED; c.lineWidth = 5; for (const f of [1 / 3, 1 / 2]) { c.beginPath(); c.moveTo(X0 + L * f, R1 + BH); c.lineTo(X0 + L * f, R1 + BH + (R2 - R1 - BH) * df); c.stroke(); } c.restore();
      txt(c, '不一样大', X0 + L * .755, R2 + BH / 2, LAND ? 84 : 82, RED, df);
    }

    // 都切成六份
    if (t >= q.cut) {
      const gp = 7 * open, u = L / 6;
      const piece = (x, y, col, n, p) => { strip(c, x + gp / 2, y, u - gp, BH, col, tex); if (p > 0) txt(c, n, x + u / 2, y + BH / 2, FS * 1.35 * p, '#fff'); };
      const cnt = (at, i) => Bk(at + i * .26, at + .28 + i * .26, t);
      for (let i = 0; i < 3; i++) piece(X0 + i * u, R1 - 14 * Math.sin(Math.PI * inv(q.three + i * .26, q.three + .4 + i * .26, t)), OR, i + 1, cnt(q.three, i));
      const blue = () => {
      for (let i = 0; i < 2; i++) {
        const f = fly(i), y = lerp(R2, R1, f) - Math.sin(Math.PI * f) * 30 - 14 * Math.sin(Math.PI * inv(q.two + i * .26, q.two + .4 + i * .26, t));
        piece(lerp(X0 + i * u, X0 + (3 + i) * u, f), y, BL, f > .5 ? 4 + i : i + 1, cnt(q.two, i));
      }
      };
      if (t < q.five) blue();
      frac(c, 1, 2, X0 + L / 4, R1 + BH / 2, FS, '#fff', 1 - inv(q.cut + .2, q.cut + .5, t)); frac(c, 1, 3, X0 + L / 6, R2 + BH / 2, FS, '#fff', 1 - inv(q.cut + .2, q.cut + .5, t));
      // 刀线
      for (let i = 1; i < 6; i++) for (const [y, al] of [[R1, 1], [R2, 1 - flown]]) {
        const p = E(cut(i - 1) + (y === R2 ? .1 : 0), cut(i - 1) + .22 + (y === R2 ? .1 : 0), t); if (p <= 0) continue;
        const x = X0 + i * u; c.save(); c.globalAlpha *= al; c.strokeStyle = '#FBF5E6'; c.lineWidth = 7; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + BH * p); c.stroke();
        c.strokeStyle = '#6E685C'; c.lineWidth = 3; c.setLineDash([12, 9]); c.beginPath(); c.moveTo(x, y - 18); c.lineTo(x, y - 18 + (BH + 36) * p); c.stroke(); c.restore();
      }
      if (t >= q.five) blue();                                       // 飞过去的时候压在切线上面
      // 换个写法：1/2 = 3/6，1/3 = 2/6
      const eq = (a, b, d, e, y, p, col, al) => { if (p <= 0 || al <= 0) return; c.save(); c.globalAlpha *= al; const m = FS * .98, x = X0 + (LAND ? 210 : 190); frac(c, a, b, x - m * 1.7, y, m * .86, col, inv(0, .3, p)); txt(c, '=', x, y, m, col, inv(.3, .5, p)); frac(c, d, e, x + m * 1.7, y, m * .86, col, inv(.5, .9, p)); c.restore(); };
      const gy = LAND ? 80 : 116;
      eq(1, 2, 3, 6, R1 + BH + gy, inv(q.three + .5, q.three + 1.2, t), '#C4631A', 1 - flown); eq(1, 3, 2, 6, R2 + BH + gy, inv(q.two + .4, q.two + 1.1, t), '#2B72AE', 1 - E(q.five, q.five + .4, t));
      // 合起来
      const m = LAND ? 116 : 104, y = LAND ? 795 : 1330, st = m * (LAND ? 1.55 : 1.62), p = i => Bk(q.five + .75 + i * .17, q.five + 1.05 + i * .17, t);
      [[3, 6, '#C4631A'], '+', [2, 6, '#2B72AE'], '=', [5, 6, '#33363B']].forEach((v, i) => { const k = p(i); if (k <= 0) return; c.save(); c.translate(W / 2 + (i - 2) * st, y); c.scale(k * (i === 4 ? 1.22 + .02 * Math.sin(t * 5) : 1), k * (i === 4 ? 1.22 : 1)); typeof v === 'string' ? txt(c, v, 0, 0, m, '#6E685C') : frac(c, v[0], v[1], 0, 0, m, v[2]); c.restore(); });
    }

    if (hl > 0 && ha > 0) {
      c.save(); c.globalAlpha *= ha; c.strokeStyle = PEN; c.lineWidth = 6; c.setLineDash([18, 12]); c.beginPath(); c.moveTo(X0 + L / 2, R1 - 30); c.lineTo(X0 + L / 2, lerp(R1 - 30, yb, hl)); c.stroke();
      txt(c, '一半', X0 + L / 2, yb + 34, LAND ? 46 : 50, PEN, inv(.7, 1, hl)); c.restore();
    }
    c.restore();
  },

  // ---------- 回到照片：第 4 题做对的办法，用到第 2 题 ----------
  back(c, t, q, S, u) {
    const hi = (x0, x1, y, h, p, col) => { const a = S(x0, y), b = S(x1, y); mark(c, a[0], b[0], a[1], h * u, p, col); };
    const Y = 'rgba(255,214,92,.72)';
    hi(324, 394, 1650, 140, E(q.a, q.a + .4, t), Y); hi(662, 744, 1652, 154, E(q.b, q.b + .4, t), Y);
    const [ax, ay] = S(360, 1572), [bx, by] = S(700, 1566), p = E(q.a + .45, q.b + .15, t), arc = [];
    for (let i = 0; i <= 30; i++) { const k = i / 30; arc.push([lerp(ax, bx, k), lerp(ay, by, k) - Math.sin(Math.PI * k) * 62 * u]); }
    pen(c, arc, p, RED, 7);
    if (p > .98) pen(c, [[bx - 30, by - 22], [bx, by], [bx + 4, by - 38]], inv(q.b + .15, q.b + .35, t), RED, 7);
    const [ex, ey] = S(668, 1748), [fx, fy] = S(1130, 1756); pen(c, [[ex, ey], [(ex + fx) / 2, ey + 5], [fx, fy]], E(q.plus, q.plus + .5, t), RED, 7);
    const vx = LAND ? S(1160, 1615) : S(1000, 1470); glyph(c, 'v', vx[0], vx[1], (LAND ? 72 : 92) * u, inv(q.know, q.know + .4, t), RED, 11, (LAND ? 84 : 110) * u);
    // 第 2 题订正
    const t0 = q.q2, [sx, sy] = S(676, 1040), [tx, ty] = S(752, 948); pen(c, [[sx, sy], [tx, ty]], E(t0 - .1, t0 + .15, t), RED, 7);
    const h = 40 * u, w = (a, b) => inv(t0 + a, t0 + b, t), P = x => S(x, 994)[0], cy = S(0, 994)[1];
    hfrac(c, 3, 6, P(812), cy, h, w(.2, .6), '#C4631A'); glyph(c, '+', P(858), cy - h * .4, h * .8, w(.6, .72), PEN); hfrac(c, 2, 6, P(930), cy, h, w(.72, 1.1), '#2B72AE');
    glyph(c, '=', P(978), cy - h * .4, h * .8, w(1.1, 1.22), PEN); hfrac(c, 5, 6, P(1062), cy, h * 1.08, w(1.22, 1.65), '#2C2F35');
    const [rx, ry] = S(1062, 994); pen(c, circlePts(rx, ry, 1, 50, -2, -2 + TAU * 1.05).map(([a, b]) => [rx + (a - rx) * 46 * u, ry + (b - ry) * 76 * u]), E(t0 + 1.75, t0 + 2.25, t), RED, 7);
  },
});
})();
