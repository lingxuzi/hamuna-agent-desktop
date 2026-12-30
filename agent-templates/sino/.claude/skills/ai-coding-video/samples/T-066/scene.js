// T-066 身体小知识：手肘为什么会麻：手肘磕到桌角，皮肤变透明，尺神经从上臂经手肘内侧一路亮到小指；再切开上臂和手肘两处，比谁有肌肉垫着
// 素材：旁白（语音合成）；配乐 CC0。人体结构照 assets.json 里「资料」列的四处医学资料画，是简化示意
// 做法：手臂和骨头都是「距离函数」（一堆胶囊、椭球揉在一起）转成网格，左臂、从身体内侧看；神经是一条管子，亮点沿它跑；横截面是 2D 画的，一按会变形
scene({
  id: 'T-066', name: '身体小知识：手肘为什么会麻', dur: 36.5, still: 12.4,
  libs: ['three'],
  fonts: ["900 60px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "400 30px 'Noto Sans SC'"],
  text: '胳膊肘一磕为什么连小指都麻尺神经上臂手肘内侧骨头尖后面无名指靠的半边有肌肉垫着几乎只隔层皮前后里外侧脂肪鹰嘴肱骨疼在这俗称筋其实是资料来源美国科医学会特种外院立图书馆克利夫兰诊所示意简化左常识普不作断依据',

  async init() {
    const A = await loadAssets(), D = three3d({ fov: 24, near: 5, far: 900 }), T = D.THREE, V = (x, y, z) => new T.Vector3(x, y, z);
    const acc = accum3d(D, { n: +(Q.get('n') || 4), key: { pos: [-3, 9, 8], size: 2, color: '#fff1df', intensity: 2.3 }, dome: { color: '#d9ccff', intensity: .8 },
      center: [8, 10, 0], radius: 46, map: 1024, soft: 2, ao: .4, exposure: 1, bloom: .34, bloomAt: .95, vignette: .3, shutter: .4, tone: .5 });
    studioEnv(D, { top: '#fff6ea', mid: '#a596b8', floor: '#5b4a70', bottom: '#2a1f3c', bars: [[.2, .1, 1, '#ffffff'], [.65, .06, .8, '#ffd9c0']] });

    // ---- 距离函数 → 网格（surface nets）----
    const cap = (a, b, r0, r1 = r0) => { const d = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2 || 1e-6;
      return (x, y, z) => { const u = clamp(((x - a[0]) * d[0] + (y - a[1]) * d[1] + (z - a[2]) * d[2]) / L); return Math.hypot(x - a[0] - d[0] * u, y - a[1] - d[1] * u, z - a[2] - d[2] * u) - lerp(r0, r1, u); }; };
    const ell = (c, r) => { const m = Math.min(...r); return (x, y, z) => { const q = Math.hypot((x - c[0]) / r[0], (y - c[1]) / r[1], (z - c[2]) / r[2]); return (q - 1) * m; }; };
    const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * .25; };
    const uni = (L, k) => (x, y, z) => { let d = 1e9; for (const f of L) d = smin(d, f(x, y, z), k); return d; };
    const nets = (f, lo, hi, st) => {
      const n = lo.map((v, i) => Math.ceil((hi[i] - v) / st) + 1), [nx, ny, nz] = n, G = new Float32Array(nx * ny * nz), id = (i, j, k) => i + nx * (j + ny * k);
      for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) G[id(i, j, k)] = f(lo[0] + i * st, lo[1] + j * st, lo[2] + k * st);
      const vi = new Int32Array(nx * ny * nz).fill(-1), P = [], I = [];
      for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
        let c = 0, sx = 0, sy = 0, sz = 0; const g = (a, b, d) => G[id(i + a, j + b, k + d)];
        for (let e = 0; e < 12; e++) { const ax = e >> 2, u = e & 1, v = (e >> 1) & 1, p = ax === 0 ? [0, u, v] : ax === 1 ? [u, 0, v] : [u, v, 0], q = p.slice(); q[ax] = 1; const a = g(...p), b = g(...q); if ((a < 0) === (b < 0)) continue;
          const s = a / (a - b); sx += lerp(p[0], q[0], s); sy += lerp(p[1], q[1], s); sz += lerp(p[2], q[2], s); c++; }
        if (c) { vi[id(i, j, k)] = P.length / 3; P.push(lo[0] + (i + sx / c) * st, lo[1] + (j + sy / c) * st, lo[2] + (k + sz / c) * st); } }
      for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) { const a = G[id(i, j, k)] < 0;
        const quad = (b, p, q, r, s) => { if (a === b) return; const w = [p, q, r, s]; if (w.some(v => v < 0)) return; a ? I.push(p, q, r, p, r, s) : I.push(p, r, q, p, s, r); };
        quad(G[id(i + 1, j, k)] < 0, vi[id(i, j - 1, k - 1)], vi[id(i, j, k - 1)], vi[id(i, j, k)], vi[id(i, j - 1, k)]);
        quad(G[id(i, j + 1, k)] < 0, vi[id(i - 1, j, k - 1)], vi[id(i - 1, j, k)], vi[id(i, j, k)], vi[id(i, j, k - 1)]);
        quad(G[id(i, j, k + 1)] < 0, vi[id(i - 1, j - 1, k)], vi[id(i, j - 1, k)], vi[id(i, j, k)], vi[id(i - 1, j, k)]); }
      const N = new Float32Array(P.length), e = st * .6;
      for (let i = 0; i < P.length; i += 3) { const [x, y, z] = [P[i], P[i + 1], P[i + 2]], a = f(x + e, y, z) - f(x - e, y, z), b = f(x, y + e, z) - f(x, y - e, z), c = f(x, y, z + e) - f(x, y, z - e), l = Math.hypot(a, b, c) || 1; N[i] = a / l; N[i + 1] = b / l; N[i + 2] = c / l; }
      const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(P, 3)); geo.setAttribute('normal', new T.BufferAttribute(N, 3)); geo.setIndex(I); return geo;
    };

    // ---- 解剖坐标（厘米，左臂，从内侧看）：肘在原点，上臂朝 +y，前臂朝 +x，内侧朝 +z；拇指朝上（+y），掌心朝我们 ----
    const FINGERS = [[[27.4, 1.6, .1], [34.2, 3.0, 0], 3.2, [4.2, 2.6, 2.0], .07, .92], [[27.8, .5, .1], [34.7, 1.0, 0], .9, [4.7, 3.0, 2.1], .02, .94], [[27.6, -.7, .1], [34.0, -1.05, 0], -1.4, [4.3, 2.8, 2.1], -.04, .9], [[27.2, -1.7, .1], [32.6, -3.0, 0], -3.6, [3.4, 2.1, 1.8], -.12, .8]]
      .map(([b, h, , L, sp, r], i) => { const pts = [h]; let a = .1 + i * .05, p = h; L.forEach((l, j) => { a += [.2, .3, .2][j]; p = [p[0] + Math.cos(a) * Math.cos(sp) * l, p[1] + Math.sin(sp) * l, p[2] + Math.sin(a) * l]; pts.push(p); }); return { b, pts, r }; });
    const THUMB = [[27, 2.2, .7], [30.2, 5.4, 1.5], [33.0, 7.4, 1.9], [35.2, 8.7, 2.0]];
    const skinF = uni([
      uni([cap([-.2, 44, -.2], [-.2, 14, -.2], 5.0, 4.6), cap([-.2, 14, -.2], [-.3, 1.5, 0], 4.6, 3.5)], .3), ell([1.7, 16, .2], [3.9, 8.5, 3.9]), ell([-1.9, 17, -.3], [3.9, 9, 3.9]),
      ell([-1.6, .1, 0], [2.0, 2.2, 2.1]), ell([-.2, 1.0, 1.9], [2.3, 2.1, 2.2]), ell([0, .8, -1.9], [2.3, 2.1, 2.1]),
      (x, y, z) => (Math.hypot(y - .05, z, Math.max(0, 1.2 - x), Math.max(0, x - 24)) - keyAt([[0, 3.3], [6.5, 3.95], [24, 1.9]], x, u => (1 - Math.cos(u * Math.PI)) / 2)) * .92, cap([19, .5, 0], [25.4, 1.0, 0], 1.75, 1.7), cap([19, -.5, 0], [25.4, -1.0, 0], 1.75, 1.7),
      cap([25.4, 1, 0], [33.6, 2.7, 0], 1.7, 1.25), cap([25.4, 0, .1], [34, .9, 0], 1.6, 1.25), cap([25.4, -.5, .1], [33.4, -1, 0], 1.6, 1.2), cap([25.4, -1, .1], [32.2, -2.8, .1], 1.6, 1.15),
      cap([26.4, 1.5, .5], THUMB[1], 1.6, 1.25), cap(THUMB[1], THUMB[2], 1.15, 1.0), cap(THUMB[2], THUMB[3], .98, .85)], 1.7);
    const fingF = uni(FINGERS.flatMap(f => f.pts.slice(1).map((p, j) => cap(f.pts[j], p, f.r - j * .07 + .06, f.r - j * .07))), .28);
    const skin = (x, y, z) => { const a = skinF(x, y, z); return x > 30 ? smin(a, fingF(x, y, z), .8) : a; };
    const skinG = nets(skin, [-7, -6, -6], [47, 40, 7], .42);
    { // 麻的范围：小指、无名指靠小指的半边、手掌同一侧（手掌、手背都算）
      const p = skinG.attributes.position, w = new Float32Array(p.count), ring = FINGERS[2].pts, ry = x => { for (let i = 1; i < 4; i++) if (x < ring[i][0]) return lerp(ring[i - 1][1], ring[i][1], clamp((x - ring[i - 1][0]) / (ring[i][0] - ring[i - 1][0]))); return ring[3][1]; };
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), line = x < 34 ? lerp(-.35, -1.05, inv(26, 34, x)) : ry(x); w[i] = smooth(25.6, 27.2, x) * smooth(line + .12, line - .12, y); }
      skinG.setAttribute('tg', new T.BufferAttribute(w, 1)); }

    // 骨头
    const bones = [];
    const bone = (L, k, lo, hi, st) => bones.push(nets(uni(L, k), lo, hi, st));
    bone([cap([0, 44, -.4], [0, 6, -.3], 1.15, 1.05), cap([0, 6, -.3], [.1, 1.6, 1.4], 1.0, .8), cap([0, 6, -.3], [.1, 1.4, -1.6], 1.0, .85),
      cap([0, .1, 1.3], [0, .1, -.4], 1.15, .95), ell([.2, .2, -1.6], [1.05, 1.05, 1.05]), cap([-.1, 1.1, 1.7], [-.35, 1.0, 3.1], .85, .55), cap([0, 1.1, -1.8], [0, 1.1, -2.7], .75, .5)], .8, [-3, -2, -4.5], [3, 44, 5], .3);       // 肱骨：内上髁朝内侧突出
    bone([cap([-1.75, 1.3, .4], [-1.9, -.7, .3], .75, 1.0), cap([-1.9, -.7, .3], [2, -1.75, .3], 1.0, 1.0), cap([1.5, -1.3, .3], [1.95, .15, .4], .85, .5), cap([2, -1.75, .3], [14, -1.35, .1], .95, .7), cap([14, -1.35, .1], [24.2, -1.3, -.1], .65, .62), cap([24.2, -1.5, -.2], [25, -1.75, -.2], .55, .3)], .7, [-4, -4, -2], [27, 3, 3], .24);   // 尺骨：鹰嘴在后
    bone([cap([1.75, .25, -1.6], [2.5, .2, -1.6], 1.1, 1.1), cap([2.5, .2, -1.6], [4.6, .3, -1.3], .75, .75), cap([4.6, .3, -1.1], [14, 1.35, -.5], .8, .75), cap([14, 1.35, -.5], [22, 1.0, -.1], .75, .95), cap([23, .9, 0], [24.6, .75, 0], 1.25, 1.35)], .7, [.2, -2.5, -4], [27, 4, 3], .24);       // 桡骨
    const carp = [[26.1, 1.4, .1, .8], [26.1, .2, 0, .8], [26.2, -.9, 0, .65], [26.0, -1.75, .8, .5], [27.3, 1.7, .3, .55], [27.4, .9, .1, .55], [27.4, 0, .1, .72], [27.3, -1.1, .1, .68]];
    bone(carp.map(c => ell(c.slice(0, 3), [c[3], c[3], c[3] * .9])), .12, [24.5, -3.4, -1.5], [28.8, 3, 2], .17);
    const seg = (a, b, r) => uni([cap(a, b, r * .72), ell(a, [r, r, r]), ell(b, [r * .92, r * .92, r * .92])], .5), mx = (a, b, u) => a.map((v, i) => lerp(v, b[i], u));
    const segs = []; FINGERS.forEach(f => { segs.push(seg(mx(f.b, f.pts[0], .1), mx(f.b, f.pts[0], .93), .55)); f.pts.slice(1).forEach((p, j) => segs.push(seg(mx(f.pts[j], p, .1), mx(f.pts[j], p, j === 2 ? .82 : .9), .47 - j * .07))); });
    THUMB.slice(1).forEach((p, j) => segs.push(seg(mx(THUMB[j], p, .1), mx(THUMB[j], p, j === 2 ? .8 : .9), .55 - j * .08)));
    bones.push(nets((x, y, z) => { let d = 1e9; for (const f of segs) d = Math.min(d, f(x, y, z)); return d; }, [26.5, -5, -1.5], [46, 10, 7], .2));

    // ---- 尺神经：上臂内侧 → 内上髁后面（鹰嘴和内上髁之间的沟）→ 前臂靠小指一侧 → 小指、无名指靠小指的半边 ----
    const main = [[.5, 42, 2.3], [.3, 32, 2.4], [0, 24, 2.4], [-.7, 16, 2.4], [-1.3, 9, 2.35], [-1.6, 4, 2.35], [-1.65, 1.6, 2.4], [-1.45, .1, 2.45], [-.5, -1.15, 2.4], [1.4, -1.6, 2.1], [6, -1.5, 1.75], [13, -1.3, 1.45], [20, -1.15, 1.3], [24.5, -1.15, 1.2], [26.4, -1.05, 1.1], [28.6, -1.3, .9]];
    const P4 = FINGERS[3].pts, P3 = FINGERS[2].pts, off = (P, dy) => P.map((p, j) => [p[0] - (j === 3 ? .5 : 0), p[1] + dy * (1 - j * .06), p[2] + .28]);
    const br = [[[28.6, -1.3, .9], [30.5, -2.3, .75], ...off(P4, -.5)], [[28.6, -1.3, .9], [30.8, -1.8, .7], ...off(P4, .5)], [[28.6, -1.3, .9], [31, -1.4, .6], ...off(P3, -.55)]];
    const tube = (pts, r, n, taper = 0) => { const c = new T.CatmullRomCurve3(pts.map(p => V(...p)), false, 'centripetal'), g = new T.TubeGeometry(c, n, r, 10, false), L = c.getLength(), uv = g.attributes.uv;
      if (taper) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const u = uv.getX(i), q = c.getPointAt(u), k = 1 - taper * u; p.setXYZ(i, q.x + (p.getX(i) - q.x) * k, q.y + (p.getY(i) - q.y) * k, q.z + (p.getZ(i) - q.z) * k); } }
      return { c, g, L }; };
    const nv = [tube(main, .36, 260), ...br.map(b => tube(b, .24, 90, .35))], L0 = nv[0].L;
    nv.forEach((n, i) => { const uv = n.g.attributes.uv, s = new Float32Array(uv.count); for (let k = 0; k < uv.count; k++) s[k] = (i ? L0 : 0) + uv.getX(k) * n.L; n.g.setAttribute('s', new T.BufferAttribute(s, 1)); });
    const LEND = L0 + Math.max(...nv.slice(1).map(n => n.L)), sAt = (q) => { let b = 1e9, r = 0; for (let i = 0; i <= 400; i++) { const p = nv[0].c.getPointAt(i / 400), d = p.distanceTo(V(...q)); if (d < b) { b = d; r = i / 400 * L0; } } return r; };
    const S_EL = sAt([-1.65, 1.2, 2.4]), S_UP = sAt([-.7, 16, 2.4]);

    // ---- 材质 ----
    const U = { uX: { value: 0 }, uTg: { value: 0 }, uT: { value: 0 }, uFr: { value: 1e3 }, uDim: { value: 0 } };
    const solid = new T.MeshStandardMaterial({ color: '#E9A98B', roughness: .62, side: T.DoubleSide });
    solid.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vO;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvO = position;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vO; uniform float uX;').replace('#include <color_fragment>', `#include <color_fragment>
        float e = length(vO - vec3(-1.5, .8, 2.)) - uX; if (e < 0.) discard; if (vO.y > 24.) diffuseColor.rgb = mix(vec3(.13, .35, .42), vec3(.10, .29, .36), step(.5, fract(vO.y * .5))); totalEmissiveRadiance += vec3(1., .62, .25) * smoothstep(1.4, 0., e) * step(.01, uX);`); };
    const glass = new T.ShaderMaterial({ uniforms: U, transparent: true, depthWrite: false, side: T.FrontSide,
      vertexShader: 'attribute float tg; varying vec3 vN, vP, vO; varying float vT; void main(){ vO = position; vT = tg; vec4 p = modelViewMatrix * vec4(position, 1.); vP = p.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * p; }',
      fragmentShader: `varying vec3 vN, vP, vO; varying float vT; uniform float uX, uTg, uT, uDim; void main(){ if (length(vO - vec3(-1.5, .8, 2.)) > uX) discard; vec3 n = normalize(vN); float f = 1. - abs(dot(n, normalize(-vP)));
        vec3 c = mix(vec3(.78, .44, .62), vec3(1., .74, .72), f); float a = .13 + .72 * pow(f, 2.4); a += .12 * max(0., dot(n, normalize(vec3(-.3, .8, .5))));
        float k = vT * uTg; c = mix(c, vec3(1., .72, .12), k); a = mix(a, .42 + .4 * f + .08 * sin(uT * 38. + vO.x * 2.6 + vO.y * 3.), k); gl_FragColor = vec4(c, a * smoothstep(41., 31., vO.y)); }` });
    const boneM = new T.MeshStandardMaterial({ color: '#EFE3D0', roughness: .55, transparent: true });
    boneM.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvY = position.y;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vY;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.a *= smoothstep(41., 31., vY);'); };
    const nerveM = new T.ShaderMaterial({ uniforms: { ...U, uB: { value: 0 }, uP: { value: [-99, -99, -99] }, uOn: { value: 0 } },
      vertexShader: 'attribute float s; varying float vS, vY; varying vec3 vN; void main(){ vS = s; vY = position.y; vN = normalMatrix * normal; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
      fragmentShader: `varying float vS, vY; varying vec3 vN; uniform float uB, uOn; uniform float uP[3]; void main(){ if (vS > uOn) discard; float l = .62 + .38 * max(0., normalize(vN).z); vec3 c = vec3(1., .56, .03) * l * (.85 + uB); float g = 0.;
        for (int i = 0; i < 3; i++) { float d = vS - uP[i]; g += d > 0. ? exp(-d * d * 1.2) : exp(d * .32); } c += vec3(1.4, .95, .3) * g; gl_FragColor = vec4(c, smoothstep(40., 31., vY)); }`, transparent: true });

    const arm = new T.Group(), mk3 = (g, m, o = {}) => { const x = new T.Mesh(g, m); x.castShadow = x.receiveShadow = !o.off; x.renderOrder = o.r || 0; x.frustumCulled = false; arm.add(x); return x; };
    const sk = mk3(skinG, solid), gl = mk3(skinG, glass, { off: 1, r: 5 }), bn = new T.Group(); arm.add(bn); bones.forEach(b => { const m = new T.Mesh(b, boneM); m.receiveShadow = true; bn.add(m); });
    const ng = nv.map(n => mk3(n.g, nerveM, { off: 1, r: 2 }));
    // 两处切面的亮环：由皮肤的距离函数求出轮廓
    const ringOf = (o, a, b) => { const p = []; for (let i = 0; i < 72; i++) { const q = i / 72 * TAU, d = a.map((v, j) => v * Math.cos(q) + b[j] * Math.sin(q)); let r = 0; while (r < 9 && skin(o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r) < 0) r += .05; r += .12; p.push(V(o[0] + d[0] * r, o[1] + d[1] * r, o[2] + d[2] * r)); } return new T.TubeGeometry(new T.CatmullRomCurve3(p, true), 140, .13, 8, true); };
    const cut = [ringOf([-.2, 15, 0], [1, 0, 0], [0, 0, 1]), ringOf([-.4, 1.0, 0], [.94, .34, 0], [0, 0, 1])].map(g => mk3(g, new T.MeshBasicMaterial({ color: '#9FF0E0' }), { off: 1, r: 6 }));
    D.scene.add(arm);

    // ---- 桌角 ----
    const wood = texFrom(1024, 512, (g, w, h) => { g.fillStyle = '#B9794A'; g.fillRect(0, 0, w, h); for (let i = 0; i < 420; i++) { const y = hash1(i) * h, a = hash1(i + 900); g.strokeStyle = `rgba(${a > .5 ? '92,50,24' : '226,164,110'},${.05 + a * .12})`; g.lineWidth = 1 + hash1(i + 50) * 4; g.beginPath(); for (let x = 0; x <= w; x += 32) g.lineTo(x, y + vnoise(x * .006 + i * .1, y * .02) * 26); g.stroke(); } });
    const table = new T.Group(), top = new T.Mesh(rboxGeo(60, 3, 50, .35, 4), new T.MeshStandardMaterial({ map: wood, roughness: .55 })); top.position.set(-30, -1.5, 25); top.castShadow = top.receiveShadow = true; table.add(top); D.scene.add(table);
    const wall = new T.Mesh(new T.PlaneGeometry(600, 400), new T.MeshStandardMaterial({ color: '#F0D9BF', roughness: 1 })); wall.position.z = -30; wall.receiveShadow = true; D.scene.add(wall);

    // ---- 时间：跟着旁白 ----
    const q = (k, d) => cueTime(A, k, d), HIT = .85;
    const C = { HIT, xray: q('撞到的', 3.6), name: q('叫尺神经', 5.6), up: q('它从上臂', 7), elb: q('绕到手肘', 8.6), fore: q('再顺着', 10.8), pinky: q('通到小指', 12), sec: q('在上臂', 13) - .2, sec2: q('到了手肘', 16) - .15, one: q('外面几乎', 18), press: q('桌角一磕', 20) - .1, sq: q('夹在中间', 21.3), back: q('所以疼', 22.5) - .2, numb: q('麻在它', 24), pk2: q('和无名指', 27) - .45, ring: q('无名指', 27), end: q('俗称', 29) - .15 };
    return { A, D, T, V, acc, U, nerveM, arm, sk, gl, bn, ng, cut, table, wall, C, nv, L0, LEND, S_EL, S_UP, boneM, BG: ['#F0D9BF', '#241530'].map(c => new T.Color(c)), c: new T.Color(), WL: ['#F0D9BF', '#2B1938'].map(c => new T.Color(c)) };
  },

  async draw(ctx, t, s) {
    const { D, T, V, U, C, acc } = s, F = "'Noto Sans SC'", K = (k, e) => keyAt(k, t, e), cam = D.camera;
    const roll = LAND ? .72 : 1.14, dark = smooth(C.xray - .3, C.xray + .9, t), ui = SHORT / 1080;
    // ---- 手臂的动作：抬着落下来，磕到桌角，弹一下，缩回去 ----
    const lift = t < C.HIT ? 9 * (1 - eInCubic(inv(.1, C.HIT, t))) : 0, reb = t >= C.HIT ? 3.2 * (1 - Math.exp(-(t - C.HIT) * 7)) * 1 : 0, sh = t > C.HIT ? Math.exp(-(t - C.HIT) * 4) * Math.sin((t - C.HIT) * 46) : 0;
    const sw = t < C.HIT ? .16 * (1 - eInCubic(inv(.1, C.HIT, t))) : .05 * (1 - Math.exp(-(t - C.HIT) * 6)) * (1 - dark);
    const cs = Math.cos(roll), sn = Math.sin(roll);
    s.arm.rotation.set(0, 0, roll + sw + sh * .012);
    s.arm.position.set(sh * .15, lift + reb * (1 - dark), 0);
    // 桌角对准尺神经沟：接触点随手臂的朝向定
    const cp = [-2.55, .55], cx = cp[0] * cs - cp[1] * sn, cy = cp[0] * sn + cp[1] * cs;
    s.table.position.set(cx + 1.1, cy - .55 - dark * 26, 1.7); s.table.rotation.y = -.32; s.table.visible = dark < 1;
    U.uX.value = lerp(0, 60, eInCubic(inv(C.xray - .25, C.xray + 1.5, t))) + (t > C.xray - .25 ? .01 : 0); s.sk.visible = U.uX.value < 58; s.gl.visible = U.uX.value > 0; s.bn.visible = U.uX.value > 0;
    s.D.scene.background = s.c.copy(s.BG[0]).lerp(s.BG[1], dark); s.wall.material.color.copy(s.WL[0]).lerp(s.WL[1], dark);
    acc.key.intensity = lerp(2.3, 1.7, dark); acc.dome.intensity = lerp(.8, .55, dark); D.scene.environmentIntensity = lerp(.55, .3, dark);

    // ---- 神经：先亮出整条，再让信号跑 ----
    const on = t < C.xray ? -1 : s.LEND + 2, pulse = [-99, -99, -99], along = (a, b, s0, s1) => t >= a && t <= b + .25 ? lerp(s0, s1, (t - a) / (b - a)) : -99;
    s.nerveM.uniforms.uOn.value = on;
    if (t > C.up - .1 && t < C.sec) pulse[0] = keyAt([[C.up, 6], [C.elb, s.S_UP + 6], [C.elb + 1.1, s.S_EL], [C.fore, s.S_EL + 4], [C.pinky + .35, s.LEND + 3]], t, x => x);
    if (t >= C.back) for (let i = 0; i < 3; i++) { const u = ((t - C.back - .15) / 1.15 - i / 3); if (u > 0 && t < C.end + 9) pulse[i] = s.S_EL + (u % 1) * (s.LEND - s.S_EL + 4); }
    if (t > C.xray && t < C.up) pulse[0] = along(C.xray + .3, C.xray + 1.5, s.S_EL, s.LEND + 6);
    s.nerveM.uniforms.uP.value = pulse; s.nerveM.uniforms.uB.value = .12 * Math.sin(t * 6) + .1;
    const tg = Math.max(smooth(C.xray + 1.2, C.xray + 1.6, t) * (1 - smooth(C.up - .2, C.up + .3, t)), smooth(C.pinky + .1, C.pinky + .5, t) * (1 - smooth(C.sec, C.sec + .5, t)), smooth(C.numb, C.numb + .5, t));
    U.uTg.value = tg; U.uT.value = t;
    const sec = smooth(C.sec - .1, C.sec + .7, t) * (1 - smooth(C.back - .3, C.back + .4, t)); U.uDim.value = 0;
    s.cut[0].visible = sec > .3; s.cut[1].visible = sec > .3 && t > C.sec2;

    // ---- 机位：x、y 是画面中心对准的点（世界坐标），h 是画面高度盖住多少厘米 ----
    const w2 = (x, y) => [x * cs - y * sn, x * sn + y * cs], el = w2(-1, .5), hd = w2(36, -1), md = w2(16, 4), ub = w2(0, 12);
    const v = LAND
      ? K([[0, [el[0] + 4, el[1] + 7, 34, .10]], [C.HIT, [el[0] + 5, el[1] + 5, 30, .06]], [C.xray, [el[0] + 7, el[1] + 7, 34, 0]], [C.xray + 1.4, [md[0] - 1, md[1] - 3, 56, -.06]], [C.up, [ub[0] - 3, ub[1] + 2, 33, -.12]], [C.elb + .9, [el[0] + 1, el[1] + 2, 20, .1]], [C.fore + .2, [el[0] + 5, el[1] + 5, 24, .1]], [C.pinky + .3, [hd[0] - 7, hd[1] - 3, 30, .04]], [C.sec, [hd[0] - 8, hd[1] - 4, 31, .02]], [C.sec + .8, [md[0] - 44, md[1] - 4, 82, 0]], [C.back - .3, [md[0] - 44, md[1] - 4, 82, 0]], [C.back + .7, [md[0] + 4, md[1] - 3, 56, .02]], [C.end, [md[0] + 4, md[1] - 3, 55, .05]], [C.end + 1, [md[0] - 22, md[1] - 2, 60, .06]], [C.end + 5, [md[0] - 22, md[1] - 2, 58, .07]]])
      : K([[0, [el[0] + 2, el[1] - 1, 62, .10]], [C.HIT, [el[0] + 2, el[1] - 1, 54, .06]], [C.xray, [el[0] + 2, el[1] - 1, 58, 0]], [C.xray + 1.4, [md[0] - 1, md[1] - 7, 88, -.06]], [C.up, [ub[0] + 5, ub[1] - 3, 52, -.12]], [C.elb + .9, [el[0] + 1, el[1] - 2, 36, .1]], [C.fore + .2, [el[0] + 5, el[1] + 3, 44, .1]], [C.pinky + .3, [hd[0] - 1, hd[1] - 7, 50, .04]], [C.sec, [hd[0] - 1, hd[1] - 8, 51, .02]], [C.sec + .8, [md[0], md[1] - 30, 112, 0]], [C.back - .3, [md[0], md[1] - 30, 112, 0]], [C.back + .7, [md[0] + 4, md[1] - 7, 90, .02]], [C.end, [md[0] + 4, md[1] - 7, 89, .05]], [C.end + 1, [md[0], md[1] - 1, 116, .06]], [C.end + 5, [md[0], md[1] - 1, 114, .07]]]);
    const [vx, vy, vh, yaw] = v, dist = vh / 2 / Math.tan(cam.fov * Math.PI / 360), kx = sh * .25;
    acc.frame(t, () => { cam.position.set(vx + kx + Math.sin(yaw) * dist, vy + dist * .03, Math.cos(yaw) * dist); cam.up.set(0, 1, 0); cam.lookAt(vx + kx, vy, 0); return { focus: dist, aperture: 0 }; });
    ctx.drawImage(D.canvas, 0, 0, W, H);
    cam.updateMatrixWorld(); cam.updateProjectionMatrix(); s.arm.updateMatrixWorld();
    const pj = (x, y, z) => { const p = V(x, y, z).applyMatrix4(s.arm.matrixWorld).project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; };

    // ---- 文字工具 ----
    const INK = lerp(0, 1, dark) > .5 ? '#FFF4E4' : '#3A2230', YEL = '#FFC933', MINT = '#9FF0E0';
    const txt = (str, x, y, z, w, col, a = 1, al = 'left', halo = 0) => { if (a <= 0) return; ctx.save(); ctx.globalAlpha = a; ctx.font = `${w} ${z}px ${F}`; ctx.textAlign = al; ctx.textBaseline = 'alphabetic'; if (halo) { ctx.lineJoin = 'round'; ctx.lineWidth = halo; ctx.strokeStyle = 'rgba(30,16,42,.85)'; ctx.strokeText(str, x, y); } ctx.fillStyle = col; ctx.fillText(str, x, y); ctx.restore(); };
    // 引线标签：圆点在结构上，横线拉到文字
    const tag = (p, dx, dy, lines, t0, t1, col = '#FFF4E4') => { const a = Math.min(inv(t0, t0 + .25, t), 1 - inv(t1 - .2, t1, t)); if (a <= 0) return; const e = eOutCubic(inv(t0, t0 + .35, t)), y = p[1] + dy * e, z = LAND ? 44 : 52, sgn = Math.sign(dx) || 1;
      ctx.font = `700 ${z}px ${F}`; const tw = Math.max(...lines.map(l => ctx.measureText(l).width)) + 86, x = sgn > 0 ? clamp(p[0] + dx * e, 0, W - tw) : clamp(p[0] + dx * e, tw, W);   // 镜头移动时文字也不出画
      ctx.save(); ctx.globalAlpha = a; ctx.strokeStyle = col; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(...p); ctx.lineTo(x, y); ctx.lineTo(x + sgn * 26 * e, y); ctx.stroke(); ctx.beginPath(); ctx.arc(p[0], p[1], 11, 0, TAU); ctx.fillStyle = col; ctx.fill(); ctx.restore();
      lines.forEach((l, i) => txt(l, x + sgn * 40, y + z * .36 + i * z * 1.22, i ? z * .78 : z, i ? 500 : 700, i ? '#FFF4E4' : col, a * e, sgn > 0 ? 'left' : 'right', 10)); };

    // ---- 开头：标题和磕到的那一下 ----
    { const a = eOutCubic(inv(.95, 1.25, t)) * (1 - inv(C.xray - .35, C.xray - .05, t)), z = LAND ? 104 : 124, x = LAND ? W * .56 : 80, y = LAND ? 660 : 1330;
      if (a > 0) { txt('手肘一磕', x, y, z, 900, INK, a); txt('为什么小指会麻？', x, y + z * 1.25, LAND ? 84 : 112, 900, '#C2410C', a); } }
    if (t >= C.HIT && t < C.HIT + .55) { const u = (t - C.HIT) / .55, [x, y] = pj(cp[0], cp[1], 2.4); ctx.save(); ctx.translate(x, y); ctx.globalAlpha = 1 - u * u; ctx.strokeStyle = '#E8420E'; ctx.lineWidth = 12 * (1 - u) + 3; ctx.lineCap = 'round'; for (let i = 0; i < 9; i++) { const an = -Math.PI * .05 + i / 9 * TAU, r0 = 60 + 150 * eOutCubic(u), r1 = r0 + 70 * (1 - u); ctx.beginPath(); ctx.moveTo(Math.cos(an) * r0, Math.sin(an) * r0); ctx.lineTo(Math.cos(an) * r1, Math.sin(an) * r1); ctx.stroke(); } ctx.restore(); }

    // ---- 看路线：每到一处标一处 ----
    const nz = LAND ? 1 : 1.05;
    tag(LAND ? pj(9, -1.4, 1.6) : pj(-1.12, 10, 2.4), LAND ? 150 : 60, LAND ? 120 : 380, ['尺神经'], C.name - .1, C.up - .05, YEL);
    tag(pj(LAND ? -.4 : -1.06, LAND ? 17 : 11, 2.4), LAND ? 190 : 60, LAND ? -150 : -300, ['上臂内侧'], C.up + .15, C.elb - .05, YEL);
    tag(pj(-.35, 1.0, 3.6), LAND ? 270 * nz : 150, LAND ? -170 : -330, ['手肘内侧的骨头尖'], C.elb + .25, C.fore + .1);
    tag(pj(-1.65, .9, 2.6), LAND ? -260 : 40, LAND ? 210 : 360, ['神经从它后面绕过去'], C.elb + .8, C.fore + .1, YEL);
    tag(pj(13, -1.35, 1.6), LAND ? 170 : 120, LAND ? 130 : 200, ['前臂，靠小指一侧'], C.fore + .3, C.pinky - .15, YEL);
    tag(pj(38.5, -3.7, 1.8), LAND ? 190 : 60, LAND ? 120 : 330, ['小指'], C.pinky + .15, C.sec - .1, YEL);

    // ---- 横截面 ----
    if (sec > 0) {
      const R = LAND ? 214 : 226, pos = LAND ? [[300, 440], [795, 440]] : [[285, 1165], [795, 1165]];
      const x2 = eOutCubic(inv(C.sec2, C.sec2 + .5, t)), x1 = eOutCubic(inv(C.sec + (LAND ? 0 : .4), C.sec + (LAND ? .5 : .85), t)), out = 1 - smooth(C.back - .3, C.back + .1, t);
      const pr = K([[C.press, 0], [C.press + .45, 1], [C.back, 1]]);
      [[pos[0], x1, 0, [-.2, 15, 0]], [pos[1], x2, 1, [-.4, 1, 0]]].forEach(([[x, y], a, k, at]) => {
        if (a <= 0) return; const p = pj(at[0] - (k ? 4.6 : 6.4), at[1] - (k ? 1.7 : 0), at[2]);
        const badge = (bx, by, r) => { ctx.save(); ctx.globalAlpha = a * out; ctx.beginPath(); ctx.arc(bx, by, r, 0, TAU); ctx.fillStyle = MINT; ctx.fill(); ctx.restore(); txt(k ? '2' : '1', bx, by + r * .42, r * 1.25, 900, '#241530', a * out, 'center'); };
        ctx.save(); ctx.globalAlpha = a * out; ctx.translate(x, y); ctx.scale(R * (.85 + .15 * a), R * (.85 + .15 * a)); section(ctx, k, pr, t); ctx.restore(); badge(p[0], p[1], LAND ? 26 : 30); badge(x - (LAND ? 82 : 88), y + R + 61, LAND ? 26 : 29);
        const z = LAND ? 46 : 50; txt(k ? '手肘' : '上臂', x + 26, y + R + 78, z, 900, MINT, a * out, 'center', 10);
        { const q = inv(C.press - .4, C.press - .1, t); txt('桌角', x + R * (k && !LAND ? .98 : 1.2), y + R * (k ? 1.0 : .92), LAND ? 32 : 36, 700, '#E3A878', a * out * q, 'center', 8); }
        const b = inv(k ? C.one : C.sec + .7, (k ? C.one : C.sec + .7) + .3, t); txt(k ? '几乎只隔一层皮' : '有肌肉垫着', x, y + R + 140, LAND ? 42 : 46, 700, '#FFF4E4', a * out * b, 'center', 10);
      });
      txt(LAND ? '横截面示意 · 图中上方是手臂前面，右边是靠身体的内侧' : '横截面示意 · 上方是手臂前面，右边是内侧', LAND ? 96 : W / 2, LAND ? 120 : pos[0][1] - R - 50, LAND ? 32 : 36, 400, 'rgba(255,244,228,.82)', x1 * out, LAND ? 'left' : 'center', 8);
    }
    function section(g, k, pr, t) {
      const HIT0 = k ? [.69, -.31] : [.94, -.40], n0 = k ? [-.42, .91] : [-.92, .39], dep = Math.max(0, pr) * (k ? .07 : .30);          // 图的 y 朝下，这里用朝上的坐标再翻
      const mp = (x, y, rig = 0) => { const dx = x - HIT0[0], dy = y - HIT0[1], d = Math.hypot(dx, dy), w = Math.exp(-((d / (k ? .24 : .38)) ** 2)) * (1 - rig); return [x + n0[0] * dep * w, -(y + n0[1] * dep * w)]; };
      const pol = (fn, n = 90, rig = 0) => { g.beginPath(); for (let i = 0; i <= n; i++) { const [x, y] = fn(i / n * TAU); g.lineTo(...mp(x, y, rig)); } g.closePath(); };
      const E = (cx, cy, a, b, r = 0, rig = 0, wob = 0) => pol(q => { const m = 1 + wob * Math.sin(q * 3 + cx * 9), x = Math.cos(q) * a * m, y = Math.sin(q) * b * m; return [cx + x * Math.cos(r) - y * Math.sin(r), cy + x * Math.sin(r) + y * Math.cos(r)]; }, 90, rig);
      const OL = [[.98, .12], [.85, .47], [.45, .73], [0, .78], [-.45, .73], [-.85, .5], [-1, .1], [-.92, -.25], [-.65, -.55], [-.35, -.68], [-.05, -.76], [.22, -.70], [.42, -.47], [.66, -.315], [.90, -.17]], oat = u => { const n = OL.length, a = ((u % 1) + 1) % 1 * n, i = Math.floor(a), f = a - i, P = d => OL[(i + d + n) % n], c = m => .5 * (2 * P(0)[m] + (P(1)[m] - P(-1)[m]) * f + (2 * P(-1)[m] - 5 * P(0)[m] + 4 * P(1)[m] - P(2)[m]) * f * f + (3 * P(0)[m] - P(-1)[m] - 3 * P(1)[m] + P(2)[m]) * f ** 3); return [c(0), c(1)]; };
      const out = k ? q => oat(q / TAU) : q => [Math.cos(q) * .98, Math.sin(q) * (.98 + .02 * Math.sin(q * 2))];
      const sc = (f, m) => q => { const [x, y] = f(q); return [x * m, y * m]; };
      g.lineJoin = 'round'; g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = 30; pol(out); g.fillStyle = '#E9A98B'; g.fill(); g.shadowBlur = 0;
      pol(sc(out, k ? .965 : .965)); g.fillStyle = '#F6D58A'; g.fill();                                   // 皮下脂肪
      const mus = (fn, c = '#A63A44') => { fn(); g.fillStyle = c; g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(255,190,170,.16)'; for (let i = 0; i < 260; i++) { const x = hash1(i + k * 700) * 2 - 1, y = hash1(i + 311 + k * 700) * 2 - 1, [u, v] = mp(x, y); g.beginPath(); g.arc(u, v, .016 + hash1(i + 77) * .014, 0, TAU); g.fill(); } g.restore(); g.strokeStyle = 'rgba(255,214,190,.75)'; g.lineWidth = .014; fn(); g.stroke(); };
      const bone = (fn) => { fn(1); g.fillStyle = '#FBF1DD'; g.fill(); g.strokeStyle = '#CDB48F'; g.lineWidth = .02; g.stroke(); fn(.72); g.fillStyle = '#EBCFA0'; g.fill(); };
      let nv, sq;
      if (!k) {
        mus(() => E(-.16, -.44, .66, .40, .06, 0, .03)); mus(() => E(.34, -.38, .40, .34, .5, 0, .02), '#B0424B');                      // 后面：肱三头肌
        mus(() => E(-.10, .20, .56, .26, 0, 0, .03), '#98323E'); mus(() => E(.02, .56, .54, .29, 0, 0, .03), '#B0424B');                // 前面：肱肌、肱二头肌
        bone(m => E(-.16, -.05, .19 * m, .19 * m, 0, 1));
        E(.60, .20, .052, .052); g.fillStyle = '#E2504A'; g.fill(); g.strokeStyle = '#7E1F22'; g.lineWidth = .014; g.stroke();
        nv = [.63, .01]; sq = 0;
      } else {
        mus(() => E(.02, .42, .50, .27, 0, 0, .03), '#B0424B'); mus(() => E(-.62, .30, .27, .30, .5, 0, .02), '#A63A44'); mus(() => E(.63, .24, .26, .27, -.4, 0, .02), '#A63A44'); mus(() => E(-.55, -.33, .25, .17, -.5, 0, .02), '#98323E');
        bone(m => pol(q => { const c = Math.cos(q), n = Math.sin(q), a = Math.abs(c); return [.03 + c * (.70 * m + (m - 1) * .02), .02 - .06 * c * c + n * (.13 + .06 * Math.cos(c * 6)) * m]; }, 120, 1));                       // 肱骨下端：右端是内上髁
        bone(m => E(-.04, -.44, .27 * m, .23 * m, 0, 1));                                                 // 鹰嘴
        nv = [.62, -.185]; sq = pr;
      }
      // 神经：上臂处跟着软组织让开；手肘处被挤在骨头和桌角中间，压扁
      const an = Math.atan2(n0[1], n0[0]), w = k ? .55 : 0, [nx, ny] = mp(nv[0], nv[1], w), z = sq * .5, zap = sq > .8 ? .5 + .5 * Math.sin(t * 40) : 0;
      g.save(); g.translate(nx, ny); g.rotate(-an); g.shadowColor = `rgba(255,190,40,${.6 + zap * .4})`; g.shadowBlur = 24 + zap * 40; g.beginPath(); g.ellipse(0, 0, .08 * (1 - z), .08 * (1 + z * .75), 0, 0, TAU); g.fillStyle = zap ? '#FFE27A' : '#FFC933'; g.fill(); g.shadowBlur = 0; g.strokeStyle = '#8A5A00'; g.lineWidth = .014; g.stroke(); g.restore();
      // 桌角：同样的木头、同样的方向顶过来
      if (pr > 0 || t > C.press - .5) { const a = inv(C.press - .5, C.press - .2, t), back = (1 - pr) * .42, px = HIT0[0] + n0[0] * (dep - back + (k ? 0 : .06)), py = HIT0[1] + n0[1] * (dep - back + (k ? 0 : .06)); g.save(); g.globalAlpha *= a; g.translate(px, -py); g.rotate(-an); g.beginPath(); g.moveTo(-.46, -.34); g.lineTo(-.03, -.03); g.quadraticCurveTo(.01, 0, -.03, .03); g.lineTo(-.46, .34); g.closePath(); g.fillStyle = '#B9794A'; g.fill(); g.strokeStyle = '#6E3F1E'; g.lineWidth = .018; g.stroke(); g.restore(); }
    }

    // ---- 疼在哪、麻在哪 ----
    tag(pj(-1.6, .8, 2.6), LAND ? -230 : -70, LAND ? 40 : 250, ['疼在手肘'], C.back + .3, C.end - .05, '#FF8A66');
    tag(pj(38.4, -3.7, 1.8), LAND ? 170 : 40, LAND ? 60 : 330, LAND ? ['麻在小指'] : ['小指'], C.pk2 - .1, C.end - .05, YEL);
    tag(pj(41.4, FY(3), 2.6), LAND ? 190 : -210, LAND ? -110 : -190, LAND ? ['无名指的半边'] : ['无名指半边'], C.ring - .1, C.end - .05, YEL);
    function FY() { return -1.55; }

    // ---- 落版 ----
    { const a = eOutCubic(inv(C.end, C.end + .5, t)), b = eOutCubic(inv(C.end + .9, C.end + 1.5, t));
      if (a > 0) { const x = LAND ? 110 : W / 2, al = LAND ? 'left' : 'center', y = LAND ? 330 : 300, z = LAND ? 112 : 128; txt('麻筋，', x, y, z, 900, '#FFF4E4', a, al, 12); txt('其实是神经', x, y + z * 1.22, z, 900, YEL, a, al, 12);
        const l = ['资料来源', '美国骨科医学会 OrthoInfo', '美国特种外科医院 HSS', '美国国立医学图书馆 MedlinePlus', '克利夫兰诊所 Cleveland Clinic', '简化示意，只做科普，不作诊断依据'], yy = LAND ? 640 : 1330, zz = LAND ? 32 : 38; l.forEach((q, i) => txt(q, x, yy + i * zz * 1.5 + (i === 5 ? 14 : 0), zz, i ? 400 : 700, i === 5 ? 'rgba(255,244,228,.72)' : '#FFF4E4', b, al, 8)); } }
    const c = cueAt(s.A, t); if (c && t < C.end) caption(ctx, c.text, { size: LAND ? 46 : 54, y: LAND ? H - 50 : H - 230, bg: dark > .5 ? 'rgba(18,9,26,.72)' : 'rgba(58,34,48,.82)' });
  }
});
