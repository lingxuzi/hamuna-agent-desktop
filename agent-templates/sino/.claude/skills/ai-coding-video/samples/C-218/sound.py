"""C-218 幽灵堵车：低低的车流声一路往前，一脚刹车的短促闷响；堵车波长大时每有一辆车停住就敲一声、越来越密；圆环展开时一声扫频，最后收成一个安静的和弦"""
from synth import bell, drone, filt, hz, pad, pluck, thud, tick, whoosh, woodblock


def score(m):
    road = filt(m.noise(10.2), "band", [90, 420])                   # 车流底噪
    m.put(road, 0, .1, -.2)
    m.put(drone(hz(33), 10.2, .25), 0, .1)
    m.put(pad([hz(50), hz(57), hz(62), hz(66)], 3.4, 1300, .3, .8), 0, .17)
    m.put(pad([hz(46), hz(53), hz(58), hz(61)], 4.0, 1000, .6, .9), 3.0, .18)
    m.put(pad([hz(43), hz(50), hz(58), hz(62)], 2.5, 1300, .4, .8), 6.5, .19)
    m.put(pad([hz(50), hz(57), hz(62), hz(66)], 1.4, 1500, .2, .6), 8.8, .2)
    for i in range(10):                                             # 匀速车流：均匀的拨音
        m.put(pluck(hz([62, 69, 66, 69][i % 4]), .3, 2600), .1 + i * .15, .13, -.5 + .1 * i)
    m.put(thud(m, .5), 1.62, .5); m.put(tick(m, 1800), 1.62, .3)    # 那一脚刹车
    m.put(whoosh(m, .5, 1800, 380), 1.62, .16)
    m.put(whoosh(m, 1.5, 240, 1700), 2.1, .2)                       # 镜头拉起
    for i in range(22):                                             # 停下来的车越来越多，敲得越来越密
        t = 3.7 + 2.5 * (i / 22) ** .72
        m.put(woodblock(620 - 11 * i, .12), t, .11 + .008 * i, .5 - i * .045)
        if i % 4 == 0:
            m.put(pluck(hz(58 - i // 4), .5, 1500), t, .16, .4 - i * .04)
    m.put(whoosh(m, 1.6, 300, 2600), 6.1, .28); m.put(whoosh(m, .5, 2400, 500), 7.45, .14)   # 圆环展开
    m.put(thud(m, .5), 7.72, .32)
    for i, n in enumerate([74, 70, 67, 62, 58]):                    # 堵点往后退：一串往下、往左的音
        m.put(pluck(hz(n), .6, 2600), 7.85 + i * .17, .22, .5 - i * .25)
    for i, n in enumerate([62, 66, 69, 74]):
        m.put(pluck(hz(n), .8, 2800), 9.0 + i * .08, .18, -.3 + .2 * i)
    m.put(bell(hz(74), 1.3, 2.0, .8), 9.3, .13)
