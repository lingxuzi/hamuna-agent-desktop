#!/usr/bin/env python3
"""T-025 曲线变速卡点混剪：基于 NASA 国际空间站 720p 地球轨道实拍，NumPy 积分非线性速度曲线（0.35x 慢放 → 4.2x 极速冲刺 → 急停）并做多帧加权运动模糊与踩拍微缩放，Skia 实时叠加 Speed Ramp 速度曲线 HUD。"""
import math
import sys
from pathlib import Path
import numpy as np
import skia

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "lib"))
import skiakit as K  # noqa: E402

DUR, FPS, STILL = 8.5, 30, 4.6


def speed_at(t: float) -> float:
    """Smooth speed-ramp curve with three dramatic beat-synced surges (0.35x -> 4.2x -> 0.35x)."""
    base = 0.35
    surge1 = 3.85 * math.exp(-((t - 2.0) / 0.24) ** 2)
    surge2 = 3.95 * math.exp(-((t - 4.6) / 0.24) ** 2)
    surge3 = 3.70 * math.exp(-((t - 7.0) / 0.23) ** 2)
    return base + surge1 + surge2 + surge3


def timeline(count, n_src, fps):
    # 采样位置用源帧作单位。保留两端余量，整条曲线不再被归一化缩放。
    steps = np.array([speed_at(i / fps) * 30 / fps for i in range(count - 1)])
    positions = np.r_[0., np.cumsum(steps)]
    slack = n_src - 1 - positions[-1]
    if slack < 0:
        raise ValueError("素材不足以容纳当前倍速曲线")
    positions += slack / 2
    speeds = np.diff(positions) * fps / 30
    return positions, np.r_[speeds, speeds[-1]]


