"""C-189 皮克斯式 3D 动画：窗外很轻的风雪声垫底。茶杯三跳进来，每一落是一声瓷器的「叮」；敲两下壶身，茶壶惊醒，壶盖弹起又落回「当啷」；杯子发抖是一串细碎的瓷响；倒茶是水声，音高随杯子变满往上走；最后杯子跳到壶边靠过去，拨弦小曲落在暖和的大七和弦上。"""
import numpy as np
from synth import woodblock, thud, bell, pluck, pad, whoosh, filt, tt, hz, SR

HOPS = [1.0, 1.42]          # 与 scene.js 的 HOPS189 落地时刻一致（第一跳 0.55 单列）


def boing(f0, f1, d, wob=9.):
    t = tt(d)
    f = f0 * (f1 / f0) ** (t / d) * (1 + .05 * np.sin(2 * np.pi * wob * t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 3.5) * np.minimum(1, t / .005)


def clink(m, t, f=2300, v=.12, pan=.25):
    m.put(bell(f, .35, 2.76, 1.1), t, v, pan)
    m.put(woodblock(f * .42, .05), t, v * 1.1, pan)


def score(m):
    m.put(filt(m.noise(m.dur), "band", [180, 700]) * (1 + .5 * np.sin(2 * np.pi * .23 * tt(m.dur))), 0, .05)
    for k, t in enumerate([.55] + HOPS):
        clink(m, t, 2300 + k * 90, .12, .5 - k * .15)
        m.put(boing(420, 640, .16), t - .4, .07, .4)
    for t in (1.62, 1.86):                                    # 敲壶
        clink(m, t, 1700, .14, 0)
        m.put(thud(m, .2), t, .12)
    m.put(boing(260, 760, .4), 2.04, .2, -.2)                 # 惊跳
    for i, t in enumerate((2.62, 2.74, 2.83)):                # 壶盖落回
        clink(m, t, 1250, .16 / (i + 1), -.2)
    for i in range(30):                                       # 发抖
        t = 2.55 + i * .043
        m.put(bell(2600 + (i * 577) % 500, .08, 2.76, .8), t, .018, .3)
    m.put(boing(300, 210, .5, 5), 3.5, .1, -.2)               # 后仰预备
    m.put(whoosh(m, .45, 300, 1200), 3.95, .06, -.1)
    d = 1.1                                                   # 倒水：气泡声越来越高
    t = tt(d)
    n = filt(m.noise(d), "band", [500, 2600]) * np.minimum(1, t / .06) * np.minimum(1, (d - t) / .08)
    m.put(n, 4.44, .16, .15)
    for i in range(46):
        q = i / 46
        u = tt(.05)
        m.put(np.sin(2 * np.pi * (420 + 700 * q + (i * 331) % 160) * u * (1 + 3 * u)) * np.exp(-u * 60), 4.5 + q * .95, .06, .15)
    for t in (5.9, 6.06):
        m.put(boing(900, 1500, .08), t, .06, .15)
    clink(m, 5.72, 1250, .08, -.2)
    for t in (6.42, 6.88, 7.7):                               # 开心的小跳
        clink(m, t, 2500, .11, .2)
        m.put(boing(480, 820, .18), t - .26, .1, .2)
    m.put(pad([hz(53), hz(60), hz(64), hz(69)], 3.6, 1100, .8, 1.0), 5.8, .1)
    for t, n in ((0.5, 72), (1.0, 76), (1.42, 79), (6.0, 77), (6.3, 81), (6.6, 84), (7.0, 81), (7.4, 79), (7.8, 77), (8.2, 72), (8.35, 76), (8.5, 81)):
        m.put(pluck(hz(n), .8, 2600), t, .09, -.15)
