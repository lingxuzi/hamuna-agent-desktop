"""C-001 水墨：拨弦（Karplus-Strong，像古琴）弹五声音阶，题字每出一个字响一个音，朱印落下是木质闷响；
每次换景先一滴水声、再一阵低沉的风，画竹一节一声低音、撇叶一声轻拨，鱼游过时音往下滑，月出时长音铺开。"""
from synth import string, whoosh, woodblock, thud, drone, pad, bell, hz, tt, SR
import numpy as np


def drip(f=900):
    t = tt(.16); return np.sin(2 * np.pi * np.cumsum(f * (1 + 1.4 * t / .16)) / SR) * np.exp(-t * 26)


def score(m):
    m.put(drone(hz(38), m.dur + .5, wobble=.2), 0, .05)                 # 极低的持续音垫底
    m.put(whoosh(m, 1.6, 180, 900), 0, .22, pan=-.2)                   # 墨晕化开
    m.put(string(m, hz(43), 2.8, damp=.997, bright=.3), .02, .55)      # 开场低音
    for k, n in enumerate([62, 64, 67, 69]):                          # 题字：山 高 水 长
        m.put(string(m, hz(n), 2.0, damp=.995, bright=.45), .5 + k * .22, .42, pan=.15 + k * .08)
    m.put(woodblock(420, .25), 1.92, .5)                               # 朱印落下
    m.put(thud(m, .5), 1.92, .45)
    m.put(string(m, hz(74), 1.2, damp=.994, bright=.6), 2.15, .2, pan=.4)
    for t, p in [(3.0, -.3), (5.35, .2), (7.5, -.2)]:                  # 换景：滴墨、洇开
        m.put(drip(), t - .02, .3, pan=p)
        m.put(whoosh(m, 1.2, 160, 1000), t, .24, pan=p)
    for k in range(5):                                                 # 竹：一节一声
        m.put(string(m, hz([43, 45, 50, 52, 55][k]), 1.2, bright=.35), 3.05 + k * .19, .34, pan=-.3)
    for k in range(7):                                                 # 撇叶
        m.put(string(m, hz([74, 72, 69, 67, 74, 76, 79][k]), .5, damp=.985, bright=.8), 4.14 + k * .1, .16, pan=-.5 + k * .15)
    for k, n in enumerate([67, 64]):                                   # 清 风
        m.put(string(m, hz(n), 1.6, bright=.45), 4.5 + k * .2, .38, pan=.3)
    for k, n in enumerate([69, 67, 64, 62, 64, 57]):                   # 鱼
        m.put(string(m, hz(n), 1.8, damp=.996, bright=.4), 5.6 + k * .3, .34, pan=-.4 + k * .14)
    m.put(drip(700), 6.4, .1, pan=.4); m.put(drip(1100), 7.0, .07, pan=-.4)
    m.put(pad([hz(50), hz(57), hz(62), hz(64)], 2.3, 900, a=.7), 7.45, .24)   # 月
    m.put(string(m, hz(38), 2.4, damp=.997, bright=.3), 7.6, .5)
    for k, n in enumerate([74, 69]):                                   # 月 归
        m.put(string(m, hz(n), 1.6, bright=.5), 8.45 + k * .2, .4, pan=.3)
    m.put(woodblock(420, .25), 9.1, .5); m.put(thud(m, .5), 9.1, .45)
