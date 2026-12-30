"""C-045 玻璃质感产品：影棚里的低频铺底，灯条贴着棱边扫过是一道轻扫频；三层依次浮开是三声玻璃钟，
5.15 秒「咔」地合拢——金属撞击加低频重击；灯环点亮一圈跟着一串细碎的上行音，余韵拉长到落版。"""
from synth import bell, impact, thud, whoosh, pad, drone, tick, hz


def score(m):
    m.put(drone(hz(34), m.dur + .4, wobble=.1), 0, .09)
    m.put(pad([hz(55), hz(62), hz(67)], 5.2, cutoff=1400, a=.8, rel=.8), 0, .1)
    m.put(whoosh(m, 1.9, 400, 5200), .3, .13, pan=-.3)                  # 灯条扫过
    m.put(bell(hz(79), 2.4, ratio=3.2, index=1.1), .15, .09, pan=-.2)
    m.put(whoosh(m, .7, 300, 2600), 2.45, .16)                          # 浮开
    for k, n in enumerate([67, 74, 79]):
        m.put(bell(hz(n), 2.2, ratio=3.2, index=1.4), 3.05 + k * .14, .17, pan=-.4 + k * .4)
    m.put(whoosh(m, .5, 500, 7000), 4.68, .2)
    m.put(tick(m, 6000), 5.1, .12)
    m.put(impact(m), 5.15, .6)                                          # 咔地合拢
    m.put(bell(hz(60), 3.0, ratio=2.0, index=2.2), 5.15, .3)
    m.put(thud(m, .6), 5.17, .4)
    for k in range(10):                                                 # 灯环一格格亮
        m.put(bell(hz([72, 74, 79, 81, 84][k % 5] + 12 * (k // 5)), .7, ratio=2.5, index=.7), 5.3 + k * .1, .045, pan=-.5 + k * .1)
    m.put(pad([hz(48), hz(60), hz(67), hz(72), hz(79)], m.dur - 5.3, cutoff=2600, a=.15, rel=1.6), 5.25, .15)
    m.put(bell(hz(84), 2.6, ratio=2.0, index=.8), 6.6, .1, pan=-.3)
