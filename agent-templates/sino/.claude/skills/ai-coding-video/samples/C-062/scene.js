// C-062 后室 / 找到的录像带：Three.js 搭一片按格子图排出来的黄墙迷宫，墙纸、潮湿地毯、矿棉吊顶和灯盘全部在着色器里按世界坐标算出来；每个点只受附近灯盘照亮，并沿格子图查一遍有没有墙挡着，所以拐角和断灯处真的会暗下去。画面按录像带的清晰度渲染，再用 GLSL 做亮度和色度分离、横向拉丝、磁头切换噪声。一把椅子，灯灭过一次之后离你近了。
// 风格提示词：用后室录像带风格：像 90 年代家用摄像机拍的录像带（横向干扰、色带偏移、右下角日期时间戳），发黄的壁纸、潮湿地毯、嵌入式荧光灯构成无尽空房间，手持镜头慢慢前行，恐惧来自“规则”和环境音而不是怪物。
// 题材：电影年代与屏幕科技 · 适合：悬疑、新怪谈
const OUT = [5.35, 6.75];    // 灯从远处一排排灭过来、再亮起的时刻；sound.py 用同样的时间
scene({
  id: 'C-062', name: '后室 / 找到的录像带', dur: 9, still: 3.6, libs: ['three'],
  fonts: ["400 34px 'JetBrains Mono'", "700 44px 'Noto Sans SC'"],
  init() {
    const RW = Math.round(W * .56), RH = Math.round(H * .56), D = three3d({ w: RW, h: RH, fov: LAND ? 58 : 78, far: 80 }), T = D.THREE, sc = D.scene, R = mulberry32(620);
    sc.background = new T.Color('#0a0804');
    // 格子图：一格 0.4 米，1 是墙
    const N = 160, CS = .4, CX = 80, CZ = 130, map = new Uint8Array(N * N), wall = (x0, z0, x1, z1) => { for (let i = Math.round(x0 / CS); i < Math.round(x1 / CS); i++) for (let k = Math.round(z0 / CS); k < Math.round(z1 / CS); k++) { const a = i + CX, b = k + CZ; if (a >= 0 && b >= 0 && a < N && b < N) map[a + b * N] = 1; } };
    const cellOf = (x, z) => [Math.floor(x / CS) + CX, Math.floor(z / CS) + CZ];
    for (let gx = -6; gx <= 6; gx++) for (let gz = -10; gz <= 1; gz++) { const x = gx * 4.8 - 2.4, z = gz * 4.8, r = R(); if (Math.abs(x) < 5 && z > -26 && z < 3) continue; if (r < .42) wall(x, z, x + .4, z + 4.8 - (R() < .5 ? 1.2 : 0)); if (r > .3 && r < .8) wall(x, z, x + 4.8 - (R() < .5 ? 1.6 : 0), z + .4); if (r > .8) wall(x, z, x + .8, z + .8); }
    // 主角这一段手工排：左侧长墙开两个门洞、右侧错开的隔断、远处的十字口
    wall(-2.8, -4, -2.4, 4); wall(-2.8, -9.2, -2.4, -5.6); wall(-6.8, -9.6, -2.4, -9.2); wall(2.4, -2.4, 2.8, 4); wall(2.4, -2.8, 5.6, -2.4); wall(1.2, -7.2, 1.6, -4.8); wall(1.2, -7.2, 6, -6.8); wall(3.2, -13.6, 3.6, -9.2); wall(3.2, -14, 8, -13.6); wall(-3.6, -16.4, -3.2, -12); wall(-8, -12.4, -3.2, -12); wall(-3.6, -20.4, -.8, -20); wall(1.2, -20.4, 3.6, -20); wall(1.2, -26, 1.6, -20.4); wall(-1.2, -26, -.8, -20.4); wall(-4.8, 3.6, 4.8, 4); wall(-6.8, -5.6, -6.4, -1);
    const mt = new T.DataTexture(new Uint8Array(map.map(v => v * 255)), N, N, T.RedFormat); mt.minFilter = mt.magFilter = T.NearestFilter; mt.needsUpdate = true;
    const U = { MAP: { value: mt }, uT: { value: 0 }, uWave: { value: 99 }, uKind: { value: 0 }, uCh: { value: new T.Vector2() } };
    const mat = kind => new T.ShaderMaterial({ uniforms: { ...U, uKind: { value: kind } },
      vertexShader: 'varying vec3 P, Nn; void main() { vec4 w = modelMatrix * vec4(position, 1.); P = w.xyz; Nn = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * w; }',
      fragmentShader: `precision highp float; varying vec3 P, Nn; uniform sampler2D MAP; uniform float uT, uWave; uniform int uKind; uniform vec2 uCh;
        float h(vec2 p) { vec3 q = fract(p.xyx * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
        float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1., 0.)), f.x), mix(h(i + vec2(0., 1.)), h(i + vec2(1., 1.)), f.x), f.y); }
        float fb(vec2 p) { return n(p) * .5 + n(p * 2.1 + 3.) * .27 + n(p * 4.3 + 7.) * .15 + n(p * 9. + 1.) * .08; }
        float solid(vec2 p) { return texture2D(MAP, (floor(p / .4) + vec2(80., 130.) + .5) / 160.).r; }
        float on(vec2 c) { float r = h(c + 17.), v = r < .2 ? .02 : 1.; vec2 p = c * 2.4 + 1.2; float d = -p.y; v *= smoothstep(uWave, uWave - .6, d); if (r > .2 && r < .32) v *= step(.35, h(vec2(floor(uT * 13.), c.x + c.y))) * .85 + .1; return v * (.94 + .06 * sin(uT * 50. + r * 40.)); }
        void main() { vec3 N = normalize(Nn), al; float gl = 0.; vec2 q = P.xz;
          if (uKind == 0) { vec2 w = vec2(abs(N.x) > .5 ? P.z : P.x, P.y); float st = smoothstep(.42, .5, abs(fract(w.x / .16) - .5)), ch = abs(fract(w.x / .16) - .5) * .16, ar = smoothstep(.012, .006, abs(fract((w.y + ch * .9) / .13) - .5) * .13) * step(.02, ch) * step(ch, .055);
            al = mix(vec3(.80, .66, .27), vec3(.70, .55, .19), st * .55); al = mix(al, vec3(.60, .45, .14), ar * .6); float g = fb(w * vec2(1.1, .8) + 5.); al *= .74 + .5 * g; float dr = smoothstep(.55, .8, fb(vec2(w.x * 2.6, w.y * .22) + 9.)) * smoothstep(.6, 2.6, w.y); al = mix(al, vec3(.36, .24, .08), dr * .6); al = mix(al, vec3(.30, .21, .08), smoothstep(.55, .0, w.y + g * .3 - .1) * .7); al *= 1. - .35 * smoothstep(.006, .0, abs(fract(w.x / 1.06) - .5) * 1.06 - .001);
            if (P.y < .11) { al = vec3(.62, .53, .30) * (.7 + .5 * g); al *= P.y > .1 ? .5 : 1.; } }
          else if (uKind == 1) { float f = n(q * 95.) * .5 + n(q * 210.) * .5, d = smoothstep(.5, .66, fb(q * .55 + 2.)); al = vec3(.50, .40, .17) * (.55 + .8 * f) * (.8 + .4 * fb(q * 1.8)); al = mix(al, al * vec3(.42, .40, .36), d); gl = d; al *= 1. - .62 * smoothstep(.42, .12, length(q - uCh)); }
          else if (uKind == 2) { vec2 c = fract(q / .6), b = min(c, 1. - c); float gr = smoothstep(.030, .022, min(b.x, b.y)); vec2 id = floor(q / .6); al = vec3(.72, .66, .46) * (.85 + .2 * h(id)) * (1. - .5 * step(.62, n(q * 70.)) * .5); al = mix(al, vec3(.42, .29, .1), smoothstep(.6, .8, fb(q * 1.3 + id * .03)) * .75); al = mix(al, vec3(.82, .78, .62), gr);
            vec2 pc = floor(q / 2.4), pp = (q - (pc * 2.4 + 1.2)); vec2 pa = abs(pp - vec2(0., 0.)); if (pa.x < .59 && pa.y < .29) { float o = on(pc); float cell = smoothstep(.0, .12, abs(fract(pp.x / .1) - .5)) * smoothstep(.0, .12, abs(fract(pp.y / .1) - .5)); vec3 e = mix(vec3(.05, .045, .03) * step(0., uWave) + .012, vec3(4.6, 4.2, 2.7) * (.75 + .25 * cell) * (.7 + .5 * smoothstep(.28, .1, abs(abs(pp.y) - .13))), clamp(o, 0., 1.)); gl_FragColor = vec4(e, 1.); return; } }
          else { al = vec3(.34, .19, .09) * (.7 + .5 * n(P.xy * 30.)); }
          vec3 L = vec3(0.); float amb = 0.; vec2 c0 = floor(q / 2.4);
          for (int j = -2; j <= 2; j++) for (int i = -2; i <= 2; i++) { vec2 c = c0 + vec2(float(i), float(j)); float o = on(c); if (o < .01) continue; o *= 1. - smoothstep(3.4, 4.8, max(abs(c.x * 2.4 + 1.2 - q.x), abs(c.y * 2.4 + 1.2 - q.y))); vec3 lp = vec3(c.x * 2.4 + 1.2, 2.7, c.y * 2.4 + 1.2), l = lp - P; float d2 = dot(l, l), vis = 1.; vec2 s0 = q + N.xz * .06, dv = lp.xz - s0; float jt = h(gl_FragCoord.xy + float(i * 7 + j)) ;
            for (int k = 0; k < 7; k++) { if (solid(s0 + dv * (float(k) + jt) / 7.) > .5) { vis = 0.; break; } }
            l = normalize(l); float nl = N.y < -.5 ? 0. : max(dot(N, l) * .85 + .15, 0.); L += vis * o * nl * (l.y * .8 + .2) / (d2 * .55 + .5) * 1.25; amb += o * (vis * .8 + .2) / (d2 + 2.2);
            if (gl > 0.) { vec3 V = normalize(cameraPosition - P), H2 = normalize(V + l); L += vis * o * gl * pow(max(dot(vec3(0., 1., 0.), H2), 0.), 60.) * 1.6; } }
          vec3 lc = vec3(1., .93, .66); vec3 col = al * (L * lc + amb * vec3(.95, .74, .34) * (N.y < -.5 ? 1.15 : .5) + .004); float dist = length(cameraPosition - P); col = mix(col, vec3(.16, .125, .04) * clamp(amb, 0., 1.), 1. - exp(-dist * .028)); gl_FragColor = vec4(col, 1.); }` });
    // 把格子图合并成长条盒子
    const wm = mat(0), done = new Uint8Array(N * N); for (let z = 0; z < N; z++) for (let x = 0; x < N; x++) { if (!map[x + z * N] || done[x + z * N]) continue; let w = 1, d = 1; while (x + w < N && map[x + w + z * N] && !done[x + w + z * N]) w++; for (; z + d < N; d++) { let ok = 1; for (let i = 0; i < w; i++) if (!map[x + i + (z + d) * N]) ok = 0; if (!ok) break; } for (let i = 0; i < w; i++) for (let k = 0; k < d; k++) done[x + i + (z + k) * N] = 1; const m = new T.Mesh(new T.BoxGeometry(w * CS, 2.7, d * CS), wm); m.position.set((x + w / 2 - CX) * CS, 1.35, (z + d / 2 - CZ) * CS); sc.add(m); }
    const plane = (y, r, k) => { const m = new T.Mesh(new T.PlaneGeometry(64, 64).rotateX(r), mat(k)); m.position.set(0, y, -20); sc.add(m); }; plane(0, -Math.PI / 2, 1); plane(2.7, Math.PI / 2, 2);
    // 椅子
    const chair = new T.Group(), cm = mat(3), bx = (w, h, d, x, y, z) => { const m = new T.Mesh(rboxGeo(w, h, d, .012, 2), cm); m.position.set(x, y, z); chair.add(m); }; bx(.44, .045, .42, 0, .46, 0); for (const a of [-1, 1]) { bx(.045, .46, .045, a * .19, .23, .18); bx(.045, 1.0, .045, a * .19, .5, -.18); bx(.03, .03, .36, a * .19, .2, 0); } for (const y of [.62, .76, .93]) bx(.36, y > .9 ? .1 : .05, .025, 0, y, -.18); sc.add(chair);
    glInit('vhs', RW, RH); glProgram('vhs', `
uniform sampler2D SRC; uniform float GLITCH;
float h(vec2 p) { vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec3 yiq(vec3 c) { return vec3(dot(c, vec3(.299, .587, .114)), dot(c, vec3(.596, -.274, -.322)), dot(c, vec3(.211, -.523, .312))); }
void main() { vec2 uv = gl_FragCoord.xy / R; uv.y = 1. - uv.y; float ln = floor(uv.y * 480.), fr = floor(T * 30.);
  float jit = (h(vec2(ln, fr)) - .5) * .0011, wob = sin(uv.y * 9. + T * 2.) * .0007, by = fract(uv.y * .9 + T * .17), band = smoothstep(.05, .0, abs(by - .5)) * .5 + GLITCH;
  jit += (h(vec2(floor(uv.y * 160.), fr)) - .5) * .022 * band * step(.55, h(vec2(floor(uv.y * 60.), fr + 3.))); float hs = smoothstep(.972, .99, uv.y); jit += hs * (.03 + .05 * (h(vec2(ln, fr + 9.)) - .5));
  uv.x += jit + wob; float px = 1. / R.x; vec3 y = vec3(0.); vec2 ch = vec2(0.); float w = 0., cw = 0.;
  for (int i = -2; i <= 2; i++) { float k = exp(-float(i * i) * .55); y += texture(SRC, uv + vec2(float(i) * px * .9, 0.)).rgb * k; w += k; } for (int i = -7; i <= 7; i++) { float k = exp(-float(i * i) * .035); ch += yiq(texture(SRC, uv + vec2(float(i) * px * 1.6 + .0045 + band * .006, .002)).rgb).yz * k; cw += k; }
  float Y = yiq(y / w).x, Yr = yiq(texture(SRC, uv + vec2(px * 3., 0.)).rgb).x; Y += (Y - Yr) * .32; ch = ch / cw * 1.12;
  Y += (h(gl_FragCoord.xy + fr * 13.) - .5) * (.055 + band * .22) + (h(vec2(floor(gl_FragCoord.x / 9.), ln + fr * 7.)) - .5) * .04; float dp = step(.9988, h(vec2(floor(uv.x * 22.), ln + fr * 31.))); Y = mix(Y, .85, dp * .8); Y += hs * (h(vec2(floor(gl_FragCoord.x / 4.), ln + fr)) - .4) * .6;
  vec3 c = vec3(Y + .956 * ch.x + .621 * ch.y, Y - .272 * ch.x - .647 * ch.y, Y - 1.106 * ch.x + 1.703 * ch.y); c *= .93 + .07 * sin(uv.y * R.y * 3.14159); c = c * .95 + vec3(.028, .024, .012); float r = distance(uv, vec2(.5)); c *= 1. - smoothstep(.4, .82, r) * .5; O = vec4(clamp(c, 0., 1.), 1.); }`);
    return { D, T, U, chair, RW, RH, PP: post3d(D, { ao: .7, aoR: .35, aoFar: 24, bloom: .55, thr: 1.2, exposure: .9, vig: 0, contrast: 1.06, samples: 2 }) };
  },
  draw(ctx, t, s, f) {
    const { D, U, PP, RW, RH } = s, u = SHORT / 1080; U.uT.value = t;
    // 灯从远处一排排灭过来
    U.uWave.value = t < OUT[0] - .9 ? 99 : t < OUT[1] ? lerp(30, -6, eInCubic(clamp((t - OUT[0] + .9) / .95)) * .5 + clamp((t - OUT[0] + .9) / .95) * .5) : (t < OUT[1] + .12 || t > OUT[1] + .2 && t < OUT[1] + .27 ? -6 : 99); if (t > OUT[1] + .12 && t < OUT[1] + .2) U.uWave.value = 99;
    const moved = t > OUT[0] + .4; s.chair.position.set(moved ? .15 : -.9, 0, moved ? -10.1 : -14.6); U.uCh.value.set(s.chair.position.x, s.chair.position.z); s.chair.rotation.y = moved ? .06 : 2.2;
    // 手持前行：到灯灭时停住
    const w = keyAt([[0, { x: -.7, z: 1.5, y: .1 }], [2.4, { x: .1, z: -2.9, y: -.18 }], [4.2, { x: -.35, z: -6.1, y: .06 }], [5.0, { x: -.3, z: -6.8, y: .04 }], [6.8, { x: -.25, z: -6.85, y: -.1 }], [9, { x: -.2, z: -6.3, y: -.14 }]], t), mv = 1 - smooth(4.4, 5, t) * .85, st = t * 5.4;
    D.camera.position.set(w.x + (noise1(t * 1.2) - .5) * .18 + Math.sin(st / 2) * .03 * mv, 1.52 + Math.abs(Math.sin(st / 2)) * .05 * mv + (noise1(t * 1.9 + 11) - .5) * .06, w.z);
    const sh = .014 + .02 * smooth(6.8, 7.1, t); D.camera.rotation.order = 'YXZ'; D.camera.rotation.set(-.05 + (noise1(t * 1.6 + 3) - .5) * .09 + (noise1(t * 7 + 1) - .5) * sh, w.y + (noise1(t * 1.1 + 7) - .5) * .14 + (noise1(t * 8 + 5) - .5) * sh, (noise1(t * .9 + 5) - .5) * .06);
    const dark = U.uWave.value < 0 ? 1 : 0; PP.render({ exposure: .92 + .12 * noise1(t * .8) + dark * .5 });
    glDraw(ctx, 'vhs', t, RW, RH, 0, 0, W, H, { SRC: D.canvas, GLITCH: clamp(smooth(OUT[0] - .1, OUT[0] + .1, t) * (1 - smooth(OUT[0] + .3, OUT[0] + .6, t)) + smooth(OUT[1] - .15, OUT[1], t) * (1 - smooth(OUT[1] + .3, OUT[1] + .55, t))) });
    // 机内字幕：时间戳照旧走，灯灭后跳了一格
    const px = LAND ? 60 : 56, sec = 14 + t + (moved ? 41 : 0), txt = (str, x, y, al, size, font, c) => { ctx.font = `${font === 'c' ? 700 : 400} ${Math.round(size * u)}px ${font === 'c' ? "'Noto Sans SC'" : "'JetBrains Mono'"}`; ctx.textAlign = al; ctx.textBaseline = 'alphabetic'; ctx.fillStyle = 'rgba(0,0,0,.55)'; ctx.fillText(str, x + 3 * u, y + 3 * u); ctx.fillStyle = 'rgba(200,60,40,.35)'; ctx.fillText(str, x - 3 * u, y); ctx.fillStyle = c; ctx.fillText(str, x, y); };
    const c = 'rgba(242,240,222,.9)'; txt('AUG 12 1996', W - px * u, H - (LAND ? 108 : 150) * u, 'right', 38, 'm', c); txt(`AM 2:4${7 + Math.floor(sec / 60)}:${String(Math.floor(sec % 60)).padStart(2, '0')}`, W - px * u, H - (LAND ? 58 : 98) * u, 'right', 38, 'm', c); txt((Math.floor(t * 2) % 2 ? '  ' : '● ') + 'REC', px * u, (LAND ? 88 : 130) * u, 'left', 38, 'm', c); txt('SP', W - px * u, (LAND ? 88 : 130) * u, 'right', 38, 'm', c);
    [['规则一：灯还在响，就继续走。', .5, 2.3], ['规则二：记住椅子的位置。', 2.9, 4.7], ['规则三：它动过，别回头。', 7.2, 9.5]].forEach(([str, a, b]) => { const k = smooth(a, a + .12, t) * (1 - smooth(b - .1, b, t)); if (k <= 0) return; ctx.globalAlpha = k; txt(str, LAND ? px * u : W / 2, H - (LAND ? 62 : 420) * u, LAND ? 'left' : 'center', LAND ? 50 : 58, 'c', '#F5F0D8'); ctx.globalAlpha = 1; });
    grain(ctx, f, .08);
  }
});
