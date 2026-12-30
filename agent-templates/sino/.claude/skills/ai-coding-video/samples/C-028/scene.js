// C-028 黏土定格：三团黏土滚入压出五官，小家伙追着斑点蛋跳过花丛，蛋壳裂开，小鸟跟着一起起跳。
function clayBlob(ctx, pts, color, fr, seed, light = [-.35, -.45]) {
  const j = pts.map((p, i) => [p[0] + (hash2(fr + seed, i) - .5) * 3.5, p[1] + (hash2(i, fr + seed * 3) - .5) * 3.5]);
  const xs = j.map(p => p[0]), ys = j.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys), cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, r = Math.max(x1 - x0, y1 - y0) / 2;
  const path = new Path2D(); j.forEach((p, i) => { const q = j[(i + 1) % j.length]; const m = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; if (i === 0) path.moveTo(m[0], m[1]); else path.quadraticCurveTo(p[0], p[1], m[0], m[1]); });
  const p0 = j[0], q0 = j[1]; path.quadraticCurveTo(p0[0], p0[1], (p0[0] + q0[0]) / 2, (p0[1] + q0[1]) / 2); path.closePath();
  ctx.fillStyle = color; ctx.fill(path);
  ctx.save(); ctx.clip(path);
  const g = ctx.createRadialGradient(cx + light[0] * r, cy + light[1] * r, r * .05, cx, cy, r * 1.3);
  g.addColorStop(0, 'rgba(255,255,255,.45)'); g.addColorStop(.45, 'rgba(255,255,255,0)'); g.addColorStop(.8, 'rgba(60,20,10,.12)'); g.addColorStop(1, 'rgba(60,20,10,.35)');
  ctx.fillStyle = g; ctx.fillRect(x0 - 10, y0 - 10, x1 - x0 + 20, y1 - y0 + 20);
  ctx.strokeStyle = 'rgba(40,20,10,.10)'; ctx.lineWidth = 1.5; const fx = cx + (hash1(seed) - .5) * r, fy = cy + (hash1(seed + 1) - .5) * r;
  for (let k = 1; k < 9; k++) { ctx.beginPath(); ctx.ellipse(fx, fy, k * 6, k * 4.5, seed, .3, 5.6); ctx.stroke(); }
  ctx.restore();
  return path;
}
function blobPts(cx, cy, rx, ry, n = 22, wob = .04, seed = 0) { const p = []; for (let i = 0; i < n; i++) { const a = i / n * TAU; const k = 1 + wob * Math.sin(a * 3 + seed) + wob * .5 * Math.sin(a * 5 + seed * 2); p.push([cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k]); } return p; }
scene({
  id: 'C-028', name: '黏土定格', dur: 6.5, still: 5.87,
  fonts: [],
  draw(ctx, t, s, f) {
    const tt = stepT(t, 12), fr = Math.floor(t * 12);
    // 构图：竖屏沿用原版；横屏地面压低到画面下部，太阳去右上、云去左上，两朵花分到两边，小家伙在中间跳
    const P = LAND ? { sun: [1500, 260], cl: [[380, 230, 1], [640, 340, .7]], gy: 820, fl: [[360, 790], [1560, 780]], hx: 960, dy: -310 }
                   : { sun: [820, 470], cl: [[250, 430, 1], [420, 560, .7]], gy: 1130, fl: [[170, 1100], [930, 1090]], hx: 540, dy: 0 };
    const [ux, uy] = P.sun;
    const bg = ctx.createLinearGradient(0, 0, 0, H); bg.addColorStop(0, '#F6E2CC'); bg.addColorStop(1, '#E9B59A'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // sun + rays
    ctx.save(); ctx.translate(ux, uy); ctx.rotate(tt * .5);
    for (let k = 0; k < 9; k++) { ctx.save(); ctx.rotate(k / 9 * TAU); clayBlob(ctx, blobPts(0, -150, 18, 34, 12, .08, k), '#F7B544', fr, 20 + k); ctx.restore(); }
    ctx.restore(); clayBlob(ctx, blobPts(ux, uy, 100, 100, 26, .03, 1), '#F59E42', fr, 3);
    ctx.fillStyle = '#6B3A1E'; ctx.beginPath(); ctx.arc(ux - 30, uy - 10, 9, 0, TAU); ctx.arc(ux + 30, uy - 10, 9, 0, TAU); ctx.fill();
    // clouds
    P.cl.forEach(([x, y, sc], k) => { const dx = Math.sin(tt * .8 + k) * 20; for (let i = 0; i < 3; i++) clayBlob(ctx, blobPts(x + dx + (i - 1) * 60 * sc, y - (i === 1 ? 26 : 0) * sc, 62 * sc, 48 * sc, 16, .05, i), '#FBF6EE', fr, 40 + i + k * 5); });
    // 每秒 12 格。起跳前压扁，落地时脚底与凹痕始终贴合。
    const hops = [[1.58,2.25,186,-170,52],[2.5,3.24,262,52,-128],[5.33,6.05,220,-128,-128]];
    // 先在近景压出身体，再按上左右眼。镜头随第二次起跳移向蛋壳。
    const sculpt=1-smooth(1.15,1.65,tt), crack=smooth(2.96,3.5,tt)*(1-smooth(4.65,5.23,tt));
    const z=1+(LAND?1.12:.69)*sculpt+(LAND?1.13:.30)*crack;
    const aim=P.hx-170*sculpt+(LAND?120:86)*crack;
    ctx.save();ctx.translate(W/2,H/2);ctx.scale(z,z);
    ctx.translate(-aim,-lerp(H/2,P.gy-116,sculpt+crack));
    let air=0, land=0, hx=P.hx, dip=0;
    for (const [up,down,height,a,b] of hops) {
      const u=inv(up,down,tt), dt=tt-down;
      hx+=a === -170 ? lerp(a,b,u) : (b-a)*u;
      air+=height*4*u*(1-u);
      land+=smooth(up-.24,up-.08,tt)*(1-smooth(up-.08,up+.08,tt))*.65;
      if (dt>=0) {
        land+=Math.exp(-dt*7)*Math.cos(dt*19);
        dip+=Math.exp(-dt*2.8)*(height>300 ? 1 : .58);
      }
    }
    const ground=x=>P.gy+Math.sin(x*.006)*40+dip*40*Math.exp(-(((x-hx)/124)**2));
    // ground
    ctx.save(); ctx.shadowColor = 'rgba(80,30,10,.25)'; ctx.shadowBlur = 40; ctx.shadowOffsetY = -6;
    const gp = []; for (let x = -60; x <= W + 60; x += 60) gp.push([x, ground(x)]); gp.push([W + 390, H+570], [-390, H+570]);
    clayBlob(ctx, gp, '#7FBF6A', fr, 7, [-.2, -.9]); ctx.restore();
    // flowers
    P.fl.forEach(([x, y], k) => {
      ctx.strokeStyle = '#4E9A45'; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(x, y + 30); ctx.quadraticCurveTo(x + 20, y - 60, x, y - 120 + Math.sin(tt * 4 + k) * 6); ctx.stroke();
      for (let p = 0; p < 5; p++) { const a = p / 5 * TAU + k; clayBlob(ctx, blobPts(x + Math.cos(a) * 40, y - 130 + Math.sin(a) * 40, 30, 30, 12, .06, p), k ? '#9B8CE8' : '#F27D72', fr, 60 + p + k * 7); }
      clayBlob(ctx, blobPts(x, y - 130, 24, 24, 12, .04, 3), '#FFD24D', fr, 70 + k);
    });
    const molded=smooth(.35,.82,tt);
    if(tt<.59){
      for(let i=-1;i<=1;i++){
        const u=smooth(.02,.58,tt), x=hx+i*(205-155*u);
        clayBlob(ctx,blobPts(x,ground(x)-42-54*Math.sin(Math.PI*u),i?54:102,i?54:80),i===0?'#F08BA0':i<0?'#EE7089':'#FFB5BB',fr,i+42);
      }
    }
    if(tt>=.56){
      const sy=(.48+.52*eOutBack(molded))-.29*land+.12*Math.min(1,air/100), sx=1/Math.sqrt(sy);
      const foot=ground(hx)+42, hy=foot-140*sy-air;
      ctx.fillStyle='rgba(60,40,20,'+(.34-air*.00062)+')';
      ctx.beginPath(); ctx.ellipse(hx,foot,135*sx-air*.13,26+dip*9,0,0,TAU);ctx.fill();
      if (dip>0) {
        ctx.save();ctx.globalAlpha=Math.min(1,dip*1.7);
        for(let k=0;k<4;k++) {
          ctx.strokeStyle=k%2?'#568045':'#B6D887';ctx.lineWidth=3;
          ctx.beginPath();ctx.ellipse(hx,foot,150+k*6,24+k*4,0,.2,Math.PI-.2);ctx.stroke();
        }
        ctx.restore();
      }
      ctx.save(); ctx.translate(hx, hy); ctx.scale(sx, sy);
      clayBlob(ctx, blobPts(-60, 118, 40, 22, 12), '#E0707E', fr, 80); clayBlob(ctx, blobPts(60, 118, 40, 22, 12), '#E0707E', fr, 81);
      clayBlob(ctx, blobPts(0, 0, 150, 135, 30, .03, 5), '#F08BA0', fr, 9);
      ctx.save(); ctx.translate(-64,-88);ctx.rotate(-.5);
      for(let i=1;i<=8;i++) {
        ctx.strokeStyle=i%2?'#ad526a55':'#ffe0da80';ctx.lineWidth=2;
        ctx.beginPath();ctx.ellipse(0,0,5*i,3.1*i,0,2.9,6.6);ctx.stroke();
      }
      ctx.restore();
      [[-52, -20], [52, -20]].forEach(([x, y], k) => {
        if(tt<.8+.17*k)return;
        ctx.save();ctx.translate(x,y);ctx.scale(1,tt>3.5&&tt<3.67?.16:1);ctx.translate(-x,-y);
        clayBlob(ctx, blobPts(x, y, 34, 38, 14), '#FFFFFF', fr, 90 + k); clayBlob(ctx, blobPts(x + 6, y + 8, 16, 18, 10), '#2B1B1B', fr, 95 + k); ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x + 12, y + 2, 5, 0, TAU); ctx.fill();ctx.restore(); });
      if(tt>1.1){
        clayBlob(ctx, blobPts(-95, 40, 24, 14, 10), '#F5657E', fr, 100); clayBlob(ctx, blobPts(95, 40, 24, 14, 10), '#F5657E', fr, 101);
        ctx.strokeStyle = '#5A2230'; ctx.lineWidth = 9; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(0, 40, 26, .3, Math.PI - .3); ctx.stroke();
      }
      ctx.restore();
    }
    // 小球滚入，草地上先出现斑点和裂缝，再露出雏鸟。
    if(tt>=1.52){
      const roll=smooth(1.52,3.23,tt);
      const ex=P.hx+lerp(LAND?620:465,175,roll)+93*Math.sin(roll*TAU);
      const ey=ground(ex)-66-52*Math.abs(Math.sin(roll*TAU*2));
      const open=eOutBack(inv(3.85,4.58,tt)), hop=inv(5.38,6.08,tt);
      const bob=4*hop*(1-hop)*168;
      ctx.fillStyle='#54382140';ctx.beginPath();ctx.ellipse(ex,ey+111,105-bob*.19,19,0,0,TAU);ctx.fill();
      ctx.save();ctx.translate(ex,ey-bob);
      ctx.rotate((roll-1)*5+Math.sin(fr*2)*.12*smooth(3.3,3.51,tt)*(1-smooth(3.94,4.13,tt)));
      const ball=(x,y,rx,ry,c,i)=>clayBlob(ctx,blobPts(x,y,rx,ry,19,.055,i),c,fr,140+i);
      if(open>0){
        ctx.save();ctx.translate(0,109-97*open);ctx.scale(open,open);
        for(const side of [-1,1]) ball(37*side,87,27,14,'#EF8341',side+3);
        ball(0,0,101,94,'#FFD24D',1);
        for(const side of [-1,1]){
          ball(89*side,16+Math.cos(tt*17)*16,31,46,'#F5A338',side+5);
          ball(35*side,-18,12,16,'#39212B',9);
          ball(35*side-3,-23,4,5,'#FFFFFF',10);
        }
        ball(-9,-94,12,28,'#FEB432',12);ball(9,-93,13,20,'#FEB432',13);
        ball(0,11,24,14,'#F2762E',14);
        ctx.restore();
      }
      const edge='M-120 1 L-67 -13 L-38 17 L-4 -14 L32 18 L70 -16 L116 3';
      for(const sign of [-1,1]){
        ctx.save();ctx.translate(sign*open*146,sign<0?-154*open:40*open);ctx.rotate(sign*open*1.4);
        ctx.globalAlpha=1-smooth(4.33,4.92,tt);
        ctx.clip(new Path2D(edge+'V'+sign*149+'H-120Z'));
        ball(0,0,94,113,'#97D6D3',15);
        for(let i=0;i<7;i++)ball(Math.sin(13*i)*63,(i-3)*27,14,12,'#407E90',i+21);
        ctx.restore();
      }
      if(tt>=3.5&&tt<3.92){
        ctx.strokeStyle='#5B4038';ctx.lineWidth=6;
        ctx.save();ctx.beginPath();ctx.rect(-90,-36,smooth(3.45,3.87,tt)*180,72);ctx.clip();
        ctx.stroke(new Path2D(edge));ctx.restore();
      }
      ctx.restore();
      if(tt>=5.41){
        const u=inv(5.41,6.49,tt);
        ctx.save();ctx.translate(P.hx,P.gy-420-130*u);
        ctx.scale(.2+.9*Math.sin(u*2.4),.2+.9*Math.sin(u*2.4));
        clayBlob(ctx,[[0,40],[-65,-17],[-35,-61],[0,-26],[36,-61],[65,-17]],'#F06075',fr,201);ctx.restore();
      }
    }
    ctx.restore();
    // warm studio light falloff
    vignette(ctx, .35, .4, '90,40,20');
  }
});
