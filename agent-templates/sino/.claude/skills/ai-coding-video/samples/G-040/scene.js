// G-040 影视剧片尾曲与滚动演职员表（《鎏金暗局》32s 终章片尾，横竖双画幅独立构图）
// 核心示范：一份结构化 CREDITS_DATA 配置统一驱动「全屏余韵开场 × 黄金分屏主演卡 × 画中画回放与亚像素双列匀速滚动演职员表 × 实时音频频谱与同步双语歌词 × 破晓终章落版」
// 过去在传统后期软件中极繁琐的视频+复杂片尾文字多画幅编排，如今改一行数据即可双画幅精准重渲。

const CREDITS_DATA = {
  drama: {
    zh: '鎏金暗局',
    en: 'THE GILDED GAMBIT',
    ep: 'EPISODE 01 · 终章余韵',
    endLabel: '第一集 完 · 敬请期待下集',
    studio: 'GILDED STUDIO 原创精品微短剧',
  },
  song: {
    title: 'Stay (for this Moment)',
    artist: 'unreal_dm ft. Snowflake',
    license: 'CC BY 3.0 · ccMixter',
  },
  leads: [
    {
      no: '01',
      name: '沈清晏',
      en: 'SHEN QINGYAN',
      role: '领衔主演 · 跨国资本继承人',
      quote: '“在这场百亿棋局里，谁先动情，谁就先输。”',
      vid: 'v01',
      reelTag: 'EPILOGUE 01 · 雨夜顶层',
    },
    {
      no: '02',
      name: '林微澜',
      en: 'LIN WEILAN',
      role: '领衔主演 · 首席合规官',
      quote: '“合上卷宗的那一刻，真相才真正开始发酵。”',
      vid: 'v02',
      reelTag: 'EPILOGUE 02 · 黎明档案',
    },
    {
      no: '03',
      name: '苏 绯',
      en: 'SU FEI',
      role: '特别主演 · 神秘藏家',
      quote: '“敬这场还没落幕的夜，也敬未曾说出口的告别。”',
      vid: 'v03',
      reelTag: 'EPILOGUE 03 · 暮色露台',
    },
    {
      no: '04',
      name: '陆 昭',
      en: 'LU ZHAO',
      role: '特邀主演 · 地下情报掮客',
      quote: '“天快亮了，属于暗夜的筹码该重新洗牌了。”',
      vid: 'v04',
      reelTag: 'EPILOGUE 04 · 破晓天台',
    },
  ],
  // 严格卡点《Stay (for this Moment)》32.0s 片尾母带人声包络
  lyrics: [
    { t0: 0.70, t1: 3.80, en: 'Sweetheart,', zh: '挚爱，请听我说' },
    { t0: 4.10, t1: 7.55, en: 'be with me', zh: '请留在我身旁' },
    { t0: 7.75, t1: 14.35, en: 'standing still...', zh: '让此刻时光悄然停驻' },
    { t0: 14.70, t1: 17.80, en: 'Your color,', zh: '你曾留下的那一抹色彩' },
    { t0: 18.00, t1: 21.60, en: 'wound around me', zh: '依然温柔萦绕在我周身' },
    { t0: 21.75, t1: 24.85, en: 'I will', zh: '纵使长夜漫漫未央' },
    { t0: 24.95, t1: 27.65, en: 'love you...', zh: '我仍会一直爱着你' },
  ],
  crewGroups: [
    {
      en: 'PRINCIPAL CAST',
      zh: '领衔主演',
      rows: [
        ['沈清晏', '数字人主演 · 01'],
        ['林微澜', '数字人主演 · 02'],
        ['苏 绯', '数字人主演 · 03'],
        ['陆 昭', '数字人主演 · 04'],
      ],
    },
    {
      en: 'CREATIVE TEAM',
      zh: '主创团队',
      rows: [
        ['总 导 演', '陈 默'],
        ['联合编剧', '顾知遥 / 沈念初'],
        ['总制片人', '林致远'],
        ['摄影指导', '陆景深'],
        ['美术指导', '苏 晚'],
        ['造型指导', '许知微'],
        ['剪辑与调色', '周予安'],
        ['声音设计', '宋听澜'],
      ],
    },
    {
      en: 'ENDING THEME SONG',
      zh: '片尾主题曲',
      rows: [
        ['片尾主题曲', 'Stay (for this Moment)'],
        ['人声与词曲', 'Snowflake'],
        ['编曲与制作', 'unreal_dm'],
        ['音乐出处', 'ccMixter.org'],
        ['公开许可', 'CC BY 3.0 International'],
      ],
    },
    {
      en: 'CODE CHOREOGRAPHY',
      zh: '代码视觉编排',
      rows: [
        ['编排驱动', 'JSON 数据结构化出片'],
        ['双画幅适配', '16:9 影院版 & 9:16 竖屏版'],
        ['渲染引擎', 'HTML · SVG · Canvas 2D'],
        ['联合出品', 'GILDED STUDIO'],
      ],
    },
  ],
};

