// 四个分镜跟同一张节拍表：圆环被彩球击中 → 放射柱展开拉直，变成往前飞的频谱山脊 → 山脊对折成万花筒
// → 万花筒碎成一片等距方柱，每拍从中心荡开一圈，最后一拍全部收回一个点。
// C-077 生成式音乐可视化：画面由一张节拍表驱动，每个半拍一颗彩球飞到圆环上击中，炸出波纹和光束；
// 120 根放射柱和万花筒线条的幅度跟着包络涨落，全部用叠加混合。由 opus40 的同名场景改写，横屏重新构图。
const VIZ_HITS = Array.from({ length: 50 }, (_, k) => (k + 1) * BEAT / 2);
scene({
  id: 'C-077', name: '生成式抽象 / 音乐可视化', dur: 9.75, still: 2.4,
  fonts: [],
  draw(ctx, t) {
    ctx.fillStyle = '#05040A'; ctx.fillRect(0, 0, W, H);
    if (t < M1 + .1) this.ring(ctx, t);
    if (t > M1 - .3 && t < M2 + .15) ridge(ctx, t);
    if (t > M2 - .15 && t < M3 + .12) kaleido(ctx, t);
    if (t > M3 - .03) columns(ctx, t);
    const fl = [M2, M3].reduce((a, q) => a + (t >= q ? Math.exp(-(t - q) / .09) : 0), 0); if (fl > .02) { ctx.fillStyle = `rgba(255,235,255,${fl * .45})`; ctx.fillRect(0, 0, W, H); }
    vignette(ctx, .55, .4);
  },
  ring(ctx, t) {
    ctx.fillStyle = '#05040A'; ctx.fillRect(0, 0, W, H);
    // 构图：竖屏沿用原版；横屏圆环居中、半径收小一点，放射柱不出画
    const cx = W / 2, cy = LAND ? H / 2 : 940, R0 = LAND ? 290 : 330;
    let env = 0; for (const h of VIZ_HITS) { const d = t - h; if (d >= 0) env += Math.exp(-d / .18); }
    const beatPulse = Math.exp(-(t % BEAT) / .1);
    const un = eInOutCubic(inv(M1 - .3, M1 + .02, t)), fade = 1 - inv(M1 - .3, M1 - .05, t);
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    // kaleidoscope
    ctx.translate(cx, cy); ctx.globalAlpha = fade;
    for (let k = 0; k < 12; k++) {
      ctx.save(); ctx.rotate(k / 12 * TAU + t * .4); const hue = (t * 60 + k * 30) % 360;
      ctx.strokeStyle = `hsla(${hue},90%,60%,.35)`; ctx.lineWidth = 2;
      ctx.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40; ctx.lineTo(u * 700, Math.sin(u * 12 + t * 3) * 60 * u * (1 + env * .4)); } ctx.stroke();
      ctx.restore();
    }
    // radial bars
    for (let k = 0; k < 120; k++) {
      const a = k / 120 * TAU, amp = 20 + 90 * Math.abs(Math.sin(k * .7 + t * 4)) * (.3 + env * .5) + beatPulse * 30;
      ctx.strokeStyle = `hsla(${(k * 3 + t * 90) % 360},100%,62%,.8)`; ctx.lineWidth = 6;
      const x0 = Math.cos(a) * (R0 + 14), y0 = Math.sin(a) * (R0 + 14), k2 = (k + 90) % 120, lx = (k2 / 119 - .5) * W * 1.05, ly = H - cy - 20;   // 圆周展开拉直
      ctx.globalAlpha = 1 - inv(M1, M1 + .1, t); ctx.beginPath(); ctx.moveTo(lerp(x0, lx, un), lerp(y0, ly, un)); ctx.lineTo(lerp(x0 + Math.cos(a) * amp, lx, un), lerp(y0 + Math.sin(a) * amp, ly - amp * 1.6, un)); ctx.stroke();
    }
    ctx.globalAlpha = fade;
    ctx.strokeStyle = `rgba(255,255,255,${.5 + beatPulse * .5})`; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(0, 0, R0, 0, TAU); ctx.stroke();
    // balls, beams, ripples
    VIZ_HITS.forEach((h, k) => { if (h > M1) return;
      const a = k * 2.39996 + .5, hue = (k * 47) % 360, x = Math.cos(a) * R0, y = Math.sin(a) * R0;
      const d = t - h;
      if (d < 0 && d > -BEAT / 2) { const u = 1 + d / (BEAT / 2); const r = R0 * u * u; ctx.fillStyle = `hsl(${hue},100%,70%)`; ctx.beginPath(); ctx.arc(Math.cos(a) * r, Math.sin(a) * r, 16, 0, TAU); ctx.fill(); }
      if (d >= 0 && d < .7) {
        const e = d / .7; ctx.strokeStyle = `hsla(${hue},100%,65%,${1 - e})`; ctx.lineWidth = 10 * (1 - e) + 2; ctx.beginPath(); ctx.arc(x, y, 20 + e * 260, 0, TAU); ctx.stroke();
        ctx.strokeStyle = `hsla(${hue},100%,80%,${(1 - e) * .8})`; ctx.lineWidth = 8 * (1 - e); ctx.beginPath(); ctx.moveTo(x * -1, y * -1); ctx.lineTo(x * 3, y * 3); ctx.stroke();
      }
    });
    ctx.globalAlpha = fade; const cg = ctx.createRadialGradient(0, 0, 0, 0, 0, 200); cg.addColorStop(0, `rgba(255,120,200,${.35 + env * .2})`); cg.addColorStop(1, 'rgba(255,120,200,0)'); ctx.fillStyle = cg; ctx.beginPath(); ctx.arc(0, 0, 200, 0, TAU); ctx.fill();
    ctx.restore();
  }
});
const M1 = 3, M2 = 5.25, M3 = 7.5;
const vEnv = t => { let e = 0; for (const h of VIZ_HITS) { const d = t - h; if (d >= 0 && d < 1.2) e += Math.exp(-d / .18); } return e; };
const vBeat = (t, w = .1) => Math.exp(-(((t % BEAT) + BEAT) % BEAT) / w);

