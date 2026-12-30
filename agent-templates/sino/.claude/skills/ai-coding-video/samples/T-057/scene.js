// 纸张在桌上越堆越高、被吸进官网真实的搜索框，课程卡弹出后镜头沿一根青藤走过岗位、答题卡和年份，四千个点最后聚成官网的 Logo。
// 官网截图部件、Logo、文案取自 www.hqqt.com，其余画面由 Canvas 2D 画出；每个动作对着旁白的时刻走。
const SANS = "'Noto Sans SC'", G1 = '#00D26E', G2 = '#00B4DC', INK = '#14251F', DEEP = '#063B2D';
const font = (px, w = 700) => `${w} ${px}px ${SANS}`;
const CAPS = [
  [.25, 2.98, '对账、报表、周报、PPT', INK], [3.02, 4.42, '是不是又占了你一整天？', INK],
  [4.55, 5.6, '来环球青藤', INK], [5.65, 7.02, '说出工作难题', INK], [7.06, 9.0, '选岗位，或者搜技能', INK], [9.04, 10.1, '找到该学的课', INK],
  [10.4, 13.68, '财务、人力、建工、教师', INK], [13.72, 15.12, '都有自己岗位的 AI 课', INK],
  [16.85, 18.8, '建筑工程、消防安全', '#fff'], [18.84, 20.9, '财会金融、医药健康', '#fff'], [20.94, 21.72, '也都能学', '#fff'],
  [21.96, 24.72, '从 2003 年起，我们一直做职业教育', '#fff'], [24.86, 26.72, '累计注册学员超过 4000 万', '#fff'],
];
const SHEET_T = [-.2, .78, 1.48, 2.16];
const EXTRA = Array.from({ length: 20 }, (_, i) => [2.75 + 1.45 * Math.pow(i / 19, .85), i % 4]);
const ROLE_T = [10.45, 11.28, 12.25, 13.02];
const ROLES = [['财务+AI', '提效财务处理，让数据支持经营'], ['人力+AI', '减少人事事务，聚焦人才与组织'], ['建工+AI', '用AI辅助工程，让项目推进更高效'], ['教师+AI', '用AI高效备课，让知识讲得更清楚']];
const EXAM_T = [16.88, 17.9, 18.93, 20.0], EXAMS = ['建筑工程', '消防安全', '财会金融', '医药健康'], PICK = [1, 2, 0, 3];
const STAGES = [[2003, '初创期'], [2007, '成长期'], [2015, '二次创业期'], [2019, '技能线拓展期'], [2023, '平台模式增长期']];
const N = 4000;

function shadow(ctx, c, b, y) { ctx.shadowColor = c; ctx.shadowBlur = b; ctx.shadowOffsetY = y; }
function txt(ctx, s, x, y, f, c, al = 'left') { ctx.font = f; ctx.fillStyle = c; ctx.textAlign = al; ctx.fillText(s, x, y); }
function grad(ctx, x0, y0, x1, y1) { const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, G1); g.addColorStop(1, G2); return g; }
function leaf(ctx, x, y, a, len, c) {                       // 一片藤叶：根在 (x,y)，朝 a 方向
  if (len < 1) return;
  ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.beginPath(); ctx.moveTo(0, 0);
  ctx.bezierCurveTo(len * .1, -len * .42, len * .62, -len * .46, len, 0); ctx.bezierCurveTo(len * .72, len * .3, len * .25, len * .32, 0, 0);
  ctx.fillStyle = c || grad(ctx, len, 0, 0, 0); ctx.fill(); ctx.restore();
}
function vine(ctx, pts, p, w, leaves, t, col) {             // 藤：长到 p，沿途的叶子随后张开、轻轻晃
  if (p <= 0) return; ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = w;
  const a = pts[0], b = pts[pts.length - 1]; ctx.strokeStyle = col || grad(ctx, a[0], a[1], b[0], b[1]); drawPartial(ctx, pts, p);
  for (const [k, side, len] of leaves) {
    const i = Math.min(pts.length - 2, Math.floor(k * (pts.length - 1))), q = pts[i], r = pts[i + 1], an = Math.atan2(r[1] - q[1], r[0] - q[0]);
    leaf(ctx, q[0], q[1], an + side * (.85 + .08 * Math.sin(t * 2.1 + k * 19)), len * eOutBack(clamp((p - k) * 7)));
  }
  ctx.restore();
}
function arrow(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); shadow(ctx, 'rgba(0,40,25,.35)', 14, 5); ctx.beginPath();
  [[0, 0], [0, 46], [11, 36], [19, 54], [28, 50], [20, 33], [35, 32]].forEach((q, i) => i ? ctx.lineTo(...q) : ctx.moveTo(...q)); ctx.closePath();
  ctx.fillStyle = INK; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.lineJoin = 'round'; ctx.stroke(); ctx.restore();
}

