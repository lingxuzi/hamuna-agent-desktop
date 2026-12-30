// C-187 吉卜力式手绘动画：麦浪、草帽飞走、追帽跃篱、帽落门前，四个镜头。
// 天空、积云、远山、小屋先用水粉笔触画进离屏画布，按不同速度横移；麦子每帧重画，阵风按 x 的先后经过，麦浪、裙摆、辫子依次响应。
// 女孩是一套骨架：腿和手臂都是两段反向运动学，奔跑按步态相位走，跃起时换成跨步姿势；细描线加两阶平涂，阴影＝本体减去朝光源平移的本体。
const P187 = W * .5, CUT187 = [2.6, 4.7, 7.5], T0 = .35, SPD = W * .62;             // 远景富余宽度、镜头时间（sound.py 同）、阵风出发时刻与速度
function gust(xs, t) { const k = t - T0 - xs / SPD; return k < 0 ? 0 : 1.5 * (1 - Math.exp(-k / .12)) * Math.exp(-k / 1.1); }

function canopy(g, x, y, r, R, pal = ['#2e5a2b', '#4b8137', '#7fb14c', '#b9d77c']) {
  const blobs = [];
  for (let i = 0; i < 14; i++) { const a = R() * TAU, d = Math.sqrt(R()); blobs.push([x + Math.cos(a) * r * .75 * d, y + Math.sin(a) * r * .55 * d, r * (.28 + .22 * R())]); }
  blobs.sort((a, b) => a[1] - b[1]);
  const dab = (bx, by, rx, ry, rot) => { g.beginPath(); g.ellipse(bx, by, rx, ry, rot, 0, TAU); g.fill(); };
  g.fillStyle = pal[0]; for (const [bx, by, br] of blobs) { g.beginPath(); g.arc(bx + br * .12, by + br * .15, br, 0, TAU); g.fill(); }
  g.fillStyle = pal[1]; for (const [bx, by, br] of blobs) for (let k = 0; k < 7; k++) { const a = -2.4 + R() * 2.2, d = br * .55 * R(); dab(bx + Math.cos(a) * d - br * .1, by + Math.sin(a) * d - br * .1, br * .42, br * .3, R() * 3); }
  g.fillStyle = pal[2]; for (const [bx, by, br] of blobs) for (let k = 0; k < 6; k++) { const a = -2.5 + R() * 1.6, d = br * (.45 + .35 * R()); dab(bx + Math.cos(a) * d, by + Math.sin(a) * d, br * .18, br * .1, a + 1.6); }
  g.fillStyle = pal[3]; for (const [bx, by, br] of blobs) for (let k = 0; k < 3; k++) { const a = -2.3 + R() * 1.0, d = br * (.6 + .3 * R()); dab(bx + Math.cos(a) * d, by + Math.sin(a) * d, br * .08, br * .045, a + 1.6); }
}

function cloud(g, cx, cy, sw, sh, R, u) {
  const c = mk(Math.ceil(sw * 1.3), Math.ceil(sh * 1.5)), q = c.getContext('2d'), ox = sw * .65, oy = sh * 1.2;
  const puffs = [];
  for (let i = 0; i < 46; i++) {
    const a = R(), dome = Math.sqrt(1 - (2 * a - 1) ** 2);
    puffs.push([ox + (a - .5) * sw, oy - dome * sh * (.15 + .75 * R()), (.14 + .22 * dome) * sh * (.6 + .5 * R())]);
  }
  q.save();
  q.fillStyle = '#9eb0c8'; for (const [x, y, r] of puffs) { q.beginPath(); q.arc(x + r * .1, y + r * .12, r, 0, TAU); q.fill(); }
  for (const [x, y, r] of puffs) {
    const gr = q.createRadialGradient(x - r * .35, y - r * .4, r * .1, x, y, r);
    gr.addColorStop(0, '#fffdf6'); gr.addColorStop(.55, '#eef1f2'); gr.addColorStop(1, 'rgba(200,210,226,0)');
    q.fillStyle = gr; q.beginPath(); q.arc(x, y, r, 0, TAU); q.fill();
  }
  q.globalCompositeOperation = 'source-atop';
  const sg = q.createLinearGradient(0, oy - sh, 0, oy + sh * .1);
  sg.addColorStop(0, 'rgba(120,140,175,0)'); sg.addColorStop(.6, 'rgba(120,140,175,.18)'); sg.addColorStop(1, 'rgba(105,122,160,.55)');
  q.fillStyle = sg; q.fillRect(0, 0, c.width, c.height);
  q.fillStyle = 'rgba(255,255,255,.26)';
  for (const [x, y, r] of puffs) for (let k = 0; k < 5; k++) { const a = -2.5 + R() * 1.7; q.beginPath(); q.ellipse(x + Math.cos(a) * r * .82, y + Math.sin(a) * r * .82, 15 * u, 6 * u, a + 1.6, 0, TAU); q.fill(); }
  q.globalCompositeOperation = 'destination-out';
  const bg = q.createLinearGradient(0, oy - sh * .06, 0, oy + sh * .12); bg.addColorStop(0, 'rgba(0,0,0,0)'); bg.addColorStop(1, 'rgba(0,0,0,1)');
  q.fillStyle = bg; q.fillRect(0, oy - sh * .06, c.width, c.height);
  q.restore();
  g.drawImage(c, cx - ox, cy - oy);
}

