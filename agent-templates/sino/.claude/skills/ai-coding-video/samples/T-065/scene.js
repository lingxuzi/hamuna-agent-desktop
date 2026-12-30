// T-065 建筑分步搭起来：平面图铺在桌上，地基、柱子、楼板、外墙、门窗、屋顶按施工顺序长出来；新加的构件是红色，下一步变白；最后天黑，逐层亮灯
// 素材：数据 building.json（虚构的建筑：轴网、楼层、墙面、施工顺序）；旁白；配乐 CC0。换一栋楼主要改 building.json
// 做法：每个构件是一条记录 {组, 开始时间, 长法, 位置, 尺寸}，同组合成一个 InstancedMesh；每组一种材质，颜色只由时间决定
scene({
  id: 'T-065', name: '建筑分步搭起来', dur: 26, still: 17.2,
  libs: ['three'],
  fonts: ["900 60px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "400 30px 'Noto Sans SC'"],
  text: '一栋楼怎么搭起来南塘社区活动中心虚构项目三层横五跨竖第步共红色这新加的完工天黑灯亮开门平面图首北门厅室书屋梯间茶座廊',

  async init() {
    const A = await loadAssets(), B = JSON.parse(await loadText('building.json'));
    const D = three3d({ fov: LAND ? 26 : 34, near: 5, far: 4000 }), T = D.THREE;
    const acc = accum3d(D, { n: +(Q.get('n') || 4), key: { pos: [-5.5, 8.5, 6.5], size: 1.5, color: '#fff3e2', intensity: 2.5 }, dome: { color: '#dfe9f5', intensity: 1.25 },
      center: [0, 5, 0], radius: 34, map: +(Q.get('map') || 1024), soft: +(Q.get('soft') || 1.4), ao: .34, exposure: .92, bloom: .16, bloomAt: 1.25, vignette: .22, shutter: .3, tone: .55, bias: -.0006, normalBias: .05 });
    studioEnv(D, { top: '#ffffff', mid: '#d8dde2', floor: '#9aa6ad', bottom: '#6f7c84', bars: [[.2, .12, 1, '#ffffff'], [.7, .06, .8, '#ffffff']] });
    const std = (c, { map } = {}) => new T.MeshLambertMaterial({ color: c, ...(map ? { map } : {}) });   // 白模不需要高光，用漫反射材质省一半时间
    const sky = new T.HemisphereLight('#e6edf4', '#a9aeb0', 1.05); D.scene.add(sky);
    const V = (x, y, z) => new T.Vector3(x, y, z);

    // ---- 时间：跟着旁白走 ----
    const q = (k, d) => cueTime(A, k, d);
    const T0 = { base: q('打地基', 5) - .15, fill: q('回填土', 6), ground: q('浇首层', 6.8) - .05, c1: q('柱子和', 7.8) - .05, s2: q('托住', 9.2), c2: q('再立柱', 10.8) - .05, s3: q('再铺板', 11.5) - .05, c3: q('一层一层', 12.3), s4: q('铺到顶', 13.2) - .1,
      wall: q('才轮到', 15.6) - .1, win: q('装门窗', 18.2) - .2, roof: q('架起坡', 19.5) - .3, rain: q('雨水', 20.6), night: q('天黑', 22) - .1, light: q('灯亮', 22.5), open: q('开门', 23.1) };
    const order = ['base', 'ground', 'c1', 's2', 'c2', 's3', 'c3', 's4', 'wall', 'win', 'roof'];
    const next = k => k === 'roof' ? T0.night : T0[order[order.indexOf(k) + 1]];

    // ---- 构件清单 ----
    const G = {};                                             // 组：{t0, white 变白的时刻, end 最终颜色, box: [], cyl: []}
    const grp = (k, t0, white, end = '#F2F1ED') => (G[k] ||= { t0, white, end, box: [], cyl: [] });
    const X = B.axes.x, Z = B.axes.z, gy = B.ground;
    const add = (g, mode, t, d, p, s, o = {}) => g[o.cyl ? 'cyl' : 'box'].push({ mode, t, d, p, s, rz: o.rz || 0, ry: o.ry || 0 });
    // 地基：独立基础 → 短柱 → 地梁
    const base = grp('base', T0.base, T0.ground), sp = T0.ground - T0.base;
    X.forEach((x, i) => Z.forEach((z, j) => { const t = T0.base + (i + j) * .045; add(base, 'up', t, .3, [x, .3, z], [2.6, .6, 2.6]); add(base, 'up', t + .22, .3, [x, .85, z], [.9, .5, .9]); }));
    Z.forEach((z, j) => X.slice(1).forEach((x, i) => add(base, 'x', T0.base + .34 + (i + j) * .04, .3, [x - 3, .86, z], [6, .5, .45])));
    X.forEach((x, i) => Z.slice(1).forEach((z, j) => add(base, 'z', T0.base + .38 + (i + j) * .04, .3, [x, .86, z - 3], [.45, .5, 6])));
    // 回填土和首层地面
    const fill = grp('fill', T0.fill, T0.fill, '#C9C6BD'); add(fill, 'up', T0.fill, T0.ground - T0.fill + .05, [0, .575, 0], [B.site[0] * 2, 1.15, B.site[1] * 2]);
    const gnd = grp('ground', T0.ground, T0.c1);
    for (let i = 0; i < 10; i++) add(gnd, 'x', T0.ground + i * .05, .3, [-15.6 + 1.56 + i * 3.12, (1.1 + gy) / 2, 0], [3.12, gy - 1.1, 19.2]);
    add(gnd, 'z', T0.ground + .55, .3, [12, 1.22, 10.4], [5.6, .24, 1.8]);
    // 每层：柱子、楼梯间、梁、板
    B.floors.forEach((f, k) => {
      const c = grp('c' + (k + 1), T0['c' + (k + 1)], next('c' + (k + 1))), s = grp('s' + (k + 2), T0['s' + (k + 2)], next('s' + (k + 2)));
      const xs = X.filter(x => x <= f.xEnd), h = f.top - .3 - f.y0, tc = c.t0, ts = s.t0, w = f.xEnd + 15;
      xs.forEach((x, i) => Z.forEach((z, j) => add(c, 'up', tc + (i + (3 - j)) * .04, .42, [x, f.y0 + h / 2, z], [.62, h, .62], { cyl: 1 })));
      const [x0, x1] = B.core.x, [z0, z1] = B.core.z, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      [[cx, z0, x1 - x0, .28], [x0, cz, .28, z1 - z0], [x1, cz, .28, z1 - z0], [cx - .8, z1, x1 - x0 - 1.6, .28]].forEach(([a, b, u, v], i) => add(c, 'up', tc + .15 + i * .06, .5, [a, f.y0 + h / 2, b], [u, h, v]));
      Z.forEach((z, j) => xs.slice(1).forEach((x, i) => add(s, 'x', ts + (i + 3 - j) * .035, .28, [x - 3, f.top - .55, z], [6, .5, .4])));
      xs.forEach((x, i) => Z.slice(1).forEach((z, j) => add(s, 'z', ts + .06 + (i + j) * .035, .28, [x, f.top - .55, z - 3], [.4, .5, 6])));
      const n = Math.round((w + 1.2) / 3); for (let i = 0; i < n; i++) { const a = (w + 1.2) / n; add(s, 'x', ts + .38 + i * .045, .3, [-15.6 + a * (i + .5), f.top - .15, 0], [a, .3, 19.2]); }
    });
    // 外墙和门窗：墙面按模块排，S 实墙、W 窗、G 落地玻璃
    const glass = [], wt = (T0.win - T0.wall) / 3;
    const win = grp('win', T0.win, T0.roof - .1, '#8C969C');
    B.floors.forEach((f, k) => {
      const g = grp('wall' + k, T0.wall + k * wt, k < 2 ? T0.wall + (k + 1) * wt : T0.win), h = f.top - .3 - f.y0, OFF = .45;
      const ew = f.walls, corner = (a, b, p) => [p[0] + (a.out[0] + b.out[0]) * OFF, p[1] + (a.out[1] + b.out[1]) * OFF];
      ew.forEach((e, m) => {
        const pv = ew[(m + ew.length - 1) % ew.length], nx = ew[(m + 1) % ew.length], a = corner(pv, e, e.from), b = corner(e, nx, e.to), n = e.mods.length, ax = Math.abs(b[0] - a[0]) > .1;
        const L = Math.hypot(b[0] - a[0], b[1] - a[1]), u = L / n, sz = (len, hh, th) => ax ? [len, hh, th] : [th, hh, len];
        add(g, 'drop', g.t0 + m * .05, .35, [a[0], f.y0 + h / 2, a[1]], [.34, h, .34]);
        [...e.mods].forEach((c, i) => {
          const p = (i + .5) / n, x = lerp(a[0], b[0], p), z = lerp(a[1], b[1], p), t = g.t0 + .04 + (i / n) * wt * .55 + m * .02, tw = T0.win + k * .16 + (i / n) * .35;
          if (c === 'S') { add(g, 'drop', t, .35, [x, f.y0 + h / 2, z], sz(u - .03, h, .25)); return; }
          const sill = c === 'G' ? .14 : 1.0, lin = c === 'G' ? .4 : .6, gh = h - sill - lin, my = f.y0 + sill + gh / 2;
          add(g, 'drop', t, .35, [x, f.y0 + sill / 2, z], sz(u, sill, .25)); add(g, 'drop', t + .08, .35, [x, f.top - .3 - lin / 2, z], sz(u, lin, .25));
          for (const q of [-1, 1]) add(win, 'up', tw, .3, [x + (ax ? q * (u / 2 - .05) : 0), my, z + (ax ? 0 : q * (u / 2 - .05))], sz(.1, gh, .2));
          add(win, 'up', tw + .1, .25, [x, my + gh * .24, z], sz(u, .08, .16)); add(win, 'up', tw + .1, .25, [x, my - gh / 2 + .05, z], sz(u, .1, .2)); add(win, 'up', tw + .1, .25, [x, my + gh / 2 - .05, z], sz(u, .1, .2));
          glass.push({ mode: 'up', t: tw + .12, d: .3, p: [x, my, z], s: sz(u - .08, gh, .05), rz: 0, ry: 0 });
        });
      });
    });
    // 坡屋顶：三个连着的人字坡
    const R = B.roof, gw = (R.x[1] - R.x[0]) / R.gables, half = gw / 2, sl = Math.hypot(half, R.rise), an = Math.atan2(R.rise, half);
    const truss = grp('truss', T0.roof, T0.night), roof = grp('roof', T0.roof + .55, T0.night, '#E4E7E8'), slopes = [];
    for (let i = 0; i < R.gables; i++) {
      const rx = R.x[0] + gw * (i + .5);
      for (let j = 0; j < 7; j++) { const z = -9.3 + j * 3.1, t = T0.roof + i * .08 + j * .04;
        for (const s of [-1, 1]) add(truss, 'drop', t, .4, [rx + s * half / 2, R.eave + R.rise / 2 - .12, z], [sl, .2, .2], { rz: -s * an });
        add(truss, 'drop', t, .4, [rx, R.eave + R.rise / 2 - .1, z], [.16, R.rise - .2, .16]); }
      for (const s of [-1, 1]) for (let j = 0; j < 8; j++) { const w = R.z * 2 / 8, z = -R.z + w * (j + .5), t = T0.roof + .62 + (i * 2 + (s + 1) / 2) * .1 + j * .035, nx = s * Math.sin(an) * .1, ny = Math.cos(an) * .1;
        add(roof, 'drop', t, .38, [rx + s * half / 2 + nx, R.eave + R.rise / 2 + ny, z], [sl + .1, .16, w - .02], { rz: -s * an });
        add(roof, 'drop', t + .05, .38, [rx + s * half / 2 + nx * 2, R.eave + R.rise / 2 + ny * 2, z + w / 2 - .04], [sl + .1, .14, .07], { rz: -s * an }); }
      for (const s of [-1, 1]) slopes.push([rx, s]);
      if (i) add(roof, 'z', T0.roof + 1.25, .3, [R.x[0] + gw * i, R.eave + .2, 0], [.5, .12, R.z * 2 + .3]);
    }
    for (const [x, z] of [[R.x[0] + gw, 10.02], [R.x[0] + gw * 2, 10.02]]) add(roof, 'up', T0.roof + 1.35, .3, [x, (R.eave + gy) / 2, z], [.16, R.eave - gy, .16], { cyl: 1 });   // 落水管
    // 露台栏杆和花池
    const deck = grp('deck', T0.roof + .9, T0.night);
    for (const [y, x0, x1] of [[5.7, 9.75, 15.5], [9.5, 3.75, 9.5]]) { let k = 0;
      const post = (x, z) => add(deck, 'up', T0.roof + .9 + (k++) * .02, .3, [x, y + .55, z], [.07, 1.1, .07]);
      for (let x = x0; x <= x1 + .01; x += (x1 - x0) / 5) { post(x, 9.45); post(x, -9.45); } for (let z = -8; z <= 8; z += 1.6) post(x1, z);
      for (const z of [-9.45, 9.45]) add(deck, 'x', T0.roof + 1.2, .4, [(x0 + x1) / 2, y + 1.1, z], [x1 - x0, .09, .11]); add(deck, 'z', T0.roof + 1.25, .4, [x1, y + 1.1, 0], [.11, .09, 18.9]);
      add(deck, 'up', T0.roof + 1.3, .3, [x1 - .9, y + .28, -1.5], [.9, .55, 9]); }

    // ---- 建网格 ----
    const bx = new T.BoxGeometry(1, 1, 1), cy = new T.CylinderGeometry(.5, .5, 1, 20), insts = [];
    const inst = (geo, list, mat, sh = true) => { if (!list.length) return null; const m = new T.InstancedMesh(geo, mat, list.length); m.castShadow = m.receiveShadow = sh; m.frustumCulled = false; D.scene.add(m); insts.push([m, list]); return m; };
    for (const k in G) { const g = G[k]; g.mat = std('#fff', k === 'win' ? { roughness: .5 } : {}); inst(bx, g.box, g.mat); inst(cy, g.cyl, g.mat); }
    const gm = new T.MeshStandardMaterial({ color: '#8fb0c0', roughness: .5, metalness: .1, transparent: true, opacity: .42, depthWrite: false }), gmesh = inst(bx, glass, gm, false); gmesh.renderOrder = 3;
    // 山墙三角玻璃
    const tri = new T.Shape(); tri.moveTo(-half + .5, 0); tri.lineTo(half - .5, 0); tri.lineTo(0, R.rise - .42); tri.closePath();
    const gab = []; for (let i = 0; i < R.gables; i++) for (const s of [-1, 1]) { const m = new T.Mesh(new T.ShapeGeometry(tri), gm.clone()); m.material.side = T.DoubleSide; m.position.set(R.x[0] + gw * (i + .5), R.eave + .02, s * 9.35); m.renderOrder = 3; D.scene.add(m); gab.push(m);
      }
    // 屋里的暖光：每层一个朝里的壳，只有透过玻璃才看得见
    const glowT = texFrom(64, 256, (g, w, h) => { const r = g.createLinearGradient(0, 0, 0, h); r.addColorStop(0, '#FFE2A8'); r.addColorStop(.35, '#FFC46E'); r.addColorStop(1, '#C9782F'); g.fillStyle = r; g.fillRect(0, 0, w, h); });
    const glow = B.floors.map((f, k) => { const h = f.top - .32 - f.y0, boxes = k ? [[-15, f.xEnd, -9, 9]] : [[-15, 9, -9, 9], [9, 15, -9, 3]], gr = new T.Group();
      boxes.forEach(([a, b, c, d]) => { const m = new T.Mesh(new T.BoxGeometry(b - a + .5, h, d - c + .5), new T.MeshBasicMaterial({ map: glowT, side: T.BackSide })); m.position.set((a + b) / 2, f.y0 + h / 2 + .01, (c + d) / 2); gr.add(m); }); D.scene.add(gr); return gr; });
    const gabGlow = gab.map(m => { const o = new T.Mesh(m.geometry, new T.MeshBasicMaterial({ color: '#FFC46E', side: T.DoubleSide })); o.position.copy(m.position); o.position.z -= Math.sign(m.position.z) * .5; D.scene.add(o); return o; });
    const lamps = [[12, 4.4, 6.2, 34], [-3, 6.5, 17, 34], [12.5, 8.2, 1, 16]].map(([x, y, z, k]) => { const l = new T.PointLight('#FFB25C', 0, 26, 1.7); l.position.set(x, y, z); l.k = k; D.scene.add(l); return l; });
    // 树和小人（白模）
    const treeM = std('#EDEEE9'), ico = new T.IcosahedronGeometry(1, 3), trees = [];
    [[-17, 11.3, 1.25], [-11, 11.4, 1.05], [-4.5, 11.4, 1.3], [2.5, 11.4, 1.1], [17.1, 9, 1.35], [17.1, 1.5, 1.1], [17.1, -6, 1.3], [-17.2, -2, 1.2], [-17.2, 5, 1.0], [14.6, 6.35, .5, 5.7], [14.6, -4.6, .55, 5.7], [8.6, .6, .5, 9.5], [8.6, -4.2, .6, 9.5]].forEach(([x, z, r, y], i) => {
      const g = new T.Group(), y0 = y ? .5 : 0, a = new T.Mesh(cy, treeM), b = new T.Mesh(ico, treeM); a.scale.set(.16, y ? .6 : 2.2, .16); a.position.y = y0 + (y ? .3 : 1.1); b.scale.set(r, r * 1.2, r); b.position.y = y0 + (y ? .8 : 2.2 + r * .9);
      g.add(a, b); g.position.set(x, y || 1.15, z); g.traverse(m => { if (m.isMesh) m.castShadow = m.receiveShadow = true; }); D.scene.add(g); trees.push([g, i]); });
    const cap = new T.CapsuleGeometry(.24, .85, 6, 14), hd = new T.SphereGeometry(.19, 16, 12), folk = [];
    [[11, 12.1, 0, -1.3], [12.6, 12.4, .2, -1.4], [13.6, 11.6, .5, -1.2], [6, 12.2, .9, 0], [-1, 12.2, .4, 0], [-8, 12, .7, 0]].forEach(([x, z, d, v]) => { const g = new T.Group(), a = new T.Mesh(cap, treeM), b = new T.Mesh(hd, treeM); a.position.y = .72; b.position.y = 1.55; g.add(a, b); g.traverse(m => { m.castShadow = m.receiveShadow = !!m.isMesh; }); D.scene.add(g); folk.push({ g, x, z, d, v }); });
    // 雨水：天上落下的细雨丝，加上顺着坡面往檐沟流的浅色长水痕
    const rain = [], drops = [], rnd = mulberry32(8), wet = op => new T.MeshBasicMaterial({ color: '#E4F3FF', transparent: true, opacity: op, depthWrite: false });
    for (let i = 0; i < 130; i++) rain.push({ s: slopes[i % slopes.length], z: lerp(-9.6, 9.6, rnd()), o: rnd(), v: 1.1 + rnd() * .6, l: 1.3 + rnd() * 1.1 });
    for (let i = 0; i < 520; i++) drops.push({ x: lerp(-24, 24, rnd()), z: lerp(-17, 17, rnd()), o: rnd(), v: 1 + rnd() * .35, l: 1 + rnd() * .9 });
    const rainM = new T.InstancedMesh(bx, wet(.8), rain.length), dropM = new T.InstancedMesh(bx, wet(.5), drops.length); [rainM, dropM].forEach(m => { m.frustumCulled = false; D.scene.add(m); });

    // ---- 桌面、图纸、铅笔、比例尺 ----
    const desk = new T.Mesh(new T.PlaneGeometry(4200, 4200), std('#4B6675', { roughness: .95, map: texFrom(512, 512, (g, w, h) => { const im = g.createImageData(w, h), r = mulberry32(4); for (let i = 0; i < w * h; i++) { const v = 236 + r() * 19; im.data.set([v, v, v, 255], i * 4); } g.putImageData(im, 0, 0); }, { rx: 360, ry: 360 }) }));
    desk.rotation.x = -Math.PI / 2; desk.position.y = -.12; desk.receiveShadow = true; D.scene.add(desk); D.scene.background = new T.Color('#3b5361');
    const S = 40, pc = mk(54 * S, 38 * S), ptx = new T.CanvasTexture(pc); ptx.colorSpace = T.SRGBColorSpace; ptx.anisotropy = 16;
    const paper = new T.Mesh(bx, [0, 1, 2, 3, 4, 5].map(i => std('#fff', i === 2 ? { map: ptx, roughness: .95 } : { color: '#EDEBE4' }))); paper.scale.set(54, .1, 38); paper.position.y = -.05; paper.receiveShadow = paper.castShadow = true; D.scene.add(paper);
    { const g = new T.Group(), red = std('#C9252C', { roughness: .4 }), b = new T.Mesh(new T.CylinderGeometry(.55, .55, 15, 6), red), c = new T.Mesh(new T.CylinderGeometry(.55, .12, 2, 6), std('#E3C79C')), d = new T.Mesh(new T.CylinderGeometry(.12, .02, .5, 10), std('#C9252C'));
      b.position.y = 9.9; c.position.y = 1.4; d.position.y = .2; g.add(b, c, d); g.rotation.set(Math.PI / 2, 0, -.42, 'YXZ'); g.rotation.order = 'YXZ'; g.rotation.y = .5; g.position.set(20.5, .55, 17); g.traverse(m => { m.castShadow = m.receiveShadow = true; }); D.scene.add(g); }
    { const m = new T.Mesh(bx, [0, 1, 2, 3, 4, 5].map(i => i === 2 ? std('#fff', { map: texFrom(2048, 128, (g, w, h) => { g.fillStyle = '#F4F2EC'; g.fillRect(0, 0, w, h); g.fillStyle = '#2b3a44'; for (let i = 0; i <= 100; i++) g.fillRect(24 + i * 20, 0, 3, i % 10 ? (i % 5 ? 28 : 42) : 60); }) }) : std('#F4F2EC'))); m.scale.set(30, .35, 2.4); m.position.set(-9, .12, -21.5); m.rotation.y = .035; m.castShadow = m.receiveShadow = true; D.scene.add(m); }

    // 平面图：只画出前 p（0–1）
    const px = x => (x + 27) * S, pz = z => (z + 19) * S, INK = '#24323B';
    const plan = p => {
      const g = pc.getContext('2d'); g.fillStyle = '#F6F4EE'; g.fillRect(0, 0, pc.width, pc.height); g.lineCap = 'butt'; g.lineJoin = 'miter';
      const ln = (a, b, c, d, w, col, u) => { u = clamp(u); if (u <= 0) return; g.strokeStyle = col; g.lineWidth = w; g.beginPath(); g.moveTo(px(a), pz(b)); g.lineTo(px(lerp(a, c, u)), pz(lerp(b, d, u))); g.stroke(); };
      const txt = (s, x, z, z0, o = {}) => { g.font = `${o.w || 700} ${z0}px 'Noto Sans SC'`; g.fillStyle = o.c || INK; g.textAlign = o.a || 'center'; g.textBaseline = 'middle'; g.fillText(s, px(x), pz(z)); };
      ln(-26, -18, 26, -18, 3, INK, 1); ln(26, -18, 26, 18, 3, INK, 1); ln(26, 18, -26, 18, 3, INK, 1); ln(-26, 18, -26, -18, 3, INK, 1);
      const RED = '#C9252C'; g.setLineDash([34, 10, 6, 10]);
      X.forEach((x, i) => ln(x, 15.2, x, -15.2, 3, RED, p / .3 - i * .08)); Z.forEach((z, i) => ln(-20.6, z, 20.6, z, 3, RED, p / .3 - .2 - i * .08)); g.setLineDash([]);
      const bub = (x, z, s, u) => { u = clamp(u); if (u <= 0) return; g.beginPath(); g.arc(px(x), pz(z), 38 * eOutBack(u), 0, TAU); g.fillStyle = '#F6F4EE'; g.fill(); g.strokeStyle = INK; g.lineWidth = 4; g.stroke(); txt(s, x, z + .05, 44); };
      X.forEach((x, i) => { bub(x, 16.2, B.axes.xName[i], p / .2 - i * .15); bub(x, -16.2, B.axes.xName[i], p / .2 - i * .15 - .3); }); Z.forEach((z, i) => { bub(-21.6, z, B.axes.zName[i], p / .2 - i * .15); bub(21.6, z, B.axes.zName[i], p / .2 - i * .15 - .3); });
      const W0 = B.floors[0].walls, u0 = inv(.3, .8, p) * W0.length;
      W0.forEach((e, i) => { const u = clamp(u0 - i), n = e.mods.length; if (u <= 0) return; const o = .45, a = [e.from[0] + e.out[0] * o, e.from[1] + e.out[1] * o], b = [e.to[0] + e.out[0] * o, e.to[1] + e.out[1] * o];
        [...e.mods].forEach((c, j) => { if (j / n > u) return; const l = (q, w, col, dx = 0) => ln(lerp(a[0], b[0], j / n) + e.out[0] * dx, lerp(a[1], b[1], j / n) + e.out[1] * dx, lerp(a[0], b[0], (j + 1) / n) + e.out[0] * dx, lerp(a[1], b[1], (j + 1) / n) + e.out[1] * dx, w, col, 1); if (c === 'S') l(0, 17, INK); else { l(0, 3, INK, -.18); l(0, 3, INK, .18); l(0, 3, INK); } }); });
      const cu = inv(.45, .7, p); X.forEach((x, i) => Z.forEach((z, j) => { const u = clamp(cu * 3 - (i + j) * .25); if (u > 0) { g.fillStyle = INK; const w = 32 * eOutBack(u); g.fillRect(px(x) - w / 2, pz(z) - w / 2, w, w); } }));
      const [x0, x1] = B.core.x, [z0, z1] = B.core.z, k = inv(.6, .85, p); ln(x0, z0, x1, z0, 13, INK, k * 4); ln(x1, z0, x1, z1, 13, INK, k * 4 - 1); ln(x0, z0, x0, z1, 13, INK, k * 4 - 1); ln(x0, z1, x1 - 1.6, z1, 13, INK, k * 4 - 2);
      for (let i = 0; i < 7; i++) ln(x0 + .3 + i * .45, z0 + .3, x0 + .3 + i * .45, z1 - 2.6, 3, INK, k * 6 - i * .5);
      ln(-3, -8.8, -3, -1, 9, INK, k * 3); ln(-3, -1, -14.8, -1, 9, INK, k * 3 - .8); ln(3, -8.8, 3, -1.2, 9, INK, k * 3 - .4); ln(3, -1.2, 9, -1.2, 9, INK, k * 3 - 1.2);
      g.globalAlpha = inv(.75, .95, p); B.rooms.forEach(([s, x, z]) => txt(s, x, z, 46)); txt(B.name + ' 首层平面图', 25, 13.9 + 3.2, 0.1); g.globalAlpha = 1;
      g.globalAlpha = inv(.1, .4, p); txt('首层平面图', -25, 16.6, 0.1); g.globalAlpha = 1;
      X.slice(1).forEach((x, i) => { const u = p / .3 - .5 - i * .1; ln(x - 6, -13.9, x, -13.9, 3, INK, u); if (u > .9) { txt('6000', x - 3, -14.5, 30, { w: 400 }); for (const q of [x - 6, x]) ln(q - .25, -13.65, q + .25, -14.15, 5, INK, 1); } });
      ptx.needsUpdate = true;
    };
    return { sky, A, B, D, T, V, acc, T0, order, G, insts, rain, rainM, drops, dropM, an, half, R, slopes, gab, gabGlow, glow, lamps, trees, folk, gm, plan, pp: -1, C1: new T.Color('#CF2027'), C2: new T.Color(), M: new T.Matrix4(), Qn: new T.Quaternion(), P: V(0, 0, 0), Sc: V(1, 1, 1), ax: V(0, 0, 1), BG: [new T.Color('#3b5361'), new T.Color('#0b1420')], KC: [new T.Color('#fff3e2'), new T.Color('#5f86c4')], DC: [new T.Color('#dfe9f5'), new T.Color('#3f5f96')] };
  },

  draw(ctx, t, s) {
    const { T, D, acc, T0, G, B } = s, F = "'Noto Sans SC'";
    const night = smooth(T0.night, T0.night + 1.3, t);
    // 图纸
    const pp = Math.round(lerp(.12, 1, eOutCubic(inv(-.25, 3.4, t))) * 300) / 300; if (pp !== s.pp) { s.plan(pp); s.pp = pp; }
    // 构件
    for (const [m, list] of s.insts) {
      let any = false;
      list.forEach((e, i) => {
        const u = inv(e.t, e.t + e.d, t), k = eOutCubic(u); let [x, y, z] = e.p, [a, b, c] = e.s;
        if (u <= 0) { s.Sc.set(0, 0, 0); } else { any = true;
          if (e.mode === 'up') { y += -b / 2 + b * k / 2; b *= k; } else if (e.mode === 'x') { x += -a / 2 + a * k / 2; a *= k; } else if (e.mode === 'z') { z += -c / 2 + c * k / 2; c *= k; } else { y += (1 - k) * 4.5; const q = Math.min(1, u * 4); a *= q; b *= q; c *= q; }
          s.Sc.set(Math.max(a, 1e-4), Math.max(b, 1e-4), Math.max(c, 1e-4)); }
        s.Qn.setFromAxisAngle(s.ax, e.rz); s.M.compose(s.P.set(x, y, z), s.Qn, s.Sc); m.setMatrixAt(i, s.M);
      });
      m.visible = any; m.instanceMatrix.needsUpdate = true;
    }
    for (const k in G) { const g = G[k], w = g.white <= g.t0 ? 1 : smooth(g.white - .05, g.white + .4, t); g.mat.color.copy(s.C1).lerp(s.C2.set(g.end), w); g.mat.emissive.copy(s.C1); g.mat.emissiveIntensity = .16 * (1 - w); }
    s.gab.forEach((m, i) => { const u = inv(T0.roof + .5 + i * .05, T0.roof + .9 + i * .05, t); m.visible = u > 0; m.scale.set(u, u, 1); m.material.opacity = .42 * (1 - .5 * night); });
    s.gm.opacity = lerp(.42, .16, night);
    // 灯：一层一层亮
    const on = k => { const u = t - T0.light - k * .28; return u <= 0 ? 0 : u < .06 ? .7 : u < .12 ? .25 : smooth(.12, .4, u) * .75 + .25; };
    s.glow.forEach((g, k) => { const v = on(k); g.visible = v > 0; g.children.forEach(m => m.material.color.setScalar(v * 1.25)); });
    s.gabGlow.forEach(m => { const v = on(3); m.visible = v > 0; m.material.color.set('#FFC46E').multiplyScalar(v * 1.15); });
    s.lamps.forEach((l, i) => { l.intensity = l.k * on([0, 0, 1][i]); l.visible = night > 0; });
    s.trees.forEach(([g, i]) => { const u = eOutBack(inv(T0.rain - .1 + i * .05, T0.rain + .4 + i * .05, t)); g.visible = u > 0; g.scale.setScalar(Math.max(u, .001)); });
    s.folk.forEach(o => { const u = inv(T0.night + o.d * .5, T0.night + .4 + o.d * .5, t); o.g.visible = u > 0; const w = Math.max(0, t - T0.open) * (o.v ? 1 : 0); o.g.position.set(o.x, Math.max(1.15, o.z - w < 11.2 ? 1.34 : 0, o.z - w < 9.6 ? 1.5 : 0), o.z - w * .95); o.g.scale.setScalar(Math.max(eOutCubic(u), .001)); });
    // 雨水：屋面全合上才下，坡面上的水痕跟着流起来
    { const a = inv(T0.rain + .1, T0.rain + .35, t) * (1 - inv(T0.night - .25, T0.night + .05, t)); s.rainM.visible = s.dropM.visible = a > 0;
      if (a > 0) {
        s.Qn.identity(); s.drops.forEach((r, i) => { const u = ((t - T0.rain) * r.v + r.o + 1) % 1; s.M.compose(s.P.set(r.x, lerp(27, .6, u), r.z), s.Qn, s.Sc.set(.05, r.l * a + 1e-4, .05)); s.dropM.setMatrixAt(i, s.M); }); s.dropM.instanceMatrix.needsUpdate = true;
        s.rain.forEach((r, i) => { const u = ((t - T0.rain) * r.v + r.o + 1) % 1, [rx, sg] = r.s, d = u * s.half; s.Qn.setFromAxisAngle(s.ax, -sg * s.an); const e = a * Math.min(1, u * 5, (1 - u) * 5); s.M.compose(s.P.set(rx + sg * d + sg * Math.sin(s.an) * .3, s.R.eave + s.R.rise * (1 - u) + Math.cos(s.an) * .3, r.z), s.Qn, s.Sc.set(r.l * e + 1e-4, .04, .07)); s.rainM.setMatrixAt(i, s.M); }); s.rainM.instanceMatrix.needsUpdate = true;
      } }
    // 天色
    D.scene.background.copy(s.BG[0]).lerp(s.BG[1], night); acc.key.color.copy(s.KC[0]).lerp(s.KC[1], night); acc.dome.color.copy(s.DC[0]).lerp(s.DC[1], night);
    acc.key.intensity = lerp(2.5, .42, night); acc.dome.intensity = lerp(1.25, .5, night); s.sky.intensity = lerp(1.05, .28, night); D.scene.environmentIntensity = lerp(.62, .1, night);
    // 机位：先俯看图纸，再落下来绕着楼慢慢转
    const cam = D.camera, K = LAND
      ? [[0, [-.05, 1.33, 102.7, 0, 0]], [2.6, [0, 1.25, 96.3, 0, 0]], [T0.base + .5, [.42, .72, 94.2, 1.5, 0]], [T0.s2, [.5, .6, 87.7, 4, 0]], [T0.wall, [.62, .52, 85.6, 7, 0]], [T0.win, [.5, .43, 77.0, 7.5, 0]], [T0.rain, [.4, .56, 77.0, 8.5, 0]], [T0.night, [.42, .5, 79.2, 8, 0]], [25, [.55, .3, 70.6, 7.8, 0]], [26, [.57, .29, 70.1, 7.8, 0]]]
      : [[0, [-.05, 1.33, 146.3, 0, 0]], [2.6, [0, 1.25, 138.9, 0, 0]], [T0.base + .5, [.5, .76, 146.3, 1.5, 0]], [T0.s2, [.58, .64, 141.4, 4, 0]], [T0.wall, [.7, .56, 133.9, 7, 0]], [T0.win, [.62, .48, 124.0, 7.5, 0]], [T0.rain, [.52, .6, 121.5, 8.5, 0]], [T0.night, [.54, .54, 124.0, 8, 0]], [25, [.66, .34, 114.1, 7.8, 0]], [26, [.68, .33, 113.5, 7.8, 0]]];
    const [yaw, pit, dist0, ty] = keyAt(K, t), dist = dist0 * (LAND ? 1.08 : 1), sx = LAND ? -W * .165 : 0, sy = LAND ? H * .02 : -H * .03;
    acc.frame(t, () => {
      cam.position.set(Math.sin(yaw) * Math.cos(pit) * dist, ty + Math.sin(pit) * dist, Math.cos(yaw) * Math.cos(pit) * dist); cam.up.set(0, 1, 0); cam.lookAt(0, ty, 0);
      cam.setViewOffset(W, H, sx, sy, W, H); return { focus: dist, aperture: 0 };
    });
    ctx.drawImage(D.canvas, 0, 0);
    cam.updateProjectionMatrix(); cam.updateMatrixWorld();
    const proj = (x, y, z) => { const v = s.V(x, y, z).project(cam); return [(v.x + 1) / 2 * W, (1 - v.y) / 2 * H]; };

    // ---- 文字 ----
    const idx = s.order.reduce((a, k, i) => t >= T0[k === 'ground' ? 'fill' : k] ? i : a, -1), tx = LAND ? 96 : 72, WHITE = '#fff', RED = '#FF5A55';
    const T1 = (str, x, y, z, w, col, a = 1, al = 'left') => { ctx.globalAlpha = a; ctx.font = `${w} ${z}px ${F}`; ctx.textAlign = al; ctx.fillStyle = col; ctx.fillText(str, x, y); ctx.globalAlpha = 1; };
    const shade = LAND ? ctx.createLinearGradient(0, 0, 720, 0) : ctx.createLinearGradient(0, 0, 0, 760); shade.addColorStop(0, 'rgba(22,36,45,.62)'); shade.addColorStop(1, 'rgba(22,36,45,0)'); ctx.fillStyle = shade; LAND ? ctx.fillRect(0, 0, 720, H) : ctx.fillRect(0, 0, W, 760);
    const y0 = LAND ? 400 : 330, done = t >= T0.night;
    if (idx < 0) {
      const a = 1 - inv(T0.base - .35, T0.base - .05, t), big = LAND ? 84 : 104, y0 = LAND ? 400 : 245;
      T1('一栋楼', tx, y0, big, 900, WHITE, a); T1('怎么搭起来', tx, y0 + big * 1.22, big, 900, WHITE, a);
      T1(B.name, tx, y0 + big * 1.22 + 84, LAND ? 36 : 42, 700, WHITE, a); T1('虚构项目 · 三层', tx, y0 + big * 1.22 + (LAND ? 134 : 142), LAND ? 30 : 36, 400, 'rgba(255,255,255,.85)', a);
    } else if (!done) {
      const st = B.steps[idx], st0 = T0[s.order[idx] === 'ground' ? 'fill' : s.order[idx]], p = eOutCubic(inv(st0, st0 + .28, t)), big = LAND ? 108 : 124;
      T1(`第 ${idx + 1} 步`, tx, y0 - big * .98 , LAND ? 40 : 46, 700, RED, 1);
      ctx.save(); ctx.beginPath(); ctx.rect(0, y0 - big * .9, W, big * 1.12); ctx.clip(); T1(st.name, tx, y0 + (1 - p) * big * .8, big, 900, WHITE, p); ctx.restore();
      T1(st.sub, tx, y0 + (LAND ? 66 : 76), LAND ? 36 : 42, 400, WHITE, p);
      // 进度：每步一格
      const n = s.order.length, bw = LAND ? 34 : 60, by = y0 + (LAND ? 112 : 128); for (let i = 0; i < n; i++) { ctx.fillStyle = i < idx ? 'rgba(255,255,255,.9)' : i === idx ? '#E5333A' : 'rgba(255,255,255,.28)'; ctx.fillRect(tx + i * (bw + 8), by, bw, LAND ? 10 : 12); }
      ctx.fillStyle = '#E5333A'; ctx.fillRect(tx, by + 44, 24, 24); T1('红色：这一步新加的', tx + 38, by + 66, LAND ? 28 : 34, 400, 'rgba(255,255,255,.92)');
    } else {
      const a = eOutCubic(inv(T0.open - .1, T0.open + .5, t)), big = LAND ? 76 : 100;
      T1(LAND ? '南塘社区' : B.name, tx, y0 + (1 - a) * 20, big, 900, WHITE, a); if (LAND) T1('活动中心', tx, y0 + big * 1.22 + (1 - a) * 20, big, 900, WHITE, a);
      T1('11 步，从图纸到开门', tx, y0 + (LAND ? big * 1.22 + 72 : 82), LAND ? 36 : 44, 400, '#FFD9A0', a);
    }
    const c = cueAt(s.A, t - .42); if (c) caption(ctx, c.text, { size: LAND ? 46 : 54, y: LAND ? H - 54 : H - 250, bg: 'rgba(18,28,35,.78)' });
  }
});
