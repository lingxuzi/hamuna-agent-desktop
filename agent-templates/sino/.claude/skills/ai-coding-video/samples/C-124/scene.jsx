// C-124 平板黑板马克笔：手写笔画出浏览器与服务器，推近看锁扣合，跟随密文到达，最后用红箭头标出 HTTPS 的作用。
// 风格提示词：用平板黑板马克笔风格：纯黑数位画板，3–6 px 圆头单线笔画带轻微手抖，按说话的速度一笔笔画出来，一支数位笔尖始终跟着笔头，白、蓝、绿、黄、红五色各有固定含义，手写标签，红色实心箭头像图章一样盖下，每块板只长一张图，只配人声。
// 题材：手绘与绘画 · 适合：技术原理、安全漏洞讲解、计算机科普
//
// Remotion 的许可证：个人、3 人以内的公司和非营利组织免费；更大的公司要向 Remotion 买授权。
// 见 https://www.remotion.dev/docs/license 。本仓库只用它出样片，没有商业用途。
import React from 'react';
import { useCurrentFrame, useVideoConfig, AbsoluteFill } from 'remotion';

export const id = 'C-124';
export const name = '平板黑板马克笔';
export const dur = 7;
export const fps = 30;
export const still = 6.4;

const C = { ink: '#F2F2F2', blue: '#5AA9FF', green: '#5BD6A0', yellow: '#FFD24A', red: '#FF5B5B' };

// 固定种子的随机数：手抖也要每次一样
const h1 = n => { let x = Math.sin(n * 127.1) * 43758.5453; return x - Math.floor(x); };

