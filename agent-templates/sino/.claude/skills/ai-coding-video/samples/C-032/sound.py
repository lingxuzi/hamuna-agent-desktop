"""C-032 孟菲斯：几何块一个个弹出来是一串“啵”的高音拨音，跟着节拍的底鼓和拍手；
家具落地各一声闷响加一个木琴音，换商品时一声滑音带起新的短旋律，四块板撞进来连敲四下，标题一记重响。"""
from synth import pluck, kick, clap, hat, impact, thud, whoosh, woodblock, square, tick, hz


def score(m):
    for k, d in enumerate([0, .12, .24, .36, .48, .6]):
        m.put(pluck(hz(79 + k * 2), .2, bright=6000), d + .05, .35, pan=-.6 + k * .24)
    for b in range(26):
        t = b * .375
        m.put(kick(m), t, .45)
        if b % 2: m.put(clap(m), t, .3)
        m.put(hat(m), t + .1875, .12)
        m.put(square(hz([48, 48, 55, 53][b // 2 % 4]), .16, dec=.09), t, .14)
    m.put(impact(m), 1.1, .45)
    m.put(whoosh(m, .45, 400, 4000), 2.75, .35)
    for k, d in enumerate([.1, .85, 1.22, 1.6]):                          # 家具落地
        m.put(thud(m, .25), 3 + d + .26, .6, pan=[-.5, 0, .4, .7][k])
        m.put(woodblock(420 + k * 110, .14), 3 + d + .27, .35)
        m.put(pluck(hz([72, 76, 79, 84][k]), .35, bright=5000), 3 + d + .3, .35)
    for k in range(6):
        m.put(tick(m, 1500 + k * 400), 5.4 + k * .035, .2)
    for i in range(3):                                                    # 换商品
        t = 5.625 + i * .75
        m.put(whoosh(m, .22, 900, 5000), t - .08, .25)
        for q, n in enumerate([[76, 79, 83], [77, 81, 84], [79, 83, 88]][i]):
            m.put(pluck(hz(n), .25, bright=6500), t + .02 + q * .09, .35, pan=-.3 + q * .3)
    for n in range(4):
        m.put(woodblock(360 + n * 90, .12), 7.95 + n * .06, .4, pan=[-.6, .6, .6, -.6][n]); m.put(thud(m, .15), 7.95 + n * .06, .35)
    m.put(impact(m), 8.45, .5)
    for q, n in enumerate([72, 76, 79, 84]):
        m.put(pluck(hz(n), .6, bright=5000), 8.45 + q * .06, .3)
