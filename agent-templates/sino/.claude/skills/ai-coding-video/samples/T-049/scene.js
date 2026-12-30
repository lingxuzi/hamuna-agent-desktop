// T-049 立体纸楼年报：一本翻开的纸质年报，四季营收从纸面立起成一组纸建筑；窗灯是客户留存，三季度塌下的一角是丢掉的毛利，下季度用朱红砖补上
// 素材：数据（季度经营 CSV）；旁白（公开音色）；配乐 CC0
scene({
  id: 'T-049',
  name: '立体纸楼年报',
  dur: 15,
  still: 8.6,
  libs: ['three'],
  fonts: ["900 60px 'Noto Serif SC'", "700 40px 'Noto Serif SC'", "italic 400 40px 'Playfair Display'", "400 40px 'Bebas Neue'", "700 30px 'Noto Sans SC'"],
  text: '低点已到星云智造年度经营汇报全年营收万元客户留存率三季度毛利率交付成本拉低下季度聚焦降本与智算收尾一二三四季度单位百万盏灯亮着个百分点企业智算套件进度待补上目录页营收毛利留存交付项目核心网关重构边缘计算平台多云调度引擎正常偏高模拟升至',

  async init() {
    const A = await loadAssets(), rows = parseCSV(await loadText('quarterly_ops.csv'));
    const D = three3d({ fov: 30, near: .5, far: 80 }), T = D.THREE;
    const acc = accum3d(D, { n: +(Q.get('n') || 9), key: { pos: [-6, 8.5, 5], size: 2.2, color: '#fff3e2', intensity: 2.7 }, dome: { color: '#eaf0ff', intensity: 1.0 }, center: [0, 1.5, 0], radius: 11, map: 2048, ao: .35, exposure: 1.0, bloom: .1, bloomAt: 1.2, vignette: .16, shutter: .4, tone: .55 });
    D.scene.background = new T.Color('#CDBD9F');
    D.scene.add(new T.HemisphereLight('#fff8ea', '#e6d6ba', 1.05));
    const PAPER = '#FBF6EA', RED = '#CF3A1E';
    const std = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .95, metalness: 0, ...o });

    // ---- 年报内页（跨页）：印着季度表和营收刻度 ----
    const PW = 17, PD = 12.4, px = 200;
    const tex = texFrom(PW * px, PD * px, (g, w, h) => {
      g.scale(px, px); g.fillStyle = '#F4ECDB'; g.fillRect(0, 0, PW, PD);
      const S = "'Noto Serif SC'"; const ink = '#231E19';
      const X = x => x + PW / 2, Z = z => z + PD / 2;
      g.fillStyle = ink; g.fillRect(X(-7.9), Z(-5.55), 15.8, .05);
      g.font = `900 .62px ${S}`; g.fillText('星云智造', X(-7.9), Z(-4.75)); g.font = `italic 400 .5px 'Playfair Display'`; g.fillText('Annual Report 2025', X(-4.9), Z(-4.78));
      g.textAlign = 'right'; g.font = `400 .5px 'Bebas Neue'`; g.fillText('29', X(7.9), Z(-4.78)); g.textAlign = 'left';
      // 四块地基：编号、季度、营收
      rows.forEach((r, i) => {
        const x = -5.1 + i * 3.4; g.strokeStyle = ink; g.lineWidth = .025; g.strokeRect(X(x - 1.12), Z(-1.12), 2.24, 2.24);
        g.fillStyle = ink; g.textAlign = 'left'; g.font = `400 1.02px 'Bebas Neue'`; g.fillText(r.quarter, X(x - 1.12), Z(2.28));
        g.textAlign = 'right'; g.font = `400 .74px 'Bebas Neue'`; g.fillStyle = RED; g.fillText(r.revenue_m.toFixed(1), X(x + 1.12), Z(2.26));
        g.fillStyle = '#6b6054'; g.font = `700 .24px ${S}`; g.fillText('营收 百万元', X(x + 1.12), Z(2.62));
        // 下方小表：真实读自 CSV
        const tb = [['毛利率', r.margin_pct + '%'], ['留存率', r.retention_pct + '%'], ['交付', r.delivery_pct + '%'], [r.project, r.progress_pct + '%']];
        tb.forEach(([k, v], n) => { const z = 3.3 + n * .46; g.fillStyle = ink; g.fillRect(X(x - 1.12), Z(z - .33), 2.24, .012); g.textAlign = 'left'; g.font = `700 .24px ${S}`; g.fillText(k, X(x - 1.12), Z(z)); g.textAlign = 'right'; g.font = `400 .3px 'Bebas Neue'`; g.fillText(v, X(x + 1.12), Z(z)); });
      });
      const R = mulberry32(9); for (let i = 0; i < 9000; i++) { g.fillStyle = `rgba(${R() < .5 ? '90,70,40' : '255,255,255'},${R() * .07})`; g.fillRect(R() * PW, R() * PD, .015 + R() * .09, .012); }
      const gt = g.createLinearGradient(PW / 2 - 1, 0, PW / 2 + 1, 0); gt.addColorStop(0, 'rgba(60,40,20,0)'); gt.addColorStop(.5, 'rgba(60,40,20,.2)'); gt.addColorStop(1, 'rgba(60,40,20,0)'); g.fillStyle = gt; g.fillRect(PW / 2 - 1, 0, 2, PD);
    });
    tex.anisotropy = 16;
    const page = new T.Mesh(new T.PlaneGeometry(PW, PD), std('#ffffff', { map: tex })); page.rotation.x = -Math.PI / 2; page.receiveShadow = true; D.scene.add(page);
    for (let k = 1; k < 7; k++) { const b = new T.Mesh(new T.BoxGeometry(PW + k * .05, .05, PD + k * .04), std(k % 2 ? '#E9DFC9' : '#F6EFE0')); b.position.set((hash1(k) - .5) * .06, -.03 - k * .055, (hash1(k + 9) - .5) * .05); b.receiveShadow = true; D.scene.add(b); }
    const cover = new T.Mesh(rboxGeo(PW + .8, .14, PD + .7, .06), std('#8E2415', { roughness: .7 })); cover.position.y = -.5; cover.receiveShadow = true; D.scene.add(cover);
    const desk = new T.Mesh(new T.PlaneGeometry(120, 120), std('#CDBD9F')); desk.rotation.x = -Math.PI / 2; desk.position.y = -.57; desk.receiveShadow = true; D.scene.add(desk);

    // ---- 四栋纸楼：高度 = 营收，层高固定 ----
    const S0 = 1.9, FH = .42, UNIT = .165;
    const lit = new T.MeshStandardMaterial({ color: '#ffffff', emissive: '#000000', roughness: .6 });
    const box = new T.BoxGeometry(1, 1, 1), M = new T.Matrix4(), towers = [], wins = [];
    const shade = o => { o.castShadow = o.receiveShadow = true; return o; };
    const slab = (g, x, y, z, w, h, d, m) => { const b = shade(new T.Mesh(box, m)); b.position.set(x, y, z); b.scale.set(w, h, d); g.add(b); return b; };
    const wall = std(PAPER), edge = std('#FFFDF6'), core = std(RED);
    const CUT = .92, CUTF = 3;                                             // 三季度缺的一角：平面 0.92×0.92、三层高 ≈ 全楼体积的 6.4%
    rows.forEach((r, i) => {
      const g = new T.Group(); g.position.set(-5.1 + i * 3.4, 0, 0); D.scene.add(g);
      const F = Math.round(r.revenue_m * UNIT / FH), h = F * FH, q3 = i === 2, y1 = q3 ? h - CUTF * FH : h;
      slab(g, 0, y1 / 2, 0, S0, y1, S0, wall);
      if (q3) {                                                            // 上三层：L 形，切面露出朱红纸芯
        slab(g, -CUT / 2, y1 + CUTF * FH / 2, 0, S0 - CUT, CUTF * FH, S0, wall); slab(g, (S0 - CUT) / 2, y1 + CUTF * FH / 2, -CUT / 2, CUT, CUTF * FH, S0 - CUT, wall);
        slab(g, S0 / 2 - CUT + .006, y1 + CUTF * FH / 2, S0 / 2 - CUT / 2, .012, CUTF * FH, CUT, core); slab(g, S0 / 2 - CUT / 2, y1 + CUTF * FH / 2, S0 / 2 - CUT + .006, CUT, CUTF * FH, .012, core); slab(g, S0 / 2 - CUT / 2, y1 + .006, S0 / 2 - CUT / 2, CUT, .012, CUT, core);
      }
      for (let f = 0; f <= F; f++) {                                       // 每层出挑的楼板，像一层层叠起来的卡纸
        const y = f * FH, o = f === F ? .16 : .1, th = f === F ? .07 : .035;
        if (q3 && f > F - CUTF) { slab(g, -CUT / 2 - o / 4, y, 0, S0 - CUT + o / 2, th, S0 + o, edge); slab(g, (S0 - CUT) / 2 + o / 4, y, -CUT / 2 - o / 4, CUT + o / 2, th, S0 - CUT + o / 2, edge); }
        else slab(g, 0, y, 0, S0 + o, th, S0 + o, edge);
      }
      if (!q3) { slab(g, -.3, h + .2, -.3, .7, .4, .7, wall); if (i === 3) slab(g, -.3, h + .75, -.3, .05, 1.1, .05, core); }
      for (let f = 0; f < F; f++) for (let s = 0; s < 4; s++) for (let k = 0; k < 4; k++) {
        const u = (k - 1.5) * .44, y = f * FH + FH / 2, d = S0 / 2 + .004;
        const p = [[u, y, d, .27, .24, .02], [d, y, u, .02, .24, .27], [u, y, -d, .27, .24, .02], [-d, y, u, .02, .24, .27]][s];
        const gone = q3 && f >= F - CUTF && ((s === 0 && u > S0 / 2 - CUT) || (s === 1 && u > S0 / 2 - CUT));
        wins.push({ tw: i, p, gone, f, F, r: hash1(wins.length * 3 + 11) });
      }
      towers.push({ g, h, F });
    });
    // 96.4% 的窗亮着
    const order = wins.map((w, i) => i).sort((a, b) => wins[a].r - wins[b].r), dark = Math.round(wins.length * (1 - rows[3].retention_pct / 100));
    // 让不亮的窗散在朝镜头的两面，看得见
    let dk = 0; for (const i of order) { const s = Math.floor((i % 16) / 4); if (dk < dark && s < 2 && !wins[i].gone) { wins[i].dark = true; dk++; } }
    const winM = new T.InstancedMesh(box, new T.MeshStandardMaterial({ roughness: .5 }), wins.length); winM.instanceColor = new T.InstancedBufferAttribute(new Float32Array(wins.length * 3), 3); winM.frustumCulled = false; D.scene.add(winM);
    // 掉下来的纸砖：3 层 × 3 × 3
    const N = 3, bits = [], t3 = towers[2], bs = CUT / N;
    for (let f = 0; f < CUTF; f++) for (let a = 0; a < N; a++) for (let b = 0; b < N; b++) {
      const k = bits.length, m = std(PAPER), o = shade(new T.Mesh(new T.BoxGeometry(bs * .97, FH * .97, bs * .97), m));
      D.scene.add(o); const R = n => hash1(k * 13 + n * 7 + 5);
      bits.push({ o, m, home: [t3.g.position.x + S0 / 2 - CUT + bs * (a + .5), t3.h - CUTF * FH + FH * (f + .5), S0 / 2 - CUT + bs * (b + .5)], v: [.35 + a * .45 + R(1) * 1.0, .5 + R(2) * .8, .8 + b * .5 + R(3) * 1.5], w: [(R(4) - .5) * 9, (R(5) - .5) * 7, (R(6) - .5) * 9], d: (CUTF - 1 - f) * .13 + (N - 1 - a) * .05 + (N - 1 - b) * .05 + R(7) * .06, yaw: R(8) * 3, back: R(9) * .5 + f * .28 });
    }
    return { A, rows, D, T, acc, towers, wins, winM, bits, FH, M };
  },

  draw(ctx, t, s) {
    const { T, D, acc, towers, wins, winM, bits, FH } = s, U = SHORT / 1080, RED = '#CF3A1E', INK = '#231E19';
    const V = new T.Vector3(), Qn = new T.Quaternion(), Sc = new T.Vector3(), E = new T.Euler(), col = new T.Color(), c0 = new T.Color('#EDE3CD'), cL = new T.Color('#FFB52E'), cD = new T.Color('#6F675C'), cP = new T.Color('#FBF6EA'), cR = new T.Color(RED);
    const T_FALL = 6.75, T_BACK = 11.0;
    const rise = (i, x) => eOutBack(inv(.75 + i * .42, 1.75 + i * .42, x), .9);
    // 镜头：[目标x,y,z, 方位角, 俯角, 距离]
    const KEY = LAND
      ? [[0, [0, -.4, .7, -.1, 1.12, 24]], [2.4, [-.5, 1.7, .5, -.34, .44, 25.6]], [4.1, [-.5, 1.9, .4, -.28, .38, 24.6]], [6.2, [-.2, 1.8, .4, -.16, .34, 23]], [7.3, [.9, 1.3, .8, .46, .4, 16.6]], [10.3, [.9, 1.15, .9, .54, .45, 16]], [11.6, [.7, 1.9, .5, .48, .4, 19.5]], [15, [-.7, 1.8, .5, .34, .4, 25.6]]]
      : [[0, [0, -.4, .4, -.2, 1.2, 33]], [2.4, [0, 2.4, .4, -.8, .5, 35]], [4.1, [0, 2.4, .4, -.76, .46, 34]], [6.2, [.2, 2.4, .4, -.6, .42, 31]], [7.3, [1.7, 2.3, .8, .62, .42, 21]], [10.3, [1.7, 2.2, .9, .72, .46, 20.5]], [11.6, [1.7, 2.4, .5, .72, .44, 26]], [15, [.2, 2.5, .4, .8, .48, 34]]];
    acc.frame(t, x => {
      towers.forEach((w, i) => { w.g.position.y = (rise(i, x) - 1) * (w.h + 1.5); });
      const all = inv(4.15, 5.7, x);
      wins.forEach((w, i) => {
        const g = towers[w.tw].g.position, p = w.p, on = w.gone ? 0 : 1;
        V.set(g.x + p[0], g.y + p[1], g.z + p[2]); Sc.set(p[3] * on, p[4] * on, p[5] * on); Qn.identity(); s.M.compose(V, Qn, Sc); winM.setMatrixAt(i, s.M);
        const l = smooth(0, .12, all * 1.1 - w.r * .98); col.copy(c0).lerp(w.dark ? cD : cL, l); if (!w.dark) col.multiplyScalar(1 + l * .55); winM.setColorAt(i, col);
      });
      winM.instanceMatrix.needsUpdate = winM.instanceColor.needsUpdate = true;
      const g3 = towers[2].g.position.y;
      bits.forEach(b => {
        const u = Math.max(0, x - T_FALL - b.d), rest = FH * .5 * .97, y0 = b.home[1], G = 11;
        const tl = (b.v[1] + Math.sqrt(b.v[1] ** 2 + 2 * G * (y0 - rest))) / G, q = Math.min(u, tl), sl = u > tl ? (1 - Math.exp(-(u - tl) * 5)) * .22 : 0;
        let px = b.home[0] + b.v[0] * (q + sl), py = y0 + b.v[1] * q - G / 2 * q * q, pz = b.home[2] + b.v[2] * (q + sl);
        if (u > tl) { const z = u - tl; py = rest + Math.abs(Math.sin(z * 9)) * .16 * Math.exp(-z * 6); }
        const k = u > 0 ? q : 0; let rx = b.w[0] * k, ry = b.w[1] * k, rz = b.w[2] * k;
        const st = smooth(tl * .72, tl, u); rx = lerp(rx, 0, st); rz = lerp(rz, 0, st); ry = lerp(ry, b.yaw, st);
        const h = eInOutCubic(inv(T_BACK + b.back, T_BACK + b.back + .75, x));
        px = lerp(px, b.home[0], h); pz = lerp(pz, b.home[2], h); py = lerp(py, b.home[1], h) + Math.sin(h * Math.PI) * 1.3; ry *= 1 - h;
        b.o.position.set(px, py + g3, pz); b.o.rotation.set(rx, ry, rz); b.m.color.copy(cP).lerp(cR, smooth(T_BACK - .3 + b.back * .6, T_BACK + .2 + b.back, x));
      });
      const c = keyAt(KEY, x), cam = D.camera; cam.fov = LAND ? 30 : 32;
      const [tx, ty, tz, az, el, d] = c, dr = Math.sin(x * .4) * .015;
      cam.position.set(tx + Math.sin(az + dr) * Math.cos(el) * d, ty + Math.sin(el) * d, tz + Math.cos(az + dr) * Math.cos(el) * d); cam.lookAt(tx, ty, tz);
      if (LAND) cam.setViewOffset(W, H, -W * lerp(.215, .135, smooth(1.2, 2.6, x)), 0, W, H); else cam.setViewOffset(W, H, 0, -H * lerp(.2, .1, smooth(.6, 2.2, x)), W, H);
      cam.updateProjectionMatrix();
      return { focus: d, aperture: .05 };
    });
    ctx.drawImage(D.canvas, 0, 0, W, H);

    // ---------- 版面文字：衬线大字压在留白处 ----------
    const SE = "'Noto Serif SC'", L = LAND ? 96 : 72, TOP = LAND ? 120 : 150;
    const block = (a, b, fn) => { const i = eOutCubic(inv(a, a + .5, t)), o = eInCubic(inv(b - .3, b, t)); if (i <= 0 || o >= 1) return; ctx.save(); ctx.globalAlpha = Math.min(i * 1.4, 1) * (1 - o); ctx.translate(0, (1 - i) * 36 * U - o * 20 * U); fn(i); ctx.restore(); };
    const txt = (str, x, y, font, c, al = 'left') => { ctx.font = font; ctx.fillStyle = c; ctx.textAlign = al; ctx.textBaseline = 'alphabetic'; ctx.fillText(str, x, y); return ctx.measureText(str).width; };
    // 封面标题
    // 版心浅底只在需要时托住字：用纸色渐隐，不画卡片
    const veil = smooth(.0, .3, t) * (LAND ? .82 : .8), vg = LAND ? ctx.createLinearGradient(0, 0, W * .46, 0) : ctx.createLinearGradient(0, 0, 0, H * .4);
    vg.addColorStop(0, `rgba(240,230,208,${veil})`); vg.addColorStop(.55, `rgba(240,230,208,${veil * .72})`); vg.addColorStop(1, 'rgba(240,230,208,0)'); ctx.fillStyle = vg; ctx.fillRect(0, 0, W, H);
    block(.1, 2.45, () => {
      txt('2025', L - 6, TOP + 190, `400 ${LAND ? 250 : 260}px 'Bebas Neue'`, RED);
      txt('星云智造', L, TOP + (LAND ? 330 : 345), `900 ${LAND ? 104 : 118}px ${SE}`, INK); txt('年度经营汇报', L, TOP + (LAND ? 455 : 480), `900 ${LAND ? 78 : 96}px ${SE}`, INK);
    });
    const num = (v, unit, y, sz, c) => { const w = txt(v, L - 6, y, `400 ${sz}px 'Bebas Neue'`, c); txt(unit, L + w + 10, y - sz * .02, `900 ${sz * .3}px ${SE}`, c); };
    block(2.45, 4.1, () => { txt('全年营收', L, TOP + 70, `900 ${LAND ? 70 : 78}px ${SE}`, INK); num(Math.round(lerp(0, 9800, eOutCubic(inv(2.5, 3.4, t)))).toLocaleString('en-US'), '万元', TOP + (LAND ? 325 : 350), LAND ? 270 : 300, RED); });
    block(4.1, 6.3, () => {
      txt('客户留存', L, TOP + 70, `900 ${LAND ? 70 : 78}px ${SE}`, INK); num(lerp(93.5, 96.4, eOutCubic(inv(4.3, 5.6, t))).toFixed(1), '%', TOP + (LAND ? 325 : 350), LAND ? 270 : 300, INK);
      const y = TOP + (LAND ? 410 : 440); ctx.fillStyle = '#F2A41F'; ctx.fillRect(L, y - 36, 40, 40); txt('每 100 扇窗，亮着 96 扇', L + 58, y, `700 ${LAND ? 40 : 44}px ${SE}`, INK);
    });
    block(6.45, 10.55, () => {
      txt('三季度毛利率', L, TOP + 70, `900 ${LAND ? 70 : 78}px ${SE}`, INK); num(lerp(35.8, 29.4, eInOutCubic(inv(7.0, 8.0, t))).toFixed(1), '%', TOP + (LAND ? 325 : 350), LAND ? 270 : 300, RED);
      if (t > 8) { ctx.globalAlpha *= smooth(8, 8.4, t); txt('比二季度低 6.4 点', L, TOP + (LAND ? 412 : 442), `700 ${LAND ? 41 : 50}px ${SE}`, INK); txt('缺口来自交付成本', L, TOP + (LAND ? 478 : 514), `700 ${LAND ? 41 : 50}px ${SE}`, INK); }
    });
    block(10.6, 15.6, () => {
      txt('下季度', L, TOP + 70, `900 ${LAND ? 70 : 78}px ${SE}`, INK);
      const li = (a, y, k, r) => { const p = eOutCubic(inv(a, a + .45, t)); if (p <= 0) return; ctx.save(); ctx.globalAlpha *= p; ctx.fillStyle = RED; ctx.fillRect(L, y - (LAND ? 104 : 112), 12 * p, LAND ? 122 : 132); txt(k, L + 40, y, `900 ${LAND ? 116 : 128}px ${SE}`, INK); const w = ctx.measureText(k).width; txt(r, L + 40, y + (LAND ? 62 : 68), `700 ${LAND ? 40 : 46}px ${SE}`, '#5d5145'); ctx.restore(); };
      li(11.0, TOP + 225, '降本', '把塌掉的一角补回来'); li(12.1, TOP + (LAND ? 455 : 480), '收尾', '智算套件已到 94%');
    });

    // ---------- 字幕：页脚一行衬线字，左侧朱红短线 ----------
    const c = cueAt(s.A, t);
    if (c) { const sz = LAND ? 48 : 56, y = H - (LAND ? 62 : 170), p = eOutCubic(clamp((t - c.t0) / .25)); ctx.save(); ctx.font = `900 ${sz}px ${SE}`; ctx.textAlign = 'center'; const w = ctx.measureText(c.text).width; ctx.fillStyle = 'rgba(244,236,219,.93)'; ctx.fillRect(W / 2 - w / 2 - 30, y - sz * 1.1, w + 60, sz * 1.58); ctx.fillStyle = RED; ctx.fillRect(W / 2 - w / 2 - 30, y - sz * 1.1, 8 * U, sz * 1.58); ctx.globalAlpha = p; ctx.fillStyle = INK; ctx.fillText(c.text, W / 2, y); ctx.restore(); }
  },
});
