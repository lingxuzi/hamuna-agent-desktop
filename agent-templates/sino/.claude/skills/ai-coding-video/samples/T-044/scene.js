// T-044 户型图转室内漫游：从同一组墙线绘制平面和搭建三维模型，俯视图显出家具，按乐拍切入客厅、餐区、书房、主卧，最后回到亮灯的客厅。
// 素材：户型量读数据、本地 Blender 模型及深度投影镜头、omfgdude 的 CC0 配乐，详见 assets.json。
// 内容类型：建筑与室内设计 · 素材：数据 · 三维模型 · 录像
(() => {
  const ink = '#293931', accent = '#aa5539', cream = '#fffaf0';
  const serif = "'Noto Serif SC'", sans = "'Noto Sans SC'", mono = "'JetBrains Mono'";
  // World coordinates in metres. The entry stays at left, the balcony at the bottom.
  const envelope = [
    [-.18,1.95],[1.65,1.95],[1.65,-.2],[2.15,-.2],[2.15,-.41],[4.15,-.41],[4.15,-.2],
    [4.43,-.2],[4.43,-1.68],[11.92,-1.68],[11.92,-.2],[12.05,-.2],[12.05,-.41],
    [14.8,-.41],[14.8,-.2],[15,-.2],[15,7.16],[14.5,7.16],[14.5,7.4],
    [3.05,7.4],[3.05,6.32],[1.58,6.32],[1.58,6.53],[1,6.53],[1,6.32],[-.18,6.32],
  ];
  function outline(g) {
    g.beginPath();
    for (const [x,y] of envelope) g.lineTo(x,-y);
    g.closePath();
  }
  function label(g, str, x, y, font, color, align='left') {
    g.fillStyle = color; g.font = font; g.textBaseline = 'middle'; g.textAlign = align;
    g.fillText(str,x,y);
  }
  function rule(g, x1,y1,x2,y2, color, width) {
    g.beginPath(); g.moveTo(x1,y1); g.lineTo(x2,y2);
    g.lineWidth=width; g.strokeStyle=color; g.stroke();
  }
  function disk(g,x,y,r,c) {
    g.fillStyle=c; g.beginPath(); g.arc(x,y,r,0,2*Math.PI); g.fill();
  }
  function plan(g,data,mini=false) {
    const c = mini ? cream : ink;
    outline(g); g.lineWidth=mini ? .13 : .024; g.strokeStyle=c; g.stroke();
    g.fillStyle=c;
    for (const [x,y,x1,y1] of data.walls) g.fillRect(x,-y1,x1-x,y1-y);
    for (const [x,x1,y] of data.windows) {
      const sign = y ? -1 : 1;
      rule(g,x,-y,x1,-y,c,mini ? .09 : .026);
      if (!mini) {
        rule(g,x,-y+sign*.14,x1,-y+sign*.14,c,.022);
        for(let i=0; i<=4; i++) {
          const a=x+(x1-x)*i/4;
          rule(g,a,-y,a,-y+sign*.14,c,.018);
        }
      }
    }
    if (mini) return;
    for(const [x,y,ax,ay,bx,by] of data.doors) {
      const r=Math.hypot(bx,by);
      rule(g,x,-y,x+bx,-y-by,ink,.029);
      g.beginPath();
      g.arc(x,-y,r,Math.atan2(-ay,ax),Math.atan2(-by,bx),ax*by-ay*bx>0);
      g.strokeStyle='#939a8f'; g.lineWidth=.016; g.stroke();
    }
    g.strokeStyle=ink; g.lineWidth=.026;
    g.strokeRect(4.85,.2,6.30,1.3);
    g.strokeRect(4.58,.2,7.16,1.39);
    for(const [name,x,y] of data.zones) {
      const pt=(name.length===3 || name==='储物') ? .31 : LAND ? .315 : .39;
      g.save(); g.translate(x,-y); g.scale(.01,.01);
      label(g,name,0,0,'400 '+(pt*100)+'px '+sans,ink,'center');
      g.restore();
    }
  }
  function dimension(g,x,x1,y,dir) {
    const col='#525e55';
    rule(g,x-.09,y,x1+.09,y,col,.013);
    for(const a of [x,x1]) {
      rule(g,a,y-.12,a,y+.12,col,.017);
      rule(g,a-.055,y+.055,a+.055,y-.055,col,.036);
    }
    g.save(); g.translate((x+x1)/2,y+dir*.25); g.scale(.01,.01);
    label(g,Math.round((x1-x)*1000).toString(),0,0,'400 '+(LAND?23:31)+'px '+mono,col,'center');
    g.restore();
  }

  // A small terracotta sun echoes the print above the sofa.
  function sun(g,x,y,r) {
    g.save(); g.translate(x,y); g.scale(r,r);
    g.fillStyle=accent; g.beginPath(); g.arc(0,0,1,Math.PI,2*Math.PI); g.fill();
    rule(g,-1.32,.15,1.32,.15,ink,.044);
    rule(g,-.83,.35,.83,.35,ink,.038);
    g.restore();
  }
  function title(g,s,t,opacity) {
    g.save(); g.globalAlpha=opacity;
    const x=LAND?88:540, center=LAND?'left':'center';
    const y=LAND?435:343;
    g.translate(0,12*(1-smooth(0,.85,t)));
    sun(g,LAND?123:x,y-(LAND?137:150),LAND?27:36);
    label(g,s.layout.title.split('').join(' '),x,y,'700 '+(LAND?109:128)+'px '+serif,ink,center);
    label(g,'0 3  户 型    /    室 内 设 计',x,y+(LAND?112:131),'400 '+(LAND?22:28)+'px '+sans,ink,center);
    const base=LAND?711:1530, start=LAND?113:322, pitch=LAND?100:218;
    // Crops of the actual upholstery, cabinetry and fabric in the cutaway.
    const fabrics=[['白橡木',358,205],['亚麻',422,283],['胡桃木',378,307]];
    for(let i=0;i<3;i++) {
      const [name,px,py]=fabrics[i],cx=start+i*pitch, r=LAND?27:46;
      const scale=s.top.naturalWidth/825;
      g.save(); g.beginPath(); g.arc(cx,base,r,0,2*Math.PI); g.clip();
      g.drawImage(s.top,(px-5.5)*scale,(py-5.5)*scale,11*scale,11*scale,cx-r,base-r,2*r,2*r);
      g.restore();
      label(g,name,cx,base+(LAND?59:98),'400 '+(LAND?19:28)+'px '+sans,ink,'center');
    }
    g.restore();
  }
  function intro(g,s,t) {
    g.drawImage(s.paper,0,0,W,H);
    const reveal=smooth(.96,2.56,t), push=smooth(2.84,4.10,t);
    const dive=push**3, hold=1-smooth(2.91,3.53,t);
    const [cx,cy,span]=s.edit.plan, [ax,ay]=s.edit.cuts[0].anchor;
    const unit=(LAND?87.6:61.8)*(1+smooth(0,3.45,t)*.038+2.7*dive);
    const w=span,h=span*s.top.naturalHeight/s.top.naturalWidth;
    const ox=(LAND?1153:540)-(LAND?193:0)*push,oy=LAND?540:989-29*push;
    g.save();
    g.translate(ox,oy); g.scale(unit,unit);
    g.translate(-cx+(cx-ax)*push,cy+(ay-cy)*push);
    g.save(); outline(g);
    g.shadowColor='rgba(56,41,29,'+(.11+.19*reveal)+')';
    g.shadowBlur=(12+28*reveal)*unit/86; g.shadowOffsetY=unit*(.08+.13*reveal);
    g.fillStyle='#fffcf6'; g.fill(); g.restore();
    if (reveal < 1) plan(g,s.layout);
    const x=-.6+16.25*reveal;
    if(reveal>0) {
      g.save(); outline(g); g.clip();
      g.beginPath(); g.rect(-1,-9,x+1,12); g.clip();
      g.drawImage(s.top,cx-w/2,-cy-h/2,w,h); g.restore();
      if (reveal<1) {
        g.save(); outline(g); g.clip();
        const light=g.createLinearGradient(x-.94,0,x+.22,0);
        light.addColorStop(0,'rgba(255,225,171,0)'); light.addColorStop(.8,'rgba(255,231,184,.48)');
        light.addColorStop(1,'rgba(255,255,255,0)');
        g.fillStyle=light; g.fillRect(x-.94,-8,1.16,11);
        rule(g,x,-8,x,3,'#fff5ce',.042); g.restore();
      }
    }
    g.save(); g.globalAlpha=hold;
    dimension(g,0,s.layout.extent[0],-7.92,-1);
    dimension(g,s.layout.balcony[0],s.layout.balcony[2],2.02,1);
    g.restore();
    const ping=smooth(2.46,2.72,t)*(1-smooth(3.21,3.63,t));
    if(ping>0) {
      g.save(); g.globalAlpha=ping;
      disk(g,ax,-ay,.41*ping,'rgba(255,250,239,.41)');
      disk(g,ax,-ay,.171,cream); disk(g,ax,-ay,.114,accent);
      g.restore();
    }
    g.restore();
    title(g,s,t,hold);
  }

  // Each pair is a centre on the sensor, followed by the optical crop.
  // The same 3D dolly drives both ratios. Portrait can pan independently.
  const framings = LAND ? {
    salon: [[.50,.514,1.006],[.492,.542,1.083]],
    table: [[.514,.483,1.105],[.503,.522,1.022]],
    study: [[.498,.507,1.022],[.493,.535,1.085]],
    suite: [[.481,.526,1.091],[.50,.51,1.012]],
    dusk:  [[.500,.530,1.018],[.481,.551,1.109]],
  } : {
    salon: [[.350,.501,1.009],[.440,.524,1.082]],
    table: [[.563,.512,1.062],[.520,.501,1.016]],
    study: [[.306,.503,1.052],[.404,.501,1.013]],
    suite: [[.393,.502,1.024],[.449,.517,1.064]],
    dusk:  [[.537,.501,1.01],[.470,.52,1.069]],
  };
  function locator(g,s,shot,time) {
    const a=smooth(.08,.44,time)*(1-smooth(1.82,2.48,time));
    if(a<=0)return;
    g.save(); g.globalAlpha=a;
    const x=LAND?90:69, y=H-(LAND?130:263);
    const shade=g.createRadialGradient(x+120,y+40,35,x+120,y+40,LAND?555:580);
    shade.addColorStop(0,'rgba(29,19,10,.54)'); shade.addColorStop(1,'rgba(29,19,10,0)');
    g.fillStyle=shade;g.fillRect(0,0,W,H);
    g.translate(x,y+(1-a)*17); g.scale(LAND?1:1.14,LAND?1:1.14);
    g.save(); g.translate(0,28);g.scale(10,10);
    g.globalAlpha=a*.93; plan(g,s.layout,true);
    const [ax,ay]=shot.anchor;
    g.globalAlpha=a;
    disk(g,ax,-ay,1.15,'rgba(255,215,148,.43)');
    disk(g,ax,-ay,.65,'#ffda98'); disk(g,ax,-ay,.33,'#70381d');
    g.restore();
    rule(g,188,-39,188,41,'rgba(255,247,228,.5)',1.5);
    label(g,shot.name,220,-21,'700 45px '+serif,cream);
    label(g,shot.note,222,30,'400 24px '+sans,cream);
    g.restore();
  }

  scene({
    id:'T-044', name:'户型图转室内漫游', dur:20, still:5.27,
    fonts:["700 58px 'Noto Serif SC'", "400 30px 'Noto Sans SC'", "400 24px 'JetBrains Mono'"],
    text:'栖光户型室内设计白橡木亚麻胡桃木玄关客厅餐厅厨房卧室书房主卧衣帽间卫阳台储物餐区入夜浅色织物与石材圆桌弧背椅通长书桌开放架客厅的间接照明/',
    async init(){
      const [layout,edit,top,video]=await Promise.all([
        loadText('layout.json'),loadText('cameras.json'),loadImage('furnished.png'),loadVideo('interiors.mp4'),
      ]);
      return {layout:JSON.parse(layout),edit:JSON.parse(edit),top,video,
        paper:makePaper('#f4f1e9',{seed:44,grain:9,fiber:.16,blot:8})};
    },
    async draw(g,t,s,f) {
      g.imageSmoothingEnabled=true; g.imageSmoothingQuality='high';
      const {cuts,frames,fps}=s.edit;
      f=clamp(f,0,frames-1);
      if (f<cuts[0].in) { intro(g,s,t); return; }
      const shot=cuts.find(c=>f>=c.in && f<c.out);
      const img=await s.video.at((f-cuts[0].in)/fps);
      const u=(f-shot.in)/(shot.out-shot.in-1);
      const v=.6*u+.4*smooth(0,1,u);
      const [start,end]=framings[shot.view];
      const [x,y,z]=start.map((q,i)=>q+(end[i]-q)*v);
      const sw=s.video.w, sh=s.video.h;
      const k=Math.max(W/sw,H/sh)*z, w=W/k,h=H/k;
      g.drawImage(img,clamp(x*sw-w/2,0,sw-w),clamp(y*sh-h/2,0,sh-h),w,h,0,0,W,H);
      locator(g,s,shot,(f-shot.in)/fps);
    }
  });
})();
