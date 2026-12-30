// G-034 原创二维动漫连续叙事：《海风信使》——先展示原创角色三视图与表情设定表，再连续切入海滨石阶远景、海岸木桥追拍动漫视频与落日近景特写
// 素材：生图（角色设定表 + 远景帧 + 夕阳近景帧）；生视频（参考图生视频中景奔跑动画）；语音合成（少女公开音色独白）；配乐 CC0
scene({
  id: 'G-034',
  name: '原创二维动漫连续叙事',
  dur: 15,
  still: 6.8,
  dom: true,
  fonts: ['Noto Sans SC', 'Noto Serif SC', 'JetBrains Mono'],

  async init() {
    const sc = SHORT / 1080;
    const A = await loadAssets();
    const [imgSheet, imgWide, vidMid, imgClose] = await Promise.all([
      loadImage('char_sheet.jpg'),
      loadImage('shot1_wide.jpg'),
      loadVideo('shot2_mid.mp4'),
      loadImage('shot3_close.jpg'),
    ]);

    const voItem = A.items.find(it => it.kind === '语音合成') || {};
    const voAt = Number(voItem.at || 0.45);
    const voLines = (voItem.lines && voItem.lines.length)
      ? voItem.lines.map(l => ({ t0: voAt + l.t0, t1: voAt + l.t1, text: l.text }))
      : [
          { t0: 0.4, t1: 2.9, text: '系紧珊瑚红围巾，海风信使出发！' },
          { t0: 2.9, t1: 6.2, text: '沿着海滨石阶一路向下' },
          { t0: 6.2, t1: 10.6, text: '跃过洒满阳光的海岸木桥' },
          { t0: 10.6, t1: 14.6, text: '在日落之前，把这封迟到的约定送到你手里' },
        ];

    // 设定图四边羽化，和底色接得上
    const sheetSoft = document.createElement('canvas'), sw = sheetSoft.width = imgSheet.naturalWidth, sh = sheetSoft.height = imgSheet.naturalHeight, sx = sheetSoft.getContext('2d');
    sx.drawImage(imgSheet, 0, 0); sx.globalCompositeOperation = 'destination-in';
    for (const [x1, y1, f] of [[sw, 0, 14 / sw], [0, sh, 24 / sh]]) {
      const g = sx.createLinearGradient(0, 0, x1, y1); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(f, '#000'); g.addColorStop(1 - f, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)');
      sx.fillStyle = g; sx.fillRect(0, 0, sw, sh);
    }

    function drawCover(ctx, src, cw, ch, zoom, dx, dy, fx = 0.5, fy = 0.5) {
      const sw = src.videoWidth || src.naturalWidth || src.width || 1280;
      const sh = src.videoHeight || src.naturalHeight || src.height || 720;
      const scale = Math.max(cw / sw, ch / sh) * zoom;
      const dw = sw * scale, dh = sh * scale;
      ctx.drawImage(src, (cw - dw) * fx + dx, (ch - dh) * fy + dy, dw, dh);
    }

    STAGE.innerHTML = '';
    STAGE.style.background = 'linear-gradient(155deg, #10192c 0%, #1c2841 52%, #131c2e 100%)';
    STAGE.style.fontFamily = '"Noto Sans SC", sans-serif';
    STAGE.style.color = '#f8fafc';
    STAGE.style.overflow = 'hidden';

    // 主动漫视口（横屏全幅影院；竖屏大画框 + 下方字幕区）
    const viewBox = el('div', {
      style: {
        position: 'absolute',
        left: LAND ? '0' : `${26 * sc}px`,
        right: LAND ? '0' : `${26 * sc}px`,
        top: LAND ? '0' : `${126 * sc}px`,
        bottom: LAND ? '0' : `${340 * sc}px`,
        borderRadius: LAND ? '0' : `${22 * sc}px`,
        overflow: 'hidden',
        background: '#f5efe3',
        boxShadow: LAND ? 'none' : `0 ${26 * sc}px ${72 * sc}px rgba(0,0,0,0.58)`,
        border: LAND ? 'none' : '2px solid rgba(255,255,255,0.22)',
      },
    });

    const cw = LAND ? 1920 : 1028, ch = LAND ? 1080 : 1454;
    const can = el('canvas', {
      width: String(cw), height: String(ch),
      style: { width: '100%', height: '100%', display: 'block' },
    }, viewBox);
    const ctx = can.getContext('2d');

    // 开场角色名（0-2.85s，切镜前淡出），落在设定图的空白处
    const sheetOverlay = el('div', {
      style: {
        position: 'absolute', left: '47%', bottom: `${198 * sc}px`, display: LAND ? 'block' : 'none',
        color: '#1e325c', fontFamily: '"Noto Serif SC", serif', fontWeight: '900',
      },
    }, viewBox);
    el('div', { style: { fontSize: `${76 * sc}px`, lineHeight: '1.15' } }, sheetOverlay, '凪');
    el('div', { style: { fontSize: `${38 * sc}px`, color: '#d9483a' } }, sheetOverlay, '海风信使');
    // 竖屏的设定图没有空白，片名写在画框上面，片尾大片名出来时退场
    const topName = el('div', {
      style: { position: 'absolute', left: '0', right: '0', top: `${34 * sc}px`, textAlign: 'center', display: LAND ? 'none' : 'block', fontFamily: '"Noto Serif SC", serif', fontSize: `${52 * sc}px`, lineHeight: '1.3', fontWeight: '900', letterSpacing: '0.12em', color: '#fef3c7' },
    }, STAGE, '海风信使');

    // 中景漫画速度线 SVG（5.05-8.95s 奔跑跳跃镜头叠入）
    const speedSvg = el('svg:svg', {
      viewBox: '0 0 1280 720', preserveAspectRatio: 'xMidYMid slice',
      style: { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', opacity: '0' },
    }, viewBox);
    const speedLines = Array.from({ length: 22 }, (_, i) => {
      const ang = (i / 22) * Math.PI * 2;
      const r1 = 440 + (i % 3) * 55;
      const r2 = 860;
      const ln = el('svg:line', {
        x1: String(640 + Math.cos(ang) * r1), y1: String(360 + Math.sin(ang) * r1 * 0.62),
        x2: String(640 + Math.cos(ang) * r2), y2: String(360 + Math.sin(ang) * r2 * 0.62),
        stroke: 'rgba(255,255,255,0.72)', 'stroke-width': i % 3 === 0 ? '3.5' : '1.8', 'stroke-linecap': 'round',
      }, speedSvg);
      return { ln, ang, r1, r2, phase: i * 0.9 };
    });

    // 落日特写飘落光斑与花瓣 SVG（8.95-15.0s）
    const petalSvg = el('svg:svg', {
      viewBox: '0 0 1280 720', preserveAspectRatio: 'xMidYMid slice',
      style: { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', opacity: '0' },
    }, viewBox);
    const bg = el('svg:radialGradient', { id: 'g034bokeh' }, petalSvg);      // 光斑中间亮、边缘化开，不画成实心圆片
    [['0', 0.5], ['0.45', 0.22], ['1', 0]].forEach(([o, a]) => el('svg:stop', { offset: o, 'stop-color': `rgba(255,216,150,${a})` }, bg));
    const petals = Array.from({ length: 20 }, (_, i) => {
      const cx0 = (i * 173 + 90) % 1280;
      const cy0 = (i * 97) % 720;
      const isBokeh = i % 3 === 0;
      const node = el('svg:ellipse', {
        cx: String(cx0), cy: String(cy0),
        rx: isBokeh ? String(22 + (i % 4) * 10) : '15',
        ry: isBokeh ? String(22 + (i % 4) * 10) : '8',
        fill: isBokeh ? 'url(#g034bokeh)' : 'rgba(255, 176, 178, 0.9)', style: { mixBlendMode: isBokeh ? 'screen' : 'normal' },
      }, petalSvg);
      return { node, cx0, cy0, sx: -52 - (i % 4) * 18, sy: 34 + (i % 5) * 14, rot: i * 25 };
    });

    // 切镜白闪层
    const flash = el('div', {
      style: { position: 'absolute', inset: '0', background: '#fff7eb', opacity: '0', pointerEvents: 'none' },
    }, viewBox);

    // 片尾片名
    // 横屏落在画面下沿，竖屏落在下方字幕区；这时旁白已经念完，字幕让位
    const titleStamp = el('div', {
      style: {
        position: 'absolute', left: '0', right: '0', bottom: LAND ? '0' : `${54 * sc}px`, height: `${(LAND ? 330 : 250) * sc}px`,
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'flex-end', paddingBottom: `${(LAND ? 58 : 0) * sc}px`, boxSizing: 'border-box',
        background: LAND ? 'linear-gradient(180deg, rgba(40,14,24,0), rgba(40,14,24,0.72))' : 'none', opacity: '0', zIndex: '21',
      },
    });
    el('div', { style: { fontFamily: '"Noto Serif SC", serif', fontSize: `${(LAND ? 116 : 136) * sc}px`, lineHeight: '1.2', fontWeight: '900', color: '#fef3c7', letterSpacing: '0.12em', textIndent: '0.12em' } }, titleStamp, '海风信使');
    el('div', { style: { fontSize: `${(LAND ? 34 : 42) * sc}px`, fontWeight: '700', color: '#fcd34d', marginTop: `${8 * sc}px`, letterSpacing: '0.2em', textIndent: '0.2em' } }, titleStamp, '原创动画短片');

    // 底部动漫字幕条
    const capWrap = el('div', {
      style: {
        position: 'absolute',
        left: `${(LAND ? 88 : 34) * sc}px`,
        right: `${(LAND ? 88 : 34) * sc}px`,
        bottom: `${(LAND ? 44 : 60) * sc}px`,
        ...(LAND ? {} : { height: `${240 * sc}px`, justifyContent: 'center' }),
        display: 'flex', flexDirection: 'column', alignItems: 'center', gap: `${12 * sc}px`,
        zIndex: '20',
      },
    });
    const capPill = el('div', {
      style: {
        padding: `${12 * sc}px ${26 * sc}px`,
        borderRadius: `${14 * sc}px`,
        background: 'rgba(12, 18, 34, 0.80)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(255,255,255,0.18)',
        fontSize: `${(LAND ? 46 : 58) * sc}px`, fontWeight: '800',
        lineHeight: '1.38', textAlign: 'center', whiteSpace: 'pre-line', color: '#ffffff',
        boxShadow: `0 ${12 * sc}px ${32 * sc}px rgba(0,0,0,0.45)`,
      },
    }, capWrap, '');
    this.ctx = {
      imgSheet, sheetSoft, imgWide, vidMid, imgClose, ctx, cw, ch, drawCover,
      sheetOverlay, speedSvg, speedLines, petalSvg, petals, flash,
      titleStamp, topName, capPill, voLines,
    };
  },

  async draw(ctx, t) {
    const s = this.ctx;
    // 4 段分镜节拍：
    // 0.0 - 2.85s : 角色三视图设定表（横屏慢推，竖屏横移）
    // 2.85 - 5.05s: Cut 01 远景建立（海滨石阶）
    // 5.05 - 8.95s: Cut 02 中景追拍（海岸木桥奔跑视频 + 漫画速度线）
    // 8.95 - 15.0s: Cut 03 近景特写（落日微笑 + 飘落光斑与落版）
    const t1 = 2.85, t2 = 5.05, t3 = 8.95;
    s.ctx.clearRect(0, 0, s.cw, s.ch);

    if (t < t1) {
      const p = clamp(t / t1, 0, 1);
      // 横屏完整呈现三视图留出干净纸边，竖屏从全身缓慢平移至表情三联特写
      s.ctx.fillStyle = '#f5efe3';
      s.ctx.fillRect(0, 0, s.cw, s.ch);
      if (LAND) {
        // 按原比例放（素材 3:2），四周用纸边的颜色接上；下面空出一条给字幕
        const dh = 960 * (1 + p * 0.02), dw = dh * 1.5, x = (s.cw - dw) / 2, y = 12, im = s.imgSheet, ih = im.naturalHeight;
        s.ctx.save(); s.ctx.filter = 'blur(10px)';
        s.ctx.drawImage(im, 0, 0, 4, ih, -40, -30, s.cw + 80, s.ch + 60);
        s.ctx.restore();
        s.ctx.drawImage(s.sheetSoft, x, y, dw, dh);
      } else {
        // 设定图先对准左边两个全身，再横移到右边三个表情
        const dh = s.ch * 1.02, dw = dh * 1.5, k = eInOutCubic(inv(0.95, 1.8, t)), z = 1 + 0.18 * k + 0.02 * p;
        s.ctx.drawImage(s.imgSheet, -lerp(0, 0.62, k) * dw * z, -0.01 * dh, dw * z, dh * z);
      }
      s.sheetOverlay.style.opacity = String(1 - clamp((t - (t1 - 0.35)) / 0.35, 0, 1));
      s.speedSvg.style.opacity = '0';
      s.petalSvg.style.opacity = '0';
    } else if (t < t2) {
      const p = clamp((t - t1) / (t2 - t1), 0, 1);
      s.drawCover(s.ctx, s.imgWide, s.cw, s.ch, 1.0 + p * (LAND ? 0.03 : 0.07), 0, 0, LAND ? 0.25 : 0.13, 0.35);
      s.sheetOverlay.style.opacity = '0';
      s.speedSvg.style.opacity = '0';
      s.petalSvg.style.opacity = '0';
    } else if (t < t3) {
      const lt = t - t2;
      const p = clamp(lt / (t3 - t2), 0, 1);
      const f = await videoAt(s.vidMid, lt, { speed: 1.2 });
      s.drawCover(s.ctx, f, s.cw, s.ch, 1.03 + p * 0.06, (p - 0.5) * 24, 0, LAND ? 0.5 : 0.42);
      s.sheetOverlay.style.opacity = '0';
      s.speedSvg.style.opacity = String(0.32 + 0.16 * Math.sin(t * 14));
      for (const sl of s.speedLines) {
        const pulse = ((t * 4.5 + sl.phase) % 1);
        const rStart = sl.r1 + pulse * 60;
        sl.ln.setAttribute('x1', (640 + Math.cos(sl.ang) * rStart).toFixed(1));
        sl.ln.setAttribute('y1', (360 + Math.sin(sl.ang) * rStart * 0.62).toFixed(1));
      }
      s.petalSvg.style.opacity = '0';
    } else {
      const lt = t - t3;
      const p = clamp(lt / (15 - t3), 0, 1);
      s.drawCover(s.ctx, s.imgClose, s.cw, s.ch, 1.0 + p * 0.06, 0, 0, LAND ? 0.5 : 0.42, LAND ? 0.12 : 0.5);
      s.sheetOverlay.style.opacity = '0';
      s.speedSvg.style.opacity = '0';
      s.petalSvg.style.opacity = String(clamp(lt / 0.6, 0, 1));
      for (const pt of s.petals) {
        const x = ((pt.cx0 + lt * pt.sx) % 1340 + 1340) % 1340 - 30;
        const y = ((pt.cy0 + lt * pt.sy) % 780 + 780) % 780 - 30;
        const ang = pt.rot + lt * 45;
        pt.node.setAttribute('opacity', smooth(0.9, 1.15, Math.hypot((x - 600) / 250, (y - 330) / 300)).toFixed(2));      // 飘到脸上时隐去，不像泪点
        pt.node.setAttribute('cx', x.toFixed(1));
        pt.node.setAttribute('cy', y.toFixed(1));
        pt.node.setAttribute('transform', `rotate(${ang.toFixed(1)} ${x.toFixed(1)} ${y.toFixed(1)})`);
      }
    }

    // 镜头切换瞬间的柔和动漫闪白
    let fl = 0;
    for (const cut of [t1, t2, t3]) {
      const dist = Math.abs(t - cut);
      if (dist < 0.18) fl = Math.max(fl, (1 - dist / 0.18) * 0.55);
    }
    s.flash.style.opacity = String(fl);

    // 片尾片名（最后一句念完后淡入）
    const last = s.voLines[s.voLines.length - 1], ta = eInOutCubic(clamp((t - last.t1 - 0.5) / 0.65, 0, 1));
    s.titleStamp.style.opacity = String(ta);
    s.topName.style.opacity = String(1 - ta);

    // 同步独白字幕
    const cur = s.voLines.find(l => t >= l.t0 - 0.1 && t < l.t1) || (t < last.t1 + 0.4 && t > last.t0 ? last : null);
    s.capPill.textContent = !cur ? '' : LAND ? cur.text : cur.text.replace(/，(?=.{10})/, '，\n');
    s.capPill.style.opacity = (cur && t >= 0.25) ? '1' : '0';
  },
});
