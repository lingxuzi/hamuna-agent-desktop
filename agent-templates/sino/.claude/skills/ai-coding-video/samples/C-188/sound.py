"""C-188 新海诚式光影（9.8 秒）：钢琴似的拨弦分解和弦一路往上走，风声和帘子的窸窣垫底。
第二镜旋律停在长音上；第三镜水珠一颗颗滴答，5.9 秒窗扇推开；6.7 秒屋顶镜头和弦铺开、低鼓进来，远处电车的轻响，傍晚的钟声收尾。"""
from synth import pluck, bell, pad, whoosh, impact, thud, tick, riser, filt, hz

CUT, OPEN = (2.8, 5.2, 6.7), 5.92


def score(m):
    def key(t, n, g=.2, d=1.8, pan=0.0):
        m.put(pluck(hz(n), d, bright=.55), t, g, pan=pan)
        m.put(bell(hz(n), d, ratio=2.0, index=.5), t, g * .35, pan=pan)

    m.put(filt(m.noise(9.8), "band", (200, 900)), 0, .035)
    for t in (.1, 1.6, 3.0):
        m.put(whoosh(m, 1.7, 220, 1300), t, .12, pan=-.3)
    prog = ((0.0, (53, 60, 65, 69, 72)), (1.4, (55, 62, 67, 71, 74)), (2.8, (52, 59, 64, 67, 71)), (4.0, (57, 60, 64, 69, 72)))   # F G Em Am
    for t0, ch in prog:
        m.put(pad([hz(n) for n in ch[:4]], 1.7, cutoff=1300, a=.3, rel=.6), t0, .09)
        for i, k in enumerate((0, 2, 3, 4, 3, 2)):
            key(t0 + i * .2, ch[k], .19, 1.4, (-.3, 0, .3)[i % 3])
    for t, n in ((.4, 77), (1.0, 76), (1.6, 79), (2.4, 74), (2.9, 76), (3.7, 79), (4.2, 81), (4.8, 84)):
        key(t, n, .17, 1.8, .15)
    for _ in range(16):
        m.put(tick(m, m.rng.uniform(1800, 4200)), CUT[1] + m.rng.uniform(0, .8), .11, pan=m.rng.uniform(-.8, .8))
    for i, n in enumerate((72, 76, 79, 83)):
        key(CUT[1] + .04 + i * .17, n, .15, 1.2)
    m.put(riser(m, .8), CUT[2] - .8, .13)
    m.put(whoosh(m, .7, 300, 2400), OPEN, .24, pan=.2)
    m.put(thud(m, .5), OPEN + .62, .26)
    m.put(impact(m), CUT[2], .22)
    for t0, ch in ((6.7, (41, 53, 60, 65, 69, 72)), (7.7, (43, 55, 62, 67, 71, 74)), (8.7, (36, 55, 60, 64, 67, 72))):
        m.put(pad([hz(n) for n in ch], 1.6 if t0 < 8 else 1.1, cutoff=2200, a=.12, rel=.5), t0, .19)
        m.put(thud(m, .8), t0, .32)
        for i in range(5):
            key(t0 + i * .1667, ch[1 + i], .17, 1.2, (-.35, -.1, .15, .35, 0)[i])
    for t, n in ((6.7, 81), (7.2, 79), (7.7, 83), (8.2, 86), (8.7, 84)):
        key(t, n, .24, 2.0, .1)
    for i in range(14):
        m.put(thud(m, .25), 6.9 + i * .19 + .05 * (i % 2), .06, pan=.6 - i * .09)
    m.put(bell(hz(84), 1.1, ratio=2.4, index=1.0), 8.7, .10)
