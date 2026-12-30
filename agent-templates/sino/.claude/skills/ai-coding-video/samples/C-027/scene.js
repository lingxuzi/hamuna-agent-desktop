// 三个分镜：纸片按拍拍成一版报头 → 整页从中间撕开，底下是头上长花的网点人像 → 新纸一条条盖上来，
// 拼成会动的旅行立体景：纸火车开过撕纸山，最后盖上邮戳。
// C-027 拼贴：牛皮纸底上，色块、网点照片、号外剪报、一格一字的大字、贴纸按节拍一张张“拍”上来，
// 边缘用随机锯齿做撕纸，落下瞬间整版震一下，最后补一道荧光笔和手绘箭头。由 opus40 的同名场景改写，横屏重新构图。
function tornRect(ctx, w, h, seed, jag = 10) {
  const R = mulberry32(seed); ctx.beginPath();
  for (let x = -w / 2; x <= w / 2; x += 14) ctx.lineTo(x, -h / 2 + (R() - .5) * jag);
  for (let y = -h / 2; y <= h / 2; y += 14) ctx.lineTo(w / 2 + (R() - .5) * jag, y);
  for (let x = w / 2; x >= -w / 2; x -= 14) ctx.lineTo(x, h / 2 + (R() - .5) * jag);
  for (let y = h / 2; y >= -h / 2; y -= 14) ctx.lineTo(-w / 2 + (R() - .5) * jag, y);
  ctx.closePath();
}
scene({
  id: 'C-027', name: '拼贴', dur: 9.75, still: 2.4,
  fonts: ["900 40px 'Noto Serif SC'", "900 40px 'Noto Sans SC'"],
  text: '号外拼贴的力量今日头条脑洞开花去远方单程车票座',
  init() {
    const ph = mk(420, 320), g = ph.getContext('2d');
    for (let y = 0; y < 320; y += 8) for (let x = 0; x < 420; x += 8) { const v = clamp(1 - (y / 320) * .8 + (fbm(x * .01, y * .01, 3) - .5) * 1.2 - (y > 180 + Math.sin(x * .02) * 40 ? .5 : 0)); g.fillStyle = '#1a1a1a'; g.beginPath(); g.arc(x + 4, y + 4, (1 - v) * 4.6, 0, TAU); g.fill(); }
    return { ...collageInit(), ph, kraft: makePaper('#C9B28A', { seed: 291, blot: 14, grain: 20, fiber: 1.3 }) };
  },
  draw(ctx, t, s) {
    const tt = stepT(t, 12);
    if (t < Q1) { this.front(ctx, t, s); return; }
    if (t < Q2) {
      bloom(ctx, tt - Q1, s);
      const u = eInCubic(inv(Q1, Q1 + .5, t));                            // 上一页从中间撕开
      if (u < 1) for (const d of [-1, 1]) {
        const edge = (o) => { const R = mulberry32(88); ctx.beginPath(); ctx.moveTo(d < 0 ? -80 : W + 80, -80); for (let y = -80; y <= H + 80; y += 22) ctx.lineTo(W / 2 + Math.sin(y * .004) * W * .07 + (R() - .5) * 34 + d * -o, y); ctx.lineTo(d < 0 ? -80 : W + 80, H + 80); ctx.closePath(); };
        ctx.save(); ctx.translate(W / 2 + d * W * .7 * u, H * (1 + .06 * u)); ctx.rotate(d * .3 * u); ctx.translate(-W / 2, -H); ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 40; ctx.fillStyle = '#F6F1E4'; edge(16); ctx.fill(); ctx.restore(); edge(0); ctx.save(); ctx.clip(); this.front(ctx, Q1 - .01, s); ctx.restore(); ctx.restore();
      }
      return;
    }
    if (t < Q2 + .5) bloom(ctx, Q2 - Q1, s);
    const n = 5; if (t >= Q2 + n * .08 + .05) trip(ctx, tt - Q2, s);        // 五条纸依次盖上
    else for (let i = 0; i < n; i++) { const a = inv(Q2 + i * .08 - .04, Q2 + i * .08 + .05, t); if (a <= 0) continue; const V = !LAND, sz = (V ? H : W) / n; ctx.save(); const off = (1 - a) * (i % 2 ? 1 : -1) * (V ? W : H); V ? ctx.translate(off, 0) : ctx.translate(0, off); const R = mulberry32(50 + i); ctx.beginPath(); const L = V ? W : H, A = i * sz, B = (i + 1) * sz; const pt = (u, v) => V ? ctx.lineTo(u, v) : ctx.lineTo(v, u); for (let u = -40; u <= L + 40; u += 26) pt(u, A - 12 + (R() - .5) * 18); for (let u = L + 40; u >= -40; u -= 26) pt(u, B + 12 + (R() - .5) * 18); ctx.closePath(); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 24; ctx.fillStyle = '#F6F1E4'; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.clip(); trip(ctx, 0, s); ctx.restore(); }
  },
  front(ctx, t, s) {
    ctx.drawImage(s.kraft, 0, 0, W, H);
    const k = Math.floor(t / BEAT), lt = t % BEAT, shake = lt < .08 ? (1 - lt / .08) * 10 : 0;
    ctx.save(); ctx.translate((hash1(k) - .5) * shake, (hash1(k + 5) - .5) * shake);
    // 构图：竖屏沿用原版（上下叠）；横屏照片在左、号外在右、黄底居中，大字一行放在下面，标题条在最上
    const P = LAND ? { yel: [960, 520], ph: [600, 400], nw: [1330, 560], row: [960, 930], star: [1530, 250], hl: [1330, 425], sc: [100, -260], ban: [960, 115] }
                   : { yel: [540, 980], ph: [330, 640], nw: [745, 1100], row: [540, 1590], star: [860, 560], hl: [745, 965], sc: [0, 220], ban: [540, 270] };
    const slam = (i, x, y, rot, fn) => { if (k < i) return; const a = i === k ? eOutCubic(lt / .12) : 1; ctx.save(); ctx.translate(x, y); ctx.rotate(rot + (1 - a) * .2); const sc = lerp(1.5, 1, a); ctx.scale(sc, sc); ctx.globalAlpha = clamp(a * 2); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 8; fn(); ctx.restore(); };
    const tape = (x, y, r) => { ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.shadowBlur = 0; ctx.fillStyle = 'rgba(240,230,190,.75)'; tornRect(ctx, 140, 40, 7, 6); ctx.fill(); ctx.restore(); };
    slam(0, ...P.yel, -.07, () => { ctx.fillStyle = '#F7D23E'; LAND ? tornRect(ctx, 860, 740, 1, 18) : tornRect(ctx, 940, 1180, 1, 18); ctx.fill(); });
    slam(1, ...P.ph, .06, () => { ctx.fillStyle = '#F2EFE6'; ctx.fillRect(-230, -180, 460, 360); ctx.shadowColor = 'transparent'; ctx.drawImage(s.ph, -210, -160); tape(-200, -175, -.6); tape(200, 170, -.6); });
    slam(2, ...P.nw, -.05, () => {
      ctx.fillStyle = '#EDEAE0'; tornRect(ctx, 400, 460, 3, 8); ctx.fill(); ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#111'; ctx.font = "900 70px 'Noto Serif SC'"; ctx.textAlign = 'center'; ctx.fillText('号外', 0, -140); ctx.fillRect(-170, -120, 340, 6);
      for (let r = 0; r < 12; r++) { ctx.fillStyle = '#777'; ctx.fillRect(-170, -90 + r * 26, r % 4 === 3 ? 180 : 340, 10); }
    });
    slam(3, ...P.row, .02, () => {
      const ch = ['拼', '贴', '的', '力', '量'], cols = ['#111', '#E8412C', '#fff', '#2B59C3', '#111'], bg = ['#fff', '#111', '#E8412C', '#F7D23E', '#FF5FA2'];
      ch.forEach((c, i) => { ctx.save(); ctx.translate(-340 + i * 170, Math.sin(i * 2) * 20); ctx.rotate((hash1(i * 3) - .5) * .4); ctx.fillStyle = bg[i]; ctx.fillRect(-72, -80, 144, 160); ctx.fillStyle = cols[i]; ctx.font = `900 120px '${i % 2 ? 'Noto Serif SC' : 'Noto Sans SC'}'`; ctx.textAlign = 'center'; ctx.shadowColor = 'transparent'; ctx.fillText(c, 0, 44); ctx.restore(); });
    });
    slam(4, ...P.star, 0, () => { ctx.fillStyle = '#E8412C'; ctx.beginPath(); ctx.arc(0, 0, 90, 0, TAU); ctx.fill(); ctx.fillStyle = '#fff'; ctx.beginPath(); for (let i = 0; i < 10; i++) { const a = i / 10 * TAU - Math.PI / 2, r = i % 2 ? 26 : 62; ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.fill(); });
    if (k >= 5) { const p = k === 5 ? eOutCubic(lt / .2) : 1; ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.fillStyle = 'rgba(255,60,160,.75)'; ctx.translate(...P.hl); ctx.rotate(-.05); ctx.fillRect(-190, -36, 380 * p, 60); ctx.restore(); }
    if (k >= 6) { const p = k === 6 ? eOutCubic(lt / .25) : 1; ctx.strokeStyle = '#111'; ctx.lineWidth = 12; ctx.lineCap = 'round'; ctx.lineJoin = 'round'; drawPartial(ctx, [[180, 900], [230, 960], [320, 990], [420, 980], [400, 950], [440, 985], [400, 1020]].map(([x, y]) => [x + P.sc[0], y + P.sc[1]]), p); }
    slam(7, ...P.ban, .03, () => { ctx.fillStyle = '#2B59C3'; tornRect(ctx, 700, 90, 9, 14); ctx.fill(); ctx.fillStyle = '#fff'; ctx.shadowColor = 'transparent'; ctx.font = "900 52px 'Noto Sans SC'"; ctx.textAlign = 'center'; ctx.fillText('今 日 头 条', 0, 18); });
    ctx.restore();
  }
});

const Q1 = 3, Q2 = 6.375;
// 网点化：灰度画布 → 圆网点，alpha 沿用原图
function halftone(src, step, ink, paper) {
  const w = src.width, h = src.height, d = src.getContext('2d').getImageData(0, 0, w, h).data, o = mk(w, h), g = o.getContext('2d');
  g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = paper; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'source-atop'; g.fillStyle = ink;
  const c = Math.cos(.5), s = Math.sin(.5), n = Math.ceil(Math.hypot(w, h) / step);
  for (let j = -n; j < n; j++) for (let i = -n; i < n; i++) { const x = (i * c - j * s) * step, y = (i * s + j * c) * step; if (x < 0 || y < 0 || x >= w || y >= h) continue; const q = ((y | 0) * w + (x | 0)) * 4; if (d[q + 3] < 30) continue; const r = Math.sqrt(1 - d[q] / 255) * step * .74; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); }
  return o;
}
// 给剪下来的图加一圈白边
function cutout(src, bw = 9) { const p = 24, o = mk(src.width + p * 2, src.height + p * 2), g = o.getContext('2d'), m = mk(src.width, src.height), h = m.getContext('2d'); h.drawImage(src, 0, 0); h.globalCompositeOperation = 'source-in'; h.fillStyle = '#F8F4E9'; h.fillRect(0, 0, m.width, m.height); for (let k = 0; k < 28; k++) { const a = k / 28 * TAU, r = bw + hash1(k + 3) * 5; g.drawImage(m, p + Math.cos(a) * r, p + Math.sin(a) * r); } g.drawImage(src, p, p); return o; }
function collageInit() {
  // 半身像：侧光，灰度画好再网点化。发际线以上切掉，留给花
  const c = mk(760, 900), g = c.getContext('2d');
  const sh = (x0, y0, x1, y1, st) => { const q = g.createLinearGradient(x0, y0, x1, y1); st.forEach(([o, v]) => q.addColorStop(o, `rgb(${v},${v},${v})`)); return q; };
  g.fillStyle = sh(60, 0, 720, 0, [[0, 60], [.5, 28], [1, 8]]); g.beginPath(); g.moveTo(30, 900); g.bezierCurveTo(50, 740, 170, 700, 300, 660); g.lineTo(470, 660); g.bezierCurveTo(610, 700, 720, 740, 735, 900); g.fill();       // 衣服
  g.fillStyle = sh(280, 0, 500, 0, [[0, 200], [.55, 130], [1, 45]]); g.beginPath(); g.moveTo(296, 480); g.lineTo(290, 668); g.quadraticCurveTo(380, 760, 480, 668); g.lineTo(474, 480); g.fill();
  g.fillStyle = 'rgba(0,0,0,.45)'; g.beginPath(); g.moveTo(296, 540); g.quadraticCurveTo(390, 660, 474, 560); g.lineTo(474, 480); g.lineTo(296, 480); g.fill();
  g.fillStyle = sh(180, 100, 590, 160, [[0, 250], [.45, 215], [.75, 130], [1, 50]]); g.beginPath(); g.moveTo(186, 170); g.bezierCurveTo(170, 330, 200, 450, 260, 530); g.bezierCurveTo(320, 606, 430, 612, 500, 530); g.bezierCurveTo(566, 450, 594, 330, 578, 170); g.closePath(); g.fill();   // 脸
  g.fillStyle = sh(150, 0, 200, 0, [[0, 210], [1, 120]]); g.beginPath(); g.ellipse(176, 330, 24, 50, .1, 0, TAU); g.fill(); g.fillStyle = 'rgb(50,50,50)'; g.beginPath(); g.ellipse(588, 330, 22, 48, -.1, 0, TAU); g.fill();
  g.filter = 'blur(9px)'; g.fillStyle = 'rgba(0,0,0,.4)'; g.beginPath(); g.moveTo(398, 230); g.lineTo(436, 400); g.lineTo(396, 424); g.lineTo(384, 300); g.fill(); g.beginPath(); g.ellipse(290, 300, 58, 20, 0, 0, TAU); g.ellipse(474, 300, 58, 22, 0, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.6)'; g.beginPath(); g.ellipse(250, 420, 40, 26, -.4, 0, TAU); g.fill(); g.filter = 'none';
  g.strokeStyle = 'rgb(12,12,12)'; g.lineCap = 'round'; g.lineWidth = 15; g.beginPath(); g.moveTo(236, 250); g.quadraticCurveTo(290, 222, 344, 246); g.moveTo(424, 246); g.quadraticCurveTo(480, 222, 532, 252); g.stroke();
  [[290, 306], [476, 306]].forEach(([x, y]) => { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(x - 50, y); g.quadraticCurveTo(x, y - 38, x + 50, y); g.quadraticCurveTo(x, y + 26, x - 50, y); g.fill(); g.fillStyle = '#080808'; g.beginPath(); g.arc(x, y - 4, 19, 0, TAU); g.fill(); g.lineWidth = 9; g.beginPath(); g.moveTo(x - 54, y + 2); g.quadraticCurveTo(x, y - 44, x + 54, y); g.stroke(); });
  g.lineWidth = 7; g.beginPath(); g.moveTo(352, 420); g.quadraticCurveTo(384, 442, 418, 420); g.stroke(); g.fillStyle = 'rgb(35,35,35)'; g.beginPath(); g.moveTo(312, 492); g.quadraticCurveTo(350, 468, 384, 482); g.quadraticCurveTo(420, 468, 456, 492); g.quadraticCurveTo(384, 548, 312, 492); g.fill(); g.strokeStyle = 'rgb(170,170,170)'; g.lineWidth = 5; g.beginPath(); g.moveTo(322, 494); g.quadraticCurveTo(384, 504, 446, 494); g.stroke();
  const bust = cutout(halftone(c, 8.5, '#17130F', '#EFE7D6'));
  // 几朵花：圆瓣、尖瓣、网点瓣
  const flower = (n, r, c1, c2, kind, sd) => { const f = mk(r * 2 + 20, r * 2 + 20), q = f.getContext('2d'), R = mulberry32(sd); q.translate(r + 10, r + 10); for (let L = 0; L < 2; L++) for (let i = 0; i < n; i++) { q.save(); q.rotate((i + L * .5) / n * TAU + (R() - .5) * .12); const l = r * (L ? .7 : 1), w = l * (kind ? .3 : .34); q.fillStyle = L ? c2 : c1; q.beginPath(); q.moveTo(0, 0); kind ? (q.lineTo(-w, -l * .6), q.lineTo(0, -l), q.lineTo(w, -l * .6)) : (q.bezierCurveTo(-w * 1.9, -l * .55, -w, -l, 0, -l), q.bezierCurveTo(w, -l, w * 1.9, -l * .55, 0, 0)); q.fill(); q.strokeStyle = 'rgba(0,0,0,.22)'; q.lineWidth = 3; q.beginPath(); q.moveTo(0, -l * .25); q.lineTo((R() - .5) * 8, -l * .8); q.stroke(); q.restore(); } q.fillStyle = '#17130F'; q.beginPath(); q.arc(0, 0, r * .22, 0, TAU); q.fill(); q.fillStyle = '#F7D23E'; for (let i = 0; i < 16; i++) { const a = R() * TAU, d = Math.sqrt(R()) * r * .18; q.beginPath(); q.arc(Math.cos(a) * d, Math.sin(a) * d, r * .022, 0, TAU); q.fill(); } return cutout(f, 6); };
  const flowers = [flower(8, 190, '#E8412C', '#FF8A5C', 0, 1), flower(11, 160, '#F7D23E', '#FFF0A8', 1, 2), flower(7, 165, '#FF5FA2', '#FFC2DC', 0, 3), flower(9, 140, '#F4EFE2', '#D9CDB2', 1, 4), flower(8, 135, '#2B59C3', '#8FB0F2', 0, 5)];
  // 报纸
  const news = mk(900, 900), nq = news.getContext('2d'); nq.fillStyle = '#E9E2CF'; nq.fillRect(0, 0, 900, 900); const R = mulberry32(66); nq.fillStyle = '#6E675B'; for (let c0 = 0; c0 < 5; c0++) for (let y = 14; y < 890; y += 17) { let x = 14 + c0 * 178; const e = x + (R() < .12 ? 70 : 158); if (y % 289 < 34) { nq.fillStyle = '#26221C'; nq.fillRect(x, y, 158, 12); nq.fillStyle = '#6E675B'; continue; } while (x < e) { const l = 7 + R() * 26; nq.fillRect(x, y, Math.min(l, e - x), 6); x += l + 6; } }
  // 网点山（照片）
  const hill = (w, h, sd, f, ink, pap) => { const k = mk(w, h), q = k.getContext('2d'); q.beginPath(); q.moveTo(0, h); for (let x = 0; x <= w; x += 6) q.lineTo(x, h * (.12 + .7 * Math.abs(fbm(x * f, sd, 4) - .28) * 1.5)); q.lineTo(w, h); q.closePath(); q.save(); q.clip(); const im = q.createLinearGradient(0, 0, 0, h); im.addColorStop(0, '#eee'); im.addColorStop(1, '#444'); q.fillStyle = im; q.fillRect(0, 0, w, h); for (let i = 0; i < 260; i++) { q.fillStyle = `rgba(0,0,0,${R() * .24})`; const x = R() * w, y = R() * h; q.beginPath(); q.moveTo(x, y); q.lineTo(x + 40 + R() * 90, y + 120 + R() * 160); q.lineTo(x - 10, y + 160); q.fill(); } q.restore(); return halftone(k, 8, ink, pap); };
  return { bust, flowers, news, hills: [hill(W + 300, 460, 3, .0035, '#28406E', '#C9D6E8'), hill(W + 300, 420, 9, .0045, '#7A2A1C', '#F0B08A')], blue: makePaper('#2F6BB5', { seed: 292, blot: 12, grain: 22, fiber: 1 }), sky: makePaper('#F1DDB0', { seed: 293, blot: 14, grain: 20, fiber: 1.2 }) };
}
const jig = (k, i, a) => (hash2(k, i * 7 + 3) - .5) * a;                 // 逐格重贴的小错位
function stick(ctx, img, x, y, r, s, sh = 1) { ctx.save(); ctx.translate(x, y); ctx.rotate(r); ctx.scale(s, s); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 18 * sh; ctx.shadowOffsetX = 5; ctx.shadowOffsetY = 12 * sh; ctx.drawImage(img, -img.width / 2, -img.height / 2); ctx.restore(); }

