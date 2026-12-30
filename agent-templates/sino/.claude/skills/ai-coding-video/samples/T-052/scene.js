// T-052 不出镜旁白解说：没有人出镜，一条旁白讲清「飞船怎么从 35 倍音速刹住」；每句话开头切到对应的 NASA 实拍，屏上只留逐句字幕、三格刹车刻度和一个会变的速度
// 素材：录像 6 段（NASA，公共领域：舱内前窗录像、空中机位溅落录像）；旁白为公开音色语音合成；配乐、音效 CC0，详见 assets.json
// 内容类型：知识科普讲解 · 素材：录像
const ACC = '#FF7A45', LOOK = {
  fire: 'contrast(1.42) brightness(.8) saturate(1.45)', drogue: 'contrast(1.55) brightness(.82) saturate(1.3)', main: 'contrast(1.5) brightness(.84) saturate(1.4)',
  sky: 'contrast(1.25) brightness(1.12) saturate(1.3)', splash: 'contrast(1.25) brightness(1.12) saturate(1.3)', sea: 'contrast(1.25) brightness(1.14) saturate(1.3)',
};
// 剪辑表：[开始秒, 哪段录像, 从素材第几秒起, 速度, 竖版取景中心 x（占画面宽）, 放大, 取景中心 y]
const CUTS = [
  [0, 'fire', .2, 1, .36],
  [3.77, 'splash', .2, 1, .50],
  [8.64, 'sky', .5, 1, .5],
  [10.2, 'fire', 7.8, 1, .36],
  [16.86, 'drogue', 1.35, 1, .44],
  [21.59, 'main', .7, 1, .45],
  [23.99, 'main', 9.6, 1, .43],
  [25.35, 'main', 14.6, 2, .48],
  [28.14, 'main', 22.2, 1, .5],
  [31.08, 'split'],
  [33.86, 'splash', 5.66, 1, .51, 1.7, .9],
  [37.6, 'sea', .2, 1, .6, 1.2, .55],
];

