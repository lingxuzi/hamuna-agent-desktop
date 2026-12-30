// T-029 企业经营汇报：黑色大厅里立着四面玻璃屏，镜头一口气从一面推到下一面——全年营收、客户留存、毛利回落、下季计划，地面映出每面屏的光
// 素材：数据（季度经营 CSV）；旁白（公开音色）；配乐 CC0
scene({
  id: 'T-029',
  name: '企业经营汇报',
  dur: 15,
  still: 8.8,
  libs: ['three'],
  fonts: ["900 60px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "400 60px 'Bebas Neue'"],
  text: '星云智造年度经营汇报全年营收万元百客户留存率三季度毛利回落交付成本偏高比二少个百分点下季度计划降本智算收尾企业套件进度目标把压下来0123456789,.%Q',

  async init() {
    const A = await loadAssets(), rows = parseCSV(await loadText('quarterly_ops.csv'));
    const D = three3d({ fov: LAND ? 34 : 40, near: .1, far: 200, tone: 0 }), T = D.THREE; D.renderer.toneMapping = T.NoToneMapping; D.scene.background = new T.Color('#050506'); D.scene.fog = new T.Fog('#050506', 30, 95);
    const PW = LAND ? 1600 : 900, PH = LAND ? 900 : 1300, UW = LAND ? 8 : 4.5, UH = UW * PH / PW, GAP = LAND ? 8.7 : 5.6;
    const gl = texFrom(256, 256, (g) => { const r = g.createRadialGradient(128, 128, 0, 128, 128, 128); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.4, 'rgba(255,255,255,.32)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 256, 256); });
    // 地面：细格线，越远越暗
    const fl = texFrom(512, 512, (g) => { g.fillStyle = '#09090B'; g.fillRect(0, 0, 512, 512); g.strokeStyle = 'rgba(255,190,90,.16)'; g.lineWidth = 2; g.strokeRect(0, 0, 512, 512); }); fl.wrapS = fl.wrapT = T.RepeatWrapping; fl.repeat.set(60, 60); fl.anisotropy = 16;
    const floor = new T.Mesh(new T.PlaneGeometry(120, 120), new T.MeshBasicMaterial({ map: fl, transparent: true, opacity: .84 })); floor.rotation.x = -Math.PI / 2; floor.renderOrder = 2; D.scene.add(floor);
    const P = [0, 1, 2, 3].map(k => {
      const c = mk(PW * 1.25, PH * 1.25), tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 16; const G = new T.Group(), a = (k - 1.5) * (LAND ? -.2 : -.16); G.position.set((k - 1.5) * GAP, 0, -Math.abs(k - 1.5) * -.9); G.rotation.y = a; D.scene.add(G);
      const m = new T.Mesh(new T.PlaneGeometry(UW, UH), new T.MeshBasicMaterial({ map: tx, transparent: true, fog: true })); m.position.y = UH / 2 + .35; m.renderOrder = 4; G.add(m);
      const r = new T.Mesh(new T.PlaneGeometry(UW, UH), new T.MeshBasicMaterial({ map: tx, transparent: true, fog: true, opacity: 1, side: T.BackSide })); r.scale.y = -1; r.position.y = -UH / 2 - .35; r.renderOrder = 1; r.material.side = T.DoubleSide; G.add(r);
      const h = new T.Mesh(new T.PlaneGeometry(UW * 1.7, UH * 1.9), new T.MeshBasicMaterial({ map: gl, transparent: true, opacity: .2, color: ['#FFB020', '#FFB020', '#FF3B30', '#FFB020'][k], blending: T.AdditiveBlending, depthWrite: false, fog: false })); h.position.set(0, UH / 2 + .35, -.25); h.renderOrder = 3; G.add(h);
      return { G, m, c, tx, h, a };
    });
    return { A, rows, D, T, P, PW, PH, UW, UH };
  },

  draw(ctx, t, s) {
    const { D, T, P, PW, PH, UW, UH, rows } = s, F = "'Noto Sans SC'", N = "'Bebas Neue'", AM = '#FFB020', WH = '#F6F3EC', MU = '#8C877D', RED = '#FF4A3D', cam = D.camera;
    const B = [2.4, 4.02, 6.08, 10.5, 13.6];                                   // 每面屏的开始时刻（跟旁白走），最后一个是退回全景
    const p = (a, d = .5) => eOutCubic(inv(a, a + d, t));
    const paint = (k, fn) => { const now = t; if (k && now < 3) t = 99; const g = P[k].c.getContext('2d'); g.setTransform(1.25, 0, 0, 1.25, 0, 0); g.clearRect(0, 0, PW, PH); const hot = k === 2 ? smooth(7.3, 8.2, t) * (1 - smooth(13.6, 14.2, t) * .5) : 0;
      const l = g.createLinearGradient(0, 0, PW, PH); l.addColorStop(0, hot ? `rgb(${lerp(30, 58, hot)},${lerp(28, 17, hot)},${lerp(26, 16, hot)})` : '#1E1C1A'); l.addColorStop(1, '#0F0E0E'); g.fillStyle = l; rr(g, 2, 2, PW - 4, PH - 4, 30); g.fill(); g.lineWidth = 3; g.strokeStyle = hot > .5 ? 'rgba(255,90,75,.55)' : 'rgba(255,214,150,.3)'; g.stroke(); g.save(); rr(g, 2, 2, PW - 4, PH - 4, 30); g.clip(); const q = g.createLinearGradient(0, 0, PW * .7, PH * .7); q.addColorStop(0, 'rgba(255,255,255,.07)'); q.addColorStop(.42, 'rgba(255,255,255,.015)'); q.addColorStop(.421, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, PW, PH); g.restore(); fn(g); P[k].tx.needsUpdate = true; t = now; };
    const tx = (g, q, x, y, z, c = WH, al = 'left', f = F, w = 900) => { g.font = `${w} ${z}px ${f}`; g.fillStyle = c; g.textAlign = al; g.textBaseline = 'alphabetic'; g.fillText(q, x, y); return g.measureText(q).width; };
    // ---------- 一：全年营收 ----------
    const tot = rows.reduce((a, r) => a + r.revenue_m, 0) * 100;
    paint(0, g => { const e = eOutExpo(inv(.1, B[0] + .5, t));
      tx(g, '全年营收', 80, LAND ? 150 : 170, LAND ? 72 : 92, WH); const v = Math.round(tot * Math.max(e, .0)).toLocaleString('en-US'); const w = tx(g, v, 72, LAND ? 490 : 510, LAND ? 380 : 380, AM, 'left', N, 400); tx(g, '万元', 80, LAND ? 640 : 646, LAND ? 72 : 80, AM);
      const bx = LAND ? 860 : 80, bw = LAND ? 130 : 160, gp = LAND ? 36 : 34, base = LAND ? 780 : 1180, hh = LAND ? 560 : 420; rows.forEach((r, i) => { const q = eOutBack(inv(.5 + i * .22, 1.35 + i * .22, t), .9), h = hh * r.revenue_m / 31.9 * q, x = bx + i * (bw + gp), last = i === 3; const l = g.createLinearGradient(0, base - h, 0, base); l.addColorStop(0, last ? '#FFC75A' : '#6E655A'); l.addColorStop(1, last ? '#B26A00' : '#2C2824'); g.fillStyle = l; g.fillRect(x, base - h, bw, h); if (q > .3) tx(g, Math.round(r.revenue_m * 100).toLocaleString('en-US'), x + bw / 2, base - h - 18, 64, last ? AM : WH, 'center', N, 400); tx(g, r.quarter, x + bw / 2, base + 62, 54, MU, 'center', N, 400); }); });
    // ---------- 二：客户留存 ----------
    paint(1, g => { const e = eInOutCubic(inv(B[1] - .1, B[1] + 1.35, t)), vs = rows.map(r => r.retention_pct); const u = e * 3, i = Math.min(2, Math.floor(u)), v = lerp(vs[i], vs[i + 1], u - i);
      tx(g, '客户留存率', 80, LAND ? 150 : 170, LAND ? 72 : 92, WH); const w = tx(g, v.toFixed(1), 72, LAND ? 490 : 510, LAND ? 380 : 380, WH, 'left', N, 400); tx(g, '%', 72 + w + 22, LAND ? 490 : 510, 130, AM, 'left', N, 400);
      const x0 = LAND ? 800 : 110, x1 = LAND ? 1480 : 790, y = q => (LAND ? 730 : 1090) - (q - 93) / 3.6 * (LAND ? 480 : 380), pt = vs.map((q, k) => [lerp(x0, x1, k / 3), y(q)]); const bb = LAND ? 780 : 1150; const cur = []; for (let k = 0; k <= 60; k++) { const z = k / 60 * u, j = Math.min(2, Math.floor(z)); cur.push([lerp(pt[j][0], pt[j + 1][0], z - j), lerp(pt[j][1], pt[j + 1][1], z - j)]); }
      const l = g.createLinearGradient(0, y(96.4), 0, bb); l.addColorStop(0, 'rgba(255,176,32,.42)'); l.addColorStop(1, 'rgba(255,176,32,0)'); g.fillStyle = l; g.beginPath(); g.moveTo(cur[0][0], bb); cur.forEach(q => g.lineTo(...q)); g.lineTo(cur[60][0], bb); g.fill(); g.strokeStyle = AM; g.lineWidth = 12; g.lineJoin = g.lineCap = 'round'; g.beginPath(); cur.forEach(q => g.lineTo(...q)); g.stroke();
      pt.forEach((q, k) => { const o = inv(k - .2, k, u + (k ? 0 : .3)); if (o > 0) { g.globalAlpha = o; g.fillStyle = k === 3 ? AM : WH; g.beginPath(); g.arc(q[0], q[1], k === 3 ? 22 : 13, 0, TAU); g.fill(); tx(g, vs[k].toFixed(1), q[0], q[1] - 40, k === 3 ? 84 : 62, k === 3 ? AM : WH, 'center', N, 400); g.globalAlpha = 1; } tx(g, rows[k].quarter, q[0], bb + 62, 54, MU, 'center', N, 400); }); });
    // ---------- 三：毛利回落 ----------
    paint(2, g => { const vs = rows.map(r => r.margin_pct), u = eInOutCubic(inv(B[2] + .1, B[2] + 1.0, t)) + eInCubic(inv(7.35, 7.95, t)) + 0, i = Math.min(1, Math.floor(u)), red = smooth(7.5, 8, t), v = lerp(vs[i], vs[i + 1], u - i), rec = eInOutCubic(inv(9.3, 10.1, t));
      tx(g, '三季度毛利率', 80, LAND ? 150 : 170, LAND ? 72 : 92, WH); const w = tx(g, v.toFixed(1), 72, LAND ? 460 : 490, LAND ? 360 : 370, red > .5 ? RED : WH, 'left', N, 400); tx(g, '%', 72 + w + 20, LAND ? 460 : 490, 120, red > .5 ? RED : WH, 'left', N, 400);
      const e = p(8.3); g.globalAlpha = e; tx(g, '比二季度少 6.4 个百分点', 80, LAND ? 580 : 595, LAND ? 50 : 56, WH, 'left', F, 700); tx(g, '交付成本偏高', 80, LAND ? 670 : 695, LAND ? 72 : 80, RED); g.globalAlpha = 1;
      const x0 = LAND ? 830 : 110, x1 = LAND ? 1480 : 790, y = q => (LAND ? 700 : 1090) - (q - 29) / 7.6 * (LAND ? 470 : 280), pt = vs.map((q, k) => [lerp(x0, x1, k / 3), y(q)]), un = Math.min(3, u + rec), bb = LAND ? 780 : 1160; g.lineCap = g.lineJoin = 'round';
      const seg = (a, b, c, ds) => { const m = clamp(un - a); if (m <= 0) return; g.strokeStyle = c; g.lineWidth = 14; g.setLineDash(ds || []); g.beginPath(); g.moveTo(...pt[a]); g.lineTo(lerp(pt[a][0], pt[b][0], m), lerp(pt[a][1], pt[b][1], m)); g.stroke(); g.setLineDash([]); }; seg(0, 1, WH); seg(1, 2, RED); seg(2, 3, '#8C877D');
      pt.forEach((q, k) => { const o = inv(k - .15, k, un + (k ? 0 : .3)); if (o > 0) { g.globalAlpha = o; const h = k === 2; if (h) { const z = (t * .8) % 1; g.strokeStyle = `rgba(255,74,61,${1 - z})`; g.lineWidth = 6; g.beginPath(); g.arc(q[0], q[1], 26 + z * 60, 0, TAU); g.stroke(); } g.fillStyle = h ? RED : k === 3 ? MU : WH; g.beginPath(); g.arc(q[0], q[1], h ? 26 : 14, 0, TAU); g.fill(); tx(g, vs[k].toFixed(1), q[0] + (h ? -60 : 0), h ? q[1] + 26 : q[1] - 38, h ? 96 : 62, h ? RED : k === 3 ? MU : WH, h ? 'right' : 'center', N, 400); g.globalAlpha = 1; } tx(g, rows[k].quarter, q[0], bb + 62, 54, k === 2 && red > .5 ? RED : MU, 'center', N, 400); }); });
    // ---------- 四：下季计划 ----------
    paint(3, g => { tx(g, '下季度', 80, LAND ? 150 : 170, LAND ? 72 : 92, WH); const pr = rows[3].progress_pct, f = eInOutCubic(inv(12.3, 13.3, t));
      const card = (x, y, w, h, a, n, ti, fn) => { const e = p(a, .6); g.save(); g.globalAlpha = e; g.translate(0, (1 - e) * 50); g.fillStyle = 'rgba(255,255,255,.055)'; g.fillRect(x, y, w, h); g.fillStyle = AM; g.fillRect(x, y, w * e, 8); tx(g, n, x + w - 40, y + 118, 84, 'rgba(255,176,32,.4)', 'right', N, 400); tx(g, ti, x + 44, y + 160, LAND ? 120 : 116, WH); fn(x + 44, y, w - 88, h); g.restore(); };
      const W1 = LAND ? 700 : 740, H1 = LAND ? 600 : 500;
      card(80, LAND ? 220 : 230, W1, H1, B[3] + .1, '1', '降本', (x, y, w, h) => { tx(g, '把交付成本压下来', x, y + 250, 54, MU, 'left', F, 700); const q = eInOutCubic(inv(11.6, 12.4, t)); for (let i = 0; i < 9; i++) { const bh = lerp(30 + (9 - i) * 0 + 150, 150 - i * 13, q) * (LAND ? 1 : .8); g.fillStyle = i === 8 ? AM : '#5B5348'; g.fillRect(x + i * (w / 9), y + h - 46 - bh, w / 9 - 12, bh); } });
      card(LAND ? 820 : 80, LAND ? 220 : 752, W1, H1, B[3] + 1.0, '2', '智算收尾', (x, y, w, h) => { tx(g, '企业智算套件进度', x, y + 250, 54, MU, 'left', F, 700); const v = lerp(pr, 100, f), yb = y + h - 130; tx(g, Math.round(v) + '%', x, yb - 14, LAND ? 160 : 96, AM, 'left', N, 400); g.fillStyle = 'rgba(255,255,255,.12)'; g.fillRect(x, yb + 20, w, 54); g.fillStyle = AM; g.fillRect(x, yb + 20, w * v / 100, 54); }); });

    // ---------- 镜头：一条连续的线，停在每面屏前慢慢推 ----------
    const CY = UH / 2 + .35, half = Math.tan(cam.fov / 2 * Math.PI / 180), dist = (LAND ? UH / 2 / half / .8 : UW / 2 / (half * W / H) / .93), Yo = LAND ? -.32 : -.1;
    const stop = (k, d, sh) => { const q = P[k], a = q.a + sh, x = q.G.position.x, z = q.G.position.z; return [x + Math.sin(a) * dist * d, CY + .05, z + Math.cos(a) * dist * d, x, CY + Yo, z]; };
    const wide = LAND ? [[0, 3.6, 34, 0, 4.2, 0], [-2, 3.2, 30, -1.5, 4, 0], [1.5, 4.6, 33, 0, 4.2, 0], [0, 4.4, 35, 0, 4.4, 0]] : [[-15, 3.2, 20, -3.4, 7.4, 0], [-14, 3.2, 18.5, -4.6, 7, 0], [14.4, 3.2, 20, 3.8, 7.4, 0], [15, 3.2, 21.5, 3.2, 7.6, 0]];
    const K = [[0, wide[0]], [1.55, wide[1]], [B[0] + .1, stop(0, 1.04, .1)], [B[1] - .2, stop(0, .98, .02)], [B[1] + .45, stop(1, 1.04, .1)], [B[2] - .2, stop(1, .98, 0)], [B[2] + .5, stop(2, 1.05, .1)], [8.2, stop(2, .99, .0)], [B[3] - .15, stop(2, .97, -.05)], [B[3] + .55, stop(3, 1.04, .1)], [B[4] - .2, stop(3, .98, 0)], [14.45, wide[2]], [15.2, wide[3]]];
    const c = keyAt(K, t); cam.position.set(c[0], c[1], c[2]); cam.lookAt(c[3], c[4], c[5]);
    P.forEach((q, k) => { const near = 1 - smooth(3, 10, Math.abs(c[3] - q.G.position.x)); q.h.material.opacity = (k === 2 ? .16 + .2 * smooth(7.5, 8.1, t) : .15) + .03 * Math.sin(t * 1.2 + k); q.m.material.color.setScalar(lerp(.8, 1, near)); });
    D.render(); ctx.drawImage(D.canvas, 0, 0, W, H);
    // 开场标题
    const o = Math.max(1 - eInCubic(inv(1.3, 1.7, t)), eOutCubic(inv(14.2, 14.55, t))); if (o > 0) { ctx.save(); ctx.globalAlpha = o; const g = ctx.createLinearGradient(0, 0, 0, H * .5); g.addColorStop(0, 'rgba(5,5,6,.85)'); g.addColorStop(1, 'rgba(5,5,6,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H * .5); if (LAND) { tx(ctx, '2025', 96, 222, 210, AM, 'left', N, 400); tx(ctx, '星云智造', 470, 140, 72, WH); tx(ctx, '年度经营汇报', 470, 222, 72, WH); } else { tx(ctx, '2025', 64, 370, 340, AM, 'left', N, 400); tx(ctx, '星云智造', 70, 510, 96, WH); tx(ctx, '年度经营汇报', 70, 630, 96, WH); } ctx.restore(); }
    // 字幕
    const y0 = LAND ? H - 190 : H - 330, cg = ctx.createLinearGradient(0, y0, 0, H); cg.addColorStop(0, 'rgba(5,5,6,0)'); cg.addColorStop(.6, 'rgba(5,5,6,.9)'); ctx.fillStyle = cg; ctx.fillRect(0, y0, W, H - y0);
    const q = cueAt(s.A, t); if (q) { ctx.save(); ctx.globalAlpha = eOutCubic(clamp((t - q.t0) / .2)); tx(ctx, q.text, W / 2, LAND ? H - 46 : H - 130, LAND ? 52 : 62, WH, 'center'); ctx.restore(); }
  },
});