scene({
  id: 'C-187', name: '吉卜力式手绘动画', dur: 9.8, still: 6.05, fonts: [],
  init() {
    const u = SHORT / 1080, R = mulberry32(187), top = LAND ? H * .60 : H * .56;
    // ---- 远景：天空、积云、远山 ----
    const far = mk(Math.ceil(W + P187 * .3) + 4, H); let g = far.getContext('2d');
    let gr = g.createLinearGradient(0, 0, 0, top);
    gr.addColorStop(0, '#3d7cc2'); gr.addColorStop(.55, '#7db2de'); gr.addColorStop(1, '#dcecef');
    g.fillStyle = gr; g.fillRect(0, 0, far.width, H);
    for (let i = 0; i < 60; i++) {
      const x = R() * far.width, y = R() * top * .9, r = (80 + R() * 220) * u, rg = g.createRadialGradient(x, y, 0, x, y, r), c = R() < .5 ? '40,90,170' : '235,242,246';
      rg.addColorStop(0, `rgba(${c},.10)`); rg.addColorStop(1, `rgba(${c},0)`); g.fillStyle = rg; g.fillRect(x - r, y - r, 2 * r, 2 * r);
    }
    if (LAND) { cloud(g, W * .56, H * .36, W * .5, H * .3, R, u); cloud(g, W * .14, H * .22, W * .2, H * .1, R, u); cloud(g, W * .93, H * .17, W * .22, H * .1, R, u); }
    else { cloud(g, W * .55, H * .31, W * .95, H * .2, R, u); cloud(g, W * .22, H * .11, W * .38, H * .06, R, u); cloud(g, W * .9, H * .08, W * .3, H * .05, R, u); }
    const ridge = (yb, amp, col, sc) => {
      g.beginPath(); g.moveTo(0, H);
      for (let x = 0; x <= far.width; x += 6) g.lineTo(x, yb - amp * (.5 + .5 * Math.sin(x / W * 4 + sc)) - amp * .6 * fbm(x * .004 + sc, sc, 4));
      g.lineTo(far.width, H); g.closePath(); g.fillStyle = col; g.fill();
    };
    ridge(top - (LAND ? H * .1 : H * .08), LAND ? H * .07 : H * .05, '#8fa9c2', 1);
    ridge(top - (LAND ? H * .06 : H * .05), LAND ? H * .05 : H * .035, '#7397a0', 4);
    gr = g.createLinearGradient(0, top - H * .2, 0, top); gr.addColorStop(0, 'rgba(225,236,240,0)'); gr.addColorStop(1, 'rgba(225,236,240,.55)');
    g.fillStyle = gr; g.fillRect(0, top - H * .2, far.width, H * .2);
    // ---- 中景：山坡、树丛、小屋 ----
    const mid = mk(Math.ceil(W + P187 * .65) + 4, H); g = mid.getContext('2d');
    const hh = LAND ? H * .12 : H * .085;
    const crest = x => top - hh * (.55 + .45 * Math.sin(x / W * 2.2 + .6)) - hh * .2 * noise1(x * .004);
    g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= mid.width; x += 4) g.lineTo(x, crest(x)); g.lineTo(mid.width, H); g.closePath();
    gr = g.createLinearGradient(0, top - hh, 0, top + H * .05); gr.addColorStop(0, '#7fae57'); gr.addColorStop(1, '#4e8644');
    g.fillStyle = gr; g.fill();
    g.save(); g.clip();
    for (let i = 0; i < 9; i++) {                                 // 田垄
      g.strokeStyle = i % 2 ? 'rgba(220,214,120,.35)' : 'rgba(60,110,50,.25)'; g.lineWidth = (5 + R() * 9) * u;
      g.beginPath(); const y0 = top - hh * .5 + i * hh * .14, x0 = R() * mid.width;
      g.moveTo(x0 - W * .4, y0 + hh * .2); g.quadraticCurveTo(x0, y0 - hh * .1, x0 + W * .4, y0 + hh * .25); g.stroke();
    }
    for (let i = 0; i < 400; i++) { g.fillStyle = R() < .5 ? 'rgba(160,200,100,.35)' : 'rgba(50,95,45,.3)'; const x = R() * mid.width, y = crest(x) + R() * hh * 1.2; g.beginPath(); g.ellipse(x, y, (6 + R() * 10) * u, 2 * u, R() * .3 - .15, 0, TAU); g.fill(); }
    g.restore();
    const hx = LAND ? W * .34 : W * .3, hw = (LAND ? 120 : 105) * u, hy = crest(hx) + 6 * u;
    for (const [x, sc] of [[hx - hw * 1.6, .9], [hx + hw * 2.3, .7], [hx + hw * 3.1, .55], [W * .82, .8], [W * .97, .6], [W * .06, .7]]) {
      const by = crest(x); g.fillStyle = '#5b4632'; g.fillRect(x - 3 * u, by - 34 * u * sc, 6 * u, 34 * u * sc);
      canopy(g, x, by - 52 * u * sc, 46 * u * sc, R);
    }
    // 小屋：亮面朝左上，阴影面朝右
    g.fillStyle = '#efe6d0'; g.fillRect(hx - hw / 2, hy - hw * .55, hw * .7, hw * .55);
    g.fillStyle = '#c7bca8'; g.fillRect(hx + hw * .2, hy - hw * .55, hw * .3, hw * .55);
    g.fillStyle = '#7f5b3a'; g.fillRect(hx + hw * .32, hy - hw * .78, hw * .08, hw * .22);   // 烟囱
    g.beginPath(); g.moveTo(hx - hw * .6, hy - hw * .52); g.lineTo(hx - hw * .25, hy - hw * .9); g.lineTo(hx + hw * .25, hy - hw * .9); g.lineTo(hx + hw * .6, hy - hw * .52); g.closePath();
    g.fillStyle = '#c4553c'; g.fill();
    g.beginPath(); g.moveTo(hx + hw * .1, hy - hw * .9); g.lineTo(hx + hw * .25, hy - hw * .9); g.lineTo(hx + hw * .6, hy - hw * .52); g.lineTo(hx + hw * .3, hy - hw * .52); g.closePath();
    g.fillStyle = '#93402f'; g.fill();
    g.strokeStyle = 'rgba(255,220,190,.5)'; g.lineWidth = 1.5 * u;
    for (let k = 1; k < 5; k++) { g.beginPath(); g.moveTo(hx - hw * (.6 - k * .07), hy - hw * (.52 + k * .076)); g.lineTo(hx + hw * (.1), hy - hw * (.52 + k * .076)); g.stroke(); }
    for (const wx of [-.36, -.08]) { g.fillStyle = '#f7f2e6'; g.fillRect(hx + wx * hw, hy - hw * .42, hw * .17, hw * .17); g.fillStyle = '#4b7193'; g.fillRect(hx + wx * hw + 2 * u, hy - hw * .42 + 2 * u, hw * .17 - 4 * u, hw * .17 - 4 * u); g.fillStyle = '#e9e2cf'; g.fillRect(hx + wx * hw + hw * .085 - u, hy - hw * .42, 2 * u, hw * .17); }
    g.fillStyle = '#6d4a30'; g.fillRect(hx + hw * .26, hy - hw * .32, hw * .14, hw * .32);
    g.fillStyle = 'rgba(40,70,35,.35)'; g.beginPath(); g.ellipse(hx + hw * .2, hy + 2 * u, hw * .75, 6 * u, 0, 0, TAU); g.fill();
    const lx0 = hx + hw * .75, lx1 = hx + hw * 1.85, ly = crest(lx1) - 42 * u;
    g.strokeStyle = '#5b4632'; g.lineWidth = 3 * u;
    for (const x of [lx0, lx1]) { g.beginPath(); g.moveTo(x, crest(x) + 4 * u); g.lineTo(x, ly - 4 * u); g.stroke(); }
    // ---- 前景地面（静态） ----
    const fg = mk(Math.ceil(W + P187) + 4, H); g = fg.getContext('2d');
    const fieldEdge = x => top + 10 * u * Math.sin(x / W * 5) + 8 * u * noise1(x * .01);
    g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= fg.width; x += 4) g.lineTo(x, fieldEdge(x)); g.lineTo(fg.width, H); g.closePath();
    gr = g.createLinearGradient(0, top, 0, H); gr.addColorStop(0, '#d8b95c'); gr.addColorStop(1, '#9a7a34'); g.fillStyle = gr; g.fill();
    const pathX = y => { const d = inv(top, H, y); return lerp(W * (LAND ? .44 : .48), W * (LAND ? .28 : .22), d * d) + 18 * u * Math.sin(d * 6); };
    const pathW = y => lerp(10 * u, (LAND ? 190 : 160) * u, inv(top, H, y) ** 1.3);
    g.save(); g.clip();
    for (let i = 0; i < 1600; i++) { const x = R() * fg.width, y = top + (H - top) * R(), d = inv(top, H, y); g.fillStyle = ['rgba(240,214,120,.35)', 'rgba(130,96,40,.35)', 'rgba(200,160,70,.35)'][i % 3]; g.beginPath(); g.ellipse(x, y, (8 + 30 * d) * u, (2 + 4 * d) * u, R() * .2 - .1, 0, TAU); g.fill(); }
    g.beginPath(); for (let y = top; y <= H + 10; y += 4) g.lineTo(pathX(y) - pathW(y) / 2, y); for (let y = H + 10; y >= top; y -= 4) g.lineTo(pathX(y) + pathW(y) / 2, y); g.closePath();
    gr = g.createLinearGradient(0, top, 0, H); gr.addColorStop(0, '#d9c493'); gr.addColorStop(1, '#b89a68'); g.fillStyle = gr; g.fill();
    for (let i = 0; i < 260; i++) { const y = top + (H - top) * R(), d = inv(top, H, y); g.fillStyle = R() < .5 ? 'rgba(255,240,205,.5)' : 'rgba(130,100,65,.35)'; g.beginPath(); g.ellipse(pathX(y) + (R() - .5) * pathW(y) * .8, y, (3 + 9 * d) * u, (1 + 2 * d) * u, 0, 0, TAU); g.fill(); }
    for (let i = 0; i < 220; i++) { const x = R() * fg.width, y = top + (H - top) * R() ** 1.3, d = inv(top, H, y); if (Math.abs(x - pathX(y)) < pathW(y) * .6) continue; g.fillStyle = ['#fffaf0', '#f5d64e', '#f0f0ff'][i % 3]; g.beginPath(); g.arc(x, y, (1.5 + 3.5 * d) * u, 0, TAU); g.fill(); }
    g.restore();
    // ---- 前景大树（精灵图，绕树根摆动） ----
    const tH = LAND ? H * .74 : H * .44, cr = tH * .3, tree = mk(Math.ceil(cr * 3.2), Math.ceil(tH + cr * .2)); g = tree.getContext('2d');
    const tcx = tree.width / 2, tb = tree.height;
    g.fillStyle = '#5a4130'; g.beginPath(); g.moveTo(tcx - cr * .14, tb); g.quadraticCurveTo(tcx - cr * .05, tb - tH * .4, tcx - cr * .05, tb - tH * .65); g.lineTo(tcx + cr * .07, tb - tH * .65); g.quadraticCurveTo(tcx + cr * .05, tb - tH * .4, tcx + cr * .16, tb); g.closePath(); g.fill();
    g.fillStyle = '#3d2c22'; g.beginPath(); g.moveTo(tcx + cr * .02, tb); g.quadraticCurveTo(tcx + cr * .06, tb - tH * .4, tcx + cr * .04, tb - tH * .65); g.lineTo(tcx + cr * .07, tb - tH * .65); g.quadraticCurveTo(tcx + cr * .05, tb - tH * .4, tcx + cr * .16, tb); g.closePath(); g.fill();
    g.strokeStyle = '#4a3528'; g.lineCap = 'round';
    for (const [a, l] of [[-.9, .55], [-2.3, .5], [-1.6, .4]]) { g.lineWidth = cr * .06; g.beginPath(); g.moveTo(tcx, tb - tH * .55); g.lineTo(tcx + Math.cos(a) * cr * l * 1.6, tb - tH * .55 + Math.sin(a) * cr * l * 1.2); g.stroke(); }
    for (const [dx, dy, r] of [[-.9, -.62, .62], [.9, -.6, .6], [0, -.95, .72], [-.45, -.4, .5], [.5, -.4, .5]]) canopy(g, tcx + dx * cr, tb - tH * .62 + dy * cr, r * cr, R);

    // ---- 麦子：近处稀而高，远处密而矮；横向可循环 ----
    const mkWheat = (n, y0, y1, span, pw) => { const a = []; for (let i = 0; i < n; i++) { const y = y0 + (y1 - y0) * Math.pow(R(), pw), d = clamp((y - top) / (H - top), 0, 1.2); a.push({ x: R() * span, y, d, len: (26 + 150 * Math.pow(d, 1.15)) * u * (.75 + .45 * R()), tone: R(), ph: R() * TAU }); } return a.sort((p, q) => p.y - q.y); };
    const field = mkWheat(LAND ? 5200 : 4600, top + 4 * u, H + 90 * u, W + 160 * u, 1.35);
    const gy3 = LAND ? H * .84 : H * .74, back = mkWheat(1700, top + 6 * u, gy3 - 62 * u, W * 1.3, .8), front = mkWheat(LAND ? 430 : 520, gy3 + (LAND ? 150 : 190) * u, H + (LAND ? 170 : 130) * u, W * 1.3, .9);
    const paper = makePaper('#f6efe0', { w: W / 2, h: H / 2, grain: 14, fiber: .45, blot: 9, seed: 7 });
    // 虚化的远景，给近景用
    const soft = mk(W / 2, H / 2); { const q = soft.getContext('2d'); q.filter = `blur(${5 * u}px)`; q.drawImage(far, W * .02, 0, W, H, -20, -20, W / 2 + 40, H / 2 + 40); q.drawImage(mid, W * .05, 0, W, H, -20, -20, W / 2 + 40, H / 2 + 40); }
    const s = { u, top, far, mid, fg, tree, tH, cr, field, back, front, gy3, paper, soft, chim: [hx + hw * .36, hy - hw * .8], line: [lx0, lx1, ly] };
    s.house = house187(R, u); return s;
  },
  draw(ctx, t, s, f) {
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; const sh = CUT187.filter(c => t >= c).length; [field187, near187, run187, door187][sh](ctx, t, s);
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = .34; ctx.drawImage(s.paper, 0, 0, W, H); ctx.restore(); grain(ctx, f, .04); vignette(ctx, .18, .45);
  }
});

