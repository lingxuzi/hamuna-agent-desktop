"""C-074 风格化 3D 打斗：太鼓加锯齿低音推着走，追逐时脚步踩沙；格挡是干脆的木头声，重击是低频重锤加噪声爆裂，定格的几帧里音乐被抽空；切到神殿时一声低钟；蓄力是两条上扬的嗡鸣，对拼之后只剩长长的余震、碎石和钟声。击中时刻由 scene.js 的 HIT074 换算成片子时间。"""
import numpy as np
from synth import kick, clap, hat, saw, impact, whoosh, riser, bell, drone, thud, woodblock, filt, tt, hz, SR

HIT = [(1.95, 0, 0), (2.15, 0, 0), (2.42, .1, 1), (2.78, .16, 1), (3.42, .2, 1), (5.0, 0, 0), (5.16, 0, 0), (5.32, 0, 0), (5.64, 0, 0), (5.95, .16, 1), (6.22, .08, 1), (7.62, .34, 2)]


def film(a):
    return a + sum(d * .95 for h, d, _ in HIT if h < a - 1e-6)


def tom(m, f=90, d=.35):
    t = tt(d)
    return np.sin(2 * np.pi * np.cumsum(f * (1 + .8 * np.exp(-t * 28))) / SR) * np.exp(-t * 9) + .25 * filt(m.noise(d), "low", 1800) * np.exp(-t * 40)


def score(m):
    clash = film(7.62)
    beat = 60 / 160
    bass = [40, 40, 52, 40, 43, 40, 45, 47]
    gaps = [(film(h), film(h) + d + .04) for h, d, _ in HIT if d]
    i = 0
    while i * beat / 2 < clash - .3:                                       # 鼓和低音，定格时让位
        t = i * beat / 2
        if not any(a - .02 <= t < b for a, b in gaps):
            if i % 4 == 0:
                m.put(kick(m), t, .3)
            if i % 4 == 2:
                m.put(clap(m), t, .12)
            if i % 8 in (3, 6, 7):
                m.put(tom(m, 100 + 25 * (i % 3)), t, .2, -.3 + .3 * (i % 3))
            m.put(hat(m), t, .04, .3)
            m.put(saw(hz(bass[i % 8] - (0 if t < film(3.95) else 2)), beat * .42, 620), t, .15)
        i += 1
    for k in range(7):                                                     # 沙地脚步
        for off, p in ((0, .3), (.07, -.3)):
            m.put(filt(m.noise(.09), "band", [500, 2600]) * np.exp(-tt(.09) * 40), k * .156 + off, .2, p)
    for a in (1.3, 1.82, 2.05, 2.33, 2.7, 3.05, 3.34, 4.86, 5.1, 5.24, 5.4, 5.56, 5.8, 6.3, 7.1):   # 挥拳、起跳的风
        m.put(whoosh(m, .22, 500, 3800), film(a), .14, np.sin(a * 9) * .5)
    for h, d, lv in HIT:
        t = film(h)
        if lv == 0:
            m.put(woodblock(420, .08), t, .4)
            m.put(tom(m, 170, .16), t, .3)
        else:
            m.put(impact(m), t, .62 if lv == 1 else .95)
            m.put(tom(m, 62, .6), t, .5)
            m.put(filt(m.noise(.28), "high", 1400) * np.exp(-tt(.28) * 14), t, .3)
    m.put(thud(m, .5), film(3.6), .6)                                      # 砸进沙里
    m.put(filt(m.noise(.7), "low", 900) * np.exp(-tt(.7) * 5), film(3.6), .4)
    t0 = film(3.95)
    m.put(bell(hz(45), 2.6, 1.4, 3), t0, .2)
    m.put(drone(hz(33), clash - t0, .3), t0, .14)
    m.put(thud(m, .4), film(4.16), .45)
    m.put(riser(m, clash - film(6.5)), film(6.5), .22)                     # 蓄力
    d = film(7.12) - film(6.5)
    t = tt(d)
    m.put(np.sin(2 * np.pi * np.cumsum(180 * 3 ** (t / d)) / SR) * (.6 + .4 * np.sin(2 * np.pi * 26 * t)) * (t / d), film(6.5), .1)
    d = m.dur - clash - .3                                                 # 余震和碎石
    t = tt(d)
    m.put(filt(m.noise(d), "low", 260) * np.exp(-t * 2.4) * np.minimum(1, t / .05), clash + .3, .9)
    m.put(bell(hz(40), 1.3, 1.4, 3), clash + .02, .25)
    for k in range(22):
        m.put(woodblock(260 + (k * 137) % 500, .05), clash + .42 + k * .036 + (k % 3) * .01, .1 * (1 - k / 26), np.sin(k * 2.3) * .7)
