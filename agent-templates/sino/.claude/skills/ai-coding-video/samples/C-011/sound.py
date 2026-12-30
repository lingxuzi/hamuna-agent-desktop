"""C-011 松林、鹿蹄、鸟翼和浪头都有各自的节拍。"""
from synth import pad, filt, hz, whoosh, string, woodblock


def score(m):
    m.put(filt(m.noise(m.dur), "band", [3000, 9000]), 0, .04)
    m.put(pad([hz(57), hz(64), hz(69)], m.dur, 1000, a=.6), 0, .16)
    for j, n in enumerate([69, 72, 76, 64]):
        t = 1.75 * j
        m.put(string(m, hz(n), 1.6), t, .24)
        m.put(string(m, hz(n+7), .94), t+.44, .14, pan=.2)
        m.put(whoosh(m, .91, 300, 2200), t+.81, .22, pan=-.2)
    for t in [1.76, 1.88, 2.59]:
        m.put(woodblock(420), t, .18)
    m.put(whoosh(m, .55, 1700, 420), 3.63, .21)
    m.put(whoosh(m, 1.32, 460, 3500), 5.27, .27)
