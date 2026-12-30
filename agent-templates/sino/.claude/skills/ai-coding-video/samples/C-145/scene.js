// C-145 美国都市写实主义：四个固定镜头讲一天。晨街的砖楼与电车、窗前独坐的女人、拆开的信、傍晚对楼一扇扇亮起的窗；房间按透视算出太阳穿过窗格落在墙、地板和人身上的硬边光块，每样东西画阴影和受光两遍，光块按各自的深度裁开，人的影子也照同一束光投到墙上。
// 题材：手绘与绘画 · 适合：孤独与城市题材、短篇小说改编、安静的情绪片
const T145 = [0, 2.5, 5.2, 7.5, 9.8];                                  // 四个镜头的起点和片尾
const W145 = (h, k) => '#' + hex2rgb(h).map(v => Math.round(clamp(v * k, 0, 255)).toString(16).padStart(2, '0')).join('');   // 压暗一个颜色
const lampOn = x => x <= 0 ? 0 : x < .06 ? .8 : x < .1 ? .35 : 1;     // 开灯：闪一下再稳住
scene({
  id: 'C-145', name: '美国都市写实主义', dur: 9.8, still: 5.0,
  text: '清晨七点 傍晚七点 LUNCH BOOKS SHOES 14',
  fonts: ["700 40px 'Noto Serif SC'", "400 40px 'Bebas Neue'"],
  init() {
    const R = mulberry32(145), s = {};
    const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
    const C = h => hex2rgb(h);
    // 油画平涂：底色渐变 + 顺着一个方向的宽笔触，色差很小；d 是路径字符串或点列
    const path = d => typeof d === 'string' ? new Path2D(d) : (() => { const p = new Path2D(); d.forEach(([x, y], i) => i ? p.lineTo(x, y) : p.moveTo(x, y)); p.closePath(); return p; })();
    s.paint = (g, d, box, a, b, o = {}) => {
      const p = path(d), [x0, y0, x1, y1] = box, ca = C(a), cb = C(b || a), hor = o.hor;
      const q = g.createLinearGradient(x0, y0, hor ? x1 : x0, hor ? y0 : y1); q.addColorStop(0, rgba(ca, 1)); q.addColorStop(1, rgba(cb, 1));
      g.fillStyle = q; g.fill(p);
      if (o.n === 0) return;
      g.save(); g.clip(p); g.lineCap = 'round';
      const n = Math.min(900, (o.n || 1) * (x1 - x0) * (y1 - y0) / 900), w = o.w || 16;
      for (let i = 0; i < n; i++) {
        const x = lerp(x0, x1, R()), y = lerp(y0, y1, R()), k = hor ? inv(x0, x1, x) : inv(y0, y1, y), an = (o.an ?? .3) + (R() - .5) * .7, L = w * (2 + R() * 4), j = (R() - .5) * (o.amp || 15);
        g.strokeStyle = rgba(mix(ca, cb, k).map((v, c) => clamp(v + j * (c === 2 ? .8 : 1) + (R() - .5) * 5, 0, 255)), .34); g.lineWidth = w * (.4 + R() * .8);
        g.beginPath(); g.moveTo(x - Math.cos(an) * L / 2, y - Math.sin(an) * L / 2); g.lineTo(x + Math.cos(an) * L / 2, y + Math.sin(an) * L / 2); g.stroke();
      }
      g.restore();
    };
    const wash = (g, x, y, rx, ry, c, a, rot = 0) => { const q = g.createRadialGradient(0, 0, 0, 0, 0, 1); q.addColorStop(0, rgba(C(c), a)); q.addColorStop(1, rgba(C(c), 0)); g.save(); g.translate(x, y); g.rotate(rot); g.scale(rx, ry); g.fillStyle = q; g.fillRect(-1, -1, 2, 2); g.restore(); };
    const ln = (g, d, c, w) => { g.strokeStyle = c; g.lineWidth = w; g.lineCap = g.lineJoin = 'round'; g.stroke(new Path2D(d)); };

    s.paint2 = (g, q, a, b) => { const gr = g.createLinearGradient(0, q[0][1], 0, q[2][1]); gr.addColorStop(0, a); gr.addColorStop(1, b); g.fillStyle = gr; g.fill(path(q)); };
    // ---- 头：朝左的侧面，原点在耳前，头高约 120 ----
    const FACE = 'M-34 -46C-44 -40 -50 -30 -51 -20C-52 -15 -51 -11 -48 -7C-52 2 -60 10 -65 15C-67 19 -61 21 -55 21C-54 24 -55 26 -57 28C-61 30 -60 33 -55 34C-59 36 -58 40 -53 42C-53 46 -55 50 -52 55C-48 61 -36 60 -28 56C-14 52 0 44 8 22L14 -30Q-10 -60 -34 -46Z';
    s.head = (g, lit, lid = 0) => {
      const sk = lit ? ['#F6D3A4', '#D08A5C'] : ['#94766C', '#6D5450'];
      s.paint(g, 'M-26 44C-20 62 -22 80 -40 106L64 112C40 100 36 60 42 -6L-8 10Z', [-34, 8, 42, 108], lit ? '#C98458' : '#6B504A', lit ? '#EBBE8D' : '#7F6259', { w: 5, amp: 8 });
      if (lit) { g.save(); g.clip(new Path2D('M-26 44C-20 62 -22 80 -40 106L64 112C40 100 36 60 42 -6L-8 10Z')); g.fillStyle = 'rgba(120,62,44,.55)'; g.fill(new Path2D('M-30 46L-24 50C-16 74 14 84 60 58L60 -10L-20 0Z')); g.restore(); }
      s.paint(g, FACE, [-66, -50, 22, 60], ...sk, { w: 5, amp: 8, hor: true });
      g.save(); g.clip(new Path2D(FACE));
      if (lit) { wash(g, -52, 0, 20, 46, '#FFE9C2', .75); wash(g, -26, 14, 22, 18, '#E58A66', .42); wash(g, -8, 44, 34, 16, '#8F4B36', .6, -.5); wash(g, -41, -6, 13, 10, '#A5603F', .5); wash(g, -50, 24, 7, 5, '#A85B40', .5); wash(g, -50, 44, 8, 4, '#A85B40', .5); }
      else { wash(g, -52, 0, 16, 46, '#B8978A', .6); wash(g, -41, -6, 13, 10, '#4C3532', .55); wash(g, -8, 44, 34, 16, '#46302E', .6, -.5); }
      g.restore();
      const dk = lit ? '#4A2418' : '#2B1A18';
      // 眼：侧面看是尖角朝里的三角；眼皮往下盖
      g.fillStyle = lit ? '#FFF4E0' : '#A8948C'; g.fill(new Path2D('M-49 -4Q-41 -12 -31 -5Q-39 0 -47 0Z'));
      g.save(); g.clip(new Path2D('M-49 -4Q-41 -12 -31 -5Q-39 0 -47 0Z')); g.fillStyle = lit ? '#3E5A52' : '#22302E'; g.beginPath(); g.ellipse(-45 + lid * 1.5, -3.5 + lid * 2, 4, 5, 0, 0, TAU); g.fill(); g.fillStyle = '#140D0B'; g.beginPath(); g.ellipse(-46 + lid * 1.5, -3.5 + lid * 2, 1.8, 2.8, 0, 0, TAU); g.fill();
      g.fillStyle = lit ? '#DDA073' : '#77594F'; g.beginPath(); g.ellipse(-40, -15 + lid * 8, 14, 9.5, 0, 0, TAU); g.fill(); g.restore();
      const ly = lid * 5.5;
      ln(g, `M-50 ${-4 + ly * .5}Q-41 ${-12 + ly * 1.6} -30 -5`, dk, 2.2); ln(g, `M-50 ${-4 + ly * .5}l-6 ${-2 + lid * 5}M-47 ${-7 + ly}l-6 ${-3 + lid * 5}`, dk, 1.1);
      ln(g, 'M-48 -13Q-39 -18 -29 -10', lit ? 'rgba(120,60,40,.6)' : 'rgba(40,24,22,.6)', 1.1);
      ln(g, 'M-51 -20Q-42 -27 -26 -20', lit ? '#6A3220' : '#33201C', 3.2);
      ln(g, 'M-54.5 16.5Q-51 14.5 -50.5 19', lit ? 'rgba(154,80,56,.8)' : '#40282A', 1.1); g.fillStyle = lit ? '#7A3424' : '#38201E'; g.beginPath(); g.ellipse(-57.5, 19.6, 2.2, 1, -.2, 0, TAU); g.fill();
      g.fillStyle = lit ? '#B8453A' : '#64353A'; g.fill(new Path2D('M-57 28.6Q-61 30 -59.4 32.6Q-53 32 -46 33Q-52 28 -57 28.6Z')); g.fillStyle = lit ? '#CF5E4C' : '#744045'; g.fill(new Path2D('M-58.6 33.4Q-53 33 -46 33.4Q-50 38.6 -54 39.2Q-59 38 -58.6 33.4Z')); ln(g, 'M-59.6 33Q-52 32.4 -44 33.8', lit ? '#6E1F1C' : '#33181C', 1.3);
      // 耳朵、头发、发髻
      s.paint(g, 'M-6 -4Q-6 -16 5 -15Q15 -13 12 0Q9 14 2 17Q-5 16 -4 8Z', [-6, -16, 15, 17], lit ? '#E9AA7C' : '#80625A', lit ? '#C27850' : '#67493F', { w: 4, amp: 6 });
      ln(g, 'M-1 -8Q8 -13 8 -2Q6 6 1 9', lit ? '#9C5538' : '#402A28', 1.8);
      const hair = 'M-37 -42C-50 -58 -26 -78 6 -72C42 -66 50 -30 42 -2C40 10 34 22 26 24C18 20 12 6 13 -8C10 -18 0 -20 -8 -14C-12 -24 -22 -28 -36 -30C-42 -32 -42 -38 -37 -42Z';
      const hc = lit ? ['#A5532E', '#4E2115'] : ['#3E2622', '#22140F'];
      s.paint(g, 'M30 6C24 -14 50 -26 64 -12C76 2 66 28 48 26C36 24 32 16 30 6Z', [28, -24, 74, 28], ...hc, { w: 5, amp: 14, an: 1 });
      s.paint(g, hair, [-44, -78, 48, 26], ...hc, { w: 5, amp: 16, an: -.5, hor: true });
      g.save(); g.clip(new Path2D(hair));
      for (let i = 0; i < 26; i++) { const k = i / 25; ln(g, `M${lerp(-44, -20, k)} ${lerp(-34, -30, k)}C${lerp(-40, -8, k)} ${lerp(-84, -30, k)} ${lerp(30, 14, k)} ${lerp(-88, -26, k)} ${lerp(50, 22, k)} ${lerp(0, 18, k)}`, i % 3 ? (lit ? 'rgba(60,22,14,.4)' : 'rgba(18,10,8,.5)') : (lit ? 'rgba(236,158,92,.55)' : 'rgba(110,76,64,.35)'), 1.3); }
      g.restore();
      for (let i = 0; i < 9; i++) ln(g, `M${34 + i * 2} ${4 - i}C${36 + i * 3} ${-20 + i} ${66 - i} ${-14 + i * 3} ${60 - i * 2} ${14 + i}`, i % 2 ? (lit ? 'rgba(60,22,14,.5)' : 'rgba(16,8,6,.5)') : (lit ? 'rgba(226,146,84,.5)' : 'rgba(100,68,58,.3)'), 1.3);
    };
    // 手：掌根在原点，指向左；从四指外侧看，手指捏住东西
    s.hand = (g, lit, k = 1, curl = 0) => {
      const a = lit ? '#F3CB9B' : '#8C6D63', b = lit ? '#C47E55' : '#654A45', e = lit ? 'rgba(130,66,42,.75)' : 'rgba(48,30,28,.7)';
      g.save(); g.scale(k, k);
      s.paint(g, 'M4 -15C-14 -20 -32 -20 -44 -14L-44 14C-30 20 -12 18 4 14Z', [-46, -20, 6, 20], a, b, { w: 4, amp: 6 });
      for (let i = 3; i >= 0; i--) {
        const y = -13 + i * 8.6, L = [36, 41, 39, 31][i] * (1 - curl * .3), d = `M-38 ${y - 4.6}C${-50 - L * .2} ${y - 7} ${-44 - L * .5} ${y - 5.5 + curl * 4} ${-42 - L} ${y - 2 + curl * 9}C${-48 - L} ${y + 1 + curl * 11} ${-46 - L} ${y + 6 + curl * 10} ${-40 - L} ${y + 5 + curl * 9}C${-44 - L * .5} ${y + 5 + curl * 4} -50 ${y + 5} -36 ${y + 5}Z`;
        s.paint(g, d, [-86, y - 7, -34, y + 8], a, b, { w: 3, amp: 5 }); ln(g, d, e, 1); ln(g, `M${-46 - L * .42} ${y - 4 + curl * 3}q-2 3 -.5 5`, e, .8);
      }
      g.restore();
    };
    s.thumb = (g, lit, k = 1) => { const a = lit ? '#F7D3A6' : '#94756A', b = lit ? '#CB875D' : '#6A4E48'; g.save(); g.scale(k, k); const d = 'M-2 -14C-14 -26 -26 -34 -44 -38C-52 -39 -54 -32 -48 -29C-38 -25 -32 -16 -22 -6Z'; s.paint(g, d, [-54, -40, 0, -4], a, b, { w: 3, amp: 5 }); ln(g, d, lit ? 'rgba(130,66,42,.7)' : 'rgba(48,30,28,.7)', 1); ln(g, 'M-50 -36q4 1 6 4', lit ? '#FFEBD0' : '#A68A80', 1.4); g.restore(); };

    // ---- 坐姿全身（朝左，椅面 y=0，1 单位 = 2 毫米） ----
    const figure = lit => {
      const c = mk(1240, 1480), g = c.getContext('2d'); g.scale(2, 2); g.translate(390, 470);
      const D = lit ? ['#6FB3A2', '#2F6F68'] : ['#2F5552', '#1B3636'], sk = lit ? ['#F6D0A0', '#C07A50'] : ['#8B6C62', '#5E4541'], W2 = lit ? ['#C9683F', '#7C3322'] : ['#5C2E24', '#381A16'];
      // 椅子远侧
      s.paint(g, [[-92, 12], [-78, 12], [-82, 232], [-92, 232]], [-92, 12, -78, 232], ...W2, { w: 5 });
      s.paint(g, [[50, 12], [62, 12], [74, 232], [64, 232]], [50, 12, 74, 232], ...W2, { w: 5 });
      // 远侧的腿和鞋，再到近侧
      const leg = (dx, dk) => {
        g.save(); g.translate(dx, 0);
        const a = dk ? W145(sk[0], .78) : sk[0], b = dk ? W145(sk[1], .78) : sk[1];
        s.paint(g, 'M-272 -22C-284 30 -276 70 -270 120C-267 160 -268 184 -270 206L-236 210C-232 180 -222 150 -208 112C-198 78 -200 40 -204 0Z', [-284, -20, -200, 210], a, b, { w: 6, amp: 8, hor: true });
        if (lit && !dk) { g.save(); g.clip(new Path2D('M-272 -22C-284 30 -276 70 -270 120C-267 160 -268 184 -270 206L-236 210C-232 180 -222 150 -208 112C-198 78 -200 40 -204 0Z')); wash(g, -272, 70, 26, 140, '#FFE7C0', .8); g.restore(); }
        s.paint(g, 'M-272 200C-286 210 -306 218 -326 224C-334 228 -330 234 -322 234L-276 234C-262 232 -252 222 -244 218L-238 234L-228 234C-228 218 -230 206 -234 198C-240 214 -262 214 -272 200Z', [-332, 198, -228, 234], lit ? '#9E3328' : '#4A1F1D', lit ? '#5B1A17' : '#2C1211', { w: 4 });
        g.restore();
      };
      leg(34, true);
      // 椅面、靠背、近侧椅腿
      s.paint(g, [[-104, 0], [78, 0], [78, 16], [-104, 16]], [-104, 0, 78, 16], ...W2, { w: 5 });
      leg(0, false);
      // 裙子：大腿、膝头、垂下的裙摆
      const skirt = 'M-44 -152C-60 -120 -70 -100 -92 -90C-140 -84 -200 -82 -246 -72C-280 -64 -286 -36 -282 -4C-280 18 -280 34 -278 48L-200 58C-196 34 -190 20 -176 12L62 10C76 -30 60 -90 40 -152Z';
      s.paint(g, skirt, [-286, -152, 74, 58], ...D, { w: 12, amp: 12, an: -.1 });
      g.save(); g.clip(new Path2D(skirt));
      if (lit) { wash(g, -200, -78, 110, 24, '#BFE4CF', .7, -.05); wash(g, -282, -20, 22, 60, '#BFE4CF', .75); }
      wash(g, -90, 6, 190, 26, lit ? '#1B4B47' : '#10201F', .8); wash(g, -50, -80, 40, 26, lit ? '#235650' : '#152A2A', .55, .5);
      for (const q of ['M-48 -96C-80 -66 -130 -52 -190 -50', 'M-20 -80C-60 -40 -120 -28 -178 -24', 'M20 -70C-10 -30 -60 -14 -110 -8', 'M-262 -62C-268 -30 -262 10 -256 50', 'M-236 -60C-238 -20 -230 20 -226 54']) ln(g, q, lit ? 'rgba(24,72,68,.5)' : 'rgba(12,28,28,.6)', 4);
      g.restore();
      // 颈胸与上身
      s.paint(g, 'M-32 -300C-44 -280 -56 -262 -60 -246L36 -250C44 -270 40 -290 26 -302Z', [-60, -302, 44, -246], lit ? '#F4CB9A' : '#896A60', lit ? '#D9976A' : '#6C514B', { w: 6, amp: 8 });
      const bod = 'M-46 -276C-56 -262 -74 -240 -76 -214C-76 -188 -52 -176 -46 -148C-20 -140 20 -142 42 -148C48 -180 58 -220 50 -262C46 -278 38 -284 30 -288C24 -264 -14 -250 -46 -276Z';
      s.paint(g, bod, [-76, -288, 58, -142], ...D, { w: 10, amp: 12, an: 1.2 });
      g.save(); g.clip(new Path2D(bod));
      if (lit) wash(g, -70, -214, 26, 50, '#C9EBD6', .85); wash(g, -30, -184, 40, 16, lit ? '#1F524D' : '#122524', .6, .3); wash(g, 44, -210, 26, 80, lit ? '#1F524D' : '#122524', .6);
      g.restore();
      ln(g, 'M-46 -149C-20 -142 20 -143 42 -149', lit ? '#1E4C48' : '#0F2221', 5);
      g.save(); g.translate(-4, -356); g.rotate(-.1); s.head(g, lit, .5); g.restore();
      // 近侧手臂：短袖 → 前臂搭在腿上
      const fore = 'M-10 -160C-20 -142 -6 -124 10 -122C-30 -106 -80 -98 -124 -98L-126 -122C-90 -132 -50 -146 -22 -170Z';
      s.paint(g, 'M-26 -230C-28 -200 -26 -178 -24 -160C-16 -124 14 -118 24 -138C28 -166 28 -200 26 -232Z', [-28, -230, 28, -120], sk[0], sk[1], { w: 6, amp: 8, hor: true });
      s.paint(g, fore, [-126, -170, 14, -98], sk[0], sk[1], { w: 6, amp: 8, an: .3 });
      const slv = 'M-30 -262C-36 -240 -34 -222 -32 -206C-14 -198 12 -198 30 -206C34 -232 32 -262 18 -274C0 -284 -22 -280 -30 -262Z';
      s.paint(g, slv, [-36, -282, 34, -198], ...D, { w: 8, amp: 12 }); if (lit) { g.save(); g.clip(new Path2D(slv)); wash(g, -26, -244, 18, 40, '#CDEDD9', .8); g.restore(); } ln(g, 'M-32 -206C-14 -198 12 -198 30 -206', lit ? '#1E4C48' : '#0F2221', 3);
      // 手里的信
      s.paint(g, [[-216, -196], [-158, -204], [-146, -112], [-204, -104]], [-216, -204, -146, -104], lit ? '#FFF6DE' : '#A59C92', lit ? '#EBD9B2' : '#7F776F', { w: 6, amp: 6 });
      for (let i = 0; i < 6; i++) ln(g, `M${-206 + i * 1.6} ${-184 + i * 11}l${i === 5 ? 24 : 42} -5`, lit ? 'rgba(90,70,60,.55)' : 'rgba(50,42,40,.5)', 1.6);
      g.save(); g.translate(-122, -110); g.rotate(.06); s.hand(g, lit, .82, .5); s.thumb(g, lit, .82); g.restore();
      // 椅背：横档在背后
      s.paint(g, [[60, -196], [74, -196], [80, 232], [66, 232]], [60, -196, 80, 232], ...W2, { w: 5 });
      s.paint(g, [[52, -196], [82, -200], [83, -164], [54, -160]], [52, -200, 83, -160], ...W2, { w: 5 });
      s.paint(g, [[-104, 14], [-90, 14], [-96, 234], [-106, 234]], [-106, 14, -90, 234], ...W2, { w: 5 });
      return c;
    };
    s.fig = [figure(false), figure(true)];
    const tint = (src, col) => { const c = mk(src.width, src.height), g = c.getContext('2d'); g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = col; g.fillRect(0, 0, c.width, c.height); return c; };
    s.figSh = tint(s.fig[0], '#5C8077');

    // ---- 房间（米）：左墙 x=0 开窗，后墙 z=3.2 ----
    const V = LAND ? { f: 1920, cx: 1.5, X0: 960, Y0: 440, cz: 2.6, fx: 2.2, wy: [.92, 2.3], wz: [.55, 2.4], xr: 6, top: 3 } : { f: 2480, cx: 1.12, X0: 540, Y0: 960, cz: 2.6, fx: 1.68, wy: [.8, 2.95], wz: [.5, 2.45], xr: 4, top: 3.9 };
    s.V = V; const kk = SHORT / 1080, D = 3.2, ZF = 2.2;
    s.pr = (x, y, z) => { const q = V.f * kk / (z + V.cz); return [V.X0 * kk + q * (x - V.cx), V.Y0 * kk + q * (1.25 - y)]; };
    const quad = a => a.map(p => s.pr(...p)), box = q => [Math.min(...q.map(p => p[0])), Math.min(...q.map(p => p[1])), Math.max(...q.map(p => p[0])), Math.max(...q.map(p => p[1]))];
    const room = lit => {
      const c = mk(W, H), g = c.getContext('2d'); const P = (pts, a, b, o) => { const q = quad(pts); s.paint(g, q, box(q).map((v, i) => i % 2 ? clamp(v, -40, H + 40) : clamp(v, -40, W + 40)), a, b, o); };
      P([[0, -.0, D], [V.xr, 0, D], [V.xr, V.top + .6, D], [0, V.top + .6, D]], lit ? '#F3D98C' : '#5E8F86', lit ? '#EFBE62' : '#3F6A66', { w: 34, amp: lit ? 14 : 11, an: .5 });
      P([[0, 0, -2], [V.xr, 0, -2], [V.xr, 0, D], [0, 0, D]], lit ? '#E9A263' : '#7C4032', lit ? '#D98848' : '#542821', { w: 26, amp: 14, an: 0 });
      g.lineWidth = 2.5; g.strokeStyle = lit ? 'rgba(140,70,36,.5)' : 'rgba(40,16,14,.5)';                       // 地板缝
      for (let i = -4; i < 28; i++) { const a = s.pr(i * .22, 0, D), b = s.pr(i * .22, 0, -.8); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); }
      P([[0, 0, D], [V.xr, 0, D], [V.xr, .16, D], [0, .16, D]], lit ? '#F6E6B8' : '#355854', lit ? '#D9A95C' : '#27423F', { w: 8 });
      // 墙上一小幅画：海边的灯塔
      const px = LAND ? 3.45 : 1.72, py = LAND ? 1.75 : 2.55, pw = .62, ph = .46;
      P([[px - .05, py - .05, D], [px + pw + .05, py - .05, D], [px + pw + .05, py + ph + .05, D], [px - .05, py + ph + .05, D]], lit ? '#9A5A34' : '#3C2620', lit ? '#7A4224' : '#2C1A16', { w: 6 });
      P([[px, py, D], [px + pw, py, D], [px + pw, py + ph, D], [px, py + ph, D]], lit ? '#CFE3DC' : '#7FA09B', lit ? '#7FB3BE' : '#46706F', { w: 7 });
      P([[px, py, D], [px + pw, py, D], [px + pw, py + .1, D], [px + .3, py + .2, D], [px, py + .13, D]], lit ? '#C9A45A' : '#6B6040', lit ? '#8A7A3E' : '#45442F', { w: 6 });
      P([[px + .37, py + .15, D], [px + .45, py + .15, D], [px + .435, py + .36, D], [px + .385, py + .36, D]], '#EFE8D8', '#B9C0B8', { w: 4 });
      P([[px + .375, py + .36, D], [px + .445, py + .36, D], [px + .41, py + .41, D]], '#A8402F', '#7C2B22', { w: 4 });
      if (!lit) {
        // 左墙背光，窗外是对面的砖楼和一角天
        P([[0, 0, -2], [0, 0, D], [0, V.top + .6, D], [0, V.top + .6, -2]], '#4A756F', '#2C4C4A', { w: 30, amp: 10, an: 1.2 });
        P([[0, 0, -2], [0, 0, D], [0, .16, D], [0, .16, -2]], '#2C4A47', '#1F3634', { w: 8 });
        const [y0, y1] = V.wy, [z0, z1] = V.wz, e = .1;
        P([[0, y0 - e, z0 - e], [0, y0 - e, z1 + e], [0, y1 + e, z1 + e], [0, y1 + e, z0 - e]], '#E9E0C8', '#B7B7A4', { w: 8, amp: 8 });
        const win = [[0, y0, z0], [0, y0, z1], [0, y1, z1], [0, y1, z0]];
        P(win, '#BFD9DE', '#F6E4B4', { w: 12, amp: 8 });
        const hy = y0 + (y1 - y0) * .72; P([[0, y0, z0], [0, y0, z1], [0, hy, z1], [0, hy, z0]], '#D07A4C', '#A74B34', { w: 10, amp: 16, an: 0 });
        P([[0, hy, z0], [0, hy, z1], [0, hy + .07, z1], [0, hy + .07, z0]], '#EAD2A0', '#C79B68', { w: 5 });
        for (let i = 0; i < 5; i++) for (let j = 0; j < (LAND ? 2 : 3); j++) { const z = z0 + .12 + i * .37, y = y0 + .16 + j * (LAND ? .46 : .5); P([[0, y, z], [0, y, z + .17], [0, y + .3, z + .17], [0, y + .3, z]], '#46403E', '#241C1E', { w: 5 }); P([[0, y + .3 - .1 * ((i + j) % 3), z], [0, y + .3 - .1 * ((i + j) % 3), z + .17], [0, y + .3, z + .17], [0, y + .3, z]], '#EBD79C', '#D2B26C', { w: 4 }); }
        for (const [a, b] of [[[(z0 + z1) / 2 - .035, (z0 + z1) / 2 + .035], [y0, y1]], [[z0, z1], [(y0 + y1) / 2 - .03, (y0 + y1) / 2 + .03]]]) P([[0, b[0], a[0]], [0, b[0], a[1]], [0, b[1], a[1]], [0, b[1], a[0]]], '#F4ECD6', '#D3CCB4', { w: 5, amp: 6 });
        P([[0, y0 - e, z0 - e], [0, y0 - e, z1 + e], [.12, y0 - e, z1 + e], [.12, y0 - e, z0 - e]], '#FBF1D4', '#E2D2A6', { w: 6 });
      }
      return c;
    };
    s.room = [room(false), room(true)];
    // 光线 (1, -.3, dz)：窗上一点落到 z=Z 平面或地面
    s.panes = () => { const [y0, y1] = V.wy, [z0, z1] = V.wz, zm = (z0 + z1) / 2, ym = (y0 + y1) / 2, o = []; for (const [a, b] of [[z0, zm - .035], [zm + .035, z1]]) for (const [c, d] of [[y0, ym - .03], [ym + .03, y1]]) o.push([a, b, c, d]); return o; };
    s.D = D; s.ZF = ZF; s.kk = kk;

    // ---- 街：砖楼立面，白天与傍晚两套颜色 ----
    const NF = LAND ? 2 : 3, BW = 2700, FH = 330, GH = 340; s.NF = NF;
    const PAL = [
      { br: ['#C4613F', '#A8472F'], tr: ['#E8C88C', '#C99A5E'], glass: ['#4C5A58', '#2A2E30'], shade: '#EBD48E', shop: ['#2F6B60', '#1E4A44'], shopg: ['#3E4C4A', '#23292B'], walk: ['#D9BE92', '#B9966A'], road: ['#8E7A68', '#5E5049'], cor: ['#D9A45C', '#8D4E32'] },
      { br: ['#4F3A48', '#332837'], tr: ['#6D6470', '#463F4E'], glass: ['#25343E', '#141D26'], shade: '#6E6A62', shop: ['#1D3A40', '#12262C'], shopg: ['#1C2A30', '#10181E'], walk: ['#3E4650', '#2A313B'], road: ['#262C36', '#161B23'], cor: ['#5C5460', '#2E2834'] }];
    s.wins = [];
    for (let f = 0; f < NF; f++) for (let i = 0; i < 11; i++) s.wins.push({ x: 90 + i * 240, y: -GH - f * FH - 262, w: 112, h: 196, sh: .2 + .16 * Math.floor(R() * 5), on: R(), f, i });
    s.her = s.wins.find(w => w.f === NF - 1 && w.i === (LAND ? 6 : 4)); s.her.sh = .16;
    s.facade = m => {
      const top = -GH - NF * FH, c = mk(BW, -top + 120), g = c.getContext('2d'), p = PAL[m]; g.translate(0, -top + 90);
      const B = (x, y, w, h, a, o) => s.paint(g, [[x, y], [x + w, y], [x + w, y + h], [x, y + h]], [x, y, x + w, y + h], a[0], a[1], o);
      B(0, top, BW, -top, p.br, { w: 18, amp: 18, an: 0, n: 1.4 });
      g.strokeStyle = m ? 'rgba(20,14,24,.22)' : 'rgba(110,36,22,.2)'; g.lineWidth = 1.5; for (let y = top; y < -GH; y += 13) { g.beginPath(); g.moveTo(0, y); g.lineTo(BW, y); g.stroke(); }
      for (const w of s.wins) {
        B(w.x - 16, w.y - 26, w.w + 32, 24, p.tr, { w: 6 }); B(w.x - 14, w.y + w.h, w.w + 28, 16, p.tr, { w: 5 });
        B(w.x - 6, w.y - 2, w.w + 12, w.h + 2, p.tr, { w: 5 }); B(w.x, w.y + 4, w.w, w.h - 4, p.glass, { w: 8 });
        B(w.x, w.y + 4, w.w, w.h * w.sh, [p.shade, p.shade], { w: 8, amp: 10 }); B(w.x, w.y + w.h / 2 - 4, w.w, 8, p.tr, { w: 4 });
        if (!m) { g.fillStyle = 'rgba(70,30,30,.5)'; g.fill(new Path2D(`M${w.x} ${w.y + 4}h${w.w}v14L${w.x + 16} ${w.y + 22}V${w.y + w.h}H${w.x}Z`)); }
      }
      B(-10, top - 58, BW + 20, 58, p.cor, { w: 10 }); for (let x = 10; x < BW; x += 46) B(x, top - 6, 18, 24, p.cor, { w: 5 }); B(-10, top - 74, BW + 20, 18, p.tr, { w: 6 });
      if (!m) { g.fillStyle = 'rgba(74,26,26,.42)'; g.fill(path([[0, top + 18], [BW, top + 18], [BW, top + 46], [0, top + 46]])); }
      // 一楼铺面：招牌、橱窗、门
      B(0, -GH, BW, GH, p.shop, { w: 14 }); const sg = [['#C9923E', '#9E6A2A'], ['#A23B2C', '#7C2A20'], ['#D8C69A', '#B39C6E']], nm = ['LUNCH', 'SHOES', 'BOOKS'];
      for (let i = 0; i * 460 < BW; i++) {
        const x = i * 460 + 10, q = sg[i % 3].map(h => m ? W145(h, .42) : h); B(x, -GH + 14, 440, 58, q, { w: 8 });
        g.fillStyle = m ? '#9A8F86' : i % 3 === 2 ? '#5C2A20' : '#F6E9C4'; g.font = "400 50px 'Bebas Neue'"; g.textAlign = 'center'; g.fillText(nm[i % 3], x + 150, -GH + 62);
        B(x + 14, -240, 268, 176, p.shopg, { w: 10 }); B(x + 146, -240, 8, 176, p.shop, { w: 4 }); B(x + 320, -248, 96, 240, p.tr, { w: 6 }); B(x + 330, -238, 76, 230, p.shopg, { w: 8 }); B(x + 330, -96, 76, 88, p.shop, { w: 6 });
        if (!m) { g.fillStyle = 'rgba(246,232,190,.28)'; g.fill(path([[x + 60, -64], [x + 110, -240], [x + 142, -240], [x + 92, -64]])); g.fillStyle = 'rgba(40,20,24,.4)'; g.fill(path([[x + 14, -240], [x + 282, -240], [x + 282, -206], [x + 14, -218]])); }
      }
      return { c, top: -top + 90 };
    };
    s.fac = [s.facade(0), s.facade(1)];
    s.ground = [0, 1].map(m => { const c = mk(W, 700), g = c.getContext('2d'), p = PAL[m]; s.paint(g, [[0, 0], [W, 0], [W, 60 * kk], [0, 60 * kk]], [0, 0, W, 60 * kk], ...p.walk, { w: 14, an: 0 }); s.paint(g, [[0, 60 * kk], [W, 60 * kk], [W, 76 * kk], [0, 76 * kk]], [0, 60, W, 76], p.walk[1], p.road[0], { w: 6, an: 0 }); s.paint(g, [[0, 76 * kk], [W, 76 * kk], [W, 700], [0, 700]], [0, 76, W, 700], ...p.road, { w: 26, an: 0, amp: 12 });
      for (const y of [150, 196]) { g.fillStyle = m ? '#5A6470' : '#D9CDB4'; g.fillRect(0, y * kk, W, 5 * kk); g.fillStyle = m ? '#10141A' : '#4A3F3A'; g.fillRect(0, (y + 5) * kk, W, 4 * kk); } return c; });
    s.sky = [0, 1].map(m => { const c = mk(W, H), g = c.getContext('2d'); s.paint(g, [[0, 0], [W, 0], [W, H], [0, H]], [0, 0, W, LAND ? 260 : 560], m ? '#16314A' : '#7FB0C4', m ? '#C27A56' : '#F6E3B0', { w: 40, an: .05, amp: 12, n: .7 }); return c; });
    // 电车
    s.tram = [0, 1].map(m => {
      const c = mk(1500, 640), g = c.getContext('2d'); g.translate(40, 600); const k = m ? .5 : 1, q = (h, z = k) => W145(h, z), B = (x, y, w, h, a, b, o) => s.paint(g, `M${x + 10} ${y}H${x + w - 10}Q${x + w} ${y} ${x + w} ${y + 10}V${y + h}H${x}V${y + 10}Q${x} ${y} ${x + 10} ${y}Z`, [x, y, x + w, y + h], q(a), q(b), o);
      B(60, -40, 1280, 30, '#3A2E2C', '#1E1818'); for (const x of [180, 290, 1090, 1200]) { g.fillStyle = '#1B1616'; g.beginPath(); g.arc(x, -22, 34, 0, TAU); g.fill(); g.fillStyle = '#6A5A50'; g.beginPath(); g.arc(x, -22, 15, 0, TAU); g.fill(); }
      B(0, -200, 1400, 164, '#B5402E', '#7E2620', { w: 14, an: 0 }); B(0, -210, 1400, 16, '#F3DFA8', '#D8B56C'); B(0, -400, 1400, 194, '#F2DDA6', '#DDBB74', { w: 12, an: 0 });
      B(-14, -446, 1428, 50, '#8E3A2C', '#5C2420'); B(120, -478, 1160, 36, '#A5513A', '#6E3026');
      for (let i = 0; i < 9; i++) { const x = 130 + i * 128; g.fillStyle = m ? '#FFD98A' : '#4A5A5A'; g.fillRect(x, -372, 104, 132); if (!m) { g.fillStyle = 'rgba(240,232,200,.35)'; g.fill(path([[x + 20, -240], [x + 58, -372], [x + 82, -372], [x + 44, -240]])); }
        const who = [0, 1, 0, 2, 3, 0, 1, 0, 2][i]; if (who) { const hx = x + 40 + who * 6; g.fillStyle = m ? '#4A2E28' : '#20201F'; g.beginPath(); g.ellipse(hx, -300, 19, 24, 0, 0, TAU); g.fill(); g.beginPath(); g.ellipse(hx, -240, 40, 42, 0, Math.PI, TAU); g.fill(); if (who === 1) { g.fillRect(hx - 28, -320, 56, 6); g.beginPath(); g.ellipse(hx, -320, 19, 17, 0, Math.PI, TAU); g.fill(); } else if (who === 2) { g.beginPath(); g.arc(hx + 18, -304, 13, 0, TAU); g.fill(); } else { g.beginPath(); g.ellipse(hx - 4, -318, 24, 9, -.15, 0, TAU); g.fill(); } } }
      B(14, -376, 96, 330, '#7E2A22', '#5A1C18'); g.fillStyle = m ? '#FFD98A' : '#53625F'; g.fillRect(28, -360, 30, 150); g.fillRect(66, -360, 30, 150); B(1290, -376, 96, 330, '#7E2A22', '#5A1C18'); g.fillStyle = m ? '#FFD98A' : '#53625F'; g.fillRect(1304, -360, 30, 150); g.fillRect(1342, -360, 30, 150);
      g.fillStyle = m ? '#FFE9B0' : '#F6E9C4'; g.font = "400 74px 'Bebas Neue'"; g.textAlign = 'center'; g.fillText('14', 700, -92); g.fillStyle = q('#E9C36A'); g.fillRect(0, -150, 1400, 6);
      ln(g, 'M760 -478L900 -560', q('#3A2E2C'), 8); return c; });

    // ---- 拆信的近景：半身、信封、信纸 ----
    s.bust = [false, true].map(lit => [0, 1].map(part => {
      const c = mk(1500, 2500), g = c.getContext('2d'), K = 5.2; g.translate(1000, 560); g.scale(K, K); const D2 = lit ? ['#76BAA8', '#2C6A63'] : ['#2F5552', '#1A3434'], sk = lit ? ['#F6D0A0', '#C98458'] : ['#8B6C62', '#604641'];
      if (!part) { s.paint(g, 'M-34 84C-48 96 -62 116 -68 140L74 150L60 92L32 88Z', [-68, 84, 74, 150], sk[0], sk[1], { w: 5, amp: 7, hor: true }); return c; }
      s.paint(g, 'M-44 104C-66 124 -86 152 -84 196C-80 260 -62 300 -66 374H92C102 300 122 112 48 74C36 112 -14 130 -44 104Z', [-86, 90, 96, 374], ...D2, { w: 8, amp: 12 });
      g.save(); g.clip(new Path2D('M-44 104C-66 124 -86 152 -84 196C-80 260 -62 300 -66 374H92C102 300 122 112 48 74C36 112 -14 130 -44 104Z')); if (lit) wash(g, -76, 150, 34, 60, '#CDEDD9', .8); for (const q of ['M20 100C24 130 10 220 14 372', 'M50 108C40 150 56 250 40 372', 'M-40 112C-50 170 -24 250 -34 372']) ln(g, q, lit ? 'rgba(20,66,62,.45)' : 'rgba(10,24,24,.5)', 3); g.restore();
      return c; }));
    s.bustHead = [0, 1, 2].map(i => [false, true].map(lit => { const c = mk(1000, 1000), g = c.getContext('2d'); g.translate(520, 520); g.scale(5.2, 5.2); s.head(g, lit, [.3, .55, 1][i]); return c; }));
    s.hands = [false, true].map(lit => { const a = mk(1900, 700), g = a.getContext('2d'); g.translate(560, 260); g.scale(4.6, 4.6);
      s.paint(g, 'M0 -15C40 -22 120 -46 292 -52V74C160 66 60 30 0 14Z', [0, -50, 292, 74], lit ? '#F4CD9C' : '#8B6C62', lit ? '#C07A50' : '#5E4541', { w: 7, amp: 8 }); s.hand(g, lit, 1, .35);
      const b = mk(900, 560), h = b.getContext('2d'); h.translate(560, 260); h.scale(4.6, 4.6); s.thumb(h, lit); return [a, b]; });
    // 布纹和油彩颗粒：固定在画面上
    const tx = mk(W, H), g = tx.getContext('2d'), im = g.createImageData(W, H), dd = im.data;
    for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4, v = 128 + ((x % 4 < 2) !== (y % 4 < 2) ? 5 : -5) + (hash2(x, y) - .5) * 16 + (vnoise(x * .014, y * .09) - .5) * 26; dd[i] = dd[i + 1] = dd[i + 2] = v; dd[i + 3] = 255; }
    g.putImageData(im, 0, 0); s.tex = tx;
    return s;
  },
  draw(ctx, t, s) {
    const k = s.kk, sh = T145.findIndex((a, i) => t < T145[i + 1]), lt = t - T145[Math.max(0, sh)];
    const shot = sh < 0 ? 3 : sh; ctx.save();
    const poly = q => { ctx.moveTo(...q[0]); for (let i = 1; i < q.length; i++) ctx.lineTo(...q[i]); ctx.closePath(); };
    if (shot === 0 || shot === 3) {
      const m = shot ? 1 : 0, gy = LAND ? (m ? 1000 : 826) : (m ? 1560 : 1430), K = k * (LAND ? (m ? 1.02 : .72) : (m ? 1.3 : 1.16)), F = s.fac[m], hx = s.her.x + s.her.w / 2;
      const ox = m ? W * (LAND ? .56 : .5) - hx * K : W * (LAND ? .58 : .56) - hx * K, X = x => ox + x * K, Y = y => gy * k + y * K;
      ctx.drawImage(s.sky[m], 0, 0); ctx.drawImage(F.c, X(0), Y(0) - F.top * K, F.c.width * K, F.c.height * K);
      if (!m) {                                                  // 街对面高楼的影子斜着退下去
        const e = lerp(.52, .3, t / 2.5); ctx.fillStyle = 'rgba(58,34,58,.5)'; ctx.beginPath(); poly([[-10, Y(-1400)], [W * (e - .12), Y(-1400)], [W * (e + .2), Y(0)], [-10, Y(0)]]); ctx.save(); ctx.clip(); ctx.beginPath(); ctx.rect(0, Y(-F.top + 16), W, H); ctx.fill(); ctx.restore();
      }
      const lamp = (w, a) => { if (a <= 0) return; ctx.globalAlpha = a; const x = X(w.x), y = Y(w.y + 4), ww = w.w * K, hh = (w.h - 4) * K, q = ctx.createLinearGradient(0, y, 0, y + hh); q.addColorStop(0, '#FFE7A0'); q.addColorStop(1, '#EFA548'); ctx.fillStyle = q; ctx.fillRect(x, y, ww, hh); ctx.fillStyle = 'rgba(168,92,44,.55)'; ctx.fillRect(x, y, ww, hh * w.sh); if (w !== s.her) { ctx.fillStyle = 'rgba(150,84,48,.6)'; if (w.i % 2) { ctx.beginPath(); poly([[x, y], [x + ww * .3, y], [x + ww * .12, y + hh], [x, y + hh]]); ctx.fill(); ctx.beginPath(); poly([[x + ww, y], [x + ww * .7, y], [x + ww * .88, y + hh], [x + ww, y + hh]]); ctx.fill(); } else { ctx.fillRect(x + ww * .62, y + hh * .62, ww * .1, hh * .38); ctx.beginPath(); poly([[x + ww * .5, y + hh * .64], [x + ww * .84, y + hh * .64], [x + ww * .76, y + hh * .44], [x + ww * .58, y + hh * .44]]); ctx.fill(); } } ctx.globalAlpha = 1; };
      if (m) for (const w of s.wins) { if (w === s.her || w.on > .62) continue; lamp(w, lampOn(lt - .15 - w.on * 2.4)); }
      const w = s.her, wx = X(w.x), wy = Y(w.y + 4), ww = w.w * K, hh = (w.h - 4) * K;          // 她的窗
      lamp(w, m ? 1 : 0); ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, hh); ctx.clip();
      const im = s.fig[m ? 0 : 1], fk = ww / 330; ctx.translate(wx + ww * .58, wy + hh * 1.02 + 60 * fk); ctx.drawImage(im, -390 * fk, -470 * fk, im.width / 2 * fk, im.height / 2 * fk); ctx.restore();
      ctx.fillStyle = m ? '#4E4A58' : '#E8C88C'; ctx.fillRect(wx, wy + hh * .5 - 4 * K, ww, 7 * K);
      ctx.drawImage(s.ground[m], 0, gy * k);
      if (!m) { ctx.fillStyle = 'rgba(70,46,58,.55)'; for (const x of [.1, .9]) { ctx.beginPath(); poly([[W * x, gy * k + 40 * k], [W * x + 14 * k, gy * k + 40 * k], [W * x + 520 * k, gy * k + 62 * k], [W * x + 500 * k, gy * k + 62 * k]]); ctx.fill(); } }
      for (const x of LAND ? [.1, .9] : [.12]) {                 // 路灯
        const lx = W * x, b = gy * k + 46 * k, hh2 = 520 * K; ctx.fillStyle = m ? '#141A20' : '#2F4B44'; ctx.fillRect(lx, b - hh2, 13 * k, hh2); ctx.fillRect(lx - 9 * k, b - 40 * k, 31 * k, 40 * k); ctx.fillRect(lx - 14 * k, b - hh2, 41 * k, 9 * k); ctx.fillStyle = m ? '#FFE9B4' : '#F4EBD2'; ctx.beginPath(); ctx.arc(lx + 6 * k, b - hh2 - 24 * k, 25 * k, 0, TAU); ctx.fill();
        if (m) { const q = ctx.createRadialGradient(lx + 6 * k, b - hh2 - 24 * k, 10, lx + 6 * k, b - hh2 - 24 * k, 230 * k); q.addColorStop(0, 'rgba(255,214,130,.45)'); q.addColorStop(1, 'rgba(255,214,130,0)'); ctx.fillStyle = q; ctx.fillRect(lx - 240 * k, b - hh2 - 270 * k, 500 * k, 500 * k); }
      }
      ctx.fillStyle = m ? '#0F151C' : '#4A4440'; ctx.fillRect(0, gy * k + (LAND ? -505 : -560) * k * (m ? 1.02 : 1), W, 3 * k);
      const tk = k * (LAND ? (m ? .9 : .76) : 1.12), tx = m ? lerp(W * (LAND ? 1.02 : 1.05), W * (LAND ? -.05 : -.75), eInOutCubic(clamp(lt / 2.5))) : lerp(W * (LAND ? .3 : .12), W * (LAND ? -.82 : -1.5), eInCubic(clamp(lt / 2.5)) * .55 + lt / 2.5 * .45), ty = gy * k + (LAND ? 208 : 210) * k;
      ctx.fillStyle = m ? 'rgba(4,6,12,.6)' : 'rgba(50,30,40,.5)'; ctx.fillRect(tx + 60 * tk, ty - 6 * k, (m ? 1290 : 1420) * tk, 26 * k); const T = s.tram[m]; ctx.drawImage(T, tx - 40 * tk, ty - 600 * tk, T.width * tk, T.height * tk);
      if (m) { const q = ctx.createLinearGradient(0, ty, 0, ty + 90 * k); q.addColorStop(0, 'rgba(255,205,120,.35)'); q.addColorStop(1, 'rgba(255,205,120,0)'); ctx.fillStyle = q; ctx.fillRect(tx + 100 * tk, ty + 18 * k, 1200 * tk, 90 * k); }
    } else if (shot === 1) {
      // 太阳慢慢转：dz 变小，光块右移，扫上她的脸
      const dz = lerp(LAND ? 1.02 : 1.3, LAND ? .64 : .9, lt / 2.7), sl = LAND ? .3 : .42, V = s.V, D = s.D, ZF = s.ZF, P = s.panes();
      ctx.drawImage(s.room[0], 0, 0);
      const wall = P.map(([a, b, c, d]) => [[a, c], [b, c], [b, d], [a, d]].map(([z, y]) => { const x = (D - z) / dz; return s.pr(x, y - sl * x, D); }));
      const floor = P.map(([a, b, c, d]) => [[a, c], [b, c], [b, d], [a, d]].map(([z, y]) => { const x = y / sl; return s.pr(x, 0, z + dz * x); }));
      const fl = s.pr(0, 0, D)[1], x0 = s.pr(0, 0, D)[0], im = s.fig, B = im[0].width / 2, Bh = im[0].height / 2;
      const put = (g, c, x, y, z) => { const [px, py] = s.pr(x, y, z), q = V.f * k / (z + V.cz) * .002; ctx.drawImage(c, px - 390 * q, py - 470 * q, B * q, Bh * q); };
      ctx.save(); ctx.beginPath(); ctx.rect(x0, 0, W, fl); ctx.clip(); ctx.beginPath(); wall.forEach(poly); ctx.clip(); ctx.drawImage(s.room[1], 0, 0);
      put(ctx, s.figSh, V.fx + (D - ZF) / dz, .47 - sl * (D - ZF) / dz, D); ctx.restore();
      ctx.save(); ctx.beginPath(); ctx.rect(0, fl, W, H); ctx.clip(); ctx.beginPath(); floor.forEach(poly); ctx.clip(); ctx.drawImage(s.room[1], 0, 0); ctx.restore();
      // 椅脚和鞋底的接触阴影
      for (const [x, w] of [[-.54, .22], [-.2, .1], [.14, .1]]) { const [px, py] = s.pr(V.fx + x, 0, ZF), q = V.f * k / (ZF + V.cz); ctx.fillStyle = 'rgba(34,12,14,.5)'; ctx.beginPath(); ctx.ellipse(px, py + 2 * k, w * q, 9 * k, 0, 0, TAU); ctx.fill(); }
      const br = Math.sin(lt * 2.1) * .0016; put(ctx, im[0], V.fx, .47 + br, ZF);
      ctx.save(); ctx.beginPath(); P.map(([a, b, c, d]) => [[a, c], [b, c], [b, d], [a, d]].map(([z, y]) => { const x = (ZF - z) / dz; return s.pr(x, y - sl * x, ZF); })).forEach(poly); ctx.clip(); put(ctx, im[1], V.fx, .47 + br, ZF); ctx.restore();
    } else {
      // 近景：光边从左压过来，她抽出信纸，眼睛跟着往下看
      const bg = (c, z) => { const q = LAND ? 2.1 : 1.9; ctx.drawImage(c, W * .5 - W * q * (LAND ? .62 : .72), H * .5 - H * q * (LAND ? .42 : .46), W * q, H * q); };
      const e = W * lerp(LAND ? .7 : .72, LAND ? .82 : .95, lt / 2.3), lightWall = () => { ctx.beginPath(); poly([[W * .3 - 0, -10], [e - W * .02, -10], [e + H * .3, H + 10], [W * .3 + H * .3, H + 10]]); poly([[-10, -10], [W * .3 - 34 * k, -10], [W * .3 - 34 * k + H * .3, H + 10], [-10, H + 10]]); };
      ctx.fillStyle = '#4D7C75'; ctx.fillRect(0, 0, W, H); const ws = (i, dx) => { ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, H); ctx.clip(); ctx.drawImage(s.room[i], s.pr(.9, 1.2, s.D)[0], LAND ? 40 : 600, W * .42, H * .42, 0, 0, W, H); ctx.restore(); };
      ws(0); ctx.save(); lightWall(); ctx.clip(); ws(1); ctx.restore();
      const q = k * (LAND ? .92 : 1.02), bx = W * (LAND ? .67 : .74), by = H * (LAND ? .4 : .42), nod = .02 + .075 * smooth(.5, 1.6, lt), li = lt < .9 ? 0 : lt < 1.25 ? 1 : lt > 1.72 && lt < 1.84 ? 2 : 1;
      // 影子落在后墙
      ctx.save(); lightWall(); ctx.clip(); const sX = bx + 330 * k, sY = by + 120 * k; if (!s.bSh) s.bSh = [s.bust[0][1], s.bustHead[0][0]].map(c => { const o = mk(c.width, c.height), g = o.getContext('2d'); g.drawImage(c, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = '#648A7E'; g.fillRect(0, 0, o.width, o.height); return o; });
      ctx.drawImage(s.bSh[0], sX - 1000 * q, sY - 560 * q, 1500 * q, 2500 * q); ctx.drawImage(s.bSh[1], sX - 520 * q, sY - 520 * q, 1000 * q, 1000 * q); ctx.restore();
      const body = i => { const B = n => ctx.drawImage(s.bust[i][n], bx - 1000 * q, by - 560 * q, 1500 * q, 2500 * q); B(0); ctx.save(); ctx.translate(bx + 20 * q, by + 150 * q); ctx.rotate(-nod); ctx.drawImage(s.bustHead[li][i], -540 * q, -670 * q, 1000 * q, 1000 * q); ctx.restore(); B(1); };
      const E = W * lerp(LAND ? .55 : .6, LAND ? .82 : 1.05, smooth(.1, 1.5, lt)), litBody = () => { ctx.beginPath(); poly([[-10, -10], [E, -10], [E + H * .1, H + 10], [-10, H + 10]]); };
      body(0); ctx.save(); litBody(); ctx.clip(); body(1); ctx.restore();
      // 信封在近手，信纸由远手往上抽
      const pull = smooth(.35, 1.7, lt), hx = W * (LAND ? .31 : .26), hy = H * (LAND ? .8 : .8), hk = k * (LAND ? .92 : .98);
      const props = i => {
        const L = (a, b) => i ? a : b, ed = L('rgba(120,80,50,.6)', 'rgba(40,30,30,.6)');
        ctx.save(); ctx.translate(hx, hy); ctx.rotate(-.12); ctx.scale(hk, hk);
        const pu = -30 - pull * (LAND ? 190 : 230);
        // 远手捏着信纸上沿
const far = n => { const a = s.hands[i][n]; ctx.save(); ctx.translate(196, pu - 96); ctx.rotate(1.02); ctx.scale(.78, .78); ctx.drawImage(a, -560, -260); ctx.restore(); }; far(0);
        s.paint2(ctx, [[-190, pu - 260], [170, pu - 290], [186, 60], [-176, 60]], L('#FFF8E4', '#A89F95'), L('#E8D4AC', '#7C736B'));
        ctx.save(); ctx.beginPath(); poly([[-190, pu - 260], [170, pu - 290], [186, 60], [-176, 60]]); ctx.clip(); ctx.strokeStyle = L('rgba(74,58,66,.72)', 'rgba(44,36,38,.6)'); ctx.lineWidth = 3.4; ctx.lineCap = 'round';
        for (let r = 0; r < 9; r++) { ctx.beginPath(); const y = pu - 214 + r * 46, n = r === 0 ? 13 : r === 7 ? 16 : 30; for (let j = 0; j <= n; j++) { const x = -140 + j * 9.6, yy = y - (x + 140) * .083 + Math.sin(j * 2.1 + r * 5) * 8 * (hash2(j, r) > .18 ? 1 : 0); hash2(j >> 2, r + 40) < .12 || !j ? ctx.moveTo(x, yy) : ctx.lineTo(x, yy); } ctx.stroke(); }
        ctx.strokeStyle = L('rgba(190,150,100,.7)', 'rgba(70,60,56,.7)'); ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-184, pu - 60); ctx.lineTo(178, pu - 88); ctx.stroke(); ctx.restore();
        far(1);
        // 信封
        s.paint2(ctx, [[-250, -40], [250, -40], [250, 250], [-250, 250]], L('#F0D9A8', '#8C8278'), L('#D9B77C', '#655C55')); ctx.strokeStyle = ed; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(-250, 250); ctx.lineTo(-20, 80); ctx.lineTo(20, 80); ctx.lineTo(250, 250); ctx.moveTo(-250, -40); ctx.lineTo(-20, 86); ctx.moveTo(250, -40); ctx.lineTo(20, 86); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(-250, -40); for (let j = 0; j <= 25; j++) ctx.lineTo(-250 + j * 20, -40 - hash1(j + 3) * 14); ctx.lineTo(250, -32); ctx.fillStyle = L('#FFF3D2', '#A0958A'); ctx.fill();
        ctx.fillStyle = L('#A8352A', '#54252A'); ctx.beginPath(); ctx.arc(0, 88, 24, 0, TAU); ctx.fill();
        ctx.save(); ctx.translate(262, 150); ctx.rotate(LAND ? .5 : .72); ctx.scale(.9, .9); ctx.drawImage(s.hands[i][0], -560, -260); ctx.restore(); ctx.restore();
      };
      props(0); ctx.save(); litBody(); ctx.clip(); props(1); ctx.restore();
    }
    ctx.restore();
    ctx.globalCompositeOperation = 'overlay'; ctx.globalAlpha = .55; ctx.drawImage(s.tex, 0, 0); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    vignette(ctx, .28, .5, '24,14,18');
    const cap = shot === 0 ? '清晨七点' : shot === 3 ? '傍晚七点' : null;
    if (cap) { ctx.globalAlpha = (shot && LAND ? smooth(1.45, 1.9, lt) : smooth(.3, .8, lt)) * (1 - smooth(2.1, 2.4, lt) * (shot === 0)); ctx.font = `700 ${(LAND ? 46 : 58) * k}px 'Noto Serif SC'`; ctx.textAlign = LAND ? 'right' : 'left'; ctx.fillStyle = '#F8EED6'; ctx.shadowColor = 'rgba(20,10,14,.7)'; ctx.shadowBlur = 12 * k; ctx.fillText(cap, LAND ? W - 84 * k : 72 * k, H - (LAND ? 44 : 70) * k); ctx.shadowBlur = 0; ctx.globalAlpha = 1; }
  }
});
