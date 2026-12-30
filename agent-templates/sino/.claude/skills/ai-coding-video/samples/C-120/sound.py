"""C-120 体育直播包装（10 秒）：飞进球场时人群低鸣和一阵风；助跑四步脚步声、人群越来越紧张；3.35 秒起脚一声闷响，
4.02 秒进网、全场爆发；转场斜条扫频加重击；回放时声音闷下去、只剩心跳和慢扫的风，球触网一声；7.6 秒庆祝，鼓点、拍手、铜管感和弦，数字滚动咔哒。"""
from synth import saw, impact, whoosh, pluck, tick, clap, kick, thud, riser, filt, hz, SR
import numpy as np

T0, T1, C = 3.35, 4.02, (2.3, 5.2, 7.6)


def score(m):
    n = m.noise(10.0)
    tl = np.arange(len(n)) / SR
    cut = np.interp(tl, [0, 2.3, 3.3, 4.02, 4.2, 5.1, 5.4, 7.4, 7.7, 10], [.16, .2, .34, .4, 1, .8, .10, .14, .8, .5])
    wob = 1 + .18 * np.sin(tl * 5.1) + .12 * np.sin(tl * 8.7 + 1)
    m.put(filt(n, "band", [350, 1100]) * cut * wob, 0, .55)
    m.put(filt(m.noise(10.0), "band", [1100, 3200]) * np.where((tl > C[1]) & (tl < C[2]), .02, cut ** 1.5) * wob, 0, .28)
    m.put(whoosh(m, 2.0, 200, 1400), .1, .22)
    for i in range(4):
        m.put(kick(m), i * .56, .3)
        m.put(saw(hz([38, 38, 41, 43][i]), .5, 800), i * .56, .16)
    for i in range(5):
        m.put(thud(m, .5), 2.42 + i * .2, .22)
    m.put(riser(m, 1.0), C[0], .12)
    m.put(thud(m, 1), T0, .9)
    m.put(tick(m, 900), T0, .35)
    m.put(whoosh(m, .6, 600, 3200), T0 + .05, .26)
    m.put(whoosh(m, .3, 3500, 900), T1, .35)
    m.put(impact(m), T1 + .1, .4)
    m.put(whoosh(m, .5, 500, 5000), 4.62, .4)
    m.put(impact(m), 4.95, .7)
    for k in (50, 57, 62):
        m.put(saw(hz(k), 1.0, 1800), 4.95, .13)
    for i in range(4):
        m.put(kick(m), C[1] + .3 + i * .55, .34)
        m.put(kick(m), C[1] + .46 + i * .55, .2)
    m.put(whoosh(m, 1.5, 180, 900), C[1] + .5, .3)
    m.put(whoosh(m, .4, 3000, 800), 6.75, .3)
    m.put(riser(m, .8), 6.8, .12)
    m.put(impact(m), C[2], .55)
    for b in range(8):
        q = C[2] + b * .28
        m.put(kick(m), q, .42)
        if b % 2:
            m.put(clap(m), q, .3, pan=-.2 + .05 * b)
    for i, ch in enumerate([(50, 57, 62, 66), (55, 59, 62, 67), (50, 57, 62, 69)]):
        for k in ch:
            m.put(saw(hz(k), .8 if i < 2 else 1.2, 2200), C[2] + i * .56, .085)
    m.put(whoosh(m, .4, 800, 4500), C[2] + .1, .2)
    for i in range(3):
        m.put(pluck(hz(74 + i * 4), .4, 3500), C[2] + 1.2 + i * .2, .16)
        for k in range(8):
            m.put(tick(m, 3200), C[2] + .55 + i * .2 + k * .07, .05)
