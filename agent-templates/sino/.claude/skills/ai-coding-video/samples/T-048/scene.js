// 吃辣以后为什么喝牛奶：粗描边贴纸画风，辣椒宝宝从冒火演到喝上牛奶；讲感受器怎么被打开、72 人挨个喝 7 种饮料打分、谁减辣最多、为什么可能是蛋白质，结尾列出处
// 素材：数据（实验里的饮料、分组、人数、打分间隔，来自 assets/drinks.csv）；配乐、音效来自音乐库（CC0）
(() => {
const FONT = "'Noto Sans SC', sans-serif";
const DUR = 23.4;
const C = { ink: '#2B1D16', red: '#F0442E', org: '#FF9F1C', yel: '#FFD23F', blue: '#4CC9F0', green: '#2FB26B',
  cream: '#FFF3DC', white: '#FFFFFF', gray: '#6F635B' };
// 场景：起点、底色、光芒色
const SC = [
  { t0: 0, bg: '#FFD84D', ray: '#FFC93A' },
  { t0: 2.6, bg: '#FFE1E6', ray: '#FFD2D9' },
  { t0: 7.2, bg: '#D4F4EA', ray: '#C2EEE0' },
  { t0: 12.0, bg: '#FFF3DC', ray: '#FFE9C2' },
  { t0: 16.2, bg: '#E7E0FF', ray: '#DCD2FF' },
  { t0: 20.0, bg: '#FFD84D', ray: '#FFC93A' },
];
const WIPE = .4;

// ---------- 基础 ----------
function txt(ctx, s, x, y, size, col, o = {}) {
  ctx.save();
  ctx.font = `${o.w || 900} ${size}px ${FONT}`;
  ctx.textAlign = o.align || 'center'; ctx.textBaseline = 'middle';
  if (o.stroke) { ctx.lineJoin = 'round'; ctx.lineWidth = o.sw || size * .18; ctx.strokeStyle = o.stroke; ctx.strokeText(s, x, y); }
  ctx.fillStyle = col; ctx.fillText(s, x, y);
  ctx.restore();
}
// 弹出：t0 开始，d 秒内从 0 回弹到 1
function pop(ctx, t, t0, x, y, fn, d = .4, rot = 0) {
  const k = eOutBack(inv(t0, t0 + d, t), 2.2);
  if (k <= 0.001) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(k, k); if (rot) ctx.rotate(rot * (1 - k));
  fn(); ctx.restore();
}
function pill(ctx, x, y, w, h, fill, stroke = C.ink, lw = 6) {
  rr(ctx, x - w / 2, y - h / 2, w, h, h / 2); ctx.fillStyle = fill; ctx.fill();
  if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
}
function card(ctx, x, y, w, h, fill, r = 36) {
  ctx.save();
  rr(ctx, x + 10, y + 12, w, h, r); ctx.fillStyle = 'rgba(43,29,22,.9)'; ctx.fill();   // 贴纸投影
  rr(ctx, x, y, w, h, r); ctx.fillStyle = fill; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = C.ink; ctx.stroke();
  ctx.restore();
}
function bgDraw(ctx, i, t) {
  const s = SC[i];
  ctx.fillStyle = s.bg; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(W / 2, H * .42); ctx.rotate(t * .12 + i);
  ctx.fillStyle = s.ray;
  for (let k = 0; k < 16; k++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 2000, k * TAU / 16, (k + .5) * TAU / 16); ctx.fill(); }
  ctx.restore();
  // 漂浮的小圆点
  for (let k = 0; k < 18; k++) {
    const x = hash1(k * 7 + i) * W, sp = 30 + hash1(k * 13) * 40;
    const y = ((hash1(k * 3 + 1) * H - t * sp) % H + H) % H;
    ctx.beginPath(); ctx.arc(x, y, 6 + hash1(k) * 10, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.55)'; ctx.fill();
  }
}

// ---------- 角色和道具 ----------
function flame(ctx, x, y, s, t, seed = 0) {
  const f = .85 + .3 * noise1(t * 9 + seed * 11);
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s * f);
  const sway = (noise1(t * 6 + seed) - .5) * 20;
  const tear = (sc, col) => {
    ctx.beginPath(); ctx.moveTo(0, 0);
    ctx.bezierCurveTo(-40 * sc, -10 * sc, -30 * sc, -60 * sc, sway * sc, -110 * sc);
    ctx.bezierCurveTo(30 * sc, -60 * sc, 40 * sc, -10 * sc, 0, 0);
    ctx.fillStyle = col; ctx.fill();
  };
  ctx.lineWidth = 6; ctx.strokeStyle = C.ink;
  tear(1, C.red); ctx.stroke(); tear(.62, C.org); tear(.32, C.yel);
  ctx.restore();
}
function eyeOpen(ctx, x, y, r) {
  ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 5; ctx.strokeStyle = C.ink; ctx.stroke();
  ctx.beginPath(); ctx.arc(x + r * .15, y + r * .1, r * .5, 0, TAU); ctx.fillStyle = C.ink; ctx.fill();
  ctx.beginPath(); ctx.arc(x + r * .3, y - r * .1, r * .17, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill();
}
// 辣椒宝宝：mood 'hot' 冒火冒汗 / 'happy'
function chili(ctx, x, y, s, mood, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s);
  const wob = mood === 'hot' ? Math.sin(t * 30) * 4 : Math.sin(t * 4) * 3;
  ctx.rotate(wob * .01);
  if (mood === 'hot') for (let k = 0; k < 3; k++) flame(ctx, -60 + k * 60, -235 - (k === 1 ? 20 : 0), .9, t, k);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  // 身体
  ctx.beginPath(); ctx.moveTo(-95, -150);
  ctx.bezierCurveTo(-120, 10, -60, 160, 70, 235);
  ctx.bezierCurveTo(30, 130, 105, 10, 95, -150);
  ctx.quadraticCurveTo(0, -185, -95, -150); ctx.closePath();
  ctx.fillStyle = C.red; ctx.fill(); ctx.lineWidth = 10; ctx.strokeStyle = C.ink; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-70, -120); ctx.quadraticCurveTo(-90, 0, -50, 90);
  ctx.lineWidth = 14; ctx.strokeStyle = 'rgba(255,255,255,.45)'; ctx.stroke();
  // 蒂
  ctx.beginPath(); ctx.moveTo(-100, -150);
  for (let k = 0; k <= 6; k++) ctx.lineTo(-100 + k * 33.3, -150 + (k % 2 ? 22 : 0));
  ctx.quadraticCurveTo(0, -215, -100, -150); ctx.closePath();
  ctx.fillStyle = C.green; ctx.fill(); ctx.lineWidth = 8; ctx.strokeStyle = C.ink; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(0, -185); ctx.quadraticCurveTo(5, -235, 45, -250);
  ctx.lineWidth = 18; ctx.strokeStyle = C.ink; ctx.stroke(); ctx.lineWidth = 9; ctx.strokeStyle = C.green; ctx.stroke();
  // 脸
  ctx.lineWidth = 8; ctx.strokeStyle = C.ink;
  if (mood === 'hot') {
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(sx * 55, -95); ctx.lineTo(sx * 25, -78); ctx.lineTo(sx * 55, -60); ctx.stroke(); }
    ctx.beginPath(); ctx.ellipse(0, -5, 38, 45, 0, 0, TAU); ctx.fillStyle = '#7A1410'; ctx.fill(); ctx.stroke();
    ctx.beginPath(); ctx.ellipse(0, 22, 24, 16, 0, 0, TAU); ctx.fillStyle = '#FF8FA0'; ctx.fill();
    for (let k = 0; k < 3; k++) {             // 汗珠甩出去
      const p = ((t * 1.6 + k / 3) % 1), sx = k % 2 ? 1 : -1;
      const dx = sx * (110 + p * 90), dy = -120 + p * 60 - k * 20;
      ctx.save(); ctx.globalAlpha = 1 - p; ctx.translate(dx, dy); ctx.rotate(sx * .5);
      ctx.beginPath(); ctx.moveTo(0, -22); ctx.quadraticCurveTo(16, 4, 0, 12); ctx.quadraticCurveTo(-16, 4, 0, -22);
      ctx.fillStyle = '#8FD8FF'; ctx.fill(); ctx.lineWidth = 4; ctx.stroke(); ctx.restore();
    }
  } else {
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 40, -70, 20, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(0, -25, 32, .15 * Math.PI, .85 * Math.PI); ctx.stroke();
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sx * 68, -30, 20, 12, 0, 0, TAU); ctx.fillStyle = 'rgba(255,150,170,.8)'; ctx.fill(); }
  }
  ctx.restore();
}
const LIQ = { water: '#9EE3FA', cola: '#6B3A1E', fruit: '#FF9F1C', soda: '#E4F7FF', beer: '#F4B63F', skim: '#F3F7FF', whole: '#FFFFFF', spicy: '#F0442E' };
const FIZZ = { cola: 1, soda: 1, beer: 1 };
// 杯子：中心在原点，高约 170；face: 'happy' | 'sad' | 'ok' | null
function cup(ctx, kind, t, face = null, seed = 0) {
  const tw = 62, bw = 48, top = -85, bot = 85, lvl = kind === 'beer' ? -35 : -45;
  const xAt = y => lerp(tw, bw, (y - top) / (bot - top));
  ctx.save(); ctx.lineJoin = 'round';
  // 液体
  ctx.beginPath(); ctx.moveTo(-xAt(lvl), lvl); ctx.lineTo(xAt(lvl), lvl); ctx.lineTo(bw, bot); ctx.lineTo(-bw, bot); ctx.closePath();
  ctx.fillStyle = LIQ[kind]; ctx.fill();
  if (kind === 'skim' || kind === 'whole') {   // 牛奶：液面一圈奶光
    ctx.beginPath(); ctx.ellipse(0, lvl, xAt(lvl), 9, 0, 0, TAU); ctx.fillStyle = kind === 'whole' ? '#FFF6D8' : '#E6EEFF'; ctx.fill();
  }
  if (kind === 'beer') { ctx.beginPath(); for (let k = -2; k <= 2; k++) ctx.arc(k * 24, lvl - 6, 18, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); }
  if (FIZZ[kind]) {                            // 气泡往上冒
    for (let k = 0; k < 7; k++) {
      const p = (t * .8 + hash1(k * 5 + seed)) % 1, bx = (hash1(k * 9 + seed) - .5) * 70, by = lerp(bot - 10, lvl + 8, p);
      ctx.beginPath(); ctx.arc(bx, by, 4 + hash1(k) * 4, 0, TAU); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 3; ctx.stroke();
    }
  }
  if (kind === 'fruit') {                      // 杯沿橙片
    ctx.save(); ctx.translate(48, top + 4); ctx.beginPath(); ctx.arc(0, 0, 30, 0, TAU); ctx.fillStyle = C.yel; ctx.fill();
    ctx.lineWidth = 5; ctx.strokeStyle = C.ink; ctx.stroke();
    for (let k = 0; k < 6; k++) { ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(k * 1.047) * 24, Math.sin(k * 1.047) * 24); ctx.strokeStyle = '#E88A00'; ctx.lineWidth = 3; ctx.stroke(); }
    ctx.restore();
  }
  if (kind === 'spicy') {                      // 小辣椒标
    ctx.save(); ctx.translate(0, 30); ctx.rotate(.5); ctx.beginPath(); ctx.ellipse(0, 0, 10, 26, 0, 0, TAU); ctx.fillStyle = '#B81D10'; ctx.fill(); ctx.restore();
  }
  // 杯身
  ctx.beginPath(); ctx.moveTo(-tw, top); ctx.lineTo(-bw, bot); ctx.quadraticCurveTo(0, bot + 10, bw, bot); ctx.lineTo(tw, top);
  ctx.fillStyle = 'rgba(255,255,255,.18)'; ctx.fill();
  ctx.lineWidth = 8; ctx.strokeStyle = C.ink; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-40, top + 25); ctx.lineTo(-32, bot - 30); ctx.lineWidth = 8; ctx.strokeStyle = 'rgba(255,255,255,.8)'; ctx.stroke();
  // 表情
  if (face) {
    const dark = kind === 'cola';
    ctx.strokeStyle = ctx.fillStyle = dark ? '#fff' : C.ink; ctx.lineWidth = 6; ctx.lineCap = 'round';
    const fy = 30;
    if (face === 'happy') {
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 18, fy - 8, 9, Math.PI * 1.1, Math.PI * 1.9); ctx.stroke(); }
      ctx.beginPath(); ctx.arc(0, fy + 6, 13, .15 * Math.PI, .85 * Math.PI); ctx.stroke();
    } else if (face === 'sad') {
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 18, fy - 8, 5, 0, TAU); ctx.fill(); }
      ctx.beginPath(); ctx.arc(0, fy + 22, 12, 1.15 * Math.PI, 1.85 * Math.PI); ctx.stroke();
    } else {
      for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 18, fy - 8, 5, 0, TAU); ctx.fill(); }
      ctx.beginPath(); ctx.moveTo(-10, fy + 12); ctx.lineTo(10, fy + 12); ctx.stroke();
    }
  }
  ctx.restore();
}
function sparkle(ctx, x, y, r, col = '#fff') {
  ctx.beginPath();
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4, rr_ = k % 2 ? r * .3 : r; ctx.lineTo(x + Math.cos(a) * rr_, y + Math.sin(a) * rr_); }
  ctx.closePath(); ctx.fillStyle = col; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = C.ink; ctx.stroke();
}
function medal(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.scale(s, s); ctx.lineWidth = 6; ctx.strokeStyle = C.ink;
  ctx.beginPath(); ctx.moveTo(-30, -70); ctx.lineTo(-10, -10); ctx.lineTo(10, -10); ctx.lineTo(-10, -70); ctx.closePath(); ctx.fillStyle = C.blue; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(30, -70); ctx.lineTo(10, -10); ctx.lineTo(-10, -10); ctx.lineTo(10, -70); ctx.closePath(); ctx.fillStyle = C.red; ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 20, 38, 0, TAU); ctx.fillStyle = '#FFC531'; ctx.fill(); ctx.stroke();
  sparkle(ctx, 0, 20, 20, '#FFF2B0');
  ctx.restore();
}
function person(ctx, x, y, r, col) {
  ctx.beginPath(); ctx.arc(x, y - r * .55, r * .5, 0, TAU); ctx.fillStyle = col; ctx.fill();
  ctx.beginPath(); ctx.arc(x, y + r * .75, r * .78, Math.PI, 0); ctx.fill();
}
function check(ctx, x, y, s, col) {
  ctx.save(); ctx.lineCap = ctx.lineJoin = 'round'; ctx.lineWidth = s * .28; ctx.strokeStyle = col;
  ctx.beginPath(); ctx.moveTo(x - s * .5, y); ctx.lineTo(x - s * .12, y + s * .4); ctx.lineTo(x + s * .55, y - s * .45); ctx.stroke(); ctx.restore();
}
function cross(ctx, x, y, s, col) {
  ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = s * .28; ctx.strokeStyle = col;
  ctx.beginPath(); ctx.moveTo(x - s * .42, y - s * .42); ctx.lineTo(x + s * .42, y + s * .42);
  ctx.moveTo(x + s * .42, y - s * .42); ctx.lineTo(x - s * .42, y + s * .42); ctx.stroke(); ctx.restore();
}
function stopwatch(ctx, x, y, r, t) {
  ctx.save(); ctx.translate(x, y); ctx.lineWidth = 7; ctx.strokeStyle = C.ink;
  ctx.fillStyle = C.ink; ctx.fillRect(-12, -r - 22, 24, 18);
  ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fillStyle = '#fff'; ctx.fill(); ctx.stroke();
  for (let k = 0; k < 12; k++) { const a = k * TAU / 12; ctx.beginPath(); ctx.moveTo(Math.sin(a) * r * .75, -Math.cos(a) * r * .75); ctx.lineTo(Math.sin(a) * r * .88, -Math.cos(a) * r * .88); ctx.lineWidth = 4; ctx.stroke(); }
  const a = Math.floor(t * 4) * TAU / 12;   // 一格一格跳
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.sin(a) * r * .7, -Math.cos(a) * r * .7); ctx.lineWidth = 7; ctx.strokeStyle = C.red; ctx.stroke();
  ctx.beginPath(); ctx.arc(0, 0, 7, 0, TAU); ctx.fillStyle = C.ink; ctx.fill();
  ctx.restore();
}
// 横版布局：以 (sx, sy) 为中心的一组东西，缩放 k 后放到 (dx, dy)；竖版整组下移 py、绕画面中线放大 pk 倍，把上下摆匀
function blk(ctx, sx, sy, dx, dy, k, fn, py = 0, pk = 1) {
  ctx.save();
  if (LAND) { ctx.translate(dx, dy); ctx.scale(k, k); ctx.translate(-sx, -sy); }
  else { ctx.translate(540, sy + py); ctx.scale(pk, pk); ctx.translate(-540, -sy); }
  fn(); ctx.restore();
}
// 从 assets/drinks.csv 读进来：饮料名、结果分组、人数、打分间隔
let LABEL = {}, KINDS = [], BEST = [], POOR = [], PEOPLE = 0, EVERY = 0;

