#!/usr/bin/env python3
"""G-027 穿物一镜到底微距穿越：青水生成咖啡液面与微观星云城市首尾帧并合成一镜到底穿越视频，NumPy + Skia 施加俯冲变速曲线、快门运动模糊与电影宽银幕黑边及景深字幕。"""
import math
import sys
from pathlib import Path
import numpy as np
import skia

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent / "lib"))
import skiakit as K  # noqa: E402

DUR, FPS, STILL = 8.5, 30, 6.4


def speed_curve(t: float) -> float:
    """Slow macro hover -> dramatic 3.0x dive through liquid surface -> slow awe-inspiring reveal."""
    return 0.55 + 2.55 * math.exp(-((t - 3.6) / 0.85) ** 2)


def make(ar):
    st = K.Stage(ar)
    W, H, portrait, canvas = st.W, st.H, st.portrait, st.canvas
    sc = 1.0                                  # 排版坐标短边就是 720；放大到 1080 由 Stage 的画布负责
    dur, fps, n_frames = DUR, FPS, int(DUR * FPS)

    tf_zh = K.zh(__file__)
    tf_mono = K.mono()
    f_title = skia.Font(tf_zh, (32 if not portrait else 34) * sc)
    f_mono = skia.Font(tf_mono, 14 * sc)

    vid = K.decode(HERE / "assets/fpv.mp4", K.cover(st.PW, st.PH), st.PW, st.PH)
    n_vid = len(vid)

    dt = 1.0 / fps
    speeds = [speed_curve(i * dt) for i in range(n_frames)]
    cum = np.cumsum([s * dt for s in speeds])
    src_pos = (cum / cum[-1]) * (n_vid - 2)

    bar_h = (52 if not portrait else 84) * sc

    def draw(fi):
        t = fi / fps
        spd = speeds[fi]
        pos = src_pos[fi]
        idx = int(pos)

        if spd > 1.4:
            acc = np.zeros((st.PH, st.PW, 4), dtype=np.float32)
            wsum = 0.0
            for d in (-2, -1, 0, 1, 2):
                j = max(0, min(n_vid - 1, idx + d))
                wt = 1.0 / (1.0 + abs(d) * 0.7)
                acc += vid[j].astype(np.float32) * wt
                wsum += wt
            frame = np.clip(acc / wsum, 0, 255).astype(np.uint8)
        else:
            frame = vid[max(0, min(n_vid - 1, idx))]

        surge = max(0.0, (spd - 0.6) / 2.5)
        zoom = 1.0 + surge * 0.09
        canvas.save()
        canvas.translate(W / 2.0, H / 2.0)
        canvas.scale(zoom, zoom)
        canvas.translate(-W / 2.0, -H / 2.0)
        st.image(frame)
        canvas.restore()

        # Cinematic letterbox bars
        canvas.drawRect(skia.Rect.MakeXYWH(0, 0, W, bar_h), skia.Paint(Color=skia.Color(6, 8, 12)))
        canvas.drawRect(skia.Rect.MakeXYWH(0, H - bar_h, W, bar_h), skia.Paint(Color=skia.Color(6, 8, 12)))

        pad = 32 * sc
        depth_mm = (t / dur) ** 2.1 * 120.0
        canvas.drawString("FPV MICRO-WORLD · SINGLE-TAKE DIVE", pad, bar_h * 0.64, f_mono, skia.Paint(Color=skia.Color(251, 191, 36)))
        d_txt = f"DEPTH: -{depth_mm:05.1f} mm  |  {spd:.2f}x"
        canvas.drawString(d_txt, W - pad - f_mono.measureText(d_txt), bar_h * 0.64, f_mono, skia.Paint(Color=skia.Color(203, 213, 225)))

        # Opening & finale titles
        if 0.4 <= t <= 2.5:
            a = int(255 * min(1.0, (t - 0.4) / 0.4, (2.5 - t) / 0.4))
            txt = "一杯拿铁之下"
            tw = f_title.measureText(txt)
            canvas.drawString(txt, (W - tw) / 2.0, H * 0.80, f_title, skia.Paint(Color=skia.Color(255, 251, 235, a)))
        elif t >= 5.2:
            a = int(255 * min(1.0, (t - 5.2) / 0.6))
            txt = "穿入微观星云之城"
            tw = f_title.measureText(txt)
            canvas.drawString(txt, (W - tw) / 2.0, H * 0.80, f_title, skia.Paint(Color=skia.Color(254, 240, 138, a)))

        return st.rgba()

    return draw


if __name__ == "__main__":
    K.main(__file__)
