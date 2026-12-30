"""C-072 爆炸图 / 剖面：安静的影棚底噪和干净的长音；八层零件从上到下依次弹开，各一声轻「咔」和下行的拨音，标注引线出现时细小的滴答，镜头推近主板时一声吸气般的风，最后零件按原路合拢，合上的一刻一记沉稳闷响，灯环亮起时两声清亮的提示音。"""
from synth import pad, tick, pluck, thud, whoosh, hz


def score(m):
    m.put(pad([hz(57), hz(64), hz(69), hz(71)], 4.9, 1200, .6, 1.2), 0, .07)
    m.put(pad([hz(53), hz(60), hz(69), hz(72)], 4.9, 1200, 1.0, 1.0), 4.1, .07)
    notes = [81, 79, 76, 74, 71, 69, 67, 64]
    m.put(whoosh(m, 1.4, 300, 2200), 1.4, .05)
    for k, n in enumerate(notes):
        t = 1.5 + k * .13 + .12
        m.put(tick(m, 2600 - k * 130), t, .13)
        m.put(pluck(hz(n), .5, 2500), t, .1)
    for k in range(8):
        m.put(tick(m, 4200), 2.75 + k * .07, .05)
    m.put(whoosh(m, 1.0, 2400, 400), 4.6, .06)
    for k in range(5):
        m.put(tick(m, 3600 + k * 200), 5.3 + k * .09, .04)
    for k, n in enumerate(notes[::-1]):
        t = 6.35 + k * .1 + .75
        m.put(pluck(hz(n), .35, 2200), t, .08)
        m.put(tick(m, 1700), t, .08)
    m.put(whoosh(m, 1.2, 1800, 300), 6.4, .05)
    m.put(thud(m, .45), 7.98, .34)
    m.put(pluck(hz(81), .8, 3200), 8.12, .12)
    m.put(pluck(hz(88), .9, 3200), 8.27, .12)