const LN187 = '#43302a', V187 = (a, b, k) => [lerp(a[0], b[0], k), lerp(a[1], b[1], k)];
// 两阶平涂：先铺阴影色，再把同一个形状朝光源（左上）挪一点铺亮色，最后描线
function cel187(g, d, base, shade, o = {}) { const p = typeof d === 'string' ? new Path2D(d) : d, m = o.m ?? 7; g.save(); g.clip(p); g.fillStyle = shade; g.fill(p); g.translate(-m, -m * .8); g.fillStyle = base; g.fill(p); g.restore(); if (o.lw !== 0) { g.strokeStyle = o.line || LN187; g.lineWidth = o.lw || 2.2; g.lineJoin = g.lineCap = 'round'; g.stroke(p); } return p; }
function ln187(g, d, c, w) { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); }
function ik187(a, b, l1, l2, sg) { const dx = b[0] - a[0], dy = b[1] - a[1], d0 = Math.hypot(dx, dy) || 1, d = Math.min(d0, l1 + l2 - .6), m = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - m * m)), ux = dx / d0, uy = dy / d0; return [[a[0] + ux * m - uy * h * sg, a[1] + uy * m + ux * h * sg], [a[0] + ux * d, a[1] + uy * d]]; }
// 变宽的管子：三点折线磨圆后按 w(0..1) 给宽度
function tube187(P, w, n = 22) { let Q = []; for (let i = 0; i <= n; i++) { const v = i / n * (P.length - 1), k = Math.min(P.length - 2, Math.floor(v)); Q.push(V187(P[k], P[k + 1], v - k)); } for (let r = 0; r < 3; r++) Q = Q.map((q, i) => i && i < n ? [(Q[i - 1][0] + q[0] * 2 + Q[i + 1][0]) / 4, (Q[i - 1][1] + q[1] * 2 + Q[i + 1][1]) / 4] : q); const l = [], rr2 = []; Q.forEach((q, i) => { const a = Q[Math.max(0, i - 1)], b = Q[Math.min(n, i + 1)], m = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, k = w(i / n); l.push([q[0] - (b[1] - a[1]) / m * k, q[1] + (b[0] - a[0]) / m * k]); rr2.push([q[0] + (b[1] - a[1]) / m * k, q[1] - (b[0] - a[0]) / m * k]); }); const p = new Path2D(); l.concat(rr2.reverse()).forEach(q => p.lineTo(...q)); p.closePath(); return p; }

// 麦子：秆一笔、穗一笔，按颜色和粗细分批
function wheat187(ctx, t, s, list, cam, span, wf, from = 0, to = list.length) {
  const { u } = s, C = ['#8d6d2c', '#b68d38', '#d6ad4a', '#eecb68', '#fbe59a'], st = Array.from({ length: 15 }, () => []), ear = Array.from({ length: 15 }, () => []);
  for (let i = from; i < to; i++) { const b = list[i], x = (((b.x - cam) % span) + span) % span - 80 * u; if (x > W + 80 * u) continue; const wv = wf(x), bd = clamp(wv * .85 + .10 * Math.sin(t * 3.3 + b.ph) + .12 * Math.sin(t * 2.1 - x * .006 / u), -.3, 1.2), l = b.len, band = b.d < .28 ? 0 : b.d < .62 ? 1 : 2, tone = Math.min(4, Math.floor(b.tone * 3 + clamp(wv - .3) * 2)), tx = x + bd * l * .72, ty = b.y - l * (1 - .32 * Math.abs(bd)), cx = x + bd * l * .22, cy = b.y - l * .66, k = band * 5 + tone; st[k].push(x, b.y, cx, cy, tx, ty); const a = Math.atan2(ty - cy, tx - cx) + bd * .35; ear[k].push(tx, ty, tx + Math.cos(a) * l * .17, ty + Math.sin(a) * l * .17); }
  ctx.lineCap = 'round'; for (let band = 0; band < 3; band++) { for (let c = 0; c < 5; c++) { const a = st[band * 5 + c]; if (!a.length) continue; ctx.strokeStyle = C[Math.max(0, c - 1)]; ctx.lineWidth = [1.3, 2.2, 3.4][band] * u; ctx.beginPath(); for (let j = 0; j < a.length; j += 6) { ctx.moveTo(a[j], a[j + 1]); ctx.quadraticCurveTo(a[j + 2], a[j + 3], a[j + 4], a[j + 5]); } ctx.stroke(); }
    for (let c = 0; c < 5; c++) { const a = ear[band * 5 + c]; if (!a.length) continue; ctx.strokeStyle = C[c]; ctx.lineWidth = [2.8, 6, 11][band] * u; ctx.beginPath(); for (let j = 0; j < a.length; j += 4) { ctx.moveTo(a[j], a[j + 1]); ctx.lineTo(a[j + 2], a[j + 3]); } ctx.stroke(); if (band) { ctx.strokeStyle = 'rgba(120,84,30,.45)'; ctx.lineWidth = [0, 1.1, 1.8][band] * u; ctx.beginPath(); for (let j = 0; j < a.length; j += 4) { const dx = a[j + 2] - a[j], dy = a[j + 3] - a[j + 1]; for (const v of [.25, .6]) { ctx.moveTo(a[j] + dx * v - dy * .16, a[j + 1] + dy * v + dx * .16); ctx.lineTo(a[j] + dx * (v + .16) + dy * .16, a[j + 1] + dy * (v + .16) - dx * .16); } } ctx.stroke(); } } }
}