// ② 头上开花
function bloom(ctx, t, s) {
  const k = Math.floor((t + .001) * 6), on = d => { const a = inv(d, d + .14, t); return a <= 0 ? 0 : lerp(1.45, 1, eOutCubic(a)); }, cx = LAND ? 960 : 540, by = LAND ? 770 : 1270, z = LAND ? .82 : 1.12;
  ctx.drawImage(s.blue, 0, 0, W, H);
  // 报纸底、黄圆、放射纸条
  ctx.save(); ctx.translate(cx + jig(k, 1, 5), LAND ? 540 : 1050); ctx.rotate(-.06); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 20; ctx.fillStyle = '#fff'; const nw = LAND ? 1180 : 960, nh = LAND ? 900 : 1360; tornRect(ctx, nw, nh, 12, 20); ctx.fill(); ctx.shadowColor = 'transparent'; tornRect(ctx, nw - 18, nh - 18, 13, 16); ctx.clip(); for (let y = -nh / 2; y < nh / 2; y += 900) for (let x = -nw / 2; x < nw / 2; x += 900) ctx.drawImage(s.news, x, y); ctx.restore();
  const hy = by - 300 * z; const c1 = on(.38); if (c1) { ctx.save(); ctx.translate(cx, hy); ctx.rotate(Math.floor(t * 6) * .05); ctx.scale(c1, c1); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 16; const r = LAND ? 400 : 500; ctx.beginPath(); for (let q = 0; q < 32; q++) { const a = q / 32 * TAU, d = q % 2 ? r * .8 : r * 1.04; ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d); } ctx.closePath(); ctx.fillStyle = '#E8412C'; ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, r * .72, 0, TAU); ctx.fillStyle = '#F7D23E'; ctx.fill(); ctx.restore(); }
  // 花先插在身后，再一朵朵冒出来，像定格
  const F = [[0, -330, 0, 1.12], [-215, -250, 2, .98], [215, -255, 1, 1.02], [-110, -430, 1, .8], [125, -440, 2, .84], [-320, -110, 4, .9], [318, -120, 3, .98], [-10, -545, 4, .92], [-265, -400, 3, .78], [275, -400, 4, .76]], hx = cx, hy2 = by - 250 * z;
  F.forEach(([x, y, f, sc], i) => { const d = 1.12 + i * .09, a = inv(d, d + .24, t); if (a <= 0) return; const g = eOutBack(a, 2), sw = Math.sin(Math.floor(t * 8) / 8 * 3 + i) * .08, fx = hx + x * z * g, fy = hy2 + y * z * g; ctx.strokeStyle = '#1F6B3F'; ctx.lineWidth = 12; ctx.beginPath(); ctx.moveTo(hx + x * .3 * z, hy2 + 20); ctx.quadraticCurveTo(hx + x * .4 * z, hy2 + y * z * .5, fx, fy); ctx.stroke(); stick(ctx, s.flowers[f], fx, fy, sw + i + jig(k, i, .05), z * sc * Math.max(.05, g)); });
  const b = on(.75); if (b) stick(ctx, s.bust, cx + jig(k, 2, 4), by, jig(k, 3, .012), z * b);
  // 眼睛横条：换成彩色纸条上的一双眼
  const e = on(2.25); if (e) { ctx.save(); ctx.translate(cx + 4, by - 147 * z); ctx.rotate(-.05 + jig(k, 5, .02)); ctx.scale(z * e, z * e); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 12; ctx.fillStyle = '#FF5FA2'; tornRect(ctx, 480, 118, 21, 10); ctx.fill(); ctx.shadowColor = 'transparent'; const lk = Math.sin(Math.floor(t * 4) * 1.7) * 14, bl = Math.floor(t * 12) % 11 === 0; [-96, 92].forEach(x => { ctx.fillStyle = '#fff'; ctx.strokeStyle = '#17130F'; ctx.lineWidth = 8; ctx.beginPath(); ctx.ellipse(x, 0, 68, bl ? 5 : 38, 0, 0, TAU); ctx.fill(); ctx.stroke(); if (!bl) { ctx.fillStyle = '#2B59C3'; ctx.beginPath(); ctx.arc(x + lk, 0, 27, 0, TAU); ctx.fill(); ctx.fillStyle = '#17130F'; ctx.beginPath(); ctx.arc(x + lk, 0, 13, 0, TAU); ctx.fill(); } }); ctx.restore(); }
  // 剪字
  const ws = LAND ? [[250, 300], [285, 560], [1650, 330], [1620, 600]] : [[160, 215], [390, 170], [690, 180], [925, 225]], cols = [['#F7D23E', '#111'], ['#111', '#fff'], ['#fff', '#E8412C'], ['#FF5FA2', '#111']], zs = LAND ? 1.5 : 1.28;
  '脑洞开花'.split('').forEach((c, i) => { const q = on(1.5 + i * .1875); if (!q) return; ctx.save(); ctx.translate(ws[i][0], ws[i][1]); ctx.rotate((hash1(i * 5 + 2) - .5) * .3 + jig(k, i + 20, .03)); ctx.scale(q * zs, q * zs); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 12; ctx.shadowOffsetY = 6; ctx.fillStyle = cols[i][0]; tornRect(ctx, 156, 168, i + 31, 10); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.fillStyle = cols[i][1]; ctx.textAlign = 'center'; ctx.font = `900 122px '${i % 2 ? 'Noto Serif SC' : 'Noto Sans SC'}'`; ctx.fillText(c, 0, 44); ctx.restore(); });
}

