// 四张生成的春日河边画面做推拉摇移，代码叠上飘落的樱花瓣、水面闪光、手冲热气、串灯闪烁，配奶白纸卡逐条弹出活动信息。
// G-055 河岸咖啡节预热片：开场河岸 → 手冲 → 旧物集市 → 傍晚音乐会 → 信息落版，Bossa Nova 配乐、无旁白

const B = 0.6983;                          // 配乐一拍（86 BPM）
const CUTS = [0, 8 * B, 15 * B, 21 * B, 28 * B, 33.5 * B];   // 分镜切点；末尾就是片长
const XF = 0.5;                            // 溶解时长
const C = {
  cream: '#FBF6EC', paper: 'rgba(251,246,236,0.92)', ink: '#2F3A2C', green: '#6E9A52',
  sakura: '#E7A3B3', coffee: '#7A5236', dusk: '#FFE7C2',
};
const TXT = '河岸咖啡节周末，去河边喝一杯家小馆手冲比赛旧物集市慢慢逛傍晚的音乐会月日—青石滨公园东门进免费入场自带杯子每减元·：0123456789';

scene({
  id: 'G-055',
  name: '河岸咖啡节预热',
  dur: CUTS[5],
  still: 2.6,
  fonts: ['Noto Serif SC', 'Noto Sans SC', 'Ma Shan Zheng'],
  text: TXT,

  async init() {
    // 活动信息全部从 assets/info.json 读，换活动只改这份数据
    const raw = await loadText('info.json'), info = JSON.parse(raw);
    await Promise.all(["900 40px 'Noto Serif SC'", "400 40px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "900 40px 'Noto Sans SC'", "400 40px 'Ma Shan Zheng'"]
      .map(f => document.fonts.load(f, raw + TXT + '♪♫').catch(() => {})));
    const [, shops, shopText] = info.items[0].match(/^(\d+)\s*(.*)$/);
    const night = info.items[3].match(/^(.*?的)(.*)$/);
    Object.assign(info, { shops: +shops, shopText, night: night.slice(1), cupRow: info.cup.split(/ (.*)/) });

    const [river, pour, market, concert] = await Promise.all(
      ['river.jpg', 'pour.jpg', 'market.jpg', 'concert.jpg'].map(loadImage));

    // 傍晚图里找出串灯的亮点：缩小取亮度，留下暖色的局部极大值
    const sw = 256, sh = Math.round(256 * concert.height / concert.width);
    const g = mk(sw, sh).getContext('2d');
    g.drawImage(concert, 0, 0, sw, sh);
    const d = g.getImageData(0, 0, sw, sh).data;
    const L = (x, y) => { const i = (y * sw + x) * 4; return (d[i] * .3 + d[i + 1] * .59 + d[i + 2] * .11) / 255; };
    const lights = [];
    for (let y = 2; y < sh * 0.6; y++) for (let x = 2; x < sw - 2; x++) {
      const v = L(x, y), i = (y * sw + x) * 4;
      if (v < 0.72 || d[i] < d[i + 2] + 30) continue;
      let peak = true;
      for (let dy = -2; dy <= 2 && peak; dy++) for (let dx = -2; dx <= 2; dx++)
        if ((dx || dy) && L(x + dx, y + dy) > v) { peak = false; break; }
      if (peak) lights.push([(x + .5) / sw, (y + .5) / sh, lights.length]);
    }

    // 模糊的落版底图（只做一次）
    const bg = mk(Math.round(W / 3), Math.round(H / 3));
    const bx = bg.getContext('2d');
    bx.filter = `blur(${Math.round(SHORT / 180)}px)`;
    const s0 = Math.max(bg.width / river.width, bg.height / river.height) * 1.15;
    bx.drawImage(river, (bg.width - river.width * s0) * .55, (bg.height - river.height * s0) * .55, river.width * s0, river.height * s0);

    return { info, river, pour, market, concert, lights: lights.slice(0, 90), bg };
  },

  draw(ctx, t, s) {
    const sc = SHORT / 1080;
    const shots = [shotRiver, shotPour, shotMarket, shotConcert, shotInfo];
    ctx.fillStyle = C.cream; ctx.fillRect(0, 0, W, H);
    for (let i = 0; i < 5; i++) {
      const a = CUTS[i] - XF / 2, b = CUTS[i + 1] + XF / 2;
      if (t < a || t > b) continue;
      const fin = i === 0 ? 1 : smooth(a, a + XF, t);
      ctx.save(); ctx.globalAlpha = fin;
      shots[i](ctx, t - CUTS[i], CUTS[i + 1] - CUTS[i], s, sc);
      ctx.restore();
    }
    petals(ctx, t, sc, t > CUTS[3] && t < CUTS[4] ? 0.35 : 1);
    vignette(ctx, .22, .55, '40,30,20');
  },
});

// ---------- 取景：图上 (cu, cv) 对准画面中心，zoom 推近，不露边 ----------
function cover(ctx, img, cu, cv, zoom = 1) {
  const s = Math.max(W / img.width, H / img.height) * zoom;
  const dw = img.width * s, dh = img.height * s;
  const x = clamp(W / 2 - cu * dw, W - dw, 0), y = clamp(H / 2 - cv * dh, H - dh, 0);
  ctx.drawImage(img, x, y, dw, dh);
  return (u, v) => [x + u * dw, y + v * dh, s];       // 图上坐标 → 画面坐标
}

// ---------- 樱花瓣：每片的位置只由 t 和编号决定 ----------
function petals(ctx, t, sc, k = 1) {
  const n = LAND ? 26 : 30;
  for (let i = 0; i < n; i++) {
    const R = mulberry32(900 + i);
    const sz = (10 + R() * 16) * sc, sp = (60 + R() * 90) * sc, dr = (20 + R() * 50) * sc;
    const span = H + 120 * sc;
    const y = ((R() * span + sp * t) % span) - 60 * sc;
    const x = ((R() * (W + 200 * sc) + dr * t + Math.sin(t * (0.6 + R()) + i) * 40 * sc) % (W + 200 * sc)) - 100 * sc;
    const rot = t * (0.8 + R() * 1.5) * (R() < .5 ? -1 : 1) + i;
    const flip = Math.cos(t * (1.2 + R() * 1.6) + i);
    ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(1, 0.35 + 0.65 * Math.abs(flip));
    ctx.globalAlpha = (0.55 + 0.4 * R()) * k;
    ctx.fillStyle = flip > 0 ? '#F6C9D3' : '#EFB1C0';
    ctx.beginPath();
    ctx.moveTo(0, -sz * .5);
    ctx.bezierCurveTo(sz * .55, -sz * .45, sz * .5, sz * .35, 0, sz * .5);
    ctx.bezierCurveTo(-sz * .5, sz * .35, -sz * .55, -sz * .45, -sz * .08, -sz * .5);
    ctx.lineTo(0, -sz * .38); ctx.closePath(); ctx.fill();
    ctx.restore();
  }
}

// ---------- 文字工具 ----------
function font(px, fam = 'Noto Sans SC', w = 700) { return `${w} ${Math.round(px)}px "${fam}"`; }

// 奶白纸卡：从下方浮起，p 0–1
function card(ctx, x, y, w, h, p, sc, o = {}) {
  const e = eOutCubic(clamp(p));
  ctx.save();
  ctx.globalAlpha *= clamp(p * 2.2);
  ctx.translate(0, (1 - e) * 40 * sc);
  ctx.shadowColor = 'rgba(60,40,20,0.22)'; ctx.shadowBlur = 30 * sc; ctx.shadowOffsetY = 10 * sc;
  ctx.fillStyle = o.fill || C.paper;
  rr(ctx, x, y, w, h, 22 * sc); ctx.fill();
  ctx.restore();
  return e;
}

// 逐字浮现：每个字依次从下方升起
function riseText(ctx, txt, x, y, p, o = {}) {
  const chars = [...txt], n = chars.length, step = o.step ?? .5;
  ctx.save();
  ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
  let total = 0; const ws = chars.map(c => { const w = ctx.measureText(c).width; total += w; return w; });
  total += (n - 1) * (o.track || 0);
  let cx = o.align === 'center' ? x - total / 2 : o.align === 'right' ? x - total : x;
  const base = ctx.globalAlpha;
  chars.forEach((c, i) => {
    const q = clamp((p * (1 + (n - 1) * step) - i * step));
    const e = eOutCubic(q);
    ctx.globalAlpha = base * clamp(q * 1.6);
    ctx.fillText(c, cx, y + (1 - e) * (o.rise ?? 0.35) * parseFloat(ctx.font.match(/(\d+)px/)[1]));
    cx += ws[i] + (o.track || 0);
  });
  ctx.restore();
  return total;
}

// ---------- 分镜 1：春日河岸 + 片名 ----------
function shotRiver(ctx, lt, d, s, sc) {
  const z = 1.04 + 0.07 * eInOutCubic(lt / d);
  const P = cover(ctx, s.river, LAND ? .52 : .56, LAND ? .42 : .45, z);
  // 水面闪光
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 70; i++) {
    const R = mulberry32(300 + i);
    const u = .28 + R() * .62, v = .62 + R() * .36;
    const [x, y] = P(u + Math.sin(lt * .5 + i) * .004, v);
    const a = Math.max(0, Math.sin(lt * (2 + R() * 3) + R() * 9)) ** 6;
    if (a < .02) continue;
    const r = (3 + R() * 6) * sc;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
    gr.addColorStop(0, `rgba(255,248,230,${.7 * a})`); gr.addColorStop(1, 'rgba(255,248,230,0)');
    ctx.fillStyle = gr; ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
  }
  ctx.restore();

  // 片名区：天空上一层奶白柔光托底（盖住片名、日期、地点、口号整块）
  const ty = LAND ? H * .18 : H * .16;
  const big = 150 * sc, yb = ty + big * .35;
  const gy = yb + 190 * sc, gr0 = LAND ? W * .4 : W * .8;
  ctx.save(); ctx.translate(W / 2, gy); ctx.scale(1, LAND ? .62 : .7);
  const glow = ctx.createRadialGradient(0, 0, 0, 0, 0, gr0);
  glow.addColorStop(0, 'rgba(251,246,236,0.85)'); glow.addColorStop(.6, 'rgba(251,246,236,0.45)'); glow.addColorStop(1, 'rgba(251,246,236,0)');
  ctx.fillStyle = glow; ctx.fillRect(-gr0, -gr0, gr0 * 2, gr0 * 2); ctx.restore();

  // 片名
  ctx.fillStyle = C.ink; ctx.font = font(big, 'Noto Serif SC', 900);
  riseText(ctx, s.info.name, W / 2, yb, inv(.1, .8, lt), { align: 'center', track: 14 * sc });
  // 樱粉短线
  const lp = eOutCubic(inv(.6, 1.2, lt));
  ctx.strokeStyle = C.sakura; ctx.lineWidth = 5 * sc; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(W / 2 - 120 * sc * lp, yb + 42 * sc); ctx.lineTo(W / 2 + 120 * sc * lp, yb + 42 * sc); ctx.stroke();
  // 日期：和片名一样醒目
  ctx.fillStyle = C.green; ctx.font = font((LAND ? 124 : 112) * sc, 'Noto Serif SC', 900);
  riseText(ctx, s.info.date, W / 2, yb + 175 * sc, inv(.4, 1.1, lt), { align: 'center', step: .25 });
  // 地点：定位图标 + 青石河滨公园
  const pp = inv(.8, 1.4, lt);
  if (pp > 0) {
    ctx.save(); ctx.globalAlpha *= clamp(pp * 1.8);
    const pe = eOutCubic(pp), py = yb + 288 * sc + (1 - pe) * 24 * sc;
    ctx.font = font(76 * sc, 'Noto Sans SC', 900);
    const label = s.info.place, tw = ctx.measureText(label).width, ir = 30 * sc, gap = 18 * sc;
    const x0 = W / 2 - (tw + ir * 2 + gap) / 2;
    ctx.fillStyle = C.sakura; ctx.beginPath(); ctx.arc(x0 + ir, py - 26 * sc, ir, 0, TAU); ctx.fill();
    icon(ctx, 'pin', x0 + ir, py - 26 * sc, ir * .55, sc, lt);
    ctx.fillStyle = C.ink; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(label, x0 + ir * 2 + gap, py);
    ctx.restore();
  }
  // 手写口号
  ctx.fillStyle = C.coffee; ctx.font = font(70 * sc, 'Ma Shan Zheng', 400);
  riseText(ctx, s.info.slogan, W / 2, yb + 392 * sc, inv(1.3, 2.6, lt), { align: 'center', step: .35 });
}

