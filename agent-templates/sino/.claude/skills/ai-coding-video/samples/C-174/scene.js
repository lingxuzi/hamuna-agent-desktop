// C-174 雨窗：玻璃上几百颗水珠先用固定步长模拟一遍（长大、滑落、吞并、留下水痕），每帧取那一刻的位置；WebGL2 把水珠叠成厚度场，算出法线，去折射窗外同一条街的清晰倒影。窗外是按透视摆好的路灯、车灯、楼窗，失焦画成光斑。三个镜头：窗外的雨街、贴近看一颗大水珠一路吞并、退回屋里的窗台。
// 题材：3D 与实时图形 · 适合：深夜电台、学习陪伴背景
const V174 = `#version 300 es
precision highp float; layout(location=0) in vec4 a; layout(location=1) in vec4 b; uniform vec2 uR; uniform vec3 uV; out vec2 q; flat out vec4 A; flat out vec4 B;
void main(){ vec2 c=vec2(gl_VertexID%2,gl_VertexID/2)*2.-1.; q=c*1.65; A=a; B=b; vec2 e=q*a.z*vec2(1.,b.x); vec2 p=((a.xy+e)-uV.xy)*uV.z+.5*uR; gl_Position=vec4(p/uR*2.-1.,0.,1.); gl_Position.y*=-1.; }`,
D174 = `#version 300 es
precision highp float; in vec2 q; flat in vec4 A; flat in vec4 B; out vec4 O;
void main(){ vec2 p=q; float an=atan(p.y,p.x); float w=B.y; p*=1.+(.09*sin(an*2.+w*40.)+.06*sin(an*3.+w*91.)+.03*sin(an*5.+w*17.))*B.z;   // 停着的水珠边缘不圆
  float up=clamp(-p.y,0.,2.); p.x*=1.+up*.55*(B.x-1.);                                                    // 滑动的水珠上尖下圆
  float d2=dot(p,p)/2.4; if(d2>1.) discard; float f=(1.-d2)*(1.-d2); O=vec4(f,f*A.z,f*p.x,f*p.y); }`,
T174 = `#version 300 es
precision highp float; in vec2 q; flat in vec4 A; flat in vec4 B; out vec4 O; void main(){ float d=length(q); if(d>1.) discard; O=vec4(smoothstep(1.,.55,d)*A.w); }`,
Q174 = `#version 300 es
void main(){ vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.; gl_Position=vec4(p,0.,1.); }`,
F174 = `#version 300 es
precision highp float; uniform sampler2D uH,uT,uB,uC; uniform vec2 uR; uniform vec3 uV; uniform float uFog,uK; uniform vec3 uLamp; out vec4 O;
float h1(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float vn(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f); return mix(mix(h1(i),h1(i+vec2(1.,0.)),f.x),mix(h1(i+vec2(0.,1.)),h1(i+vec2(1.,1.)),f.x),f.y); }
const float TH=.34;
float ht(vec4 h){ return max(h.x-TH,0.)*h.y/max(h.x,1e-4); }
void main(){
  vec2 fc=vec2(gl_FragCoord.x,uR.y-gl_FragCoord.y), uv=fc/uR; ivec2 P=ivec2(gl_FragCoord.xy); vec2 px=(fc-.5*uR)/uV.z+uV.xy;
  vec4 h=texelFetch(uH,P,0); float cl=clamp(texelFetch(uT,P,0).r,0.,1.);
  // 底：失焦的街，凝结的水汽把它再糊一层、提亮一点
  vec3 bg=texture(uB,vec2(uv.x,1.-uv.y)).rgb, soft=textureLod(uB,vec2(uv.x,1.-uv.y),5.).rgb;
  float n=vn(px*.006)*.6+vn(px*.021)*.4, fog=uFog*(.45+.8*n)*(1.-cl), mic=h1(floor(px/2.2*uK));
  vec3 c=mix(bg,soft*1.1+vec3(.040,.050,.068),clamp(fog,0.,.85)); c*=1.+fog*(mic-.5)*.22;
  float m=smoothstep(TH-.03,TH+.05,h.x);
  // 水珠投在玻璃上的一点暗边
  float hs=texelFetch(uH,clamp(P+ivec2(0,int(5.*uV.z)),ivec2(0),ivec2(uR)-1),0).x; c*=1.-.30*smoothstep(TH-.2,TH+.1,hs)*(1.-m);
  if(m>0.){
    float r=h.y/max(h.x,1e-4); vec2 d=h.zw/max(h.x,1e-4);                            // 水珠自己的坐标：中心 0，边 1 左右
    float e=clamp((h.x-TH)/(1.-TH),0.,1.), rr=sqrt(1.-e*.999); vec2 dir=normalize(d+1e-5);
    vec3 N=normalize(vec3(dir*rr*1.02,sqrt(max(1.-rr*rr,.02))+.12));
    vec2 look=vec2(.5,.5)+vec2(N.x,N.y)*vec2(-.46,-.46)*(.52+.62*rr*rr);                // 倒立的整条街
    look+=(px/900.-floor(px/900.)-.5)*.0;
    vec3 re=textureLod(uC,vec2(look.x,1.-look.y),clamp(3.2-log2(max(r*uV.z,1.))*.62,0.,3.5)).rgb*1.75+soft*.30;
    float edge=smoothstep(.80,1.,rr); re*=1.-.72*edge; re+=soft*.5*pow(rr,6.)*max(N.y,0.);
    vec3 L=normalize(uLamp); float sp=pow(max(dot(N,normalize(L+vec3(0.,0.,1.))),0.),220.); re+=vec3(1.,.93,.82)*sp*.9*smoothstep(3.,9.,r*uV.z);
    c=mix(c,re,m); }
  O=vec4(c,1.); }`;
