// T-051 原页长出图表的一镜讲解：NASA《阿波罗 11 号任务报告》原页摊在桌上，镜头在纸面上连续移动，表里的数字从自己那一行立起来，直接长成图表
// 素材：照片（扫描的原页，不重排不改写）；旁白；配乐。每个数字都能在原页上指出来：5-13 页时刻表、9-32 页推进剂表、9-24 页低油量时间线
scene({
  id: 'T-051',
  name: '原页长出图表的一镜讲解',
  dur: 32.4,
  still: 11.1,
  libs: ['three'],
  fonts: ["900 60px 'Noto Sans SC'", "700 40px 'Noto Sans SC'", "700 40px 'JetBrains Mono'"],
  text: '年写了一份登月报告三百多页我们只看第时间从点火到落地分秒计算机警次燃料装磅用掉剩余量低油灯亮还能烧关机离必须决断的那刻差阿波罗号任务加注消耗',

  async init() {
    const A = await loadAssets(), D = three3d({ fov: 26, near: 1, far: 220 }), T = D.THREE;
    const im = await Promise.all(['a11_cover.jpg', 'a11_p5-13.jpg', 'a11_p9-32.jpg', 'a11_p9-24.jpg'].map(f => loadImage(f)));
    const acc = accum3d(D, { n: +(Q.get('n') || 8), key: { pos: [-4, 9, -3], size: 2.6, color: '#fff4e2', intensity: 2.0 }, dome: { color: '#e6f0ff', intensity: .95 }, radius: 7.5, map: 2048, ao: .6, exposure: .87, bloom: .1, bloomAt: 1.4, vignette: .16, shutter: .5, tone: .4, bias: -.0006, normalBias: .012 });
    studioEnv(D, { top: '#ffffff', mid: '#d7ddd8', floor: '#8fa097', bottom: '#6c7f75', bars: [[.3, .1, 1, '#ffffff']] }); D.scene.environmentIntensity = .85;
    D.scene.background = new T.Color('#93A79D'); D.scene.fog = new T.Fog('#93A79D', 34, 110);
    const M = (c, o = {}) => new T.MeshStandardMaterial({ color: c, roughness: .5, metalness: 0, ...o });
    const fl = new T.Mesh(new T.PlaneGeometry(400, 400), M('#7F968B', { roughness: .95, envMapIntensity: .4 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; D.scene.add(fl);
    const PG = im.map((m, k) => {
      const h = 6.4 * m.height / m.width, g = new T.Group(), c = mk(m.width, m.height), q = c.getContext('2d'); q.drawImage(m, 0, 0); q.globalCompositeOperation = 'multiply'; q.fillStyle = '#FBF8F1'; q.fillRect(0, 0, m.width, m.height);
      const tx = new T.CanvasTexture(c); tx.colorSpace = T.SRGBColorSpace; tx.anisotropy = 16;
      const p = new T.Mesh(new T.PlaneGeometry(6.4, h), M('#ffffff', { map: tx, roughness: .85, envMapIntensity: .35 })); p.rotation.x = -Math.PI / 2; p.position.y = .02; p.receiveShadow = true; g.add(p);
      const th = k ? .01 : .62, b = new T.Mesh(new T.BoxGeometry(6.4, th, h), M('#EFEBE0', { roughness: .9 })); b.position.y = -.004 - th / 2; b.castShadow = b.receiveShadow = true; g.add(b);
      g.userData = { h, th }; D.scene.add(g); return g;
    });
    // 厚报告的书口：一层层纸边
    { const tx = texFrom(1024, 128, (g, w, h) => { g.fillStyle = '#F3EFE4'; g.fillRect(0, 0, w, h); const R = mulberry32(3); for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(90,84,70,${.12 + R() * .28})`; g.fillRect(0, y, w, 1); } }); PG[0].children[1].material = M('#ffffff', { map: tx, roughness: .9 }); }
    // 每页上长出来的块：px、py 是原页 640 宽坐标，h 是终高
    const blocks = [], block = (pg, px, py, w, d, h, col, a, o = {}) => { const m = new T.Mesh(rboxGeo(w, 1, d, .012, 2), M(col, { roughness: .42 })); m.geometry.translate(0, .5, 0); m.castShadow = m.receiveShadow = true; PG[pg].add(m); const b = { m, pg, x: (px - 320) / 100, z: (py - 50 * PG[pg].userData.h) / 100, h, a, ...o }; blocks.push(b); return b; };
    const RED = '#E5503A', BLU = '#3E77C6', GRY = '#7B8C87', mm = (a, b) => a + b / 60, K = 3.3 / mm(12, 35);
    const ev = [['点火', 305, 0, BLU, 6.55], ['1202', 369, mm(5, 17), RED, 9.35], ['1202', 433, mm(5, 57), RED, 9.6], ['1201', 510, mm(9, 13), RED, 9.85], ['1202', 535, mm(9, 38), RED, 10.1], ['1202', 548, mm(9, 53), RED, 10.35], ['落地', 675, mm(12, 35), BLU, 7.15]];
    ev.forEach((e, k) => block(1, 154, e[1], .78, .34, Math.max(.06, e[2] * K), e[3], e[4], { name: e[0], min: e[2], z2: -2.35 + k * .78, spread: 1, al: e[3] === RED }));
    const F0 = 2.55 / 18184; block(2, 395, 211, .56, .36, 18184 * F0, BLU, 13.1, { v: '18,184' }); block(2, 395, 295, .56, .36, 17414 * F0, GRY, 16.2, { v: '17,414' }); block(2, 397, 365, .56, .36, 770 * F0, RED, 18.75, { v: '770' });
    const seg = (x0, x1, h, c, a) => block(3, x0, 200, (x1 - x0) / 100 - .02, .36, h, c, a, { grow: 1, w: (x1 - x0) / 100 });
    seg(87, 304, .62, BLU, 23.0); seg(304, 384, .62, RED, 25.0); const tail = seg(384, 453, .62, RED, 25.35);
    // 荧光笔：正片叠底的色条
    const marks = [], mark = (pg, x0, y0, x1, y1, a, c = '#FFE45C') => { const w = (x1 - x0) / 100, g = new T.PlaneGeometry(w, (y1 - y0) / 100); g.rotateX(-Math.PI / 2); g.translate(w / 2, 0, 0); const m = new T.Mesh(g, new T.MeshBasicMaterial({ color: c, blending: T.MultiplyBlending, transparent: true, depthWrite: false, premultipliedAlpha: true, fog: false })); m.position.set((x0 - 320) / 100, .035, ((y0 + y1) / 2 - 50 * PG[pg].userData.h) / 100); PG[pg].add(m); marks.push({ m, a, pg }); };
    mark(1, 122, 298, 350, 312, 6.3); mark(1, 122, 668, 350, 682, 6.95); for (const [k, y] of [369, 433, 510, 535, 548].entries()) mark(1, 122, y - 7, k === 1 ? 272 : 410, y + 6, 8.9 + k * .14, '#FFB3A5');
    mark(2, 62, 203, 418, 219, 12.3); mark(2, 62, 287, 418, 303, 15.6); mark(2, 62, 357, 418, 373, 18.4, '#FFB3A5');
    mark(3, 80, 147, 150, 188, 21.2); mark(3, 298, 160, 348, 190, 25.0, '#FFB3A5'); mark(3, 378, 138, 436, 190, 27.9, '#CFE0F5');
    tail.c0 = tail.m.material.color.clone(); tail.c1 = new T.Color(GRY);
    return { tail, A, D, T, acc, PG, blocks, marks };
  },

  draw(ctx, t, s) {
    const { D, T, acc, PG, blocks, marks } = s, cam = D.camera, F = "'Noto Sans SC'", J = "'JetBrains Mono','Noto Sans SC'", INK = '#16241E', RED = '#C9301C', BLU = '#1F4F93';
    // 摊开的位置：横版左右排开，竖版上下排开
    const home = k => (LAND ? [[0, 0], [8.2, .15], [16.2, -.1], [24.2, .1]] : [[0, 0], [.4, 9.9], [-.3, 19.6], [.3, 29.2]])[k], rot = [-.02, .015, -.018, .012];
    const pose = (k, x) => { if (!k) return [0, .62, 0, rot[0]]; const p = eInOutCubic(inv(3.15 + k * .22, 4.45 + k * .22, x)), h = home(k); return [h[0] * p, lerp(.3, 0, smooth(0, .8, p)) + Math.sin(p * Math.PI) * .5, h[1] * p, rot[k] * p + (1 - p) * -.02]; };
    // 镜头：在纸面上走一条连续的线  [时刻, [目标x, y, z, 方位, 俯仰, 距离]]
    const P = (k, x, y, z, az, el, d) => [home(k)[0] + x, y, home(k)[1] + z, az, el, d];
    const KF = LAND ? [
      [0, P(0, .55, .6, -2.2, -.12, 1.0, 8.6)], [2.3, P(0, .2, .6, -.5, .02, .92, 13)], [3.1, P(0, .2, .6, -.2, .04, .9, 13.6)], [4.9, [12.2, 0, 1.2, .0, .82, 33]], [6.2, P(1, -.2, 0, -.2, 0, 1.18, 10.4)], [7.9, P(1, -.35, .3, .75, -.25, .95, 12.4)], [9.5, P(1, -1.0, 1.05, .1, -1.0, .42, 12.2)], [11.0, P(1, -1.0, 1.35, .1, -1.12, .3, 12.0)], [11.5, P(1, -.9, 1.3, .1, -1.1, .32, 12.0)],
      [12.7, P(2, -.4, .1, -2.0, 0, 1.12, 8.4)], [14.2, P(2, .3, 1.1, -1.3, .42, .52, 11.2)], [16.4, P(2, .3, 1.15, -1.2, .7, .42, 10.8)], [18.6, P(2, .5, 1.05, -1.0, .85, .42, 10.2)], [20.2, P(2, .5, 1.05, -1.0, .92, .43, 9.7)],
      [21.6, P(3, -.3, .0, -2.1, 0, 1.15, 7.6)], [23.2, P(3, -.45, .25, -2.0, -.22, .72, 7.6)], [25.3, P(3, -.2, .3, -2.0, .1, .55, 7.4)], [28.0, P(3, .25, .3, -2.0, .3, .5, 6.4)], [29.9, P(3, .3, .35, -2.0, .22, .48, 5.9)], [30.4, P(3, .3, .35, -2.0, .2, .48, 5.9)], [32.0, [15.6, .8, 0, -.2, .5, 31]],
    ] : [
      [0, P(0, .4, .6, -.9, -.1, 1.0, 14.5)], [2.3, P(0, .1, .6, .1, .02, .98, 19.5)], [3.1, P(0, .1, .6, .2, .02, .98, 20)], [4.9, [0, 0, 14, .0, .95, 58]], [6.2, P(1, -.4, 0, .2, 0, 1.2, 15.5)], [7.9, P(1, -.4, .3, .5, -.25, .98, 17)], [9.5, P(1, -1.0, .9, .1, -1.05, .5, 19.5)], [11.0, P(1, -1.0, 1.0, .1, -1.15, .38, 19)], [11.5, P(1, -1, 1.0, .1, -1.14, .4, 19)],
      [12.7, P(2, -.4, .1, -1.8, 0, 1.15, 15.6)], [14.2, P(2, -.05, 1.3, -1.4, .3, .58, 17.5)], [16.4, P(2, .55, 1.2, -1.3, .66, .46, 17.5)], [18.6, P(2, .75, 1.1, -1.05, .83, .43, 16.8)], [20.2, P(2, .75, 1.1, -1.05, .9, .44, 16.2)],
      [21.6, P(3, -.45, 0, -2.3, 0, 1.18, 13.6)], [23.2, P(3, -.45, .2, -2.5, -.2, .8, 13)], [25.3, P(3, -.3, .3, -2.5, .1, .65, 12.4)], [28.0, P(3, .3, .3, -2.5, .28, .58, 10.6)], [29.9, P(3, .4, .3, -2.5, .22, .55, 9.8)], [30.4, P(3, .4, .3, -2.5, .2, .55, 9.8)], [32.0, [0, .4, 19.8, -.42, .72, 50]],
    ];
    const at = x => keyAt(KF, x), OY = LAND ? 0 : .04;
    acc.frame(t, x => {
      const c = at(x); acc.center.set(c[0], .5, c[2]); const q = clamp(c[5] * .72, 6, 30); for (const l of [acc.key, acc.dome]) { const k = l.shadow.camera; k.left = k.bottom = -q; k.right = k.top = q; k.updateProjectionMatrix(); l.shadow.normalBias = .0018 * q; }
      PG.forEach((g, k) => { const p = pose(k, x); g.position.set(p[0], p[1], p[2]); g.rotation.y = p[3]; });
      for (const b of blocks) { const p = eOutBack(inv(b.a, b.a + .65, x), .9), sp = b.spread ? eInOutCubic(inv(8.5, 9.6, x)) : 0; b.m.visible = p > .001; if (b.grow) { const w = eOutCubic(inv(b.a, b.a + .8, x)); b.m.scale.set(Math.max(.001, w), b.h * Math.min(1, w * 3), 1); b.m.position.set(b.x - b.w * (1 - w) / 2 + b.w / 2, .015, b.z); } else { b.m.scale.y = Math.max(.001, b.h * p); b.m.position.set(b.x, .015, lerp(b.z, b.z2 ?? b.z, sp)); } }
      s.tail.m.material.color.copy(s.tail.c0).lerp(s.tail.c1, smooth(27.9, 28.3, x));
      for (const k of marks) { const p = eOutCubic(inv(k.a, k.a + .4, x)); k.m.visible = p > .001; k.m.scale.x = Math.max(.001, p); }
      const [cx, cy, cz, az, el, d] = c; cam.fov = LAND ? 26 : 34; cam.position.set(cx + Math.sin(az) * Math.cos(el) * d, cy + Math.sin(el) * d, cz + Math.cos(az) * Math.cos(el) * d); cam.lookAt(cx, cy, cz); cam.setViewOffset(W, H, 0, -OY * H, W, H); cam.updateProjectionMatrix();
      return { focus: d, aperture: .035 };
    });
    ctx.drawImage(D.canvas, 0, 0, W, H);

    // ---------- 立在块顶上的数字 ----------
    PG.forEach(g => g.updateMatrixWorld());
    const pj = (k, x, y, z) => { const p = new T.Vector3(x, y, z).applyMatrix4(PG[k].matrixWorld).project(cam); return [(p.x + 1) / 2 * W, (1 - p.y) / 2 * H]; };
    const tx = (q, x, y, z, c, al = 'center', f = J) => { ctx.font = `900 ${z}px ${f}`; ctx.textAlign = al; ctx.textBaseline = 'alphabetic'; ctx.lineJoin = 'round'; ctx.lineWidth = z * .2; ctx.strokeStyle = 'rgba(251,248,241,.94)'; ctx.strokeText(q, x, y); ctx.fillStyle = c; ctx.fillText(q, x, y); };
    const show = (a, b, fn) => { const p = eOutCubic(inv(a, a + .3, t)) * (1 - inv(b, b + .25, t)); if (p <= 0) return; ctx.save(); ctx.globalAlpha = p; ctx.translate(0, (1 - p) * 14); fn(); ctx.restore(); };
    const Z = LAND ? 1 : 1.08;
    for (const b of blocks) if (b.spread) { const top = pj(1, b.x, b.m.scale.y + .06, b.m.position.z);
      if (b.al) show(b.a + .3, 11.3, () => tx(b.name, top[0], top[1] - 8, LAND ? 46 : 42, RED)); else show(b.a + .3, 11.3, () => { tx(b.name, top[0], top[1] - 10, 58 * Z, BLU, 'center', F); }); }
    show(8.25, 11.3, () => { const b = blocks[6], p = pj(1, b.x, b.m.scale.y, b.m.position.z); tx('12 分 35 秒', LAND ? p[0] : W - 70, p[1] - (LAND ? 96 : 112), LAND ? 84 : 96, BLU, LAND ? 'center' : 'right', F); });
    show(9.95, 11.3, () => { if (LAND) tx('报警 5 次', 150, 250, 110, RED, 'left', F); else tx('报警 5 次', 72, 330, 140, RED, 'left', F); });
    blocks.filter(b => b.v).forEach((b, k) => show(b.a + .3, 20.2, () => { const p = pj(2, b.x, b.m.scale.y + .05, b.z), last = k === 2, side = k ? -1 : 1; if (last) tx('770 磅', p[0] + 20, p[1] + (LAND ? 150 : 170), (LAND ? 130 : 128), RED, 'left', F); else tx(b.v, p[0] + side * 26, p[1] + (k ? 50 : 24), 76 * Z, k ? '#33433E' : BLU, side < 0 ? 'right' : 'left'); }));
    const m3 = (x, y) => pj(3, (x - 320) / 100, y, (200 - 50 * PG[3].userData.h) / 100 - .18);
    show(23.3, 24.75, () => { const p = m3(195, .66); tx('116 秒', p[0], p[1] - 26, LAND ? 130 : 150, BLU, 'center', F); });
    show(25.2, 27.8, () => { const p = m3(378, .66); tx('45 秒', p[0], p[1] - 26, LAND ? 130 : 150, RED, 'center', F); });
    show(29.4, 30.5, () => { const p = m3(344, .66); tx('25 秒', p[0], p[1] - 28, LAND ? 170 : 190, RED, 'center', F); });
    // 收尾：三个数并排
    show(31.05, 99, () => { const L = [['12 分 35 秒', BLU, 1], ['770 磅', RED, 2], ['25 秒', RED, 3]]; for (const [q, c, k] of L) { const b = k === 1 ? pj(1, -1.6, 3.6, .4) : k === 2 ? pj(2, .75, 3.8, -1.6) : pj(3, .2, 1.1, -2.1); tx(q, b[0], b[1], LAND ? 76 : 84, c, 'center', F); } });
    // 字幕：一条红色压纹标签带
    const c = cueAt(s.A, t); if (c) { const z = LAND ? 48 : 56, e = eOutCubic(clamp((t - c.t0) / .28)); ctx.font = `700 ${z}px ${F}`; const w = ctx.measureText(c.text).width + 72, x = LAND ? 96 : (W - w) / 2, y = LAND ? H - 128 : H - 210, h = z * 1.62; ctx.save(); ctx.beginPath(); ctx.rect(x - 10, y - 10, (w + 20) * e, h + 30); ctx.clip(); ctx.shadowColor = 'rgba(20,34,28,.35)'; ctx.shadowBlur = 14; ctx.shadowOffsetY = 5; ctx.fillStyle = '#B92D1B'; rr(ctx, x, y, w, h, 7); ctx.fill(); ctx.shadowColor = 'transparent'; ctx.fillStyle = 'rgba(255,255,255,.13)'; ctx.fillRect(x, y + 5, w, 4); ctx.fillStyle = 'rgba(0,0,0,.12)'; ctx.fillRect(x, y + h - 9, w, 4); ctx.fillStyle = '#FFFDF7'; ctx.textAlign = 'left'; ctx.textBaseline = 'middle'; ctx.fillText(c.text, x + 36, y + h / 2 + 2); ctx.restore(); }
  },
});