// 一条带手抖的折线：从 (x0,y0) 到 (x1,y1)，沿途按 seed 抖一点
function wob(pts, seed, amp = 3) {
  return pts.map(([x, y], i) => [x + (h1(seed + i * 7.3) - .5) * amp * 2, y + (h1(seed + i * 3.1 + 99) - .5) * amp * 2]);
}
const toPath = pts => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${x.toFixed(1)},${y.toFixed(1)}`).join(' ');
const len = pts => pts.reduce((s, p, i) => i ? s + Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]) : 0, 0);

// 矩形框（四角略过头，像手画的）
function boxPts(x, y, w, h, seed) {
  const o = 6;
  return wob([[x - o, y], [x + w, y], [x + w, y + h], [x, y + h], [x, y - o]], seed, 2.5);
}
function roundPts(cx, cy, r, seed, n = 30) {
  return wob(Array.from({ length: n + 3 }, (_, k) => {
    const a = k / n * Math.PI * 2 - Math.PI / 2;
    return [cx + Math.cos(a) * r, cy + Math.sin(a) * r * .92];
  }), seed, 2);
}

// 一笔：t0 秒开始，d 秒画完；返回 {path 元素, 笔尖位置或 null}
function Stroke({ pts, t, t0, d, color = C.ink, w = 5, fill = 'none', dash = null }) {
  const p = Math.max(0, Math.min(1, (t - t0) / d));
  if (p <= 0) return null;
  const L = len(pts) + 1;
  return <path d={toPath(pts)} fill={fill} stroke={color} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round"
    strokeDasharray={dash || L} strokeDashoffset={dash ? 0 : L * (1 - p)} opacity={dash && p < 1 ? p : 1} />;
}
function tipOf(list, t) {                                     // 笔尖：正在画的那一笔走到哪了
  for (const s of list) {
    const p = (t - s.t0) / s.d;
    if (p >= 0 && p < 1) {
      const L = len(s.pts) * p; let acc = 0;
      for (let i = 1; i < s.pts.length; i++) {
        const seg = Math.hypot(s.pts[i][0] - s.pts[i - 1][0], s.pts[i][1] - s.pts[i - 1][1]);
        if (acc + seg >= L) { const k = (L - acc) / seg; return [s.pts[i - 1][0] + (s.pts[i][0] - s.pts[i - 1][0]) * k, s.pts[i - 1][1] + (s.pts[i][1] - s.pts[i - 1][1]) * k]; }
        acc += seg;
      }
      return s.pts[s.pts.length - 1];
    }
  }
  return null;
}


export const Scene = () => {
  const t = useCurrentFrame() / fps;
  const {width: W, height: H} = useVideoConfig();
  const wide = W > H, mx = W / 2, my = H / 2;
  const ease = (start, d) => {
    const u = Math.min(1, Math.max(0, (t-start)/d));
    return u*u*(3-2*u);
  };
  const bx = wide ? -604 : 0, by = wide ? 0 : -458;
  const sx = -bx, sy = -by;
  const S = [];
  const add = (pts, t0, d, color, w=6) => S.push({pts,t0,d,color,w});
  const {blue,green,yellow,red,ink} = C;
  add(wob([[-265,-12],[0,-16],[263,-11]],33),.09,.23,ink);
  add(boxPts(bx-208, by-130,416,260,1),.33,.41,blue);
  add(wob([[bx-208,by-77],[bx+208,by-77]],21),.74,.13,blue);
  for (let i=0;i<3;i++)
    add(roundPts(bx-178+i*31,by-103,7,i+7,12),.88+i*.055,.05,blue,4);
  add(boxPts(sx-208,sy-130,416,260,5),1.06,.37,green);
  for (let j of [-1,1]) {
    add(wob([[sx-185,sy+77*j],[sx+185,sy+77*j]],j+3),j<0?1.43:1.57,.13,green);
    for (let i=0;i<3;i++) add(roundPts(sx+110+i*31,sy+103*j,6,61+i,12),1.71+i*.05,.05,green,4);
  }
  // 竖版改走纵向的线，将节点标签移到两侧。
  const at = n => wide ? [n,0] : [0,n];
  const arrow = (a,b,t0) => {
    const [x,y]=at(b-24);
    add(wob([at(a),at(b)],a),t0,.2,yellow);
    add(wob([wide?[x,-17]:[-17,y],at(b),wide?[x,17]:[17,y]],b),t0+.2,.1,yellow);
  };
  arrow(wide?-362:-300,wide?-146:-157,1.87);
  add(boxPts(-107,-45,214,161,4),2.24,.37,yellow,7);
  const curve = Array.from({length:21},(_,i)=>[-63*Math.cos(i*Math.PI/20),-82-62*Math.sin(i*Math.PI/20)]);
  add(wob([[-63,-45],...curve,[63,-45]],39,1.3),2.63,.31,yellow,9);
  add(roundPts(0,17,18,59),2.95,.13,ink,9);
  add([[0,37],[1,68]],3.08,.09,ink,11);
  arrow(wide?146:154,wide?365:299,3.56);
  const noteY=wide?401:786;
  add(wob([[-337,noteY+34],[-20,noteY+26],[337,noteY+32]],18),5.08,.32,red);
  add(wob([[222,noteY+55],[385,noteY+47]],56),5.41,.16,red,4);
  const tip=tipOf(S,t);
  const label=(x,y,msg,c,size,start=0)=>(
    <text x={x} y={y} textAnchor="middle" fill={c} fontSize={size}
      fontFamily='"Kaiti SC","STKaiti","KaiTi","Noto Sans SC",sans-serif' fontWeight="bold"
      opacity={ease(start,.16)}>{msg}</text>
  );
  const detail=ease(1.95,.44)-ease(3.23,.42);
  const zoom=1+(wide?1.20:.93)*detail+
    (wide?.80:.19)*(ease(3.5,.32)-ease(4.64,.41))+.024*ease(5,2);
  const follow=ease(3.5,.38)-ease(4.61,.42);
  const lockX=wide?0:260, lockY=wide?-257:-83;
  const stamp=ease(4.80,.25);
  const transit=ease(3.81,.61);
  const [dx,dy]=at((wide?149:160)+transit*(wide?224:134));
  return (
    <AbsoluteFill style={{backgroundColor:'#08090b'}}>
      <svg width={W} height={H}>
        <defs><pattern id="grid" width="72" height="72" patternUnits="userSpaceOnUse">
          <path d="M72 0H0V72" fill="none" stroke="#fff" strokeOpacity=".07" strokeWidth="2"/>
        </pattern></defs>
        <rect width={W} height={H} fill="url(#grid)" />
        <g transform={'translate('+mx+' '+my+') scale('+zoom+') translate('+(-sx*.54*follow)+' '+(-sy*.5*follow-(wide?32:0)*detail)+')'}>
          <g opacity={1-ease(1.85,.16)+ease(4.96,.19)}>
            {label(0,wide?-352:-747,'请求为什么要加锁？',ink,92,-.12)}
            <g transform={'translate(0 '+(wide?-307:-696)+')'}><Stroke {...S[0]} t={t}/></g>
          </g>
          {S.slice(1).map((s,i)=><Stroke key={i} {...s} t={t}/>)}
          <g opacity={1-ease(1.93,.21)+ease(4.88,.19)}>
            {label(bx+(wide?0:-336),by+(wide?-179:12),'浏览器',blue,66,.42)}
            {label(bx,by+59,'你好',ink,87,.84)}
          </g>
          <g opacity={1-ease(1.93,.21)+ease(3.5,.22)}>
            {label(sx+(wide?0:336),sy+(wide?-179:12),'服务器',green,66,1.09)}
            {label(sx,sy+30,'你好',ink,87,4.35)}
          </g>
          {wide ? label(0,202,'传输加密',yellow,63,2.63) :
            <>{label(-194,-21,'传输',yellow,54,2.63)}{label(-194,42,'加密',yellow,54,2.69)}</>}
          {t>3.8 && t<4.47 && <g transform={'translate('+dx+' '+dy+')'} opacity={1-ease(4.32,.15)}>
            <rect x="-86" y="-37" width="172" height="74" rx="11" fill={yellow}/>
            <text y="16" textAnchor="middle" fontFamily="monospace" fontSize="53" fontWeight="bold">#7%&amp;</text>
          </g>}
          {stamp>0 && <g transform={'translate('+lockX+' '+lockY+') scale('+(1.55-.55*stamp)+')'} opacity={stamp}>
            {label(wide?164:0,wide?41:0,'HTTPS',red,74,4.54)}
            <path transform={wide?'translate(32 44) rotate(128)':'translate(-24 41) rotate(157)'}
              d="M-14 -10H60V-31L114 0L60 31V10H-14Z" fill={red}/>
          </g>}
          {label(0,noteY,'传输途中看不到明文',ink,83,4.9)}
          {tip && <g transform={'translate('+tip[0]+' '+(tip[1]+(t<.33?(wide?-307:-696):0))+')'}>
            <path d="M0 0L15 42L56 106L77 89L35 25Z" fill="#d6d8dc"/>
            <circle r="6" fill="white"/>
          </g>}
        </g>
      </svg>
    </AbsoluteFill>
  );
};
