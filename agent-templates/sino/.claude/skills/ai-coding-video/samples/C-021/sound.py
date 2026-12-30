"""C-021 坐标线扫频，太阳翼铰链三次定位，相机复位，落章。"""
from synth import tick, thud, whoosh, drone, beep, hz, pluck


def score(m):
    m.put(drone(55, m.dur, .3), 0, .09)
    for i in range(36):
        m.put(tick(m, 2100+i%4*200), i*.17, .08, -.4+i*.022)
    for t in [.01, 1.21, 2.6, 3.23, 4.03, 5.26, 5.89]:
        m.put(whoosh(m, .59, 340, 3800), t, .15)
    for i, t in enumerate([.67, 1.49, 1.76, 2.05, 3.39, 3.75, 4.61, 5.65, 6.17]):
        m.put(pluck(hz(62+i%3*5), .43), t, .25)
        m.put(beep(hz(74+i%3*5)), t, .082)
    m.put(thud(m), 6.44, .42)
    m.put(beep(880, .15), 6.62, .15)
