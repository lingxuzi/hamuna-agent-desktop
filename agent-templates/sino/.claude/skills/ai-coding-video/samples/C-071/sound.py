"""C-071 Blender 程序化场景：灰模一件件落位的木石轻响 → 渲染块铺开的细密滴答 → 夜色铺底，每发烟花先升空哨音、再炸开、再噼啪散落。时刻同 render_blender.py。"""
from synth import pad, tick, whoosh, impact, bell, pluck, woodblock, thud, hz

BURST = [(4.05, .2, 76), (4.65, -.4, 79), (5.25, 0, 83), (6.30, .4, 76), (6.80, -.4, 79), (7.20, 0, 88), (7.75, .4, 83), (8.05, -.3, 81)]


def score(m):
    r = m.rng
    for i in range(26):   # 搭建：越往后越密
        t = .15 + 2.6 * (i / 26) ** .85
        m.put(woodblock(420 + 260 * float(r.random())) if i % 3 else tick(m, 2200), t, .13, float(r.uniform(-.5, .5)))
        if i % 6 == 0: m.put(thud(m), t, .2)
    for i in range(34):   # 渲染块
        m.put(tick(m, 2600 + 1200 * float(r.random())), 2.9 + i * .025, .1, float(r.uniform(-.8, .8)))
    m.put(whoosh(m, .9, 280, 2400), 2.95, .24)
    m.put(pad([hz(45), hz(52), hz(57), hz(61)], 3.4, cutoff=900), 2.95, .24)
    m.put(pad([hz(42), hz(49), hz(57), hz(64)], 3.2, cutoff=1100), 5.95, .26)
    for i, n in enumerate((69, 73, 76, 81, 78, 76, 73, 76)):
        m.put(pluck(hz(n), .9), 3.4 + i * .66, .12, .3 * (-1) ** i)
    for t, x, n in BURST:
        m.put(whoosh(m, .7, 900, 3600), t - .72, .10, x)
        m.put(impact(m), t + .03, .36, x * .5)
        m.put(bell(hz(n), 1.2), t + .05, .09, x)
        for i in range(12): m.put(tick(m, 3000 + 2500 * float(r.random())), t + .45 + float(r.random()) * .8, .05, x + float(r.uniform(-.3, .3)))
