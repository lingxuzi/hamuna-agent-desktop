// T-050 三维实物动作对比：浅灰摄影棚里两台按真实尺寸建的三维机器——侧面比厚度、窗口从屏幕里飞出来、上秤比重量、手写笔在屏上批注；开场特写也是同一套模型拍的
// 素材：数据（参数 CSV）；两台机器由代码按参数建模；旁白；配乐 CC0
scene({
  id: 'T-050',
  name: '三维实物动作对比',
  dur: 14.4,
  still: 5.6,
  libs: ['three'],
  fonts: ["900 60px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "400 30px 'Noto Sans SC'"],
  text: '移动办公选轻薄本还是平板加手写笔同条件对比厚度毫米强在多窗口与续航胜在便携手绘批注按场景不盲选一台两叠小时克键盘铰链镜头笔尖写长文开多个随身带看图改稿整天不插电了一半还能mhg',

  async init() {
    const A = await loadAssets(), rows = parseCSV(await loadText('compare_specs.csv'));
    const val = k => rows.find(r => r.metric.includes(k));
    const spec = { w: val('重量'), th: val('厚度'), bat: val('续航') };
    const D = three3d({ fov: 24, near: .3, far: 80 }), T = D.THREE;
    const acc = accum3d(D, { n: +(Q.get('n') || 10), key: { pos: [-5, 8, 5], size: 3.4, color: '#fffaf2', intensity: 1.9 }, dome: { color: '#f1f5ff', intensity: 1.15 }, center: [0, .4, 0], radius: 6.5, map: 2048, soft: .45, ao: .3, exposure: .92, bloom: .12, bloomAt: 1.3, vignette: .1, shutter: .4, tone: .5, bias: -.0005, normalBias: .006 });
    studioEnv(D, { top: '#ffffff', mid: '#dfe2e6', floor: '#cfd0d0', bottom: '#b8b8b6', bars: [[.2, .1, 1, '#ffffff'], [.7, .05, .9, '#ffffff']] });
    D.scene.environmentIntensity = .75;
    const std = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .4, metalness: 0, ...o });
    // 无缝背景：地面 + 弧面 + 墙
    const pr = []; for (let i = 0; i <= 40; i++) { const u = i / 40; if (u < .4) pr.push([lerp(16, -5, u / .4), 0]); else if (u < .75) { const a = (u - .4) / .35 * Math.PI / 2; pr.push([-5 - Math.sin(a) * 5, 5 - Math.cos(a) * 5]); } else pr.push([-10, 5 + (u - .75) / .25 * 16]); }
    const cg = new T.BufferGeometry(), cv = [], ci = []; pr.forEach(([z, y]) => cv.push(-40, y, z, 40, y, z)); for (let i = 0; i < 40; i++) ci.push(i * 2, i * 2 + 1, i * 2 + 2, i * 2 + 1, i * 2 + 3, i * 2 + 2);
    cg.setAttribute('position', new T.Float32BufferAttribute(cv, 3)); cg.setIndex(ci); cg.computeVertexNormals();
    const cyc = new T.Mesh(cg, std('#E4E3DF', { roughness: .92, side: T.DoubleSide, envMapIntensity: .55 })); cyc.receiveShadow = true; D.scene.add(cyc); D.scene.background = new T.Color('#E4E3DF');

    const sh = o => { o.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); return o; };
    // 圆角板：平面圆角 r，厚 h，边缘倒角 b（建在 xz 平面，底面 y=0）
    const slab = (w, d, h, r, b, mat) => {
      const s = new T.Shape(), x = w / 2 - b, y = d / 2 - b, q = Math.max(.001, r - b);
      s.moveTo(-x + q, -y); s.lineTo(x - q, -y); s.absarc(x - q, -y + q, q, -Math.PI / 2, 0); s.lineTo(x, y - q); s.absarc(x - q, y - q, q, 0, Math.PI / 2); s.lineTo(-x + q, y); s.absarc(-x + q, y - q, q, Math.PI / 2, Math.PI); s.lineTo(-x, -y + q); s.absarc(-x + q, -y + q, q, Math.PI, Math.PI * 1.5);
      const g = new T.ExtrudeGeometry(s, { depth: h - 2 * b, bevelEnabled: true, bevelThickness: b, bevelSize: b, bevelSegments: 4, curveSegments: 14 }); g.rotateX(-Math.PI / 2); g.translate(0, b, 0); return new T.Mesh(g, mat);
    };
    const face = (w, d, r, mat) => { const m = slab(w, d, .0012, r, .0004, mat); return m; };
    const plane = (w, d, mat) => { const g = new T.PlaneGeometry(w, d); g.rotateX(-Math.PI / 2); return new T.Mesh(g, mat); };
    const CH = std('#D3BFB1', { metalness: .55, roughness: .36 }), CH2 = std('#C9B4A6', { metalness: .55, roughness: .42 }), KEY = std('#3B3736', { roughness: .55 }), GLASS = std('#0b0b0d', { roughness: .12, metalness: .1 }), GRAY = std('#6E6D70', { metalness: .6, roughness: .38 }), WHITE = std('#F3F0EA', { roughness: .32 });

    // ---- 轻薄本 304 × 215 × 11.3 mm（1 单位 = 100 mm）----
    const LW = 3.04, LD = 2.15, LH = spec.th.laptop_val / 100, BH = LH * .64, LID = LH - BH;
    const laptop = () => {
      const G = new T.Group(); G.add(slab(LW, LD, BH, .13, .016, CH));
      const kz = -.36, kw = 2.62, kd = .98; const well = face(kw + .03, kd + .03, .05, std('#A99588', { metalness: .4, roughness: .5 })); well.position.set(0, BH, kz); G.add(well);
      const R0 = [[14, .11], [14, .165], [14, .165], [13, .165], [12, .165]]; let z = kz - kd / 2;
      const kg = {}; const key = (x, zz, w, d) => { const id = w.toFixed(3) + d.toFixed(3); kg[id] = kg[id] || rboxGeo(w, .016, d, .022, 2); const m = new T.Mesh(kg[id], KEY); m.position.set(x, BH + .008, zz); G.add(m); };
      const unit = [[...Array(14).fill(1)], [...Array(13).fill(1), 1.5], [1.5, ...Array(13).fill(1)], [1.8, ...Array(11).fill(1), 1.8], [2.3, ...Array(10).fill(1), 2.3], [1, 1, 1, 1.25, 5, 1.25, 1, 1, 1, 1]];
      unit.forEach((row, r) => { const h = r === 0 ? .11 : (kd - .11) / 5, sum = row.reduce((a, b) => a + b, 0), u = kw / sum; let x = -kw / 2; row.forEach(k => { key(x + k * u / 2, z + h / 2, k * u - .022, h - .022); x += k * u; }); z += h; });
      const tp = face(1.18, .72, .05, std('#CBBBB0', { metalness: .35, roughness: .3 })); tp.position.set(0, BH, .62); G.add(tp);
      const dots = texFrom(128, 1024, (g, w, h) => { g.fillStyle = '#D3BFB1'; g.fillRect(0, 0, w, h); g.fillStyle = '#6b5b52'; for (let y = 0; y < 64; y++) for (let x = 0; x < 8; x++) { g.beginPath(); g.arc(8 + x * 16, 8 + y * 16, 3.6, 0, TAU); g.fill(); } });
      for (const s of [-1, 1]) { const p = plane(.1, .94, std('#ffffff', { map: dots, metalness: .4, roughness: .45 })); p.position.set(s * 1.415, BH + .0012, kz); G.add(p); const port = new T.Mesh(rboxGeo(.01, .026, .09, .004, 2), std('#1a1818')); for (const k of [0, .16]) { const q = port.clone(); q.position.set(s * (LW / 2), BH * .52, -.72 + k); G.add(q); } }
      const hinge = new T.Mesh(new T.CylinderGeometry(.028, .028, 2.1, 20), CH2); hinge.rotation.z = Math.PI / 2; hinge.position.set(0, BH + .004, -LD / 2 + .03); G.add(hinge);
      const L = new T.Group(); L.position.set(0, BH + .002, -LD / 2 + .035); G.add(L);
      const lid = slab(LW, LD - .01, LID - .004, .13, .012, CH); lid.position.set(0, .002, LD / 2 - .035); L.add(lid);
      const bz = plane(LW - .05, LD - .06, GLASS); const bzM = face(LW - .045, LD - .055, .11, GLASS); bzM.position.set(0, -.0004, LD / 2 - .035); bzM.rotation.z = Math.PI; L.add(bzM);
      const sc = mk(1520, 960), tx = new T.CanvasTexture(sc); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
      const scr = plane(LW - .17, (LW - .17) * 960 / 1520, new T.MeshStandardMaterial({ color: '#050505', roughness: .2, emissive: '#fff', emissiveMap: tx, emissiveIntensity: 1 })); scr.rotation.z = Math.PI; scr.scale.x = 1; scr.position.set(0, -.0022, LD / 2 - .02); L.add(scr);
      sh(G); scr.castShadow = false; return { G, L, sc, tx, scr, open: a => { L.rotation.x = -a; } };
    };
    // ---- 平板 180 × 240 × 5.3 mm + 笔 ----
    const TW = 1.8, TD = 2.4, TH = spec.th.tablet_val / 100;
    const tablet = () => {
      const G = new T.Group(); G.add(slab(TW, TD, TH, .15, .014, GRAY)); const gl = face(TW - .03, TD - .03, .135, GLASS); gl.position.y = TH - .0002; G.add(gl);
      const sc = mk(960, 1320), tx = new T.CanvasTexture(sc); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
      const scr = plane(TW - .16, (TW - .16) * 1320 / 960, new T.MeshStandardMaterial({ color: '#050505', roughness: .2, emissive: '#fff', emissiveMap: tx, emissiveIntensity: 1 })); scr.position.y = TH + .0016; G.add(scr);
      const cam = new T.Mesh(new T.CylinderGeometry(.1, .1, .022, 40), GRAY); cam.position.set(.66, -.011, -.95); G.add(cam);
      for (let k = 0; k < 6; k++) for (const s of [-1, 1]) { const h = new T.Mesh(new T.CylinderGeometry(.009, .009, .004, 12), std('#161616')); h.rotation.x = Math.PI / 2; h.position.set(s * .5 + (k - 2.5) * .045, TH / 2, TD / 2); G.add(h); }
      sh(G); scr.castShadow = false; return { G, sc, tx };
    };
    const pen = () => { const G = new T.Group(), b = new T.Mesh(new T.CylinderGeometry(.044, .044, 1.42, 32), WHITE); b.position.y = .92; G.add(b); const c = new T.Mesh(new T.CylinderGeometry(.044, .014, .17, 32), WHITE); c.position.y = .125; G.add(c); const tip = new T.Mesh(new T.CylinderGeometry(.013, .004, .042, 16), std('#d9d4cb')); tip.position.y = .02; G.add(tip); const e = new T.Mesh(new T.SphereGeometry(.044, 24, 12), WHITE); e.position.y = 1.63; G.add(e); const ring = new T.Mesh(new T.CylinderGeometry(.0446, .0446, .006, 32), std('#b9b3a9')); ring.position.y = 1.45; G.add(ring); return sh(G); };
    // ---- 秤 ----
    const scale = () => { const G = new T.Group(); G.add(slab(3.3, 2.75, .16, .2, .03, std('#F6F5F2', { roughness: .5 }))); const top = slab(3.05, 2.05, .05, .16, .012, std('#B9BABC', { metalness: .85, roughness: .32 })); top.position.set(0, .165, -.2); G.add(top); const sc = mk(640, 150), tx = new T.CanvasTexture(sc); tx.colorSpace = T.SRGBColorSpace; const p = plane(1.7, .4, new T.MeshStandardMaterial({ color: '#0a0a0a', roughness: .25, emissive: '#fff', emissiveMap: tx, emissiveIntensity: 1.1 })); p.position.set(0, .162, 1.1); G.add(p); sh(G); return { G, sc, tx }; };
    // ---- 飞出屏幕的窗口 ----
    const wins = [0, 1, 2].map(k => { const c = mk(900, 620), g = c.getContext('2d'); g.fillStyle = ['#FFFFFF', '#20242C', '#FFF7EC'][k]; rr(g, 0, 0, 900, 620, 34); g.fill(); g.fillStyle = k === 1 ? '#343A46' : '#ECEBE7'; g.save(); rr(g, 0, 0, 900, 620, 34); g.clip(); g.fillRect(0, 0, 900, 66); g.restore(); ['#FF5A1F', '#F4B400', '#8D9099'].forEach((q, i) => { g.fillStyle = q; g.beginPath(); g.arc(40 + i * 36, 33, 11, 0, TAU); g.fill(); });
      const R = mulberry32(k + 5);
      if (k === 0) { g.fillStyle = '#17181B'; g.fillRect(50, 110, 420, 40); for (let i = 0; i < 9; i++) { g.fillStyle = '#C9CACC'; g.fillRect(50, 190 + i * 44, 300 + R() * 200, 16); } g.fillStyle = '#FF5A1F'; g.fillRect(610, 110, 240, 200); g.fillStyle = '#E4E3DF'; g.fillRect(610, 336, 240, 230); }
      if (k === 1) for (let i = 0; i < 13; i++) { let x = 50 + (i % 4 ? 46 : 0) + (i % 3 === 2 ? 46 : 0); for (let j = 0; j < 4; j++) { const w = 40 + R() * 150; if (x + w > 850) break; g.fillStyle = ['#FF8A5B', '#8FD3A8', '#E7E8EA', '#7FB2FF'][Math.floor(R() * 4)]; g.fillRect(x, 100 + i * 39, w, 15); x += w + 18; } }
      if (k === 2) { for (let i = 0; i < 7; i++) { const h = 90 + [40, 90, 70, 150, 190, 170, 280][i]; g.fillStyle = i === 6 ? '#FF5A1F' : '#CFC6B8'; g.fillRect(70 + i * 112, 560 - h, 78, h); } g.fillStyle = '#17181B'; g.fillRect(70, 104, 260, 34); }
      const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8; const m = new T.Mesh(new T.PlaneGeometry(1.5, 1.5 * 620 / 900), new T.MeshStandardMaterial({ color: '#000000', emissive: '#fff', emissiveMap: tx, emissiveIntensity: .8, transparent: true, envMapIntensity: 0, map: tx, roughness: 1 })); m.castShadow = true; m.material.alphaTest = .5; D.scene.add(m); return m; });
    const L = laptop(), P = tablet(), P2 = tablet(), N = pen(), S1 = scale(), S2 = scale(); [L.G, P.G, P2.G, N, S1.G, S2.G].forEach(o => D.scene.add(o)); [L.G, P.G, P2.G, ...wins].forEach(o => { o.rotation.order = 'YXZ'; });
    // 笔记本桌面
    { const g = L.sc.getContext('2d'), gr = g.createLinearGradient(0, 0, 1520, 960); gr.addColorStop(0, '#FFB089'); gr.addColorStop(.5, '#F26A3A'); gr.addColorStop(1, '#8C2F2A'); g.fillStyle = gr; g.fillRect(0, 0, 1520, 960); g.fillStyle = 'rgba(255,240,225,.35)'; g.beginPath(); g.arc(1080, 700, 420, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,250,245,.25)'; g.beginPath(); g.arc(1180, 560, 250, 0, TAU); g.fill(); g.fillStyle = 'rgba(255,255,255,.85)'; g.fillRect(0, 0, 1520, 34); rr(g, 480, 880, 560, 60, 20); g.fill(); L.tx.needsUpdate = true; }
    const shelf = slab(6, 1.5, .045, .02, .008, std('#F4F3F0', { roughness: .7 })); shelf.castShadow = shelf.receiveShadow = true; D.scene.add(shelf);
    // 开场两张特写：用同一套模型先拍好，各一张（键盘和转轴；平板背面和笔尖）
    const shoot = (fn, c, r, tgt, off, d, fov) => {
      [L.G, P.G, P2.G, N, S1.G, S2.G, ...wins, shelf].forEach(o => { o.visible = false; }); fn();
      for (const l of [acc.key, acc.dome]) { const k = l.shadow.camera; k.left = k.bottom = -r; k.right = k.top = r; k.updateProjectionMatrix(); l.shadow.normalBias = .003; } acc.center.set(...c);
      acc.frame(0, () => { const cam = D.camera; cam.fov = fov; cam.clearViewOffset(); cam.position.set(tgt[0] + off[0], tgt[1] + off[1], tgt[2] + off[2]); cam.lookAt(...tgt); cam.updateProjectionMatrix(); return { focus: d, aperture: .012 }; });
      const o = mk(SHORT, SHORT); o.getContext('2d').drawImage(D.canvas, (D.canvas.width - Math.min(D.canvas.width, D.canvas.height)) / 2, (D.canvas.height - Math.min(D.canvas.width, D.canvas.height)) / 2, Math.min(D.canvas.width, D.canvas.height), Math.min(D.canvas.width, D.canvas.height), 0, 0, SHORT, SHORT); return o;
    };
    const FV = LAND ? 24 : 40;
    const ph = {
      lm: shoot(() => { L.G.visible = true; L.G.position.set(0, 0, 0); L.G.rotation.set(0, 0, 0); L.open(1.9); }, [.9, .2, -.5], 1.9, [.92, .2, -.62], [1.45, 1.5, 2.6], 3.3, FV),
      tm: shoot(() => { P.G.visible = N.visible = true; P.G.position.set(0, TH + .03, 0); P.G.rotation.set(0, .5, Math.PI); N.position.set(-.72, TH + .05, -.12); N.rotation.set(1.5, 0, .12); }, [-.5, .1, 0], 1.9, [-.55, .05, -.15], [-.9, 2.3, 2.5], 3.4, FV),
    };
    return { shelf, A, spec, ph, D, T, acc, L, P, P2, N, S1, S2, wins, LH, TH, TW, TD, LW, LD };
  },

  draw(ctx, t, s) {
    const { D, T, acc, L, P, P2, N, S1, S2, wins, spec, LH, TH, ph } = s, OR = '#FF5A1F', INK = '#17181B', F = "'Noto Sans SC'";
    const CUT = [1.6, 3.5, 6.75, 9.15, 11.4, 99], sh = CUT.findIndex((c, i) => t >= c && t < CUT[i + 1]), lt0 = sh < 0 ? t : t - CUT[sh];
    if (sh < 0) {                                                            // 开场：两张微距特写对开，占满画面
      const half = (im, x, y, w, h, fx, fy, k) => { const z = Math.max(w, h) * k, X = x + (w - z) * fx, Y = y + (h - z) * fy; ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip(); ctx.drawImage(im, X, Y, z, z); ctx.restore(); };
      const e = eOutExpo(inv(0, .7, t)), k = 1.03 + t * .035, T1 = (q, x, y, z, a, al) => { const p = eOutCubic(inv(a, a + .35, t)); ctx.save(); ctx.globalAlpha = p; ctx.font = `900 ${z}px 'Noto Sans SC'`; ctx.fillStyle = '#fff'; ctx.textAlign = al; ctx.fillText(q, x, y + (1 - p) * 26); ctx.restore(); };
      ctx.fillStyle = '#F0EFEB'; ctx.fillRect(0, 0, W, H);
      if (LAND) { half(ph.lm, -(1 - e) * 160, 0, 954, H, 0, .3, k); half(ph.tm, 966 + (1 - e) * 160, 0, 954, H, 1, .3, k); T1('轻薄本', 90, 190, 124, .12, 'left'); T1('平板 + 手写笔', 1850, 520, 92, .75, 'right'); }
      else { half(ph.lm, -(1 - e) * 160, 0, W, 954, .1, 0, k); half(ph.tm, (1 - e) * 160, 966, W, 954, .9, 0, k); T1('轻薄本', 72, 250, 150, .12, 'left'); T1('平板 + 手写笔', 1010, 1420, 96, .75, 'right'); }
      const c0 = cueAt(s.A, t); if (c0) { ctx.font = `700 ${LAND ? 50 : 58}px 'Noto Sans SC'`; ctx.textAlign = 'center'; const w = ctx.measureText(c0.text).width, y = LAND ? H - 58 : H - 118; ctx.fillStyle = '#F0EFEB'; ctx.fillRect(W / 2 - w / 2 - 34, y - (LAND ? 58 : 68), w + 68, LAND ? 82 : 94); ctx.fillStyle = '#17181B'; ctx.fillText(c0.text, W / 2, y); }
      return;
    }
    // 平板屏幕：一张产品草图，笔在上面圈改
    const inkP = sh === 3 ? inv(.55, 1.95, lt0) : sh === 4 ? 1 : 0;
    const paint = (sc, tx, on) => {
      const g = sc.getContext('2d'); g.fillStyle = on ? '#FFFDF8' : '#0c0c0e'; g.fillRect(0, 0, 960, 1320); if (on) {
        g.fillStyle = INK; g.fillRect(80, 100, 420, 42); g.fillStyle = '#C9C6BF'; for (let i = 0; i < 4; i++) g.fillRect(80, 178 + i * 38, [780, 720, 800, 460][i], 14);
        g.strokeStyle = '#17181B'; g.lineWidth = 9; g.lineJoin = g.lineCap = 'round'; g.strokeRect(200, 470, 560, 380); g.beginPath(); g.moveTo(130, 850); g.lineTo(830, 850); g.lineTo(900, 930); g.lineTo(60, 930); g.closePath(); g.stroke(); g.fillStyle = '#F1D9CB'; g.fillRect(240, 510, 480, 300);
        g.fillStyle = '#C9C6BF'; for (let i = 0; i < 6; i++) g.fillRect(80, 1010 + i * 38, [800, 760, 690, 800, 740, 380][i], 14); }
      return g;
    };
    const mark = [...circlePts(480, 660, 400, 60, -2.4, -2.4 + TAU * 1.04).map(([x, y]) => [x, 660 + (y - 660) * .62]), ...linePts(700, 900, 860, 1160, 14, 0, 2)];
    let tipAt = [480, 660]; { const g = paint(P.sc, P.tx, sh !== 1); if (inkP > 0) { g.strokeStyle = OR; g.lineWidth = 17; g.lineCap = g.lineJoin = 'round'; const e = drawPartial(g, mark.slice(0, 61), clamp(inkP / .75)); if (e) tipAt = e; if (inkP > .78) { const e2 = drawPartial(g, linePts(120, 1120, 640, 1120, 14, 5, 3), inv(.78, 1, inkP)); if (e2) tipAt = e2; } } P.tx.needsUpdate = true; }
    if (!s.p2) { paint(P2.sc, P2.tx, false); P2.tx.needsUpdate = true; s.p2 = 1; }
    const led = (S, v, u) => { const g = S.sc.getContext('2d'); g.fillStyle = '#0b0c0e'; g.fillRect(0, 0, 640, 150); g.fillStyle = '#fff'; g.font = `900 118px ${F}`; g.textAlign = 'right'; g.textBaseline = 'middle'; g.fillText(v, 520, 80); g.font = `700 64px ${F}`; g.fillText(u, 600, 92); S.tx.needsUpdate = true; };
    if (sh === 3) { const w = eOutExpo(inv(.05, .7, lt0)); led(S1, Math.round(spec.w.laptop_val * w).toLocaleString('en-US'), 'g'); led(S2, Math.round(spec.w.tablet_val * w), 'g'); }

    const cam = D.camera, set = (o, x, y, z, rx = 0, ry = 0, rz = 0) => { o.visible = true; o.position.set(x, y, z); o.rotation.set(rx, ry, rz); };
    const look = (tx, ty, tz, az, el, d, ox = 0, oy = 0, fov = LAND ? 24 : 30) => { cam.fov = fov; cam.position.set(tx + Math.sin(az) * Math.cos(el) * d, ty + Math.sin(el) * d, tz + Math.cos(az) * Math.cos(el) * d); cam.lookAt(tx, ty, tz); cam.setViewOffset(W, H, -ox * W, -oy * H, W, H); };
    const all = [L.G, P.G, P2.G, N, S1.G, S2.G, ...wins];
    { const q = sh === 1 ? 1.9 : 6.5; for (const l of [acc.key, acc.dome]) { const c = l.shadow.camera; c.left = c.bottom = -q; c.right = c.top = q; c.updateProjectionMatrix(); l.shadow.normalBias = sh === 1 ? .004 : .006; } if (sh === 1) acc.center.set(0, .2, .9); else acc.center.set(0, .4, 0); }   // 贴地特写把阴影贴图收到近处，边缘不起锯齿
    s.shelf.visible = false;
    acc.frame(t, x => {
      const lt = Math.max(0, x - CUT[sh]); all.forEach(o => { o.visible = false; });
      if (sh === 0) {                                                        // 两台机器登场：屏幕掀开，平板立起
        const op = lerp(.35, 1.92, eInOutCubic(inv(0, .95, lt))), up = eOutBack(inv(0, .8, lt), 1.1);
        if (LAND) { set(L.G, -1.75, 0, 0, 0, .42); set(P.G, 1.95, 1.17 * up + .02, -.1, lerp(0, 1.31, up), -.36, 0); set(N, 3.35, .05, .2, .0, 0, 0); N.rotation.set(-.12, 0, -.1); N.position.y = lerp(3.5, .05, eOutCubic(inv(.35, .9, lt))); look(.45, .95, 0, lerp(.16, -.06, smooth(0, 1.9, lt)), .2, lerp(12.6, 11.9, smooth(0, 1.9, lt)), .015, .05); }
        else { set(L.G, -.1, 0, -1.5, 0, .4); set(P.G, .0, .8 * up + .02, 1.55, lerp(0, .72, up), -.3); set(N, 1.35, .05, 1.9); N.rotation.set(-.12, 0, -.1); N.position.y = lerp(4, .05, eOutCubic(inv(.35, .9, lt))); look(0, .75, .1, lerp(.14, -.05, smooth(0, 1.9, lt)), .52, lerp(15.6, 14.9, smooth(0, 1.9, lt)), 0, .1); }
        L.open(op);
      } else if (sh === 1) {                                                 // 贴地侧看：厚度占满画面
        const d1 = lerp(.75, 0, eOutCubic(inv(.0, .5, lt))), d2 = lerp(1.2, 0, eOutCubic(inv(1.55, 2.05, lt)));
        const sp = LAND ? 1.64 : 1.62, zoom = LAND ? .1 : .1; L.open(0);
        set(L.G, LAND ? -sp : -1.3, LAND ? 0 : .52, 0); if (!LAND) { s.shelf.visible = true; s.shelf.position.set(-2.72, .475, .36); } set(P.G, sp - (LAND ? .56 : .92), d1, LAND ? -.12 : -.12); const in2 = LAND ? 0 : 1 - eOutCubic(inv(1.5, 2.0, lt)); set(P2.G, sp - (LAND ? .56 : .92) + in2 * 2.6, TH + .003 + (LAND ? d2 : .06 * (1 - eInCubic(inv(1.95, 2.08, lt)))) + (lt < 1.5 ? 9 : 0), -.12); // 竖版从右侧滑入，不从大数字后面落下
       
        look(LAND ? .05 : .02, .1, 1.06, lerp(.05, -.03, smooth(0, 3.2, lt)), .035, LAND ? 2.25 : 2.75, 0, LAND ? .14 : .235, LAND ? 24 : 30);
      } else if (sh === 2) {                                                 // 多窗口：窗口从屏幕里飞出来
        L.open(1.92); const px = LAND ? .9 : 0; set(L.G, px, 0, 0, 0, LAND ? -.5 : -.38);
        const ry = LAND ? -.5 : -.38; const TO = LAND ? [[-1.55, 1.95, .9], [.15, 2.25, 1.0], [-.6, 1.05, 1.55]] : [[-.75, 2.1, .7], [.75, 2.55, .5], [-.1, 1.35, 1.35]];
        wins.forEach((m, k) => { const p = eOutBack(inv(.12 + k * .2, .85 + k * .2, lt), 1.0), a = [0, 1.05, -1.2], b = TO[k]; if (p <= .001) return; const X = lerp(a[0], b[0], p), Y = lerp(a[1], b[1], p) + Math.sin(x * 1.6 + k * 2) * .02, Z = lerp(a[2], b[2], p); const c = Math.cos(ry), sn = Math.sin(ry); set(m, px + X * c + Z * sn, Y, -X * sn + Z * c, lerp(-.35, 0, p), ry, 0); m.scale.setScalar(lerp(.3, LAND ? 1.05 : .98, p)); });
        look(LAND ? .55 : 0, LAND ? 1.12 : 1.05, .1, LAND ? lerp(-.34, -.18, smooth(0, 2.4, lt)) : lerp(-.24, -.06, smooth(0, 2.4, lt)), .24, LAND ? 10.2 : 12.6, LAND ? .13 : 0, LAND ? .05 : -.035);
      } else if (sh === 3) {                                                 // 上秤 + 手写批注
        const y = .22, dp = eOutCubic(inv(0, .3, lt)); L.open(0);
        if (LAND) { set(S1.G, -2.35, 0, -1.7, 0, .16); set(L.G, -2.35, y + (1 - dp) * .5, -1.9, 0, .16); set(S2.G, 1.35, 0, .1, 0, -.08); set(P.G, 1.36, y + (1 - dp) * .5, -.12, 0, -.08 + Math.PI / 2); }
        else { set(S1.G, -.35, 0, -2.5, 0, .12); set(L.G, -.35, y + (1 - dp) * .5, -2.7, 0, .12); set(S2.G, .15, 0, .95, 0, -.08); set(P.G, .15, y + (1 - dp) * .5, .72, 0, -.08 + Math.PI / 2); }
        // 笔尖落在屏幕上的画点
        const u = (tipAt[0] / 960 - .5) * (s.TW - .16), v = (tipAt[1] / 1320 - .5) * (s.TW - .16) * 1320 / 960, a = P.G.rotation.y, wx = P.G.position.x + u * Math.cos(a) + v * Math.sin(a), wz = P.G.position.z - u * Math.sin(a) + v * Math.cos(a);
        const lift = (1 - smooth(.3, .55, lt)) * .5 + (inkP > .74 && inkP < .79 ? .1 : 0); set(N, wx, P.G.position.y + TH + lift, wz, .42, 0, -.62);
        look(LAND ? .15 : 0, .25, LAND ? -.25 : -.45, lerp(.1, -.04, smooth(0, 2.3, lt)), LAND ? .62 : .8, LAND ? 11.6 : 14.8, 0, LAND ? .03 : .075);
      } else {                                                               // 收尾：两台并排，各自的场景
        L.open(1.92); if (LAND) { set(L.G, -2.3, 0, 0, 0, .34); set(P.G, 2.35, 1.17, -.1, 1.31, -.3, 0); set(N, 3.7, .05, .2); N.rotation.set(-.12, 0, -.1); look(.35, .95, 0, lerp(-.05, .05, smooth(0, 3, lt)), .17, lerp(13.4, 12.9, smooth(0, 3, lt)), 0, .09); }
        else { set(L.G, 0, 0, -2.3, 0, .34); set(P.G, 0, .81, 2.0, .72, -.26, 0); set(N, 1.4, .05, 2.3); N.rotation.set(-.12, 0, -.1); look(0, .75, -.05, lerp(-.05, .05, smooth(0, 3, lt)), .56, lerp(17.4, 16.8, smooth(0, 3, lt)), 0, .115); }
      }
      cam.updateProjectionMatrix(); const d = cam.position.length(); return { focus: sh === 1 ? 1.5 : sh === 3 ? d - .2 : d, aperture: sh === 1 ? .004 : .035 };
    });
    ctx.drawImage(D.canvas, 0, 0, W, H);

    // ---------- 文字：瑞士海报式黑体，直接站在棚景上 ----------
    const tx = (str, x, y, sz, c = INK, al = 'left', wt = 900) => { ctx.font = `${wt} ${sz}px ${F}`; ctx.fillStyle = c; ctx.textAlign = al; ctx.textBaseline = 'alphabetic'; ctx.fillText(str, x, y); return ctx.measureText(str).width; };
    const pop = (a, fn) => { const p = eOutCubic(inv(a, a + .4, lt0)); if (p <= 0) return; ctx.save(); ctx.globalAlpha = Math.min(1, p * 1.5); ctx.translate(0, (1 - p) * 30); fn(p); ctx.restore(); };
    const unit = (v, u, x, y, sz, c, al = 'left') => { ctx.font = `900 ${sz}px ${F}`; const w = ctx.measureText(v).width; ctx.font = `700 ${sz * .34}px ${F}`; const w2 = ctx.measureText(u).width, x0 = al === 'left' ? x : al === 'center' ? x - (w + w2 + sz * .08) / 2 : x - w - w2 - sz * .08; tx(v, x0, y, sz, c); tx(u, x0 + w + sz * .08, y, sz * .34, c, 'left', 700); };
    if (sh === 0) {
      if (LAND) { pop(-1, () => tx('轻薄本', 150, 190, 118)); pop(-1, () => tx('平板 + 手写笔', 1770, 190, 118, INK, 'right')); pop(.5, () => tx('？', 860, 196, 150, OR, 'center')); }
      else { pop(-1, () => tx('轻薄本', 72, 230, 130)); pop(-1, () => tx('平板 + 手写笔', 72, 390, 130)); pop(.5, () => tx('？', 940, 392, 140, OR, 'center')); }
    } else if (sh === 1) {
      if (LAND) {
        pop(.15, () => { tx('轻薄本', 150, 250, 64); unit(spec.th.laptop_val.toFixed(1), 'mm', 142, 440, 200, INK); });
        pop(.45, () => { tx('平板', 1080, 250, 64); unit(spec.th.tablet_val.toFixed(1), 'mm', 1072, 440, 200, OR); });
        pop(2.0, () => tx('两台平板叠起来，也没它厚', 1080, 530, 48, INK, 'left', 700));
      } else {
        pop(.15, () => { tx('轻薄本', 72, 300, 84); unit(spec.th.laptop_val.toFixed(1), 'mm', 60, 560, 270, INK); });
        pop(.45, () => { tx('平板', 1008, 1040, 84, INK, 'right'); unit(spec.th.tablet_val.toFixed(1), 'mm', 1008, 1282, 250, OR, 'right'); });
        pop(2.0, () => tx('两台平板叠起来，也没它厚', W / 2, 1630, 60, INK, 'center', 700));
      }
    } else if (sh === 2) {
      const b = spec.bat, bar = (x, y, w, v, c, n, a) => pop(a, p => { ctx.fillStyle = c; ctx.fillRect(x, y, w * v / 15 * eOutCubic(inv(a, a + .8, lt0)), LAND ? 26 : 30); tx(n, x, y - 18, LAND ? 40 : 44, INK, 'left', 700); tx(v.toFixed(1) + ' h', x + w * v / 15, y - 18, LAND ? 44 : 50, c, 'right'); });
      if (LAND) { pop(.1, () => tx('多窗口', 120, 240, 130)); pop(1.25, () => tx('续航更长', 120, 520, 84)); bar(120, 640, 560, b.laptop_val, OR, '轻薄本', 1.4); bar(120, 770, 560, b.tablet_val, '#8B8A86', '平板', 1.55); }
      else { pop(.1, () => tx('多窗口', 72, 250, 160)); pop(1.25, () => tx('续航更长', 72, 1400, 80)); bar(72, 1490, 936, b.laptop_val, OR, '轻薄本', 1.4); bar(72, 1620, 936, b.tablet_val, '#8B8A86', '平板', 1.55); }
    } else if (sh === 3) {
      if (LAND) { pop(.1, () => tx('平板轻了一半', 120, 180, 112)); pop(.9, () => tx('还能随手画', 1800, 180, 112, OR, 'right')); }
      else { pop(.1, () => tx('平板轻了一半', 72, 230, 130)); pop(.9, () => tx('还能随手画', 72, 390, 130, OR)); }
    } else {
      if (LAND) {
        pop(.1, () => { tx('轻薄本', 150, 170, 92); tx('写长文、开多个窗口、整天不插电', 150, 236, 40, '#4a4a4c', 'left', 700); }); pop(.55, () => { tx('平板 + 手写笔', 1090, 170, 92, OR); tx('随身带、看图、手绘改稿', 1090, 236, 40, '#4a4a4c', 'left', 700); });
      } else {
        pop(.1, () => { tx('轻薄本', 72, 210, 112); tx('写长文、开多个窗口、整天不插电', 72, 284, 48, '#4a4a4c', 'left', 700); }); pop(.55, () => { tx('平板 + 手写笔', 72, 440, 112, OR); tx('随身带、看图、手绘改稿', 72, 514, 48, '#4a4a4c', 'left', 700); });
      }
    }
    // 字幕：棚景地面上的一行黑字
    const c = cueAt(s.A, t); if (c) { ctx.save(); ctx.globalAlpha = eOutCubic(clamp((t - c.t0) / .22)); tx(c.text, W / 2, LAND ? H - 58 : H - 118, LAND ? 50 : 58, INK, 'center', 700); ctx.restore(); }
  },
});