// ---- 草帽：以帽檐中心为原点 ----
function hat187(g, t, wv = 1, flat = 1) {
  cel187(g, `M-118 2C-112 ${-26 * flat} -56 ${-34 * flat} 0 ${-34 * flat}C56 ${-34 * flat} 112 ${-26 * flat} 118 2C112 ${28 * flat} 56 ${35 * flat} 0 ${35 * flat}C-56 ${35 * flat} -112 ${28 * flat} -118 2Z`, '#f0d58c', '#c99f58', { m: 9, lw: 3 }); for (const k of [.84, .66]) ln187(g, `M${-118 * k} 4C${-100 * k} ${27 * flat * k} ${-50 * k} ${34 * flat * k} 0 ${34 * flat * k}C${50 * k} ${34 * flat * k} ${100 * k} ${27 * flat * k} ${118 * k} 4`, 'rgba(150,108,48,.45)', 1.8);
  for (const [o, l] of [[0, 78], [9, 60]]) { const w = Math.sin(t * 9 + o) * 9; const P = [[-54, -6], [-84 - l * .35, 4 + w], [-92 - l, 2 - w * 1.4 + o]]; cel187(g, tube187(P, v => 8 - 2 * v), '#d8513f', '#a4352d', { m: 3, lw: 2 }); }
  cel187(g, 'M-64 2C-72 -46 -50 -84 0 -84C50 -84 72 -46 64 2C40 18 -40 18 -64 2Z', '#f4dc98', '#cfa65e', { m: 10, lw: 3 }); cel187(g, 'M-66 -20C-40 -4 40 -4 66 -20L64 4C40 19 -40 19 -64 4Z', '#d8513f', '#a4352d', { m: 6, lw: 2.4 }); ln187(g, 'M-42 -66C-20 -78 20 -78 42 -66M-52 -46C-24 -58 24 -58 52 -46', 'rgba(150,108,48,.45)', 1.8);
}
// ---- 辫子：一节一节，后一节晚一点响应 ----
function braid187(g, t, x, y, a0, wv, n = 8, r = 13) { let X = x, Y = y; for (let i = 0; i < n; i++) { const a = a0 - (a0 - .12) * clamp(wv, -1, 1.1) * smooth(0, .5, (i + 1) / n) + .22 * Math.sin(t * 7.5 - i * .75) * clamp(.25 + Math.abs(wv)), nx = X + Math.cos(a) * r * 1.35, ny = Y + Math.sin(a) * r * 1.35, p = new Path2D(); p.ellipse((X + nx) / 2, (Y + ny) / 2, r * (1.1 - i * .04), r * (.80 - i * .035), a + (i % 2 ? .35 : -.35), 0, TAU); cel187(g, p, '#6a4430', '#472b20', { m: 3.5, lw: 2 }); X = nx; Y = ny; if (i === n - 2) { const q = new Path2D(); q.arc(X, Y, r * .62, 0, TAU); cel187(g, q, '#d8513f', '#a4352d', { m: 2, lw: 2 }); } } }
// ---- 头：四分之三侧，朝右；e 为表情 ----
function head187(g, t, e = {}) {
  const { open = 0, wide = 0, smile = 0, look = [0, 0], blink = 0, wv = .5, hat = false } = e, sk = '#fbd9b4', sd = '#e2ac86', hb = '#6a4430', hd = '#472b20';
  braid187(g, t + .3, -30, 66, 1.9, Math.min(wv, .2), 7, 12);
  cel187(g, 'M-10 -108C-86 -112 -108 -54 -100 8C-96 48 -84 76 -58 84L-20 70L10 -40Z', hb, hd, { m: 8 });
  const F = 'M-70 -30C-78 20 -66 60 -36 82C-14 98 14 107 34 103C54 98 70 74 77 48C84 41 88 31 84 22C79 13 79 5 81 -8C83 -60 50 -92 0 -92C-46 -92 -68 -64 -70 -30Z'; cel187(g, F, sk, sd, { m: -9, lw: 2.4 });
  g.save(); g.clip(new Path2D(F)); g.fillStyle = 'rgba(214,140,100,.42)'; g.fill(new Path2D(hat ? 'M-90 -100H100V-8C60 14 -10 14 -90 -2Z' : 'M-90 -100H100V-20C60 2 40 -10 20 -2C-10 -14 -40 0 -90 10Z')); for (const [x, y, r] of [[-6, 56, 21], [66, 54, 13]]) { const q = g.createRadialGradient(x, y, 1, x, y, r); q.addColorStop(0, 'rgba(236,110,90,.50)'); q.addColorStop(1, 'rgba(236,110,90,0)'); g.fillStyle = q; g.fillRect(x - r, y - r, r * 2, r * 2); } g.restore();
  // 耳朵
  cel187(g, 'M-58 14C-70 0 -86 8 -82 30C-78 48 -64 56 -54 48Z', sk, sd, { m: 3 }); ln187(g, 'M-74 22C-66 20 -62 28 -66 38', '#a8694c', 2);
  // 眼
  const eye = (x, y, w, h) => { const o = Math.max(.06, 1 - blink) * (1 + .16 * wide), H1 = h * o; g.save(); g.translate(x, y); const E = new Path2D(); E.ellipse(0, 0, w, H1, 0, 0, TAU); g.fillStyle = '#fffdf6'; g.fill(E); g.save(); g.clip(E); g.fillStyle = '#3a241c'; g.beginPath(); g.ellipse(look[0] * w * .32, look[1] * h * .3 - 1, w * (.66 - .10 * wide), h * (.80 - .10 * wide), 0, 0, TAU); g.fill(); g.fillStyle = '#8a5638'; g.beginPath(); g.ellipse(look[0] * w * .32, look[1] * h * .3 + h * .34, w * .42, h * .30, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(look[0] * w * .32 - w * .22, look[1] * h * .3 - h * .34, w * .24, 0, TAU); g.fill(); g.restore(); ln187(g, `M${-w * 1.12} ${-H1 * .30 + h * .2 * (1 - o)}C${-w * .7} ${-H1 * 1.12} ${w * .7} ${-H1 * 1.12} ${w * 1.12} ${-H1 * .34 + h * .2 * (1 - o)}`, LN187, 4.6); ln187(g, `M${-w * .5} ${H1 + 1}Q0 ${H1 + 3.5} ${w * .5} ${H1 + 1}`, 'rgba(150,90,66,.7)', 1.8); g.restore(); };
  if (smile > .75 && blink < .5) { ln187(g, 'M-6 28C2 14 18 14 26 28M52 28C57 16 67 16 72 28', LN187, 4.6); } else { eye(10, 22, 13.5, 18); eye(61, 22, 9.5, 17); }
  const br = -9 * wide - 3 * smile; ln187(g, `M-10 ${-8 + br}C2 ${-17 + br} 16 ${-16 + br} 26 ${-10 + br}M50 ${-11 + br}C58 ${-17 + br} 68 ${-15 + br} 74 ${-8 + br}`, '#54382c', 3.8);
  ln187(g, 'M46 40C52 46 52 51 45 52', '#a8694c', 2.6);
  // 嘴
  const mo = Math.max(open, smile * .75); if (mo > .08) { const w = lerp(9, 23, smile), h = 6 + 18 * mo, y = 68 - 2 * smile, M = new Path2D(`M${36 - w} ${y}C${36 - w * .4} ${y + (smile > .4 ? 4 : -5)} ${36 + w * .4} ${y + (smile > .4 ? 4 : -5)} ${36 + w * .9} ${y - 1}C${36 + w * .8} ${y + h} ${36 - w * .7} ${y + h + 2} ${36 - w} ${y}Z`); g.fillStyle = '#8c3a33'; g.fill(M); g.save(); g.clip(M); g.fillStyle = '#ec8a7c'; g.beginPath(); g.ellipse(36, y + h * 1.0, w * .8, h * .42, 0, 0, TAU); g.fill(); if (smile > .4) { g.fillStyle = '#fffaf0'; g.fillRect(36 - w, y - 4, w * 2, 8.5); } g.restore(); ln187(g, `M${36 - w} ${y}C${36 - w * .4} ${y + (smile > .4 ? 4 : -5)} ${36 + w * .4} ${y + (smile > .4 ? 4 : -5)} ${36 + w * .9} ${y - 1}C${36 + w * .8} ${y + h} ${36 - w * .7} ${y + h + 2} ${36 - w} ${y}Z`, '#7a3a30', 2.4); } else ln187(g, 'M26 70Q37 76 48 69', '#8a4a3a', 2.8);
  // 头发：头顶、刘海，发梢随风
  const w1 = 6 * Math.sin(t * 8) * clamp(.3 + Math.abs(wv)), sx = 12 * wv;
  cel187(g, 'M83 -14C92 -72 56 -114 -4 -116C-74 -118 -108 -64 -98 -2C-94 26 -86 46 -72 58C-64 44 -60 26 -60 8C-62 -14 -56 -34 -44 -50C-10 -70 50 -64 83 -14Z', hb, hd, { m: 7, lw: 2.4 });
  const L = (x0, y0, cx, cy, x1, y1, w) => { const X = x1 + sx * .6 + w1 * .5, Y = y1 + w1 * .3; cel187(g, `M${x0 - w * .5} ${y0}Q${cx - w * .55} ${cy} ${X} ${Y}Q${cx + w * .55} ${cy} ${x0 + w * .5} ${y0}Z`, hb, hd, { m: 3, lw: 2 }); };
  L(-34, -78, -58, -34, -62, 18, 26); L(56, -84, 84, -48, 84, -4, 24); L(36, -90, 66, -46, 60, -8, 30); L(10, -92, 36, -44, 26, -4, 34); L(-14, -90, -4, -46, -14, -2, 34); L(-30, -84, -38, -40, -42, 6, 28);
  ln187(g, 'M-60 -76C-40 -94 -14 -100 10 -98M-76 -40C-74 -54 -68 -64 -62 -70', 'rgba(222,164,112,.75)', 6);
  braid187(g, t, -74, 56, 1.75, Math.min(wv, .30), 8, 14);
  if (hat) { g.save(); g.translate(-6, -58 + (e.lift || 0) * -16); g.rotate(-.07 - .5 * (e.lift || 0)); g.scale(1.02, 1); hat187(g, t); g.restore(); }
}
// ---- 手：掌心朝外张开；close 0–1 收拢 ----
function hand187(g, a, k = 1, close = 0, flip = 1) { g.save(); g.rotate(a); g.scale(k, k * flip); const sk = '#fbd9b4', sd = '#e2ac86'; cel187(g, 'M6 12C14 22 24 28 32 24L30 12Z', sk, sd, { m: 2, lw: 2 }); for (let i = 0; i < 4; i++) { g.save(); g.translate(24, -10 + i * 6.8); g.rotate((i - 1.5) * .20 * (1 - close) + close * .7); cel187(g, `M-4 -4.2H${[15, 19, 18, 13][i] * (1 - close * .35)}a4.2 4.2 0 0 1 0 8.4H-4Z`, sk, sd, { m: 2, lw: 2 }); g.restore(); } cel187(g, 'M-6 -10C6 -16 18 -17 27 -14C30 -4 30 8 26 15C14 17 4 14 -6 10Z', sk, sd, { m: 3, lw: 2 }); g.fillStyle = sk; g.fillRect(17, -12, 9, 25); g.restore(); }

// ---- 全身：脚底附近为 (0,0)，身高约 390；p 给出两脚、两手、重心、倾角、风 ----
function girl187(g, t, p) {
  const sk = '#fbd9b4', sd = '#e2ac86', bl = '#4d86b8', bd = '#33608f', wh = '#fbf5e6', ws = '#c9cbd2', hip = p.hip, ln = p.lean, rt = (x, y) => [hip[0] + x * Math.cos(ln) - y * Math.sin(ln), hip[1] + x * Math.sin(ln) + y * Math.cos(ln)], K = [];
  const leg = (i) => { const f = p.feet[i], h = [hip[0] + (i ? 7 : -5), hip[1] + 4], an = [f[0] - Math.sin(-f[2]) * -4, f[1] - 17], [kn, a2] = ik187(h, an, 82, 74, -1); K[i] = kn; const far = i === 0; cel187(g, tube187([h, kn, a2], v => v < .5 ? lerp(18, 11.5, v * 2) : lerp(11.5, 8, v * 2 - 1) + 3 * Math.sin((v - .5) * TAU * .5) * (v < .85 ? 1 : .4)), far ? '#e9bd96' : sk, far ? '#c8926e' : sd, { m: 4 }); const sa = Math.atan2(a2[1] - kn[1], a2[0] - kn[0]) - Math.PI / 2; g.save(); g.translate(...a2); g.rotate(f[2]); cel187(g, 'M-10 -10C-14 4 -15 12 -13 18H26C31 18 32 11 26 7C18 4 12 0 10 -10Z', far ? '#6a3f2c' : '#8a5236', '#5a3324', { m: 3 }); ln187(g, 'M-13 15H29', '#3a221a', 3); g.restore(); g.save(); g.translate(...a2); g.rotate(sa); cel187(g, 'M-11 -24H11L10 -2H-10Z', wh, ws, { m: 3, lw: 2 }); g.restore(); };
  const sh = rt(2, -98), arm = (i) => { const far = i === 0, S = [sh[0] + (far ? 9 : -5), sh[1] + 5], [e, h] = ik187(S, p.hands[i], 46, 44, p.elb ? p.elb[i] : 1), an = Math.atan2(h[1] - e[1], h[0] - e[0]); g.save(); g.translate(...h); hand187(g, an, .62, p.grip ? p.grip[i] : .3, far ? 1 : -1); g.restore(); cel187(g, tube187([S, e, h], v => lerp(10, 6.4, v)), far ? '#e9bd96' : sk, far ? '#c8926e' : sd, { m: 3 }); const m = V187(S, e, .82); cel187(g, tube187([S, V187(S, e, .5), m], v => 13 + 4 * Math.sin(v * 3)), far ? '#dcd6c8' : wh, ws, { m: 4 }); };
  arm(0); leg(0); leg(1);
  // 裙子：腰固定，下摆包住两膝，再按风起伏
  const w = p.wv, fx = Math.max(K[0][0], K[1][0], hip[0] + 24), bx = Math.min(K[0][0], K[1][0], hip[0] - 24), hy = Math.min(hip[1] + 70, Math.max(K[0][1], K[1][1]) + 4), n = 9, hem = []; for (let i = 0; i <= n; i++) { const v = i / n; hem.push([lerp(bx - 17, fx + 17, v) + 26 * w * (w > 0 ? v : 1 - v) + 4 * Math.sin(t * 8 - i * .9) * Math.abs(w), hy + 6 * Math.sin(v * Math.PI) - 16 * Math.abs(w) * (w > 0 ? v * v : (1 - v) * (1 - v)) + 5 * Math.sin(t * 9 + i * 1.3) * clamp(Math.abs(w) + .15)]); }
  const wl = rt(-22, -34), wr = rt(22, -34), sk1 = new Path2D(); sk1.moveTo(...wl); sk1.quadraticCurveTo(lerp(wl[0], hem[0][0], .45) - 7, lerp(wl[1], hem[0][1], .4), ...hem[0]); for (let i = 1; i <= n; i++) { const a = hem[i - 1], b = hem[i]; sk1.quadraticCurveTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2 + 5, ...b); } sk1.quadraticCurveTo(lerp(wr[0], hem[n][0], .45) + 7, lerp(wr[1], hem[n][1], .4), ...wr); sk1.closePath(); cel187(g, sk1, bl, bd, { m: 8, lw: 2.4 }); for (const i of [2, 4, 5, 7]) ln187(g, `M${lerp(wl[0], wr[0], i / n)} ${lerp(wl[1], wr[1], i / n) + 6}Q${lerp(wl[0], hem[i][0], .6)} ${lerp(wl[1], hem[i][1], .55)} ${hem[i][0]} ${hem[i][1] - 3}`, 'rgba(28,58,98,.55)', 2);
  // 上身：白衬衫、蓝背带
  g.save(); g.translate(...hip); g.rotate(ln); cel187(g, 'M-12 -114C-22 -110 -28 -100 -27 -84C-26 -64 -24 -48 -22 -32H22C25 -50 27 -70 26 -86C25 -102 20 -111 10 -114Z', wh, ws, { m: 6 }); cel187(g, 'M-22 -72H22L23 -30H-23Z', bl, bd, { m: 6 }); cel187(g, 'M-20 -112L-10 -114L-6 -70H-18ZM14 -112L20 -106L20 -70H9Z', bl, bd, { m: 3, lw: 2 }); g.fillStyle = '#f6d67a'; for (const x of [-12, 14]) { g.beginPath(); g.arc(x, -66, 3, 0, TAU); g.fill(); }
  cel187(g, 'M-10 -128L-11 -110Q0 -100 13 -110L12 -128Z', sk, sd, { m: 3, lw: 2 }); cel187(g, 'M-15 -116C-6 -108 6 -108 16 -116L20 -104C8 -96 -8 -96 -20 -104Z', wh, ws, { m: 2, lw: 2 }); g.translate(4, -164); g.rotate(-ln * .7 + (p.hr || 0)); g.scale(.47, .47); g.lineWidth = 4; head187(g, t, { ...p.face, wv: p.hw ?? w, hat: p.hat }); g.restore();
  arm(1);
}
// 奔跑步态：相位 ph，一步两拍
function runPose187(ph) { const foot = o => { const a = ph + o, c = Math.cos(a), s = Math.sin(a), sw = Math.max(0, s); return [74 * c - 10, -sw * (c < 0 ? 78 : 44), s > 0 ? (c < 0 ? .95 : -.30) * Math.min(1, s * 1.4) : c < -.4 ? .35 : 0]; }; const b = Math.abs(Math.sin(ph)); return { hip: [0, -146 - 13 * b], lean: .20, feet: [foot(0), foot(Math.PI)], hands: [[34 - 40 * Math.cos(ph), -206 + 14 * Math.cos(ph)], [26 + 44 * Math.cos(ph), -206 - 16 * Math.cos(ph)]], elb: [-1, -1], grip: [.8, .8] }; }
const stand187 = { hip: [0, -158], lean: .02, feet: [[14, 0, 0], [-10, 0, 0]], hands: [[18, -166], [-13, -165]], elb: [-1, -1], grip: [.3, .3] };
function blend187(a, b, k) { const m = (x, y) => Array.isArray(x) ? x.map((v, i) => m(v, y[i])) : lerp(x, y, k), o = {}; for (const q in a) o[q] = m(a[q], b[q] ?? a[q]); o.elb = k > .5 ? b.elb : a.elb; return o; }
function shadow187(ctx, x, y, w, a = .34) { ctx.fillStyle = `rgba(70,52,30,${a})`; ctx.beginPath(); ctx.ellipse(x, y, w, w * .16, 0, 0, TAU); ctx.fill(); }

