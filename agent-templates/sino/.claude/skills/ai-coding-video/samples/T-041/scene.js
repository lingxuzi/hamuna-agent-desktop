// T-041 PPT/PDF 课程转视频：NASA《阿波罗 11 号任务报告》三页精读课——一边是原页，荧光笔划到哪一行；一边是讲义，那一行的数字飞过来画成图
// 素材：照片（扫描的原页，不重排不改写）；旁白；配乐。每个数字都能在原页上指出来：5-13 页时刻表、9-32 页推进剂表、9-24 页低油量时间线
scene({
  id: 'T-041',
  name: 'PPT/PDF 课程转视频',
  dur: 32.4,
  still: 11.0,
  fonts: ["900 60px 'Noto Sans SC'", "700 40px 'Noto Sans SC'"],
  text: '年写了一份登月报告三百多页我们只看第时间从点火到落地分秒计算机警次燃料装磅用掉剩余量低油灯亮还能烧关机离必须决断的那刻差阿波罗号任务加注消耗精读课一二三占读完这三飞行 0123456789:,.%-',

  async init() {
    const A = await loadAssets(), im = await Promise.all(['a11_cover.jpg', 'a11_p5-13.jpg', 'a11_p9-32.jpg', 'a11_p9-24.jpg'].map(f => loadImage(f)));
    return { A, im };
  },

  draw(ctx, t, s) {
    const { im } = s, F = "'Noto Sans SC'", INK = '#10204A', CO = '#1F4BE0', YE = '#FFE23D', RED = '#E8321F', MU = '#7C88A6', LINE = '#D5DDEE';
    const T1 = 4.9, T2 = 11.3, T3 = 20.4, T4 = 30.45;
    const p = (a, d = .5) => eOutCubic(inv(a, a + d, t)), pb = (a, d = .55) => eOutBack(inv(a, a + d, t), 1.2);
    const tx = (q, x, y, z, c = INK, al = 'left', w = 900) => { ctx.font = `${w} ${z}px ${F}`; ctx.fillStyle = c; ctx.textAlign = al; ctx.textBaseline = 'alphabetic'; ctx.fillText(q, x, y); return ctx.measureText(q).width; };
    const box = (x, y, w, h, r, c) => { ctx.fillStyle = c; rr(ctx, x, y, w, h, r); ctx.fill(); };
    const shadow = (fn, b = 40, a = .16) => { ctx.save(); ctx.shadowColor = `rgba(24,40,90,${a})`; ctx.shadowBlur = b; ctx.shadowOffsetY = b * .35; fn(); ctx.restore(); };
    const FS = LAND ? .73 : .59;
    // ---------- 方格纸 ----------
    ctx.fillStyle = '#F5F8FF'; ctx.fillRect(0, 0, W, H); ctx.strokeStyle = 'rgba(60,100,220,.11)'; ctx.lineWidth = 2; ctx.beginPath(); for (let x = 30; x < W; x += 60) { ctx.moveTo(x, 0); ctx.lineTo(x, H); } for (let y = 30; y < H; y += 60) { ctx.moveTo(0, y); ctx.lineTo(W, y); } ctx.stroke();

    // 原页窗口、讲义窗口
    const PA = LAND ? [70, 140, 830, 780] : [50, 196, 980, 640], CH = LAND ? [950, 140, 900, 780] : [50, 880, 980, 760];
    // 每页的取景：[中心 u, 中心 v, 可见宽]，单位是原页宽 640
    const VW = LAND ? [null,
      [[T1, [320, 414, 640]], [5.9, [320, 414, 640]], [6.7, [262, 350, 400]], [7.6, [262, 490, 440]]],
      [[T2, [320, 414, 640]], [11.9, [320, 414, 640]], [12.6, [240, 270, 400]], [15.4, [240, 270, 400]], [16, [240, 300, 390]], [18.5, [240, 300, 390]], [19, [240, 330, 380]]],
      [[T3, [320, 414, 640]], [20.9, [320, 414, 640]], [21.6, [275, 232, 460]]]]
      : [null,
        [[T1, [320, 330, 640]], [5.8, [320, 330, 640]], [6.6, [250, 340, 450]], [7.6, [320, 488, 640]]],
        [[T2, [320, 330, 640]], [11.9, [320, 330, 640]], [12.6, [240, 270, 420]], [18.5, [240, 280, 410]], [19, [240, 300, 400]]],
        [[T3, [320, 330, 640]], [20.9, [320, 330, 640]], [21.6, [272, 212, 460]]]];
    const HL = [null,
      [[122, 298, 350, 312, 6.2], [122, 668, 350, 682, 7.6], ...[369, 433, 510, 535, 548].map((y, k) => [122, y - 7, k === 1 ? 272 : 410, y + 6, 9.05 + k * .22, 1])],
      [[62, 203, 418, 219, 12.4], [62, 287, 418, 303, 15.9], [62, 357, 418, 373, 18.75, 1]],
      [[80, 147, 150, 188, 21.2], [298, 160, 348, 190, 24.8, 1], [378, 138, 436, 190, 27.8]]];
    const PT = [T1, T2, T3, T4];
    const view = k => keyAt(VW[k], t), spot = (k, u, v) => { const [cu, cv, uw] = view(k), z = PA[2] / uw; return [PA[0] + PA[2] / 2 + (u - cu) * z, PA[1] + PA[3] / 2 + (v - cv) * z]; };
    const page = (k, x, y, w, h, vw) => { const m = im[k], [cu, cv, uw] = vw, z = w / uw, px = 640 * z, py = px * m.height / m.width; ctx.save(); rr(ctx, x, y, w, h, 14); ctx.clip(); ctx.fillStyle = '#fff'; ctx.fillRect(x, y, w, h); const X = x + w / 2 - cu * z, Y = y + h / 2 - cv * z; ctx.drawImage(m, X, Y, px, py);
      ctx.globalCompositeOperation = 'multiply'; for (const [a, b, c, d, at, red] of HL[k] || []) { const q = eOutCubic(inv(at, at + .45, t)); if (q > 0) { ctx.fillStyle = red ? '#FFB2A6' : YE; ctx.fillRect(X + (a - 4) * z, Y + (b - 2) * z, (c - a + 8) * z * q, (d - b + 4) * z); } } ctx.restore(); };

    // ---------- 开场：封面，三页从里面抽出来；第一页飞进原页窗口 ----------
    if (t < T1 + .75) {
      const out = eInOutCubic(inv(T1 - .25, T1 + .45, t)), fan = eInOutCubic(inv(2.35, 3.5, t)), ph = LAND ? 820 : 900, pw = ph * .777, cx = LAND ? 1330 : 540, cy = LAND ? 545 : 1090;
      const X = LAND ? 100 : 60, Y = LAND ? 0 : -85, e = p(-.3, .6); ctx.save(); ctx.translate(-out * 1100, 0); tx('1969', X, Y + (LAND ? 360 : 380), LAND ? 230 : 270, CO); tx('阿波罗 11 号', X, Y + (LAND ? 500 : 530), LAND ? 96 : 104); const q = p(2.6); const wd = LAND ? 500 : 560; ctx.fillStyle = YE; ctx.fillRect(X - 10, Y + (LAND ? 590 : 565), wd * q, LAND ? 120 : 130); ctx.save(); ctx.beginPath(); ctx.rect(X - 10, 0, wd * q, H); ctx.clip(); tx('只看三页', X + 12, Y + (LAND ? 688 : 668), LAND ? 110 : 124); ctx.restore(); ctx.restore();
      for (const k of [3, 2, 1, 0]) { ctx.save(); const sp = LAND ? 290 : 272, dx = k ? lerp(0, (k - 2) * sp + (LAND ? 40 : 0), fan) : lerp(0, LAND ? -60 : 0, fan), dy = k ? lerp(0, LAND ? 0 : 170, fan) : lerp(0, LAND ? 1100 : 1400, eInCubic(inv(2.3, 3.0, t))), rot = k ? lerp(0, (k - 2) * .11, fan) : -.03 * (1 - fan); const sc = k ? lerp(1, FS, fan) : 1;
        if (k === 1 && out > 0) { ctx.restore(); continue; }
        ctx.translate(cx + dx + (k > 1 ? out * 1500 : 0), cy + dy); ctx.rotate(rot); ctx.scale(sc, sc); shadow(() => box(-pw / 2, -ph / 2, pw, ph, 6, '#fff'), 46, .22); ctx.drawImage(im[k], -pw / 2, -ph / 2, pw, ph); if (k) { const b = pb(3.3 + k * .15); ctx.scale(b, b); box(-70, -ph / 2 + 40, 140, 140, 70, CO); tx(k, 0, -ph / 2 + 148, 104, '#fff', 'center'); } ctx.restore(); }
    }

    // ---------- 顶部三步进度 ----------
    const hd = eOutCubic(inv(T1 - .1, T1 + .4, t)) * (1 - eInCubic(inv(T4 - .2, T4 + .15, t)));
    if (hd > 0) { ctx.save(); ctx.translate(0, (hd - 1) * 200); const names = ['看时间', '看燃料', '看余量'], x0 = LAND ? 70 : 50, tw = W - x0 * 2, gp = 24, w = (tw - gp * 2) / 3, y = LAND ? 34 : 60, h = LAND ? 76 : 100;
      names.forEach((n, k) => { const a = PT[k], b = PT[k + 1], on = t >= a - .05 && t < b - .05, done = t >= b - .05, x = x0 + k * (w + gp); box(x, y, w, h, h / 2, done ? '#C9D7FF' : '#E3EAF9'); if (on) { ctx.save(); rr(ctx, x, y, w, h, h / 2); ctx.clip(); ctx.fillStyle = CO; ctx.fillRect(x, y, w * smooth(a - .05, a + .4, t), h); ctx.restore(); } tx(`${k + 1}  ${n}`, x + w / 2, y + h * .5 + (LAND ? 17 : 19), LAND ? 46 : 52, on && t > a + .2 ? '#fff' : done ? CO : MU, 'center'); }); ctx.restore(); }

    // ---------- 原页窗口：换页时旧页向左抽走，新页从下面推上来 ----------
    for (const k of [1, 2, 3]) {
      const a = PT[k - 1], b = PT[k]; if (t < a - .3 || t > b + .5) continue;
      const i = eInOutCubic(inv(a - .25, a + .45, t)), o = eInCubic(inv(b - .25, b + .12, t)); let x = PA[0], y = PA[1], w = PA[2], h = PA[3], r = 0;
      if (k === 1) { const ph = (LAND ? 820 : 900) * FS, pw = ph * .777, cx = LAND ? 1330 - 290 + 40 : 540 - 272, cy = LAND ? 545 : 1260; x = lerp(cx - pw / 2, x, i); y = lerp(cy - ph / 2, y, i); w = lerp(pw, w, i); h = lerp(ph, h, i); r = lerp(-.11, 0, i); } else y += (1 - i) * H;
      ctx.save(); ctx.translate(x + w / 2 - o * (PA[0] + PA[2] + 90), y + h / 2); ctx.rotate(r - o * .06); shadow(() => box(-w / 2, -h / 2, w, h, 14, '#fff')); page(k, -w / 2, -h / 2, w, h, view(k)); ctx.lineWidth = 5; ctx.strokeStyle = INK; rr(ctx, -w / 2, -h / 2, w, h, 14); ctx.stroke(); ctx.restore();
    }

    // ---------- 讲义窗口 ----------
    const card = (a, b, fn) => { if (t < a - .1 || t > b + .2) return; const i = eOutCubic(inv(a, a + .55, t)), o = eInCubic(inv(b - .25, b + .12, t)); ctx.save(); ctx.translate((1 - i) * (LAND ? 1000 : 0) + o * (W + 60 - CH[0]), (1 - i) * (LAND ? 0 : 1100)); shadow(() => box(...CH, 26, '#fff')); ctx.translate(CH[0], CH[1]); fn(CH[2], CH[3]); ctx.restore(); };
    const fly = (k, u, v, lx, ly, a, c = CO) => { const q = inv(a, a + .55, t); if (q <= 0 || q >= 1) return; const [x0, y0] = spot(k, u, v), x1 = CH[0] + lx, y1 = CH[1] + ly, e = eInOutCubic(q), pt = z => [lerp(x0, x1, z), lerp(y0, y1, z) - Math.sin(z * Math.PI) * 130]; for (let i = 7; i >= 0; i--) { const z = clamp(e - i * .035), [x, y] = pt(z); ctx.globalAlpha = (1 - i / 8) * .9; ctx.fillStyle = c; ctx.beginPath(); ctx.arc(x, y, 22 - i * 2, 0, TAU); ctx.fill(); } ctx.globalAlpha = 1; };
    // 一：时间线，报警插在它发生的那一刻
    const TL = { x: 70, w: CH[2] - 140, y: LAND ? 660 : 640 }, X = m => TL.x + TL.w * m / (12 + 35 / 60), AL = [['1202', 5, 17, 1], ['1202', 5, 57, 0], ['1201', 9, 13, 2], ['1202', 9, 38, 1], ['1202', 9, 53, 0]];
    card(T1 + .1, T2, (w, h) => { const g = eInOutCubic(inv(7.9, 9.0, t)), se = Math.round(755 * g), al = AL.filter((_, k) => t > 9.55 + k * .22).length, up = eInOutCubic(inv(9.2, 9.6, t));
      const n1 = String(Math.floor(se / 60)), n2 = String(se % 60).padStart(2, '0'), z = LAND ? 126 : 142; let x = 66; const y = LAND ? 190 : 190; x += tx(n1, x, y, z, INK) + 8; x += tx('分', x, y, z * .5, INK) + 18; x += tx(n2, x, y, z, INK) + 8; tx('秒', x, y, z * .5, INK); tx('从点火到落地', 70, y + 72, 52, MU);
      if (al) { const e = pb(9.5); ctx.save(); ctx.translate(w - 66, y); ctx.scale(e, e); tx(al, -z * 1.2, 0, z * 1.15, RED, 'right'); tx('次报警', 0, 0, z * .37, RED, 'right'); ctx.restore(); }
      box(TL.x, TL.y - 14, TL.w, 28, 14, '#E3EAF9'); box(TL.x, TL.y - 14, Math.max(28, TL.w * g), 28, 14, CO); for (const [m, q, a, al2] of [[0, '点火', 6.6, 'left'], [12 + 35 / 60, '落地', 8.8, 'right']]) { const e = pb(a); if (e > 0) { ctx.fillStyle = CO; ctx.beginPath(); ctx.arc(X(m), TL.y, 30 * e, 0, TAU); ctx.fill(); ctx.globalAlpha = clamp(e); tx(q, al2 === 'left' ? X(m) - 30 : X(m) + 30, TL.y + 88, 56, CO, al2); ctx.globalAlpha = 1; } }
      AL.forEach(([c, m, q, lv], k) => { const e = pb(9.55 + k * .22); if (e <= 0) return; const px = X(m + q / 60), hh = (90 + lv * 84) * e, y1 = TL.y - 14 - hh; ctx.strokeStyle = RED; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(px, TL.y); ctx.lineTo(px, y1); ctx.stroke(); const bw = 228; box(px - bw, y1 - 36, bw + 3, 72, 10, RED); tx(c, px - bw + 14, y1 + 16, 42, '#fff'); tx(`${m}:${String(q).padStart(2, '0')}`, px - 12, y1 + 14, 36, '#FFD9D2', 'right', 700); }); });
    if (t > T1 + 1 && t < T2) { fly(1, 200, 305, X(0), TL.y, 6.35); fly(1, 200, 675, X(12.58), TL.y, 7.9); [369, 433, 510, 535, 548].forEach((y, k) => fly(1, 150, y, X(AL[k][1] + AL[k][2] / 60), TL.y - 60, 9.1 + k * .22, RED)); }
    // 二：三根柱子，按同一比例
    const B = [[18184, '加注', CO, 13.0], [17414, '用掉', '#A9B6D3', 16.4], [770, '剩下', RED, 19.05]], bs = LAND ? 610 : 590, bh = LAND ? 440 : 420, bx = k => CH[2] * (.19 + k * .31);
    card(T2 + .1, T3, (w, h) => { ctx.fillStyle = INK; ctx.fillRect(50, bs, w - 100, 6); B.forEach(([v, n, c, a], k) => { const e = eOutCubic(inv(a, a + .7, t)), y = bs - v / 18184 * bh * e, bw = 200; if (t < a - .7) { tx(n, bx(k), bs + 84, 58, '#C5CFE4', 'center'); return; } box(bx(k) - bw / 2, y, bw, bs - y, 0, c); tx(n, bx(k), bs + 84, 58, k === 2 ? RED : INK, 'center'); if (e > 0) { const big = k === 2 ? eOutBack(inv(a, a + .5, t), 1.4) : 1; tx(Math.round(v * e).toLocaleString('en-US'), bx(k), y - 28, (k === 2 ? 150 : 74) * big, k === 2 ? RED : k ? '#63719A' : CO, 'center'); } }); tx('单位：磅', w - 50, bs + (LAND ? 146 : 150), 40, MU, 'right', 700); });
    if (t > T2 + .6 && t < T3) { fly(2, 395, 211, bx(0), bs - 40, 12.5); fly(2, 395, 295, bx(1), bs - 40, 15.95, '#7E8DB4'); fly(2, 397, 365, bx(2), bs - 20, 18.6, RED); }
    // 三：余量条，从 116 秒往 0 烧
    const GX = 60, GW = CH[2] - 120, GY = LAND ? 420 : 410, GH = 130, sx = q => GX + GW * (1 - q / 116);
    card(T3 + .1, T4, (w, h) => { const d = eInOutCubic(inv(25.0, 26.2, t)), rem = lerp(116, 45, d), f = eInOutCubic(inv(29.2, 29.8, t)), show = p(22.85);
      const z = LAND ? 230 : 250, last = t > 29.1, num = last ? 25 : Math.round(rem), pop = last ? lerp(.7, 1, pb(29.1)) : 1; ctx.save(); ctx.globalAlpha = show; ctx.translate(60, LAND ? 250 : 250); ctx.scale(pop, pop); const nw = tx(num, 0, 0, z, last ? RED : INK); tx('秒', nw + 16, 0, z * .42, last ? RED : INK); ctx.restore(); const lab = last ? '离决断只差' : num < 100 ? '关机时还剩' : '还能烧'; ctx.globalAlpha = show; tx(lab, w - 60, LAND ? 246 : 246, 60, last ? RED : MU, 'right'); ctx.globalAlpha = 1;
      const q = eOutCubic(inv(21.9, 22.7, t)); box(GX, GY, GW, GH, 12, '#E3EAF9'); ctx.save(); rr(ctx, GX, GY, GW, GH, 12); ctx.clip(); ctx.fillStyle = CO; const l = sx(rem); ctx.fillRect(l, GY, (GX + GW - l) * (d > 0 ? 1 : q), GH); if (f > 0) { ctx.fillStyle = RED; ctx.fillRect(sx(45), GY, (sx(20) - sx(45)) * f, GH); } ctx.restore();
      const tick = (v, n, a, c, dy, al) => { const e = p(a); if (e <= 0) return; const x = sx(v); ctx.globalAlpha = e; ctx.fillStyle = c; ctx.fillRect(x - 4, GY - 20, 8, GH + 20 + dy); tx(n, al === 'left' ? x - 4 : al === 'right' ? x + 4 : x, GY + GH + dy + 58, 50, c, al); ctx.globalAlpha = 1; };
      tick(116, '灯亮 116', 21.95, INK, 26, 'left'); tick(45, '关机 45', 25.9, INK, 26, 'center'); tick(20, '必须决断 20', 28.1, RED, 112, 'center'); });
    if (t > T3 + .6 && t < T4) { fly(3, 115, 168, sx(116) + 20, GY + 60, 21.4); fly(3, 323, 175, sx(45), GY + 60, 25.4); fly(3, 407, 165, sx(20), GY + 60, 27.75, RED); }

    // ---------- 收尾：三张总结卡 ----------
    if (t > T4 - .05) { const C = [['5', '次报警', '12 分 35 秒里'], ['770', '磅', '落地时剩的燃料'], ['25', '秒', '离必须决断']]; const e0 = p(T4, .5); tx('三页，读完一次登月', W / 2, (LAND ? 175 : 260) - (1 - e0) * 200, LAND ? 104 : 98, INK, 'center');
      C.forEach(([n, u, d], k) => { const e = eOutBack(inv(T4 + .05 + k * .12, T4 + .6 + k * .12, t), .8), w = LAND ? 560 : 960, h = LAND ? 660 : 440, x = LAND ? 70 + k * 610 : 60, y = (LAND ? 260 : 370) + (LAND ? 0 : k * 480) + (1 - e) * 1300; shadow(() => box(x, y, w, h, 26, '#fff')); const V = [[262, LAND ? 520 : 525, LAND ? 330 : 330], [240, 365, 380], [290, 175, 400]][k], iw = LAND ? w : 400, ih = LAND ? 250 : h; page(k + 1, x, y, iw, ih, V); ctx.fillStyle = [CO, CO, CO][k]; if (LAND) ctx.fillRect(x, y + 250, w, 8); else ctx.fillRect(x + 400, y, 8, h);
        const X0 = LAND ? x + 44 : x + 456, Y0 = LAND ? y + 480 : y + 255; const nw = tx(n, X0, Y0, LAND ? 210 : 210, RED); tx(u, X0 + nw + 14, Y0, 62, RED); tx(d, X0, Y0 + 104, 58, INK); }); }

    // ---------- 字幕 ----------
    const q = cueAt(s.A, t); if (q && t < T4) { const z = LAND ? 54 : 62, y = LAND ? 1016 : 1762; ctx.font = `900 ${z}px ${F}`; const w = ctx.measureText(q.text).width; box(W / 2 - w / 2 - 40, y - z * .5 - (LAND ? 26 : 34), w + 80, z + (LAND ? 26 : 36), 16, INK); tx(q.text, W / 2, y + z * .3 - (LAND ? 7 : 8), z, '#fff', 'center'); }
  },
});
