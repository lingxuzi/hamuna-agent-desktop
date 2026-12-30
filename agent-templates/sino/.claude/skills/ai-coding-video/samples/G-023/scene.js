// G-023 水果拟人小剧场：先生成两个拟人水果的定妆图，三个镜头都拿它当参考图生成，角色长得一样；中间那个镜头图生视频；代码照一张三镜头的分镜表编排——镜头的切点取旁白说到「阿蕉」「雨停」的时刻，静帧做缓慢推拉、代码画雨丝，镜头一开始给角色挂名牌，「一起走吧！」不对口型、做成阿蕉头顶的对话气泡，旁白逐句出字幕，片尾落片名；横屏正片铺满画面，竖屏正片占上面大半、下面一块留给大字幕
// 素材：生图 4 张（定妆图 1、镜头 2）、生视频 1 段（5 秒）、语音合成旁白（公开音色）；配乐 CC0。雨丝、名牌、气泡、片名都是 Canvas 2D 画的
scene({
  id: 'G-023', name: '水果拟人小剧场', dur: 13, still: 6.9,
  fonts: ["900 40px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "400 40px 'Noto Sans SC'"],
  text: '下雨啦小莓没有带伞只好躲在蘑菇下面阿蕉举着一片大荷叶走过来一起走吧雨停的时候外面挂起了一道彩虹荷叶伞水果小剧场第集草莓香蕉',
  async init() {
    const A = await loadAssets();
    const cut1 = cueTime(A, '阿蕉', 4.1), cut2 = cueTime(A, '雨停', 7.6), say = cueTime(A, '一起', 6.6);
    return { A, cut1, cut2, say, rain: await loadImage('rain.jpg'), rainbow: await loadImage('rainbow.jpg'), v: await loadVideo('leaf.mp4') };
  },
  async draw(ctx, t, s) {
    const u = SHORT / 1080, INK = '#3b2a22', CREAM = '#fff7ec';
    const k = t < s.cut1 ? 0 : t < s.cut2 ? 1 : 2, t0 = [0, s.cut1, s.cut2][k], t1 = [s.cut1, s.cut2, 13][k], lt = t - t0, sd = t1 - t0;
    // 正片：横屏铺满；竖屏 4:5，上面留片头、下面留字幕
    const FX = 0, FY = LAND ? 0 : 170 * u, FW = W, FH = LAND ? H : 1350 * u;
    ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H);
    // 素材是方图：横屏只裁得下一半多高度，fy 按每个镜头角色的位置取；彩虹那镜从彩虹慢慢摇到两个角色
    let src, zoom = 1, fx = .5, fy = .5;
    if (k === 1) { await s.v.at(clamp(lt * (s.v.dur - .1) / sd, 0, s.v.dur - .05)); src = s.v.el; zoom = 1.01; fy = LAND ? lerp(.26, .46, eInOutCubic(inv(.1, 1.1, lt))) : .5; }
    else if (k === 0) { src = s.rain; zoom = lerp(1.1, 1.0, eInOutCubic(lt / sd)); fx = LAND ? .4 : .3; fy = LAND ? .68 : .6; }
    else { src = s.rainbow; zoom = lerp(1.0, 1.05, eInOutCubic(lt / sd)); fx = LAND ? .5 : .38; fy = LAND ? lerp(0, .66, eInOutCubic(inv(.35, 1.6, lt))) : .5; }
    ctx.save(); ctx.beginPath(); ctx.rect(FX, FY, FW, FH); ctx.clip();
    drawCover(ctx, src, FX, FY, FW, FH, { zoom, fx, fy });
    if (k < 2) {                                            // 代码画的雨丝（镜 2 末尾雨渐小）
      const n = LAND ? 170 : 120, fall = k === 1 ? 1 - .7 * inv(sd - 1, sd, lt) : 1;
      ctx.strokeStyle = 'rgba(255,255,255,.5)'; ctx.lineWidth = 2 * u; ctx.beginPath();
      for (let i = 0; i < n * fall; i++) {
        const x = FX + hash1(i) * FW, sp = .9 + hash1(i + 99) * .6, y = FY + ((hash1(i + 7) + t * sp) % 1) * (FH + 80 * u) - 40 * u;
        ctx.moveTo(x, y); ctx.lineTo(x - 8 * u, y + 34 * u);
      }
      ctx.stroke();
    }
    if (LAND) { const g = ctx.createLinearGradient(0, H * .72, 0, H); g.addColorStop(0, 'rgba(30,18,10,0)'); g.addColorStop(1, 'rgba(30,18,10,.55)'); ctx.fillStyle = g; ctx.fillRect(0, H * .72, W, H * .28); }
    // 片头 0.4 秒淡入；切镜头时闪一下白
    const fl = Math.max((1 - inv(0, .4, t)) * .6, k ? (1 - inv(t0, t0 + .25, t)) * .8 : 0);
    if (fl > 0) { ctx.fillStyle = `rgba(255,255,255,${fl})`; ctx.fillRect(FX, FY, FW, FH); }
    ctx.restore();
    // 名牌：镜头开始时挂上。位置按素材里的坐标（0–1）给，跟着裁切走
    const dw = Math.max(FW, FH) * zoom, at = (x, y) => [FX + (FW - dw) * fx + x * dw, FY + (FH - dw) * fy + y * dw];
    const tag = (txt, x, y, col, t0) => {      // 竖屏挂在头顶；横屏画面矮，挂在身旁、不带尖角
      const a = eOutBack(inv(t0, t0 + .4, t)) * (1 - inv(t0 + 1.8, t0 + 2.1, t)); if (a <= 0) return;
      ctx.save(); ctx.translate(...at(x, y)); ctx.scale(a, a);
      ctx.font = `700 ${42 * u}px 'Noto Sans SC'`; const tw = ctx.measureText(txt).width + 48 * u;
      ctx.fillStyle = col; rr(ctx, -tw / 2, -70 * u, tw, 70 * u, 35 * u); ctx.fill();
      if (!LAND) { ctx.beginPath(); ctx.moveTo(-12 * u, -1); ctx.lineTo(12 * u, -1); ctx.lineTo(0, 17 * u); ctx.fill(); }
      ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 0, -34 * u); ctx.restore();
    };
    if (k === 0) tag('小莓 · 草莓', LAND ? .64 : .37, LAND ? .43 : .3, '#e0483e', .6);
    if (k === 1) { tag('小莓', LAND ? .13 : .36, LAND ? .5 : .33, '#e0483e', s.cut1 + .1); tag('阿蕉 · 香蕉', LAND ? .895 : .68, LAND ? .42 : .16, '#c98f0c', s.cut1 + .3); }
    // 台词气泡：不对口型，从阿蕉旁边冒出来，尖角指着它
    const ba = eOutBack(inv(s.say - .1, s.say + .25, t)) * (1 - inv(s.cut2 - .2, s.cut2, t));
    if (ba > 0) {
      const [bx, by] = LAND ? [W * .875, H * .2] : [W * .36, FY + FH * .13], [mx, my] = at(LAND ? .765 : .6, LAND ? .43 : .24);
      ctx.save(); ctx.translate(bx, by); ctx.scale(ba, ba);
      ctx.font = `900 ${64 * u}px 'Noto Sans SC'`; const tw = ctx.measureText('一起走吧！').width + 70 * u, hh = 66 * u, ang = Math.atan2(my - by, mx - bx), nx = -Math.sin(ang) * 26 * u, ny = Math.cos(ang) * 26 * u;
      const rx = Math.cos(ang) * tw * .3, ry = Math.sin(ang) * hh * .6;
      const tail = () => { ctx.beginPath(); ctx.moveTo(rx + nx, ry + ny); ctx.lineTo(mx - bx, my - by); ctx.lineTo(rx - nx, ry - ny); };
      ctx.fillStyle = '#fff'; ctx.strokeStyle = INK; ctx.lineWidth = 10 * u; ctx.lineJoin = 'round';
      tail(); ctx.stroke(); rr(ctx, -tw / 2, -hh, tw, hh * 2, hh); ctx.stroke(); ctx.fill(); tail(); ctx.fill();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK; ctx.fillText('一起走吧！', 8 * u, 2 * u); ctx.restore();
    }
    // 旁白字幕（台词那句由气泡代替）
    const ea = eOutCubic(inv(11.5, 12.0, t)), c = cueAt(s.A, t);
    if (c && !c.text.startsWith('一起') && ea <= 0) {
      if (LAND) { if (k < 2 || lt > 1.15) caption(ctx, c.text, { size: 56, color: '#fff', bg: null, stroke: 'rgba(59,30,16,.9)', weight: 900, y: H - 64 * u }); }      // 彩虹那镜等摇到角色全脸再出字幕，不压脸
      else c.text.split(/(?<=，)(?=.{10})/).forEach((l, i, a) => caption(ctx, l, { size: 66, color: INK, bg: null, weight: 900, maxW: W - 80 * u, y: (1755 + (i - (a.length - 1) / 2) * 94) * u }));      // 长句在逗号处断行
    }
    // 竖屏片头；片尾片名：横屏落在画面下沿，竖屏落在下面的字幕区，都不挡脸
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if (!LAND) { ctx.fillStyle = INK; ctx.font = `900 ${58 * u}px 'Noto Sans SC'`; ctx.fillText('水果小剧场', W / 2, 98 * u); }
    if (ea > 0) {
      const y = (LAND ? H - 150 * u : 1660 * u) + (1 - ea) * 30 * u;
      ctx.globalAlpha = ea; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(59,30,16,.9)'; ctx.fillStyle = LAND ? '#fff' : INK;
      ctx.font = `900 ${(LAND ? 120 : 150) * u}px 'Noto Sans SC'`; if (LAND) { ctx.lineWidth = 18 * u; ctx.strokeText('荷叶伞', W / 2, y); } ctx.fillText('荷叶伞', W / 2, y);
      ctx.font = `700 ${(LAND ? 40 : 46) * u}px 'Noto Sans SC'`; const sub = LAND ? '水果小剧场 · 第 1 集' : '第 1 集'; if (LAND) { ctx.lineWidth = 9 * u; ctx.strokeText(sub, W / 2, y + 98 * u); } ctx.fillText(sub, W / 2, y + (LAND ? 98 : 120) * u); ctx.globalAlpha = 1;
    }
    ctx.font = `400 ${(LAND ? 20 : 24) * u}px 'Noto Sans SC'`; ctx.fillStyle = LAND ? 'rgba(255,255,255,.75)' : 'rgba(59,42,34,.6)'; ctx.textAlign = 'right'; ctx.textBaseline = 'alphabetic';
    ctx.fillText(credits(s.A), W - 30 * u, H - 22 * u);
  }
});