// ---------- 桌上的四种活 ----------
const SW = 420, SH = LAND ? 520 : 540;
function makeSheet(k) {
  const c = mk(SW * 1.5, SH * 1.5), g = c.getContext('2d'); g.scale(1.5, 1.5);
  g.fillStyle = '#fff'; g.fillRect(0, 0, SW, SH); g.strokeStyle = '#D5DDD8'; g.lineWidth = 2; g.strokeRect(1, 1, SW - 2, SH - 2);
  const R = mulberry32(20 + k), H0 = 190;
  const accent = ['#E0702E', '#2E6BE0', '#7A54D6', '#E29A12'][k];
  g.fillStyle = accent; g.fillRect(0, 0, SW, 14);
  txt(g, ['对账', '报表', '周报', 'PPT'][k], 34, 132, font(104, 900), INK);
  if (k === 0) for (let i = 0; i < 6; i++) {
    const y = H0 + i * 53; g.fillStyle = i % 2 ? '#fff' : '#F3F6F4'; g.fillRect(24, y, SW - 48, 53);
    g.fillStyle = '#B9C6C0'; g.fillRect(40, y + 19, 70 + R() * 50, 14); g.fillStyle = '#7F918A'; g.fillRect(200, y + 19, 60 + R() * 40, 14);
    g.strokeStyle = i === 2 || i === 4 ? '#E23D3D' : '#8FB8A6'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath();
    if (i === 2 || i === 4) { g.arc(352, y + 26, 13, .4, 6); } else { g.moveTo(338, y + 26); g.lineTo(348, y + 36); g.lineTo(368, y + 15); } g.stroke();
  }
  if (k === 1) {
    g.strokeStyle = '#DCE4E0'; g.lineWidth = 2; for (let i = 0; i <= 6; i++) { g.beginPath(); g.moveTo(24, H0 + i * 51); g.lineTo(SW - 24, H0 + i * 51); g.stroke(); }
    for (let i = 0; i <= 4; i++) { g.beginPath(); g.moveTo(24 + i * 93, H0); g.lineTo(24 + i * 93, H0 + 306); g.stroke(); }
    [.35, .6, .45, .8, .55, .95].forEach((v, i) => { g.fillStyle = i % 2 ? '#9BBBF2' : accent; g.fillRect(44 + i * 58, H0 + 306 - v * 270, 38, v * 270); });
  }
  if (k === 2) for (let i = 0; i < 9; i++) { g.fillStyle = i % 3 ? '#CBD6D1' : accent; g.fillRect(i % 3 ? 62 : 34, H0 + i * 34, i % 3 ? 180 + R() * 140 : 130 + R() * 90, 14); }
  if (k === 3) {
    g.fillStyle = '#FFF3DC'; g.fillRect(28, H0, SW - 56, 226); g.fillStyle = '#EBCF97'; g.beginPath(); g.arc(135, H0 + 113, 74, 0, TAU); g.fill();
    g.fillStyle = accent; g.beginPath(); g.moveTo(135, H0 + 113); g.arc(135, H0 + 113, 74, -1.57, 1); g.fill();
    [150, 120, 138, 90].forEach((w, i) => { g.fillStyle = '#D9BE86'; g.fillRect(236, H0 + 46 + i * 36, w - 10, 14); });
    for (let i = 0; i < 3; i++) { g.fillStyle = '#EEF1EF'; g.fillRect(28 + i * 124, H0 + 246, 112, 64); }
  }
  return c;
}
const DESK = LAND ? { p: [[270, 590], [730, 610], [1190, 585], [1650, 608]], clock: [960, 190, 150] } : { p: [[290, 740], [790, 700], [280, 1345], [800, 1310]], clock: [540, 330, 200] };
function desk2(ctx, t, s) { desk(ctx, t, s, true); }
function desk(ctx, t, s, only) {
  const day = inv(.2, 4.2, t), suck = LAND ? [960, 660] : [540, 900];
  if (!only) {
  ctx.fillStyle = '#E4EAE6'; ctx.fillRect(0, 0, W, H);
  const lx = lerp(W * .1, W * .95, day), g = ctx.createRadialGradient(lx, H * .1, 0, lx, H * .1, LONG); g.addColorStop(0, day > .5 ? `rgba(255,${Math.round(lerp(250, 200, day))},${Math.round(lerp(235, 140, day))},.95)` : 'rgba(255,250,235,.95)'); g.addColorStop(1, `rgba(90,110,120,${lerp(.05, .5, day)})`);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  }
  // 镜头先贴着第一张纸，纸越多拉得越远
  const [fx, fy, z] = keyAt(LAND ? [[.5, [270, 600, 1.28]], [.95, [500, 600, 1.2]], [1.2, [500, 600, 1.2]], [1.65, [730, 590, 1.1]], [1.95, [730, 590, 1.1]], [2.35, [960, 540, 1]]]
    : [[.5, [290, 700, 1.5]], [.95, [540, 740, 1.12]], [1.2, [540, 740, 1.12]], [1.65, [540, 960, 1]]], t), push = z * (1 + .03 * day);
  ctx.save(); ctx.translate(W / 2, lerp(LAND ? 600 : 960, H / 2, inv(1.28, 1, z))); ctx.scale(push, push); ctx.translate(-fx, -fy);
  const all = SHEET_T.map((x, i) => [x, i]).concat(EXTRA), cnt = [0, 0, 0, 0];
  all.forEach(([t0, k], n) => {
    const d = cnt[k]++, e = inv(t0, t0 + .2, t); if (e <= 0) return;
    const [px, py] = DESK.p[k], rot = (hash1(n * 7 + 3) - .5) * (d ? .17 : .08), q = eInCubic(inv(4.28 + k * .04 + (5 - d) * .015, 4.78 + k * .04, t));
    if (q >= 1) return;
    const z = lerp(d ? 1.3 : 1.6, 1, eOutCubic(e)), hit = Math.exp(-Math.max(0, t - t0 - .2) * 14) * (e >= 1 ? 1 : 0);
    let x = px + (hash1(n * 3) - .5) * (d ? 26 : 0), y = py - d * 9 - (1 - e) * (d ? 70 : 160) + hit * 6;
    x = lerp(x, suck[0], q); y = lerp(y, suck[1], q) - Math.sin(q * Math.PI) * 90;
    ctx.save(); ctx.globalAlpha = clamp(e * 3); ctx.translate(x, y); ctx.rotate(rot + q * 1.2 * (k % 2 ? 1 : -1)); const sc = z * lerp(1, .06, q); ctx.scale(sc, sc);
    shadow(ctx, 'rgba(20,40,32,.28)', lerp(60, 18, e), lerp(70, 9, e)); ctx.drawImage(s.sheets[k], -SW / 2, -SH / 2, SW, SH); ctx.restore();
  });
  ctx.restore();
  // 一天从 9 点走到 18 点半
  const m = Math.round(lerp(540, 1110, t < 2.7 ? .4 * inv(.2, 2.7, t) : .4 + .6 * smooth(2.7, 4.2, t)) / 5) * 5, hh = String(Math.floor(m / 60)).padStart(2, '0'), mm = String(m % 60).padStart(2, '0');
  const ca = 1 - inv(4.3, 4.55, t); ctx.globalAlpha = ca;
  const [cx, cy, cs] = DESK.clock; txt(ctx, `${hh}:${mm}`, cx, cy, `700 ${cs}px 'JetBrains Mono'`, t > 3.8 ? '#C2410C' : INK, 'center'); ctx.globalAlpha = 1;
}

// ---------- 官网：说难题、选岗位、搜技能 ----------
function siteBg(ctx, t) {
  ctx.fillStyle = '#FAFEFC'; ctx.fillRect(0, 0, W, H);
  [[W * .95, H * .1, .5, '0,200,125', .26], [W * .02, H * .62, .42, '90,230,150', .24], [W * .75, H * 1.02, .4, '0,180,220', .14]].forEach(([x, y, r, c, a], i) => {
    x += Math.sin(t * .7 + i * 2) * 50; const g = ctx.createRadialGradient(x, y, 0, x, y, LONG * r); g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(1, `rgba(${c},0)`); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  });
}
const BX = LAND ? { s: 2.45, x: 233, y: 588, w: 593, sub: 529, logo: [225, 62, 400], ttl: [233, 208, 1.75], pills: [[0, 0], [1, 0], [2, 0]], py: 868 }
  : { s: 2.45, x: 50, y: 905, w: 400, sub: 336, logo: [66, 200, 600], ttl: [58, 440, 2.02], pills: [[0, 0], [1, 1], [2, 2]], py: 1210 };
