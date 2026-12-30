// C-218 幽灵堵车：36 辆车按智能驾驶员跟车模型（IDM）逐步算出来，一辆车轻踩一脚，堵车波自己长大、往后退；环形路边走边升高，把每辆车的轨迹织成一座塔，再展开成时空图。
// 风格提示词：见 styles/webgl.md 的 C-218
// 题材：3D 与实时图形 · 适合：交通科普、系统动力学、排队与拥堵讲解
// 单位：米、秒。模型和参数：Treiber、Hennecke、Helbing 2000 年的 IDM；下面这组参数下均匀车流不稳定，小扰动会放大
const IDM = { N: 36, L: 700, v0: 50 / 3.6, T: 1.3, a: .5, b: 3, s0: 2, len: 4.6, brakeAt: 5, brakeFor: 2.5, brake: 2, dt: .05, dur: 122 };
const SIM = (() => {
  const { N, L, v0, T, a, b, s0, len, dt } = IDM, gap0 = L / N - len;
  let lo = 0, hi = v0; for (let i = 0; i < 60; i++) { const m = (lo + hi) / 2; 1 - (m / v0) ** 4 - ((s0 + m * T) / gap0) ** 2 > 0 ? lo = m : hi = m; }
  const ve = lo, n = Math.round(IDM.dur / dt), X = [], V = [];         // 从均匀车流出发，每辆车只看前车
  let x = Float64Array.from({ length: N }, (_, i) => i * L / N), v = new Float64Array(N).fill(ve);
  for (let k = 0; k <= n; k++) {
    X.push(x.slice()); V.push(v.slice()); const t = k * dt, nx = x.slice(), nv = v.slice();
    for (let i = 0; i < N; i++) {
      const j = (i + 1) % N, gap = Math.max(.1, x[j] + (j ? 0 : L) - x[i] - len), dv = v[i] - v[j];
      let ac = a * (1 - (v[i] / v0) ** 4 - ((s0 + Math.max(0, v[i] * T + v[i] * dv / (2 * Math.sqrt(a * b)))) / gap) ** 2);
      if (i === 0 && t >= IDM.brakeAt && t < IDM.brakeAt + IDM.brakeFor) ac = Math.min(ac, -IDM.brake);   // 头车只多踩这一脚，之后和别人一样开
      nv[i] = Math.max(0, v[i] + ac * dt); nx[i] = x[i] + (v[i] + nv[i]) / 2 * dt;
    }
    x = nx; v = nv;
  }
  const at = (A, i, t) => { const p = clamp(t / dt, 0, n - .001), k = Math.floor(p); return lerp(A[k][i], A[k + 1][i], p - k); };
  let vmin = 9e9; for (let t = IDM.brakeAt; t < IDM.brakeAt + 4; t += dt) vmin = Math.min(vmin, at(V, 0, t));
  let stop = 0; while (stop < n && Math.min(...V[stop]) > .3) stop++;
  // 堵点的前沿：每辆车停过之后重新起步（超过 2 米/秒）的时刻和位置，直线拟合得到波速
  const fr = []; for (let i = 0; i < N; i++) { let st = false; for (let k = Math.round(60 / dt); k <= n; k++) { if (V[k][i] < .5) st = true; else if (st && V[k][i] > 2) { fr.push([k * dt, X[k][i]]); break; } } }
  fr.sort((p, q) => p[0] - q[0]); for (let i = 1; i < fr.length; i++) fr[i][1] += Math.round((fr[i - 1][1] - 6 - fr[i][1]) / L) * L;
  const mt = fr.reduce((s, q) => s + q[0], 0) / fr.length, mq = fr.reduce((s, q) => s + q[1], 0) / fr.length;
  const wave = fr.reduce((s, q) => s + (q[0] - mt) * (q[1] - mq), 0) / fr.reduce((s, q) => s + (q[0] - mt) ** 2, 0);
  let gmin = 9e9; for (let k = 0; k <= n; k += 4) for (let i = 0; i < N; i++) gmin = Math.min(gmin, X[k][(i + 1) % N] + (i === N - 1 ? L : 0) - X[k][i] - len);
  return { fr, ve, vmin, stop: stop * dt, wave, X: (i, t) => at(X, i, t), V: (i, t) => at(V, i, t), gmin, jam: (t) => mq + wave * (t - mt), stopped: (t) => { let c = 0; for (let i = 0; i < N; i++) if (at(V, i, t) < .5) c++; return c; } };
})();

