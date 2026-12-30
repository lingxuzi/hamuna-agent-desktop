"""C-062 后室录像带：荧光灯的 60 Hz 嗡鸣和空调般的低频风声一直在，磁带的嘶嘶声压底，脚步在地毯上很闷；灯从远处一排排灭过来，每排一声继电器的「咔」，越来越近，随后嗡鸣整个断掉，只剩磁带声；灯重新亮起一声电流爆音，嗡鸣回来时低了一点。没有怪物音效。"""
import numpy as np
from synth import hum, thud, tick, whoosh, drone, filt, tt

# 与 scene.js 的 OUT 一致
OUT = [5.35, 6.75]


def score(m):
    d = m.dur
    a, b = OUT
    m.put(hum(60, a), 0, .13)
    m.put(hum(120, a), 0, .05)
    m.put(hum(57, d - b), b, .15)
    m.put(hum(114, d - b), b, .06)
    m.put(drone(31, d, wobble=.4), 0, .10)
    m.put(filt(m.noise(d), "high", 3000), 0, .06)
    m.put(filt(m.noise(d), "band", [200, 900]), 0, .05)
    k = 0
    t0 = .3
    while t0 < 4.7:                                             # 地毯上的脚步
        m.put(thud(m, .32), t0, .22, pan=-.15 + (k % 2) * .3)
        t0 += .582
        k += 1
    for t0 in (.5, 2.9, 7.2):                                   # 规则出现
        m.put(tick(m, 1800), t0, .16)
    for i in range(8):                                          # 灯一排排灭过来
        t0 = a - .85 + i * .11
        m.put(tick(m, 900), t0, .08 + i * .035)
        m.put(thud(m, .25), t0, .05 + i * .03)
    m.put(thud(m, .8), a + .05, .4)
    m.put(whoosh(m, 1.5, 60, 260), a, .1)
    for t0 in (b + .1, b + .27):                                # 灯重新亮起
        m.put(filt(m.noise(.14), "band", [900, 5000]) * np.exp(-tt(.14) * 24), t0, .32, pan=.25)
    m.put(drone(46, 1.9, wobble=.9), 7.05, .16)
