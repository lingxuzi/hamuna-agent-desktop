"""C-028 黏土定格：小家伙每跳一下是一声“啵嘤”（正弦音高先升后落），落地时一声软软的闷响，
背景是轻快的拨音。"""
from synth import thud, pluck, hz, tt
import numpy as np


def boing(d=.35, f0=260, f1=620):
    t = tt(d)
    f = f0 + (f1 - f0) * np.sin(np.pi * t / d)
    return np.sin(2 * np.pi * np.cumsum(f) / 44100) * np.exp(-t / .2)


def score(m):
    for k, (up, down) in enumerate([(1.58, 2.25), (2.5, 3.24), (5.33, 6.05)]):
        m.put(boing(.43, 260, 590 + 80*k), up, .3)
        m.put(thud(m, .35), down, .39)
    for at in [.58, .8, .98, 1.1, 3.51, 3.72, 3.85]:
        m.put(boing(.11, 340, 640), at, .21)
    m.put(boing(.46, 510, 1170), 4.04, .24)
    for k, n in enumerate([72,76,79,76,74,77,81,77,72,76,79,84,79]):
        m.put(pluck(hz(n), .35, bright=2500), k*.5+.04, .17, pan=.4)