// 10 Hz 五频段实测歌曲能量包络（320 帧 × 5 频段，驱动片尾曲实时音频频谱）
const AUDIO_ENV = [[3,2,1,1,1],[15,11,6,8,6],[24,22,11,13,9],[37,30,14,12,9],[44,39,26,14,11],[54,41,18,14,9],[37,91,32,32,77],[41,38,8,13,99],[48,59,19,19,99],[53,53,33,17,66],[99,63,95,51,62],[40,68,99,41,68],[52,70,65,36,71],[60,48,48,27,66],[63,56,90,21,59],[67,58,87,26,49],[63,53,57,18,28],[62,54,34,30,33],[66,44,22,15,16],[48,50,46,99,99],[57,52,21,19,18],[41,36,24,13,8],[19,13,24,17,8],[83,29,25,64,83],[44,65,38,70,56],[41,84,55,54,58],[57,66,77,83,58],[53,51,69,69,55],[55,73,76,58,61],[44,64,93,67,61],[39,65,64,50,48],[36,75,63,32,17],[46,54,28,21,24],[13,72,22,14,9],[15,93,18,19,32],[11,63,13,12,8],[11,37,12,7,5],[18,65,25,24,40],[4,91,15,17,9],[6,84,16,15,6],[4,93,17,12,5],[7,99,11,19,43],[8,77,10,14,5],[9,65,15,16,40],[5,75,22,16,17],[22,69,18,37,40],[34,48,41,61,75],[48,94,41,51,77],[38,95,33,39,66],[37,88,27,43,61],[50,99,29,30,54],[50,96,29,31,54],[50,99,19,27,32],[47,74,16,16,15],[40,54,48,99,99],[39,53,29,32,34],[50,56,26,18,14],[42,64,24,13,12],[41,93,35,15,10],[49,81,40,17,17],[47,60,18,34,44],[51,67,37,33,57],[59,76,40,21,35],[99,69,26,60,74],[69,66,41,47,27],[80,77,38,37,24],[73,54,40,32,15],[74,40,90,29,16],[72,53,70,34,75],[66,61,54,28,81],[64,68,82,30,87],[63,68,51,29,78],[58,58,79,53,99],[52,45,77,24,64],[44,47,37,13,30],[46,46,16,8,14],[48,46,20,24,65],[46,63,15,7,7],[44,59,15,6,5],[22,18,12,7,99],[9,20,13,11,99],[99,28,47,40,99],[48,57,66,40,58],[48,47,97,62,62],[51,77,60,99,65],[44,90,99,99,70],[49,64,71,79,66],[53,57,56,75,59],[53,48,83,88,57],[60,43,92,81,52],[72,48,99,49,45],[66,35,45,32,21],[19,30,64,26,14],[12,37,47,17,8],[67,52,31,24,38],[50,50,55,24,50],[38,70,31,31,59],[50,63,69,58,66],[99,60,57,55,68],[47,72,50,42,74],[49,62,45,47,70],[41,64,43,30,60],[40,55,46,21,25],[27,63,19,16,12],[9,80,12,13,8],[14,99,12,10,12],[6,67,12,10,6],[27,95,36,60,72],[9,96,21,23,16],[6,93,15,13,8],[6,89,15,18,10],[6,86,14,11,3],[7,87,11,13,10],[6,74,8,11,20],[18,90,22,15,64],[9,73,19,16,99],[72,95,45,44,57],[55,71,41,34,46],[47,99,60,32,39],[49,71,53,34,28],[47,63,42,43,26],[41,73,50,33,20],[39,71,44,43,14],[41,89,33,22,15],[38,82,23,19,9],[50,79,24,37,42],[48,67,27,15,11],[50,63,25,16,67],[47,71,18,17,99],[99,76,12,16,58],[51,88,17,14,42],[45,88,26,22,61],[42,82,44,34,63],[38,96,37,47,45],[67,55,81,68,54],[67,71,42,47,40],[76,72,37,29,34],[74,50,34,24,28],[71,73,33,25,23],[70,66,33,22,12],[67,60,23,18,23],[62,62,18,21,18],[65,41,19,35,58],[30,31,22,39,45],[55,26,17,51,59],[44,41,15,14,16],[48,61,15,18,54],[51,89,26,23,41],[46,74,45,23,24],[42,66,21,32,66],[18,28,32,16,14],[99,35,27,74,76],[70,64,38,74,81],[74,64,78,99,50],[66,69,98,99,44],[64,56,99,99,48],[63,51,69,99,42],[62,53,75,99,44],[56,32,99,75,47],[58,44,99,96,43],[46,97,99,99,74],[50,58,99,76,45],[49,35,99,45,50],[49,48,74,37,43],[51,88,71,26,41],[54,57,80,49,64],[53,62,74,45,59],[38,70,98,61,74],[7,40,94,67,59],[97,53,99,64,51],[55,42,99,59,56],[62,57,63,54,52],[74,47,72,57,39],[65,45,70,47,33],[55,44,41,29,21],[52,39,30,19,10],[61,37,22,10,9],[61,30,16,9,5],[72,57,21,27,35],[51,34,17,31,39],[55,26,17,42,46],[53,37,12,36,32],[22,27,11,36,61],[37,41,15,44,52],[42,38,12,18,38],[42,78,35,16,23],[47,51,21,19,31],[42,73,47,63,86],[45,67,79,64,99],[37,70,38,47,99],[36,99,46,40,73],[36,99,58,37,48],[52,99,43,35,29],[48,93,29,21,28],[49,87,37,21,15],[36,73,44,44,73],[24,68,38,27,29],[41,85,40,21,13],[39,71,53,23,13],[42,81,38,31,7],[37,61,89,49,39],[44,59,44,64,75],[19,51,33,41,82],[59,41,38,69,74],[99,76,49,55,59],[63,83,49,42,34],[80,99,43,30,28],[70,92,41,29,87],[71,71,43,16,19],[69,96,28,30,61],[63,76,29,31,61],[68,75,36,21,70],[62,64,27,16,70],[48,61,22,51,95],[60,71,24,18,56],[62,69,18,20,50],[62,40,15,10,15],[59,48,9,14,23],[59,59,7,31,64],[55,51,9,40,98],[49,79,18,19,36],[60,83,14,11,16],[88,50,74,89,71],[67,44,67,99,63],[62,48,75,86,61],[59,49,99,99,59],[59,48,83,97,65],[62,51,85,99,69],[60,55,99,91,68],[59,74,64,67,82],[59,38,85,42,91],[51,56,66,49,84],[64,40,48,29,65],[64,33,50,44,52],[43,42,60,20,22],[99,88,46,28,22],[36,71,60,28,70],[46,73,75,28,60],[43,83,87,41,67],[40,81,63,33,69],[67,45,84,53,64],[53,57,83,49,68],[72,68,81,38,64],[66,69,86,45,63],[64,82,61,38,52],[64,59,64,35,52],[64,64,46,20,33],[40,50,25,25,36],[25,56,30,99,99],[9,84,23,22,27],[6,96,18,38,58],[5,93,15,44,89],[7,95,16,36,88],[6,97,10,44,99],[7,98,10,41,87],[10,99,13,17,31],[9,54,21,15,21],[99,99,37,56,61],[40,54,49,65,61],[43,78,50,58,63],[40,99,51,43,65],[37,99,52,31,58],[52,96,36,25,32],[48,56,20,31,80],[50,58,17,30,66],[45,58,17,17,14],[19,81,46,62,78],[29,67,28,23,23],[30,69,30,15,12],[31,74,21,17,49],[45,99,23,19,62],[49,99,22,17,59],[47,74,15,22,48],[48,83,20,14,54],[46,58,24,18,52],[99,54,46,33,60],[84,70,47,48,91],[99,31,16,14,18],[98,25,12,8,8],[99,41,11,14,12],[92,27,9,10,7],[67,33,25,22,29],[58,40,23,18,10],[47,44,29,33,39],[61,56,27,27,17],[99,49,25,29,17],[40,78,58,48,35],[43,57,51,37,26],[52,55,67,34,24],[51,49,38,21,26],[38,34,30,21,25],[39,38,30,17,21],[43,27,22,22,22],[40,21,23,17,17],[39,18,18,15,18],[32,14,18,12,15],[23,13,20,11,17],[30,22,23,11,15],[27,25,18,11,16],[25,16,17,7,14],[26,18,11,7,14],[24,25,12,6,11],[30,23,8,8,10],[28,18,6,6,7],[25,16,5,4,5],[27,15,4,3,4],[25,14,5,3,3],[24,12,4,3,2],[25,10,4,2,1],[23,8,4,2,1],[20,6,3,1,1],[19,6,2,1,1],[16,7,2,1,0],[14,4,2,1,0],[12,4,1,0,0],[10,4,1,0,0],[7,3,1,0,0],[6,2,0,0,0],[3,1,0,0,0],[1,1,0,0,0]];

