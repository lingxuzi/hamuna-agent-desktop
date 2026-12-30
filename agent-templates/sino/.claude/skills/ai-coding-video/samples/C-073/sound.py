"""C-073 3D 战役 / 地图俯瞰：纪录片式的低沉长音和战鼓垫底，海浪是低通噪声缓缓起伏；开场俯冲一道长长的下行风声；贴水面时船桨一下一下入水；5.35 秒和 6.1 秒两轮齐射，嗖嗖声从身后越过头顶，接着起火的低响；7.5 秒潮水反转，一声钟和一口沉重的闷响。"""
import numpy as np
from synth import drone, pad, impact, thud, whoosh, riser, bell, filt, hz, tt


def score(m):
    m.put(drone(hz(36), m.dur, .3), 0, .26)
    for k, (t0, d, c) in enumerate([(0, 3.1, [48, 55, 60, 63]), (2.8, 2.6, [44, 51, 60, 63]), (5.1, 2.6, [43, 50, 59, 62]), (7.4, 2.6, [36, 48, 55, 63])]):
        m.put(pad([hz(x) for x in c], d, 950, .4, .7), t0, .15)
    sea = filt(m.noise(m.dur), "low", 520)
    sea *= .6 + .4 * np.sin(np.linspace(0, 9 * np.pi, len(sea)))
    m.put(sea, 0, .30)
    dive = filt(m.noise(2.6), "band", [250, 1500]) * np.sin(np.pi * np.minimum(tt(2.6) / 2.6, 1)) ** 2
    m.put(dive, .3, .30)
    for t0 in (0.0, 2.9, 5.2, 7.5):
        m.put(impact(m), t0, .5)
    for k in range(17):                                            # 战鼓，后半段加密
        m.put(thud(m, .5), .6 * k + .3, .30 if k % 2 else .20)
    for k in range(4):                                             # 桨声
        t0 = 3.05 + k * .58
        m.put(filt(m.noise(.35), "band", [500, 2600]) * np.exp(-tt(.35) / .09), t0, .30, -.3 + .2 * k)
    for a in (5.35, 6.1):
        for k in range(16):
            m.put(whoosh(m, .5, 1200, 5200), a + k * .035 + m.rng.random() * .05, .085, -.7 + 1.4 * m.rng.random())
    fire = filt(m.noise(3.0), "low", 700) * np.minimum(tt(3.0) / .8, 1) * (.7 + .3 * np.sin(tt(3.0) * 31))
    m.put(fire, 6.9, .22, .2)
    m.put(riser(m, .9), 6.6, .16)
    m.put(bell(hz(57), 2.6, 2.0, 1.4), 7.52, .22)
