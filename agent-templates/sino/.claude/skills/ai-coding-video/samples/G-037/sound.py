"""G-037：公开音色旁白 + CC0 配乐；几何数字落位是短促木块声，色栏弹起、撕纸、照片切换各有一下。时刻同 scene.js 的 G037。"""
from pathlib import Path
import numpy as np
from synth import assets, bell, hz, impact, thud, whoosh, woodblock, fade, tt, filt, SR


def rip(m, d=.42):
    """撕纸：一串疏密不匀的噪声碎响。"""
    x = tt(d)
    n = m.rng.standard_normal(len(x))
    grain = (m.rng.random(int(d * 170) + 2) ** 3)[(x * 170).astype(int)]
    return fade(filt(n, 'band', (1400, 7200)) * grain * np.minimum(1, x / .02) * (1 - x / d) ** .5, .003, .05)


def score(m):
    assets(m, Path(__file__).parent, music=0.24, duck=0.45, voice=0.96)
    for i, t in enumerate((.02, .12, .28, .4, .5)):
        m.put(woodblock(420 + i * 110, .08), t, .22, -.6 + i * .3)
    m.put(bell(hz(79), .6), 2.24, .1, .4)
    for i, t in enumerate((3.12, 3.24, 3.36)):
        m.put(thud(m, .18), t + .06, .2, -.5 + i * .5)
    for t in (3.95, 4.85):
        m.put(whoosh(m, .25, 500, 2600), t, .1)
    m.put(thud(m, .25), 5.54, .36)
    m.put(rip(m), 5.92, .34)
    m.put(impact(m), 6.72, .2)
    m.put(whoosh(m, .3, 400, 3000), 7.34, .14)
    m.put(whoosh(m, .3, 400, 3000), 7.98, .14)
    m.put(impact(m), 8.18, .22)
    for i in range(6):
        m.put(woodblock(380 + i * 70, .07), 9.08 + i * .045, .14, -.5 + i * .2)
    m.put(bell(hz(84), .9), 9.4, .08)
