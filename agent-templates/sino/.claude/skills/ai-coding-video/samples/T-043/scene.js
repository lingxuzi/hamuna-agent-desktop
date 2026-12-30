// T-043 黑板跟谱：把钢琴录音和新编的旋律、低音写进同一份谱。五线谱、逐字唱词、和弦、拍灯和琴键用同一个时钟，声部随乐段展开。
// 素材：两段 CC0 音频及配套分谱，见 assets.json。一个时间格是一枚八分音符。音高用 MIDI 音号，曲子在白键上弹。
(() => {
  const paper = '#fff6db', gold = '#ffdc72', blue = '#89d6ff', mint = '#80f1c6', rose = '#ff9a9d';
  const ink = '#123e38', chalk = "'Ma Shan Zheng', serif", digits = "'Playfair Display', serif";
  const voices = [
    {id:'lead', name:'旋律', col:gold}, {id:'rh', name:'右手', col:blue},
    {id:'lh', name:'左手', col:mint}, {id:'bass', name:'低音', col:rose}
  ];
  const whites = [0,2,4,5,7,9,11];
  const step = n => 7*Math.floor(n/12) + whites.indexOf(n%12);
  function path(g, svg, col, width=0) {
    const p = new Path2D(svg);
    if (width) { g.strokeStyle=col; g.lineWidth=width; g.stroke(p); }
    else { g.fillStyle=col; g.fill(p); }
  }
  function line(g,x,y,X,Y,col,w=2) {
    g.beginPath(); g.moveTo(x,y); g.lineTo(X,Y); g.strokeStyle=col; g.lineWidth=w; g.stroke();
  }
  function oval(g,x,y,a,b,col,ang=0) {
    g.fillStyle=col; g.beginPath(); g.ellipse(x,y,a,b,ang,0,TAU); g.fill();
  }
  function text(g,str,x,y,size,col,face=chalk,width=2000) {
    g.font=(face===digits?'italic ':'')+'400 '+size+'px '+face;
    g.fillStyle=col; g.textBaseline='middle'; g.textAlign='center';
    g.fillText(str,x,y,width);
  }
  function shine(g,x,y,r,col,opacity) {
    const grad=g.createRadialGradient(x,y,0,x,y,r);
    grad.addColorStop(0,col); grad.addColorStop(1,col+'00');
    g.save(); g.globalAlpha*=opacity; g.fillStyle=grad; g.fillRect(x-r,y-r,r*2,r*2); g.restore();
  }
  function star(g,x,y,r,c) {
    g.save(); g.translate(x,y); g.scale(r,r);
    path(g,'M0 -1.45 Q.1 -.16 .99 -.03 Q.08 .12 0 1.45 Q-.12 .14 -1 0 Q-.09 -.15 0 -1.45',c); g.restore();
  }
  function gradient(g, x,y,X,Y,stops) {
    const q=g.createLinearGradient(x,y,X,Y);
    stops.forEach(([p,c])=>q.addColorStop(p,c)); return q;
  }
  function board() {
    const cv=mk(W,H), g=cv.getContext('2d'), r=mulberry32(602);
    const slate=makePaper('#143d37',{w:W/2,h:H/2,grain:9,fiber:.48,blot:27,seed:12});
    g.drawImage(slate,0,0,W,H);
    shine(g,W*.67,H*.29,Math.max(W,H)*.59,'#60af92',.235);
    for(let j=0;j<90;j++) {
      g.save(); g.translate(W*r(),H*r()); g.rotate((r()-.5)*.7); g.scale(1,.08+r()*.17);
      shine(g,0,0,90+r()*380,j%2?'#bbddc1':'#042c27',.016+r()*.042); g.restore();
    }
    for(let j=0;j<1450;j++){
      const x=r()*W,y=r()*H;
      line(g,x,y,x+10+r()*154,y-10+r()*24,'rgba(236,248,219,.028)',r()*1.2);
    }
    vignette(g,.54,.24,'1,18,14');
    // 榉木框、粉笔槽和板擦只画一遍。
    function rail(x,y,len,h,a) {
      g.save(); g.translate(x,y); g.rotate(a);
      g.fillStyle=gradient(g,0,0,0,h,[[0,'#482a1c'],[.1,'#c8935e'],[.3,'#946038'],[.52,'#e8b57c'],[.63,'#b47d4a'],[1,'#59331d']]);
      g.fillRect(0,0,len,h);
      for(let j=0;j<305;j++) {
        const start=r()*len,v=r()*h;
        line(g,start,v,Math.min(len,start+25+r()*370),v+r()-.5,j%2?'#42201429':'#fff2be26',r()*1.8);
      }
      g.fillStyle=gradient(g,0,h,0,h+29,[[0,'#05140fc9'],[1,'#04150d00']]);
      g.fillRect(0,h,len,29); g.restore();
    }
    rail(0,H,H,15,-Math.PI/2); rail(W,0,H,15,Math.PI/2); rail(0,0,W,22,0);
    rail(W,H,W,42,Math.PI);
    g.save(); g.translate(W*.80,H-64);
    g.shadowColor='#081914c9'; g.shadowBlur=13; g.shadowOffsetY=8;
    g.fillStyle='#0b2929'; rr(g,-86,-14,172,25,5); g.fill();
    g.fillStyle=gradient(g,0,-6,0,18,[[0,'#ecce9c'],[.2,'#d8ae74'],[.82,'#bf8248'],[1,'#744a2c']]);
    rr(g,-87,-4,174,24,4); g.fill(); g.restore();
    [paper,gold,blue,rose,mint,paper,gold,rose,blue].slice(0,LAND?9:6).forEach((c,j)=>{
      g.save(); g.translate(W*.16+j*(LAND?106:89),H-53); g.rotate((r()-.5)*.143);
      const w=55+r()*23;
      g.shadowColor='#081914d0'; g.shadowBlur=6; g.shadowOffsetY=5;
      g.fillStyle=c; rr(g,-w/2,-8,w,16,3); g.fill();
      g.shadowColor='transparent'; g.fillStyle=gradient(g,0,-8,0,8,[[0,'#ffffff22'],[.24,'#ffffff68'],[.62,'#ffffff00'],[1,'#261e2060']]);g.fill();
      oval(g,w/2-2,0,3,7,'#4032274d'); g.restore();
    });
    g.lineCap='round';
    if(LAND) path(g,'M432 82 Q425 365 432 557 T430 971','#c0e5d34a',2);
    else path(g,'M81 345 Q474 339 742 345 T1001 342','#c0e5d350',2);
    return cv;
  }
  function boat(g,cx,cy,t,u) {
    g.save(); g.translate(cx,cy); if(!LAND) g.scale(.8,.8);
    const drift=Math.sin(t*.9)*6;
    // 月牙、星屑与水面上的倒影。
    g.save(); g.translate(-79,-66+drift*.3); g.rotate(-.31);
    shine(g,0,0,104,gold,.095);
    const crescent='M14 -54 C-42 -49 -37 30 29 42 C-18 78 -85 11 -40 -37 Q-18 -57 14 -54Z';
    path(g,crescent,'#fad96b23'); path(g,crescent,gold,3.8);
    g.save(); g.clip(new Path2D(crescent));
    for(let j=-50;j<64;j+=4.3) line(g,-60,j+12,22,j-36,'#ffe08b75',2.2); g.restore();
    path(g,'M-54 1 Q-53 41 -10 53',paper,1.4); g.restore();
    [[-153,-16,7],[-113,22,4],[-7,-88,10],[48,-121,4],[83,-71,9],[131,-37,6],[17,-48,4],[-144,-108,3],[151,4,5]].forEach(([x,y,r],j)=>{
      star(g,x,y,r*(1+.26*Math.cos(u*1.55+j)),j%3?paper:gold);
    });
    g.save(); g.setLineDash([3,10]);
    path(g,'M-41 -18 Q17 -70 56 -33 C129 35 106 -59 74 -32 Q59 -15 98 -21 Q132 -26 157 -85','#fbf4cbad',2.4);
    g.restore(); star(g,157,-85,10,gold);
    g.save(); g.translate(3+drift*1.5,48+Math.sin(u*.78)*5); g.rotate(-.08+Math.sin(t*1.9)*.066);
    const facets=[
      ['M-118 -21 L-42 -7 L4 -64 L90 -7 L127 -26 L77 32 L-66 32Z',blue],
      ['M-91 -10 L4 -64 L-5 12Z',paper],
      ['M-5 12 L4 -64 L86 -8Z',mint],
      ['M-118 -21 L29 3 L-7 32 L-66 32Z',paper],
      ['M-7 32 L127 -26 L77 32Z',blue]
    ];
    facets.forEach(([d,c],j)=>{
      path(g,d,ink); path(g,d,c+(j%2?'78':'48'));
      g.save(); g.clip(new Path2D(d));
      for(let k=-160;k<160;k+=5) line(g,k,-69,k+(j%2?61:-58),44,c+'83',2); g.restore();
      path(g,d,c,3.7);
    }); g.restore();
    for(let j=0;j<4;j++) {
      const n=164-19*j; g.beginPath();
      for(let x=-n;x<=n;x+=3) {
        const y=82+j*14+Math.sin(x*.045+j*2+t*2.8)*3.6+Math.cos(x*.1+t*2)*1.6;
        x===-n?g.moveTo(x,y):g.lineTo(x,y);
      }
      g.strokeStyle=[blue,mint,'#90daf2a0','#90daf25d'][j]; g.lineWidth=3.3-j*.4; g.stroke();
    }
    g.restore();
  }
  function label(g,s,t,u,b) {
    const x=LAND?228:222, y=LAND?115:147;
    g.save(); g.translate(x,y); g.rotate(-.056);
    text(g,s.title,0,0,LAND?106:95,paper);
    path(g,'M-149 62 Q-73 48 41 59 Q106 67 141 53 M-126 70 Q-70 62 -6 65',gold,4);
    star(g,155,-42,9,gold); star(g,171,-59,4,gold); g.restore();
    boat(g,LAND?225:541,LAND?353:181,t,u);
    const cx=LAND?229:862, cy=LAND?700:162, pulse=Math.exp(-3.3*Math.max(0,u%2));
    g.save(); g.translate(cx,cy);
    if(!LAND) g.scale(.91,.91);
    text(g,b.section[0]+' '+b.section[1],0,-108,LAND?54:50,rose);
    path(g,'M-150 -73 Q-100 -78 -64 -76 M64 -76 L144 -78 Q155 -78 155 -66 L154 65 Q155 75 142 76 L-139 78 Q-154 78 -154 67 L-156 -64 Q-156 -74 -150 -73','#d9f4df9d',2.7);
    star(g,-113,-109,6,rose); star(g,112,-109,6,rose);
    shine(g,0,1,129,gold,.04+.05*pulse);
    text(g,b.chord,0,-6,105+2*pulse,gold,digits,250);
    for(let j=0;j<4;j++) {
      const px=j*72-108, py=LAND?151:130, hit=u>=0&&Math.floor(u/2)%4===j;
      if(hit) { shine(g,px,py,41,gold,.38+.32*pulse); oval(g,px,py,13+3*pulse,13+3*pulse,gold); }
      g.strokeStyle=hit?paper:'#b9e0d2ae'; g.lineWidth=2.5;
      g.beginPath();g.arc(px,py,14,0,TAU);g.stroke();
    }
    g.restore();
    g.save(); g.translate(x,LAND?940:273); if(!LAND)g.scale(.92,.92);
    text(g,s.meter.join(' / '),-91,-4,42,paper,digits);
    oval(g,0,5,10,7,paper,-.32); line(g,8,5,8,-25,paper,3.4);
    text(g,'= '+s.bpm,81,-5,43,paper,digits);g.restore();
  }
  function songLine(g,b,u,t) {
    const x=LAND?1153:540, y=LAND?119:464;
    if(!b.text) {
      g.save(); g.translate(x,y);
      for(let j=0;j<5;j++) {
        const a=(j-2)*(LAND?106:87), h=Math.sin(j*1.4-t*2.5)*11;
        const col=[gold,blue,rose,mint,paper][j];
        g.save(); g.translate(a,h); g.rotate(.12*Math.cos(t*2+j));
        oval(g,-8,14,17,11,col,-.35); line(g,6,12,6,-39,col,5.6);
        path(g,'M6 -39 C7 -19 39 -21 28 5 C28 -15 7 -11 6 -20Z',col); g.restore();
      }
      for(let sign of [-1,1]){
        g.save();g.scale(sign,1);if(!LAND)g.scale(.88,.88);
        path(g,'M280 4 Q341 -27 381 -1 T490 -5',paper+'85',2.7);
        star(g,406,-36,8,gold);star(g,514,-15,4,gold); g.restore();
      }
      g.restore();return;
    }
    const gap=LAND?117:108, left=x-(b.text.length-1)*gap*.5;
    b.lead.forEach(e=>{
      const a=left+gap*e.index, age=u-e.start, on=age>=0&&age<e.size;
      const pulse=on?Math.exp(-age*4):0;
      if(on){
        shine(g,a,y,99,gold,.19);
        g.save();g.translate(a,y+47);
        path(g,'M-38 5 Q-11 -2 34 1 M-9 8 Q7 4 24 6',gold,3.1);
        star(g,46,-90,5+pulse*6,gold); g.restore();
      }
      text(g,e.word,a,y-(on?7:0)-5*pulse,on?103:93,on?gold:age<0?'#d4e6d3a0':paper);
    });
    const margin=left-gap*.78;
    star(g,margin,y,9,gold); star(g,x*2-margin,y,9,gold);
  }
  function clef(g,x,y,h,bass) {
    g.save(); g.translate(x,y); g.scale(h/20,h/20);
    if(bass) {
      path(g,'M-25 -18 C-26 -48 23 -49 23 -15 Q25 24 -30 46 Q13 22 9 -14 C6 -43 -20 -41 -21 -22 A10 10 0 1 1 -25 -18',paper);
      for(const d of [-30,-10])oval(g,34,d,4.4,4.4,paper);
    } else {
      path(g,'M2 38 C-30 24 -10 -7 11 3 C39 18 20 54 -8 49 C-28 46 -37 33 -36 16 C-35 -16 33 -48 5 -83 C-7 -74 -13 -56 -9 -32 L12 67 Q13 87 -9 86 Q-25 85 -24 69',paper,4);
      path(g,'M-9 -19 C-33 0 -43 23 -21 41 C-42 9 -6 -6 11 -36 Q28 -64 5 -84 Q20 -50 -9 -19 M1 38 C-18 24 -1 4 11 12 Q25 16 22 31 C40 0 1 -13 -12 11 Q-21 29 1 38',paper);
      oval(g,-17,68,9.8,10,paper);
    }
    g.restore();
  }
  // 中线音为 B4 或 D3。时值用空心符头、附点、符尾与成对的八分音符横梁区分。
  function row(g,events,v,y,h,opacity,geo) {
    if(opacity<.001)return;
    const {u,xAt,head,left,edge,right}=geo;
    const low=v.id==='lh'||v.id==='bass', mid=step(low?50:71);
    const dy=n=>y+(mid-step(n))*h/2;
    const c=v.col;
    g.save(); g.globalAlpha=opacity;
    text(g,v.name,LAND?504:92,y+1,LAND?36:42,c);
    for(let j=-2;j<=2;j++)line(g,left,y+h*j,right,y+h*j,'#cfecda75',1.6);
    clef(g,left+(LAND?47:42),y,h*.87,low);
    g.save(); g.beginPath(); g.rect(edge,y-6*h,right-edge,13*h); g.clip();
    for(let i=0;i<=geo.count;i++) {
      const x=xAt(8*i-(i===geo.count?0:.42));
      line(g,x,y-h*2,x,y+h*2,'#d2f1dcad',2);
      if(i===geo.count)line(g,x+9,y-h*2,x+9,y+h*2,paper,6);
    }
    for(const e of events) {
      const x=xAt(e.start), col=e.start<=u?c:'#e2ebe0b5', on=e.start<=u&&u<e.start+e.size;
      if((x<edge-165&&!on)||x>right+90)continue;
      if(!e.n) {
        if(e.size===8) {g.fillStyle=col;g.fillRect(x-9,y-h,20,h*.47);}
        else {
          g.save(); g.translate(x,y); g.scale(h/20,h/20);
          path(g,'M-4 -28 L8 -10 L-2 2 L9 14 Q-13 7 -4 28 Q-23 10 -4 8 L-12 -3 L-2 -16Z',col);g.restore();
        }
        continue;
      }
      const Y=dy(e.n), side=Math.sign(Y-y);
      const k=e.mate?dy(e.mate):Y;
      const dir=(Y+k)/2>=y?-1:1;
      const tail = dir<0?Math.min(Y,k):Math.max(Y,k);
      const stemY=tail+dir*2.83*h+(Y-tail)*.24, dx=-dir*.62*h;
      const played=Math.min(head,xAt(e.start+e.size)-6);
      if(played>x)line(g,x,Y,played,Y,c+(on?'ab':'3d'),on?4:2.6);
      if(on){
        const hit=Math.exp(-5*(u-e.start));
        shine(g,head,Y,41+hit*16,c,.65+hit*.28); oval(g,head,Y,4,4,paper);
        if(hit>.04) star(g,head+8,Y-18,hit*10,paper);
        shine(g,x,Y,38,c,.32);
      }
      for(let j=3;j*h<=Math.abs(Y-y)+.1;j++)line(g,x-.96*h,y+side*j*h,x+.96*h,y+side*j*h,col,2.1);
      if(e.size<8) {
        line(g,x+dx,Y,x+dx,stemY,col,2.6);
        if(e.mate && e.beam) {
          const to=xAt(e.start+1)+dx, end=tail+dir*2.83*h+(k-tail)*.24;
          g.save();g.lineCap='butt';line(g,x+dx-1,stemY,to+1,end,col,h*.32);g.restore();
        } else if(!e.mate && e.size===1) {
          g.save();g.translate(x+dx,stemY);g.scale(h/20,-dir*h/20);
          path(g,'M0 0 C0 14 27 18 13 43 C18 20 2 23 0 13Z',col);g.restore();
        }
      }
      oval(g,x,Y,h*(e.size===8?.85:.7),h*.49,col,-.34);
      if(e.size>=4)oval(g,x,Y,h*.45,h*.245,ink,e.size===8?.45:-.5);
      if(e.size===3||e.size===6)oval(g,x+h*1.08,Y-((mid-step(e.n))%2?0:h/2),h*.15,h*.15,col);
      if(e.word){
        g.save();g.globalAlpha*=smooth(21,47,Math.min(x-edge,right-x));
        text(g,e.word,x,y+h*4.34,LAND?34:40,on?gold:e.start<=u?paper:'#d2e4d5b5');
        g.restore();
      }
    }
    g.restore();g.restore();
  }
  function scoreArea(g,s,u,b) {
    const intro=smooth(5.5,7.85,u), outro=smooth(64,66.2,u);
    const sing=intro*(1-outro), full=smooth(29.6,31.92,u)*(1-outro);
    const two=LAND?[313,376,665,768]:[715,888,1300,1480];
    const three=LAND?[319,527,715,778]:[742,1100,1415,1475];
    const four=LAND?[305,483,617,752]:[722,1005,1224,1447];
    const ys=two.map((v,i)=>lerp(lerp(v,three[i],sing),four[i],full));
    const h=LAND?lerp(lerp(22,18.8,sing),16.4,full):lerp(lerp(28,25,sing),23.2,full);
    const {left,edge,right}=s.layout;
    const pitch=LAND?80:70, count=s.bars.length, end=count*8;
    const fixed=LAND?1014:475;
    // 首尾不足一屏的地方由指针接力，以免最后一小节滚出屏幕。
    const head=clamp(fixed, right-30-(end-u)*pitch, edge+61+u*pitch);
    const xAt=k=>head+(k-u)*pitch;
    const y0=LAND?228:611, y1=LAND?811:1544;
    const glow=gradient(g,head-52,0,head+52,0,[[0,'#ffeb9200'],[.46,'#ffeb922a'],[.5,'#fffabc4d'],[.54,'#ffeb922a'],[1,'#ffeb9200']]);
    g.fillStyle=glow;g.fillRect(head-52,y0,104,y1-y0);
    line(g,head,y0,head,y1,'#fff4b5cf',2.4);
    for(const [yy,d] of [[y0,1],[y1,-1]]){
      g.save();g.translate(head,yy);g.scale(1,d);path(g,'M-10 -2 H10 L0 12Z',gold);g.restore();
    }
    g.save();g.beginPath();g.rect(edge,0,right-edge,H);g.clip();
    for(let i=0;i<count;i++){
      const x=xAt(8*i);
      if(x<edge-100||x>right+100)continue;
      const c=s.bars[i]===b?gold:'#dcedc0a6';
      // 让小节号和和弦整体隐去，避免在谱面边界露出半个字。
      const size=LAND?38:43, sx=x+24;
      g.font='italic 400 '+size+'px '+digits;
      const half=g.measureText(s.bars[i].chord).width/2+7;
      g.globalAlpha=smooth(0,49,Math.min(sx-edge,right-sx)-half);
      text(g,s.bars[i].chord,sx,y0-(LAND?37:39),size,c,digits);
      g.globalAlpha=smooth(16,42,Math.min(x-15-edge,right-x+15));
      text(g,String(i+1),x-15,y1+(LAND?21:30),LAND?24:29,'#d2e8d9c8',digits);
    }
    g.restore();
    const geo={u,xAt,left,edge,right,head,count};
    const opacities=[smooth(.68,.98,sing),1,1,smooth(.55,.97,full)];
    voices.forEach((v,i)=>row(g,s.partsByVoice[i],v,ys[i],h,opacities[i],geo));
    for(const x of [edge,right-60]){
      const y=LAND?232:616,ht=LAND?573:925;
      g.drawImage(s.shade,x,y,60,ht,x,y,60,ht);
    }
    // 补回左侧淡入区的谱线，保持每条线从谱号到音符连续。
    g.save();
    g.strokeStyle=gradient(g,edge,0,edge+(right-edge)*.047,0,[[0,'#cfecda75'],[1,'#cfecda00']]);
    g.lineWidth=1.6;
    ys.forEach((y,i)=>{
      g.globalAlpha=opacities[i];g.beginPath();
      for(let j=-2;j<=2;j++){g.moveTo(edge,y+h*j);g.lineTo(edge+60,y+h*j);}
      g.stroke();
    });
    g.restore();
  }
  function keyboard(g,s,u) {
    const x=LAND?517:76,w=(LAND?1310:928)/23,h=LAND?118:164,y=LAND?866:1644;
    const active={};
    s.partsByVoice.forEach((list,j)=>{
      const e=list.find(a=>a.n&&a.start<=u&&a.start+a.size>u);
      if(e)(active[e.n] ||= []).push(voices[j].col);
    });
    g.save();g.translate(x,y);
    g.fillStyle='#082b28';rr(g,-8,-9,23*w+16,h+22,10);g.fill();
    const ivories=Array.from({length:39},(_,i)=>40+i).filter(n=>whites.includes(n%12));
    ivories.forEach((n,i)=>{
      const key=i*w, colors=active[n], press=colors?5:0;
      const ivory=gradient(g,0,0,0,h,[[0,'#a59e80'],[.22,'#d2d0b6'],[.77,'#f5efd9'],[1,'#eee4c9']]);
      g.fillStyle=colors?colors[0]:'#ada788';rr(g,key+1,0,w-2,h+5,4);g.fill();
      if(colors){
        const c=colors[0];
        g.fillStyle=gradient(g,0,0,0,h,[[0,ink],[.55,c],[1,c]]);
      } else g.fillStyle=ivory;
      rr(g,key+1,0,w-2,h+press,4);g.fill();
      const mid=key+w*.5;
      if(colors) {
        if(colors.length>1){g.fillStyle=colors[1];g.fillRect(mid,h*.6,w*.5-2,h*.4+2);}
        shine(g,mid,h*.71,w*.9,colors[0],.38);
        oval(g,mid,h-16,6,6,ink);
      } else if(n%12===0)text(g,'C'+(n/12-1),mid,h-17,20,'#38594e',digits);
    });
    for(let i=0;i<ivories.length-1;i++)if(ivories[i+1]-ivories[i]===2) {
      const bx=(i+1)*w-.32*w;
      g.fillStyle='#112e2b84';rr(g,bx+3,0,.64*w,h*.595+6,5);g.fill();
      g.fillStyle='#071b1d';rr(g,bx,0,.64*w,h*.593,5);g.fill();
      g.fillStyle=gradient(g,bx,0,bx+w*.64,0,[[0,'#172b2b'],[.21,'#354947'],[.84,'#203635'],[1,'#0e2625']]);
      rr(g,bx+2,0,w*.64-4,h*.54,3);g.fill();
      line(g,bx+4,h*.535,bx+w*.64-4,h*.535,'#6a7970',1.7);
    }
    g.restore();
  }
  scene({
    id:'T-043',name:'黑板跟谱',dur:31.5,still:18.9,
    fonts:["400 85px 'Ma Shan Zheng'","italic 400 42px 'Playfair Display'"],
    text:'纸船谣前奏主歌副尾旋律右手左低音ADEFGmC/0123456789=',
    async init(){
      const s=JSON.parse(await loadText('score.json'));
      const lyric=s.bars.map(b=>b.text).join('');
      await document.fonts.load("400 93px 'Ma Shan Zheng'",lyric+s.title);
      s.partsByVoice=voices.map(()=>[]);
      s.bars=s.bars.map((b,i)=>{
        const bar={...s.parts[b.part],...b};
        voices.forEach(({id},j)=>{
          let k=0,letter=0;
          const list=(bar[id].length?bar[id]:[[0,8]]).map(([n,size])=>{
            const e={n,size,start:8*i+k};
            if(id==='lead'&&n){ e.word=b.text[letter];e.index=letter++; }
            k+=size; return e;
          });
          list.forEach((e,n)=>{
            const next=list[n+1];
            if(e.size===1&&!(e.start%2)&&next?.size===1){
              e.mate=next.n; e.beam=true; next.mate=e.n;
            }
          });
          bar[id]=list; s.partsByVoice[j].push(...list);
        });
        return bar;
      });
      s.layout={left:LAND?558:149,edge:LAND?661:239,right:LAND?1851:1015};
      s.board=board();s.grit=makeGrain(W,H,.45,231);
      const {edge,right}=s.layout, shade=mk(W,H), g=shade.getContext('2d');
      g.drawImage(s.board,0,0); g.globalCompositeOperation='destination-in';
      // 仅遮谱面边缘，给进入与离开画面的音符一小段渐变。
      g.fillStyle=gradient(g,edge,0,right,0,[[0,'#fff'],[.047,'#ffffff00'],[.957,'#ffffff00'],[1,'#ffffffed']]);
      g.fillRect(0,0,W,H); s.shade=shade;
      return s;
    },
    draw(g,t,s) {
      const u=Math.min((t-s.offset)*s.bpm/30,s.bars.length*8-.001);
      const b=s.bars[Math.max(0,Math.floor(u/8))];
      g.lineJoin=g.lineCap='round';g.drawImage(s.board,0,0);
      label(g,s,t,u,b);songLine(g,b,u,t);scoreArea(g,s,u,b);
      keyboard(g,s,u);
      g.globalAlpha=.22;g.drawImage(s.grit,0,0);
    }
  });
})();
