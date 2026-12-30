"""C-134 炭笔、弦音与金色书脊。"""
from synth import pad, pluck, whoosh, bell, hz


def score(m):
    for i in range(6):
        m.put(whoosh(m, .24, 600, 2250), .04+i*.14, .05, pan=m.rng.uniform(-.45,.45))
    m.put(pad([hz(50), hz(57)], m.dur-.6, 920, a=1.1), .6, .18)
    m.put(pad([hz(62), hz(65), hz(69)], m.dur-2.1, 1300, a=1.2), 2.1, .15)
    for t, n in [(1.42, 62), (2.28, 65), (3.12, 69), (4.28, 74), (4.81, 72), (5.34, 69), (6.1, 62)]:
        m.put(pluck(hz(n), 1.14, 1200), t, .09)
    m.put(bell(hz(50), 2.1, ratio=2.0, index=.8), 5.89, .14)
