"""C-031 包豪斯：形状急停到位各敲一声（木鱼、底鼓、方波），标题升起一记重响；
小机器里球滚下坡是一串越来越密的木鱼，砸翘板一记底鼓，方块弹起一声上滑；点、线、面各一个音；图案墙每拍转一格跟一声咔嗒。"""
from synth import woodblock, kick, impact, square, beep, whoosh, pluck, tick, clap, riser, thud, hz


def score(m):
    hits = [(.35, woodblock(520, .15)), (.5, kick(m)), (.6, woodblock(780, .12)), (.75, woodblock(400, .18)), (.85, square(hz(76), .12, dec=.05)), (.95, square(hz(83), .12, dec=.05))]
    for k, (d, x) in enumerate(hits):
        m.put(x, d, .45, pan=-.5 + k * .2)
    m.put(beep(1320, .1), 1.0, .2)
    m.put(impact(m), 1.25, .5)
    m.put(woodblock(620, .15), 1.7, .3); m.put(woodblock(460, .15), 2.42, .3)
    for b in range(4, 8):
        m.put(kick(m), b * .375, .3)
    m.put(riser(m, .4), 2.62, .3)                                       # 圆点涨满
    m.put(impact(m), 3.0, .4)
    # 小机器：转轮每拍一格，球越滚越快
    for b in range(5):
        m.put(tick(m, 2200), 3 + b * .375, .25, pan=-.4)
    t, gap = 3.05, .2
    while t < 4.85:
        if not 3.9 < t < 4.05:
            m.put(woodblock(300 + 160 * (t - 3), .06), t, .22, pan=-.6 + (t - 3) * .6)
        t += gap; gap = max(.06, gap * .9)
    m.put(woodblock(700, .12), 4.05, .4)
    m.put(kick(m), 4.875, .7); m.put(thud(m, .3), 4.875, .5)
    m.put(whoosh(m, 1.1, 400, 5000), 4.9, .4)
    # 点、线、面
    m.put(impact(m), 6.0, .4)
    for d, n in ((6.08, 72), (6.55, 76), (7.05, 79)):
        m.put(pluck(hz(n), .5, 5000), d, .45); m.put(square(hz(n - 12), .12, dec=.06), d, .2)
    m.put(whoosh(m, .35, 600, 3000), 6.5, .2); m.put(whoosh(m, .35, 500, 2600), 7.0, .25)
    for k in range(8):
        m.put(tick(m, 1800 + k * 200), 7.64 + k * .028, .2)
    # 图案墙
    for b in range(5):
        t = 7.875 + b * .375
        m.put(kick(m), t, .5)
        if b % 2: m.put(clap(m), t, .3)
        m.put(woodblock([520, 660, 440, 780, 520][b], .12), t + .02, .35, pan=(-1) ** b * .4)
        m.put(tick(m, 3000), t + .1875, .2)
    for q in range(3):
        m.put(square(hz([64, 67, 71][q]), .14, dec=.07), 8.42 + q * .09, .22)
    m.put(impact(m), 8.72, .3)
