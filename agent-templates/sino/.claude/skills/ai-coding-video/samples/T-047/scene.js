// T-047 奶茶店周报：读这周和上周两张销量表，奶茶杯边涨边数出总杯数、弹出比上周涨跌，横条比出冠军，一排七杯奶茶按每天卖的杯数装满、最忙那杯加盖插吸管，热力格找出单日最高，最后三张卡片小结；数字全从表里算
// 素材：数据（自编的两周销量 CSV，assets.json 里 「数据」是这周，标 role「上周」的那张拿来比，周数从文件名读）；配乐、音效来自音乐库（CC0）
const C = {
  bg: '#F7F0E4', card: '#FFFBF4', ink: '#4A2E1A', soft: '#8A6A50', line: 'rgba(74,46,26,.14)',
  down: '#B8553A', car: '#B9773F', carL: '#E3C39C', carD: '#7A4A24', mat: '#6E9F4E', matL: '#DCEACB', pearl: '#3A2416',
};
const SHOTS = [[0, 5.6], [5.6, 10.8], [10.8, 16.0], [16.0, 20.8], [20.8, 23]];
const STORE = '半糖日记';
const FN = "'Noto Sans SC'", FB = "'Bebas Neue'";

scene({
  id: 'T-047', name: '奶茶店周报', dur: 23, still: 21.9,
  fonts: ["900 40px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "400 40px 'Noto Sans SC'", "400 40px 'Bebas Neue'"],
  text: '半糖日记第周销量这一共卖出杯平均每天约哪款得最好本冠军忙什么时候单日品最高小结周末两占全天的总数比上周多少涨跌了持平是连续两',
  async init() {
    const A = await loadAssets();
    const item = A.items.find(it => it.kind === '数据' && it.role !== '上周');
    const txt = await loadText(item.file.replace(/^assets\//, ''));
    // 表里的品名每周会换：按表里的字再载一次字体
    await Promise.all(this.fonts.map(f => document.fonts.load(f, txt).catch(() => {})));
    const { days, rows } = readTable(txt);
    const total = rows.reduce((a, r) => a + r.sum, 0);
    // 上周的表：只拿总数来比涨跌，没有就不显示
    const prevItem = A.items.find(it => it.role === '上周');
    let prev = null, prevSum = null, prevTop = null;
    if (prevItem) {
      const pr = readTable(await loadText(prevItem.file.replace(/^assets\//, ''))).rows;
      prev = pr.reduce((a, r) => a + r.sum, 0);
      // 每款上周卖了多少（按品名对），上周第一是哪款
      prevSum = Object.fromEntries(pr.map(r => [r.name, r.sum]));
      prevTop = pr.reduce((b, r) => r.sum > b.sum ? r : b, pr[0]).name;
    }
    const dayTot = days.map((_, j) => rows.reduce((a, r) => a + r.v[j], 0));
    const rank = rows.map((r, i) => i).sort((a, b) => rows[b].sum - rows[a].sum || a - b);
    const busy = dayTot.indexOf(Math.max(...dayTot));
    let mx = { r: 0, c: 0, v: -1 };
    rows.forEach((r, i) => r.v.forEach((v, j) => { if (v > mx.v) mx = { r: i, c: j, v }; }));
    const wk = days.map((d, j) => /六|日|天/.test(d) ? j : -1).filter(j => j >= 0);
    const wkSum = wk.reduce((a, j) => a + dayTot[j], 0);
    const m = (item.file + ' ' + (item.title || '')).match(/第\s*(\d+)\s*周/);
    const week = m ? `第${m[1]}周` : '本周';
    return { rows, days, total, dayTot, rank, busy, mx, wk, wkSum, week, prev, prevSum, prevTop };
  },
  draw(ctx, t, s) {
    const u = SHORT / 1080;
    drawBg(ctx, t, u);
    header(ctx, t, s, u);
    const fns = [shotTotal, shotBest, shotDays, shotGrid, shotSum];
    SHOTS.forEach(([a, b], i) => {
      const last = i === SHOTS.length - 1;
      const al = (i === 0 ? 1 : smooth(a, a + .35, t)) * (last ? 1 : 1 - smooth(b - .3, b, t));
      if (al <= 0 || t < a - .01 || t > b + .01) return;
      ctx.save();
      ctx.globalAlpha = al;
      const off = (1 - eOutCubic(inv(a, a + .45, t))) * 40 * u * (i === 0 ? 0 : 1) - (last ? 0 : smooth(b - .3, b, t) * 30 * u);
      if (LAND) ctx.translate(off, 0); else ctx.translate(0, off);
      fns[i](ctx, t - a, b - a, s, u);
      ctx.restore();
    });
  },
});

// ---------- 公共 ----------
function readTable(txt) {
  const lines = txt.replace(/^\uFEFF/, '').trim().split(/\r?\n/).filter(l => l.trim() && !l.startsWith('#'));
  const days = lines[0].split(',').map(s => s.trim()).slice(1);
  const rows = lines.slice(1).map(l => {
    const c = l.split(',').map(s => s.trim());
    const v = days.map((_, j) => Number(c[j + 1]) || 0);
    return { name: c[0], v, sum: v.reduce((a, b) => a + b, 0) };
  });
  return { days, rows };
}
// 和上周比：一句话，涨用抹茶绿、跌用焦糖红
function vsPrev(s) {
  if (s.prev == null) return null;
  const d = s.total - s.prev, pct = s.prev ? Math.round(Math.abs(d) / s.prev * 100) : 0;
  if (d === 0) return { line: '和上周持平', short: '和上周持平', up: 0 };
  const up = d > 0 ? 1 : -1;
  return {
    line: `比上周${up > 0 ? '多' : '少'}卖 ${Math.abs(d)} 杯，${up > 0 ? '涨' : '跌'}了 ${pct}%`,
    short: `比上周 ${up > 0 ? '+' : '−'}${Math.abs(d)} 杯`, up,
  };
}
// 涨跌小箭头
function arrow(ctx, x, y, r, up, col) {
  ctx.fillStyle = col; ctx.beginPath();
  if (up >= 0) { ctx.moveTo(x, y - r); ctx.lineTo(x + r, y + r * .7); ctx.lineTo(x - r, y + r * .7); }
  else { ctx.moveTo(x, y + r); ctx.lineTo(x + r, y - r * .7); ctx.lineTo(x - r, y - r * .7); }
  ctx.closePath(); ctx.fill();
}
function font(w, px, f = FN) { return `${w} ${px}px ${f}`; }
// 字太长时缩小到放得下
function fitFont(ctx, txt, w, px, maxW, f = FN) {
  ctx.font = font(w, px, f);
  const tw = ctx.measureText(txt).width;
  if (tw > maxW) { px = px * maxW / tw; ctx.font = font(w, px, f); }
  return px;
}
function txt(ctx, s, x, y, o = {}) {
  ctx.fillStyle = o.color || C.ink; ctx.textAlign = o.align || 'left'; ctx.textBaseline = o.base || 'alphabetic';
  if (o.maxW) fitFont(ctx, s, o.w || 700, o.px, o.maxW, o.f); else ctx.font = font(o.w || 700, o.px, o.f);
  ctx.fillText(s, x, y);
}
function pop(p) { return p <= 0 ? 0 : eOutBack(clamp(p), 2.2); }
// 安全区：竖屏上下各留 8%
function area(u) {
  return LAND ? { x0: 110 * u, x1: W - 110 * u, y0: 170 * u, y1: H - 70 * u }
    : { x0: 70 * u, x1: W - 70 * u, y0: H * .08 + 120 * u, y1: H * .92 - 10 * u };
}
function title(ctx, s, lt, u, a) {
  const p = eOutCubic(inv(.05, .5, lt));
  ctx.save(); ctx.globalAlpha *= p;
  txt(ctx, s, a.x0, a.y0 + 60 * u + (1 - p) * 20 * u, { px: 68 * u, w: 900 });
  // 标题下的抹茶色短线，跟着画出来
  ctx.fillStyle = C.mat; rr(ctx, a.x0, a.y0 + 84 * u, 120 * u * eOutCubic(inv(.2, .8, lt)), 10 * u, 5 * u); ctx.fill();
  ctx.restore();
}

function drawBg(ctx, t, u) {
  ctx.fillStyle = C.bg; ctx.fillRect(0, 0, W, H);
  // 慢慢往上飘的淡色珍珠，全片不停
  const R = mulberry32(46);
  for (let i = 0; i < 22; i++) {
    const x0 = R() * W, sp = (20 + R() * 30) * u, r = (14 + R() * 46) * u, ph = R() * H;
    const y = H + r - ((ph + t * sp) % (H + 2 * r));
    const x = x0 + Math.sin(t * .6 + i) * 18 * u;
    ctx.fillStyle = rgba(hex2rgb(i % 4 ? C.car : C.mat), .07);
    ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill();
  }
}

function header(ctx, t, s, u) {
  const p = eOutCubic(inv(0, .4, t));
  const y = LAND ? 82 * u : H * .08 + 52 * u, x = LAND ? 110 * u : 70 * u;
  ctx.save(); ctx.globalAlpha = p;
  ctx.fillStyle = C.carD; rr(ctx, x, y - 44 * u, 60 * u, 60 * u, 16 * u); ctx.fill();
  miniCup(ctx, x + 30 * u, y - 14 * u, 34 * u, C.card);
  txt(ctx, `${STORE} · ${s.week}销量`, x + 80 * u, y, { px: 44 * u, w: 700, color: C.carD });
  ctx.restore();
}
function miniCup(ctx, cx, cy, h, col) {
  ctx.fillStyle = col;
  ctx.beginPath(); ctx.moveTo(cx - h * .38, cy - h * .3); ctx.lineTo(cx + h * .38, cy - h * .3);
  ctx.lineTo(cx + h * .28, cy + h * .5); ctx.lineTo(cx - h * .28, cy + h * .5); ctx.closePath(); ctx.fill();
  ctx.fillRect(cx - h * .45, cy - h * .42, h * .9, h * .1);
  ctx.fillRect(cx + h * .02, cy - h * .7, h * .09, h * .3);
}

// 奶茶杯：level 0–1 是茶的高度，pearls 0–1 是珍珠落下的进度
function bigCup(ctx, cx, top, h, level, pearls, t, u) {
  const wT = h * .62, wB = h * .46, bot = top + h;
  const xAt = (y, side) => cx + side * lerp(wT, wB, (y - top) / h) / 2;
  ctx.save();
  // 杯身
  ctx.beginPath(); ctx.moveTo(xAt(top, -1), top); ctx.lineTo(xAt(top, 1), top); ctx.lineTo(xAt(bot, 1), bot); ctx.lineTo(xAt(bot, -1), bot); ctx.closePath();
  ctx.fillStyle = 'rgba(255,251,244,.9)'; ctx.fill();
  ctx.save(); ctx.clip();
  const ly = bot - level * h * .9;
  const g = ctx.createLinearGradient(0, ly, 0, bot); g.addColorStop(0, '#D9AE7E'); g.addColorStop(1, '#B9773F');
  ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx - h, bot + 10);
  for (let x = -h; x <= h; x += 8 * u) ctx.lineTo(cx + x, ly + Math.sin(x / (40 * u) + t * 3) * 7 * u * Math.min(1, level * 4));
  ctx.lineTo(cx + h, bot + 10); ctx.closePath(); ctx.fill();
  // 珍珠：一颗颗落到杯底
  const R = mulberry32(7), n = 26;
  for (let i = 0; i < n; i++) {
    const row = Math.floor(i / 7), col = i % 7;
    const tx = cx + (col - 3 + (row % 2) * .5) * h * .062 + (R() - .5) * 6 * u;
    const ty = bot - h * .045 - row * h * .055 - (R()) * 4 * u;
    const k = clamp(pearls * n * 1.4 - i * 1.4 / 1.0 * .9, 0, 1);
    if (k <= 0) continue;
    const y = lerp(top - h * .1, ty, eOutBack(k, 1.2));
    ctx.fillStyle = C.pearl; ctx.beginPath(); ctx.arc(tx, Math.min(y, ty), h * .027, 0, TAU); ctx.fill();
    ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.beginPath(); ctx.arc(tx - h * .009, Math.min(y, ty) - h * .009, h * .008, 0, TAU); ctx.fill();
  }
  ctx.restore();
  ctx.lineWidth = 8 * u; ctx.strokeStyle = C.carD; ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(xAt(top, -1), top); ctx.lineTo(xAt(bot, -1), bot); ctx.lineTo(xAt(bot, 1), bot); ctx.lineTo(xAt(top, 1), top); ctx.stroke();
  // 杯盖和吸管
  ctx.fillStyle = C.carD; rr(ctx, cx - wT / 2 - 14 * u, top - 26 * u, wT + 28 * u, 30 * u, 12 * u); ctx.fill();
  ctx.beginPath(); ctx.ellipse(cx, top - 24 * u, wT * .42, h * .09, 0, Math.PI, TAU); ctx.fill();
  ctx.fillStyle = C.mat; ctx.save(); ctx.translate(cx + wT * .12, top - h * .08); ctx.rotate(.18);
  rr(ctx, -13 * u, -h * .28, 26 * u, h * .5, 10 * u); ctx.fill(); ctx.restore();
  ctx.restore();
}

// ---------- 分镜 1：一共卖了多少 ----------
function shotTotal(ctx, lt, d, s, u) {
  const k = eOutCubic(inv(.2, 2.6, lt));
  const n = Math.round(s.total * k);
  const land = pop(inv(2.6, 3.0, lt));
  let cupX, cupTop, cupH, tx, ty, align;
  if (LAND) { cupH = 600 * u; cupX = W * .29; cupTop = H * .56 - cupH / 2 + 30 * u; tx = W * .5; ty = H * .38; align = 'left'; }
  else { cupH = 620 * u; cupX = W / 2; cupTop = H * .6; tx = W / 2; ty = H * .22; align = 'center'; }
  const bob = Math.sin(lt * 2.2) * 6 * u;
  bigCup(ctx, cupX, cupTop + bob, cupH, .08 + .82 * k, inv(.3, 2.6, lt), lt, u);
  txt(ctx, '这周一共卖出', tx, ty, { px: 64 * u, w: 700, align, color: C.soft });
  // 大数字：数上去，落定时弹一下
  const sc = 1 + .08 * Math.sin(Math.PI * clamp(inv(2.6, 3.0, lt)));
  ctx.save(); ctx.translate(tx, ty + 250 * u); ctx.scale(sc, sc);
  ctx.font = font(400, 300 * u, FB); const nw = ctx.measureText(String(n)).width;
  ctx.font = font(900, 96 * u); const cw = ctx.measureText('杯').width;
  const x0 = align === 'left' ? 0 : -(nw + 24 * u + cw) / 2;
  txt(ctx, String(n), x0, 0, { px: 300 * u, w: 400, f: FB, color: C.carD });
  txt(ctx, '杯', x0 + nw + 24 * u, 0, { px: 96 * u, w: 900, color: C.carD });
  ctx.restore();
  // 日均
  const p = eOutCubic(inv(2.9, 3.4, lt));
  ctx.save(); ctx.globalAlpha *= p;
  const avg = Math.round(s.total / s.days.length);
  const sx = align === 'left' ? tx : tx;
  txt(ctx, `平均每天约 ${avg} 杯`, sx, ty + 350 * u + (1 - p) * 16 * u, { px: 52 * u, w: 700, align, color: C.soft });
  ctx.restore();
  // 和上周比：药丸标签弹出，箭头轻轻上下跳
  const vs = vsPrev(s);
  const q = pop(inv(3.5, 3.9, lt));
  if (vs && q > 0) {
    const col = vs.up < 0 ? C.down : C.mat;
    ctx.font = font(900, 50 * u); const lw = ctx.measureText(vs.line).width;
    const ph = 84 * u, pw = lw + ph + 50 * u;
    const px0 = align === 'left' ? tx : tx - pw / 2, py = ty + 440 * u;
    ctx.save(); ctx.translate(px0 + pw / 2, py); ctx.scale(q, q); ctx.translate(-pw / 2, 0);
    ctx.fillStyle = col; rr(ctx, 0, -ph / 2, pw, ph, ph / 2); ctx.fill();
    const jump = Math.sin(lt * 5) * 4 * u * vs.up;
    if (vs.up) arrow(ctx, ph * .62, -jump, 18 * u, vs.up, '#fff');
    txt(ctx, vs.line, ph + 10 * u, 3 * u, { px: 50 * u, w: 900, base: 'middle', color: '#fff' });
    ctx.restore();
  }
}

// ---------- 分镜 2：哪款卖得最好 ----------
function shotBest(ctx, lt, d, s, u) {
  const a = area(u);
  title(ctx, '哪款卖得最好？', lt, u, a);
  const N = s.rows.length, max = s.rows[s.rank[0]].sum;
  const hl = eOutCubic(inv(2.6, 3.0, lt));
  const cmp = !!s.prevSum;
  const y0 = a.y0 + 150 * u, y1 = a.y1 - (cmp && !LAND ? 130 : 20) * u;
  ctx.font = font(700, 50 * u);
  const nameW = LAND ? Math.min(400 * u, Math.max(...s.rows.map(r => ctx.measureText(r.name).width)) + 30 * u) : 0;
  const dW = cmp ? 250 * u : 0;                  // 右边一列：比上周多卖/少卖几杯
  const bx = a.x0 + nameW, bw = a.x1 - bx - 170 * u - dW;
  // 上周第一是哪款：冠军点亮之后说出来
  const lp = eOutCubic(inv(3.1, 3.5, lt));
  if (cmp && lp > 0) {
    const same = s.prevTop === s.rows[s.rank[0]].name;
    const line = same ? `${s.prevTop}连续两周第一` : `上周第一是${s.prevTop}`;
    ctx.save(); ctx.globalAlpha *= lp;
    if (LAND) txt(ctx, line, a.x1, a.y0 + 60 * u + (1 - lp) * 16 * u, { px: 50 * u, w: 900, align: 'right', color: C.carD, maxW: (a.x1 - a.x0) * .55 });
    else txt(ctx, line, W / 2, a.y1 - 20 * u + (1 - lp) * 16 * u, { px: 54 * u, w: 900, align: 'center', color: C.carD, maxW: a.x1 - a.x0 });
    ctx.restore();
  }
  const pitch = (y1 - y0) / N;
  s.rank.forEach((ri, i) => {
    const r = s.rows[ri], g = eOutCubic(inv(.5 + i * .25, 1.3 + i * .25, lt));
    const top = i === 0;
    const bh = LAND ? Math.min(78 * u, pitch * .6) : Math.min(70 * u, pitch * .42);
    const by = LAND ? y0 + i * pitch + (pitch - bh) / 2 : y0 + i * pitch + pitch * .42;
    const ny = LAND ? by + bh / 2 : by - 18 * u;
    ctx.save(); ctx.globalAlpha *= clamp(inv(.4 + i * .25, .7 + i * .25, lt));
    if (LAND) txt(ctx, r.name, bx - 26 * u, ny, { px: 50 * u, w: 700, align: 'right', base: 'middle', maxW: nameW - 30 * u });
    else txt(ctx, r.name, a.x0, ny, { px: 50 * u, w: 700, maxW: a.x1 - a.x0 - 260 * u });
    const w = Math.max(bh, bw * r.sum / max * g);
    ctx.fillStyle = 'rgba(185,119,63,.12)'; rr(ctx, bx, by, bw, bh, bh / 2); ctx.fill();
    ctx.fillStyle = top ? mixHex(C.car, C.mat, hl) : C.car; rr(ctx, bx, by, w, bh, bh / 2); ctx.fill();
    // 冠军条上的光泽，来回扫
    if (top && hl > 0) {
      ctx.save(); rr(ctx, bx, by, w, bh, bh / 2); ctx.clip();
      const sx = bx + ((lt - 2.8) * .6 % 1) * (w + 300 * u) - 150 * u;
      const gg = ctx.createLinearGradient(sx - 80 * u, 0, sx + 80 * u, 0);
      gg.addColorStop(0, 'rgba(255,255,255,0)'); gg.addColorStop(.5, 'rgba(255,255,255,.35)'); gg.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = gg; ctx.fillRect(bx, by, w, bh); ctx.restore();
    }
    txt(ctx, String(Math.round(r.sum * g)), bx + w + 20 * u, by + bh / 2, { px: 56 * u, w: 400, f: FB, base: 'middle', color: top ? mixHex(C.carD, C.mat, hl) : C.carD });
    ctx.restore();
    // 比上周：横条长到头时弹出，涨绿跌红
    if (cmp) {
      if (i === 0) {
        ctx.save(); ctx.globalAlpha *= clamp(inv(.4, .7, lt));
        const hy = LAND ? y0 + (pitch - bh) / 2 - 14 * u : ny;
        txt(ctx, '比上周', a.x1 - (dW - 20 * u) / 2, hy, { px: 40 * u, w: 700, align: 'center', color: C.soft });
        ctx.restore();
      }
      const pv = s.prevSum[r.name];
      const dp = pop(inv(1.25 + i * .25, 1.6 + i * .25, lt));
      if (pv != null && dp > 0) {
        const dd = r.sum - pv, col = dd > 0 ? C.mat : dd < 0 ? C.down : C.soft;
        const pw = dW - 20 * u, ph = Math.min(bh, 66 * u), pcx = a.x1 - pw / 2, pcy = by + bh / 2;
        ctx.save(); ctx.translate(pcx, pcy); ctx.scale(dp, dp);
        ctx.fillStyle = col; rr(ctx, -pw / 2, -ph / 2, pw, ph, ph / 2); ctx.fill();
        const lab = dd === 0 ? '持平' : `${Math.abs(dd)} 杯`;
        if (dd !== 0) arrow(ctx, -pw / 2 + 34 * u, 0, 14 * u, dd, '#fff');
        txt(ctx, lab, dd === 0 ? 0 : 26 * u, 3 * u, { px: 44 * u, w: 900, align: 'center', base: 'middle', color: '#fff' });
        ctx.restore();
      }
      // 上周第一那款：名字边上挂个小标签
      if (r.name === s.prevTop && !top && lp > 0) {
        const pp = pop(inv(3.1, 3.5, lt)), tl = '上周第一';
        ctx.font = font(900, 40 * u); const tw = ctx.measureText(tl).width + 36 * u, th = LAND ? bh - 16 * u : 56 * u;
        let cx, cy;
        if (LAND) { cx = bx + 14 * u + tw / 2; cy = by + bh / 2; }
        else { ctx.font = font(700, fitFont(ctx, r.name, 700, 50 * u, a.x1 - a.x0 - 260 * u)); cx = a.x0 + ctx.measureText(r.name).width + 24 * u + tw / 2; cy = ny - 18 * u; }
        ctx.save(); ctx.translate(cx, cy); ctx.scale(pp, pp);
        ctx.fillStyle = C.card; rr(ctx, -tw / 2, -th / 2, tw, th, th / 2); ctx.fill();
        ctx.lineWidth = 3 * u; ctx.strokeStyle = C.carD; ctx.stroke();
        txt(ctx, tl, 0, 2 * u, { px: 40 * u, w: 900, align: 'center', base: 'middle', color: C.carD });
        ctx.restore();
      }
    }
    // 冠军标签
    if (top && hl > 0) {
      const pp = pop(inv(2.6, 3.0, lt));
      ctx.font = font(900, 42 * u); const tw = ctx.measureText('本周冠军').width + 40 * u;
      let cx, cy;
      if (LAND) { cx = Math.min(bx + 30 * u + tw / 2, bx + w - tw / 2 - 20 * u); cy = by - 42 * u; }
      else { ctx.font = font(700, fitFont(ctx, r.name, 700, 50 * u, a.x1 - a.x0 - 260 * u)); cx = a.x0 + ctx.measureText(r.name).width + 24 * u + tw / 2; cy = ny - 18 * u; }
      if (LAND && i === 0) cy = by - 40 * u;
      ctx.save(); ctx.translate(cx, cy); ctx.scale(pp, pp);
      ctx.fillStyle = C.mat; rr(ctx, -tw / 2, -32 * u, tw, 64 * u, 32 * u); ctx.fill();
      txt(ctx, '本周冠军', 0, 2 * u, { px: 42 * u, w: 900, align: 'center', base: 'middle', color: '#fff' });
      ctx.restore();
    }
  });
}

// ---------- 分镜 3：哪天最忙（一天一杯，卖得越多装得越满，最忙那杯加盖插吸管） ----------
function shotDays(ctx, lt, d, s, u) {
  const a = area(u);
  title(ctx, '哪天最忙？', lt, u, a);
  const n = s.days.length, max = Math.max(...s.dayTot);
  const pitch = (a.x1 - a.x0) / n;
  const ch = (LAND ? 400 : 480) * u, cwT = Math.min(pitch * (LAND ? .82 : .8), (LAND ? 200 : 999) * u), cwB = cwT * .76;
  const cTop = LAND ? a.y0 + 370 * u : a.y0 + 520 * u, cBot = cTop + ch;
  const hl = eOutCubic(inv(2.4, 2.8, lt)), wkP = eOutCubic(inv(3.1, 3.6, lt));
  const lidP = inv(2.25, 2.55, lt), strawP = inv(2.5, 2.85, lt);
  // 周末底色
  if (s.wk.length && wkP > 0) {
    const j0 = Math.min(...s.wk), j1 = Math.max(...s.wk);
    ctx.fillStyle = rgba(hex2rgb(C.mat), .12 * wkP);
    rr(ctx, a.x0 + j0 * pitch + 4 * u, cTop - ch * .38 - 130 * u, (j1 - j0 + 1) * pitch - 8 * u, ch * 1.38 + 220 * u, 24 * u); ctx.fill();
  }
  for (let j = 0; j < n; j++) {
    const cx = a.x0 + j * pitch + pitch / 2, busy = j === s.busy;
    const appear = eOutCubic(inv(.35 + j * .18, .6 + j * .18, lt));
    if (appear <= 0) continue;
    const g = eOutCubic(clamp(inv(.5 + j * .18, 1.1 + j * .18, lt)));
    const v = s.dayTot[j];
    ctx.save(); ctx.globalAlpha *= appear; ctx.translate(0, (1 - appear) * 30 * u);
    dayCup(ctx, cx, cTop, cwT, cwB, ch, v / max * g, g, lt + j * .7, busy ? hl : 0, u);
    // 杯身上的标签：这天卖了几杯
    const sw = (cwT + cwB) / 2 * .8, sh = (LAND ? 74 : 64) * u, sy = cBot - ch * .34;
    ctx.fillStyle = 'rgba(255,251,244,.94)'; rr(ctx, cx - sw / 2, sy - sh / 2, sw, sh, sh / 2); ctx.fill();
    txt(ctx, String(Math.round(v * g)), cx, sy + 3 * u, { px: (LAND ? 56 : 48) * u, w: 400, f: FB, align: 'center', base: 'middle', color: busy ? mixHex(C.carD, C.mat, hl) : C.carD, maxW: sw - 12 * u });
    ctx.restore();
    ctx.save(); ctx.globalAlpha *= clamp(inv(.9 + j * .18, 1.2 + j * .18, lt));
    txt(ctx, s.days[j], cx, cBot + 62 * u, { px: (LAND ? 46 : 40) * u, w: busy ? 900 : 700, align: 'center', color: busy ? mixHex(C.ink, C.mat, hl) : C.ink, maxW: pitch - 6 * u });
    ctx.restore();
    // 最忙那杯：盖子落下，吸管插进去
    if (busy && lidP > 0) {
      ctx.save();
      const ly = cTop - (1 - eOutBack(lidP, 1.6)) * 90 * u;
      ctx.globalAlpha *= clamp(lidP * 3);
      ctx.fillStyle = C.carD; rr(ctx, cx - cwT / 2 - 12 * u, ly - 24 * u, cwT + 24 * u, 28 * u, 12 * u); ctx.fill();
      ctx.beginPath(); ctx.ellipse(cx, ly - 22 * u, cwT * .42, ch * .08, 0, Math.PI, TAU); ctx.fill();
      ctx.restore();
      if (strawP > 0) {
        ctx.save(); ctx.globalAlpha *= clamp(strawP * 4);
        ctx.fillStyle = C.mat; ctx.translate(cx + cwT * .1, cTop - ch * .06 - (1 - eOutCubic(strawP)) * 120 * u); ctx.rotate(.16);
        rr(ctx, -11 * u, -ch * .25, 22 * u, ch * .37, 9 * u); ctx.fill(); ctx.restore();
      }
    }
  }
  // 最忙那天：标签弹出，上下轻轻浮动
  if (hl > 0) {
    const j = s.busy, x = a.x0 + j * pitch + pitch / 2;
    const pp = pop(inv(2.4, 2.8, lt)), fl = Math.sin(lt * 3) * 5 * u;
    const lab = `${s.days[j]}最忙`;
    ctx.font = font(900, 48 * u); const tw = ctx.measureText(lab).width + 48 * u;
    const cx = clamp(x, a.x0 + tw / 2, a.x1 - tw / 2), cy = cTop - ch * .38 - 78 * u + fl;
    ctx.save(); ctx.translate(cx, cy); ctx.scale(pp, pp);
    ctx.fillStyle = C.mat; rr(ctx, -tw / 2, -36 * u, tw, 72 * u, 36 * u); ctx.fill();
    ctx.beginPath(); ctx.moveTo(x - cx - 14 * u, 34 * u); ctx.lineTo(x - cx + 14 * u, 34 * u); ctx.lineTo(x - cx, 54 * u); ctx.fill();
    txt(ctx, lab, 0, 2 * u, { px: 48 * u, w: 900, align: 'center', base: 'middle', color: '#fff' });
    ctx.restore();
  }
  // 周末占比
  if (s.wk.length && wkP > 0) {
    const pct = Math.round(s.wkSum / s.total * 100);
    const line = `周末${s.wk.length}天卖了 ${s.wkSum} 杯，占全周 ${pct}%`;
    ctx.save(); ctx.globalAlpha *= wkP;
    if (LAND) txt(ctx, line, a.x1, a.y0 + 60 * u, { px: 48 * u, w: 700, align: 'right', color: C.mat, maxW: (a.x1 - a.x0) * .5 });
    else {
      txt(ctx, `周末${s.wk.length}天卖了 ${s.wkSum} 杯`, W / 2, cBot + 200 * u, { px: 54 * u, w: 900, align: 'center', color: C.mat, maxW: a.x1 - a.x0 });
      txt(ctx, `占全周 ${pct}%`, W / 2, cBot + 280 * u, { px: 54 * u, w: 900, align: 'center', color: C.mat });
    }
    ctx.restore();
  }
}
// 一天一杯：level 0–1 是装了多满（1 = 满到杯口），pearls 0–1 是珍珠落下的进度，hl 是最忙那杯变绿的进度
function dayCup(ctx, cx, top, wT, wB, h, level, pearls, t, hl, u) {
  const bot = top + h, xAt = (y, side) => cx + side * lerp(wT, wB, (y - top) / h) / 2;
  const body = () => { ctx.beginPath(); ctx.moveTo(xAt(top, -1), top); ctx.lineTo(xAt(top, 1), top); ctx.lineTo(xAt(bot, 1), bot); ctx.lineTo(xAt(bot, -1), bot); ctx.closePath(); };
  ctx.save();
  body(); ctx.fillStyle = 'rgba(255,251,244,.9)'; ctx.fill();
  ctx.save(); ctx.clip();
  if (level > 0) {
    const ly = bot - level * h * .97;
    const g = ctx.createLinearGradient(0, ly, 0, bot); g.addColorStop(0, '#D9AE7E'); g.addColorStop(1, '#B9773F');
    ctx.fillStyle = g; ctx.beginPath(); ctx.moveTo(cx - wT, bot + 10);
    for (let x = -wT; x <= wT; x += 6 * u) ctx.lineTo(cx + x, ly + Math.sin(x / (22 * u) + t * 3) * 4 * u);
    ctx.lineTo(cx + wT, bot + 10); ctx.closePath(); ctx.fill();
  }
  // 杯底的珍珠
  const R = mulberry32(11), pr = wB * .085, per = Math.max(3, Math.floor(wB / (pr * 2.3)));
  for (let i = 0; i < per * 2; i++) {
    const row = Math.floor(i / per), col = i % per;
    const tx = cx + (col - (per - 1) / 2 + (row % 2) * .4) * pr * 2.25 + (R() - .5) * 3 * u;
    const ty = bot - pr * 1.3 - row * pr * 1.8;
    const k = clamp(pearls * per * 2 * 1.3 - i, 0, 1);
    if (k <= 0) continue;
    const y = Math.min(lerp(top, ty, eOutBack(k, 1.2)), ty);
    ctx.fillStyle = C.pearl; ctx.beginPath(); ctx.arc(tx, y, pr, 0, TAU); ctx.fill();
  }
  ctx.restore();
  ctx.lineWidth = 6 * u; ctx.strokeStyle = mixHex(C.carD, C.mat, hl); ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.moveTo(xAt(top, -1), top); ctx.lineTo(xAt(bot, -1), bot); ctx.lineTo(xAt(bot, 1), bot); ctx.lineTo(xAt(top, 1), top); ctx.stroke();
  ctx.restore();
}

// ---------- 分镜 4：什么时候卖什么 ----------
function shotGrid(ctx, lt, d, s, u) {
  const a = area(u);
  title(ctx, '每款每天卖了多少', lt, u, a);
  const N = s.rows.length, n = s.days.length;
  const all = s.rows.flatMap(r => r.v), lo = Math.min(...all), hi = Math.max(...all);
  ctx.font = font(700, 46 * u);
  const nameW = LAND ? Math.min(380 * u, Math.max(...s.rows.map(r => ctx.measureText(r.name).width)) + 30 * u) : 0;
  const gx = a.x0 + nameW, gw = a.x1 - gx;
  const gy = a.y0 + (LAND ? 200 : 230) * u;
  const gBot = LAND ? a.y1 - 120 * u : a.y0 + 1180 * u;
  const rowH = (gBot - gy) / N, labH = LAND ? 0 : 56 * u;
  const cw = gw / n, ch = rowH - labH;
  // 表头：星期
  for (let j = 0; j < n; j++) {
    ctx.save(); ctx.globalAlpha *= clamp(inv(.3, .6, lt));
    txt(ctx, s.days[j], gx + j * cw + cw / 2, gy - 22 * u, { px: (LAND ? 44 : 40) * u, w: 700, align: 'center', color: C.soft, maxW: cw - 6 * u });
    ctx.restore();
  }
  const hl = inv(2.0, 2.4, lt);
  for (let i = 0; i < N; i++) {
    const r = s.rows[i], ry = gy + i * rowH;
    ctx.save(); ctx.globalAlpha *= clamp(inv(.3 + i * .07, .6 + i * .07, lt));
    if (LAND) txt(ctx, r.name, gx - 24 * u, ry + ch / 2, { px: 46 * u, w: 700, align: 'right', base: 'middle', maxW: nameW - 30 * u });
    else txt(ctx, r.name, a.x0 + 4 * u, ry + 44 * u, { px: 44 * u, w: 700, maxW: gw });
    ctx.restore();
    for (let j = 0; j < n; j++) {
      const p = pop(inv(.4 + (i + j) * .07, .75 + (i + j) * .07, lt));
      if (p <= 0) continue;
      const v = r.v[j], k = (v - lo) / Math.max(1, hi - lo);
      const isMax = i === s.mx.r && j === s.mx.c;
      const x = gx + j * cw + cw / 2, y = ry + labH + ch / 2;
      const cwi = (cw - 10 * u) * p, chi = (ch - 10 * u) * p;
      ctx.fillStyle = isMax ? mixHex(heat(k), C.mat, eOutCubic(hl)) : heat(k);
      rr(ctx, x - cwi / 2, y - chi / 2, cwi, chi, 14 * u); ctx.fill();
      // 字的颜色按格子实际的底色挑：白字和深棕字哪个对比度高用哪个
      if (p > .6) txt(ctx, String(v), x, y + 3 * u, { px: Math.min(52 * u, ch * .55), w: 400, f: FB, align: 'center', base: 'middle', color: inkOn(ctx.fillStyle) });
    }
  }
  // 单日最高：描边一圈一圈地呼吸，下面说明
  if (hl > 0) {
    const { r: i, c: j } = s.mx;
    const x = gx + j * cw + cw / 2, y = gy + i * rowH + labH + ch / 2;
    const pulse = .5 + .5 * Math.sin((lt - 2) * 4);
    ctx.save(); ctx.globalAlpha *= eOutCubic(hl);
    ctx.strokeStyle = C.mat; ctx.lineWidth = (6 + 3 * pulse) * u;
    rr(ctx, x - cw / 2 - 2 * u, y - ch / 2 - 2 * u, cw + 4 * u, ch + 4 * u, 18 * u); ctx.stroke();
    const p = eOutCubic(inv(2.2, 2.7, lt));
    ctx.globalAlpha *= p;
    const r = s.rows[i];
    const line = `单日单品最高：${r.name} · ${s.days[j]} ${s.mx.v} 杯`;
    if (LAND) txt(ctx, line, (a.x0 + a.x1) / 2, a.y1 - 20 * u + (1 - p) * 16 * u, { px: 50 * u, w: 900, align: 'center', color: C.mat, maxW: a.x1 - a.x0 });
    else {
      txt(ctx, '单日单品最高', W / 2, gBot + 110 * u, { px: 50 * u, w: 700, align: 'center', color: C.soft });
      txt(ctx, `${r.name} · ${s.days[j]} ${s.mx.v} 杯`, W / 2, gBot + 195 * u + (1 - p) * 16 * u, { px: 58 * u, w: 900, align: 'center', color: C.mat, maxW: a.x1 - a.x0 });
    }
    ctx.restore();
  }
}
function lum(c) { return toRGB(c).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [.2126, .7152, .0722][i], 0); }
function contrast(a, b) { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); }
function inkOn(bg) { return contrast(bg, '#ffffff') >= contrast(bg, C.carD) ? '#fff' : C.carD; }
function heat(k) { return k < .5 ? mixHex('#F1E0C8', C.carL, k * 2) : mixHex(C.carL, C.carD, (k - .5) * 2); }
function toRGB(c) { return c[0] === '#' ? hex2rgb(c) : c.match(/[\d.]+/g).slice(0, 3).map(Number); }
function mixHex(a, b, k) { const A = toRGB(a), B = toRGB(b); return rgba(A.map((v, i) => Math.round(lerp(v, B[i], clamp(k)))), 1); }

// ---------- 分镜 5：小结 ----------
function shotSum(ctx, lt, d, s, u) {
  const a = area(u);
  title(ctx, `${s.week}小结`, lt, u, a);
  const best = s.rows[s.rank[0]];
  const cards = [
    { lab: '一共卖出', big: String(s.total), unit: '杯', sub: vsPrev(s) ? vsPrev(s).short : `平均每天约 ${Math.round(s.total / s.days.length)} 杯`, icon: 'cup', vs: vsPrev(s) },
    { lab: '卖得最好', big: best.name, sub: `${best.sum} 杯`, icon: 'crown', green: true },
    { lab: '最忙的一天', big: s.days[s.busy], sub: `${s.dayTot[s.busy]} 杯`, icon: 'cal', green: true },
  ];
  const gap = 40 * u;
  cards.forEach((c, i) => {
    const p = pop(inv(.15 + i * .2, .55 + i * .2, lt));
    if (p <= 0) return;
    let x, y, w, h;
    if (LAND) { w = (a.x1 - a.x0 - 2 * gap) / 3; h = 520 * u; x = a.x0 + i * (w + gap); y = a.y0 + 170 * u; }
    else { w = a.x1 - a.x0; h = 400 * u; x = a.x0; y = a.y0 + 170 * u + i * (h + gap); }
    const bob = Math.sin(lt * 2 + i * 1.3) * 5 * u;
    ctx.save(); ctx.translate(x + w / 2, y + h / 2 + bob); ctx.scale(p, p); ctx.translate(-w / 2, -h / 2);
    ctx.fillStyle = 'rgba(122,74,36,.10)'; rr(ctx, 0, 12 * u, w, h, 36 * u); ctx.fill();
    ctx.fillStyle = C.card; rr(ctx, 0, 0, w, h, 36 * u); ctx.fill();
    ctx.fillStyle = c.green ? C.mat : C.car; rr(ctx, 0, 0, 16 * u, h, 8 * u); ctx.fill();
    const ic = LAND ? [w - 90 * u, 90 * u] : [w - 110 * u, h / 2];
    drawIcon(ctx, c.icon, ic[0], ic[1], 46 * u, c.green ? C.mat : C.car, lt, u);
    const px = LAND ? 50 * u : 56 * u;
    const lx = LAND ? 50 * u : 60 * u, maxW = LAND ? w - 100 * u : w - 260 * u;
    if (LAND) {
      txt(ctx, c.lab, lx, 110 * u, { px, w: 700, color: C.soft });
      bigText(ctx, c, lx, 300 * u, maxW, 130 * u, u);
      txt(ctx, c.sub, lx, 430 * u, { px, w: 700, color: subCol(c), maxW });
    } else {
      txt(ctx, c.lab, lx, h * .25, { px: 48 * u, w: 700, color: C.soft });
      bigText(ctx, c, lx, h * .6, maxW, 110 * u, u);
      txt(ctx, c.sub, lx, h * .85, { px: 50 * u, w: 700, color: subCol(c), maxW });
    }
    ctx.restore();
  });
}
function subCol(c) { return c.vs ? (c.vs.up < 0 ? C.down : C.mat) : c.green ? C.mat : C.carD; }
function bigText(ctx, c, x, y, maxW, px, u) {
  if (c.unit) {
    ctx.font = font(400, px * 1.25, FB); const nw = ctx.measureText(c.big).width;
    txt(ctx, c.big, x, y, { px: px * 1.25, w: 400, f: FB, color: C.carD });
    txt(ctx, c.unit, x + nw + 16 * u, y, { px: px * .5, w: 900, color: C.carD });
  } else txt(ctx, c.big, x, y, { px: px * .78, w: 900, color: C.ink, maxW });
}
function drawIcon(ctx, k, x, y, r, col, lt, u) {
  ctx.save(); ctx.translate(x, y);
  ctx.fillStyle = rgba(hex2rgb(col), .15); ctx.beginPath(); ctx.arc(0, 0, r * 1.5, 0, TAU); ctx.fill();
  ctx.fillStyle = col; ctx.strokeStyle = col; ctx.lineWidth = 6 * u; ctx.lineJoin = 'round';
  if (k === 'cup') {
    miniCup(ctx, 0, 4 * u, r * 1.3, col);
    // 杯口冒的热气，一直在飘
    for (let i = 0; i < 2; i++) {
      const ph = (lt * .8 + i * .5) % 1;
      ctx.globalAlpha = .6 * (1 - ph); ctx.lineWidth = 4 * u;
      ctx.beginPath(); ctx.moveTo((i ? 10 : -10) * u, -r * .8 - ph * 30 * u); ctx.quadraticCurveTo((i ? 18 : -2) * u, -r * .8 - ph * 30 * u - 12 * u, (i ? 10 : -10) * u, -r * .8 - ph * 30 * u - 24 * u); ctx.stroke();
    }
  } else if (k === 'crown') {
    ctx.beginPath(); ctx.moveTo(-r * .8, r * .45); ctx.lineTo(-r * .8, -r * .35); ctx.lineTo(-r * .4, 0); ctx.lineTo(0, -r * .6); ctx.lineTo(r * .4, 0); ctx.lineTo(r * .8, -r * .35); ctx.lineTo(r * .8, r * .45); ctx.closePath(); ctx.fill();
  } else {
    ctx.lineWidth = 6 * u; rr(ctx, -r * .75, -r * .55, r * 1.5, r * 1.3, 8 * u); ctx.stroke();
    ctx.fillRect(-r * .75, -r * .55, r * 1.5, r * .35);
    ctx.fillRect(-r * .45, -r * .85, 7 * u, r * .5); ctx.fillRect(r * .38, -r * .85, 7 * u, r * .5);
    ctx.beginPath(); ctx.arc(r * .25, r * .35, r * .18, 0, TAU); ctx.fill();
  }
  ctx.restore();
}
