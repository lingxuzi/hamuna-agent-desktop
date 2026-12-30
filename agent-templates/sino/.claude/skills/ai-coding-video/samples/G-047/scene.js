// G-047 正误对比与纠错教学（摄影三脚架快装板防滑脱组装纠错，24.8s）
// 完整 6 项教学视觉特效：
// 幕1 (0.00-6.55s): 50/50 实时双屏正误对比（平推滑脱 vs 30°斜卡稳固）
// 幕2 (6.55-12.45s): 追踪聚光灯局部高亮 + 0.5× 慢动作回放 + 红色错误引线标注
// 幕3 (12.45-16.05s): Canvas 2D 45° 燕尾槽力学剖面动画原因解释（单侧悬空倾覆 vs 双向咬合+保险销）
// 幕4 (16.05-24.80s): 2.2× 光学放大镜正确三步示范 + 讲师轻提复检与防滑脱口诀
scene({
  id: 'G-047',
  name: '正误对比与纠错教学',
  dur: 24.8,
  still: 3.55,
  fonts: ['Noto Sans SC', 'JetBrains Mono'],

  async init() {
    let ctx = null;
    const sc = SHORT / 1080;
    const [A, trTxt, vWrong, vRight, vCheck] = await Promise.all([
      loadAssets(),
      loadText('asm_track.json'),
      loadVideo('asm_wrong.mp4'),
      loadVideo('asm_right.mp4'),
      loadVideo('asm_check.mp4'),
    ]);

    const TR = JSON.parse(trTxt).clips || {};
    const vo = A.items.find(it => it.kind === '旁白') || {};
    const voAt = Number(vo.at || 0.35);
    const voLines = (vo.lines || []).map(l => ({
      t0: voAt + l.t0,
      t1: voAt + l.t1,
      phase: l.phase,
      text: l.text,
    }));

    const eOutQuart = x => 1 - Math.pow(1 - clamp(x, 0, 1), 4);

    const COL = {
      err: '#EF4444',
      errSoft: '#FCA5A5',
      ok: '#10B981',
      okSoft: '#6EE7B7',
      ink: '#0B111C',
      slate: '#CBD5E1',
    };

    function sampleTrack(key, sec) {
      const arr = TR[key];
      if (!arr || !arr.length) return [0.50, 0.56, 0.18, 0.16];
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

    function drawSmartCover(v, x, y, w, h, zoom = 1.0, focusNx = 0.5, focusNy = 0.5) {
      const vw = v.videoWidth || 1920, vh = v.videoHeight || 1080;
      const base = Math.max(w / vw, h / vh) * zoom;
      const dw = vw * base, dh = vh * base;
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

    function drawReticle(tx, ty, bw, bh, col, alpha = 1) {
      ctx.save();
      ctx.globalAlpha *= alpha;
      const x0 = tx - bw / 2, y0 = ty - bh / 2, x1 = tx + bw / 2, y1 = ty + bh / 2;
      const arm = Math.min(bw, bh) * 0.25;
      ctx.strokeStyle = col;
      ctx.lineWidth = 2.4 * sc;
      ctx.shadowColor = 'rgba(0,0,0,0.45)';
      ctx.shadowBlur = 8 * sc;
      ctx.beginPath();
      ctx.moveTo(x0, y0 + arm); ctx.lineTo(x0, y0); ctx.lineTo(x0 + arm, y0);
      ctx.moveTo(x1 - arm, y0); ctx.lineTo(x1, y0); ctx.lineTo(x1, y0 + arm);
      ctx.moveTo(x1, y1 - arm); ctx.lineTo(x1, y1); ctx.lineTo(x1 - arm, y1);
      ctx.moveTo(x0 + arm, y1); ctx.lineTo(x0, y1); ctx.lineTo(x0, y1 - arm);
      ctx.stroke();
      ctx.restore();
    }

    // 顶部阶段导航极简无框眉栏（零胶囊盒）
    function drawTopPhaseBar(phaseCode, phaseTitle, accent) {
      const h = (LAND ? 66 : 86) * sc;
      const g = ctx.createLinearGradient(0, 0, 0, h + 28 * sc);
      g.addColorStop(0, 'rgba(11,17,28,0.86)');
      g.addColorStop(0.7, 'rgba(11,17,28,0.52)');
      g.addColorStop(1, 'rgba(11,17,28,0)');
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, h + 28 * sc);

      const padX = (LAND ? 46 : 34) * sc;
      const y = (LAND ? 32 : 44) * sc;
      ctx.save();
      ctx.textBaseline = 'middle';
      ctx.fillStyle = accent;
      ctx.fillRect(padX, y - 9 * sc, 3.5 * sc, 18 * sc);
      ctx.textAlign = 'left';
      ctx.font = `700 ${13.5 * sc}px "JetBrains Mono", monospace`;
      ctx.fillStyle = accent;
      ctx.fillText(phaseCode, padX + 14 * sc, y);
      const wC = ctx.measureText(phaseCode).width;
      ctx.font = `600 ${(LAND ? 17 : 18) * sc}px "Noto Sans SC", sans-serif`;
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(phaseTitle, padX + 28 * sc + wC, y);

      ctx.textAlign = 'right';
      ctx.font = `600 ${12.5 * sc}px "JetBrains Mono", monospace`;
      ctx.fillStyle = 'rgba(203,213,225,0.72)';
      ctx.fillText('ARCA-SWISS · 组装纠错教学', W - padX, y);
      ctx.restore();
    }

    // 无框电影级教学字幕（底部羽化暗底 + 阶段色标，绝不套黑框）
    function drawSubtitle(t) {
      const cur = voLines.find(l => t >= l.t0 - 0.05 && t <= l.t1 + 0.14);
      if (!cur) return;
      const aIn = eOutQuart(clamp((t - (cur.t0 - 0.05)) / 0.22, 0, 1));
      const aOut = 1 - clamp((t - (cur.t1 - 0.04)) / 0.18, 0, 1);
      const alpha = aIn * aOut;
      if (alpha <= 0.01) return;

      const scrimH = (LAND ? 142 : 206) * sc;
      const sg = ctx.createLinearGradient(0, H - scrimH, 0, H);
      sg.addColorStop(0, 'rgba(11,17,28,0)');
      sg.addColorStop(0.55, `rgba(11,17,28,${(0.42 * alpha).toFixed(3)})`);
      sg.addColorStop(1, `rgba(11,17,28,${(0.78 * alpha).toFixed(3)})`);
      ctx.fillStyle = sg;
      ctx.fillRect(0, H - scrimH, W, scrimH);

      const tagMap = {
        VS: ['对比', '#38BDF8'],
        ERR: ['纠错', COL.err],
        WHY: ['原理', '#FBBF24'],
        OK: ['示范', COL.ok],
        CHK: ['复检', COL.ok],
      };
      const [tag, col] = tagMap[cur.phase] || ['教学', '#38BDF8'];

      ctx.save();
      ctx.globalAlpha = alpha;
      const y = H - (LAND ? 46 : 84) * sc + (1 - aIn) * 6 * sc;
      const sz = (LAND ? 25 : 28) * sc;
      ctx.textBaseline = 'middle';
      ctx.shadowColor = 'rgba(0,0,0,0.72)';
      ctx.shadowBlur = 14 * sc;

      ctx.font = `800 ${(LAND ? 14.5 : 16) * sc}px "Noto Sans SC", sans-serif`;
      const pw = ctx.measureText(tag).width;
      ctx.font = `500 ${sz}px "Noto Sans SC", sans-serif`;
      const tw = ctx.measureText(cur.text).width;
      const total = pw + 26 * sc + tw;
      const x0 = W / 2 - total / 2;

      ctx.textAlign = 'left';
      ctx.font = `800 ${(LAND ? 14.5 : 16) * sc}px "Noto Sans SC", sans-serif`;
      ctx.fillStyle = col;
      ctx.fillText(tag, x0, y);
      drawHairline(x0 + pw + 11 * sc, y - 9 * sc, x0 + pw + 11 * sc, y + 9 * sc, 'rgba(255,255,255,0.34)', 1.2);
      ctx.font = `500 ${sz}px "Noto Sans SC", sans-serif`;
      ctx.fillStyle = '#F8FAFC';
      ctx.fillText(cur.text, x0 + pw + 24 * sc, y);
      ctx.restore();
    }

    // 绘制精密 45° 燕尾槽力学剖面图（Act 3 原因解释核心视觉）
    function drawDovetailDiagram(x, y, w, h, isWrong, lt) {
      // 极简卡片面板（深蓝图纸风，细发丝描边）
      ctx.save();
      rr(ctx, x, y, w, h, 14 * sc);
      ctx.fillStyle = isWrong ? 'rgba(30,14,18,0.68)' : 'rgba(10,28,24,0.68)';
      ctx.fill();
      ctx.strokeStyle = isWrong ? 'rgba(239,68,68,0.45)' : 'rgba(16,185,129,0.48)';
      ctx.lineWidth = 1.4 * sc;
      ctx.stroke();

      // 顶部彩条
      ctx.fillStyle = isWrong ? COL.err : COL.ok;
      ctx.fillRect(x + 24 * sc, y, 88 * sc, 3 * sc);

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `800 ${(LAND ? 13 : 14) * sc}px "JetBrains Mono", monospace`;
      ctx.fillStyle = isWrong ? COL.errSoft : COL.okSoft;
      ctx.fillText(isWrong ? '✗ WRONG MECHANICS · 错因解析' : '✓ CORRECT INTERLOCK · 正确咬合', x + 24 * sc, y + 32 * sc);

      ctx.font = `800 ${(LAND ? 26 : 25) * sc}px "Noto Sans SC", sans-serif`;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(isWrong ? '单侧悬空 → 倾覆滑脱' : '双向 45° 燕尾自锁 + 保险销', x + 24 * sc, y + 66 * sc);

      // 居中机械剖面画布坐标系
      const cx = x + w * 0.5;
      const cy = y + h * (LAND ? 0.54 : 0.51);
      const u = Math.min(w, h) / 435;

      // 1. 黑色 CNC 底座 + 左右 45° 燕尾夹口（固定左颚 + 可调右颚）
      const baseW = 240 * u, baseH = 54 * u;
      const jawH = 44 * u, slotHalf = 74 * u, lipOver = 22 * u;

      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = '#64748B';
      ctx.lineWidth = 2 * u;

      // 底座矩形
      ctx.beginPath();
      ctx.rect(cx - baseW / 2, cy + 28 * u, baseW, baseH);
      ctx.fill(); ctx.stroke();

      // 左 45° 燕尾夹颚
      ctx.beginPath();
      ctx.moveTo(cx - baseW / 2, cy + 28 * u);
      ctx.lineTo(cx - baseW / 2, cy + 28 * u - jawH);
      ctx.lineTo(cx - slotHalf + lipOver, cy + 28 * u - jawH);
      ctx.lineTo(cx - slotHalf, cy + 28 * u);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // 右 45° 燕尾夹颚
      ctx.beginPath();
      ctx.moveTo(cx + baseW / 2, cy + 28 * u);
      ctx.lineTo(cx + baseW / 2, cy + 28 * u - jawH);
      ctx.lineTo(cx + slotHalf - lipOver, cy + 28 * u - jawH);
      ctx.lineTo(cx + slotHalf, cy + 28 * u);
      ctx.closePath();
      ctx.fill(); ctx.stroke();

      // 右侧银色锁紧旋钮
      ctx.fillStyle = '#94A3B8';
      ctx.fillRect(cx + baseW / 2, cy + 44 * u, 36 * u, 22 * u);
      ctx.fillStyle = '#CBD5E1';
      ctx.fillRect(cx + baseW / 2 + 36 * u, cy + 34 * u, 22 * u, 42 * u);

      // 2. 底部安全保险销（绿色弹簧销）
      const pinPop = isWrong ? 0 : eOutQuart(clamp((lt - 0.85) / 0.45, 0, 1));
      ctx.fillStyle = isWrong ? '#475569' : COL.ok;
      const pinH = (12 + 12 * pinPop) * u;
      ctx.fillRect(cx - 8 * u, cy + 28 * u - pinH, 16 * u, pinH + 14 * u);

      // 3. 阳极氧化红色梯形快装板（45° 双斜边）
      const plateTop = 104 * u, plateBot = 144 * u, plateH = 34 * u;
      function drawRedPlate() {
        ctx.beginPath();
        ctx.moveTo(-plateBot / 2, 0);
        ctx.lineTo(plateBot / 2, 0);
        ctx.lineTo(plateTop / 2, -plateH);
        ctx.lineTo(-plateTop / 2, -plateH);
        ctx.closePath();
        ctx.fillStyle = '#DC2626';
        ctx.fill();
        ctx.strokeStyle = '#FCA5A5';
        ctx.lineWidth = 2 * u;
        ctx.stroke();
        // 机身底部示意图块
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#475569';
        ctx.fillRect(-74 * u, -plateH - 42 * u, 148 * u, 42 * u);
        ctx.strokeRect(-74 * u, -plateH - 42 * u, 148 * u, 42 * u);
      }

      if (isWrong) {
        // 错误态：平推未入槽，右端虚搭在右夹口上沿，随后在偏心重力下明显向右倾覆滑脱！
        const slipP = eInOutCubic(clamp((lt - 1.15) / 1.55, 0, 1));
        const px = cx + 22 * u + slipP * 44 * u;
        const py = cy + 28 * u - jawH + slipP * 14 * u;
        const rot = 0.08 + slipP * 0.42;

        // 标注左侧悬空 GAP 警示虚线区
        ctx.save();
        ctx.strokeStyle = COL.err;
        ctx.setLineDash([5 * u, 4 * u]);
        ctx.lineWidth = 1.8 * u;
        ctx.strokeRect(cx - slotHalf + 4 * u, cy - 8 * u, 46 * u, 32 * u);
        ctx.restore();
        ctx.font = `800 ${13 * sc}px "Noto Sans SC", sans-serif`;
        ctx.fillStyle = COL.errSoft;
        ctx.textAlign = 'center';
        ctx.fillText('单侧悬空', cx - slotHalf + 26 * u, cy + 12 * u);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        drawRedPlate();
        ctx.restore();

        // 偏心倾覆重力矢量红箭头
        const ax = px + 44 * u, ay = py - 56 * u;
        ctx.strokeStyle = COL.err;
        ctx.lineWidth = 3 * u;
        ctx.beginPath();
        ctx.moveTo(ax, ay);
        ctx.lineTo(ax + 16 * u, ay + 54 * u);
        ctx.stroke();
        ctx.fillStyle = COL.err;
        ctx.beginPath();
        ctx.moveTo(ax + 19 * u, ay + 64 * u);
        ctx.lineTo(ax + 6 * u, ay + 48 * u);
        ctx.lineTo(ax + 24 * u, ay + 46 * u);
        ctx.closePath();
        ctx.fill();

        ctx.textAlign = 'left';
        ctx.font = `700 ${14 * sc}px "Noto Sans SC", sans-serif`;
        ctx.fillStyle = COL.errSoft;
        ctx.fillText('倾覆滑脱力矩', ax + 24 * u, ay + 24 * u);
      } else {
        // 正确态：30° 斜卡落平并完全严丝合缝咬合进 45° 双斜槽
        const seatP = eOutQuart(clamp(lt / 0.85, 0, 1));
        const px = cx;
        const py = lerp(cy + 28 * u - 38 * u, cy + 28 * u, seatP);
        const rot = lerp(-0.32, 0.0, seatP);

        ctx.save();
        ctx.translate(px, py);
        ctx.rotate(rot);
        drawRedPlate();
        ctx.restore();

        // 两侧绿箭头表示双向燕尾锁紧力
        if (seatP > 0.7) {
          const fp = clamp((lt - 0.65) / 0.45, 0, 1);
          ctx.save();
          ctx.globalAlpha = fp;
          ctx.strokeStyle = COL.ok;
          ctx.fillStyle = COL.ok;
          ctx.lineWidth = 3 * u;
          // 左推右
          const ly = cy + 6 * u;
          ctx.beginPath(); ctx.moveTo(cx - baseW / 2 - 28 * u, ly); ctx.lineTo(cx - slotHalf - 6 * u, ly); ctx.stroke();
          // 右推左
          ctx.beginPath(); ctx.moveTo(cx + baseW / 2 + 28 * u, ly); ctx.lineTo(cx + slotHalf + 6 * u, ly); ctx.stroke();
          ctx.font = `700 ${13.5 * sc}px "Noto Sans SC", sans-serif`;
          ctx.textAlign = 'center';
          ctx.fillStyle = COL.okSoft;
          ctx.fillText('45° 双向咬合 + 保险销落位', cx, cy + baseH + 40 * u);
          ctx.restore();
        }
      }

      // 底部总结说明文字
      ctx.textAlign = 'left';
      ctx.font = `500 ${(LAND ? 15.5 : 16) * sc}px "Noto Sans SC", sans-serif`;
      ctx.fillStyle = 'rgba(226,232,240,0.82)';
      ctx.fillText(
        isWrong ? '仅靠夹口上沿摩擦支撑，机身稍倾即失稳跌落' : '燕尾斜面形成机械自锁，配合保险销彻底防滑脱',
        x + 24 * sc, y + h - 26 * sc,
      );
      ctx.restore();
    }

    return {
      async render(_ctx, t) {
        ctx = _ctx;
        ctx.fillStyle = COL.ink;
        ctx.fillRect(0, 0, W, H);

        // ════════════════════════════════════════════════════════
        // ACT 1 (0.00 - 6.55s): 50/50 实时双屏正误对比（平推滑脱 vs 斜卡稳固）
        // ════════════════════════════════════════════════════════
        if (t < 6.55) {
          const vTime = clamp(t, 0, 4.00);
          const [elW, elR] = await Promise.all([
            videoAt(vWrong, vTime, { mode: 'clamp' }),
            videoAt(vRight, vTime, { mode: 'clamp' }),
          ]);
          const trW = sampleTrack('asm_wrong', vTime);
          const trR = sampleTrack('asm_right', vTime);
          const slipped = t >= 3.55;

          const rectW = LAND ? [0, 0, W * 0.5, H] : [0, 0, W, H * 0.5];
          const rectR = LAND ? [W * 0.5, 0, W * 0.5, H] : [0, H * 0.5, W, H * 0.5];

          // 绘制错误屏 & 正确屏（自动按追踪点居中构图，保证红板与云台永远居中清晰！）
          const gW = drawSmartCover(elW, ...rectW, 1.04, clamp(trW[0], 0.42, 0.65), 0.54);
          const gR = drawSmartCover(elR, ...rectR, 1.04, clamp(trR[0], 0.42, 0.58), 0.54);

          // 实时红绿追踪靶框
          const [wx, wy] = gW.map(trW[0], trW[1]);
          const [rx, ry] = gR.map(trR[0], trR[1]);
          drawReticle(wx, wy, Math.max(82 * sc, gW.scaleW(trW[2])), Math.max(66 * sc, gW.scaleH(trW[3])), COL.err, 0.92);
          drawReticle(rx, ry, Math.max(82 * sc, gR.scaleW(trR[2])), Math.max(66 * sc, gR.scaleH(trR[3])), COL.ok, 0.92);

          // 3.55s 滑脱瞬间错误屏轻微红光警示 + 无框结果戳
          if (slipped) {
            const sp = eOutQuart(clamp((t - 3.55) / 0.35, 0, 1));
            ctx.save();
            ctx.fillStyle = `rgba(239,68,68,${(0.14 * sp).toFixed(3)})`;
            ctx.fillRect(...rectW);
            ctx.globalAlpha = sp;
            const bx = rectW[0] + rectW[2] * 0.5;
            const by = rectW[1] + rectW[3] - (LAND ? 148 : 88) * sc;
            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            ctx.shadowColor = 'rgba(0,0,0,0.75)';
            ctx.shadowBlur = 16 * sc;
            ctx.font = `900 ${(LAND ? 32 : 30) * sc}px "Noto Sans SC", sans-serif`;
            ctx.fillStyle = '#FECACA';
            ctx.fillText('✗  单侧滑脱跌落', bx, by);

            const rbx = rectR[0] + rectR[2] * 0.5;
            const rby = rectR[1] + rectR[3] - (LAND ? 148 : 138) * sc;
            ctx.fillStyle = '#A7F3D0';
            ctx.fillText('✓  入槽锁止稳固', rbx, rby);
            ctx.restore();
          }

          // 极简顶部色条标识（取代丑陋大胶囊，仅 3px 顶线 + 清晰字标）
          function drawSplitLabel(rect, isErr, title, sub) {
            const [x, y, w] = rect;
            const bg = ctx.createLinearGradient(0, y, 0, y + 110 * sc);
            bg.addColorStop(0, 'rgba(11,17,28,0.82)');
            bg.addColorStop(1, 'rgba(11,17,28,0)');
            ctx.fillStyle = bg;
            ctx.fillRect(x, y, w, 110 * sc);
            ctx.fillStyle = isErr ? COL.err : COL.ok;
            ctx.fillRect(x, y, w, 4 * sc);

            ctx.save();
            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.font = `900 ${(LAND ? 24 : 26) * sc}px "Noto Sans SC", sans-serif`;
            ctx.fillStyle = isErr ? '#FCA5A5' : '#6EE7B7';
            ctx.fillText(title, x + 32 * sc, y + 36 * sc);
            ctx.font = `500 ${(LAND ? 15 : 16) * sc}px "Noto Sans SC", sans-serif`;
            ctx.fillStyle = 'rgba(241,245,249,0.84)';
            ctx.fillText(sub, x + 32 * sc, y + 66 * sc);
            ctx.restore();
          }
          drawSplitLabel(rectW, true, '✗  错误操作 · 平推硬装', '快装板直接平推，燕尾未入槽');
          drawSplitLabel(rectR, false, '✓  标准操作 · 30° 斜卡', '斜角先卡燕尾槽，再平贴拧紧');

          // 分隔发丝线 + 中央 VS 极简圆标
          if (LAND) {
            drawHairline(W * 0.5, 0, W * 0.5, H, 'rgba(255,255,255,0.65)', 2);
          } else {
            drawHairline(0, H * 0.5, W, H * 0.5, 'rgba(255,255,255,0.65)', 2);
          }
          ctx.save();
          ctx.beginPath();
          ctx.arc(W * 0.5, H * 0.5, 28 * sc, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(11,17,28,0.92)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.45)';
          ctx.lineWidth = 1.6 * sc;
          ctx.stroke();
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = `900 ${17 * sc}px "JetBrains Mono", monospace`;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText('VS', W * 0.5, H * 0.5 + 1 * sc);
          ctx.restore();
        }

        // ════════════════════════════════════════════════════════
        // ACT 2 (6.55 - 12.45s): 局部高亮聚光灯 + 0.5× 慢动作回放 + 错误标注
        // ════════════════════════════════════════════════════════
        else if (t < 12.45) {
          const lt = t - 6.55; // 0..5.90s
          // 精确 0.5× 慢动作回放错误发生与滑脱全程 (1.00s -> 3.95s)
          const vTime = clamp(1.00 + lt * 0.50, 1.00, 3.95);
          const elW = await videoAt(vWrong, vTime, { mode: 'clamp' });
          const tr = sampleTrack('asm_wrong', vTime);

          const zoom = 1.06 + 0.06 * clamp(lt / 5.90, 0, 1);
          const focusNx = LAND ? lerp(0.50, clamp(tr[0], 0.48, 0.62), 0.45) : clamp(tr[0], 0.35, 0.72);
          const geom = drawSmartCover(elW, 0, 0, W, H, zoom, focusNx, 0.54);
          const [tx, ty] = geom.map(tr[0], tr[1]);
          const spotR = (LAND ? 178 : 165) * sc;

          // 1. 局部高亮光学聚光灯（外围暗化 60%，追踪圆域保持 100% 原始亮度，聚焦错误卡口！）
          const spot = ctx.createRadialGradient(tx, ty, spotR * 0.62, tx, ty, spotR * 1.45);
          spot.addColorStop(0, 'rgba(8,12,22,0)');
          spot.addColorStop(0.75, 'rgba(8,12,22,0.44)');
          spot.addColorStop(1, 'rgba(8,12,22,0.68)');
          ctx.fillStyle = spot;
          ctx.fillRect(0, 0, W, H);

          // 红色呼吸高亮圆环
          const pulse = 0.5 + 0.5 * Math.sin(lt * 7.5);
          ctx.save();
          ctx.strokeStyle = `rgba(239,68,68,${(0.72 + 0.25 * pulse).toFixed(3)})`;
          ctx.lineWidth = 2.6 * sc;
          ctx.setLineDash([12 * sc, 7 * sc]);
          ctx.beginPath();
          ctx.arc(tx, ty, spotR * 0.82, lt * 0.4, lt * 0.4 + Math.PI * 2);
          ctx.stroke();
          ctx.restore();

          // 2. 精密错误引线标注（错峰弹出，绝不遮挡红色快装板）
          function drawErrorPin(showAt, side, yOff, head, desc) {
            const p = eOutQuart(clamp((lt - showAt) / 0.42, 0, 1));
            if (p <= 0.01) return;
            const lx = side === 'left'
              ? clamp(tx - spotR * 1.05 - 240 * sc, 42 * sc, W * 0.35)
              : clamp(tx + spotR * 0.95, W * 0.55, W - 340 * sc);
            const ly = clamp(ty + yOff * sc, 130 * sc, H - 230 * sc);
            const anchorX = side === 'left' ? lx + 286 * sc : lx;

            ctx.save();
            ctx.globalAlpha = p;
            // 细红折线连接追踪点与批注
            ctx.strokeStyle = COL.err;
            ctx.lineWidth = 1.8 * sc;
            ctx.beginPath();
            ctx.moveTo(tx + (side === 'left' ? -spotR * 0.62 : spotR * 0.62), ty);
            ctx.lineTo(anchorX, ly);
            ctx.stroke();
            ctx.fillStyle = COL.err;
            ctx.beginPath();
            ctx.arc(tx + (side === 'left' ? -spotR * 0.62 : spotR * 0.62), ty, 4.5 * sc, 0, Math.PI * 2);
            ctx.fill();

            // 极简半透明无框批注条（左侧 3px 红条）
            const bw = 286 * sc, bh = 68 * sc;
            ctx.fillStyle = 'rgba(16,10,14,0.82)';
            rr(ctx, lx, ly - bh / 2, bw, bh, 8 * sc);
            ctx.fill();
            ctx.fillStyle = COL.err;
            ctx.fillRect(lx, ly - bh / 2, 3.5 * sc, bh);

            ctx.textAlign = 'left';
            ctx.textBaseline = 'middle';
            ctx.font = `800 ${19 * sc}px "Noto Sans SC", sans-serif`;
            ctx.fillStyle = '#FECACA';
            ctx.fillText(head, lx + 16 * sc, ly - 12 * sc);
            ctx.font = `500 ${14 * sc}px "Noto Sans SC", sans-serif`;
            ctx.fillStyle = '#E2E8F0';
            ctx.fillText(desc, lx + 16 * sc, ly + 15 * sc);
            ctx.restore();
          }

          drawErrorPin(0.55, 'left', -86, '✗ 燕尾边虚搭夹口上沿', '板底斜面未落入 45° 燕尾槽');
          drawErrorPin(2.90, LAND ? 'right' : 'left', LAND ? -72 : 112, '✗ 旋钮看似拧紧实则悬空', '机身稍倾即彻底失稳滑脱');

          // 3. 慢动作回放时间轴 HUD（右上角精简回放标 + 进度细轨）
          const hudW = (LAND ? 268 : 254) * sc;
          const hx = W - (LAND ? 46 : 34) * sc - hudW;
          const hy = (LAND ? 88 : 108) * sc;
          ctx.save();
          ctx.fillStyle = 'rgba(15,10,14,0.78)';
          rr(ctx, hx, hy, hudW, 56 * sc, 8 * sc);
          ctx.fill();
          ctx.strokeStyle = 'rgba(239,68,68,0.45)';
          ctx.lineWidth = 1.1 * sc;
          ctx.stroke();

          ctx.fillStyle = COL.err;
          ctx.beginPath();
          ctx.arc(hx + 18 * sc, hy + 20 * sc, (4.5 + 1.5 * pulse) * sc, 0, Math.PI * 2);
          ctx.fill();
          ctx.textAlign = 'left';
          ctx.textBaseline = 'middle';
          ctx.font = `800 ${13 * sc}px "JetBrains Mono", monospace`;
          ctx.fillStyle = '#FECACA';
          ctx.fillText('↺ SLOW REPLAY · 0.5×', hx + 30 * sc, hy + 20 * sc);

          // 慢放进度条
          const barX = hx + 16 * sc, barW = hudW - 32 * sc, barY = hy + 40 * sc;
          ctx.fillStyle = 'rgba(255,255,255,0.16)';
          ctx.fillRect(barX, barY, barW, 3.5 * sc);
          ctx.fillStyle = COL.err;
          ctx.fillRect(barX, barY, barW * clamp(lt / 5.90, 0, 1), 3.5 * sc);
          ctx.restore();

          drawTopPhaseBar('ERROR REPLAY', '局部高亮 · 0.5× 慢动作回放与错误标注', COL.err);
        }

        // ════════════════════════════════════════════════════════
        // ACT 3 (12.45 - 16.05s): 原因解释 — 45° 燕尾槽力学剖面动画
        // ════════════════════════════════════════════════════════
        else if (t < 16.05) {
          const lt = t - 12.45; // 0..3.60s
          // 深蓝工程图纸底 + 48px 极淡毫米网格
          ctx.fillStyle = '#090F1A';
          ctx.fillRect(0, 0, W, H);
          const gStep = 48 * sc;
          ctx.strokeStyle = 'rgba(148,163,184,0.06)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          for (let gx = 0; gx < W; gx += gStep) { ctx.moveTo(gx, 0); ctx.lineTo(gx, H); }
          for (let gy = 0; gy < H; gy += gStep) { ctx.moveTo(0, gy); ctx.lineTo(W, gy); }
          ctx.stroke();

          const pIn = eOutQuart(clamp(lt / 0.45, 0, 1));
          const padX = (LAND ? 60 : 36) * sc;
          const topY = (LAND ? 120 : 146) * sc;
          const botPad = (LAND ? 116 : 164) * sc;
          const gap = (LAND ? 32 : 24) * sc;

          ctx.save();
          ctx.globalAlpha = pIn;
          if (LAND) {
            const cw = (W - padX * 2 - gap) / 2;
            const ch = H - topY - botPad;
            drawDovetailDiagram(padX, topY, cw, ch, true, lt);
            drawDovetailDiagram(padX + cw + gap, topY, cw, ch, false, lt);
          } else {
            const cw = W - padX * 2;
            const ch = (H - topY - botPad - gap) / 2;
            drawDovetailDiagram(padX, topY, cw, ch, true, lt);
            drawDovetailDiagram(padX, topY + ch + gap, cw, ch, false, lt);
          }
          ctx.restore();

          drawTopPhaseBar('CAUSE ANALYSIS', '结构力学原因解析 · 45° 燕尾槽剖面对比', '#FBBF24');
        }

        // ════════════════════════════════════════════════════════
        // ACT 4a (16.05 - 20.45s): 正确操作示范 + 2.2× 局部放大镜 + 三步进度条
        // ════════════════════════════════════════════════════════
        else if (t < 20.45) {
          const lt = t - 16.05; // 0..4.40s
          const vTime = clamp(lt, 0, 4.00);
          const elR = await videoAt(vRight, vTime, { mode: 'clamp' });
          const tr = sampleTrack('asm_right', vTime);

          const zoom = 1.02 + 0.04 * clamp(lt / 4.40, 0, 1);
          const focusNx = LAND ? 0.50 : clamp(tr[0], 0.35, 0.65);
          const geom = drawSmartCover(elR, 0, 0, W, H, zoom, focusNx, 0.54);
          const [tx, ty] = geom.map(tr[0], tr[1]);

          // 追踪绿框
          drawReticle(tx, ty, Math.max(96 * sc, geom.scaleW(tr[2])), Math.max(76 * sc, geom.scaleH(tr[3])), COL.ok, 0.95);

          // 2.2× 圆形光学放大镜（横屏右侧留白 / 竖屏左上纯净墙面，绝不遮挡讲师面部）
          const loupeP = eOutQuart(clamp(lt / 0.45, 0, 1));
          const R = (LAND ? 132 : 122) * sc;
          const lx = LAND ? W - 210 * sc : 182 * sc;
          const ly = LAND ? H * 0.44 : H * 0.245;

          ctx.save();
          ctx.globalAlpha = loupeP;
          // 虚线连接放大镜
          const ang = Math.atan2(ly - ty, lx - tx);
          ctx.save();
          ctx.setLineDash([6 * sc, 5 * sc]);
          ctx.strokeStyle = 'rgba(110,231,183,0.80)';
          ctx.lineWidth = 1.6 * sc;
          ctx.beginPath();
          ctx.moveTo(tx + Math.cos(ang) * 56 * sc, ty + Math.sin(ang) * 56 * sc);
          ctx.lineTo(lx - Math.cos(ang) * (R + 6 * sc), ly - Math.sin(ang) * (R + 6 * sc));
          ctx.stroke();
          ctx.restore();

          // 2.2× 真裁切
          const curR = R * (0.90 + 0.10 * loupeP);
          const vw = elR.videoWidth || 1920, vh = elR.videoHeight || 1080;
          const cropH = vh / 2.25, cropW = cropH;
          const sx = clamp(tr[0] * vw - cropW / 2, 0, vw - cropW);
          const sy = clamp(tr[1] * vh - cropH / 2, 0, vh - cropH);

          ctx.save();
          ctx.shadowColor = 'rgba(0,0,0,0.55)';
          ctx.shadowBlur = 28 * sc;
          ctx.beginPath(); ctx.arc(lx, ly, curR, 0, Math.PI * 2); ctx.fillStyle = '#0B111C'; ctx.fill();
          ctx.restore();

          ctx.save();
          ctx.beginPath(); ctx.arc(lx, ly, curR - 3 * sc, 0, Math.PI * 2); ctx.clip();
          ctx.drawImage(elR, sx, sy, cropW, cropH, lx - curR, ly - curR, curR * 2, curR * 2);
          ctx.restore();

          ctx.strokeStyle = COL.ok;
          ctx.lineWidth = 2.8 * sc;
          ctx.beginPath(); ctx.arc(lx, ly, curR, 0, Math.PI * 2); ctx.stroke();

          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.shadowColor = 'rgba(0,0,0,0.75)'; ctx.shadowBlur = 10 * sc;
          ctx.font = `800 ${13 * sc}px "JetBrains Mono", monospace`;
          ctx.fillStyle = COL.okSoft;
          ctx.fillText('2.2× DETAIL · 燕尾槽咬合特写', lx, ly + curR + 22 * sc);
          ctx.restore();

          // 左侧极简三步正确示范清单（随动作与旁白逐条点亮）
          const demoSteps = [
            { no: '01', name: '30° 斜卡入燕尾槽', at: 0.25 },
            { no: '02', name: '平贴入座听见落销', at: 1.85 },
            { no: '03', name: '顺时针旋紧锁止钮', at: 3.10 },
          ];
          const sx0 = (LAND ? 48 : 34) * sc;
          const sy0 = LAND ? 118 * sc : H - 356 * sc;
          const sw = (LAND ? 286 : 292) * sc;
          const rowH = 52 * sc;

          ctx.save();
          rr(ctx, sx0, sy0, sw, rowH * 3 + 20 * sc, 10 * sc);
          ctx.fillStyle = 'rgba(11,17,28,0.78)';
          ctx.fill();
          ctx.strokeStyle = 'rgba(16,185,129,0.38)';
          ctx.lineWidth = 1.1 * sc;
          ctx.stroke();

          demoSteps.forEach((ds, i) => {
            const on = lt >= ds.at;
            const ry = sy0 + 10 * sc + i * rowH + rowH / 2;
            ctx.textBaseline = 'middle';
            ctx.textAlign = 'left';
            ctx.font = `800 ${13 * sc}px "JetBrains Mono", monospace`;
            ctx.fillStyle = on ? COL.ok : 'rgba(148,163,184,0.45)';
            ctx.fillText(on ? '✓' : ds.no, sx0 + 18 * sc, ry);
            ctx.font = `${on ? 700 : 500} ${17 * sc}px "Noto Sans SC", sans-serif`;
            ctx.fillStyle = on ? '#FFFFFF' : 'rgba(203,213,225,0.48)';
            ctx.fillText(ds.name, sx0 + 44 * sc, ry);
            if (i < 2) drawHairline(sx0 + 16 * sc, ry + rowH / 2, sx0 + sw - 16 * sc, ry + rowH / 2, 'rgba(255,255,255,0.10)', 1);
          });
          ctx.restore();

          drawTopPhaseBar('CORRECT DEMO', '标准操作三步示范 · 斜卡入槽与锁紧', COL.ok);
        }

        // ════════════════════════════════════════════════════════
        // ACT 4b (20.45 - 24.80s): 讲师轻提复检 + 防滑脱三步口诀落版
        // ════════════════════════════════════════════════════════
        else {
          const lt = t - 20.45; // 0..4.35s
          const vTime = clamp(lt, 0, 4.00);
          const elC = await videoAt(vCheck, vTime, { mode: 'clamp' });
          const tr = sampleTrack('asm_check', vTime);

          const geom = drawSmartCover(elC, 0, 0, W, H, 1.02 + 0.03 * clamp(lt / 4.35, 0, 1), 0.48, 0.46);
          const [tx, ty] = geom.map(tr[0], tr[1]);
          drawReticle(tx, ty, 92 * sc, 92 * sc, COL.ok, 0.92);

          // 追踪点左侧纯净墙面处轻盈复检确认标（完全避开讲师面部）
          const pTag = eOutQuart(clamp((lt - 0.55) / 0.45, 0, 1));
          if (pTag > 0.01) {
            ctx.save();
            ctx.globalAlpha = pTag;
            const bw = 224 * sc;
            const px = clamp(tx - 64 * sc - bw, 36 * sc, W * 0.36);
            const py = clamp(ty, 130 * sc, H - 280 * sc);
            drawHairline(tx - 46 * sc, ty, px + bw, py, COL.ok, 1.6);
            ctx.fillStyle = 'rgba(10,24,20,0.84)';
            rr(ctx, px, py - 24 * sc, bw, 48 * sc, 8 * sc);
            ctx.fill();
            ctx.fillStyle = COL.ok;
            ctx.fillRect(px, py - 24 * sc, 3.5 * sc, 48 * sc);
            ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
            ctx.font = `800 ${16 * sc}px "Noto Sans SC", sans-serif`;
            ctx.fillStyle = '#A7F3D0';
            ctx.fillText('✓ 轻提复检 · 零松动', px + 16 * sc, py);
            ctx.restore();
          }

          // 下方极简无粗边框商业纠错口诀条（纯磨砂暗带 + 上下 1px 建筑发丝线）
          const sumP = eOutQuart(clamp((lt - 1.10) / 0.50, 0, 1));
          if (sumP > 0.01) {
            ctx.save();
            ctx.globalAlpha = sumP;
            const bw = LAND ? W * 0.72 : W - 68 * sc;
            const bh = (LAND ? 60 : 80) * sc;
            const bx = (W - bw) / 2;
            const by = H - (LAND ? 174 : 242) * sc + (1 - sumP) * 16 * sc;
            ctx.fillStyle = 'rgba(11,17,28,0.78)';
            ctx.fillRect(bx, by, bw, bh);
            drawHairline(bx, by, bx + bw, by, 'rgba(16,185,129,0.72)', 1.5);
            drawHairline(bx, by + bh, bx + bw, by + bh, 'rgba(255,255,255,0.16)', 1);

            ctx.textAlign = 'center';
            ctx.textBaseline = 'middle';
            if (LAND) {
              ctx.font = `700 ${19 * sc}px "Noto Sans SC", sans-serif`;
              ctx.fillStyle = '#FFFFFF';
              ctx.fillText('防滑脱三步口诀：  ① 30° 斜卡入槽    |    ② 平贴落位保险销    |    ③ 锁紧轻提复检', W / 2, by + bh / 2);
            } else {
              ctx.font = `800 ${14 * sc}px "JetBrains Mono", monospace`;
              ctx.fillStyle = COL.okSoft;
              ctx.fillText('SAFETY CHECKLIST · 防滑脱三步口诀', W / 2, by + 26 * sc);
              ctx.font = `700 ${19 * sc}px "Noto Sans SC", sans-serif`;
              ctx.fillStyle = '#FFFFFF';
              ctx.fillText('① 30° 斜卡入槽  ·  ② 平贴落销  ·  ③ 锁紧轻提', W / 2, by + 58 * sc);
            }
            ctx.restore();
          }

          drawTopPhaseBar('SAFETY VERIFIED', '成品轻提复检 · 零滑脱隐患', COL.ok);
        }

        // 全局无框同步教学字幕
        drawSubtitle(t);
      },
    };
  },

  async draw(ctx, t, s) {
    await s.render(ctx, t);
  },
});
