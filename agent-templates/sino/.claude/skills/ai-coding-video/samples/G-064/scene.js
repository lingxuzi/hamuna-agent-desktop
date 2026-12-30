// 真实照片做首帧生成两段猫的视频，代码按解说时间剪成一场体育转播：跟拍运镜、计时器、慢放角度线、评委亮分、领奖彩纸全部逐帧画
const T = { eye: 2.2, eye2: 2.85, gun: 3.65, land: 4.45, replay: 5.3, judge: 6.85, wait: 8.8, champ: 10.8, silver: 12.12, end: 14.7 };
const OR = '#F2842B', CR = '#FFF6E6', NV = '#0E1B3A', GOLD = '#FFC93C';
const U = SHORT / 1080, F = (w, s, f = 'Noto Sans SC') => `${w} ${Math.round(s * U)}px '${f}'`;
const pop = (t, t0, d = .28) => t < t0 ? 0 : eOutBack(clamp((t - t0) / d), 2.2);

// 斜切色条 + 字：x、y 是中心；p 是弹出进度
function tag(ctx, txt, x, y, size, p, o = {}) {
  if (p <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(p, p); ctx.rotate(o.rot || 0);
  ctx.font = F(900, size, o.font); ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
  const w = ctx.measureText(txt).width, h = size * U * 1.36, k = h * .2, pad = size * U * .42;
  ctx.fillStyle = o.bg || OR; ctx.beginPath();
  ctx.moveTo(-w / 2 - pad + k, -h / 2); ctx.lineTo(w / 2 + pad + k, -h / 2); ctx.lineTo(w / 2 + pad - k, h / 2); ctx.lineTo(-w / 2 - pad - k, h / 2); ctx.fill();
  ctx.fillStyle = o.color || '#fff'; ctx.fillText(txt, 0, size * U * .365); ctx.restore();
}
// 描边大字
function big(ctx, txt, x, y, size, p, o = {}) {
  if (p <= 0) return;
  ctx.save(); ctx.translate(x, y); ctx.scale(p, p); ctx.rotate(o.rot || 0);
  ctx.font = F(o.w || 900, size, o.font); ctx.textAlign = o.align || 'center'; ctx.lineJoin = 'round';
  ctx.lineWidth = size * U * .16; ctx.strokeStyle = o.stroke || NV; ctx.strokeText(txt, 0, size * U * .365);
  ctx.fillStyle = o.color || '#fff'; ctx.fillText(txt, 0, size * U * .365); ctx.restore();
}
// 按素材像素取景：(cx, cy) 对准目标框中心，scale 是放大倍数
function shot(ctx, src, cx, cy, sc, x = 0, y = 0, w = W, h = H, rot = 0) {
  const [sw, sh] = srcSize(src);
  ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
  ctx.translate(x + w / 2, y + h / 2); ctx.rotate(rot); ctx.scale(sc, sc); ctx.drawImage(src, -cx, -cy, sw, sh); ctx.restore();
}
const shake = (t, t0, a, d = .4) => { const k = t < t0 ? 0 : a * U * (1 - clamp((t - t0) / d)) ** 2; return [Math.sin(t * 97) * k, Math.cos(t * 83) * k]; };

// 赛场镜头：竖屏倒下时镜头拉远跟过去，上方露出来的是接着画的夜空
function arena(ctx, v, t, fall, push) {
  let sc, cx, top;
  if (LAND) { sc = W / 1112 * (1 + push); cx = lerp(556, 556, fall); top = Math.max(-190 * sc, H - 834 * sc); }
  else { sc = lerp(H / 834 * (1 + push), 1.56, fall); cx = lerp(548, 366, fall); top = H - 834 * sc; }
  let left = W / 2 - cx * sc; left = clamp(left, W - 1112 * sc, 0); top = Math.min(top, LAND ? 0 : 1e9);
  if (top > 0) {
    const g = ctx.createLinearGradient(0, 0, 0, top + 60); g.addColorStop(0, '#0B1A3C'); g.addColorStop(1, '#2A4B72');
    ctx.fillStyle = g; ctx.fillRect(0, 0, W, top + 200 * U);
    const L = mk(W, Math.ceil(834 * sc)), c = L.getContext('2d'); c.drawImage(v.el, left, 0, 1112 * sc, 834 * sc);
    const m = c.createLinearGradient(0, 0, 0, 150 * U); m.addColorStop(0, 'rgba(0,0,0,0)'); m.addColorStop(1, '#000');
    c.globalCompositeOperation = 'destination-in'; c.fillStyle = m; c.fillRect(0, 0, W, L.height); ctx.drawImage(L, 0, top);
  } else ctx.drawImage(v.el, left, top, 1112 * sc, 834 * sc);
  return p => [left + p[0] * sc, top + p[1] * sc];
}
function clock(ctx, x, y, sec, done, t) {
  const w = 430 * U, h = 170 * U;
  ctx.save(); ctx.translate(x, y); const k = done ? 1 + .12 * Math.exp(-(t - T.land) * 7) : 1; ctx.scale(k, k);
  ctx.fillStyle = done ? OR : 'rgba(8,16,38,.88)'; rr(ctx, -w / 2, -h / 2, w, h, 20 * U); ctx.fill();
  ctx.font = F(400, 150, 'Bebas Neue'); ctx.fillStyle = '#fff'; ctx.textAlign = 'right'; ctx.fillText(sec.toFixed(2), 88 * U, 52 * U);
  ctx.font = F(900, 60); ctx.textAlign = 'left'; ctx.fillText('秒', 112 * U, 48 * U); ctx.restore();
}
// 猫爪举着分数牌，(x, y) 是牌子底下握柄处
function paddle(ctx, x, y, p, t, i, s = 1) {
  if (p <= 0) return;
  ctx.save(); ctx.translate(x, y + (1 - p) * 420 * U * s); ctx.scale(s, s); ctx.rotate(Math.sin(t * 5 + i * 2) * .05);
  ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 24 * U; ctx.shadowOffsetY = 8 * U;
  ctx.fillStyle = '#B57A45'; ctx.fillRect(-13 * U, -170 * U, 26 * U, 260 * U);
  ctx.fillStyle = CR; rr(ctx, -118 * U, -360 * U, 236 * U, 210 * U, 30 * U); ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.lineWidth = 11 * U; ctx.strokeStyle = OR; rr(ctx, -106 * U, -348 * U, 212 * U, 186 * U, 22 * U); ctx.stroke();
  ctx.fillStyle = NV; ctx.font = F(400, 178, 'Bebas Neue'); ctx.textAlign = 'center'; ctx.fillText('10', 0, -193 * U);
  // 白爪子：胳膊、圆掌、三道趾缝
  ctx.fillStyle = '#FBF7F2'; ctx.strokeStyle = '#BFB2A6'; ctx.lineWidth = 6 * U; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-56 * U, 260 * U); ctx.lineTo(-50 * U, 10 * U); ctx.bezierCurveTo(-112 * U, -20 * U, -92 * U, -118 * U, -44 * U, -108 * U);
  ctx.bezierCurveTo(-26 * U, -134 * U, 26 * U, -134 * U, 44 * U, -108 * U); ctx.bezierCurveTo(92 * U, -118 * U, 112 * U, -20 * U, 50 * U, 10 * U); ctx.lineTo(56 * U, 260 * U); ctx.closePath(); ctx.fill(); ctx.stroke();
  ctx.beginPath(); for (const k of [-40, 0, 40]) { ctx.moveTo(k * U, (k ? -104 : -122) * U); ctx.lineTo(k * .92 * U, -58 * U); } ctx.stroke();
  ctx.restore();
}
function medal(ctx, x, y, r, t) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 3.2) * .11 * Math.exp(-Math.max(0, t - T.champ - .4) * .35));
  for (const s of [-1, 1]) { ctx.fillStyle = s < 0 ? '#D9441E' : OR; ctx.beginPath(); ctx.moveTo(s * r * .15, r * -.8); ctx.lineTo(s * r * .75, -H); ctx.lineTo(s * r * 1.35, -H); ctx.lineTo(s * r * .62, r * -.6); ctx.fill(); }
  ctx.translate(0, r * .1); const g = ctx.createLinearGradient(-r, -r, r, r); g.addColorStop(0, '#FFE9A0'); g.addColorStop(.5, '#F6B72B'); g.addColorStop(1, '#C97F0E');
  ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 30 * U; ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.lineWidth = r * .07; ctx.strokeStyle = '#FFF0B8'; ctx.beginPath(); ctx.arc(0, 0, r * .82, 0, TAU); ctx.stroke();
  ctx.fillStyle = '#8A4B05'; ctx.font = `400 ${Math.round(r * 1.4)}px 'Bebas Neue'`; ctx.textAlign = 'center'; ctx.fillText('1', 0, r * .47); ctx.restore();
}
function confetti(ctx, t, t0, n = 110) {
  if (t < t0) return; const q = t - t0, C = [OR, GOLD, '#fff', '#39B7A5', '#E8503A'];
  for (let i = 0; i < n; i++) {
    const x = hash1(i) * W + Math.sin(q * 2 + i) * 30 * U, y = -80 * U + (q * (260 + 330 * hash1(i + 500)) - hash1(i + 900) * 700) * U * (LAND ? 1 : 1.5);
    if (y < -60 * U || y > H + 40) continue;
    ctx.save(); ctx.translate(x, y); ctx.rotate(q * 3 + i); ctx.scale(1, Math.cos(q * 7 + i * 1.7)); ctx.fillStyle = C[i % 5]; ctx.fillRect(-13 * U, -8 * U, 26 * U, 16 * U); ctx.restore();
  }
}

