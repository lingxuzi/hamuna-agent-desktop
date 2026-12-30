"""C-174 雨窗：持续的雨声（两层滤过的噪声，一层沙沙一层哗哗），玻璃上零星的水滴声，远处一辆车由左到右开过，底下很轻的城市低频；大水珠吞掉小水珠时一声“咕”，退回屋里后三声拨弦。"""
import numpy as np
from synth import filt, pad, pluck, drone, hz, tt


def drip(m):
    t = tt(.05)
    f = 2500 + 2500 * m.rng.random()
    return np.sin(2 * np.pi * f * t * (1 + 2 * t)) * np.exp(-t / .008)


def score(m):
    d = m.dur + .5
    n = m.noise(d)
    m.put(filt(n, "band", [800, 6000]), 0, .25, -.2)                       # 沙沙
    m.put(filt(m.noise(d), "low", 900), 0, .35, .2)                         # 哗哗
    m.put(filt(drone(hz(31), d, .2), "low", 200), 0, .3)
    for _ in range(70):
        m.put(drip(m), m.rng.uniform(0, m.dur), .08 + .1 * m.rng.random(), m.rng.uniform(-.9, .9))
    car = filt(m.noise(3.6), "low", 500) * np.sin(np.pi * tt(3.6) / 3.6) ** 2
    for k in range(12):                                                    # 车声：声像从左到右
        a, b = int(len(car) * k / 12), int(len(car) * (k + 1) / 12)
        m.put(car[a:b], .2 + 3.6 * k / 12, .5, -.8 + 1.6 * k / 11)
    for at, f, v in [(3.3, 620, .12), (4.35, 420, .22), (4.7, 520, .16), (5.1, 380, .2), (5.6, 460, .14)]:   # 大水珠吞并时的“咕”
        t = tt(.16)
        m.put(np.sin(2 * np.pi * f * t * (1 + 1.6 * t)) * np.exp(-t / .035), at, v)
    for k, n in enumerate([[50, 57, 62, 65], [46, 53, 62, 65], [48, 55, 64, 67]]):                            # 很轻的一层和声，每个镜头换一个
        m.put(pad([hz(x) for x in n], [3.4, 3.4, 3.6][k], cutoff=900, a=.8, rel=1.0), [0, 3.0, 6.1][k], .16)
    m.put(filt(m.noise(3.4), "band", [180, 700]) * np.minimum(tt(3.4) / .8, 1), 6.1, .05)                       # 屋里的闷声
    m.put(pluck(hz(74), 1.6), 6.5, .10, .3); m.put(pluck(hz(69), 1.8), 7.3, .10, .1); m.put(pluck(hz(65), 2.0), 8.1, .11, -.1)
