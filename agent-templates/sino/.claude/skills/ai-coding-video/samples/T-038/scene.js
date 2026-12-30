// 旅行者一号事件时间轴。保留初报，用十个镜头追踪解码、故障定位、代码迁移和两类数据恢复。
scene({
  id:'T-038',name:'新闻更正与持续事件追踪',dur:20,still:.85,
  fonts:["900 80px 'Noto Serif SC'","900 60px 'Noto Sans SC'","700 26px 'JetBrains Mono'"],
  text:'旅行者一号从乱码到恢复工程遥测科学仪器恢复回传初报进展更新档案故障原因',
  async init(){
    const raw=JSON.parse(await loadText('voyager_updates.json'));
    const A=await loadAssets();
    const {shots}=raw;
    const stars=mk(W,H),g=stars.getContext('2d'),random=mulberry32(1977);
    const sky=g.createRadialGradient(W*.68,H*.3,1,W*.7,H*.43,H*1.07);
    sky.addColorStop(0,'#182d4a');sky.addColorStop(.64,'#080f21');sky.addColorStop(1,'#030812');
    g.fillStyle=sky;g.fillRect(0,0,W,H);
    for(let j=0;j<1980;j++){
      const r=.24+Math.pow(random(),5)*1.58;
      g.fillStyle='rgba(220,240,255,'+(.22+.56*random())+')';
      g.beginPath();g.arc(random()*W,random()*H,r,0,TAU);g.fill();
    }
    return {A,shots,stars};
  },
  draw(c,t,{A,shots,stars},f){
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
    const white='#fff7ea',muted='#bdcfe4',red='#ff6049',mint='#67e8d0',gold='#fcca7f';
    const page=shots.findLastIndex(s=>s.frame<=f),shot=shots[page],u=(f-shot.frame)/30;
    const col=page<2?red:page<6?gold:mint;
    const ease=(a,b)=>smooth(a,b,u);
    const x=LAND?92:68;
    c.drawImage(stars,-t*2,-t,W+64,H+36);
    function strokeArc(rx,ry,start,end,color,lw){
      c.strokeStyle=color;c.lineWidth=lw;c.beginPath();c.ellipse(0,0,rx,ry,0,start,end);c.stroke();
    }
    // 低角度弧光与星际传输的同心波。
    const glow=c.createRadialGradient(W*.11,H*(LAND?1.70:1.734),H*.35,W*.11,H*(LAND?1.70:1.69),H*1.22);
    glow.addColorStop(0,'#000716');glow.addColorStop(.49,'#122849');glow.addColorStop(.513,'#377399');
    glow.addColorStop(.518,'#98e0fd');glow.addColorStop(.522,'#457bbe85');glow.addColorStop(.71,'#1d498400');
    c.fillStyle=glow;c.fillRect(0,0,W,H);
    c.fillStyle=gradient(0,H-(LAND?300:318),0,H,'#06112200','#061122c9');c.fillRect(0,0,W,H);
    function voyager(xx,yy,scale){
      save(xx,yy,scale,-.28+.06*Math.sin(t*.44));
      // 金色多边形仪器舱、桁架与太阳传感器。
      const metal=gradient(0,-43,0,70,'#fff5dc','#c3802c','#f7cc66','#5d311e');
      const steel=gradient(0,-120,15,122,'#f5f3ef','#6f899e','#27394e','#b3cbda');
      const truss=(rot,len,d)=>{
        save(36,50,1,rot);line(0,-d,len,-3,'#afbdcc',4);line(0,d,len,3,'#acbacf',4);
        for(let j=0;j<15;j++)line(j*len/15,(j%2?1:-1)*(d*(15-j)/15+3),(j+1)*len/15,(j%2?-1:1)*(d*(14-j)/15+3),'#d0dfeb',2.8);
        box(len-12,-19,29,40,2,metal);c.restore();
      };
      truss(.76,478,23);truss(2.52,451,20);
      line(45,68,140,430,'#d7bd90',4);line(-17,120,104,391,'#94a8b9',2);
      save(74,72,1,.2);box(-95,-99,190,186,26,metal);
      for(let j=0;j<8;j++){box(-88+j*23,-81,17,151,4,j%2?'#513e22':'#91601e');line(-84+j*23,-75,-84+j*23,63,'#ffe3a9',2)}
      box(-75,60,146,25,6,steel);c.restore();
      save(282,293,1,.73);box(-70,-27,150,54,4,metal);
      for(let j=0;j<18;j++)box(-67+j*8,-37,5,74,1,j%2?'#c6b99a':'#4f505a');c.restore();
      // 抛物面天线的背面、轮缘、分瓣与焦点支架。
      save(0,-47,1,-.47);
      const dome=new Path2D('M-278 0 Q-241 172 9 173 Q235 170 278 0 Z');
      c.fillStyle=gradient(-211,10,202,163,'#bac8d2','#333d4d','#050d1e','#849bb0');c.fill(dome);
      for(let j=-8;j<=8;j++)line(275*Math.sin(j/8*1.44),0,j*8,160,'#8999a871',2);
      const dish=c.createRadialGradient(-57,-13,2,0,-12,280);
      dish.addColorStop(0,'#677994');dish.addColorStop(.51,'#d3dbe0');dish.addColorStop(1,'#fff5d9');
      c.beginPath();c.ellipse(0,0,279,130,0,0,TAU);c.fillStyle=dish;c.fill();
      strokeArc(279,130,0,TAU,'#f7f3e6',6);
      for(let j=0;j<40;j++)line(0,24,277*Math.sin(j*TAU/40),128*Math.cos(j*TAU/40),'#435a7544',1.8);
      for(let j=1;j<5;j++)strokeArc(55*j,25*j,0,TAU,'#7d889e66',1.6);
      dot(0,16,47,'#253654');dot(0,16,33,metal);
      for(const a of [[-219,-57],[216,-51],[-102,113],[94,113]]){
        line(a[0],a[1],-22,-204,'#1f2939',8);line(a[0]+2,a[1],-20,-204,'#fbf5dc',3);
      }
      box(-43,-245,43,74,8,metal);line(-53,-194,6,-194,'#2d3852',7);dot(-21,-246,7,mint);
      c.restore();c.restore();
    }
    const figX=LAND?1373:540,figY=LAND?466:573;
    const paper=(v,px,py,size,color=white,fam='Noto Sans SC',max=800)=>text(v,px,py,size,color,700,fam,'center',max);
    const diagonal=(x1,y1,x2,y2,color,w=3)=>{
      line(x1,y1,x2,y2,color,w);
      save(x2,y2,1,Math.atan2(y2-y1,x2-x1));line(-17,-9,0,0,color,w);line(0,0,-17,9,color,w);c.restore();
    };
    function orbit(r,weight=1){
      for(let j=0;j<4;j++){
        const h=(t*.16+j/4)%1;
        save(0,0);c.globalAlpha*=(1-h)*.6;
        strokeArc(r*(.62+.69*h),r*(.62+.69*h),0,TAU,col,weight);c.restore();
      }
    }
    function scope(x,y,w,h,good,tint,phase=0){
      c.beginPath();
      for(let j=0;j<=w;j+=3){
        const z=j/w,a=z*32-t*6+phase;
        const v=good?(.6*Math.sin(a)+.25*Math.sin(a*2.3)+.15*Math.cos(a*.35)):
          (Math.floor((j+t*89)/26)%5<2?-.83:.7)+.11*Math.sin(a*6);
        c.lineTo(x+j,y+v*h);
      }
      c.strokeStyle=tint;c.lineWidth=3.5;c.stroke();
    }
    function earth(x,y,r){
      const theta=.32*t;
      save(x,y,r/120);
      c.shadowColor='#5dccff95';c.shadowBlur=37;dot(0,0,122,'#467c9e');c.shadowBlur=0;
      const g=c.createRadialGradient(-65,-13,20,0,0,119);
      g.addColorStop(0,'#5083ac');g.addColorStop(.5,'#215078');g.addColorStop(.94,'#10253b');g.addColorStop(1,'#a2deff');
      dot(0,0,120,g);c.clip();
      for(let i=0;i<11;i++){
        const a=theta+i*Math.PI/11;
        strokeArc(Math.max(1,117*Math.abs(Math.sin(a))),119,-Math.PI/2,Math.PI/2,'#b8efff60',1.9);
      }
      for(let i=-4;i<=4;i++)line(-120,i*25,120,i*25,'#b9efff52',1.6);
      for(let j=0;j<150;j++){
        const a=j*2.287+theta,l=Math.sin(j*31.16)*1.32;
        if(Math.cos(a)<0)continue;
        dot(114*Math.sin(a)*Math.cos(l),114*Math.sin(l),1.2+j%3,'#7ccceb8f');
      }
      const night=gradient(-99,0,110,0,'#040d21cd','#09172a61','#bee8ff36');
      dot(0,0,121,night);c.restore();
    }
    function stamp(xx,yy,k) {
      save(xx,yy,k,-.13);box(-101,-46,202,92,7,'#c33020');rr(c,-91,-37,182,74,2);
      c.strokeStyle='#ffdbba';c.lineWidth=3;c.stroke();
      paper('更新',0,-2,55,white,serif);c.restore();
    }
    function firstReport(){
      // 地面抛物面接收站，焦点与支撑杆共同旋转。
      save(-80,-11,1.03,.34+.06*Math.sin(2*t));
      for(let k=1;k<5;k++)strokeArc(75*k,63*k,Math.PI*1.09,Math.PI*1.91,'#84cdf856',2);
      for(let i=0;i<6;i++){
        const p=(i/6+t*.73)%1;
        line(-228+i*88,-269+228*p,-228+i*88,-225+228*p,'#fe9476a1',4);
      }
      const shell=new Path2D('M-253 -18 Q-5 319 253 -18 Q0 64 -253 -18 Z');
      c.fillStyle=gradient(-251,30,253,0,'#31476b','#dce9ed','#7486a6','#27354c');c.fill(shell);
      for(let j=-9;j<=9;j++)line(24.7*j,15-j*j*.37,0,149,'#172f4c77',2);
      line(-251,-17,0,-124,white,5);line(247,-17,0,-124,white,5);
      line(0,-123,0,17,white,7);box(-26,-140,52,37,5,gold);dot(0,-142,8,red);
      c.restore();
      for(let i=-1;i<=1;i+=2){line(-126,120,-124+i*92,248,'#7690ae',23);line(-127,119,-122+i*78,248,'#d6dfeb',5)}
      box(-255,231,250,26,8,'#99b4cc');box(-284,257,306,21,5,'#40577a');
      save(212,93);
      box(-147,-106,309,214,18,'#111d33ef');
      paper('接收信号',5,-70,29,muted);
      scope(-117,-7,244,27,false,red);
      paper('数据不可读',7,65,32,red);c.restore();
    }
    function delay(){
      // 地球与飞船之间的同一次往返。位置为示意，单程用时取当时的测量值。
      const p=clamp((u-.045)/1.88);
      const extent=LAND?633:344,leg=LAND?476:259;
      save(W/2,LAND?493:898);
      earth(-extent,0,LAND?130:106);voyager(extent,-14,LAND?.448:.307);
      for(const sign of [-1,1]){
        const q=clamp(2*p-(sign<0?0:1));
        const path=r=>[sign*leg*(1-2*r),sign*((LAND?66:112)+(LAND?88:138)*Math.sin(r*Math.PI))];
        for(let j=1;j<=100;j++)line(...path((j-1)/100),...path(j/100),j/100<=q?gold:'#5d7594',3.5);
        diagonal(...path(.44),...path(.51),gold,5);
        if(q>0&&q<1){
          dot(...path(q),29,'#ffd79548');dot(...path(q),11,white);
        }
        paper(sign<0?'发送指令   22.5 h':'收到回信   22.5 h',0,sign*(LAND?196:320),LAND?32:39,gold,mono);
      }
      paper('地球',-extent,LAND?190:178,34,white);
      paper('旅行者一号',extent,LAND?209:178,33,white);
      paper('03.01',-extent,LAND?240:232,29,muted,mono);
      paper('03.03',extent,LAND?254:232,29,muted,mono);
      paper('≈ 45 h',0,-6,LAND?124:103,white,mono);
      c.restore();
      paper(shot.date,W/2,LAND?184:281,LAND?29:36,gold,mono);
      paper('一次通信，要等多久？',W/2,LAND?244:402,LAND?54:80,white,serif,1024);
      paper('当时距地球超过 240 亿公里',W/2,LAND?762:1423,LAND?33:42,white);
    }
    function readout(){
      const scan=ease(.055,1.28);
      save(0,-18,1,-.035);
      box(-368,-265,738,524,28,'#0d1b31');
      for(let i=0;i<14;i++)line(-345,i*34-229,345,i*34-229,'#c2deff1e');
      paper('FDS    /    飞行数据子系统',0,-214,33,gold,mono);
      scope(-319,-127,637,32,false,red);
      for(let row=0;row<6;row++){
        for(let j=0;j<14;j++){
          const active=j<scan*14;
          const val=(j*71+row*13+row*j*37+(active?0:Math.floor(t*13)))%256;
          text(active?val.toString(16).toUpperCase().padStart(2,'0'):'01',-308+j*47.4,-34+row*44,29,active?mint:'#ec796aa1',600,mono,'center');
        }
      }
      const px=-335+scan*670;
      line(px,-71,px,216,gold,5);
      box(px-39,-73,39,291,0,gradient(px-39,0,px,0,'#ffdd7700','#ffdd775c'));
      c.restore();
      paper('内存读数示意',0,296,27,muted);
    }
    function chip(){
      // 100 个格子表达受损比例，不代表芯片的物理布局。
      save(-65,0,1+.034*ease(0,2.6),-.07);
      for(let j=-6;j<=6;j++){
        for(const s of [-1,1]){
          line(j*36,s*255,j*36,s*300,'#bc935f',13);
          line(s*255,j*36,s*300,j*36,'#bc935f',13);
        }
      }
      box(-266,-266,532,532,29,'#58627c');box(-259,-259,518,518,22,'#122036');
      for(let j=0;j<100;j++){
        const x=(j%10-4.5)*45,y=(Math.floor(j/10)-4.5)*45;
        const i=j-35,hot=i>=0&&i<3&&u>.19+.12*i;
        if(hot){c.shadowBlur=26;c.shadowColor=red}
        box(x-19,y-19,38,38,6,hot?red:gradient(x,y-16,x,y+16,'#477697','#23415a'));c.shadowBlur=0;
        if(hot){line(x-10,y-10,x+10,y+10,white,3);line(x-10,y+10,x+10,y-10,white,3)}
      }
      c.restore();
      if(u>.46){
        line(48,-79,223,-145,red,3);dot(48,-79,7,white);
        box(162,-232,239,146,15,'#88271e');
        paper('约 3%',282,-181,58,white,mono);paper('内存受损',282,-119,27,white);
      }
      paper('FDS     /     内存占比示意',0,342,28,muted,mono);
    }
    function relocate(){
      const letters=['A','B','C'],colors=[gold,mint,'#a0b9ff'];
      paper('原有代码',0,-278,32,muted);
      box(-239,-226,478,110,13,'#421f29');
      for(let i=0;i<14;i++)line(-211+31*i,-128,-188+31*i,-215,'#ee6c492e',13);
      for(let r=0;r<3;r++){
        for(let j=0;j<5;j++){
          const nx=(j-2)*149,ny=30+r*95,spot=j===[0,3,1][r];
          box(nx-68,ny-39,136,78,9,spot?'#163544':'#28415c');
          if(!spot)for(let i=0;i<3;i++)line(nx-43,ny-16+i*16,nx+13+12*i,ny-16+i*16,'#62839d',4);
        }
      }
      for(let j=0;j<3;j++){
        const q=ease(.12+j*.38,.78+j*.38),sx=(j-1)*151,ex=[-298,149,-149][j],ey=30+j*95;
        const x=lerp(sx,ex,q),y=lerp(-171,ey,q);
        line(sx,-171,sx,-66,colors[j]+'a1',2);
        line(sx,-66,ex,-66,colors[j]+'a1',2);
        line(ex,-66,ex,ey,colors[j]+'a1',2);
        box(x-67,y-38,134,76,10,colors[j]);
        paper(letters[j],x,y-1,42,'#0f2236',mono);
      }
      if(u>1.57)paper('坏区停用',0,-171,33,'#ffb1a3');
      paper(u<1.57?'拆分后移入空闲区':'同步更新代码地址',0,324,30,mint);
    }    function incoming(){
      save(-128,-40);orbit(251,2);voyager(0,0,.70);c.restore();
      save(151,81,1,-.022);
      c.shadowColor='#000a';c.shadowBlur=45;
      box(-191,-209,404,429,21,'#0a1e33f2');c.shadowBlur=0;
      paper('地面接收记录',12,-151,36,white,serif);
      scope(-152,-60,315,34,true,mint,2);
      line(-151,6,162,6,'#6e8eac65',2);
      for(let j=0;j<2;j++){
        const y=69+j*82,k= j===0&&u>.13;
        dot(-148,y,9,k?mint:'#92a9c1');
        paper(j?'科学数据':'工程遥测',-62,y,29,white);
        paper(k?'已读出':'待恢复',109,y,29,k?mint:muted);
      }
      c.restore();
    }
    function science(all){
      // 四行只表示回传通道的数量，不映射具体仪器的恢复先后。
      const on=all?4:2;
      for(let j=0;j<4;j++){
        const y=j*133-193,k=j<on;
        const color=k?[mint,'#92cdff',gold,'#9eecae'][j]:'#627284';
        box(-365,y-52,730,104,18,'#0e2139db');
        dot(-315,y,13,color);
        if(k)dot(-315,y,19+Math.sin(3*t+j)*4,color+'45');
        if(k)scope(-262,y,437,26,true,color,j*5);
        else line(-262,y,175,y,color,2);
        paper(k?'回传中':'调试中',270,y,32,color);
      }
      paper('科学数据通道示意',all?-131:0,305,27,muted);
    }
    function archive(){
      const items=[
        [shots[1].date,'初报','遥测乱码',red],
        [shots[6].date,'进展','工程数据可读',gold],
        [shots[8].date,'更新','四台仪器均回传',mint],
      ];
      for(let j=0;j<3;j++){
        const q=ease(.03+.46*j,.29+.46*j);
        save(0,-200+j*190+27*(1-q));c.globalAlpha*=.32+.68*q;
        const [date,tag,label,tint]=items[j];
        box(-375,-79,751,157,14,'#0c1e35e6');box(-375,-79,9,157,4,tint);
        text(date,-319,-32,32,tint,700,mono);
        text('0'+(j+1)+'  /  '+tag,326,-30,25,muted,700,mono,'right');
        text(label,-322,30,44,white,900,serif);
        c.restore();
      }
    }
    // 每个分镜都有独立的主画面。用同一时间尺贯穿十个镜头。
    const enter=ease(0,.16);
    save(figX+26*(1-enter),figY,(LAND?1:1.09)*(.96+.04*enter));
    if(page===0){orbit(340,2);voyager(0,-78,(LAND?.95:.86)+u*.080)}
    if(page===1)firstReport();
    if(page===3)readout();
    if(page===4)chip();
    if(page===5)relocate();
    if(page===6)incoming();
    if(page===7||page===8)science(page===8);
    if(page===9)archive();
    c.restore();
    if(page===2)delay();
    const tx=LAND?91:69,ty=LAND?214:1042,tw=LAND?814:942;
    save(tx,ty+(1-enter)*13);
    if(page!==2)text(shot.date,0,0,34,col,700,mono);
    if(page===9){
      text('原稿用词',0,106,33,red);
      text('芯片已修复',176,102,54,'#e0bbb9',900,serif);
      const cross=ease(.05,.34);
      line(167,112,167+(.65+.35*cross)*280,112-cross*14,red,8);
      text('更正',0,227,34,mint);
      text('迁移代码，绕开坏区',0,332,LAND?83:91,mint,900,serif,'left',tw);
      text('保留初报，分两次记录数据恢复。',0,465,LAND?36:42,white);
    }else if(page!==2){
      text(shot.title,-3,124,LAND?95:104,white,900,serif,'left',tw);
      text(shot.emphasis,-4,254,LAND?94:106,page===0?white:col,900,serif,'left',tw);
      text(shot.note,0,386,LAND?36:42,muted,500,'Noto Sans SC','left',tw);
    }
    if(page===0||page===1)scope(0,497,tw-14,29,false,red);
    if(page>=3&&page<=8){
      const legend=['','', '射电信号往返','飞行数据子系统    /    FDS','工程数据    +    科学数据',
              '分段迁移    /    重新寻址','状态确认    /    科学数据待恢复','已恢复    2 / 4','已恢复    4 / 4'][page];
      line(1,493,55,493,col,5);text(legend,82,493,32,col,700,'Noto Sans SC','left',tw-100);
    }
    c.restore();
    if(page===8&&t>14.51){
      const h=smooth(14.51,14.65,t);
      if(h>0)stamp(LAND?1603:815,LAND?746:896,h*(1+.25*Math.sin(h*Math.PI)));
    }
    const rail=LAND?830:1654;
    box(x,55,73,43,4,red);paper('追踪',x+36,75,28,white);
    text('深空通信   /   VOYAGER 1',x+98,77,28,muted,700,mono);
    text('NASA   /   JPL',W-x,77,26,white,700,mono,'right');
    line(x,125,W-x,125,'#bbd6ff3b',1.5);
    const span=(W-2*x+10)/shots.length;
    for(let j=0;j<10;j++){
      const left=x+j*span,d=(shots[j+1]?.frame??600)-shots[j].frame;
      box(left,rail,span-10,7,3,'#425774');
      const k=clamp((f-shots[j].frame+1)/d);
      if(k>0)box(left,rail,(span-10)*k,7,3,j<2?red:j<6?gold:mint);
    }
    text(('0'+(page+1)).slice(-2)+' / 10',x,rail+67,32,col,700,mono);
    text(shot.stage,x+189,rail+65,LAND?38:36,white,900);
    text(shot.credit,W-x,rail+66,LAND?29:25,muted,700,mono,'right');
    const cue=cueAt(A,t);
    if(cue)caption(c,cue.text,{y:H-(LAND?46:68),size:LAND?40:45,maxW:W-95,bg:'#030710e0'});
  },
});
