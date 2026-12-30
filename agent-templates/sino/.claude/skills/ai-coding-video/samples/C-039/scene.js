// C-039 等距信息图：每段传送带的坡向都在 30° 网格上，跟随数据包依次经过四站，最后拉远。
scene({
  id:'C-039',name:'等距信息图',dur:5,still:4.64,
  fonts:["700 40px 'JetBrains Mono'","900 65px 'Noto Sans SC'","700 32px 'Noto Sans SC'"],
  text:'数据从哪里来？一条数据的旅程采集处理存储分发路传感器清洗与去噪份副本边缘节点已送达',
  draw(g,t){
    const u=SHORT/1080,w=W/u,h=H/u;
    const ink='#172f39',paper='#f6f2e9',teal='#1e9d87',red='#f06547',navy='#3b6684',gold='#ffbd3d',white='#fff9e9';
    const pts=LAND?[[279,504],[733,766],[1187,504],[1641,766]]:[[267,540],[813,855],[267,1170],[813,1485]];
    const times=[.12,1.14,2.16,3.18],colors=[teal,red,navy,gold];
    const titles=['采集','处理','存储','分发'],subs=['12 路传感器','清洗与去噪','3 份副本','CDN 边缘节点'];
    const cn=n=>(n>=48?'900 ':'700 ')+n+"px 'Noto Sans SC'",mono=n=>"700 "+n+"px 'JetBrains Mono'";
    function label(text,x,y,font,color,align='left'){
      g.textAlign=align;g.font=font;g.fillStyle=color;g.fillText(text,x,y);
    }
    function path(p,fill,c=ink,b=3){
      g.beginPath();p.forEach(([x,y])=>g.lineTo(x,y));
      if(fill){g.closePath();g.fillStyle=fill;g.fill();}
      if(c){g.lineWidth=b;g.strokeStyle=c;g.stroke();}
    }
    const line=(a,b,c=ink,n=3)=>path([a,b],null,c,n);
    function ellipse(x,y,a,b,color,border=ink){
      g.beginPath();g.ellipse(x,y,a,b,0,0,TAU);g.fillStyle=color;g.fill();
      if(border){g.strokeStyle=border;g.lineWidth=3;g.stroke();}
    }
    const tint=(color,f)=>'rgb('+hex2rgb(color).map(k=>Math.round(k*f))+')';
    // 以各站中心为原点，每条棱投影到 ±30°。
    const iso=(x,y,z)=>[(x-y)*.866,(x+y)*.5-z];
    function box(x,y,z,a,b,c,color){
      const at=(i,j,k)=>iso(x+(i-.5)*a,y+(j-.5)*b,z+c*k);
      path([at(0,1,0),at(1,1,0),at(1,1,1),at(0,1,1)],tint(color,.86));
      path([at(1,1,0),at(1,0,0),at(1,0,1),at(1,1,1)],tint(color,.68));
      path([at(0,0,1),at(1,0,1),at(1,1,1),at(0,1,1)],color);
    }
    function gear(x,y,r,angle){
      g.save();g.translate(x,y);g.scale(1,.577);
      for(const v of [14,0]){
        g.save();g.translate(0,v);g.rotate(angle);
        const rim=Array.from({length:48},(_,k)=>{
          const a=k*TAU/48,d=k%4<2?r:r*.826;return [Math.cos(a)*d,Math.sin(a)*d];
        });
        path(rim,v?ink:gold,ink,4);g.restore();
      }
      ellipse(0,0,r*.32,r*.32,white);ellipse(0,0,r*.12,r*.12,ink);g.restore();
    }
    const advance=clamp((t-.12)/1.02,0,3),i=Math.min(2,Math.floor(advance));
    const pull=smooth(2.72,3.95,t),mag=lerp(LAND?1.205:1.32,1,pull);
    const mid=h/2+(LAND?90:0);
    const cam=(j,d)=>{
      const pos=lerp(pts[i][j],pts[i+1][j],smooth(0,1,advance-i));
      if(LAND&&j===1)return lerp(551+(pos-504)*.024,d,pull);
      const bound=j===0?w/2:h/2;
      return lerp(clamp(pos-(j===1?65:0),bound/mag-94,bound*2-bound/mag+94),d,pull);
    };
    g.save();g.scale(u,u);g.lineJoin='round';g.lineCap='round';
    g.fillStyle=paper;g.fillRect(0,0,w,h);
    g.save();g.beginPath();g.rect(0,LAND?191:217,w,LAND?h-191:h-470);g.clip();
    g.translate(w/2,mid);g.scale(mag,mag);g.translate(-cam(0,w/2),-cam(1,mid));
    for(let k=-17;k<=21;k++)for(const s of [-1,1]){
      line([-200,k*84], [2250,k*84+s*2450*.577],'#e7e1d5',1.35);
    }
    for(let j=0;j<3;j++){
      const [x,y]=pts[j],[xx,yy]=pts[j+1],sx=Math.sign(xx-x),sy=Math.sign(yy-y);
      g.save();g.translate(x,y);
      const a=(xx-x),b=(yy-y),off=[sx*40,-sy*23];
      const p=(f,k,d=0)=>[a*f+off[0]*k,b*f+off[1]*k+d-12];
      path([p(0,-1,12),p(0,1,12),p(1,1,12),p(1,-1,12)],'#a9afa4');
      path([p(0,-1),p(0,1),p(1,1),p(1,-1)],'#60767b');
      for(let k=0;k<25;k++){
        const f=(k+t*5)%25/25;
        line(p(f,-.95),p(f,.95),'#98aca8',4);
      }
      for(const s of [-1,1])line(p(0,s),p(1,s),ink,4);
      for(let k=0;k<2;k++){
        const f=(t-.12)/1.02-j-k*.31;
        if(f<.19)continue;
        const q=(f-.19)%.62+.19;
        g.save();g.translate(...p(q,0));box(0,0,0,37,37,37,gold);
        box(0,0,37,7,36,1,white);g.restore();
      }
      g.restore();
    }
    function station(j){
      const [x,y]=pts[j],c=colors[j],on=smooth(times[j]-.22,times[j]+.12,t);
      g.save();g.translate(x,y);
      path([[-174,27],[12,-83],[207,28],[20,138]],'#d9d0bc',null);
      box(0,0,-10,206,206,33,ink);box(0,0,23,206,206,18,white);
      box(0,0,41,162,162,22,c);
      for(const v of [-1,1])for(const j of [-1,1])ellipse(...iso(v*88,j*88,42),5,3,ink,null);
      g.save();g.translate(0,-63);g.scale(1,.59+.41*on);g.translate(0,63);
      if(j===0){
        box(0,0,63,97,97,68,teal);box(0,0,131,42,42,21,ink);
        for(let i=-1;i<=1;i++)box(i*23,49,82,11,3,23,white);
        line([0,-148],[0,-222],ink,12);
        ellipse(0,-219,18,18,red);
        for(let i=0;i<3;i++)for(const a of [0,Math.PI]){
          g.beginPath();g.arc(0,-219,39+i*23,a-.8,a+.8);
          g.strokeStyle=Math.floor(t*5)%3===i?red:teal;g.lineWidth=9;g.stroke();
        }
      }else if(j===1){
        box(0,0,63,144,144,60,red);box(0,0,123,120,120,4,ink);
        const lid=(smooth(1,1.4,t)-smooth(1.88,2.35,t)*.48)*81;
        gear(-28,-138,52,2*t);gear(45,-125,32,-2*t);
        box(0,0,141+lid,147,147,14,red);
        for(let k=-1;k<=1;k++)box(k*27,0,155+lid,11,68,2,white);
      }else if(j===2){
        for(let k=0;k<3;k++){
          const y=-97-52*k-(1-smooth(2+k*.1,2.37+k*.1,t))*k*12;
          const band=g.createLinearGradient(-88,0,88,0);
          [[0,'#37546a'],[.24,navy],[.24,'#568aae'],[.65,'#568aae'],[.65,navy],[1,navy]].forEach(([v,c])=>band.addColorStop(v,c));
          ellipse(0,y+36,87,40,band);g.fillStyle=band;g.fillRect(-87,y,174,36);
          for(const x of [-87,87])line([x,y],[x,y+36]);
          ellipse(0,y,87,40,'#b3d3da');
          for(let j=0;j<3;j++)ellipse(-43+j*16,y+52,4,5,(j+k+Math.floor(5*t))%3?white:gold,null);
        }
        ellipse(0,-201,47,21,'#d4eaef');
      }else{
        box(0,0,63,61,61,85,teal);
        for(const s of [-1,1]){
          line([0,-112],[s*93,-161],ink,18);line([0,-112],[s*93,-161],gold,10);
          g.save();g.translate(s*95,-119);box(0,0,0,47,47,52,red);g.restore();
        }
        box(0,0,148,55,55,65,gold);
        for(let i=0;i<4;i++)box(-49+i*32,64,53,15,10,16,i%2?teal:navy);
      }
      g.restore();g.restore();
    }
    for(const j of [0,1,2,3])station(j);
    for(const j of [0,1,2,3]){
      const a=smooth(times[j],times[j]+.27,t);
      if(!a)continue;
      const [x,y]=pts[j],odd=j%2;
      const lx=LAND?x-119:odd?124:610,ly=LAND?(odd?363:768):y-78;
      g.save();g.globalAlpha=a;g.translate(0,16*(1-a));
      const p=LAND?[x,odd?y-293:y+152]:[x+(odd?-216:216),y-92];
      line(p,LAND?[x,odd?ly+86:ly-60]:[odd?lx+281:lx-28,y-92],ink,2);
      ellipse(...p,6,6,ink);
      ellipse(lx+37,ly-19,36,36,colors[j]);
      label('0'+(j+1),lx+37,ly-7,mono(34),j===3?ink:white,'center');
      label(titles[j],lx+93,ly,cn(59),ink);
      label(subs[j],lx+3,ly+59,cn(36),ink);g.restore();
    }
    g.restore();
    label('一条数据的旅程',67,LAND?129:150,cn(LAND?78:85),ink);
    const at=LAND?1257:76,ty=LAND?116:1799;
    line([69,LAND?184:206],[w-69,LAND?184:206],ink,3);
    if(!LAND)line([69,1684],[w-69,1684],ink,3);
    const n=Math.min(8,Math.max(0,Math.floor((t-3.55)/.093)+1));
    label('已送达',at,ty,cn(36),ink);
    label(n+' / 8',at+143,ty,mono(44),teal);
    for(let j=0;j<8;j++){
      const x=at+(LAND?308:364)+(LAND?39:72)*j,y=ty-36,c=j<n?teal:'#c9c9bb';
      ellipse(x,y,11,11,c,null);g.fillStyle=c;rr(g,x-13,y+15,26,33,8);g.fill();
    }
    g.restore();
  }
});
