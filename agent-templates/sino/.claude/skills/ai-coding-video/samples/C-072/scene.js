// C-072 爆炸图 / 剖面：Three.js 用代码搭一台圆柱形智能音箱，八层零件都有真实的倒角、织物编织、铜线圈和贴片元件；白棚里先看整机，再沿竖直方向逐层弹开，镜头推近电路板，标注引线从三维点投到屏幕，最后按原路合拢、灯环亮起。环境光遮蔽和浅景深由 post3d 一次后期完成。
// 风格提示词：用 3D 爆炸图风格：白底干净工作室光，物体先完整展示，再沿垂直方向一层一层爆开、每层旁边出现材料标注引线，镜头慢慢环绕，最后按原路合拢；需要看内部时改成剖面切开并叠加气流或热力颜色。
// 题材：3D 与实时图形 · 适合：建筑、硬件、数据中心
scene({
  id: 'C-072', name: '爆炸图 / 剖面', dur: 9, still: 4.2, libs: ['three'],
  fonts: ["700 60px 'Noto Sans SC'", "500 30px 'Noto Sans SC'", "22px 'JetBrains Mono'"],
  init() {
    const D = three3d({ shadows: true, fov: 26 }), T = D.THREE, sc = D.scene;
    sc.background = new T.Color('#E9EAEC');
    studioEnv(D, { top: '#ffffff', mid: '#c9ccd2', floor: '#a9acb3', bottom: '#8d9097', bars: [[.16, .06, 1, '#ffffff'], [.4, .03, .9, '#ffffff'], [.66, .08, .8, '#eaf1ff'], [.9, .05, .7, '#fff1e0']] });
    sc.environmentIntensity = .75;
    const key = new T.DirectionalLight('#fffaf2', 2.6); key.position.set(5, 9, 4); key.castShadow = true; key.shadow.mapSize.set(2048, 2048);
    Object.assign(key.shadow.camera, { left: -4, right: 4, top: 7, bottom: -4, far: 30 }); key.shadow.radius = 9; key.shadow.normalBias = .02; sc.add(key);
    const rim = new T.DirectionalLight('#dfe9ff', 1.2); rim.position.set(-6, 4, -5); sc.add(rim);
    const floor = new T.Mesh(new T.CircleGeometry(60, 64).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#E9EAEC', roughness: .9, envMapIntensity: .6 })); floor.receiveShadow = true; sc.add(floor);
    sc.fog = new T.Fog('#E9EAEC', 16, 34);
    const P = o => new T.MeshPhysicalMaterial(o), M = o => new T.MeshStandardMaterial(o);
    const brushed = texFrom(1024, 64, (g, w, h) => { const R = mulberry32(4); g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 900; i++) { g.fillStyle = `rgba(${R() < .5 ? '0,0,0' : '255,255,255'},${R() * .16})`; g.fillRect(0, R() * h, w, 1); } }, { srgb: false, ry: 6 });
    const alu = P({ color: '#D3D6DB', metalness: 1, roughness: .34, roughnessMap: brushed, clearcoat: .15 }), steel = M({ color: '#B9BDC4', metalness: 1, roughness: .22 });
    const black = M({ color: '#1D1E21', roughness: .55 }), rubber = M({ color: '#2B2C30', roughness: .95 }), copper = M({ color: '#C8743A', metalness: 1, roughness: .3 }), brass = M({ color: '#D2A850', metalness: 1, roughness: .28 });
    const lathe = (pts, mat, seg = 128) => new T.Mesh(new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), seg), mat);
    const box = (w, h, d, mat, x = 0, y = 0, z = 0, r = .02) => { const m = new T.Mesh(rboxGeo(w, h, d, r), mat); m.position.set(x, y, z); return m; };
    const cyl = (r, h, mat, x = 0, y = 0, z = 0, r2 = r, seg = 40) => { const m = new T.Mesh(new T.CylinderGeometry(r, r2, h, seg), mat); m.position.set(x, y, z); return m; };
    const layers = [], layer = (y0, label, spec, off, parts) => { const g = new T.Group(); g.add(...parts); g.traverse(c => { if (c.isMesh) c.castShadow = c.receiveShadow = true; }); sc.add(g); layers.push({ g, y0, label, spec, off }); };
    // 1 底座：硅胶环 + 铝托盘
    layer(0, '底座', '硅胶防滑圈', 0, [lathe([[0, .02], [.9, .02], [.95, .05], [.97, .1], [.95, .16], [.88, .18], [0, .18]], rubber), lathe([[.6, .181], [.86, .181], [.86, .21], [.6, .21]], alu)]);
    // 2 电池：三节圆柱电芯 + 支架
    { const ps = [cyl(.8, .05, black, 0, -.29, 0), cyl(.8, .04, black, 0, .29, 0)], wrap = texFrom(512, 256, (g, w, h) => { g.fillStyle = '#1C62C9'; g.fillRect(0, 0, w, h); g.fillStyle = '#F2F5FA'; g.fillRect(0, h * .62, w, h * .1); g.font = "700 54px 'JetBrains Mono'"; for (let i = 0; i < 2; i++) { g.fillText('3.7V', 40 + i * 256, h * .45); } });
      for (let i = 0; i < 3; i++) { const a = i / 3 * TAU + .5, x = Math.cos(a) * .4, z = Math.sin(a) * .4; ps.push(cyl(.29, .5, M({ map: wrap, roughness: .35 }), x, 0, z), cyl(.1, .05, steel, x, .33, z)); const p = cyl(.035, .6, brass, Math.cos(a + 1.05) * .7, 0, Math.sin(a + 1.05) * .7); ps.push(p); }
      layer(.53, '电池', '3 × 21700 电芯', .75, ps); }
    // 3 主板
    { const pcbT = texFrom(1024, 1024, (g, w, h) => { const R = mulberry32(12); g.fillStyle = '#0E5A3A'; g.fillRect(0, 0, w, h); g.strokeStyle = '#2C8C60'; g.lineWidth = 5; g.lineCap = 'round';
        for (let i = 0; i < 130; i++) { let x = Math.round(R() * 64) * 16, y = Math.round(R() * 64) * 16; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 3; k++) { const L = (2 + Math.floor(R() * 7)) * 16, d = Math.floor(R() * 8) * Math.PI / 4; x += Math.round(Math.cos(d)) * L; y += Math.round(Math.sin(d)) * L; g.lineTo(x, y); } g.stroke(); g.fillStyle = '#D8B45A'; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); g.fillStyle = '#0E5A3A'; g.beginPath(); g.arc(x, y, 4, 0, TAU); g.fill(); } });
      const top = new T.Mesh(new T.CircleGeometry(.86, 96).rotateX(-Math.PI / 2), M({ map: pcbT, roughness: .42, metalness: .15 })); top.position.y = .026;
      const ps = [cyl(.86, .05, M({ color: '#0B4A30', roughness: .5 }), 0, 0, 0, .86, 96), top], R = mulberry32(31), tan = M({ color: '#B79A6B', roughness: .5 }), ic = M({ color: '#17181B', roughness: .38 }), white = M({ color: '#E8E6DE', roughness: .5 });
      const chip = (x, z, w, d, n) => { ps.push(box(w, .055, d, ic, x, .062, z, .012)); for (let i = 0; i < n; i++) for (const sgn of [-1, 1]) { const u = (i + .5) / n - .5; ps.push(box(w / n * .5, .014, .05, steel, x + u * w * .94, .034, z + sgn * (d / 2 + .02), .004), box(.05, .014, d / n * .5, steel, x + sgn * (w / 2 + .02), .034, z + u * d * .94, .004)); } const dot = cyl(.015, .002, white, x - w * .36, .0905, z - d * .36); ps.push(dot); };
      chip(-.12, .06, .42, .42, 9); chip(.42, -.22, .22, .16, 4); chip(.3, .42, .24, .2, 5);
      const can = box(.3, .08, .26, steel, -.46, .066, -.32, .015); ps.push(can);
      for (let i = 0; i < 5; i++) { ps.push(cyl(.062, .16, M({ color: '#23252B', roughness: .35 }), .62 - i * .03, .1, .08 + i * .135 - .1), cyl(.05, .162, steel, .62 - i * .03, .1005, .08 + i * .135 - .1)); }
      for (let i = 0; i < 70; i++) { const a = R() * TAU, r = .28 + R() * .52, x = Math.cos(a) * r, z = Math.sin(a) * r; if (Math.abs(x + .12) < .3 && Math.abs(z - .06) < .3 || Math.abs(x + .46) < .2 && Math.abs(z + .32) < .18 || x > .5 && z > -.08 && z < .6 || Math.hypot(x - .42, z + .22) < .2 || Math.hypot(x - .3, z - .42) < .22) continue; const rot = R() < .5; ps.push(box(rot ? .05 : .026, .024, rot ? .026 : .05, R() < .5 ? tan : ic, x, .038, z, .005)); }
      ps.push(box(.24, .09, .1, steel, -.1, .07, -.72, .02)); for (let i = 0; i < 4; i++) { const a = i / 4 * TAU + .78; ps.push(cyl(.05, .07, brass, Math.cos(a) * .76, .04, Math.sin(a) * .76, .05, 6)); }
      layer(.92, '主板', '四核处理器', 1.55, ps); }
    // 4 分频导流锥
    layer(1.0, '导流锥', '360° 出声', 2.25, [lathe([[.84, 0], [.84, .04], [.62, .06], [.36, .12], [.16, .24], [.05, .36], [0, .38]], M({ color: '#2A2C31', roughness: .4, metalness: .3, side: T.DoubleSide })), ...[0, 1, 2].map(i => box(.04, .4, .05, black, Math.cos(i * 2.094) * .8, .2, Math.sin(i * 2.094) * .8))]);
    // 5 扬声器：盆架、纸盆、橡胶折环、磁钢、铜线圈
    { const ps = [lathe([[.12, .02], [.3, .04], [.6, .2], [.61, .21]], M({ color: '#3B3E45', roughness: .8, side: T.DoubleSide })), lathe([[.6, .21], [.63, .25], [.68, .265], [.73, .25], [.76, .21]], M({ color: '#141517', roughness: .5, side: T.DoubleSide })), lathe([[.75, .21], [.86, .215], [.86, .17], [.76, .16], [.42, -.12], [.3, -.14]], M({ color: '#8B8F97', metalness: 1, roughness: .36, side: T.DoubleSide })), lathe([[0, .13], [.08, .12], [.15, .07], [.17, .03]], P({ color: '#D9DCE1', metalness: 1, roughness: .18 })), cyl(.36, .16, M({ color: '#33353A', roughness: .4, metalness: .6 }), 0, -.24, 0, .36, 72), cyl(.38, .035, steel, 0, -.145, 0, .38, 72), cyl(.38, .035, steel, 0, -.335, 0, .38, 72)];
      for (let i = 0; i < 7; i++) { const c = new T.Mesh(new T.TorusGeometry(.2, .012, 8, 64).rotateX(Math.PI / 2), copper); c.position.y = -.1 + i * .02; ps.push(c); }
      for (let i = 0; i < 8; i++) { const a = i / 8 * TAU; ps.push(cyl(.025, .02, steel, Math.cos(a) * .81, .222, Math.sin(a) * .81, .025, 6)); }
      layer(1.46, '扬声器', '50 mm 全频单元', 3.45, ps); }
    // 6 织物网罩：真编织凹凸
    { const weave = (srgb) => texFrom(128, 128, (g, w) => { g.fillStyle = srgb ? '#5B5F67' : '#000'; g.fillRect(0, 0, w, w); const c = w / 4; for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const v = (x + y) % 2, X = x * c, Y = y * c, gd = v ? g.createLinearGradient(X, 0, X + c, 0) : g.createLinearGradient(0, Y, 0, Y + c); const lo = srgb ? '#3A3D43' : '#222', hi = srgb ? '#878C95' : '#fff'; gd.addColorStop(0, lo); gd.addColorStop(.5, hi); gd.addColorStop(1, lo); g.fillStyle = gd; g.fillRect(X + 1, Y + 1, c - 2, c - 2); } }, { srgb, rx: 84, ry: 20 });
      const cloth = M({ map: weave(true), bumpMap: weave(false), bumpScale: 1.1, roughness: 1, envMapIntensity: .5 }), pts = [[.95, 0], [1, .03], [1, 1.52], [.96, 1.55]];
      const inner = cyl(.96, 1.5, M({ color: '#26282C', roughness: .9, side: T.BackSide }), 0, .78, 0, .96, 96); inner.geometry = new T.CylinderGeometry(.96, .96, 1.5, 96, 1, true);
      layer(.2, '网罩', '声学织物', 6.75, [lathe(pts, cloth, 160), inner, lathe([[.93, 1.5], [1.012, 1.5], [1.012, 1.56], [.93, 1.56]], alu)]); }
    // 7 灯环
    const led = new T.MeshStandardMaterial({ color: '#CFF4FF', emissive: '#37C8FF', emissiveIntensity: 1, roughness: .4 });
    { const ps = [lathe([[.56, 0], [.84, 0], [.84, .035], [.56, .035]], M({ color: '#F1F2F4', roughness: .5 }))]; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; ps.push(box(.05, .02, .05, led, Math.cos(a) * .7, .045, Math.sin(a) * .7, .006)); } layer(1.75, '灯环', '24 颗 LED', 7.0, ps); }
    // 8 顶盖
    const halo = new T.Mesh(new T.TorusGeometry(.7, .018, 12, 160).rotateX(Math.PI / 2), led.clone()); halo.position.y = .093;
    layer(1.76, '顶盖', '阳极氧化铝', 7.75, [lathe([[0, 0], [.96, 0], [1.0, .02], [1.012, .05], [.995, .08], [.95, .092], [.94, .093], [.31, .093], [.3, .092], [.27, .075], [0, .07]], alu, 160), halo, ...[-1, 1].map(k => box(.13, .012, .022, M({ color: '#5C6068', roughness: .5 }), k * .47, .096, 0, .004)), box(.022, .012, .13, M({ color: '#5C6068', roughness: .5 }), .47, .096, 0, .004), cyl(.2, .012, M({ color: '#2B2D31', roughness: .3 }), 0, .076, 0, .2, 64)]);
    return { D, T, layers, led, halo: halo.material, PP: post3d(D, { ao: .85, aoR: .32, aoFar: 40, bloom: .3, thr: 1.15, exposure: .82, vig: .1, contrast: 1.04 }) };
  },
  draw(ctx, t, s) {
    const { D, T, layers, PP } = s, u = SHORT / 1080, n = layers.length;
    const ex = k => { const a = 1.5 + (n - 1 - k) * .13, b = 6.35 + k * .1; return eOutBack(clamp((t - a) / .95), .9) * (1 - eInOutCubic(clamp((t - b) / .85))); };
    const gap = LAND ? .52 : .66;
    layers.forEach((L, i) => { const e = ex(i); L.g.position.y = L.y0 + L.off * gap * e; L.g.rotation.y = .35 * e * Math.sin(i * 1.7) + (i === 2 ? .3 : 0); });
    const on = smooth(8.05, 8.35, t), hum = .85 + .15 * Math.sin(t * 9); s.halo.emissiveIntensity = lerp(.25, 5 * hum, on); s.led.emissiveIntensity = 1.2 + 3 * smooth(2.6, 3.2, t) * (1 - smooth(6.6, 7.4, t));
    // 机位：整机低角度 → 拉开看全部 → 推近主板 → 回到整机
    const cam = keyAt([[0, { a: .2, d: LAND ? 7.2 : 10.6, y: .98, h: .7 }], [1.5, { a: .5, d: LAND ? 7.8 : 11.4, y: .95, h: 1.2 }], [2.9, { a: .85, d: LAND ? 16.6 : 21, y: 3.15, h: 2.3 }], [4.6, { a: 1.15, d: LAND ? 16.2 : 20.4, y: 3.15, h: 2.7 }], [5.35, { a: 1.42, d: LAND ? 5.2 : 9.2, y: 1.72, h: 3.5 }], [6.3, { a: 1.62, d: LAND ? 4.8 : 8.7, y: 1.7, h: 3.3 }], [7.5, { a: 1.95, d: LAND ? 7.4 : 10.8, y: 1.02, h: 1.7 }], [9, { a: 2.2, d: LAND ? 6.6 : 9.8, y: 1.08, h: 1.55 }]], t);
    D.camera.position.set(Math.sin(cam.a) * cam.d, cam.y + cam.h, Math.cos(cam.a) * cam.d); D.camera.lookAt(0, cam.y, 0); const close = smooth(4.7, 5.3, t) * (1 - smooth(6.3, 6.9, t));
    D.scene.fog.near = cam.d + 7; D.scene.fog.far = cam.d + 26;
    D.camera.setViewOffset(W, H, LAND ? -W * .16 * close : 0, LAND ? 0 : H * .115 * close, W, H); D.camera.updateMatrixWorld();
    PP.render({ dof: 16 * close, focus: Math.hypot(cam.d, cam.h) - .3, range: 1.1 });
    ctx.drawImage(D.canvas, 0, 0, W, H);
    // 引线和标注：左右交替
    const v = new T.Vector3(), right = new T.Vector3().setFromMatrixColumn(D.camera.matrixWorld, 0);
    const k = smooth(2.5, 3.5, t) * (1 - smooth(4.45, 4.75, t));
    if (k > 0) layers.forEach((L, i) => {
      const side = i % 2 ? -1 : 1, q = eOutCubic(clamp(k * 2.2 - i * .15)); if (q <= 0) return;
      const mid = [.1, 0, .04, .15, 0, .78, .02, .05][i], rr_ = [.95, .7, .86, .5, .85, 1, .84, 1][i];
      v.set(0, L.g.position.y + mid, 0).addScaledVector(right, side * rr_).project(D.camera);
      const x = (v.x * .5 + .5) * W, y = (-v.y * .5 + .5) * H, lx = W / 2 + side * (LAND ? W * .17 : W * .245), ex_ = lerp(x, lx, q);
      ctx.globalAlpha = q; ctx.strokeStyle = ctx.fillStyle = '#26282C'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.arc(x, y, 5.5 * u, 0, TAU); ctx.fill(); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(ex_, y); ctx.stroke();
      ctx.textAlign = side > 0 ? 'left' : 'right'; const tx = lx + side * 14 * u;
      ctx.textBaseline = 'alphabetic'; ctx.font = `700 ${Math.round((LAND ? 38 : 40) * u)}px 'Noto Sans SC'`; ctx.fillText(L.label, tx, y + 4 * u);
      ctx.font = `500 ${Math.round((LAND ? 25 : 27) * u)}px 'Noto Sans SC'`; ctx.fillStyle = '#656A73'; ctx.fillText(L.spec, tx, y + 42 * u); ctx.globalAlpha = 1;
    });
    if (close > .02) { ctx.globalAlpha = close; const X = LAND ? W * .07 : W * .08, Y = LAND ? H * .5 : H * .915; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = '#26282C'; ctx.font = `700 ${(LAND ? 64 : 72) * u}px 'Noto Sans SC'`; ctx.fillText('一层板，管住声音', X, Y); ctx.fillStyle = '#50555E'; ctx.font = `500 ${(LAND ? 30 : 34) * u}px 'Noto Sans SC'`; ctx.fillText('处理器、功放和供电都在这里', X, Y + 54 * u); ctx.globalAlpha = 1; }
  }
});
