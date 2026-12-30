"""C-046 UI 形变循环：四次鼠标点击，卡片每次形变时一声轻柔的“嗖”，
进度走动时细碎的滴答声，渲染完成时两声上扬的提示音。"""
from synth import tick, whoosh, beep, pad, hz


def score(m):
    m.put(pad([hz(60), hz(64), hz(67)], m.dur, 1200, a=.5), 0, .12)
    for d in (.44, 1.12, 1.81, 3.96):
        m.put(tick(m, 2500), d, .5)
    for d in (.44, 1.12, 1.81, 2.4, 3.35, 4.86, 5.8):
        m.put(whoosh(m, .3, 800, 3000), d, .2)
    for k in range(12):
        m.put(tick(m, 5000), 2.52 + k * .063, .08)
    m.put(beep(1047, .1), 3.35, .25); m.put(beep(1568, .16), 3.46, .25)
