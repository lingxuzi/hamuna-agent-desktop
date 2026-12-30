// T-053 老产品复古广告：一台 1948 年收音机的四张馆藏照片，抠图后在代码里重新分色成粗网点印刷；黑暗里刻度盘先亮、指针找台，再按拍子换专色底和角度，最后收成一张海报
// 素材：照片 4 张（史密森尼 NMAAHC，CC0）；配乐、音效 CC0，详见 assets.json
// 内容类型：产品广告和带货 · 素材：照片
const BT = 60 / 103.12;                                      // 一拍（配乐 103.12 BPM）
const CUT = [0, 4, 8, 12, 16, 20].map(b => b * BT);
const INK = { teal: '#125A5C', deep: '#0C3438', red: '#CF3F27', gold: '#E8A72B', cream: '#F3E4C0', dark: '#23150F' };
const SONG = "900 40px 'Noto Serif SC'", SANS = "700 40px 'Noto Sans SC'", DECO = "40px 'Limelight'";

// 照片 → 四色网点：C M Y K 各用一个网角，按明暗决定点的大小，再和少量连续调叠在一起保住细节
function halftone(img, w, cell, keep, lift = .74) {
  const h = Math.round(w * img.height / img.width), c = mk(w, h), g = c.getContext('2d', { willReadFrequently: true });
  g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, w, h);
  const im = g.getImageData(0, 0, w, h), d = im.data, k = Math.PI / cell;
  const inks = [[0, 140, 160], [214, 48, 52], [246, 188, 44], [38, 22, 18]];
  const rot = [15, 75, 0, 45].map(a => [Math.cos(a * Math.PI / 180) * k, Math.sin(a * Math.PI / 180) * k]);
  for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i += 4) {
    if (!d[i + 3]) continue;
    let r = Math.pow(d[i] / 255, lift), G = Math.pow(d[i + 1] / 255, lift), b = Math.pow(d[i + 2] / 255, lift);
    const l = r * .3 + G * .59 + b * .11;
    r = clamp((l + (r - l) * 1.9) * 1.16); G = clamp(l + (G - l) * 1.9); b = clamp((l + (b - l) * 1.9) * .86);
    const K = Math.pow(1 - Math.max(r, G, b), 1.35), v = [1 - r - K, 1 - G - K, 1 - b - K, K];
    let R = 1, Gg = 1, Bb = 1;
    for (let j = 0; j < 4; j++) {
      const [ca, sa] = rot[j], s = .5 + (Math.cos(x * ca + y * sa) + Math.cos(y * ca - x * sa)) * .25;
      const a = clamp((v[j] - s) * 5 + .5), q = inks[j];
      R *= 1 - a * (1 - q[0] / 255); Gg *= 1 - a * (1 - q[1] / 255); Bb *= 1 - a * (1 - q[2] / 255);
    }
    d[i] = 255 * lerp(R, r, keep); d[i + 1] = 255 * lerp(Gg, G, keep); d[i + 2] = 255 * lerp(Bb, b, keep);
  }
  g.putImageData(im, 0, 0);
  return c;
}

