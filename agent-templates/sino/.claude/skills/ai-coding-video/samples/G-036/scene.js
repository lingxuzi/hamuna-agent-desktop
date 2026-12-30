// G-036 虚构品牌定位与场景宣传片（6 镜商业大片节奏版）：
// 镜1 (0-2.4s) 航拍风光基地 + 居中瑞士大字主张 → 镜2 (2.4-5.0s) 航拍叠实时微电网 SVG 功率遥测 HUD → 镜3 (5.0-7.6s) 研发实验室全景 + 3 条技术引线标牌 → 镜4 (7.6-10.0s) 实验室电芯模组 1.4× 特写切镜 + 专利矩阵条 → 镜5 (10.0-12.5s) 零碳海岸充电枢纽夜景 + 三项指标卡 → 镜6 (12.5-15.0s) 青澜储能完整品牌落版
scene({
  id: 'G-036',
  name: '虚构品牌定位与场景宣传片',
  dur: 15,
  still: 10.8,
  dom: true,
  fonts: ['Noto Sans SC', 'Noto Serif SC', 'JetBrains Mono'],

  async init() {
    const sc = SHORT / 1080;
    const A = await loadAssets();
    const [vidGrid, imgLab, imgCity] = await Promise.all([
      loadVideo('brand_grid.mp4'),
      loadImage('brand_lab.jpg'),
      loadImage('brand_city.jpg'),
    ]);
    const vo = A.items.find(it => it.kind === '语音合成') || {};
    const voAt = Number(vo.at || 0.4);
    const voLines = (vo.lines || []).map(l => ({ t0: voAt + l.t0, t1: voAt + l.t1, text: l.text }));

    function drawCover(ctx, src, cw, ch, zoom, dx, dy) {
      const sw = src.videoWidth || src.naturalWidth || 1280;
      const sh = src.videoHeight || src.naturalHeight || 720;
      const scale = Math.max(cw / sw, ch / sh) * zoom;
      const dw = sw * scale, dh = sh * scale;
      ctx.drawImage(src, (cw - dw) / 2 + dx, (ch - dh) / 2 + dy, dw, dh);
    }

    STAGE.innerHTML = '';
    STAGE.style.background = '#050911';
    STAGE.style.fontFamily = '"Noto Sans SC", sans-serif';
    STAGE.style.color = '#f8fafc';
    STAGE.style.overflow = 'hidden';

    const cw = LAND ? 1280 : 720, ch = LAND ? 720 : 1280;
    const can = el('canvas', { width: String(cw), height: String(ch), style: { position: 'absolute', inset: '0', width: '100%', height: '100%', display: 'block' } });
    const ctx = can.getContext('2d');

    el('div', {
      style: {
        position: 'absolute', inset: '0', pointerEvents: 'none',
        background: 'linear-gradient(180deg, rgba(4,9,18,0.68) 0%, rgba(4,9,18,0.16) 44%, rgba(4,9,18,0.86) 100%)',
      },
    });

    const padX = (LAND ? 60 : 38) * sc;
    // 顶部品牌条
    const topBar = el('div', {
      style: {
        position: 'absolute', left: `${padX}px`, right: `${padX}px`, top: `${(LAND ? 30 : 48) * sc}px`,
        display: 'flex', justifyContent: 'flex-start', alignItems: 'center', zIndex: '30',
      },
    });
    const logo = el('div', { style: { display: 'flex', alignItems: 'center', gap: `${10 * sc}px` } }, topBar);
    el('div', { style: { width: `${14 * sc}px`, height: `${14 * sc}px`, borderRadius: '3px', background: 'linear-gradient(135deg, #10b981, #38bdf8)', transform: 'rotate(45deg)' } }, logo);
    el('div', { style: { fontFamily: '"JetBrains Mono", monospace', fontSize: `${15 * sc}px`, fontWeight: '900', letterSpacing: '0.16em' } }, logo, 'QINGLAN ENERGY');

    // 镜 1 (0-2.4s)：居中开场主张大字
    const hookCenter = el('div', {
      style: {
        position: 'absolute', inset: '0', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', textAlign: 'center', padding: `0 ${padX}px`, zIndex: '18',
      },
    });
    el('div', { style: { fontFamily: '"JetBrains Mono", monospace', fontSize: `${15 * sc}px`, fontWeight: '800', color: '#6ee7b7', letterSpacing: '0.24em' } }, hookCenter, 'CLEAN ENERGY STORAGE · 2026');
    el('div', { style: { fontFamily: '"Noto Serif SC", serif', fontSize: `${(LAND ? 62 : 48) * sc}px`, fontWeight: '900', marginTop: `${12 * sc}px`, textShadow: '0 8px 34px rgba(0,0,0,0.75)' } }, hookCenter, '让每一度清洁电力，稳稳落地');

    // 镜 2 (2.4-5.0s)：航拍叠实时微电网 SVG 能量流 HUD
    const gridHud = el('div', {
      style: {
        position: 'absolute', right: `${padX}px`, top: `${(LAND ? 110 : 140) * sc}px`,
        width: `${(LAND ? 360 : 320) * sc}px`, padding: `${16 * sc}px ${18 * sc}px`, borderRadius: `${16 * sc}px`,
        background: 'rgba(6, 15, 28, 0.8)', backdropFilter: 'blur(12px)', border: '1.5px solid rgba(52,211,153,0.45)',
        opacity: '0', zIndex: '20',
      },
    });
    el('div', { style: { fontFamily: '"JetBrains Mono", monospace', fontSize: `${12 * sc}px`, fontWeight: '800', color: '#34d399' } }, gridHud, 'LIVE MICROGRID TELEMETRY');
    const gRows = el('div', { style: { display: 'flex', flexDirection: 'column', gap: `${8 * sc}px`, marginTop: `${10 * sc}px`, fontFamily: '"JetBrains Mono", monospace', fontSize: `${14 * sc}px` } }, gridHud);
    [['SOLAR INPUT', '420 MW', '#fbbf24'], ['WIND TURBINE', '280 MW', '#38bdf8'], ['GRID DISPATCH', '11.4 ms', '#34d399']].forEach(([k, v, c]) => {
      const r = el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } }, gRows);
      el('span', { style: { color: '#cbd5e1' } }, r, k);
      el('span', { style: { color: c, fontWeight: '900' } }, r, v);
    });

    // 镜 3 (5.0-7.6s)：研发实验室 3 枚建筑引线标牌
    const labPins = el('div', {
      style: {
        position: 'absolute', left: `${padX}px`, right: `${padX}px`, top: `${(LAND ? 120 : 160) * sc}px`,
        display: 'grid', gridTemplateColumns: LAND ? 'repeat(3, 1fr)' : '1fr', gap: `${12 * sc}px`,
        opacity: '0', zIndex: '20',
      },
    });
    [
      ['01 固态电解质', '本征安全 · 零热失控蔓延'],
      ['02 12,000 次循环', '20 年电站级长寿命'],
      ['03 模块化热管理', '-30°C ~ 55°C 全温域稳定运行'],
    ].forEach(([t, d]) => {
      const b = el('div', {
        style: { padding: `${12 * sc}px ${16 * sc}px`, borderRadius: `${12 * sc}px`, background: 'rgba(8,16,30,0.82)', backdropFilter: 'blur(10px)', borderLeft: '4px solid #38bdf8' },
      }, labPins);
      el('div', { style: { fontSize: `${17 * sc}px`, fontWeight: '900', color: '#7dd3fc' } }, b, t);
      el('div', { style: { fontSize: `${13 * sc}px`, color: '#e2e8f0', marginTop: `${3 * sc}px` } }, b, d);
    });

    // 镜 4-5 下方场景叙事条 + 指标卡
    const heroBox = el('div', {
      style: { position: 'absolute', left: `${padX}px`, right: `${padX}px`, bottom: `${(LAND ? 116 : 200) * sc}px`, zIndex: '20', opacity: '0' },
    });
    const chapTag = el('div', { style: { fontFamily: '"JetBrains Mono", monospace', fontSize: `${13 * sc}px`, fontWeight: '900', color: '#34d399', letterSpacing: '0.12em' } }, heroBox, '');
    const heroTitle = el('div', { style: { fontFamily: '"Noto Serif SC", serif', fontSize: `${(LAND ? 46 : 36) * sc}px`, fontWeight: '900', marginTop: `${6 * sc}px`, textShadow: '0 6px 26px rgba(0,0,0,0.75)' } }, heroBox, '');
    const proofBar = el('div', {
      style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: `${12 * sc}px`, marginTop: `${14 * sc}px`, maxWidth: LAND ? '680px' : '100%', opacity: '0' },
    }, heroBox);
    [['< 12 ms', '微电网毫秒调度'], ['94.6%', '系统往返效率'], ['24/7', '零碳枢纽全时守护']].forEach(([v, k]) => {
      const c = el('div', { style: { padding: `${10 * sc}px ${14 * sc}px`, borderRadius: `${12 * sc}px`, background: 'rgba(8,14,26,0.84)', border: '1px solid rgba(52,211,153,0.45)' } }, proofBar);
      el('div', { style: { fontFamily: '"JetBrains Mono", monospace', fontSize: `${(LAND ? 24 : 20) * sc}px`, fontWeight: '900', color: '#34d399' } }, c, v);
      el('div', { style: { fontSize: `${12 * sc}px`, color: '#cbd5e1', marginTop: `${2 * sc}px` } }, c, k);
    });

    // 镜 6 (12.5-15.0s)：品牌落版大幕
    const endCard = el('div', {
      style: {
        position: 'absolute', inset: '0', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', textAlign: 'center',
        background: 'rgba(5, 10, 20, 0.78)', backdropFilter: 'blur(14px)',
        opacity: '0', zIndex: '25', padding: `0 ${padX}px`,
      },
    });
    const emblem = el('div', {
      style: { width: `${56 * sc}px`, height: `${56 * sc}px`, borderRadius: `${14 * sc}px`, background: 'linear-gradient(135deg, #10b981, #38bdf8)', transform: 'rotate(45deg)', boxShadow: '0 0 46px rgba(16,185,129,0.55)', marginBottom: `${24 * sc}px` },
    }, endCard);
    el('div', { style: { fontFamily: '"Noto Serif SC", serif', fontSize: `${(LAND ? 60 : 50) * sc}px`, fontWeight: '900', letterSpacing: '0.16em' } }, endCard, '青澜储能');
    el('div', { style: { fontFamily: '"JetBrains Mono", monospace', fontSize: `${17 * sc}px`, color: '#34d399', letterSpacing: '0.26em', marginTop: `${10 * sc}px` } }, endCard, 'QINGLAN ENERGY · CLEAN GRID');
    el('div', { style: { fontSize: `${15 * sc}px`, color: '#cbd5e1', marginTop: `${16 * sc}px` } }, endCard, '固态电芯研发 · 城市零碳充电枢纽');

    // 底部字幕
    const capBar = el('div', {
      style: {
        position: 'absolute', left: `${padX}px`, right: `${padX}px`, bottom: `${(LAND ? 26 : 62) * sc}px`,
        fontSize: `${(LAND ? 25 : 26) * sc}px`, fontWeight: '800', textAlign: 'center',
        color: '#f8fafc', textShadow: '0 2px 14px rgba(0,0,0,0.92)', zIndex: '32',
      },
    });

    this.ctx = { vidGrid, imgLab, imgCity, ctx, cw, ch, drawCover, hookCenter, gridHud, labPins, heroBox, chapTag, heroTitle, proofBar, endCard, emblem, capBar, voLines };
  },

  async draw(ctx, t) {
    const s = this.ctx;
    s.ctx.clearRect(0, 0, s.cw, s.ch);

    if (t < 5.0) {
      const f = await videoAt(s.vidGrid, t, { mode: 'clamp' });
      s.drawCover(s.ctx, f, s.cw, s.ch, 1.02 + (t / 5.0) * 0.06, 0, 0);
      const p2 = eInOutCubic(clamp((t - 2.2) / 0.45, 0, 1));
      s.hookCenter.style.opacity = String(1 - p2);
      s.hookCenter.style.transform = `scale(${(1.0 + t * 0.02).toFixed(3)})`;
      s.gridHud.style.opacity = String(p2);
      s.gridHud.style.transform = `translateX(${((1 - p2) * 30).toFixed(1)}px)`;
      s.labPins.style.opacity = '0';
      s.heroBox.style.opacity = String(p2);
      s.chapTag.textContent = '02 · MICROGRID DISPATCH · 风光储一体化底座';
      s.heroTitle.textContent = '毫秒级并网响应，平滑每一波风光出力';
      s.proofBar.style.opacity = '0';
    } else if (t < 7.6) {
      const p = clamp((t - 5.0) / 2.6, 0, 1);
      s.drawCover(s.ctx, s.imgLab, s.cw, s.ch, 1.02 + p * 0.08, -p * 18, 0);
      s.hookCenter.style.opacity = '0';
      s.gridHud.style.opacity = '0';
      s.labPins.style.opacity = String(eOutCubic(clamp((t - 5.15) / 0.5, 0, 1)));
      s.heroBox.style.opacity = '1';
      s.chapTag.textContent = '03 · SOLID-STATE R&D · 自研电芯实验室';
      s.heroTitle.textContent = '固态储能模组，安全长循环';
      s.proofBar.style.opacity = '0';
    } else if (t < 10.0) {
      // 镜 4：电芯模组 1.38× 微距特写跳切（快节奏商业剪辑感）
      const p = clamp((t - 7.6) / 2.4, 0, 1);
      s.drawCover(s.ctx, s.imgLab, s.cw, s.ch, 1.38 + p * 0.10, 60 - p * 90, -24);
      s.hookCenter.style.opacity = '0';
      s.gridHud.style.opacity = '0';
      s.labPins.style.opacity = '0';
      s.heroBox.style.opacity = '1';
      s.chapTag.textContent = '04 · MODULE PRECISION · 240+ 核心专利矩阵';
      s.heroTitle.textContent = '全生命周期电芯健康可追溯';
      s.proofBar.style.opacity = '0';
    } else {
      const p = clamp((t - 10.0) / 5.0, 0, 1);
      s.drawCover(s.ctx, s.imgCity, s.cw, s.ch, 1.03 + p * 0.09, p * 22, -p * 10);
      s.hookCenter.style.opacity = '0';
      s.gridHud.style.opacity = '0';
      s.labPins.style.opacity = '0';
      s.chapTag.textContent = '05 · ZERO-CARBON HUB · 零碳海岸充电枢纽';
      s.heroTitle.textContent = '点亮绿色城市能源网络';
      s.proofBar.style.opacity = String(eOutCubic(clamp((t - 10.2) / 0.5, 0, 1)));
    }

    const endP = eInOutCubic(clamp((t - 12.4) / 0.6, 0, 1));
    s.endCard.style.opacity = String(endP);
    s.emblem.style.transform = `rotate(${(45 + Math.max(0, t - 12.4) * 28).toFixed(1)}deg)`;
    if (t >= 10.0) s.heroBox.style.opacity = String(1 - endP);

    const cur = s.voLines.find(l => t >= l.t0 - 0.1 && t <= l.t1 + 0.5);
    s.capBar.textContent = (cur && t < 12.2) ? cur.text : '';
  },
});
