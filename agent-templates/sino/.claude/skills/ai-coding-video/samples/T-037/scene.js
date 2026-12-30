// T-037 把报告页、原文定位和修订结果放在同一张编辑台上。
// 图片纵横比与标注坐标均来自同一份原件；亮色标注跟随纸面一起翻动。
scene({
  id: 'T-037', name: '研究报告与制度文档转视频', dom: true, dur: 15, still: 8.33,
  fonts: ["900 88px 'Noto Serif SC'", "700 40px 'Noto Sans SC'", "700 26px 'JetBrains Mono'"],
  text: '季度生产变更回滚率下降报告复核修订一个数据如何找到依据初稿团队复核摘要引用范围降幅',
  async init() {
    const [A, raw, p1, p2] = await Promise.all([loadAssets(), loadText('report_meta.json'), loadImage('report_p1.jpg'), loadImage('report_p2.jpg')]);
    const meta = JSON.parse(raw);
    const rate = str => str.match(/-([0-9.]+%)/)[1];
    const before = rate(meta.version_from), after = rate(meta.version_to);
    const x = LAND ? 78 : 66, y = LAND ? 175 : 160, w = LAND ? 967 : 948, h = LAND ? 716 : 745;
    const desk = el('div', {style:{position:'absolute',left:x+'px',top:y+'px',width:w+'px',height:h+'px',perspective:'2400px'}});
    const sheet = (img, keys) => {
      const page = el('div',{style:{position:'absolute',inset:'0',overflow:'hidden',borderRadius:'5px',background:'#fffcf6',
        boxShadow:'0 24px 65px #001c1d7a, 0 5px 4px #122f2b66',transformOrigin:'left center',backfaceVisibility:'hidden'}},desk);
      const face = el('div',{style:{width:'100%',position:'absolute',top:0}},page);
      img.style.cssText='width:100%;display:block';
      face.appendChild(img);
      const marks=keys.map(k=>{
        const b=meta.boxes[k];
        const box=el('div',{style:{position:'absolute',top:(b.y*100)+'%',left:(b.x*100)+'%',height:(b.h*100)+'%',width:(b.w*100)+'%',
          boxSizing:'border-box',border:'4px solid #057757',background:'rgba(129,245,101,.19)',borderRadius:'9px',transformOrigin:'left center'}},face);
        return box;
      });
      return {page,face,marks};
    };
    const two=sheet(p2,['p2_row','p2_limit']), one=sheet(p1,['p1_key']);
    // 从第 2 页直接裁出两个版本的单元格，作为同源放大镜。
    const lens=el('div',{style:{position:'absolute',width:'90%',height:'12%',left:'5%',top:'48.3%',overflow:'hidden',
      border:'4px solid #13694a',borderRadius:'8px',boxShadow:'0 10px 34px #082f2c55'}},two.page);
    const glass=p2.cloneNode();
    glass.style.cssText='position:absolute;width:226%;top:-626%;left:-80%;height:2820%';
    lens.appendChild(glass);
    const tag=el('div',{style:{position:'absolute',top:(y-28)+'px',left:(x+46)+'px',padding:'9px 28px',background:'#e5f773',
      font:'700 26px "JetBrains Mono", "Noto Sans SC"',color:'#19382f',boxShadow:'0 4px 12px #0b2a242a',transform:'rotate(-3deg)'}});
    return {A,meta,before,after,one,two,tag,lens,x,y,w,h};
  },
  draw(c,t,s) {
    const {A,meta,before,after,one,two,tag,x,y,w,h}=s;
    const flip=smooth(4.98,5.88,t), focus=smooth(2.15,3.25,t), end=smooth(10.35,11.35,t);
    const second=t>=5.48, sceneNo=t<2.65?0:second?(t<10.75?2:3):1;
    const ink='#f8f5e8',lime='#e5f773',dim='#b7cfc2';
    const paint=(txt,xx,yy,size,col=ink,face='Noto Sans SC',weight=700,align='left',max=W)=>{
      c.textAlign=align;c.textBaseline='middle';c.fillStyle=col;c.font=weight+' '+size+'px "'+face+'", "Noto Sans SC"';
      c.fillText(txt,xx,yy,max);
    };
    function line(x1,y1,x2,y2,col,b=2) {
      c.strokeStyle=col;c.lineWidth=b;c.beginPath();c.moveTo(x1,y1);c.lineTo(x2,y2);c.stroke();
    }
    const bg=c.createLinearGradient(0,0,W,H);
    bg.addColorStop(0,'#245246');bg.addColorStop(.62,'#0a352f');bg.addColorStop(1,'#062321');
    c.fillStyle=bg;c.fillRect(0,0,W,H);
    // 细格与纸影只落在原件侧。
    c.save();c.beginPath();c.rect(0,114,LAND?1090:W,LAND?830:850);c.clip();
    for(let i=-64;i<W+H;i+=54) line(i+35*Math.sin(t*.3),0,i-H,H,'#d2e5ae0c',1.6);
    c.restore();
    [1,2].forEach(i=>{
      c.save();c.translate(x+w*.5,y+h*.5);c.rotate((i===1?.046:-.027)+.006*Math.sin(t*.8));
      c.fillStyle=i===1?'#9ba990':'#d3d6be';c.fillRect(-w/2,-h/2,w,h);c.restore();
    });
    const top=LAND?67:74;
    c.fillStyle=lime;c.fillRect(x,top-17,12,36);
    paint('研报核读',x+33,top,33);
    paint(meta.doc_id,x+217,top,24,dim,'JetBrains Mono');
    paint(second?'v1.1   /   '+(t<8.7?'表格复核':'已同步'):'v1.1   /   原文定位',W-x,top,25,lime,'JetBrains Mono',700,'right');
    line(x,top+42,W-x,top+42,'#dce5bc55');
    const turn=-1.45+.55*Math.sin(t*.8);
    one.page.style.transform='rotateZ('+turn+'deg) rotateY('+(-108*flip)+'deg)';
    one.page.style.opacity=String(1-smooth(.6,.86,flip));
    one.face.style.transform='translateY('+(-focus*5.2)+'%) scale('+(1+focus*.055)+')';
    two.page.style.transform='rotateZ('+(.9+.6*Math.sin(t*.7))+'deg) rotateY('+(6*(1-flip))+'deg)';
    two.face.style.transform='translateY('+(-end*17)+'%)';
    one.marks[0].style.clipPath='inset(0 '+((1-smooth(2.24,3.42,t))*100)+'% 0 0)';
    two.marks[0].style.clipPath='inset(0 '+((1-smooth(5.45,6.2,t))*100)+'% 0 0)';
    two.marks[0].style.opacity=String(1-end);
    two.marks[1].style.opacity=String(end);
    const mag=smooth(6.25,6.75,t)*(1-smooth(8.8,9.45,t));
    s.lens.style.opacity=String(mag);
    s.lens.style.transform='translateY('+(-96*(1-mag))+'px) scale('+(.62+mag*.38)+')';
    tag.textContent=['P.01   摘要','P.01   §1.1','P.02   表 3-1','P.02   §3.3'][sceneNo];
    // 编辑批注。降幅与原始回滚率使用不同的视觉层级，避免混为百分点。
    const start=[0,2.65,5.48,10.75][sceneNo];
    const arrive=eOutCubic(inv(start,start+.45,t));
    const left=LAND?1129:70, right=W-x, bw=right-left;
    c.save();c.translate(left,(LAND?176:995)+(1-arrive)*26);
    c.scale(bw/720,LAND?1:1.065);
    const head=['34% 的依据在哪？','第 1 页的关键发现','回滚率降幅修订','结论已同步'][sceneNo];
    paint(head,0,40,58,ink,'Noto Serif SC',900);
    line(0,108,720,108,'#aec3b751');
    const mono='JetBrains Mono';
    if(sceneNo===2) {
      const q=smooth(6.24,7.42,t);
      paint('v1.0  初稿',2,172,29,dim,mono);
      paint('v1.1  复核',380,172,29,lime,mono);
      paint(before,0,286,119,'#b1c5bc',mono);
      line(1,315,1+q*218,252,'#f48169',8);
      paint('→',258,286,72,dim);
      paint(after,365,283,185,lime,mono);
      line(370,389,370+q*337,389,lime,6);
      paint('季度生产变更回滚率',0,453,32);
      paint('6.8%  →  4.5%',720,453,40,ink,mono,700,'right');
      paint('缺陷拦截占比    /    §3.2',0,547,26,dim);
      let xx=0;
      [['门禁',74,lime],['灰度',21,'#6bd8bc'],['告警',5,'#f5aa7f']].forEach(([name,pct,col],i)=>{
        c.fillStyle=col;c.fillRect(xx,597,Math.max(0,pct*7.2-5)*smooth(5.72,6.65,t),34);
        paint(name+' '+pct+'%',i*248,680,28,col);
        xx+=pct*7.2;
      });
    } else {
      paint('季度生产变更回滚率降幅',0,174,33,dim);
      paint(after,0,366,255,lime,mono);
      const v=smooth(start+.08,start+1,t);
      c.save();c.translate(239,367);c.rotate(-.113);c.strokeStyle='#effccc';c.lineWidth=4;
      c.beginPath();c.ellipse(0,0,267,150,0,-.12,TAU*v-.12);c.stroke();c.restore();
      if(sceneNo===0){
        paint('从摘要追到原表',0,583,50,ink,'Noto Serif SC',900);
        paint('第 1 页  /  关键结论      →      第 2 页  /  修订依据',0,670,27,dim);
      } else if(sceneNo===1) {
        paint('42 个团队',0,574,53);paint('12 个月',380,574,53);
        paint('中位故障恢复时长缩短到 11 分钟',0,671,34,dim);
      } else {
        paint('复核口径覆盖完整 12 个月',0,565,41);
        paint('只适用于报告样本，不能据此承诺 SLA。',0,647,30,dim);
        paint('高合规场景仍需人工双签。',0,698,30,dim);
      }
    }
    c.restore();
    const cue=cueAt(A,t);
    if(cue)caption(c,cue.text,{y:H-(LAND?42:67),size:LAND?38:41,maxW:W-90,bg:'rgba(0,14,12,.64)',color:'#fff'});
    c.fillStyle=lime;c.fillRect(0,H-6,Math.round(W*t/15),6);
  },
});
