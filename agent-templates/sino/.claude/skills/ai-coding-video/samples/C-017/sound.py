"""C-017 麻胶版画：开头揭版时一阵滚筒的摩擦声和一记闷响，之后木鱼配低音拨弦，对着每秒 8 格的顿挫；
刻刀那一段是一下下的刮擦声，滚筒来回各一阵黏黏的滚动声，最后每印一张落一记闷响，黑条压字最重。"""
from synth import thud, woodblock, string, whoosh, kick, tick, filt, hz, tt, SR
import numpy as np


def scrape(m, d=.16):
    t = tt(d); return filt(m.noise(d)[:len(t)], 'band', (1400, 5200)) * np.sin(np.pi * t / d) ** .6 * (.6 + .4 * np.sin(t * 300))


def roll(m, d=.5):
    t = tt(d); return filt(m.noise(d)[:len(t)], 'band', (260, 1500)) * np.sin(np.pi * t / d) ** .4 * (.55 + .45 * np.sin(2 * np.pi * 24 * t))


def score(m):
    m.put(whoosh(m, .55, 200, 1200), 0, .3)                               # 揭版
    m.put(thud(m, .5), .55, .6)
    for b in range(8):
        m.put(woodblock(700 if b % 2 else 520, .12), b * .375, .3, pan=(-1) ** b * .2)
    for k, n in enumerate([45, 48, 50, 52, 50, 48]):
        m.put(string(m, hz(n), .8, bright=.4), .75 + k * .375, .35)
    m.put(whoosh(m, .3, 120, 700), 2.72, .3); m.put(thud(m, .6), 3.0, .75)   # 黑版压下
    for k in range(12):                                                    # 一刀一刀
        m.put(scrape(m), 3.1 + k * .1875, .3, pan=np.sin(k * 1.3) * .5)
    for k, n in enumerate([40, 43, 45, 47, 48, 50, 52]):
        m.put(string(m, hz(n), .8, bright=.35), 3.0 + k * .375, .38)
    m.put(thud(m, .4), 5.625, .5)
    m.put(roll(m), 6.07, .4, pan=-.35); m.put(roll(m), 6.67, .4, pan=.35)   # 滚筒上去、下来
    for k, n in enumerate([45, 52, 57, 52, 45]):
        m.put(string(m, hz(n), .8, bright=.4), 5.625 + k * .375, .36)
    m.put(whoosh(m, .28, 500, 2400), 7.2, .22); m.put(whoosh(m, .36, 700, 3600), 7.58, .24)   # 覆纸、揭纸
    for k in range(4):                                                     # 一张张印
        t = 7.48 + k * .24
        m.put(thud(m, .4), t, .5, pan=-.3 + k * .2); m.put(string(m, hz([45, 48, 50, 52][k]), .9, bright=.5), t, .36)
    m.put(kick(m), 8.5, .5); m.put(thud(m, .7), 8.5, .8); m.put(string(m, hz(45), 1.4, bright=.5), 8.5, .55); m.put(string(m, hz(57), 1.4, bright=.5), 8.5, .35)
