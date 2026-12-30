// T-045 社区书店年度小结：Canvas 2D 画出墨绿门脸、暖黄灯和收银台上的橘猫，读 assets/data.csv 的年度数字，用格子日历、书架书脊、会员小人、围坐听故事的一圈人和漂流书架逐镜画出来，数字跟着动画往上数
// 素材：数据（本样片自编的书店年度数据 CSV）；配乐、音效 CC0（出处见 assets.json）
const BT = 0.8541;                                    // 配乐一拍（70 BPM），分镜切点落在拍上
const CUTS45 = [0, 4 * BT, 9 * BT, 14 * BT, 19 * BT, 23 * BT, 27 * BT, 25];
const COL45 = {
  paper: '#F3EAD7', ink: '#2B2722', soft: '#6B6152', green: '#1E4A3B', green2: '#2C6A52', deep: '#163829',
  yellow: '#F2B940', warm: '#FFD98A', cat: '#E2843A', grey: '#D3C7AE', night: '#142530', wood: '#8A5A3B',
};
const SERIF = "'Noto Serif SC'", SANS = "'Noto Sans SC'";
const fmt = n => Math.round(n).toLocaleString('en-US');
const TXT = '%·—→、一上不业两个中乐书买了事亮亲人今从以们会位体例侧便值像光免全共内几出分切到前办动区单卖占卡历原去反口台右同后吸员呼和售回固图在场坊块墙增墨壁处备复大天头好子字定宽小尾居左巴带帧年底店度开张往得微忙总慢扫报抬拍拐招拿按捐换据排推收故效数文斜新日旧时明星春是晃暖最月有本材条来架标样根格栽棚楼橘橱次歇段每比民波注活流浪浮漂灯灰点片版牌猫率现玻璃用画的盆盘目眼着睁睡社票种窗第签算类素纹线结绘绿编脊脸自色节营落行街补被见角订读账购费走跟身转轻边过近返还这进逐道遮邻配里量银销镜门闪间阳面音项题颜飞高黄％（），：；';

scene({
  id: 'T-045', name: '拐角书店的这一年', dur: 25, still: 9.6,
  fonts: [`900 40px ${SERIF}`, `700 40px ${SERIF}`, `400 40px ${SANS}`, `700 40px ${SANS}`, `900 40px ${SANS}`],
  text: TXT,
  async init() {
    const rows = parseCSV(await loadText('data.csv'));
    const D = {}, N = {};
    for (const r of rows) { D[r['项目']] = r['数值']; N[r['项目']] = String(r['备注'] || ''); }
    const paper = makePaper('#F3EAD7', { grain: 10, fiber: .35, blot: 6, seed: 4 });
    // 书架书脊：宽、高、颜色固定种子
    const R = mulberry32(11), spines = [];
    const muted = ['#7C8E7A', '#B4876A', '#8D7FA0', '#6F8FA6', '#C2A15E', '#9A6B5C', '#5E7D6E', '#A99A82'];
    for (let i = 0; i < 96; i++) spines.push({ w: .78 + R() * .3, h: .72 + R() * .26, c: muted[Math.floor(R() * muted.length)] });
    // 窗里书架的书脊、楼上亮着的窗
    const R2 = mulberry32(5), shelfBooks = [];
    for (let i = 0; i < 60; i++) shelfBooks.push({ w: 10 + R2() * 9, h: 34 + R2() * 22, c: muted[Math.floor(R2() * muted.length)] });
    const dust = [];
    const R3 = mulberry32(21);
    for (let i = 0; i < 40; i++) dust.push({ x: R3(), y: R3(), r: .5 + R3(), sp: .2 + R3() * .5, ph: R3() * TAU });
    return { D, N, paper, spines, shelfBooks, dust };
  },
  draw(ctx, t, s) {
    const u = SHORT / 1080;
    let i = 0; while (i < CUTS45.length - 2 && t >= CUTS45[i + 1]) i++;
    const lt = t - CUTS45[i];
    // 转场：斜切的墨绿色带从左扫到右，带子左边是新分镜、右边是上一分镜的最后一帧
    const TR = .5;
    if (i > 0 && lt < TR) {
      const p = eInOutCubic(lt / TR), sk = H * .35;
      const ex = lerp(-sk - 80 * u, W + 80 * u, p);
      drawShot(ctx, i - 1, CUTS45[i] - CUTS45[i - 1], t, s, u);
      ctx.save(); ctx.beginPath(); ctx.moveTo(-10, -10); ctx.lineTo(ex + sk, -10); ctx.lineTo(ex, H + 10); ctx.lineTo(-10, H + 10); ctx.closePath(); ctx.clip();
      drawShot(ctx, i, lt, t, s, u); ctx.restore();
      const band = (x0, w, c) => { ctx.fillStyle = c; ctx.beginPath(); ctx.moveTo(x0 + sk, -10); ctx.lineTo(x0 + sk + w, -10); ctx.lineTo(x0 + w, H + 10); ctx.lineTo(x0, H + 10); ctx.closePath(); ctx.fill(); };
      band(ex - 70 * u, 70 * u, COL45.green); band(ex, 16 * u, COL45.yellow);
    } else drawShot(ctx, i, lt, t, s, u);
  },
});

function drawShot(ctx, i, lt, t, s, u) {
  const dur = CUTS45[i + 1] - CUTS45[i];
  ctx.save();
  if (i === 0 || i === 6) {
    shotStore(ctx, i, lt, t, s, u, dur);
  } else {
    ctx.drawImage(s.paper, 0, 0, W, H);
    // 镜头慢慢推近一点
    const z = 1 + .025 * lt / dur;
    ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
    [null, shotDays, shotBooks, shotMembers, shotEvents, shotDrift][i](ctx, lt, t, s, u);
  }
  ctx.restore();
}

// ---------- 排版 ----------
function layout(u) {
  return LAND
    ? { tx: W * .07, ty: H * .3, tw: W * .4, big: 170 * u, ga: [W * .5, H * .14, W * .44, H * .72] }
    : { tx: W * .08, ty: H * .12, tw: W * .84, big: 180 * u, ga: [W * .06, H * .455, W * .88, H * .42] };
}
function appear(lt, t0, d = .45) { return eOutCubic(inv(t0, t0 + d, lt)); }
function withFade(ctx, a, dy, fn) { if (a <= 0) return; ctx.save(); ctx.globalAlpha *= a; ctx.translate(0, dy); fn(); ctx.restore(); }
// 一行里几段不同字体颜色：[[文字, 字体, 颜色], …]
function rich(ctx, segs, x, y) {
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  for (const [str, font, c] of segs) { ctx.font = font; ctx.fillStyle = c; ctx.fillText(str, x, y); x += ctx.measureText(str).width; }
  return x;
}
// 左上的文字块：小标题、大数字（往上数）、单位，返回大数字底线的 y
function statBlock(ctx, L, u, lt, kicker, value, unit, c0, c1) {
  const fs = 46 * u;
  withFade(ctx, appear(lt, .1), (1 - appear(lt, .1)) * 20 * u, () => {
    ctx.fillStyle = COL45.green2; ctx.fillRect(L.tx, L.ty - fs * .78, 8 * u, fs * .9);
    rich(ctx, [[kicker, `700 ${fs}px ${SANS}`, COL45.green2]], L.tx + 24 * u, L.ty);
  });
  const by = L.ty + L.big * 1.05;
  const p = eOutCubic(inv(c0, c1, lt));
  withFade(ctx, appear(lt, c0 - .1, .3), 0, () => {
    const pop = 1 + .06 * Math.max(0, 1 - Math.abs(lt - c1) / .18) ;
    ctx.save(); ctx.translate(L.tx, by); ctx.scale(pop, pop);
    rich(ctx, [[fmt(value * p), `900 ${L.big}px ${SERIF}`, COL45.ink], [' ' + unit, `700 ${L.big * .38}px ${SERIF}`, COL45.ink]], 0, 0);
    ctx.restore();
  });
  return by;
}
function line(ctx, L, u, lt, t0, y, segs) {
  const a = appear(lt, t0);
  withFade(ctx, a, (1 - a) * 18 * u, () => rich(ctx, segs, L.tx, y));
}
const F = (w, px, fam = SANS) => `${w} ${px}px ${fam}`;

