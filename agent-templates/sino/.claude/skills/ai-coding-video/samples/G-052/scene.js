// G-052 插画新闻快讯：三张 AI 生成的扁平插画由代码分屏排版、慢推，在图上画信号波纹、数据包和示意图，标题、数字卡、字幕按旁白逐句时间出现，片尾写出处
// 素材：生图 ×3、语音合成 ×1；配乐、音效取自音乐库（CC0）。分镜切点和每个动作的时刻都从旁白的逐句时间里取（cueTime）
(() => {
  const NAVY = '#0a1428', INK = '#f4f1ea', AMBER = '#f3b45a', TEAL = '#7fd3e6', RED = '#ee6a55', GREEN = '#8fdc9a', MUTED = 'rgba(244,241,234,.72)';
  const SANS = "'Noto Sans SC'", MONO = "'JetBrains Mono'";
  const DUR = 28.7, FADE = .4;
  const F = (w, px, fam = SANS) => `${w} ${px}px ${fam}`;

  // ---------- 小工具 ----------
  function txt(c, s, x, y, px, col, w = 700, align = 'left', fam = SANS) {
    c.font = F(w, px, fam); c.fillStyle = col; c.textAlign = align; c.textBaseline = 'middle'; c.fillText(s, x, y);
    return c.measureText(s).width;
  }
  function card(c, x, y, w, h, u, a = 1) {
    c.save(); c.globalAlpha *= a;
    c.shadowColor = 'rgba(0,0,0,.35)'; c.shadowBlur = 24 * u; c.shadowOffsetY = 8 * u;
    rr(c, x, y, w, h, 18 * u); c.fillStyle = 'rgba(9,18,36,.82)'; c.fill();
    c.shadowColor = 'transparent';
    c.lineWidth = 1.5 * u; c.strokeStyle = 'rgba(243,180,90,.35)'; c.stroke();
    c.restore();
  }
  function pill(c, s, x, y, px, bg, fg, u, align = 'left') {
    c.font = F(700, px); const w = c.measureText(s).width + px * 1.1, h = px * 1.6;
    const x0 = align === 'left' ? x : align === 'right' ? x - w : x - w / 2;
    rr(c, x0, y - h / 2, w, h, h / 2); c.fillStyle = bg; c.fill();
    c.fillStyle = fg; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(s, x0 + w / 2, y + px * .04);
    return w;
  }
  function check(c, x, y, r, col, p, u) {   // 画一个对勾，p 0–1 画出的进度
    const pts = [[x - r, y], [x - r * .3, y + r * .7], [x + r, y - r * .8]];
    c.save(); c.strokeStyle = col; c.lineWidth = 6 * u; c.lineCap = 'round'; c.lineJoin = 'round';
    drawPartial(c, pts, p); c.restore();
  }
  // 英文按词折行，中文按字折行
  function wrapMixed(c, s, maxW) {
    if (!/ /.test(s)) return wrapCJK(c, s, maxW);
    const out = []; let cur = '';
    for (const w of s.split(' ')) {
      const nx = cur ? cur + ' ' + w : w;
      if (c.measureText(nx).width > maxW && cur) { out.push(cur); cur = w; } else cur = nx;
    }
    if (cur) out.push(cur);
    return out;
  }

  // ---------- 版式：横屏左文右图，竖屏上文、中图、下卡片 ----------
  function layout() {
    const u = SHORT / 1080;
    if (LAND) return {
      u, P: { x: W - 1234 * u, y: 0, w: 1234 * u, h: H },
      tx: 96 * u, badgeY: 92 * u, titleY: 236 * u, tSize: 72 * u, tLH: 94 * u,
      info: { x: 96 * u, y: 500 * u, w: 560 * u }, subY: H - 40 * u, subW: 1560 * u, subSize: 46 * u,
    };
    return {
      u, P: { x: 0, y: 440 * u, w: W, h: 945 * u },
      tx: 64 * u, badgeY: 196 * u, titleY: 282 * u, tSize: 68 * u, tLH: 86 * u,
      info: { x: 64 * u, y: 1400 * u, w: W - 128 * u }, subY: 1758 * u, subW: W - 120 * u, subSize: 46 * u,
    };
  }

  // 图片画进分屏：铺满 + 慢推；over(g, map, k) 在图上叠代码画的东西；边缘羽化融进背景
  function panel(ctx, s, im, o) {
    const L = s.L, P = L.P, g = s.pg, iw = im.width, ih = im.height;
    g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-over'; g.globalAlpha = 1;
    g.clearRect(0, 0, P.w, P.h);
    const k = Math.max(P.w / iw, P.h / ih) * o.zoom, sw = P.w / k, sh = P.h / k;
    const sx = clamp(iw * o.fx - sw / 2, 0, iw - sw), sy = clamp(ih * o.fy - sh / 2, 0, ih - sh);
    g.drawImage(im, sx, sy, sw, sh, 0, 0, P.w, P.h);
    const map = (nx, ny) => [(nx * iw - sx) * k, (ny * ih - sy) * k];
    if (o.over) { g.save(); o.over(g, map, k * iw / 1024); g.restore(); }
    g.globalCompositeOperation = 'destination-in';
    const fe = 230 * L.u;
    const gr = LAND ? g.createLinearGradient(0, 0, fe, 0) : g.createLinearGradient(0, 0, 0, P.h);
    if (LAND) { gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(1, 'rgba(0,0,0,1)'); }
    else { const e = 150 * L.u / P.h; gr.addColorStop(0, 'rgba(0,0,0,0)'); gr.addColorStop(e, 'rgba(0,0,0,1)'); gr.addColorStop(1 - e, 'rgba(0,0,0,1)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); }
    g.fillStyle = gr; g.fillRect(0, 0, P.w, P.h);
    g.globalCompositeOperation = 'source-over';
    ctx.drawImage(s.pc, P.x, P.y);
  }
  function backdrop(ctx, s, key, lt) {
    const b = s.bg[key], z = 1.04 + lt * .004;
    ctx.fillStyle = NAVY; ctx.fillRect(0, 0, W, H);
    ctx.drawImage(b, (W - W * z) / 2, (H - H * z) / 2, W * z, H * z);
  }
  // 每个分镜的大标题：逐行上浮显出，左边一道琥珀色竖条
  function title(ctx, s, lines, lt) {
    const L = s.L, u = L.u;
    const bar = eOutCubic(inv(.05, .45, lt));
    ctx.fillStyle = AMBER; ctx.fillRect(L.tx, L.titleY - L.tSize * .55, 7 * u, (L.tLH * (lines.length - 1) + L.tSize * 1.1) * bar);
    lines.forEach((ln, i) => {
      const p = eOutCubic(inv(.1 + i * .12, .6 + i * .12, lt));
      ctx.save(); ctx.globalAlpha = p;
      ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 12 * u;
      txt(ctx, ln, L.tx + 30 * u, L.titleY + i * L.tLH + (1 - p) * 26 * u, L.tSize, i === lines.length - 1 && lines.hi ? AMBER : INK, 900);
      ctx.restore();
    });
  }
  const T2 = (a, b) => Object.assign([a, b], { hi: true });

  // 信号波纹：从 (x, y) 朝 ang 方向一圈圈扩开
  function ripples(g, x, y, ang, lt, sc, col, n = 4, spread = .55, period = 1.1, reach = 520) {
    g.save(); g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const ph = ((lt / period) + i / n) % 1, r = (40 + ph * reach) * sc;
      g.globalAlpha = Math.sin(ph * Math.PI) * .8;
      g.strokeStyle = col; g.lineWidth = (5 - ph * 3) * sc;
      g.beginPath(); g.arc(x, y, r, ang - spread, ang + spread); g.stroke();
    }
    g.restore();
  }

  // 代码画的探测器小图标（示意图用）
  function probeIcon(c, x, y, sz, u) {
    c.save(); c.translate(x, y); c.rotate(-.35);
    c.strokeStyle = '#c9b27a'; c.lineWidth = 4 * u; c.beginPath(); c.moveTo(0, 0); c.lineTo(sz * 1.1, -sz * .55); c.stroke();
    c.strokeStyle = '#8d97a8'; c.lineWidth = 6 * u; c.beginPath(); c.moveTo(0, 0); c.lineTo(-sz * .2, sz * .55); c.stroke();
    c.fillStyle = '#b48a46'; c.fillRect(-sz * .3, sz * .5, sz * .22, sz * .14);
    c.fillStyle = '#9aa3b5'; c.fillRect(-sz * .18, -sz * .16, sz * .36, sz * .32);
    c.fillStyle = '#f4f1ea'; c.beginPath(); c.ellipse(-sz * .28, 0, sz * .16, sz * .5, 0, 0, TAU); c.fill();
    c.strokeStyle = AMBER; c.lineWidth = 3 * u; c.stroke();
    c.restore();
  }
  function earth(c, x, y, r, u, lt) {
    c.save();
    const halo = c.createRadialGradient(x, y, r * .9, x, y, r * 1.6);
    halo.addColorStop(0, 'rgba(127,211,230,.35)'); halo.addColorStop(1, 'rgba(127,211,230,0)');
    c.fillStyle = halo; c.beginPath(); c.arc(x, y, r * 1.6, 0, TAU); c.fill();
    const g = c.createRadialGradient(x - r * .35, y - r * .35, r * .1, x, y, r);
    g.addColorStop(0, '#5fa3e8'); g.addColorStop(.7, '#1f5aa8'); g.addColorStop(1, '#0e2c5e');
    c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill();
    c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip();
    c.fillStyle = 'rgba(120,180,110,.75)';
    for (let i = 0; i < 6; i++) {
      const a = i * 1.7 + lt * .15, cx = x + Math.cos(a) * r * .55, cy = y + Math.sin(i * 2.3) * r * .45;
      c.beginPath(); c.ellipse(cx, cy, r * (.18 + .1 * hash1(i)), r * (.1 + .08 * hash1(i + 9)), a, 0, TAU); c.fill();
    }
    c.fillStyle = 'rgba(5,10,25,.4)'; c.beginPath(); c.arc(x + r * .5, y + r * .4, r * 1.05, 0, TAU); c.fill();
    c.restore();
  }

  // ---------- 6 个分镜 ----------
  // A 探测器 + 头条
  function shotA(ctx, s, lt) {
    const L = s.L, u = L.u;
    backdrop(ctx, s, 'probe', lt);
    panel(ctx, s, s.im.probe, {
      zoom: 1.02 + lt * .025, fx: .47, fy: .56,
      over: (g, map, sc) => {
        const [x, y] = map(.4, .64);
        ripples(g, x, y, Math.PI * .78, lt, sc * L.u * 1.2, AMBER, 4, .5, 1.0, 560);
        for (let i = 0; i < 14; i++) {         // 数据小方块沿波束飞出
          const ph = (lt * .55 + hash1(i)) % 1, d = ph * 620 * sc, off = (hash1(i + 30) - .5) * 160 * sc * ph;
          const a = Math.PI * .78;
          g.globalAlpha = Math.sin(ph * Math.PI) * .9; g.fillStyle = i % 3 ? AMBER : INK;
          const q = 7 * sc;
          g.fillRect(x + Math.cos(a) * d - Math.sin(a) * off - q / 2, y + Math.sin(a) * d + Math.cos(a) * off - q / 2, q, q);
        }
      },
    });
    title(ctx, s, T2('旅行者 1 号', '重新传回科学数据'), lt);
    const p = eOutBack(inv(s.c.month - s.cut[0], s.c.month - s.cut[0] + .45, lt));
    if (p > 0) {
      ctx.save(); ctx.globalAlpha = clamp(p);
      const y = LAND ? L.info.y + 40 * u : L.info.y + 70 * u, x = L.info.x;
      ctx.translate(x, y); ctx.scale(lerp(.8, 1, p), lerp(.8, 1, p));
      pill(ctx, '一个多月来第一次', 0, 0, 44 * u, AMBER, NAVY, u);
      ctx.restore();
    }
    // 回传数据卡：数据条从右往左流过，说到「又传回」时亮起「恢复回传」
    const ca = eOutCubic(inv(.5, 1.0, lt));
    if (ca > 0) {
      const I = L.info, cy = I.y + (LAND ? 110 : 120) * u, ch = 120 * u, back = s.c.again - s.cut[0];
      ctx.save(); ctx.globalAlpha = ca; ctx.translate(0, (1 - ca) * 30 * u);
      card(ctx, I.x, cy, I.w, ch, u);
      const lx = I.x + 28 * u, x0 = I.x + (LAND ? 200 : 230) * u, x1 = I.x + I.w - (LAND ? 28 : 220) * u, r = cy + ch / 2;
      txt(ctx, '科学数据', lx, r, 40 * u, INK, 700);
      ctx.save(); ctx.beginPath(); ctx.rect(x0, r - 40 * u, x1 - x0, 80 * u); ctx.clip();
      for (let k = -60; k < 80; k++) {
        const x = x1 - (lt - k * .09) * 260 * u; if (x < x0 - 20 * u || x > x1) continue;
        const hgt = (10 + hash1(k + 7) * 30) * u;
        ctx.fillStyle = AMBER; ctx.fillRect(x, r + 18 * u - hgt, 12 * u, hgt);
      }
      ctx.restore();
      if (lt > back) {
        const p = eOutBack(inv(back, back + .4, lt));
        ctx.save(); ctx.translate(I.x + I.w - 28 * u, r); ctx.scale(p, p); pill(ctx, '恢复回传', 0, 0, 36 * u, GREEN, NAVY, u, 'right'); ctx.restore();
      }
      ctx.restore();
    }
  }

  // B 11 月 14 日起数据中断，载波一直在
  function shotB(ctx, s, lt) {
    const L = s.L, u = L.u, t0 = s.cut[1];
    const stop = s.c.date1114 - t0, carrier = s.c.carrier - t0;
    backdrop(ctx, s, 'dish', lt);
    panel(ctx, s, s.im.dish, {
      zoom: 1.12 - lt * .02, fx: .55, fy: .5,
      over: (g, map, sc) => {
        const [fx, fy] = map(.56, .55), [sx, sy] = map(.95, .02);
        // 从天上来的载波：一条一直在动的正弦细线
        g.save(); g.strokeStyle = TEAL; g.lineWidth = 3 * sc; g.globalAlpha = .85; g.shadowColor = TEAL; g.shadowBlur = 12 * sc;
        g.beginPath();
        const n = 80, dx = fx - sx, dy = fy - sy, len = Math.hypot(dx, dy), nx = -dy / len, ny = dx / len;
        for (let i = 0; i <= n; i++) {
          const q = i / n, w = Math.sin(q * 34 - lt * 9) * 10 * sc;
          const X = sx + dx * q + nx * w, Y = sy + dy * q + ny * w;
          i ? g.lineTo(X, Y) : g.moveTo(X, Y);
        }
        g.stroke(); g.restore();
        // 数据包：中断前还在往下落，中断后剩下的散开、消失
        for (let i = 0; i < 16; i++) {
          const born = -2 + i * .22, ph = (lt - born) / 1.4;
          if (born > stop || ph < 0 || ph > 1) continue;
          const X = lerp(sx, fx, ph) + (hash1(i) - .5) * 40 * sc, Y = lerp(sy, fy, ph);
          g.globalAlpha = Math.sin(ph * Math.PI); g.fillStyle = AMBER; g.fillRect(X - 5 * sc, Y - 5 * sc, 10 * sc, 10 * sc);
        }
      },
    });
    title(ctx, s, T2('11 月 14 日起', '数据传不回来了'), lt);
    // 信号监测卡
    const I = L.info, cw = I.w, ch = LAND ? 300 * u : 236 * u, cy = LAND ? I.y : I.y;
    const a = eOutCubic(inv(.25, .7, lt));
    if (a <= 0) return;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 30 * u);
    card(ctx, I.x, cy, cw, ch, u);
    const lx = I.x + 28 * u, x0 = I.x + (LAND ? 200 : 230) * u, x1 = I.x + cw - 28 * u;
    const r1 = cy + ch * .3, r2 = cy + ch * .72;
    txt(ctx, '数据', lx, r1, 42 * u, INK, 700);
    const on = carrier < lt ? 1 : 0;
    txt(ctx, '载波信号', lx, r2, (LAND ? 40 : 42) * u, on ? TEAL : INK, 700);
    // 数据行：方块从右往左走，中断时刻之后不再有新的
    ctx.save(); ctx.beginPath(); ctx.rect(x0, r1 - 40 * u, x1 - x0, 80 * u); ctx.clip();
    ctx.strokeStyle = 'rgba(244,241,234,.35)'; ctx.lineWidth = 2 * u; ctx.beginPath(); ctx.moveTo(x0, r1 + 16 * u); ctx.lineTo(x1, r1 + 16 * u); ctx.stroke();
    for (let k = -40; k < 80; k++) {
      const te = k * .09; if (te > stop) break;
      const x = x1 - (lt - te) * 260 * u; if (x < x0 - 20 * u || x > x1) continue;
      const hgt = (10 + hash1(k + 50) * 26) * u;
      ctx.fillStyle = AMBER; ctx.fillRect(x, r1 + 16 * u - hgt, 12 * u, hgt);
    }
    ctx.restore();
    if (lt > stop) {
      const p = eOutBack(inv(stop, stop + .4, lt));
      ctx.save(); ctx.translate(x1, r1 - 2 * u); ctx.scale(p, p); pill(ctx, '中断', 0, 0, 36 * u, RED, '#fff', u, 'right'); ctx.restore();
    }
    // 载波行：正弦一直在走
    ctx.save(); ctx.beginPath(); ctx.rect(x0, r2 - 40 * u, x1 - x0, 80 * u); ctx.clip();
    ctx.strokeStyle = TEAL; ctx.lineWidth = 4 * u; ctx.shadowColor = TEAL; ctx.shadowBlur = on ? 14 * u : 0;
    ctx.beginPath();
    for (let x = x0; x <= x1; x += 3 * u) { const y = r2 + Math.sin((x - x0) / (16 * u) - lt * 8) * 20 * u; x === x0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y); }
    ctx.stroke(); ctx.restore();
    if (on) {
      const p = eOutBack(inv(carrier, carrier + .4, lt));
      ctx.save(); ctx.translate(x1, r2 - 2 * u); ctx.scale(p, p); pill(ctx, '一直没断', 0, 0, 36 * u, TEAL, NAVY, u, 'right'); ctx.restore();
    }
    ctx.restore();
  }

  // C 45 年前的旧文档，把打包数据的计算机调回正常设置
  function shotC(ctx, s, lt) {
    const L = s.L, u = L.u, t0 = s.cut[2];
    const st = s.c.y45 - t0, ck = s.c.chip - t0, fix = s.c.fix - t0;
    backdrop(ctx, s, 'docs', lt);
    panel(ctx, s, s.im.docs, {
      zoom: 1.1 + lt * .03, fx: lerp(.44, .5, lt / 5.5), fy: .58,
      over: (g, map, sc) => {
        // 扫描框沿着纸上的示意图走一圈
        const p = clamp((lt - st - .2) / 1.4);
        if (p > 0) {
          const [ax, ay] = map(.38, .44), [bx, by] = map(.6, .6);
          g.strokeStyle = AMBER; g.lineWidth = 5 * sc; g.shadowColor = AMBER; g.shadowBlur = 16 * sc;
          drawPartial(g, rectPts(ax, ay, bx - ax, by - ay, 4 * sc, 3), p, true);
          g.shadowBlur = 0;
        }
        // 盖章「45 年前」
        const q = inv(st, st + .28, lt);
        if (q > 0) {
          const [x, y] = map(.33, .36);
          g.save(); g.translate(x, y); g.rotate(-.12); const z = lerp(1.6, 1, eOutCubic(q)); g.scale(z, z); g.globalAlpha = clamp(q * 1.5);
          g.font = F(900, 74 * sc); const w = g.measureText('45 年前').width + 56 * sc;
          rr(g, -w / 2, -58 * sc, w, 116 * sc, 14 * sc); g.fillStyle = 'rgba(10,20,40,.72)'; g.fill();
          g.lineWidth = 6 * sc; g.strokeStyle = AMBER; g.stroke();
          g.fillStyle = AMBER; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('45 年前', 0, 4 * sc);
          g.restore();
        }
      },
    });
    title(ctx, s, T2('翻出旧文档', '调回正常设置'), lt);
    // 机载计算机卡
    const a = eOutCubic(inv(.6, 1.1, lt));
    if (a <= 0) return;
    const I = L.info, ch = LAND ? 300 * u : 236 * u;
    ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 30 * u);
    card(ctx, I.x, I.y, I.w, ch, u);
    // 芯片图标
    const ix = I.x + 28 * u, iy = I.y + 28 * u, is = 84 * u;
    ctx.strokeStyle = AMBER; ctx.lineWidth = 4 * u;
    for (let i = 0; i < 4; i++) { const o = (16 + i * 17) * u; ctx.beginPath(); ctx.moveTo(ix + o, iy); ctx.lineTo(ix + o, iy + is); ctx.moveTo(ix, iy + o); ctx.lineTo(ix + is, iy + o); ctx.stroke(); }
    rr(ctx, ix + 12 * u, iy + 12 * u, is - 24 * u, is - 24 * u, 8 * u); ctx.fillStyle = '#16243f'; ctx.fill(); ctx.stroke();
    const blink = lt > fix ? 1 : .4 + .6 * (Math.sin(lt * 9) > 0);
    ctx.fillStyle = lt > fix ? GREEN : RED; ctx.globalAlpha = a * blink; ctx.beginPath(); ctx.arc(ix + is / 2, iy + is / 2, 9 * u, 0, TAU); ctx.fill(); ctx.globalAlpha = a;
    const tx = ix + is + 26 * u;
    txt(ctx, '飞行数据子系统', tx, iy + 22 * u, 44 * u, INK, 900);
    if (LAND) txt(ctx, '给数据打包的机载计算机', I.x + 28 * u, iy + is + 44 * u, 40 * u, MUTED, 400);
    else txt(ctx, '给数据打包的机载计算机', tx, iy + 80 * u, 40 * u, MUTED, 400);
    const py = LAND ? I.y + ch - 52 * u : I.y + ch - 46 * u, px = LAND ? I.x + 28 * u : tx;
    if (lt < fix) pill(ctx, '停发数据', px, py, 38 * u, 'rgba(238,106,85,.9)', '#fff', u);
    else {
      const p = eOutBack(inv(fix, fix + .4, lt));
      ctx.save(); ctx.translate(px, py); ctx.scale(lerp(.6, 1, p), lerp(.6, 1, p));
      const w = pill(ctx, '恢复正常设置', 0, 0, 38 * u, GREEN, NAVY, u); ctx.restore();
      check(ctx, px + w + 46 * u, py, 18 * u, GREEN, inv(fix + .15, fix + .55, lt), u);
    }
    ctx.restore();
  }

  // D 跟着信号飞：约 259 亿公里。镜头先停在地球，指令发出后跟着它往外飞，地球缩成小点，
  // 星星拉成流线；飞满「1 天」才看见旅行者 1 号由小变大；回信再反着飞一整天回到地球。
  // 四个时刻（发出、到达、回信发出、回到地球）和 sound.py 里的四声提示音对齐。
  function shotD(ctx, s, lt) {
    const L = s.L, u = L.u, t0 = s.cut[3];
    const tk = s.c.km - t0, go = s.c.go - t0, arr = s.c.back - t0 - .15, back = s.c.back - t0, end = s.cut[4] - t0 - .15;
    // 飞行轴：横屏从左往右，竖屏从下往上；C 是镜头盯住的点
    const C = LAND ? [W / 2, 775 * u] : [W / 2, 1110 * u], A = LAND ? [1, 0] : [0, -1];
    const at = (o) => [C[0] + A[0] * o, C[1] + A[1] * o];
    const EDGE = LAND ? 820 * u : 470 * u;                 // 远处的东西最多退到离中心这么远
    const RE = (LAND ? 175 : 210) * u, RP = (LAND ? 150 : 165) * u;
    const p1 = clamp((lt - go) / (arr - go)), p2 = clamp((lt - back) / (end - back));
    const out = lt >= go && lt < back, home = lt >= back;
    // 远近：离镜头越远越小、越靠边（1/(1+k·d) 的透视），d 是 0–1 的路程
    const shrink = (d) => 1 / (1 + 40 * d * d);
    const recede = (d) => EDGE * (1 - 1 / (1 + 7 * d)) * 1.15;
    // 地球、探测器离镜头的路程（0 = 就在镜头前）
    let dE, dP;
    if (!home) { dE = out ? p1 : 0; dP = out ? 1 - p1 : 1; }
    else { dE = 1 - p2; dP = p2; }
    // 背景：星空按「镜头走了多远」流过，速度越快拖得越长
    const travel = (x) => {        // 镜头累计位移（屏幕像素，正 = 沿飞行方向）
      const a1 = clamp((x - go) / (arr - go)), a2 = clamp((x - back) / (end - back));
      return 9000 * u * (eInOutCubic(a1) - eInOutCubic(a2)) + x * 18 * u;
    };
    const T = travel(lt), V = (travel(lt) - travel(lt - 1 / 30));
    ctx.fillStyle = NAVY; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.globalAlpha = .35; backdrop(ctx, s, 'probe', lt); ctx.restore();
    ctx.fillStyle = 'rgba(6,12,26,.6)'; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.lineCap = 'round';
    for (const [x, y, r, ph, dp] of s.stars) {
      const sh = T * dp, len = Math.max(r * u, Math.abs(V) * dp * 2.2);
      ctx.globalAlpha = (.35 + .5 * dp) * (.7 + .3 * Math.sin(lt * 2 + ph));
      ctx.strokeStyle = INK; ctx.lineWidth = r * u * (.6 + dp * .6);
      let X, Y; ctx.beginPath();
      if (LAND) { X = ((x * W - sh) % W + W) % W; Y = y * H; ctx.moveTo(X, Y); ctx.lineTo(X + Math.sign(V || 1) * len, Y); }
      else { X = x * W; Y = ((y * H + sh) % H + H) % H; ctx.moveTo(X, Y); ctx.lineTo(X, Y - Math.sign(V || 1) * len); }
      ctx.stroke();
    }
    ctx.restore();
    { const g = ctx.createLinearGradient(0, 0, 0, 600 * u); g.addColorStop(0, 'rgba(8,14,30,.75)'); g.addColorStop(.75, 'rgba(8,14,30,.55)'); g.addColorStop(1, 'rgba(8,14,30,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, 600 * u); }     // 顶部文字后面压暗，星流不抢字
    // 地球：在 -A 一侧退远；回程时从小点长回来
    const ap = eOutCubic(inv(0, .5, lt));
    const rE = Math.max(4 * u, RE * shrink(dE) * (home || out ? 1 : 1 + lt * .03)), oE = -recede(dE);
    const rP = Math.max(4 * u, RP * shrink(dP)), oP = recede(dP);
    // 太远就看不见：身后的出发地缩成小点后再消失，前方的目的地过了半程才露出来
    const away = (d) => 1 - smooth(.6, .8, d), ahead = (d) => 1 - smooth(.45, .58, d);
    const seenE = home ? ahead(dE) : away(dE), seenP = home ? away(dP) : ahead(dP);
    const drawEarth = () => {
      const [x, y] = at(oE);
      if (seenE <= 0) return;
      ctx.save(); ctx.globalAlpha = ap * seenE;
      if (rE > 9 * u) earth(ctx, x, y, rE, u, lt);
      else { ctx.shadowColor = TEAL; ctx.shadowBlur = 18 * u; ctx.fillStyle = '#7fb8f0'; ctx.beginPath(); ctx.arc(x, y, rE, 0, TAU); ctx.fill(); }
      ctx.shadowBlur = 0;
      if (rE > 30 * u) txt(ctx, '地球', x + rE * .72 + 34 * u, y + rE * .72 + 10 * u, 40 * u, INK, 700, 'left');
      else txt(ctx, '地球', x, y + rE + 40 * u, 40 * u, INK, 700, 'center');
      ctx.restore();
    };
    const drawProbe = () => {
      if (seenP <= 0) return;
      const [x, y] = at(oP), vis = seenP;
      ctx.save(); ctx.globalAlpha = vis;
      if (rP > 12 * u) { const sz = rP * 2.7; ctx.drawImage(s.sprite, x - sz / 2, y - sz / 2, sz, sz); }
      else { ctx.shadowColor = AMBER; ctx.shadowBlur = 16 * u; ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(x, y, rP, 0, TAU); ctx.fill(); }
      ctx.shadowBlur = 0;
      if (rP > 30 * u) txt(ctx, '旅行者 1 号', x + rP * .9 + 20 * u, y + rP * .95, 40 * u, INK, 700, 'left');
      else txt(ctx, '旅行者 1 号', x, y + rP + 40 * u, 40 * u, INK, 700, 'center');
      ctx.restore();
    };
    drawEarth(); drawProbe();
    // 信号：镜头一直盯着它；出发时从星球表面冲出来，到达时钻进目标
    const sig = (p, from, to, col) => {
      const o0 = from === 'E' ? oE + rE : oP - rP * .9, o1 = to === 'P' ? oP - rP * .9 : oE + rE;
      const lead = eOutCubic(clamp(p / .12)), tail = eInCubic(clamp((p - .82) / .18));
      const o = lerp(lerp(o0, 0, lead), o1, tail);
      const dir = to === 'P' ? 1 : -1, [x, y] = at(o), [bx, by] = at(o - dir * (60 + Math.abs(V) * 3) * u);
      ctx.save();
      const g = ctx.createLinearGradient(bx, by, x, y); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, col);
      ctx.strokeStyle = g; ctx.lineWidth = 9 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx, by); ctx.lineTo(x, y); ctx.stroke();
      ctx.shadowColor = col; ctx.shadowBlur = 30 * u; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(x, y, 13 * u, 0, TAU); ctx.fill();
      ctx.restore();
    };
    if (out && lt < arr) sig(p1, 'E', 'P', AMBER);
    if (home && lt < end) sig(p2, 'P', 'E', TEAL);
    // 到达：目标处闪一圈
    const flash = (ta, o, r, col) => {
      const q = clamp((lt - ta) / .6); if (lt < ta || q >= 1) return;
      const [x, y] = at(o);
      ctx.save(); ctx.globalAlpha = 1 - q; ctx.strokeStyle = col; ctx.lineWidth = 6 * u;
      ctx.beginPath(); ctx.arc(x, y, r + q * 120 * u, 0, TAU); ctx.stroke(); ctx.restore();
    };
    flash(arr, oP, rP * .8, AMBER); flash(end, oE, rE, TEAL);

    // 距离：数字从 0 数到 259（和原来一样）
    const kp = clamp((lt - tk + .1) / .9);
    const big = LAND ? [W / 2, 300 * u] : [W / 2, 280 * u];
    if (kp > 0) {
      ctx.save(); ctx.globalAlpha = clamp(kp * 3); ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = 14 * u;
      const n = Math.round(259 * eOutCubic(kp));
      ctx.font = F(900, (LAND ? 104 : 92) * u); ctx.textBaseline = 'middle';
      const parts = [['约 ', INK], [String(n), AMBER], [' 亿公里', INK]];
      const tw = parts.reduce((w, [p]) => w + ctx.measureText(p).width, 0);
      let x = big[0] - tw / 2;
      for (const [p, col] of parts) { ctx.fillStyle = col; ctx.textAlign = 'left'; ctx.fillText(p, x, big[1]); x += ctx.measureText(p).width; }
      ctx.globalAlpha = clamp((kp - .5) * 2);
      txt(ctx, '刚超过 1 光日（光走 1 天的距离）', big[0], big[1] + (LAND ? 88 : 84) * u, 40 * u, MUTED, 400, 'center');
      ctx.restore();
    }
    // 路程条：地球 —— 旅行者 1 号，小点标出信号走到哪；下面写「指令飞去 / 回信飞回 · 1 天」
    const ba = eOutCubic(inv(go - .3, go + .2, lt));
    if (ba > 0) {
      const by = LAND ? 470 * u : 470 * u, bx0 = LAND ? 700 * u : 150 * u, bx1 = LAND ? W - 700 * u : W - 170 * u;
      ctx.save(); ctx.globalAlpha = ba;
      ctx.strokeStyle = 'rgba(244,241,234,.3)'; ctx.lineWidth = 4 * u; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(bx0, by); ctx.lineTo(bx1, by); ctx.stroke();
      ctx.fillStyle = '#7fb8f0'; ctx.beginPath(); ctx.arc(bx0, by, 9 * u, 0, TAU); ctx.fill();
      ctx.fillStyle = '#fff3d6'; ctx.beginPath(); ctx.arc(bx1, by, 9 * u, 0, TAU); ctx.fill();
      if (LAND) { txt(ctx, '地球', bx0 - 24 * u, by, 40 * u, INK, 700, 'right'); txt(ctx, '旅行者 1 号', bx1 + 24 * u, by, 40 * u, INK, 700, 'left'); }
      else { txt(ctx, '地球', bx0, by + 62 * u, 40 * u, INK, 700, 'center'); txt(ctx, '旅行者 1 号', bx1, by + 62 * u, 40 * u, INK, 700, 'center'); }
      const m = home ? 1 - p2 : p1, col = home ? TEAL : AMBER;   // 光速不变：路程条上匀速走
      ctx.strokeStyle = col; ctx.lineWidth = 6 * u;
      ctx.beginPath(); if (home) { ctx.moveTo(bx1, by); ctx.lineTo(lerp(bx0, bx1, m), by); } else { ctx.moveTo(bx0, by); ctx.lineTo(lerp(bx0, bx1, m), by); } ctx.stroke();
      if (lt >= go) { ctx.shadowColor = col; ctx.shadowBlur = 16 * u; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(lerp(bx0, bx1, m), by, 10 * u, 0, TAU); ctx.fill(); ctx.shadowBlur = 0; }
      // 标签：飞的时候出现，到达时「1 天」弹出
      const label = home ? '回信飞回' : '指令飞去', ta = home ? back : go, tb = home ? end : arr;
      const la = eOutCubic(inv(ta, ta + .3, lt));
      ctx.font = F(700, 44 * u);
      const days = '1 天', lw = ctx.measureText(label + '  ').width, dw = ctx.measureText(days).width;
      const ly = by + (LAND ? 62 : 62) * u, x0 = W / 2 - (lw + dw) / 2;
      ctx.globalAlpha = ba * la; txt(ctx, label, x0, ly, 44 * u, INK, 700);
      const dp = lt >= tb ? eOutBack(inv(tb, tb + .35, lt)) : 0;
      ctx.globalAlpha = ba * la * Math.max(.25, clamp(dp));
      ctx.save(); ctx.translate(x0 + lw + dw / 2, ly); const z = lerp(.7, 1.15, dp); ctx.scale(z, z); txt(ctx, days, 0, 0, 44 * u, col, 900, 'center'); ctx.restore();
      ctx.restore();
    }
  }

  // E 12 月 17 日发指令，19 日收到第一批科学数据
  function shotE(ctx, s, lt) {
    const L = s.L, u = L.u, t0 = s.cut[4];
    const send = s.c.d17 - t0, recv = s.c.d19 - t0;
    backdrop(ctx, s, 'dish', lt);
    panel(ctx, s, s.im.dish, {
      zoom: 1.04 + lt * .03, fx: .52, fy: .45,
      over: (g, map, sc) => {
        const [fx, fy] = map(.56, .55), [sx, sy] = map(1.0, -.05);
        // 发出指令：一道光束射向天空
        const bp = clamp((lt - send) / .8), bf = 1 - clamp((lt - send - 1.2) / .8);
        if (bp > 0 && bf > 0) {
          g.save(); g.globalAlpha = bf; g.strokeStyle = AMBER; g.lineWidth = 6 * sc; g.lineCap = 'round'; g.shadowColor = AMBER; g.shadowBlur = 20 * sc;
          g.beginPath(); g.moveTo(fx, fy); g.lineTo(lerp(fx, sx, eOutCubic(bp)), lerp(fy, sy, eOutCubic(bp))); g.stroke(); g.restore();
        }
        // 收到数据：一串数据包从天上落进天线
        for (let i = 0; i < 22; i++) {
          const born = recv - .25 + i * .12, ph = (lt - born) / 1.1;
          if (ph < 0 || ph > 1) continue;
          const X = lerp(sx, fx, eInCubic(ph)) + (hash1(i + 3) - .5) * 60 * sc * (1 - ph), Y = lerp(sy, fy, eInCubic(ph));
          g.globalAlpha = Math.min(1, ph * 4); g.fillStyle = i % 4 ? AMBER : INK;
          g.shadowColor = AMBER; g.shadowBlur = 12 * sc; g.fillRect(X - 7 * sc, Y - 7 * sc, 14 * sc, 14 * sc);
        }
        g.shadowBlur = 0;
        if (lt > recv + .6) { const q = ((lt - recv - .6) % 1); g.globalAlpha = (1 - q) * .8; g.strokeStyle = AMBER; g.lineWidth = 4 * sc; g.beginPath(); g.arc(fx, fy, (30 + q * 140) * sc, 0, TAU); g.stroke(); }
      },
    });
    title(ctx, s, T2('12 月 19 日', '第一批数据到了'), lt);
    // 时间线卡
    const I = L.info, ch = LAND ? 330 * u : 236 * u;
    const a = eOutCubic(inv(.2, .6, lt));
    ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 30 * u);
    card(ctx, I.x, I.y, I.w, ch, u);
    const n1 = LAND ? [I.x + 50 * u, I.y + 80 * u] : [I.x + 50 * u, I.y + 50 * u];
    const n2 = LAND ? [I.x + 50 * u, I.y + 230 * u] : [I.x + I.w / 2 + 10 * u, I.y + 50 * u];
    const fp = eInOutCubic(clamp((lt - send) / Math.max(.5, recv - send)));
    ctx.strokeStyle = 'rgba(244,241,234,.25)'; ctx.lineWidth = 5 * u;
    ctx.beginPath(); ctx.moveTo(...n1); ctx.lineTo(...n2); ctx.stroke();
    ctx.strokeStyle = AMBER; ctx.beginPath(); ctx.moveTo(...n1); ctx.lineTo(lerp(n1[0], n2[0], fp), lerp(n1[1], n2[1], fp)); ctx.stroke();
    const node = (n, on, date, what, col) => {
      ctx.fillStyle = on ? col : '#16243f'; ctx.strokeStyle = on ? col : 'rgba(244,241,234,.4)'; ctx.lineWidth = 4 * u;
      ctx.beginPath(); ctx.arc(n[0], n[1], 16 * u, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.globalAlpha = a * (on ? 1 : .45);
      if (LAND) { txt(ctx, date, n[0] + 40 * u, n[1] - 26 * u, 40 * u, col, 700, 'left', MONO); txt(ctx, what, n[0] + 40 * u, n[1] + 30 * u, 40 * u, INK, 700); }
      else { txt(ctx, date, n[0] - 16 * u, n[1] + 66 * u, 40 * u, col, 700, 'left', MONO); txt(ctx, what, n[0] - 16 * u, n[1] + 128 * u, 40 * u, INK, 700); }
      ctx.globalAlpha = a;
    };
    node(n1, lt > send, '12.17', '发出指令', AMBER);
    node(n2, lt > recv, '12.19', LAND ? '收到第一批科学数据' : '收到第一批科学数据', GREEN);
    if (lt > recv) {
      const cx = LAND ? I.x + I.w - 50 * u : I.x + I.w - 46 * u, cy = LAND ? n2[1] - 26 * u : n2[1] + 66 * u;
      check(ctx, cx, cy, 20 * u, GREEN, inv(recv + .1, recv + .5, lt), u);
    }
    ctx.restore();
  }

  // F 还没完全修好：机载时钟计划 2027 年初修正；出处
  function shotF(ctx, s, lt, t) {
    const L = s.L, u = L.u, t0 = s.cut[5];
    const ck = s.c.clock - t0, fix = s.c.y2027 - t0, src = s.c.src - t0;
    backdrop(ctx, s, 'probe', lt);
    panel(ctx, s, s.im.probe, {
      zoom: 1.2 - lt * .025, fx: .45, fy: .55,
      over: (g, map, sc) => { const [x, y] = map(.4, .64); ripples(g, x, y, Math.PI * .78, lt, sc * L.u * 1.2, AMBER, 3, .45, 1.4, 480); },
    });
    if (LAND) title(ctx, s, Object.assign(['还没完全修好'], { hi: true }), lt);
    else title(ctx, s, Object.assign(['还没完全修好'], { hi: true }), lt);
    // 时钟卡
    const I = L.info, cy = LAND ? 320 * u : I.y, ch = 210 * u;
    const a = eOutCubic(inv(ck - .1, ck + .4, lt));
    if (a > 0) {
      ctx.save(); ctx.globalAlpha = a; ctx.translate(0, (1 - a) * 30 * u);
      card(ctx, I.x, cy, I.w, ch, u);
      const cx = I.x + 90 * u, cc = cy + ch / 2, r = 58 * u;
      ctx.strokeStyle = INK; ctx.lineWidth = 5 * u; ctx.beginPath(); ctx.arc(cx, cc, r, 0, TAU); ctx.stroke();
      for (let i = 0; i < 12; i++) { const an = i * TAU / 12; ctx.beginPath(); ctx.moveTo(cx + Math.cos(an) * r * .78, cc + Math.sin(an) * r * .78); ctx.lineTo(cx + Math.cos(an) * r * .9, cc + Math.sin(an) * r * .9); ctx.stroke(); }
      const ok = lt > fix;
      // 不同步：指针一顿一顿地来回跳；说到修正计划后走稳
      const jit = ok ? lt * .9 : Math.floor(lt * 3) * 1.3 + Math.sin(Math.floor(lt * 3) * 7) * .8;
      const hand = (an, len, w, col) => { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.lineCap = 'round'; ctx.beginPath(); ctx.moveTo(cx, cc); ctx.lineTo(cx + Math.cos(an - Math.PI / 2) * len, cc + Math.sin(an - Math.PI / 2) * len); ctx.stroke(); };
      hand(1.9, r * .5, 7 * u, INK); hand(jit, r * .78, 4 * u, ok ? GREEN : RED);
      const tx = I.x + 176 * u;
      txt(ctx, '机载时钟可能不同步', tx, cc - 36 * u, (LAND ? 40 : 46) * u, INK, 900);
      const q = eOutCubic(inv(fix, fix + .4, lt));
      ctx.globalAlpha = a * (.35 + .65 * q);
      txt(ctx, '计划 2027 年初修正', tx, cc + 40 * u, (LAND ? 40 : 44) * u, q > .5 ? AMBER : MUTED, 700);
      ctx.restore();
    }
    // 出处卡
    const sp = eOutCubic(inv(src, src + .5, lt));
    if (sp > 0) {
      const sx = I.x, sy = LAND ? 572 * u : 1060 * u, sw = I.w;
      ctx.save(); ctx.globalAlpha = sp; ctx.translate(0, (1 - sp) * 24 * u);
      ctx.font = F(400, 40 * u);
      const lines = wrapMixed(ctx, "《NASA's Voyager 1 Returns Science Data to Earth Again》", sw - 56 * u);
      lines.push('science.nasa.gov', '2026 年 12 月 22 日');
      const lh = 52 * u, sh = 52 * u + 62 * u + (lines.length - 1) * lh + 40 * u;
      card(ctx, sx, sy, sw, sh, u);
      txt(ctx, '出处：NASA', sx + 28 * u, sy + 52 * u, 42 * u, AMBER, 900);
      lines.forEach((l, i) => txt(ctx, l, sx + 28 * u, sy + 52 * u + 62 * u + i * lh, 40 * u, i >= lines.length - 2 ? MUTED : INK, 400));
      ctx.restore();
    }
  }

  const SHOTS = [shotA, shotB, shotC, shotD, shotE, shotF];

  scene({
    id: 'G-052', name: '插画新闻快讯', dur: DUR, still: 16.6,
    fonts: ["400 40px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "900 40px 'Noto Sans SC'", "700 40px 'JetBrains Mono'"],
    text: '航天快讯旅行者号重新传回科学数据一个多月来第一次月日起传不回来了中断载波信号一直没断翻出旧文档调回正常设置年前飞行数据子系统给打包的机载计算机停发恢复约亿公里刚超过光走天距离地球指令飞去回信飞又要整时隔还参考类似故障它在发出收到批到了完全修好时钟可能不同步计划初修正出处不过只剩团队把' +
      "0123456789.·：（）《》，NASA'sVoyagerReturnsScienceDatatoEarthAgainsciencenasagov",
    async init() {
      const A = await loadAssets();
      const im = { probe: await loadImage('probe.jpg'), dish: await loadImage('dish.jpg'), docs: await loadImage('docs.jpg') };
      const L = layout();
      const C = k => cueTime(A, k, 0);
      const c = {
        month: C('时隔'), again: C('又传回'), date1114: C('11 月 14 日'), carrier: C('载波'), y45: C('45 年前'), chip: C('打包'), fix: C('调回正常'),
        km: C('259'), go: C('指令飞去'), back: C('回信'), d17: C('12 月 17 日'), d19: C('19 日收到'), clock: C('机载时钟'), y2027: C('2027'),
      };
      c.src = c.y2027 - .9;
      // 切点：每段旁白开口前 0.15 秒
      const cut = [0, C('11 月 14 日') - .15, C('团队') - .15, C('它在约') - .15, C('12 月 17 日') - .15, C('不过') - .15];
      // 背景：同一张图铺满、模糊、压暗
      const bg = {};
      for (const k in im) {
        const b = mk(W, H), g = b.getContext('2d');
        g.filter = `blur(${36 * L.u}px)`; drawCover(g, im[k], -60 * L.u, -60 * L.u, W + 120 * L.u, H + 120 * L.u); g.filter = 'none';
        g.fillStyle = 'rgba(8,16,34,.62)'; g.fillRect(0, 0, W, H);
        bg[k] = b;
      }
      const R = mulberry32(52), stars = [];
      for (let i = 0; i < 260; i++) stars.push([R(), R(), 1 + R() * 2.4, R() * TAU])
      for (const st of stars) st.push(.15 + .85 * Math.pow(hash1(Math.floor(st[3] * 1e4)), 2));   // 远近：越近流得越快
      // 探测器小图：从插画里裁出探测器，四周按圆形渐隐，叠在星空上
      const sprite = mk(640, 640), sg = sprite.getContext('2d'), pim = im.probe;
      { const S = .64 * pim.width; sg.drawImage(pim, .52 * pim.width - S / 2, .55 * pim.height - S / 2, S, S, 0, 0, 640, 640);
        sg.globalCompositeOperation = 'destination-in'; const rg = sg.createRadialGradient(320, 320, 150, 320, 320, 320);
        rg.addColorStop(0, 'rgba(0,0,0,1)'); rg.addColorStop(.7, 'rgba(0,0,0,.85)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); sg.fillStyle = rg; sg.fillRect(0, 0, 640, 640); }
      const pc = mk(Math.ceil(L.P.w), Math.ceil(L.P.h)), buf = mk(W, H);
      return { A, im, L, c, cut, bg, stars, sprite, pc, pg: pc.getContext('2d'), buf, bctx: buf.getContext('2d') };
    },
    draw(ctx, t, s) {
      const L = s.L, u = L.u;
      let i = 0; while (i < 5 && t >= s.cut[i + 1]) i++;
      const lt = t - s.cut[i];
      // 转场：上一镜头先画，新镜头在离屏画好后淡入
      if (i > 0 && lt < FADE) {
        SHOTS[i - 1](ctx, s, t - s.cut[i - 1], t);
        const b = s.bctx; b.setTransform(1, 0, 0, 1, 0, 0); b.globalAlpha = 1; b.clearRect(0, 0, W, H);
        SHOTS[i](b, s, lt, t);
        ctx.save(); ctx.globalAlpha = eInOutCubic(lt / FADE); ctx.drawImage(s.buf, 0, 0); ctx.restore();
      } else SHOTS[i](ctx, s, lt, t);

      // 常驻角标：栏目名 + 日期
      ctx.save();
      const bx = L.tx, by = L.badgeY;
      const ba = eOutCubic(inv(0, .35, t));
      ctx.globalAlpha = ba;
      ctx.fillStyle = RED; ctx.globalAlpha = ba * (.55 + .45 * Math.sin(t * 4)); ctx.beginPath(); ctx.arc(bx + 10 * u, by, 10 * u, 0, TAU); ctx.fill();
      ctx.globalAlpha = ba;
      const w1 = txt(ctx, '航天快讯', bx + 34 * u, by, 40 * u, INK, 900);
      txt(ctx, '2026.12.22', bx + 34 * u + w1 + 22 * u, by + 2 * u, 36 * u, MUTED, 700, 'left', MONO);
      ctx.restore();

      // 字幕
      const cu = cueAt(s.A, t) || (() => { // 句间空隙里留着上一句
        let best = null;
        for (const it of s.A.items) if (it.lines) for (const l of it.lines) { const a = (+it.at || 0); if (t >= a + l.t1 && t < a + l.t1 + .35) best = { text: l.text }; }
        return best;
      })();
      if (cu) caption(ctx, cu.text, { size: L.subSize / u, y: L.subY, maxW: L.subW, bg: 'rgba(5,10,22,.72)', color: INK });
    },
  });
})();
