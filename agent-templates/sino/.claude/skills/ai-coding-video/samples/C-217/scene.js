// C-217 机械表剖切：齿形、齿数比和擒纵接触都由几何算出，擒纵轮每一拍被红宝石叉瓦放行半个齿距，整条轮系跟着走一格；Three.js 每帧多重采样累积出景深、软阴影和运动模糊。
// 风格提示词：见 styles/webgl.md 的 C-217
// 题材：3D 与实时图形 · 适合：精密机械、产品拆解、原理讲解
// 单位：毫米。从表背看进去，z 朝镜头。齿数：发条盒 80 → 中心轮轴齿 12；中心轮 80 → 过轮轴齿 10；过轮 75 → 秒轮轴齿 10；秒轮 80 → 擒纵轴齿 8；擒纵轮 15 齿
// 所以中心轮 1 圈/时、过轮 8 圈/时、秒轮 60 圈/时、擒纵轮 600 圈/时，每齿两拍 = 18000 拍/时 = 每秒 5 拍，摆轮 2.5 赫兹
const C217 = (() => {
  const D2R = Math.PI / 180, pol = (r, a) => [r * Math.cos(a * D2R), r * Math.sin(a * D2R)], add = (p, q) => [p[0] + q[0], p[1] + q[1]];
  const MOD = { bc: .14, ct: .105, tf: .095, fe: .085 };
  const RE = 2.4, DP = RE * 1.1547, AB = 3.4;                        // 擒纵轮半径、擒纵轮到叉轴、叉轴到摆轴
  const P = { center: [0, 0] };
  P.barrel = pol(MOD.bc * 46, 150);
  P.third = pol(MOD.ct * 45, 60);
  P.fourth = add(P.third, pol(MOD.tf * 42.5, -20));
  P.escape = add(P.fourth, pol(MOD.fe * 44, -80));
  const HEAD = -115; P.fork = add(P.escape, pol(DP, HEAD)); P.balance = add(P.fork, pol(AB, HEAD));
  const LOC = (HEAD - 90) * D2R;                                     // 擒纵局部坐标（y 轴从擒纵轮指向摆轮）转到机芯坐标的角度

  // —— 擒纵几何（局部坐标，擒纵轮心在原点，叉轴在 (0, DP)）——
  const FB = 5.5 * D2R, RP = .624, LF = 2.85, LIFT = 26 * D2R;       // 叉的限位角、圆盘钉半径、叉口到叉轴、升角的一半
  const tooth = [[RE, 0], [RE * 1.03, -4], [RE * .86, -6.2], [RE * .76, -10.5], [RE * .76, -2.6], [RE * .88, -2.2]];   // [半径, 顺时针角]
  const cw = (r, a) => [r * Math.sin(a), r * Math.cos(a)];           // 从 y 轴顺时针量角
  const toothPoly = (k, w) => tooth.map(([r, a]) => cw(r, (a + k * 24) * D2R + w));
  const stone = (side) => {                                         // 叉瓦四角（叉角为 0 时）：锁面、冲面
    const s = side < 0 ? -30 : 30, u = [Math.cos(s * D2R), -Math.sin(s * D2R)], v = [Math.sin(s * D2R), Math.cos(s * D2R)];
    const r0 = .98 * RE + FB * .5774 * RE * 1.0, w = .122 * RE, k = .0554 * RE, L = .46 * RE, dr = Math.tan(12 * D2R);
    return [[0, 0], [w, -k], [w + L * dr, L], [L * dr, L]].map(([a, b]) => [v[0] * (r0 + b) + u[0] * a, v[1] * (r0 + b) + u[1] * a]);
  };
  const ST = [stone(-1), stone(1)];
  const rotP = (p, psi) => { const x = p[0], y = p[1] - DP, c = Math.cos(psi), s = Math.sin(psi); return [c * x - s * y, s * x + c * y + DP]; };
  const cross = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  const inside = (p, Q) => { let c = false; for (let i = 0, j = Q.length - 1; i < Q.length; j = i++) if ((Q[i][1] > p[1]) !== (Q[j][1] > p[1]) && p[0] < (Q[j][0] - Q[i][0]) * (p[1] - Q[i][1]) / (Q[j][1] - Q[i][1]) + Q[i][0]) c = !c; return c; };
  const hit = (A, B) => {
    for (let i = 0; i < A.length; i++) for (let j = 0; j < B.length; j++) {
      const a = A[i], b = A[(i + 1) % A.length], c = B[j], d = B[(j + 1) % B.length];
      if (cross(a, b, c) * cross(a, b, d) < 0 && cross(c, d, a) * cross(c, d, b) < 0) return true;
    }
    return inside(A[0], B) || inside(B[0], A);
  };
  const touch = (w, psi) => { const S = ST.map(s => s.map(p => rotP(p, psi))); for (let k = -3; k <= 17; k++) { const c = ((k * 24 + w / D2R) % 360 + 540) % 360 - 180; if (Math.abs(c) > 52) continue; const T = toothPoly(k, w); if (hit(T, S[0]) || hit(T, S[1])) return true; } return false; };
  const NT = 90, step = .04 * D2R;
  const settle = (w, psi, lim = 14) => {                             // 发条一直推着擒纵轮：能往前走就走，叉瓦顶回来就退
    let g = 0; while (touch(w, psi) && g++ < 200) w -= step;
    g = 0; while (!touch(w + step, psi) && g++ < lim * 25) w += step;
    return w;
  };
  const TAB = [[], []];                                              // 双数拍（进瓦放行）、单数拍（出瓦放行）
  let W0 = settle(-6 * D2R, FB, 30), w = W0;
  for (let i = 0; i <= NT; i++) { w = settle(w, FB - 2 * FB * i / NT); TAB[0].push(w); }
  for (let i = 0; i <= NT; i++) { w = settle(w, -FB + 2 * FB * i / NT); TAB[1].push(w); }
  const closeErr = (w - W0) / D2R - 24;                              // 两拍应当正好一个齿距

  const AMP = 270 * D2R, TB = .2;
  function state(tau) {                                              // 机芯时间 tau（秒）→ 摆轮角、叉角、擒纵轮转角
    const be = AMP * Math.sin(Math.PI * tau / TB), k = Math.round(tau / TB), even = ((k % 2) + 2) % 2 === 0;
    const near = Math.abs(be) < LIFT, dir = even ? 1 : -1;
    let phi = Math.atan2(RP * Math.sin(be), AB - RP * Math.cos(be));
    if (!near) phi = (tau / TB > k ? dir : -dir) * FB; phi = clamp(phi, -FB, FB);
    const p = clamp((phi * dir + FB) / (2 * FB)) * NT, i = Math.min(NT - 1, Math.floor(p)), T = TAB[even ? 0 : 1];
    const pair = Math.floor(k / 2) * 24 * D2R;
    return { be, psi: -phi, w: pair + lerp(T[i], T[i + 1], p - i) };
  }
  return { D2R, MOD, RE, DP, AB, P, HEAD, LOC, ST, tooth, RP, LF, FB, state, closeErr, TAB, W0, hit, touch };
})();

