// 空房间里有猫形虚线，猫说一句，一张真照片飞进来、背景化掉，正好填进虚线里；最后一圈留在「你家」门口，一直空着
// 素材：4 张 CC0 真实猫照片（只抠图，不重画）、2 张生成的空房间、语音合成、CC0 配乐音效，出处见 assets.json
// 内容类型：广告 / 带货 · 素材：照片 · 生图 · 语音合成
const U = SHORT / 1080, F = (w, s, f = 'Noto Sans SC') => `${w} ${Math.round(s * U)}px '${f}'`;
const T = { sofa: 3.62, sofaIn: 5.05, win: 7.34, winIn: 8.8, door: 10.95, doorIn: 12.2, frame: 14.45, frameIn: 14.85, all: 19.2, home: 21.35, end: 25.4 };
const CAP = [[.6, 3.6, '你家，是不是缺了点什么？'], [3.95, 7.3, '沙发上，缺一个陪你睡午觉的'], [7.66, 10.9, '窗台上，缺一个替你看风景的'], [11.3, 14.4, '门口，缺一个等你下班的'], [19.35, 21.35, '别的我都准备好了']];
const INK = '#4A2E1B', OR = '#E8792B', CR = '#FFF7E8';
// 场景单位：房间图宽 1600；o 是整张照片左上角放在哪，k 是照片一个像素合几个单位
const CAT = {
  back: { o: [92 - 1435 * .12, 786 - 1800 * .12], k: .12, W: 2400, H: 1800, foot: [92, 778, 50, 9] },
  sofa: { o: [727, 590], k: .066, W: 1800, H: 2400, foot: [789, 693, 56, 7] },
  sit: { o: [1235 - 840 * .055, 742 - 2400 * .055], k: .055, W: 1800, H: 2400, foot: [1240, 740, 32, 6] },
};
const BED = [92, 764];                                       // 窗台上浅口藤窝的圆心，猫坐在前后两层中间，照片没拍到的底边藏在里面
const FR = [871, 246, 152, 238];                             // 墙上画框的里面
const tidy = (a, b, p) => a.map((v, i) => lerp(v, b[i], p));

function trace(ctx, O, o, k, p = 1) {                        // 虚线轮廓，画到 p
  const n = Math.max(2, Math.ceil(O.pts.length * p)); ctx.beginPath();
  for (let i = 0; i < n; i++) ctx.lineTo(o[0] + O.pts[i][0] * k, o[1] + O.pts[i][1] * k);
  if (p >= 1) ctx.closePath();
}
function dashed(ctx, t, px, a, build, glow = .5, fill = 1) {           // px：屏幕上一个像素合几个单位
  if (a <= 0) return; ctx.save(); ctx.globalAlpha *= a; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; build();
  if (fill > 0) { ctx.fillStyle = `rgba(255,247,232,${(.16 + .08 * Math.sin(t * 4)) * fill})`; ctx.fill(); }
  ctx.setLineDash([20 * px, 17 * px]); ctx.lineDashOffset = -t * 26 * px;
  ctx.lineWidth = 13 * px; ctx.strokeStyle = `rgba(74,40,16,${glow})`; ctx.stroke(); ctx.lineWidth = 7 * px; ctx.strokeStyle = CR; ctx.stroke(); ctx.restore();
}
const soft = (ctx, x, y, rx, ry, a) => { ctx.save(); ctx.translate(x, y); ctx.scale(1, ry / rx); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx); g.addColorStop(0, `rgba(30,16,6,${a})`); g.addColorStop(.6, `rgba(30,16,6,${a * .55})`); g.addColorStop(1, 'rgba(30,16,6,0)'); ctx.fillStyle = g; ctx.fillRect(-rx, -rx, rx * 2, rx * 2); ctx.restore(); };

