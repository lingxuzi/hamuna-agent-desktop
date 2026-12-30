// C-213 芯片拆解与性能对照：芯片从多层晶圆中合拢，切到同一任务的帧率对照，十格刻度最后收束成大数字。
scene({
  id:'C-213',name:'芯片拆解与性能对照',dur:6,still:5.45,
  fonts:["700 42px 'Noto Sans SC'","900 116px 'Noto Sans SC'","700 48px 'JetBrains Mono'","420px 'Bebas Neue'"],
  text:'渲染速度新一代上一代同一任务帧用时秒并行渲染核心每秒帧',
  draw(g,t){
    const u=SHORT/1080,w=W/u,h=H/u,white='#fafaff',lilac='#b3abff',blue='#63ddff',low='#a3a5c2';
    const cn=n=>(n>67?'900 ':'700 ')+n+"px 'Noto Sans SC'",mono=n=>"700 "+n+"px 'JetBrains Mono'";
    g.save();g.scale(u,u);
    function words(s,x,y,font,col,align='center'){g.textAlign=align;g.font=font;g.fillStyle=col;g.fillText(s,x,y);}
    function box(x,y,a,b,r,c){g.fillStyle=c;rr(g,x,y,a,b,r);g.fill();}
    function grad(x,y,a,b,cs){
      const c=g.createLinearGradient(x,y,a,b);cs.forEach((v,i)=>c.addColorStop(i/(cs.length-1),v));return c;
    }
    const bg=g.createRadialGradient(w*.5,h*.45,0,w*.5,h*.45,Math.max(w,h)*.59);
    bg.addColorStop(0,'#211950');bg.addColorStop(1,'#030613');box(0,0,w,h,0,bg);
    for(let i=-28;i<=28;i++){
      const x=w/2+i*52;
      box(x,0,1,h,0,'#9b99ff11');box(0,h/2+i*52,w,1,0,'#9b99ff11');
    }
    const cut=smooth(1.38,1.84,t),hero=smooth(3.67,4.36,t);
    if(cut<1){
      g.save();g.translate(w/2,h*.46);g.globalAlpha=1-cut;g.scale(1+.45*cut,.55+.18*cut);
      g.rotate(-.63-.16*t);
      const join=smooth(.05,1.16,t);
      for(let j=0;j<3;j++){
        const d=(1-j)*(171*(1-join)+24),sz=510-j*37;
        g.save();g.translate(-d,d);
        g.shadowBlur=50;g.shadowColor='#725afa';
        box(-sz/2,-sz/2,sz,sz,28,grad(-260,-240,260,250,[blue,'#e0ddff','#7467e8','#301c57',lilac]));
        g.shadowBlur=0;box(-sz/2+6,-sz/2+6,sz-12,sz-12,24,'#100f30');
        if(j===2){
          for(let a=0;a<10;a++)for(let b=0;b<10;b++){
            const x=-191+a*39,y=-191+b*39;
            box(x,y,32,32,4,grad(x,y,x+32,y+32,[t*12>a+b?blue:'#6657ca','#422e99']));
          }
          box(-100,-100,200,200,21,'#131539');words('X2',0,37,mono(109),white);
        }
        g.restore();
      }
      g.restore();g.globalAlpha=1-cut;words('并行渲染核心',w/2,h*.88,cn(69),white);g.globalAlpha=1;
    }
    if(t>1.38&&hero<1){
      g.save();g.globalAlpha=cut*(1-hero);
      const x=LAND?224:82,span=w-2*x;
      const y=h*.32,space=LAND?228:367;
      words('同一任务，300 帧',w/2,h*.156,cn(77),white);
      for(let j=0;j<2;j++){
        const a=y+j*space,q=smooth(1.68+j*.49,2.35+j*.82,t);
        const color=j?blue:lilac;
        words(j?'新一代':'上一代',x,a,cn(54),white,'left');
        words(j?'300 fps':'30 fps',w-x,a,mono(53),color,'right');
        for(let i=0;i<10;i++){
          const v=span/10,b=x+i*v,fill=clamp(q*(j?10:1)-i);
          box(b,a+49,v-9,LAND?83:107,9,'#8984d22d');
          if(fill>0)box(b,a+49,(v-9)*fill,LAND?83:107,9,grad(b,a+49,b,a+160,['#eeeaff',color,'#6643e5']));
        }
      }
      g.globalAlpha*=smooth(2.83,3.21,t);words('用时  10 秒  →  1 秒',w/2,h*.875,cn(65),white);
      g.restore();
    }
    if(hero>0){
      g.save();g.translate(w/2,h*.49);g.globalAlpha=hero;
      for(let k=0;k<10;k++){
        g.save();g.rotate(k*TAU/10+.24*t);
        const r=160+450*hero;
        box(r,0,525*(1-hero)+165,4,2,grad(r,0,r+260,0,[lilac,'#8867fd00']));g.restore();
      }
      const size=(LAND?595:501)*(.55+.45*eOutBack(inv(3.83,4.65,t)));
      g.shadowColor='#7151ffba';g.shadowBlur=59;
      const sw=(t-4.3)*906-677;
      const sheen=grad(sw-845,-270,sw+794,95,['#6d55e9','#c9b9ff','#fff','#acb3ff','#5c71f4']);
      words('10×',0,size*.348,"900 "+size+"px Arial",sheen);
      g.shadowBlur=0;words('渲染速度',0,LAND?-305:-364,cn(76),white);
      words('30 fps   →   300 fps',0,LAND?355:383,mono(LAND?52:49),blue);
      g.restore();
    }
    for(const a of [1.59,3.97]){
      const x=(t-a)*w*2.9;
      if(Math.abs(x)<w){g.save();g.transform(1,0,-.21,1,w*.61+x,0);
        box(-136,0,290,h,0,grad(-136,0,154,0,['#9383ff00','#beceff65','#9383ff00']));g.restore();}
    }
    g.restore();
  }
});
