// 四个分镜：台标被一拍一拍打坏 → 下一段节目的人像从旧画面的方块残影里一块块刷出来 → 信号断了，雪花、滚屏、蓝屏「无信号」
// → 重新连接，画面从大方块一级级变清楚，最后再抖一下。
// C-177 信号故障（Glitch）：先把一张干净的台标画面画进离屏画布，再在每个节拍重音上按该拍的种子做几道损坏：红绿蓝三通道分开错位、整条横向切片撕开、低分辨率方块拖着上一位置的残影、取一行像素向下拉成竖条纹；第 5 拍整屏冻结在上一拍的画面，强度按指数衰减卡在拍点上
// 风格提示词：用信号故障风格：画面在正常和损坏之间跳动，整条像素被横向错位撕开，红绿蓝通道各自偏移，压缩方块像马赛克一样拖着残影，像素按亮度被拉成竖向条纹，偶尔整屏冻结一帧再跳回，故障严格卡在节拍重音上，配数据噪音和断续的电流声。
// 题材：电影年代与屏幕科技 · 适合：电子音乐 MV、网络安全题材、科技发布转场
const HITS = [0, 1, 2, 3, 4, 5, 6, 7].map(b => ({ b, k: [1, .45, .8, .35, 1, .5, .9, .6][b] }));   // 每拍的故障强度（sound.py 同步）
scene({
  id: 'C-177', name: '信号故障（Glitch）', dur: 9.75, still: 4 * BEAT + .04,
  fonts: ["900 40px 'Noto Sans SC'", "700 20px 'JetBrains Mono'"],
  text: '信号源已接入正在传输无请检查重新连上了夜间档案',
  init() { return { A: mk(W, H), C: mk(W, H), ch: [mk(W, H), mk(W, H), mk(W, H)], P: mk(Math.ceil(W / 24), Math.ceil(H / 24)), O: mk(W, H), N: mk(Math.ceil(W / 6), Math.ceil(H / 6)), Q: mk(2, 2) }; },
  content(g, t, s) {                                                     // 这一刻该播什么
    if (t < K1) return this.base(g, t);
    if (t < K2) { portrait(g, t - K1); return mosh(g, t - K1, s, this); }
    if (t < K3) return lost(g, t - K2, s);
    back(g, t - K3); refine(g, t - K3, s);
  },
  base(g, t) {                                                           // 干净的画面：台标、彩条、转动的圆环
    const u = SHORT / 1080;
    g.fillStyle = '#0b0b14'; g.fillRect(0, 0, W, H);
    const bars = ['#e8e8e8', '#e8d23a', '#3ad0d8', '#3ad85a', '#d83ac8', '#d83a3a', '#3a4ad8'];
    const bh = H * (LAND ? .1 : .07);
    bars.forEach((c, i) => { g.fillStyle = c; g.fillRect(i * W / 7, H - bh, W / 7 + 1, bh); });
    const cx = LAND ? W * .68 : W / 2, cy = LAND ? H * .45 : H * .33, r = SHORT * .26;
    g.lineWidth = 10 * u; g.strokeStyle = '#ff3d5a';
    for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(cx, cy, r, t * 1.2 + k * TAU / 6, t * 1.2 + k * TAU / 6 + .7); g.stroke(); }
    g.lineWidth = 3 * u; g.strokeStyle = '#3ad0d8'; g.beginPath(); g.arc(cx, cy, r * .78, -t * 2, -t * 2 + 4.5); g.stroke();
    g.fillStyle = '#f2f2f2'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = `900 ${Math.round(r * .62)}px 'Noto Sans SC'`; g.fillText('信号', cx, cy);
    const tx = LAND ? W * .08 : W * .08, ty = LAND ? H * .3 : H * .66;
    g.textAlign = 'left'; g.font = `700 ${Math.round(30 * u)}px 'JetBrains Mono'`; g.fillStyle = '#3ad0d8';
    g.fillText(`CH-07  ${String(Math.floor(t * 30)).padStart(4, '0')}`, tx, ty);
    g.font = `900 ${Math.round(64 * u)}px 'Noto Sans SC'`; g.fillStyle = '#f2f2f2';
    g.fillText('信号源已接入', tx, ty + 90 * u); g.fillText('正在传输', tx, ty + 175 * u);
    g.fillStyle = '#ff3d5a'; g.fillRect(tx, ty + 230 * u, 260 * u * (.3 + .7 * ((t * .9) % 1)), 8 * u);
  },
  draw(ctx, t, s, f) {
    // 当前拍和故障强度：拍点上猛地出现，约 0.1 秒衰减
    const b = Math.floor(t / BEAT), tb = t - b * BEAT, hit = HITS[b % 8];
    const e = (t > 9.0 ? (b === 25 ? 1 : .12) : t > K3 ? .55 : t > K2 ? .7 : 1) * hit.k * Math.exp(-tb / .16) + .1 * Math.pow(hash1(f * 3), 3);
    const frozen = b === 5 && tb < BEAT * .8;
    const A = s.A.getContext('2d');
    this.content(A, frozen ? 5 * BEAT - .02 : t, s);
    const R = mulberry32(b * 101 + (tb > .12 ? 7 : 0) + (frozen ? Math.floor(tb * 15) : 0)), u = SHORT / 1080;
    // 1) 通道分离
    const C = s.C.getContext('2d'), d = e * 34 * u;
    if (e > .08) {
      C.globalCompositeOperation = 'source-over'; C.fillStyle = '#000'; C.fillRect(0, 0, W, H);
      ['#ff0000', '#00ff00', '#0000ff'].forEach((col, i) => {
        const g = s.ch[i].getContext('2d');
        g.globalCompositeOperation = 'source-over'; g.drawImage(s.A, 0, 0);
        g.globalCompositeOperation = 'multiply'; g.fillStyle = col; g.fillRect(0, 0, W, H);
        C.globalCompositeOperation = 'lighter'; C.drawImage(s.ch[i], [d, 0, -d][i], [0, d * .3, -d * .2][i]);
      });
      C.globalCompositeOperation = 'source-over';
    } else { C.globalCompositeOperation = 'source-over'; C.drawImage(s.A, 0, 0); }
    ctx.drawImage(s.C, 0, 0);
    if (e > .15) {
      // 2) 横向切片撕开
      for (let k = 0; k < Math.floor(e * 16); k++) {
        const y = R() * H, h = (.005 + R() * .07) * H, dx = (R() - .5) * e * W * .35;
        ctx.drawImage(s.C, 0, y, W, h, dx, y, W, h);
      }
      // 3) 压缩方块：低分辨率的块，取自偏移的位置（残影）
      const P = s.P.getContext('2d'); P.imageSmoothingEnabled = true; P.drawImage(s.C, 0, 0, s.P.width, s.P.height);
      ctx.imageSmoothingEnabled = false;
      for (let k = 0; k < Math.floor(e * 22); k++) {
        const bw = (2 + Math.floor(R() * 8)) * 24, bh = (1 + Math.floor(R() * 4)) * 24, x = Math.floor(R() * W / 24) * 24, y = Math.floor(R() * H / 24) * 24;
        const lag = (R() - .5) * 8 * 24;
        ctx.drawImage(s.P, (x + lag) / 24, y / 24, bw / 24, bh / 24, x, y, bw, bh);
      }
      ctx.imageSmoothingEnabled = true;
      // 4) 像素拉成竖条纹：取一行像素向下拉长
      for (let k = 0; k < Math.floor(e * 10); k++) {
        const x = R() * W, w = (10 + R() * 140) * u, y = R() * H * .8, len = (.1 + R() * .5) * H;
        ctx.drawImage(s.C, x, y, w, 1, x, y, w, len);
      }
    }
    // 扫描线和细雪花
    ctx.fillStyle = 'rgba(0,0,0,.18)'; for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);
    if (e > .3) for (let k = 0; k < 6; k++) { ctx.fillStyle = `rgba(255,255,255,${.15 + .3 * R()})`; ctx.fillRect(0, R() * H, W, (1 + R() * 3) * u); }
    if (frozen) { ctx.fillStyle = '#ff3d5a'; ctx.font = `700 ${Math.round(28 * u)}px 'JetBrains Mono'`; ctx.textAlign = 'right'; ctx.fillText('|| FREEZE', W - 40 * u, 60 * u); }
    vignette(ctx, .5, .45);
  }
});
const K1 = 3, K2 = 5.625, K3 = 7.5;
// ② 人像：侧光、大色块，眼睛会眨，慢慢转头
function portrait(g, t) {
  const u = SHORT / 1080, cx = LAND ? W * .62 : W / 2, cy = LAND ? H * .52 : H * .47, z = (LAND ? 1.12 : 1.3) * u, yaw = Math.sin(t * 1.1) * 26;
  const bg = g.createLinearGradient(0, 0, W, H); bg.addColorStop(0, '#120a3a'); bg.addColorStop(.55, '#5b1a6e'); bg.addColorStop(1, '#e8487a'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  for (let k = 0; k < 9; k++) { g.fillStyle = `rgba(255,190,120,${.07 + .05 * (k % 3)})`; const x = ((k * 260 + t * 90) % (W + 300)) - 200; g.fillRect(x, 0, 60 + k * 13, H); }
  g.save(); g.translate(cx, cy); g.scale(z, z); g.lineCap = 'round';
  const lg = (x0, x1, a, b, c) => { const q = g.createLinearGradient(x0, 0, x1, 0); q.addColorStop(0, a); q.addColorStop(.52, b); q.addColorStop(1, c); return q; };
  g.fillStyle = '#1a1030'; g.beginPath(); g.moveTo(-430, 900); g.bezierCurveTo(-400, 480, -220, 420, -90, 390); g.lineTo(110, 390); g.bezierCurveTo(260, 430, 420, 480, 440, 900); g.fill(); g.strokeStyle = '#3ad0d8'; g.lineWidth = 10; g.beginPath(); g.moveTo(-405, 700); g.bezierCurveTo(-370, 480, -220, 430, -100, 396); g.stroke();
  g.fillStyle = lg(-100, 120, '#f0a888', '#b85d62', '#4a1f4e'); g.beginPath(); g.moveTo(-88, 200); g.lineTo(-96, 400); g.quadraticCurveTo(0, 500, 112, 400); g.lineTo(100, 200); g.fill();
  g.fillStyle = '#17102b'; g.beginPath(); g.moveTo(-236, 60); g.bezierCurveTo(-290, -330, 250, -360, 246, 20); g.bezierCurveTo(262, 180, 210, 250, 190, 270); g.lineTo(-180, 260); g.bezierCurveTo(-230, 200, -236, 120, -236, 60); g.fill();
  g.fillStyle = lg(-190, 190, '#ffd0a8', '#e58a78', '#5e2658'); g.beginPath(); g.moveTo(-186, -60); g.bezierCurveTo(-196, 110, -150, 230, -52, 296); g.bezierCurveTo(-12, 318, 26, 316, 62, 292); g.bezierCurveTo(156, 224, 192, 110, 186, -60); g.bezierCurveTo(120, -160, -120, -170, -186, -60); g.fill();
  g.fillStyle = '#17102b'; g.beginPath(); g.moveTo(-204, 10); g.bezierCurveTo(-216, -170, -90, -230, 20, -222); g.bezierCurveTo(140, -226, 214, -150, 206, 20); g.bezierCurveTo(170, -80, 110, -110, 60 + yaw, -128); g.bezierCurveTo(-20, -60, -140, -70, -204, 10); g.fill();
  const bl = (t > .9 && t < 1.05) || (t > 1.9 && t < 2.02); [-82, 86].forEach((x, i) => { const X = x + yaw; g.fillStyle = '#fff4ea'; g.beginPath(); g.ellipse(X, 20, 42, bl ? 4 : 20, 0, 0, TAU); g.fill(); if (!bl) { g.fillStyle = '#3ad0d8'; g.beginPath(); g.arc(X + yaw * .3, 18, 19, 0, TAU); g.fill(); g.fillStyle = '#0b0b14'; g.beginPath(); g.arc(X + yaw * .3, 18, 9, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(X + yaw * .3 - 7, 10, 5, 0, TAU); g.fill(); } g.strokeStyle = '#17102b'; g.lineWidth = 9; g.beginPath(); g.moveTo(X - 46, bl ? 24 : 16); g.quadraticCurveTo(X, bl ? 28 : -14, X + 46, bl ? 24 : 12); g.stroke(); g.lineWidth = 12; g.beginPath(); g.moveTo(X - 48, -40 + i * 4); g.quadraticCurveTo(X, -64, X + 48, -44 - i * 4); g.stroke(); });
  g.fillStyle = 'rgba(70,20,70,.4)'; g.beginPath(); g.moveTo(8 + yaw * 1.3, 0); g.lineTo(48 + yaw * 1.4, 122); g.lineTo(4 + yaw * 1.3, 138); g.closePath(); g.fill(); g.fillStyle = '#b3274f'; g.beginPath(); g.moveTo(-58 + yaw, 200); g.quadraticCurveTo(-18 + yaw, 180, 4 + yaw, 190); g.quadraticCurveTo(28 + yaw, 180, 68 + yaw, 200); g.quadraticCurveTo(6 + yaw, 250, -58 + yaw, 200); g.fill(); g.strokeStyle = '#5a1034'; g.lineWidth = 5; g.beginPath(); g.moveTo(-52 + yaw, 201); g.quadraticCurveTo(6 + yaw, 212, 62 + yaw, 201); g.stroke();
  g.strokeStyle = '#ffb060'; g.lineWidth = 7; g.beginPath(); g.arc(-196, 120, 30, 0, TAU); g.stroke(); g.restore();
  // 角标和字幕条
  const tx = W * .08, ty = LAND ? H * .36 : H * .8; g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillStyle = '#ff3d5a'; g.fillRect(tx, ty - 60 * u, 12 * u, 250 * u); g.fillStyle = '#fff'; g.font = `900 ${Math.round(110 * u)}px 'Noto Sans SC'`; g.fillText('夜间', tx + 40 * u, ty); g.fillText('档案', tx + 40 * u, ty + 125 * u);
  g.font = `700 ${Math.round(32 * u)}px 'JetBrains Mono'`; g.fillStyle = '#ffd36b'; g.fillText(`REC ${String(Math.floor(t * 30)).padStart(4, '0')}`, tx, LAND ? H * .12 : H * .07);
}
// 压缩残影：没刷新的方块还是上一段台标的像素，被新画面的运动带着走，留下拖痕
function mosh(g, t, s, self) {
  if (t > 1.5) return; const O = s.O.getContext('2d'); self.base(O, K1 - .03); const c = LAND ? 60 : 72, cx = LAND ? W * .62 : W / 2, cy = H * .5;
  for (let y = 0; y < H; y += c) for (let x = 0; x < W; x += c) { const q = hash2(x / c + 3, y / c + 9), d = Math.hypot(x - cx, y - cy) / LONG, T = .12 + q * .75 + Math.max(0, .5 - d) * .55; if (t > T) continue; const an = Math.atan2(y - cy, x - cx) + Math.sin(y * .006 + t * 2) * .8, v = Math.min(t, T) * 420 * (.35 + vnoise(x * .004, y * .004)), dx = Math.cos(an) * v, dy = Math.sin(an) * v * .6 + t * 60; g.drawImage(s.O, clamp(x - dx, 0, W - c), clamp(y - dy, 0, H - c), c, c, x, y, c + 1, c + 1); }
}
// ③ 断线：雪花 → 滚屏 → 蓝屏
function lost(g, t, s) {
  const u = SHORT / 1080, f = Math.floor(t * 30 + .5);
  if (t < .5) { const n = s.N, q = n.getContext('2d'), im = q.createImageData(n.width, n.height), R = mulberry32(f * 31 + 7); for (let y = 0; y < n.height; y++) { const band = .55 + .45 * Math.sin(y * .05 - t * 22); for (let x = 0; x < n.width; x++) { const v = R() * 235 * band, o = (y * n.width + x) * 4; im.data[o] = v; im.data[o + 1] = v; im.data[o + 2] = v * 1.08; im.data[o + 3] = 255; } } q.putImageData(im, 0, 0); g.imageSmoothingEnabled = false; g.drawImage(n, 0, 0, W, H); g.imageSmoothingEnabled = true; return; }
  const lt = t - .5, roll = lt < .55 ? (1 - eOutCubic(inv(0, .55, lt))) * H * 2.2 : 0, dy = roll % H;
  for (const o of [dy, dy - H]) { if (o >= H || o <= -H) continue; g.save(); g.translate(0, o); g.fillStyle = '#1226c8'; g.fillRect(0, 0, W, H); g.fillStyle = '#0a1580'; g.fillRect(0, H - 26 * u, W, 26 * u); g.textAlign = 'center'; g.textBaseline = 'middle'; const B = LAND ? [W / 2, H * .46] : [W / 2, H * .42]; g.fillStyle = '#fff'; g.font = `900 ${Math.round((LAND ? 230 : 270) * u)}px 'Noto Sans SC'`; g.fillText('无信号', ...B); g.font = `700 ${Math.round((LAND ? 44 : 46) * u)}px 'JetBrains Mono'`; g.fillStyle = '#a9c0ff'; g.fillText('NO SIGNAL · CH-07', B[0], B[1] + 190 * u); g.textAlign = 'left'; g.fillText('AV1', W * .08, H * .09); g.textAlign = 'center'; if (Math.floor(lt * 5) % 2 === 0) { g.fillStyle = '#fff'; g.font = `900 ${Math.round(52 * u)}px 'Noto Sans SC'`; g.fillText('请重新连接信号源', W / 2, H * .82); } g.restore(); }
}
// ④ 重新连上：先是大方块，逐拍变清楚
function back(g, t) {
  const u = SHORT / 1080, cx = W / 2, cy = LAND ? H * .44 : H * .4, r = SHORT * (LAND ? .34 : .38), ok = eOutBack(inv(.95, 1.25, t), 1.8);
  const bg = g.createRadialGradient(cx, cy, 20, cx, cy, LONG * .7); bg.addColorStop(0, '#123a4a'); bg.addColorStop(1, '#07080f'); g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const bars = ['#e8e8e8', '#e8d23a', '#3ad0d8', '#3ad85a', '#d83ac8', '#d83a3a', '#3a4ad8']; bars.forEach((c, i) => { g.fillStyle = c; if (LAND) { g.fillRect(0, i * H / 7, W * .055, H / 7 + 1); g.fillRect(W * .945, (6 - i) * H / 7, W * .055 + 1, H / 7 + 1); } else { g.fillRect(i * W / 7, 0, W / 7 + 1, H * .05); g.fillRect((6 - i) * W / 7, H * .95, W / 7 + 1, H * .05 + 1); } });
  g.lineCap = 'butt'; for (let k = 0; k < 4; k++) { const e = eOutCubic(inv(k * .22, k * .22 + .3, t)); g.strokeStyle = ['#ff3d5a', '#e8d23a', '#3ad85a', '#3ad0d8'][k]; g.lineWidth = 34 * u; g.globalAlpha = .25; g.beginPath(); g.arc(cx, cy + r * .5, r * (.28 + k * .27), -Math.PI * .82, -Math.PI * .18); g.stroke(); g.globalAlpha = 1; if (e > 0) { g.beginPath(); g.arc(cx, cy + r * .5, r * (.28 + k * .27), -Math.PI * .82, -Math.PI * .82 + Math.PI * .64 * e); g.stroke(); } }
  g.fillStyle = '#fff'; g.beginPath(); g.arc(cx, cy + r * .5, 30 * u * (1 + .2 * Math.sin(t * 9)), 0, TAU); g.fill();
  g.textAlign = 'center'; g.textBaseline = 'middle'; if (ok > 0) { g.save(); g.translate(cx, LAND ? H * .81 : H * .68); g.scale(ok, ok); g.font = `900 ${Math.round((LAND ? 170 : 168) * u)}px 'Noto Sans SC'`; g.fillText('重新连上了', 0, 0); g.restore(); }
  g.font = `700 ${Math.round(36 * u)}px 'JetBrains Mono'`; g.fillStyle = '#3ad0d8'; g.fillText(`BITRATE ${String(Math.floor(lerp(64, 8000, eInOutCubic(inv(0, 1.2, t))))).padStart(4, '0')} kbps`, cx, LAND ? H * .945 : H * .77);
}
function refine(g, t, s) {
  const st = [96, 60, 36, 20, 10][Math.floor(t / (BEAT / 2))]; if (!st) return; const q = s.Q; q.width = Math.ceil(W / st); q.height = Math.ceil(H / st); const c = q.getContext('2d'); c.imageSmoothingQuality = 'high'; c.drawImage(s.A, 0, 0, W, H, 0, 0, W / st, H / st); g.imageSmoothingEnabled = false; g.drawImage(q, 0, 0, W / st, H / st, 0, 0, W, H); g.imageSmoothingEnabled = true;
}
