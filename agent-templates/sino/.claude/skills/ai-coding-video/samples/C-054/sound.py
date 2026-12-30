"""C-054 过桥、星石、遭遇、回合魔法和升级号角。"""
from synth import square, beep, whoosh, impact, hz, SR
import numpy as np


def echo(m, s, t, g, pan=0):
    m.put(s, t, g, pan)
    m.put(s, t + .18, g * .35, -pan)


def score(m):
    mel = [72, 76, 79, 76, 74, 77, 81, 77]
    for k, n in enumerate(mel):
        echo(m, square(hz(n), .22, dec=5), .1 + k * .3, .07, .2)
        echo(m, square(hz(n - 24), .28, dec=3), .1 + k * .3, .06)
    for k in range(int((2.4 - .5) / .055)):
        if k % 2 == 0:
            m.put(beep(1800, .025), .5 + k * .055, .05, pan=.1)
    for k, n in enumerate([72, 76, 79, 84, 88]):
        m.put(square(hz(n), .15, dec=7), 1.2 + k * .05, .07)
    m.put(whoosh(m, .4, 3000, 200), 2.45, .3)
    bass = [45, 45, 52, 45, 48, 48, 55, 48]
    for k in range(8):
        echo(m, square(hz(bass[k]), .12, dec=6), 2.85 + k * .2, .08)
    for x in (2.8 + .35, 2.8 + .55):
        m.put(beep(2400, .03), x, .1)
    m.put(beep(1600, .06), 2.8 + .62, .12)
    m.put(m.noise(.12) * np.exp(-np.arange(int(.12 * SR)) / SR * 30), 2.8 + .9, .4)
    m.put(impact(m), 2.8 + .95, .25)
    for k in range(5):
        m.put(beep(1200+k*160, .09), 4.82+k*.13, .06)
    for k, n in enumerate([67, 67, 67, 72, 76, 79]):
        echo(m, square(hz(n), .2 if k < 5 else .5, dec=4), 4.82 + k * .12, .08)

    for k, n in enumerate([60, 67, 72, 79, 76, 84, 79, 84]):
        m.put(square(hz(n), .32, dec=6), 5.8 + k * .18, .09)
    m.put(beep(2080, .12), 6.44, .14)
