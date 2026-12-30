"""G-050 纸飞机：CC0 钢琴曲《Letter》接一遍铺满全片，风声铺底，出手、掠过、道口铃、落窗台、风铃按画面时刻放"""
from pathlib import Path
import numpy as np
from synth import SR, load, fade, whoosh, bell, filt

HERE = Path(__file__).parent


def score(m):
    a = HERE / "assets"
    # 配乐：0–11.726 秒，再从 0.418 秒处接回（同一乐句重复的地方），交叉 0.06 秒
    A, B = 11.726, 0.418
    x1 = load(a / "music-letter.mp3", 0, A + 0.06)
    x2 = load(a / "music-letter.mp3", B, m.dur - A + 0.2)
    x1 = fade(x1, 0.4, 0.06)
    x2 = fade(x2, 0.06, 1.6)
    m.put(x1, 0, 0.55)
    m.put(x2, A, 0.55)
    # 傍晚的风：低通噪声，缓慢起伏
    n = m.noise(m.dur)
    w = filt(n, "band", [180, 900]) * (0.5 + 0.5 * np.sin(np.arange(len(n)) / SR * 0.9) ** 2)
    m.put(np.stack([w, np.roll(w, 900)], 1) * 0.05, 0)
    # 出手
    m.put(load(a / "sfx-swish.mp3"), 2.2, 0.55, 0.3)
    m.put(whoosh(m, 0.9, 400, 2200), 2.25, 0.12, 0.4)
    # 换镜时的风
    for t in (4.85, 7.55, 11.35, 15.15, 19.25):
        m.put(whoosh(m, 0.6, 300, 1600), t, 0.07, 0.0)
    # 纸飞机掠过镜头
    m.put(whoosh(m, 1.4, 250, 2600), 8.4, 0.14, -0.3)
    m.put(whoosh(m, 1.2, 300, 2400), 11.5, 0.13, -0.5)
    m.put(whoosh(m, 1.4, 300, 2000), 15.4, 0.10, -0.4)
    m.put(whoosh(m, 1.6, 250, 1800), 19.5, 0.12, -0.6)
    # 道口铃：跟信号灯一起，左右交替（每 0.42 秒一下）
    k = 0
    t = 11.5
    while t < 15.4:
        g = 0.05 * min(1.0, (t - 11.4) / 0.6) * min(1.0, (15.5 - t) / 0.8)
        m.put(fade(bell(1180, 0.35, ratio=2.0, index=1.2), 0, 0.1), t, g, -0.5 if k % 2 == 0 else -0.3)
        t += 0.42
        k += 1
    # 落到窗台：轻轻一声 + 风铃
    m.put(load(a / "sfx-drop.mp3"), 21.6, 0.35)
    for i, (f, dt) in enumerate([(2093, 0.15), (2637, 0.38), (3136, 0.6), (2349, 0.95), (2794, 1.35)]):
        m.put(bell(f, 2.2, ratio=3.01, index=1.0), 21.6 + dt, 0.035, 0.25)
