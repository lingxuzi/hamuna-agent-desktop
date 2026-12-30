"""C-022 彩色玻璃：教堂里的长音垫底，光带扫过时一阵细碎的玻璃铃音；碎片飞拢时叮叮当当，拼合时一记闷响，
玻璃一片片亮起来是往上走的铃音；镜头退开时管风琴似的和弦铺满，最后几步脚步声带着回响。"""
from synth import bell, pad, drone, whoosh, tick, thud, impact, woodblock, hz


def score(m):
    m.put(drone(hz(38), m.dur + .5, wobble=.15), 0, .06)
    m.put(pad([hz(50), hz(57), hz(62)], 3.4, 900, a=.8), 0, .22)
    S = [74, 78, 81, 86, 90, 93, 98, 102]
    for k in range(14):                                                    # 光带扫过
        m.put(bell(hz(S[(k * 5) % 8]), 1.4, ratio=3.5, index=1.0), .25 + k * .1875, .1, pan=-.6 + k * .09)
    m.put(whoosh(m, 1.0, 400, 3600), 2.65, .26)
    for k in range(20):                                                    # 碎片
        m.put(bell(hz(96 + (k * 7) % 13), .35, ratio=2.76, index=1.4), 2.7 + k * .038, .1, pan=(-1) ** k * .6)
        m.put(tick(m, 3000 + (k * 311) % 1800), 2.8 + k * .036, .14, pan=(-1) ** k * .4)
    m.put(thud(m, .6), 3.5, .6); m.put(impact(m), 3.5, .18)
    m.put(pad([hz(45), hz(57), hz(61), hz(64)], 3.4, 1200, a=1.0), 3.4, .28)
    for k in range(16):                                                    # 一片片亮
        m.put(bell(hz([69, 73, 76, 81, 85, 88, 93, 97][k % 8] + (k // 8) * 5), 1.3, ratio=3, index=.9), 3.75 + k * .11, .13, pan=-.5 + (k * 3 % 8) / 8)
    m.put(whoosh(m, 1.4, 200, 1800), 4.9, .14, pan=.3)
    m.put(whoosh(m, 1.2, 1600, 240), 6.35, .28)
    for ns, t, g in [([38, 50, 57, 62, 66, 74], 6.5, .4), ([43, 55, 59, 62, 67, 79], 8.25, .34)]:   # 管风琴
        m.put(pad([hz(n) for n in ns], 2.6, 2000, a=.35), t, g)
    for k, n in enumerate([74, 81, 86, 90, 93, 98]):
        m.put(bell(hz(n), 2.0, ratio=2, index=1.2), 7.5 + k * .1875, .15, pan=(-1) ** k * .4)
    for k in range(5):                                                     # 脚步
        m.put(woodblock(300, .1), 7.6 + k * .45, .2, pan=-.4 + k * .06)
