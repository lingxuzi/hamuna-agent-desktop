// 用 Canvas 2D 按功能说明逐像素画出记账 App 的手机界面，触点、扫描线、数字滚动都由时间 t 驱动，跟着合成旁白的逐字时间走，横竖两版各自构图。
// G-054 记账 App 新功能演示：小满记账「拍小票」（手动输入 → 首页 → 相机拍小票 → 自动识别 → 自动分类 → 记下来、本月支出更新 → 收尾）

const C = {
  bg: '#F6F1E6', bg2: '#EFE8D8', cream: '#FBF8F1', card: '#FFFFFF',
  green: '#5FAE3E', green2: '#4A9630', greenDk: '#2F5E22', greenLt: '#E4F1DA', greenMid: '#BFE0A9',
  ink: '#2A2C26', grey: '#8B887D', line: '#E7E1D3', amber: '#E5A13A', amberLt: '#FBEBD0',
  bezel: '#1F211D',
};
const F = '"Noto Sans SC", sans-serif';
const MONO = '"JetBrains Mono", "Noto Sans SC", monospace';
const PW = 390, PH = 844, BZ = 13;            // 手机屏幕的逻辑尺寸（pt）和边框

// ---------- 时间表（秒，按旁白逐字时间排；旁白从 0.3 秒起） ----------
const TM = {
  P1: [[0.35, '6'], [0.6, '.'], [0.85, '8'], [1.08, '0']], save1: 1.38,
  P2: [[1.65, '1'], [1.85, '5'], [2.02, '.'], [2.18, '9'], [2.34, '0']],
  home: 2.45, tip: 4.4, tapCam: 6.75, camOpen: 6.85, detect: 7.7, shutter: 8.15, result: 8.45,
  items: [9.0, 9.55, 10.1, 10.65], total: 11.0, group: 11.35, ready: 11.95,
  tapSave: 13.25, back: 13.75, roll0: 14.3, roll1: 15.4, end: 15.9, slogan: 16.1,
  chips: [18.3, 18.8, 19.3], DUR: 21.0,
};

const HEADS = [
  [0.0, TM.home, '以前', '买完菜，|一笔一笔手动输'],
  [TM.home, 5.85, '小满记账 · 新功能', '拍小票'],
  [5.85, TM.result, '第一步', '点相机，|拍一下小票'],
  [TM.result, TM.group, '自动识别', '每样东西和价钱|都认出来'],
  [TM.group, 12.95, '自动分类', '吃的、日用，|分好了'],
  [12.95, 14.25, '最后', '点「记下来」，|就记完了'],
  [14.25, TM.end, '本月支出', '马上更新'],
];
const STEPS = ['拍一下', '自动认', '记下来'];
const ENDCHIPS = ['自动认价钱', '自动分好类', '一键记下来'];

const ALLTXT = HEADS.map(h => h[2] + h[3].replace('|', '')).join('') + STEPS.join('') + ENDCHIPS.join('') +
  '小满记账拍小票拍一下，账就记好了记一笔取消备注番茄鸡蛋牛奶洗衣液吃的日用出行其他已记笔完成清空今天还没记账本月支出新功能对着小票拍一下自动记好首页统计账本我的' +
  '对准小票已找到识别结果正在识别识别完成已认出样合计记下来已记下购物小票¥,.+−/：·✓0123456789「」、，';

// ---------- 小工具 ----------
function font(g, size, w = 400, fam = F) { g.font = `${w} ${size}px ${fam}`; }
function txt(g, s, x, y, size, w, color, align = 'left', fam = F) {
  font(g, size, w, fam); g.fillStyle = color; g.textAlign = align; g.textBaseline = 'alphabetic'; g.fillText(s, x, y);
}
function money(v) {
  const s = (Math.round(v * 100) / 100).toFixed(2);
  const [a, b] = s.split('.');
  return a.replace(/\B(?=(\d{3})+(?!\d))/g, ',') + '.' + b;
}
function fill(g, path, color) { g.fillStyle = color; path(); g.fill(); }
function rrect(g, x, y, w, h, r, color) { g.beginPath(); rr(g, x, y, w, h, Math.max(0, Math.min(r, w / 2, h / 2))); g.fillStyle = color; g.fill(); }
const pop = (t0, t, d = .35) => eOutBack(clamp((t - t0) / d));
const appear = (t0, t, d = .3) => eOutCubic(clamp((t - t0) / d));

// ---------- 小图标 ----------
function leafLogo(g, x, y, s) {             // 左上角为 (x,y)、边长 s 的 App 图标：绿底白色嫩芽 + 小票
  const gr = g.createLinearGradient(x, y, x + s, y + s);
  gr.addColorStop(0, '#78C455'); gr.addColorStop(1, C.green2);
  g.beginPath(); rr(g, x, y, s, s, s * .28); g.fillStyle = gr; g.fill();
  g.save(); g.translate(x + s / 2, y + s / 2); g.scale(s / 100, s / 100);
  g.fillStyle = '#fff';
  g.beginPath(); rr(g, -24, -8, 48, 40, 8); g.fill();                 // 小票
  g.fillStyle = C.green2;
  for (let i = 0; i < 3; i++) { g.beginPath(); rr(g, -14, 2 + i * 9, i === 2 ? 16 : 28, 4, 2); g.fill(); }
  g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineCap = 'round';
  g.beginPath(); g.moveTo(0, -8); g.lineTo(0, -22); g.stroke();       // 嫩芽
  g.fillStyle = '#fff';
  g.beginPath(); g.moveTo(0, -20); g.quadraticCurveTo(-4, -38, -22, -36); g.quadraticCurveTo(-18, -22, 0, -20); g.fill();
  g.beginPath(); g.moveTo(0, -24); g.quadraticCurveTo(6, -40, 24, -40); g.quadraticCurveTo(20, -26, 0, -24); g.fill();
  g.restore();
}
function itemIcon(g, name, cx, cy, r) {
  const bgc = name === '洗衣液' ? C.amberLt : C.greenLt;
  g.beginPath(); g.arc(cx, cy, r, 0, TAU); g.fillStyle = bgc; g.fill();
  g.save(); g.translate(cx, cy); g.scale(r / 22, r / 22);
  if (name === '番茄') {
    g.beginPath(); g.ellipse(0, 3, 12, 11, 0, 0, TAU); g.fillStyle = '#E2533B'; g.fill();
    g.fillStyle = '#4C9A2E'; g.beginPath(); g.ellipse(-4, -8, 5, 2.4, -.5, 0, TAU); g.ellipse(4, -8, 5, 2.4, .5, 0, TAU); g.fill();
    g.fillStyle = 'rgba(255,255,255,.5)'; g.beginPath(); g.ellipse(-5, 0, 2.5, 4, .4, 0, TAU); g.fill();
  } else if (name === '鸡蛋') {
    g.beginPath(); g.ellipse(0, 2, 10, 13, 0, 0, TAU); g.fillStyle = '#F3D9AE'; g.fill();
    g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(-4, -2, 2.5, 4, .3, 0, TAU); g.fill();
  } else if (name === '牛奶') {
    g.fillStyle = '#fff'; g.beginPath(); g.moveTo(-9, -6); g.lineTo(0, -15); g.lineTo(9, -6); g.lineTo(9, 15); g.lineTo(-9, 15); g.closePath(); g.fill();
    g.strokeStyle = '#9FB7C9'; g.lineWidth = 1.5; g.stroke();
    g.fillStyle = '#6EA6D6'; g.fillRect(-9, 2, 18, 7);
  } else if (name === '洗衣液') {
    g.fillStyle = '#4BA3B5'; g.beginPath(); rr(g, -9, -8, 18, 23, 5); g.fill();
    g.fillStyle = '#2E7F90'; g.fillRect(-5, -14, 9, 7);
    g.fillStyle = '#fff'; g.beginPath(); rr(g, -6, 0, 12, 8, 2); g.fill();
  } else if (name === '吃的') {
    g.strokeStyle = C.green2; g.lineWidth = 3; g.lineCap = 'round';
    g.beginPath(); g.moveTo(-6, -12); g.lineTo(-6, 13); g.moveTo(-10, -12); g.lineTo(-10, -3); g.quadraticCurveTo(-6, 2, -2, -3); g.lineTo(-2, -12); g.stroke();
    g.beginPath(); g.moveTo(7, 13); g.lineTo(7, -12); g.quadraticCurveTo(13, -6, 11, 3); g.lineTo(7, 3); g.stroke();
  } else if (name === '日用') {
    g.fillStyle = C.amber; g.beginPath(); rr(g, -8, -6, 16, 20, 4); g.fill();
    g.fillRect(-4, -12, 7, 6);
    g.fillStyle = '#fff'; g.beginPath(); rr(g, -5, 1, 10, 6, 2); g.fill();
  }
  g.restore();
}

