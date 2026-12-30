// 怎么画的：一张深夜小巷的手绘底图，用代码拆成巷子、摊子、桌子、碗、凳子几层，按真实远近算透视，镜头像人一样走近、坐下；窗灯一盏盏灭掉，灯泡轻晃，热气和眼镜上的雾都是着色器和画布逐帧算的
const VX = 512, VY = 508, K = SHORT / 576;                       // 底图的消失点；1 个底图像素 = K 个画面像素（横竖都是）
const LAYERS = { stall: [232, 324, 768, 784], bulb: [492, 374, 528, 468], table: [376, 688, 630, 866], bowl: [456, 656, 570, 728], stool: [436, 768, 562, 908] };
const STEP = .6, WALK = 5.1;                                     // 一步 0.6 秒，走到 5.1 秒停下
const OFF = [1.35, 2.3, 3.2, 4.0, 4.75, 5.35];                   // 六处窗灯熄灭的时刻（sound.py 里同一组）

const FRAG = `#version 300 es
precision highp float; out vec4 O;
uniform vec2 R; uniform float T, K, C, night, flick, swing, boil, pull; uniform vec2 P, SH; uniform float off[6];
uniform sampler2D base, stall, bulb, table, bowl, stool; uniform vec4 bStall, bBulb, bTable, bBowl, bStool;
const vec2 V = vec2(${VX}., ${VY}.);
float h21(vec2 p){ p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vn(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f);
  return mix(mix(h21(i), h21(i+vec2(1,0)), f.x), mix(h21(i+vec2(0,1)), h21(i+vec2(1,1)), f.x), f.y); }
float fbm(vec2 p){ float a = .5, s = 0.; for (int i = 0; i < 4; i++) { s += a * vn(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p; a *= .5; } return s; }
vec2 front(vec2 q, float d){ return (q * (d - C) + SH) / d + V; }      // 画面上的点落在远近为 d 的竖直面上的哪里
vec4 lay(sampler2D s, vec4 b, vec2 p){ vec2 u = (p - b.xy) / (b.zw - b.xy); vec4 c = texture(s, u);
  return all(greaterThan(u, vec2(0))) && all(lessThan(u, vec2(1))) ? c : vec4(0); }
vec3 over(vec3 c, vec4 l, float g){ return c * (1. - l.a) + l.rgb * g; }
float box(vec2 p, vec4 b){ vec2 a = smoothstep(b.xy - 3., b.xy + 3., p) * (1. - smoothstep(b.zw - 3., b.zw + 3., p)); return a.x * a.y; }
vec3 lights(vec3 c, vec2 p){                                          // 窗灯熄灭：只把窗框里暖黄的部分变成暗蓝
  float k = box(p, vec4(356,198,384,238)) * off[0];
  k = max(k, box(p, vec4(712,168,796,288)) * off[1]);
  k = max(k, box(p, vec4(203,148,266,264)) * off[2]);
  k = max(k, max(box(p, vec4(224,464,276,550)), box(p, vec4(236,622,308,668))) * off[3]);
  k = max(k, max(box(p, vec4(740,464,792,550)), box(p, vec4(712,626,776,668))) * off[4]);
  k = max(k, max(box(p, vec4(454,286,480,314)), box(p, vec4(400,498,418,522))) * off[5]);
  float y = smoothstep(.03, .22, c.r - c.b), l = dot(c, vec3(.3, .5, .2));
  return mix(c, (.05 + l * .22) * vec3(.62, .78, 1.2), k * y); }
float plume(vec2 p, vec2 o, float w, float H, float sp, float seed){   // 一缕热气：往上走、越高越宽越淡
  float h = (o.y - p.y) / H; if (h < -.06 || h > 1.) return 0.;
  float drift = (fbm(vec2(p.y * .018 + T * .55 * sp, seed)) - .47) * 70. * max(h, 0.);
  float x = (p.x - o.x - drift) / (w * (.75 + h * .9));
  vec2 q = vec2((p.x - drift) * .034, p.y * .02 + T * .95 * sp) + seed;
  q.x += (fbm(q * 1.3 + 7.) - .5) * 1.5;
  return smoothstep(.34, .78, fbm(q)) * exp(-x * x * 1.6) * smoothstep(-.06, .06, h) * pow(1. - h, 1.25); }
void main(){
  vec2 q = (vec2(gl_FragCoord.x, R.y - gl_FragCoord.y) - R * .5) / K + P;
  // 巷子：地面、左右墙、尽头，取最先碰到的面
  float df = q.y > 0. ? (267. - SH.y) / q.y : 1e5, dw = (504. - sign(q.x) * SH.x) / max(abs(q.x), .01), dz = min(min(df, dw), 5.5 - C);
  vec2 p = (q * dz + SH) / (dz + C) + V;
  vec3 c = lights(texture(base, clamp(p, 1., 1023.) / 1024.).rgb, p);
  vec2 lp = p - vec2(511., 560.);
  c *= mix(1., mix(.62, 1.04, exp(-dot(lp, lp) / 78000.)), night);
  float g = flick;
  // 摊子（摊主的肩背跟着手上的活轻轻起伏）
  vec2 s = front(q, 1.); vec2 m = (s - vec2(514., 566.)) / vec2(50., 62.); float w = exp(-dot(m, m) * dot(m, m));
  vec2 sv = s + w * vec2(sin(T * 2.1) * 1.1, sin(T * 4.2 + .6) * .9 + sin(T * 1.3) * .8);
  vec2 cl = (s - vec2(656., 505.)) / vec2(26., 40.); sv.x += exp(-dot(cl, cl)) * sin(T * 1.5) * 2.2 * clamp((s.y - 455.) / 60., 0., 1.);
  float lid = box(s, vec4(362., 562., 440., 579.)); sv.y += lid * boil;
  vec4 L = lay(stall, bStall, sv); L.rgb = lights(L.rgb, s); c = over(c, L, g);
  vec2 b = s - vec2(509., 379.); b.x += swing * b.y;                   // 灯泡绕着绳头轻晃
  c = over(c, lay(bulb, bBulb, b + vec2(509., 379.)), mix(1., g, .5));
  vec2 gl = s - vec2(509. - swing * 70., 450.); float r = length(gl);
  c += vec3(1., .72, .36) * (exp(-r / 15.) * .5 + exp(-r / 75.) * .17) * (g * g);
  float st = plume(s, vec2(400., 572.), 34., 190., 1., 3.);
  c += (1. - c) * vec3(1., .87, .68) * st * .8 * (.55 + .6 * exp(-r / 130.)) * g;
  // 桌腿、桌面（桌面按水平面算，走近时会真的摊开）、凳子、碗
  vec2 t1 = front(q, .76); if (t1.y > 732.5) c = over(c, lay(table, bTable, t1), g);
  float dt = (171. - SH.y) / max(q.y, .01); vec2 t2 = (q * dt + SH) / (dt + C) + V;
  if (q.y > 0. && t2.y <= 732.7 && t2.y > 688.) c = over(c, lay(table, bTable, t2), g);
  vec2 bw = front(q, .807); c = over(c, lay(bowl, bBowl, bw), g);
  c = over(c, lay(stool, bStool, (q * max(.70 - pull - C, .004) + SH) / .70 + V), g);
  st = plume(bw, vec2(508., 690.), 36., 150., .8, 11.);
  c += (1. - c) * vec3(1., .92, .8) * st * .88 * g;
  c += (h21(gl_FragCoord.xy + floor(T * 12.) * 17.) - .5) * .022;
  O = vec4(c, 1.); }`;

