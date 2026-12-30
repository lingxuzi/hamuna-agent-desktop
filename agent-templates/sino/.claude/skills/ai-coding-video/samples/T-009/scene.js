// 实录窗口跟随鼠标，旁边的操作特写取自同一录屏里点击前的画面。
scene({
  id:'T-009',name:'活体录屏',dur:14,still:6.4,
  fonts:["900 92px 'Noto Sans SC'","700 42px 'Noto Sans SC'","700 65px 'JetBrains Mono'"],
  text:'滚到样片区点实拍素材选新闻资讯打开样片关闭预览操作特写已返回列表样片筛选',
  async init(){
    const A=await loadAssets(),rec=A.items.find(i=>i.kind==='录屏'),v=await loadVideo('screen.mp4');
    const clicks=rec.cursor.filter(p=>p[3]);
    const stills=[];
    for (const t of [4.1,...clicks.map(p=>p[0]-.55),14.8]){
      await v.at(t);
      const frame=mk(v.w,v.h);
      frame.getContext('2d').drawImage(v.el,0,0);
      stills.push(frame);
    }
    return {A,v,cur:rec.cursor,clicks,stills};
  },
  async draw(c,t,{A,v,cur,clicks,stills}){
    const save=(x,y,scale=1,rot=0)=>{c.save();c.translate(x,y);c.rotate(rot);c.scale(scale,scale)};
    const text=(val,x,y,size,color,weight=700,family='Noto Sans SC',align='left',max=W)=>{
      c.textAlign=align;c.textBaseline='middle';c.font=weight+' '+size+'px "'+family+'", "Noto Sans SC"';
      c.fillStyle=color;c.fillText(val,x,y,max);
    };
    const box=(x,y,w,h,r,col)=>{c.fillStyle=col;rr(c,x,y,w,h,r);c.fill()};
    const dot=(x,y,r,col)=>{c.fillStyle=col;c.beginPath();c.arc(x,y,r,0,TAU);c.fill()};
    const line=(x,y,u,v,col,b=2)=>{c.strokeStyle=col;c.lineWidth=b;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()};
    const gradient=(x,y,u,v,...stops)=>{
      const g=c.createLinearGradient(x,y,u,v);stops.forEach((col,i)=>g.addColorStop(i/(stops.length-1),col));return g;
    };
    const mono='JetBrains Mono',serif='Noto Serif SC';
    const rt=Math.min(t+2.3,v.dur-.05);
    await v.at(rt);
    const step=clicks.filter(p=>rt>=p[0]-.6).length,done=t>11.88,at=done?5:step;
    const elapsed=done?t-11.88:step===0?t:rt-clicks[step-1][0]+.6;
    const focus=1-smooth(0,.34,elapsed);
    const heads=['滚到样片区','点实拍素材','选新闻资讯','打开样片','关闭预览','已返回列表'];
    const ink='#241b56',lav='#6346ed';
    c.fillStyle=gradient(0,0,W*.83,H,'#fff4ea','#eae7ff','#b6b0fb','#8297ee');c.fillRect(0,0,W,H);
    for(let j=0;j<3;j++){
      save(W*(.74-j*.4),H*(.34+j*.46),1,-.63+.09*j+.04*Math.sin(t));
      const g=gradient(0,-330,0,460,'#fff0','#ffffffb0','#6e4aff14','#4517ee42','#fff0');
      c.fillStyle=g;c.beginPath();c.ellipse(0,0,1860,480,0,0,TAU);c.fill();
      for(let i=0;i<27;i++){
        c.strokeStyle='rgba(255,255,255,'+(.6/(1+i*.21))+')';c.lineWidth=1.6;
        c.beginPath();c.ellipse(0,-i*2,1860,480+i*5,0,0,TAU);c.stroke();
      }
      c.restore();
    }
    const left=LAND?74:86;
    text('样片筛选     /     '+(step+1)+'  OF  5',left,LAND?164:132,LAND?28:36,ink,700,mono);
    const width=LAND?462:908,py0=LAND?216:205;
    for(let i=0;i<5;i++)box(left+(width+10)*i/5,py0,(width-40)/5,11,6,i<=step?lav:'#ffffffc9');
    const ty=LAND?350:335;
    text('0'+(step+1),left-8,ty+12*focus,LAND?157:165,lav,800,mono);
    text(heads[at],LAND?left:left+244,(LAND?505:ty)+16*focus,LAND?86:106,ink,900,'Noto Sans SC','left',LAND?480:680);
    const arrow=(x,y,k)=>{
      save(x,y,k,-.18);c.beginPath();
      for(const [a,b] of [[0,0],[0,25],[6,20],[11,30],[16,28],[11,18],[20,18]])c.lineTo(a,b);
      c.closePath();c.lineWidth=3;c.lineJoin='round';c.strokeStyle='#fff';c.stroke();c.fillStyle='#15112b';c.fill();c.restore();
    };
    // 原录屏窗口始终保留，只有点击附近短暂推近。
    const ww=LAND?1248:992,wh=ww*9/16,bar=LAND?68:72,wx=LAND?604:44,wy=LAND?135:499;
    function card(x,y,w,h,r){
      c.save();c.shadowColor='#38208447';c.shadowBlur=64;c.shadowOffsetY=28;box(x,y,w,h,r,'white');c.restore();
    }
    card(wx-7,wy-7,ww+14,wh+bar+14,31);
    save(wx,wy);rr(c,0,0,ww,wh+bar,24);c.clip();
    box(0,0,ww,bar,0,'#f7f6fc');
    ['#ff665d','#ffc040','#30c976'].forEach((color,i)=>dot(35+i*31,bar/2,10,color));
    box(ww*.185,10,ww*.63,bar-20,21,'#ebeaf6');
    text('chans-gh.github.io/AI-Coding-Video',ww/2,bar/2,LAND?22:23,'#565071',700,mono,'center');
    c.translate(0,bar);c.beginPath();c.rect(0,0,ww,wh);c.clip();
    const i=cur.findIndex(p=>p[0]>rt),j=i<0?cur.length-1:Math.max(i,1),a=cur[j-1],b=cur[j];
    const k=clamp((rt-a[0])/Math.max(1e-3,b[0]-a[0]));
    const mx=lerp(a[1],b[1],k),my=lerp(a[2],b[2],k);
    const near=Math.max(...clicks.map(p=>1-smooth(.2,1.12,Math.abs(rt-p[0]))));
    const z=1+.65*near*(1-smooth(10.84,11.32,t)),cx=clamp(mx,.5/z,1-.5/z),cy=clamp(my,.5/z,1-.5/z);
    c.drawImage(v.el,(cx-.5/z)*v.w,(cy-.5/z)*v.h,v.w/z,v.h/z,0,0,ww,wh);
    const px=ww*((mx-cx)*z+.5),py=wh*((my-cy)*z+.5);
    if(!done){
      dot(px,py,31,'#a994ff63');
      for(const [ts,x,y] of clicks){
        const h=(rt-ts)/.65;
        if(h>=0&&h<1){
          c.strokeStyle='rgba(110,67,255,'+(1-h)+')';c.lineWidth=7-4*h;c.beginPath();
          c.arc(ww*((x-cx)*z+.5),wh*((y-cy)*z+.5),18+58*h,0,TAU);c.stroke();
        }
      }
      arrow(px,py,1.62);
    }
    c.restore();
    // 标注只在对应的点击前静帧上出现，不把历史坐标套在滚动后的网页上。
    const [x,y,w,h]=[[131,114,157,52],[253,282,126,41],[1019,342,124,40],[249,558,367,208],[1129,656,60,41],[138,529,154,37]][at];
    const bw=LAND?454:850,bh=LAND?182:304,bx=LAND?left:(W-bw)/2,by=LAND?685:1289;
    text(done?'筛选结果':step===0?'页面定位':'操作特写',bx,by-52,LAND?27:36,ink);
    line(bx+(LAND?138:182),by-51,bx+bw,by-51,'#5a4c924f',2);
    card(bx-8,by-8,bw+16,bh+16,35);
    save(bx,by);rr(c,0,0,bw,bh,27);c.clip();
    const scale=Math.min(bw/(w*1.28),bh/(h*1.22))*(1-.07*focus);
    const ox=clamp(x-bw/(2*scale),0,1280-bw/scale),oy=clamp(y-bh/(2*scale),0,720-bh/scale);
    c.drawImage(stills[at],ox,oy,bw/scale,bh/scale,0,0,bw,bh);
    const lx=(x-ox)*scale,ly=(y-oy)*scale;
    c.strokeStyle=at===3?'#acffce':lav;c.lineWidth=5;
    rr(c,lx-w*scale/2,ly-h*scale/2,w*scale,h*scale,16);c.stroke();
    if(step&&!done)arrow(lx+.34*w*scale,ly+.21*h*scale+8*Math.cos(5*elapsed),LAND?1.65:2.65);
    c.restore();
    const q=cueAt(A,t);
    if(q)caption(c,q.text,{size:LAND?39:49,y:LAND?1031:1750,bg:'#20183dea'});
    text(credits(A),W-40,LAND?1050:1860,LAND?18:19,'#403664',500,'Noto Sans SC','right',LAND?470:980);
  },
});
