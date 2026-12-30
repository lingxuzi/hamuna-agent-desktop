"""C-049 80 年代赛璐璐：合成器贝斯按八分音符跑，底鼓加拍手，几个音叠成的长音铺底，外面一层录像带的嗡嗡声。
夜街超车有引擎掠过声；跳带是一截噪声；侧脸段抽掉鼓，只剩贝斯和路灯扫过的风；转速表一路升调；
隧道里鼓全开、尾管点火；冲出隧道后鼓停，长和弦铺开，三声钟。"""
from synth import saw, kick, clap, hat, pad, hum, whoosh, riser, impact, bell, pluck, filt, square, hz, tt
import numpy as np


def rev(d, f0, f1, cut=900):
    """引擎：锯齿波音高从 f0 滑到 f1，按转速加一点抖"""
    t = tt(d); f = f0 * (f1 / f0) ** (t / d); ph = np.cumsum(f) / 44100
    x = 2 * (ph % 1) - 1 + .5 * (2 * (ph * .5 % 1) - 1)
    return filt(x * (1 + .3 * np.sin(2 * np.pi * 24 * t)), "low", cut) * np.minimum(1, np.minimum(t / .05, (d - t) / .08))


def score(m):
    beat = 60 / 160
    m.put(hum(60, m.dur), 0, .05)
    for t, d, c in ((0, 3.2, (57, 60, 64, 67)), (3, 2.4, (53, 57, 60, 64)), (5.25, 2.4, (55, 59, 62, 67)), (7.5, 2.25, (57, 61, 64, 71))):
        m.put(pad([hz(n) for n in c], d, 1800 if t < 7 else 2800, a=.3), t, .2 if t < 7 else .32)
    root = [33, 33, 45, 33, 36, 36, 48, 36]
    for k in range(40):
        n = root[k % 8] - (4 if 16 <= k < 28 else 0) + (2 if k >= 28 else 0)
        m.put(saw(hz(n), beat / 2 - .02, 700 if not 16 <= k < 24 else 450), k * beat / 2, .28)
    for b in range(20):
        if 8 <= b < 14: continue
        m.put(kick(m), b * beat, .45)
        if b % 2: m.put(clap(m), b * beat, .28)
        if b >= 14:
            for q in (0, .5): m.put(hat(m), (b + q) * beat, .14)
    m.put(rev(1.1, 70, 120), 0, .3, -.4); m.put(whoosh(m, .7, 2500, 400), 1.35, .3, .3); m.put(rev(.6, 90, 210, 1400), 2.4, .34, .4)
    m.put(m.noise(.32) * .6, 2.86, .35)                                      # 跳带
    for t in (3.0, 3.72, 4.46):
        m.put(whoosh(m, .4, 3000, 700), t, .2, pan=.3)                       # 路灯扫过
    m.put(square(98, .5, .3), 3.9, .04); m.put(impact(m), 4.5, .4)
    m.put(rev(.75, 80, 330, 2200), 4.52, .4); m.put(whoosh(m, .4, 600, 6000), 5.05, .45)
    m.put(impact(m), 5.25, .5); m.put(rev(2.2, 110, 260, 1500), 5.25, .26)
    m.put(whoosh(m, .9, 5000, 600), 6, .45); m.put(impact(m), 6, .4)         # 点火
    m.put(riser(m, 1.1), 6.35, .35)
    for k, n in enumerate((69, 73, 76, 81, 85)):
        m.put(pluck(hz(n), .9, 4000), 7.55 + k * beat / 2, .24, pan=-.4 + k * .2)
    m.put(bell(hz(81), 1.6, ratio=2.0, index=1.1), 8.25, .3); m.put(bell(hz(76), 1.2, ratio=2.0, index=1), 9, .2)
    m.put(filt(m.noise(2.2), "low", 500) * np.sin(np.pi * tt(2.2) / 2.2) ** 2, 7.55, .3)   # 海浪