// ② 频谱山脊：每一条是过去某一刻的频谱，往前飞过镜头
function ridge(ctx, t) {
  const lt = t - M1, hz = H * (LAND ? .36 : .34), n = 46, sp = .0625, a0 = eOutCubic(inv(-.25, .35, lt)), fold = eInCubic(inv(M2 - .22, M2 + .1, t));
  ctx.save(); ctx.globalAlpha = 1 - inv(M2 - .16, M2 + .03, t); ctx.translate(W / 2, H / 2); ctx.rotate(fold * .9 + Math.sin(lt * 1.2) * .04); ctx.scale(1 - fold * .5, 1 + fold * .3); ctx.translate(-W / 2, -H / 2);
  // 太阳：跟着低音胀缩，切成横条
  const sr = SHORT * (.2 + .025 * vBeat(t)), sy = hz - SHORT * .06, g = ctx.createLinearGradient(0, sy - sr, 0, sy + sr); g.addColorStop(0, '#FFD86B'); g.addColorStop(.6, '#FF4FA0'); g.addColorStop(1, '#7A2BFF'); ctx.save(); ctx.globalAlpha *= a0; ctx.shadowColor = '#FF4FA0'; ctx.shadowBlur = 90; ctx.beginPath(); ctx.arc(W / 2, sy, sr, 0, TAU); ctx.fillStyle = g; ctx.fill(); ctx.restore();
  for (let k = 0; k < 70; k++) { const x = hash1(k * 3) * W, y = hash1(k * 5 + 2) * hz, b = hash1(Math.floor(t / BEAT * 2) * 7 + k); ctx.fillStyle = `rgba(190,200,255,${(.15 + .7 * b * b) * a0})`; ctx.fillRect(x, y, 3, 3); }
  const i0 = Math.floor(t / sp), frac = t / sp - i0;
  for (let q = n; q >= 0; q--) {
    const age = q - 1 + frac; if (age < 0) continue; const z = Math.pow(1 - age / n, 2.2), id = i0 - q + 1, tk = id * sp, e = Math.min(1.6, vEnv(tk) * .8), y0 = lerp(hz, H * 1.06, z), wd = lerp(W * .55, W * 1.9, z), am = lerp(20, SHORT * .46, z) * (.35 + e * .75) * a0, hue = (tk * 95 + 200) % 360;
    ctx.beginPath(); const m = 72; for (let j = 0; j <= m; j++) { const u = j / m * 2 - 1, side = clamp((Math.abs(u) - .1) / .28), f = Math.pow(vnoise(j * .42 + 7, id * .5), 2) * 1.35 + .16 * vnoise(j * 1.3, id); const x = W / 2 + u * wd / 2, y = y0 - f * am * side; j ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }
    ctx.lineTo(W / 2 + wd / 2, H + 60); ctx.lineTo(W / 2 - wd / 2, H + 60); ctx.closePath(); const near = clamp((1 - z) * 6); ctx.fillStyle = `rgba(6,4,14,${.93 * clamp(a0 * 2)})`; ctx.fill();
    ctx.strokeStyle = `hsla(${hue},95%,${46 + z * 26}%,${clamp(.25 + z * 1.2) * a0 * near})`; ctx.lineWidth = 1.5 + z * 6; ctx.stroke();
  }
  ctx.restore();
}