// 画面时间 → 模拟时间：开头约 3 倍速看清那一脚，之后快进
const SIMT = [[0, 0], [1.2, 3.6], [2.7, 8.6], [3.6, 19], [8.7, 113], [10, 119]];
const simT = (t) => { for (let i = 1; i < SIMT.length; i++) if (t <= SIMT[i][0]) { const p0 = SIMT[Math.max(0, i - 2)], a = SIMT[i - 1], b = SIMT[i], c = SIMT[Math.min(SIMT.length - 1, i + 1)]; const h = b[0] - a[0], m0 = i > 1 ? 2 / ((a[0] - p0[0]) / (a[1] - p0[1]) + h / (b[1] - a[1])) : 3, m1 = i < SIMT.length - 1 ? 2 / ((c[0] - b[0]) / (c[1] - b[1]) + h / (b[1] - a[1])) : 2, u = (t - a[0]) / h; return a[1] * (1 + 2 * u) * (1 - u) ** 2 + h * m0 * u * (1 - u) ** 2 + b[1] * u * u * (3 - 2 * u) + h * m1 * u * u * (u - 1); } return SIMT[SIMT.length - 1][1]; };

scene({
  id: 'C-218', name: '幽灵堵车', dur: 10, still: 8.3, libs: ['three'],
  fonts: ["900 40px 'Noto Sans SC'", "700 40px 'Noto Sans SC'"],
  text: '没有事故，也会堵一辆车轻踩刹车点自己长出来往前后同圈路样的开法模拟秒后有全停住现在时间位置以约倒退 km/h→↑只踩快进倍→脚刹的替你下越晚每条线跟大 ·IDMabcdefghijklmnopqrstuvwxyz0123456789',
  init() {
    const D = three3d({ fov: 30, near: 2, far: 6000 }), T = D.THREE, sc = D.scene, { N, L } = IDM, R0 = L / TAU;
    const A = accum3d(D, { n: +(Q.get('n') || 12), key: { pos: [-7, -4, 9], size: 1.3, color: '#fff0da', intensity: 2.7 }, dome: { color: '#cfe2f5', intensity: 1.5 }, up: [0, 0, 1], center: [0, 0, 0], radius: 180, map: 4096, bias: -.0006, normalBias: .35, ao: .35, exposure: .82, bloom: .08, bloomAt: 1.5, vignette: .16, shutter: .35, tone: 1 });
    sc.background = new T.Color('#ddd2c0'); sc.fog = new T.Fog('#ddd2c0', LAND ? 1500 : 3000, LAND ? 3600 : 5600);
    { const es = new T.Scene(); es.background = new T.Color('#cbb796').multiplyScalar(.5); const m = new T.Mesh(new T.PlaneGeometry(14, 10), new T.MeshBasicMaterial({ color: new T.Color('#fff6e6').multiplyScalar(2.6), side: T.DoubleSide })); m.position.set(-5, -5, 10); m.lookAt(0, 0, 0); es.add(m); const pm = new T.PMREMGenerator(D.renderer); sc.environment = pm.fromScene(es, .03).texture; sc.environmentIntensity = .55; pm.dispose(); }
    const std = (c, r = .8, m = 0, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
    const mesh = (g, m) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; sc.add(o); return o; };
    const ground = mesh(new T.PlaneGeometry(9000, 9000), std('#e0d3bd', .95)); ground.castShadow = false;

    // —— 路：弧长坐标 s（0 在正前方），u 从 0 到 1 把圆环摊直 ——
    const S0 = L * .73;                                              // 摊开时正中央对应的里程
    const wrap = (x) => { let q = (x - S0) % L; if (q < -L / 2) q += L; if (q >= L / 2) q -= L; return q; };
    const lay = (s, u, off = 0) => {                                 // → [x, y, 朝向角]；off 往路外侧偏
      const k = (1 - u) / R0, a = k * s; let x, y; if (k < 1e-7) { x = s; y = 0; } else { x = Math.sin(a) / k; y = (1 - Math.cos(a)) / k; }
      return [x + Math.sin(a) * off, y - R0 * (1 - u) - Math.cos(a) * off, a];
    };
    const strip = (o0, o1, z0, z1, m, n = 360) => {                  // 沿路的一条带子：上表面 + 两侧
      const g = new T.BufferGeometry(), v = new Float32Array((n + 1) * 18), nr = new Float32Array((n + 1) * 18), ix = [];
      for (let i = 0; i < n; i++) for (const j of [0, 2, 4]) { const p = i * 6 + j; ix.push(p, p + 6, p + 7, p, p + 7, p + 1); }
      g.setAttribute('position', new T.BufferAttribute(v, 3)); g.setAttribute('normal', new T.BufferAttribute(nr, 3)); g.setIndex(ix); const o = mesh(g, m); m.side = T.DoubleSide;
      return (u, z) => { for (let i = 0; i <= n; i++) { const s = (i / n - .5) * L, A0 = lay(s, u, o0), B0 = lay(s, u, o1), a = A0[2], P = [[...A0.slice(0, 2), z + z0, Math.sin(a), -Math.cos(a), 0], [...A0.slice(0, 2), z + z1, Math.sin(a), -Math.cos(a), 0], [...A0.slice(0, 2), z + z1, 0, 0, 1], [...B0.slice(0, 2), z + z1, 0, 0, 1], [...B0.slice(0, 2), z + z1, -Math.sin(a), Math.cos(a), 0], [...B0.slice(0, 2), z + z0, -Math.sin(a), Math.cos(a), 0]]; P.forEach((q, j) => { const e = (i * 6 + j) * 3; v.set(q.slice(0, 3), e); nr.set(q.slice(3), e); }); } g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true; };
    };
    const road = [strip(4.4, -4.4, -1.1, 0, std('#4b4a4d', .9)), strip(3.9, 3.45, 0, .07, std('#f6efe0', .7)), strip(-3.45, -3.9, 0, .07, std('#f6efe0', .7)), strip(5.6, 4.4, -1.1, .35, std('#f3e4c6', .85)), strip(-4.4, -5.6, -1.1, .35, std('#f3e4c6', .85))];

    // —— 车：车身颜色跟速度走，急减速时尾灯亮 ——
    const prof = (pts, w, bev) => { const sh = new T.Shape(); pts.forEach((p, i) => i ? sh.lineTo(...p) : sh.moveTo(...p)); sh.closePath(); return new T.ExtrudeGeometry(sh, { depth: w - 2 * bev, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: 3 }).translate(0, 0, -w / 2 + bev).rotateX(Math.PI / 2); };
    const inst = (g, m) => { const o = new T.InstancedMesh(g, m, N); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; sc.add(o); return o; };
    const body = inst(prof([[-2.3, .35], [2.3, .35], [2.34, .8], [2.05, 1.02], [1.15, 1.12], [-1.9, 1.16], [-2.32, 1.05]], 2.0, .14), std('#fff', .32, .1));
    const cab = inst(prof([[-1.75, 1.1], [1.0, 1.08], [.3, 1.66], [-1.15, 1.7]], 1.72, .12), std('#26323a', .12, .3));
    const roof = inst(prof([[-1.12, 1.62], [.26, 1.6], [.2, 1.74], [-1.05, 1.78]], 1.5, .05), std('#fff', .32, .1));
    const wg = new T.CylinderGeometry(.36, .36, 2.06, 20), wheels = [1.42, -1.42].map(x => inst(wg.clone().translate(x, 0, .36), std('#1c1b1c', .8)));
    const tail = inst(new T.BoxGeometry(.12, 1.7, .22).translate(-2.3, 0, .86), new T.MeshStandardMaterial({ color: '#fff', roughness: .4 })), headl = inst(new T.BoxGeometry(.12, 1.6, .18).translate(2.29, 0, .72), std('#fff8e0', .3));
    const cFree = new T.Color('#1fa3b3'), cMid = new T.Color('#eda52a'), cJam = new T.Color('#d42a1c'), col = new T.Color(), hero = new T.Color('#1d1a1c');
    const speedCol = (v) => { const q = clamp(v / SIM.ve); return q > .55 ? col.copy(cMid).lerp(cFree, smooth(.55, .9, q)) : col.copy(cJam).lerp(cMid, smooth(.08, .55, q)); };
    // 头车头顶的小锥子
    const pin = mesh(new T.ConeGeometry(2.0, 3.8, 4).rotateX(-Math.PI / 2), std('#1d1a1c', .5));

    // —— 轨迹：每辆车一条带子，高度是时间，最上面是现在 ——
    const DT = .5, M = Math.ceil(IDM.dur / DT) + 1, VN = N * M * 2 * 2, tp = new Float32Array(VN * 3), tn = new Float32Array(VN * 3), tc = new Float32Array(VN * 3), tg = new T.BufferGeometry(), idx = new Uint32Array(N * M * 6);
    tg.setAttribute('position', new T.BufferAttribute(tp, 3)); tg.setAttribute('normal', new T.BufferAttribute(tn, 3)); tg.setAttribute('color', new T.BufferAttribute(tc, 3)); tg.setIndex(new T.BufferAttribute(idx, 1));
    const trail = mesh(tg, std('#fff', .75, 0, { vertexColors: true, side: T.DoubleSide }));
    const SW = [...Array(M)].map((_, k) => Array.from({ length: N }, (_, i) => [SIM.X(i, k * DT), SIM.V(i, k * DT)]));
    const drawTrail = (st, u, z, zs) => {                            // 每段一个小四边形；跨过切口的段不画
      let q = 0, e = 0; const over = 4.5 * (1 - smooth(0, .04, u)); const wd = lerp(.62, LAND ? 1.35 : 1.9, u) * smooth(0, .6, zs);
      for (let i = 0; i < N; i++) for (let k = 0; k * DT < st; k++) {
        const t0 = k * DT, t1 = Math.min(st, t0 + DT), s0 = wrap(SW[k][i][0]), s1 = s0 + (t1 < t0 + DT ? SIM.X(i, t1) : SW[k + 1][i][0]) - SW[k][i][0];
        const h = i === 0 ? .6 : 0, w = i === 0 ? wd * 1.5 : wd;
        for (const [s, tt, v] of [[s0, t0, SW[k][i][1]], [Math.min(s1, L / 2 + over), t1, SW[Math.min(M - 1, k + 1)][i][1]]]) {
          if (i === 0) col.copy(hero); else speedCol(v); const l = Math.hypot(v, zs) || 1, ds = zs / l * w, dz = -v / l * w;   // 走向是 (v, zs)，宽度取它的垂直方向
          for (const d of [-1, 1]) { const p = lay(clamp(s + d * ds, -L / 2 - over, L / 2 + over), u, h); tp[q] = p[0]; tp[q + 1] = p[1]; tp[q + 2] = Math.max(.05, Math.min(tt * zs + d * dz, z - 1.1)); tn[q] = Math.sin(p[2]); tn[q + 1] = -Math.cos(p[2]); tn[q + 2] = 0; tc[q] = col.r; tc[q + 1] = col.g; tc[q + 2] = col.b; q += 3; }
        }
        const b = q / 3 - 4; idx[e++] = b; idx[e++] = b + 1; idx[e++] = b + 3; idx[e++] = b; idx[e++] = b + 3; idx[e++] = b + 2;
      }
      tg.setDrawRange(0, e); for (const k of ['position', 'normal', 'color']) tg.attributes[k].needsUpdate = true; tg.index.needsUpdate = true;
    };

    // —— 路边的小树：只在开头当比例尺，展开前收进地里 ——
    const HP = lay(wrap(SIM.X(0, simT(1.4))), 0), Rn = mulberry32(218), trees = []; while (trees.length < 150) { const r = Rn() < .55 ? 118 + 60 * Rn() ** 1.4 : 100 * Math.sqrt(Rn()), a = Rn() * TAU; const q = [r * Math.cos(a), r * Math.sin(a), .75 + Rn() * .7]; if (r > 105 && (r < 126 || Math.cos(a - Math.atan2(HP[1], HP[0]) + .25) > .55 && r < 150)) continue; if (trees.every(p => Math.hypot(p[0] - q[0], p[1] - q[1]) > 6.5)) trees.push(q); }
    const crown = new T.InstancedMesh(new T.IcosahedronGeometry(3, 4).scale(1, 1, 1.15).translate(0, 0, 5), std('#fff', .9), 150), trunk = new T.InstancedMesh(new T.CylinderGeometry(.35, .5, 3, 7).rotateX(Math.PI / 2).translate(0, 0, 1.5), std('#7a5a3c', .9), 150);
    trees.forEach((_, i) => crown.setColorAt(i, new T.Color(['#8a9a4c', '#a3a552', '#6f8a4a', '#c08a3e'][Math.floor(Rn() * 4)]))); for (const o of [crown, trunk]) { o.castShadow = o.receiveShadow = true; o.frustumCulled = false; sc.add(o); }
    const mt = new T.Matrix4(), qt = new T.Quaternion(), ZA = new T.Vector3(0, 0, 1), pv = new T.Vector3(), sv = new T.Vector3();

    const g = { D, T, A, lay, wrap, S0 };
    g.par = (t) => { const u = eInOutCubic(inv(6.1, 7.7, t)), st = simT(t), zs = lerp(LAND ? 1.0 : 1.25, LAND ? 2.75 : 7.4, u) * smooth(1.6, 3.4, t); return { u, st, zs, z: st * zs + 1.12 }; };
    g.apply = (t) => {
      const { u, st, zs, z } = g.par(t); road.forEach(f => f(u, z)); drawTrail(st, u, z, zs);
      const g1 = smooth(2.4, 4, t), big = 1 + .75 * g1;
      for (let i = 0; i < N; i++) {
        const x = SIM.X(i, st), v = SIM.V(i, st), acc = (SIM.V(i, st + .2) - SIM.V(i, Math.max(0, st - .2))) / .4, p = lay(wrap(x), u);
        qt.setFromAxisAngle(ZA, p[2]); mt.compose(pv.set(p[0], p[1], z), qt, sv.set(1 + .26 * g1, big * (1 + .3 * u), big * (1 + .5 * u)));
        for (const o of [body, cab, roof, ...wheels, tail, headl]) o.setMatrixAt(i, mt);
        const c = i === 0 ? hero : speedCol(v); body.setColorAt(i, c); roof.setColorAt(i, c);
        tail.setColorAt(i, col.set('#7a1512').lerp(new T.Color(5, .35, .2), smooth(-.35, -1.1, acc) * (1 - u)));
        if (i === 0) { const k = (.5 + 1.2 * smooth(2.2, 3.8, t)) * lerp(1, 3, u); pin.position.set(p[0], p[1], z + 1.5 + 4.4 * k + .5 * Math.sin(t * 6)); pin.scale.setScalar(k); pin.rotation.z = p[2] + Math.PI / 4; }
      }
      for (const o of [body, cab, roof, ...wheels, tail, headl]) { o.instanceMatrix.needsUpdate = true; if (o.instanceColor) o.instanceColor.needsUpdate = true; }
      const tk = 1 - smooth(5.6, 6.5, t); trees.forEach((q, i) => { mt.compose(pv.set(q[0], q[1], (tk - 1) * 9), qt.identity(), sv.setScalar(Math.max(.001, q[2] * tk))); crown.setMatrixAt(i, mt); trunk.setMatrixAt(i, mt); }); crown.instanceMatrix.needsUpdate = trunk.instanceMatrix.needsUpdate = true; crown.visible = trunk.visible = tk > .01;
    };
    // 镜头：开头贴着头车飞，再拉起看全环，最后正对展开的时空图
    const hs = SIM.X(0, simT(1.9)), hp = lay(wrap(hs), 0);
    g.view = (t) => {
      const c = D.camera, { u, z, st, zs } = g.par(t), hp = lay(wrap(SIM.X(0, simT(Math.min(t, 2.6)))), 0), ha = hp[2];
      const wide = LAND ? { x: -64, y: 0, z: -6, d: 470, az: -90, el: 44 } : { x: 0, y: 0, z: 26, d: 800, az: -90, el: 48 };
      const flat = LAND ? { x: 0, y: 0, z: 232, d: 1010, az: -90, el: 7 } : { x: 0, y: 0, z: 508, d: 2520, az: -90, el: 7 };
      const near = !LAND ? { x: hp[0] + 6 * Math.cos(ha), y: hp[1] + 6 * Math.sin(ha), z: 4, d: 84, az: ha / D2 - 158, el: 30 } : { x: hp[0] + 4 * Math.cos(ha), y: hp[1] + 4 * Math.sin(ha), z: 3, d: 58, az: ha / D2 - 128, el: 31 };
      const near2 = { ...near, d: near.d * 1.18, el: 35 };
      let k; const mixv = (a, b, p) => Object.fromEntries(Object.keys(a).map(q => [q, lerp(a[q], b[q], p)]));
      const n1 = mixv(near, near2, smooth(0, 2.6, t)), w = { ...wide, z: wide.z + z * .5, az: wide.az + 14 * Math.sin((t - 4.6) * .5) };
      const e = eInOutCubic(inv(2.0, 3.8, t)); const kd = Math.exp(lerp(Math.log(n1.d), Math.log(w.d), e)), ep = (kd - n1.d) / (w.d - n1.d); k = mixv(n1, w, ep); k.az = lerp(n1.az, w.az, e); k.el = lerp(n1.el, w.el, e); k.d = kd;   // 镜头目标按距离走，头车在拉远时一直留在画面里
      k = mixv(k, { ...flat, el: flat.el + 2 * smooth(7.7, 10, t) }, u);
      const a = k.az * D2, el = k.el * D2; c.up.set(0, 0, 1); c.position.set(k.x + k.d * Math.cos(el) * Math.cos(a), k.y + k.d * Math.cos(el) * Math.sin(a), k.z + k.d * Math.sin(el)); c.lookAt(k.x, k.y, k.z);
      // 阴影范围跟着画面走：近景小，展开时大
      const rad = lerp(lerp(60, 200, e), 480, u); g.shadow(k, rad); return { focus: k.d, aperture: lerp(lerp(.7, 1.2, e), .8, u) };
    };
    const D2 = Math.PI / 180;
    g.shadow = (k, rad) => { A.center.set(k.x, k.y, u0(k, rad)); for (const L0 of [A.key, A.dome]) { const s = L0.shadow.camera; s.left = s.bottom = -rad; s.right = s.top = rad; s.far = 1400; s.updateProjectionMatrix(); L0.shadow.normalBias = rad * .0022; } };
    const u0 = (k) => k.z;
    g.proj = (x, y, z) => { const v = new T.Vector3(x, y, z).project(D.camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
    return g;
  },
  draw(ctx, t, s, f) {
    ctx.drawImage(s.A.frame(t, (tt) => { s.apply(tt); return s.view(tt); }), 0, 0);
    s.view(t); s.D.camera.updateMatrixWorld(); s.D.camera.updateProjectionMatrix();
    const u = SHORT / 1080, INK = '#221c1a', RED = '#c4281b', F = "'Noto Sans SC'", kmh = (v) => Math.round(v * 3.6);
    const X = LAND ? 96 * u : 70 * u, Y = LAND ? 176 * u : 236 * u, big = LAND ? 100 * u : 118 * u;
    { const g = LAND ? ctx.createRadialGradient(0, 0, 0, 0, 0, W * .6) : ctx.createLinearGradient(0, 0, 0, H * .36), k = .9 * (1 - smooth(3, 4, t)); g.addColorStop(0, `rgba(233,224,208,${k})`); g.addColorStop(.45, `rgba(233,224,208,${k * .8})`); g.addColorStop(1, 'rgba(233,224,208,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); }
    const head = (a, b, txt, sub, c = INK) => { const k = smooth(a, a + .22, t) * (1 - smooth(b - .2, b, t)); if (k <= 0) return; ctx.save(); ctx.globalAlpha = k; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = c; ctx.font = `900 ${big}px ${F}`; ctx.fillText(txt, X, Y - (1 - eOutCubic(inv(a, a + .35, t))) * 24 * u); ctx.fillStyle = INK; ctx.font = `700 ${40 * u}px ${F}`; ctx.fillText(sub, X + 4 * u, Y + 74 * u); ctx.restore(); };
    head(-1, 1.5, '没有事故，也会堵', `${IDM.N} 辆车，同一圈路，同样的开法`);
    head(1.55, 3.7, '一辆车轻踩刹车', `${kmh(SIM.ve)} → ${kmh(SIM.vmin)} km/h，只踩 ${IDM.brakeFor} 秒`);
    head(3.8, 6.3, '堵点自己长出来', `${Math.round(SIM.stop - IDM.brakeAt)} 秒后，后面有车完全停住`, RED);
    head(6.7, 8.95, '车往前，堵往后', `堵点以约 ${Math.round(-SIM.wave * 3.6)} km/h 倒退`, RED); head(9.0, 12, '没有事故，也会堵', '一脚刹车，后面的车替你停下来');
    // 展开之后的图注：坐标、现在、堵点的走向
    const k4 = smooth(7.55, 7.95, t), q4 = s.par(t);
    if (k4 > 0) {
      const at = (x, tt) => s.proj(x, -1, tt * q4.zs), lab = (txt, x, y, px, c, al = 'left', bg = true) => { ctx.font = `700 ${px * u}px ${F}`; ctx.textAlign = al; ctx.textBaseline = 'middle'; if (bg) { ctx.lineWidth = 12 * u; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(236,228,213,.95)'; ctx.strokeText(txt, x, y); } ctx.fillStyle = c; ctx.fillText(txt, x, y); };
      const arrow = (a, b, w, c) => { const an = Math.atan2(b[1] - a[1], b[0] - a[0]), h = w * 3.4; for (const [cc, x] of [['rgba(236,228,213,.95)', 9 * u], [c, 0]]) { ctx.strokeStyle = ctx.fillStyle = cc; ctx.lineWidth = w + x; ctx.lineCap = 'butt'; ctx.beginPath(); ctx.moveTo(...a); ctx.lineTo(b[0] - Math.cos(an) * h * .8, b[1] - Math.sin(an) * h * .8); ctx.stroke(); ctx.beginPath(); ctx.moveTo(b[0] + Math.cos(an) * x * .7, b[1] + Math.sin(an) * x * .7); for (const d of [-1, 1]) ctx.lineTo(b[0] - Math.cos(an) * (h + x * .4) - d * Math.sin(an) * (h * .62 + x * .7), b[1] - Math.sin(an) * (h + x * .4) + d * Math.cos(an) * (h * .62 + x * .7)); ctx.closePath(); ctx.fill(); } };
      ctx.save(); ctx.globalAlpha = k4; const L2 = IDM.L / 2, tl = at(-L2, 6), tu = at(-L2, 40);
      const ax = tl[0] - 26 * u; ctx.save(); if (LAND) { arrow([ax, tl[1]], [ax, tu[1]], 5 * u, INK); lab('时间', ax - 16 * u, (tl[1] + tu[1]) / 2, 34, INK, 'right'); } ctx.restore();
      const rt = at(-L2 + 60, LAND ? 74 : 62), r2 = at(-L2 + 235, LAND ? 74 : 62); arrow(rt, r2, 9 * u, '#14606a'); lab('车往前', rt[0], rt[1] - 44 * u, 44, '#14606a');
      const F0 = SIM.fr[1], F1 = SIM.fr[SIM.fr.length - 1], sh = 34, p0 = at(s.wrap(F0[1]) + sh, F0[0]), p1 = at(s.wrap(F0[1]) + sh + SIM.wave * 34, F0[0] + 34), pp = eInOutCubic(inv(7.8, 8.7, t));
      if (pp > .15) arrow(p0, [lerp(p0[0], p1[0], pp), lerp(p0[1], p1[1], pp)], 12 * u, RED); lab('堵往后', p0[0] + 26 * u, p0[1] - 10 * u, 48, RED);
      if (!LAND) { const b = at(-L2 + 16, 0); lab('越往上越晚，每条线是一辆车 · IDM 跟车模拟', W / 2, b[1] + 46 * u, 36, INK, 'center'); } else { const b = at(L2, 0); lab('每条线是一辆车 · IDM 跟车模拟', b[0], b[1] + 30 * u, 32, INK, 'right'); }
      ctx.restore();
    }
  }
});
