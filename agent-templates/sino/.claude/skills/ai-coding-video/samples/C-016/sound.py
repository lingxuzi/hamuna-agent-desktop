"""C-016 纸雕灯影：一片片纸插进灯箱，每片一记木头轻响、一声往上走的拨弦；镜头往里推时风声越来越近，每穿过一层纸就掠过一下；
进到夜里换成八音盒似的铃音和长音，窗子一扇扇亮起是细小的滴答，灯笼上升时旋律往高处走。"""
from synth import string, bell, whoosh, thud, tick, woodblock, pad, drone, impact, hz


def score(m):
    for i, n in enumerate([50, 54, 57, 59, 62, 64, 66, 69]):               # 八层纸
        t = .34 + i * .24
        m.put(whoosh(m, .22, 500, 1800), t - .2, .16, pan=(-1) ** i * .3)
        m.put(woodblock(480 + i * 45, .14), t, .4, pan=(-1) ** i * .25); m.put(thud(m, .25), t, .34)
        m.put(string(m, hz(n), 1.6, bright=.5), t, .36, pan=-.35 + i * .1)
    m.put(pad([hz(50), hz(57), hz(62), hz(66)], 2.6, 1300, a=.8), 1.9, .24)
    m.put(whoosh(m, 2.8, 160, 2400), 2.8, .34)                              # 往里推
    for t, p in [(4.1, .5), (4.35, -.5), (4.6, .4), (4.85, -.4), (5.15, .2)]:   # 掠过的纸层
        m.put(whoosh(m, .3, 700, 3600), t - .15, .2, pan=p)
    for k, n in enumerate([57, 62, 66, 69, 74, 78]):
        m.put(string(m, hz(n), 1.3, bright=.6), 3.0 + k * .375, .32, pan=-.3 + k * .12)
    m.put(impact(m), 5.4, .22)
    m.put(drone(hz(38), 4.3, wobble=.2), 5.4, .07); m.put(pad([hz(50), hz(57), hz(61), hz(66)], 4.2, 1000, a=.8), 5.4, .26)
    for k, n in enumerate([78, 81, 85, 86, 85, 81, 78, 83, 86, 90, 93]):   # 八音盒
        m.put(bell(hz(n), 1.6, ratio=3, index=1.1), 5.625 + k * .375 - (k > 6) * 0, .2, pan=(-1) ** k * .35)
    for k in range(18):                                                    # 点灯
        m.put(tick(m, 2200 + (k * 7 % 9) * 160), 5.6 + k * .13, .1, pan=-.6 + (k * 5 % 12) / 10)
    for k, n in enumerate([50, 57, 54, 57, 50, 45]):
        m.put(string(m, hz(n), 1.5, bright=.35), 5.625 + k * .5625, .3)
    m.put(whoosh(m, 1.5, 300, 1200), 7.6, .16); m.put(woodblock(420, .2), 9.1, .4); m.put(thud(m, .5), 9.1, .45); m.put(string(m, hz(38), 1.2, bright=.4), 9.1, .5)
