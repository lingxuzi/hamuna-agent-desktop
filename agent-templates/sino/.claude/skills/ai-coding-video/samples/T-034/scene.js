// T-034 三维结构与机制讲解：Blender 5.3 导出的单缸往复柱塞泵 glTF 网格在 Three.js 影棚光照下渲染，从 CAD 灰模线框过渡至金属剖面切开，以真实曲柄连杆运动学驱动活塞、单向阀球与吸排流体粒子，并叠加世界坐标投影动态工程引线
// 素材：三维模型（Blender 工程建模 glTF）；数据（机械运动学参数）；旁白（青水沉稳高管公开音色）；配乐 CC0
scene({
  id: 'T-034',
  name: '三维结构与机制讲解',
  dur: 15,
  still: 9.6,
  libs: ['three'],
  fonts: [
    "900 44px 'Noto Sans SC'",
    "700 26px 'Noto Sans SC'",
    "400 20px 'Noto Sans SC'",
    "700 24px 'JetBrains Mono'",
  ],
  text: '三维机械结构与机制讲解单缸往复柱塞泵灰模装配剖面切开曲柄连杆运动往复活塞头进液单向阀排液单向阀吸液冲程负压开启排液冲程高压推开结构示意工程边界',

  async init() {
    const A = await loadAssets();
    const specs = JSON.parse(await loadText('pump_specs.json'));

    const D = three3d({ w: W, h: H, fov: LAND ? 34 : 44, alpha: true, shadows: true, exposure: 1.15 });
    const T = D.THREE;
    studioEnv(D, {
      top: '#e7f7ff',
      bottom: '#92abc4',
      bars: [[0.2, 0.16, 2.6, '#e0f2fe'], [0.78, 0.12, 2.2, '#fde68a']],
      tint: '#c7dbec',
      bg: false,
    });

    // 解析 Blender 导出的分离式 glTF + bin
    const [gltf, bin] = await Promise.all([
      loadText('pump.gltf').then(JSON.parse),
      xhr(asset('pump.bin'), 'arraybuffer'),
    ]);
    const acc = i => {
      const a = gltf.accessors[i], v = gltf.bufferViews[a.bufferView];
      const n = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 }[a.type];
      const C = a.componentType === 5126 ? Float32Array : a.componentType === 5125 ? Uint32Array : Uint16Array;
      return new C(bin, (v.byteOffset || 0) + (a.byteOffset || 0), a.count * n);
    };

    const root = new T.Group();
    D.scene.add(root);

    // 灯光系统（影棚主光 + 冷暖轮廓光）
    const key = new T.DirectionalLight('#ffffff', 2.4);
    key.position.set(4.5, 6.5, 6.0);
    key.castShadow = true;
    D.scene.add(key);
    const rim = new T.DirectionalLight('#38bdf8', 1.5);
    rim.position.set(-5.0, 2.5, -4.0);
    D.scene.add(rim);
    const warm = new T.PointLight('#fbbf24', 1.8, 12);
    warm.position.set(2.5, 1.5, 2.5);
    D.scene.add(warm);

    D.scene.add(new T.HemisphereLight('#f3faff','#c9ddef',1.57));
    const fill = new T.DirectionalLight('#e3f8ff',1.45);
    fill.position.set(-4,1,6);
    D.scene.add(fill);

    // 材质库（灰模 -> PBR 金属平滑插值）
    const matHousingBack = new T.MeshStandardMaterial({ color: '#475569', metalness: 0.72, roughness: 0.34 });
    const matHousingFront = new T.MeshStandardMaterial({ color: '#64748b', metalness: 0.65, roughness: 0.25, transparent: true, opacity: 1.0, depthWrite: true });
    const matHead = new T.MeshStandardMaterial({ color: '#334155', metalness: 0.78, roughness: 0.30 });
    const matPipe = new T.MeshStandardMaterial({ color: '#94a3b8', metalness: 0.82, roughness: 0.24 });
    const matPiston = new T.MeshStandardMaterial({ color: '#f59e0b', metalness: 0.85, roughness: 0.20 });
    const matRod = new T.MeshStandardMaterial({ color: '#cbd5e1', metalness: 0.88, roughness: 0.18 });
    const matCrank = new T.MeshStandardMaterial({ color: '#0ea5e9', metalness: 0.76, roughness: 0.26 });
    const matValveIn = new T.MeshStandardMaterial({ color: '#22d3ee', metalness: 0.6, roughness: 0.2, emissive: '#0891b2', emissiveIntensity: 0.25 });
    const matValveOut = new T.MeshStandardMaterial({ color: '#f97316', metalness: 0.6, roughness: 0.2, emissive: '#c2410c', emissiveIntensity: 0.25 });
    const matWire = new T.MeshBasicMaterial({ color: '#03549b', wireframe: true, transparent: true, opacity: 0.35 });

    const matMap = {
      housing_back: matHousingBack,
      housing_front: matHousingFront,
      valve_head: matHead,
      inlet_pipe: matPipe,
      outlet_pipe: matPipe,
      base_plate: matHead,
      piston: matPiston,
      rod: matRod,
      crank: matCrank,
      valve_in: matValveIn,
      valve_out: matValveOut,
    };

    const parts = {};
    const wires = [];
    for (const nd of gltf.nodes) {
      if (nd.mesh === undefined) continue;
      const pr = gltf.meshes[nd.mesh].primitives[0];
      const geo = new T.BufferGeometry();
      geo.setAttribute('position', new T.BufferAttribute(acc(pr.attributes.POSITION), 3));
      geo.setAttribute('normal', new T.BufferAttribute(acc(pr.attributes.NORMAL), 3));
      geo.setIndex(new T.BufferAttribute(acc(pr.indices), 1));
      const m = new T.Mesh(geo, matMap[nd.name] || matHead);
      m.castShadow = true;
      m.receiveShadow = true;
      if (nd.translation) m.position.fromArray(nd.translation);
      if (nd.rotation) m.quaternion.fromArray(nd.rotation);
      root.add(m);
      parts[nd.name] = m;

      const w = new T.Mesh(geo, matWire);
      m.add(w);
      wires.push(w);
    }

    // 曲柄枢轴与曲柄销（增强旋转视觉清晰度）
    const crankGroup = new T.Group();
    crankGroup.position.set(0, -1.15, 0);
    root.add(crankGroup);
    if (parts.crank) {
      root.remove(parts.crank);
      crankGroup.add(parts.crank);
    }
    const pinMesh = new T.Mesh(new T.CylinderGeometry(0.085, 0.085, 0.34, 20), matPiston);
    pinMesh.rotation.x = Math.PI / 2;
    pinMesh.position.set(0, 0.38, 0.04);
    crankGroup.add(pinMesh);

    // 剖面红边切口指示条（缸筒前剖开时高亮机械剖面线）
    const cutRimL = new T.Mesh(new T.BoxGeometry(0.054, 1.92, 0.05), new T.MeshBasicMaterial({ color: '#db5423', transparent: true, opacity: 0 }));
    cutRimL.position.set(-0.70, 0.60, 0.16);
    const cutRimR = cutRimL.clone();
    cutRimR.position.set(0.70, 0.60, 0.16);
    root.add(cutRimL, cutRimR);

    // 流体粒子系统（左进液青蓝粒子 + 右排液琥珀橙粒子）
    const dropGeo = new T.SphereGeometry(0.075, 14, 10);
    const matDropIn = new T.MeshStandardMaterial({ color: '#38bdf8', emissive: '#0284c7', emissiveIntensity: 0.7, roughness: 0.15 });
    const matDropOut = new T.MeshStandardMaterial({ color: '#fb923c', emissive: '#ea580c', emissiveIntensity: 0.75, roughness: 0.15 });
    const dropsIn = Array.from({ length: 12 }, () => { const m = new T.Mesh(dropGeo, matDropIn); root.add(m); return m; });
    const dropsOut = Array.from({ length: 12 }, () => { const m = new T.Mesh(dropGeo, matDropOut); root.add(m); return m; });

    // 缸内动态压力液柱（随活塞上下实时伸缩变色）
    const chamberFluid = new T.Mesh(
      new T.CylinderGeometry(0.56, 0.56, 1.0, 32),
      new T.MeshStandardMaterial({ color: '#38bdf8', transparent: true, opacity: 0.38, roughness: 0.1 })
    );
    root.add(chamberFluid);

    // 保留导入的缸体、曲柄和活塞，补足近景可见的联轴、连接法兰和轮辋。
    const bright=new T.MeshStandardMaterial({color:'#d0e0ec',roughness:.26,metalness:.72});
    const blue=new T.MeshStandardMaterial({color:'#19517b',roughness:.39,metalness:.54});
    const rimSteel=new T.MeshStandardMaterial({color:'#46677a',roughness:.26,metalness:.83});
    function shaft(parent,mat,r,h,x,y,z,axis='y',facets=48){
      const m=new T.Mesh(new T.CylinderGeometry(r,r,h,facets),mat);
      m.position.set(x,y,z);
      if(axis==='x')m.rotation.z=Math.PI/2;
      if(axis==='z')m.rotation.x=Math.PI/2;
      m.receiveShadow=true;m.castShadow=true;
      parent.add(m);
      return m;
    }
    for(const sgn of [-1,1]){
      const ring=sgn===-1?matValveIn:matValveOut;
      shaft(root,blue,.324,.088,sgn*1.76,1.72,0,'x');
      shaft(root,bright,.254,.07,sgn*1.665,1.72,0,'x');
      shaft(root,ring,.242,.048,sgn*1.552,1.72,0,'x');
      shaft(root,bright,.271,.116,sgn*.987,1.72,0,'x',8);
      shaft(root,rimSteel,.319,.086,sgn*.859,1.72,0,'x');
      for(let i=0;i<8;i++){
        const a=i*TAU/8;
        shaft(root,bright,.036,.13,sgn*1.76,1.72+.268*Math.cos(a),.268*Math.sin(a),'x',6);
      }
      for(const z of [-.5,.166]){
        shaft(root,rimSteel,.073,.12,sgn*1, -1.84,z,'y',6);
        shaft(root,bright,.119,.026,sgn*1,-1.844,z);
      }
      shaft(root,blue,.139,.46,sgn*.48,-1.618,-.255);
      shaft(root,bright,.056,1.92,sgn*.796,.6,.128);
      for(const y of [-.32,1.51]){
        shaft(root,rimSteel,.081,.065,sgn*.796,y,.128,'y',6);
        shaft(root,bright,.088,.026,sgn*.796,y+.045,.128);
      }
      shaft(parts.piston,rimSteel,.584,.041,0,sgn*.13,0);
      shaft(parts.piston,bright,.588,.025,0,sgn*.19,0);
    }
    shaft(root,bright,.279,.075,0,1.946,-.07);
    shaft(root,blue,.172,.116,0,2.013,-.07,'y',8);
    shaft(crankGroup,rimSteel,.625,.094,0,0,.079,'z');
    shaft(crankGroup,bright,.593,.049,0,0,.13,'z');
    shaft(crankGroup,blue,.534,.044,0,0,.161,'z');
    shaft(crankGroup,bright,.18,.042,0,0,.184,'z');
    shaft(crankGroup,rimSteel,.117,.043,0,0,.198,'z',8);
    for(let i=1;i<10;i++){
      const a=i*TAU/10,x=.444*Math.sin(a),y=.444*Math.cos(a);
      shaft(crankGroup,rimSteel,.057,.023,x,y,.187,'z');
      shaft(crankGroup,bright,.036,.03,x,y,.21,'z',6);
    }
    shaft(crankGroup,matPiston,.123,.13,0,.38,.304,'z');
    shaft(crankGroup,bright,.076,.056,0,.38,.378,'z',6);
    shaft(parts.rod,bright,.107,.135,0,0,0,'z');
    shaft(parts.rod,matPiston,.084,.088,0,.165,0);
    shaft(parts.rod,matPiston,.084,.088,0,1.26,0);
    const vo = A.items.find(it => it.kind === '旁白');
    const turn = vo.at + vo.lines[3].t0;
    return {
      A, specs, turn, D, T, root, parts, wires, crankGroup, cutRimL, cutRimR,
      matHousingBack, matHousingFront, matPiston, matCrank, matValveIn, matValveOut, matWire,
      dropsIn, dropsOut, chamberFluid,
    };
  },

  draw(ctx, t, s) {
    const { specs, D, T, parts, crankGroup, cutRimL, cutRimR, matHousingFront, matHousingBack, matPiston, matCrank, matValveIn, matValveOut, matWire, dropsIn, dropsOut, chamberFluid } = s;

    // 灰模转金属，3.4 秒开始剖开，换向与旁白对齐。
    const clayToPbr = smooth(1.6, 3.4, t);
    const cutOpen = smooth(3.4, 5.2, t);
    matWire.opacity = lerp(0.42, 0.0, smooth(2.0, 3.6, t));
    matHousingBack.color.set('#cbd5e1').lerp(new T.Color('#475569'), clayToPbr);
    matHousingBack.metalness = lerp(0.05, 0.72, clayToPbr);
    matPiston.color.set('#cbd5e1').lerp(new T.Color('#f59e0b'), clayToPbr);
    matCrank.color.set('#cbd5e1').lerp(new T.Color('#0ea5e9'), clayToPbr);

    // 前半壳平滑淡为半透明玻璃剖面 + 红边切口显现
    matHousingFront.opacity = lerp(1.0, 0.045, cutOpen);
    matHousingFront.depthWrite = cutOpen < 0.3;
    cutRimL.material.opacity = cutOpen * 0.9;
    cutRimR.material.opacity = cutOpen * 0.9;

    // 以“上行压缩”切换方向。两个半周各走一次，死点处活塞速度为零。
    const isIntake = t < s.turn;
    const theta = Math.PI * (isIntake ? inv(3.4, s.turn, t) : 1 + inv(s.turn, 15, t));
    const { crank_radius_mm, rod_length_mm, stroke_mm } = specs.kinematics;
    const R = crank_radius_mm / 100, L = rod_length_mm / 100, cy = -1.15;
    const px = R * Math.sin(theta);
    const py = cy + R * Math.cos(theta);
    const yp = py + Math.sqrt(L * L - px * px);
    const lift = Math.abs(Math.sin(theta));

    crankGroup.rotation.z = -theta;
    if (parts.piston) parts.piston.position.set(0, yp, 0);
    if (parts.rod) {
      parts.rod.position.set(px, py, .286);
      parts.rod.rotation.z = Math.asin(px / L);
    }

    // 单向阀球随冲程精准启闭
    const inLift = isIntake ? lift : 0;
    const outLift = !isIntake ? lift : 0;
    if (parts.valve_in) parts.valve_in.position.set(-0.66 + inLift * 0.16, 1.72, 0.34);
    if (parts.valve_out) parts.valve_out.position.set(0.66 + outLift * 0.18, 1.72, 0.34);
    matValveIn.emissiveIntensity = 0.25 + inLift * 1.4;
    matValveOut.emissiveIntensity = 0.25 + outLift * 1.4;

    // 缸内液柱随活塞顶面伸缩并按压差变色（吸液青蓝 / 压缩排液琥珀橙）
    const pTop = yp + 0.26;
    const chTop = 1.52;
    const chH = Math.max(0.08, chTop - pTop);
    chamberFluid.scale.set(1, chH, 1);
    chamberFluid.position.set(0, pTop + chH / 2, 0);
    chamberFluid.visible = cutOpen > 0.15;
    chamberFluid.material.color.set(isIntake ? '#22d3ee' : '#fb923c');
    chamberFluid.material.opacity = cutOpen * .65;
    chamberFluid.material.emissive.set(isIntake?'#0083df':'#fe620a');
    chamberFluid.material.emissiveIntensity=.44;

    // 流体粒子沿进液管/排液管流动
    dropsIn.forEach((m, i) => {
      const k = ((theta * 1.5 + i / dropsIn.length) % 1);
      m.visible = cutOpen > 0.25 && isIntake;
      const x = lerp(-1.85, -0.30, k);
      const y = k < 0.75 ? 1.72 + Math.sin(k * 9 + i) * 0.05 : lerp(1.72, pTop + chH * 0.5, (k - 0.75) / 0.25);
      m.position.set(x, y, 0.16);
    });
    dropsOut.forEach((m, i) => {
      const k = ((theta * 1.5 + i / dropsOut.length) % 1);
      m.visible = cutOpen > 0.25 && !isIntake;
      const x = lerp(0.30, 1.95, k);
      const y = k < 0.25 ? lerp(pTop + chH * 0.6, 1.72, k / 0.25) : 1.72 + Math.sin(k * 9 + i) * 0.05;
      m.position.set(x, y, 0.16);
    });

    // 3. 3D 摄像机电影级环绕与推近调度（视角中心略微上抬让机械主体舒展居中、远离顶栏）
    const camK = keyAt([
      [0.0,  { az: -0.65, el: 0.24, dist: LAND ? 8.3 : 9.8, ty: 0.45 }],
      [3.4,  { az: 0.15,  el: 0.14, dist: LAND ? 7.4 : 8.9, ty: 0.50 }],
      [6.5,  { az: -0.18, el: 0.08, dist: LAND ? 6.6 : 8.2, ty: 0.58 }],
      [11.0, { az: 0.28,  el: 0.12, dist: LAND ? 6.8 : 8.4, ty: 0.52 }],
      [15.0, { az: -0.25, el: 0.22, dist: LAND ? 7.5 : 9.2, ty: 0.45 }],
    ], t);
    camK.dist *= LAND ? 1.34 : 1.31;
    camK.ty -= .50;
    D.camera.position.set(
      Math.sin(camK.az) * Math.cos(camK.el) * camK.dist,
      camK.ty + Math.sin(camK.el) * camK.dist,
      Math.cos(camK.az) * Math.cos(camK.el) * camK.dist
    );
    D.camera.lookAt(0, camK.ty, 0);
    D.render();

    // 横屏把工程图移到右侧，所有引线复用同一投影偏移。
    const c=ctx;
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
    const shift=LAND?273:0,ink='#102336',blue='#035bc0',orange='#c74308';
    const accent=isIntake?blue:orange,signal=isIntake?'#61ddff':'#ffad4e';
    const pg=(x,y,z)=>{
      const p=new T.Vector3(x,y,z).project(D.camera);
      return [(p.x*.5+.5)*W+shift,(-p.y*.5+.5)*H];
    };
    c.fillStyle=gradient(0,0,0,H,'#e2edf4','#f8fcff','#c7dce9');
    c.fillRect(0,0,W,H);
    for(let x=0;x<W;x+=38)line(x,0,x,H,x%190===0?'#35527021':'#3856780b',1);
    for(let y=0;y<H;y+=38)line(0,y,W,y,y%190===0?'#35527021':'#3856780b',1);
    const [sx,sy]=pg(0,-2.05,-.16);
    save(sx,sy);c.scale(1,.119);
    const shadow=c.createRadialGradient(0,0,31,0,0,411);
    shadow.addColorStop(0,'#102e45b0');shadow.addColorStop(1,'#223a5500');
    dot(0,0,412,shadow);c.restore();
    c.drawImage(D.canvas,shift,0,W,H);
    const panel=LAND?615:W,ph=LAND?H:309;
    box(0,0,panel,ph,0,gradient(0,0,panel,ph,'#0b2239','#102d48','#09243f'));
    const name=t<3.4?'柱塞泵':t<5.2?'剖开缸体':isIntake?'吸液冲程':'排液冲程';
    const why=t<3.4?'单向阀如何连续抽水？':t<5.2?'曲柄转动，活塞下行':isIntake?'容积增大，左阀吸入':'容积缩小，右阀排出';
    const pad=LAND?65:54;
    text('单缸往复柱塞泵   /   '+(t<3.4?'01':t<5.2?'02':isIntake?'03':'04'),pad,LAND?118:70,LAND?29:32,signal,700,mono);
    text(name,pad-2,LAND?242:178,LAND?104:105,'white',900);
    text(why,pad,LAND?355:263,LAND?40:36,'#c2d9e9');
    const travel=(cy+R+L-yp)*100;
    if(LAND){
      line(pad,436,panel-pad,436,'#cdefff40');
      text('距上止点',pad,504,31,'#b4d6ea');
      text(travel.toFixed(1),pad-6,628,123,signal,700,mono,'left',345);
      text('/ '+stroke_mm+' mm',panel-pad,654,30,'white',700,mono,'right');
    }else{
      text('距上止点',W-pad,106,30,'#d3ebff',700,'Noto Sans SC','right');
      text(travel.toFixed(1)+' mm',W-pad,193,63,signal,700,mono,'right');
    }
    // 用与主模型相同的连杆几何计算一整圈位移线，当前点置于实际相位。
    const gx=LAND?pad:83,gy=LAND?775:1492,gw=LAND?panel-2*pad:W-166,gh=LAND?122:105;
    const pen=LAND?'#dae8ff':ink,lit=LAND?signal:accent;
    for(let j=0;j<=24;j++){
      const x=gx+gw*j/24;
      line(x,gy-6,x,gy+gh+3,j%6===0?pen+'61':pen+'28',j%6===0?2:1);
    }
    line(gx,gy,gx+gw,gy,pen+'55');line(gx,gy+gh,gx+gw,gy+gh,pen+'55');
    function chart(a){
      const dx=R*Math.sin(a);
      const y=R+L-R*Math.cos(a)-Math.sqrt(L*L-dx*dx);
      return [gx+gw*a/TAU,gy+gh*y*100/stroke_mm];
    }
    for(let i=1;i<=120;i++){
      const a=i*TAU/120;
      line(...chart(a-TAU/120),...chart(a),a<=theta?lit:pen+'73',5);
    }
    const [ax,ay]=chart(theta);
    line(ax,gy-12,ax,gy+gh+10,lit,3);dot(ax,ay,12,lit);dot(ax,ay,5,'white');
    text('0 mm',gx,gy+gh+48,26,pen,700,mono);
    text(stroke_mm+' mm',gx+gw/2,gy+gh+48,26,pen,700,mono,'center');
    text('0 mm',gx+gw,gy+gh+48,26,pen,700,mono,'right');

    // 阀门标签跟随阀球。箭头在活动的管路内移动。
    if(t>3.45){
      c.save();c.globalAlpha=smooth(3.45,4.3,t);
      function tag(pt,x,y,w,title,sub,color,side){
        const [a,b]=pt;
        const ex=x+side*w*.47;
        line(a,b,(ex+a)*.5,y,color,3);
        line((ex+a)*.5,y,ex,y,color,3);
        dot(a,b,10,'white');dot(a,b,6,color);
        box(x-w*.5,y-47,w,94,16,'#fffffffa');
        rr(c,x-w*.5,y-47,w,94,16);c.strokeStyle=color;c.lineWidth=2;c.stroke();
        text(title,x,y-16,31,ink,900,'Noto Sans SC','center');
        text(sub,x,y+22,25,color,700,'Noto Sans SC','center');
      }
      const a=parts.valve_in.position,b=parts.valve_out.position;
      tag(pg(a.x,a.y,a.z+.12),LAND?860:214,LAND?84:420,230,'进液单向阀',isIntake?'负压开启':'锁闭防倒流',isIntake?blue:'#54687a',1);
      tag(pg(b.x,b.y,b.z+.12),LAND?1600:866,LAND?84:420,230,'排液单向阀',isIntake?'关闭保压':'高压推开',isIntake?'#54687a':orange,-1);
      const pp=pg(.45,yp,.37);
      tag(pp,LAND?1658:905,pp[1]+18,222,'往复活塞头',isIntake?'下行':'上行',accent,-1);
      const cp=pg(px,py,.41);
      tag(cp,LAND?821:157,LAND?782:1196,217,'曲柄连杆','旋转 → 往复',ink,1);
      const h1=isIntake?-1.97:.92,h2=isIntake?-.92:1.97;
      const [x1,y1]=pg(h1,1.72,.385),[x2,y2]=pg(h2,1.72,.385);
      line(x1,y1,x2,y2,accent,26);
      for(let j=0;j<4;j++){
        const k=(j+theta*2%1+.4)/4.5;
        const dx=lerp(x1,x2,k),dy=lerp(y1,y2,k);
        line(dx-8,dy-8,dx+2,dy,'#fff',5);line(dx-8,dy+8,dx+2,dy,'#fff',5);
      }
      const [ux,uy]=pg(0,pTop+chH*.52,.52);
      if(chH>.40){
        const sign=isIntake?1:-1;
        const len=Math.min(chH*51,43);
        line(ux,uy-sign*len,ux,uy+sign*len,accent,17);
        for(const q of [-1,1])line(ux+q*29,uy+sign*(len-27),ux,uy+sign*len,accent,16);
      }
      c.restore();
    }
    if(t>11.8)text('结构示意，省略内部密封与阀座细节',LAND?307:W/2,LAND?1019:1699,LAND?24:27,LAND?'#cfdee8':ink,600,'Noto Sans SC','center');
    const q=cueAt(s.A,t);
    if(q)caption(c,q.text,{size:LAND?37:41,x:LAND?1264:W/2,y:LAND?1038:1816,bg:'#082039f5'});
    text(credits(s.A),W-24,H-17,LAND?14:17,'#3a526a',500,'Noto Sans SC','right',LAND?470:980);
  },
});
