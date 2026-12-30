// C-081 三渲二 3D 动漫：樱花、沿街店铺和路面用实例绘制，人物用背面壳线，脚步与乐曲同拍。
scene({
  id:'C-081', name:'三渲二 3D 动漫', dur:5, still:2.12, libs:['three'],
  fonts:["900 80px 'Noto Sans SC'", "700 30px 'Noto Sans SC'", "700 24px 'JetBrains Mono'"],
  text:'さくら坂の午後第話坂の上のパン屋へクエスト花喫茶本屋菓子雑貨',
  init() {
    const D=three3d({fov:LAND?41:59,far:350,tone:null,shadows:true,w:Math.round(W*.85),h:Math.round(H*.85)});
    const T=D.THREE, sc=D.scene, R=mulberry32(81);
    sc.fog=new T.FogExp2('#ffe9dc',.026);
    const ramp=new T.DataTexture(new Uint8Array([45,45,45,255,156,156,156,255,255,255,255,255]),3,1);
    ramp.minFilter=ramp.magFilter=T.NearestFilter;ramp.needsUpdate=true;
    const toon=color=>new T.MeshToonMaterial({color,gradientMap:ramp});
    const sun=new T.DirectionalLight('#ffeacb',2.45);
    sun.position.set(-6,15,-2);sun.target.position.set(0,0,-9);
    sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
    Object.assign(sun.shadow.camera,{left:-15,right:15,top:17,bottom:-17,near:.5,far:45});
    sun.shadow.bias=-.00035;sun.shadow.normalBias=.018;
    sc.add(sun,sun.target,new T.HemisphereLight('#fff7fa','#cab9fa',1.27));
    const sky=new T.Mesh(new T.SphereGeometry(280,32,16),new T.ShaderMaterial({
      side:T.BackSide,depthWrite:false,
      vertexShader:'varying vec3 p;void main(){p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader:'varying vec3 p;void main(){float h=clamp(normalize(p).y*1.6,0.,1.);gl_FragColor=vec4(mix(vec3(1.,.95,.84),vec3(.11,.61,.96),sqrt(h)),1.);}'
    }));
    sc.add(sky);
    const cube=new T.BoxGeometry(),round=new T.SphereGeometry(1,16,10),leaf=new T.IcosahedronGeometry(1,0);
    const pole=new T.CylinderGeometry(.72,1,1,8), tmp=new T.Object3D(), batches=new Map();
    const put=(geo,x,y,z,w,h,d,col,rz=0,rx=0)=>{
      tmp.position.set(x,y,z);tmp.scale.set(w,h,d);tmp.rotation.set(rx,0,rz);tmp.updateMatrix();
      if(!batches.has(geo))batches.set(geo,[]);
      batches.get(geo).push([tmp.matrix.clone(),new T.Color(col)]);
    };
    const box=(...a)=>put(cube,...a),base=z=>-z*.065,angle=Math.atan(.065);
    const street=(x,y,z,w,h,d,col)=>box(x,base(z)+y,z,w,h,d,col,0,angle);
    const cream='#ffefd4',navy='#39415f',tile='#597289',timber='#814535';
    street(0,-.12,-38,16,.24,92,'#a7a8b6');
    for(const sd of [-1,1]){
      street(sd*5.68,0,-38,3.45,.32,92,'#edcdaa');
      street(sd*3.59,.01,-38,.09,.012,92,cream);
      for(let z=6;z>-67;z-=1.3)street(sd*4,.08,z,.24,.24,1.28,'#faefdf');
      for(let z=3;z>-52;z-=4.5)street(sd*4.95,.163,z,.26,.02,4.45,'#ffba37');
    }
    for(let i=-4;i<=4;i++)street(i*.8,.012,-14,.47,.01,2.5,cream);
    const names=[['パン','#d75836'],['花屋','#d34679'],['喫茶','#386559'],['本屋','#4769ab'],['菓子','#a84052'],['雑貨','#3e909f']];
    for(const sd of [-1,1])for(let j=0;j<9;j++){
      const z=2-j*8.25+(sd===1?-2:0),y=base(z)+.1,h=5.55+1.7*R(),x=sd*9.7;
      const [txt,accent]=names[(j+(sd===1?2:5))%6];
      box(x,y+h/2,z,6,h,7.98,[cream,'#f0e1de','#fff9eb','#f6c7a7'][j%4]);
      box(x,y+h,z,6.84,.32,8.3,tile);
      for(let k=-2;k<=2;k++){
        const d=z+k*1.46;
        box(sd*6.62,y+1.55,d,.22,2.95,1.4,timber);
        box(sd*6.48,y+1.65,d,.12,2.4,1.19,k===0?'#3c5269':'#638ea0');
        box(sd*6.38,y+2.49,d,.06,.08,1.3,cream);
        box(sd*6.4,y+4.65,d,.6,1.7,1.14,navy);
        box(sd*6.08,y+4.65,d,.09,1.56,.98,'#a8daf5');
        box(sd*5.99,y+4.71,d,.1,.066,1.15,cream);
        box(sd*6.1,y+3.8,d,.68,.12,1.34,tile);
      }
      for(let k=-5;k<=5;k++){
        const c=k%2?accent:cream;
        box(sd*5.89,y+3.25,z+k*.71,1.9,.12,.71,c,.28*sd);
        box(sd*4.98,y+2.87,z+k*.71,.1,.34,.71,c);
      }
      const canvas=mk(320,140), g=canvas.getContext('2d');
      g.fillStyle=accent;g.fillRect(0,0,320,140);g.strokeStyle=cream;g.lineWidth=6;g.strokeRect(6,6,308,128);
      g.textAlign='center';g.fillStyle='#fff9f0';g.font="900 82px 'Noto Sans SC'";g.fillText(txt,160,99);
      const tex=new T.CanvasTexture(canvas);tex.colorSpace=T.SRGBColorSpace;
      const sign=new T.Mesh(new T.PlaneGeometry(1.93,.85),new T.MeshBasicMaterial({map:tex}));
      sign.position.set(sd*5.65,y+2.24,z-2.3);sc.add(sign);
      box(sd*5.65,y+2.24,z-2.42,2,.92,.2,navy);
      for(let k=0;k<3;k++){
        box(sd*5.75,y+.3,z+2.4+k*.46,.47,.56,.44,'#bf6946');
        put(leaf,sd*5.75,y+.82,z+2.4+k*.46,.48,.52,.45,'#83b462');
      }
    }
    // 分叉枝条上的深粉底冠、亮面和疏落的外围花簇。
    for(const sd of [-1,1])for(let i=0;i<7;i++){
      const z=(sd===1?-3:1)-9*i,y=base(z),x=sd*4.4;
      put(pole,x,y+1.6,z,.23,3.2,.23,'#624352',-.05*sd);
      for(let j=-1;j<=1;j++){
        const a=j*.69+.16*sd,cx=x-1.48*Math.sin(a),cy=y+3.98+.92*Math.cos(a)+R()*.48,cz=z+R()*1.2-.6;
        put(pole,x-.75*Math.sin(a),y+2.95,z,.146,2.56,.15,'#624352',a);
        put(leaf,cx,cy,cz,1.65,1.28,2,'#f397b9');
        for(let k=0;k<(i<4?78:32);k++){
          const th=R()*TAU,u=R()*2-1,r=Math.sqrt(1-u*u)*(1+R()*.74),v=.26+R()*.6;
          const color=u<-.2?['#e781a4','#fc9ebf','#ffc1d1']:['#ffbfd2','#ffe4e9','#fff4ed'];
          put(leaf,cx+r*Math.sin(th),cy+u*1.21,cz+r*Math.cos(th)*1.38,v,v*.85,v,color[k%3],th);
        }
      }
    }
    for(let i=0;i<450;i++){
      const z=4-R()*25,x=(R()<.5?-1:1)*Math.pow(R(),.46)*3.96;
      put(leaf,x,base(z)+.012,z,.022+R()*.05,.009,.033,i%3?'#ffc0d3':cream,0,angle);
    }
    for(let z=3;z>-70;z-=16){
      put(pole,-4.19,base(z)+4.7,z,.135,9.4,.135,'#70636a');
      box(-4.19,base(z)+9,z,2.6,.13,.18,navy);
      for(let j=-1;j<=1;j++){
        const points=[];
        for(let k=0;k<=24;k++){
          const a=k/24,b=z-16*a;
          points.push(new T.Vector3(-4.19+j,base(b)+9.2-.86*Math.sin(Math.PI*a),b));
        }
        sc.add(new T.Line(new T.BufferGeometry().setFromPoints(points),new T.LineBasicMaterial({color:navy})));
      }
    }
    for(let j=-4;j<=4;j++)for(let k=-4;k<=4;k++){
      const r=3+R()*6;
      put(round,j*44+k*5,29+(j%2)*7+R()*6,-102+R()*5,r*1.6,r,r,'#fffaf3');
    }
    for(let j=-3;j<=3;j++)put(leaf,j*10,0,-53,21,10+5*R(),7,'#699987');
    for(const [geo,items] of batches){
      const mat=toon('#ffffff');if(geo===round)mat.fog=false;
      const mesh=new T.InstancedMesh(geo,mat,items.length);
      items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c);});
      mesh.castShadow=mesh.receiveShadow=geo!==round;sc.add(mesh);
    }
    // 角色分为髋、膝、肩、发辫几组关节，衣摆与鞋底都留一圈色边。
    const group=(p,x=0,y=0,z=0)=>{const a=new T.Group();a.position.set(x,y,z);p.add(a);return a;};
    const hero=group(sc),body=group(hero,0,1.04,0),hair='#4d2b40',red='#ec3f4b',gold='#ffb325';
    const edge=new T.MeshBasicMaterial({color:'#30223c',side:T.BackSide});
    const part=(p,geo,c,x,y,z,w,h,d,k=1.045)=>{
      const m=new T.Mesh(geo,toon(c));m.position.set(x,y,z);m.scale.set(w,h,d);
      m.castShadow=m.receiveShadow=true;p.add(m);
      if(k){const outline=new T.Mesh(geo,edge);outline.scale.setScalar(k);m.add(outline);}
      return m;
    };
    const ball=(p,...args)=>part(p,round,...args), block=(p,...args)=>part(p,cube,...args);
    ball(body,navy,0,.35,0,.36,.58,.26);
    const skirt=new T.CylinderGeometry(.285,.514,.45,18);
    part(body,skirt,navy,0,-.04,0,1,1,.86);
    part(body,new T.CylinderGeometry(.496,.503,.035,18),cream,0,-.228,0,1,1,.86,0);
    ball(body,red,0,.71,0,.41,.145,.32);
    ball(body,hair,0,1.19,0,.499,.529,.46,1.023);
    for(let i=-3;i<=3;i++)ball(body,hair,i*.126,.99,.21-Math.abs(i)*.044,.145,.28,.163,1.018);
    const tail=group(body,0,1.34,.39);
    ball(tail,hair,0,-.25,.184,.19,.4,.166).rotation.x=-.35;
    for(const sd of [-1,1])ball(tail,red,sd*.156,0,.103,.167,.104,.106).rotation.z=sd*.36;
    ball(tail,gold,0,0,.2,.075,.075,.06);
    block(body,'#904529',0,.319,.324,.638,.687,.266);
    block(body,'#dc7331',0,.32,.366,.61,.654,.29);
    block(body,gold,0,.509,.517,.61,.244,.08);
    block(body,'#fa9534',0,.181,.536,.486,.204,.065);
    for(const s of [-1,1]){
      block(body,timber,s*.199,.395,.575,.07,.209,.04);
      block(body,cream,s*.199,.366,.601,.059,.059,.015);
    }
    const limbs=[-1,1].map(sd=>{
      const arm=group(body,.397*sd,.571,0),leg=group(hero,.159*sd,1,0),knee=group(leg,0,-.425,0);
      ball(arm,navy,0,-.236,0,.117,.356,.128);
      ball(arm,cream,0,-.526,0,.105,.079,.119);
      ball(arm,'#ffd6b6',0,-.647,0,.09,.136,.086);
      ball(leg,'#ffe0c8',0,-.26,0,.109,.291,.11);
      ball(knee,'#f5eee3',0,-.174,0,.102,.311,.101);
      ball(knee,timber,0,-.456,-.055,.133,.117,.215);
      ball(knee,'#372439',0,-.53,-.055,.136,.057,.224);
      return {leg,knee,arm,sd};
    });
    const shadow=mk(128,128), ink=shadow.getContext('2d');
    const falloff=ink.createRadialGradient(64,64,0,64,64,63);
    falloff.addColorStop(0,'#271331aa');falloff.addColorStop(1,'#27133100');
    ink.fillStyle=falloff;ink.fillRect(0,0,128,128);
    const contact=new T.Mesh(new T.PlaneGeometry(1.6,1.52),new T.MeshBasicMaterial({
      map:new T.CanvasTexture(shadow),transparent:true,depthWrite:false
    }));
    contact.rotation.x=-Math.PI/2+angle;contact.position.y=.017;hero.add(contact);
    return {D,hero,body,tail,limbs,base};
  },
  draw(g,t,{D,hero,body,tail,limbs,base}){
    const z=-1.93*t,y=base(z),phase=t*Math.PI*128/60,step=Math.cos(phase),turn=smooth(0,5,t);
    hero.position.set(.36,y+.008, z);
    const lift=.092*step*step;
    body.position.y=1.04-lift;body.rotation.y=.11*step;body.rotation.z=.036*Math.sin(phase);
    tail.rotation.x=-.18+.16*Math.cos(2*phase+.7);tail.rotation.z=.23*Math.sin(phase-.48);
    for(const {leg,knee,arm,sd} of limbs){
      const bend=.77*Math.max(0,-sd*Math.sin(phase));
      leg.position.y=1-lift;leg.rotation.x=.478*sd*step+bend*.54;
      knee.rotation.x=-bend;arm.rotation.x=-sd*step*.57;arm.rotation.z=sd*.092;
    }
    const a=lerp(-.39,.32,turn),dist=(LAND?6.65:5.65)+.54*turn;
    D.camera.position.set(.36+Math.sin(a)*dist,y+1.68+.91*turn,z+Math.cos(a)*dist);
    D.camera.lookAt(.26,y+(LAND?1.7:1.88),z-(LAND?4.25:2.46));
    D.render();g.drawImage(D.canvas,0,0,W,H);
    const R=mulberry32(51),u=SHORT/1080,w=W/u,h=H/u;
    g.save();g.scale(u,u);
    for(let i=0;i<86;i++){
      const v=.56+R(),phase=R()*TAU,r=4+v*R()*9;
      const x=((R()*w+Math.sin(1.6*t+phase)*78-t*v*123+w)%(w+60))-30;
      const y=(R()*h+t*v*139)%(h+60)-30;
      g.save();g.translate(x,y);g.rotate(phase+t*v*2);g.scale(r,r*(.68+.25*Math.sin(3*t+phase)));
      g.beginPath();g.moveTo(-1,0);g.bezierCurveTo(-.55,-.88,.53,-1.08,1,-.24);g.lineTo(.65,-.12);
      g.lineTo(.99,.16);g.quadraticCurveTo(.24,1.23,-1,0);g.fillStyle=i%3?'#ffb3cd':'#fff2f4';g.fill();g.restore();
    }
    const ink='#20213b',gold='#ffdf79',cream='#fffbee';
    const rect=(x,y,b,d,r,c)=>{rr(g,x,y,b,d,r);g.fillStyle=c;g.fill();};
    const txt=(s,x,y,n,c,al='left',o=0)=>{
      g.font=(n>45?'900 ':'700 ')+n+"px 'Noto Sans SC'";g.textAlign=al;
      if(o){g.lineJoin='round';g.strokeStyle=ink;g.lineWidth=o;g.strokeText(s,x,y);}
      g.fillStyle=c;g.fillText(s,x,y);
    };
    const k=smooth(.2,.72,t)*(1-smooth(2.55,3.32,t));
    g.globalAlpha=k;
    const x=LAND?76:w/2,ty=h-(LAND?156:274)+27*(1-k),al=LAND?'left':'center';
    txt('さくら坂の午後',x,ty,LAND?82:104,cream,al,13);
    txt('第 3 話　坂の上のパン屋へ',x,ty+62,36,gold,al,8);
    const top=LAND?58:110;
    g.globalAlpha=smooth(.57,.89,t);
    rect(53,top,399,103,23,'#21263de3');rect(74,top+21,9,60,4,gold);
    txt('クエスト',106,top+41,26,gold);txt('パン屋へ',106,top+80,34,cream);
    txt(Math.round(44-1.93*t)+' m',418,top+75,34,gold,'right');
    rect(60,top+119,352,16,8,ink);rect(63,top+122,346*(.94-.033*t),10,5,'#8bf0b1');
    g.save();g.translate(w-143,top+88);g.beginPath();g.arc(0,0,89,0,TAU);
    g.fillStyle='#254355da';g.fill();g.strokeStyle=cream;g.lineWidth=4;g.stroke();g.clip();
    rect(-15,-91,30,182,0,'#b6bdcc');
    for(let j=0;j<6;j++){
      const yy=(31*j+29*t)%186-104;
      rect(24,yy,43,24,3,j%2?cream:'#fa93b6');rect(-62,yy+9,38,24,3,j%2?'#fa93b6':cream);
    }
    g.fillStyle=gold;g.strokeStyle=ink;g.lineWidth=3;
    const arrow=new Path2D('M0 -25 L-16 15 L0 10 L16 15Z');g.fill(arrow);g.stroke(arrow);
    g.restore();g.restore();
  }
});
