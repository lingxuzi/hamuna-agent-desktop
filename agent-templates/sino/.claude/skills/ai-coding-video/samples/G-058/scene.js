// G-058 剖开机器钻进微观：把一台厨下净水器立体剖开，镜头从水龙头一路钻到水泵、反渗透膜卷、膜的断面，直到水分子在聚酰胺链的缝隙里穿行，再退回来看两股水各走各的路
// 素材：生图（助手手写的 SVG 图标）；语音合成；配乐 CC0。结构按公开资料简化：聚酰胺层约 150 nm、没有规则圆孔、盐随浓水排走
scene({
  id: 'G-058',
  name: '剖开机器钻进微观',
  dur: 15,
  still: 9.9,
  libs: ['three'],
  fonts: ["900 60px 'Noto Sans SC'", "700 40px 'Noto Sans SC'"],
  text: '自来水怎样变成纯净水泵加压把推向反渗透膜这层只有约纳米厚没有筛网那样的圆孔分子能从缝隙里挤过去大部分溶解盐被挡下随浓排走聚酰胺支撑卷离链条相互缠结示意未按比例进',

  async init() {
    const A = await loadAssets(), ico = await loadImage('ro_diagram.svg');
    const D = three3d({ fov: 26, near: .05, far: 120 }), T = D.THREE;
    const acc = accum3d(D, { n: +(Q.get('n') || 9), key: { pos: [-4, 7, 7], size: 3, color: '#fff8ee', intensity: 1.7 }, dome: { color: '#e8f5ff', intensity: 1.2 }, center: [0, -1, 0], radius: 11, map: 2048, soft: +(Q.get('soft') || .7), ao: .72, exposure: 1.12, bloom: .14, bloomAt: 1.25, vignette: .08, shutter: .5, tone: .5, bias: -.0013, normalBias: .03 });
    studioEnv(D, { top: '#ffffff', mid: '#dcecf5', floor: '#c4dbe8', bottom: '#a9c8da', bars: [[.2, .08, 1, '#ffffff'], [.72, .05, .9, '#ffffff']] });
    D.scene.environmentIntensity = .7;
    const BG = '#DDEFF7'; D.scene.background = new T.Color(BG);
    const M = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .38, metalness: 0, ...o });
    const WHITE = M('#F7F9FA'), SH = M('#F4F8FA', { roughness: .6 }), CHROME = M('#D9E2E8', { metalness: .92, roughness: .16 }), NAVY = M('#1B5E8C'), CORAL = M('#FF7A5C'), WALL = M('#DCEEF6', { roughness: .9 }), CTR = M('#F3EEE6', { roughness: .5 });
    const glass = o => new T.MeshStandardMaterial({ color: '#EAF7FD', transparent: true, opacity: o, roughness: .06, metalness: 0, depthWrite: false, side: T.DoubleSide });
    const G1 = new T.Group(), G2 = new T.Group(), G3 = new T.Group(); D.scene.add(G1, G2, G3);
    const put = (g, geo, mat, x = 0, y = 0, z = 0, sh = 1) => { const m = new T.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = !!sh; m.receiveShadow = true; g.add(m); return m; };
    const crv = (pts, k = .22) => {                                          // 直管 + 圆弯头
      const P = pts.map(p => new T.Vector3(...p)), c = new T.CurvePath(); let a = P[0];
      for (let i = 1; i < P.length - 1; i++) { const d1 = P[i].clone().sub(P[i - 1]).normalize(), d2 = P[i + 1].clone().sub(P[i]).normalize(), p = P[i].clone().addScaledVector(d1, -k), q = P[i].clone().addScaledVector(d2, k); c.add(new T.LineCurve3(a, p)); c.add(new T.QuadraticBezierCurve3(p, P[i], q)); a = q; }
      c.add(new T.LineCurve3(a, P[P.length - 1])); return c;
    };
    // 水流贴图：一段段亮带，靠平移 offset 流动
    const flowTex = (a, b, dots) => { const tx = texFrom(512, 64, (g, w, h) => { const gr = g.createLinearGradient(0, 0, w, 0); gr.addColorStop(0, a); gr.addColorStop(.5, b); gr.addColorStop(1, a); g.fillStyle = gr; g.fillRect(0, 0, w, h); const R = mulberry32(4); if (dots) for (let i = 0; i < 26; i++) { g.fillStyle = '#FF7A5C'; g.beginPath(); g.arc(R() * w, R() * h, 7, 0, TAU); g.fill(); } g.fillStyle = 'rgba(255,255,255,.75)'; for (let i = 0; i < 9; i++) g.fillRect(R() * w, R() * h, 34 + R() * 40, 5); }); tx.wrapS = tx.wrapT = T.RepeatWrapping; return tx; };
    const flows = [];
    const pipe = (pts, kind, r = .11, sp = 1) => {
      const c = crv(pts), len = c.getLength(), tx = flowTex(...{ raw: ['#5FB4DE', '#8FD0EE', 1], pure: ['#7CCDF2', '#C5ECFC', 0], salt: ['#4E9CC6', '#6FB4D8', 1] }[kind]); tx.repeat.set(len / 1.3, 1);
      const w = put(G1, new T.TubeGeometry(c, Math.ceil(len * 26), r * .74, 16), new T.MeshStandardMaterial({ map: tx, roughness: .3, emissive: '#ffffff', emissiveMap: tx, emissiveIntensity: .16 })); const g = put(G1, new T.TubeGeometry(c, Math.ceil(len * 26), r, 20), glass(.26), 0, 0, 0, 0); g.renderOrder = 3; flows.push({ tx, sp }); return w;
    };
    const collar = (x, y, z, ax = 'y', r = .17) => { const m = put(G1, new T.CylinderGeometry(r, r, .13, 32), WHITE, x, y, z); if (ax === 'x') m.rotation.z = Math.PI / 2; };

    // ============ 一、厨房台面 + 剖开的净水器 ============
    put(G1, new T.PlaneGeometry(60, 40), WALL, 0, 0, -1.6, 0);
    put(G1, rboxGeo(30, .26, 3.2, .05, 3), CTR, 0, -.13, 0);
    const ST = 1.62, GX = .1;                                                 // 出水立管 x、水流 x
    put(G1, new T.TubeGeometry(crv([[ST, .1, 0], [ST, 2.75, 0], [GX, 2.75, 0], [GX, 2.15, 0]], .74), 160, .13, 28), CHROME);
    put(G1, new T.CylinderGeometry(.27, .31, .2, 40), CHROME, ST, .1, 0); put(G1, new T.CylinderGeometry(.165, .165, .22, 32), CHROME, GX, 2.12, 0);
    const lv = put(G1, new T.CapsuleGeometry(.06, .55, 6, 16), CHROME, ST + .34, .72, 0); lv.rotation.z = -1.05; put(G1, new T.CylinderGeometry(.18, .18, .34, 32), CHROME, ST, .72, 0);
    // 杯子
    const gp = [[0, .0], [.42, .0], [.5, 1.15], [.465, 1.15], [.39, .07], [0, .07]].map(p => new T.Vector2(...p)); const cup = put(G1, new T.LatheGeometry(gp, 64), glass(.34), GX, .005, 0, 0); cup.renderOrder = 6;
    const wat = put(G1, new T.CylinderGeometry(1, 1, 1, 64), new T.MeshStandardMaterial({ color: '#7CCDF2', roughness: .08, transparent: true, opacity: .72 }), GX, 0, 0, 0); wat.renderOrder = 4;
    const stream = put(G1, new T.CylinderGeometry(.075, .055, 1, 24, 24), new T.MeshStandardMaterial({ color: '#A9DFF7', roughness: .05, transparent: true, opacity: .85, emissive: '#9fdcf7', emissiveIntensity: .15 }), GX, 1, 0, 0); stream.geometry.translate(0, -.5, 0); stream.renderOrder = 5;
    // 机壳：前盖拿掉，只剩后板和四边
    const BX = .2, BW = 4.1, BT = -.62, BB = -4.75, BD = 1.7;
    put(G1, rboxGeo(BW, BT - BB, .12, .06, 4), SH, BX, (BT + BB) / 2, -.95); for (const s of [-1, 1]) put(G1, rboxGeo(.13, BT - BB, BD, .06, 4), WHITE, BX + s * BW / 2, (BT + BB) / 2, -.1); put(G1, rboxGeo(BW + .13, .13, BD, .06, 4), WHITE, BX, BT, -.1); put(G1, rboxGeo(BW + .13, .13, BD, .06, 4), WHITE, BX, BB, -.1);
    // 水泵：前面开窗，叶轮在转
    const PX = -.95, PY = -3.55; const vol = put(G1, new T.TorusGeometry(.5, .13, 20, 60), NAVY, PX, PY, .1); put(G1, new T.CylinderGeometry(.5, .5, .5, 48), NAVY, PX, PY, -.22).rotation.x = Math.PI / 2; const pw = put(G1, new T.CylinderGeometry(.45, .45, .06, 48), M('#8FD0EE', { roughness: .2 }), PX, PY, .06); pw.rotation.x = Math.PI / 2;
    const imp = new T.Group(); imp.position.set(PX, PY, .13); G1.add(imp); for (let k = 0; k < 6; k++) { const a = k / 6 * TAU, c = new T.QuadraticBezierCurve3(new T.Vector3(.06, 0, 0), new T.Vector3(.24, .02, 0), new T.Vector3(.36, .22, 0)), b = new T.Mesh(new T.TubeGeometry(c, 14, .036, 8), WHITE); b.rotation.z = a; b.castShadow = true; imp.add(b); } { const h = new T.Mesh(new T.CylinderGeometry(.1, .1, .14, 32), CORAL); h.rotation.x = Math.PI / 2; h.castShadow = true; imp.add(h); }
    // 反渗透膜壳：外壳剖开前半，膜卷一层层掀开
    const VX = .72, VT = -1.28, VB = -4.02, VH = VT - VB, VY = (VT + VB) / 2; const half = (r0, r1, h, a, mat, y = VY) => { const s = new T.Shape(); s.absarc(0, 0, r1, Math.PI * .5 - a, Math.PI * .5 + a, false); s.absarc(0, 0, r0, Math.PI * .5 + a, Math.PI * .5 - a, true); const g = new T.ExtrudeGeometry(s, { depth: h, bevelEnabled: false, curveSegments: 60 }); g.rotateX(-Math.PI / 2); g.translate(0, -h / 2, 0); return put(G1, g, mat, VX, y, -.05); };
    // half 的开口朝 +z：a = 半张角，从背面量起
    half(.56, .66, VH, 1.62, WHITE); const RC = ['#F7F9FA', '#7CCDF2', '#F2C879', '#7CCDF2', '#F2C879', '#7CCDF2', '#F2C879'];
    for (let k = 0; k < 7; k++) { const r1 = .53 - k * .058; half(r1 - .05, r1, VH - .16 - k * .24, 1.72 + k * .16, M(RC[k], { roughness: .5 }), VY); }
    put(G1, new T.CylinderGeometry(.095, .095, VH + .1, 32), M('#C5ECFC', { roughness: .2, emissive: '#7CCDF2', emissiveIntensity: .2 }), VX, VY, -.05);
    for (const y of [VT + .06, VB - .06]) put(G1, new T.CylinderGeometry(.7, .7, .16, 64), WHITE, VX, y, -.05);
    pipe([[-9, -3.55, .1], [-1.62, -3.55, .1]], 'raw', .13, 1.2); collar(-1.66, -3.55, .1, 'x', .2);
    pipe([[PX, -3.0, .1], [PX, -1.0, .1], [VX - .3, -1.0, .1], [VX - .3, -1.2, .1]], 'raw', .13, 2.2); collar(PX, -2.98, .1);
    pipe([[VX + .2, -4.1, .1], [VX + .2, -4.4, .1], [ST, -4.4, .1], [ST, 0, 0]], 'pure', .1, 1.2);
    pipe([[VX - .35, -4.1, .1], [VX - .35, -5.35, .1], [12, -5.35, .1]], 'salt', .13, 1.5); collar(VX - .35, -4.86, .1);

    // ============ 二、膜的断面：粗糙的聚酰胺薄层压在多孔支撑层上 ============
    { const N1 = 220, N2 = 90, g = new T.PlaneGeometry(14, 5, N1, N2); g.rotateX(-Math.PI / 2); const p = g.attributes.position; const h = (x, z) => fbm(x * 1.5 + 9, z * 1.5 + 3, 4) * .5; for (let i = 0; i < p.count; i++) p.setY(i, h(p.getX(i), p.getZ(i))); g.computeVertexNormals(); put(G2, g, M('#F2A65A', { roughness: .55 }), 0, 0, -2.5);
      const s = new T.Shape(); s.moveTo(-7, -.62); s.lineTo(7, -.62); for (let i = 120; i >= 0; i--) { const x = -7 + i / 120 * 14; s.lineTo(x, h(x, 2.5)); } const f = new T.ShapeGeometry(s); put(G2, f, M('#F7BE7E', { roughness: .6 }), 0, 0, .001); G2.userData.h = h;
      const c = mk(2048, 1024), q = c.getContext('2d'), R = mulberry32(8); q.fillStyle = '#EDF3F6'; q.fillRect(0, 0, 2048, 1024); for (let i = 0; i < 1500; i++) { const y = R() * 1024, r = 3 + (y / 1024) * 24 * R(); q.fillStyle = ['#C9DCE6', '#B4CEDB', '#D8E6ED'][i % 3]; q.beginPath(); q.ellipse(R() * 2048, y, r, r * (1 + R()), R(), 0, TAU); q.fill(); } const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
      put(G2, new T.PlaneGeometry(14, 7), new T.MeshStandardMaterial({ map: tx, roughness: .85 }), 0, -4.12, 0);
      const wq = put(G2, new T.PlaneGeometry(40, 30), new T.MeshBasicMaterial({ color: '#CDEBF8' }), 0, 6, -5.1, 0); wq.receiveShadow = false; }
    // 膜上方的水：水珠（小蓝球）与盐（珊瑚色）
    const R2 = mulberry32(21), inst = (g, geo, mat, n) => { const m = new T.InstancedMesh(geo, mat, n); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; g.add(m); return m; };
    const p2 = [...Array(150)].map((_, i) => ({ x: -7 + R2() * 14, z: -4 + R2() * 4.6, ph: R2(), sp: .35 + R2() * .3, salt: i % 5 === 0 }));
    const b2w = inst(G2, new T.SphereGeometry(.085, 20, 14), M('#3FA9DC', { roughness: .15 }), 150), b2s = inst(G2, new T.SphereGeometry(.13, 20, 14), CORAL, 150);

    // ============ 三、分子尺度：缠结的聚合物链，水分子绕着缝隙走 ============
    const R3 = mulberry32(77), chain = [], HY = 1.75, HX = 8.5; const cm = [M('#F2B36B', { roughness: .5 }), M('#F6CB93', { roughness: .5 }), M('#E89A4C', { roughness: .5 })];
    for (let i = 0; i < 62; i++) { let x = -HX + (i + R3()) / 62 * 2 * HX, y = (R3() - .5) * 2 * HY * .9, z = -1.9 + R3() * 2.9, a = R3() * TAU; const pts = []; for (let k = 0; k < 9; k++) { pts.push(new T.Vector3(x, y, z)); a += (R3() - .5) * 2.0; x += Math.cos(a) * .58; y += Math.sin(a) * .46; if (Math.abs(y) > HY) { y = Math.sign(y) * HY; a = -a; } z = clamp(z + (R3() - .5) * .7, -2, .95); } const c = new T.CatmullRomCurve3(pts, false, 'centripetal'); put(G3, new T.TubeGeometry(c, 90, .1, 10), cm[i % 3]); for (const q of c.getSpacedPoints(40)) chain.push(q); }
    // 苯环式的小节点，让链条有分子的样子
    { const nd = inst(G3, new T.SphereGeometry(.155, 18, 12), M('#D9813A', { roughness: .45 }), 330), m4 = new T.Matrix4(); for (let i = 0; i < 330; i++) { const p = chain[Math.floor(i * chain.length / 330)]; m4.makeTranslation(p.x, p.y, p.z); nd.setMatrixAt(i, m4); } }
    // 水分子路径：z=1.15 附近，逐步从链条推开
    const near = chain.filter(p => p.z > .1), paths = [...Array(26)].map((_, i) => {
      const x0 = -6.6 + (i + .2 + R3() * .6) / 26 * 13.2, z0 = .55 + R3() * .5, P = [...Array(61)].map((_, k) => new T.Vector3(x0 + Math.sin(k * .21 + i) * .25, 5 - k / 60 * 10, z0));
      for (let it = 0; it < 120; it++) { for (let k = 1; k < 60; k++) { const p = P[k]; for (const q of near) { const dx = p.x - q.x, dy = p.y - q.y, dz = p.z - q.z, d = Math.hypot(dx, dy, dz); if (d < .37 && d > 1e-4) { const f = (.37 - d) / d * .35; p.x += dx * f; p.z += Math.max(0, dz) * f * .8; } } } for (let k = 1; k < 60; k++) { P[k].x += ((P[k - 1].x + P[k + 1].x) / 2 - P[k].x) * .28; P[k].z += ((P[k - 1].z + P[k + 1].z) / 2 - P[k].z) * .28; } }
      return { c: new T.CatmullRomCurve3(P), ph: (i * .618034) % 1, r: R3() * TAU };
    });
    const NW = 26 * 2 + 26 * 6 + 8, wO = inst(G3, new T.SphereGeometry(.17, 24, 16), M('#2F9FD8', { roughness: .18 }), NW), wH = inst(G3, new T.SphereGeometry(.105, 20, 14), M('#FFFFFF', { roughness: .2 }), NW * 2), ion = inst(G3, new T.SphereGeometry(.27, 28, 18), M('#FF6A4A', { roughness: .25, emissive: '#FF6A4A', emissiveIntensity: .12 }), 40);
    const wq3 = put(G3, new T.PlaneGeometry(60, 40), new T.MeshBasicMaterial({ color: '#D6EFFA' }), 0, 0, -4, 0); wq3.receiveShadow = false;
    return { A, ico, D, T, acc, G1, G2, G3, flows, imp, wat, stream, p2, b2w, b2s, paths, wO, wH, ion, NW, HY, GX, ST, VX, VY, PX, PY, m4: new T.Matrix4() };
  },

  draw(ctx, t, s) {
    const { D, T, acc, G1, G2, G3, flows, imp, wat, stream, p2, b2w, b2s, paths, wO, wH, ion, HY, GX, ST, VX, PX, PY, m4 } = s, F = "'Noto Sans SC'", NV = '#0B3C61', CO = '#E8512F';
    const CUT = [0, 5.05, 7.65, 13.0], sh = t < CUT[1] ? 0 : t < CUT[2] ? 1 : t < CUT[3] ? 2 : 3, cam = D.camera, lt0 = t - CUT[sh];
    G1.visible = sh === 0 || sh === 3; G2.visible = sh === 1; G3.visible = sh === 2;
    D.scene.background.set(sh === 1 ? '#CDEBF8' : sh === 2 ? '#D6EFFA' : '#E6F4FA');
    if (sh === 1) acc.center.set(0, 0, -1); else if (sh === 2) acc.center.set(0, .5, 0); else acc.center.set(0, -1, 0);
    const look = (x, y, z, az, el, d, ox = 0, oy = 0) => { cam.fov = LAND ? 26 : 34; cam.position.set(x + Math.sin(az) * Math.cos(el) * d, y + Math.sin(el) * d, z + Math.cos(az) * Math.cos(el) * d); cam.lookAt(x, y, z); cam.setViewOffset(W, H, -ox * W, -oy * H, W, H); cam.updateProjectionMatrix(); };
    const v = new T.Vector3(), q = new T.Quaternion(), e = new T.Euler(), sc = new T.Vector3(1, 1, 1);
    const water = (i, x, y, z, a, b, k = 1) => { e.set(a, b, a * .7); q.setFromEuler(e); sc.setScalar(k); m4.compose(v.set(x, y, z), q, sc); wO.setMatrixAt(i, m4); for (const j of [0, 1]) { v.set((j ? 1 : -1) * .125 * k, -.1 * k, .02).applyQuaternion(q); m4.compose(v.add(new T.Vector3(x, y, z)), q, sc); wH.setMatrixAt(i * 2 + j, m4); } };
    acc.frame(t, x => {
      const lt = Math.max(0, x - CUT[sh]);
      if (G1.visible) {
        for (const f of flows) f.tx.offset.x = -x * f.sp * .55;
        imp.rotation.z = -x * 9;
        const lv = sh === 0 ? lerp(.12, .3, inv(0, 5, x)) : lerp(.34, .86, smooth(0, 2, lt)); const r = lerp(.4, .48, lv / 1.15); wat.scale.set(r, lv, r); wat.position.y = .085 + lv / 2; stream.scale.set(1 + Math.sin(x * 30) * .04, 2.03 - .085 - lv, 1 + Math.cos(x * 27) * .04); stream.position.y = 2.03;
      }
      if (sh === 0) {                                                        // 从龙头一路往下，追着水走进膜壳
        const K = a => keyAt(a, x);
        const cx = K(LAND ? [[0, .95], [1.5, .8], [2.7, -.55], [3.6, -.1], [5.05, VX]] : [[0, .8], [1.5, .7], [2.7, -.75], [3.6, -.1], [5.05, VX]]), cy = K([[0, 1.55], [1.5, 1.35], [2.7, -3.3], [3.7, -2.5], [5.05, -2.5]]), d = K(LAND ? [[0, 8.2], [1.5, 7.6], [2.7, 5.4], [3.7, 8.2], [4.5, 5.2], [5.05, .75]] : [[0, 9.4], [1.5, 8.8], [2.7, 6.2], [3.7, 9.4], [4.5, 5.6], [5.05, .75]]);
        look(cx, cy, 0, K([[0, -.34], [2.7, -.2], [3.7, .22], [5.05, .0]]), K([[0, .06], [2.7, .1], [5.05, 0]]), d, LAND ? keyAt([[0, .16], [1.5, .15], [2.7, .02], [5.05, 0]], x) : 0, 0);
        return { focus: d, aperture: d > 3 ? .05 : 0 };
      }
      if (sh === 3) { const d = LAND ? lerp(18.6, 19.4, smooth(0, 2, lt)) : lerp(16.6, 17.2, smooth(0, 2, lt)); look(LAND ? 1.9 : .3, LAND ? -1.25 : -1.25, 0, LAND ? -.2 : -.16, .05, d, 0, LAND ? .0 : .045); return { focus: d, aperture: .03 }; }
      if (sh === 1) {
        let a = 0, b = 0; const h = G2.userData.h; p2.forEach((p, i) => { const u = (p.ph + x * p.sp * .5) % 1; let y, X = p.x + x * .5; X = ((X + 7) % 14 + 14) % 14 - 7; if (p.salt) y = .75 + p.ph * 3 + Math.sin(x * 2 + i) * .1; else y = lerp(4.6, .1, u); y = Math.max(y, h(X, p.z + 2.5) + (p.salt ? .3 : .06)); m4.makeTranslation(X, y, p.z); if (p.salt) b2s.setMatrixAt(b++, m4); else b2w.setMatrixAt(a++, m4); });
        b2w.count = a; b2s.count = b; b2w.instanceMatrix.needsUpdate = b2s.instanceMatrix.needsUpdate = true;
        const go = eInCubic(inv(1.75, 2.6, lt)), d = lerp(lerp(LAND ? 10.4 : 12.4, LAND ? 9.2 : 11, eOutCubic(inv(0, 1.8, lt))), .7, go); look(lerp(0, .3, go), lerp(LAND ? .1 : -.1, -.2, go), 0, lerp(-.22, 0, smooth(0, 2.4, lt)), lerp(.24, .04, go), d); return { focus: d, aperture: .05 * (1 - go) };
      }
      // 分子
      let n = 0; for (let k = 0; k < 2; k++) for (const p of paths) { let u = (p.ph + k * .5 + x * .115) % 1; const y0 = 5 - u * 10; const pt = p.c.getPoint(u); water(n++, pt.x + Math.sin(x * 7 + p.r) * .03, pt.y, pt.z + .02, p.r + x * 2.1, p.r * 2 + x * 1.4, .92); }
      let c = 0; for (let i = 0; i < 40; i++) {                              // 水合离子：外面裹一圈水，比缝隙大，在膜面弹一下、顺着水流走
        const r = hash1(i * 7.3), r2 = hash1(i * 3.1 + 5), T0 = 5.2, u = ((x * .8 + i * T0 / 26) % T0) / T0, X = lerp(-9, 9, u) + (r2 - .5) * .5, bob = Math.abs(Math.sin(u * Math.PI * (2 + i % 2) + r * 3)), Y = HY + .78 + bob * (.5 + r2 * .9) + (i % 4) * .2, Z = -.9 + (i % 5) * .42;
        if (i >= 26) continue; m4.makeTranslation(X, Y, Z); ion.setMatrixAt(c++, m4); for (let j = 0; j < 6; j++) { const a = j / 6 * TAU + x * .9 + i, g = .5; water(n++, X + Math.cos(a) * g, Y + Math.sin(a) * g * .92, Z + Math.sin(a * 2 + i) * .22, a, i + j, .72); }
      }
      wO.count = n; wH.count = n * 2; ion.count = c; wO.instanceMatrix.needsUpdate = wH.instanceMatrix.needsUpdate = ion.instanceMatrix.needsUpdate = true;
      const S2 = LAND ? 1 : 1.42, d = keyAt([[7.65, 3.4 * S2], [8.6, 7.4 * S2], [10.9, 8.6 * S2], [11.8, 10.6 * S2], [13, 11.4 * S2]], x), cy = keyAt([[7.65, -.1], [9.2, -.1], [10.9, .1], [11.8, 1.95], [13, 2.05]], x), go = eInCubic(inv(12.35, 13, x));
      look(lerp(-.9, .9, inv(7.65, 13, x)) + go * 3.2, cy, .2, lerp(-.16, .14, inv(7.65, 13, x)), .1, d); return { focus: d - .5, aperture: .07 };
    });
    ctx.drawImage(D.canvas, 0, 0, W, H);

    // 竖屏分子段：标题和字幕底下垫一层水色，分子在字后面淡出
    if (!LAND) {
      const veil = (p, y0, y1, a) => { if (p <= 0) return; const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(226,242,250,${a})`); g.addColorStop(.72, `rgba(226,242,250,${a})`); g.addColorStop(1, 'rgba(226,242,250,0)'); ctx.save(); ctx.globalAlpha = p; ctx.fillStyle = g; ctx.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); ctx.restore(); };
      const on = Math.max(smooth(5.2, 5.5, t) * (1 - smooth(6.85, 7.05, t)), smooth(7.85, 8.2, t) * (1 - smooth(12.75, 12.95, t)));
      veil(on, 0, 500, .93); veil(on, H, H - 280, .9);
    }

    // ---------- 标注 ----------
    const pj = (x, y, z) => { const p = new T.Vector3(x, y, z).project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; };
    const tx = (q0, x, y, z, c = NV, al = 'left', wt = 900, st = 0) => { ctx.font = `${wt} ${z}px ${F}`; ctx.textAlign = al; ctx.textBaseline = 'alphabetic'; if (st) { ctx.lineJoin = 'round'; ctx.lineWidth = st; ctx.strokeStyle = '#F4FBFE'; ctx.strokeText(q0, x, y); } ctx.fillStyle = c; ctx.fillText(q0, x, y); };
    const show = (a, b, fn) => { const p = eOutCubic(inv(a, a + .35, t)) * (1 - inv(b, b + .18, t)); if (p <= 0) return; ctx.save(); ctx.globalAlpha = p; fn(p); ctx.restore(); };
    const lead = (x0, y0, x1, y1, p) => { ctx.strokeStyle = NV; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(lerp(x0, x1, p), lerp(y0, y1, p)); ctx.stroke(); ctx.fillStyle = NV; ctx.beginPath(); ctx.arc(x0, y0, 9, 0, TAU); ctx.fill(); };
    show(.15, 1.55, () => { if (LAND) { tx('自来水', 130, 300, 150); tx('怎样变成纯净水', 130, 430, 96); } else { tx('自来水', 72, 300, 190); tx('怎样变成纯净水', 72, 440, 116); } });
    show(2.45, 3.05, () => { const [x, y] = pj(PX, PY + .6, .3); tx('水泵加压', x + (LAND ? 150 : 0), y - (LAND ? 40 : 90), LAND ? 84 : 92, NV, LAND ? 'left' : 'center', 900, 16); });
    show(3.6, 4.45, () => { const [x, y] = pj(VX, -1.2, .6); tx('反渗透膜卷', LAND ? x + 210 : W / 2, LAND ? y + 60 : 260, LAND ? 84 : 116, NV, LAND ? 'left' : 'center', 900, 16); });
    show(5.35, 6.85, p => {                                                  // 膜厚
      const X = LAND ? .5 : .75, a = pj(X, .3, .02), b = pj(X, -.62, .02); ctx.strokeStyle = NV; ctx.lineWidth = 7; ctx.beginPath(); for (const e2 of [a, b]) { ctx.moveTo(e2[0] - 24, e2[1]); ctx.lineTo(e2[0] + 24, e2[1]); } ctx.moveTo(...a); ctx.lineTo(...b); ctx.stroke();
      if (LAND) { tx('约 150 纳米', a[0] + 60, (a[1] + b[1]) / 2 + 34, 104, NV, 'left', 900, 0); const c = pj(-2.0, -.16, 0), d = pj(-2.0, -1.35, 0); tx('聚酰胺层', c[0], c[1] + 26, 68, NV, 'center'); tx('多孔支撑层', d[0], d[1] + 20, 60, '#3D6C88', 'center', 700, 14); }
      else { tx('约 150 纳米', W / 2, 330, 150, NV, 'center'); ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(a[0], 372); ctx.stroke(); const c = pj(-.7, -.16, 0), d = pj(0, -1.7, 0); tx('聚酰胺层', c[0], c[1] + 26, 66, NV, 'center'); tx('多孔支撑层', d[0], d[1] + 20, 72, '#3D6C88', 'center', 700, 14); }
    });
    const T1 = LAND ? [110, 170, 92] : [72, 290, 112];
    show(8.0, 9.3, () => tx('没有圆孔，只有缠结的链', T1[0], T1[1], LAND ? T1[2] : 86, NV, 'left', 900, 20));
    show(9.55, 11.3, () => tx('水分子挤过缝隙', T1[0], T1[1], T1[2], '#0C78B4', 'left', 900, 20));
    show(11.6, 12.75, () => tx('溶解的盐被挡下', T1[0], T1[1], T1[2], CO, 'left', 900, 20));
    if (sh === 3) {
      const ic = (k, x, y, z) => ctx.drawImage(s.ico, k * s.ico.width / 3, 0, s.ico.width / 3, s.ico.height, x, y, z, z);
      show(13.2, 99, () => { if (LAND) { ic(1, 1180, 150, 170); tx('纯净水', 1370, 270, 116); } else { ic(1, 60, 96, 150); tx('纯净水', 226, 212, 116); } });
      show(13.45, 99, () => { const b = pj(3.2, -5.35, .1); if (LAND) { ic(2, 1180, b[1] - 260, 170); tx('盐随浓水排走', 1350, b[1] - 140, 78, CO); } else { ic(2, 420, H - 330, 130); tx('盐随浓水排走', 1010, H - 238, 74, CO, 'right'); ctx.clearRect(0, 0, 0, 0); } });
    }
    // 钻进下一层时穿过一层水色
    for (const [c, col] of [[5.05, '#8FD0EE'], [7.65, '#F2B36B'], [13.0, '#C9E9F7']]) { const a = 1 - Math.abs(t - c) / .24; if (a > 0) { ctx.save(); ctx.globalAlpha = smooth(0, 1, clamp(a * 1.35)); ctx.fillStyle = col; ctx.fillRect(0, 0, W, H); ctx.restore(); } }
    // 字幕：深蓝字、浅色描边，跟着水往下落一点
    const c = cueAt(s.A, t); if (c) { const p = eOutCubic(clamp((t - c.t0) / .22)); ctx.save(); ctx.globalAlpha = p; tx(c.text, W / 2, (LAND ? H - 56 : H - 110) - (1 - p) * 20, LAND ? 52 : 60, NV, 'center', 700, 16); ctx.restore(); }
  },
});