function drawCat(ctx, t, s, n, tin, px) {                    // 一只猫的位置：虚线 → 照片飞入 → 背景化掉只剩猫
  if (n === 'back') { soft(ctx, BED[0] + 4, BED[1] + 36, 74, 13, .55); ctx.drawImage(s.bedBack, BED[0] - 78, BED[1] - 26, 156, 72); }
  const C = CAT[n], O = s.O[n], w = C.W * C.k, h = C.H * C.k, land = tin + .5, melt = clamp((t - land - .22) / .45);
  if (t < land + .3) dashed(ctx, t, px, 1 - clamp((t - land) / .3), () => trace(ctx, O, C.o, C.k));
  if (t >= land) {
    soft(ctx, ...C.foot, .5 * melt);
    const br = 1 + .006 * Math.sin((t - land) * 2.4), base = C.o[1] + h * (n === 'sofa' ? .62 : 1);
    ctx.save(); ctx.translate(0, base); ctx.scale(1, br); ctx.translate(0, -base);
    if (n === 'sofa') { ctx.beginPath(); ctx.rect(C.o[0] + 5, C.o[1], w, h); ctx.clip(); }
    ctx.drawImage(s[n + 'Cut'], C.o[0], C.o[1], w, h); ctx.restore();
  }
  if (n === 'back') ctx.drawImage(s.bedFront, BED[0] - 78, BED[1] - 26, 156, 72);
  if (n === 'sofa') ctx.drawImage(s.throw, 603, 541, 215 * 1.13, 210 * 1.13);
  if (t >= tin && melt < 1) {                                // 原照片（白边相纸）对准虚线落下
    const p = eOutCubic(clamp((t - tin) / .5)), cx = C.o[0] + w / 2, cy = C.o[1] + h / 2, b = w * .035;
    ctx.save(); ctx.globalAlpha = (1 - melt) * clamp((t - tin) / .1); ctx.translate(cx + (1 - p) * w * .9, cy + (1 - p) * h * 1.1); ctx.rotate((1 - p) * .5); ctx.scale(1 + (1 - p) * .5, 1 + (1 - p) * .5);
    ctx.shadowColor = 'rgba(40,20,5,.45)'; ctx.shadowBlur = 26 * U; ctx.fillStyle = '#fff'; ctx.fillRect(-w / 2 - b, -h / 2 - b, w + 2 * b, h + 2 * b); ctx.shadowColor = 'transparent';
    ctx.drawImage(s[n], -w / 2, -h / 2, w, h); ctx.restore();
  }
}
function drawFrame(ctx, t, s, px) {                          // 墙上的画框：空着的虚线，再装进侧脸照片
  const [x, y, w, h] = FR; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#F4E3BF'); g.addColorStop(1, '#C9B48E'); ctx.fillStyle = g; ctx.fillRect(x, y, w, h);
  const p = eOutCubic(clamp((t - T.frameIn) / .5));
  if (p < 1) dashed(ctx, t, px, 1, () => { ctx.beginPath(); const a = w * .3, X = x + w / 2, Y = y + h * .52; ctx.moveTo(X - a, Y - a * .7); ctx.lineTo(X - a * .82, Y - a * 1.75); ctx.lineTo(X - a * .3, Y - a * 1.12); ctx.quadraticCurveTo(X, Y - a * 1.22, X + a * .3, Y - a * 1.12); ctx.lineTo(X + a * .82, Y - a * 1.75); ctx.lineTo(X + a, Y - a * .7); ctx.bezierCurveTo(X + a * 1.35, Y + a * .4, X + a * .6, Y + a, X, Y + a); ctx.bezierCurveTo(X - a * .6, Y + a, X - a * 1.35, Y + a * .4, X - a, Y - a * .7); ctx.closePath(); });
  if (p > 0) { const k = h / 1700; ctx.drawImage(s.side, x + w / 2 - 1080 * k, y - 480 * k + (1 - p) * h * 1.05, 1800 * k, 2400 * k); }
  const v = ctx.createLinearGradient(0, y, 0, y + 14); v.addColorStop(0, 'rgba(30,15,5,.45)'); v.addColorStop(1, 'rgba(30,15,5,0)'); ctx.fillStyle = v; ctx.fillRect(x, y, w, 14); ctx.restore();
}
function room(ctx, t, s, cam, R) {                           // 把房间的一块 cam = [x, y, 宽] 画进屏幕矩形 R
  const k = R[2] / cam[2]; ctx.save(); ctx.beginPath(); ctx.rect(...R); ctx.clip(); ctx.translate(R[0], R[1]); ctx.scale(k, k); ctx.translate(-cam[0], -cam[1]);
  ctx.imageSmoothingQuality = 'high'; ctx.drawImage(s.room, 0, 0, 1600, 1600 * s.room.naturalHeight / s.room.naturalWidth); const px = U / k * clamp(k / 3.2, .62, 1);
  drawFrame(ctx, t, s, px); drawCat(ctx, t, s, 'back', T.winIn, px); drawCat(ctx, t, s, 'sofa', T.sofaIn, px); drawCat(ctx, t, s, 'sit', T.doorIn, px); ctx.restore();
}
const shade = (ctx, y0, a) => { const g = ctx.createLinearGradient(0, y0, 0, H); g.addColorStop(0, 'rgba(24,12,4,0)'); g.addColorStop(1, `rgba(24,12,4,${a})`); ctx.fillStyle = g; ctx.fillRect(0, y0, W, H - y0); };
function say2(ctx, t, band) {
  const c = CAP.find(c => t >= c[0] && t < c[1]); if (!c) return;
  const a = Math.min(clamp((t - c[0]) / .15), clamp((c[1] - t) / .12)); ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center'; ctx.lineJoin = 'round';
  const sz = LAND ? 58 : 64, y = LAND ? H - 74 * U : band ? 752 * U : H - 300 * U; ctx.font = F(900, sz); ctx.strokeStyle = 'rgba(50,26,10,.85)'; ctx.lineWidth = 13 * U; const x = LAND && c[0] === 7.66 ? W * .62 : W / 2; ctx.strokeText(c[2], x, y); ctx.fillStyle = CR; ctx.fillText(c[2], x, y); ctx.restore();
}
function chip(ctx, txt, x, y, p, o = {}) {                   // 领养卡上的一条；(x, y) 是左边中点
  if (p <= 0) return 0; const sz = o.size || 54; ctx.save(); ctx.font = F(900, sz); const w = ctx.measureText(txt).width + sz * 1.1 * U, h = sz * 1.62 * U;
  ctx.translate(x + w / 2, y); ctx.scale(p, p); ctx.shadowColor = 'rgba(40,20,5,.35)'; ctx.shadowBlur = 18 * U; ctx.shadowOffsetY = 5 * U; ctx.fillStyle = o.bg || CR; rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.fillStyle = o.color || INK; ctx.textAlign = 'center'; ctx.fillText(txt, 0, sz * .36 * U); ctx.restore(); return w;
}
const pop = (t, t0) => t < t0 ? 0 : eOutBack(clamp((t - t0) / .3), 1.8);
function card(ctx, t) {
  const c = [['年糕', T.frameIn + .75, { size: LAND ? 118 : 120, bg: OR, color: '#fff' }], ['2 岁', 16.3, {}], ['亲人', 17.3, {}], ['会用猫砂', 17.95, {}]];
  if (LAND) { chip(ctx, c[0][0], 330 * U, 235 * U, pop(t, c[0][1]), c[0][2]); c.slice(1).forEach((q, i) => chip(ctx, q[0], 340 * U, (410 + i * 122) * U, pop(t, q[1]), { size: 66 })); }
  else { shade(ctx, H * .62, .55); chip(ctx, c[0][0], 90 * U, 1440 * U, pop(t, c[0][1]), c[0][2]); let x = 90 * U; ctx.font = F(900, 58); c.slice(1).forEach(q => { chip(ctx, q[0], x, 1620 * U, pop(t, q[1]), { size: 58 }); x += ctx.measureText(q[0]).width + 88 * U; }); }
}
function home(ctx, t, s) {                                   // 最后一圈：你家门口，空着
  const q = t - T.home, z = 1 + q * .012, vw = (LAND ? 900 : 340) / z, k = W / vw, cx = 455, cy = LAND ? 355 : 372; ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(k, k); ctx.translate(LAND ? -lerp(450, cx, .3) : -cx, -cy);
  ctx.drawImage(s.home, 0, 0, 900, 900 * s.home.naturalHeight / s.home.naturalWidth);
  const kk = .112; dashed(ctx, t, U / k * 1.15, 1, () => trace(ctx, s.O.sit, [455 - 860 * kk, 482 - 2400 * kk], kk, eInOutCubic(clamp((q - .1) / .9))), .55, clamp((q - 1) / .4)); ctx.restore();
  shade(ctx, H * .68, .75); const p = pop(t, 22.35); if (p > 0) {
    ctx.save(); ctx.textAlign = 'center'; ctx.translate(W / 2, LAND ? 955 * U : 1620 * U); ctx.scale(p, p); ctx.font = F(900, LAND ? 112 : 158); ctx.lineJoin = 'round'; ctx.lineWidth = 18 * U; ctx.strokeStyle = 'rgba(40,20,6,.8)'; ctx.strokeText('就差你家了', 0, 0); ctx.fillStyle = '#FFD98A'; ctx.fillText('就差你家了', 0, 0); ctx.restore();
    ctx.globalAlpha = clamp((t - 23.5) / .4); ctx.textAlign = 'center'; ctx.font = F(700, LAND ? 46 : 54); ctx.fillStyle = CR; ctx.fillText('年糕，2 岁，等你来接', W / 2, LAND ? 1030 * U : 1722 * U); ctx.globalAlpha = 1;
  }
  if (q < .35) { ctx.fillStyle = `rgba(20,10,4,${1 - q / .35})`; ctx.fillRect(0, 0, W, H); }
}
const L = { wide: [0, 60, 1600], wide2: [60, 92, 1490], sofa: [630, 528, 370], win: [0, 548, 470], door: [1062, 574, 362], frame: [640, 212, 520] };
const P = { sofa: [708, 470, 196], win: [0, 484, 226], door: [1140, 508, 194], frame: [842, 214, 210] };
const B = { win: [0, 536, 470], sofa: [600, 500, 430], door: [1010, 500, 430] };   // 竖版开头、结尾的三条
const bandR = i => { const g = 14 * U, h = (H - 2 * g) / 3; return [0, i * (h + g), W, h]; };

