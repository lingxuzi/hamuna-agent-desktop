// T-055 真人动手教程：一条 2 分钟的第一人称实拍剪成 7 步，浅色字板写步骤和提醒，画面只留手上的动作；布粉前后定格并排比，萃取用放大镜圈出来
// 风格提示词见 skills/ai-coding-video/styles/footage.md 的 T-055
const BT = 60 / 70;                                   // 一拍（配乐 70 BPM）
const CREAM = '#f4ecdf', INK = '#2f1c12', SOFT = '#8a7362', CYAN = '#1f97a6', WARN = '#cf4f1f';
const STEP = ['称豆', '磨豆', '布粉', '压粉', '上机', '打奶', '拉花'];
// f 素材，q 几拍，n 第几步，cx cy 取景中心（原片 540×960 的坐标），tip 说明，warn 容易错的地方
const SHOTS = [
  { f: 'hero', q: 4, n: 0, cx: 270, cy: 440 },
  { f: 's1', q: 4, n: 1, cx: 270, cy: 560, tip: '称多少，看你的粉碗能装多少' },
  { f: 's2a', q: 2, n: 2, cx: 270, cy: 420, tip: '豆子全倒进去' },
  { f: 's2b', q: 3, n: 2, cx: 270, cy: 500, tip: '声音变空，就是磨完了' },
  { f: 's3a', q: 4, n: 3, cx: 270, cy: 590, tip: '粉杯扣住手柄，一起翻过来' },
  { f: 's3b', q: 3, n: 3, cx: 270, cy: 610, tip: '布粉器贴着边转几圈' },
  { f: 'cmp', q: 3, n: 3, warn: '粉面不平，水会往一边跑' },
  { f: 's4a', q: 3, n: 4, cx: 270, cy: 610, warn: '垂直往下压，别歪' },
  { f: 's4b', q: 2, n: 4, cx: 270, cy: 620, tip: '盖张滤纸，没有也行' },
  { f: 's5a', q: 2, n: 5, cx: 270, cy: 440, tip: '手柄扣紧' },
  { f: 's5b', q: 2, n: 5, cx: 270, cy: 500, tip: '杯子放到出水口下面' },
  { f: 's5c', q: 3, n: 5, cx: 270, cy: 520, warn: '先空放一下蒸汽，把水排掉' },
  { f: 's6a', q: 4, n: 6, cx: 270, cy: 510, tip: '喷头埋进牛奶，缸壁烫手就停' },
  { f: 's6b', q: 3, n: 6, cx: 270, cy: 510, tip: '同时，咖啡在旁边流', lens: [88, 474] },
  { f: 's6c', q: 2, n: 6, cx: 270, cy: 510, warn: '马上擦喷管，奶干了难洗' },
  { f: 's7', q: 7, n: 7, cx: 270, cy: 450, tip: '先高一点倒，快满时贴近，左右晃' },
  { f: 'end', q: 4, n: 8, cx: 240, cy: 420 },
];
let at = 0; for (const s of SHOTS) { s.t0 = at * BT; at += s.q; s.t1 = at * BT; }

