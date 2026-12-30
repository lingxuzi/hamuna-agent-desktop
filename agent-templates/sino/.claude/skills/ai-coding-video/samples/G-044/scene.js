// G-044 企业综合宣传片（读取 hqwx.com 实采制作 · 环球青藤品牌升级 TVC，21.2s）
// 真实官网 UI 实采（品牌升级顶栏/五大战略入口/云私塾 7.0 矩阵/八大课程导航）× 4 段 1080p 商业大片 AI 影像
// 高级商业 TVC 无框排版：遮罩底线上浮字效 / 字距呼吸 / 1px 建筑发丝线 / 无框电影字幕 / 行政旁白
scene({
  id: 'G-044',
  name: '企业综合宣传片',
  dur: 21.2,
  still: 7.4,
  fonts: ['Noto Sans SC', 'Noto Serif SC', 'JetBrains Mono'],

  async init() {
    let ctx = null;
    const sc = SHORT / 1080;
    const A = await loadAssets();
    const vo = A.items.find(it => it.kind === '旁白') || {};
    const voAt = Number(vo.at || 0.8);
    const voLines = (vo.lines || []).map(l => ({ t0: voAt + l.t0, t1: voAt + l.t1, text: l.text }));

    const [
      imgBanner, imgPillars, imgYun, imgYunCard, imgMenu,
      vArch, vAi, vLearn, vFuture,
    ] = await Promise.all([
      loadImage('hqwx_banner.jpg'),
      loadImage('hqwx_pillars.jpg'),
      loadImage('hqwx_yun.jpg'),
      loadImage('hqwx_yun_card.jpg'),
      loadImage('hqwx_menu.jpg'),
      loadVideo('tvc_arch.mp4'),
      loadVideo('tvc_ai_tech.mp4'),
      loadVideo('tvc_learn.mp4'),
      loadVideo('tvc_future.mp4'),
    ]);

    const BRAND = {
      emerald: '#00C48C',
      mint: '#5EEAD4',
      ice: '#E6FFF5',
      blue: '#38BDF8',
      ink: '#050D18',
    };

    // 柔和四次方减速缓动（商业片标题常用优雅刹停感）
    const eOutQuart = x => 1 - Math.pow(1 - clamp(x, 0, 1), 4);

    // 真实字距绘制（支持中文/英文精细字距与居中/左/右对齐）
    function measureTracked(text, tracking) {
      const chars = Array.from(text);
      if (!chars.length) return 0;
      let total = 0;
      for (let i = 0; i < chars.length; i++) {
        total += ctx.measureText(chars[i]).width;
        if (i < chars.length - 1) total += tracking;
      }
      return total;
    }

    function drawTrackedText(text, x, y, tracking = 0, align = 'left') {
      const chars = Array.from(text);
      if (!chars.length) return 0;
      const total = measureTracked(text, tracking);
      let cx = align === 'center' ? x - total / 2 : align === 'right' ? x - total : x;
      const prevAlign = ctx.textAlign;
      ctx.textAlign = 'left';
      for (let i = 0; i < chars.length; i++) {
        const ch = chars[i];
        ctx.fillText(ch, cx, y);
        cx += ctx.measureText(ch).width + tracking;
      }
      ctx.textAlign = prevAlign;
      return total;
    }

    // 商业 TVC 基线遮罩破出动效：文字从不可见水平裁切线优雅上浮显影
    function drawMaskReveal(clipX, clipY, clipW, clipH, prog, shiftY, drawFn) {
      const p = eOutQuart(prog);
      if (p <= 0.004) return;
      ctx.save();
      ctx.beginPath();
      ctx.rect(clipX, clipY, clipW, clipH);
      ctx.clip();
      ctx.globalAlpha *= clamp(p * 1.25, 0, 1);
      ctx.translate(0, (1 - p) * shiftY);
      drawFn(p);
      ctx.restore();
    }

    // 极细 1px 建筑发丝线（支持两端渐隐或从左向右生长）
    function drawHairline(x1, y1, x2, y2, color = 'rgba(255,255,255,0.22)', w = 1, fadeEnds = false) {
      ctx.save();
      if (fadeEnds) {
        const g = ctx.createLinearGradient(x1, y1, x2, y2);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.22, color);
        g.addColorStop(0.78, color);
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.strokeStyle = g;
      } else {
        ctx.strokeStyle = color;
      }
      ctx.lineWidth = w * sc;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }

    // 无框编辑式眉标：短翡翠细线 + 纤细编号 + 宽字距英文（零胶囊底色）
    function drawEditorialEyebrow(num, label, x, y, prog = 1) {
      const p = eOutQuart(prog);
      if (p <= 0.01) return;
      ctx.save();
      ctx.globalAlpha *= p;
      const lineW = 24 * sc * p;
      drawHairline(x, y, x + lineW, y, BRAND.emerald, 1.8);
      ctx.textBaseline = 'middle';
      ctx.font = `600 ${13 * sc}px "JetBrains Mono", monospace`;
      ctx.fillStyle = BRAND.mint;
      const wNum = drawTrackedText(num, x + lineW + 12 * sc, y + 0.5 * sc, 2 * sc, 'left');
      ctx.fillStyle = 'rgba(255,255,255,0.30)';
      ctx.font = `400 ${13 * sc}px "JetBrains Mono", monospace`;
      ctx.textAlign = 'left';
      ctx.fillText('/', x + lineW + 12 * sc + wNum + 10 * sc, y + 0.5 * sc);
      ctx.fillStyle = 'rgba(226,238,248,0.74)';
      drawTrackedText(label, x + lineW + 12 * sc + wNum + 26 * sc, y + 0.5 * sc, 2.8 * sc, 'left');
      ctx.restore();
    }

    // 环球青藤双叶萌芽品牌标识
    function drawBrandLeaf(cx, cy, size, prog = 1) {
      const p = eOutQuart(prog);
      if (p <= 0.01) return;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(0.82 + 0.18 * p, 0.82 + 0.18 * p);
      ctx.globalAlpha *= p;
      const gL = ctx.createLinearGradient(-size * 0.6, -size * 0.5, 0, size * 0.6);
      gL.addColorStop(0, '#34F5B5');
      gL.addColorStop(1, '#009E6B');
      ctx.fillStyle = gL;
      ctx.beginPath();
      ctx.moveTo(-size * 0.06, size * 0.56);
      ctx.quadraticCurveTo(-size * 0.68, size * 0.25, -size * 0.62, -size * 0.42);
      ctx.quadraticCurveTo(-size * 0.08, -size * 0.14, -size * 0.06, size * 0.56);
      ctx.fill();

      const gR = ctx.createLinearGradient(0, -size * 0.6, size * 0.6, size * 0.5);
      gR.addColorStop(0, '#67E8F9');
      gR.addColorStop(1, '#00B578');
      ctx.fillStyle = gR;
      ctx.beginPath();
      ctx.moveTo(size * 0.06, size * 0.56);
      ctx.quadraticCurveTo(size * 0.68, size * 0.22, size * 0.62, -size * 0.48);
      ctx.quadraticCurveTo(size * 0.08, -size * 0.16, size * 0.06, size * 0.56);
      ctx.fill();

      ctx.fillStyle = '#A7F3D0';
      ctx.beginPath();
      ctx.moveTo(0, size * 0.15);
      ctx.quadraticCurveTo(-size * 0.22, -size * 0.28, 0, -size * 0.64);
      ctx.quadraticCurveTo(size * 0.22, -size * 0.28, 0, size * 0.15);
      ctx.fill();
      ctx.restore();
    }

    function drawCoverVideo(v, x, y, w, h, zoom = 1.0, panX = 0, panY = 0) {
      const vw = v.videoWidth || 1920, vh = v.videoHeight || 1080;
      const base = Math.max(w / vw, h / vh) * zoom;
      const dw = vw * base, dh = vh * base;
      const dx = x + (w - dw) * 0.5 + panX;
      const dy = y + (h - dh) * 0.5 + panY;
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.drawImage(v, dx, dy, dw, dh);
      ctx.restore();
    }

    // 影棚悬浮官网实采画框：柔和多层暗影 + 1px 顶光玻璃高光边（无廉价霓虹绿/紫边框）
    function drawStudioFrame(img, x, y, w, h, r, scanProg = -1) {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.58)';
      ctx.shadowBlur = 44 * sc;
      ctx.shadowOffsetY = 18 * sc;
      rr(ctx, x, y, w, h, r);
      ctx.fillStyle = '#FFFFFF';
      ctx.fill();
      ctx.restore();

      ctx.save();
      rr(ctx, x, y, w, h, r);
      ctx.clip();
      ctx.drawImage(img, x, y, w, h);
      if (scanProg >= 0 && scanProg <= 1) {
        const sx = x - w * 0.22 + (w * 1.44) * scanProg;
        const g = ctx.createLinearGradient(sx - 100 * sc, y, sx + 100 * sc, y + h * 0.35);
        g.addColorStop(0, 'rgba(255,255,255,0)');
        g.addColorStop(0.5, 'rgba(255,255,255,0.28)');
        g.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.fillStyle = g;
        ctx.fillRect(x, y, w, h);
      }
      ctx.restore();

      // 1px 顶光玻璃边缘（上亮下淡，极克制）
      ctx.save();
      const rim = ctx.createLinearGradient(x, y, x, y + h);
      rim.addColorStop(0, 'rgba(255,255,255,0.34)');
      rim.addColorStop(0.5, 'rgba(255,255,255,0.10)');
      rim.addColorStop(1, 'rgba(255,255,255,0.04)');
      rr(ctx, x, y, w, h, r);
      ctx.strokeStyle = rim;
      ctx.lineWidth = 1.1 * sc;
      ctx.stroke();
      ctx.restore();
    }

    // 极简无框左上角品牌标识（零胶囊背景框）
    function drawBrandHeader(t) {
      const a = eOutQuart(clamp((t - 0.40) / 0.65, 0, 1)) * (1 - clamp((t - 18.0) / 0.45, 0, 1));
      if (a <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = a;
      const lx = (LAND ? 54 : 38) * sc;
      const ly = (LAND ? 46 : 64) * sc;
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 14 * sc;
      drawBrandLeaf(lx + 12 * sc, ly, 17 * sc, 1);

      ctx.textBaseline = 'middle';
      ctx.font = `600 ${17 * sc}px "Noto Sans SC", sans-serif`;
      ctx.fillStyle = 'rgba(255,255,255,0.95)';
      const wBrand = drawTrackedText('环球青藤', lx + 34 * sc, ly + 0.5 * sc, 2.2 * sc, 'left');

      const divX = lx + 34 * sc + wBrand + 14 * sc;
      drawHairline(divX, ly - 8 * sc, divX, ly + 8 * sc, 'rgba(255,255,255,0.34)', 1);

      ctx.font = `400 ${12 * sc}px "JetBrains Mono", monospace`;
      ctx.fillStyle = 'rgba(226,238,248,0.74)';
      drawTrackedText('HQWX.COM', divX + 14 * sc, ly + 1 * sc, 2.4 * sc, 'left');
      ctx.restore();
    }

    // 电影级无框字幕：底部柔光暗羽化 + 雅致字距白字（零黑盒、零描边框）
    function drawSubtitle(t) {
      // Act 4b 巨幕口号与 Act 5 落版期间自动隐退，避免和主标文字重复打架
      if (t >= 15.95) return;
      const cur = voLines.find(l => t >= l.t0 - 0.05 && t <= l.t1 + 0.14);
      if (!cur) return;
      const aIn = eOutQuart(clamp((t - (cur.t0 - 0.05)) / 0.24, 0, 1));
      const aOut = 1 - clamp((t - (cur.t1 - 0.04)) / 0.20, 0, 1);
      const alpha = aIn * aOut;
      if (alpha <= 0.01) return;

      // 极柔电影底部渐暗托底（无可见边界）
      const scrimH = (LAND ? 150 : 220) * sc;
      const sg = ctx.createLinearGradient(0, H - scrimH, 0, H);
      sg.addColorStop(0, 'rgba(4,10,18,0)');
      sg.addColorStop(0.55, `rgba(4,10,18,${(0.32 * alpha).toFixed(3)})`);
      sg.addColorStop(1, `rgba(4,10,18,${(0.62 * alpha).toFixed(3)})`);
      ctx.fillStyle = sg;
      ctx.fillRect(0, H - scrimH, W, scrimH);

      ctx.save();
      ctx.globalAlpha = alpha;
      const fontSize = (LAND ? 25 : 29) * sc;
      const tracking = (LAND ? 2.6 : 2.2) * sc;
      ctx.font = `500 ${fontSize}px "Noto Sans SC", sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#F5F8FC';
      ctx.shadowColor = 'rgba(0,0,0,0.68)';
      ctx.shadowBlur = 14 * sc;
      ctx.shadowOffsetY = 2 * sc;
      const y = H - (LAND ? 52 : 96) * sc + (1 - aIn) * 6 * sc;
      drawTrackedText(cur.text, W / 2, y, tracking, 'center');
      ctx.restore();
    }

    // 4 大课程领域（精确像素实测 hqwx_menu.jpg 行位）
    const DOMAINS = [
      { no: '01', name: '建设工程', sub: '一建 · 二建 · 造价 · 建工 AI 前沿', rowY: 0.006, rowH: 0.140, t0: 0.00, t1: 1.15 },
      { no: '02', name: '财会经济', sub: '经济师 · 注册会计师 CPA · 会计职称', rowY: 0.150, rowH: 0.145, t0: 1.15, t1: 2.15 },
      { no: '03', name: 'AI 科技',  sub: '大模型应用 · 数据分析 · 智能制造',   rowY: 0.300, rowH: 0.140, t0: 2.15, t1: 3.25 },
      { no: '04', name: '医药健康', sub: '执业医师 · 执业药师 · 心理咨询',     rowY: 0.550, rowH: 0.100, t0: 3.25, t1: 4.55 },
    ];

    return {
      async render(_ctx, t) {
        ctx = _ctx;
        ctx.fillStyle = BRAND.ink;
        ctx.fillRect(0, 0, W, H);

        // ════════════════════════════════════════════════════════
        // ACT 1 (0.00 - 5.85s): 23 年深耕职教 × 真实 hqwx.com 品牌升级
        // ════════════════════════════════════════════════════════
        if (t < 5.85) {
          const elArch = await videoAt(vArch, Math.min(4.92, t * 0.84), { mode: 'clamp' });
          const zoom = lerp(1.01, 1.09, clamp(t / 5.85, 0, 1));
          drawCoverVideo(elArch, 0, 0, W, H, zoom, 0, 0);

          // 电影柔光暗角
          const vg = ctx.createLinearGradient(0, 0, 0, H);
          vg.addColorStop(0, 'rgba(5,13,24,0.44)');
          vg.addColorStop(0.48, 'rgba(5,13,24,0.18)');
          vg.addColorStop(1, 'rgba(5,13,24,0.74)');
          ctx.fillStyle = vg;
          ctx.fillRect(0, 0, W, H);

          // 1a (0.00 - 2.35s): 电影级人文衬线开篇大字（遮罩底线上浮 + 字距呼吸）
          const openOut = 1 - eInOutCubic(clamp((t - 1.98) / 0.42, 0, 1));
          if (openOut > 0.01 && t < 2.45) {
            const p1 = eOutQuart(clamp((t - 0.14) / 0.72, 0, 1));
            const p2 = eOutQuart(clamp((t - 0.34) / 0.72, 0, 1));
            const cy = H * (LAND ? 0.47 : 0.45);
            const titleSz = (LAND ? 76 : 56) * sc;
            const trackGrow = (LAND ? lerp(4, 9.5, clamp(t / 2.2, 0, 1)) : lerp(2.5, 5.5, clamp(t / 2.2, 0, 1))) * sc;

            ctx.save();
            ctx.globalAlpha = openOut;

            // 上方年代标尺 + 两侧渐隐发丝细线
            const yrY = cy - (LAND ? 74 : 78) * sc;
            ctx.textBaseline = 'middle';
            ctx.font = `400 ${(LAND ? 15 : 17) * sc}px "JetBrains Mono", monospace`;
            ctx.fillStyle = 'rgba(226,248,240,0.84)';
            const yrTxt = '2003  —  2026';
            const yrW = measureTracked(yrTxt, 4.5 * sc);
            drawMaskReveal(0, yrY - 20 * sc, W, 40 * sc, p1, 18 * sc, () => {
              drawTrackedText(yrTxt, W / 2, yrY, 4.5 * sc, 'center');
            });
            const wingW = (LAND ? 92 : 68) * sc * p1;
            drawHairline(W / 2 - yrW / 2 - 22 * sc - wingW, yrY, W / 2 - yrW / 2 - 22 * sc, yrY, 'rgba(94,234,212,0.58)', 1, true);
            drawHairline(W / 2 + yrW / 2 + 22 * sc, yrY, W / 2 + yrW / 2 + 22 * sc + wingW, yrY, 'rgba(94,234,212,0.58)', 1, true);

            // 主标题：高雅人文衬线体「二十三年  |  深耕职教」基线破出
            ctx.font = `700 ${titleSz}px "Noto Serif SC", serif`;
            ctx.fillStyle = '#FFFFFF';
            ctx.shadowColor = 'rgba(0,0,0,0.42)';
            ctx.shadowBlur = 24 * sc;
            drawMaskReveal(0, cy - titleSz * 0.72, W, titleSz * 1.44, p1, titleSz * 0.78, () => {
              const leftTxt = '二十三年';
              const rightTxt = '深耕职教';
              const gap = (LAND ? 46 : 36) * sc;
              const wL = measureTracked(leftTxt, trackGrow);
              const wR = measureTracked(rightTxt, trackGrow);
              const totalW = wL + gap + wR;
              const x0 = W / 2 - totalW / 2;
              drawTrackedText(leftTxt, x0, cy, trackGrow, 'left');
              // 中间纤细翡翠竖线分隔
              drawHairline(x0 + wL + gap / 2, cy - titleSz * 0.34, x0 + wL + gap / 2, cy + titleSz * 0.34, 'rgba(94,234,212,0.72)', 1.5);
              drawTrackedText(rightTxt, x0 + wL + gap, cy, trackGrow, 'left');
            });

            // 下方极克制宽字距副标题
            const subY = cy + (LAND ? 68 : 74) * sc;
            ctx.shadowBlur = 10 * sc;
            ctx.font = `400 ${(LAND ? 14 : 15.5) * sc}px "JetBrains Mono", monospace`;
            ctx.fillStyle = 'rgba(226,238,248,0.76)';
            drawMaskReveal(0, subY - 18 * sc, W, 36 * sc, p2, 16 * sc, () => {
              drawTrackedText('23 YEARS OF VOCATIONAL EXCELLENCE', W / 2, subY, (LAND ? 5.2 : 3.2) * sc, 'center');
            });
            ctx.restore();
          }

          // 1b (2.30 - 5.85s): 真实官网品牌升级秀（完全去黑框，改为留白编辑排版）
          const uiIn = eOutQuart(clamp((t - 2.30) / 0.68, 0, 1));
          if (uiIn > 0.01) {
            ctx.save();
            ctx.fillStyle = `rgba(5,13,24,${(0.76 * uiIn).toFixed(3)})`;
            ctx.fillRect(0, 0, W, H);

            // 影棚顶部极柔翡翠氛围光
            const topGlow = ctx.createRadialGradient(W * 0.5, H * 0.16, 10, W * 0.5, H * 0.16, Math.max(W, H) * 0.55);
            topGlow.addColorStop(0, `rgba(0,196,140,${(0.14 * uiIn).toFixed(3)})`);
            topGlow.addColorStop(1, 'rgba(5,13,24,0)');
            ctx.fillStyle = topGlow;
            ctx.fillRect(0, 0, W, H);

            ctx.globalAlpha = uiIn;
            const cardW = LAND ? W * 0.80 : W * 0.90;
            const banH = cardW * (imgBanner.height / imgBanner.width);
            const pilH = cardW * (imgPillars.height / imgPillars.width);
            const cx = (W - cardW) / 2;
            const baseY = LAND ? H * 0.215 : H * 0.27;
            const slideY = (1 - uiIn) * 32 * sc;

            // 极简无框眉标 + 顶部发丝线
            drawEditorialEyebrow('01', 'BRAND UPGRADE', cx, baseY - 30 * sc + slideY, clamp((t - 2.35) / 0.55, 0, 1));
            ctx.font = `400 ${12.5 * sc}px "JetBrains Mono", monospace`;
            ctx.fillStyle = 'rgba(203,213,225,0.60)';
            ctx.textBaseline = 'middle';
            drawTrackedText('WWW.HQWX.COM', cx + cardW, baseY - 30 * sc + slideY, 2.5 * sc, 'right');

            // 真实官网顶栏横幅
            const scanP = clamp((t - 2.85) / 1.25, 0, 1);
            drawStudioFrame(imgBanner, cx, baseY + slideY, cardW, banH, 12 * sc, scanP);

            // ═══ 中间品牌升级声明：彻底无框！纯建筑级大留白排版 ═══
            const midTop = baseY + banH + (LAND ? 26 : 34) * sc + slideY;
            const midH = (LAND ? 92 : 118) * sc;
            const midP = eOutQuart(clamp((t - 2.88) / 0.62, 0, 1));
            const arrowP = eOutQuart(clamp((t - 3.08) / 0.55, 0, 1));

            if (midP > 0.01) {
              ctx.save();
              ctx.globalAlpha = uiIn * midP;
              // 上下极轻发丝线限定视觉走廊（零深色背景盒！）
              drawHairline(cx, midTop, cx + cardW * midP, midTop, 'rgba(255,255,255,0.14)', 1);
              drawHairline(cx, midTop + midH, cx + cardW * midP, midTop + midH, 'rgba(255,255,255,0.14)', 1);

              const rowY = midTop + midH * (LAND ? 0.50 : 0.38);
              ctx.textBaseline = 'middle';

              // 旧名（克制银灰）
              const oldSz = (LAND ? 28 : 26) * sc;
              ctx.font = `400 ${oldSz}px "Noto Sans SC", sans-serif`;
              ctx.fillStyle = 'rgba(203,213,225,0.52)';
              const oldX = cx + (LAND ? 8 : 4) * sc;
              const wOld = drawTrackedText('环球网校', oldX, rowY, 3 * sc, 'left');

              // 极细翡翠升级箭头光束
              const arX0 = oldX + wOld + (LAND ? 26 : 18) * sc;
              const arLen = (LAND ? 74 : 52) * sc * arrowP;
              drawHairline(arX0, rowY, arX0 + arLen, rowY, BRAND.mint, 1.6);
              if (arrowP > 0.6) {
                ctx.fillStyle = BRAND.mint;
                ctx.beginPath();
                ctx.moveTo(arX0 + arLen + 6 * sc, rowY);
                ctx.lineTo(arX0 + arLen - 2 * sc, rowY - 4 * sc);
                ctx.lineTo(arX0 + arLen - 2 * sc, rowY + 4 * sc);
                ctx.closePath();
                ctx.fill();
              }

              // 新名（高对比纯白衬线/黑体大字 + 轻徽标）
              const newX = arX0 + (LAND ? 98 : 74) * sc;
              drawBrandLeaf(newX + 12 * sc, rowY, (LAND ? 18 : 16) * sc, arrowP);
              const newSz = (LAND ? 36 : 32) * sc;
              ctx.font = `700 ${newSz}px "Noto Serif SC", serif`;
              ctx.fillStyle = '#FFFFFF';
              drawMaskReveal(newX + 26 * sc, rowY - 30 * sc, 360 * sc, 60 * sc, arrowP, 22 * sc, () => {
                drawTrackedText('环球青藤', newX + 34 * sc, rowY, 4.5 * sc, 'left');
              });

              // 右侧极简两行阐述（无框）
              if (LAND) {
                ctx.font = `500 ${18 * sc}px "Noto Sans SC", sans-serif`;
                ctx.fillStyle = BRAND.mint;
                drawTrackedText('二十三周年品牌焕新', cx + cardW - 6 * sc, midTop + midH * 0.36, 2.8 * sc, 'right');
                ctx.font = `400 ${14.5 * sc}px "Noto Sans SC", sans-serif`;
                ctx.fillStyle = 'rgba(203,213,225,0.72)';
                drawTrackedText('AI 驱动终身职业成长 · 迈向全新阶段', cx + cardW - 6 * sc, midTop + midH * 0.68, 1.8 * sc, 'right');
              } else {
                ctx.font = `400 ${17 * sc}px "Noto Sans SC", sans-serif`;
                ctx.fillStyle = BRAND.mint;
                drawTrackedText('二十三周年品牌焕新  ·  AI 驱动终身职业成长', oldX, midTop + midH * 0.77, 1.8 * sc, 'left');
              }
              ctx.restore();
            }

            // 真实官网五大战略入口
            const pilP = eOutQuart(clamp((t - 3.32) / 0.60, 0, 1));
            if (pilP > 0.01) {
              ctx.save();
              ctx.globalAlpha = uiIn * pilP;
              const py = midTop + midH + (LAND ? 26 : 30) * sc + (1 - pilP) * 24 * sc;
              drawStudioFrame(imgPillars, cx, py, cardW, pilH, 10 * sc, clamp((t - 3.68) / 1.15, 0, 1));
              ctx.restore();
            }
            ctx.restore();
          }
        }

        // ════════════════════════════════════════════════════════
        // ACT 2 (5.85 - 9.45s): 大模型时代 × 自研云私塾 7.0 智慧平台
        // ════════════════════════════════════════════════════════
        else if (t < 9.45) {
          const lt = t - 5.85;
          const elAi = await videoAt(vAi, Math.min(4.92, lt * 1.05), { mode: 'clamp' });
          if (LAND) {
            drawCoverVideo(elAi, 0, 0, W * 0.64, H, lerp(1.02, 1.09, lt / 3.6), -30 * sc, 0);
            const fadeR = ctx.createLinearGradient(W * 0.40, 0, W * 0.62, 0);
            fadeR.addColorStop(0, 'rgba(5,13,24,0)');
            fadeR.addColorStop(1, 'rgba(5,13,24,1)');
            ctx.fillStyle = fadeR;
            ctx.fillRect(W * 0.38, 0, W * 0.26, H);
            ctx.fillStyle = BRAND.ink;
            ctx.fillRect(W * 0.61, 0, W * 0.39, H);
          } else {
            drawCoverVideo(elAi, 0, 0, W, H * 0.48, lerp(1.03, 1.10, lt / 3.6), 0, -24 * sc);
            const fadeB = ctx.createLinearGradient(0, H * 0.30, 0, H * 0.47);
            fadeB.addColorStop(0, 'rgba(5,13,24,0)');
            fadeB.addColorStop(1, 'rgba(5,13,24,1)');
            ctx.fillStyle = fadeB;
            ctx.fillRect(0, H * 0.29, W, H * 0.19);
            ctx.fillStyle = BRAND.ink;
            ctx.fillRect(0, H * 0.46, W, H * 0.54);
          }

          // 右侧微弱冷光氛围（衬托玻璃质感，不喧宾夺主）
          const ag = ctx.createRadialGradient(W * (LAND ? 0.78 : 0.5), H * (LAND ? 0.32 : 0.65), 10, W * (LAND ? 0.78 : 0.5), H * (LAND ? 0.32 : 0.65), SHORT * 0.6);
          ag.addColorStop(0, 'rgba(0,196,140,0.09)');
          ag.addColorStop(1, 'rgba(5,13,24,0)');
          ctx.fillStyle = ag;
          ctx.fillRect(0, 0, W, H);

          const pIn = eOutQuart(clamp(lt / 0.58, 0, 1));
          const px = LAND ? W * 0.535 : 42 * sc;
          const pw = LAND ? W * 0.42 : W - 84 * sc;
          const py = LAND ? 104 * sc : H * 0.455;

          ctx.save();
          ctx.globalAlpha = pIn;

          // 无框眉标（取代旧版紫色胶囊按钮）
          drawEditorialEyebrow('02', 'AI LEARNING ENGINE', px, py, clamp(lt / 0.48, 0, 1));

          // 层次感商业双行主标（基线遮罩上浮）
          ctx.textBaseline = 'middle';
          const subHeadY = py + 38 * sc;
          ctx.font = `400 ${(LAND ? 20 : 21) * sc}px "Noto Sans SC", sans-serif`;
          ctx.fillStyle = 'rgba(203,213,225,0.78)';
          drawMaskReveal(px, subHeadY - 18 * sc, pw, 36 * sc, clamp((lt - 0.08) / 0.5, 0, 1), 18 * sc, () => {
            drawTrackedText('面向大模型时代 · 自研智慧学习平台', px, subHeadY, 2.0 * sc, 'left');
          });

          const heroY = py + 86 * sc;
          const heroSz = (LAND ? 48 : 46) * sc;
          drawMaskReveal(px, heroY - heroSz * 0.7, pw, heroSz * 1.4, clamp((lt - 0.16) / 0.55, 0, 1), 36 * sc, () => {
            ctx.font = `700 ${heroSz}px "Noto Serif SC", serif`;
            ctx.fillStyle = '#FFFFFF';
            const w1 = drawTrackedText('云私塾', px, heroY, 4 * sc, 'left');
            ctx.font = `700 ${heroSz * 1.02}px "JetBrains Mono", monospace`;
            const vg7 = ctx.createLinearGradient(px + w1, heroY - 24 * sc, px + w1 + 120 * sc, heroY + 24 * sc);
            vg7.addColorStop(0, '#FFFFFF');
            vg7.addColorStop(0.5, '#6EE7B7');
            vg7.addColorStop(1, '#38BDF8');
            ctx.fillStyle = vg7;
            drawTrackedText('7.0', px + w1 + 18 * sc, heroY + 2 * sc, 2 * sc, 'left');
          });

          // 真实官网「云私塾 7.0」卡片（干净影棚玻璃阴影，无紫色发光框）
          const cardY = py + 128 * sc;
          const cardH = Math.min(pw * (imgYunCard.height / imgYunCard.width), (LAND ? 310 : 298) * sc);
          const cardP = eOutQuart(clamp((lt - 0.20) / 0.58, 0, 1));
          ctx.save();
          ctx.globalAlpha = pIn * cardP;
          drawStudioFrame(imgYunCard, px, cardY + (1 - cardP) * 20 * sc, pw, cardH, 14 * sc, clamp((lt - 0.52) / 1.15, 0, 1));
          ctx.restore();

          // ═══ 4 项核心能力：完全无框！建筑级 2×2 极细十字发丝网格 ═══
          const feats = [
            { idx: '01', key: '省时间', desc: 'AI 智能学习路径规划' },
            { idx: '02', key: '会做题', desc: '高频考点解析与精讲' },
            { idx: '03', key: '真智能', desc: '全天候大模型答疑伴学' },
            { idx: '04', key: '抗遗忘', desc: '动态记忆曲线精准巩固' },
          ];
          const gridY = cardY + cardH + (LAND ? 30 : 28) * sc;
          const rowH = (LAND ? 64 : 68) * sc;
          const colW = pw / 2;
          const gridP = eOutQuart(clamp((lt - 0.62) / 0.55, 0, 1));

          // 极轻水平 & 垂直发丝分隔线（取代 4 个丑陋发光圆角框）
          if (gridP > 0.01) {
            drawHairline(px, gridY, px + pw * gridP, gridY, 'rgba(255,255,255,0.14)', 1);
            drawHairline(px, gridY + rowH, px + pw * gridP, gridY + rowH, 'rgba(255,255,255,0.10)', 1);
            drawHairline(px, gridY + rowH * 2, px + pw * gridP, gridY + rowH * 2, 'rgba(255,255,255,0.14)', 1);
            drawHairline(px + colW, gridY + 10 * sc, px + colW, gridY + (rowH * 2 - 10 * sc) * gridP, 'rgba(255,255,255,0.12)', 1);
          }

          feats.forEach((ft, i) => {
            const fp = clamp((lt - (0.68 + i * 0.14)) / 0.42, 0, 1);
            const col = i % 2, row = Math.floor(i / 2);
            const fx = px + col * colW + (col === 1 ? 22 * sc : 4 * sc);
            const fy = gridY + row * rowH;

            drawMaskReveal(fx - 4 * sc, fy, colW - 12 * sc, rowH, fp, 16 * sc, () => {
              ctx.textBaseline = 'middle';
              ctx.font = `500 ${12 * sc}px "JetBrains Mono", monospace`;
              ctx.fillStyle = BRAND.mint;
              ctx.textAlign = 'left';
              ctx.fillText(ft.idx, fx, fy + rowH * 0.35);

              ctx.font = `600 ${(LAND ? 20 : 21) * sc}px "Noto Sans SC", sans-serif`;
              ctx.fillStyle = '#FFFFFF';
              drawTrackedText(ft.key, fx + 28 * sc, fy + rowH * 0.34, 2.0 * sc, 'left');

              ctx.font = `400 ${(LAND ? 14 : 15) * sc}px "Noto Sans SC", sans-serif`;
              ctx.fillStyle = 'rgba(203,213,225,0.68)';
              drawTrackedText(ft.desc, fx + 28 * sc, fy + rowH * 0.72, 1.0 * sc, 'left');
            });
          });

          // 底部 4 卡产品矩阵实采预览（克制悬浮，留足呼吸感）
          const stripY = gridY + rowH * 2 + (LAND ? 24 : 26) * sc;
          const stripH = pw * (imgYun.height / imgYun.width);
          const sp = eOutQuart(clamp((lt - 1.25) / 0.50, 0, 1));
          if (sp > 0.01 && stripY + stripH < H - (LAND ? 82 : 128) * sc) {
            ctx.save();
            ctx.globalAlpha = pIn * sp * 0.92;
            drawStudioFrame(imgYun, px, stripY + (1 - sp) * 14 * sc, pw, stripH, 10 * sc, -1);
            ctx.restore();
          }
          ctx.restore();
        }

        // ════════════════════════════════════════════════════════
        // ACT 3 (9.45 - 14.00s): 全领域职教生态 × 真实 8 大课程导航联动
        // ════════════════════════════════════════════════════════
        else if (t < 14.00) {
          const lt = t - 9.45; // 0..4.55s
          if (lt < 2.25) {
            const elA3 = await videoAt(vArch, Math.min(4.92, 1.8 + lt * 1.0), { mode: 'clamp' });
            drawCoverVideo(elA3, 0, 0, W, H, lerp(1.05, 1.12, lt / 2.25), 0, 0);
          } else {
            const elAi3 = await videoAt(vAi, Math.min(4.92, 2.0 + (lt - 2.25) * 1.0), { mode: 'clamp' });
            drawCoverVideo(elAi3, 0, 0, W, H, lerp(1.04, 1.11, (lt - 2.25) / 2.3), 0, 0);
          }
          ctx.fillStyle = 'rgba(5,13,24,0.78)';
          ctx.fillRect(0, 0, W, H);

          // 柔和计算当前高亮索引及平滑滑动光学游标位置
          const activeIdx = lt < 1.15 ? 0 : lt < 2.15 ? 1 : lt < 3.25 ? 2 : 3;
          // 游标在切换点前后 0.24s 内平滑过渡到下一行，毫无生硬跳变
          function smoothCursorPos() {
            const cuts = [1.15, 2.15, 3.25];
            let yR = DOMAINS[activeIdx].rowY;
            let hR = DOMAINS[activeIdx].rowH;
            for (let k = 0; k < cuts.length; k++) {
              const dt = lt - cuts[k];
              if (dt >= 0 && dt < 0.26) {
                const p = eOutQuart(dt / 0.26);
                yR = lerp(DOMAINS[k].rowY, DOMAINS[k + 1].rowY, p);
                hR = lerp(DOMAINS[k].rowH, DOMAINS[k + 1].rowH, p);
              }
            }
            return [yR, hR];
          }
          const [curRowY, curRowH] = smoothCursorPos();

          // 左侧（竖屏左上）：真实官网 8 大类目导航卡 + 丝滑光学扫描带
          const menuW = (LAND ? 378 : 308) * sc;
          const menuH = menuW * (imgMenu.height / imgMenu.width);
          const mx = LAND ? 116 * sc : 40 * sc;
          const my = LAND ? (H - menuH) * 0.47 : 138 * sc;
          const mIn = eOutQuart(clamp(lt / 0.52, 0, 1));

          ctx.save();
          ctx.globalAlpha = mIn;
          const curMy = my + (1 - mIn) * 24 * sc;
          drawStudioFrame(imgMenu, mx, curMy, menuW, menuH, 12 * sc, -1);

          // 像素级精准光学高亮窗（左侧 3.5px 翡翠光柱 + 极淡扫描柔雾，零粗霓虹方框）
          const hiY = curMy + curRowY * menuH;
          const hiH = curRowH * menuH;
          ctx.save();
          rr(ctx, mx, curMy, menuW, menuH, 12 * sc);
          ctx.clip();
          const hg = ctx.createLinearGradient(mx, hiY, mx + menuW, hiY);
          hg.addColorStop(0, 'rgba(0,196,140,0.22)');
          hg.addColorStop(0.65, 'rgba(0,196,140,0.08)');
          hg.addColorStop(1, 'rgba(56,189,248,0.02)');
          ctx.fillStyle = hg;
          ctx.fillRect(mx, hiY, menuW, hiH);
          // 左侧精致翡翠竖光条
          ctx.fillStyle = BRAND.emerald;
          ctx.fillRect(mx, hiY + 4 * sc, 4 * sc, hiH - 8 * sc);
          // 上下极轻 1px 分隔微光
          drawHairline(mx, hiY, mx + menuW, hiY, 'rgba(0,196,140,0.42)', 1);
          drawHairline(mx, hiY + hiH, mx + menuW, hiY + hiH, 'rgba(0,196,140,0.42)', 1);
          ctx.restore();
          ctx.restore();

          // 右侧：高奢无框商业目录清单（零卡片底盒、零方形角标、零 ACTIVE 按钮）
          const rx = LAND ? mx + menuW + 78 * sc : mx + menuW + 30 * sc;
          const rw = LAND ? W - rx - 104 * sc : W - rx - 40 * sc;
          const ry0 = LAND ? my + 6 * sc : my + 12 * sc;

          ctx.save();
          ctx.textBaseline = 'middle';
          if (LAND) {
            drawEditorialEyebrow('03', 'FULL-DOMAIN ECOSYSTEM', rx, ry0, clamp(lt / 0.45, 0, 1));
            const hY = ry0 + 54 * sc;
            drawMaskReveal(rx, hY - 34 * sc, rw, 68 * sc, clamp((lt - 0.10) / 0.55, 0, 1), 32 * sc, () => {
              ctx.font = `700 ${42 * sc}px "Noto Serif SC", serif`;
              ctx.fillStyle = '#FFFFFF';
              drawTrackedText('横跨全领域职业教育生态', rx, hY, 3.2 * sc, 'left');
            });
          } else {
            drawEditorialEyebrow('03', '8 PILLARS', rx, ry0 + 16 * sc, clamp(lt / 0.45, 0, 1));
            ctx.font = `700 ${36 * sc}px "Noto Serif SC", serif`;
            ctx.fillStyle = '#FFFFFF';
            drawTrackedText('全领域', rx, ry0 + 82 * sc, 4 * sc, 'left');
            drawTrackedText('职业成长', rx, ry0 + 134 * sc, 4 * sc, 'left');
            drawTrackedText('课程生态', rx, ry0 + 186 * sc, 4 * sc, 'left');
            drawHairline(rx, ry0 + 228 * sc, rx + 56 * sc, ry0 + 228 * sc, BRAND.mint, 1.5);
            ctx.font = `400 ${17.5 * sc}px "Noto Sans SC", sans-serif`;
            ctx.fillStyle = 'rgba(203,213,225,0.68)';
            drawTrackedText('覆盖建工、财会、', rx, ry0 + 266 * sc, 1.2 * sc, 'left');
            drawTrackedText('AI 科技与医药健康', rx, ry0 + 300 * sc, 1.2 * sc, 'left');
            drawTrackedText('全周期职业认证', rx, ry0 + 334 * sc, 1.2 * sc, 'left');
          }

          const listX = LAND ? rx : 40 * sc;
          const listW = LAND ? rw : W - 80 * sc;
          const listY = LAND ? ry0 + 114 * sc : my + menuH + 38 * sc;
          const rowH = (LAND ? 124 : 112) * sc;

          // 顶部极细发丝起线
          drawHairline(listX, listY, listX + listW * mIn, listY, 'rgba(255,255,255,0.14)', 1);

          DOMAINS.forEach((dm, i) => {
            const ip = eOutQuart(clamp((lt - i * 0.16) / 0.46, 0, 1));
            // 丝滑计算每一行的焦点权重 (0..1)
            const focusIn = eOutQuart(clamp((lt - dm.t0) / 0.24, 0, 1));
            const focusOut = i < DOMAINS.length - 1 ? 1 - eOutQuart(clamp((lt - dm.t1) / 0.24, 0, 1)) : 1;
            const focus = lt >= dm.t0 ? focusIn * focusOut : 0;
            const segProg = clamp((lt - dm.t0) / Math.max(0.1, dm.t1 - dm.t0), 0, 1);

            const iy = listY + i * rowH;
            ctx.save();
            ctx.globalAlpha = ip;

            // 底部分隔发丝线（非激活极淡，激活行生长翡翠→青蓝渐变光轨）
            drawHairline(listX, iy + rowH, listX + listW, iy + rowH, 'rgba(255,255,255,0.11)', 1);
            if (focus > 0.02) {
              const barW = listW * clamp(segProg * 1.12, 0.12, 1);
              const lg = ctx.createLinearGradient(listX, iy + rowH, listX + barW, iy + rowH);
              lg.addColorStop(0, BRAND.emerald);
              lg.addColorStop(0.7, BRAND.mint);
              lg.addColorStop(1, BRAND.blue);
              ctx.save();
              ctx.globalAlpha *= focus;
              ctx.strokeStyle = lg;
              ctx.lineWidth = 2.0 * sc;
              ctx.beginPath();
              ctx.moveTo(listX, iy + rowH);
              ctx.lineTo(listX + barW, iy + rowH);
              ctx.stroke();
              ctx.restore();
            }

            // 焦点行轻微向右呼吸位移 10px，视觉层级极度高级
            const shiftX = focus * 10 * sc;
            const baseAlpha = lerp(0.48, 1.0, focus);

            // 编号（无框纤细 Mono）
            ctx.font = `500 ${15 * sc}px "JetBrains Mono", monospace`;
            ctx.fillStyle = focus > 0.35 ? BRAND.mint : 'rgba(148,163,184,0.58)';
            ctx.textAlign = 'left';
            ctx.fillText(dm.no, listX + shiftX, iy + rowH * (LAND ? 0.50 : 0.38));

            // 领域主标题
            ctx.save();
            ctx.globalAlpha *= baseAlpha;
            ctx.font = `${focus > 0.5 ? 700 : 500} ${(LAND ? 32 : 28) * sc}px "Noto Sans SC", sans-serif`;
            ctx.fillStyle = '#FFFFFF';
            drawTrackedText(dm.name, listX + shiftX + 54 * sc, iy + rowH * (LAND ? 0.50 : 0.38), 3.0 * sc, 'left');
            ctx.restore();

            // 右侧 / 下行轻盈细目
            ctx.save();
            ctx.globalAlpha *= lerp(0.46, 0.90, focus);
            ctx.font = `400 ${(LAND ? 16.5 : 17.5) * sc}px "Noto Sans SC", sans-serif`;
            ctx.fillStyle = '#CBD5E1';
            if (LAND) {
              drawTrackedText(dm.sub, listX + listW, iy + rowH * 0.50, 1.2 * sc, 'right');
            } else {
              drawTrackedText(dm.sub, listX + shiftX + 54 * sc, iy + rowH * 0.72, 1.0 * sc, 'left');
            }
            ctx.restore();

            ctx.restore();
          });
          ctx.restore();
        }

        // ════════════════════════════════════════════════════════
        // ACT 4 (14.00 - 18.25s): 以科技赋能奋斗者 → 日出航拍巨幕 Slogan
        // ════════════════════════════════════════════════════════
        else if (t < 18.25) {
          if (t < 16.05) {
            const lt = t - 14.00;
            const elLearn = await videoAt(vLearn, Math.min(4.92, 0.6 + lt * 1.0), { mode: 'clamp' });
            drawCoverVideo(elLearn, 0, 0, W, H, lerp(1.01, 1.08, lt / 2.05), 0, 0);

            const g = ctx.createLinearGradient(0, 0, 0, H);
            g.addColorStop(0, 'rgba(5,13,24,0.52)');
            g.addColorStop(0.45, 'rgba(5,13,24,0.12)');
            g.addColorStop(1, 'rgba(5,13,24,0.72)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, H);

            // 电影级克制人文衬线金句（基线破出 + 两侧轻发丝线）
            const qP = clamp(lt / 0.68, 0, 1);
            const qTrack = lerp(4, 7.5, clamp(lt / 2.0, 0, 1)) * sc;
            const qY = H * (LAND ? 0.21 : 0.23);
            const qSz = (LAND ? 44 : 40) * sc;

            ctx.save();
            ctx.textBaseline = 'middle';
            ctx.font = `600 ${qSz}px "Noto Serif SC", serif`;
            ctx.fillStyle = '#FFFFFF';
            ctx.shadowColor = 'rgba(0,0,0,0.50)';
            ctx.shadowBlur = 22 * sc;
            const qW = measureTracked('以科技赋能每一位奋斗者', qTrack);
            drawMaskReveal(0, qY - qSz * 0.75, W, qSz * 1.5, qP, qSz * 0.75, () => {
              drawTrackedText('以科技赋能每一位奋斗者', W / 2, qY, qTrack, 'center');
            });
            const ruleW = 54 * sc * eOutQuart(qP);
            drawHairline(W / 2 - qW / 2 - 24 * sc - ruleW, qY, W / 2 - qW / 2 - 24 * sc, qY, 'rgba(94,234,212,0.65)', 1.2, true);
            drawHairline(W / 2 + qW / 2 + 24 * sc, qY, W / 2 + qW / 2 + 24 * sc + ruleW, qY, 'rgba(94,234,212,0.65)', 1.2, true);
            ctx.restore();
          } else {
            // 16.05 - 18.25s: 日出航拍 + 高级院线级巨幕标语「AI 越强 / 越要成长」
            const lt = t - 16.05;
            const elFut1 = await videoAt(vFuture, Math.min(4.92, 0.8 + lt * 1.0), { mode: 'clamp' });
            drawCoverVideo(elFut1, 0, 0, W, H, lerp(1.02, 1.10, lt / 2.2), 0, 0);

            const g = ctx.createRadialGradient(W / 2, H / 2, H * 0.08, W / 2, H / 2, Math.max(W, H) * 0.72);
            g.addColorStop(0, 'rgba(5,13,24,0.34)');
            g.addColorStop(1, 'rgba(5,13,24,0.74)');
            ctx.fillStyle = g;
            ctx.fillRect(0, 0, W, H);

            const p1 = clamp(lt / 0.56, 0, 1);
            const pLine = eOutQuart(clamp((lt - 0.42) / 0.52, 0, 1));
            const p2 = clamp((lt - 0.78) / 0.62, 0, 1);
            const pSub = clamp((lt - 1.18) / 0.55, 0, 1);

            const y1 = H * (LAND ? 0.39 : 0.41);
            const yMid = H * (LAND ? 0.48 : 0.48);
            const y2 = H * (LAND ? 0.57 : 0.55);
            const sz1 = (LAND ? 86 : 74) * sc;
            const sz2 = (LAND ? 92 : 78) * sc;

            ctx.save();
            ctx.textBaseline = 'middle';
            ctx.shadowColor = 'rgba(0,0,0,0.42)';
            ctx.shadowBlur = 28 * sc;

            // 第一行：纯白宽字距「AI 越强」破线升起 + 字距舒展呼吸
            const tr1 = lerp(8, 16, clamp(lt / 2.2, 0, 1)) * sc;
            drawMaskReveal(0, y1 - sz1 * 0.75, W, sz1 * 1.5, p1, sz1 * 0.75, () => {
              ctx.font = `700 ${sz1}px "Noto Sans SC", sans-serif`;
              ctx.fillStyle = '#FFFFFF';
              drawTrackedText('AI 越强', W / 2, y1, tr1, 'center');
            });

            // 中间从中心展开的极细银翠高光丝线
            if (pLine > 0.01) {
              const halfL = (LAND ? 170 : 140) * sc * pLine;
              drawHairline(W / 2 - halfL, yMid, W / 2 + halfL, yMid, 'rgba(167,243,208,0.72)', 1.4, true);
            }

            // 第二行：克制高雅香槟白→冰翠高光金属质感「越要成长」
            if (p2 > 0.005) {
              const tr2 = lerp(10, 18, clamp((lt - 0.78) / 1.5, 0, 1)) * sc;
              drawMaskReveal(0, y2 - sz2 * 0.75, W, sz2 * 1.5, p2, sz2 * 0.78, () => {
                ctx.font = `700 ${sz2}px "Noto Serif SC", serif`;
                const tg = ctx.createLinearGradient(W / 2 - 260 * sc, y2 - 40 * sc, W / 2 + 260 * sc, y2 + 40 * sc);
                tg.addColorStop(0, '#FFFFFF');
                tg.addColorStop(0.55, '#E6FFF5');
                tg.addColorStop(1, '#6EE7B7');
                ctx.fillStyle = tg;
                drawTrackedText('越要成长', W / 2, y2, tr2, 'center');
              });
            }

            // 极克制宽字距英文注脚
            if (pSub > 0.01) {
              const sy = H * (LAND ? 0.68 : 0.64);
              ctx.shadowBlur = 10 * sc;
              ctx.font = `400 ${(LAND ? 13.5 : 14.5) * sc}px "JetBrains Mono", monospace`;
              ctx.fillStyle = 'rgba(226,245,240,0.74)';
              drawMaskReveal(0, sy - 18 * sc, W, 36 * sc, pSub, 14 * sc, () => {
                drawTrackedText('EMPOWERING LIFELONG GROWTH IN THE AI ERA', W / 2, sy, (LAND ? 4.8 : 2.6) * sc, 'center');
              });
            }
            ctx.restore();
          }
        }

        // ════════════════════════════════════════════════════════
        // ACT 5 (18.25 - 21.20s): 环球青藤无框高奢品牌落版
        // ════════════════════════════════════════════════════════
        else {
          const lt = t - 18.25;
          const elFut2 = await videoAt(vFuture, Math.min(4.95, 3.0 + lt * 0.65), { mode: 'clamp' });
          drawCoverVideo(elFut2, 0, 0, W, H, lerp(1.10, 1.16, lt / 3.0), 0, 0);

          const bgA = lerp(0.76, 0.90, eOutQuart(clamp(lt / 0.85, 0, 1)));
          ctx.fillStyle = `rgba(4,11,20,${bgA.toFixed(3)})`;
          ctx.fillRect(0, 0, W, H);

          const glow = ctx.createRadialGradient(W / 2, H * 0.43, 10, W / 2, H * 0.43, Math.min(W, H) * 0.52);
          glow.addColorStop(0, 'rgba(0,196,140,0.18)');
          glow.addColorStop(0.55, 'rgba(56,189,248,0.06)');
          glow.addColorStop(1, 'rgba(4,11,20,0)');
          ctx.fillStyle = glow;
          ctx.fillRect(0, 0, W, H);

          const logoP = clamp(lt / 0.68, 0, 1);
          const nameP = clamp((lt - 0.24) / 0.62, 0, 1);
          const ruleP = eOutQuart(clamp((lt - 0.48) / 0.55, 0, 1));
          const subP  = clamp((lt - 0.56) / 0.58, 0, 1);
          const urlP  = clamp((lt - 0.84) / 0.56, 0, 1);

          const cy = H * 0.42;
          drawBrandLeaf(W / 2, cy - (LAND ? 92 : 106) * sc, (LAND ? 68 : 76) * sc, logoP);

          ctx.save();
          ctx.textBaseline = 'middle';

          // 品牌主名（高雅宽字距无框纯白）
          const nameSz = (LAND ? 68 : 72) * sc;
          drawMaskReveal(0, cy - nameSz * 0.65, W, nameSz * 1.3, nameP, 40 * sc, () => {
            ctx.font = `700 ${nameSz}px "Noto Serif SC", serif`;
            ctx.fillStyle = '#FFFFFF';
            drawTrackedText('环球青藤', W / 2, cy + 8 * sc, (LAND ? 14 : 12) * sc, 'center');
          });

          // 中心渐隐高光横线
          if (ruleP > 0.01) {
            const rw = (LAND ? 150 : 140) * sc * ruleP;
            drawHairline(W / 2 - rw, cy + (LAND ? 60 : 68) * sc, W / 2 + rw, cy + (LAND ? 60 : 68) * sc, 'rgba(94,234,212,0.55)', 1.2, true);
          }

          // 品牌升级副标 & 标语
          if (subP > 0.01) {
            const ySub = cy + (LAND ? 94 : 108) * sc;
            const ySlg = cy + (LAND ? 142 : 162) * sc;
            drawMaskReveal(0, ySub - 22 * sc, W, 44 * sc, subP, 16 * sc, () => {
              ctx.font = `400 ${(LAND ? 19 : 21) * sc}px "Noto Sans SC", sans-serif`;
              ctx.fillStyle = 'rgba(203,213,225,0.72)';
              drawTrackedText('原环球网校  ·  二十三周年品牌焕新', W / 2, ySub, 3.2 * sc, 'center');
            });
            drawMaskReveal(0, ySlg - 28 * sc, W, 56 * sc, clamp((lt - 0.68) / 0.58, 0, 1), 18 * sc, () => {
              ctx.font = `600 ${(LAND ? 28 : 30) * sc}px "Noto Sans SC", sans-serif`;
              const sg = ctx.createLinearGradient(W / 2 - 200 * sc, 0, W / 2 + 200 * sc, 0);
              sg.addColorStop(0, '#FFFFFF');
              sg.addColorStop(0.55, '#D1FAE5');
              sg.addColorStop(1, '#6EE7B7');
              ctx.fillStyle = sg;
              drawTrackedText('AI 越强，越要成长', W / 2, ySlg, 5.2 * sc, 'center');
            });
          }

          // 极简无框网址落款（彻底去除绿色胶囊框！）
          if (urlP > 0.01) {
            const uAlpha = eOutQuart(urlP);
            const uy = cy + (LAND ? 204 : 230) * sc;
            ctx.save();
            ctx.globalAlpha = uAlpha;
            ctx.font = `500 ${(LAND ? 16 : 18) * sc}px "JetBrains Mono", monospace`;
            ctx.fillStyle = 'rgba(226,248,240,0.86)';
            const uTxt = 'WWW.HQWX.COM';
            const uW = drawTrackedText(uTxt, W / 2, uy, 5.5 * sc, 'center');
            const wWing = (LAND ? 52 : 42) * sc * uAlpha;
            drawHairline(W / 2 - uW / 2 - 20 * sc - wWing, uy, W / 2 - uW / 2 - 20 * sc, uy, 'rgba(94,234,212,0.52)', 1, true);
            drawHairline(W / 2 + uW / 2 + 20 * sc, uy, W / 2 + uW / 2 + 20 * sc + wWing, uy, 'rgba(94,234,212,0.52)', 1, true);
            ctx.restore();
          }
          ctx.restore();
        }

        // 无框品牌水印 + 电影无框字幕
        drawBrandHeader(t);
        drawSubtitle(t);
      },
    };
  },

  async draw(ctx, t, s) {
    await s.render(ctx, t);
  },
});
