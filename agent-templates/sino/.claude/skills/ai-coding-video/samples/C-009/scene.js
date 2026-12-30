// C-009 白板讲解：笔尖沿手绘轮廓和字迹逐段移动，四幅简笔画串起一句话成片的流程，末秒停在完整板书。
scene({
  id:'C-009',name:'白板讲解',dur:5,still:4.6,
  fonts:["108px 'Ma Shan Zheng'"],text:'一句话，怎么变成视频？提示词写代码逐帧渲染合成片每秒帧共秒',
  draw(g,t) {
    const u=SHORT/1080, w=W/u,h=H/u;
    const green='#087c62', blue='#155aba', red='#d54939', black='#202b37', purple='#6d49ac';
    const colors=[blue,purple,red,green], names=['一句提示词','写代码','逐帧渲染','合成视频'];
    const end=smooth(3.32,4.04,t), zoom=1+(1-end)*(LAND?.135:.1);
    const centers=LAND?[[302,469],[743,469],[1179,469],[1612,469]]:[[308,608],[762,608],[762,1136],[308,1136]];
    const drift=(LAND?107:38)*(1-end)*Math.cos(Math.PI*smooth(.55,3.2,t));
    g.save();g.scale(u,u);
    g.fillStyle='#c2bdb2';g.fillRect(0,0,w,h);
    g.translate(w/2+drift,h/2+(LAND?25:71)*(1-end));g.scale(zoom,zoom);g.translate(-w/2,-h/2);
    const rect=(x,y,a,b,r,c)=>{rr(g,x,y,a,b,r);g.fillStyle=c;g.fill();};
    const disk=(x,y,r,c)=>{g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=c;g.fill();};
    g.shadowColor='#37362d80';g.shadowBlur=16;g.shadowOffsetY=10;
    rect(32,38,w-64,h-86,24,'#6a7278');g.shadowColor='transparent';
    rect(35,39,w-70,h-92,23,'#cdd2d4');rect(48,53,w-96,h-121,15,'#69757b');
    const shine=g.createLinearGradient(0,0,w,h);
    for(const [k,c] of [[0,'#edf3f5'],[.32,'#ffffff'],[.33,'#f7fafb'],[.72,'#eff5f5'],[1,'#ffffff']])shine.addColorStop(k,c);
    rect(52,58,w-104,h-131,12,shine);
    for(const [x,y,col] of [[98,109,blue],[w-99,109,red],[w-161,109,'#ffb528']]){
      disk(x+2,y+5,23,'#24374940');disk(x,y,22,col);disk(x-6,y-8,7,'#ffffff80');
    }
    const tray=h-82;
    rect(w/2-351,tray,702,26,7,'#949ea3');
    for(let j=0;j<3;j++){
      const x=w/2-319+j*156;
      rect(x,tray-26,145,26,7,'#dfe3e4');rect(x+92,tray-26,53,26,7,colors[j]);
      rect(x+8,tray-23,13,20,2,colors[j]);
    }
    rect(w/2+184,tray-50,136,50,7,'#344354');rect(w/2+187,tray-49,130,33,5,'#526374');
    g.lineCap='round';g.lineJoin='round';
    let tip=null;
    const pen=(points,start,duration,c,width=8)=>{
      const p=inv(start,start+duration,t);
      g.strokeStyle=c;g.lineWidth=width;
      const q=drawPartial(g,points,p);if(q&&p<1)tip=[...q,c];
    };
    const write=(label,x,y,size,c,start,dur)=>{
      const p=inv(start,start+dur,t);
      if(!p)return;
      g.font=size+"px 'Ma Shan Zheng'";g.fillStyle=c;
      const e=textReveal(g,label,x,y,p,'center');
      if(p<1)tip=[e,y-size*(.34+.18*Math.sin(82*t)),c];
    };
    const hy=LAND?232:285;
    write('一句话，怎么变成视频？',w/2,hy,LAND?108:77,black,.03,.52);
    pen(linePts(w/2-205,hy+35,w/2+191,hy+29,35,4,49),.5,.16,red);
    // 图标采用独立笔画，在统一的局部坐标内按弧长描出。
    const circ=(x,y,r)=>circlePts(x,y,r,52,-1.3,TAU-1.23,.038,62);
    const pictograms=[
      [[[-126,-79],[127,-76],[124,53],[-27,55],[-76,96],[-68,54],[-126,52],[-126,-79]],
       [[-76,-31],[79,-32]],[[-74,9],[15,10]]],
      [rectPts(-119,-82,238,144,3,1),[[-119,62],[-148,88],[148,88],[118,62]],
       [[-39,-42],[-75,-10],[-39,16]],[[16,-59],[-13,35]],[[47,-38],[77,-9],[47,17]]],
      [[[-118,40],[-119,-98],[76,-100],[76,-75]],[[-94,67],[-95,-73],[101,-75],[102,-48]],
       rectPts(-70,-49,196,140,3,53),[[-58,70],[-9,15],[30,54],[60,28],[118,75]],circ(77,-12,15)],
      [circ(0,0,104),[[-31,-52],[55,-1],[-30,51],[-31,-52]],[[104,-88],[137,-120]],[[127,-53],[166,-69]]]
    ];
    for(let i=0;i<4;i++){
      const start=.66+i*.7, [x,y]=centers[i], color=colors[i], paths=pictograms[i];
      if(i){
        const [ox,oy]=centers[i-1], dx=Math.sign(x-ox),dy=Math.sign(y-oy);
        const ax=(x+ox)/2+dx*35,ay=(y+oy)/2+dy*87;
        pen([[ax-73*dx,ay-73*dy],[ax,ay],[ax-23*dx+19*dy,ay-23*dy-19*dx],
          [ax,ay],[ax-23*dx-19*dy,ay-23*dy+19*dx]],start-.11,.11,black,7);
      }
      paths.forEach((path,k)=>{
        const slot=.39/paths.length;
        pen(path.map(([a,b])=>[x+a,y+b]),start+slot*k,slot,color,8);
      });
      write(names[i],x,y+209,LAND?69:66,color,start+.38,.21);
    }
    const bottom=LAND?876:1553;
    write('每秒 30 帧 × 5 秒 = 150 帧',w/2,bottom,LAND?69:62,black,3.46,.41);
    pen(linePts(w/2+(LAND?204:180),bottom+25,w/2+(LAND?387:350),bottom+20,22,3,91),3.87,.16,green,7);
    if(tip){
      const [x,y,color]=tip;
      g.save();g.translate(x,y);g.rotate(-.76+.05*Math.sin(t*12));
      g.shadowColor='#0b172942';g.shadowOffsetY=12;g.shadowBlur=12;
      rect(22,-19,208,38,10,'#e6e8e8');g.shadowColor='transparent';
      penTip();
      function penTip(){
        g.fillStyle=color;g.fill(new Path2D('M0 0L28 -14L28 14Z'));
        rect(22,-19,39,38,6,color);rect(188,-19,48,38,6,color);rect(69,-14,111,6,3,'white');
      }
      g.restore();
    }
    g.restore();
  }
});
