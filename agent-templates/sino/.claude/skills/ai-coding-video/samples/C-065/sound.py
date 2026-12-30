"""C-065 科幻 HUD：开机时一阵上扬的噪声，锁定框收紧时提示音越来越快，锁定后两声交替的警示音；
取景框撑开是一声低频推进，行星读数一行行打出来是细碎的滴答，航线拉长时音高跟着爬；
进座舱换成引擎低鸣，每穿一道门一声冲过去的风和一记重音，第四道门之后报到达。"""
from synth import riser, beep, drone, saw, whoosh, impact, bell, pad, kick, tick, filt, hz


def score(m):
    m.put(riser(m, .6), 0, .3)
    m.put(drone(hz(33), 6.2, .3), 0, .2)
    t, gap = .4, .28
    while t < 1.8:                                                        # 锁定中
        m.put(beep(1760, .05), t, .2); t += gap; gap = max(.07, gap * .78)
    for k in range(4):                                                    # 锁定
        m.put(beep(988 if k % 2 == 0 else 1319, .12), 1.85 + k * .16, .28)
    m.put(whoosh(m, .7, 300, 3000), 2.45, .4); m.put(impact(m), 3, .5)      # 推进框里
    m.put(pad([hz(45), hz(52), hz(59), hz(64)], 3.2, 1500, a=.4), 3, .16)
    for k in range(14):                                                   # 读数打出来
        m.put(tick(m, 3200 + k % 3 * 500), 3.2 + k * .07, .2, pan=-.4)
    m.put(beep(1319, .08), 4, .2)
    for k in range(16):                                                   # 航线
        m.put(beep(440 * 2 ** (k / 12), .05), 4.1 + k * .075, .16, pan=-.3 + k * .04)
    for k in range(2):
        m.put(beep(1568, .1), 5.3 + k * .16, .25)
    m.put(riser(m, .6), 5.5, .3); m.put(whoosh(m, .5, 5000, 500), 6, .3)
    m.put(filt(saw(hz(28), 3.75, 500), "low", 420), 6, .3); m.put(drone(hz(40), 3.7, .8), 6, .14)
    for k in range(10):
        m.put(kick(m), 6 + k * .375, .35)
    for k, g in enumerate((6.75, 7.5, 8.25, 9)):                           # 四道门
        m.put(whoosh(m, .5, 400, 4500), g - .3, .4, pan=(-1) ** k * .4)
        m.put(bell(hz(69 + [0, 3, 7, 12][k]), .7, ratio=2.0, index=1.5), g, .34)
    m.put(impact(m), 9, .55)
    for k, n in enumerate((69, 76, 81)):
        m.put(beep(hz(n), .14), 9.15 + k * .1, .26)
