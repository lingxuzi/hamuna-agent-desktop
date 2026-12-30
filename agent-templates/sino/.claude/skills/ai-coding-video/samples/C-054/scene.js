// C-054 16-bit 像素 RPG：过桥开箱得到星石，遭遇史莱姆后选择魔法，星石划过夜空命中，金币跳出并结算升级。
// 风格提示词：用 90 年代主机 RPG 像素风格：内部分辨率 320×180 再整数倍放大，限定调色板，底部蓝色对话框逐字打出并带“哔哔”声，有战斗菜单、HP/MP 数值和存档点，镜头不动、场景靠切换，带回声的芯片音乐。
// 题材：游戏 · 适合：冒险故事
const RPG_HERO = [
  '.....HHHHHH.....', '....HHHHHHHH....', '...HHHHHHHHHH...', '...HHSSSSSSHH...', '...HSSSSSSSSH...', '...HSKSSSSKSH...', '...HSKSSSSKSH...', '....SSSSSSSS....', '.....SSSSSS.....',
  '....CCCCCCCC....', '...CBBBBBBBBC...', '..SCBBBYYBBBCS..', '..SCBBBBBBBBCS..', '..SCBBBBBBBBCS..', '...CBBBBBBBBC...', '....PPPPPPPP....', '....PPP..PPP....'];
