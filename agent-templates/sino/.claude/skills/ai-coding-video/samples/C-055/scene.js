// C-055 HD-2D：像素旅人穿过三维夜市，点亮萤石。石板、木屋和灯柱接收动态投影，暖光随角色移动，镜头从街景切向近景再升高。
scene({
  id: 'C-055', name: 'HD-2D', dur: 8, still: 4.55, libs: ['three'],
  init() {
    const D = three3d({ w: Math.round(W * .77), h: Math.round(H * .77), fov: LAND?31:45, shadows: true, exposure: 1.12 });
    const T = D.THREE, sc = D.scene;
    sc.background = new T.Color('#0a0e1c');
    sc.fog = new T.FogExp2('#0d1530', .021);
    sc.add(new T.HemisphereLight('#6c83ff', '#303049', 1.65));
    const moon = new T.DirectionalLight('#9fb4ff', .85); moon.position.set(-12, 16, -8); sc.add(moon);
    // 地面：石板广场 + 水面
    const stone = new T.Mesh(new T.PlaneGeometry(60, 60).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#3b3a42', roughness: .95 }));
    stone.receiveShadow = true; sc.add(stone);
    const water = new T.Mesh(new T.PlaneGeometry(60, 14).rotateX(-Math.PI / 2), new T.MeshStandardMaterial({ color: '#16294d', roughness: .12, metalness: .6 }));
    water.position.set(0, .02, 14); sc.add(water);
    const R = mulberry32(55);
    const road=mk(1024,1024), r=road.getContext('2d');
    r.fillStyle='#191a30';r.fillRect(0,0,1024,1024);
    for(let y=0;y<32;y++)for(let j=-1;j<16;j++){
      const x=j*64+y%2*32;
      r.fillStyle=['#616079','#726980','#554f6a','#777184'][(j+17*y+3)%4];
      rr(r,x,y*32,62,30,5);r.fill();r.fillStyle='#9593a5';r.fillRect(x+4,y*32+1,54,1);
    }
    const map=new T.CanvasTexture(road);map.wrapS=map.wrapT=T.RepeatWrapping;map.repeat.set(4,4);
    map.colorSpace=T.SRGBColorSpace;stone.material.map=map;stone.material.color.set('#ffffff');
    const cube=new T.BoxGeometry();
    function box(x,y,z,w,h,d,color,lit=false){
      const mesh=new T.Mesh(cube,lit?new T.MeshBasicMaterial({color}):new T.MeshLambertMaterial({color}));
      mesh.scale.set(w,h,d);mesh.position.set(x,y,z);mesh.receiveShadow=!lit;sc.add(mesh);return mesh;
    }
    // 房子：方块 + 坡屋顶，错落排开，全部投阴影
    const house = (x, z, w, h, d, col, roof) => {
      const b = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshStandardMaterial({ color: col, roughness: .9 }));
      b.position.set(x, h / 2, z); b.castShadow = b.receiveShadow = true; sc.add(b);
      const r = new T.Mesh(new T.ConeGeometry(Math.max(w, d) * .82, 1.5 + R(), 4), new T.MeshStandardMaterial({ color: roof, roughness: .85 }));
      r.position.set(x, h + .75, z); r.rotation.y = Math.PI / 4; r.castShadow = true; sc.add(r);
      const f=z+d/2, wood='#372538';
      for(const side of [-1,1]){
        box(x+side*w*.46,h/2,f,.14,h,.19,wood);
        const xx=x+side*w*.239;
        box(xx,1.25,f+.05,.66,.99,.12,wood);
        box(xx,1.25,f+.14,.54,.8,.04,side===1?'#ffb251':'#ffda7d',true);
        box(xx,1.25,f+.18,.055,.87,.04,wood);box(xx,1.25,f+.18,.56,.06,.06,wood);
        if(h>3.3)box(xx,h-.59,f+.04,.4,.58,.05,'#ffc779',true);
      }
      box(x,.87,f+.02,.62,1.72,.12,'#4c2c27');box(x,2.11,f+.07,w+.1,.155,.17,wood);
      box(x,h-.08,f+.02,w+.21,.14,.3,wood);
      for(let j=0;j<7;j++){
        const cover=box(x+(j-3)*w/7,1.98,f+.35,w/7,.09,.81,j%2?'#a02534':'#e4b573');
        cover.rotation.x=.28;
      }
      return b;
    };
    const COL = ['#6b5a46', '#7a6652', '#5d5244', '#6f5f4e'], ROOF = ['#7a3b35', '#4a4f6b', '#6b4a35'];
    for (let k = 0; k < 16; k++) {
      const a = Math.PI * (1.02 + k / 16 * .96), r = 7 + R() * 7;     // 只摆在广场后半圈，前面留空
      house(Math.cos(a) * r, Math.sin(a) * r - 2, 2 + R() * 2, 2 + R() * 3, 2 + R() * 2, COL[k % 4], ROOF[k % 3]);
    }
    // 城墙
    for (let k = 0; k < 24; k++) {
      const x = -26 + k * 2.2, m = new T.Mesh(new T.BoxGeometry(2.1, 3 + (k % 3) * .4, 1.4), new T.MeshStandardMaterial({ color: '#4a4650', roughness: 1 }));
      m.position.set(x, 1.6, -19); m.castShadow = m.receiveShadow = true; sc.add(m);
    }
    // 灯：每盏一个点光源 + 看得见的灯珠，各自投阴影
    const lamps = [];
    for (let k = 0; k < 7; k++) {
      const a = Math.PI*(1+k/6), r=5.8;
      const x = Math.cos(a) * r, z = Math.sin(a) * r - 1;
      const post = new T.Mesh(new T.CylinderGeometry(.07, .09, 2.6), new T.MeshStandardMaterial({ color: '#2c2a32', roughness: .8 }));
      post.position.set(x, 1.3, z); post.castShadow = true; sc.add(post);
      const bulb = new T.Mesh(new T.SphereGeometry(.17, 12, 10), new T.MeshBasicMaterial({ color: '#ffd79a' }));
      bulb.position.set(x, 2.75, z); sc.add(bulb);
      const li = new T.PointLight('#ffc77a', 11, 15, 1.7); li.position.set(x, 2.75, z);
      box(x,2.75,z,.39,.54,.39,'#ffb144',true);
      for(const j of [-1,1])box(x,2.75+j*.32,z,.56,.11,.56,'#342336');
      li.castShadow=k===1||k===4; if (li.shadow) li.shadow.mapSize.set(512, 512);
      sc.add(li); lamps.push({ li, bulb, k });
    }
    // 角色用最近邻像素贴图，轮廓加暗边。两帧交替改变脚步，脚底紧贴地面。
    const sprite=(coat,hat,size)=>{
      const art=[
        '.......nnnnn....','......ngggggn...','.....nghhhggn...','....nghrrrrhhn..',
        '...nhhrrrrrrhhn.','..nggggggggggggn','..nnnbbbbbbbnnn.','...nbbbssbssbn..',
        '...nbbsssnsssn..','...nbspssnssnn..','....nsspssssn...','...nnnnnnnnn....',
        '..nrrrrrgggrn...','..nhhrrgghhhrn..','.ngghhrrhhgghn..','.nssnhhgrgnssn..',
        '..nnhhhhghhnn...','...nhhgggghhn...','..nhhhhhhhhhhn..','..nnnnnnnnnnnn..',
        '....nbbnnbbn....','....nffnnffn....','....nnnnnnnn....'];
      const pal={n:'#170f2c',g:'#ffe180',h:coat,r:hat,s:'#ffd095',p:'#ef7761',b:'#59314c',f:'#c57348'};
      const textures=[-1,1,0].map(step=>{
        const img=mk(18,23),g=img.getContext('2d');
        art.forEach((line,y)=>[...line].forEach((c,x)=>{
          if(!pal[c])return;
          g.fillStyle=pal[c];g.fillRect(1+x+(y>=20?(x<8?-step:step):0),y,1,1);
        }));
        const tex=new T.CanvasTexture(img);tex.magFilter=tex.minFilter=T.NearestFilter;
        tex.colorSpace=T.SRGBColorSpace;return tex;
      });
      const mat=new T.MeshBasicMaterial({map:textures[0],side:T.DoubleSide,alphaTest:.5,toneMapped:false});
      const m=new T.Mesh(new T.PlaneGeometry(size*18/23,size),mat);
      m.castShadow=true;sc.add(m);
      const sh=new T.Mesh(new T.CircleGeometry(1,24),new T.MeshBasicMaterial({color:'#110927',transparent:true,opacity:.65}));
      sh.rotation.x=-Math.PI/2;sh.scale.set(size*.36,size*.18,1);sc.add(sh);
      return (x,z,t,walking,cam)=>{
        const step=Math.floor(t*4)%2;
        m.material.map=textures[walking?step:2];m.rotation.y=cam;
        m.position.set(x,size*.5+(walking?.055*Math.abs(Math.sin(t*12.57)):0),z);
        sh.position.set(x,.023,z);
      };
    };
    const people=[['#305e87','#60c7bd'],['#79578b','#da5d78'],['#3f806d','#5675b9'],['#8b493a','#c57845']];
    const folks=people.map(([a,b])=>sprite(a,b,1.35));
    const hero=sprite('#226973','#ed442e',2.12);
    const gem=new T.Mesh(new T.OctahedronGeometry(.31),new T.MeshBasicMaterial({color:'#68ffde'}));
    gem.scale.set(.81,1.4,.81);sc.add(gem);
    const fire=new T.PointLight('#ffa145',14,5,1.75),aura=new T.PointLight('#5bffd1',6,5);
    sc.add(fire,aura);
    const glow=mk(100,100),g=glow.getContext('2d'),gr=g.createRadialGradient(50,50,0,50,50,50);
    gr.addColorStop(0,'#fff6d3bb');gr.addColorStop(.25,'#ffd6894f');gr.addColorStop(1,'#ff9b2000');
    g.fillStyle=gr;g.fillRect(0,0,100,100);
    const tex=new T.CanvasTexture(glow);
    const halo=(x,y,z,n,color)=>{
      const l=new T.Sprite(new T.SpriteMaterial({map:tex,color,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));
      l.position.set(x,y,z);l.scale.setScalar(n);sc.add(l);return l;
    };
    const light=halo(0,0,0,2,'#51ffdb');
    for(const {li} of lamps)halo(li.position.x,2.78,li.position.z+.23,2.52,'#ff9e4e');
    for(let i=0;i<19;i++){
      const x=-8+i*.89,y=5.6-1.57*Math.sin(i/18*Math.PI);
      box(x,y,-4.9,.28,.47,.3,i%2?'#ff5f36':'#ffcb62',true);
      halo(x,y,-4.66,1.4,'#ff953d');
      box(x,y+.34,-4.9,.94,.035,.04,'#36283a').rotation.z=-.31*Math.cos(i/18*Math.PI);
    }
    // 萤火：小方块，夜里飘
    const bugs = Array.from({ length: 40 }, (_, k) => {
      const m = new T.Mesh(new T.BoxGeometry(.07, .07, .07), new T.MeshBasicMaterial({ color: '#cfff9a' }));
      sc.add(m); return { m, k };
    });
    const blur = [mk(Math.round(W * .31), Math.round(H * .31)), mk(Math.round(W * .13), Math.round(H * .13))];
    return { fire,aura,light,gem,D, T, lamps, folks, hero, bugs, blur, u: SHORT / 1080 };
  },
  draw(ctx, t, s) {
    const { D, lamps, folks, hero, bugs, blur, u } = s;
    lamps.forEach(({ li, bulb, k }) => {                                 // 灯火跳动
      const f = .85 + .25 * noise1(t * 6 + k * 3) + .06 * Math.sin(t * 20 + k);
      li.intensity = 11 * f; bulb.material.color.setHSL(.09, .85, .55 + .12 * f);
    });
    const [off,up,dist,aim]=keyAt([[0,[-4,9,16,2.2]],[1.75,[-1,6,11,1.84]],
      [2.06,[-2.7,3.4,7.8,1.25]],[3.64,[.37,3.8,7.13,1.1]],[4.2,[1.2,2.56,6.29,1.53]],
      [5.59,[2.23,2.89,6.5,1.69]],[6.43,[4.35,6.7,10.63,1.61]],[8,[6.36,9,14,1.84]]],t);
    const x=-4.8+5.09*smooth(.18,4.21,t)+1.76*smooth(6.18,7.89,t),z=1.46;
    const angle=Math.atan2(off,dist);
    hero(x,z,t,t<4.16||t>6.21,angle);
    folks.forEach((paint,i)=>paint(-5.4+i*3.63+Math.sin(t*.63+i*2)*1.79,-2.05+.7*Math.cos(t+i),t+.21*i,true,angle));
    s.fire.position.set(x-.68,1.28,z+.38);
    const rise=smooth(3.98,5.38,t),fly=smooth(5.56,6.52,t);
    s.gem.position.set(1.62-.55*rise,1.25+.16*Math.sin(t*4)+rise*1.31+fly*5,.92-fly*2);
    s.gem.rotation.y=3*t;s.gem.rotation.z=.23*Math.sin(t*3);
    s.light.position.copy(s.gem.position);s.light.scale.setScalar(2.1+1.3*rise);
    s.aura.position.copy(s.gem.position);s.aura.intensity=5+16*rise;
    bugs.forEach(({ m, k }) => {
      const a = k * 1.7 + t * (.4 + (k % 5) * .07);
      m.position.set(Math.cos(a) * (3 + (k % 7)), .6 + 1.6 * (.5 + .5 * Math.sin(t * 1.3 + k)), Math.sin(a * .8) * (3 + (k % 5)) + 1);
      m.material.color.setScalar(.6 + .4 * Math.sin(t * 5 + k));
    });
    const focus=x+.49;
    D.camera.position.set(focus+off,up,z+dist);
    D.camera.lookAt(focus,aim,z-.35);
    D.render();
    ctx.fillStyle = '#05070f'; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(D.canvas, 0, 0, W, H);
    // 移轴景深：只留中间一条带清晰
    blur.forEach(b => { const g = b.getContext('2d'); g.clearRect(0, 0, b.width, b.height); g.drawImage(D.canvas, 0, 0, b.width, b.height); });
    const bandC = H * (LAND ? .58 : .52), bandH = H * (LAND ? .32 : .28);
    for (const [img, from, to] of [[blur[0], .55, 1.5], [blur[1], 1.4, 2.8]]) {
      const m = mk(W, H), mg = m.getContext('2d');
      mg.drawImage(img, 0, 0, W, H);
      const g2 = mg.createLinearGradient(0, 0, 0, H);
      for (let i = 0; i <= 20; i++) { const y = i / 20 * H; g2.addColorStop(i / 20, `rgba(255,255,255,${clamp((Math.abs(y - bandC) - bandH * from) / (bandH * (to - from)))})`); }
      mg.globalCompositeOperation = 'destination-in'; mg.fillStyle = g2; mg.fillRect(0, 0, W, H);
      ctx.drawImage(m, 0, 0);
    }
    ctx.save(); ctx.globalCompositeOperation = 'screen';                 // 灯光的辉光
    const gl = ctx.createRadialGradient(W / 2, H * .55, 0, W / 2, H * .55, SHORT * .6);
    gl.addColorStop(0, 'rgba(255,190,110,.13)'); gl.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = gl; ctx.fillRect(0, 0, W, H); ctx.restore();
    vignette(ctx, .62, .4, '2,4,12');

  }
});
