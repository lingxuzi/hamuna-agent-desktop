"""C-198 HyperFrames 编排发布片（10 秒）：键盘敲字声带着轻快的拨弦，每敲完一行、画面多一层就落一个音；
2.55 秒画面撑满时鼓点进来，火车轮子的节奏一路跟着；4.5 秒四层依次拉开；6.85 秒胶片机哒哒走片、计数一路升高；8.35 秒落版重音，出片完成叮一声。"""
from synth import pluck, bell, pad, whoosh, kick, hat, thud, tick, impact, riser, filt, hz

CUT = (2.55, 4.5, 6.85, 8.35)


def score(m):
    def note(t, n, g=.2, d=.5, pan=0.0):
        m.put(pluck(hz(n), d, bright=.7), t, g, pan=pan)
        m.put(bell(hz(n), d, ratio=2.0, index=.5), t, g * .3, pan=pan)

    t = .04
    while t < 2.16:                                                       # 敲键盘
        m.put(tick(m, m.rng.uniform(1500, 3400)), t, .10, pan=m.rng.uniform(-.4, 0))
        t += m.rng.uniform(.035, .075)
    for t, n in ((.40, 67), (.68, 71), (.96, 74), (1.24, 76), (1.56, 79), (2.16, 83)):
        note(t, n, .26, .9, .25)
        m.put(thud(m, .3), t, .20)
    m.put(whoosh(m, .7, 300, 2600), 2.2, .24)
    beat = .325
    prog = ((43, 55, 59, 62), (48, 55, 60, 64), (45, 57, 60, 64), (50, 57, 62, 66))
    for b in range(18):                                                   # 2.55–8.35 秒：4 拍一换和弦
        t0, ch = CUT[0] + b * beat, prog[(b // 4) % 4]
        if t0 > CUT[3] - .1:
            break
        m.put(kick(m), t0, .34)
        m.put(hat(m), t0 + beat / 2, .10, pan=.2)
        m.put(pluck(hz(ch[0] - (0 if b % 2 else 12)), .4, bright=.35), t0, .34)
        for j in range(2):
            note(t0 + j * beat / 2, ch[1 + (b * 2 + j) % 3] + 12, .15, .4, .3 * (-1) ** j)
        for j in (0, .08):                                                # 车轮过轨缝
            m.put(filt(m.noise(.04), "band", (700, 2600)), t0 + j, .10, pan=-.2)
        if b % 4 == 0:
            m.put(pad([hz(n) for n in ch], beat * 4, cutoff=1500, a=.05, rel=.3), t0, .10)
    for i, n in enumerate((79, 83, 86, 83, 88, 86)):
        note(CUT[0] + i * beat, n, .20, .7, .1)
    m.put(whoosh(m, .9, 500, 4200), 3.15, .16, pan=.2)
    m.put(whoosh(m, .7, 260, 1500), 4.75, .22)
    for i in range(5):                                                    # 五层标签依次出现
        note(CUT[1] + .78 + i * .09, (74, 76, 79, 83, 86)[i], .20, .6, .5)
    m.put(riser(m, 1.45), 6.9, .15)
    for i in range(34):                                                   # 走片
        m.put(tick(m, 900 + i * 45), 6.85 + i * .0365, .10, pan=.3 * (-1) ** i)
    m.put(impact(m), CUT[3], .34)
    m.put(kick(m), CUT[3], .40)
    for i, n in enumerate((43, 55, 62, 67, 71, 74, 79)):
        note(CUT[3] + i * .03, n, .16, 1.5, (i - 3) * .12)
    m.put(pad([hz(n) for n in (43, 55, 59, 62, 67)], 1.55, cutoff=1900, a=.02, rel=.6), CUT[3], .17)
    for i in range(9):
        m.put(tick(m, 2200 + 200 * (i % 3)), 8.85 + i * .042, .10)
    for t, n in ((9.58, 86), (9.66, 91)):
        note(t, n, .26, .34, .1)
