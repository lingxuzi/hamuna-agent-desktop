// T-032 多图表数据更新复验：《经济学人 / NYT》纸面编辑部数据简报质感，宽裕主视图与右侧滑入的源 CSV 审计抽屉协同，荧光笔划亮华东 Q3 单格并实时插值驱动四图重算与榜首超车易位
// 素材：数据（模拟区域销量 v1 与修订复验集 v2）；旁白（青水新闻女声）；配乐 CC0
scene({
  id: 'T-032',
  name: '多图表数据更新复验',
  dur: 15,
  still: 10.2,
  dom: true,
  fonts: ['Noto Sans SC', 'Noto Serif SC', 'JetBrains Mono'],

  async init() {
    const sc = SHORT / 1080;
    const A = await loadAssets();
    const [raw1, raw2] = await Promise.all([
      loadText('metrics_v1.csv'),
      loadText('metrics_v2.csv'),
    ]);
    const parse = txt => parseCSV(txt).map(r => ({
      region: r.region,
      qs: [r.q1, r.q2, r.q3, r.q4],
      total: r.q1 + r.q2 + r.q3 + r.q4,
    }));
    const v1 = parse(raw1);
    const v2 = parse(raw2);

    STAGE.innerHTML = '';
    STAGE.style.background = '#f4efe6';
    STAGE.style.fontFamily = '"Noto Sans SC", sans-serif';
    STAGE.style.color = '#141413';
    STAGE.style.overflow = 'hidden';

    // 顶部《经济学人》红线报头与细微纸纹底
    el('div', { style: { position: 'absolute', left: '0', right: '0', top: '0', height: `${7 * sc}px`, background: '#c81e1e', zIndex: '40' } });
    const paperGlow = el('div', {
      style: {
        position: 'absolute', inset: '0', pointerEvents: 'none',
        background: 'radial-gradient(circle at 25% 20%, rgba(13,115,119,0.07) 0%, transparent 55%)',
      },
    });

    const padX = (LAND ? 68 : 42) * sc;
    // 报头区
    const mast = el('div', {
      style: {
        position: 'absolute', left: `${padX}px`, right: `${padX}px`, top: `${(LAND ? 30 : 48) * sc}px`,
        display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end',
        paddingBottom: `${14 * sc}px`, borderBottom: '2px solid #141413', zIndex: '25',
      },
    });
    const mLeft = el('div', {}, mast);
    el('div', { style: { fontFamily: '"JetBrains Mono", monospace', fontSize: `${14 * sc}px`, color: '#c81e1e', fontWeight: '800', letterSpacing: '0.1em' } }, mLeft, 'DATA VERIFICATION · 多图表联动复验');
    el('div', { style: { fontFamily: '"Noto Serif SC", "Noto Sans SC", serif', fontSize: `${(LAND ? 38 : 34) * sc}px`, fontWeight: '900', marginTop: `${4 * sc}px`, letterSpacing: '-0.02em' } }, mLeft, '多图表联动：单格修订与实时重算');

    const verPill = el('div', {
      style: {
        padding: `${8 * sc}px ${18 * sc}px`, borderRadius: `${6 * sc}px`,
        background: '#e7e1d5', border: '1px solid #b5ad9e',
        fontFamily: '"JetBrains Mono", monospace', fontSize: `${16 * sc}px`, fontWeight: '800', color: '#292524',
      },
    }, mast, 'v1 BASELINE');

    // KPI 编辑部三栏带
    const kpiTop = (LAND ? 132 : 162) * sc;
    const kpiStrip = el('div', {
      style: {
        position: 'absolute', left: `${padX}px`, right: `${padX}px`, top: `${kpiTop}px`,
        display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)',
        background: '#ffffff', border: '1px solid #ddd6c7', borderRadius: `${12 * sc}px`,
        boxShadow: `0 ${10 * sc}px ${30 * sc}px rgba(20,20,19,0.06)`, zIndex: '20',
      },
    });
    const mkKpi = (lab, val, borderRight) => {
      const box = el('div', {
        style: {
          padding: `${(LAND ? 16 : 14) * sc}px ${(LAND ? 26 : 16) * sc}px`,
          borderRight: borderRight ? '1px solid #e7e1d5' : 'none',
        },
      }, kpiStrip);
      el('div', { style: { fontSize: `${(LAND ? 16 : 16) * sc}px`, color: '#57534e', fontWeight: '700' } }, box, lab);
      const vEl = el('div', {
        style: { fontFamily: '"JetBrains Mono", monospace', fontSize: `${(LAND ? 40 : 34) * sc}px`, fontWeight: '800', marginTop: `${4 * sc}px`, color: '#141413' },
      }, box, val);
      return vEl;
    };
    const kGrand = mkKpi('年度总销量 (千件)', '4,185', true);
    const kQ3 = mkKpi('Q3 单季合计', '1,100', true);
    const kLead = mkKpi('榜首区域', '华北', false);

    // 主空间舞台（图表区 + 侧滑/下滑源 CSV 审计抽屉，互不遮盖！）
    const mainTop = kpiTop + (LAND ? 116 : 108) * sc;
    const mainBot = (LAND ? 118 : 184) * sc;
    const stageWrap = el('div', {
      style: {
        position: 'absolute', left: `${padX}px`, right: `${padX}px`,
        top: `${mainTop}px`, bottom: `${mainBot}px`,
        overflow: 'hidden',
      },
    });

    // 左侧/上方主图表容器（随抽屉展开优雅缩窄/缩高）
    const chartsPane = el('div', {
      style: {
        position: 'absolute', left: '0', top: '0', width: '100%', height: '100%',
        display: 'grid',
        gridTemplateColumns: LAND ? '1.15fr 0.85fr' : '1fr',
        gridTemplateRows: LAND ? '1fr' : '0.96fr 1.04fr',
        gap: `${18 * sc}px`,
      },
    }, stageWrap);

    const mkCard = (parent, title, sub) => {
      const c = el('div', {
        style: {
          background: '#ffffff', border: '1px solid #ddd6c7', borderRadius: `${14 * sc}px`,
          padding: `${20 * sc}px ${22 * sc}px`, display: 'flex', flexDirection: 'column',
          boxShadow: `0 ${12 * sc}px ${32 * sc}px rgba(20,20,19,0.05)`, position: 'relative', overflow: 'hidden',
        },
      }, parent);
      const h = el('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', marginBottom: `${12 * sc}px` } }, c);
      el('div', { style: { fontSize: `${21 * sc}px`, fontWeight: '900', color: '#141413' } }, h, title);
      el('div', { style: { fontFamily: '"JetBrains Mono", monospace', fontSize: `${13 * sc}px`, color: '#78716c' } }, h, sub);
      return c;
    };

    // 图 A：区域年度排名竞速柱（绝对定位实现丝滑物理超车！）
    const rankCard = mkCard(chartsPane, '区域年度销量排名', 'DYNAMIC SORT');
    const rankArea = el('div', { style: { flex: '1', position: 'relative', marginTop: `${6 * sc}px` } }, rankCard);
    const colors = { '华东': '#0d7377', '华北': '#1e40af', '华南': '#d97706', '西南': '#64748b' };
    const rankRows = {};
    v1.forEach(item => {
      const row = el('div', {
        style: {
          position: 'absolute', left: '0', right: '0', height: '22%',
          display: 'flex', alignItems: 'center', gap: `${12 * sc}px`,
        },
      }, rankArea);
      const lab = el('div', { style: { width: `${106 * sc}px`, fontSize: `${20 * sc}px`, fontWeight: '800', color: '#141413', whiteSpace: 'nowrap' } }, row, `#1 ${item.region}`);
      const track = el('div', { style: { flex: '1', height: `${30 * sc}px`, background: '#f5f2eb', borderRadius: `${6 * sc}px`, overflow: 'hidden' } }, row);
      const bar = el('div', {
        style: {
          height: '100%', width: '0%', borderRadius: `${6 * sc}px`,
          background: item.region === '华东' ? 'linear-gradient(90deg, #0d7377, #14b8a6)' : colors[item.region],
        },
      }, track);
      const val = el('div', { style: { width: `${72 * sc}px`, textAlign: 'right', fontFamily: '"JetBrains Mono", monospace', fontSize: `${20 * sc}px`, fontWeight: '800', color: '#292524' } }, row, '0');
      rankRows[item.region] = { row, lab, bar, val };
    });

    // 右列：季度趋势折线 + 份额圆环双卡
    const rightCol = el('div', {
      style: {
        display: 'grid',
        gridTemplateColumns: LAND ? '1fr' : '1.15fr 0.85fr',
        gridTemplateRows: LAND ? '1.15fr 0.85fr' : '1fr',
        gap: `${18 * sc}px`,
      },
    }, chartsPane);

    const trendCard = mkCard(rightCol, '季度总趋势 (Q1–Q4)', 'THOUSAND UNITS');
    const tSvg = el('svg:svg', { viewBox: '0 0 480 210', preserveAspectRatio: 'xMidYMid meet', style: { width: '100%', height: '100%', flex: '1', overflow: 'hidden' } }, trendCard);
    const tArea = el('svg:polygon', { points: '', fill: 'rgba(13,115,119,0.12)' }, tSvg);
    const tLine = el('svg:polyline', { points: '', fill: 'none', stroke: '#0d7377', 'stroke-width': '5', 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, tSvg);
    const tNodes = [0, 1, 2, 3].map(i => {
      const g = el('svg:g', {}, tSvg);
      const c = el('svg:circle', { r: '7', fill: '#0d7377', stroke: '#ffffff', 'stroke-width': '3' }, g);
      const txt = el('svg:text', { fill: '#141413', 'font-size': '18', 'font-weight': '800', 'font-family': 'JetBrains Mono', 'text-anchor': 'middle' }, g, '');
      const ql = el('svg:text', { x: 55 + i * 124, y: '198', fill: '#78716c', 'font-size': '16', 'font-weight': '700', 'font-family': 'JetBrains Mono', 'text-anchor': 'middle' }, g, `Q${i + 1}`);
      return { c, txt, ql };
    });
    const q3Pulse = el('svg:circle', { r: '18', fill: 'none', stroke: '#c81e1e', 'stroke-width': '3', opacity: '0' }, tSvg);

    const shareCard = mkCard(rightCol, '华东区域占比', 'SHARE %');
    const shareWrap = el('div', { style: { flex: '1', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: `${22 * sc}px` } }, shareCard);
    const dSvg = el('svg:svg', { viewBox: '0 0 140 140', style: { width: `${128 * sc}px`, height: `${128 * sc}px` } }, shareWrap);
    el('svg:circle', { cx: '70', cy: '70', r: '52', fill: 'none', stroke: '#ece7dc', 'stroke-width': '18' }, dSvg);
    const dArc = el('svg:circle', {
      cx: '70', cy: '70', r: '52', fill: 'none', stroke: '#0d7377', 'stroke-width': '18',
      'stroke-dasharray': `${(2 * Math.PI * 52).toFixed(1)}`, 'stroke-dashoffset': '240',
      transform: 'rotate(-90 70 70)', 'stroke-linecap': 'round',
    }, dSvg);
    const dTxt = el('div', { style: { fontFamily: '"JetBrains Mono", monospace', fontSize: `${36 * sc}px`, fontWeight: '800', color: '#0d7377' } }, shareWrap, '29.3%');

    // 右侧/下方滑出：源 CSV 审计抽屉（印刷账本风 + 荧光黄笔扫描 + 单元格翻牌修订！）
    const drawer = el('div', {
      style: {
        position: 'absolute',
        right: LAND ? '0' : '0', bottom: '0',
        top: LAND ? '0' : 'auto', left: LAND ? 'auto' : '0',
        width: LAND ? '33%' : '100%', height: LAND ? '100%' : '37%',
        background: '#1c1917', color: '#fafaf9', borderRadius: `${14 * sc}px`,
        border: '1.5px solid #44403c', padding: `${22 * sc}px`,
        boxShadow: `0 ${20 * sc}px ${56 * sc}px rgba(0,0,0,0.28)`,
        display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
        transform: LAND ? 'translate3d(110%, 0, 0)' : 'translate3d(0, 110%, 0)',
        opacity: '0',
      },
    }, stageWrap);
    el('div', { style: { fontFamily: '"JetBrains Mono", monospace', fontSize: `${14 * sc}px`, color: '#fbbf24', fontWeight: '800', letterSpacing: '0.06em' } }, drawer, 'SOURCE CSV · 原始数据与口径');
    el('div', { style: { fontSize: `${16 * sc}px`, color: '#d6d3d1', marginTop: `${6 * sc}px`, lineHeight: '1.4' } }, drawer, '口径：各区域季度销量（千件）· 缺失值留空不插值');

    const tbl = el('div', {
      style: {
        marginTop: `${10 * sc}px`, fontFamily: '"JetBrains Mono", monospace', fontSize: `${(LAND ? 15.5 : 16) * sc}px`,
        background: '#0c0a09', borderRadius: `${10 * sc}px`, padding: `${14 * sc}px ${14 * sc}px`, border: '1px solid #292524',
        display: 'flex', flexDirection: 'column', gap: `${9 * sc}px`, whiteSpace: 'pre', overflow: 'hidden',
      },
    }, drawer);
    el('div', { style: { color: '#78716c', borderBottom: '1px solid #292524', paddingBottom: `${6 * sc}px` } }, tbl, '区域   Q1   Q2   Q3   Q4');
    el('div', { style: { color: '#e7e5e4' } }, tbl, '华北  280  310  340  360');
    const eastRow = el('div', { style: { position: 'relative', display: 'flex', alignItems: 'center', color: '#ffffff', fontWeight: '700' } }, tbl);
    const hlBar = el('div', {
      style: {
        position: 'absolute', left: '-4px', right: '-4px', top: '-3px', bottom: '-3px',
        background: 'rgba(250,204,21,0.28)', borderRadius: `${4 * sc}px`, width: '0%',
      },
    }, eastRow);
    const eastCellTxt = el('span', { style: { position: 'relative', zIndex: '2' } }, eastRow, '华东  260  295  320  350');
    el('div', { style: { color: '#a8a29e' } }, tbl, '华南  210  240  265  290');
    el('div', { style: { color: '#a8a29e' } }, tbl, '西南  140  155  175  195');

    const diffTag = el('div', {
      style: {
        marginTop: `${10 * sc}px`, padding: `${10 * sc}px ${14 * sc}px`, borderRadius: `${8 * sc}px`,
        background: 'rgba(200,30,30,0.22)', border: '1px solid #ef4444',
        fontFamily: '"JetBrains Mono", monospace', fontSize: `${16 * sc}px`, color: '#fecaca', fontWeight: '800', opacity: '0',
      },
    }, drawer, 'PATCH · 华东 Q3: 320 → 465 (+145)');

    // 末段核验印章条
    const verifyBar = el('div', {
      style: {
        position: 'absolute', left: `${padX}px`, right: `${padX}px`, bottom: `${(LAND ? 92 : 146) * sc}px`,
        padding: `${13 * sc}px ${24 * sc}px`, borderRadius: `${10 * sc}px`,
        background: '#0d7377', color: '#ffffff',
        display: 'flex', justifyContent: 'space-between', alignItems: 'center',
        boxShadow: `0 ${14 * sc}px ${36 * sc}px rgba(13,115,119,0.32)`, opacity: '0', zIndex: '32',
      },
    });
    el('div', { style: { fontSize: `${(LAND ? 21 : 19) * sc}px`, fontWeight: '800' } }, verifyBar, '✓ 复验核对：单格 +145 → 总量 4,185→4,330 (+3.5%) · 榜首 华北→华东');
    if (LAND) {
      el('div', { style: { fontFamily: '"JetBrains Mono", monospace', fontSize: `${15 * sc}px`, color: '#ccfbf1', fontWeight: '700' } }, verifyBar, 'REPRODUCIBLE CSV');
    }

    // 字幕与署名
    const subWrap = el('div', {
      style: { position: 'absolute', left: `${padX}px`, right: `${padX}px`, bottom: `${(LAND ? 26 : 64) * sc}px`, display: 'flex', justifyContent: 'center', zIndex: '40' },
    });
    const subPill = el('div', {
      style: {
        padding: `${10 * sc}px ${24 * sc}px`, borderRadius: `${10 * sc}px`,
        background: 'rgba(20,20,19,0.9)', fontSize: `${(LAND ? 28 : 32) * sc}px`, fontWeight: '700', color: '#fafaf9', textAlign: 'center',
      },
    }, subWrap);
    el('div', { style: { position: 'absolute', right: `${24 * sc}px`, bottom: `${8 * sc}px`, fontSize: `${13.5 * sc}px`, color: 'rgba(68,64,60,0.72)' } }, STAGE, credits(A));

    return { A, sc, v1, v2, paperGlow, stageWrap, verPill, kGrand, kQ3, kLead, chartsPane, drawer, hlBar, eastCellTxt, diffTag, rankRows, tArea, tLine, tNodes, q3Pulse, dArc, dTxt, verifyBar, subPill };
  },

  draw(ctx, t, s) {
    const { sc, v1, v2, paperGlow, stageWrap, verPill, kGrand, kQ3, kLead, chartsPane, drawer, hlBar, eastCellTxt, diffTag, rankRows, tArea, tLine, tNodes, q3Pulse, dArc, dTxt, verifyBar, subPill } = s;

    paperGlow.style.transform = `translate3d(${Math.sin(t * 0.6) * 40 * sc}px, ${Math.cos(t * 0.45) * 24 * sc}px, 0)`;
    // 微妙连续编辑部呼吸镜头推近（确保末段静观时也有自然电影动感）
    const drift = lerp(0.992, 1.022, t / 15);
    stageWrap.style.transform = `scale(${drift.toFixed(4)})`;

    // 1. 抽屉丝滑进出（4.2s 滑入 -> 11.4s 滑出），同时主图表区让出空间互不遮挡！
    const drIn = eInOutCubic(inv(4.1, 4.9, t));
    const drOut = eInOutCubic(inv(11.3, 12.1, t));
    const dr = drIn * (1 - drOut);
    if (LAND) {
      chartsPane.style.width = `${(100 - 35.5 * dr).toFixed(2)}%`;
      drawer.style.transform = `translate3d(${((1 - dr) * 112).toFixed(2)}%, 0, 0)`;
    } else {
      chartsPane.style.height = `${(100 - 39 * dr).toFixed(2)}%`;
      drawer.style.transform = `translate3d(0, ${((1 - dr) * 112).toFixed(2)}%, 0)`;
    }
    drawer.style.opacity = clamp(dr * 1.4).toFixed(3);

    // 2. 荧光黄笔划亮华东行（5.3s-6.3s），7.3s 单格修订 320 -> 465，驱动四图实时重算！
    const hlP = eOutCubic(inv(5.2, 6.2, t));
    hlBar.style.width = `${(hlP * 102).toFixed(1)}%`;
    const mp = eInOutCubic(inv(7.3, 10.2, t));
    const curCell = Math.round(lerp(320, 465, mp));
    if (mp > 0.02) {
      eastCellTxt.innerHTML = `华东  260  295  <span style="background:#c81e1e;color:#fff;padding:1px 5px;border-radius:4px">${curCell}</span>  350`;
    } else {
      eastCellTxt.textContent = '华东  260  295  320  350';
    }
    diffTag.style.opacity = clamp(inv(7.1, 7.6, t)).toFixed(3);

    // 3. 实时算出四图全部数值
    const reveal = eOutCubic(inv(0.1, 2.0, t));
    const cur = v1.map((r, i) => ({
      region: r.region,
      qs: r.qs.map((q, j) => lerp(q, v2[i].qs[j], mp)),
      total: lerp(r.total, v2[i].total, mp),
    }));
    const grand = cur.reduce((a, b) => a + b.total, 0);
    const qTotals = [0, 1, 2, 3].map(j => cur.reduce((a, b) => a + b.qs[j], 0));
    const sorted = [...cur].sort((a, b) => b.total - a.total);
    const r1 = [...v1].sort((a, b) => b.total - a.total);
    const r2 = [...v2].sort((a, b) => b.total - a.total);

    kGrand.textContent = Math.round(grand * reveal).toLocaleString();
    kQ3.textContent = Math.round(qTotals[2] * reveal).toLocaleString();
    kQ3.style.color = mp > 0.15 ? '#c81e1e' : '#141413';
    kLead.textContent = sorted[0].region;
    kLead.style.color = sorted[0].region === '华东' ? '#0d7377' : '#1e40af';

    verPill.textContent = mp < 0.05 ? 'v1 BASELINE' : mp > 0.95 ? 'v2 VERIFIED (+145)' : 'RECALCULATING...';
    verPill.style.background = mp > 0.5 ? '#ccfbf1' : '#e7e1d5';
    verPill.style.color = mp > 0.5 ? '#0f766e' : '#292524';
    verPill.style.borderColor = mp > 0.5 ? '#0d7377' : '#b5ad9e';

    // 图 A：排名条物理滑行超车
    cur.forEach(item => {
      const i1 = r1.findIndex(r => r.region === item.region);
      const i2 = r2.findIndex(r => r.region === item.region);
      const pos = lerp(i1, i2, mp);
      const rankIdx = sorted.findIndex(r => r.region === item.region) + 1;
      const rrObj = rankRows[item.region];
      rrObj.row.style.top = `${(pos * 25.5).toFixed(2)}%`;
      rrObj.lab.textContent = `#${rankIdx} ${item.region}`;
      rrObj.lab.style.color = item.region === '华东' && mp > 0.5 ? '#0d7377' : '#141413';
      rrObj.bar.style.width = `${((item.total / 1450) * 100 * reveal).toFixed(2)}%`;
      rrObj.val.textContent = String(Math.round(item.total * reveal));
    });

    // 图 B：趋势折线实时抬升
    const pts = qTotals.map((val, i) => [55 + i * 124, 170 - inv(800, 1320, val) * 135 * reveal]);
    const pStr = pts.map(p => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ');
    tLine.setAttribute('points', pStr);
    tArea.setAttribute('points', `55,175 ${pStr} 427,175`);
    pts.forEach((p, i) => {
      const isQ3 = i === 2 && mp > 0.1;
      tNodes[i].c.setAttribute('cx', p[0].toFixed(1));
      tNodes[i].c.setAttribute('cy', p[1].toFixed(1));
      tNodes[i].c.setAttribute('fill', isQ3 ? '#c81e1e' : '#0d7377');
      tNodes[i].c.setAttribute('r', isQ3 ? '9' : '6.5');
      tNodes[i].txt.setAttribute('x', p[0].toFixed(1));
      tNodes[i].txt.setAttribute('y', (p[1] - 15).toFixed(1));
      tNodes[i].txt.setAttribute('fill', isQ3 ? '#c81e1e' : '#141413');
      tNodes[i].txt.textContent = String(Math.round(qTotals[i] * reveal));
    });
    q3Pulse.setAttribute('cx', pts[2][0].toFixed(1));
    q3Pulse.setAttribute('cy', pts[2][1].toFixed(1));
    q3Pulse.setAttribute('r', (14 + 7 * Math.sin(t * 7)).toFixed(1));
    q3Pulse.setAttribute('opacity', (mp > 0.1 ? 0.55 : 0.2).toFixed(2));

    // 图 C：华东份额圆环扩张
    const east = cur.find(r => r.region === '华东');
    const frac = (east.total / grand) * reveal;
    const circ = 2 * Math.PI * 52;
    dArc.setAttribute('stroke-dashoffset', (circ * (1 - frac)).toFixed(1));
    dTxt.textContent = `${(frac * 100).toFixed(1)}%`;

    // 末段核验印章条
    const vb = eOutBack(inv(12.0, 12.7, t), 1.15);
    verifyBar.style.opacity = clamp(inv(12.0, 12.4, t)).toFixed(3);
    verifyBar.style.transform = `translate3d(0, ${(1 - clamp(vb)) * 22 * sc}px, 0)`;

    const cue = cueAt(s.A, t);
    subPill.style.opacity = cue ? '1' : '0';
    if (cue) subPill.textContent = cue.text;
  },
});
