"""C-116 夜间博物馆特展：空旷展厅的低频嗡声垫底；每个镜头开灯是一声“咔”加一口沉稳的钟，灯找到展品时气流声收住，宝石转出火彩时有几颗细铃；讲解字条逐字打出配很轻的嗒嗒。7.5 秒三盏灯一起亮，和弦铺开。"""
from synth import drone, hum, whoosh, bell, tick, thud, pad, hz

CUT = [0, 2.5, 5.0]
CAP = [12, 16, 16]                                          # 字条字数


def score(m):
    m.put(drone(hz(33), m.dur, .2), 0, .13)
    m.put(hum(50, m.dur), 0, .04)
    for i, t in enumerate(CUT):
        m.put(tick(m, 1800), t + .02, .16)
        m.put(thud(m, .5), t + .03, .14)
        m.put(whoosh(m, .7, 900, 350), t + .05, .07, pan=[-.3, .3, 0][i])
        m.put(bell(hz([57, 60, 64][i]), 2.6, 2.0, .9), t + .1, .15)
        m.put(pad([[hz(45), hz(52), hz(60)], [hz(48), hz(55), hz(64)], [hz(52), hz(59), hz(67)]][i], 2.6, 1000, .5, .6), t + .1, .09)
        for k in range(5):
            m.put(bell(hz([81, 84, 88, 91, 86][(k + i * 2) % 5]), 1.0, 3.1, .6), t + .7 + k * .33, .035, pan=-.6 + .3 * k)
        for k in range(CAP[i]):
            m.put(tick(m, 3200 + (k * 211) % 900), t + .55 + k * .9 / CAP[i], .035)
    for k in range(3):                                      # 三盏灯一起亮
        m.put(tick(m, 1500 + 200 * k), 7.5 + k * .05, .18, pan=(k - 1) * .5)
    m.put(thud(m, .7), 7.52, .3)
    m.put(pad([hz(45), hz(52), hz(57), hz(64), hz(69)], 2.3, 1500, .2, 1.0), 7.5, .16)
    m.put(bell(hz(69), 2.6, 2.0, 1.0), 7.55, .16)
    m.put(bell(hz(76), 2.4, 2.0, .8), 8.2, .10)
