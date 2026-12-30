"""C-214 网页进入时间轴，双画幅依次就位。"""
from synth import pad, kick, tick, whoosh, bell, pluck, hz


def score(m):
    m.put(pad([hz(48), hz(55), hz(62)], m.dur, cutoff=1300), 0, .19)
    for k in range(14):
        m.put(kick(m), .08+.5*k, .26 if k % 2 == 0 else .15)
        m.put(tick(m, 2450), .33+.5*k, .08)
    for i, note in enumerate([60, 62, 67, 74, 72, 67, 64, 62]):
        m.put(pluck(hz(note), .6), 1.73+i*.33, .18, pan=-.5+i*.14)
    m.put(whoosh(m, .6, 300, 3200), .69, .21)
    m.put(whoosh(m, .59, 320, 2400), 4.18, .17)
    for t, note in [(4.81, 72), (5.06, 79), (5.56, 84)]:
        m.put(bell(hz(note), 1.42), t, .17)
