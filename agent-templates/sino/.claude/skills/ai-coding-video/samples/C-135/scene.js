// C-135 巴洛克明暗对照：从引燃的灯芯切到读信人的眼眸，再看信纸、手指与铜壶上的反光，镜头拉开时烛光仍在呼吸。
scene({
  id:'C-135', name:'巴洛克明暗对照', dur:7.5, still:6.54,
  init() {
    const width=2360, height=1500, k=1.25, R=mulberry32(135);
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

    p.fillStyle=rad(-327,542,1030,'#914620','#45200f','#100b08','#070507');
    p.fillRect(-1180,-150,2360,1500);
    for(let j=0;j<33;j++) {
      const x=R()*2430-1220;
      wash(x,192,90+R()*65,805,'#13080858',-.22);
    }
    p.fillStyle=grad(0,971,0,1310,'#663313','#311409','#110808');
    p.fillRect(-1180,971,2360,390);
    for(let j=0;j<2100;j++) {
      p.fillStyle=j%2?'#190c0944':'#e4843421'; p.fillRect(R()*2320-1160,973+R()*347,7+R()*183,R()*3);
    }
    wash(-315,1028,575,124,'#fd932d8c');
    // 暗红斗篷。光源在左下方，背光的右肩融入背景。
    const robe='M-280 987Q-303 562 -119 524Q14 491 80 424L255 367Q426 427 505 596L636 996Z';
    path(robe,rad(-236,722,756,'#dc5017','#761907','#300e08','#130a09'));
    clip(robe);
    for(let i=0;i<21;i++){
      const x=R()*729-263;
      wash(x,776,54+R()*34,236+161*R(),'#110807a8',.47-x*.0024);
    }
    p.restore();
    path('M-135 547L137 790L390 465Q320 407 267 389L48 435Z',grad(-91,501,289,527,'#94623b','#332115','#100a07'));
    path('M-34 484L15 593L88 695L192 557L271 388L202 383Z',grad(-44,534,222,554,'#d2944a','#786036','#231308'));
    for(let j=0;j<24;j++)line('M'+(18+R()*164)+' 519l-37 74','#170b0770',2+R()*6);
    // 低头的老者。凸起的眉弓、下眼睑与鼻翼分别接住烛光。
    p.save();p.translate(114,316);p.rotate(-.265);
    const head='M-157 -5 Q-181 -156 -78 -182C32 -211 159 -163 158 -47 Q170 44 118 126 L41 199L-93 173 Q-161 125 -157 -5';
    path(head,rad(-133,55,290,'#ffce7e','#ea9149','#89401b','#2c130a','#140c08'));
    clip(head);
    wash(-74,-85,144,115,'#ffa448bb');wash(-118,-66,56,82,'#ffc570aa');
    wash(-47,65,104,53,'#ffb963bc',-.45);
    wash(95,38,139,228,'#160907f0');
    wash(43,-97,141,90,'#190c09aa',.53);
    path('M94 -151Q41 -37 14 -25L40 -10L-15 29L6 44L-21 59Q-4 82 -15 123L42 180L181 77L189 -58Z','#180b0875');
    p.restore();
    for(let i=0;i<5;i++) {
      const y=-114+i*15;
      const d='M-141 '+(y+4)+'q30 -14 54 -7t79 -2';
      line(d,'#4f1e1089',1.4+R()*2.4);p.save();p.translate(-4,3);line(d,'#ffe0a458',1.5);p.restore();
    }
    function hair(x,y,dx,dy,bend,c,w=1) {
      p.strokeStyle=c;p.lineWidth=w;
      p.beginPath();p.moveTo(x,y);
      p.bezierCurveTo(x+bend,y+dy*.47,x+dx-bend*.68,y+dy*.72,x+dx,y+dy);
      p.stroke();
    }
    // 稀疏白发：发根在暗处，几束鬓发在侧面受光。
    for(let i=0;i<500;i++) {
      const a=R()*2.4-1.87;
      const x=150*Math.cos(a),y=179*Math.sin(a);
      hair(x,y,36+R()*21,33+R()*72,42,i%6?'#433225ab':'#d8ac6c8e',R()*2.9);
    }
    oval(105,36,27,56,grad(74,0,138,0,'#311608','#a25025','#1d0b06'),.22);
    line('M97 57Q96 -9 119 5Q132 24 104 53','#27130c',6);
    for(let i=0;i<79;i++)hair(-151-R()*11,-79+R()*39,-8,91+R()*44,-22,i%5?'#81502694':'#ffd296c9',1.6);
    function eye(x,y,size) {
      p.save();p.translate(x,y);p.scale(size,size);
      wash(-1,1,61,43,'#240e07ed');
      wash(-6,22,49,13,'#ffb462d8',.07);
      path('M-32 4Q-4 -7 32 6Q-3 21 -32 4',grad(0,2,0,14,'#241109','#c48b50'));
      oval(-11,7,9,7,'#1b100a');oval(-14,9,2,1.4,'#ffeec0');
      line('M-34 4Q-5 -9 32 6','#210d08',4.2);
      line('M-31 9Q-13 30 32 11','#582213',2.3);
      line('M-32 18Q-1 38 33 22','#69281496',2.1);
      line('M-33 -12Q1 -32 37 -15','#473324',12);
      for(let i=0;i<53;i++) {
        const f=R()*68;
        hair(f-41,-9-14*Math.sin(f/25)+R()*9,18+R()*14,-3+R()*5,9,i%3?'#f9c77a93':'#724e2dcd',R()*2.5);
      }
      p.restore();
    }
    eye(-119,-4,.87);eye(-6,0,1.19);
    path('M-75 -23Q-83 13 -121 69Q-125 78 -91 81L-49 74Q-68 34 -61 -7Z',
      grad(-104,27,-52,48,'#ffe9a3','#e69348','#692a14','#40190c'));
    path('M-120 71Q-107 93 -70 78Q-61 76 -49 65L-55 84L-101 97Z','#682a15');
    wash(-109,72,24,13,'#ffde8b');wash(-54,72,14,11,'#ffb059');
    oval(-77,81,13,4,'#34150c',-.3);
    line('M-50 79Q-30 82 -12 128','#60261099',3.5);
    // 胡须分束画短笔，保留嘴角和被信纸反照的下颚。
    const beard='M-151 65Q-136 136 -85 118Q19 107 79 45 Q108 176 17 232L-107 275Q-171 219 -151 65';
    path(beard,grad(-135,153,80,155,'#b48a55','#806241','#2a1e16','#140d09'));
    for(let i=0;i<1050;i++) {
      const x=R()*239-151;
      const y=104+R()*52-Math.max(0,x+26)*.6;
      const dx=-39-x*.13+R()*21,dy=53+R()*(119-Math.abs(x+71)*.46);
      const light=x<-18?(i%4?'#f5cf883f':'#ffeab594'):'#b28e592e';
      hair(x,y,dx,dy,32*R()-12,i%3?light:'#1b110c7d',.6+R()*2.3);
    }
    path('M-135 132Q-71 115 -21 133Q-82 156 -135 132','#462015');
    line('M-122 135Q-80 151 -48 136','#cf8750',5);
    for(let j=0;j<220;j++) {
      const x=-80+R()*49-24,dir=x>-78?1:-1;
      hair(x,92+R()*17,dir*(43+R()*18),24+R()*38,32*dir,j%4?'#f4c47d7a':'#482e19c8',1+R()*2);
    }
    p.restore();
    // 双折信纸，折痕两侧的反光方向不同。
    p.save();p.translate(-54,769);p.rotate(-.148);
    path('M-160 -145L179 -145L168 159L-180 152Z',grad(-175,0,180,0,'#ffe5a1','#ddad64','#a36930'));
    path('M-170 0H174L168 159L-180 152Z',grad(0,0,0,153,'#ac773c','#d7a558','#663817'));
    line('M-169 0L171 0','#ffe8a5a4',3);
    for(let i=0;i<12;i++) {
      if(i===5 || i===9)continue;
      const y=-114+i*21;
      for(let x=-130; x<(i===11?-49:123);) {
        const w=15+R()*35;
        for(let a=0;a<w;a+=3.5)hair(x+a,y+R()*4,6,-1-R()*11,-4,'#672f1477',2.5);
        line('M'+x+' '+(y+2)+'l'+w+' -3','#703817ad',1.6);
        x+=w+R()*11+4;
      }
    }
    oval(111,104,38,34,rad(97,86,49,'#ed6b2f','#8c2210','#360a06'));
    p.strokeStyle='#fcac5087';p.lineWidth=3;p.beginPath();p.arc(110,103,25,0,TAU);p.stroke();
    line('M92 105Q121 104 128 82L113 117L105 91','#ffad5b99',3);p.restore();
    // 袖口和执信的手，各指有不同的弯曲和长度。
    for(const side of [-1,1]) {
      p.save();p.translate(side===1?180:-195,side===1?779:866);
      p.scale(side,side===-1?.57:1);p.rotate(side===1?-.13:.12);
      path('M55 29Q151 -24 204 46L203 191Q101 210 36 117Z',grad(45,46,160,101,'#d68542','#581609','#220c08'));
      path('M99 63Q65 11 23 -5Q-27 13 -63 88Q22 134 69 136Z',grad(-46,0,77,104,'#ffe3a2','#cb7030','#702509','#311307'));
      for(let j=3;j>=0;j--) {
        p.save();p.translate(-7*j,23*j);p.rotate(.06*j);
        path('M50 17Q22 -13 2 -14Q-45 -12 -81 12Q-92 30 -69 29L-17 17Q11 10 34 35Z',
          grad(-12,-12,-6,26,'#ffdf96','#dc8741','#783115','#391409'));
        oval(-71,17,11,5,'#e49655',-.48);line('M-21 -4l3 12M-17 -5l4 8','#6726098e',1.5);
        wash(33,18,29,19,'#b75725c3',.64);p.restore();
      }
      wash(40,55,44,74,'#98411abd',-.14);
      p.restore();
    }
    // 铜壶：内暗外亮的把手与一道白热的反射。
    p.save();
    if(!LAND){p.translate(50,0);p.scale(.618,1);}
    const bronze=grad(287,0,507,0,'#251209','#a24c16','#fcd573','#733011','#311308','#180c06','#733918','#160a05');
    line('M441 704C591 599 539 861 481 863','#56270e',22);
    line('M444 697C588 598 539 861 483 863','#d6924073',4);
    path('M319 654Q359 677 349 769Q259 825 316 944L318 980H470L466 935Q543 823 439 765V681L470 648Z',bronze);
    oval(393,652,78,19,'#a05f29');oval(395,652,68,15,'#1c0a05');
    for(const y of [674,759,771,922,962,977]){
      const w=y<810?52:81;
      p.strokeStyle=bronze;p.lineWidth=9;p.beginPath();p.ellipse(391,y,w,7,0,0,TAU);p.stroke();
    }
    wash(333,840,38,56,'#ffad38b9');
    oval(328,832,5,24,'#fff4a5',.38);
    p.restore();
    // 烛台、流蜡、灯芯。
    p.save();
    if(!LAND){p.translate(-41,0);p.scale(.71,1);}
    const brass=grad(-403,0,-252,0,'#2b0f06','#b47533','#ffda79','#6e310d','#1c0e07');
    oval(-327,1032,132,23,grad(-459,0,-192,0,'#140906','#995424','#de963c','#311107','#110b08'));oval(-327,1016,92,24,brass);
    path('M-412 828H-242Q-320 873 -303 996L-257 1013H-401Q-330 983 -355 879Z',brass);
    for(let y of [830,849,952,987])oval(-327,y,y===830?99:49,16,brass);
    p.fillStyle=grad(-364,725,-288,725,'#ad6023','#f9bb5d','#ffdf95','#a0541a');p.fillRect(-364,608,75,218);
    oval(-326,608,38,11,'#ffe4a1');
    for(let i=0;i<7;i++){
      const h=7+R()*31;oval(-357+R()*60,605+h,3+R()*5,h,'#ffe0a390');
    }
    line('M-327 606l-5 -36','#261307',6);
    p.restore();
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

    const dust=Array.from({length:112},()=>[R()*1024-748,R()*938,1+R()*2,R()*TAU]);
    return {painting,width,height,dust};
  },
  draw(g,t,s) {
    const full=LAND?.92:1.305;
    const [x,y,z]=keyAt([[0,[-285,610,LAND?2.6:2.1]],[.86,[-295,575,LAND?2.7:2.24]],
      [1.55,[41,360,LAND?1.84:2.02]],[2.89,[13,391,LAND?2.42:2.69]],
      [3.59,[-68,762,LAND?1.78:1.91]],[4.39,[-16,807,LAND?1.87:1.99]],
      [4.96,[199,803,LAND?1.94:2.07]],[5.46,[185,782,LAND?1.91:2.04]],
      [6.2,[0,595,full]],[7.5,[0,586,full*1.024]]],t);
    const flicker=.52*Math.sin(10*t)+.28*Math.sin(21.7*t)+.2*Math.cos(37*t);
    const light=(.19+.81*smooth(.04,.58,t))*(.91+.083*flicker);
    g.fillStyle='#0a0505';g.fillRect(0,0,W,H);
    g.save();g.translate(W/2,H/2);g.scale(z,z);g.translate(-x,-y);
    g.globalAlpha=light;g.drawImage(s.painting,-s.width/2,-150,s.width,s.height);
    g.globalAlpha=1;
    const glow=(x,y,r,c)=>{
      const f=g.createRadialGradient(x,y,0,x,y,r);
      f.addColorStop(0,c);f.addColorStop(1,'#bf411000');
      g.fillStyle=f;g.fillRect(x-r,y-r,2*r,2*r);
    };
    g.globalCompositeOperation='screen';
    g.globalAlpha=light;
    glow(LAND?-327:-275,552,484+51*flicker,'#ff780e6b');
    glow(LAND?-327:-275,553,128+28*flicker,'#ffae2eb1');
    glow(LAND?330:275,830,52+27*flicker,'#ffe06a78');
    for(const [x0,y0,r,a] of s.dust) {
      const x=x0+10*Math.sin(t+a)+t*6,y=y0+15*Math.cos(.88*t+a)-t*15;
      g.globalAlpha=light*(.55+.4*Math.sin(t*2+a))*Math.max(0,1-Math.hypot(x+274,y-506)/622);
      g.fillStyle='#ffe3a3';g.beginPath();g.arc(x,y,r,0,TAU);g.fill();
    }
    g.translate(LAND?-331:-276,585);g.scale(1,light);g.rotate(.117*flicker);
    g.globalAlpha=1;g.fillStyle='#ff9e27';
    g.fill(new Path2D('M0 2Q-37 -17 -9 -67L4 -108C1 -76 54 -9 0 2'));
    g.fillStyle='#fffbd4';g.fill(new Path2D('M0 0Q-27 -18 -3 -81C-3 -42 31 -17 0 0'));
    g.restore();vignette(g,.47,.27,'14,6,4');
  }
});
