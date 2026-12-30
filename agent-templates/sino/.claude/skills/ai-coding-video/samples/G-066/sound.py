"""《一辆自行车，三代人》的声音：一首安静的钢琴从头到尾，翻页声，每张照片活过来时的车铃和现场声，定格时一声快门。"""
from pathlib import Path
import numpy as np
from synth import SR, fade, filt, load, tt

A = Path(__file__).resolve().parent / "assets"
TAU = 2 * np.pi
T0 = [2.6, 9.6, 16.6, 23.6]


def bell(m, at, g):
    """老式车铃：两下「叮铃」，几个不成整倍数的金属泛音"""
    for k, d in enumerate([0, .11, .42, .53]):
        t = tt(1.3)
        x = sum(a * np.sin(TAU * f * t + i) * np.exp(-t * q) for i, (f, a, q) in enumerate([(2090, .6, 5), (2830, .45, 6), (4310, .3, 9), (5620, .18, 13)]))
        m.put(x * (1 - np.exp(-t * 900)), at + d, g * (1 if k % 2 == 0 else .7), .15)


def shutter(m, at, g):
    for d, lo, hi, q in [(0, 1800, 6000, 160), (.07, 900, 3800, 110)]:
        n = tt(.06)
        m.put(filt(m.noise(.06), "band", [lo, hi], 2) * np.exp(-n * q), at + d, g)


def score(m):
    x = load(A / "music.mp3", 0, 34)
    t = np.arange(len(x)) / SR
    m.put(x * np.interp(t, [0, .8, 30, 32, 33.9], [0, .42, .42, .5, 0])[:, None], 0)
    for a in [1.55, T0[1] - .9, T0[2] - .9, T0[3] - .9, 30.2 - .9]:
        m.put(load(A / "flip.mp3"), a, .34)
    for i, a in enumerate(T0):                               # 录像原声：院子里的动静、孩子的笑
        y = load(A / f"a{i + 1}.mp3", 0, 3.75)
        m.put(fade(y, .5, .4), a + 1.75, [.16, .3, .3, .14][i])
        shutter(m, a + 5.5, .2)
    bell(m, T0[0] + 4.35, .1)
    bell(m, T0[2] + 3.4, .08)
