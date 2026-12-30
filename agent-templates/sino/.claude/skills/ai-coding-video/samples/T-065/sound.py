"""T-065 建筑分步搭起来：旁白 + CC0 配乐；铅笔画线、浇筑、立柱、铺板、装墙、玻璃、屋架落位和开灯都在构件出现的那一刻出声（代码合成）"""
from pathlib import Path
import numpy as np
from synth import *


def score(m):
    a = assets(m, Path(__file__).parent, music=.26, duck=.42, voice=1.0)
    q = lambda k, d: cue_time(a, k, d)
    base, fill, ground = q("打地基", 5) - .15, q("回填土", 6), q("浇首层", 6.8) - .05
    # 铅笔在纸上画线
    for i in range(16):
        m.put(filt(m.noise(.13), "band", (2600, 6500)) * np.hanning(int(.13 * SR)), .15 + i * .19, .07, -.2 + (i % 5) * .1)
    # 地基落位、回填、浇地面
    for i in range(9):
        m.put(thud(m, .22), base + i * .05, .16, -.4 + i * .1)
    m.put(filt(m.noise(.8), "band", (250, 1400)) * np.hanning(int(.8 * SR)), fill, .16)
    m.put(filt(m.noise(.8), "band", (150, 700)) * np.hanning(int(.8 * SR)), ground, .3)
    # 柱子：由低到高一串木块声；楼板：一排闷响
    for k, t in enumerate((q("柱子和", 7.8) - .05, q("再立柱", 10.8) - .05, q("一层一层", 12.3))):
        for i in range(8):
            m.put(woodblock(420 + k * 90 + i * 26, .12), t + .25 + i * .04, .09, -.35 + i * .1)
    for t in (q("托住", 9.2), q("再铺板", 11.5) - .05, q("铺到顶", 13.2) - .1):
        for i in range(6):
            m.put(thud(m, .18), t + .55 + i * .06, .17, -.3 + i * .12)
    m.put(thud(m, .5), q("铺到顶", 13.2) + .75, .4)
    # 外墙三层，一层一阵；门窗：玻璃的细响
    wall, win, roof = q("才轮到", 15.6) - .1, q("装门窗", 18.2) - .2, q("架起坡", 19.5) - .3
    for k in range(3):
        for i in range(7):
            m.put(woodblock(300 + k * 60, .1), wall + k * (win - wall) / 3 + .25 + i * .09, .09, -.3 + i * .1)
    for i in range(7):
        m.put(bell(hz(84 + [0, 3, 7, 10, 12, 15, 19][i]), .5), win + .3 + i * .09, .025, -.3 + i * .1)
    # 屋架、屋面板、雨水
    for i in range(3):
        m.put(woodblock(520 - i * 60, .16), roof + .35 + i * .12, .16, -.3 + i * .3)
        m.put(thud(m, .25), roof + 1.0 + i * .2, .22, -.3 + i * .3)
    r, n = q("雨水", 20.6), q("天黑", 22) - .1
    x = filt(m.noise(n - r + .3), "band", (1800, 7000))
    m.put(fade(x, .25, .4), r - .1, .05)
    # 灯一层层亮
    lt = q("灯亮", 22.5)
    for k in range(4):
        m.put(tick(m, 1900), lt + k * .28, .2, -.2 + k * .1)
        m.put(bell(hz([64, 68, 71, 76][k]), 1.8), lt + k * .28, .05, -.2 + k * .1)
    # 只压冒头的峰值，让旁白整体到 −14 LUFS 左右
    x = m.buf / np.abs(m.buf).max()
    k = np.abs(x)
    m.buf[:] = np.where(k > .5, np.sign(x) * (.5 + .27 * np.tanh((k - .5) / .27)), x)
