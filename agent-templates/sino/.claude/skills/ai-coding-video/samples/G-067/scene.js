// 八段生成镜头（对白用镜头原声）加一张特写剧照，代码按分镜表剪辑、取景、上字幕，角落的小户型图标出她们走到哪一间。
// G-067 小短剧《这间给谁住》：女儿第一次带妈妈看自己买的新房，走到最后一扇门。素材见 assets.json。
scene({
  id: 'G-067',
  name: '小短剧《这间给谁住》',
  dur: 42,
  still: 31.3,
  fonts: ['600 40px "Noto Sans SC"', '700 40px "Noto Sans SC"', '700 40px "Noto Serif SC"', '900 40px "Noto Serif SC"'],
  text: '这间给谁住带妈妈看新房这么大，得还多少年？油烟机倒是不错。晒被子够了。给你住。……窗帘颜色不好看。玄关客厅厨房阳台房间？妈妈的房间完',

  async init() {
    const V = {};
    await Promise.all([1, 2, 3, 4, 5, 6, 7, 8].map(async i => { V[i] = await loadVideo(`v${i}.mp4`); }));
    return { V, glass: await loadImage('k9.jpg'), plan: JSON.parse(await loadText('layout.json')) };
  },

  async draw(ctx, t, s) {
    const sans = '"Noto Sans SC", sans-serif', serif = '"Noto Serif SC", serif', L = (a, b) => LAND ? a : b;
    // 分镜表：[起, 止, 哪段镜头, 从镜头第几秒开始, 横屏取景 [x, y, 放大] 头尾, 竖屏取景中心 x 的关键帧（镜头内的秒）]
    const CUT = [
      [0, 5.5, 1, 0, [.5, .5, 1], [.52, .46, 1.14], [[0, .455], [1.6, .5], [5, .52]]],
      [5.5, 10, 2, .4, [.45, .45, 1.02], [.47, .42, 1.1], [[0, .29], [1.3, .3], [2.2, .4], [3.8, .4], [4.4, .625]]],
      [10, 14.3, 3, .6, [.5, .5, 1.02], [.45, .46, 1.12], [[0, .43], [4, .42]]],
      [14.3, 18.4, 4, 0, [.5, .45, 1.02], [.5, .43, 1.08], [[0, .4], [2.1, .4], [2.9, .665], [4, .665]]],
      [18.4, 22.3, 5, 0, [.5, .5, 1], [.52, .5, 1.1], [[0, .5], [3.6, .62]]],
      [22.3, 24.5, 'g', 0, [.45, .55, 1.04], [.38, .62, 1.2], [[0, .3], [2.2, .28]]],
      [24.5, 27.6, 6, 0, [.52, .45, 1.02], [.54, .42, 1.09], [[0, .545], [3, .55]]],
      [27.6, 35.4, 7, 0, [.5, .45, 1.02], [.47, .43, 1.1], [[0, .45], [3, .44], [4.2, .43], [7, .45]]],
      [35.4, 42, 8, 0, [.5, .5, 1.02], [.5, .48, 1.1], [[0, .53], [6, .54]]],
    ];
    const c = CUT.find(x => t < x[1]) || CUT[CUT.length - 1];
    const lt = t - c[0], p = lt / (c[1] - c[0]), q = eInOutCubic(clamp(p));
    const src = c[2] === 'g' ? s.glass : await videoAt(s.V[c[2]], Math.min(c[3] + lt, s.V[c[2]].dur - .05));
    const [sw, sh] = c[2] === 'g' ? srcSize(s.glass) : [s.V[c[2]].w, s.V[c[2]].h];
    const z = L(lerp(c[4][2], c[5][2], q), 1.0 + .035 * q), k = Math.max(W / sw, H / sh) * z, vw = W / k, vh = H / k;
    const fx = L(lerp(c[4][0], c[5][0], q), keyAt(c[6], lt)), fy = L(lerp(c[4][1], c[5][1], q), .48);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, clamp(fx * sw - vw / 2, 0, sw - vw), clamp(fy * sh - vh / 2, 0, sh - vh), vw, vh, 0, 0, W, H);

    // 推开门的一瞬间：暖光从亮到正常
    if (c[2] === 5) { const a = 1 - eOutCubic(inv(0, 1.1, lt)); if (a > 0) { ctx.fillStyle = `rgba(255,238,200,${a * .92})`; ctx.fillRect(0, 0, W, H); } }
    // 上下压一点暗，字幕才站得住
    const dn = ctx.createLinearGradient(0, H * .66, 0, H); dn.addColorStop(0, 'rgba(8,5,3,0)'); dn.addColorStop(1, 'rgba(8,5,3,.55)'); ctx.fillStyle = dn; ctx.fillRect(0, H * .66, W, H * .34);

    // ---------- 小户型图：她们走到哪一间 ----------
    const planA = smooth(.5, 1, t) * (1 - smooth(L(37.6, 28.7), L(38.2, 29.2), t));
    if (planA > 0) {
      const u = SHORT / 1080, pl = s.plan, pw = L(330, 304) * u, m = 26 * u, kk = pw / 15.2, ph = 8.9 * kk;
      const bx = L(W - pw - m * 2 - 48 * u, 44 * u), by = L(46 * u, 92 * u), bw = pw + m * 2, bh = ph + m * 2 + 62 * u;
      ctx.save(); ctx.globalAlpha = planA;
      ctx.fillStyle = 'rgba(18,14,11,.62)'; rr(ctx, bx, by, bw, bh, 18 * u); ctx.fill();
      const X = x => bx + m + (x + .2) * kk, Y = y => by + m + (y + 1.5) * kk;
      const ROOM = { 玄关: [0, 2.1, 1.85, 4.24], 厨房: [3.25, 4.65, 5.15, 7.2], 阳台: [4.85, -1.5, 11.15, -.2], 房间: [1.85, 0, 4.65, 3] };
      const at = t < 5.5 ? '玄关' : t < 10 ? '厨房' : t < 14.3 ? '阳台' : '房间';
      const hot = t > 25.4;                                          // 「给你住」说出口，这间房才有了名字
      const pulse = .5 + .5 * Math.sin(t * 4);
      const [x0, y0, x1, y1] = ROOM[at];
      ctx.fillStyle = at === '房间' && hot ? 'rgba(255,196,92,.95)' : `rgba(255,196,92,${.5 + .2 * pulse})`; ctx.fillRect(X(x0), Y(y0), (x1 - x0) * kk, (y1 - y0) * kk);
      ctx.fillStyle = '#f6efe4'; for (const [a, b, d, e] of pl.walls) ctx.fillRect(X(a), Y(b), Math.max((d - a) * kk, 1.6 * u), Math.max((e - b) * kk, 1.6 * u));
      ctx.strokeStyle = 'rgba(246,239,228,.55)'; ctx.lineWidth = 1.4 * u; const [ba, bb, bc, bd] = pl.balcony; ctx.strokeRect(X(ba), Y(bb), (bc - ba) * kk, (bd - bb) * kk);
      // 走过的路线和现在的位置
      const PATH = [[.2, 3.6, 0], [1.2, 3.6, 2], [2.8, 3.75, 5], [5.8, 5.4, 5.6], [4.3, 5.9, 6.2], [4.3, 5.9, 9.6], [6.4, 4.2, 10.1], [6.6, -.75, 10.9], [6.6, -.75, 13.9], [6.4, 3.8, 14.4], [4.1, 3.55, 15], [4.1, 3.55, 18.4], [3.3, 1.5, 19.6]];
      ctx.strokeStyle = 'rgba(255,214,140,.9)'; ctx.lineWidth = 3 * u; ctx.setLineDash([7 * u, 6 * u]); ctx.lineJoin = 'round'; ctx.beginPath();
      let cur = PATH[0];
      PATH.forEach((a, i) => { if (t < a[2] && i) { const b = PATH[i - 1]; if (t >= b[2]) { const w = inv(b[2], a[2], t); cur = [lerp(b[0], a[0], w), lerp(b[1], a[1], w)]; ctx.lineTo(X(cur[0]), Y(cur[1])); } return; } cur = a; ctx.lineTo(X(a[0]), Y(a[1])); });
      ctx.stroke(); ctx.setLineDash([]);
      ctx.fillStyle = '#e8483a'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2.6 * u; ctx.beginPath(); ctx.arc(X(cur[0]), Y(cur[1]), 8.5 * u, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.font = `600 ${L(31, 36) * u}px ${sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(at === '房间' ? (hot ? '妈妈的房间' : '？') : at, bx + bw / 2, by + m + ph + 42 * u);
      ctx.restore();
    }

    // ---------- 开场标题 ----------
    const ta = smooth(.35, .8, t) * (1 - smooth(2.0, 2.4, t));
    if (ta > 0) {
      const sz = L(H * .062, W * .078); ctx.save(); ctx.globalAlpha = ta; ctx.font = `700 ${sz}px ${serif}`; ctx.fillStyle = '#fff'; ctx.shadowColor = 'rgba(0,0,0,.75)'; ctx.shadowBlur = sz * .4; ctx.textBaseline = 'alphabetic';
      ctx.textAlign = 'center'; ctx.fillText('带妈妈看新房', W / 2, L(H * .9, H * .79)); ctx.restore();
    }
    // ---------- 对白字幕 ----------
    const SUB = [[2.15, 4.7, '这么大，得还多少年？'], [7.85, 9.7, '油烟机倒是不错。'], [11.6, 13.7, '晒被子够了。'], [14.8, 16.6, '这间给谁住？'], [25.3, 27.2, '给你住。'], [32.2, 34.6, '窗帘颜色不好看。']];
    for (const [a, b, txt] of SUB) {
      const o = smooth(a, a + .1, t) * (1 - smooth(b - .12, b, t)); if (o <= 0) continue;
      const sz = Math.round(L(H * .058, W * .064));
      ctx.save(); ctx.globalAlpha = o; ctx.font = `600 ${sz}px ${sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = sz * .15; ctx.strokeStyle = 'rgba(0,0,0,.72)';
      const y = L(H * .905, H * .79); ctx.strokeText(txt, W / 2, y); ctx.fillStyle = '#fff'; ctx.fillText(txt, W / 2, y); ctx.restore();
    }
    // ---------- 片尾片名 ----------
    const e = smooth(38.2, 39, t);
    if (e > 0) {
      ctx.fillStyle = `rgba(20,11,5,${.34 * e})`; ctx.fillRect(0, 0, W, H);
      const sz = L(H * .13, W * .145); ctx.save(); ctx.globalAlpha = e; ctx.font = `900 ${sz}px ${serif}`; ctx.fillStyle = '#fff3dc'; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.shadowColor = 'rgba(0,0,0,.7)'; ctx.shadowBlur = sz * .3;
      ctx.fillText('这间给谁住', W / 2, L(H * .86, H * .8) + (1 - eOutCubic(inv(38.2, 39.2, t))) * sz * .2); ctx.restore();
    }
    vignette(ctx, .22, .6);
    const bk = Math.max(1 - t / .4, smooth(41.4, 42, t)); if (bk > 0) { ctx.fillStyle = `rgba(0,0,0,${bk})`; ctx.fillRect(0, 0, W, H); }
  },
});
