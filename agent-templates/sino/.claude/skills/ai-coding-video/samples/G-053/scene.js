// G-053 卡通主播口播·外卖盒分类：AI 生成的原创浣熊主播定妆图做首帧，生成一段边说边比划的口播视频，按右侧换镜的时刻分段往返拼接、说完停在闭嘴的首帧；旁边白卡片里用 Canvas 2D 画外卖盒、餐具和三色垃圾桶，按旁白逐字时间演示沥油、挑餐具、倒进桶、洗净晾干、归类
// 素材：生图（主播）、生视频（主播口播动作）、语音合成（旁白）、音乐库配乐与音效。分镜切点、物品弹出都用 cueTime 从旁白时间里取
const INK = '#1d3b2f', GREEN = '#2e9e5b', BLUE = '#2f7fd1', GREY = '#68707c', MINT = '#dcefe4';
const TXT = ['吃完的外卖盒，', '怎么分类？', '外卖盒分类', '阿浣 · 分类小课堂', '厨余垃圾', '可回收物', '其他垃圾', '剩饭剩菜',
  '沥干油水', '挑出包装和餐具', '倒进厨余桶', '装厨余的塑料袋', '硬的塑料盒', '洗干净', '晾干', '泡沫饭盒', '塑料袋', '保鲜膜',
  '回收价值低', '一次性筷子', '勺子', '用过的纸巾', '沾了油的纸', '外卖盒这样分', '以你所在城市的规定为准', '包装', '餐具', '油水', '筷子、勺子、纸巾'];

