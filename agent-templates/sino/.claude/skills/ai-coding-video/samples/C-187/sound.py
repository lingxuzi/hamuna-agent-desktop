"""C-187 吉卜力式手绘动画（9.8 秒）：木吉他式拨弦的三拍子大调小曲，风吹麦浪垫底。
1.3 秒阵风由左扫到右、帽子飞走；近景旋律悬在高音；4.7 秒起奔跑，脚步每 0.308 秒一下、旋律加快，6.02 起跳时停一拍、6.66 落地；8.42 帽子落到猫头上一声轻响，暖和弦收尾。"""
import numpy as np
from synth import string, pluck, bell, pad, whoosh, thud, tick, filt, tt, hz, SR

CUT, JUMP, LAND = (2.6, 4.7, 7.5), (6.02, 6.66), 8.42


def chirp(f0, f1, d):
    t = tt(d)
    return np.sin(2 * np.pi * np.cumsum(f0 + (f1 - f0) * (t / d) ** .6) / SR) * np.sin(np.pi * t / d) ** 2


def score(m):
    def gt(t, n, g=.2, d=1.4, pan=0.0):
        m.put(string(m, hz(n), d, .996, .6), t, g, pan)

    def lead(t, n, g=.2, d=1.1):
        m.put(pluck(hz(n), d, bright=.6), t, g, .1)
        m.put(bell(hz(n), d, ratio=2.0, index=.4), t, g * .3, .1)

    m.put(filt(m.noise(9.8), "band", (250, 1100)), 0, .05)
    rustle = filt(m.noise(7.4), "band", (2600, 7000))
    m.put(rustle * (.6 + .4 * np.sin(2 * np.pi * .55 * tt(7.4))), 0, .025, -.2)
    for t, n in ((.35, 0), (.5, 1), (7.7, 0), (7.85, 1), (9.2, 0)):
        m.put(chirp(3200 + n * 500, 4400 + n * 300, .09), t, .08, .5 - n)
    # 分解和弦：G C G D（慢）→ 奔跑时加快
    for t0, ch in ((0, (43, 55, 59, 62)), (1.3, (48, 55, 60, 64)), (2.6, (52, 55, 59, 64)), (3.65, (50, 57, 62, 66))):
        m.put(pad([hz(n) for n in ch], 1.3, cutoff=900, a=.2, rel=.5), t0, .08)
        for i, k in enumerate((0, 2, 3, 1, 3, 2)):
            gt(t0 + i * .2, ch[k], .2, 1.3, (-.25, 0, .25)[i % 3])
    for t, n in ((.2, 74), (.6, 79), (1.0, 78), (1.3, 76), (2.0, 79), (2.6, 83), (3.2, 81), (3.65, 78), (4.1, 81), (4.4, 86)):
        lead(t, n, .18)
    for k in range(5):
        m.put(whoosh(m, 1.1, 250 + k * 90, 1900), 1.0 + k * .16, .15, -.8 + k * .4)
    st = .308
    for i in range(9):
        t = CUT[1] + i * st
        if JUMP[0] < t < JUMP[1]:
            continue
        m.put(thud(m, .35), t, .24, .1 * (-1) ** i)
        m.put(filt(m.noise(.05), "band", (900, 3200)), t, .10)
        root = (43, 48, 50)[min(2, i // 3)]
        gt(t, root, .22, .6)
        for j, n in enumerate((12, 19)):
            gt(t + .1 + j * .1, root + n, .13, .5, .25 * (-1) ** j)
    for i, n in enumerate((79, 83, 86, 83, 84, 88, 86, 84)):
        lead(CUT[1] + i * st / 2, n, .19, .6)
    m.put(whoosh(m, .62, 400, 2600), JUMP[0], .26)
    lead(JUMP[0], 91, .24, 1.0)
    m.put(thud(m, .8), JUMP[1], .40)
    for i, n in enumerate((86, 83, 79)):
        lead(JUMP[1] + .1 + i * st, n, .19, .7)
    for t0, ch in ((7.5, (48, 55, 60, 64, 67)), (8.42, (43, 55, 59, 62, 67))):
        m.put(pad([hz(n) for n in ch], 1.35 if t0 > 8 else .9, cutoff=1300, a=.12, rel=.5), t0, .15)
        for i, n in enumerate(ch):
            gt(t0 + i * .09, n, .21, 1.4, (i - 2) * .15)
    for t, n in ((7.5, 76), (7.8, 79), (8.1, 81), (8.72, 83), (9.0, 86), (9.25, 91)):
        lead(t, n, .19, 1.0)
    m.put(filt(m.noise(.09), "band", (500, 2400)), LAND, .28)
    m.put(thud(m, .3), LAND, .25)
    mew = tt(.34)
    f = 620 + 260 * np.sin(np.pi * mew / .34)
    m.put(np.sin(2 * np.pi * np.cumsum(f) / SR + 1.2 * np.sin(4 * np.pi * np.cumsum(f) / SR)) * np.sin(np.pi * mew / .34) ** 1.5, LAND + .22, .07, .3)
