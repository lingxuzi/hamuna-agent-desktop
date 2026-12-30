// C-053 16-bit 像素平台：原创小狐在夕照群岛间四次跳跃，前后景分速滚动，每颗碎晶按实际抛物线定位，抵达灯塔后亮起通关旗。
scene({
  id:'C-053',name:'16-bit 像素平台',dur:7,still:2.33,
  fonts:["700 24px 'JetBrains Mono'"],
  init(){return {c:mk(LAND?384:216,LAND?216:384)};},
  draw(g,t,{c}){
    const p=c.getContext('2d'),w=c.width,h=c.height,R=mulberry32(53);
    const navy='#1c2146',peach='#ffca88',white='#fffadb',cyan='#84ffed',gold='#ffd636';
    function rect(x,y,b,d,col){p.fillStyle=col;p.fillRect(Math.floor(x),Math.floor(y),Math.round(b),Math.round(d));}
    function disc(x,y,r,col){for(let v=-r;v<=r;v++){let s=Math.round(Math.sqrt(r*r-v*v));rect(x-s,y+v,s*2+1,1,col);}}
    function label(txt,x,y,n,col,align='left'){
      p.textAlign=align;p.font='700 '+n+"px 'JetBrains Mono'";p.fillStyle=navy;p.fillText(txt,x+1,y+2);p.fillStyle=col;p.fillText(txt,x,y);
    }
    const starts=[.66,1.98,3.3,4.62],levels=[0,-22,-7,-35,-20],span=.87,v=86;
    const foot=tt=>{
      let y=0;
      for(let i=0;i<4;i++){
        const q=clamp((tt-starts[i])/span);
        y+=(levels[i+1]-levels[i])*q-222*q*(1-q);
      }
      return y;
    };
    const run=Math.min(5.87,t),world=run*v,cam=world-w*.37+smooth(5.5,6.3,t)*w*.075;
    const floor=Math.floor(h*(LAND?.81:.69)-foot(t)*.29),y=floor+foot(t),x=world-cam;
    const sea=h*.77;
    for(let j=0;j<h;j++){
      const f=j/sea;
      const sky=['#494785','#59599c','#696cb3','#8486ca','#9c90d5','#cb94cc','#f69db3','#ffb18f','#ffd08e','#ffda9d'];
      rect(0,j,w,1,sky[Math.min(9,Math.floor(f*10))]);
    }
    const sx=w*.81-cam*.063,sy=h*.343;
    disc(sx,sy,32,peach);disc(sx,sy,27,'#fff3ac');
    for(let i=0;i<22;i++){
      const xx=(R()*620+620-.13*world)%620-90,yy=R()*h*.53+19;
      rect(xx,yy,26+R()*58,2,'#ffc0b1');rect(xx+14,yy-3,21,3,'#ffd1bc');
    }
    for(let b=0;b<2;b++){
      for(let j=0;j<w;j++){
        const d=j+cam*(b?.26:.11);
        const ridge=Math.floor(sea-(b?37:66)+Math.sin(d*.048)*17+Math.sin(d*.112)*7+Math.cos(d*.24)*3);
        rect(j,ridge,1,h-ridge,b?'#4e5089':'#8772ad');
      }
    }
    for(let j=0;j<9;j++){
      const x0=j*81-cam*.33-62,top=sea-68-27*Math.cos(j*8);
      rect(x0-10,top,20,102,'#3f4775');
      for(let i=0;i<3;i++){
        const yy=top+i*15;rect(x0-11,yy,22,11,'#4e406a');
        for(let k=0;k<4;k++)rect(x0-8+k*5,yy+3,2,5,peach);
        for(let k=0;k<7;k++)rect(x0-5-2*k,yy-7+k,10+4*k,2,'#343960');
        rect(x0-19,yy-2,38,2,navy);
      }
      rect(x0-1,top-22,2,16,navy);
    }
    rect(0,sea,w,h-sea,'#456e9c');
    for(let i=0;i<120;i++)rect(R()*w+Math.sin(t*2+i)*4,sea+R()*h*.26,2+R()*22,1,i%4?'#678db8':peach);
    for(let k=0;k<5;k++){
      const left=(k===0?-188:(starts[k-1]+span-.19)*v)-cam,right=(k===4?805:(starts[k]+.15)*v)-cam;
      const yy=floor+levels[k],len=right-left;
      rect(left,yy,len,154,navy);
      for(let j=0;j<15;j++)for(let i=0;i<Math.floor(len/12);i++){
        const a=left+2+12*i,b=yy+j*10+4;
        rect(a,b,11,9,['#764356','#9b5652','#57374e'][Math.floor(R()*3)]);
        rect(a,b,10,2,'#cb755b');rect(a+6,b+2,3,2,'#efa26b');
      }
      rect(left-2,yy,len+4,7,'#266861');rect(left-2,yy,len+4,3,'#91d769');
      for(let i=0;i<len-8;i+=6)rect(left+i+2,yy+3,4,2+R()*8,'#439e69');
      for(let i=0;i<len;i+=8){
        const b=left+i,a=yy-R()*6;rect(b,a,2,4,'#439e69');
        if(i%3===0)rect(b-1,a-2,4,3,gold);
      }
    }
    const goal=544-cam,gy=floor+levels[4];
    rect(goal-3,gy-90,6,90,navy);rect(goal-1,gy-90,2,90,white);disc(goal,gy-92,5,gold);
    for(let j=0;j<43;j++)rect(goal+j+2,gy-86+Math.sin(j*.12-7*t)*3,1,23-j*.22,t>5.57?gold:'#e74f45');
    const gems=starts.map(a=>a+span*.5);let earned=0;
    for(let i=0;i<4;i++){
      const a=gems[i],gx=v*a-cam,gy=floor+foot(a)-14;
      if(t<a){
        for(let j=-9;j<=9;j++){
          const r=Math.round((10-Math.abs(j))*(.44+.26*Math.abs(Math.cos(6*t))));
          rect(gx-r-1,gy+j,2*r+3,1,navy);rect(gx-r,gy+j,2*r+1,1,cyan);rect(gx,gy+j,r,1,'#05b9cb');
        }
        rect(gx-3,gy-4,3,4,white);
      }else{
        earned++;const q=inv(a,a+.43,t);
        for(let j=0;j<10&&q<1;j++)rect(gx+28*q*Math.cos(j*.628),gy+q*24*Math.sin(j*.628),3,3,j%2?cyan:white);
      }
    }
    const fox=['..##.........##..','..#o#.......#o#..','..#po#######op#..','..#ooyyyyyyyoo#..','.#oooyyyyyyyyo#..','.#oyyyy#yyy#yy##.','.#oyyyy#yyy#yyy#.','.#owwwwyyywww###.','..#wwwwwwwwww#...','..############...','..#cccccccccc#...','...#bbbbwwwb#....','...#bo#bwwwb##...','...#oo#bwwwbo#...','....#bbbbbbb#....','....#########....'];
    const palette={'#':navy,o:'#e06026',y:'#ffa63d',w:white,p:'#ff8b88',b:'#aa3b2d',c:cyan};
    const jump=starts.some(a=>t>a&&t<a+span),step=jump?3:t>5.87?0:Math.round(Math.sin(t*26)*3);
    const bob=jump?0:Math.round(Math.abs(step)*.52);
    const xx=Math.round(x)-17,yy=Math.round(y)-38+bob;
    for(let j=0;j<15;j++){
      const sx=xx-j*1.71,sy=yy+24-j*.78+Math.sin(t*9+j*.15)*3;
      rect(sx,sy-6,6,14,navy);rect(sx+1,sy-4,5,10,j>9?white:palette.y);
    }
    for(let j=0;j<fox.length;j++)[...fox[j]].forEach((s,i)=>{if(s!=='.')rect(xx+i*2,yy+j*2,2,2,palette[s]);});
    rect(xx-12,yy+20,19,4,cyan);
    for(let d of [-1,1])rect(xx+13+d*(6+step),y-7-(d===1&&jump?5:0),11,7,navy);
    for(const a of starts){
      const q=inv(a+span,a+span+.26,t);
      if(q>0&&q<1)for(let j=0;j<6;j++)rect((a+span)*v-cam+Math.cos(j*4)*q*27,y-Math.sin(q*Math.PI)*8,4,3,peach);
    }
    // 两次近景以脚下平台为支点，界面始终按原分辨率显示。
    const zoom=keyAt([[0,1.38],[.62,1],[1.69,1],[2.17,1.52],[2.78,1.52],[3.18,1],[4.34,1],[4.89,1.31],[5.45,1.31],[5.92,1]],t);
    if(zoom>1){
      const b=Math.round(w/zoom),d=Math.round(h/zoom);
      p.imageSmoothingEnabled=false;
      p.drawImage(c,Math.round((w-b)*.29),Math.round((h-d)*(LAND?.68:.58)),b,d,0,0,w,h);
    }
    rect(8,8,84,23,navy);label('SKY 01',16,25,15,white);
    rect(w-91,8,83,23,navy);label('◆ '+earned+'/4',w-82,25,15,cyan);
    if(t>5.6){
      for(let j=0;j<41;j++)rect(R()*w,(R()*h+t*71)%h,3,5,j%2?cyan:gold);
      const ty=h*.29-63*(1-eOutBack(inv(5.6,6.08,t)));
      rect(w/2-103,ty-27,206,46,navy);
      label('STAGE CLEAR',w/2,ty+2,24,gold,'center');label('4 / 4',w/2,ty+15,12,white,'center');
    }
    g.save();g.imageSmoothingEnabled=false;g.drawImage(c,0,0,W,H);g.restore();
  }
});
