// G-035 数字人口播与知识图解：讲师和图解左右分屏，开场占满画面提问，随后让出右半边；例句排成一行，每个词生成三组向量，注意力弧线从「它」连到各个词，最后锁定「街道」
// 素材：生视频（讲师口播两段）；原声（口播自带）；配乐 CC0
scene({
  id: 'G-035',
  name: '数字人口播与知识图解',
  dur: 13.8,
  still: 10.7,
  fonts: ["900 60px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "700 40px 'JetBrains Mono'"],
  text: '大模型如何抓准句子重点？自注意力机制会为每个词生成查询键和值三个向量再用点积加权把高分连线锁定到街道瞬间完成语义消歧小狗没能穿过因为它太宽指谁权重示意我在找谁是什么带什么信息％=“”，',

  async init() { await loadAssets(); return { v: [await loadVideo('avatar_p1.mp4'), await loadVideo('avatar_p2.mp4')] }; },

  async draw(ctx, t, s) {
    const F = "'Noto Sans SC'", M = "'JetBrains Mono'", INK = '#1B1B3A', PAPER = '#F3F1FA', OR = '#FF6B35', VI = '#5B4BDB', MINT = '#17A98B', SOFT = '#DDD9F0';
    const go = eInOutCubic(inv(2.5, 3.35, t)), BAR = LAND ? 128 : 150, PH = LAND ? H - BAR : lerp(1240, 830, go);
    // ---------- 讲师 ----------
    const two = t >= 8, lt = two ? (t < 12.42 ? t - 8 : 4.42 + (t - 12.42) * .24) : t, v = s.v[two ? 1 : 0]; await v.at(lt);
    const pw = LAND ? lerp(W, 790, go) : W, k = LAND ? 1.5 : lerp(1.76, 1.3, go), cx = LAND ? lerp(W / 2, 395, go) : W / 2, top = LAND ? 0 : lerp(0, -40, go);
    ctx.fillStyle = PAPER; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, pw, PH); ctx.clip(); ctx.imageSmoothingQuality = 'high'; ctx.drawImage(v.el, cx - 640 * k, top, 1280 * k, 720 * k); ctx.restore();
    const txt = (q, x, y, z, c = INK, al = 'center', f = F, w = 900) => { ctx.font = `${w} ${z}px ${f}`; ctx.fillStyle = c; ctx.textAlign = al; ctx.textBaseline = 'alphabetic'; ctx.fillText(q, x, y); };
    // ---------- 开场提问：横版放在讲师两侧，竖版放在下方 ----------
    const h0 = (1 - eInCubic(inv(2.3, 2.6, t))), hi = a => eOutCubic(inv(a, a + .4, t));
    if (h0 > 0) { ctx.save();
      if (LAND) { const L = (q, x, y, z, a, c) => { const p = hi(a); ctx.globalAlpha = p * h0; txt(q, x, y + (1 - p) * 30, z, c, 'left'); }; L('大模型', 90, 380, 170, 0, INK); L('如何抓准', 90, 540, 126, .15, INK); L('句子', 1330, 380, 170, .55, VI); L('重点？', 1330, 560, 170, .7, VI); }
      else { const L = (q, y, z, a, c) => { const p = hi(a); ctx.globalAlpha = p * h0; txt(q, 70, y + (1 - p) * 30, z, c, 'left'); }; L('大模型如何抓准', 1570, 132, 0, INK); L('句子重点？', 1750, 176, .5, VI); }
      ctx.restore(); }
    // ---------- 图解 ----------
    const X0 = LAND ? 790 : 0, PW = W - X0, off = LAND ? (1 - go) * PW : (1 - go) * 500, Y0 = LAND ? 0 : 830 + BAR;
    if (go > 0) {
      ctx.save(); ctx.beginPath(); ctx.rect(LAND ? pw : 0, LAND ? 0 : PH + BAR, W, H); ctx.clip(); ctx.translate(LAND ? off : 0, LAND ? 0 : off);
      ctx.fillStyle = PAPER; ctx.fillRect(X0, Y0, PW, H); ctx.fillStyle = 'rgba(91,75,219,.13)'; for (let x = X0 + 34; x < W; x += 44) for (let y = Y0 + 30; y < H; y += 44) ctx.fillRect(x, y, 4, 4);
      const WD = ['小狗', '没能', '穿过', '街道', '因为', '它', '太宽'], WT = [.14, .02, .03, .72, .02, 0, .07], fs = LAND ? 60 : 60, gap = 14, wd = WD.map(w => w.length * fs + 30), tot = wd.reduce((a, b) => a + b, 0) + gap * 6;
      const ch = 108, lift = eInOutCubic(inv(8.0, 8.7, t)), sy = LAND ? lerp(250, 400, lift) : Y0 + lerp(150, 330, lift); let x = X0 + (PW - tot) / 2; const C = WD.map((w, i) => { const c = { x: x + wd[i] / 2, w: wd[i] }; x += wd[i] + gap; return c; });
      const hot = smooth(9.6, 10.2, t), wp = eOutCubic(inv(9.0, 10.3, t));
      // 弧线
      const it = C[5], ap = eInOutCubic(inv(8.35, 9.3, t));
      for (const i of [0, 1, 2, 4, 6, 3]) { if (ap <= 0) break; const c = C[i], up = Math.min(90 + Math.abs(c.x - it.x) * .24, sy - ch / 2 - Y0 - 24), pts = []; for (let n = 0; n <= 50; n++) { const u = n / 50; pts.push([lerp(it.x, c.x, u), sy - ch / 2 - Math.sin(u * Math.PI) * up]); } const main = i === 3; ctx.save(); ctx.lineCap = 'round'; ctx.strokeStyle = main ? OR : '#A9A3D6'; ctx.lineWidth = main ? lerp(6, 26, wp) : 4 + WT[i] * 40 * wp; ctx.globalAlpha = main ? 1 : .75; drawPartial(ctx, pts, ap); ctx.restore(); if (main && t > 9.4) for (let n = 0; n < 3; n++) { const p = pts[Math.floor((((t - 9.4) * .8 + n / 3) % 1) * 50)]; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(p[0], p[1], 7, 0, TAU); ctx.fill(); } }
      // 词
      WD.forEach((w, i) => { const c = C[i], p = eOutBack(inv(2.85 + i * .07, 3.3 + i * .07, t), 1.2); if (p <= .01) return; ctx.save(); ctx.translate(c.x, sy); ctx.scale(p, p); const isIt = i === 5, st = i === 3 ? hot : 0;
        ctx.fillStyle = 'rgba(27,27,58,.12)'; rr(ctx, -c.w / 2, -ch / 2 + 9, c.w, ch, 18); ctx.fill(); ctx.fillStyle = isIt ? VI : st > .5 ? OR : '#fff'; rr(ctx, -c.w / 2, -ch / 2, c.w, ch, 18); ctx.fill(); txt(w, 0, fs * .36, fs, isIt || st > .5 ? '#fff' : INK); ctx.restore(); });
      // 每个词的三组向量：四格一列
      const QK = [['Q', '查询', '我在找谁', VI, 5.62], ['K', '键', '我是什么', OR, 6.12], ['V', '值', '我带什么信息', MINT, 6.62]], qo = 1 - eInCubic(inv(7.75, 8.15, t));
      if (qo > 0 && t > 5.4) { ctx.save(); ctx.globalAlpha = qo; const cell = 25;
        QK.forEach(([q, zh, ex, col, a], n) => { WD.forEach((w, i) => { for (let r = 0; r < 4; r++) { const p = eOutCubic(inv(a + i * .03 + r * .05, a + .3 + i * .03 + r * .05, t)); if (p <= 0) continue; ctx.fillStyle = col; ctx.globalAlpha = qo * p * (.28 + .72 * hash1(i * 31 + n * 7 + r)); rr(ctx, C[i].x - 42 + n * 30, sy + ch / 2 + 26 + r * 31 - (1 - p) * 24, cell, 27, 5); ctx.fill(); } });
          const p = eOutBack(inv(a, a + .45, t), 1.1); if (p <= 0) return; ctx.globalAlpha = Math.min(1, p) * qo; const cw = LAND ? 336 : 326, bx = X0 + (PW - cw * 3 - 40) / 2 + n * (cw + 20), by = LAND ? 545 : Y0 + 430 + 0, hh = LAND ? 300 : 340;
          ctx.save(); ctx.translate(0, (1 - p) * 50); ctx.fillStyle = col; rr(ctx, bx, by, cw, hh, 26); ctx.fill(); txt(q, bx + 28, by + 132, 130, '#fff', 'left', M, 700); txt(zh, bx + cw - 28, by + 122, 76, '#fff', 'right'); txt(ex, bx + 28, by + hh - 56, 45, '#fff', 'left', F, 700); ctx.restore(); });
        ctx.restore(); }
      // 权重：从每个词下面长出来的柱子
      if (t > 8.9) { const base = sy + ch / 2 + 26, full = LAND ? 250 : 260; WD.forEach((w, i) => { if (i === 5) return; const h = Math.max(6, WT[i] * full / .72 * wp), m = i === 3; ctx.fillStyle = m ? OR : '#A9A3D6'; rr(ctx, C[i].x - C[i].w / 2 + 14, base, C[i].w - 28, h, 10); ctx.fill(); txt(Math.round(WT[i] * 100 * wp) + '%', C[i].x, base + h + (m ? 84 : 52), m ? 74 : 40, m ? OR : '#6D679C', 'center', M, 700); }); ctx.save(); ctx.globalAlpha = smooth(9.3, 9.7, t); txt('权重为示意', LAND ? W - 56 : W - 56, LAND ? 900 : H - 60, 38, '#6D679C', 'right', F, 700); ctx.restore(); }
      // 结论
      const e = eOutBack(inv(11.05, 11.5, t), 1.3); if (e > .01) { const cx2 = X0 + (LAND ? 264 : 246), y = LAND ? 735 : Y0 + 650; ctx.save(); ctx.translate(cx2, y); ctx.scale(e, e); ctx.fillStyle = INK; rr(ctx, -224, -80, 448, 160, 30); ctx.fill(); txt('它 = 街道', 0, 31, 88, '#fff'); ctx.restore(); }
      // 提问
      const q = (1 - eInCubic(inv(5.1, 5.45, t))) * eOutCubic(inv(3.55, 3.95, t)); if (q > 0) { ctx.save(); ctx.globalAlpha = q; txt('“它”指谁？', X0 + PW / 2, LAND ? 610 : Y0 + 560, LAND ? 190 : 190, VI); ctx.restore(); }
      ctx.restore();
    }
    // ---------- 字幕条 ----------
    const by = LAND ? H - BAR : PH; ctx.fillStyle = INK; ctx.fillRect(0, by, W, BAR);
    const CAP = [[.4, 2.8, ['大模型如何抓准', '*句子重点', '？']], [3.05, 5.35, ['*自注意力', '机制会为每个词']], [5.35, 7.75, ['生成', '*查询', '、', '*键', '和', '*值', '三个向量']], [8.1, 9.5, ['再用', '*点积加权']], [9.5, 11.0, ['把高分连线锁定到', '*街道']], [11.0, 13.8, ['瞬间完成', '*语义消歧']]], c = CAP.find(c => t >= c[0] && t < c[1]);
    if (c) { const z = LAND ? 60 : 66; ctx.save(); ctx.globalAlpha = eOutCubic(inv(c[0], c[0] + .2, t)); ctx.font = `900 ${z}px ${F}`; let x = (W - ctx.measureText(c[2].join('').replaceAll('*', '')).width) / 2; for (const q of c[2]) { const b = q.replace('*', ''); txt(b, x, by + BAR / 2 + z * .36, z, q[0] === '*' ? '#FFB38F' : '#fff', 'left'); x += ctx.measureText(b).width; } ctx.restore(); }
  },
});
