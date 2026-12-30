// 四段生成的家庭录像贴进一本代码画的旧相册：翻页、镜头推进照片、颜色从车上的红布条漫开、人动几秒、再定格回照片。
// G-066 一辆自行车，三代人：1979 爷爷推新车、1985 爸爸坐后座、2006 我坐车梁、今天车还在院子里。素材见 assets.json。
scene({
  id: 'G-066',
  name: '一辆自行车，三代人',
  dur: 34,
  still: 14.2,
  fonts: ['150px "Ma Shan Zheng"'],
  text: '相册一辆自行车，三代人1979198520062026年今天爷爷买了辆新车爸爸坐在后座我坐在车梁上车还停在院子里',

  async init() {
    const Q = await Promise.all([1, 2, 3, 4].map(i => loadImage(`q${i}.jpg`)));
    const V = await Promise.all([1, 2, 3, 4].map(i => loadVideo(`v${i}.mp4`)));
    // 四张照片：年份、说明、老照片的褪色方式、红布条在照片里的位置（颜色从这里漫开）、录像用哪一段
    const P = [
      { y: '1979', c: '爷爷买了辆新车', f: 'grayscale(1) sepia(.22) contrast(.9) brightness(1.06)', red: [.55, .55], deckle: 1 },
      { y: '1985', c: '爸爸坐在后座', f: 'grayscale(1) sepia(.12) contrast(.95) brightness(1.04)', red: [.58, .57], deckle: 1 },
      { y: '2006', c: '我坐在车梁上', f: 'saturate(.62) sepia(.24) contrast(.86) brightness(1.1)', red: [.58, .57], deckle: 0 },
      { y: '今天', c: '车还停在院子里', f: 'none', red: [.58, .53], deckle: 0 },
    ];
    // 页面尺寸（相册单位）和照片位置，横竖两版各排各的
    const PW = 1000, PH = LAND ? 1010 : 1620;
    const box = LAND ? [92, 172, 816, 612] : [70, 300, 860, 645];

    // 黑卡纸：细纤维 + 受光不匀
    const R = mulberry32(66), k = 1.5, card = mk(PW * k, PH * k), g = card.getContext('2d');
    g.scale(k, k);
    g.fillStyle = '#2b2723'; g.fillRect(0, 0, PW, PH);
    for (let i = 0; i < 9000; i++) {
      const a = R() * TAU, l = 4 + R() * 16, x = R() * PW, y = R() * PH;
      g.strokeStyle = R() < .5 ? `rgba(255,236,210,${R() * .05})` : `rgba(0,0,0,${R() * .12})`;
      g.lineWidth = .5 + R() * .7; g.beginPath(); g.moveTo(x, y); g.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
    }
    // 封面：酒红布纹、压凹的边线和书名
    const cover = mk(PW * k, PH * k), c = cover.getContext('2d'); c.scale(k, k);
    c.fillStyle = '#6d2420'; c.fillRect(0, 0, PW, PH);
    for (let y = 0; y < PH; y += 3) { c.fillStyle = `rgba(255,200,170,${.02 + R() * .05})`; c.fillRect(0, y, PW, 1.2); }
    for (let x = 0; x < PW; x += 3) { c.fillStyle = `rgba(20,0,0,${.04 + R() * .1})`; c.fillRect(x, 0, 1.2, PH); }
    const sg = c.createLinearGradient(0, 0, 90, 0); sg.addColorStop(0, 'rgba(0,0,0,.55)'); sg.addColorStop(.55, 'rgba(0,0,0,.05)'); sg.addColorStop(.7, 'rgba(0,0,0,.4)'); sg.addColorStop(1, 'rgba(0,0,0,0)');
    c.fillStyle = sg; c.fillRect(0, 0, 90, PH);
    const gold = (dx, col) => { c.strokeStyle = c.fillStyle = col; c.lineWidth = 3; c.strokeRect(140 + dx, 80 + dx, PW - 210, PH - 160); c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '150px "Ma Shan Zheng"'; c.fillText('相册', PW / 2 + 35 + dx, PH * .42 + dx); };
    gold(2.5, 'rgba(30,0,0,.6)'); gold(0, '#d9b36a');

    // 木桌面
    const wood = mk(W / 2, H / 2), w = wood.getContext('2d');
    w.fillStyle = '#8a6646'; w.fillRect(0, 0, wood.width, wood.height);
    const bw = SHORT / 2 * .42;
    for (let b = 0, y = 0; y < wood.height; b++, y += bw) {
      w.fillStyle = `rgba(${b % 2 ? '40,20,5' : '255,220,170'},${.05 + hash1(b) * .1})`; w.fillRect(0, y, wood.width, bw);
      for (let i = 0; i < 90; i++) {
        const yy = y + R() * bw, am = 1 + R() * 3, ph = R() * 9;
        w.strokeStyle = `rgba(50,26,8,${R() * .16})`; w.lineWidth = .4 + R(); w.beginPath();
        for (let x = 0; x <= wood.width; x += 24) w.lineTo(x, yy + Math.sin(x * .008 + ph) * am);
        w.stroke();
      }
      w.fillStyle = 'rgba(20,8,0,.55)'; w.fillRect(0, y, wood.width, 1.4);
    }

    const st = { Q, V, P, PW, PH, box, card, cover, wood, k };
    // 花边相纸：上下左右一圈小波浪
    st.paper = (g, x, y, w, h, m, deckle) => {
      g.beginPath();
      if (!deckle) { g.rect(x - m, y - m, w + 2 * m, h + 2 * m); return; }
      const X0 = x - m, Y0 = y - m, X1 = x + w + m, Y1 = y + h + m, n = 14;
      const seg = (ax, ay, bx, by, nx, ny) => { const L = Math.hypot(bx - ax, by - ay), c = Math.round(L / n); for (let i = 0; i < c * 4; i++) { const u = i / (c * 4), o = Math.abs(Math.sin(u * c * Math.PI)) * 4; g.lineTo(lerp(ax, bx, u) - nx * o, lerp(ay, by, u) - ny * o); } };
      g.moveTo(X0, Y0); seg(X0, Y0, X1, Y0, 0, -1); seg(X1, Y0, X1, Y1, 1, 0); seg(X1, Y1, X0, Y1, 0, 1); seg(X0, Y1, X0, Y0, -1, 0); g.closePath();
    };
    // 一张贴在页上的照片；src 可以是图、录像帧或已调好色的画布
    st.photo = (g, i, src, b, corners = true) => {
      const [x, y, w, h] = b, m = w * .03;
      g.save(); g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowBlur = 16; g.shadowOffsetY = 5;
      g.fillStyle = i === 3 ? '#fbfaf6' : '#eee5d2'; st.paper(g, x, y, w, h, m, P[i].deckle); g.fill(); g.restore();
      drawCover(g, src, x, y, w, h);
      const v = g.createLinearGradient(x, y, x + w, y + h); v.addColorStop(0, 'rgba(255,255,255,.09)'); v.addColorStop(.4, 'rgba(255,255,255,0)'); v.addColorStop(1, 'rgba(0,0,0,.08)');
      g.fillStyle = v; g.fillRect(x, y, w, h);
      if (corners) st.corners(g, b);
    };
    st.corners = (g, [x, y, w, h]) => {
      const m = w * .03 + 7, s = w * .085;
      for (const [cx, cy, sx, sy] of [[x - m, y - m, 1, 1], [x + w + m, y - m, -1, 1], [x - m, y + h + m, 1, -1], [x + w + m, y + h + m, -1, -1]]) {
        g.fillStyle = '#15120f'; g.beginPath(); g.moveTo(cx, cy); g.lineTo(cx + sx * s, cy); g.lineTo(cx, cy + sy * s); g.fill();
        g.strokeStyle = 'rgba(255,240,215,.28)'; g.lineWidth = 1.3; g.beginPath(); g.moveTo(cx + sx * s, cy); g.lineTo(cx, cy + sy * s); g.stroke();
      }
    };
    // 白铅笔写的年份和说明；p 是写到哪儿
    st.words = (g, i, p) => {
      if (p <= 0) return;
      g.save(); g.fillStyle = '#f3ead8'; g.textBaseline = 'alphabetic';
      const ln = (txt, x, y, size, a, b) => {
        g.font = `${size}px "Ma Shan Zheng"`; g.textAlign = 'left';
        const w = g.measureText(txt).width, q = inv(a, b, p);
        if (q <= 0) return;
        g.save(); g.beginPath(); g.rect(x - w / 2 - 12, y - size * 1.1, (w + 24) * q, size * 1.6); g.clip(); g.fillText(txt, x - w / 2, y); g.restore();
      };
      if (LAND) { ln(P[i].y, PW / 2, 470, 190, 0, .45); ln(P[i].c, PW / 2, 640, 92, .4, 1); }
      else { ln(P[i].y, PW / 2, 1150, 150, 0, .45); ln(P[i].c, PW / 2, 1300, 100, .4, 1); }
      g.restore();
    };
    // 每张照片的旧照片版（首帧、末帧）
    st.old = P.map((p, i) => [0, 1].map(() => { const m = mk(1440, 1080); return m; }));
    for (let i = 0; i < 4; i++) {
      const g0 = st.old[i][0].getContext('2d'); g0.filter = P[i].f; drawCover(g0, Q[i], 0, 0, 1440, 1080);
      const e = await videoAt(V[i], 3), g1 = st.old[i][1].getContext('2d'); g1.filter = P[i].f; drawCover(g1, e, 0, 0, 1440, 1080);
      if (i < 2) for (const cv of st.old[i]) {                // 折痕和小划痕
        const z = cv.getContext('2d'); z.filter = 'none'; const S = mulberry32(i + 5);
        for (let n = 0; n < 26; n++) { z.strokeStyle = `rgba(255,248,232,${.12 + S() * .3})`; z.lineWidth = .6 + S() * 1.2; const x = S() * 1440, y = S() * 1080; z.beginPath(); z.moveTo(x, y); z.lineTo(x + (S() - .5) * 26, y + S() * 60); z.stroke(); }
      }
    }
    st.tmp = mk(1440, 1080); st.now = mk(1440, 1080); st.page = mk(PW * k, PH * k); st.back = mk(PW * k, PH * k); st.sw = mk(8, 8);
    return st;
  },

  async draw(ctx, t, s, f) {
    const { PW, PH, box, P, k } = s;
    const T0 = [2.6, 9.6, 16.6, 23.6], END = 30.2, RATE = [1, .8, .8, 1];   // T0 是每张照片翻到面前的时刻；RATE 是录像快慢，骑车两段略放慢，定格时脸还朝着镜头
    const FL = .95;                                              // 一次翻页的时长
    const flips = [1.5, T0[1] - FL, T0[2] - FL, T0[3] - FL, END - FL];
    const flipP = i => eInOutCubic(inv(flips[i], flips[i] + FL, t));

    // ---- 这一刻每张照片的样子 ----
    let live = null;
    for (let i = 0; i < 4; i++) {
      const lt = t - T0[i];
      if (lt < 1.2 || lt > 6.1) continue;
      const g = s.now.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
      const v0 = 1.75, el = await videoAt(s.V[i], clamp(lt - v0, 0, 3.75) * RATE[i]);
      const bloom = i === 3 ? 1 : eInOutCubic(inv(1.25, 2.45, lt)), out = i === 3 ? 0 : smooth(5.45, 6.0, lt);
      g.drawImage(s.old[i][0], 0, 0);
      if (bloom > 0) {
        const m = s.tmp.getContext('2d'); m.globalCompositeOperation = 'source-over'; m.clearRect(0, 0, 1440, 1080);
        drawCover(m, lt < v0 ? s.Q[i] : el, 0, 0, 1440, 1080);
        if (bloom < 1) {
          const r = 40 + bloom * 1500, [rx, ry] = P[i].red, gr = m.createRadialGradient(rx * 1440, ry * 1080, 0, rx * 1440, ry * 1080, r);
          gr.addColorStop(0, '#000'); gr.addColorStop(.6, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
          m.globalCompositeOperation = 'destination-in'; m.fillStyle = gr; m.fillRect(0, 0, 1440, 1080);
        }
        g.drawImage(s.tmp, 0, 0);
      }
      if (out > 0) {                                             // 定格后颜色慢慢退回去
        g.save(); g.globalAlpha = out; g.filter = P[i].f; drawCover(g, el, 0, 0, 1440, 1080); g.restore();
      }
      live = i;
    }
    const pic = i => { const lt = t - T0[i]; if (i === live) return s.now; if (i === 3) return s.Q[3]; if (lt < 2) return s.old[i][0]; s.fz = s.fz || {}; return s.fz[i] || s.old[i][1]; };
    // 定格那一帧（3.75 秒处）做成旧照片，之后都用它
    for (let i = 0; i < 4; i++) if (t - T0[i] > 5.9 && !(s.fz && s.fz[i])) {
      s.fz = s.fz || {}; const c = mk(1440, 1080), g = c.getContext('2d'); g.filter = P[i].f; drawCover(g, await videoAt(s.V[i], 3.75 * RATE[i]), 0, 0, 1440, 1080); s.fz[i] = c;
    }

    // ---- 页面内容：右页 i、左页 i ----
    const RIGHT = (g, i) => {
      g.drawImage(s.card, 0, 0, PW, PH);
      if (i < 4) {
        const lt = t - T0[i];
        if (i === 3) {                                           // 今天这一页先是空的四个角，照片再贴进去
          const q = eOutCubic(inv(.35, .95, lt));
          g.fillStyle = 'rgba(255,240,215,.05)'; g.fillRect(...box);
          if (q > 0) { const z = 1 + (1 - q) * .5; g.save(); g.globalAlpha = Math.min(1, q * 3); g.translate(box[0] + box[2] / 2, box[1] + box[3] / 2 - (1 - q) * 240); g.rotate((1 - q) * .14); g.scale(z, z); s.photo(g, 3, pic(3), [-box[2] / 2, -box[3] / 2, box[2], box[3]], false); g.restore(); }
          s.corners(g, box);
        } else s.photo(g, i, pic(i), box);
        if (!LAND) s.words(g, i, inv(i === 3 ? .8 : .1, i === 3 ? 1.7 : 1.15, lt));
      } else FINAL(g, 1);
    };
    const LEFT = (g, i) => {
      if (i === 0 || i < 4) { g.drawImage(s.card, 0, 0, PW, PH); if (LAND) s.words(g, i, inv(i === 3 ? .8 : .1, i === 3 ? 1.7 : 1.15, t - T0[i])); }
      else { g.drawImage(s.card, 0, 0, PW, PH); FINAL(g, 0); }
    };
    // 最后一跨页：四张照片摆在一起
    const FINAL = (g, side) => {
      const lt = t - END, ds = LAND ? [[60, 90, 420, 315, 0], [520, 90, 420, 315, 0], [60, 90, 420, 315, 1], [520, 90, 420, 315, 1]] : [[56, 250, 424, 318, 1], [520, 250, 424, 318, 1], [56, 740, 424, 318, 1], [520, 740, 424, 318, 1]];
      ds.forEach(([x, y, w, h, sd], i) => {
        if (sd !== side) return;
        const yy = LAND ? y + 130 : y;
        g.save(); g.translate(x + w / 2, yy + h / 2); g.rotate([-.02, .015, -.012, .02][i]);
        s.photo(g, i, i === 3 ? s.Q[3] : s.fz && s.fz[i] || s.old[i][1], [-w / 2, -h / 2, w, h]); g.restore();
        g.fillStyle = '#f3ead8'; g.font = '62px "Ma Shan Zheng"'; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(P[i].y, x + w / 2, yy + h + 88);
      });
    };

    // ---- 镜头：平时看整跨页，讲照片时推到照片上 ----
    const fit = LAND ? .955 : 1.02;
    const wide = LAND ? { x: 0, y: PH / 2, z: fit } : { x: PW / 2 - 6, y: PH / 2, z: fit };
    const closed = { x: PW / 2, y: PH / 2, z: LAND ? .9 : .92 };
    const bz = LAND ? H * .945 / (box[3] * 1.075) : W * .985 / (box[2] * 1.06);
    const near = { x: box[0] + box[2] / 2, y: box[1] + box[3] / 2 + (LAND ? 0 : 150), z: bz };
    const keys = [[0, { ...closed, z: closed.z * .96 }], [1.4, closed], [2.6, wide]];
    for (let i = 0; i < 4; i++) { const a = T0[i]; keys.push([a + .95 + (i === 3 ? .45 : 0), wide], [a + 1.9 + (i === 3 ? .5 : 0), near], [a + 5.15, { ...near, z: near.z * 1.03 }], [a + 6.0, wide]); }
    keys.push([END, wide], [34, { ...wide, z: wide.z * 1.02 }]);
    const cam = keyAt(keys, t);

    // ---- 画：桌面、相册 ----
    const pz = 1 + (cam.z / fit - 1) * .35;
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(pz, pz); ctx.drawImage(s.wood, -W * .56, -H * .56, W * 1.12, H * 1.12); ctx.restore();
    const lamp = ctx.createRadialGradient(W * .3, H * .2, 0, W * .45, H * .45, Math.hypot(W, H) * .62);
    lamp.addColorStop(0, 'rgba(255,226,170,.28)'); lamp.addColorStop(.5, 'rgba(60,30,10,.12)'); lamp.addColorStop(1, 'rgba(15,5,0,.62)');
    ctx.fillStyle = lamp; ctx.fillRect(0, 0, W, H);

    ctx.save();
    ctx.translate(W / 2, H / 2); ctx.scale(cam.z, cam.z); ctx.translate(-cam.x, -cam.y);
    let cur = -1; for (let i = 0; i < 5; i++) if (t >= flips[i]) cur = i;     // 正在翻或刚翻完的那一页
    const p = cur < 0 ? 0 : flipP(cur), moving = cur >= 0 && p < 1;
    // 书的厚度和影子
    ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.65)'; ctx.shadowBlur = 60 * cam.z; ctx.shadowOffsetY = 22 * cam.z; ctx.fillStyle = '#1a1512';
    const openL = cur > 0 || (cur === 0 && p > .5);
    ctx.fillRect(openL ? -PW - 8 : -6, -6, openL ? PW * 2 + 16 : PW + 14, PH + 14); ctx.restore();
    ctx.fillStyle = '#4a1815'; ctx.fillRect(openL ? -PW - 14 : -8, -10, openL ? PW * 2 + 28 : PW + 20, PH + 20);
    for (let n = 3; n > 0; n--) { ctx.fillStyle = n % 2 ? '#3a342e' : '#201c18'; ctx.fillRect(PW, 0, n * 2.2, PH); if (openL) ctx.fillRect(-PW - n * 2.2, 0, n * 2.2, PH); }

    const clipPage = (x, fn) => { ctx.save(); ctx.beginPath(); ctx.rect(x, 0, PW, PH); ctx.clip(); ctx.translate(x, 0); fn(ctx); ctx.restore(); };
    if (cur < 0) { ctx.drawImage(s.cover, 0, 0, PW, PH); }
    else {
      clipPage(0, g => RIGHT(g, cur));                              // 底下的新右页
      if (moving) { if (cur > 0) clipPage(-PW, g => LEFT(g, cur - 1)); } else clipPage(-PW, g => LEFT(g, cur));
      if (openL || cur > 0) for (const sd of [-1, 1]) {             // 书缝
        const sp = ctx.createLinearGradient(0, 0, sd * 90, 0); sp.addColorStop(0, 'rgba(0,0,0,.6)'); sp.addColorStop(1, 'rgba(0,0,0,0)'); ctx.fillStyle = sp; ctx.fillRect(sd < 0 ? -90 : 0, 0, 90, PH);
      }
      if (moving) {
        // 翻起来的那一页：正反两面先画成贴图，再按弯曲的角度切成竖条
        const front = s.page.getContext('2d'), back = s.back.getContext('2d');
        front.setTransform(k, 0, 0, k, 0, 0); back.setTransform(k, 0, 0, k, 0, 0);
        if (cur === 0) front.drawImage(s.cover, 0, 0, PW, PH); else RIGHT(front, cur - 1);
        LEFT(back, cur);
        const N = 56, th = p * Math.PI, bend = (cur === 0 ? .15 : .75) * Math.sin(p * Math.PI);
        // 影子落在两侧的页上
        const shx = Math.cos(th) * PW; ctx.fillStyle = `rgba(0,0,0,${.38 * Math.sin(p * Math.PI)})`; ctx.fillRect(Math.min(0, shx * 1.08), 0, Math.abs(shx * 1.08), PH);
        const pts = []; let x = 0, z = 0;
        for (let n = 0; n <= N; n++) { pts.push([x, z]); const a = th - bend * (n / N - .35) * (p < .5 ? 1 : 1); x += Math.cos(a) * PW / N; z += Math.sin(a) * PW / N; }
        const eye = 3600, cy = PH / 2, pr = ([x, z]) => { const m = eye / (eye - z); return [x * m, m]; };
        const order = [...Array(N).keys()]; if (p > .5) order.sort((a, b) => a - b);
        for (const n of order) {
          const [xa, ma] = pr(pts[n]), [xb, mb] = pr(pts[n + 1]), face = xb >= xa, m = (ma + mb) / 2, sx = n / N * PW * k, sw = PW * k / N;
          const L = Math.min(xa, xb), wd = Math.abs(xb - xa) + .8;
          if (face) ctx.drawImage(s.page, sx, 0, sw, PH * k, L, cy - cy * m, wd, PH * m);
          else ctx.drawImage(s.back, PW * k - sx - sw, 0, sw, PH * k, L, cy - cy * m, wd, PH * m);
          const sl = Math.abs(xb - xa) / (PW / N), sh = (1 - Math.min(1, sl)) * .55;
          ctx.fillStyle = face ? `rgba(0,0,0,${sh})` : `rgba(${sl < .9 ? '255,235,205' : '0,0,0'},${sh * .25})`; ctx.fillRect(L, cy - cy * m, wd, PH * m);
        }
      }
    }
    ctx.restore();

    // ---- 片名 ----
    const a = smooth(END + .7, END + 1.4, t);
    if (a > 0) {
      const sz = LAND ? 116 : 104, y = LAND ? H * .84 : H * .73 + 60;
      ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = '#ffe9bf'; ctx.font = `${sz}px "Ma Shan Zheng"`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = 24; ctx.fillText('一辆自行车，三代人', W / 2, y); ctx.restore();
    }
    vignette(ctx, .3, .55);
    grain(ctx, f, .16);
    if (t < .4) { ctx.fillStyle = `rgba(0,0,0,${1 - t / .4})`; ctx.fillRect(0, 0, W, H); }
    if (t > 33.4) { ctx.fillStyle = `rgba(0,0,0,${smooth(33.4, 34, t)})`; ctx.fillRect(0, 0, W, H); }
  },
});
