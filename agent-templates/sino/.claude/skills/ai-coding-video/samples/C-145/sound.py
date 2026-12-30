"""C-145 美国都市写实主义：晨街电车由近到远、两声车铃；室内只剩钟表滴答；拆信是纸张的沙沙声；傍晚窗灯一盏盏咔哒亮起，电车再次驶过"""
from synth import whoosh, hum, bell, hz, pad, tick, filt, pluck, thud


def rail(m, d):                                            # 电车滚过轨缝：低频隆隆声
    return filt(m.noise(d), "low", 260)


def score(m):
    m.put(hum(55, m.dur), 0, .05)
    m.put(rail(m, 2.6), 0, .3, pan=-.3)
    m.put(whoosh(m, 2.4, 380, 120), .1, .14, pan=-.5)
    for i in range(5):
        m.put(thud(m, .2), .25 + .46 * i, .16 - .025 * i, pan=-.1 - .15 * i)
    m.put(bell(hz(88), .9, 2.7, 1.2), .35, .1, pan=-.1); m.put(bell(hz(88), .9, 2.7, 1.2), .58, .08, pan=-.2)
    m.put(pad([hz(50), hz(57), hz(65)], 2.9, cutoff=700), 2.5, .12)      # 室内
    for i in range(5):
        m.put(tick(m, 1900), 2.75 + .5 * i, .13, pan=.35)
    m.put(pad([hz(46), hz(58), hz(62)], 2.6, cutoff=800), 5.1, .13)      # 拆信
    for i, t in enumerate((5.55, 5.85, 6.2, 6.5)):
        m.put(filt(m.noise(.32), "band", [2200, 6500]) * (1 - i * .12), t, .07, pan=-.3)
    m.put(pluck(hz(69), .9), 6.95, .13); m.put(pluck(hz(74), 1.1), 7.2, .11)
    m.put(pad([hz(43), hz(55), hz(59), hz(62)], 2.6, cutoff=900), 7.4, .15)
    for i, t in enumerate((7.75, 8.02, 8.25, 8.6, 8.9)):                 # 对楼亮灯
        m.put(tick(m, 1500 + 140 * i), t, .16, pan=-.5 + .25 * i); m.put(pluck(hz((67, 71, 74, 79, 83)[i]), .8), t, .09, pan=-.5 + .25 * i)
    m.put(rail(m, 2.3), 7.6, .16, pan=.2); m.put(bell(hz(88), .9, 2.7, 1.2), 9.0, .06, pan=-.2)
