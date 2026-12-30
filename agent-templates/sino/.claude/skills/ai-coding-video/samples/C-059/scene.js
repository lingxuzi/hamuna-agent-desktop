// C-059 分屏“跑酷 + 讲解”：Three.js 用体素搭出跑者与街道，人物、金币和右侧图表使用同一个高度函数，起跳、到顶和落地时刻逐帧对应。
const takeoffs=[1.2,3.1], v0=6, gravity=15, peak=v0/gravity, flight=2*peak;
const heightAt=q=>Math.max(0,v0*q-gravity*q*q/2);
const elapsed=t=>clamp(t-(t<takeoffs[1]?takeoffs[0]:takeoffs[1]),0,flight);
const lane=t=>2.6*(smooth(2.18,2.73,t)-smooth(4.05,4.61,t));
scene({
  id:'C-059',name:'分屏“跑酷 + 讲解”',dur:5,still:3.5,libs:['three'],
  fonts:["900 60px 'Noto Sans SC'","700 34px 'Noto Sans SC'","700 44px 'JetBrains Mono'","italic 68px 'Playfair Display'"],
  text:'起跳能有多高？高度时间第次起跳准备落地最高点米秒初速重力腾空',
  init(){
    const w=LAND?W/2:W,h=LAND?H:H/2;
    const D=three3d({w,h,fov:55,tone:null,shadows:true,far:160});
    const T=D.THREE,sc=D.scene,R=mulberry32(59),speed=13;
    sc.background=new T.Color('#6ccbff'); sc.fog=new T.Fog('#ffefe1',18,83);
    const sun=new T.DirectionalLight('#fff0db',2.36);
    sun.position.set(8,19,-27);sun.target.position.set(0,0,-32);sun.castShadow=true;
    sun.shadow.mapSize.set(2048,2048);
    Object.assign(sun.shadow.camera,{left:-43,right:43,top:43,bottom:-43,near:.2,far:74});
    sun.shadow.normalBias=.028;sun.shadow.bias=-.00029;
    sc.add(sun,sun.target,new T.HemisphereLight('#fffffa','#e3d4f3',1.84));
    const block=new T.BoxGeometry(),ball=new T.DodecahedronGeometry(1),tmp=new T.Object3D();
    const dark='#24354e',teal='#008995',red='#ff4c24',white='#fff9d8',yellow='#ffb918';
    const material=color=>new T.MeshLambertMaterial({color,flatShading:true});
    const batches=new Map();
    const item=(geo,x,y,z,w,h,d,c,a=0)=>{
      tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(0,0,a);tmp.updateMatrix();
      if(!batches.has(geo))batches.set(geo,[]);
      batches.get(geo).push([tmp.matrix.clone(),new T.Color(c)]);
    };
    const box=(...args)=>item(block,...args);
    box(0,-.15,-67,11,.3,158,'#596780');
    for(const s of [-1,1]){
      box(s*5.81,0,-67,3.79,.32,158,'#ffe1c3');
      box(s*3.74,.012,-67,.1,.018,158,yellow);
      for(let i=0;i<47;i++){
        const z=7-3.15*i;
        box(s*1.3,.011,z,.077,.021,1.35,'#d4deea');
        box(s*3.95,.12,z,.21,.19,3.134,i%2?white:teal);
      }
      for(let i=0;i<17;i++){
        const z=5-i*8.6,h=5+Math.floor(R()*4)*2.2;
        const wall=['#ffae70','#f58782','#32b7bf','#fccc68','#9dd7ee'][(i+(s===1?3:0))%5];
        box(s*10,h/2,z,6,h,8.3,wall);
        box(s*10,h,z,6.56,.35,8.7,white);
        box(s*8,h+.92,z,1.36,1.67,2.77,wall);
        for(let k=-2;k<=2;k++){
          const p=z+k*1.57;
          box(s*6.9,1.45,p,.2,2.74,1.46,'#236083');
          for(let j=4.22;j<h-.42;j+=2.2){
            box(s*6.87,j,p,.3,1.43,1.1,white);
            box(s*6.68,j+.038,p,.1,1.18,.93,'#43769a');
            box(s*6.6,j-.31,p,.08,.44,.93,'#86c1d7');
          }
          const awning=k%2?white:((i%2)?red:teal);
          box(s*6.22,3.12,p,1.66,.16,1.55,awning,s*.26);
          box(s*5.44,2.75,p,.11,.39,1.55,awning);
        }
        box(s*4.68,1.52,z,.25,2.97,.25,'#884f38');
        for(let k=-1;k<=1;k++)item(ball,s*4.68,3.15-Math.abs(k)*.6,z+k*.66,1,1.14,1,k?'#63b543':'#9cd92e');
        box(s*4.47,2.3,z-4,.124,4.6,.124,dark);
        box(s*4.05,4.59,z-4,.99,.19,.28,dark);
        box(s*3.82,4.45,z-4,.49,.13,.27,white);
      }
    }
    for(let i=0;i<32;i++)box(R()*80-40,13+R()*13,-89-R()*43,4+R()*11,1+R()*5,6,white);
    // 两道横栏固定在各次起跳的最高点，旁侧障碍只占未选的跑道。
    for(const [time,x] of [[.85,-2.6],[1.6,0],[2.89,0],[3.5,2.6],[4.74,2.6],[5.68,0]]){
      const z=-time*speed;
      for(const side of [-1,1]){
        box(x+side*.896,.52,z,.15,1,.22,dark);
        box(x+side*.896,.061,z,.31,.13,.7,red);
      }
      box(x,.979,z,2.22,.59,.225,red);
      for(let i=-2;i<=2;i++)box(x+.42*i,.979,z+.12,.21,.575,.02,white,-.39);
    }
    for(const [geo,items] of batches){
      const mesh=new T.InstancedMesh(geo,material('#ffffff'),items.length);
      items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
      mesh.castShadow=mesh.receiveShadow=true;sc.add(mesh);
    }
    const group=(parent,x=0,y=0,z=0)=>{const g=new T.Group();g.position.set(x,y,z);parent.add(g);return g;};
    const piece=(p,c,x,y,z,w,h,d)=>{
      const m=new T.Mesh(block,material(c));m.scale.set(w,h,d);m.position.set(x,y,z);
      m.castShadow=m.receiveShadow=true;p.add(m);return m;
    };
    const coins=[],rim=new T.CylinderGeometry(.395,.395,.14,16).rotateX(Math.PI/2);
    const face=new T.CylinderGeometry(.306,.306,.161,16).rotateX(Math.PI/2);
    for(let i=0;i<40;i++){
      const tt=.4+.12*i,coin=group(sc,lane(tt),1.18+1.65*heightAt(elapsed(tt)),-speed*tt);
      coin.add(new T.Mesh(rim,material('#fff24e')),new T.Mesh(face,material(yellow)));
      piece(coin,white,0,0,0,.217,.217,.19).rotation.z=Math.PI*.25;
      coins.push({coin,tt});
    }
    const hero=group(sc),body=group(hero,0,.83,0);
    piece(body,teal,0,.266,0,.72,.79,.5);
    piece(body,'#f6ad71',0,1.009,0,.843,.794,.791);
    piece(body,'#48263a',0,1.12,.33,.92,.58,.24);
    piece(body,red,0,1.46,0,1.04,.36,.97);
    piece(body,red,0,1.36,-.53,1.13,.092,.47);
    piece(body,yellow,0,1.67,0,.19,.08,.2);
    piece(body,white,0,1.409,.498,.44,.063,.035);
    piece(body,dark,0,.27,.295,.697,.743,.28);
    piece(body,yellow,0,.291,.422,.62,.67,.22);
    piece(body,red,0,.147,.573,.512,.288,.09);
    piece(body,white,0,.423,.543,.143,.143,.039).rotation.z=.78;
    const limbs=[-1,1].map(s=>{
      const leg=group(hero,s*.192,.77,0),arm=group(body,s*.487,.523,0);
      piece(leg,dark,0,-.333,0,.269,.67,.32);
      piece(leg,red,0,-.632,-.072,.31,.181,.51);
      piece(leg,white,0,-.735,-.072,.322,.09,.529);
      piece(arm,teal,0,-.162,0,.258,.478,.311);
      piece(arm,'#ffa970',0,-.511,0,.238,.251,.267);
      return {leg,arm,s};
    });
    const shadow=new T.Mesh(new T.CircleGeometry(.79,32),new T.MeshBasicMaterial({color:'#241735',transparent:true}));
    shadow.rotation.x=-Math.PI/2;sc.add(shadow);
    return {D,hero,body,limbs,shadow,coins,w,h,speed};
  },
  draw(g,t,{D,hero,body,limbs,shadow,coins,w,h,speed}){
    const q=elapsed(t),height=heightAt(q),x=lane(t),z=-speed*t;
    const jump=height/heightAt(peak),swing=Math.sin(t*Math.PI*4.67);
    const lean=lane(t+.05)-lane(t-.05);
    const land=takeoffs.reduce((a,j)=>a+Math.exp(-Math.pow((t-j-flight-.04)/.074,2)),0);
    const prep=takeoffs.reduce((a,j)=>a+smooth(j-.29,j-.1,t)*(1-smooth(j-.1,j,t)),0);
    const crouch=land+prep;
    hero.position.set(x,1.65*height-.16*swing*swing*(1-jump),z);
    body.position.y=.83-.16*crouch;body.rotation.set(-.143-.18*jump-.21*crouch,.15*swing,-.26*lean);
    for(const {leg,arm,s} of limbs){
      leg.rotation.x=s*lerp(swing*.704,1.02,jump);
      arm.rotation.x=-s*lerp(swing*.92,.76,jump)-.47*prep;arm.rotation.z=s*(.17+jump*1.47);
    }
    shadow.position.set(x,.031,z);shadow.material.opacity=.58-.36*jump;shadow.scale.set(1+jump*.18,.74,1);
    for(const {coin,tt} of coins){coin.visible=tt>t;coin.rotation.y=4*t+tt;coin.rotation.z=.17;}
    D.camera.position.set(x*.61,4.16+jump*.25,z+6.84);
    D.camera.lookAt(x*.94,1.18,z-4.4);D.render();g.drawImage(D.canvas,0,0,w,h);
    const u=SHORT/1080,a=w/u,b=h/u,ink='#0c192e',blue='#63ece7',gold='#ffcc4d',white='#f6f9ff',muted='#a3b9d5';
    const rect=(x,y,w,h,r,c)=>{g.fillStyle=c;rr(g,x,y,w,h,r);g.fill();};
    const text=(s,x,y,f,c,align='left')=>{g.font=f;g.textAlign=align;g.fillStyle=c;g.fillText(s,x,y);};
    const cn=n=>(n>=48?'900 ':'700 ')+n+"px 'Noto Sans SC'";
    const mono=n=>"700 "+n+"px 'JetBrains Mono'";
    const line=(pts,c,n=2)=>{g.lineWidth=n;g.strokeStyle=c;drawPartial(g,pts,1);};
    const dot=(x,y,r,c)=>{g.beginPath();g.arc(x,y,r,0,TAU);g.fillStyle=c;g.fill();};
    g.save();g.scale(u,u);g.lineCap='round';g.lineJoin='round';
    const count=coins.filter(({tt})=>tt<=t).length;
    const pop=count?1-smooth(0,.133,t-coins[count-1].tt):0;
    rect(37,42,191,79,40,'#142544dc');dot(82,81,25+3*pop,gold);dot(82,81,15,'#ed8e16');
    text('×'+String(count).padStart(2,'0'),122,98,mono(43),white);
    rect(a-266,42,229,79,40,'#142544dc');
    text(String(count*50+Math.floor(t*100)).padStart(6,'0'),a-151,99,mono(46),white,'center');
    g.translate(LAND?a:0,LAND?0:b);
    g.fillStyle=ink;g.fillRect(0,0,a,b);
    g.fillStyle=gold;g.fillRect(0,0,LAND?6:a,LAND?b:6);
    text('起跳能有多高？',68,108,cn(65),white);
    const phase=t<takeoffs[0]||prep>.06?'准备':q>=flight?'落地':(t<takeoffs[1]?'第 1 次起跳':'第 2 次起跳');
    text(phase,a-63,102,cn(35),blue,'right');
    g.save();g.globalAlpha=smooth(.16,.58,t);
    text('h(t) = 6t − 7.5t²',69,211,"italic 76px 'Playfair Display',serif",blue);
    text('初速 6 m/s　 重力 15 m/s²',71,275,cn(34),muted);g.restore();
    const x0=114,x1=a-81,base=b-249,dy=base-389,dx=x1-x0;
    const X=q=>x0+dx*q/flight,Y=h=>base-h/heightAt(peak)*dy;
    for(let i=0;i<5;i++){
      const x=X(i*flight/4);
      line([[x,base],[x,base-dy]],'#31445b',1.8);
      text((i*flight/4).toFixed(1),x,base+47,mono(30),i===2?gold:muted,'center');
    }
    for(let i=0;i<=3;i++){
      const y=Y(i*.4);
      line([[x0,y],[x1,y]],'#31445b',1.8);
      text((i*.4).toFixed(1),x0-19,y+9,mono(29),muted,'right');
    }
    text('高度 / m',x0,339,cn(27),muted);
    text('时间 / s',x1,base+98,cn(27),muted,'right');
    g.setLineDash([8,12]);line([[X(peak),base],[X(peak),Y(heightAt(peak))]],'#ffd877a6',3);g.setLineDash([]);
    const curve=end=>Array.from({length:121},(_,i)=>[X(end*i/120),Y(heightAt(end*i/120))]);
    if(t>.52)line(curve(flight*smooth(.52,1.13,t)),'#4e7e97',7);
    if(q>0)line(curve(q),gold,8);
    if(t>=1.59){
      dot(X(peak),Y(heightAt(peak)),9,gold);
      text('0.4 s  /  1.2 m',X(peak),354,mono(32),gold,'center');
    }
    dot(X(q),Y(height),30,'#ffdc612b');dot(X(q),Y(height),16,gold);dot(X(q),Y(height),8,white);
    rect(63,b-125,a-126,90,20,'#1a3048');
    if(t<3.91){
      text('腾空高度',94,b-65,cn(38),white);
      text(height.toFixed(2)+' m',a-99,b-61,mono(51),gold,'right');
    }else text('0.4 秒到达最高点  1.2 米',a/2,b-64,cn(43),gold,'center');
    g.restore();
  }
});
