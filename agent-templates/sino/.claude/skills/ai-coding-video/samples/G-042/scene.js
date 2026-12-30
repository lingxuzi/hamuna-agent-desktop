// G-042 生活知识口播与 B-roll 混剪（20s 居家手冲咖啡科普样片，横竖双画幅独立构图）
// 核心示范：语义驱动 B-roll 辅助影像匹配（BROLL_CUES）
// × 四种主辅切换模式（A-roll 全屏 → L-cut 全屏 B-roll → 圆角 PiP 主播+B-roll → 1:1 双屏对照 → 回归 A-roll）
// × 动态逐词弹性高亮字幕与生活参数知识浮标。

const PAL = {
  espresso: '#1B1410',
  amber: '#F0A23A',
  gold: '#FFD27D',
  cream: '#FFF9F0',
  sage: '#7EC492',
};

// 严格对齐 20s 连续口播原声停顿的逐词动态字幕配置
const SUB_CUES = [
  { t0: 0.05, t1: 2.18, text: '在家手冲咖啡总觉得发苦？', pop: ['发苦'] },
  { t0: 2.28, t1: 4.05, text: '问题八成出在水温！', pop: ['水温'] },
  { t0: 4.20, t1: 6.22, text: '记住 92℃ 黄金水温，', pop: ['92℃', '黄金水温'] },
  { t0: 6.24, t1: 8.00, text: '先用热水润湿滤纸，', pop: ['润湿滤纸'] },
  { t0: 8.05, t1: 9.90, text: '再小水流闷蒸 30 秒，', pop: ['闷蒸 30 秒'] },
  { t0: 9.98, t1: 12.35, text: '等咖啡粉像汉堡一样鼓起来，', pop: ['像汉堡一样鼓起来'] },
  { t0: 12.48, t1: 15.85, text: '再按 1:15 粉水比分两段注水，', pop: ['1:15'] },
  { t0: 16.02, t1: 19.55, text: '居家也能冲出咖啡馆的干净花果香！', pop: ['干净花果香'] },
];

// 语义驱动 B-roll 匹配与主辅画面切换时间轴
const BROLL_CUES = [
  { t0: 0.00, t1: 4.15, mode: 'aroll', tag: 'A-ROLL · 口播开场', broll: null },
  { t0: 4.15, t1: 8.05, mode: 'broll_full', tag: 'B-ROLL · 水温微距匹配', broll: 'b_temp', kw: '92℃' },
  { t0: 8.05, t1: 12.45, mode: 'pip', tag: 'PiP · 主播画中画 + 闷蒸微距', broll: 'b_bloom', kw: '30s' },
  { t0: 12.45, t1: 16.00, mode: 'split', tag: 'SPLIT · 主辅 1:1 同步演示', broll: 'b_pour', kw: '1:15' },
  { t0: 16.00, t1: 20.00, mode: 'aroll_out', tag: 'A-ROLL · 干货总结收尾', broll: null },
];

async function arollAt(s, t) {
  if (t < 10.0) {
    // aroll_p1 原片 0.00-0.95s 为闭口微笑缓冲，第一句「在家手冲咖啡总觉得发苦？」11 个音节的实际口型落在 0.95-2.40s；
    // 2.40s 起与原声 1:1 严格对齐。此处将 0.00-2.40s 精确重映射至对应音素帧，彻底消除前 2 秒闭口说话问题。
    let vt = t;
    if (t < 0.06) {
      vt = lerp(0.90, 0.96, t / 0.06);
    } else if (t < 2.15) {
      vt = lerp(0.96, 2.38, (t - 0.06) / (2.15 - 0.06));
    } else if (t < 2.40) {
      vt = lerp(2.38, 2.40, (t - 2.15) / (2.40 - 2.15));
    }
    return await videoAt(s.aroll1, vt, { mode: 'clamp' });
  }
  return await videoAt(s.aroll2, t - 10.0, { mode: 'clamp' });
}

function clipDrawCover(ctx, el, x, y, w, h, o = {}) {
  ctx.save();
  ctx.beginPath();
  if (o.r) rr(ctx, x, y, w, h, o.r);
  else ctx.rect(x, y, w, h);
  ctx.clip();
  drawCover(ctx, el, x, y, w, h, o);
  ctx.restore();
}

