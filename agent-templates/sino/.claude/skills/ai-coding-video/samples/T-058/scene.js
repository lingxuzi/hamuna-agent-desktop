// 整支片子是一道多选题：选项圆圈放大成一个个色块章节，官方截图裁成手机和浮起的卡片，点按、切换、圆环用网页元素逐帧画在上面
scene({
  id: 'T-058', name: '多选题式 App 宣传片', dur: 24, still: 1.8, dom: true,
  fonts: ['400 40px "Noto Sans SC"', '700 40px "Noto Sans SC"', '900 40px "Noto Sans SC"'],
  text: '备考是道多选题每天刷什么怎么错办考前想摸底章节练习一测验学结合背模式随时切换收进本顺着知识点再周真交卷就看报告建工类安全程财经医卫职业资格教师公百余项课都在这里答案全快库现下载免费苹果应用商店搜索环球网校距离试天弱精攻上做？：·✓ABCD0123456789%',
  async init() {
    const IMG = {};
    for (const n of ['icon', 'home', 'extend', 'tools', 'modes', 'report']) { IMG[n] = await loadImage(n + '.png'); }
    const BLUE = '#2F6BF0', NAVY = '#0B1F4B', PALE = '#E4EEFF', RED = '#FF4D45', GREEN = '#17C08A';
    STAGE.style.cssText += `;overflow:hidden;font-family:"Noto Sans SC";color:${NAVY};background:${PALE}`;
    const box = (p, x, y, w, h, css = '', txt) => {
      const e = el('div', {}, p, txt);
      e.style.cssText = `position:absolute;left:${x}px;top:${y}px;width:${w}px;height:${h}px;box-sizing:border-box;${css}`;
      return e;
    };
    const word = (p, x, y, size, txt, css = '') => {
      const e = el('div', {}, p, txt);
      e.style.cssText = `position:absolute;left:${x}px;top:${y}px;font-size:${size}px;line-height:1.2;font-weight:900;white-space:nowrap;${css}`;
      return e;
    };
    const svg = (p, x, y, s, inner, css = '') => {
      const e = box(p, x, y, s, s, css);
      e.innerHTML = `<svg viewBox="0 0 100 100" width="${s}" height="${s}" fill="none" stroke-linecap="round" stroke-linejoin="round">${inner}</svg>`;
      return e;
    };
    // 裁官方截图的一块：坐标按截图宽 640 计，k 是放大倍数
    const crop = (p, img, x, y, w, h, k, left, top, css = '') => box(p, left, top, w * k, h * k,
      `background:url(${IMG[img].src}) ${-x * k}px ${-y * k}px / ${640 * k}px ${1385 * k}px no-repeat;${css}`);
    const phone = (p, img, k, x, y) => {
      const b = 9 * k, e = box(p, x, y, 520 * k + 2 * b, 1024 * k + 2 * b,
        `background:#0A1838;border-radius:${46 * k}px;box-shadow:0 ${40 * k}px ${80 * k}px rgba(6,20,60,.38)`);
      const s = crop(e, img, 60, 306, 520, 1024, k, b, b, `border-radius:${37 * k}px;overflow:hidden`);
      // 屏幕里的坐标沿用截图坐标
      const layer = box(s, 0, 0, 640, 1385, `transform-origin:0 0;transform:scale(${k}) translate(-60px,-306px)`);
      return { e, layer, k, b };
    };
    const tap = (p) => box(p, 0, 0, 10, 10, 'border-radius:50%;pointer-events:none;z-index:9');
    const scenes = {}, mkScene = (n, bg) => scenes[n] = box(STAGE, 0, 0, W, H, `background:${bg};overflow:hidden;perspective:2600px`);

    // ---------- 开场：题目 ----------
    const q = mkScene('q', PALE), S = { IMG, BLUE, NAVY, RED, GREEN, scenes };
    S.qTitle = LAND ? word(q, 120, 118, 148, '备考是道多选题') : word(q, 76, 178, 172, '备考是道<br>多选题');
    if (!LAND) S.qTitle.innerHTML = '备考是道<br>多选题';
    const bx = LAND ? 1500 : 764, by = LAND ? 106 : 398, bs = LAND ? 1 : .8;
    S.badge = box(q, bx, by, 300 * bs, 236 * bs, `background:#fff;border-radius:${26 * bs}px;overflow:hidden;box-shadow:0 18px 40px rgba(20,60,160,.16)`);
    box(S.badge, 0, 0, 300 * bs, 82 * bs, `background:${BLUE};color:#fff;font-weight:700;font-size:${48 * bs}px;line-height:${80 * bs}px;text-align:center`, '距离考试');
    S.day = box(S.badge, 0, 84 * bs, 300 * bs, 150 * bs, `color:${BLUE};font-weight:900;font-size:${104 * bs}px;line-height:${144 * bs}px;text-align:center`);
    S.opts = [['A', '每天刷什么？'], ['B', '怎么刷？'], ['C', '错题怎么办？'], ['D', '考前想摸底？']].map(([l, s], i) => {
      const w = LAND ? 820 : 928, h = LAND ? 250 : 236;
      const x = LAND ? 120 + (i % 2) * 860 : 76, y = LAND ? 420 + (i >> 1) * 290 : 664 + i * 272;
      const e = box(q, x, y, w, h, 'background:#fff;border-radius:44px');
      const c = box(e, 48, h / 2 - 66, 132, 132, `border-radius:50%;border:6px solid ${BLUE};font-size:76px;font-weight:900;line-height:116px;text-align:center`, l);
      const tx = word(e, 226, h / 2 - 48, 80, s);
      return { e, c, tx, x, y, w, h, cx: x + 48 + 66, cy: y + h / 2 };
    });

    // ---------- A–D 共用：标题和要点 ----------
    const TX = LAND ? 120 : 76;
    const chapter = (n, bg, col, title, items) => {
      const p = mkScene(n, bg);
      const t = word(p, TX, LAND ? 270 : 268, LAND ? 128 : 136, title, `color:${col}`);
      const li = items.map((s, i) => {
        const y = LAND ? 500 + i * 126 : 462, x = LAND ? TX : TX + i * 484, z = LAND || items.length < 2 ? 1 : .86;
        const r = box(p, x, y, 640, 96, `color:${col};transform-origin:0 50%`);
        const c = svg(r, 0, 6, 84, `<rect x="8" y="8" width="84" height="84" rx="22" stroke="${col}" stroke-width="8"/><path d="M28 52 L45 69 L74 34" stroke="${n === 'B' ? BLUE : '#5FF0C0'}" stroke-width="13" stroke-dasharray="80"/>`);
        word(r, 108, 0, LAND ? 74 : 72, s);
        return { r, z, tick: c.querySelector('path') };
      });
      return { p, t, li };
    };

    // A 每天刷什么
    S.A = chapter('A', BLUE, '#fff', '每天刷什么？', ['章节练习', '每日一练']);
    const ka = LAND ? 1.55 : 1.62;
    S.phA = phone(S.A.p, 'home', ka, LAND ? 940 : (W - 538 * ka) / 2, LAND ? 90 : 640);
    S.start = crop(S.phA.layer, 'home', 235, 540, 170, 170, 1, 235, 540, 'border-radius:50%');
    S.punch = crop(S.phA.layer, 'home', 369, 1088, 153, 58, 1, 369, 1088, 'border-radius:29px');
    if (!LAND) {
      const kd = 1.94, dw = 496 * kd, m = 18 * kd;
      S.daily = box(S.A.p, (W - dw) / 2, 1190, dw, 240 * kd + 30, `overflow:hidden;background:linear-gradient(90deg,#f0f0f0 ${m}px,#fff ${m}px,#fff ${dw - m}px,#f0f0f0 ${dw - m}px);border-radius:44px;box-shadow:0 0 0 10px rgba(255,255,255,.6),0 40px 90px rgba(4,20,80,.45)`);
      crop(S.daily, 'home', 72, 998, 496, 239.5, kd, 0, 0);
      S.punch2 = crop(S.daily, 'home', 369, 1088, 153, 58, kd, 297 * kd, 90 * kd, 'border-radius:60px');
      S.tapA3 = tap(S.daily);
    }
    S.tapA1 = tap(S.phA.layer); S.tapA2 = tap(S.phA.layer);

    // B 怎么刷
    S.B = chapter('B', '#D5E5FF', NAVY, '怎么刷？', ['模式随时切换']);
    const kb = LAND ? 1.42 : 1.6;
    S.phB = phone(S.B.p, 'modes', kb, LAND ? 1010 : (W - 538 * kb) / 2, LAND ? 70 : 640);
    const Lb = S.phB.layer;
    box(Lb, 60, 779, 520, 150, 'background:#fff');
    const chips = (list) => list.map(([s, x, y, w]) => box(Lb, x, y, w, 39, 'border-radius:20px;font-size:16.5px;font-weight:400;line-height:38px;text-align:center', s));
    box(Lb, 86, 503, 99, 45, 'background:#fff');
    S.type = chips([['全部', 89, 506, 93], ['单选题', 200, 506, 93], ['多选题', 311, 506, 93], ['案例题', 335, 563, 93]]);
    const pw = 980, ph = 330;
    S.panel = box(S.B.p, LAND ? 850 : 50, LAND ? 560 : 1240, pw, ph, 'background:#fff;border-radius:52px;box-shadow:0 0 0 10px rgba(255,255,255,.55),0 40px 90px rgba(20,60,160,.30)');
    word(S.panel, 50, 38, 56, '练习模式');
    S.modes = ['测验模式', '学练结合', '背题模式'].map((s, i) => box(S.panel, 40 + i * 305, 152, 290, 122, 'border-radius:61px;background:#EFF3FA'));
    S.slide = box(S.panel, 40, 152, 290, 122, `border-radius:61px;background:${BLUE};overflow:hidden`);
    S.modeW = box(S.slide, 0, 0, 900, 122);
    ['测验模式', '学练结合', '背题模式'].forEach((s, i) => box(S.modeW, i * 305, 0, 290, 122, 'color:#fff;font-size:60px;font-weight:700;line-height:118px;text-align:center', s));
    S.modeT = ['测验模式', '学练结合', '背题模式'].map((s, i) => box(S.panel, 40 + i * 305, 152, 290, 122, 'font-size:60px;font-weight:700;line-height:118px;text-align:center', s));
    S.panel.appendChild(S.slide);

    // C 错题怎么办
    S.C = chapter('C', '#0D2560', '#fff', '错题怎么办？', ['收进错题本', '同考点再练']);
    const kc = LAND ? 1.5 : 1.62;
    S.phC = phone(S.C.p, 'extend', kc, LAND ? 960 : (W - 538 * kc) / 2, LAND ? 80 : 640);
    box(S.phC.layer, 60, 876, 520, 350, 'background:#fff');
    S.wrong = svg(S.phC.layer, 82, 538, 46, `<circle cx="50" cy="50" r="46" fill="${RED}"/><path d="M34 34L66 66M66 34L34 66" stroke="#fff" stroke-width="11"/>`);
    S.wrongRow = box(S.phC.layer, 72, 532, 496, 58, `border-radius:16px;border:3px solid ${RED};background:rgba(255,77,69,.10)`);
    S.tapC = tap(S.phC.layer);
    S.book = box(S.C.p, LAND ? 985 : 60, LAND ? 120 : 690, LAND ? 800 : 960, 300, 'background:linear-gradient(110deg,#fff,#FFEDE8);border-radius:52px;box-shadow:0 40px 90px rgba(0,8,40,.45)');
    word(S.book, 60, 62, 92, '错题本'); word(S.book, 60, 186, 52, '弱项精攻练习', 'font-weight:400;color:#6B7690');
    S.bookI = svg(S.book, LAND ? 560 : 720, 58, 184, `<path d="M20 14H74A8 8 0 0 1 82 22V78A8 8 0 0 1 74 86H20Z" fill="#FF5A36"/><path d="M20 14H32V86H20A6 6 0 0 1 14 80V20A6 6 0 0 1 20 14Z" fill="#FFA08A"/><path d="M47 32L67 52M67 32L47 52M46 68H68" stroke="#fff" stroke-width="7"/>`);
    S.plus = box(S.book, LAND ? 706 : 866, -34, 128, 128, `border-radius:50%;background:${RED};color:#fff;font-size:68px;font-weight:900;line-height:122px;text-align:center`, '+1');
    S.card = crop(S.C.p, 'extend', 72, 380, 496, 220, kc, 0, 0, 'border-radius:36px;box-shadow:0 30px 70px rgba(0,8,40,.4);background-color:#fff');
    svg(S.card, 10 * kc, 158 * kc, 46 * kc, `<circle cx="50" cy="50" r="46" fill="${RED}"/><path d="M34 34L66 66M66 34L34 66" stroke="#fff" stroke-width="11"/>`);
    const kp = LAND ? 1.56 : 1.68;
    S.know = crop(S.C.p, 'extend', 32, 884, 576, 334, kp, LAND ? 935 : (W - 576 * kp) / 2, LAND ? 482 : 1066, `border-radius:${26 * kp}px;box-shadow:0 40px 90px rgba(0,8,40,.45)`);
    S.go = crop(S.know, 'extend', 443, 1110, 92, 40, kp, 411 * kp, 226 * kp, `border-radius:${20 * kp}px`);
    S.tapK = tap(S.know);

    // D 考前摸底
    S.D = chapter('D', BLUE, '#fff', '考前想摸底？', ['周测·模考', '交卷看报告']);
    const kw = LAND ? 1.6 : 1.68, dx = LAND ? 900 : (W - 580 * kw) / 2, dy = LAND ? 126 : 690;
    S.week = crop(S.D.p, 'tools', 32, 639, 576, 208, kw, dx, dy, `border-radius:${24 * kw}px;box-shadow:0 34px 80px rgba(4,20,80,.35)`);
    S.clock = box(S.week, 190 * kw, 160 * kw, 134 * kw, 26 * kw, `background:#fff;color:#F0413C;font-size:${19.5 * kw}px;font-weight:400;line-height:${25 * kw}px;white-space:nowrap`);
    const k2 = LAND ? 1.62 : 2.0;
    S.mock = crop(S.D.p, 'tools', 15, 888, 304, 142, k2, LAND ? 900 : 48, LAND ? 508 : 1090, `border-radius:${24 * k2}px;box-shadow:0 34px 80px rgba(4,20,80,.35)`);
    S.pk = crop(S.D.p, 'tools', 322, 1025, 304, 142, k2, LAND ? 1328 : 424, LAND ? 768 : 1408, `border-radius:${24 * k2}px;box-shadow:0 34px 80px rgba(4,20,80,.35)`);
    const kr = LAND ? 1.55 : 1.66;
    S.phD = phone(S.D.p, 'report', kr, LAND ? 940 : (W - 538 * kr) / 2, LAND ? 80 : 640);
    S.ring = box(S.phD.layer, 245, 446, 150, 144, 'background:#fff');
    S.ring.innerHTML = `<svg viewBox="245 446 150 144" width="150" height="144" fill="none"><circle cx="320" cy="517.5" r="66" stroke="#F1F2F4" stroke-width="5.5"/><path d="M320 451.5A66 66 0 1 1 319.99 451.5" stroke="#25C790" stroke-width="5.5" stroke-linecap="round" stroke-dasharray="414.7"/></svg>`;
    S.ringN = box(S.ring, 25, 40, 100, 40, 'text-align:center;font-size:30px;font-weight:400;line-height:36px');
    S.dots = [[143, 872], [214, 872], [285, 872], [355, 872], [143, 993]].map(([x, y]) => {
      box(S.phD.layer, x - 28, y - 28, 56, 56, 'background:#fff');
      return crop(S.phD.layer, 'report', x - 26, y - 26, 52, 52, 1, x - 26, y - 26, 'border-radius:50%');
    });

    // ---------- 课程类别 ----------
    const e = mkScene('E', '#EAF2FF');
    const ic = {
      a: '<path d="M14 70H86M22 70V58A28 28 0 0 1 78 58V70M42 32V48M58 32V48M42 31H58"/>',
      b: '<path d="M50 12L82 24V50C82 70 66 82 50 88C34 82 18 70 18 50V24ZM36 50L47 61L66 40"/>',
      c: '<path d="M18 84H84M26 72V52M44 72V36M62 72V46M80 72V20"/>',
      d: '<rect x="16" y="16" width="68" height="68" rx="18"/><path d="M50 33V67M33 50H67"/>',
      e: '<circle cx="50" cy="38" r="24"/><path d="M36 58L28 88L50 76L72 88L64 58"/>',
      f: '<path d="M8 36L50 18L92 36L50 54ZM26 45V66C38 78 62 78 74 66V45M92 36V62"/>',
    };
    S.cat = [['建工类', 'a', 16.36], ['安全工程类', 'b', 16.66], ['财经类', 'c', 16.94], ['医卫类', 'd', 17.44], ['职业资格类', 'e', 17.66], ['教师公考类', 'f', 17.9]].map(([s, k, at], i) => {
      const n = LAND ? 3 : 2, w = LAND ? 540 : 452, h = LAND ? 400 : 440, g = LAND ? 30 : 24;
      const x = (W - n * w - (n - 1) * g) / 2 + (i % n) * (w + g), y = (LAND ? 125 : 270) + Math.floor(i / n) * (h + g);
      const on = i % 2 === (LAND ? 0 : (i >> 1) % 2);
      const c = box(e, x, y, w, h, `border-radius:48px;background:${on ? BLUE : '#fff'};color:${on ? '#fff' : NAVY}`);
      const v = svg(c, 44, 44, LAND ? 170 : 180, ic[k].replace(/<(path|rect|circle)/g, `<$1 pathLength="1" stroke-dasharray="1" stroke="${on ? '#fff' : BLUE}" stroke-width="7"`));
      word(c, 44, h - (LAND ? 134 : 138), LAND ? 76 : 72, s);
      const ck = svg(c, w - 134, 44, 90, `<circle cx="50" cy="50" r="46" fill="${GREEN}"/><path d="M29 52L44 67L72 36" stroke="#fff" stroke-width="11"/>`);
      return { c, v: [...v.querySelectorAll('path,rect,circle')], ck, at, x, y, w, h };
    });
    S.many = word(e, 0, LAND ? 775 : 1440, LAND ? 200 : 176, '百余项课程', 'width:100%;text-align:center');
    S.many.innerHTML = `<span style="color:${BLUE}">百余项</span>课程`;

    // ---------- 结尾 ----------
    const f = mkScene('F', 'linear-gradient(135deg,#00D39B,#00C2DE)');
    S.ansT = word(f, 0, LAND ? 200 : 470, LAND ? 170 : 176, '答案：全选', 'width:100%;text-align:center;color:#fff');
    S.big = ['A', 'B', 'C', 'D'].map((l, i) => {
      const s = LAND ? 300 : 360, g = LAND ? 60 : 60;
      const x = LAND ? (W - 4 * s - 3 * g) / 2 + i * (s + g) : (W - 2 * s - g) / 2 + (i % 2) * (s + g);
      const y = LAND ? 520 : 830 + (i >> 1) * (s + g);
      const c = box(f, x, y, s, s, `border-radius:50%;border:12px solid #fff;color:#fff;font-size:${s * .56}px;font-weight:900;line-height:${s * .9}px;text-align:center`);
      const a = box(c, 0, 0, s - 24, s - 24, '', l);
      const b = svg(c, -12, -12, s, `<circle cx="50" cy="50" r="50" fill="#fff"/><path d="M28 52L44 68L74 35" stroke="#00BE97" stroke-width="12" stroke-dasharray="80"/>`);
      return { c, a, b, tick: b.querySelector('path'), x, y, s };
    });
    const is = LAND ? 480 : 520; S.iconAt = LAND ? [190, 300] : [(W - is) / 2, 300]; S.iconS = is;
    S.icon = box(f, S.iconAt[0], S.iconAt[1], is, is, `border-radius:${is * .225}px;background:url(${IMG.icon.src}) 0 0/100% 100%;box-shadow:0 44px 90px rgba(0,60,80,.32)`);
    const fx = LAND ? 780 : 0, al = LAND ? '' : `width:${W}px;text-align:center;`;
    S.slog = word(f, fx, LAND ? 274 : 906, LAND ? 136 : 134, '做题就上快题库', al + 'color:#fff');
    S.lab = word(f, fx, LAND ? 486 : 1130, LAND ? 56 : 58, '苹果应用商店搜索', al + 'color:#fff;font-weight:700');
    const sw = LAND ? 950 : 920;
    S.bar = box(f, LAND ? fx : (W - sw) / 2, LAND ? 576 : 1232, sw, 150, 'background:#fff;border-radius:75px');
    svg(S.bar, 44, 38, 74, `<circle cx="42" cy="42" r="28" stroke="${NAVY}" stroke-width="10"/><path d="M63 63L88 88" stroke="${NAVY}" stroke-width="10"/>`);
    S.typed = word(S.bar, 146, 32, 72, '', `color:${NAVY}`);
    S.dl = box(f, LAND ? fx : (W - 520) / 2, LAND ? 772 : 1444, 460 + (LAND ? 0 : 60), 140, `border-radius:70px;background:${NAVY};color:#fff;font-size:72px;font-weight:900;line-height:134px;text-align:center`, '免费下载');
    S.tapF = tap(S.dl);

    // ---------- 答题卡：贯穿 A–D，每做完一章打勾，下一章从对应的圆圈里长出来 ----------
    S.track = box(STAGE, 0, 0, W, H, 'z-index:20');
    S.tr = ['A', 'B', 'C', 'D'].map((l, i) => {
      const s = 88, x = TX + i * 112, y = LAND ? 126 : 158;
      const c = box(S.track, x, y, s, s, 'border-radius:50%;font-size:50px;font-weight:900;line-height:78px;text-align:center', l);
      const k = svg(c, -5, -5, s, `<circle cx="50" cy="50" r="50" fill="${GREEN}"/><path d="M28 52L44 68L74 35" stroke="#fff" stroke-width="12"/>`);
      return { c, k, cx: x + s / 2, cy: y + s / 2 };
    });
    return S;
  },
  draw(ctx, t, S) {
    const T = { A: 1.98, B: 5.5, C: 9.02, D: 12.62, E: 16.24, F: 20.0 };
    const pop = (at, d = .42) => t < at ? 0 : eOutBack(inv(at, at + d, t), 1.3);
    const go = (at, d = .5) => eOutCubic(inv(at, at + d, t));
    const io = (at, d = .5) => eInOutCubic(inv(at, at + d, t));
    const put = (e, x = 0, y = 0, s = 1, o = 1, rot = '') => { e.style.transform = `translate(${x}px,${y}px) ${rot} scale(${Math.max(s, .0001)})`; e.style.opacity = clamp(o); };
    const press = (at) => 1 - .1 * Math.max(0, 1 - Math.abs(t - at - .06) / .12);
    const ripple = (e, x, y, r, at, col) => {
      const a = inv(at - .3, at, t), p = inv(at, at + .5, t), on = t > at - .3 && t < at + .5;
      const R = t < at ? lerp(r * 1.5, r * .55, a) : lerp(r * .55, r * 2.1, eOutCubic(p));
      e.style.display = on ? 'block' : 'none';
      e.style.left = x - R + 'px'; e.style.top = y - R + 'px'; e.style.width = e.style.height = 2 * R + 'px';
      e.style.background = t < at ? `rgba(${col},.42)` : `rgba(${col},${.3 * (1 - p)})`;
      e.style.border = `${r * .1}px solid rgba(${col},${t < at ? .9 * a : 1 - p})`;
      e.style.boxSizing = 'border-box';
    };
    // 章节切换：从答题卡的圆圈里放大
    const far = Math.hypot(W, H);
    const order = ['q', 'A', 'B', 'C', 'D', 'E', 'F'], start = { q: -1, ...T };
    order.forEach((n, i) => {
      const e = S.scenes[n], next = order[i + 1], a = start[n];
      const vis = t >= a && (!next || t < start[next] + .62);
      e.style.display = vis ? 'block' : 'none';
      if (!vis || n === 'q') return;
      let cx = W / 2, cy = H / 2;
      if (n === 'A') { cx = S.opts[0].cx; cy = S.opts[0].cy; }
      else if (i > 1 && i < 5) { cx = S.tr[i - 1].cx; cy = S.tr[i - 1].cy; }
      const p = inv(a, a + .55, t);
      e.style.clipPath = p >= 1 ? 'none' : `circle(${lerp(n === 'A' ? 66 : 44, far, p * p * (2 - p))}px at ${cx}px ${cy}px)`;
    });
    // 答题卡
    const tk = go(T.A + .3, .4) * (1 - go(T.E, .2));
    S.track.style.display = tk > .01 ? 'block' : 'none'; S.track.style.opacity = tk;
    const dark = !(t > T.B + .1 && t < T.C + .1), ink = dark ? '#fff' : S.NAVY;
    S.tr.forEach((r, i) => {
      const a = [T.A, T.B, T.C, T.D][i], done = [T.B, T.C, T.D, T.E][i] - .22, on = t >= a;
      r.c.style.border = `5px solid ${ink}`; r.c.style.color = on ? (dark ? S.BLUE : '#fff') : ink;
      r.c.style.background = on ? ink : 'transparent';
      r.c.style.opacity = on ? 1 : .62;
      r.c.style.transform = `scale(${on && t < done ? 1 + .1 * Math.sin(Math.PI * inv(a, a + .4, t)) : 1})`;
      put(r.k, 0, 0, pop(done, .3), t >= done ? 1 : 0);
    });

    if (t < T.A + .7) {
      S.day.innerHTML = `${t < .45 ? 32 : t < .95 ? 31 : 30}<span style="font-size:.5em">天</span>`;
      const fl = Math.max(0, 1 - Math.min(Math.abs(t - .47), Math.abs(t - .97)) / .1);
      S.day.style.transform = `scaleY(${1 - .8 * fl})`;
      put(S.qTitle, 0, 0, 1 + .012 * t, 1); S.qTitle.style.transformOrigin = '0 50%';
      put(S.badge, 0, 0, lerp(.8, 1, eOutBack(inv(-.15, .3, t))), 1, `rotate(${LAND ? 4 : 5}deg)`);
      const hop = [0.42, 0.74, 1.04, 1.34], pick = 1.66;
      S.opts.forEach((o, i) => {
        const p = eOutCubic(inv(-.22 + i * .09, .28 + i * .09, t));
        const hot = i === 0 && t >= pick ? 1 : clamp(1 - Math.abs(t - hop[i] - .14) / .2);
        const sel = i === 0 && t >= pick;
        put(o.e, LAND ? 0 : (1 - p) * 220, LAND ? (1 - p) * 130 : 0, 1 + .025 * hot, 1);
        o.e.style.boxShadow = `0 0 0 ${8 * hot}px ${S.BLUE},0 ${16 + 20 * hot}px ${40 + 30 * hot}px rgba(20,60,160,${.10 + .15 * hot})`;
        o.c.style.background = sel ? S.BLUE : '#fff'; o.c.style.color = sel ? '#fff' : S.NAVY;
      });
    }
    const chap = (C, at, times) => {
      const p = go(at + .22, .5); put(C.t, (1 - p) * -260, 0, 1, p);
      C.li.forEach((l, i) => {
        const q = go(times[i], .35); put(l.r, 0, (1 - q) * 60, l.z, q);
        l.tick.style.strokeDashoffset = 80 * (1 - inv(times[i] + .12, times[i] + .38, t));
      });
    };
    const inside = (n) => S.scenes[n].style.display !== 'none';

    if (inside('A')) {
      chap(S.A, T.A, [3.3, 4.1]);
      const p = go(T.A + .25, .7), pan = io(3.86, .55), z = S.phA.k;
      put(S.phA.e, 0, (1 - p) * 900 - pan * (LAND ? 700 * z / 1.55 : 0) - 6 * Math.sin(t * 1.6), 1, 1, `rotateY(${lerp(-26, LAND ? -9 : -4, p) + pan * 5}deg) rotateX(${lerp(14, 3, p)}deg)`);
      put(S.start, 0, 0, (1 + .09 * Math.sin(Math.PI * inv(3.2, 3.46, t))) * press(3.5));
      put(S.punch, 0, 0, (1 + .12 * Math.sin(Math.PI * inv(4.5, 4.8, t))) * press(4.86));
      ripple(S.tapA1, 330, 640, 44, 3.5, '255,255,255'); ripple(S.tapA2, 446, 1117, 40, LAND ? 4.86 : -9, '11,31,75');
    }
    if (!LAND && inside('A')) {
      const u = eOutBack(inv(4.0, 4.4, t), 1);
      put(S.daily, 0, (1 - u) * 900 + 6 * Math.sin(t * 1.9), 1, t > 4 ? 1 : 0, `rotate(${(1 - u) * -6}deg)`);
      put(S.punch2, 0, 0, (1 + .12 * Math.sin(Math.PI * inv(4.5, 4.8, t))) * press(4.86));
      ripple(S.tapA3, 374 * 1.94, 119 * 1.94, 70, 4.86, '11,31,75');
    }
    if (inside('B')) {
      chap(S.B, T.B, [8.1]);
      const p = go(T.B + .2, .7), k = pop(6.2, .5);
      put(S.phB.e, 0, (1 - p) * 900, 1, 1, `rotateY(${lerp(30, LAND ? -11 : 5, p) + 1.5 * Math.sin(t)}deg) rotateX(4deg)`);
      const cur = t < 6.0 ? 0 : t < 7.2 ? 1 : t < 7.75 ? 2 : 3;
      S.type.forEach((e, i) => { e.style.background = i === cur ? S.BLUE : '#F5F6FA'; e.style.color = i === cur ? '#fff' : '#111'; });
      put(S.panel, 0, (1 - go(6.1, .45)) * 260, lerp(.7, 1, k), inv(6.1, 6.25, t));
      const pos = keyAt([[6.9, 0], [7.14, 1], [7.5, 1], [7.74, 2], [8.12, 2], [8.3, 1], [8.42, 1], [8.6, 0], [8.7, 0], [8.95, 2]], t);
      S.slide.style.transform = `translateX(${pos * 305}px)`; S.modeW.style.transform = `translateX(${-pos * 305}px)`;
    }
    if (inside('C')) {
      chap(S.C, T.C, [10.45, 11.75]);
      const p = go(T.C + .15, .6), out = io(10.3, .45);
      const shake = t > 9.78 && t < 10.1 ? 9 * Math.sin((t - 9.78) * 60) * (1 - inv(9.78, 10.1, t)) : 0;
      put(S.phC.e, shake, (1 - p) * 900 + out * (LAND ? 290 : 330), 1, 1, `rotateY(${lerp(-24, LAND ? -8 : -3, p)}deg) rotateX(3deg)`);
      S.phC.e.style.filter = `brightness(${1 - .42 * io(10.5, .4)})`;
      const w = pop(9.76, .28);
      put(S.wrong, 0, 0, w, w > 0 ? 1 : 0); S.wrongRow.style.opacity = t > 9.76 ? 1 : 0;
      ripple(S.tapC, 210, 561, 40, 9.74, '11,31,75');
      // 错题卡缩进错题本
      const kc = S.phC.k, f = io(10.42, .5), x0 = (LAND ? 960 : (W - 538 * kc) / 2) + 21 * kc, y0 = (LAND ? 80 : 640) + 83 * kc;
      const cw = 496 * kc, ch = 220 * kc, x1 = LAND ? 1385 : 540, y1 = LAND ? 270 : 840;
      const cx = lerp(x0 + cw / 2, x1, f), cy = lerp(y0 + ch / 2, y1, f) - 120 * Math.sin(Math.PI * f) * (LAND ? .3 : 1);
      put(S.card, cx - cw / 2, cy - ch / 2, lerp(1, .12, f), t > 10.3 && f < 1 ? 1 - inv(.8, 1, f) : 0, `rotate(${-10 * f}deg)`);
      const b = pop(10.4, .45), hit = Math.sin(Math.PI * inv(10.88, 11.08, t));
      put(S.book, 0, (1 - go(10.4, .4)) * -260, lerp(.8, 1, b) * (1 + .05 * hit), inv(10.4, 10.5, t));
      put(S.bookI, 0, 0, 1 + .15 * hit); put(S.plus, 0, 0, pop(10.92, .35), t > 10.92 ? 1 : 0);
      put(S.know, 0, (1 - eOutBack(inv(11.5, 11.95, t), .9)) * 900, 1, t > 11.5 ? 1 : 0, `rotate(${(1 - go(11.5, .45)) * 5}deg)`);
      const kp = S.know.offsetWidth / 576;
      put(S.go, 0, 0, (1 + .14 * Math.sin(Math.PI * inv(12.05, 12.35, t))) * press(12.38));
      ripple(S.tapK, 457 * kp, 246 * kp, 60, 12.38, '11,31,75');
    }
    if (inside('D')) {
      chap(S.D, T.D, [13.86, 15.3]);
      const s = io(15.12, .45), a = eOutBack(inv(T.D + .25, T.D + .75, t), .9);
      const away = -s * (LAND ? 1100 : 0), awy = s * (LAND ? 0 : 1300), bob = (k) => 7 * Math.sin(t * 2 + k);
      const hl = (at) => .05 * Math.sin(Math.PI * inv(at, at + .4, t));
      S.week.style.zIndex = S.mock.style.zIndex = S.pk.style.zIndex = 1; S.phD.e.style.zIndex = 3;
      put(S.week, (1 - a) * 1100, (LAND ? -s * 1000 : awy) + bob(0), 1 + hl(13.95), 1, `rotate(${(1 - a) * 8}deg)`);
      const b = eOutBack(inv(T.D + .45, T.D + .95, t), .9), c = eOutBack(inv(T.D + .6, T.D + 1.1, t), .9);
      put(S.mock, 0, (1 - b) * 900 + s * 1300 + bob(1), 1 + 1.6 * hl(14.4), 1);
      put(S.pk, 0, (1 - c) * 900 + s * 1300 + bob(2), 1, 1);
      S.clock.textContent = `0天 14:20:${27 - Math.floor(clamp((t - 13.2) / .5, 0, 4))}`;
      const p = eOutCubic(inv(15.2, 15.7, t));
      put(S.phD.e, 0, (1 - p) * 1500 - io(15.75, .6) * (LAND ? 150 : 90), 1, t > 15.15 ? 1 : 0, `rotateY(${lerp(24, LAND ? -8 : -3, p)}deg) rotateX(3deg)`);
      const r = io(15.45, .55);
      S.ring.style.display = r >= 1 ? 'none' : 'block';
      S.ring.querySelector('path').style.strokeDashoffset = 414.7 * (1 - .4 * r);
      S.ringN.innerHTML = `${Math.round(40 * r)}<span style="font-size:15px"> %</span>`;
      S.dots.forEach((d, i) => put(d, 0, 0, pop(15.55 + i * .07, .25), 1));
    }
    if (inside('E')) {
      const g = io(18.3, .42), sc = LAND ? .74 : .82;
      S.cat.forEach((c, i) => {
        const p = eOutBack(inv(c.at - .06, c.at + .34, t), 1.2);
        const ox = c.x + c.w / 2 - W / 2, oy = c.y + c.h / 2 - (LAND ? 0 : 160);
        const z = lerp(1, sc, g);
        put(c.c, ox * (z - 1), oy * (z - 1) - g * (LAND ? 20 : 0) + 6 * Math.sin(t * 2.2 + i) * g, lerp(.92, 1, p) * z, lerp(.26, 1, inv(c.at - .06, c.at + .08, t)), `rotate(${(p - clamp(p)) * (i % 2 ? 20 : -20)}deg)`);
        c.v.forEach(e => { e.style.opacity = t > c.at + .03 ? 1 : 0; e.style.strokeDashoffset = 1 - io(c.at + .02, .45); });
        put(c.ck, 0, 0, pop(18.62 + i * .07, .3), t > 18.62 + i * .07 ? 1 : 0);
      });
      const m = inv(18.66, 18.86, t);
      put(S.many, 0, 0, lerp(1.6, 1, eOutCubic(m)) + .02 * inv(18.9, 20, t), m);
    }
    if (inside('F')) {
      const j = eInOutCubic(inv(21.12, 21.42, t));
      put(S.ansT, 0, (1 - go(20.14, .4)) * 90 - j * 120, 1 + .08 * Math.sin(Math.PI * inv(20.7, 21, t)), go(20.14, .3) * (1 - inv(0, .5, j)));
      const [ix, iy] = S.iconAt, is = S.iconS;
      S.big.forEach((b, i) => {
        const p = pop(20.12 + i * .07, .35), at = 20.68 + i * .08, k = inv(at, at + .12, t);
        const dx = ix + is / 2 - b.x - b.s / 2, dy = iy + is / 2 - b.y - b.s / 2;
        put(b.c, dx * j, dy * j, p * lerp(1, .35, j) * (1 + .1 * Math.sin(Math.PI * inv(at, at + .25, t))), p > 0 && j < 1 ? 1 : 0);
        put(b.b, 0, 0, lerp(.4, 1, k), k > 0 ? 1 : 0);
        b.tick.style.strokeDashoffset = 80 * (1 - inv(at + .05, at + .25, t));
      });
      const p = pop(21.36, .5), br = 1 + .012 * Math.sin((t - 21.9) * 3);
      put(S.icon, 0, t > 21.9 ? -8 * Math.sin((t - 21.9) * 2.4) : 0, p * br, p > 0 ? 1 : 0);
      const a = go(21.5, .4), d = LAND ? [120, 0] : [0, 70];
      put(S.slog, d[0] * (1 - a), d[1] * (1 - a), 1, a);
      const b = go(21.75, .35); put(S.lab, 0, 40 * (1 - b), 1, b); put(S.bar, 0, 60 * (1 - b), 1, b);
      const name = '环球网校快题库', n = Math.floor(clamp((t - 21.98) / .095, 0, 7));
      S.typed.innerHTML = name.slice(0, n) + `<span style="color:${S.BLUE};font-weight:400;opacity:${Math.floor(t * 2.6) % 2 ? .15 : 1}">|</span>`;
      const q = pop(22.45, .4), pul = t > 23.1 ? .025 * Math.sin((t - 23.1) * 7) : 0;
      put(S.dl, 0, 0, q * press(22.96) + pul, q > 0 ? 1 : 0);
      ripple(S.tapF, S.dl.offsetWidth * .62, 76, 62, 22.96, '255,255,255');
    }
  },
});
