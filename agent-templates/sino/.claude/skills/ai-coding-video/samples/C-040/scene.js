// C-040 数据叙事：在方格纸上跟随铅笔逐月画线，框出八月和九月，再对比拐点两边的斜率，倍数由原始序列计算。
scene({
  id:'C-040',name:'数据叙事',dur:7,still:6.55,
  fonts:["82px 'Ma Shan Zheng'","700 38px 'JetBrains Mono'"],
  text:'播放量万次月换了提示词之后？八月九月跳涨示例第几是的倍之前缓慢上升',
  init(){
    const paper=makePaper('#fff7e5',{grain:15,blot:8,seed:40,w:W,h:H});
    const g=paper.getContext('2d');
    g.fillStyle='#6195b72b';
    for(let x=0;x<W;x+=42)g.fillRect(x,0,2,H);
    for(let y=0;y<H;y+=42)g.fillRect(0,y,W,2);
    return {paper};
  },
  draw(g,t,{paper}){
    const data=[12,14,13,17,16,19,18,22,38,50,58,64];
    const u=SHORT/1080,w=W/u,h=H/u,ink='#233341',blue='#154e95',red='#c2392e';
    const mono=n=>"700 "+n+"px 'JetBrains Mono'",brush=n=>n+"px 'Ma Shan Zheng'";
    g.drawImage(paper,0,0,W,H);g.save();g.scale(u,u);g.lineCap=g.lineJoin='round';
    function note(s,x,y,f,col,start,dur=.3,al='center'){
      g.fillStyle=col;g.font=f;
      if(al==='right'){x-=g.measureText(s).width;al='left';}
      textReveal(g,s,x,y,inv(start,start+dur,t),al);
    }
    function pencil(p,c,n=5,q=1){
      g.strokeStyle=c;g.lineWidth=n;
      for(let i=0;i<3;i++){g.globalAlpha=.62;drawPartial(g,p.map(([x,y],j)=>[x+(hash2(i,j)-.5)*4,y+(hash2(j,i)-.5)*4]),q);}
      g.globalAlpha=1;
    }
    const baseline=LAND?802:1334,left=LAND?166:112,dx=(w-left-(LAND?165:106))/11;
    const X=i=>left+i*dx,Y=v=>baseline-v*(LAND?8.22:13.4);
    const steps=keyAt([[0,0],[.43,0],[2.52,7],[2.91,7],[3.5,8],[3.93,8],[5.04,11]],t,x=>x);
    const i=Math.floor(steps),y=Y(lerp(data[i],data[Math.min(i+1,11)],steps-i));
    const head=LAND?136:222;
    note('换了提示词之后？',w*.5,head,brush(LAND?95:106),ink,0,.6);
    pencil(linePts(w*.5-162,head+28,w*.5+92,head+18,32,4,0),red,7,inv(.43,.75,t));
    // 图、铅笔和红笔批注共用同一组坐标。
    const k=keyAt([[0,1],[.56,1.37],[1.62,1.26],[2.61,1.41],[3.43,1.48],[4.69,1.18],[5.42,1]],t);
    const fx=clamp(X(steps),w*.46/k,w-w*.46/k);
    const fy=lerp((baseline+Y(65))/2,y,.6);
    g.save();g.beginPath();g.rect(0,head+48,w,baseline-head+(LAND?57:165));g.clip();
    g.translate(w/2,(baseline+Y(65))/2);g.scale(k,k);
    g.translate(-lerp(w/2,fx,Math.min(1,(k-1)*4)),-lerp((baseline+Y(65))/2,fy,Math.min(1,(k-1)*2.9)));
    pencil([[left-23,Y(68)],[left-23,baseline],[X(11)+58,baseline]],ink,4);
    for(let v=0;v<=60;v+=20){
      const yy=Y(v);
      note(''+v,left-42,yy+10,mono(30),ink,0,.25,'right');
      if(v){g.setLineDash([8,13]);pencil([[left-20,yy],[X(11)+36,yy]],'#577a8e66',2);g.setLineDash([]);}
    }
    for(let j=0;j<12;j++){
      note(''+(j+1),X(j),baseline+58,mono(LAND?35:32),j===7||j===8?red:ink,0,.24);
      if(j>i)continue;
      const x=X(j),yy=Y(data[j]);
      if(j<i)pencil(linePts(x,yy,X(j+1),Y(data[j+1]),20,2,j),j===7?red:blue,7);
      g.fillStyle=blue;g.beginPath();g.arc(x,yy,8,0,TAU);g.fill();
    }
    if(i<11)pencil([[X(i),Y(data[i])],[X(steps),y]],i===7?red:blue,7);
    for(const [j,a] of [[7,2.44],[8,3.46],[11,5.03]]){
      const x=X(j),yy=Y(data[j]);
      pencil(circlePts(x,yy,LAND?35:28,60,-1,5.44,.094,j),red,5,inv(a,a+.32,t));
      note(''+data[j],x+(j===11?-64:-43),yy-(j===11?8:42),mono(43),red,a+.1,.19,'right');
    }
    if(t<5.1){
      g.save();g.translate(X(steps),y);g.rotate(-.83);
      g.fillStyle=ink;g.fill(new Path2D('M0 0 L46 -17 H242 V17 H46Z'));
      g.fillStyle='#ecc48c';g.fill(new Path2D('M12 0 L46 -17 V17Z'));
      g.fillStyle=i===7?red:blue;g.fillRect(46,-17,174,34);
      g.fillStyle='#ffffff6b';g.fillRect(46,-11,174,6);g.fillStyle='#dc786d';g.fillRect(228,-17,25,34);g.restore();
    }
    g.restore();
    const sub=LAND?216:332;
    note('月播放量 / 万次',LAND?109:52,sub,brush(46),ink,.03,.36,'left');
    note('示例',w-76,sub,brush(42),ink,.04,.2,'right');
    const last=LAND?1006:1614;
    if(t<5.32){
      const str=t<2.71?'8 月之前，缓慢上升':'9 月跳涨 16 万次';
      note(str,w/2,last,brush(77),t<2.71?blue:red,t<2.71?.55:2.75,.58);
    }else{
      const ratio=(data[8]/data[7]).toFixed(2);
      note('9 月是 8 月的',LAND?w*.4:w*.5,last,brush(82),ink,5.32,.39);
      const xx=LAND?w*.66:w*.5,yy=last+(LAND?0:147);
      note(ratio+' 倍',xx,yy,brush(117),red,5.7,.39);
      pencil(linePts(xx-185,yy+28,xx+188,yy+16,37,5),red,6,inv(6.12,6.51,t));
    }
    g.restore();
  }
});