// 渲染知识参数浮标卡（92℃ 温度计 / 30s 环形计时 / 1:15 粉水比条）
function drawParamCard(ctx, seg, lt, t, sc) {
  if (!seg.kw) return;
  const enter = eOutBack(inv(0.12, 0.52, lt), 1.3);
  const exit = 1 - smooth(seg.t1 - seg.t0 - 0.25, seg.t1 - seg.t0, lt);
  const a = clamp(enter, 0, 1) * exit;
  if (a <= 0.01) return;

  ctx.save();
  ctx.globalAlpha = a;
  const cardW = (LAND ? 310 : 336) * sc;
  const cardH = (LAND ? 132 : 138) * sc;
  const cx = LAND ? 46 * sc : 34 * sc;
  const cy = LAND ? 104 * sc : (seg.mode === 'split' ? H * 0.5 - cardH / 2 : 154 * sc);

  ctx.translate(cx + (1 - clamp(enter, 0, 1)) * -26 * sc, cy);

  // 温暖玻璃卡底
  ctx.fillStyle = 'rgba(24, 18, 14, 0.80)';
  rr(ctx, 0, 0, cardW, cardH, 18 * sc);
  ctx.fill();
  ctx.strokeStyle = 'rgba(240, 162, 58, 0.52)';
  ctx.lineWidth = Math.max(1.5, 1.8 * sc);
  rr(ctx, 0, 0, cardW, cardH, 18 * sc);
  ctx.stroke();

  if (seg.kw === '92℃') {
    // 温度数值 + 动态水银进度条
    const p = eOutCubic(inv(0.2, 1.3, lt));
    const tempVal = Math.round(lerp(80, 92, p));
    ctx.fillStyle = PAL.amber;
    ctx.font = `800 ${Math.round(52 * sc)}px "JetBrains Mono", sans-serif`;
    ctx.textBaseline = 'top';
    ctx.fillText(`${tempVal}℃`, 22 * sc, 16 * sc);

    ctx.fillStyle = PAL.cream;
    ctx.font = `700 ${Math.round(20 * sc)}px "Noto Sans SC", sans-serif`;
    ctx.fillText('黄金萃取水温', 152 * sc, 24 * sc);
    ctx.fillStyle = 'rgba(255,249,240,0.68)';
    ctx.font = `500 ${Math.round(15 * sc)}px "Noto Sans SC", sans-serif`;
    ctx.fillText('避免沸水过萃焦苦', 152 * sc, 54 * sc);

    // 底部温区条
    const bx = 22 * sc, by = cardH - 30 * sc, bw = cardW - 44 * sc, bh = 10 * sc;
    ctx.fillStyle = 'rgba(255,255,255,0.14)';
    rr(ctx, bx, by, bw, bh, 5 * sc); ctx.fill();
    const g = ctx.createLinearGradient(bx, 0, bx + bw, 0);
    g.addColorStop(0, '#F5D07E'); g.addColorStop(0.75, PAL.amber); g.addColorStop(1, '#E05A3F');
    ctx.fillStyle = g;
    rr(ctx, bx, by, bw * (0.2 + 0.68 * p), bh, 5 * sc); ctx.fill();
  } else if (seg.kw === '30s') {
    // 圆形闷蒸倒计时环
    const p = clamp(inv(0.1, 3.8, lt), 0, 1);
    const rx = 56 * sc, ry = cardH / 2, rad = 34 * sc;
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 7 * sc;
    ctx.beginPath(); ctx.arc(rx, ry, rad, 0, TAU); ctx.stroke();
    ctx.strokeStyle = PAL.amber;
    ctx.lineCap = 'round';
    ctx.beginPath(); ctx.arc(rx, ry, rad, -Math.PI / 2, -Math.PI / 2 + TAU * (0.15 + 0.85 * p)); ctx.stroke();

    ctx.fillStyle = PAL.gold;
    ctx.font = `800 ${Math.round(24 * sc)}px "JetBrains Mono", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(`${Math.round(lerp(5, 30, p))}s`, rx, ry + 1 * sc);

    ctx.textAlign = 'left'; ctx.textBaseline = 'top';
    ctx.fillStyle = PAL.cream;
    ctx.font = `700 ${Math.round(22 * sc)}px "Noto Sans SC", sans-serif`;
    ctx.fillText('小水流闷蒸排气', 108 * sc, 28 * sc);
    ctx.fillStyle = 'rgba(255,249,240,0.70)';
    ctx.font = `500 ${Math.round(16 * sc)}px "Noto Sans SC", sans-serif`;
    ctx.fillText('粉层鼓起如小汉堡', 108 * sc, 64 * sc);
    ctx.fillStyle = PAL.sage;
    ctx.font = `600 ${Math.round(14 * sc)}px "JetBrains Mono", sans-serif`;
    ctx.fillText('CO₂ BLOOM ACTIVE', 108 * sc, 94 * sc);
  } else if (seg.kw === '1:15') {
    const p = eOutCubic(inv(0.1, 1.1, lt));
    ctx.fillStyle = PAL.gold;
    ctx.font = `800 ${Math.round(46 * sc)}px "JetBrains Mono", sans-serif`;
    ctx.textBaseline = 'top';
    ctx.fillText('1 : 15', 22 * sc, 16 * sc);

    ctx.fillStyle = PAL.cream;
    ctx.font = `700 ${Math.round(20 * sc)}px "Noto Sans SC", sans-serif`;
    ctx.fillText('黄金粉水比', 176 * sc, 22 * sc);
    ctx.fillStyle = 'rgba(255,249,240,0.68)';
    ctx.font = `500 ${Math.round(15 * sc)}px "Noto Sans SC", sans-serif`;
    ctx.fillText('15g 粉 · 225ml 水', 176 * sc, 52 * sc);

    // 比例块视觉条（1 份咖啡粉 vs 15 份热水）
    const bx = 22 * sc, by = cardH - 32 * sc, bw = cardW - 44 * sc, bh = 12 * sc;
    ctx.fillStyle = '#8C5327';
    rr(ctx, bx, by, bw * 0.14 * p, bh, 5 * sc); ctx.fill();
    ctx.fillStyle = PAL.amber;
    rr(ctx, bx + bw * 0.16, by, bw * 0.84 * p, bh, 5 * sc); ctx.fill();
  }
  ctx.restore();
}

// 逐词卡拉 OK 弹性动态字幕
function drawDynamicSubtitle(ctx, cue, t, sc) {
  if (!cue) return;
  const enter = eOutBack(inv(cue.t0, cue.t0 + 0.18, t), 1.2);
  const exit = 1 - smooth(cue.t1 - 0.12, cue.t1, t);
  const alpha = clamp(enter, 0, 1) * exit;
  if (alpha <= 0.01) return;

  const progress = clamp((t - cue.t0) / Math.max(0.05, cue.t1 - cue.t0), 0, 1);
  const fs = Math.round((LAND ? 46 : 48) * sc);
  const maxW = LAND ? W * 0.78 : W * 0.86;

  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.font = `800 ${fs}px "Noto Sans SC", sans-serif`;
  const lines = wrapCJK(ctx, cue.text, maxW);
  const lineH = fs * 1.34;
  const totalChars = cue.text.length;
  const activeIdx = progress * totalChars;

  // 标注重点关键词字符索引集合
  const popMask = new Array(totalChars).fill(false);
  for (const kw of (cue.pop || [])) {
    let idx = cue.text.indexOf(kw);
    while (idx >= 0) {
      for (let i = idx; i < idx + kw.length; i++) popMask[i] = true;
      idx = cue.text.indexOf(kw, idx + kw.length);
    }
  }

  let maxLineW = 0;
  for (const ln of lines) maxLineW = Math.max(maxLineW, ctx.measureText(ln).width);
  const padX = 28 * sc, padY = 14 * sc;
  const boxW = maxLineW + padX * 2;
  const boxH = lines.length * lineH + padY * 2;
  const bx = (W - boxW) / 2;
  const by = (LAND ? H - boxH - 42 * sc : H - boxH - 120 * sc) + (1 - clamp(enter, 0, 1)) * 16 * sc;

  // 紧凑深咖色胶囊底衬（高可读性，零挡主体）
  ctx.fillStyle = 'rgba(20, 15, 11, 0.76)';
  rr(ctx, bx, by, boxW, boxH, 16 * sc);
  ctx.fill();

  let globalChar = 0;
  ctx.textBaseline = 'middle';
  lines.forEach((ln, li) => {
    const lw = ctx.measureText(ln).width;
    let cx = (W - lw) / 2;
    const cy = by + padY + li * lineH + lineH * 0.5;
    for (let i = 0; i < ln.length; i++) {
      const ch = ln[i];
      const cw = ctx.measureText(ch).width;
      const isSpoken = globalChar <= activeIdx;
      const isPop = popMask[globalChar];
      const dist = activeIdx - globalChar;
      const bounce = (dist >= 0 && dist < 2.2) ? Math.sin(clamp(dist / 2.2, 0, 1) * Math.PI) : 0;

      ctx.save();
      ctx.translate(cx + cw / 2, cy - bounce * (isPop ? 6 : 3) * sc);
      const scaleCh = 1 + bounce * (isPop ? 0.14 : 0.06);
      ctx.scale(scaleCh, scaleCh);
      ctx.font = `800 ${fs}px "Noto Sans SC", sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillStyle = isSpoken ? (isPop ? PAL.gold : '#FFFFFF') : 'rgba(255,248,238,0.48)';
      ctx.fillText(ch, 0, 0);
      ctx.restore();

      cx += cw;
      globalChar++;
    }
  });
  ctx.restore();
}

