// 生成的方形动漫背景与一段天台掷纸飞机视频按横竖各自裁切、缓推镜头；纸飞机是代码里的三维折纸三角面，按光向赛璐珞着色、带风痕和投影，一路飞到另一个窗台
scene({
  id: 'G-050',
  name: '纸飞机',
  dur: 25,
  still: 23.8,
  fonts: ['Noto Serif SC'],

  async init() {
    const [roof, close, ground, rail, town, win] = await Promise.all(
      ['roof.jpg', 'close.jpg', 'ground_dusk.jpg', 'rail.jpg', 'town.jpg', 'window.jpg'].map(loadImage));
    const vid = await loadVideo('throw.mp4');
    return { roof, close, ground, rail, town, win, vid };
  },

  async draw(ctx, t, s, f) {
    const sc = SHORT / 1080;
    // ---------- 分镜表 ----------
    const SH = [
      { t0: 0, t1: 5.0, fn: shotRoof },
      { t0: 5.0, t1: 7.7, fn: shotClose },
      { t0: 7.7, t1: 11.5, fn: shotGround },
      { t0: 11.5, t1: 15.3, fn: shotRail },
      { t0: 15.3, t1: 19.4, fn: shotTown },
      { t0: 19.4, t1: 25.0, fn: shotWindow },
    ];
    const MIX = 0.5;

    // ---------- 镜头：方形画面 → 屏幕 ----------
    function cam(fx, fy, z) {
      const S = Math.max(W, H) * z;
      const ox = (W - S) * fx, oy = (H - S) * fy;
      return { S, ox, oy, p: (u, v) => [ox + u * S, oy + v * S] };
    }
    function paint(img, C) { ctx.drawImage(img, C.ox, C.oy, C.S, C.S); }

    // ---------- 纸飞机 ----------
    const MODEL = { N: [1, 0, 0], L: [-.62, .56, .05], R: [-.62, -.56, .05], C: [-.62, 0, 0], K: [-.62, 0, -.2] };
    const FACES = [['N', 'L', 'C', 1], ['N', 'C', 'R', 1], ['N', 'C', 'K', 0]];
    function rot(p, yaw, pitch, roll, el) {
      let [x, y, z] = p, c, s_;
      c = Math.cos(roll); s_ = Math.sin(roll); [y, z] = [y * c - z * s_, y * s_ + z * c];
      c = Math.cos(pitch); s_ = Math.sin(pitch); [x, z] = [x * c - z * s_, x * s_ + z * c];
      c = Math.cos(yaw); s_ = Math.sin(yaw); [x, y] = [x * c - y * s_, x * s_ + y * c];
      c = Math.cos(el); s_ = Math.sin(el);
      return [x, -(z * c + y * s_), y * c - z * s_]; // 屏幕 x、屏幕 y（向下）、深度
    }
    function plane(x, y, size, yaw, pitch, roll, el, o = {}) {
      const P = {};
      for (const k in MODEL) {
        const r = rot(MODEL[k], yaw, pitch, roll, el);
        const pz = 1 / (1 + r[2] * 0.22);
        P[k] = [x + r[0] * size * pz, y + r[1] * size * pz, r[2]];
      }
      const light = o.light || [-0.4, -0.7];
      const fs = FACES.map(([a, b, c, wing]) => {
        const A = P[a], B = P[b], Cc = P[c];
        const cz = (A[0] - Cc[0]) * (B[1] - Cc[1]) - (A[1] - Cc[1]) * (B[0] - Cc[0]);
        const ex = (B[0] - A[0]), ey = (B[1] - A[1]);
        // 法线在屏幕上的朝向，和光向点积
        const nx = -ey, ny = ex, nl = Math.hypot(nx, ny) || 1;
        const lam = clamp(0.5 + 0.5 * (nx * light[0] + ny * light[1]) / nl * Math.sign(cz || 1));
        return { pts: [A, B, Cc], z: (A[2] + B[2] + Cc[2]) / 3, lam, wing, cz };
      }).sort((a, b) => b.z - a.z);
      ctx.save();
      ctx.globalAlpha = o.alpha ?? 1;
      for (const F of fs) {
        const k = F.wing ? 0.35 + 0.65 * F.lam : 0.25 + 0.5 * F.lam;
        const lit = o.lit || [255, 247, 232], dk = o.dark || [176, 160, 198];
        const col = [0, 1, 2].map(i => Math.round(lerp(dk[i], lit[i], k)));
        ctx.beginPath(); F.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath();
        ctx.fillStyle = o.shadow ? o.shadow : `rgb(${col})`;
        ctx.fill();
        if (!o.shadow) {
          // 写过字的横格纸：机翼上几道淡蓝线
          if (F.wing) {
            ctx.save(); ctx.clip();
            ctx.strokeStyle = 'rgba(110,140,200,.35)'; ctx.lineWidth = Math.max(1, size * 0.012);
            const [A, B, Cc] = F.pts;
            for (let i = 1; i <= 4; i++) {
              const q = i / 5, a0 = [lerp(A[0], Cc[0], q), lerp(A[1], Cc[1], q)], b0 = [lerp(B[0], Cc[0], q), lerp(B[1], Cc[1], q)];
              ctx.beginPath(); ctx.moveTo(a0[0], a0[1]); ctx.lineTo(b0[0], b0[1]); ctx.stroke();
            }
            ctx.restore();
          }
          ctx.strokeStyle = 'rgba(70,48,80,.55)'; ctx.lineWidth = Math.max(1, size * 0.02); ctx.lineJoin = 'round';
          ctx.beginPath(); F.pts.forEach((p, i) => i ? ctx.lineTo(p[0], p[1]) : ctx.moveTo(p[0], p[1])); ctx.closePath(); ctx.stroke();
        }
      }
      ctx.restore();
    }
    // 关键帧 [lt, u, v, size, yawDeg, pitchDeg, rollDeg] 的 Catmull-Rom 插值
    function path(K, lt) {
      if (lt <= K[0][0]) return K[0].slice(1);
      if (lt >= K[K.length - 1][0]) return K[K.length - 1].slice(1);
      let i = 0; while (K[i + 1][0] < lt) i++;
      const p0 = K[Math.max(0, i - 1)], p1 = K[i], p2 = K[i + 1], p3 = K[Math.min(K.length - 1, i + 2)];
      const u = (lt - p1[0]) / (p2[0] - p1[0]), u2 = u * u, u3 = u2 * u;
      return p1.slice(1).map((_, j) => {
        const a = p0[j + 1], b = p1[j + 1], c = p2[j + 1], d = p3[j + 1];
        return 0.5 * (2 * b + (-a + c) * u + (2 * a - 5 * b + 4 * c - d) * u2 + (-a + 3 * b - 3 * c + d) * u3);
      });
    }
    const D = Math.PI / 180;
    function flyer(C, K, lt, el, o = {}) {
      // 风痕：沿着刚飞过的路径画几道渐隐的细线
      const n = 12;
      for (const side of [-1, 1]) {
        ctx.beginPath();
        for (let k = 0; k <= n; k++) {
          const q = path(K, lt - k * 0.035);
          const [x, y] = C.p(q[0], q[1]);
          const sz = q[2] * C.S;
          const off = side * sz * 0.45 * (1 - k / n * 0.3);
          const a = q[3] * D;
          const px = x - Math.sin(a) * off * 0.0, py = y + off * Math.cos(a) * 0.5;
          k ? ctx.lineTo(px, py) : ctx.moveTo(px, py);
        }
        const g = path(K, lt), [hx, hy] = C.p(g[0], g[1]);
        const [tx, ty] = C.p(...path(K, lt - n * 0.035).slice(0, 2));
        const gr = ctx.createLinearGradient(hx, hy, tx, ty);
        gr.addColorStop(0, `rgba(255,250,235,${0.55 * (o.trail ?? 1)})`); gr.addColorStop(1, 'rgba(255,250,235,0)');
        ctx.strokeStyle = gr; ctx.lineWidth = 2.2 * sc; ctx.stroke();
      }
      const q = path(K, lt);
      const [x, y] = C.p(q[0], q[1]);
      if (o.shadowOff) {
        const [sx, sy] = C.p(q[0] + o.shadowOff[0], q[1] + o.shadowOff[1]);
        ctx.save(); ctx.filter = `blur(${4 * sc}px)`;
        plane(sx, sy, q[2] * C.S, q[3] * D, 0, 0, el, { shadow: 'rgba(40,24,50,.32)' });
        ctx.restore();
      }
      plane(x, y, q[2] * C.S, q[3] * D, q[4] * D, q[5] * D, el, o);
      return [x, y];
    }

    // ---------- 氛围：光斑、浮尘 ----------
    function sunGlow(C, u, v, r, a, col = '255,200,140') {
      const [x, y] = C.p(u, v), R = r * C.S;
      const g = ctx.createRadialGradient(x, y, 0, x, y, R);
      g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`);
      ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(0, 0, W, H); ctx.restore();
    }
    function motes(seed, n, lt, col = '255,236,200', a = .5) {
      const R = mulberry32(seed);
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < n; i++) {
        const x0 = R(), y0 = R(), sp = 0.01 + R() * 0.025, ph = R() * TAU, r = (1 + R() * 3) * sc;
        const x = ((x0 + lt * sp + 0.02 * Math.sin(lt * 0.7 + ph)) % 1) * W;
        const y = ((y0 - lt * sp * 0.6 + 1) % 1) * H;
        const al = a * (0.4 + 0.6 * Math.sin(lt * 1.3 + ph) ** 2);
        const g = ctx.createRadialGradient(x, y, 0, x, y, r * 3);
        g.addColorStop(0, `rgba(${col},${al})`); g.addColorStop(1, `rgba(${col},0)`);
        ctx.fillStyle = g; ctx.fillRect(x - r * 3, y - r * 3, r * 6, r * 6);
      }
      ctx.restore();
    }
    function flare(x, y, lt, a = .25) {
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      const cx = W / 2, cy = H / 2;
      [[0.35, 26, '255,190,140'], [0.62, 14, '200,220,255'], [1.25, 40, '255,170,200'], [1.6, 9, '255,240,200']].forEach(([k, r, c], i) => {
        const px = lerp(x, 2 * cx - x, k), py = lerp(y, 2 * cy - y, k), R = r * sc * (1 + 0.1 * Math.sin(lt * 2 + i));
        const g = ctx.createRadialGradient(px, py, 0, px, py, R);
        g.addColorStop(0, `rgba(${c},${a})`); g.addColorStop(.7, `rgba(${c},${a * .4})`); g.addColorStop(1, `rgba(${c},0)`);
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(px, py, R, 0, TAU); ctx.fill();
      });
      ctx.restore();
    }

    // ---------- 各分镜 ----------
    async function shotRoof(lt) {
      const p = clamp(lt / 5);
      const C = LAND ? cam(0.5, lerp(0.40, 0.34, p), lerp(1.0, 1.04, p))
                     : cam(lerp(0.42, 0.66, eInOutCubic(clamp((lt - 1.2) / 3.4))), 0.5, lerp(1.0, 1.03, p));
      const el = await videoAt(s.vid, lt);
      ctx.drawImage(el, C.ox, C.oy, C.S, C.S);
      sunGlow(C, 0.72, 0.47, 0.18, 0.22 + 0.04 * Math.sin(lt * 1.7));
      motes(11, 26, lt, '255,230,190', .35);
    }
    function shotClose(lt) {
      const C = LAND ? cam(0.5, 0.4, 1.0 + lt * 0.025) : cam(0.52, 0.5, 1.0 + lt * 0.025);
      paint(s.close, C);
      // 远去的纸飞机：在她视线的方向，越飞越小
      flyer(C, [[0, 0.80, 0.18, 0.022, 55, 8, -10], [1.5, 0.76, 0.12, 0.014, 70, 10, 8], [3.2, 0.73, 0.07, 0.008, 80, 12, -6]], lt, 0.3, { trail: .6 });
      const [fx, fy] = C.p(0.9, 0.05);
      flare(fx, fy, lt, .22);
      motes(23, 34, lt + 5, '255,226,180', .5);
    }
    function shotGround(lt) {
      const p = clamp(lt / 4.2);
      const C = LAND ? cam(lerp(0.5, 0.5, p), lerp(0.6, 0.42, p), 1.06 - 0.04 * p) : cam(lerp(0.36, 0.56, p), 0.5, 1.06 - 0.04 * p);
      paint(s.ground, C);
      const K = [[0.2, 0.08, 0.95, 0.09, 40, 4, 18], [1.4, 0.36, 0.6, 0.075, 48, 2, -10], [2.6, 0.62, 0.34, 0.07, 42, 3, 12], [3.8, 0.9, 0.06, 0.068, 50, 4, -8]];
      flyer(C, K, lt, 70 * D, { shadowOff: [0.05, 0.055], light: [0.6, 0.6] });
      sunGlow(C, 0.27, 0.1, 0.3, 0.2);
      motes(37, 18, lt, '255,240,200', .3);
    }
    function shotRail(lt) {
      const p = clamp(lt / 4.2);
      const C = LAND ? cam(0.5, lerp(0.52, 0.46, p), lerp(1.0, 1.07, p)) : cam(0.3, 0.5, lerp(1.0, 1.07, p));
      paint(s.rail, C);
      // 道口信号灯左右交替闪
      const on = Math.floor(lt / 0.42) % 2;
      [[0.224, 0.549], [0.266, 0.549]].forEach(([u, v], i) => {
        const a = (i === on ? 1 : 0.12);
        const [x, y] = C.p(u, v), r = 0.03 * C.S;
        const g = ctx.createRadialGradient(x, y, 0, x, y, r);
        g.addColorStop(0, `rgba(255,70,50,${0.95 * a})`); g.addColorStop(0.25, `rgba(255,60,40,${0.55 * a})`); g.addColorStop(1, 'rgba(255,60,40,0)');
        ctx.save(); ctx.globalCompositeOperation = 'screen'; ctx.fillStyle = g; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.restore();
      });
      sunGlow(C, 0.68, 0.57, 0.22, 0.25 + 0.05 * Math.sin(lt * 2));
      const K = [[0, -0.08, 0.34, 0.11, 25, -6, 28], [1.3, 0.26, 0.4, 0.06, 48, -2, 10], [2.6, 0.45, 0.5, 0.03, 70, 0, -6], [3.9, 0.56, 0.56, 0.012, 80, 2, 4]];
      flyer(C, K, lt, 12 * D, { light: [0.7, -0.3] });
      motes(41, 22, lt, '255,230,180', .35);
    }
    function shotTown(lt) {
      const p = clamp(lt / 4.6);
      const C = LAND ? cam(0.5, lerp(0.42, 0.5, p), lerp(1.06, 1.0, p)) : cam(lerp(0.58, 0.72, p), 0.5, lerp(1.06, 1.0, p));
      paint(s.town, C);
      // 海面闪光
      const R = mulberry32(5);
      ctx.save(); ctx.globalCompositeOperation = 'screen';
      for (let i = 0; i < 70; i++) {
        const v = 0.43 + R() * 0.2, u = 0.665 + (R() - 0.5) * (0.04 + (v - 0.43) * 0.6), ph = R() * TAU, sp = 2 + R() * 4;
        const a = Math.max(0, Math.sin(lt * sp + ph)) ** 6;
        if (a < 0.02) continue;
        const [x, y] = C.p(u, v), r = (2 + 4 * R()) * sc * (C.S / Math.max(W, H));
        ctx.fillStyle = `rgba(255,236,190,${a})`;
        ctx.fillRect(x - r * 2, y - r * 0.35, r * 4, r * 0.7); ctx.fillRect(x - r * 0.35, y - r, r * 0.7, r * 2);
      }
      ctx.restore();
      // 海鸥
      [[0.3, 0.2, 0], [0.42, 0.15, 1.3], [0.5, 0.24, 2.1]].forEach(([u, v, ph], i) => {
        const [x, y] = C.p(u + lt * 0.012 * (i + 1), v + 0.006 * Math.sin(lt + ph));
        const w = (10 + 3 * i) * sc * C.S / Math.max(W, H) * 1.4, fl = Math.sin(lt * 7 + ph) * 0.6;
        ctx.strokeStyle = 'rgba(70,50,70,.8)'; ctx.lineWidth = 2 * sc; ctx.beginPath();
        ctx.moveTo(x - w, y - w * fl * 0.6); ctx.quadraticCurveTo(x - w * 0.4, y - w * 0.4, x, y);
        ctx.quadraticCurveTo(x + w * 0.4, y - w * 0.4, x + w, y - w * fl * 0.6); ctx.stroke();
      });
      sunGlow(C, 0.67, 0.37, 0.25, 0.3);
      const K = [[0, 0.22, 0.06, 0.1, 22, -10, 22], [1.4, 0.4, 0.2, 0.07, 35, -6, -12], [2.8, 0.55, 0.31, 0.045, 50, -4, 10], [4.6, 0.65, 0.4, 0.022, 72, -2, -4]];
      flyer(C, K, lt, 14 * D, { light: [0.6, -0.5] });
      const [fx, fy] = C.p(0.67, 0.37);
      flare(fx, fy, lt, .14);
    }
    function shotWindow(lt) {
      const p = clamp(lt / 5.6);
      const C = LAND ? cam(0.5, lerp(0.70, 0.76, eOutCubic(p)), lerp(1.0, 1.05, p)) : cam(0.69, 0.5, lerp(1.0, 1.05, p));
      paint(s.win, C);
      // 屋里台灯的暖光轻轻起伏
      sunGlow(C, 0.8, 0.63, 0.16, 0.22 + 0.05 * Math.sin(lt * 2.3), '255,210,140');
      // 落地：2.2 秒触到窗台，滑一小段停住，之后随风轻晃
      const land = 2.2;
      const K = [[0, -0.1, 0.34, 0.12, -18, -12, -25], [1.0, 0.3, 0.58, 0.105, -12, -10, 14], [1.8, 0.5, 0.74, 0.092, -8, -4, -6],
                 [land, 0.56, 0.775, 0.088, -4, 0, 0], [2.7, 0.6, 0.778, 0.086, -2, 0, 0], [6, 0.6, 0.778, 0.086, -2, 0, 0]];
      let q = path(K, lt);
      const rock = lt > 2.7 ? Math.sin((lt - 2.7) * 2.6) * 2.2 * Math.exp(-(lt - 2.7) * 0.25) : 0;
      ctx.save();
      // 窗台上的影子
      if (lt > 1.6) {
        const [sx, sy] = C.p(q[0] + 0.01, 0.796);
        ctx.fillStyle = `rgba(40,30,60,${0.3 * clamp((lt - 1.6) / 0.6)})`;
        ctx.beginPath(); ctx.ellipse(sx, sy, q[2] * C.S * 0.9, q[2] * C.S * 0.12, 0, 0, TAU); ctx.fill();
      }
      ctx.restore();
      if (lt < land) flyer(C, K, lt, lerp(14, 32, clamp(lt / 2.2)) * D, { light: [-0.3, -0.8], lit: [255, 244, 236], dark: [192, 184, 216] });
      else { const [x, y] = C.p(q[0], q[1]); plane(x, y, q[2] * C.S, q[3] * D, 0, rock * D, 32 * D, { light: [-0.3, -0.8], lit: [255, 244, 236], dark: [192, 184, 216] }); }
      // 着陆的一下：一圈光尘
      if (lt > land && lt < land + 1.2) {
        const k = (lt - land) / 1.2, [x, y] = C.p(0.58, 0.79);
        ctx.save(); ctx.globalCompositeOperation = 'screen';
        for (let i = 0; i < 14; i++) {
          const a = i / 14 * Math.PI + Math.PI, r = (20 + 90 * eOutCubic(k)) * sc * (0.6 + hash1(i) * 0.6);
          ctx.fillStyle = `rgba(255,240,210,${0.7 * (1 - k)})`;
          ctx.beginPath(); ctx.arc(x + Math.cos(a) * r, y + Math.sin(a) * r * 0.5, 2.2 * sc, 0, TAU); ctx.fill();
        }
        ctx.restore();
      }
      motes(57, 30, lt, '255,236,210', .45);
      // 结尾一行字
      const T0 = 2.9;
      if (lt > T0 - 0.2) {
        const txt = '有些话，风会替你送到。';
        const fs = LAND ? Math.round(H * 0.062) : Math.round(W * 0.066);
        const y0 = LAND ? H * 0.17 : H * 0.17;
        // 上方压暗一点，字更清楚
        const ga = clamp((lt - T0 + 0.2) / 0.8);
        const g = ctx.createLinearGradient(0, 0, 0, y0 + fs * 2.2);
        g.addColorStop(0, `rgba(20,18,50,${0.62 * ga})`); g.addColorStop(0.6, `rgba(20,18,50,${0.4 * ga})`); g.addColorStop(1, 'rgba(20,18,50,0)');
        ctx.fillStyle = g; ctx.fillRect(0, 0, W, y0 + fs * 2.2);
        ctx.font = `500 ${fs}px "Noto Serif SC"`; ctx.textBaseline = 'middle';
        const chars = [...txt], widths = chars.map(c => ctx.measureText(c).width), sp = fs * 0.08;
        const tw = widths.reduce((a, b) => a + b, 0) + sp * (chars.length - 1);
        let x = W / 2 - tw / 2;
        chars.forEach((c, i) => {
          const k = clamp((lt - T0 - i * 0.07) / 0.6), e = eOutCubic(k);
          const dy = (1 - e) * fs * 0.35 + Math.sin(lt * 1.2 + i * 0.6) * fs * 0.02;
          ctx.save();
          ctx.globalAlpha = e;
          ctx.shadowColor = 'rgba(30,16,50,.85)'; ctx.shadowBlur = fs * 0.28;
          ctx.fillStyle = '#FFF8EE';
          ctx.fillText(c, x, y0 + dy);
          ctx.restore();
          x += widths[i] + sp;
        });
      }
    }

    // ---------- 合成 ----------
    let i = SH.findIndex(q => t < q.t1); if (i < 0) i = SH.length - 1;
    const cur = SH[i];
    const lt = t - cur.t0;
    if (i > 0 && lt < MIX) {
      await SH[i - 1].fn(t - SH[i - 1].t0);
      ctx.save(); ctx.globalAlpha = eInOutCubic(lt / MIX);
      // 新分镜画到离屏再叠上来，保证透明度只作用一次
      const off = s.off || (s.off = mk(W, H)), oc = off.getContext('2d');
      const save = ctx; oc.setTransform(1, 0, 0, 1, 0, 0); oc.clearRect(0, 0, W, H);
      ctx = oc; await cur.fn(lt); ctx = save;
      ctx.drawImage(off, 0, 0); ctx.restore();
      // 切换瞬间的一点暖白光
      const fl = Math.sin(Math.PI * lt / MIX) * 0.12;
      ctx.fillStyle = `rgba(255,236,210,${fl})`; ctx.fillRect(0, 0, W, H);
    } else await cur.fn(lt);
    vignette(ctx, 0.32, 0.45, '30,14,40');
    grain(ctx, f, 0.06);
  },
});
