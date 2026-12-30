// T-040 长访谈多主题切片短视频：亮黄底上一条长胶片，剪刀按话题剪下三段，分别落进三台手机；三段各用一种字幕，最后三台同时播放
// 素材：NASA 访谈录像（公共领域）与原声；clips.json 记切点、双语逐字稿、逐词时间、人脸轨迹和音量曲线；配乐 CC0
scene({
  id: 'T-040',
  name: '长访谈多主题切片短视频',
  dur: 15,
  still: 6.9,
  fonts: ["900 60px 'Noto Sans SC'", "700 60px 'Noto Serif SC'", "900 60px 'Playfair Display'", "400 60px 'Ma Shan Zheng'"],
  text: '一次访谈，剪成三条短片5秒时隔数十年再次迎来全新载人飞船人类太空探索全新纪元的起点汇聚更广泛的群体共同为载人航天贡献力量在美国这边我们未来回望此刻正是能够才。123今日航天 ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz\'.,0123456789',

  async init() {
    await loadAssets();
    const s = { d: JSON.parse(await loadText('clips.json')), v: [], th: [], buf: mk(1280, 720) };
    for (let i = 0; i < 3; i++) s.v.push(await loadVideo('talk.mp4'));
    // 胶片上的画格：每 2 秒取一格
    for (let i = 0; i < 26; i++) { await s.v[0].at(Math.min(i * 2 + .4, 51.4)); const c = mk(480, 400), g = c.getContext('2d'); g.drawImage(s.v[0].el, 640 - 432, 0, 864, 720, 0, 0, 480, 400); s.th.push(c); }
    return s;
  },

  async draw(ctx, t, s) {
    const YEL = '#FFC91F', INK = '#17130C', RED = '#E8372C', WHT = '#FFFDF5';
    const SANS = "'Noto Sans SC'", SER = "'Noto Serif SC'", PF = "'Playfair Display'", HAND = "'Ma Shan Zheng'";
    const CL = s.d.clips, face = q => { const f = s.d.face, i = clamp(q / f.hop, 0, f.x.length - 1.01), k = i | 0; let a = 0, n = 0; for (let j = -6; j <= 6; j++) { const m = clamp(k + j, 0, f.x.length - 1); a += f.x[m]; n++; } return a / n; };
    // 三段的节拍：剪刀进场 → 落进手机 → 手机主讲
    const CUT = [.75, 4.72, 10.02], K = t < CUT[1] ? 0 : t < CUT[2] ? 1 : 2, FIN = 13.25;
    const u0 = t - CUT[K];                                                                // 距这一次剪切开始
    const SN1 = .22, SN2 = .55, FALL = .62, LAND_T = 1.12;                                // 两下剪刀、下落、装进手机
    const src = i => i === K && t < CL[i].out_t1 ? CL[i].src_t0 + clamp(t - CL[i].out_t0, 0, CL[i].out_t1 - CL[i].out_t0) : CL[i].src_t0 + ((t - FIN + 40 + i) % (CL[i].src_t1 - CL[i].src_t0 - .1));
    const fin = eInOutCubic(inv(FIN, FIN + .75, t));
    // 需要哪几路画面就只解哪几路
    const need = [0, 1, 2].filter(i => i === K || fin > 0 || (i === K - 1 && u0 < .6));
    for (const i of need) await s.v[i].at(i === K - 1 && fin === 0 ? CL[i].src_t1 - .05 : src(i));

    // ---------- 底 ----------
    ctx.fillStyle = YEL; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.fillStyle = '#FFD84F'; ctx.beginPath(); if (LAND) { ctx.moveTo(W * .56, 0); ctx.lineTo(W, 0); ctx.lineTo(W, H); ctx.lineTo(W * .4, H); } else { ctx.moveTo(0, H * .5); ctx.lineTo(W, H * .36); ctx.lineTo(W, H); ctx.lineTo(0, H); } ctx.fill(); ctx.restore();

    // ---------- 胶片：横坐标就是访谈的秒数 ----------
    const big = LAND ? 520 : 560, small = LAND ? 128 : 150;
    // 剪的时候胶片放大到中间，讲的时候缩到顶上
    const zoom = K === 0 ? 1 - eInOutCubic(inv(CUT[0] + .62, CUT[0] + 1.25, t)) : inv(-.12, .18, u0) * (1 - eInOutCubic(inv(.66, 1.2, u0)));
    const zz = K === 0 ? zoom : eInOutCubic(zoom);
    const midH = K === 0 ? big : (LAND ? 380 : 420);
    const fh = lerp(small, midH, zz), px = fh * 1.2 / 2;                 // px：每秒多少像素
    const cyS = LAND ? 112 : 142, cyB = LAND ? 450 : 800, fy = lerp(cyS, cyB, zz);
    // 画面中央对着访谈的第几秒
    const mid = c => (c.src_t0 + c.src_t1) / 2;
    const wide = W * .5;
    // 段落比画面宽时，镜头跟着剪刀从起点移到终点
    const span = (c, i) => { const half = (c.src_t1 - c.src_t0) / 2, room = W * .31 / (midH * .6), d = Math.max(0, half - room); return mid(c) + lerp(-d, d, eInOutCubic(inv(SN1 + .04, SN2 - .08, t - CUT[i]))); };
    const tc = K === 0 ? lerp(lerp(.7, LAND ? 2.9 : 4.0, eInOutCubic(inv(.1, .85, t))), LAND ? 14 : 8, eInOutCubic(inv(1.5, 2.4, t))) : K === 1 ? lerp(lerp(LAND ? 14 : 8, span(CL[1], 1), eInOutCubic(inv(4.3, 4.85, t))), LAND ? 22 : 18, eInOutCubic(inv(6.0, 7.2, t))) : lerp(lerp(LAND ? 22 : 18, span(CL[2], 2), eInOutCubic(inv(9.2, 10.1, t))), LAND ? 25 : 25, eInOutCubic(inv(11.3, 12.4, t)));
    const X = q => wide + (q - tc) * px;
    // 一段胶片：[a, b] 秒
    const band = (g, a, b, live) => {
      const x0 = X(a), x1 = X(b), hh = fh * 1.5, top = -hh / 2; if (x1 < -900 || x0 > W + 900) return;
      g.save(); g.beginPath(); g.rect(x0, top, x1 - x0, hh); g.fillStyle = '#14110D'; g.fill(); g.clip();
      const cw = 2 * px, pad = fh * .03;
      for (let i = Math.max(0, Math.floor(a / 2)); i <= Math.min(25, Math.floor((b - .001) / 2)); i++) {
        const x = i * 2; if (X(x) > W + 900 || X(x + 2) < -900) continue; const cx = X(x) + pad, w = cw - pad * 2;
        g.save(); g.beginPath(); g.roundRect(cx, -fh / 2 - fh * .02, w, fh * .86, fh * .03); g.clip(); g.drawImage(s.th[i], cx, -fh / 2 - fh * .02 - (w / 1.2 - fh * .86) * .2, w, w / 1.2); g.restore();
      }
      // 片头片尾的引带：倒数格
      for (const i of [-3, -2, -1, 26, 27, 28, 29]) { const x = X(i * 2) + pad, w = cw - pad * 2, h = fh * .86, y0 = -fh * .52, my = y0 + h / 2; if (i * 2 + 2 <= a || i * 2 >= b || x > W + 100 || x + w < -100) continue; g.fillStyle = '#3A342A'; g.beginPath(); g.roundRect(x, y0, w, h, fh * .03); g.fill(); g.strokeStyle = 'rgba(255,253,245,.55)'; g.lineWidth = fh * .008; for (const q of [.3, .36]) { g.beginPath(); g.arc(x + w / 2, my, h * q, 0, TAU); g.stroke(); } g.beginPath(); g.moveTo(x, my); g.lineTo(x + w, my); g.moveTo(x + w / 2, y0); g.lineTo(x + w / 2, y0 + h); g.stroke(); if (i < 0) { g.fillStyle = WHT; g.font = `900 ${h * .42}px ${SANS}`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(String(-i), x + w / 2, my + h * .02); } }
      // 正在说的这一格放活的画面
      if (live) { const i = Math.floor(clamp(live.q, a, b - .01) / 2), cx = X(i * 2) + pad, w = cw - pad * 2; g.save(); g.beginPath(); g.roundRect(cx, -fh / 2 - fh * .02, w, fh * .86, fh * .03); g.clip(); g.drawImage(live.el, 640 - 432, 0, 864, 720, cx, -fh / 2 - fh * .02 - (w / 1.2 - fh * .86) * .2, w, w / 1.2); g.restore(); g.strokeStyle = RED; g.lineWidth = fh * .022; g.beginPath(); g.roundRect(cx, -fh / 2 - fh * .02, w, fh * .86, fh * .03); g.stroke(); }
      // 音量曲线印在片边
      const v = s.d.peaks.v, h = s.d.peaks.hop, wy = fh * .465; g.fillStyle = YEL;
      const st = px * h < 3 ? 3 : 1; for (let i = Math.floor(a / h); i < b / h; i += st) { const x = X(i * h); if (x < -40 || x > W + 40) continue; const a_ = v[Math.min(i, v.length - 1)] || 0, bh = Math.max(fh * .008, a_ * fh * .1); g.fillRect(x, wy - bh, Math.max(1.5, px * h * st * .6), bh * 2); }
      // 齿孔
      const hp = fh * .19, hw = fh * .1, hhh = fh * .085; g.fillStyle = YEL; for (let x = X(Math.floor(a / 2) * 2) + hp * .3; x < x1; x += hp) { if (x > W + 60) break; if (x < -60) continue; for (const y of [top + fh * .06, -top - fh * .06 - hhh]) { g.beginPath(); g.roundRect(x, y, hw, hhh, hhh * .28); g.fill(); } }
      g.restore();
    };
    // 已经剪走的段落不再出现
    const cutDone = i => i < K || (i === K && u0 > SN2);
    const strip = g => {
      g.save(); g.translate(0, fy); g.translate(W / 2, 0); g.rotate(lerp(-.012, -.03, zz)); g.translate(-W / 2, 0);
      g.shadowColor = 'rgba(70,45,0,.35)'; g.shadowBlur = 26; g.shadowOffsetY = 14;
      let a = -6; const segs = []; for (let i = 0; i < 3; i++) if (cutDone(i)) { segs.push([a, CL[i].src_t0]); a = CL[i].src_t1; } segs.push([a, 60]);
      const lv = !cutDone(K) ? { q: src(K), el: s.v[K].el } : null;
      for (const [p, q] of segs) if (q - p > .3) band(g, p, q, lv && lv.q >= p && lv.q < q ? lv : null);
      g.restore();
    };

    // ---------- 手机 ----------
    const RAT = .5, phone = (g, i, cx, cy, h, rot, o = {}) => {
      const w = h * RAT, b = h * .016, R = h * .062, sw = w - b * 2, sh = h - b * 2; g.save(); g.translate(cx, cy); g.rotate(rot);
      g.save(); g.shadowColor = 'rgba(80,48,0,.5)'; g.shadowBlur = h * .06; g.shadowOffsetY = h * .035; g.fillStyle = '#0E0C0A'; g.beginPath(); g.roundRect(-w / 2, -h / 2, w, h, R); g.fill(); g.restore();
      g.fillStyle = '#2B2723'; g.fillRect(w / 2 - 1, -h * .22, h * .007, h * .11); g.fillRect(-w / 2 - h * .006, -h * .26, h * .007, h * .06);
      g.strokeStyle = '#4A443C'; g.lineWidth = h * .003; g.beginPath(); g.roundRect(-w / 2 + 2, -h / 2 + 2, w - 4, h - 4, R); g.stroke();
      g.save(); g.beginPath(); g.roundRect(-sw / 2, -sh / 2, sw, sh, R - b); g.clip();
      const q = o.q, zc = 1.0, cw = 720 * sw / sh / zc, fx = clamp(face(q) * 1280 - cw / 2, 0, 1280 - cw);
      g.imageSmoothingQuality = 'high'; g.drawImage(s.v[i].el, fx, 0, cw, 720 / zc, -sw / 2, -sh / 2, sw, sh);
      caps[i](g, sw, sh, o.tt, i);
      // 播放进度
      const pr = clamp((q - CL[i].src_t0) / (CL[i].src_t1 - CL[i].src_t0)); g.fillStyle = 'rgba(255,255,255,.35)'; g.fillRect(-sw / 2 + sw * .08, sh / 2 - sh * .032, sw * .84, sh * .006); g.fillStyle = COL[i]; g.fillRect(-sw / 2 + sw * .08, sh / 2 - sh * .032, sw * .84 * pr, sh * .006);
      g.fillStyle = '#0E0C0A'; g.beginPath(); g.roundRect(-sw * .13, -sh / 2 + sh * .014, sw * .26, sh * .024, sh * .012); g.fill();
      g.restore(); g.restore();
    };
    const COL = [YEL, RED, '#58D0A4'];
    // 三种字幕。tt 是这一段在成片里的时间
    const wrapW = (g, ws, mw) => { const L = [[]]; let w = 0; for (const a of ws) { const m = g.measureText(a[0] + ' ').width; if (w + m > mw && L[L.length - 1].length) { L.push([]); w = 0; } L[L.length - 1].push([a[0], a[1], w, m]); w += m; } return L; };
    const caps = [
      // 一：逐词点亮的粗体
      (g, sw, sh, tt, i) => {
        const ws = CL[i].words, pg = [[0, 4], [4, 8], [8, 15]], p = pg.findLast(p => tt >= ws[p[0]][1] - .02) || pg[0], f = sw * .125; g.font = `900 ${f}px ${SANS}`; g.textBaseline = 'alphabetic';
        const L = wrapW(g, ws.slice(...p), sw * .86), y0 = sh * .2;
        L.forEach((l, r) => { const lw = l[l.length - 1][2] + g.measureText(l[l.length - 1][0]).width, x0 = -lw / 2, y = y0 + r * f * 1.26;
          l.forEach(([w, a, x], j) => { const nx = ws[ws.findIndex(q => q[1] === a) + 1], on = tt >= a && (!nx || tt < nx[1]), mw = g.measureText(w).width, k = on ? 1 : 0; if (on) { g.fillStyle = YEL; g.beginPath(); g.roundRect(x0 + x - f * .12, y - f * .92, mw + f * .24, f * 1.18, f * .16); g.fill(); g.fillStyle = INK; } else { g.lineJoin = 'round'; g.strokeStyle = INK; g.lineWidth = f * .2; g.strokeText(w, x0 + x, y); g.fillStyle = '#fff'; } g.textAlign = 'left'; g.fillText(w, x0 + x, y); }); });
      },
      // 二：报纸标题条
      (g, sw, sh, tt, i) => {
        const ws = CL[i].words, pg = [[0, 9], [9, 19]], pi = tt >= ws[9][1] - .02 ? 1 : 0, p = pg[pi], a0 = pi ? ws[9][1] : CL[i].out_t0, q = eOutCubic(inv(a0 - .02, a0 + .28, tt)), f = sw * .108; g.font = `900 ${f}px ${PF}`; g.textBaseline = 'alphabetic'; g.textAlign = 'left';
        const L = wrapW(g, ws.slice(...p), sw * .82), bh = f * (L.length * 1.16 + 1.5), top = sh * .4 - bh;
        g.save(); g.translate(0, (1 - q) * sh * .02); g.fillStyle = '#FBF6EA'; g.fillRect(-sw / 2, top, sw, bh); g.fillStyle = RED; g.fillRect(-sw / 2, top - f * .16, sw, f * .16); g.fillStyle = INK; g.fillRect(-sw / 2 + sw * .08, top + bh - f * .36, sw * .84, 2);
        g.beginPath(); g.rect(-sw / 2, top, sw * q, bh); g.clip(); L.forEach((l, r) => l.forEach(([w, , x]) => g.fillText(w, -sw * .42 + x, top + f * 1.22 + r * f * 1.16))); g.restore();
      },
      // 三：手写贴纸，一张压一张
      (g, sw, sh, tt, i) => {
        const ws = CL[i].words, pg = [[0, 6], [6, 10], [10, 13], [13, 16]], f = sw * .118; g.font = `400 ${f}px ${HAND}`; g.textBaseline = 'alphabetic'; g.textAlign = 'center';
        const T = ['Being able to pull in', 'a wider group of people', 'who can contribute', 'towards human spaceflight.'], ST = [ws[0][1], ws[5][1], ws[10][1], ws[13][1]], C = ['#FFF6C9', '#58D0A4', '#FFB3C6', '#FFFDF5'], RT = [-.06, .045, -.035, .05];
        T.forEach((x, k) => { const p = inv(ST[k] - .03, ST[k] + .2, tt); if (p <= 0) return; const z = 1 + (1 - eOutCubic(p)) * .5; const fs = Math.min(f, f * sw * .8 / g.measureText(x).width); g.save(); g.translate((k % 2 ? 1 : -1) * sw * .02, sh * (.115 + k * .083)); g.rotate(RT[k]); g.scale(z, z); g.globalAlpha = p; g.font = `400 ${fs}px ${HAND}`; const w = g.measureText(x).width + f * .7; g.shadowColor = 'rgba(0,0,0,.4)'; g.shadowBlur = f * .25; g.shadowOffsetY = f * .08; g.fillStyle = C[k]; g.fillRect(-w / 2, -f * .78, w, f * 1.3); g.shadowColor = 'transparent'; g.fillStyle = INK; g.fillText(x, 0, f * .2); g.restore(); g.font = `400 ${f}px ${HAND}`; });
      },
    ];

    // ---------- 剪刀 ----------
    const scissors = (g, x, y, k, op) => { g.save(); g.translate(x, y); g.scale(k, k); g.shadowColor = 'rgba(60,35,0,.4)'; g.shadowBlur = 24; g.shadowOffsetY = 14; for (const q of [-1, 1]) { g.save(); g.rotate(q * op); g.fillStyle = q > 0 ? '#E9EDF0' : '#C3CBD1'; g.beginPath(); g.moveTo(q * -17, 12); g.quadraticCurveTo(q * -20, 120, q * 2, 250); g.quadraticCurveTo(q * 17, 130, q * 13, 6); g.closePath(); g.fill(); g.strokeStyle = RED; g.lineWidth = 25; g.beginPath(); g.moveTo(0, 0); g.lineTo(q * 24, -72); g.stroke(); g.beginPath(); g.ellipse(q * 48, -128, 38, 58, q * .3, 0, TAU); g.stroke(); g.restore(); } g.fillStyle = '#6B7278'; g.beginPath(); g.arc(0, 4, 10, 0, TAU); g.fill(); g.restore(); };

    // ---------- 每台手机的主讲位 ----------
    const PH = LAND ? 830 : 1010, main = i => LAND ? [[560, 645], [1360, 645], [560, 645]][i] : [W / 2, 800], tilt = [-.035, .03, -.03];
    // 中文大字，跟着各自的字幕风格走
    const ZH = [[['我们隔了数十年', '才再次迎来', '全新载人飞船'], 0], [['未来回望此刻，', '这正是人类太空探索', '全新纪元的起点'], 1], [['汇聚更广泛的群体，', '共同为载人航天', '贡献力量'], 2]];
    const zh = (g, i, a, tt) => {
      if (a <= 0) return; const L = ZH[i][0], th = [[.5, 1.45, 2.7], [5.8, 6.8, 8.0], [11.1, 11.8, 12.4]][i], f0 = LAND ? [116, 100, 106][i] : [104, 104, 112][i], lh = f0 * (i === 2 ? 1.12 : 1.3);
      const x = LAND ? (i === 1 ? 150 : 930) : W / 2, y = LAND ? 560 : 1500;
      L.forEach((w, k) => { const p = i === 0 ? eOutCubic(inv(Math.max(th[k], 1.55 + k * .12), Math.max(th[k], 1.55 + k * .12) + .3, tt)) : eOutCubic(inv(th[k], th[k] + .3, tt)); if (p <= 0) return; const key = k === 2; g.save(); g.globalAlpha = a * p; g.font = `${i === 0 ? 900 : i === 1 ? 700 : 400} ${f0}px ${[SANS, SER, HAND][i]}`; g.textAlign = LAND ? 'left' : 'center'; g.textBaseline = 'alphabetic'; const yy = y + k * lh + (1 - p) * 26, m = g.measureText(w).width, x0 = LAND ? x : x - m / 2;
        if (key && i === 0) { g.fillStyle = INK; g.fillRect(x0 - 18, yy - f0 * .94, (m + 36) * p, f0 * 1.2); g.fillStyle = YEL; } else if (key && i === 1) { g.fillStyle = RED; g.fillRect(x0, yy + f0 * .18, m * p, 10); g.fillStyle = INK; } else if (key && i === 2) { g.strokeStyle = '#0B8E63'; g.lineWidth = 12; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0, yy + f0 * .2); g.quadraticCurveTo(x0 + m * .5 * p, yy + f0 * .06, x0 + m * p, yy + f0 * .2); g.stroke(); g.fillStyle = INK; } else g.fillStyle = INK; g.fillText(w, x, yy); g.restore(); });
    };

    // ============ 合成 ============
    const inPhone = u0 > FALL, rise = eOutBack(inv(FALL - .02, LAND_T, u0), 1.05);
    // 开场标题
    const ta = 1 - inv(1.25, 1.5, t); if (ta > 0) { ctx.save(); ctx.globalAlpha = ta; ctx.fillStyle = INK; ctx.textBaseline = 'alphabetic'; ctx.textAlign = 'center'; if (LAND) { ctx.font = `900 118px ${SANS}`; ctx.fillText('一次访谈，剪成三条短片', W / 2, 1010 - (1 - eOutCubic(inv(-.3, .2, t))) * 20); } else { ctx.font = `900 170px ${SANS}`; ctx.fillText('一次访谈', W / 2, 1420); ctx.fillText('剪成三条短片', W / 2, 1630); } ctx.restore(); }
    // 收尾的标题
    if (fin > 0 && LAND) { ctx.save(); ctx.globalAlpha = inv(.35, 1, fin); ctx.fillStyle = INK; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic'; ctx.font = `900 142px ${SANS}`; ctx.fillText('一次访谈', 84, 640); ctx.fillText('三条短片', 84, 822); ctx.restore(); }
    if (fin > 0 && !LAND) { ctx.save(); ctx.globalAlpha = inv(.35, 1, fin); ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.font = `900 112px ${SANS}`; ctx.fillText('一次访谈，三条短片', W / 2, 1760); ctx.restore(); }
    if (fin < 1) for (let i = 0; i < 3; i++) if (i === K || i === K - 1) zh(ctx, i, i === K ? (1 - inv(13.12, 13.27, t)) : 1 - inv(-.12, .12, u0), t);

    // 上一台手机让位
    if (K > 0 && u0 < .6 && fin === 0) { const e = eInCubic(inv(-.02, .5, u0)), [x, y] = main(K - 1), dir = LAND ? (K === 1 ? -1 : 1) : -1; phone(ctx, K - 1, x + dir * e * W * .9, y + e * 60, PH, tilt[K - 1] + dir * e * .3, { q: CL[K - 1].src_t1 - .05, tt: CL[K - 1].out_t1 - .05 }); }
    // 胶片压在手机上方；收尾时留在顶上
    strip(ctx);

    // 剪下来的一段掉进手机
    const [mx, my] = main(K);
    if (u0 > SN2 && u0 < LAND_T) {
      const e = inv(SN2, LAND_T, u0), d = eInCubic(e); ctx.save();
      ctx.globalAlpha = 1 - inv(.72, .95, e); const p0 = midH * .6, d0 = Math.max(0, (CL[K].src_t1 - CL[K].src_t0) / 2 - W * .31 / p0), t0 = K === 0 ? (LAND ? 2.9 : 4.0) : mid(CL[K]) + d0; ctx.translate(lerp(W / 2 + (mid(CL[K]) - t0) * p0, mx, d), lerp(cyB, my, d)); ctx.rotate(-.03 + Math.sin(e * 3) * .16 * (K % 2 ? -1 : 1)); const k = lerp(1, .42, d); ctx.scale(k, k); ctx.translate(-W / 2, 0);
      // 落下的一段保持剪开时的大小
      ctx.shadowColor = 'rgba(70,45,0,.4)'; ctx.shadowBlur = 30; ctx.shadowOffsetY = 24; piece(ctx, CL[K]); ctx.restore();
    }
    function piece(g, c) { const h0 = midH, p0 = h0 * .6, f = s.th, hh = h0 * 1.5, a = c.src_t0, b = c.src_t1, m = (a + b) / 2, XX = q => W / 2 + (q - m) * p0; g.fillStyle = '#14110D'; g.fillRect(XX(a), -hh / 2, (b - a) * p0, hh); g.save(); g.shadowColor = 'transparent'; g.beginPath(); g.rect(XX(a), -hh / 2, (b - a) * p0, hh); g.clip(); const pad = h0 * .03; for (let i = Math.floor(a / 2); i <= Math.floor((b - .001) / 2); i++) { const x = XX(i * 2) + pad, w = 2 * p0 - pad * 2; g.save(); g.beginPath(); g.roundRect(x, -h0 * .52, w, h0 * .86, h0 * .03); g.clip(); g.drawImage(f[i], x, -h0 * .52 - (w / 1.2 - h0 * .86) * .2, w, w / 1.2); g.restore(); } g.fillStyle = COL[K]; const v = s.d.peaks.v; for (let i = Math.floor(a * 10); i < b * 10; i++) { const bh = Math.max(3, (v[i] || 0) * h0 * .1); g.fillRect(XX(i / 10), h0 * .465 - bh, p0 * .06, bh * 2); } g.fillStyle = YEL; for (let x = XX(a) + 14; x < XX(b); x += h0 * .19) for (const y of [-hh / 2 + h0 * .06, hh / 2 - h0 * .145]) { g.beginPath(); g.roundRect(x, y, h0 * .1, h0 * .085, h0 * .024); g.fill(); } g.restore(); }

    // 手机
    const fp = i => LAND ? [[900, 640, 740, -.04], [1280, 640, 740, .015], [1660, 640, 740, .045]][i] : [[212, 740, 800, -.05], [868, 740, 800, .05], [540, 960, 1010, 0]][i];
    
    if (fin > 0) for (const i of [0, 1, 2].filter(i => i !== K)) { const [x, y, h, r] = fp(i), e = eOutBack(inv(FIN + .05 + i * .12, FIN + .7 + i * .12, t), 1.0); phone(ctx, i, x, lerp(H + h, y, e), h, r, { q: src(i), tt: CL[i].out_t0 + src(i) - CL[i].src_t0 }); }
    if (inPhone) { const [x, y, h, r] = fp(K), e = clamp(rise, 0, 1.2), yy = lerp(H + PH * .55, my, e), sway = Math.sin(t * 1.3) * .006; phone(ctx, K, lerp(mx, x, fin), lerp(yy, y, fin), lerp(PH, h, fin) * (1 + .02 * smooth(CUT[K] + 1, CUT[K] + 4.5, t) * (1 - fin)), lerp(tilt[K] + sway, r, fin), { q: src(K), tt: t }); }

    // 剪刀在最上面
    if (u0 > -.25 && u0 < .85) {
      const a = X(CL[K].src_t0), b = X(CL[K].src_t1), ang = -.03, first = K === 0; // 第一段从片头开始，只剪一刀
      const e1 = eOutCubic(inv(-.25, .12, u0)), mv = eInOutCubic(inv(SN1 + .06, SN2 - .08, u0)), out = eInCubic(inv(.6, .85, u0));
      const lim = x => clamp(x, 40, W - 40), x = first ? lim(X(CL[0].src_t1)) : lerp(lim(a), lim(b), mv), top = cyB - midH * .75;
      const op = first ? .06 + .42 * (1 - inv(SN2 - .16, SN2, u0)) : .06 + .42 * (u0 < SN1 + .06 ? 1 - inv(SN1 - .12, SN1, u0) : u0 < SN2 - .1 ? inv(SN1 + .06, SN2 - .14, u0) : 1 - inv(SN2 - .1, SN2, u0));
      scissors(ctx, x, lerp(-420, top - 20, e1) + (first ? 60 * inv(SN2 - .16, SN2, u0) : 0) - out * 900, LAND ? 1.5 : 1.7, op);
    }
  },
});
