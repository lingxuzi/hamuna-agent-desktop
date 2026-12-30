// T-042 插画式个人年度手记：随档案切换晨光书页与星夜代码，联动主数字、全年热力图和成就徽章。
scene({
  id:'T-042',name:'插画式个人年度手记',dur:15,still:4.5,
  fonts:["900 68px 'Noto Serif SC'","900 72px 'Noto Sans SC'","700 28px 'JetBrains Mono'"],
  text:'我的年度手记晨光读者代码夜行者林微陈默全年活跃精读书籍代码提交峰值个人年报',
  async init(){
    const A=await loadAssets();
    const {profiles}=JSON.parse(await loadText('users_annual.json'));
    return {A,profiles};
  },
  draw(c,t,{A,profiles}) {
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
    const colors=[
      {sky:['#fff7df','#ffdfae','#f79363'],base:'#3e2019',ink:'#a83919',soft:'#743b27',rays:'#ec713e',foil:'#e45423',paper:'#fffae9'},
      {sky:['#0c1533','#182969','#5339a0'],base:'#f4fcff',ink:'#79f2d7',soft:'#b9cdfb',rays:'#7778ff',foil:'#5be6ce',paper:'#172c61'}
    ];
    const rand=mulberry32(36012);
    // 日出 / 星夜，书页围绕书脊逐页错开，提交图层沿法向堆叠。
    function artwork(i,sz,x,y) {
      const pal=colors[i];
      save(x,y,sz);
      for(let j=0;j<17;j++){
        c.strokeStyle=i?'#a6c5ff3a':'#f9955b65';c.lineWidth=1.5;
        c.beginPath();c.ellipse(0,0,282+j*8,268+j*7,-.32+.04*Math.sin(t),0,TAU);c.stroke();
      }
      c.save();c.shadowColor=i?'#7cb4ff':'#ffd765';c.shadowBlur=63*sz;
      dot(0,0,271,i?gradient(0,-280,0,220,'#b5cffd','#646fea','#2b3595'):gradient(0,-280,0,240,'#fffcd3','#ffbe45','#f75d23'));
      c.restore();
      if(i)dot(67,-62,217,'#1c2666');
      for(let j=0;j<34;j++){
        const a=j*2.39996, r=286+(j*157%149);
        const xx=Math.sin(a)*r,yy=Math.cos(a)*r+8*Math.sin(j+t*1.5);
        const k=j%6===0?12:3.6;
        const col=i?'#c0f5ff':'#e9642a';
        line(xx-k,yy,xx+k,yy,col,2);line(xx,yy-k,xx,yy+k,col,2);
      }
      save(0,48+12*Math.sin(1.3*t),1,-.09+Math.sin(t*.92)*.04);
      if(!i){
        // 书的两侧有独立页束，每一层用曲线连接封底与页尖。
        for(const sign of [-1,1]){
          c.save();c.scale(sign,1);
          for(let k=0;k<14;k++){
            const a=k/13,fu=14*Math.sin(t*1.85+2*a);
            const tip=324-64*a,top=-40-98*a+fu;
            c.beginPath();c.moveTo(0,8);
            c.bezierCurveTo(96,-78-140*a,174,top-44,tip,top);
            c.lineTo(tip+28,top+244);
            c.bezierCurveTo(245,top+217,122,top+193,0,244);
            c.closePath();
            c.fillStyle=k===0?'#b83413':gradient(0,0,tip,0,'#c0683b','#fff5c9','#fffefd');
            c.fill();c.lineWidth=k===0?22:1.3;c.strokeStyle=k===0?'#8b2a13':'#ba7547';c.stroke();
          }
          for(let k=0;k<6;k++){
            const yy=31+k*24;
            c.beginPath();c.moveTo(41,yy);c.quadraticCurveTo(130,yy-78,223,yy-75);
            c.strokeStyle=k===0?'#e05a23':'#be805749';c.lineWidth=k===0?9:4;c.stroke();
          }
          c.restore();
        }
        c.fillStyle='#d53f1d';c.fill(new Path2D('M 15 215 L 54 192 L 52 304 L 33 287 L 12 316 Z'));
        for(let j=0;j<3;j++){
          save(-104+j*102,-245-j%2*42+Math.sin(t+j)*15,1-j*.14,-.18);
          c.beginPath();c.moveTo(-32,0);c.quadraticCurveTo(-10,-4,0,14+6*Math.sin(t*3));
          c.quadraticCurveTo(9,-4,32,-3);c.strokeStyle='#744625';c.lineWidth=5;c.stroke();c.restore();
        }
      } else {
        for(let k=0;k<4;k++){
          save(0,182-k*(86+6*Math.sin(t)),1,.04);
          c.transform(1,.135,-.48,.64,0,0);
          c.shadowColor='#05065399';c.shadowBlur=23*sz;
          box(-255,-151,510,314,35,gradient(-200,0,230,0,'#534ade','#4ef0cd','#3442b0'));
          c.shadowBlur=0;
          box(-254,-168,508,316,35,gradient(-210,-180,210,180,k===3?'#121a59':'#4c5ee3','#262882','#4277c7'));
          c.strokeStyle=k===3?'#91fff6':'#98c2ff';c.lineWidth=3;rr(c,-254,-168,508,316,35);c.stroke();
          for(let j=0;j<3;j++)dot(-212+j*24,-132,7,['#ff9e96','#fff1ad','#63fbe4'][j]);
          if(k===3){text('</>',4,-9,171,'#82ffda',700,mono,'center');}
          c.restore();
        }
      }
      c.restore();c.restore();
    }
    function backdrop(i,x,y,w,h) {
      const pal=colors[i];c.fillStyle=gradient(x,y,x+w*.33,y+h,...pal.sky);c.fillRect(x,y,w,h);
      for(let k=0;k<132;k++){
        const xx=x+rand()*w,yy=y+rand()*h;
        dot(xx,yy,rand()*(i?2.6:1.6)+.3,i?'#e1edff75':'#cf6a2e48');
      }
    }
    function badge(i,x,y,width) {
      const p=profiles[i],{base,ink,paper}=colors[i];
      save(x,y,width/450);
      box(0,-48,450,96,48,paper);
      save(55,0,1,t*.14);
      for(let k=0;k<16;k++){c.rotate(TAU/16);box(-9,-39,18,18,4,ink)}
      dot(0,0,32,ink);c.restore();
      text('★',55,-2,36,paper,900,'Noto Sans SC','center');
      text(p.badge,114,-2,41,base,900,serif);c.restore();
    }
    function heat(i,x,y,w,lt){
      const p=profiles[i], pal=colors[i],d=w/52;
      const fill=i?['#314679','#4473b2','#508fe4','#58c5cc','#86ffe0']:['#f5d7b4','#ffb46e','#f48943','#d8461f','#8d2315'];
      text('52 周热度分档   /   低 → 高',x,y-48,27,pal.soft);
      text(p.peak_month,x+w,y-48,29,pal.base,700,'Noto Sans SC','right');
      p.weekly_heatmap.forEach((level,k)=>{
        const week=Math.floor(k/7),day=k%7;
        const d1=d*.81, a=smooth(.05,.55,lt-week*.009-day*.017);
        box(x+d*week,y+day*d,d1,d1,Math.min(5,d*.18),fill[0]);
        if(a>0)box(x+d*week,y+day*d+(1-a)*d1,d1,d1*a,Math.min(5,d*.18*a),fill[level]);
      });
    }
    function portrait(i,lt){
      const p=profiles[i],pal=colors[i],x=LAND?100:68;
      backdrop(i,0,0,W,H);
      artwork(i,LAND?1.01:1.02,LAND?1390:W/2,LAND?492:608);
      text('年度手记',x,90,40,pal.base,900,serif);
      text('0'+(i+1)+'   /   02',W-x,90,29,pal.soft,700,mono,'right');
      line(x,143,W-x,143,pal.base+'55');
      const yy=LAND?239:1120;
      if(!LAND)text(p.alias,W/2,225,59,pal.base,900,serif,'center');
      else text(p.alias,x,yy,66,pal.base,900,serif);
      const cy=LAND?445:1168;
      const value=i?p.primary_metric.value.split(' ')[0]:String(p.active_days);
      text(value,x,cy,LAND?196:187,pal.ink,900,mono);
      const numW=c.measureText(value).width;
      text(i?'次提交':'天活跃',x+numW+30,cy+13,56,pal.base,900,serif);
      text(i?('累计活跃 '+p.active_days+' 天   ·   '+p.primary_metric.sub):('精读 '+p.primary_metric.value+'   ·   摘录 '+p.secondary_metric.value+'笔记'),x,cy+149,LAND?40:44,pal.base);
      heat(i,x,LAND?738:1472,LAND?799:944,lt);
      badge(i,LAND?1188:x,LAND?889:1694,LAND?424:385);
      text('条件  '+p.badge_rule,LAND?1396:W-x,LAND?966:1690,LAND?23:22,pal.soft,700,'Noto Sans SC',LAND?'center':'right',LAND?710:510);
    }
    function collection(end){
      c.fillStyle='#f5f0e4';c.fillRect(0,0,W,H);
      const y=LAND?170:306;
      text(end?'两份年报，各有故事':'同一模板，两份年报',W/2,y-35,LAND?77:83,'#162949',900,serif,'center');
      const ww=LAND?793:916,hh=LAND?646:633;
      for(let i=0;i<2;i++){
        const x=LAND?(i?991:136):82;
        const top=(LAND?253:405+i*655)-Math.sin(t*1.8+i)*9;
        save(x,top);c.shadowColor='#20264133';c.shadowBlur=26;c.shadowOffsetY=12;
        box(0,0,ww,hh,34,'#fff');c.shadowBlur=c.shadowOffsetY=0;rr(c,0,0,ww,hh,34);c.clip();
        backdrop(i,0,0,ww,hh);
        const p=profiles[i],pal=colors[i];
        artwork(i,.547,ww-218,hh*.52);
        text(p.alias,49,92,43,pal.base,900,serif);
        text(i?'全年代码提交':'累计活跃',49,210,34,pal.soft);
        text(i?p.primary_metric.value.split(' ')[0]:String(p.active_days),42,315,i?118:140,pal.ink,900,mono);
        text(i?'次提交':'天活跃',49,425,40,pal.base,900);
        badge(i,42,546,362);c.restore();
      }
      if(end)text('匿名档案    /    批量输出    /    隐私不落库',W/2,LAND?938:1770,32,'#445268',700,'Noto Sans SC','center');
    }
    const cuts=[0,2.55,6.65,10.75];
    const panels=[()=>collection(false),()=>portrait(0,t-cuts[1]),()=>portrait(1,t-cuts[2]),()=>collection(true)];
    const idx=cuts.findLastIndex(at=>t>=at-.26);
    const k=idx>0?smooth(cuts[idx]-.26,cuts[idx]+.26,t):1;
    if(k<1)panels[idx-1]();
    c.save();
    c.beginPath();c.rect((1-k)*W,0,W,H);c.clip();panels[idx]();c.restore();
    if(k<1)line((1-k)*W,0,(1-k)*W,H,'#fffbeb',8);
    const cue=cueAt(A,t);
    if(cue)caption(c,cue.text,{size:LAND?36:42,maxW:W-85,y:H-(LAND?29:66),bg:'#0e1b32eb'});
  },
});
