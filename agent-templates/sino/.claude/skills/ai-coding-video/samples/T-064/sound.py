"""T-064 现场复原：旁白 + CC0 配乐；车声、转向灯、刹车、倒带和切视角的声音都落在画面对应的时刻（代码合成）"""
from pathlib import Path
import numpy as np
from synth import *


def score(m):
    a = assets(m, Path(__file__).parent, music=.3, duck=.42, voice=1.0)
    q = lambda k, d: cue_time(a, k, d)
    brake, near, back = q("急刹", 3.25) - .05, q("只差", 4.36), q("倒回去", 5.57) - .05
    # 开场：货车低沉的发动机声、电动车的轻微风声，到刹车为止
    n = brake
    t = np.arange(int(n * SR)) / SR
    hum = (np.sin(2 * np.pi * 52 * t) + .5 * np.sin(2 * np.pi * 104 * t + .4) + .25 * np.sin(2 * np.pi * 156 * t)) * (1 + .15 * np.sin(2 * np.pi * 13 * t))
    m.put(fade(hum, .3, .15), 0, .07)
    m.put(fade(filt(m.noise(n), "band", (500, 1800)), .4, .1), 0, .05, .3)
    for i in range(4):
        m.put(tick(m, 1500), .2 + i * .7, .12, -.15)
        m.put(tick(m, 1100), .58 + i * .7, .08, -.15)
    # 两声刹车：货车低、电动车高
    for d, lo, hi, g, p in ((0, 700, 1500, .5, -.2), (.03, 1900, 3200, .22, .25)):
        x = filt(m.noise(.75), "band", (lo, hi))
        m.put(fade(x, .02, .5), brake + d, g, p)
    m.put(thud(m, .5), brake + .85, .5)
    m.put(bell(hz(79), 1.2), near, .06)
    # 倒带
    x = filt(m.noise(1.25), "band", (600, 4200)) * (.6 + .4 * np.sign(np.sin(2 * np.pi * 17 * np.arange(int(1.25 * SR)) / SR)))
    m.put(fade(x, .2, .2), back, .14)
    # 每换一个位置，一声低响加一声轻点
    cuts = [back + 1.35, q("黄色", 11.9) - .1, q("再换到", 16.6) - .1, q("你看不到", 21.2) - .1, q("如果", 23.5) - .1, q("换个位置", 26.8) - .1]
    for c in cuts:
        m.put(thud(m, .3), c, .32)
        m.put(tick(m, 1800), c, .14)
    m.put(bell(hz(67), 1.0), q("人不见了", 10.5), .07)
    m.put(woodblock(320, .16), q("你看不到", 21.2) + .75, .2)
    # 对照：两边先后停住
    for d, k in ((1.0, 74), (1.75, 79)):
        m.put(bell(hz(k), 1.2), cuts[4] + d, .05)
    # 只压冒头的峰值，让旁白整体到 −14 LUFS 左右
    x = m.buf / np.abs(m.buf).max()
    k = np.abs(x)
    m.buf[:] = np.where(k > .5, np.sign(x) * (.5 + .27 * np.tanh((k - .5) / .27)), x)
