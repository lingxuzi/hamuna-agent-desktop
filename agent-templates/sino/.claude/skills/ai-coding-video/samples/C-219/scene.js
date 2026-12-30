// C-219 等公交的小怪兽：Canvas 2D 逐帧画出黄昏街景、毛茸茸的小怪兽和公交车，五个分镜共用一套世界坐标，镜头按时间切换推拉；毛边、表情、车灯和视差都只由 t 算出。
// 分镜：0 跳到站牌下张望 · 2.0 特写：路灯亮了，叹气 · 4.2 无聊踢石子被砸头 · 6.4 车灯照来，公交进站 · 8.2 上车，在窗口挥手，车开走
scene({
  id: 'C-219', name: '等公交的小怪兽', dur: 10, still: 9.3,
  init() {
    const R = mulberry32(219);
    const city = [];
    for (let x = -16; x < 16;) { const w = .9 + R() * 1.6, h = 1.4 + R() * 3.2; city.push({ x, w, h, win: Math.floor(R() * 1e6), roof: R() }); x += w + .1 + R() * .3; }
    const trees = [];
    for (let x = -14; x < 14; x += .7 + R() * .6) trees.push({ x, r: .35 + R() * .35, h: .2 + R() * .5 });
    const fur = [];
    for (let i = 0; i < 34; i++) { const a = R() * TAU, r = Math.sqrt(R()) * .82; fur.push({ x: Math.cos(a) * r * .5, y: .5 + Math.sin(a) * r * .5, a: R() * TAU, l: .04 + R() * .05 }); }
    const tuft = []; for (let i = 0; i < 64; i++) tuft.push({ l: .07 + R() * .06, p: R() * TAU });
    const stars = []; for (let i = 0; i < 70; i++) stars.push({ x: R(), y: R(), r: .6 + R() * 1.6, p: R() * TAU });
    const leaves = []; for (let i = 0; i < 9; i++) leaves.push({ x0: -3 + R() * 7, t0: R() * 10, sp: .25 + R() * .25, p: R() * TAU, c: R() < .5 ? '#E8894A' : '#D9A441' });
    return { city, trees, fur, tuft, stars, leaves };
  },
  draw(ctx, t, s, f) {
    // ---------- 分镜与镜头 ----------
    // [中心 x, 中心 y, 至少看到的宽, 至少看到的高]：起点 → 终点，镜头在分镜内缓推
    const SH = [
      { t0: 0, t1: 2.0, L: [[.3, 1.45, 7.6, 4.2], [.25, 1.35, 6.8, 3.75]], P: [[.3, 1.75, 3.7, 6.2], [.25, 1.65, 3.4, 5.8]] },
      { t0: 2.0, t1: 4.2, L: [[.45, 1.25, 3.4, 2.6], [.35, 1.2, 3.1, 2.4]], P: [[.45, 1.35, 2.5, 3.9], [.4, 1.3, 2.3, 3.6]] },
      { t0: 4.2, t1: 6.4, L: [[.45, 1.0, 4.1, 2.7], [.4, .95, 3.8, 2.5]], P: [[.4, 1.15, 2.8, 4.5], [.35, 1.1, 2.6, 4.2]] },
      { t0: 6.4, t1: 7.45, L: [[.2, .95, 3.1, 2.1], [.12, .9, 2.75, 1.85]], P: [[.32, 1.15, 2.3, 3.7], [.3, 1.1, 2.1, 3.4]] },
      { t0: 7.45, t1: 8.75, L: [[-.4, 1.6, 8.6, 4.6], [-.3, 1.58, 8.0, 4.3]], P: [[.15, 1.75, 4.1, 7.0], [.2, 1.7, 3.8, 6.6]] },
      { t0: 8.75, t1: 10.01, L: [[-.25, 1.8, 5.6, 3.5], [-.45, 1.85, 5.0, 3.2]], P: [[-.45, 1.75, 3.1, 5.2], [-.55, 1.75, 2.9, 4.9]] },
    ];
    const si = SH.findIndex(q => t >= q.t0 && t < q.t1), sh = SH[si < 0 ? 5 : si], shot = si < 0 ? 5 : si;
    const kp = eInOutCubic(inv(sh.t0, sh.t1, t)), C0 = (LAND ? sh.L : sh.P);
    const cam = C0[0].map((v, i) => lerp(v, C0[1][i], kp));
    // 公交：下雨后 7.15 秒从画外开进来，8.0 秒停稳，9.4 秒起步
    const busX = t < 7.15 ? -40 : t < 8.0 ? lerp(-15, 0, eOutCubic(inv(7.15, 8.0, t))) : t < 9.4 ? 0 : .9 * (t - 9.4) ** 2;
    if (shot === 5) cam[0] += Math.max(0, busX) * .85;
    const sc = Math.min(W / cam[2], H / cam[3]);
    const SX = x => W / 2 + (x - cam[0]) * sc, SY = y => H / 2 - (y - cam[1]) * sc;
    const world = () => ctx.setTransform(sc, 0, 0, -sc, W / 2 - cam[0] * sc, H / 2 + cam[1] * sc);
    const screen = () => ctx.setTransform(1, 0, 0, 1, 0, 0);
    const imp = (t0, a = 1, k = 9, w = 24) => t < t0 ? 0 : a * Math.exp(-(t - t0) * k) * Math.cos((t - t0) * w);

    const lampOn = t < 2.32 ? 0 : t < 2.62 ? ((Math.floor((t - 2.32) * 30) % 3) ? 1 : .15) * inv(2.32, 2.62, t) + .2 : 1;
    const head = t < 7.0 ? 0 : inv(7.0, 7.35, t) * (1 - .55 * smooth(7.6, 8.1, t));
    const rain = t < 6.0 ? 0 : smooth(6.1, 6.7, t);      // 砸头之后下雨       // 车灯亮度
    const dark = clamp(t / 10);                          // 天色越来越暗

    // ---------- 天空 ----------
    screen();
    const sky = ctx.createLinearGradient(0, 0, 0, H);
    const top = SY(cam[1] + 6), hor = SY(1.6);
    const g0 = ctx.createLinearGradient(0, Math.min(top, 0), 0, hor);
    g0.addColorStop(0, `rgb(${lerp(58, 40, dark)},${lerp(56, 40, dark)},${lerp(118, 98, dark)})`);
    g0.addColorStop(.55, `rgb(${lerp(166, 140, dark)},${lerp(110, 92, dark)},${lerp(168, 150, dark)})`);
    g0.addColorStop(1, `rgb(${lerp(255, 246, dark)},${lerp(170, 150, dark)},${lerp(128, 118, dark)})`);
    ctx.fillStyle = g0; ctx.fillRect(0, 0, W, H);
    // 星星（只在高处）
    for (const st of s.stars) {
      const x = ((st.x * 1.4 - .2) * W + (-cam[0] * sc * .04)) % (W * 1.2), y = st.y * H * .9 - (cam[1] - 1.5) * sc * .05;
      const a = clamp(1 - y / Math.max(1, hor * .75)) * (.35 + .4 * Math.sin(t * 2.3 + st.p) ** 2) * (.5 + dark);
      if (a <= 0.02) continue;
      ctx.fillStyle = `rgba(255,246,220,${a})`; ctx.beginPath(); ctx.arc(x, y, st.r * SHORT / 1080, 0, TAU); ctx.fill();
    }
    // 月亮：远景视差
    {
      const mx = W / 2 + (3.2 - cam[0] * .25) * sc * .45, my = SY(1.6) - 3.6 * sc * .45 + (LAND ? 0 : -H * .02);
      const mr = .32 * sc * .45 + 18 * SHORT / 1080;
      const gl = ctx.createRadialGradient(mx, my, mr * .5, mx, my, mr * 4);
      gl.addColorStop(0, 'rgba(255,240,210,.35)'); gl.addColorStop(1, 'rgba(255,240,210,0)');
      ctx.fillStyle = gl; ctx.fillRect(mx - mr * 4, my - mr * 4, mr * 8, mr * 8);
      ctx.fillStyle = '#FFF1D2'; ctx.beginPath(); ctx.arc(mx, my, mr, 0, TAU); ctx.fill();
      ctx.fillStyle = 'rgba(214,176,170,.55)'; ctx.beginPath(); ctx.arc(mx + mr * .35, my - mr * .2, mr * .85, 0, TAU); ctx.fill();
    }
    if (t >= 6.0 && rain > 0) {                          // 乌云压过来
      ctx.fillStyle = `rgba(52,50,84,${.55 * rain})`; ctx.fillRect(0, 0, W, H);
      for (let i = 0; i < 9; i++) {
        const cx = W * (i / 8) + Math.sin(t * .3 + i) * 30 * SHORT / 1080 - cam[0] * sc * .05, cy = Math.min(hor * .45, H * .3) + (i % 3) * SHORT * .05, r = SHORT * (.16 + (i % 4) * .04);
        ctx.fillStyle = `rgba(70,66,104,${.85 * rain})`; ctx.beginPath(); ctx.ellipse(cx, cy - (1 - rain) * SHORT * .3, r * 1.4, r * .6, 0, 0, TAU); ctx.fill();
      }
    }
    // 远处城市：视差层
    {
      const k = LAND ? .5 : .7, par = .3, base = SY(1.62);
      for (const b of s.city) {
        const x0 = W / 2 + (b.x - cam[0] * par) * sc * k, w = b.w * sc * k, h = b.h * sc * k;
        if (x0 > W || x0 + w < 0) continue;
        ctx.fillStyle = `rgb(${lerp(122, 92, dark)},${lerp(92, 72, dark)},${lerp(150, 128, dark)})`;
        ctx.beginPath(); rr(ctx, x0, base - h, w, h + 4, Math.min(w, h) * .12 * b.roof); ctx.fill();
        const R = mulberry32(b.win), cw = .16 * sc * k, ch = .2 * sc * k;
        for (let yy = base - h + ch; yy < base - ch; yy += ch * 1.7) for (let xx = x0 + cw * .8; xx < x0 + w - cw * 1.2; xx += cw * 1.8) {
          const on = R() < .35 + .4 * inv(1.5, 6, t) * R();
          if (on) { ctx.fillStyle = 'rgba(255,214,140,.75)'; ctx.fillRect(xx, yy, cw, ch * .9); }
        }
      }
      // 近一层树丛
      const k2 = .8, p2 = .65, b2 = SY(1.62);
      ctx.fillStyle = `rgb(${lerp(88, 64, dark)},${lerp(68, 52, dark)},${lerp(118, 98, dark)})`;
      ctx.beginPath(); ctx.rect(0, b2 - 2, W, 4 + .1 * sc);
      for (const tr of s.trees) { const x = W / 2 + (tr.x - cam[0] * p2) * sc * k2, r = tr.r * sc * k2; if (x < -r || x > W + r) continue; ctx.moveTo(x + r, b2 - tr.h * sc * k2); ctx.arc(x, b2 - tr.h * sc * k2, r, 0, TAU); ctx.rect(x - r * .9, b2 - tr.h * sc * k2, r * 1.8, tr.h * sc * k2 + 2); }
      ctx.fill();
    }

    // ---------- 街道（世界坐标，y 向上，脚下 y=0） ----------
    world();
    ctx.fillStyle = '#6E5C86'; ctx.fillRect(-60, 1.3, 120, .34);            // 对面矮墙
    ctx.fillStyle = '#5F5078'; ctx.fillRect(-60, 1.25, 120, .08);
    const road = ctx.createLinearGradient(0, .42, 0, 1.3); road.addColorStop(0, '#4C4366'); road.addColorStop(1, '#5A5075');
    ctx.fillStyle = road; ctx.fillRect(-60, .42, 120, .88);
    ctx.fillStyle = 'rgba(255,236,190,.55)';
    for (let x = -40; x < 40; x += 1.6) ctx.fillRect(x, .84, .8, .045);
    ctx.fillStyle = '#C9B9D6'; ctx.fillRect(-60, .35, 120, .08);              // 路缘
    ctx.fillStyle = '#A693BC'; ctx.fillRect(-60, .3, 120, .05);
    const walk = ctx.createLinearGradient(0, .3, 0, -4); walk.addColorStop(0, '#9A88B2'); walk.addColorStop(1, '#6F5F8C');
    ctx.fillStyle = walk; ctx.fillRect(-60, -12, 120, 12.3);
    ctx.strokeStyle = 'rgba(70,56,100,.35)'; ctx.lineWidth = .018;
    ctx.beginPath(); for (let x = -40; x < 40; x += 1.1) { ctx.moveTo(x, .3); ctx.lineTo(x - .35, -1.2); ctx.lineTo(x - 1.6, -6); }
    ctx.moveTo(-60, -.55); ctx.lineTo(60, -.55); ctx.moveTo(-60, -1.7); ctx.lineTo(60, -1.7); ctx.stroke();
    // 水洼：倒映天空和车灯
    ctx.save(); ctx.beginPath(); ctx.ellipse(-.75, -.95, .75, .16, 0, 0, TAU); ctx.clip();
    ctx.fillStyle = '#B98FA9'; ctx.fillRect(-2, -1.2, 3, .6);
    ctx.fillStyle = `rgba(255,232,170,${.15 + .6 * head + .25 * lampOn})`; ctx.beginPath(); ctx.ellipse(-.95, -.93, .28, .06, 0, 0, TAU); ctx.fill();
    ctx.restore();
    // 路边小草和小花
    for (let i = 0; i < 7; i++) { const x = .82 + (i % 4) * .07 - (i > 3 ? .3 : 0), sw = Math.sin(t * 2 + i) * .03; ctx.strokeStyle = '#4E8A6E'; ctx.lineWidth = .02; ctx.beginPath(); ctx.moveTo(x, 0); ctx.quadraticCurveTo(x + sw, .08, x + sw * 2 + (i % 2 ? .03 : -.03), .16 + (i % 3) * .03); ctx.stroke(); }
    ctx.fillStyle = '#FFD9E6'; for (const [x, y] of [[.95, .2], [.62, .17]]) { ctx.beginPath(); ctx.arc(x + Math.sin(t * 2) * .01, y, .03, 0, TAU); ctx.fill(); }

    // ---------- 公交车 ----------
    const door = t < 8.1 ? 0 : t < 8.28 ? eOutCubic(inv(8.1, 8.28, t)) : t < 8.72 ? 1 : 1 - eInOutCubic(inv(8.72, 8.88, t));
    const rock = imp(8.0, .035, 5, 14) + (t > 9.4 ? -.012 * Math.exp(-(t - 9.4) * 4) * Math.sin((t - 9.4) * 12) : 0);
    const M = monster(t);
    if (busX > -20) drawBus(busX, rock, door, M);

    // ---------- 路灯、站牌 ----------
    drawLamp(-1.42);
    drawSign(1.0);
    if (M.show && !M.inBus) drawMonster(M);
    drawPebble();
    drawFx();
    if (t >= 6.0 && rain > 0) drawRain();

    // ---------- 光 ----------
    screen();
    if (t >= 6.0 && rain > 0) { ctx.fillStyle = `rgba(30,34,70,${.22 * rain})`; ctx.fillRect(0, 0, W, H); }
    ctx.globalCompositeOperation = 'lighter';
    if (lampOn > 0) {
      const lx = SX(-.82), ly = SY(3.38);
      const g = ctx.createRadialGradient(lx, ly, 0, lx, ly, 2.6 * sc);
      g.addColorStop(0, `rgba(255,200,120,${.42 * lampOn})`); g.addColorStop(.4, `rgba(255,170,100,${.14 * lampOn})`); g.addColorStop(1, 'rgba(255,160,90,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
      ctx.save(); ctx.translate(SX(-.6), SY(0)); ctx.scale(1, .22);
      const g2 = ctx.createRadialGradient(0, 0, 0, 0, 0, 1.5 * sc);
      g2.addColorStop(0, `rgba(255,210,140,${.35 * lampOn})`); g2.addColorStop(1, 'rgba(255,210,140,0)');
      ctx.fillStyle = g2; ctx.beginPath(); ctx.arc(0, 0, 1.5 * sc, 0, TAU); ctx.fill(); ctx.restore();
    }
    if (head > 0 && busX > -20) {
      const hx = SX(busX + 2.42), hy = SY(1.38 + rock * 2);
      const g = ctx.createRadialGradient(hx, hy, 0, hx, hy, 4.5 * sc);
      g.addColorStop(0, `rgba(255,240,190,${.32 * head})`); g.addColorStop(.3, `rgba(255,225,160,${.12 * head})`); g.addColorStop(1, 'rgba(255,220,150,0)');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.moveTo(hx, hy - .05 * sc); ctx.lineTo(hx + 7 * sc, hy - 1.6 * sc); ctx.lineTo(hx + 7 * sc, hy + 1.2 * sc); ctx.closePath(); ctx.fill();
      const g3 = ctx.createRadialGradient(hx, hy, 0, hx, hy, .45 * sc);
      g3.addColorStop(0, `rgba(255,245,210,${.7 * head})`); g3.addColorStop(1, 'rgba(255,245,210,0)');
      ctx.fillStyle = g3; ctx.fillRect(hx - .45 * sc, hy - .45 * sc, .9 * sc, .9 * sc);
    }
    ctx.globalCompositeOperation = 'source-over';
    if (t >= 6.07 && t < 6.24) {                           // 一道闪电，紧跟着闷雷
      const fl = t < 6.11 ? 1 : t < 6.15 ? .25 : t < 6.2 ? .6 : .15;
      ctx.fillStyle = `rgba(235,240,255,${.42 * fl})`; ctx.fillRect(0, 0, W, H);
    }
    vignette(ctx, .38, .32, '40,20,60');
    grain(ctx, f, .05);

    // ================= 以下是画法 =================
    function monster(t) {
      const o = { x: 0, y: 0, k: 1, rot: 0, sx: 1, sy: 1, lx: 0, ly: 0, lid: 0, eye: 1, happy: 0, mouth: 'smile', droop: 0, poof: 0,
        armL: 0, armR: 0, footR: 0, footL: 0, blush: .45, brow: 0, show: true, inBus: false, sparkle: 0, wet: 0, tear: 0, alpha: 1 };
      // 1) 蹦三下来到站牌下
      if (t < 1.05) { const k = Math.floor(t / .35), p = (t % .35) / .35; o.x = 2.9 - .9667 * (k + eInOutCubic(p)); o.y = .32 * 4 * p * (1 - p); o.sy = 1 + .1 * Math.sin(p * Math.PI); o.sx = 1 / o.sy; o.armL = o.armR = .35 * Math.sin(p * Math.PI); }
      let sq = imp(.35, .12) + imp(.7, .12) + imp(1.05, .16);
      o.lx = t < 1.15 ? -.6 : -1; o.ly = 0;
      o.rot = .13 * smooth(1.3, 1.6, t) * (1 - smooth(1.95, 2.0, t));   // 探身往路那头看
      o.footR = .05 * smooth(1.3, 1.6, t) * (1 - smooth(1.95, 2.0, t));
      o.mouth = t < 1.2 ? 'smile' : 'small';
      // 2) 特写：等呀等，看站牌，叹气
      if (t >= 2) {
        o.lx = -1; o.ly = .1;
        if (t > 2.95) { o.lx = .55; o.ly = .9; }
        if (t > 3.35) { o.lx = -.1; o.ly = -.35; }
        o.lid = Math.max(t > 2.62 && t < 2.74 ? 1 : 0, .5 * smooth(3.4, 3.7, t));
        o.mouth = t < 3.35 ? 'flat' : t < 3.95 ? 'o' : 'wave';
        o.droop = smooth(3.4, 3.85, t);
        sq += imp(3.38, -.1, 3, 6) * 0 + (t > 3.35 ? -.08 * Math.sin(Math.PI * inv(3.35, 3.9, t)) : 0);
        sq += (t > 3.35 ? .06 * smooth(3.35, 3.9, t) : 0);
        o.blush = .3;
      }
      // 3) 无聊：跺脚、踢石子、被砸头
      if (t >= 4.2) {
        o.lx = .25; o.ly = -.7; o.lid = .5;
        o.mouth = 'wave';
        for (const tp of [4.35, 4.7, 5.05]) o.footR = Math.max(o.footR, .12 * Math.sin(Math.PI * clamp((t - tp) / .2)));
        if (t > 5.18) {
          const kk = inv(5.18, 5.32, t), back = 1 - inv(5.32, 5.6, t);
          o.footR = .16 * Math.sin(Math.PI * kk * .5) * back + .06 * (kk >= 1 ? back : 0); o.rot = -.06 * back * kk;
          o.mouth = 'smile'; o.lx = 1; o.ly = -.1; o.lid = .2;
        }
        if (t > 5.55) { o.lx = .9; o.ly = .2; o.mouth = 'o'; o.lid = 0; }
        if (t > 5.75) { o.lx = .3; o.ly = 1; }
        if (t > 6.0) { o.lid = t < 6.18 ? 1 : .32; o.mouth = 'pout'; o.lx = -.7; o.ly = -.1; o.brow = 1; o.blush = .85; sq += imp(6.0, .22, 7, 30); }
        o.droop = t < 5.2 ? 1 : Math.max(.5, 1 - inv(5.2, 5.5, t) * .5);
        o.sparkle = 0;
      }
      // 3b) 砸完头，天上掉雨点：抬头看
      if (t >= 6.22 && t < 6.4) { o.lx = .1; o.ly = 1; o.mouth = 'o'; o.lid = .1; o.brow = 0; }
      if (t >= 6.0) o.wet = smooth(6.25, 7.0, t);
      // 4) 大雨：毛全塌了，缩着发抖、含着眼泪；车灯照过来才抬起眼
      if (t >= 6.4) {
        o.droop = 1; o.brow = 0; o.blush = .3; o.lid = .45; o.lx = -.3; o.ly = -.6; o.mouth = 'wave'; o.tear = smooth(6.5, 6.8, t);
        o.x = .006 * Math.sin(t * 70) * (1 - smooth(7.0, 7.2, t)); o.armL = o.armR = -.15;
        sq += imp(6.95, .07, 8, 30);                          // 吸鼻子
        if (t > 7.05) { o.lid = 0; o.lx = -1; o.ly = .1; o.mouth = 'o'; o.eye = 1 + .12 * smooth(7.05, 7.15, t); o.sparkle = smooth(7.1, 7.3, t); }
        if (t > 7.28) o.mouth = 'small';
      }
      // 5) 远景：车来了，湿漉漉地小跳，蹦上车
      if (t >= 7.45) {
        o.x = 0; o.lid = 0; o.lx = -.6; o.ly = .05; o.mouth = 'grin'; o.sparkle = 1; o.eye = 1.1; o.blush = .55;
        if (t < 8.3) { const p = ((t - 7.5) / .4) % 1; if (t > 7.5) { o.y = .1 * 4 * p * (1 - p); o.armL = .4 + .3 * Math.sin(t * 16); o.armR = .4 - .3 * Math.sin(t * 16); } }
        if (t > 8.0) { o.lx = .1; o.ly = .3; }
        if (t >= 8.32) {
          if (t < 8.7) { const p = eInOutCubic(inv(8.32, 8.66, t)); o.x = lerp(0, .05, p); o.y = .5 * Math.sin(Math.PI * Math.min(1, p * 1.1)) + .92 * p; o.k = lerp(1, .86, p); o.armL = o.armR = .9; o.inBus = 'door'; o.lx = .2; o.ly = .4; o.alpha = 1 - inv(8.6, 8.7, t); }
          else o.show = false;
        }
      }
      // 6) 车窗里：还湿着，笑着挥手
      if (t >= 8.95) { o.show = true; o.inBus = 'win'; o.mouth = 'grin'; o.eye = 1.1; o.sparkle = 1; o.happy = smooth(9.2, 9.35, t); o.wave = 2.8 + .4 * Math.sin((t - 8.95) * 14); o.armR = 0; o.blush = .8; o.lx = .5; o.ly = -.1; o.tear = 0; o.wet = 1 - .25 * smooth(9.0, 9.6, t); }
      o.sy *= 1 - sq; o.sx *= 1 + sq * .8;
      o.sy *= 1 + .015 * Math.sin(t * 5.2);         // 呼吸
      return o;
    }

    function furPath(rx, ry, cy, droop, poof, tsw, wet = 0) {
      const N = s.tuft.length;
      const P = i => { const a = (i % N) / N * TAU + Math.PI / 2; return [Math.cos(a) * rx, cy + Math.sin(a) * ry, a]; };
      ctx.beginPath();
      let [x0, y0] = P(0); ctx.moveTo(x0, y0);
      for (let i = 0; i < N; i++) {
        const [xa, ya, a] = P(i), [xb, yb] = P(i + 1), tf = s.tuft[i];
        let L = tf.l * (1 + .55 * poof) * (1 - .25 * droop);
        if (wet) L *= 1 - .6 * wet;
        const am = a + TAU / N * .65 + Math.sin(tsw + tf.p) * .05;
        let tx = Math.cos(am) * (rx + L), ty = cy + Math.sin(am) * (ry + L);
        ty -= droop * L * .9 * (1 + Math.sin(a)) * .5 + droop * L * .3; tx *= 1 - droop * .03;
        const cx1 = Math.cos(a + TAU / N * .25) * (rx + L * .9), cy1 = cy + Math.sin(a + TAU / N * .25) * (ry + L * .9) - droop * L * .4;
        ctx.quadraticCurveTo(cx1, cy1, tx, ty);
        ctx.quadraticCurveTo(Math.cos(a + TAU / N * .8) * (rx + L * .15), cy + Math.sin(a + TAU / N * .8) * (ry + L * .15), xb, yb);
      }
      ctx.closePath();
    }

    function drawMonster(o, clipWin) {
      ctx.save();
      world();
      if (o.alpha < 1) ctx.globalAlpha = Math.max(0, o.alpha);
      if (clipWin) { ctx.beginPath(); ctx.rect(...clipWin); ctx.clip(); }
      ctx.translate(o.x, o.y); ctx.scale(o.k, o.k); ctx.rotate(o.rot); ctx.scale(o.sx, o.sy);
      const OL = '#2C2148', LW = .028, wet = o.wet || 0;
      const BODY = wet ? mixC('#7FD6C6', '#5AB3A8', wet) : '#7FD6C6', DEEP = wet ? mixC('#4FAE9F', '#3B8C84', wet) : '#4FAE9F';
      const rx = wet ? .5 - .05 * wet : .5, ry = wet ? .47 - .03 * wet : .47, cy = .5;
      // 影子
      if (!o.inBus) { ctx.save(); ctx.scale(1 / o.sx, 1 / o.sy); ctx.fillStyle = `rgba(40,25,70,${.28 / (1 + o.y * 2)})`; ctx.beginPath(); ctx.ellipse(0, -o.y / o.k + .01, .42 / (1 + o.y), .07, 0, 0, TAU); ctx.fill(); ctx.restore(); }
      ctx.lineWidth = LW; ctx.strokeStyle = OL; ctx.lineJoin = 'round';
      // 角
      for (const sd of [-1, 1]) {
        ctx.save(); ctx.translate(sd * .2, .9); ctx.rotate(-sd * (.25 + .25 * o.poof - .15 * o.droop));
        ctx.fillStyle = '#FFE7B8'; ctx.beginPath(); ctx.moveTo(-.07, 0); ctx.quadraticCurveTo(-.06, .16, sd * .05, .24); ctx.quadraticCurveTo(.07, .12, .07, 0); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.restore();
      }
      // 脚
      for (const [sd, lift] of [[-1, o.footL], [1, o.footR]]) {
        ctx.fillStyle = DEEP; ctx.beginPath(); ctx.ellipse(sd * .2 + (sd > 0 ? lift * .8 : 0), .05 + lift, .13, .075, sd > 0 ? lift * 1.5 : 0, 0, TAU); ctx.fill(); ctx.stroke();
      }
      // 手（在身体后面的一半）
      const arm = (sd, up) => {
        ctx.save(); ctx.translate(sd * .44, .48); ctx.rotate(sd * (-.5 - up * 2.1));
        ctx.fillStyle = BODY; ctx.beginPath(); ctx.ellipse(0, -.13, .085, .16, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore();
      };
      arm(-1, o.armL); arm(1, o.armR);
      // 身体：毛茸茸的边
      furPath(rx, ry, cy, o.droop, o.poof, t * 3.2, wet);
      const g = ctx.createRadialGradient(-.15, .72, .05, 0, .45, .7);
      g.addColorStop(0, wet ? mixC('#B4F0E2', '#8ED2C8', wet) : '#B4F0E2'); g.addColorStop(.55, BODY); g.addColorStop(1, DEEP);
      ctx.fillStyle = g; ctx.fill(); ctx.lineWidth = LW * 1.1; ctx.stroke();
      // 肚皮和毛的纹理
      ctx.fillStyle = 'rgba(230,255,246,.38)'; ctx.beginPath(); ctx.ellipse(0, .27, .28, .19, 0, 0, TAU); ctx.fill();
      ctx.strokeStyle = 'rgba(40,110,100,.35)'; ctx.lineWidth = .014; ctx.lineCap = 'round';
      ctx.beginPath();
      for (const q of s.fur) { if (q.y > .48 && Math.abs(q.x) < .32) continue; const a = q.a + Math.sin(t * 2 + q.a) * .2 - o.droop * .6; ctx.moveTo(q.x, q.y); ctx.quadraticCurveTo(q.x + Math.cos(a) * q.l, q.y + Math.sin(a) * q.l, q.x + Math.cos(a + .5) * q.l * 1.6, q.y + Math.sin(a + .5) * q.l * 1.6 - o.droop * .03); }
      ctx.stroke();
      ctx.strokeStyle = OL; ctx.lineWidth = LW;
      if (wet > 0) {                                         // 湿：毛上挂着水珠，底下往下滴
        for (let i = 0; i < 9; i++) { const a = i * 2.39 + .4, r = .25 + (i % 3) * .1; ctx.fillStyle = `rgba(235,250,255,${.75 * wet})`; ctx.beginPath(); ctx.arc(Math.cos(a) * r * .9, .5 + Math.sin(a) * r * .85, .018 + (i % 2) * .008, 0, TAU); ctx.fill(); }
        for (let i = 0; i < 3; i++) {
          const ph = ((t * 1.3 + i * .37) % 1), x = (-.25 + i * .25), y0 = .5 - (ry + .02) * Math.sqrt(1 - (x / rx) ** 2);
          const y = ph < .5 ? y0 - .02 : y0 - .02 - (ph - .5) * 2 * .45, sz = ph < .5 ? .015 + ph * .03 : .03;
          ctx.fillStyle = `rgba(200,235,255,${.85 * wet})`; ctx.beginPath(); ctx.moveTo(x, y + sz * 1.8); ctx.quadraticCurveTo(x + sz, y, x, y - sz); ctx.quadraticCurveTo(x - sz, y, x, y + sz * 1.8); ctx.fill();
        }
      }
      if (o.wave != null) { ctx.save(); ctx.translate(.36, .5); ctx.rotate(o.wave); ctx.fillStyle = BODY; ctx.beginPath(); ctx.ellipse(0, -.15, .085, .17, 0, 0, TAU); ctx.fill(); ctx.stroke(); ctx.restore(); }
      // 脸颊
      ctx.fillStyle = `rgba(255,140,170,${o.blush})`;
      const cb = o.mouth === 'pout' ? 1.35 : 1;
      for (const sd of [-1, 1]) { ctx.beginPath(); ctx.ellipse(sd * .3, .43, .075 * cb, .045 * cb, 0, 0, TAU); ctx.fill(); }
      // 眼睛
      for (const sd of [-1, 1]) {
        const ex = sd * .17, ey = .62, er = .125 * o.eye;
        if (o.happy > .5) { ctx.lineWidth = LW * 1.4; ctx.beginPath(); ctx.arc(ex, ey - .03, er * .7, .25, Math.PI - .25); ctx.stroke(); ctx.lineWidth = LW; continue; }
        ctx.fillStyle = '#FFFDF6'; ctx.beginPath(); ctx.arc(ex, ey, er, 0, TAU); ctx.fill();
        ctx.save(); ctx.clip();
        const px = ex + o.lx * er * .42, py = ey + o.ly * er * .42, pr = er * (.58 + .1 * o.sparkle);
        ctx.fillStyle = '#2C2148'; ctx.beginPath(); ctx.arc(px, py, pr, 0, TAU); ctx.fill();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(px - pr * .35, py + pr * .38, pr * .32, 0, TAU); ctx.fill();
        ctx.beginPath(); ctx.arc(px + pr * .35, py - pr * .35, pr * .14, 0, TAU); ctx.fill();
        if (o.sparkle > 0) { ctx.fillStyle = `rgba(255,255,255,${o.sparkle})`; star4(px + pr * .2, py + pr * .1, pr * .28 * (1 + .25 * Math.sin(t * 12))); }
        if (o.lid > 0) {
          const ly = ey + er - 2 * er * o.lid;
          ctx.fillStyle = '#6CC5B5'; ctx.fillRect(ex - er - .01, ly, er * 2 + .02, er * 2 + .02);
          ctx.beginPath(); ctx.moveTo(ex - er, ly); ctx.lineTo(ex + er, ly); ctx.stroke();
        }
        ctx.restore();
        ctx.beginPath(); ctx.arc(ex, ey, er, 0, TAU); ctx.stroke();
        if (o.tear > 0) {                                    // 含着眼泪：眼眶下沿一汪亮光，偶尔滚下一滴
          ctx.fillStyle = `rgba(160,220,255,${.8 * o.tear})`; ctx.beginPath(); ctx.ellipse(ex, ey - er * .72, er * .7, er * .2 * (1 + .15 * Math.sin(t * 9)), 0, 0, TAU); ctx.fill();
          const ph = ((t - 6.6) * .9 + (sd > 0 ? .45 : 0)) % 1;
          if (t > 6.6 && ph > 0) { ctx.fillStyle = `rgba(170,225,255,${o.tear * (1 - ph)})`; ctx.beginPath(); ctx.ellipse(ex + sd * er * .5, ey - er - ph * .22, .022, .03, 0, 0, TAU); ctx.fill(); }
        }
        if (o.brow) { ctx.lineWidth = LW * 1.3; ctx.beginPath(); ctx.moveTo(ex - sd * .1, ey + er + .07); ctx.lineTo(ex + sd * .07, ey + er + .02); ctx.stroke(); ctx.lineWidth = LW; }
      }
      // 嘴
      ctx.lineCap = 'round'; ctx.lineWidth = LW * 1.1;
      const my = .42;
      ctx.beginPath();
      if (o.mouth === 'smile') { ctx.arc(0, my + .05, .07, Math.PI * 1.15, Math.PI * 1.85); ctx.stroke(); }
      else if (o.mouth === 'small') { ctx.arc(0, my + .03, .04, Math.PI * 1.2, Math.PI * 1.8); ctx.stroke(); }
      else if (o.mouth === 'flat') { ctx.moveTo(-.04, my); ctx.lineTo(.04, my); ctx.stroke(); }
      else if (o.mouth === 'wave') { ctx.moveTo(-.06, my); ctx.quadraticCurveTo(-.03, my + .03, 0, my); ctx.quadraticCurveTo(.03, my - .03, .06, my); ctx.stroke(); }
      else if (o.mouth === 'pout') { ctx.arc(0, my - .04, .055, Math.PI * .2, Math.PI * .8); ctx.stroke(); }
      else if (o.mouth === 'o' || o.mouth === 'O') { const r = o.mouth === 'O' ? .05 : .03; ctx.fillStyle = '#5A2346'; ctx.ellipse(0, my, r * .85, r, 0, 0, TAU); ctx.fill(); ctx.stroke(); }
      else if (o.mouth === 'grin') {
        ctx.fillStyle = '#5A2346'; ctx.moveTo(-.085, my + .02); ctx.quadraticCurveTo(0, my - .13, .085, my + .02); ctx.closePath(); ctx.fill(); ctx.stroke();
        ctx.save(); ctx.clip(); ctx.fillStyle = '#FF8FA8'; ctx.beginPath(); ctx.ellipse(0, my - .07, .045, .03, 0, 0, TAU); ctx.fill(); ctx.restore();
        ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.moveTo(-.03, my + .005); ctx.lineTo(-.015, my - .02); ctx.lineTo(0, my + .005); ctx.fill();
      }
      ctx.restore();
    }

    function mixC(a, b, k) {
      const A = hex2rgb(a), B = hex2rgb(b);
      return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], k))).join(',')})`;
    }

    function star4(x, y, r) {
      ctx.beginPath();
      for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, rr = i % 2 ? r * .32 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
      ctx.closePath(); ctx.fill();
    }

    function drawBus(bx, rock, door, M) {
      ctx.save(); world();
      const wr = .34, wy = .75 + wr, wa = -bx / wr;
      ctx.translate(bx, 0);
      const OL = '#2C2148';
      // 车身绕前轮点头
      ctx.save(); ctx.translate(1.4, .75); ctx.rotate(-rock); ctx.translate(-1.4, -.75);
      ctx.lineWidth = .035; ctx.strokeStyle = OL; ctx.lineJoin = 'round';
      ctx.fillStyle = '#FFC94A'; ctx.beginPath(); rr(ctx, -3.6, .95, 6.05, 2.18, .32); ctx.fill(); ctx.stroke();
      ctx.save(); ctx.beginPath(); rr(ctx, -3.6, .95, 6.05, 2.18, .32); ctx.clip();
      ctx.fillStyle = '#F2913A'; ctx.fillRect(-3.7, .9, 6.3, .42);
      ctx.fillStyle = '#FFF3D6'; ctx.fillRect(-3.7, 1.66, 6.3, .14);
      ctx.fillStyle = 'rgba(255,255,255,.25)'; ctx.fillRect(-3.7, 2.92, 6.3, .07);
      ctx.restore();
      ctx.fillStyle = '#E8B23C'; ctx.beginPath(); rr(ctx, -2.2, 3.1, 1.6, .16, .06); ctx.fill(); ctx.stroke();   // 车顶空调
      // 车窗：暖黄的车厢灯
      const win = [[-3.38, -2.48], [-2.36, -1.46], [-1.34, -.48]];
      for (const [a, b] of win) {
        const g = ctx.createLinearGradient(0, 1.95, 0, 2.85); g.addColorStop(0, '#FFE4A8'); g.addColorStop(1, '#F6B27A');
        ctx.fillStyle = g; ctx.beginPath(); rr(ctx, a, 1.95, b - a, .9, .1); ctx.fill();
        ctx.fillStyle = 'rgba(140,80,90,.55)'; ctx.beginPath(); rr(ctx, a + .12, 1.92, (b - a) * .55, .42, .08); ctx.fill();   // 椅背
      }
      if (M.inBus === 'win') {
        const p = eOutBack(inv(8.95, 9.2, t)), [a, b] = win[2];
        ctx.restore(); ctx.restore();
        drawMonster(Object.assign({}, M, { x: bx + (a + b) / 2 - .1, y: 1.3 + .45 * p, k: .74, rot: 0 }), [bx + a, 1.95, b - a, .9]);
        ctx.save(); world(); ctx.translate(bx, 0); ctx.save(); ctx.translate(1.4, .75); ctx.rotate(-rock); ctx.translate(-1.4, -.75);
        ctx.lineWidth = .035; ctx.strokeStyle = OL; ctx.lineJoin = 'round';
      }
      for (const [a, b] of win) {
        ctx.fillStyle = 'rgba(255,255,255,.22)'; ctx.beginPath(); ctx.moveTo(a + .5, 2.85); ctx.lineTo(a + .7, 2.85); ctx.lineTo(a + .35, 1.95); ctx.lineTo(a + .15, 1.95); ctx.fill();
        ctx.beginPath(); rr(ctx, a, 1.95, b - a, .9, .1); ctx.stroke();
      }
      // 前窗
      ctx.fillStyle = '#9FD3E6'; ctx.beginPath(); ctx.moveTo(.6, 1.95); ctx.lineTo(2.32, 1.95); ctx.quadraticCurveTo(2.4, 2.5, 2.25, 2.85); ctx.lineTo(.6, 2.85); ctx.closePath(); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.35)'; ctx.beginPath(); ctx.moveTo(1.1, 2.85); ctx.lineTo(1.35, 2.85); ctx.lineTo(.95, 1.95); ctx.lineTo(.7, 1.95); ctx.fill();
      // 车头小灯牌（只亮一排小灯）
      ctx.fillStyle = '#3B2D55'; ctx.beginPath(); rr(ctx, .8, 2.9, 1.3, .17, .04); ctx.fill();
      for (let i = 0; i < 9; i++) { ctx.fillStyle = (Math.floor(t * 6) + i) % 3 ? '#FFB347' : '#FFE9A8'; ctx.beginPath(); ctx.arc(.9 + i * .135, 2.985, .035, 0, TAU); ctx.fill(); }
      // 门
      ctx.fillStyle = '#6B3F58'; ctx.beginPath(); rr(ctx, -.35, 1.0, .8, 1.88, .06); ctx.fill();
      ctx.fillStyle = 'rgba(255,214,150,.6)'; ctx.fillRect(-.3, 1.0, .7, .12); ctx.fillRect(-.3, 1.2, .7, .08);
      const dw = .4 * (1 - door * .88);
      for (const [x0, sd] of [[-.35, 1], [.45, -1]]) {
        const xa = sd > 0 ? x0 : x0 - dw;
        ctx.fillStyle = '#FFC94A'; ctx.beginPath(); ctx.rect(xa, 1.0, dw, 1.88); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#FFE4A8'; ctx.beginPath(); rr(ctx, xa + dw * .18, 1.5, dw * .64, 1.2, .05); ctx.fill(); ctx.stroke();
      }
      ctx.beginPath(); rr(ctx, -.35, 1.0, .8, 1.88, .06); ctx.stroke();
      if (M.inBus === 'door') { ctx.restore(); ctx.restore(); drawMonster(M); ctx.save(); world(); ctx.translate(bx, 0); ctx.save(); ctx.translate(1.4, .75); ctx.rotate(-rock); ctx.translate(-1.4, -.75); ctx.lineWidth = .035; ctx.strokeStyle = OL; }
      // 车灯、尾灯、后视镜
      ctx.fillStyle = head > 0 ? '#FFF6D0' : '#FFE9A8'; ctx.beginPath(); rr(ctx, 2.28, 1.28, .16, .2, .05); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#FF5D5D'; ctx.beginPath(); rr(ctx, -3.62, 1.35, .1, .26, .04); ctx.fill(); ctx.stroke();
      ctx.lineWidth = .03; ctx.beginPath(); ctx.moveTo(2.36, 2.6); ctx.lineTo(2.58, 2.66); ctx.lineTo(2.58, 2.4); ctx.stroke();
      ctx.fillStyle = '#3B2D55'; ctx.beginPath(); rr(ctx, 2.52, 2.3, .1, .22, .04); ctx.fill();
      ctx.restore();
      // 轮子
      for (const wx of [-2.45, 1.4]) {
        ctx.fillStyle = '#3B2D55'; ctx.beginPath(); ctx.arc(wx, wy, wr + .06, 0, Math.PI); ctx.fill();
        ctx.fillStyle = '#2C2148'; ctx.beginPath(); ctx.arc(wx, wy, wr, 0, TAU); ctx.fill();
        ctx.fillStyle = '#D9D2E6'; ctx.beginPath(); ctx.arc(wx, wy, wr * .5, 0, TAU); ctx.fill();
        ctx.strokeStyle = '#8A7FA6'; ctx.lineWidth = .035; ctx.beginPath();
        for (let i = 0; i < 4; i++) { const a = wa + i * Math.PI / 2; ctx.moveTo(wx, wy); ctx.lineTo(wx + Math.cos(a) * wr * .45, wy + Math.sin(a) * wr * .45); }
        ctx.stroke();
      }
      // 尾气
      if (t > 7.6) for (let i = 0; i < 4; i++) {
        const lt = ((t - 7.6) * 1.3 + i * .25) % 1, a = (1 - lt) * .35;
        ctx.fillStyle = `rgba(235,225,245,${a})`; ctx.beginPath(); ctx.arc(-3.75 - lt * .7, 1.05 + lt * .35, .08 + lt * .18, 0, TAU); ctx.fill();
      }
      ctx.restore();
    }

    function drawLamp(x) {
      world();
      ctx.strokeStyle = '#3B2D55'; ctx.fillStyle = '#4A3A68'; ctx.lineWidth = .06; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, 3.4); ctx.quadraticCurveTo(x, 3.62, x + .25, 3.6); ctx.lineTo(x + .6, 3.55); ctx.stroke();
      ctx.beginPath(); rr(ctx, x - .1, 0, .2, .2, .04); ctx.fill();
      ctx.beginPath(); ctx.moveTo(x + .4, 3.6); ctx.lineTo(x + .78, 3.6); ctx.lineTo(x + .7, 3.45); ctx.lineTo(x + .48, 3.45); ctx.closePath(); ctx.fill();
      ctx.fillStyle = lampOn > .5 ? '#FFF0C2' : '#B9A9C9'; ctx.beginPath(); ctx.ellipse(x + .59, 3.43, .1, .04, 0, 0, TAU); ctx.fill();
    }

    function drawSign(x) {
      world();
      ctx.strokeStyle = '#2C2148'; ctx.lineWidth = .028;
      ctx.fillStyle = '#C8CFE0'; ctx.beginPath(); ctx.rect(x - .035, 0, .07, 2.0); ctx.fill(); ctx.stroke();
      // 时刻表小牌（只有色块，没有字）
      ctx.fillStyle = '#F4EEDC'; ctx.beginPath(); rr(ctx, x - .2, 1.25, .4, .46, .04); ctx.fill(); ctx.stroke();
      ctx.fillStyle = '#9C8FB8'; for (let i = 0; i < 4; i++) ctx.fillRect(x - .14, 1.6 - i * .1, i % 2 ? .2 : .28, .035);
      // 圆牌：公交小图标
      const sw = Math.sin(t * 1.3) * .015 + imp(5.55, .09, 6, 26);
      ctx.save(); ctx.translate(x, 2.0); ctx.rotate(sw);
      ctx.fillStyle = '#3F7FD9'; ctx.beginPath(); ctx.arc(0, .22, .27, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = .02; ctx.beginPath(); ctx.arc(0, .22, .23, 0, TAU); ctx.stroke();
      ctx.fillStyle = '#fff'; ctx.beginPath(); rr(ctx, -.13, .14, .26, .19, .045); ctx.fill();
      ctx.fillStyle = '#3F7FD9'; ctx.fillRect(-.1, .24, .09, .06); ctx.fillRect(.01, .24, .09, .06);
      ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(-.075, .12, .035, 0, TAU); ctx.arc(.075, .12, .035, 0, TAU); ctx.fill();
      ctx.restore();
    }

    function drawPebble() {
      world();
      let x = .42, y = .04, a = 0;
      if (t > 5.3 && t < 5.55) { const p = inv(5.3, 5.55, t); x = lerp(.42, .93, p); y = lerp(.04, .6, p) + .25 * 4 * p * (1 - p); a = p * 6; }
      else if (t >= 5.55 && t < 6.0) { const p = inv(5.55, 6.0, t); x = lerp(.93, .02, p); y = lerp(.6, 1.08, p) + .8 * 4 * p * (1 - p); a = 6 - p * 8; }
      else if (t >= 6.0 && t < 7.55) { x = M.x + .02; y = M.y + (M.wet ? 1.06 - .05 * M.wet : 1.06) * M.sy + .02; a = -2; }
      else if (t >= 7.55 && t < 8.05) { const p = inv(7.55, 8.05, t); x = lerp(.02, -.55, p); y = lerp(1.06 + .5, .04, p) + .3 * Math.sin(Math.PI * p); a = -2 - p * 7; if (y < .04) y = .04; }
      else if (t >= 8.05) { x = -.55; y = .04; a = -9; }
      if (M.inBus && t < 8.22) {}
      ctx.save(); ctx.translate(x, y); ctx.rotate(a);
      ctx.fillStyle = '#A9A0BC'; ctx.strokeStyle = '#2C2148'; ctx.lineWidth = .02;
      ctx.beginPath(); ctx.ellipse(0, 0, .06, .045, 0, 0, TAU); ctx.fill(); ctx.stroke();
      ctx.fillStyle = 'rgba(255,255,255,.5)'; ctx.beginPath(); ctx.arc(-.02, .015, .014, 0, TAU); ctx.fill();
      ctx.restore();
    }

    function drawFx() {
      world();
      ctx.lineCap = 'round';
      // 叹气的一团白气
      if (t > 3.4 && t < 4.3) {
        const p = inv(3.4, 4.3, t);
        for (let i = 0; i < 3; i++) {
          const q = clamp(p * 1.4 - i * .18), a = Math.sin(Math.PI * q) * .85;
          if (q <= 0) continue;
          ctx.fillStyle = `rgba(255,255,255,${a})`; ctx.beginPath(); ctx.arc(M.x - .12 - q * .55 - i * .05, .42 - q * .12 + i * .04, .05 + q * .09 - i * .01, 0, TAU); ctx.fill();
        }
      }
      // 无聊的“……”小泡泡
      if (t > 4.3 && t < 5.15) {
        const a = Math.min(smooth(4.3, 4.45, t), 1 - smooth(5.0, 5.15, t)), bx = -.5, by = 1.42;
        ctx.fillStyle = `rgba(255,255,255,${a * .95})`; ctx.strokeStyle = `rgba(44,33,72,${a})`; ctx.lineWidth = .022;
        for (const [x, y, r] of [[-.2, 1.05, .035], [-.32, 1.18, .05]]) { ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); ctx.stroke(); }
        ctx.beginPath(); ctx.ellipse(bx, by, .3, .17, 0, 0, TAU); ctx.fill(); ctx.stroke();
        ctx.fillStyle = `rgba(44,33,72,${a})`;
        for (let i = 0; i < 3; i++) if (t > 4.45 + i * .15) { ctx.beginPath(); ctx.arc(bx - .12 + i * .12, by + .015 * Math.sin(t * 9 + i), .03, 0, TAU); ctx.fill(); }
      }
      // 被砸头：冒小星星
      if (t > 6.0 && t < 6.5) {
        const p = inv(6.0, 6.5, t);
        ctx.fillStyle = `rgba(255,230,120,${1 - p})`;
        for (let i = 0; i < 3; i++) { const a = t * 7 + i * TAU / 3; star4(M.x + Math.cos(a) * .32, 1.18 + Math.sin(a) * .08, .06); }
      }
      // 车灯照来：头顶三道惊讶线
      if (t > 7.05 && t < 7.45) {
        const p = inv(7.05, 7.45, t), a = Math.sin(Math.PI * p);
        ctx.strokeStyle = `rgba(255,248,220,${a})`; ctx.lineWidth = .035;
        for (const ang of [-.5, 0, .5]) { const c = Math.PI / 2 + ang, r0 = .72 + p * .1; ctx.beginPath(); ctx.moveTo(M.x + Math.cos(c) * r0, M.y + .5 + Math.sin(c) * r0); ctx.lineTo(M.x + Math.cos(c) * (r0 + .18), M.y + .5 + Math.sin(c) * (r0 + .18)); ctx.stroke(); }
      }
      // 盼车时的小闪光
      if (t > 7.5 && t < 8.7) {
        for (let i = 0; i < 4; i++) {
          const lt = ((t - 7.5) * 1.6 + i * .27) % 1, a = Math.sin(Math.PI * lt);
          ctx.fillStyle = `rgba(255,240,170,${a})`; star4(M.x + [-.6, .6, -.5, .55][i], M.y + .6 + [.3, .5, .8, .1][i] + lt * .15, .05 + .03 * a);
        }
      }
      // 车窗里飘出的小爱心
      if (t > 9.2) {
        const bx = Math.max(0, busX);
        for (let i = 0; i < 4; i++) {
          const lt = ((t - 9.2) * .9 - i * .22); if (lt <= 0) continue;
          const q = lt % 1.2, a = clamp(1 - q / 1.2) * Math.min(1, q * 6);
          const x = bx - .9 + Math.sin(q * 5 + i) * .15 + (i - 1.5) * .12, y = 2.95 + q * .9;
          ctx.fillStyle = `rgba(255,120,160,${a})`; heart(x, y, .07 + .02 * i);
        }
      }
      // 飘落的叶子（无聊段多一些）
      for (const lf of s.leaves) {
        const lt = (t + lf.t0) % 10 * lf.sp;
        const x = lf.x0 - lt * 1.1 + Math.sin(lt * 3 + lf.p) * .3, y = 3.6 - lt * 1.5;
        if (y < -.1) continue;
        if (t >= 6.0 && rain > .5) continue;                 // 下大雨就不飘叶子了
        ctx.save(); ctx.translate(x, y); ctx.rotate(Math.sin(t * 2 + lf.p) * 1.2);
        ctx.fillStyle = lf.c; ctx.beginPath(); ctx.ellipse(0, 0, .07, .035, 0, 0, TAU); ctx.fill(); ctx.restore();
      }
    }

    function drawRain() {
      // 雨丝：屏幕空间里斜着落下，密度跟着 rain 变
      screen();
      const len = SHORT * .055, n = Math.floor(260 * rain), dx = len * .22;
      ctx.lineCap = 'round';
      for (let i = 0; i < n; i++) {
        const near = hash1(i * 7 + 3) < .15, v = (near ? 2.6 : 1.8) + hash1(i * 13 + 1) * .6;
        const ph = (t * v + hash1(i * 31 + 5)) % 1;
        const x = hash1(i * 17 + 9) * (W + len) - dx * ph * 3, y = ph * (H + len * 2) - len;
        ctx.strokeStyle = near ? 'rgba(225,236,255,.7)' : 'rgba(205,218,252,.5)';
        ctx.lineWidth = (near ? 3 : 1.6) * SHORT / 1080;
        const L = near ? len * 1.6 : len;
        ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x - dx * (L / len), y + L); ctx.stroke();
      }
      // 地上溅起的水花
      world();
      const x0 = cam[0] - W / 2 / sc, ww = W / sc;
      ctx.lineWidth = .012;
      for (let i = 0; i < Math.floor(70 * rain); i++) {
        const per = .45 + hash1(i * 5 + 2) * .3, cyc = Math.floor((t + hash1(i) * per) / per), q = ((t + hash1(i) * per) % per) / per;
        const x = x0 + hash1(i * 101 + cyc * 7) * ww, y = -1.8 + hash1(i * 53 + cyc * 3) * 2.05;
        if (y > .28 && y < .45) continue;
        ctx.strokeStyle = `rgba(225,235,255,${.6 * (1 - q)})`;
        ctx.beginPath(); ctx.ellipse(x, y, .02 + q * .09, (.02 + q * .09) * .3, 0, 0, TAU); ctx.stroke();
        if (q < .4) { ctx.fillStyle = `rgba(225,235,255,${.7 * (1 - q / .4)})`; for (const sd of [-1, 1]) { ctx.beginPath(); ctx.arc(x + sd * q * .15, y + .05 + q * .12 - q * q * .4, .012, 0, TAU); ctx.fill(); } }
      }
      // 水洼里一圈圈涟漪
      ctx.save(); ctx.beginPath(); ctx.ellipse(-.75, -.95, .75, .16, 0, 0, TAU); ctx.clip();
      for (let i = 0; i < 5; i++) { const q = (t * 1.4 + i * .23) % 1, x = -.75 + (hash1(i + Math.floor(t * 1.4 + i * .23) * 9) - .5) * 1.1; ctx.strokeStyle = `rgba(255,255,255,${.5 * (1 - q) * rain})`; ctx.beginPath(); ctx.ellipse(x, -.95, q * .2, q * .05, 0, 0, TAU); ctx.stroke(); }
      ctx.restore();
      // 车窗玻璃上的水珠往下淌
      if (busX > -20) {
        const bx = busX;
        for (let i = 0; i < 26; i++) {
          const wi = i % 4, wx0 = [-3.38, -2.36, -1.34, .6][wi], ww2 = wi === 3 ? 1.6 : .86;
          const q = (t * (.25 + hash1(i * 3) * .3) + hash1(i * 11)) % 1;
          const x = bx + wx0 + .05 + hash1(i * 19) * (ww2 - .1), y = 2.82 - q * .85;
          ctx.fillStyle = 'rgba(235,245,255,.6)'; ctx.beginPath(); ctx.ellipse(x, y, .016, .022, 0, 0, TAU); ctx.fill();
          ctx.strokeStyle = 'rgba(235,245,255,.25)'; ctx.lineWidth = .008; ctx.beginPath(); ctx.moveTo(x, y + .02); ctx.lineTo(x, Math.min(2.84, y + .02 + q * .25)); ctx.stroke();
        }
      }
    }

    function heart(x, y, r) {
      ctx.beginPath(); ctx.moveTo(x, y - r);
      ctx.bezierCurveTo(x - r * 1.6, y + r * .2, x - r * .6, y + r * 1.3, x, y + r * .5);
      ctx.bezierCurveTo(x + r * .6, y + r * 1.3, x + r * 1.6, y + r * .2, x, y - r);
      ctx.fill();
    }
  }
});
