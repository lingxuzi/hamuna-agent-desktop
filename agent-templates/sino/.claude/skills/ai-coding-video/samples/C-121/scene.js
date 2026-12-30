// C-121 电影预告片：信号塔扫亮山脊，切到雾谷孤桥与机械倒数，门缝掠过人影，整座城从天际线开始点亮，光晕扫出《长夜》。
// 风格提示词：用电影预告片风格：约 2.6:1 的超宽遮幅，上下黑边贯穿全片，暖棕近黑的暗角夜空里飘着极淡的尘粒，每个意思独占一屏、居中，小号字距拉开的琥珀色眉题、发光的大号衬线数字、一道青铜细线，画面像呼吸一样亮起再经黑场溶出，片名处一道横向镜头光晕加重击。
// 题材：电影年代与屏幕科技 · 适合：新品预告、发布日倒数、品牌大片
scene({
  id: 'C-121', name: '电影预告片', dur: 7.5, still: 6.22,
  fonts: ["900 80px 'Noto Serif SC'", "italic 400 40px 'Playfair Display'", "700 40px 'Noto Sans SC'"],
  text: '长夜月日全球上映',
  init() { const R = mulberry32(121), dust = []; for (let i = 0; i < 160; i++) dust.push([R(), R(), R(), R()]); return { dust }; },
  draw(ctx, t, s, f) {
    const u = SHORT / 1080, bandH = LAND ? W / 2.6 : H * .74, top = (H - bandH) / 2, cx = W / 2, cy = H / 2;
    const AMB = '232,170,90', BRZ = '#A9773F';
    // 底：暖棕近黑 + 尘粒
    const bg = ctx.createRadialGradient(cx, cy, 0, cx, cy, LONG * .6); bg.addColorStop(0, '#2A1A10'); bg.addColorStop(1, '#070504');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    s.dust.forEach(([x, y, z, p]) => { const sp = .02 + z * .05, X = ((x + t * sp) % 1) * W, Y = ((y - t * sp * .4 + 1) % 1) * H, a = (.08 + z * .25) * (.6 + .4 * Math.sin(t * 2 + p * 9)); ctx.fillStyle = `rgba(255,220,170,${a})`; ctx.beginPath(); ctx.arc(X, Y, (.6 + z * 2.2) * u, 0, TAU); ctx.fill(); });
    // 信号、表盘、逆光人影、天际线共用同一束琥珀光。
    const radial=(x,y,r,color)=>{
      const glow=ctx.createRadialGradient(x,y,0,x,y,r);
      glow.addColorStop(0,'#ffefbc');glow.addColorStop(.19,color);glow.addColorStop(1,'#fc882500');
      ctx.fillStyle=glow;ctx.fillRect(x-r,y-r,r*2,r*2);
    };
    ctx.save();ctx.translate(cx,cy);ctx.scale(bandH/780,bandH/780);
    if(t<1.02){
      const beam=2400*smooth(.03,1,t)-1110;
      const fog=ctx.createLinearGradient(0,-400,0,400);
      fog.addColorStop(0,'#0e101c');fog.addColorStop(.71,'#af6935');fog.addColorStop(1,'#180c0b');
      ctx.fillStyle=fog;ctx.fillRect(-1110,-410,2220,820);
      for(let k=0;k<4;k++){
        ctx.fillStyle=['#7f4a33','#4c3129','#241820','#110f15'][k];
        ctx.beginPath();ctx.moveTo(-1150,464);
        for(let x=-1150;x<=1150;x+=9)ctx.lineTo(x,109+91*k-180*fbm(x*.004-t*.15*k,k*4.4,4));
        ctx.lineTo(1150,464);ctx.fill();
      }
      ctx.fillStyle='#17121b';
      ctx.fill(new Path2D('M-180 295 L-130 -129 H-61L-31 322 L-178 299M-166 -150L-94 -212 L-27 -150Z'));
      ctx.fillRect(-154,-156,119,61);
      ctx.fillStyle='#ffcd85';ctx.fillRect(-144,-142,98,33);
      ctx.fillStyle='#ffdf923f';ctx.fill(new Path2D('M-95 -127 L'+(beam-173)+' -420H'+(beam+351)+'Z'));
      radial(-94,-126,124+100*Math.sin(t*3),'#ff9b49a3');
      ctx.fillStyle='#ffecae94';ctx.fillRect(-1150,-127,2300,3);
    }else if(t>=2.48&&t<3.62){
      const p=inv(2.48,3.62,t);
      ctx.scale((LAND?1:.68)*(1+.32*p),(LAND?1:.68)*(1+.32*p));ctx.rotate(-.16+.23*p);
      ctx.lineWidth=4;
      for(const r of [235,247,315,325,382,404]){
        ctx.strokeStyle=r%2?'#d09254':'#57351f';
        ctx.beginPath();ctx.arc(0,0,r,0,TAU);ctx.stroke();
      }
      for(let j=0;j<80;j++){
        ctx.rotate(TAU/80);ctx.fillStyle=j%5?'#8b6037':'#ffdda2';
        ctx.fillRect(-2,255,5,j%5?19:47);
      }
      const step=Math.min(2,Math.floor(p*3));
      ctx.fillStyle='#ffe1aa';ctx.font="italic 400 240px 'Playfair Display'";ctx.textAlign='center';
      ctx.fillText('0'+(3-step),0,76);
      ctx.rotate(TAU*p);ctx.fillStyle='#ffdc93';
      ctx.fill(new Path2D('M0 -230L18 -288H-18Z'));radial(0,-280,103,'#ffb361c0');
    }else if(t>=3.62&&t<4.57){
      const u=inv(3.62,4.57,t), gap=39+(LAND?395:190)*u*u;
      const glow=ctx.createRadialGradient(0,0,19,0,0,620);
      glow.addColorStop(0,'#fff9de');glow.addColorStop(.43,'#ffb354');glow.addColorStop(1,'#431d0a');
      ctx.fillStyle=glow;ctx.fillRect(-gap,-410,gap*2,620);
      ctx.fillStyle='#ffbf705a';ctx.fill(new Path2D('M'+(-gap)+' 202H'+gap+' L'+gap*2+' 405H'+(-gap*2)+'Z'));
      ctx.fillStyle='#1b1013';
      ctx.save();ctx.translate(0,220);ctx.scale(1.12-.18*u,1.12-.18*u);
      ctx.beginPath();ctx.arc(0,-300,31,0,TAU);ctx.fill();
      ctx.fill(new Path2D('M-23 -272 Q-52 -271 -57 -212 L'+(-112+22*Math.sin(u*9))+' -62 L64 -91 L44 -235 Q35 -278 16 -272 Z M-34 -113L-6 -110L-16 0H-41Z M8 -115H33L48 0H22Z'));
      ctx.restore();
      for(const x of [-gap,gap])radial(x,-113,130,'#ff993093');
    }else if(t>=4.57&&t<5.57){
      const p=inv(4.57,5.57,t), cut=2450*p-1210;
      radial(0,75,1090,'#d18b52');
      for(let row=0;row<4;row++){
        for(let j=-16;j<=16;j++){
          const x=j*83+row*14-39*row*p, y=175+94*row-490*hash2(j,row+31);
          ctx.fillStyle=['#975432','#61382b','#392126','#180f17'][row];ctx.fillRect(x,y,77,830);
          for(let i=0;i<4;i++)for(let h=0;h<20;h++){
            if(x<cut&&hash2(j*5+i,h+row)>.46){
              ctx.fillStyle=h%3?'#eca754':'#fdf1ae';ctx.fillRect(x+9+i*16,y+13+h*24,9,12);
            }
          }
        }
      }
      radial(cut,-61,373,'#ffbe69b8');
    }
    ctx.restore();
    // 孤桥远景接到表盘特写。
    if(t>=1.02 && t<2.48) {
      const v=inv(1.02,2.48,t), reveal=smooth(1.52,2.49,t);
      ctx.save();ctx.globalAlpha=1;
      ctx.translate(cx,cy);ctx.scale(bandH/780,bandH/780);
      const sky=ctx.createRadialGradient(80,-48,10,80,-48,770);
      sky.addColorStop(0,'#f9d598');sky.addColorStop(.35,'#956044');sky.addColorStop(1,'#1a1319');
      ctx.fillStyle=sky;ctx.fillRect(-1200,-420,2400,840);
      for(let k=0;k<4;k++) {
        ctx.fillStyle=['#996646','#684334','#452c29','#251d21'][k];
        ctx.beginPath();ctx.moveTo(-1200,420);
        for(let x=-1200;x<=1200;x+=8) {
          const d=x-v*25*k;
          ctx.lineTo(x,136+k*70-Math.abs(x-90)*.44-fbm(d*.006,k*5.27,5)*250);
        }
        ctx.lineTo(1200,420);ctx.closePath();ctx.fill();
      }
      ctx.scale(1+v*.18,1+v*.18);
      ctx.fillStyle='#21181a';ctx.fillRect(38,-142,100,256);
      const gap=3+36*reveal;
      ctx.shadowColor='#ffb459';ctx.shadowBlur=48*reveal;
      ctx.fillStyle='#fff3c5';ctx.fillRect(86-gap/2,-113,gap,224);ctx.shadowBlur=0;
      ctx.fillStyle='#150f13';ctx.beginPath();ctx.moveTo(28,96);ctx.lineTo(148,96);
      ctx.lineTo(570,420);ctx.lineTo(-850,420);ctx.fill();
      ctx.fillStyle='rgba(247,171,96,.36)';ctx.beginPath();ctx.moveTo(86-gap/2,96);
      ctx.lineTo(86+gap/2,96);ctx.lineTo(-82+gap*4,420);ctx.lineTo(-82-gap*4,420);ctx.fill();
      ctx.translate(-121+v*38,198-v*24);
      ctx.scale(1+v*.25,1+v*.25);
      ctx.fillStyle='#100d12';ctx.beginPath();ctx.arc(0,-132,14,0,TAU);ctx.fill();
      ctx.beginPath();ctx.moveTo(-17,-117);ctx.lineTo(14,-117);ctx.lineTo(32,-32);
      ctx.lineTo(-52+9*Math.sin(t*6),-42);ctx.fill();
      ctx.fillRect(-16,-47,10,49);ctx.fillRect(7,-48,10,49);ctx.restore();
    }
    // 呼吸：每张卡从黑亮起、再溶回黑
    const a0=5.45,b0=7.76;
    const ci=t>=a0?2:-1;
    const br = ci < 0 ? 0 : smooth(a0, a0 + .45, t) * (1 - smooth(b0 - .35, b0, t)), lt = t - a0;
    const eyebrow = (txt, y, size) => { const sp = lerp(.1, .6, eOutCubic(clamp(lt / 1.2))); ctx.font = `700 ${Math.round(size)}px 'Noto Sans SC'`; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; const cs = [...txt], ws = cs.map(c => ctx.measureText(c).width), tot = ws.reduce((x, y) => x + y, 0) + size * sp * (cs.length - 1); let x = cx - tot / 2; ctx.fillStyle = `rgba(${AMB},${br})`; cs.forEach((c, i) => { ctx.fillText(c, x, y); x += ws[i] + size * sp; }); };
    const glow = (txt, font, y, col, blur) => { ctx.font = font; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.save(); [[blur * 2, .35], [blur, .6], [blur * .3, 1]].forEach(([b, a]) => { ctx.shadowColor = `rgba(${AMB},${a * br})`; ctx.shadowBlur = b * u; ctx.fillStyle = col; ctx.globalAlpha = br; ctx.fillText(txt, cx, y); }); ctx.restore(); };
    const line = (y, w) => { const k = eOutCubic(clamp((lt - .3) / .9)) * w / 2; const g = ctx.createLinearGradient(cx - k, 0, cx + k, 0); g.addColorStop(0, 'rgba(169,119,63,0)'); g.addColorStop(.5, BRZ); g.addColorStop(1, 'rgba(169,119,63,0)'); ctx.globalAlpha = br; ctx.fillStyle = g; ctx.fillRect(cx - k, y, k * 2, 2 * u); ctx.globalAlpha = 1; };
    const push = 1 + (t - a0) * .015;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(push, push); ctx.translate(-cx, -cy);
    const ES = LAND ? 30 : 34;
    if (ci === 2) {
      const hit = t - 5.65, shake = hit > 0 && hit < .3 ? Math.sin(hit * 90) * 10 * u * (1 - hit / .3) : 0;
      ctx.translate(0, shake);
      const ts = Math.round((LAND ? 240 : 270) * u), sc = 1 + .12 * (1 - eOutExpo(clamp((t - 5.6) / .5)));
      ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc); ctx.translate(-cx, -cy);
      glow('长  夜', `900 ${ts}px 'Noto Serif SC'`, cy - 10 * u, '#F7E6CC', 30);
      ctx.restore();
      line(cy + ts * .62, (LAND ? 700 : 760) * u);
      eyebrow('11 月 11 日  全 球 上 映', cy + ts * .62 + 70 * u, ES);
      // 横向镜头光晕
      const fl = clamp((t - 5.58) / .7); if (fl > 0 && fl < 1) {
        const fx = lerp(-W * .2, W * 1.2, eInOutCubic(fl)), fa = Math.sin(fl * Math.PI);
        ctx.globalCompositeOperation = 'lighter';
        const g = ctx.createLinearGradient(0, cy, W, cy); g.addColorStop(0, 'rgba(80,160,255,0)'); g.addColorStop(clamp(fx / W - .25), 'rgba(80,160,255,0)'); g.addColorStop(clamp(fx / W), `rgba(170,215,255,${.9 * fa})`); g.addColorStop(clamp(fx / W + .25), 'rgba(80,160,255,0)'); g.addColorStop(1, 'rgba(80,160,255,0)');
        ctx.fillStyle = g; ctx.fillRect(0, cy - 3 * u, W, 6 * u); ctx.globalAlpha = .4; ctx.fillRect(0, cy - 14 * u, W, 28 * u); ctx.globalAlpha = 1;
        const rg = ctx.createRadialGradient(fx, cy, 0, fx, cy, 220 * u); rg.addColorStop(0, `rgba(255,240,220,${.8 * fa})`); rg.addColorStop(.2, `rgba(255,200,140,${.25 * fa})`); rg.addColorStop(1, 'rgba(255,200,140,0)'); ctx.fillStyle = rg; ctx.fillRect(fx - 220 * u, cy - 220 * u, 440 * u, 440 * u);
        [-.5, -.25, .3].forEach((k, i) => { const gx = lerp(fx, cx, 1 + k * 2), r = (30 + i * 20) * u; ctx.fillStyle = `rgba(${['120,200,255', '255,170,90', '180,140,255'][i]},${.18 * fa})`; ctx.beginPath(); ctx.arc(gx, cy + (fx - cx) * .05 * k, r, 0, TAU); ctx.fill(); });
        ctx.globalCompositeOperation = 'source-over';
      }
      const fw = clamp(1 - Math.abs(t - 5.65) / .08); if (fw > 0) { ctx.fillStyle = `rgba(255,245,230,${fw * .5})`; ctx.fillRect(0, 0, W, H); }
    }
    ctx.restore();
    // 遮幅黑边
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, top); ctx.fillRect(0, H - top, W, top);
    vignette(ctx, .55, .3);
    grain(ctx, f, .08);
  }
});
