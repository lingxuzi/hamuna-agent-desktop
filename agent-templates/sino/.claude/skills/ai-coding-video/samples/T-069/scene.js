// 项目复盘做成一盘桌游：棋子按骰子点数走，踩中「数据导错」退 2 格，走到 12 家店，再翻开三张「下次先做什么」
// 素材：数据（虚构的项目复盘、虚构的会议记录，见 assets.json）；旁白语音合成；配乐音效 CC0
// 做法：棋盘、棋子、骰子、小店、卡片都是 Three.js 现搭的，格子上的字用画布贴图；每一步的时刻写在 HOP、ROLL 里，对着旁白排
(() => {
const T0 = { result: 18.5, loss: 22.55, fridge: 24.15, cards: 27.9, flip: [31.25, 33.1, 35.75], again: 37.95, end: 42 };
// 每一跳：[起跳时刻, 从第几格, 到第几格]
const HOP = [[5.0, 0, 1], [6.35, 1, 2], [8.55, 2, 3], [10.15, 3, 4], [11.95, 4, 3], [12.85, 3, 2], [14.55, 2, 3], [14.9, 3, 4], [15.25, 4, 5], [15.6, 5, 6],
  [16.75, 6, 7], [17.05, 7, 8], [17.35, 8, 9], [17.65, 9, 10], [17.95, 10, 11], [38.35, 11, 0], [39.0, 0, 1], [39.3, 1, 2], [39.6, 2, 3], [39.9, 3, 4], [40.2, 4, 5]];
const ROLL = [[3.55, 4], [13.75, 4], [16.0, 5]];              // 掷骰子：时刻、点数（和走的格数一致：4、4、5）
const C = { green: '#1F7A54', lime: '#8CC63F', red: '#D8402F', amber: '#F2A72E', blue: '#2C6FA8', cream: '#FFF6E2', ink: '#23302B', wood: '#7B4E2E' };
const F = "'Noto Sans SC'";
const TILE = [
  { c: C.green, top: '起点', big: '2', unit: '家', sub: '试点店' }, { c: C.blue, top: '办法', icon: 'scan', sub: '扫码盘点' }, { c: C.blue, top: '办法', big: '60', unit: '种', sub: '每天先盘' },
  { c: C.amber, top: '试点', big: '1', wk: 1, sub: '第 1 周' }, { c: C.red, top: '第 2 家店', icon: 'bang', sub: '数据导错' }, { c: C.amber, top: '试点', wk: 2, sub: '第 2 周' }, { c: C.amber, top: '试点', wk: 3, sub: '第 3 周' },
  { c: C.green, top: '铺店', wk: 1, of: 4, sub: '第 1 周' }, { c: C.green, top: '铺店', wk: 2, of: 4, sub: '第 2 周' }, { c: C.green, top: '铺店', wk: 3, of: 4, sub: '第 3 周' }, { c: C.green, top: '铺店', wk: 4, of: 4, sub: '第 4 周' }];
const POS = LAND
  ? [[-7.6, 4.6], [-3.8, 4.6], [0, 4.6], [3.8, 4.6], [7.6, 4.6], [7.6, 0], [7.6, -4.6], [3.8, -4.6], [0, -4.6], [-3.8, -4.6], [-7.6, -4.6], [-7.7, 1.45]]
  : [[-5.4, 8.6], [-1.8, 8.6], [1.8, 8.6], [5.4, 8.6], [5.4, 2.9], [5.4, -2.9], [5.4, -8.6], [1.8, -8.6], [-1.8, -8.6], [-5.4, -8.6], [-5.4, -2.9], [-2.6, 4.7]];
const BW = LAND ? 21.4 : 15.2, BH = LAND ? 13.4 : 21.4;
const HOUSE = Array.from({ length: 12 }, (_, i) => LAND ? [-6.6 + (i % 6) * 1.95, i < 6 ? -1.55 : .3] : [-2.7 + (i % 3) * 1.95, -4.3 + (i / 3 | 0) * 2.05]);
const FRIDGE = LAND ? [7, 8, 9] : [9, 10, 11];               // 这 3 家旁边放冷柜（哪 3 家材料没写，只表示数量）
const pop = (t, t0, d = .35) => t < t0 ? 0 : eOutBack(clamp((t - t0) / d), 1.6);

function face(g, w, h, k, fixed) {                            // 一格的图案
  g.fillStyle = C.cream; g.fillRect(0, 0, w, h); g.fillStyle = fixed ? C.lime : k.c; g.fillRect(0, 0, w, 118); g.lineWidth = 22; g.strokeStyle = fixed ? C.lime : k.c; g.strokeRect(11, 11, w - 22, h - 22);
  g.textAlign = 'center'; g.fillStyle = '#fff'; g.font = `900 74px ${F}`; g.fillText(fixed ? fixed[0] : k.top, w / 2, 86);
  g.fillStyle = C.ink; g.font = `900 104px ${F}`; g.fillText(fixed ? fixed[1] : k.sub, w / 2, h - 52); const cy = 236; g.lineCap = g.lineJoin = 'round';
  if (fixed) { g.strokeStyle = C.green; g.lineWidth = 40; g.beginPath(); g.moveTo(180, cy); g.lineTo(235, cy + 55); g.lineTo(345, cy - 62); g.stroke(); }
  else if (k.icon === 'scan') { g.strokeStyle = C.blue; g.lineWidth = 16; rr(g, 190, 140, 132, 206, 22); g.stroke(); g.fillStyle = C.ink; for (const [x, b] of [[214, 8], [230, 14], [252, 7], [266, 18], [292, 8]]) g.fillRect(x, 196, b, 92); g.fillStyle = C.red; g.fillRect(150, 236, 212, 12); }
  else if (k.icon === 'bang') { g.fillStyle = C.red; g.beginPath(); g.moveTo(256, 132); g.lineTo(378, 344); g.lineTo(134, 344); g.closePath(); g.fill(); g.fillStyle = '#fff'; g.fillRect(244, 200, 24, 76); g.beginPath(); g.arc(256, 308, 15, 0, TAU); g.fill(); }
  else if (k.wk) { const n = k.of || 3, s = n === 4 ? 82 : 100, x0 = w / 2 - (n * s + (n - 1) * 14) / 2; for (let i = 0; i < n; i++) { rr(g, x0 + i * (s + 14), cy - s / 2, s, s, 16); g.fillStyle = i < k.wk ? k.c : '#E6DAC0'; g.fill(); } }
  else { g.fillStyle = k.c; g.font = `900 200px ${F}`; const a = g.measureText(k.big).width; g.font = `900 84px ${F}`; const b = g.measureText(k.unit).width, x = w / 2 - (a + b + 12) / 2; g.textAlign = 'left'; g.font = `900 200px ${F}`; g.fillText(k.big, x, cy + 86); g.font = `900 84px ${F}`; g.fillText(k.unit, x + a + 12, cy + 82); }
}

scene({
  id: 'T-069', name: '复盘棋盘', dur: T0.end, still: 11.3, libs: ['three'],
  fonts: [`900 60px ${F}`, `700 40px ${F}`],
  text: TILE.map(k => k.top + k.sub).join('') + '禾里生鲜项目内部复盘棋盘终点家已补录先试店每周盘点小时分钟报损率上线前后换了新冷柜下次先做什么导入前拿试传个人各核对遍万一当天就能退回第天↓→0123456789.%，。！？这不讲功劳先踩坑从出发扫码种一路顺稳住把走完再用铺到那翻牌局格也降过有的全是我们',
  async init() {
    const A = await loadAssets(), D = three3d({ fov: LAND ? 30 : 38, near: 1, far: 200 }), T = D.THREE, S = D.scene;
    const acc = accum3d(D, { n: +(Q.get('n') || 4), key: { pos: [-6, 11, 6], size: 1.2, color: '#ffe9cc', intensity: 2.6 }, dome: { color: '#dfe8f2', intensity: 1.05 }, center: [0, 0, 0], radius: LAND ? 13 : 13.5, map: 1024, soft: 1.3, ao: .4, exposure: .9, bloom: .12, bloomAt: 1.3, vignette: .32, shutter: .4, tone: .5, bias: -.0006, normalBias: .04 });
    studioEnv(D, { top: '#fff7ea', mid: '#c9bfae', floor: '#7b6a55', bottom: '#4a3d30', bars: [[.2, .12, 1, '#ffffff'], [.7, .06, .7, '#ffffff']] }); S.environmentIntensity = .55; S.background = new T.Color('#3a2417');
    const lam = (c, map) => new T.MeshLambertMaterial({ color: map ? '#fff' : c, map: map || null }), std = (c, r = .35) => new T.MeshStandardMaterial({ color: c, roughness: r });
    const mesh = (g, m, p = S, x = 0, y = 0, z = 0) => { const o = new T.Mesh(g, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; p.add(o); return o; };
    const grp = (x = 0, y = 0, z = 0) => { const g = new T.Group(); g.position.set(x, y, z); S.add(g); return g; };
    // 桌面
    const wood = texFrom(1024, 1024, (g, w, h) => { g.fillStyle = '#7a4c2c'; g.fillRect(0, 0, w, h); for (let i = 0; i < 700; i++) { const y = hash1(i) * h, x = hash1(i + 999) * w; g.fillStyle = `rgba(${hash1(i + 5) > .5 ? '40,20,8' : '190,130,80'},${.05 + .09 * hash1(i + 77)})`; g.fillRect(x, y, 200 + 600 * hash1(i + 3), 1 + 4 * hash1(i + 9)); } g.fillStyle = 'rgba(30,14,5,.55)'; for (let i = 0; i < 4; i++) g.fillRect(0, i * 256, w, 4); }, { rx: 4, ry: 4 });
    const tb = mesh(new T.PlaneGeometry(90, 90), lam('#fff', wood), S, 0, -.6, 0); tb.rotation.x = -Math.PI / 2; tb.castShadow = false;
    // 棋盘
    const R = 100, bt = texFrom(BW * R, BH * R, (g, w, h) => {
      g.fillStyle = '#2F6B4F'; g.fillRect(0, 0, w, h); g.fillStyle = '#F3E3BE'; rr(g, 34, 34, w - 68, h - 68, 60); g.fill(); g.strokeStyle = '#2F6B4F'; g.lineWidth = 6; rr(g, 58, 58, w - 116, h - 116, 44); g.stroke();
      const P = POS.map(([x, z]) => [(x + BW / 2) * R, (z + BH / 2) * R]); g.lineCap = g.lineJoin = 'round'; g.strokeStyle = '#D9BF86'; g.lineWidth = 96; g.beginPath(); P.forEach(p => g.lineTo(...p)); g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 12; g.setLineDash([4, 34]); g.beginPath(); P.forEach(p => g.lineTo(...p)); g.stroke(); g.setLineDash([]);
      const [x, y, ww, hh] = LAND ? [w / 2 - 930, h / 2 - 262, 1560, 524] : [w / 2 - 372, h / 2 - 660, 744, 1260]; g.fillStyle = '#A9CF8B'; rr(g, x, y, ww, hh, 60); g.fill(); g.strokeStyle = '#5E9E5B'; g.lineWidth = 14; g.stroke();
      g.fillStyle = '#2F6B4F'; g.textAlign = 'center'; g.font = `900 ${LAND ? 74 : 84}px ${F}`; if (LAND) g.fillText('终点：12 家店', x + 330, y + hh - 30);
    }); bt.wrapS = bt.wrapT = T.ClampToEdgeWrapping;
    mesh(rboxGeo(BW, .5, BH, .12), lam('#2F6B4F'), S, 0, -.3, 0); const top = mesh(new T.PlaneGeometry(BW - .1, BH - .1), lam('#fff', bt), S, 0, -.045, 0); top.rotation.x = -Math.PI / 2; top.castShadow = false;
    // 竖版的「终点」字单独一层，铺满 12 家店之前淡出，不和字幕叠在一起
    const goalM = LAND ? null : new T.MeshLambertMaterial({ transparent: true, map: texFrom(720, 120, (g, w, h) => { g.clearRect(0, 0, w, h); g.fillStyle = '#2F6B4F'; g.textAlign = 'center'; g.font = `900 84px ${F}`; g.fillText('终点：12 家店', w / 2, 90); }) }); if (goalM) { const o = mesh(new T.PlaneGeometry(7.2, 1.2), goalM, S, 0, -.03, 5.36); o.rotation.x = -Math.PI / 2; o.castShadow = false; }
    // 格子
    const tex = (k, fx) => texFrom(512, 512, (g, w, h) => face(g, w, h, k, fx)), tg = rboxGeo(3.15, .24, 3.15, .08), pg = new T.PlaneGeometry(3.02, 3.02);
    const tiles = TILE.map((k, i) => { const g = grp(POS[i][0], .1, POS[i][1]); mesh(tg, lam(k.c), g); const f = mesh(pg, lam('#fff', tex(k)), g, 0, .125, 0); f.rotation.x = -Math.PI / 2; f.castShadow = false; return { g, f, m0: f.material }; });
    const fixA = lam('#fff', tex(TILE[4], ['第 2 家店', '已补录'])), fixB = lam('#fff', tex(TILE[4], ['下次', '先试 1 家']));
    // 棋子
    const pawn = grp(), pm = std('#F26A21', .22), L = [[0, 0], [.62, 0], [.64, .1], [.56, .2], [.42, .3], [.3, .6], [.22, 1.0], [.2, 1.14], [.34, 1.2], [.34, 1.28], [.14, 1.34]].map(p => new T.Vector2(...p));
    mesh(new T.LatheGeometry(L, 36), pm, pawn); mesh(new T.SphereGeometry(.4, 28, 20), pm, pawn, 0, 1.62, 0);
    // 骰子
    const pip = { 1: [[0, 0]], 2: [[-1, -1], [1, 1]], 3: [[-1, -1], [0, 0], [1, 1]], 4: [[-1, -1], [1, -1], [-1, 1], [1, 1]], 5: [[-1, -1], [1, -1], [0, 0], [-1, 1], [1, 1]], 6: [[-1, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [1, 1]] };
    const die = grp(); mesh(rboxGeo(1.25, 1.25, 1.25, .2, 4), std('#FFFDF6', .25), die);
    [[1, [0, 1, 0]], [6, [0, -1, 0]], [2, [0, 0, 1]], [5, [0, 0, -1]], [3, [1, 0, 0]], [4, [-1, 0, 0]]].forEach(([n, v]) => { const V = new T.Vector3(...v), q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), V); pip[n].forEach(([a, b]) => { const o = mesh(new T.CircleGeometry(n === 1 ? .17 : .125, 20), lam(n === 1 ? C.red : '#20262b'), die); o.position.set(a * .3, b * .3, .632).applyQuaternion(q); o.quaternion.copy(q); o.castShadow = false; }); });
    const up = { 4: new T.Quaternion().setFromUnitVectors(new T.Vector3(-1, 0, 0), new T.Vector3(0, 1, 0)), 5: new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, -1), new T.Vector3(0, 1, 0)) };
    // 小店
    const awn = texFrom(256, 64, (g, w, h) => { for (let i = 0; i < 8; i++) { g.fillStyle = i % 2 ? '#fff' : C.green; g.fillRect(i * 32, 0, 32, h); } }), front = texFrom(256, 200, (g, w, h) => { g.fillStyle = '#FFF1D2'; g.fillRect(0, 0, w, h); g.fillStyle = '#7FB9C9'; g.fillRect(22, 60, 126, 90); g.fillStyle = '#6FAF45'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(40 + i * 23, 146, 13, 0, TAU); g.fill(); } g.fillStyle = C.wood; g.fillRect(168, 60, 64, 140); g.fillStyle = '#F2C14E'; g.fillRect(216, 126, 8, 16); });
    const hs = HOUSE.map(([x, z]) => { const g = grp(x, -.04, z); mesh(new T.BoxGeometry(1.4, .95, .95), [lam('#F3DDB0'), lam('#F3DDB0'), lam('#C8553D'), lam('#F3DDB0'), lam('#fff', front), lam('#F3DDB0')], g, 0, .475, 0); mesh(rboxGeo(1.52, .16, 1.06, .05), lam('#C8553D'), g, 0, 1.0, 0); const a = mesh(new T.BoxGeometry(1.46, .05, .46), lam('#fff', awn), g, 0, .74, .64); a.rotation.x = .42; return g; });
    const fr = FRIDGE.map(i => { const g = grp(HOUSE[i][0], -.04, HOUSE[i][1] + 1.0); mesh(rboxGeo(1.05, .62, .5, .06), std('#F7FBFD', .3), g, 0, .31, 0); mesh(new T.BoxGeometry(.93, .3, .03), std('#58B6DE', .2), g, 0, .36, .26); return g; });
    // 立牌
    const card = (w, h, fn, back) => { const g = grp(), k = 160, side = lam('#fff'); mesh(rboxGeo(w, h, .12, .05), side, g); const f = mesh(new T.PlaneGeometry(w - .06, h - .06), lam('#fff', texFrom(w * k, h * k, fn)), g, 0, 0, .066); f.castShadow = false; if (back) { const b = mesh(new T.PlaneGeometry(w - .06, h - .06), lam('#fff', texFrom(w * k, h * k, back)), g, 0, 0, -.066); b.rotation.y = Math.PI; b.castShadow = false; } return g; };
    const sign = (a, col) => card(2.9, 1.25, (g, w, h) => { g.fillStyle = col; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `900 104px ${F}`; g.fillText(a, w / 2, h / 2 + 38); });
    const back1 = sign('补录 1 天', C.red), back2 = sign('补录 2 天', C.red);
    const num = (g, w, h, title, a, au, b, bu, note) => { g.fillStyle = C.cream; g.fillRect(0, 0, w, h); g.fillStyle = C.green; g.fillRect(0, 0, w, 122); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `900 76px ${F}`; g.fillText(title, w / 2, 88);
      const y = 318, D1 = [[a, 150, '#8A8F86'], [au, 72, '#8A8F86'], ['→', 110, C.amber], [b, 208, C.green], [bu, 88, C.green]]; let tw = 0; D1.forEach(d => { g.font = `900 ${d[1]}px ${F}`; d[3] = g.measureText(d[0]).width; tw += d[3] + 16; }); let x = w / 2 - tw / 2 + 8; g.textAlign = 'left'; D1.forEach(d => { g.font = `900 ${d[1]}px ${F}`; g.fillStyle = d[2]; g.fillText(d[0], x, y); x += d[3] + 16; });
      g.textAlign = 'center'; g.fillStyle = '#5E5442'; g.font = `700 46px ${F}`; g.fillText(note, w / 2, h - 40); };
    const nt = '上线前 3 个月平均 → 上线后 3 个月平均';
    const board = card(6.8, 2.95, (g, w, h) => num(g, w, h, '每店每周盘点', '3', '小时', '40', '分钟', nt), (g, w, h) => num(g, w, h, '报损率', '8.6', '%', '5.1', '%', nt));
    const legs = [-2.7, 2.7].map(() => mesh(new T.CylinderGeometry(.09, .09, 3, 12), lam(C.wood)));
    const fsign = card(4.5, 1, (g, w, h) => { g.fillStyle = '#2C86B4'; g.fillRect(0, 0, w, h); g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = `900 78px ${F}`; g.fillText('3 家店换了新冷柜', w / 2, h / 2 + 28); });
    // 三张「下次先做什么」
    const CW = LAND ? 3.5 : 5.4, CH = LAND ? 4.4 : 2.75, N = [['1', '导入前', '先拿 1 家店', '试一遍'], ['2', '上传前', '2 个人', '各核对一遍'], ['3', '万一导错', '当天', '就能退回']];
    const bk = (g, w, h) => { g.fillStyle = C.green; g.fillRect(0, 0, w, h); g.strokeStyle = '#A9CF8B'; g.lineWidth = 12; rr(g, 28, 28, w - 56, h - 56, 30); g.stroke(); g.fillStyle = C.cream; g.textAlign = 'center'; g.font = `900 92px ${F}`; g.fillText('下次', w / 2, h / 2 - 16); g.fillText('先做什么', w / 2, h / 2 + 92); };
    const cards = N.map(([n, a, b, c]) => card(CW, CH, bk, (g, w, h) => { g.fillStyle = C.cream; g.fillRect(0, 0, w, h); g.fillStyle = C.amber; if (LAND) { g.fillRect(0, 0, w, 190); g.fillStyle = C.ink; g.textAlign = 'center'; g.font = `900 104px ${F}`; g.fillText(a, w / 2, 134); g.font = `900 96px ${F}`; g.fillText(b, w / 2, 400); g.fillText(c, w / 2, 528); } else { g.fillRect(0, 0, 230, h); g.fillStyle = C.ink; g.textAlign = 'center'; g.font = `900 190px ${F}`; g.fillText(n, 115, h / 2 + 68); g.textAlign = 'left'; g.fillStyle = '#9A6410'; g.font = `900 72px ${F}`; g.fillText(a, 272, 108); g.fillStyle = C.ink; g.font = `900 104px ${F}`; g.fillText(b, 272, 234); g.fillText(c, 272, 360); } }));
    return { goalM, A, D, acc, T, tiles, fixA, fixB, pawn, die, up, hs, fr, back1, back2, board, legs, fsign, cards, CW, CH };
  },
  draw(ctx, t0, s) {
    const { D, T, acc } = s, V = (x, y, z) => new T.Vector3(x, y, z), PH = .3;
    // 机位：[看向 x, z, 距离, 俯角, 偏角]
    const c = LAND ? [[0, [0, -.4, 39, 1.0, -.1]], [2.9, [0, -.3, 36, .97, .04]], [4.0, [-5.4, 3.6, 16.5, .72, -.1]], [6.2, [-3.4, 3.8, 15.5, .7, -.04]], [8.4, [-.4, 3.9, 15, .68, .04]], [10.1, [4.6, 3.9, 13.5, .62, .14]], [11.7, [4.6, 3.9, 12.6, .6, .12]], [12.9, [2.2, 3.9, 15, .64, .06]], [14.3, [2.6, 2.9, 17.5, .74, .06]], [15.9, [5.4, -.6, 19.5, .84, .1]], [16.7, [4.6, -1.6, 20.5, .86, .06]], [17.9, [-2.6, -.8, 20, .8, -.04]], [18.8, [-1.5, -2.9, 21.5, .5, -.05]], [27.5, [-1.5, -2.8, 20.6, .48, .04]], [28.4, [-.5, 0, 17, .9, 0]], [37.7, [-.5, 0, 16.2, .9, 0]], [38.8, [-1.6, 3.9, 17, .72, -.12]], [40.4, [3.6, 3.8, 15, .66, .08]], [42, [4, 3.6, 16.6, .7, .1]]]
      : [[0, [0, -.2, 50, 1.06, -.06]], [2.9, [0, -.2, 47, 1.04, .03]], [4.0, [-3.4, 7.4, 20, .82, -.08]], [6.2, [-1.4, 7.4, 19, .8, -.03]], [8.4, [1.2, 7.2, 19, .8, .02]], [10.1, [4.2, 4.3, 18, .78, .05]], [11.7, [4.2, 3.9, 16.4, .76, .06]], [12.9, [3.4, 6.4, 20, .82, .02]], [14.3, [2.8, 5.0, 23, .9, .02]], [15.9, [3.4, -2.4, 26, .98, .04]], [16.7, [2.2, -3.4, 27, 1.0, .02]], [17.9, [-1.2, -1.6, 27, .96, -.03]], [18.8, [0, -2.2, 24, .62, -.04]], [27.5, [0, -2.1, 23, .6, .04]], [28.4, [0, 0, 22, 1.0, 0]], [37.7, [0, 0, 21.2, 1.0, 0]], [38.8, [-1.6, 7.2, 21, .82, -.08]], [40.4, [3.4, 5.2, 21, .84, .04]], [42, [3.4, 4.6, 23, .88, .06]]];
    const cam = D.camera, place = t => {
      const [x, z, d, p, y] = keyAt(c, t), sh = t > HOP[3][0] + PH && t < HOP[3][0] + PH + .45 ? Math.sin(t * 90) * .16 * (1 - (t - HOP[3][0] - PH) / .45) : 0, dy = LAND ? -.35 : -.2;
      cam.position.set(x + Math.sin(y) * Math.cos(p) * d + sh, Math.sin(p) * d + dy, z + Math.cos(y) * Math.cos(p) * d); cam.lookAt(x + sh, dy, z); if (!LAND) cam.rotateX(-.036 * smooth(2.9, 4, t)); return d;
    };
    acc.frame(t0, t => {
      const d = place(t);
      // 棋子
      let at = 0, y = 0, sq = 1, px, pz; 
      let off = 1; [px, pz] = POS[0];
      for (const [h, a, b] of HOP) if (t >= h) { const p = clamp((t - h) / PH), e = smooth(0, 1, p); at = b; off = lerp(a === 11 ? 0 : 1, b === 11 ? 0 : 1, e); px = lerp(POS[a][0], POS[b][0], e); pz = lerp(POS[a][1], POS[b][1], e); y = Math.sin(Math.PI * p) * 1.25; sq = 1 - .2 * Math.exp(-Math.max(0, t - h - PH) * 14) * (t > h + PH ? 1 : 0); }
      if (s.goalM) s.goalM.opacity = 1 - smooth(16.2, 17, t);
      const base = .22 * off; s.pawn.position.set(px + 1.02 * off, base + y, pz + .1 * off); s.pawn.scale.set((2 - sq) * .82, sq * .82, (2 - sq) * .82);
      const oops = inv(HOP[3][0] + PH, HOP[3][0] + PH + .1, t) * (1 - inv(11.9, 12.1, t)); s.pawn.rotation.z = oops * .2 * Math.sin((t - 10.4) * 22) * Math.exp(-Math.max(0, t - 10.45) * 2.4);
      // 格子：踩下去沉一点；导错的格子补录后换成绿色，最后换成「先试 1 家」
      s.tiles.forEach((o, i) => { let k = 0; for (const [h, , b] of HOP) if (b === i && t > h + PH) k = Math.max(k, Math.exp(-(t - h - PH) * 9)); o.g.position.y = .1 - .07 * k; o.g.rotation.z = i === 4 ? oops * .03 * Math.sin(t * 50) * Math.exp(-(t - 10.45) * 3) : 0; });
      s.tiles[4].f.material = t > T0.again + .3 ? s.fixB : t > HOP[5][0] + PH + .1 ? s.fixA : s.tiles[4].m0;
      [[s.back1, 3, HOP[4][0] + PH], [s.back2, 2, HOP[5][0] + PH]].forEach(([g, i, a]) => { const p = pop(t, a - .1) * (1 - inv(13.45, 13.65, t)) * (LAND ? 1 : .85); g.visible = p > .01; g.scale.setScalar(Math.max(p, .01)); g.position.set(POS[i][0] + (LAND ? 0 : i === 3 ? -.95 : -.4), .5 + .6 * p, POS[i][1] - 2.5); g.quaternion.copy(cam.quaternion); });
      // 骰子：转着滚过来，停在点数朝上
      let on = false; ROLL.forEach(([a, n], i) => { const nx = i < 2 ? ROLL[i + 1][0] : 99, gone = i === 0 ? 8.2 : i === 1 ? 15.95 : 18.3; if (t < a - .55 || t > gone || t > nx - .55) return; on = true;
        const p = clamp((t - a + .5) / .75), e = eOutCubic(p), P = LAND ? [[-4.6, 1.0], [3.2, 1.0], [4.4, -1.2]][i] : [[-1.6, 4.6], [1.7, 4.6], [1.7, -3.4]][i]; s.die.position.set(P[0] + (1 - e) * 5, .6 + Math.abs(Math.cos(p * Math.PI * 2.5)) * 2.4 * (1 - p) ** 1.3, P[1] + (1 - e) * 1.5);
        const sp = (1 - e) * 13, q = new T.Quaternion().setFromAxisAngle(V(.35, 0, 1).normalize(), sp), yw = new T.Quaternion().setFromAxisAngle(V(0, 1, 0), .35 + i * .4); s.die.quaternion.copy(q).multiply(yw).multiply(s.up[n]); s.die.scale.setScalar(Math.max(.01, Math.min(1, clamp((t - a + .55) / .12), 1 - inv(gone - .2, gone, t)))); });
      s.die.visible = on;
      // 小店：开头 2 家，铺店走完长到 12 家
      s.hs.forEach((g, i) => { const p = i < 2 ? 1 : pop(t, 17.35 + (i - 2) * .085, .4); g.visible = p > .01; g.scale.set(Math.max(.01, Math.min(p, 1)), Math.max(.01, p), Math.max(.01, Math.min(p, 1))); });
      s.fr.forEach((g, i) => { const p = pop(t, T0.fridge + i * .28) * (t < T0.cards + .4 ? 1 : 1); g.visible = p > .01; g.scale.setScalar(Math.max(.01, p)); });
      // 成绩牌：立在小店后面，说到报损率翻面
      const bp = eOutBack(clamp((t - T0.result) / .5), 1.2) * (1 - inv(T0.cards - .5, T0.cards - .1, t)), bz = LAND ? -3.0 : -6.4, bx = LAND ? -1.7 : 0, by = LAND ? 3.6 : 3.9; s.board.visible = bp > .01; s.board.position.set(bx, lerp(-2, by, bp), bz); s.board.rotation.set(LAND ? -.22 : -.3, Math.PI * eInOutCubic(clamp((t - T0.loss + .3) / .6)), 0); s.board.rotation.order = 'YXZ'; if (t > T0.loss) s.board.rotation.x *= -1;
      s.legs.forEach((g, i) => { g.visible = bp > .01; g.position.set(bx + (i ? 2.7 : -2.7), lerp(-3, by - 2.6, bp), bz - .1); });
      const fp = pop(t, T0.fridge + .7) * (1 - inv(T0.cards - .4, T0.cards - .1, t)); s.fsign.visible = fp > .01; s.fsign.scale.setScalar(Math.max(.01, fp)); s.fsign.position.set(LAND ? 3.4 : 0, LAND ? .75 : .8, LAND ? 1.9 : 4.7); s.fsign.quaternion.copy(cam.quaternion);
      // 三张卡：从棋盘上飞到镜头前，逐张翻开
      s.cards.forEach((g, i) => {
        const a = T0.cards + .15 + i * .18, p = eOutCubic(clamp((t - a) / .7)), out = eInCubic(inv(T0.again - .25, T0.again + .25, t)); g.visible = t > a && out < 1; if (!g.visible) return;
        const R = V(1, 0, 0).applyQuaternion(cam.quaternion), U = V(0, 1, 0).applyQuaternion(cam.quaternion), Fw = V(0, 0, -1).applyQuaternion(cam.quaternion), Df = LAND ? 12.7 : 17;
        const ox = LAND ? (i - 1) * 3.75 : 0, oy = LAND ? .55 : (1 - i) * 3.0 + 1, live = t > T0.flip[i] - .2 && (i === 2 || t < T0.flip[i + 1] - .2) ? 1 : 0, k = live ? eOutBack(clamp((t - T0.flip[i] + .2) / .3)) : 0;
        const goal = cam.position.clone().addScaledVector(Fw, Df - .5 * k).addScaledVector(R, ox).addScaledVector(U, oy + Math.sin(t * 1.6 + i) * .03 - out * 9); g.position.copy(V(LAND ? 5.0 : -5.2, .4 + i * .1, LAND ? 0 : 3).lerp(goal, p)); g.position.y += Math.sin(Math.PI * p) * .6;
        g.quaternion.copy(cam.quaternion).multiply(new T.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI * eInOutCubic(clamp((t - T0.flip[i] + .25) / .5)))); g.scale.setScalar(lerp(.6, 1, p));
      });
      return { focus: d, aperture: .05 };
    });
    ctx.drawImage(D.canvas, 0, 0);
    // 字
    const u = SHORT / 1080, y0 = H * (LAND ? .8 : .715), g1 = ctx.createLinearGradient(0, y0, 0, H), fk = lerp(.6, 1, smooth(2.9, 4, t0)); // 字幕后面压成深色底，棋盘上的字不和字幕叠在一起
    [[0, 0], [.25, .5], [LAND ? .4 : .36, .93], [1, .97]].forEach(([a, b]) => g1.addColorStop(a, `rgba(30,17,9,${b * fk})`)); ctx.fillStyle = g1; ctx.fillRect(0, y0, W, H - y0);
    const ta = clamp(t0 / .3) * (1 - inv(2.9, 3.2, t0)); if (ta > 0) {
      const g2 = ctx.createLinearGradient(0, 0, 0, H * .34); g2.addColorStop(0, `rgba(24,14,8,${.85 * ta})`); g2.addColorStop(1, 'rgba(24,14,8,0)'); ctx.fillStyle = g2; ctx.fillRect(0, 0, W, H * .34); ctx.globalAlpha = ta; ctx.textAlign = 'center'; ctx.fillStyle = '#FFF6E2';
      ctx.font = `900 ${(LAND ? 84 : 140) * u}px ${F}`; ctx.fillText('复盘棋盘', W / 2, (LAND ? 104 : 270) * u); ctx.font = `700 ${(LAND ? 36 : 48) * u}px ${F}`; ctx.fillText('禾里生鲜项目 · 内部复盘', W / 2, (LAND ? 156 : 350) * u); ctx.globalAlpha = 1;
    }
    const q = s.A.items[0].cap.find(l => t0 >= l[0] && t0 < l[1]); if (q) {
      const sz = (LAND ? 60 : 64) * u, y = LAND ? H - 62 * u : H - 290 * u; ctx.font = `900 ${sz}px ${F}`; ctx.textAlign = 'left'; ctx.lineJoin = 'round'; const P = q[2].split(/[{}]/), w = P.reduce((a, b) => a + ctx.measureText(b).width, 0); let x = W / 2 - w / 2; ctx.fillStyle = 'rgba(30,17,9,.82)'; rr(ctx, x - 34 * u, y - sz * 1.08, w + 68 * u, sz * 1.5, 22 * u); ctx.fill();
      P.forEach((b, i) => { ctx.fillStyle = i % 2 ? '#FFC94A' : '#FFF6E2'; ctx.fillText(b, x, y); x += ctx.measureText(b).width; });
    }
  }
});
})();
