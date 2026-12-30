"""C-013 梆子伴五声拨弦，开扇、转身与亮相落锣。"""
from synth import woodblock, string, whoosh, bell, drone, hz


def score(m):
    m.put(drone(hz(38), m.dur, .2), 0, .08)
    melody = [50, 53, 55, 57, 60, 57, 55, 57, 62, 60, 57, 55, 50, 53, 55, 57, 60, 62, 65, 62]
    for k, n in enumerate(melody):
        m.put(woodblock(900 if k%2 else 670), k*.375, .22 if k%2 else .38)
        m.put(string(m, hz(n), 1.24, damp=.993, bright=.5), .14+k*.375, .31, -.26)
    for t in [1.54, 3.37, 4.64, 6.03]:
        m.put(whoosh(m, .47, 500, 3600), t, .33, .28)
    for t in [3.72, 6.39]:
        m.put(bell(hz(44), 1.86, ratio=1.41, index=3), t, .45)