// ---------- 场景 ----------
const SCENES = [
  // 1 开场：吃完辣，喝水还是喝牛奶？
  (ctx, t) => {
    blk(ctx, 540, 290, 960, 135, .95, () => {
    pop(ctx, t, .25, 540, 230, () => txt(ctx, '吃完辣', 0, 0, 84, C.ink, { stroke: '#fff' }), .35, -.3);
    pop(ctx, t, .55, 540, 345, () => txt(ctx, '喝水还是喝牛奶？', 0, 0, 92, C.red, { stroke: '#fff' }), .4, .3);
    }, 30);
    blk(ctx, 540, 760, 960, 630, .9, () => {
    const drop = eOutBack(inv(0, .45, t), 1.4);
    chili(ctx, 540, lerp(-300, 760, drop), 1.05, 'hot', t);
    }, 110, 1.12);
    const cy = 1280;
    // 两杯饮料分站两边
    blk(ctx, 280, 1360, 430, 640, 1.3, () => {
    pop(ctx, t, 1.05, 280, cy, () => { ctx.scale(1.35, 1.35); cup(ctx, 'water', t, 'ok'); });
    }, 230, 1.08);
    blk(ctx, 800, 1360, 1490, 640, 1.3, () => {
    pop(ctx, t, 1.25, 800, cy, () => { ctx.scale(1.35, 1.35); cup(ctx, 'whole', t, 'ok'); });
    }, 230, 1.08);
    blk(ctx, 280, 1360, 430, 640, 1.3, () => {
    pop(ctx, t, 1.05, 280, cy + 165, () => txt(ctx, '水', 0, 0, 56, C.ink, { stroke: '#fff' }));
    }, 230, 1.08);
    blk(ctx, 800, 1360, 1490, 640, 1.3, () => {
    pop(ctx, t, 1.25, 800, cy + 165, () => txt(ctx, '牛奶', 0, 0, 56, C.ink, { stroke: '#fff' }));
    }, 230, 1.08);
    blk(ctx, 540, 1280, 960, 960, .85, () => {
    pop(ctx, t, 1.5, 540, cy, () => {
      ctx.rotate(Math.sin(t * 20) * .06 * (t > 1.6 && t < 2.0 ? 1 : 0) - .12);
      ctx.beginPath(); for (let k = 0; k < 20; k++) { const r = k % 2 ? 70 : 105, a = k * TAU / 20; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
      ctx.closePath(); ctx.fillStyle = C.red; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = C.ink; ctx.stroke();
      txt(ctx, 'VS', 0, 4, 76, '#fff', { stroke: C.ink, sw: 10 });
    }, .3);
    }, 230, 1.08);
  },
  // 2 辣是「烫」：辣椒素打开 TRPV1
  (ctx, t) => {
    blk(ctx, 540, 295, 960, 140, .95, () => {
    pop(ctx, t, .2, 540, 230, () => txt(ctx, '辣，其实不是味道', 0, 0, 72, C.ink, { stroke: '#fff' }));
    pop(ctx, t, .6, 540, 360, () => {
      const sh = t > .6 && t < 1.4 ? Math.sin(t * 60) * 5 : 0;
      txt(ctx, '是「烫」的感觉！', sh, 0, 108, C.red, { stroke: '#fff', sw: 22 });
    }, .45, -.2);
    }, 30);
    // 细胞膜和 TRPV1 通道
    blk(ctx, 540, 920, 640, 610, .85, () => {
    const mA = smooth(1.0, 1.4, t);
    if (mA > 0) {
      ctx.save(); ctx.globalAlpha = mA;
      const my = 920;
      for (let x = LAND ? -232 : 20; x < (LAND ? 2080 : W); x += 36) {
        if (Math.abs(x - 540) < 80) continue;
        ctx.strokeStyle = '#E5A0AE'; ctx.lineWidth = 5;
        ctx.beginPath(); ctx.moveTo(x - 6, my - 32); ctx.lineTo(x - 6, my + 32); ctx.moveTo(x + 6, my - 32); ctx.lineTo(x + 6, my + 32); ctx.stroke();
        for (const yy of [my - 38, my + 38]) { ctx.beginPath(); ctx.arc(x, yy, 15, 0, TAU); ctx.fillStyle = '#FF9EB1'; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = C.ink; ctx.stroke(); }
      }
      const open = eOutBack(inv(2.25, 2.55, t));
      for (const sx of [-1, 1]) {
        const cx = 540 + sx * (34 + open * 26);
        rr(ctx, cx - 34, my - 82, 68, 164, 30);
        ctx.fillStyle = open > .5 ? C.org : C.blue; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = C.ink; ctx.stroke();
      }
      // 标签
      pill(ctx, 820, 760, 230, 76, '#fff');
      txt(ctx, 'TRPV1', 820, 762, 46, C.ink);
      ctx.beginPath(); ctx.moveTo(760, 798); ctx.lineTo(610, 850); ctx.lineWidth = 6; ctx.strokeStyle = C.ink; ctx.stroke();
      ctx.restore();
      // 辣椒素小分子飞过来
      chili(ctx, 170, 640, .38, 'hot', t);
      pop(ctx, t, 1.4, 170, 790, () => { pill(ctx, 0, 0, 150, 54, C.red); txt(ctx, '辣椒素', 0, 2, 34, '#fff'); }, .3);
      for (let k = 0; k < 4; k++) {
        const p = eInOutCubic(inv(1.5 + k * .12, 2.25 + k * .05, t));
        if (p <= 0 || t > 2.6 + k * .05) continue;
        const x = lerp(230, 540 + (k - 1.5) * 18, p), y = lerp(690, my - 90, p) - Math.sin(p * Math.PI) * 120;
        ctx.beginPath(); for (let j = 0; j < 6; j++) ctx.lineTo(x + Math.cos(j * 1.047) * 16, y + Math.sin(j * 1.047) * 16);
        ctx.closePath(); ctx.fillStyle = C.red; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = C.ink; ctx.stroke();
      }
      // 信号：闪电往下
      const zp = inv(2.45, 2.75, t);
      if (zp > 0) {
        ctx.save(); ctx.lineJoin = 'round';
        const pts = [[540, my + 60], [500, my + 120], [580, my + 160], [520, my + 220]];
        ctx.beginPath(); drawPartial(ctx, pts, zp);
        ctx.lineWidth = 26; ctx.strokeStyle = C.ink; ctx.stroke(); ctx.lineWidth = 14; ctx.strokeStyle = C.yel; ctx.stroke(); ctx.restore();
      }
      pop(ctx, t, 2.7, 540, 1240, () => {
        ctx.rotate(Math.sin(t * 25) * .04);
        ctx.beginPath(); for (let k = 0; k < 24; k++) { const r = k % 2 ? 72 : 96, a = k * TAU / 24; ctx.lineTo(Math.cos(a) * r * 1.9, Math.sin(a) * r * .75); }
        ctx.closePath(); ctx.fillStyle = '#fff'; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = C.ink; ctx.stroke();
        txt(ctx, '好烫！', 0, 2, 64, C.red);
      }, .3);
    }
    }, 90);
    blk(ctx, 540, 1475, 1390, 880, .95, () => {
    pop(ctx, t, 1.8, 540, 1390, () => txt(ctx, '辣椒素会打开一个叫 TRPV1 的感受器', 0, 0, 46, C.ink, { stroke: '#fff', sw: 8 }), .35);
    pop(ctx, t, 2.1, 540, 1450, () => txt(ctx, '它本来是用来感觉「烫」的', 0, 0, 46, C.ink, { stroke: '#fff', sw: 8 }), .35);
    pop(ctx, t, 2.95, 540, 1555, () => {
      card(ctx, -460, -55, 920, 110, '#FFF6D0', 30);
      medal(ctx, -390, -5, .62);
      txt(ctx, '发现它的科学家获 2021 年', 40, -22, 36, C.ink);
      txt(ctx, '诺贝尔生理学或医学奖', 40, 24, 36, C.red);
    }, .4);
    }, 140);
  },
  // 3 实验
  (ctx, t) => {
    blk(ctx, 540, 490, 480, 540, .85, () => {
    pop(ctx, t, .2, 540, 215, () => { pill(ctx, 0, 0, 640, 76, '#fff'); txt(ctx, '2019 · 美国宾州州立大学', 0, 2, 40, C.ink); });
    pop(ctx, t, .35, 540, 325, () => txt(ctx, '做过一次实验', 0, 0, 92, C.ink, { stroke: '#fff' }), .4, .2);
    // 72 人
    for (let i = 0; i < PEOPLE; i++) {
      const r = i / PEOPLE, a = inv(.55 + r * .55, .7 + r * .55, t);
      if (a <= 0) continue;
      const cx = 130 + (i % 9) * 46, cy = 470 + Math.floor(i / 9) * 42;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(eOutBack(a, 2.5), eOutBack(a, 2.5));
      person(ctx, 0, 0, 20, [C.red, C.org, C.blue, C.green][i % 4]); ctx.restore();
    }
    if (t > .55) {
      const n = Math.min(PEOPLE, Math.floor(inv(.55, 1.25, t) * PEOPLE));
      pop(ctx, t, .55, 790, 590, () => {
        txt(ctx, String(n), -30, 0, 190, C.red, { stroke: '#fff', sw: 24 });
        txt(ctx, '人', 125, 30, 80, C.ink, { stroke: '#fff' });
      }, .3);
    }
    }, 60, 1.06);
    // 辣椒宝宝坐在桌前，把 7 杯饮料挨个喝过去
    blk(ctx, 540, 1230, 1400, 690, .92, () => {
    const kinds = KINDS;
    const cx = i => 200 + i * 120, CY = 1145, D0 = 1.8, STEP = .4;
    const chPos = i => cx(i) - 100;
    const cur = clamp(Math.floor((t - D0) / STEP), 0, 6);
    const mv = eInOutCubic(inv(D0 + cur * STEP, D0 + cur * STEP + .12, t));
    const chX = lerp(chPos(Math.max(0, cur - 1)), chPos(cur), mv);
    const hop = Math.sin(mv * Math.PI) * 26;
    pop(ctx, t, 1.3, chX, 1025 - hop, () => chili(ctx, 0, 0, .58, 'hot', t), .4);
    // 桌子
    pop(ctx, t, 1.3, 540, 1230, () => {
      ctx.lineWidth = 7; ctx.strokeStyle = C.ink; ctx.lineJoin = 'round';
      for (const lx of [-468, 446]) { ctx.fillStyle = '#B8743C'; ctx.fillRect(lx, 40, 22, 250); ctx.strokeRect(lx, 40, 22, 250); }
      rr(ctx, -490, -30, 980, 34, 10); ctx.fillStyle = '#E0A060'; ctx.fill(); ctx.stroke();
      rr(ctx, -470, 2, 940, 42, 8); ctx.fillStyle = '#C9844A'; ctx.fill(); ctx.stroke();
    }, .35);
    kinds.forEach((k, i) => {
      const s0 = D0 + i * STEP;
      const u = eInOutCubic(inv(s0 + .1, s0 + .2, t)) * (1 - eInOutCubic(inv(s0 + .32, s0 + .4, t)));
      const done = t > s0 + .4;
      const x = lerp(cx(i), chX + 80, u), y = lerp(CY, 1010 - hop, u);
      pop(ctx, t, 1.45 + i * .06, x, y, () => {
        ctx.rotate(-.8 * u + (u > .5 ? Math.sin(t * 40) * .05 : 0));
        if (done) ctx.globalAlpha = .45;
        ctx.scale(.7, .7); cup(ctx, k, t, null, i);
      }, .3);
      if (done) pop(ctx, t, s0 + .4, cx(i) + 28, CY + 36, () => { ctx.beginPath(); ctx.arc(0, 0, 20, 0, TAU); ctx.fillStyle = C.green; ctx.fill(); ctx.lineWidth = 4; ctx.strokeStyle = C.ink; ctx.stroke(); check(ctx, 0, 1, 22, '#fff'); }, .25);
      const lb = LABEL[k], two = lb.length > 3;
      pop(ctx, t, 1.45 + i * .06, cx(i), 1310, () => {
        if (two) { txt(ctx, lb.slice(0, lb.length - 2), 0, 0, 30, C.ink, { stroke: '#fff', sw: 6 }); txt(ctx, lb.slice(-2), 0, 36, 30, C.ink, { stroke: '#fff', sw: 6 }); }
        else txt(ctx, lb, 0, 0, 30, C.ink, { stroke: '#fff', sw: 6 });
      }, .3);
    }, 180);
    // 秒表 + 打分
    pop(ctx, t, 1.6, 215, 1470, () => stopwatch(ctx, 0, 0, 58, t), .35);
    pop(ctx, t, 1.7, 300, 1475, () => txt(ctx, `每 ${EVERY} 秒打一次辣度分`, 0, 0, 56, C.red, { align: 'left', stroke: '#fff', sw: 10 }), .35);
    });
  },
  // 4 结果
  (ctx, t) => {
    blk(ctx, 540, 270, 960, 130, .92, () => {
    pop(ctx, t, .2, 540, 215, () => { pill(ctx, 0, 0, 200, 76, C.ink, null); txt(ctx, '结果', 0, 2, 44, '#fff'); });
    pop(ctx, t, .4, 540, 325, () => txt(ctx, '每一种都能减轻辣', 0, 0, 84, C.ink, { stroke: '#fff' }), .4, -.2);
    }, 30);
    blk(ctx, 540, 680, 510, 620, .92, () => {
    // 冠军组
    pop(ctx, t, .8, 540, 470, () => {
      ctx.beginPath(); ctx.moveTo(-260, -45); ctx.lineTo(260, -45); ctx.lineTo(230, 0); ctx.lineTo(260, 45); ctx.lineTo(-260, 45); ctx.lineTo(-230, 0); ctx.closePath();
      ctx.fillStyle = C.red; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = C.ink; ctx.stroke();
      txt(ctx, '减得最多', 0, 3, 52, '#fff');
    }, .35, -.15);
    pop(ctx, t, 1.0, 540, 880, () => { rr(ctx, -440, -22, 880, 44, 18); ctx.fillStyle = '#FFC531'; ctx.fill(); ctx.lineWidth = 7; ctx.strokeStyle = C.ink; ctx.stroke(); }, .3);
    BEST.forEach((k, i) => {
      const x = 250 + i * 290, hop = Math.abs(Math.sin((t - 1.4) * 5 + i)) * 18 * (t > 1.4 ? 1 : 0);
      pop(ctx, t, 1.1 + i * .15, x, 700 - hop, () => { ctx.scale(1.15, 1.15); cup(ctx, k, t, 'happy', i); }, .4);
      pop(ctx, t, 1.1 + i * .15, x, 830, () => txt(ctx, LABEL[k], 0, 0, 44, C.ink, { stroke: '#fff', sw: 8 }), .4);
    }, 110, 1.06);
    for (let k = 0; k < 8; k++) {                 // 闪光
      const a = inv(1.5 + k * .08, 1.9 + k * .08, t); if (a <= 0) continue;
      const tw = .6 + .4 * Math.sin(t * 8 + k);
      sparkle(ctx, 90 + hash1(k * 3) * 900, 560 + hash1(k * 7) * 230, 18 * eOutBack(a) * tw, k % 2 ? '#fff' : C.yel);
    }
    });
    blk(ctx, 540, 1180, 1410, 610, .9, () => {
    // 下面两张卡
    pop(ctx, t, 2.0, 280, 1180, () => {
      card(ctx, -230, -190, 460, 380, '#E6F8FF');
      ctx.save(); ctx.translate(0, -50); ctx.scale(.95, .95); cup(ctx, 'water', t, 'ok'); ctx.restore();
      txt(ctx, '水', 0, 85, 48, C.ink);
      txt(ctx, '也有一点用', 0, 145, 44, '#1F86B5');
    }, .4);
    pop(ctx, t, 2.3, 800, 1180, () => {
      card(ctx, -230, -190, 460, 380, '#EEEAE6');
      POOR.forEach((k, i) => { ctx.save(); ctx.translate(-130 + i * 130, -55); ctx.scale(.7, .7); cup(ctx, k, t, 'sad', i + 3); ctx.restore(); });
      txt(ctx, '带气的', 0, 85, 48, C.ink);
      txt(ctx, '表现差', 0, 145, 44, C.red);
    }, .4);
    pop(ctx, t, 2.5, 800, 1420, () => txt(ctx, '可乐 · 啤酒 · 气泡水', 0, 0, 32, C.ink, { stroke: '#fff', sw: 6 }), .3);
    }, 240);
  },
  // 5 为什么：可能是蛋白质
  (ctx, t) => {
    blk(ctx, 540, 420, 490, 530, 1.05, () => {
    pop(ctx, t, .2, 330, 330, () => { ctx.scale(1.2, 1.2); cup(ctx, 'skim', t, 'happy'); });
    pop(ctx, t, .35, 750, 330, () => { ctx.scale(1.2, 1.2); cup(ctx, 'whole', t, 'happy', 2); });
    pop(ctx, t, .2, 330, 470, () => txt(ctx, '脱脂奶', 0, 0, 46, C.ink, { stroke: '#fff', sw: 8 }));
    pop(ctx, t, .35, 750, 470, () => txt(ctx, '全脂奶', 0, 0, 46, C.ink, { stroke: '#fff', sw: 8 }));
    pop(ctx, t, .55, 540, 330, () => txt(ctx, '≈', 0, 0, 140, C.red, { stroke: '#fff', sw: 16 }), .35);
    pop(ctx, t, .7, 540, 580, () => txt(ctx, '两种效果差不多', 0, 0, 58, C.ink, { stroke: '#fff', sw: 10 }), .35);
    }, 90, 1.12);
    blk(ctx, 540, 1090, 1390, 540, .98, () => {
    pop(ctx, t, 1.2, 540, 720, () => txt(ctx, '所以研究者推测，起作用的', 0, 0, 50, C.ink, { stroke: '#fff', sw: 8 }), .35);
    pop(ctx, t, 1.35, 540, 790, () => txt(ctx, '更可能是：', 0, 0, 50, C.ink, { stroke: '#fff', sw: 8 }), .35);
    pop(ctx, t, 1.6, 540, 960, () => {
      card(ctx, -420, -80, 840, 160, '#D9F7E4');
      check(ctx, -330, 0, 80, C.green);
      txt(ctx, '牛奶里的蛋白质', 30, 0, 64, C.ink);
    }, .4, -.1);
    pop(ctx, t, 1.95, 540, 1170, () => {
      card(ctx, -420, -80, 840, 160, '#EEEAE6');
      cross(ctx, -330, 0, 70, C.red);
      txt(ctx, '不是脂肪', 30, 0, 64, C.gray);
    }, .4, .1);
    // 盖章
    const st = inv(2.45, 2.7, t);
    if (st > 0) {
      const k = lerp(2.2, 1, eOutCubic(st));
      ctx.save(); ctx.translate(540, 1400); ctx.rotate(-.08); ctx.scale(k, k); ctx.globalAlpha = Math.min(1, st * 2);
      rr(ctx, -330, -62, 660, 124, 16); ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fill();
      ctx.lineWidth = 9; ctx.strokeStyle = C.red; ctx.stroke();
      rr(ctx, -312, -46, 624, 92, 10); ctx.lineWidth = 3; ctx.stroke();
      txt(ctx, '这是推测，还没有定论', 0, 3, 50, C.red);
      ctx.restore();
    }
    }, 210);
  },
  // 6 结尾 + 出处
  (ctx, t) => {
    blk(ctx, 520, 600, 480, 600, 1.1, () => {
    const k = eOutBack(inv(.15, .55, t), 1.6);
    if (k > 0) {
      ctx.save(); ctx.translate(460, 600); ctx.scale(k, k);
      chili(ctx, 0, 0, .95, 'happy', t);
      // 手里的牛奶
      ctx.save(); ctx.translate(200, 40); ctx.rotate(-.25 + Math.sin(t * 5) * .08); ctx.scale(1.1, 1.1); cup(ctx, 'whole', t); ctx.restore();
      ctx.beginPath(); ctx.moveTo(80, 60); ctx.quadraticCurveTo(130, 90, 150, 70); ctx.lineWidth = 12; ctx.strokeStyle = C.ink; ctx.lineCap = 'round'; ctx.stroke();
      ctx.restore();
      for (let j = 0; j < 3; j++) {                // 爱心往上飘
        const p = ((t * .7 + j / 3) % 1);
        ctx.save(); ctx.globalAlpha = 1 - p; ctx.translate(300 + j * 120 + Math.sin(p * 6 + j) * 20, 380 - p * 200); ctx.scale(1.4, 1.4);
        ctx.beginPath(); ctx.moveTo(0, 10); ctx.bezierCurveTo(-24, -8, -12, -26, 0, -12); ctx.bezierCurveTo(12, -26, 24, -8, 0, 10);
        ctx.fillStyle = '#FF5C7A'; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = C.ink; ctx.stroke(); ctx.restore();
      }
    }
    }, 80, 1.15);
    blk(ctx, 540, 1215, 1380, 570, .95, () => {
    pop(ctx, t, .5, 540, 960, () => txt(ctx, '吃辣以后，来杯牛奶', 0, 0, 92, C.red, { stroke: '#fff', sw: 20 }), .45, -.2);
    pop(ctx, t, .75, 540, 1070, () => txt(ctx, '比喝水更管用', 0, 0, 60, C.ink, { stroke: '#fff', sw: 10 }), .35);
    pop(ctx, t, 1.0, 540, 1350, () => {
      card(ctx, -470, -170, 940, 340, '#FFFFFF', 30);
      txt(ctx, '资料出处', -430, -120, 34, C.red, { align: 'left' });
      txt(ctx, '诺贝尔奖官网 · 2021 年生理学或医学奖新闻稿', -430, -60, 32, C.ink, { align: 'left' });
      txt(ctx, 'nobelprize.org', -430, -16, 28, C.gray, { align: 'left', w: 400 });
      txt(ctx, '美国宾州州立大学新闻 · 2019 年 6 月 25 日', -430, 46, 32, C.ink, { align: 'left' });
      txt(ctx, 'news.psu.edu', -430, 90, 28, C.gray, { align: 'left', w: 400 });
    }, .4);
    }, 170);
  },
];

function drawFrame(ctx, t) {
  let i = 0; while (i + 1 < SC.length && t >= SC[i + 1].t0) i++;
  const lt = t - SC[i].t0;
  if (i > 0 && lt < WIPE) {
    // 上一场继续画，新一场的圆形擦入
    bgDraw(ctx, i - 1, t); SCENES[i - 1](ctx, t - SC[i - 1].t0);
    const r = eInOutCubic(lt / WIPE) * Math.hypot(W, H);
    ctx.save(); ctx.beginPath(); ctx.arc(W / 2, H * .45, r, 0, TAU); ctx.clip();
    bgDraw(ctx, i, t); SCENES[i](ctx, lt); ctx.restore();
    ctx.beginPath(); ctx.arc(W / 2, H * .45, r, 0, TAU); ctx.lineWidth = 16; ctx.strokeStyle = C.ink; ctx.stroke();
  } else { bgDraw(ctx, i, t); SCENES[i](ctx, lt); }
}

scene({
  id: 'T-048', name: '吃辣后喝什么', dur: DUR, still: 15.4,
  fonts: ["900 40px 'Noto Sans SC'", "400 40px 'Noto Sans SC'"],
  text: '吃完辣喝水还是喝牛奶？VS辣，其实不是味道「烫」的感觉！TRPV1辣椒素好会打开一个叫受器它本来用发现科学家获2021年诺贝尔生理或医奖2019 · 美国宾州立大做过次实验人每秒打一次辣度分0123456789结果种都能减轻得最多有点带气表差可乐啤酒泡≈两效所以研究者推测起作更是：里蛋白质脂肪这没定论以后，来杯比管资料出处网新闻稿月日nobelprize.orgnews.psu.edu',
  async init() {
    const txt = await loadText('drinks.csv'), rows = parseCSV(txt);
    const meta = k => Number(txt.match(new RegExp('# ' + k + ',(\\d+)'))[1]);
    PEOPLE = meta('人数'); EVERY = meta('间隔秒');
    KINDS = rows.map(r => r.key); LABEL = Object.fromEntries(rows.map(r => [r.key, r.name]));
    const ORDER = ['whole', 'skim', 'fruit', 'cola', 'beer', 'soda'];      // 摆放顺序
    const of = g => rows.filter(r => r.group === g).map(r => r.key).sort((a, b) => ORDER.indexOf(a) - ORDER.indexOf(b));
    BEST = of('减得最多'); POOR = of('表现差');
    await Promise.all(this.fonts.map(f => document.fonts.load(f, txt).catch(() => {})));
    return {};
  },
  draw(ctx, t) { drawFrame(ctx, t); },
});
})();
