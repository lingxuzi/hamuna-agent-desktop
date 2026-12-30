// C-078 体素世界：一座湖边小村全部由统一尺寸的小方块搭成（约 12 万格），只生成露在外面的面，每个面的四个角按周围方块数算环境光遮蔽；湖面用 mirror3d 真实反射整个村子，瀑布按格子一行行往下滚，水车风车会转。三个机位三种天气：清晨薄雾、蓝调时刻点灯、雨天涟漪。
// 风格提示词：用体素（Voxel）风格：地形、建筑、树木全部由统一尺寸的小立方体搭成，方块表面平涂、带轻微环境光遮蔽和柔和阴影，花和树叶是彩色方块簇，水面半透明并反射天空，镜头在多个机位间缓慢切换，可切换清晨、蓝调时刻、雨天等时段氛围。
// 题材：3D 与实时图形 · 适合：文旅、游戏官网、儿童科普
scene({
  id: 'C-078', name: '体素世界', dur: 9, still: 4.6, libs: ['three'],
  fonts: ["700 44px 'Noto Sans SC'"],
  init() {
    const D = three3d({ shadows: true, fov: LAND ? 32 : 50, far: 600, near: 1 }), T = D.THREE, sc = D.scene, R = mulberry32(78);
    const N = 128, NY = 64, WL = 6, C = new Uint32Array(N * N * NY), E = new Uint8Array(N * N * NY), id = (x, y, z) => x + z * N + y * N * N, inb = (x, y, z) => x >= 0 && z >= 0 && y >= 0 && x < N && z < N && y < NY;
    const col = new T.Color(), hsl = {};
    const set = (x, y, z, c, j = .05, e = 0) => { x = Math.round(x); y = Math.round(y); z = Math.round(z); if (!inb(x, y, z)) return; if (c === 0) { C[id(x, y, z)] = 0; return; } col.set(c); col.getHSL(hsl); col.setHSL(hsl.h + (R() - .5) * j * .15, hsl.s, clamp(hsl.l + (R() - .5) * j, .02, .98)); C[id(x, y, z)] = (col.getHex() + 1) >>> 0; E[id(x, y, z)] = e; };
    const box = (x, y, z, w, h, d, c, j, e) => { for (let a = 0; a < w; a++) for (let b = 0; b < h; b++) for (let k = 0; k < d; k++) set(x + a, y + b, z + k, c, j, e); };
    // 地形：前面是湖，后面是分层的崖壁和雪山，溪流从崖口落进湖里
    const H = new Int16Array(N * N), lake = (x, z) => Math.hypot((x - 56) / 33, (z - 82) / 21) + (fbm(x * .09, z * .09, 3) - .5) * .45;
    for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) {
      let h = 8 + (fbm(x * .05 + 9, z * .05, 4) - .5) * 9; const n = fbm(x * .045 + 3, z * .06 + 7, 4);
      const back = smooth(48, 20, z + (n - .5) * 16), far = smooth(26, 0, z); h += Math.round(back * 3) * 5 + back * n * 9 + far * 22 * n; h += smooth(18, 0, x) * 12 * n + smooth(106, 127, x) * 14 * n;
      const l = lake(x, z); if (l < 1.25) h = lerp(WL + 1, h, smooth(1, 1.25, l)); if (l < 1) h = WL - 1 - 3 * (1 - l);
      if (x > 52 && x < 60 && z > 36 && z < 66) h = Math.min(h, WL - 2); if (x > 53 && x < 59 && z <= 36) h = Math.min(h, 25);
      H[x + z * N] = Math.round(clamp(h, 1, NY - 4));
    }
    const at = (x, z) => H[clamp(Math.round(x), 0, N - 1) + clamp(Math.round(z), 0, N - 1) * N];
    const flat = (x0, z0, w, d) => { const h = Math.max(WL + 1, at(x0 + w / 2, z0 + d / 2)); for (let x = x0 - 1; x < x0 + w + 1; x++) for (let z = z0 - 1; z < z0 + d + 1; z++) H[x + z * N] = h; return h; };
    const sites = [[24, 62, 11, 9, '#C9523C'], [72, 52, 12, 9, '#3F6FA8'], [90, 64, 10, 10, '#C9523C'], [88, 86, 11, 9, '#8A5AA0'], [34, 50, 9, 8, '#D08A34']].map(s => [...s, flat(s[0], s[1], s[2], s[3])]);
    const mill = [98, 50, flat(98, 50, 9, 9)];
    for (let x = 0; x < N; x++) for (let z = 0; z < N; z++) { const h = at(x, z), nb = Math.min(at(x + 1, z), at(x - 1, z), at(x, z + 1), at(x, z - 1)), steep = h - nb > 2;
      for (let y = Math.max(0, Math.min(h, nb) - 3); y < h; y++) { const top = y === h - 1; let c;
        if (h <= WL + 1) c = '#E2CC94'; else if (h > 40) c = top || y > 44 ? '#F3F6FA' : '#8D939C'; else if (steep || h > 34) c = top && !steep ? '#7DAA54' : (y % 5 === 0 ? '#80858E' : '#9399A2'); else c = top ? (fbm(x * .12, z * .12, 2) > .52 ? '#79BE4E' : '#66AE48') : (y > h - 3 ? '#8E6644' : '#9399A2');
        set(x, y, z, c, top ? .05 : .06); } }
    // 植物
    const free = (x, z, r) => at(x, z) > WL + 1 && at(x, z) < 36 && Math.abs(at(x + 2, z) - at(x - 2, z)) < 3 && !sites.some(s => x > s[0] - r && x < s[0] + s[2] + r && z > s[1] - r && z < s[1] + s[3] + r) && !(x > mill[0] - r && x < mill[0] + 9 + r && z > mill[1] - r && z < mill[1] + 9 + r) && !(x > 48 && x < 64 && z < 66) && !(x > 58 && x < 74 && z > 56 && z < 64);
    const pine = (x, z) => { const b = at(x, z), s = 9 + Math.floor(R() * 5); for (let y = 0; y < 3; y++) set(x, b + y, z, '#6B4A2F'); for (let y = 0; y < s; y++) { const r = (1 - y / s) * 3.4 * (y % 3 === 0 ? 1.15 : .75); for (let a = -4; a <= 4; a++) for (let c = -4; c <= 4; c++) if (Math.hypot(a, c) <= r + .2) set(x + a, b + 3 + y, z + c, y % 3 === 2 ? '#2F7A4A' : '#25683F', .05); } };
    const tree = (x, z, pal) => { const b = at(x, z), hh = 5 + Math.floor(R() * 3); for (let y = 0; y < hh; y++) set(x, b + y, z, '#5E4030'); set(x + 1, b + hh - 2, z, '#5E4030'); set(x - 1, b + hh - 1, z + 1, '#5E4030');
      for (const [ox, oy, oz, r] of [[0, 1, 0, 3.6], [2, 0, 1, 2.6], [-2, 1, -1, 2.7], [0, 3, 1, 2.4]]) for (let a = -4; a <= 4; a++) for (let q = -4; q <= 4; q++) for (let c = -4; c <= 4; c++) if (Math.hypot(a, q * 1.25, c) < r - R() * .7) set(x + ox + a, b + hh + oy + q, z + oz + c, pal[Math.floor(R() * pal.length)], .05); };
    const pink = ['#F7A8C4', '#F48FB4', '#FBC6D8'], green = ['#5FAE46', '#4E9C3F', '#79C158'], gold = ['#E8A33B', '#DB8630', '#F0BD56'], spots = [];
    const plant = (n, x0, x1, z0, z1, f, gap) => { let k = 0; for (let i = 0; i < 1500 && k < n; i++) { const x = Math.floor(lerp(x0, x1, R())), z = Math.floor(lerp(z0, z1, R())); if (!free(x, z, 4) || spots.some(p => Math.hypot(p[0] - x, p[1] - z) < gap)) continue; spots.push([x, z]); f(x, z); k++; } };
    for (const [x, z] of [[66, 48], [44, 56], [86, 78], [16, 72]]) { spots.push([x, z]); tree(x, z, pink); }
    plant(10, 14, 118, 46, 122, (x, z) => tree(x, z, R() < .5 ? pink : R() < .6 ? green : gold), 9); plant(34, 4, 124, 6, 48, pine, 6); plant(14, 2, 24, 50, 122, pine, 6);
    for (let i = 0; i < 900; i++) { const x = Math.floor(R() * N), z = Math.floor(R() * N); if (free(x, z, 1) && !C[id(x, at(x, z), z)]) { const f = R(); set(x, at(x, z), z, f < .5 ? '#8FD05C' : ['#FF6B8E', '#FFD34A', '#FFFFFF', '#B98CFF'][i % 4], .06); } }
    // 房子：木骨架、石基、挑檐屋顶、亮灯的窗
    const W1 = '#FFC867';
    for (const [x, z, w, d, rc, h] of sites) { box(x, h, z, w, 1, d, '#7B7F88'); box(x, h + 1, z, w, 6, d, '#F2E6D0', .03); for (const [a, b] of [[0, 0], [w - 1, 0], [0, d - 1], [w - 1, d - 1]]) box(x + a, h + 1, z + b, 1, 6, 1, '#6A4630'); box(x, h + 6, z, w, 1, 1, '#6A4630'); box(x, h + 6, z + d - 1, w, 1, 1, '#6A4630');
      const mid = Math.floor(w / 2); box(x + mid - 1, h + 1, z + d - 1, 2, 4, 1, '#5A3A28'); for (const a of [2, w - 4]) { box(x + a, h + 3, z + d - 1, 2, 2, 1, W1, .02, 1); box(x + a, h + 2, z + d, 2, 1, 1, '#6A4630'); set(x + a + (R() < .5 ? 0 : 1), h + 3, z + d, '#FF6B8E'); } box(x, h + 3, z + 3, 1, 2, 2, W1, .02, 1); box(x + w - 1, h + 3, z + 3, 1, 2, 2, W1, .02, 1);
      const half = Math.ceil(d / 2) + 1; for (let k = 0; k < half; k++) { box(x - 1, h + 7 + k, z - 1 + k, w + 2, 1, 1, rc); box(x - 1, h + 7 + k, z + d - k, w + 2, 1, 1, rc); for (let c = z + k; c < z + d - k; c++) { set(x, h + 7 + k, c, '#F2E6D0', .03); set(x + w - 1, h + 7 + k, c, '#F2E6D0', .03); } } box(x + 2, h + 8, z + 1, 2, half + 2, 2, '#8B6A5A'); }
    // 风车塔身
    { const [x, z, h] = mill; for (let y = 0; y < 18; y++) { const r = 4.2 - y * .09; for (let a = -5; a <= 5; a++) for (let c = -5; c <= 5; c++) if (Math.hypot(a, c) < r) set(x + 4 + a, h + y, z + 4 + c, y < 3 ? '#8A8E96' : '#EFE4D2', .04); } for (let k = 0; k < 5; k++) for (let a = -5; a <= 5; a++) for (let c = -5; c <= 5; c++) if (Math.hypot(a, c) < 4.6 - k) set(x + 4 + a, h + 18 + k, z + 4 + c, '#9A4636'); box(x + 3, h + 9, z + 7, 2, 3, 1, W1, .02, 1); box(x + 3, h, z + 8, 2, 4, 1, '#5A3A28'); }
    // 石拱桥、码头、灯柱
    for (let x = 48; x <= 64; x++) { const y = WL + 2 + Math.round(Math.sqrt(Math.max(0, 81 - (x - 56) ** 2)) * .36); for (let z = 53; z < 58; z++) { set(x, y, z, '#A9A39A'); if (Math.abs(x - 56) > 4) for (let q = WL - 2; q < y; q++) set(x, q, z, '#918C84'); } for (const z of [53, 57]) set(x, y + 1, z, x % 3 ? '#C8C2B8' : '#918C84'); }
    for (let z = 66; z < 90; z++) for (let x = 66; x < 70; x++) { if (z < 70 && H[x + z * N] > WL + 1) continue; set(x, WL + 1, z, (z + x) % 2 ? '#A87A4C' : '#97693F'); } for (const z of [72, 78, 84, 89]) for (const x of [66, 69]) box(x, WL - 3, z, 1, 5, 1, '#6A4630');
    const lamps = []; const lamp = (x, z, b) => { box(x, b, z, 1, 6, 1, '#4B3527'); set(x, b + 6, z, '#FFB548', .02, 1); set(x, b + 7, z, '#7A3428'); lamps.push([x, b + 6, z]); };
    lamp(65, 74, WL); lamp(70, 82, WL); lamp(65, 89, WL); lamp(49, 59, at(49, 59)); lamp(63, 59, at(63, 59)); lamp(84, 74, at(84, 74)); lamp(33, 72, at(33, 72));
    // 生成网格：只留露出的面，四角算遮蔽
    const solid = (x, y, z) => inb(x, y, z) ? C[id(x, y, z)] !== 0 : y < 0;
    const F = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 0, 1], [0, 1, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [1, 0, 0], [0, 0, 1]], [[0, 0, 1], [1, 0, 0], [0, 1, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]]];
    const buf = [0, 1].map(() => ({ p: [], n: [], c: [], i: [] }));
    for (let y = 0; y < NY; y++) for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { const c0 = C[id(x, y, z)]; if (!c0) continue; if (y < WL - 3) continue; col.setHex(c0 - 1); const b = buf[E[id(x, y, z)]];
      for (const [n, u, v] of F) { const X = x + n[0], Y = y + n[1], Z = z + n[2]; if (solid(X, Y, Z)) continue; if (!inb(X, Y, Z) && Y < NY) continue; const k = b.p.length / 3, ao = [];
        for (const [a, q] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const sa = a ? 1 : -1, sq = q ? 1 : -1, s1 = solid(X + u[0] * sa, Y + u[1] * sa, Z + u[2] * sa), s2 = solid(X + v[0] * sq, Y + v[1] * sq, Z + v[2] * sq), s3 = solid(X + u[0] * sa + v[0] * sq, Y + u[1] * sa + v[1] * sq, Z + u[2] * sa + v[2] * sq); const o = s1 && s2 ? 0 : 3 - (s1 + s2 + s3); ao.push(o); const g = [.5, .68, .85, 1][o];
          b.p.push(x - N / 2 + (n[0] > 0 ? 1 : 0) + u[0] * a + v[0] * q, y + (n[1] > 0 ? 1 : 0) + u[1] * a + v[1] * q, z - N / 2 + (n[2] > 0 ? 1 : 0) + u[2] * a + v[2] * q); b.n.push(...n); b.c.push(col.r * g, col.g * g, col.b * g); }
        ao[0] + ao[2] >= ao[1] + ao[3] ? b.i.push(k, k + 1, k + 2, k, k + 2, k + 3) : b.i.push(k + 1, k + 2, k + 3, k + 1, k + 3, k); } }
    const mesh = (b, m) => { const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(b.p, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(b.n, 3)); g.setAttribute('color', new T.Float32BufferAttribute(b.c, 3)); g.setIndex(b.i); const o = new T.Mesh(g, m); o.castShadow = o.receiveShadow = true; sc.add(o); return o; };
    mesh(buf[0], new T.MeshStandardMaterial({ vertexColors: true, roughness: .92 })); const win = new T.MeshBasicMaterial({ vertexColors: true }); mesh(buf[1], win);
    // 会动的方块：风车叶、瀑布、小船、云、雨、樱花瓣、行人
    const cube = new T.BoxGeometry(1, 1, 1), im = (n, m, sh = true) => { const o = new T.InstancedMesh(cube, m, n); o.frustumCulled = false; o.castShadow = sh; o.receiveShadow = sh; sc.add(o); return o; }, std = c => new T.MeshStandardMaterial({ color: c, roughness: .9 });
    const model = list => { const g = new T.Group(); for (const [x, y, z, w, h, d, c, e] of list) { const m = new T.Mesh(new T.BoxGeometry(w, h, d), e ? new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(e) }) : std(c)); m.position.set(x + w / 2, y + h / 2, z + d / 2); m.castShadow = m.receiveShadow = true; g.add(m); } sc.add(g); return g; };
    const blades = model([0, 1, 2, 3].flatMap(k => { const o = []; for (let i = 1; i < 12; i++) { const s = [[0, i], [-i, 0], [0, -i], [i, 0]][k], r = [[1, 0], [0, 1], [-1, 0], [0, -1]][k]; o.push([s[0] - .5, s[1] - .5, 0, 1, 1, 1, '#5B3E2B']); if (i > 2) for (let q = 1; q < 4; q++) o.push([s[0] + r[0] * q - .5, s[1] + r[1] * q - .5, .3, 1, 1, .4, (i + q) % 2 ? '#F4ECDC' : '#E3D8C4']); } return o; }));
    blades.position.set(mill[0] + 4.5 - N / 2, mill[2] + 15, mill[1] + 9.4 - N / 2);
    const boat = model([[-5, 0, -2, 10, 1, 4, '#7A4B2E'], [-6, 1, -2, 12, 1, 1, '#9C6640'], [-6, 1, 1, 12, 1, 1, '#9C6640'], [-7, 1, -1, 1, 2, 2, '#9C6640'], [6, 1, -1, 1, 2, 2, '#9C6640'], [0, 1, 0, 1, 9, 1, '#5B3E2B'], ...[0, 1, 2, 3, 4, 5].map(k => [1, 3 + k, .2, 5 - k * .9 | 0, 1, .5, k % 2 ? '#F6EFE0' : '#E9604C']), [-4, 1, -1, 2, 3, 2, '#3F6FA8'], [-4, 4, -1, 2, 2, 2, '#F0C49A'], [-5, 6, -2, 4, 1, 4, '#D8B25E'], [-7, 3, -.5, 1, 1, 1, '#FFB548', 3]]);
    const man = model([[-1, 0, -.5, .9, 2, 1, '#3A3F4C'], [.1, 0, -.5, .9, 2, 1, '#3A3F4C'], [-1, 2, -1, 2, 3, 2, '#D9523E'], [-1, 5, -1, 2, 2, 2, '#F0C49A'], [-1, 7, -1, 2, .6, 2, '#3A2A22'], [1, 2, 0, .8, .8, 2, '#D9523E'], [1, 1.4, 2, 1, 1, 1, '#FFB548', 3]]);
    const falls = im(6 * 21, new T.MeshStandardMaterial({ roughness: .35 })); const fl = []; for (let x = 0; x < 6; x++) for (let y = 0; y < 21; y++) fl.push([53 + x, WL + y, 37]); const m4 = new T.Matrix4(); fl.forEach(([x, y, z], i) => { m4.makeTranslation(x + .5 - N / 2, y + .5, z + .5 - N / 2); falls.setMatrixAt(i, m4); }); const spray = im(60, new T.MeshStandardMaterial({ color: '#fff', roughness: 1 }), false);
    const clouds = im(700, new T.MeshStandardMaterial({ color: '#fff', roughness: 1 }), false); let ci = 0; const cl = []; for (let k = 0; k < 9; k++) { const cx = -150 + k * 38, cz = -96 - R() * 40, cy = 44 + R() * 34; for (let q = 0; q < 70 && ci < 700; q++, ci++) cl.push([cx + Math.floor((R() + R() - 1) * 9) * 3, cy + Math.floor(R() * R() * 4) * 3, cz + Math.floor(R() * 5) * 3]); }
    const petals = im(150, std('#F9A9C6'), false), rain = im(900, new T.MeshBasicMaterial({ color: '#C9D8E4', transparent: true, opacity: .5 }), false), flies = im(60, new T.MeshBasicMaterial({ color: new T.Color('#FFD36A').multiplyScalar(3) }), false);
    const lake3 = mirror3d(D, { y: WL + .72, w: N, d: N, k0: .22, res: .6, mat: { color: '#1F6F8C', roughness: .25, transparent: false }, warp: 'vec2 c = floor(p) + .5; vec2 f = fract(p) - .5; float a = rN(c * .35 + vec2(T * .5, T * .2)), r = 0.; for (int i = 0; i < 3; i++) { vec2 q = p / (5. + float(i) * 2.) + float(i) * 3.7; vec2 g = floor(q); float h = rH(g), k = fract(T * 1.3 + h * 7.); vec2 e = (fract(q) - .5 - (vec2(h, rH(g + 3.)) - .5) * .5); float d = length(e); r += uRain * smoothstep(.05, 0., abs(d - k * .42)) * (1. - k); } return vec2((a - .5) * .012, (a - .5) * .03) + r * .05;' });
    lake3.U.uRain = { value: 0 }; { const f = lake3.mat.onBeforeCompile; lake3.mat.onBeforeCompile = sh => { f(sh); sh.fragmentShader = sh.fragmentShader.replace('uniform sampler2D tRef;', 'uniform sampler2D tRef; uniform float uRain;'); }; }
    const sun = new T.DirectionalLight('#fff', 2); sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); Object.assign(sun.shadow.camera, { left: -78, right: 78, top: 70, bottom: -70, near: 10, far: 320 }); sun.shadow.radius = 3; sun.shadow.normalBias = .3;
    const hemi = new T.HemisphereLight('#fff', '#888', 1); sc.add(sun, sun.target, hemi); const pts = lamps.map(([x, y, z]) => { const l = new T.PointLight('#FF9F3D', 0, 26, 1.6); l.position.set(x + .5 - N / 2, y + .5, z + 1.6 - N / 2); sc.add(l); return l; });
    const sky = (a, b, c, st) => texFrom(16, 512, (g, w, h) => { const q = g.createLinearGradient(0, 0, 0, h); q.addColorStop(0, a); q.addColorStop(.55, b); q.addColorStop(1, c); g.fillStyle = q; g.fillRect(0, 0, w, h); });
    const looks = [{ sky: sky('#7FB4DA', '#F9D9B4', '#FFE9C8'), fog: '#F8D8B2', f: [58, 230], sun: '#FFC27C', si: 3.6, sp: [-120, 62, 40], ht: '#BFD9F2', hb: '#8A7A5A', hi: 1.7, win: 1.1, lamp: 0, water: '#2E7F92', cloud: '#FFE9D6', post: { sat: 1.0, exposure: 1.42, bloom: .35 } },
      { sky: sky('#1B2B66', '#4A5AA6', '#C98AA0'), fog: '#4A568F', f: [110, 330], sun: '#8FA6FF', si: .9, sp: [70, 90, 60], ht: '#6E84D8', hb: '#2A2C4A', hi: .95, win: 3.4, lamp: 60, water: '#12264E', cloud: '#8C86B8', post: { sat: .98, exposure: 1.25, bloom: .6, thr: .9 } },
      { sky: sky('#66737F', '#8D9AA4', '#A7B2B9'), fog: '#8C99A2', f: [70, 240], sun: '#DCE6EE', si: .75, sp: [30, 120, 30], ht: '#B9C7D2', hb: '#5A6260', hi: 1.35, win: 2.4, lamp: 26, water: '#38545F', cloud: '#7C8892', post: { sat: .88, exposure: 1.2, bloom: .45, thr: .95 } }];
    return { D, T, sc, N, WL, win, blades, boat, man, falls, fl, spray, clouds, cl, petals, rain, flies, lake3, sun, hemi, pts, looks, mill, PP: post3d(D, { ao: .55, aoR: 2.2, aoFar: 160, vig: .18, contrast: 1.05 }) };
  },
  draw(ctx, t, s) {
    const { D, T, sc, N, WL, PP } = s, u = SHORT / 1080, shot = t < 3 ? 0 : t < 6 ? 1 : 2, lt = t - shot * 3, L = s.looks[shot], k = lt / 3;
    sc.background = L.sky; sc.fog = sc.fog || new T.Fog('#fff', 10, 100); sc.fog.color.set(L.fog); sc.fog.near = L.f[0]; sc.fog.far = L.f[1];
    s.sun.color.set(L.sun); s.sun.intensity = L.si; s.sun.position.set(...L.sp); s.hemi.color.set(L.ht); s.hemi.groundColor.set(L.hb); s.hemi.intensity = L.hi; s.win.color.setScalar(L.win); s.pts.forEach((p, i) => { p.intensity = L.lamp * (.9 + .1 * Math.sin(t * 7 + i * 2)); }); s.lake3.mat.color.set(L.water); s.lake3.U.uRain.value = shot === 2 ? 1 : 0; s.clouds.material.color.set(L.cloud);
    const P = [LAND ? [[12, 31, 82], [6, 25, 68], [-5, 12, -10]] : [[-14, 32, 62], [-10, 27, 54], [-3, 13, -10]], [[-24, 12.5, 45], [-17, 11.5, 40], [2, 12, -2]], [[-50, 34, 54], [-40, 38, 58], [2, 7, 6]]][shot], e = lerp(k, eInOutCubic(k), .3), zoom = 1;
    const c = P[0].map((a, i) => lerp(a, P[1][i], e)), q = P[2]; D.camera.position.set(...c.map((a, i) => q[i] + (a - q[i]) * zoom)); D.camera.lookAt(...q);
    const m4 = new T.Matrix4(), Q = new T.Quaternion(), V = new T.Vector3(), Sc = new T.Vector3(), Cc = new T.Color(), eu = new T.Euler();
    s.blades.rotation.z = -t * (shot === 2 ? 1.7 : .9); s.boat.position.set([-22, -17, -12][shot] + lt * 1.3, WL + .75 + Math.sin(t * 1.8) * .15, [24, 6, 30][shot]); s.boat.rotation.set(Math.sin(t * 1.3) * .03, .25, Math.sin(t * 1.7) * .03);
    const st = stepT(t, 8); s.man.position.set(5, WL + 2 + Math.abs(Math.sin(st * 9)) * .3, 5 + shot * 2 + st * 1.9 % 18); s.man.rotation.y = 0;
    s.fl.forEach(([x, y], i) => { const v = hash2(x, Math.floor(y + t * 18)); Cc.set(v > .7 ? '#FFFFFF' : v > .35 ? '#BFE6F5' : '#7CC4E4'); s.falls.setColorAt(i, Cc); }); s.falls.instanceColor.needsUpdate = true;
    for (let i = 0; i < 60; i++) { const a = (t * 1.6 + hash1(i)) % 1, x = 53 + hash1(i + 9) * 6, z = 38.5 + hash1(i + 5) * 5 * a + hash1(i) * 2; V.set(x - N / 2, WL + 1 + Math.sin(a * Math.PI) * 3 * hash1(i + 2), z - N / 2); m4.compose(V, Q.identity(), Sc.setScalar(.9 * (1 - a))); s.spray.setMatrixAt(i, m4); } s.spray.instanceMatrix.needsUpdate = true;
    s.cl.forEach(([x, y, z], i) => { V.set(x + t * 1.5, y, z); m4.compose(V, Q.identity(), Sc.setScalar(3)); s.clouds.setMatrixAt(i, m4); }); s.clouds.instanceMatrix.needsUpdate = true;
    s.petals.visible = shot < 2; s.rain.visible = shot === 2; s.flies.visible = shot === 1;
    if (shot < 2) { for (let i = 0; i < 150; i++) { const a = (hash1(i) + t * .09) % 1; V.set((hash1(i + 4) - .5) * 90 + a * 16 + Math.sin(t * 2 + i) * 1.2, WL + 1.4 + (1 - a) * 20, (hash1(i + 8) - .35) * 70); Q.setFromEuler(eu.set(t * 2 + i, t + i, 0)); m4.compose(V, Q, Sc.setScalar(V.distanceTo(D.camera.position) < 22 ? 0 : .42)); s.petals.setMatrixAt(i, m4); } s.petals.instanceMatrix.needsUpdate = true; }
    if (shot === 1) { for (let i = 0; i < 60; i++) { V.set(-20 + hash1(i) * 50 + Math.sin(t * .7 + i) * 2, WL + 2 + hash1(i + 3) * 9 + Math.sin(t * 1.3 + i * 2), -6 + hash1(i + 6) * 34); m4.compose(V, Q.identity(), Sc.setScalar(.3 * smooth(.2, .8, Math.sin(t * 3 + i * 1.7) * .5 + .5))); s.flies.setMatrixAt(i, m4); } s.flies.instanceMatrix.needsUpdate = true; }
    if (shot === 2) { Q.setFromEuler(eu.set(0, 0, .1)); for (let i = 0; i < 900; i++) { const a = (hash1(i) + t * 1.5) % 1; V.set((hash1(i + 4) - .5) * 110 + a * 5, WL + (1 - a) * 46, (hash1(i + 8) - .4) * 90); m4.compose(V, Q, V.distanceTo(D.camera.position) < 20 ? Sc.set(0, 0, 0) : Sc.set(.09, 2.6, .09)); s.rain.setMatrixAt(i, m4); } s.rain.instanceMatrix.needsUpdate = true; }
    s.lake3.update(t); PP.render(L.post); ctx.drawImage(D.canvas, 0, 0, W, H);
    ctx.font = `700 ${Math.round(46 * u)}px 'Noto Sans SC'`; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left'; ctx.globalAlpha = smooth(.1, .5, lt) * (1 - smooth(2.6, 2.95, lt) * (shot < 2)); ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 14 * u; ctx.fillStyle = '#fff'; ctx.fillText(['清晨', '蓝调时刻', '雨天'][shot], 64 * u, H - (LAND ? 64 : 190) * u); ctx.shadowBlur = 0; ctx.globalAlpha = 1;
  }
});
