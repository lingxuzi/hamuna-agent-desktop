// G-059 讲师站进黑板图解：讲师抠像站进一面深绿黑板，例句的词牌悬在她身边，注意力连线从她身后绕过，「街道」落到她手边
// 素材：生视频（讲师口播两段，抠像后带遮罩）；原声（口播自带）；配乐 CC0
scene({
  id: 'G-059',
  name: '讲师站进黑板图解',
  dur: 13.8,
  still: 10.7,
  fonts: ["900 60px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "400 60px 'Ma Shan Zheng'", "700 40px 'JetBrains Mono'"],
  text: '大模型如何抓准句子重点？自注意力机制会为每个词生成查询键和值三个向量再用点积加权把高分连线锁定到街道瞬间完成语义消歧小狗没能穿过因为它太宽指谁权重示意我在找谁是什么带什么信息％=“”，',

  async init() {
    await loadAssets();
    const s = {};
    s.v = [];
    for (const p of [1, 2]) s.v.push([await loadVideo(`avatar_p${p}.mp4`), await loadVideo(`avatar_p${p}_a.mp4`)]);
    s.a = mk(1280, 720); s.b = mk(1280, 720); s.p = mk(1280, 720); s.sh = mk(320, 180);
    // 黑板：深绿底 + 擦过的粉笔灰
    const bg = s.bg = mk(W / 2, H / 2), g = bg.getContext('2d');
    g.fillStyle = '#0F5240'; g.fillRect(0, 0, W / 2, H / 2);
    const rg = g.createRadialGradient(W * .3, H * .2, 0, W * .3, H * .22, LONG * .42);
    rg.addColorStop(0, 'rgba(90,170,135,.42)'); rg.addColorStop(1, 'rgba(4,34,26,.38)');
    g.fillStyle = rg; g.fillRect(0, 0, W / 2, H / 2);
    const R = mulberry32(35); g.lineCap = 'round';
    for (let i = 0; i < 46; i++) {
      const x = R() * W / 2, y = R() * H / 2, L = 90 + R() * 260, a = -.25 + R() * .3;
      const lg = g.createLinearGradient(x, y, x + L, y); lg.addColorStop(0, 'rgba(230,245,232,0)'); lg.addColorStop(.5, `rgba(230,245,232,${.012 + R() * .022})`); lg.addColorStop(1, 'rgba(230,245,232,0)');
      g.save(); g.translate(x, y); g.rotate(a); g.translate(-x, -y); g.strokeStyle = lg; g.lineWidth = 16 + R() * 40; g.beginPath(); g.moveTo(x, y); g.lineTo(x + L, y); g.stroke(); g.restore();
    }
    const d = g.getImageData(0, 0, W >> 1, H >> 1);
    for (let i = 0; i < d.data.length; i += 4) { const n = (R() - .5) * 9; d.data[i] += n; d.data[i + 1] += n; d.data[i + 2] += n; }
    g.putImageData(d, 0, 0);
    return s;
  },

  async draw(ctx, t, s) {
    const U = SHORT / 1080, BAND = LAND ? 900 : 1600;
    const INK = '#12261F', CREAM = '#F6EFDC', YEL = '#FFC933', COR = '#FF7A59', SKY = '#8FD3F0';
    const FT = "'Noto Sans SC'", BR = "'Ma Shan Zheng'";
    // ---------- 讲师这一帧：前景 × 遮罩 ----------
    const second = t >= 8, q = second ? 1 : 0;
    // 末尾把闭嘴微笑的 0.35 秒放慢，收住
    const lt = second ? (t < 12.42 ? t - 8 : 4.42 + (t - 12.42) * .24) : t;
    const [vf, va] = s.v[q]; await Promise.all([vf.at(lt), va.at(lt)]);
    const ga = s.a.getContext('2d', { willReadFrequently: true }), gb = s.b.getContext('2d', { willReadFrequently: true });
    ga.drawImage(vf.el, 0, 0, 1280, 720); gb.drawImage(va.el, 0, 0, 1280, 720);
    const F = ga.getImageData(0, 0, 1280, 720), A = gb.getImageData(0, 0, 1280, 720).data, P = F.data;
    for (let i = 0; i < P.length; i += 4) {
      P[i + 3] = clamp((A[i] / 255 - .06) / .88) * 255;
      P[i] = Math.min(255, P[i] * 1.03 + 1); P[i + 2] *= .965;                       // 冷灰棚调暖一点，和黑板、奶白词牌站在一起
    }
    s.p.getContext('2d').putImageData(F, 0, 0);

    // 开场近一点，讲图解时退后让出位置
    const back = eInOutCubic(inv(2.5, 3.6, t)), push = smooth(8, 13.8, t) * .03;
    const K = (LAND ? lerp(1.4, 1.27, back) : lerp(1.47, 1.45, back)) * (1 + push);
    const cx = LAND ? lerp(1290, 1130, back) : lerp(560, 628, back);
    const px = cx - 640 * K, py = BAND - 712 * K;

    ctx.drawImage(s.bg, 0, 0, W, H);

    // ---------- 词牌 ----------
    const WORDS = ['小狗', '没能', '穿过', '街道', '因为', '它', '太宽'], WT = [.14, .02, .03, .72, .02, 0, .07];
    const cw = LAND ? 172 : 226, ch = LAND ? 116 : 138, fs = LAND ? 62 : 78;
    // A：开场例句排成大字；B：讲 Q K V 时的位置；C：「街道」落到手边
    const posA = LAND ? [[178, 330], [410, 330], [642, 330], [874, 330], [178, 560], [360, 560], [545, 560]].map(p => [p[0] - 10, p[1]])
      : [[170, 150], [417, 150], [664, 150], [911, 150], [170, 318], [376, 318], [582, 318]];
    const posB = LAND ? [[130, 205], [325, 170], [520, 165], [715, 200], [1500, 180], [1655, 385], [1740, 590]]
      : [[155, 200], [410, 170], [668, 170], [922, 200], [250, 415], [540, 395], [830, 415]];
    const tC = eInOutCubic(inv(8.7, 9.6, t));
    const land = LAND ? [560, 470] : [168, 745];
    const B = WORDS.map((w, i) => {
      const p0 = eOutBack(inv(.25 + i * .09, .75 + i * .09, t), 1.3), m = eInOutCubic(inv(2.55 + i * .05, 3.45 + i * .05, t));
      let x = lerp(posA[i][0], posB[i][0], m), y = lerp(posA[i][1], posB[i][1], m), z = LAND ? lerp(1.22, 1, m) : 1;
      if (i === 5 && LAND) z = lerp(1.22, 1.22, m);
      if (i === 3) { x = lerp(x, land[0], tC); y = lerp(y, land[1], tC) - Math.sin(tC * Math.PI) * 30 * U; z *= lerp(1, LAND ? 1.42 : 1.2, tC); }
      const fl = m * (1 - (i === 3 ? tC * .5 : 0));
      y += Math.sin(t * 1.5 + i * 1.7) * 5 * U * fl;
      const r = (hash1(i * 7 + 3) - .5) * .1 * (i === 3 ? 1 - tC : 1) + Math.sin(t * 1.1 + i) * .008;
      return { x, y, z: z * p0, r, w, i };
    });
    const wide = i => (WORDS[i].length === 1 ? .7 : 1) * cw;
    const it = B[5], st = B[3];

    // 身后的粉笔大字
    ctx.save(); ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
    const hk = smooth(.95, 1.35, t) * (1 - smooth(2.4, 2.8, t));
    if (hk > 0) {
      ctx.globalAlpha = hk; ctx.fillStyle = '#FFF7DF'; ctx.font = `400 ${LAND ? 150 : 150}px ${BR}`;
      const hx = LAND ? 90 : 640, hy = LAND ? 800 : 545;
      if (LAND) textReveal(ctx, '“它”指谁？', hx, hy, eOutCubic(inv(.95, 1.7, t)));
      else { ctx.font = `400 128px ${BR}`; textReveal(ctx, '“它”指谁？', 50, 520, eOutCubic(inv(.95, 1.7, t))); }
    }
    ctx.restore();

    // ---------- 连线：从「它」出发，绕过讲师身后 ----------
    const link = (i, p, w, col, al) => {
      if (p <= 0 || al <= 0) return null;
      const a = it, b = B[i], up = LAND ? Math.min(a.y, b.y) - (i === 3 ? 250 : 120 + Math.abs(a.x - b.x) * .06) : (a.y + b.y) / 2 - 40;
      const pts = [];
      const c1 = LAND ? [a.x - 60, up] : i === 3 ? [a.x - 90, a.y + 250] : [a.x, a.y - 30], c2 = LAND ? [b.x + (i === 3 ? 160 : 40), up] : i === 3 ? [b.x + 60, b.y - 330] : [b.x, b.y + 40];
      const ax = a.x, ay = a.y, bx = b.x + (i === 3 && LAND ? cw * .3 : 0), by = b.y;
      for (let k = 0; k <= 60; k++) { const u = k / 60, v = 1 - u; pts.push([v ** 3 * ax + 3 * v * v * u * c1[0] + 3 * v * u * u * c2[0] + u ** 3 * bx, v ** 3 * ay + 3 * v * v * u * c1[1] + 3 * v * u * u * c2[1] + u ** 3 * by]); }
      ctx.save(); ctx.globalAlpha = al; ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = col; ctx.lineWidth = w;
      drawPartial(ctx, pts, p); ctx.restore(); return pts;
    };
    const lk = eInOutCubic(inv(8.25, 9.2, t)), hi = smooth(9.5, 10.2, t), done = smooth(11.1, 11.6, t);
    for (const i of [0, 1, 2, 4, 6]) link(i, lk, lerp(5, 3 + WT[i] * 60, smooth(8.9, 9.6, t)) * U, '#DDEBDD', .62 * (1 - done * .6));
    const main = link(3, lk, lerp(5, 34, eOutCubic(inv(9.1, 10.3, t))) * U, YEL, 1);

    // ---------- 词牌和 Q K V 标签 ----------
    const tabs = [['Q', YEL, 5.62], ['K', COR, 6.12], ['V', SKY, 6.62]];
    const card = (b, dim = 0) => {
      const mix = c => { const a = hex2rgb(c), d = [44, 104, 84]; return `rgb(${a.map((v, i) => lerp(v, d[i], dim)).join(',')})`; };
      if (b.z <= .01) return;
      const w = wide(b.i), h = ch, isIt = b.i === 5, isSt = b.i === 3;
      ctx.save(); ctx.translate(b.x, b.y); ctx.rotate(b.r); ctx.scale(b.z, b.z);
      // 三个向量：从牌子底下抽出三张彩色签
      const out3 = 1 - smooth(8.0, 8.5, t);
      tabs.forEach(([k, c, at], n) => {
        const p = eOutBack(inv(at + b.i * .035, at + .38 + b.i * .035, t), 1.4) * out3; if (p <= .01) return;
        const tw = w / 3 - 5, x = -w / 2 + n * (w / 3) + 2.5, y = h / 2 - 50 + 46 * p;
        ctx.fillStyle = c; ctx.fillRect(x, y, tw, 52);
        ctx.fillStyle = INK; ctx.font = "700 30px 'JetBrains Mono'"; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(k, x + tw / 2, y + 30);
      });
      const flip = isIt ? inv(11.05, 11.55, t) : 0, fy = isIt ? Math.abs(Math.cos(flip * Math.PI)) : 1, turned = flip > .5;
      const ww = isIt ? lerp(w, cw, smooth(.4, .6, flip)) : w;
      ctx.scale(1, Math.max(.02, fy));
      ctx.fillStyle = 'rgba(3,24,18,.45)'; ctx.fillRect(-ww / 2 + 7, -h / 2 + 11, ww, h);
      const hot = isSt ? hi : 0;
      ctx.fillStyle = isIt ? (turned ? YEL : COR) : hot > 0 ? `rgb(${lerp(246, 255, hot)},${lerp(239, 201, hot)},${lerp(220, 51, hot)})` : mix(CREAM);
      ctx.fillRect(-ww / 2, -h / 2, ww, h);
      ctx.fillStyle = 'rgba(0,0,0,.09)'; ctx.fillRect(-ww / 2, h / 2 - 9, ww, 9);
      ctx.fillStyle = INK; ctx.font = `900 ${fs}px ${FT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillText(turned ? '街道' : b.w, 0, 1);
      ctx.restore();
    };
    // 站在她身后的牌子先画
    [0, 1, 2, 4, 6].forEach(i => card(B[i], smooth(9.4, 10.2, t) * .48));

    // 沿主连线走的亮点
    if (main && t > 9.4) for (let k = 0; k < 3; k++) {
      const u = ((t - 9.4) * .62 + k / 3) % 1, pt = main[Math.floor(u * 60)];
      ctx.fillStyle = '#FFF9E2'; ctx.beginPath(); ctx.arc(pt[0], pt[1], 9 * U, 0, TAU); ctx.fill();
    }

    // ---------- 讲师：先落影，再上人 ----------
    const gs = s.sh.getContext('2d'); gs.globalCompositeOperation = 'source-over'; gs.clearRect(0, 0, 320, 180); gs.drawImage(s.p, 0, 0, 320, 180);
    gs.globalCompositeOperation = 'source-in'; gs.fillStyle = '#021A13'; gs.fillRect(0, 0, 320, 180);
    ctx.save(); ctx.beginPath(); ctx.rect(0, 0, W, BAND); ctx.clip();
    ctx.globalAlpha = .5; ctx.filter = `blur(${26 * U}px)`; ctx.drawImage(s.sh, px + 34 * U, py + 26 * U, 1280 * K, 720 * K); ctx.filter = 'none'; ctx.globalAlpha = 1;
    ctx.imageSmoothingQuality = 'high'; ctx.drawImage(s.p, px, py, 1280 * K, 720 * K);
    ctx.restore();

    card(B[5]); card(B[3]);

    // 权重：写在牌子旁边
    const wn = (i, x, y, sz, col, al) => { if (al <= 0) return; ctx.save(); ctx.globalAlpha = al; ctx.fillStyle = col; ctx.font = `700 ${sz}px 'JetBrains Mono'`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(Math.round(WT[i] * 100 * smooth(9.3, 10.2, t)) + '%', x, y); ctx.restore(); };
    const wa = smooth(9.3, 9.7, t);
    [0, 1, 2, 4, 6].forEach(i => wn(i, B[i].x, LAND && i === 4 ? B[i].y - ch * .5 - 30 : B[i].y + ch * .5 + 34 * (LAND ? 1 : 1.1), LAND ? 34 : 40, '#DDEBDD', wa * .9));
    wn(3, st.x, st.y + (LAND ? 150 : 138), LAND ? 84 : 74, YEL, wa);
    if (wa > 0) { ctx.save(); ctx.globalAlpha = wa * .85; ctx.fillStyle = '#EAF4E6'; ctx.font = `400 ${LAND ? 40 : 42}px ${BR}`; ctx.textAlign = LAND ? 'center' : 'left'; ctx.fillText('权重为示意', LAND ? st.x : 58, st.y + (LAND ? 226 : 214)); ctx.restore(); }

    // Q K V 说的是什么
    const leg = [['Q', '查询', '我在找谁', YEL], ['K', '键', '我是什么', COR], ['V', '值', '我带什么信息', SKY]];
    leg.forEach(([k, zh, ex, c], n) => {
      const p = eOutCubic(inv(tabs[n][2] - .05, tabs[n][2] + .4, t)) * (1 - eInCubic(inv(7.75, 8.15, t))); if (p <= 0) return;
      ctx.save(); ctx.globalAlpha = Math.min(1, p * 1.5);
      if (LAND) {
        const x = 80 - (1 - p) * 90, y = 400 + n * 156;
        ctx.fillStyle = c; ctx.fillRect(x, y, 128, 128); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.font = "700 88px 'JetBrains Mono'"; ctx.fillText(k, x + 64, y + 68);
        ctx.textAlign = 'left'; ctx.fillStyle = '#FFF7DF'; ctx.font = `900 58px ${FT}`; ctx.fillText(zh, x + 158, y + 40); ctx.font = `400 50px ${BR}`; ctx.fillStyle = c; ctx.fillText(ex, x + 158, y + 100);
      } else {
        const w = 320, x = 40 + n * 340, y = 1330 + (1 - p) * 70;
        ctx.fillStyle = 'rgba(3,24,18,.4)'; ctx.fillRect(x + 7, y + 10, w, 228); ctx.fillStyle = c; ctx.fillRect(x, y, w, 228);
        ctx.fillStyle = INK; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.font = "700 100px 'JetBrains Mono'"; ctx.fillText(k, x + 22, y + 72);
        ctx.font = `900 64px ${FT}`; ctx.fillText(zh, x + 104, y + 72); ctx.font = `400 46px ${BR}`; ctx.fillText(ex, x + 20, y + 174);
      }
      ctx.restore();
    });

    // ---------- 讲台：奶白台面，字幕直接印在上面 ----------
    ctx.fillStyle = CREAM; ctx.fillRect(0, BAND, W, H - BAND);
    ctx.fillStyle = '#D9CDAF'; ctx.fillRect(0, BAND, W, 8 * U);
    const sh = ctx.createLinearGradient(0, BAND - 26 * U, 0, BAND); sh.addColorStop(0, 'rgba(2,26,19,0)'); sh.addColorStop(1, 'rgba(2,26,19,.35)'); ctx.fillStyle = sh; ctx.fillRect(0, BAND - 26 * U, W, 26 * U);
    const CAP = [[.4, 2.8, ['大模型如何抓准', '*句子重点', '？']], [3.05, 5.35, ['*自注意力', '机制会为每个词']], [5.35, 7.75, ['生成', '*查询', '、', '*键', '和', '*值', '三个向量']],
      [8.1, 9.5, ['再用', '*点积加权']], [9.5, 11.0, ['把高分连线锁定到', '*街道']], [11.0, 13.8, ['瞬间完成', '*语义消歧']]];
    const c = CAP.find(c => t >= c[0] && t < c[1]);
    if (c) {
      const sz = LAND ? 66 : 74, p = eOutCubic(inv(c[0], c[0] + .28, t)); ctx.save(); ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
      const segs = c[2].map(x => [x.replace('*', ''), x[0] === '*']); ctx.font = `900 ${sz}px ${FT}`;
      const tot = segs.reduce((a, [x]) => a + ctx.measureText(x).width, 0); let x = (W - tot) / 2; const y = BAND + (H - BAND) / 2 + 6 * U - (LAND ? 0 : 16);
      for (const [tx, k] of segs) { const w = ctx.measureText(tx).width; if (k) { ctx.fillStyle = YEL; ctx.fillRect(x - 4, y + sz * .12, (w + 8) * eOutCubic(inv(c[0] + .15, c[0] + .55, t)), sz * .42); } x += w; }
      x = (W - tot) / 2; ctx.fillStyle = INK; ctx.globalAlpha = p; for (const [tx] of segs) { ctx.fillText(tx, x, y); x += ctx.measureText(tx).width; }
      ctx.restore();
    }
  },
});
