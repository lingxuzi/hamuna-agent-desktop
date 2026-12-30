// C-216 一片茶叶到分子：一镜到底放大 1 亿倍。每一层都按真实尺寸建好、嵌在真实的位置上，镜头朝同一个镁原子一直推进：穿过气孔、细胞壁、叶绿体的膜，全程没有叠化。
// 风格提示词：见 styles/webgl.md 的 C-216
// 题材：3D 与实时图形 · 适合：科普、教学里的尺度讲解、产品微观结构
// 尺寸依据：叶绿体直径约 5 微米、厚约 2.5 微米（BioNumbers 107012）；类囊体堆直径 300–550 纳米；类囊体一片厚约 21 纳米、片间约 3.2 纳米（菠菜冷冻电镜，eLife 105496）；
// 镁到氮约 0.207 纳米（镁卟啉晶体结构）；茶叶气孔只长在背面。茸毛、表皮细胞、气孔的大小是常见量级，排布是随机生成的。
const FOV = 32, F0 = .16, KD = 1 / (2 * Math.tan(FOV * Math.PI / 360)), UM = 1e-6, NM = 1e-9, SURF = 30;   // F0：开头画面短边 16 厘米
// 时间 → 放大了几个数量级（8 = 1 亿倍）
const ZK = [[0, 0], [.9, .24], [1.8, 1.35], [2.6, 2.25], [3.4, 3.05], [4.1, 3.66], [4.8, 4.12], [5.5, 4.52], [6.2, 5.2], [6.9, 6.0], [7.6, 6.72], [8.3, 7.32], [9.0, 7.86], [9.4, 7.97], [10, 8]];
const zoomS = (t) => { const K = ZK, n = K.length - 1; if (t <= 0) return .22 * t; if (t >= 10) return 8; let i = 1; while (t > K[i][0]) i++; const sl = (j) => (K[j][1] - K[j - 1][1]) / (K[j][0] - K[j - 1][0]), m = (j) => j <= 0 ? .22 : j >= n ? .03 : 2 / (1 / sl(j) + 1 / sl(j + 1)); const a = K[i - 1], b = K[i], h = b[0] - a[0], u = (t - a[0]) / h; return a[1] * (1 + 2 * u) * (1 - u) ** 2 + h * m(i - 1) * u * (1 - u) ** 2 + b[1] * u * u * (3 - 2 * u) + h * m(i) * u * u * (u - 1); };
const fieldAt = (t) => F0 * 10 ** -zoomS(t);
const uh = (x, y) => { let h = Math.imul(x | 0, 374761393) + Math.imul(y | 0, 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };   // 和着色器里的 uh 逐位相同

scene({
  id: 'C-216', name: '一片茶叶到分子', dur: 10, still: 9.6, libs: ['three'],
  fonts: ["900 40px 'Noto Sans SC'", "700 40px 'Noto Sans SC'"],
  text: '一片茶叶茸毛气孔叶肉细胞绿体类囊素镁原子从这里开始路放大亿倍长在嫩的背面只打开绿色小粒是直径约微米厚纳叠成摞嵌蛋白吸收光正中间颗它让绿毫厘0123456789 ，·',
  init() {
    const D = three3d({ fov: LAND ? FOV : 2 * Math.atan(Math.tan(FOV * Math.PI / 360) * H / W) * 180 / Math.PI, near: .06, far: 400 }), T = D.THREE, sc = D.scene;
    const A = accum3d(D, { n: +(Q.get('n') || 12), key: { pos: [-5, 5, 7], size: 2.4, color: '#fff3d6', intensity: 2.6 }, dome: { color: '#dcefff', intensity: 1.3 }, up: [0, 0, 1], center: [0, 0, 0], radius: 8, map: 2048, bias: -.0012, normalBias: .03, ao: .3, exposure: .86, bloom: .14, bloomAt: 1.1, vignette: .2, shutter: .4, tone: 1 });
    { const es = new T.Scene(); es.background = new T.Color('#b9cf95').multiplyScalar(.55); const m = new T.Mesh(new T.PlaneGeometry(9, 9), new T.MeshBasicMaterial({ color: new T.Color('#fff8e4').multiplyScalar(3), side: T.DoubleSide })); m.position.set(-5, 6, 8); m.lookAt(0, 0, 0); es.add(m); const pm = new T.PMREMGenerator(D.renderer); sc.environment = pm.fromScene(es, .03).texture; sc.environmentIntensity = .6; pm.dispose(); }
    sc.fog = new T.Fog('#fff', 16, 70); sc.background = new T.Color();
    const R = mulberry32(216), rr2 = (a, b) => a + (b - a) * R(), C = (c) => new T.Color(c), V = (x, y, z) => new T.Vector3(x, y, z);
    const std = (c, r = .6, o = {}) => new T.MeshPhysicalMaterial({ color: c, roughness: r, metalness: 0, clearcoatRoughness: .38, ...o });
    const lv = {}; const level = (name, unit) => { const g = new T.Group(); g.userData.u = unit; sc.add(g); return lv[name] = g; };
    const add = (g, geo, mat, sh = true) => { const m = new T.Mesh(geo, mat); m.castShadow = m.receiveShadow = sh; m.frustumCulled = false; g.add(m); return m; };
    const M4 = new T.Matrix4(), Q4 = new T.Quaternion(), ZA = V(0, 0, 1), YA = V(0, 1, 0);
    // 一批实例：items 是 [{p, q, s, c}]
    const inst = (g, geo, mat, items, sh = true) => { const m = new T.InstancedMesh(geo, mat, items.length); items.forEach((it, i) => { M4.compose(it.p, it.q || Q4.identity(), typeof it.s === 'number' ? V(it.s, it.s, it.s) : it.s || V(1, 1, 1)); m.setMatrixAt(i, M4); if (it.c) m.setColorAt(i, it.c); }); m.castShadow = m.receiveShadow = sh; m.frustumCulled = false; g.add(m); return m; };
    // 透明的膜：正对着看几乎透明，边缘发亮；贴近镜头的部分淡掉，穿过去时没有跳变
    const film = (c, a0, a1, pw = 2.2, side = T.FrontSide) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side, uniforms: { c: { value: C(c) }, k: { value: V(a0, a1, pw) }, fc: { value: sc.background }, fr: { value: new T.Vector2(16, 70) } },
      vertexShader: 'varying vec3 n, e; void main(){ mat4 m = modelViewMatrix;\n#ifdef USE_INSTANCING\n m = m * instanceMatrix;\n#endif\n vec4 q = m * vec4(position, 1.); e = q.xyz; n = mat3(m) * normal; gl_Position = projectionMatrix * q; }',
      fragmentShader: 'varying vec3 n, e; uniform vec3 c, k, fc; uniform vec2 fr; void main(){ vec3 N = normalize(n), E = normalize(-e); float f = 1. - abs(dot(N, E)), a = k.x + k.y * pow(f, k.z); vec3 L = normalize(vec3(-.5, .7, .6)), H = normalize(L + E); float s = pow(abs(dot(N, H)), 70.); vec3 q = c * (.8 + .5 * max(dot(N, L), 0.)) + s * .9; a = clamp(a + s * .35, 0., 1.) * smoothstep(.25, 3., -e.z); float g = smoothstep(fr.x, fr.y, -e.z); gl_FragColor = vec4(mix(q, fc, g), a * (1. - g)); }' });
    const blob = (det, amp, fq, sd) => { const g = new T.IcosahedronGeometry(1, det), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)).normalize(), k = 1 + amp * (Math.sin(v.x * fq + sd) * Math.sin(v.y * fq * 1.1 + sd * 2.3) + .6 * Math.sin(v.z * fq * 1.3 + sd * 1.7 + v.x * 2)); p.setXYZ(i, v.x * k, v.y * k, v.z * k); } return smoothN(g); };
    const smoothN = (g) => { const p = g.attributes.position, map = new Map(); g.computeVertexNormals(); const n = g.attributes.normal, key = (i) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; for (let i = 0; i < p.count; i++) { const k = key(i), a = map.get(k) || [0, 0, 0]; a[0] += n.getX(i); a[1] += n.getY(i); a[2] += n.getZ(i); map.set(k, a); } for (let i = 0; i < p.count; i++) { const a = map.get(key(i)), l = Math.hypot(...a); n.setXYZ(i, a[0] / l, a[1] / l, a[2] / l); } return g; };

    // ═══ 叶子（微米）：从气孔口到叶缘的一张极坐标网格，越靠近中心越密；表皮、叶脉、气孔的花纹在着色器里按真实坐标算 ═══
    const leaf = level('leaf', UM), LEN = 88000, WID = 36000, CX = -8500, CY = -11000;     // 叶长 8.8 厘米；CX、CY：目标点离叶子中心多远
    const half = (y) => { const u = clamp((y + LEN / 2) / LEN); return WID / 2 * Math.pow(Math.sin(Math.PI * Math.pow(u, .86)), .8) * (1 - .1 * u); };   // 叶形：下圆上尖
    const inLeaf = (x, y) => { const a = x - CX, b = y - CY; return Math.abs(b) < LEN / 2 && Math.abs(a) < half(b) * (1 + .028 * Math.abs(2 * ((b / 1700 % 1 + 1) % 1) - 1)); };
    const bend = (x, y) => { const a = (x - CX) / WID, a0 = -CX / WID, b = (y - CY) / LEN, b0 = -CY / LEN, f = (a, b) => 10500 * (Math.sqrt(a * a + .004)) + 9500 * b * b + 500 * Math.sin(b * 34) * a * a * 3; const e = .002; return f(a, b) - f(a0, b0) - (f(a0 + e, b0) - f(a0 - e, b0)) / (2 * e) * (a - a0) - (f(a0, b0 + e) - f(a0, b0 - e)) / (2 * e) * (b - b0); };   // 沿主脉对折、两头翘；目标点处是水平面
    const surfGeo = () => {
      const NA = 220, NR = 120, P = [], N = [], ix = [];
      for (let j = 0; j <= NA; j++) {
        const a = j / NA * TAU, ca = Math.cos(a), sa = Math.sin(a); let lo = 0, hi = 60000; for (let k = 0; k < 30; k++) { const m = (lo + hi) / 2; inLeaf(m * ca, m * sa) ? lo = m : hi = m; }
        const r0 = 1 / Math.hypot(ca / 9.2, sa / 14); for (let i = 0; i <= NR; i++) { const r = r0 * Math.pow(lo / r0, i / NR), x = r * ca, y = r * sa, e = Math.max(5, r * .02); P.push(x, y, SURF + bend(x, y)); const n = V((bend(x - e, y) - bend(x + e, y)) / (2 * e), (bend(x, y - e) - bend(x, y + e)) / (2 * e), 1).normalize(); N.push(n.x, n.y, n.z); }
      }
      for (let j = 0; j < NA; j++) for (let i = 0; i < NR; i++) { const a = j * (NR + 1) + i, b = a + NR + 1; ix.push(a, a + 1, b + 1, a, b + 1, b); }
      const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new T.Float32BufferAttribute(N, 3)); g.setIndex(ix); return g;
    };
    const leafMat = (fine) => {
      const m = new T.MeshPhysicalMaterial({ color: '#fff', roughness: .5, side: T.DoubleSide, clearcoat: .12, clearcoatRoughness: .4 });
      m.onBeforeCompile = (s) => {
        s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 lp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nlp = position;');
        s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
          varying vec3 lp;
          float uh(ivec2 p){ int h = p.x * 374761393 + p.y * 668265263; uint u = uint(h); u = (u ^ (u >> 13)) * 1274126177u; return float(u ^ (u >> 16)) / 4294967296.; }
          vec2 uh2(ivec2 p){ return vec2(uh(p), uh(p + ivec2(517, 91))); }
          // 泰森多边形：返回 (到边界的距离, 格子的随机数)
          vec2 cells(vec2 p){ ivec2 i = ivec2(floor(p)); vec2 f = fract(p); float d1 = 9., d2 = 9., id = 0.; for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 g = ivec2(x, y); vec2 o = vec2(g) + .12 + .76 * uh2(i + g) - f; float d = dot(o, o); if(d < d1){ d2 = d1; d1 = d; id = uh(i + g + ivec2(71, 13)); } else if(d < d2) d2 = d; } return vec2(sqrt(d2) - sqrt(d1), id); }
          float tri(float x){ return abs(fract(x) - .5) * 2.; }
          float line(float d, float w, float px){ return clamp((w - d) / max(px, w * .35) + .5, 0., 1.) * min(1., w * 2. / max(px, 1e-6)); }
          // 高度（微米）和颜色一起算：主脉、侧脉、网脉、表皮细胞、气孔
          vec4 leafAt(vec2 p, float px, out float hh, out float vein){
            vec2 q = p - vec2(${CX.toFixed(1)}, ${CY.toFixed(1)}); float ax = abs(q.x);
            float mid = line(ax, 420. * (1. - q.y / 88000. * 1.3), px);
            float sy = (q.y - ax * .62 - ax * ax * 1.1e-5) / 7000. + (q.x > 0. ? .37 : 0.); float sd = tri(sy + .5) * 3500. * .85, sec = line(sd, 130. * (1. - ax / 24000.), px) * step(ax, 18500.);
            vec2 w = p + 260. * vec2(sin(p.y / 900.), sin(p.x / 760.)); vec2 n1 = cells(w / 1500.), n2 = cells(w / 420. + 7.3);
            float ter = line(n1.x * 750., 42., px), qua = line(n2.x * 210., 13., px);
            vein = max(max(mid, sec), max(ter * .6, qua * .34));
            hh = 260. * mid + 80. * sec + 16. * ter + 5. * qua;
            float ep = smoothstep(16., 3., px); vec4 col = vec4(0.);
            if (ep > 0.) {
              vec2 e = p + 2.6 * vec2(sin(p.y / 5.1 + sin(p.x / 9.)), sin(p.x / 4.7 + 1.3 * sin(p.y / 8.))); vec2 c = cells(e / 31.); float b = smoothstep(0., .42, c.x); hh += ep * (5.5 * b - 3.); col.x = ep * (1. - smoothstep(.02, .02 + max(.07, px / 31.), c.x)); col.y = ep * (c.y - .5);
              // 气孔：每 74 微米一格放一个，椭圆口、一圈保卫细胞
              ivec2 g = ivec2(floor(p / 74.)); for(int y=-1;y<=1;y++) for(int x=-1;x<=1;x++){ ivec2 k = g + ivec2(x, y); vec2 r = uh2(k + ivec2(9, 301)); if(uh(k + ivec2(33, 77)) > .8 || k == ivec2(0) || k == ivec2(-1) || k == ivec2(-1, 0) || k == ivec2(0, -1)) continue; vec2 o = p - (vec2(k) + .2 + .6 * r) * 74.; float a = uh(k + ivec2(5, 5)) * 6.2832; o = vec2(o.x * cos(a) + o.y * sin(a), -o.x * sin(a) + o.y * cos(a)); float d = length(o / vec2(11.5, 15.5)), u = length(o / vec2(2.6, 7.)); float rg = smoothstep(1.04, .92, d); hh = mix(hh, 5. * sqrt(max(0., 1. - pow((d - .62) / .42, 2.))), rg * ep); col.x *= 1. - rg; col.z = max(col.z, rg * ep); col.w = max(col.w, smoothstep(1.15, .85, u) * ep); }
            }
            return col;
          }`).replace('#include <color_fragment>', `
          float px = length(fwidth(lp.xy)), hh, ve; vec4 lc = leafAt(lp.xy, px, hh, ve);
          float sp = .5 + .5 * sin(lp.x / 2300. + 2. * sin(lp.y / 3100.));
          vec3 al = mix(vec3(.085, .20, .035), vec3(.13, .26, .05), sp); al = mix(al, vec3(.36, .47, .15), ve * .85); al *= 1. + .28 * lc.y; al = mix(al, vec3(.34, .48, .14), lc.x * .7); al = mix(al, vec3(.20, .38, .06), lc.z); al = mix(al, vec3(.03, .07, .02), lc.w);
          diffuseColor.rgb = al;`)
          .replace('#include <normal_fragment_maps>', `
          { float e = max(px, ${fine ? '.4' : '60.'}), h1, h2, v1; leafAt(lp.xy + vec2(e, 0.), px, h1, v1); leafAt(lp.xy + vec2(0., e), px, h2, v1); vec3 tn = vec3(hh - h1, hh - h2, 0.) / e * faceDirection; normal = normalize(normal + (viewMatrix * vec4(tn, 0.)).xyz * clamp(1.25 - length(tn) * .12, .5, 1.)); }`)
          .replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\n totalEmissiveRadiance += al * vec3(.75, .95, .35) * (.6 - .3 * ve) * (1. - .8 * lc.w);');   // 逆光透过叶片的绿
      };
      return m;
    };
    const surface = add(leaf, surfGeo(), leafMat(true)); surface.castShadow = false;
    // 气孔的两个保卫细胞（只给镜头要穿过去的那个和近旁的建模）
    const guard = (() => { const NU = 26, NV = 14, P = [], ix = []; for (const sd of [1, -1]) { const b0 = P.length / 3; for (let i = 0; i <= NU; i++) { const u = (i / NU - .5) * Math.PI, r = 3.5 + .9 * Math.cos(u) ** 2, fl = i === 0 || i === NU ? .55 : 1; const c = [sd * 7.4 * Math.cos(u), 11.6 * Math.sin(u)], n = [sd * Math.cos(u) / 7.4, Math.sin(u) / 11.6], l = Math.hypot(...n); for (let j = 0; j < NV; j++) { const v = j / NV * TAU, k = r * fl; P.push(c[0] + n[0] / l * Math.cos(v) * k + sd * .18, c[1] + n[1] / l * Math.cos(v) * k, Math.sin(v) * k * 1.12); } } for (let i = 0; i < NU; i++) for (let j = 0; j < NV; j++) { const a = b0 + i * NV + j, b = b0 + i * NV + (j + 1) % NV; sd > 0 ? ix.push(a, a + NV, b, b, a + NV, b + NV) : ix.push(a, b, a + NV, b, b + NV, a + NV); } } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; })();
    const gmat = std('#7aad3a', .42, { emissive: C('#4a7d1c'), emissiveIntensity: .22, side: T.DoubleSide, clearcoat: .3 });
    const stom = [{ p: V(0, 0, SURF - .6) }], dark = []; for (let i = -5; i < 5; i++) for (let j = -5; j < 5; j++) { if ((i === 0 || i === -1) && (j === 0 || j === -1) || uh(i + 33, j + 77) > .8) continue; const x = (i + .2 + .6 * uh(i + 9, j + 301)) * 74, y = (j + .2 + .6 * uh(i + 526, j + 392)) * 74, a = uh(i + 5, j + 5) * TAU, q = new T.Quaternion().setFromAxisAngle(ZA, a); stom.push({ p: V(x, y, SURF - .4), q }); }
    inst(leaf, guard, gmat, stom);
    // 保卫细胞里也有小小的叶绿体
    const lens = (() => { const g = new T.SphereGeometry(1, 20, 12); g.rotateX(Math.PI / 2); return g; })();
    // 茸毛：弯弯的细管，根部粗、尖端细，都朝叶尖倒
    const hairGeo = (() => { const P = [], ix = [], NS = 10, NR = 5; for (let i = -1; i <= NS; i++) { const u = i < 0 ? -.045 : i / NS, y = Math.sin(u * 1.15) / Math.sin(1.15), z = (1 - Math.exp(-3.2 * u)) * .36 + .02 * u, r = .0105 * (1 - u) ** .7 + .0008; for (let j = 0; j < NR; j++) { const v = j / NR * TAU; P.push(Math.cos(v) * r, y * .93 - Math.sin(v) * r * .4, z + Math.sin(v) * r); } } for (let i = 0; i <= NS; i++) for (let j = 0; j < NR; j++) { const a = i * NR + j, b = i * NR + (j + 1) % NR; ix.push(a, b, a + NR, b, b + NR, a + NR); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); return g; })();
    const hairs = []; { const tr = (rad, n) => { let k = 0, g = 0; while (k < n && g++ < n * 30) { const r = rad * Math.sqrt(R()), a = R() * TAU, x = r * Math.cos(a), y = r * Math.sin(a); if (!inLeaf(x * 1.03, y * 1.03)) continue; const l = rr2(480, 860), w = (R() - .5) * .7; let bad = false; for (let u = 0; u <= 1; u += .1) if (Math.hypot(x - Math.sin(w) * l * u, y + Math.cos(w) * l * u) < 130) bad = true; if (bad) continue; hairs.push({ p: V(x, y, SURF + bend(x, y)), q: new T.Quaternion().setFromAxisAngle(ZA, w), s: V(l, l, l * rr2(.7, 1.4)) }); k++; } }; tr(1500, 34); tr(5200, 360); tr(12000, 800); tr(34000, 1300); }
    inst(leaf, hairGeo, std('#fffdf0', .35, { emissive: C('#f4f3d8'), emissiveIntensity: .22, side: T.DoubleSide }), hairs);

    // ═══ 新梢和茶园（毫米）：芽、另外两片叶、梗，后面是虚掉的叶子 ═══
    const twig = level('twig', 1e-3), sideLeaf = (() => { const g = surfGeo(); g.translate(-CX, -CY + LEN / 2, -SURF); g.scale(1e-3, 1e-3, 1e-3); return g; })(); const base = V(CX / 1000, (CY - LEN / 2) / 1000, bend(CX, CY - LEN / 2) / 1000);
    const plain = std('#7f9c38', .5, { side: T.DoubleSide, emissive: C('#6d9a2c'), emissiveIntensity: .32 }), plain2 = std('#5f8a34', .5, { side: T.DoubleSide, emissive: C('#4e8030'), emissiveIntensity: .3 });
    const tube = (pts, r, m) => add(twig, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, r, 12), m);
    const node = V(base.x - 3, base.y - 7, base.z - 3), stem = std('#93a84c', .55, { emissive: C('#7c9a34'), emissiveIntensity: .2 });
    tube([V(node.x - 16, node.y - 90, node.z - 20), V(node.x - 6, node.y - 40, node.z - 9), node, V(node.x + 9, node.y + 16, node.z - 6)], 1.35, stem); tube([node, V(base.x - 1, base.y - 2, base.z - 1), base, V(base.x + .3, base.y + 5, base.z + .5)], .8, stem);
    const put = (g, m, p, rx, ry, rz, s) => { const o = add(twig, g, m); o.position.copy(p); o.rotation.set(rx, ry, rz); o.scale.setScalar(s); return o; };
    const tip = V(node.x + 9, node.y + 16, node.z - 6); put(sideLeaf, plain, tip, .5, -.45, -1.12, .62); put(sideLeaf, plain2, V(node.x - 8, node.y - 48, node.z - 11), .35, .5, 1.25, .9);
    { const b = new T.SphereGeometry(1, 24, 20), p = b.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = Math.pow((1 - y) / 2, .55) * 1.15; p.setXYZ(i, p.getX(i) * k * 2.1, (y + 1) * 11.5, p.getZ(i) * k * 1.7); } b.computeVertexNormals(); put(b, std('#c9d68a', .5, { emissive: C('#aebf5a'), emissiveIntensity: .25 }), tip, .1, 0, -.42, 1); }
    { // 远处虚掉的茶园：边缘柔和的色块
      const it = []; for (let i = 0; i < 80; i++) { const far = rr2(120, 330), x = rr2(-1, 1); it.push({ p: V(x * (120 + far * .8), rr2(-1, 1) * (80 + far * .6), -far), q: new T.Quaternion().setFromAxisAngle(ZA, rr2(-.9, .9)), s: V(rr2(26, 60), rr2(40, 90), 1), c: C(['#7fa04a', '#56803a', '#3f6a30', '#b5c873', '#e6e6a8'][i % 5]) }); }
      const m = new T.ShaderMaterial({ transparent: true, depthWrite: false, vertexShader: 'varying vec2 q; varying vec3 c; void main(){ q = uv - .5; c = instanceColor; gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 q; varying vec3 c; void main(){ gl_FragColor = vec4(c, .62 * smoothstep(.5, .06, length(q))); }' }); inst(twig, new T.PlaneGeometry(1, 1), m, it, false); }

    // ═══ 叶肉细胞（微米）：气孔下面的空腔边上，圆鼓鼓的细胞，叶绿体贴着细胞壁 ═══
    const cell = level('cell', UM), CR = 13, wall = film('#cfe39a', .05, .8, 2.4), wallB = film('#cfe59a', .02, .35, 2.2, T.BackSide);
    const cells = [{ c: V(0, 0, 1.65 - CR), r: CR, me: true }]; { let g = 0; while (cells.length < 26 && g++ < 6000) { const r = rr2(10, 15.5), a = R() * TAU, q = rr2(16, 62), z = rr2(-56, 4), p = V(q * Math.cos(a), q * Math.sin(a), z); if (z - 0 + r > 24) continue; if (cells.every(o => o.c.distanceTo(p) > (o.r + r) * .97)) cells.push({ c: p, r }); } }
    { const b = add(cell, new T.CircleGeometry(95, 40), std('#4f7d2c', .8, { emissive: C('#3a6420'), emissiveIntensity: .25 }), false); b.position.z = -62; }   // 空腔深处的暗绿，靠近后融进雾里
    const cg = [blob(5, .045, 2.6, 1.3), blob(5, .05, 2.4, 4.1)], chl = [], near = [];
    cells.forEach((o, i) => {
      const g = o.me ? new T.IcosahedronGeometry(1, 6) : cg[i % 2]; for (const m of [wallB, wall]) { const s = add(cell, g, m, false); s.position.copy(o.c); s.scale.setScalar(o.r); s.renderOrder = m === wall ? 6 : 4; if (!o.me) s.rotation.set(i, i * 2, i * 3); }
      const n = Math.round(o.r * o.r * .3); for (let k = 0; k < n; k++) { const z = 1 - 2 * (k + .5) / n, a = k * 2.39996 + i, rr0 = Math.sqrt(1 - z * z), d = V(rr0 * Math.cos(a) + rr2(-.08, .08), rr0 * Math.sin(a) + rr2(-.08, .08), z).normalize(); if (o.me && d.z > .895) continue; const p = o.c.clone().addScaledVector(d, o.r * .97 - 1.75), q = new T.Quaternion().setFromUnitVectors(ZA, d), s = rr2(2.1, 2.65); (o.me && d.z > .3 ? near : chl).push({ p, q, s: V(s, s * rr2(.86, 1), 1.25), c: C('#3a8a26').lerp(C('#69ad32'), R()) }); }
    });
    { const pm = new T.MeshPhysicalMaterial({ roughness: .4, clearcoat: .2, clearcoatRoughness: .4, emissive: '#2f7516', emissiveIntensity: .22 }); pm.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 lq;').replace('#include <begin_vertex>', '#include <begin_vertex>\nlq = position + instanceMatrix[3].xyz * .37;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 lq;').replace('#include <color_fragment>', '#include <color_fragment>\n{ vec3 g = sin(lq * 15.); diffuseColor.rgb *= 1. - .3 * smoothstep(.1, .5, g.x * g.y); }'); }; inst(cell, lens, pm, chl); }
    const nuc = add(cell, new T.SphereGeometry(3.1, 32, 20), std('#e7dcae', .5, { emissive: C('#cdbf85'), emissiveIntensity: .25 })); nuc.position.set(-3.6, 3.4, -13);

    // ═══ 叶绿体（微米）：半透明的双层膜，里面是一摞摞类囊体 ═══
    const plast = level('plast', UM), env = film('#a4cf5e', .08, .85, 2.0), envB = film('#a8d060', .03, .35, 2, T.BackSide), RP = 24.3e-3, HT = 21.1e-3;   // 每片厚 21.1 纳米，间隔 3.2 纳米
    const disc = (() => { const p = [], n = 5; p.push(new T.Vector2(0, -.5)); for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + i / n * Math.PI; p.push(new T.Vector2(1 - .045 + .045 * Math.cos(a), .5 * Math.sin(a))); } p.push(new T.Vector2(0, .5)); return new T.LatheGeometry(p, 40).rotateX(Math.PI / 2); })();
    const barrel = new T.CylinderGeometry(1, 1, 1, 14).rotateX(Math.PI / 2), grana = (seed, me) => { const r = mulberry32(seed), out = []; if (me) out.push({ x: -.07, y: .05, z: 0, r: .235, n: 13, me: true }); let g = 0; while (out.length < 58 && g++ < 5000) { const a = r() * TAU, q = 2.15 * Math.sqrt(r()), x = q * Math.cos(a), y = q * Math.sin(a), h = Math.sqrt(1 - (q / 2.5) ** 2) * 1.25, n = 5 + Math.floor(r() * 11), rad = .165 + .115 * r(), z = (r() * 2 - 1) * Math.max(0, h - .34) - .08; if (me && Math.hypot(x, y) < .62 && z > -.45) continue; if (out.every(o => Math.hypot(o.x - x, o.y - y) > o.r + rad + .05 || Math.abs(o.z - z) > .55)) out.push({ x, y, z, r: rad, n }); } return out; };
    const thyl = std('#4fa32b', .42, { emissive: C('#2c7416'), emissiveIntensity: .2, clearcoat: .25 }), mine = grana(7, true), ds = [], tint = () => C('#2f8424').lerp(C('#6db233'), R());
    const topMat = std('#fff', .42, { emissive: C('#2c7416'), emissiveIntensity: .2, clearcoat: .25 });
    mine.forEach((o) => { const c = tint(); for (let k = o.me ? 1 : 0; k < o.n; k++) { const s = o.r * (1 + .05 * Math.sin(k * 2.1 + o.x * 9)); ds.push({ p: V(o.x + .008 * Math.sin(k * 1.7), o.y + .008 * Math.cos(k * 2.3), o.z - k * RP - (o.me ? HT / 2 - .0026 : 0)), s: V(s, s, HT), c }); } });
    const discs = inst(plast, disc, topMat, ds);
    { // 基质类囊体：把相邻的摞连起来的薄片
      const it = []; for (let i = 0; i < mine.length; i++) for (let j = i + 1; j < mine.length; j++) { const a = mine[i], b = mine[j], d = Math.hypot(a.x - b.x, a.y - b.y); if (d > .86) continue; for (let k = 0; k < 3; k++) { const za = a.z - Math.floor((.2 + .6 * R()) * a.n) * RP - (a.me ? HT / 2 : 0), zb = b.z - Math.floor((.2 + .6 * R()) * b.n) * RP; if (Math.abs(za - zb) > .4 || (za + zb) / 2 > -.14 && Math.hypot(a.x + b.x, a.y + b.y) < 1.5) continue; const dir = V(b.x - a.x, b.y - a.y, zb - za), L = dir.length(), y = dir.clone().normalize(), x = V(-y.y, y.x, 0).normalize(), z = x.clone().cross(y); it.push({ p: V((a.x + b.x) / 2, (a.y + b.y) / 2, (za + zb) / 2), q: new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z)), s: V(rr2(.18, .32), L, HT * .8) }); } }
      inst(plast, new T.BoxGeometry(1, 1, 1), std('#6fae3e', .45, { emissive: C('#3f8420'), emissiveIntensity: .2 }), it); }
    { const it = []; for (let i = 0; i < 12; i++) { const a = R() * TAU, q = 1.7 * Math.sqrt(R()); it.push({ p: V(q * Math.cos(a) + .3, q * Math.sin(a), rr2(-.4, .5)), s: rr2(.035, .07) }); } inst(plast, new T.SphereGeometry(1, 16, 12), std('#f3d15b', .35), it.filter(o => Math.hypot(o.p.x, o.p.y) > .55)); }   // 质体小球
    for (const m of [envB, env]) { const s = add(plast, new T.SphereGeometry(1, 72, 40).rotateX(Math.PI / 2), m, false); s.scale.set(2.5, 2.42, 1.27); s.renderOrder = m === env ? 5 : 3; }
    { // 同一个细胞里靠近镜头的叶绿体：同样半透明，里面用整根短柱代替一片片
      const bs = [], P0 = new T.Matrix4(), v = V(), q = new T.Quaternion(), s = V(); near.forEach((o, i) => { P0.compose(o.p, o.q, V(o.s.x / 2.5, o.s.y / 2.5, 1)); grana(40 + i, false).slice(0, 30).forEach(b => { M4.compose(V(b.x, b.y, b.z - b.n * RP / 2), Q4.identity(), V(b.r, b.r, b.n * RP)).premultiply(P0); M4.decompose(v, q, s); bs.push({ p: v.clone(), q: q.clone(), s: s.clone(), c: tint() }); }); });
      inst(cell, barrel, topMat, bs); for (const m of [envB, env]) inst(cell, new T.SphereGeometry(1, 40, 24).rotateX(Math.PI / 2), m, near, false).renderOrder = m === env ? 5 : 3; }

    // ═══ 膜和蛋白（纳米）：最上面那片类囊体的膜，磷脂一颗颗排开，嵌着捕光蛋白 ═══
    const mem = level('mem', NM), TR = 3.7, PATCH = 27, OX = -70, OY = 50, RD = 235;
    const plate = (r0, z, m) => { const NA = 120, NR = 26, P = [], ix = []; for (let j = 0; j <= NA; j++) { const a = j / NA * TAU, c = Math.cos(a), s = Math.sin(a), b = c * OX + s * OY, e = b + Math.sqrt(b * b - OX * OX - OY * OY + RD * RD); for (let i = 0; i <= NR; i++) { const r = r0 + (e - r0) * (i / NR) ** 1.7, ed = Math.max(0, r - (e - 9)); P.push(r * c, r * s, z - (9 - Math.sqrt(Math.max(0, 81 - ed * ed)))); } } for (let j = 0; j < NA; j++) for (let i = 0; i < NR; i++) { const a = j * (NR + 1) + i, b = a + NR + 1; ix.push(a, a + 1, b + 1, a, b + 1, b); } const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(P, 3)); g.setIndex(ix); g.computeVertexNormals(); return add(mem, g, m); };
    const lipidMat = std('#80bb4e', .5, { side: T.DoubleSide, emissive: C('#4e9a22'), emissiveIntensity: .25 }); lipidMat.onBeforeCompile = (s) => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 lp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nlp = position;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 lp;').replace('#include <normal_fragment_maps>', '{ float j = floor(lp.y / .71 + .5), x = lp.x / .82 - mod(j, 2.) * .5; vec2 q = vec2((fract(x + .5) - .5) * .82, lp.y - j * .71) / .44; float px = length(fwidth(lp.xy)), k = smoothstep(.8, .3, px), l = min(dot(q, q), 1.); normal = normalize(mix(normal, normalize((viewMatrix * vec4(q, sqrt(1.02 - l), 0.)).xyz), k)); diffuseColor.rgb *= mix(.86, 1. - .55 * l * l, k); }'); };
    plate(PATCH - .6, 2.6, lipidMat); const under = plate(.01, -13.4, lipidMat);
    const side3 = [0, 1, 2].map(k => [2.05 * Math.cos(k * TAU / 3 + .35), 2.05 * Math.sin(k * TAU / 3 + .35)]), TC = V(-side3[0][0] * 1.0 + .25, -side3[0][1] * 1.0 - .35, 0);   // 捕光蛋白三聚体的中心：目标叶绿素在第 1 个单体里
    const prot = [], PR = mulberry32(99); { let g = 0; while (prot.length < 1300 && g++ < 24000) { const a = PR() * TAU, q = (RD - 14) * Math.sqrt(PR()), x = OX + q * Math.cos(a), y = OY + q * Math.sin(a), big = PR() < .16; if (Math.hypot(x, y) < (big ? 13 : 10)) continue; const r = big ? 7.2 : 3.9; if (prot.every(o => Math.hypot(o.x - x, o.y - y) > (o.r + r) * 1.02)) prot.push({ x, y, r, big, a: PR() * TAU }); } }
    const pb = blob(5, .13, 5.2, 2.2), tri = (() => { const g = new T.IcosahedronGeometry(1, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V(p.getX(i), p.getY(i), p.getZ(i)).normalize(), a = Math.atan2(v.y, v.x), xy = Math.hypot(v.x, v.y), k = 1 + .15 * xy * Math.cos(3 * (a - .35)) + .035 * Math.sin(v.x * 11) * Math.sin(v.y * 12 + v.z * 9); p.setXYZ(i, v.x * k, v.y * k, v.z); } return smoothN(g); })();
    const PM = std('#fff', .5, { clearcoat: .2, emissive: C('#8a8a50'), emissiveIntensity: .12 });
    inst(mem, pb, PM, prot.filter(o => o.big).map(o => ({ p: V(o.x, o.y, 1.6), q: new T.Quaternion().setFromAxisAngle(ZA, o.a), s: V(o.r * 1.12, o.r * .82, 4.4), c: C('#e9b44c').lerp(C('#e08a4a'), PR()) })));
    inst(mem, tri, PM, prot.filter(o => !o.big).map(o => ({ p: V(o.x, o.y, .6), q: new T.Quaternion().setFromAxisAngle(ZA, o.a), s: V(o.r, o.r, 3.5), c: C('#d9e08a').lerp(C('#a9cf5e'), PR()) })));
    // 磷脂：头是小球，尾是两根细链
    const hd = [], hd2 = [], tl = [], inTri = (x, y, k = 1) => { const a = Math.atan2(y - TC.y, x - TC.x); return Math.hypot(x - TC.x, y - TC.y) < TR * k * (1 + .15 * Math.cos(3 * (a - .35))) + .3; };
    for (let i = -36; i <= 36; i++) for (let j = -40; j <= 40; j++) { const gx = (i + (j & 1) / 2) * .82, gy = j * .71, jt = 1 - smooth(9, 21, Math.hypot(gx, gy)), x = gx + jt * rr2(-.12, .12), y = gy + jt * rr2(-.12, .12), r = Math.hypot(x, y);   // 越靠外越规整，边上和着色器画的膜对齐
      if (r > PATCH || inTri(x, y) || prot.some(o => Math.hypot(o.x - x, o.y - y) < o.r * .86)) continue; for (const sd of [1, -1]) { if (sd < 0 && r > 17) continue; (r < 11 + 3 * R() ? hd : hd2).push({ p: V(x, y, sd * (2.25 + jt * rr2(-.12, .12))), s: .43, c: C('#a4da5e').lerp(C(R() < .5 ? '#c2e890' : '#93cc64'), jt * R()) }); if (r < 11) for (const k of [-1, 1]) { const L = 1.75, tx = rr2(-.25, .25), ty = rr2(-.25, .25); tl.push({ p: V(x + k * .17 + tx / 2, y + ty / 2, sd * (2.0 - L / 2)), q: new T.Quaternion().setFromUnitVectors(YA, V(tx, ty, L).normalize()), s: V(.085, L, .085) }); } } }
    for (const [q, n] of [[hd, 3], [hd2, 1]]) inst(mem, new T.IcosahedronGeometry(1, n), std('#fff', .45, { clearcoat: .2, emissive: C('#4e9a22'), emissiveIntensity: .1 }), q, n > 1); inst(mem, new T.CylinderGeometry(1, 1, 1, 6), std('#e9dca6', .6), tl);
    // 目标三聚体：半透明外壳，里面看得见螺旋和叶绿素
    for (const [m, o] of [[film('#e4e79a', .02, .3, 2, T.BackSide), 3], [film('#d8e27e', .1, .8, 1.8), 6]]) { const s = add(mem, tri, m, false); s.position.set(TC.x, TC.y, .5); s.scale.set(TR, TR, 3.6); s.renderOrder = o; }

    // ═══ 叶绿素分子（纳米）：按卟啉环的标准几何摆原子，镁到氮 0.207 纳米 ═══
    const mol = level('mol', NM), CHL = (() => {
      const at = [], bd = [], put = (e, x, y, z = 0) => at.push([e, x, y, z]) - 1, link = (a, b) => bd.push([a, b]), rot = (k, x, y) => { const a = Math.PI / 4 - k * Math.PI / 2, c = Math.cos(a), s = Math.sin(a); return [c * x - s * y, s * x + c * y]; };
      const mg = put('Mg', 0, 0, .1), ring = [], meso = [];
      for (let k = 0; k < 4; k++) { const P = (e, x, y, z) => put(e, ...rot(k, x, y), z || 0); const N = P('N', 0, 2.07), a0 = P('C', -1.10, 2.90), a1 = P('C', 1.10, 2.90), b0 = P('C', -.68, 4.25), b1 = P('C', .68, 4.25); link(mg, N); link(N, a0); link(N, a1); link(a0, b0); link(a1, b1); link(b0, b1); ring.push({ a0, a1, b0, b1 }); meso.push(P('C', 2.42, 2.42)); }
      for (let k = 0; k < 4; k++) { link(ring[k].a1, meso[k]); link(meso[k], ring[(k + 1) % 4].a0); }
      const sub = (k, sd, e, par, d = 1.5, z = 0) => { const i = put(e, ...rot(k, sd * (.68 + .593 * d), 4.25 + .805 * d), z); link(par, i); return i; }, ext = (from, prev, e, d, turn, z = 0) => { const A0 = at[from], B0 = at[prev]; let x = A0[1] - B0[1], y = A0[2] - B0[2]; const l = Math.hypot(x, y) || 1, c = Math.cos(turn), s = Math.sin(turn); [x, y] = [(x * c - y * s) / l, (x * s + y * c) / l]; const i = put(e, A0[1] + x * d, A0[2] + y * d, A0[3] + z); link(from, i); return i; };
      sub(0, -1, 'C', ring[0].b0); const vi = sub(0, 1, 'C', ring[0].b1, 1.46); ext(vi, ring[0].b1, 'C', 1.33, -1.0);                  // A 环：甲基、乙烯基
      sub(1, -1, 'C', ring[1].b0); const et = sub(1, 1, 'C', ring[1].b1); ext(et, ring[1].b1, 'C', 1.2, .7, .9);                      // B 环：甲基、乙基
      sub(2, -1, 'C', ring[2].b0); const x1 = put('C', ...rot(2, 2.05, 4.87)), y1 = put('C', ...rot(2, 3.11, 3.75)); link(ring[2].b1, x1); link(x1, y1); link(y1, meso[2]); { const o = put('O', ...rot(2, 2.35, 6.05)); link(x1, o); } // C 环：甲基、并上的五元环和酮
      { const c = put('C', ...rot(2, 4.35, 3.95), .85); link(y1, c); const o1 = put('O', ...rot(2, 5.3, 4.5), .45), o2 = put('O', ...rot(2, 4.35, 3.45), 2.05); link(c, o1); link(c, o2); const m = put('C', ...rot(2, 5.45, 3.6), 2.9); link(o2, m); }   // 甲酯
      sub(3, 1, 'C', ring[3].b1, 1.52, -.45); const p1 = sub(3, -1, 'C', ring[3].b0, 1.52, .5);                                          // D 环：甲基、丙酸接叶绿醇长尾
      let [, tx, ty, tz] = at[p1], pv = p1; const u0 = rot(3, -.5, .86), chain = 23; for (let i = 0; i < chain; i++) { const w = i < 8 ? 0 : (i - 8) * .055, dx = u0[0] * Math.cos(w) + .35 * Math.sin(w), dy = u0[1] * Math.cos(w) + .2 * Math.sin(w), zz = -.55 - .5 * Math.sin(w), l = Math.hypot(dx, dy, zz), sg = i % 2 ? 1 : -1; tx += dx / l * 1.27 + sg * .42 * -u0[1]; ty += dy / l * 1.27 + sg * .42 * u0[0]; tz += zz / l * 1.27; const q = put(i === 2 ? 'O' : 'C', tx, ty, tz); link(pv, q); if (i === 1) { const o = put('O', tx - sg * u0[1] * 1.2, ty + sg * u0[0] * 1.2, tz + .3); link(q, o); } if ([6, 10, 14, 18].includes(i)) { const m = put('C', tx + sg * -u0[1] * 1.3, ty + sg * u0[0] * 1.3, tz + .75); link(q, m); } pv = q; }
      return { at, bd };
    })();
    const ECOL = { Mg: '#ffb21a', N: '#2f62e8', O: '#e2402c', C: '#3fae52' }, ERAD = { Mg: .068, N: .043, O: .042, C: .037 };
    const sph3 = new T.SphereGeometry(1, 40, 28), sph1 = new T.IcosahedronGeometry(1, 1), cy = new T.CylinderGeometry(1, 1, 1, 14), cy1 = new T.CylinderGeometry(1, 1, 1, 5), AM = std('#fff', .32, { clearcoat: .7, clearcoatRoughness: .26 });
    const EYE = V(Math.sin(.82) * Math.cos(-1.2), Math.sin(.82) * Math.sin(-1.2), Math.cos(.82));                                        // 最后镜头所在的方向：环面基本正对它
    const tilt = new T.Quaternion().setFromUnitVectors(ZA, EYE.clone().add(V(.14, .22, .05)).normalize()).multiply(new T.Quaternion().setFromAxisAngle(ZA, .75));
    const place = (list, hi) => { const a = [], b = []; for (const { p, q, dim } of list) { const W1 = CHL.at.map(([e, x, y, z]) => V(x, y, z).multiplyScalar(.1).applyQuaternion(q).add(p)); W1.forEach((v, i) => { const e = CHL.at[i][0]; a.push({ p: v, s: ERAD[e] * (hi ? 1 : 1.25), c: C(ECOL[e]).lerp(C('#9ccf6a'), dim) }); }); for (const [i, j] of CHL.bd) { const d = W1[j].clone().sub(W1[i]), l = d.length(); b.push({ p: W1[i].clone().addScaledVector(d, .5), q: new T.Quaternion().setFromUnitVectors(YA, d.normalize()), s: V(hi ? .0155 : .022, l, hi ? .0155 : .022), c: C(i === 0 ? '#e9d9a0' : '#2f8f45').lerp(C('#9ccf6a'), dim) }); } } inst(mol, hi ? sph3 : sph1, AM, a); inst(mol, hi ? cy : cy1, AM, b); };
    place([{ p: V(0, 0, 0), q: tilt, dim: 0 }], true);
    { const ls = [], G = mulberry32(5); side3.forEach(([cx, cy0], m) => { let n = 0, g = 0; while (n < (m ? 14 : 13) && g++ < 4000) { const a = G() * TAU, q = 1.5 * Math.sqrt(G()), p = V(TC.x + cx + q * Math.cos(a), TC.y + cy0 + q * Math.sin(a), (G() < .5 ? 1 : -1) * rr2(.7, 1.5)); const al = p.dot(EYE), off = p.clone().addScaledVector(EYE, -al).length(); if (al > -.9 && off < 1.45 + Math.max(0, al) * .5) continue; if (Math.hypot(p.x, p.y) < .9 && p.z > 0) continue; if (ls.some(o => o.p.distanceTo(p) < .92)) continue; const nrm = V(G() - .5, G() - .5, (G() - .5) * .5).normalize(); const q2 = new T.Quaternion().setFromUnitVectors(ZA, nrm).multiply(new T.Quaternion().setFromAxisAngle(ZA, G() * TAU)); if (CHL.at.some(([, x, y, z]) => { const v = V(x, y, z).multiplyScalar(.1).applyQuaternion(q2).add(p), e = v.dot(EYE); return e > -.55 && v.addScaledVector(EYE, -e).length() < 1.35 + Math.max(0, e) * .5; })) continue; ls.push({ p, q: q2, dim: .25 }); n++; } }); window.NCHL = ls.length + 1; place(ls, false); mol.userData.n = ls.length + 1; }
    { // 跨膜螺旋：每个单体 3 根
      const hm = std('#f6ecc8', .45, { clearcoat: .3 }); side3.forEach(([cx, cy0], m) => { for (let k = 0; k < 3; k++) { const a = k * TAU / 3 + m * 2.1 + 2.5, x = TC.x + cx + .85 * Math.cos(a), y = TC.y + cy0 + .85 * Math.sin(a), lean = .42; const mid = V(x, y, 0), al = mid.dot(EYE), off = mid.clone().addScaledVector(EYE, -al).length(); if (al > -.5 && off < 1.35) continue; const pts = []; for (let i = 0; i <= 90; i++) { const z = (i / 90 - .5) * 4.4, w = z / .54 * TAU; pts.push(V(x + z * lean * Math.cos(a + 1.2) + .23 * Math.cos(w), y + z * lean * Math.sin(a + 1.2) + .23 * Math.sin(w), z)); } add(mol, new T.TubeGeometry(new T.CatmullRomCurve3(pts), 180, .075, 7), hm); } }); }

    // 每一层什么时候画：画面短边（米）的范围。进入时小到看不见，离开时已经在镜头后面或雾里
    const SHOW = { twig: [4e-4, 1], leaf: [1.5e-5, 1], cell: [2.2e-7, 1e-3], plast: [9e-9, 1.2e-4], mem: [0, 1.4e-6], mol: [0, 7e-8] };
    // 背景色跟着尺度走（雾也用它）
    const GR = [[0, '#d6dfb0'], [2, '#cfdaa0'], [3.3, '#d3e09a'], [4, '#e6ecba'], [4.8, '#eff0cc'], [5.8, '#f1efd2'], [6.8, '#f3eed6'], [8, '#f6efdc']].map(([s, c]) => [s, C(c)]);
    const TH = [[0, 26], [1.5, 34], [2.4, 40], [3.1, 24], [3.6, 7], [4.0, 9], [4.7, 20], [5.6, 46], [6.5, 52], [7.2, 34], [7.7, 45], [8, 47]], PH = [[0, -78], [2, -96], [3.4, -112], [4.5, -96], [6, -70], [7.2, -58], [8, -68.7]], DOF = [[0, .2], [1.6, .28], [3, .16], [4, .3], [5, .22], [6.5, .26], [7.4, .3], [8, .17]];
    const track = (K, s) => keyAt(K, s, (x) => x * x * (3 - 2 * x)), d2 = Math.PI / 180;
    const g = { D, T, A, lv };
    g.view = (t) => {
      const s = zoomS(t), F = fieldAt(t), d = F * KD, k = 10 / d, c = D.camera;
      for (const n in lv) { const o = lv[n]; o.visible = F > SHOW[n][0] && F < SHOW[n][1]; if (o.visible) o.scale.setScalar(o.userData.u * k); }
      let i = 1; while (i < GR.length - 1 && s > GR[i][0]) i++; sc.background.copy(GR[i - 1][1]).lerp(GR[i][1], clamp((s - GR[i - 1][0]) / (GR[i][0] - GR[i - 1][0]))); sc.fog.color.copy(sc.background);
      const far = lerp(26, 60, smooth(1.5, .4, s)); sc.fog.near = lerp(12, 14, smooth(1.5, .4, s)); sc.fog.far = far; for (const m of [wall, wallB, env, envB]) m.uniforms.fr.value.set(sc.fog.near, far);
      const th = (track(TH, s) + 3 * Math.sin((t - 9) * .9) * smooth(8.9, 9.6, t)) * d2, ph = (track(PH, s) + 14 * (t - 9.4) * smooth(9, 9.8, t)) * d2;
      c.position.set(10 * Math.sin(th) * Math.cos(ph), 10 * Math.sin(th) * Math.sin(ph), 10 * Math.cos(th)); c.up.set(-Math.cos(th) * Math.cos(ph), -Math.cos(th) * Math.sin(ph), Math.sin(th)); c.lookAt(0, 0, 0);
      // 构图：横屏目标偏右，竖屏偏下；穿气孔、穿膜时回到正中
      const off = 1 - .75 * smooth(2.6, 3.3, s) * smooth(4.5, 3.9, s); c.setViewOffset(W, H, LAND ? -W * .13 * off : 0, LAND ? 0 : -H * .05 * off, W, H);
      const zf = SURF * UM * k * Math.cos(th); return { focus: lerp(10 - zf, 10, smooth(3.2, 3.7, s)), aperture: track(DOF, s) };
    };
    return g;
  },
  draw(ctx, t, s, f) {
    ctx.drawImage(s.A.frame(t, (tt) => s.view(tt)), 0, 0);
    const u = SHORT / 1080, INK = '#16281a', F = "'Noto Sans SC'", z = zoomS(t), field = fieldAt(t), X = LAND ? 96 * u : 70 * u, Y = LAND ? 180 * u : 250 * u, bg = '#' + s.D.scene.background.getHexString();
    const wash = (x0, y0, r, a) => { const g = ctx.createRadialGradient(x0, y0, 0, x0, y0, r); g.addColorStop(0, bg + 'f0'); g.addColorStop(.45, bg + 'a8'); g.addColorStop(1, bg + '00'); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.globalAlpha = 1; };
    wash(X + 180 * u, Y - 10 * u, 660 * u, .8); wash(X + 200 * u, H - (LAND ? 110 : 250) * u, 760 * u, .85);
    // 层名：跟着放大倍数走，不跟时间走
    const LV = [[-1, .95, '一片茶叶', '从这里开始，一路放大 1 亿倍'], [1.0, 2.2, '茸毛', '长在嫩叶的背面'], [2.25, 3.42, '气孔', '茶叶的气孔只长在背面'], [3.5, 4.1, '叶肉细胞', '绿色小粒是叶绿体'], [4.15, 4.85, '叶绿体', '直径约 5 微米'], [4.95, 6.2, '类囊体', '一片厚约 20 纳米，叠成一摞'], [6.3, 7.72, '叶绿素', '嵌在膜上的蛋白里，吸收光']];
    const head = (k, a, b, dy) => { if (k <= 0) return; ctx.save(); ctx.globalAlpha = k; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = INK; ctx.font = `900 ${(LAND ? 112 : 128) * u}px ${F}`; ctx.fillText(a, X, Y + dy); ctx.font = `700 ${42 * u}px ${F}`; ctx.fillText(b, X + 5 * u, Y + 76 * u); ctx.restore(); };
    for (const [a, b, n, d] of LV) head(smooth(a, a + .1, z) * (1 - smooth(b - .06, b, z)), n, d, 0);
    head(smooth(8.82, 9.1, t), '镁原子', '叶绿素的正中间 · 已放大 1 亿倍', (1 - eOutCubic(inv(8.82, 9.2, t))) * 24 * u);
    // 尺子：从左端量起，1 厘米、1 毫米……的刻度随放大一路向右滑走，更小的单位从左边长出来
    const px = SHORT / field, x0 = X, y0 = H - (LAND ? 96 : 230) * u, RL = 750 * u, UN = [[1e-2, '厘米'], [1e-3, '毫米'], [1e-6, '微米'], [1e-9, '纳米']];
    const name = (m) => { const q = UN.find(([v]) => m >= v * .999) || UN[3]; return m < .999e-9 ? '0.1 纳米' : `${Math.round(m / q[0])} ${q[1]}`; };
    ctx.save(); ctx.strokeStyle = ctx.fillStyle = INK; ctx.lineWidth = 7 * u; ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x0 + RL, y0); ctx.moveTo(x0 + 3.5 * u, y0 - 34 * u); ctx.lineTo(x0 + 3.5 * u, y0); ctx.stroke();
    for (let e = -11; e <= 0; e++) for (let k = 1; k < 10; k++) { const m = k * 10 ** e, x = m * px; if (x < 9 * u * (k > 1 ? 1.6 : 1) || x > RL) continue; const one = 10 ** e * px, edge = smooth(RL, RL - 40 * u, x), h = k === 1 ? 34 * smooth(20 * u, 90 * u, x) + 12 : (k === 5 ? 20 : 13) * smooth(12 * u, 50 * u, one); ctx.globalAlpha = edge * (k === 1 ? 1 : .75 * smooth(10 * u, 40 * u, one)); ctx.lineWidth = (k === 1 ? 7 : 3.5) * u; ctx.beginPath(); ctx.moveTo(x0 + x, y0); ctx.lineTo(x0 + x, y0 - h * u); ctx.stroke(); if (k === 1) { const al = smooth(50 * u, 88 * u, x) * edge * (m < .9e-9 ? 0 : 1); if (al > 0) { ctx.globalAlpha = al; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.font = `900 ${46 * u}px ${F}`; ctx.fillText(name(m), x0 + Math.max(x, 84 * u), y0 - 58 * u); } } }
    ctx.restore();
  }
});
