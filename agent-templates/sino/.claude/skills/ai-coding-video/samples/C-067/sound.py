"""C-067 Demoscene：老式芯片音乐，十六分音符琶音加方波低音和鼓，每换一段特效换一组和弦；
多面体每次落地一声重低音，旋转缩放段加一条主旋律，火焰段底下铺噪声，最后停在主和弦上。"""
from synth import square, kick, hat, clap, thud, filt, impact, hz, SR
import numpy as np


def score(m):
    beat = .375
    chords = [[57, 60, 64], [53, 57, 60], [48, 52, 55], [55, 59, 62]]
    for k in range(102):                                                  # 十六分音符琶音
        c = chords[(k // 12) % 4]
        m.put(square(hz(c[k % 3] + (12 if k % 8 < 6 else 24)), beat / 4 - .01, duty=.25, dec=.05), k * beat / 4, .08, pan=.3 * (-1) ** k)
    for b in range(25):
        m.put(square(hz(chords[(b // 3) % 4][0] - 12), beat - .02, duty=.5), b * beat, .12)
        m.put(kick(m), b * beat, .4); m.put(hat(m), b * beat + beat / 2, .12)
        if b % 2 and b >= 8: m.put(clap(m), b * beat, .22)
    for t in (3, 5.25, 7.5):
        m.put(impact(m), t, .4)
    for t in (3.0, 3.75, 4.5):                                            # 多面体落地
        m.put(thud(m, .35), t, .6)
    for k, n in enumerate([76, 79, 81, 84, 83, 79, 76, 74, 76, 81, 84, 88]):   # 主旋律
        m.put(square(hz(n), .17, duty=.5, dec=.12), 5.25 + k * .1875, .13)
    for k, n in enumerate([72, 76, 79, 84, 81, 79, 76, 79, 83, 86]):
        m.put(square(hz(n), .17, duty=.35, dec=.14), 7.5 + k * .1875, .12)
    x = filt(m.noise(2.2), "low", 900); m.put(x * np.linspace(.4, 1, len(x)), 7.5, .1)
    for n in (57, 64, 69, 72):
        m.put(square(hz(n), .38, duty=.5, dec=.3), 9.375, .12)
    m.put(kick(m), 9.375, .5)