// ③ 去远方：分层的纸景按不同速度错动，火车逐格开过
function trip(ctx, t, s) {
  const k = Math.floor((t + .001) * 6), hz_ = LAND ? 640 : 1060;
  ctx.drawImage(s.sky, 0, 0, W, H);
  // 地图方格、航线
  ctx.strokeStyle = 'rgba(43,89,195,.28)'; ctx.lineWidth = 3; for (let x = 60; x < W; x += 150) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + 40, hz_ / 2, x, hz_); ctx.stroke(); } for (let y = 80; y < hz_; y += 150) { ctx.beginPath(); ctx.moveTo(0, y); ctx.quadraticCurveTo(W / 2, y + 50, W, y); ctx.stroke(); }
  // 太阳：两层纸，转
  const S = LAND ? [1480, 270, 150] : [760, 520, 180]; ctx.save(); ctx.translate(S[0], S[1] + 60 * (1 - eOutCubic(inv(.3, 1.2, t)))); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 16; ctx.rotate(k * .06); ctx.beginPath(); for (let q = 0; q < 28; q++) { const a = q / 28 * TAU, r = S[2] * (q % 2 ? 1.18 : 1.6); ctx.lineTo(Math.cos(a) * r, Math.sin(a) * r); } ctx.closePath(); ctx.fillStyle = '#F7D23E'; ctx.fill(); ctx.beginPath(); ctx.arc(0, 0, S[2], 0, TAU); ctx.fillStyle = '#E8412C'; ctx.fill(); ctx.restore();
  // 报纸剪的云，线吊着
  (LAND ? [[330, 190, 1], [1010, 150, .8], [1780, 330, .7]] : [[230, 330, .95], [900, 250, .8]]).forEach(([x, y, z], i) => { const xx = x + Math.sin(t * 1.3 + i * 2) * 26, yy = y + jig(k, i, 6); ctx.strokeStyle = '#17130F'; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(xx, -10); ctx.lineTo(xx, yy); ctx.stroke(); ctx.save(); ctx.translate(xx, yy); ctx.scale(z, z); ctx.rotate(Math.sin(t * 2 + i) * .05); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 8; const cl = r => { ctx.beginPath(); ctx.moveTo(-150 - r, 60 + r); [[-100, 20, 62], [-20, -20, 86], [80, 8, 70], [130, 40, 40]].forEach(([a, b, q]) => { ctx.moveTo(a + q + r, b); ctx.arc(a, b, q + r, 0, TAU); }); ctx.rect(-130 - r, 10, 290 + r * 2, 60 + r); }; ctx.fillStyle = '#F8F4E9'; cl(9); ctx.fill(); ctx.shadowColor = 'transparent'; cl(0); ctx.clip(); ctx.drawImage(s.news, -200, -130, 460, 460); ctx.restore(); });
  const layer = (img, x, y) => { ctx.save(); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 22; ctx.shadowOffsetY = -6; ctx.drawImage(img, x, y); ctx.restore(); };
  layer(s.hills[0], -260 + t * 34, hz_ - 330); layer(s.hills[1], -30 - t * 60, hz_ - 170);
  // 桥与火车
  const br = hz_ + (LAND ? 130 : 210); const strip = (y, h, col, sd, ox) => { ctx.save(); ctx.translate(W / 2 + ox, y + h / 2); ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 20; ctx.fillStyle = '#F8F4E9'; tornRect(ctx, W + 500, h + 18, sd, 22); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.fillStyle = col; tornRect(ctx, W + 500, h, sd + 1, 20); ctx.fill(); ctx.restore(); };
  strip(br, H, '#2F7A4D', 61, -t * 100 % 120);
  ctx.fillStyle = '#17130F'; ctx.fillRect(0, br - 14, W, 12); for (let x = -((t * 0) % 60); x < W; x += 58) ctx.fillRect(x, br - 6, 30, 16);
  const tx = LAND ? lerp(-900, 1560, eOutCubic(inv(.35, 3.1, t))) : lerp(-900, 850, eOutCubic(inv(.35, 3.1, t))), u = LAND ? 1 : .92, bob = (Math.floor(t * 12) & 1) * 3;
  ctx.save(); ctx.translate(tx, br - 14 - bob); ctx.scale(u, u);
  const card = (x, w, h, col, i) => { ctx.save(); ctx.translate(x, -h / 2 - 34); ctx.rotate(jig(k, i, .02)); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 6; ctx.fillStyle = '#F8F4E9'; tornRect(ctx, w + 14, h + 14, 70 + i, 6); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.fillStyle = col; tornRect(ctx, w, h, 80 + i, 5); ctx.fill(); ctx.restore(); };
  const wheel = x => { ctx.save(); ctx.translate(x, -24); ctx.rotate(tx / 34); ctx.fillStyle = '#17130F'; ctx.beginPath(); ctx.arc(0, 0, 36, 0, TAU); ctx.fill(); ctx.fillStyle = '#F7D23E'; ctx.beginPath(); ctx.arc(0, 0, 15, 0, TAU); ctx.fill(); ctx.strokeStyle = '#F8F4E9'; ctx.lineWidth = 6; ctx.beginPath(); ctx.moveTo(-30, 0); ctx.lineTo(30, 0); ctx.stroke(); ctx.restore(); };
  ['#FF5FA2', '#2B59C3', '#F7D23E'].forEach((c, i) => { const x = -330 - i * 268; card(x, 240, 150, c, i); for (let q = -1; q < 2; q++) { ctx.fillStyle = '#F8F4E9'; ctx.fillRect(x + q * 72 - 27, -152, 54, 62); ctx.save(); ctx.beginPath(); ctx.rect(x + q * 72 - 22, -147, 44, 52); ctx.clip(); ctx.fillStyle = '#9CCFE0'; ctx.fillRect(x - 130, -160, 260, 80); ctx.fillStyle = '#17130F'; ctx.beginPath(); ctx.arc(x + q * 72 + 4, -108, 15, 0, TAU); ctx.fill(); ctx.fillRect(x + q * 72 - 16, -96, 40, 30); ctx.restore(); } wheel(x - 74); wheel(x + 74); ctx.fillStyle = '#17130F'; ctx.fillRect(x + 118, -62, 32, 10); });
  card(-116, 130, 230, '#E8412C', 5); ctx.fillStyle = '#9CCFE0'; ctx.fillRect(-150, -226, 68, 70); card(30, 230, 130, '#17130F', 6); card(96, 44, 90 + 130, '#17130F', 7); card(96, 80, 34, '#E8412C', 8); ctx.fillStyle = '#17130F'; ctx.fillRect(56, -258, 80, 26); ctx.fillStyle = '#E8412C'; ctx.beginPath(); ctx.moveTo(146, -20); ctx.lineTo(214, -20); ctx.lineTo(146, -100); ctx.fill(); ctx.fillStyle = '#F7D23E'; ctx.beginPath(); ctx.arc(140, -130, 20, 0, TAU); ctx.fill(); wheel(-110); wheel(-20); wheel(70); ctx.restore();
  // 棉花团一样的纸烟
  for (let q = 0; q < 7; q++) { const a = (t * 2.4 + q) % 7, id = Math.floor((t * 2.4 + q) / 7) * 7 - q, r = 20 + a * 11, x = tx + 96 * u - a * 62, y = br - 290 * u - a * 26 + jig(k, q, 8); ctx.save(); ctx.globalAlpha = a > 6 ? 7 - a : 1; ctx.shadowColor = 'rgba(0,0,0,.3)'; ctx.shadowBlur = 10; ctx.fillStyle = q % 2 ? '#F8F4E9' : '#E3D9C3'; ctx.beginPath(); for (let v = 0; v < 11; v++) { const b = v / 11 * TAU, d = r * (.85 + .3 * hash2(v, id + 40)); ctx.lineTo(x + Math.cos(b) * d, y + Math.sin(b) * d); } ctx.closePath(); ctx.fill(); ctx.restore(); }
  // 近处的撕纸坡和剪纸树
  strip(br + (LAND ? 120 : 210), H, '#F2A23A', 63, 0);
  (LAND ? [[170, 1], [700, .8], [1700, 1.05]] : [[130, 1.2], [930, 1.25]]).forEach(([x, z], i) => { const xx = x - t * 46, y = br + (LAND ? 190 : 330); ctx.save(); ctx.translate(xx, y); ctx.scale(z, z); ctx.rotate(Math.sin(t * 3 + i) * .03); ctx.shadowColor = 'rgba(0,0,0,.35)'; ctx.shadowBlur = 12; ctx.fillStyle = '#17130F'; ctx.fillRect(-9, -80, 18, 120); ctx.fillStyle = '#1F5B3A'; for (let q = 0; q < 3; q++) { ctx.beginPath(); ctx.moveTo(0, -260 + q * 52); ctx.lineTo(84 + q * 14, -140 + q * 52); ctx.lineTo(-84 - q * 14, -140 + q * 52); ctx.fill(); } ctx.restore(); });
  // 车票拍上来，再盖邮戳
  const a = inv(1.32, 1.46, t); if (a > 0) {
    const T = LAND ? [560, 400, 1] : [540, 1560, 1.08], q = lerp(1.5, 1, eOutCubic(a)) * T[2]; ctx.save(); ctx.translate(T[0], T[1]); ctx.rotate(-.07 + jig(k, 40, .012)); ctx.scale(q, q); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 20; ctx.shadowOffsetY = 12;
    ctx.beginPath(); ctx.moveTo(-370, -150); ctx.lineTo(370, -150); for (let y = -150; y < 150; y += 30) ctx.arc(370, y + 15, 9, -Math.PI / 2, Math.PI / 2, true); ctx.lineTo(370, 150); ctx.lineTo(-370, 150); for (let y = 150; y > -150; y -= 30) ctx.arc(-370, y - 15, 9, Math.PI / 2, -Math.PI / 2, true); ctx.closePath(); ctx.fillStyle = '#FBF3DC'; ctx.fill(); ctx.shadowColor = 'transparent';
    ctx.strokeStyle = '#E8412C'; ctx.lineWidth = 6; ctx.strokeRect(-338, -124, 676, 248); ctx.setLineDash([12, 10]); ctx.beginPath(); ctx.moveTo(196, -124); ctx.lineTo(196, 124); ctx.stroke(); ctx.setLineDash([]); ctx.fillStyle = '#17130F'; ctx.font = "900 150px 'Noto Serif SC'"; ctx.textAlign = 'center'; ctx.fillText('去远方', -72, 74); ctx.font = "900 34px 'Noto Sans SC'"; ctx.fillStyle = '#E8412C'; ctx.fillText('单 程 车 票', -72, -78); ctx.fillText('7 座', 266, -50); for (let v = 0; v < 16; v++) { ctx.fillStyle = '#17130F'; ctx.fillRect(216 + v * 6.6, -20, hash1(v + 5) > .5 ? 4 : 2, 118); }
    const m = inv(2.44, 2.54, t); if (m > 0) { const w = lerp(1.7, 1, m); ctx.translate(200, 60); ctx.rotate(-.35); ctx.scale(w, w); ctx.globalCompositeOperation = 'multiply'; ctx.strokeStyle = '#2B59C3'; ctx.lineWidth = 9; [104, 78].forEach(r => { ctx.beginPath(); ctx.arc(0, 0, r, 0, TAU); ctx.stroke(); }); ctx.fillStyle = '#2B59C3'; ctx.font = "900 38px 'Noto Sans SC'"; ctx.fillText('12·24', 0, 14); for (let y = -40; y <= 40; y += 20) { ctx.beginPath(); for (let x = -330; x < -112; x += 8) ctx.lineTo(x, y + Math.sin(x * .06) * 8); ctx.lineWidth = 6; ctx.stroke(); } }
    ctx.restore();
  }
}
