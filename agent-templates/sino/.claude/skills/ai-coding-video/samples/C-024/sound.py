"""C-024 装饰艺术：两扇门打开一阵低沉的风声和重响，行走低音配摇摆踩镲一路走到底；
指针每过一层嘀嗒一声、越来越高，到顶楼“叮”；城市段铜管味和弦，扇子撑开一串上行刮奏，收在钟声和弦上。"""
from synth import whoosh, impact, pluck, hat, bell, tick, clap, woodblock, pad, thud, hz


def score(m):
    m.put(whoosh(m, .8, 150, 900), .1, .35)                               # 开门
    m.put(impact(m), .9, .45)
    walk = [41, 45, 48, 50, 51, 50, 48, 45, 46, 50, 53, 55, 56, 55, 53, 50, 43, 46, 50, 52, 48, 52, 55, 52, 41, 41]
    for k, n in enumerate(walk):                                          # 行走低音
        m.put(pluck(hz(n), .34, bright=900), k * .375, .5)
    for b in range(26):
        m.put(hat(m), b * .375 + .25, .14, pan=.3)
        if b % 2 and b > 7: m.put(woodblock(700, .06), b * .375, .16, pan=-.3)
    for k, n in enumerate([65, 69, 72, 76]):
        m.put(bell(hz(n), 1.2, ratio=2.0, index=1.6), 2.0 + k * .02, .16)
    m.put(whoosh(m, .5, 900, 150), 2.5, .35); m.put(thud(m, .3), 2.97, .6)   # 电梯门合上
    for i in range(12):                                                   # 过楼层
        t = 3.42 + 1.83 * i / 11
        m.put(tick(m, 2600), t, .3); m.put(pluck(hz(60 + i), .12, 3000), t, .2)
    m.put(bell(hz(88), 1.2, ratio=2.0, index=.8), 5.4, .35)                 # 到了
    m.put(whoosh(m, .6, 150, 1200), 5.65, .35); m.put(impact(m), 6.15, .4)
    m.put(pad([hz(58), hz(62), hz(65), hz(69)], 2.0, 1900, a=.15), 6.0, .22)
    for k, n in enumerate([70, 74, 77, 81]):
        m.put(bell(hz(n), 1.0, ratio=1.0, index=2.2), 6.0 + k * .1875, .16)
    for k, n in enumerate([53, 57, 60, 65, 69, 72, 77, 81, 84, 89]):        # 扇子撑开
        m.put(pluck(hz(n), .7, 5000), 7.9 + k * .055, .3, pan=-.6 + k * .13)
    m.put(whoosh(m, .5, 500, 5000), 7.9, .3); m.put(impact(m), 8.62, .4)
    for k, n in enumerate([65, 69, 72, 76, 79]):
        m.put(bell(hz(n), 1.2, ratio=2.0, index=1.6), 8.62 + k * .02, .18)
