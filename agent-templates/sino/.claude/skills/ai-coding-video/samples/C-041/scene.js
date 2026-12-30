// C-041 公式推导：第 1、3、8 项三个停顿。圆链、公式、波形和音色共用奇次谐波，虚线给出理想方波。
scene({
  id:'C-041', name:'公式推导讲解（Manim）', dur:5, still:4.66,
  fonts:["700 42px 'Noto Sans SC'","900 68px 'Noto Sans SC'","italic 60px 'Playfair Display'","700 30px 'JetBrains Mono'"],
  text:'傅里叶级数正弦波如何变成方波？项叠加奇次谐波近似理想先画一个正弦波再加两项波峰变平八项叠加更接近方波',
  draw(g,t) {
    const v=!LAND,u=SHORT/1080,w=W/u,h=H/u,white='#f8f7f1',yellow='#ffce60',cyan='#52ded9',pink='#fc879e';
    const n=t<1.44?1:t<3.05?3:8, idx=n===1?0:n===3?1:2, col=[cyan,pink,yellow][idx];
    const labels=['先画一个正弦波','再加两项，波峰变平','八项叠加，更接近方波'];
    // 角速度平滑降到零，片尾保留八项近似与理想方波的叠图。
    const dt=clamp(t-4.18,0,.44);
    const phase=(Math.min(t,4.18)+dt-dt*dt/.88)*3.45+.32;
    const weights=Array.from({length:n},(_,k)=>k===0?1:k<3?smooth(1.44,1.78,t):smooth(3.05,3.46,t));
    g.save();g.scale(u,u);g.lineCap='round';g.lineJoin='round';
    const bg=g.createRadialGradient(w*.35,h*.48,30,w*.4,h*.4,w);
    bg.addColorStop(0,'#142338');bg.addColorStop(1,'#070d1a');g.fillStyle=bg;g.fillRect(0,0,w,h);
    const text=(str,x,y,font,c,align='center')=>{g.font=font;g.fillStyle=c;g.textAlign=align;g.fillText(str,x,y);};
    const cn=px=>"700 "+px+"px 'Noto Sans SC'";
    const math=px=>"italic "+px+"px 'Playfair Display',serif";
    const mono=px=>"700 "+px+"px 'JetBrains Mono'";
    const line=(points,c,width=2)=>{g.strokeStyle=c;g.lineWidth=width;drawPartial(g,points,1);};
    const disc=(x,y,r,c,fill=true)=>{
      g.beginPath();g.arc(x,y,r,0,TAU);
      if(fill){g.fillStyle=c;g.fill();}else{g.strokeStyle=c;g.lineWidth=2.2;g.stroke();}
    };
    const yTitle=v?187:135;
    text('傅里叶级数',78,yTitle-78,cn(30),cyan,'left');
    text('正弦波如何变成方波？',74,yTitle+10,"900 "+(v?71:68)+"px 'Noto Sans SC'",white,'left');
    for(const [j,count] of [1,3,8].entries()){
      const x=v?218+j*320:w-488+j*175, y=v?313:105, color=idx===j?col:'#8597ae';
      text(count+' 项',x,y,cn(40),color);
      if(j===idx)line([[x-53,y+22],[x+53,y+22]],color,5);
    }
    // 公式用分数线排成上下两层，前三项展开，最后一项明确写出最高频率。
    const fy=v?459:265;
    const tokens=[['f(x) =',172,white],['4','π',white],['(',39,white],['sin x',145,cyan]];
    if(n>=3)tokens.push(['+',61,pink],['sin 3x','3',pink],['+',61,pink],['sin 5x','5',pink]);
    if(n===8)tokens.push(['+ … +',168,yellow],['sin 15x','15',yellow]);
    tokens.push([')',39,white]);
    const widths=tokens.map(([a,b])=>typeof b==='number'?b:a==='4'?76:a==='sin 15x'?200:176);
    const total=widths.reduce((a,b)=>a+b,0),s=Math.min(1,(w-92)/total);
    g.save();g.translate(w/2,fy);g.scale(s,s);
    let left=-total/2;
    tokens.forEach(([a,b,color],k)=>{
      const xx=left+widths[k]/2;
      if(typeof b==='number')text(a,xx,19,math(55),color);
      else {
        text(a,xx,-14,math(46),color);text(b,xx,49,math(44),color);
        line([[left+11,0],[left+widths[k]-11,0]],color,2.6);
      }
      left+=widths[k];
    });
    g.restore();
    const cy=v?855:626, cx=v?w/2:371, amp=v?166:129;
    const l=v?82:756, right=w-83, waveY=v?1393:cy;
    const dx=right-l, span=TAU*(v?1.42:1.75);
    for(let j=-3;j<=3;j++)line([[l,waveY+j*amp*.5],[right,waveY+j*amp*.5]],'#a6cbe221',1.6);
    for(let j=0;j<=10;j++)line([[l+j*dx/10,waveY-amp*1.5],[l+j*dx/10,waveY+amp*1.5]],'#a6cbe221',1.6);
    line([[l-22,waveY],[right+15,waveY]],'#9ab8d27a');
    line([[l,waveY-amp*1.58],[l,waveY+amp*1.58]],'#9ab8d27a');
    for(const sign of [-1,1])text(sign===1?'1':'−1',l-21,waveY-sign*amp+10,mono(26),'#b5c7dc','right');
    const target=[],trace=[];
    for(let j=0;j<=600;j++){
      const angle=phase-j/600*span, x=l+dx*j/600;let value=0;
      for(let k=0;k<n;k++){
        const m=2*k+1;
        value+=weights[k]*4/(m*Math.PI)*Math.sin(m*angle);
      }
      target.push([x,waveY-amp*Math.sign(Math.sin(angle))]);
      trace.push([x,waveY-amp*value]);
    }
    g.setLineDash([11,11]);line(target,'#d5e1f790',2.7);g.setLineDash([]);
    g.save();g.shadowBlur=14;g.shadowColor=col+'75';line(trace,col,5.5);g.restore();
    let x=cx,y=cy;
    disc(x,y,6,white);
    for(let k=0;k<n;k++){
      const m=2*k+1,r=weights[k]*amp*4/(Math.PI*m),a=phase*m;
      const nx=x+r*Math.cos(a),ny=y-r*Math.sin(a),color=k===0?cyan:k<3?pink:yellow;
      disc(x,y,r,color+'9f',false);line([[x,y],[nx,ny]],color,3);
      x=nx;y=ny;disc(x,y,4.3,color);
    }
    g.setLineDash([7,10]);
    line(v?[[x,y],[w-53,y],[w-53,1101],[l,1101],trace[0]]:[[x,y],trace[0]],'#dae4ed85',2);
    g.setLineDash([]);disc(x,y,9,white);disc(...trace[0],9,col);
    text(labels[idx],w/2,h-(v?151:93),cn(v?55:48),white);
    g.restore();
  }
});
