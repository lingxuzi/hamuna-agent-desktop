"""G-057 拾温随行杯 15 秒：配乐 Menu Music（CC0，120 BPM，第一拍对齐 0 秒，切镜都落在拍上）
+ 音乐库的扫风、提示音、落下音效，再加时钟滴答、倒水、按键几个拟音，都放在动作发生的时刻。"""
from pathlib import Path

import numpy as np
from synth import SR, filt, fade, load, thud, tick, tt, woodblock

A = Path(__file__).resolve().parent / "assets"
FIRST = 0.031                      # tools/beats.py 量出来的第一拍
CUTS = (3.0, 6.0, 9.0, 11.5, 13.5)


def score(m):
    mus = load(A / "music.mp3")[int(FIRST * SR):]
    m.put(fade(mus, .02, 1.0), 0, .6)
    swish, sel, drop = (load(A / f"{n}.mp3") for n in ("swish", "select", "drop"))
    for t0 in CUTS:                                      # 转场
        m.put(swish, t0 - .12, .5)

    t0, gap, i = .4, .22, 0                              # 第 1 镜：时钟快转，滴答越来越密
    while t0 < 1.9:
        m.put(tick(m, 3200 if i % 2 else 2600), t0, .2, -.2)
        t0 += gap; gap = max(.045, gap * .85); i += 1
    m.put(drop, 1.98, .6)                                # 「保温 6 小时以上」弹出
    m.put(drop, 3.6, .55, .3)                            # 第 2 镜：「新品」标

    d = 1.55                                             # 第 3 镜：倒咖啡，水声随液面升高
    x, nz = tt(d), m.noise(d)
    water = np.zeros_like(x)
    for k in range(5):
        lo = 500 + 320 * k
        water += filt(nz, "band", [lo, lo + 500]) * np.clip(1 - np.abs(x / d - k / 5 - .1) * 3.5, 0, 1)
    water *= (.6 + .4 * np.abs(np.sin(2 * np.pi * 7 * x))) * np.minimum(1, x * 8) * np.minimum(1, (d - x) * 6)
    m.put(water, 6.35, .5, .25)
    m.put(drop, 7.9, .6)                                 # 倒满，数字到 450

    m.put(woodblock(700, .12), 9.9, .35)                 # 第 4 镜：按下按钮
    m.put(tick(m, 1800), 9.92, .4)
    m.put(sel, 10.1, .4, -.2)                            # 「一键」标签
    m.put(thud(m, .45), 12.3, .7)                        # 第 5 镜：落进杯架
    m.put(woodblock(420, .2), 12.3, .25)
    for i in range(4):                                   # 第 6 镜：四张卡依次出现
        m.put(sel, 13.86 + i * .07, .32, -.3 + i * .2)
