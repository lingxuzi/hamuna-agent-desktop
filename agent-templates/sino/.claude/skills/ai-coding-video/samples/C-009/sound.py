"""C-009 白板讲解：马克笔在白板上划的“吱吱”声跟着每一笔走，
每画好一个方框响一个轻快的拨弦音，最后镜头拉远时一阵轻风。"""
from synth import pluck, whoosh, pad, filt, tt, hz
import numpy as np


def squeak(m, d):
    """马克笔：带通噪声，音高轻微抖动，振幅随笔压起伏"""
    t = tt(d)
    x = filt(m.noise(d), "band", [1800, 3600])
    return x * (.55 + .45 * np.sin(2 * np.pi * 9 * t + 3 * m.rng.random())) * np.minimum(1, t / .02) * np.minimum(1, (d - t) / .03)


def score(m):
    m.put(pad([hz(60), hz(64), hz(67)], m.dur + .5, 900, a=.6), 0, .12)
    for start in (0, .66, 1.36, 2.06, 2.76, 3.46):
        m.put(squeak(m, .52), start, .14, pan=m.rng.uniform(-.27, .27))
    for k, n in enumerate((72, 76, 79, 84)):
        m.put(pluck(hz(n), .57, 3500), 1.17 + .7 * k, .39, pan=-.3 + k * .2)
    m.put(whoosh(m, .56, 480, 1600), 3.45, .18)
    m.put(pluck(hz(88), .72), 4.0, .26)
