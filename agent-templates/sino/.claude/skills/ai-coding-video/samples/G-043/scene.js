// G-043 职场观点多景别情境讲解（20s 职场经验与行业洞察纪录片独白，横竖双画幅独立构图）
// 核心示范：同一位写实讲者三景别递进（WS 远景长廊走动 → MS 中景会议桌 → CU 夕阳落地窗近景）
// × 1:1 原生音画同步
// × 人物屏 / 场景屏 / 单双屏流畅动态切换（单屏人物 → 58/42 双屏人物+场景 → 纯场景屏全幅 → 近景人物压轴）。

const EDIT = {
  series: 'CAREER FIELD NOTES · 职场洞察',
  gold: '#E8C584',
  ivory: '#F6F4EE',
  ink: '#0D1017',
};

// 严格对齐 WS / MS / CU 三段原声语句停顿的纪录片字幕
const SUBS = [
  { t0: 0.35, t1: 1.96, text: '工作八年我发现，' },
  { t0: 1.98, t1: 3.55, text: '拉开职业差距的，' },
  { t0: 3.70, t1: 5.42, text: '从来不是加班时长。', hi: ['加班时长'] },
  { t0: 5.55, t1: 7.20, text: '低阶执行者等指令，' },
  { t0: 7.28, t1: 9.82, text: '高阶专业者先定义交付标准。', hi: ['定义交付标准'] },
  { t0: 9.98, t1: 11.88, text: '目标、边界和验收点，', hi: ['目标', '边界', '验收点'] },
  { t0: 11.92, t1: 13.32, text: '开工前就对齐。', hi: ['开工前就对齐'] },
  { t0: 13.68, t1: 15.52, text: '当你开始定义结果，', hi: ['定义结果'] },
  { t0: 15.78, t1: 18.60, text: '你才真正掌握了职业主动权。', hi: ['职业主动权'] },
];

const ACTS = [
  { t0: 0.00, t1: 5.55, code: 'WS · 远景单屏',   layout: '单屏 · 人物屏',     idx: 0 },
  { t0: 5.55, t1: 10.00, code: 'MS · 双屏联动',  layout: '双屏 · 人物屏 + 场景屏', idx: 1 },
  { t0: 10.00, t1: 13.40, code: 'SCENE · 全幅场景', layout: '单屏 · 场景屏（音画延续）', idx: 2 },
  { t0: 13.40, t1: 20.00, code: 'CU · 近景压轴',  layout: '单屏 · 人物近景',   idx: 3 },
];

function clipCover(ctx, el, x, y, w, h, o = {}) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  drawCover(ctx, el, x, y, w, h, o);
  ctx.restore();
}

// 渲染杂志风克制高级的纪录片字幕条（支持关键词香槟金强调）
function drawEditorialSub(ctx, cue, t, sc) {
  if (!cue) return;
  const enter = eOutCubic(inv(cue.t0, cue.t0 + 0.16, t));
  const exit = 1 - smooth(cue.t1 - 0.12, cue.t1, t);
  const a = enter * exit;
  if (a <= 0.01) return;

  const fs = Math.round((LAND ? 40 : 44) * sc);
  ctx.save();
  ctx.globalAlpha = a;
  ctx.font = `600 ${fs}px "Noto Sans SC", sans-serif`;
  const lines = wrapCJK(ctx, cue.text, LAND ? W * 0.78 : W * 0.84);
  const lineH = fs * 1.35;

  let maxW = 0;
  for (const ln of lines) maxW = Math.max(maxW, ctx.measureText(ln).width);
  const padX = 28 * sc, padY = 14 * sc;
  const boxW = maxW + padX * 2;
  const boxH = lines.length * lineH + padY * 2;
  const bx = (W - boxW) / 2;
  const by = (LAND ? H - boxH - 44 * sc : H - boxH - 122 * sc) + (1 - enter) * 12 * sc;

  ctx.fillStyle = 'rgba(11, 14, 21, 0.72)';
  rr(ctx, bx, by, boxW, boxH, 10 * sc);
  ctx.fill();
  ctx.strokeStyle = 'rgba(232, 197, 132, 0.25)';
  ctx.lineWidth = Math.max(1, 1.2 * sc);
  rr(ctx, bx, by, boxW, boxH, 10 * sc);
  ctx.stroke();

  ctx.textBaseline = 'middle';
  const hiWords = cue.hi || [];
  lines.forEach((ln, li) => {
    const lw = ctx.measureText(ln).width;
    let cx = (W - lw) / 2;
    const cy = by + padY + li * lineH + lineH * 0.5;
    const ranges = [];
    for (const kw of hiWords) {
      let idx = ln.indexOf(kw);
      while (idx >= 0) {
        ranges.push([idx, idx + kw.length]);
        idx = ln.indexOf(kw, idx + kw.length);
      }
    }
    ranges.sort((x, y) => x[0] - y[0]);
    let cur = 0;
    const drawSeg = (seg, isHi) => {
      if (!seg) return;
      ctx.fillStyle = isHi ? EDIT.gold : EDIT.ivory;
      ctx.font = `${isHi ? 700 : 600} ${fs}px "Noto Sans SC", sans-serif`;
      ctx.fillText(seg, cx, cy);
      cx += ctx.measureText(seg).width;
    };
    for (const [s, e] of ranges) {
      if (s > cur) drawSeg(ln.slice(cur, s), false);
      drawSeg(ln.slice(s, e), true);
      cur = e;
    }
    if (cur < ln.length) drawSeg(ln.slice(cur), false);
  });
  ctx.restore();
}

