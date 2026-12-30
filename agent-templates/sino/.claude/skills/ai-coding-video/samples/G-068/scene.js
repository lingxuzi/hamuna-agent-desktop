// 十三段生成镜头（台词用镜头原声）剪成一场商场里的发布会：主讲人不介绍，记者提问，由用过的人站起来回答；
// 回答时屏幕下方的评价卡跟着说话一个字一个字亮起来，星级照原评价给，有一条是 4 星。G-068，素材见 assets.json。
scene({
  id: 'G-068',
  name: '真人发布会：让用过的人回答',
  dur: 52,
  still: 18.2,
  fonts: ['600 40px "Noto Sans SC"', '700 40px "Noto Sans SC"', '900 40px "Noto Sans SC"'],
  text: '拾温随行杯·新品发布会只回答提问记者问买家评价原话今天我不介绍。你们问，让用过的人答。保温吗？漏不漏？有没有缺点？早上六点半灌的开水，晚上十点到家喝，还烫嘴。我还以为自己记错了时间。杯子倒着放包里跑了一趟高铁，书和电脑都是干的，一滴没漏。保温没话说，颜色也好看。就是比我想的重一点，走路背久了能感觉到。重这一点，我们记下了。好不好，让用过的人回答。',

  async init() {
    const V = {};
    await Promise.all(['v1', 'v2', 'v3', 'v4', 'v5', 'v6', 'v7', 'v8', 'v9', 'v10', 'u1v', 'u2v', 'u3v'].map(async n => { V[n] = await loadVideo(`${n}.mp4`); }));
    // 三条评价：开始说话的时刻、星级、每行 [文字, 这行开始说的秒（镜头内）, 说完的秒]，hl 是要点亮成黄色的字
    const REV = [
      { a: 11.4, b: 20.3, star: 5, hl: '还烫嘴', L: [['早上六点半灌的开水，', 0, 1.8], ['晚上十点到家喝，还烫嘴。', 2.5, 5.0], ['我还以为自己记错了时间。', 5.8, 7.6]] },
      { a: 22.8, b: 30.7, star: 5, hl: '一滴没漏', L: [['杯子倒着放包里跑了一趟高铁，', 0, 2.75], ['书和电脑都是干的，', 3.4, 5.2], ['一滴没漏。', 5.75, 6.8]] },
      { a: 33.2, b: 41.4, star: 4, hl: '重一点', L: [['保温没话说，颜色也好看。', 0, 2.6], ['就是比我想的重一点，', 3.25, 4.4], ['走路背久了能感觉到。', 4.75, 6.2]] },
    ];
    return { V, REV };
  },

  async draw(ctx, t, s) {
    const sans = '"Noto Sans SC", sans-serif', L = (a, b) => LAND ? a : b, u = SHORT / 1080, Y = '#ffd34d';
    // 分镜表：[起, 止, 镜头, 从第几秒取, 横屏取景 [x, y, 放大] 头、尾, 竖屏取景中心 x 头、尾（差得多的是说完话再摇到杯子）]
    const CUT = [
      [0, 4.4, 'v1', .3, [.5, .5, 1], [.5, .5, 1.05], .497, .497],
      [4.4, 9.1, 'v2', 0, [.5, .45, 1], [.51, .43, 1.06], .49, .62],
      [9.1, 11.4, 'v3', 0, [.5, .5, 1.02], [.5, .48, 1.06], .5, .5],
      [11.4, 13.8, 'v4', 0, [.5, .5, 1], [.5, .48, 1.03], .54, .54],
      [13.8, 17.0, 'u1v', .7, [.5, .5, 1], [.47, .5, 1.05], .46, .46],
      [17.0, 20.3, 'v4', 5.6, [.52, .45, 1.03], [.54, .47, 1.1], .56, .58],
      [20.3, 22.8, 'v9', 0, [.48, .5, 1.02], [.45, .48, 1.07], .3, .3],
      [22.8, 24.0, 'v5', 0, [.48, .5, 1.04], [.48, .5, 1.06], .41, .41],
      [24.0, 28.2, 'u2v', .3, [.5, .5, 1], [.5, .52, 1.07], .53, .55],
      [28.2, 30.7, 'v5', 5.4, [.46, .46, 1.1], [.45, .45, 1.15], .39, .39],
      [30.7, 33.2, 'v7', 0, [.5, .5, 1.02], [.5, .48, 1.07], .48, .48],
      [33.2, 37.8, 'v6', 0, [.5, .5, 1.02], [.5, .48, 1.08], .5, .49],
      [37.8, 39.9, 'u3v', .1, [.5, .52, 1.06], [.5, .55, 1.14], .5, .5],
      [39.9, 41.4, 'v6', 6.7, [.5, .46, 1.12], [.5, .46, 1.14], .5, .5],
      [41.4, 46.0, 'v10', .3, [.5, .45, 1.04], [.5, .43, 1.1], .49, .62],
      [46.0, 52, 'v8', 0, [0, .5, 1.22], [0, .52, 1.3], .5, .5],
    ];
    const c = CUT.find(x => t < x[1]) || CUT[CUT.length - 1], lt = t - c[0], q = clamp(lt / (c[1] - c[0]));
    const v = s.V[c[2]], vt = Math.min(c[3] + lt, v.dur - .05), src = await videoAt(v, vt), sw = v.w, sh = v.h;
    const z = L(lerp(c[4][2], c[5][2], q), 1 + .04 * q), k = Math.max(W / sw, H / sh) * z, vw = W / k, vh = H / k;
    const ox = clamp(L(lerp(c[4][0], c[5][0], q), lerp(c[6], c[7], c[7] - c[6] > .1 ? eInOutCubic(inv(.74, .98, q)) : q)) * sw - vw / 2, 0, sw - vw), oy = clamp(L(lerp(c[4][1], c[5][1], q), .48) * sh - vh / 2, 0, sh - vh);
    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, ox, oy, vw, vh, 0, 0, W, H);

    // ---------- 会场大屏幕上的字：贴着屏幕，跟着镜头一起推近 ----------
    if (c[2] === 'v1') {
      const x0 = 238 - 6.4 * vt, x1 = 1036 + 4.4 * vt, top = 261 - 2.7 * vt, m = (x1 - x0) / 798, r = sw / 1280;
      ctx.save(); ctx.scale(k, k); ctx.translate(-ox, -oy); ctx.scale(r, r); ctx.translate((x0 + x1) / 2, top); ctx.scale(m, m);
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.shadowColor = 'rgba(120,170,255,.7)'; ctx.shadowBlur = 14;
      ctx.globalAlpha = smooth(.3, .8, t) * .92; ctx.fillStyle = '#cfe0ff'; ctx.font = `600 21px ${sans}`; ctx.fillText('拾温随行杯 · 新品发布会', 0, 35);
      ctx.fillStyle = '#fff'; ctx.font = `900 50px ${sans}`;
      [...'只回答提问'].forEach((ch, i) => { const a = eOutCubic(inv(1 + i * .09, 1.35 + i * .09, t)); ctx.globalAlpha = a * .96; ctx.fillText(ch, (i - 2) * 54, 90 + (1 - a) * 10); });
      ctx.restore();
    }

    const shade = (y0, a) => { const g = ctx.createLinearGradient(0, H * y0, 0, H); g.addColorStop(0, 'rgba(6,8,14,0)'); g.addColorStop(1, `rgba(6,8,14,${a})`); ctx.fillStyle = g; ctx.fillRect(0, H * y0, W, H * (1 - y0)); };

    // ---------- 主讲人的字幕 ----------
    const SUB = [[4.45, 6.45, '今天我不介绍。'], [6.6, 8.9, '你们问，让用过的人答。'], [42.35, 45.5, '重这一点，我们记下了。']];
    for (const [a, b, txt] of SUB) {
      const o = smooth(a, a + .12, t) * (1 - smooth(b - .15, b, t)); if (o <= 0) continue;
      const sz = L(66, 74) * u, y = L(H * .9, H * .78);
      ctx.save(); ctx.globalAlpha = o; shade(.62, .55);
      ctx.font = `700 ${sz}px ${sans}`; ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = sz * .14; ctx.strokeStyle = 'rgba(0,0,0,.7)';
      ctx.strokeText(txt, W / 2, y); ctx.fillStyle = '#fff'; ctx.fillText(txt, W / 2, y); ctx.restore();
    }

    // ---------- 记者的提问：一条黄底大字甩进来 ----------
    for (const [a, b, txt] of [[9.1, 11.4, '保温吗？'], [20.3, 22.8, '漏不漏？'], [30.7, 33.2, '有没有缺点？']]) {
      if (t < a || t >= b) continue;
      const p = eOutCubic(inv(a + .05, a + .4, t)), sz = L(150, 158) * u, pad = sz * .28;
      ctx.save(); ctx.font = `900 ${sz}px ${sans}`;
      const w = ctx.measureText(txt).width - sz * .42 + pad * 2, h = sz * 1.36, x = L(W * .94 - w, (W - w) / 2), y = L(H * .64, H * .66);
      ctx.translate((1 - p) * L(w * 1.3, W), 0);
      ctx.shadowColor = 'rgba(0,0,0,.45)'; ctx.shadowBlur = 30 * u; ctx.shadowOffsetY = 8 * u;
      ctx.fillStyle = Y; ctx.fillRect(x, y, w, h); ctx.shadowColor = 'transparent';
      ctx.fillStyle = '#14161c'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(txt, x + pad, y + h * .53);
      ctx.font = `700 ${40 * u}px ${sans}`; const tw = ctx.measureText('记者问').width + 36 * u; ctx.fillStyle = '#14161c'; ctx.fillRect(x, y - 62 * u, tw, 62 * u); ctx.fillStyle = '#fff'; ctx.fillText('记者问', x + 18 * u, y - 30 * u);
      ctx.restore();
    }

    // ---------- 评价卡：原话跟着说话逐字亮 ----------
    for (const r of s.REV) {
      if (t < r.a || t >= r.b) continue;
      const lt = t - r.a, p = eOutCubic(inv(.1, .55, lt)), sz = L(56, 62) * u, lh = sz * 1.42, hd = 84 * u, pd = L(40, 40) * u;
      ctx.save(); shade(.5, .5);
      ctx.font = `700 ${sz}px ${sans}`;
      const cw = L(Math.max(...r.L.map(l => ctx.measureText(l[0]).width)) + pd * 2 + 20 * u, W * .9), ch = hd + lh * r.L.length + pd * .8;
      const x = L(W * .055, W * .05), y = L(H * .945 - ch, H * .86 - ch) + (1 - p) * 70 * u;
      ctx.globalAlpha = p; ctx.shadowColor = 'rgba(0,0,0,.4)'; ctx.shadowBlur = 36 * u; ctx.shadowOffsetY = 10 * u;
      ctx.fillStyle = 'rgba(16,20,30,.86)'; rr(ctx, x, y, cw, ch, 22 * u); ctx.fill(); ctx.shadowColor = 'transparent';
      // 星级：一颗一颗点上，没给的那颗留空心
      for (let i = 0; i < 5; i++) {
        const a = inv(.45 + i * .1, .7 + i * .1, lt), R = 21 * u * (i < r.star ? 1 + .5 * Math.sin(a * Math.PI) : 1), cx = x + pd + 22 * u + i * 54 * u, cy = y + pd * .55 + 30 * u;
        ctx.beginPath(); for (let n = 0; n < 10; n++) { const g = -Math.PI / 2 + n * Math.PI / 5, rad = n % 2 ? R * .45 : R; ctx.lineTo(cx + Math.cos(g) * rad, cy + Math.sin(g) * rad); } ctx.closePath();
        if (i < r.star && a > 0) { ctx.fillStyle = Y; ctx.fill(); } else { ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2.6 * u; ctx.stroke(); }
      }
      ctx.fillStyle = 'rgba(255,255,255,.72)'; ctx.font = `600 ${L(34, 38) * u}px ${sans}`; ctx.textAlign = 'right'; ctx.textBaseline = 'middle'; ctx.fillText('买家评价原话', x + cw - pd, y + pd * .55 + 31 * u);
      ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = `700 ${sz}px ${sans}`;
      r.L.forEach(([txt, a, b], j) => {
        const by = y + hd + pd * .2 + lh * (j + .78), n = txt.length, h0 = txt.indexOf(r.hl); let px = x + pd;
        [...txt].forEach((chr, i) => {
          const on = smooth(0, .12, lt - (a + (b - a) * i / n)), hot = h0 >= 0 && i >= h0 && i < h0 + r.hl.length;
          ctx.globalAlpha = p * (.34 + .66 * on); ctx.fillStyle = hot && on > .5 ? Y : '#fff'; ctx.fillText(chr, px, by); px += ctx.measureText(chr).width;
        });
      });
      ctx.restore();
    }

    // ---------- 结尾：一句话和一只杯子 ----------
    if (t >= 46) {
      const e = smooth(46.5, 47.2, t); ctx.save();
      const g = LAND ? ctx.createLinearGradient(0, 0, W * .62, 0) : ctx.createLinearGradient(0, 0, 0, H * .5);
      g.addColorStop(0, `rgba(12,18,32,${.86 * e})`); g.addColorStop(L(.55, .6), `rgba(12,18,32,${.6 * e})`); g.addColorStop(1, 'rgba(12,18,32,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.fillStyle = '#fff'; ctx.textAlign = L('left', 'center'); ctx.textBaseline = 'alphabetic';
      const x = L(W * .055, W / 2), sz = L(104, 112) * u;
      [['好不好，', 46.8], ['让用过的人回答。', 47.7]].forEach(([txt, a], i) => { const p = eOutCubic(inv(a, a + .6, t)); ctx.globalAlpha = p; ctx.font = `900 ${sz}px ${sans}`; ctx.fillStyle = i ? Y : '#fff'; ctx.fillText(txt, x + (LAND ? 0 : i ? sz * .22 : sz * .22), L(H * .47, H * .17) + i * sz * 1.32 + (1 - p) * 24 * u); });
      ctx.globalAlpha = smooth(48.9, 49.5, t); ctx.fillStyle = '#dfe8f7'; ctx.font = `600 ${46 * u}px ${sans}`; ctx.fillText('拾温随行杯', x, L(H * .47, H * .17) + sz * 1.32 + 96 * u);
      ctx.restore();
    }
    vignette(ctx, .16, .62);
    const bk = Math.max(1 - t / .35, smooth(51.4, 52, t)); if (bk > 0) { ctx.fillStyle = `rgba(0,0,0,${bk})`; ctx.fillRect(0, 0, W, H); }
  },
});
