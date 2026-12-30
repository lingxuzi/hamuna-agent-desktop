// C-013 皮影戏：油灯下的花旦追蝶，肩肘、指尖、扇骨与裙摆分层转动。镂空纹样透过幕光，镜头从全台切到侧脸、扇面再回到亮相。
scene({
  id:'C-013',name:'皮影戏',dur:8,still:7.54,
  init(){return {cloth:makePaper('#ffd58a',{seed:13,grain:21,blot:14,fiber:1})};},
  draw(g,t,{cloth}){
    const u=SHORT/1080,w=W/u,h=H/u,ink='#33150e',ruby='#992719',jade='#1b5647',gold='#c87524',lit='#ffe49e';
    g.drawImage(cloth,0,0,W,H);g.save();g.scale(u,u);
    const lamp=g.createRadialGradient(w/2,h*.49,46,w/2,h*.49,h*.72);
    lamp.addColorStop(0,'#fffad5ab');lamp.addColorStop(.53,'#eb8e2720');lamp.addColorStop(1,'#3a0e09dd');
    g.fillStyle=lamp;g.fillRect(0,0,w,h);
    function fill(d,c,k=ink,n=5){
      const p=new Path2D(d);if(c){g.fillStyle=c;g.fill(p);}if(k){g.strokeStyle=k;g.lineWidth=n;g.stroke(p);}
    }
    function oval(x,y,a,b,c,k=ink,n=4){
      g.beginPath();g.ellipse(x,y,a,b,0,0,TAU);g.fillStyle=c;g.fill();if(k){g.strokeStyle=k;g.lineWidth=n;g.stroke();}
    }
    function at(x,y,a,fn){g.save();g.translate(x,y);g.rotate(a);fn();g.restore();}
    function rosette(x,y,r,col){
      at(x,y,0,()=>{
        for(let j=0;j<7;j++){g.rotate(TAU/7);oval(0,r*.61,r*.19,r*.37,col,null);}
        oval(0,0,r*.21,r*.21,gold,null);
      });
    }
    // 木框与窗棂、梅枝留在舞台前景。
    g.fillStyle=ink;
    for(const s of [-1,1]){
      at(s>0?0:w,0,0,()=>{
        g.scale(s,1);g.fillRect(0,0,30,h);g.fillRect(85,0,6,h);
        for(let j=0;j<30;j++)fill('M30 '+(j*82)+'l53 -42 l-53 -40 M30 '+(j*82-40)+'h54',null,ink,6);
        fill('M63 20 Q152 244 324 217 Q209 229 114 133 L210 323 Q104 257 62 162Z',ink);
        for(let j=0;j<9;j++)rosette(126+j*24,171+Math.sin(j*.5)*79,18+j%3*8,ruby);
      });
    }
    g.fillRect(0,0,w,35);g.fillRect(0,h-38,w,42);
    for(let j=0;j<w;j+=55)fill('M'+j+' 37l28 30 27 -30M'+j+' '+(h-38)+'l28 -30 27 30',null,ink,6);
    const [cx,cy,k]=keyAt([[0,[-90,0,.89]],[1.5,[0,-18,.99]],[1.91,[38,-219,1.78]],[3.04,[51,-226,1.83]],
      [3.48,[198,-116,1.59]],[4.55,[196,-155,1.51]],[5,[45,78,1.04]],[5.79,[-17,4,.96]],[6.42,[69,-39,1.09]],[7.89,[85,-41,.985]]],t);
    const walk=smooth(0,1.66,t),turn=smooth(4.47,5.49,t),step=Math.sin(12*t)*(1-walk);
    const arm=keyAt([[0,.77],[1.21,.33],[2.49,-.14],[3.26,-.46],[4.3,-.54],[5.05,.41],[5.78,.16],[6.41,-.29],[7.94,-.19]],t);
    const fanOpen=keyAt([[0,.035],[3.21,.035],[3.75,1],[4.38,1],[4.93,.06],[5.78,.06],[6.39,1],[8,.91]],t);
    g.translate(w/2,h*(LAND?.5:.53));
    const scale=LAND?k*.94:Math.min(1.67,k*1.22);
    g.scale(scale,scale);g.translate(LAND?-cx:-Math.min(75,cx),-cy);
    g.lineJoin='round';g.lineCap='round';
    const x=-189+150*walk+36*Math.sin(turn*Math.PI),y=10-14*Math.abs(step)+7*Math.cos(t*4);
    at(x,y,0,()=>{
      g.globalAlpha=.85;
      fill('M-49 -270L-198 1160',null,ink,5);
      g.globalAlpha=1;
      for(const s of [-1,1]){
        at(s*45,178,s*(step*.43+.17),()=>{
          fill('M-24 -9H26L17 197L-21 202Z',jade);
          fill('M-24 186L16 186Q55 218 87 175Q106 215 49 222H-20Z',ink);
          fill('M-17 201H27',null,gold,5);
        });
      }
      function sleeve(a,b,back){
        at(back?-43:31,-104,a,()=>{
          fill('M-19 -31Q32 -52 118 -26L118 35L-13 47Z',back?ruby:jade);
          rosette(50,0,30,lit);
          at(111,0,b,()=>{
            fill('M-5 -31L124 -24L120 27Q46 58 -25 135Q-22 59 -28 7Z',back?jade:ruby);
            fill('M94 -27L94 34L116 28L116 -28Z',gold);
            for(let i=0;i<3;i++)rosette(12+28*i,53-i*19,17,lit);
            oval(0,0,12,12,gold);
            fill('M120 -13 Q139 -23 146 -2 L175 -8 L177 4 L144 17 L119 15Z',lit);
            const total=a+b;
            at(149,0,-total,()=>{
              fill('M0 5L'+(back?-247:174)+' 1130',null,'#351910b5',4);
              if(back)return;
              at(0,0,.06+.20*Math.cos(t*4),()=>{
                for(let j=0;j<12;j++){
                  const spread=fanOpen*2.15/12;
                  at(0,0,(j-5.5)*spread,()=>{
                    fill('M-5 -49L-19 -141Q0 -155 19 -141L5 -49Z',j%2?ruby:gold,ink,2);
                    fill('M0 0V-140',null,ink,3);oval(0,-117,6,12,lit,null);
                  });
                }
                oval(0,0,11,11,gold);
              });
            });
          });
        });
      }
      sleeve(2.32+.23*Math.sin(t*3),-.8,true);
      at(0,38,.058*Math.sin(4*t)+.18*Math.sin(turn*TAU),()=>{
        fill('M-82 -54L66 -53Q104 131 175 278Q43 337 -182 278Q-88 116 -82 -54Z',ruby);
        fill('M-157 219Q0 280 153 222L176 278Q0 328 -181 278Z',jade);
        for(let i=-3;i<=3;i++)at(0,-75,-.132*i,()=>{
          fill('M0 63L0 307',null,gold,4);
          for(let j=0;j<5;j++)oval(0,97+43*j,5+j,14,lit,null);
          rosette(0,335,18,lit);
        });
      });
      fill('M-42 -169Q-103 -137 -93 -79L-77 18Q0 44 79 9L69 -124L23 -163Z',jade);
      fill('M-78 -132L47 25H72L-51 -157Z',gold);rosette(-40,-48,36,lit);
      fill('M-90 3Q12 26 86 1L86 36Q-26 60 -90 38Z',ruby);oval(0,25,22,20,gold);
      at(-17,-152,.13*Math.sin(3*t)+.27*arm,()=>{
        fill('M-36 17L-31 -76H22L24 13Z',gold);
        fill('M-67 -111Q-71 -218 42 -194Q91 -184 91 -131L116 -100L95 -92L99 -78L92 -69Q91 -30 68 -33L9 -48L-28 -89Z',lit);
        fill('M-76 -74Q-104 -212 6 -217L103 -171L47 -146L19 -104L-14 -123L-8 -32Z',ink);
        fill('M31 -122Q64 -147 80 -121Q57 -128 35 -116Z',ink);
        fill('M34 -112Q72 -98 84 -111Q61 -83 34 -112Z',ink);
        oval(66,-104,3,3,lit,null);
        fill('M67 -73Q84 -77 99 -76L87 -69Z',ruby,ruby,2);
        oval(43,-83,17,9,'#ba342088',null);
        for(let i=0;i<3;i++)oval(-15,-86+20*i,7,8,ruby);
        oval(-15,-21,10,22,gold);
        fill('M-89 -146Q-109 -225 -56 -241L-24 -211L-14 -274L20 -237L59 -278L76 -209L122 -197L109 -156Q5 -189 -89 -146Z',ruby);
        for(let j=0;j<5;j++)rosette(j*38-62,-185-21*Math.sin(.81*j),22,lit);
        for(let j=0;j<3;j++){
          const z=-107-j*28;
          fill('M-75 -191Q'+z+' -197 '+z+' -45',null,ink,5);
          oval(z,-43,10,14,gold);oval(z,-2,7,30,ruby,ink,3);
        }
      });
      sleeve(arm+.2,arm-.39,false);
    });
    const [bx,by]=keyAt([[0,[271,-273]],[1.45,[125,-190]],[2.17,[211,-343]],[3.8,[298,-264]],[4.8,[228,-412]],[5.73,[-190,-279]],[6.84,[327,-356]],[8,[367,-310]]],t);
    at(bx,by+24*Math.sin(t*6),.56*Math.cos(t*4),()=>{
      for(const d of [-1,1]){
        g.save();g.scale(d*(.4+.6*Math.abs(Math.sin(t*13))),1);
        oval(27,-15,25,34,ruby);rosette(29,-19,15,lit);oval(20,22,15,21,jade);g.restore();
      }
      oval(0,0,6,25,ink);
    });
    g.restore();vignette(g,.42,.54,'53,19,5');
  }
});
