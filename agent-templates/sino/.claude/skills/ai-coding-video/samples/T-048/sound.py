"""T-048 吃辣后喝什么 23.4 秒：配乐 Doodle menu like song（CC0，92 BPM，第 16 拍接回开头铺满全片）
+ 音乐库的扫风、提示音、落下音效，再加火苗滋滋、咕嘟、秒表滴答几个拟音，时刻和 scene.js 的分镜一致。"""
from pathlib import Path

import numpy as np
from synth import SR, filt, fade, load, thud, tick, tt, woodblock

A = Path(__file__).resolve().parent / "assets"
BEAT, FIRST = 0.652, 0.043         # tools/beats.py 量出来的
SC = (2.6, 7.2, 12.0, 16.2, 20.0)  # 换场


def gulp():
    t = tt(.16); f = 180 + 300 * t / .16
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.sin(np.pi * t / .16) ** 2


def sizzle(m, d):
    t = tt(d); x = filt(m.noise(d), "band", [2500, 9000])
    crack = np.convolve((m.rng.random(len(t)) > .9993) * 3.0, np.exp(-np.arange(200) / 30), "same")
    return (x * .4 + x * crack) * np.minimum(1, t / .1) * np.minimum(1, (d - t) / .3)


def score(m):
    src = load(A / "music.mp3")
    cut, xf = FIRST + 16 * BEAT, int(.08 * SR)
    a, b = src[:int(cut * SR)].copy(), src[int(FIRST * SR) - 1:].copy()
    b = np.concatenate([src[int(cut * SR) - xf:int(cut * SR)] * 0, b])       # 接缝前留出交叠长度
    a[-xf:] *= np.linspace(1, 0, xf)[:, None]
    n = int(m.dur * SR)
    bed = np.concatenate([a[:-xf], a[-xf:] + b[:xf], b[xf:]])[:n]
    m.put(fade(bed, .02, 1.0), 0, .6)

    swish, sel, drop = (load(A / f"{k}.mp3") for k in ("swish", "select", "drop"))
    P = lambda t, g=.4, pan=0: m.put(sel, t, g, pan)
    D = lambda t, g=.55, pan=0: m.put(drop, t, g, pan)
    for t0 in SC:
        m.put(swish, t0 - .05, .55)
    # 1 开场：辣椒宝宝掉下来冒火，两杯饮料、VS
    P(.25); P(.55); m.put(thud(m), .42, .55); m.put(sizzle(m, 2.0), .5, .16)
    P(1.05, pan=-.4); P(1.25, pan=.4); D(1.5, .65)
    # 2 感受器：分子飞过去、通道打开、「好烫」、诺奖
    P(2.8); D(3.2, .6); m.put(sizzle(m, .9), 3.2, .16)
    P(4.0, pan=-.5); P(4.4); P(4.7)
    m.put(woodblock(620, .15), 4.88, .35); m.put(woodblock(900, .15), 5.05, .3)
    D(5.3, .6); P(5.55)
    # 3 实验：72 人数上来，7 杯挨个喝
    P(7.4); P(7.55)
    for k in range(24):
        m.put(tick(m, 2500 + k * 120), 7.75 + k * .029, .16, (k % 6 - 2.5) / 4)
    D(8.45, .5); m.put(thud(m, .3), 8.55, .3)
    for i in range(7):
        P(8.65 + i * .06, .22, .1 + i * .08)
    for k in range(12):                                   # 秒表指针每跳一格一声
        m.put(woodblock(1400, .08), 9.0 + k * .25, .1)
    for i in range(7):
        s0 = 9.0 + i * .4
        m.put(gulp(), s0 + .2, .34); m.put(gulp(), s0 + .29, .28)
        if s0 + .4 < 11.9:
            P(s0 + .4, .28)
    # 4 结果
    P(12.2); P(12.4); D(12.8, .6)
    for i in range(3):
        P(13.1 + i * .15, .4, -.4 + i * .4)
    P(14.0, pan=-.3); D(14.3, .45, .3)
    # 5 为什么
    P(16.4, pan=-.3); P(16.55, pan=.3); P(16.75); P(16.9); P(17.4); P(17.55)
    D(17.8, .55); D(18.15, .45)
    m.put(thud(m, .6), 18.85, .6); m.put(woodblock(380, .25), 18.85, .35)
    # 6 收尾
    P(20.15)
    for k in range(3):
        m.put(gulp(), 20.3 + k * .2, .32)
    D(20.5, .55); P(20.75); P(21.0)