// ---------- 分镜 1、7：门脸 ----------
function shotStore(ctx, i, lt, t, s, u, dur) {
  const end = i === 6;
  const g = ctx.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#0F1E28'); g.addColorStop(1, '#2A3E44');
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // 星星微微闪
  for (let k = 0; k < 50; k++) {
    const x = hash1(k * 3 + 1) * W, y = hash1(k * 7 + 2) * H * .5, a = .25 + .35 * (.5 + .5 * Math.sin(t * 1.6 + k));
    ctx.fillStyle = `rgba(255,240,200,${a})`; ctx.fillRect(x, y, 2.4 * u, 2.4 * u);
  }
  const z = 1 + .04 * lt / dur;
  const S = LAND ? H * .8 / 1000 * z : W * .9 / 1270 * z;
  const cx = LAND ? W * .7 : W * .5 - 55 * S, by = LAND ? H * .87 : H * .86;
  const light = end ? 1 : smooth(.15, .7, lt);
  // 人行道
  ctx.fillStyle = '#3B4848'; ctx.fillRect(0, by, W, H - by);
  ctx.fillStyle = 'rgba(255,255,255,.06)'; for (let x = 0; x < W; x += 120 * u) ctx.fillRect(x, by, 3 * u, H - by);
  const glow = ctx.createRadialGradient(cx - 120 * S, by, 10, cx - 120 * S, by, 700 * S);
  glow.addColorStop(0, `rgba(255,200,110,${.45 * light})`); glow.addColorStop(1, 'rgba(255,200,110,0)');
  ctx.fillStyle = glow; ctx.fillRect(0, by - 400 * S, W, H);
  storefront(ctx, cx, by, S, t, light, end ? smooth(.4, 1.0, lt) : 0, s);
  // 浮在暖光里的小光点
  for (const d of s.dust) {
    const x = cx + (d.x - .5) * 1300 * S + Math.sin(t * d.sp + d.ph) * 20 * u;
    const y = by - ((d.y + t * .02 * d.sp) % 1) * 900 * S;
    ctx.fillStyle = `rgba(255,220,150,${.35 * light})`; ctx.beginPath(); ctx.arc(x, y, d.r * 2.2 * u, 0, TAU); ctx.fill();
  }
  // 文字
  ctx.textBaseline = 'alphabetic';
  if (!end) {
    const big = (LAND ? 150 : 160) * u, sub = 48 * u;
    const a1 = appear(lt, .25, .5), a2 = appear(lt, .55, .5), a3 = appear(lt, 1.0, .5);
    if (LAND) {
      const x = W * .065, y = H * .36;
      withFade(ctx, a1, (1 - a1) * 30 * u, () => rich(ctx, [['拐角书店', F(900, big, SERIF), COL45.warm]], x, y));
      withFade(ctx, a2, (1 - a2) * 30 * u, () => rich(ctx, [['这一年', F(900, big, SERIF), '#FFF4DE']], x, y + big * 1.2));
      withFade(ctx, a3, (1 - a3) * 20 * u, () => rich(ctx, [['年底了，跟街坊们报个账', F(400, sub), 'rgba(255,244,222,.85)']], x + 4 * u, y + big * 1.2 + sub * 2.1));
    } else {
      ctx.save(); ctx.textAlign = 'center';
      const cxT = W / 2, y = H * .2;
      const ctr = (a, str, font, c, yy) => withFade(ctx, a, (1 - a) * 30 * u, () => { ctx.font = font; ctx.fillStyle = c; ctx.fillText(str, cxT, yy); });
      ctr(a1, '拐角书店', F(900, big, SERIF), COL45.warm, y);
      ctr(a2, '这一年', F(900, big, SERIF), '#FFF4DE', y + big * 1.2);
      ctr(a3, '年底了，跟街坊们报个账', F(400, sub), 'rgba(255,244,222,.85)', y + big * 1.2 + sub * 2.1);
      ctx.restore();
    }
  } else {
    const big = (LAND ? 100 : 120) * u, sub = 48 * u;
    const a1 = appear(lt, .2, .5), a2 = appear(lt, .45, .5), a3 = appear(lt, .75, .5);
    const l1 = '明年，', l2 = '还在这个拐角', l3 = '—— 拐角书店';
    if (LAND) {
      const x = W * .065, y = H * .4;
      withFade(ctx, a1, (1 - a1) * 30 * u, () => rich(ctx, [[l1, F(900, big, SERIF), '#FFF4DE']], x, y));
      withFade(ctx, a2, (1 - a2) * 30 * u, () => rich(ctx, [[l2, F(900, big, SERIF), COL45.warm]], x, y + big * 1.25));
      withFade(ctx, a3, (1 - a3) * 20 * u, () => rich(ctx, [[l3, F(400, sub), 'rgba(255,244,222,.85)']], x + 4 * u, y + big * 1.25 + sub * 2.2));
    } else {
      ctx.save(); ctx.textAlign = 'center';
      const cxT = W / 2, y = H * .2;
      const ctr = (a, str, font, c, yy) => withFade(ctx, a, (1 - a) * 30 * u, () => { ctx.font = font; ctx.fillStyle = c; ctx.fillText(str, cxT, yy); });
      ctr(a1, l1.replace('，', ''), F(900, big, SERIF), '#FFF4DE', y);
      ctr(a2, l2, F(900, big, SERIF), COL45.warm, y + big * 1.25);
      ctr(a3, l3, F(400, sub), 'rgba(255,244,222,.85)', y + big * 1.25 + sub * 2.2);
      ctx.restore();
    }
  }
  vignette(ctx, .35, .5);
}

