// C-125 机密档案袋：分层绘制木纹、牛皮纸和港区图，打字、涂抹、圈注与落章共享原声音时间线；横版左右排，竖版上下排。
scene({
  id: 'C-125', name: '机密档案袋', dur: 5, still: 4.55,
  fonts: ["700 48px 'Noto Serif SC'", "700 28px 'JetBrains Mono'", "900 90px 'Noto Sans SC'"],
  text: '绝密备忘行动代号夜莺地点东港码头号仓库时间凌晨点接头人穿灰大衣读后销毁机密档案编号港区示意图：。0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ',
  init() {
    const fw = LAND ? 1480 : 936, fh = LAND ? 852 : 1550;
    const wood = mk(W / 2, H / 2), g = wood.getContext('2d');
    const img = g.createImageData(wood.width, wood.height), rng = mulberry32(125);
    for (let y = 0; y < wood.height; y++) for (let x = 0; x < wood.width; x++) {
      const n = fbm(x * .005, y * .044, 4);
      const grain = Math.sin(y * .45 + n * 22 + 4 * Math.sin(x * .008));
      const v = .37 + .74 * n + .06 * grain + .11 * rng();
      img.data.set([91 * v, 51 * v, 30 * v, 255], 4 * (y * wood.width + x));
    }
    g.putImageData(img, 0, 0);
    const file = makePaper('#C59A60', {w: fw, h: fh, seed: 78, blot: 26, grain: 34});
    const paper = makePaper('#F4EAD1', {w: 830, h: 916, seed: 125, grain: 15});
    const stamp = mk(450, 224), ink = stamp.getContext('2d');
    ink.strokeStyle = ink.fillStyle = '#B51516';
    for (const [inset, width] of [[12, 11], [26, 3]]) {
      ink.lineWidth = width;
      rr(ink, inset, inset, 450 - 2 * inset, 224 - 2 * inset, 9); ink.stroke();
    }
    ink.textAlign = 'center';
    ink.font = "900 116px 'Noto Sans SC'"; ink.fillText('机 密', 225, 137);
    ink.font = "700 25px 'JetBrains Mono'"; ink.fillText('C L A S S I F I E D', 225, 179);
    // 印泥的缺口随印版一起变换，不能每帧重新闪动。
    ink.globalCompositeOperation = 'destination-out';
    for (let i = 0; i < 5200; i++) {
      ink.globalAlpha = .3 + .7 * rng();
      ink.fillRect(rng() * 450, rng() * 224, 1 + rng() ** 4 * 6, .7 + rng() * 2);
    }
    const map = makePaper('#E6DDC3', {w: 516, h: 400, seed: 51, grain: 22});
    const m = map.getContext('2d');
    m.save(); m.beginPath(); m.rect(16, 16, 484, 322); m.clip();
    m.translate(218, 170); m.rotate(-.32);
    for (let j = -5; j < 6; j++) for (let i = -5; i < 7; i++) {
      const x = i * 75, y = j * 55;
      m.fillStyle = '#92866A50'; m.fillRect(x, y, 65, 45);
      for (let h = 0; h < 5; h++) {
        m.fillStyle = rng() > .48 ? '#81795F80' : '#B1A181';
        m.fillRect(x + 3 + h * 12, y + 4, 9, 12 + rng() * 24);
      }
    }
    const sea = new Path2D('M-400 74 L-80 74 L-80 128 L-45 128 L-45 74 L-12 74 L-12 95 L38 95 L38 50 L115 50 L115 114 L141 114 L141 50 L168 50 L168 130 L190 130 L190 50 L400 50 L400 400 L-400 400 Z');
    m.fillStyle = '#83A5AA'; m.fill(sea); m.strokeStyle = '#3C5C62'; m.lineWidth = 3; m.stroke(sea);
    m.clip(sea); m.strokeStyle = '#F4F0D86B'; m.lineWidth = 1;
    for (let y = 52; y < 314; y += 7) {
      m.beginPath(); m.moveTo(-400, y); m.lineTo(400, y); m.stroke();
    }
    m.restore();
    m.strokeStyle = '#313C3744'; m.lineWidth = 1;
    for (let x = 18; x < 500; x += 48) { m.beginPath(); m.moveTo(x, 16); m.lineTo(x, 338); m.stroke(); }
    for (let y = 18; y < 338; y += 46) { m.beginPath(); m.moveTo(16, y); m.lineTo(500, y); m.stroke(); }
    m.strokeStyle = '#605745'; m.strokeRect(16, 16, 484, 322);
    m.fillStyle = '#36312C'; m.font = "700 25px 'Noto Serif SC'"; m.fillText('港 区 示 意 图', 22, 378);
    m.font = "700 22px 'JetBrains Mono'"; m.fillText('PIER   /   07', 323, 378);
    m.fill(new Path2D('M461 35 L446 87 L461 76 L476 87 Z'));
    return { wood, file, paper, map, stamp, fw, fh };
  },
  draw(ctx, t, s) {
    const {fw, fh} = s, BLACK = '#28221D', RED = '#B42720';
    const text = (str, x, y, font, color = BLACK, align = 'left') => {
      ctx.font = font; ctx.fillStyle = color; ctx.textAlign = align; ctx.fillText(str, x, y);
    };
    const mono = px => "700 " + px + "px 'JetBrains Mono'";
    const serif = px => "700 " + px + "px 'Noto Serif SC'";
    const layer = (img, x, y, w, h, depth) => {
      ctx.save(); ctx.shadowBlur = depth; ctx.shadowColor = '#1C0D05A6';
      ctx.shadowOffsetX = depth * .26; ctx.shadowOffsetY = depth * .58;
      ctx.drawImage(img, x, y, w, h); ctx.restore();
    };
    ctx.drawImage(s.wood, 0, 0, W, H);
    const zoom = SHORT / 1080 * (1 + .045 * smooth(0, 4, t));
    const impact = t >= 4 ? Math.exp(-24 * (t - 4)) * Math.sin((t - 4) * 112) : 0;
    ctx.save();
    ctx.translate(W / 2, H / 2 + (20 + 13 * impact) * zoom);
    ctx.rotate(lerp(-.027, -.009, smooth(0, 4, t)));
    ctx.scale(zoom, zoom);
    ctx.translate(-fw / 2, -fh / 2);
    // 所有纸面元素都在文件夹左上角坐标系内。
    ctx.fillStyle = '#CCA46A'; rr(ctx, 38, -54, 350, 94, 14); ctx.fill();
    text('TOP SECRET   /   B', 64, -16, mono(25));
    layer(s.file, 0, 0, fw, fh, 34);
    ctx.strokeStyle = '#6F462B75'; ctx.lineWidth = 2; ctx.strokeRect(15, 15, fw - 30, fh - 30);
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = '#65411E40'; ctx.fillRect(23 + i * 5, 20, 2, fh - 40);
    }
    // 备忘纸及复写底页
    const pw = 830, ph = LAND ? 752 : 938;
    ctx.save(); ctx.translate(LAND ? 76 : 61, LAND ? 51 : 66); ctx.rotate(.008);
    ctx.save(); ctx.rotate(-.03); layer(s.paper, -18, 16, pw, ph, 12); ctx.restore();
    layer(s.paper, 0, 0, pw, ph, 14);
    ctx.fillStyle = '#B653444A'; ctx.fillRect(49, 0, 2, ph);
    text('0125-B', 104, 88, mono(23), '#645D51');
    text('绝 密 备 忘', pw / 2, 102, serif(61), BLACK, 'center');
    text('01 / 01', pw - 52, 88, mono(23), '#645D51', 'right');
    ctx.fillStyle = '#473D30'; ctx.fillRect(65, 133, 718, 4); ctx.fillRect(65, 142, 718, 1);
    const lines = ['行动代号：夜莺', '地点：东港码头 7 号仓库', '时间：凌晨 3 点', '接头人：穿灰大衣', '读后销毁。'];
    const fs = LAND ? 48 : 56, lh = LAND ? 107 : 139, y0 = LAND ? 233 : 256;
    const pos = []; let tc = .3;
    ctx.font = serif(fs); ctx.textAlign = 'left';
    lines.forEach((ln, i) => {
      const y = y0 + i * lh; let x = 94;
      ctx.fillStyle = '#6D665A49'; ctx.fillRect(68, y + 23, 710, 1.4);
      pos[i] = [];
      for (const [k, ch] of [...ln].entries()) {
        const w = ctx.measureText(ch).width;
        pos[i].push({x, y, w});
        if (t >= tc) {
          ctx.globalAlpha = .84 + .16 * hash2(k, i + 9);
          ctx.fillStyle = BLACK;
          ctx.fillText(ch, x, y + (hash2(i, k) - .5) * 3 - 8 * (1 - inv(tc, tc + .05, t)));
          ctx.globalAlpha = 1;
        }
        x += w; tc += ch === ' ' ? .02 : .05;
      }
      tc += .12;
    });
    const span = (row, a, b) => {
      const p = pos[row][a], q = pos[row][b];
      return [p.x, p.y, q.x + q.w - p.x];
    };
    ctx.save();
    for (const [row, a, b, start] of [[1, 3, 6, 2.6], [3, 4, 7, 2.8], [0, 5, 6, 3]]) {
      const [x, y, w] = span(row, a, b);
      const length = (w + 13) * eOutCubic(inv(start, start + .22, t));
      if (!length) continue;
      ctx.globalCompositeOperation = row ? 'source-over' : 'multiply';
      ctx.fillStyle = row ? '#161616' : '#FFDD37D9';
      for (let k = 0; k < 12; k++) {
        ctx.fillRect(x - 5 - hash2(k, 3) * 3, y - fs * .93 + k * fs * .096, length, fs * .13);
      }
    }
    ctx.restore();
    const [x, y, w] = span(2, 3, 8), cx = x + w / 2, cy = y - fs * .34;
    ctx.lineCap = ctx.lineJoin = 'round'; ctx.strokeStyle = RED; ctx.lineWidth = 5;
    const ring = circlePts(cx, cy, w * .6, 76, -2.6, -2.6 + TAU * 1.08, .045, 9)
      .map(([a, b]) => [a, cy + (b - cy) * .3 - (a - cx) * .05]);
    drawPartial(ctx, ring, eOutCubic(inv(3.25, 3.6, t)));
    const ax = cx + w * .63;
    drawPartial(ctx, [[ax+128,cy+59],[ax+72,cy+27],[ax,cy],[ax+41,cy-5],[ax,cy],[ax+21,cy+30]], inv(3.55,3.8,t));
    const last = pos[4][0].y;
    drawPartial(ctx, [[57,last-22],[68,last-6],[87,last-48]], inv(3.75,3.9,t));
    // 抛光钢丝
    ctx.save(); ctx.translate(26, -18); ctx.rotate(-.14);
    const clip = new Path2D('M0 73 V10 A17 17 0 0 1 34 10 V111 A12 12 0 0 1 10 111 V21');
    for (const [lw, color] of [[9, '#443D35'], [6, '#989793'], [2, '#FFFBED']]) {
      ctx.lineWidth = lw; ctx.strokeStyle = color; ctx.stroke(clip);
    }
    ctx.restore(); ctx.restore();
    // 港区卡片在打出地点时滑入，随后标记图钉。
    const arrive = eOutCubic(inv(.78, 1.4, t));
    const mx = LAND ? 944 : 49, my = LAND ? 61 : 1066;
    ctx.save(); ctx.translate(mx + (1 - arrive) * (LAND ? 1150 : -1100), my + 55 * (1 - arrive));
    ctx.rotate((LAND ? .048 : -.043) + (1 - arrive) * .13);
    layer(s.map, 0, 0, 516, 400, 16);
    ctx.strokeStyle = RED; ctx.lineWidth = 4;
    ctx.setLineDash([10, 8]);
    drawPartial(ctx, [[35,82],[102,61],[135,151],[201,131],[218,184],[305,156]], inv(1.42,2.18,t));
    ctx.setLineDash([]);
    if (t >= 2.12) {
      const lift = 1 - eOutBack(inv(2.12, 2.32, t));
      ctx.translate(305, 156);
      ctx.beginPath(); ctx.arc(0, 0, 31, 0, TAU); ctx.stroke();
      ctx.translate(0, -60 * lift);
      ctx.shadowColor = '#24100599'; ctx.shadowBlur = 9; ctx.shadowOffsetY = 8;
      const ruby = ctx.createRadialGradient(-6,-8,1,0,0,18);
      ruby.addColorStop(0, '#FFECE0'); ruby.addColorStop(.3, '#E74A2E'); ruby.addColorStop(1, '#811510');
      ctx.fillStyle = ruby; ctx.beginPath(); ctx.arc(0,0,17,0,TAU); ctx.fill();
    }
    ctx.restore();
    // 编号与橡皮章独立占位，避开正文和地图。
    const sx = LAND ? 1182 : 744, sy = LAND ? 620 : 1250;
    const sw = LAND ? 388 : 296;
    text('档 案 编 号', sx, sy + 145, serif(22), '#5A3925', 'center');
    text('NO. 0125-B', sx, sy + 182, mono(32), '#4C3426', 'center');
    if (t > 3.91) {
      const fall = inv(3.91,4,t), scale = 1 + .56 * (1 - fall) ** 2 + impact * .025;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(-.205); ctx.scale(scale,scale);
      ctx.globalCompositeOperation = 'multiply'; ctx.globalAlpha = .95 * fall ** 3;
      ctx.drawImage(s.stamp, -sw/2, -sw/4, sw, sw/2); ctx.restore();
    }
    ctx.restore();
    const lamp = ctx.createRadialGradient(W*.41,H*.39,SHORT*.24,W*.45,H*.44,LONG*.66);
    lamp.addColorStop(0,'rgba(255,211,139,.045)'); lamp.addColorStop(.61,'rgba(38,14,0,.14)');
    lamp.addColorStop(1,'rgba(10,4,0,.88)'); ctx.fillStyle = lamp; ctx.fillRect(0,0,W,H);
  }
});
