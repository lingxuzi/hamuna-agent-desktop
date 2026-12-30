// G-032 MG 科学原理动画：深海蓝底的平面矢量水箱，活塞把水压向反渗透膜，圆形放大镜推到膜上看水分子挤过去、盐离子被挡下，再退回来看浓水排走
// 素材：生图（助手手写的水箱 SVG）；语音合成（旁白）；配乐 CC0
scene({
  id: 'G-032',
  name: 'MG 科学原理动画',
  dur: 15,
  still: 10.4,
  fonts: ["900 60px 'Noto Sans SC'", "700 40px 'Noto Sans SC'"],
  text: '自来水怎样变成纯净水泵加压把推向反渗透膜这层只有约纳米厚没筛网那的圆孔分子能从缝隙里挤过去大部溶解盐被挡下随浓排走不是放大示意',

  async init() {
    const A = await loadAssets(), svg = await loadImage('ro_diagram.svg');
    // 膜：缠在一起的高分子链，分前后两层，水分子从中间穿
    const layer = (seed, n, cols, dark) => {
      const c = mk(620, 1900), g = c.getContext('2d'), R = mulberry32(seed); g.lineCap = g.lineJoin = 'round';
      for (let i = 0; i < n; i++) {
        const p = []; let x = 150 + R() * 320, y = R() * 1900, a = R() * TAU;
        for (let k = 0; k < 26; k++) { p.push([x, y]); a += (R() - .5) * 1.5; x += Math.cos(a) * 30; y += Math.sin(a) * 30; if (x < 140) { x = 140; a = R() - .5; } if (x > 480) { x = 480; a = Math.PI + R() - .5; } }
        const w = 24 + R() * 10; const st = (q, z) => { g.strokeStyle = q; g.lineWidth = z; g.beginPath(); g.moveTo(...p[0]); for (let k = 1; k < 25; k++) g.quadraticCurveTo(...p[k], (p[k][0] + p[k + 1][0]) / 2, (p[k][1] + p[k + 1][1]) / 2); g.stroke(); };
        st(dark, w + 9); st(cols[i % cols.length], w); g.save(); g.translate(-3, -4); st('rgba(255,255,255,.2)', w * .22); g.restore();
      }
      return c;
    };
    return { A, svg, back: layer(5, 46, ['#B4622A', '#C7742F', '#A65524'], '#6E3216'), front: layer(11, 15, ['#F5A742', '#FFBE5C', '#EC9433'], '#8A4519') };
  },

  draw(ctx, t, s) {
    const F = "'Noto Sans SC'", NAVY = '#07203F', WAT = '#4CC9F5', NA = '#FF8A3D', CL = '#B06BFF', PURE = '#7BE8E0';
    // ---------- 深海背景：三层起伏的水体 + 光束 ----------
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#12608F'); bg.addColorStop(.5, '#0C3F6E'); bg.addColorStop(1, '#07264C'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalAlpha = .07; ctx.fillStyle = '#BFF3FF'; for (let i = 0; i < 5; i++) { const x = W * (.1 + i * .22) + Math.sin(t * .4 + i) * 30; ctx.beginPath(); ctx.moveTo(x, -10); ctx.lineTo(x + 90, -10); ctx.lineTo(x + 330, H); ctx.lineTo(x - 60, H); ctx.fill(); } ctx.restore();
    ['#0F4C7C', '#0B3C68', '#082E56'].forEach((c, k) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(0, H); for (let x = 0; x <= W; x += 24) ctx.lineTo(x, H * (.7 + k * .1) + Math.sin(x * .0042 + k * 2 + t * (.35 + k * .1)) * 34); ctx.lineTo(W, H); ctx.fill(); });
    for (let i = 0; i < 26; i++) { const v = .02 + hash1(i) * .03, y = H * (1.05 - ((t * v + hash1(i + 40)) % 1.1)), r = 4 + hash1(i + 9) * 11; ctx.strokeStyle = 'rgba(190,240,255,.28)'; ctx.lineWidth = 3; ctx.beginPath(); ctx.arc(W * hash1(i + 70) + Math.sin(t + i) * 12, y, r, 0, TAU); ctx.stroke(); }

    // ---------- 图形件 ----------
    const h2o = (x, y, r, a = 0, c = WAT) => { ctx.save(); ctx.translate(x, y); ctx.rotate(a); ctx.fillStyle = '#EAFBFF'; for (const q of [-.75, .75]) { ctx.beginPath(); ctx.arc(Math.sin(q) * r * 1.02, -Math.cos(q) * r * 1.02, r * .52, 0, TAU); ctx.fill(); } ctx.fillStyle = c; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.4)'; ctx.beginPath(); ctx.arc(-r * .32, -r * .1, r * .24, 0, TAU); ctx.fill(); ctx.restore(); };
    const ion = (x, y, r, na, sh = 0) => { if (sh) for (let k = 0; k < 6; k++) { const a = k / 6 * TAU + t * .5; h2o(x + Math.cos(a) * r * 1.62, y + Math.sin(a) * r * 1.62, r * .44, a - Math.PI / 2, '#2FA8DC'); } ctx.fillStyle = na ? NA : CL; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); ctx.arc(x - r * .32, y - r * .36, r * .24, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = `900 ${r * .84}px ${F}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(na ? 'Na⁺' : 'Cl⁻', x + r * .04, y + r * .06); };
    const txt = (q, x, y, z, c = '#fff', al = 'center') => { ctx.font = `900 ${z}px ${F}`; ctx.textAlign = al; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.strokeStyle = NAVY; ctx.lineWidth = z * .2; ctx.strokeText(q, x, y); ctx.fillStyle = c; ctx.fillText(q, x, y); };
    const show = (a, b, fn) => { const p = eOutBack(inv(a, a + .45, t), 1.2) * (1 - eInCubic(inv(b, b + .3, t))); if (p > .01) { ctx.save(); ctx.globalAlpha = Math.min(1, p * 1.4); fn(p); ctx.restore(); } };

    // ---------- 水箱 ----------
    const X0 = LAND ? 270 : 70, X1 = LAND ? 1650 : 1010, Y0 = LAND ? 250 : 480, Y1 = LAND ? 850 : 1430, MX = W / 2, MW = LAND ? 34 : 30, OX = MX, OY = (Y0 + Y1) / 2 + (LAND ? -40 : -20);
    const zin = eInOutCubic(inv(4.75, 5.7, t)) * (1 - eInOutCubic(inv(12.75, 13.55, t))), press = eInOutCubic(inv(1.95, 3.3, t)), flow = Math.max(0, t - 2.9), out = eInOutCubic(inv(12.9, 13.7, t));
    const PY = lerp(Y0 + 34, Y0 + (LAND ? 150 : 230), press + .28 * inv(4, 13, t)), lvl = lerp(Y1 - 30, Y0 + (LAND ? 200 : 330), eOutCubic(inv(2.9, 13.6, t)));
    ctx.save(); ctx.translate(OX, OY); ctx.scale(1 + zin * .5, 1 + zin * .5); ctx.translate(-OX, -OY);
    // 接管：左上进水、左下排浓水、右下出纯水
    const PH = LAND ? 64 : 66, pipes = [[-400, X0 + 20, Y0 + (LAND ? 310 : 430), '#2FA8DC'], [-400, X0 + 20, Y1 - 90, '#E0692B'], [X1 - 20, W + 400, Y1 - 90, '#3FC9C4']];
    for (const [a, b, y, c] of pipes) { ctx.fillStyle = '#DCEEF7'; ctx.fillRect(a, y - PH / 2 - 9, b - a, PH + 18); ctx.fillStyle = c; ctx.fillRect(a, y - PH / 2, b - a, PH); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(a, y - PH / 2 + 8, b - a, 10); }
    // 箱体
    const box = (x0, y0, x1, y1, r, c) => { ctx.fillStyle = c; rr(ctx, x0, y0, x1 - x0, y1 - y0, r); ctx.fill(); };
    box(X0 - 20, Y0 - 20, X1 + 20, Y1 + 20, 64, '#DCEEF7'); box(X0, Y0, X1, Y1, 46, '#0A2E55');
    ctx.save(); rr(ctx, X0, Y0, X1 - X0, Y1 - Y0, 46); ctx.clip();
    const lg = ctx.createLinearGradient(0, Y0, 0, Y1); lg.addColorStop(0, '#1E88C4'); lg.addColorStop(1, '#125C96'); ctx.fillStyle = lg; ctx.fillRect(X0, PY, MX - X0, Y1);
    ctx.fillStyle = '#35B9BE'; ctx.beginPath(); ctx.moveTo(MX, Y1); for (let x = MX; x <= X1 + 10; x += 20) ctx.lineTo(x, lvl + Math.sin(x * .02 + t * 3) * 8); ctx.lineTo(X1 + 10, Y1); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.28)'; ctx.beginPath(); for (let x = MX; x <= X1 + 10; x += 20) ctx.lineTo(x, lvl + Math.sin(x * .02 + t * 3) * 8); for (let x = X1 + 10; x >= MX; x -= 20) ctx.lineTo(x, lvl + 12 + Math.sin(x * .02 + t * 3) * 8); ctx.fill();
    // 左腔粒子：活塞压下后都往膜的方向挤；收尾时盐离子跟着浓水往左下出口走
    const lw = MX - X0 - MW, lh = Y1 - PY, R1 = LAND ? 19 : 21, R2 = LAND ? 33 : 36;
    const wander = (i, k) => [.5 + .47 * Math.sin(t * (.35 + hash1(i + k) * .5) + hash1(i * 3 + k) * TAU), .5 + .45 * Math.sin(t * (.3 + hash1(i * 2 + k) * .5) + hash1(i * 5 + k) * TAU)];
    for (let i = 0; i < 26; i++) { const [a, b] = wander(i, 1); h2o(X0 + 40 + a * (lw - 70), PY + 50 + b * (lh - 100), R1, t * .6 + i); }
    const salt = [...Array(12).keys()].map(i => { const [a, b] = wander(i, 60), g = eInOutCubic(inv(12.8 + i * .13, 14.3 + i * .13, t)), x = X0 + 60 + a * (lw - 110), y = PY + 70 + b * (lh - 140); return [lerp(x, X0 - 330, g), lerp(y, Y1 - 90, eOutCubic(Math.min(1, g * 2.2))), i % 2 === 0]; });
    salt.forEach(p => ion(p[0], p[1], R2, p[2]));
    // 穿过膜的水分子
    for (let i = 0; i < 24; i++) { const a = 2.9 + i * .42, q = inv(a, a + 1.1, t); if (q <= 0) continue; const y0 = lerp(PY + 90, Y1 - 60, hash1(i + 11)), ty = Math.max(lvl + 50, lerp(lvl, Y1, .15 + .75 * hash1(i + 21))), dx = 60 + hash1(i + 31) * (X1 - MX - 130), e = eInOutCubic(q); const x = lerp(MX - 90, MX + dx, e), y = lerp(y0, ty, eInCubic(q)); h2o(x + Math.sin(t * .8 + i) * 14 * q, Math.min(Y1 - 34, y + Math.sin(t * .7 + i * 2) * 12 * q), R1, t * .5 + i, '#2B8FD9'); }
    ctx.fillStyle = '#6E3216'; ctx.fillRect(MX - MW, Y0, MW * 2, Y1 - Y0); ctx.drawImage(s.back, 140, 0, 340, 1900, MX - MW, Y0, MW * 2, Y1 - Y0); ctx.drawImage(s.front, 140, 0, 340, 1900, MX - MW, Y0, MW * 2, Y1 - Y0);
    ctx.restore();
    salt.forEach(p => { if (p[0] < X0 + 30) ion(p[0], Y1 - 90, R2 * .86, p[2]); });
    // 活塞（手写 SVG：活塞头和推杆）
    ctx.save(); ctx.beginPath(); ctx.rect(X0 + 4, -900, MX - MW - X0 - 6, Y1 + 900); ctx.clip(); const pw = MX - MW - X0 - 8, ph = pw * 700 / 640; for (const [a, w, c] of [[268, 104, '#B9D3E2'], [268, 34, '#E9F5FB'], [346, 26, '#93B6CA']]) { ctx.fillStyle = c; ctx.fillRect(X0 + 4 + a * pw / 640, PY - ph - 900, w * pw / 640, 912); } ctx.drawImage(s.svg, X0 + 4, PY - ph + 6, pw, ph); ctx.restore();
    // 压力箭头
    const ar = press * (1 - zin); if (ar > .01) for (let k = 0; k < 3; k++) { const u = (t * 1.3 + k / 3) % 1, x = MX - MW - 210 + u * 120, y = lerp(PY + 130, Y1 - 130, k / 2); ctx.save(); ctx.globalAlpha = ar * Math.sin(u * Math.PI); ctx.fillStyle = '#FFE066'; ctx.beginPath(); ctx.moveTo(x, y - 17); ctx.lineTo(x + 52, y - 17); ctx.lineTo(x + 52, y - 42); ctx.lineTo(x + 100, y); ctx.lineTo(x + 52, y + 42); ctx.lineTo(x + 52, y + 17); ctx.lineTo(x, y + 17); ctx.fill(); ctx.restore(); }
    ctx.restore();
    // 腔体名字
    const lb = (1 - zin), ly = LAND ? Y0 - 48 : Y0 - 70;
    if (lb > .02) { ctx.save(); ctx.globalAlpha = lb; const z = LAND ? 60 : 68; show(-1, 12.7, () => txt('自来水', LAND ? X0 + 110 : X0 + 105, Y1 + (LAND ? 92 : 120), z, '#BDEBFF')); show(3.1, 99, () => txt('纯净水', LAND ? X1 - 110 : X1 - 105, Y1 + (LAND ? 92 : 120), z, PURE)); show(13.3, 99, () => txt('浓水', LAND ? X0 + 110 : X0 + 80, Y1 + (LAND ? 92 : 120), z, '#FFB27A')); ctx.restore(); }
    show(.7, 2.5, p => { ctx.translate((MX + X1) / 2, (Y0 + Y1) / 2 + (LAND ? 120 : 150)); ctx.scale(p, p); ctx.rotate(Math.sin(t * 3) * .05); txt('?', 0, 0, LAND ? 420 : 520, '#FFE066'); });
    show(2.15, 4.7, () => txt('加压', (MX + X1) / 2 + (LAND ? 0 : 0), LAND ? Y0 + 150 : Y0 + 210, LAND ? 120 : 130, '#FFE066'));

    // ---------- 放大镜 ----------
    if (zin > .02) {
      const Rr = (LAND ? 425 : 490) * eOutBack(zin, .6), cx = MX, cy = LAND ? 450 : 850, K = Rr / 425;
      ctx.fillStyle = `rgba(4,22,46,${.62 * zin})`; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(2,12,28,.45)'; ctx.beginPath(); ctx.arc(cx + 14, cy + 22, Rr + 24, 0, TAU); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, Rr, 0, TAU); ctx.clip(); ctx.translate(cx, cy); ctx.scale(K, K);
      ctx.fillStyle = '#1B7DB8'; ctx.fillRect(-430, -430, 430, 860); ctx.fillStyle = '#35B9BE'; ctx.fillRect(0, -430, 430, 860);
      const BW = 128, dy = -((t - 5) * 7);
      ctx.fillStyle = '#6E3216'; ctx.beginPath(); ctx.moveTo(-BW, -440); for (let y = -440; y <= 440; y += 20) ctx.lineTo(-BW + Math.sin(y * .03) * 9, y); for (let y = 440; y >= -440; y -= 20) ctx.lineTo(BW + Math.sin(y * .027 + 2) * 9, y); ctx.fill();
      ctx.drawImage(s.back, -248, -700 + dy, 496, 1520);
      // 水分子：靠近膜变慢，在缝里拐着弯挤过去
      for (let i = 0; i < 15; i++) {
        const u = ((t - 5) / 4.6 + i / 15 + 1) % 1, y0 = -330 + hash1(i + 5) * 660; const x = u < .3 ? lerp(-460, -150, eOutCubic(u / .3)) : u < .75 ? lerp(-150, 150, (u - .3) / .45) : lerp(150, 470, eInCubic((u - .75) / .25)), ins = clamp((150 - Math.abs(x)) / 40);
        h2o(x, y0 + Math.sin(x * .045 + i) * (14 + 24 * ins), 25 + 0 * ins, t * .8 + i);
      }
      ctx.drawImage(s.front, -248, -720 + dy * 1.25, 496, 1520);
      // 裹着水的离子：撞上膜弹回来
      for (let i = 0; i < 4; i++) { const ph = (t * .42 + i * .27) % 1, hit = Math.abs(Math.sin(ph * Math.PI)), y = [-255, -80, 105, 275][i] + Math.sin(t * .7 + i * 2) * 14; ion(lerp(-385 + (i % 3) * 14, -200, hit), y, 36, i % 2 === 0, 1); }
      // 挡下的瞬间：红色弹痕
      const blk = smooth(11.2, 11.5, t); if (blk > 0) { ctx.strokeStyle = `rgba(255,92,74,${blk})`; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.beginPath(); for (let y = -400; y <= lerp(-400, 400, eOutCubic(inv(11.2, 11.8, t))); y += 16) ctx.lineTo(-BW - 12 + Math.sin(y * .03) * 9, y); ctx.stroke(); }
      ctx.restore();
      ctx.lineWidth = 22; ctx.strokeStyle = '#DCEEF7'; ctx.beginPath(); ctx.arc(cx, cy, Rr, 0, TAU); ctx.stroke(); ctx.lineWidth = 6; ctx.strokeStyle = '#7FB6D2'; ctx.beginPath(); ctx.arc(cx, cy, Math.max(1, Rr - 13), 0, TAU); ctx.stroke();
      // 厚度标尺：贴在膜的两边
      show(5.75, 7.45, p => { const y = cy - 40, w = BW * K; ctx.strokeStyle = '#FFE066'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx - w, y - 50); ctx.lineTo(cx - w, y + 50); ctx.moveTo(cx + w, y - 50); ctx.lineTo(cx + w, y + 50); ctx.moveTo(cx - w * p, y); ctx.lineTo(cx + w * p, y); ctx.stroke(); });
      if (LAND) {
        show(5.8, 7.45, () => { txt('约 150 纳米', 1658, 440, 84, '#FFE066'); txt('膜的有效层', 1640, 530, 52); });
        show(7.75, 9.05, p => sieve(1640, 380, 150, p)); show(7.75, 9.05, () => txt('不是筛网', 1640, 650, 80, '#FFE066'));
        show(9.3, 11.1, () => { txt('水分子', 1640, 430, 100, '#8FE3FF'); txt('挤过缝隙', 1640, 540, 80); });
        show(11.35, 12.75, () => { txt('溶解盐', 280, 430, 100, '#FFB27A'); txt('大部分挡下', 280, 540, 76); });
        show(5.8, 12.6, () => txt('放大示意', 280, 860, 40, '#A9CFE4'));
      } else {
        show(5.8, 7.45, () => { txt('约 150 纳米', W / 2, 220, 128, '#FFE066'); txt('膜的有效层', W / 2, 308, 60); });
        show(7.75, 9.05, p => { sieve(250, 190, 120, p); txt('不是筛网', 690, 235, 124, '#FFE066'); });
        show(9.3, 11.1, () => { txt('水分子', W / 2, 200, 128, '#8FE3FF'); txt('挤过缝隙', W / 2, 310, 86); });
        show(11.35, 12.75, () => { txt('溶解盐', W / 2, 200, 128, '#FFB27A'); txt('大部分挡下', W / 2, 310, 86); });
        show(5.8, 12.6, () => txt('放大示意', W / 2, 1450, 46, '#A9CFE4'));
      }
    }
    function sieve(x, y, r, p) { ctx.save(); ctx.translate(x, y); ctx.scale(p, p); ctx.fillStyle = '#DCEEF7'; ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.fill(); ctx.fillStyle = '#0B3C68'; for (let i = -2; i <= 2; i++) for (let j = -2; j <= 2; j++) if (i * i + j * j < 7) { ctx.beginPath(); ctx.arc(i * r * .36, j * r * .36, r * .12, 0, TAU); ctx.fill(); } const q = eOutCubic(inv(8.1, 8.45, t)); ctx.strokeStyle = '#FF5C4A'; ctx.lineWidth = r * .17; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-r * .85, -r * .85); ctx.lineTo(lerp(-r * .85, r * .85, q), lerp(-r * .85, r * .85, q)); if (q > 0) ctx.stroke(); ctx.restore(); }
    // ---------- 字幕 ----------
    const c = cueAt(s.A, t); if (c) { ctx.save(); ctx.globalAlpha = eOutCubic(clamp((t - c.t0) / .2)); txt(c.text, W / 2, LAND ? H - 48 : H - 230, LAND ? 58 : 68); ctx.restore(); }
  },
});