// ---------- 分镜 2：手冲 + 40 家小咖啡馆 ----------
function shotPour(ctx, lt, d, s, sc) {
  const e = eInOutCubic(lt / d);
  const P = cover(ctx, s.pour, LAND ? .55 - .03 * e : .63, LAND ? .5 : .5, LAND ? 1.06 + .1 * e : 1.04 + .1 * e);
  // 水流高光：沿壶嘴到滤杯一道细亮线上下流动
  const [x0, y0, k] = P(.497, .43 / .9), [, y1] = P(.497, .505 / .9);
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 6; i++) {
    const q = ((lt * 1.6 + i / 6) % 1);
    const y = lerp(y0, y1, q);
    ctx.fillStyle = `rgba(255,245,225,${.35 * Math.sin(q * Math.PI)})`;
    ctx.beginPath(); ctx.ellipse(x0, y, 2.2 * k * 2, 10 * k * 2, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
  // 热气：几缕慢慢升起、左右摆动的白雾
  const [sx, sy] = P(.485, .5 / .9);
  ctx.save();
  for (let i = 0; i < 7; i++) {
    const R = mulberry32(50 + i);
    const q = ((lt * .28 + R()) % 1);
    const x = sx + (R() - .5) * 60 * k * 2 + Math.sin(lt * 1.3 + i * 2) * 26 * k * 2 * q;
    const y = sy - q * 260 * k * 2;
    const r = (30 + q * 70) * k * 2;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    const a = .22 * Math.sin(q * Math.PI);
    gr.addColorStop(0, `rgba(255,255,255,${a})`); gr.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();

  // 文字卡
  const cw = LAND ? 640 * sc : 820 * sc, ch = 300 * sc;
  const cx = LAND ? W * .05 : (W - cw) / 2, cy = LAND ? H * .1 : H * .1;
  card(ctx, cx, cy, cw, ch, inv(.2, .9, lt), sc);
  const n = Math.round(s.info.shops * eOutCubic(inv(.4, 1.6, lt)));
  ctx.save(); ctx.globalAlpha *= clamp(inv(.3, .7, lt));
  ctx.fillStyle = C.coffee; ctx.font = font(150 * sc, 'Noto Serif SC', 900);
  ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'left';
  const nx = cx + 50 * sc, ny = cy + 168 * sc;
  ctx.fillText(String(n), nx, ny);
  const nw = ctx.measureText(String(s.info.shops)).width;
  ctx.fillStyle = C.ink; ctx.font = font(58 * sc, 'Noto Sans SC', 700);
  ctx.fillText(s.info.shopText, nx + nw + 22 * sc, ny - 8 * sc);
  ctx.restore();
  // 手冲比赛：第二行在拍点上弹出
  const hp = inv(2.1, 2.7, lt);
  if (hp > 0) {
    ctx.save(); ctx.globalAlpha *= clamp(hp * 2);
    const bx = cx + 50 * sc, by = cy + 205 * sc, s2 = .7 + .3 * eOutBack(hp);
    ctx.font = font(46 * sc, 'Noto Sans SC', 700);
    const tw = ctx.measureText(s.info.items[1]).width;
    ctx.translate(bx, by + 30 * sc); ctx.scale(s2, s2);
    ctx.fillStyle = C.sakura; rr(ctx, 0, -30 * sc, tw + 90 * sc, 64 * sc, 32 * sc); ctx.fill();
    ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(32 * sc, 2 * sc, 9 * sc, 0, TAU); ctx.fill();
    ctx.textBaseline = 'middle'; ctx.fillText(s.info.items[1], 58 * sc, 3 * sc);
    ctx.restore();
  }
}

// ---------- 分镜 3：旧物集市 ----------
function shotMarket(ctx, lt, d, s, sc) {
  const e = eInOutCubic(lt / d);
  const P = cover(ctx, s.market, LAND ? .42 + .14 * e : .3 + .25 * e, LAND ? .62 : .55, LAND ? 1.12 : 1.06);
  // 柳荫斑驳光：几块暖光斑缓慢游移
  ctx.save(); ctx.globalCompositeOperation = 'soft-light';
  for (let i = 0; i < 8; i++) {
    const R = mulberry32(700 + i);
    const [x, y, k] = P(.1 + R() * .8 + Math.sin(lt * .7 + i) * .02, .72 + R() * .25);
    const r = (120 + R() * 120) * k;
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,236,190,${.5 + .3 * Math.sin(lt * 1.5 + i)})`); gr.addColorStop(1, 'rgba(255,236,190,0)');
    ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  ctx.restore();
  // 摇摆的牛皮纸吊牌
  const cx = LAND ? W * .66 : W * .5, top = LAND ? H * .08 : H * .1;
  const drop = eOutCubic(inv(.15, .8, lt));
  const ang = Math.sin(lt * 3.2) * .14 * Math.exp(-lt * .6) + Math.sin(lt * 1.1) * .02;
  const tw = (LAND ? 520 : 600) * sc, th = (LAND ? 270 : 300) * sc, str = (LAND ? 60 : 80) * sc;
  ctx.save();
  ctx.translate(cx, top - (1 - drop) * (th + str + top)); ctx.rotate(ang);
  ctx.strokeStyle = '#8C6A4A'; ctx.lineWidth = 3 * sc;
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(0, str); ctx.stroke();
  ctx.shadowColor = 'rgba(50,30,10,.3)'; ctx.shadowBlur = 24 * sc; ctx.shadowOffsetY = 10 * sc;
  ctx.fillStyle = '#E9D2AE';
  ctx.beginPath();
  ctx.moveTo(-tw / 2 + 40 * sc, str); ctx.lineTo(tw / 2 - 40 * sc, str); ctx.lineTo(tw / 2, str + 40 * sc);
  ctx.lineTo(tw / 2, str + th); ctx.lineTo(-tw / 2, str + th); ctx.lineTo(-tw / 2, str + 40 * sc); ctx.closePath(); ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.fillStyle = '#FBF6EC'; ctx.beginPath(); ctx.arc(0, str + 30 * sc, 10 * sc, 0, TAU); ctx.fill();
  ctx.strokeStyle = 'rgba(122,82,54,.45)'; ctx.setLineDash([10 * sc, 8 * sc]); ctx.lineWidth = 2.5 * sc;
  rr(ctx, -tw / 2 + 18 * sc, str + 56 * sc, tw - 36 * sc, th - 74 * sc, 8 * sc); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = C.ink; ctx.font = font((LAND ? 100 : 112) * sc, 'Noto Serif SC', 900);
  riseText(ctx, s.info.items[2], 0, str + th * .62, inv(.6, 1.3, lt), { align: 'center', track: 6 * sc });
  ctx.fillStyle = C.coffee; ctx.font = font(52 * sc, 'Ma Shan Zheng', 400);
  riseText(ctx, '在河边慢慢逛', 0, str + th * .87, inv(1.3, 2.2, lt), { align: 'center', step: .3 });
  ctx.restore();
}

// ---------- 分镜 4：傍晚河边音乐会 ----------
function shotConcert(ctx, lt, d, s, sc) {
  const e = eInOutCubic(lt / d);
  const P = cover(ctx, s.concert, LAND ? .55 : .52, LAND ? .5 - .05 * e : .5, 1.04 + .08 * e);
  // 串灯：亮点依次点亮后呼吸闪烁
  ctx.save(); ctx.globalCompositeOperation = 'lighter';
  for (const [u, v, i] of s.lights) {
    const on = smooth(0, .25, inv(.2 + (u * 1.2), .5 + u * 1.2, lt));
    const tw = .55 + .45 * Math.sin(lt * (2.5 + hash1(i) * 3) + i * 1.7);
    const [x, y, k] = P(u, v);
    const r = 34 * k * (.8 + .4 * hash1(i + 50));
    const gr = ctx.createRadialGradient(x, y, 0, x, y, r);
    gr.addColorStop(0, `rgba(255,214,140,${.55 * on * tw})`); gr.addColorStop(1, 'rgba(255,190,110,0)');
    ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }
  // 水面上的暖光碎点
  for (let i = 0; i < 40; i++) {
    const R = mulberry32(1300 + i);
    const [x, y, k] = P(.05 + R() * .9, .535 + R() * .085 + Math.sin(lt + i) * .002);
    const a = Math.max(0, Math.sin(lt * (2 + R() * 2.5) + R() * 9)) ** 5;
    const r = (3 + R() * 5) * k * 2;
    ctx.fillStyle = `rgba(255,214,170,${.4 * a})`;
    ctx.beginPath(); ctx.ellipse(x, y, r * 2.6, r * .22, 0, 0, TAU); ctx.fill();
  }
  ctx.restore();
  // 音符从舞台方向慢慢飘起
  const [gx, gy] = P(.77, .54);
  ctx.save();
  for (let i = 0; i < 6; i++) {
    const q = (lt * .3 + i / 6) % 1;
    if (lt < .6 + i * .2) continue;
    const x = gx + Math.sin(lt * 1.2 + i * 2) * 50 * sc + (i - 2.5) * 40 * sc, y = gy - q * 360 * sc;
    ctx.globalAlpha = .75 * Math.sin(q * Math.PI);
    ctx.fillStyle = C.dusk; ctx.font = font(48 * sc, 'Noto Sans SC', 700); ctx.textAlign = 'center';
    ctx.fillText(i % 2 ? '♪' : '♫', x, y);
  }
  ctx.restore();
  // 文字：天空处
  const tx = LAND ? W * .5 : W / 2, ty = LAND ? H * .2 : H * .17;
  const sh = ctx.createRadialGradient(tx, ty + 80 * sc, 0, tx, ty + 80 * sc, 520 * sc);
  sh.addColorStop(0, `rgba(45,25,40,${.45 * clamp(inv(0, .8, lt))})`); sh.addColorStop(1, 'rgba(45,25,40,0)');
  ctx.save(); ctx.translate(tx, ty + 80 * sc); ctx.scale(1, .5); ctx.translate(-tx, -(ty + 80 * sc));
  ctx.fillStyle = sh; ctx.fillRect(tx - 520 * sc, ty - 440 * sc, 1040 * sc, 1040 * sc); ctx.restore();
  ctx.save();
  ctx.shadowColor = 'rgba(40,20,30,.55)'; ctx.shadowBlur = 24 * sc;
  ctx.fillStyle = C.dusk; ctx.font = font(64 * sc, 'Ma Shan Zheng', 400);
  riseText(ctx, s.info.night[0], tx, ty, inv(.3, 1.0, lt), { align: 'center' });
  ctx.fillStyle = '#FFF8EC'; ctx.font = font(120 * sc, 'Noto Serif SC', 900);
  riseText(ctx, s.info.night[1], tx, ty + 140 * sc, inv(.7, 1.6, lt), { align: 'center', track: 8 * sc });
  ctx.restore();
}

// ---------- 分镜 5：信息落版 ----------
function shotInfo(ctx, lt, d, s, sc) {
  const z = 1 + .04 * lt / d;
  ctx.save(); ctx.translate(W / 2, H / 2); ctx.scale(z, z); ctx.translate(-W / 2, -H / 2);
  ctx.drawImage(s.bg, 0, 0, W, H); ctx.restore();
  ctx.fillStyle = 'rgba(251,246,236,0.62)'; ctx.fillRect(0, 0, W, H);

  const rows = [
    ['cal', s.info.date, s.info.time],
    ['pin', s.info.place, s.info.gate],
    ['tic', s.info.free, ''],
    ['cup', ...s.info.cupRow],
  ];
  // 标题
  const tx = LAND ? W * .29 : W / 2, ty = LAND ? H * .47 : H * .18;
  ctx.fillStyle = C.ink; ctx.font = font((LAND ? 128 : 124) * sc, 'Noto Serif SC', 900);
  riseText(ctx, s.info.name, tx, ty, inv(.05, .7, lt), { align: 'center', track: 10 * sc, step: .3 });
  ctx.fillStyle = C.coffee; ctx.font = font(66 * sc, 'Ma Shan Zheng', 400);
  riseText(ctx, s.info.slogan, tx, ty + 120 * sc, inv(.3, 1.1, lt), { align: 'center', step: .3 });
  // 两侧淡绿柳枝线（轻微摆动，片尾停留时也在动）
  ctx.save(); ctx.strokeStyle = 'rgba(110,154,82,.5)'; ctx.lineWidth = 3 * sc;
  for (let j = 0; j < 7; j++) {
    const x0 = (j < 4 ? 40 + j * 46 : W / sc - 40 - (j - 4) * 46) * sc;
    const len = (180 + hash1(j) * 220) * sc;
    ctx.beginPath(); ctx.moveTo(x0, 0);
    ctx.quadraticCurveTo(x0 + Math.sin(lt * 1.2 + j) * 24 * sc, len * .6, x0 + Math.sin(lt * 1.2 + j + .8) * 36 * sc, len);
    ctx.stroke();
  }
  ctx.restore();

  // 信息行
  const rh = LAND ? 128 * sc : 172 * sc, gap = LAND ? 24 * sc : 44 * sc;
  // 条宽按最长一行的文字算：先加宽，加到画边还不够就四行一起缩字号
  const fA = LAND ? 50 : 60, fB = LAND ? 44 : 50, padL = rh + 10 * sc, padR = rh * .36, ab = 26 * sc;
  const textW = rows.map(([, a, b], i) => {
    ctx.font = font(fA * sc, 'Noto Sans SC', 700); const aw = ctx.measureText(a).width;
    ctx.font = font(fB * sc, 'Noto Sans SC', i === 3 ? 900 : 400); return aw + (b ? ab + ctx.measureText(b).width : 0);
  });
  const need = Math.max(...textW), maxW = LAND ? W * .47 - 70 * sc : W - 80 * sc;
  const rw = clamp(padL + need + padR, (LAND ? 760 : 900) * sc, maxW), fk = Math.min(1, (rw - padL - padR) / need);
  const rx = LAND ? W * .53 : (W - rw) / 2;
  const ry0 = LAND ? (H - (rh * 4 + gap * 3)) / 2 : H * .34;
  rows.forEach(([ic, a, b], i) => {
    const p = inv(.35 + i * B, .35 + i * B + .55, lt);
    if (p <= 0) return;
    const y = ry0 + i * (rh + gap);
    ctx.save();
    ctx.globalAlpha *= clamp(p * 2);
    const e = eOutCubic(p);
    ctx.translate((1 - e) * 60 * sc, 0);
    ctx.shadowColor = 'rgba(60,40,20,.16)'; ctx.shadowBlur = 24 * sc; ctx.shadowOffsetY = 8 * sc;
    ctx.fillStyle = C.paper; rr(ctx, rx, y, rw, rh, rh / 2); ctx.fill();
    ctx.shadowColor = 'transparent';
    const icx = rx + rh / 2, icy = y + rh / 2, ir = rh * .36;
    ctx.fillStyle = i === 2 ? C.sakura : C.green; ctx.beginPath(); ctx.arc(icx, icy, ir, 0, TAU); ctx.fill();
    icon(ctx, ic, icx, icy, ir * .55, sc, lt);
    ctx.fillStyle = C.ink; ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
    ctx.font = font(fA * fk * sc, 'Noto Sans SC', 700);
    const ax = rx + padL;
    ctx.fillText(a, ax, icy + 2 * sc);
    if (b) {
      const aw = ctx.measureText(a).width;
      ctx.fillStyle = i === 3 ? '#C9566F' : C.coffee; ctx.font = font(fB * fk * sc, 'Noto Sans SC', i === 3 ? 900 : 400);
      ctx.fillText(b, ax + aw + ab * fk, icy + 3 * sc);
    }
    ctx.restore();
  });
}

// 小图标：白色线条
function icon(ctx, k, x, y, r, sc, lt) {
  ctx.save(); ctx.translate(x, y);
  ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = 3.2 * sc; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  if (k === 'cal') {
    rr(ctx, -r, -r * .8, r * 2, r * 1.8, r * .25); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r, -r * .3); ctx.lineTo(r, -r * .3); ctx.moveTo(-r * .5, -r); ctx.lineTo(-r * .5, -r * .6); ctx.moveTo(r * .5, -r); ctx.lineTo(r * .5, -r * .6); ctx.stroke();
  } else if (k === 'pin') {
    ctx.beginPath(); ctx.arc(0, -r * .3, r * .7, Math.PI * .85, Math.PI * .15); ctx.lineTo(0, r); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -r * .3, r * .25, 0, TAU); ctx.fill();
  } else if (k === 'tic') {
    ctx.beginPath(); ctx.moveTo(-r, -r * .6); ctx.lineTo(r, -r * .6); ctx.lineTo(r, -r * .15); ctx.arc(r, 0, r * .15, -Math.PI / 2, Math.PI / 2, true);
    ctx.lineTo(r, r * .6); ctx.lineTo(-r, r * .6); ctx.lineTo(-r, r * .15); ctx.arc(-r, 0, r * .15, Math.PI / 2, -Math.PI / 2, true); ctx.closePath(); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-r * .75, -r * .4); ctx.lineTo(r * .55, -r * .4); ctx.lineTo(r * .4, r * .85); ctx.lineTo(-r * .6, r * .85); ctx.closePath(); ctx.stroke();
    ctx.beginPath(); ctx.arc(r * .62, r * .15, r * .3, -Math.PI / 2, Math.PI / 2); ctx.stroke();
    ctx.globalAlpha *= .8;
    for (let j = 0; j < 2; j++) { ctx.beginPath(); const sx = -r * .3 + j * r * .5; ctx.moveTo(sx, -r * .6); ctx.quadraticCurveTo(sx + Math.sin(lt * 3 + j) * r * .2, -r * .85, sx, -r * 1.1); ctx.stroke(); }
  }
  ctx.restore();
}