async function gpu(tex) {
  const cv = mk(W, H), g = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false });
  const pr = g.createProgram();
  for (const [ty, src] of [[g.VERTEX_SHADER, '#version 300 es\nin vec2 a; void main(){ gl_Position = vec4(a, 0, 1); }'], [g.FRAGMENT_SHADER, FRAG]]) {
    const s = g.createShader(ty); g.shaderSource(s, src); g.compileShader(s);
    if (!g.getShaderParameter(s, g.COMPILE_STATUS)) throw new Error(g.getShaderInfoLog(s));
    g.attachShader(pr, s);
  }
  g.linkProgram(pr); g.useProgram(pr);
  g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
  const a = g.getAttribLocation(pr, 'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
  const U = n => g.getUniformLocation(pr, n);
  g.pixelStorei(g.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
  Object.entries(tex).forEach(([n, im], i) => {
    g.activeTexture(g.TEXTURE0 + i); g.bindTexture(g.TEXTURE_2D, g.createTexture());
    g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, g.RGBA, g.UNSIGNED_BYTE, im); g.generateMipmap(g.TEXTURE_2D);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_MIN_FILTER, g.LINEAR_MIPMAP_LINEAR);
    g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_S, g.CLAMP_TO_EDGE); g.texParameteri(g.TEXTURE_2D, g.TEXTURE_WRAP_T, g.CLAMP_TO_EDGE);
    g.uniform1i(U(n), i);
    if (LAYERS[n]) g.uniform4f(U('b' + n[0].toUpperCase() + n.slice(1)), ...LAYERS[n]);
  });
  g.viewport(0, 0, W, H); g.uniform2f(U('R'), W, H); g.uniform1f(U('K'), K);
  return { cv, draw(u) { for (const k in u) { const v = u[k], l = U(k); if (typeof v === 'number') g.uniform1f(l, v); else if (v.length === 2) g.uniform2f(l, ...v); else g.uniform1fv(l, v); } g.drawArrays(g.TRIANGLES, 0, 3); g.finish(); } };
}