// 门脸：原点在门脸底边中点，单位 S 像素；楼上是居民楼
function storefront(ctx, cx, by, S, t, light, wake, s) {
  ctx.save(); ctx.translate(cx, by); ctx.scale(S, S);
  // 拐角的侧墙
  ctx.fillStyle = '#7E7058'; ctx.beginPath(); ctx.moveTo(560, -1000); ctx.lineTo(690, -960); ctx.lineTo(690, 0); ctx.lineTo(560, 0); ctx.fill();
  ctx.fillStyle = '#123026'; ctx.beginPath(); ctx.moveTo(560, -440); ctx.lineTo(690, -425); ctx.lineTo(690, 0); ctx.lineTo(560, 0); ctx.fill();
  // 楼上墙面和窗
  ctx.fillStyle = '#CDBB98'; ctx.fillRect(-580, -1000, 1140, 570);
  for (let fl = 0; fl < 2; fl++) for (let k = 0; k < 4; k++) {
    const x = -470 + k * 260, y = -950 + fl * 270, on = hash2(fl, k) > .45;
    ctx.fillStyle = '#5E5240'; ctx.fillRect(x - 6, y - 6, 172, 182);
    const fl2 = on ? .75 + .1 * Math.sin(t * .9 + k + fl) : 0;
    ctx.fillStyle = on ? `rgba(255,${200 + 20 * fl2 | 0},120,${fl2})` : '#2D3A40'; ctx.fillRect(x, y, 160, 170);
    ctx.fillStyle = '#5E5240'; ctx.fillRect(x + 77, y, 6, 170); ctx.fillRect(x, y + 82, 160, 6);
  }
  // 一楼墨绿门脸
  ctx.fillStyle = COL45.green; ctx.fillRect(-580, -440, 1140, 440);
  // 招牌
  ctx.fillStyle = COL45.deep; rr(ctx, -440, -425, 880, 100, 10); ctx.fill();
  ctx.strokeStyle = 'rgba(242,185,64,.6)'; ctx.lineWidth = 4; rr(ctx, -428, -413, 856, 76, 6); ctx.stroke();
  ctx.font = `900 64px ${SERIF}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.shadowColor = `rgba(255,200,90,${.8 * light})`; ctx.shadowBlur = 24 * light;
  ctx.fillStyle = light > .05 ? `rgb(${lerp(120, 255, light) | 0},${lerp(100, 217, light) | 0},${lerp(60, 138, light) | 0})` : '#7A6A3E';
  ctx.letterSpacing = '18px'; ctx.fillText('拐角书店', 9, -373); ctx.letterSpacing = '0px';
  ctx.shadowBlur = 0;
  // 遮阳棚：条纹、波浪边，轻轻晃
  const sw = Math.sin(t * 1.3) * 2;
  for (let k = 0; k < 18; k++) {
    const x = -540 + k * 60;
    ctx.fillStyle = k % 2 ? '#EFE3C8' : COL45.green2;
    ctx.beginPath(); ctx.moveTo(x, -315); ctx.lineTo(x + 60, -315); ctx.lineTo(x + 60 + sw, -270); ctx.arc(x + 30 + sw, -270, 30, 0, Math.PI); ctx.closePath(); ctx.fill();
  }
  // 橱窗
  const wx = -480, wy = -250, ww = 560, wh = 220;
  ctx.fillStyle = '#0E1F1A'; ctx.fillRect(wx - 14, wy - 14, ww + 28, wh + 28);
  const wg = ctx.createLinearGradient(0, wy, 0, wy + wh);
  wg.addColorStop(0, `rgb(${lerp(40, 255, light) | 0},${lerp(52, 214, light) | 0},${lerp(52, 140, light) | 0})`);
  wg.addColorStop(1, `rgb(${lerp(30, 240, light) | 0},${lerp(40, 170, light) | 0},${lerp(40, 90, light) | 0})`);
  ctx.fillStyle = wg; ctx.fillRect(wx, wy, ww, wh);
  ctx.save(); ctx.beginPath(); ctx.rect(wx, wy, ww, wh); ctx.clip();
  // 窗里的书架
  ctx.globalAlpha = .35 + .5 * light;
  for (let row = 0; row < 2; row++) {
    let x = wx + 16; const yb = wy + 70 + row * 70;
    ctx.fillStyle = '#6B4A30'; ctx.fillRect(wx, yb, ww, 6);
    for (const b of s.shelfBooks.slice(row * 30, row * 30 + 30)) { if (x > wx + ww - 20) break; ctx.fillStyle = b.c; ctx.fillRect(x, yb - b.h * .9, b.w, b.h * .9); x += b.w + 2; }
  }
  ctx.globalAlpha = 1;
  // 收银台和橘猫
  ctx.fillStyle = '#6B4128'; ctx.fillRect(wx + 300, wy + 170, 260, 60);
  ctx.fillStyle = '#7E5034'; ctx.fillRect(wx + 290, wy + 162, 280, 12);
  cat(ctx, wx + 420, wy + 162, t, wake);
  // 玻璃反光
  ctx.fillStyle = 'rgba(255,255,255,.08)'; ctx.beginPath(); ctx.moveTo(wx + 60, wy); ctx.lineTo(wx + 140, wy); ctx.lineTo(wx + 40, wy + wh); ctx.lineTo(wx - 40, wy + wh); ctx.fill();
  ctx.restore();
  ctx.strokeStyle = '#0E1F1A'; ctx.lineWidth = 8; ctx.beginPath(); ctx.moveTo(wx + ww / 2, wy); ctx.lineTo(wx + ww / 2, wy + wh); ctx.stroke();
  // 门
  ctx.fillStyle = '#0E1F1A'; ctx.fillRect(160, -262, 250, 262);
  ctx.fillStyle = '#5A3A26'; ctx.fillRect(172, -250, 226, 250);
  ctx.fillStyle = `rgb(${lerp(40, 255, light) | 0},${lerp(52, 205, light) | 0},${lerp(52, 125, light) | 0})`; ctx.fillRect(194, -228, 182, 120);
  ctx.fillStyle = '#D9B35A'; ctx.beginPath(); ctx.arc(370, -110, 9, 0, TAU); ctx.fill();
  // 门边壁灯
  ctx.fillStyle = '#222'; ctx.fillRect(440, -230, 10, 40);
  const lg = ctx.createRadialGradient(470, -180, 2, 470, -180, 120);
  lg.addColorStop(0, `rgba(255,214,130,${.9 * light})`); lg.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = lg; ctx.beginPath(); ctx.arc(470, -180, 120, 0, TAU); ctx.fill();
  ctx.fillStyle = light > .3 ? '#FFE6A8' : '#6A6550'; ctx.beginPath(); ctx.arc(470, -180, 16, 0, TAU); ctx.fill();
  // 门口盆栽
  ctx.fillStyle = '#9B5B3A'; ctx.beginPath(); ctx.moveTo(470, -70); ctx.lineTo(540, -70); ctx.lineTo(528, 0); ctx.lineTo(482, 0); ctx.fill();
  ctx.fillStyle = '#3E7A4E';
  for (let k = 0; k < 7; k++) { const a = -Math.PI / 2 + (k - 3) * .38 + Math.sin(t * 1.1 + k) * .04; ctx.beginPath(); ctx.ellipse(505 + Math.cos(a) * 50, -70 + Math.sin(a) * 50, 34, 13, a, 0, TAU); ctx.fill(); }
  ctx.restore();
}

// 收银台上的橘猫：原点在台面中间；wake 0 睡着 → 1 抬头睁眼
function cat(ctx, x, y, t, wake) {
  ctx.save(); ctx.translate(x, y);
  const br = 1 + .03 * Math.sin(t * 2.2);              // 呼吸
  // 尾巴
  const tw = Math.sin(t * 2.4) * .5;
  ctx.strokeStyle = COL45.cat; ctx.lineWidth = 13; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-58, -12); ctx.quadraticCurveTo(-110, -10, -105 + tw * 25, -50 - tw * 10); ctx.stroke();
  // 身子
  ctx.fillStyle = COL45.cat; ctx.beginPath(); ctx.ellipse(-5, -30 * br, 68, 32 * br, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(160,80,30,.6)'; ctx.lineWidth = 5;
  for (let k = 0; k < 3; k++) { ctx.beginPath(); ctx.arc(-25 + k * 20, -30, 26, -2.1, -1.2); ctx.stroke(); }
  // 头
  const hy = lerp(-36, -62, wake), hx = 58;
  ctx.fillStyle = COL45.cat; ctx.beginPath(); ctx.arc(hx, hy, 28, 0, TAU); ctx.fill();
  for (const sx of [-1, 1]) { ctx.beginPath(); ctx.moveTo(hx + sx * 8, hy - 22); ctx.lineTo(hx + sx * 24, hy - 44); ctx.lineTo(hx + sx * 27, hy - 12); ctx.fill(); }
  ctx.strokeStyle = '#3A2418'; ctx.lineWidth = 3.5; ctx.lineCap = 'round';
  for (const sx of [-1, 1]) {
    ctx.beginPath();
    if (wake < .5) ctx.arc(hx + sx * 11, hy + 1, 6, .3, Math.PI - .3);
    else { ctx.fillStyle = '#3A2418'; ctx.ellipse(hx + sx * 11, hy, 3.5, 6 * (1 - .9 * (Math.sin(t * 3) > .97)), 0, 0, TAU); ctx.fill(); }
    ctx.stroke();
  }
  ctx.fillStyle = '#C76A5A'; ctx.beginPath(); ctx.arc(hx, hy + 10, 3.5, 0, TAU); ctx.fill();
  ctx.restore();
}

// ---------- 分镜 2：开门的天数 ----------
function shotDays(ctx, lt, t, s, u) {
  const L = layout(u), D = s.D;
  const days = D['全年营业天数'], total = 365;
  const by = statBlock(ctx, L, u, lt, '这一年，店门开了', days, '天', .3, 1.4);
  line(ctx, L, u, lt, 1.9, by + 100 * u, [['进门的街坊 ', F(400, 46 * u), COL45.soft], [fmt(D['到店人次'] * eOutCubic(inv(1.9, 2.7, lt))), F(900, 60 * u, SERIF), COL45.green2], [' 人次', F(400, 46 * u), COL45.soft]]);
  // 格子：一格一天，亮的是开门的日子
  const [gx, gy, gw, gh] = L.ga, cols = LAND ? 25 : 23, rows = Math.ceil(total / cols);
  const legendH = 90 * u, cell = Math.min(gw / cols, (gh - legendH) / rows);
  const ox = gx + (gw - cell * cols) / 2, oy = gy + (gh - legendH - cell * rows) / 2;
  ctx.fillStyle = 'rgba(255,255,255,.55)'; rr(ctx, ox - 18 * u, oy - 18 * u, cell * cols + 36 * u, cell * rows + 36 * u, 16 * u); ctx.fill();
  const fill = (days - 1) * inv(.4, 2.2, lt);
  for (let k = 0; k < total; k++) {
    const x = ox + (k % cols) * cell, y = oy + Math.floor(k / cols) * cell, m = cell * .12;
    const open = k < days;
    const p = open ? clamp((fill - k) / 8 + 1) : appear(lt, 2.2, .4);
    ctx.save(); ctx.translate(x + cell / 2, y + cell / 2);
    const sc = open ? (p > 0 ? .6 + .4 * eOutBack(p) : .6) : 1;
    ctx.scale(sc, sc);
    rr(ctx, -cell / 2 + m, -cell / 2 + m, cell - 2 * m, cell - 2 * m, cell * .18);
    if (open && p > 0) { ctx.fillStyle = k === days - 1 && lt > 2.2 ? COL45.yellow : COL45.yellow; ctx.globalAlpha = .35 + .65 * p; ctx.fill(); }
    else { ctx.strokeStyle = open ? 'rgba(107,97,82,.25)' : 'rgba(107,97,82,.55)'; ctx.lineWidth = 2 * u; ctx.stroke(); if (!open) { ctx.globalAlpha = p; ctx.fillStyle = COL45.grey; ctx.fill(); } }
    ctx.restore();
  }
  // 图例
  const la = appear(lt, 2.3);
  withFade(ctx, la, 0, () => {
    const lx = ox, ly = oy + cell * rows + 18 * u + 62 * u;
    ctx.fillStyle = COL45.grey; rr(ctx, lx, ly - 34 * u, 36 * u, 36 * u, 7 * u); ctx.fill();
    rich(ctx, [['灰格子：春节和盘点，歇业', F(400, 42 * u), COL45.soft]], lx + 52 * u, ly);
  });
  // 便签：最忙的一天
  const pa = appear(lt, 2.7, .4);
  if (pa > 0) {
    const nw = 400 * u, nh = 270 * u;
    const nx = ox + cell * cols - nw + 30 * u, ny = oy - 60 * u;
    ctx.save(); ctx.translate(nx + nw / 2, ny + nh / 2); ctx.rotate(-.05 + .01 * Math.sin(t * 2)); ctx.scale(lerp(1.3, 1, pa), lerp(1.3, 1, pa)); ctx.globalAlpha = pa;
    ctx.fillStyle = 'rgba(0,0,0,.15)'; rr(ctx, -nw / 2 + 8 * u, -nh / 2 + 10 * u, nw, nh, 10 * u); ctx.fill();
    ctx.fillStyle = '#FFE9A6'; rr(ctx, -nw / 2, -nh / 2, nw, nh, 10 * u); ctx.fill();
    ctx.fillStyle = 'rgba(226,132,58,.75)'; ctx.fillRect(-50 * u, -nh / 2 - 14 * u, 100 * u, 28 * u);
    const busy = (s.N['最忙的一天'] || '').replace(/(\d+)\s*月\s*(\d+)\s*日/, '$1 月 $2 日');
    rich(ctx, [['最忙的一天', F(700, 42 * u), COL45.ink]], -nw / 2 + 28 * u, -nh / 2 + 70 * u);
    rich(ctx, [[busy, F(700, 42 * u), COL45.green2]], -nw / 2 + 28 * u, -nh / 2 + 140 * u);
    rich(ctx, [['来了 ', F(400, 42 * u), COL45.ink], [fmt(D['最忙的一天']), F(900, 64 * u, SERIF), COL45.cat], [' 人次', F(400, 42 * u), COL45.ink]], -nw / 2 + 28 * u, -nh / 2 + 228 * u);
    ctx.restore();
  }
}

// ---------- 分镜 3：卖出去的书 ----------
function shotBooks(ctx, lt, t, s, u) {
  const L = layout(u), D = s.D;
  const by = statBlock(ctx, L, u, lt, '这一年卖出去的书', D['卖出图书'], '本', .3, 1.4);
  const hl = smooth(2.0, 2.5, lt);
  line(ctx, L, u, lt, 2.1, by + 100 * u, [['卖得最好的是', F(400, 46 * u), COL45.soft], ['绘本', F(700, 46 * u), COL45.cat]]);
  line(ctx, L, u, lt, 2.3, by + 180 * u, [[fmt(D['绘本销量'] * eOutCubic(inv(2.3, 3.0, lt))), F(900, 64 * u, SERIF), COL45.cat], [' 本', F(400, 46 * u), COL45.soft]]);
  // 书架：96 根书脊，绘本按销量占比算出根数，排在最前面
  const n = s.spines.length, pic = Math.round(n * D['绘本销量'] / D['卖出图书']);
  const [gx, gy, gw, gh] = L.ga, shelves = 4, per = n / shelves;
  const fw = gw * .96, fx = gx + (gw - fw) / 2, sh = gh / shelves * .92, fy = gy + (gh - sh * shelves) / 2;
  ctx.fillStyle = COL45.wood; rr(ctx, fx - 22 * u, fy - 22 * u, fw + 44 * u, sh * shelves + 44 * u, 12 * u); ctx.fill();
  ctx.fillStyle = '#4A3122'; ctx.fillRect(fx, fy, fw, sh * shelves);
  const bw = fw / per;
  for (let k = 0; k < n; k++) {
    const r = Math.floor(k / per), c = k % per, b = s.spines[k];
    const p = eOutBack(clamp((lt - .3 - k / n * 1.6) / .25));
    if (p <= 0) continue;
    const isPic = k < pic, w = bw * b.w * .92, h = (sh - 26 * u) * b.h;
    const x = fx + c * bw + (bw - w) / 2, yb = fy + (r + 1) * sh - 14 * u;
    const lift = isPic ? hl * 14 * u * (1 + .25 * Math.sin(t * 4 + k)) : 0;
    ctx.save(); ctx.translate(x + w / 2, yb - lift); ctx.scale(1, p);
    ctx.fillStyle = isPic ? (hl > 0 ? lerpColor(b.c, k % 2 ? COL45.cat : COL45.yellow, hl) : b.c) : lerpColor(b.c, '#CFC6B4', hl * .8);
    ctx.fillRect(-w / 2, -h, w, h);
    ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.fillRect(-w / 2 + w * .2, -h * .82, w * .6, 3 * u); ctx.fillRect(-w / 2 + w * .2, -h * .22, w * .6, 3 * u);
    ctx.restore();
  }
  for (let r = 0; r <= shelves; r++) { ctx.fillStyle = COL45.wood; ctx.fillRect(fx - 4 * u, fy + r * sh - 14 * u, fw + 8 * u, 14 * u); }
  // 绘本标签
  const ta = hl;
  if (ta > 0) {
    const tx = fx + Math.min(pic, per) * bw * .5, ty = fy - 22 * u - 18 * u;
    withFade(ctx, ta, (1 - ta) * 10 * u, () => {
      ctx.font = F(700, 42 * u); const tw = ctx.measureText('绘本').width + 44 * u;
      ctx.fillStyle = COL45.cat; rr(ctx, tx - tw / 2, ty - 62 * u, tw, 62 * u, 31 * u); ctx.fill();
      ctx.beginPath(); ctx.moveTo(tx - 12 * u, ty); ctx.lineTo(tx + 12 * u, ty); ctx.lineTo(tx, ty + 14 * u); ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('绘本', tx, ty - 30 * u);
    });
  }
}
function lerpColor(a, b, k) {
  const A = hex2rgb(a), B = hex2rgb(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], k))).join(',')})`;
}