// ---------- 小票（init 里画进离屏画布） ----------
const RW = 250, RH = 390, RK = 4;
const RLINE = [128, 168, 208, 248];       // 每样东西那一行在小票上的 y
function makeReceipt(D) {
  const c = mk(RW * RK, RH * RK), g = c.getContext('2d');
  g.scale(RK, RK);
  g.beginPath();
  const z = 8, n = Math.round(RW / z);
  g.moveTo(0, 6);
  for (let i = 0; i < n; i++) { g.lineTo(i * z + z / 2, 0); g.lineTo((i + 1) * z, 6); }
  g.lineTo(RW, RH - 6);
  for (let i = n; i > 0; i--) { g.lineTo(i * z - z / 2, RH); g.lineTo((i - 1) * z, RH - 6); }
  g.closePath();
  const gr = g.createLinearGradient(0, 0, RW, RH);
  gr.addColorStop(0, '#FFFEFA'); gr.addColorStop(1, '#F4EFE3');
  g.fillStyle = gr; g.fill();
  const R = mulberry32(54);
  for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(120,100,60,${R() * .05})`; g.fillRect(R() * RW, R() * RH, 1, 1); }
  const ink = '#3A3A35';
  txt(g, '购 物 小 票', RW / 2, 48, 22, 700, ink, 'center');
  const dash = y => { g.strokeStyle = 'rgba(58,58,53,.55)'; g.setLineDash([4, 4]); g.lineWidth = 1.2; g.beginPath(); g.moveTo(18, y); g.lineTo(RW - 18, y); g.stroke(); g.setLineDash([]); };
  dash(72); txt(g, '品名', 22, 96, 15, 400, '#77736A'); txt(g, '金额', RW - 22, 96, 15, 400, '#77736A', 'right');
  D.items.forEach((it, i) => {
    txt(g, it.name, 22, RLINE[i] + 7, 19, 500, ink);
    txt(g, it.price.toFixed(2), RW - 22, RLINE[i] + 7, 19, 700, ink, 'right', MONO);
  });
  dash(278);
  txt(g, '合计', 22, 308, 20, 700, ink); txt(g, D.total.toFixed(2), RW - 22, 308, 21, 700, ink, 'right', MONO);
  let x = 40; const R2 = mulberry32(7);
  g.fillStyle = ink;
  while (x < RW - 40) { const w = 1 + Math.floor(R2() * 3); g.fillRect(x, 328, w, 36); x += w + 1 + Math.floor(R2() * 3); }
  return c;
}

// ---------- 背景 ----------
function background(ctx, t) {
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  const blobs = [[.12, .2, .32, '#E3EFD6'], [.9, .85, .38, '#E6F0DB'], [.85, .1, .2, '#F2E6CF'], [.2, .92, .22, '#EEE5D2'], [.55, .5, .28, '#F0ECDF']];
  blobs.forEach(([x, y, r, c], i) => {
    const px = (x + .02 * Math.sin(t * .35 + i * 1.7)) * W, py = (y + .02 * Math.cos(t * .3 + i)) * H, rr0 = r * LONG;
    const gr = ctx.createRadialGradient(px, py, 0, px, py, rr0);
    gr.addColorStop(0, c); gr.addColorStop(1, 'rgba(246,241,230,0)');
    ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
  });
  const sp = SHORT * .045;                 // 淡淡的点阵，慢慢平移
  ctx.fillStyle = 'rgba(95,174,62,.10)';
  const ox = (t * 6) % sp;
  for (let y = sp / 2; y < H; y += sp) for (let x = -sp + ox; x < W; x += sp) { ctx.beginPath(); ctx.arc(x, y, SHORT * .0028, 0, TAU); ctx.fill(); }
}

// ---------- 手机外壳 ----------
function phone(ctx, cx, cy, s, rot, drawScreen) {
  ctx.save();
  ctx.translate(cx, cy); ctx.rotate(rot); ctx.scale(s, s); ctx.translate(-PW / 2, -PH / 2);
  ctx.save();
  ctx.shadowColor = 'rgba(47,70,30,.28)'; ctx.shadowBlur = 60 * s; ctx.shadowOffsetY = 26 * s;
  ctx.beginPath(); rr(ctx, -BZ, -BZ, PW + 2 * BZ, PH + 2 * BZ, 62); ctx.fillStyle = C.bezel; ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#34372F';
  ctx.beginPath(); rr(ctx, -BZ - 3, 150, 4, 60, 2); rr(ctx, -BZ - 3, 230, 4, 60, 2); rr(ctx, PW + BZ - 1, 200, 4, 90, 2); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.12)'; ctx.lineWidth = 2;
  ctx.beginPath(); rr(ctx, -BZ + 2, -BZ + 2, PW + 2 * BZ - 4, PH + 2 * BZ - 4, 60); ctx.stroke();
  ctx.save();
  ctx.beginPath(); rr(ctx, 0, 0, PW, PH, 50); ctx.clip();
  drawScreen(ctx);
  ctx.restore();
  ctx.fillStyle = '#000'; ctx.beginPath(); rr(ctx, PW / 2 - 56, 11, 112, 33, 16.5); ctx.fill();
  ctx.restore();
}

function statusBar(g, dark) {
  const c = dark ? '#fff' : C.ink;
  txt(g, '9:41', 44, 36, 17, 700, c, 'center');
  g.strokeStyle = c; g.lineWidth = 1.4; g.beginPath(); rr(g, 330, 25, 26, 13, 4); g.stroke();
  g.fillStyle = c; g.beginPath(); rr(g, 332.5, 27.5, 18, 8, 2); g.fill(); g.fillRect(357, 29, 2, 5);
  for (let i = 0; i < 4; i++) g.fillRect(296 + i * 6, 36 - (i + 1) * 3, 4, (i + 1) * 3);
}

// ---------- 触点 ----------
let PUNCH_P = 0;                             // 当前点按特写的推近程度（0 = 没在特写）
function touchAt(g, t, track, win) {
  const [a, b] = win;
  if (t < a - .2 || t > b + .25) return;
  const alpha = Math.min(clamp((t - (a - .2)) / .2), clamp((b + .25 - t) / .25));
  let x = track[0][1], y = track[0][2];
  for (let i = 1; i < track.length; i++) {
    const [t1, x1, y1] = track[i], [t0, x0, y0] = track[i - 1];
    if (t >= t1) { x = x1; y = y1; continue; }
    const d = Math.min(.28, t1 - t0 - .02), k = eInOutCubic(clamp((t - (t1 - d)) / d));
    x = lerp(x0, x1, k); y = lerp(y0, y1, k); break;
  }
  let press = 0, ring = -1;
  for (const p of track) if (p[3]) {
    const dt = t - p[0];
    if (dt > -.08 && dt < .14) press = Math.max(press, 1 - Math.abs(dt - .03) / .11);
    if (dt >= 0 && dt < .45) ring = dt / .45;
  }
  g.save(); g.globalAlpha = alpha;
  if (ring >= 0) {
    g.strokeStyle = `rgba(95,174,62,${.6 * (1 - ring)})`; g.lineWidth = 4;
    g.beginPath(); g.arc(x, y, 24 + ring * 38, 0, TAU); g.stroke();
  }
  const r = 24 * (1 - .18 * clamp(press));
  g.shadowColor = 'rgba(0,0,0,.25)'; g.shadowBlur = 14; g.shadowOffsetY = 4;
  g.beginPath(); g.arc(x, y, r, 0, TAU); g.fillStyle = 'rgba(255,255,255,.72)'; g.fill();
  g.shadowColor = 'transparent';
  g.lineWidth = 3; g.strokeStyle = 'rgba(70,90,60,.55)'; g.stroke();
  if (PUNCH_P > 0) {                         // 特写时触点加一圈绿边，按在哪一眼看清
    g.lineWidth = 5; g.strokeStyle = `rgba(74,150,48,${.95 * PUNCH_P})`;
    g.beginPath(); g.arc(x, y, r + 4, 0, TAU); g.stroke();
  }
  g.restore();
}

// ---------- 屏幕 1：手动记一笔 ----------
const KEYS = [['1', '2', '3', '删除'], ['4', '5', '6', '清空'], ['7', '8', '9', '完成'], ['.', '0', '00', '']];
const KX = c => 12 + c * 92 + 42, KY = r => 478 + r * 86 + 38;
function keyPos(k) {
  if (k === '完成') return [KX(3), KY(2) + 43];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) if (KEYS[r][c] === k) return [KX(c), KY(r)];
}
function entryScreen(g, t) {
  g.fillStyle = C.cream; g.fillRect(0, 0, PW, PH);
  statusBar(g);
  txt(g, '取消', 24, 92, 20, 400, C.grey);
  txt(g, '记一笔', PW / 2, 94, 28, 700, C.ink, 'center');
  const cats = ['吃的', '日用', '出行', '其他'];
  cats.forEach((c, i) => {
    const x = 20 + i * 89, on = i === 0;
    rrect(g, x, 122, 80, 46, 23, on ? C.green : '#fff');
    if (!on) { g.strokeStyle = C.line; g.lineWidth = 1.5; g.beginPath(); rr(g, x, 122, 80, 46, 23); g.stroke(); }
    txt(g, c, x + 40, 153, 22, on ? 700 : 400, on ? '#fff' : C.grey, 'center');
  });
  const second = t >= TM.save1;
  rrect(g, 20, 186, 350, 74, 20, '#fff');
  txt(g, '备注', 40, 232, 20, 400, C.grey);
  const name = second ? '鸡蛋' : '番茄';
  itemIcon(g, name, 128, 223, 20);
  txt(g, name, 158, 236, 34, 700, C.ink);
  // 金额
  const P = second ? TM.P2 : TM.P1;
  let s = ''; for (const [pt, k] of P) if (t >= pt) s += k;
  rrect(g, 20, 276, 350, 120, 24, '#fff');
  txt(g, '¥', 44, 362, 36, 700, C.grey);
  const shown = s || '0.00';
  txt(g, shown, 350, 366, 66, 700, s ? C.ink : '#CFCABD', 'right', MONO);
  if (s && Math.floor(t * 2.2) % 2 === 0) { g.fillStyle = C.green; g.fillRect(354, 316, 3, 56); }
  // 已记几笔
  if (second) {
    const k = pop(TM.save1, t);
    g.save(); g.translate(PW / 2, 432); g.scale(k, k);
    rrect(g, -110, -24, 220, 48, 24, C.greenLt);
    txt(g, '已记 1 / 4 笔', 0, 9, 24, 700, C.greenDk, 'center');
    g.restore();
  } else {
    txt(g, '小票上还有 4 样', PW / 2, 441, 22, 400, C.grey, 'center');
  }
  // 键盘
  rrect(g, 0, 466, PW, PH - 466, 0, '#EEE8DA');
  const presses = [...TM.P1.map(p => [p[0], p[1]]), [TM.save1, '完成'], ...TM.P2.map(p => [p[0], p[1]])];
  for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) {
    const k = KEYS[r][c]; if (!k) continue;
    let x = 12 + c * 92, y = 478 + r * 86, w = 84, h = 76;
    if (k === '完成') h = 76 * 2 + 10;
    let down = 0;
    for (const [pt, pk] of presses) if (pk === k && t >= pt - .04 && t < pt + .14) down = 1;
    const base = k === '完成' ? C.green : (c === 3 ? '#E2DBCB' : '#fff');
    rrect(g, x, y + down * 2, w, h, 16, down ? (k === '完成' ? C.green2 : '#D9E9CD') : base);
    const sz = /\d|\./.test(k) ? 34 : 22;
    txt(g, k, x + w / 2, y + h / 2 + sz * .36 + down * 2, sz, k === '完成' ? 700 : 500, k === '完成' ? '#fff' : C.ink, 'center', /\d|\./.test(k) ? MONO : F);
  }
  const track = [[0.12, KX(2) + 40, KY(1) + 140, 0]];
  for (const [pt, k] of presses) { const [x, y] = keyPos(k); track.push([pt, x, y, 1]); }
  touchAt(g, t, track, [0.12, 2.5]);
}

// ---------- 屏幕 2：首页 ----------
function tabBar(g, t, pulseOn) {
  g.save(); g.shadowColor = 'rgba(60,60,40,.10)'; g.shadowBlur = 18; g.shadowOffsetY = -4;
  rrect(g, 0, 756, PW, 88, 0, '#fff'); g.restore();
  const tabs = [['首页', 44], ['统计', 116], ['账本', 274], ['我的', 346]];
  tabs.forEach(([n, x], i) => {
    const on = i === 0, c = on ? C.green : '#A9A598';
    g.strokeStyle = c; g.fillStyle = c; g.lineWidth = 2.4; g.lineJoin = 'round';
    g.beginPath();
    if (i === 0) { g.moveTo(x - 11, 784); g.lineTo(x, 774); g.lineTo(x + 11, 784); g.lineTo(x + 11, 797); g.lineTo(x - 11, 797); g.closePath(); g.fill(); }
    if (i === 1) { g.rect(x - 10, 786, 5, 11); g.rect(x - 2, 778, 5, 19); g.rect(x + 6, 782, 5, 15); g.fill(); }
    if (i === 2) { rr(g, x - 10, 774, 20, 24, 3); g.stroke(); g.beginPath(); g.moveTo(x - 4, 782); g.lineTo(x + 5, 782); g.stroke(); }
    if (i === 3) { g.arc(x, 780, 6, 0, TAU); g.stroke(); g.beginPath(); g.arc(x, 800, 11, Math.PI, TAU); g.stroke(); }
    txt(g, n, x, 818, 15, on ? 700 : 400, c, 'center');
  });
  // 中间的圆形相机按钮
  const cx = 195, cy = 770;
  if (pulseOn) for (let k = 0; k < 2; k++) {
    const ph = ((t - TM.tip) * 1.1 + k * .5) % 1;
    if (t > TM.tip) { g.strokeStyle = `rgba(95,174,62,${.5 * (1 - ph)})`; g.lineWidth = 4; g.beginPath(); g.arc(cx, cy, 40 + ph * 30, 0, TAU); g.stroke(); }
  }
  let press = 0;
  if (Math.abs(t - TM.tapCam - .03) < .1) press = 1;
  g.save(); g.shadowColor = 'rgba(74,150,48,.45)'; g.shadowBlur = 18; g.shadowOffsetY = 6;
  g.beginPath(); g.arc(cx, cy, 40 - press * 3, 0, TAU);
  const gr = g.createLinearGradient(cx, cy - 40, cx, cy + 40); gr.addColorStop(0, '#76C451'); gr.addColorStop(1, C.green2);
  g.fillStyle = gr; g.fill(); g.restore();
  g.strokeStyle = '#fff'; g.lineWidth = 3.2; g.lineJoin = 'round';
  g.beginPath(); rr(g, cx - 17, cy - 10, 34, 25, 6); g.stroke();
  g.beginPath(); g.moveTo(cx - 7, cy - 10); g.lineTo(cx - 4, cy - 16); g.lineTo(cx + 4, cy - 16); g.lineTo(cx + 7, cy - 10); g.stroke();
  g.beginPath(); g.arc(cx, cy + 2.5, 6.5, 0, TAU); g.stroke();
}
function homeScreen(g, t, D, after) {
  g.fillStyle = C.cream; g.fillRect(0, 0, PW, PH);
  statusBar(g);
  leafLogo(g, 22, 62, 40);
  txt(g, '小满记账', 72, 92, 26, 900, C.ink);
  g.beginPath(); g.arc(344, 82, 18, 0, TAU); g.fillStyle = '#E9E2D2'; g.fill();
  g.beginPath(); g.arc(344, 78, 6, 0, TAU); g.arc(344, 96, 10, Math.PI, TAU); g.fillStyle = '#B9B2A2'; g.fill();
  // 本月支出卡片
  let bump = 1;
  if (after) { const k = t - TM.roll1; if (k > 0 && k < .35) bump = 1 + .035 * Math.sin(k / .35 * Math.PI); }
  g.save(); g.translate(195, 214); g.scale(bump, bump); g.translate(-195, -214);
  g.save(); g.shadowColor = 'rgba(74,150,48,.35)'; g.shadowBlur = 24; g.shadowOffsetY = 10;
  const gr = g.createLinearGradient(20, 124, 370, 304); gr.addColorStop(0, '#74C04F'); gr.addColorStop(1, '#4C9A31');
  g.beginPath(); rr(g, 20, 124, 350, 180, 30); g.fillStyle = gr; g.fill(); g.restore();
  g.save(); g.beginPath(); rr(g, 20, 124, 350, 180, 30); g.clip();
  g.fillStyle = 'rgba(255,255,255,.10)'; g.beginPath(); g.arc(340, 130, 90, 0, TAU); g.fill(); g.beginPath(); g.arc(300, 300, 60, 0, TAU); g.fill();
  g.restore();
  txt(g, '本月支出', 46, 170, 22, 500, 'rgba(255,255,255,.88)');
  let v = D.month_before;
  if (after) v = lerp(D.month_before, D.month_after, eOutCubic(inv(TM.roll0, TM.roll1, t)));
  txt(g, '¥', 46, 250, 30, 700, '#fff');
  txt(g, money(v), 72, 252, 50, 700, '#fff', 'left', MONO);
  if (after && t > TM.back) {          // +79.10 飞进卡片
    const k = pop(TM.back + .35, t, .4), out = clamp((t - (TM.end - .2)) / .3);
    g.save(); g.globalAlpha = k > 0 ? 1 - out : 0;
    g.translate(318, 168 - (1 - clamp(k)) * 30); g.scale(clamp(k, 0, 1.2), clamp(k, 0, 1.2));
    rrect(g, -52, -20, 104, 40, 20, '#fff');
    txt(g, '+' + D.total.toFixed(2), 0, 9, 22, 700, C.green2, 'center', MONO);
    g.restore();
  }
  g.restore();
  // 新功能横幅
  const shimmer = !after && t > TM.tip ? ((t - TM.tip) * .7) % 1.6 : -1;
  rrect(g, 20, 324, 350, 118, 26, C.greenLt);
  if (shimmer >= 0 && shimmer < 1) {
    g.save(); g.beginPath(); rr(g, 20, 324, 350, 118, 26); g.clip();
    const sx = lerp(-60, 430, shimmer);
    const sg = g.createLinearGradient(sx - 60, 0, sx + 60, 0);
    sg.addColorStop(0, 'rgba(255,255,255,0)'); sg.addColorStop(.5, 'rgba(255,255,255,.7)'); sg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sg; g.fillRect(20, 324, 350, 118); g.restore();
  }
  rrect(g, 40, 344, 72, 30, 15, C.green);
  txt(g, '新功能', 76, 365, 17, 700, '#fff', 'center');
  txt(g, '拍小票', 40, 418, 34, 900, C.greenDk);
  txt(g, '对着小票拍一下', 168, 404, 18, 400, C.greenDk);
  txt(g, '自动记好', 168, 428, 18, 400, C.greenDk);
  // 小票插画
  g.save(); g.translate(320, 384); g.rotate(.12);
  rrect(g, -24, -34, 48, 66, 6, '#fff');
  g.fillStyle = C.greenMid; for (let i = 0; i < 4; i++) g.fillRect(-15, -22 + i * 12, i === 3 ? 18 : 30, 4);
  g.restore();
  // 今天
  txt(g, '今天', 24, 486, 24, 700, C.ink);
  if (!after) {
    g.strokeStyle = '#D8D1C0'; g.lineWidth = 2; g.setLineDash([7, 6]);
    g.beginPath(); rr(g, 20, 506, 350, 120, 22); g.stroke(); g.setLineDash([]);
    txt(g, '今天还没记账', 195, 576, 24, 400, '#A7A293', 'center');
  } else {
    D.cats.forEach((c, i) => {
      const k = appear(TM.back + .3 + i * .15, t, .35);
      g.save(); g.globalAlpha = k; g.translate((1 - k) * 40, 0);
      const y = 504 + i * 86;
      rrect(g, 20, y, 350, 74, 22, '#fff');
      itemIcon(g, c.name, 60, y + 37, 22);
      txt(g, c.name, 94, y + 48, 30, 700, C.ink);
      txt(g, `${c.n} 样`, 166, y + 46, 20, 400, C.grey);
      txt(g, '¥' + c.sum.toFixed(2), 350, y + 49, 32, 700, c.name === '日用' ? '#B97A1C' : C.green2, 'right', MONO);
      g.restore();
    });
  }
  tabBar(g, t, !after);
  if (!after && t > TM.tip) {          // 「拍小票」提示气泡
    const k = pop(TM.tip, t, .4), out = clamp((t - (TM.tapCam - .1)) / .2);
    g.save(); g.globalAlpha = 1 - out; g.translate(195, 706); g.scale(clamp(k, 0, 1.2), clamp(k, 0, 1.2));
    g.translate(0, Math.sin((t - TM.tip) * 5) * 2);
    rrect(g, -78, -26, 156, 48, 24, C.ink);
    g.beginPath(); g.moveTo(-9, 21); g.lineTo(0, 32); g.lineTo(9, 21); g.fillStyle = C.ink; g.fill();
    txt(g, '点这里拍小票', 0, 7, 20, 700, '#fff', 'center');
    g.restore();
  }
  if (!after) touchAt(g, t, [[6.05, 300, 640, 0], [TM.tapCam, 195, 772, 1]], [6.05, 6.95]);
}

// ---------- 屏幕 3：相机取景 ----------
function receiptPose(t) {
  const tt = Math.min(t, TM.shutter);
  const app = eOutCubic(inv(TM.camOpen, TM.detect, tt));
  const sc = lerp(.82, 1.0, app);
  const x = 195 + 7 * Math.sin(tt * 2.3) + 4 * Math.sin(tt * 5.1) + (1 - app) * 30;
  const y = 380 + 6 * Math.sin(tt * 1.9 + 1) + (1 - app) * 40;
  const rot = -.07 + .025 * Math.sin(tt * 1.4) + (1 - app) * .06;
  return { x, y, sc, rot };
}
function receiptCorners(p) {
  const hw = RW / 2 * p.sc, hh = RH / 2 * p.sc, c = Math.cos(p.rot), s = Math.sin(p.rot);
  return [[-hw, -hh], [hw, -hh], [hw, hh], [-hw, hh]].map(([a, b]) => [p.x + a * c - b * s, p.y + a * s + b * c]);
}
function cameraScreen(g, t, st) {
  // 桌面
  const gr = g.createLinearGradient(0, 0, PW, PH); gr.addColorStop(0, '#B98A5E'); gr.addColorStop(1, '#8E6440');
  g.fillStyle = gr; g.fillRect(0, 0, PW, PH);
  g.globalAlpha = .18; g.strokeStyle = '#5E3F24'; g.lineWidth = 2;
  for (let i = 0; i < 18; i++) { g.beginPath(); const y = i * 50 + 10; g.moveTo(0, y); g.bezierCurveTo(120, y + 14, 260, y - 12, PW, y + 8); g.stroke(); }
  g.globalAlpha = 1;
  // 桌角上的番茄和鸡蛋（虚一点）
  g.save(); g.filter = 'blur(5px)';
  g.beginPath(); g.ellipse(40, 150, 44, 40, 0, 0, TAU); g.fillStyle = '#D9533A'; g.fill();
  g.fillStyle = '#4C8A2E'; g.beginPath(); g.ellipse(32, 114, 14, 6, -.4, 0, TAU); g.ellipse(50, 114, 14, 6, .4, 0, TAU); g.fill();
  g.beginPath(); g.ellipse(352, 640, 34, 44, .3, 0, TAU); g.fillStyle = '#F2DDB8'; g.fill();
  g.restore();
  const p = receiptPose(t);
  g.save(); g.translate(p.x, p.y); g.rotate(p.rot); g.scale(p.sc, p.sc);
  g.shadowColor = 'rgba(40,20,0,.45)'; g.shadowBlur = 22; g.shadowOffsetY = 10;
  g.drawImage(st.receipt, -RW / 2, -RH / 2, RW, RH);
  g.restore();
  // 取景暗角
  const vg = g.createRadialGradient(195, 420, 200, 195, 420, 520);
  vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.45)');
  g.fillStyle = vg; g.fillRect(0, 0, PW, PH);
  // 对准框
  const k = eInOutCubic(inv(TM.detect, TM.detect + .3, t));
  const fixed = [[60, 150], [330, 150], [330, 620], [60, 620]];
  const rc = receiptCorners(p);
  const pts = fixed.map((q, i) => [lerp(q[0], rc[i][0], k), lerp(q[1], rc[i][1], k)]);
  const col = k > .99 ? C.green : '#fff';
  g.strokeStyle = col; g.lineWidth = 5; g.lineCap = 'round';
  pts.forEach((q, i) => {
    const a = pts[(i + 1) % 4], b = pts[(i + 3) % 4];
    g.beginPath();
    g.moveTo(lerp(q[0], a[0], .16), lerp(q[1], a[1], .16)); g.lineTo(q[0], q[1]); g.lineTo(lerp(q[0], b[0], .12), lerp(q[1], b[1], .12));
    g.stroke();
  });
  if (k > .99) {
    g.fillStyle = 'rgba(95,174,62,.10)'; g.beginPath(); pts.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill();
  }
  // 顶部提示
  statusBar(g, true);
  const found = t > TM.detect + .3;
  const lbl = found ? '已找到小票' : '对准小票';
  font(g, 22, 700); const lw = g.measureText(lbl).width + 44;
  rrect(g, 195 - lw / 2, 66, lw, 46, 23, found ? C.green : 'rgba(0,0,0,.45)');
  txt(g, lbl, 195, 97, 22, 700, '#fff', 'center');
  // 底部快门
  g.fillStyle = 'rgba(0,0,0,.72)'; g.fillRect(0, 692, PW, PH - 692);
  const down = Math.abs(t - TM.shutter - .03) < .1 ? 1 : 0;
  g.beginPath(); g.arc(195, 764, 38, 0, TAU); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke();
  g.beginPath(); g.arc(195, 764, 30 - down * 4, 0, TAU); g.fillStyle = found ? '#fff' : 'rgba(255,255,255,.75)'; g.fill();
  g.beginPath(); rr(g, 50, 744, 40, 40, 10); g.strokeStyle = 'rgba(255,255,255,.7)'; g.lineWidth = 2.5; g.stroke();
  txt(g, '拍小票', 195, 716, 17, 700, C.greenMid, 'center');
  touchAt(g, t, [[7.6, 300, 700, 0], [TM.shutter, 195, 764, 1]], [7.6, 8.35]);
  // 快门闪白
  const fl = t - TM.shutter;
  if (fl > 0 && fl < .35) { g.fillStyle = `rgba(255,255,255,${(1 - fl / .35) * .9})`; g.fillRect(0, 0, PW, PH); }
}

// ---------- 屏幕 4：识别结果 + 分类 ----------
const PRE_Y = i => 342 + i * 74;
const POST_Y = [180, 252, 324, 466];
function resultScreen(g, t, st) {
  const D = st.D;
  g.fillStyle = C.cream; g.fillRect(0, 0, PW, PH);
  statusBar(g);
  g.strokeStyle = C.ink; g.lineWidth = 3; g.lineCap = 'round'; g.lineJoin = 'round';
  g.beginPath(); g.moveTo(36, 72); g.lineTo(26, 84); g.lineTo(36, 96); g.stroke();
  txt(g, '识别结果', PW / 2, 94, 28, 700, C.ink, 'center');
  const n = TM.items.filter(x => t >= x).length;
  const gk = eInOutCubic(inv(TM.group, TM.group + .6, t));
  // 小票缩略图 + 识别进度
  const collapse = eInOutCubic(inv(TM.group, TM.group + .45, t));
  if (collapse < 1) {
    g.save(); g.globalAlpha = 1 - collapse;
    const y0 = 118, h0 = 206 * (1 - collapse * .3);
    g.beginPath(); rr(g, 20, y0, 350, h0, 24); g.fillStyle = '#fff'; g.fill(); g.save(); g.clip();
    const rs = .47, rx = 38, ry = y0 + 12;
    g.drawImage(st.receipt, rx, ry, RW * rs, RH * rs);
    for (let i = 0; i < 4; i++) if (t >= TM.items[i]) {
      const a = .2 + .5 * Math.exp(-(t - TM.items[i]) * 3);
      g.fillStyle = `rgba(95,174,62,${a})`; g.fillRect(rx + 4, ry + (RLINE[i] - 14) * rs, RW * rs - 8, 24 * rs);
    }
    if (t < TM.total) {               // 扫描线
      const sp = ((t - TM.result) / 1.2) % 1, sy = ry + RH * rs * sp;
      const sg = g.createLinearGradient(0, sy - 26, 0, sy);
      sg.addColorStop(0, 'rgba(95,174,62,0)'); sg.addColorStop(1, 'rgba(95,174,62,.35)');
      g.fillStyle = sg; g.fillRect(rx, sy - 26, RW * rs, 26);
      g.fillStyle = C.green; g.fillRect(rx - 4, sy - 2, RW * rs + 8, 3);
    }
    const done = t >= TM.items[3] + .2;
    txt(g, done ? '识别完成' : '正在识别…', 186, y0 + 58, 22, 500, done ? C.green2 : C.grey);
    txt(g, `${n}`, 186, y0 + 130, 64, 900, C.green2, 'left', MONO);
    font(g, 64, 900, MONO); const nw = g.measureText(`${n}`).width;
    txt(g, '/ 4 样', 192 + nw, y0 + 128, 26, 700, C.grey);
    rrect(g, 186, y0 + 156, 160, 10, 5, C.greenLt);
    const pr = clamp((t - TM.result - .3) / (TM.items[3] + .2 - TM.result - .3));
    rrect(g, 186, y0 + 156, 160 * pr, 10, 5, C.green);
    g.restore(); g.restore();
  }
  // 分组标题
  const heads = [[128, D.cats[0], C.green, C.greenLt, C.green2], [412, D.cats[1], C.amber, C.amberLt, '#B97A1C']];
  heads.forEach(([y, c, col, lt, dk], i) => {
    const k = appear(TM.group + .25 + i * .12, t, .4);
    if (k <= 0) return;
    g.save(); g.globalAlpha = k; g.translate(-(1 - k) * 40, 0);
    rrect(g, 20, y, 96, 42, 21, col);
    txt(g, c.name, 68, y + 30, 24, 700, '#fff', 'center');
    txt(g, `${c.n} 样`, 130, y + 29, 20, 400, C.grey);
    txt(g, '¥' + c.sum.toFixed(2), 368, y + 32, 32, 900, dk, 'right', MONO);
    g.restore();
  });
  // 每一样
  D.items.forEach((it, i) => {
    const k = appear(TM.items[i], t, .35);
    if (k <= 0) return;
    const gi = eInOutCubic(inv(TM.group + i * .05, TM.group + .6 + i * .05, t));
    const y = lerp(PRE_Y(i), POST_Y[i], gi);
    g.save(); g.globalAlpha = k; g.translate((1 - k) * 60, 0);
    const flash = Math.exp(-(t - TM.items[i]) * 4);
    rrect(g, 20, y, 350, 64, 18, '#fff');
    if (flash > .02) rrect(g, 20, y, 350, 64, 18, `rgba(191,224,169,${flash})`);
    if (gi > 0) { g.save(); g.beginPath(); rr(g, 20, y, 350, 64, 18); g.clip(); g.fillStyle = it.cat === '日用' ? C.amber : C.green; g.globalAlpha = k * gi; g.fillRect(20, y, 7, 64); g.restore(); }
    itemIcon(g, it.name, 62, y + 32, 22);
    txt(g, it.name, 98, y + 44, 34, 700, C.ink);
    txt(g, it.price.toFixed(2), 352, y + 45, 34, 700, C.ink, 'right', MONO);
    g.restore();
  });
  // 合计
  const tk = appear(TM.total, t, .35);
  if (tk > 0) {
    const y = lerp(PRE_Y(4) + 6, 556, eInOutCubic(inv(TM.group + .2, TM.group + .8, t)));
    g.save(); g.globalAlpha = tk;
    g.strokeStyle = C.line; g.lineWidth = 2; g.setLineDash([6, 6]); g.beginPath(); g.moveTo(24, y); g.lineTo(366, y); g.stroke(); g.setLineDash([]);
    txt(g, '合计', 26, y + 46, 26, 700, C.grey);
    txt(g, '¥' + D.total.toFixed(2), 366, y + 50, 40, 900, C.ink, 'right', MONO);
    g.restore();
  }
  // 记下来按钮
  const ready = t >= TM.ready, saved = t >= TM.tapSave + .1;
  const down = Math.abs(t - TM.tapSave - .03) < .1 ? 1 : 0;
  const pulse = ready && !saved ? .5 + .5 * Math.sin((t - TM.ready) * 6) : 0;
  if (ready && !saved) rrect(g, 20 - pulse * 5, 730 - pulse * 5, 350 + pulse * 10, 76 + pulse * 10, 38 + pulse * 5, `rgba(95,174,62,${.18 * (1 - pulse * .5)})`);
  rrect(g, 20, 730 + down * 3, 350, 76, 38, ready ? (down ? C.green2 : C.green) : '#D9D3C4');
  txt(g, saved ? '✓ 已记下' : '记下来', 195, 780 + down * 3, 34, 900, '#fff', 'center');
  touchAt(g, t, [[12.85, 300, 640, 0], [TM.tapSave, 195, 768, 1]], [12.85, 13.5]);
}

// ---------- 屏幕切换 ----------
function screen(g, t, st) {
  const D = st.D;
  if (t < TM.home) return entryScreen(g, t);
  if (t < TM.home + .4) {
    const p = eInOutCubic(inv(TM.home, TM.home + .4, t));
    g.save(); g.translate(-p * PW * .35, 0); entryScreen(g, TM.home - .001); g.restore();
    g.save(); g.translate((1 - p) * PW, 0);
    g.shadowColor = 'rgba(0,0,0,.2)'; g.shadowBlur = 30; homeScreen(g, t, D, false); g.restore();
    return;
  }
  if (t < TM.camOpen) return homeScreen(g, t, D, false);
  if (t < TM.camOpen + .4) {
    homeScreen(g, t, D, false);
    const p = eInOutCubic(inv(TM.camOpen, TM.camOpen + .4, t));
    g.save(); g.beginPath(); g.arc(195, 770, 40 + p * 900, 0, TAU); g.clip(); cameraScreen(g, t, st); g.restore();
    return;
  }
  if (t < TM.result) return cameraScreen(g, t, st);
  if (t < TM.result + .4) {
    cameraScreen(g, t, st);
    const p = eOutCubic(inv(TM.result, TM.result + .4, t));
    g.save(); g.translate(0, (1 - p) * PH); resultScreen(g, t, st); g.restore();
    return;
  }
  if (t < TM.back) return resultScreen(g, t, st);
  if (t < TM.back + .4) {
    const p = eInOutCubic(inv(TM.back, TM.back + .4, t));
    g.save(); g.translate(-(1 - p) * PW * .35, 0); homeScreen(g, t, D, true); g.restore();
    g.save(); g.translate(p * PW, 0); g.shadowColor = 'rgba(0,0,0,.2)'; g.shadowBlur = 30; resultScreen(g, t, st); g.restore();
    return;
  }
  homeScreen(g, t, D, true);
}

// ---------- 画面外的字 ----------
function brandMark(ctx, x, y, size, align = 'left') {
  font(ctx, size, 900); const tw = ctx.measureText('小满记账').width;
  const lg = size * 1.25, total = lg + size * .4 + tw;
  const x0 = align === 'center' ? x - total / 2 : x;
  leafLogo(ctx, x0, y - lg / 2, lg);
  txt(ctx, '小满记账', x0 + lg + size * .4, y + size * .36, size, 900, C.ink);
}
function headline(ctx, t, L) {
  for (const [t0, t1, kick, title] of HEADS) {
    if (t < t0 - .01 || t > t1 + .01) continue;
    const p = eOutCubic(clamp((t - t0) / .45)), q = clamp((t - (t1 - .22)) / .22);
    if (t1 === TM.end) { /* 最后一条交给收尾淡出 */ }
    const a = p * (1 - q);
    if (a <= 0) continue;
    ctx.save(); ctx.globalAlpha = a;
    const dy = (1 - p) * L.ts * .5 - q * L.ts * .3;
    font(ctx, L.ts, 900);
    const lines = LAND ? title.split('|').flatMap(x => wrapCJK(ctx, x, L.tw)) : wrapCJK(ctx, title.replace('|', ''), L.tw);
    txt(ctx, kick, L.tx, L.ky + dy, L.ks, 700, C.green2, L.align);
    lines.forEach((ln, i) => txt(ctx, ln, L.tx, L.ty + i * L.ts * 1.2 + dy, L.ts, 900, title === '拍小票' ? C.greenDk : C.ink, L.align));
    ctx.restore();
  }
}
function steps(ctx, t, L) {
  const a = clamp((t - 5.0) / .4) * (1 - clamp((t - (TM.end - .1)) / .3));
  if (a <= 0) return;
  const cur = t < TM.result ? 0 : t < 12.95 ? 1 : 2;
  const s = L.cs, h = s * 1.9, gap = s * .45;
  font(ctx, s, 700);
  const ws = STEPS.map(n => ctx.measureText(n).width + s * 2.6);
  const total = ws.reduce((a, b) => a + b, 0) + gap * 2;
  let x = L.align === 'center' ? L.tx - total / 2 : L.tx;
  ctx.save(); ctx.globalAlpha = a;
  STEPS.forEach((n, i) => {
    const on = i === cur && t >= 5.85, done = i < cur;
    const k = on ? 1 + .04 * Math.sin(t * 6) : 1;
    ctx.save(); ctx.translate(x + ws[i] / 2, L.cy); ctx.scale(k, k);
    rrect(ctx, -ws[i] / 2, -h / 2, ws[i], h, h / 2, on ? C.green : done ? C.greenLt : 'rgba(255,255,255,.75)');
    if (!on && !done) { ctx.strokeStyle = '#D8D1C0'; ctx.lineWidth = 2; ctx.beginPath(); rr(ctx, -ws[i] / 2, -h / 2, ws[i], h, h / 2); ctx.stroke(); }
    const cx = -ws[i] / 2 + s * 1.05;
    ctx.beginPath(); ctx.arc(cx, 0, s * .6, 0, TAU); ctx.fillStyle = on ? '#fff' : done ? C.green : '#E4DDCC'; ctx.fill();
    txt(ctx, done ? '✓' : String(i + 1), cx, s * .27, s * .72, 900, on ? C.green2 : done ? '#fff' : C.grey, 'center');
    txt(ctx, n, cx + s * .95, s * .36, s, 700, on ? '#fff' : done ? C.greenDk : C.grey, 'left');
    ctx.restore();
    x += ws[i] + gap;
  });
  ctx.restore();
}
function endCard(ctx, t, L) {
  if (t < TM.end - .05) return;
  const lk = pop(TM.end, t, .5);
  ctx.save();
  // 图标 + 名字
  const ls = L.es * 1.15;
  ctx.globalAlpha = clamp((t - TM.end) / .25);
  if (LAND) {
    ctx.save(); ctx.translate(L.ex + ls / 2, L.ey - L.es * .35); ctx.scale(lk, lk); leafLogo(ctx, -ls / 2, -ls / 2, ls); ctx.restore();
    const nk = eOutCubic(clamp((t - TM.end - .15) / .45));
    ctx.globalAlpha = nk;
    txt(ctx, '小满记账', L.ex + ls + L.es * .35 - (1 - nk) * 30, L.ey, L.es, 900, C.ink);
  } else {
    font(ctx, L.es, 900); const tw = ctx.measureText('小满记账').width;
    const x0 = W / 2 - (ls + L.es * .35 + tw) / 2;
    ctx.save(); ctx.translate(x0 + ls / 2, L.ey - L.es * .35); ctx.scale(lk, lk); leafLogo(ctx, -ls / 2, -ls / 2, ls); ctx.restore();
    const nk = eOutCubic(clamp((t - TM.end - .15) / .45));
    ctx.globalAlpha = nk;
    txt(ctx, '小满记账', x0 + ls + L.es * .35, L.ey + (1 - nk) * 20, L.es, 900, C.ink);
  }
  // 口号逐字出现
  ctx.globalAlpha = 1;
  const slogan = '拍一下，账就记好了';
  const n = Math.floor(clamp((t - TM.slogan) / 1.3) * slogan.length + .001);
  font(ctx, L.ss, 700);
  const full = ctx.measureText(slogan).width;
  let x = L.align === 'center' ? W / 2 - full / 2 : L.ex;
  for (let i = 0; i < slogan.length; i++) {
    const ch = slogan[i], w = ctx.measureText(ch).width;
    const k = clamp((t - TM.slogan - i * 1.3 / slogan.length) / .25);
    if (k > 0) {
      ctx.globalAlpha = k;
      txt(ctx, ch, x, L.sy + (1 - eOutCubic(k)) * L.ss * .4, L.ss, 700, i >= 5 ? C.green2 : C.ink);
    }
    x += w;
  }
  void n;
  // 下划线
  const uk = eInOutCubic(clamp((t - TM.slogan - 1.2) / .5));
  if (uk > 0) {
    const ux = L.align === 'center' ? W / 2 - full / 2 : L.ex;
    ctx.globalAlpha = 1; rrect(ctx, ux, L.sy + L.ss * .3, full * uk, L.ss * .12, L.ss * .06, C.greenMid);
  }
  // 三个特点
  const s = L.cs, h = s * 1.9, gap = s * .5;
  font(ctx, s, 700);
  const ws = ENDCHIPS.map(c => ctx.measureText(c).width + s * 1.6);
  const tot = ws.reduce((a, b) => a + b, 0) + gap * 2;
  let cx = L.align === 'center' ? W / 2 - tot / 2 : L.ex;
  ENDCHIPS.forEach((c, i) => {
    const k = pop(TM.chips[i], t, .45);
    if (k > 0) {
      const fl = Math.sin(t * 2.2 + i * 1.3) * s * .06;
      ctx.save(); ctx.globalAlpha = clamp(k); ctx.translate(cx + ws[i] / 2, L.ecy + fl); ctx.scale(k, k);
      rrect(ctx, -ws[i] / 2, -h / 2, ws[i], h, h / 2, i === 1 ? C.amberLt : C.greenLt);
      txt(ctx, c, 0, s * .36, s, 700, i === 1 ? '#9A6414' : C.greenDk, 'center');
      ctx.restore();
    }
    cx += ws[i] + gap;
  });
  ctx.restore();
}

// ---------- 版式 ----------
function layout() {
  if (LAND) {
    const tx = W * .07;
    return {
      align: 'left', tx, tw: W * .44, ks: H * .042, ky: H * .37, ts: H * .082, ty: H * .37 + H * .1,
      cs: H * .038, cy: H * .74, bx: tx, by: H * .12, bs: H * .04,
      px: W * .68, py: H * .5, ps: (H * .88) / (PH + 2 * BZ),
      endPx: W * .72, endScale: .9, endRot: -.04, endPy: H * .5,
      ex: tx, ey: H * .4, es: H * .11, sy: H * .56, ss: H * .062, ecy: H * .72,
    };
  }
  return {
    align: 'center', tx: W / 2, tw: W * .9, ks: W * .042, ky: H * .14, ts: W * .07, ty: H * .14 + W * .085,
    cs: W * .038, cy: H * .875, bx: W / 2, by: H * .095, bs: W * .04,
    px: W / 2, py: H * .24 + H * .58 / 2, ps: (H * .58) / (PH + 2 * BZ),
    endPx: W / 2, endScale: .86, endRot: -.03, endPy: H * .565,
    ex: W / 2, ey: H * .14, es: W * .1, sy: H * .215, ss: W * .066, ecy: H * .885,
  };
}


// ---------- 点按特写：点相机、拍小票、点「记下来」时镜头推近到手指按的地方，点完拉回 ----------
// [推近开始, 推到位, 开始拉回, 拉回完成, 对焦点（屏幕 pt）, 横屏倍数, 竖屏倍数]
const PUNCH = [
  [6.2, 6.58, 7.0, 7.42, [195, 720], 2.0, 1.7],     // 点相机按钮（6.75）
  [7.84, 8.06, 8.3, 8.62, [195, 650], 1.8, 1.55],   // 按快门（8.15）
  [12.8, 13.12, 13.5, 13.9, [195, 700], 2.0, 1.7],  // 点「记下来」（13.25）
];
function punchAt(t) {
  for (const [a, b, c, d, F, zl, zp] of PUNCH) {
    if (t <= a || t >= d) continue;
    const p = t < b ? eInOutCubic(inv(a, b, t)) : t < c ? 1 : 1 - eInOutCubic(inv(c, d, t));
    return { p, F, Z: LAND ? zl : zp };
  }
  return null;
}

scene({
  id: 'G-054',
  name: '记账 App 新功能演示',
  dur: TM.DUR,
  still: 11.0,
  fonts: ['400 40px "Noto Sans SC"', '500 40px "Noto Sans SC"', '700 40px "Noto Sans SC"', '900 40px "Noto Sans SC"', '400 40px "JetBrains Mono"', '700 40px "JetBrains Mono"'],
  text: ALLTXT,
  async init() {
    const D = JSON.parse(await loadText('demo_data.json'));
    const st = { D };
    st.receipt = makeReceipt(D);
    st.L = layout();
    return st;
  },
  draw(ctx, t, st) {
    const L = st.L;
    background(ctx, t);
    // 机位：每个分镜里手机都有轻微的推、转
    const zoom = keyAt([[0, 1.0], [2.3, 1.02], [2.6, 1.0], [8.4, 1.0], [8.9, 1.02], [12.8, 1.02], [13.3, 1.0]], t);
    const rot0 = keyAt([[0, -.018], [2.6, .0], [5.5, .014], [8.5, .0], [11.3, -.01], [13.5, .008], [TM.end, 0]], t);
    const ek = eInOutCubic(inv(TM.end, TM.end + .7, t));
    const px = lerp(L.px, L.endPx, ek), py = lerp(L.py, L.endPy, ek) + Math.sin(t * 1.3) * SHORT * .004;
    const ps = L.ps * zoom * lerp(1, L.endScale, ek);
    const rot = rot0 + lerp(0, L.endRot, ek) + Math.sin(t * .9) * .004;
    // 画面外：品牌、标题、步骤
    const fadeTop = 1 - clamp((t - TM.end) / .3);
    if (fadeTop > 0) {
      ctx.save(); ctx.globalAlpha = fadeTop;
      brandMark(ctx, L.bx, L.by, L.bs, L.align);
      ctx.restore();
    }
    headline(ctx, t, L);
    steps(ctx, t, L);
    const pk = punchAt(t);
    PUNCH_P = pk ? pk.p : 0;
    if (!pk || pk.p <= 0) {
      phone(ctx, px, py, ps, rot, g => screen(g, t, st));
    } else {
      // 对焦点从原位置移到目标位置 Q，同时放大；横屏手机左缘不越过 0.53W（不挡左边标题），竖屏只在标题和步骤之间的窗口里显示
      const { p, F, Z } = pk, cr = Math.cos(rot), sr = Math.sin(rot);
      const map = (cx, cy, sc, x, y) => { const dx = (x - PW / 2) * sc, dy = (y - PH / 2) * sc; return [cx + dx * cr - dy * sr, cy + dx * sr + dy * cr]; };
      const sZ = ps * Z, botPt = PH + BZ - F[1];
      const Q = LAND
        ? [W * .53 + (F[0] + BZ) * sZ, H * .9 - botPt * sZ]
        : [W / 2, H * .835 - botPt * sZ];
      const s2 = ps * lerp(1, Z, p);
      const f0 = map(px, py, ps, F[0], F[1]);
      const tg = [lerp(f0[0], Q[0], p), lerp(f0[1], Q[1], p)];
      const off = map(0, 0, s2, F[0], F[1]);
      const cx2 = tg[0] - off[0], cy2 = tg[1] - off[1];
      if (LAND) {
        phone(ctx, cx2, cy2, s2, rot, g => screen(g, t, st));
      } else {
        const lay = st.layer || (st.layer = mk(W, H)), g2 = lay.getContext('2d');
        g2.setTransform(1, 0, 0, 1, 0, 0); g2.globalCompositeOperation = 'source-over'; g2.clearRect(0, 0, W, H);
        phone(g2, cx2, cy2, s2, rot, g => screen(g, t, st));
        const k = clamp(p * 3), y0 = H * .215, y1 = H * .85, fd = H * .02;
        const gr = g2.createLinearGradient(0, 0, 0, H), a0 = `rgba(0,0,0,${1 - k})`;
        gr.addColorStop(0, a0); gr.addColorStop(y0 / H, a0); gr.addColorStop((y0 + fd) / H, '#000');
        gr.addColorStop((y1 - fd) / H, '#000'); gr.addColorStop(y1 / H, a0); gr.addColorStop(1, a0);
        g2.globalCompositeOperation = 'destination-in'; g2.fillStyle = gr; g2.fillRect(0, 0, W, H);
        g2.globalCompositeOperation = 'source-over';
        ctx.drawImage(lay, 0, 0);
      }
    }
    endCard(ctx, t, L);
  },
});