scene({
  id: 'T-055', name: '真人动手教程', dur: 47.14, still: 21,
  fonts: ["900 100px 'Noto Sans SC'", "700 40px 'Noto Sans SC'"],
  text: '一上下不也了人会住你倒做停先全几出别到前动压去变口右同后咖啡喷器圈在垂埋壁声多头奶好子完家容少就左布干平张往快手打扣把拉拿掉排擦放教旁时易是晃有机来杯柄步歪水汽没洗流满滤点烫牛的盖直看真着碗磨称程空管粉紧纸缸翻能花蒸行装豆贴起跑跟转边过近进铁错难面音马高，0123456789',
  async init() {
    const v = {};
    for (const s of SHOTS) if (!['cmp', 'end'].includes(s.f)) v[s.f] = await loadVideo(s.f + '.mp4');
    v.cmp0 = await loadVideo('cmp0.mp4'); v.cmp1 = await loadVideo('cmp1.mp4');
    return v;
  },
  async draw(ctx, t, v) {
    const u = SHORT / 1080, s = SHOTS.find(x => t < x.t1 - 1e-6) || SHOTS[SHOTS.length - 1], lt = t - s.t0, d = s.t1 - s.t0;
    ctx.imageSmoothingQuality = 'high'; ctx.textBaseline = 'alphabetic';
    const F = (w, px) => `${w} ${px * u}px 'Noto Sans SC'`;
    const open = s.n === 0, end = s.n === 8;
    // 版面：横版左边字板、右边画面；竖版上面字板、下面画面
    const PW = LAND ? 720 * u : W, PH = LAND ? H : 520 * u;
    const [vx, vy, vw, vh] = LAND ? [PW, 0, W - PW, H] : [0, PH, W, H - PH];

    // 按原片坐标取景：把 (cx, cy) 放到框中间，不露边
    const shot = (el, x, y, w, h, cx, cy, z = 1) => {
      const k = Math.max(w / 540, h / 960) * z, sw = w / k, sh = h / k;
      const sx = clamp(cx - sw / 2, 0, 540 - sw), sy = clamp(cy - sh / 2, 0, 960 - sh);
      ctx.drawImage(el, sx, sy, sw, sh, x, y, w, h);
      return (px, py) => [x + (px - sx) * k, y + (py - sy) * k];
    };
    const pill = (txt, x, y, bg) => {
      ctx.font = F(700, 46); const w = ctx.measureText(txt).width + 56 * u;
      rr(ctx, x, y, w, 82 * u, 41 * u); ctx.fillStyle = bg; ctx.fill();
      ctx.fillStyle = '#fff'; ctx.textAlign = 'left'; ctx.fillText(txt, x + 28 * u, y + 58 * u);
    };

    ctx.fillStyle = CREAM; ctx.fillRect(0, 0, W, H);
    if (s.f === 'cmp') {                                // 定格并排：布粉前、布粉后，圈住粉面
      const a = await v.cmp0.at(.1), e = await v.cmp1.at(.2), open2 = eInOutCubic(inv(.8 * BT, .8 * BT + .35, lt)), push = 1 + .05 * lt / d;
      const S0 = (LAND ? 2.7 : 3) * u * push;             // 先一整块看布粉前，再让出一半给布粉后
      const cell = (el, x, y, w, h, cx, cy, ry, c, from, tag) => {
        if (w < 2 || h < 2) return;
        ctx.save(); ctx.beginPath(); ctx.rect(x, y, w, h); ctx.clip();
        const f = shot(el, x, y, w, h, cx, cy, S0 / Math.max(w / 540, h / 960)), [px, py] = f(cx, ry), p = eOutCubic(inv(from, from + .45, lt));
        if (p > 0) { ctx.strokeStyle = c; ctx.lineWidth = 9 * u; ctx.lineCap = 'round'; ctx.beginPath(); ctx.arc(px, py, (LAND ? 175 : 190) * u, -2, -2 + TAU * p); ctx.stroke(); }
        pill(tag, x + 36 * u, y + 36 * u, c); ctx.restore();
      };
      const w = LAND ? lerp(vw, vw / 2, open2) : vw, h = LAND ? vh : lerp(vh, vh / 2, open2);
      cell(a, vx, vy, w, h, 266, LAND ? 610 : 590, 576, WARN, .2, '布粉前');
      const bx = LAND ? vx + w : vx, by = LAND ? vy : vy + h;
      cell(e, bx, by, LAND ? vw / 2 : vw, LAND ? vh : vh / 2, 346, LAND ? 700 : 708, 706, CYAN, 1.35 * BT, '布粉后');
      ctx.fillStyle = CREAM; LAND ? ctx.fillRect(bx - 4 * u, 0, 8 * u, H) : ctx.fillRect(0, by - 4 * u, W, 8 * u);
    } else {
      const el = end ? await v.s7.at(7 * BT + Math.min(lt, .9)) : await v[s.f].at(lt + .03);
      const f = shot(el, vx, vy, vw, vh, s.cx, s.cy, end ? 1 + .12 * eOutCubic(inv(.6, d, lt)) : 1);
      if (s.lens) {                                     // 放大镜：看清咖啡流进杯子
        const p = eOutBack(inv(.25, .6, lt), 1.1), [x, y] = f(...s.lens), r = 118 * u * p;
        const X = vx + vw - 285 * u, Y = vy + (LAND ? 300 : 310) * u, R = 250 * u * p;
        if (p > 0) {
          ctx.strokeStyle = '#fff'; ctx.lineWidth = 7 * u;
          ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.stroke();
          const g = Math.atan2(Y - y, X - x);
          ctx.beginPath(); ctx.moveTo(x + Math.cos(g) * r, y + Math.sin(g) * r); ctx.lineTo(X - Math.cos(g) * R, Y - Math.sin(g) * R); ctx.stroke();
          ctx.save(); ctx.beginPath(); ctx.arc(X, Y, R, 0, TAU); ctx.clip();
          const k = 4.2 * u, sr = 250 * u / k; ctx.drawImage(el, Math.max(0, s.lens[0] - sr), s.lens[1] - sr, 2 * sr, 2 * sr, X - 250 * u, Y - 250 * u, 500 * u, 500 * u);
          ctx.restore(); ctx.beginPath(); ctx.arc(X, Y, R, 0, TAU); ctx.stroke();
        }
      }
    }

    // 字板
    ctx.textAlign = 'left';
    if (open) {
      const x = LAND ? 72 * u : 64 * u, y = LAND ? 400 * u : 176 * u, sz = LAND ? 134 : 132;
      ['在家做', '一杯拿铁'].forEach((w, j) => {
        const p = eOutCubic(inv(j * .2, j * .2 + .35, lt)); ctx.globalAlpha = p;
        ctx.fillStyle = INK; ctx.font = F(900, sz); ctx.fillText(w, x, y + j * sz * 1.22 * u + (1 - p) * 24 * u);
      });
      ctx.globalAlpha = eOutCubic(inv(BT, BT + .35, lt)); pill('7 步，跟着做', x, y + (sz * 1.22 + (LAND ? 52 : 44)) * u, CYAN);
      ctx.globalAlpha = 1; return;
    }
    const x = LAND ? 72 * u : 64 * u;
    if (end) {
      const p = eOutCubic(inv(0, .35, lt)); ctx.globalAlpha = p;
      ctx.fillStyle = INK; ctx.font = F(900, LAND ? 150 : 130); ctx.fillText('做好了', x, (LAND ? 330 : 232) * u);
      ctx.globalAlpha = 1;
      const col = LAND ? 2 : 4, cw = LAND ? 290 * u : 244 * u, ch = LAND ? 98 * u : 88 * u, y0 = (LAND ? 480 : 336) * u;
      STEP.forEach((w, j) => {
        ctx.globalAlpha = eOutCubic(inv(.3 + j * .1, .55 + j * .1, lt));
        const X = x + (j % col) * cw, Y = y0 + Math.floor(j / col) * ch;
        ctx.font = F(900, 50); ctx.fillStyle = CYAN; ctx.fillText(j + 1, X, Y); ctx.fillStyle = INK; ctx.font = F(700, 54); ctx.fillText(w, X + 48 * u, Y);
      });
      ctx.globalAlpha = 1; return;
    }
    // 第几步：数字换的时候往上推一下
    const first = SHOTS.find(z => z.n === s.n), last = SHOTS.filter(z => z.n === s.n).pop();
    const p = eOutCubic(inv(0, .3, t - first.t0)), q = eOutCubic(inv(0, .25, lt));
    ctx.globalAlpha = p; ctx.fillStyle = CYAN; ctx.font = F(900, LAND ? 300 : 250);
    ctx.fillText(s.n, x - 10 * u, (LAND ? 400 : 270) * u + (1 - p) * 40 * u);
    ctx.fillStyle = INK; ctx.font = F(900, LAND ? 140 : 150); ctx.fillText(STEP[s.n - 1], LAND ? x : x + 210 * u, (LAND ? 580 : 252) * u);
    ctx.globalAlpha = q;
    const txt = s.warn || s.tip, px = LAND ? 54 : 60;
    let y = (LAND ? 700 : 392) * u, tx = x;
    if (s.warn) {
      ctx.font = F(700, 40); const w = 164 * u;
      if (LAND) { rr(ctx, x, y - 52 * u, w, 66 * u, 12 * u); ctx.fillStyle = WARN; ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText('容易错', x + 22 * u, y - 5 * u); y += 96 * u; }
      else { rr(ctx, x + 560 * u, 176 * u, w, 72 * u, 14 * u); ctx.fillStyle = WARN; ctx.fill(); ctx.fillStyle = '#fff'; ctx.fillText('容易错', x + 582 * u, 226 * u); }
    }
    ctx.font = F(700, px); ctx.fillStyle = s.warn ? WARN : INK;
    const mw = LAND ? PW - 144 * u : W - 2 * x;
    (ctx.measureText(txt).width > mw ? txt.split(/(?<=，)/) : [txt]).flatMap(l => wrapCJK(ctx, l, mw)).forEach((l, j) => ctx.fillText(l, tx, y + j * px * 1.4 * u));
    ctx.globalAlpha = 1;
    // 进度：7 段
    const bw = (LAND ? PW - 144 * u : W - 128 * u), g = 12 * u, w1 = (bw - 6 * g) / 7, by = LAND ? H - 96 * u : PH - 32 * u;
    for (let j = 0; j < 7; j++) {
      const X = x + j * (w1 + g), z = j + 1 < s.n ? 1 : j + 1 > s.n ? 0 : inv(first.t0, last.t1, t);
      ctx.fillStyle = '#dccdb8'; ctx.fillRect(X, by, w1, 12 * u); ctx.fillStyle = CYAN; ctx.fillRect(X, by, w1 * z, 12 * u);
    }
  }
});
