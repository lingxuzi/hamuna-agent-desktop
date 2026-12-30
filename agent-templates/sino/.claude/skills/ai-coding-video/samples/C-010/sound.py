"""C-010 粉笔划过黑板，光、水和两种产物各有提示音。"""
import numpy as np
from synth import tt, filt, hz, pluck, pad, tick, woodblock


def score(m):
    m.put(pad([hz(55), hz(62), hz(67)], m.dur, 1040), 0, .13)
    for i, a in enumerate([0, .65, 1.25, 1.63, 2.04, 2.48, 3.17, 3.93, 4.53, 4.94, 5.24, 6.03, 6.46, 6.69]):
        t = tt(.43)
        wave = filt(m.noise(.43), 'band', [1750, 4950]) * np.sin(t*22)**2
        m.put(wave, a, .12, .2 if i>6 else -.2)
        m.put(tick(m, 1900), a, .1)
    for i, note in enumerate([67, 71, 74, 76, 79, 74, 79]):
        m.put(pluck(hz(note), .56), [.46, 1.65, 2.55, 3.24, 4.3, 5.34, 6.88][i], .29)
    m.put(woodblock(480), 6.01, .23)
