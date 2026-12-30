"""《这间给谁住》的声音：对白和环境声用生成镜头的原声；前半段钢琴很轻，问出「这间给谁住」时停住，门开了再起来。"""
from pathlib import Path
import numpy as np
from synth import SR, fade, filt, load, tt, whoosh

A = Path(__file__).resolve().parent / "assets"
# (镜头, 成片时刻, 从镜头第几秒取, 取多长)
CUTS = [("a1", 0, 0, 5.5), ("a2", 5.5, .4, 4.5), ("a3", 10, .6, 4.3), ("a4", 14.3, 0, 4.1),
        ("a5", 18.4, 0, 3.9), ("a6", 24.5, 0, 3.1), ("a7", 27.6, 0, 7.8), ("a8", 35.4, 0, 6.0)]


def limit(x, thr):
    """对白的峰值限幅：短包络超过 thr 的地方平滑压下去，不改音色"""
    from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d
    env = maximum_filter1d(np.abs(x).max(1), int(.005 * SR))
    g = np.minimum(1, thr / np.maximum(env, 1e-9))
    g = uniform_filter1d(minimum_filter1d(g, int(.008 * SR)), int(.004 * SR))
    return x * g[:, None]


def score(m):
    # 安静房间的底噪，盖住镜头之间的接缝
    m.put(fade(filt(m.noise(42), "band", [80, 500], 2), .5, .8), 0, .012)
    for n, at, ss, d in CUTS:
        x = load(A / f"{n}.mp3", ss, d)
        m.put(fade(limit(x, .34), .06, .12), at, G.get(n, 1.0))

    # 钢琴：前半段轻，14.3 之前退掉；门开之后重新开始，对白时让开
    p1 = load(A / "music.mp3", 0, 14.4)
    t1 = np.arange(len(p1)) / SR
    m.put(p1 * np.interp(t1, [0, .8, 1.9, 2.2, 4.4, 5, 7.6, 8, 9.3, 9.8, 11.3, 11.7, 13.2, 14.3], [0, .2, .2, .1, .1, .19, .19, .1, .1, .19, .19, .1, .1, 0])[:, None], 0)
    p2 = load(A / "music.mp3", 0, 23.4)
    t2 = np.arange(len(p2)) / SR + 18.5
    m.put(p2 * np.interp(t2, [18.5, 19.2, 24.7, 25.2, 26.6, 27.4, 31.6, 32.1, 33.9, 34.8, 38, 40.6, 41.9], [0, .32, .32, .12, .12, .3, .3, .12, .12, .3, .4, .4, 0])[:, None], 18.5)

    # 推门：门把手「咔」，门轴带起一点风
    t = tt(.05)
    m.put(filt(m.noise(.05), "band", [1500, 5200], 2) * np.exp(-t * 130), 18.12, .22)
    m.put(filt(m.noise(.07), "band", [500, 1800], 2) * np.exp(-tt(.07) * 90), 18.2, .25)
    m.put(whoosh(m, 1.0, 160, 700), 18.25, .05)


G = {"a5": .22, "a8": .3}
