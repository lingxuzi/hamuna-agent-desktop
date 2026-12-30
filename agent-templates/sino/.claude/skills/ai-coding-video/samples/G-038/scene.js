// G-038 同脚本三画风独立对照演绎：同一滴雨落进扁平、纸艺、写实三个世界；每次换画风，都由这滴雨放大成镜片完成
// 素材：生图（纸艺剖面）、生视频（写实草沟）、旁白、配乐 CC0；扁平世界按纸艺图的构图用代码重画。世界坐标统一为 960×640
scene({
  id: 'G-038',
  name: '同脚本三画风独立对照演绎',
  dur: 15,
  still: 2.86,
  fonts: ["900 60px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "400 60px 'ZCOOL KuaiLe'", "700 60px 'Noto Serif SC'"],
  text: '雨落在城市，流进雨水花园植物让它慢下来，土壤让它渗下去美国地质调查局连测四年四座花园都留住了96%以上的雨雪水同一滴雨，三种画法扁平纸艺写实沙土黏草坪原生植物100数据报告2004200520062007·–USGSIR-',

  async init() {
    await loadAssets();
    const s = { paper: await loadImage('style_paper.jpg'), vid: await loadVideo('style_cinema.mp4'), a: mk(W, H) };
    // 纸艺世界的前景卡纸：赤陶色厚纸，撕边露白
    const R = mulberry32(8), card = s.card = mk(W, 520), g = card.getContext('2d');
    const edge = (off, k) => { g.beginPath(); g.moveTo(-20, 530); for (let x = -20; x <= W + 20; x += 7) g.lineTo(x, off + 26 * Math.sin(x / W * 4.2 + .5) + fbm(x * .05, k, 3) * 16 + (hash1(x + k * 991) - .5) * 5); g.lineTo(W + 20, 530); g.closePath(); };
    g.save(); g.shadowColor = 'rgba(40,18,8,.5)'; g.shadowBlur = 26; g.shadowOffsetY = -9; edge(40, 1); g.fillStyle = '#F3E3CC'; g.fill(); g.restore();
    edge(49, 2); g.fillStyle = '#B9573A'; g.fill();
    g.globalCompositeOperation = 'source-atop'; g.globalAlpha = .5;
    g.drawImage(makePaper('#B9573A', { w: W >> 1, h: 260, grain: 26, fiber: .8, blot: 14, seed: 38 }), 0, 0, W, 520);
    return s;
  },

  async draw(ctx, t, s) {
    const U = SHORT / 1080, VH = LAND ? 1080 : 1600;
    const C = { sky: '#BFE4E2', cream: '#FFF1D8', coral: '#FF6A48', deep: '#D9482B', teal: '#0C8577', dark: '#095A55', navy: '#152F4E', mus: '#F8B62F', pink: '#FFC7B2', blue: '#2A7DE1', soil: '#7A3E35' };
    const SANS = "'Noto Sans SC'", KU = "'ZCOOL KuaiLe'", SER = "'Noto Serif SC'";
    // ---------- 这滴雨的行程（世界坐标） ----------
    const T1 = 2.35, T2 = 6.0, T3 = 11.75;                                                   // 三次换场的起点
    const PATH = [[0, [300, 62]], [.95, [262, 318]], [1.15, [272, 306]], [1.35, [286, 322]], [2.2, [392, 322]], [2.7, [396, 296]],
      [3.4, [398, 296]], [4.35, [386, 352]], [4.9, [384, 398]], [5.5, [392, 462]], [6.0, [470, 484]], [6.5, [500, 486]]];
    const pos = q => { let i = 0; while (i < PATH.length - 2 && q > PATH[i + 1][0]) i++; const [a, p] = PATH[i], [b, r] = PATH[i + 1], u = inv(a, b, q), e = i === 0 ? u * u * .72 + u * .28 : i === 1 ? eOutCubic(u) : i === 2 ? eInCubic(u) : smooth(0, 1, u); return [lerp(p[0], r[0], e), lerp(p[1], r[1], e)]; };
    const D = pos(t);
    // ---------- 镜头：跟着雨滴，边界压住（避开纸艺图右下角） ----------
    const zk = LAND ? [[0, 2.02], [1.2, 2.2], [2.6, 2.75], [4.2, 2.7], [5.6, 2.5], [6.6, 2.35]] : [[0, 2.5], [1.2, 2.55], [2.6, 3.1], [4.2, 3.05], [5.6, 2.8], [6.6, 2.7]];
    const z = keyAt(zk, t), L = .5;
    const fx = keyAt([[0, LAND ? 480 : 268], [1.1, LAND ? 400 : 285], [2.3, 400], [4.3, 400], [6, 470]], t), fy = keyAt([[0, 190], [1.2, 262], [2.6, 300], [4.2, 330], [5.6, 430], [6.4, 450]], t);
    const maxX = LAND ? 960 : 832, maxY = LAND ? 572 : 640;
    const cam = { z, x: clamp(fx, W / 2 / z, maxX - W / 2 / z), y: clamp(fy, VH / 2 / z, maxY - VH / 2 / z), w: W, h: VH };
    const toS = (p, c = cam) => [(p[0] - c.x) * c.z + c.w * L, (p[1] - c.y) * c.z + c.h / 2];
    const enter = (g, c) => { g.translate(c.w * L, c.h / 2); g.scale(c.z, c.z); g.translate(-c.x, -c.y); };

    // ---------- 雨滴外形（尖头朝上，半径 r） ----------
    const dropPath = (g, x, y, r, st = 1) => { g.beginPath(); g.moveTo(x, y - r * 2.05 * st); g.bezierCurveTo(x + r * .28, y - r * 1.3 * st, x + r, y - r * .72, x + r, y); g.arc(x, y, r, 0, Math.PI); g.bezierCurveTo(x - r, y - r * .72, x - r * .28, y - r * 1.3 * st, x, y - r * 2.05 * st); g.closePath(); };
    const flatDrop = (g, x, y, r, st) => { dropPath(g, x, y, r, st); g.fillStyle = C.blue; g.fill(); g.save(); g.clip(); g.fillStyle = '#1A5FB8'; g.beginPath(); g.arc(x + r * .75, y + r * .2, r * 1.15, 0, TAU); g.fill(); g.restore(); g.strokeStyle = '#fff'; g.lineWidth = r * .17; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r * .62, Math.PI * .68, Math.PI * 1.12); g.stroke(); };
    const paperDrop = (g, x, y, r, st) => {
      g.save(); g.shadowColor = 'rgba(20,20,30,.55)'; g.shadowBlur = r * .5 * (g.__z || 1); g.shadowOffsetY = r * .22 * (g.__z || 1); g.shadowOffsetX = r * .12 * (g.__z || 1); dropPath(g, x, y, r, st); g.fillStyle = '#EAF6F8'; g.fill(); g.restore();
      for (const [k, c, dy] of [[.84, '#9AD2E2', .04], [.62, '#54AECB', .12], [.36, '#E9F8FB', .25]]) { g.save(); g.shadowColor = 'rgba(10,50,70,.45)'; g.shadowBlur = r * .12 * (g.__z || 1); g.shadowOffsetY = r * .05 * (g.__z || 1); dropPath(g, x + (k < .5 ? -r * .18 : 0), y + r * dy, r * k, st); g.fillStyle = c; g.fill(); g.restore(); }
    };
    // 玻璃水滴：里面是上下颠倒的背景
    const glassDrop = (g, src, x, y, r, st = 1, sw = W, sh = VH) => {
      g.save(); dropPath(g, x, y, r, st); g.clip();
      const k = 5.2, w = r * 2 * k, h = r * 3 * k; const sx = clamp(x - w / 2, 0, Math.max(0, sw - w)), sy = clamp(y - h / 2, 0, Math.max(0, sh - h));
      g.translate(x, y - r * .5); g.scale(1, -1); g.drawImage(src, sx, sy, Math.min(w, sw), Math.min(h, sh), -r * 1.1, -r * 1.7, r * 2.2, r * 3.4); g.restore();
      g.save(); dropPath(g, x, y, r, st); const rg = g.createRadialGradient(x - r * .1, y - r * .1, r * .35, x, y, r * 1.15); rg.addColorStop(0, 'rgba(225,246,255,.42)'); rg.addColorStop(.7, 'rgba(205,238,255,.12)'); rg.addColorStop(1, 'rgba(4,18,12,.62)'); g.fillStyle = rg; g.fill(); g.lineWidth = r * .05; g.strokeStyle = 'rgba(255,255,255,.75)'; g.stroke(); g.clip();
      g.fillStyle = 'rgba(255,255,255,.92)'; g.beginPath(); g.ellipse(x - r * .42, y - r * .28, r * .13, r * .3, .45, 0, TAU); g.fill(); g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = r * .09; g.lineCap = 'round'; g.beginPath(); g.arc(x, y, r * .76, .25, 1.35); g.stroke(); g.restore();
    };

    // ============ 世界一：扁平矢量 ============
    const poly = (g, c, ...p) => { g.fillStyle = c; g.beginPath(); p.forEach((q, i) => i ? g.lineTo(q[0], q[1]) : g.moveTo(q[0], q[1])); g.closePath(); g.fill(); };
    const disc = (g, c, x, y, r) => { g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
    const blade = (g, c, x, y, len, a, w) => { const ex = x + Math.sin(a) * len, ey = y - Math.cos(a) * len, mx = x + Math.sin(a * .35) * len * .55, my = y - Math.cos(a * .35) * len * .6; g.fillStyle = c; g.beginPath(); g.moveTo(x - w / 2, y); g.quadraticCurveTo(mx - w * .6, my, ex, ey); g.quadraticCurveTo(mx + w * .6, my, x + w / 2, y); g.fill(); };
    const tuft = (g, x, y, n, len, cols, sd, w = 11) => { for (let i = 0; i < n; i++) { const u = n > 1 ? i / (n - 1) * 2 - 1 : 0, h = hash1(sd * 31 + i); blade(g, cols[i % cols.length], x + u * len * .16, y, len * (1 - .35 * u * u) * (.82 + h * .3), u * .78 + Math.sin(t * 2.1 + sd + i * .5) * .035, w); } };
    const leafy = (g, x, y, len, a, c, c2) => { g.save(); g.translate(x, y); g.rotate(a + Math.sin(t * 1.8 + x) * .03); g.strokeStyle = c2; g.lineWidth = 3; g.beginPath(); g.moveTo(0, 0); g.lineTo(0, -len); g.stroke(); for (let i = 0; i < 5; i++) for (const q of [-1, 1]) { const yy = -len * (.24 + i * .17), l = len * (.4 - i * .05); g.fillStyle = q > 0 ? c : c2; g.beginPath(); g.moveTo(0, yy); g.quadraticCurveTo(q * l * .4, yy - l * .62, q * l, yy - l * .5); g.quadraticCurveTo(q * l * .7, yy + l * .12, 0, yy); g.fill(); } g.restore(); };
    const flower = (g, x, y, r, c, c2) => { const a = Math.sin(t * 1.6 + x) * .06; for (let i = 0; i < 5; i++) { g.save(); g.translate(x, y); g.rotate(a + i * TAU / 5); g.fillStyle = i % 2 ? c : c2; g.beginPath(); g.ellipse(0, -r * .6, r * .43, r * .6, 0, 0, TAU); g.fill(); g.restore(); } disc(g, C.mus, x, y, r * .24); };
    const flat = (g, c, o = {}) => {
      g.save(); enter(g, c);
      g.fillStyle = C.sky; g.fillRect(-60, -80, 1100, 700);
      disc(g, '#fff', 120, 26, 46); disc(g, '#fff', 62, 34, 34); disc(g, '#fff', 172, 42, 26); g.fillStyle = '#fff'; g.fillRect(28, 38, 168, 30); disc(g, C.sky, -4, 80, 0);
      // 远山
      g.fillStyle = '#7FC4B4'; g.beginPath(); g.moveTo(400, 260); g.quadraticCurveTo(640, -60, 1000, 150); g.lineTo(1000, 300); g.lineTo(400, 300); g.fill();
      g.fillStyle = '#4FA997'; g.beginPath(); g.moveTo(440, 270); g.quadraticCurveTo(700, 60, 1000, 210); g.lineTo(1000, 320); g.lineTo(440, 320); g.fill();
      // 楼群
      const bld = (x, y, w, h, c1, c2, nx, ny, lit) => { g.fillStyle = c1; g.fillRect(x, y, w, h); g.fillStyle = c2; g.fillRect(x + w * .72, y, w * .28, h); const gx = w / (nx + .6), gy = h / (ny + .8); for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { g.fillStyle = hash1(i * 7 + j * 13 + x) < lit ? '#FFE39A' : 'rgba(21,47,78,.32)'; g.fillRect(x + gx * (i + .45), y + gy * (j + .6), gx * .5, gy * .48); } };
      bld(318, 88, 46, 118, C.cream, '#EBD3AC', 3, 7, .3); bld(138, 97, 52, 100, C.mus, '#DE9A17', 3, 5, .3);
      poly(g, C.deep, [234, 46], [241, 6], [248, 46]); bld(208, 46, 68, 158, C.coral, C.deep, 4, 10, .45);
      bld(94, 132, 72, 78, C.navy, '#0E2138', 4, 4, .5); bld(166, 150, 66, 56, C.pink, '#F0A68C', 4, 3, .2); bld(270, 130, 62, 74, '#fff', '#DDEBEA', 4, 4, .15); bld(364, 142, 30, 64, C.coral, C.deep, 2, 4, .3);
      // 灌木带、树、路灯
      for (let i = 0; i < 11; i++) disc(g, i % 2 ? C.teal : C.dark, 40 + i * 42, 218 + (i % 3) * 7, 32); g.fillStyle = C.dark; g.fillRect(-60, 222, 560, 60);
      g.fillStyle = C.soil; g.fillRect(28, 120, 13, 126); poly(g, C.soil, [34, 165], [62, 132], [67, 137], [40, 180]); disc(g, C.teal, 30, 92, 40); disc(g, '#17A08E', 66, 118, 30); disc(g, '#17A08E', 6, 124, 28); disc(g, C.mus, 48, 78, 9);
      // 人行道：透视方砖
      const SW = [[-60, 262], [150, 262], [368, 344], [368, 362], [-60, 432]];
      poly(g, '#5C6C7E', [-60, 236], [150, 236], [178, 268], [-60, 268]);
      g.save(); g.beginPath(); SW.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.clip(); g.fillStyle = C.cream; g.fillRect(-60, 250, 460, 200);
      const pq = (u, v) => { const a = [lerp(-60, 150, u), 262], b = [lerp(-160, 372, u), lerp(420, 344, u)]; const w = v * v * .45 + v * .55; return [lerp(a[0], b[0], w), lerp(a[1], b[1], w)]; };
      for (let i = 0; i < 6; i++) for (let j = 0; j < 5; j++) { const h = hash1(i * 5 + j * 17 + 3); poly(g, h < .25 ? C.pink : h < .4 ? C.mus : h < .52 ? '#E9D8B8' : C.cream, pq(i / 6 + .006, j / 5 + .01), pq((i + 1) / 6 - .006, j / 5 + .01), pq((i + 1) / 6 - .006, (j + 1) / 5 - .012), pq(i / 6 + .006, (j + 1) / 5 - .012)); }
      // 水沿砖面流向花园
      if (!o.quiet) { g.strokeStyle = C.blue; g.lineCap = 'round'; for (let i = 0; i < 7; i++) { const u = (t * .55 + hash1(i + 5)) % 1, y = 300 + i * 8, x = lerp(40, 380, u); g.lineWidth = 3.4; g.globalAlpha = Math.sin(u * Math.PI); g.beginPath(); g.moveTo(x, lerp(y, 344, u)); g.lineTo(x + 34, lerp(y, 344, Math.min(1, u + .1))); g.stroke(); } g.globalAlpha = 1; }
      g.restore();
      poly(g, C.deep, [-60, 420], [368, 346], [368, 366], [-60, 446]);
      g.fillStyle = C.navy; g.fillRect(73, 46, 8, 222); g.fillRect(66, 262, 22, 9); g.fillRect(66, 34, 46, 9); disc(g, C.mus, 77, 50, 12);
      // 矮墙
      g.fillStyle = C.deep; g.fillRect(740, 188, 300, 150); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { g.fillStyle = (i * 3 + j) % 4 ? C.coral : '#FF8B6C'; g.fillRect(742 + i * 56 - (j % 2) * 26, 191 + j * 37, 52, 33); }
      disc(g, C.teal, 830, 18, 60); disc(g, '#17A08E', 905, 30, 66); g.fillStyle = C.soil; g.fillRect(872, 60, 18, 128);
      // 土层剖面
      g.fillStyle = C.soil; g.beginPath(); g.moveTo(-60, 440); g.lineTo(366, 362); g.quadraticCurveTo(480, 392, 610, 352); g.quadraticCurveTo(760, 312, 1040, 322); g.lineTo(1040, 900); g.lineTo(-60, 900); g.fill();
      g.fillStyle = '#9C5344'; g.beginPath(); g.moveTo(-60, 480); g.quadraticCurveTo(300, 392, 520, 412); g.quadraticCurveTo(800, 400, 1040, 370); g.lineTo(1040, 900); g.lineTo(-60, 900); g.fill();
      const R = mulberry32(21); for (let i = 0; i < 74; i++) { const x = -40 + R() * 1060, y = 398 + R() * 220, r = 6 + R() * 15; if (x < 340 && y < 436 - x * .12) continue; g.fillStyle = [C.cream, C.mus, C.pink, '#C9705A', '#E8C79C'][i % 5]; g.save(); g.translate(x, y); g.rotate(R() * 3); g.beginPath(); g.ellipse(0, 0, r, r * .72, 0, 0, TAU); g.fill(); g.restore(); }
      // 地下水
      const rv = (dy, k) => { g.beginPath(); for (let x = -60; x <= 1040; x += 12) { const y = 484 + 18 * Math.sin(x / 105 + .9) + dy + 3 * Math.sin(x / 40 - t * 3 + k); x > -60 ? g.lineTo(x, y) : g.moveTo(x, y); } for (let x = 1040; x >= -60; x -= 12) g.lineTo(x, 522 + 18 * Math.sin(x / 105 + .9) - dy * .4 + 3 * Math.sin(x / 46 - t * 3 + k)); g.closePath(); };
      rv(-14, 0); g.fillStyle = '#123F6E'; g.fill(); rv(-3, 1); g.fillStyle = C.blue; g.fill(); rv(14, 2); g.fillStyle = '#6FC3F5'; g.fill();
      // 根
      const root = (x, y, k) => { g.strokeStyle = C.pink; g.lineCap = 'round'; for (let i = -3; i <= 3; i++) { g.lineWidth = 5 - Math.abs(i) * .9; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + i * 7 * k, y + 34 * k, x + i * 17 * k, y + (74 - Math.abs(i) * 11) * k); g.stroke(); } };
      root(384, 360, .9); root(616, 356, 1.12);
      // 洼地积水和草坡
      g.fillStyle = '#6FC3F5'; g.beginPath(); g.ellipse(490, 352, 66, 15, 0, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = 2.4; for (let i = 0; i < 2; i++) { const u = (t * .8 + i * .5) % 1; g.globalAlpha = 1 - u; g.beginPath(); g.ellipse(490, 351, 12 + u * 48, 3 + u * 10, 0, 0, TAU); g.stroke(); } g.globalAlpha = 1;
      g.fillStyle = '#17A08E'; g.beginPath(); g.moveTo(520, 372); g.quadraticCurveTo(700, 318, 1040, 316); g.lineTo(1040, 340); g.quadraticCurveTo(720, 332, 540, 378); g.fill();
      // 植物：位置和纸艺图对齐
      const GR = ['#17A08E', C.dark, '#54C08F'], GY = ['#A9D35A', '#54C08F', '#17A08E'];
      tuft(g, 412, 320, 9, 185, [C.dark, C.teal], 3, 13); leafy(g, 520, 330, 150, .05, C.teal, C.dark); tuft(g, 208, 292, 9, 84, GR, 5); leafy(g, 238, 300, 92, .1, '#54C08F', C.teal);
      tuft(g, 320, 338, 13, 142, GR, 1, 12); for (const [x, y] of [[300, 172], [338, 180], [290, 214]]) { g.strokeStyle = C.dark; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(320, 330); g.stroke(); for (let i = 0; i < 4; i++) disc(g, C.pink, x + (i % 2 ? 5 : -5), y + i * 9, 6); }
      tuft(g, 570, 340, 11, 150, GR, 7, 12); leafy(g, 625, 322, 128, -.08, '#54C08F', C.teal); tuft(g, 752, 326, 15, 190, GR, 2, 15); for (const [x, y] of [[740, 92], [790, 104], [726, 146]]) { g.strokeStyle = C.dark; g.lineWidth = 2.8; g.beginPath(); g.moveTo(x, y); g.lineTo(752, 320); g.stroke(); for (let i = 0; i < 5; i++) disc(g, C.cream, x + (i % 2 ? 6 : -6), y + i * 10, 7); }
      g.strokeStyle = C.dark; g.lineWidth = 5; g.beginPath(); g.moveTo(656, 150); g.quadraticCurveTo(692, 220, 670, 330); g.stroke(); flower(g, 654, 144, 46, C.coral, C.deep); leafy(g, 872, 330, 92, 0, '#A9D35A', '#54C08F');
      g.strokeStyle = C.dark; g.lineWidth = 4; g.beginPath(); g.moveTo(546, 282); g.quadraticCurveTo(560, 320, 548, 352); g.stroke(); flower(g, 546, 280, 32, '#fff', '#DCEBFF'); flower(g, 420, 250, 19, C.mus, '#FFD06B');
      tuft(g, 400, 362, 11, 88, GY, 4, 13); tuft(g, 616, 356, 13, 112, GY, 6, 15); tuft(g, 484, 366, 9, 48, ['#6BC7B8', C.teal], 9, 8);
      // 雨线
      if (!o.quiet) { g.lineCap = 'round'; for (let i = 0; i < 46; i++) { const h = hash1(i * 3 + 1), u = (t * (.9 + h * .5) + hash1(i + 77)) % 1, x = hash1(i * 7 + 2) * 960 - u * 34, y = lerp(-60, 350, u); g.strokeStyle = i % 3 ? '#fff' : C.blue; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x - 2.6, y + 26); g.stroke(); } }
      g.restore();
    };
    const flatFore = (g) => { // 前景土坡，字幕直接写在坡上
      g.fillStyle = C.coral; g.beginPath();
      if (LAND) { g.moveTo(-10, 1090); g.lineTo(-10, 838); g.bezierCurveTo(520, 800, 900, 960, 1330, 1090); } else { g.moveTo(-10, 1930); g.lineTo(-10, 1545); g.bezierCurveTo(360, 1490, 760, 1560, 1090, 1610); g.lineTo(1090, 1930); }
      g.fill();
    };

    // ============ 世界二：分层纸艺 ============
    const paper = (g, c, o = {}) => {
      g.save(); enter(g, c); g.__z = c.z;
      g.drawImage(s.paper, 0, 0, 960, 640);
      // 地下水的波光
      g.save(); g.beginPath(); [[150, 478], [250, 468], [330, 478], [410, 492], [480, 484], [560, 496], [680, 492], [860, 510], [850, 538], [700, 520], [610, 546], [520, 552], [450, 520], [330, 500], [200, 496]].forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.clip(); g.globalCompositeOperation = 'screen'; g.lineCap = 'round';
      for (let i = 0; i < 16; i++) { const u = (t * .22 + hash1(i + 3)) % 1, x = lerp(150, 850, u), y = 484 + hash1(i * 5) * 52; g.strokeStyle = `rgba(170,255,240,${.5 * Math.sin(u * Math.PI)})`; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 18, y - 5, x + 40, y + 2); g.stroke(); } g.restore();
      // 纸雨滴
      if (!o.quiet) for (let i = 0; i < 9; i++) { const u = (t * .42 + hash1(i + 41)) % 1, x = [470, 505, 540, 580, 448, 520, 700, 350, 610][i], y = lerp(-20, 300 + (i % 3) * 22, u); g.globalAlpha = inv(1, .9, u); paperDrop(g, x, y, 5.4 + hash1(i) * 3, 1); } g.globalAlpha = 1;
      // 土壤让它渗下去：小水滴顺着根和石缝往下
      const sk = o.soak || 0; if (sk > 0) for (let i = 0; i < 20; i++) { const u = sk * 1.75 - hash1(i + 9) * .75; if (u <= 0 || u >= 1) continue; const x0 = i % 2 ? 384 : 610, x = x0 + (hash1(i + 2) - .5) * 150 * Math.pow(u, .7) + Math.sin(u * 12 + i) * 4, y = lerp(368, 478, u); g.globalAlpha = Math.min(1, u * 8, (1 - u) * 8); paperDrop(g, x, y, 4.6, .9); } g.globalAlpha = 1;
      g.__z = 1; g.restore();
    };
    const paperFore = (g) => { if (LAND) { g.save(); g.translate(-60, 742); g.rotate(.115); g.scale(1.12, 1); g.drawImage(s.card, 0, 0); g.restore(); } else g.drawImage(s.card, 0, 1500, W, 520); };

    // ============ 世界三：写实影像 ============
    const inC = t >= T2 - .1, vq = clamp((t - T2) / (T3 - T2 + .1), 0, 1.6);
    if (inC) await s.vid.at(clamp(2.46 * (1 - Math.cos(Math.PI * vq)), 0, 4.96));
    const PV = lerp(1420, 1190, eInOutCubic(inv(8.25, 8.85, t))); // 竖版影像高
    const cine = (g) => {
      if (LAND) { const k = 1.03; g.drawImage(s.vid.el, -W * (k - 1) / 2, -H * (k - 1) / 2, W * k, H * k); } else { const sh = 720, sw = 720 * W / PV; g.drawImage(s.vid.el, 640 - sw / 2 - 40, 0, sw, sh, 0, 0, W, PV); g.fillStyle = '#EEF2EA'; g.fillRect(0, PV, W, H - PV); }
    };

    // ---------- 字幕：每个世界一种写法 ----------
    const line = (g, txt, x, y, font, col, a) => { g.globalAlpha = a; g.font = font; g.fillStyle = col; g.textAlign = 'left'; g.textBaseline = 'alphabetic'; g.fillText(txt, x, y); g.globalAlpha = 1; };
    const cap1 = g => { const f = `900 ${LAND ? 66 : 92}px ${SANS}`; const a = inv(-.2, .05, t), b = inv(1.35, 1.6, t); if (LAND) { line(g, '雨落在城市，', 70, 940, f, C.cream, a); line(g, '流进雨水花园', 70, 1026, f, C.cream, b); } else { line(g, '雨落在城市，', 72, 1698, f, C.cream, a); line(g, '流进雨水花园', 72, 1818, f, C.cream, b); } };
    const cap2 = g => { const f = `400 ${LAND ? 68 : 96}px ${KU}`; const a = inv(2.86, 3.05, t), b = inv(4.32, 4.55, t); if (LAND) { line(g, '植物让它慢下来，', 66, 966, f, '#FFF2DC', a); line(g, '土壤让它渗下去', 66, 1048, f, '#FFF2DC', b); } else { line(g, '植物让它慢下来，', 76, 1716, f, '#FFF2DC', a); line(g, '土壤让它渗下去', 76, 1832, f, '#FFF2DC', b); } };

    // ============ 合成 ============
    const scene1 = g => { flat(g, cam); flatFore(g); };
    const scene2 = g => { paper(g, cam, { soak: inv(4.2, 5.9, t) }); paperFore(g); };
    const scene3 = g => cine(g);
    // 雨滴放大成镜片：先看到下一个世界，再铺满
    const lens = (p, at, next, rim) => {
      const [x, y] = toS(at), r0 = 20 * z, r = r0 * Math.pow(LONG * 1.75 / r0, eInOutCubic(p)), yy = lerp(y, H * .56, smooth(.3, 1, p)), xx = lerp(x, W / 2, smooth(.3, 1, p));
      const g = s.a.getContext('2d'); g.save(); g.clearRect(0, 0, W, H); next(g); g.restore();
      ctx.save(); ctx.shadowColor = 'rgba(8,20,40,.45)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 14; dropPath(ctx, xx, yy, r); ctx.fillStyle = '#123'; ctx.fill(); ctx.restore();
      const m = 1 + .3 * (1 - smooth(.35, 1, p));                                          // 镜片里略放大
      ctx.save(); dropPath(ctx, xx, yy, r); ctx.clip(); ctx.translate(xx, yy); ctx.scale(m, m); ctx.translate(-xx, -yy); ctx.drawImage(s.a, 0, 0); ctx.restore();
      ctx.save(); dropPath(ctx, xx, yy, r); ctx.clip(); const k = Math.min(r * .1, 34); ctx.lineWidth = k * 2; ctx.strokeStyle = rim; ctx.globalAlpha = .9; ctx.stroke(); ctx.lineWidth = k * .7; ctx.strokeStyle = '#fff'; ctx.stroke(); ctx.globalAlpha = 1 - smooth(.4, .8, p); ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineWidth = r * .1; ctx.beginPath(); ctx.arc(xx, yy, r * .68, Math.PI * .8, Math.PI * 1.15); ctx.stroke(); ctx.restore();
    };
    const p1 = inv(T1, T1 + .75, t), p2 = inv(T2, T2 + .8, t);
    const roll = t < 1 ? 1 + .25 * inv(.2, .9, t) : t < 2.2 ? .72 : 1;
    const squash = t > .93 && t < 1.12 ? .55 : roll;
    ctx.save();
    if (t < T1 + .75) {
      scene1(ctx); cap1(ctx);
      const [x, y] = toS(D);
      if (t > .93 && t < 1.7) { const u = inv(.93, 1.7, t), [hx, hy] = toS([262, 338]); ctx.strokeStyle = C.blue; ctx.globalAlpha = 1 - u; ctx.lineWidth = 7 * (1 - u) + 2; ctx.beginPath(); ctx.ellipse(hx, hy, 40 + 190 * eOutCubic(u), 12 + 52 * eOutCubic(u), 0, 0, TAU); ctx.stroke(); for (let i = 0; i < 7; i++) { const a = -Math.PI * (.12 + i * .126), d = 170 * eOutCubic(u); ctx.globalAlpha = 1 - u; disc(ctx, C.blue, hx + Math.cos(a) * d, hy + Math.sin(a) * d * .9 + 190 * u * u, 11 * (1 - u) + 2); } ctx.globalAlpha = 1; }
      if (p1 <= 0) flatDrop(ctx, x, y, 21 * z, squash); else lens(p1, D, scene2, '#EAF6F8'), cap2(ctx);
    } else if (t < T2 + .8) {
      scene2(ctx); cap2(ctx);
      const [x, y] = toS(D);
      if (p2 <= 0) { const r = keyAt([[3.1, 20], [4.4, 17], [4.9, 13], [5.6, 14], [6, 20]], t) * z, w = t > 3 && t < 4.3 ? Math.sin(t * 7) * .07 : 0; ctx.save(); ctx.translate(x, y); ctx.rotate(w); ctx.globalAlpha = 1; paperDrop(ctx, 0, 0, r * eOutBack(inv(T1 + .75, T1 + 1.05, t)), 1); ctx.restore(); }
      else lens(p2, D, scene3, 'rgba(210,240,235,.9)');
    }
    // ---------- 写实段：四座花园的实测 ----------
    const cineInfo = (g, a) => {
      if (a <= 0) return; g.save(); g.globalAlpha = a;
      const INK = LAND ? '#fff' : '#12302A', X = LAND ? 84 : 72;
      if (LAND) { const lg = g.createLinearGradient(0, 0, 1250, 0); lg.addColorStop(0, 'rgba(5,22,18,.72)'); lg.addColorStop(.62, 'rgba(5,22,18,.5)'); lg.addColorStop(1, 'rgba(5,22,18,0)'); g.fillStyle = lg; g.fillRect(0, 0, 1250, H); }
      const put = (txt, x, y, font, col, al = 'left', o = 1) => { g.globalAlpha = a * o; g.font = font; g.fillStyle = col; g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillText(txt, x, y); };
      const Y0 = LAND ? 170 : PV + 104;
      put('美国地质调查局连测四年', X, Y0, `700 ${LAND ? 62 : 74}px ${SER}`, INK, 'left', inv(6.55, 6.85, t) * (LAND ? 1 : 1 - inv(8.45, 8.7, t)));
      // 年份一格一格走
      [2004, 2005, 2006, 2007].forEach((y, i) => { const p = inv(7.0 + i * .34, 7.3 + i * .34, t), x = X + i * (LAND ? 190 : 236), yy = Y0 + (LAND ? 84 : 120), o = LAND ? 1 : 1 - inv(8.45, 8.7, t); put(String(y), x, yy, `900 ${LAND ? 46 : 62}px ${SANS}`, INK, 'left', (.35 + .65 * p) * o * inv(6.7, 6.95, t)); g.globalAlpha = a * o * inv(6.7, 6.95, t); g.fillStyle = LAND ? 'rgba(255,255,255,.3)' : '#C9D6CD'; g.fillRect(x, yy + 20, LAND ? 168 : 208, 8); g.fillStyle = '#5CC4F2'; g.fillRect(x, yy + 20, (LAND ? 168 : 208) * p, 8); });
      // 四个水滴就是四座花园，水位等于留住的比例
      const G = [['黏土·草坪', 96], ['黏土·原生植物', 100], ['沙土·草坪', 100], ['沙土·原生植物', 100]];
      const r = LAND ? 84 : 86, bx = i => LAND ? 178 + i * 256 : 162 + i * 252, by = LAND ? 600 : PV - 222;
      G.forEach(([n, v], i) => {
        const p = eOutBack(inv(8.3 + i * .1, 8.75 + i * .1, t), 1.1); if (p <= 0) return; const x = lerp(LAND ? 520 : W / 2, bx(i), clamp(p)), y = by - (1 - clamp(p)) * 190, rr_ = r * Math.max(.01, p), f = eInOutCubic(inv(8.9 + i * .12, 10.0 + i * .06, t)) * v / 100;
        g.globalAlpha = a; g.save(); dropPath(g, x, y, rr_); g.fillStyle = 'rgba(235,248,250,.26)'; g.fill(); g.clip(); const top = lerp(y + rr_, y - rr_ * 2.05, f);
        g.fillStyle = 'rgba(46,150,222,.92)'; g.beginPath(); g.moveTo(x - rr_ * 1.1, y + rr_ * 1.1); for (let q = -1.1; q <= 1.11; q += .1) g.lineTo(x + q * rr_, top + Math.sin(q * 5 + t * 5 + i) * 4 * (1 - .6 * f)); g.lineTo(x + rr_ * 1.1, y + rr_ * 1.1); g.fill(); const gl = g.createLinearGradient(x - rr_, 0, x + rr_, 0); gl.addColorStop(0, 'rgba(255,255,255,.34)'); gl.addColorStop(.5, 'rgba(255,255,255,0)'); gl.addColorStop(1, 'rgba(0,20,60,.35)'); g.fillStyle = gl; g.fillRect(x - rr_, y - rr_ * 2.1, rr_ * 2, rr_ * 3.2); g.restore();
        dropPath(g, x, y, rr_); g.strokeStyle = '#fff'; g.lineWidth = 5; g.stroke(); g.globalAlpha = a * .85; g.lineCap = 'round'; g.lineWidth = 7; g.beginPath(); g.arc(x, y, rr_ * .76, Math.PI * 1.1, Math.PI * 1.3); g.stroke();
        const o = inv(9.5 + i * .08, 9.9 + i * .08, t); put(`${v}%`, x, y + 16, `900 ${LAND ? 46 : 50}px ${SANS}`, '#fff', 'center', o);
        const nm = n.split('·'); put(nm[0], x, y + r + (LAND ? 46 : 50), `700 ${LAND ? 30 : 36}px ${SANS}`, '#fff', 'center', o); put(nm[1], x, y + r + (LAND ? 84 : 94), `700 ${LAND ? 30 : 36}px ${SANS}`, '#fff', 'center', o);
      });
      // 大数字和字幕
      const n = eOutBack(inv(9.95, 10.3, t), 1.4), nx = LAND ? 84 : 66, ny = LAND ? 935 : PV + 318;
      if (LAND) { put('四座花园都留住了', X, 852, `700 46px ${SER}`, '#fff', 'left', inv(8.6, 8.9, t)); if (n > 0) { g.save(); g.translate(X, 1010); g.scale(n, n); put('96%', -6, 0, `900 168px ${SANS}`, '#8FE0FF', 'left', 1); g.restore(); put('以上的雨雪水', X + 400, 1006, `700 62px ${SER}`, '#fff', 'left', inv(10.4, 10.7, t)); } put('数据：USGS 报告 SIR 2010-5077', X + 400, 936, `700 26px ${SANS}`, 'rgba(255,255,255,.85)', 'left', inv(9.6, 9.9, t)); }
      else { put('四座花园都留住了', X, PV + 112, `700 76px ${SER}`, INK, 'left', inv(8.65, 8.9, t)); if (n > 0) { g.save(); g.translate(X, PV + 412); g.scale(n, n); put('96%', -10, 0, `900 300px ${SANS}`, '#1576C4', 'left', 1); g.restore(); put('以上的雨雪水', X, PV + 530, `700 76px ${SER}`, INK, 'left', inv(10.4, 10.7, t)); } put('数据：USGS 报告 SIR 2010-5077', X, PV + 630, `700 32px ${SANS}`, '#4E6A60', 'left', inv(9.6, 9.9, t)); }
      g.restore();
    };
    if (t >= T2 + .8 && t < T3 + .75) { scene3(ctx); }
    if (t >= T2 + .45 && t < T3 + .35) {
      if (!LAND && t >= T2 + .8) { const lg = ctx.createLinearGradient(0, PV - 640, 0, PV); lg.addColorStop(0, 'rgba(5,22,18,0)'); lg.addColorStop(1, `rgba(5,22,18,${0.8 * inv(8.2, 8.7, t)})`); ctx.fillStyle = lg; ctx.fillRect(0, PV - 640, W, 640); }
      cineInfo(ctx, inv(T2 + .5, T2 + .8, t) * (1 - inv(T3, T3 + .3, t)));
      // 玻璃雨滴落进画面，再分成四个
      if (t > 6.9 && t < 8.75) { const u = inv(6.9, 8.3, t), x = LAND ? 520 : W / 2, y = lerp(LAND ? 330 : -160, LAND ? 420 : PV - 360, LAND ? smooth(0, 1, u) : u * u * .6 + u * .4), o = LAND ? inv(6.95, 7.3, t) : 1; if (!LAND || o > 0) { ctx.globalAlpha = o * (1 - inv(8.45, 8.75, t)); ctx.save(); glassDrop(ctx, s.vid.el, x, y, LAND ? 0.01 : 84, 1, 1280, 720); ctx.restore(); ctx.globalAlpha = 1; } }
      if (LAND && t > 6.7 && t < 8.75) { const u = inv(6.7, 8.3, t); ctx.globalAlpha = 1 - inv(8.45, 8.75, t); glassDrop(ctx, s.vid.el, 1380 - 860 * smooth(.35, 1, u), lerp(-180, 430, eOutCubic(u)), 96, 1, 1280, 720); ctx.globalAlpha = 1; }
    }

    // ============ 收尾：三个世界并排，同一滴雨穿过去 ============
    if (t >= T3) {
      const q = eInOutCubic(inv(T3, T3 + .7, t)), gap = 16, PH = LAND ? 812 : 500, PW = LAND ? (W - gap * 2) / 3 : W;
      const BG = '#FBF7EE'; const cz = LAND ? 1.62 : 2.0;
      // 各世界取同一块：洼地居中
      const c = [{ z: cz, x: LAND ? 400 : 440, y: LAND ? 252 : 262, w: PW, h: PH }, { z: cz, x: LAND ? 400 : 440, y: LAND ? 252 : 262, w: PW, h: PH }];
      const box = i => LAND ? [i * (PW + gap), 0] : [0, i * (PH + gap)];
      const full = 1 - q;
      ctx.fillStyle = BG; ctx.fillRect(0, 0, W, H);
      const pn = (i, fn) => { const [x, y] = box(i), off = -(1 - q) * 2 * ((LAND ? PW : PH) + gap); ctx.save(); ctx.translate(x + (LAND ? off : 0), y + (LAND ? 0 : off)); ctx.beginPath(); ctx.rect(0, 0, PW, PH); ctx.clip(); fn(); ctx.restore(); };
      pn(0, () => flat(ctx, c[0])); pn(1, () => paper(ctx, c[1]));
      // 写实从满屏收进自己那一格
      { const [x, y] = box(2), X = lerp(0, x, q), Y = lerp(0, y, q), w = lerp(W, PW, q), h = lerp(LAND ? H : PV, PH, q); ctx.save(); ctx.beginPath(); ctx.rect(X, Y, w, h); ctx.clip(); const k = Math.max(w / 1280, h / 720) * (1 + .03 * full), ox = clamp((LAND ? 600 : 600) * k - w / 2, 0, 1280 * k - w), oy = LAND ? (720 * k - h) / 2 : clamp(330 * k - h / 2, 0, 720 * k - h); ctx.drawImage(s.vid.el, X - lerp(LAND ? (1280 * k - w) / 2 : 600 * k - w / 2, ox, q), Y - oy, 1280 * k, 720 * k); ctx.restore(); }
      // 雨滴
      const r = LAND ? 62 : 62, tr = [T3 + .85, T3 + 2.0], u = inv(tr[0], tr[1], t);
      const P = i => { const [x, y] = box(i); return [x + PW * .5, y + (LAND ? 470 : 300)]; };
      const styl = [(x, y, st) => flatDrop(ctx, x, y, r, st), (x, y, st) => { ctx.__z = 1; paperDrop(ctx, x, y, r, st); }, (x, y, st) => glassDrop(ctx, s.vid.el, x, y, r, st, 1280, 720)];
      const at = LAND ? [-90 + (W + 60) * .0 + u * (P(2)[0] + 90), 0] : [W / 2, -120 + u * (P(2)[1] + 120)];
      if (LAND) { const h = Math.abs(Math.cos((at[0] / (PW + gap)) * Math.PI)); at[1] = 470 - 300 * h * h; }
      for (let i = 0; i < 3; i++) {
        const [x, y] = box(i), [px_, py_] = P(i), hit = LAND ? (at[0] >= px_ - 2) : (at[1] >= py_ - 2);
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, PW, PH); ctx.clip();
        if (u > 0 && u < 1) styl[i](at[0], at[1], 1.12);
        if (hit) { const th = tr[0] + (LAND ? (px_ + 90) / (P(2)[0] + 90) : (py_ + 120) / (P(2)[1] + 120)) * (tr[1] - tr[0]), w = inv(th, th + .9, t); ctx.strokeStyle = '#fff'; ctx.globalAlpha = (1 - w) * .9; ctx.lineWidth = 6; ctx.beginPath(); ctx.ellipse(px_, py_ + r, 30 + 190 * eOutCubic(w), 8 + 44 * eOutCubic(w), 0, 0, TAU); ctx.stroke(); ctx.globalAlpha = 1; styl[i](px_, py_, 1 + .1 * Math.sin((t - th) * 9) * Math.exp(-(t - th) * 3)); }
        ctx.restore();
      }
      // 字
      const a = LAND ? inv(T3 + .35, T3 + .7, t) : inv(T3 + .1, T3 + .4, t), nm = ['扁平', '纸艺', '写实'], ft = [`900 ${LAND ? 46 : 60}px ${SANS}`, `400 ${LAND ? 50 : 66}px ${KU}`, `700 ${LAND ? 46 : 60}px ${SER}`], cl = [C.coral, '#A8492E', '#2F5D3C'];
      const put = (txt, x, y, f, co, al, o) => { ctx.globalAlpha = o; ctx.font = f; ctx.fillStyle = co; ctx.textAlign = al; ctx.textBaseline = 'alphabetic'; ctx.fillText(txt, x, y); ctx.globalAlpha = 1; };
      if (LAND) { for (let i = 0; i < 3; i++) put(nm[i], P(i)[0], 878, ft[i], cl[i], 'center', a); put('同一滴雨，三种画法', W / 2, 1012, `900 104px ${SANS}`, C.navy, 'center', a); }
      else { put('同一滴雨，三种画法', W / 2, 1716, `900 108px ${SANS}`, C.navy, 'center', a); for (let i = 0; i < 3; i++) put(nm[i], W / 2 + (i - 1) * 260, 1836, ft[i], cl[i], 'center', a); }
    }
    ctx.restore();
  },
});
