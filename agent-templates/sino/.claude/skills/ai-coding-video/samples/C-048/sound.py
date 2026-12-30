"""C-048 1930 年代橡皮管卡通：老放映机的咔嗒声打底，走路时拨弦贝斯一步一音、方波吹小号味的旋律；
乐队那段加上敲桶的闷响和摇摆踩镲，大特写是一阵闹铃，圈出时吹一声下滑的滑哨。"""
from synth import tick, woodblock, hat, pluck, square, bell, whoosh, thud, kick, hum, filt, hz, tt, SR
import numpy as np

B = .375


def slide(f0, f1, d):
    t = tt(d); f = f0 * (f1 / f0) ** (t / d) * (1 + .012 * np.sin(2 * np.pi * 7 * t))
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.minimum(1, t / .03) * np.minimum(1, (d - t) / .06)


def score(m):
    m.put(hum(60, m.dur), 0, .04)
    for k in range(int(m.dur * 12)):
        m.put(tick(m, 1500), k / 12, .04)                                  # 放映机
    for k in range(5):                                                     # 片名：两只铃铛各抖一阵
        m.put(bell(hz(88 + k % 2 * 3), .35, ratio=2.7), .05 + k * .07, .13, pan=(-1) ** k * .3)
    for k, n in enumerate([60, 64, 67, 72]):
        m.put(square(hz(n), .3, duty=.3, dec=.2), .55 + k * .14, .1)
    m.put(slide(300, 1100, .4), 1.5, .16)                                  # 圈入
    bass = [43, 50, 47, 50, 48, 55, 50, 54]
    mel = [67, 71, 74, 76, 74, 71, 72, 74, 79, 76, 74, 71, 69, 71, 72, 74]
    for b in range(4, 19):                                                 # 逛街 + 乐队：每拍一步
        t = b * B
        m.put(pluck(hz(bass[(b - 4) % 8]), .34, bright=800), t, .5)
        m.put(woodblock(900 if b % 2 else 650, .1), t, .24, pan=(-1) ** b * .2)
        m.put(square(hz(mel[b - 4]), B * .9, duty=.3, dec=.25), t, .08, pan=-.2)
        if b % 3 == 1:
            m.put(square(hz(mel[b - 4] + 4), B * .4, duty=.3, dec=.12), t + B * .66, .06, pan=-.1)
    m.put(whoosh(m, .6, 300, 2500), 4.08, .3)                              # 路灯扫过
    for b in range(12, 19):                                                # 敲桶：左右手轮流
        t = b * B; s = -1 if b % 2 == 0 else 1
        m.put(kick(m), t, .3); m.put(thud(m, .2), t, .35, pan=s * .35); m.put(woodblock(1500 if s > 0 else 1200, .1), t, .22, pan=s * .35)
        m.put(hat(m), t + B * .66, .16, pan=.3)
        for n in (59, 62, 65):
            m.put(pluck(hz(n), .2, bright=2600), t + B * .5, .1, pan=-.5)  # 钢琴
        m.put(filt(square(hz(74 + (b % 3) * 2), B * .6, duty=.2, dec=.3), "band", [500, 3000]), t + B * .5, .14, pan=.5)   # 小号
    for k in range(27):                                                    # 闹铃
        m.put(bell(hz(91 if k % 2 else 88), .22, ratio=2.7, index=2.5), 7.125 + k / 18, .2, pan=(-1) ** k * .4)
    m.put(woodblock(1100, .12), 8.78, .4)                                  # 眨眼
    m.put(slide(1000, 240, .4), 8.86, .2)                                  # 圈出
    m.put(thud(m, .3), 9.28, .5)
    m.put(pluck(hz(43), .3, bright=900), 9.28, .4)
