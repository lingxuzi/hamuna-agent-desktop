// C-134 盛期文艺复兴晕涂：从炭笔底稿到褐色明暗，暖光逐渐罩上面颊。镜头掠过金线书脊与手指，再退回河谷前的完整肖像。
scene({
  id:'C-134', name:'盛期文艺复兴晕涂', dur:8, still:7.36,
  init() {
    const width=2360, height=1500, k=1.25, R=mulberry32(134);
    const painting=mk(width*k,height*k), p=painting.getContext('2d',{willReadFrequently:true});
    p.scale(k,k); p.translate(width/2,150);
    p.lineCap=p.lineJoin='round';
    function ramp(gr,colors) {
      colors.forEach((c,i)=>gr.addColorStop(i/(colors.length-1),c));
      return gr;
    }
    const grad=(x,y,u,v,...colors)=>ramp(p.createLinearGradient(x,y,u,v),colors);
    const rad=(x,y,r,...colors)=>ramp(p.createRadialGradient(x,y,0,x,y,r),colors);
    function path(d,c) {p.fillStyle=c; p.fill(new Path2D(d));}
    function line(d,c,w=1) {p.strokeStyle=c; p.lineWidth=w; p.stroke(new Path2D(d));}
    function oval(x,y,w,h,c,a=0) {
      p.fillStyle=c; p.beginPath(); p.ellipse(x,y,w,h,a,0,TAU); p.fill();
    }
    function wash(x,y,w,h,c,a=0) {
      p.save(); p.translate(x,y); p.rotate(a); p.scale(w,h);
      oval(0,0,1,1,rad(0,0,1,c,c.slice(0,7)+'00')); p.restore();
    }
    const clip=d=>{p.save(); p.clip(new Path2D(d));};

    // 河谷：先画雾中的雪线，再画峭壁、村落和两岸的柏树。
    p.fillStyle=grad(0,-160,0,910,'#426669','#9fb8ac','#f5d49d','#956843');
    p.fillRect(-1180,-150,2360,1500);
    for(let i=0;i<155;i++) {
      const x=R()*2400-1200,y=R()*350;
      wash(x,y,150+200*R(),7+16*R(),'#f9d79d46',-.05);
    }
    for(let j=0;j<6;j++) {
      const col=['#adc1b8','#829d98','#627e7b','#485e54','#3c4935','#2a2c1e'][j];
      let hill='M-1190 1400';
      for(let x=-1190;x<=1190;x+=4){
        const y=355+j*86-133*noise1(x*.004+j*21)-61*noise1(.02*x+j)+R()*6
          +85*Math.cos((x+114*j)/144)-Math.max(0,Math.abs(x)-320)*.19;
        hill+='L'+x+' '+y;
      }
      path(hill+'L1190 1400Z',grad(0,230+j*86,0,420+j*86,col,'#bcc5a4'));
      if(j===2) {
        path('M-1180 446 Q-740 411 -492 440T320 435L1050 600L-1180 699Z',
          grad(0,433,0,600,'#dbc38f','#658582'));
        for(let n=0;n<1000;n++) {
          p.fillStyle='#ffedad4a';p.fillRect(R()*2300-1150,444+R()*140,3+R()*35,1+R());
        }
      }
    }
    path('M-635 533Q-187 516 -459 609T-240 751Q-675 675 -491 600T-635 533', '#c9b07a');
    for(const x of [-880,-754,-713,-616,-582,464,635,675,733,900]){
      const h=80+R()*184;
      oval(x,678-h*.45,13,h*.66,grad(x-17,0,x+19,0,'#606234','#1b261a','#1c2016'),.028);
      for(let j=0;j<170;j++) oval(x-13+R()*24,687-R()*h,1+R()*3,2+R()*6,'#15221746');
    }
    for(let i=0;i<1700;i++) wash(R()*2400-1200,620+R()*420,24,11,R()<.5?'#90a06944':'#181c1355');
    p.fillStyle=grad(0,682,0,957,'#28281700','#53522f','#282617');
    p.fillRect(-1180,682,2360,668);
    p.fillStyle=grad(0,786,0,968,'#b99461','#4b3d28','#292215','#493122');
    p.fillRect(-1180,786,2360,570);
    for(let i=0;i<1200;i++) {
      p.fillStyle=i%3?'#28160e26':'#ffca8229';
      p.fillRect(R()*2300-1170,786+R()*370,R()*74,R()*3);
    }
    // 衣褶与翻领围出稳定的三角形。
    const robe='M-140 510 Q-244 574 -351 612 C-481 654 -444 907 -572 1356H561Q460 977 407 734 Q390 633 299 603L132 506Z';
    path(robe,grad(-432,610,380,874,'#2e191a','#792821','#371615','#49160e','#190e0d'));
    clip(robe);
    for(let j=0;j<16;j++) {
      const x=-443+j*59;
      wash(x,884,40+R()*46,322,'#130c0ce4',-x*.0009);
      wash(x-25,742,32,194,'#b5512d70',-x*.0009);
    }
    p.restore();
    path('M-60 426L-98 569Q-22 709 82 590L80 401Z',grad(-92,457,20,640,'#573124','#ad6642','#dfaa75'));
    path('M-126 545Q-31 624 125 536L80 720H-78Z',grad(-80,540,101,628,'#a47752','#ffdfac','#95835e'));
    for(let j=-90;j<99;j+=10)line('M'+j+' 593l-4 81','#563c2376',3);
    for(let dir of [-1,1]) {
      p.save();p.scale(dir,1);
      path('M100 497Q188 521 244 584L88 863L-5 828Z',grad(48,610,211,657,'#140f10','#474436','#101918'));
      line('M115 520 Q94 651 21 789','#cea04e88',5);
      for(let j=0;j<18;j++) {
        const x=122-j*4.9,y=551+12*j;
        oval(x,y,4,7,grad(x-3,y-2,x+1,y+4,'#efc976','#774124'),.57);
      }
      p.restore();
    }
    // 软帽下的卷发与肩部衔接。
    path('M-178 265 C-190 143 159 80 184 270Q230 487 167 567L53 509L-120 537 Q-230 504 -178 265','#211710');
    function curl(x,y,rx,ry){
      oval(x,y,rx,ry,rad(x-10,y-7,ry,'#553524','#261610','#150f0c'));
      for(let j=0;j<11;j++){
        p.strokeStyle=j%3?'#150c097b':'#c8864944';p.lineWidth=R()*2+.7;p.beginPath();
        p.ellipse(x+R()*4,y+R()*5,rx*(.43+.6*R()),ry*(.61+.4*R()),-.42,2.14,4.68+R());p.stroke();
      }
    }
    for(let i=0;i<31;i++) curl((i%2===0?-1:1)*(121+R()*61),253+R()*269,26+R()*22,32+R()*29);
    const face='M-148 242C-175 289 -145 322 -157 357 Q-168 385 -143 426 L-120 485 Q-105 523 -74 537 Q-14 555 84 460 L142 370 Q163 271 73 190 Q-39 147 -148 242';
    path(face,rad(-87,288,265,'#f9d899','#e6ab73','#a95836','#382315'));
    clip(face);
    wash(-103,283,130,71,'#ffe9badd');
    wash(106,353,114,243,'#472216f5',.15);
    wash(-31,444,75,97,'#ffda8da4',.32);
    wash(8,403,79,64,'#d5483288');
    wash(-143,396,53,65,'#bc482a85');
    wash(-26,384,65,32,'#ffdaa2eb',-.28);
    wash(-62,506,58,32,'#ffe0a6b9');
    wash(-44,480,37,15,'#7c3629cb');
    wash(53,476,90,33,'#59241699',-.79);
    p.restore();
    // 眼窝、上下眼睑、虹膜与一点窗光。
    function eye(x,y,s) {
      p.save();p.translate(x,y);p.scale(s,s);p.rotate(-.05);
      wash(0,-9,62,41,'#562413e6');
      wash(4,17,43,14,'#a15534aa');
      wash(-3,12,39,8,'#ffcd89cc');
      path('M-37 -18Q-5 -57 43 -24Q5 -43 -37 -18','#412419');
      for(let i=0;i<27;i++) {
        const a=i*2.7-32,b=-25-11*Math.sin(i*.125);
        line('M'+a+' '+b+'l10 -3','#3823178c',1+R()*2);
      }
      const lid='M-32 2 Q-6 -21 33 -4 Q8 11 -15 7Z';
      path(lid,grad(-20,-7,-14,9,'#624036','#f4d5ac','#be9168'));
      clip(lid);
      oval(-6,-2,13,13,rad(-7,1,14,'#1f1a10','#765632','#1b160f'));
      oval(-7,-3,7,8,'#120e0c'); oval(-11,-5,2,1.8,'#fff6d7');p.restore();
      path('M-32 3Q-6 -22 35 -5Q2 -27 -32 3','#2a170fde');
      line('M-32 0Q-3 -31 33 -8','#71311aac',2);
      line('M-22 11Q5 19 29 5','#873f294d',1.6);
      p.restore();
    }
    eye(-122,346,.85);eye(-9,343,1.1);
    // 鼻梁和口角用交叠色晕塑形。
    wash(-57,376,27,54,'#8a3725d9',.19);
    wash(-82,373,18,60,'#ffe2a9ee',.24);
    path('M-77 349Q-81 377 -105 405Q-105 416 -82 419Q-61 419 -52 408Q-78 405 -77 349',grad(-99,375,-56,389,'#ffe2a7','#e7a26a','#a35232'));
    wash(-86,419,35,13,'#873825cf');wash(-94,405,16,11,'#ffe0a2');
    path('M-77 417 Q-62 402 -55 413 Q-62 410 -77 417','#5a281b');
    wash(-66,435,11,17,'#93462d8c');
    path('M-105 454Q-86 439 -75 446 Q-61 439 -44 447 L-23 447 Q-58 459 -105 454','#8e3928');
    path('M-105 454Q-63 482 -23 447Q-62 458 -105 454',grad(-86,449,-86,467,'#af4a35','#e78764','#ac432d'));
    line('M-104 454Q-82 452 -70 454Q-54 451 -24 447','#622617',2);
    wash(-71,458,19,4,'#ffd7a4c4');
    oval(110,369,29,53,grad(80,364,136,360,'#773622','#c57a4d','#51291a'),.32);
    line('M103 373 Q142 305 121 374L99 400','#69331c',6);
    for(let i=0;i<12;i++) curl(165+R()*26,303+R()*197,24+R()*18,34+R()*14);
    for(let i=0;i<12;i++) curl(-114+R()*220,191+R()*29,30+R()*10,39+R()*9);
    const hat='M-169 269Q-299 212 -223 148Q-124 96 14 84 Q261 73 250 191Q251 224 132 271C68 183 -88 187 -169 269';
    path(hat,grad(-120,108,-100,249,'#231f1a','#433a2d','#121210','#272219'));
    line('M-172 260Q-38 150 146 261','#6f522b',7);
    line('M-174 254Q-37 143 148 255','#d8ac62a9',2);
    oval(134,214,21,24,rad(126,200,29,'#ffe39c','#a36c31','#47230e'));
    oval(134,214,13,16,rad(129,209,15,'#e69664','#962b1f','#391711'));
    // 两侧袖口从下方收向书本，褶皱遮住腕根。
    for(let i of [-1,1]) {
      p.save();p.scale(i,1);
      if(i===1)p.translate(-57,-36);
      path('M357 843 Q457 858 494 1016 Q509 1101 415 1181 Q265 1193 242 1180 Q275 1101 332 997Z',
        grad(333,995,487,1066,'#381a13','#79291c','#38140d','#1c0f0c'));
      path('M319 913 Q369 828 432 884Q484 915 459 980Q434 1024 333 1059Z',
        grad(340,881,414,1033,'#31251c','#171711','#705a35','#1a150f'));
      line('M428 881Q512 977 350 1034','#cc99558c',6);
      p.restore();
    }
    // 有金线压纹的合订本，双手从书脊和书口两侧托起。
    p.save();p.rotate(-.126);
    const paper='M-337 727L74 727L91 775L-360 775Z';
    path(paper,grad(-62,717,-61,791,'#8c693b','#f9d999','#784e2a'));
    for(let i=0;i<32;i++)line('M-340 '+(728+i)+'h418','#5c332638',R()*2);
    path('M-363 754H91V1031H-363Z',grad(-346,789,106,945,'#191816','#30423b','#12211d'));
    path('M-365 753Q-329 737 -298 758V1030Q-328 1020 -365 1034Z',grad(-366,0,-289,0,'#180e09','#703519','#32170c','#0d0f0b'));
    for(let j=0;j<5;j++)line('M-364 '+(783+j*56)+'q21 -9 65 -2','#dda859a8',6);
    for(let j of [0,6,17]) {
      p.strokeStyle='#d6a356bb';p.lineWidth=j===6?1:2.4;
      p.strokeRect(-282+j,773+j,352-2*j,237-2*j);
    }
    for(let i=0;i<14;i++) {
      p.save();p.translate(-112,882);p.rotate(i*TAU/14);
      line('M0 0Q-30 -51 0 -70Q26 -48 0 0','#e7b96baf',2);
      p.restore();
    }
    p.restore();
    function hand(x,y,sign) {
      p.save();p.translate(x,y);p.scale(sign,1);
      path('M-114 69C-95 36 -74 6 -45 -7Q-20 -21 34 16L68 90Q4 96 -61 132Q-116 111 -114 69Z',grad(-60,6,23,129,'#fcc988','#bc7543','#643017'));
      for(let i=3;i>=0;i--) {
        p.save();p.translate((i===0?-9:-12*i),i*26);p.rotate(.07+.044*i);
        const d='M-66 17Q-57 -14 -11 -14Q16 -18 46 -12L78 -10Q124 -9 124 3Q124 13 105 16L41 14C21 19 -6 7 -44 34Z';
        path(d,grad(0,-17,0,21,'#ae603c','#f6c88e','#bf7549','#60331c'));
        oval(107,0,14,6,'#ecc08dc4');line('M51 -8l3 13M56 -10l2 11','#73321860',1.5);
        if(i===2 && sign===-1)line('M27 -11l-2 23',grad(0,-13,0,14,'#9f622e','#ffda7a','#7b3717'),11);
        wash(-43,11,45,23,'#cb8554dd',-.43);
        p.restore();
      }
      wash(-70,55,56,69,'#cf8552da');
      wash(-85,63,31,56,'#eda768b1',.58);
      p.restore();
    }
    hand(-285,874,1);hand(231,829,-1);
    // 把布纹与破碎的短笔触固定在画布上，移动镜头时纹理随画走。
    const data=p.getImageData(0,0,painting.width,painting.height);
    const a=data.data, src=a.slice(), stride=painting.width;
    for(let y=2;y<painting.height-2;y++) {
      for(let x=2;x<stride-2;x++) {
        const pos=4*(y*stride+x);
        const n=pos+4*(Math.round((R()-.5)*2.6)*stride+Math.round((R()-.5)*3.9));
        const pigment=(R()-.5)*13+((x%3)+(y%3)-2)*1.5;
        for(let c=0;c<3;c++) a[pos+c]=.48*src[pos+c]+.52*src[n+c]+pigment;
      }
    }
    p.putImageData(data,0,0);
    // 在同一套笔触上提取炭笔线和赭石底色，避免各阶段轮廓跳动。
    function layer(sketch) {
      const canvas=mk(painting.width,painting.height), ctx=canvas.getContext('2d');
      const pix=ctx.createImageData(canvas.width,canvas.height), out=pix.data;
      const luma=i=>.3*src[i]+.58*src[i+1]+.12*src[i+2];
      for(let i=0;i<src.length;i+=4){
        const v=luma(i);
        const edge=Math.abs(v-luma(Math.min(src.length-4,i+4*stride+8)));
        const b=sketch?166+.23*v-Math.min(144,edge*2.4):v;
        const grain=(R()-.5)*12;
        out[i]=b*1.12+grain;out[i+1]=b*.96+grain;out[i+2]=b*.76+grain;out[i+3]=255;
      }
      ctx.putImageData(pix,0,0);
      return canvas;
    }
    const varnish=mk(width,height), v=varnish.getContext('2d');
    v.fillStyle='#da8c1321';v.fillRect(0,0,width,height);
    v.strokeStyle='#4827093d';v.lineWidth=.78;
    for(let j=0;j<2800;j++){
      let x=R()*width,y=R()*height;
      const a=TAU*R();
      v.beginPath();v.moveTo(x,y);
      for(let i=0;i<9;i++){
        x+=7*Math.sin(a)+9*R()-4.5;y+=7*Math.cos(a)+8*R()-4;v.lineTo(x,y);
      }
      v.stroke();
    }
    return {width,height,painting,sketch:layer(true),grisaille:layer(false),varnish};
  },
  draw(g,t,s) {
    const full=LAND?.91:1.4;
    const [x,y,z]=keyAt([[0,[0,552,full]],[1.03,[-8,542,full*1.044]],
      [1.83,[-33,355,LAND?1.81:2.37]],[3.36,[-51,374,LAND?2.44:3.25]],
      [4.28,[-62,846,LAND?1.89:1.953]],[5.55,[25,850,LAND?2.02:2.002]],
      [6.47,[0,574,full]],[8,[0,555,full*1.037]]],t);
    g.fillStyle="#24180f";g.fillRect(0,0,W,H);
    g.save();g.translate(W/2,H/2);g.scale(z,z);g.translate(-s.width/2-x,-150-y);
    for(const [img,alpha] of [[s.sketch,1],[s.grisaille,smooth(.59,1.94,t)],[s.painting,smooth(2.15,4,t)],[s.varnish,smooth(5.35,6.73,t)]]) {
      if(alpha){g.globalAlpha=alpha;g.drawImage(img,0,0,s.width,s.height);}
    }
    g.restore();vignette(g,.49,.3,'34,16,8');
  }
});
