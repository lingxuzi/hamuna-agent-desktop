// T-031 软件功能发布录屏：浅桃色影棚里悬着一块真实录屏，镜头只跟关键操作——切页、开始巡检、最慢的节点整行从屏幕里跳出来、导出的文件飞出来
// 素材：录屏（演示页由脚本真实点击、逐帧录制，横版桌面布局、竖版手机布局各录一遍）；数据（版本说明）；旁白；配乐 CC0
scene({
  id: 'T-031',
  name: '软件功能发布录屏',
  dur: 15,
  still: 9.2,
  libs: ['three'],
  fonts: ["900 60px 'Noto Sans SC'", "700 40px 'Noto Sans SC'"],
  text: '脉冲看板来了切到延迟诊断点一下巡检条日志里最慢的那个节点自己跳出来再快照就导全新上线次找出毫秒',

  async init() {
    const A = await loadAssets(), N = JSON.parse(await loadText('release_notes.json')), file = LAND ? 'screen.mp4' : 'screen_phone.mp4';
    const rec = A.items.find(i => i.file.endsWith('/' + file)), v = await loadVideo(file), cur = rec.cursor, clicks = cur.filter((p, i) => p[3] && !(cur[i - 1] || [])[3]);
    const [PW, PH] = rec.record.size, U = 1 / 160, D = three3d({ fov: 30, near: .5, far: 80 }), T = D.THREE;
    const acc = accum3d(D, { n: +(Q.get('n') || 6), key: { pos: [-4, 7, 9], size: 3.2, color: '#fff6ee', intensity: 1.5 }, dome: { color: '#ffeef2', intensity: 1.0 }, center: [0, 0, 0], up: [0, .3, 1], radius: 6, map: 2048, soft: +(Q.get('soft') || 1.1), ao: .5, exposure: 1, bloom: .04, vignette: .06, shutter: .5, tone: 0, bias: -.0008, normalBias: .012 });
    studioEnv(D, { top: '#ffffff', mid: '#ffe9df', floor: '#ffe6da', bottom: '#fbd9ca' }); D.scene.environmentIntensity = .45; D.scene.background = new T.Color('#FFE9DF');
    const M = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .7, ...o });
    const wall = new T.Mesh(new T.PlaneGeometry(80, 80), M('#FFE6DA', { roughness: 1, envMapIntensity: .5 })); wall.position.z = -1.5; wall.receiveShadow = true; D.scene.add(wall);
    const rshape = (w, h, r) => { const s = new T.Shape(), x = w / 2, y = h / 2; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.absarc(x - r, -y + r, r, -Math.PI / 2, 0); s.lineTo(x, y - r); s.absarc(x - r, y - r, r, 0, Math.PI / 2); s.lineTo(-x + r, y); s.absarc(-x + r, y - r, r, Math.PI / 2, Math.PI); s.lineTo(-x, -y + r); s.absarc(-x + r, -y + r, r, Math.PI, Math.PI * 1.5); return s; };
    // 圆角平面，贴图取录屏里 [x, y, w, h]（像素）这一块
    const panel = (tx, w, h, r, box) => { const g = new T.ShapeGeometry(rshape(w * U, h * U, r * U), 12), p = g.attributes.position, uv = g.attributes.uv, [bx, by, bw, bh] = box; for (let i = 0; i < p.count; i++) uv.setXY(i, (bx + (p.getX(i) / (w * U) + .5) * bw) / PW, 1 - (by + (.5 - p.getY(i) / (h * U)) * bh) / PH); return new T.Mesh(g, new T.MeshBasicMaterial({ map: tx, toneMapped: false })); };
    const slab = (w, h, r, d, mat) => { const g = new T.ExtrudeGeometry(rshape(w * U, h * U, r * U), { depth: d, bevelEnabled: true, bevelThickness: .012, bevelSize: .012, bevelSegments: 3, curveSegments: 16 }); g.translate(0, 0, -d - .014); const m = new T.Mesh(g, mat); m.castShadow = m.receiveShadow = true; return m; };
    const vt = new T.CanvasTexture(mk(v.w, v.h)); vt.colorSpace = T.SRGBColorSpace; vt.anisotropy = 16; vt.minFilter = T.LinearMipmapLinearFilter;
    const G = new T.Group(); D.scene.add(G); G.add(slab(PW + (LAND ? 0 : 14), PH + (LAND ? 0 : 14), LAND ? 18 : 40, LAND ? .1 : .16, M(LAND ? '#FFFFFF' : '#2A2140', { roughness: .35 }))); G.add(panel(vt, PW, PH, LAND ? 18 : 34, [0, 0, PW, PH]));
    // 最慢节点那一行：同一块录屏的裁切，单独离开屏幕
    const RB = LAND ? [236, 387, 1020, 66] : [15, 381, 375, 64];
    const row = new T.Group(); row.add(slab(RB[2], RB[3], 14, .05, M('#FFFFFF')), panel(vt, RB[2], RB[3], 14, RB)); G.add(row);
    // 导出的文件
    const fx = texFrom(720, 900, (g, w, h) => { g.fillStyle = '#6B3DF0'; g.fillRect(0, 0, w, h); g.fillStyle = 'rgba(255,255,255,.95)'; g.font = "900 250px 'Noto Sans SC'"; g.textAlign = 'center'; g.fillText('{ }', w / 2, 420); g.font = "700 74px 'Noto Sans SC'"; g.fillText('pulse-diag', w / 2, 660); g.fillText('.json', w / 2, 755); });
    const fg = new T.Group(); { const W0 = 144, H0 = 180, g = new T.ShapeGeometry(rshape(W0 * U, H0 * U, 20 * U), 12), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (W0 * U) + .5, p.getY(i) / (H0 * U) + .5); fg.add(slab(W0, H0, 20, .05, M('#5A2FDB')), new T.Mesh(g, new T.MeshBasicMaterial({ map: fx }))); } G.add(fg);
    const px = (x, y, z = 0) => new T.Vector3((x - PW / 2) * U, (PH / 2 - y) * U, z);
    return { A, N, v, cur, clicks, D, T, acc, G, row, fg, vt, RB, px, PW, PH, U };
  },

  async draw(ctx, t, s) {
    const { D, T, acc, G, row, fg, vt, RB, px, v, cur, clicks, N, PW, PH, U } = s, F = "'Noto Sans SC'", INK = '#201A33', VIO = '#5B2FE0', HOT = '#E8432A', cam = D.camera;
    const im = await v.at(Math.min(t, v.dur - .05)); vt.image.getContext('2d').drawImage(im, 0, 0); vt.needsUpdate = true;
    const [c1, c2, c3] = clicks.map(c => [c[1] * PW, c[2] * PH]), rc = [RB[0] + RB[2] / 2, RB[1] + RB[3] / 2];
    // [时刻, [看向的录屏像素 x, y, 画面横向装下多少像素, 方位, 俯仰, 画面平移 x, y]]
    const K = LAND ? [
      [0, [560, 380, 2150, .5, .12, .2, 0]], [1.9, [600, 370, 2000, .4, .1, .2, 0]], [2.7, [c1[0] + 190, c1[1] + 60, 820, .12, .05, 0, 0]], [3.3, [c1[0] + 210, c1[1] + 60, 800, .1, .04, 0, 0]], [4.2, [c2[0] - 90, c2[1] + 70, 760, -.12, .04, 0, 0]], [4.7, [c2[0] - 90, c2[1] + 75, 750, -.12, .04, 0, 0]],
      [5.6, [742, 325, 1200, -.05, .03, 0, 0]], [7.8, [742, 350, 1170, .05, .02, 0, 0]], [8.6, [rc[0] + 0, rc[1] - 5, 1250, .22, -.1, 0, 0]], [10.0, [rc[0], rc[1] - 5, 1180, .27, -.1, 0, 0]], [10.8, [c3[0] - 130, c3[1] + 90, 760, -.1, .04, 0, 0]], [11.3, [c3[0] - 140, c3[1] + 95, 760, -.1, .04, 0, 0]], [12.7, [640, 360, 2150, -.42, .1, .22, 0]], [15, [640, 360, 2100, -.34, .08, .22, 0]],
    ] : [
      [0, [202, 380, 740, .5, .16, 0, .1]], [1.9, [202, 370, 700, .36, .12, 0, .1]], [2.7, [c1[0] - 60, c1[1] - 150, 380, .1, .08, 0, 0]], [3.3, [c1[0] - 60, c1[1] - 150, 372, .08, .06, 0, 0]], [4.2, [c2[0] + 70, c2[1] + 110, 372, -.1, .04, 0, 0]], [4.7, [c2[0] + 72, c2[1] + 115, 372, -.1, .04, 0, 0]],
      [5.6, [202, 300, 430, -.06, .02, 0, 0]], [7.8, [202, 350, 430, .06, .02, 0, 0]], [8.6, [202, rc[1] - 10, 470, .26, -.1, 0, 0]], [10.0, [202, rc[1] - 10, 455, .3, -.1, 0, 0]], [10.8, [c3[0] - 60, c3[1] + 130, 380, -.1, .04, 0, 0]], [11.3, [c3[0] - 60, c3[1] + 135, 380, -.1, .04, 0, 0]], [12.7, [202, 360, 760, -.42, .12, 0, .1]], [15, [202, 360, 730, -.34, .1, 0, .1]],
    ];
    const out = x => eOutBack(inv(8.1, 8.6, x), 1.2) * (1 - eInOutCubic(inv(10.15, 10.6, x)));
    acc.frame(t, x => {
      const [ax, ay, w, az, el, ox, oy] = keyAt(K, x), d = w * U / (2 * Math.tan(15 * Math.PI / 180) * W / H), p = px(ax, ay);
      cam.fov = 30; cam.position.set(p.x + Math.sin(az) * Math.cos(el) * d, p.y + Math.sin(el) * d, Math.cos(az) * Math.cos(el) * d); cam.lookAt(p); cam.setViewOffset(W, H, -ox * W, -oy * H, W, H); cam.updateProjectionMatrix();
      const o = out(x), r = px(rc[0], rc[1]); row.visible = o > .002; row.position.set(r.x, r.y, .02 + o * .62); row.scale.setScalar(1 + o * (LAND ? .05 : .04));
      const q = inv(11.2, 12.5, x); fg.visible = q > 0; const a = px(c3[0], c3[1], .1), b = LAND ? px(1010, 470, 1.5) : px(300, 560, 1.0), e = eInOutCubic(q); fg.position.lerpVectors(a, b, e); fg.position.y += Math.sin(q * Math.PI) * .5 + (q >= 1 ? Math.sin((x - 12.5) * 1.6) * .03 : 0); fg.scale.setScalar(lerp(.12, LAND ? 1.25 : .95, eOutCubic(q))); fg.rotation.set(0, (1 - e) * -1.4 - .12, (1 - e) * .5);
      return { focus: d - (o > .1 ? .5 : 0), aperture: .03 };
    });
    ctx.drawImage(D.canvas, 0, 0, W, H);
    const pj = q => { const p = q.clone().project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; };
    // 鼠标 / 手指：照录屏时记下的轨迹画，点击时一圈波纹
    let i = cur.findIndex(p => p[0] > t); if (i < 0) i = cur.length - 1; const a = cur[Math.max(0, i - 1)], b = cur[i], k = clamp((t - a[0]) / (b[0] - a[0] || 1)), cp = pj(px(lerp(a[1], b[1], k) * PW, lerp(a[2], b[2], k) * PH, .03));
    const vis = smooth(1.7, 2.0, t) * (1 - smooth(11.3, 11.55, t)) * (1 - smooth(8.0, 8.2, t) + smooth(10.15, 10.4, t));
    for (const c of clicks) { const q = (t - c[0]) / .5; if (q > 0 && q < 1) { const p = pj(px(c[1] * PW, c[2] * PH, .03)); ctx.save(); ctx.globalAlpha = 1 - q; ctx.strokeStyle = LAND ? '#FFB9A3' : '#FFB9A3'; ctx.lineWidth = 12 * (1 - q) + 2; ctx.beginPath(); ctx.arc(p[0], p[1], 24 + eOutCubic(q) * 110, 0, TAU); ctx.stroke(); ctx.restore(); } }
    if (vis > 0) { const dn = clicks.some(c => t >= c[0] - .04 && t < c[0] + .14) ? .86 : 1; ctx.save(); ctx.globalAlpha = vis; ctx.translate(cp[0], cp[1]); ctx.scale(dn, dn); ctx.shadowColor = 'rgba(32,26,51,.4)'; ctx.shadowBlur = 16; ctx.shadowOffsetY = 6;
      if (LAND) { ctx.beginPath(); for (const [n, q] of [[0, 0], [0, 62], [15, 49], [25, 73], [37, 68], [27, 45], [46, 45]].entries()) n ? ctx.lineTo(...q) : ctx.moveTo(...q); ctx.closePath(); ctx.fillStyle = INK; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.lineWidth = 5; ctx.lineJoin = 'round'; ctx.strokeStyle = '#fff'; ctx.stroke(); }
      else { ctx.beginPath(); ctx.arc(0, 0, 44, 0, TAU); ctx.fillStyle = 'rgba(32,26,51,.42)'; ctx.fill(); ctx.shadowColor = 'transparent'; ctx.lineWidth = 6; ctx.strokeStyle = '#fff'; ctx.stroke(); } ctx.restore(); }
    // ---------- 字 ----------
    const tx = (q, x, y, z, c = INK, al = 'left', st = 0) => { ctx.font = `900 ${z}px ${F}`; ctx.textAlign = al; ctx.textBaseline = 'alphabetic'; if (st) { ctx.lineJoin = 'round'; ctx.lineWidth = st; ctx.strokeStyle = '#fff'; ctx.strokeText(q, x, y); } ctx.fillStyle = c; ctx.fillText(q, x, y); };
    const show = (a0, b0, fn) => { const p = eOutCubic(inv(a0, a0 + .4, t)), o = inv(b0, b0 + .22, t); if (p <= 0 || o >= 1) return; ctx.save(); ctx.globalAlpha = p * (1 - o); ctx.translate(0, (1 - p) * 34 - o * 20); fn(); ctx.restore(); };
    if (LAND) { show(.1, 1.75, () => tx(N.product, 110, 430, 118)); show(.3, 1.75, () => tx(N.version, 100, 700, 300, VIO)); show(.55, 1.75, () => tx('全新延迟诊断', 110, 810, 76)); }
    else { show(.1, 1.75, () => tx(N.product, 72, 250, 142)); show(.3, 1.75, () => { tx(N.version, 64, 480, 250, VIO); }); show(.55, 1.75, () => tx('全新延迟诊断', 460, 470, 88)); }
    { const p = pj(px(RB[0] + RB[2], RB[1], .7)), l = pj(px(RB[0], RB[1], .7)); show(8.45, 10.1, () => { if (LAND) tx('最慢 142 毫秒', p[0] - 10, p[1] - 44, 104, HOT, 'right', 30); else tx('最慢 142 毫秒', W / 2, l[1] - 70, 128, HOT, 'center', 34); }); }
    if (LAND) { show(12.35, 99, () => tx('一次巡检', 110, 470, 128)); show(12.6, 99, () => tx('找出最慢的节点', 110, 596, 78, VIO)); }
    else { show(12.35, 99, () => tx('一次巡检', 72, 260, 168)); show(12.6, 99, () => tx('找出最慢的节点', 72, 400, 112, VIO)); }
    const c = cueAt(s.A, t); if (c) { const p = eOutBack(clamp((t - c.t0) / .3), 1.2), z = LAND ? 48 : 56; ctx.save(); ctx.font = `700 ${z}px ${F}`; const w = ctx.measureText(c.text).width + 80, h = z * 1.8, y = LAND ? H - 92 : H - 170; ctx.translate(W / 2, y); ctx.scale(lerp(.9, 1, p), lerp(.9, 1, p)); ctx.globalAlpha = clamp((t - c.t0) / .12); ctx.fillStyle = INK; rr(ctx, -w / 2, -h / 2, w, h, h / 2); ctx.fill(); ctx.fillStyle = '#fff'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(c.text, 0, 3); ctx.restore(); }
  },
});