// 镜头：c 往前走了多远，y 取景中心，sy 身子放低多少
function camera(t) {
  const walk = clamp(t / WALK), go = walk < .82 ? walk : .82 + .18 * Math.sin((walk - .82) / .18 * Math.PI / 2) * .64;
  const sit = eInOutCubic(inv(5.7, 7.9, t)), end = LAND ? .37 : .40;
  const on = smooth(0, .3, t) * (1 - smooth(WALK - .5, WALK + .2, t)), ph = t / STEP * TAU;
  const c = lerp(.02 + .16 * go, end, sit) + .012 * smooth(7.6, 10, t);
  return { c, sx: on * Math.sin(ph / 2) * 2.2 + Math.sin(t * .8) * 1.3,
    sy: 17 * sit, px: on * Math.sin(ph / 2 + .5) * 1.6,
    py: lerp(lerp(LAND ? -46 : 4, LAND ? -14 : 2, smooth(0, WALK, t)), LAND ? 97 : 84, sit) + on * Math.cos(ph) * 1.7 + Math.sin(t * 1.1) * .9 };
}

scene({
  id: 'G-062', name: '等你这一碗', dur: 10, still: 7.4,
  fonts: ['400 100px "Ma Shan Zheng"'], text: '馄饨',
  async init() {
    const tex = { base: await loadImage('base.jpg') };
    for (const n in LAYERS) tex[n] = await loadImage(n + '.webp');
    // 灯箱上的两个字：毛笔红漆，写在灯泡两侧，画进摊子这一层，跟着摊子一起走
    const s = tex.stall, k = mk(s.width, s.height), g = k.getContext('2d'); g.drawImage(s, 0, 0);
    g.globalCompositeOperation = 'multiply'; g.fillStyle = 'rgba(150,44,26,.88)'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.font = '400 158px "Ma Shan Zheng"';
    [['馄', 440], ['饨', 579]].forEach(([ch, x]) => g.fillText(ch, (x - 232) * 4, (432.5 - 324) * 4));
    tex.stall = k;
    return { G: await gpu(tex), small: mk(W >> 3, H >> 3), fog: mk(W >> 2, H >> 2) };
  },
  draw(ctx, t, s) {
    const m = camera(t), n = noise1(t * 7 + 3), dip = Math.max(0, 1 - Math.abs(t - 5.62) / .07) * .16 + Math.max(0, 1 - Math.abs(t - 5.8) / .05) * .1;
    const swing = Math.sin(t * 1.9) * .05 + Math.sin(t * 3.1 + 1) * .018;
    s.G.draw({ T: t, C: m.c, P: [m.px, m.py], SH: [m.sx, m.sy], night: smooth(1.2, 5.6, t), pull: .2 * smooth(5.9, 6.45, t), flick: 1 + (n - .5) * .07 - dip, swing,
      boil: Math.max(0, Math.sin(t * 23)) * smooth(.5, .8, noise1(t * 1.6 + 9)) * 1.3,
      off: OFF.map(o => clamp((t - o) / .05) * (1 - .55 * Math.max(0, 1 - Math.abs(t - o - .1) / .04))) });
    ctx.drawImage(s.G.cv, 0, 0);

    // 绕着灯泡的小飞虫
    const X = (x, y) => [W / 2 + (((x - VX) - m.sx) / (1 - m.c) - m.px) * K, H / 2 + (((y - VY) - m.sy) / (1 - m.c) - m.py) * K];
    const a = t * 3.4 + Math.sin(t * 2.3) * 1.2, [mx, my] = X(509 + Math.cos(a) * (24 + 9 * Math.sin(t * 1.7)), 452 + Math.sin(a * 1.3) * 15);
    const z = K / (1 - m.c), f = .35 + .65 * Math.abs(Math.sin(t * 41));
    ctx.save(); ctx.translate(mx, my); ctx.rotate(Math.sin(a) * .8); ctx.fillStyle = 'rgba(92,62,34,.8)';
    for (const d of [-1, 1]) { ctx.beginPath(); ctx.ellipse(d * 1.1 * z * f, 0, 1.25 * z * f, .85 * z, d * .5, 0, TAU); ctx.fill(); }
    ctx.restore();

    // 低头凑近，热气扑上眼镜，再慢慢退掉
    const fog = .88 * smooth(7.95, 8.65, t) * (1 - .97 * smooth(8.75, 9.8, t));
    if (fog > .003) {
      const b = s.small.getContext('2d'); b.filter = `blur(${SHORT / 8 * .016}px)`; b.drawImage(ctx.canvas, 0, 0, s.small.width, s.small.height); b.filter = 'none';
      const F = s.fog, g = F.getContext('2d'), w = F.width, h = F.height;
      g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); g.imageSmoothingQuality = 'high'; g.drawImage(s.small, 0, 0, w, h);
      g.fillStyle = `rgba(255,226,186,${.13 * fog})`; g.fillRect(0, 0, w, h);
      g.globalCompositeOperation = 'destination-in';
      const cx = w * (.5 + .03 * Math.sin(t * 2)), cy = h * (LAND ? .86 : .74), r = Math.max(w, h) * (.3 + .55 * fog), gr = g.createRadialGradient(cx, cy, r * .12, cx, cy, r);
      gr.addColorStop(0, `rgba(0,0,0,${Math.min(1, fog * 1.15)})`); gr.addColorStop(.5, `rgba(0,0,0,${fog * .8})`); gr.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = gr; g.fillRect(0, 0, w, h);
      ctx.imageSmoothingQuality = 'high'; ctx.drawImage(F, 0, 0, W, H);
    }
  },
});
