// C-021 蓝图 / 工程制图：光点沿结构线描出观测卫星，依次打开展板、展开剖面、标尺寸、盖修订章。竖屏将主体旋转九十度，文字保持正向。
scene({
  id:'C-021',name:'蓝图 / 工程制图',dur:7.5,still:7.06,
  fonts:["700 36px 'JetBrains Mono'","700 46px 'Noto Sans SC'"],
  text:'星澜号观测卫星总装图太阳翼光学相机星体天线修订版视图正视内部结构展开翼展装配通过左右',
  init(){
    const paper=makePaper('#083965',{seed:21,grain:15,blot:10});
    return {paper};
  },
  draw(g,t,{paper}){
    const u=SHORT/1080,w=W/u,h=H/u,ice='#e0f5ff',aqua='#5edceb',yellow='#ffcc69',dark='#0a3860';
    g.drawImage(paper,0,0,W,H);g.save();g.scale(u,u);
    const txt=(s,x,y,n,c=ice,align='left',mono=false)=>{
      g.textAlign=align;g.fillStyle=c;g.font='700 '+n+(mono?"px 'JetBrains Mono'":"px 'Noto Sans SC'");g.fillText(s,x,y);
    };
    const line=(p,c=ice,n=3,a=-1,len=.45)=>{
      const f=inv(a,a+len,t);if(!f)return;
      g.strokeStyle=c;g.lineWidth=n;const tip=drawPartial(g,p,f);
      if(f<1&&tip){
        g.save();g.shadowColor=ice;g.shadowBlur=15;g.fillStyle=ice;g.beginPath();g.arc(...tip,5,0,TAU);g.fill();g.restore();
      }
    };
    for(let k=0;k<2;k++)for(let j=0;j<=(k?h:w);j+=32){
      line(k?[[0,j],[w,j]]:[[j,0],[j,h]],j%160?'#9dd8ff1f':'#9dd8ff38',1.5);
    }
    line(rectPts(34,34,w-68,h-68),ice,2);
    line([[34,163],[w-34,163]],ice,2);line([[34,h-160],[w-34,h-160]],ice,2);
    txt('星澜号观测卫星',77,120,LAND?63:57);
    txt('OBS / 021',w-77,116,41,aqua,'right',true);
    const labels=['星体','太阳翼','光学相机','内部结构','总装图'],j=t<1.35?0:t<3.16?1:t<4.28?2:t<5.64?3:4;
    txt('0'+(j+1)+' / 05',78,h-78,32,aqua,'left',true);txt(labels[j],277,h-76,46);
    txt('REV. B',w-75,h-78,37,ice,'right',true);
    g.save();g.beginPath();g.rect(39,165,w-78,h-327);g.clip();
    g.translate(w/2,h/2);
    const [cx,cy,zoom]=keyAt([[0,[0,0,1.47]],[1.31,[0,0,1.22]],[2.22,[0,0,.99]],[2.79,[405,0,1.77]],
      [3.62,[0,-47,1.88]],[4.72,[0,4,1.49]],[5.33,[0,4,1.49]],[6.04,[0,0,LAND?1:.94]]],t);
    if(!LAND)g.rotate(Math.PI/2);
    g.scale(zoom,zoom);g.translate(-cx,-cy);
    g.setLineDash([15,8,3,8]);line([[-980,0],[980,0]],aqua,1.6);line([[0,-630],[0,630]],aqua,1.6);g.setLineDash([]);
    const oct=[[-137,-171],[137,-171],[175,-133],[175,133],[137,171],[-137,171],[-175,133],[-175,-133],[-137,-171]];
    line(oct,ice,4,.01,.71);
    line(oct.map(([x,y])=>[x*.9,y*.9]),aqua,2,.27,.66);
    for(const s of [-1,1]){
      for(const v of [-1,1]){
        const x=s*126,y=v*125;
        line(circlePts(x,y,11),ice,2.5,.78,.33);
        line([[x-6,y],[x+6,y]],ice,2,.98,.1);
        line([[x,y-6],[x,y+6]],ice,2,.98,.1);
      }
      line(rectPts(s*175,-32,s*86,64),ice,4,1.02);
      line(rectPts(s*189,-46,s*31,92),yellow,3,1.19);
      g.save();g.scale(s,1);
      const unfold=smooth(1.26,2.37,t);
      g.translate(261,0);g.scale(.015+.985*unfold,1);
      for(let b=0;b<3;b++){
        const x=b*175;
        line(rectPts(x,-133,170,266),ice,3,1.22+b*.22);
        for(let k=0;k<6;k++)line([[x+10+k*30,-122],[x+10+k*30,122]],aqua,1.85,1.65+b*.28+k*.046);
        for(let k=0;k<10;k++)line([[x+10,-122+27*k],[x+160,-122+27*k]],k%3?ice:aqua,1.7,1.78+b*.21+k*.04);
        for(const v of [-1,1])line([[x,v*106],[x+170,v*106]],ice,2.4,1.95);
      }
      g.restore();
    }
    // 分解视图将相机移开，下方露出三排设备舱。
    const lift=smooth(4.09,4.64,t)-smooth(5.26,5.81,t);
    if(lift>0){
      g.save();g.globalAlpha=lift;
      for(let k=0;k<3;k++){
        line(rectPts(-87,-88+k*63,174,48),ice,3);
        for(let i=0;i<8;i++)line([[i*16-71,k*63-78],[i*16-71,k*63-50]],aqua,2);
        line(circlePts(63,-64+k*63,10),yellow);
      }
      for(const v of [-1,1])line([[100,v*57],[274*lift,v*57]],yellow,2);
      g.restore();
    }
    g.save();g.translate(297*lift,0);
    if(lift>0){g.fillStyle=dark;g.beginPath();g.arc(0,0,107,0,TAU);g.fill();}
    for(const [i,r] of [109,93,75,63,38].entries())line(circlePts(0,0,r,100),i===3?yellow:ice,i%2?2:4,i<2?.54+i*.19:2.98+i*.13);
    for(let a=0;a<12;a++){
      g.rotate(TAU/12);line([[80,0],[89,0]],a%3?ice:yellow,3,3.2+a*.04,.11);
      if(a%2===0)line([[26,26],[62,-10]],aqua,2,3.57,.27);
    }
    g.restore();
    for(const v of [-1,1]){
      line([[v*82,-171],[v*50,-210],[v*33,-210]],ice,3,3.55);
      line([[v*106,171],[v*106,236],[v*117,236]],ice,3,3.87);
    }
    line(circlePts(0,-262,79,60,.43,2.71),ice,4,3.65);
    line([[0,-183],[0,-253]],yellow,3,3.85);
    line(circlePts(0,-253,8),ice,3,4.03);
    const a=smooth(5.7,6.19,t);
    g.globalAlpha=a;
    for(const s of [-1,1]){
      line([[s*781,150],[s*781,308]],aqua,2);
      line([[s*190,282],[s*781,282],[s*753,269],[s*781,282],[s*753,295]],ice,3);
    }
    if(LAND)txt('4 800 mm',0,298,38,yellow,'center',true);
    else{g.save();g.translate(0,286);g.rotate(-Math.PI/2);txt('4 800 mm',0,12,33,yellow,'center',true);g.restore();}
    g.restore();
    if(t>5.94){
      g.globalAlpha=smooth(5.94,6.29,t);
      const a=LAND?[[473,274,555,400],[1367,274,1360,405]]:[[86,414,417,526],[720,1418,689,1267]];
      a.forEach(([x,y,xx,yy],i)=>{
        txt(i?'右太阳翼':'左太阳翼',x,y,35);line([[x,y+15],[x+142,y+15],[xx,yy]],ice,2);
      });
      g.translate(LAND?w-487:w-212,LAND?h-99:h-250);g.rotate(-.14);
      const s=1+.15*(1-smooth(6.33,6.6,t));g.scale(s,s);
      g.globalAlpha=smooth(6.33,6.56,t);line(rectPts(-117,-54,234,108),yellow,6);
      line(rectPts(-104,-41,208,82),yellow,2);txt('装配通过',0,15,41,yellow,'center');
    }
    g.restore();
  }
});
