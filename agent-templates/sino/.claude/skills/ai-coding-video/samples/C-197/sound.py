"""C-197 发牌、拖拽换位、播放和收叠分轨落点。"""
from synth import pad, pluck, tick, whoosh, bell, hz, kick, hat


def score(m):
    m.put(pad([hz(53), hz(60), hz(64)], m.dur, cutoff=1200), 0, .19)
    for t in [.66, 2.01, 3.39, 4.01, 6.2]:
        m.put(tick(m, 2180), t, .21)
    for j, t in enumerate([.66, .75, .84, 2.48, 2.93, 3.39, 5.62, 6.2]):
        m.put(whoosh(m, .29, 520, 2100), t, .12)
        m.put(pluck(hz([65,69,72,69,65,72,69,65][j]), .46), t, .21, pan=.38-j*.1)
    for i, n in enumerate([60, 64, 69, 72, 76, 72, 69, 64]):
        t = 4.01 + i*.2
        m.put(hat(m) if i%2 else kick(m), t, .23)
        m.put(pluck(hz(n), .38), t, .26)
    m.put(bell(hz(77), .7), 6.2, .12)