scene({
  id: 'G-053', name: '卡通主播口播·外卖盒分类', dur: 25, still: 13.6,
  fonts: ["900 40px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "400 40px 'Noto Sans SC'"],
  text: TXT.join('') + '吃完的外卖盒怎么分类剩饭剩菜是厨余垃圾先沥干油水挑出包装和餐具再倒进厨余垃圾桶装厨余的塑料袋扔其他垃圾硬的塑料盒洗干净晾干可以当可回收物泡沫饭盒塑料袋保鲜膜一次性筷子勺子用过的纸巾沾了油的纸也扔具体以你所在城市的规定为准，、？：',
  async init() {
    const A = await loadAssets();
    const img = await loadImage('host.jpg');
    const v = await loadVideo('talk.mp4');
    const vo = A.items.find(i => i.lines), vend = vo.at + vo.lines[vo.lines.length - 1].t1;
    const T = k => cueTime(A, k, 0);
    const c = {
      L2: T('剩饭'), dry: T('沥干'), pick: T('挑出'), pour: T('倒进'), L5: T('装厨余'), L6: T('硬的'), wet: T('晾干'), L7: T('可以当'),
      L8: T('泡沫'), bag: T('饭盒、塑料袋') + .25, film: T('保鲜膜'), L9: T('扔其他垃圾'), L10: T('一次性'), spoon: T('勺子'),
      tissue: T('用过的纸巾'), oily: T('沾了油'), L11: T('也扔'), L12: T('具体'), toss5: T('扔其他垃圾'),
    };
    // L9 的「扔其他垃圾」第一次出现在 L5 那句里，取 L8 之后那一处
    c.L9 = cueTimeAfter(A, '扔其他垃圾', c.L8);
    const cuts = [0, c.L2 - .15, c.L5 - .1, c.L6 - .1, c.L8 - .2, c.L10 - .1, c.L12 - .1, 25];
    // 主播图的工作画布、羽化遮罩
    const hc = mk(1024, 1024), wc = mk(1024, 1024), mask = mk(1024, 1024);
    const g = mask.getContext('2d');
    g.fillStyle = '#000'; g.fillRect(0, 0, 1024, 1024);
    g.globalCompositeOperation = 'destination-in';
    let gr = g.createLinearGradient(0, 0, 1024, 0);
    gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(.18, '#000'); gr.addColorStop(.82, '#000'); gr.addColorStop(1, 'rgba(0,0,0,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
    gr = g.createLinearGradient(0, 0, 0, 1024); gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(HOST_DY / 1024 + .01, 'rgba(0,0,0,0)'); gr.addColorStop(HOST_DY / 1024 + .17, '#000'); gr.addColorStop(1, '#000');
    g.fillStyle = gr; g.fillRect(0, 0, 1024, 1024);
    return { A, img, v, vend, c, cuts, hc, wc, mask };
  },
  async draw(ctx, t, s) {
    const u = SHORT / 1080;
    // 背景：和主播图的薄荷绿底色接上，上深下浅
    const bg = ctx.createLinearGradient(0, 0, 0, H);
    bg.addColorStop(0, '#c9d9cc'); bg.addColorStop(1, '#e6f2e8');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // 背景上缓慢漂浮的浅色圆点
    for (let i = 0; i < 14; i++) {
      const x = (hash1(i) * W + t * 12 * u * (hash1(i + 50) - .5)) % W, y = (hash1(i + 9) * H + Math.sin(t * .6 + i) * 14 * u);
      ctx.beginPath(); ctx.arc(x, y, (10 + 26 * hash1(i + 3)) * u, 0, TAU); ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.fill();
    }
    const L = layout();
    await drawHost(ctx, t, s, L);
    drawCard(ctx, t, s, L);
    // 名牌
    const nb = eOutBack(inv(.15, .6, t));
    ctx.save(); ctx.globalAlpha = clamp(nb);
    ctx.font = `900 ${L.tag.size}px 'Noto Sans SC'`;
    const tw = ctx.measureText(TXT[3]).width + L.tag.size * 1.3;
    ctx.translate(L.tag.x, L.tag.y); ctx.scale(nb, nb);
    rr(ctx, 0, -L.tag.size * .8, tw, L.tag.size * 1.6, L.tag.size * .8); ctx.fillStyle = INK; ctx.fill();
    ctx.fillStyle = '#fff'; ctx.textBaseline = 'middle'; ctx.fillText(TXT[3], L.tag.size * .65, 2 * u);
    ctx.restore();
    // 字幕
    const cu = cueAt(s.A, t);
    if (cu) caption(ctx, cu.text, { size: L.sub.size, y: L.sub.y, x: L.sub.x, maxW: L.sub.maxW, bg: 'rgba(29,59,47,.86)' });
  },
});

function cueTimeAfter(A, kw, after) {
  for (const it of A.items) {
    if (!it.lines) continue;
    const at = +it.at || 0;
    for (const l of it.lines) {
      const i = l.text.indexOf(kw), tt = at + l.t0 + (l.t1 - l.t0) * i / l.text.length;
      if (i >= 0 && tt > after) return tt;
    }
  }
  return after + 2;
}

// ---------- 版面：横屏主播在左、卡片在右；竖屏卡片在上、主播在下 ----------
function layout() {
  const u = SHORT / 1080;
  if (LAND) {
    const card = { x: W * .43, y: H * .065, w: W * .54, h: H * .74 };
    return {
      card, host: { x: -70 * u, y: 70 * u, s: 1010 * u },
      sub: { x: card.x + card.w / 2, y: H - 52 * u, size: 42, maxW: card.w },
      tag: { x: 46 * u, y: H - 70 * u, size: 40 * u },
    };
  }
  const card = { x: W * .05, y: H * .085, w: W * .9, h: H * .455 };
  return {
    card, host: { x: 30 * u, y: H - 975 * u, s: 1020 * u },
    sub: { x: W / 2, y: card.y + card.h + 118 * u, size: 44, maxW: W * .9 },
    tag: { x: 54 * u, y: H - 232 * u, size: 40 * u },
  };
}

// ---------- 主播：生成的说话视频（手势、身体都在动），按分镜切点拼段 ----------
// 视频 10 秒里 4.5–8.4 秒手里多出一个小盒子，只用 A 段 0–4.45 秒和 B 段 8.5–10 秒；段内往返播放，换段只发生在右边卡片换镜的时刻
const VA = [0, 4.45], VB = [8.5, 10.0];
function ppAt(r, p0, dir, dt) {
  const len = r[1] - r[0], per = 2 * len;
  let u = (dir > 0 ? p0 - r[0] : per - (p0 - r[0])) + dt;
  u = ((u % per) + per) % per;
  return r[0] + (u <= len ? u : per - u);
}
function hostVT(t, s) {
  const k = s.cuts, ve = s.vend;
  if (t >= ve) return 0;                                   // 说完：停在第一帧（闭嘴微笑）
  if (t >= k[6]) return ppAt(VA, Math.min(ve - k[6], VA[1]), -1, t - k[6]);   // 倒着放，正好在说完时回到第一帧
  if (t >= k[5]) return ppAt(VA, 0, 1, t - k[5]);
  if (t >= k[4]) return ppAt(VB, VB[0], 1, t - k[4]);
  if (t >= k[3]) return ppAt(VA, VA[1], -1, t - k[3]);
  if (t >= k[2]) return ppAt(VB, VB[0], 1, t - k[2]);
  return ppAt(VA, 0, 1, t);
}
async function drawHost(ctx, t, s, L) {
  await s.v.at(Math.min(hostVT(t, s), s.v.dur - 1 / FPS));
  const w = s.wc.getContext('2d');
  w.setTransform(1, 0, 0, 1, 0, 0); w.globalCompositeOperation = 'source-over'; w.clearRect(0, 0, 1024, 1024);
  // 视频里角色比定妆图站得高一些：整体下移，让头的位置和大小接近原来
  w.filter = 'brightness(1.12) saturate(1.18)';   // 视频底色比定妆图暗、偏灰：提亮到和页面底色接上
  w.drawImage(s.v.el, 0, HOST_DY, 1024, 1024);
  w.filter = 'none';
  w.globalCompositeOperation = 'destination-in'; w.drawImage(s.mask, 0, 0);
  const { x, y, s: sz } = L.host;
  let hop = 0;
  for (const c of s.cuts.slice(1, -1)) { const p = (t - c) / .45; if (p > 0 && p < 1) hop = Math.max(hop, Math.sin(Math.PI * p)); }
  const rot = .006 * Math.sin(t * .8) + .01 * hop, br = 1 + .004 * Math.sin(t * 2.1);
  ctx.save();
  ctx.translate(x + sz / 2, y + sz - hop * 14 * SHORT / 1080); ctx.rotate(rot); ctx.scale(1, br);
  ctx.drawImage(s.wc, -sz / 2, -sz, sz, sz);
  ctx.restore();
}
const HOST_DY = 40;

// ---------- 卡片：分镜一个一个滑进来 ----------
function drawCard(ctx, t, s, L) {
  const u = SHORT / 1080, { x, y, w, h } = L.card;
  const ent = eOutBack(inv(0, .45, t));
  ctx.save();
  ctx.translate(x + w / 2, y + h / 2); ctx.scale(lerp(.9, 1, ent), lerp(.9, 1, ent)); ctx.translate(-(x + w / 2), -(y + h / 2));
  ctx.globalAlpha = clamp(ent * 1.5);
  ctx.shadowColor = 'rgba(29,59,47,.22)'; ctx.shadowBlur = 40 * u; ctx.shadowOffsetY = 12 * u;
  rr(ctx, x, y, w, h, 34 * u); ctx.fillStyle = '#fffdf8'; ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.save(); rr(ctx, x, y, w, h, 34 * u); ctx.clip();
  const k = Math.min(w / 1000, h / 800), ox = x + (w - 1000 * k) / 2, oy = y + (h - 800 * k) / 2;
  const cuts = s.cuts, SH = [shot1, shot2, shot3, shot4, shot5, shot6, shot7];
  let i = 0; while (i < SH.length - 1 && t >= cuts[i + 1]) i++;
  const tr = .38;
  const drawShot = (j, dx, a) => {
    ctx.save(); ctx.globalAlpha *= a; ctx.translate(ox + dx * k, oy); ctx.scale(k, k);
    SH[j](ctx, t - cuts[j], t, s.c);
    ctx.restore();
  };
  const p = i > 0 ? inv(cuts[i], cuts[i] + tr, t) : 1;
  if (p < 1) drawShot(i - 1, -eInCubic(p) * 420, 1 - smooth(0, .45, p));
  drawShot(i, (1 - eOutCubic(p)) * 520, smooth(.25, .8, p));
  ctx.restore(); ctx.restore();
}

// ---------- 画法小件（虚拟坐标 1000×800） ----------
function txt(ctx, s, x, y, size, color = INK, weight = 900, align = 'left') {
  ctx.font = `${weight} ${size}px 'Noto Sans SC'`; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y); return ctx.measureText(s).width;
}
function header(ctx, lt, color, chip, title) {
  const a = eOutBack(inv(0, .4, lt));
  ctx.save(); ctx.translate(50, 70); ctx.scale(a, a);
  ctx.font = `900 46px 'Noto Sans SC'`;
  const cw = ctx.measureText(chip).width + 52;
  rr(ctx, 0, -38, cw, 76, 38); ctx.fillStyle = color; ctx.fill();
  txt(ctx, chip, 26, 2, 46, '#fff');
  if (title) txt(ctx, title, cw + 22, 2, 56, INK);
  ctx.restore();
}
function shadow(ctx, x, y, w, a = .14) {
  ctx.beginPath(); ctx.ellipse(x, y, w, w * .14, 0, 0, TAU); ctx.fillStyle = `rgba(29,59,47,${a})`; ctx.fill();
}
// 垃圾桶：x 中心，y 底边
function bin(ctx, x, y, color, label, lid = 0, sc = 1) {
  ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc);
  shadow(ctx, 0, 4, 140);
  const w = 240, h = 250;
  ctx.beginPath(); ctx.moveTo(-w / 2, -h); ctx.lineTo(w / 2, -h); ctx.lineTo(w / 2 - 18, 0); ctx.lineTo(-w / 2 + 18, 0); ctx.closePath();
  ctx.fillStyle = color; ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.12)'; ctx.fillRect(-w / 2 + 14, -h + 20, 26, h - 40);
  // 标签：白底最宽到桶身边缘内侧，字号按量出来的字宽缩到放得下，左右各留 13
  const maxL = w - 36; let size = Math.max(44, 43 / sc), lw = w - 52;
  if (label) {
    ctx.font = `900 ${size}px 'Noto Sans SC'`;
    size *= Math.min(1, (maxL - 26) / ctx.measureText(label).width); ctx.font = `900 ${size}px 'Noto Sans SC'`;
    lw = Math.max(lw, ctx.measureText(label).width + 26);
  }
  rr(ctx, -lw / 2, -h * .62, lw, 74, 14); ctx.fillStyle = 'rgba(255,255,255,.95)'; ctx.fill();
  if (label) txt(ctx, label, 0, -h * .62 + 39, size, color, 900, 'center');
  // 盖子：绕左后角翻开
  ctx.save(); ctx.translate(-w / 2 - 8, -h); ctx.rotate(-lid * .55);
  rr(ctx, 0, -30, w + 16, 34, 12); ctx.fillStyle = shade(color, -.18); ctx.fill();
  rr(ctx, (w + 16) / 2 - 40, -46, 80, 20, 8); ctx.fill();
  ctx.restore();
  ctx.restore();
}
function shade(hex, k) {
  const [r, g, b] = hex2rgb(hex), f = v => Math.round(clamp(k < 0 ? v * (1 + k) : v + (255 - v) * k, 0, 255));
  return `rgb(${f(r)},${f(g)},${f(b)})`;
}
// 外卖盒（白色餐盒、带剩菜）：x 中心，y 底边
function takeout(ctx, x, y, sc, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(o.rot || 0); ctx.scale(sc, sc);
  if (o.shadow !== false) shadow(ctx, 0, 6, 120, .12);
  const w = 230, h = 120;
  if (o.food !== false) {
    const R = mulberry32(5);
    for (let i = 0; i < 26; i++) {
      const fx = (R() - .5) * 190, fy = -h + 6 - R() * 34 * Math.cos(fx / 120), r = 12 + R() * 14;
      ctx.beginPath(); ctx.ellipse(fx, fy, r, r * .75, R() * 3, 0, TAU);
      ctx.fillStyle = ['#f3e3b5', '#d9822b', '#b5562b', '#7fb24a', '#f6eccd', '#e0a13a'][i % 6]; ctx.fill();
    }
  }
  ctx.beginPath(); ctx.moveTo(-w / 2, -h); ctx.lineTo(w / 2, -h); ctx.lineTo(w / 2 - 22, 0); ctx.lineTo(-w / 2 + 22, 0); ctx.closePath();
  ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = '#cfd8d2'; ctx.lineWidth = 4; ctx.stroke();
  ctx.fillStyle = '#e9efe9'; ctx.fillRect(-w / 2 + 18, -h * .45, w - 36, 6);
  rr(ctx, -w / 2 - 8, -h - 10, w + 16, 16, 8); ctx.fillStyle = '#f4f7f4'; ctx.fill(); ctx.stroke();
  ctx.restore();
}
// 盒盖（透明塑料）
function lid(ctx, x, y, sc, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc);
  ctx.beginPath(); ctx.moveTo(-125, 0); ctx.quadraticCurveTo(-120, -50, -90, -52); ctx.lineTo(90, -52); ctx.quadraticCurveTo(120, -50, 125, 0); ctx.closePath();
  ctx.fillStyle = 'rgba(214,236,244,.85)'; ctx.fill(); ctx.strokeStyle = '#9cc3d3'; ctx.lineWidth = 4; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-70, -40); ctx.lineTo(-20, -40); ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = 6; ctx.stroke();
  ctx.restore();
}
// 硬塑料盒（透明、带棱）
function hardBox(ctx, x, y, sc, o = {}) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(o.rot || 0); ctx.scale(sc, sc);
  if (o.shadow !== false) shadow(ctx, 0, 6, 130, .12);
  const w = 250, h = 130;
  rr(ctx, -w / 2, -h, w, h, 26); ctx.fillStyle = 'rgba(203,229,240,.9)'; ctx.fill();
  ctx.strokeStyle = '#7fb0c9'; ctx.lineWidth = 5; ctx.stroke();
  ctx.strokeStyle = 'rgba(127,176,201,.6)'; ctx.lineWidth = 3;
  for (const fx of [-60, 0, 60]) { ctx.beginPath(); ctx.moveTo(fx, -h + 22); ctx.lineTo(fx, -16); ctx.stroke(); }
  rr(ctx, -w / 2 - 10, -h - 14, w + 20, 22, 10); ctx.fillStyle = 'rgba(180,215,230,.95)'; ctx.fill(); ctx.strokeStyle = '#7fb0c9'; ctx.lineWidth = 4; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-w / 2 + 22, -h + 24); ctx.lineTo(-w / 2 + 22, -30); ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 8; ctx.lineCap = 'round'; ctx.stroke();
  if (o.dirt) {
    const R = mulberry32(11);
    for (let i = 0; i < 9; i++) { ctx.beginPath(); ctx.ellipse((R() - .5) * 180, -h * (.25 + R() * .55), 10 + R() * 12, 7 + R() * 6, R() * 3, 0, TAU); ctx.fillStyle = `rgba(196,120,40,${.55 * o.dirt})`; ctx.fill(); }
  }
  ctx.restore();
}
// 泡沫饭盒（白色翻盖）
function foam(ctx, x, y, sc, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc);
  shadow(ctx, 0, 4, 110, .1);
  rr(ctx, -110, -70, 220, 70, 20); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = '#d6dcd8'; ctx.lineWidth = 4; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-110, -70); ctx.quadraticCurveTo(-100, -150, -20, -160); ctx.lineTo(20, -160); ctx.quadraticCurveTo(100, -150, 110, -70); ctx.closePath();
  ctx.fillStyle = '#fbfbf8'; ctx.fill(); ctx.stroke();
  const R = mulberry32(3);
  ctx.fillStyle = 'rgba(190,198,194,.5)';
  for (let i = 0; i < 40; i++) { ctx.beginPath(); ctx.arc((R() - .5) * 190, -10 - R() * 130, 2.4, 0, TAU); ctx.fill(); }
  ctx.fillStyle = '#e8ece9'; ctx.fillRect(-100, -74, 200, 8);
  ctx.restore();
}
// 塑料袋
function bag(ctx, x, y, sc, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc);
  ctx.beginPath(); ctx.moveTo(-90, -150); ctx.quadraticCurveTo(-70, -215, -40, -150); ctx.moveTo(90, -150); ctx.quadraticCurveTo(70, -215, 40, -150);
  ctx.strokeStyle = 'rgba(230,236,240,.95)'; ctx.lineWidth = 16; ctx.lineCap = 'round'; ctx.stroke();
  ctx.strokeStyle = '#b9c4cb'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-100, -150); ctx.lineTo(100, -150); ctx.quadraticCurveTo(122, -40, 92, 0); ctx.lineTo(-92, 0); ctx.quadraticCurveTo(-122, -40, -100, -150);
  ctx.fillStyle = 'rgba(240,244,246,.94)'; ctx.fill(); ctx.strokeStyle = '#b9c4cb'; ctx.lineWidth = 4; ctx.stroke();
  ctx.strokeStyle = 'rgba(160,175,185,.6)'; ctx.lineWidth = 3;
  [[-50, -120, -30, -40], [10, -130, 30, -60], [55, -100, 60, -20]].forEach(([a, b, c, d]) => { ctx.beginPath(); ctx.moveTo(a, b); ctx.quadraticCurveTo(a + 18, (b + d) / 2, c, d); ctx.stroke(); });
  ctx.restore();
}
// 保鲜膜（一卷 + 拉出的一段）
function film(ctx, x, y, sc, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc);
  shadow(ctx, 0, 4, 110, .1);
  ctx.beginPath(); ctx.moveTo(-60, -60); ctx.lineTo(80, -40); ctx.quadraticCurveTo(100, 10, 60, 0); ctx.lineTo(-60, -10); ctx.closePath();
  ctx.fillStyle = 'rgba(214,236,244,.7)'; ctx.fill(); ctx.strokeStyle = '#a9cbd8'; ctx.lineWidth = 3; ctx.stroke();
  rr(ctx, -120, -110, 200, 56, 28); ctx.fillStyle = '#e2f1f6'; ctx.fill(); ctx.strokeStyle = '#8fbccc'; ctx.lineWidth = 4; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(-120 + 28, -82, 14, 24, 0, 0, TAU); ctx.fillStyle = '#c9a77a'; ctx.fill();
  ctx.beginPath(); ctx.moveTo(-60, -98); ctx.lineTo(40, -98); ctx.strokeStyle = 'rgba(255,255,255,.95)'; ctx.lineWidth = 6; ctx.stroke();
  ctx.restore();
}
function chopsticks(ctx, x, y, sc, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc);
  for (const d of [-12, 12]) {
    ctx.beginPath(); ctx.moveTo(-130, d * .9 - 3); ctx.lineTo(130, d * .4 - 1.5); ctx.lineTo(130, d * .4 + 1.5); ctx.lineTo(-130, d * .9 + 6); ctx.closePath();
    ctx.fillStyle = '#e2c08a'; ctx.fill(); ctx.strokeStyle = '#b8935b'; ctx.lineWidth = 2.5; ctx.stroke();
  }
  ctx.restore();
}
function spoon(ctx, x, y, sc, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc);
  rr(ctx, -110, -9, 140, 18, 9); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = '#c9d2cd'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.ellipse(70, 0, 52, 34, 0, 0, TAU); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.ellipse(70, 0, 36, 22, 0, 0, TAU); ctx.fillStyle = '#eef2ef'; ctx.fill();
  ctx.restore();
}
function tissue(ctx, x, y, sc, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc);
  const R = mulberry32(21), pts = [];
  for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, r = 80 + R() * 26; pts.push([Math.cos(a) * r * 1.1, Math.sin(a) * r * .8]); }
  ctx.beginPath(); pts.forEach(([a, b], i) => (i ? ctx.lineTo(a, b) : ctx.moveTo(a, b))); ctx.closePath();
  ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.strokeStyle = '#cdd5d1'; ctx.lineWidth = 3; ctx.stroke();
  ctx.strokeStyle = 'rgba(170,182,178,.7)';
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.moveTo((R() - .5) * 120, (R() - .5) * 90); ctx.lineTo((R() - .5) * 120, (R() - .5) * 90); ctx.stroke(); }
  ctx.restore();
}
function oilyPaper(ctx, x, y, sc, rot = 0) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(rot); ctx.scale(sc, sc);
  ctx.beginPath(); ctx.moveTo(-100, -70); ctx.lineTo(95, -80); ctx.lineTo(105, 70); ctx.lineTo(-90, 78); ctx.closePath();
  ctx.fillStyle = '#d8b27c'; ctx.fill(); ctx.strokeStyle = '#a9824d'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(95, -80); ctx.lineTo(60, -40); ctx.lineTo(105, -30); ctx.closePath(); ctx.fillStyle = '#c49a62'; ctx.fill();
  const R = mulberry32(8);
  for (let i = 0; i < 6; i++) { ctx.beginPath(); ctx.ellipse((R() - .5) * 150, (R() - .5) * 110, 16 + R() * 18, 12 + R() * 12, R() * 3, 0, TAU); ctx.fillStyle = 'rgba(150,95,30,.45)'; ctx.fill(); }
  ctx.restore();
}
function drop(ctx, x, y, r, color) {
  ctx.beginPath(); ctx.moveTo(x, y - r * 1.8); ctx.quadraticCurveTo(x + r * 1.1, y - r * .2, x, y + r); ctx.quadraticCurveTo(x - r * 1.1, y - r * .2, x, y - r * 1.8);
  ctx.fillStyle = color; ctx.fill();
}
function sparkle(ctx, x, y, r, a = 1) {
  ctx.save(); ctx.globalAlpha *= a; ctx.translate(x, y); ctx.beginPath();
  for (let i = 0; i < 8; i++) { const rr_ = i % 2 ? r * .28 : r, an = i / 8 * TAU; ctx.lineTo(Math.cos(an) * rr_, Math.sin(an) * rr_); }
  ctx.closePath(); ctx.fillStyle = '#ffd54a'; ctx.fill(); ctx.restore();
}
// 步骤条：圆里写号或对勾，active 时高亮
function step(ctx, x, y, w, n, label, a, on, color) {
  if (a <= 0) return;
  ctx.save(); ctx.globalAlpha *= clamp(a * 1.5); ctx.translate(x + (1 - eOutBack(a)) * 80, y);
  rr(ctx, 0, -46, w, 92, 46); ctx.fillStyle = on ? color : '#eef4f0'; ctx.fill();
  ctx.beginPath(); ctx.arc(46, 0, 30, 0, TAU); ctx.fillStyle = on ? '#fff' : color; ctx.fill();
  txt(ctx, n, 46, 2, 36, on ? color : '#fff', 900, 'center');
  txt(ctx, label, 92, 2, 44, on ? '#fff' : INK, 900);
  ctx.restore();
}
// 物品飞进桶：从 (x0,y0) 沿抛物线到 (x1,y1)，p 0–1
function arc(x0, y0, x1, y1, p, hgt = 160) {
  return [lerp(x0, x1, p), lerp(y0, y1, p) - Math.sin(Math.PI * p) * hgt];
}
function itemCard(ctx, x, y, w, h, a, label, icon, out) {
  if (a <= 0) return;
  ctx.save(); ctx.translate(x + w / 2, y + h / 2); const sc = eOutBack(a); ctx.scale(sc, sc); ctx.globalAlpha *= clamp(a * 2) * (1 - out);
  ctx.shadowColor = 'rgba(29,59,47,.16)'; ctx.shadowBlur = 18; ctx.shadowOffsetY = 6;
  rr(ctx, -w / 2, -h / 2, w, h, 26); ctx.fillStyle = '#ffffff'; ctx.fill(); ctx.shadowColor = 'transparent';
  ctx.strokeStyle = '#dfe8e2'; ctx.lineWidth = 3; ctx.stroke();
  icon(ctx);
  txt(ctx, label, 0, h / 2 - 44, 44, INK, 900, 'center');
  ctx.restore();
}

