"""C-015 窗花剪纸：展开时纸声和拨弦，灯亮起时一串铃音；折收是一连串纸的翻折声，剪刀一开一合咔嚓咔嚓，
拉花抖开配木鱼，最后每贴一张窗花响一声拨弦，越贴越高，鲤鱼贴上时落一记鼓。"""
from synth import string, bell, whoosh, thud, tick, woodblock, kick, pad, filt, hz, tt
import numpy as np


def paper(m, d=.12, lo=1500, hi=7000):
    t = tt(d); return filt(m.noise(d)[:len(t)], "band", [lo, hi]) * np.exp(-t * 22)


def snip(m):
    a = np.zeros(int(.2 * 44100)); x = paper(m, .07, 2500, 9000); a[:len(x)] += x * .7
    y = tick(m, 3600); i = int(.06 * 44100); a[i:i + len(y)] += y[: len(a) - i] * .9; return a


def score(m):
    m.put(whoosh(m, 1.05, 400, 2600), 0, .28)                                  # 展开
    for k, n in enumerate([57, 60, 62, 64, 67, 69]):
        m.put(string(m, hz(n), 1.4, bright=.55), .1 + k * .1875, .32, pan=-.4 + k * .16)
    m.put(pad([hz(57), hz(64), hz(69)], 2.2, 1300, a=.6), .9, .2)              # 灯亮
    for k, n in enumerate([81, 84, 88, 93]):
        m.put(bell(hz(n), 1.4), 1.2 + k * .1875, .13, pan=(-1) ** k * .3)
    for b in range(5, 8):
        m.put(woodblock(760, .12), b * .375, .22)
    for k in range(9):                                                        # 折风琴
        m.put(paper(m), 2.62 + k * .048, .3, pan=-.4 + k * .1)
    m.put(thud(m, .4), 3.06, .55)
    for k in range(7):                                                        # 剪
        m.put(snip(m), 3.14 + k * .17, .46, pan=-.2 + .3 * (k % 2))
    for k, n in enumerate([45, 52, 57, 52]):
        m.put(string(m, hz(n), .9, bright=.4), 3.0 + k * .375, .36)
    m.put(whoosh(m, .5, 500, 3400), 4.4, .36)                                  # 拉开
    for i, t in enumerate([4.5, 4.875, 5.25, 5.625]):
        m.put(kick(m), t, .4); m.put(woodblock(900, .1), t + .1875, .3, pan=.3)
        for n in ([57, 64], [60, 67], [62, 69], [64, 72])[i]:
            m.put(string(m, hz(n + 12), .9, bright=.6), t, .28)
    for k in range(3):                                                        # 一刀剪开
        m.put(snip(m), 5.5 + k * .11, .55, pan=-.4 + k * .4)
    m.put(whoosh(m, .6, 300, 2000), 5.78, .3)
    m.put(kick(m), 6.12, .6); m.put(thud(m, .5), 6.12, .6); m.put(string(m, hz(45), 2, bright=.45), 6.12, .5)   # 鲤鱼
    sc = [57, 60, 62, 64, 67, 69, 72, 74, 76, 79, 81, 84]
    for k in range(12):                                                       # 一张张贴
        t = 6.375 + k * .09375 * 1.0
        m.put(string(m, hz(sc[k]), .8, bright=.6), t, .24, pan=-.5 + (k * 5 % 12) / 12); m.put(paper(m, .06), t, .16)
    m.put(pad([hz(45), hz(57), hz(64), hz(69), hz(76)], 2.4, 1500, a=.5), 7.3, .3)
    for k, n in enumerate([81, 88, 93, 100]):
        m.put(bell(hz(n), 1.8), 7.5 + k * .1875, .15, pan=(-1) ** k * .4)
    for k, n in enumerate([69, 72, 76, 81]):
        m.put(string(m, hz(n), 1.4, bright=.5), 8.25 + k * .1875, .3, pan=-.3 + k * .2)
