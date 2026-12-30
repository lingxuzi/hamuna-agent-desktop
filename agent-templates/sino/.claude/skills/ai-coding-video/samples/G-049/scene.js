// 四段生成视频（含原声对白）加两张同一对角色的生成剧照，代码按分镜表剪辑、推镜，画电梯门开合、牌子上的字、彩纸和字幕。
// G-049 小短剧《电梯里的误会》：早上的写字楼电梯，男生把抱纸箱的新总监当成了被裁员的人。素材见 assets.json。
scene({
  id: 'G-049',
  name: '小短剧《电梯里的误会》',
  dur: 25,
  still: 17.2,
  fonts: ['Noto Sans SC', 'Noto Serif SC'],
  text: '电梯里的误会早上写字楼的别难过，下一家会更好。我今天……第一天上班欢迎新总监完',

  async init() {
    const [wide, man, woman, box, door, frozen] = await Promise.all([
      loadVideo('v_wide.mp4'), loadVideo('v_man.mp4'), loadVideo('v_woman.mp4'),
      loadImage('k_box.jpg'), loadImage('k_door.jpg'), loadVideo('v_frozen.mp4'),
    ]);
    // 拉丝不锈钢门板：竖向细纹 + 上下明暗 + 一道暖色反光，在 init 里画一次
    const steel = mk(480, 920), g = steel.getContext('2d');
    const lg = g.createLinearGradient(0, 0, 0, 920);
    lg.addColorStop(0, '#a89a86'); lg.addColorStop(.28, '#8e8579'); lg.addColorStop(.62, '#625d57'); lg.addColorStop(1, '#3a3733');
    g.fillStyle = lg; g.fillRect(0, 0, 480, 920);
    const R = mulberry32(49);
    g.filter = 'blur(0.7px)';
    for (let i = 0; i < 1400; i++) {
      const x = R() * 480, a = R() * .022;
      g.fillStyle = R() < .5 ? `rgba(255,255,255,${a})` : `rgba(30,28,26,${a})`;
      g.fillRect(x, R() * 300 - 150, .5 + R() * 1.2, 500 + R() * 900);
    }
    g.filter = 'none';
    for (const [c, w, a] of [[.3, .18, .13], [.7, .1, .07]]) {             // 两道柔和的竖向反光
      const sh = g.createLinearGradient(480 * (c - w), 0, 480 * (c + w), 0);
      sh.addColorStop(0, 'rgba(255,238,212,0)'); sh.addColorStop(.5, `rgba(255,238,212,${a})`); sh.addColorStop(1, 'rgba(255,238,212,0)');
      g.fillStyle = sh; g.fillRect(0, 0, 480, 920);
    }
    // 彩纸：每片的出发时刻、位置、速度、颜色都由种子定
    const C = mulberry32(7), cols = ['#E53935', '#FFC233', '#FFFFFF', '#26A69A', '#F06292', '#7E57C2'];
    const conf = Array.from({ length: 90 }, () => ({
      x: C(), t: C() * 1.2, v: .22 + C() * .16, sw: C() * TAU, sa: .015 + C() * .03,
      r: C() * TAU, rv: (C() - .5) * 10, f: 2 + C() * 5, c: cols[Math.floor(C() * cols.length)], k: .7 + C() * .6,
    }));
    return { wide, man, woman, box, door, frozen, steel, conf };
  },

  async draw(ctx, t, s, f) {
    const V = (a, b) => LAND ? a : b;
    const sans = '"Noto Sans SC", sans-serif', serif = '"Noto Serif SC", serif';

    // 取景：把源画面（w×h）铺满画布，zoom 推镜，fx/fy 是取景中心；返回源坐标 → 画布坐标的变换
    function view(w, h, zoom, fx, fy) {
      const k = Math.max(W / w, H / h) * zoom, vw = W / k, vh = H / k;
      const x0 = clamp(fx * w - vw / 2, 0, w - vw), y0 = clamp(fy * h - vh / 2, 0, h - vh);
      return { k, x0, y0 };
    }
    function enter(v) { ctx.save(); ctx.translate(-v.x0 * v.k, -v.y0 * v.k); ctx.scale(v.k, v.k); }
    async function frameOf(vid, lt, off) { return videoAt(vid, lt + off); }

    // 电梯门：在源坐标里画，左右两扇从门洞两边滑动；p=0 全关，p=1 全开；clip 回调可再挖掉前景人物
    function doors(x0, x1, p, cutout) {
      const half = (x1 - x0) / 2, mid = x0 + half;
      ctx.save();
      ctx.beginPath(); ctx.rect(x0, -10, x1 - x0, 1000);
      if (cutout) cutout(ctx);
      ctx.clip('evenodd');
      for (const side of [-1, 1]) {
        const a = side < 0 ? x0 - half * p : mid + half * p;
        ctx.drawImage(s.steel, a, -10, half, 1000);
        const eg = ctx.createLinearGradient(a, 0, a + half, 0);           // 门缝处暗、外侧稍亮
        eg.addColorStop(side < 0 ? 1 : 0, 'rgba(20,18,16,.45)'); eg.addColorStop(side < 0 ? .93 : .07, 'rgba(20,18,16,0)');
        ctx.fillStyle = eg; ctx.fillRect(a, -10, half, 1000);
      }
      if (p > 0 && p < 1) {                                               // 门缝里透出的光
        const gw = half * 2 * p;
        const gl = ctx.createLinearGradient(mid - gw / 2 - 60, 0, mid + gw / 2 + 60, 0);
        gl.addColorStop(0, 'rgba(255,250,240,0)'); gl.addColorStop(.5, `rgba(255,250,240,${.35 * (1 - p)})`); gl.addColorStop(1, 'rgba(255,250,240,0)');
        ctx.fillStyle = gl; ctx.fillRect(mid - gw / 2 - 60, -10, gw + 120, 1000);
      }
      ctx.restore();
    }

    function subtitle(text, a) {
      if (!text || a <= 0) return;
      ctx.save(); ctx.globalAlpha = a;
      const size = Math.round(V(H * .056, W * .058));
      ctx.font = `600 ${size}px ${sans}`;
      ctx.textAlign = 'center'; ctx.textBaseline = 'alphabetic';
      const y = V(H * .9, H * .79);
      ctx.lineJoin = 'round'; ctx.lineWidth = size * .16; ctx.strokeStyle = 'rgba(0,0,0,.75)';
      ctx.shadowColor = 'rgba(0,0,0,.5)'; ctx.shadowBlur = size * .3;
      ctx.strokeText(text, W / 2, y);
      ctx.shadowBlur = 0; ctx.fillStyle = '#FFFFFF'; ctx.fillText(text, W / 2, y);
      ctx.restore();
    }

    ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H);

    // ---------- 分镜 1（0–4.4）：两人同乘，男生偷瞄纸箱 ----------
    if (t < 4.4) {
      const el = await frameOf(s.wide, t, 0);
      const fx = LAND ? .5 : keyAt([[0, .37], [.9, .37], [1.9, .6], [3.4, .6], [4.4, .55]], t);
      const v = view(s.wide.w, s.wide.h, LAND ? 1 + t * .008 : 1.02, fx, .5);
      enter(v); ctx.drawImage(el, 0, 0, s.wide.w, s.wide.h); ctx.restore();
      // 片名
      const a = smooth(.15, .6, t) * (1 - smooth(3.4, 3.9, t));
      if (a > 0) {
        // 横屏片名在顶上（头顶的空墙）；竖屏镜头会摇到男生脸上，片名放到下三分之一（裤腿处）
        const dark = `rgba(10,8,6,${.55 * a})`, clear = 'rgba(10,8,6,0)';
        const tg = LAND ? ctx.createLinearGradient(0, 0, 0, H * .36) : ctx.createLinearGradient(0, H, 0, H * .66);
        tg.addColorStop(0, dark); tg.addColorStop(1, clear);
        ctx.fillStyle = tg; ctx.fillRect(0, LAND ? 0 : H * .66, W, LAND ? H * .36 : H * .34);
        ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center';
        const ts = Math.round(V(H * .085, W * .1));
        ctx.font = `900 ${ts}px ${serif}`; ctx.fillStyle = '#FFF6E8';
        ctx.shadowColor = 'rgba(0,0,0,.6)'; ctx.shadowBlur = ts * .25;
        const ty = V(H * .15, H * .895) + (1 - eOutCubic(smooth(.15, .9, t))) * ts * .3;
        ctx.letterSpacing = `${ts * .08}px`;
        ctx.fillText('电梯里的误会', W / 2, ty);
        ctx.letterSpacing = '0px';
        ctx.font = `500 ${Math.round(ts * .4)}px ${sans}`; ctx.fillStyle = 'rgba(255,246,232,.9)';
        if (LAND) ctx.fillText('早上 · 写字楼的电梯', W / 2, ty + ts * .78);
        ctx.restore();
      }
      if (t < .3) { ctx.fillStyle = `rgba(0,0,0,${1 - t / .3})`; ctx.fillRect(0, 0, W, H); }
    }

    // ---------- 分镜 2（4.4–6.6）：他看见的——箱子里的绿萝和相框 ----------
    else if (t < 6.6) {
      const lt = t - 4.4, p = lt / 2.2;
      const v = view(s.box.width, s.box.height, lerp(1.04, 1.18, eInOutCubic(p)), V(lerp(.45, .4, p), .4), lerp(.5, .4, p));
      enter(v); ctx.drawImage(s.box, 0, 0); ctx.restore();
    }

    // ---------- 分镜 3（6.6–10.4）：男生小心地安慰 ----------
    else if (t < 10.4) {
      const lt = t - 6.6;
      const el = await frameOf(s.man, lt, .5);
      const v = view(s.man.w, s.man.h, 1 + lt * .012, V(.5, .48), .45);
      enter(v); ctx.drawImage(el, 0, 0, s.man.w, s.man.h); ctx.restore();
      subtitle('别难过，下一家会更好。', smooth(6.95, 7.05, t) * (1 - smooth(9.7, 9.85, t)));
    }

    // ---------- 分镜 4（10.4–14.6）：女生愣了一下 ----------
    else if (t < 14.6) {
      const lt = t - 10.4;
      const el = await frameOf(s.woman, lt, .3);
      const v = view(s.woman.w, s.woman.h, 1 + lt * .012, V(.5, .49), .45);
      enter(v); ctx.drawImage(el, 0, 0, s.woman.w, s.woman.h); ctx.restore();
      subtitle('我今天……', smooth(11.0, 11.1, t) * (1 - smooth(12.6, 12.7, t)));
      subtitle('我今天第一天上班。', smooth(12.7, 12.8, t) * (1 - smooth(14.35, 14.5, t)));
    }

    // ---------- 分镜 5（14.6–19.6）：门开了，同事举牌欢迎 ----------
    else if (t < 19.6) {
      const lt = t - 14.6;
      const z = LAND ? lerp(1, 1.12, eInOutCubic(lt / 5)) : lerp(1, 1.06, eInOutCubic(lt / 5));
      const v = view(s.door.width, s.door.height, z, .505, .55);
      enter(v);
      ctx.drawImage(s.door, 0, 0);
      // 牌子上的字：贴着牌面，乘色混合吃进纸面的明暗
      ctx.save();
      ctx.translate(775, 566); ctx.rotate(-.011);
      ctx.globalCompositeOperation = 'multiply';
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.font = `900 76px ${sans}`; ctx.fillStyle = '#C81E2B';
      ctx.fillText('欢迎新总监', 0, -6);
      ctx.strokeStyle = '#E0A21B'; ctx.lineWidth = 7; ctx.lineCap = 'round';
      ctx.beginPath(); ctx.moveTo(-150, 52); ctx.quadraticCurveTo(0, 66, 150, 50); ctx.stroke();
      ctx.fillStyle = '#E0A21B';
      for (const [x, y, r] of [[-192, -62, 9], [190, -60, 9], [-200, 60, 6], [198, 58, 6]]) {
        ctx.beginPath();
        for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5 - Math.PI / 2, rr2 = i % 2 ? r * .45 : r; ctx.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); }
        ctx.fill();
      }
      ctx.restore();
      // 电梯门（挖掉左下前景的女生背影和纸箱）
      const p = eInOutCubic(inv(14.85, 16.05, t));
      if (p < 1) doors(355, 1207, p, c => {
        c.moveTo(0, 215); c.lineTo(300, 222); c.lineTo(338, 330); c.lineTo(350, 520); c.lineTo(372, 650);
        c.lineTo(418, 700); c.lineTo(392, 762); c.lineTo(645, 800); c.lineTo(645, 1000); c.lineTo(0, 1000); c.closePath();
      });
      ctx.restore();
      // 开门那一下的亮光
      const fl = smooth(14.95, 15.5, t) * (1 - smooth(15.5, 16.6, t));
      if (fl > 0) { ctx.fillStyle = `rgba(255,250,238,${.22 * fl})`; ctx.fillRect(0, 0, W, H); }
      // 彩纸
      const ct = t - 15.7;
      if (ct > 0) for (const c of s.conf) {
        const u = ct - c.t; if (u < 0) continue;
        const y = -SHORT * .05 + u * c.v * H, x = c.x * W + Math.sin(c.sw + u * c.f) * SHORT * c.sa;
        if (y > H * 1.05) continue;
        const sz = SHORT * .014 * c.k;
        ctx.save(); ctx.translate(x, y); ctx.rotate(c.r + u * c.rv);
        ctx.scale(Math.cos(u * c.f * 1.3), 1);
        ctx.fillStyle = c.c; ctx.globalAlpha = .92; ctx.fillRect(-sz / 2, -sz * .3, sz, sz * .6);
        ctx.restore();
      }
    }

    // ---------- 分镜 6（19.6–25）：男生愣住、眼睛越睁越大、挤出尴尬的笑，门在他面前关上 ----------
    else {
      const z = keyAt([[19.6, 1], [19.85, 1.1], [25, 1.24]], t, eOutCubic);
      const el = await frameOf(s.frozen, t - 19.6, 0);
      const v = view(s.frozen.w, s.frozen.h, z, .503, .33);
      enter(v);
      ctx.drawImage(el, 0, 0, s.frozen.w, s.frozen.h);
      const p = eInOutCubic(inv(23.0, 24.2, t));
      if (p > 0) doors(232, 1008, 1 - p);
      ctx.restore();
      // 门合上后，门上淡淡出片名
      const a = smooth(24.25, 24.85, t);
      if (a > 0) {
        ctx.save(); ctx.globalAlpha = a; ctx.textAlign = 'center';
        const ts = Math.round(V(H * .07, W * .085));
        ctx.font = `900 ${ts}px ${serif}`; ctx.fillStyle = 'rgba(28,24,20,.82)';
        ctx.shadowColor = 'rgba(255,240,220,.35)'; ctx.shadowOffsetY = ts * .03;
        ctx.letterSpacing = `${ts * .08}px`;
        ctx.fillText('电梯里的误会', W / 2 + ts * .04, H * .5 + (1 - a) * ts * .2);
        ctx.letterSpacing = '0px';
        ctx.restore();
      }
    }

    vignette(ctx, .32, .45);
    grain(ctx, f, .1);
  },
});
