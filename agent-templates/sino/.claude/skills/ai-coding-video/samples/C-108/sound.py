"""C-108 等距绘本：柔和的钢琴似拨弦弹一段慢步调的分解和弦，颤音琴似的铃声跟着每个落地的大字，
车门滑开一声轻风，小人每走一步一声很轻的木鱼。"""
from synth import pluck, bell, pad, woodblock, whoosh, hz


def score(m):
    m.put(pad([hz(53), hz(60), hz(64), hz(69)], m.dur + .4, 900, a=.6), 0, .12)
    for i, n in enumerate([65, 69, 72, 76, 74, 72, 69, 72, 77, 76, 72, 69, 65, 72, 76, 77, 81, 76, 72, 65]):
        m.put(pluck(hz(n), .9), .1 + i * .32, .14, pan=-.3 + (i % 3) * .3)
    for i, n in enumerate([84, 81, 79, 77]):
        m.put(bell(hz(n), 1.2, 6.0, .5), [1.97,2.16,3.20,3.39][i], .12, pan=-.3 + i * .2)
    m.put(whoosh(m, .45, 500, 1800), 1.53, .07)
    m.put(whoosh(m,.46,1700,450),5.26,.11)
    for i in range(23):
        m.put(woodblock(1500, .05), 1.79 + i * .15, .05, pan=.2 if i % 2 else -.2)

    m.put(whoosh(m, 1.21, 280, 1640), 0, .18)
    m.put(whoosh(m, 1.72, 1530, 240), 5.7, .23)
    for j, n in enumerate([81, 77, 72]):
        m.put(bell(hz(n), 1.25, 5.0, .5), 5.28 + .23*j, .14)
    for j in range(9):
        m.put(woodblock(374), 5.91 + j*.154, .05)