const ASK = ['怎么用AI生成PPT', '想做短视频，但不会拍也不会剪', '怎么用AI做商品图、写卖点'];
const CARDP = LAND ? [[262, 70], [972, 70], [262, 506], [972, 506]] : [[70, 250], [324, 700], [70, 1150]];
function site(ctx, t, s) {
  siteBg(ctx, t);
  const up = eInOutCubic(inv(9.12, 9.55, t)) * (LAND ? 1000 : 1750), S = BX.s;
  ctx.save(); ctx.translate(0, -up);
  // Logo、主标题
  const lo = eOutCubic(inv(4.5, 4.85, t)), [lx, ly, lw] = BX.logo;
  ctx.save(); ctx.globalAlpha = lo; ctx.drawImage(s.logo, lx, ly + (1 - lo) * 40, lw, lw * 364.84 / 1328.28); ctx.restore();
  const to = eOutCubic(inv(4.8, 5.2, t)), [tx, ty, ts] = BX.ttl;
  ctx.save(); ctx.globalAlpha = to; ctx.drawImage(s.title, tx - 12 * ts, ty - 12 * ts + (1 - to) * 60, 502 * ts, 140 * ts); ctx.restore();
  if (LAND) vine(ctx, Array.from({ length: 70 }, (_, i) => { const k = i / 69; return [1960 - k * 720, 40 + Math.sin(k * 5.2) * 90 + k * 270]; }), eOutCubic(inv(4.8, 8, t)), 12, [[.08, 1, 120], [.2, -1, 130], [.32, 1, 120], [.45, -1, 116], [.57, 1, 108], [.7, -1, 100], [.82, 1, 90], [.96, -1, 86]], t);
  // 搜索框：纸张被吸进来时弹一下
  const bo = eOutBack(inv(4.45, 4.85, t)), pul = 1 + .025 * Math.exp(-(((t - 4.95) / .12) ** 2)), bw = BX.w * S, ctxx = BX.x + bw / 2, cyy = BX.y + 44 * S;
  ctx.save(); ctx.globalAlpha = clamp(bo); ctx.translate(ctxx, cyy); ctx.scale(lerp(.7, 1, bo) * pul, lerp(.7, 1, bo) * pul); ctx.translate(-bw / 2, -44 * S);
  ctx.drawImage(s.box, -70 * S, -70 * S, (BX.w + 140) * S, 228 * S);
  // 打字：先盖住，再逐字露出
  const tp = Math.floor(inv(5.75, 6.95, t) * 16) / 16, x0 = 15.5 * S, x1 = 275 * S, cxx = lerp(x0, 257 * S, tp);
  ctx.fillStyle = '#fff'; ctx.fillRect(cxx, 21 * S, x1 - cxx + 4, 25 * S);
  if (t < 9 && Math.floor(t * 3) % 2 === 0 || (t > 5.75 && t < 6.95)) { ctx.fillStyle = '#00B871'; ctx.fillRect(cxx + 4, 23 * S, 5, 20 * S); }
  // 三个入口依次点到
  [[50, 5.72, 7.0], [150, 7.12, 8.0], [252, 8.06, 9.3]].forEach(([mx, a, b]) => {
    const p = eOutCubic(inv(a, a + .25, t)) * (1 - inv(b, b + .15, t)); if (p <= 0) return;
    ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = p; rr(ctx, (mx - 47 * p) * S, -31 * S, 94 * p * S, 27 * S, 13 * S); ctx.fillStyle = '#B9F5D6'; ctx.fill(); ctx.restore();
    const rp = inv(a, a + .5, t); ctx.globalAlpha = 1 - rp; ctx.strokeStyle = G1; ctx.lineWidth = 6; ctx.beginPath(); ctx.arc(mx * S, -18 * S, 20 + rp * 90, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1;
  });
  const ck = inv(8.95, 9.4, t); if (ck > 0 && ck < 1) { ctx.globalAlpha = 1 - ck; ctx.strokeStyle = G2; ctx.lineWidth = 10; rr(ctx, (BX.sub - 42) * S - ck * 50, 25 * S - ck * 50, 84 * S + ck * 100, 39 * S + ck * 100, 40 + ck * 40); ctx.stroke(); ctx.globalAlpha = 1; }
  const [ax, ay] = keyAt([[5.2, [330, 150]], [5.65, [58, -10]], [6.9, [58, -10]], [7.1, [158, -10]], [7.85, [158, -10]], [8.05, [262, -10]], [8.6, [262, -10]], [8.92, [BX.sub + 14, 50]]], t);
  const press = 1 - .15 * [5.72, 7.12, 8.06, 8.95].reduce((m, k) => Math.max(m, Math.exp(-(((t - k) / .07) ** 2))), 0);
  ctx.globalAlpha = inv(5.2, 5.4, t); arrow(ctx, ax * S, ay * S, 1.35 * press); ctx.restore();
  // 大家正在问
  ctx.font = font(40, 400); const ws = ASK.map(a => ctx.measureText(a).width + 72), tot = ws.reduce((a, b) => a + b) + 48; let px = (W - tot) / 2;
  ASK.forEach((a, i) => {
    const p = eOutBack(inv(5.5 + i * .5, 5.85 + i * .5, t)), x = LAND ? px : (i === 1 ? W - ws[1] - 60 : 60), y = BX.py + (LAND ? 0 : i * 132) + Math.sin(t * 1.8 + i) * 6; px += ws[i] + 24; if (p <= 0) return;
    ctx.save(); ctx.globalAlpha = clamp(p); ctx.translate(x + ws[i] / 2, y + 40 + (1 - p) * 50); rr(ctx, -ws[i] / 2, -42, ws[i], 84, 42); shadow(ctx, 'rgba(0,120,80,.14)', 24, 8); ctx.fillStyle = '#fff'; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.strokeStyle = '#BFE9D6'; ctx.lineWidth = 2; ctx.stroke(); txt(ctx, a, 0, 14, font(40, 400), INK, 'center'); ctx.restore();
  });
  ctx.restore();
  // 课程卡从「开始」里飞出来
  const bx = BX.x + BX.sub * S, by = BX.y + 44 * S;
  CARDP.forEach(([x, y], i) => {
    const p = inv(9.0 + i * .09, 9.5 + i * .09, t); if (p <= 0) return; const e = eOutBack(p, 1.1), w = 686, h = 411.6;
    const X = lerp(bx, x + w / 2, e), Y = lerp(by, y + h / 2, e) + Math.sin(t * 2 + i) * 5; ctx.save(); ctx.translate(X, Y); ctx.scale(lerp(.1, 1, e), lerp(.1, 1, e)); ctx.rotate((1 - e) * (i % 2 ? .6 : -.6));
    shadow(ctx, 'rgba(0,110,75,.18)', 44, 16); rr(ctx, -w / 2 + 2, -h / 2 + 2, w - 4, h - 4, 38); ctx.fillStyle = '#fff'; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.clip(); ctx.drawImage(s.cards[i], 120, 120, 1120, 672, -w / 2, -h / 2, w, h); ctx.restore();
  });
}

// ---------- 岗位 ----------
const RP = LAND ? { w: 420, h: 568, p: [[50, 262], [515, 292], [980, 262], [1445, 292]], head: [70, 142], more: 913 } : { w: 455, h: 562, p: [[45, 318], [580, 366], [45, 922], [580, 970]], head: [70, 262], more: 1576 };
const RV = LAND ? Array.from({ length: 90 }, (_, i) => { const x = -60 + i * 23; return [x, 232 + Math.sin(i * .21) * 20]; }) : Array.from({ length: 90 }, (_, i) => [540 + Math.sin(i * .19) * 17, 290 + i * 14]);
const RL = LAND ? [[.1, -1, 74], [.24, -1, 60], [.45, -1, 80], [.68, -1, 62], [.83, -1, 84], [.94, -1, 66]] : [[.02, -1, 60], [.45, 1, 44], [.5, -1, 44], [.97, 1, 60]];
function art(ctx, k, a, t) {                                // 340×230 的小场景，a 是出场后的秒数
  ctx.lineCap = ctx.lineJoin = 'round';
  if (k === 0) {
    ctx.strokeStyle = '#F6D7AF'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(10, 215); ctx.lineTo(330, 215); ctx.stroke();
    const v = [.35, .5, .42, .7, .92]; v.forEach((q, i) => { const h = 180 * q * eOutBack(inv(.15 + i * .1, .55 + i * .1, a)) * (1 + .03 * Math.sin(t * 3 + i)); ctx.fillStyle = i === 4 ? '#FF9B1F' : '#FFCF92'; rr(ctx, 26 + i * 62, 213 - h, 42, Math.max(h, 1), 8); ctx.fill(); });
    ctx.strokeStyle = INK; ctx.lineWidth = 6; drawPartial(ctx, v.map((q, i) => [47 + i * 62, 188 - 180 * q]), inv(.5, 1.1, a));
  } else if (k === 1) {
    [[60, 150], [170, 118], [280, 150]].forEach(([x, y], i) => {
      const e = eOutBack(inv(.1 + i * .14, .5 + i * .14, a)), yy = y + (1 - e) * 90 - Math.abs(Math.sin(t * 2.6 + i)) * 7, r = i === 1 ? 36 : 28; ctx.globalAlpha = clamp(e);
      ctx.fillStyle = ['#7FB2FF', '#2E6BE0', '#7FB2FF'][i]; ctx.beginPath(); ctx.arc(x, yy, r, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.arc(x, yy + r * 2.35, r * 1.45, Math.PI, 0); ctx.fill(); ctx.globalAlpha = 1;
    });
    ctx.strokeStyle = '#2E6BE0'; ctx.lineWidth = 5; const p = inv(.6, 1.1, a); drawPartial(ctx, [[60, 96], [60, 40], [170, 40], [170, 62]], p); drawPartial(ctx, [[280, 96], [280, 40], [170, 40]], p);
  } else if (k === 2) {
    for (let i = 0; i < 4; i++) { const e = eOutCubic(inv(.15 + i * .2, .4 + i * .2, a)), y = 172 - i * 40 - (1 - e) * 70; ctx.globalAlpha = e; ctx.fillStyle = i % 2 ? '#8ADFC0' : '#23B98A'; ctx.fillRect(34, y, 130, 38); ctx.fillStyle = '#fff'; [50, 90, 130].forEach(x => ctx.fillRect(x, y + 10, 20, 18)); ctx.globalAlpha = 1; }
    ctx.strokeStyle = '#FF9B1F'; ctx.lineWidth = 9; ctx.beginPath(); ctx.moveTo(272, 212); ctx.lineTo(272, 22); ctx.stroke(); const sw = 1 - .12 * (1 + Math.sin(t * 1.6)); ctx.beginPath(); ctx.moveTo(320, 40); ctx.lineTo(272 - 190 * sw, 40); ctx.moveTo(272, 20); ctx.lineTo(200, 40); ctx.stroke();
    const hx = 272 - 150 * sw + 10; ctx.lineWidth = 4; ctx.strokeStyle = INK; const hy = 40 + 1 + (a < 1 ? 0 : 0); ctx.beginPath(); ctx.moveTo(210, 40); ctx.lineTo(210, 100 + Math.sin(t * 2.4) * 16); ctx.stroke(); ctx.fillStyle = INK; ctx.fillRect(194, 100 + Math.sin(t * 2.4) * 16, 32, 22);
    ctx.fillStyle = '#CFE9DD'; ctx.fillRect(10, 210, 320, 8);
  } else {
    rr(ctx, 14, 14, 312, 176, 14); ctx.fillStyle = '#0B5A44'; ctx.fill(); ctx.lineWidth = 9; ctx.strokeStyle = '#D9A55E'; ctx.stroke();
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 6; const e = drawPartial(ctx, [[48, 150], [48, 52], [48, 150], [150, 150], [48, 150], [70, 128], [92, 98], [116, 78], [146, 62]], inv(.15, .8, a));
    [[180, 62, 110], [180, 96, 80], [180, 130, 100]].forEach(([x, y, w], i) => { const p = inv(.6 + i * .18, .8 + i * .18, a); if (p > 0) { ctx.strokeStyle = i ? 'rgba(255,255,255,.7)' : '#FFD56B'; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * p, y); ctx.stroke(); } });
    const by = 206 + Math.sin(t * 3) * 3; ctx.fillStyle = '#FFCF92'; rr(ctx, 40, by, 70, 16, 5); ctx.fill(); ctx.fillStyle = '#7FB2FF'; rr(ctx, 124, by + 2, 50, 14, 5); ctx.fill();
  }
}
function roles(ctx, t, s) {
  siteBg(ctx, t + 9);
  txt(ctx, 'AI 在你的岗位能做什么？', RP.head[0], RP.head[1], font(LAND ? 68 : 76, 900), INK);
  vine(ctx, RV, eOutCubic(inv(10.0, 13.2, t)), 12, RL, t);
  ROLES.forEach(([a, b], k) => {
    const t0 = ROLE_T[k], e = eOutBack(inv(t0 - .12, t0 + .25, t), 1.3); if (e <= 0) return; const [x, y] = RP.p[k], w = RP.w, h = RP.h;
    const on = inv(t0, t0 + .15, t) * (1 - inv((ROLE_T[k + 1] || 13.75) - .05, (ROLE_T[k + 1] || 13.75) + .15, t)), ox = LAND ? x + w / 2 : (k % 2 ? x : x + w), oy = LAND ? y - 30 : y + 80;
    ctx.save(); ctx.translate(ox, oy); ctx.rotate(Math.sin(t * 1.7 + k) * .008); const sc = e * (1 + on * .025); ctx.scale(sc, sc); ctx.translate(-ox, -oy);
    ctx.beginPath(); ctx.roundRect(x, y, w, h, [130, 30, 130, 30]); shadow(ctx, 'rgba(0,100,70,.17)', 44, 18); ctx.fillStyle = '#fff'; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.lineWidth = 5; ctx.strokeStyle = `rgba(0,210,110,${on})`; ctx.stroke();
    ctx.save(); ctx.translate(x + (w - 340) / 2 + 6, y + 44); art(ctx, k, t - t0, t); ctx.restore();
    ctx.drawImage(s.icons[k], x + 32, y + 312, 78, 78); txt(ctx, a, x + 126, y + 372, font(56), INK);
    ctx.font = font(40, 400); const i = b.indexOf('，') + 1; [b.slice(0, i), b.slice(i)].forEach((l, j) => txt(ctx, l, x + 32, y + 456 + j * 58, font(40, 400), '#3D5249'));
    ctx.restore();
  });
  ctx.font = font(42); const M = ['设计+AI', '销售+AI', '运营+AI', '短视频+AI'], ws = M.map(m => ctx.measureText(m).width + (LAND ? 90 : 44)), gap = LAND ? 40 : 20; let x = (W - ws.reduce((a, b) => a + b) - gap * 3) / 2;
  M.forEach((m, i) => { const p = eOutBack(inv(13.7 + i * .18, 14.0 + i * .18, t)); if (p > 0) { ctx.save(); ctx.translate(x + ws[i] / 2, RP.more + (LAND ? 10 : 30) + Math.sin(t * 2.2 + i) * 3); ctx.scale(p, p); rr(ctx, -ws[i] / 2, -38, ws[i], 76, 38); ctx.fillStyle = grad(ctx, -ws[i] / 2, 0, ws[i] / 2, 0); ctx.fill(); txt(ctx, m, 0, 15, font(42), '#fff', 'center'); ctx.restore(); } x += ws[i] + gap; });
}

// ---------- 考证 ----------
const EX = LAND ? { x: 800, y: 92, w: 1010, rh: 168, top: 150, bs: 112, big: [960, 600, 330], fin: [110, 470, 160] } : { x: 60, y: 560, w: 960, rh: 232, top: 160, bs: 102, big: [540, 960, 250], fin: [70, 370, 200] };
EX.h = EX.top + EX.rh * 4 + 20;
const bub = i => [EX.x + (LAND ? 522 : 496) + PICK[i] * EX.bs + 48, EX.y + EX.top + EX.rh * (i + .5)];
function deepBg(ctx, t) {
  const g = ctx.createRadialGradient(W * .3, H * .3, 0, W * .5, H * .5, LONG * .75); g.addColorStop(0, '#0C6B50'); g.addColorStop(1, '#042A20'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.globalAlpha = .09; for (let i = 0; i < 5; i++) leaf(ctx, W * hash1(i + 40) * 1.1, H * hash1(i + 60) + 60 * Math.sin(t * .6 + i), -.6 + Math.sin(t * .5 + i) * .2, 420, '#5CF0B0'); ctx.restore();
}
function examIcon(ctx, k, a, t) {
  if (k === 0) { for (let i = 0; i < 3; i++) { const h = [54, 88, 66][i] * eOutBack(inv(i * .1, .4 + i * .1, a)); ctx.fillStyle = ['#7ACDB0', '#12A877', '#7ACDB0'][i]; ctx.fillRect(-46 + i * 32, 44 - h, 28, h); } }
  if (k === 1) { const f = 1 + .1 * Math.sin(t * 13); [['#FF7A2E', 1], ['#FFC94D', .55]].forEach(([c, q]) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, 46); ctx.bezierCurveTo(-58 * q, 40, -40 * q, -10 * q, Math.sin(t * 9) * 5, 46 - 96 * q * f); ctx.bezierCurveTo(44 * q, -4 * q, 56 * q, 38, 0, 46); ctx.fill(); }); }
  if (k === 2) { const sx = Math.cos(Math.min(a, 1.2) / 1.2 * TAU + Math.sin(t * 2) * .3); ctx.save(); ctx.scale(Math.max(.12, Math.abs(sx)), 1); ctx.fillStyle = '#FFB52E'; ctx.beginPath(); ctx.arc(0, 0, 45, 0, TAU); ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 7; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-15, -22); ctx.lineTo(0, -2); ctx.lineTo(15, -22); ctx.moveTo(0, -2); ctx.lineTo(0, 24); ctx.moveTo(-15, 3); ctx.lineTo(15, 3); ctx.stroke(); ctx.restore(); }
  if (k === 3) { ctx.fillStyle = '#E9F8F2'; rr(ctx, -48, -40, 96, 80, 18); ctx.fill(); ctx.strokeStyle = '#E2475B'; ctx.lineWidth = 7; ctx.lineCap = ctx.lineJoin = 'round'; const p = a > 1 ? .35 + .65 * ((t * .9) % 1) : inv(0, .7, a); drawPartial(ctx, [[-38, 4], [-16, 4], [-6, -24], [8, 26], [17, 4], [38, 4]], p); }
}
function examOver(ctx, t) { exam(ctx, t, true); }
function exam(ctx, t, over) {
  if (!over) deepBg(ctx, t);
  const out = eInCubic(inv(21.6, 21.98, t)), mv = eInOutCubic(inv(16.3, 16.75, t)), pop = eOutBack(inv(15.32, 15.62, t));
  const [bx, by, bs] = EX.big, [fx, fy, fs] = EX.fin; ctx.save(); ctx.font = font(bs, 900); const bw = ctx.measureText('想考证？').width, sc = lerp(1, fs / bs, mv) * lerp(.6, 1, pop) * (1 + .03 * inv(15.6, 16.3, t) * (1 - mv));
  ctx.globalAlpha = clamp(pop) * (1 - out); ctx.translate(lerp(bx - bw / 2, fx, mv), lerp(by, fy, mv)); ctx.scale(sc, sc); txt(ctx, '想考证？', 0, 0, font(bs, 900), '#fff'); ctx.restore();
  const su = eOutCubic(inv(16.7, 17.0, t)); ctx.globalAlpha = su * (1 - out); txt(ctx, '资格考试培训', fx + 6, fy + (LAND ? 100 : 96) + (1 - su) * 30, font(LAND ? 64 : 64), '#7CF2BC'); ctx.globalAlpha = 1;
  if (LAND) { ctx.save(); ctx.globalAlpha = 1 - out; vine(ctx, Array.from({ length: 50 }, (_, i) => [112 + i * 11, 690 + Math.sin(i * .2 + .4) * 34]), eOutCubic(inv(16.8, 21, t)), 10, [[.15, -1, 80], [.35, 1, 70], [.55, -1, 90], [.75, 1, 74], [.93, -1, 96]], t); ctx.restore(); }
  const en = eOutCubic(inv(16.38, 16.85, t)); if (en <= 0) return;
  const { x, y, w, h, rh, top } = EX, ok = Math.exp(-(((t - 21.05) / .13) ** 2));
  ctx.save(); ctx.translate(x + w / 2, y + h / 2 + (1 - en) * H + out * H * 1.1); ctx.rotate((1 - en) * .25 - out * .15 + Math.sin(t * 1.1) * .004); ctx.scale(1 + ok * .02, 1 + ok * .02); ctx.translate(-x - w / 2, -y - h / 2);
  rr(ctx, x, y, w, h, 26); shadow(ctx, 'rgba(0,0,0,.4)', 60, 24); ctx.fillStyle = '#F8FCF9'; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#12A877'; ctx.beginPath(); ctx.roundRect(x, y, w, 112, [26, 26, 0, 0]); ctx.fill(); txt(ctx, '答题卡', x + 48, y + 77, font(58), '#fff'); ctx.fillStyle = 'rgba(255,255,255,.45)'; for (let i = 0; i < 9; i++) ctx.fillRect(x + w - 330 + i * 32, y + 36, 8 + (i * 5) % 14, 42);
  EXAMS.forEach((nm, k) => {
    const cy = y + top + rh * (k + .5), a = t - EXAM_T[k], on = inv(-.05, .2, a);
    if (on > 0) { ctx.globalAlpha = .7 * on * (1 - .55 * inv(.9, 1.2, a)); ctx.fillStyle = '#D6F6E6'; ctx.fillRect(x, cy - rh / 2, w * eOutCubic(inv(-.05, .3, a)), rh); ctx.globalAlpha = 1; }
    ctx.fillStyle = INK; ctx.fillRect(x + 14, cy - 14, 34, 28); if (k) { ctx.fillStyle = '#DCE8E2'; ctx.fillRect(x + 48, cy - rh / 2 - 1, w - 96, 2); }
    ctx.save(); ctx.translate(x + 126, cy); ctx.globalAlpha = lerp(.35, 1, on); examIcon(ctx, k, Math.max(0, a), a > 0 ? t : 0); ctx.restore();
    ctx.globalAlpha = lerp(.45, 1, on); txt(ctx, nm, x + 200, cy + 26, font(LAND ? 74 : 70), INK); ctx.globalAlpha = 1;
    for (let j = 0; j < 4; j++) {
      const bx2 = x + (LAND ? 522 : 496) + j * EX.bs + 48; ctx.strokeStyle = '#7FA596'; ctx.lineWidth = 4; rr(ctx, bx2 - 46, cy - 31, 92, 62, 31); ctx.stroke(); txt(ctx, 'ABCD'[j], bx2, cy + 15, font(40), '#7FA596', 'center');
      if (j === PICK[k] && a > 0) { ctx.save(); ctx.clip(); ctx.strokeStyle = '#0D3D2F'; ctx.lineWidth = 15; ctx.lineCap = 'round'; drawPartial(ctx, Array.from({ length: 15 }, (_, i) => [bx2 - 50 + i * 7.4, cy + (i % 2 ? 34 : -34)]), inv(0, .5, a)); ctx.restore(); }
    }
    const c = eOutBack(inv(20.95 + k * .06, 21.2 + k * .06, t)); if (c > 0) { ctx.save(); ctx.translate(x + w - 6, cy); ctx.scale(c, c); ctx.beginPath(); ctx.arc(0, 0, 40, 0, TAU); ctx.fillStyle = G1; ctx.fill(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 11; ctx.lineCap = ctx.lineJoin = 'round'; ctx.beginPath(); ctx.moveTo(-18, 1); ctx.lineTo(-5, 15); ctx.lineTo(19, -13); ctx.stroke(); ctx.restore(); }
  });
  // 铅笔
  const K = [[16.45, [x + w + 200, y - 100]]]; EXAM_T.forEach((T, k) => { const [px, py] = bub(k); K.push([T, [px - 46, py]], [T + .5, [px + 46, py]]); }); K.push([21.1, [x + w * .72, y + h + 10]]);
  let [px, py] = keyAt(K, t); EXAM_T.forEach(T => { if (t > T && t < T + .5) py += Math.sin((t - T) * 88) * 20; });
  ctx.translate(px, py); ctx.rotate(-.75); ctx.fillStyle = '#F2C38C'; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(50, -19); ctx.lineTo(50, 19); ctx.fill(); ctx.fillStyle = INK; ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(18, -7); ctx.lineTo(18, 7); ctx.fill();
  shadow(ctx, 'rgba(0,40,25,.3)', 20, 16); ctx.fillStyle = '#FF9B1F'; ctx.fillRect(50, -19, 200, 38); ctx.shadowColor = 'transparent'; ctx.fillStyle = '#FFC06B'; ctx.fillRect(50, -7, 200, 13); ctx.fillStyle = '#C9D4CF'; ctx.fillRect(250, -19, 24, 38); ctx.fillStyle = '#F08A8A'; rr(ctx, 274, -19, 32, 38, 9); ctx.fill();
  ctx.restore();
}

// ---------- 2003 年至今、四千万学员 ----------
const TL = Array.from({ length: 121 }, (_, i) => { const p = i / 120; return LAND ? [-40 + p * 2000, 770 - p * 150 + Math.sin(p * 11) * 34] : [330 + Math.sin(p * 9) * 46, 1650 - p * 1100]; });
const NODE = LAND ? [.1, .3, .5, .7, .9] : [.08, .28, .48, .68, .88];
const nodeXY = i => TL[Math.round(NODE[i] * 120)];
const yearAt = t => t < 22.75 ? 2003 : Math.round(lerp(2003, 2026, smooth(22.75, 24.35, t)));
const DC = LAND ? { c: [960, 480], a: [600, 985], b: [215, 452] } : { c: [540, 900], a: [470, 640], b: [300, 770] };
const LG = LAND ? { x: 400, y: 215, w: 1120 } : { x: 100, y: 560, w: 880 };
function years(ctx, t) {
  deepBg(ctx, t);
  const out = inv(24.6, 24.84, t), y = yearAt(t), a = 1 - out, yp = (() => { for (let i = 4; i >= 0; i--) if (y >= STAGES[i][0]) { const nx = i < 4 ? STAGES[i + 1][0] : 2026; return lerp(NODE[i], i < 4 ? NODE[i + 1] : 1, clamp((lerp(2003, 2026, smooth(22.75, 24.35, t)) - STAGES[i][0]) / (nx - STAGES[i][0]))); } return 0; })();
  if (a > 0) {
    ctx.save(); ctx.globalAlpha = a;
    const e = eOutBack(inv(21.92, 22.25, t)), [nx, ny, ns] = LAND ? [960, 440, 380] : [540, 430, 370], bump = t > 22.75 && t < 24.4 ? 1 + .012 * Math.sin(t * 40) : 1;
    ctx.save(); ctx.translate(nx, ny - ns * .3); ctx.scale(lerp(.5, 1, e) * bump, lerp(.5, 1, e) * bump); ctx.globalAlpha = a * clamp(e); const g = ctx.createLinearGradient(0, -ns * .4, 0, ns * .35); g.addColorStop(0, '#fff'); g.addColorStop(1, '#6CF0B4'); txt(ctx, String(y), 0, ns * .36, font(ns, 900), g, 'center'); ctx.restore();
    const gr = Math.max(eOutCubic(inv(21.95, 22.5, t)) * NODE[0], yp);
    vine(ctx, TL, gr, 14, LAND ? [[.05, -1, 90], [.17, -1, 104], [.24, 1, 70], [.38, -1, 110], [.44, 1, 70], [.58, -1, 116], [.64, 1, 74], [.78, -1, 124], [.84, 1, 78], [.96, -1, 130]] : [[.03, -1, 90], [.14, -1, 110], [.2, 1, 80], [.34, -1, 116], [.42, 1, 80], [.54, -1, 120], [.6, 1, 84], [.74, -1, 126], [.8, 1, 84], [.96, -1, 130], [.985, 1, 110]], t, LAND ? null : grad(ctx, 0, 560, 0, 1650));
    STAGES.forEach(([yy, nm], i) => { const p = i ? eOutBack(inv(NODE[i] - .01, NODE[i] + .05, yp)) : eOutBack(inv(22.1, 22.4, t)); if (p <= 0) return; const [x, y2] = nodeXY(i); ctx.globalAlpha = a * clamp(p); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y2, 24 * p, 0, TAU); ctx.fill(); ctx.fillStyle = '#00B871'; ctx.beginPath(); ctx.arc(x, y2, 13 * p, 0, TAU); ctx.fill();
      if (LAND) { txt(ctx, String(yy), x, y2 + 88, font(54), '#fff', 'center'); txt(ctx, nm, x, y2 + 142, font(42, 400), '#B9F3D8', 'center'); } else { txt(ctx, String(yy), x + 100, y2 + 2, font(68), '#fff'); txt(ctx, nm, x + 100, y2 + 62, font(48, 400), '#B9F3D8'); } });
    ctx.restore();
  }
  // 答题卡上涂好的四个格子飞过来变成年份节点
  const fl = inv(21.6, 22.12, t); if (fl > 0 && fl < 1) for (let i = 0; i < 4; i++) { const [x0, y0] = bub(i), [x1, y1] = nodeXY(i + 1), e = eInOutCubic(fl); ctx.globalAlpha = 1 - inv(.8, 1, fl); ctx.fillStyle = G1; const w = lerp(92, 26, e), h = lerp(62, 26, e); rr(ctx, lerp(x0, x1, e) - w / 2, lerp(y0, y1, e) - h / 2 - Math.sin(e * Math.PI) * 120, w, h, h / 2); ctx.fill(); ctx.globalAlpha = 1; }
}
// 标志先在正中聚成，再让到左边，字从它身后展开
const slide = t => (W / 2 - LG.x - LG.w * .12) * (1 - eInOutCubic(inv(27.22, 27.72, t)));
function crowd(ctx, t, s) {
  const n = N * eInOutCubic(inv(24.85, 26.2, t)), cv = inv(26.62, 27.3, t); if (t < 24.85) return;
  const ap = 1 - inv(27.45, 27.7, t); if (ap > 0) {
    const dx = slide(t), rot = (t - 25) * .05, u = s.dots; ctx.save(); ctx.globalAlpha = ap;
    for (let i = 0; i < Math.min(N, n); i++) {
      const d = u[i], age = clamp((n - i) / 320), e = eInOutCubic(clamp(cv * 1.5 - d.k * .5)), an = d.a + rot * (1 - d.q * .5);
      const q = lerp(d.q * .3, d.q, eOutCubic(age)), px = DC.c[0] + Math.cos(an) * lerp(DC.a[0], DC.a[1], q), py = DC.c[1] + Math.sin(an) * lerp(DC.b[0], DC.b[1], q);
      const x = lerp(px, d.tx + dx, e), y = lerp(py, d.ty, e), r = lerp(d.r * (1.8 - .8 * age), LAND ? 4.2 : 3.6, e); ctx.fillStyle = d.c; ctx.fillRect(x - r, y - r, r * 2, r * 2);
    } ctx.restore();
  }
  const a = inv(24.88, 25.1, t) * (1 - inv(26.68, 26.88, t)); if (a > 0) {
    const [cx, cy] = DC.c, v = Math.round(n / 10) * 10; ctx.save(); ctx.globalAlpha = a; const z = 1 + .07 * Math.exp(-(((t - 26.24) / .1) ** 2)); ctx.translate(cx, cy); ctx.scale(z, z);
    txt(ctx, '累计注册学员', 0, LAND ? -118 : -150, font(LAND ? 60 : 72), '#B9F3D8', 'center'); const fs = LAND ? 210 : 190; txt(ctx, `${v}万${n >= N ? '+' : ''}`, 0, 78, font(fs, 900), '#fff', 'center'); txt(ctx, '每个点代表 1 万人', 0, LAND ? 162 : 180, font(LAND ? 44 : 48, 400), '#7CF2BC', 'center'); ctx.restore();
  }
}
function brand(ctx, t, s) {
  const { x, y, w } = LG, h = w * 364.84 / 1328.28, mk2 = inv(27.35, 27.6, t), wd = eInOutCubic(inv(27.25, 27.78, t)), split = x + w * .262, dx = slide(t);
  if (mk2 > 0) { ctx.save(); ctx.globalAlpha = mk2; ctx.translate(dx, 0); ctx.beginPath(); ctx.rect(x - 5, y - 5, split - x, h + 10); ctx.clip(); ctx.drawImage(s.logo, x, y, w, h); ctx.restore(); }
  if (wd > 0) { ctx.save(); ctx.beginPath(); ctx.rect(split + dx, y - 5, W, h + 10); ctx.clip(); ctx.globalAlpha = wd; ctx.translate(-(1 - wd) * 160, 0); ctx.drawImage(s.logo, x, y, w, h); ctx.restore(); }
  const L = LAND ? [['聚焦新职业的终身学习平台', 960, 690, 84]] : [['聚焦新职业的', 540, 1010, 110], ['终身学习平台', 540, 1160, 110]];
  L.forEach(([a, tx, ty, fs], j) => { [...a].forEach((c, i, A) => { const p = eOutBack(inv(27.95 + (i + j * 6) * .06, 28.25 + (i + j * 6) * .06, t)); if (p <= 0) return; ctx.save(); ctx.globalAlpha = clamp(p); txt(ctx, c, tx + (i - (A.length - 1) / 2) * fs * 1.04, ty + (1 - p) * 50, font(fs, 900), INK, 'center'); ctx.restore(); }); });
  const p = eOutBack(inv(28.7, 29.05, t)), ux = W / 2, uy = LAND ? 812 : 1330; if (p > 0) { ctx.save(); ctx.translate(ux, uy); ctx.scale(p, p); const uw = LAND ? 520 : 600, uh = LAND ? 96 : 112; rr(ctx, -uw / 2, -uh / 2, uw, uh, uh / 2); shadow(ctx, 'rgba(0,180,130,.35)', 34, 14); ctx.fillStyle = grad(ctx, -uw / 2, 0, uw / 2, 0); ctx.fill(); ctx.shadowColor = 'transparent';
    rr(ctx, -uw / 2, -uh / 2, uw, uh, uh / 2); ctx.clip(); const sx = lerp(-500, 500, ((t - 29) * .8 + 1) % 1); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.moveTo(sx, -80); ctx.lineTo(sx + 70, -80); ctx.lineTo(sx + 10, 80); ctx.lineTo(sx - 60, 80); ctx.fill(); txt(ctx, 'www.hqqt.com', 0, uh * .17, font(LAND ? 54 : 62), '#fff', 'center'); ctx.restore(); }
  // 两边的藤继续往上长
  const gp = eOutCubic(inv(27.3, 30.6, t)), V = m => Array.from({ length: 60 }, (_, i) => { const k = i / 59; return LAND ? [m ? W - 40 - Math.sin(k * 5) * 70 - k * 60 : 40 + Math.sin(k * 5) * 70 + k * 60, H + 30 - k * 800] : [m ? W + 20 - k * 420 : -20 + k * 420, H + 10 - Math.sin(k * 2.4) * 330 - (m ? 40 : 0)]; });
  const LV = m => [[.12, m, 110], [.28, -m, 130], [.42, m, 124], [.56, -m, 116], [.7, m, 104], [.84, -m, 92], [.95, m, 84]];
  vine(ctx, V(0), gp, 12, LV(1), t); vine(ctx, V(1), gp * .94, 12, LV(-1), t);
}

