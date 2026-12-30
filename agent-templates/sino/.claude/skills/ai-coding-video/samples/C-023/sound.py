"""C-023 金色马赛克：金砖飞来时洒下一片细碎的金属小铃，拼好后一组钟声和弦；近看时每圈石片嵌进灰泥，
是一串清脆的石头轻敲，音高一圈比一圈高；翻面变壁画时一阵铃声扫过，鱼跃出和入水各一声水花，底下是海浪一样起伏的长音。"""
from synth import bell, pad, whoosh, woodblock, tick, impact, pluck, filt, hz, SR
import numpy as np


def splash(m, d=.7):
    n = int(d * SR); x = filt(m.noise(d), "band", (700, 6500))
    return x[:n] * np.exp(-np.linspace(0, 6, len(x[:n])))


def score(m):
    m.put(whoosh(m, 1.4, 800, 5000), 0, .2)
    scale = [74, 76, 79, 81, 83, 86, 88, 91]
    for k in range(26):                                                   # 金砖落位
        d = .1 + k * .055 + m.rng.random() * .03
        m.put(bell(hz(scale[k % 8]), .35, ratio=3.5, index=1.0), d, .07, pan=m.rng.uniform(-.8, .8))
    for k, n in enumerate([62, 66, 69, 74]):
        m.put(bell(hz(n), 1.8, ratio=2.0, index=1.2), 1.7 + k * .06, .2)
    m.put(pad([hz(50), hz(57), hz(62)], 3.2, 1200, a=.5), 1.4, .2)
    m.put(whoosh(m, .5, 300, 2500), 2.55, .3)
    for r in range(8):                                                    # 一圈圈嵌石片
        n = max(3, 12 - r)
        for j in range(n):
            t = 3.3 + r * .3 + j / n * .34 + m.rng.random() * .012
            m.put(woodblock(900 + r * 150 + m.rng.random() * 120, .05), t, .16, pan=np.cos(j / n * 6.28) * .6)
            m.put(tick(m, 3600), t, .07)
        m.put(pluck(hz(scale[r]), .6, 4000), 3.3 + r * .3, .22)
    m.put(bell(hz(98), 1.0, ratio=3.5, index=.8), 5.46, .25)               # 最后一片高光
    for k in range(30):                                                   # 翻面
        m.put(bell(hz(scale[k % 8] + 12 * (k // 15)), .25, ratio=3.5, index=.9), 6.0 + k * .024, .08, pan=(-1) ** k * k / 32)
    m.put(whoosh(m, .9, 500, 6000), 5.95, .25)
    m.put(pad([hz(50), hz(57), hz(62), hz(66)], 3.9, 1500, a=.4), 6.0, .26)
    m.put(splash(m), 6.86, .3, pan=-.5); m.put(splash(m), 8.86, .34, pan=.3)
    for k, n in enumerate([62, 66, 69, 74, 78, 81]):                      # 跃起
        m.put(bell(hz(n), 1.2, ratio=2.0, index=1.2), 7.125 + k * .1875, .17)
    m.put(whoosh(m, 1.6, 1500, 8000), 7.95, .16)
    m.put(bell(hz(86), .8, ratio=2, index=.7), 9.0, .15)
