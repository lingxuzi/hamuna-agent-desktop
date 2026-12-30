"""T-066 手肘为什么会麻：旁白 + CC0 配乐；磕桌角、皮肤变透明、信号沿神经跑、切面弹出和桌角一压各有声音（代码合成）"""
from pathlib import Path
import numpy as np
from synth import *


def score(m):
    a = assets(m, Path(__file__).parent, music=.24, duck=.42, voice=1.0)
    q = lambda k, d: cue_time(a, k, d)
    zap = lambda d, f0, f1: fade(np.sin(2 * np.pi * np.cumsum(np.linspace(f0, f1, int(d * SR))) / SR) * (.6 + .4 * np.sign(np.sin(2 * np.pi * 38 * tt(d)))), .02, d * .4)
    # 落下来、磕到桌角、一阵麻
    m.put(whoosh(m, .5, 300, 1400), .38, .16)
    m.put(thud(m, .35), .85, .85); m.put(woodblock(300, .16), .85, .5)
    m.put(zap(.9, 900, 500), .92, .05)
    # 皮肤变透明
    x = q("撞到的", 5)
    m.put(whoosh(m, 1.4, 400, 3600), x - .2, .13)
    m.put(bell(hz(76), 1.8), q("叫尺神经", 7), .07)
    # 信号一路下去：音越走越高
    marks = [q("它从上臂", 9), q("绕到手肘", 10), q("再顺着", 12), q("通到小指", 13)]
    for i, t in enumerate(marks):
        m.put(pluck(hz([64, 69, 71, 76][i]), .5, 3200), t, .12, -.3 + i * .2)
    m.put(zap(.6, 700, 1100), marks[-1] + .3, .035, .3)
    # 两个切面、桌角压上去
    for t, n in ((q("在上臂", 15) - .15, 60), (q("到了手肘", 17) - .1, 64)):
        m.put(tick(m, 1500), t, .22); m.put(bell(hz(n + 12), 1.2), t, .05)
    p = q("桌角一磕", 21)
    m.put(thud(m, .3), p + .3, .6, -.3); m.put(woodblock(300, .14), p + .32, .45, .1)
    m.put(zap(.8, 900, 600), p + .45, .05, .1)
    # 三段信号反复跑，落版
    b, e = q("所以疼", 23), q("俗称", 29)
    for i in range(int((e - b) / .38)):
        m.put(tick(m, 2200 + i % 3 * 300), b + .2 + i * .383, .07, .1 + .1 * (i % 3))
    m.put(bell(hz(69), 2.4), e, .08); m.put(bell(hz(76), 2.4), q("其实是", 30), .1)
    x = m.buf / np.abs(m.buf).max(); k = np.abs(x)                      # 只压冒头的峰值，让旁白够响
    m.buf[:] = np.where(k > .5, np.sign(x) * (.5 + .27 * np.tanh((k - .5) / .27)), x)
