"""C-064 终端 ASCII：开机低频，一路细碎的键盘声，底下是 CRT 电源的嗡嗡声和一行方波低音；
滚屏一阵快速嘀嗒，猫“喵”一声滑音，换琥珀色一声高频充电，飞行是起伏的长音；字符雨落下变成一片随机短音，关机一声下坠。"""
from synth import thud, hum, tt, filt, saw, beep, hz, tick, whoosh, square, drone, kick, impact, SR
import numpy as np


def key(m):
    """一次按键：中频带通噪声，很短"""
    t = tt(.03)
    f = 1200 + 900 * m.rng.random()
    return filt(m.noise(.03), "band", [f, f * 2.2]) * np.exp(-t / .006)


def slide(f0, f1, d, up=.3):
    t = tt(d); f = np.where(t < d * up, f0 + (f1 - f0) * t / (d * up), f1 + (f0 * .8 - f1) * (t - d * up) / (d * (1 - up)))
    p = 2 * np.pi * np.cumsum(f) / SR
    return (np.sin(p) + .4 * np.sin(2 * p) + .2 * np.sin(3 * p)) * np.sin(np.pi * t / d) ** .6


def score(m):
    m.put(thud(m, .6), 0, .5)                                          # 开机
    m.put(hum(60, 9.5), 0, .08)                                        # CRT 电源声
    for a, b in ((0, 1.6), (3.1, 3.6), (5.6, 6.0), (8.5, 9.2)):        # 打字
        t = a
        while t < b:
            m.put(key(m), t + .004 * m.rng.random(), .35 + .2 * m.rng.random(), pan=m.rng.uniform(-.3, .3)); t += 1 / 47
    beat = .375
    for b in range(int(9.375 / (beat / 2))):                           # 低音八分音符
        n = [33, 33, 45, 33, 36, 33, 43, 31][b % 8] + (3 if 30 <= b < 40 else 0)
        m.put(saw(hz(n), beat / 2 - .03, 500), b * beat / 2, .3)
        if b >= 16 and b % 2 == 0: m.put(kick(m), b * beat / 2, .28)
    m.put(beep(1760, .12), 2.8, .25)                                   # 进度 100%
    for k in range(10):
        m.put(tick(m, 1800 + 120 * k), 2.86 + k * .03, .2)             # 滚屏
    m.put(slide(520, 880, .5), 4.3, .3, pan=.2)                        # 喵
    m.put(beep(2400, .05), 4.12, .12)
    m.put(whoosh(m, .4, 800, 7000), 5.45, .3); m.put(impact(m), 5.625, .4)
    m.put(drone(hz(45), 1.9, .5), 5.65, .3); m.put(whoosh(m, 1.7, 300, 1400), 5.7, .3)
    for k in range(70):                                                # 字符雨
        t = 7.5 + 1.25 * (k / 70) ** .8
        m.put(square(hz([69, 72, 76, 79, 81, 84][int(m.rng.random() * 6)] + 12), .05, dec=.02), t, .09, pan=m.rng.uniform(-.8, .8))
    for k, n in enumerate([57, 64, 69, 76]):
        m.put(square(hz(n), .5, dec=.25), 8.6 + k * .05, .14)
    m.put(slide(1800, 60, .35, .02), 9.36, .3); m.put(thud(m, .3), 9.38, .4)
