// C-212 彩色网点冒险漫画：四个镜头共用一只橘猫，输入提示词、举爪、敲键、飞上月球，最后拉回整页漫画。
scene({
  id:'C-212', name:'彩色网点冒险漫画', dur:8,still:7.46,
  fonts:["900 64px 'Noto Sans SC'","88px 'Ma Shan Zheng'"],text:'画个飞行员！选我就这只喵？啪发射去月球！',
  init(){
    const plate=mk(24,24),c=plate.getContext('2d');c.fillStyle='#18182a55';
    for(const a of [0,12]){c.beginPath();c.arc(a+5,a+5,3.5,0,TAU);c.fill();}
    return {plate};
  },
  draw(g,t,{plate}){
    const ink='#171528',paper='#fff9ea',red='#f34b35',fur='#ffac36',aqua='#73d5d9',gold='#ffdf49';
    const R=mulberry32(52),dots=g.createPattern(plate,'repeat');
    g.save();g.scale(SHORT/1080,SHORT/1080);g.lineWidth=7;g.lineJoin=g.lineCap='round';
    function form(path,fill,b=ink,n=7){
      const p=new Path2D(path);if(fill){g.fillStyle=fill;g.fill(p);}
      if(b){g.strokeStyle=b;g.lineWidth=n;g.stroke(p);}
    }
    function oval(x,y,r,d,col,c=ink,n=7){
      g.beginPath();g.ellipse(x,y,r,d,0,0,TAU);g.fillStyle=col;g.fill();
      if(c){g.strokeStyle=c;g.lineWidth=n;g.stroke();}
    }
    function words(s,x,y,n,c,o=0,b=ink){
      g.font="900 "+n+"px 'Noto Sans SC'";g.textAlign='center';
      if(o){g.lineWidth=o;g.strokeStyle=b;g.strokeText(s,x,y);}
      g.fillStyle=c;g.fillText(s,x,y);
    }
    function talk(x,y,txt,dir,age){
      if(age<0)return;
      const k=eOutBack(inv(0,.24,age)),a=txt.length*28+41;
      g.save();g.translate(x,y);g.scale(k,k);
      oval(0,0,a,71,paper);
      form('M-22 60 L'+dir+' 103 L25 60',paper);
      words(txt,0,18,49,ink);g.restore();
    }
    function cat(x,y,sz,angle,open,helm=false){
      g.save();g.translate(x,y);g.scale(sz,sz);g.rotate(angle);
      if(helm){oval(0,-5,191,185,'#dffaff');oval(0,-5,169,163,'#35506b');}
      form('M-131 -20 L-125 -134 Q-115 -147 -51 -91 Q3 -104 55 -93 L119 -145 Q131 -146 135 -26 C199 166 -195 166 -131 -20Z',fur);
      form('M-107 -63 L-107 -104 L-73 -80Z M82 -80 L112 -109 L111 -58Z','#fa715d',null);
      form('M-42 -95L-22 -60L-13 -96L6 -51L18 -96L31 -64L48 -93',ink,null);
      oval(0,55,96,44,paper,null);
      for(const s of [-1,1]){
        oval(s*59,-9,37,42,paper);
        oval(s*56,-4,17,21+7*open,ink,null);
        oval(s*57-6,-14,7,7,paper,null);
        for(let j=0;j<3;j++)form('M'+(s*106)+' '+(30+j*13)+'l'+(s*54)+' '+(j*14-9),null,ink,5);
      }
      form('M-12 28 Q0 21 12 28 L0 37Z',ink);
      if(open>.32)oval(0,58,21,9+13*open,red,ink,5);
      else form('M-28 46 Q-10 65 0 40 Q10 65 28 46',null,ink,5);
      if(helm){
        for(const s of [-1,1])oval(s*171,18,22,59,red);
        form('M-147 -99 Q-117 -169 -55 -166',null,'white',13);
        form('M-144 127 Q-5 185 144 124 L146 158 Q0 210 -145 158Z',red);
      }
      g.restore();
    }
    function rays(x,y,inner,n,col){
      g.save();g.translate(x,y);g.fillStyle=col;
      for(let j=0;j<n;j++){
        g.rotate(TAU/n);g.beginPath();g.moveTo(inner*(.81+R()*.37),0);g.lineTo(1100,-2);
        g.lineTo(1100,4+R()*31);g.fill();
      }g.restore();
    }
    const begin=[0,1.57,3.07,4.52],last=smooth(6.02,6.91,t);
    const w=LAND?1920:1080,h=LAND?1080:1920;
    const centers=LAND?[[501,303],[1419,303],[501,777],[1419,777]]:[[540,276],[540,732],[540,1188],[540,1644]];
    let focus=[0,0];
    for(const [i,start] of begin.entries())if(t>=start)focus=centers[i];
    g.fillStyle=paper;g.fillRect(0,0,w,h);
    if(!LAND){
      const y=keyAt([[0,801],[1.4,801],[1.9,848],[2.83,848],[3.39,1059],[4.44,1059],[4.96,1119]],t);
      focus=[540,y];
    }
    const punch=.035*Math.sin(36*t)*Math.exp(-Math.abs(3.36-t)*6);
    const zoom=lerp(LAND?2.12:1.14,LAND?1:.96,last)+punch;
    g.translate(w/2,h/2);g.scale(zoom,zoom);
    g.translate(-lerp(focus[0],w/2,last),-lerp(focus[1],h/2,last));
    for(let j=0;j<4;j++){
      const age=t-begin[j],p=smooth(0,.36,age);
      g.save();g.translate(centers[j][0]-440,centers[j][1]-216);
      g.beginPath();g.rect(0,0,880,432);g.clip();
      g.fillStyle=[aqua,gold,red,'#2857a2'][j];g.fillRect(0,0,880,432);
      g.fillStyle=dots;g.fillRect(0,0,880,432);
      if(age<0){
        rays(440,216,87,70,'#141a304b');words('0'+(j+1),440,276,169,paper,14);
      }else if(j===0){
        form('M0 349L880 336V432H0Z',gold);
        oval(237,336,135,134,fur);
        cat(232,210+13*Math.cos(t*4),1.04,-.14+.15*p,0);
        form('M346 371H686L763 171H486L430 342H346Z',ink);
        form('M458 341L502 191H736L674 341Z','#dfe8eb');
        words('✦',593,284,64,ink);
        oval(348,338-19*Math.abs(Math.sin(12*t)),58,33,fur);
        talk(598,88,'画个飞行员！',-119,age-.2);
      }else if(j===1){
        rays(294,223,197,72,ink);
        cat(305,264,1.37+.22*p,.16-.19*p,p);
        oval(573,361-147*p,58,112,fur);
        oval(573,322-147*p,69,59,fur);oval(573,331-147*p,35,26,'#ff7057',null);
        talk(689,84,'选我！',-80,age-.21);
      }else if(j===2){
        rays(486,239,115,65,ink);rays(417,222,107,34,gold);
        form('M262 314H629V404H262Z',ink);
        form('M264 259 H627 V360 H264Z',paper);
        words('ENTER',443,337,58,ink);
        const press=smooth(0,.17,age)-smooth(.28,.61,age);
        oval(453,16+press*117,125,157,fur);
        for(let i=0;i<3;i++)oval(363+i*89,114+press*105,55,66,fur);
        g.save();g.translate(180,191);g.rotate(-.27);words('啪！',0,29,132,gold,21);g.restore();
      }else{
        for(let i=0;i<48;i++){
          const x=(R()*970+970-((age*142)%970))%970,y=R()*440;
          oval(x,y,1+R()*5,3,paper,null);
        }
        oval(837,362,156,156,'#ffe6aa');oval(784,316,43,25,'#eda964',null);
        oval(865,395,36,22,'#eda964',null);
        const y=276+17*Math.sin(t*4);
        g.save();g.translate(314-98*(1-p),y);g.rotate(.19);
        form('M-180 98L-425 38L-310 103L-399 175L-155 148Z',gold,red,14);
        form('M-220 62 L-285 -29L-130 22 Q130 -5 299 92 Q200 188 -205 169Z',red);
        cat(2,-84,.79,.02,1,true);
        form('M-188 60Q105 38 293 94Q168 180 -159 158Z',paper);
        words('09',29,137,64,red);g.restore();
        talk(660,103,'去月球！',-132,age+.02);
      }
      g.strokeStyle=ink;g.lineWidth=16;g.strokeRect(0,0,880,432);g.restore();
    }
    g.restore();
  }
});
