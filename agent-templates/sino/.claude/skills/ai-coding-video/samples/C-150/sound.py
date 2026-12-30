"""C-150 敦煌壁画（9.8 秒）：琵琶拨弦走五声音阶，长音用轮指，低音长音和铃托底。
第一镜舒展、带衣带掠过的风；第二镜琵琶按画面里的拨弦时刻弹；第三镜鹿奔，手鼓似的闷响一步一声；6.9 秒起壁画剥落，噼啪和泥块落地，藻井露出后钟声和琵琶一起收。"""
from synth import string, drone, tick, thud, whoosh, bell, pad, hz

CUT, PEEL = (2.7, 5.0, 7.0), 6.9
P = [62, 64, 67, 69, 71, 74, 76, 79, 81]


def score(m):
    def pi(t, i, g=.26, d=1.2):
        m.put(string(m, hz(P[i]), d, bright=.7), t, g, pan=-.15)

    def roll(t, i, n=8, g=.15):
        for k in range(n):
            m.put(string(m, hz(P[i]), .5, bright=.7), t + k * .06, g - k * .006, pan=-.15)

    m.put(drone(hz(38), 9.8, wobble=.2), 0, .12)
    m.put(pad([hz(n) for n in (50, 57, 62)], 2.9, cutoff=900, a=.5, rel=.8), 0, .10)
    m.put(pad([hz(n) for n in (55, 62, 67)], 2.6, cutoff=900, a=.4, rel=.8), CUT[0], .08)
    for t in (.1, 1.3):
        m.put(whoosh(m, 1.3, 250, 1400), t, .13, pan=-.3)
    for t, i in ((.15, 3), (.5, 4), (1.45, 3), (1.75, 2), (2.05, 1), (2.35, 2)):
        pi(t, i)
    roll(.85, 5)
    for b, i in zip((.12, .36, .60, .84, .96, 1.08, 1.32, 1.56, 1.80, 1.92, 2.04, 2.2), (5, 4, 5, 6, 5, 4, 3, 4, 5, 6, 7, 6)):  # 和手的动作对上
        pi(CUT[0] + b, i, .30, 1.0)
    k = 0
    t = CUT[1] + .02
    while t < PEEL + .5:                                                       # 奔鹿：与画面步频一致
        m.put(thud(m, .5), t, .30 if k % 2 == 0 else .18, pan=.1)
        m.put(thud(m, .35), t + .11, .14, pan=.1)
        t += .3415
        k += 1
    for j, i in enumerate((3, 5, 4, 5, 6, 5, 4, 3, 5, 6, 7, 8)):
        pi(CUT[1] + .06 + j * .1708, i, .20, .6)
    for _ in range(42):
        m.put(tick(m, m.rng.uniform(1400, 4200)), PEEL + m.rng.uniform(0, 1.5), .08, pan=m.rng.uniform(-.8, .8))
    m.put(whoosh(m, 1.4, 150, 800), PEEL + .1, .18)
    for t in (7.35, 7.6, 7.8, 8.05, 8.3):
        m.put(thud(m, .5), t, .26, pan=m.rng.uniform(-.5, .5))
    m.put(pad([hz(n) for n in (50, 57, 62, 66)], 2.3, cutoff=1300, a=.5, rel=.9), 7.5, .13)
    m.put(bell(hz(62), 2.2, ratio=2.4, index=1.4), 7.75, .2)
    for t, i in ((8.0, 3), (8.25, 4), (8.5, 5)):
        pi(t, i, .24)
    roll(8.75, 6, 12, .15)
    m.put(bell(hz(74), 1.4, ratio=2.4, index=1.0), 8.75, .10, pan=.2)