// ---------- 分镜 4：会员 ----------
function shotMembers(ctx, lt, t, s, u) {
  const L = layout(u), D = s.D, per = 20;
  const by = statBlock(ctx, L, u, lt, '今年新办卡的会员', D['新增会员'], '人', .3, 1.4);
  line(ctx, L, u, lt, 1.9, by + 100 * u, [['现在一共 ', F(400, 46 * u), COL45.soft], [fmt(D['年底会员总数']), F(900, 60 * u, SERIF), COL45.green2], [' 位会员', F(400, 46 * u), COL45.soft]]);
  line(ctx, L, u, lt, 2.6, by + 180 * u, [[D['会员复购率'] + '%', F(900, 60 * u, SERIF), COL45.cat], [' 一年里回来买过两次以上', F(400, 46 * u), COL45.soft]]);
  const total = Math.round(D['年底会员总数'] / per), fresh = Math.round(D['新增会员'] / per), old = total - fresh;
  const [gx, gy, gw, gh] = L.ga, cols = 16, rows = Math.ceil(total / cols);
  const legendH = 90 * u, cell = Math.min(gw / cols, (gh - legendH) / rows);
  const ox = gx + (gw - cell * cols) / 2, oy = gy + (gh - legendH - cell * rows) / 2;
  for (let k = 0; k < total; k++) {
    const isNew = k >= old;
    const p = isNew ? eOutBack(clamp((lt - 1.0 - (k - old) / fresh * 1.0) / .25)) : eOutCubic(clamp((lt - .3 - k / old * .7) / .25));
    if (p <= 0) continue;
    const x = ox + (k % cols + .5) * cell, y = oy + (Math.floor(k / cols) + .5) * cell;
    const hop = isNew ? Math.max(0, Math.sin(t * 5 + k * .7)) * 4 * u * smooth(2.0, 2.4, lt) : 0;
    ctx.save(); ctx.translate(x, y - hop); ctx.scale(p, p);
    ctx.fillStyle = isNew ? COL45.yellow : '#8FA596';
    ctx.beginPath(); ctx.arc(0, -cell * .17, cell * .16, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(0, cell * .25, cell * .27, cell * .2, 0, Math.PI, 0); ctx.fill();
    ctx.restore();
  }
  withFade(ctx, appear(lt, 1.2), 0, () => {
    const lx = ox, ly = oy + cell * rows + 66 * u;
    ctx.fillStyle = COL45.yellow; ctx.beginPath(); ctx.arc(lx + 18 * u, ly - 24 * u, 13 * u, 0, TAU); ctx.fill();
    ctx.beginPath(); ctx.ellipse(lx + 18 * u, ly + 6 * u, 20 * u, 15 * u, 0, Math.PI, 0); ctx.fill();
    rich(ctx, [['一个小人 = ' + per + ' 位，黄色是今年新来的', F(400, 42 * u), COL45.soft]], lx + 52 * u, ly);
  });
}

// ---------- 分镜 5：活动 ----------
function shotEvents(ctx, lt, t, s, u) {
  const L = layout(u), D = s.D;
  const by = statBlock(ctx, L, u, lt, '店里一共办了', D['办活动'], '场活动', .3, 1.2);
  line(ctx, L, u, lt, 1.0, by + 100 * u, [[(s.N['办活动'] || ''), F(700, 46 * u), COL45.green2]]);
  line(ctx, L, u, lt, 1.8, by + 180 * u, [['来了 ', F(400, 46 * u), COL45.soft], [fmt(D['活动到场'] * eOutCubic(inv(1.8, 2.5, lt))), F(900, 60 * u, SERIF), COL45.cat], [' 人次', F(400, 46 * u), COL45.soft]]);
  storyCircle(ctx, lt, t, s, u, L.ga);
}

// 故事会：店里地毯上，大人坐外圈、小孩坐内圈，围着讲故事的人，一个一个坐下；橘猫趴在旁边听
function storyCircle(ctx, lt, t, s, u, ga) {
  const [gx, gy, gw, gh] = ga, k = Math.min(gw, gh * 1.1) / 845;
  ctx.save();
  rr(ctx, gx, gy, gw, gh, 26 * u); ctx.clip();
  // 墙和木地板
  const hz = gy + gh * .34;
  ctx.fillStyle = '#E8D3A6'; ctx.fillRect(gx, gy, gw, hz - gy);
  ctx.fillStyle = '#C99E68'; ctx.fillRect(gx, hz, gw, gy + gh - hz);
  ctx.strokeStyle = 'rgba(110,70,40,.18)'; ctx.lineWidth = 2 * u;
  for (let j = 1; j < 8; j++) { const y = hz + (gy + gh - hz) * (j / 8) ** 1.3; ctx.beginPath(); ctx.moveTo(gx, y); ctx.lineTo(gx + gw, y); ctx.stroke(); }
  // 墙上的书架
  const sy = gy + gh * .2;
  ctx.fillStyle = COL45.wood; ctx.fillRect(gx + gw * .06, sy, gw * .88, 10 * k);
  let bx = gx + gw * .08, bi = 0;
  while (bx < gx + gw * .92) {
    const b = s.shelfBooks[bi % s.shelfBooks.length]; bi++;
    const w = b.w * 1.3 * k, h = b.h * 1.4 * k;
    ctx.fillStyle = b.c; ctx.fillRect(bx, sy - h, w, h); bx += w + 3 * k;
    if (bi % 9 === 0) bx += 40 * k;
  }
  ctx.fillStyle = 'rgba(90,60,30,.25)'; ctx.fillRect(gx, hz - 6 * k, gw, 6 * k);
  const cx = gx + gw / 2, cy = gy + gh * .6, rx = gw * .4, ry = Math.min(gh * .26, rx * .5);
  // 吊灯和暖光
  const lampY = gy + gh * .1, fl = .92 + .08 * noise1(t * 2);
  ctx.strokeStyle = '#3A2A1E'; ctx.lineWidth = 3 * u; ctx.beginPath(); ctx.moveTo(cx, gy); ctx.lineTo(cx, lampY); ctx.stroke();
  const glow = ctx.createRadialGradient(cx, cy - ry * .2, 10, cx, cy - ry * .2, rx * 1.25);
  glow.addColorStop(0, `rgba(255,214,130,${.5 * fl})`); glow.addColorStop(1, 'rgba(255,214,130,0)');
  ctx.fillStyle = glow; ctx.fillRect(gx, gy, gw, gh);
  ctx.fillStyle = COL45.green; ctx.beginPath(); ctx.moveTo(cx - 22 * k, lampY); ctx.lineTo(cx + 22 * k, lampY); ctx.lineTo(cx + 46 * k, lampY + 40 * k); ctx.lineTo(cx - 46 * k, lampY + 40 * k); ctx.fill();
  ctx.fillStyle = `rgba(255,230,160,${fl})`; ctx.beginPath(); ctx.ellipse(cx, lampY + 40 * k, 40 * k, 8 * k, 0, 0, TAU); ctx.fill();
  // 地毯
  ctx.fillStyle = '#B5523C'; ctx.beginPath(); ctx.ellipse(cx, cy, rx * 1.12, ry * 1.18, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(255,225,170,.55)'; ctx.lineWidth = 4 * u; ctx.setLineDash([10 * u, 8 * u]);
  ctx.beginPath(); ctx.ellipse(cx, cy, rx * 1.02, ry * 1.07, 0, 0, TAU); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = '#C8664A'; ctx.beginPath(); ctx.ellipse(cx, cy, rx * .5, ry * .52, 0, 0, TAU); ctx.fill();

  // 座位：外圈大人、内圈小孩（角度 0 在右、90 在前），右前方空一块给猫
  const shirts = ['#2C6A52', '#E9A15A', '#6F8FA6', '#8D7FA0', '#C2A15E', '#B4876A', '#5E7D6E', '#E2C35A'];
  const hairs = ['#2B2722', '#4A3122', '#6B4A30', '#9A9288'], skins = ['#F2C9A0', '#E8B88A', '#D9A27A'];
  const seats = [];
  for (const a of [350, 20, 90, 118, 146, 174, 202, 230, 310, 335]) seats.push({ a, r: 1, kid: false });
  for (const a of [20, 95, 128, 160, 195, 228, 312, 345]) seats.push({ a, r: .6, kid: true });
  const order = shuffle(seats.map((_, j) => j), 9);
  const items = [];
  const st = { x: cx, y: cy - ry * .12 };
  seats.forEach((p, j) => {
    const ar = p.a * Math.PI / 180, x = cx + Math.cos(ar) * rx * p.r, y = cy + Math.sin(ar) * ry * p.r;
    const sc = k * lerp(.8, 1.08, (Math.sin(ar) * p.r + 1) / 2) * (p.kid ? .72 : 1);
    const dx = st.x - x, dy = st.y - y, dl = Math.hypot(dx, dy) || 1;
    const at = .3 + order.indexOf(j) * (1.3 / (seats.length - 1));
    items.push({ y, draw: () => seated(ctx, x, y, sc, lt, t, at, j, { kid: p.kid, dir: [dx / dl, dy / dl], shirt: shirts[j % shirts.length], hair: hairs[(j * 3 + (p.kid ? 1 : 0)) % (p.kid ? 3 : 4)], skin: skins[j % 3] }) });
  });
  items.push({ y: st.y, draw: () => storyteller(ctx, st.x, st.y, k * 1.12, t) });
  const ca = 55 * Math.PI / 180;
  items.push({ y: cy + Math.sin(ca) * ry * .86, draw: () => listeningCat(ctx, cx + Math.cos(ca) * rx * .86, cy + Math.sin(ca) * ry * .86, k, t, st) });
  items.sort((a, b) => a.y - b.y).forEach(it => it.draw());

  // 故事里飘出来的小星星
  for (let j = 0; j < 10; j++) {
    const ph = (t * .45 + j / 10) % 1, x = st.x + (hash1(j * 13) - .5) * 160 * k + Math.sin(t * 2 + j) * 12 * k, y = st.y - 150 * k - ph * 170 * k;
    const a = Math.sin(ph * Math.PI) * smooth(.8, 1.6, lt);
    if (a <= 0) continue;
    ctx.save(); ctx.globalAlpha = a * .9; ctx.translate(x, y); ctx.rotate(t + j);
    ctx.fillStyle = j % 2 ? COL45.yellow : '#FFF1C8'; star(ctx, 0, 0, (6 + 5 * hash1(j)) * k); ctx.fill(); ctx.restore();
  }
  ctx.restore();
}
function star(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * .45 : r; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
  ctx.closePath();
}
// 坐在垫子上的人：原点是垫子中心，sc 缩放；at 时刻坐下（从上面落下来、轻轻一弹）
function seated(ctx, x, y, sc, lt, t, at, j, o) {
  const cush = appear(lt, at - .25, .25);
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  ctx.globalAlpha = cush; ctx.fillStyle = '#7C8E7A'; ctx.beginPath(); ctx.ellipse(0, 0, 36, 13, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.15)'; ctx.beginPath(); ctx.ellipse(0, -3, 26, 7, 0, 0, TAU); ctx.fill();
  ctx.globalAlpha = 1;
  const p = clamp((lt - at) / .3);
  if (p <= 0) { ctx.restore(); return; }
  const drop = (1 - eOutBack(p, 2.2)) * 60, sway = Math.sin(t * 1.7 + j * 1.3) * 1.6 + (o.kid ? Math.max(0, Math.sin(t * 4 + j)) * 2.5 : 0);
  ctx.globalAlpha = Math.min(1, p * 2.5);
  ctx.translate(sway * .3, -drop - Math.abs(sway) * .4);
  const bw = 54, bh = o.kid ? 52 : 64, hr = o.kid ? 21 : 19;
  // 腿（盘坐）
  ctx.fillStyle = shade(o.shirt, -.35); ctx.beginPath(); ctx.ellipse(0, -6, 32, 11, 0, 0, TAU); ctx.fill();
  // 身子
  ctx.fillStyle = o.shirt; rr(ctx, -bw / 2, -bh - 4, bw, bh, 22); ctx.fill();
  // 举手的小孩
  if (o.kid && j % 4 === 1 && lt > 2.0) {
    const up = smooth(2.0, 2.3, lt) * (.75 + .25 * Math.sin(t * 6));
    ctx.strokeStyle = o.shirt; ctx.lineWidth = 11; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(14, -bh + 6); ctx.lineTo(22, -bh + 6 - 48 * up); ctx.stroke();
    ctx.fillStyle = o.skin; ctx.beginPath(); ctx.arc(22, -bh + 2 - 50 * up, 7, 0, TAU); ctx.fill();
  }
  // 头：朝着讲故事的人；看得见脸的画眼睛，背对的大半是头发
  const hy = -bh - 4 - hr * .8, face = (1 + o.dir[1]) / 2;
  ctx.save(); ctx.beginPath(); ctx.arc(0, hy, hr, 0, TAU); ctx.clip();
  ctx.fillStyle = o.skin; ctx.fillRect(-hr, hy - hr, hr * 2, hr * 2);
  ctx.fillStyle = o.hair;
  if (face > .45) { ctx.beginPath(); ctx.arc(-o.dir[0] * hr * .3, hy - hr * .75, hr * 1.02, 0, TAU); ctx.fill(); }
  else { ctx.beginPath(); ctx.arc(-o.dir[0] * hr * .55, hy + hr * .05, hr, 0, TAU); ctx.fill(); }
  ctx.restore();
  if (o.kid && j % 3 === 0) { ctx.fillStyle = o.hair; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * hr * .95, hy - hr * .2, hr * .35, 0, TAU); ctx.fill(); } }
  if (face > .45) {
    ctx.fillStyle = '#2B2722';
    for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(o.dir[0] * 5 + sx * 6.5, hy + 2, 2.4, 0, TAU); ctx.fill(); }
    ctx.strokeStyle = '#8A4A3A'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(o.dir[0] * 5, hy + 8, 4.5, .2, Math.PI - .2); ctx.stroke();
  }
  ctx.restore();
}
function shade(hex, k) { const c = hex2rgb(hex); return `rgb(${c.map(v => Math.round(k < 0 ? v * (1 + k) : v + (255 - v) * k)).join(',')})`; }
// 讲故事的人：坐小凳，捧着翻开的书，一只手比划
function storyteller(ctx, x, y, sc, t) {
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  ctx.fillStyle = '#6B4128'; ctx.fillRect(-30, -30, 60, 30); ctx.fillStyle = '#7E5034'; ctx.fillRect(-34, -36, 68, 9);
  ctx.fillStyle = '#3E5A6E'; ctx.beginPath(); ctx.ellipse(0, -40, 36, 12, 0, 0, TAU); ctx.fill();
  ctx.fillStyle = COL45.green2; rr(ctx, -30, -112, 60, 76, 24); ctx.fill();
  // 比划的手
  const g = Math.sin(t * 2.6);
  ctx.strokeStyle = COL45.green2; ctx.lineWidth = 12; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(22, -96); ctx.lineTo(48 + 6 * g, -118 - 14 * g); ctx.stroke();
  ctx.fillStyle = '#E8B88A'; ctx.beginPath(); ctx.arc(50 + 6 * g, -122 - 14 * g, 7.5, 0, TAU); ctx.fill();
  // 头
  ctx.fillStyle = '#E8B88A'; ctx.beginPath(); ctx.arc(0, -134, 21, 0, TAU); ctx.fill();
  ctx.save(); ctx.beginPath(); ctx.arc(0, -134, 21, 0, TAU); ctx.clip();
  ctx.fillStyle = '#4A3122'; ctx.beginPath(); ctx.arc(0, -150, 22, 0, TAU); ctx.fill(); ctx.restore();
  ctx.fillStyle = '#4A3122'; ctx.beginPath(); ctx.arc(-14, -150, 10, 0, TAU); ctx.fill();
  ctx.fillStyle = '#2B2722'; for (const sx of [-1, 1]) { ctx.beginPath(); ctx.arc(sx * 7, -132, 2.4, 0, TAU); ctx.fill(); }
  const talk = .5 + .5 * Math.sin(t * 9);
  ctx.fillStyle = '#8A4A3A'; ctx.beginPath(); ctx.ellipse(0, -123, 4.5, 1.5 + 3 * talk, 0, 0, TAU); ctx.fill();
  // 翻开的书，书页一页页翻
  ctx.fillStyle = COL45.cat; ctx.beginPath(); ctx.moveTo(-34, -86); ctx.lineTo(0, -80); ctx.lineTo(34, -86); ctx.lineTo(34, -58); ctx.lineTo(0, -52); ctx.lineTo(-34, -58); ctx.fill();
  ctx.fillStyle = '#FBF5E6'; ctx.beginPath(); ctx.moveTo(-30, -84); ctx.lineTo(-1, -79); ctx.lineTo(-1, -56); ctx.lineTo(-30, -61); ctx.fill();
  ctx.beginPath(); ctx.moveTo(30, -84); ctx.lineTo(1, -79); ctx.lineTo(1, -56); ctx.lineTo(30, -61); ctx.fill();
  const fp = (t * .8) % 1;
  if (fp < .45) { const c = Math.cos(fp / .45 * Math.PI); ctx.fillStyle = '#F1E6CC'; ctx.beginPath(); ctx.moveTo(0, -79); ctx.lineTo(30 * c, -84 - 8 * Math.sqrt(1 - c * c)); ctx.lineTo(30 * c, -61 - 8 * Math.sqrt(1 - c * c)); ctx.lineTo(0, -56); ctx.fill(); }
  ctx.restore();
}
// 趴着听故事的橘猫：头朝讲故事的人，耳朵偶尔一抖，尾巴慢慢摆
function listeningCat(ctx, x, y, k, t, st) {
  ctx.save(); ctx.translate(x, y); ctx.scale(k * 1.05, k * 1.05);
  const face = st.x < x ? -1 : 1; ctx.scale(face, 1);
  ctx.fillStyle = 'rgba(60,30,10,.18)'; ctx.beginPath(); ctx.ellipse(0, 4, 62, 10, 0, 0, TAU); ctx.fill();
  const tw = Math.sin(t * 2.1);
  ctx.strokeStyle = COL45.cat; ctx.lineWidth = 11; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-44, -10); ctx.quadraticCurveTo(-78, -4, -84 + tw * 10, -28 - tw * 8); ctx.stroke();
  const br = 1 + .03 * Math.sin(t * 2.2);
  ctx.fillStyle = COL45.cat; ctx.beginPath(); ctx.ellipse(-4, -18 * br, 52, 22 * br, 0, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(160,80,30,.6)'; ctx.lineWidth = 4;
  for (let j = 0; j < 3; j++) { ctx.beginPath(); ctx.arc(-22 + j * 15, -20, 18, -2.1, -1.2); ctx.stroke(); }
  ctx.fillStyle = COL45.cat; ctx.beginPath(); ctx.ellipse(36, -4, 16, 6, 0, 0, TAU); ctx.fill();
  const hx = 44, hy = -38;
  ctx.beginPath(); ctx.arc(hx, hy, 20, 0, TAU); ctx.fill();
  const twitch = Math.sin(t * 1.3) > .9 ? .25 : 0;
  ctx.beginPath(); ctx.moveTo(hx - 12, hy - 14); ctx.lineTo(hx - 12 - 4 + twitch * 10, hy - 34); ctx.lineTo(hx + 1, hy - 18); ctx.fill();
  ctx.beginPath(); ctx.moveTo(hx + 4, hy - 18); ctx.lineTo(hx + 16, hy - 34); ctx.lineTo(hx + 18, hy - 10); ctx.fill();
  ctx.fillStyle = '#3A2418';
  const bl = Math.sin(t * 2.7) > .96 ? .15 : 1;
  for (const sx of [0, 1]) { ctx.beginPath(); ctx.ellipse(hx + 2 + sx * 11, hy - 1, 2.6, 4.5 * bl, 0, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#C76A5A'; ctx.beginPath(); ctx.arc(hx + 12, hy + 7, 2.8, 0, TAU); ctx.fill();
  ctx.restore();
}
// ---------- 分镜 6：旧书漂流 ----------
function shotDrift(ctx, lt, t, s, u) {
  const L = layout(u), D = s.D;
  const by = statBlock(ctx, L, u, lt, '门口的旧书漂流架', D['旧书漂流'], '本', .3, 2.3);
  line(ctx, L, u, lt, 1.0, by + 100 * u, [['邻居捐来，免费拿走', F(700, 46 * u), COL45.green2]]);
  const [gx, gy, gw, gh] = L.ga;
  // 书架在中间
  const bw = Math.min(gw * (LAND ? .42 : .5), gh * .55), bh = bw * 1.25, bx = gx + gw / 2 - bw / 2, byy = gy + gh * .56 - bh / 2;
  ctx.fillStyle = COL45.wood; rr(ctx, bx, byy, bw, bh, 14 * u); ctx.fill();
  ctx.fillStyle = '#4A3122'; ctx.fillRect(bx + 16 * u, byy + 16 * u, bw - 32 * u, bh - 32 * u);
  const rowsN = 3, rh = (bh - 32 * u) / rowsN;
  const R = mulberry32(7), cols = ['#7C8E7A', '#B4876A', '#8D7FA0', '#6F8FA6', '#C2A15E', '#E2843A', '#2C6A52'];
  for (let r = 0; r < rowsN; r++) {
    let x = bx + 24 * u; const yb = byy + 16 * u + (r + 1) * rh - 8 * u;
    let k = 0;
    while (x < bx + bw - 40 * u) {
      const w = (14 + R() * 12) * u, h = rh * (.55 + R() * .3), c = cols[Math.floor(R() * cols.length)];
      // 书架上的书有的被拿走、有的补上：按时间闪换
      const on = Math.sin(t * 2.2 + r * 3.1 + k * 1.7) > -.55;
      if (on) { ctx.fillStyle = c; ctx.fillRect(x, yb - h, w, h); }
      x += w + 3 * u; k++;
    }
    ctx.fillStyle = COL45.wood; ctx.fillRect(bx + 16 * u, yb, bw - 32 * u, 10 * u);
  }
  // 招牌
  ctx.fillStyle = COL45.green; rr(ctx, bx - 20 * u, byy - 78 * u, bw + 40 * u, 66 * u, 10 * u); ctx.fill();
  ctx.fillStyle = COL45.warm; ctx.font = F(700, 42 * u, SERIF); ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText('漂流书架', bx + bw / 2, byy - 45 * u);
  // 飞进来的书（左）和被拿走的书（右）
  const flow = smooth(.2, .6, lt);
  for (let k = 0; k < 28; k++) {
    for (const dir of [0, 1]) {
      const period = 1.6, ph = ((lt + k * period / 14 + dir * .4) % period) / period;
      if (lt < (k / 14) * period * .5) continue;
      const from = dir ? [bx + bw / 2, byy + bh * .4] : [gx + 10 * u, gy + gh * (.25 + .5 * hash1(k * 5 + dir))];
      const to = dir ? [gx + gw - 10 * u, gy + gh * (.25 + .5 * hash1(k * 9 + 3))] : [bx + bw / 2, byy + bh * .4];
      const e = eInOutCubic(ph), x = lerp(from[0], to[0], e), y = lerp(from[1], to[1], e) - Math.sin(e * Math.PI) * gh * .18;
      const a = flow * Math.min(1, Math.sin(ph * Math.PI) * 3);
      if (a <= 0) continue;
      ctx.save(); ctx.globalAlpha = a; ctx.translate(x, y); ctx.rotate((e - .5) * (dir ? 1.2 : -1.2) + hash1(k) * .5);
      const w = 46 * u, h = 34 * u;
      ctx.fillStyle = cols[(k + dir * 3) % cols.length]; rr(ctx, -w / 2, -h / 2, w, h, 4 * u); ctx.fill();
      ctx.fillStyle = '#FBF5E6'; ctx.fillRect(-w / 2 + 5 * u, h / 2 - 9 * u, w - 8 * u, 6 * u);
      ctx.restore();
    }
  }
  // 两边的小字
  withFade(ctx, appear(lt, .6), 0, () => {
    ctx.textBaseline = 'alphabetic'; ctx.font = F(700, 42 * u); ctx.fillStyle = COL45.soft;
    const yy = gy + gh * .96;
    ctx.textAlign = 'left'; ctx.fillText('捐来 →', gx + 10 * u, yy);
    ctx.textAlign = 'right'; ctx.fillText('→ 拿走', gx + gw - 10 * u, yy);
  });
}