// 顶部杂志感景别与单双屏切换状态栏
function drawShotBar(ctx, act, sc) {
  const pad = (LAND ? 42 : 34) * sc;
  const topY = (LAND ? 30 : 48) * sc;
  ctx.save();

  // 左上：景别 + 屏模式标签
  ctx.font = `700 ${Math.round(16 * sc)}px "JetBrains Mono", "Noto Sans SC", monospace`;
  const txt = `${act.code}  |  ${act.layout}`;
  const tw = ctx.measureText(txt).width + 34 * sc;
  const th = 36 * sc;
  ctx.fillStyle = 'rgba(13, 16, 23, 0.72)';
  rr(ctx, pad, topY, tw, th, 8 * sc); ctx.fill();
  ctx.strokeStyle = 'rgba(232, 197, 132, 0.42)';
  ctx.lineWidth = Math.max(1, 1.3 * sc);
  rr(ctx, pad, topY, tw, th, 8 * sc); ctx.stroke();

  ctx.fillStyle = EDIT.gold;
  ctx.fillRect(pad + 10 * sc, topY + 10 * sc, 4 * sc, th - 20 * sc);
  ctx.fillStyle = EDIT.ivory;
  ctx.textBaseline = 'middle';
  ctx.fillText(txt, pad + 22 * sc, topY + th / 2 + 0.5 * sc);

  // 右上（横屏）或次行（竖屏）：4 幕景别进度点（WS → MS → SCENE → CU）
  const labels = ['WS', 'MS+场景', '场景屏', 'CU'];
  const pillW = (LAND ? 78 : 88) * sc;
  const gap = 8 * sc;
  const totalW = labels.length * pillW + (labels.length - 1) * gap;
  const sx0 = LAND ? (W - pad - totalW) : pad;
  const sy = LAND ? topY + 3 * sc : (topY + th + 12 * sc);

  labels.forEach((lb, i) => {
    const active = i === act.idx;
    const x = sx0 + i * (pillW + gap);
    ctx.fillStyle = active ? EDIT.gold : 'rgba(13, 16, 23, 0.56)';
    rr(ctx, x, sy, pillW, 30 * sc, 6 * sc); ctx.fill();
    ctx.fillStyle = active ? EDIT.ink : 'rgba(246, 244, 238, 0.62)';
    ctx.font = `700 ${Math.round(14 * sc)}px "JetBrains Mono", "Noto Sans SC", sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(lb, x + pillW / 2, sy + 15.5 * sc);
  });
  ctx.restore();
}

scene({
  id: 'G-043',
  name: '职场观点多景别情境讲解',
  dur: 20.0,
  still: 7.9,
  fonts: ['Noto Serif SC', 'Noto Sans SC', 'JetBrains Mono'],

  async init() {
    const [pWS, pMS, pCU, eDesk, eCity] = await Promise.all([
      loadVideo('person_ws.mp4'),
      loadVideo('person_ms.mp4'),
      loadVideo('person_cu.mp4'),
      loadVideo('env_desk.mp4'),
      loadVideo('env_city.mp4'),
    ]);
    return { pWS, pMS, pCU, eDesk, eCity };
  },

  async draw(ctx, t, s, f) {
    const sc = SHORT / 1080;
    ctx.fillStyle = EDIT.ink;
    ctx.fillRect(0, 0, W, H);

    let act = ACTS[ACTS.length - 1];
    for (const a of ACTS) {
      if (t >= a.t0 && t < a.t1) { act = a; break; }
    }
    const lt = Math.max(0, t - act.t0);
    const ad = act.t1 - act.t0;
    const p = clamp(lt / Math.max(0.01, ad), 0, 1);

    if (act.idx === 0) {
      // Act 1 (0.00-5.55s): WS 远景人物单屏 · 落地窗写字楼长廊走动
      const v = await videoAt(s.pWS, lt, { mode: 'clamp' });
      clipCover(ctx, v, 0, 0, W, H, { fx: 0.53, fy: LAND ? 0.34 : 0.06, zoom: 1.0 + p * 0.03 });

      // 0.3-2.5s 左侧克制杂志风章节引标
      if (t >= 0.25 && t <= 2.95) {
        const a = eOutCubic(inv(0.25, 0.65, t)) * (1 - smooth(2.50, 2.95, t));
        ctx.save();
        ctx.globalAlpha = a;
        const lx = (LAND ? 52 : 40) * sc;
        const ly = LAND ? H * 0.34 : H * 0.62;
        ctx.fillStyle = 'rgba(13, 16, 23, 0.62)';
        rr(ctx, lx, ly, (LAND ? 340 : 410) * sc, 118 * sc, 10 * sc); ctx.fill();
        ctx.fillStyle = EDIT.gold;
        ctx.fillRect(lx, ly + 16 * sc, 4 * sc, 86 * sc);
        ctx.font = `700 ${Math.round(15 * sc)}px "JetBrains Mono", sans-serif`;
        ctx.fillText(EDIT.series, lx + 20 * sc, ly + 36 * sc);
        ctx.fillStyle = EDIT.ivory;
        ctx.font = `700 ${Math.round(30 * sc)}px "Noto Serif SC", serif`;
        ctx.fillText('决定职业上限的核心能力', lx + 20 * sc, ly + 82 * sc);
        ctx.restore();
      }
    } else if (act.idx === 1) {
      // Act 2 (5.55-10.00s): MS 中景人物屏 + 职场场景屏 58/42 动态双屏联动
      const vP = await videoAt(s.pMS, lt, { mode: 'clamp' });
      const vE = await videoAt(s.eDesk, lt * 0.95, { mode: 'clamp' });
      const splitIn = eOutCubic(inv(0.0, 0.42, lt));
      const divW = Math.round(3 * sc);

      if (LAND) {
        const splitX = lerp(W, W * 0.58, splitIn);
        // 人物屏：用 Vision 实测人脸中心 fx=0.62 精确构图，确保双屏下人物黄金居中不偏右！
        clipCover(ctx, vP, 0, 0, splitX, H, { fx: 0.62, fy: 0.38, zoom: 1.04 + p * 0.03 });
        if (splitX < W - 2) {
          const ew = W - splitX - divW;
          clipCover(ctx, vE, splitX + divW, 0, ew, H, { fx: 0.50, fy: 0.52, zoom: 1.03 + p * 0.05 });
          // 场景屏柔和压暗渐变 + 职场思维对照卡
          const g = ctx.createLinearGradient(splitX, H * 0.48, splitX, H);
          g.addColorStop(0, 'rgba(11,14,21,0)');
          g.addColorStop(1, 'rgba(11,14,21,0.82)');
          ctx.fillStyle = g;
          ctx.fillRect(splitX + divW, H * 0.48, ew, H * 0.52);

          // 香槟金分割线
          ctx.fillStyle = EDIT.gold;
          ctx.fillRect(splitX, 0, divW, H);

          // 双屏微标签 + 对比要点卡片
          const cardA = eOutCubic(inv(0.35, 0.85, lt));
          ctx.save();
          ctx.globalAlpha = cardA;
          const cx = splitX + divW + 28 * sc;
          const cw = ew - 56 * sc;
          // 左/右屏身份小标
          ctx.font = `700 ${Math.round(14 * sc)}px "JetBrains Mono", "Noto Sans SC", sans-serif`;
          ctx.fillStyle = 'rgba(13,16,23,0.72)';
          rr(ctx, 42 * sc, H - 178 * sc, 134 * sc, 28 * sc, 6 * sc); ctx.fill();
          ctx.fillStyle = EDIT.ivory; ctx.textBaseline = 'middle';
          ctx.fillText('人物屏 · MS 中景', 52 * sc, H - 163.5 * sc);

          ctx.fillStyle = 'rgba(13,16,23,0.72)';
          rr(ctx, cx, 102 * sc, 152 * sc, 28 * sc, 6 * sc); ctx.fill();
          ctx.fillStyle = EDIT.gold;
          ctx.fillText('场景屏 · 交付推演', cx + 10 * sc, 116.5 * sc);

          // 思维对比两行卡片
          const cy = H - 355 * sc;
          const drawRow = (ry, tag, desc, hi, rowIn) => {
            if (rowIn <= 0.01) return;
            ctx.save();
            ctx.globalAlpha = cardA * rowIn;
            ctx.translate((1 - rowIn) * 20 * sc, 0);
            ctx.fillStyle = hi ? 'rgba(232,197,132,0.18)' : 'rgba(13,16,23,0.70)';
            rr(ctx, cx, ry, cw, 74 * sc, 10 * sc); ctx.fill();
            ctx.strokeStyle = hi ? EDIT.gold : 'rgba(255,255,255,0.16)';
            ctx.lineWidth = Math.max(1.2, (hi ? 1.8 : 1.0) * sc);
            rr(ctx, cx, ry, cw, 74 * sc, 10 * sc); ctx.stroke();
            ctx.fillStyle = hi ? EDIT.gold : 'rgba(246,244,238,0.62)';
            ctx.font = `700 ${Math.round(15 * sc)}px "Noto Sans SC", sans-serif`;
            ctx.textBaseline = 'top';
            ctx.fillText(tag, cx + 18 * sc, ry + 12 * sc);
            ctx.fillStyle = hi ? '#FFFFFF' : 'rgba(246,244,238,0.82)';
            ctx.font = `700 ${Math.round(23 * sc)}px "Noto Serif SC", serif`;
            ctx.fillText(desc, cx + 18 * sc, ry + 38 * sc);
            ctx.restore();
          };
          drawRow(cy, '低阶执行者', '等待指令 · 拼时长', false, eOutCubic(inv(0.25, 0.70, lt)));
          drawRow(cy + 88 * sc, '高阶专业者', '先定义交付标准', true, eOutCubic(inv(1.65, 2.15, lt)));
          ctx.restore();
        }
      } else {
        // 9:16 竖屏：上 54% 人物屏（fx=0.62）+ 下 46% 场景屏 + 思维对比卡
        const splitY = lerp(H, H * 0.54, splitIn);
        clipCover(ctx, vP, 0, 0, W, splitY, { fx: 0.62, fy: 0.30, zoom: 1.06 + p * 0.03 });
        if (splitY < H - 2) {
          const eh = H - splitY - divW;
          clipCover(ctx, vE, 0, splitY + divW, W, eh, { fx: 0.50, fy: 0.50, zoom: 1.03 + p * 0.04 });
          ctx.fillStyle = 'rgba(11, 14, 21, 0.44)';
          ctx.fillRect(0, splitY + divW, W, eh);
          ctx.fillStyle = EDIT.gold;
          ctx.fillRect(0, splitY, W, divW);

          // 竖屏场景区简洁双卡片
          const cardA = eOutCubic(inv(0.35, 0.85, lt));
          ctx.save();
          ctx.globalAlpha = cardA;
          const cw = (W - 92 * sc) / 2;
          const cy = splitY + divW + 76 * sc;
          const drawVCard = (vx, tag, desc, hi, rowIn) => {
            ctx.save();
            ctx.globalAlpha = cardA * rowIn;
            ctx.fillStyle = hi ? 'rgba(232,197,132,0.22)' : 'rgba(13,16,23,0.74)';
            rr(ctx, vx, cy, cw, 118 * sc, 12 * sc); ctx.fill();
            ctx.strokeStyle = hi ? EDIT.gold : 'rgba(255,255,255,0.18)';
            ctx.lineWidth = Math.max(1.4, 1.8 * sc);
            rr(ctx, vx, cy, cw, 118 * sc, 12 * sc); ctx.stroke();
            ctx.fillStyle = hi ? EDIT.gold : 'rgba(246,244,238,0.68)';
            ctx.font = `700 ${Math.round(18 * sc)}px "Noto Sans SC", sans-serif`;
            ctx.textBaseline = 'top';
            ctx.fillText(tag, vx + 22 * sc, cy + 20 * sc);
            ctx.fillStyle = '#FFFFFF';
            ctx.font = `700 ${Math.round(28 * sc)}px "Noto Serif SC", serif`;
            ctx.fillText(desc, vx + 22 * sc, cy + 56 * sc);
            ctx.restore();
          };
          drawVCard(36 * sc, '低阶执行者', '被动等指令', false, eOutCubic(inv(0.25, 0.70, lt)));
          drawVCard(56 * sc + cw, '高阶专业者', '先定交付标准', true, eOutCubic(inv(1.65, 2.15, lt)));
          ctx.restore();
        }
      }
    } else if (act.idx === 2) {
      // Act 3 (10.00-13.40s): 纯场景屏全幅（都市暮色延时 + MS 音画同步延展 + 三要素动态浮现）
      const vCity = await videoAt(s.eCity, lt * 1.15, { mode: 'clamp' });
      clipCover(ctx, vCity, 0, 0, W, H, { fx: 0.50, fy: 0.50, zoom: 1.02 + p * 0.06 });
      ctx.fillStyle = 'rgba(10, 13, 20, 0.42)';
      ctx.fillRect(0, 0, W, H);

      // 杂志感居中三要素交付框架（严格随「目标、边界和验收点，开工前就对齐」依次亮起！）
      const items = [
        { no: '01', name: '明确目标', sub: 'OBJECTIVE', at: 0.05 },
        { no: '02', name: '划清边界', sub: 'BOUNDARY',  at: 0.58 },
        { no: '03', name: '量化验收', sub: 'CRITERIA',  at: 1.12 },
      ];
      ctx.save();
      const headA = eOutCubic(inv(0.0, 0.35, lt));
      ctx.globalAlpha = headA;
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = EDIT.gold;
      ctx.font = `700 ${Math.round(18 * sc)}px "JetBrains Mono", "Noto Sans SC", sans-serif`;
      ctx.fillText('DELIVERY STANDARD · 交付标准三要素', W / 2, (LAND ? H * 0.28 : H * 0.24));

      if (LAND) {
        const cw = 320 * sc, ch = 190 * sc, gap = 36 * sc;
        const x0 = (W - (cw * 3 + gap * 2)) / 2;
        const y0 = H * 0.36;
        items.forEach((it, idx) => {
          const k = eOutBack(inv(it.at, it.at + 0.42, lt), 1.15);
          if (k <= 0.01) return;
          const x = x0 + idx * (cw + gap);
          ctx.save();
          ctx.globalAlpha = clamp(k, 0, 1);
          ctx.translate(x, y0 + (1 - clamp(k, 0, 1)) * 28 * sc);
          ctx.fillStyle = 'rgba(13, 16, 24, 0.78)';
          rr(ctx, 0, 0, cw, ch, 14 * sc); ctx.fill();
          ctx.strokeStyle = 'rgba(232,197,132,0.58)';
          ctx.lineWidth = 1.8 * sc;
          rr(ctx, 0, 0, cw, ch, 14 * sc); ctx.stroke();
          ctx.textAlign = 'left'; ctx.textBaseline = 'top';
          ctx.fillStyle = EDIT.gold;
          ctx.font = `800 ${Math.round(28 * sc)}px "JetBrains Mono", sans-serif`;
          ctx.fillText(it.no, 26 * sc, 24 * sc);
          ctx.fillStyle = EDIT.ivory;
          ctx.font = `700 ${Math.round(38 * sc)}px "Noto Serif SC", serif`;
          ctx.fillText(it.name, 26 * sc, 72 * sc);
          ctx.fillStyle = 'rgba(246,244,238,0.56)';
          ctx.font = `600 ${Math.round(15 * sc)}px "JetBrains Mono", sans-serif`;
          ctx.fillText(it.sub, 26 * sc, 136 * sc);
          ctx.restore();
        });
      } else {
        const cw = W - 120 * sc, ch = 154 * sc, gap = 26 * sc;
        const x0 = 60 * sc, y0 = H * 0.30;
        items.forEach((it, idx) => {
          const k = eOutBack(inv(it.at, it.at + 0.42, lt), 1.15);
          if (k <= 0.01) return;
          const y = y0 + idx * (ch + gap);
          ctx.save();
          ctx.globalAlpha = clamp(k, 0, 1);
          ctx.translate(x0 + (1 - clamp(k, 0, 1)) * -32 * sc, y);
          ctx.fillStyle = 'rgba(13, 16, 24, 0.78)';
          rr(ctx, 0, 0, cw, ch, 16 * sc); ctx.fill();
          ctx.strokeStyle = 'rgba(232,197,132,0.58)';
          ctx.lineWidth = 2 * sc;
          rr(ctx, 0, 0, cw, ch, 16 * sc); ctx.stroke();
          ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
          ctx.fillStyle = EDIT.gold;
          ctx.font = `800 ${Math.round(38 * sc)}px "JetBrains Mono", sans-serif`;
          ctx.fillText(it.no, 36 * sc, ch / 2);
          ctx.fillStyle = EDIT.ivory;
          ctx.font = `700 ${Math.round(44 * sc)}px "Noto Serif SC", serif`;
          ctx.fillText(it.name, 126 * sc, ch * 0.42);
          ctx.fillStyle = 'rgba(246,244,238,0.58)';
          ctx.font = `600 ${Math.round(18 * sc)}px "JetBrains Mono", sans-serif`;
          ctx.fillText(it.sub, 126 * sc, ch * 0.74);
          ctx.restore();
        });
      }

      // 1.92s（「开工前就对齐」）底部收束金标
      const alignP = eOutCubic(inv(1.88, 2.35, lt));
      if (alignP > 0.01) {
        ctx.globalAlpha = alignP;
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = EDIT.gold;
        ctx.font = `700 ${Math.round((LAND ? 26 : 30) * sc)}px "Noto Sans SC", sans-serif`;
        ctx.fillText('—  开工前一次对齐，减少 80% 返工  —', W / 2, LAND ? H * 0.68 : H * 0.66);
      }
      ctx.restore();
    } else {
      // Act 4 (13.40-20.00s): CU 近景特写单屏 · 夕阳金色高空落地窗直视压轴
      const vCU = await videoAt(s.pCU, 0.15 + lt, { mode: 'clamp' });
      clipCover(ctx, vCU, 0, 0, W, H, { fx: 0.505, fy: LAND ? 0.42 : 0.36, zoom: 1.0 + p * 0.05 });

      // 18.25-20.00s 金句收官优雅压轴标
      if (t >= 18.20) {
        const endA = eOutCubic(inv(18.20, 18.90, t));
        ctx.save();
        ctx.globalAlpha = endA;
        const cx = W / 2;
        const cy = LAND ? H * 0.79 : H * 0.77;
        const ruleW = (LAND ? 240 : 220) * sc * endA;
        ctx.strokeStyle = EDIT.gold;
        ctx.lineWidth = 2 * sc;
        ctx.beginPath(); ctx.moveTo(cx - ruleW / 2, cy - 36 * sc); ctx.lineTo(cx + ruleW / 2, cy - 36 * sc); ctx.stroke();
        ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillStyle = EDIT.ivory;
        ctx.font = `700 ${Math.round((LAND ? 44 : 46) * sc)}px "Noto Serif SC", serif`;
        ctx.fillText('定义交付 · 掌握主动权', cx, cy + 4 * sc);
        ctx.fillStyle = EDIT.gold;
        ctx.font = `600 ${Math.round(16 * sc)}px "JetBrains Mono", sans-serif`;
        ctx.fillText(EDIT.series, cx, cy + 46 * sc);
        ctx.restore();
      }
    }

    // 柔和上下渐变（仅托底 HUD 与字幕）
    const topG = ctx.createLinearGradient(0, 0, 0, 150 * sc);
    topG.addColorStop(0, 'rgba(9, 11, 16, 0.55)');
    topG.addColorStop(1, 'rgba(9, 11, 16, 0)');
    ctx.fillStyle = topG;
    ctx.fillRect(0, 0, W, 150 * sc);

    const botG = ctx.createLinearGradient(0, H - 280 * sc, 0, H);
    botG.addColorStop(0, 'rgba(9, 11, 16, 0)');
    botG.addColorStop(1, 'rgba(9, 11, 16, 0.65)');
    ctx.fillStyle = botG;
    ctx.fillRect(0, H - 280 * sc, W, 280 * sc);

    // 顶部景别 & 单双屏状态条
    drawShotBar(ctx, act, sc);

    // 底部纪录片精排字幕
    const activeSub = SUBS.find(c => t >= c.t0 && t <= c.t1) || null;
    drawEditorialSub(ctx, activeSub, t, sc);

    // 底部细金进度条
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(0, H - 4 * sc, W, 4 * sc);
    ctx.fillStyle = EDIT.gold;
    ctx.fillRect(0, H - 4 * sc, W * clamp(t / 20.0, 0, 1), 4 * sc);
  },
});