scene({
  id: 'T-057', name: '官网变品牌宣传片', dur: 30.9, still: 28.95,
  fonts: ["900 40px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "400 40px 'Noto Sans SC'", "700 40px 'JetBrains Mono'"],
  text: '对账报表周报是不是又占了你一整天来环球青藤说出工作难题选岗位或者搜技能找到该学的课财务人力建工教师都有自己用怎么生成想做短视频但不会拍也剪商品图写卖点能什么提效处理让数据支持经营减少事聚焦才与组织辅助程项目推进更高备知识讲得清楚设计销售运营频筑消防安全会金融医药健康资格试培训答题卡初创期长二次业拓展线平台模式增从年起们直教育累注册学员超过四千万每个点代表新职终身习，。？、+：ABCDPT0123456789:www.hqqtcom',
  async init() {
    const s = { sheets: [0, 1, 2, 3].map(makeSheet) };
    s.logo = await loadImage('logo.svg'); s.title = await loadImage('site-title.png'); s.box = await loadImage(LAND ? 'site-box-wide.png' : 'site-box-narrow.png');
    s.cards = await Promise.all([0, 1, 2, 3].map(i => loadImage(`site-course-${i}.png`))); s.icons = await Promise.all([0, 1, 2, 3].map(i => loadImage(`icon-role-${i}.png`)));
    s.mark = ['M114.12,161.63L9.25,88.23c-3.9-2.73-9.25.06-9.25,4.82v100.96c0,38.39,18.74,74.37,50.19,96.38l104.85,73.37c3.9,2.73,9.25-.06,9.25-4.82v-100.95c0-38.39-18.73-74.36-50.18-96.38Z', 'M303.06,55.52l-81.5,57.05c-24.44,17.11-39,45.07-39,74.91v78.46c0,3.7,4.16,5.87,7.19,3.75l81.49-57.03c24.45-17.11,39.01-45.07,39.01-74.91V59.26c0-3.7-4.16-5.87-7.19-3.74Z', 'M136.42,41.38L78.15.6c-2.17-1.52-5.14.03-5.14,2.68v56.1c0,21.33,10.41,41.32,27.89,53.55l58.26,40.77c2.17,1.52,5.14-.03,5.14-2.68v-56.09c0-21.33-10.41-41.32-27.88-53.55Z'].map(d => new Path2D(d));
    const k = LG.w / 1328.28, P = shuffle(samplePoints(g => { g.translate(LG.x, LG.y); g.scale(k, k); s.mark.forEach(m => g.fill(m)); }, LAND ? 4 : 3, 5), 9), R = mulberry32(77);
    s.dots = Array.from({ length: N }, (_, i) => { const [tx, ty] = P[i % P.length], v = clamp((ty - LG.y) / (LG.w * .27)), m = R(); return { a: i * 2.399963, q: Math.sqrt(lerp(.12, 1, i / N)) * 1.53 - .53, k: R(), tx, ty, r: 2.6 + R() * 2.4, c: `rgb(${Math.round(20 * m)},${Math.round(lerp(215, 185, v))},${Math.round(lerp(110, 210, v))})` }; });
    return s;
  },
  draw(ctx, t, s) {
    ctx.textBaseline = 'alphabetic'; ctx.lineCap = 'butt';
    if (t < 4.9) desk(ctx, t, s);
    if (t >= 4.4 && t < 10.5) {
      const r = eInOutCubic(inv(4.4, 4.85, t)), pan = eInOutCubic(inv(9.98, 10.45, t));
      ctx.save(); if (pan) ctx.translate(LAND ? -pan * W : 0, LAND ? 0 : -pan * H);
      if (r < 1) { ctx.beginPath(); ctx.arc(W / 2, LAND ? 690 : 1010, r * LONG * .75, 0, TAU); ctx.clip(); } site(ctx, t, s); ctx.restore();
      if (r < 1) { ctx.save(); desk2(ctx, t, s); ctx.restore(); }
      if (pan > 0) { ctx.save(); ctx.translate(LAND ? (1 - pan) * W : 0, LAND ? 0 : (1 - pan) * H); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip(); roles(ctx, t, s); ctx.restore(); }
    } else if (t >= 10.5 && t < 15.6) roles(ctx, t, s);
    const wipe = inv(15.02, 15.5, t);
    if (wipe > 0 && t < 21.98) {                            // Logo 里那片叶子的轮廓放大成下一场的底
      ctx.save(); if (wipe < 1) { const z = Math.pow(wipe, 2.2) * LONG / 90, M = new Path2D(); M.addPath(s.mark[0], new DOMMatrix().translate(W / 2, H / 2).scale(z).translate(-82, -226)); ctx.clip(M); }
      if (t < 21.6) exam(ctx, t); else { years(ctx, t); ctx.save(); ctx.globalCompositeOperation = 'source-over'; examOver(ctx, t); ctx.restore(); } ctx.restore();
    }
    if (t >= 21.98 && t < 27.6) years(ctx, t);
    const ir = eInOutCubic(inv(26.78, 27.35, t)); if (ir > 0) { ctx.save(); if (ir < 1) { ctx.beginPath(); ctx.arc(W / 2, LG.y + LG.w * .137, ir * LONG * 1.15, 0, TAU); ctx.clip(); } siteBg(ctx, t); ctx.restore(); }
    if (t >= 24.85) crowd(ctx, t, s);
    if (t > 27.2) brand(ctx, t, s);
    // 字幕
    const c = CAPS.find(q => t >= q[0] && t < q[1]); if (c) { const p = Math.min(inv(c[0], c[0] + .12, t), 1 - inv(c[1] - .08, c[1], t)), fs = LAND ? 50 : 54, y = LAND ? 1024 : 1756; ctx.save(); ctx.globalAlpha = p; const light = c[3] === '#fff'; ctx.lineJoin = 'round'; ctx.lineWidth = 12; ctx.strokeStyle = light ? 'rgba(4,42,32,.75)' : 'rgba(255,255,255,.8)'; ctx.font = font(fs); ctx.textAlign = 'center'; ctx.strokeText(c[2], W / 2, y); txt(ctx, c[2], W / 2, y, font(fs), c[3], 'center'); ctx.restore(); }
  }
});
