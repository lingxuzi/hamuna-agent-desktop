"""C-199 Manim 数学几何证明：拨音跟着圆上的点升降；三角形落位是木质敲击，恒等式出现时钟声落定"""
import math
from synth import pad, pluck, bell, tick, hz, woodblock, whoosh

SCALE = [0, 2, 4, 7, 9]                                     # 五声音阶


def note(v):                                                # v ∈ [-1, 1] → 音高：点越高音越高
    i = round((v + 1) / 2 * 12)
    return hz(57 + 12 * (i // 5) + SCALE[i % 5])


def score(m):
    m.put(pad([hz(45), hz(57), hz(64)], 5.0, cutoff=900), 0.0, .16)
    m.put(pad([hz(41), hz(53), hz(60), hz(64)], 5.2, cutoff=1100), 4.7, .17)
    for i in range(16):                                     # 0.6–2.5 秒转一整圈
        a = i / 16 * 2 * math.pi
        m.put(pluck(note(math.sin(a)), .45), .6 + 1.9 * i / 16, .2, pan=.5 * math.cos(a))
    m.put(tick(m, 2600), 2.85, .16)
    for i, t in enumerate((3.55, 3.85, 4.05, 4.25)):        # 四个三角形落位
        m.put(woodblock(620 + 90 * i, .16), t, .3, pan=-.3 + .2 * i)
    m.put(bell(hz(69), 1.6), 4.35, .16)
    m.put(whoosh(m, .7, 260, 1500), 5.0, .14)               # 搬动
    for i, t in enumerate((5.4, 5.6, 5.74)):
        m.put(woodblock(560 + 120 * i, .16), t, .3, pan=.3 - .3 * i)
    for i, n in enumerate((69, 73, 76)):                    # 恒等式
        m.put(pluck(hz(n), .7), 6.0 + .18 * i, .24)
    m.put(bell(hz(81), 2.0), 6.5, .16)
    for i in range(12):                                     # 7.6–9.1 秒叠面积
        a = i / 12 * 2 * math.pi
        m.put(pluck(note(2 * math.sin(a) ** 2 - 1), .35), 7.6 + 1.5 * i / 12, .17, pan=-.4 + .8 * i / 12)
    for i, n in enumerate((57, 69, 73, 76, 81)):
        m.put(bell(hz(n), 1.4), 9.12 + .015 * i, .12)