const mixHex = (a, b, t) => "rgb(" + [1, 3, 5].map(i => lerp(parseInt(a.slice(i, i + 2), 16), parseInt(b.slice(i, i + 2), 16), t) | 0) + ")";
const LG = [];                                                                             // 窗外的灯：{x,y,z,c,s,...}
scene({
  id: 'C-174', name: '雨窗', dur: 9.4, still: 4.9,
  init() {
    const s = {}, k = SHORT / 1080, pw = W / k, ph = H / k; s.k = k;
    // —— 窗外：一条往远处去的街，米为单位，相机在三楼
    const R = mulberry32(174), warm = ['255,176,92', '255,196,128', '255,214,160', '255,158,70'], cool = ['120,200,255', '150,220,255', '255,110,150', '110,255,220'];
    s.blds = []; for (const sd of [-1, 1]) for (let z = 16, i = 0; z < 210; i++) { const d = 14 + R() * 12, hh = 16 + R() * 30 + z * .05, x = sd * (12.5 + R() * 2.5); s.blds.push({ sd, x, z0: z, z1: z + d, h: hh, c: .5 + R() * .5 });
      for (let y = 3.6; y < hh - 2; y += 3.3) for (let q = z + 1.6; q < z + d - 1; q += 2.9) if (R() < .30) LG.push({ x, y, z: q, w: 1.3, c: R() < .84 ? warm[R() * 4 | 0] : cool[0], a: .16 + R() * .34, k: 'win' });
      if (R() < .8) LG.push({ x: x - sd * .6, y: 4.6 + R() * 4, z: z + d * .5, w: 2.4, c: cool[1 + (R() * 3 | 0)], a: .75, k: 'sign' }); z += d + 1.5; }
    for (let z = 14; z < 200; z += 15) for (const sd of [-1, 1]) LG.push({ x: sd * 7.6, y: 8.2, z: z + (sd > 0 ? 6 : 0), w: 1.6, c: '255,170,84', a: 1, k: 'lamp' });
    for (let i = 0; i < 26; i++) LG.push({ k: 'car', dir: i % 2 ? 1 : -1, z0: i * 17 + R() * 9, v: 7 + R() * 3, w: 1, a: 1 });
    LG.push({ k: 'sig', x: -6.6, y: 5.2, z: 31, w: 1.5, a: 1.1 }, { k: 'sig', x: 6.9, y: 5.4, z: 58, w: 1.5, a: 1.1 });
    s.city = (g, w, h, t, blur) => {                                                       // blur：光斑半径（占高度的比例），0 = 清晰
      const f = blur ? (LAND ? h * 1.0 : h * .62) : h * .72, cx = w * (blur ? (LAND ? .56 : .5) : .5), cy = h * (blur ? .5 : .52), camY = 7.5, P = (x, y, z) => [cx + x / z * f, cy - (y - camY) / z * f];
      g.globalCompositeOperation = 'source-over'; let gr = g.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, blur ? '#0a1222' : '#131f3a'); gr.addColorStop(.42, blur ? '#1a2740' : '#33456a'); gr.addColorStop(.54, blur ? '#2b2b38' : '#5a5160'); gr.addColorStop(.6, '#151a24'); gr.addColorStop(1, '#0b0f17'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      if (blur) g.filter = `blur(${h * .012}px)`;
      for (const b of [...s.blds].reverse()) { const p = [P(b.x, 0, b.z0), P(b.x, b.h, b.z0), P(b.x, b.h, b.z1), P(b.x, 0, b.z1)], fz = clamp(b.z0 / 190), m = lerp(12, 52, fz) * b.c; g.fillStyle = `rgb(${m * .8 | 0},${m | 0},${m * 1.45 | 0})`; g.beginPath(); p.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](...q)); const far = b.sd * w * 1.2; g.closePath(); g.fill(); g.fillStyle = `rgb(${m * .55 | 0},${m * .7 | 0},${m * 1.05 | 0})`; g.beginPath(); g.moveTo(...p[0]); g.lineTo(...p[1]); g.lineTo(cx + far, p[1][1]); g.lineTo(cx + far, p[0][1]); g.fill(); }
      g.filter = 'none'; g.globalCompositeOperation = 'lighter';
      const dot = (x, y, r, c, a) => { if (x < -r || x > w + r || y < -r || y > h + r) return; g.fillStyle = `rgba(${c},${a})`; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); if (blur) { g.lineWidth = Math.max(1, r * .07); g.strokeStyle = `rgba(${c},${a * .55})`; g.beginPath(); g.arc(x, y, r * .96, 0, TAU); g.stroke(); } };
      const lit = (x, y, z, wd, c, a, wet) => { const [u, v] = P(x, y, z), sz = wd / z * f * .5, r = blur ? blur * h * (.55 + .5 * Math.min(1, 26 / z)) + sz * .3 : Math.max(sz, h * .0035); dot(u, v, r, c, blur ? a * .46 * Math.min(1, (28 / z) ** 1.25) : Math.min(1, a * 1.25)); if (!blur && a > .7) { const q = g.createRadialGradient(u, v, 0, u, v, r * 5); q.addColorStop(0, `rgba(${c},.5)`); q.addColorStop(1, `rgba(${c},0)`); g.fillStyle = q; g.fillRect(u - r * 5, v - r * 5, r * 10, r * 10); }
        if (wet) { const [, v2] = P(x, -y * .55, z); g.fillStyle = `rgba(${c},${a * (blur ? .13 * Math.min(1, (30 / z) ** 1.2) : .22)})`; g.beginPath(); g.ellipse(u, v2, r * .8, r * (blur ? 2.1 : 5), 0, 0, TAU); g.fill(); } };
      for (const l of LG) {
        if (l.k === 'car') { const z = 9 + ((l.z0 + l.dir * l.v * t) % 221 + 221) % 221, x = l.dir * 3.1, fd = smooth(9, 14, z) * (1 - smooth(200, 230, z)); for (const o of [-.75, .75]) lit(x + o, .8, z, .7, l.dir > 0 ? '255,44,30' : '255,240,214', fd * (l.dir > 0 ? .9 : 1.05), 1); }
        else if (l.k === 'sig') lit(l.x, l.y, l.z, l.w, t < 4.3 ? '255,50,36' : '60,255,170', l.a, 1);
        else lit(l.x, l.y, l.z, l.w, l.c, l.a * (l.k === 'sign' ? .85 + .15 * Math.sin(t * 5 + l.z) : 1), l.k !== 'win');
      }
      g.globalCompositeOperation = 'source-over'; };
    // —— 水珠：固定步长 1/60 秒，从开拍前 4 秒推到镜头结束，每 1/60 秒存一份
    s.sim = o => {
      const r = mulberry32(o.seed), D = [], tr = [], fr = [], cell = o.big * 2.2, w = pw, h = ph, dt = 1 / 60, nPre = 240, N = nPre + Math.ceil(o.dur * 60) + 2;
      const add = (x, y, q, x0) => { const d = { x, y, r: q, v: 0, sd: r(), st: 1, wob: 9, run: 0, ph: r() * 99, age: x0 ?? 9, tr: 0, px: x, py: y }; D.push(d); return d; };
      const far = (x, y, q) => D.every(d => (d.x - x) ** 2 + (d.y - y) ** 2 > ((d.r + q) * 1.12) ** 2);
      for (let i = 0; i < o.n * 4 && D.length < o.n; i++) { const q = lerp(o.min, o.max, Math.pow(r(), o.pw || 2.3)), x = r() * w, y = r() * h; if (far(x, y, q)) add(x, y, q); }
      for (const z of o.run) z.d = null;
      for (let f = 0; f < N; f++) { const T = (f - nPre) * dt;
        for (const z of o.run) if (!z.done && T >= z.t) { z.done = 1; for (const d of D) if (Math.hypot(d.x - z.x * w, d.y - z.y * h) < d.r + z.r) d.dead = 1; const d = add(z.x * w, z.y * h, z.r, T < -3.9 ? 9 : 0); d.run = 1; d.hold = z.hold || 0; d.hero = z.hold > 1; }
        if (r() < o.rain) { const x = r() * w, y = r() * h, q = lerp(o.min, o.max * .45, r() ** 2); if (far(x, y, q)) add(x, y, q, 0); }
        const run = D.filter(d => d.run && !d.dead);
        for (const d of run) {
          if (d.hold > 0) { d.hold -= dt; d.r += d.r * .10 * dt; d.st += (1.12 - d.st) * .05; continue; }
          const n = Math.max(vnoise(T * 1.5 + d.ph, d.ph), d.hero ? .52 : 0), tgt = o.g * Math.pow(d.r / o.big, 1.2) * (n < .36 ? .06 : (n - .36) * 2.6 + .25); d.v += (tgt - d.v) * (tgt > d.v ? .07 : .16);
          let near = null, nd = 1e9; for (const e of D) if (!e.run && !e.dead && e.y > d.y) { const q = Math.hypot(e.x - d.x, (e.y - d.y) * .8); if (q < nd && Math.abs(e.x - d.x) < d.r * 2.6) { nd = q; near = e; } }
          const vx = near && nd < d.r * 5 ? clamp((near.x - d.x) / Math.max(near.y - d.y, d.r) * .8, -.7, .7) : (vnoise(d.y * .02 + d.ph, 3) - .5) * .8;
          d.vx = lerp(d.vx || 0, vx, .12); d.x += d.vx * d.v * dt; d.y += d.v * dt; d.st += (1.04 + Math.min(.55, d.v / o.g * .42) - d.st) * .12;
          const go = Math.hypot(d.x - d.px, d.y - d.py); d.tr += go;
          if (go > d.r * .25) { tr.push([d.px, d.py - d.r * .2, d.r * .78, T]); d.px = d.x; d.py = d.y; }
          if (d.tr > d.r * (1.5 + d.sd * 1.4 + r())) { d.tr = 0; const q = d.r * (.13 + r() * .17); const e = add(d.x + (r() - .5) * d.r * .7, d.y - d.r * d.st * 1.22, q); e.age = .2; d.r = Math.cbrt(d.r ** 3 - q ** 3 * 1.4); }
          for (const e of D) if (e !== d && !e.dead && (e.x - d.x) ** 2 + (e.y - d.y) ** 2 < ((e.r + d.r) * .93) ** 2 && (e.y > d.y - d.r * .7)) { e.dead = 1; const a = d.r ** 3, b = e.r ** 3; if (e.r > d.r * .3) { d.wob = 0; d.wa = Math.min(.24, e.r / d.r * .3); } d.x = (d.x * a + e.x * b) / (a + b); d.r = Math.min(Math.cbrt(a + b), o.big * 1.32); }
        }
        for (const d of D) { d.age += dt; d.wob += dt; }
        for (let i = D.length; i--;) if (D[i].dead || D[i].y > h + D[i].r * 4) D.splice(i, 1);
        if (f >= nPre) { const a = new Float32Array(D.length * 8); D.forEach((d, i) => { const w = d.wa ? d.wa * Math.exp(-d.wob * 5) * Math.cos(d.wob * 26) : 0, gr = eOutBack(clamp(d.age / .16)); a.set([d.x, d.y, d.r * gr * (1 + w * .35), 1, d.st * (1 - w), d.sd, d.run ? .35 : 1, 0], i * 8); }); fr.push(a); }
      } return { fr, tr }; };
    const L = LAND;
    s.S = [
      s.sim({ seed: 11, dur: 3.3, n: L ? 1300 : 1300, min: 2.6, max: 20, big: 23, g: 520, rain: .5, run: [[.22, .02, -3.95, 21], [.62, .1, -2.8, 20], [.41, .03, -.9, 22], [.8, .06, -.2, 24], [.12, .12, .3, 21], [.55, .16, .55, 24], [.31, .3, 1.1, 21], [.71, .34, 1.4, 22], [.9, .2, 1.9, 21], [.47, .05, 1.8, 24]].map(([x, y, t, r]) => ({ x, y, t, r })) }),
      s.sim({ seed: 27, dur: 3.3, n: L ? 300 : 300, min: 5, max: 78, big: 92, g: 640, rain: .12, pw: 2.4, run: [[L ? .16 : .2, .0, -3.95, 60], [L ? .5 : .54, .17, -.8, 84, 1.25], [L ? .82 : .84, .06, .2, 66, .9], [L ? .31 : .22, .1, 1.2, 62, .3]].map(([x, y, t, r, hold]) => ({ x, y, t, r, hold })) }),
      s.sim({ seed: 39, dur: 3.4, n: L ? 1700 : 1700, min: 2, max: 11, big: 14, g: 330, rain: .5, run: [...Array(20)].map((_, i) => ({ x: .04 + .92 * ((i * .618) % 1), y: .02 + .5 * hash1(i * 7.1), t: i < 5 ? -3.95 + i * .6 : -.6 + (i - 5) * .26, r: 11 + 3 * hash1(i) })) })];
    // —— GL
    const cv = s.cv = mk(W, H), gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false }); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend');
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; }, prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); return n => { gl.useProgram(p); for (const q in n) { const l = gl.getUniformLocation(p, q), x = n[q]; if (Array.isArray(x)) gl[`uniform${x.length}fv`](l, x); else if (x.i !== undefined) gl.uniform1i(l, x.i); else gl.uniform1f(l, x); } }; };
    const rt = (fmt) => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); gl.texStorage2D(gl.TEXTURE_2D, 1, fmt, W, H); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST); const f = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, f); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, x, 0); return { x, f }; }, img = () => { const x = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, x); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); return x; };
    const pd = prog(V174, D174), pt = prog(V174, T174), pf = prog(Q174, F174), HR = rt(gl.RGBA16F), TR = rt(gl.RGBA16F), tB = img(), tC = img(), buf = gl.createBuffer(), vaI = gl.createVertexArray(), va0 = gl.createVertexArray();
    gl.bindVertexArray(vaI); gl.bindBuffer(gl.ARRAY_BUFFER, buf); for (const i of [0, 1]) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 4, gl.FLOAT, false, 32, i * 16); gl.vertexAttribDivisor(i, 1); }
    s.bg = mk(W / 2, H / 2); s.sc = mk(1024, 1024); gl.viewport(0, 0, W, H);
    s.glass = (i, lt, t, view, blur, fog) => {
      const q = s.S[i], a = q.fr[Math.min(q.fr.length - 1, Math.round(lt * 60))], tr = q.tr.filter(p => p[3] <= lt && lt - p[3] < 5.5), b = new Float32Array(tr.length * 8); tr.forEach((p, j) => b.set([p[0], p[1], p[2], 1 - smooth(1.8, 5.5, lt - p[3]), 1, 0, 0, 0], j * 8));
      s.city(s.bg.getContext('2d'), s.bg.width, s.bg.height, t, blur); s.city(s.sc.getContext('2d'), 1024, 1024, t, 0);
      gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true); for (const [x, c] of [[tB, s.bg], [tC, s.sc]]) { gl.bindTexture(gl.TEXTURE_2D, x); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, c); gl.generateMipmap(gl.TEXTURE_2D); }
      const V = [view[0], view[1], view[2] * k]; gl.bindVertexArray(vaI); gl.enable(gl.BLEND); gl.clearColor(0, 0, 0, 0);
      gl.bindFramebuffer(gl.FRAMEBUFFER, HR.f); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendEquation(gl.FUNC_ADD); gl.blendFunc(gl.ONE, gl.ONE); gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, a, gl.DYNAMIC_DRAW); pd({ uR: [W, H], uV: V }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, a.length / 8);
      gl.bindFramebuffer(gl.FRAMEBUFFER, TR.f); gl.clear(gl.COLOR_BUFFER_BIT); gl.blendEquation(gl.MAX); if (tr.length) { gl.bufferData(gl.ARRAY_BUFFER, b, gl.DYNAMIC_DRAW); pt({ uR: [W, H], uV: V }); gl.drawArraysInstanced(gl.TRIANGLE_STRIP, 0, 4, tr.length); }
      gl.disable(gl.BLEND); gl.bindVertexArray(va0); gl.bindFramebuffer(gl.FRAMEBUFFER, null); [HR.x, TR.x, tB, tC].forEach((x, j) => { gl.activeTexture(gl.TEXTURE0 + j); gl.bindTexture(gl.TEXTURE_2D, x); }); pf({ uH: { i: 0 }, uT: { i: 1 }, uB: { i: 2 }, uC: { i: 3 }, uR: [W, H], uV: V, uFog: fog, uK: 1, uLamp: i === 2 ? [.7, .5, .6] : [-.45, -.6, .7] }); gl.activeTexture(gl.TEXTURE0); gl.drawArrays(gl.TRIANGLES, 0, 3); return cv; };
    // —— 屋里：窗框、窗台、台灯照着的杯子和书
    const R0 = s.room = mk(W, H), g = R0.getContext('2d'); g.scale(k, k); const w = pw, h = ph, sill = L ? 850 : 1500, x0 = L ? 130 : 70, x1 = w - x0, y0 = L ? -40 : 150, bar = L ? 34 : 30, mid = L ? w * .56 : w * .5; s.win = [x0, y0, x1, sill];
    const wood = (x, y, ww, hh, v, lightX) => { const gr = v ? g.createLinearGradient(x, 0, x + ww, 0) : g.createLinearGradient(0, y, 0, y + hh); const c = v ? ['#0e0d10', '#2a2220', '#3a2c25', '#1a1615'] : ['#3b2d26', '#2c221f', '#1b1615', '#0f0d0f']; c.forEach((q, i) => gr.addColorStop(i / 3, q)); g.fillStyle = gr; g.fillRect(x, y, ww, hh); g.save(); g.beginPath(); g.rect(x, y, ww, hh); g.clip(); const n = v ? ww : hh; for (let i = 0; i < n / 3; i++) { g.strokeStyle = `rgba(${hash1(i + x) > .5 ? '255,210,170' : '0,0,0'},${.03 + .05 * hash1(i * 3 + y)})`; g.lineWidth = 1 + 1.5 * hash1(i * 7); g.beginPath(); for (let q = 0; q <= 1.01; q += .05) { const o = (hash1(i * 1.7 + x) * n) + 5 * (vnoise(q * 9, i) - .5); v ? g.lineTo(x + o, y + hh * q) : g.lineTo(x + ww * q, y + o); } g.stroke(); } g.restore(); };
    g.fillStyle = '#0d0c10'; g.fillRect(0, 0, w, h); { const a = g.createRadialGradient(L ? w * .9 : w * .86, sill - 150, 40, L ? w * .9 : w * .86, sill - 150, L ? 900 : 1000); a.addColorStop(0, 'rgba(255,160,84,.40)'); a.addColorStop(1, 'rgba(255,140,70,0)'); g.fillStyle = a; g.fillRect(0, 0, w, h); }
    wood(x0 - 60, y0 - 60, 60, sill - y0 + 60, 1); wood(x1, y0 - 60, 60, sill - y0 + 60, 1); wood(x0 - 60, y0 - 60, x1 - x0 + 120, 60, 0);
    g.clearRect(x0, y0, x1 - x0, sill - y0); wood(mid - bar / 2, y0, bar, sill - y0, 1); if (!L) wood(x0, y0 + 470, x1 - x0, bar, 0);
    for (const [a, b, c, d] of [[x0, y0, 14, sill - y0], [x1 - 14, y0, 14, sill - y0], [mid - bar / 2 - 12, y0, 12, sill - y0], [mid + bar / 2, y0, 12, sill - y0]]) { g.fillStyle = 'rgba(4,5,9,.55)'; g.fillRect(a, b, c, d); }
    wood(0, sill, w, 46, 0); { const a = g.createLinearGradient(0, sill + 46, 0, h); a.addColorStop(0, '#2c211c'); a.addColorStop(.25, '#1b1514'); a.addColorStop(1, '#0a090b'); g.fillStyle = a; g.fillRect(0, sill + 46, w, h - sill); g.fillStyle = 'rgba(0,0,0,.5)'; g.fillRect(0, sill + 44, w, 7); g.fillStyle = 'rgba(255,190,130,.28)'; g.fillRect(0, sill, w, 3); }
    // 台灯的暖光落在窗台右侧
    { g.globalCompositeOperation = 'screen'; const lx = L ? w * .9 : w * .86; g.save(); g.translate(lx, sill + 20); g.scale(1, .14); const a = g.createRadialGradient(0, 0, 0, 0, 0, L ? 820 : 760); a.addColorStop(0, 'rgba(255,186,110,.85)'); a.addColorStop(.4, 'rgba(230,130,64,.32)'); a.addColorStop(1, 'rgba(200,100,50,0)'); g.fillStyle = a; g.fillRect(-1200, -1200, 2400, 2400); g.restore(); g.globalCompositeOperation = 'source-over'; }
    const base = sill + 26;                                                                 // 书、杯子、台灯
    { const bx = L ? 1090 : 300, bk = [['#6e2f2a', 330, 40, 0], ['#d2b98f', 300, 34, 14], ['#2f4a55', 318, 44, -8]]; let y = base; g.fillStyle = 'rgba(0,0,0,.5)'; g.filter = 'blur(9px)'; g.fillRect(bx - 200, base - 6, 380, 16); g.filter = 'none'; for (const [c, ww, hh, o] of bk) { y -= hh; const x = bx - ww / 2 + o, a = g.createLinearGradient(x, 0, x + ww, 0); a.addColorStop(0, '#0c0b0f'); a.addColorStop(.35, c); a.addColorStop(1, mixHex(c, '#ffc890', .42)); g.fillStyle = a; rr(g, x, y, ww, hh, 5); g.fill(); g.fillStyle = 'rgba(255,220,180,.20)'; g.fillRect(x + 4, y + 1, ww - 8, 3); g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(x, y + hh - 4, ww, 4); g.fillStyle = 'rgba(255,214,160,.5)'; g.fillRect(x + ww - 62, y + 7, 4, hh - 14); g.fillRect(x + ww - 52, y + 7, 2, hh - 14); } s.mug = [bx + 6, y]; }
    { const [mx, my] = s.mug, ww = 118, hh = 124, a = g.createLinearGradient(mx - ww / 2, 0, mx + ww / 2, 0); a.addColorStop(0, '#20242c'); a.addColorStop(.3, '#58616a'); a.addColorStop(.75, '#e6d6c0'); a.addColorStop(.94, '#fff0d8'); a.addColorStop(1, '#b59a7c'); g.lineWidth = 17; g.lineCap = 'round'; g.strokeStyle = '#3c4148'; g.beginPath(); g.ellipse(mx - ww / 2 - 4, my - hh * .52, 31, 35, 0, Math.PI * .45, Math.PI * 1.55); g.stroke(); g.lineWidth = 5; g.strokeStyle = 'rgba(180,190,200,.35)'; g.beginPath(); g.ellipse(mx - ww / 2 - 6, my - hh * .54, 34, 38, 0, Math.PI * .7, Math.PI * 1.45); g.stroke(); g.fillStyle = a; g.beginPath(); g.moveTo(mx - ww / 2, my - hh); g.lineTo(mx - ww / 2 + 2, my - 22); g.quadraticCurveTo(mx - ww / 2 + 4, my, mx - ww / 2 + 28, my); g.lineTo(mx + ww / 2 - 28, my); g.quadraticCurveTo(mx + ww / 2 - 4, my, mx + ww / 2 - 2, my - 22); g.lineTo(mx + ww / 2, my - hh); g.fill(); g.fillStyle = 'rgba(40,86,104,.8)'; g.beginPath(); g.moveTo(mx - ww / 2 + 1, my - 62); g.quadraticCurveTo(mx, my - 50, mx + ww / 2 - 1, my - 62); g.lineTo(mx + ww / 2 - 1, my - 48); g.quadraticCurveTo(mx, my - 36, mx - ww / 2 + 1, my - 48); g.fill(); g.fillStyle = '#c8b9a4'; g.beginPath(); g.ellipse(mx, my - hh, ww / 2, 13, 0, 0, TAU); g.fill(); g.fillStyle = '#2a1710'; g.beginPath(); g.ellipse(mx, my - hh + 2, ww / 2 - 7, 9.5, 0, 0, TAU); g.fill(); }
    { const lx = L ? 1690 : 880, top = base - (L ? 430 : 470); g.fillStyle = 'rgba(0,0,0,.5)'; g.filter = 'blur(8px)'; g.beginPath(); g.ellipse(lx, base + 2, 92, 12, 0, 0, TAU); g.fill(); g.filter = 'none'; const br = g.createLinearGradient(lx - 80, 0, lx + 80, 0); ['#2a1a0c', '#8a5e2c', '#f2c878', '#7c5024', '#241608'].forEach((c, i) => br.addColorStop(i / 4, c)); g.fillStyle = br; g.beginPath(); g.ellipse(lx, base - 8, 78, 13, 0, 0, TAU); g.fill(); const st = g.createLinearGradient(lx - 8, 0, lx + 8, 0); ['#3a240f', '#f0c477', '#4a2f14'].forEach((c, i) => st.addColorStop(i / 2, c)); g.fillStyle = st; g.fillRect(lx - 7, top + 150, 14, base - top - 160); g.fillStyle = br; g.beginPath(); g.ellipse(lx, base - 70, 24, 40, 0, 0, TAU); g.fill();
      const sd = g.createLinearGradient(0, top, 0, top + 190); sd.addColorStop(0, '#e08a3e'); sd.addColorStop(.55, '#ffd08a'); sd.addColorStop(1, '#fff0cc'); g.fillStyle = sd; g.beginPath(); g.moveTo(lx - 66, top); g.lineTo(lx + 66, top); g.lineTo(lx + 128, top + 186); g.quadraticCurveTo(lx, top + 206, lx - 128, top + 186); g.closePath(); g.fill(); g.save(); g.clip(); for (let i = -8; i <= 8; i++) { g.strokeStyle = 'rgba(150,74,24,.22)'; g.lineWidth = 3; g.beginPath(); g.moveTo(lx + i * 8.2, top); g.lineTo(lx + i * 16, top + 200); g.stroke(); } const e = g.createLinearGradient(lx - 128, 0, lx + 128, 0); e.addColorStop(0, 'rgba(120,50,10,.55)'); e.addColorStop(.35, 'rgba(120,50,10,0)'); e.addColorStop(.7, 'rgba(120,50,10,0)'); e.addColorStop(1, 'rgba(120,50,10,.5)'); g.fillStyle = e; g.fillRect(lx - 140, top, 280, 210); g.restore(); s.lamp = [lx, top + 150]; }
    return s;
  },
  draw(ctx, t, s, f) {
    const k = s.k, pw = W / k, ph = H / k, cut = [3.1, 6.2], i = t < cut[0] ? 0 : t < cut[1] ? 1 : 2, lt = t - (i ? cut[i - 1] : 0);
    if (i === 0) { const z = 1.02 + lt * .035; ctx.drawImage(s.glass(0, lt, t, [pw / 2, ph / 2 + lt * 8, z], LAND ? .047 : .030, .95), 0, 0); }
    else if (i === 1) { const z = 1.0 + .05 * lt, y = ph * lerp(.46, .54, eInOutCubic(lt / 3.1)) ; ctx.drawImage(s.glass(1, lt, t, [pw / 2, y, z * 1.09], LAND ? .088 : .055, .75), 0, 0); }
    else {
      const z = lerp(LAND ? 1.16 : 1.12, 1.0, eOutCubic(lt / 3.2)), fx = LAND ? .66 : .5, fy = LAND ? .7 : .72; ctx.save(); ctx.translate(W * fx, H * fy); ctx.scale(z, z); ctx.translate(-W * fx, -H * fy);
      ctx.drawImage(s.glass(2, lt, t, [pw / 2, ph / 2, 1], LAND ? .034 : .021, .9), 0, 0);
      const [lx, ly] = s.lamp, g = ctx; ctx.save(); ctx.scale(k, k); g.globalCompositeOperation = 'screen';                       // 玻璃上映出台灯
      { const x = lx - (LAND ? 420 : 380), a = g.createRadialGradient(x, ly - 60, 0, x, ly - 60, 260); a.addColorStop(0, 'rgba(255,180,100,.30)'); a.addColorStop(.35, 'rgba(255,150,70,.10)'); a.addColorStop(1, 'rgba(255,140,60,0)'); g.fillStyle = a; g.fillRect(x - 260, ly - 320, 520, 520); } g.globalCompositeOperation = 'source-over'; ctx.restore();
      ctx.drawImage(s.room, 0, 0); ctx.save(); ctx.scale(k, k); g.globalCompositeOperation = 'screen';
      { const a = g.createRadialGradient(lx, ly, 0, lx, ly, LAND ? 620 : 660); a.addColorStop(0, 'rgba(255,190,110,.55)'); a.addColorStop(.22, 'rgba(255,150,70,.24)'); a.addColorStop(1, 'rgba(255,130,60,0)'); g.fillStyle = a; g.fillRect(lx - 700, ly - 700, 1400, 1400); }
      const [mx, my] = s.mug; g.filter = `blur(${7 * k}px)`; for (let q = 0; q < 34; q++) { const u = ((q / 34 + t * .28) % 1), sx = mx + (vnoise(u * 3.2 - t * .5, q % 3 * 7) - .5) * 130 * u + (q % 3 - 1) * 16 * (1 - u), sy = my - 122 - u * 260; g.fillStyle = `rgba(226,214,204,${.13 * Math.sin(Math.PI * u) ** .8 * (1 - u * .4)})`; g.beginPath(); g.ellipse(sx, sy, 10 + u * 26, 16 + u * 26, 0, 0, TAU); g.fill(); } g.filter = 'none';
      ctx.restore(); ctx.restore();
    }
    vignette(ctx, .38, .55, '0,0,0'); grain(ctx, f, .05);
  }
});
