// G-045 活动现场回顾（2026 全球智能科技峰会暨展览 Aftermovie，22.0s）
// 4 幕高能卡点结构（严格对齐 133.78 BPM 真实 49 拍数组）：
// 幕1 (0.000-3.809s, Beat 0-8): 6 路素材池实时筛选 + 运动能量评分与高光区间锁定
// 幕2 (3.809-10.984s, Beat 8-24): 4 拍重拍卡点人物×现场大镜头混剪（主会场/主旨演讲/AI展区/走播探馆）
// 幕3 (10.984-17.263s, Beat 24-38): 圆桌思辨 → 2 拍加速斜切双分屏连击 → 全场起立礼花燃点
// 幕4 (17.263-22.000s, Beat 38-End): 一拍一卡动态数据总结墙（12,800+ / 68 / 140+ / 3.2M）与收尾标版
scene({
  id: 'G-045',
  name: '活动现场回顾',
  dur: 22.0,
  still: 13.15,
  fonts: ['Noto Sans SC', 'JetBrains Mono'],

  async init() {
    let ctx = null;
    const sc = SHORT / 1080;
    const [hlTxt, vStage, vKeynote, vBooth, vHost, vPanel, vCrowd] = await Promise.all([
      loadText('highlights.json'),
      loadVideo('ev_stage.mp4'),
      loadVideo('ev_keynote.mp4'),
      loadVideo('ev_booth.mp4'),
      loadVideo('ev_host.mp4'),
      loadVideo('ev_panel.mp4'),
      loadVideo('ev_crowd.mp4'),
    ]);
    const HL = JSON.parse(hlTxt);
    const BEATS = HL.beats || [];
    const VMAP = {
      ev_stage: vStage,
      ev_keynote: vKeynote,
      ev_booth: vBooth,
      ev_host: vHost,
      ev_panel: vPanel,
      ev_crowd: vCrowd,
    };

    // 根据真实拍点数组计算当前瞬间节拍脉冲 (0..1，带 35ms 丝滑起幅 + 指数回落，避免硬跳)
    function beatImpulse(t) {
      let best = 0;
      for (let i = 0; i < BEATS.length; i++) {
        const dt = t - BEATS[i];
        if (dt >= -0.035 && dt < 0.30) {
          const v = dt < 0 ? eOutCubic((dt + 0.035) / 0.035) : Math.exp(-dt * 10.5);
          if (v > best) best = v;
        }
      }
      return best;
    }

    // 单向丝滑卡点推镜曲线：切镜前 0.32s 顺滑推入，随后匀速柔推，永不回缩抽搐
    function smoothShotZoom(lt, dur, base = 1.01, punch = 0.042, drift = 0.038) {
      const p = clamp(lt / Math.max(0.1, dur), 0, 1);
      return base + punch * eOutCubic(clamp(lt / 0.32, 0, 1)) + drift * p;
    }

    function currentBeatIndex(t) {
      let idx = 0;
      for (let i = 0; i < BEATS.length; i++) {
        if (t >= BEATS[i]) idx = i;
        else break;
      }
      return idx;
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

    function drawBox(x, y, w, h, r, fill, stroke, sw = 1.5) {
      ctx.save();
      rr(ctx, x, y, w, h, r);
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = sw; ctx.stroke(); }
      ctx.restore();
    }

    // 顶部极简活动标识 + 实时 BPM 节拍脉冲条（体现音乐卡点韵律）
    function drawEventHud(t, pulse, phaseTxt) {
      const padX = (LAND ? 42 : 30) * sc;
      const topY = (LAND ? 26 : 48) * sc;

      // 左上角活动标志
      drawBox(padX, topY, (LAND ? 318 : 292) * sc, 42 * sc, 21 * sc, 'rgba(6,11,22,0.74)', 'rgba(56,189,248,0.45)', 1.2 * sc);
      ctx.fillStyle = '#38BDF8';
      ctx.beginPath();
      ctx.arc(padX + 20 * sc, topY + 21 * sc, (5 + 2.2 * pulse) * sc, 0, Math.PI * 2);
      ctx.fill();
      ctx.font = `900 ${14.5 * sc}px "JetBrains Mono", monospace`;
      ctx.fillStyle = '#F8FAFC';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText('AI SUMMIT 2026 · RECAP', padX + 34 * sc, topY + 21.5 * sc);

      // 右上角阶段 + 133.8 BPM 实时节拍能量柱
      const rw = (LAND ? 280 : 230) * sc;
      const rx = W - padX - rw;
      drawBox(rx, topY, rw, 42 * sc, 21 * sc, 'rgba(6,11,22,0.74)', 'rgba(250,204,21,0.40)', 1.2 * sc);
      // 6 根动感 EQ 柱随拍点跳动
      const eqX = rx + 18 * sc;
      for (let i = 0; i < 6; i++) {
        const wave = 0.25 + 0.75 * Math.abs(Math.sin(t * 9.5 + i * 1.15)) * (0.4 + 0.6 * pulse);
        const eh = (6 + 16 * wave) * sc;
        ctx.fillStyle = i % 2 === 0 ? '#38BDF8' : '#FACC15';
        ctx.fillRect(eqX + i * 6.5 * sc, topY + 21 * sc - eh / 2, 4 * sc, eh);
      }
      ctx.font = `800 ${13 * sc}px "JetBrains Mono", monospace`;
      ctx.fillStyle = '#FDE047';
      ctx.textAlign = 'right';
      ctx.fillText(phaseTxt, rx + rw - 16 * sc, topY + 21.5 * sc);
    }

    // 动感左下角章节角标（大镜头混剪期用）
    function drawShotBadge(tag, title, sub, lt, accent) {
      const p = eOutCubic(clamp(lt / 0.28, 0, 1));
      const bx = (LAND ? 52 : 34) * sc;
      const by = H - (LAND ? 156 : 228) * sc;
      const bw = (LAND ? 470 : W - 68 * sc) * sc / (LAND ? 1 : sc);
      const bh = (LAND ? 104 : 114) * sc;
      ctx.save();
      ctx.globalAlpha = p;
      const dx = (1 - p) * -42 * sc;
      drawBox(bx + dx, by, bw, bh, 16 * sc, 'rgba(7,13,26,0.78)', `${accent}88`, 1.8 * sc);
      // 左侧竖向高亮条
      ctx.fillStyle = accent;
      rr(ctx, bx + dx + 14 * sc, by + 18 * sc, 6 * sc, bh - 36 * sc, 3 * sc);
      ctx.fill();

      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${13 * sc}px "JetBrains Mono", monospace`;
      ctx.fillStyle = accent;
      ctx.fillText(tag, bx + dx + 34 * sc, by + 26 * sc);

      ctx.font = `900 ${(LAND ? 30 : 32) * sc}px "Noto Sans SC", sans-serif`;
      ctx.fillStyle = '#FFFFFF';
      ctx.fillText(title, bx + dx + 34 * sc, by + 58 * sc);

      ctx.font = `700 ${(LAND ? 15.5 : 17) * sc}px "Noto Sans SC", sans-serif`;
      ctx.fillStyle = '#CBD5E1';
      ctx.fillText(sub, bx + dx + 34 * sc, by + 87 * sc);
      ctx.restore();
    }

    // 斜切双分屏辅助函数（人物 × 现场高燃连击：单向丝滑推镜 + 光束随拍脉动）
    function drawDiagSplit(vA, vB, labelA, labelB, lt, pulse, panYA = 0, panYB = 0) {
      const sl = smoothShotZoom(lt, 0.90, 1.02, 0.032, 0.035);
      const skew = (LAND ? 110 : 0) * sc;

      if (LAND) {
        // 左右斜切
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(W * 0.5 + skew, 0);
        ctx.lineTo(W * 0.5 - skew, H);
        ctx.lineTo(0, H);
        ctx.closePath();
        ctx.clip();
        drawCoverVideo(vA, 0, 0, W * 0.58, H, sl, 0, panYA);
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(W * 0.5 + skew, 0);
        ctx.lineTo(W, 0);
        ctx.lineTo(W, H);
        ctx.lineTo(W * 0.5 - skew, H);
        ctx.closePath();
        ctx.clip();
        drawCoverVideo(vB, W * 0.42, 0, W * 0.58, H, sl, 0, panYB);
        ctx.restore();

        // 发光斜切光束分割线
        ctx.save();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = (5 + 4 * pulse) * sc;
        ctx.shadowColor = '#38BDF8';
        ctx.shadowBlur = 24 * sc;
        ctx.beginPath();
        ctx.moveTo(W * 0.5 + skew, 0);
        ctx.lineTo(W * 0.5 - skew, H);
        ctx.stroke();
        ctx.restore();

        // 双屏角标
        drawBox(46 * sc, H - 96 * sc, 240 * sc, 44 * sc, 10 * sc, 'rgba(6,11,22,0.82)', '#38BDF8', 1.4 * sc);
        ctx.font = `900 ${17 * sc}px "Noto Sans SC", sans-serif`;
        ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(labelA, 64 * sc, H - 74 * sc);

        drawBox(W - 286 * sc, H - 96 * sc, 240 * sc, 44 * sc, 10 * sc, 'rgba(6,11,22,0.82)', '#FACC15', 1.4 * sc);
        ctx.fillStyle = '#FEF08A'; ctx.textAlign = 'right';
        ctx.fillText(labelB, W - 64 * sc, H - 74 * sc);
      } else {
        // 竖屏上下微斜切（人物上 × 现场下）
        const dy = 48 * sc;
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, 0); ctx.lineTo(W, 0);
        ctx.lineTo(W, H * 0.5 - dy); ctx.lineTo(0, H * 0.5 + dy);
        ctx.closePath(); ctx.clip();
        drawCoverVideo(vA, 0, 0, W, H * 0.54, sl, 0, panYA);
        ctx.restore();

        ctx.save();
        ctx.beginPath();
        ctx.moveTo(0, H * 0.5 + dy); ctx.lineTo(W, H * 0.5 - dy);
        ctx.lineTo(W, H); ctx.lineTo(0, H);
        ctx.closePath(); ctx.clip();
        drawCoverVideo(vB, 0, H * 0.46, W, H * 0.54, sl, 0, panYB);
        ctx.restore();

        ctx.save();
        ctx.strokeStyle = '#38BDF8';
        ctx.lineWidth = (5 + 4 * pulse) * sc;
        ctx.shadowColor = '#38BDF8';
        ctx.shadowBlur = 22 * sc;
        ctx.beginPath();
        ctx.moveTo(0, H * 0.5 + dy);
        ctx.lineTo(W, H * 0.5 - dy);
        ctx.stroke();
        ctx.restore();

        drawBox(32 * sc, 114 * sc, 248 * sc, 46 * sc, 10 * sc, 'rgba(6,11,22,0.82)', '#38BDF8', 1.4 * sc);
        ctx.font = `900 ${18 * sc}px "Noto Sans SC", sans-serif`;
        ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(labelA, 50 * sc, 137 * sc);

        drawBox(W - 280 * sc, H - 146 * sc, 248 * sc, 46 * sc, 10 * sc, 'rgba(6,11,22,0.82)', '#FACC15', 1.4 * sc);
        ctx.fillStyle = '#FEF08A'; ctx.textAlign = 'right';
        ctx.fillText(labelB, W - 50 * sc, H - 123 * sc);
      }
    }

    const STATS = [
      { target: 12800, fmt: v => `${Math.round(v).toLocaleString()}+`, label: '现场参会嘉宾', sub: '覆盖 32 个科技与产业赛道', col: '#38BDF8', beatAt: 17.263 },
      { target: 68,    fmt: v => `${Math.round(v)} 场`,              label: '主旨演讲与圆桌', sub: '产学研领袖前沿交锋',   col: '#FACC15', beatAt: 17.712 },
      { target: 140,   fmt: v => `${Math.round(v)}+`,                label: '前沿科技展商', sub: '大模型 · 具身智能 · 算力硬件', col: '#34D399', beatAt: 18.160 },
      { target: 3.2,   fmt: v => `${v.toFixed(1)}M`,                 label: '全网直播触达', sub: '48 小时热议破圈传播',   col: '#C084FC', beatAt: 18.609 },
    ];

    return {
      async render(_ctx, t) {
        ctx = _ctx;
      const pulse = beatImpulse(t);
      ctx.fillStyle = '#050914';
      ctx.fillRect(0, 0, W, H);

      // ════════════════════════════════════════════════════════
      // ACT 1 (0.000 - 3.809s): 6 路素材筛选 + 高光片段自动锁定
      // ════════════════════════════════════════════════════════
      if (t < 3.809) {
        // 细腻赛博科技网格底
        ctx.fillStyle = '#070D1C';
        ctx.fillRect(0, 0, W, H);

        const padX = (LAND ? 46 : 28) * sc;
        const topArea = (LAND ? 104 : 148) * sc;
        const botArea = (LAND ? 92 : 146) * sc;
        const cols = LAND ? 3 : 2;
        const rows = LAND ? 2 : 3;
        const gap = (LAND ? 16 : 14) * sc;
        const cellW = (W - padX * 2 - gap * (cols - 1)) / cols;
        const cellH = (H - topArea - botArea - gap * (rows - 1)) / rows;

        // 依次按 Beat 1..6 (0.669, 1.118, 1.566, 2.015, 2.463, 2.912) 锁定每路素材高光区间
        const lockTimes = [0.669, 1.118, 1.566, 2.015, 2.463, 2.912];
        const zoomFinal = eInOutCubic(clamp((t - 3.30) / 0.50, 0, 1));

        ctx.save();
        if (zoomFinal > 0.001) {
          // 最后 0.5s 向左上第一格主舞台平滑吸入切入正片
          const s = lerp(1.0, 1.35, zoomFinal);
          ctx.translate(W * 0.5, H * 0.5);
          ctx.scale(s, s);
          ctx.translate(-W * 0.5, -H * 0.5);
        }

        for (let i = 0; i < 6; i++) {
          const c = HL.clips[i];
          const v = VMAP[c.id];
          // 1:1 原生 30fps 零重复帧顺滑播放（每条素材 4.033s，覆盖 0..3.809s 全程不抽帧）
          const vEl = await videoAt(v, t, { mode: 'clamp' });
          const col = i % cols, row = Math.floor(i / cols);
          const x = padX + col * (cellW + gap);
          const y = topArea + row * (cellH + gap);
          const locked = t >= lockTimes[i];
          const justLock = locked && (t - lockTimes[i] < 0.35);

          ctx.save();
          rr(ctx, x, y, cellW, cellH, 12 * sc);
          ctx.clip();
          const panY = c.id === 'ev_host' ? cellH * 0.14 : 0;
          const lockZoom = locked ? lerp(1.0, 1.045, eOutCubic(clamp((t - lockTimes[i]) / 0.35, 0, 1))) : 1.0;
          drawCoverVideo(vEl, x, y, cellW, cellH, lockZoom, 0, panY);
          // 未锁定时微压暗，锁定瞬间提亮闪光
          ctx.fillStyle = locked ? `rgba(56,189,248,${justLock ? 0.22 : 0.04})` : 'rgba(5,9,20,0.48)';
          ctx.fillRect(x, y, cellW, cellH);

          // 扫描激光线（未锁定时来回扫）
          if (!locked) {
            const sy = y + ((t * 1.8 + i * 0.23) % 1) * cellH;
            ctx.fillStyle = 'rgba(56,189,248,0.65)';
            ctx.fillRect(x, sy, cellW, 2.5 * sc);
          }

          // 底部素材筛选信息条 + 高光时间窗滑条
          const barH = (LAND ? 52 : 56) * sc;
          ctx.fillStyle = 'rgba(6,11,22,0.82)';
          ctx.fillRect(x, y + cellH - barH, cellW, barH);

          // 标签 & 运动能量分数
          ctx.textBaseline = 'middle';
          ctx.textAlign = 'left';
          ctx.font = `900 ${13 * sc}px "JetBrains Mono", monospace`;
          ctx.fillStyle = locked ? '#4ADE80' : '#38BDF8';
          ctx.fillText(`CAM 0${i + 1} · ${c.label}`, x + 12 * sc, y + cellH - barH + 17 * sc);

          ctx.textAlign = 'right';
          ctx.font = `900 ${13 * sc}px "JetBrains Mono", monospace`;
          ctx.fillStyle = locked ? '#FACC15' : '#94A3B8';
          ctx.fillText(locked ? `★ ${c.score} LOCKED` : `SCAN ${Math.round(62 + (t * 25 + i * 7) % 30)}%`, x + cellW - 12 * sc, y + cellH - barH + 17 * sc);

          // 高光区间时间轴条（0..4.03s）
          const trX = x + 12 * sc, trW = cellW - 24 * sc, trY = y + cellH - 16 * sc, trH = 6 * sc;
          ctx.fillStyle = 'rgba(148,163,184,0.28)';
          ctx.fillRect(trX, trY, trW, trH);
          const inP = c.in / 4.03, outP = c.out / 4.03;
          ctx.fillStyle = locked ? '#FACC15' : '#38BDF8';
          ctx.fillRect(trX + trW * inP, trY, trW * (outP - inP), trH);
          ctx.restore();

          // 锁定亮框
          drawBox(x, y, cellW, cellH, 12 * sc, null, locked ? '#38BDF8' : 'rgba(148,163,184,0.28)', (locked ? 2.4 : 1.2) * sc);
        }
        ctx.restore();

        // 底部筛选汇总状态栏
        const lockedCnt = lockTimes.filter(lt => t >= lt).length;
        const sbY = H - (LAND ? 68 : 112) * sc;
        const sbW = W - padX * 2;
        drawBox(padX, sbY, sbW, 46 * sc, 12 * sc, 'rgba(10,18,36,0.88)', 'rgba(56,189,248,0.45)', 1.3 * sc);
        ctx.font = `800 ${(LAND ? 16 : 16.5) * sc}px "JetBrains Mono", monospace`;
        ctx.fillStyle = '#E0F2FE'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
        ctx.fillText(`FOOTAGE SCREENING · 高光片段提取 ${lockedCnt}/6`, padX + 18 * sc, sbY + 23 * sc);
        ctx.textAlign = 'right';
        ctx.fillStyle = '#FACC15';
        ctx.fillText(`${HL.bpm} BPM BEAT SYNC READY`, padX + sbW - 18 * sc, sbY + 23 * sc);

        drawEventHud(t, pulse, `SCREENING ${lockedCnt}/6`);
      }

      // ════════════════════════════════════════════════════════
      // ACT 2 (3.809 - 10.984s): 4 拍重拍卡点人物×现场大镜头混剪（纯 1:1 帧 + 丝滑单向推镜）
      // ════════════════════════════════════════════════════════
      else if (t < 10.984) {
        if (t < 5.603) {
          const lt = t - 3.809;
          const elSt = await videoAt(vStage, 2.10 + lt, { mode: 'clamp' });
          drawCoverVideo(elSt, 0, 0, W, H, smoothShotZoom(lt, 1.794, 1.01, 0.045, 0.045), 0, 0);
          // 居中峰会巨幕主标题炸出
          const p = eOutCubic(clamp(lt / 0.38, 0, 1));
          ctx.fillStyle = 'rgba(5,9,20,0.34)';
          ctx.fillRect(0, 0, W, H);
          ctx.save();
          ctx.globalAlpha = p;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = `900 ${(LAND ? 20 : 22) * sc}px "JetBrains Mono", monospace`;
          ctx.fillStyle = '#38BDF8';
          ctx.fillText('GLOBAL AI & TECH SUMMIT · 2026 AFTERMOVIE', W / 2, H * 0.41);
          ctx.font = `900 ${(LAND ? 82 : 70) * sc}px "Noto Sans SC", sans-serif`;
          ctx.fillStyle = '#FFFFFF';
          ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 28 * sc;
          ctx.fillText('2026 全球智能科技峰会', W / 2, H * 0.50);
          ctx.font = `800 ${(LAND ? 26 : 26) * sc}px "Noto Sans SC", sans-serif`;
          ctx.fillStyle = '#FDE047';
          ctx.fillText('高 光 现 场 回 顾', W / 2, H * 0.58);
          ctx.restore();
        } else if (t < 7.396) {
          const lt = t - 5.603;
          const elKn = await videoAt(vKeynote, 1.50 + lt, { mode: 'clamp' });
          drawCoverVideo(elKn, 0, 0, W, H, smoothShotZoom(lt, 1.793), 0, 0);
          drawShotBadge('KEYNOTE · 主旨演讲', '前沿洞见 · 定义下一代智能', '行业领袖齐聚主舞台，68 场深度趋势分享', lt, '#38BDF8');
        } else if (t < 9.190) {
          const lt = t - 7.396;
          const elBt = await videoAt(vBooth, 1.35 + lt, { mode: 'clamp' });
          drawCoverVideo(elBt, 0, 0, W, H, smoothShotZoom(lt, 1.794), 0, 0);
          drawShotBadge('TECH EXPO · 智造展区', '具身智能与 AI 硬件实景交互', '140+ 领军科技展商沉浸式展台零距离体验', lt, '#FACC15');
        } else {
          const lt = t - 9.190;
          const elHs = await videoAt(vHost, 1.65 + lt, { mode: 'clamp' });
          // 给走播人物头部留出更舒展的呼吸构图
          drawCoverVideo(elHs, 0, 0, W, H, smoothShotZoom(lt, 1.794), 0, (LAND ? 52 : 68) * sc);
          drawShotBadge('ON SITE · 现场走播', '直击万平展馆高能人气现场', '全天候探馆互动与新品首发实景直击', lt, '#34D399');
        }

        // 边缘极柔拍点光晕呼吸（不抖画面，保留音乐节奏能量）
        if (pulse > 0.04) {
          const eg = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.34, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
          eg.addColorStop(0, 'rgba(56,189,248,0)');
          eg.addColorStop(1, `rgba(56,189,248,${(0.11 * pulse).toFixed(3)})`);
          ctx.fillStyle = eg;
          ctx.fillRect(0, 0, W, H);
        }

        // 切镜瞬间柔化白闪卡点反馈
        for (const ct of [3.809, 5.603, 7.396, 9.190]) {
          const dt = t - ct;
          if (dt >= 0 && dt < 0.16) {
            ctx.fillStyle = `rgba(224,242,254,${(Math.pow(1 - dt / 0.16, 2) * 0.34).toFixed(3)})`;
            ctx.fillRect(0, 0, W, H);
          }
        }
        drawEventHud(t, pulse, `BEAT #${currentBeatIndex(t) + 1} · ${HL.bpm} BPM`);
      }

      // ════════════════════════════════════════════════════════
      // ACT 3 (10.984 - 17.263s): 圆桌 → 2 拍斜切双屏高燃连击 → 压轴礼花
      // ════════════════════════════════════════════════════════
      else if (t < 17.263) {
        if (t < 12.778) {
          const lt = t - 10.984;
          const elPn = await videoAt(vPanel, 0.95 + lt, { mode: 'clamp' });
          drawCoverVideo(elPn, 0, 0, W, H, smoothShotZoom(lt, 1.794), 0, 0);
          drawShotBadge('ROUNDTABLE · 圆桌思辨', '跨界碰撞 · 产学研深度对话', '多场高峰圆桌共探产业落地新范式', lt, '#C084FC');
        } else if (t < 13.675) {
          const lt = t - 12.778;
          const [elA1, elB1] = await Promise.all([videoAt(vKeynote, 2.50 + lt, { mode: 'clamp' }), videoAt(vStage, 0.90 + lt, { mode: 'clamp' })]);
          drawDiagSplit(elA1, elB1, 'KEYNOTE · 人物演讲', 'STAGE · 千人主会场', lt, pulse, (LAND ? 44 : 46) * sc, 0);
        } else if (t < 14.572) {
          const lt = t - 13.675;
          const [elA2, elB2] = await Promise.all([videoAt(vHost, 2.00 + lt, { mode: 'clamp' }), videoAt(vBooth, 2.10 + lt, { mode: 'clamp' })]);
          drawDiagSplit(elA2, elB2, 'HOST · 现场探馆', 'EXPO · 具身智能展台', lt, pulse, 42 * sc, 0);
        } else if (t < 15.469) {
          const lt = t - 14.572;
          const [elA3, elB3] = await Promise.all([videoAt(vPanel, 2.20 + lt, { mode: 'clamp' }), videoAt(vCrowd, 0.60 + lt, { mode: 'clamp' })]);
          drawDiagSplit(elA3, elB3, 'PANEL · 思想交锋', 'FINALE · 热烈反响', lt, pulse);
        } else {
          // 15.469 - 17.263s: 压轴满屏金色礼花欢呼高潮
          const lt = t - 15.469;
          const elCr1 = await videoAt(vCrowd, 2.10 + lt, { mode: 'clamp' });
          drawCoverVideo(elCr1, 0, 0, W, H, smoothShotZoom(lt, 1.794, 1.01, 0.048, 0.055), 0, 0);
          ctx.fillStyle = 'rgba(5,9,20,0.28)';
          ctx.fillRect(0, 0, W, H);
          const cp = eOutCubic(clamp(lt / 0.35, 0, 1));
          ctx.save();
          ctx.globalAlpha = cp;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.font = `900 ${(LAND ? 20 : 22) * sc}px "JetBrains Mono", monospace`;
          ctx.fillStyle = '#FDE047';
          ctx.fillText('HIGHLIGHT CLIMAX · 全 场 燃 动', W / 2, H * 0.43);
          ctx.font = `900 ${(LAND ? 74 : 64) * sc}px "Noto Sans SC", sans-serif`;
          ctx.fillStyle = '#FFFFFF';
          ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 26 * sc;
          ctx.fillText('思想与未来在此交汇', W / 2, H * 0.52);
          ctx.restore();
        }

        if (pulse > 0.04) {
          const eg = ctx.createRadialGradient(W * 0.5, H * 0.5, Math.min(W, H) * 0.34, W * 0.5, H * 0.5, Math.max(W, H) * 0.72);
          eg.addColorStop(0, 'rgba(250,204,21,0)');
          eg.addColorStop(1, `rgba(250,204,21,${(0.09 * pulse).toFixed(3)})`);
          ctx.fillStyle = eg;
          ctx.fillRect(0, 0, W, H);
        }

        for (const ct of [10.984, 12.778, 13.675, 14.572, 15.469]) {
          const dt = t - ct;
          if (dt >= 0 && dt < 0.16) {
            ctx.fillStyle = `rgba(255,255,255,${(Math.pow(1 - dt / 0.16, 2) * 0.36).toFixed(3)})`;
            ctx.fillRect(0, 0, W, H);
          }
        }
        drawEventHud(t, pulse, t < 15.469 ? '2-BEAT HYPERCUT' : 'GRAND FINALE');
      }

      // ════════════════════════════════════════════════════════
      // ACT 4 (17.263 - 22.000s): 一拍一卡动态数据总结墙 & 落版
      // ════════════════════════════════════════════════════════
      else {
        const lt = t - 17.263;
        const elCr2 = await videoAt(vCrowd, lt, { mode: 'pingpong' });
        drawCoverVideo(elCr2, 0, 0, W, H, 1.08 + lt * 0.015, 0, 0);

        const dimA = lerp(0.76, 0.88, eOutCubic(clamp(lt / 0.55, 0, 1)));
        ctx.fillStyle = `rgba(5,10,22,${dimA.toFixed(3)})`;
        ctx.fillRect(0, 0, W, H);

        // 科技光晕
        const g1 = ctx.createRadialGradient(W * 0.5, H * 0.35, 20, W * 0.5, H * 0.35, Math.min(W, H) * 0.65);
        g1.addColorStop(0, 'rgba(56,189,248,0.22)');
        g1.addColorStop(0.6, 'rgba(250,204,21,0.08)');
        g1.addColorStop(1, 'rgba(5,10,22,0)');
        ctx.fillStyle = g1;
        ctx.fillRect(0, 0, W, H);

        const headP = eOutCubic(clamp(lt / 0.42, 0, 1));
        ctx.save();
        ctx.globalAlpha = headP;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.font = `900 ${(LAND ? 17 : 20) * sc}px "JetBrains Mono", monospace`;
        ctx.fillStyle = '#38BDF8';
        ctx.fillText('EVENT DATA RECAP · 峰会核心成果速览', W / 2, H * (LAND ? 0.19 : 0.16));
        ctx.font = `900 ${(LAND ? 52 : 48) * sc}px "Noto Sans SC", sans-serif`;
        ctx.fillStyle = '#FFFFFF';
        ctx.fillText('2026 全球智能科技峰会', W / 2, H * (LAND ? 0.265 : 0.22));
        ctx.restore();

        // 4 张大号动态滚屏数据卡（按 Beat 38/39/40/41 一拍一卡弹出！）
        const padX = (LAND ? 82 : 42) * sc;
        const gap = (LAND ? 22 : 18) * sc;
        const cols = LAND ? 4 : 2;
        const rows = LAND ? 1 : 2;
        const cardW = (W - padX * 2 - gap * (cols - 1)) / cols;
        const cardH = (LAND ? 278 : 262) * sc;
        const gridY = H * (LAND ? 0.37 : 0.30);

        STATS.forEach((st, i) => {
          const p = eOutCubic(clamp((t - st.beatAt) / 0.42, 0, 1));
          const cnt = eOutCubic(clamp((t - st.beatAt) / 0.95, 0, 1));
          if (p <= 0.01) return;
          const col = i % cols, row = Math.floor(i / cols);
          const cx = padX + col * (cardW + gap);
          const cy = gridY + row * (cardH + gap) + (1 - p) * 38 * sc;

          ctx.save();
          ctx.globalAlpha = p;
          drawBox(cx, cy, cardW, cardH, 20 * sc, 'rgba(11,20,38,0.88)', `${st.col}88`, (1.8 + 0.8 * pulse) * sc);
          // 顶部霓虹色条
          ctx.fillStyle = st.col;
          rr(ctx, cx + 22 * sc, cy + 20 * sc, 54 * sc, 5 * sc, 3 * sc);
          ctx.fill();

          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.font = `900 ${(LAND ? 56 : 52) * sc}px "JetBrains Mono", monospace`;
          ctx.fillStyle = st.col;
          ctx.fillText(st.fmt(st.target * cnt), cx + 22 * sc, cy + cardH * 0.42);

          ctx.font = `900 ${(LAND ? 23 : 24) * sc}px "Noto Sans SC", sans-serif`;
          ctx.fillStyle = '#FFFFFF';
          ctx.fillText(st.label, cx + 22 * sc, cy + cardH * 0.67);

          ctx.font = `700 ${(LAND ? 15 : 16) * sc}px "Noto Sans SC", sans-serif`;
          ctx.fillStyle = '#94A3B8';
          ctx.fillText(st.sub, cx + 22 * sc, cy + cardH * 0.83);
          ctx.restore();
        });

        // 底部峰会收尾落版条
        const footP = eOutCubic(clamp((t - 19.3) / 0.55, 0, 1));
        if (footP > 0.01) {
          ctx.save();
          ctx.globalAlpha = footP;
          const fw = (LAND ? 520 : 540) * sc;
          const fh = (LAND ? 54 : 60) * sc;
          const fy = H * (LAND ? 0.78 : 0.74);
          drawBox((W - fw) / 2, fy, fw, fh, fh / 2, 'rgba(56,189,248,0.16)', 'rgba(56,189,248,0.65)', 1.5 * sc);
          ctx.font = `900 ${(LAND ? 20 : 21) * sc}px "JetBrains Mono", monospace`;
          ctx.fillStyle = '#E0F2FE';
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText('SEE YOU NEXT YEAR · 2027 智启未来', W / 2, fy + fh / 2);
          ctx.restore();
        }
        drawEventHud(t, pulse, 'DATA SUMMARY');
      }
      },
    };
  },

  async draw(ctx, t, s) {
    await s.render(ctx, t);
  },
});
