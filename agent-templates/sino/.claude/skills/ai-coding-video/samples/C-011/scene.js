// C-011 沙画：月夜松林的沙粒沿山脊聚成跃鹿，鹿角散成鸟翼，飞鸟掠过浪尖化作鲸尾，再卷回弯月。
// 由 opus40 的同名场景改写。
scene({
  id: 'C-011', name: '沙画', dur: 7, still: 2.03,
  fonts: [],
  init() {
    const R = mulberry32(631), cx=W/2, cy=H/2;
    const screen=mk(W,H), bg=screen.getContext('2d');
    const light=bg.createRadialGradient(cx,cy-62,30,cx,cy,1190);
    ['#fff0c5','#facb80','#98521a'].forEach((c,i)=>light.addColorStop(i/2,c));
    bg.fillStyle=light; bg.fillRect(0,0,W,H);
    for(let j=0;j<85000;j++){
      bg.fillStyle=j%3?'#78390b1b':'#fff6de50';
      bg.fillRect(R()*W,R()*H,1+R()*1.9,1+R()*1.9);
    }
    const shape = (g,k) => {
      g.translate(cx,cy);
      if(!LAND) g.scale(.94,1.1);
      const fill=d=>g.fill(new Path2D(d)), line=(d,w)=>{
        g.lineCap=g.lineJoin='round'; g.lineWidth=w; g.stroke(new Path2D(d));
      };
      const disk=(x,y,r)=>{g.beginPath();g.arc(x,y,r,0,TAU);g.fill()};
      const pine=(x,y,h)=>{
        g.save();g.translate(x,y);g.scale(h/320,h/320);
        fill('M-8 0L-4 -120H4L8 0Z');
        for(let i=0;i<6;i++){
          const bottom=-270+i*46, w=23+i*12;
          fill('M0 '+(bottom-67)+' Q'+w*.35+' '+(bottom-34)+' '+w+' '+bottom+' L0 '+(bottom-12)+' L'+(-w)+' '+bottom+'Q'+(-w*.35)+' '+(bottom-34)+' 0 '+(bottom-67));
        }
        g.restore();
      };
      if(k===0){
        disk(170,-157,158); g.globalCompositeOperation='destination-out';
        disk(234,-211,148); g.globalCompositeOperation='source-over';
        for(let i=0;i<24;i++) disk(-420+R()*840,-430+R()*295,3+R()*5);
        [[-401,150,314],[-281,138,489],[-153,135,265],[332,212,220],[411,198,286],[-546,193,325],[553,174,277]].forEach(a=>pine(...a));
        fill('M-900 275Q-293 -12 43 157T970 107 Q480 331 25 213Q-320 70 -900 275');
        for(let i=0;i<7;i++)line('M'+(60+i*19)+' '+(273+16*i)+'h'+(201-i*23),7);
      }else if(k===1){
        // 前蹄探出，后腿向后展开。角枝和山脊在空中留出负形。
        fill('M-181 -16Q-175 -88 -15 -64 Q84 -54 118 -139 L148 -199L137 -252 Q174 -245 183 -220L235 -212L288 -176Q288 -153 263 -150L206 -155Q179 -124 174 -45 Q154 24 87 34 Q-6 -2 -99 39 Q-182 80 -181 -16 M-173 -3 Q-241 -45 -228 -89 Q-175 -75 -155 -46');
        fill('M-84 1 L-168 91 L-258 85 L-365 139 L-374 127 L-265 58 L-192 55 L-150 -37 M-155 14 L-228 40 L-298 4 L-393 34 L-401 18 L-298 -24 L-227 1 L-170 -39 M67 -6 L204 0 L310 87 L292 92 L195 29 L123 38 M95 25 L176 81 L204 181 L185 182 L144 105 L49 21');
        line('M166 -213Q104 -226 62 -284L14 -351 M95 -246 Q51 -244 -17 -275 M61 -285 Q66 -333 47 -380 M126 -229Q94 -301 101 -345 M178 -209Q147 -276 161 -380 M151 -289L125 -347 M160 -322L205 -374',12);
        g.globalCompositeOperation='destination-out';disk(214,-190,7);
        for(let i=0;i<9;i++) disk(-130+i*17,-32+10*Math.cos(i*2),5);
        g.globalCompositeOperation='source-over';
        fill('M-970 226 Q-606 142 -234 257 Q-94 298 90 280 Q-427 310 -970 226 M16 334 Q347 249 561 155 L1030 197 Q687 177 586 221Z');
      }else if(k===2){
        fill('M-135 -25 Q-221 -215 -465 -297Q-339 -341 -182 -264 Q-72 -224 11 -64 Q137 -304 423 -326 Q311 -248 227 -147 L300 -179 Q285 -144 90 -35 Q193 -137 241 -85 L314 -58 L240 -43 Q172 18 -47 46 L-332 140 L-267 62 L-363 29 L-129 3 L-322 -133 L-251 -120 L-391 -235Z');
        g.globalCompositeOperation='destination-out';disk(216,-76,7);g.globalCompositeOperation='source-over';
      }else{
        fill('M-51 188 C-4 20 -97 -20 -263 -61 Q-402 -110 -422 -313 Q-355 -241 -261 -240 Q-58 -234 4 -134 Q104 -233 214 -214 Q350 -206 414 -298 Q389 -70 238 -63 C134 -57 24 46 60 182Z');
        g.globalCompositeOperation='destination-out';
        line('M-318 -185Q-93 -160 -20 -53 M35 -58Q120 -152 300 -160',8);
        g.globalCompositeOperation='source-over';
        for(let side of [-1,1])for(let i=0;i<32;i++){
          const a=R();
          disk(side*(56+a*397),155-440*a*(1-a)+R()*70-89*a,3+R()*9);
        }
      }
      if(k>=2)for(let i=0;i<4;i++){
        const y=196+i*49;
        line('M-1100 '+y+'q126 -74 252 0'+ 't252 0'.repeat(8),26-i*5);
      }
    };
    const frames=[0,1,2,3].map(k=>{
      const pts=samplePoints(g=>shape(g,k),4.3,33+k);
      // 在分区中分配粒子，转场时有成束的沙流。
      return pts.sort((a,b)=>Math.floor(a[0]/60)-Math.floor(b[0]/60)||a[1]-b[1]);
    });
    const n=Math.max(...frames.map(a=>a.length));
    const grains=Array.from({length:n},(_,i)=>{
      const u=R(),v=R();
      return {u,v,poses:frames.map(a=>a[Math.floor((i+u)*a.length/n)])};
    });
    return {screen,grains};
  },
  draw(ctx,t,s){
    ctx.drawImage(s.screen,0,0);
    // 每个手拨姿态曝光两帧，减少相邻画面间的沙面闪烁。
    t = Math.floor(t*15 + 1e-6)/15;
    const j=Math.min(3,Math.floor(t/1.75)), phase=t-1.75*j;
    const p=Math.sin(Math.PI*clamp(phase/1.53)), q=smooth(0,1.55,phase);
    const move=(k,x,y)=>{
      if(k===1&&y<H/2+210)return [x-104+209*q,y+75-123*p];
      if(k===2&&y<H/2+152){
        const tip=clamp((Math.abs(x-W/2)-80)/282)*clamp((H/2-y-42)/100);
        return [x-87+174*q,y+tip*(1-Math.cos(phase*5.6))*119-55*p];
      }
      if(k===3&&y<H/2+150)return [x-70*p,y+112-205*p];
      if(k>=2)return [x+42*Math.sin(phase*4+y*.022),y+13*Math.sin(x*.013+phase*5)];
      return [x,y];
    };
    // 在镜头交接处保持两端的姿态。按行摆动沙流，下一镜先从左侧成形。
    const uTime=phase; ctx.fillStyle='rgba(55,24,6,.70)';
    for(const {u,v,poses} of s.grains){
      const [ax,ay]=move(j,...poses[j]), [bx,by]=poses[(j+1)%4];
      const k=smooth(.86+.29*bx/W+.11*u,1.46+.2*bx/W+.08*u,uTime);
      const arc=4*k*(1-k), wave=Math.sin(ay*.015+j);
      let ex=bx,ey=by;
      if(j===0&&by<H/2+210){ex-=104;ey+=75}
      if(j===1){if(by<H/2+152)ex-=87;else{ex+=42*Math.sin(by*.022);ey+=13*Math.sin(bx*.013)}}
      if(j===2){if(by<H/2+150)ey+=112;else{ex+=42*Math.sin(by*.022);ey+=13*Math.sin(bx*.013)}}
      const x=lerp(ax,ex,k)+arc*(165*wave+145*(v-.5));
      const y=lerp(ay,ey,k)+arc*(270*(u-.6)-92*Math.sin(bx*.01));
      ctx.fillRect(x,y,3.8,3.8);
    }
    ctx.fillStyle='#5a361765';
    for(let i=0;i<460;i++)ctx.fillRect((hash1(i)*W+t*21)%W,(hash1(i+909)*H+t*44)%H,2,2);
  }
});
