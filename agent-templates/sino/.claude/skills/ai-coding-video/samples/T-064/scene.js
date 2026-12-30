// T-064 现场复原：右转的送货车和直行的电动车差点撞上，先俯视按原速放一遍，再倒回去，坐到司机和骑车人的位置各看一遍，画出盲区，最后对照「早一秒刹车」
// 素材：数据 site.json（虚构的路口、车身尺寸、行进线、刹车条件）；旁白；配乐 CC0
// 做法：一份三维场景、一条时间线。两辆车的位置只由推演时刻 T 决定；看不看得见由 seen() 算：司机眼睛到人的连线碰没碰到车身板件，或者在不在后视镜的反射范围里。
//       黄色盲区是同一个 seen() 在车周围逐点算出来的，三个视角和间距数字都用这同一份数据
scene({
  id: 'T-064', name: '现场复原', dur: 31.5, still: 13.6,
  libs: ['three'],
  fonts: ["900 60px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "400 30px 'Noto Sans SC'", "700 40px 'JetBrains Mono'"],
  text: '给定货约公里时电动车0123456789/路口那三秒现场复原按给定条件推演不判责任虚构俯视司机骑车人视角原速慢放倒回送货车电动盲区里看得见不后镜窗被挡住早一刹停间距米实际换个位置到的样进出',

  async init() {
    const A = await loadAssets(), B = JSON.parse(await loadText('site.json')), RAD = Math.PI / 180;
    const vn = B.van, bk = B.bike, EYE = B.eye, MR = B.mirror;

    // ================= 推演：位置只由时刻决定 =================
    const run = (v, t, tb, a) => { if (t < tb) return v * t; const u = Math.min(t - tb, v / a); return v * tb + v * u - a * u * u / 2; };
    const vanAt = s => { if (s < 0) return { x: 0, y: s, h: 0 }; const a = Math.min(s / vn.radius, Math.PI / 2); return { x: vn.radius * (1 - Math.cos(a)), y: vn.radius * Math.sin(a), h: a }; };
    const loc = (p, V) => { const dx = p[0] - V.x, dy = p[1] - V.y; return [dx * Math.sin(V.h) + dy * Math.cos(V.h), dx * Math.cos(V.h) - dy * Math.sin(V.h)]; };   // 世界 → 车身 [前, 右]
    const wor = (f, r, V) => [V.x + f * Math.sin(V.h) + r * Math.cos(V.h), V.y + f * Math.cos(V.h) - r * Math.sin(V.h)];
    // 从 a 到 b 的连线碰到哪块板：返回碰到的比例（0–1），没碰到返回 null
    const hit = (a, b) => { let best = null; for (const p of B.panels) { let t0 = 0, t1 = 1; [p.f, p.r, p.z].forEach(([lo, hi], i) => { const d = b[i] - a[i]; if (Math.abs(d) < 1e-9) { if (a[i] < lo || a[i] > hi) t1 = -1; return; } let u = (lo - a[i]) / d, w = (hi - a[i]) / d; if (u > w) [u, w] = [w, u]; t0 = Math.max(t0, u); t1 = Math.min(t1, w); }); if (t0 <= t1 && (best === null || t0 < best)) best = t0; } return best; };
    const seen = (f, r, z) => {                              // 'W' 直接看得见，'M' 在后视镜里，'' 看不见
      if (hit(EYE, [f, r, z]) === null) return 'W';
      const m = MR.at, b = Math.atan2(r - m[1], f - m[0]) / RAD, bl = Math.atan2(-r - m[1], f - m[0]) / RAD, q = v => { v = (v + 360) % 360; return v >= MR.from && v <= MR.to; };
      return (r > 1 && q(b)) || (r < -1 && q(bl)) ? 'M' : '';
    };
    const K = { tin: null, tout: null, tb: null, tbb: null };
    { let ty = null; for (let i = 0; i < 1500; i++) { const t = i / 250, V = vanAt(vn.s0 + vn.speed * t), [f, r] = loc([bk.x, bk.y0 + bk.speed * t], V), s = seen(f, r, bk.look); if (ty === null && V.h >= bk.yaw * RAD) ty = t; if (K.tin === null && !s) { K.tin = t; K.yaw = V.h / RAD; } if (K.tin !== null && K.tout === null && s === 'W') K.tout = t; } K.tb = K.tout + vn.react; K.tbb = ty + bk.react; K.end = Math.max(K.tb + vn.speed / vn.brake, K.tbb + bk.speed / bk.brake); }
    const pose = (t, early = 0) => ({ V: vanAt(vn.s0 + run(vn.speed, t, K.tb - early, vn.brake)), b: [bk.x, bk.y0 + run(bk.speed, t, K.tbb, bk.brake)], braking: t >= K.tb - early, bbraking: t >= K.tbb, vs: vn.speed * clamp(1 - (t - K.tb + early) * vn.brake / vn.speed), bs: bk.speed * clamp(1 - (t - K.tbb) * bk.brake / bk.speed), s: run(vn.speed, t, K.tb - early, vn.brake) });
    // 两车外形之间最近的一对点
    const near = P => { let g = 1e9, q = null; for (let i = -10; i <= 10; i++) for (const e of [[-bk.wid / 2, i / 10 * bk.len / 2], [bk.wid / 2, i / 10 * bk.len / 2], ...(i >= -3 && i <= 3 ? [[i / 3 * bk.wid / 2, bk.len / 2], [i / 3 * bk.wid / 2, -bk.len / 2]] : [])]) { const w = [P.b[0] + e[0], P.b[1] + e[1]], [f, r] = loc(w, P.V), cf = clamp(f, vn.rear, vn.front), cr = clamp(r, -vn.half, vn.half), d = Math.hypot(f - cf, r - cr); if (d < g) { g = d; q = [wor(cf, cr, P.V), w]; } } return { g, q }; };
    K.gap = Math.min(...[...Array(120)].map((_, i) => near(pose(K.end * i / 119)).g)); K.gapE = Math.min(...[...Array(120)].map((_, i) => near(pose(K.end * i / 119, 1)).g)); K.rest = near(pose(K.end)).g; K.restE = near(pose(K.end, 1)).g;
    console.log('推演 ' + JSON.stringify(K));

    // ================= 三维场景 =================
    const D = three3d({ fov: 34, near: .12, far: 900 }), T = D.THREE, V3 = (x, y, z) => new T.Vector3(x, y, z);
    const SKY = '#BFD6E4';
    const acc = accum3d(D, { n: +(Q.get('n') || 4), key: { pos: [-5, 8, 5.5], size: .7, color: '#fff0d8', intensity: 2.7 }, dome: { color: '#dbe8f5', intensity: 1.0 }, center: [3, 0, -3], radius: 26, map: 1536, soft: .35, ao: .4, exposure: 1.06, bloom: .1, bloomAt: 1.4, vignette: .14, shutter: .35, tone: .5, bias: -.0006, normalBias: .03 });
    const sky = new T.HemisphereLight('#dcebf7', '#9c9a90', 1.15); D.scene.add(sky); D.scene.background = new T.Color(SKY); D.scene.fog = new T.Fog(SKY, 60, 230);
    const L = (c, o = {}) => new T.MeshLambertMaterial({ color: c, ...o }), bx = new T.BoxGeometry(1, 1, 1);
    const box = (par, m, x, y, z, w, h, d, sh = true) => { const o = new T.Mesh(bx, m); o.position.set(x, y, z); o.scale.set(w, h, d); o.castShadow = o.receiveShadow = sh; par.add(o); return o; };
    const rbox = (par, m, x, y, z, w, h, d, r = .06) => { const o = new T.Mesh(rboxGeo(w, h, d, r, 3), m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; par.add(o); return o; };
    const rod = (par, m, a, b, r, r2 = r) => { const A3 = V3(...a), B3 = V3(...b), d = B3.clone().sub(A3), o = new T.Mesh(new T.CylinderGeometry(r2, r, d.length(), 14), m); o.position.copy(A3).addScaledVector(d, .5); o.quaternion.setFromUnitVectors(V3(0, 1, 0), d.normalize()); o.castShadow = o.receiveShadow = true; par.add(o); for (const [p, q] of [[A3, r], [B3, r2]]) { const s = new T.Mesh(new T.SphereGeometry(q, 14, 10), m); s.position.copy(p); s.castShadow = true; par.add(s); } return o; };
    // 地面：x −30…42，y −36…42（世界坐标 x 向东、y 向北；三维里 z = −y）
    const PX = 46, X0 = -30, Y1 = 42, gw = 72, gh = 78, gc = mk(gw * PX, gh * PX), g = gc.getContext('2d');
    { const X = x => (x - X0) * PX, Y = y => (Y1 - y) * PX, R = (c, a, b, x2, y2) => { g.fillStyle = c; g.fillRect(X(a), Y(y2), (x2 - a) * PX, (y2 - b) * PX); };
      const E0 = 4.6, E1 = 19, W0 = -9.8, W1 = 6;                                         // 东西路 y 4.6–19，南北路 x −9.8–6
      R('#CFCBC2', X0, -36, 42, Y1); g.strokeStyle = 'rgba(90,86,78,.16)'; g.lineWidth = 2; for (let x = X0; x < 42; x += .6) { g.beginPath(); g.moveTo(X(x), 0); g.lineTo(X(x), gc.height); g.stroke(); } for (let y = -36; y < Y1; y += .6) { g.beginPath(); g.moveTo(0, Y(y)); g.lineTo(gc.width, Y(y)); g.stroke(); }
      const road = grow => { g.beginPath(); const r = 4, p = grow; g.rect(X(W0 - p), 0, (W1 - W0 + 2 * p) * PX, gc.height); g.rect(0, Y(E1 + p), gc.width, (E1 - E0 + 2 * p) * PX); g.fill();
        for (const [cx, cy, sx, sy] of [[W1, E0, 1, -1], [W1, E1, 1, 1], [W0, E0, -1, -1], [W0, E1, -1, 1]]) { g.beginPath(); g.moveTo(X(cx + sx * r), Y(cy + sy * p)); g.quadraticCurveTo(X(cx + sx * p), Y(cy + sy * p), X(cx + sx * p), Y(cy + sy * r)); g.lineTo(X(cx - sx * .3), Y(cy + sy * r)); g.lineTo(X(cx - sx * .3), Y(cy - sy * .3)); g.lineTo(X(cx + sx * r), Y(cy - sy * .3)); g.closePath(); g.fill(); } };
      g.fillStyle = '#EDEAE2'; road(.22); g.fillStyle = '#5B6067'; road(0);
      const im = g.getImageData(0, 0, gc.width, gc.height), rn = mulberry32(3); for (let i = 0; i < im.data.length; i += 4) { const v = (rn() - .5) * 13; im.data[i] += v; im.data[i + 1] += v; im.data[i + 2] += v; } g.putImageData(im, 0, 0);
      // 非机动车道：铺成蓝绿色
      const BL = 'rgba(58,122,124,.72)'; R(BL, 3.1, -36, 5.9, .6); R(BL, 3.1, 23, 5.9, Y1); for (let y = .6; y < 23; y += 1.2) R('rgba(58,122,124,.5)', 3.1, y, 5.9, y + .6);
      const WH = '#F2F1EA', YL = '#E9B63A';
      for (const [a, b] of [[-36, -10.6], [23, Y1]]) { R(YL, -2.05, a, -1.93, b); R(YL, -1.83, a, -1.71, b); R(WH, 1.86, a, 1.98, b); R(WH, 2.96, a, 3.08, b); R(WH, -5.9, a, -5.78, b); for (let y = a; y < b; y += 1.4) { g.save(); g.beginPath(); g.rect(X(2.02), Y(b), .9 * PX, (b - a) * PX); g.clip(); g.strokeStyle = WH; g.lineWidth = .13 * PX; g.beginPath(); g.moveTo(X(2.0), Y(y)); g.lineTo(X(2.95), Y(y + .8)); g.stroke(); g.restore(); } }
      for (const [a, b] of [[X0, -14], [14.6, 42]]) { R(YL, a, 11.72, b, 11.84); R(YL, a, 11.94, b, 12.06); R(WH, a, 7.6, b, 7.72); R(WH, a, 15.6, b, 15.72); }
      R(WH, -1.7, -10.9, 5.9, -10.55); R(WH, 14.4, 12.1, 14.75, 18.9); R(WH, -14.7, 4.7, -14.35, 11.7);                         // 停止线
      for (let x = -9.4; x < 5.8; x += .95) { R(WH, x, -9.6, x + .5, -6.6); R(WH, x, 20.6, x + .5, 22.8); }                     // 斑马线
      for (let y = 4.9; y < 18.8; y += .95) { R(WH, 10.6, y, 13.6, y + .5); R(WH, -13.6, y, -10.6, y + .5); }
      const bikeMark = (x, y) => { g.save(); g.translate(X(x), Y(y)); g.scale(PX, PX); g.strokeStyle = WH; g.lineWidth = .09; for (const q of [-.5, .5]) { g.beginPath(); g.arc(q, .3, .32, 0, TAU); g.stroke(); } g.beginPath(); g.moveTo(-.5, .3); g.lineTo(-.15, -.35); g.lineTo(.4, -.35); g.lineTo(.05, .3); g.closePath(); g.moveTo(.5, .3); g.lineTo(.35, -.6); g.lineTo(.6, -.6); g.stroke(); g.restore(); }; bikeMark(4.5, -13); bikeMark(4.5, -26);
      const arrow = (x, y) => { g.save(); g.translate(X(x), Y(y)); g.scale(PX, PX); g.fillStyle = WH; g.fillRect(-.09, -1, .18, 3); g.beginPath(); g.moveTo(0, -1.9); g.lineTo(-.34, -.9); g.lineTo(.34, -.9); g.fill(); g.beginPath(); g.moveTo(.09, 1); g.quadraticCurveTo(.1, .2, .75, .18); g.lineTo(.75, .5); g.lineTo(1.35, 0); g.lineTo(.75, -.5); g.lineTo(.75, -.1); g.quadraticCurveTo(-.05, 0, -.09, 1); g.fill(); g.restore(); }; arrow(0, -17); }
    const gt = new T.CanvasTexture(gc); gt.colorSpace = T.SRGBColorSpace; gt.anisotropy = 16; const ground = new T.Mesh(new T.PlaneGeometry(gw, gh), L('#fff', { map: gt })); ground.rotation.x = -Math.PI / 2; ground.position.set(X0 + gw / 2, 0, -(Y1 - gh / 2)); ground.receiveShadow = true; D.scene.add(ground);
    { const far = new T.Mesh(new T.PlaneGeometry(1600, 1600), L('#B9BAB4')); far.rotation.x = -Math.PI / 2; far.position.y = -.08; D.scene.add(far); }
    // 楼：四个角和远处，窗户贴图由代码画
    const face = (c, wc, cols, rows, sd) => texFrom(512, 512, (q, w, h) => { q.fillStyle = c; q.fillRect(0, 0, w, h); const r = mulberry32(sd), cw = w / cols, ch = h / rows; for (let i = 0; i < cols; i++) for (let j = 0; j < rows; j++) { q.fillStyle = r() < .2 ? '#8FA3AD' : wc; q.fillRect((i + .2) * cw, (j + .2) * ch, cw * .6, ch * .52); q.fillStyle = 'rgba(255,255,255,.35)'; q.fillRect((i + .2) * cw, (j + .74) * ch, cw * .6, ch * .05); } });
    const bld = (x, y, w, d, h, c, wc, sd) => { const m1 = L('#fff', { map: face(c, wc, Math.max(2, Math.round(w / 3)), Math.max(1, Math.round(h / 3.2)), sd) }), m2 = L('#fff', { map: face(c, wc, Math.max(2, Math.round(d / 3)), Math.max(1, Math.round(h / 3.2)), sd + 1) }), top = L('#D9D6CE'); const o = new T.Mesh(bx, [m2, m2, top, top, m1, m1]); o.position.set(x + w / 2, h / 2, -(y + d / 2)); o.scale.set(w, h, d); o.castShadow = o.receiveShadow = true; D.scene.add(o); box(D.scene, L('#C4C1B9'), x + w * .4, h + .6, -(y + d * .6), 3, 1.2, 3); return o; };
    bld(11.5, -17, 15, 16, 9.6, '#C98F72', '#5C6E78', 1); bld(11.5, -38, 14, 18, 12.8, '#D8CDBB', '#66767E', 3); bld(28, -16, 13, 14, 16, '#AEB9BC', '#5B6B75', 5);
    bld(12, 25, 16, 14, 12.8, '#D9C7A6', '#67757B', 7); bld(30, 24, 14, 16, 19, '#B8A79A', '#5C6A72', 9); bld(-31, 25, 17, 15, 9.6, '#B7C0B4', '#5F7078', 11); bld(-32, -15, 17, 13, 12.8, '#C9BCB0', '#637179', 13); bld(-30, -40, 15, 20, 16, '#A9B4BC', '#5A6973', 15);
    for (let i = 0; i < 26; i++) { const a = i / 26 * TAU + .1, r = 74 + hash1(i) * 26, x = 4 + Math.cos(a) * r, y = 6 + Math.sin(a) * r; if (Math.abs(x + 2) < 9 || Math.abs(y - 12) < 9) continue; const h = 14 + hash1(i + 50) * 22; bld(x - 8, y - 8, 16, 16, h, ['#BFC6C8', '#CFC6B9', '#B3BCC2'][i % 3], '#76858D', 20 + i); }
    // 树、路灯
    const leaf = [L('#6F9460'), L('#7FA06A'), L('#65895A')], bark = L('#7A6552'), ico = new T.IcosahedronGeometry(1, 2);
    const tree = (x, y, s, k) => { rod(D.scene, bark, [x, 0, -y], [x, 2.6 * s, -y], .12 * s, .08 * s); [[0, 3.5, 0, 1.35], [.7, 3.1, .4, .95], [-.7, 3.2, -.3, 1], [.1, 4.4, -.2, .9]].forEach(([a, b, c, r], i) => { const o = new T.Mesh(ico, leaf[(k + i) % 3]); o.position.set(x + a * s, b * s, -y + c * s); o.scale.setScalar(r * s); o.castShadow = o.receiveShadow = true; D.scene.add(o); }); };
    [[8.4, -13, 1], [8.4, -21, 1.1], [8.4, -29, 1], [18, 1.6, 1], [26, 1.6, 1.1], [34, 1.6, 1], [9.5, 27, 1.05], [18, 22, 1], [26, 22, 1], [-12.5, -14, 1.05], [-12.5, -23, 1], [-12.6, 27, 1], [-21, 1.6, 1.1], [-20, 22, 1]].forEach(([x, y, s], i) => tree(x, y, s, i));
    const pole = L('#5E676D'); for (const [x, y, a] of [[7.6, 24.2, -1], [-11.4, -4, 1]]) { rod(D.scene, pole, [x, 0, -y], [x, 5.6, -y], .09, .07); rod(D.scene, pole, [x, 5.5, -y], [x + a * 4, 5.7, -y], .06); const h = box(D.scene, L('#30373C'), x + a * 3.8, 5.25, -y, .4, 1.1, .35); for (let i = 0; i < 3; i++) { const o = new T.Mesh(new T.SphereGeometry(.13, 14, 10), new T.MeshBasicMaterial({ color: ['#5a2a26', '#5a4a22', '#3BE08A'][i] })); o.position.set(x + a * 3.8, 5.6 - i * .34, -y + (y > 0 ? .2 : -.2)); D.scene.add(o); } }

    // ---- 送货车：板件和 site.json 里算视线的是同一份 ----
    const mkVan = () => {
      const G = new T.Group(), W1 = L('#F4F4F1'), W2 = L('#E2E3E1'), DK = L('#2C3238'), IN = L('#6C7379'), SEAT = L('#66727B');
      const P = {}; B.panels.forEach(p => { const m = /隔板|底板/.test(p.n) ? IN : W1; P[p.n] = p.n === '车头' ? rbox(G, m, 0, (p.z[0] + p.z[1]) / 2, -(p.f[0] + p.f[1]) / 2, p.r[1] - p.r[0], p.z[1] - p.z[0], p.f[1] - p.f[0], .16) : box(G, m, (p.r[0] + p.r[1]) / 2, (p.z[0] + p.z[1]) / 2, -(p.f[0] + p.f[1]) / 2, p.r[1] - p.r[0], p.z[1] - p.z[0], p.f[1] - p.f[0]); });
      const glass = new T.MeshStandardMaterial({ color: '#9fb9c4', roughness: .2, transparent: true, opacity: .2, depthWrite: false, side: T.DoubleSide });
      for (const s of [-1, 1]) {
        rod(G, W1, [s * .95, 2.2, -3.0], [s * .95, 1.16, -3.62], .045);                                                   // 前立柱
        const wg = new T.Shape(); wg.moveTo(1.85, 1.25); wg.lineTo(3.5, 1.25); wg.lineTo(3.02, 2.08); wg.lineTo(1.85, 2.08); wg.closePath(); const w = new T.Mesh(new T.ShapeGeometry(wg), glass); w.rotation.y = Math.PI / 2; w.position.x = s * .97; w.renderOrder = 4; G.add(w);
        box(G, L('#C9CBCA'), s * 1.002, 1.3, -.4, .01, .05, 2.9, false); box(G, L('#B9BCBC'), s * 1.003, 1.1, -1.85, .008, 1.3, .02, false); box(G, L('#B9BCBC'), s * 1.003, .86, -3.1, .008, .8, .02, false);
        box(G, DK, s * 1.01, 1.08, -2.05, .03, .05, .2, false);
        rbox(G, L('#FFE9B8', { emissive: '#4a3a18' }), s * .74, .86, -4.17, .34, .2, .1, .04); rbox(G, L('#B3322C'), s * .9, 1.15, 1.1, .16, .5, .06, .03);
        rod(G, DK, [s * .98, 1.3, -3.0], [s * 1.12, 1.36, -2.98], .025); rbox(G, DK, s * MR.at[1], MR.at[2], -(MR.at[0] + .05), .26, .36, .09, .03);
        rbox(G, SEAT, s * .45, 1.0, -1.95, .52, .16, .5, .05); rbox(G, SEAT, s * .45, 1.4, -1.68, .5, .75, .14, .06);
      }
      const wsq = new T.Mesh(new T.PlaneGeometry(1.86, 1.2), glass); wsq.position.set(0, 1.68, -3.31); wsq.rotation.x = .54; wsq.renderOrder = 4; G.add(wsq);
      rbox(G, DK, 0, 1.12, -3.32, 1.84, .22, .5, .07); box(G, DK, 0, .55, -4.21, 1.5, .16, .04); box(G, L('#30363B'), 0, .72, -4.2, .7, .16, .03, false);
      box(G, L('#C2C4C2'), 0, 1.35, 1.105, .015, 1.7, .01, false);
      const tw = new T.CylinderGeometry(.36, .36, .24, 28); tw.rotateZ(Math.PI / 2); const hub = new T.CylinderGeometry(.2, .2, .25, 6); hub.rotateZ(Math.PI / 2); const wheels = [];
      for (const f of [0, vn.axle]) for (const s of [-1, 1]) { const st = new T.Group(), w = new T.Group(), a = new T.Mesh(tw, L('#23272A')), b = new T.Mesh(hub, L('#AEB4B6')); a.castShadow = true; w.add(a, b); st.add(w); st.position.set(s * .89, .36, -f); G.add(st); wheels.push([st, w, f > 0]); box(G, L('#24282b'), s * .985, .5, -f, .045, .52, .94, false); }
      const blink = []; for (const s of [1]) for (const [x, y, z] of [[s * .92, .98, -4.0], [s * .96, 1.5, 1.12], [s * 1.33, 1.5, -2.99]]) { const o = new T.Mesh(new T.SphereGeometry(.075, 12, 10), new T.MeshBasicMaterial({ color: '#FF9A1F' })); o.position.set(x, y, z); G.add(o); blink.push(o); }
      const stop = [-1, 1].map(s => { const o = new T.Mesh(bx, new T.MeshBasicMaterial({ color: '#FF3B2E' })); o.scale.set(.18, .26, .04); o.position.set(s * .9, 1.22, 1.14); G.add(o); return o; });
      const sw = new T.Group(); { const o = new T.Mesh(new T.TorusGeometry(.2, .02, 10, 36), DK); sw.add(o); rod(sw, DK, [-.19, 0, 0], [.19, 0, 0], .016); rod(sw, DK, [0, 0, 0], [0, -.19, 0], .016); sw.position.set(-.45, 1.3, -2.82); sw.rotation.x = -.6; G.add(sw); }
      const man = new T.Group(), skin = L('#D9A988'), sh = L('#3F6D8E'); { const o = new T.Mesh(new T.SphereGeometry(.115, 20, 16), skin); o.scale.set(.9, 1.15, 1); o.position.set(-.45, 1.72, -2.12); o.castShadow = true; man.add(o); const c = new T.Mesh(new T.SphereGeometry(.125, 20, 10, 0, TAU, 0, Math.PI / 2), L('#23303A')); c.position.set(-.45, 1.75, -2.1); man.add(c); box(man, L('#23303A'), -.45, 1.77, -2.24, .17, .02, .12); rod(man, sh, [-.45, 1.12, -1.95], [-.45, 1.45, -2.0], .19, .17); rod(man, sh, [-.27, 1.45, -2.05], [-.22, 1.25, -2.4], .06); rod(man, skin, [-.22, 1.25, -2.4], [-.3, 1.36, -2.72], .045); rod(man, sh, [-.63, 1.45, -2.05], [-.68, 1.25, -2.4], .06); rod(man, skin, [-.68, 1.25, -2.4], [-.6, 1.36, -2.72], .045); } G.add(man);
      const mc = mk(400, 560), mt = new T.CanvasTexture(mc); mt.colorSpace = T.SRGBColorSpace; const mir = new T.Mesh(new T.PlaneGeometry(.22, .31), new T.MeshBasicMaterial({ map: mt })); mir.position.set(MR.at[1], MR.at[2], -(MR.at[0] - .003)); mir.rotation.y = -.38; mir.position.z += .03; G.add(mir);
      D.scene.add(G); return { G, wheels, blink, stop, sw, man, mc, mt, mir, set(P0, t) { const { V, s } = P0; G.position.set(V.x, 0, -V.y); G.rotation.y = -V.h; wheels.forEach(([st, w, front]) => { st.rotation.y = front ? -(V.h > 0 ? .3 * smooth(-.6, .8, V.y) : .3 * smooth(-.6, .8, V.y)) : 0; w.rotation.x = -s / .36; }); sw.rotation.z = -1.6 * smooth(-.8, .8, V.y); const on = (t + 5) % .7 < .38; blink.forEach(o => { o.visible = on; }); stop.forEach(o => { o.visible = P0.braking; }); } };
    };
    // ---- 电动车和骑车人 ----
    const mkBike = () => {
      const G = new T.Group(), body = new T.Group(), OR = L('#F2762E'), DK = L('#2B3136'), skin = L('#D9A988'), PT = L('#39465A'); G.add(body);
      const tw = new T.TorusGeometry(.22, .055, 12, 28); tw.rotateY(Math.PI / 2); const ws = [-.58, .58].map(f => { const w = new T.Group(), o = new T.Mesh(tw, L('#22262A')), h = new T.Mesh(new T.CylinderGeometry(.15, .15, .05, 6), L('#A9B0B3')); h.rotation.z = Math.PI / 2; o.castShadow = true; w.add(o, h); w.position.set(0, .27, -f); G.add(w); return w; });
      rbox(G, OR, 0, .34, -.02, .24, .12, .7, .05); rbox(G, OR, 0, .56, .42, .26, .3, .56, .08); rbox(G, DK, 0, .75, .32, .25, .09, .6, .04); { const o = rbox(G, OR, 0, .68, -.44, .32, .62, .08, .04); o.rotation.x = -.16; } rod(G, DK, [0, .3, -.58], [0, .98, -.42], .03); rbox(G, L('#FFF2CC', { emissive: '#665833' }), 0, .92, -.52, .15, .11, .05, .02); rbox(G, L('#B3322C'), 0, .62, .71, .16, .07, .03, .01); rbox(G, L('#39424A'), 0, 1.0, .5, .32, .3, .32, .05);
      const bar = new T.Group(); rod(bar, DK, [-.32, 1.04, -.38], [.32, 1.04, -.38], .018); for (const s of [-1, 1]) { rod(bar, DK, [s * .33, 1.04, -.38], [s * .21, 1.04, -.38], .026); rod(bar, DK, [s * .22, 1.05, -.4], [s * .3, 1.24, -.42], .008); rbox(bar, DK, s * .32, 1.28, -.42, .13, .085, .03, .02); } rbox(bar, DK, 0, 1.05, -.42, .16, .07, .1, .03); G.add(bar);
      const arms = new T.Group(); for (const s of [-1, 1]) { rod(arms, OR, [s * .2, 1.33, .13], [s * .31, 1.1, -.1], .055, .05); rod(arms, OR, [s * .31, 1.1, -.1], [s * .29, 1.06, -.33], .05, .04); const h = new T.Mesh(new T.SphereGeometry(.05, 14, 10), DK); h.position.set(s * .28, 1.06, -.37); arms.add(h); } G.add(arms);
      rod(body, OR, [0, .92, .26], [0, 1.3, .14], .17, .18); const head = new T.Mesh(new T.SphereGeometry(.115, 20, 16), skin); head.position.set(0, 1.53, .1); body.add(head); const hm = new T.Mesh(new T.SphereGeometry(.15, 22, 14, 0, TAU, 0, Math.PI * .56), L('#F6F6F2')); hm.position.set(0, 1.55, .11); hm.castShadow = true; body.add(hm); rod(body, skin, [0, 1.36, .14], [0, 1.46, .11], .05);
      for (const s of [-1, 1]) { rod(G, PT, [s * .1, .86, .26], [s * .13, .8, -.16], .085, .07); rod(G, PT, [s * .13, .8, -.16], [s * .12, .45, -.13], .065, .05); rbox(G, L('#EDEDEA'), s * .12, .43, -.19, .09, .07, .24, .03); }
      const br = new T.Mesh(bx, new T.MeshBasicMaterial({ color: '#FF3B2E' })); br.scale.set(.17, .08, .03); br.position.set(0, .62, .73); G.add(br);
      D.scene.add(G); return { G, body, arms, bar, set(P0, t) { G.position.set(P0.b[0], 0, -P0.b[1]); const d = P0.bbraking && P0.bs > 0 ? 1 : 0; G.rotation.x = -.02 * d; ws.forEach(w => { w.rotation.x = -(P0.b[1] + 20) / .27; }); br.visible = P0.bbraking; } };
    };
    const van = mkVan(), bike = mkBike();
    // ---- 盲区：车身坐标里逐点算 seen()，画成一张贴图跟着车一起转；俯视时抬到人头高度（blindY），和看不看得见的判定对齐 ----
    const N = 640, SZ = 26, F1 = 10, bc = mk(N, N), bg = bc.getContext('2d'), bi = bg.createImageData(N, N);
    for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) { const f = F1 - (j + .5) / N * SZ, r = -SZ / 2 + (i + .5) / N * SZ; if (Math.abs(r) < 1 && f > vn.rear && f < vn.front) continue; if (seen(f, r, bk.look)) continue; const d = Math.hypot(f - EYE[0], r - EYE[1]), a = 1 - smooth(9, 12.6, d), hz = ((i + j) % 32) < 11 ? 1 : .72; bi.data.set([255, 196, 0, 205 * a * hz], (j * N + i) * 4); }
    bg.putImageData(bi, 0, 0); { const c = mk(N, N), k = c.getContext('2d'); k.filter = 'blur(1.2px)'; k.drawImage(bc, 0, 0); bg.clearRect(0, 0, N, N); bg.drawImage(c, 0, 0); } const bt = new T.CanvasTexture(bc); bt.colorSpace = T.SRGBColorSpace; bt.anisotropy = 8;
    const blind = new T.Mesh(new T.PlaneGeometry(SZ, SZ), new T.MeshBasicMaterial({ map: bt, transparent: true, depthWrite: false, opacity: 0, fog: false })); blind.rotation.x = -Math.PI / 2; blind.position.set(0, .035, -(F1 - SZ / 2)); blind.renderOrder = 2; van.G.add(blind);
    return { A, B, D, T, V3, acc, K, pose, near, loc, wor, hit, seen, van, bike, blind, cache: {}, EYE, MR };
  },

  draw(ctx, t, s) {
    const { D, T, V3, acc, K, B, pose, near, loc, wor, hit, seen, van, bike, blind, EYE, MR } = s, cam = D.camera, F = "'Noto Sans SC'", RAD = Math.PI / 180;
    const YE = '#FFC400', RED = '#FF4B3E', GR = '#5CE0A0', INK = '#141A1F', L0 = s.A.items[0].lines, at = s.A.items[0].at, q = i => L0[i].t0 + at;
    // ---- 分镜的切点跟着旁白 ----
    const cA = q(3) - .05, cB = cA + 1.35, cC = q(6) - .1, cD = q(8) - .1, cE = q(10) - .1, cF = q(11) - .1, cG = q(13) - .1;
    const off = q(1) - .05 - K.tb;                                                    // 让「急刹」落在踩下刹车的那一刻
    // ---- 推演时刻：每个镜头怎么走这同一条时间线 ----
    const simOf = u => u < cA ? clamp(u - off, 0, K.end) : u < cB ? lerp(K.end, .45, eInOutCubic(inv(cA, cB - .1, u))) : u < cC ? (u < q(5) ? lerp(.45, K.tin - .12, inv(cB, q(5) + .2, u)) : lerp(K.tin - .12, K.tout - .18, inv(q(5) + .2 - .2 * 0, cC, u)))
      : u < cD ? lerp(K.tin - .3, K.tout + .25, inv(cC + .2, cD - .5, u)) : u < cE ? lerp(K.tin - .1, K.tout - .12, inv(cD, cE, u)) : u < cF ? lerp(K.tout - .5, K.tout - .12, inv(cE, cF, u)) : u < cG ? lerp(K.tin + .6, K.end, inv(cF + .25, cF + 1.95, u)) : K.tin + .55;
    const sim = simOf(t), P = pose(sim), see = (() => { const [f, r] = loc(P.b, P.V); return seen(f, r, B.bike.look); })();
    // ---- 摆车、摆机位、出一张画 ----
    const shot = (P0, tt, o) => {
      const early = o.early || 0;
      acc.frame(t, u => {
        const S = o.still !== undefined ? o.still : simOf(u), p = o.still !== undefined ? pose(o.still, early) : pose(S, early);
        van.set(p, S); bike.set(p, S); van.man.visible = !o.inCab; bike.body.visible = !o.onBike; van.mir.visible = true; blind.material.opacity = o.blind || 0; blind.visible = !!o.blind; blind.position.y = o.blindY || .035;
        cam.clearViewOffset(); cam.aspect = o.aspect || W / H; cam.up.set(0, 1, 0); o.cam(p); if (o.shift) cam.setViewOffset(W, H, o.shift[0], o.shift[1], W, H); return { focus: 10, aperture: 0 };
      });
      cam.updateProjectionMatrix(); cam.updateMatrixWorld(); return D.canvas;
    };
    const wp = (f, r, z, V) => { const [x, y] = wor(f, r, V); return V3(x, z, -y); };
    const top = (cx, cy, h, tilt, fov) => () => { cam.fov = fov; const a = tilt; cam.position.set(cx, h * Math.cos(a), -cy + h * Math.sin(a)); cam.up.set(0, 0, -1); cam.lookAt(cx, 0, -cy); };
    const cabCam = (look, pit, fov) => p => { cam.fov = fov; const e = wp(EYE[0], EYE[1], EYE[2], p.V), a = p.V.h + look * RAD; cam.position.copy(e); cam.lookAt(e.x + Math.sin(a) * Math.cos(pit), e.y + Math.sin(pit), e.z - Math.cos(a) * Math.cos(pit)); };
    const mirCam = p => { cam.fov = 48; const m = wp(MR.at[0] - .06, MR.at[1], MR.at[2], p.V), a = p.V.h + (MR.from + MR.to) / 2 * RAD; cam.position.copy(m); cam.lookAt(m.x + Math.sin(a), m.y - .06, m.z - Math.cos(a)); };
    const bikeCam = (look, pit, fov) => p => { cam.fov = fov; const [ex, , ez] = B.bike.eye, a = look * RAD; cam.position.set(p.b[0], ez, -(p.b[1] + ex)); cam.lookAt(p.b[0] + Math.sin(a) * Math.cos(pit), ez + Math.sin(pit), -(p.b[1] + ex) - Math.cos(a) * Math.cos(pit)); };
    const prj = v => { const k = v.clone().project(cam); return [(k.x + 1) / 2 * W, (1 - k.y) / 2 * H, k.z < 1]; };

    // ---- 文字零件 ----
    const TX = (str, x, y, z, w, col, a = 1, al = 'left') => { ctx.globalAlpha = a; ctx.font = `${w} ${z}px ${F}`; ctx.textAlign = al; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = col; ctx.fillText(str, x, y); ctx.globalAlpha = 1; };
    const pill = (str, x, y, z, bg, fg, al = 'center', a = 1) => { ctx.globalAlpha = a; ctx.font = `700 ${z}px ${F}`; const w = ctx.measureText(str).width + z * 1.1, h = z * 1.62, x0 = al === 'center' ? x - w / 2 : al === 'right' ? x - w : x; ctx.fillStyle = bg; rr(ctx, x0, y - h / 2, w, h, z * .28); ctx.fill(); ctx.fillStyle = fg; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(str, x0 + w / 2, y + z * .04); ctx.globalAlpha = 1; ctx.textBaseline = 'alphabetic'; return [x0, w, h]; };
    const mx = LAND ? 72 : 60;
    const shade = (k = 1) => { ctx.globalAlpha = k; const g = ctx.createLinearGradient(0, 0, 0, LAND ? 260 : 470); g.addColorStop(0, 'rgba(12,18,23,.82)'); g.addColorStop(.6, 'rgba(12,18,23,.5)'); g.addColorStop(1, 'rgba(12,18,23,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, LAND ? 260 : 470); ctx.globalAlpha = 1; };
    // 顶部：现在坐在谁的位置 + 同一条时间线
    const head = (name, rate, now = sim) => {
      shade(); const y = LAND ? 116 : 190; TX(name, mx, y, LAND ? 64 : 76, 900, '#fff'); ctx.font = `900 ${LAND ? 64 : 76}px ${F}`; const nw = ctx.measureText(name).width; pill(rate, mx + nw + 28, y - (LAND ? 22 : 26), LAND ? 30 : 36, 'rgba(255,255,255,.18)', '#fff', 'left');
      const x0 = LAND ? 900 : mx, x1 = W - mx, ty = LAND ? 92 : 268, X = v => lerp(x0, x1, v / K.end), h = LAND ? 14 : 18, z = LAND ? 28 : 34;
      ctx.fillStyle = 'rgba(255,255,255,.28)'; rr(ctx, x0, ty - h / 2, x1 - x0, h, h / 2); ctx.fill(); ctx.fillStyle = YE; ctx.fillRect(X(K.tin), ty - h / 2, X(K.tout) - X(K.tin), h);
      TX('看不见', (X(K.tin) + X(K.tout)) / 2, ty + z * 1.65, z, 700, YE, 1, 'center'); ctx.fillStyle = RED; ctx.fillRect(X(K.tb) - 3, ty - h * 1.2, 6, h * 2.4); TX('急刹', X(K.tb) + 10, ty + z * 1.65, z, 700, '#FF8A7F', 1, 'left'); TX('停住', x1, ty + z * 1.65, z, 700, '#fff', 1, 'right');
      const px = X(now); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px, ty, h * 1.05, 0, TAU); ctx.fill(); ctx.font = `700 ${z * 1.1}px 'JetBrains Mono'`; ctx.textAlign = 'center'; ctx.fillText(now.toFixed(1) + 's', clamp(px, x0 + 40, x1 - 40), ty - h * 1.6);
    };
    const tag = (v, str, bg, fg, dy = -70) => { const [x, y] = prj(v), z = LAND ? 34 : 38; ctx.strokeStyle = bg; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x, y + dy); ctx.stroke(); pill(str, x, y + dy, z, bg, fg); };
    // 间距标注：两车外形最近的两点
    const dim = (P0, pr, a = 1, big = LAND ? 60 : 68) => { const { g, q: [m, n] } = near(P0), [ax, ay] = pr(m), [bx, by] = pr(n), col = g < 1 ? RED : GR; ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = 7; ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke(); for (const [x, y] of [[ax, ay], [bx, by]]) { ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 9, 0, TAU); ctx.fill(); ctx.stroke(); } ctx.globalAlpha = 1; return [(ax + bx) / 2, (ay + by) / 2, g.toFixed(1) + ' 米', col]; };

    let showCap = true;
    if (t < cB) {                                                                    // A 俯视原速；B 倒回去，镜头落向驾驶室
      const e = eInCubic(inv(cA + .1, cB, t)), z0 = LAND ? 42 : 56, back = t >= cA, c0 = LAND ? [3, 2.2] : [2.6, 3], push = eInOutCubic(inv(q(1) - 1, q(2), t)) * (1 - inv(cA, cA + .6, t));
      const tgt = wor(EYE[0], EYE[1], P.V), cx = lerp(lerp(c0[0], 3.4, push), tgt[0], e), cy = lerp(lerp(c0[1], 6.4, push), tgt[1], e), h = lerp(lerp(z0, LAND ? 27 : 36, push), 4.6, e);
      ctx.drawImage(shot(P, t, { cam: top(cx, cy, h, lerp(.34, .12, e), LAND ? 36 : 38), shift: [LAND ? -W * .1 * (1 - e) * (1 - push) : 0, (LAND ? 0 : -H * .02) * (1 - e)] }), 0, 0);
      if (!back) {
        const a = 1 - inv(q(1) - 1.1, q(1) - .7, t), a2 = inv(.5, .8, t) * a;
        if (a > 0) {
          const g = LAND ? ctx.createLinearGradient(0, 0, 900, 0) : ctx.createLinearGradient(0, 0, 0, 700); g.addColorStop(0, `rgba(12,18,23,${.86 * a})`); g.addColorStop(.55, `rgba(12,18,23,${.6 * a})`); g.addColorStop(1, 'rgba(12,18,23,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, LAND ? 900 : W, LAND ? H : 700);
          const y = LAND ? 440 : 260, z = LAND ? 128 : 150; TX('路口', mx, y, z, 900, '#fff', a); TX('那三秒', mx, y + z * 1.16, z, 900, '#fff', a);
          const y2 = y + z * 1.16; TX('按给定条件推演，不判责任', mx, y2 + (LAND ? 74 : 84), LAND ? 36 : 44, 700, '#fff', a); TX('路口、车辆、经过都是虚构的', mx, y2 + (LAND ? 124 : 144), LAND ? 30 : 36, 400, 'rgba(255,255,255,.85)', a);
        }
        if (a2 > 0) { ctx.globalAlpha = a2; tag(wp(1.2, 0, 2.3, P.V), '送货车', '#fff', INK, -90); tag(V3(P.b[0], 1.7, -P.b[1]), '电动车', '#F2762E', '#fff', LAND ? 110 : 120); ctx.globalAlpha = 1; }
        if (a <= .01) head('俯视', '原速'); else if (a < 1) shade(1 - a);
        const d = inv(q(2) - .15, q(2) + .15, t); if (d > 0) { const r = dim(P, ([x, y]) => prj(V3(x, .5, -y)), d); pill('只差 ' + r[2], r[0] + (LAND ? 330 : 250), r[1] - (LAND ? 60 : 170), LAND ? 54 : 58, RED, '#fff', 'center', d); }
      } else head('倒回去', '◀◀ 倒放');
      if (e > .8) { ctx.fillStyle = `rgba(12,18,23,${inv(.8, 1, e) * .75})`; ctx.fillRect(0, 0, W, H); }
    } else if (t < cC) {                                                             // C 司机视角：先出后视镜里的画面，再贴到镜面上
      shot(P, t, { cam: mirCam, aspect: 400 / 560, inCab: true }); const mg = van.mc.getContext('2d'); mg.save(); mg.translate(400, 0); mg.scale(-1, 1); mg.drawImage(D.canvas, 0, 0, 400, 560); mg.restore(); van.mt.needsUpdate = true;
      const u = smooth(q(5) - .1, cC - .3, t), look = LAND ? lerp(66, 90, u) : lerp(70, 91, u);
      ctx.drawImage(shot(P, t, { cam: cabCam(look, LAND ? -.13 : -.1, LAND ? 56 : 86), inCab: true }), 0, 0);
      // 人在车身后面时：把他该在的位置用虚线框出来
      if (!see) { const a = Math.min(1, (sim - K.tin) / .06), pts = []; for (const dx of [-.3, .3]) for (const dy of [-.8, .8]) for (const z of [.1, 1.7]) pts.push(prj(V3(P.b[0] + dx, z, -(P.b[1] + dy)))); if (pts.every(p => p[2])) { const x0 = Math.min(...pts.map(p => p[0])), x1 = Math.max(...pts.map(p => p[0])), y0 = Math.min(...pts.map(p => p[1])), y1 = Math.max(...pts.map(p => p[1])); ctx.globalAlpha = a; ctx.fillStyle = 'rgba(255,196,0,.22)'; rr(ctx, x0, y0, x1 - x0, y1 - y0, 18); ctx.fill(); ctx.setLineDash([20, 13]); ctx.lineWidth = 7; ctx.strokeStyle = YE; ctx.stroke(); ctx.setLineDash([]); const cx = clamp((x0 + x1) / 2, 160, W - 160); if (x0 < W - 60) pill('他在这里', cx, y0 - 46, LAND ? 36 : 42, YE, INK); ctx.globalAlpha = 1; } }
      // 后视镜放大图
      const mw = LAND ? 330 : 380, mh = mw * 1.4, mx0 = LAND ? 72 : 60, my0 = LAND ? 300 : 400; { const [a, b] = prj(wp(MR.at[0] - .03, MR.at[1], MR.at[2], P.V)); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(mx0 + mw, my0 + mh * .5); ctx.lineTo(a - 26, b); ctx.stroke(); ctx.beginPath(); ctx.arc(a, b, LAND ? 60 : 62, 0, TAU); ctx.stroke(); }
      ctx.save(); rr(ctx, mx0, my0, mw, mh, 30); ctx.fillStyle = '#fff'; ctx.fill(); rr(ctx, mx0 + 8, my0 + 8, mw - 16, mh - 16, 24); ctx.clip(); ctx.drawImage(van.mc, mx0 + 8, my0 + 8, mw - 16, mh - 16); ctx.restore();
      pill('右后视镜', mx0 + mw / 2, my0 + mh + 8, LAND ? 32 : 38, '#fff', INK);
      const st = see === 'M' ? ['后视镜里看得见', GR, INK] : see ? ['车窗里看得见', GR, INK] : ['看不见了', RED, '#fff']; pill(st[0], LAND ? W / 2 + 60 : W - 60, LAND ? 250 : 420, LAND ? 50 : 54, st[1], st[2], LAND ? 'center' : 'right');
      head('司机视角', '慢放');
      const fl = 1 - inv(cB, cB + .22, t); if (fl > 0) { ctx.fillStyle = `rgba(12,18,23,${fl * .75})`; ctx.fillRect(0, 0, W, H); }
    } else if (t < cD) {                                                             // D 盲区
      const e = eOutCubic(inv(cC, cC + 1.2, t)), on = smooth(cC + .1, cC + .8, t), cx = LAND ? 3 : 3.2, cy = LAND ? .6 : .4;
      ctx.drawImage(shot(P, t, { cam: top(cx, cy, (LAND ? 33 : 42) + 5 * (1 - e), .5, LAND ? 36 : 38), blind: on, blindY: B.bike.look, shift: [0, LAND ? -H * .03 : -H * .03] }), 0, 0);
      tag(wp(1.2, 0, 2.3, P.V), '送货车', '#fff', INK, LAND ? -120 : -130); { const [x, y] = prj(V3(P.b[0], 1.2, -P.b[1])), r = LAND ? 66 : 70; ctx.lineWidth = 8; ctx.strokeStyle = see ? GR : RED; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); pill(see === 'M' ? '后视镜里看得见' : see ? '车窗里看得见' : '看不见', LAND ? x + r + 20 : Math.min(x + r + 16, W - 24 - (see === 'M' ? 7 : see ? 6 : 3) * 42 - 46.2), y, LAND ? 38 : 42, see ? GR : RED, see ? INK : '#fff', 'left'); }
      const n = clamp(sim - K.tin, 0, K.tout - K.tin), y = LAND ? 520 : 1395, x = LAND ? mx : W - mx, al = LAND ? 'left' : 'right';
      ctx.fillStyle = 'rgba(12,18,23,.78)'; const bw = LAND ? 400 : 440; rr(ctx, LAND ? x - 24 : x - bw + 24, y - 150, bw, 250, 24); ctx.fill(); TX('在盲区里', LAND ? x + 8 : x - bw + 56, y - 88, LAND ? 38 : 44, 700, '#fff'); ctx.font = `700 ${LAND ? 120 : 130}px 'JetBrains Mono'`; ctx.textAlign = 'left'; ctx.fillStyle = YE; const x2 = LAND ? x + 4 : x - bw + 50; ctx.fillText(n.toFixed(1), x2, y + 48); const w = ctx.measureText('0.0').width; TX('秒', x2 + w + 12, y + 48, 54, 700, YE);
      head('盲区', '慢放');
    } else if (t < cE) {                                                             // E 骑车人视角
      const u = smooth(cD, cE, t), look = LAND ? lerp(-22, -40, u) : lerp(-26, -44, u);
      ctx.drawImage(shot(P, t, { cam: bikeCam(look, -.1, LAND ? 60 : 84), onBike: true }), 0, 0);
      const [x, y, ok] = prj(wp(EYE[0], EYE[1], EYE[2], P.V)), a = inv(q(9) + 1.1, q(9) + 1.5, t);
      if (ok && a > 0) { const r = LAND ? 58 : 62; ctx.globalAlpha = a; ctx.setLineDash([18, 12]); ctx.lineWidth = 7; ctx.strokeStyle = see === 'W' ? GR : RED; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke(); ctx.setLineDash([]); pill(see === 'W' ? '司机在这里' : '司机在这后面，看不见', clamp(x, LAND ? 330 : 330, W - 330), y - r - 48, LAND ? 40 : 46, see === 'W' ? GR : RED, see === 'W' ? INK : '#fff'); ctx.globalAlpha = 1; }
      head('骑车人视角', '慢放');
    } else if (t < cF) {                                                             // E2 两双眼睛之间的连线，被哪块板挡住
      const u = inv(cE, cF, t), [mx1, my1] = wor(1.5, 1.6, P.V);
      ctx.drawImage(shot(P, t, { cam: () => { cam.fov = LAND ? 34 : 50; const a = lerp(2.25, 2.0, u), r = LAND ? 12.5 : 12.5; cam.position.set(mx1 + Math.sin(a) * r, LAND ? 5.4 : 6.6, -my1 - Math.cos(a) * r); cam.lookAt(mx1, .9, -my1); }, blind: .55, shift: [0, LAND ? -H * .04 : 0] }), 0, 0);
      const [bf, br] = loc([P.b[0], P.b[1] + B.bike.eye[0]], P.V), h0 = [bf, br, 1.52], e0 = EYE, k = hit(h0, e0), A1 = prj(wp(...h0, P.V)), Z = prj(wp(...e0, P.V)), g = eOutCubic(inv(.05, .42, u));
      const m = k === null ? Z : prj(wp(lerp(h0[0], e0[0], k), lerp(h0[1], e0[1], k), lerp(h0[2], e0[2], k), P.V));
      ctx.lineCap = 'round'; ctx.lineWidth = 9; ctx.strokeStyle = YE; ctx.beginPath(); ctx.moveTo(A1[0], A1[1]); ctx.lineTo(lerp(A1[0], m[0], g), lerp(A1[1], m[1], g)); ctx.stroke(); ctx.setLineDash([4, 18]); ctx.globalAlpha = .9; ctx.beginPath(); ctx.moveTo(Z[0], Z[1]); ctx.lineTo(lerp(Z[0], m[0], g), lerp(Z[1], m[1], g)); ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1; ctx.lineCap = 'butt';
      if (g > .95 && k !== null) { const r = 30 * eOutBack(inv(.36, .5, u)); ctx.strokeStyle = RED; ctx.lineWidth = 14; ctx.beginPath(); ctx.moveTo(m[0] - r, m[1] - r); ctx.lineTo(m[0] + r, m[1] + r); ctx.moveTo(m[0] + r, m[1] - r); ctx.lineTo(m[0] - r, m[1] + r); ctx.stroke(); }
      ctx.fillStyle = '#fff'; for (const p of [A1, Z]) { ctx.beginPath(); ctx.arc(p[0], p[1], 13, 0, TAU); ctx.fill(); }
      pill('骑车人', A1[0], A1[1] - 70, LAND ? 38 : 42, '#F2762E', '#fff'); pill('司机', Z[0], Z[1] - 90, LAND ? 38 : 42, '#fff', INK);
      head('互相看不见', '慢放');
    } else if (t < cG) {                                                             // F 对照：实际、早一秒
      const gp = 12, pw = LAND ? (W - gp) / 2 : W, ph = LAND ? H : (H - gp) / 2, end = smooth(K.tb + .1, K.end, sim);
      ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
      [0, 1].forEach(i => {
        const x0 = LAND ? i * (pw + gp) : 0, y0 = LAND ? 0 : i * (ph + gp), Pi = pose(sim, i);
        const c = shot(Pi, t, { early: i, aspect: pw / ph, cam: top(3.2, LAND ? 5.2 : 5.4, LAND ? 27 : 27, .34, LAND ? 40 : 38) });
        const pr = ([x, y]) => { const k = V3(x, .5, -y).project(cam); return [x0 + (k.x + 1) / 2 * pw, y0 + (1 - k.y) / 2 * ph]; };
        ctx.drawImage(c, 0, 0, W, H, x0, y0, pw, ph);
        ctx.save(); ctx.beginPath(); ctx.rect(x0, y0, pw, ph); ctx.clip();
        const g = ctx.createLinearGradient(0, y0, 0, y0 + 240); g.addColorStop(0, 'rgba(12,18,23,.8)'); g.addColorStop(1, 'rgba(12,18,23,0)'); ctx.fillStyle = g; ctx.fillRect(x0, y0, pw, 240);
        TX(i ? '司机早一秒刹车' : '实际经过', x0 + mx, y0 + (LAND ? 116 : i ? 104 : 170), LAND ? 60 : 66, 900, '#fff');
        if (end > 0) { const r = dim(Pi, pr, end); pill((i ? '空出 ' : '只差 ') + r[2], x0 + pw * (LAND ? .72 : .76), r[1] - (LAND ? 190 : 150), LAND ? 62 : 66, r[3], i ? INK : '#fff', 'center', end); }
        ctx.restore();
      });
    } else {                                                                         // G 同一时刻，三个位置
      const S0 = K.tin + .55, Pz = pose(S0), key = 'g';
      if (!s.cache[key]) { const grab = o => { const c = mk(W, H); c.getContext('2d').drawImage(shot(Pz, t, { ...o, still: S0 }), 0, 0); return c; }, ap = LAND ? 580 / 600 : 960 / 400;
        s.cache[key] = [grab({ cam: top(2.6, .2, LAND ? 22 : 17, .4, 40), aspect: ap, blind: 1, blindY: B.bike.look }), grab({ cam: cabCam(LAND ? 84 : 80, -.12, LAND ? 74 : 46), aspect: ap, inCab: true }), grab({ cam: bikeCam(LAND ? -36 : -34, -.08, LAND ? 74 : 50), aspect: ap, onBike: true })]; }
      ctx.fillStyle = '#18222A'; ctx.fillRect(0, 0, W, H);
      const pw = LAND ? 580 : 960, ph = LAND ? 600 : 400; ['从上面看', '从驾驶座看', '从车座上看'].forEach((n, i) => { const p = eOutCubic(inv(cG + i * .16, cG + .45 + i * .16, t)), x = LAND ? 60 + i * 610 : 60, y = (LAND ? 236 : 372 + i * 424) + (1 - p) * 60, z = 1.02 + .04 * inv(cG, 31.5, t); ctx.globalAlpha = p; ctx.save(); rr(ctx, x, y, pw, ph, 22); ctx.clip(); ctx.drawImage(s.cache[key][i], x - pw * (z - 1) / 2, y - ph * (z - 1) / 2, pw * z, ph * z); ctx.restore(); pill(n, x + 24, y + 48, LAND ? 36 : 42, i ? '#fff' : YE, INK, 'left', p); ctx.globalAlpha = 1; });
      const p = eOutCubic(inv(cG, cG + .5, t)); TX('换个位置，看到的不一样', LAND ? 60 : mx, LAND ? 150 : 210, LAND ? 84 : 82, 900, '#fff', p); TX(`同一时刻 · ${S0.toFixed(1)} 秒`, LAND ? W - 60 : mx, LAND ? 146 : 296, LAND ? 40 : 46, 700, YE, p, LAND ? 'right' : 'left');
      if (t > q(13) + 2.35) showCap = false; TX('按给定条件推演，不判责任', LAND ? W / 2 : W / 2, showCap ? 9999 : (LAND ? 912 : 1690), LAND ? 44 : 50, 700, '#fff', inv(q(13) + 2.35, q(13) + 2.6, t), 'center'); TX('路口、车辆、经过和数据都是虚构的', W / 2, showCap ? 9999 : (LAND ? 1024 : 1812), LAND ? 30 : 34, 400, 'rgba(255,255,255,.8)', inv(q(13) + 2.35, q(13) + 2.6, t), 'center');
      TX(B.given[0], W / 2, showCap ? 9999 : (LAND ? 970 : 1754), LAND ? 32 : 38, 700, YE, inv(q(13) + 2.35, q(13) + 2.6, t), 'center');
    }
    const c = cueAt(s.A, t); if (c && showCap) caption(ctx, c.text, { size: LAND ? 46 : 54, y: LAND ? H - 54 : H - (t >= cG ? 130 : 210), bg: 'rgba(12,18,23,.82)' });
  }
});
