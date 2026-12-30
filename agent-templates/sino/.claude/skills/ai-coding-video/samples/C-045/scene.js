// C-045 玻璃质感产品：整块玻璃用手写的 GLSL 逐条光线算折射，每条光线穿进玻璃、在内壁全反射、再穿出来；每帧叠 9 遍，每遍换一个波长和像素偏移，彩边是真的色散。地上的焦散光纹由四十多万个光子从顶灯穿过玻璃落到地面累出来。镜头先贴着棱边扫过，再看三层分开的结构，咔的一声合拢成一整块。
// 题材：信息讲解与产品发布 · 适合：硬件发布
const G45 = `#version 300 es
precision highp float;
uniform float uE, uRot, uTilt, uDial, uGlow, uSweep, uLift, uIor;
uniform vec3 uTint;
const float FLOOR = -1.5;
mat3 M;                                              // 世界 → 产品
void setM(){ float a=uRot, b=uTilt; M = mat3(cos(a),0.,sin(a), 0.,1.,0., -sin(a),0.,cos(a)) * mat3(1.,0.,0., 0.,cos(b),sin(b), 0.,-sin(b),cos(b)); }
float rbox(vec3 p, vec3 h, float r){ vec3 q=abs(p)-h+r; return length(max(q,0.))+min(max(q.x,max(q.y,q.z)),0.)-r; }
float smax(float a,float b,float k){ float h=max(k-abs(a-b),0.)/k; return max(a,b)+h*h*k*.25; }
// 前面一整块透明玻璃，正面挖出一个浅浅的球面拇指窝
float dGlass(vec3 p){ p.z-=.4+uE; float d=rbox(p,vec3(.95,.95,.35),.13); return smax(d,-(length(p-vec3(0.,0.,1.62))-1.42),.06); }
// 中间的铝环、表盘；后面的磨砂底板
float dRing(vec3 p){ float r=length(p.xy), a=atan(p.y,p.x)+uDial; vec2 q=abs(vec2(r-.62,p.z+.035))-vec2(.085,.055); float d=length(max(q,0.))+min(max(q.x,q.y),0.)-.018; return d + .006*smoothstep(.62,.7,r)*cos(a*72.); }
float dDisc(vec3 p){ float r=length(p.xy); vec2 q=abs(vec2(r,p.z+.055))-vec2(.44,.03); return length(max(q,0.))+min(max(q.x,q.y),0.)-.012; }
float dMetal(vec3 p){ return min(dRing(p),dDisc(p)); }
float dBack(vec3 p){ p.z+=.31+uE; return rbox(p,vec3(.95,.95,.2),.13); }
vec3 nGlass(vec3 p){ vec2 e=vec2(.0012,0.); return normalize(vec3(dGlass(p+e.xyy)-dGlass(p-e.xyy),dGlass(p+e.yxy)-dGlass(p-e.yxy),dGlass(p+e.yyx)-dGlass(p-e.yyx))); }
vec3 nMetal(vec3 p){ vec2 e=vec2(.0012,0.); return normalize(vec3(dMetal(p+e.xyy)-dMetal(p-e.xyy),dMetal(p+e.yxy)-dMetal(p-e.yxy),dMetal(p+e.yyx)-dMetal(p-e.yyx))); }
vec3 nBack(vec3 p){ vec2 e=vec2(.0012,0.); return normalize(vec3(dBack(p+e.xyy)-dBack(p-e.xyy),dBack(p+e.yxy)-dBack(p-e.yxy),dBack(p+e.yyx)-dBack(p-e.yyx))); }
vec2 sph(vec3 o, vec3 d, float r){ float b=dot(o,d), c=dot(o,o)-r*r, h=b*b-c; if(h<0.) return vec2(1e9,-1e9); h=sqrt(h); return vec2(-b-h,-b+h); }
// 玻璃外面走一步：0 没碰到，1 玻璃，2 金属，3 磨砂板
int outside(vec3 o, vec3 d, out float t){ float R=1.75+uE; vec2 s=sph(o,d,R); t=max(s.x,0.); if(s.y<t) return 0;
  for(int i=0;i<72;i++){ vec3 p=o+d*t; float a=dGlass(p), b=dMetal(p), c=dBack(p), m=min(a,min(b,c)); if(m<.0007) return a==m?1:b==m?2:3; t+=m*.93; if(t>s.y) return 0; } return 0; }
float inside(vec3 o, vec3 d){ float t=.004; for(int i=0;i<44;i++){ float m=-dGlass(o+d*t); if(m<.0006) break; t+=m; } return t; }
float fres(float c, float n){ float r=(n-1.)/(n+1.); r*=r; return r+(1.-r)*pow(1.-c,5.); }
`, FS45 = G45 + `
uniform vec2 uR, uJit; uniform vec3 uCam, uLook; uniform float uF, uSky, uCau; uniform sampler2D uC;
out vec4 O;
// 影棚：位置固定的长条灯（soft 越大越糊），直接看不见，只在反射、折射里出现
float quad(vec3 o, vec3 d, vec3 c, vec3 n, vec3 u, vec2 h, float soft){ float k=dot(d,n); if(abs(k)<1e-4) return 0.; float t=dot(c-o,n)/k; if(t<0.) return 0.; vec3 q=o+d*t-c, v=cross(n,u); vec2 a=abs(vec2(dot(q,u),dot(q,v))); vec2 e=vec2(.05+soft*t); return smoothstep(h.x+e.x,h.x-e.x,a.x)*smoothstep(h.y+e.y,h.y-e.y,a.y); }
vec3 back(vec3 d){ vec2 q=d.xy-vec2(0.,.16); float g=exp(-dot(q*vec2(1.,1.5),q*vec2(1.,1.5))*5.)*smoothstep(.1,-.5,d.z); return vec3(.0035,.005,.009)+vec3(.013,.021,.040)*g*uSky; }
vec3 env(vec3 o, vec3 d, float s){
  vec3 c = back(d);
  c += vec3(1.,.95,.88)*7.5*quad(o,d,vec3(uSweep,1.,4.2),vec3(0.,0.,1.),normalize(vec3(1.,.22,0.)),vec2(.2,4.),s);       // 慢慢扫过的主灯条
  c += vec3(.80,.90,1.)*3.6*quad(o,d,vec3(-4.6,.4,.2),vec3(1.,0.,0.),vec3(0.,0.,1.),vec2(.55,3.),s);
  c += vec3(1.,.86,.72)*3.2*quad(o,d,vec3(4.8,.6,-.8),vec3(1.,0.,0.),vec3(0.,0.,1.),vec2(.4,3.),s);
  c += vec3(.92,.96,1.)*2.6*quad(o,d,vec3(0.,4.6,-.6),vec3(0.,1.,0.),vec3(1.,0.,0.),vec2(2.2,.5),s);
  c += vec3(.25,.45,.95)*1.5*quad(o,d,vec3(0.,-.4,-5.2),vec3(0.,0.,1.),vec3(1.,0.,0.),vec2(3.4,.06),s);
  return c; }
vec3 shadeMetal(vec3 p, vec3 d){                       // p、d 在产品坐标
  vec3 n=nMetal(p), V=d; float r=length(p.xy); bool disc=r<.48;
  vec3 tang=normalize(vec3(-p.y,p.x,0.)+1e-5), rad=normalize(vec3(p.xy,0.)+1e-5); vec3 c=vec3(0.);
  for(int i=-2;i<=2;i++){ vec3 m=normalize(n+rad*float(i)*.075+rad*.02*sin(r*900.)); vec3 rr=reflect(V,m); c+=env(transpose(M)*p,transpose(M)*rr,.10); }
  c=c/5.*(disc?vec3(.80,.82,.86):vec3(.95,.90,.84));
  float ring=smoothstep(.034,.012,abs(r-.405)); c*=1.-.75*ring;
  float a=atan(p.y,p.x); float led=smoothstep(-.3,.1,sin(a*30.))*smoothstep(.022,.012,abs(r-.405));
  float on=smoothstep(uGlow*6.2832-.05,uGlow*6.2832-.15,mod(1.5708-a,6.2832));
  c+=vec3(1.,.46,.12)*led*(on*2.6+.03);
  if(disc){ float tk=smoothstep(.012,.005,abs(length(p.xy-vec2(0.,.33))-.028)); c+=vec3(1.,.5,.15)*tk*uGlow*2.; }
  return c+vec3(.02,.022,.026)*(disc?1.6:1.); }
vec3 shadeBack(vec3 p, vec3 d){ vec3 n=nBack(p), w=transpose(M)*p; vec3 rf=transpose(M)*refract(d,n,1./1.4), rl=transpose(M)*reflect(d,n); float F=fres(max(dot(-d,n),0.),1.45);
  vec3 c=env(w,rf,.55)*.24+env(w,transpose(M)*n,.85)*.11+env(w,rl,.22)*F; float rim=pow(1.-max(dot(-d,n),0.),2.); c=c*vec3(.86,.95,1.)+vec3(.018,.026,.036)+rim*vec3(.10,.15,.21);
  float r=length(p.xy); c+=vec3(1.,.42,.12)*uGlow*.10*exp(-max(r-.4,0.)*5.)*exp(-uE*5.); return c; }
void main(){
  setM(); vec2 uv=(gl_FragCoord.xy+uJit-.5*uR)/min(uR.x,uR.y)*2.; vec3 ww=normalize(uLook-uCam), uu=normalize(cross(ww,vec3(0.,1.,0.))), vv=cross(uu,ww);
  vec3 o=uCam, d=normalize(uv.x*uu+uv.y*vv+uF*ww), thr=vec3(1.), c=vec3(0.); bool in_=false, prim=true, floor_=false;
  for(int b=0;b<12;b++){
    if(!in_){
      vec3 lo=M*(o-vec3(0.,uLift,0.)), ld=M*d; float t; int h=outside(lo,ld,t); float tf=d.y<0.?(FLOOR-o.y)/d.y:1e9; if(tf<0.) tf=1e9;
      if(h==0||tf<t){
        if(tf<40.&&!floor_){ vec3 q=o+d*tf; vec3 cau=texture(uC,q.xz/5.+.5).rgb; float pool=exp(-dot(q.xz-vec2(0.,-.1),q.xz-vec2(0.,-.1))*.42); float dq=length(q.xz), fo=smoothstep(8.5,2.2,dq);
          c+=thr*(1.-fo)*back(vec3(d.x,abs(d.y)*.2,d.z))+thr*fo*(vec3(.004,.006,.010)+cau*pool*vec3(.27,.275,.28)*uCau); float F=.05+.75*pow(1.-max(-d.y,0.),5.); thr*=F*fo; o=q+vec3(0.,.002,0.); d=reflect(d,vec3(0.,1.,0.)); floor_=true; prim=false; if(b>7) break; continue; }
        c+=thr*(prim||floor_?back(d):env(o,d,.012)); break; }
      vec3 p=lo+ld*t;
      if(h==2){ c+=thr*shadeMetal(p,ld); break; }
      if(h==3){ c+=thr*shadeBack(p,ld); break; }
      vec3 n=nGlass(p); float F=fres(max(dot(-ld,n),0.),1.5); vec3 rl=transpose(M)*reflect(ld,n); c+=thr*F*env(transpose(M)*p,rl,.012); thr*=1.-F;
      d=transpose(M)*refract(ld,n,1./uIor); o=transpose(M)*(p-n*.003)+vec3(0.,uLift,0.); in_=true; prim=false;
    } else {
      vec3 lo=M*(o-vec3(0.,uLift,0.)), ld=M*d; float t=inside(lo,ld); vec3 p=lo+ld*t, n=nGlass(p); thr*=exp(-t*vec3(.34,.10,.07)*.55);
      vec3 rf=refract(ld,-n,uIor); if(dot(rf,rf)<.01){ d=transpose(M)*reflect(ld,-n); o=transpose(M)*(p-n*.004)+vec3(0.,uLift,0.); }
      else { float F=fres(max(dot(rf,n),0.),1.5); thr*=1.-F; d=transpose(M)*rf; o=transpose(M)*(p+n*.004)+vec3(0.,uLift,0.); in_=false; }
    }
    if(max(thr.x,max(thr.y,thr.z))<.01) break;
  }
  O=vec4(min(c,vec3(24.))*uTint,1.);
}`, VP45 = G45 + `
uniform float uN; out float vK;
void main(){ setM(); float id=float(gl_VertexID); vec2 cell=vec2(mod(id,uN),floor(id/uN)); vec2 g=(cell+fract(sin(vec2(dot(cell,vec2(127.1,311.7)),dot(cell,vec2(269.5,183.3))))*43758.5453))/uN*2.-1.; vec3 L=vec3(-1.1,5.6,1.7), o=L, tgt=vec3(g.x*2.6,FLOOR,g.y*2.6), d=normalize(tgt-L); bool in_=false; vK=0.; vec2 q=vec2(9.); float w=1.;
  for(int b=0;b<8;b++){
    vec3 lo=M*(o-vec3(0.,uLift,0.)), ld=M*d;
    if(!in_){ float t; int h=outside(lo,ld,t); if(h==0){ float tf=(FLOOR-o.y)/d.y; if(d.y<0.&&tf>0.){ q=(o+d*tf).xz; vK=w; } break; } if(h>1) break; vec3 p=lo+ld*t, n=nGlass(p); w*=1.-fres(max(dot(-ld,n),0.),1.5); d=transpose(M)*refract(ld,n,1./uIor); o=transpose(M)*(p-n*.003)+vec3(0.,uLift,0.); in_=true; }
    else { float t=inside(lo,ld); vec3 p=lo+ld*t, n=nGlass(p), rf=refract(ld,-n,uIor); if(dot(rf,rf)<.01){ d=transpose(M)*reflect(ld,-n); o=transpose(M)*(p-n*.004)+vec3(0.,uLift,0.); } else { d=transpose(M)*rf; o=transpose(M)*(p+n*.004)+vec3(0.,uLift,0.); in_=false; } }
  }
  gl_Position=vec4(q/2.5,0.,1.); gl_PointSize=1.6; }`, FP45 = `#version 300 es
precision highp float; in float vK; uniform vec3 uTint; uniform float uW; out vec4 O; void main(){ O=vec4(uTint*vK*uW,1.); }`, VQ45 = `#version 300 es
void main(){ vec2 p=vec2(gl_VertexID%2,gl_VertexID/2)*4.-1.; gl_Position=vec4(p,0.,1.); }`, FT45 = `#version 300 es
precision highp float; uniform sampler2D uA; uniform float uG; out vec4 O; float h(vec2 p){ return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453); }
void main(){ vec3 c=texelFetch(uA,ivec2(gl_FragCoord.xy),0).rgb*uG; c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14); c=pow(clamp(c,0.,1.),vec3(1./2.2)); O=vec4(c+(h(gl_FragCoord.xy)-.5)/190.,1.); }`, FB45 = `#version 300 es
precision highp float; uniform sampler2D uA; uniform vec2 uD; out vec4 O; void main(){ ivec2 p=ivec2(gl_FragCoord.xy); vec3 c=vec3(0.); float w=0.; for(int i=-3;i<=3;i++){ float k=exp(-float(i*i)*.22); c+=texelFetch(uA,clamp(p+ivec2(uD)*i,ivec2(0),textureSize(uA,0)-1),0).rgb*k; w+=k; } O=vec4(c/w,1.); }`;
scene({
  id: 'C-045', name: '玻璃质感产品', dur: 9.6, still: 8.4,
  text: 'PRISM ONE 一整块玻璃透明磨砂铝环底板合成',
  fonts: ["700 40px 'Noto Sans SC'", "400 40px 'Noto Sans SC'", "400 40px 'Bebas Neue'"],
  init() {
    const s = {}, w = W, h = H, cv = mk(w, h), gl = cv.getContext('webgl2', { preserveDrawingBuffer: true, antialias: false }); gl.getExtension('EXT_color_buffer_float'); gl.getExtension('EXT_float_blend'); gl.getExtension('OES_texture_float_linear');
    const sh = (t, src) => { const o = gl.createShader(t); gl.shaderSource(o, src); gl.compileShader(o); if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(o)); return o; };
    const prog = (v, f) => { const p = gl.createProgram(); gl.attachShader(p, sh(gl.VERTEX_SHADER, v)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, f)); gl.linkProgram(p); if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p)); const u = {}; return { p, set(o) { gl.useProgram(p); for (const k in o) { const l = u[k] ??= gl.getUniformLocation(p, k), x = o[k]; if (typeof x === 'number') gl.uniform1f(l, x); else if (x.tex) { gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, x.tex); gl.uniform1i(l, 0); } else gl[`uniform${x.length}fv`](l, x); } } }; };
    const rt = (w, h, lin) => { const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex); gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA16F, w, h); for (const [a, b] of [[gl.TEXTURE_MIN_FILTER, lin ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_MAG_FILTER, lin ? gl.LINEAR : gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, a, b); const fb = gl.createFramebuffer(); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0); return { tex, fb, w, h }; };
    const P = { main: prog(VQ45, FS45), pho: prog(VP45, FP45), tone: prog(VQ45, FT45), blur: prog(VQ45, FB45) }, A = rt(w, h), C = rt(512, 512, 1), C2 = rt(512, 512, 1), N = +(Q.get('n') || 9), NP = 640;
    // 波长 → 颜色：九个波长加起来是白
    const lam = [...Array(N)].map((_, i) => (i + .5) / N), g = (x, m, q) => Math.exp(-(((x - m) / q) ** 2)), rgb = lam.map(x => [g(x, .16, .24), g(x, .5, .22), g(x, .85, .22)]), sum = [0, 1, 2].map(c => rgb.reduce((a, v) => a + v[c], 0));
    const tint = rgb.map(v => v.map((q, c) => q / sum[c])), bind = r => { gl.bindFramebuffer(gl.FRAMEBUFFER, r ? r.fb : null); gl.viewport(0, 0, r ? r.w : w, r ? r.h : h); }, ior = x => 1.44 + .085 * x;
    gl.bindVertexArray(gl.createVertexArray());
    s.render = (q, gain) => {
      gl.disable(gl.BLEND); bind(C); gl.clearColor(0, 0, 0, 1); gl.clear(gl.COLOR_BUFFER_BIT);
      if (q.uCau > 0) {                                                                 // 光子：红绿蓝各走一遍
        gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
        for (let c = 0; c < 3; c++) { P.pho.set({ ...q.obj, uN: NP, uIor: ior([.12, .5, .88][c]), uTint: [0, 1, 2].map(i => i === c ? 1 : 0), uW: (512 * 5.2 / 5 / NP) ** 2 / 2.56 * 1.02 }); gl.drawArrays(gl.POINTS, 0, NP * NP); }
        gl.disable(gl.BLEND); bind(C2); P.blur.set({ uA: C, uD: [1, 0] }); gl.drawArrays(gl.TRIANGLES, 0, 3); bind(C); P.blur.set({ uA: C2, uD: [0, 1] }); gl.drawArrays(gl.TRIANGLES, 0, 3);
      }
      bind(A); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE);
      const { obj, ...rest } = q;
      for (let i = 0; i < N; i++) { P.main.set({ ...obj, ...rest, uR: [w, h], uC: C, uJit: [((i * .7548777) % 1) - .5, ((i * .5698403) % 1) - .5], uIor: ior(lam[i]), uTint: tint[(i * 4) % N] && tint[i] }); gl.drawArrays(gl.TRIANGLES, 0, 3); }
      gl.disable(gl.BLEND); bind(null); P.tone.set({ uA: A, uG: gain }); gl.drawArrays(gl.TRIANGLES, 0, 3); return cv;
    };
    s.bl = mk(w / 4, h / 4); return s;
  },
  draw(ctx, t, s) {
    const k = SHORT / 1080, shot = t < 2.6 ? 0 : t < 5.5 ? 1 : 2; let q, gain = 1.1;
    const cam = (a, el, r, y = 0) => [Math.sin(a) * Math.cos(el) * r, Math.sin(el) * r + y, Math.cos(a) * Math.cos(el) * r];
    const snap = 5.15, e = t < 2.6 ? 0 : .6 * smooth(2.5, 3.3, t) * (1 - eInCubic(inv(snap - .22, snap, t))), rot = t < 2.6 ? .5 : 0, glow = smooth(snap, snap + 1.1, t);
    const dial = t * .25 + 1.2 * eOutCubic(inv(snap, snap + 1.2, t)), kick = t > snap ? Math.exp(-(t - snap) * 9) * Math.sin((t - snap) * 60) * .025 : 0;
    if (shot === 0) { const p = t / 2.6;                                                 // 贴着棱角看：光线在厚玻璃边里拐弯
      q = { obj: { uE: 0, uRot: lerp(-.55, -.95, p), uTilt: .12, uDial: dial, uGlow: 0, uSweep: lerp(-5.5, 5, p), uLift: 0 }, uCam: LAND ? [lerp(-.2, .35, p), lerp(1.7, 1.25, p), 2.9] : [lerp(-.1, .25, p), lerp(1.7, 1.2, p), 3.5], uLook: [lerp(.1, .2, p), lerp(.5, .28, p), .2], uF: LAND ? 2.7 : 2.3, uSky: 1.1, uCau: 1 };
    } else if (shot === 1) { const p = (t - 2.6) / 2.9;                                   // 三层分开，再合拢
      const a = lerp(LAND ? .98 : .8, LAND ? .72 : .55, eInOutCubic(p));
      q = { obj: { uE: e, uRot: 0, uTilt: 0, uDial: dial, uGlow: glow, uSweep: lerp(4, -4, p), uLift: kick }, uCam: cam(a, .26, LAND ? 7.2 : 9.6), uLook: [0, LAND ? .02 : -.05, 0], uF: LAND ? 3.6 : 4.5, uSky: .8, uCau: 1 };
    } else { const p = (t - 5.5) / 4.1, z = eOutCubic(p);                                  // 落定：整块悬在地面上
      q = { obj: { uE: 0, uRot: lerp(.75, .4, z) - .85 * smooth(6.6, 9.4, t), uTilt: lerp(.16, .04, z), uDial: dial, uGlow: glow, uSweep: lerp(-4.6, 4.8, p), uLift: .12 + .05 * Math.sin(t * 1.7) }, uCam: LAND ? [lerp(1.1, .5, z), lerp(.9, .72, z), 7.4] : [lerp(.8, .3, z), lerp(1.2, .95, z), 9], uLook: LAND ? [-1.3, -.12, 0] : [0, .02, 0], uF: LAND ? 3.9 : 5, uSky: 1, uCau: 1.15 };
    }
    q.uCam = q.uCam.map(Number); const im = s.render(q, gain); ctx.drawImage(im, 0, 0);
    const g = s.bl.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.filter = `blur(${5 * k}px) brightness(.9) contrast(1.5)`; g.drawImage(im, 0, 0, s.bl.width, s.bl.height); g.filter = 'none'; ctx.globalCompositeOperation = 'screen'; ctx.globalAlpha = .3; ctx.drawImage(s.bl, 0, 0, W, H); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over';
    vignette(ctx, .4, .5, '0,0,0');
    if (shot === 1) {                                                                     // 每层一个名字，跟着三维位置走
      const c = q.uCam, l = q.uLook, sub = (a, b) => a.map((v, i) => v - b[i]), nm = a => { const m = Math.hypot(...a); return a.map(v => v / m); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dt = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], ww = nm(sub(l, c)), uu = nm(cr(ww, [0, 1, 0])), vv = cr(uu, ww), pr = p => { const r = sub(p, c), z = dt(r, ww); return [W / 2 + dt(r, uu) / z * q.uF * SHORT / 2, H / 2 - dt(r, vv) / z * q.uF * SHORT / 2]; };
      const al = smooth(3.05, 3.5, t) * (1 - smooth(4.7, 4.92, t));
      [['透明玻璃', [0, .97, .4 + e], -1, 0], ['铝环', [0, .7, -.03], -1, 1], ['磨砂底板', [0, .97, -.31 - e], -1, 2]].forEach(([n, p, sg, i]) => { const [x, y] = pr(p), a = al * smooth(3.05 + i * .14, 3.4 + i * .14, t), top = (LAND ? 110 : 470) * k, lx = x + (i - 1) * (LAND ? 60 : 130) * k; ctx.globalAlpha = a; ctx.strokeStyle = 'rgba(226,236,250,.7)'; ctx.lineWidth = 2 * k; ctx.beginPath(); ctx.moveTo(x, y - 6 * k); ctx.lineTo(lx, top + 22 * k); ctx.stroke(); ctx.fillStyle = '#E8F0FA'; ctx.beginPath(); ctx.arc(x, y - 6 * k, 5 * k, 0, TAU); ctx.fill(); ctx.font = `400 ${(LAND ? 34 : 42) * k}px 'Noto Sans SC'`; ctx.textAlign = 'center'; ctx.fillText(n, lx, top); }); ctx.globalAlpha = 1;
    } else if (shot === 2) {
      const a = smooth(6.5, 7.2, t), x = LAND ? 150 * k : W / 2, y = LAND ? H * .49 : 350 * k; ctx.globalAlpha = a; ctx.textAlign = LAND ? 'left' : 'center'; ctx.fillStyle = '#F2F6FC'; ctx.font = `400 ${(LAND ? 176 : 200) * k}px 'Bebas Neue'`; ctx.fillText('PRISM ONE', x, y + (1 - eOutCubic(a)) * 20 * k);
      ctx.globalAlpha = smooth(6.9, 7.6, t); ctx.fillStyle = '#B9C6D8'; ctx.font = `400 ${(LAND ? 40 : 46) * k}px 'Noto Sans SC'`; ctx.fillText('三层合成一整块玻璃', x + (LAND ? 6 * k : 0), y + (LAND ? 74 : 86) * k); ctx.globalAlpha = 1;
    }
  }
});
