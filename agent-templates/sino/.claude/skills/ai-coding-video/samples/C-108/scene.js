// C-108 等距绘本：街区鸟瞰跟着列车进站，翻开雨棚后分批下车、排队进门，车窗里出现乘客，列车沿高架驶离。
// 风格提示词：用等距绘本风格：30° 真等距、满出画框的一处真实场所（站台、闸机、路口），只用三色阶平涂、无描边无阴影，背对镜头的无脸小人按规则依次走动，屋顶像纸翻页一样掀开，衬线大字一个字一个字落在地面上，配柔和的立式钢琴和颤音琴。
// 题材：信息讲解与产品发布 · 适合：公共礼仪、排队规则、生活常识
scene({
  id: 'C-108', name: '等距绘本', dur: 7.5, still: 3.45,
  text: '先下后上',
  fonts: ["900 200px 'Noto Serif SC'"],
  draw(ctx, clock, s) {
    const t=(clock-1.03)*1.4;
    const wide=1-smooth(.92,1.83,clock)+smooth(5.49,6.58,clock);
    const train=22*(1-eOutCubic(inv(0,1.38,clock)))-44*inv(5.63,7.62,clock)**2;
    const u = SHORT / 1080, S = u * (LAND ? 84 : 92)*lerp(1,LAND?.52:.41,wide), C = Math.cos(Math.PI / 6), Sn = .5;
    const ox = W * lerp(LAND?.42:.4,.46,wide) + 110*wide*smooth(5.8,7.48,clock), oy = H * lerp(LAND?.48:.5,.54,wide);
    const P = (x, y, z) => [ox + (x - y) * C * S, oy + ((x + y) * Sn - z) * S];
    const poly = (pts, col) => { ctx.fillStyle = col; ctx.beginPath(); pts.forEach((q, i) => i ? ctx.lineTo(...P(...q)) : ctx.moveTo(...P(...q))); ctx.closePath(); ctx.fill(); };
    const box = (x0, x1, y0, y1, z0, z1, [a, b, c]) => {
      poly([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], b);   // 正面（+y）
      poly([[x1, y0, z0], [x1, y1, z0], [x1, y1, z1], [x1, y0, z1]], c);   // 侧面（+x）
      poly([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], a);   // 顶面
    };
    ctx.fillStyle = '#C9D9D6'; ctx.fillRect(0, 0, W, H);
    // 街区采用与站台相同的投影，楼窗和车道也在地面坐标系中。
    box(-48,48,-38,40,-1.5,-1,['#9cb3ae','#788e8d','#799499']);
    const block=(x,y,n,i)=>{
      const pal=i%2?['#F2D3A5','#dc9a73','#b97756']:['#f9ecda','#d3c9b8','#b9aa96'];
      const z=n*1.16;
      box(x,x+4,y,y+3.75,-1,z,pal);
      for(let j=0;j<n;j++)for(let k=0;k<3;k++){
        const a=x+.42+1.15*k, b=y+.38+1.15*k,h=j*1.16-.48;
        poly([[a,y+3.75,h],[a+.74,y+3.75,h],[a+.74,y+3.75,h+.65],[a,y+3.75,h+.65]],(i+j+k)%7?'#658994':'#ffde81');
        poly([[x+4,b,h],[x+4,b+.71,h],[x+4,b+.71,h+.65],[x+4,b,h+.65]],'#537480');
      }
      box(x+.4,x+1.6,y+.7,y+1.9,z,z+.55,['#f9ead4','#bbb6aa','#969c94']);
    };
    for(let row=0;row<2;row++)for(let i=-6;i<=5;i++)block(i*5.6,-19+row*6,2+Math.floor(hash2(i,row+11)*6),i+row);
    const road=['#7e9093','#738589','#46596a'];
    box(-45,45,-8.8,-6.4,-1,-.96,road);
    for(let i=-12;i<12;i++){
      box(i*3,i*3+1.62,-7.62,-7.49,-.96,-.94,['#fff6e0','#eee','#eee']);
      if(i%3===0){
        const x=i*3+(clock*2.3)%9;
        box(x,x+1.9,-8.65,-7.88,-.92,-.49,['#FFE18C','#dd8454','#bd7557']);
        box(x+.42,x+1.41,-8.62,-7.9,-.49,-.14,['#fff9e7','#bcdde5','#7da2ac']);
      }
    }
    box(-44,44,-6,-3.4,-1,-.52,['#7e8e8f','#526965','#46596a']);
    for(let i=-39;i<39;i++)box(i,i+.24,-6,-3.4,-.52,-.46,['#596f6d','#455','#46596a']);
    for(const y of [-5.52,-4.1])box(-44,44,y,y+.16,-.46,-.21,['#dadbc7','#566','#444']);
    box(-16, 16, -3.4, 10, -.8, 0, ['#EFE4CF', '#D8C7A8', '#C2AE8C']);
    // 街边花坛、行道树和站前斑马线
    box(-44,44,10,14,-1,-.93,road);
    for(let i=0;i<8;i++)box(-2,2,10+i*.5,10.24+i*.5,-.93,-.91,['#fff5e4','#eed','#ddd']);
    for(let i=-5;i<=4;i++){
      block(i*5.3,16,2+Math.floor(hash1(i+19)*4),i);
      if(Math.abs(i)<2)continue;
      const x=i*3;
      box(x,x+.26,8,8.33,0,1.5,['#c47e48','#976448','#6e5141']);
      box(x-.61,x+.82,7.45,8.86,1,2.74,['#95b985','#699c76','#478065']);
    }
    poly([[-16, -2.9, 0], [16, -2.9, 0], [16, -2.5, 0], [-16, -2.5, 0]], '#EDBB4C');   // 黄色盲道
    for (let i = 0; i < 4; i++) poly([[-.5, 1.6 + i * 1.3, 0], [.5, 1.6 + i * 1.3, 0], [.5, 1.9 + i * 1.3, 0], [-.5, 1.9 + i * 1.3, 0]], '#DCCBAE');   // 排队线
    // 地面大字
    '先下后上'.split('').forEach((ch, i) => {
      const t0 = [1.06,1.32,2.78,3.04][i], p = inv(t0, t0 + .35, t); if (p <= 0) return;
      const z = (1 - eOutCubic(p)) * 5, [ex, ey] = P(1.3 + i * 1.82, LAND ? 3.74 : 4.2, z);
      ctx.save(); ctx.globalAlpha = Math.min(1, p * 3); ctx.translate(ex, ey); ctx.transform(C * S / 120, Sn * S / 120, -C * S / 120, Sn * S / 120, 0, 0);
      ctx.fillStyle = '#C0533F'; ctx.font = "900 200px 'Noto Serif SC'"; ctx.textAlign = 'center'; ctx.fillText(ch, 0, 0); ctx.restore();
    });
    // 列车：正面开窗，车门滑开
    ctx.save();ctx.translate(train*C*S,train*Sn*S);
    for(const wx of [-13,-10,-6,2,8,12])box(wx,wx+1,-5.9,-3.55,-.22,.24,['#577489','#334a59','#2b4653']);
    box(-16, 16, -6, -3.4, .2, 3, ['#E7EEF0', '#6C9BB3', '#4E7E96']);
    poly([[-16, -3.4, 2.4], [16, -3.4, 2.4], [16, -3.4, 2.6], [-16, -3.4, 2.6]], '#EDBB4C');
    for (const wx of [-14,-10,-6, 3, 7, 11]) poly([[wx, -3.4, 1.3], [wx + 2.4, -3.4, 1.3], [wx + 2.4, -3.4, 2.1], [wx, -3.4, 2.1]], '#A9CBDA');
    for(let i=0;i<6;i++){
      const [x,y]=P([-13,-9,-5,4,8,12][i],-3.4,1.69);
      if(t>4.1+.33*i){
        ctx.fillStyle='#384357';ctx.beginPath();ctx.arc(x,y,.23*S,0,TAU);ctx.fill();
        ctx.fillStyle=['#3e4c6b','#d9674c','#5e8c61','#8c6ba8','#e0a33e','#3e4c6b'][i];
        ctx.fillRect(x-.24*S,y+.17*S,.48*S,.22*S);
      }
    }
    const op = (eInOutCubic(inv(.7,1.1,t))-eInOutCubic(inv(5.92,6.38,t)))*.79;
    poly([[-.8, -3.4, .2], [.8, -3.4, .2], [.8, -3.4, 2.3], [-.8, -3.4, 2.3]], '#2F4B5C');
    poly([[-.8 - op, -3.4, .2], [-op, -3.4, .2], [-op, -3.4, 2.3], [-.8 - op, -3.4, 2.3]], '#8FB6C9');
    poly([[op, -3.4, .2], [.8 + op, -3.4, .2], [.8 + op, -3.4, 2.3], [op, -3.4, 2.3]], '#8FB6C9');
    ctx.restore();
    // 小人：沿折线走，按 x+y 排序
    const path = (pts, d) => { for (let i = 1; i < pts.length; i++) { const [a, b] = [pts[i - 1], pts[i]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); if (d <= l) return [lerp(a[0], b[0], d / l), lerp(a[1], b[1], d / l)]; d -= l; } return pts[pts.length - 1]; };
    const items = [];
    for (const gx of [-5,-2.6,1.4,3.8]) items.push({ k:gx+1.2, f:()=>{
      box(gx,gx+.96,.48,1.23,0,.79,['#9DB9BF','#63808D','#3F606B']);
      box(gx+.18,gx+.78,.66,1.04,.79,.83,[t>2.78?'#AAE090':'#FFCC71','#547988','#547988']);
    }});
    const COL = ['#3E4C6B', '#D9674C', '#5E8C61', '#8C6BA8', '#E0A33E', '#3E4C6B'];
    const man = (x, y, c, ph, a) => items.push({ k: x + y, f: () => {
      const [px, py] = P(x, y, 0), b = Math.abs(Math.sin(ph)) * 4 * u; ctx.globalAlpha = a;
      ctx.fillStyle='#35485b';
      for(const sd of [-1,1])ctx.fillRect(px+sd*.13*S-.06*S,py-.26*S,.12*S,.26*S+sd*Math.sin(ph)*5*u); ctx.fillStyle = c; rr(ctx, px - .3 * S, py - 1.22 * S - b, .6 * S, 1.04 * S, .28 * S); ctx.fill();
      ctx.fillStyle = '#3A2E2A'; ctx.beginPath(); ctx.arc(px, py - 1.48 * S - b, .27 * S, 0, TAU); ctx.fill(); ctx.globalAlpha = 1;
    } });
    // 先下：两人从车门出来走向右前方
    [0, 1].forEach(i => { const d = (t - 1.06 - i * .48) * 3.62; if (d < 0) return; const [x, y] = path([[0, -4], [0, -2], [9, 0], [16, 1]], d); man(x, y, COL[4 + i], d * 2.4, clamp(d * 3)); });
    // 后上：排队的人等前两人走开后依次进门
    const Q = [[0, 13], [0, 1.6], [0, -4.2]];
    for (let i = 0; i < 6; i++) {
      const d0 = 11.4 - i * 1.3, d = d0 + Math.max(0, t - 2.88) * 3.83, ok = d < 15.6 + .5;
      if (!ok) continue;
      const [x,y]=path(Q,Math.min(d,16.4)); man(x,y,COL[i], t>2.88 ? d*2.4 : 0,1-smooth(15.8,16.1,d));
    }
    items.sort((a, b) => a.k - b.k).forEach(o => o.f());
    // 顶棚：绕后边缘翻起来
    const a = eInOutCubic(inv(.05, .85, t)) * Math.PI;
    if (a < Math.PI * .98) {
      const ed = -3.4, zz = 4.2, D = 11.1, q = d => [ed + d * Math.cos(a), zz + d * Math.sin(a)];
      const [y1, z1] = q(D);
      poly([[-16, ed, zz], [16, ed, zz], [16, y1, z1], [-16, y1, z1]], a < Math.PI / 2 ? '#7A9E8E' : '#5E8273');
      for(let x=-16;x<16;x+=2){
        const [ye,ze]=q(D);
        poly([[x,ed,zz],[x+.13,ed,zz],[x+.13,ye,ze],[x,ye,ze]],'#99bbaa');
      }
      for(let x=-13;x<13;x+=6){
        const [l,b]=q(3),[r,z]=q(6);
        poly([[x,l,b],[x+4,l,b],[x+4,r,z],[x,r,z]],'#d1e7dc');
      }
      if (a < Math.PI / 2) poly([[16, ed, zz - .3], [16, y1, z1 - .3], [16, y1, z1], [16, ed, zz]], '#4F6F62');
    }
  }
});