// ---------- 分镜 ----------
// 1 片头：标题 + 外卖盒落下、开盖
function shot1(ctx, lt, t, c) {
  const a = eOutCubic(inv(0, .35, lt));
  ctx.save(); ctx.globalAlpha *= a;
  txt(ctx, TXT[0], 70, 150, 92, INK, 900);
  ctx.save(); txt(ctx, TXT[1], 70, 262, 92, GREEN, 900); ctx.restore();
  ctx.restore();
  // 下划线
  const ul = eOutCubic(inv(.4, .9, lt));
  ctx.fillStyle = 'rgba(255,213,74,.7)'; ctx.fillRect(70, 300, 470 * ul, 18);
  // 盒子落下
  const fall = inv(.15, .7, lt), by = lerp(-200, 690, eOutBounce(fall));
  const pop = inv(.9, 1.3, lt);
  const bx = 690;
  takeout(ctx, bx, by, 1.15);
  lid(ctx, lerp(bx, bx + 150, eOutCubic(pop)), by - 1.15 * 128 - eOutBack(pop) * 120, 1.1, pop * .5);
  if (pop > 0) for (let i = 0; i < 5; i++) sparkle(ctx, bx - 160 + i * 80, by - 230 - 40 * Math.sin(i * 2.1) - pop * 40, 22 * (1 - pop) + 6, 1 - pop);
  // 三个小桶在左下排队晃动
  [[GREEN, 140], [BLUE, 290], [GREY, 440]].forEach(([col, x], i) => {
    const e = eOutBack(inv(.5 + i * .12, .9 + i * .12, lt));
    if (e <= 0) return;
    ctx.save(); ctx.translate(x, 720); ctx.rotate(Math.sin(t * 3 + i) * .04); ctx.scale(.5 * e, .5 * e);
    bin(ctx, 0, 0, col, ''); ctx.restore();
  });
}
function eOutBounce(x) {
  const n = 7.5625, d = 2.75;
  if (x < 1 / d) return n * x * x;
  if (x < 2 / d) return n * (x -= 1.5 / d) * x + .75;
  if (x < 2.5 / d) return n * (x -= 2.25 / d) * x + .9375;
  return n * (x -= 2.625 / d) * x + .984375;
}
// 2 厨余：沥干油水 → 挑出包装和餐具 → 倒进厨余桶
function shot2(ctx, lt, t, c) {
  header(ctx, lt, GREEN, '厨余垃圾', TXT[7]);
  const t0 = c.L2 - .15, dry = c.dry - t0, pick = c.pick - t0, pour = c.pour - t0;
  // 步骤条（右栏）
  const on = lt >= pour ? 3 : lt >= pick ? 2 : lt >= dry ? 1 : 0;
  step(ctx, 560, 250, 410, '1', TXT[8], inv(dry - .1, dry + .3, lt), on === 1, GREEN);
  step(ctx, 560, 370, 410, '2', TXT[9], inv(pick - .1, pick + .3, lt), on === 2, GREEN);
  step(ctx, 560, 490, 410, '3', TXT[10], inv(pour - .1, pour + .3, lt), on === 3, GREEN);
  // 桶从下面升起
  const binE = eOutBack(inv(.25, .7, lt));
  const lidOpen = smooth(pour, pour + .25, lt) * (1 - smooth(pour + 1.1, pour + 1.4, lt));
  if (binE > .001) bin(ctx, 270, lerp(1300, 765, binE), GREEN, '厨余垃圾', lidOpen, .95);
  // 盒子：先沥油（倾斜、滴油），再被挑走餐具，最后移到桶上倒
  const tiltDry = smooth(dry, dry + .35, lt) * (1 - smooth(pick - .25, pick, lt));
  const mv = eInOutCubic(inv(pour - .3, pour + .2, lt)), tiltPour = smooth(pour + .15, pour + .55, lt) * (1 - smooth(pour + 1.0, pour + 1.3, lt));
  const bx = lerp(270, 300, mv), by = lerp(480, 360, mv), rot = .35 * tiltDry + 2.1 * tiltPour;
  // 盒盖、筷子、勺子先在盒子上方，挑出时飞走
  const pk = eInOutCubic(inv(pick, pick + .55, lt));
  if (pk < 1) {
    ctx.save(); ctx.globalAlpha *= 1 - smooth(.6, 1, pk);
    chopsticks(ctx, lerp(bx + 10, bx + 520, pk), lerp(by - 150, by - 330, pk) + Math.sin(pk * Math.PI) * -60, .9, lerp(-.25, .8, pk));
    spoon(ctx, lerp(bx - 40, bx - 260, pk), lerp(by - 175, by - 360, pk), .8, lerp(.3, -.9, pk));
    lid(ctx, lerp(bx + 120, bx + 560, pk), lerp(by - 125, by - 60, pk), .9, lerp(.35, 1.2, pk));
    ctx.restore();
  }
  if (pk > 0 && pk < 1) {
    ctx.save(); ctx.globalAlpha *= Math.sin(Math.PI * pk);
    txt(ctx, TXT[25] + '、' + TXT[26], bx + 120, by - 300, 44, GREEN, 900, 'left'); ctx.restore();
  }
  const pourOut = smooth(pour + .9, pour + 1.15, lt);
  ctx.save(); ctx.globalAlpha *= 1 - pourOut;
  takeout(ctx, bx, by, 1, { rot, food: lt < pour + .5, shadow: mv < .1 });
  ctx.restore();
  // 滴油
  if (tiltDry > .3) {
    for (let i = 0; i < 6; i++) {
      const p = ((lt - dry - .2) * 1.6 + i / 6) % 1;
      if (lt - dry - .2 < i / 6 / 1.6) continue;
      ctx.save(); ctx.globalAlpha *= tiltDry * (1 - p);
      drop(ctx, bx + 110, by - 20 + p * 230, 11, '#e0a52b'); ctx.restore();
    }
    ctx.save(); ctx.globalAlpha *= tiltDry; txt(ctx, TXT[27], bx + 150, by + 120, 44, '#c88618', 900); ctx.restore();
  }
  // 倒出的剩菜落进桶
  if (lt > pour + .4 && lt < pour + 1.4) {
    const R = mulberry32(9);
    for (let i = 0; i < 16; i++) {
      const st = pour + .4 + R() * .45, p = clamp((lt - st) / .45), fx = 300 + 40 + (R() - .5) * 60;
      if (p <= 0 || p >= 1) continue;
      ctx.beginPath(); ctx.ellipse(fx + (R() - .5) * 60 * p, 380 + p * p * 220, 12, 9, R() * 3, 0, TAU);
      ctx.fillStyle = ['#f3e3b5', '#d9822b', '#b5562b', '#7fb24a'][i % 4]; ctx.fill();
    }
  }
}
// 3 塑料袋：从厨余桶里提出来，扔进其他垃圾桶
function shot3(ctx, lt, t, c) {
  header(ctx, lt, GREY, '其他垃圾', TXT[11]);
  const t0 = c.L5 - .1, lift = c.L5 + .15 - t0, fly = c.toss5 - .1 - t0;
  bin(ctx, 250, 760, GREEN, '厨余垃圾', smooth(lift - .2, lift + .1, lt) * (1 - smooth(lift + .8, lift + 1.1, lt)), .95);
  const gl = smooth(fly + .4, fly + .6, lt) * (1 - smooth(fly + 1.1, fly + 1.4, lt));
  bin(ctx, 740, 760, GREY, '其他垃圾', gl, .95);
  const up = eOutBack(inv(lift, lift + .55, lt)), f = eInOutCubic(inv(fly, fly + .7, lt));
  let [x, y] = [250, lerp(560, 400, up)];
  if (f > 0) [x, y] = arc(250, 400, 740, 520, f, 170);
  ctx.save();
  ctx.beginPath(); ctx.rect(0, 0, 1000, f > .85 ? 520 + 0 : 800); ctx.clip();
  if (up > 0 || f > 0) {
    ctx.globalAlpha *= 1 - smooth(.9, 1, f);
    bag(ctx, x, y, .85, Math.sin(t * 5) * .06 + f * .4);
    // 袋里还有点剩菜：提起来的时候看得出
  }
  ctx.restore();
  // 箭头
  const ar = smooth(fly - .3, fly, lt) * (1 - smooth(fly + .9, fly + 1.2, lt));
  if (ar > 0) {
    ctx.save(); ctx.globalAlpha *= ar; ctx.strokeStyle = GREY; ctx.lineWidth = 10; ctx.lineCap = 'round'; ctx.setLineDash([2, 22]);
    ctx.beginPath(); ctx.moveTo(360, 330); ctx.quadraticCurveTo(500, 220, 640, 330); ctx.stroke(); ctx.restore();
  }
}
// 4 硬塑料盒：洗干净 → 晾干 → 可回收物
function shot4(ctx, lt, t, c) {
  header(ctx, lt, BLUE, '可回收物', TXT[12]);
  const t0 = c.L6 - .1, wash = c.L6 + .5 - t0, wet = c.wet - t0, rec = c.L7 - t0;
  step(ctx, 590, 250, 380, '✓', TXT[13], inv(wash - .1, wash + .3, lt), lt >= wash && lt < wet, BLUE);
  step(ctx, 590, 370, 380, '✓', TXT[14], inv(wet - .1, wet + .3, lt), lt >= wet && lt < rec, BLUE);
  const binE = eOutBack(inv(.25, .7, lt));
  const lidO = smooth(rec + .1, rec + .3, lt) * (1 - smooth(rec + .9, rec + 1.2, lt));
  if (binE > .001) bin(ctx, 760, lerp(1300, 765, binE), BLUE, '可回收物', lidO, .9);
  // 盒子：洗的时候抖动，晾干后飞进蓝桶
  const shake = lt > wash && lt < wet ? Math.sin(lt * 40) * .04 : 0;
  const f = eInOutCubic(inv(rec + .25, rec + .85, lt));
  let [x, y] = [300, 520];
  if (f > 0) [x, y] = arc(300, 520, 760, 560, f, 200);
  ctx.save(); ctx.globalAlpha *= 1 - smooth(.85, 1, f);
  hardBox(ctx, x, y, 1 - .3 * f, { rot: shake + f * 1.2, dirt: 1 - smooth(wash, wash + .9, lt), shadow: f === 0 });
  ctx.restore();
  // 水：水滴往下打、泡泡往上冒
  const wa = smooth(wash - .1, wash + .2, lt) * (1 - smooth(wet - .1, wet + .2, lt));
  if (wa > 0) {
    for (let i = 0; i < 12; i++) {
      const p = ((lt * 1.8) + hash1(i) ) % 1;
      ctx.save(); ctx.globalAlpha *= wa;
      drop(ctx, 300 + (hash1(i + 3) - .5) * 260, 200 + p * 260, 12, 'rgba(70,160,220,.8)');
      ctx.beginPath(); ctx.arc(300 + (hash1(i + 9) - .5) * 280, 440 - p * 160, 8 + 10 * hash1(i + 4), 0, TAU);
      ctx.strokeStyle = 'rgba(70,160,220,.7)'; ctx.lineWidth = 3; ctx.stroke();
      ctx.restore();
    }
  }
  // 晾干：风的线条、亮光
  const da = smooth(wet - .1, wet + .2, lt) * (1 - smooth(rec + .1, rec + .3, lt));
  if (da > 0) {
    ctx.save(); ctx.globalAlpha *= da; ctx.strokeStyle = 'rgba(47,127,209,.55)'; ctx.lineWidth = 7; ctx.lineCap = 'round';
    for (let i = 0; i < 4; i++) {
      const p = ((lt * 1.4) + i / 4) % 1, yy = 300 + i * 55;
      ctx.beginPath(); ctx.moveTo(40 + p * 120, yy); ctx.quadraticCurveTo(90 + p * 120, yy - 22, 140 + p * 140, yy); ctx.stroke();
    }
    for (let i = 0; i < 3; i++) sparkle(ctx, 220 + i * 90, 360 - (i % 2) * 50, 18 + 6 * Math.sin(lt * 6 + i), 1);
    ctx.restore();
  }
  if (f >= 1) for (let i = 0; i < 5; i++) { const q = inv(rec + .85, rec + 1.5, lt); sparkle(ctx, 760 + Math.cos(i * 1.3) * 120 * q, 520 - Math.sin(i * 1.3) * 120 * q, 22 * (1 - q) + 4, 1 - q); }
}
// 5 泡沫饭盒、塑料袋、保鲜膜 → 其他垃圾
function shot5(ctx, lt, t, c) {
  header(ctx, lt, GREY, '其他垃圾', TXT[18]);
  const t0 = c.L8 - .2, ts = [c.L8 - t0, c.bag - t0, c.film - t0], go = c.L9 - t0;
  const lidO = smooth(go + .2, go + .4, lt) * (1 - smooth(go + 1.1, go + 1.4, lt));
  bin(ctx, 500, 790, GREY, '其他垃圾', lidO, .82);
  const items = [[TXT[15], g => foam(g, 0, 30, .72)], [TXT[16], g => bag(g, 0, 50, .6)], [TXT[17], g => film(g, 20, 40, .72)]];
  items.forEach(([label, icon], i) => {
    const a = inv(ts[i], ts[i] + .45, lt), f = eInCubic(inv(go + .1 + i * .12, go + .6 + i * .12, lt));
    const x0 = 60 + i * 300, y0 = 140;
    if (f <= 0) { itemCard(ctx, x0, y0, 280, 300, a, label, icon, 0); return; }
    // 飞进桶：卡片缩小并落向桶口
    const [x, y] = arc(x0 + 140, y0 + 150, 500, 560, f, 60);
    ctx.save(); ctx.translate(x, y); ctx.scale(1 - .7 * f, 1 - .7 * f); ctx.rotate((i - 1) * f * .8); ctx.globalAlpha *= 1 - smooth(.85, 1, f);
    itemCard(ctx, -140, -150, 280, 300, 1, label, icon, 0); ctx.restore();
  });
}
// 6 一次性筷子、勺子、用过的纸巾、沾了油的纸 → 其他垃圾
function shot6(ctx, lt, t, c) {
  header(ctx, lt, GREY, '其他垃圾', '筷子、勺子、纸巾');
  const t0 = c.L10 - .1, ts = [c.L10, c.spoon, c.tissue, c.oily].map(v => v - t0), go = c.L11 - t0;
  const lidO = smooth(go + .2, go + .4, lt) * (1 - smooth(go + 1.1, go + 1.4, lt));
  bin(ctx, 500, 790, GREY, '其他垃圾', lidO, .82);
  const items = [[TXT[19], g => chopsticks(g, 0, -20, .62, -.2)], [TXT[20], g => spoon(g, -10, -20, .75, -.3)],
    [TXT[21], g => tissue(g, 0, -20, .72)], [TXT[22], g => oilyPaper(g, 0, -20, .62, .1)]];
  items.forEach(([label, icon], i) => {
    const a = inv(ts[i], ts[i] + .45, lt), f = eInCubic(inv(go + .1 + i * .1, go + .6 + i * .1, lt));
    const x0 = 40 + (i % 2) * 470, y0 = 120 + Math.floor(i / 2) * 210, cw = 450, chh = 196;
    const ic = g => { g.save(); g.translate(-cw / 2 + 105, 22); icon(g); g.restore(); };
    const card = (g, x, y) => {
      itemCard(g, x, y, cw, chh, a, '', ic, 0);
      if (a > 0) { g.save(); g.globalAlpha *= clamp(a * 2); txt(g, label, x + 205, y + chh / 2 + 2, 46, INK, 900); g.restore(); }
    };
    if (f <= 0) { card(ctx, x0, y0); return; }
    const [x, y] = arc(x0 + cw / 2, y0 + chh / 2, 500, 560, f, 50);
    ctx.save(); ctx.translate(x, y); ctx.scale(1 - .75 * f, 1 - .75 * f); ctx.rotate((i - 1.5) * f * .6); ctx.globalAlpha *= 1 - smooth(.85, 1, f);
    card(ctx, -cw / 2, -chh / 2); ctx.restore();
  });
}
// 7 收尾：三个桶 + 提醒
function shot7(ctx, lt, t, c) {
  txt(ctx, TXT[23], 500, 70, 58, INK, 900, 'center');
  const cols = [[GREEN, '厨余垃圾'], [BLUE, '可回收物'], [GREY, '其他垃圾']];
  cols.forEach(([col, lab], i) => {
    const e = eOutBack(inv(.05 + i * .12, .5 + i * .12, lt)), x = 180 + i * 320, bob = Math.sin(t * 2.4 + i * 1.7) * 6;
    if (e <= 0) return;
    ctx.save(); ctx.translate(x, 600 + bob); ctx.scale(e, e); bin(ctx, 0, 0, col, lab, 0, .9); ctx.restore();
    // 桶上方的代表物
    const ie = eOutBack(inv(.4 + i * .12, .8 + i * .12, lt));
    if (ie <= 0) return;
    ctx.save(); ctx.translate(x, 330 + bob * 1.4); ctx.scale(ie, ie);
    if (i === 0) takeout(ctx, 0, 0, .55, { shadow: false });
    if (i === 1) hardBox(ctx, 0, 0, .55, { shadow: false });
    if (i === 2) { foam(ctx, -30, 0, .42); chopsticks(ctx, 30, -40, .4, -.5); }
    ctx.restore();
  });
  const b = eOutCubic(inv(.5, .9, lt));
  if (b > 0) {
    ctx.save(); ctx.globalAlpha *= b; ctx.translate(0, (1 - b) * 40);
    rr(ctx, 120, 668, 760, 100, 50); ctx.fillStyle = '#fff4cf'; ctx.fill(); ctx.strokeStyle = '#f1c94a'; ctx.lineWidth = 4; ctx.stroke();
    txt(ctx, TXT[24], 500, 720, 50, INK, 900, 'center');
    ctx.restore();
  }
}
