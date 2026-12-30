"""C-038 科普扁平：拨弦跑分解和弦，每放大一层升一个调；放大是一道往上冲的风声加一声“咚”；
标题弹出、水滴鼓起、标签弹开各有一声木鱼或钟；水里是一串咕噜的气泡，分子互撞是细碎的高音，聚成一滴水时合成一个和弦。"""
from synth import pad, pluck, whoosh, bell, beep, woodblock, kick, thud, hat, impact, riser, tt, hz
import numpy as np


def bubble(f, d=.14):
    t = tt(d); return np.sin(2 * np.pi * np.cumsum(f * (1 + 1.6 * t / d)) / 44100) * np.exp(-t / (d / 3)) * np.minimum(1, t / .008)


def score(m):
    beat = 60 / 160
    ch = [(48, 55, 64, 67), (50, 57, 66, 69), (52, 59, 68, 71), (53, 60, 69, 72)]
    for i, (t, d) in enumerate(((0, 2.4), (2.25, 2.4), (4.5, 2.4), (6.75, 3.0))):
        m.put(pad([hz(n) for n in ch[i]], d, 1700 + i * 300, a=.25), t, .2)
    for k in range(48):                                                    # 分解和弦
        i = min(3, int(k * beat / 2 / 2.25)); c = ch[i]
        m.put(pluck(hz(c[[1, 2, 3, 2][k % 4]] + (12 if k % 8 > 3 else 0)), .35, 3500), .1 * (k == 0) + k * beat / 2, .22, pan=(-1) ** k * .3)
    for b in range(25):
        if b % 2 == 0: m.put(kick(m), b * beat, .3)
        m.put(hat(m), b * beat + beat / 2, .07)
    for t in (.3, .46): m.put(woodblock(660 if t < .4 else 880, .12), t, .4)
    for i, t in enumerate((2.25, 4.5, 6.75)):                               # 三次放大
        m.put(whoosh(m, .8, 250, 4200), t - .42, .5); m.put(thud(m, .35), t + .24, .5); m.put(bell(hz(76 + i * 2), .7, ratio=2.0, index=1), t + .3, .2)
    m.put(bubble(300, .3), 2.42, .5); m.put(woodblock(990, .1), 3.35, .3)   # 水滴鼓起、标签
    for k in range(13): m.put(bubble(420 + (k * 137) % 500), 4.75 + k * .14 + (k % 3) * .03, .24, pan=((k * 5) % 7 - 3) / 4)
    for t in (5.3, 5.55, 5.95): m.put(woodblock(990, .1), t, .28)
    for k in range(16): m.put(beep(hz([84, 88, 91, 96, 93][k * 3 % 5]), .05), 7.0 + k * .07, .12, pan=((k * 3) % 5 - 2) / 2.5)
    m.put(riser(m, .6), 7.7, .25); m.put(impact(m), 8.3, .45)
    for k in range(12): m.put(beep(1200 + k * 60, .03), 8.3 + k * .05, .12)
    for k, n in enumerate((65, 72, 77, 81)): m.put(bell(hz(n), 1.4, ratio=2.0, index=1), 8.92 + k * .03, .2)
