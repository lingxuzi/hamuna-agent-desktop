// G-046 实拍岗位操作培训（精品咖啡门店标准出品 4 步 SOP，22.5s）
// 核心特效：操作步骤识别条 · 逐帧对象追踪靶框 · 2.2× 圆形光学局部放大镜 · 无框分步字幕 · 实时 SOP 流程检查与放行认证
scene({
  id: 'G-046',
  name: '实拍岗位操作培训',
  dur: 22.5,
  still: 12.6,
  fonts: ['Noto Sans SC', 'JetBrains Mono'],

  async init() {
    let ctx = null;
    const sc = SHORT / 1080;
    const [A, trTxt, v1, v2, v3, v4] = await Promise.all([
      loadAssets(),
      loadText('sop_track.json'),
      loadVideo('sop_s1.mp4'),
      loadVideo('sop_s2.mp4'),
      loadVideo('sop_s3.mp4'),
      loadVideo('sop_s4.mp4'),
    ]);

    const TR = JSON.parse(trTxt).clips || {};
    const vo = A.items.find(it => it.kind === '旁白') || {};
    const voAt = Number(vo.at || 0.35);
    const voLines = (vo.lines || []).map(l => ({
      t0: voAt + l.t0,
      t1: voAt + l.t1,
      step: l.step,
      text: l.text,
    }));

    const eOutQuart = x => 1 - Math.pow(1 - clamp(x, 0, 1), 4);

    // 四大 SOP 工序配置（严格对齐语音实测静音间隔与 1:1 零重复帧 30fps 视频）
    const STEPS = [
      {
        idx: 1, key: 'sop_s1', vid: v1,
        t0: 3.25, t1: 7.00, vOffset: 0.15, checkAt: 6.15,
        short: '称粉布粉', title: '称豆定量 · 均匀布粉',
        target: '58mm 粉碗 / 布粉器', metric: '18.5g ±0.1g', sub: '粉层平整无空洞',
        spec: '18.5g 定量', loupeSide: 'right',
      },
      {
        idx: 2, key: 'sop_s2', vid: v2,
        t0: 7.00, t1: 11.05, vOffset: 0.00, checkAt: 10.20,
        short: '水平压粉', title: '15kg 恒力 · 水平压实',
        target: '校准压粉锤 / 粉饼面', metric: '15.0 kg · 0.0°', sub: '垂直施压零倾斜',
        spec: '15kg · 0° 水平', loupeSide: 'right',
      },
      {
        idx: 3, key: 'sop_s3', vid: v3,
        t0: 11.05, t1: 15.00, vOffset: 0.05, checkAt: 14.10,
        short: '恒压萃取', title: '9 Bar 恒压 · 黄金油脂',
        target: '双流萃取口 / 油脂液柱', metric: '9.0 BAR · 93℃', sub: '27s 虎斑纹油脂',
        spec: '9 Bar · 93℃', loupeSide: 'right',
      },
      {
        idx: 4, key: 'sop_s4', vid: v4,
        t0: 15.00, t1: 18.20, vOffset: 0.75, checkAt: 17.50,
        short: '奶泡出品', title: '60℃ 绵密奶泡 · 融合拉花',
        target: '拉花缸嘴 / 微奶泡杯面', metric: '60℃ · MICROFOAM', sub: '丝滑融合纹路清晰',
        spec: '60℃ 拉花融合', loupeSide: 'left',
      },
    ];

    function sampleTrack(key, sec) {
      const arr = TR[key];
      if (!arr || !arr.length) return [0.45, 0.82, 0.16, 0.22];
      const f = clamp(sec * 30, 0, arr.length - 1);
      const i0 = Math.floor(f), i1 = Math.min(arr.length - 1, i0 + 1), a = f - i0;
      const p0 = arr[i0], p1 = arr[i1];
      return [
        lerp(p0[0], p1[0], a),
        lerp(p0[1], p1[1], a),
        lerp(p0[2], p1[2], a),
        lerp(p0[3], p1[3], a),
      ];
    }

    // 绘制铺满视频并返回精确几何映射 {dx, dy, dw, dh, map(nx, ny)}，确保 16:9 与 9:16 追踪坐标 100% 像素对齐
    function drawSmartCover(v, x, y, w, h, zoom = 1.0, focusNx = 0.5, focusNy = 0.5) {
      const vw = v.videoWidth || 1920, vh = v.videoHeight || 1080;
      const base = Math.max(w / vw, h / vh) * zoom;
      const dw = vw * base, dh = vh * base;
      // 竖屏自动按追踪目标 focusNx 平移构图，防止偏左/偏右目标被裁出画外
      const idealDx = x + w * 0.5 - focusNx * dw;
      const idealDy = y + h * 0.5 - focusNy * dh;
      const dx = clamp(idealDx, x + w - dw, x);
      const dy = clamp(idealDy, y + h - dh, y);
      ctx.save();
      ctx.beginPath();
      ctx.rect(x, y, w, h);
      ctx.clip();
      ctx.drawImage(v, dx, dy, dw, dh);
      ctx.restore();
      return {
        dx, dy, dw, dh,
        map(nx, ny) { return [dx + nx * dw, dy + ny * dh]; },
        scaleW(nw) { return nw * dw; },
        scaleH(nh) { return nh * dh; },
      };
    }

    function drawHairline(x1, y1, x2, y2, col = 'rgba(255,255,255,0.18)', lw = 1) {
      ctx.save();
      ctx.strokeStyle = col;
      ctx.lineWidth = lw * sc;
      ctx.beginPath();
      ctx.moveTo(x1, y1);
      ctx.lineTo(x2, y2);
      ctx.stroke();
      ctx.restore();
    }

    function drawCheckIcon(cx, cy, r, prog = 1, col = '#10B981') {
      const p = eOutQuart(prog);
      if (p <= 0.01) return;
      ctx.save();
      ctx.beginPath();
      ctx.arc(cx, cy, r * (0.75 + 0.25 * p), 0, Math.PI * 2);
      ctx.fillStyle = col;
      ctx.fill();
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = Math.max(1.8, r * 0.24);
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.38, cy + r * 0.02);
      ctx.lineTo(cx - r * 0.08, cy + r * 0.32);
      ctx.lineTo(cx + r * 0.42, cy - r * 0.28);
      ctx.stroke();
      ctx.restore();
    }

    // 顶部极简「操作步骤识别条」（无廉价黑盒，采用建筑感暗咖磨砂顶栏 + 1px 细线 + 实时识别高亮）
    function drawTopStepper(t, activeStep) {
      const barH = (LAND ? 74 : 104) * sc;
      const bg = ctx.createLinearGradient(0, 0, 0, barH + 26 * sc);
      bg.addColorStop(0, 'rgba(14,11,9,0.88)');
      bg.addColorStop(0.75, 'rgba(14,11,9,0.68)');
      bg.addColorStop(1, 'rgba(14,11,9,0)');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, barH + 26 * sc);

      const padX = (LAND ? 48 : 34) * sc;
      const topY = (LAND ? 26 : 36) * sc;

      // 左侧 SOP 标识（极简无框）
      ctx.save();
      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#F59E0B';
      ctx.beginPath();
      ctx.arc(padX + 6 * sc, topY, 4.5 * sc, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `700 ${13 * sc}px "JetBrains Mono", monospace`;
      ctx.fillStyle = '#FCD34D';
      ctx.fillText('BARISTA SOP · 门店标准出品', padX + 18 * sc, topY + 0.5 * sc);

      // 右上实时识别状态（无胶囊）
      ctx.textAlign = 'right';
      const statusTxt = activeStep === 0
        ? 'STANDBY · 4 STEPS'
        : activeStep <= 4
          ? `DETECTED · STEP 0${activeStep}/04`
          : 'AUDIT · 4/4 PASSED';
      ctx.fillStyle = activeStep === 5 ? '#34D399' : '#E7E5E4';
      ctx.fillText(statusTxt, W - padX, topY + 0.5 * sc);

      // 4 步识别进度横轨
      const railY = (LAND ? 56 : 76) * sc;
      const totalW = W - padX * 2;
      const gap = (LAND ? 18 : 12) * sc;
      const segW = (totalW - gap * 3) / 4;

      STEPS.forEach((st, i) => {
        const sx = padX + i * (segW + gap);
        const done = t >= st.checkAt;
        const active = activeStep === st.idx;
        const segP = active ? clamp((t - st.t0) / (st.t1 - st.t0), 0, 1) : (done ? 1 : 0);

        // 底轨 2px
        ctx.fillStyle = 'rgba(255,255,255,0.16)';
        ctx.fillRect(sx, railY, segW, 2.5 * sc);
        if (segP > 0.005) {
          ctx.fillStyle = done ? '#10B981' : '#F59E0B';
          ctx.fillRect(sx, railY, segW * segP, 2.8 * sc);
        }

        // 步骤标签
        ctx.textAlign = 'left';
        ctx.font = `700 ${(LAND ? 12.5 : 13) * sc}px "JetBrains Mono", monospace`;
        ctx.fillStyle = done ? '#34D399' : active ? '#FCD34D' : 'rgba(231,229,228,0.45)';
        ctx.fillText(`0${st.idx}`, sx, railY - 12 * sc);

        ctx.font = `${active ? 700 : 500} ${(LAND ? 14 : 15) * sc}px "Noto Sans SC", sans-serif`;
        ctx.fillStyle = active ? '#FFFFFF' : done ? 'rgba(255,255,255,0.82)' : 'rgba(231,229,228,0.45)';
        ctx.fillText(st.short, sx + 24 * sc, railY - 12.5 * sc);

        if (done) {
          drawCheckIcon(sx + segW - 9 * sc, railY - 12.5 * sc, 7.5 * sc, clamp((t - st.checkAt) / 0.25, 0, 1));
        }
      });
      ctx.restore();
    }

    // 逐帧「对象追踪标注」+「2.2× 圆形光学局部放大镜」
    function drawTrackingAndLoupe(vEl, geom, tr, st, lt, t) {
      const [nx, ny, nbw, nbh] = tr;
      const [tx, ty] = geom.map(nx, ny);
      const bw = Math.max(96 * sc, geom.scaleW(nbw));
      const bh = Math.max(96 * sc, geom.scaleH(nbh));
      const pIn = eOutQuart(clamp(lt / 0.42, 0, 1));
      const done = t >= st.checkAt;
      const accent = done ? '#10B981' : '#F59E0B';

      // 1. 精密拐角 L 型追踪靶框（拒绝粗大方框，采用精密光学相机取景拐角）
      ctx.save();
      ctx.globalAlpha = pIn;
      const x0 = tx - bw / 2, y0 = ty - bh / 2, x1 = tx + bw / 2, y1 = ty + bh / 2;
      const arm = Math.min(bw, bh) * 0.22;
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.4 * sc;
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 10 * sc;
      ctx.beginPath();
      // TL
      ctx.moveTo(x0, y0 + arm); ctx.lineTo(x0, y0); ctx.lineTo(x0 + arm, y0);
      // TR
      ctx.moveTo(x1 - arm, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + arm);
      // BR
      ctx.moveTo(x1, y1 - arm); ctx.lineTo(x1, y1); ctx.lineTo(x1 - arm, y1);
      // BL
      ctx.moveTo(x0 + arm, y1); ctx.lineTo(x0, y1); ctx.lineTo(x0, y1 - arm);
      ctx.stroke();

      // 中心微细十字准星
      ctx.strokeStyle = 'rgba(255,255,255,0.72)';
      ctx.lineWidth = 1.2 * sc;
      ctx.beginPath();
      ctx.moveTo(tx - 8 * sc, ty); ctx.lineTo(tx + 8 * sc, ty);
      ctx.moveTo(tx, ty - 8 * sc); ctx.lineTo(tx, ty + 8 * sc);
      ctx.stroke();

      // 靶框上方轻盈追踪对象标注（极细引线 + 干净半透明标贴）
      const tagX = clamp(x0, 36 * sc, W - 260 * sc);
      const tagY = Math.max(118 * sc, y0 - 26 * sc);
      ctx.font = `700 ${13 * sc}px "JetBrains Mono", monospace`;
      const tagTxt = `TRACK · ${st.target}`;
      const tw = ctx.measureText(tagTxt).width + 20 * sc;
      ctx.fillStyle = 'rgba(14,11,9,0.74)';
      rr(ctx, tagX, tagY - 14 * sc, tw, 26 * sc, 5 * sc);
      ctx.fill();
      ctx.fillStyle = accent;
      ctx.fillRect(tagX, tagY - 14 * sc, 3 * sc, 26 * sc);
      ctx.fillStyle = '#FAFAF9';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(tagTxt, tagX + 11 * sc, tagY - 0.5 * sc);
      ctx.restore();

      // 2. 2.2× 圆形光学局部放大镜（严格对齐源视频 1920×1080 像素裁切，清晰可见咖啡粉/压粉水平面/黄金油脂/拉花奶泡）
      const loupeP = eOutQuart(clamp((lt - 0.20) / 0.48, 0, 1));
      if (loupeP <= 0.01) return;

      const R = (LAND ? 128 : 122) * sc;
      const lx = LAND
        ? (st.loupeSide === 'left' ? 204 * sc : W - 212 * sc)
        : (st.idx === 3 ? W - 182 * sc : 182 * sc);
      const ly = LAND ? H * 0.45 : H * 0.265;

      ctx.save();
      ctx.globalAlpha = loupeP;

      // 追踪目标 → 放大镜 精细折线连接（带柔光端点）
      const ang = Math.atan2(ly - ty, lx - tx);
      const sx0 = tx + Math.cos(ang) * (Math.min(bw, bh) * 0.48);
      const sy0 = ty + Math.sin(ang) * (Math.min(bw, bh) * 0.48);
      const ex0 = lx - Math.cos(ang) * (R + 6 * sc);
      const ey0 = ly - Math.sin(ang) * (R + 6 * sc);
      ctx.save();
      ctx.setLineDash([6 * sc, 5 * sc]);
      ctx.strokeStyle = 'rgba(252,211,77,0.75)';
      ctx.lineWidth = 1.6 * sc;
      ctx.beginPath();
      ctx.moveTo(sx0, sy0);
      ctx.lineTo(ex0, ey0);
      ctx.stroke();
      ctx.restore();

      // 放大镜深邃影棚悬浮投影
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.58)';
      ctx.shadowBlur = 32 * sc;
      ctx.shadowOffsetY = 12 * sc;
      ctx.beginPath();
      ctx.arc(lx, ly, R * (0.88 + 0.12 * loupeP), 0, Math.PI * 2);
      ctx.fillStyle = '#0F0C0A';
      ctx.fill();
      ctx.restore();

      // 2.2× 真高清放大裁切内容
      const curR = R * (0.88 + 0.12 * loupeP);
      const vw = vEl.videoWidth || 1920, vh = vEl.videoHeight || 1080;
      const cropH = vh / 2.25;
      const cropW = cropH; // 正圆 1:1 取样无拉伸
      const sx = clamp(nx * vw - cropW / 2, 0, vw - cropW);
      const sy = clamp(ny * vh - cropH / 2, 0, vh - cropH);

      ctx.save();
      ctx.beginPath();
      ctx.arc(lx, ly, curR - 3 * sc, 0, Math.PI * 2);
      ctx.clip();
      ctx.drawImage(vEl, sx, sy, cropW, cropH, lx - curR, ly - curR, curR * 2, curR * 2);

      // Step 2 专属：压粉水平仪 0.0° 光学参考线
      if (st.idx === 2) {
        drawHairline(lx - curR * 0.72, ly, lx + curR * 0.72, ly, 'rgba(52,211,153,0.85)', 1.5);
        ctx.fillStyle = '#10B981';
        ctx.beginPath();
        ctx.arc(lx, ly, 4.5 * sc, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // 极轻光学瞄准圆环
        ctx.strokeStyle = 'rgba(255,255,255,0.32)';
        ctx.lineWidth = 1.0 * sc;
        ctx.beginPath();
        ctx.arc(lx, ly, curR * 0.42, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();

      // 镜圈金属/玻璃高光描边 + 外刻度
      ctx.strokeStyle = accent;
      ctx.lineWidth = 2.8 * sc;
      ctx.beginPath();
      ctx.arc(lx, ly, curR, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = 'rgba(255,255,255,0.28)';
      ctx.lineWidth = 1.0 * sc;
      ctx.beginPath();
      ctx.arc(lx, ly, curR + 6 * sc, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.stroke();

      // 放大镜正下方极简无框参数读数（黑咖渐变托底，干净清晰）
      const capY = ly + curR + 24 * sc;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.75)';
      ctx.shadowBlur = 12 * sc;
      ctx.font = `800 ${13 * sc}px "JetBrains Mono", monospace`;
      ctx.fillStyle = accent;
      ctx.fillText(`2.2× OPTICAL ZOOM · ${st.metric}`, lx, capY);
      ctx.font = `600 ${15 * sc}px "Noto Sans SC", sans-serif`;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(st.sub, lx, capY + 22 * sc);
      ctx.restore();
    }

    // 侧边实时「SOP 流程检查单」（极简发丝线透明底，随工序实时打勾）
    function drawLiveChecklist(t, activeIdx) {
      const w = (LAND ? 266 : 246) * sc;
      const rowH = (LAND ? 40 : 42) * sc;
      const h = 38 * sc + rowH * 4 + 12 * sc;
      const x = LAND
        ? (activeIdx === 4 ? W - w - 48 * sc : 48 * sc)
        : 34 * sc;
      const y = LAND ? 114 * sc : H - h - 178 * sc;

      ctx.save();
      rr(ctx, x, y, w, h, 10 * sc);
      ctx.fillStyle = 'rgba(14,11,9,0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(255,255,255,0.14)';
      ctx.lineWidth = 1.0 * sc;
      ctx.stroke();

      ctx.textBaseline = 'middle';
      ctx.textAlign = 'left';
      ctx.font = `700 ${12 * sc}px "JetBrains Mono", monospace`;
      ctx.fillStyle = '#FCD34D';
      const doneCnt = STEPS.filter(s => t >= s.checkAt).length;
      ctx.fillText(`SOP CHECKLIST`, x + 16 * sc, y + 20 * sc);
      ctx.textAlign = 'right';
      ctx.fillStyle = doneCnt === 4 ? '#34D399' : '#D6D3D1';
      ctx.fillText(`${doneCnt}/4`, x + w - 16 * sc, y + 20 * sc);
      drawHairline(x + 14 * sc, y + 36 * sc, x + w - 14 * sc, y + 36 * sc, 'rgba(255,255,255,0.12)', 1);

      STEPS.forEach((st, i) => {
        const ry = y + 38 * sc + i * rowH + rowH / 2;
        const done = t >= st.checkAt;
        const active = st.idx === activeIdx;

        if (done) {
          drawCheckIcon(x + 24 * sc, ry, 8.5 * sc, clamp((t - st.checkAt) / 0.28, 0, 1));
        } else {
          ctx.strokeStyle = active ? '#F59E0B' : 'rgba(255,255,255,0.28)';
          ctx.lineWidth = 1.6 * sc;
          ctx.beginPath();
          ctx.arc(x + 24 * sc, ry, 7.5 * sc, 0, Math.PI * 2);
          ctx.stroke();
          if (active) {
            ctx.fillStyle = '#F59E0B';
            ctx.beginPath();
            ctx.arc(x + 24 * sc, ry, 3.2 * sc, 0, Math.PI * 2);
            ctx.fill();
          }
        }

        ctx.textAlign = 'left';
        ctx.font = `${active ? 700 : 500} ${14.5 * sc}px "Noto Sans SC", sans-serif`;
        ctx.fillStyle = done ? '#A7F3D0' : active ? '#FFFFFF' : 'rgba(231,229,228,0.55)';
        ctx.fillText(st.short, x + 42 * sc, ry);

        ctx.textAlign = 'right';
        ctx.font = `600 ${12 * sc}px "JetBrains Mono", monospace`;
        ctx.fillStyle = done ? '#34D399' : active ? '#FCD34D' : 'rgba(231,229,228,0.42)';
        ctx.fillText(st.spec, x + w - 16 * sc, ry);
      });
      ctx.restore();
    }

    // 电影级无框分步字幕（底部暗羽化托底 + 步骤微标识 + 清晰白字，零黑框胶囊）
    function drawStepSubtitle(t) {
      const cur = voLines.find(l => t >= l.t0 - 0.05 && t <= l.t1 + 0.14);
      if (!cur) return;
      const aIn = eOutQuart(clamp((t - (cur.t0 - 0.05)) / 0.22, 0, 1));
      const aOut = 1 - clamp((t - (cur.t1 - 0.04)) / 0.18, 0, 1);
      const alpha = aIn * aOut;
      if (alpha <= 0.01) return;

      const scrimH = (LAND ? 148 : 210) * sc;
      const sg = ctx.createLinearGradient(0, H - scrimH, 0, H);
      sg.addColorStop(0, 'rgba(12,9,7,0)');
      sg.addColorStop(0.55, `rgba(12,9,7,${(0.38 * alpha).toFixed(3)})`);
      sg.addColorStop(1, `rgba(12,9,7,${(0.72 * alpha).toFixed(3)})`);
      ctx.fillStyle = sg;
      ctx.fillRect(0, H - scrimH, W, scrimH);

      ctx.save();
      ctx.globalAlpha = alpha;
      const y = H - (LAND ? 46 : 86) * sc + (1 - aIn) * 6 * sc;
      const sz = (LAND ? 26 : 29) * sc;
      ctx.textBaseline = 'middle';

      const prefix = cur.step >= 1 && cur.step <= 4
        ? `STEP 0${cur.step}`
        : cur.step === 5 ? 'QC PASS' : 'SOP';
      const pCol = cur.step === 5 ? '#34D399' : '#FBBF24';

      ctx.font = `700 ${(LAND ? 14 : 15) * sc}px "JetBrains Mono", monospace`;
      const pw = ctx.measureText(prefix).width;
      ctx.font = `600 ${sz}px "Noto Sans SC", sans-serif`;
      const tw = ctx.measureText(cur.text).width;
      const gap = 16 * sc;
      const total = pw + gap + 12 * sc + tw;
      const x0 = W / 2 - total / 2;

      ctx.shadowColor = 'rgba(0,0,0,0.72)';
      ctx.shadowBlur = 14 * sc;
      ctx.textAlign = 'left';
      ctx.font = `800 ${(LAND ? 14 : 15) * sc}px "JetBrains Mono", monospace`;
      ctx.fillStyle = pCol;
      ctx.fillText(prefix, x0, y + 1 * sc);
      drawHairline(x0 + pw + 10 * sc, y - 9 * sc, x0 + pw + 10 * sc, y + 9 * sc, 'rgba(255,255,255,0.35)', 1.2);
      ctx.font = `500 ${sz}px "Noto Sans SC", sans-serif`;
      ctx.fillStyle = '#FAFAF9';
      ctx.fillText(cur.text, x0 + pw + gap + 10 * sc, y);
      ctx.restore();
    }

    return {
      async render(_ctx, t) {
        ctx = _ctx;
        ctx.fillStyle = '#0F0C0A';
        ctx.fillRect(0, 0, W, H);

        // ════════════════════════════════════════════════════════
        // INTRO (0.00 - 3.25s): 四工序 2×2 实景总览 + SOP 开场标题
        // ════════════════════════════════════════════════════════
        if (t < 3.25) {
          const [e1, e2, e3, e4] = await Promise.all([
            videoAt(v1, t, { mode: 'clamp' }),
            videoAt(v2, t, { mode: 'clamp' }),
            videoAt(v3, t, { mode: 'clamp' }),
            videoAt(v4, t, { mode: 'clamp' }),
          ]);
          const vids = [e1, e2, e3, e4];
          const zoomOut = eInOutCubic(clamp((t - 2.75) / 0.50, 0, 1));

          ctx.save();
          if (zoomOut > 0.001) {
            // 末尾 0.5s 向左上角第 1 步平滑推进衔接正片
            const z = lerp(1.0, 1.38, zoomOut);
            ctx.translate(W * 0.25, H * 0.25);
            ctx.scale(z, z);
            ctx.translate(-W * 0.25, -H * 0.25);
          }

          const gap = 4 * sc;
          const cw = (W - gap) / 2, ch = (H - gap) / 2;
          vids.forEach((vEl, i) => {
            const col = i % 2, row = Math.floor(i / 2);
            const x = col * (cw + gap), y = row * (ch + gap);
            const focus = i === 2 ? 0.30 : 0.48;
            drawSmartCover(vEl, x, y, cw, ch, 1.04, focus, 0.58);
            ctx.fillStyle = 'rgba(14,11,9,0.44)';
            ctx.fillRect(x, y, cw, ch);

            // 每格极简编号与工序名（下排置格内上方，完全避让底部字幕）
            const p = eOutQuart(clamp((t - i * 0.14) / 0.45, 0, 1));
            ctx.save();
            ctx.globalAlpha = p;
            const tx = x + 26 * sc, ty = y + (row === 0 ? 104 : 52) * sc;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.font = `700 ${13 * sc}px "JetBrains Mono", monospace`;
            ctx.fillStyle = '#FBBF24';
            ctx.fillText(`STEP 0${i + 1}`, tx, ty - 22 * sc);
            ctx.font = `700 ${(LAND ? 24 : 22) * sc}px "Noto Sans SC", sans-serif`;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText(STEPS[i].short, tx, ty + 4 * sc);
            ctx.restore();
          });
          ctx.restore();

          // 中央电影级 SOP 开场标题带（无框，极柔水平暗带衬托）
          const hP = eOutQuart(clamp((t - 0.15) / 0.55, 0, 1)) * (1 - zoomOut);
          if (hP > 0.01) {
            ctx.save();
            ctx.globalAlpha = hP;
            const bandH = (LAND ? 186 : 210) * sc;
            const bg = ctx.createLinearGradient(0, H / 2 - bandH / 2, 0, H / 2 + bandH / 2);
            bg.addColorStop(0, 'rgba(14,11,9,0)');
            bg.addColorStop(0.25, 'rgba(14,11,9,0.82)');
            bg.addColorStop(0.75, 'rgba(14,11,9,0.82)');
            bg.addColorStop(1, 'rgba(14,11,9,0)');
            ctx.fillStyle = bg;
            ctx.fillRect(0, H / 2 - bandH / 2, W, bandH);

            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.font = `700 ${(LAND ? 15 : 16) * sc}px "JetBrains Mono", monospace`;
            ctx.fillStyle = '#FBBF24';
            ctx.fillText('STORE OPERATION TRAINING · 门店标准作业指导', W / 2, H / 2 - 42 * sc);
            ctx.font = `900 ${(LAND ? 56 : 46) * sc}px "Noto Sans SC", sans-serif`;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText('精品咖啡标准出品 4 步 SOP', W / 2, H / 2 + 8 * sc);
            drawHairline(W / 2 - 140 * sc * hP, H / 2 + 52 * sc, W / 2 + 140 * sc * hP, H / 2 + 52 * sc, 'rgba(251,191,36,0.65)', 1.5);
            ctx.restore();
          }

          drawTopStepper(t, 0);
        }

        // ════════════════════════════════════════════════════════
        // STEPS 1-4 (3.25 - 18.20s): 实拍工序 + 追踪靶框 + 2.2× 放大镜 + 实时核查单
        // ════════════════════════════════════════════════════════
        else if (t < 18.20) {
          const st = STEPS.find(s => t >= s.t0 && t < s.t1) || STEPS[3];
          const lt = t - st.t0;
          const vTime = clamp(st.vOffset + lt, 0, 4.00);
          const vEl = await videoAt(st.vid, vTime, { mode: 'clamp' });
          const tr = sampleTrack(st.key, vTime);

          // 1:1 零重复帧顺滑单向微推 + 竖屏智能跟焦裁切
          const zoom = 1.01 + 0.035 * clamp(lt / (st.t1 - st.t0), 0, 1);
          const focusNx = LAND ? 0.50 : clamp(tr[0] + (st.idx === 3 ? 0.08 : 0.0), 0.22, 0.78);
          const geom = drawSmartCover(vEl, 0, 0, W, H, zoom, focusNx, 0.56);

          // 对象追踪框 + 2.2× 圆形光学放大镜
          drawTrackingAndLoupe(vEl, geom, tr, st, lt, t);
          // 实时 SOP 检查清单
          drawLiveChecklist(t, st.idx);
          // 顶部四步操作识别条
          drawTopStepper(t, st.idx);
        }

        // ════════════════════════════════════════════════════════
        // ACT 5 (18.20 - 22.50s): 全流程 4/4 质检核查与准予出品认证
        // ════════════════════════════════════════════════════════
        else {
          const lt = t - 18.20;
          const [e1, e2, e3, e4] = await Promise.all([
            videoAt(v1, 3.65, { mode: 'clamp' }),
            videoAt(v2, 3.65, { mode: 'clamp' }),
            videoAt(v3, 3.60, { mode: 'clamp' }),
            videoAt(v4, 2.8 + lt * 0.35, { mode: 'pingpong' }),
          ]);

          // 背景暖咖暗化实景
          drawSmartCover(e4, 0, 0, W, H, 1.08 + lt * 0.01, 0.5, 0.5);
          ctx.fillStyle = 'rgba(14,11,9,0.84)';
          ctx.fillRect(0, 0, W, H);

          const pIn = eOutQuart(clamp(lt / 0.52, 0, 1));
          const padX = (LAND ? 68 : 40) * sc;

          if (LAND) {
            // 左侧：成品拉花主图 + 下方 4 步微缩实拍核查条
            const leftW = W * 0.44;
            const heroY = 128 * sc;
            const heroH = 480 * sc;
            ctx.save();
            ctx.globalAlpha = pIn;
            rr(ctx, padX, heroY, leftW, heroH, 14 * sc);
            ctx.clip();
            drawSmartCover(e4, padX, heroY, leftW, heroH, 1.05, 0.5, 0.55);
            ctx.restore();
            ctx.save();
            ctx.globalAlpha = pIn;
            rr(ctx, padX, heroY, leftW, heroH, 14 * sc);
            ctx.strokeStyle = 'rgba(255,255,255,0.20)';
            ctx.lineWidth = 1.2 * sc;
            ctx.stroke();

            // 4 步实证缩略条
            const thY = heroY + heroH + 18 * sc;
            const thGap = 12 * sc;
            const thW = (leftW - thGap * 3) / 4;
            const thH = 116 * sc;
            [e1, e2, e3, e4].forEach((ev, i) => {
              const tx = padX + i * (thW + thGap);
              ctx.save();
              rr(ctx, tx, thY, thW, thH, 8 * sc);
              ctx.clip();
              drawSmartCover(ev, tx, thY, thW, thH, 1.06, i === 2 ? 0.28 : 0.46, 0.72);
              ctx.restore();
              drawCheckIcon(tx + thW - 14 * sc, thY + 14 * sc, 9 * sc, 1);
            });
            ctx.restore();

            // 右侧：无框建筑感 SOP 4/4 质检报告与放行印章
            const rx = padX + leftW + 64 * sc;
            const rw = W - rx - padX;
            const ry = 136 * sc;
            ctx.save();
            ctx.globalAlpha = pIn;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.font = `700 ${13 * sc}px "JetBrains Mono", monospace`;
            ctx.fillStyle = '#34D399';
            ctx.fillText('FINAL QUALITY AUDIT · 出品全流程核查', rx, ry);
            ctx.font = `900 ${42 * sc}px "Noto Sans SC", sans-serif`;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText('四项标准全部达标', rx, ry + 50 * sc);

            const listY = ry + 110 * sc;
            const rowH = 92 * sc;
            drawHairline(rx, listY, rx + rw, listY, 'rgba(255,255,255,0.14)', 1);
            STEPS.forEach((st, i) => {
              const rp = eOutQuart(clamp((lt - (0.15 + i * 0.14)) / 0.36, 0, 1));
              const iy = listY + i * rowH;
              ctx.save();
              ctx.globalAlpha = pIn * rp;
              drawHairline(rx, iy + rowH, rx + rw, iy + rowH, 'rgba(255,255,255,0.12)', 1);
              drawCheckIcon(rx + 18 * sc, iy + rowH / 2, 13 * sc, rp);
              ctx.font = `700 ${22 * sc}px "Noto Sans SC", sans-serif`;
              ctx.fillStyle = '#FFFFFF';
              ctx.textAlign = 'left';
              ctx.fillText(`0${st.idx}  ${st.title}`, rx + 46 * sc, iy + rowH * 0.38);
              ctx.font = `500 ${15 * sc}px "Noto Sans SC", sans-serif`;
              ctx.fillStyle = 'rgba(231,229,228,0.68)';
              ctx.fillText(st.sub, rx + 46 * sc, iy + rowH * 0.72);
              ctx.textAlign = 'right';
              ctx.font = `700 ${16 * sc}px "JetBrains Mono", monospace`;
              ctx.fillStyle = '#34D399';
              ctx.fillText(st.metric, rx + rw, iy + rowH / 2);
              ctx.restore();
            });

            // 准予出品核查章（19.65s 伴随定音落地）
            const stP = eOutBack(clamp((lt - 1.35) / 0.45, 0, 1));
            if (stP > 0.01) {
              const sy = listY + rowH * 4 + 54 * sc;
              ctx.save();
              ctx.globalAlpha = clamp((lt - 1.35) / 0.25, 0, 1);
              ctx.translate(rx + rw / 2, sy);
              ctx.scale(1.18 - 0.18 * stP, 1.18 - 0.18 * stP);
              rr(ctx, -rw / 2, -32 * sc, rw, 64 * sc, 10 * sc);
              ctx.fillStyle = 'rgba(16,185,129,0.16)';
              ctx.fill();
              ctx.strokeStyle = '#10B981';
              ctx.lineWidth = 2 * sc;
              ctx.stroke();
              ctx.textAlign = 'center';
              ctx.font = `900 ${22 * sc}px "Noto Sans SC", sans-serif`;
              ctx.fillStyle = '#A7F3D0';
              ctx.fillText('✓  SOP 4/4 核查通过  ·  准予出品', 0, 1 * sc);
              ctx.restore();
            }
            ctx.restore();
          } else {
            // 竖屏：上方成品主图 + 4 步缩略条，下方无框核查清单与准予出品章
            const cw = W - padX * 2;
            const heroY = 140 * sc;
            const heroH = 420 * sc;
            ctx.save();
            ctx.globalAlpha = pIn;
            rr(ctx, padX, heroY, cw, heroH, 14 * sc);
            ctx.clip();
            drawSmartCover(e4, padX, heroY, cw, heroH, 1.05, 0.5, 0.56);
            ctx.restore();

            const thY = heroY + heroH + 16 * sc;
            const thGap = 10 * sc;
            const thW = (cw - thGap * 3) / 4;
            const thH = 128 * sc;
            [e1, e2, e3, e4].forEach((ev, i) => {
              const tx = padX + i * (thW + thGap);
              ctx.save();
              ctx.globalAlpha = pIn;
              rr(ctx, tx, thY, thW, thH, 8 * sc);
              ctx.clip();
              drawSmartCover(ev, tx, thY, thW, thH, 1.08, i === 2 ? 0.28 : 0.46, 0.72);
              ctx.restore();
              drawCheckIcon(tx + thW - 14 * sc, thY + 14 * sc, 9 * sc, 1);
            });

            const ry = thY + thH + 46 * sc;
            ctx.save();
            ctx.globalAlpha = pIn;
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.font = `700 ${14 * sc}px "JetBrains Mono", monospace`;
            ctx.fillStyle = '#34D399';
            ctx.fillText('FINAL QUALITY AUDIT · 全流程核查', padX, ry);
            ctx.font = `900 ${40 * sc}px "Noto Sans SC", sans-serif`;
            ctx.fillStyle = '#FFFFFF';
            ctx.fillText('四项标准全部达标', padX, ry + 50 * sc);

            const listY = ry + 96 * sc;
            const rowH = 90 * sc;
            drawHairline(padX, listY, padX + cw, listY, 'rgba(255,255,255,0.14)', 1);
            STEPS.forEach((st, i) => {
              const rp = eOutQuart(clamp((lt - (0.15 + i * 0.14)) / 0.36, 0, 1));
              const iy = listY + i * rowH;
              ctx.save();
              ctx.globalAlpha = pIn * rp;
              drawHairline(padX, iy + rowH, padX + cw, iy + rowH, 'rgba(255,255,255,0.12)', 1);
              drawCheckIcon(padX + 18 * sc, iy + rowH / 2, 13 * sc, rp);
              ctx.font = `700 ${22 * sc}px "Noto Sans SC", sans-serif`;
              ctx.fillStyle = '#FFFFFF';
              ctx.textAlign = 'left';
              ctx.fillText(`0${st.idx}  ${st.short}`, padX + 46 * sc, iy + rowH * 0.36);
              ctx.font = `500 ${15.5 * sc}px "Noto Sans SC", sans-serif`;
              ctx.fillStyle = 'rgba(231,229,228,0.68)';
              ctx.fillText(st.sub, padX + 46 * sc, iy + rowH * 0.70);
              ctx.textAlign = 'right';
              ctx.font = `700 ${16 * sc}px "JetBrains Mono", monospace`;
              ctx.fillStyle = '#34D399';
              ctx.fillText(st.spec, padX + cw, iy + rowH / 2);
              ctx.restore();
            });

            const stP = eOutBack(clamp((lt - 1.35) / 0.45, 0, 1));
            if (stP > 0.01) {
              const sy = listY + rowH * 4 + 54 * sc;
              ctx.save();
              ctx.globalAlpha = clamp((lt - 1.35) / 0.25, 0, 1);
              ctx.translate(W / 2, sy);
              ctx.scale(1.16 - 0.16 * stP, 1.16 - 0.16 * stP);
              rr(ctx, -cw / 2, -34 * sc, cw, 68 * sc, 12 * sc);
              ctx.fillStyle = 'rgba(16,185,129,0.16)';
              ctx.fill();
              ctx.strokeStyle = '#10B981';
              ctx.lineWidth = 2.2 * sc;
              ctx.stroke();
              ctx.textAlign = 'center';
              ctx.font = `900 ${24 * sc}px "Noto Sans SC", sans-serif`;
              ctx.fillStyle = '#A7F3D0';
              ctx.fillText('✓  SOP 4/4 核查通过  ·  准予出品', 0, 1 * sc);
              ctx.restore();
            }
            ctx.restore();
          }

          drawTopStepper(t, 5);
        }

        // 全局无框分步同步字幕
        drawStepSubtitle(t);
      },
    };
  },

  async draw(ctx, t, s) {
    await s.render(ctx, t);
  },
});
