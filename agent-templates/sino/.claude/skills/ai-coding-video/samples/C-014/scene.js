// C-014 浮世绘：贝塞尔浪脊随涌浪前倾，分枝白浪沿切线翻卷，远山、渔舟和近浪按景深错速横移，叠以纸纹和套色边。
scene({
  id:'C-014', name:'浮世绘', dur:5, still:2.28,
  fonts:["900 64px 'Noto Serif SC'"], text:'海上浪起東浦',
  init() {
    return {paper:makePaper('#FBF3E3',{seed:14,w:W*.7|0,h:H*.7|0,grain:34,blot:16,fiber:.68})};
  },
  draw(g,t,{paper}) {
    const u=SHORT/900, w=W/u, h=H/u, sea=LAND?534:900;
    const ink='#142e4b', blue='#124773', jade='#427fa0', pale='#8bb4bd', foam='#fff4d6';
    const R=mulberry32(14), pan=smooth(0,5,t)-.5;
    const form=(path,fill,stroke=ink,width=2)=>{
      const p=new Path2D(path);
      if(fill){g.fillStyle=fill;g.fill(p);}
      if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(p);}
    };
    const line=(d,c,l)=>form(d,null,c,l);
    const wash=(y0,y1,colors)=>{
      const c=g.createLinearGradient(0,y0,0,y1);
      colors.forEach((v,k)=>c.addColorStop(k/(colors.length-1),v));return c;
    };
    g.save();g.scale(u,u);g.lineCap='round';g.lineJoin='round';
    g.fillStyle=wash(0,sea,['#285779','#80a7b7','#e7d5b8','#f6cf9f','#ffd0a1']);
    g.fillRect(0,0,w,h);
    const sx=w*(LAND?.73:.67)-18*pan, sy=sea-(LAND?322:556);
    g.fillStyle='#d75437';g.beginPath();g.arc(sx,sy,LAND?98:112,0,TAU);g.fill();
    // 霞的两端向笔锋收尖，在日轮前平行穿过。
    for(let i=0;i<19;i++){
      const x=R()*w-340-pan*44,y=R()*sea*.72+sea*.15,b=90+R()*690;
      form('M'+x+' '+y+' q'+b*.35+' -13 '+b+' -2 q-'+b*.42+' 4 -'+b+' 2','#ffecc590',null);
    }
    const peakX=w*.738-22*pan, peakY=sea-(LAND?171:228);
    g.save();g.translate(peakX,peakY);
    g.scale(LAND?1:.78,(sea-peakY)/170);
    form('M-478 177 Q-201 150 -39 1 L-11 -3 L4 1 L30 -3 Q149 119 440 177Z','#547b92');
    form('M-161 88 L-39 1 L-11 -3 L4 1 L30 -3 Q78 46 161 89 L82 58 L102 81 L26 28 L47 75 L4 39 L-19 74 L-19 38 L-90 94 L-57 48Z',foam,null);
    for(let i=0;i<42;i++) {
      const a=(R()-.5)*2;
      line('M'+(a*30)+' 12 Q'+(a*80)+' 85 '+(a*265)+' 170',i%3?'#24486788':'#faf5db96',1+R()*2);
    }
    g.restore();
    for(let i=0;i<9;i++){
      const x=w*.57+R()*w*.23-62*pan, y=sy+R()*98-28;
      g.save();g.translate(x,y);g.rotate(R()*.4-.2);
      const a=5+5*Math.sin(t*3+i);
      line('M-14 -3 Q-5 -5 0 3 Q4 -'+a+' 14 -'+a,ink,2);g.restore();
    }
    g.fillStyle=wash(sea,h,[jade,'#155283','#122f54']);g.fillRect(0,sea,w,h-sea);
    for(let j=0;j<38;j++){
      const y=sea+j*7.5;
      for(let k=0;k<6;k++){
        const x=R()*w-130+20*Math.sin(t*1.7+j), b=60+R()*210;
        line('M'+x+' '+y+' q'+b/2+' -5 '+b+' 0',j%3?pale:blue,1.5);
      }
    }
    // 木刻卷浪。两条三次曲线之间插值，水筋和外轮廓共用同一组随时间变化的控制点。
    const surge=Math.sin(t*1.44-1.39);
    function breaker(x,y,scale,phase,flip) {
      g.save();g.translate(x,y);g.scale(scale*(flip?-1:1),scale);
      const rise=Math.sin(1.44*t-1.39+phase), roll=Math.sin(1.44*t-2.1+phase);
      const top=-280-74*rise, tx=455+69*roll, lip=top+129+69*roll;
      const A=[[-510,388],[24,371],[-8,top-20],[307,top],[tx-55,top+5],[tx+8,top+72],[tx,lip]];
      const B=[[590,490],[386,305],[126,top+174],[316,top+131],[tx-74,top+106],[tx-32,top+127],[tx,lip]];
      const ridge=k=>A.map(([a,b],i)=>[lerp(a,B[i][0],k),lerp(b,B[i][1],k)]);
      const curve=p=>'M'+p[0]+' C'+p[1]+' '+p[2]+' '+p[3]+' C'+p[4]+' '+p[5]+' '+p[6];
      const contour=curve(A)+' C'+B[5]+' '+B[4]+' '+B[3]+' C'+B[2]+' '+B[1]+' '+B[0]+'Z';
      form(contour,wash(top,345,[jade,blue,'#0c305b',blue]),ink,5);
      g.save();g.clip(new Path2D(contour));
      for(let j=1;j<40;j++){
        const k=j/41+.006*Math.sin(j+2*t);
        line(curve(ridge(k)),[ink,pale,foam,jade,ink,jade][j%6],j%9===1?13:j%4===0?6:1.6);
      }
      g.restore();
      const cubic=(p,q)=>{
        const b=1-q;
        return [0,1].map(j=>b*b*b*p[0][j]+3*b*b*q*p[1][j]+3*b*q*q*p[2][j]+q*q*q*p[3][j]);
      };
      // 白沫由向外分叉的小浪瓣组成，每瓣有独立的弧线、细尖和水滴。
      function plume(px,py,angle,size,depth) {
        g.save();g.translate(px,py);g.rotate(angle);g.scale(size,size);
        form('M-12 9 Q-20 -28 4 -48 Q26 -65 46 -47 Q26 -54 26 -40 Q25 -30 16 -25 Q4 -18 14 9Z',foam,ink,1.55);
        if(depth){
          plume(1,-26,-.52,.54,0);plume(18,-40,1.06,.47,0);
        }
        g.restore();
      }
      const foamLine=[];
      for (let i=0;i<=64;i++) {
        const q=.44+i*1.48/64;
        foamLine.push(cubic(q<1?A.slice(0,4):A.slice(3),q%1));
      }
      line('M'+foamLine.join(' L'),ink,31);
      line('M'+foamLine.join(' L'),foam,26);
      for(let j=0;j<33;j++){
        const q=.46+j*.046,a=q<1?A.slice(0,4):A.slice(3);
        const b=q%1,[px,py]=cubic(a,b),[xx,yy]=cubic(a,b+.005);
        const ang=Math.atan2(yy-py,xx-px);
        plume(px,py,ang+.22*Math.sin(j+t*2.7),(.31+R()*.82)*(.8+b*.28),j%3===0);
      }
      for(let j=0;j<180;j++){
        const q=.61+R()*1.3, [xx,yy]=cubic(q<1?A.slice(0,4):A.slice(3),q%1);
        const age=(R()+t*(.45+R()*.18))%1;
        const dx=age*(R()-.24)*210, dy=-age*(138+R()*450)+430*age*age;
        const r=(1.5+R()*6)*Math.sin(Math.PI*age);
        g.fillStyle=foam;g.beginPath();g.ellipse(xx+dx,yy+dy,r*.69,r,-.55,0,TAU);g.fill();
      }
      g.restore();
    }
    const scale=LAND?1.225:1.06;
    breaker(LAND?180-136*pan:-42-67*pan,sea+(LAND?11:15),scale,0,false);
    breaker(w+90-76*pan,sea+208,LAND?.77:.58,2.2,true);
    // 小舟沿波腹起伏，船头与浪尖错开。
    g.save();g.translate(w*.57-116*pan,sea+(LAND?142:238)-surge*44);
    g.rotate(.08+.19*Math.sin(t*1.44-.6));g.scale(LAND?1.04:.94,1);
    form('M-214 -37 Q-17 25 210 -35 Q172 17 132 26 Q-37 58 -168 13Z','#cd8a42',ink,4);
    line('M-185 -13 Q-14 40 182 -12','#fcd38f',8);
    for(let j=-3;j<=3;j++){
      const x=j*39,y=-8-j*j*1.5;
      g.save();g.translate(x,y);g.rotate(-.34+.19*Math.sin(t*4+j*.2));
      form('M-13 4 L-7 -20 Q9 -24 11 6Z',blue);
      form('M-16 -19 L0 -32 L15 -19Z',foam);
      line('M-4 -6 L43 50',ink,3);g.restore();
    }
    g.restore();
    for(let j=0;j<6;j++){
      const y=sea+(LAND?218:333)+j*(LAND?41:74);
      const pts=[];
      for(let x=-100;x<w+115;x+=7){
        const d=x*.011+t*1.46+j*1.26;
        pts.push([x,y+33*Math.sin(d)+17*Math.cos(1.77*d+j)]);
      }
      const path='M'+pts.join(' L');
      form(path+' L'+(w+100)+' '+(h+150)+' L-110 '+(h+150)+'Z',j%2?blue:'#24678b',ink,4);
      for(let k=0;k<5;k++){
        g.save();g.translate(0,6+k*5);line(path,k?jade:foam,k?2:5);g.restore();
      }
    }
    const cx=w-(LAND?161:145),cy=LAND?62:104;
    g.fillStyle=foam;g.fillRect(cx,cy,97,307);g.strokeStyle=ink;g.lineWidth=3;
    g.strokeRect(cx,cy,97,307);g.strokeRect(cx+7,cy+7,83,293);
    g.fillStyle=ink;g.textAlign='center';g.font="900 57px 'Noto Serif SC'";
    [...'海上浪起'].forEach((v,j)=>g.fillText(v,cx+48,cy+73+67*j));
    g.fillStyle='#b03723';g.fillRect(cx+22,cy+319,53,63);g.fillStyle=foam;g.font="900 24px 'Noto Serif SC'";
    g.fillText('東',cx+49,cy+346);g.fillText('浦',cx+49,cy+371);
    g.globalCompositeOperation='multiply';g.drawImage(paper,0,0,w,h);g.restore();
  }
});
