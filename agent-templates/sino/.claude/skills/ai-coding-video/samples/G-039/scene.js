// G-039 沉浸式短剧发布宣传片：《鎏金暗局》——28秒黑金悬疑四女主双画幅独立构图宣发预告（零点倒计时 + 破格人物档案卡与SVG红金关系网 + 白昼转暗夜一镜换装 + 三段Grok 1.5原生口型对白 + 四人终极主海报流光落版）
// 素材：生图（双版四人官方主海报 + 四张角色高潮剧照）；生视频（横竖各8段Grok 1.5镜头，含首尾帧换装与三段音画同生剧情）；语音合成（公开男声预告旁白）；原声（三段对白）；配乐与音效（CC0）
scene({
  id: 'G-039',
  name: '沉浸式短剧发布宣传片',
  dur: 28,
  still: 26.8,
  dom: true,
  fonts: ['Noto Serif SC', 'Noto Sans SC', 'JetBrains Mono'],

  async init() {
    const sc = SHORT / 1080;
    const tag = LAND ? '16' : '9';

    // 仅加载当前画幅的 8 段独立生成视频 + 对应主海报 + 4 张高潮闪切剧照
    const [
      vOpen, vSwapA, vCharB, vCharD, vCharC, vDramaA, vDramaB, vDramaC,
      imgPoster, imgFlashA, imgFlashB, imgFlashC, imgFlashD
    ] = await Promise.all([
      loadVideo(`open_${tag}.mp4`),
      loadVideo(`swap_a_${tag}.mp4`),
      loadVideo(`char_b_${tag}.mp4`),
      loadVideo(`char_d_${tag}.mp4`),
      loadVideo(`char_c_${tag}.mp4`),
      loadVideo(`drama_a_${tag}.mp4`),
      loadVideo(`drama_b_${tag}.mp4`),
      loadVideo(`drama_c_${tag}.mp4`),
      loadImage(`poster_${tag}.jpg`),
      loadImage('flash_a.jpg'),
      loadImage('flash_b.jpg'),
      loadImage('flash_c.jpg'),
      loadImage('flash_d.jpg'),
    ]);

    const flashImgs = [imgFlashA, imgFlashB, imgFlashD, imgFlashC];

    // 预生成确定性细雨/鎏金微尘粒子表（每帧仅由 t 决定）
    const R = mulberry32(20261206);
    const dust = Array.from({ length: 72 }, () => ({
      x: R(),
      y: R(),
      r: 0.9 + R() * 2.4,
      vx: (R() - 0.5) * 0.018,
      vy: -0.012 - R() * 0.028,
      ph: R() * TAU,
      gold: R() > 0.22,
    }));
    const rain = Array.from({ length: 54 }, () => ({
      x: R(),
      y: R(),
      len: 28 + R() * 58,
      sp: 0.65 + R() * 0.75,
      a: 0.08 + R() * 0.16,
    }));

    // 人物档案数据（Act 2：4.20s - 12.60s）
    const cast = [
      {
        id: 'A', idx: '01', t0: 4.20, t1: 6.90,
        name: '沈清晏', en: 'SHEN QINGYAN',
        roleDay: '代理掌权人 · 白昼秩序',
        roleNight: '暗夜执棋者 · 晚宴主理',
        tag: '双面主控', accent: '#E2C07D', accentRgb: '226,192,125',
        quote: '白昼签下合议，暗夜改写遗嘱。',
        vid: vSwapA, speed: 1.42, fy: LAND ? 0.28 : 0.26,
      },
      {
        id: 'B', idx: '02', t0: 6.90, t1: 8.80,
        name: '林微澜', en: 'LIN WEILAN',
        roleDay: '集团首席审计官',
        roleNight: '暗夜金库追查者',
        tag: '真相破局', accent: '#7DD3FC', accentRgb: '125,211,252',
        quote: '每一笔假账背后，都藏着同一把密钥。',
        vid: vCharB, speed: 1.42, fy: LAND ? 0.26 : 0.28,
      },
      {
        id: 'D', idx: '03', t0: 8.80, t1: 10.65,
        name: '陆昭', en: 'LU ZHAO',
        roleDay: '地下情报掮客',
        roleNight: '火漆底牌持有者',
        tag: '暗线筹码', accent: '#F59E0B', accentRgb: '245,158,11',
        quote: '这封黑漆密函，只卖给活到天亮的人。',
        vid: vCharD, speed: 1.48, fy: LAND ? 0.25 : 0.24,
      },
      {
        id: 'C', idx: '04', t0: 10.65, t1: 12.60,
        name: '苏绯', en: 'SU FEI',
        roleDay: '失踪三年的真千金',
        roleNight: '绯红终局执棋人',
        tag: '终局变数', accent: '#F43F5E', accentRgb: '244,63,94',
        quote: '三年前被夺走的席位，今夜连本带利收回。',
        vid: vCharC, speed: 1.40, fy: LAND ? 0.25 : 0.24,
      },
    ];

    // 三段 1:1 原生口型剧情片段（Act 3：12.60s - 23.80s）
    const scenes = [
      {
        t0: 12.60, t1: 16.40, vid: vDramaA, speed: LAND ? 1.07 : 1.00, fy: LAND ? 0.24 : 0.25,
        sceneCode: 'SCENE 01 · 顶层晚宴露台',
        who: '沈清晏', role: '代理掌权人',
        accent: '#E2C07D', accentRgb: '226,192,125',
        subT0: 12.90, subT1: 16.25,
        zh: LAND
          ? '“签字吧，林审计。今晚过后，没人记得原来的遗嘱。”'
          : '“签字吧，林审计。\n今晚过后，没人记得原来的遗嘱。”',
        en: '“Sign it, Auditor Lin. After tonight, no one remembers the original will.”',
      },
      {
        t0: 16.40, t1: 20.10, vid: vDramaB, speed: LAND ? 1.00 : 1.03, fy: LAND ? 0.25 : 0.25,
        sceneCode: 'SCENE 02 · 地下私人金库',
        who: '林微澜', role: '首席审计官',
        accent: '#7DD3FC', accentRgb: '125,211,252',
        subT0: 16.90, subT1: 19.95,
        zh: '“你确定，锁在保险柜里的那份，是真的吗？”',
        en: '“Are you certain the one locked in the vault is real?”',
      },
      {
        t0: 20.10, t1: 23.80, vid: vDramaC, speed: LAND ? 0.90 : 1.00, fy: LAND ? 0.05 : 0.22,
        sceneCode: 'SCENE 03 · 零点宴会厅正门',
        who: '苏绯', role: '归来的真千金',
        accent: '#F43F5E', accentRgb: '244,63,94',
        subT0: 20.75, subT1: 23.65,
        zh: '“好久不见，我的位置，该还给我了。”',
        en: '“Long time no see. Time to give back what is mine.”',
      },
    ];

    // 搭建 3 层舞台：底层全屏 Canvas + 中层矢量 SVG + 顶层编辑部 DOM
    STAGE.innerHTML = '';
    STAGE.style.background = '#05060a';
    STAGE.style.color = '#f8f5ee';
    STAGE.style.fontFamily = '"Noto Sans SC", sans-serif';
    STAGE.style.overflow = 'hidden';

    const bgCanvas = el('canvas', {
      width: W, height: H,
      style: { position: 'absolute', inset: '0', width: `${W}px`, height: `${H}px`, display: 'block' },
    });
    const bctx = bgCanvas.getContext('2d');

    // 电影宽银幕黑边（横屏 2.39:1 感；竖屏极细暗金影框）
    const barTop = el('div', {
      style: {
        position: 'absolute', left: '0', top: '0', width: '100%', height: '0px',
        background: '#030407', zIndex: '12', borderBottom: '1px solid rgba(216,180,106,0.22)',
      },
    });
    const barBot = el('div', {
      style: {
        position: 'absolute', left: '0', bottom: '0', width: '100%', height: '0px',
        background: '#030407', zIndex: '12', borderTop: '1px solid rgba(216,180,106,0.22)',
      },
    });

    // 极细金线取景内框 + SVG 动态关系网容器
    const fxSvg = svgRoot(STAGE);
    fxSvg.style.position = 'absolute';
    fxSvg.style.inset = '0';
    fxSvg.style.zIndex = '15';
    fxSvg.style.pointerEvents = 'none';

    // 顶部极简影院 HUD（实时倒计时，落版海报错开隐藏）
    const hudPadX = Math.round((LAND ? 54 : 38) * sc);
    const hudTopY = Math.round((LAND ? 26 : 52) * sc);
    const topHud = el('div', {
      style: {
        position: 'absolute', left: `${hudPadX}px`, right: `${hudPadX}px`, top: `${hudTopY}px`,
        display: 'flex', justifyContent: 'flex-end', alignItems: 'center',
        zIndex: '25', pointerEvents: 'none',
      },
    });

    const hudClock = el('div', {
      style: {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round(18 * sc)}px`, letterSpacing: '0.16em',
        color: '#E2C07D', textShadow: '0 2px 12px rgba(0,0,0,0.9)',
        padding: `${Math.round(6 * sc)}px ${Math.round(14 * sc)}px`,
        background: 'rgba(6,8,14,0.60)', border: '1px solid rgba(216,180,106,0.28)',
        borderRadius: `${Math.round(4 * sc)}px`,
      },
    }, topHud, 'THE GILDED GAMBIT // 23:59:55');

    // === ACT 1：零点悬念开场 DOM 层 ===
    const act1Layer = el('div', {
      style: {
        position: 'absolute', inset: '0', zIndex: '20',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        pointerEvents: 'none',
      },
    });
    const act1Eyebrow = el('div', {
      style: {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round((LAND ? 20 : 22) * sc)}px`,
        letterSpacing: '0.42em', color: '#E2C07D',
        marginBottom: `${Math.round(14 * sc)}px`,
        textShadow: '0 2px 18px rgba(0,0,0,0.95)',
      },
    }, act1Layer, 'MIDNIGHT WILL UNSEALING · 零点将至');
    const act1Timer = el('div', {
      style: {
        fontFamily: '"JetBrains Mono", monospace', fontWeight: '600',
        fontSize: `${Math.round((LAND ? 116 : 98) * sc)}px`,
        letterSpacing: '0.10em', lineHeight: '1.0',
        background: 'linear-gradient(180deg, #FFF7E2 0%, #E2C07D 55%, #A67B34 100%)',
        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
        filter: 'drop-shadow(0 8px 28px rgba(0,0,0,0.88))',
      },
    }, act1Layer, '23:59:55');
    const act1Rule = el('div', {
      style: {
        width: `${Math.round((LAND ? 420 : 320) * sc)}px`, height: '1.5px',
        background: 'linear-gradient(90deg, transparent, #E2C07D, transparent)',
        margin: `${Math.round(22 * sc)}px 0`,
      },
    }, act1Layer);
    const act1Hook = el('div', {
      style: {
        fontFamily: '"Noto Serif SC", serif', fontWeight: '700',
        fontSize: `${Math.round((LAND ? 44 : 42) * sc)}px`,
        letterSpacing: '0.26em', color: '#FAF6EE',
        textShadow: '0 4px 24px rgba(0,0,0,0.95)',
      },
    }, act1Layer, '百亿股权易主 · 遗嘱启封');

    // === ACT 2：杂志大片级破框人物档案卡 DOM 层 ===
    const act2Layer = el('div', {
      style: {
        position: 'absolute', inset: '0', zIndex: '20', pointerEvents: 'none', opacity: '0',
      },
    });
    const cardBox = el('div', {
      style: LAND ? {
        position: 'absolute', left: `${Math.round(78 * sc)}px`, bottom: `${Math.round(136 * sc)}px`,
        width: `${Math.round(640 * sc)}px`,
      } : {
        position: 'absolute', left: `${Math.round(52 * sc)}px`, right: `${Math.round(52 * sc)}px`,
        bottom: `${Math.round(372 * sc)}px`,
      },
    }, act2Layer);
    const cardMetaRow = el('div', {
      style: {
        display: 'flex', alignItems: 'center', gap: `${Math.round(14 * sc)}px`,
        marginBottom: `${Math.round(12 * sc)}px`,
      },
    }, cardBox);
    const cardIdx = el('span', {
      style: {
        fontFamily: '"JetBrains Mono", monospace', fontWeight: '700',
        fontSize: `${Math.round(22 * sc)}px`, letterSpacing: '0.12em',
        padding: `${Math.round(4 * sc)}px ${Math.round(12 * sc)}px`,
        border: '1px solid #E2C07D', color: '#05060a', background: '#E2C07D',
      },
    }, cardMetaRow, '01');
    const cardTag = el('span', {
      style: {
        fontSize: `${Math.round(20 * sc)}px`, letterSpacing: '0.26em', fontWeight: '600',
        color: '#E2C07D', textShadow: '0 2px 14px rgba(0,0,0,0.95)',
      },
    }, cardMetaRow, '双面主控');
    const cardName = el('div', {
      style: {
        fontFamily: '"Noto Serif SC", serif', fontWeight: '900',
        fontSize: `${Math.round((LAND ? 96 : 88) * sc)}px`,
        lineHeight: '1.05', letterSpacing: '0.14em', color: '#FFFDF8',
        textShadow: '0 8px 32px rgba(0,0,0,0.95)',
      },
    }, cardBox, '沈清晏');
    const cardEn = el('div', {
      style: {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round(20 * sc)}px`, letterSpacing: '0.32em',
        color: 'rgba(248,245,238,0.78)', marginTop: `${Math.round(6 * sc)}px`,
        textShadow: '0 2px 12px rgba(0,0,0,0.95)',
      },
    }, cardBox, 'SHEN QINGYAN');
    const cardBar = el('div', {
      style: {
        width: `${Math.round(140 * sc)}px`, height: `${Math.round(3 * sc)}px`,
        background: '#E2C07D', margin: `${Math.round(18 * sc)}px 0 ${Math.round(14 * sc)}px`,
      },
    }, cardBox);
    const cardRole = el('div', {
      style: {
        display: 'inline-block',
        padding: `${Math.round(8 * sc)}px ${Math.round(18 * sc)}px`,
        background: 'rgba(6,8,14,0.74)', borderLeft: `${Math.round(4 * sc)}px solid #E2C07D`,
        fontSize: `${Math.round((LAND ? 26 : 25) * sc)}px`, fontWeight: '600',
        letterSpacing: '0.14em', color: '#FAF6EE',
      },
    }, cardBox, '代理掌权人');
    const cardQuote = el('div', {
      style: {
        marginTop: `${Math.round(12 * sc)}px`,
        fontSize: `${Math.round((LAND ? 22 : 22) * sc)}px`, letterSpacing: '0.08em',
        color: 'rgba(236,230,218,0.90)', textShadow: '0 2px 16px rgba(0,0,0,0.98)',
      },
    }, cardBox, '');

    // Act 2 跨镜旁白底字幕（仅 0.35s - 5.95s 出现；竖屏置于最底安全栏，与关系网零重叠）
    const voBar = el('div', {
      style: {
        position: 'absolute', left: '50%', transform: 'translateX(-50%)',
        bottom: `${Math.round((LAND ? 30 : 48) * sc)}px`,
        zIndex: '26', pointerEvents: 'none', textAlign: 'center', opacity: '0',
        width: `${Math.round((LAND ? 1320 : 960) * sc)}px`,
      },
    });
    const voText = el('div', {
      style: {
        display: 'inline-block',
        padding: `${Math.round(9 * sc)}px ${Math.round(26 * sc)}px`,
        background: 'rgba(4,5,10,0.72)', border: '1px solid rgba(216,180,106,0.28)',
        borderRadius: `${Math.round(4 * sc)}px`,
        fontSize: `${Math.round((LAND ? 30 : 30) * sc)}px`, fontWeight: '500',
        letterSpacing: '0.14em', color: '#F9F3E4',
        textShadow: '0 2px 10px rgba(0,0,0,0.95)',
      },
    }, voBar, '');

    // === ACT 3：影院级原生口型剧情片段层 ===
    const act3Layer = el('div', {
      style: { position: 'absolute', inset: '0', zIndex: '20', pointerEvents: 'none', opacity: '0' },
    });
    const sceneChip = el('div', {
      style: {
        position: 'absolute',
        left: `${Math.round((LAND ? 68 : 42) * sc)}px`,
        top: `${Math.round((LAND ? 114 : 124) * sc)}px`,
        display: 'flex', alignItems: 'center', gap: `${Math.round(12 * sc)}px`,
        padding: `${Math.round(8 * sc)}px ${Math.round(18 * sc)}px`,
        background: 'rgba(5,7,12,0.82)',
        borderLeft: `${Math.round(4 * sc)}px solid #E2C07D`,
      },
    }, act3Layer);
    const sceneCodeEl = el('div', {
      style: {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round(18 * sc)}px`, letterSpacing: '0.16em', color: '#E2C07D',
      },
    }, sceneChip, '');
    const sceneSpeakerEl = el('div', {
      style: {
        fontSize: `${Math.round(20 * sc)}px`, fontWeight: '600',
        letterSpacing: '0.10em', color: '#FAF6EE',
        paddingLeft: `${Math.round(12 * sc)}px`, borderLeft: '1px solid rgba(255,255,255,0.22)',
      },
    }, sceneChip, '');

    // 影院双语精排字幕块
    const subWrap = el('div', {
      style: {
        position: 'absolute', left: '50%', transform: 'translateX(-50%)',
        bottom: `${Math.round((LAND ? 108 : 190) * sc)}px`,
        width: `${Math.round((LAND ? 1480 : 960) * sc)}px`,
        textAlign: 'center',
      },
    }, act3Layer);
    const subCard = el('div', {
      style: {
        display: 'inline-block',
        padding: `${Math.round(14 * sc)}px ${Math.round(32 * sc)}px`,
        background: 'linear-gradient(180deg, rgba(6,8,14,0.82), rgba(4,5,10,0.90))',
        borderTop: `2px solid #E2C07D`,
        boxShadow: '0 10px 36px rgba(0,0,0,0.75)',
        maxWidth: '100%',
      },
    }, subWrap);
    const subZh = el('div', {
      style: {
        fontFamily: '"Noto Serif SC", serif', fontWeight: '700',
        fontSize: `${Math.round((LAND ? 36 : 33) * sc)}px`,
        lineHeight: '1.38', letterSpacing: '0.07em', color: '#FFFDF9',
        whiteSpace: 'pre-line',
        textShadow: '0 2px 12px rgba(0,0,0,0.95)',
      },
    }, subCard, '');
    const subEn = el('div', {
      style: {
        fontFamily: '"Noto Sans SC", sans-serif', fontWeight: '400',
        fontSize: `${Math.round((LAND ? 19 : 19) * sc)}px`,
        letterSpacing: '0.05em', color: 'rgba(226,214,190,0.84)',
        marginTop: `${Math.round(6 * sc)}px`,
      },
    }, subCard, '');

    // === ACT 5：官方主视觉海报震撼落版 DOM 层 ===
    const act5Layer = el('div', {
      style: { position: 'absolute', inset: '0', zIndex: '22', pointerEvents: 'none', opacity: '0' },
    });
    // 顶部奢华院线厂牌标
    const posterTop = el('div', {
      style: {
        position: 'absolute', left: '0', right: '0',
        top: `${Math.round((LAND ? 34 : 100) * sc)}px`,
        textAlign: 'center',
      },
    }, act5Layer);
    el('div', {
      style: {
        display: 'inline-block',
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round((LAND ? 18 : 17) * sc)}px`,
        letterSpacing: LAND ? '0.38em' : '0.26em', color: '#E2C07D',
        padding: `${Math.round(5 * sc)}px ${Math.round(18 * sc)}px`,
        background: 'rgba(5,6,11,0.62)', borderTop: '1px solid rgba(226,192,125,0.45)',
        borderBottom: '1px solid rgba(226,192,125,0.45)',
        textShadow: '0 2px 12px rgba(0,0,0,0.95)',
      },
    }, posterTop, 'PRESTIGE SUSPENSE SHORT DRAMA · 黑金悬疑精品短剧');

    // 底部官方剧名 + 番位 + 预约印章（精心避开四张人脸，落于底部黑金羽化托底区）
    const posterFoot = el('div', {
      style: {
        position: 'absolute', left: '0', right: '0',
        bottom: `${Math.round((LAND ? 42 : 74) * sc)}px`,
        display: 'flex', flexDirection: 'column', alignItems: 'center', textAlign: 'center',
        padding: `0 ${Math.round(48 * sc)}px`,
      },
    }, act5Layer);
    const posterTitle = el('div', {
      style: {
        fontFamily: '"Noto Serif SC", serif', fontWeight: '900',
        fontSize: `${Math.round((LAND ? 116 : 114) * sc)}px`,
        lineHeight: '1.02', letterSpacing: LAND ? '0.28em' : '0.22em',
        paddingLeft: LAND ? '0.28em' : '0.22em',
        background: 'linear-gradient(110deg, #9F742C 0%, #F4DFAC 34%, #FFFFFF 48%, #E2C07D 64%, #8E6424 100%)',
        backgroundSize: '220% 100%',
        WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent',
        filter: 'drop-shadow(0 10px 30px rgba(0,0,0,0.95))',
      },
    }, posterFoot, '鎏金暗局');
    const posterEn = el('div', {
      style: {
        fontFamily: '"JetBrains Mono", monospace', fontWeight: '500',
        fontSize: `${Math.round((LAND ? 23 : 22) * sc)}px`,
        letterSpacing: '0.52em', paddingLeft: '0.52em',
        color: '#E8D5A8', marginTop: `${Math.round(8 * sc)}px`,
        textShadow: '0 2px 16px rgba(0,0,0,0.98)',
      },
    }, posterFoot, 'THE GILDED GAMBIT');
    const posterCast = el('div', {
      style: {
        display: 'flex', alignItems: 'center', justifyContent: 'center', flexWrap: 'wrap',
        gap: `${Math.round((LAND ? 22 : 16) * sc)}px`,
        marginTop: `${Math.round((LAND ? 16 : 18) * sc)}px`,
        fontSize: `${Math.round((LAND ? 20 : 21) * sc)}px`,
        letterSpacing: '0.18em', color: 'rgba(246,241,230,0.90)',
        textShadow: '0 2px 12px rgba(0,0,0,0.98)',
      },
    }, posterFoot);
    ['领衔主演', '沈清晏', '林微澜', '苏绯', '陆昭'].forEach((txt, i) => {
      el('span', {
        style: i === 0 ? {
          color: '#E2C07D', fontSize: `${Math.round(16 * sc)}px`,
          border: '1px solid rgba(226,192,125,0.55)', padding: `${Math.round(2 * sc)}px ${Math.round(8 * sc)}px`,
        } : { fontWeight: '600' },
      }, posterCast, txt);
    });
    const posterCta = el('div', {
      style: {
        marginTop: `${Math.round((LAND ? 20 : 24) * sc)}px`,
        display: 'flex', alignItems: 'center', gap: `${Math.round(16 * sc)}px`,
        padding: `${Math.round(11 * sc)}px ${Math.round(32 * sc)}px`,
        background: 'linear-gradient(90deg, rgba(169,20,44,0.92), rgba(217,38,56,0.95), rgba(169,20,44,0.92))',
        border: '1px solid rgba(244,218,158,0.85)',
        boxShadow: '0 8px 30px rgba(217,38,56,0.45), inset 0 0 14px rgba(255,238,195,0.28)',
        borderRadius: `${Math.round(3 * sc)}px`,
      },
    }, posterFoot);
    el('span', {
      style: {
        fontFamily: '"Noto Serif SC", serif', fontWeight: '800',
        fontSize: `${Math.round((LAND ? 25 : 26) * sc)}px`,
        letterSpacing: '0.26em', color: '#FFFDF7',
      },
    }, posterCta, '全网预约开启');
    el('span', {
      style: {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round(17 * sc)}px`, letterSpacing: '0.16em',
        color: '#FDE8B5', paddingLeft: `${Math.round(14 * sc)}px`,
        borderLeft: '1px solid rgba(253,232,181,0.5)',
      },
    }, posterCta, '零点启封 · 敬请期待');

    // === 中层 SVG 动态构图：取景框 + 四人红金关系网（Act 2 激活） ===
    const ns = 'http://www.w3.org/2000/svg';
    function svgNode(tagName, attrs, parent) {
      const n = document.createElementNS(ns, tagName);
      for (const [k, v] of Object.entries(attrs)) n.setAttribute(k, String(v));
      (parent || fxSvg).appendChild(n);
      return n;
    }
    const gFrame = svgNode('g', { opacity: '0.45' });
    const pad = Math.round((LAND ? 34 : 26) * sc);
    const arm = Math.round(34 * sc);
    const corners = [
      `M${pad} ${pad + arm} L${pad} ${pad} L${pad + arm} ${pad}`,
      `M${W - pad - arm} ${pad} L${W - pad} ${pad} L${W - pad} ${pad + arm}`,
      `M${pad} ${H - pad - arm} L${pad} ${H - pad} L${pad + arm} ${H - pad}`,
      `M${W - pad - arm} ${H - pad} L${W - pad} ${H - pad} L${W - pad} ${H - pad - arm}`,
    ];
    corners.forEach(d => svgNode('path', {
      d, fill: 'none', stroke: '#D8B46A', 'stroke-width': Math.max(1.5, 2 * sc),
    }, gFrame));

    // SVG 关系网（横屏在右侧偏下，竖屏在底部卡片下方紧凑铺开）
    const gWeb = svgNode('g', { opacity: '0' });
    const webPts = LAND ? [
      { x: W * 0.72, y: H * 0.72, label: '01 沈清晏', color: '#E2C07D' },
      { x: W * 0.88, y: H * 0.68, label: '02 林微澜', color: '#7DD3FC' },
      { x: W * 0.90, y: H * 0.82, label: '03 陆昭',   color: '#F59E0B' },
      { x: W * 0.77, y: H * 0.84, label: '04 苏绯',   color: '#F43F5E' },
    ] : [
      { x: W * 0.16, y: H * 0.865, label: '01 沈清晏', color: '#E2C07D' },
      { x: W * 0.39, y: H * 0.845, label: '02 林微澜', color: '#7DD3FC' },
      { x: W * 0.63, y: H * 0.865, label: '03 陆昭',   color: '#F59E0B' },
      { x: W * 0.85, y: H * 0.845, label: '04 苏绯',   color: '#F43F5E' },
    ];
    // 背景暗面板让关系网高度清晰
    const webBg = svgNode('rect', LAND ? {
      x: W * 0.665, y: H * 0.625, width: W * 0.295, height: H * 0.265, rx: 6 * sc,
      fill: 'rgba(5,7,12,0.70)', stroke: 'rgba(216,180,106,0.34)', 'stroke-width': 1.2 * sc,
    } : {
      x: W * 0.048, y: H * 0.805, width: W * 0.904, height: H * 0.105, rx: 6 * sc,
      fill: 'rgba(5,7,12,0.74)', stroke: 'rgba(216,180,106,0.34)', 'stroke-width': 1.2 * sc,
    }, gWeb);
    const webHeader = svgNode('text', {
      x: LAND ? W * 0.682 : W * 0.072,
      y: LAND ? H * 0.654 : H * 0.826,
      fill: '#E2C07D', 'font-family': '"JetBrains Mono", monospace',
      'font-size': Math.round(14 * sc), 'letter-spacing': '2',
    }, gWeb);
    webHeader.textContent = 'CHARACTER WEB // 四方暗局关系网';

    const edgesDef = [
      { a: 0, b: 1, color: '#E2C07D', dash: '6 5', tAt: 6.95, tag: '股权对峙' },
      { a: 1, b: 2, color: '#F59E0B', dash: '5 4', tAt: 8.85, tag: '火漆交易' },
      { a: 3, b: 0, color: '#F43F5E', dash: '',    tAt: 10.70, tag: '执棋归来' },
      { a: 3, b: 2, color: '#F43F5E', dash: '4 4', tAt: 11.15, tag: '' },
    ];
    const webEdges = edgesDef.map(e => {
      const p1 = webPts[e.a], p2 = webPts[e.b];
      const len = Math.hypot(p2.x - p1.x, p2.y - p1.y);
      const ln = svgNode('line', {
        x1: p1.x, y1: p1.y, x2: p2.x, y2: p2.y,
        stroke: e.color, 'stroke-width': (e.a === 3 && e.b === 0 ? 2.6 : 1.7) * sc,
        'stroke-dasharray': `${len} ${len}`, 'stroke-dashoffset': len, opacity: '0.92',
      }, gWeb);
      let lbl = null;
      if (e.tag) {
        lbl = svgNode('text', {
          x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 - 6 * sc,
          fill: e.color, 'text-anchor': 'middle', 'font-size': Math.round(13 * sc),
          'font-family': '"Noto Sans SC", sans-serif', opacity: '0',
        }, gWeb);
        lbl.textContent = e.tag;
      }
      return { ...e, ln, len, lbl };
    });
    const webNodes = webPts.map((pt, i) => {
      const g = svgNode('g', { opacity: '0.28' }, gWeb);
      const ring = svgNode('circle', {
        cx: pt.x, cy: pt.y, r: 10 * sc, fill: 'none', stroke: pt.color,
        'stroke-width': 1.6 * sc, opacity: '0.5',
      }, g);
      svgNode('circle', {
        cx: pt.x, cy: pt.y, r: 5 * sc, fill: pt.color,
      }, g);
      const tx = svgNode('text', {
        x: pt.x, y: pt.y + 24 * sc, fill: '#F8F5EE', 'text-anchor': 'middle',
        'font-size': Math.round(15 * sc), 'font-weight': '600',
        'font-family': '"Noto Sans SC", sans-serif',
      }, g);
      tx.textContent = pt.label;
      return { g, ring, pt, tAt: [4.20, 6.90, 8.80, 10.65][i] };
    });

    // 工具函数：在 canvas 上带焦距覆盖绘制视频或图片
    function paintCover(src, zoom = 1, dx = 0, dy = 0, fx = 0.5, fy = 0.5, alpha = 1) {
      const sw = src.videoWidth || src.naturalWidth || src.width || W;
      const sh = src.videoHeight || src.naturalHeight || src.height || H;
      const scale = Math.max(W / sw, H / sh) * zoom;
      const dw = sw * scale, dh = sh * scale;
      bctx.save();
      bctx.globalAlpha = alpha;
      bctx.drawImage(src, (W - dw) * fx + dx, (H - dh) * fy + dy, dw, dh);
      bctx.restore();
    }

    // 工具函数：细雨与鎏金微尘粒子 + 变形宽银幕水平眩光
    function drawAtmosphere(t, rainAmt = 0.5, goldAmt = 0.65, flareColor = '226,192,125', flareY = 0.32, flareAlpha = 0.22) {
      bctx.save();
      if (rainAmt > 0.01) {
        bctx.strokeStyle = `rgba(210,226,255,${0.22 * rainAmt})`;
        bctx.lineWidth = Math.max(1, 1.15 * sc);
        for (const r of rain) {
          const y = ((r.y + t * r.sp) % 1.15 - 0.08) * H;
          const x = ((r.x - t * r.sp * 0.12) % 1 + 1) % 1 * W;
          bctx.globalAlpha = r.a * rainAmt;
          bctx.beginPath();
          bctx.moveTo(x, y);
          bctx.lineTo(x - r.len * 0.14 * sc, y + r.len * sc);
          bctx.stroke();
        }
      }
      if (goldAmt > 0.01) {
        for (const p of dust) {
          const x = ((p.x + p.vx * t) % 1 + 1) % 1 * W;
          const y = ((p.y + p.vy * t) % 1 + 1) % 1 * H;
          const tw = 0.35 + 0.65 * Math.sin(t * 2.4 + p.ph) ** 2;
          bctx.globalAlpha = tw * goldAmt * 0.58;
          bctx.fillStyle = p.gold ? '#F4D896' : '#F43F5E';
          bctx.beginPath();
          bctx.arc(x, y, p.r * sc, 0, TAU);
          bctx.fill();
        }
      }
      if (flareAlpha > 0.01) {
        const fy = H * flareY;
        const grad = bctx.createLinearGradient(0, fy, W, fy);
        grad.addColorStop(0, `rgba(${flareColor},0)`);
        grad.addColorStop(0.28, `rgba(${flareColor},${flareAlpha * 0.4})`);
        grad.addColorStop(0.5, `rgba(255,248,232,${flareAlpha})`);
        grad.addColorStop(0.72, `rgba(${flareColor},${flareAlpha * 0.4})`);
        grad.addColorStop(1, `rgba(${flareColor},0)`);
        bctx.globalCompositeOperation = 'screen';
        bctx.fillStyle = grad;
        bctx.fillRect(0, fy - 2.2 * sc, W, 4.4 * sc);
      }
      bctx.restore();
    }

    // 工具函数：斜向鎏金/猩红光刃转场
    function drawBlade(p, color = '#E2C07D') {
      if (p <= 0 || p >= 1) return;
      const ep = eOutCubic(p);
      const x = lerp(-W * 0.25, W * 1.25, ep);
      const fade = Math.sin(p * Math.PI);
      bctx.save();
      bctx.globalCompositeOperation = 'screen';
      const g = bctx.createLinearGradient(x - 160 * sc, 0, x + 160 * sc, 0);
      g.addColorStop(0, 'rgba(0,0,0,0)');
      g.addColorStop(0.45, color);
      g.addColorStop(0.5, '#FFFFFF');
      g.addColorStop(0.55, color);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      bctx.globalAlpha = fade * 0.92;
      bctx.transform(1, 0, -0.24, 1, 0, 0);
      bctx.fillStyle = g;
      bctx.fillRect(x - 160 * sc, 0, 320 * sc, H);
      bctx.restore();
    }

    return {
      sc, vOpen, flashImgs, cast, scenes, imgPoster,
      bctx, barTop, barBot, topHud, hudClock,
      act1Layer, act1Timer, act1Hook, act1Eyebrow, act1Rule,
      act2Layer, cardBox, cardIdx, cardTag, cardName, cardEn, cardBar, cardRole, cardQuote,
      voBar, voText,
      act3Layer, sceneChip, sceneCodeEl, sceneSpeakerEl, subCard, subZh, subEn,
      act5Layer, posterTitle, posterFoot, posterTop, posterCta,
      gFrame, gWeb, webEdges, webNodes,
      paintCover, drawAtmosphere, drawBlade,
    };
  },

  async draw(ctx, t, s, f) {
    const { sc, bctx } = s;
    bctx.fillStyle = '#05060a';
    bctx.fillRect(0, 0, W, H);

    // 宽银幕黑边动态呼吸（横屏 0.0-0.75s 拉开，Act 5 稍微释放画幅；竖屏极细暗边）
    const barH = LAND
      ? (t < 0.75
          ? lerp(H * 0.38, H * 0.075, eOutCubic(t / 0.75))
          : (t >= 24.8 ? lerp(H * 0.075, H * 0.028, smooth(24.8, 25.5, t)) : H * 0.075))
      : 0;
    s.barTop.style.height = `${Math.round(barH)}px`;
    s.barBot.style.height = `${Math.round(barH)}px`;
    s.barTop.style.display = LAND ? 'block' : 'none';
    s.barBot.style.display = LAND ? 'block' : 'none';

    // 顶部实时时间码（落版海报幕柔和淡出）
    s.topHud.style.opacity = String(1 - smooth(24.5, 24.95, t));
    if (t < 24.8) {
      const secLeft = Math.min(59, 55 + Math.floor(t / 5.0));
      const ms = Math.floor((t * 100) % 100).toString().padStart(2, '0');
      s.hudClock.textContent = `THE GILDED GAMBIT // 23:59:${String(secLeft).padStart(2, '0')}.${ms}`;
    } else {
      s.hudClock.textContent = 'THE GILDED GAMBIT // 00:00:00';
    }

    // 复位所有幕次显示状态
    s.act1Layer.style.opacity = '0';
    s.act2Layer.style.opacity = '0';
    s.act3Layer.style.opacity = '0';
    s.act5Layer.style.opacity = '0';
    s.gWeb.setAttribute('opacity', '0');

    // =========================================================================
    // ACT 1 (0.00 - 4.20s): 暴雨摩天楼推进 + 零点倒计时 + 悬念开场
    // =========================================================================
    if (t < 4.20) {
      const p = t / 4.20;
      const elVid = await videoAt(s.vOpen, t, { speed: 1.0, mode: 'clamp' });
      s.paintCover(elVid, lerp(1.02, 1.11, eInOutCubic(p)), 0, 0, 0.5, 0.45, 1);

      // 暗金影调压暗，突出中央零点倒计时与钩子大字
      const ov = bctx.createRadialGradient(W * 0.5, H * 0.48, SHORT * 0.1, W * 0.5, H * 0.5, LONG * 0.68);
      ov.addColorStop(0, 'rgba(5,7,14,0.34)');
      ov.addColorStop(1, 'rgba(3,4,8,0.82)');
      bctx.fillStyle = ov;
      bctx.fillRect(0, 0, W, H);

      s.drawAtmosphere(t, 0.85, 0.55, '226,192,125', 0.46, 0.28 * smooth(0.3, 1.2, t));

      // 倒计时跳秒：23:59:55 -> 56 -> 57 -> 58 -> 59
      const sec = 55 + Math.min(4, Math.floor(t * 1.05));
      const frac = (t * 1.05) % 1;
      const pulse = 1 + 0.045 * Math.exp(-frac * 9);
      s.act1Timer.textContent = `23:59:${sec}`;
      s.act1Timer.style.transform = `scale(${pulse.toFixed(4)})`;

      const fadeIn = smooth(0.15, 0.85, t);
      const fadeOut = 1 - smooth(3.85, 4.18, t);
      s.act1Layer.style.opacity = String((fadeIn * fadeOut).toFixed(3));
      const hookP = smooth(0.55, 1.30, t);
      s.act1Hook.style.opacity = String(hookP.toFixed(3));
      s.act1Hook.style.transform = `translateY(${((1 - hookP) * 22 * sc).toFixed(1)}px)`;
      s.act1Rule.style.transform = `scaleX(${smooth(0.35, 1.15, t).toFixed(3)})`;

      // 结尾金刃劈向 Act 2
      if (t > 3.92) s.drawBlade((t - 3.92) / 0.28, '#E2C07D');
    }

    // =========================================================================
    // ACT 2 (4.20 - 12.60s): 四维双面人物图鉴 + 沈清晏首尾帧一镜换装 + SVG 关系网
    // =========================================================================
    else if (t < 12.60) {
      const c = s.cast.find(x => t >= x.t0 && t < x.t1) || s.cast[s.cast.length - 1];
      const lt = t - c.t0;
      const dur = c.t1 - c.t0;
      const p = clamp(lt / dur);

      const elVid = await videoAt(c.vid, lt, { speed: c.speed, mode: 'clamp' });
      const zoom = lerp(1.03, 1.10, eOutCubic(p));
      // 横屏略偏右留出左侧杂志排版负空间；竖屏居中保人脸
      const fx = LAND ? (c.id === 'A' ? 0.56 : 0.58) : 0.50;
      s.paintCover(elVid, zoom, 0, 0, fx, c.fy, 1);

      // 侧向/底部电影暗渐变托住破框人物档案卡
      const mg = LAND
        ? bctx.createLinearGradient(0, 0, W * 0.62, 0)
        : bctx.createLinearGradient(0, H * 0.45, 0, H);
      mg.addColorStop(0, LAND ? 'rgba(4,5,10,0.86)' : 'rgba(4,5,10,0.0)');
      mg.addColorStop(LAND ? 0.58 : 0.55, LAND ? 'rgba(4,5,10,0.42)' : 'rgba(4,5,10,0.72)');
      mg.addColorStop(1, LAND ? 'rgba(4,5,10,0.0)' : 'rgba(4,5,10,0.92)');
      bctx.fillStyle = mg;
      bctx.fillRect(0, 0, W, H);

      s.drawAtmosphere(t, 0.35, 0.72, c.accentRgb, 0.26, 0.22);

      // 沈清晏白西装->黑礼服变身瞬间（约 t = 5.20s）：金刃光刀掠过 + 身份牌由白昼翻转为暗夜！
      const isNightA = c.id === 'A' && lt >= 1.05;
      if (c.id === 'A' && lt > 0.86 && lt < 1.30) {
        s.drawBlade((lt - 0.86) / 0.44, '#E2C07D');
      }

      // 更新人物档案卡内容与动效
      const enter = eOutExpo(clamp(lt / 0.42));
      const exit = 1 - smooth(dur - 0.16, dur, lt);
      s.act2Layer.style.opacity = String((enter * exit).toFixed(3));
      s.cardBox.style.transform = `translateX(${((1 - enter) * -46 * sc).toFixed(1)}px)`;

      s.cardIdx.textContent = c.idx;
      s.cardIdx.style.background = c.accent;
      s.cardIdx.style.borderColor = c.accent;
      s.cardTag.textContent = c.id === 'A' ? (isNightA ? '暗夜翻转 · NIGHT' : '白昼秩序 · DAY') : c.tag;
      s.cardTag.style.color = c.accent;
      s.cardName.textContent = c.name;
      s.cardEn.textContent = c.en;
      s.cardBar.style.background = c.accent;
      s.cardBar.style.width = `${Math.round(140 * enter * sc)}px`;
      s.cardRole.style.borderLeftColor = c.accent;
      s.cardRole.textContent = c.id === 'A'
        ? (isNightA ? c.roleNight : c.roleDay)
        : `${c.roleDay}  /  ${c.roleNight}`;
      s.cardQuote.textContent = c.quote;

      // 更新 SVG 动态关系网（节点依次点亮 + 红金关系连线实时拉丝！）
      const webFade = smooth(4.35, 4.75, t) * (1 - smooth(12.25, 12.58, t));
      s.gWeb.setAttribute('opacity', webFade.toFixed(3));
      s.webNodes.forEach(n => {
        const active = t >= n.tAt;
        const curr = c.idx === n.pt.label.slice(0, 2);
        n.g.setAttribute('opacity', active ? '1' : '0.26');
        n.ring.setAttribute('r', String(((curr ? 12 + 3 * Math.sin(t * 7) : 9) * sc).toFixed(1)));
        n.ring.setAttribute('opacity', curr ? '0.95' : (active ? '0.55' : '0.2'));
      });
      s.webEdges.forEach(e => {
        const ep = eOutCubic(clamp((t - e.tAt) / 0.55));
        e.ln.setAttribute('stroke-dashoffset', String((e.len * (1 - ep)).toFixed(1)));
        if (e.lbl) e.lbl.setAttribute('opacity', smooth(0.45, 0.95, ep).toFixed(3));
      });

      // 角色间凌厉切镜光刃
      if (lt < 0.24) s.drawBlade(lt / 0.24, c.accent);
    }

    // =========================================================================
    // ACT 3 (12.60 - 23.80s): 三段 Grok 1.5 1:1 原生中文口型同步剧情片段
    // =========================================================================
    else if (t < 23.80) {
      const scObj = s.scenes.find(x => t >= x.t0 && t < x.t1) || s.scenes[s.scenes.length - 1];
      const lt = t - scObj.t0;
      const dur = scObj.t1 - scObj.t0;
      const p = clamp(lt / dur);

      const elVid = await videoAt(scObj.vid, lt, { speed: scObj.speed, mode: 'clamp' });
      // 极稳电影缓推（保证人脸特写呼吸感与口型清晰度）
      const zoom = lerp(1.01, 1.055, p);
      s.paintCover(elVid, zoom, 0, 0, 0.5, scObj.fy, 1);

      // 底部细腻暗影托住双语电影字幕 + 轻微角色情绪色边晕
      const bgBot = bctx.createLinearGradient(0, H * 0.62, 0, H);
      bgBot.addColorStop(0, 'rgba(4,5,10,0)');
      bgBot.addColorStop(1, 'rgba(4,5,10,0.82)');
      bctx.fillStyle = bgBot;
      bctx.fillRect(0, H * 0.62, W, H * 0.38);

      // 角色专属极细情绪色光晕（左上与底部边缘轻染，零干扰人脸）
      bctx.save();
      const rim = bctx.createRadialGradient(W * 0.5, H * 0.5, SHORT * 0.35, W * 0.5, H * 0.5, LONG * 0.66);
      rim.addColorStop(0, 'rgba(0,0,0,0)');
      rim.addColorStop(1, `rgba(${scObj.accentRgb},0.16)`);
      bctx.fillStyle = rim;
      bctx.fillRect(0, 0, W, H);
      bctx.restore();

      // 林微澜按下加密密钥咔哒声一瞬（t ≈ 16.70s）：冷蓝安防扫描线掠过
      if (scObj.who === '林微澜' && lt > 0.18 && lt < 0.72) {
        const sp = (lt - 0.18) / 0.54;
        const sy = lerp(H * 0.12, H * 0.88, sp);
        bctx.save();
        bctx.globalCompositeOperation = 'screen';
        bctx.fillStyle = `rgba(125,211,252,${0.32 * Math.sin(sp * Math.PI)})`;
        bctx.fillRect(0, sy - 2 * sc, W, 4 * sc);
        bctx.restore();
      }

      // 切镜极短快门闪黑（0.10s 电影硬切呼吸）
      if (lt < 0.11) {
        bctx.fillStyle = `rgba(2,3,6,${(1 - lt / 0.11) * 0.85})`;
        bctx.fillRect(0, 0, W, H);
      }

      // 更新场记牌与 1:1 对白同步字幕
      s.act3Layer.style.opacity = '1';
      s.sceneChip.style.borderLeftColor = scObj.accent;
      s.sceneCodeEl.style.color = scObj.accent;
      s.sceneCodeEl.textContent = scObj.sceneCode;
      s.sceneSpeakerEl.textContent = `${scObj.who} · ${scObj.role}`;

      const subAlpha = smooth(scObj.subT0 - 0.12, scObj.subT0 + 0.12, t) * (1 - smooth(scObj.subT1 - 0.15, scObj.subT1 + 0.12, t));
      s.subCard.style.opacity = String(subAlpha.toFixed(3));
      s.subCard.style.borderTopColor = scObj.accent;
      s.subZh.textContent = scObj.zh;
      s.subEn.textContent = scObj.en;
    }

    // =========================================================================
    // ACT 4 (23.80 - 24.80s): 真相撕裂 4 剧照极速快切 + Silence Drop 白闪收束
    // =========================================================================
    else if (t < 24.80) {
      const lt = t - 23.80;
      const idx = Math.min(3, Math.floor(lt / 0.22));
      const flt = (lt - idx * 0.22) / 0.22;
      const im = s.flashImgs[idx];
      const zoom = lerp(1.18, 1.04, eOutExpo(clamp(flt)));
      const jx = (hash1(f * 13 + idx) - 0.5) * 14 * sc * (1 - clamp(flt));
      s.paintCover(im, zoom, jx, 0, 0.5, 0.26, 1);

      // 戏剧高反差叠红金脉冲 + 斜向光刃
      bctx.save();
      bctx.globalCompositeOperation = 'screen';
      bctx.fillStyle = idx === 3 ? 'rgba(244,63,94,0.22)' : 'rgba(226,192,125,0.16)';
      bctx.fillRect(0, 0, W, H);
      bctx.restore();
      s.drawBlade(clamp(flt * 1.4), idx === 3 ? '#F43F5E' : '#E2C07D');

      // 24.64 - 24.80s 胶片冲印白闪接入终极官方海报
      if (t > 24.62) {
        const wp = smooth(24.62, 24.79, t);
        bctx.fillStyle = `rgba(255,248,234,${wp * 0.94})`;
        bctx.fillRect(0, 0, W, H);
      }
    }

    // =========================================================================
    // ACT 5 (24.80 - 28.00s): 终极四人官方主海报 2.5D 视差 + 动态流光烫金落版
    // =========================================================================
    else {
      const lt = t - 24.80;
      const p = clamp(lt / 3.20);
      // 2.5D 缓慢微拉远展现四人宏大群像
      const zoom = lerp(1.085, 1.015, eOutCubic(p));
      const fy = LAND ? 0.22 : 0.36;
      s.paintCover(s.imgPoster, zoom, 0, 0, 0.5, fy, 1);

      // 上下丝滑黑曜石渐隐托底（绝对不遮挡四张人脸，完美托出巨型剧名与顶部标语）
      const topG = bctx.createLinearGradient(0, 0, 0, H * 0.20);
      topG.addColorStop(0, 'rgba(4,5,10,0.78)');
      topG.addColorStop(1, 'rgba(4,5,10,0)');
      bctx.fillStyle = topG;
      bctx.fillRect(0, 0, W, H * 0.20);

      const botStart = LAND ? H * 0.54 : H * 0.64;
      const botG = bctx.createLinearGradient(0, botStart, 0, H);
      botG.addColorStop(0, 'rgba(4,5,10,0)');
      botG.addColorStop(0.42, 'rgba(4,5,10,0.68)');
      botG.addColorStop(1, 'rgba(3,4,8,0.96)');
      bctx.fillStyle = botG;
      bctx.fillRect(0, botStart, W, H - botStart);

      // 飘浮鎏金与绯红微尘 + 暖金水平镜头眩光
      s.drawAtmosphere(t, 0.12, 0.95, '226,192,125', LAND ? 0.62 : 0.72, 0.34 * smooth(0.1, 0.8, lt));

      // 开屏白闪迅速消散
      if (lt < 0.28) {
        bctx.fillStyle = `rgba(255,248,234,${(1 - lt / 0.28) * 0.90})`;
        bctx.fillRect(0, 0, W, H);
      }

      // 海报文字优雅落位 + 巨型《鎏金暗局》动态金属流光扫过！
      const rev = eOutExpo(clamp(lt / 0.65));
      s.act5Layer.style.opacity = String(rev.toFixed(3));
      s.posterTop.style.transform = `translateY(${((1 - rev) * -18 * sc).toFixed(1)}px)`;
      s.posterFoot.style.transform = `translateY(${((1 - rev) * 32 * sc).toFixed(1)}px)`;
      const shimmerPos = 120 - clamp((lt - 0.25) / 2.2) * 140;
      s.posterTitle.style.backgroundPosition = `${shimmerPos.toFixed(1)}% 0%`;
      const ctaIn = eOutBack(clamp((lt - 0.38) / 0.55));
      s.posterCta.style.opacity = String(clamp((lt - 0.32) / 0.35).toFixed(3));
      s.posterCta.style.transform = `scale(${lerp(0.86, 1.0, ctaIn).toFixed(4)})`;
    }

    // 跨镜 L-cut 预告旁白底字幕（仅 0.35s - 5.95s 显示，与 vo_open 语音同步）
    if (t >= 0.35 && t <= 5.95) {
      let txt = '';
      let a = 0;
      if (t < 3.25) {
        txt = '零点一过，百亿股权易主。';
        a = smooth(0.35, 0.65, t) * (1 - smooth(2.95, 3.25, t));
      } else {
        txt = '今夜赴宴，人人各怀底牌。';
        a = smooth(3.30, 3.60, t) * (1 - smooth(5.65, 5.95, t));
      }
      s.voBar.style.opacity = String(a.toFixed(3));
      s.voText.textContent = txt;
    } else {
      s.voBar.style.opacity = '0';
    }

    // 全局电影暗角（保留 AI 实拍自身细腻胶片质感，避免高噪颗粒浪费视频码率）
    vignette(bctx, 0.40, 0.48, '3,4,8');
  },
});
