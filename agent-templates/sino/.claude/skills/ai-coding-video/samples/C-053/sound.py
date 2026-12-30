"""C-053 方波琶音，四次起跳、取晶、落地和升旗。"""
from synth import square, hz, tt, tick
import numpy as np


def score(m):
    for i in range(40):
        a = i*.165
        m.put(square(hz([69,72,76,81,79,76,74,72][i%8]), .139, .27, .21), a, .085)
        if i%2==0:
            m.put(square(hz([45,41,48,43][(i//8)%4]), .28, .5, .29), a, .13)
    for a in [.66, 1.98, 3.3, 4.62]:
        t = tt(.21)
        m.put(np.sign(np.sin(2*np.pi*t*(230+1780*t)))*(1-t/.21), a, .105)
        m.put(square(hz(88), .08), a+.435, .145)
        m.put(square(hz(93), .18, .5, .125), a+.515, .135)
        m.put(tick(m, 900), a+.87, .17)
    for i, n in enumerate([69, 76, 81, 84, 88, 93]):
        m.put(square(hz(n), .3, .37, .19), 5.69+.138*i, .15)
