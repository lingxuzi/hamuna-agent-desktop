// T-054 手机随手拍剪成片：4 段散步时随手拍的竖屏录像，切点全落在配乐的拍子上；镜头往上抬、往下低，画面就顺着那个方向接过去；横版不裁切，把竖拍素材排成三联画
// 风格提示词见 skills/ai-coding-video/styles/footage.md 的 T-054
const B = 60 / 79;                                   // 一拍（配乐 79 BPM，从小节第一拍起用）
const CUT = [0, 5, 9, 13, 19].map(b => b * B);        // 走出门 / 等车 / 灯笼 / 狗 / 完
const INK = '#17191c', LEAF = '#f0b429', ROAD = '#2f3542', RED = '#b81f38', DOOR = '#4c7a2f';

scene({
  id: 'T-054', name: '手机随手拍剪成片', dur: 14.43, still: 13.9,
  fonts: ["900 100px 'Noto Sans SC'"],
  text: '没什么事出门走等一群车先过去抬头，有灯笼低只狗它也',
  async init() {
    const v = {};
    for (const k of ['ground', 'cars1', 'cars2', 'cars3', 'lantern', 'dog']) v[k] = await loadVideo(k + '.mp4');
    return v;
  },
  async draw(ctx, t, s) {
    const u = SHORT / 1080, i = t < CUT[1] ? 0 : t < CUT[2] ? 1 : t < CUT[3] ? 2 : 3;
    ctx.imageSmoothingQuality = 'high';
    ctx.fillStyle = INK; ctx.fillRect(0, 0, W, H);

    // 四场的取帧：lt 是场内秒数，k = 1 是横版三联画里的另一格
    const beat = lt => Math.floor(lt / B + 1e-6);
    const clip = [
      async (lt, k) => ({ el: await s.ground.at(Math.max(0, lt - B - k * B / 4)), z: 1 + k * .75 * smooth(2.4 * B, 5 * B, lt), fx: .86, fy: .43 }),   // 先停一拍看脚下，再抬头；另一格推近街上的灯笼
      async (lt, k) => {                                                                      // 一拍切一段车流
        const b = Math.min(3, Math.max(0, beat(lt))), r = lt - b * B;
        const [n, o] = (k ? [['cars2', 0], ['cars3', 0], ['cars3', B], ['cars1', 0]] : [['cars1', 0], ['cars2', 0], ['cars3', 0], ['cars3', B]])[b];
        return { el: await s[n].at(Math.max(0, r) + o), z: 1 };
      },
      async (lt, k) => ({ el: await s.lantern.at(Math.max(0, lt) + k * .8), z: k ? 2.05 : 1 + .05 * inv(0, 4 * B, lt), fx: k ? .47 : .42, fy: k ? .45 : .4 }),
      async lt => ({ el: await s.dog.at(Math.max(0, lt)), z: 1 + .07 * smooth(2.2, 6 * B, lt), fx: .72, fy: LAND ? lerp(.36, .62, smooth(0, 2.3, lt)) : .6 }),
    ];
    const pane = async (n, lt, k, x, w, dy = 0) => {
      const c = await clip[n](lt, k);
      drawCover(ctx, c.el, x, dy, w, H, { zoom: c.z, fx: c.fx, fy: c.fy });
    };

    // 字：按拍子一行一行出
    const words = [
      [[.25, '没什么事'], [3, '出门走走']],
      [[0, '等一群车'], [2, '先过去']],
      [[0, '抬头，'], [1, '有灯笼']],
      t < CUT[3] + 3 * B ? [[0, '低头，'], [1, '有只狗']] : [[3, '它也'], [4, '没什么事']],
    ];
    const say = (n, lt, x, y, size, color, shadow) => {
      const late = n > 1 && lt < B ? .16 : 0;                 // 等画面接过来再出字
      ctx.save(); ctx.font = `900 ${size}px 'Noto Sans SC'`; ctx.textAlign = 'left'; ctx.textBaseline = 'alphabetic';
      words[n].forEach(([b, w], j) => {
        const p = eOutCubic(inv(b * B + late, b * B + late + .22, lt)); if (p <= 0) return;
        ctx.globalAlpha = p; if (shadow) { ctx.shadowColor = 'rgba(0,0,0,.55)'; ctx.shadowBlur = 26 * u; }
        ctx.fillStyle = color; ctx.fillText(w, x, y + j * size * 1.28 + (1 - p) * 26 * u);
      });
      ctx.restore();
    };

    // 转场：灯笼从上面下来（抬头），狗从下面上来（低头）；车流是硬切
    const lt = t - CUT[i], dir = [0, 0, -1, 1][i];
    if (!LAND) {
      const q = dir ? eInOutCubic(inv(0, .3, lt)) : 1;
      if (q < 1) await pane(i - 1, CUT[i] - CUT[i - 1] - 1 / 30, 0, 0, W, -dir * q * H);
      await pane(i, lt, 0, 0, W, dir * (1 - q) * H);
      const g = ctx.createLinearGradient(0, H * .55, 0, H * .92);
      g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,' + [.42, .42, .72, .42][i] + ')'); ctx.fillStyle = g; ctx.fillRect(0, H * .55, W, H * .45);
      say(i, lt, 84 * u, H * .735, 148 * u, '#fff', true);
      return;
    }
    // 横版：三格一屏，竖拍的画面整格放进去，剩一格放字；字格的颜色取自那一场的画面
    const C = W / 3, G = 5 * u;
    const LAY = [['v0', 'v1', 'T'], ['T', 'v0', 'v1'], ['v0', 'T', 'v1'], ['w', null, 'T']];
    const BG = [LEAF, ROAD, RED, DOOR], FG = [INK, '#fff', '#fff', '#fff'];
    const paint = async (n, l, c, dy) => {
      const m = LAY[n][c]; if (!m) return;
      if (m === 'T') { ctx.fillStyle = BG[n]; ctx.fillRect(c * C, dy, C, H); ctx.save(); ctx.translate(0, dy); say(n, l, c * C + 58 * u, H * .47, 130 * u, FG[n]); ctx.restore(); }
      else if (m === 'w') await pane(n, l, 0, 0, 2 * C, dy);
      else await pane(n, l, +m[1], c * C, C, dy);
    };
    for (let c = 0; c < 3; c++) {
      if (i === 0) { await paint(0, lt, c, 0); continue; }
      const q = dir ? eInOutCubic(inv(c * .06, .3 + c * .06, lt)) : 1;
      ctx.save(); ctx.beginPath(); ctx.rect(i === 3 && c < 2 ? 0 : c * C, 0, i === 3 && c < 2 ? 2 * C : C, H); ctx.clip();
      if (q < 1) { const o = CUT[i] - CUT[i - 1] - 1 / 30; await paint(i - 1, o, c, -dir * q * H); if (i === 3 && c === 0) await paint(2, o, 1, -dir * q * H); }
      if (!(i === 3 && c === 1)) await paint(i, lt, c, dir * (1 - q) * H);
      ctx.restore();
    }
    ctx.fillStyle = INK;
    for (const c of [1, 2]) if (!(i === 3 && c === 1 && lt > .36)) ctx.fillRect(c * C - G / 2, 0, G, H);
  }
});