scene({
  id: 'C-217', name: '机械表剖切', dur: 10, still: 4.6, libs: ['three'],
  fonts: ["900 40px 'Noto Serif SC'", "700 40px 'Noto Sans SC'", "400 40px 'Noto Sans SC'", "700 40px 'JetBrains Mono'"],
  text: '拆开机械表后盖旋开，表壳剖掉一角一级比一级快发条的力，一轮一轮往后传快进 10 倍一拍放行半格叉瓦左挡右放，擒纵轮走半个齿距慢放每秒拍齿轮一格一格，把时间走出来盒中心过秒 / 时圈红宝石摆滴答',
  init() {
    const G = C217, { P, D2R } = G;
    const D = three3d({ fov: LAND ? 26 : 30, near: 1, far: 400 }), T = D.THREE, sc = D.scene;
    const Q0 = Q.get('n');
    const A = accum3d(D, { n: Q0 ? +Q0 : 12, up: [0, 0, 1], key: { pos: [-7, 9, 12], size: 4.5, color: '#fff1dc', intensity: 1.5 }, dome: { color: '#dfe8f5', intensity: .8 }, center: [0, 0, 1], radius: 21, map: 2048, ao: .1, exposure: 1.0, bloom: .16, bloomAt: 2.2, vignette: .35, shutter: .6 });
    sc.background = new T.Color('#26332c');
    // 影棚：大柔光箱 + 细灯条，亮度可以超过 1（HDR），过一遍 PMREM 当环境
    {
      const es = new T.Scene(), box = (c, k, w, h, p) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(k), side: T.DoubleSide })); m.position.set(...p); m.lookAt(0, 0, 0); es.add(m); };
      es.background = new T.Color('#5d5750').multiplyScalar(.75);
      box('#fff3e2', 3.6, 11, 8, [-6, 7, 11]); box('#dbe8ff', 3.2, 6, 14, [13, 2, 6]); box('#ffe9cf', 3.4, 16, 3, [0, -13, 6]); box('#ffffff', 4, 2, 12, [-13, -4, 4]); box('#ffffff', 2, 4, 4, [3, -3, 14]); box('#2b3a31', 1, 40, 40, [0, 0, -14]); box('#0c0a09', 1, 20, 2.4, [0, -13, 10]);
      const pm = new T.PMREMGenerator(D.renderer); sc.environment = pm.fromScene(es, .02, .1, 100).texture; pm.dispose();
    }
    // —— 表面加工：用代码画的法线贴图 ——
    const nmap = (n, fn, rep) => {                                   // fn(x, y) → 法线偏移 [dx, dy]
      const c = mk(n, n), g = c.getContext('2d'), im = g.createImageData(n, n);
      for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const [a, b] = fn(x / n, 1 - y / n), i = (y * n + x) * 4, l = Math.hypot(a, b, 1); im.data[i] = 127.5 + 127.5 * a / l; im.data[i + 1] = 127.5 + 127.5 * b / l; im.data[i + 2] = 127.5 + 127.5 / l; im.data[i + 3] = 255; }
      g.putImageData(im, 0, 0); const t = new T.CanvasTexture(c); t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / rep, 1 / rep); t.anisotropy = 8; return t;
    };
    const fine = (x, y, s = 1) => (hash2(Math.floor(x * 512) + 7 * s, 3) - .5) * .1;
    const geneva = nmap(512, (x, y) => { const u = (x * 4 % 1) * 2 - 1; return [u * .09 + (hash2(Math.floor((y * 512 + u * u * 26) / 1.5), 5) - .5) * .02, (hash2(Math.floor((y * 512 + u * u * 26) / 1.5), 9) - .5) * .16]; }, 7.2);
    const perlage = nmap(512, (x, y) => {                            // 珍珠纹：一格格交叠的小圆，每个圆里是同心纹
      let best = null; for (let j = 5; j >= -1 && !best; j--) for (let i = 5; i >= -1 && !best; i--) { const cx = (i + .5 + (((j % 2) + 2) % 2) * .5) / 4, cy = (j + .5) / 4, dx = x - cx, dy = y - cy, r = Math.hypot(dx, dy); if (r < .172) best = [dx / r || 0, dy / r || 0, r]; }
      if (!best) return [0, 0]; const [a, b, r] = best, k = (hash1(Math.floor(r * 230)) - .5) * .2 + (r > .155 ? .14 : .0); return [a * k, b * k];
    }, 2.9);
    const radial = (n, amp, k = 300) => nmap(n, (x, y) => { const dx = x - .5, dy = y - .5, r = Math.hypot(dx, dy) || 1, v = (hash1(Math.floor(r * k)) - .5) * amp; return [dx / r * v, dy / r * v]; }, 1);   // 车纹：同心圆
    const lathe = radial(1024, .22, 420);
    const std = (c, r, m = 1, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: r, metalness: m, ...o });
    const M = {
      steel: std('#c9cdd2', .2), forkm: std('#dfe3e8', .36), brush: std('#b9bcc0', .3), cut: std('#e8792f', .55, .25, { side: T.DoubleSide }), felt: std('#33463b', .95, 0), plate: std('#a9a399', .36, 1, { normalMap: perlage }), bridge: std('#b4aea4', .3, 1, { normalMap: geneva }),
      gold: std('#e0a850', .3), gilt: std('#d8a45c', .32), brass: std('#c98f3f', .2), blue: std('#1d3fae', .18), spring: std('#8a98b4', .2, 1, { side: T.DoubleSide }), dark: std('#3a3430', .4),
      ruby: std('#d4114a', .06, 0, { emissive: '#6a0420', emissiveIntensity: .55 }), pallet: std('#ee1f4e', .05, 0, { emissive: '#8c0a26', emissiveIntensity: .7 }), hair: std('#3f63d6', .3, 1, { side: T.DoubleSide }),
    };
    // —— 造型工具 ——
    const root = new T.Group(); sc.add(root);
    const mesh = (g, m, parent = root, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.position.set(x, y, z); parent.add(o); return o; };
    const grp = (x, y, parent = root) => { const g = new T.Group(); g.position.set(x, y, 0); parent.add(g); return g; };
    const ext = (sh, h, bev = .04, seg = 2, cs = 24) => new T.ExtrudeGeometry(sh, { depth: h - 2 * bev, bevelThickness: bev, bevelSize: bev, bevelOffset: -bev, bevelSegments: seg, curveSegments: cs }).translate(0, 0, bev);
    const cyl = (r, h, n = 40, r2 = r) => new T.CylinderGeometry(r2, r, h, n).rotateX(Math.PI / 2).translate(0, 0, h / 2);
    const turn = (pts, n = 128) => new T.LatheGeometry(pts.map(p => new T.Vector2(p[0], p[1])), n).rotateX(Math.PI / 2);   // [半径, 高度]
    const circ = (sh, x, y, r) => { const p = new T.Path(); p.absarc(x, y, r, 0, TAU, true); sh.holes.push(p); };
    // 齿轮外形：相位 0 时有一个齿正对 +x；节圆上齿厚比齿槽略小，留出侧隙
    const gearShape = (z, m, { ad = 1.1, de = 1.25, tip = .34, th = .46 } = {}) => {
      const r = z * m / 2, sh = new T.Shape(), pa = TAU / z;
      for (let i = 0; i < z; i++) {
        const c = i * pa, pt = (rr, a) => [rr * Math.cos(c + a * pa), rr * Math.sin(c + a * pa)];
        const L = [[r - de * m, -.31], [r - .4 * m, -th / 2 - .012], [r + .1 * m, -th / 2 + .012], [r + .72 * ad * m, -tip * .42], [r + ad * m, -.05], [r + ad * m, .05], [r + .72 * ad * m, tip * .42], [r + .1 * m, th / 2 - .012], [r - .4 * m, th / 2 + .012], [r - de * m, .31]];
        L.forEach(([rr, a], j) => { const q = pt(rr, a); i + j ? sh.lineTo(...q) : sh.moveTo(...q); });
      }
      sh.closePath(); return sh;
    };
    const spokes = (sh, n, ri, ro, w0, w1) => {                      // 镂空出 n 根辐条
      for (let i = 0; i < n; i++) {
        const a0 = i / n * TAU, a1 = (i + 1) / n * TAU, p = new T.Path(), k = 14, pts = [];
        const o0 = Math.asin(w1 / 2 / ro), i0 = Math.asin(Math.min(.95, w0 / 2 / ri));
        for (let j = 0; j <= k; j++) { const a = lerp(a0 + o0, a1 - o0, j / k); pts.push([ro * Math.cos(a), ro * Math.sin(a)]); }
        for (let j = 0; j <= k; j++) { const a = lerp(a1 - i0, a0 + i0, j / k); pts.push([ri * Math.cos(a), ri * Math.sin(a)]); }
        pts.forEach((q, j) => j ? p.lineTo(...q) : p.moveTo(...q)); p.closePath(); sh.holes.push(p);
      }
    };
    const jewel = (x, y, z, r, par, up = 1) => { const g = grp(x, y, par); g.position.z = z; mesh(turn([[r * 1.0, 0], [r * 1.42, 0], [r * 1.5, .05], [r * 1.5, .1], [r * 1.36, .14], [r * 1.02, .06], [r * 1.0, 0]], 48), M.gold, g); mesh(turn([[.08, .02], [r * .3, .02], [r * .62, .09], [r * .96, .08], [r * 1.02, -.04]], 48), M.ruby, g); return g; };
    const screw = (x, y, z, r, par, a = .4, m = M.blue) => { const sh = new T.Shape(); sh.absarc(0, 0, r, 0, TAU); const s = new T.Path(), w = r * .13; [[-r * .99, -w], [r * .99, -w], [r * .99, w], [-r * .99, w]].forEach((q, i) => i ? s.lineTo(...q) : s.moveTo(...q)); const o = mesh(ext(sh, .16, .035, 2, 32), m, par, x, y, z + .06); mesh(cyl(r * .98, .1, 32), m, par, x, y, z); const sl = mesh(new T.BoxGeometry(r * 1.9, r * .24, .012), M.dark, par, x, y, z + .222); sl.rotation.z = a; sl.castShadow = false; return o; };
    const arbor = (g, z0, z1, r = .16) => { mesh(turn([[0, z0 - .25], [.07, z0 - .25], [.08, z0], [r, z0 + .08], [r, z1 - .08], [.08, z1], [.07, z1 + .22], [0, z1 + .24]], 24), M.steel, g); };

    // —— 主夹板、表壳 ——
    { const sh = new T.Shape(); sh.absarc(0, 0, 14.2, 0, TAU); mesh(ext(sh, .8, .08, 2, 160), M.plate, root, 0, 0, -.8); }
    const caseG = grp(0, 0);
    const CUT = 24 * D2R, segG = grp(0, 0), PC = [[14.35, -1.6], [14.35, 5.6], [14.9, 5.9], [15.5, 5.9], [15.5, 6.3], [16.6, 6.3], [17.6, 5.7], [18.5, 4.2], [18.8, 2.2], [18.8, -.6], [18.4, -2.4], [17, -3.6], [14.2, -3.9], [14.2, -1.6], [14.35, -1.6]].reverse(), PF = [[14.35, -1], [14.35, 2.4], [14.05, 2.4], [13.9, .1], [13.9, -1], [14.35, -1]];
    const sector = (pts, f0, len, m, par, n) => {                    // 车削件的一段，两头用断面封口：抽走后看得到壳壁的实心截面
      mesh(new T.LatheGeometry(pts.map(p => new T.Vector2(...p)), n, f0, len).rotateX(Math.PI / 2), m, par);
      for (const f of [f0, f0 + len]) { const sh = new T.Shape(pts.slice(0, -1).map(p => new T.Vector2(...p))), g = new T.ShapeGeometry(sh), v = g.attributes.position; for (let i = 0; i < v.count; i++) { const q = v.getX(i), h = v.getY(i); v.setXYZ(i, q * Math.sin(f), -q * Math.cos(f), h); } g.computeVertexNormals(); mesh(g, M.cut, par); }
    };
    sector(PC, CUT, TAU - 2 * CUT, M.steel, caseG, 200); sector(PC, -CUT, 2 * CUT, M.steel, segG, 36);
    sector(PF, CUT, TAU - 2 * CUT, M.brush, caseG, 160); sector(PF, -CUT, 2 * CUT, M.brush, segG, 30);
    { const mat = mesh(new T.PlaneGeometry(400, 400), M.felt, root, 0, 0, -4); mat.castShadow = false; }
    for (const sx of [-1, 1]) for (const sy of [-1, 1]) {            // 表耳
      const sh = new T.Shape(); sh.moveTo(sx * 9.4, sy * 15.2); sh.lineTo(sx * 9.4, sy * 22.4); sh.quadraticCurveTo(sx * 9.6, sy * 23.6, sx * 10.8, sy * 23.4); sh.lineTo(sx * 12.6, sy * 22.6); sh.quadraticCurveTo(sx * 14.6, sy * 17, sx * 16.4, sy * 8.6); sh.lineTo(sx * 14, sy * 10); sh.closePath();
      mesh(ext(sh, 5.2, .5, 3), M.steel, caseG, 0, 0, -3.2);
    }
    { const sh = gearShape(32, .26, { ad: .5, de: .5 }), g = ext(sh, 3, .3, 3); g.rotateY(-Math.PI / 2); mesh(g, M.steel, caseG, -19.2, 0, 1.2); mesh(new T.CylinderGeometry(1.5, 1.5, 1.4, 32).rotateZ(Math.PI / 2), M.steel, caseG, -18.9, 0, 1.2); }

    // —— 表背盖：车纹 + 刻字，旋开后提走 ——
    const cap = grp(0, 0);
    {
      const c = mk(1536, 1536), g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1536, 1536); g.translate(768, 768); g.fillStyle = '#4a4642'; g.strokeStyle = '#4a4642';
      const ring = (txt, r, px) => { g.font = `700 ${px}px 'JetBrains Mono'`; const L = [...txt]; L.forEach((ch, i) => { g.save(); g.rotate(i / L.length * TAU); g.textAlign = 'center'; g.fillText(ch, 0, -r); g.restore(); }); };
      ring('HAND-WOUND · 18 000 BEATS PER HOUR · 2.5 HZ · ESCAPE WHEEL 15 TEETH · ', 640, 50);
      g.lineWidth = 5; for (const r of [712, 612]) { g.beginPath(); g.arc(0, 0, r, 0, TAU); g.stroke(); }
      const sc2 = 33, pr = (p) => [p[0] * sc2, -p[1] * sc2];         // 中间刻的就是里面这套轮系的平面图
      for (const [k, r, z] of [['barrel', 5.6, 80], ['center', 4.2, 80], ['third', 3.56, 75], ['fourth', 3.4, 80], ['escape', 2.4, 15], ['balance', 3.6, 0]]) { const [x, y] = pr(P[k]); g.lineWidth = 5; g.beginPath(); g.arc(x, y, r * sc2 - 5, 0, TAU); g.stroke(); g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); if (z) { g.save(); g.lineWidth = 12; g.setLineDash([TAU * r * sc2 / z * .5, TAU * r * sc2 / z * .5]); g.beginPath(); g.arc(x, y, r * sc2 + 1, 0, TAU); g.stroke(); g.restore(); } }
      const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 8;
      const top = new T.CircleGeometry(12.4, 160), m = std('#c6c9cd', .3, 1, { map: tx, normalMap: lathe });
      mesh(turn([[0, 0], [15.2, 0], [15.5, .1], [15.4, .45], [14.2, .6], [13.6, .95], [12.6, .95], [12.4, .85]], 200), M.steel, cap); mesh(top, m, cap, 0, 0, .85);
      for (let i = 0; i < 6; i++) { const a = i / 6 * TAU, b = mesh(new T.BoxGeometry(1.1, 1.5, .3), M.dark, cap, 13.9 * Math.cos(a), 13.9 * Math.sin(a), .72); b.rotation.z = a; }
    }

    // —— 轮系 ——
    const w = {}; const wheel = (k, z, m, z0, sp, o = {}) => { const g = w[k] = w[k] || grp(...P[k]); const r = z * m / 2, sh = gearShape(z, m); spokes(sh, sp, o.hub || .75, r - 1.9 * m - (o.rim || .22), .5, .34); mesh(ext(sh, .22, .025, 2), M.gold, g, 0, 0, z0); mesh(turn([[0, z0 - .1], [.5, z0 - .1], [.5, z0 + .3], [.42, z0 + .36], [0, z0 + .36]], 40), M.brass, g); return g; };
    const pinion = (k, z, m, z0, h) => { const g = w[k] = w[k] || grp(...P[k]); mesh(ext(gearShape(z, m, { ad: .95, de: 1.45, th: .4, tip: .3 }), h, .04, 2), M.steel, g, 0, 0, z0); };
    {                                                                // 发条盒：外圈齿 + 鼓壁，上盖取下，看得到主发条
      const g = w.barrel = grp(...P.barrel), sh = gearShape(80, G.MOD.bc); circ(sh, 0, 0, 4.6); mesh(ext(sh, .5, .04), M.gilt, g, 0, 0, .45);
      mesh(turn([[0, .4], [5.05, .4], [5.05, 1.85], [4.98, 1.95], [4.78, 1.95], [4.7, 1.85], [4.7, .55], [0, .55]], 160), M.gilt, g);
      mesh(turn([[0, .5], [1.1, .5], [1.1, 1.9], [1.0, 2.0], [.62, 2.0], [.62, 2.25], [.55, 2.3], [0, 2.3]], 64), M.steel, g);
      // 主发条：一条长带，外面几圈贴着盒壁，里面绕在条轴上
      const pts = [], N = 1500, turns = 11; for (let i = 0; i <= N; i++) { const u = i / N, r = 1.12 + (4.68 - 1.12) * Math.pow(u, .78), a = u * turns * TAU; pts.push([r * Math.cos(a), r * Math.sin(a)]); }
      mesh(ribbon(pts, .07, 1.15), M.spring, g, 0, 0, .62);
    }
    function ribbon(pts, th, h) {                                    // 沿折线拉出矩形截面的带子
      const n = pts.length, v = new Float32Array(n * 8 * 3), nr = new Float32Array(n * 8 * 3), ix = [];
      for (let i = 0; i < n; i++) {
        const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l;
        const q = [[1, 0, nx, ny, 0], [1, 1, nx, ny, 0], [1, 1, 0, 0, 1], [-1, 1, 0, 0, 1], [-1, 1, -nx, -ny, 0], [-1, 0, -nx, -ny, 0], [-1, 0, 0, 0, -1], [1, 0, 0, 0, -1]];
        q.forEach(([s, t, a1, a2, a3], j) => { const o = (i * 8 + j) * 3; v[o] = pts[i][0] + nx * s * th / 2; v[o + 1] = pts[i][1] + ny * s * th / 2; v[o + 2] = t * h; nr[o] = a1; nr[o + 1] = a2; nr[o + 2] = a3; });
        if (i < n - 1) for (const j of [0, 2, 4, 6]) { const o = i * 8 + j; ix.push(o, o + 8, o + 9, o, o + 9, o + 1); }
      }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.BufferAttribute(v, 3)); g.setAttribute('normal', new T.BufferAttribute(nr, 3)); g.setIndex(ix); return g;
    }
    pinion('center', 12, G.MOD.bc, .35, .75); wheel('center', 80, G.MOD.ct, 2.15, 5, { hub: .95 }); arbor(w.center, 0, 3.7, .26);
    pinion('third', 10, G.MOD.ct, 1.95, .65); wheel('third', 75, G.MOD.tf, 2.95, 5); arbor(w.third, 0, 3.75);
    pinion('fourth', 10, G.MOD.tf, 2.75, .65); wheel('fourth', 80, G.MOD.fe, 1.15, 5); arbor(w.fourth, 0, 3.75, .14);
    pinion('escape', 8, G.MOD.fe, .95, .65); arbor(w.escape, 0, 3.75, .11);
    {                                                                // 擒纵轮：15 个棒形齿，外形就是接触计算用的那条折线
      const sh = new T.Shape(), pt = (r, a) => [r * Math.sin(a * D2R), r * Math.cos(a * D2R)]; let first = true;
      for (let k = 0; k < 15; k++) { const b = k * 24; const L = [[G.RE * .72, b - 12.6], ...[3, 2, 1, 0, 5].map(i => [G.tooth[i][0], G.tooth[i][1] + b]), [G.tooth[4][0], G.tooth[4][1] + b], [G.RE * .72, b - .2]]; L.forEach(([r, a]) => { const q = pt(r, a); first ? sh.moveTo(...q) : sh.lineTo(...q); first = false; }); }
      sh.closePath(); spokes(sh, 5, .42, G.RE * .62, .26, .2); mesh(ext(sh, .2, .02, 2), M.steel, w.escape, 0, 0, 2.0); mesh(turn([[0, 1.95], [.3, 1.95], [.3, 2.3], [0, 2.34]], 32), M.brass, w.escape);
    }
    // —— 擒纵叉（局部坐标：叉轴在原点，+y 指向摆轮）——
    const forkG = grp(...P.fork), fork = new T.Group(); forkG.rotation.z = G.LOC; forkG.add(fork); w.fork = fork;
    {
      const mid = G.ST.map(s => { const a = s[2], b = s[3]; return [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - G.DP]; });
      const sh = new T.Shape(), lf = G.LF, sw = .1;                  // 叉身：两臂托着叉瓦，长杆末端是叉口
      const [E1, E2] = mid;
      const pts = [[-.13, .42], [-.1, lf - .75], [-.3, lf - .3], [-.34, lf + .12], [-sw - .06, lf + .16], [-sw, lf - .12], [sw, lf - .12], [sw + .06, lf + .16], [.34, lf + .12], [.3, lf - .3], [.1, lf - .75], [.13, .42], [.42, .26], [E2[0] + .3, E2[1] + .34], [E2[0] + .34, E2[1] - .06], [E2[0] - .2, E2[1] - .2], [.36, -.28], [0, -.34], [-.36, -.28], [E1[0] + .2, E1[1] - .2], [E1[0] - .34, E1[1] - .06], [E1[0] - .3, E1[1] + .34], [-.42, .26]];
      pts.forEach((q, i) => i ? sh.lineTo(...q) : sh.moveTo(...q)); sh.closePath(); mesh(ext(sh, .24, .035, 2), M.forkm, fork, 0, 0, 2.36);
      G.ST.forEach(s => { const q = new T.Shape(); s.forEach((p, i) => i ? q.lineTo(p[0], p[1] - G.DP) : q.moveTo(p[0], p[1] - G.DP)); q.closePath(); mesh(ext(q, .62, .012, 1), M.pallet, fork, 0, 0, 1.86); });
      mesh(turn([[0, -.2], [.07, -.2], [.12, .1], [.12, 2.9], [.07, 3], [.06, 3.1], [0, 3.1]], 24), M.steel, fork); mesh(turn([[0, 2.55], [.26, 2.55], [.26, 2.68], [.2, 2.72], [0, 2.72]], 32), M.brass, fork);
    }
    // —— 摆轮、圆盘钉、游丝 ——
    const balG = grp(...P.balance), bal = new T.Group(); balG.rotation.z = G.LOC; balG.add(bal); w.balance = bal;
    {
      const sh = new T.Shape(); sh.absarc(0, 0, 3.6, 0, TAU); const ho = (a0, a1) => { const p = new T.Path(), ri = .8, ro = 3.12, k = 40, d = .26, d2 = .3, L = []; for (let j = 0; j <= k; j++) { const a = lerp(a0 + d / ro * 1.1, a1 - d / ro * 1.1, j / k); L.push([ro * Math.cos(a), ro * Math.sin(a)]); } for (let j = 0; j <= k; j++) { const a = lerp(a1 - d2 / ri, a0 + d2 / ri, j / k); L.push([ri * Math.cos(a), ri * Math.sin(a)]); } L.forEach((q, i) => i ? p.lineTo(...q) : p.moveTo(...q)); p.closePath(); sh.holes.push(p); };
      ho(0, TAU / 3); ho(TAU / 3, TAU * 2 / 3); ho(TAU * 2 / 3, TAU); mesh(ext(sh, .42, .07, 3, 120), M.gold, bal, 0, 0, 3.3);
      for (let i = 0; i < 12; i++) { const a = (i + .5) / 12 * TAU, s = mesh(new T.CylinderGeometry(.17, .17, .34, 20).rotateZ(Math.PI / 2), M.gold, bal, 3.72 * Math.cos(a), 3.72 * Math.sin(a), 3.51); s.rotation.z = a; }
      mesh(turn([[0, -.2], [.06, -.2], [.12, .2], [.14, 2.6], [.42, 2.66], [.42, 2.8], [.2, 2.84], [.2, 3.2], [.5, 3.3], [.5, 3.8], [.32, 3.9], [.32, 4.3], [.12, 4.4], [.06, 4.9], [0, 4.95]], 40), M.steel, bal);
      { const d = new T.Shape(); d.absarc(0, 0, .86, 0, TAU); mesh(ext(d, .12, .02, 1, 48), M.steel, bal, 0, 0, 2.72); }      // 圆盘
      mesh(cyl(.092, .62, 20), M.pallet, bal, 0, -G.RP, 2.3);                                  // 圆盘钉（红宝石），拨叉口
    }
    const HN = 720, hairPts = Array.from({ length: HN + 1 }, () => [0, 0]), hair = mesh(ribbon(hairPts, .035, .2), M.hair, balG, 0, 0, 4.02); hair.frustumCulled = false;
    const hairAt = (be) => {                                         // 游丝：外端固定在摆夹板上，内端跟着摆轮转，圈距随摆角收放
      const turns = 11, v = hair.geometry.attributes.position.array, nr = hair.geometry.attributes.normal.array, h = .2, th = .035, aOut = 2.2;
      const pt = (u) => { const br = 1 + .055 * (-be / 4.7) * Math.sin(Math.PI * u), r = (.36 + (2.05 - .36) * u) * br, a = aOut - (1 - u) * turns * TAU + (1 - u) * be; return [r * Math.cos(a), r * Math.sin(a)]; };
      for (let i = 0; i <= HN; i++) hairPts[i] = pt(i / HN);
      for (let i = 0; i <= HN; i++) {
        const a = hairPts[Math.max(0, i - 1)], b = hairPts[Math.min(HN, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = (b[1] - a[1]) / l, ny = -(b[0] - a[0]) / l, [px, py] = hairPts[i];
        const S1 = [1, 1, 1, -1, -1, -1, -1, 1], S2 = [0, 1, 1, 1, 1, 0, 0, 0];
        for (let j = 0; j < 8; j++) { const o = (i * 8 + j) * 3; v[o] = px + nx * S1[j] * th / 2; v[o + 1] = py + ny * S1[j] * th / 2; v[o + 2] = S2[j] * h; const side = j < 2 ? 1 : (j === 4 || j === 5) ? -1 : 0; nr[o] = nx * side; nr[o + 1] = ny * side; nr[o + 2] = side ? 0 : j < 4 ? 1 : -1; }
      }
      hair.geometry.attributes.position.needsUpdate = hair.geometry.attributes.normal.needsUpdate = true;
    };

    // —— 夹板：把几段胶囊和圆拼成外形 ——
    const blob = (parts, holes = []) => {                            // parts：[x0, y0, x1, y1, r0, r1]；用场的等值线描出并集外轮廓，转角自然倒圆
      const f = (x, y) => { let s = 0; for (const [a, b, c, d, r0, r1] of parts) { const l2 = (c - a) ** 2 + (d - b) ** 2 || 1e-9, u = clamp(((x - a) * (c - a) + (y - b) * (d - b)) / l2), dd = Math.hypot(x - a - u * (c - a), y - b - u * (d - b)) - lerp(r0, r1, u); s += Math.exp(-dd * 5); } return Math.max(-Math.log(s) / 5, Math.hypot(x, y) - 13.75); };
      const st = .16, key = (x, y) => x + ',' + y, seg = new Map(), n = 90, F = new Map(), at = (i, j) => { const k = key(i, j); if (!F.has(k)) F.set(k, f(i * st, j * st)); return F.get(k); };
      const E = (i, j, i2, j2) => { const a = at(i, j), b = at(i2, j2), u = a / (a - b); return [(i + (i2 - i) * u) * st, (j + (j2 - j) * u) * st]; };
      for (let i = -n; i < n; i++) for (let j = -n; j < n; j++) {
        const c = [[i, j], [i + 1, j], [i + 1, j + 1], [i, j + 1]], s = c.map(q => at(...q) < 0); const cr = [];
        for (let k = 0; k < 4; k++) if (s[k] !== s[(k + 1) % 4]) { const a = c[k], b = c[(k + 1) % 4], o = a[0] < b[0] || a[1] < b[1] ? [a, b] : [b, a]; cr.push([key(o[0].join('_'), o[1].join('_')), E(...o[0], ...o[1]), s[k]]); }
        for (let k = 0; k + 1 < cr.length; k += 2) { const [a, b] = cr[k][2] ? [cr[k], cr[k + 1]] : [cr[k + 1], cr[k]]; seg.set(a[0], { p: a[1], nx: b[0] }); }
      }
      const loops = []; while (seg.size) { const [k0] = seg.keys(); let k = k0; const L = []; while (seg.has(k)) { const s = seg.get(k); seg.delete(k); L.push(s.p); k = s.nx; } if (L.length > 12) loops.push(L); }
      const area = (L) => L.reduce((s, p, i) => { const q = L[(i + 1) % L.length]; return s + p[0] * q[1] - q[0] * p[1]; }, 0) / 2;
      loops.sort((a, b) => Math.abs(area(b)) - Math.abs(area(a)));
      const slim = (L) => L.filter((_, i) => i % 2 === 0), path = (S, L) => { slim(L).forEach((p, i) => i ? S.lineTo(...p) : S.moveTo(...p)); S.closePath(); return S; };
      const sh = path(new T.Shape(), loops[0]); for (const L of loops.slice(1)) sh.holes.push(path(new T.Path(), L));
      for (const [x, y, r] of holes) circ(sh, x, y, r); return sh;
    };
    const br = { a: grp(0, 0), b: grp(0, 0), c: grp(0, 0) }, [bx, by] = P.barrel, [tx3, ty3] = P.third, [fx, fy] = P.fourth, [ex, ey] = P.escape, [ax, ay] = P.balance, [kx, ky] = P.fork;
    {                                                                // 发条盒夹板（左）+ 大钢轮、小钢轮
      const g = br.a; const cwx = -9.6, cwy = -4.2;
      const s = blob([[bx, by, -12.4, 6.2, 2.9, 2.6], [bx, by, -4.2, 12.2, 2.6, 2.2], [bx, by, cwx, cwy, 2.9, 2.9], [cwx, cwy, -5.6, -9.6, 2.7, 2.6], [-12.4, 6.2, -9.5, 9.2, 2.6, 2.6], [-9.5, 9.2, -4.2, 12.2, 2.4, 2.2]], [[bx, by, .5]]);
      mesh(ext(s, .9, .13, 3), M.bridge, g, 0, 0, 3.75);
      for (const [x, y, z] of [[bx, by, 60]]) { const sh = gearShape(z, .115); circ(sh, 0, 0, .55); const o = mesh(ext(sh, .3, .05), M.brush, g, x, y, 4.68); w.ratchet = o; }
      { const sh = gearShape(38, .115); const o = mesh(ext(sh, .3, .05), M.brush, g, bx + .115 * 49.6 * Math.cos(-118 * D2R), by + .115 * 49.6 * Math.sin(-118 * D2R), 4.68); screw(o.position.x, o.position.y, 4.98, .8, g, 1.1); }
      screw(bx, by, 4.96, 1.05, g, .5); screw(-3.9, 12.1, 4.65, .75, g, .9); screw(-12.2, 6.4, 4.65, .75, g, 2); screw(-5.7, -9.4, 4.65, .75, g, .2);
    }
    {                                                                // 轮系夹板（右上）
      const g = br.b, rim = [[2.2, 12.2], [11.6, 5.6], [12.4, -1.2]];
      const s = blob([[0, 0, tx3, ty3, 1.15, 1.15], [tx3, ty3, rim[0][0], rim[0][1], 1.15, 1.5], [tx3, ty3, fx, fy, 1.1, 1.1], [fx, fy, rim[1][0], rim[1][1], 1.1, 1.5], [ex, ey, rim[2][0], rim[2][1], .85, 1.5], [rim[0][0], rim[0][1], 7.6, 10, 1.4, 1.3], [7.6, 10, rim[1][0], rim[1][1], 1.3, 1.4], [rim[1][0], rim[1][1], rim[2][0], rim[2][1], 1.3, 1.3]]);
      mesh(ext(s, .75, .12, 3), M.bridge, g, 0, 0, 3.98); jewel(0, 0, 4.72, .42, g); jewel(tx3, ty3, 4.72, .36, g); jewel(fx, fy, 4.72, .33, g); jewel(ex, ey, 4.72, .3, g);
      rim.forEach(([x, y], i) => screw(x, y, 4.72, .68, g, i));
    }
    {                                                                // 摆夹板（下）
      const g = br.c, s = blob([[ax, ay, 1.6, -9.6, .95, 1.15], [1.6, -9.6, -1.2, -12, 1.15, 1.6], [-1.2, -12, 1.8, -12.6, 1.3, 1.0]]);
      mesh(ext(s, .7, .12, 3), M.bridge, g, 0, 0, 4.95); mesh(cyl(1.5, 5, 40), M.bridge, g, -1.2, -12, 0); jewel(ax, ay, 5.64, .42, g); screw(-1.2, -12, 5.64, .75, g, .7);
      const q = Math.atan2(Math.sin(2.2 + G.LOC), Math.cos(2.2 + G.LOC)), sx = ax + 2.05 * Math.cos(q), sy = ay + 2.05 * Math.sin(q); mesh(cyl(.13, 1.0, 20), M.steel, g, sx, sy, 3.95);   // 外桩
      const s2 = blob([[ax, ay, sx, sy, .7, .3]]); mesh(ext(s2, .18, .03), M.steel, g, 0, 0, 4.76);
    }
    for (const [x, y] of [P.center, P.third, P.fourth, P.escape, P.fork, P.balance]) jewel(x, y, 0, .3, root);
    for (const [x, y] of [[-11, -7.4], [-7.6, -10.9], [-12.9, -2.4], [-9.6, 9.6], [9.3, 9], [11.6, -5.2]]) screw(x, y, 0, .5, root, x, M.steel);

    // —— 机芯时间：实时 → 快进 10 倍 → 慢放 5 倍 → 实时 ——
    const RATE = [[0, 1], [2.3, 1], [2.9, 10], [5.35, 10], [5.95, .2], [8.75, .2], [9.1, 1], [10, 1]], N = 6000, tau = new Float64Array(N + 1);
    const rate = (t) => { for (let i = 1; i < RATE.length; i++) if (t <= RATE[i][0]) { const [a, x] = RATE[i - 1], [b, y] = RATE[i]; return Math.exp(lerp(Math.log(x), Math.log(y), (t - a) / (b - a))); } return 1; };
    for (let i = 0; i < N; i++) tau[i + 1] = tau[i] + rate((i + .5) / N * 10.2) * 10.2 / N;
    const OFF = .06, tauAt = (t) => { const x = clamp(t / 10.2) * N, i = Math.min(N - 1, Math.floor(x)); return OFF + lerp(tau[i], tau[i + 1], x - i); };
    // —— 啮合：先算每个轮子的起始相位，再按齿数比传动 ——
    const ang = (a, b) => Math.atan2(P[b][1] - P[a][1], P[b][0] - P[a][0]);
    const mate = (th1, z1, a, b, z2) => { const al = ang(a, b), f = ((al - th1) * z1 / TAU) % 1; return al + Math.PI - TAU / z2 * (.5 - f); };   // 让 b 的齿槽对着 a 的齿
    const pose = (t) => {
      const s = G.state(tauAt(t)), we = -s.w, z = { escape: we };
      z.fourth = -(z.escape) * 8 / 80; z.third = -z.fourth * 10 / 75; z.center = -z.third * 10 / 80; z.barrel = -z.center * 12 / 80;
      return { s, z };
    };
    const ph = { barrel: 0, center: {}, third: {}, fourth: {}, escape: {} };  // 每根轴上的大轮、轴齿各有自己的相位
    ph.cp = mate(0, 80, 'barrel', 'center', 12); ph.tp = mate(0, 80, 'center', 'third', 10); ph.fp = mate(0, 75, 'third', 'fourth', 10); ph.ep = mate(0, 80, 'fourth', 'escape', 8);
    const cfg = { D, T, A, w, br, cap, segG, root, pose, hairAt, ph, rate, G, P };
    // 轴齿是轴组里的第一个网格：把它按相位转好，大轮相位取 0
    w.center.children[0].rotation.z = ph.cp; w.third.children[0].rotation.z = ph.tp; w.fourth.children[0].rotation.z = ph.fp; w.escape.children[0].rotation.z = ph.ep;
    cfg.apply = (t) => {
      const { s, z } = pose(t); for (const k of ['barrel', 'center', 'third', 'fourth']) w[k].rotation.z = z[k];
      w.escape.rotation.z = z.escape + G.LOC; w.escape.children[0].rotation.z = ph.ep - G.LOC;
      w.fork.rotation.z = s.psi; w.balance.rotation.z = s.be; hairAt(s.be);
      const up = eInCubic(inv(.55, 1.75, t)); cap.position.set(up * 26, up * 14, 5.95 + smooth(.1, .8, t) * .9 + up * 46); cap.rotation.set(-up * .5, up * .7, -smooth(0, 1.5, t) * 1.5); cap.visible = t < 1.85;
      const b1 = eInOutCubic(inv(1.75, 2.75, t)) - eInOutCubic(inv(8.55, 9.45, t)), b2 = eInOutCubic(inv(1.95, 2.95, t)) - eInOutCubic(inv(8.7, 9.6, t)), b3 = eInOutCubic(inv(2.1, 3.1, t)) - eInOutCubic(inv(8.85, 9.75, t));
      const mk0 = smooth(5.5, 6.3, t) * (1 - smooth(8.5, 9.2, t)); sc.environmentIntensity = 1 - .42 * mk0; A.key.intensity = 1.5 - .9 * mk0;
      br.a.position.set(-b1 * 34, b1 * 8, b1 * 24); br.b.position.set(b2 * 26, b2 * 26, b2 * 26); br.c.position.set(b3 * 14, -b3 * 34, b3 * 20);
      br.a.rotation.set(b1 * .5, b1 * .7, 0); br.b.rotation.set(-b2 * .5, b2 * .5, 0); br.c.rotation.set(b3 * .6, 0, 0);
      const sg = eInOutCubic(inv(1.6, 2.7, t)) - eInOutCubic(inv(8.6, 9.5, t)); segG.position.set(0, -sg * 40, sg * 6); segG.visible = sg < .99; br.a.visible = b1 < .99; br.b.visible = b2 < .99; br.c.visible = b3 < .99;
    };
    // 镜头：[秒, {看点 x y z, 距离, 方位角, 俯仰角, 光圈}]
    const cam = LAND ? [
      [0, { x: -7.5, y: 0, z: 3, d: 92, az: -112, el: 50, ap: .25 }], [1.7, { x: -8.5, y: 0, z: 2, d: 74, az: -98, el: 60, ap: .3 }], [3.1, { x: -11.5, y: -1.8, z: 1.5, d: 66, az: -99, el: 56, ap: .3 }], [5.3, { x: -9.2, y: -1.8, z: 1.8, d: 60, az: -84, el: 59, ap: .3 }],
      [6.3, { x: 5.2, y: -3.3, z: 2.2, d: 21, az: -42, el: 64, ap: .11 }], [8.6, { x: 5.5, y: -3.0, z: 2.2, d: 17, az: -18, el: 69, ap: .11 }], [10, { x: -5.5, y: 0, z: 2, d: 80, az: -80, el: 64, ap: .25 }]
    ] : [
      [0, { x: 0, y: 5, z: 3, d: 118, az: -108, el: 54, ap: .3 }], [1.7, { x: 0, y: 3, z: 2, d: 100, az: -98, el: 62, ap: .35 }], [3.1, { x: -.8, y: -.8, z: 1.5, d: 82, az: -96, el: 60, ap: .4 }], [5.3, { x: .3, y: -1.6, z: 1.8, d: 74, az: -86, el: 62, ap: .4 }],
      [6.3, { x: 5.5, y: -4.0, z: 2.2, d: 29, az: -104, el: 66, ap: .13 }], [8.6, { x: 5.7, y: -3.8, z: 2.2, d: 24, az: -118, el: 70, ap: .13 }], [10, { x: 0, y: 4, z: 2, d: 106, az: -84, el: 66, ap: .3 }]
    ];
    cfg.view = (t) => {
      const k = keyAt(cam, t), a = k.az * D2R, e = k.el * D2R, c = D.camera; c.up.set(0, 0, 1);
      c.position.set(k.x + k.d * Math.cos(e) * Math.cos(a), k.y + k.d * Math.cos(e) * Math.sin(a), k.z + k.d * Math.sin(e)); c.lookAt(k.x, k.y, k.z); return { focus: k.d, aperture: k.ap };
    };
    cfg.beats = []; for (let i = 0, k = Math.floor(tau[0] / .2) + 1; i < N; i++) if (OFF + tau[i + 1] >= k * .2) { cfg.beats.push({ t: (i + 1) / N * 10.2, even: k % 2 === 0 }); k++; }
    cfg.proj = (x, y, z) => { const v = new T.Vector3(x, y, z).project(D.camera); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };
    return cfg;
  },
  draw(ctx, t, s, f) {
    ctx.drawImage(s.A.frame(t, (tt) => { s.apply(tt); return s.view(tt); }), 0, 0);
    s.view(t); s.D.camera.updateMatrixWorld(); s.D.camera.updateProjectionMatrix();
    const u = SHORT / 1080, P = s.P, SERIF = "'Noto Serif SC'", SANS = "'Noto Sans SC'", INK = '#F6EEDD';
    const fade = (a, b) => smooth(a, a + .3, t) * (1 - smooth(b - .25, b, t));
    // 每一段一句大字，左下角；下面一行小字写清时间快慢
    const X = LAND ? 100 * u : 76 * u, Y = LAND ? H - 176 * u : H - 300 * u, big = LAND ? 104 * u : 122 * u;
    {
      const g = ctx.createLinearGradient(0, H, LAND ? W * .3 : 0, LAND ? H * .3 : H * .62); g.addColorStop(0, 'rgba(12,18,15,.86)'); g.addColorStop(.5, 'rgba(12,18,15,.6)'); g.addColorStop(1, 'rgba(12,18,15,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
    }
    const head = (a, b, txt, sub, tag) => {
      const k = fade(a, b); if (k <= 0) return; ctx.save(); ctx.globalAlpha = k; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      ctx.font = `900 ${big}px ${SERIF}`; ctx.fillStyle = INK; ctx.fillText(txt, X, Y + (1 - eOutCubic(inv(a, a + .45, t))) * 26 * u);
      ctx.font = `700 ${38 * u}px ${SANS}`; let x = X + 4 * u; const y = Y + 72 * u;
      if (tag) { const w = ctx.measureText(tag).width; ctx.fillStyle = '#E8A94A'; rr(ctx, x, y - 41 * u, w + 32 * u, 56 * u, 8 * u); ctx.fill(); ctx.fillStyle = '#1B1510'; ctx.fillText(tag, x + 16 * u, y); x += w + 54 * u; }
      ctx.fillStyle = INK; ctx.fillText(sub, x, y); ctx.restore();
    };
    head(.12, 2.35, '拆开机械表', '后盖旋开，表壳剖掉一角'); head(2.6, 5.6, '一级比一级快', '发条的力，一轮一轮往后传', '快进 10 倍');
    head(6.0, 8.7, '一拍放行半格', '叉瓦左挡右放，擒纵轮走半个齿距', '慢放 5 倍'); head(8.95, 11, '每秒 5 拍', '齿轮一格一格，把时间走出来');
    // 轮名、齿数、转速 + 转向弧线
    const tag = (p, off, a, L1, L2, k) => {
      if (k <= 0) return; const [x, y] = p, qx = x + off[0] * u, qy = y + off[1] * u; ctx.save(); ctx.globalAlpha = k;
      ctx.font = `700 ${34 * u}px ${SANS}`; const w1 = ctx.measureText(L1).width; ctx.font = `700 ${29 * u}px ${SANS}`; const w = Math.max(w1, L2 ? ctx.measureText(L2).width : 0) + 36 * u, h = (L2 ? 100 : 60) * u;
      const bx = clamp(off[0] < 0 ? qx - w : qx, 40 * u, W - w - 40 * u), by = qy - h / 2;
      ctx.strokeStyle = INK; ctx.lineWidth = 2.5 * u; ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(qx, qy); ctx.stroke(); ctx.fillStyle = INK; ctx.beginPath(); ctx.arc(x, y, 6 * u, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(17,24,20,.86)'; rr(ctx, bx, by, w, h, 6 * u); ctx.fill(); ctx.fillStyle = a; ctx.fillRect(bx, by, 6 * u, h);
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK; ctx.font = `700 ${34 * u}px ${SANS}`; ctx.fillText(L1, bx + 20 * u, by + (L2 ? 32 : 31) * u);
      if (L2) { ctx.fillStyle = a; ctx.font = `700 ${29 * u}px ${SANS}`; ctx.fillText(L2, bx + 20 * u, by + 72 * u); } ctx.restore();
    };
    const CWC = '#FFC46B', CCWC = '#8FD8FF';                          // 顺时针、逆时针各一种颜色，相邻两轮必定不同
    const arc = (k, r, z, dir, a0, p) => {
      if (p <= 0) return; const n = 40, L = []; for (let i = 0; i <= n * p; i++) { const a = a0 + dir * i / n * 1.9; L.push(s.proj(P[k][0] + r * Math.cos(a), P[k][1] + r * Math.sin(a), z)); }
      if (L.length < 3) return; const e = L[L.length - 1], q = L[L.length - 3], an = Math.atan2(e[1] - q[1], e[0] - q[0]), c = dir < 0 ? CWC : CCWC;
      for (const [col, w] of [['rgba(10,14,12,.75)', 17], [c, 9]]) { ctx.strokeStyle = ctx.fillStyle = col; ctx.lineWidth = w * u; ctx.lineCap = 'butt'; ctx.lineJoin = 'round'; ctx.beginPath(); L.forEach((v, i) => i ? ctx.lineTo(...v) : ctx.moveTo(...v)); ctx.stroke(); }
      ctx.save(); ctx.translate(...e); ctx.rotate(an); ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(30 * u, 0); ctx.lineTo(-6 * u, 19 * u); ctx.lineTo(-6 * u, -19 * u); ctx.fill(); ctx.restore();
    };
    const out = 1 - smooth(5.3, 5.6, t);
    const WH = LAND ? [['barrel', 3.4, 2, -1, 2.6, '发条盒', '0.15 圈 / 时', [-150, -190]], ['center', 3.0, 2.4, 1, -2.4, '中心轮', '1 圈 / 时', [-120, 250]], ['third', 2.5, 3.2, -1, 2.4, '过轮', '8 圈 / 时', [60, -190]], ['fourth', 2.4, 1.4, 1, -.9, '秒轮', '60 圈 / 时', [200, -150]], ['escape', 1.7, 2.2, -1, 1.6, '擒纵轮', '600 圈 / 时', [230, 60]]]
      : [['barrel', 3.4, 2, -1, 2.6, '发条盒', '0.15 圈 / 时', [-10, -330]], ['center', 3.0, 2.4, 1, -2.4, '中心轮', '1 圈 / 时', [-120, 330]], ['third', 2.5, 3.2, -1, 2.4, '过轮', '8 圈 / 时', [-20, -300]], ['fourth', 2.4, 1.4, 1, -.9, '秒轮', '60 圈 / 时', [20, -300]], ['escape', 1.7, 2.2, -1, 1.6, '擒纵轮', '600 圈 / 时', [-20, 420]]];
    WH.forEach(([k, r, z, dir, a0, n1, n2, off], i) => { const a = 2.8 + i * .32, q = inv(a, a + .4, t); if (q <= 0 || out <= 0) return; ctx.save(); ctx.globalAlpha = out; arc(k, r, z, dir, a0, eOutCubic(q)); ctx.restore(); tag(s.proj(P[k][0], P[k][1], z + .4), off, dir < 0 ? CWC : CCWC, n1, n2, q * out); });
    // 特写：三个名字 + 每次放行跳一个「滴」「答」
    const k3 = fade(6.35, 8.65);
    if (k3 > 0) {
      const lp = (x, y) => { const c = Math.cos(s.G.LOC), n = Math.sin(s.G.LOC); return [P.fork[0] + c * x - n * y, P.fork[1] + n * x + c * y]; };
      const e = lp(-1.45, -1.0), pr = (q, z) => s.proj(q[0], q[1], z);
      tag(pr([P.escape[0], P.escape[1]], 2.4), LAND ? [250, -40] : [300, -170], CWC, '擒纵轮 15 齿', '', k3); tag(pr(lp(LAND ? -1.35 : 1.35, -.42), 2.45), LAND ? [130, 170] : [-190, -230], '#FF5F82', '红宝石叉瓦', '', k3);
      tag(pr([P.balance[0] - (LAND ? 1.6 : 3.2), P.balance[1] - (LAND ? 2.9 : -2.4)], 3.8), LAND ? [-60, -150] : [-20, -70], CCWC, '摆轮', '', k3);
      for (const b of s.beats) { const q = t - b.t; if (q < 0 || q > .62) continue; const c = pr(b.even ? e : lp(1.45, -1.0), 2.6); ctx.save(); ctx.globalAlpha = k3 * (1 - inv(.25, .62, q)); ctx.font = `900 ${118 * u}px ${SERIF}`; ctx.textAlign = 'center'; ctx.lineWidth = 10 * u; ctx.strokeStyle = 'rgba(17,24,20,.8)'; ctx.lineJoin = 'round'; ctx.fillStyle = '#fff'; const yy = c[1] - (70 + 60 * eOutCubic(q / .62)) * u; ctx.strokeText(b.even ? '滴' : '答', c[0], yy); ctx.fillText(b.even ? '滴' : '答', c[0], yy); ctx.restore(); }
    }
  }
});
