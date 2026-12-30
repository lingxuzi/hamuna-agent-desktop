"""C-208 五次光标点击，三段构建提示，发布和弦。"""
from synth import pad, tick, beep, pluck, bell, hz


def score(m):
    m.put(pad([hz(45), hz(52), hz(57)], m.dur, cutoff=1100), 0.0, .22)
    for i, t in enumerate([.74, 1.62, 2.36, 3.18, 5.97]):
        m.put(tick(m, 2600), t, .28)
        m.put(pluck(hz([60, 64, 67, 72, 76][i]), .39), t+.04, .20)
    for j in range(3):
        m.put(beep(860+120*j, .064), 3.89+j*.33, .12)
    m.put(bell(hz(72), 1.1), 4.71, .16)
    for idx, note in enumerate([72, 76, 79, 84]):
        m.put(bell(hz(note), 1.04), 6.12 + idx*.08, .18)
