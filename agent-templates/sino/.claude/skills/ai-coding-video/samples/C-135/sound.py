"""C-135 烛芯点亮、纸页摩擦，铜壶闪过一声轻钟。"""
from synth import impact, whoosh, drone, pad, bell, hz


def score(m):
    m.put(whoosh(m, .29, 1300, 4900), .03, .13)
    m.put(impact(m), .23, .09)
    m.put(drone(hz(33), m.dur-.3, wobble=.3), .3, .11)
    m.put(pad([hz(45), hz(52), hz(57)], m.dur-.58, 760, a=1.34), .58, .15)
    for start, pan in [(3.14,-.25),(3.65,.12),(4.18,.28)]:
        m.put(whoosh(m, .39, 700, 2300), start, .08, pan=pan)
    m.put(bell(hz(64), 2.5, ratio=2.0, index=.6), 4.91, .1, pan=.42)
    m.put(bell(hz(45), 1.9, ratio=2.5, index=.8), 5.59, .1)
