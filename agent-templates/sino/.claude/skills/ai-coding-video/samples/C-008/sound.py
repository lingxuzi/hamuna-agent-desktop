"""C-008 铅笔摩擦和五处转折，收笔时落印。"""
from synth import filt, tt, hz, pluck, pad, tick, woodblock
import numpy as np


def score(m):
    m.put(pad([hz(50), hz(57), hz(64)], m.dur, 900), 0, .14)
    for i, (a, b) in enumerate(zip([0, 1.16, 2.17, 3.5, 4.91], [1.16, 2.17, 3.5, 4.91, 5.56])):
        t = tt(b-a)
        m.put(filt(m.noise(b-a), 'band', [2000, 4900]) * (.4+.3*np.sin(38*t)), a, .18)
        for k, note in enumerate([62, 69, 74, 76]):
            m.put(pluck(hz(note+[0, 3, 5, 3, 0][i]), .31), a+k*(b-a)/4, .17, -.3+i*.14)
        m.put(tick(m, 1900), b-.04, .09)
    m.put(woodblock(470), 5.85, .31)
