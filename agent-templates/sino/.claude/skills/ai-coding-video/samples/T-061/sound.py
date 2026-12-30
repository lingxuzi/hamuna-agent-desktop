"""T-061 好评故事：配乐是轻松的 lofi，切点都落在拍子上；倒水、开盖、扣盖、翻书、火车、杯子落进杯架各有对应的声音。"""
from pathlib import Path

import numpy as np
from synth import SR, fade, filt, load, thud, tick, tt, whoosh

A = Path(__file__).resolve().parent / "assets"
B = .4285


def tame(x, c):
    """总线限幅：把冒头的瞬态压到 c，提前 4 毫秒收、约 90 毫秒放，整体才够响"""
    from scipy.ndimage import gaussian_filter1d, minimum_filter1d
    g = np.minimum(1, c / np.maximum(np.abs(x).max(axis=1), 1e-9))
    g = np.minimum(minimum_filter1d(g, int(.008 * SR)), gaussian_filter1d(minimum_filter1d(g, int(.06 * SR)), .02 * SR))
    return x * g[:, None]


def score(m):
    m.put(fade(load(A / "bgm.mp3", .428, m.dur + .1), .04, .9), 0, .62)
    s = {k: load(A / f"{k}.mp3") for k in ("swish-a", "swish-b", "switch", "drop", "tick", "page", "bell")}

    # 倒水：带通噪声，水位升高时音调往上走，加一点咕嘟的起伏
    d = 1.7 * B; x = tt(d); n = m.noise(d)
    pour = filt(n, "band", [500, 1500]) * (1 - x / d) + filt(n, "band", [1100, 3600]) * (x / d)
    m.put(fade(pour * (.75 + .25 * np.sin(2 * np.pi * 13 * x + 2 * np.sin(9 * x))), .03, .12), 0, .5, .1)
    for i in range(9):                                       # 时间飞快走过
        m.put(s["tick"], (2.3 + i * .37) * B, .38, -.4)
    # 开盖、扣盖
    for k in (5.8, 11):
        m.put(s["switch"], k * B, .55, .2)
        st = m.noise(.7); m.put(fade(filt(st, "high", 4500), .06, .55), k * B + .08, .10, .2)   # 冒热气
    for k in (1.95, 14):
        m.put(s["drop"], k * B, .6, .2); m.put(tick(m, 1900), k * B, .35, .2); m.put(thud(m, .18), k * B, .3)
    # 转场
    for k, f in ((9, "swish-a"), (16, "swish-b"), (24, "swish-a"), (31, "swish-b")):
        m.put(s[f], k * B - .12, .5); m.put(whoosh(m, .5, 300, 1800), k * B - .26, .16)
    # 掉进包里、火车
    m.put(thud(m, .4), 17 * B, .75, .1)
    d = 6.9 * B; r = filt(m.noise(d), "low", 260); m.put(fade(r, .25, .4), 17 * B, .55)
    for i in range(7):
        for o in (0, .11):
            m.put(thud(m, .12), (17.5 + i) * B + o, .26, -.3)
    m.put(s["swish-b"], 19.6 * B, .35, -.1)
    m.put(s["page"], 20.1 * B, .75, -.1); m.put(s["page"], 21.6 * B, .5, -.1)
    # 落进杯架、开车
    m.put(thud(m, .3), 25 * B, .8, .2); m.put(s["drop"], 25 * B, .65, .2)
    d = 5.7 * B; r = filt(m.noise(d), "band", [70, 420]); m.put(fade(r, .3, .4), 25 * B, .34)
    for i in range(8):
        m.put(s["tick"], (26 + i * .6) * B, .3, -.5)         # 转向灯
    m.put(thud(m, .25), 32 * B, .4); m.put(s["bell"], 32 * B, .4)
    m.buf = tame(m.buf, .42)
