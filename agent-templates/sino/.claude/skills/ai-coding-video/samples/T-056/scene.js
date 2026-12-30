// 五张实拍照片只做裁切、调色和分层：塔身单独抠出一层，云在塔后慢慢移、字从塔后走出来；用树叶掠过、塔形窗口、同位置对切把镜头接成一段「走近它」的路
(() => {
const Q = .4175, b = n => .028 + n * Q;                       // 一拍 0.4175 秒，切点都落在拍上
const CUT = { river: b(7), flower: b(12), road: b(18), grid: b(22), foot: b(27) }, END = 14.5;
const SIZE = { 1: [2560, 3400], 2: [2560, 3413], 3: [2560, 3413], 4: [2560, 3400], 5: [2560, 3400] };
const GRADE = { 1: [1.12, 1.14, .985], 2: [1.0, 1.0, 1.0], 3: [1.05, 1.1, 1.03], 4: [1.14, 1.2, .985], 5: [1.1, 1.12, 1.0] };   // 对比、饱和、亮度
const eio = x => { x = clamp(x); return x * x * x * (x * (x * 6 - 15) + 10); };
const mixCam = (a, c, p) => a.map((v, i) => lerp(v, c[i], p));

const FRAG = `#version 300 es
precision highp float;
uniform sampler2D photo, plate, mask; uniform vec2 size, view; uniform vec3 cam, grade; uniform float T, drift, hasPlate, mode;
out vec4 O;
vec3 G(vec3 c){ c=(c-.5)*grade.x+.5; float l=dot(c,vec3(.3,.59,.11)); return clamp(mix(vec3(l),c,grade.y)*grade.z,0.,1.); }
void main(){
  vec2 s=vec2(gl_FragCoord.x, view.y-gl_FragCoord.y), p=cam.xy+s*cam.z;
  vec4 m=texture(mask,p/size);
  vec2 q=p;
  if(m.b>.01){ float k=p.y*.05, a=m.b*clamp((p.y-2750.)/350.,.25,1.6);
    q+=a*vec2(sin(k*1.7+T*2.6+sin(p.x*.006)*2.)*3.2, sin(k-T*3.1+p.x*.011)*3.6); }
  vec3 ph=texture(photo,q/size,-.35).rgb, c;
  if(mode>.5){ O=vec4(G(ph)*m.r,m.r); return; }
  vec2 d=p+vec2(drift,drift*.12)*m.g*smoothstep(0.,320.,min(p.x,size.x-p.x))*smoothstep(0.,120.,p.y);
  if(hasPlate>.5) c=mix(texture(plate,d/size,-.35).rgb, ph, m.r);
  else c=m.g>.003 ? texture(photo,d/size,-.35).rgb : ph;
  O=vec4(G(c),1.);
}`;
let GLX;
function initGL() {
  const cv = mk(W, H), gl = cv.getContext('webgl2', { alpha: true, premultipliedAlpha: true, preserveDrawingBuffer: true, antialias: false });
  const sh = (type, src) => { const o = gl.createShader(type); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o)); return o; };
  const pr = gl.createProgram();
  gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\nin vec2 p; void main(){ gl_Position=vec4(p,0,1); }'));
  gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr); gl.useProgram(pr);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const l = gl.getAttribLocation(pr, 'p'); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 2, gl.FLOAT, false, 0, 0);
  const u = n => gl.getUniformLocation(pr, n), U = {};
  for (const n of ['photo', 'plate', 'mask', 'size', 'view', 'cam', 'grade', 'T', 'drift', 'hasPlate', 'mode']) U[n] = u(n);
  gl.uniform1i(U.photo, 0); gl.uniform1i(U.plate, 1); gl.uniform1i(U.mask, 2);
  const tex = img => {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return t;
  };
  GLX = { cv, gl, U, tex, P: {} };
}
// 照片 i 画进画面的 (x,y,w,h)；cam = [左, 上, 取景宽]（原片像素），取景宽不小于输出宽，所以从不放大
function photo(ctx, i, cam, t, { x = 0, y = 0, w = W, h = H, mode = 0, drift = 0 } = {}) {
  const { gl, U, P, cv } = GLX; x = Math.round(x); y = Math.round(y); w = Math.round(w); h = Math.round(h);
  if (w < 1 || h < 1) return;
  const [sw, sh] = SIZE[i], z = Math.min(cam[2] / w, sw / w, sh / h), cx = clamp(cam[0], 0, sw - w * z), cy = clamp(cam[1], 0, sh - h * z);
  gl.viewport(0, 0, w, h);
  [P[i].photo, P[i].plate || P[i].photo, P[i].mask].forEach((q, k) => { gl.activeTexture(gl.TEXTURE0 + k); gl.bindTexture(gl.TEXTURE_2D, q); });
  gl.uniform2f(U.size, sw, sh); gl.uniform2f(U.view, w, h); gl.uniform3f(U.cam, cx, cy, z); gl.uniform3f(U.grade, ...GRADE[i]);
  gl.uniform1f(U.T, t); gl.uniform1f(U.drift, drift); gl.uniform1f(U.hasPlate, P[i].plate ? 1 : 0); gl.uniform1f(U.mode, mode);
  gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  ctx.drawImage(cv, 0, H - h, w, h, x, y, w, h);
  return { sx: X => x + (X - cx) / z, sy: Y => y + (Y - cy) / z, z };
}