def make(ar):
    st = K.Stage(ar)
    W, H, portrait, canvas = st.W, st.H, st.portrait, st.canvas
    fps, n_frames = FPS, int(DUR * FPS)

    tf_zh = K.zh(__file__, 400)
    tf_mono = K.mono(400)

    tf_display = K.display()

    def paint(col, stroke=0):
        p = skia.Paint(Color=skia.Color(*col), AntiAlias=True)
        if stroke:
            p.setStyle(skia.Paint.kStroke_Style)
            p.setStrokeWidth(stroke)
        return p

    def label(value, x, y, font, size, color, bold=False, align=0):
        f = skia.Font(font, size)
        f.setEmbolden(bold)
        canvas.drawString(value, x - f.measureText(value) * align, y, f, paint(color))

    def line(x1, y1, x2, y2, color, width=1):
        canvas.drawLine(x1, y1, x2, y2, paint(color, width))

    def shade(x1, y1, x2, y2, color1, color2):
        p = skia.Paint()
        p.setShader(skia.GradientShader.MakeLinear(
            [(x1, y1), (x2, y2)], [skia.Color(*color1), skia.Color(*color2)]))
        canvas.drawRect(skia.Rect.MakeWH(W, H), p)

    cream, hot, ice = (255, 250, 241), (255, 115, 34), (147, 233, 255)
    src_frames = K.decode(HERE / "assets/orbit.mp4", "fps=30," + K.cover(st.PW, st.PH), st.PW, st.PH)
    n_src = len(src_frames)

    src_positions, speeds = timeline(n_frames, n_src, fps)

    def draw(fi):
        t = fi / fps
        spd = speeds[fi]
        pos = src_positions[fi]
        # 在分数帧位置两侧对称曝光，模糊的时间中心与 HUD 对应同一时刻。
        radius = min(4, int(spd)) if spd > 1.2 else 0
        acc = np.zeros((st.PH, st.PW, 4), dtype=np.float32)
        wsum = 0.0
        for offset in range(-radius, radius + 1):
            sample = np.clip(pos + offset, 0, n_src - 1)
            j = int(sample)
            frac = sample - j
            weight = 1.0 / (1.0 + abs(offset) * 0.6)
            acc += src_frames[j] * np.float32((1 - frac) * weight)
            if frac:
                acc += src_frames[j + 1] * np.float32(frac * weight)
            wsum += weight
        blended = np.clip(np.rint(acc / wsum), 0, 255).astype(np.uint8)

        # 以实际速率驱动镜头。近地弧线向画面中段倾斜，变速峰值向前推进。
        power = max(0, (spd-.35)/3.95)
        beat = 0 if t<3.3 else 1 if t<5.8 else 2
        tilt = 1 if beat!=1 else -1
        kick = math.exp(-((t-(2,4.6,7)[beat])/.39)**2)
        zoom = 1.025 + power*.18 + kick*.115
        canvas.clear(skia.ColorBLACK)
        canvas.save()
        canvas.translate(W*.5, H*.5 + kick*H*.045)
        canvas.rotate(tilt*kick*4.8)
        canvas.scale(zoom, zoom)
        canvas.translate(-W*.5, -H*.5)
        st.image(blended)
        canvas.restore()
        shade(0, H*.16, 0, H*.51, (8, 13, 25, 237), (8, 11, 25, 0))
        shade(0, H*.51, 0, H*.94, (3, 11, 22, 0), (3, 10, 21, 255))
        # 边缘速度线按采样位置运动。让地表中心保持清晰。
        for i in range(142):
            a = 2*math.pi*(i*.61803398 % 1)
            r = (i*.5789 + pos*.013)%1
            u, v = math.cos(a)*W*.5, math.sin(a)*H*.55
            x, y = W*.5+u*(.62+.63*r), H*.5+v*(.62+.63*r)
            scale = .0016 + power*(.034+.21*((i*3)%11)/11)
            color = hot if i%9==0 else cream
            line(x, y, x+u*scale, y+v*scale, (*color, int(79*power)+12), 1+i%4*.38)
        # 大字与取样步长一致。三次峰值采用不同的斜切方向。
        left, base = (42, 282) if portrait else (53, 198)
        label("NASA   /   ISS", left, 54, tf_mono, 22, cream, True)
        label("轨道变速", W-left, 54, tf_zh, 26, cream, True, 1)
        color = tuple(int(a+(b-a)*min(1,power*2)) for a,b in zip(cream,hot))
        canvas.save()
        canvas.translate(left-1, base+power*11)
        canvas.skew(-.075-.156*power, 0)
        fs = (248 if portrait else 166) + 22*power
        num = f"{spd:.2f}"
        f = skia.Font(tf_display, fs)
        f.setEmbolden(True)
        if power>.1:
            for j in range(1,5):
                label(num, -j*9*power, 0, tf_display, fs, (*hot,int(23*power)), True)
        label(num, 0, 0, tf_display, fs, color, True)
        label("×", f.measureText(num)+4, -fs*.055, tf_zh, fs*.54, hot, True)
        canvas.restore()
        # 动态读数条逐格对应 0 到 4.3 倍范围。
        gx, gy, gw = (left, 376, W-left*2) if portrait else (W-425, 129, 368)
        for j in range(43):
            x = gx+j*gw/43
            h = (43 if j%5==0 else 26) + power*15
            line(x, gy, x+9, gy-h, hot if j<round(spd*10) else (*ice, 112), 7 if portrait else 4)
        if portrait:
            shade(0, 357, 0, 467, (4, 11, 25, 42), (4, 11, 25, 0))
        label(f"0{beat+1} / 03", gx, gy+48, tf_mono, 24, cream, True)
        label("快放" if spd>=1 else "慢放", gx+gw, gy+48, tf_zh, 28, cream, True, 1)
        # 横向底片按输出时间均匀分格，从原片对应的不同位置取图。
        strip_y = H-(155 if portrait else 109)
        tile_count = 6 if portrait else 12
        tw = (W-left*2)/tile_count
        th = 77 if portrait else 61
        canvas.drawRect(skia.Rect.MakeXYWH(0, strip_y-12, W, H-strip_y+12), paint((3, 9, 19, 215)))
        for j in range(tile_count):
            fno = round((j+.5)*(n_frames-1)/tile_count)
            snap = skia.Image.fromarray(src_frames[round(src_positions[fno])],
                                         colorType=skia.kRGBA_8888_ColorType)
            a = min(W/(tw-4), H/th)
            src = skia.Rect.MakeXYWH(*(K.SCALE * v for v in (.5*(W-a*(tw-4)), .52*(H-a*th), a*(tw-4), a*th)))
            dst = skia.Rect.MakeXYWH(left+j*tw+2, strip_y, tw-4, th)
            canvas.drawImageRect(snap, src, dst, skia.SamplingOptions(skia.FilterMode.kLinear))
            if not j <= tile_count*fi/n_frames < j+1:
                canvas.drawRect(dst, paint((5, 11, 23, 116)))
        # 速率曲线、播放指针与底片共用同一条时间轴。
        span = (W-left*2)/(n_frames-1)
        cb = strip_y-31
        factor = (126 if portrait else 90)/4.3
        for j in range(1, n_frames):
            xx = left+span*j
            line(xx-span, cb-speeds[j-1]*factor, xx, cb-speeds[j]*factor,
                 hot if j<=fi else (*cream, 201), 4 if portrait else 3.5)
        for n, fno in enumerate((60, 138, 210)):
            x = left+span*fno
            y = cb-speeds[fno]*factor
            label(f"{speeds[fno]:.2f}x", x, y-21, tf_mono, 22, hot if fi>=fno else cream, True, .5)
            canvas.drawCircle(x, y, 5.3, paint(cream))
        xx = left+span*fi
        yy = cb-spd*factor
        line(xx, yy, xx, strip_y+th+7, hot, 4)
        canvas.drawCircle(xx, yy, 11, paint(hot))
        canvas.drawCircle(xx, yy, 5, paint(cream))
        for j in range(51):
            xx = left+(W-2*left)*j/50
            line(xx, strip_y+th+11, xx, strip_y+th+(25 if j%5==0 else 17), (*ice, 142), 2)

        return st.rgba()

    return draw


if __name__ == "__main__":
    K.main(__file__)
