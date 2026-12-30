// T-033 实物使用与对比测评：暗场影棚里两台设备左右对峙，微距图压着等比例的厚度截面，四行参数从中线向两侧拉开，赢的一侧亮灯，最后各给一句该选谁
// 素材：照片（两台无标道具的多视角图和微距图）；数据（参数 CSV）；旁白；配乐 CC0
scene({
  id: 'T-033',
  name: '实物使用与对比测评',
  dur: 14.4,
  still: 9.0,
  fonts: ["900 60px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "400 60px 'Bebas Neue'"],
  text: '移动办公选轻薄本还是平板加手写笔同条件对比厚度毫米强在多窗口与续航胜在便携手绘批注按场景不盲选原生桌面受限分屏低延迟压感需外接重量久坐干活随身带画小时克',

  async init() {
    const A = await loadAssets(), rows = parseCSV(await loadText('compare_specs.csv')), I = {};
    for (const [k, f] of [['lap', 'laptop_34.png'], ['tab', 'tablet_front.png'], ['lm', 'laptop_macro.jpg'], ['tm', 'tablet_macro.jpg']]) I[k] = await loadImage(f);
    // 地面倒影用的翻转图：越往下越淡
    const flip = im => { const c = mk(im.width, im.height), g = c.getContext('2d'); g.translate(0, im.height); g.scale(1, -1); g.drawImage(im, 0, 0); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'destination-in'; const l = g.createLinearGradient(0, 0, 0, im.height * .5); l.addColorStop(0, 'rgba(0,0,0,.42)'); l.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = l; g.fillRect(0, 0, im.width, im.height); return c; };
    const grain = mk(256, 256), g = grain.getContext('2d'), d = g.createImageData(256, 256), R = mulberry32(7); for (let i = 0; i < d.data.length; i += 4) { d.data[i] = d.data[i + 1] = d.data[i + 2] = R() * 255; d.data[i + 3] = 13; } g.putImageData(d, 0, 0);
    return { A, I, rl: flip(I.lap), rt: flip(I.tab), grain, v: k => rows.find(r => r.metric.includes(k)) };
  },

  draw(ctx, t, s) {
    const { I } = s, F = "'Noto Sans SC'", N = "'Bebas Neue'", GOLD = '#E9B98A', ICE = '#8FC9F5', WHITE = '#F7F2EC', MUTE = '#8E857E';
    const T1 = 3.45, T2 = 6.72, T3 = 9.12, T4 = 11.38;
    const mac = eInOutCubic(inv(T1 - .3, T1 + .35, t)) * (1 - eInOutCubic(inv(T2 - .3, T2 + .3, t))), tab = eInOutCubic(inv(T2 - .1, T2 + .55, t)) * (1 - eInOutCubic(inv(T4 - .38, T4 + .1, t))), fin = eInOutCubic(inv(T4 - .05, T4 + .6, t)), gone = 1 - inv(T4 - .4, T4 - .15, t);
    const winL = smooth(T2 + .3, T2 + .8, t) * (1 - smooth(T3 - .1, T3 + .3, t)), winT = smooth(T3 + .1, T3 + .6, t) * (1 - smooth(T4 - .1, T4 + .3, t));
    const txt = (q, x, y, z, c = WHITE, al = 'center', f = F, w = 900) => { ctx.font = `${w} ${z}px ${f}`; ctx.fillStyle = c; ctx.textAlign = al; ctx.textBaseline = 'alphabetic'; ctx.fillText(q, x, y); return ctx.measureText(q).width; };
    const pop = (a, fn, d = .4) => { const p = eOutCubic(inv(a, a + d, t)); if (p > 0) { ctx.save(); ctx.globalAlpha *= p; ctx.translate(0, (1 - p) * 26); fn(p); ctx.restore(); } };
    // ---------- 影棚：炭黑墙、左右两盏色光、地面 ----------
    ctx.fillStyle = '#12100F'; ctx.fillRect(0, 0, W, H);
    const FLOOR = LAND ? 800 : 0, lamp = (x, y, r, c, a) => { const g = ctx.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(c, a)); g.addColorStop(1, rgba(c, 0)); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); };
    const gl = .42 + .22 * winL - .2 * winT, gt = .36 + .24 * winT - .18 * winL;
    if (LAND) { lamp(430, 420, 760, [214, 140, 82], gl); lamp(1490, 420, 760, [74, 134, 190], gt); } else { const q = tab; lamp(lerp(540, 270, q), lerp(560, 380, q), 700, [214, 140, 82], gl); lamp(lerp(540, 810, q), lerp(1290, 380, q), 700, [74, 134, 190], gt); }
    // ---------- 两台设备 ----------
    const dev = (im, rf, x, base, w, a, br) => { const h = w * im.height / im.width; ctx.save(); ctx.globalAlpha = a; ctx.imageSmoothingQuality = 'high'; const sh = ctx.createRadialGradient(x, 0, 0, x, 0, w * .52); sh.addColorStop(0, 'rgba(0,0,0,.75)'); sh.addColorStop(1, 'rgba(0,0,0,0)'); ctx.save(); ctx.translate(0, base); ctx.scale(1, .13); ctx.fillStyle = sh; ctx.fillRect(x - w, -w, w * 2, w * 2); ctx.restore(); ctx.drawImage(rf, x - w / 2, base - h * .035, w, h); ctx.filter = `brightness(${br})`; ctx.drawImage(im, x - w / 2, base - h, w, h); ctx.restore(); };
    const e0 = eOutExpo(inv(0, 1, t)), e1 = eOutExpo(inv(.12, 1.1, t)), dr = Math.sin(t * .5) * 8, bL = 1.28 + .2 * winL - .5 * winT, bT = 1.5 + .35 * winT - .6 * winL, da = 1 - mac;
    if (da > .01) {
      if (LAND) {
        const lx = lerp(lerp(490, 285, tab), 480, fin), ly = lerp(lerp(810, 700, tab), 830, fin), lw = lerp(lerp(740, 510, tab), 660, fin), rx = lerp(lerp(1430, 1630, tab), 1450, fin), rw = lerp(lerp(620, 450, tab), 520, fin), ry = lerp(lerp(810, 700, tab), 830, fin);
        dev(I.lap, s.rl, lx - (1 - e0) * 500 + dr, ly, lw * (1 + winL * .05), da, bL); dev(I.tab, s.rt, rx + (1 - e1) * 500 - dr, ry, rw * (1 + winT * .05), da, bT);
      } else {
        const lx = lerp(lerp(560, 275, tab), 600, fin), ly = lerp(lerp(920, 640, tab), 880, fin), lw = lerp(lerp(760, 490, tab), 640, fin), rx = lerp(lerp(500, 815, tab), 790, fin), ry = lerp(lerp(1500, 640, tab), 1610, fin), rw = lerp(lerp(540, 420, tab), 490, fin);
        dev(I.lap, s.rl, lx - (1 - e0) * 700 + dr, ly, lw * (1 + winL * .05), da, bL); dev(I.tab, s.rt, rx + (1 - e1) * 700 - dr, ry, rw * (1 + winT * .05), da, bT);
      }
    }
    // ---------- 一：对峙 ----------
    const o0 = 1 - eInCubic(inv(T1 - .4, T1 - .1, t));
    if (o0 > 0) { ctx.save(); ctx.globalAlpha = o0;
      if (LAND) { txt('轻薄本', 470, 150, 104, GOLD); txt('平板 + 手写笔', 1430, 150, 104, ICE); pop(.45, p => { ctx.save(); ctx.translate(965, 520); ctx.scale(lerp(1.8, 1, p), lerp(1.8, 1, p)); txt('VS', 0, 60, 190, WHITE, 'center', N, 400); ctx.restore(); }); }
      else { txt('轻薄本', 70, 210, 130, GOLD, 'left'); txt('平板 + 手写笔', 1010, 1610, 116, ICE, 'right'); pop(.45, p => { ctx.save(); ctx.translate(880, 900); ctx.scale(lerp(1.8, 1, p), lerp(1.8, 1, p)); txt('VS', 0, 60, 200, WHITE, 'center', N, 400); ctx.restore(); }); }
      ctx.restore(); }
    // ---------- 二：微距 + 等比例厚度 ----------
    if (mac > .001) {
      const pane = (k, im, x, y, w, h, spec, name, col) => {
        const off = (k ? 1 : -1) * (1 - mac), z = 1.03 + (t - T1) * .02; ctx.save(); ctx.translate(LAND ? 0 : off * W, LAND ? off * H : 0); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
        ctx.fillStyle = '#12100F'; ctx.fillRect(x, y, w, h); const ih = LAND ? h * .72 : h * .66, q = Math.max(w, ih) * z; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, ih); ctx.clip(); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(im, x + (w - q) * (k ? .2 : .3), y + (ih - q) * (k ? .15 : .35), q, q); ctx.restore(); ctx.fillStyle = k ? 'rgba(20,34,48,.22)' : 'rgba(48,28,12,.22)'; ctx.fillRect(x, y, w, ih);
        const g = ctx.createLinearGradient(0, y + ih * .42, 0, y + ih); g.addColorStop(0, 'rgba(18,16,15,0)'); g.addColorStop(1, '#12100F'); ctx.fillStyle = g; ctx.fillRect(x, y + ih * .42, w, ih * .58 + 2);
        // 截面：1 毫米画成同样多的像素，两边可以直接比
        const mm = LAND ? 13.5 : 14.5, th = spec * mm, by = y + (LAND ? 930 : 838), bw = w - (LAND ? 160 : 140), grow = eOutCubic(inv(T1 + .25 + k * .25, T1 + .95 + k * .25, t)), bx = x + (LAND ? 80 : 70);
        const m = ctx.createLinearGradient(0, by - th, 0, by); m.addColorStop(0, '#FFF6EC'); m.addColorStop(.16, col); m.addColorStop(1, k ? '#33536D' : '#7A5535'); ctx.fillStyle = m; rr(ctx, bx, by - th, bw * grow, th, Math.min(26, th * .3)); ctx.fill();
        ctx.fillStyle = WHITE; ctx.fillRect(bx, by - th - 14, bw * grow, 3); ctx.fillRect(bx, by + 11, bw * grow, 3);
        pop(T1 + .45 + k * .25, () => { const y0 = by - 13.5 * 11.3 - (LAND ? 50 : 44); const ww = txt(spec.toFixed(1), bx - 6, y0, LAND ? 260 : 270, WHITE, 'left', N, 400); txt('mm', bx + ww + 14, y0, 62, col, 'left'); txt(name, x + w - (LAND ? 80 : 70), y0, 72, col, 'right'); });
        ctx.restore();
      };
      const th = s.v('厚度');
      if (LAND) { pane(0, I.lm, 0, 0, 957, H, th.laptop_val, '轻薄本', GOLD); pane(1, I.tm, 963, 0, 957, H, th.tablet_val, '平板', ICE); } else { pane(0, I.lm, 0, 0, W, 867, th.laptop_val, '轻薄本', GOLD); pane(1, I.tm, 0, 873, W, 867, th.tablet_val, '平板', ICE); ctx.save(); ctx.globalAlpha = mac; ctx.fillStyle = '#12100F'; ctx.fillRect(0, 1740, W, 180); ctx.restore(); }
    }
    // ---------- 三：四行参数，从中线往两边拉开 ----------
    if (tab > .001) {
      ctx.save(); ctx.globalAlpha = tab * gone; const b = s.v('续航'), w = s.v('重量');
      const R = [['多窗口', '原生桌面', '受限分屏', 1, .55, 0, T2 + .1], ['续航', b.laptop_val + ' h', b.tablet_val + ' h', 1, b.tablet_val / b.laptop_val, 0, T2 + 1.15], ['重量', '1,240 g', w.tablet_val + ' g', 1, w.tablet_val / w.laptop_val, 1, T3 + .1], ['手绘批注', '需外接板', '压感手写笔', .45, 1, 1, T3 + 1.05]];
      const cx = W / 2, hw = LAND ? 370 : 470, y0 = LAND ? 150 : 800, dy = LAND ? 188 : 205;
      R.forEach((q, i) => { ctx.fillStyle = 'rgba(255,255,255,.05)'; ctx.fillRect(cx - hw, y0 + i * dy + 20, hw * 2, LAND ? 74 : 84); });
      R.forEach(([n, a, c, va, vc, win, at], i) => pop(at, () => { const y = y0 + i * dy, g = eOutCubic(inv(at + .1, at + .75, t)), hN = LAND ? 74 : 84, on = smooth(at + .35, at + .65, t);
        txt(n, cx, y, LAND ? 50 : 56, WHITE); const yb = y + 20; ctx.fillStyle = 'rgba(255,255,255,.07)'; ctx.fillRect(cx - hw, yb, hw * 2, hN);
        const cl = win ? `rgba(233,185,138,${lerp(.75, .28, on)})` : GOLD, cr = win ? ICE : `rgba(143,201,245,${lerp(.75, .28, on)})`; ctx.fillStyle = cl; ctx.fillRect(cx - 3 - (hw - 3) * va * g, yb, (hw - 3) * va * g, hN); ctx.fillStyle = cr; ctx.fillRect(cx + 3, yb, (hw - 3) * vc * g, hN);
        const f = q => /^[\d,.]+ \w$/.test(q), put = (q, x, al, dark) => { const col = dark ? '#17120E' : WHITE, z = LAND ? 70 : 80, Y = yb + hN * .84; if (!f(q)) return txt(q, x, yb + hN * .72, LAND ? 44 : 48, col, al); const [v, u] = q.split(' '); ctx.font = `400 ${z}px ${N}`; const wv = ctx.measureText(v).width; ctx.font = `900 ${z * .6}px ${F}`; const wu = ctx.measureText(u).width, xx = al === 'left' ? x : x - wv - wu - 10; txt(v, xx, Y, z, col, 'left', N, 400); txt(u, xx + wv + 10, Y - 2, z * .6, col, 'left'); }; put(a, cx - 24, 'right', !win); put(c, cx + 24, 'left', win); }));
      ctx.restore();
      ctx.save(); ctx.globalAlpha = tab * gone; if (LAND) { txt('轻薄本', 285, 170, 76, winT > .5 ? MUTE : GOLD); txt('平板', 1640, 170, 76, winL > .5 ? MUTE : ICE); } else { txt('轻薄本', 280, 160, 88, winT > .5 ? MUTE : GOLD); txt('平板', 815, 160, 88, winL > .5 ? MUTE : ICE); } ctx.restore();
    }
    // ---------- 四：各给一句 ----------
    if (fin > .001) { ctx.save(); ctx.globalAlpha = fin;
      if (LAND) { pop(T4 + .1, () => { txt('坐下来干活', 480, 150, 104); txt('选轻薄本', 480, 232, 58, GOLD); }); pop(T4 + .5, () => { txt('随身带着画', 1450, 150, 104); txt('选平板 + 手写笔', 1450, 232, 58, ICE); }); ctx.fillStyle = 'rgba(255,255,255,.22)'; const h = 720 * fin; ctx.fillRect(W / 2 - 1.5, 460 - h / 2, 3, h); }
      else { pop(T4 + .1, () => { txt('坐下来干活', 70, 210, 124, WHITE, 'left'); txt('选轻薄本', 70, 306, 68, GOLD, 'left'); }); pop(T4 + .5, () => { txt('随身带着画', 70, 1070, 124, WHITE, 'left'); txt('选平板', 70, 1170, 68, ICE, 'left'); txt('+ 手写笔', 70, 1256, 68, ICE, 'left'); }); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fillRect(70, 925, 940 * fin, 3); }
      ctx.restore(); }
    // 颗粒、字幕
    ctx.fillStyle = ctx.createPattern(s.grain, 'repeat'); ctx.save(); ctx.translate(-hash1(Math.floor(t * 30)) * 200, -hash1(Math.floor(t * 30) + 9) * 200); ctx.fillRect(0, 0, W + 256, H + 256); ctx.restore();
    const cg = ctx.createLinearGradient(0, H - (LAND ? 170 : 300), 0, H); cg.addColorStop(0, 'rgba(18,16,15,0)'); cg.addColorStop(.55, 'rgba(18,16,15,.86)'); cg.addColorStop(1, 'rgba(18,16,15,.95)'); ctx.fillStyle = cg; ctx.fillRect(0, H - (LAND ? 170 : 300), W, 300);
    const c = cueAt(s.A, t); if (c) { ctx.save(); ctx.globalAlpha = eOutCubic(clamp((t - c.t0) / .2)); txt(c.text, W / 2, LAND ? H - 44 : H - 108, LAND ? 50 : 60, WHITE); ctx.restore(); }
  },
});
