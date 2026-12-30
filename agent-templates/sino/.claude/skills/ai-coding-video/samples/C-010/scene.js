// C-010 黑板粉笔：先画叶脉，再依次跟随阳光、水、二氧化碳与产物，粉笔颗粒由固定噪声遮罩生成。
scene({
  id:'C-010', name:'黑板粉笔',dur:7.5,still:7.21,
  fonts:["88px 'Ma Shan Zheng'","700 52px 'Noto Sans SC'"],
  text:'光合作用一片叶子的工厂阳光二氧化碳水氧气糖光能叶绿体葡萄糖',
  init(){
    const board=makePaper('#153c37',{grain:26,fiber:.4,blot:26,seed:10}),b=board.getContext('2d'),R=mulberry32(10);
    for(let i=0;i<290;i++){
      b.fillStyle='rgba(210,237,213,.024)';b.beginPath();
      b.ellipse(R()*board.width,R()*board.height,24+R()*140,2+R()*11,R()-.5,0,TAU);b.fill();
    }
    return {board,marks:mk(W,H),dust:toothMask(W,H,{cut:.28,soft:.2,scale:2,seed:10})};
  },
  draw(g,t,{board,marks,dust}){
    const c=marks.getContext('2d'),u=SHORT/1080,w=W/u,h=H/u;
    g.drawImage(board,0,0,W,H);vignette(g,.26);
    c.clearRect(0,0,W,H);c.save();c.scale(u,u);
    const green='#a8f9a3',yellow='#ffe288',white='#fffdf0',blue='#9bddff',pink='#ff9180';
    c.lineCap=c.lineJoin='round';
    let tip;
    function line(ps,col,start,dur,width=7){
      const q=inv(start,start+dur,t);if(!q)return;
      c.lineWidth=width;c.strokeStyle=col;
      const pos=drawPartial(c,ps,q);
      if(q<1&&pos)tip=[...pos,col];
    }
    function word(s,x,y,n,col,start,dur=.34){
      const q=inv(start,start+dur,t);if(!q)return;
      c.font=n+"px 'Ma Shan Zheng'";c.fillStyle=col;
      const xx=textReveal(c,s,x,y,q,'center');if(q<1)tip=[xx,y-n*.4,col];
    }
    function arrow(x,y,xx,yy,col,start){
      const a=Math.atan2(yy-y,xx-x);
      const p=r=>[xx-Math.cos(a+r)*33,yy-Math.sin(a+r)*33];
      line([...linePts(x,y,xx,yy,28,3),p(.52),[xx,yy],p(-.52)],col,start,.34);
    }
    // 叶子在画面中央，四角分别留给原料与产物。
    const cx=w/2,cy=LAND?523:854,dx=LAND?591:300,dy=LAND?164:386;
    const key=LAND?[[0,[0,0,1.04]],[.72,[0,0,1.05]],[1.39,[0,0,1.58]],[2.04,[-286,-103,1.18]],
      [3.26,[-244,27,1.24]],[4.42,[232,-95,1.18]],[5.38,[244,28,1.23]],[6.09,[0,0,1]]]:
      [[0,[0,0,1]],[.85,[0,-10,1]],[1.36,[0,0,1.4]],[2.3,[-89,-114,1.22]],[3.31,[-44,55,1.13]],
      [4.59,[19,-103,1.11]],[5.36,[12,52,1.12]],[6.08,[0,0,1]]];
    const [ax,ay,k]=keyAt(key,t);
    c.translate(cx,cy);c.scale(k,k);c.translate(-ax,-ay);
    const title=LAND?-347:-565;
    c.globalAlpha=1-smooth(.81,1.12,t)+smooth(5.84,6.1,t);
    word('光合作用',0,title,LAND?115:133,white,0,.49);
    line(linePts(-223,title+20,219,title+14,40,6,2),yellow,.49,.22);
    c.globalAlpha=1;
    const edge=[];
    for(let i=0;i<=120;i++){
      const a=i/120*TAU,x=-223*Math.cos(a),y=Math.sin(a)*Math.abs(Math.sin(a))*(141+14*Math.cos(a));
      edge.push([x*.84+y*.54,y*.84-x*.54]);
    }
    line(edge,green,.64,.54,9);line(linePts(-243,159,169,-109,48,4,76),green,1.14,.24,9);
    for(let j=0;j<5;j++){
      const x=j*52-118,y=-.644*x,r=1-.09*Math.abs(j-2);
      for(const s of [-1,1])line(linePts(x,y,x+r*(s===1?109:-9),y+r*(s===1?34:-107),12,3,j),green,1.28+j*.067,.13,5);
    }
    if(LAND)c.globalAlpha=1-smooth(3.74,3.98,t)+smooth(5.82,6.08,t);
    const sy=LAND?-234:-391,sx=LAND?-564:-298;
    line(circlePts(sx,sy,54,58,0,TAU,.045,8),yellow,1.6,.24,8);
    for(let i=0;i<12;i++){
      const a=i*TAU/12;
      line([73,101].map(r=>[sx+Math.sin(a)*r,sy+Math.cos(a)*r]),yellow,1.75+i*.022,.086,7);
    }
    word('阳光',sx,sy+179,69,yellow,1.99);
    arrow(sx+88,sy+48,LAND?-145:-83,LAND?-89:-111,yellow,2.13);
    const co=LAND?59:-104,water=LAND?225:337;
    word('二氧化碳',-dx,co,LAND?78:72,white,2.48);
    arrow(-dx+(LAND?171:102),co+13,-215,45,white,2.78);
    word('水',-dx,water,95,blue,3.18);
    arrow(-dx+(LAND?86:39),water-25,-115,LAND?139:187,blue,3.42);
    c.globalAlpha=1;
    const oxy=LAND?-111:-351;
    arrow(LAND?229:163,LAND?-108:-146,dx-(LAND?149:29),oxy+(LAND?-20:85),pink,3.91);
    word('氧气',dx,oxy,90,pink,4.22);
    line(circlePts(dx,oxy-32,119,80,0,TAU,.035,16).map(([x,y])=>[x,oxy-32+(y-oxy+32)*.65]),pink,4.57,.29,5);
    arrow(138,95,dx-(LAND?176:43),dy-61,yellow,4.91);
    word('葡萄糖',dx,dy+48,LAND?81:73,yellow,5.24);
    const fy=LAND?408:775;
    line(linePts(-w*.395,fy-125,w*.395,fy-125,60,3,3),white,5.98,.3,3);
    word('二氧化碳 + 水',LAND?-422:-259,fy,LAND?76:55,white,6.12);
    arrow(LAND?-117:-51,fy-29,LAND?118:88,fy-29,green,6.39);
    word('光能',LAND?0:15,fy-52,42,green,6.45,.2);
    word('葡萄糖 + 氧气',LAND?418:273,fy,LAND?76:55,yellow,6.63);
    if(tip){
      const [x,y,col]=tip;c.save();c.translate(x,y);c.rotate(-.71);c.fillStyle=col;
      rr(c,0,-11,106,22,4);c.fill();c.restore();
    }
    c.restore();c.save();c.globalCompositeOperation='destination-in';c.drawImage(dust,0,0);c.restore();
    g.drawImage(marks,0,0);g.save();g.scale(u,u);
    g.fillStyle='#ae8458';g.fillRect(0,h-38,w,38);g.fillStyle='#62432f';g.fillRect(0,h-24,w,24);
    [pink,blue,white].forEach((col,i)=>{g.fillStyle=col;rr(g,79+99*i,h-57,82,19,4);g.fill();});
    g.fillStyle='#342a25';g.fillRect(w-263,h-73,169,35);g.fillStyle='#d0a876';g.fillRect(w-263,h-82,169,23);
    g.restore();
  }
});
