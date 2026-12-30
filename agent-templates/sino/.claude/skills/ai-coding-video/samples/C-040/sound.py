"""C-040 月度铅笔点、拐点双响、结论划线。"""
from synth import tick, pluck, pad, hz, whoosh, bell


def score(m):
    m.put(pad([hz(57), hz(64), hz(71)], m.dur, 1270), 0, .18)
    for i, start in enumerate([.43+.2986*k for k in range(8)]+[3.5, 4.3, 4.67, 5.04]):
        m.put(tick(m, 2400), start, .13)
        m.put(pluck(hz([57,60,59,62,60,64,62,65,69,72,74,76][i]), .56), start, .23, -.6+.108*i)
    for t in [2.49, 3.48, 5.16, 6.12]:
        m.put(whoosh(m, .35, 1200, 3600), t, .22)
    m.put(bell(hz(81), 1.3), 5.75, .16)
