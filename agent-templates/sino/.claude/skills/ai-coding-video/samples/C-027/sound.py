"""C-027 拼贴：每拍一张纸“拍”上去，就是一记闷响加一声拍手，落下前带一点纸张的沙沙声；
撕页是一长条刺啦声，花一朵朵冒出来配一串拨弦，火车是逐格的喀哒声和一声汽笛，车票、邮戳各一记重拍。"""
from synth import thud, clap, kick, filt, pluck, woodblock, impact, pad, hat, hz, SR
import numpy as np


def rip(m, d):
    x = filt(m.noise(d), "band", (1800, 9000)); n = len(x); t = np.arange(n) / SR
    return x * (.45 + .55 * (np.sin(t * 2 * np.pi * (34 + 60 * t)) > -.2)) * np.linspace(.3, 1, n)


def slap(m, t, v=.5, pan=0):
    m.put(filt(m.noise(.06), "band", (3000, 8000)) * np.linspace(0, 1, len(m.noise(.06))), max(0, t - .06), .2 * v * 2, pan=pan)
    m.put(thud(m, .3), t, v, pan=pan * .5); m.put(clap(m), t, .6 * v, pan=pan)


def score(m):
    beat = .375
    for k in range(8):
        slap(m, k * beat, .5, (-1) ** k * .3)
        if k % 2 == 0: m.put(kick(m), k * beat, .35)
    m.put(filt(m.noise(.3), "band", (1500, 4000)), 6 * beat, .15)         # 马克笔
    m.put(rip(m, .5), 3.0, .5); m.put(kick(m), 3.0, .4)
    for d in (3.375, 3.75):
        slap(m, d, .5)
    sc = [62, 64, 66, 69, 71, 74, 76, 78, 81, 83]
    for i in range(10):                                                   # 开花
        m.put(pluck(hz(sc[i]), .5, 4500), 4.12 + i * .09, .38, pan=(-1) ** i * .4)
    for i in range(4):
        m.put(woodblock(420 + i * 90, .1), 4.5 + i * .1875, .35); m.put(thud(m, .15), 4.5 + i * .1875, .35)
    slap(m, 5.25, .5)
    for b in range(8, 26):
        m.put(kick(m), b * beat, .3); m.put(hat(m), b * beat + .1875, .12)
        m.put(pluck(hz([38, 38, 45, 43][b // 2 % 4]), .35, 900), b * beat, .32)
    for i in range(5):                                                    # 五条纸
        slap(m, 6.375 + i * .08, .35, -.6 + i * .3)
    t = 6.8
    while t < 9.6:                                                        # 火车喀哒，慢慢停
        g = .14 + .1 * max(0, (t - 7.8) / 1.8)
        m.put(woodblock(260, .06), t, .26, pan=-.3 + (t - 6.8) * .2); m.put(woodblock(330, .05), t + .06, .18); t += g * 1.35
    m.put(pad([hz(71), hz(74), hz(77)], .5, 2600, a=.04, rel=.2), 7.15, .3, pan=-.3)   # 汽笛
    m.put(pad([hz(71), hz(74), hz(77)], .3, 2600, a=.04, rel=.15), 8.3, .22, pan=.2)
    slap(m, 7.76, .6); m.put(impact(m), 8.87, .35); slap(m, 8.87, .6, .2)