scene({
  id: 'G-042',
  name: '生活知识口播与 B-roll 混剪',
  dur: 20.0,
  still: 10.6,
  fonts: ['Noto Serif SC', 'Noto Sans SC', 'JetBrains Mono'],

  async init() {
    const [aroll1, aroll2, b_temp, b_bloom, b_pour] = await Promise.all([
      loadVideo('aroll_p1.mp4'),
      loadVideo('aroll_p2.mp4'),
      loadVideo('broll_temp.mp4'),
      loadVideo('broll_bloom.mp4'),
      loadVideo('broll_pour.mp4'),
    ]);
    return { aroll1, aroll2, b_temp, b_bloom, b_pour };
  },

  async draw(ctx, t, s, f) {
    const sc = SHORT / 1080;
    ctx.fillStyle = PAL.espresso;
    ctx.fillRect(0, 0, W, H);

    // 当前语义切镜段
    let seg = BROLL_CUES[BROLL_CUES.length - 1];
    for (const b of BROLL_CUES) {
      if (t >= b.t0 && t < b.t1) { seg = b; break; }
    }
    const lt = Math.max(0, t - seg.t0);
    const sd = seg.t1 - seg.t0;
    const p = clamp(lt / Math.max(0.01, sd), 0, 1);

    // 1. 按主辅切换模式渲染主画面与辅助画面
    if (seg.mode === 'aroll' || seg.mode === 'aroll_out') {
      const vA = await arollAt(s, t);
      const zoom = seg.mode === 'aroll' ? (1.0 + p * 0.04) : (1.04 - p * 0.03);
      clipDrawCover(ctx, vA, 0, 0, W, H, { fx: 0.50, fy: LAND ? 0.36 : 0.28, zoom });
    } else if (seg.mode === 'broll_full') {
      // L-cut 全屏 B-roll 辅助画面（人声无缝延续）
      const vB = await videoAt(s.b_temp, lt, { mode: 'clamp' });
      clipDrawCover(ctx, vB, 0, 0, W, H, { fx: 0.52, fy: 0.48, zoom: 1.02 + p * 0.05 });
    } else if (seg.mode === 'pip') {
      // B-roll 全屏主画 + 右下/右上圆角主播画中画（PiP）
      const vB = await videoAt(s.b_bloom, lt, { mode: 'clamp' });
      const vA = await arollAt(s, t);
      clipDrawCover(ctx, vB, 0, 0, W, H, { fx: 0.50, fy: 0.50, zoom: 1.02 + p * 0.04 });

      // 主播圆角 PiP 弹性滑入
      const popP = eOutBack(inv(0.0, 0.38, lt), 1.25);
      const pipW = (LAND ? 400 : 300) * sc;
      const pipH = (LAND ? 260 : 380) * sc;
      const px = W - pipW - (LAND ? 44 : 34) * sc;
      const py = LAND ? (H - pipH - 175 * sc) : (154 * sc);

      ctx.save();
      ctx.translate(px + pipW / 2, py + pipH / 2);
      const sPop = clamp(popP, 0.01, 1.15);
      ctx.scale(sPop, sPop);
      ctx.translate(-pipW / 2, -pipH / 2);

      // 投影 + 奶油细框
      ctx.shadowColor = 'rgba(0, 0, 0, 0.48)';
      ctx.shadowBlur = 28 * sc;
      ctx.shadowOffsetY = 10 * sc;
      ctx.fillStyle = PAL.espresso;
      rr(ctx, 0, 0, pipW, pipH, 22 * sc); ctx.fill();
      ctx.shadowColor = 'transparent';

      clipDrawCover(ctx, vA, 0, 0, pipW, pipH, { fx: 0.50, fy: 0.25, zoom: 1.22, r: 22 * sc });
      ctx.strokeStyle = 'rgba(255, 249, 240, 0.88)';
      ctx.lineWidth = 3.2 * sc;
      rr(ctx, 0, 0, pipW, pipH, 22 * sc); ctx.stroke();

      // PiP 微标
      ctx.fillStyle = 'rgba(20, 15, 11, 0.72)';
      rr(ctx, 12 * sc, 12 * sc, 94 * sc, 26 * sc, 13 * sc); ctx.fill();
      ctx.fillStyle = PAL.amber;
      ctx.beginPath(); ctx.arc(25 * sc, 25 * sc, 4 * sc, 0, TAU); ctx.fill();
      ctx.fillStyle = '#FFF';
      ctx.font = `700 ${Math.round(13 * sc)}px "JetBrains Mono", "Noto Sans SC", sans-serif`;
      ctx.textBaseline = 'middle';
      ctx.fillText('A-ROLL', 36 * sc, 25.5 * sc);
      ctx.restore();
    } else if (seg.mode === 'split') {
      // 1:1 主辅双屏同步对照（A-roll 讲解 + 琥珀咖啡萃取 B-roll）
      const vA = await arollAt(s, t);
      const vB = await videoAt(s.b_pour, lt, { mode: 'clamp' });
      const gap = Math.round(5 * sc);
      if (LAND) {
        const halfW = (W - gap) / 2;
        clipDrawCover(ctx, vA, 0, 0, halfW, H, { fx: 0.50, fy: 0.34, zoom: 1.06 });
        clipDrawCover(ctx, vB, halfW + gap, 0, halfW, H, { fx: 0.50, fy: 0.52, zoom: 1.03 + p * 0.04 });
        ctx.fillStyle = PAL.cream;
        ctx.fillRect(halfW, 0, gap, H);
      } else {
        const halfH = (H - gap) / 2;
        clipDrawCover(ctx, vA, 0, 0, W, halfH, { fx: 0.50, fy: 0.28, zoom: 1.08 });
        clipDrawCover(ctx, vB, 0, halfH + gap, W, halfH, { fx: 0.50, fy: 0.52, zoom: 1.03 + p * 0.04 });
        ctx.fillStyle = PAL.cream;
        ctx.fillRect(0, halfH, W, gap);
      }
    }

    // 2. 轻柔上下托底渐变（确保生活化文字清晰）
    const topG = ctx.createLinearGradient(0, 0, 0, 140 * sc);
    topG.addColorStop(0, 'rgba(20, 14, 10, 0.45)');
    topG.addColorStop(1, 'rgba(20, 14, 10, 0)');
    ctx.fillStyle = topG;
    ctx.fillRect(0, 0, W, 140 * sc);

    const botG = ctx.createLinearGradient(0, H - 280 * sc, 0, H);
    botG.addColorStop(0, 'rgba(20, 14, 10, 0)');
    botG.addColorStop(1, 'rgba(20, 14, 10, 0.62)');
    ctx.fillStyle = botG;
    ctx.fillRect(0, H - 280 * sc, W, 280 * sc);

    // 3. 顶部生活专题标签 + 当前主辅切镜指示
    const pad = (LAND ? 40 : 34) * sc;
    const ty = (LAND ? 30 : 48) * sc;
    ctx.save();
    ctx.font = `700 ${Math.round(17 * sc)}px "Noto Sans SC", sans-serif`;
    const topicTxt = '生活科普 · 手冲咖啡黄金法则';
    const tw1 = ctx.measureText(topicTxt).width + 32 * sc;
    ctx.fillStyle = 'rgba(255, 249, 240, 0.90)';
    rr(ctx, pad, ty, tw1, 36 * sc, 18 * sc); ctx.fill();
    ctx.fillStyle = PAL.espresso;
    ctx.textBaseline = 'middle';
    ctx.fillText(topicTxt, pad + 16 * sc, ty + 18.5 * sc);

    // 右上/次行切镜模式微胶囊
    ctx.font = `700 ${Math.round(15 * sc)}px "JetBrains Mono", "Noto Sans SC", monospace`;
    const tw2 = ctx.measureText(seg.tag).width + 28 * sc;
    const x2 = LAND ? (W - pad - tw2) : pad;
    const y2 = LAND ? ty : (ty + 46 * sc);
    ctx.fillStyle = 'rgba(20, 15, 11, 0.72)';
    rr(ctx, x2, y2, tw2, 34 * sc, 17 * sc); ctx.fill();
    ctx.strokeStyle = 'rgba(240,162,58,0.45)';
    ctx.lineWidth = Math.max(1, 1.3 * sc);
    rr(ctx, x2, y2, tw2, 34 * sc, 17 * sc); ctx.stroke();
    ctx.fillStyle = PAL.gold;
    ctx.fillText(seg.tag, x2 + 14 * sc, y2 + 17.5 * sc);
    ctx.restore();

    // 4. B-roll 阶段专属参数知识卡片
    drawParamCard(ctx, seg, lt, t, sc);

    // 5. 收尾三要点速记条（16.35-19.95s 依次弹出）
    if (t >= 16.30) {
      const chips = ['92℃ 黄金水温', '30s 闷蒸排气', '1:15 粉水比'];
      const chipH = 38 * sc;
      const chipGap = (LAND ? 14 : 10) * sc;
      ctx.save();
      ctx.font = `700 ${Math.round((LAND ? 19 : 18) * sc)}px "Noto Sans SC", sans-serif`;
      const widths = chips.map(c => ctx.measureText(c).width + (LAND ? 32 : 24) * sc);
      const totalW = widths.reduce((a, b) => a + b, 0) + chipGap * (chips.length - 1);
      let cx = (W - totalW) / 2;
      const cy = LAND ? H - 208 * sc : H - 285 * sc;
      chips.forEach((c, idx) => {
        const cEnter = eOutBack(inv(16.35 + idx * 0.35, 16.72 + idx * 0.35, t), 1.3);
        const w = widths[idx];
        if (cEnter > 0.01) {
          ctx.save();
          ctx.globalAlpha = clamp(cEnter, 0, 1);
          ctx.translate(cx + w / 2, cy + chipH / 2 + (1 - clamp(cEnter, 0, 1)) * 18 * sc);
          ctx.fillStyle = 'rgba(255, 249, 240, 0.92)';
          rr(ctx, -w / 2, -chipH / 2, w, chipH, 20 * sc); ctx.fill();
          ctx.fillStyle = PAL.espresso;
          ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
          ctx.fillText(c, 0, 1 * sc);
          ctx.restore();
        }
        cx += w + chipGap;
      });
      ctx.restore();
    }

    // 6. 动态逐词高亮字幕
    const activeSub = SUB_CUES.find(c => t >= c.t0 && t <= c.t1) || null;
    drawDynamicSubtitle(ctx, activeSub, t, sc);

    // 7. 温暖焦糖底部进度条
    ctx.fillStyle = 'rgba(255,255,255,0.18)';
    ctx.fillRect(0, H - 5 * sc, W, 5 * sc);
    ctx.fillStyle = PAL.amber;
    ctx.fillRect(0, H - 5 * sc, W * clamp(t / 20.0, 0, 1), 5 * sc);
  },
});