scene({
  id: 'T-052', name: '不出镜旁白解说', dur: 39.8, still: 29.6,
  fonts: ["900 40px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "40px 'Bebas Neue'"],
  text: '、「」一三上下不东两个中为主么乐了二交人从以会伞位住体倍像先光免全公共关其内再写冲准几出切到刹刻前剩剪动占压去取变口句只可合同后和哪回圆坏型域复外多大头始子字它实容宽对导小尾屏差已幕年并应底度开引弹录径得心怎慢成扯把抛拉拍换排撑撞收放效数旁时是普景暗最月有朝机材条来样格案段每气水没海清溅满火热版球电画留白的盖直知科秒稳空窗竖第答米类素经给罩置脚舱船色落表西见解让讲识词话详语说读起跟踩车辑迎这进逐速部配里重铺键镜问间隔靠面音顶领题飞骑高（），：；？→0123456789',
  async init() {
    const A = await loadAssets(), V = {};
    await Promise.all(Object.keys(LOOK).map(async k => { V[k] = await loadVideo(k + '.mp4'); }));
    return { A, V };
  },
  async draw(ctx, t, s) {
    const u = SHORT / 1080, FH = LAND ? H : 1420 * u;           // 竖版录像铺到上面 1420，下面留给字幕
    ctx.fillStyle = '#05070B'; ctx.fillRect(0, 0, W, H);
    // 一段录像铺满 (x,y,w,h)，画面中心对准素材的 (cx, cy)
    const put = async (k, at, x, y, w, h, cx = .5, cy = .5, zoom = 1) => {
      const v = s.V[k]; await v.at(clamp(at, 0, v.dur - .05));
      const sw = v.w, sh = v.h, q = Math.max(w / sw, h / sh) * zoom, cw = w / q, ch = h / q;
      ctx.save(); ctx.filter = LOOK[k]; ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(v.el, clamp(cx * sw - cw / 2, 0, sw - cw), clamp(cy * sh - ch / 2, 0, sh - ch), cw, ch, x, y, w, h); ctx.restore();
    };
    let i = CUTS.length - 1; while (i && t < CUTS[i][0]) i--;
    const [t0, k, ss, sp, fx, zm = 1, zy = .5] = CUTS[i], lt = t - t0;
    if (k === 'split') {                                       // 三脚刹车并排：一脚一格
      const N = [['fire', 12.6, .38, .2, '隔热罩'], ['drogue', 6, .42, .4, '引导伞'], ['main', 25.4, .5, .5, '主伞']], g = 8 * u;
      for (let j = 0; j < 3; j++) {
        const p = eOutCubic(clamp((lt - j * .28) / .4)); if (!p) continue;
        const w = LAND ? (W - 2 * g) / 3 : W, h = LAND ? H : (FH - 2 * g) / 3, x = LAND ? j * (w + g) : 0, y = LAND ? 0 : j * (h + g);
        ctx.save(); ctx.beginPath(); ctx.rect(x, LAND ? y + h * (1 - p) : y, LAND ? w : w * p, h); ctx.clip();
        await put(N[j][0], N[j][1] + lt, x, y, w, h, N[j][2], N[j][3], 1.06);
        ctx.restore();
      }
    } else await put(k, ss + lt * sp, 0, 0, W, FH, LAND && zm === 1 ? .5 : fx, zy, (LAND ? zm : 1 + (zm - 1) * .5) * (1.02 + .01 * lt));

    // 压暗：给字让位，不盖住主体
    const shade = (y0, y1, a, b) => { const g = ctx.createLinearGradient(0, y0, 0, y1); g.addColorStop(0, `rgba(5,7,11,${a})`); g.addColorStop(1, `rgba(5,7,11,${b})`); ctx.fillStyle = g; ctx.fillRect(0, Math.min(y0, y1), W, Math.abs(y1 - y0)); };
    shade(0, 330 * u, .55, 0);
    if (LAND) shade(H - 380 * u, H, 0, i === 1 ? .5 : .82); else shade(FH - 260 * u, FH + 2, 0, 1);

    const txt = (str, x, y, size, col, o = {}) => {
      ctx.save(); ctx.font = `${o.w || 900} ${size}px ${o.f || "'Noto Sans SC'"}`; ctx.textAlign = o.align || 'left'; ctx.globalAlpha *= o.a ?? 1;
      ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = 16 * u; ctx.fillStyle = col; ctx.fillText(str, x, y); const w = ctx.measureText(str).width; ctx.restore(); return w;
    };
    const L = LAND ? 84 * u : 64 * u, top = LAND ? 96 * u : 130 * u;

    // 三格刹车刻度：讲到第几脚，第几格踩下去
    const step = t < 10.2 ? 0 : t < 16.86 ? 1 : t < 21.59 ? 2 : 3;
    if (t > 10.2 && t < 37.6) {
      const a = smooth(10.2, 10.5, t) * (1 - smooth(33.6, 33.86, t)), name = ['', '隔热罩', '引导伞', '主伞'][step], bw = (LAND ? 92 : 104) * u;
      ctx.save(); ctx.globalAlpha = a;
      for (let j = 0; j < 3; j++) { ctx.fillStyle = 'rgba(255,255,255,.3)'; ctx.fillRect(L + j * (bw + 12 * u), top - 44 * u, bw, 12 * u); const q = eOutCubic(clamp((t - [10.2, 16.86, 21.59][j]) / .45)); ctx.fillStyle = ACC; ctx.fillRect(L + j * (bw + 12 * u), top - 44 * u, bw * q, 12 * u); }
      ctx.restore();
      if (k !== 'split' && i < 10) txt(`第 ${step} 脚  ${name}`, L, top + 44 * u, (LAND ? 50 : 60) * u, '#fff', { a });
    }
    // 速度读数：同一个位置，只有数字变
    // 横版放在主体旁边的空处，竖版放在字幕下面的黑底上，都不压住伞
    const S = [[2.28, 3.77, '35', '倍音速', 84, 380], [6.0, 8.64, '27', '公里/时', 84, 520], [10.5, 16.86, '35', '倍音速', 84, 340], [19.3, 21.59, '526', '公里/时', 1270, 560], [28.6, 31.08, '35', '米直径', 1400, 560]];
    const c = S.find(([a, b]) => t >= a && t < b);
    if (c) {
      const p = eOutExpo(clamp((t - c[0]) / .35)), z = (LAND ? (c[0] < 9 ? 330 : 240) : 250) * u, uz = (LAND ? 66 : 70) * u;
      ctx.font = `400 ${z}px 'Bebas Neue'`; const nw = ctx.measureText(c[2]).width; ctx.font = `900 ${uz}px 'Noto Sans SC'`; const tw = nw + 22 * u + ctx.measureText(c[3]).width;
      const x = LAND ? c[4] * u : (W - tw) / 2, y = LAND ? c[5] * u : 1836 * u;
      ctx.save(); ctx.globalAlpha = p; ctx.translate(0, (1 - p) * 30 * u);
      txt(c[2], x, y, z, '#fff', { f: "'Bebas Neue'", w: 400 }); txt(c[3], x + nw + 22 * u, y - 6 * u, uz, '#fff'); ctx.restore();
    }
    // 抛问题：把字放到画面中间
    if (t >= 8.64 && t < 10.2) {
      const p = eOutExpo(clamp((t - 8.64) / .4)); ctx.fillStyle = 'rgba(5,7,11,.42)'; ctx.fillRect(0, 0, W, FH);
      const z = (LAND ? 190 : 210) * u * (1.06 - .06 * p);
      if (LAND) txt('它是怎么刹住的？', W / 2, H * .6, z, '#fff', { align: 'center', a: p });
      else { txt('它是怎么', L, 700 * u, z, '#fff', { a: p }); txt('刹住的？', L, 950 * u, z, ACC, { a: p }); }
    }
    // 答案
    if (t >= 33.17 && t < 33.86) { const p = eOutExpo(clamp((t - 33.17) / .25)); ctx.fillStyle = `rgba(5,7,11,${.45 * p})`; ctx.fillRect(0, 0, W, FH); txt('空气', W / 2, LAND ? H * .6 : FH * .58, (LAND ? 420 : 460) * u * (1.15 - .15 * p), '#fff', { align: 'center', a: p }); }
    // 收尾
    if (t >= 37.9) {
      const p = smooth(37.9, 38.5, t), z = (LAND ? 210 : 190) * u, uz = (LAND ? 60 : 50) * u, y = LAND ? 330 * u : 1660 * u;
      const seq = [['35', "'Bebas Neue'", 400, z, 14, 0], ['倍音速', "'Noto Sans SC'", 900, uz, LAND ? 40 : 26, 6], ['→', "'Noto Sans SC'", 900, uz * 1.3, LAND ? 40 : 26, 26], ['27', "'Bebas Neue'", 400, z, 14, 0], ['公里/时', "'Noto Sans SC'", 900, uz, 0, 6]];
      const ws = seq.map(q => { ctx.font = `${q[2]} ${q[3]}px ${q[1]}`; return ctx.measureText(q[0]).width + q[4] * u; });
      let x = LAND ? L : (W - ws.reduce((a, b) => a + b, 0)) / 2;
      seq.forEach((q, n) => { txt(q[0], x, y - q[5] * u, q[3], q[0] === '→' ? ACC : '#fff', { f: q[1], w: q[2], a: p }); x += ws[n]; });
      txt('录像：NASA（公共领域）· Artemis II，2026 年 4 月', LAND ? W - 84 * u : W / 2, LAND ? H - 60 * u : 1800 * u, (LAND ? 28 : 36) * u, 'rgba(255,255,255,.85)', { w: 700, align: LAND ? 'right' : 'center', a: p });
    }

    // 逐句字幕：和旁白同起同落，关键词换色；画面中间已经写了同样的话时不再重复
    const q = cueAt(s.A, t);
    if (q && !(t >= 8.64 && t < 10.2) && !(t >= 33.17 && t < 33.86)) {
      const z = (LAND ? 58 : 72) * u, KEY = ['35 倍音速', '27 公里', '隔热罩', '火光', '引导伞', '7000 米', '主伞', '撑圆', '35 米', '同一样东西', '海水'];
      ctx.font = `900 ${z}px 'Noto Sans SC'`;
      let rows = [q.text]; if (ctx.measureText(q.text).width > W - 2 * 60 * u) { const parts = q.text.split(/(?<=，)/); rows = ['']; for (const m of parts) { if (rows[rows.length - 1] && ctx.measureText(rows[rows.length - 1] + m).width > W - 120 * u) rows.push(m); else rows[rows.length - 1] += m; } }
      rows.forEach((r, n) => {
        const y = LAND ? H - 74 * u - (rows.length - 1 - n) * z * 1.35 : 1560 * u + (n - (rows.length - 1) / 2) * z * 1.38;
        const segs = r.replace(/，$/, '').split(new RegExp(`(${KEY.join('|')})`)).filter(Boolean); ctx.font = `900 ${z}px 'Noto Sans SC'`;
        let x = LAND && i === 1 ? L : W / 2 - segs.reduce((a, g) => a + ctx.measureText(g).width, 0) / 2;   // 横版第 2 镜飞船在正下方，字幕靠左让开
        for (const g of segs) x += txt(g, x, y, z, KEY.includes(g) ? ACC : '#fff');
      });
    }
    if (t > 39.3) { ctx.fillStyle = `rgba(5,7,11,${smooth(39.3, 39.75, t)})`; ctx.fillRect(0, 0, W, H); }
  }
});
