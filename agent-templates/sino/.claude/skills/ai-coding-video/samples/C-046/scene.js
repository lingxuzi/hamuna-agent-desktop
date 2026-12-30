// C-046 UI 形变循环：黑色胶囊展开为素材盘，日落和星夜依次落入双段时间轴，进度条拉开播放器，预览完再收成原按钮。
// 由 opus40 的同名场景改写。
function spring(x) { x=Math.max(x,0)*14;return 1-(1+x)*Math.exp(-x); }
scene({
  id:'C-046',name:'UI 形变循环',dur: 6.5,still: 4.26,
  fonts:["700 40px 'Noto Sans SC'", "700 40px 'JetBrains Mono'"],
  text:'生成视频分镜日落星夜渲染中完成',
  draw(g,t) {
    const ink='#1C1C1E', fog='#E9E6E1', z=LAND?1.56:1.32;
    g.fillStyle=fog;g.fillRect(0,0,W,H);
    g.save();g.translate(W/2,H/2);g.scale(z,z);
    const round=(x,y,w,h,r,c)=>{g.fillStyle=c;rr(g,x,y,w,h,r);g.fill()};
    const disk=(x,y,r,c)=>{g.fillStyle=c;g.beginPath();g.arc(x,y,r,0,TAU);g.fill()};
    const label=(s,x,y,sz,color=ink,align='left')=>{
      g.font="700 "+sz+"px 'Noto Sans SC'";g.fillStyle=color;g.textAlign=align;g.fillText(s,x,y);
    };
    // 每张源图和成片共用同一份风景绘制逻辑。
    function shot(n,x,y,w,h,r,u){
      g.save();rr(g,x,y,w,h,r);g.clip();g.translate(x,y);g.scale(w/680,h/420);
      const sky=g.createLinearGradient(0,0,0,420);
      (n?['#171c48','#534382','#9e72a2']:['#495582','#F28A67','#ffda8c']).forEach((c,i)=>sky.addColorStop(i*.5,c));
      g.fillStyle=sky;g.fillRect(0,0,680,420);
      if(n){
        for(let i=0;i<57;i++)disk(hash1(3*i)*680,hash1(i+424)*255,1.4+hash1(i+15)*2,'#fff6d4');
        disk(150+70*u,149-60*u,53,'#fff4c2');
        for(let i=0;i<4;i++){
          g.fillStyle=i%2?'#d2b8cf':'#ebcadc';
          g.fillRect((412+i*178-190*u)%718,102+i*37,90+i*14,5);
        }
      }else disk(440+72*u,126+130*u,62,'#fff3cb');
      for(let j=0;j<3;j++){
        g.beginPath();g.moveTo(-30,427);
        for(let i=-1;i<=21;i++){
          const h=148+103*hash1(336*j+i+15)+j*65;
          g.lineTo(i*54-u*(j+1)*42,h);
        }
        g.lineTo(720,427);g.fillStyle=['#684476','#353567','#1F2440'][j];g.fill();
      }
      if(n)for(let i=0;i<18;i++){
        const x=i*42-50*u, y=386-54*hash1(i+90);
        g.fillStyle='#101a33';g.beginPath();g.moveTo(x,y-44);g.lineTo(x+25,434);g.lineTo(x-23,434);g.fill();
      }
      g.restore();
    }
    const times=[.44,2.4,3.35,5.8], shapes=[[360,116,58],[680,488,43],[680,204,36],[680,520,40],[360,116,58]];
    let [w,h,r]=shapes[0];
    times.forEach((at,i)=>{
      const p=spring(t-at);
      [w,h,r]=[w,h,r].map((v,j)=>v+(shapes[i+1][j]-shapes[i][j])*p);
    });
    const mix=1-spring(t-.44)+spring(t-5.8);
    const clicks=[.44,1.12,1.81,3.96], press=Math.min(...clicks.map(at=>1-.035*Math.exp(-(((t-at)/.065)**2))));
    g.save();g.scale(press,press);
    g.shadowColor='#281e1433';g.shadowBlur=44;g.shadowOffsetY=18;
    round(-w/2,-h/2,w,h,r,'rgb('+(255-227*mix)+','+(255-227*mix)+','+(255-225*mix)+')');g.shadowColor='transparent';
    rr(g,-w/2,-h/2,w,h,r);g.clip();
    g.globalAlpha=mix; label('生成视频',0,15,42,'white','center');
    if(t>.48&&t<2.64){
      g.globalAlpha=smooth(.48,.8,t)*(1-smooth(2.4,2.64,t));
      label('分镜',-298,-168,33);label((t<1.12?'0':t<1.81?'1':'2')+' / 2',294,-168,25,'#746f6c','right');
      for(let n=0;n<2;n++){
        const x=n?12:-300;
        shot(n,x,-134,288,172,20,0);
        label(n?'星夜':'日落',x+18,15,26,'white');
        round(x,85,288,114,15,'#eeeae6');
        const a=1.12+.69*n,u=eOutBack(inv(a,a+.44,t));
        if(t>a){
          shot(n,x+u*6,-134+225*u,288-12*u,172-70*u,16,0);
          disk(x+251,-96,21,'#fff');g.lineWidth=4;g.strokeStyle=ink;
          g.beginPath();g.moveTo(x+241,-96);g.lineTo(x+249,-88);g.lineTo(x+262,-103);g.stroke();
        }
      }
    }
    if(t>2.41&&t<3.59){
      const p=inv(2.52,3.31,t);
      g.globalAlpha=smooth(2.41,2.67,t)*(1-smooth(3.35,3.56,t));
      label('渲染中',-290,-17,34); label(Math.round(p*100)+'%',290,-17,36,ink,'right');
      round(-290,20,580,18,9,fog);round(-290,20,580*p,18,9,ink);
    }
    if(t>3.42){
      g.globalAlpha=smooth(3.42,3.71,t)*(1-smooth(5.8,6.03,t));
      const p=inv(3.96,5.75,t),n=p>=.5?1:0;
      shot(n,-340,-260,680,420,0,2*p-n);
      round(-340,152,680*p,8,2,'#ed8965');
      label('完成',-298,225,33);label(n?'02  /  星夜':'01  /  日落',296,225,27,ink,'right');
      g.globalAlpha*=1-smooth(3.96,4.12,t);
      disk(0,-45,55,'#fffffff2');g.fillStyle=ink;g.fill(new Path2D('M-14 -71L26 -45L-14 -19Z'));
    }
    g.restore();
    const path=[[0,249,235],[.41,32,12],[.54,32,12],[1.08,-141,-37],[1.22,-141,-37],[1.76,164,-37],[1.93,164,-37],[2.4,262,148],[3.45,262,148],[3.92,1,-36],[4.09,1,-36],[4.6,249,235],[6.5,249,235]];
    const k=Math.max(1,path.findIndex(a=>a[0]>=t)),a=path[k-1],b=path[k],u=smooth(a[0],b[0],t);
    g.translate(lerp(a[1],b[1],u),lerp(a[2],b[2],u));
    for(const at of clicks)if(t>=at&&t<at+.28){
      g.strokeStyle='rgba(28,28,30,'+(.58-2*(t-at))+')';g.lineWidth=3;g.beginPath();g.arc(0,0,16+125*(t-at),0,TAU);g.stroke();
    }
    const arrow=new Path2D('M0 0V39L11 29L18 46L25 43L17 27H31Z');
    g.fillStyle=ink;g.fill(arrow);g.lineWidth=2;g.strokeStyle='#fff';g.stroke(arrow);
    g.restore();
  }
});
