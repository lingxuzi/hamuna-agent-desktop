// G-048 聊天对话式短剧《爸，你回头》：车站内的聊天气泡、取景框和照片消息，最后回到父女相见的镜头。
// 五张同场景生成静帧，另见 assets.json。对白、快门、音乐节点与 sound.py 共用 story.json。
(() => {
  const L=LAND, pi=Math.PI, warm='#ffbb69', paper='#fffaf2';
  const body='"PingFang SC", "Noto Sans SC", sans-serif';
  const brush='"Ma Shan Zheng", "Kaiti SC", serif';
  const V=(a,b)=>L?a:b;
  const sCurve=(a,b,t)=>eInOutCubic(inv(a,b,t));
  function solid(c,x,y,w,h,r,col) {
    rr(c,x,y,w,h,r); c.fillStyle=col; c.fill();
  }
  function circle(c,x,y,r,col) {
    c.beginPath();c.arc(x,y,r,0,TAU);c.fillStyle=col;c.fill();
  }
  function txt(c,msg,x,y,sz,color,weight=500,align='center',font=body) {
    c.font=weight+' '+sz+'px '+font;
    c.fillStyle=color;c.textAlign=align;
    c.textBaseline='middle';c.fillText(msg,x,y);
  }
  function veil(c,x0,y0,x1,y1,stops) {
    const g=c.createLinearGradient(x0,y0,x1,y1);
    stops.forEach(([at,col])=>g.addColorStop(at,col));
    c.fillStyle=g;c.fillRect(0,0,W,H);
  }
  function shadow(c,blur=0,dy=0,a=.25){
    c.shadowColor='rgba(0,7,13,'+a+')'; c.shadowBlur=blur; c.shadowOffsetY=dy;
  }
  function frame(c,im,x,y,w,h,zoom=1,px=.5,py=.5,ax=.5,ay=.5) {
    const k=Math.max(w/im.width,h/im.height)*zoom;
    const sw=w/k,sh=h/k;
    const sx=clamp(im.width*px-sw*ax,0,Math.max(0,im.width-sw));
    const sy=clamp(im.height*py-sh*ay,0,Math.max(0,im.height-sh));
    c.drawImage(im,sx,sy,sw,sh,x,y,w,h);
  }
  function portrait(c,s,t){
    const r=t>=s.d.raise,p=r?clamp((t-s.d.raise)/7.75):clamp(t/s.d.raise);
    const bg=r?s.raise:s.girl;
    c.fillStyle='#091929';c.fillRect(0,0,W,H);
    if(L) {
      const k=r?1.017+.033*p:1.02+.065*p;
      frame(c,bg,0,0,W,H,k,r?.35:.305,r?.303:.345,r?.361:.29,r?.33:.356);
      veil(c,763,0,1910,0,[[0,'rgba(7,19,29,0)'],[.43,'rgba(6,17,29,.44)'],[1,'rgba(2,14,26,.73)']]);
      veil(c,0,545,0,1100,[[0,'#03121e00'],[1,'#03121e52']]);
    } else {
      const h=r?1160:1310, k=r?1.007+.025*p:1.003+.053*p;
      frame(c,bg,0,0,W,h,k,r?.306:.301,r?.34:.36,r?.42-.033*p:.45-.044*p,.37);
      veil(c,0,h-610,0,h,[[0,'#09192900'],[.24,'#09192931'],[.62,'#091929c9'],[1,'#091929']]);
      veil(c,0,940,0,H,[[0,'#07152400'],[1,'#020c18c2']]);
    }
  }
  // Two tiny illustrated profile pictures. The fruit reappears on the title card.
  function orange(c,x,y,size){
    c.save(); c.translate(x,y); c.scale(size/100,size/100);
    c.rotate(-.15);
    c.fillStyle='#ff9228'; c.beginPath(); c.ellipse(0,6,38,34,-.04,0,TAU); c.fill();
    c.fillStyle='#ffb42e';c.beginPath();c.ellipse(-5,2,32,29,-.04,0,TAU);c.fill();
    c.strokeStyle='#fff1b8';c.lineCap='round';c.lineWidth=5;c.beginPath();c.arc(-4,6,24,3.55,4.19);c.stroke();
    c.strokeStyle='#795230';c.lineWidth=4;c.beginPath();c.moveTo(1,-24);c.quadraticCurveTo(1,-31,-5,-37);c.stroke();
    c.fillStyle='#52854a';c.beginPath();c.moveTo(1,-29);c.quadraticCurveTo(9,-52,34,-44);c.quadraticCurveTo(26,-23,1,-29);c.fill();
    for(let i=0;i<3;i++)circle(c,10+i*5,19-i*i*2,1.5,'#df7434');
    c.restore();
  }
  function avatar(c,me,x,y,size) {
    c.save();c.translate(x,y);c.scale(size/100,size/100);
    circle(c,0,0,50,me?'#fff0cc':'#f4dfba');c.clip();
    if(me)orange(c,0,1,90);
    else {
      const sky=c.createLinearGradient(0,-50,0,41);
      sky.addColorStop(0,'#95cdd9');sky.addColorStop(.49,'#f8deac');sky.addColorStop(1,'#dda565');
      c.fillStyle=sky;c.fillRect(-50,-50,100,100);
      circle(c,11,-14,13,'#ff8b40');
      [[-7,6,10,'#86a3a3'],[10,23,-10,'#467484'],[-7,38,16,'#193b51']].forEach(([a,b,d,col],i)=>{
        c.fillStyle=col;c.beginPath();c.moveTo(-54,a);c.lineTo(-25,a+2*i-8);c.lineTo(6,b-11);c.lineTo(25,d-3);c.lineTo(53,d-9);c.lineTo(56,54);c.lineTo(-54,54);c.fill();
      });
      c.strokeStyle='#ffe5b3';c.lineWidth=2.1;
      c.beginPath();c.moveTo(-10,21);c.lineTo(18,21);c.moveTo(-6,26);c.lineTo(12,26);c.stroke();
    }
    c.restore();
    c.strokeStyle='#fff8';c.lineWidth=1.8;c.beginPath();c.arc(x,y,size/2,0,TAU);c.stroke();
  }
  const left=V(996,63),right=V(1800,1017),av=V(83,98),gap=V(21,24),rh=V(172,194);
  const pad=V(31,36),sz=V(47,55),bh=V(101,117),nameH=V(41,49);
  function identity(c,me,y){
    const a=me?right-av/2:left+av/2;
    avatar(c,me,a,y+av/2+4,av);
    c.save();shadow(c,11,2,.58);
    txt(c,me?'小满':'爸爸',me?right-av-gap-2:left+av+gap+2,y+16,V(28,33),'#fff9ed',500,me?'right':'left');c.restore();
  }
  function bubble(c,t,y,event,options={}){
    const {anon=false,onlyDots=false}=options;
    const me=event.sender==='小满';
    const enter=onlyDots?event.t:(event.typing||event.t);
    if(t<=enter)return;
    const bounce=eOutBack(inv(enter,enter+.34,t),1.23);
    const live=onlyDots?0:event.typing?eOutCubic(inv(event.t-.012,event.t+.23,t)):1;
    const px=me?right-av-gap:left+av+gap;
    const yb=y+(anon?0:nameH);
    c.save();
    c.font='500 '+sz+'px '+body;
    const w=lerp(V(136,155),c.measureText(event.text||'').width+2*pad,live);
    const x=me?px-w:px;
    c.globalAlpha*=smooth(enter,enter+.13,t);
    const anchor=me?right-av/2:left+av/2;
    c.translate(anchor,yb+bh/2+29*(1-bounce));
    const sc=.78+.22*bounce;c.scale(sc,sc);c.translate(-anchor,-yb-bh/2);
    if(!anon)identity(c,me,y);
    const color=me?warm:paper;
    c.save();shadow(c,23,9,.23);
    const r=V(30,34);
    solid(c,x,yb,w,bh,me?[r,9,r,r]:[9,r,r,r],color);
    c.restore();
    if(live<1){
      c.save();c.globalAlpha*=1-live;
      for(let i=0;i<3;i++){
        const a=Math.sin(10.1*t-1.1*i);
        circle(c,x+w/2+(i-1)*V(26,30),yb+bh*.51-6*a,V(7,8),a>.14?'#386078':'#aabac2');
      }c.restore();
    }
    if(live>.55){
      c.save();c.globalAlpha*=inv(.55,.98,live);
      txt(c,event.text,x+w/2,yb+bh*.517,sz,me?'#301b0d':'#112330',500);
      c.restore();
    }
    c.restore();
  }
  // A location and a time set up the "news" joke. As replies arrive the thread lifts.
  function place(c,s,x,y){
    c.save();c.translate(x,y);shadow(c,10,2,.46);
    c.strokeStyle='#fff8e9b0';c.lineWidth=2.6;
    const size=V(27,31),cx=-(size*3+114)/2-23;
    c.beginPath();c.moveTo(cx,11);c.bezierCurveTo(cx-34,-20,cx+34,-20,cx,11);c.stroke();
    circle(c,cx,-4,3.5,'#fff8e9ce');
    txt(c,s.d.place+'   ·   '+s.d.time,15,0,size,'#fffaefdf',500);
    c.restore();
  }
  function opening(c,s,t) {
    const e=s.d.messages;
    c.save();
    c.globalAlpha=1-smooth(7.24,7.58,t);
    const lift=e.slice(1,4).reduce((a,m)=>a+smooth((m.typing||m.t)-.18,(m.typing||m.t)+.33,t),0);
    const top=V(430,1305)-V(69,125)*lift-16*smooth(.1,7,t);
    place(c,s,(left+right)/2,top-68);
    e.slice(0,4).forEach((m,i)=>bubble(c,t,top+i*rh,m));
    c.restore();
  }
  function corners(c,x,y,w,h,l,col,d){
    c.save();c.strokeStyle=col;c.lineWidth=d;c.lineJoin='round';c.lineCap='round';
    for(let i=0;i<4;i++){
      const sx=(i%2)?-1:1,sy=i>1?-1:1;
      const x0=x+w*(sx<0), y0=y+h*(sy<0);
      c.beginPath(); c.moveTo(x0+sx*l,y0); c.lineTo(x0,y0); c.lineTo(x0,y0+sy*l);c.stroke();
    } c.restore();
  }
  function photo(c,s,t) {
    const d=s.d,e=d.messages,click=d.shutter;
    const reveal=sCurve(13.94,14.415,t);
    const k=sCurve(click+.066,click+.63,t)*(1-reveal);
    const a=(1-smooth(13.955,14.15,t))*smooth(9.065,9.27,t);
    const lift=V(95,126)*eOutCubic(inv(e[5].t-.09,e[5].t+.48,t))+
               V(29,47)*eOutCubic(inv(d.pause[0]-.08,d.pause[0]+.3,t));
    const bw=V(571,671),bhh=V(482,567),by=V(252,953)-lift;
    const bx=right-av-gap-bw;
    const w=lerp(W,bw,k),h=lerp(H,bhh,k),x=bx*k,y=by*k;
    if(a>0){
      c.save(); c.globalAlpha=a*smooth(.46,.99,k);
      identity(c,true,by-nameH);
      const y1=by+bhh+V(19,23),y2=y1+bh+V(18,23);
      bubble(c,t,y1,e[5],{anon:true});
      if(t>d.pause[0] && t<d.pause[1]) {
        c.save(); const leave=smooth(d.pause[1]-.23,d.pause[1],t);
        c.globalAlpha*=1-leave;c.translate(-22*leave,0);
        bubble(c,t,y2,{t:d.pause[0],sender:'爸爸',text:''},{onlyDots:true});
        c.restore();
      }
      bubble(c,t,y2,e[6],{anon:true});
      c.restore();
    }
    c.save();
    if(k>.005){
      shadow(c,k*29,8*k,.34);solid(c,x,y,w,h,k*32,'#091826');shadow(c);
    }
    rr(c,x,y,w,h,32*k);c.clip();
    // Preserve the full vertical sightline from the scarf to the oranges in the 16:9 finder.
    const focus=inv(d.camera,click,t);
    const z=1+.028*(1-focus)*(1-k)+reveal*(V(.31,.24)+.15*smooth(14.16,14.45,t));
    const fx=.5+(1-k)*.007*Math.sin(6*t)*(1-focus);
    if(L && k<1 && w/h>1.50 && !reveal) {
      c.fillStyle='#08111a'; c.fillRect(x,y,w,h);
      const targetW=h*1.5;
      const extra=Math.max(0,w-targetW)/2;
      frame(c,s.back,x+extra,y,targetW,h,z,fx,.5);
      if(t<click) {
        const u=1-smooth(click-.05,click,t);
        c.save();c.globalAlpha=u;
        // Camera in landscape orientation. Controls sit outside the 3:2 sensor.
        const ax=W-extra/2;
        c.lineWidth=4;c.strokeStyle='#fff';
        c.beginPath();c.arc(ax,H/2,60,0,TAU);c.stroke();
        circle(c,ax,H/2,51,paper);
        const ix=extra/2,iy=H*.5;
        c.beginPath();c.moveTo(ix-10,iy-29);c.lineTo(ix+8,iy-29);
        c.lineTo(ix-3,iy-4);c.lineTo(ix+14,iy-4);c.lineTo(ix-12,iy+27);
        c.lineTo(ix-4,iy+4);c.lineTo(ix-19,iy+4);c.closePath();c.stroke();
        c.strokeStyle='#ffc478';c.beginPath();c.moveTo(ix-23,iy-31);c.lineTo(ix+22,iy+31);c.stroke();
        c.restore();
      }
    } else frame(c,s.back,x,y,w,h,z,fx,lerp(.50,.255,reveal),.5,lerp(.5,.414,reveal));
    if(t<click) {
      const latch=smooth(d.camera+.12,d.camera+.45,t);
      const fw=lerp(V(420,622),V(308,470),latch);
      const cx=W*.494,cy=H*.301;
      corners(c,V(196,60),V(55,98),W-2*V(196,60),H-2*V(55,98),45,'#fff9edbd',4);
      corners(c,cx-fw/2,cy-fw/2,fw,fw,36,latch>.8?'#ffc145':'#fff',4);
    } else if(t<click+.2) {
      c.fillStyle='rgba(255,250,233,'+(.66*Math.exp(-(t-click)*23))+')';c.fillRect(0,0,W,H);
    }
    c.restore();
    c.save();c.globalAlpha=smooth(.66,.99,k);
    rr(c,x,y,w,h,32*k);c.strokeStyle='#fffffff0';c.lineWidth=4;c.stroke();c.restore();
  }
  // Closing title hand-set along a rising baseline with an orange as the full stop.
  function titles(c,s,t) {
    const p=t-s.d.home;
    c.save();const x=V(376,540),y=V(775,1485),z=V(.88,1.24);
    c.translate(x,y);c.scale(z,z);c.rotate(-.068);
    shadow(c,18,4,.45);
    [['爸',-217,-7,155,-.065],['，',-133,8,123,.03],['你',-51,0,136,-.05],
     ['回',69,3,129,.04],['头',192,-4,153,-.03]].forEach(([u,xx,yy,size,rot],i)=>{
      c.save();const q=eOutCubic(inv(.16+i*.115,.66+i*.115,p));
      c.globalAlpha=q;c.translate(xx,yy+(1-q)*28);c.rotate(rot);
      txt(c,u,0,0,size,'#fff6dd',400,'center',brush);c.restore();
    });
    const q=eOutBack(inv(.97,1.46,p));c.globalAlpha=clamp(q);
    if(q>0) orange(c,289,17,62*q);
    c.restore();
  }
  function reunion(c,s,t) {
    const d=s.d;
    if(t<d.home) {
      const r=clamp((t-d.turn)/(d.home-d.turn));
      const z=1.005+.064*r;
      frame(c,s.turn,0,0,W,H,z,.502,.358,.501,V(.399,.405));
      veil(c,0,.72*H,0,H,[[0,'#06152400'],[1,'#07182c45']]);
    } else {
      const r=clamp((t-d.home)/(20-d.home));
      frame(c,s.home,0,0,W,H,1.013+.057*r,.514,.422,V(.545,.487),V(.44,.47));
      if(L) veil(c,20,600,790,600,[[0,'#030f21a6'],[.59,'#070f204c'],[1,'#05193200']]);
      else veil(c,0,920,0,H,[[0,'#040e1a00'],[.69,'#05131cac'],[1,'#06121ee0']]);
      titles(c,s,t);
    }
  }
  function lens(c,s,t) {
    c.save();
    c.globalCompositeOperation='screen';
    const x=(.03+.038*Math.sin(t*.87))*W,y=(.43+.08*Math.cos(t*.78))*H;
    const alpha=t>s.d.home?.18:.038;
    const flare=c.createRadialGradient(x,y,0,x,y,W*.38);
    flare.addColorStop(0,'rgba(255,146,64,'+alpha+')');flare.addColorStop(1,'rgba(247,147,67,0)');
    c.fillStyle=flare;c.fillRect(0,0,W,H);
    c.restore();
    c.fillStyle='rgba(3,11,18,'+(.21*(1-smooth(0,.42,t))+.26*smooth(19.49,20,t))+')';
    c.fillRect(0,0,W,H);
  }
  scene({
    id:'G-048',name:'爸，你回头',dur: 20,still:10.84,
    fonts:["400 48px 'Noto Sans SC'","400 150px 'Ma Shan Zheng'"],
    text:'出站口爸，没来车站吧？在家看电视呢。的啥呀新闻联播那你咋上了回头小满·:',
    async init(){
      const d=JSON.parse(await xhr(DIR+'/story.json'));
      const keys=['back','girl','raise','turn','home'];
      const images=await Promise.all(keys.map(n=>loadImage(n+'.png')));
      return {d,...Object.fromEntries(keys.map((k,i)=>[k,images[i]]))};
    },
    draw(c,t,s) {
      const d=s.d;
      c.imageSmoothingEnabled=true;c.imageSmoothingQuality='high';
      if(t<d.turn) {
        if(t<d.camera || t>d.shutter+.06)portrait(c,s,t);
        if(t<d.camera)opening(c,s,t);else photo(c,s,t);
      } else reunion(c,s,t);
      lens(c,s,t);
    }
  });
})();