scene({
  id: 'G-064', name: '宠物搞笑短片', dur: T.end, still: 4.95,
  fonts: ["900 40px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "400 40px 'Bebas Neue'"],
  text: '总决赛三号选手年糕各就位预备砰躺下了慢动作回放新纪录秒三位评委全给分等等怎么也是它没看冠军亚正着手机的你第名0123456789°.，！？·',
  async init() {
    const [flop, champ, sit, side, back] = [await loadVideo('flop.mp4'), await loadVideo('champ.mp4'), await loadImage('sit.jpg'), await loadImage('side.jpg'), await loadImage('back.jpg')];
    return { flop, champ, sit, side, back };
  },
  async draw(ctx, t, s) {
    ctx.fillStyle = NV; ctx.fillRect(0, 0, W, H); ctx.textBaseline = 'alphabetic';
    if (t < T.eye) {                                         // 1 入场
      await s.flop.at(t * .42);
      arena(ctx, s.flop, t, 0, LAND ? .02 * (t / T.eye) : .02 + .04 * (t / T.eye));
      const p1 = pop(t, .02, .2), p2 = pop(t, .72);
      if (LAND) { big(ctx, '总决赛', 370 * U, 330 * U, 168, p1, { rot: -.04 }); tag(ctx, '3 号选手', 1540 * U, 270 * U, 62, p2, { bg: NV }); big(ctx, '年糕', 1540 * U, 425 * U, 190, pop(t, 1.53), { color: GOLD }); }
      else { big(ctx, '总决赛', W / 2, 225 * U, 180, p1, { rot: -.03 }); tag(ctx, '3 号选手', 330 * U, 405 * U, 62, p2, { bg: NV }); big(ctx, '年糕', 735 * U, 405 * U, 150, pop(t, 1.53), { color: GOLD }); }
    } else if (t < T.gun) {                                  // 2 眼神特写：上下两条对撞
      const h = H / 2, a = eOutExpo(clamp((t - T.eye) / .3)), b = eOutExpo(clamp((t - T.eye2) / .3)), q = t - T.eye;
      const beat = .02 * Math.exp(-((q % .5) * 9)), only = 1 - b;
      const h1 = lerp(H, h, b), z = LAND ? 1.75 : 1.62;
      ctx.save(); ctx.translate((a - 1) * W, 0); shot(ctx, s.sit, LAND ? 850 : 850, lerp(LAND ? 700 : 760, 672, b), z * (1 + q * .06 + beat), 0, 0, W, h1); ctx.restore();
      if (b > 0) { ctx.save(); ctx.translate((1 - b) * W, 0); shot(ctx, s.side, LAND ? 1170 : 1375, LAND ? 1345 : 1370, (LAND ? 1.6 : 1.35) * (1 + (t - T.eye2) * .08 + beat), 0, h, W, H - h); ctx.fillStyle = CR; ctx.fillRect(0, h - 6 * U, W, 12 * U); ctx.restore(); }
      vignette(ctx, .55, .4);
      const o1 = [LAND ? 270 * U : W * .27, LAND ? lerp(900, 420, b) * U : lerp(1600, 830, b) * U];
      big(ctx, '各就位', o1[0], o1[1], LAND ? 120 : 130, pop(t, T.eye + .08, .2));
      big(ctx, '预备', LAND ? W - 250 * U : W * .77, LAND ? 950 * U : 1660 * U, LAND ? 140 : 150, pop(t, T.eye2 + .08, .2), { color: GOLD });
    } else if (t < T.replay) {                               // 3 发令枪 → 直接躺下
      const [sx, sy] = shake(t, T.gun, 16, .25), [lx, ly] = shake(t, T.land, 34);
      await s.flop.at(1.07 + (t - T.gun));
      const kz = 1 + .05 * clamp((Math.abs(sx + lx) + Math.abs(sy + ly)) / (20 * U)); ctx.save(); ctx.translate(W / 2 + sx + lx, H / 2 + sy + ly); ctx.scale(kz, kz); ctx.translate(-W / 2, -H / 2);   // 震动时略放大，边缘不露底
     
      arena(ctx, s.flop, t, smooth(T.gun + .45, T.land + .12, t), .02); ctx.restore();
      clock(ctx, LAND ? 1610 * U : W / 2, LAND ? 185 * U : 290 * U, Math.min(t - T.gun, .8), t >= T.land, t);
      const k = clamp((t - T.gun) / .5);
      if (k < 1) big(ctx, '砰！', LAND ? 330 * U : 250 * U, LAND ? 330 * U : 560 * U, LAND ? 230 : 210, pop(t, T.gun, .12) * (1 - eInCubic(clamp((k - .7) / .3))), { color: GOLD, rot: -.12 });
      big(ctx, '躺下了！', LAND ? 720 * U : W / 2, LAND ? 395 * U : 610 * U, LAND ? 250 : 212, pop(t, T.land + .06, .22), { rot: -.05, stroke: '#C2410C' });
      if (t < T.gun + .12) { ctx.fillStyle = `rgba(255,255,255,${.95 * (1 - (t - T.gun) / .12)})`; ctx.fillRect(0, 0, W, H); }
    } else if (t < T.judge) {                                // 4 慢动作回放 + 角度线
      const q = t - T.replay, vt = 1.42 + q * .42; await s.flop.at(vt);
      let map;
      if (LAND) map = arena(ctx, s.flop, t, 1, .0);
      else {
        const g = ctx.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#13295A'); g.addColorStop(1, '#0A1430'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
        ctx.strokeStyle = 'rgba(255,255,255,.10)'; ctx.lineWidth = 8 * U;                      // 跑道线往远处收
        for (let i = -4; i <= 4; i++) { ctx.beginPath(); ctx.moveTo(W / 2 + i * 60 * U, 1200 * U); ctx.lineTo(W / 2 + i * 330 * U + ((q * 40) % 1), H); ctx.stroke(); }
        const sc = W / 1000, y0 = 330 * U; shot(ctx, s.flop.el, 520, 417, sc * 1.02, 0, y0, W, 880 * U); map = p => [W / 2 + (p[0] - 520) * sc * 1.02, y0 + 440 * U + (p[1] - 417) * sc * 1.02];
        ctx.fillStyle = CR; ctx.fillRect(0, y0 - 8 * U, W, 8 * U); ctx.fillRect(0, y0 + 880 * U, W, 8 * U);
      }
      // 身体轴线：从直立转到水平（跟着素材里头的位置走）
      const o = map([625, 760]), hd = keyAt([[1.42, [505, 300]], [1.55, [425, 330]], [1.72, [325, 410]], [1.84, [185, 550]], [1.9, [145, 640]], [2.02, [125, 690]]], vt, x => x), e = map(hd);
      const an = Math.atan2(e[1] - o[1], e[0] - o[0]), R = 190 * U, a0 = -Math.PI / 2;
      ctx.lineWidth = 9 * U; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(255,255,255,.75)'; ctx.setLineDash([4 * U, 22 * U]); ctx.beginPath(); ctx.moveTo(...o); ctx.lineTo(o[0], o[1] - 480 * U); ctx.stroke(); ctx.setLineDash([]);
      ctx.strokeStyle = GOLD; ctx.beginPath(); ctx.moveTo(...o); ctx.lineTo(...e); ctx.stroke();
      ctx.beginPath(); ctx.arc(o[0], o[1], R, a0, an < 0 ? an : an - TAU, true); ctx.stroke();
      tag(ctx, '慢动作回放', LAND ? 300 * U : W / 2, LAND ? 120 * U : 235 * U, LAND ? 60 : 72, pop(t, T.replay + .02, .2), { bg: NV });
      const r2 = pop(t, T.replay + .75, .22);
      if (LAND) { big(ctx, '0.80', 1370 * U, 215 * U, 250, pop(t, T.replay + .1), { font: 'Bebas Neue', w: 400 }); big(ctx, '秒', 1590 * U, 255 * U, 90, pop(t, T.replay + .1)); tag(ctx, '新纪录！', 1440 * U, 440 * U, 110, r2, { rot: -.06 }); }
      else { big(ctx, '0.80', 440 * U, 1400 * U, 300, pop(t, T.replay + .1), { font: 'Bebas Neue', w: 400 }); big(ctx, '秒', 735 * U, 1445 * U, 110, pop(t, T.replay + .1)); tag(ctx, '新纪录！', W / 2, 1640 * U, 130, r2, { rot: -.05 }); }
      if (q < .1) { ctx.fillStyle = `rgba(255,255,255,${.8 * (1 - q / .1)})`; ctx.fillRect(0, 0, W, H); }
    } else if (t < T.champ) {                                // 5 三位评委，都是它自己
      const J = [[s.sit, 860, LAND ? 850 : 690, LAND ? .72 : .78], [s.back, LAND ? 1350 : 1310, LAND ? 820 : 740, LAND ? .72 : .66], [s.side, LAND ? 1170 : 1010, LAND ? 1290 : 1260, LAND ? .68 : .74]];
      const n = 3, gap = 12 * U, w = LAND ? (W - 2 * gap) / 3 : W, y00 = LAND ? 0 : 310 * U, h = LAND ? H : (H - y00 - 2 * gap) / 3, wq = t - T.wait;
      ctx.fillStyle = NV; ctx.fillRect(0, 0, W, H);
      J.forEach(([im, cx, cy, z], i) => {
        const t0 = T.judge + i * .07, e = eOutExpo(clamp((t - t0) / .35)), hit = T.judge + .62 + i * .36, x = LAND ? i * (w + gap) : (1 - e) * W * (i % 2 ? -1 : 1), y = LAND ? (1 - e) * H * (i % 2 ? -1 : 1) : y00 + i * (h + gap);
        const b = Math.exp(-Math.max(0, t - hit) * 8) * (t > hit ? 1 : 0), tw = wq > 0 ? eOutBack(clamp((wq - i * .12) / .3)) * .16 : 0;
        shot(ctx, im, cx + Math.sin(t * 1.3 + i) * 8, cy - tw * (LAND ? 120 : 40), z * (1.02 + b * .06 + tw) * (LAND ? U : U), x, y, w, h, Math.sin(t * 2.2 + i * 2) * .012);
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
        paddle(ctx, LAND ? x + w * [.80, .20, .19][i] : x + W * [.85, .17, .15][i], LAND ? H - 175 * U : y + h - 20 * U, pop(t, hit - .08, .24), t, i, LAND ? .82 : 1);
        ctx.restore();
        const np = pop(t, T.wait + .55 + i * .22, .2), nx = LAND ? x + w * [.36, .68, .68][i] : x + W * [.30, .72, .43][i], ny = LAND ? H - 105 * U : y + h - 80 * U;
        tag(ctx, '评委 · 年糕', nx, ny, LAND ? 50 : 56, np, { bg: OR });
      });
      const cp = pop(t, T.judge + .1), y = LAND ? 110 * U : 210 * U;
      if (t < T.wait) tag(ctx, '三位评委，全给 10 分！', W / 2, y, LAND ? 70 : 80, cp, { bg: OR });
      else tag(ctx, wq < .5 ? '等等……' : '评委怎么也是它？！', W / 2, y, LAND ? 80 : 92, wq < .5 ? pop(t, T.wait, .15) : pop(t, T.wait + .5, .2), { bg: '#C93A1B' });
    } else {                                                 // 6 领奖
      const q = t - T.champ, vt = keyAt([[0, .35], [.9, 1.2], [3.05, 2.55], [3.9, 3.35]], q, x => x); await s.champ.at(vt);
      const S = srcSize(s.champ.el), k = S[0] / 1080, z = 1 + q * .018;
      if (LAND) {
        const pw = 1010 * U; shot(ctx, s.champ.el, 600 * k, 700 * k, pw / 1010 / k * z * 1.02, W - pw, 0, pw, H);
        const g = ctx.createLinearGradient(0, 0, W - pw, H); g.addColorStop(0, '#F59A3C'); g.addColorStop(1, '#E3641C'); ctx.fillStyle = g;
        ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(W - pw + 70 * U, 0); ctx.lineTo(W - pw - 10 * U, H); ctx.lineTo(0, H); ctx.fill();
        confetti(ctx, t, T.champ);
        medal(ctx, 215 * U, lerp(-300, 300, eOutBack(clamp((q - .05) / .5))) * U, 135 * U, t);
        big(ctx, '冠军', 620 * U, 215 * U, 120, pop(t, T.champ + .1)); big(ctx, '年糕', 620 * U, 390 * U, 190, pop(t, T.champ + .5), { color: GOLD });
      } else {
        shot(ctx, s.champ.el, 600 * k, 690 * k, 1.36 / k * U * z, 0, 0, W, H);
        confetti(ctx, t, T.champ);
        medal(ctx, 235 * U, lerp(-300, 330, eOutBack(clamp((q - .05) / .5))) * U, 130 * U, t);
        big(ctx, '冠军', 520 * U, 235 * U, 110, pop(t, T.champ + .1)); big(ctx, '年糕', 830 * U, 245 * U, 165, pop(t, T.champ + .5), { color: GOLD });
      }
      const p = eOutExpo(clamp((t - T.silver) / .35));       // 亚军是屏幕前的你
      if (p > 0) {
        const cw = LAND ? 790 * U : W - 100 * U, ch = LAND ? 440 * U : 440 * U, cx = LAND ? 465 * U : W / 2, cy = (LAND ? 790 : 1500) * U + (1 - p) * 700 * U;
        ctx.save(); ctx.translate(cx, cy); ctx.rotate(-.015); ctx.fillStyle = CR; ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 40 * U; rr(ctx, -cw / 2, -ch / 2, cw, ch, 36 * U); ctx.fill(); ctx.shadowColor = 'transparent';
        ctx.textAlign = 'center'; ctx.fillStyle = OR; ctx.font = F(900, 92); ctx.fillText('亚军', 0, -88 * U);
        ctx.fillStyle = NV; ctx.font = F(900, LAND ? 72 : 84); const a = '正躺着看手机的', sz = LAND ? 72 : 84, wa = ctx.measureText(a).width; const yk = t > 13.85 ? 1 + .22 * Math.abs(Math.sin((t - 13.85) * 6.5)) * Math.exp(-(t - 13.85) * .9) : 1, ys = sz * 1.75, wy = ys * U;
        ctx.textAlign = 'left'; ctx.fillText(a, -(wa + wy) / 2, 95 * U);
        ctx.translate((wa + wy) / 2 - wy / 2 + 8 * U, 70 * U); const yp = pop(t, 13.82, .2); ctx.scale(yk * yp, yk * yp); ctx.textAlign = 'center'; ctx.fillStyle = '#D9441E'; ctx.font = F(900, ys); if (yp > 0) ctx.fillText('你', 0, ys * U * .37); ctx.restore();
      }
      if (q < .1) { ctx.fillStyle = `rgba(255,255,255,${.7 * (1 - q / .1)})`; ctx.fillRect(0, 0, W, H); }
    }
  },
});
