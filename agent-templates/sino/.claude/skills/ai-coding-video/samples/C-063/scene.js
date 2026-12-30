// C-063 移轴微缩：用实例化建筑、街角钟楼和双向车道搭出电车小镇。沿街跟随薄荷色电车，分层离焦把焦点留在交叉口。
scene({
  id: 'C-063', name: '移轴微缩', dur: 5, still: 2.62, libs: ['three'],
  init() {
    const D = three3d({ w: Math.round(W * .8), h: Math.round(H * .8), shadows: true, fov: LAND ? 25 : 36, tone: null });
    const T = D.THREE, sc = D.scene, R = mulberry32(63);
    sc.background = new T.Color('#bfd8bc');
    sc.fog = new T.Fog('#f1e6c9', 60, 106);
    const sun = new T.DirectionalLight('#fff1db', 2.22);
    sun.position.set(-19, 32, 12); sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, {left:-24, right:24, top:22, bottom:-22, near:1, far:84});
    sun.shadow.normalBias = .025; sun.shadow.bias = -.00018;
    sc.add(sun, new T.HemisphereLight('#fffbf5', '#ddcbaf', 1.68));
    const cube = new T.BoxGeometry(), leaf = new T.DodecahedronGeometry(1);
    const roof = new T.ConeGeometry(1, 1, 4).rotateY(Math.PI / 4);
    const batches = new Map(), tmp = new T.Object3D();
    const put = (shape,x,y,z,w,h,d,color,rx=0,rz=0) => {
      tmp.position.set(x,y,z); tmp.scale.set(w,h,d); tmp.rotation.set(rx,0,rz); tmp.updateMatrix();
      if (!batches.has(shape)) batches.set(shape,[]);
      batches.get(shape).push([tmp.matrix.clone(),new T.Color(color)]);
    };
    const box = (...p) => put(cube,...p);
    const cream = '#fff2d6', glass = '#315066', road = '#555960', trim = '#ede2c9';
    box(0,-.15,0,150,.3,120,'#88b761');
    box(0,.012,0,140,.024,8.3,road);
    box(0,.01,0,6.6,.02,116,road);
    for (const s of [-1,1]) {
      box(0,.039,s*.52,130,.05,.075,'#ced6d4');
      box(0,.03,s*1.18,130,.015,.06,'#f0c572');
      box(0,.03,s*3.85,130,.015,.07,cream);
      for (let j=-21;j<=21;j++) if (Math.abs(j)>=4) box(0,.025,j*2,.08,.02,1,cream);
      for (let i=-4;i<=4;i++) {
        box(s*4.03,.048,i*.8,1.1,.018,.38,cream);
        box(i*.65,.037,s*4.9,.32,.02,1.02,cream);
      }
      for (const z of [-1,1]) {
        box(s*25,.09,z*22.15,43.4,.18,36,'#d4c4aa');
        box(s*25,.175,z*4.26,43.4,.05,.22,cream);
        box(s*3.41,.175,z*22.2,.22,.05,36,cream);
        // 轨道旁的车站灯与候车牌
        for (let j=0;j<4;j++) {
          const x=s*(5+j*8);
          box(x,1.39,z*4.66,.084,2.6,.084,'#1c4349');
          box(x,2.73,z*4.66,.24,.35,.24,'#fff6be');
          box(x,2.97,z*4.66,.35,.1,.35,'#214849');
        }
      }
    }
    function tree(x,z,size) {
      box(x,.91,z,.28,1.55,.25,'#704836');
      for(let j=0;j<5;j++) {
        const r=size*(.59+R()*.28);
        put(leaf,x+Math.cos(j*2.5)*.5*size,1.65+size*(.44+j*.22),z+Math.sin(j*2.5)*.55*size,
            r,r*1.1,r,['#68a334','#95c73d','#49883a','#70b54c','#abbf33'][j]);
      }
    }
    const facades=['#ffe3a7','#f68a62','#fff1d2','#86c9c1','#efb451','#f3b095'];
    const roofs=['#bd3d2a','#537482','#ea6b32','#9d4c37'];
    for (const s of [-1,1]) for (const z of [-1,1]) {
      for(let i=0;i<6;i++) for(let j=0;j<3;j++) {
        const x=s*(7.4+i*6.7), bz=z*(10.6+j*7.8), h=3+Math.floor(R()*4)*1.42;
        const wall=facades[Math.floor(R()*facades.length)], cap=roofs[Math.floor(R()*4)];
        const tower=i===0 && j===0 && s===-1 && z===-1;
        if (z>0 && j===0 && i===0) {
          box(x,.23,bz,5.9,.15,6.4,'#83bd52');
          for (let k=0;k<3;k++) tree(x+R()*4-2,bz+R()*3-1,1.2);
          continue;
        }
        box(x,h/2,bz,6,h,5.6,wall);
        box(x,h-.1,bz,6.25,.27,5.95,cream);
        // 屋脊、烟囱与老街两面窗框
        for(const side of [-1,1]) box(x,h+.81,bz+side*1.51,6.31,.24,3.55,cap,side*.46);
        box(x,h+1.62,bz,6.38,.23,.26,cap);
        box(x+2,h+1.51,bz+.8,.5,1.56,.6,wall);
        box(x+2,h+2.29,bz+.8,.7,.16,.79,cream);
        for(let yy=3;yy<h-.55;yy+=1.48) for(let col=-1;col<=1;col++) {
          const wx=x+col*1.67;
          box(wx,yy,bz+2.82,.88,.98,.08,trim);
          box(wx,yy,bz+2.88,.67,.81,.06,glass);
          box(wx,yy,bz+2.92,.07,.81,.05,trim);
          box(wx,yy-.5,bz+2.93,1.05,.12,.32,trim);
          box(x+3.02,yy,bz+col*1.5,.11,.87,.73,glass);
          box(x+3.09,yy-.46,bz+col*1.5,.21,.1,.94,trim);
        }
        if(z<0){
          box(x,1.06,bz+2.84,5.4,1.6,.18,glass);
          for(let k=-2;k<=2;k++)box(x+k*1.24,1,bz+2.96,.12,1.64,.13,cream);
          for(let k=0;k<12;k++)box(x-2.75+.5*k,2.08,bz+3.27,.496,.16,1.09,k%2?cream:(i%2?'#068e88':'#e33b26'),.32);
        }
        if(tower) {
          box(x+1,5.1,bz+1,3.1,10,3.1,cream);
          box(x+1,10.15,bz+1,3.55,.38,3.55,'#fff8df');
          put(roof,x+1,12.05,bz+1,2.67,3.65,2.67,'#267978');
          put(leaf,x+1,14,bz+1,.23,.28,.23,'#ffc52d');
          const dial=new T.Mesh(new T.CircleGeometry(1.09,36),new T.MeshBasicMaterial({color:'#fffaf0'}));
          dial.position.set(x+1,8.57,bz+2.57);sc.add(dial);
          for(let k=0;k<12;k++)box(x+1+.92*Math.sin(k*TAU/12),8.57+.92*Math.cos(k*TAU/12),bz+2.6,.1,.16,.06,glass,0,-k*TAU/12);
          box(x+1.19,8.7,bz+2.68,.63,.12,.06,glass,0,.58);
          box(x+1,8.25,bz+2.68,.12,.72,.06,glass);
        }
      }
      for(let j=0;j<7;j++) tree(s*(10.5+j*5.3),z*5.7,.86+R()*.34);
      for(let j=0;j<5;j++)tree(s*4.15,z*(8+j*5.2),.84);
    }
    for(const [geometry,items] of batches) {
      const mesh=new T.InstancedMesh(geometry,new T.MeshLambertMaterial({flatShading:true}),items.length);
      items.forEach(([matrix,color],i)=>{mesh.setMatrixAt(i,matrix);mesh.setColorAt(i,color);});
      mesh.castShadow=mesh.receiveShadow=true;sc.add(mesh);
    }
    const materials=new Map();
    function part(group,x,y,z,w,h,d,color,geom=cube) {
      if(!materials.has(color))materials.set(color,new T.MeshLambertMaterial({color}));
      const mesh=new T.Mesh(geom,materials.get(color));
      mesh.scale.set(w,h,d);mesh.position.set(x,y,z); mesh.castShadow=mesh.receiveShadow=true;
      group.add(mesh);return mesh;
    }
    const tram=new T.Group();sc.add(tram);
    part(tram,0,.38,0,7.95,.5,1.64,'#124347');
    part(tram,0,1.38,0,8.4,1.74,1.91,'#0baba4');
    part(tram,0,1.64,0,8.45,1.06,1.94,cream);
    part(tram,0,2.28,0,8.59,.22,2.05,'#fef5d7');
    for (const s of [-1,1]){
      for(let k=-4;k<=4;k++)part(tram,k*.91,1.67,s*.986,.73,.72,.05,'#1e4654');
      part(tram,s*3.64,1.27,.99,.86,1.8,.06,'#084250');
      for(const k of [-1,1])part(tram,s*3.64+k*.2,1.22,1.03,.335,1.5,.04,'#397980');
      part(tram,s*4.234,1.68,0,.06,.79,1.63,glass);
      part(tram,s*2.34,2.46,0,1.69,.21,1.17,'#95b1af');
      part(tram,4.23,.8,s*.63,.1,.23,.22,'#fff189');
      for(let k of [-1,1]) part(tram,s*.39,2.82,k*.37,.1,1,.08,glass).rotation.z=s*.79;
    }
    part(tram,0,3.18,0,1.56,.08,1.3,glass);
    const cars=[],peds=[];
    const colors=['#f84a26','#ffcb30','#3867aa','#fffdf8','#89bf50','#fd8760'];
    for(const dir of [-1,1]){
      for(let i=0;i<8;i++){
        const g=new T.Group(), col=colors[(i+(dir+1)*2)%6];
        part(g,0,.45,0,2.58,.55,1.27,col);
        part(g,-.17,.86,0,1.52,.45,1.12,glass);
        part(g,-.17,1.1,0,1.35,.12,1.16,col);
        for(const s of [-1,1]){
          part(g,1.3,.48,.4*s,.09,.17,.27,'#fff7c7');
          for(const ax of [-.8,.8])part(g,ax,.29,s*.6,.47,.48,.21,'#1a2639');
        }
        g.rotation.y=dir===1?0:Math.PI;g.position.z=dir*2.65;sc.add(g);cars.push({g,dir,i});
      }
      for(let i=0;i<26;i++){
        const g=new T.Group();
        part(g,0,.58,0,.27,.46,.25,colors[i%6]);
        part(g,0,.94,0,.17,.18,.17,'#ffcca0',leaf);
        part(g,0,1.05,0,.17,.11,.18,i%3?'#583b26':cream,leaf);
        for(const s of [-1,1])part(g,.074*s,.21,0,.1,.32,.14,glass);
        sc.add(g);peds.push({g,dir,start:R()*58,pace:1.1+R(),side:i%2?1:-1,z:4.82+R()*.54});
      }
    }
    const layers=[3,7].map(k=>mk(Math.round(W/k),Math.round(H/k)));
    return {D,tram,cars,peds,layers,layer:mk(W,H)};
  },
  draw(ctx,t,{D,tram,cars,peds,layers,layer}) {
    tram.position.x=(t-2.6)*7.65;
    for(const {g,dir,i} of cars)g.position.x=dir*((i*8.4+t*(dir>0?9.7:12.3)+3)%67.2-33.6);
    for(const {g,dir,start,pace,side,z} of peds)
      g.position.set((start+dir*pace*t+58)%58-29,.19+.044*Math.abs(Math.sin(start+13*t)),side*z);
    const x=(t-2.5)*1.09;
    D.camera.position.set(x+13.2-t*.38, LAND?29:30, LAND?34:32);
    D.camera.lookAt(x,LAND?3.55:1.5,LAND?-1.25:-.53);D.render();
    ctx.save();ctx.filter='saturate(1.17) contrast(1.05)'; ctx.drawImage(D.canvas,0,0,W,H);
    const g=layer.getContext('2d');
    for(const [k,img] of layers.entries()){
      const sm=img.getContext('2d');
      sm.drawImage(D.canvas,0,0,img.width,img.height);
      g.save();g.clearRect(0,0,W,H);g.filter=k?'blur(10px)':'blur(3px)';
      g.drawImage(img,0,0,W,H);g.filter='none';
      g.globalCompositeOperation='destination-in';
      const mask=g.createLinearGradient(0,0,0,H);
      for(let i=0;i<=40;i++){
        const alpha=smooth(k?.22:.09,k?.45:.28,Math.abs(i/40-(LAND?.604:.535)));
        mask.addColorStop(i/40,'rgba(0,0,0,'+alpha+')');
      }
      g.fillStyle=mask;g.fillRect(0,0,W,H);g.restore();
      ctx.drawImage(layer,0,0);
    }
    ctx.restore();
    const cx=W*(t*.32-.3),cloud=ctx.createLinearGradient(cx-W*.35,0,cx+W*.35,H*.4);
    cloud.addColorStop(0,'#14234600');cloud.addColorStop(.55,'#16326b26');cloud.addColorStop(1,'#14234600');
    ctx.fillStyle=cloud;ctx.fillRect(0,0,W,H);vignette(ctx,.32,.48,'20,20,34');
  }
});