const RPG_LEG = [['....PP....PP....', '....PP....PP....', '...KKK....KKK...'], ['...PP......PP...', '..PP........PP..', '.KKK........KKK.'], ['.....PP..PP.....', '.....PP..PP.....', '....KKK.KKK.....']];
const RPG_PAL = { H: '#7A3B12', S: '#F7C79A', K: '#1A1626', B: '#2F5BD6', Y: '#F2D03B', P: '#4A3A7A', C: '#C8323A', W: '#FFFFFF' };
scene({
  id: 'C-054', name: '16-bit 像素 RPG', dur: 7.5, still: 1.78,
  fonts: ["700 12px 'Noto Sans SC'", "8px 'Press Start 2P'"],
  text: '星石入手史莱姆出现！攻击魔法道具逃跑勇者被打倒了获得金币等级生命升级森林小径' ,
  init() { return { lo: LAND ? mk(320, 180) : mk(180, 320) }; },
  draw(ctx, t, s, f) {
    const g = s.lo.getContext('2d'), LW = s.lo.width, LH = s.lo.height;
    const px = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(Math.round(x), Math.round(y), w, h); };
    const spr = (rows, x, y, flip) => rows.forEach((r, j) => [...r].forEach((c, i) => { if (c !== '.') px(x + (flip ? r.length - 1 - i : i), y + j, 1, 1, RPG_PAL[c]); }));
    const hero = (x, y, step, flip) => spr([...RPG_HERO, ...RPG_LEG[step]], x, y, flip);
    const box = (x, y, w, h) => { px(x, y, w, h, '#FFFFFF'); px(x + 1, y + 1, w - 2, h - 2, '#9AA0B8'); for (let j = 0; j < h - 4; j++) px(x + 2, y + 2 + j, w - 4, 1, j < (h - 4) / 2 ? '#1E2E9E' : '#16247E'); };
    const say = (lines, x, y, t0) => { g.font = "700 12px 'Noto Sans SC'"; g.textBaseline = 'top'; g.fillStyle = '#FFFFFF'; let n = Math.max(0, Math.floor((t - t0) / .055)); lines.forEach((ln, i) => { const part = [...ln].slice(0, n).join(''); n -= [...ln].length; g.fillText(part, x, y + i * 16); }); return n >= 0; };
    const star=(x,y,size)=>{
      g.save();g.translate(Math.round(x),Math.round(y));g.scale(size,size);
      spr(['....Y....','...YWY...','...YWY...','YYYYYYYYY','.YYYYYYY.','..YYYYY..','..YY.YY..','.YY...YY.'], -4,-4,false);
      g.restore();
    };
    g.imageSmoothingEnabled = false;
    if (t < 2.8) {
      // —— 野外 ——
      for (let ty = 0; ty < LH; ty += 16) for (let tx = 0; tx < LW; tx += 16) {
        px(tx, ty, 16, 16, '#4CA84A');
        for (let k = 0; k < 5; k++) { const h = hash2(tx + k * 7, ty + k * 13); px(tx + Math.floor(h * 14), ty + Math.floor(hash1(h * 99 + k) * 14), 1, 2, '#2E7A36'); }
      }
      const py = LAND ? 96 : 150;
      for (let x = 0; x < LW; x += 16) { px(x, py, 16, 16, '#D9B26A'); px(x, py, 16, 1, '#B88A44'); px(x, py + 15, 16, 1, '#B88A44'); px(x + 5, py + 6, 2, 1, '#B88A44'); px(x + 11, py + 10, 1, 1, '#B88A44'); }
      const tree = (x, y) => { px(x + 10, y + 22, 6, 10, '#6B3A1A'); px(x + 10, y + 22, 2, 10, '#8A5230'); for (let j = 0; j < 28; j++) for (let i = 0; i < 28; i++) { const d = Math.hypot(i - 13.5, j - 13.5); if (d < 14) px(x - 1 + i, y + j - 2, 1, 1, d > 12.5 ? '#14502A' : (i + j) % 7 === 0 || (i < 11 && j < 10 && d < 11) ? '#3FA24E' : '#23753A'); } };
      (LAND ? [[20, 40], [60, 20], [250, 30], [290, 60], [30, 130], [270, 120], [140, 20]] : [[10, 40], [60, 20], [140, 60], [20, 190], [140, 190], [90, 80]]).forEach(([x, y]) => tree(x, y));
      // 流水、桥板、栏杆
      const river=LAND?88:34, rw=LAND?54:36;
      for(let y=0;y<LH;y++){
        const x=river+Math.round(6*Math.sin(y*.066));
        px(x-3,y,rw+6,1,'#29745a');px(x,y,rw,1,'#2a81d2');
        if(y%6===0)px(x+Math.floor(hash1(y)*.72*rw),y,8,1,'#77d2de');
      }
      for(let i=0;i<26;i++)px(river+4+hash1(i)*(rw-12),(i*21+f)%LH,5,1,'#bbf1ff');
      for(let x=river-9;x<river+rw+9;x+=6){
        px(x,py-4,6,25,'#613921');px(x,py-3,5,21,'#d09353');px(x,py-3,1,21,'#ffce87');
        if(x%12===((river-9)%12))px(x,py-9,4,8,'#85462c');
      }
      const cx=LAND?212:116, open=inv(1.13,1.43,t);
      const hx=Math.round(lerp(8,cx-38,inv(0,1.12,t)));
      g.save();g.translate(hx,py-17);g.scale(1.6,1.6);
      hero(0,0,t<1.12?1+((f>>2)%2):0,false);g.restore();
      // 有金色包角的箱子，开盖后星石从箱内飞入状态栏。
      const chest=(y,h)=>{
        px(cx-15,y,30,h,'#3c232b');px(cx-14,y+1,28,h-2,'#b5462e');
        for(const dx of [-13,9])px(cx+dx,y+1,4,h-2,'#ffbd3c');
      };
      chest(py,14);chest(py-10-open*7,10);
      px(cx-3,py-3,6,7,'#ffd755');px(cx-1,py,2,3,'#542349');
      if(open>0){
        const rise=smooth(1.18,1.61,t),fly=smooth(1.76,2.21,t);
        star(lerp(cx,LW-29,fly),lerp(py-7-rise*47,23,fly),1+rise-fly);
        for(let j=0;j<12;j++){
          const a=j*TAU/12+t*2;
          px(cx+Math.cos(a)*(12+rise*21),py-21-rise*24+Math.sin(a)*27,2,2,'#fff3ad');
        }
      }
      if(t<1.14){box(7,7,75,24);say(['森林小径'],15,12,-1)}
      else {box(7,7,86,24);say(['星石入手'],15,12,1.26)}
      if(t>=2.04){
        const x=LAND?LW-55:LW-23,y=py+7-22*Math.sin(inv(2.04,2.55,t)*Math.PI);
        for(let j=-14;j<4;j++){
          const w=Math.floor(Math.sqrt(255-j*j));px(x-w,y+j,w*2,1,j>0?'#205aaa':'#56c4ec');
        }
        px(x-7,y-9,3,6,'#252146');px(x+4,y-9,3,6,'#252146');
        px(hx+12,py-44,5,14,'white');px(hx+12,py-28,5,4,'white');
        box((LW-128)/2,py+33,128,27);say(['史莱姆出现！'],LW/2-42,py+39,1.96);
      }
      // 转场：横条交错滑入
      const tr = clamp((t - 2.45) / .35);
      if (tr > 0) for (let j = 0; j < LH; j += 6) { const w = Math.round(LW * tr * 1.2); (j / 6) % 2 ? px(0, j, w, 6, '#000') : px(LW - w, j, w, 6, '#000'); }
    } else {
      // —— 战斗 ——
      const bt = t - 2.8, bands = ['#1A0E3A', '#24145A', '#2E1E78', '#3A2A92', '#4A3AA6', '#5C4EBA'];
      for (let j = 0; j < LH; j++) px(0, j, LW, 1, bands[Math.min(5, Math.floor(j / (LAND ? 22 : 36)))]);
      const gy = LAND ? 112 : 196;
      for (let j = gy; j < LH; j++) px(0, j, LW, 1, (j - gy) % 6 < 3 ? '#2A6A3A' : '#235A32');
      for(let i=0;i<48;i++)px(hash1(31*i)*LW,hash1(i+800)*(gy-31),1+(i%2),1,(f+i)%14<6?'#fffac9':'#9381fa');
      for(let i=0;i<LW;i+=4){
        const h=10+Math.round(18*(1+Math.sin(i*.05))*.5);
        px(i,gy-h,4,h,'#212455');
      }
      // 敌人：像素团
      const ex = LAND ? 86 : 48, ey = gy - 21, gone = clamp((bt - 1.45) / .4) * 22, flick = bt > 1.02 && bt < 1.3 && (f >> 1) % 2;
      const health=1-inv(.95,1.24,bt);
      if (gone<22) {
        px(ex-29,ey-36,58,6,'#100f23');px(ex-28,ey-35,Math.round(56*health),4,health>.32?'#6deca0':'#ff745e');
      }
      g.save();g.translate(-ex,-ey);g.scale(2,2);
      if (!flick) for (let j = 0; j < 22; j++) { if (j < gone) continue; const yy = j - 11, ww = Math.round(Math.sqrt(Math.max(0, 1 - (yy / 11) ** 2)) * 17 * (1 + .06 * Math.sin(t * 8 + j * .2)) * (j > 11 ? 1.1 : 1)); for (let i = -ww; i < ww; i++) px(ex + i, ey + j - 11, 1, 1, i === -ww || i === ww - 1 || j === 0 ? '#1A1626' : i < -ww * .4 && j < 8 ? '#9CF0FF' : j > 15 ? '#1E7AB8' : '#36A2E0'); }
      if (!flick && gone < 8) { px(ex - 6, ey - 3, 3, 4, '#FFFFFF'); px(ex + 4, ey - 3, 3, 4, '#FFFFFF'); px(ex - 5, ey - 2, 2, 3, '#1A1626'); px(ex + 4, ey - 2, 2, 3, '#1A1626'); px(ex - 3, ey + 4, 7, 1, '#1A1626'); }
      g.restore();
      // 勇者施放开箱得到的星石，落点跟随精灵。
      if(bt>.49 && bt<1.44){
        const u=inv(.49,.95,bt);
        if(u<1)star(lerp(LAND?239:127,ex,u),lerp(gy-49,ey,u)-Math.sin(u*Math.PI)*41,2);
        else for(let k=0;k<13;k++){
          const a=k*TAU/13,r=inv(.95,1.44,bt)*65;
          star(ex+r*Math.cos(a),ey+r*Math.sin(a),1-r/69);
        }
      }
      const hx0 = LAND ? 240 : 128, hy0 = gy - 40, dash = clamp((bt - .7) / .2) - clamp((bt - 1.3) / .25);
      const hx = Math.round(lerp(hx0, hx0-16, dash));
      g.save(); g.translate(hx,hy0-Math.round(9*Math.sin(Math.PI*dash)));g.scale(2,2);
      hero(0,0,dash>0 && dash<1 ? 2 : 0,true); g.restore();
      if (bt > .9 && bt < 1.05) { g.strokeStyle = '#FFFFFF'; g.lineWidth = 2; g.beginPath(); g.arc(ex + 4, ey - 2, 32, -1.2 + (bt - .9) * 10, .2 + (bt - .9) * 10); g.stroke(); }
      // 伤害数字
      const dm = bt - .95; if (dm > 0 && dm < 1) { const jy = Math.round(-Math.abs(Math.sin(Math.min(dm, .5) * TAU)) * 10 * (1 - dm)); g.font = "8px 'Press Start 2P'"; g.textBaseline = 'top'; g.fillStyle = '#1A1626'; g.fillText('128', ex - 11, ey - 56 + jy); g.fillStyle = '#FFFFFF'; g.fillText('128', ex - 12, ey - 57 + jy); }
      // 菜单 / 状态
      const by = LAND ? 132 : 244, bh = LAND ? 43 : 68;
      if (bt < 2.02) {
        const mw = LAND ? 116 : 80;
        box(6, by, mw, bh);
        g.font = "700 12px 'Noto Sans SC'"; g.textBaseline = 'top'; g.fillStyle = '#FFFFFF';
        const CMD = ['攻击', '魔法', '道具', '逃跑'], cur = bt < .35 ? 2 : 1;
        CMD.forEach((c, i) => g.fillText(c, (LAND ? 22 + (i % 2) * 50 : 22) + 0, by + (LAND ? 8 + Math.floor(i / 2) * 18 : 5 + i * 15)));
        if (bt > .6 || (f >> 2) % 2) { const cx = LAND ? 12 + (cur % 2) * 50 : 12, cy = by + (LAND ? 11 + Math.floor(cur / 2) * 18 : 8 + cur * 15); px(cx, cy, 6, 6, '#FFFFFF'); px(cx + 1, cy + 1, 4, 4, '#F2D03B'); }
        const sx = 6 + mw + 4, sw = LW - sx - 6;
        box(sx, by, sw, bh);
        g.fillStyle = '#FFFFFF'; g.fillText('勇者', sx + 8, by + 7);
        g.font = "8px 'Press Start 2P'";
        const bar = (lab, v, mx, y, col) => { g.fillStyle = '#FFFFFF'; g.fillText(lab, sx + (LAND ? 52 : 8), y); const bw2 = LAND ? 60 : 46; px(sx + (LAND ? 72 : 28), y + 1, bw2, 6, '#0A0A20'); px(sx + (LAND ? 72 : 28), y + 1, Math.round(bw2 * v / mx), 6, col); g.fillText(String(v), sx + (LAND ? 136 : 8), y + (LAND ? 0 : 10)); };
        bar('HP', 132, 150, by + (LAND ? 9 : 26), '#4CE070'); bar('MP', bt<.72?24:16, 40, by + (LAND ? 25 : 45), '#4C9CF0');
      } else {
        box(6, by, LW - 12, bh);
        say(LAND ? ['史莱姆被打倒了！', '获得 12 金币。'] : ['史莱姆', '被打倒了！', '获得 12 金币。'], 16, by + 7, 2.8 + 2.02);
        const win=bt-2.02;
        for(let i=0;i<5;i++) {
          const phase=inv(i*.13,.66+i*.13,win), x=ex-28+i*14, y=ey-6-Math.round(26*Math.sin(phase*Math.PI)+phase*17);
          if (!phase) continue;
          const w=2+Math.round(3*Math.abs(Math.cos(phase*TAU)));
          px(x-w,y,2*w,11,'#a46b20');px(x-w+1,y,2*w-2,9,'#ffcd35');px(x-w+1,y+1,2,5,'#fff6a4');
        }
      }
      // 进场：从黑中拉开
      const op = clamp(bt / .25); if (op < 1) for (let j = 0; j < LH; j += 6) { const w = Math.round(LW * (1 - op)); (j / 6) % 2 ? px(0, j, w, 6, '#000') : px(LW - w, j, w, 6, '#000'); }
    }
    if(t>=5.79){
      const u=t-5.79, c=LW/2, y=LH/2, up=u>.64;
      px(0,0,LW,LH,'#171541');
      for(let i=0;i<56;i++){
        const a=i*2.4,r=(hash1(i)*208+u*53)%219;
        px(c+Math.cos(a)*r,y+Math.sin(a)*r,2,2,i%2?'#8c7efa':'#f1c844');
      }
      box(c-79,y-77,158,154);
      g.save();g.translate(c-62,y-32-9*Math.abs(Math.sin(u*6)));g.scale(3,3);hero(0,0,0,false);g.restore();
      g.textAlign='center';g.textBaseline='top';g.font="8px 'Press Start 2P'";g.fillStyle='#fff39b';
      g.fillText(up?'LEVEL UP!':'EXP + 24',c,y-62);
      g.fillStyle='#fff';g.fillText(up?'LV. 08':'LV. 07',c+32,y-28);g.fillText(up?'MAX 162':'MAX 150',c+32,y-9);
      g.fillStyle='#ffdf6e';g.fillText('+12 G',c+32,y+13);g.textAlign='left';
      px(c-63,y+44,126,9,'#111041');
      const xp=up?8*inv(.65,1.08,u):84+16*inv(0,.64,u);
      px(c-62,y+45,Math.round(1.24*xp),7,'#4ef6cb');
      if(up)for(let j=0;j<6;j++)star(c-62+25*j,y-39-6*Math.abs(Math.sin(u*6+j)),1);
    }
    ctx.imageSmoothingEnabled = false; ctx.drawImage(s.lo, 0, 0, W, H); ctx.imageSmoothingEnabled = true;
  }
});
