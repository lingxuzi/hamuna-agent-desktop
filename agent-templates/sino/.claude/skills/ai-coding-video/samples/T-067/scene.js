// T-067 三个角色演一段讲新品：窗台上三盆植物，小豆专管问，龟叔专管答，刺头专挑毛病；说到哪里，旁边的画板就画到哪里
// 素材：三段对白（语音合成，三个公开音色）、mouth.json（从对白算出的每帧嘴形和轮次）、配乐 CC0；新品「慢慢喝」自动吸水花盆是虚构的
// 做法：全部 Canvas 2D。角色是函数：嘴形读 mouth.json，眼睛看向说话的人，身体按音量弹；画板每页一个函数，出场时刻用 cueTime 从台词里取。换新品主要改 PAGES 和台词
scene({
  id: 'T-067', name: '三个角色演一段讲新品', dur: 46.5, still: 11.9,
  fonts: ["900 60px 'Noto Sans SC'", "700 40px 'Noto Sans SC'"],
  text: '小豆龟叔刺头主人出门十天谁来浇水慢喝自动吸花盆箱棉绳土三步穿好种上把加满浮标起了一直湿仙掌多肉干透再烂根怕涝别用管热更短个月照样渴爱的它碰绿萝薄荷才不适合',

  async init() {
    const A = await loadAssets(), M = JSON.parse(await loadText('mouth.json')), q = (k, d) => cueTime(A, k, d);
    const C = { who: q('谁给我们', 2), new_: q('别慌', 4.3), name: q('名叫', 5.3), self: q('慢慢喝？', 6.6), tank: q('盆底', 9.8), dry: q('土一干', 10.7), rope: q('棉绳就把', 11.3), how: q('那怎么用', 13.7), s: q('三步', 15.7), s1: q('穿好', 16.2), s2: q('种上土', 16.9), s3: q('把水箱', 17.6), fl: q('浮标', 18.7), full: q('就是满了', 19.4),
      wait: q('等等', 20.5), wet: q('土一直', 20.8), cant: q('我可受不了', 21.8), ah: q('啊？', 23), cac: q('仙人掌、', 25), thr: q('都要干透', 26.4), inn: q('种进去', 27.5), rot: q('根会烂', 28.2), right: q('他说得对', 29.6), no: q('别用它', 30.6), also: q('还有', 31.9), days: q('只管', 32.9), hot: q('天热更短', 33.8), mon: q('出门一个月', 34.6), thirst: q('照样渴', 35.5), rem: q('记住啦', 37), good: q('爱喝水的', 38.2), bad: q('怕水的', 39.7), hum: q('哼，', 42) };
    // 墙和窗：不动的底图
    const bg = mk(W, H), g = bg.getContext('2d'), sill = LAND ? 890 : 1560;
    let gr = g.createLinearGradient(0, 0, W, sill); gr.addColorStop(0, '#F9D7B0'); gr.addColorStop(1, '#EFA987'); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    { const x = LAND ? 70 : 60, y = LAND ? 60 : 900, w = LAND ? 830 : 960, h = sill - y + 6;                       // 窗
      g.fillStyle = '#FFF6E6'; rr(g, x - 26, y - 26, w + 52, h + 60, 16); g.fill(); gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#8FD0EA'); gr.addColorStop(1, '#E4F5F0'); g.fillStyle = gr; g.fillRect(x, y, w, h);
      g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.fillStyle = 'rgba(255,255,255,.85)'; for (const [a, b, r] of [[.2, .22, 46], [.27, .19, 60], [.35, .23, 44], [.74, .38, 40], [.81, .35, 52], [.88, .39, 36]]) { g.beginPath(); g.arc(x + w * a, y + h * b, r, 0, TAU); g.fill(); }
      const roofs = ['#C9DFD8', '#B5D2CE']; for (let k = 0; k < 2; k++) for (let i = 0; i < 9; i++) { const bw = w / 7, bx = x + i * bw * .9 - 30 * k, bh = h * (.16 + hash2(i, k + 4) * .2) * (1 - k * .3); g.fillStyle = roofs[k]; g.fillRect(bx, y + h - bh, bw * .8, bh); }
      g.restore(); g.fillStyle = '#FFF6E6'; g.fillRect(x + w / 2 - 11, y, 22, h);
      g.save(); g.globalAlpha = .28; g.fillStyle = '#FFF3C4'; g.beginPath(); g.moveTo(x + w, y); g.lineTo(x + w + 520, sill); g.lineTo(x + w + 60, sill); g.lineTo(x + w, y + h * .6); g.fill(); g.restore(); }
    g.fillStyle = '#FFF1DC'; g.fillRect(0, sill, W, 34); gr = g.createLinearGradient(0, sill + 34, 0, H); gr.addColorStop(0, '#D98E6E'); gr.addColorStop(1, '#B8674E'); g.fillStyle = gr; g.fillRect(0, sill + 34, W, H); g.fillStyle = 'rgba(90,40,30,.25)'; g.fillRect(0, sill + 34, W, 14);
    return { A, M, C, bg, sill };
  },

  draw(ctx, t, s, f) {
    const { A, M, C, sill } = s, F = "'Noto Sans SC'", INK = '#2C2740', fr = t * M.fps;
    const COL = { dou: '#E39A00', gui: '#1F7A5C', ci: '#C2365B' }, NAME = { dou: '小豆', gui: '龟叔', ci: '刺头' };
    const turn = M.turns.find(([, a, b]) => t >= a - .05 && t < b + .12), who = turn ? turn[0] : null, next = M.turns.find(([, a]) => a > t);
    const mouth = k => { const m = M[k], i = Math.round(fr), v = [0, 0]; for (let d = -1; d <= 1; d++) { const e = m[i + d]; if (e) { v[0] += e[0] * (d ? .25 : .5); v[1] += e[1] * (d ? .25 : .5); } } return v; };
    const pop = (a, d = .4) => eOutBack(inv(a, a + d, t)), blink = seed => { const n = Math.floor((t + seed * 1.7) / 2.9), u = (t + seed * 1.7) - n * 2.9 - hash2(n, seed) * 1.6; return u > 0 && u < .15 ? Math.abs(u / .15 * 2 - 1) : 1; };
    const txt = (g, str, x, y, z, col = INK, w = 900, al = 'center') => { g.font = `${w} ${z}px ${F}`; g.textAlign = al; g.textBaseline = 'middle'; g.fillStyle = col; g.fillText(str, x, y); };

    // ---- 机位：平时看全景，关键的几句推近说话的人 ----
    const P = LAND ? { dou: [205, sill], gui: [500, sill], ci: [800, sill] } : { dou: [190, sill], gui: [540, sill], ci: [880, sill] }, SC = LAND ? 1 : 1.06;
    const wide = [W / 2, H / 2, 1], near = (k, z, dx = 0, dy = -250) => [P[k][0] + dx, P[k][1] + dy, z];
    const cl = (v) => { const [x, y, z] = v, hw = W / 2 / z, hh = H / 2 / z; return [clamp(x, hw, W - hw), clamp(y, hh, H - hh), z]; };
    const cuts = LAND
      ? [[0, near('dou', 1.55, 160, -210), near('dou', 1.62, 160, -210)], [C.who, wide, wide], [C.wait - .08, near('ci', 1.7, 40, -220), near('ci', 1.85, 40, -220)], [C.ah - .1, near('dou', 1.8, 160, -170), near('dou', 1.85, 160, -170)], [C.cac - .15, wide, wide], [C.hum - .15, near('ci', 1.7, 40, -220), near('ci', 1.78, 40, -220)], [C.hum + 1.6, wide, wide]]
      : [[0, near('dou', 1.6, 150, -190), near('dou', 1.7, 150, -190)], [C.who, wide, wide], [C.wait - .08, near('ci', 1.6, -60, -230), near('ci', 1.75, -60, -230)], [C.ah - .1, near('dou', 1.65, 150, -190), near('dou', 1.7, 150, -190)], [C.cac - .15, wide, wide], [C.hum - .15, near('ci', 1.6, -60, -230), near('ci', 1.68, -60, -230)], [C.hum + 1.6, wide, wide]];
    let ci = 0; cuts.forEach((c, i) => { if (t >= c[0]) ci = i; }); const end = cuts[ci + 1] ? cuts[ci + 1][0] : 46.5, cu = inv(cuts[ci][0], end, t), cam = cl(cuts[ci][1].map((v, i) => lerp(v, cuts[ci][2][i], cu)));
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(cam[2], cam[2]); ctx.translate(-cam[0], -cam[1]);
    ctx.drawImage(s.bg, 0, 0, W, H);
    ctx.save(); ctx.fillStyle = 'rgba(255,248,215,.6)'; for (let i = 0; i < 26; i++) { const x = hash1(i) * W, y = ((hash1(i + 40) * sill + t * (8 + hash1(i + 9) * 14)) % sill); ctx.globalAlpha = .25 + .35 * Math.sin(t * .8 + i) ** 2; ctx.beginPath(); ctx.arc(x + Math.sin(t * .5 + i) * 18, y, 2 + hash1(i + 3) * 3, 0, TAU); ctx.fill(); } ctx.restore();

    // ================= 产品：自动吸水花盆 =================
    // o：cut 剖开 0–1，water 水位 0–1，rope 棉绳长出 0–1，soil 土 0–1，wet 土湿到多高 0–1，fl 浮标，plant 画植物的函数
    const POT = '#F26B4E';
    const pot = (g, o) => {
      const w = 130, h = 210, tk = 74, { cut = 1, water = 0, rope = 0, soil = 0, wet = 0, fl = 0 } = o;
      g.save(); g.fillStyle = 'rgba(80,40,30,.14)'; g.beginPath(); g.ellipse(0, 6, w * 1.05, 14, 0, 0, TAU); g.fill();
      if (o.plant && soil > .9) o.plant(g);
      const body = () => { g.beginPath(); g.moveTo(-w, -h); g.lineTo(w, -h); g.lineTo(w * .86, -14); g.quadraticCurveTo(w * .85, 0, w * .75, 0); g.lineTo(-w * .75, 0); g.quadraticCurveTo(-w * .85, 0, -w * .86, -14); g.closePath(); };
      body(); g.fillStyle = POT; g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.18)'; g.fillRect(-w, -h, 46, h); g.fillStyle = 'rgba(120,20,20,.14)'; g.fillRect(w * .5, -h, w, h);
      if (cut > 0) { g.globalAlpha *= cut; const I = (y0, y1, c) => { const x = y => w * (.86 + .14 * (-y / h)) - 13; g.beginPath(); g.moveTo(-x(y0), y0); g.lineTo(x(y0), y0); g.lineTo(x(y1), y1); g.lineTo(-x(y1), y1); g.closePath(); g.fillStyle = c; g.fill(); };
        I(-h, -13, '#FFE9DC');
        if (soil > 0) { const top = -tk - (h - tk - 26) * soil; I(top, -tk, '#C99B6B'); if (wet > 0) { const wy = lerp(-tk, top, wet); I(wy, -tk, '#6E4427'); } g.fillStyle = 'rgba(60,34,18,.35)'; for (let i = 0; i < 46; i++) { const y = -tk - hash1(i) * (h - tk - 26), x = (hash1(i + 60) * 2 - 1) * w * .84; if (y > top + 4) { g.beginPath(); g.arc(x, y, 2 + hash1(i + 7) * 3, 0, TAU); g.fill(); } } }
        if (o.roots) o.roots(g);
        I(-tk, -13, '#EAF7FB'); if (water > 0) { const wy = lerp(-13, -tk + 6, water); I(wy, -13, '#3E9FDB'); g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(-w, wy, 2 * w, 4); }
        g.fillStyle = '#B4472F'; g.fillRect(-w, -tk - 5, 2 * w, 10); g.fillStyle = '#FFE9DC'; g.fillRect(-15, -tk - 6, 30, 12);
        if (rope > 0) { const n = 40, pts = []; for (let i = 0; i <= n; i++) { const u = i / n; pts.push([Math.sin(u * 9) * 9 * (1 - u * .4), lerp(-20, -tk - 70, u)]); } const m = Math.max(1, Math.round(n * rope)); g.lineCap = 'round'; for (const [c, lw] of [['#B9A98A', 18], ['#FFF7E3', 13]]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); pts.slice(0, m + 1).forEach(p => g.lineTo(...p)); g.stroke(); } g.strokeStyle = '#D3C29F'; g.lineWidth = 2.5; for (let i = 1; i < m; i += 2) { g.beginPath(); g.moveTo(pts[i][0] - 6, pts[i][1] + 4); g.lineTo(pts[i][0] + 6, pts[i][1] - 4); g.stroke(); }
          if (o.rise) for (let i = 0; i < 5; i++) { const u = ((t * .75 + i / 5) % 1), p = pts[Math.floor(u * n)]; drop(g, p[0], p[1], 8 * Math.sin(u * Math.PI) ** .5, '#2E8FD0'); } } }
      g.restore();
      g.fillStyle = '#FF8468'; rr(g, -w - 10, -h - 16, 2 * w + 20, 34, 15); g.fill();
      if (o.float !== undefined) { const y = -h - 16 - lerp(4, 62, fl); g.strokeStyle = '#9CC7E6'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(w - 30, -h - 4); g.lineTo(w - 30, y); g.stroke(); g.fillStyle = '#2E8FD0'; g.beginPath(); g.arc(w - 30, y - 6, 17, 0, TAU); g.fill(); }
      g.restore();
    };
    const drop = (g, x, y, r, c) => { if (r <= 0) return; g.fillStyle = c; g.beginPath(); g.moveTo(x, y - r * 1.7); g.bezierCurveTo(x + r * .4, y - r * .9, x + r, y - r * .3, x + r, y + r * .15); g.arc(x, y + r * .15, r, 0, Math.PI); g.bezierCurveTo(x - r, y - r * .3, x - r * .4, y - r * .9, x, y - r * 1.7); g.fill(); };
    const leaf = (g, x, y, a, l, w, c, c2) => { g.save(); g.translate(x, y); g.rotate(a); g.beginPath(); g.moveTo(0, 0); g.bezierCurveTo(l * .25, -w, l * .8, -w * .8, l, 0); g.bezierCurveTo(l * .8, w * .8, l * .25, w, 0, 0); g.fillStyle = c; g.fill(); g.strokeStyle = c2; g.lineWidth = Math.max(2, w * .1); g.beginPath(); g.moveTo(l * .08, 0); g.lineTo(l * .84, 0); g.stroke(); g.restore(); };
    const pothos = droop => g => { const D = droop || 0; [[-2.5, 105], [-1.95, 128], [-1.35, 132], [-.75, 108], [-2.95, 80], [-.25, 80]].forEach(([a, l], i) => { const aa = a + (a < -1.57 ? -1 : 1) * D * .8 + Math.sin(t * 1.4 + i) * .03, x = Math.cos(aa) * l * .45, y = -196 + Math.sin(aa) * l * .45; g.strokeStyle = '#5E9E4C'; g.lineWidth = 7; g.beginPath(); g.moveTo(0, -190); g.quadraticCurveTo(x * .4, y, x, y); g.stroke(); leaf(g, x, y, aa + D * (a < -1.57 ? -.5 : .5), l * .75, l * .3, D > .5 ? '#C2A24A' : i % 2 ? '#58B368' : '#3F9A55', 'rgba(255,255,255,.5)'); }); };
    const cactusP = (sick = 0) => g => { g.save(); g.translate(0, -190); g.rotate(sick * .28); const c = sick > .5 ? '#A79A55' : '#3E8E6B'; g.fillStyle = c; rr(g, -40, -130, 80, 150, 40); g.fill(); rr(g, 34, -82, 40, 22, 11); g.fill(); rr(g, 54, -112, 22, 50, 11); g.fill(); g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 4; for (const x of [-18, 0, 18]) for (let y = -108; y < 0; y += 28) { g.beginPath(); g.moveTo(x - 5, y); g.lineTo(x + 5, y + 6); g.stroke(); } g.restore(); };
    const mark = (g, ok, x, y, r) => { g.save(); g.translate(x, y); g.fillStyle = ok ? '#2E9B63' : '#D93A3A'; g.beginPath(); g.arc(0, 0, r, 0, TAU); g.fill(); g.strokeStyle = '#fff'; g.lineWidth = r * .26; g.lineCap = g.lineJoin = 'round'; g.beginPath(); if (ok) { g.moveTo(-r * .45, r * .02); g.lineTo(-r * .1, r * .38); g.lineTo(r * .48, -r * .34); } else { g.moveTo(-r * .36, -r * .36); g.lineTo(r * .36, r * .36); g.moveTo(r * .36, -r * .36); g.lineTo(-r * .36, r * .36); } g.stroke(); g.restore(); };
    const at = (g, x, y, k, fn) => { if (k <= 0) return; g.save(); g.translate(x, y); g.scale(k, k); fn(g); g.restore(); };
    const lab = (g, str, x0, y0, x1, y1, a, col = INK) => { const p = eOutCubic(inv(a, a + .3, t)); if (p <= 0) return; g.save(); g.globalAlpha *= p; g.strokeStyle = col; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(lerp(x0, x1, p), lerp(y0, y1, p)); g.stroke(); g.beginPath(); g.arc(x0, y0, 9, 0, TAU); g.fillStyle = col; g.fill(); txt(g, str, x1 + (x1 > x0 ? 14 : -14), y1, 50, col, 900, x1 > x0 ? 'left' : 'right'); g.restore(); };

    // ================= 画板的每一页（坐标原点在页中央，约 ±400 × ±290）=================
    const PAGES = [
      [0, g => {                                                       // 主人出门十天，谁浇水
        const r = eOutCubic(inv(.3, 1.1, t)), x = lerp(-620, -215, r); g.save(); g.translate(x, 60); g.rotate(Math.sin(t * 9) * .02 * (1 - r)); g.strokeStyle = '#51507A'; g.lineWidth = 14; g.lineCap = 'round'; g.beginPath(); g.moveTo(-42, -150); g.lineTo(-42, -215); g.lineTo(42, -215); g.lineTo(42, -150); g.stroke(); g.fillStyle = '#6C6BB0'; rr(g, -115, -152, 230, 285, 30); g.fill(); g.fillStyle = '#5857A0'; for (const q of [-58, 0, 58]) { rr(g, q - 6, -125, 12, 230, 6); g.fill(); } g.fillStyle = '#F2B73B'; g.save(); g.translate(62, -92); g.rotate(-.2); rr(g, -34, -24, 68, 48, 8); g.fill(); g.restore(); g.fillStyle = '#2C2740'; for (const q of [-70, 70]) { g.beginPath(); g.arc(q, 145, 17, 0, TAU); g.fill(); } g.restore();
        at(g, 165, -150, pop(1.0), g => txt(g, '10 天', 0, 0, 150, '#C2365B'));
        for (let i = 0; i < 10; i++) at(g, -5 + (i % 5) * 86, -5 + Math.floor(i / 5) * 86, pop(1.2 + i * .07, .25), g => { g.fillStyle = '#FFE7BE'; rr(g, -36, -36, 72, 72, 12); g.fill(); drop(g, 0, 6, 17, 'rgba(62,159,219,.25)'); g.strokeStyle = '#C2365B'; g.lineWidth = 6; g.lineCap = 'round'; const p = inv(1.6 + i * .07, 1.75 + i * .07, t); if (p > 0) { g.beginPath(); g.moveTo(-20, -20); g.lineTo(-20 + 40 * p, -20 + 40 * p); g.stroke(); } });
        at(g, 165, 205, pop(C.who + .2), g => txt(g, '谁来浇水？', 0, 0, 74)); }],
      [C.new_, g => {                                                  // 新品亮相
        at(g, -215, 220, pop(C.new_ + .08, .4) * 1.12, g => { for (let i = 0; i < 12; i++) { g.save(); g.translate(0, -160); g.rotate(i / 12 * TAU + t * .15); g.fillStyle = 'rgba(242,183,59,.28)'; g.beginPath(); g.moveTo(-14, -170); g.lineTo(14, -170); g.lineTo(5, -90); g.lineTo(-5, -90); g.fill(); g.restore(); } pot(g, { cut: 0, soil: 1, plant: pothos(0), float: 1, fl: 1 }); });
        at(g, 180, -70, pop(C.name + .15), g => txt(g, '慢慢喝', 0, 0, 118, '#D24A2E')); at(g, 185, 35, pop(C.name + .45), g => txt(g, '自动吸水花盆', 0, 0, 56));
        at(g, 185, 160, pop(C.self + 1.0), g => { g.rotate(Math.sin(t * 8) * .05); txt(g, '自己会浇水？', 0, 0, 52, '#B87900'); }); }],
      [C.tank - .2, g => {                                             // 剖开看：水箱、棉绳
        const wet = smooth(C.rope + .5, C.how + 1.2, t); at(g, -40, 262, 1.55, g => pot(g, { cut: smooth(C.tank - .1, C.tank + .3, t), water: .9 - wet * .25, rope: smooth(C.rope - .35, C.rope + .25, t), soil: 1, wet, rise: t > C.rope + .2, plant: pothos(0) }));
        lab(g, '小水箱', 95, 212, 190, 212, C.tank + .5, '#1F7FC0'); lab(g, wet > .85 ? '土湿了' : '土干了', -165, 40, -232, 40, C.dry, wet > .85 ? '#5A3318' : '#9A6430'); lab(g, '棉绳吸水', -28, 112, 190, 60, C.rope, '#D24A2E'); }],
      [C.s - .15, g => {                                               // 三步
        const X = [-268, 0, 268], a = [C.s1, C.s2, C.s3], L = ['穿好棉绳', '种上土', '加满水'];
        X.forEach((x, i) => { const on = t >= a[i] - .1, k = pop(C.s + i * .12); at(g, x, 0, k, g => { g.fillStyle = on ? '#FFE3BE' : '#F5ECDC'; rr(g, -126, -262, 252, 524, 26); g.fill(); g.fillStyle = on ? '#D24A2E' : '#C9BBA6'; g.beginPath(); g.arc(0, -214, 34, 0, TAU); g.fill(); txt(g, String(i + 1), 0, -211, 46, '#fff'); txt(g, L[i], 0, 212, 50, on ? INK : '#B3A590'); });
          at(g, x, 150, k * .8, g => { g.globalAlpha *= on ? 1 : .35; pot(g, i === 0 ? { rope: smooth(a[0], a[0] + .6, t) } : i === 1 ? { rope: 1, soil: smooth(a[1], a[1] + .55, t), plant: pothos(0) } : { rope: 1, soil: 1, plant: pothos(0), water: smooth(a[2], C.fl + .3, t), float: 1, fl: smooth(C.fl - .5, C.full, t) }); }); });
        if (t > C.fl) { const p = pop(C.fl); g.save(); g.translate(268 + 80, -88); g.strokeStyle = '#1F7FC0'; g.lineWidth = 8; g.beginPath(); g.arc(0, 0, 34 * p + 5 * Math.sin(t * 9), 0, TAU); g.stroke(); g.restore(); at(g, 222, 120, pop(C.full), g => txt(g, '满', 0, 0, 42, '#fff')); } }],
      [C.wait - .05, g => {                                            // 仙人掌怕湿
        const wet = Math.max(.25, smooth(C.inn - .1, C.rot, t)), rot = smooth(C.rot, C.rot + .7, t);
        at(g, -190, 245, 1.45, g => pot(g, { cut: 1, water: .8, rope: 1, soil: 1, wet, rise: true, plant: cactusP(rot), roots: g => { g.strokeStyle = rot > .5 ? '#2E1A10' : '#F3E3C2'; g.lineCap = 'round'; for (const [a, b, c] of [[-60, -110, 9], [-28, -92, 9], [30, -94, 9], [64, -112, 9]]) { g.lineWidth = c; g.beginPath(); g.moveTo(a * .15, -186); g.quadraticCurveTo(a * .4, -140, a, b + rot * 8); g.stroke(); } } }));
        at(g, 190, -205, pop(C.cac), g => txt(g, '仙人掌、多肉', 0, 0, 62, '#1F7A5C')); at(g, 190, -95, pop(C.thr), g => txt(g, '要干透再浇', 0, 0, 62));
        at(g, 190, 45, pop(C.rot), g => { txt(g, '一直湿', 0, 0, 58, '#1F7FC0'); txt(g, '→ 烂根', 0, 76, 78, '#D93A3A'); });
        const st = eOutBack(inv(C.no - .1, C.no + .15, t)); if (st > 0) { g.save(); g.translate(190, 225); g.rotate(-.06); g.scale(lerp(2, 1, st), lerp(2, 1, st)); g.globalAlpha *= clamp(st); g.strokeStyle = '#D93A3A'; g.lineWidth = 9; rr(g, -190, -50, 380, 100, 18); g.fillStyle = '#FFF0EA'; g.fill(); g.stroke(); txt(g, '怕涝，别用', 0, 3, 64, '#D93A3A'); g.restore(); } }],
      [C.also - .15, g => {                                            // 一箱水能管几天：一格一天
        const nd = lerp(12, 8, smooth(C.hot + .1, C.hot + .7, t)), fill = smooth(C.days - .1, C.days + .8, t) * nd, cw = 78, mon = t > C.mon;
        for (let i = 0; i < 30; i++) { const x = -351 + (i % 10) * cw, y = -78 + Math.floor(i / 10) * 92, on = i < fill, out = i >= 10 && !mon, k = out ? (i < 15 ? 1 : 0) : i < 10 ? pop(C.also + i * .03, .25) : i < 15 ? 1 : pop(C.mon + (i - 15) * .03, .25); at(g, x, y, i < 15 && i >= 10 ? pop(C.also + i * .03, .25) : k, g => { g.fillStyle = on ? '#3E9FDB' : t > C.thirst ? '#E9B77C' : '#F0E4CF'; rr(g, -34, -40, 68, 80, 12); g.fill(); if (on) drop(g, 0, 6, 15, '#fff'); else txt(g, String(i + 1), 0, 2, 32, t > C.thirst ? '#8A4B17' : '#B3A590', 700); }); }
        const hot = pop(C.hot); at(g, -350, -215, pop(C.also + .1), g => txt(g, '一箱水，管十来天', 0, 0, 62, '#1F7FC0', 900, 'left'));
        at(g, 330, -212, hot, g => { g.fillStyle = '#F2A21B'; g.save(); g.rotate(t * .6); for (let i = 0; i < 10; i++) { g.rotate(TAU / 10); rr(g, -6, -66, 12, 24, 6); g.fill(); } g.restore(); g.beginPath(); g.arc(0, 0, 36, 0, TAU); g.fill(); });
        at(g, -350, 220, hot * (1 - inv(C.mon - .1, C.mon, t)), g => txt(g, '天热，更短', 0, 0, 62, '#D97A00', 900, 'left'));
        at(g, -350, 220, pop(C.mon), g => txt(g, t > C.thirst ? '出门一个月：照样渴' : '出门一个月？', 0, 0, 62, '#C2365B', 900, 'left')); }],
      [C.rem - .1, g => {                                              // 适合谁、不适合谁
        [[-202, 1, C.good, '爱喝水的，用它', ['绿萝', '薄荷'], '#E3F3DC', '#1F7A5C'], [202, 0, C.bad, '怕水的，别碰', ['仙人掌', '多肉'], '#FBE0DA', '#C2302F']].forEach(([x, ok, a, h, L, bg, c], j) => { at(g, x, 0, pop(C.rem + j * .12), g => { const on = t > a - .05; g.globalAlpha *= on ? 1 : .55; g.fillStyle = bg; rr(g, -190, -270, 380, 540, 30); g.fill(); txt(g, h, 0, -205, 50, c); g.save(); g.translate(0, 140); g.scale(.8, .8); if (ok) pot(g, { cut: 1, water: .8, rope: 1, soil: 1, wet: .9, rise: true, plant: pothos(0) }); else { g.fillStyle = '#C9764F'; g.beginPath(); g.moveTo(-78, -190); g.lineTo(78, -190); g.lineTo(58, 0); g.lineTo(-58, 0); g.fill(); g.fillStyle = '#DB8A62'; rr(g, -88, -204, 176, 34, 8); g.fill(); cactusP(0)(g); } g.restore(); txt(g, L.join('、'), 0, 215, 54, INK); }); at(g, x + 140, 80, pop(a + .3), g => mark(g, ok, 0, 0, 46)); }); }],
      [C.hum + 1.3, g => {                                              // 落版
        at(g, -215, 225, pop(C.hum + 1.5, .5) * 1.12, g => pot(g, { cut: 0, soil: 1, plant: pothos(0), float: 1, fl: 1 })); at(g, 180, -85, pop(C.hum + 1.6), g => txt(g, '慢慢喝', 0, 0, 118, '#D24A2E')); at(g, 180, 45, pop(C.hum + 1.8), g => txt(g, '爱喝水的，', 0, 0, 64)); at(g, 180, 130, pop(C.hum + 1.95), g => txt(g, '才用它', 0, 0, 64)); }]
    ];
    // 画板：木夹板上夹着纸，换页时旧的一张往上掀走
    { const bw = LAND ? 880 : 960, bh = LAND ? 690 : 720, bx = LAND ? 1450 : W / 2, by = LAND ? 425 : 440, k = LAND ? 1.02 : 1.12, i = PAGES.reduce((r, p, j) => t >= p[0] ? j : r, 0), u = i ? inv(PAGES[i][0], PAGES[i][0] + .34, t) : 1;
      ctx.save(); ctx.translate(bx, by);
      if (LAND) { ctx.strokeStyle = '#8A5637'; ctx.lineWidth = 26; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(-250, bh / 2 - 20); ctx.lineTo(-300, sill - by + 4); ctx.moveTo(250, bh / 2 - 20); ctx.lineTo(300, sill - by + 4); ctx.stroke(); }
      ctx.shadowColor = 'rgba(90,40,20,.35)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = 18; ctx.fillStyle = '#A5683F'; rr(ctx, -bw / 2, -bh / 2, bw, bh, 26); ctx.fill(); ctx.shadowColor = 'transparent';
      const page = j => { ctx.fillStyle = '#FFF9EC'; rr(ctx, -bw / 2 + 20, -bh / 2 + 20, bw - 40, bh - 40, 14); ctx.fill(); ctx.save(); ctx.clip(); ctx.scale(k, k); PAGES[j][1](ctx); ctx.restore(); };
      page(i); if (u < 1) { const e = eInCubic(u); ctx.save(); ctx.translate(0, -bh / 2 + 20); ctx.transform(1, 0, e * .12, 1 - e, 0, 0); ctx.translate(0, bh / 2 - 20); page(i - 1); ctx.fillStyle = `rgba(90,50,30,${.3 * e})`; ctx.fillRect(-bw / 2 + 20, -bh / 2 + 20, bw - 40, bh - 40); ctx.restore(); }
      ctx.fillStyle = '#51507A'; rr(ctx, -70, -bh / 2 - 12, 140, 46, 12); ctx.fill(); ctx.fillStyle = '#7A79AC'; ctx.beginPath(); ctx.arc(0, -bh / 2 + 6, 9, 0, TAU); ctx.fill(); ctx.restore(); }

    // ================= 三个角色 =================
    const board = LAND ? [1300, 420] : [W / 2, 500], idxT = who || (next && next[1] - t < .25 ? next[0] : null);
    const lookAt = (k, hx, hy) => { let T = board; if (idxT && idxT !== k) T = [P[idxT][0], P[idxT][1] - 300]; if (idxT === k) { const o = Math.floor(t / 1.3) % 2; T = o ? [P[k === 'gui' ? 'dou' : 'gui'][0], P.gui[1] - 280] : (cam[2] > 1.3 ? [hx, hy] : board); } const dx = T[0] - hx, dy = T[1] - hy, d = Math.hypot(dx, dy) || 1, m = Math.min(1, d / 120); return [dx / d * m, dy / d * m]; };
    const eye = (g, x, y, r, look, open, o = {}) => { g.save(); g.translate(x, y); g.beginPath(); g.ellipse(0, 0, r, Math.max(r * 1.08 * open, 2.5), 0, 0, TAU); g.fillStyle = open < .12 ? INK : '#fff'; g.fill(); if (open >= .12) { g.clip(); g.fillStyle = INK; g.beginPath(); g.arc(look[0] * r * .4, look[1] * r * .36, r * (o.p || .58), 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(look[0] * r * .4 - r * .18, look[1] * r * .36 - r * .24, r * .17, 0, TAU); g.fill(); if (o.lid) { g.fillStyle = o.lidc; g.fillRect(-r * 1.2, -r * 1.3, r * 2.4, r * 1.3 * o.lid * 1.35); } } g.restore(); };
    const lips = (g, x, y, w, m, rest, c = '#5A1F33') => { const [op, wd] = m; g.save(); g.translate(x, y); if (op < .07) { g.strokeStyle = INK; g.lineWidth = w * .13; g.lineCap = 'round'; g.beginPath(); g.moveTo(-w * .42, -rest * w * .12); g.quadraticCurveTo(0, rest * w * .34, w * .42, -rest * w * .12); g.stroke(); } else { const hw = w * lerp(.30, .52, wd) * (.8 + .2 * op), hh = w * (.12 + .46 * op); g.beginPath(); g.moveTo(-hw, 0); g.bezierCurveTo(-hw * .7, -hh * .45, hw * .7, -hh * .45, hw, 0); g.bezierCurveTo(hw * .9, hh * 1.25, -hw * .9, hh * 1.25, -hw, 0); g.fillStyle = c; g.fill(); g.clip(); g.fillStyle = '#F07C86'; g.beginPath(); g.ellipse(0, hh * .95, hw * .62, hh * .42, 0, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.fillRect(-hw * .62, -hh * .5, hw * 1.24, hh * .34); } g.restore(); };
    const shadow = (x, w) => { ctx.fillStyle = 'rgba(110,50,30,.28)'; ctx.beginPath(); ctx.ellipse(x + 18, sill + 10, w, 14, 0, 0, TAU); ctx.fill(); };
    const cup = (g, w0, w1, h, c, hi, rim) => { g.beginPath(); g.moveTo(-w0, -h); g.lineTo(w0, -h); g.lineTo(w1, -12); g.quadraticCurveTo(w1 - 3, 4, w1 - 18, 4); g.lineTo(-w1 + 18, 4); g.quadraticCurveTo(-w1 + 3, 4, -w1, -12); g.closePath(); g.fillStyle = c; g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(255,255,255,.2)'; g.fillRect(-w0, -h, w0 * .42, h + 5); g.fillStyle = 'rgba(40,10,20,.13)'; g.fillRect(w0 * .45, -h, w0, h + 5); g.restore(); g.fillStyle = hi; rr(g, -w0 - rim, -h - 14, (w0 + rim) * 2, 30, 12); g.fill(); };
    const arm = (g, x0, y0, x1, y1, bend, c, w) => { const mx = (x0 + x1) / 2 + (y1 - y0) * bend, my = (y0 + y1) / 2 - (x1 - x0) * bend; g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, y0); g.quadraticCurveTo(mx, my, x1, y1); g.stroke(); return Math.atan2(y1 - my, x1 - mx); };
    const place = (k, sc, fn) => { ctx.save(); ctx.translate(...P[k]); ctx.scale(sc, sc); fn(ctx); ctx.restore(); };

    // 小豆：圆脑袋的小豆芽，两片叶子当耳朵，一激动就蹦
    { const m = mouth('dou'), on = who === 'dou', hop = on ? Math.abs(Math.sin(t * 7.5)) * 20 * clamp(m[0] * 2 + .25) : 0, shock = Math.max(0, 1 - Math.abs(t - C.ah - .35) / .6), joy = t > C.rem ? 1 : 0, sway = Math.sin(t * 2.1) * 8, flap = Math.sin(t * (on ? 15 : 3)) * (on ? .22 : .06) + shock * .5;
      shadow(P.dou[0], 78 * SC); place('dou', SC * 1.12, g => { g.translate(0, -hop); const sq = 1 + (on ? Math.sin(t * 15) * .02 : 0);
        const hx = sway, hy = -238 - m[0] * 7 - shock * 22; g.strokeStyle = '#8CBF45'; g.lineWidth = 24; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, -80); g.quadraticCurveTo(-14, -130, hx * .8, hy + 60); g.stroke();
        const up = on ? .5 + .5 * Math.sin(t * 6) : .15 + joy * .4, la = [-62 - up * 14, -120 - up * 62 - shock * 40], ra = [62 + up * 14, -120 - (on ? .5 + .5 * Math.sin(t * 6 + 1.4) : up) * 62 - shock * 40];
        let a = arm(g, -6, -118, ...la, -.2, '#8CBF45', 12); leaf(g, la[0] + 6, la[1] + 4, a, 42, 20, '#A6D255', '#7DB03A'); a = arm(g, 6, -118, ...ra, .2, '#8CBF45', 12); leaf(g, ra[0] - 6, ra[1] + 4, a, 42, 20, '#A6D255', '#7DB03A');
        cup(g, 66, 52, 84, '#F2B73B', '#FFD066', 7);
        g.translate(hx, hy); g.rotate(sway * .006); g.scale(1 / sq, sq); leaf(g, -10, -66, -2.35 - flap, 98, 38, '#8CCB4C', '#63A834'); leaf(g, 10, -66, -.79 + flap, 98, 38, '#9BD85A', '#63A834');
        const gr = g.createRadialGradient(-26, -34, 10, 0, 0, 92); gr.addColorStop(0, '#E9F6A6'); gr.addColorStop(1, '#B4DB5C'); g.fillStyle = gr; g.beginPath(); g.ellipse(0, 0, 86, 80, 0, 0, TAU); g.fill();
        const L = lookAt('dou', P.dou[0] + hx, P.dou[1] + hy), b = blink(1) * (joy && !on ? .9 : 1); eye(g, -33, -8, 25 + shock * 6, L, b, { p: .62 - shock * .2 }); eye(g, 33, -8, 25 + shock * 6, L, b, { p: .62 - shock * .2 });
        g.strokeStyle = INK; g.lineWidth = 6; g.lineCap = 'round'; const br = on ? -8 : 0; g.beginPath(); g.moveTo(-48, -46 + br - shock * 8); g.lineTo(-24, -52 + br - shock * 10); g.moveTo(48, -46 + br - shock * 8); g.lineTo(24, -52 + br - shock * 10); g.stroke();
        g.fillStyle = 'rgba(244,130,110,.45)'; for (const q of [-58, 58]) { g.beginPath(); g.ellipse(q, 24, 15, 10, 0, 0, TAU); g.fill(); } lips(g, 0, 30, 54, m, 1); }); }

    // 龟叔：高高的龟背竹，戴圆眼镜，拿小棍指着画板，说话慢
    { const m = mouth('gui'), on = who === 'gui', sway = Math.sin(t * 1.1) * .025 + (on ? Math.sin(t * 3.2) * .018 : 0), nod = on ? m[0] * 6 : 0, ok = smooth(C.right - .1, C.right + .2, t) * (1 - smooth(C.right + .9, C.right + 1.2, t)) * Math.sin((t - C.right) * 11) * 10;
      shadow(P.gui[0], 112 * SC); place('gui', SC * (LAND ? 1 : .98), g => { g.save(); g.translate(0, -100); g.rotate(sway);
        g.strokeStyle = '#2F7D54'; g.lineWidth = 24; g.lineCap = 'round'; g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(-24, -110, 0, -210); g.stroke(); leaf(g, -8, -36, Math.PI + .5, 100, 34, '#3E9A68', '#2B7550');
        // 拿小棍的手：说话时指画板，不说时垂着
        const pt = on ? 1 : 0, e = pt ? eOutCubic(inv(turn[1], turn[1] + .3, t)) : 0, hx = lerp(92, 128, e), hy = lerp(-18, -118 + Math.sin(t * 5) * 10, e), a = arm(g, 0, -70, hx, hy, .18, '#2F7D54', 14), sa = lerp(1.1, -1.15, e) + (on ? Math.sin(t * 5) * .06 : 0);
        g.strokeStyle = '#8A5637'; g.lineWidth = 9; g.beginPath(); g.moveTo(hx - Math.cos(sa) * 26, hy - Math.sin(sa) * 26); g.lineTo(hx + Math.cos(sa) * 125, hy + Math.sin(sa) * 125); g.stroke(); g.fillStyle = '#F26B4E'; g.beginPath(); g.arc(hx + Math.cos(sa) * 125, hy + Math.sin(sa) * 125, 11, 0, TAU); g.fill(); leaf(g, hx - 16, hy + 6, a, 44, 20, '#58B07C', '#2B7550');
        // 大叶子脸
        g.translate(0, -318 + nod + ok); g.beginPath(); const N = 220; for (let i = 0; i <= N; i++) { const q = i / N * TAU, sx = Math.sin(q), cy = -Math.cos(q), side = Math.abs(sx), lob = Math.abs(((q > Math.PI ? TAU - q : q) - .62) * 1.72 % 1 - .5) * 2, cutd = (side > .5 && lob < .2) ? (.2 - lob) / .2 * .26 : 0, dip = Math.exp(-Math.pow((q > Math.PI ? TAU - q : q) / .22, 2)) * .2, tip = Math.exp(-(((q - Math.PI) / .2) ** 2)) * .1, r = 1 - cutd - dip + tip; g.lineTo(sx * 146 * r, cy * 152 * r); } g.closePath(); const gr = g.createLinearGradient(-120, -140, 120, 150); gr.addColorStop(0, '#4DB37F'); gr.addColorStop(1, '#23714E'); g.fillStyle = gr; g.fill();
        g.strokeStyle = 'rgba(210,245,215,.35)'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, -112); g.lineTo(0, -66); for (const q of [-1, 1]) { g.moveTo(q * 60, -86); g.lineTo(q * 92, -104); g.moveTo(q * 88, 62); g.lineTo(q * 112, 70); } g.stroke();
        const L = lookAt('gui', P.gui[0], P.gui[1] - 418), b = blink(2); for (const q of [-46, 46]) { g.fillStyle = 'rgba(255,255,255,.9)'; g.beginPath(); g.arc(q, -8, 38, 0, TAU); g.fill(); eye(g, q, -6, 23, L, b * .92, { p: .6 }); g.strokeStyle = '#3B2B22'; g.lineWidth = 8; g.beginPath(); g.arc(q, -8, 39, 0, TAU); g.stroke(); } g.beginPath(); g.moveTo(-9, -12); g.quadraticCurveTo(0, -20, 9, -12); g.stroke();
        g.strokeStyle = '#E8F4DF'; g.lineWidth = 13; g.lineCap = 'round'; const br = on ? Math.sin(t * 3) * 4 : 0; g.beginPath(); g.moveTo(-70, -58 + br); g.lineTo(-30, -66 + br); g.moveTo(70, -58 - br); g.lineTo(30, -66 - br); g.stroke(); lips(g, 0, 58, 62, m, 1); g.restore();
        cup(g, 100, 78, 108, '#3C5FA8', '#5B7FCB', 9); g.fillStyle = '#F6E9C8'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(-64 + i * 32, -52, 8, 0, TAU); g.fill(); } }); }

    // 刺头：抱着胳膊的仙人掌，半睁眼、压眉毛，一急刺就炸开
    { const m = mouth('ci'), on = who === 'ci', bur = Math.max(0, 1 - inv(C.wait + .5, C.wait + 1.6, t)) * smooth(C.wait - .12, C.wait, t), sh = bur * Math.sin(t * 70) * 4, soft = smooth(C.hum + .6, C.hum + 1.1, t), lean = on ? Math.sin(t * 4.5) * .03 : Math.sin(t * 1.4) * .012;
      shadow(P.ci[0], 118 * SC); place('ci', SC * (LAND ? 1 : .98), g => { g.save(); g.translate(sh, -96); g.rotate(lean); const bh = 262, bw = 98, sp = 1 + bur * 1.5 + (on ? m[0] * .35 : 0);
        const G0 = '#2F8F8A', G1 = '#1E6B70';
        const spine = (x, y, a, l = 17) => { g.save(); g.translate(x, y); g.lineCap = 'round'; for (const [c, lw] of [['#1B5A60', 8.5], ['#FFF3D0', 4]]) for (const d of [-.5, 0, .5]) { g.strokeStyle = c; g.lineWidth = lw; g.beginPath(); g.moveTo(0, 0); g.lineTo(Math.cos(a + d) * l * sp, Math.sin(a + d) * l * sp); g.stroke(); } g.restore(); };
        for (let i = 0; i < 7; i++) { const y = -bh + 74 + i * 30; spine(-bw + 2, y, Math.PI - .1); spine(bw - 2, y, .1); } for (let i = 0; i < 7; i++) { const q = -Math.PI + (i + .5) / 7 * Math.PI; if (Math.abs(q + 1.57) > .3) spine(Math.cos(q) * bw * .97, -bh + bw + Math.sin(q) * bw * .97, q); }
        const gr = g.createLinearGradient(-bw, 0, bw, 0); gr.addColorStop(0, '#45AFA4'); gr.addColorStop(.5, G0); gr.addColorStop(1, G1); g.fillStyle = gr; rr(g, -bw, -bh, bw * 2, bh + 40, bw); g.fill(); g.strokeStyle = 'rgba(12,60,66,.3)'; g.lineWidth = 6; for (const q of [-.62, .62]) { g.beginPath(); g.moveTo(bw * q * .55, -bh + 14); g.quadraticCurveTo(bw * q * 1.25, -bh + 110, bw * q * 1.1, 0); g.stroke(); }
        g.save(); g.translate(8, -bh + 4); g.rotate(Math.sin(t * 2) * .06); for (let i = 0; i < 6; i++) { g.rotate(TAU / 6); g.fillStyle = i % 2 ? '#FF7BA2' : '#F4567F'; g.beginPath(); g.ellipse(0, -22, 14, 23, 0, 0, TAU); g.fill(); } g.fillStyle = '#FFD45E'; g.beginPath(); g.arc(0, 0, 13, 0, TAU); g.fill(); g.restore();
        const L = lookAt('ci', P.ci[0], P.ci[1] - 260), b = blink(3), lid = lerp(.52, .1, bur); eye(g, -38, -168, 27, L, b, { lid, lidc: '#2A8580', p: .5 }); eye(g, 38, -168, 27, L, b, { lid, lidc: '#267A78', p: .5 });
        g.strokeStyle = '#123F49'; g.lineWidth = 13; g.lineCap = 'round'; const br = on ? 4 + m[0] * 6 : 2, s1 = 1 - soft * .7; g.beginPath(); g.moveTo(-68, -208 - 2 * s1); g.lineTo(-20, -198 + br * s1 + 4 * s1); g.moveTo(68, -208 - 2 * s1); g.lineTo(20, -198 + br * s1 + 4 * s1); g.stroke();
        if (soft > 0) { g.fillStyle = `rgba(255,120,140,${.6 * soft})`; for (const q of [-64, 64]) { g.beginPath(); g.ellipse(q, -132, 17, 10, 0, 0, TAU); g.fill(); } } lips(g, 0, -118, 60, m, lerp(-1, .7, soft));
        // 胳膊：平时抱在胸前，说话时伸出一只来指点
        const pt = on && t < C.hum - .2 ? eOutCubic(inv(turn[1], turn[1] + .25, t)) * (1 - inv(turn[2] - .15, turn[2] + .1, t)) : 0, A2 = (pts) => { g.lineJoin = 'round'; g.lineCap = 'round'; for (const [c, w] of [[G1, 42], ['#3BA098', 33]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); pts.forEach(p => g.lineTo(...p)); g.stroke(); } };
        const jab = Math.sin(t * 9) * 9 * pt; A2([[bw - 6, -72], [lerp(118, 96, pt), lerp(-44, -40, pt)], [lerp(-26, 30, pt), lerp(-42, -46, pt)]]);
        A2([[-bw + 6, -72], [lerp(-118, -152, pt), lerp(-34, -86, pt)], [lerp(34, -150, pt), lerp(-60, -168, pt) + jab]]);
        for (const [x, y] of [[-60, -44], [6, -50], [62, -44]]) if (pt < .3) spine(x, y, -1.57, 10); g.restore();
        cup(g, 104, 80, 104, '#CF7447', '#E48C5D', 10); g.strokeStyle = '#8E4425'; g.lineWidth = 5; g.beginPath(); g.moveTo(46, -88); g.lineTo(34, -62); g.lineTo(48, -46); g.lineTo(38, -26); g.stroke(); }); }

    // 冒出来的问号、叹号
    const emo = (k, str, a, b, col, dx, dy) => { const p = pop(a, .3) * (1 - inv(b - .15, b, t)); if (p <= 0) return; ctx.save(); ctx.translate(P[k][0] + dx * SC, P[k][1] + dy * SC); ctx.rotate(Math.sin(t * 9) * .09); ctx.scale(p, p); ctx.lineJoin = 'round'; ctx.font = `900 120px ${F}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.strokeStyle = '#FFF9EC'; ctx.lineWidth = 22; ctx.strokeText(str, 0, 0); ctx.fillStyle = col; ctx.fillText(str, 0, 0); ctx.restore(); };
    emo('dou', '！', .75, C.who - .1, '#E0532F', 138, -350); emo('dou', '？', C.self + .9, C.tank - .25, '#E39A00', 118, -400); emo('dou', '？', C.how + .3, C.s - .1, '#E39A00', 118, -400); emo('ci', '！', C.wait, C.cant, '#C2365B', LAND ? 168 : -168, -330); emo('dou', '？', C.ah + .3, C.cac - .2, '#E0532F', 138, -350);
    ctx.restore();

    // 字幕：前面带说话人的名牌，颜色跟人走
    { const c = cueAt(A, t); if (c) { const k = who || 'gui', z = LAND ? 52 : 60, y = LAND ? H - 78 : H - 210; ctx.font = `900 ${z}px ${F}`; const tw = ctx.measureText(c.text).width; ctx.font = `900 ${z * .72}px ${F}`; const nw = ctx.measureText(NAME[k]).width + 44, x = W / 2 - (tw + nw + 70) / 2; ctx.fillStyle = 'rgba(44,32,50,.88)'; rr(ctx, x, y - z * .82, tw + nw + 70, z * 1.64, 22); ctx.fill(); ctx.fillStyle = COL[k]; rr(ctx, x + 16, y - z * .56, nw, z * 1.12, 14); ctx.fill(); txt(ctx, NAME[k], x + 16 + nw / 2, y + 2, z * .72, '#fff'); txt(ctx, c.text, x + nw + 38, y + 2, z, '#FFF9EC', 900, 'left'); } }
  }
});
