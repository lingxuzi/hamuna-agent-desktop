// C-019 Risograph 孔版印刷：黄、粉、蓝三版分别画好，渐变先换算成网点（每格一个圆，面积对应浓度），
// 每版抠出随机缺墨点、各自错位几像素再正片叠底，像三次过机没对准。
// 「早安」三版依次过机 → 两色叠出第三色（橙、绿、紫三样水果）→ 猫骑车进城 → 缩成一张带裁切线和套准标记的印张。换景时三版各走各的方向，错开着换。首镜由 opus40 的同名场景改写。
const T1 = 3.0, T2 = 5.625, T3 = 8.25, INK = ['#FFE800', '#FF48B0', '#0078BF'], C = 12, GW = Math.round(W / C) + 4, GH = Math.round(H / C) + 4;
const petal = (g, x, y, l, w, a) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(w, -l * .35, w, -l * .8, 0, -l); g.bezierCurveTo(-w, -l * .8, -w, -l * .35, 0, 0); g.fill(); g.restore(); };
const poly = (g, P) => { g.beginPath(); P.forEach(p => p.length > 2 ? (p.length > 4 ? g.bezierCurveTo(...p) : g.quadraticCurveTo(...p)) : g.lineTo(...p)); g.closePath(); g.fill(); };
// 每个分镜一个函数：k 是第几版（0 黄 1 粉 2 蓝），L 画实地，d 画浓淡（之后变网点）
const SHOT = [
  (k, L, d, t, st) => {
    const P = LAND ? { sun: [1440, 560, 300], pk: [420, 1080], bl: [0, 480], zh: [600, 650], cup: [1150, 800], en: [1370, 830] } : { sun: [700, 700, 430], pk: [1000, 1920], bl: [0, 760], zh: [540, 1060], cup: [380, 1560], en: [630, 1610] };
    const sunY = lerp(P.sun[1], P.sun[2], eOutCubic(inv(0, 2.4, t))), sx = P.sun[0];
    if (k === 0) { const g = d.createRadialGradient(sx, sunY, 20, sx, sunY, 300); g.addColorStop(0, '#000'); g.addColorStop(.6, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = g; d.fillRect(0, 0, W, H); L.beginPath(); L.arc(sx, sunY, 160, 0, TAU); L.fill(); const n = 14, gr = eOutCubic(inv(.4, 1.6, t)); for (let i = 0; i < n; i++) { const a = i / n * TAU + t * .35, r0 = 190, r1 = 190 + (i % 2 ? 150 : 90) * gr; L.lineWidth = 20; L.lineCap = 'round'; L.beginPath(); L.moveTo(sx + Math.cos(a) * r0, sunY + Math.sin(a) * r0); L.lineTo(sx + Math.cos(a) * r1, sunY + Math.sin(a) * r1); L.stroke(); }
      L.beginPath(); L.ellipse(P.cup[0] - 20, P.cup[1] + 176, 235, 32, 0, 0, TAU); L.fill(); }
    if (k === 1) { const g = d.createLinearGradient(0, P.pk[0], 0, P.pk[1]); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.9)'); d.fillStyle = g; d.fillRect(0, P.pk[0], W, H); L.font = `${LAND ? 340 : 400}px 'ZCOOL KuaiLe'`; L.textAlign = 'center'; const w = LAND ? 340 : 400; ['早', '安'].forEach((c, i) => { const h = inv(.75 + i * .1875, 1.2 + i * .1875, t), h2 = (t * 1.333 + i * .5) % 1, j = t > 1.5 ? Math.abs(Math.sin(h2 * Math.PI)) * 20 : 0; L.save(); L.translate(P.zh[0] + (i - .5) * w, P.zh[1] - j); L.rotate((i ? 1 : -1) * .035); L.scale(1, eOutBack(clamp(.2 + h * .8 + (t > 1.3 ? 1 : 0)))); L.fillText(c, 0, 0); L.restore(); }); }
    if (k === 2) { const g = d.createLinearGradient(0, P.bl[0], 0, P.bl[1]); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = g; d.fillRect(0, 0, W, P.bl[1]);
      L.save(); L.translate(...P.cup); L.beginPath(); L.roundRect(-150, -90, 260, 250, [0, 0, 70, 70]); L.fill(); L.lineWidth = 30; L.beginPath(); L.arc(104, 20, 58, -1.45, 1.45); L.stroke(); L.lineWidth = 16; L.lineCap = 'round'; for (let j = 0; j < 3; j++) { const p = (t * .8 + j * .33) % 1; L.beginPath(); for (let y = p * 90; y < p * 90 + 150 * Math.sin(Math.PI * clamp(p * 1.1)); y += 8) L.lineTo(-90 + j * 70 + Math.sin(y * .055 + j) * 17, -122 - y); L.stroke(); } L.globalCompositeOperation = 'destination-out'; L.beginPath(); L.arc(-60, 30, 17, 0, TAU); L.arc(20, 30, 17, 0, TAU); L.fill(); L.lineWidth = 11; L.beginPath(); L.arc(-20, 54, 34, .3, Math.PI - .3); L.stroke(); L.restore();
      L.font = `${LAND ? 110 : 116}px 'Bebas Neue'`; L.textAlign = 'left'; ['GOOD', 'MORNING'].forEach((w, i) => { const n = Math.floor(inv(1.4 + i * .3, 1.75 + i * .4, t) * w.length + .01); L.fillText(w.slice(0, n), P.en[0], P.en[1] + i * (LAND ? 98 : 104)); }); }
  },
  // 两色相叠：每样水果各有两版，第二版滑过来盖上，颜色就变了
  (k, L, d, t, st) => {
    const F = [[0, 1, '橙'], [0, 2, '绿'], [1, 2, '紫']], nm = ['黄', '粉', '蓝'];
    F.forEach(([a, b, name], i) => {
      if (k !== a && k !== b) return; const cx = LAND ? 360 + i * 600 : 320, cy = LAND ? 430 : 370 + i * 600, R = LAND ? 205 : 195, on = eInOutCubic(inv(.35 + i * .375, .95 + i * .375, t)), second = k === b, dy = second && LAND ? (1 - on) * -820 : 0, dx = second && !LAND ? (1 - on) * 900 : 0, bob = Math.sin(t * 5.6 + i) * 6, roll = second ? (1 - on) * 4 : 0;
      for (const [g, tone] of [[L, 0], [d, 1]]) { g.save(); g.translate(cx + dx, cy + dy + bob); g.rotate(roll);
        if (i === 0) { if (!tone) { g.beginPath(); g.arc(0, 0, R, 0, TAU); g.fill(); g.globalCompositeOperation = 'destination-out'; if (k === a) { } else { g.beginPath(); g.arc(0, 0, R * .84, 0, TAU); g.fill(); g.globalCompositeOperation = 'source-over'; for (let j = 0; j < 9; j++) { petal(g, Math.sin(j / 9 * TAU) * 20, -Math.cos(j / 9 * TAU) * 20, R * .7, R * .3, j / 9 * TAU); } } g.globalCompositeOperation = 'source-over'; } }
        else if (i === 1) { const pear = [[0, -R * 1.2], [R * .55, -R * 1.2, R * .42, -R * .42, R * .78, 0], [R * 1.14, R * .5, R * .75, R, 0, R], [-R * .75, R, -R * 1.14, R * .5, -R * .78, 0], [-R * .42, -R * .42, -R * .55, -R * 1.2, 0, -R * 1.2]]; if (!tone) { if (k === a) poly(g, pear); else { g.lineWidth = 20; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -R * 1.18); g.quadraticCurveTo(6, -R * 1.4, 34, -R * 1.52); g.stroke(); petal(g, 14, -R * 1.3, R * .62, R * .2, 1.25); } } else if (k === b) { const q = g.createRadialGradient(-R * .3, R * .1, R * .1, 0, R * .1, R * 1.25); q.addColorStop(0, 'rgba(0,0,0,.28)'); q.addColorStop(.6, 'rgba(0,0,0,.6)'); q.addColorStop(1, 'rgba(0,0,0,1)'); g.fillStyle = q; poly(g, pear); } }
        else { const B = [[-1.5, -1.1], [-.5, -1.25], [.5, -1.25], [1.5, -1.1], [-1, -.25], [0, -.3], [1, -.25], [-.5, .6], [.5, .6], [0, 1.45]]; B.forEach(([x, y], j) => { const r = R * .345, X = x * R * .56, Y = y * R * .6; if (tone) { if (k === b) { const q = g.createRadialGradient(X - r * .35, Y - r * .4, r * .1, X, Y, r); q.addColorStop(0, 'rgba(0,0,0,.05)'); q.addColorStop(1, 'rgba(0,0,0,.95)'); g.fillStyle = q; g.beginPath(); g.arc(X, Y, r, 0, TAU); g.fill(); } } else if (k === a) { g.beginPath(); g.arc(X, Y, r, 0, TAU); g.fill(); } }); if (!tone && k === b) { g.lineWidth = 18; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -R * .9); g.quadraticCurveTo(4, -R * 1.2, 30, -R * 1.34); g.stroke(); petal(g, 6, -R * 1.05, R * .7, R * .26, -1.15); petal(g, 14, -R * 1.05, R * .55, R * .2, 1.25); } }
        g.restore(); }
      // 图例：两个色块相叠，下面写叠出的颜色
      const lx = LAND ? cx : 760, ly = LAND ? 830 : cy - 30, r = LAND ? 62 : 76, sp = lerp(r * 2.2, r * .56, on); L.beginPath(); L.arc(lx + (second ? sp : -sp), ly, r, 0, TAU); L.fill(); L.font = `${LAND ? 74 : 84}px 'ZCOOL KuaiLe'`; L.textAlign = 'center'; if (on > .9 && second) L.fillText(`${nm[a]}加${nm[b]}成${name}`, lx, ly + (LAND ? 165 : 190));
    });
    // 底色：角上几块网点
    if (k === 0) { const g = d.createLinearGradient(0, H, 0, H * .72); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = g; d.fillRect(0, H * .7, W, H * .3); }
    if (k === 1) { const g = d.createLinearGradient(0, 0, 0, H * .2); g.addColorStop(0, 'rgba(0,0,0,.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); d.fillStyle = g; d.fillRect(0, 0, W, H * .2); }
  },
  // 猫骑车：远山近楼用网点分远近，车和猫是蓝色实地，粉色点脸蛋和围巾
  (k, L, d, t, st) => {
    const gy = LAND ? 900 : 1480, z = LAND ? 1.12 : 1.18, cx = LAND ? 860 : 520, sc = t * (LAND ? 520 : 460), sx = LAND ? 1430 : 760, sy = LAND ? 330 : 480;
    if (k === 0) { const R = LAND ? 270 : 300; L.beginPath(); L.arc(sx, sy, R, 0, TAU); L.fill(); const g = d.createLinearGradient(0, gy, 0, H); g.addColorStop(0, 'rgba(0,0,0,.85)'); g.addColorStop(1, 'rgba(0,0,0,.35)'); d.fillStyle = g; d.fillRect(0, gy, W, H); }
    if (k === 1) { // 远山：粉网点；近处花；云
      const g = d.createLinearGradient(0, gy - 460, 0, gy); g.addColorStop(0, 'rgba(0,0,0,.75)'); g.addColorStop(1, 'rgba(0,0,0,.12)'); d.fillStyle = g; d.beginPath(); d.moveTo(0, gy); for (let x = 0; x <= W; x += 20) d.lineTo(x, gy - 170 - 210 * noise1((x + sc * .18) * .0042 + 3)); d.lineTo(W, gy); d.fill();
      for (let i = 0; i < 9; i++) { const x = ((i * 330 - sc * 1.15) % 2970 + 2970) % 2970 - 200, y = gy + (LAND ? 88 : 190) + (i % 3) * (LAND ? 22 : 80); for (let j = 0; j < 6; j++) petal(L, x, y, 34, 13, j / 6 * TAU); } }
    if (k === 2) { // 楼、路
      for (let i = 0; i < 12; i++) { const w = 250, x = ((i * w - sc * .5) % (12 * w) + 12 * w) % (12 * w) - 260, h = 150 + hash1(i * 7) * (LAND ? 270 : 420), a = .3 + .22 * hash1(i * 3); d.fillStyle = `rgba(0,0,0,${a})`; const ww = w * (.62 + .3 * hash1(i)); if (i % 4 === 1) { d.beginPath(); d.moveTo(x, gy); d.lineTo(x, gy - h); d.lineTo(x + ww / 2, gy - h - 100); d.lineTo(x + ww, gy - h); d.lineTo(x + ww, gy); d.fill(); } else d.fillRect(x, gy - h, ww, h); d.globalCompositeOperation = 'destination-out'; d.fillStyle = '#000'; for (let a = 0; a < 3; a++) for (let b = 0; b < h / 90 - .6; b++) d.fillRect(x + 26 + a * (ww - 40) / 3, gy - h + 34 + b * 88, 32, 46); d.globalCompositeOperation = 'source-over'; }
      L.fillRect(0, gy, W, 14); for (let i = 0; i < 14; i++) { const x = ((i * 220 - sc * 1.15) % 3080 + 3080) % 3080 - 200; L.fillRect(x, gy + (LAND ? 60 : 110), 110, 12); }
      if (LAND) L.fillRect(0, gy + 160, W, 60); }
    const by = gy - 6, b = -Math.abs(Math.sin(t * 8.4)) * 7, wr = 118, wa = sc / (wr * z), hx = -150, fx = 172, pd = t * 8.4; L.save(); L.translate(cx + Math.sin(t * 1.7) * 26, by); L.scale(z, z); L.lineCap = L.lineJoin = 'round';
    if (k === 2) { L.lineWidth = 15; for (const x of [hx, fx]) { L.beginPath(); L.arc(x, -wr, wr - 8, 0, TAU); L.stroke(); L.save(); L.lineWidth = 4.5; L.translate(x, -wr); L.rotate(wa); for (let i = 0; i < 8; i++) { L.beginPath(); L.moveTo(0, 0); L.lineTo(0, -wr + 14); L.stroke(); L.rotate(TAU / 8); } L.restore(); }
      L.lineWidth = 17; const pe = [10, -112], se = [-62, -262], hd = [128, -292]; L.beginPath(); L.moveTo(hx, -wr); L.lineTo(...pe); L.lineTo(...se); L.lineTo(hx, -wr); L.stroke(); L.beginPath(); L.moveTo(...se); L.lineTo(hd[0] + 6, -262); L.lineTo(...pe); L.stroke(); L.beginPath(); L.moveTo(fx, -wr); L.lineTo(...hd); L.quadraticCurveTo(116, -336, 176, -340); L.stroke(); L.beginPath(); L.arc(...pe, 28, 0, TAU); L.fill(); L.beginPath(); L.ellipse(-68, -278, 54, 15, -.05, 0, TAU); L.fill();
      // 猫：身子、腿、尾巴
      L.translate(0, b); poly(L, [[-120, -290], [-140, -400, -70, -490, 0, -500], [60, -470, 40, -330, -10, -282], [-60, -262, -100, -270, -120, -290]]); L.lineWidth = 30; for (const q of [0, Math.PI]) { const fx1 = 10 + Math.cos(pd + q) * 34, fy1 = -112 + Math.sin(pd + q) * 34 - b, hx1 = -50, hy1 = -300, kx = (fx1 + hx1) / 2 + 74, ky = (fy1 + hy1) / 2 - 24; L.beginPath(); L.moveTo(hx1, hy1); L.quadraticCurveTo(kx, ky, fx1, fy1); L.stroke(); L.beginPath(); L.ellipse(fx1 + 14, fy1 + 4, 32, 15, .1, 0, TAU); L.fill(); } L.lineWidth = 26; L.beginPath(); L.moveTo(6, -440); L.quadraticCurveTo(80, -380, 166, -346 - b); L.stroke(); L.lineWidth = 25; L.beginPath(); L.moveTo(-112, -300); L.bezierCurveTo(-230, -290, -190, -430, -270, -440 + Math.sin(t * 6) * 26); L.stroke();
      // 头
      L.save(); L.translate(40, -560); L.rotate(Math.sin(t * 4.2) * .05); L.beginPath(); L.ellipse(0, 0, 112, 92, 0, 0, TAU); L.fill(); poly(L, [[-100, -30], [-104, -140], [-28, -84]]); poly(L, [[100, -30], [108, -140], [30, -84]]); L.globalCompositeOperation = 'destination-out'; const bl = (t % 1.5) > 1.36 ? .12 : 1; for (const e of [-28, 52]) { L.beginPath(); L.ellipse(e, -10, 21, 25 * bl, 0, 0, TAU); L.fill(); } L.beginPath(); L.ellipse(14, 34, 36, 25, 0, 0, TAU); L.fill(); poly(L, [[-86, -52], [-88, -108], [-50, -80]]); poly(L, [[86, -52], [92, -108], [52, -80]]); L.globalCompositeOperation = 'source-over'; if (bl === 1) for (const e of [-22, 58]) { L.beginPath(); L.arc(e, -7, 11, 0, TAU); L.fill(); } poly(L, [[3, 22], [25, 22], [14, 34]]); L.lineWidth = 5; L.beginPath(); L.moveTo(14, 34); L.quadraticCurveTo(12, 48, -1, 44); L.moveTo(14, 34); L.quadraticCurveTo(16, 48, 29, 44); L.stroke(); L.restore(); }
    if (k === 1) { L.translate(0, b); L.save(); L.translate(40, -560); for (const e of [-62, 88]) { L.beginPath(); L.ellipse(e, 24, 21, 15, 0, 0, TAU); L.fill(); } poly(L, [[-86, -52], [-88, -108], [-50, -80]]); poly(L, [[86, -52], [92, -108], [52, -80]]); L.restore(); L.lineWidth = 36; L.beginPath(); L.moveTo(-44, -478); L.quadraticCurveTo(24, -448, 84, -486); L.stroke(); L.lineWidth = 30; for (const q of [0, 1]) { L.beginPath(); L.moveTo(-40, -478); for (let i = 1; i <= 8; i++) L.lineTo(-40 - i * 25, -478 - q * 10 * i * .6 + Math.sin(t * 13 - i * .8 + q) * i * 4); L.stroke(); }
      // 车筐里的花
      L.translate(0, -b); poly(L, [[164, -330], [286, -330], [268, -236], [182, -236]]); }
    if (k === 0) { L.translate(0, b); L.save(); L.translate(40, -560); for (const e of [-28, 52]) { L.beginPath(); L.ellipse(e, -10, 21, 25, 0, 0, TAU); L.fill(); } L.restore(); L.translate(0, -b); for (const [x, y, r] of [[190, -360, 30], [228, -388, 34], [264, -356, 28]]) { L.beginPath(); L.arc(x, y, r, 0, TAU); L.fill(); } } L.restore();
  }
];
scene({
  id: 'C-019', name: 'Risograph 孔版印刷', dur: 9.375, still: 7.2,
  fonts: ["40px 'ZCOOL KuaiLe'", "40px 'Bebas Neue'", "700 30px 'JetBrains Mono'"],
  text: '早安黄粉蓝加成橙绿紫GOOD MORNING 3 / 120',
  init() { return { paper: makePaper('#F4EDE0', { seed: 221, grain: 22, blot: 6 }), desk: makePaper('#B9C7B4', { seed: 31, grain: 16, blot: 10 }), d: mk(GW, GH), L: mk(W, H), P: mk(W, H), out: mk(W, H) }; },
  // 一版：实地 + 网点 + 缺墨
  plate(s, shot, k, t, st) {
    const d = s.d.getContext('2d', { willReadFrequently: true }), L = s.L.getContext('2d'); d.setTransform(1, 0, 0, 1, 0, 0); d.clearRect(0, 0, GW, GH); d.save(); d.scale(1 / C, 1 / C); d.fillStyle = '#000'; L.setTransform(1, 0, 0, 1, 0, 0); L.clearRect(0, 0, W, H); L.fillStyle = L.strokeStyle = INK[k]; L.save(); SHOT[shot](k, L, d, t, st); L.restore(); d.restore();
    const px = d.getImageData(0, 0, GW, GH).data; L.fillStyle = INK[k]; L.beginPath(); for (let y = 0; y < GH; y++) for (let x = 0; x < GW; x++) { const a = px[(y * GW + x) * 4 + 3] / 255; if (a > .03) { const X = x * C + 6 + (y % 2) * 6, Y = y * C + 6, r = Math.sqrt(a) * 7.4; L.moveTo(X + r, Y); L.arc(X, Y, r, 0, TAU); } } L.fill();
    L.save(); L.globalCompositeOperation = 'destination-out'; const R = mulberry32(k * 99 + st % 3); for (let i = 0; i < 1600; i++) L.fillRect(R() * W, R() * H, 2 + R() * 3, 2 + R() * 3); L.restore(); return s.L;
  },
  sheet(ctx, t, s) {
    const tt = stepT(t, 12), st = Math.floor(t * 6); ctx.drawImage(s.paper, 0, 0, W, H); const st0 = [0, T1, T2];
    for (const k of [0, 1, 2]) {
      const ox = (hash2(st, k * 7) - .5) * 13, oy = (hash2(k * 5, st) - .5) * 13; ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = .92;
      // 换景：同一色的旧版推出去、新版紧跟着进来；黄往左、粉往上、蓝往右，依次错开
      const dir = [[-1, 0], [0, -1], [1, 0]][k], dl = [.0, .11, .22][k]; let a = 0, b = -1, p = 0; for (const [i, T] of [[1, T1], [2, T2]]) { const q = inv(T - .3 + dl, T + .06 + dl, t); if (q > 0) { a = i; if (q < 1) { a = i - 1; b = i; p = eInOutCubic(q); } } }
      const put = (sh, dx, dy) => ctx.drawImage(this.plate(s, sh, k, Math.max(0, stepT(t - st0[sh], 12)), st), dx + ox, dy + oy);
      // 开头：三版一色一色过机
      const e = a === 0 && b < 0 ? 1 - eOutCubic(inv(k * .28, k * .28 + .34, t)) : 0; put(a, dir[0] * W * (p - e) , dir[1] * H * (p - e)); if (b >= 0) put(b, dir[0] * W * (p - 1), dir[1] * H * (p - 1)); ctx.restore();
    }
  },
  draw(ctx, t, s, f) {
    const st = Math.floor(t * 6); if (t < T3) { this.sheet(ctx, t, s); grain(ctx, st, .16); return; }
    // 缩成印张：一叠刚印好的，最上面这张带裁切线、套准标记和色标
    const g = s.out.getContext('2d'); this.sheet(g, t, s); const p = eInOutCubic(inv(0, .55, t - T3)), z = lerp(1, LAND ? .72 : .74, p), w = W * z, h = H * z, m = 74 * p; ctx.drawImage(s.desk, 0, 0, W, H); ctx.translate(W / 2, H / 2 - (LAND ? 0 : 20 * p)); ctx.rotate(-.022 * p);
    for (let i = 4; i >= 0; i--) { ctx.save(); ctx.rotate(p * (i ? (hash1(i * 3) - .5) * .11 : 0)); ctx.translate(p * i * (hash1(i) - .5) * 26, p * i * 7); ctx.shadowColor = 'rgba(30,50,40,.35)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = 10; ctx.fillStyle = i ? '#EAE2D2' : '#F4EDE0'; ctx.fillRect(-w / 2 - m, -h / 2 - m, w + 2 * m, h + 2 * m); ctx.restore(); }
    ctx.drawImage(s.out, -w / 2, -h / 2, w, h); if (p > .5) { ctx.globalAlpha = inv(.5, 1, p); ctx.strokeStyle = ctx.fillStyle = '#0078BF'; ctx.lineWidth = 3; const X = w / 2, Y = h / 2; ctx.beginPath(); for (const a of [-1, 1]) for (const b of [-1, 1]) { ctx.moveTo(a * X, b * (Y + 14)); ctx.lineTo(a * X, b * (Y + 52)); ctx.moveTo(a * (X + 14), b * Y); ctx.lineTo(a * (X + 52), b * Y); } ctx.stroke();
      for (const [x, y] of [[0, -Y - 37], [-X - 37, 0], [X + 37, 0]]) for (const [c, o] of [['#FFE800', 3], ['#FF48B0', -2], ['#0078BF', 0]]) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.strokeStyle = c; ctx.lineWidth = 3.5; ctx.beginPath(); ctx.arc(x + o, y + o, 13, 0, TAU); ctx.moveTo(x - 23 + o, y + o); ctx.lineTo(x + 23 + o, y + o); ctx.moveTo(x + o, y - 23 + o); ctx.lineTo(x + o, y + 23 + o); ctx.stroke(); ctx.restore(); }
      ctx.save(); ctx.globalCompositeOperation = 'multiply'; [['#FFE800'], ['#FF48B0'], ['#0078BF'], ['#FFE800', '#FF48B0'], ['#FFE800', '#0078BF'], ['#FF48B0', '#0078BF']].forEach((c, i) => c.forEach(q => { ctx.fillStyle = q; ctx.fillRect(-X + 60 + i * 52, Y + 18, 44, 36); })); ctx.restore(); ctx.font = "700 34px 'JetBrains Mono'"; ctx.textAlign = 'right'; ctx.fillText('3 / 120', X - 60, Y + 49); }
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.globalAlpha = 1; ctx.textAlign = 'left'; grain(ctx, st, .15);
  }
});