// ---- 镜头一：麦浪经过，草帽被掀走 ----
function field187(ctx, t, s) {
  const { u } = s, p = t / CUT187[0], cam = 60 * u * p, z = 1 + .04 * p; ctx.translate(W * .5 * (1 - z), H * .6 * (1 - z)); ctx.scale(z, z); ctx.drawImage(s.far, -cam * .15 - 6, 0); ctx.drawImage(s.mid, -cam * .4 - 6, 0); smoke187(ctx, t, s, -cam * .4 - 6); wash187(ctx, t, s, -cam * .4 - 6); ctx.drawImage(s.fg, -cam - 6, 0);
  const wf = x => .10 + .08 * Math.sin(t * 1.7 + x * .004 / u) + gust(x, t), gx = W * (LAND ? .42 : .40), gy = LAND ? H * 1.00 : H * .86, gk = (LAND ? 1.72 : 1.95) * u, sp = s.field.findIndex(b => b.y > gy - 52 * gk), g0 = gust(gx, t), TA = T0 + gx / SPD, a = clamp((t - TA) / .22), off = t - TA - .30, rch = eOutCubic(clamp((t - TA - .18) / .40));
  const tx = W * (LAND ? .10 : .13) - cam, ty = s.top + 70 * u; ctx.save(); ctx.translate(tx, ty); ctx.rotate(.012 * Math.sin(t * 1.3) + wf(tx) * .03); ctx.drawImage(s.tree, -s.tree.width / 2, -s.tree.height); ctx.restore();
  wheat187(ctx, t, s, s.field, cam, W + 160 * u, wf, 0, sp);
  // 人先画在单独一层，小腿以下渐隐进麦丛，再让前排麦子盖上来
  const L = s.gl || (s.gl = mk(W, H)), G = L.getContext('2d'); G.setTransform(1, 0, 0, 1, 0, 0); G.clearRect(0, 0, W, H); G.save(); G.translate(gx, gy); G.scale(gk, gk); const P = blend187(stand187, { hip: [6, -158], lean: .12, feet: [[34, 0, 0], [-22, 0, .1]], hands: [[84, -330], [-30, -190]], elb: [-1, -1], grip: [0, .2] }, rch); girl187(G, t, { ...P, wv: .10 + .75 * g0, hat: off < 0, hr: -.16 * rch, face: { lift: a * (off < 0 ? 1 : 0), open: .8 * rch, wide: rch, look: [.6 * rch, -.6 * rch], blink: Math.max(0, 1 - Math.abs(t - .55) / .1) } }); const fd = G.createLinearGradient(0, -84, 0, -58); fd.addColorStop(0, 'rgba(0,0,0,0)'); fd.addColorStop(1, '#000'); G.globalCompositeOperation = 'destination-out'; G.fillStyle = fd; G.fillRect(-300, -84, 600, 200); G.restore(); ctx.drawImage(L, 0, 0);
  if (off >= 0) { const q = off, x = gx + (30 + 330 * q + 150 * q * q) * u, y = gy - gk * 402 - (300 * q - 70 * q * q) * u + 26 * u * Math.sin(q * 6); ctx.save(); ctx.translate(x, y); ctx.scale(gk * .48 * (1 - .10 * q), gk * .48 * (1 - .10 * q)); ctx.rotate(-.5 + q * 2.0 + .5 * Math.sin(q * 5)); hat187(ctx, t, 1, 1 + .5 * Math.sin(q * 7)); ctx.restore(); }
  wheat187(ctx, t, s, s.field, cam, W + 160 * u, wf, sp); chaff187(ctx, t, s, clamp(t - T0));
}
function chaff187(ctx, t, s, a, v = 1) { const { u } = s, R = mulberry32(9); for (let i = 0; i < 46; i++) { const sp = (.7 + R() * .9) * SPD * v, x = ((R() * W * 1.2 + t * sp) % (W * 1.2)) - W * .1, y = R() * H * .9 + 30 * u * Math.sin(t * 3 + i), r = (3 + R() * 5) * u; ctx.save(); ctx.translate(x, y); ctx.rotate(t * 5 + i); ctx.globalAlpha = a * .85; ctx.fillStyle = i % 4 ? '#f3d98a' : '#8fb552'; ctx.beginPath(); ctx.ellipse(0, 0, r, r * .36, 0, 0, TAU); ctx.fill(); ctx.restore(); } }
function smoke187(ctx, t, s, mo) { const { u } = s; for (let j = 0; j < 9; j++) { const a = (t * .35 + j / 9) % 1, x = s.chim[0] + mo + (a * 30 + a * 70) * u, y = s.chim[1] - a * 110 * u, r = (6 + a * 26) * u, g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(245,245,240,${.45 * (1 - a) * smooth(0, .1, a)})`); g.addColorStop(1, 'rgba(245,245,240,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); } }
function wash187(ctx, t, s, mo) { const { u } = s, [l0, l1, ly] = s.line; ctx.strokeStyle = '#6b5a48'; ctx.lineWidth = 1.4 * u; ctx.beginPath(); ctx.moveTo(l0 + mo, ly); ctx.quadraticCurveTo((l0 + l1) / 2 + mo, ly + 16 * u, l1 + mo, ly); ctx.stroke(); [['#f6f3ea', '#cfcabd', .18, 30, 34], ['#5b86b8', '#41658f', .48, 22, 26], ['#d9634d', '#a8483a', .74, 20, 18]].forEach(([c0, c1, p, cw, ch], i) => { const x = l0 + (l1 - l0) * p + mo, y = ly + 32 * u * p * (1 - p), w = .5 + .3 * Math.sin(t * 5 + i), b = w * ch * u * .7, h = ch * u * (1 - .2 * w); ctx.fillStyle = c0; ctx.beginPath(); ctx.moveTo(x - cw * u / 2, y); ctx.lineTo(x + cw * u / 2, y); ctx.lineTo(x + cw * u / 2 + b, y + h); ctx.lineTo(x - cw * u / 2 + b, y + h); ctx.fill(); ctx.fillStyle = c1; ctx.beginPath(); ctx.moveTo(x + cw * u * .2, y); ctx.lineTo(x + cw * u / 2, y); ctx.lineTo(x + cw * u / 2 + b, y + h); ctx.lineTo(x + cw * u * .2 + b, y + h); ctx.fill(); }); }

// ---- 镜头二：近景，伸手没够着 ----
function near187(ctx, t, s) {
  const { u } = s, q = t - CUT187[0], D = CUT187[1] - CUT187[0], p = q / D; ctx.drawImage(s.soft, -W * .03 * p, 0, W * 1.05, H * 1.05); const wf = x => .62 + .22 * Math.sin(t * 2.6 - x * .004 / u);
  ctx.save(); ctx.translate(0, H * (LAND ? .16 : .13)); wheat187(ctx, t, s, s.back, q * 20 * u, W * 1.3, wf); ctx.restore();
  { const g = ctx.createLinearGradient(0, H * .7, 0, H); g.addColorStop(0, 'rgba(214,176,84,0)'); g.addColorStop(1, 'rgba(190,146,60,.95)'); ctx.fillStyle = g; ctx.fillRect(0, H * .7, W, H * .3); }
  const k = (LAND ? 2.75 : 2.85) * u * (1 + .05 * p), X = W * (LAND ? .36 : .37), Y = H * (LAND ? .43 : .47), rch = eOutCubic(clamp(q / .5)), dn = eInOutCubic(clamp((q - 1.05) / .6)), sm = smooth(1.15, 1.6, q), wv = 1.0;
  ctx.save(); ctx.translate(X, Y); ctx.scale(k, k); ctx.rotate(.03 - .05 * rch + .02 * Math.sin(t * 3));
  // 肩和背带
  const bl = '#4d86b8', bd = '#33608f', wh = '#fbf5e6', ws = '#c9cbd2'; ctx.save(); ctx.rotate(.04); cel187(ctx, 'M-46 122C-104 132 -146 158 -158 214L-176 420H170L152 214C142 164 104 136 56 124C30 140 -20 140 -46 122Z', wh, ws, { m: 14, lw: 2.6 }); cel187(ctx, 'M-96 420L-92 240C-96 190 -92 160 -84 136L-50 126C-56 170 -50 220 -44 262H62C68 220 72 176 64 128L96 140C108 176 104 220 104 260L112 420Z', bl, bd, { m: 9, lw: 2.6 }); for (const x of [-66, 84]) { ctx.fillStyle = '#f6d67a'; ctx.beginPath(); ctx.arc(x, 250, 9, 0, TAU); ctx.fill(); ctx.lineWidth = 2; ctx.stroke(); }
  cel187(ctx, 'M-34 70L-38 122Q8 158 50 122L44 80Z', '#fbd9b4', '#e2ac86', { m: -8, lw: 2.4 }); cel187(ctx, 'M-52 108C-30 142 40 144 62 110L80 138C40 172 -40 170 -74 134Z', wh, ws, { m: 5, lw: 2.4 }); ctx.restore();
  head187(ctx, t, { open: .85 * (1 - sm), wide: 1 - sm, smile: sm, look: [.75, -.55 + .2 * p], blink: Math.max(0, 1 - Math.abs(q - .95) / .09), wv });
  // 伸出的手臂：从肩到右上，再收回胸前握拳
  const S = [104, 196], up = LAND ? -1.02 : -1.32, ang = lerp(lerp(.9, up, rch), 1.42, dn), len = lerp(150, 204, rch) * (1 - .22 * Math.sin(Math.PI * dn)), H0 = [S[0] + Math.cos(ang) * len, S[1] + Math.sin(ang) * len], [e, h] = ik187(S, H0, 108, 104, 1); cel187(ctx, tube187([V187(S, e, .45), e, h], v => lerp(23, 15, v)), '#fbd9b4', '#e2ac86', { m: 8, lw: 2.4 }); const m = V187(S, e, .78); cel187(ctx, tube187([[92, 176], V187(S, e, .4), m], v => 31 + 9 * Math.sin(v * 3)), wh, ws, { m: 9, lw: 2.4 }); ctx.save(); ctx.translate(...h); hand187(ctx, Math.atan2(h[1] - e[1], h[0] - e[0]), 1.55, dn * .4, -1); ctx.restore(); ctx.restore();
  // 越飞越远的草帽
  const hx = W * (LAND ? .635 : .66) + (W * .30) * Math.pow(p, .8), hy = H * (LAND ? .30 : .26) - H * .20 * p + 22 * u * Math.sin(q * 6), hk = lerp(1.55, .55, eOutCubic(p)) * u; ctx.save(); ctx.translate(hx, hy); ctx.rotate(.4 + q * 2.4); ctx.scale(hk, hk); hat187(ctx, t, 1, 1 + .5 * Math.sin(q * 7)); ctx.restore();
  ctx.save(); ctx.translate(0, H * (LAND ? .16 : .06)); wheat187(ctx, t, s, s.front, q * 30 * u, W * 1.3, wf); ctx.restore(); chaff187(ctx, t, s, .9, 1.1);
}

// ---- 镜头三：沿田埂奔跑，跃过篱笆 ----
const JUMP187 = [6.02, 6.66];
function run187(ctx, t, s) {
  const { u } = s, q = t - CUT187[1], V = 760 * u, cam = q * V, gy = s.gy3, gx = W * (LAND ? .40 : .40), wf = x => .55 + .30 * Math.sin(t * 2.4 - (x + cam * .8) * .005 / u);
  ctx.drawImage(s.far, -q * 26 * u, 0); ctx.drawImage(s.mid, -q * 74 * u - W * .10, 0); smoke187(ctx, t, s, -q * 74 * u - W * .10);
  let g = ctx.createLinearGradient(0, s.top, 0, H); g.addColorStop(0, '#d8b95c'); g.addColorStop(.6, '#b38f42'); g.addColorStop(1, '#7c6228'); ctx.fillStyle = g; ctx.fillRect(0, s.top + 8 * u, W, H); wheat187(ctx, t, s, s.back, cam * .62, W * 1.3, wf);
  // 田埂：草边、土路、碎石和车辙
  const y0 = gy - 52 * u, y1 = gy + (LAND ? 74 : 104) * u, R = mulberry32(3); ctx.fillStyle = '#6f9a44'; ctx.fillRect(0, y0 - 16 * u, W, y1 - y0 + 44 * u); g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, '#dcc794'); g.addColorStop(1, '#c2a26c'); ctx.fillStyle = g; ctx.fillRect(0, y0, W, y1 - y0);
  const span = W * 1.25, wrap = (x, sp) => (((x - cam * sp) % span) + span) % span - W * .1; for (let i = 0; i < 150; i++) { const v = R(), y = lerp(y0 + 6 * u, y1 - 6 * u, v), x = wrap(R() * span, lerp(.93, 1.10, v)); ctx.fillStyle = i % 3 ? 'rgba(140,108,66,.40)' : 'rgba(255,242,208,.6)'; ctx.beginPath(); ctx.ellipse(x, y, (12 + 26 * R()) * u, (2 + 3 * v) * u, 0, 0, TAU); ctx.fill(); }
  ctx.lineCap = 'round'; for (const [yy, sp, n] of [[y0 + 3 * u, .92, 210], [y1 + 14 * u, 1.12, 190]]) for (let i = 0; i < n; i++) { const x = wrap(R() * span, sp), l = (14 + 26 * R()) * u * (sp > 1 ? 1.4 : 1); ctx.strokeStyle = ['#4f8238', '#7fae4c', '#a9cc68'][i % 3]; ctx.lineWidth = (sp > 1 ? 4 : 2.6) * u; const y = yy + R() * 9 * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + l * .2, y - l * .7, x + l * .7, y - l); ctx.stroke(); if (i % 17 === 0) { ctx.fillStyle = i % 2 ? '#fffaf0' : '#f2a7a0'; ctx.beginPath(); ctx.arc(x + l * .7, y - l, 5 * u, 0, TAU); ctx.fill(); } }
  // 篱笆：在跃到最高时正好经过脚下
  const tj = (JUMP187[0] + JUMP187[1]) / 2, fx = gx + (tj - t) * V, post = (x, y, h, w) => { cel187(ctx, `M${x} ${y}L${x + 2 * u} ${y - h}L${x + w / 2} ${y - h - 9 * u}L${x + w - 2 * u} ${y - h}L${x + w} ${y}Z`, '#b98d5c', '#855f3b', { m: 6 * u, lw: 2.6 * u }); };
  const fence = (part) => { const n = 5; for (let i = 0; i < n; i++) { const v = i / (n - 1), x = fx + lerp(62, -74, v) * u, y = lerp(y0 - 24 * u, y1 + 40 * u, v); if ((y < gy) !== part) continue; post(x, y, lerp(112, 136, v) * u, lerp(20, 27, v) * u); if (i < n - 1) for (const h of [.42, .82]) { const v2 = (i + 1) / (n - 1), xa = fx + lerp(62, -74, v2) * u, ya = lerp(y0 - 24 * u, y1 + 40 * u, v2), a = lerp(112, 136, v) * u * h, b = lerp(112, 136, v2) * u * h; cel187(ctx, `M${x + 10 * u} ${y - a - 8 * u}L${xa + 12 * u} ${ya - b - 9 * u}V${ya - b + 9 * u}L${x + 10 * u} ${y - a + 8 * u}Z`, '#c89c69', '#8f6841', { m: 4 * u, lw: 2.4 * u }); } } };
  if (fx > -W * .2 && fx < W * 1.2) fence(true);
  // 女孩
  const j = clamp((t - JUMP187[0]) / (JUMP187[1] - JUMP187[0])), air = j > 0 && j < 1 ? 4 * j * (1 - j) : 0, gk = (LAND ? 1.62 : 1.78) * u, ph = -t * 10.2, leap = { hip: [0, -160], lean: .16, feet: [[92, -58, -.35], [-96, -52, .85]], hands: [[62, -300], [-66, -262]], elb: [-1, -1], grip: [0, 0] }, P = blend187(runPose187(ph), leap, smooth(0, .28, j) * (1 - smooth(.74, 1, j))); P.elb = [-1, air > .3 ? 1 : -1];
  shadow187(ctx, gx, gy + 4 * u, (92 - 34 * air) * u, .36 - .14 * air); ctx.save(); ctx.translate(gx, gy - air * 150 * u); ctx.scale(gk, gk); girl187(ctx, t, { ...P, wv: -.62 - .2 * air, hw: -.85, hr: -.10, face: { smile: .35 + .4 * air, open: .5, wide: .35 * air, look: [.7, -.5] } }); ctx.restore();
  // 扬尘
  for (let i = 0; i < 9; i++) { const t0 = Math.floor(t * 3.25) / 3.25 - i * .308, a = (t - t0) / .8; if (a > 1 || t0 < CUT187[1] || (t0 > JUMP187[0] && t0 < JUMP187[1])) continue; const x = gx - 20 * u - (t - t0) * V * .82, r = (12 + 46 * a) * u; g = ctx.createRadialGradient(x, gy - 10 * u - 20 * a * u, 0, x, gy - 10 * u - 20 * a * u, r); g.addColorStop(0, `rgba(240,222,180,${.6 * (1 - a)})`); g.addColorStop(1, 'rgba(240,222,180,0)'); ctx.fillStyle = g; ctx.fillRect(x - r, gy - r * 2, r * 2, r * 3); }
  if (fx > -W * .2 && fx < W * 1.2) fence(false);
  const hx = gx + W * (LAND ? .30 : .34) + 60 * u * Math.sin(q * 2.2) + 40 * u * q, hy = gy - (LAND ? 640 : 830) * u + 74 * u * Math.sin(q * 3.6 + .5), hk = (LAND ? .80 : .86) * u; ctx.save(); ctx.translate(hx, hy); ctx.rotate(.3 * Math.sin(q * 4.2) + .15); ctx.scale(hk, hk); hat187(ctx, t, 1, 1 + .4 * Math.sin(q * 5)); ctx.restore();
  wheat187(ctx, t, s, s.front, cam * 1.25, W * 1.3, wf); chaff187(ctx, t, s, .8, -.5);
}

// ---- 小屋门前（近景背景，画一次） ----
const door187G = () => LAND ? { gy: H * .855, dx: W * .675, wl: W * .45 } : { gy: H * .74, dx: W * .66, wl: W * .30 };
function house187(R, u) {
  const c = mk(W, H), g = c.getContext('2d'), { gy, dx, wl } = door187G(), dab = (n, x0, y0, x1, y1, cols, rx, ry) => { for (let i = 0; i < n; i++) { g.fillStyle = cols[i % cols.length]; g.beginPath(); g.ellipse(lerp(x0, x1, R()), lerp(y0, y1, R()), rx * u * (.5 + R()), ry * u * (.5 + R()), (R() - .5) * .5, 0, TAU); g.fill(); } };
  // 草地和小路
  let q = g.createLinearGradient(0, gy - 90 * u, 0, H); q.addColorStop(0, '#8fbf5a'); q.addColorStop(1, '#4d8238'); g.fillStyle = q; g.beginPath(); g.moveTo(0, gy - 84 * u); g.quadraticCurveTo(W * .3, gy - 110 * u, W, gy - 60 * u); g.lineTo(W, H); g.lineTo(0, H); g.fill(); g.save(); g.clip(); dab(900, 0, gy - 90 * u, W, H, ['rgba(170,206,104,.35)', 'rgba(60,112,46,.30)', 'rgba(120,170,76,.35)'], 22, 4); g.restore();
  q = g.createLinearGradient(0, gy - 20 * u, 0, H); q.addColorStop(0, '#dfcb98'); q.addColorStop(1, '#bd9c66'); g.fillStyle = q; g.beginPath(); g.moveTo(-10, gy - 34 * u); g.quadraticCurveTo(W * .3, gy - 44 * u, dx - 190 * u, gy - 26 * u); g.lineTo(dx + 210 * u, gy - 20 * u); g.quadraticCurveTo(dx + 150 * u, gy + 70 * u, dx - 60 * u, gy + 96 * u); g.quadraticCurveTo(W * .25, gy + 120 * u, -10, gy + 104 * u); g.fill(); g.save(); g.clip(); dab(240, 0, gy - 40 * u, W, gy + 120 * u, ['rgba(255,242,208,.5)', 'rgba(150,116,72,.30)'], 24, 4); g.restore();
  // 墙
  g.save(); g.beginPath(); g.rect(wl, -10, W, gy - 24 * u + 10); g.clip(); q = g.createLinearGradient(wl, 0, W, 0); q.addColorStop(0, '#f8efda'); q.addColorStop(1, '#e6d8bd'); g.fillStyle = q; g.fillRect(wl, 0, W, gy); dab(700, wl, 0, W, gy, ['rgba(255,252,240,.35)', 'rgba(206,184,146,.22)', 'rgba(226,206,170,.30)'], 46, 13); g.fillStyle = 'rgba(120,96,110,.30)'; const eave = LAND ? 60 * u : 300 * u; g.fillRect(wl, eave, W, 74 * u);
  // 墙脚石头
  for (let r = 0; r < 2; r++) for (let x = wl - 40 * u * r; x < W; ) { const w = (66 + R() * 60) * u; cel187(g, `M${x + 6 * u} ${gy - (104 - r * 40) * u}H${x + w - 6 * u}Q${x + w} ${gy - (84 - r * 40) * u} ${x + w - 5 * u} ${gy - (66 - r * 40) * u}H${x + 5 * u}Q${x} ${gy - (84 - r * 40) * u} ${x + 6 * u} ${gy - (104 - r * 40) * u}Z`, ['#b9b2a6', '#a79f96', '#c8bfae'][Math.floor(R() * 3)], '#857c78', { m: 5 * u, lw: 2 * u }); x += w; } g.restore();
  // 屋檐和瓦
  { const eave = LAND ? 60 * u : 300 * u, x0 = wl - 90 * u; g.fillStyle = '#7b4a34'; g.fillRect(x0, eave - 4 * u, W, 24 * u); g.fillStyle = '#b04a34'; g.beginPath(); g.moveTo(x0, eave); g.lineTo(x0 + 150 * u, -10); g.lineTo(x0 + (LAND ? 50 : 230) * u, -10); g.lineTo(W + 10, -10); g.lineTo(W + 10, eave); g.fill(); for (let r = 0; r * 46 * u < eave + 40 * u; r++) for (let x = x0 + r * 23 * u; x < W + 40 * u; x += 58 * u) { const y = eave - r * 46 * u; cel187(g, `M${x} ${y - 46 * u}H${x + 56 * u}V${y - 10 * u}Q${x + 28 * u} ${y + 12 * u} ${x} ${y - 10 * u}Z`, ['#cf6248', '#c4553c', '#d87457'][Math.floor(R() * 3)], '#93402f', { m: 6 * u, lw: 1.8 * u }); } }
  // 门：木板、小窗、门环；台阶两级
  g.save(); g.translate(dx, gy - 26 * u); g.scale(u, u); cel187(g, 'M-176 0V-560C-176 -668 176 -668 176 -560V0Z', '#a99c8c', '#7f7470', { m: 8 }); const D = cel187(g, 'M-148 0V-548C-148 -636 148 -636 148 -548V0Z', '#4f8f86', '#35685f', { m: 10, lw: 3 }); g.save(); g.clip(D); for (let i = -2; i <= 2; i++) ln187(g, `M${i * 58 + 4} -640V0`, 'rgba(24,60,56,.6)', 3.4); for (let i = 0; i < 90; i++) ln187(g, `M${-148 + R() * 296} ${-R() * 620}v${20 + R() * 60}`, i % 2 ? 'rgba(180,226,206,.22)' : 'rgba(24,60,56,.20)', 3); g.restore(); for (const y of [-470, -120]) cel187(g, `M-148 ${y - 13}H-10Q14 ${y} -10 ${y + 13}H-148Z`, '#5a5250', '#3a3434', { m: 4, lw: 2.4 }); cel187(g, 'M-62 -430V-520C-62 -560 62 -560 62 -520V-430Z', '#ffe7a6', '#efb866', { m: 12, lw: 6, line: '#6b4a34' }); ln187(g, 'M0 -548V-430M-62 -486H62', '#6b4a34', 6); const kn = new Path2D(); kn.arc(112, -290, 15, 0, TAU); cel187(g, kn, '#e8c060', '#a97c30', { m: 5, lw: 2.6 });
  cel187(g, 'M-230 0H230V28H-230Z', '#d2c7b4', '#a0968c', { m: 8, lw: 2.6 }); g.restore();
  // 右侧小窗和花箱
  const wx = LAND ? W * .905 : W * .97; g.save(); g.translate(wx, gy - 330 * u); g.scale(u, u); cel187(g, 'M-92 -150H92V40H-92Z', '#fbf5e6', '#cdbfa6', { m: 6, lw: 3 }); cel187(g, 'M-78 -136H78V28H-78Z', '#5b88a8', '#33566f', { m: 22, lw: 2.4 }); ln187(g, 'M0 -136V28M-78 -54H78', '#fbf5e6', 9); cel187(g, 'M-104 46H104V88H-104Z', '#b77a4a', '#7e4f30', { m: 6, lw: 3 }); for (let i = 0; i < 38; i++) { const x = -98 + R() * 196, y = 44 - R() * 40; g.fillStyle = ['#4f8a3c', '#77ad4c'][i % 2]; g.beginPath(); g.ellipse(x, y, 15, 7, R() * 3, 0, TAU); g.fill(); } for (let i = 0; i < 26; i++) { g.fillStyle = ['#e9604c', '#ffd257', '#fff6e6'][i % 3]; g.beginPath(); g.arc(-96 + R() * 192, 36 - R() * 44, 7 + R() * 4, 0, TAU); g.fill(); } g.restore();
  // 墙角爬藤、门边花盆
  for (const [x, y, r] of [[wl + 8 * u, gy - 150 * u, 74], [wl + 26 * u, gy - 300 * u, 60], [wl + 4 * u, gy - 430 * u, 48], [wl + 14 * u, gy - 226 * u, 62], [wl + 12 * u, gy - 366 * u, 50], [wl - 4 * u, gy - 96 * u, 70], [wl + 2 * u, gy - 500 * u, 38], [wl - 30 * u, gy - 54 * u, 66]]) canopy(g, x, y, r * u, R);
  for (const [x, k, col] of [[dx + 236 * u, 1, '#f2867a'], [dx + (LAND ? 336 : 330) * u, .8, '#fff2c8']]) { g.save(); g.translate(x, gy - 4 * u); g.scale(u * k, u * k); for (let i = 0; i < 40; i++) { const a = -Math.PI * R(), r = 60 * Math.sqrt(R()); g.fillStyle = ['#3f7a38', '#5f9a44', '#8cc05a'][i % 3]; g.beginPath(); g.ellipse(Math.cos(a) * r, -92 + Math.sin(a) * r, 19, 9, a, 0, TAU); g.fill(); } for (let i = 0; i < 16; i++) { const a = -Math.PI * R(), r = 62 * Math.sqrt(R()); g.fillStyle = i % 4 ? col : '#fff'; g.beginPath(); g.arc(Math.cos(a) * r, -96 + Math.sin(a) * r, 10, 0, TAU); g.fill(); } cel187(g, 'M-46 -80H46L34 0H-34Z', '#c8714a', '#8c4830', { m: 8, lw: 3 }); cel187(g, 'M-52 -92H52V-72H-52Z', '#d47e54', '#96502f', { m: 5, lw: 3 }); g.restore(); }
  return c;
}
// ---- 猫：正面坐着，尾巴搭在身侧 ----
function cat187(g, t, k) { const a = '#f3e3c8', b = '#c9a988', o = '#d98f4e', od = '#a96530'; const tl = Math.sin(t * 3) * 14; cel187(g, tube187([[40, -14], [96, -20], [112, -70 + tl], [92, -104 + tl]], v => 13 - 4 * v), o, od, { m: 4, lw: 2.6 }); cel187(g, 'M-40 -112C-66 -70 -70 -20 -52 0H52C70 -20 66 -70 40 -112Z', a, b, { m: 10, lw: 2.8 }); g.save(); g.clip(new Path2D('M-40 -112C-66 -70 -70 -20 -52 0H52C70 -20 66 -70 40 -112Z')); for (const d of ['M-70 -90Q-40 -84 -38 -70Q-52 -66 -72 -70Z', 'M-76 -54Q-44 -50 -42 -36Q-56 -32 -76 -38Z', 'M70 -90Q40 -84 38 -70Q52 -66 72 -70Z', 'M76 -54Q44 -50 42 -36Q56 -32 76 -38Z']) { g.fillStyle = o; g.fill(new Path2D(d)); } g.restore(); for (const x of [-20, 20]) { cel187(g, `M${x - 17} -44C${x - 18} -20 ${x - 21} -8 ${x - 19} 2H${x + 19}C${x + 21} -8 ${x + 18} -20 ${x + 17} -44`, a, b, { m: 5, lw: 2.4 }); ln187(g, `M${x - 6} -2v-7M${x + 6} -2v-7`, LN187, 2); }
  g.save(); g.translate(0, -138 + 2 * Math.sin(t * 2)); g.rotate(k); for (const s of [-1, 1]) cel187(g, `M${s * 14} -44L${s * 46} -78L${s * 54} -22Z`, o, od, { m: 4, lw: 2.6 }); cel187(g, 'M0 -50C40 -50 60 -26 58 4C56 32 30 44 0 44C-30 44 -56 32 -58 4C-60 -26 -40 -50 0 -50Z', a, b, { m: 9, lw: 2.8 }); g.fillStyle = o; g.fill(new Path2D('M0 -49C40 -50 58 -28 57 -2C40 -12 20 -14 10 -30L0 -12L-10 -30C-20 -14 -40 -12 -57 -2C-58 -28 -40 -50 0 -49Z')); }
function catFace187(g, t, op) { for (const s of [-1, 1]) { if (op > .3) { g.fillStyle = '#e9c23f'; g.beginPath(); g.ellipse(s * 24, 4, 11, 12 * op, 0, 0, TAU); g.fill(); g.strokeStyle = LN187; g.lineWidth = 2.6; g.stroke(); g.fillStyle = '#2a1c18'; g.beginPath(); g.ellipse(s * 24, 3, 4.6, 9.5 * op, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(s * 24 - 3, -2, 2.6, 0, TAU); g.fill(); } else ln187(g, `M${s * 24 - 11} 4Q${s * 24} 12 ${s * 24 + 11} 4`, LN187, 3); ln187(g, `M${s * 38} 18L${s * 72} 13M${s * 38} 23L${s * 71} 27`, 'rgba(80,56,44,.6)', 1.8); } g.fillStyle = '#d87468'; g.fill(new Path2D('M-6 13H6L0 20Z')); ln187(g, 'M0 20V25M0 25Q-7 32 -14 27M0 25Q7 32 14 27', LN187, 2.4); }

// ---- 镜头四：草帽飘下来，扣在门前的猫头上，女孩跑到笑了 ----
const LAND187 = 8.42;
function door187(ctx, t, s) {
  const { u } = s, q = t - CUT187[2], D = 9.8 - CUT187[2], p = q / D, { gy, dx } = door187G(), z = 1 + .035 * eInOutCubic(p); ctx.translate(W * .55 * (1 - z), H * .7 * (1 - z)); ctx.scale(z, z); ctx.drawImage(s.far, 0, 0, s.far.width, s.top, -W * .22 - 6 * u * q, 0, s.far.width * 1.12, gy - 30 * u); ctx.drawImage(s.mid, -W * .42 - 14 * u * q, gy - s.top - 60 * u); ctx.drawImage(s.house, 0, 0);
  // 树影在墙上晃
  ctx.save(); ctx.globalAlpha = .10; ctx.filter = `blur(${9 * u}px)`; ctx.fillStyle = '#5a4a70'; const R = mulberry32(4); for (let i = 0; i < 60; i++) { const x = W * (LAND ? .50 : .36) + R() * W * .5 + 9 * u * Math.sin(t * 2.3 + i), y = R() * gy * .72 + 7 * u * Math.sin(t * 1.9 + i * 2); ctx.beginPath(); ctx.ellipse(x, y, (30 + 40 * R()) * u, (14 + 16 * R()) * u, R() * 3, 0, TAU); ctx.fill(); } ctx.restore();
  // 猫
  const cx = dx - (LAND ? 30 : 40) * u, cy = gy - 28 * u, ck = 1.18 * u, bump = Math.max(0, t - LAND187), sq = Math.exp(-bump * 7) * Math.sin(bump * 22) * (bump > 0 ? .10 : 0), nod = bump > 0 ? .10 * Math.exp(-bump * 3) * Math.sin(bump * 12) + .07 : 0; shadow187(ctx, cx + 10 * u, cy + 2 * u, 92 * u, .32); ctx.save(); ctx.translate(cx, cy); ctx.scale(ck * (1 + sq), ck * (1 - sq)); cat187(ctx, t, nod); catFace187(ctx, t, bump > .32 ? 1 : bump > 0 ? .1 : .1); if (bump > 0) { ctx.save(); ctx.translate(2, -40 + 8 * Math.exp(-bump * 9)); ctx.rotate(-.10); ctx.scale(.86, .80); hat187(ctx, t, .3); ctx.restore(); } ctx.restore(); ctx.restore();
  // 飘落的草帽
  if (bump <= 0) { const v = q / (LAND187 - CUT187[2]), sw = Math.sin(v * 9.5) * (1 - v), x = lerp(W * .16, cx, eInOutCubic(v)) + sw * 110 * u, y = lerp(-90 * u, cy - 212 * u, v * v * .35 + v * .65) - 40 * u * Math.sin(v * Math.PI); ctx.save(); ctx.translate(x, y); ctx.rotate(sw * .7); ctx.scale(1.02 * u, 1.02 * u); hat187(ctx, t, 1, 1 + .35 * sw); ctx.restore(); }
  // 女孩：跑进来、收步、笑
  const st = clamp((t - 7.78) / 1.0), e = 1 - Math.pow(1 - st, 2.2), gx = lerp(-W * .16, W * (LAND ? .335 : .235), e), run = 1 - smooth(.62, 1, st), gk = (LAND ? 1.62 : 1.66) * u, ph = -(gx / (118 * u)), lf = smooth(9.0, 9.3, t), breath = Math.sin(t * 9) * 2 * (1 - run); const idle = { hip: [0, -157 + breath * .6], lean: .05 + .05 * Math.abs(Math.sin(t * 8)) * lf, feet: [[20, 0, 0], [-12, 0, 0]], hands: [[lerp(18, 92, lf), lerp(-166, -262, lf)], [lerp(-13, 14, lf), lerp(-165, -206, lf)]], elb: [-1, -1], grip: [.25, .3] };
  shadow187(ctx, gx, gy + 40 * u, 88 * u); ctx.save(); ctx.translate(gx, gy + 38 * u); ctx.scale(gk, gk); girl187(ctx, t, { ...blend187(idle, runPose187(ph), run), elb: [-1, -1], wv: lerp(.12, -.55, run), hw: lerp(.16, -.7, run), hr: .05 * Math.sin(t * 8) * lf, face: { smile: lerp(.35, 1, lf), open: .5, wide: .7 * smooth(8.45, 8.6, t) * (1 - lf), look: [.7, .35] } }); ctx.restore();
  // 前景草和花
  const Q = mulberry32(12), b0 = LAND ? H * 1.02 : H * 1.01; ctx.lineCap = 'round'; for (let i = 0; i < (LAND ? 260 : 300); i++) { const x = Q() * W * 1.05, y = b0 - Q() * (LAND ? 40 : 190) * u, l = (40 + 60 * Q()) * u, w = .25 + .2 * Math.sin(t * 2.4 - x * .006 / u + i); ctx.strokeStyle = ['#3f7a34', '#62993f', '#93c058', '#b9d878'][i % 4]; ctx.lineWidth = 5 * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.quadraticCurveTo(x + w * l * .3, y - l * .7, x + w * l, y - l); ctx.stroke(); if (i % 11 === 0) { ctx.fillStyle = ['#fffaf0', '#f5d64e', '#f2a7a0'][i % 3]; ctx.beginPath(); ctx.arc(x + w * l, y - l, 9 * u, 0, TAU); ctx.fill(); } }
}