scene({
  id: 'G-065', name: '家里缺了个它', dur: T.end, still: 8.4,
  fonts: ["900 40px 'Noto Sans SC'", "700 40px 'Noto Sans SC'"],
  text: CAP.map(c => c[2]).join('') + '年糕2 岁亲人会用猫砂就差你家了等你来接，',
  async init() {
    const N = { room: 'room.jpg', home: 'home.jpg', sit: 'sit.jpg', side: 'side.jpg', sofa: 'sofa.jpg', back: 'back.jpg', sitCut: 'sit-cut.png', sofaCut: 'sofa-cut.png', backCut: 'back-cut.png', throw: 'throw.png', bedBack: 'bed-back.png', bedFront: 'bed-front.png' };
    const s = { O: JSON.parse(await loadText('outlines.json')) }; for (const k in N) s[k] = await loadImage(N[k]); return s;
  },
  draw(ctx, t, s) {
    ctx.fillStyle = CR; ctx.fillRect(0, 0, W, H); const full = [0, 0, W, H], e = eInOutCubic;
    if (t >= T.home) return home(ctx, t, s);
    if (LAND) {
      const go = (a, b, t0, d) => { const p = clamp((t - t0) / d), c = tidy(a, b, e(p)), up = Math.sin(Math.PI * p) * Math.min(300, Math.abs(a[0] - b[0]) * .35); return [clamp(c[0] - up / 2, 0, 1600), c[1] - up * .3, c[2] + up]; };
      const push = (c, t0) => { const z = 1 - .012 * Math.max(0, t - t0); return [c[0] + c[2] * (1 - z) / 2, c[1] + c[2] * .5625 * (1 - z) / 2, c[2] * z]; };
      let cam; if (t < T.sofa) cam = tidy(L.wide, L.wide2, smooth(0, T.sofa, t));
      else if (t < T.win) cam = go(L.wide2, push(L.sofa, T.sofa + .9), T.sofa, .95); else if (t < T.door) cam = go(L.sofa, push(L.win, T.win + .9), T.win, .95);
      else if (t < T.frame) cam = go(L.win, push(L.door, T.door + 1), T.door, 1.05); else if (t < T.all) cam = go(L.door, push(L.frame, T.frame + .8), T.frame, .75);
      else cam = go(L.frame, L.wide, T.all, .8);
      room(ctx, t, s, cam, full);
    } else {
      const slide = (a, b, t0) => { const p = eOutExpo(clamp((t - t0) / .55)); if (p < 1) room(ctx, t, s, a, [0, -p * H, W, H]); room(ctx, t, s, b, [0, (1 - p) * H, W, H]); };
      const push = (c, t0) => { const z = 1 - .012 * Math.max(0, t - t0); return [c[0] + c[2] * (1 - z) / 2, c[1] + c[2] * 16 / 9 * (1 - z) / 2, c[2] * z]; };
      const bands = () => ['win', 'sofa', 'door'].forEach((n, i) => { const z = 1 - .02 * Math.sin(t * .8 + i); room(ctx, t, s, [B[n][0], B[n][1], B[n][2] * z], bandR(i)); });
      if (t < T.sofa) bands();
      else if (t < T.win) { const p = e(clamp((t - T.sofa) / .7)); if (p < 1) bands(); room(ctx, t, s, tidy(B.sofa, push(P.sofa, T.sofa), p), tidy(bandR(1), full, p)); }
      else if (t < T.door) slide(P.sofa, push(P.win, T.win), T.win); else if (t < T.frame) slide(P.win, push(P.door, T.door), T.door);
      else if (t < T.all) slide(P.door, push(P.frame, T.frame), T.frame); else bands();
    }
    if (t > T.frame && t < T.all) card(ctx, t);
    if (LAND ? t < T.frame || t > T.all : t > T.sofa && t < T.frame) shade(ctx, H * (LAND ? .74 : .72), .5); say2(ctx, t, t < T.sofa || t > T.all);
  },
});
