"""C-215 六段切镜，每秒两拍，低音与整秒的切镜对齐。"""
from synth import hz, kick, clap, hat, saw, tick, pluck, whoosh


def score(m):
    for i, n in enumerate((41, 44, 48, 46, 44, 41)):
        m.put(kick(m), i, .5)
        m.put(saw(hz(n), .35, 670), i, .19)
        m.put(clap(m), i+.5, .23)
        m.put(pluck(hz(n+24), .33), i+.5, .28)
        for j in range(4):
            m.put(hat(m), i+.125+.25*j, .1 if j%2 else .07, pan=.24*(-1)**j)
        if i != 5:
            m.put(tick(m, 1900), i+.75, .08)
    m.put(whoosh(m, .38), .68, .19)
    m.put(whoosh(m, .54), 2.62, .15)
    m.put(pluck(hz(72), .92), 5, .3)