scene({
  id: 'T-053', name: '老产品复古广告', dur: 14.6, still: 13.2,
  fonts: [SONG, SANS, DECO],
  async init() {
    const [A, front, side, back, dial] = await Promise.all([loadAssets(), loadImage('front.png'), loadImage('side.png'), loadImage('back.png'), loadImage('dial.jpg')]);
    const u = SHORT / 1080, px = Math.round(1240 * u);
    return {
      A, dial,
      front: halftone(front, px, 3.6 * u, .5), side: halftone(side, px, 3.6 * u, .5), back: halftone(back, px, 3.6 * u, .5),
      dialP: halftone(dial, 2480, 3.6, .72, .62),
      paper: makePaper('#ffffff', { grain: 26, fiber: .8, blot: 16, seed: 53 }),
      wear: weathering({ flake: .006, flakeColor: '#F3E4C0', stain: .08, stainColor: '#6A4A28', cracks: 0, scale: .1, seed: 9 }),
    };
  },
  draw(ctx, t, s, f) {
    const u = SHORT / 1080;
    // 字：先印一层错开的副色，再印主色（套印不准）
    const say = (str, x, y, size, col, under, o = {}) => {
      ctx.save(); ctx.font = `${o.w || 900} ${size}px ${o.f || "'Noto Serif SC'"}`; ctx.textAlign = o.align || 'left'; ctx.textBaseline = 'alphabetic';
      if (o.sp) ctx.letterSpacing = o.sp + 'px';
      if (under) { ctx.fillStyle = under; ctx.fillText(str, x + size * .045, y + size * .04); }
      ctx.fillStyle = col; ctx.fillText(str, x, y); ctx.restore();
    };
    const pop = (lt, b = 0, d = .3) => eOutBack(clamp((stepT(lt, 15) - b * BT) / d), 1.3);
    const wob = Math.sin(Math.floor(t * 3) * 2.1) * .003;
    // 产品：下面一层错开的平涂影子，上面是网点图。返回把图上比例坐标换成画面坐标的函数
    const product = (img, cx, cy, w, rot, shadow, sc = 1) => {
      const h = w * img.height / img.width;
      ctx.save(); ctx.translate(cx, cy); ctx.rotate(rot + wob); ctx.scale(sc, sc);
      if (!s[shadow + img.width + img.height]) {
        const m = mk(img.width, img.height), g = m.getContext('2d'); g.drawImage(img, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = shadow; g.fillRect(0, 0, m.width, m.height);
        s[shadow + img.width + img.height] = m;
      }
      ctx.drawImage(s[shadow + img.width + img.height], -w / 2 + w * .022, -h / 2 + w * .024, w, h);
      ctx.drawImage(img, -w / 2, -h / 2, w, h); ctx.restore();
      const c = Math.cos(rot + wob) * sc, n = Math.sin(rot + wob) * sc;
      return (a, b) => { const x = (a - .5) * w, y = (b - .5) * h; return [cx + x * c - y * n, cy + x * n + y * c]; };
    };
    const glow = (x, y, r, a, col = '255,150,40') => {
      ctx.save(); ctx.globalCompositeOperation = 'screen'; const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(.35, `rgba(${col},${a * .5})`); g.addColorStop(1, `rgba(${col},0)`);
      ctx.fillStyle = g; ctx.fillRect(x - r, y - r, r * 2, r * 2); ctx.restore();
    };
    const rays = (cx, cy, n, a0, col) => {
      ctx.fillStyle = col; const R = LONG * 1.3;
      for (let i = 0; i < n; i++) { const a = a0 + i / n * TAU; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx + Math.cos(a) * R, cy + Math.sin(a) * R); ctx.lineTo(cx + Math.cos(a + Math.PI / n) * R, cy + Math.sin(a + Math.PI / n) * R); ctx.fill(); }
    };

    const shots = [
      // 1 黑暗里：刻度盘亮起，指针找台（这一段用原照片，不上网点）
      (lt) => {
        ctx.fillStyle = '#070403'; ctx.fillRect(0, 0, W, H);
        const on = smooth(.5 * BT, 1.5 * BT, lt) * (lt < 1.1 * BT ? .55 + .45 * hash1(Math.floor(lt * 24)) : 1);
        const needle = keyAt([[0, .30], [1.1 * BT, .30], [2.0 * BT, .52], [2.5 * BT, .475], [3.1 * BT, .545], [3.5 * BT, .541]], lt);
        const bh = LAND ? H * 1.06 : 1060 * u, k = bh / s.dial.height, bw = s.dial.width * k, by = LAND ? -H * .03 : H * .27;
        const ox = W * (LAND ? .54 : .5) - lerp(.4, needle, .7) * bw;
        ctx.save(); ctx.globalAlpha = .16 + .84 * on; ctx.filter = 'brightness(1.75) saturate(1.25) contrast(1.12)'; ctx.drawImage(s.dial, ox, by, bw, bh); ctx.restore();
        // 灯光只照刻度盘
        const gx = ox + .496 * bw, gy = by + .42 * bh;
        ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.translate(gx, gy); ctx.scale(1, .5);
        const m = ctx.createRadialGradient(0, 0, bw * .16, 0, 0, bw * .46); m.addColorStop(0, '#fff'); m.addColorStop(.55, '#6b4a33'); m.addColorStop(1, '#0a0604');
        ctx.fillStyle = m; ctx.fillRect(-bw * 2, -bh * 5, bw * 4, bh * 10); ctx.restore();
        ctx.save(); ctx.globalCompositeOperation = 'overlay'; ctx.fillStyle = `rgba(255,176,74,${.55 * on})`; ctx.fillRect(ox + .172 * bw, by + .2 * bh, .648 * bw, .455 * bh); ctx.restore();
        // 指针
        const nx = ox + needle * bw; ctx.save(); ctx.globalAlpha = .25 + .75 * on; ctx.shadowColor = 'rgba(255,70,30,.9)'; ctx.shadowBlur = 18 * u;
        ctx.fillStyle = '#FF4A26'; ctx.fillRect(nx - 3 * u, by + .225 * bh, 6 * u, .42 * bh); ctx.restore();
        if (!LAND) { const g = ctx.createLinearGradient(0, by, 0, by + bh); g.addColorStop(0, 'rgba(7,4,3,1)'); g.addColorStop(.12, 'rgba(7,4,3,0)'); g.addColorStop(.88, 'rgba(7,4,3,0)'); g.addColorStop(1, 'rgba(7,4,3,1)'); ctx.fillStyle = g; ctx.fillRect(0, by - 2, W, bh + 4); }
        const z = (LAND ? 104 : 150) * u, a1 = smooth(0, .25, lt), a2 = smooth(1.5 * BT, 2 * BT, lt);
        ctx.globalAlpha = a1; say('关灯。', LAND ? 110 * u : 90 * u, LAND ? H - 96 * u : 330 * u, z, INK.cream, null);
        ctx.globalAlpha = a2; say('开机。', LAND ? 460 * u : 90 * u, LAND ? H - 96 * u : 1640 * u, z, INK.gold, null); ctx.globalAlpha = 1;
      },
      // 2 拉开：整机，声波推开
      (lt) => {
        ctx.fillStyle = INK.teal; ctx.fillRect(0, 0, W, H);
        const cx = LAND ? W * .66 : W / 2, cy = LAND ? H * .56 : H * .575, w = (LAND ? 1060 : 1000) * u;
        const ph = stepT(lt, 12) / BT * .5;
        for (let i = 14; i >= 0; i--) { const r = (i + (ph % 1) * 2 % 2) * 118 * u + 60 * u; if ((i & 1) === 0) { ctx.fillStyle = '#1D7473'; ctx.beginPath(); ctx.arc(cx, cy - w * .1, r + 59 * u, 0, TAU); ctx.fill(); } else { ctx.fillStyle = INK.teal; ctx.beginPath(); ctx.arc(cx, cy - w * .1, r + 59 * u, 0, TAU); ctx.fill(); } }
        const P = product(s.front, cx, cy, w, -.02, INK.deep, lerp(1.7, 1, eOutCubic(clamp(stepT(lt, 24) / .42))));
        const [gx, gy] = P(.5, .572); glow(gx, gy, w * .3, .5);
        const L = ['整个世界，', '住在木箱里。'], z = (LAND ? 104 : 142) * u;
        L.forEach((l, i) => { const p = pop(lt, .5 + i * .5); if (p > 0) say(l, 90 * u, (LAND ? H * .24 + i * 140 * u : 330 * u + i * 186 * u) + (1 - p) * 60 * u, z, INK.cream, INK.red); });
        ['短波', '调频', '中波'].forEach((l, i) => { const p = pop(lt, 2 + i * .5, .2); if (p > 0) say(l, LAND ? (90 + i * 210) * u : W * (.2 + i * .3), (LAND ? H - 130 * u : 1690 * u) + (1 - p) * 40 * u, (LAND ? 76 : 116) * u, INK.gold, INK.deep, { align: LAND ? 'left' : 'center' }); });
      },
      // 3 刻度盘长条：一拍换一个地方
      (lt) => {
        ctx.fillStyle = INK.gold; ctx.fillRect(0, 0, W, H);
        const N = [['伦敦', 'LONDON', .319], ['柏林', 'BERLIN', .442], ['中国', 'CHINA', .559], ['日本', 'JAPAN', .687]];
        const i = Math.min(3, Math.floor(lt / BT + 1e-6)), lp = lt - i * BT, q = eOutBack(clamp(stepT(lp, 24) / .22), 1.2);
        const pos = lerp(i ? N[i - 1][2] : .28, N[i][2], q);
        const bh = (LAND ? 640 : 900) * u, bw = (LAND ? 3640 : 3560) * u, fh = bw * s.dialP.height / s.dialP.width, by = LAND ? H - bh - 60 * u : H * .37, nx = W / 2, ox = nx - pos * bw, oy = by - fh * (LAND ? .135 : .09);
        ctx.fillStyle = INK.dark; ctx.fillRect(0, by - 16 * u, W, bh + 32 * u);
        ctx.save(); ctx.beginPath(); ctx.rect(0, by, W, bh); ctx.clip(); ctx.filter = 'brightness(1.2) contrast(1.35)'; ctx.drawImage(s.dialP, ox, oy, bw, fh); ctx.restore();
        const ny = oy + .206 * fh;                             // 指针尖停在印着地名的那一行上方
        ctx.fillStyle = INK.red; ctx.strokeStyle = INK.cream; ctx.lineWidth = 6 * u; ctx.beginPath(); ctx.moveTo(nx, ny); ctx.lineTo(nx - 30 * u, ny - 60 * u); ctx.lineTo(nx - 30 * u, by - 40 * u); ctx.lineTo(nx + 30 * u, by - 40 * u); ctx.lineTo(nx + 30 * u, ny - 60 * u); ctx.closePath(); ctx.stroke(); ctx.fill();
        if (LAND) {
          say(N[i][0], W / 2 - 60 * u, 286 * u + (1 - q) * 40 * u, 230 * u, INK.dark, INK.red, { align: 'right' });
          say(N[i][1], W / 2 + 60 * u, 200 * u, 96 * u, INK.red, null, { f: 'Limelight', w: 400 });
          say('转一格，换一个地方。', W / 2 + 64 * u, 292 * u, 60 * u, INK.dark, null);
        } else {
          say(N[i][1], W / 2, 250 * u, 130 * u, INK.red, null, { f: 'Limelight', w: 400, align: 'center' });
          say(N[i][0], W / 2, 560 * u + (1 - q) * 40 * u, 320 * u, INK.dark, INK.red, { align: 'center' });
          say('转一格，换一个地方。', W / 2, by + bh + 170 * u, 96 * u, INK.dark, null, { align: 'center' });
        }
      },
      // 4 斜侧面：一拍一个部件
      (lt) => {
        ctx.fillStyle = INK.red; ctx.fillRect(0, 0, W, H);
        const cx = LAND ? W * .335 : W * .5, cy = LAND ? H * .54 : H * .525, w = (LAND ? 1000 : 980) * u;
        ctx.fillStyle = '#B5301C'; for (let y = 0; y < H; y += 54 * u) ctx.fillRect(0, y, W, 18 * u);
        ctx.fillStyle = INK.gold; ctx.beginPath(); ctx.arc(cx, cy, w * .49 * pop(lt, 0, .3), 0, TAU); ctx.fill();
        const tw = Math.floor(clamp(lt / .3) * 4) / 4;
        const P = product(s.side, cx, cy, w, lerp(-.16, .0, tw), INK.dark, lerp(.8, 1, tw));
        const C = [['4', '个旋钮', [[.183, .435], [.548, .607], [.155, .562], [.515, .745]], .030], ['10', '个按键', [[.330, .645]], .125], ['3', '个波段', [[.375, .505]], .165]];
        C.forEach(([n, l, pts, r], i) => {
          const p = pop(lt, i + 1, .25); if (p <= 0) return;
          const x = LAND ? 1240 * u : (70 + i * 330) * u, y = LAND ? (400 + i * 240) * u : 1690 * u, z = (LAND ? 210 : 190) * u;
          ctx.save(); ctx.translate(x, y); ctx.scale(p, p);
          say(n, 0, 0, z, INK.cream, INK.dark, { f: 'Limelight', w: 400 });
          ctx.font = `400 ${z}px Limelight`; const nw = ctx.measureText(n).width;
          if (LAND) say(l, nw + 26 * u, -8 * u, 92 * u, INK.cream, INK.dark); else say(l, 4 * u, 100 * u, 78 * u, INK.cream, INK.dark);
          ctx.restore();
          if (lt < (i + 2) * BT || i === 2) { ctx.strokeStyle = INK.cream; ctx.lineWidth = 9 * u; pts.forEach(q => { const [a, b] = P(q[0], q[1]); ctx.beginPath(); ctx.ellipse(a, b, w * r * p, w * (r > .1 ? r * .52 : r) * p, r > .1 ? .32 : 0, 0, TAU); ctx.stroke(); }); }
        });
        if (LAND) say('都在手边。', 1240 * u, 150 * u, 104 * u, INK.gold, INK.dark); else say('都在手边。', 80 * u, 330 * u, 170 * u, INK.gold, INK.dark);
      },
      // 5 背面：电子管一只只热起来
      (lt) => {
        ctx.fillStyle = INK.deep; ctx.fillRect(0, 0, W, H);
        const cx = LAND ? W * .665 : W * .5, cy = LAND ? H * .53 : H * .615, w = (LAND ? 1130 : 1030) * u * (1 + .03 * lt / (4 * BT));
        rays(cx, cy - w * .1, 18, stepT(lt, 12) * .05, '#114449');
        const P = product(s.back, cx, cy, w, .015, '#061C1F', lerp(.86, 1, pop(lt, 0, .3)));
        [[.210, .39], [.373, .467], [.489, .556], [.604, .615]].forEach(([a, b], i) => {
          const k = smooth(0, .35, lt - (1 + i * .5) * BT); if (!k) return;
          const [x, y] = P(a, b), fl = .92 + .08 * noise1(t * 9 + i * 7); glow(x, y, w * .16, .75 * k * fl, '255,120,30'); glow(x, y, w * .045, .95 * k * fl, '255,214,130');
        });
        const L = ['等它热一热，', '声音就暖了。'], z = (LAND ? 100 : 142) * u;
        L.forEach((l, i) => { const p = pop(lt, i ? 2 : .5); if (p > 0) say(l, 90 * u, (LAND ? H * .24 + i * 136 * u : 330 * u + i * 186 * u) + (1 - p) * 60 * u, z, i ? INK.gold : INK.cream, INK.red); });
        if (lt > 2.5 * BT) { const p = pop(lt, 2.5, .2); say('电子管，一只一只亮。', LAND ? 94 * u : W / 2, (LAND ? H - 130 * u : 1760 * u) + (1 - p) * 40 * u, (LAND ? 62 : 90) * u, INK.cream, null, { align: LAND ? 'left' : 'center' }); }
      },
      // 6 海报
      (lt) => {
        ctx.fillStyle = INK.gold; ctx.fillRect(0, 0, W, H);
        const cx = LAND ? W * .655 : W / 2, cy = LAND ? H * .5 : H * .555, w = (LAND ? 960 : 860) * u;
        rays(cx, cy, 24, stepT(lt, 8) * .035, '#F0BC4C');
        ctx.fillStyle = INK.red; ctx.beginPath(); ctx.arc(cx, cy, w * (LAND ? .50 : .53) * pop(lt, 0, .35), 0, TAU); ctx.fill();
        ctx.lineWidth = 10 * u; ctx.strokeStyle = INK.cream; ctx.beginPath(); ctx.arc(cx, cy, w * (LAND ? .465 : .49) * pop(lt, 0, .35), 0, TAU); ctx.stroke();
        const P = product(s.front, cx, cy + 30 * u, w, -.025, INK.dark, lerp(1.25, 1, pop(lt, 0, .3)));
        const [gx, gy] = P(.5, .572); glow(gx, gy, w * .28, .45);
        const pt = [pop(lt, 1), pop(lt, 1.5), pop(lt, 2.2)];
        if (LAND) {
          if (pt[0] > 0) say('今晚，', 120 * u, 390 * u + (1 - pt[0]) * 50 * u, 168 * u, INK.dark, INK.cream);
          if (pt[1] > 0) say('围着它坐。', 120 * u, 570 * u + (1 - pt[1]) * 50 * u, 126 * u, INK.dark, INK.cream);
          ctx.globalAlpha = clamp(pt[2]); ctx.fillStyle = INK.teal; ctx.fillRect(126 * u, 640 * u, 560 * u, 8 * u);
          say('1948', 120 * u, 780 * u, 128 * u, INK.teal, null, { f: 'Limelight', w: 400 });
          const yw = (ctx.font = `400 ${128 * u}px Limelight`, ctx.measureText('1948').width); say('年台式收音机', 140 * u + yw, 772 * u, 44 * u, INK.dark, null);
          say('木壳 · 电子管 · 三个波段', 126 * u, 856 * u, 42 * u, INK.dark, null, { f: "'Noto Sans SC'", w: 700 });
        } else {
          if (pt[0] > 0) say('今晚，', W / 2, 330 * u + (1 - pt[0]) * 50 * u, 200 * u, INK.dark, INK.cream, { align: 'center' });
          if (pt[1] > 0) say('围着它坐。', W / 2, 540 * u + (1 - pt[1]) * 50 * u, 180 * u, INK.dark, INK.cream, { align: 'center' });
          ctx.globalAlpha = clamp(pt[2]);
          ctx.font = `400 ${160 * u}px Limelight`; const yx = 122 * u + ctx.measureText('1948').width; say('1948', 104 * u, 1712 * u, 160 * u, INK.teal, null, { f: 'Limelight', w: 400 });
          say('年台式收音机', yx, 1646 * u, 72 * u, INK.dark, null);
          say('木壳 · 电子管 · 三波段', yx, 1710 * u, 41 * u, INK.dark, null, { f: "'Noto Sans SC'", w: 700 });
        }
        ctx.globalAlpha = 1;
        ctx.strokeStyle = INK.teal; ctx.lineWidth = 22 * u; ctx.strokeRect(36 * u, 36 * u, W - 72 * u, H - 72 * u);
        ctx.lineWidth = 5 * u; ctx.strokeRect(62 * u, 62 * u, W - 124 * u, H - 124 * u);
        say('照片：史密森尼 NMAAHC 馆藏（CC0）', W - 88 * u, H - 86 * u, (LAND ? 22 : 26) * u, INK.dark, null, { f: "'Noto Sans SC'", w: 700, align: 'right' });
      },
    ];

    let i = CUT.length - 1; while (i && t < CUT[i]) i--;
    const lt = t - CUT[i], IR = .26;
    if (i > 0 && lt < IR) {                                   // 转场：新的一色从圆心张开盖过去
      shots[i - 1](CUT[i] - CUT[i - 1] - .001);
      const r = eInOutCubic(clamp((lt + 1 / 30) / IR)) * Math.hypot(W, H) * .62, x = W / 2, y = H * .52;
      ctx.fillStyle = [0, INK.gold, INK.red, INK.cream, INK.gold, INK.red][i]; ctx.beginPath(); ctx.arc(x, y, r + 46 * u, 0, TAU); ctx.fill();
      ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.clip(); shots[i](lt); ctx.restore();
    } else shots[i](lt);
    // 纸和油墨：纸纹正片叠底，少量掉墨；印刷镜头的颗粒印在纸上不跳动，只有开场暗场是逐格跳的胶片颗粒
    if (i > 0) { ctx.save(); ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = .8; ctx.drawImage(s.paper, 0, 0, W, H); ctx.restore(); ctx.save(); ctx.globalAlpha = .55; ctx.drawImage(s.wear, 0, 0, W, H); ctx.restore(); }
    grain(ctx, i ? 5 : Math.floor(t * 8), i ? .16 : .22); vignette(ctx, i ? .16 : .4, .5);
  }
});
