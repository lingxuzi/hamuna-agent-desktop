"""C-111 桌面穿梭：马林巴般的短促木琴音（FM 钟声取低调制、短衰减）踩着 120 BPM；每次起跳一声轻风、落地是「笃」加一颗马林巴音，落在气泡上偏软、落在唱片上带唱针的细沙声；纸房子一栋一栋弹起来是一串上行小音，盖勾一声闷响加拍手，最后镜头升高时琶音往上收住。时间表与 scene.js 的 PATH111 一致。"""
import numpy as np
from synth import bell, woodblock, pad, clap, whoosh, thud, tick, filt, tt, hz

HOP = [(1.0, 1.42, 76), (1.5, 1.78, 79), (2.0, 2.28, 83), (2.5, 2.95, 84), (4.0, 4.45, 81), (4.5, 4.75, 79), (5.0, 5.25, 83), (5.5, 5.95, 86), (6.0, 6.25, 88)]


def mar(f, d=.45):
    return bell(f, d, 4.0, .7)


def score(m):
    for t0, ch in ((0, (48, 60, 64, 67, 71)), (2.95, (53, 57, 60, 64, 67)), (4.95, (55, 59, 62, 65, 69)), (6.6, (48, 60, 64, 67, 72))):
        m.put(pad([hz(n) for n in ch], min(2.6, m.dur - t0), 1300, .15, .8), t0, .07)
    bass = [48, 48, 53, 53, 57, 57, 55, 55, 48, 48, 53, 53, 55, 55, 48, 48, 48]
    for i in range(17):                                                   # 每拍低音木琴，反拍轻点
        t = i * .5
        m.put(mar(hz(bass[i]), .5), t, .16)
        m.put(woodblock(1500, .04), t + .25, .035, .3)
        if i % 2 and t > .9:
            m.put(clap(m), t, .06)
    m.put(whoosh(m, .25, 600, 2200), .1, .05, -.3)                        # 日期翻开、包裹蹦出来
    m.put(mar(hz(84), .4), .24, .16, -.3)
    m.put(woodblock(700, .07), .62, .15, -.3)
    for a, b, n in HOP:
        m.put(whoosh(m, b - a, 700, 2400), a, .035)
        m.put(mar(hz(n)), b, .24)
        m.put(mar(hz(n - 12)), b, .12)
        m.put(woodblock(760, .08), b, .16)
    for t, n in ((1.1, 72), (1.55, 74), (2.05, 76)):                      # 气泡
        m.put(bell(hz(n + 12), .15, 1.4, .5), t, .08, -.2)
    d = 1.6                                                               # 唱针的细沙声
    t = tt(d)
    m.put(filt(m.noise(d), "band", [1500, 6000]) * np.minimum(1, t / .1) * np.minimum(1, (d - t) / .3), 2.95, .022, .1)
    for i in range(7):                                                    # 纸房子立起
        m.put(mar(hz([72, 74, 76, 79, 81, 84, 86][i]), .3), 4.3 + i * .11, .1, -.3 + i * .1)
    m.put(bell(hz(96), .5, 2, .8), 5.2, .07, .2)
    m.put(thud(m, .25), 6.6, .2, .2)                                      # 放下包裹、盖勾
    m.put(thud(m, .2), 6.78, .3)
    m.put(clap(m), 6.8, .16)
    for i in range(14):
        m.put(tick(m), 6.85 + i * .09, .03, np.sin(i * 2.1) * .6)
    for k, n in enumerate((72, 76, 79, 84, 88, 91)):
        m.put(mar(hz(n), .9), 7.0 + k * .125, .17, -.4 + k * .16)
    for n in (60, 72, 76, 79, 84):
        m.put(mar(hz(n), 1.0), 8.0, .12)
