// C-208 SaaS 功能发布与光标聚焦演示：从任务列表新建影片，选双画幅模板并打开片名，光标跟随构建、横竖同步预览和发布操作，回到列表显示上线结果。
scene({
  id:'C-208',name:'SaaS 功能发布与光标聚焦演示',dur: 7.5,still: 5.26,
  dom:true,libs:['motion'],
  fonts:["400 28px 'Noto Sans SC'", "700 34px 'Noto Sans SC'", "900 68px 'Noto Sans SC'",
         "400 22px 'JetBrains Mono'", "700 24px 'JetBrains Mono'"],
  text:'多画幅发布视频任务＋新建逐日城市侧写晨间速递每周摘要单横竖版片名草稿已上线屏叠加「」生成预览合输出适配正在两均与→✓ ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz 0123456789·/%+',
  async init(){
    STAGE.innerHTML='';
    const mint='#65f3cd', grey='#acb6d5', mono='"JetBrains Mono", monospace';
    Object.assign(STAGE.style,{background:'radial-gradient(ellipse at 72% 35%, #26205d, #0a0e1c 61%,#060911)',fontFamily:'"Noto Sans SC",sans-serif',color:'#f7f9ff'});
    const rect=(root,x,y,w,h,style={},text)=>el('div',{style:{position:'absolute',boxSizing:'border-box',left:x+'px',top:y+'px',width:w+'px',height:h+'px',...style}},root,text);
    const label=(p,x,y,txt,size=30,color='#f8fafc',bold=600,width=650)=>rect(p,x,y,width,size*1.45,{fontSize:size+'px',lineHeight:1.38,fontWeight:bold,color,whiteSpace:'nowrap'},txt);
    const cta=(p,x,y,w,txt)=>rect(p,x,y,w,78,{background:'linear-gradient(120deg,#6657f0,#8881ff)',boxShadow:'0 10px 32px #655df538',textAlign:'center',fontSize:'30px',borderRadius:'20px',lineHeight:'78px',fontWeight:700},txt);
    const winW=LAND?1540:952,winH=LAND?810:1316,x0=(W-winW)/2,y0=(H-winH)/2+34;
    rect(STAGE,0,0,W,H,{backgroundImage:'linear-gradient(#7478fa12 1px,transparent 1px), linear-gradient(90deg,#7478fa12 1px,transparent 1px)',backgroundSize:'56px 56px'});
    label(STAGE,x0,y0-88,'FLOWSTUDIO   /   RELEASE   2.4',26,'#a7a7ff').style.fontFamily=mono;
    label(STAGE,x0+winW-198,y0-88,'多画幅发布',30,grey);
    const camera=rect(STAGE,x0,y0,winW,winH,{transformOrigin:'0 0',borderRadius:'36px',boxShadow:'0 44px 110px #020617bb',background:'#10162a',border:'2px solid #464672',overflow:'hidden'});
    rect(camera,0,0,winW,76,{background:'#1b2037',borderBottom:'1px solid #343950'});
    ['#ff786e','#ffca6f','#6bde96'].forEach((c,i)=>rect(camera,34+i*29,29,16,16,{borderRadius:'50%',background:c}));
    label(camera,winW/2-160,21,'FlowStudio  /  Studio',24,grey).style.fontFamily=mono;
    const section=(parent,x,y,w,h)=>rect(parent,x,y,w,h,{background:'#1a223a',border:'2px solid #303b58',borderRadius:'24px'});
    const pages=Array.from({length:4},()=>rect(camera,0,0,winW,winH));
    const [list,config,build,preview]=pages;
    const fh=LAND?54:52,margin=LAND?74:53, yBtn=winH-143;
    const title=(p,txt)=>label(p,margin,122,txt,fh);
    const badge=(p,x,y,txt,color=mint)=>rect(p,x,y,146,52,{fontSize:'24px',color,background:color+'18',borderRadius:'32px',fontWeight:'bold',textAlign:'center',lineHeight:'52px'},txt);
    title(list,'视频任务');
    const add=cta(list,winW-margin-237,121,237,'＋ 新建任务');
    const jobs=['逐日','城市侧写','晨间速递','每周摘要'].map((n,i)=>{
      const row=section(list,margin,0,winW-2*margin,LAND?137:241);
      const tile=rect(row,24,24,LAND?150:168,LAND?85:188,{background:['linear-gradient(160deg,#47318e,#ea7059 70%,#fca746)','linear-gradient(30deg,#1475a4,#64cfcb)','linear-gradient(45deg,#6f4d86,#df9f9c)','linear-gradient(65deg,#4854de,#89a7ff)'][i],borderRadius:'15px',overflow:'hidden'});
      rect(tile,68,14,60,60,{background:'#fff3ce',borderRadius:'100%'});
      rect(tile,-10,58,209,157,{background:'#18224c',transform:'rotate(-19deg)'});
      label(row,218,LAND?20:56,n,33);
      label(row,219,LAND?77:123,i?'单画幅  ·  1080p':'横版 + 竖版  ·  片名',24,grey);
      badge(row,winW-2*margin-186,LAND?40:92,i===2?'草稿':'已上线',i===2?grey:mint);
      return row;
    });
    title(config,'新建任务  /  逐日');
    const cardW=(winW-2*margin-26)/2, cardH=LAND?232:341;
    const presets=['横屏','横屏 + 竖屏'].map((txt,i)=>{
      const p=section(config,margin+i*(cardW+26),LAND?237:288,cardW,cardH);
      const center=cardW/2, ty=LAND?40:86;
      rect(p,center-91-(i?44:0),ty,182,103,{background:'#7e86ed45',border:'4px solid #a9b8ff',borderRadius:'14px'});
      if(i)rect(p,center+62,ty-24,84,148,{background:'#847eff99',border:'4px solid #dedfff',borderRadius:'13px'});
      rect(p,0,cardH-70,cardW,54,{fontSize:'30px',fontWeight:'bold',textAlign:'center'},txt);
      return p;
    });
    const row=section(config,margin,LAND?497:682,winW-margin*2,LAND?111:188);
    label(row,34,LAND?30:62,'叠加片名「逐日」',33);
    const toggle=rect(row,winW-margin*2-142,LAND?27:62,107,58,{borderRadius:'35px'});
    const dot=rect(toggle,7,7,44,44,{background:'#fff',borderRadius:'50%'});
    const go=cta(config,winW-margin-250,yBtn,250,'生成预览 →');
    title(build,'正在生成');
    const stages=['合成片名','输出横版','适配竖版'].map((txt,i)=>{
      const n=section(build,margin,(LAND?241:302)+i*(LAND?133:232),winW-2*margin,LAND?110:197);
      const dy=LAND?32:74;
      const step=label(n,39,dy,txt,31);
      const bar=rect(n,245,dy+15,winW-2*margin-424,16,{background:'#323b52',borderRadius:'12px'});
      const fill=rect(bar,0,0,0,16,{background:'linear-gradient(90deg,#7d77ff,#63f4cf)',borderRadius:'12px'});
      const pc=label(n,winW-2*margin-142,dy,'0%',29,mint);
      return {step,fill,pc};
    });
    title(preview,'预览  /  逐日');
    const publish=cta(preview,winW-margin-245,LAND?121:yBtn,245,'发布两版 →');
    const posters=[false,true].map(vertical=>{
      const w=LAND?(vertical?267:848):(vertical?253:644),h=Math.round(w*(vertical?16/9:9/16));
      const holder=rect(preview,LAND?(vertical?1085:150):(winW-w)/2,LAND?245:(vertical?653:244),w,h,{borderRadius:'22px',overflow:'hidden',background:'linear-gradient(#402e78,#f77758 64%,#ffb866)'});
      const sun=rect(holder,w*.5-82,h*.38-87,164,164,{background:'#ffedac',borderRadius:'50%',boxShadow:'0 0 84px #ffc176'});
      const hills=[0,1,2].map(i=>rect(holder,-.22*w,h*(.4+i*.126),1.42*w,h*.7,{background:['#9c4966','#442856','#1a173a'][i],clipPath:i%2?'polygon(0 0,30% 32%,42% 25%,62% 39%,97% 4%,100% 100%,0 100%)':'polygon(0 33%,19% 8%,52% 38%,72% 3%,100% 28%,100% 100%,0 100%)'}));
      rect(holder,0,h*.43,w,160,{fontWeight:900,fontSize:(vertical?58:78)+'px',textAlign:'center',letterSpacing:'.12em',textShadow:'0 3px 20px #290b4c88'},'逐日');
      return {sun,hills};
    });
    const toast=rect(camera,winW/2-223,winH-(LAND?98:130),446,82,{borderRadius:'44px',color:'#83f4c6',textAlign:'center',fontSize:'28px',fontWeight:700,lineHeight:'80px',background:'#123935',border:'2px solid #5adcb0'},'✓  横版与竖版均已上线');
    const pointer=el('svg:svg',{width:67,height:81,style:{position:'absolute',filter:'drop-shadow(2px 6px 5px #0009)'}});
    el('svg:path',{d:'M5 5 L57 44 L34 47 L25 69 Z',fill:'#fff',stroke:'#242d50','stroke-width':5,'stroke-linejoin':'round'},pointer);
    const ping=rect(STAGE,0,0,108,108,{border:'5px solid #c4caff',borderRadius:'50%'});
    const curve=window.Motion.spring({keyframes:[0,100],stiffness:270,damping:19});
    const spring=Array.from({length:120},(_,j)=>curve.next(10*j).value/100);
    const target=(node,at)=>{
      let x=node.offsetWidth/2,y=node.offsetHeight/2;
      for(let a=node;a!==camera;a=a.offsetParent){x+=a.offsetLeft;y+=a.offsetTop}
      return [at,x,y,node];
    };
    const keys=[target(add,.74),target(presets[1],1.62),target(toggle,2.36),target(go,3.18),target(publish,5.97)];
    // 在第一次 seek 前等所有卡片实际用到的字形完成排版。
    await new Promise(resolve=>requestAnimationFrame(resolve));
    await document.fonts.ready;
    return {camera,x0,y0,pages,jobs,presets,toggle,dot,stages,posters,toast,pointer,ping,spring,keys};
  },
  draw(ctx,t,s){
    const bounce=at=>s.spring[clamp(Math.round((t-at)*100),0,119)];
    const done=t>=6.08, active=t<.82||done?0:t<3.28?1:t<4.71?2:3;
    const entry=[done?6.08:0,.82,3.28,4.71][active];
    s.pages.forEach((page,i)=>{
      page.style.opacity=+(i===active);
      page.style.transform='translateY('+(1-bounce(entry))*45+'px)';
    });
    s.jobs.forEach((row,i)=>{
      row.style.opacity=+(i!==(done?3:0));
      row.style.top=((LAND?245:300)+(i-(done?1-bounce(6.08):1))*(LAND?154:276))+'px';
    });
    s.presets.forEach((p,i)=>{
      const selected=+(t>=1.62)===i;
      p.style.borderColor=selected?'#9994ff':'#343e5d';
      p.style.background=selected?'#393776':'#191f37';
    });
    s.toggle.style.background=t>=2.36?'#4ed5ae':'#454d70';
    s.dot.style.transform='translateX('+49*bounce(2.36)+'px)';
    s.stages.forEach(({step,fill,pc},i)=>{
      const k=inv(3.28+i*.33,3.89+i*.33,t);
      fill.style.width=100*k+'%';pc.textContent=Math.round(100*k)+'%';
      step.style.color=k===1?'#71f5d1':'#fff';
    });
    s.posters.forEach(({sun,hills})=>{
      const p=inv(4.66,6,t);sun.style.transform='translateY('+(71-106*p)+'px)';
      hills.forEach((h,i)=>h.style.transform='translateX('+((i-1)*74*p)+'px)');
    });
    s.toast.style.opacity=clamp(bounce(6.19));s.toast.style.transform='translateY('+117*(1-bounce(6.19))+'px)';
    // 光标和页面共享变换，点击与水波同锚点。
    const points=[[0,290,490],...s.keys.flatMap(([at,x,y])=>[[at-.05,x,y],[at+.1,x,y]]),
      [3.97,LAND?1026:531,566],[4.92,LAND?750:433,470],[6.65,LAND?1034:665,368],[7.5,LAND?1034:665,368]].sort((a,b)=>a[0]-b[0]);
    const k=Math.max(1,points.findIndex(p=>p[0]>=t)),a=points[k-1],b=points[k],u=smooth(a[0],b[0],t);
    const x=lerp(a[1],b[1],u),y=lerp(a[2],b[2],u);
    let z=1,dx=0,dy=0,age=1;
    for(const [at,tx,ty,node] of s.keys){
      const push=smooth(at-.47,at-.08,t)*(1-smooth(at+.05,at+.38,t));
      const d=push*(LAND?.18:.12);
      z+=d;dx-=d*tx;dy-=d*ty;
      node.style.transform='scale('+(1-.059*Math.exp(-(((t-at)/.068)**2)))+')';
      if(t>=at)age=t-at;
    }
    const move=(x,y)=>'translate('+x+'px,'+y+'px)';
    s.camera.style.transform=move(dx,dy)+' scale('+z+')';
    const px=s.x0+dx+z*x,py=s.y0+dy+z*y;
    s.pointer.style.transform=move(px-5,py-6)+' scale('+(age<.1?.85:1)+')';
    s.ping.style.transform=move(px-54,py-54)+' scale('+Math.min(1,age*4)+')';
    s.ping.style.opacity=1-clamp(age*3.36);
  }
});