// ③ 万花筒：一个楔形里画图形，镜像 16 份
function kaleido(ctx, t) {
  const lt = t - M2, n = 8, R = Math.hypot(W, H) * .52, inn = eOutCubic(inv(-.15, .3, lt)), out = eInCubic(inv(M3 - .25, M3 + .1, t));
  ctx.save(); ctx.globalAlpha = inn * (1 - inv(M3 - .06, M3 + .05, t)); ctx.translate(W / 2, H / 2); ctx.rotate(lt * .35 + out * .8); const z = lerp(1.7, 1, inn) * (1 + .05 * vBeat(t)) * (1 + out * .8); ctx.scale(z, z); ctx.globalCompositeOperation = 'lighter';
  const wedge = () => {
    const w = Math.tan(Math.PI / n);
    for (let k = 0; k < 9; k++) { const p = ((k / 9 + lt * .16) % 1), r = p * R * 1.05, a = Math.sin(k * 2.4 + lt * 1.6) * .3 + .36, h = (k * 47 + lt * 80) % 360, e = 1 + .5 * vBeat(t + (k & 1) * BEAT / 2, .12), s = (24 + r * .17) * e, al = Math.sin(p * Math.PI); ctx.save(); ctx.translate(r, r * w * a); ctx.rotate(k + lt * (k & 1 ? 2 : -1.6)); ctx.beginPath(); const sd = [3, 4, 0][k % 3]; if (sd) { for (let q = 0; q < sd; q++) ctx.lineTo(Math.cos(q * TAU / sd) * s, Math.sin(q * TAU / sd) * s); ctx.closePath(); } else ctx.arc(0, 0, s * .8, 0, TAU); ctx.fillStyle = `hsla(${h},90%,52%,${.4 * al})`; ctx.fill(); ctx.strokeStyle = `hsla(${(h + 40) % 360},100%,74%,${.9 * al})`; ctx.lineWidth = 4; ctx.stroke(); ctx.restore(); }
    for (let k = 0; k < 4; k++) { ctx.beginPath(); for (let i = 0; i <= 40; i++) { const u = i / 40; ctx.lineTo(u * R, u * R * w * (.5 + .45 * Math.sin(u * (9 + k * 3) - lt * 5 + k * 1.7))); } ctx.strokeStyle = `hsla(${(200 + k * 45 + lt * 60) % 360},100%,68%,.55)`; ctx.lineWidth = 3; ctx.stroke(); }
  };
  for (let i = 0; i < n; i++) for (const m of [1, -1]) { ctx.save(); ctx.rotate(i / n * TAU); ctx.scale(1, m); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(R * 1.1, 0); ctx.lineTo(R * 1.1, R * 1.1 * Math.tan(Math.PI / n)); ctx.closePath(); ctx.clip(); wedge(); ctx.restore(); }
  // 每个半拍一圈波纹
  VIZ_HITS.forEach((h, k) => { const d = t - h; if (d < 0 || d > .6 || h < M2 - .01) return; const e = d / .6; ctx.beginPath(); for (let q = 0; q <= n * 2; q++) { const r = 60 + e * R * .8, a = q / (n * 2) * TAU, rr0 = r * (q & 1 ? .86 : 1); ctx.lineTo(Math.cos(a) * rr0, Math.sin(a) * rr0); } ctx.closePath(); ctx.strokeStyle = `hsla(${(k * 47) % 360},100%,75%,${1 - e})`; ctx.lineWidth = 14 * (1 - e) + 1; ctx.stroke(); });
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, 190); g.addColorStop(0, `rgba(255,255,255,${.55 + .45 * vBeat(t)})`); g.addColorStop(.3, 'rgba(255,150,220,.45)'); g.addColorStop(1, 'rgba(255,120,200,0)'); ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, 190, 0, TAU); ctx.fill();
  ctx.restore();
}

