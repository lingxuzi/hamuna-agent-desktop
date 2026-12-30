"""C-077 音乐可视化：和画面共用一张节拍表。每个半拍一颗钟声（音高按表循环），每拍底鼓；
四段依次加料：长音铺底 → 锯齿低音和踩镲 → 拨弦琶音和拍手 → 全部叠上，最后一拍收成一声长钟。"""
from synth import pad, bell, kick, hat, clap, saw, pluck, riser, impact, whoosh, hz


def score(m):
    beat = 60 / 160
    for k, (t, c) in enumerate([(0, (57, 64, 69, 72)), (3, (53, 60, 65, 69)), (5.25, (48, 55, 64, 67)), (7.5, (55, 62, 67, 71))]):
        m.put(pad([hz(n) for n in c], 3 if k == 0 else 2.3, 1600 + k * 300, a=.3), t, .18)
    scale = [69, 72, 74, 76, 79, 81, 84, 86]
    for k in range(49):                                                   # 和画面的 VIZ_HITS 一致
        m.put(bell(hz(scale[(k * 3) % 8]), .8, ratio=2.0, index=1.2), (k + 1) * beat / 2, .2 if k < 16 else .15, pan=((k * 2.39996) % 2) - 1)
    root = [33, 33, 33, 33, 29, 29, 29, 36, 36, 36, 31, 31, 31]
    for b in range(25):
        m.put(kick(m), b * beat, .42)
        if b >= 8:
            m.put(hat(m), b * beat + beat / 2, .14)
            for q in (0, .5):
                m.put(saw(hz(root[b // 2] + 12 * (q > 0)), beat / 2 - .03, 700), (b + q) * beat, .24)
        if b >= 14 and b % 2: m.put(clap(m), b * beat, .28)
        if b >= 14:
            for q in range(4):
                m.put(pluck(hz(scale[(b * 3 + q * 2) % 8] + (12 if b >= 20 else 0)), .25, 5500), (b + q / 4) * beat, .13, pan=(-1) ** q * .5)
    for t in (2.6, 4.85, 7.1):
        m.put(riser(m, .4), t, .25)
    for t in (3, 5.25, 7.5):
        m.put(impact(m), t, .4)
    m.put(whoosh(m, .35, 5000, 400), 9.36, .3); m.put(bell(hz(81), .6, ratio=2.0, index=1.4), 9.6, .3)
