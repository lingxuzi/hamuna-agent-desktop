// C-061 1920 年代默片：绅士踩上香蕉皮，皮鞋特写切回飞帽的全景，字幕问帽子去了哪儿，路灯戴上礼帽眨眼致意。
scene({
  id: 'C-061', name: '1920 年代默片', dur: 6.5, still: 5.7,
  fonts: ["900 40px 'Noto Serif SC'", "700 40px 'Noto Serif SC'"],
  text: '我的帽子呢？',
  init() { return { scr: mk(880, LAND ? 660 : 1330) }; },          // 竖屏用高银幕：天和地都接长，人物还是原来大小
  draw(ctx, t, s, f) {
    const fr = Math.floor(t * 16), tt = fr / 16;
    ctx.fillStyle = '#0A0505'; ctx.fillRect(0, 0, W, H);
    // 构图：竖屏幕布从顶挂到底，高银幕占满中间，下面是舞台前沿；横屏幕布帷幔上移，银幕放大到 1.15 倍居中，两侧幕布加宽
    const sw = 880, sh = LAND ? 660 : 1330, oy = LAND ? 0 : 400, ex = sh - oy - 660, g = s.scr.getContext('2d');
    const P = LAND ? { k: 1.15, sx: (W - 880 * 1.15) / 2, sy: 225, vy: 60, cw: 300, cb: H } : { k: 1, sx: 100, sy: 215, vy: 60, cw: 150, cb: H - 190 };
    g.save(); g.translate((hash1(fr) - .5) * 6, (hash1(fr + 50) - .5) * 6 + oy);
    const hat=(x,y,scale,a)=>{
      g.save();g.translate(x,y);g.rotate(a);g.scale(scale,scale);
      g.fillStyle='#141210';g.fillRect(-33,-3,66,7);
      g.beginPath();g.ellipse(0,-2,23,24,0,Math.PI,TAU);g.fill();
      g.fillStyle='#696157';g.fillRect(-22,-10,44,5);g.restore();
    };
    if(tt>=1&&tt<1.6875){
      // 切到低机位，脚尖进画后才触到果皮。
      g.fillStyle='#B2AC9C';g.fillRect(-10,-10-oy,910,sh+30);
      g.fillStyle='#585347';g.fillRect(-10,431,900,241+ex);
      g.strokeStyle='#403C35';g.lineWidth=6;
      for(let x=-100;x<1100;x+=214){const q=1+ex/237;g.beginPath();g.moveTo(x,431);g.lineTo(x+(x*.9-440)*q,431+237*q);g.stroke()}
      g.fillStyle='#FDF1D0';
      g.fill(new Path2D('M530 448 Q482 392 535 347 L558 359 Q509 409 592 435 Q688 404 773 456 L691 477 Q610 449 576 456 Q511 508 404 482Z'));
      g.save();const u=inv(1,1.63,tt);
      g.translate(lerp(-260,389,u),446-114*Math.sin(u*Math.PI));g.rotate(-.34*Math.sin(Math.PI*u));
      g.fillStyle='#151413';g.fillRect(-92,-520-oy,191,396+oy);g.fillRect(-74,-156,125,105);
      g.fill(new Path2D('M-84 -154H62 Q81 -84 182 -93 Q302 -102 293 -5 L-91 -5Z'));
      g.fillStyle='#494639';g.fillRect(-90,-27,382,10);
      g.strokeStyle='#D7CDB5';g.lineWidth=8;
      for(let i=0;i<4;i++){g.beginPath();g.moveTo(60+i*18,-121+9*i);g.lineTo(38+i*20,-88+6*i);g.stroke()}
      g.restore();
    }else if(tt>=4.43){
      // 问号后的反打。路灯从远处地标变成戴帽的喜剧搭档。
      const u=inv(4.45,5.19,tt), blink=tt>=5.67&&tt<5.88;
      g.fillStyle='#aaa496';g.fillRect(-10,-10-oy,910,sh+30);
      for(let i=0;i<11;i++){
        const y=365+Math.floor(154*hash1(i+19));
        g.fillStyle='#706b62';g.fillRect(i*86-12,y,82,320+ex);
        g.fillStyle='#d0c5ae';for(let j=0;j<5+ex/44;j++)g.fillRect(i*86+6,y+15+44*j,26,26);
      }
      g.save();g.translate(440,392);g.rotate(.14*Math.sin(Math.PI*inv(5.2,5.67,tt)));
      g.fillStyle='#171512';g.fillRect(-22,82,44,322+ex);
      g.fill(new Path2D('M-149 -97H149L103 111H-103Z'));
      g.fillStyle='#fff2cc';g.fill(new Path2D('M-127 -80H127L86 89H-86Z'));
      g.fillStyle='#25231F';
      for(const x of [-50,50]){
        g.beginPath();g.ellipse(x,-17,11,blink&&x>0?2:23,0,0,TAU);g.fill();
      }
      g.strokeStyle='#25231F';g.lineWidth=10;g.beginPath();g.arc(0,11,37,.3,Math.PI-.3);g.stroke();
      hat(0,-96-(422+oy)*(1-u)+Math.sin(inv(5.19,5.55,tt)*Math.PI)*-37,5.5,(1-u)*TAU-.05);
      if(blink)for(let i=-1;i<=1;i++){
        g.beginPath();g.moveTo(151,-15+27*i);g.lineTo(217,-15+53*i);g.stroke();
      }
      g.restore();
      // 片尾虹膜收向眨眼的位置。
      if(tt>=5.97){
        g.fillStyle='#191815';g.beginPath();g.rect(-10,-10-oy,900,sh+30);
        g.arc(490,366,lerp(LAND?706:1000,74,smooth(5.97,6.49,tt)),0,TAU,true);g.fill('evenodd');
      }
    }else if (tt < 3.12) {
      const sk = g.createLinearGradient(0, -oy, 0, 660); sk.addColorStop(0, '#D8D2C4'); sk.addColorStop(1, '#A8A294'); g.fillStyle = sk; g.fillRect(-10, -10 - oy, sw + 20, sh + 30);
      g.fillStyle = '#6E6A60'; [[40, 180, 140, 330], [200, 120, 120, 390], [340, 220, 160, 290], [560, 150, 130, 360], [700, 200, 170, 310]].forEach(([x, y, w, h]) => { g.fillRect(x, y, w, h); g.fillStyle = '#8E8A80'; for (let yy = y + 20; yy < y + h - 40; yy += 50) for (let xx = x + 16; xx < x + w - 20; xx += 36) g.fillRect(xx, yy, 18, 26); g.fillStyle = '#6E6A60'; });
      g.fillStyle = '#4A463E'; g.fillRect(-10, 510, sw + 20, 160 + ex);
      g.fillStyle = '#2A2824'; g.fillRect(700, 250, 10, 270); g.beginPath(); g.moveTo(680, 250); g.lineTo(730, 250); g.lineTo(720, 225); g.lineTo(690, 225); g.fill();
      // banana peel
      g.fillStyle = '#E8E2D0'; g.beginPath(); g.ellipse(520,530,30,8,0,0,TAU);g.fill();
      g.strokeStyle='#eee6d4';g.lineWidth=9;g.beginPath();g.moveTo(520,530);g.quadraticCurveTo(498,510,508,496);g.stroke();
      // the gentleman
      const slip=eOutCubic(inv(1.63,2,tt)), sit=smooth(2.43,2.95,tt);
      const mx=lerp(104,520,inv(0,1.63,tt))+76*slip;
      g.save(); g.translate(mx,520-slip*18+sit*46-60*Math.sin(Math.PI*slip)+Math.abs(Math.sin(tt*12))*6*(1-slip));
      g.rotate(-slip*1.65+sit*.47); g.fillStyle='#141210';g.strokeStyle='#141210';g.lineCap='round';
      const lg=Math.sin(tt*12)*.5*(1-slip)+.24*slip;
      g.lineWidth = 14; g.beginPath(); g.moveTo(0, -80); g.lineTo(Math.sin(lg) * 70, 0); g.moveTo(0, -80); g.lineTo(-Math.sin(lg) * 70, 0); g.stroke();
      g.beginPath(); g.moveTo(-26, -200); g.lineTo(26, -200); g.lineTo(34, -70); g.lineTo(-34, -70); g.closePath(); g.fill();
      g.fillStyle = '#E4DED0'; g.beginPath(); g.arc(0, -226, 24, 0, TAU); g.fill(); g.fillStyle = '#141210'; g.beginPath();g.ellipse(12,-230,3,(tt>=3.06&&tt<3.21)?1:5,0,0,TAU);g.fill();
      g.fillRect(4,-216,15,4);
      if(!slip)hat(0,-250,1,0);
      g.lineWidth = 6; g.beginPath(); g.moveTo(24, -150); g.lineTo(60, -40 + slip * -80); g.stroke(); g.restore();
      if(slip){
        const u=inv(1.65,2.85,tt);
        hat(521+191*u,264-(441+oy)*u,1+u*1.2,u*TAU*1.4);
      }
      if (slip > .3 && tt<2.45) { g.fillStyle = '#141210'; for (let k = 0; k < 3; k++) g.fillRect(560 + k * 30 - 30, 400 - k * 20, 6, 30); }
    } else {
      g.translate(0, -oy); g.fillStyle = '#0B0A09'; g.fillRect(-10, -10, sw + 20, sh + 20); g.strokeStyle = '#E8E0CC'; g.lineWidth = 4; g.strokeRect(40, 40, sw - 80, sh - 80); g.lineWidth = 1.5; g.strokeRect(56, 56, sw - 112, sh - 112);
      [[40, 40], [sw - 40, 40], [40, sh - 40], [sw - 40, sh - 40]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 18, 0, TAU); g.stroke(); });
      g.translate(0, (sh - 660) / 2); g.fillStyle = '#EDE6D2'; g.textAlign = 'center'; g.font = "900 84px 'Noto Serif SC'"; g.fillText('我的帽子呢？', sw/2, 369);
      g.strokeStyle='#f9efd8';g.lineWidth=3;g.strokeRect(379,135,122,78);
      g.fillStyle='#e8e0cc';g.fillRect(402,174,76,8);g.beginPath();
      g.ellipse(440,171,26,23,0,Math.PI,TAU);g.fill();
      g.textAlign='left';
    }
    g.restore();
    g.save(); g.globalCompositeOperation = 'multiply'; g.fillStyle = '#EADBB8'; g.fillRect(0, 0, sw, sh); g.restore();
    g.save(); g.globalAlpha = .6; g.drawImage(GRAINS.length ? GRAINS[fr % 6] : makeGrain(10, 10, .1, 1), 0, 0, sw, sh); g.restore();
    const R = mulberry32(fr * 31); for (let k = 0; k < 2; k++) if (R() < .7) { g.fillStyle = 'rgba(250,245,230,.5)'; g.fillRect(R() * sw, 0, 2, sh); }
    for (let k = 0; k < 6; k++) { g.fillStyle = 'rgba(0,0,0,.7)'; g.beginPath(); g.arc(R() * sw, R() * sh, 1 + R() * 4, 0, TAU); g.fill(); }
    const vg = g.createRadialGradient(sw / 2, sh / 2, LAND ? 200 : 380, sw / 2, sh / 2, LAND ? 560 : 860); vg.addColorStop(0, 'rgba(0,0,0,0)'); vg.addColorStop(1, 'rgba(0,0,0,.85)'); g.fillStyle = vg; g.fillRect(0, 0, sw, sh);
    g.fillStyle = `rgba(255,250,235,${hash1(fr * 3) * .1})`; g.fillRect(0, 0, sw, sh);
    ctx.drawImage(s.scr, P.sx, P.sy, sw * P.k, sh * P.k);
    if (!LAND) {                                              // 舞台前沿：木板、金边、一排脚灯
      const y0 = H - 260; ctx.fillStyle = '#1C0C09'; ctx.fillRect(0, y0, W, 260);
      const fg = ctx.createLinearGradient(0, y0, 0, y0 + 90); fg.addColorStop(0, 'rgba(255,214,140,.20)'); fg.addColorStop(1, 'rgba(255,214,140,0)'); ctx.fillStyle = fg; ctx.fillRect(0, y0, W, 90);
      ctx.fillStyle = '#4A1712'; ctx.fillRect(0, H - 170, W, 170); ctx.fillStyle = '#D4A94A'; ctx.fillRect(0, H - 170, W, 10); ctx.fillRect(0, H - 26, W, 6);
      for (let k = 0; k < 9; k++) {
        const x = 60 + k * 120, a = .75 + .25 * hash1(fr + k * 7), lg = ctx.createRadialGradient(x, H - 178, 0, x, H - 178, 90);
        lg.addColorStop(0, `rgba(255,226,160,${.55 * a})`); lg.addColorStop(1, 'rgba(255,190,100,0)'); ctx.fillStyle = lg; ctx.fillRect(x - 90, H - 268, 180, 180);
        ctx.fillStyle = '#FFE9BC'; ctx.beginPath(); ctx.arc(x, H - 172, 16, Math.PI, TAU); ctx.fill();
        ctx.strokeStyle = '#6E241B'; ctx.lineWidth = 4; ctx.strokeRect(x - 44, H - 138, 88, 88);
      }
    }
    // velvet curtains
    const curtain = (x0, w, dir) => { const cg = ctx.createLinearGradient(x0, 0, x0 + w, 0); for (let k = 0; k <= 8; k++) cg.addColorStop(k / 8, k % 2 ? '#5E0A12' : '#9E1A24'); ctx.fillStyle = cg; ctx.beginPath(); ctx.moveTo(x0, P.vy + 10); ctx.lineTo(x0 + w, P.vy + 10); ctx.quadraticCurveTo(x0 + w - dir * 40, (P.vy + P.cb) / 2, x0 + w + dir * 20, P.cb); ctx.lineTo(x0, P.cb); ctx.fill(); };
    ctx.save(); ctx.translate(W, 0); ctx.scale(-1, 1); curtain(0, P.cw, 1); ctx.restore(); curtain(0, P.cw, 1);
    ctx.fillStyle = '#7A121B'; ctx.fillRect(0, P.vy, W, 110); ctx.fillStyle = '#9E1A24'; for (let x = 0; x < W; x += 90) { ctx.beginPath(); ctx.arc(x + 45, P.vy + 110, 45, 0, Math.PI); ctx.fill(); }
    ctx.fillStyle = '#D4A94A'; ctx.fillRect(0, P.vy, W, 10);
    for (let x = 0; x < W; x += 30) { ctx.fillStyle = '#D4A94A'; ctx.fillRect(x + 12, P.vy + 155, 6, 16); }
  }
});
