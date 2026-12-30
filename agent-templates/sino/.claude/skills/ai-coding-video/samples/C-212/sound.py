"""C-212 四格漫画。键盘、举爪、敲击、出发与落版分别卡点。"""
from synth import pluck, hz, tick, woodblock, whoosh, bell, thud, kick, hat


def score(m):
    for i in range(21):
        t = i*.375
        m.put(pluck(hz([60, 67, 72, 76, 74, 69, 67][i%7]), .32), t, .21)
        m.put(kick(m) if i%2==0 else hat(m), t, .18 if i%2==0 else .09)
    for i in range(6):
        m.put(tick(m, 2000), .21+i*.123, .23)
    for t in [1.56, 3.08, 4.52, 6.75]:
        m.put(whoosh(m, .33), t-.14, .26)
        m.put(woodblock(800), t, .33)
    m.put(thud(m), 3.18, .49)
    m.put(whoosh(m, 1.7, 240, 3200), 4.55, .35)
    m.put(bell(hz(84), 1.25), 6.88, .21)