scene({
  id: 'G-040',
  name: '影视剧片尾曲与滚动演职员表',
  dur: 32.0,
  still: 18.8,
  dom: true,
  text: '鎏金暗局终章余韵第一集完敬请期待下集片尾主题曲领衔主演沈清晏林微澜苏绯陆昭总导演联合编剧摄影指导美术指导代码视觉编排公开许可挚爱请听我说留在我身旁时光停驻色彩萦绕长夜未央一直爱着你',

  async init() {
    const [v01_16, v02_16, v03_16, v04_16, v05_16] = await Promise.all([
      loadVideo('ep_01_16.mp4'),
      loadVideo('ep_02_16.mp4'),
      loadVideo('ep_03_16.mp4'),
      loadVideo('ep_04_16.mp4'),
      loadVideo('ep_05_16.mp4'),
    ]);
    let vids, reelVids;
    if (LAND) {
      vids = { v01: v01_16, v02: v02_16, v03: v03_16, v04: v04_16, v05: v05_16 };
      reelVids = vids;
    } else {
      const [v01_9, v02_9, v03_9, v04_9, v05_9] = await Promise.all([
        loadVideo('ep_01_9.mp4'),
        loadVideo('ep_02_9.mp4'),
        loadVideo('ep_03_9.mp4'),
        loadVideo('ep_04_9.mp4'),
        loadVideo('ep_05_9.mp4'),
      ]);
      vids = { v01: v01_9, v02: v02_9, v03: v03_9, v04: v04_9, v05: v05_9 };
      // 竖屏 Act 3 的 16:9 电影回放窗直接调用横屏原生 1080p 素材，获得零裁切完整电影构图
      reelVids = { v01: v01_16, v02: v02_16, v03: v03_16, v04: v04_16, v05: v05_16 };
    }

    const sc = LAND ? W / 1920 : W / 1080;
    const smooth = (a, b, x) => {
      const p = clamp((x - a) / (b - a), 0, 1);
      return p * p * (3 - 2 * p);
    };

    STAGE.innerHTML = '';
    STAGE.style.background = '#05060a';
    STAGE.style.fontFamily = '"Noto Sans SC", sans-serif';
    STAGE.style.color = '#f5eedc';
    STAGE.style.overflow = 'hidden';

    // === 1. 主视频与氛围 Canvas 层 ===
    const bgCan = el('canvas', {
      width: String(W),
      height: String(H),
      style: { position: 'absolute', inset: '0', width: '100%', height: '100%', zIndex: '1' },
    });
    const bctx = bgCan.getContext('2d');

    // 视频窗装饰标签（随视频窗位置同步联动）
    const vpTag = el('div', {
      style: {
        position: 'absolute',
        zIndex: '12',
        padding: `${Math.round(5 * sc)}px ${Math.round(12 * sc)}px`,
        background: 'rgba(6,8,14,0.78)',
        border: '1px solid rgba(226,192,125,0.34)',
        borderRadius: `${Math.round(4 * sc)}px`,
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round(13 * sc)}px`,
        letterSpacing: '0.16em',
        color: '#e2c07d',
        opacity: '0',
        pointerEvents: 'none',
      },
    }, STAGE, 'EPILOGUE 01 · 雨夜顶层');

    const vpTime = el('div', {
      style: {
        position: 'absolute',
        zIndex: '12',
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round(13 * sc)}px`,
        letterSpacing: '0.14em',
        color: 'rgba(226,192,125,0.82)',
        textShadow: '0 2px 10px rgba(0,0,0,0.9)',
        opacity: '0',
        pointerEvents: 'none',
      },
    }, STAGE, '00:00:00');

    // === 2. Act 1（0.0–6.0s）：全屏余韵开场片名 + 悬浮实时频谱片尾曲卡 ===
    const act1Layer = el('div', {
      style: {
        position: 'absolute', inset: '0', zIndex: '18', pointerEvents: 'none',
      },
    });
    const a1TitleBox = el('div', {
      style: LAND ? {
        position: 'absolute',
        right: `${Math.round(92 * sc)}px`,
        top: `${Math.round(308 * sc)}px`,
        width: `${Math.round(640 * sc)}px`,
        textAlign: 'right',
      } : {
        position: 'absolute',
        left: `${Math.round(56 * sc)}px`,
        right: `${Math.round(56 * sc)}px`,
        bottom: `${Math.round(448 * sc)}px`,
        textAlign: 'center',
      },
    }, act1Layer);
    const a1Eyebrow = el('div', {
      style: {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round((LAND ? 17 : 19) * sc)}px`,
        letterSpacing: '0.32em',
        color: '#e2c07d',
        textShadow: '0 2px 16px rgba(0,0,0,0.9)',
      },
    }, a1TitleBox, CREDITS_DATA.drama.ep);
    const a1Main = el('div', {
      style: {
        fontFamily: '"Noto Serif SC", serif',
        fontSize: `${Math.round((LAND ? 88 : 82) * sc)}px`,
        fontWeight: '900',
        lineHeight: '1.12',
        marginTop: `${Math.round(14 * sc)}px`,
        letterSpacing: '0.22em',
        background: 'linear-gradient(115deg, #f8edd1 0%, #e5be6d 45%, #fff7e2 68%, #c99742 100%)',
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        filter: 'drop-shadow(0 8px 28px rgba(0,0,0,0.88))',
      },
    }, a1TitleBox, CREDITS_DATA.drama.zh);
    const a1Rule = el('div', {
      style: {
        height: `${Math.max(1, Math.round(1.5 * sc))}px`,
        width: '100%',
        margin: `${Math.round(18 * sc)}px 0 ${Math.round(14 * sc)}px`,
        background: LAND
          ? 'linear-gradient(90deg, rgba(226,192,125,0), rgba(226,192,125,0.85))'
          : 'linear-gradient(90deg, rgba(226,192,125,0), rgba(226,192,125,0.85), rgba(226,192,125,0))',
        transformOrigin: LAND ? 'right center' : 'center center',
      },
    }, a1TitleBox);
    const a1En = el('div', {
      style: {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round((LAND ? 19 : 20) * sc)}px`,
        letterSpacing: '0.42em',
        color: 'rgba(245,238,220,0.88)',
        textShadow: '0 2px 14px rgba(0,0,0,0.9)',
      },
    }, a1TitleBox, CREDITS_DATA.drama.en);

    // 实时音频频谱工具函数（创建 5 柱香槟金 SVG 频谱）
    function makeSpectrum(parent, wPx, hPx) {
      const svg = el('svg:svg', {
        viewBox: '0 0 40 24',
        style: { width: `${Math.round(wPx * sc)}px`, height: `${Math.round(hPx * sc)}px`, flexShrink: '0' },
      }, parent);
      const bars = [];
      for (let i = 0; i < 5; i++) {
        bars.push(el('svg:rect', {
          x: String(2 + i * 8), y: '10', width: '4.5', height: '12', rx: '2',
          fill: i === 2 ? '#fff2cc' : '#e2c07d',
        }, svg));
      }
      return bars;
    }

    // Act 1 悬浮片尾曲信息卡
    const a1SongCard = el('div', {
      style: LAND ? {
        position: 'absolute',
        left: `${Math.round(72 * sc)}px`,
        bottom: `${Math.round(118 * sc)}px`,
        display: 'flex', alignItems: 'center', gap: `${Math.round(16 * sc)}px`,
        padding: `${Math.round(14 * sc)}px ${Math.round(22 * sc)}px`,
        background: 'rgba(7,9,16,0.84)',
        border: '1px solid rgba(226,192,125,0.34)',
        borderLeft: `${Math.round(3 * sc)}px solid #e2c07d`,
        borderRadius: `${Math.round(6 * sc)}px`,
      } : {
        position: 'absolute',
        left: `${Math.round(64 * sc)}px`,
        right: `${Math.round(64 * sc)}px`,
        bottom: `${Math.round(268 * sc)}px`,
        display: 'flex', alignItems: 'center', justifyContent: 'center', gap: `${Math.round(16 * sc)}px`,
        padding: `${Math.round(14 * sc)}px ${Math.round(22 * sc)}px`,
        background: 'rgba(7,9,16,0.84)',
        border: '1px solid rgba(226,192,125,0.34)',
        borderRadius: `${Math.round(8 * sc)}px`,
      },
    }, act1Layer);
    const a1Bars = makeSpectrum(a1SongCard, 44, 26);
    const a1SongTxt = el('div', {}, a1SongCard);
    el('div', {
      style: {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round(13 * sc)}px`,
        letterSpacing: '0.18em',
        color: '#e2c07d',
      },
    }, a1SongTxt, 'ENDING THEME · 片尾主题曲');
    el('div', {
      style: {
        fontSize: `${Math.round((LAND ? 21 : 22) * sc)}px`,
        fontWeight: '700',
        color: '#f8f2e4',
        marginTop: `${Math.round(3 * sc)}px`,
      },
    }, a1SongTxt, `《${CREDITS_DATA.song.title}》 · ${CREDITS_DATA.song.artist}`);

    // === 3. Act 2（6.0–14.8s）：黄金分屏领衔主演群像卡 ===
    const act2Layer = el('div', {
      style: LAND ? {
        position: 'absolute',
        left: `${Math.round(1176 * sc)}px`,
        right: `${Math.round(72 * sc)}px`,
        top: `${Math.round(122 * sc)}px`,
        height: `${Math.round(660 * sc)}px`,
        display: 'flex', flexDirection: 'column', justifyContent: 'center',
        zIndex: '18', opacity: '0', pointerEvents: 'none',
      } : {
        position: 'absolute',
        left: `${Math.round(56 * sc)}px`,
        right: `${Math.round(56 * sc)}px`,
        top: `${Math.round(1018 * sc)}px`,
        height: `${Math.round(556 * sc)}px`,
        display: 'flex', flexDirection: 'column', justifyContent: 'center',
        zIndex: '18', opacity: '0', pointerEvents: 'none',
      },
    });
    const a2Panel = el('div', {
      style: {
        padding: `${Math.round((LAND ? 40 : 34) * sc)}px ${Math.round((LAND ? 38 : 34) * sc)}px`,
        background: 'linear-gradient(155deg, rgba(16,18,28,0.92), rgba(8,10,16,0.96))',
        border: '1px solid rgba(226,192,125,0.28)',
        borderTop: `${Math.round(2.5 * sc)}px solid #e2c07d`,
        borderRadius: `${Math.round(8 * sc)}px`,
        boxShadow: '0 24px 60px rgba(0,0,0,0.65)',
      },
    }, act2Layer);
    const a2Header = el('div', {
      style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' },
    }, a2Panel);
    el('div', {
      style: {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round(15 * sc)}px`,
        letterSpacing: '0.24em',
        color: '#e2c07d',
        fontWeight: '700',
      },
    }, a2Header, 'PRINCIPAL CAST · 领衔主演');
    const a2Idx = el('div', {
      style: {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round(16 * sc)}px`,
        letterSpacing: '0.14em',
        color: 'rgba(245,238,220,0.7)',
      },
    }, a2Header, '01 / 04');

    const a2Role = el('div', {
      style: {
        display: 'inline-block',
        marginTop: `${Math.round(24 * sc)}px`,
        padding: `${Math.round(6 * sc)}px ${Math.round(14 * sc)}px`,
        background: 'rgba(226,192,125,0.12)',
        border: '1px solid rgba(226,192,125,0.36)',
        borderRadius: `${Math.round(4 * sc)}px`,
        fontSize: `${Math.round((LAND ? 17 : 19) * sc)}px`,
        color: '#f3d9a4',
        letterSpacing: '0.08em',
      },
    }, a2Panel, '');
    const a2Name = el('div', {
      style: {
        fontFamily: '"Noto Serif SC", serif',
        fontSize: `${Math.round((LAND ? 68 : 66) * sc)}px`,
        fontWeight: '900',
        letterSpacing: '0.18em',
        color: '#fffaf0',
        marginTop: `${Math.round(18 * sc)}px`,
        lineHeight: '1.1',
      },
    }, a2Panel, '');
    const a2En = el('div', {
      style: {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round(17 * sc)}px`,
        letterSpacing: '0.32em',
        color: '#cfa963',
        marginTop: `${Math.round(8 * sc)}px`,
      },
    }, a2Panel, '');
    const a2Line = el('div', {
      style: {
        height: '1px',
        width: '100%',
        margin: `${Math.round(24 * sc)}px 0 ${Math.round(20 * sc)}px`,
        background: 'linear-gradient(90deg, rgba(226,192,125,0.65), rgba(226,192,125,0.08))',
      },
    }, a2Panel);
    const a2Quote = el('div', {
      style: {
        fontFamily: '"Noto Serif SC", serif',
        fontSize: `${Math.round((LAND ? 23 : 25) * sc)}px`,
        lineHeight: '1.65',
        color: 'rgba(245,238,220,0.9)',
        letterSpacing: '0.04em',
        minHeight: `${Math.round((LAND ? 76 : 84) * sc)}px`,
      },
    }, a2Panel, '');
    // 4 段主演切换进度轨
    const a2Rail = el('div', {
      style: { display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: `${Math.round(10 * sc)}px`, marginTop: `${Math.round(24 * sc)}px` },
    }, a2Panel);
    const a2Dots = CREDITS_DATA.leads.map(() => el('div', {
      style: { height: `${Math.round(3.5 * sc)}px`, borderRadius: '999px', background: 'rgba(255,255,255,0.16)' },
    }, a2Rail));

    // === 4. Act 3（14.8–26.0s）：画中画余韵窗下方歌词台 + 右侧/下方天鹅绒遮罩双列匀速滚动演职员表 ===
    const act3Layer = el('div', {
      style: { position: 'absolute', inset: '0', zIndex: '18', opacity: '0', pointerEvents: 'none' },
    });

    // Act 3 专属同步歌词与片尾曲控制台（横屏居左下，竖屏居中腰带）
    const a3MusicBox = el('div', {
      style: LAND ? {
        position: 'absolute',
        left: `${Math.round(72 * sc)}px`,
        top: `${Math.round(594 * sc)}px`,
        width: `${Math.round(728 * sc)}px`,
        height: `${Math.round(350 * sc)}px`,
        padding: `${Math.round(28 * sc)}px ${Math.round(30 * sc)}px`,
        background: 'linear-gradient(155deg, rgba(14,16,26,0.92), rgba(7,8,14,0.96))',
        border: '1px solid rgba(226,192,125,0.26)',
        borderRadius: `${Math.round(8 * sc)}px`,
        display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
      } : {
        position: 'absolute',
        left: `${Math.round(56 * sc)}px`,
        right: `${Math.round(56 * sc)}px`,
        top: `${Math.round(686 * sc)}px`,
        height: `${Math.round(176 * sc)}px`,
        padding: `${Math.round(18 * sc)}px ${Math.round(26 * sc)}px`,
        background: 'linear-gradient(155deg, rgba(14,16,26,0.92), rgba(7,8,14,0.96))',
        border: '1px solid rgba(226,192,125,0.28)',
        borderRadius: `${Math.round(8 * sc)}px`,
        display: 'flex', flexDirection: 'column', justifyContent: 'space-between',
      },
    }, act3Layer);
    const a3SongHead = el('div', {
      style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: `${Math.round(12 * sc)}px` },
    }, a3MusicBox);
    const a3SongL = el('div', { style: { display: 'flex', alignItems: 'center', gap: `${Math.round(12 * sc)}px` } }, a3SongHead);
    const a3Bars = makeSpectrum(a3SongL, LAND ? 38 : 34, LAND ? 22 : 20);
    el('div', {
      style: {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round((LAND ? 14 : 15) * sc)}px`,
        letterSpacing: '0.16em',
        color: '#e2c07d',
      },
    }, a3SongL, `NOW PLAYING · ${CREDITS_DATA.song.title}`);
    el('div', {
      style: {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round(12 * sc)}px`,
        letterSpacing: '0.1em',
        color: 'rgba(245,238,220,0.55)',
      },
    }, a3SongHead, 'CC BY 3.0');

    const a3LyricWrap = el('div', {
      style: {
        margin: `${Math.round((LAND ? 14 : 6) * sc)}px 0`,
        paddingLeft: `${Math.round(18 * sc)}px`,
        borderLeft: `${Math.round(2.5 * sc)}px solid rgba(226,192,125,0.68)`,
      },
    }, a3MusicBox);
    const a3LyricEn = el('div', {
      style: {
        fontFamily: '"Noto Serif SC", Georgia, serif',
        fontSize: `${Math.round((LAND ? 40 : 32) * sc)}px`,
        fontWeight: '700',
        fontStyle: 'italic',
        color: '#f5d99c',
        letterSpacing: '0.03em',
        lineHeight: '1.25',
      },
    }, a3LyricWrap, '');
    const a3LyricZh = el('div', {
      style: {
        fontFamily: '"Noto Serif SC", serif',
        fontSize: `${Math.round((LAND ? 28 : 25) * sc)}px`,
        fontWeight: '600',
        color: '#fffaf0',
        letterSpacing: '0.12em',
        marginTop: `${Math.round((LAND ? 10 : 4) * sc)}px`,
      },
    }, a3LyricWrap, '');

    if (LAND) {
      const a3Foot = el('div', {
        style: {
          paddingTop: `${Math.round(14 * sc)}px`,
          borderTop: '1px solid rgba(226,192,125,0.18)',
          display: 'flex', justifyContent: 'space-between', alignItems: 'center',
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: `${Math.round(13 * sc)}px`,
          color: 'rgba(245,238,220,0.62)',
          letterSpacing: '0.08em',
        },
      }, a3MusicBox);
      el('span', {}, a3Foot, CREDITS_DATA.song.artist);
      el('span', { style: { color: '#cfa963' } }, a3Foot, 'JSON-DRIVEN CREDITS · 30FPS');
    }

    // 双列匀速滚动演职员表容器（天鹅绒顶部/底部渐隐遮罩）
    const crawlMask = 'linear-gradient(180deg, rgba(0,0,0,0) 0%, rgba(0,0,0,1) 14%, rgba(0,0,0,1) 86%, rgba(0,0,0,0) 100%)';
    const crawlViewport = el('div', {
      style: LAND ? {
        position: 'absolute',
        left: `${Math.round(858 * sc)}px`,
        right: `${Math.round(72 * sc)}px`,
        top: `${Math.round(68 * sc)}px`,
        bottom: `${Math.round(68 * sc)}px`,
        overflow: 'hidden',
        maskImage: crawlMask,
        WebkitMaskImage: crawlMask,
      } : {
        position: 'absolute',
        left: `${Math.round(56 * sc)}px`,
        right: `${Math.round(56 * sc)}px`,
        top: `${Math.round(892 * sc)}px`,
        bottom: `${Math.round(86 * sc)}px`,
        overflow: 'hidden',
        maskImage: crawlMask,
        WebkitMaskImage: crawlMask,
      },
    }, act3Layer);

    // 滚动主体（完全由 CREDITS_DATA.crewGroups 动态构建）
    const crawlTrack = el('div', {
      style: {
        position: 'absolute',
        left: '0', right: '0', top: '0',
        display: 'flex', flexDirection: 'column',
        gap: `${Math.round((LAND ? 52 : 44) * sc)}px`,
        willChange: 'transform',
      },
    }, crawlViewport);

    // 卷首小标题
    const cTopHead = el('div', { style: { textAlign: 'center', paddingBottom: `${Math.round(14 * sc)}px` } }, crawlTrack);
    el('div', {
      style: {
        fontFamily: '"Noto Serif SC", serif',
        fontSize: `${Math.round((LAND ? 40 : 38) * sc)}px`,
        fontWeight: '900',
        letterSpacing: '0.28em',
        color: '#f5d99c',
      },
    }, cTopHead, CREDITS_DATA.drama.zh);
    el('div', {
      style: {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round(14 * sc)}px`,
        letterSpacing: '0.32em',
        color: 'rgba(245,238,220,0.58)',
        marginTop: `${Math.round(8 * sc)}px`,
      },
    }, cTopHead, `${CREDITS_DATA.drama.en} · STAFF ROLL`);

    for (const grp of CREDITS_DATA.crewGroups) {
      const gBox = el('div', { style: { display: 'flex', flexDirection: 'column', gap: `${Math.round((LAND ? 16 : 14) * sc)}px` } }, crawlTrack);
      const gHead = el('div', {
        style: {
          display: 'flex', alignItems: 'center', justifyContent: 'center', gap: `${Math.round(16 * sc)}px`,
          marginBottom: `${Math.round(8 * sc)}px`,
        },
      }, gBox);
      el('div', { style: { flex: '1', height: '1px', background: 'linear-gradient(90deg, rgba(226,192,125,0), rgba(226,192,125,0.45))' } }, gHead);
      el('div', {
        style: {
          fontFamily: '"JetBrains Mono", monospace',
          fontSize: `${Math.round((LAND ? 15 : 16) * sc)}px`,
          letterSpacing: '0.22em',
          color: '#e2c07d',
          fontWeight: '700',
          whiteSpace: 'nowrap',
        },
      }, gHead, `${grp.zh}  ·  ${grp.en}`);
      el('div', { style: { flex: '1', height: '1px', background: 'linear-gradient(90deg, rgba(226,192,125,0.45), rgba(226,192,125,0))' } }, gHead);

      for (const [role, name] of grp.rows) {
        const row = el('div', {
          style: {
            display: 'grid',
            gridTemplateColumns: '1fr 34px 1.24fr',
            alignItems: 'baseline',
          },
        }, gBox);
        el('div', {
          style: {
            textAlign: 'right',
            fontSize: `${Math.round((LAND ? 21 : 22) * sc)}px`,
            fontWeight: '500',
            letterSpacing: '0.12em',
            color: 'rgba(226,192,125,0.88)',
          },
        }, row, role);
        el('div', {
          style: {
            textAlign: 'center',
            fontSize: `${Math.round(14 * sc)}px`,
            color: 'rgba(226,192,125,0.34)',
          },
        }, row, '·');
        el('div', {
          style: {
            textAlign: 'left',
            fontFamily: '"Noto Serif SC", "Noto Sans SC", serif',
            fontSize: `${Math.round((LAND ? 24 : 25) * sc)}px`,
            fontWeight: '700',
            letterSpacing: '0.08em',
            color: '#fffaf0',
          },
        }, row, name);
      }
    }

    // 测量精确滚动视口高度与轨道总高度（数据增减自动重新计算匀速滚动，永不截断）
    const crawlVpH = crawlViewport.clientHeight || Math.round((LAND ? 944 : 942) * sc);
    const crawlTotalH = crawlTrack.scrollHeight || Math.round(1920 * sc);

    // === 5. Act 1/2/4 通用底部双语歌词条 ===
    const botLyric = el('div', {
      style: LAND ? {
        position: 'absolute',
        left: `${Math.round(280 * sc)}px`,
        right: `${Math.round(280 * sc)}px`,
        bottom: `${Math.round(112 * sc)}px`,
        textAlign: 'center',
        zIndex: '22',
        pointerEvents: 'none',
      } : {
        position: 'absolute',
        left: `${Math.round(48 * sc)}px`,
        right: `${Math.round(48 * sc)}px`,
        bottom: `${Math.round(112 * sc)}px`,
        textAlign: 'center',
        zIndex: '22',
        pointerEvents: 'none',
      },
    });
    const botLyricEn = el('div', {
      style: {
        fontFamily: '"Noto Serif SC", Georgia, serif',
        fontSize: `${Math.round((LAND ? 27 : 29) * sc)}px`,
        fontStyle: 'italic',
        fontWeight: '700',
        color: '#f5d99c',
        letterSpacing: '0.06em',
        textShadow: '0 2px 18px rgba(0,0,0,0.95)',
      },
    }, botLyric, '');
    const botLyricZh = el('div', {
      style: {
        fontFamily: '"Noto Serif SC", serif',
        fontSize: `${Math.round((LAND ? 23 : 26) * sc)}px`,
        fontWeight: '600',
        color: '#fffaf0',
        letterSpacing: '0.14em',
        marginTop: `${Math.round(6 * sc)}px`,
        textShadow: '0 2px 18px rgba(0,0,0,0.95)',
      },
    }, botLyric, '');

    // === 6. Act 4（26.0–32.0s）：破晓终章全屏落版 ===
    const act4Layer = el('div', {
      style: {
        position: 'absolute', inset: '0', zIndex: '24',
        display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
        textAlign: 'center', padding: `0 ${Math.round(64 * sc)}px`,
        opacity: '0', pointerEvents: 'none',
      },
    });
    const a4Eyebrow = el('div', {
      style: {
        fontFamily: '"JetBrains Mono", monospace',
        fontSize: `${Math.round((LAND ? 19 : 21) * sc)}px`,
        letterSpacing: '0.46em',
        color: '#f3d492',
        textShadow: '0 2px 18px rgba(0,0,0,0.92)',
      },
    }, act4Layer, CREDITS_DATA.drama.en);
    const a4Title = el('div', {
      style: {
        fontFamily: '"Noto Serif SC", serif',
        fontSize: `${Math.round((LAND ? 112 : 98) * sc)}px`,
        fontWeight: '900',
        letterSpacing: '0.28em',
        marginTop: `${Math.round(14 * sc)}px`,
        background: 'linear-gradient(110deg, #f9eed4 0%, #e5be6d 36%, #fffaf0 54%, #cfa048 76%, #f5e6c4 100%)',
        backgroundSize: '200% 100%',
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        filter: 'drop-shadow(0 12px 34px rgba(0,0,0,0.88))',
      },
    }, act4Layer, CREDITS_DATA.drama.zh);
    const a4Div = el('div', {
      style: {
        width: `${Math.round((LAND ? 420 : 340) * sc)}px`,
        height: `${Math.max(1, Math.round(1.5 * sc))}px`,
        margin: `${Math.round(24 * sc)}px 0 ${Math.round(22 * sc)}px`,
        background: 'linear-gradient(90deg, rgba(226,192,125,0), rgba(226,192,125,0.92), rgba(226,192,125,0))',
      },
    }, act4Layer);
    const a4End = el('div', {
      style: {
        fontFamily: '"Noto Serif SC", serif',
        fontSize: `${Math.round((LAND ? 28 : 30) * sc)}px`,
        fontWeight: '700',
        letterSpacing: '0.28em',
        color: '#fff8ea',
        textShadow: '0 4px 20px rgba(0,0,0,0.92)',
      },
    }, act4Layer, CREDITS_DATA.drama.endLabel);

    const a4Foot = el('div', {
      style: {
        position: 'absolute',
        left: `${Math.round(48 * sc)}px`,
        right: `${Math.round(48 * sc)}px`,
        bottom: `${Math.round((LAND ? 108 : 118) * sc)}px`,
        textAlign: 'center',
        fontFamily: '"JetBrains Mono", "Noto Sans SC", monospace',
        fontSize: `${Math.round((LAND ? 15 : 16) * sc)}px`,
        letterSpacing: '0.12em',
        lineHeight: '1.65',
        color: 'rgba(245,238,220,0.78)',
        textShadow: '0 2px 14px rgba(0,0,0,0.95)',
      },
    }, act4Layer, LAND
      ? `${CREDITS_DATA.drama.studio}  ·  片尾主题曲 "${CREDITS_DATA.song.title}" by ${CREDITS_DATA.song.artist} (CC BY 3.0)`
      : `${CREDITS_DATA.drama.studio}\n片尾曲 "${CREDITS_DATA.song.title}" · ${CREDITS_DATA.song.artist} (CC BY 3.0)`);
    if (!LAND) a4Foot.style.whiteSpace = 'pre-line';

    // 终幕柔黑渐隐幕布
    const fadeCurtain = el('div', {
      style: { position: 'absolute', inset: '0', background: '#040508', opacity: '0', zIndex: '40', pointerEvents: 'none' },
    });

    // 确定性金色光尘粒子
    const dust = Array.from({ length: 24 }, (_, i) => ({
      x: hash2(i, 11),
      y: hash2(i, 29),
      r: 1.2 + hash2(i, 47) * 2.4,
      vx: (hash2(i, 61) - 0.5) * 0.012,
      vy: -0.008 - hash2(i, 79) * 0.014,
      ph: hash2(i, 97) * Math.PI * 2,
    }));

    function drawCoverInRect(ctx2, img, rx, ry, rw, rh, zoom, dx, dy, alpha, anchorY = 0.5) {
      if (!img || alpha <= 0.002) return;
      const iw = img.videoWidth || img.width || 16;
      const ih = img.videoHeight || img.height || 9;
      const base = Math.max(rw / iw, rh / ih) * zoom;
      const dw = iw * base;
      const dh = ih * base;
      const ox = rx + (rw - dw) * 0.5 + dx;
      const oy = ry + (rh - dh) * anchorY + dy;
      ctx2.save();
      ctx2.globalAlpha = alpha;
      ctx2.drawImage(img, ox, oy, dw, dh);
      ctx2.restore();
    }

    function roundRectPath(ctx2, x, y, w, h, r) {
      ctx2.beginPath();
      if (r <= 0.5) {
        ctx2.rect(x, y, w, h);
      } else {
        const rr = Math.min(r, w / 2, h / 2);
        ctx2.moveTo(x + rr, y);
        ctx2.arcTo(x + w, y, x + w, y + h, rr);
        ctx2.arcTo(x + w, y + h, x, y + h, rr);
        ctx2.arcTo(x, y + h, x, y, rr);
        ctx2.arcTo(x, y, x + w, y, rr);
        ctx2.closePath();
      }
    }

    function updateSpectrum(bars, tSec) {
      const idx = clamp(Math.floor(tSec * 10), 0, AUDIO_ENV.length - 1);
      const nxt = clamp(idx + 1, 0, AUDIO_ENV.length - 1);
      const frac = clamp(tSec * 10 - idx, 0, 1);
      for (let i = 0; i < 5; i++) {
        const v = lerp(AUDIO_ENV[idx][i], AUDIO_ENV[nxt][i], frac) / 99;
        const h = Math.max(3, Math.round(3 + v * 19));
        bars[i].setAttribute('y', String(22 - h));
        bars[i].setAttribute('height', String(h));
      }
    }

    return {
      sc, vids, reelVids, bctx, smooth, dust, drawCoverInRect, roundRectPath, updateSpectrum,
      vpTag, vpTime,
      act1Layer, a1TitleBox, a1Main, a1Rule, a1SongCard, a1Bars,
      act2Layer, a2Panel, a2Idx, a2Role, a2Name, a2En, a2Quote, a2Dots,
      act3Layer, a3Bars, a3LyricEn, a3LyricZh, crawlTrack, crawlVpH, crawlTotalH,
      botLyric, botLyricEn, botLyricZh,
      act4Layer, a4Title, a4Div, a4End, a4Foot, fadeCurtain,
    };
  },

  async draw(ctx, t, s) {
    const { sc, bctx, smooth } = s;

    // 1. 深黑曜石舞台背景（带微弱暖金大气光晕）
    const bgGrad = bctx.createRadialGradient(W * 0.25, H * 0.22, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.85);
    bgGrad.addColorStop(0, '#12131d');
    bgGrad.addColorStop(0.55, '#07080d');
    bgGrad.addColorStop(1, '#040508');
    bctx.fillStyle = bgGrad;
    bctx.fillRect(0, 0, W, H);

    // 2. 四幕视频视口丝滑插值（全屏 -> 分屏主演 -> 画中画余韵窗 -> 破晓全屏）
    const rFull = LAND ? { x: 0, y: 80 * sc, w: W, h: H - 160 * sc, r: 0 } : { x: 0, y: 0, w: W, h: H, r: 0 };
    const rAct2 = LAND
      ? { x: 72 * sc, y: 122 * sc, w: 1056 * sc, h: 660 * sc, r: 8 * sc }
      : { x: 56 * sc, y: 112 * sc, w: 968 * sc, h: 868 * sc, r: 10 * sc };
    const rAct3 = LAND
      ? { x: 72 * sc, y: 146 * sc, w: 728 * sc, h: 410 * sc, r: 8 * sc }
      : { x: 56 * sc, y: 110 * sc, w: 968 * sc, h: 544 * sc, r: 10 * sc };

    const m12 = smooth(5.55, 6.45, t);
    const m23 = smooth(14.35, 15.25, t);
    const m34 = smooth(25.65, 26.70, t);

    function lerpRect(a, b, k) {
      return {
        x: lerp(a.x, b.x, k),
        y: lerp(a.y, b.y, k),
        w: lerp(a.w, b.w, k),
        h: lerp(a.h, b.h, k),
        r: lerp(a.r, b.r, k),
      };
    }
    let vr = lerpRect(rFull, rAct2, m12);
    vr = lerpRect(vr, rAct3, m23);
    vr = lerpRect(vr, rFull, m34);

    // 3. 确定当前激活视频与柔和叠化切换（人像镜头统一采用上三分之一锚点 anchorY，留足头顶电影空间）
    const activeClips = [];
    const ayPortrait = LAND ? 0.16 : 0.14;
    if (t < 8.4) {
      const a = 1 - smooth(7.95, 8.40, t);
      activeClips.push({ v: s.vids.v01, vt: clamp(t * 0.68, 0, 5.85), zoom: 1.01 + t * 0.005, alpha: a, ay: LAND ? 0.15 : 0.14 });
    }
    if (t >= 7.85 && t < 10.65) {
      const a = smooth(7.85, 8.35, t) * (1 - smooth(10.15, 10.65, t));
      activeClips.push({ v: s.vids.v02, vt: clamp((t - 7.85) * 0.88, 0, 5.85), zoom: 1.02 + (t - 7.85) * 0.012, alpha: a, ay: ayPortrait });
    }
    if (t >= 10.05 && t < 12.85) {
      const a = smooth(10.05, 10.55, t) * (1 - smooth(12.35, 12.85, t));
      activeClips.push({ v: s.vids.v03, vt: clamp((t - 10.05) * 0.88, 0, 5.85), zoom: 1.02 + (t - 10.05) * 0.012, alpha: a, ay: ayPortrait });
    }
    if (t >= 12.25 && t < 15.10) {
      const a = smooth(12.25, 12.75, t) * (1 - smooth(14.55, 15.10, t));
      activeClips.push({ v: s.vids.v04, vt: clamp((t - 12.25) * 0.88, 0, 5.85), zoom: 1.02 + (t - 12.25) * 0.012, alpha: a, ay: ayPortrait });
    }
    // Act 3 画中画情感回放（4 镜慢镜轮播，横竖统一使用 16:9 宽银幕原生素材，保证 16:9 回放窗构图零裁切）
    const reelSeq = [
      { key: 'v02', t0: 14.50, t1: 17.70, off: 2.2 },
      { key: 'v03', t0: 17.30, t1: 20.50, off: 1.8 },
      { key: 'v04', t0: 20.10, t1: 23.30, off: 2.0 },
      { key: 'v01', t0: 22.90, t1: 26.25, off: 2.6 },
    ];
    for (const seg of reelSeq) {
      if (t >= seg.t0 && t < seg.t1) {
        const a = smooth(seg.t0, seg.t0 + 0.45, t) * (1 - smooth(seg.t1 - 0.50, seg.t1, t));
        activeClips.push({
          v: s.reelVids[seg.key],
          vt: clamp(seg.off + (t - seg.t0) * 0.85, 0, 5.85),
          zoom: 1.03 + (t - seg.t0) * 0.01,
          alpha: a,
          ay: 0.16,
        });
      }
    }
    // Act 4 破晓终章空镜
    if (t >= 25.55) {
      const a = smooth(25.55, 26.35, t);
      activeClips.push({
        v: s.vids.v05,
        vt: clamp((t - 25.55) * 0.88, 0, 5.85),
        zoom: 1.01 + (t - 25.55) * 0.008,
        alpha: a,
        ay: 0.50,
      });
    }

    // 在平滑视口内绘制所有激活视频层
    bctx.save();
    s.roundRectPath(bctx, vr.x, vr.y, vr.w, vr.h, vr.r);
    bctx.clip();
    bctx.fillStyle = '#07080d';
    bctx.fillRect(vr.x, vr.y, vr.w, vr.h);

    for (const cl of activeClips) {
      if (cl.alpha <= 0.002) continue;
      const frame = await videoAt(cl.v, cl.vt, { mode: 'clamp' });
      s.drawCoverInRect(bctx, frame, vr.x, vr.y, vr.w, vr.h, cl.zoom, 0, 0, cl.alpha, cl.ay);
    }

    // 柔和影院暗角与文字可读性渐变压罩
    const scrimA1 = 1 - m12;
    if (scrimA1 > 0.01) {
      const g1 = LAND
        ? bctx.createLinearGradient(vr.x + vr.w * 0.35, 0, vr.x + vr.w, 0)
        : bctx.createLinearGradient(0, vr.y + vr.h * 0.42, 0, vr.y + vr.h);
      g1.addColorStop(0, 'rgba(5,6,10,0)');
      g1.addColorStop(0.55, `rgba(5,6,10,${(0.42 * scrimA1).toFixed(3)})`);
      g1.addColorStop(1, `rgba(5,6,10,${(0.84 * scrimA1).toFixed(3)})`);
      bctx.fillStyle = g1;
      bctx.fillRect(vr.x, vr.y, vr.w, vr.h);
    }
    if (m34 > 0.01) {
      const g4 = bctx.createRadialGradient(W * 0.5, H * 0.48, 0, W * 0.5, H * 0.5, Math.max(W, H) * 0.65);
      g4.addColorStop(0, `rgba(6,7,12,${(0.46 * m34).toFixed(3)})`);
      g4.addColorStop(1, `rgba(4,5,9,${(0.72 * m34).toFixed(3)})`);
      bctx.fillStyle = g4;
      bctx.fillRect(vr.x, vr.y, vr.w, vr.h);
    }

    // 底部极淡暗角护托
    const botScrim = bctx.createLinearGradient(0, vr.y + vr.h * 0.72, 0, vr.y + vr.h);
    botScrim.addColorStop(0, 'rgba(5,6,10,0)');
    botScrim.addColorStop(1, 'rgba(5,6,10,0.62)');
    bctx.fillStyle = botScrim;
    bctx.fillRect(vr.x, vr.y, vr.w, vr.h);
    bctx.restore();

    // 分屏与画中画模式下的香槟金精致外框与四角取景刻度
    const frameAlpha = m12 * (1 - m34);
    if (frameAlpha > 0.02) {
      bctx.save();
      s.roundRectPath(bctx, vr.x, vr.y, vr.w, vr.h, vr.r);
      bctx.strokeStyle = `rgba(226,192,125,${(0.38 * frameAlpha).toFixed(3)})`;
      bctx.lineWidth = Math.max(1, 1.5 * sc);
      bctx.stroke();

      const tk = 16 * sc;
      bctx.strokeStyle = `rgba(243,212,146,${(0.85 * frameAlpha).toFixed(3)})`;
      bctx.lineWidth = Math.max(1.5, 2 * sc);
      const corners = [
        [vr.x, vr.y, 1, 1],
        [vr.x + vr.w, vr.y, -1, 1],
        [vr.x, vr.y + vr.h, 1, -1],
        [vr.x + vr.w, vr.y + vr.h, -1, -1],
      ];
      for (const [cx, cy, sx, sy] of corners) {
        bctx.beginPath();
        bctx.moveTo(cx + sx * tk, cy);
        bctx.lineTo(cx, cy);
        bctx.lineTo(cx, cy + sy * tk);
        bctx.stroke();
      }
      bctx.restore();
    }

    // 飘浮暖金微尘粒子（轻量 Canvas 氛围点缀）
    bctx.save();
    for (const d of s.dust) {
      const px = ((d.x + t * d.vx) % 1 + 1) % 1 * W;
      const py = ((d.y + t * d.vy) % 1 + 1) % 1 * H;
      const tw = 0.25 + 0.75 * (0.5 + 0.5 * Math.sin(t * 2.1 + d.ph));
      bctx.fillStyle = `rgba(242,211,148,${(0.28 * tw).toFixed(3)})`;
      bctx.beginPath();
      bctx.arc(px, py, d.r * sc, 0, Math.PI * 2);
      bctx.fill();
    }
    bctx.restore();

    // 视口角标与电影走时（仅在 Act 2 & Act 3 显示）
    s.vpTag.style.opacity = String(frameAlpha.toFixed(3));
    s.vpTag.style.left = `${Math.round(vr.x + 18 * sc)}px`;
    s.vpTag.style.top = `${Math.round(vr.y + 18 * sc)}px`;
    s.vpTime.style.opacity = String(frameAlpha.toFixed(3));
    s.vpTime.style.left = `${Math.round(vr.x + vr.w - 110 * sc)}px`;
    s.vpTime.style.top = `${Math.round(vr.y + vr.h - 30 * sc)}px`;
    const mm = '00';
    const ss = String(Math.floor(t)).padStart(2, '0');
    const ff = String(Math.floor((t % 1) * 30)).padStart(2, '0');
    s.vpTime.textContent = `${mm}:${ss}:${ff}`;

    // 4. Act 1（0.0–6.0s）：片名与悬浮片尾曲卡
    const a1In = smooth(0.25, 1.35, t);
    const a1Out = 1 - smooth(5.25, 5.95, t);
    const a1Alpha = a1In * a1Out;
    s.act1Layer.style.opacity = String(a1Alpha.toFixed(3));
    const ls = lerp(0.16, 0.25, clamp(t / 5.8, 0, 1));
    s.a1Main.style.letterSpacing = `${ls.toFixed(3)}em`;
    s.a1TitleBox.style.transform = `translate3d(0, ${((1 - a1In) * 22 * sc).toFixed(1)}px, 0)`;
    s.a1Rule.style.transform = `scaleX(${smooth(0.55, 1.85, t).toFixed(3)})`;
    s.a1SongCard.style.opacity = String((smooth(0.75, 1.55, t) * a1Out).toFixed(3));
    s.a1SongCard.style.transform = `translate3d(0, ${((1 - smooth(0.75, 1.55, t)) * 18 * sc).toFixed(1)}px, 0)`;
    s.updateSpectrum(s.a1Bars, t);

    // 5. Act 2（6.0–14.8s）：四位领衔主演轮播卡
    const a2Alpha = smooth(5.95, 6.55, t) * (1 - smooth(14.15, 14.75, t));
    s.act2Layer.style.opacity = String(a2Alpha.toFixed(3));
    if (a2Alpha > 0.005) {
      const leadWin = 2.2;
      const li = clamp(Math.floor((t - 6.0) / leadWin), 0, 3);
      const lt = (t - 6.0) - li * leadWin;
      const lead = CREDITS_DATA.leads[li];
      const cardIn = smooth(0.0, 0.42, lt);
      const cardOut = 1 - smooth(leadWin - 0.32, leadWin, lt);
      s.a2Panel.style.opacity = String((cardIn * (li < 3 ? cardOut : 1)).toFixed(3));
      s.a2Panel.style.transform = `translate3d(0, ${((1 - cardIn) * 22 * sc).toFixed(1)}px, 0)`;
      s.a2Idx.textContent = `${lead.no} / 04`;
      s.a2Role.textContent = lead.role;
      s.a2Name.textContent = lead.name;
      s.a2En.textContent = lead.en;
      s.a2Quote.textContent = lead.quote;
      s.vpTag.textContent = lead.reelTag;
      s.a2Dots.forEach((dot, idx) => {
        dot.style.background = idx === li ? '#e2c07d' : (idx < li ? 'rgba(226,192,125,0.45)' : 'rgba(255,255,255,0.16)');
      });
    }

    // 6. Act 3（14.8–26.0s）：画中画情感回放 + 双列匀速滚动演职员表 + 同步双语歌词台
    const a3Alpha = smooth(14.65, 15.30, t) * (1 - smooth(25.35, 26.00, t));
    s.act3Layer.style.opacity = String(a3Alpha.toFixed(3));
    if (a3Alpha > 0.005) {
      const rIdx = t < 17.50 ? 1 : (t < 20.30 ? 2 : (t < 23.10 ? 3 : 0));
      s.vpTag.textContent = `MEMORY REEL · ${CREDITS_DATA.leads[rIdx].name}`;
      s.updateSpectrum(s.a3Bars, t);
      // 亚像素匀速滚动（从视口中部起匀速平滑滚动，至 26.0s 完整展示末尾并轻柔隐出）
      const pCrawl = clamp((t - 14.65) / (26.05 - 14.65), 0, 1);
      const startY = s.crawlVpH * 0.44;
      const endY = -(s.crawlTotalH - s.crawlVpH * 0.42);
      const yNow = lerp(startY, endY, pCrawl);
      s.crawlTrack.style.transform = `translate3d(0, ${yNow.toFixed(2)}px, 0)`;
    }

    // 7. 实时同步双语歌词（Act 1/2/4 走底部影院字幕条；Act 3 走专属片尾曲歌词台）
    const curLyric = CREDITS_DATA.lyrics.find(l => t >= l.t0 && t <= l.t1);
    let lyAlpha = 0;
    if (curLyric) {
      lyAlpha = smooth(curLyric.t0, curLyric.t0 + 0.38, t) * (1 - smooth(curLyric.t1 - 0.38, curLyric.t1, t));
    }
    const inAct3 = smooth(14.55, 15.20, t) * (1 - smooth(25.35, 25.95, t));
    if (curLyric) {
      s.a3LyricEn.textContent = curLyric.en;
      s.a3LyricZh.textContent = curLyric.zh;
      s.botLyricEn.textContent = curLyric.en;
      s.botLyricZh.textContent = curLyric.zh;
    } else {
      s.a3LyricEn.textContent = '♪  Stay (for this Moment)';
      s.a3LyricZh.textContent = '原声片尾主题曲演奏中';
    }
    s.a3LyricEn.style.opacity = String(curLyric ? (0.35 + 0.65 * lyAlpha).toFixed(3) : '0.55');
    s.a3LyricZh.style.opacity = String(curLyric ? (0.35 + 0.65 * lyAlpha).toFixed(3) : '0.55');

    // 底部通用歌词条在 Act 1/2 和 Act 4 尾句显示，在 Act 3 交给左侧/中段歌词台
    const botLyVis = curLyric ? lyAlpha * (1 - inAct3) : 0;
    s.botLyric.style.opacity = String(botLyVis.toFixed(3));
    if (LAND) {
      // Act 1 底部左有音乐卡，歌词偏右或中下避让；Act 2 居中于视频与卡片下方宽敞区
      s.botLyric.style.bottom = `${Math.round(lerp(122, 114, m12) * sc)}px`;
      s.botLyric.style.left = `${Math.round(lerp(660, 260, m12) * sc)}px`;
      s.botLyric.style.right = `${Math.round(lerp(92, 260, m12) * sc)}px`;
      s.botLyric.style.textAlign = m12 < 0.5 ? 'right' : 'center';
    }

    // 8. Act 4（26.0–32.0s）：破晓终章落版与音乐尾音自然渐黑
    const a4In = smooth(26.45, 27.65, t);
    s.act4Layer.style.opacity = String(a4In.toFixed(3));
    const sheenPos = lerp(120, -20, clamp((t - 26.6) / 4.2, 0, 1));
    s.a4Title.style.backgroundPosition = `${sheenPos.toFixed(1)}% 0%`;
    s.a4Title.style.transform = `scale(${lerp(0.96, 1.02, clamp((t - 26.45) / 5.5, 0, 1)).toFixed(4)})`;
    s.a4Div.style.transform = `scaleX(${smooth(26.85, 28.00, t).toFixed(3)})`;
    s.a4End.style.opacity = String(smooth(27.15, 28.15, t).toFixed(3));
    s.a4Foot.style.opacity = String(smooth(27.45, 28.35, t).toFixed(3));

    // 终幕柔黑淡出（30.85–32.00s，与电吉他最后一声和弦衰减严丝合缝）
    s.fadeCurtain.style.opacity = String(smooth(30.85, 31.95, t).toFixed(3));
  },
});