const SERIF = '"Noto Serif SC"';
function glyph(ctx, ch, x, y, size, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.font = `900 ${size}px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = 'rgba(8,38,84,.5)'; ctx.shadowBlur = size * .16; ctx.fillStyle = '#fff'; ctx.fillText(ch, x, y); ctx.restore();
}
// 竖排短句：一个字一个字落下来，离开时整列上移淡出；多列从右往左
function column(ctx, cols, x, y, size, t, t0, t1, dark = .1) {
  if (t < t0 || t > t1) return;
  const out = eInCubic(inv(t1 - .3, t1, t)); let k = 0;
  const cx = x - size * .78, cy = y + size * 1.75, a = dark * eOutCubic(inv(t0, t0 + .5, t)) * (1 - out);   // 字后面的天压深一点，边缘化开
  ctx.save(); ctx.translate(cx, cy); ctx.scale(1, 1.25); const g = ctx.createRadialGradient(0, 0, 0, 0, 0, size * 5);
  g.addColorStop(0, `rgba(24,84,160,${a})`); g.addColorStop(.4, `rgba(24,84,160,${a * .6})`); g.addColorStop(1, 'rgba(24,84,160,0)');
  ctx.fillStyle = g; ctx.fillRect(-size * 5, -size * 5, size * 10, size * 10); ctx.restore();
  cols.forEach((s, c) => [...s].forEach((ch, r) => {
    const p = eOutCubic(inv(t0 + k * .055, t0 + k * .055 + .4, t)); k++;
    if (p > 0) glyph(ctx, ch, x - c * size * 1.55, y + (c * .9 + r * 1.2) * size - (1 - p) * size * .7 - out * size * .5, size, p * (1 - out));
  }));
}
function shade(ctx, x0, y0, x1, y1, a) {                      // 字后面压一点天蓝色的暗，不加框
  const g = ctx.createLinearGradient(x0, y0, x1, y1); g.addColorStop(0, `rgba(10,48,104,${a})`); g.addColorStop(1, 'rgba(10,48,104,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
}

// ---------- 1 你好，广州：字从塔身后面走出来 ----------
function sHello(ctx, t) {
  const p = eio(inv(1.45, 3.05, t)), slow = t / 3;
  const cam = LAND ? [lerp(8, 0, slow), lerp(1240, 470, p) - slow * 25, lerp(1960, 1922, slow)]
    : [lerp(1250 - 735, 1250 - 690, slow), lerp(420, 400, slow) - p * 30, lerp(1470, 1380, slow)];
  const drift = -46 + t * 46, o = { drift }, g = photo(ctx, 2, cam, t, o), ax = g.sx(1254);
  const e = eOutExpo(inv(.12, 1.1, t)), dy = LAND ? g.sy(1240) * .92 : 0;
  const S = LAND ? 285 : 300;
  const put = (chs, side) => {
    ctx.save(); ctx.beginPath(); ctx.rect(side < 0 ? 0 : ax, 0, side < 0 ? ax : W, H); ctx.clip();
    chs.forEach(([ch, off, y], i) => {
      const q = eOutExpo(inv(.1 + i * .07, 1.05 + i * .07, t));
      glyph(ctx, ch, ax + side * lerp(-S * .55, off, q), y, S);
    });
    ctx.restore();
  };
  if (LAND) {
    const y = H * .46 + dy; put([['好', 236, y], ['你', 236 + S * 1.04, y]], -1); put([['广', 228, y], ['州', 228 + S * 1.02, y]], 1);
  } else { const y = H * .43, x = W * .29; put([['你', x, y], ['好', x, y + S * 1.12]], -1); put([['广', x, y], ['州', x, y + S * 1.12]], 1); }
  photo(ctx, 2, cam, t, { ...o, mode: 1 });
}
// ---------- 2 隔着江 ----------
const camRiver = t => { const p = inv(CUT.river - .3, CUT.flower + .3, t), e = 1 - (1 - p) * (1 - p) * .85 - .15 * (1 - p);
  return LAND ? [lerp(0, 290, e), lerp(1488, 1560, e), lerp(2560, 2200, e)] : [lerp(420, 590, e), lerp(870, 1080, e), lerp(1330, 1100, e)]; };
function sRiver(ctx, t) {
  const lt = t - CUT.river, g = photo(ctx, 5, camRiver(t), t, { drift: lt * 34 });
  if (LAND) { column(ctx, ['隔着江', '看见它'], W * .80, H * .16, 84, t, CUT.river + .25, CUT.flower - .05, .2); }
  else column(ctx, ['隔着江', '看见它'], W * .84, H * .14, 92, t, CUT.river + .25, CUT.flower - .05, .2);
  return g;
}
const TOWER5 = [[1164, 1576], [1158, 1660], [1160, 1740], [1155, 1775], [1163, 1800], [1127, 1809], [1140, 1940], [1157, 2096], [1168, 2260], [1172, 2398], [1173, 2560], [1171, 2680],
  [1307, 2680], [1292, 2540], [1270, 2398], [1254, 2240], [1246, 2096], [1243, 1960], [1243, 1812], [1200, 1800], [1204, 1775], [1194, 1740], [1184, 1660], [1170, 1576]];
// ---------- 3 隔着花 ----------
function camFlower(t) {
  const p = lerp(eio(inv(CUT.flower + .1, CUT.road - .25, t)), inv(CUT.flower - .7, CUT.road, t), .06);
  return LAND ? mixCam([60, 2000, 2480], [591, 320, 1969], p) : mixCam([1010, 1000, 1350], [1000, 250, 1385], p).map((v, i) => i === 0 ? v + 0 : v);
}
function sFlower(ctx, t) {
  photo(ctx, 1, camFlower(t), t, { drift: (t - CUT.flower) * 34 });
  if (LAND) column(ctx, ['隔着花', '看见它'], W * .30, H * .16, 84, t, CUT.flower + .85, CUT.road - .02);
  else column(ctx, ['隔着花', '看见它'], W * .30, H * .14, 92, t, CUT.flower + .5, CUT.road - .02);
}
// ---------- 4 沿着路：塔在画面里一动不动，四周换了地方 ----------
function sRoad(ctx, t) {
  const p = eio(inv(CUT.road + .3, CUT.grid + .15, t));
  const cam = LAND ? mixCam([93, 328, 1920], [40, 1560, 2440], p) : mixCam([491, 262, 1350], [470, 660, 1420], p);
  photo(ctx, 4, cam, t, { drift: (t - CUT.road) * 40 });
  if (LAND) column(ctx, ['沿着路', '走近它'], W * .30, H * .16, 84, t, CUT.road + .06, CUT.grid - .14, lerp(.32, .06, inv(CUT.road + .5, CUT.road + 1.1, t)));
  else column(ctx, ['沿着路', '走近它'], W * .30, H * .14, 92, t, CUT.road + .06, CUT.grid - .14, lerp(.32, .06, inv(CUT.road + .5, CUT.road + 1.1, t)));
}
// ---------- 5 同一座塔：横屏五根竖条并排，竖屏四段拼成一座 ----------
const camFootStart = LAND ? [0, 1973, 2560] : [560, 1040, 1330];
const COLS = [[5, 1186, 1576, .72, 130], [1, 1860, 388, .36, 130], [3, 1224, 125, .335, 42], [4, 1318, 370, .36, 133], [2, 1252, 588, .36, 130]];   // 照片、塔尖 x y、缩放、塔尖在画面的 y
const ROWS = [[4, 1322, 341, .78], [1, 1850, 964, .762], [2, 1257, 1507, .95], [3, 1222, 1507, .55]];
function sGrid(ctx, t) {
  const ex = eio(inv(CUT.foot - .32, CUT.foot + .34, t)), lt = t - CUT.grid;
  if (LAND) {
    const cw = W / 5, L = lerp(cw * 2, 0, ex), R = lerp(cw * 3, W, ex);
    const order = [0, 4, 1, 3, 2];
    COLS.forEach(([i, X, Y, k, ty], c) => {
      const q = eOutExpo(inv(-.16, .42, lt - order[c] * Q / 2)); if (q <= 0) return;
      const from = (c % 2 ? 1 : -1) * H * (1 - q), pan = (c % 2 ? 1 : -1) * (lt - 1) * 9;
      const x = c < 2 ? L - (2 - c) * cw : c > 2 ? R + (c - 3) * cw : L, w = c === 2 ? R - L : cw;
      let cam = [X - cw / 2 / k, Y - (ty + (i === 3 || i === 5 || i === 2 ? pan : 0)) / k, cw / k];
      if (c === 2) { const e = ex; const a = cam, z = lerp(1 / k, camFootStart[2] / W, e); // 中间这条长大，成为下一个镜头
        cam = [lerp(X, camFootStart[0] + 1280, e) - w * z / 2, lerp(a[1], camFootStart[1], e), w * z]; }
      photo(ctx, i, cam, t, { x, y: from, w, h: H, drift: i === 3 ? (t - CUT.foot) * 26 : lt * 34 });
    });
  } else {
    const rh = H / 4, T = lerp(rh * 3, 0, ex);
    ROWS.forEach(([i, X, Y, k], r) => {
      const q = eOutExpo(inv(-.16, .42, lt - r * Q * .66)); if (q <= 0) return;
      const jog = Math.sin(clamp((lt - b(3)) / (Q * 1.1)) * Math.PI) * 90 * (r % 2 ? 1 : -1);   // 第 4 拍错开一下，再合回一座塔
      const x = (r % 2 ? 1 : -1) * W * (1 - q);
      const y = r === 3 ? T : T - (3 - r) * rh, h = r === 3 ? H - T : rh;
      const sway = Math.sin(lt * 1.9) * 9;                          // 整座塔一起极轻地摆，不停死
      let cam = [X - W / 2 / k - (jog + sway) / k, Y, W / k];
      if (r === 3) cam = mixCam(cam, camFootStart, ex);
      photo(ctx, i, cam, t, { x, y, w: W, h, drift: r === 3 ? (t - CUT.foot) * 26 : lt * 34 });
    });
  }
}
// ---------- 6 走到脚下，抬头 ----------
function sFoot(ctx, t) {
  const p = eio(inv(CUT.foot + .3, b(31.9), t)), s = inv(b(31), END, t), T0 = b(30);
  const cam = LAND ? mixCam(camFootStart, [0, 30, 2200], p) : mixCam(camFootStart, [200, 0, 1560], p);
  if (LAND) { cam[2] -= s * 90; cam[1] += s * 10; } else { cam[2] -= s * 60; cam[0] += s * 14; }
  const drift = (t - CUT.foot) * 26, g = photo(ctx, 3, cam, t, { drift });
  const e = eOutCubic(inv(T0 - .4, T0 + .7, t));
  LAND ? shade(ctx, 0, 0, W * .62, 0, .46 * e) : shade(ctx, 0, 0, W * .72, 0, .46 * e);
  const chs = ['小', '蛮', '腰'];
  chs.forEach((ch, k) => {
    const q = eOutExpo(inv(T0 + k * .12, T0 + k * .12 + .9, t));
    if (q <= 0) return;
    if (LAND) { const S = 290, ex = g.sx(1090);                 // 从塔后面往左走出来
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, ex + 110, H); ctx.clip(); glyph(ctx, ch, lerp(ex + S * .75, W * .1 + k * S * 1.03, q), H * .42, S); ctx.restore();
    } else { const S = 300, ex = g.sx(1130);
      ctx.save(); ctx.beginPath(); ctx.rect(0, 0, ex + 60, H); ctx.clip(); glyph(ctx, ch, lerp(ex + S * .75, W * .235, q), H * .24 + k * S * 1.1, S); ctx.restore(); }
  });
  photo(ctx, 3, cam, t, { drift, mode: 1 });
  const q = eOutCubic(inv(T0 + .5, T0 + .95, t));
  if (q > 0) { ctx.save(); ctx.globalAlpha = q; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(8,38,84,.6)'; ctx.shadowBlur = 14; ctx.textBaseline = 'middle';
    const f = LAND ? 58 : 56; ctx.font = `700 ${f}px ${SERIF}`; ctx.textAlign = 'left';
    const x = LAND ? W * .1 - 134 : W * .235 - 138, y = (LAND ? H * .42 + 232 : H * .24 + 896) + (1 - q) * 24;
    (LAND ? ['来广州，抬头看看'] : ['来广州，', '抬头看看']).forEach((l, i) => ctx.fillText(l, x, y + i * f * 1.35)); ctx.restore(); }
}
// ---------- 转场 ----------
function leafWipe(ctx, t, img, t0, t1) {                      // 树叶从右往左掠过；叶丛最密的竖缝处换画面
  const p = (t - t0) / (t1 - t0); if (p < 0 || p > 1) return null;
  const k0 = LAND ? .8 : .72, lw = 1020 * k0, seam = u => lerp(W + lw, -lw, u), n = 15, dp = 1 / FPS / (t1 - t0) * .6;
  return { x: seam(p), draw() {
    for (let k = 0; k < n; k++) { const x = seam(p + (k / (n - 1) - .5) * dp); ctx.save(); ctx.globalAlpha = 1 / (n - k);
      // 每一层按 1/(剩余层数) 叠加，中间实、边上虚
      ctx.globalAlpha = k === 0 ? 1 : .24;
      for (const m of [1, -1]) { ctx.save(); ctx.translate(x, -30); ctx.scale(m * k0, k0); ctx.drawImage(img, -1017, 0); ctx.restore(); }
      ctx.restore(); }
  } };
}
scene({
  id: 'T-056', name: '景点照片走近式短片', dur: 14.5, still: 13.9,
  fonts: ['900 100px "Noto Serif SC"', '700 60px "Noto Serif SC"'], text: '你好广州隔着江看见它花沿路走近小蛮腰来，抬头看',
  async init() {
    initGL(); const I = {};
    await Promise.all([1, 2, 3, 4, 5].flatMap(i => [['photo', `p${i}.jpg`], ['mask', `mask${i}.png`], ...(i === 2 || i === 3 ? [['plate', `plate${i}.jpg`]] : [])]
      .map(async ([k, f]) => { const im = await loadImage(f); (GLX.P[i] ||= {})[k] = GLX.tex(im); })));
    const leaf = await loadImage('leaf.webp'), tall = mk(1020, 2900), g = tall.getContext('2d'), two = mk(1020, 2230), q = two.getContext('2d');
    q.drawImage(leaf, 0, 0); q.globalCompositeOperation = 'destination-in';      // 竖屏要更高的一丛：下面再接一份，接口用树叶自己的边
    const top = mk(1020, 2230), k = top.getContext('2d'); k.fillRect(0, 760, 1020, 1470); k.translate(1020, 0); k.rotate(Math.PI / 2); k.drawImage(leaf, 0, 0); q.drawImage(top, 0, 0);
    if (!LAND) g.drawImage(two, 0, 1000);
    g.drawImage(leaf, 0, 0);
    return { leaf: tall };
  },
  draw(ctx, t, s) {
    ctx.imageSmoothingQuality = 'high';
    const wipe = leafWipe(ctx, t, s.leaf, CUT.river - .36, CUT.river + .36);
    if (wipe) {
      const x = clamp(wipe.x, 0, W);
      if (x > 0) sHello(ctx, t);
      if (x < W) { ctx.save(); ctx.beginPath(); ctx.rect(x, 0, W - x, H); ctx.clip(); sRiver(ctx, t); ctx.restore(); }
      wipe.draw();
    } else if (t < CUT.river) sHello(ctx, t);
    else if (t < CUT.flower + .1) {
      const g = sRiver(ctx, t), w = inv(CUT.flower - .62, CUT.flower + .1, t);
      if (w > 0) {                                            // 塔形窗口：先亮起来，再撑满画面
        const k = 1 + (Math.exp(eInCubic(w) * Math.log(LAND ? 46 : 30)) - 1), ax = g.sx(1222), ay = g.sy(2330), e = eInCubic(w);
        const ox = lerp(ax, W / 2, e), oy = lerp(ay, H / 2, e);
        ctx.save(); ctx.beginPath(); TOWER5.forEach(([X, Y], i) => { const x = ox + (g.sx(X) - ax) * k, y = oy + (g.sy(Y) - ay) * k; i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); ctx.closePath();
        ctx.clip(); ctx.globalAlpha = smooth(0, .22, w); sFlower(ctx, t); ctx.restore();
      }
    } else if (t < CUT.road) sFlower(ctx, t);
    else if (t < CUT.foot + .34) { if (t < b(24.6)) sRoad(ctx, t); if (t > CUT.grid - .2) sGrid(ctx, t); }
    else sFoot(ctx, t);
  },
});
})();