// ④ 等距方柱：高度是从中心荡开的波
function columns(ctx, t) {
  const lt = t - M3, n = 15, s = LAND ? 62 : 46, end = eInCubic(inv(9.375, 9.68, t)), inn = inv(-.12, .5, lt), cx = W / 2, cy = LAND ? 640 : 1060, cc = (n - 1) / 2;
  const bg = ctx.createRadialGradient(cx, cy, 50, cx, cy, LONG * .7); bg.addColorStop(0, `rgba(70,20,120,${.8 * inn * (1 - end)})`); bg.addColorStop(1, 'rgba(5,4,10,0)'); ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(1 - end * .98, 1 - end * .98); ctx.rotate(end * 1.2);
  const ga = lt * .28 - .3, L = [];
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) { const gx = i - cc, gy = j - cc, d = Math.hypot(gx, gy); if (d > cc + .4) continue; L.push([gx, gy, d]); }
  const rot = (x, y) => [x * Math.cos(ga) - y * Math.sin(ga), x * Math.sin(ga) + y * Math.cos(ga)], P = (x, y, z) => { const [a, b] = rot(x, y); return [(a - b) * s * .86, (a + b) * s * (LAND ? .5 : .66) - z * (LAND ? 1 : 1.35)]; };
  L.sort((a, b) => { const p = rot(a[0], a[1]), q = rot(b[0], b[1]); return p[0] + p[1] - q[0] - q[1]; });
  for (const [gx, gy, d] of L) {
    let h = 0, hot = 0; for (let b = Math.floor(M3 / BEAT); b * BEAT <= t; b++) { const a = t - b * BEAT, w = Math.exp(-Math.pow((d - a * 11) / 1.25, 2)) * Math.exp(-a * .7); h += w * 190; hot += w; }
    h += 26 + 80 * vnoise(gx * .6 + 40, gy * .6 + t * 1.6) + 150 * Math.exp(-d * d / 3) * vBeat(t); const u = eOutBack(inv(d * .03, d * .03 + .28, lt + .1), 1.6); if (u <= 0) continue; h *= u; const k = .45, hue = (205 + d * 17 + t * 34) % 360, br = Math.min(1, hot);
    const A = [P(gx - k, gy - k, h), P(gx + k, gy - k, h), P(gx + k, gy + k, h), P(gx - k, gy + k, h)], B = [P(gx - k, gy - k, 0), P(gx + k, gy - k, 0), P(gx + k, gy + k, 0), P(gx - k, gy + k, 0)];
    for (let q = 0; q < 4; q++) { const r = (q + 1) % 4; if (A[r][0] >= A[q][0]) continue; ctx.beginPath(); [A[q], A[r], B[r], B[q]].forEach(p => ctx.lineTo(...p)); ctx.closePath(); const g = ctx.createLinearGradient(0, A[q][1], 0, B[q][1]); g.addColorStop(0, `hsl(${hue},85%,${(q & 1 ? 40 : 28) + br * 22}%)`); g.addColorStop(1, `hsl(${(hue + 40) % 360},80%,10%)`); ctx.fillStyle = g; ctx.fill(); }
    ctx.beginPath(); A.forEach(p => ctx.lineTo(...p)); ctx.closePath(); ctx.fillStyle = `hsl(${hue},95%,${56 + br * 34}%)`; ctx.fill(); if (br > .3) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.shadowColor = `hsl(${hue},100%,60%)`; ctx.shadowBlur = 26; ctx.strokeStyle = `hsla(${hue},100%,80%,${br * .8})`; ctx.lineWidth = 3; ctx.stroke(); ctx.restore(); }
  }
  // 半拍从中心弹出的彩球
  ctx.globalCompositeOperation = 'lighter'; VIZ_HITS.forEach((h, k) => { if (h < M3) return; const d = (t - h) / .9; if (d < 0 || d > 1) return; for (let q = 0; q < 5; q++) { const a = k * 2.4 + q * TAU / 5, r = d * SHORT * .62, x = Math.cos(a) * r, y = Math.sin(a) * r * .55 - 150 - Math.sin(d * Math.PI) * SHORT * .34; ctx.beginPath(); ctx.arc(x, y, 13 * (1 - d) + 3, 0, TAU); ctx.fillStyle = `hsla(${(k * 47 + q * 20) % 360},100%,70%,${1 - d})`; ctx.fill(); } });
  ctx.restore();
  if (end > .6) { const e = inv(9.56, 9.72, t), r = Math.sin(e * Math.PI) * 40 + 6; ctx.save(); ctx.shadowColor = '#fff'; ctx.shadowBlur = 80; ctx.fillStyle = '#fff'; ctx.beginPath(); ctx.arc(cx, cy, r * (1 - inv(9.68, 9.74, t) * .9), 0, TAU); ctx.fill(); ctx.restore(); }
}
