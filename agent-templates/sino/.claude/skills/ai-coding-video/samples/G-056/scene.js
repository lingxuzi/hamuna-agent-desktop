// 卡通扁平插画全用 Canvas 2D 描边画出（办公室、小人、灭火器、火苗、干粉喷雾），按合成旁白的逐字时间演示「提、拔、握、压」四步，片尾列资料出处
(() => {
  const INK = '#2B2340', RED = '#E8453C', RED2 = '#B92F2A', ORA = '#FF8A2A', YEL = '#FFC93C', GRN = '#2FB36B',
    BLUE = '#4F86F7', SKIN = '#F6C59B', CREAM = '#FFFBF2', WALL = '#FCE9CF', FLOOR = '#E9BE8E', GREY = '#8B8FA8', DARK = '#3B3B48';
  const KF = "'ZCOOL KuaiLe'", SF = "'Noto Sans SC'";
  const DUR = 27.8;
  // 分镜（秒，对齐旁白逐句时间）
  const CUTS = [0, 4.45, 11.6, 14.75, 16.1, 19.05, 22.72, 25.25, DUR];
  const NAMES = ['title', 'check', 'ti', 'ba', 'wo', 'ya', 'leave', 'end'];
  const STEPS = [
    { c: '提', lines: [['提起灭火器', 11.9], ['走到离火约 3 米处', 13.17]] },
    { c: '拔', lines: [['拔掉保险销', 15.06]] },
    { c: '握', lines: [['一手握压把', 17.05], ['一手握喷嘴', 18.11]] },
    { c: '压', lines: [['用力压下压把', 19.87], ['对准火焰根部', 20.73], ['左右扫射', 21.82]] },
  ];
  const CHIP_T = [2.26, 2.82, 3.38, 3.98];
  const CHECKS = [['火还小，只烧着一样东西', 6.03, 7.75], ['身后有退路', 7.89, 8.85], ['已通知别人、报了火警', 8.95, 10.3]];
  const SOURCES = [
    ['国家发展改革委网站《【消防知识科普】你会正确使用灭火器吗？》', 'ndrc.gov.cn · 2021-11-29'],
    ['美国消防管理局（USFA）《Choosing and Using Fire Extinguishers》', 'usfa.fema.gov'],
    ['澎湃号·政务《灭火器使用方法及注意事项》', 'thepaper.cn · 2024-03-15'],
  ];
  const ALLTXT = '灭火器怎么用？记住四个字：第步用之前先想清楚才离开大楼打拿不准资料出处119' + STEPS.map(s => s.c + s.lines.map(l => l[0]).join('')).join('') +
    CHECKS.map(c => c[0]).join('') + SOURCES.map(s => s.join('')).join('') + '①②③';

  function wrapWords(ctx, text, maxW) {
    const toks = text.match(/[A-Za-z0-9.\-]+\s*|[\s\S]/g) || [];
    const merged = [];
    for (const k of toks) {
      if (merged.length && /^[》）」】，。、？！：；]/.test(k)) merged[merged.length - 1] += k;
      else if (merged.length && /[《（「【]$/.test(merged[merged.length - 1])) merged[merged.length - 1] += k;
      else merged.push(k);
    }
    const lines = []; let cur = '';
    for (const k of merged) {
      if (cur && ctx.measureText((cur + k).trimEnd()).width > maxW) { lines.push(cur.trimEnd()); cur = k.trimStart(); }
      else cur += k;
    }
    if (cur) lines.push(cur.trimEnd());
    return lines;
  }
  let U, DW, DH, LY;
  function layout() {
    U = SHORT / 1080; DW = W / U; DH = H / U;
    if (LAND) return {
      sb: 1.0, bx: 830, by: 92, panel: [70, 100, 720, 880],
      chips: { y: 100 + 880 - 105, size: 122, gap: 30, cx: 70 + 360 },
      end: [150, 80, 1620, 920],
    };
    return {
      sb: 1.06, bx: 10, by: 802, panel: [56, 150, 968, 620],
      chips: { y: 1685, size: 150, gap: 40, cx: 540 },
      end: [56, 150, 968, 1620],
    };
  }

  // ---------- 小工具 ----------
  function outline(ctx, fill, lw = 5) {
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    ctx.lineWidth = lw; ctx.strokeStyle = INK; ctx.lineJoin = 'round'; ctx.lineCap = 'round'; ctx.stroke();
  }
  function thick(ctx, pts, w, color) {   // 带描边的粗线（袖子、裤腿）
    ctx.lineJoin = 'round'; ctx.lineCap = 'round';
    for (const [lw, c] of [[w + 9, INK], [w, color]]) {
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.lineWidth = lw; ctx.strokeStyle = c; ctx.stroke();
    }
  }
  function txt(ctx, s, x, y, size, o = {}) {
    ctx.font = `${o.w || 700} ${size}px ${o.f || SF}`;
    ctx.textAlign = o.a || 'left'; ctx.textBaseline = o.b || 'alphabetic';
    if (o.stroke) { ctx.lineWidth = o.stroke; ctx.strokeStyle = o.sc || INK; ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
    ctx.fillStyle = o.c || INK; ctx.fillText(s, x, y);
  }
  function pop(ctx, cx, cy, p, fn, rot = 0) {
    if (p <= 0) return;
    const s = eOutBack(clamp(p));
    ctx.save(); ctx.globalAlpha *= clamp(p * 3);
    ctx.translate(cx, cy); ctx.scale(s, s); if (rot) ctx.rotate(rot * (1 - clamp(p))); ctx.translate(-cx, -cy);
    fn(); ctx.restore();
  }
  const pp = (t, t0, d = .35) => clamp((t - t0) / d);
  function star(ctx, x, y, r, c = YEL) {
    ctx.beginPath();
    for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * .45 : r; ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
    ctx.closePath(); outline(ctx, c, 3);
  }
  function tick(ctx, x, y, s, p, c = GRN) {    // 对勾，按 p 画出
    if (p <= 0) return;
    const pts = [[x - s * .5, y], [x - s * .12, y + s * .38], [x + s * .55, y - s * .45]];
    ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    for (const [lw, cc] of [[s * .3, INK], [s * .18, c]]) { ctx.lineWidth = lw; ctx.strokeStyle = cc; drawPartial(ctx, pts, clamp(p)); }
    ctx.restore();
  }

  // ---------- 火苗 ----------
  function flame(ctx, x, y, sz, t, seed = 0) {
    if (sz < 3) return;
    [[RED, 1], [ORA, .72], [YEL, .44]].forEach(([c, f], k) => {
      const h = sz * f * (1 + .1 * Math.sin(t * 14 + seed + k * 2)), w = sz * .66 * f;
      const sw = (noise1(t * 2.6 + seed + k * 3) - .5) * w * .9;
      ctx.beginPath(); ctx.moveTo(x - w / 2, y);
      ctx.bezierCurveTo(x - w * .78, y - h * .45, x + sw - w * .2, y - h * .72, x + sw, y - h);
      ctx.bezierCurveTo(x + sw + w * .15, y - h * .62, x + w * .8, y - h * .42, x + w / 2, y);
      ctx.closePath();
      if (k === 0) outline(ctx, c, 4); else { ctx.fillStyle = c; ctx.fill(); }
    });
  }
  function bin(ctx, x, y) {   // 废纸篓，底边中点 (x, y)
    ctx.beginPath(); ctx.moveTo(x - 48, y - 92); ctx.lineTo(x + 48, y - 92); ctx.lineTo(x + 36, y); ctx.lineTo(x - 36, y); ctx.closePath(); outline(ctx, '#7FA7C9');
    ctx.strokeStyle = 'rgba(43,35,64,.35)'; ctx.lineWidth = 3;
    for (const dx of [-20, 0, 20]) { ctx.beginPath(); ctx.moveTo(x + dx * 1.15, y - 84); ctx.lineTo(x + dx * .85, y - 8); ctx.stroke(); }
    ctx.beginPath(); ctx.moveTo(x - 52, y - 92); ctx.lineTo(x + 52, y - 92); ctx.lineWidth = 9; ctx.strokeStyle = INK; ctx.stroke();
  }
  function smoke(ctx, x, y, t, t0, amt = 1) {
    for (let i = 0; i < 9; i++) {
      const a = (t - t0) - i * .22; if (a < 0 || a > 1.8) continue;
      const k = a / 1.8, r = 14 + 34 * k;
      ctx.globalAlpha = (1 - k) * .55 * amt;
      ctx.beginPath(); ctx.arc(x + Math.sin(i * 2.1 + a * 2) * 18, y - a * 120, r, 0, TAU); ctx.fillStyle = '#B9B6C6'; ctx.fill();
    }
    ctx.globalAlpha = 1;
  }

  // ---------- 灭火器：底边中点 (x, y)，缩放 k ----------
  // o.press 0–1 压把下压；o.pin 1 在位 / {dx, dy, rot, a}；o.nozzle 世界坐标 [x, y, 角度]（没有则挂在瓶身侧面）；o.glow 发光
  const LEVER = [30, -214], HANDLE = [34, -195];
  function ext(ctx, x, y, k, o = {}) {
    ctx.save(); ctx.translate(x, y); ctx.scale(k, k);
    if (o.glow) {
      const g = ctx.createRadialGradient(0, -110, 20, 0, -110, 190);
      g.addColorStop(0, `rgba(255,214,90,${.6 * o.glow})`); g.addColorStop(1, 'rgba(255,214,90,0)');
      ctx.fillStyle = g; ctx.fillRect(-200, -320, 400, 400);
    }
    // 软管
    let nz = [-46, -58, Math.PI / 2];
    if (o.nozzle) nz = [(o.nozzle[0] - x) / k, (o.nozzle[1] - y) / k, o.nozzle[2]];
    const hs = [-16, -196];
    const c1 = o.nozzle ? [-70, -150] : [-58, -170], c2 = o.nozzle ? [nz[0] - Math.cos(nz[2]) * 80, nz[1] - Math.sin(nz[2]) * 80] : [-56, -100];
    for (const [lw, c] of [[15, INK], [9, '#2E2E38']]) {
      ctx.beginPath(); ctx.moveTo(hs[0], hs[1]); ctx.bezierCurveTo(c1[0], c1[1], c2[0], c2[1], nz[0], nz[1]);
      ctx.lineWidth = lw; ctx.strokeStyle = c; ctx.lineCap = 'round'; ctx.stroke();
    }
    // 瓶身
    rr(ctx, -36, -172, 72, 172, 24); outline(ctx, RED);
    ctx.save(); rr(ctx, -36, -172, 72, 172, 24); ctx.clip();
    ctx.fillStyle = CREAM; ctx.fillRect(-40, -128, 80, 52);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; rr(ctx, -26, -160, 11, 130, 6); ctx.fill();
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(-36, -128); ctx.lineTo(36, -128); ctx.moveTo(-36, -76); ctx.lineTo(36, -76); ctx.lineWidth = 4; ctx.strokeStyle = INK; ctx.stroke();
    flame(ctx, 0, -84, 34, 0, 1);
    // 瓶颈、阀头
    rr(ctx, -17, -184, 34, 15, 5); outline(ctx, RED2, 4);
    rr(ctx, -14, -212, 28, 30, 6); outline(ctx, DARK, 4);
    // 压力表：绿区 + 指针
    ctx.beginPath(); ctx.arc(-28, -200, 14, 0, TAU); outline(ctx, '#fff', 4);
    ctx.beginPath(); ctx.arc(-28, -200, 9, Math.PI * 1.15, Math.PI * 1.85); ctx.lineWidth = 5; ctx.strokeStyle = GRN; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-28, -200); ctx.lineTo(-28 + Math.cos(-1.5) * 9, -200 + Math.sin(-1.5) * 9); ctx.lineWidth = 2.5; ctx.strokeStyle = INK; ctx.stroke();
    // 下面的提把（固定）
    ctx.beginPath(); ctx.moveTo(8, -204); ctx.lineTo(62, -200); ctx.lineTo(62, -190); ctx.lineTo(8, -192); ctx.closePath(); outline(ctx, DARK, 4);
    // 保险销 + 拉环
    const pin = o.pin === undefined ? 1 : o.pin;
    if (pin) {
      const P = pin === 1 ? { dx: 0, dy: 0, rot: 0, a: 1 } : pin;
      ctx.save(); ctx.globalAlpha *= P.a; ctx.translate(20 + P.dx, -207 + P.dy); ctx.rotate(P.rot);
      ctx.beginPath(); ctx.moveTo(-26, 0); ctx.lineTo(4, 0); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
      ctx.lineWidth = 3; ctx.strokeStyle = '#D9DCE6'; ctx.stroke();
      ctx.beginPath(); ctx.arc(14, 0, 10, 0, TAU); ctx.lineWidth = 9; ctx.strokeStyle = INK; ctx.stroke(); ctx.lineWidth = 5; ctx.strokeStyle = YEL; ctx.stroke();
      ctx.restore();
    }
    // 上面的压把（绕支点转）
    const press = o.press || 0;
    ctx.save(); ctx.translate(6, -214); ctx.rotate(lerp(-.36, -.04, press));
    rr(ctx, -4, -7, 62, 13, 6); outline(ctx, DARK, 4); ctx.restore();
    // 喷嘴
    ctx.save(); ctx.translate(nz[0], nz[1]); ctx.rotate(nz[2]);
    ctx.beginPath(); ctx.moveTo(-8, -9); ctx.lineTo(26, -7); ctx.lineTo(26, 7); ctx.lineTo(-8, 9); ctx.closePath(); outline(ctx, '#2E2E38', 4);
    ctx.restore();
    ctx.restore();
  }
  const extPt = (x, y, k, p) => [x + p[0] * k, y + p[1] * k];

  // ---------- 小人：脚下中点 (x, y)，face 1 朝右；hands {near, far} 世界坐标 ----------
  function person(ctx, o) {
    const { x, y, face = 1, walk = 0, moving = 0, mood = 'calm' } = o;
    const sw = Math.sin(walk) * .5 * moving, bob = -Math.abs(Math.cos(walk)) * 7 * moving;
    const L = h => h ? [(h[0] - x) * face, h[1] - y - bob] : null;
    ctx.save(); ctx.translate(x, y + bob); ctx.scale(face, 1);
    const sh = { far: [-10, -196], near: [10, -192] };
    const hand = (k, h, swing) => {
      const s = sh[k]; let tgt = L(h) || [s[0] + 10 + swing * 40, s[1] + 104];
      let dx = tgt[0] - s[0], dy = tgt[1] - s[1], d = Math.hypot(dx, dy); const l = 58;
      if (d > 2 * l - 1) { tgt = [s[0] + dx / d * (2 * l - 1), s[1] + dy / d * (2 * l - 1)]; dx = tgt[0] - s[0]; dy = tgt[1] - s[1]; d = 2 * l - 1; }
      const a = Math.atan2(dy, dx), b = Math.acos(clamp(d / (2 * l), -1, 1));
      const sgn = dx >= 0 ? 1 : -1;
      const el = [s[0] + Math.cos(a + b * sgn) * l, s[1] + Math.sin(a + b * sgn) * l];
      thick(ctx, [s, el, tgt], 20, k === 'near' ? BLUE : '#3E6FD6');
      ctx.beginPath(); ctx.arc(tgt[0], tgt[1], 13, 0, TAU); outline(ctx, SKIN, 4);
      return tgt;
    };
    const leg = (dx, a, c) => {
      const hp = [dx, -108], ft = [dx + Math.sin(a) * 100, -108 + Math.cos(a) * 100];
      thick(ctx, [hp, ft], 24, c);
      ctx.beginPath(); ctx.ellipse(ft[0] + 10, ft[1] + 2, 20, 10, 0, 0, TAU); outline(ctx, DARK, 4);
    };
    const res = {};
    leg(-8, -sw, '#2F3560');
    res.far = hand('far', o.far, sw);
    rr(ctx, -42, -214, 84, 116, 32); outline(ctx, BLUE);
    ctx.beginPath(); ctx.moveTo(-14, -212); ctx.lineTo(0, -192); ctx.lineTo(14, -212); outline(ctx, '#fff', 4);
    leg(10, sw, '#39407A');
    // 头
    ctx.beginPath(); ctx.arc(6, -262, 46, 0, TAU); outline(ctx, SKIN);
    ctx.beginPath(); ctx.arc(6, -268, 47, Math.PI * 1.02, Math.PI * 1.98); ctx.lineTo(48, -258); ctx.quadraticCurveTo(10, -290, -40, -262); ctx.closePath(); outline(ctx, '#4A2F27', 4);
    ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(30, -258, 5.5, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(232,69,60,.28)'; ctx.beginPath(); ctx.arc(26, -240, 9, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.lineWidth = 4; ctx.strokeStyle = INK;
    if (mood === 'worry') { ctx.arc(34, -234, 6, 0, TAU); ctx.stroke(); ctx.beginPath(); ctx.moveTo(22, -274); ctx.lineTo(38, -270); ctx.stroke(); }
    else { ctx.arc(30, -240, 10, .2, Math.PI * .8); ctx.stroke(); }
    ctx.beginPath(); ctx.arc(-34, -258, 10, 0, TAU); outline(ctx, SKIN, 4);
    res.near = hand('near', o.near, -sw);
    ctx.restore();
    return res;
  }

  // ---------- 办公室背景（场景坐标：宽 1000，地面 y = 640） ----------
  function office(ctx, t, o = {}) {
    // 窗
    rr(ctx, 420, 110, 230, 210, 14); outline(ctx, '#BFE3F7');
    ctx.save(); rr(ctx, 420, 110, 230, 210, 14); ctx.clip();
    ctx.fillStyle = '#fff';
    for (const [cx, cy, r] of [[480, 200, 26], [510, 190, 34], [545, 205, 24]]) { ctx.beginPath(); ctx.arc(cx + Math.sin(t * .4) * 18, cy, r, 0, TAU); ctx.fill(); }
    ctx.restore();
    ctx.beginPath(); ctx.moveTo(535, 110); ctx.lineTo(535, 320); ctx.moveTo(420, 215); ctx.lineTo(650, 215); ctx.lineWidth = 6; ctx.strokeStyle = INK; ctx.stroke();
    // 挂钟
    ctx.beginPath(); ctx.arc(320, 170, 40, 0, TAU); outline(ctx, '#fff');
    ctx.lineWidth = 5; ctx.strokeStyle = INK; ctx.beginPath(); ctx.moveTo(320, 170); ctx.lineTo(320, 145);
    const ha = t * .8; ctx.moveTo(320, 170); ctx.lineTo(320 + Math.sin(ha) * 28, 170 - Math.cos(ha) * 28); ctx.stroke();
    // 安全出口门 + 绿色指示牌
    const open = o.doorOpen || 0;
    rr(ctx, 30, 370, 132, 270, 8); outline(ctx, '#3A3550');
    ctx.save(); ctx.beginPath(); ctx.moveTo(30, 370); ctx.lineTo(162 - 100 * open, 370 + 18 * open); ctx.lineTo(162 - 100 * open, 640 - 10 * open); ctx.lineTo(30, 640); ctx.closePath(); outline(ctx, '#C98F5A');
    ctx.beginPath(); ctx.arc(144 - 90 * open, 510, 7, 0, TAU); outline(ctx, YEL, 3); ctx.restore();
    const sg = o.signPulse || 0;
    rr(ctx, 40, 322, 112, 38, 8); outline(ctx, sg ? `rgb(${lerp(47, 90, sg)},${lerp(179, 230, sg)},${lerp(107, 140, sg)})` : GRN, 4);
    ctx.beginPath(); ctx.moveTo(70, 341); ctx.lineTo(120, 341); ctx.moveTo(70, 341); ctx.lineTo(84, 331); ctx.moveTo(70, 341); ctx.lineTo(84, 351);
    ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.stroke();
    // 灭火器挂架
    rr(ctx, 214, 418, 32, 12, 4); outline(ctx, GREY, 4);
    // 桌子、电脑、盆栽
    rr(ctx, 790, 500, 230, 22, 6); outline(ctx, '#C98F5A');
    ctx.beginPath(); ctx.moveTo(812, 522); ctx.lineTo(812, 640); ctx.moveTo(998, 522); ctx.lineTo(998, 640); ctx.lineWidth = 12; ctx.strokeStyle = INK; ctx.stroke();
    rr(ctx, 840, 390, 120, 82, 8); outline(ctx, '#3E4B6B');
    rr(ctx, 852, 401, 96, 60, 4); ctx.fillStyle = '#9CC7F0'; ctx.fill();
    rr(ctx, 884, 472, 32, 28, 2); outline(ctx, GREY, 4);
    rr(ctx, 600, 560, 56, 80, 10); outline(ctx, '#E59A6B');
    for (let i = 0; i < 5; i++) {
      const a = -Math.PI / 2 + (i - 2) * .45 + Math.sin(t * 1.3 + i) * .05;
      ctx.beginPath(); ctx.ellipse(628 + Math.cos(a) * 40, 556 + Math.sin(a) * 40, 30, 12, a, 0, TAU); outline(ctx, '#5DBB63', 4);
    }
  }

  // ---------- 背景墙和地面（设计坐标） ----------
  function backdrop(ctx, t) {
    const fy = LY.by + 640 * LY.sb;
    ctx.fillStyle = WALL; ctx.fillRect(0, 0, DW, fy);
    ctx.fillStyle = 'rgba(232,180,120,.18)';
    for (let x = -60; x < DW + 60; x += 90) ctx.fillRect(x + ((t * 6) % 90), 0, 36, fy);
    ctx.fillStyle = FLOOR; ctx.fillRect(0, fy, DW, DH - fy);
    ctx.strokeStyle = 'rgba(120,70,30,.22)'; ctx.lineWidth = 4;
    for (let y = fy + 60, r = 0; y < DH; y += 70, r++) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(DW, y); ctx.stroke();
      for (let x = (r % 2) * 150; x < DW; x += 300) { ctx.beginPath(); ctx.moveTo(x, y - 70); ctx.lineTo(x, y); ctx.stroke(); }
    }
    ctx.fillStyle = '#D79C66'; ctx.fillRect(0, fy - 14, DW, 18);
    ctx.fillStyle = INK; ctx.fillRect(0, fy + 2, DW, 5);
  }

  // ---------- 面板（设计坐标） ----------
  function card(ctx, r, fill = CREAM) {
    const [x, y, w, h] = r;
    ctx.fillStyle = 'rgba(43,35,64,.18)'; rr(ctx, x + 10, y + 12, w, h, 36); ctx.fill();
    rr(ctx, x, y, w, h, 36); outline(ctx, fill, 6);
  }
  function chips(ctx, t, mode, cur) {
    const C = LY.chips, n = 4, tot = n * C.size + (n - 1) * C.gap;
    for (let i = 0; i < n; i++) {
      const cx = C.cx - tot / 2 + C.size / 2 + i * (C.size + C.gap), cy = C.y;
      let p = 1, fill = '#fff', fc = INK, sc = 1;
      if (mode === 'intro') { p = pp(t, CHIP_T[i], .4); fill = RED; fc = '#fff'; }
      else if (mode === 'step') {
        if (i === cur) { fill = RED; fc = '#fff'; sc = 1 + .05 * Math.sin(t * 6); }
        else if (i < cur) { fill = '#E8F6EE'; }
      }
      pop(ctx, cx, cy, p, () => {
        ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
        const s = C.size;
        rr(ctx, -s / 2, -s / 2, s, s, s * .26); outline(ctx, fill, 6);
        txt(ctx, '提拔握压'[i], 0, s * .05, s * .62, { f: KF, w: 400, a: 'center', b: 'middle', c: fc });
        if (mode === 'step' && i < cur) tick(ctx, s * .3, -s * .3, s * .32, 1);
        ctx.restore();
      }, -.3);
    }
  }

  function panelTitle(ctx, t) {
    const [x, y, w, h] = LY.panel;
    card(ctx, LY.panel);
    if (LAND) {
      pop(ctx, x + w / 2, y + 200, pp(t, .12), () => txt(ctx, '灭火器', x + w / 2, y + 245, 150, { f: KF, w: 400, a: 'center', c: RED, stroke: 10, sc: INK }));
      pop(ctx, x + w / 2, y + 380, pp(t, .45), () => txt(ctx, '怎么用？', x + w / 2, y + 410, 150, { f: KF, w: 400, a: 'center', c: INK }));
      pop(ctx, x + w / 2, y + 520, pp(t, 1.1), () => txt(ctx, '记住四个字', x + w / 2, y + 545, 60, { a: 'center', c: '#6A6480' }));
      chips(ctx, t, 'intro');
    } else {
      pop(ctx, x + w / 2, y + 190, pp(t, .12), () => txt(ctx, '灭火器', x + w / 2, y + 250, 170, { f: KF, w: 400, a: 'center', c: RED, stroke: 10 }));
      pop(ctx, x + w / 2, y + 380, pp(t, .45), () => txt(ctx, '怎么用？', x + w / 2, y + 430, 140, { f: KF, w: 400, a: 'center' }));
      pop(ctx, x + w / 2, y + 540, pp(t, 1.1), () => txt(ctx, '记住四个字', x + w / 2, y + 565, 64, { a: 'center', c: '#6A6480' }));
      chips(ctx, t, 'intro');
    }
  }

  function panelCheck(ctx, t) {
    const [x, y, w, h] = LY.panel;
    card(ctx, LY.panel);
    const fs = LAND ? 50 : 54, head = LAND ? 66 : 66;
    const y0 = y + (LAND ? 130 : 110), gap = LAND ? 120 : 100;
    pop(ctx, x + 60, y0 - 20, pp(t, 4.5), () => txt(ctx, '用之前先想清楚', x + 56, y0, head, { w: 900 }));
    CHECKS.forEach(([s, t0, t1], i) => {
      const yy = y0 + (LAND ? 150 : 120) + i * gap;
      pop(ctx, x + 90, yy - fs * .35, pp(t, t0 - .05), () => {
        rr(ctx, x + 56, yy - fs * .9, fs * 1.05, fs * 1.05, 10); outline(ctx, '#fff', 5);
        txt(ctx, s, x + 56 + fs * 1.4, yy, fs);
        tick(ctx, x + 56 + fs * .55, yy - fs * .4, fs * 1.1, pp(t, t1, .25));
      });
    });
    // 「才用灭火器」印章
    const sx = LAND ? x + w / 2 : x + w - 210, sy = LAND ? y + 650 : y + h - 78;
    pop(ctx, sx, sy, pp(t, 10.45, .3), () => {
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(-.06);
      rr(ctx, -175, -52, 350, 104, 22); outline(ctx, RED, 6);
      txt(ctx, '才用灭火器', 0, 4, LAND ? 62 : 58, { f: KF, w: 400, a: 'center', b: 'middle', c: '#fff' });
      ctx.restore();
    }, .5);
    if (LAND) chips(ctx, t, 'none');
    else chips(ctx, t, 'none');
  }

  function panelStep(ctx, t, i, t0) {
    const [x, y, w, h] = LY.panel, S = STEPS[i];
    card(ctx, LY.panel);
    const bx = x + (LAND ? 150 : 140), by = y + (LAND ? 170 : 150), br = LAND ? 100 : 100;
    pop(ctx, bx, by, pp(t, t0 + .08, .4), () => {
      ctx.beginPath(); ctx.arc(bx, by, br, 0, TAU); outline(ctx, RED, 7);
      txt(ctx, S.c, bx, by + br * .08, br * 1.3, { f: KF, w: 400, a: 'center', b: 'middle', c: '#fff' });
    }, -.4);
    pop(ctx, bx + br + 40, by, pp(t, t0 + .2), () => {
      txt(ctx, `第 ${i + 1} 步`, bx + br + 34, by + 26, LAND ? 76 : 80, { w: 900 });
    });
    const fs = LAND ? 58 : 60, ly0 = y + (LAND ? 380 : 345), lg = LAND ? 100 : 88;
    S.lines.forEach(([s, ts], k) => {
      const yy = ly0 + k * lg;
      const p = pp(t, ts - .05, .3);
      if (p <= 0) return;
      ctx.save(); ctx.globalAlpha = clamp(p * 2); ctx.translate(0, (1 - eOutCubic(p)) * 30);
      ctx.beginPath(); ctx.arc(x + 74, yy - fs * .36, 9, 0, TAU); ctx.fillStyle = RED; ctx.fill();
      txt(ctx, s, x + 100, yy, fs);
      ctx.restore();
    });
    chips(ctx, t, 'step', i);
  }

  function panelLeave(ctx, t) {
    const [x, y, w, h] = LY.panel;
    card(ctx, LY.panel);
    if (LAND) {
      pop(ctx, x + w / 2, y + 170, pp(t, 22.78), () => txt(ctx, '拿不准？', x + w / 2, y + 210, 120, { f: KF, w: 400, a: 'center', c: RED, stroke: 8 }));
      pop(ctx, x + w / 2, y + 360, pp(t, 23.84), () => txt(ctx, '就离开大楼', x + w / 2, y + 390, 80, { a: 'center', w: 900 }));
      pop(ctx, x + w / 2, y + 560, pp(t, 24.37), () => {
        txt(ctx, '打', x + w / 2 - 150, y + 610, 80, { a: 'center', w: 900 });
        txt(ctx, '119', x + w / 2 + 60, y + 630, 170, { f: KF, w: 400, a: 'center', c: RED, stroke: 9 });
      });
      chips(ctx, t, 'step', 4);
    } else {
      pop(ctx, x + w / 2, y + 150, pp(t, 22.78), () => txt(ctx, '拿不准？', x + w / 2, y + 200, 130, { f: KF, w: 400, a: 'center', c: RED, stroke: 8 }));
      pop(ctx, x + w / 2, y + 330, pp(t, 23.84), () => txt(ctx, '就离开大楼', x + w / 2, y + 360, 90, { a: 'center', w: 900 }));
      pop(ctx, x + w / 2, y + 500, pp(t, 24.37), () => {
        txt(ctx, '打', x + w / 2 - 150, y + 545, 90, { a: 'center', w: 900 });
        txt(ctx, '119', x + w / 2 + 60, y + 565, 170, { f: KF, w: 400, a: 'center', c: RED, stroke: 9 });
      });
      chips(ctx, t, 'step', 4);
    }
  }

  // ---------- 各分镜的场景（场景坐标） ----------
  const CAM = { check: [1.25, 420], ti: [1.22, 420], ya: [1.5, 600], leave: [1.2, 430], end: [1.2, 430] };
  const HOOK = [230, 545];
  const K = .56;

  function sceneTitle(ctx, t) {
    office(ctx, t);
    ctx.fillStyle = 'rgba(255,251,242,.55)'; ctx.fillRect(-40, -100, 1080, 760);
    // 光芒
    ctx.save(); ctx.translate(500, 420); ctx.rotate(t * .25);
    for (let i = 0; i < 12; i++) { ctx.rotate(TAU / 12); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-40, -470); ctx.lineTo(40, -470); ctx.closePath(); ctx.fillStyle = 'rgba(255,201,60,.18)'; ctx.fill(); }
    ctx.restore();
    const drop = keyAt([[0, -700], [.42, 0]], t, x => x * x);
    let sq = 0;
    for (const ct of [.42, ...CHIP_T]) { const a = t - ct; if (a > 0 && a < .4) sq += Math.sin(a / .4 * Math.PI) * (1 - a / .4) * (ct === .42 ? .18 : .09); }
    ctx.save(); ctx.translate(500, 640); ctx.scale(1 + sq, 1 - sq);
    ctx.beginPath(); ctx.ellipse(0, 0, 120 - drop * -.05, 18, 0, 0, TAU); ctx.fillStyle = 'rgba(43,35,64,.18)'; ctx.fill();
    ext(ctx, 0, drop, 1.85, {});
    ctx.restore();
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6 + t * .7, r = 300 + 20 * Math.sin(t * 2 + i);
      const p = pp(t, .5 + i * .1, .3);
      if (p > 0) star(ctx, 500 + Math.cos(a) * r, 360 + Math.sin(a) * r * .75, 22 * eOutBack(p) * (1 + .15 * Math.sin(t * 5 + i)));
    }
  }

  function sceneCheck(ctx, t) {
    office(ctx, t, { signPulse: (t > 7.85 && t < 9) ? .5 + .5 * Math.sin(t * 14) : 0 });
    ext(ctx, HOOK[0], HOOK[1], K, { glow: t > 10.45 ? .6 + .4 * Math.sin(t * 8) : 0 });
    bin(ctx, 720, 640);
    flame(ctx, 720, 552, 78, t, 3);
    // 小人
    const lookBack = t > 7.95 && t < 8.85;
    const phone = t > 8.95 && t < 10.45;
    const ph = phone ? [380, 380 + 4 * Math.sin(t * 10)] : null;
    const P = { x: 360, y: 640, face: lookBack ? -1 : 1, mood: 'worry', near: ph };
    person(ctx, P);
    if (phone) {
      ctx.save(); ctx.translate(ph[0], ph[1]); ctx.rotate(-.2);
      rr(ctx, -14, -46, 28, 50, 6); outline(ctx, DARK, 4); rr(ctx, -9, -40, 18, 32, 3); ctx.fillStyle = '#9CC7F0'; ctx.fill();
      ctx.restore();
      for (let i = 0; i < 3; i++) {
        const a = ((t * 1.6 + i / 3) % 1);
        ctx.beginPath(); ctx.arc(ph[0], ph[1] - 30, 30 + a * 70, -Math.PI * .75, -Math.PI * .25);
        ctx.lineWidth = 6; ctx.strokeStyle = `rgba(47,179,107,${1 - a})`; ctx.stroke();
      }
    }
    // 「！」
    pop(ctx, 410, 300, pp(t, 4.55, .3) * (t < 6 ? 1 : 0), () => {
      rr(ctx, 396, 230, 28, 62, 12); outline(ctx, RED, 4); ctx.beginPath(); ctx.arc(410, 312, 13, 0, TAU); outline(ctx, RED, 4);
    });
    // 火小：虚线圈
    if (t > 6.0 && t < 7.9) {
      const p = pp(t, 6.0, .35);
      ctx.save(); ctx.setLineDash([16, 12]); ctx.lineDashOffset = -t * 60;
      ctx.beginPath(); ctx.arc(720, 545, 120 * eOutBack(p) + 6 * Math.sin(t * 8), 0, TAU); ctx.lineWidth = 7; ctx.strokeStyle = GRN; ctx.stroke(); ctx.restore();
    }
    // 退路：绿色箭头指向身后的门
    if (t > 7.89 && t < 9.0) {
      const p = pp(t, 7.89, .3), off = (t * 120) % 60;
      ctx.save(); ctx.globalAlpha = clamp(p * 2);
      for (let i = 0; i < 3; i++) {
        const ax = 290 - i * 60 - off;
        if (ax < 170) continue;
        ctx.beginPath(); ctx.moveTo(ax, 590); ctx.lineTo(ax + 30, 565); ctx.lineTo(ax + 30, 615); ctx.closePath(); outline(ctx, GRN, 4);
      }
      ctx.restore();
    }
  }

  function sceneTi(ctx, t) {
    office(ctx, t);
    bin(ctx, 720, 640);
    flame(ctx, 720, 552, 78, t, 3);
    const reach = keyAt([[11.75, 0], [12.1, 1]], t), lift = keyAt([[12.15, 0], [12.5, 1]], t);
    const walkP = keyAt([[12.55, 0], [13.75, 1]], t, x => x);
    const px = lerp(150, 430, walkP);
    const moving = t > 12.55 && t < 13.75 ? 1 : 0;
    const wph = (t - 12.55) * 11;
    const carry = [px + 40, 640 - 118];
    const hookHand = extPt(HOOK[0], HOOK[1], K, HANDLE);
    let hand = null, ex = HOOK;
    if (lift <= 0) { hand = reach > 0 ? [lerp(px + 20, hookHand[0], reach), lerp(640 - 100, hookHand[1], reach)] : null; }
    else {
      const from = hookHand, to = carry;
      hand = [lerp(from[0], to[0], lift), lerp(from[1], to[1], lift) - Math.sin(lift * Math.PI) * 40];
      if (lift >= 1) hand = [carry[0] + Math.sin(wph) * 4 * moving, carry[1]];
    }
    if (lift > 0) ex = [hand[0] - HANDLE[0] * K, hand[1] - HANDLE[1] * K];
    if (lift <= 0) ext(ctx, ex[0], ex[1], K, {});
    person(ctx, { x: px, y: 640, walk: wph, moving, near: hand, mood: 'calm' });
    if (lift > 0) ext(ctx, ex[0], ex[1], K, {});
    // 约 3 米
    const dp = pp(t, 13.17, .5);
    if (dp > 0) {
      const xa = 500, xb = 680, yy = 654, xm = lerp(xa, xb, eOutCubic(dp));
      ctx.save(); ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(xa, yy); ctx.lineTo(xm, yy); ctx.moveTo(xa, yy - 14); ctx.lineTo(xa, yy + 10);
      if (dp >= 1) { ctx.moveTo(xb, yy - 14); ctx.lineTo(xb, yy + 10); }
      ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.stroke();
      ctx.setLineDash([10, 10]); ctx.beginPath(); ctx.moveTo(xa, 650); ctx.lineTo(xa, yy); ctx.moveTo(xb, 650); ctx.lineTo(xb, yy); ctx.lineWidth = 4; ctx.stroke();
      ctx.restore();
      pop(ctx, 590, 712, pp(t, 13.5, .35), () => {
        rr(ctx, 490, 668, 200, 58, 29); outline(ctx, YEL, 5);
        txt(ctx, '约 3 米', 590, 698, 42, { a: 'center', b: 'middle', w: 900 });
      });
    }
  }

  function bubble(ctx, t, t0, fn) {
    ctx.fillStyle = 'rgba(43,35,64,.35)'; ctx.fillRect(-900, -700, 2900, 2400);
    const p = pp(t, t0, .4), r = 330 * eOutBack(p);
    if (r <= 1) return;
    ctx.save(); ctx.beginPath(); ctx.arc(500, 390, r, 0, TAU); ctx.fillStyle = '#DDF0FB'; ctx.fill(); ctx.clip();
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    for (let i = 0; i < 8; i++) { ctx.beginPath(); ctx.arc(500, 390, 60 + i * 50 + ((t * 40) % 50), 0, TAU); ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(79,134,247,.12)'; ctx.stroke(); }
    fn(); ctx.restore();
    ctx.beginPath(); ctx.arc(500, 390, r, 0, TAU); ctx.lineWidth = 10; ctx.strokeStyle = INK; ctx.stroke();
  }
  function mitt(ctx, x, y, r, rot, sleeve) {   // 卡通手（手掌 + 拇指 + 袖子）
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot);
    if (sleeve) thick(ctx, [[0, 0], [r * 5, 0]], r * 1.3, BLUE);
    ctx.beginPath(); ctx.ellipse(0, 0, r * 1.05, r * .85, 0, 0, TAU); outline(ctx, SKIN, 5);
    ctx.beginPath(); ctx.ellipse(-r * .55, -r * .7, r * .4, r * .26, -.6, 0, TAU); outline(ctx, SKIN, 5);
    ctx.lineWidth = 4; ctx.strokeStyle = 'rgba(43,35,64,.6)';
    for (const d of [-.35, 0, .35]) { ctx.beginPath(); ctx.moveTo(-r * .7, d * r * 1.4); ctx.lineTo(-r * .2, d * r * 1.4); ctx.stroke(); }
    ctx.restore();
  }

  function sceneBa(ctx, t) {
    office(ctx, t);
    bin(ctx, 720, 640); flame(ctx, 720, 552, 78, t, 3);
    bubble(ctx, t, 14.75, () => {
      const k = 2.7, ex = 470, ey = 390 + 205 * k;
      const pull = keyAt([[15.06, 0], [15.38, 1]], t, eInOutCubic), fly = clamp((t - 15.38) / .55);
      let pin = { dx: 56 * pull, dy: -4 * pull, rot: 0, a: 1 };
      if (fly > 0) pin = { dx: 56 + fly * 120, dy: -4 - Math.sin(fly * 2.2) * 90 + fly * fly * 40, rot: fly * 4, a: 1 - smooth(.6, 1, fly) };
      ext(ctx, ex, ey, k, { pin });
      // 手抓拉环
      const ring = [ex + (34 + pin.dx) * k, ey + (-207 + pin.dy) * k];
      const come = keyAt([[14.8, 0], [15.05, 1]], t, eOutCubic);
      const hx = fly > 0 ? ring[0] + 20 : lerp(980, ring[0] + 20, come), hy = fly > 0 ? ring[1] + 10 : lerp(600, ring[1] + 10, come);
      if (fly <= 0 || fly < .25) mitt(ctx, hx + fly * 200, hy + fly * 60, 46, -.15, true);
      else mitt(ctx, ring[0] - fly * 0 + 60, ring[1] + 60, 46, -.15 + fly * .4, true);
      if (t > 15.36 && t < 15.9) {
        const a = (t - 15.36) / .54;
        for (let i = 0; i < 7; i++) { const an = i / 7 * TAU; star(ctx, ex + 34 * k + Math.cos(an) * (60 + a * 120), ey - 207 * k + Math.sin(an) * (60 + a * 120), 18 * (1 - a)); }
      }
    });
  }

  function sceneWo(ctx, t) {
    office(ctx, t);
    ctx.fillStyle = 'rgba(255,251,242,.6)'; ctx.fillRect(-900, -700, 2900, 2400);
    const k = 1.75, ex = 420, ey = 640;
    ctx.beginPath(); ctx.ellipse(ex, ey, 110, 16, 0, 0, TAU); ctx.fillStyle = 'rgba(43,35,64,.18)'; ctx.fill();
    const g2 = keyAt([[18.0, 0], [18.55, 1]], t, eInOutCubic);
    const clipN = extPt(ex, ey, k, [-46, -58]);
    const nz = g2 > 0 ? [lerp(clipN[0], 790, g2), lerp(clipN[1], 380, g2), lerp(Math.PI / 2, -.12, g2)] : null;
    ext(ctx, ex, ey, k, { pin: 0, nozzle: nz, press: 0 });
    // 手 1：握压把（从右上进来）
    const g1 = keyAt([[16.85, 0], [17.6, 1]], t, eOutCubic);
    const lv = extPt(ex, ey, k, [44, -206]);
    if (g1 > 0) mitt(ctx, lerp(1100, lv[0], g1), lerp(120, lv[1], g1), 52, -.5, true);
    // 手 2：握喷嘴（从右下进来，再把喷嘴举起来）
    const c2 = keyAt([[17.95, 0], [18.25, 1]], t, eOutCubic);
    if (c2 > 0) {
      const tgt = nz ? [nz[0] + 4, nz[1] + 2] : clipN;
      const hx = g2 > 0 ? tgt[0] : lerp(1100, clipN[0] + 8, c2), hy = g2 > 0 ? tgt[1] : lerp(760, clipN[1], c2);
      mitt(ctx, hx, hy, 48, .25, true);
    }
    // 落手的小闪光
    for (const [tt, pt] of [[17.62, lv], [18.58, [790, 380]]]) {
      const a = (t - tt) / .45; if (a < 0 || a > 1) continue;
      for (let i = 0; i < 6; i++) { const an = i / 6 * TAU + .3; ctx.beginPath(); ctx.moveTo(pt[0] + Math.cos(an) * (70 + a * 40), pt[1] + Math.sin(an) * (70 + a * 40)); ctx.lineTo(pt[0] + Math.cos(an) * (90 + a * 60), pt[1] + Math.sin(an) * (90 + a * 60)); ctx.lineWidth = 7; ctx.strokeStyle = `rgba(255,170,40,${1 - a})`; ctx.stroke(); }
    }
  }

  // 「压」：先演错的（喷到火苗上面，火不灭，红叉），再演对的（对准火焰根部左右扫，火灭，绿勾）
  const YA = { w0: 19.4, w1: 20.45, x: 19.95, r0: 20.8, r1: 22.72, sw: 21.2, ok: 22.0 };
  function cross(ctx, x, y, s, p) {     // 红叉，两笔依次画出
    if (p <= 0) return;
    ctx.save(); ctx.lineCap = 'round';
    const L = [[[x - s, y - s], [x + s, y + s]], [[x + s, y - s], [x - s, y + s]]];
    L.forEach((pts, k) => {
      const q = clamp(p * 2 - k);
      if (q <= 0) return;
      for (const [lw, c] of [[s * .5, INK], [s * .32, RED]]) { ctx.lineWidth = lw; ctx.strokeStyle = c; drawPartial(ctx, pts, q); }
    });
    ctx.restore();
  }
  function tag(ctx, x, y, s, good) {    // 标签：✗ / ✓ + 一句话
    ctx.font = `900 42px ${SF}`;
    const w = ctx.measureText(s).width + 110;
    rr(ctx, x - w / 2, y - 36, w, 72, 36); outline(ctx, good ? GRN : RED, 5);
    const ix = x - w / 2 + 46;
    if (good) tick(ctx, ix, y + 2, 34, 1, '#fff');
    else { ctx.save(); ctx.lineCap = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = '#fff'; ctx.beginPath(); ctx.moveTo(ix - 13, y - 13); ctx.lineTo(ix + 13, y + 13); ctx.moveTo(ix + 13, y - 13); ctx.lineTo(ix - 13, y + 13); ctx.stroke(); ctx.restore(); }
    txt(ctx, s, ix + 34, y + 2, 42, { b: 'middle', w: 900, c: '#fff' });
  }
  function sprayAt(ctx, t, t0, t1, nzp, target, seed) {   // 干粉喷雾：每个粒子按出生时刻确定
    const dt = 1 / 90, life = .5;
    if (t <= t0) return;
    const iA = Math.max(0, Math.floor((t - life - t0) / dt)), iB = Math.floor((t - t0) / dt);
    const end = Math.min(t, t1);
    for (let i = iA; i <= iB; i++) {
      const tb = t0 + i * dt; if (tb > end) break;
      const a = t - tb; if (a < 0 || a > life) continue;
      const tg = target(tb), h = i + seed;
      const an = Math.atan2(tg[1] - nzp[1], tg[0] - nzp[0]) + (hash1(h) - .5) * .32;
      const d = a * 520, r = 8 + a * 60 * (.6 + hash1(h + 999) * .8);
      const x = nzp[0] + Math.cos(an) * (16 + d), y = nzp[1] + Math.sin(an) * (16 + d) - a * a * 60;
      ctx.globalAlpha = (1 - a / life) * .85;
      ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fillStyle = hash1(h + 7) < .5 ? '#FFFFFF' : '#F3E9F7'; ctx.fill();
    }
    ctx.globalAlpha = 1;
  }
  function sceneYa(ctx, t) {
    office(ctx, t);
    bin(ctx, 720, 640);
    const fs = 78 * (1 - smooth(21.0, 21.95, t)) * (t < YA.r0 ? 1 + .12 * smooth(YA.w0, YA.w0 + .3, t) * (1 - smooth(20.4, 20.8, t)) : 1);
    const px = 430, ex = 500, ey = 616 + Math.sin(t * 3) * 2;
    const press = keyAt([[19.22, 0], [19.38, 1], [20.45, 1], [20.58, 0], [20.66, 0], [20.78, 1]], t, eOutCubic);
    const lv = extPt(ex, ey, K, [36, -214 + 6 * press]);
    const base = [720, 552], high = [735, 430];
    const sweepAt = tb => tb > YA.sw ? Math.sin((tb - YA.sw) * TAU * 1.5) * 30 : 0;
    const goodT = tb => [base[0] + sweepAt(tb), base[1] + 6];
    const wrong = t < YA.r0 - .1;
    const k = smooth(20.5, 20.78, t);                 // 喷嘴从「对着上面」转到「对着根部」
    const aim = wrong && k <= 0 ? high : [lerp(high[0], goodT(t)[0], k), lerp(high[1], goodT(t)[1], k)];
    const nzp = [596, 520];
    const ang = Math.atan2(aim[1] - nzp[1], aim[0] - nzp[0]);
    person(ctx, { x: px, y: 640, near: [nzp[0] - 6, nzp[1] + 4], far: [lv[0] + 4, lv[1] - 2], mood: t < YA.r0 ? 'worry' : 'calm' });
    ext(ctx, ex, ey, K, { pin: 0, press, nozzle: [nzp[0], nzp[1], ang] });
    sprayAt(ctx, t, YA.w0, YA.w1, nzp, () => high, 0);
    sprayAt(ctx, t, YA.r0, YA.r1, nzp, goodT, 5000);
    flame(ctx, 720, 552, fs, t, 3);
    if (t > 21.9) smoke(ctx, 720, 548, t, 21.9);
    // 错：红叉 + 标签
    const xo = 1 - smooth(20.55, 20.8, t);
    if (t > YA.x && xo > 0) {
      ctx.save(); ctx.globalAlpha = xo;
      cross(ctx, 720, 500, 62, pp(t, YA.x, .3));
      pop(ctx, 720, 345, pp(t, YA.x + .12, .3), () => tag(ctx, 720, 345, '喷到火苗上面', false));
      ctx.restore();
    }
    // 对：指向火焰根部的箭头
    pop(ctx, 790, 480, pp(t, 20.73, .3) * (t < 22.0 ? 1 : 1 - pp(t, 22.0, .3)), () => {
      ctx.save(); ctx.translate(800, 470); ctx.rotate(.6);
      ctx.beginPath(); ctx.moveTo(0, -60); ctx.lineTo(0, 0); ctx.lineWidth = 16; ctx.strokeStyle = INK; ctx.lineCap = 'round'; ctx.stroke();
      ctx.lineWidth = 9; ctx.strokeStyle = YEL; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-22, -6); ctx.lineTo(0, 26); ctx.lineTo(22, -6); ctx.closePath(); outline(ctx, YEL, 5);
      ctx.restore();
    });
    // 左右扫射的提示
    if (t > YA.sw) {
      const p = pp(t, YA.sw, .3);
      ctx.save(); ctx.globalAlpha = p * (1 - smooth(21.95, 22.15, t));
      ctx.beginPath(); ctx.arc(720, 590, 150, Math.PI * 1.32, Math.PI * 1.68); ctx.lineWidth = 7; ctx.strokeStyle = INK; ctx.setLineDash([12, 10]); ctx.stroke();
      ctx.restore();
    }
    // 对：绿勾 + 标签
    if (t > YA.ok) {
      tick(ctx, 720, 500, 120, pp(t, YA.ok, .3));
      pop(ctx, 720, 345, pp(t, YA.ok + .1, .3), () => tag(ctx, 720, 345, '对准火焰根部', true));
    }
  }

  function sceneLeave(ctx, t) {
    const open = keyAt([[23.9, 0], [24.2, 1], [24.85, 1], [25.1, 0]], t);
    office(ctx, t, { doorOpen: open, signPulse: t > 23.6 ? .5 + .5 * Math.sin(t * 12) : 0 });
    bin(ctx, 720, 640);
    smoke(ctx, 720, 548, t, 22.0, .6);
    const turn = t > 23.55;
    const wp = keyAt([[23.6, 0], [24.6, 1]], t, x => x);
    const px = lerp(430, 120, wp), moving = t > 23.6 && t < 24.6 ? 1 : 0;
    const fade = 1 - smooth(24.4, 24.75, t);
    if (fade > 0) {
      ctx.save(); ctx.globalAlpha = fade;
      person(ctx, { x: px, y: 640, face: turn ? -1 : 1, walk: (t - 23.6) * 11, moving, mood: 'worry' });
      ctx.restore();
    }
    // 想法泡泡：大火 + 问号
    const qa = pp(t, 22.78, .35) * (1 - pp(t, 23.55, .25));
    pop(ctx, 560, 230, qa, () => {
      ctx.beginPath(); ctx.arc(470, 330, 10, 0, TAU); outline(ctx, '#fff', 4);
      ctx.beginPath(); ctx.arc(500, 300, 16, 0, TAU); outline(ctx, '#fff', 4);
      ctx.beginPath(); ctx.ellipse(590, 210, 120, 82, 0, 0, TAU); outline(ctx, '#fff', 5);
      flame(ctx, 560, 262, 110, t, 9);
      txt(ctx, '?', 650, 240, 110, { f: KF, w: 400, a: 'center', c: RED, stroke: 6 });
    });
    // 电话 119
    pop(ctx, 800, 250, pp(t, 24.3, .35), () => {
      ctx.save(); ctx.translate(800, 250 + Math.sin(t * 20) * (t > 25 ? 3 : 0)); ctx.rotate(t > 25 ? Math.sin(t * 30) * .03 : 0);
      rr(ctx, -110, -170, 220, 340, 34); outline(ctx, DARK, 6);
      rr(ctx, -90, -140, 180, 260, 14); ctx.fillStyle = '#E8F4FF'; ctx.fill();
      const digs = [[24.7, '1'], [24.84, '1'], [24.97, '9']];
      digs.forEach(([tt, d], i) => { const p = pp(t, tt, .2); if (p > 0) pop(ctx, -50 + i * 50, -40, p, () => txt(ctx, d, -50 + i * 50, -10, 92, { f: KF, w: 400, a: 'center', c: RED })); });
      ctx.beginPath(); ctx.arc(0, 70, 34, 0, TAU); outline(ctx, GRN, 5);
      ctx.restore();
    });
  }

  // ---------- 片尾出处 ----------
  function endCard(ctx, t) {
    const [x, y, w, h] = LY.end, t0 = CUTS[7];
    card(ctx, LY.end, '#FFFDF7');
    const cs = LAND ? 112 : 130, gap = LAND ? 26 : 30, n = 4, tot = n * cs + (n - 1) * gap;
    const cy = y + (LAND ? 110 : 140);
    for (let i = 0; i < 4; i++) {
      const cx = x + w / 2 - tot / 2 + cs / 2 + i * (cs + gap);
      pop(ctx, cx, cy, pp(t, t0 + .05 + i * .08, .35), () => {
        const b = Math.sin(t * 3 - i * .8) * 5;
        rr(ctx, cx - cs / 2, cy - cs / 2 + b, cs, cs, cs * .26); outline(ctx, RED, 6);
        txt(ctx, '提拔握压'[i], cx, cy + cs * .05 + b, cs * .62, { f: KF, w: 400, a: 'center', b: 'middle', c: '#fff' });
      });
    }
    const hy = cy + cs / 2 + (LAND ? 90 : 110);
    pop(ctx, x + w / 2, hy - 20, pp(t, t0 + .3), () => txt(ctx, '资料出处', x + w / 2, hy, LAND ? 56 : 60, { a: 'center', w: 900 }));
    const fs = LAND ? 46 : 50, lh = fs * 1.45, mx = LAND ? 90 : 50, maxW = w - mx * 2 - 70, sg = LAND ? 30 : 50;
    ctx.font = `700 ${fs}px ${SF}`;
    const wr = SOURCES.map(([s]) => wrapWords(ctx, s, maxW));
    const blockH = wr.reduce((a, l) => a + (l.length + 1) * lh + sg, -sg);
    let yy = hy + fs * 1.2 + Math.max(0, (y + h - 40 - (hy + fs * .6) - blockH) / 2);
    SOURCES.forEach(([s, dom], i) => {
      const lines = wr[i];
      const p = pp(t, t0 + .45 + i * .15, .35);
      ctx.save(); ctx.globalAlpha = clamp(p * 2); ctx.translate((1 - eOutCubic(p)) * 40, 0);
      txt(ctx, '①②③'[i], x + mx, yy, fs, { c: RED });
      lines.forEach((l, k) => txt(ctx, l, x + mx + 70, yy + k * lh, fs));
      txt(ctx, dom, x + mx + 70, yy + lines.length * lh, fs, { w: 400, c: '#6A6480' });
      ctx.restore();
      yy += (lines.length + 1) * lh + sg;
    });
    // 角上的小灭火器轻轻晃
    const ex = LAND ? x + w - 110 : x + w - 100, ey = LAND ? y + 210 : y + 250;
    ctx.save(); ctx.translate(ex, ey); ctx.rotate(Math.sin(t * 2.4) * .06); ext(ctx, 0, 0, .62, {}); ctx.restore();
  }

  // ---------- 转场：斜切的黄色色块扫过 ----------
  function wipe(ctx, t) {
    for (let c = 1; c < 8; c++) {
      const a = (t - CUTS[c]) / .2;
      if (a < -1 || a > 1) continue;
      const sk = DH * .35, span = DW + sk * 2;
      let x0, x1;
      if (a < 0) { x0 = -sk; x1 = lerp(-sk, DW + sk, eInCubic(a + 1)); }
      else { x0 = lerp(-sk, DW + sk, eOutCubic(a)); x1 = DW + sk; }
      ctx.beginPath(); ctx.moveTo(x0 + sk, 0); ctx.lineTo(x1 + sk, 0); ctx.lineTo(x1 - sk, DH); ctx.lineTo(x0 - sk, DH); ctx.closePath();
      ctx.fillStyle = YEL; ctx.fill();
      ctx.beginPath(); ctx.moveTo(x1 + sk, 0); ctx.lineTo(x1 - sk, DH); ctx.lineWidth = 26; ctx.strokeStyle = RED; ctx.stroke();
    }
  }

  scene({
    id: 'G-056', name: '灭火器怎么用', dur: DUR, still: 20.6,
    fonts: ["400 100px 'ZCOOL KuaiLe'", "700 40px 'Noto Sans SC'", "900 40px 'Noto Sans SC'", "400 40px 'Noto Sans SC'"],
    text: ALLTXT,
    async init() { LY = layout(); await loadAssets(); return {}; },
    draw(ctx, t) {
      LY = LY || layout();
      ctx.save(); ctx.scale(U, U);
      backdrop(ctx, t);
      let si = 0; while (si < 7 && t >= CUTS[si + 1]) si++;
      const nm = NAMES[si];
      ctx.save(); ctx.translate(LY.bx, LY.by); ctx.scale(LY.sb, LY.sb);
      const cam = CAM[nm];
      if (cam) {
        const ct = nm === 'end' ? 25.249 : t, cs = CUTS[si];
        const z = cam[0] * (1 + .03 * clamp((ct - cs) / 3)), cx = cam[1];
        ctx.translate(500, 640); ctx.scale(z, z); ctx.translate(-cx, -640);
      }
      if (nm === 'title') sceneTitle(ctx, t);
      else if (nm === 'check') sceneCheck(ctx, t);
      else if (nm === 'ti') sceneTi(ctx, t);
      else if (nm === 'ba') sceneBa(ctx, t);
      else if (nm === 'wo') sceneWo(ctx, t);
      else if (nm === 'ya') sceneYa(ctx, t);
      else if (nm === 'leave' || nm === 'end') sceneLeave(ctx, nm === 'end' ? Math.min(t, 25.249) + (t - 25.249) * .0 : t);
      ctx.restore();
      if (nm === 'title') panelTitle(ctx, t);
      else if (nm === 'check') panelCheck(ctx, t);
      else if (nm === 'ti') panelStep(ctx, t, 0, CUTS[2]);
      else if (nm === 'ba') panelStep(ctx, t, 1, CUTS[3]);
      else if (nm === 'wo') panelStep(ctx, t, 2, CUTS[4]);
      else if (nm === 'ya') panelStep(ctx, t, 3, CUTS[5]);
      else if (nm === 'leave') panelLeave(ctx, t);
      else {
        ctx.fillStyle = 'rgba(43,35,64,.45)'; ctx.fillRect(0, 0, DW, DH);
        endCard(ctx, t);
      }
      wipe(ctx, t);
      ctx.restore();
    },
  });
})();
