// G-033 双人写实剧情短剧：《雨夜灰度》——三段 5 秒音画同生视频（0-5s / 5-10s / 10-15s）1:1 严格播放，直接使用视频生成原声对白实现完全口型同步
// 素材：生图（角色定妆锚点 + 清晨双人首帧）；生视频（三段 5 秒音画同生视频）；原声（直接抽自三段生成视频）；配乐 CC0
scene({
  id: 'G-033',
  name: '双人写实剧情短剧',
  dur: 15,
  still: 12.2,
  dom: true,
  fonts: ['Noto Sans SC', 'Noto Serif SC', 'JetBrains Mono'],

  async init() {
    const sc = SHORT / 1080;
    const [vidA, vidB, vidS2] = await Promise.all([
      loadVideo('scene1_a.mp4'),
      loadVideo('scene1_b.mp4'),
      loadVideo('scene2_both.mp4'),
    ]);

    // 三段 5 秒原声对白字幕（按实测音频语音起止点精确对齐）
    const cues = [
      { t0: 0.45, t1: 4.8, who: '林浅', title: '技术负责人', color: '#38bdf8', text: '两点半了，核心集群还在丢包，明早演示怎么办？' },
      { t0: 5.45, t1: 9.8, who: '苏岚', title: '项目总监', color: '#f59e0b', text: '别慌，先切回灰度快照，我带运维稳住流量。' },
      { t0: 10.35, t1: 12.55, who: '林浅', title: '技术负责人', color: '#38bdf8', text: '天亮了，压测全线飘绿。' },
      { t0: 12.55, t1: 15.0, who: '苏岚', title: '项目总监', color: '#f59e0b', text: '但日志里，还有一条异常请求。' },
    ];

    function drawCover(ctx, src, cw, ch, zoom, dx, dy, fx = 0.5, fy = 0.5) {
      const sw = src.videoWidth || src.naturalWidth || src.width || 960;
      const sh = src.videoHeight || src.naturalHeight || src.height || 540;
      const scale = Math.max(cw / sw, ch / sh) * zoom;
      const dw = sw * scale, dh = sh * scale;
      ctx.drawImage(src, (cw - dw) * fx + dx, (ch - dh) * fy + dy, dw, dh);
    }

    STAGE.innerHTML = '';
    STAGE.style.background = '#05070c';
    STAGE.style.fontFamily = '"Noto Sans SC", sans-serif';
    STAGE.style.color = '#f8fafc';
    STAGE.style.overflow = 'hidden';

    // 电影主画幅窗口：横屏 2.39:1 宽银幕遮幅；竖屏大画框 + 下方字幕区
    const barH = LAND ? Math.round(H * 0.125) : 0;
    const frameTop = LAND ? barH : Math.round(176 * sc);
    const frameBot = LAND ? barH : Math.round(320 * sc);
    const frameBox = el('div', {
      style: {
        position: 'absolute',
        left: LAND ? '0' : `${28 * sc}px`,
        right: LAND ? '0' : `${28 * sc}px`,
        top: `${frameTop}px`,
        bottom: `${frameBot}px`,
        borderRadius: LAND ? '0' : `${22 * sc}px`,
        overflow: 'hidden',
        background: '#090d16',
        boxShadow: LAND ? 'none' : `0 ${28 * sc}px ${80 * sc}px rgba(0,0,0,0.75)`,
        border: LAND ? 'none' : '1.5px solid rgba(148,163,184,0.22)',
      },
    });

    const cw = LAND ? 1920 : 1024, ch = LAND ? 810 : 1424;
    const vcan = el('canvas', {
      width: String(cw), height: String(ch),
      style: { width: '100%', height: '100%', display: 'block' },
    }, frameBox);
    const vctx = vcan.getContext('2d');

    // 电影暗角与清晨暖光叠层
    el('div', {
      style: {
        position: 'absolute', inset: '0', pointerEvents: 'none',
        background: 'radial-gradient(ellipse at 50% 45%, transparent 54%, rgba(2,6,14,0.62) 100%)',
      },
    }, frameBox);
    const sunFlare = el('div', {
      style: {
        position: 'absolute', inset: '0', pointerEvents: 'none', opacity: '0',
        background: 'radial-gradient(circle at 76% 18%, rgba(255,208,122,0.3) 0%, rgba(255,176,80,0.1) 34%, transparent 66%)',
      },
    }, frameBox);

    // 场次一窗外细雨微光 SVG（0-10s）
    const rainSvg = el('svg:svg', {
      viewBox: '0 0 1280 720', preserveAspectRatio: 'none',
      style: { position: 'absolute', inset: '0', width: '100%', height: '100%', pointerEvents: 'none', opacity: '0.24' },
    }, frameBox);
    const drops = Array.from({ length: 24 }, (_, i) => {
      const x = ((i * 197 + 43) % 1240) + 20;
      const y0 = (i * 113) % 720;
      const len = 34 + (i % 4) * 16;
      const ln = el('svg:line', {
        x1: String(x), y1: String(y0), x2: String(x - 10), y2: String(y0 + len),
        stroke: 'rgba(186,230,253,0.68)', 'stroke-width': i % 3 === 0 ? '1.6' : '1.0', 'stroke-linecap': 'round',
      }, rainSvg);
      return { ln, x, y0, len, sp: 430 + (i % 5) * 90 };
    });

    // 悬念审计告警浮窗（12.4s 柔和弹出）
    const anomalyCard = el('div', {
      style: {
        position: 'absolute',
        left: `${(LAND ? 40 : 28) * sc}px`,
        ...(LAND ? { top: `${36 * sc}px` } : { bottom: `${32 * sc}px` }),      // 竖屏放左下，不压头发和脸
        padding: `${16 * sc}px ${24 * sc}px`,
        borderRadius: `${12 * sc}px`,
        background: 'rgba(15, 23, 42, 0.84)',
        backdropFilter: 'blur(12px)',
        border: '1px solid rgba(244, 63, 94, 0.55)',
        boxShadow: `0 ${14 * sc}px ${36 * sc}px rgba(244,63,94,0.22)`,
        opacity: '0',
        transform: 'translateY(-10px)',
      },
    }, frameBox);
    el('div', {
      style: {
        display: 'flex', alignItems: 'center', gap: `${8 * sc}px`,
        fontFamily: '"JetBrains Mono", monospace', fontSize: `${(LAND ? 24 : 30) * sc}px`, fontWeight: '800', color: '#fb7185',
      },
    }, anomalyCard, '● 审计日志 02:41:09');
    el('div', {
      style: { fontSize: `${(LAND ? 30 : 40) * sc}px`, fontWeight: '700', color: '#f1f5f9', marginTop: `${4 * sc}px` },
    }, anomalyCard, '异常请求 1 条，来源不明');

    // 顶部影院信息栏
    const topBar = el('div', {
      style: {
        position: 'absolute',
        left: `${(LAND ? 46 : 30) * sc}px`,
        right: `${(LAND ? 46 : 30) * sc}px`,
        top: `${(LAND ? 0 : 40) * sc}px`,
        height: LAND ? `${barH}px` : `${110 * sc}px`,
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        gap: `${10 * sc}px`,
        zIndex: '20',
      },
    });
    el('div', { style: { fontFamily: '"Noto Serif SC", serif', fontSize: `${(LAND ? 34 : 52) * sc}px`, fontWeight: '900', color: '#f8fafc', letterSpacing: '0.06em' } }, topBar, '《雨夜灰度》');
    const sceneMeta = el('div', { style: { fontSize: `${(LAND ? 28 : 36) * sc}px`, fontWeight: '700', color: '#7dd3fc', letterSpacing: '0.03em' } }, topBar, '');

    // 底部电影字幕区
    const subWrap = el('div', {
      style: {
        position: 'absolute',
        left: `${(LAND ? 72 : 34) * sc}px`,
        right: `${(LAND ? 72 : 34) * sc}px`,
        bottom: `${(LAND ? 6 : 50) * sc}px`,
        height: LAND ? `${barH - 8 * sc}px` : `${250 * sc}px`,
        display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center',
        gap: `${(LAND ? 2 : 10) * sc}px`, zIndex: '20',
      },
    });
    const spkLine = el('div', {
      style: {
        fontSize: `${(LAND ? 26 : 34) * sc}px`, fontWeight: '700', letterSpacing: '0.08em', color: '#7dd3fc',
      },
    }, subWrap, '林浅 · 技术负责人');
    const capText = el('div', {
      style: {
        fontFamily: '"Noto Serif SC", "Noto Sans SC", serif',
        fontSize: `${(LAND ? 46 : 56) * sc}px`,
        fontWeight: '700', lineHeight: '1.35', textAlign: 'center', whiteSpace: 'pre-line',
        color: '#f8fafc', textShadow: '0 2px 14px rgba(0,0,0,0.85)',
        maxWidth: '94%',
      },
    }, subWrap, '');

    const progTrack = el('div', {
      style: { position: 'absolute', left: '0', right: '0', bottom: '0', height: `${4 * sc}px`, background: 'rgba(255,255,255,0.08)', zIndex: '25' },
    });
    const progFill = el('div', {
      style: { width: '0%', height: '100%', background: 'linear-gradient(90deg, #38bdf8, #f59e0b)' },
    }, progTrack);

    this.ctx = {
      vidA, vidB, vidS2, vctx, cw, ch, drawCover, drops, rainSvg, sunFlare,
      anomalyCard, sceneMeta, spkLine, capText, progFill, cues,
    };
  },

  async draw(ctx, t) {
    const s = this.ctx;
    s.progFill.style.width = `${clamp(t / 15, 0, 1) * 100}%`;
    s.vctx.clearRect(0, 0, s.cw, s.ch);

    // 严格 1:1 实时切镜（0-5s / 5-10s / 10-15s），与三段视频原声音轨毫秒对齐，确保口型完全一致
    if (t < 5.0) {
      const p = clamp(t / 5.0, 0, 1);
      const f = await videoAt(s.vidA, t, { mode: 'clamp' });
      s.drawCover(s.vctx, f, s.cw, s.ch, 1.02 + p * 0.04, -p * 8, 0, LAND ? 0.5 : 0.44, 0.18);
      s.rainSvg.style.opacity = '0.24';
      s.sunFlare.style.opacity = '0';
      s.sceneMeta.textContent = '02:30 · 玻璃会议室';
      s.sceneMeta.style.color = '#7dd3fc';
    } else if (t < 10.0) {
      const lt = t - 5.0;
      const p = clamp(lt / 5.0, 0, 1);
      const f = await videoAt(s.vidB, lt, { mode: 'clamp' });
      s.drawCover(s.vctx, f, s.cw, s.ch, 1.02 + p * 0.04, p * 8 * (LAND ? 1 : -1), 0, LAND ? 0.5 : 0.6, 0.14);
      s.rainSvg.style.opacity = '0.24';
      s.sunFlare.style.opacity = '0';
      s.sceneMeta.textContent = '02:30 · 玻璃会议室';
      s.sceneMeta.style.color = '#7dd3fc';
    } else {
      const lt = t - 10.0;
      const p = clamp(lt / 5.0, 0, 1);
      const f = await videoAt(s.vidS2, lt, { mode: 'clamp' });
      s.drawCover(s.vctx, f, s.cw, s.ch, 1.015 + p * 0.045, 0, -p * 4, LAND ? 0.5 : 0.54, 0.12);
      s.rainSvg.style.opacity = '0';
      s.sunFlare.style.opacity = String(0.65 + 0.25 * Math.sin(t * 1.4));
      s.sceneMeta.textContent = '06:10 · 清晨落地窗';
      s.sceneMeta.style.color = '#fcd34d';
    }

    if (t < 10.0) {
      for (const d of s.drops) {
        const y = (d.y0 + t * d.sp) % 760 - 40;
        d.ln.setAttribute('y1', y.toFixed(1));
        d.ln.setAttribute('y2', (y + d.len).toFixed(1));
      }
    }

    const ap = eInOutCubic(clamp((t - 12.55) / 0.45, 0, 1));
    s.anomalyCard.style.opacity = String(ap);
    s.anomalyCard.style.transform = `translateY(${(1 - ap) * -12}px)`;

    const active = s.cues.find(c => t >= c.t0 && t < c.t1) || (t < 5 ? s.cues[0] : t < 10 ? s.cues[1] : t < 12.55 ? s.cues[2] : s.cues[3]);
    s.spkLine.textContent = `${active.who} · ${active.title}`;
    s.spkLine.style.color = active.color;
    s.capText.textContent = LAND ? active.text : active.text.replace(/，(?=[^，]{7,}$)/, '，\n');      // 竖屏按意思断行
    s.spkLine.style.opacity = s.capText.style.opacity = (t >= active.t0 - 0.15 && t <= active.t1 + 0.15) ? '1' : '0';
  },
});
