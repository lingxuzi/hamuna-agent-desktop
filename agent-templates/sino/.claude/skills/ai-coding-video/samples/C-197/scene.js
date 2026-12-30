// C-197 Motion 弹簧卡片动效：用 Motion 弹簧把三张玻璃唱片卡摊开，拖动末卡越过邻卡、插到首位，展开播放器再按新顺序收拢。
scene({
  id: 'C-197', name: 'Motion 弹簧卡片动效', dur: 7, still: 1.65,
  dom:true, libs:['motion'],
  fonts:["400 28px 'Noto Sans SC'", "700 34px 'Noto Sans SC'", "900 68px 'Noto Sans SC'",
         "400 22px 'JetBrains Mono'", "700 24px 'JetBrains Mono'"],
  text:'我的播放队列叠放展开深蓝潮汐紫色失眠薄荷清晨 ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz 0123456789·/%+',
  async init(){
    STAGE.innerHTML='';
    Object.assign(STAGE.style,{background:'radial-gradient(ellipse at 30% 25%,#202a49,#080f20 70%)',
      fontFamily:'"Noto Sans SC",sans-serif',color:'#f8fafc',overflow:'hidden'});
    const div=(parent,style,label)=>el('div',{style:{position:'absolute',...style}},parent,label);
    const mono='"JetBrains Mono", monospace';
    const orb=div(STAGE,{width:'1500px',height:'1100px',background:'radial-gradient(ellipse,#286dc05c, #8840ca33 41%, transparent 71%)'});
    div(STAGE,{inset:'0',backgroundImage:'linear-gradient(#a1bbff0b 1px,transparent 1px),linear-gradient(90deg,#a1bbff0b 1px,transparent 1px)',backgroundSize:'52px 52px'});
    const pad=LAND?96:70, y=LAND?72:123;
    div(STAGE,{top:y+'px',left:pad+'px',font:'bold 23px '+mono,letterSpacing:'5px',color:'#89ddff'},'MOTION  /  MIXTAPE');
    div(STAGE,{top:y+34+'px',left:pad+'px',fontWeight:800,fontSize:'56px'},'我的播放队列');
    const track=div(STAGE,{top:y+32+'px',right:pad+'px',width:'358px',height:'76px',background:'#0c1425',border:'2px solid #ffffff21',borderRadius:'45px'});
    const pill=div(track,{top:'6px',left:'6px',width:'171px',height:'64px',background:'#e2f2ff',borderRadius:'35px'});
    const tabs=['叠放','展开'].map((s,i)=>div(track,{width:'171px',left:(6+175*i)+'px',fontWeight:700,fontSize:'28px',textAlign:'center',lineHeight:'76px'},s));
    const cards=['深蓝潮汐','紫色失眠','薄荷清晨'].map((name,i)=>{
      const ink=['#6edbff','#d7a2ff','#80ffcf'][i], shadow=['#174bbf','#6b29c0','#0d8374'][i];
      const tile=div(STAGE,{width:'480px',height:'430px',borderRadius:'38px',boxShadow:'0 33px 68px #01051685, inset 0 2px 2px #ffffff44',
        border:'2px solid '+ink+'80',background:'linear-gradient(148deg,'+shadow+'cc,#141d33 72%)',overflow:'hidden',transformOrigin:'50% 50%'});
      const cover=div(tile,{top:'22px',left:'22px',width:'436px',height:'275px',borderRadius:'24px',overflow:'hidden',
        background:'radial-gradient(ellipse at 70% 100%,'+ink+','+shadow+' 54%,#0d1731)'});
      const svg=el('svg:svg',{width:436,height:275},cover);
      // 三张封面分别用波面、绕轴曲线和透视日出构成。
      const group=el('svg:g',{},svg);
      for(let j=0;j<23;j++){
        if(i===1) el('svg:ellipse',{cx:218,cy:137,rx:172,ry:59+j*1.5,transform:'rotate('+(6*j-65)+' 218 137)',fill:'none',stroke:'#f6d9ff','stroke-width':2,opacity:.82},group);
        else el('svg:path',{d:i===0?'M-6 '+(74+j*7)+' Q125 '+(276-j*3)+' 217 '+(125+j*4)+'T450 '+(39+j*9):'M-8 '+(201+j*5)+' Q155 '+(126+j*6)+' 260 '+(174+j*4)+' T444 '+(148+8*j),
          fill:'none',stroke:'#ebffff','stroke-width':i?2:2.6,opacity:.86},group);
      }
      if(i===2)el('svg:circle',{cx:285,cy:91,r:63,fill:'#e6ffcc'},svg);
      div(cover,{left:'17px',top:'14px',font:'bold 24px '+mono,color:'#fff'},'0'+(i+1));
      div(tile,{left:'32px',top:'315px',fontSize:'38px',fontWeight:700},name);
      div(tile,{left:'34px',top:'375px',font:'20px '+mono,color:ink,letterSpacing:'4px'},['TIDAL','NOCTURNE','MINT'][i]);
      const icon=div(tile,{top:'330px',right:'31px',width:'66px',height:'66px',background:ink,borderRadius:'50%'});
      const symbol=el('svg:path',{fill:'#102036'},el('svg:svg',{width:66,height:66},icon));
      const bars=Array.from({length:54},(_,k)=>div(tile,{background:ink,borderRadius:'5px',width:'5px',top:'491px',left:26+k*8+'px'}));
      div(tile,{top:'567px',left:'29px',font:'19px '+mono,color:ink},'NOW PLAYING      //      MINT');
      return {tile,group,symbol,bars};
    });
    const cursor=el('svg:svg',{width:75,height:90,style:{position:'absolute',zIndex:30,filter:'drop-shadow(1px 7px 7px #0009)'}});
    el('svg:path',{d:'M7 6 L65 49 L40 52 L29 77 Z',stroke:'#0a1836','stroke-width':5,'stroke-linejoin':'round',fill:'#fff'},cursor);
    const ring=div(STAGE,{width:'100px',height:'100px',border:'5px solid white',borderRadius:'50%',zIndex:26});
    const curve=window.Motion.spring({keyframes:[0,100],stiffness:254,damping:17,mass:1});
    const spring=Array.from({length:151},(_,i)=>curve.next(i*10).value/100);
    // 在第一次 seek 前等所有卡片实际用到的字形完成排版。
    await new Promise(resolve=>requestAnimationFrame(resolve));
    await document.fonts.ready;
    return {cards,cursor,ring,tabs,pill,spring,orb,y,pad};
  },
  draw(ctx,t,s){
    const bounce=at=>s.spring[clamp(Math.round((t-at)*100),0,150)];
    const open=bounce(.66)-bounce(6.2), grab=bounce(2.01)-bounce(3.39);
    const drag=smooth(2.12,3.4,t), detail=bounce(4.01)-bounce(5.62);
    const dragArc=Math.sin(drag*Math.PI), mid=H*.535;
    const xy=(x,y)=>'translate('+x+'px,'+y+'px)';
    s.orb.style.transform=xy(W/2-750+320*Math.cos(1.4*t),mid-550+130*Math.sin(2.2*t));
    s.pill.style.transform=xy(175*open,0);
    s.tabs.forEach((tab,i)=>tab.style.color=(i===(open>.5?1:0))?'#152139':'#aabbd7');
    let pointer;
    s.cards.forEach(({tile,group,symbol,bars},i)=>{
      const spread=bounce(.66+(2-i)*.085)-bounce(6.2+(2-i)*.062);
      const slot=i===2?1-2*drag:i-1+bounce(i?2.48:2.93);
      const depth=t<2?i:[1,2,0][i], lift=i===2?grab:0;
      const focus=i===2?detail:0;
      const foldX=(t<2?-1:1)*depth*50;
      let x=W/2+lerp(foldX,LAND?slot*552:0,spread);
      let y=mid+lerp(-depth*33,LAND?0:slot*482,spread);
      x+=LAND?0:dragArc*137; y-=LAND?dragArc*156:0;
      x=lerp(x,W/2,focus); y=lerp(y,mid,focus);
      const scale=lerp(LAND?1.36:1.46,1,spread)+lift*.09+focus*(LAND?.24:.56);
      const turn=(1-spread)*(depth-1)*9-lift*7+dragArc*(i===2?4:0);
      const h=430+focus*200;
      tile.style.height=h+'px';
      tile.style.zIndex=String(9-depth);
      tile.style.opacity=i===2?'1':1-.85*clamp(detail);
      tile.style.transform=xy(x-240,y-h/2)+' rotate('+turn+'deg) scale('+scale+')';
      group.setAttribute('transform',i===1?'rotate('+Math.sin(2*t)*12+' 218 137)':'translate(0 '+8*Math.sin(4*t+i)+')');
      symbol.setAttribute('d',focus>.45?'M21 20h9v27h-9z M36 20h9v27h-9z':'M26 18L49 33L26 48Z');
      bars.forEach((b,k)=>{
        const v=12+85*Math.abs(Math.sin(k*.31+5*t)*Math.cos(k*2-t*8));
        b.style.height=v+'px'; b.style.transform=xy(0,-v/2);
        b.style.opacity=k<54*inv(4.02,5.55,t)?1:.31;
      });
      if(i===2)pointer=[x+42,y+56];
    });
    const tabX=W-s.pad-90,tabY=s.y+65;
    const plays=[W/2+(LAND?-552:0)+175,mid+(LAND?0:-482)+148];
    const points=[[0,W*.73,H*.76],[.62,tabX,tabY],[.88,tabX,tabY],[1.86,...pointer],[3.42,...pointer],
      [3.96,...plays],[4.04,...plays],[4.41,W*.81,H*.77],[4.95,W*.81,H*.77],[5.56,W/2+(LAND?217:273),mid+(LAND?64:81)],[5.64,W/2+(LAND?217:273),mid+(LAND?64:81)],[6.16,tabX-175,tabY],[6.37,tabX-175,tabY],[7,W*.73,H*.76]];
    const idx=Math.max(1,points.findIndex(a=>a[0]>=t)),a=points[idx-1],b=points[idx],u=smooth(a[0],b[0],t);
    const px=lerp(a[1],b[1],u),py=lerp(a[2],b[2],u);
    const elapsed=Math.min(...[.66,2.01,3.39,4.01,5.62,6.2].filter(x=>x<=t).map(x=>t-x),1);
    s.cursor.style.transform=xy(px-7,py-6)+' scale('+(elapsed<.11?.76:1)+')';
    s.ring.style.transform=xy(px-55,py-55)+' scale('+clamp(elapsed*3.4)+')';
    s.ring.style.opacity=1-clamp(elapsed*3.2);
  }
});
