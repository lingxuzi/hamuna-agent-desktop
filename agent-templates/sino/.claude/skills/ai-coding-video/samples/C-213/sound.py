"""C-213 核心合拢、帧率阶梯、最后的十倍重音。"""
from synth import pad, hz, kick, thud, riser, whoosh, tick, bell, pluck


def score(m):
    m.put(pad([hz(38), hz(50), hz(57), hz(64)], m.dur, 1350), 0, .18)
    m.put(riser(m, 1.2), 0, .12)
    for t in [1.13, 1.63, 2.14, 3.15, 4.2]:
        m.put(kick(m), t, .35)
    for i in range(10):
        m.put(tick(m, 1950+i*175), 2.24+.09*i, .18)
        m.put(pluck(hz(60+i), .27), 2.24+.09*i, .083)
    for t in [1.41, 3.7, 4.85]:
        m.put(whoosh(m, .56), t, .21)
    m.put(thud(m), 4.04, .46)
    m.put(bell(hz(81), 1.9), 4.3, .14)
