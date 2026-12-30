"""C-019 Risograph：印刷机滚筒的咔嗒声一直走着，每换一版一阵纸声加一记闷响；轻快的鼓点和拨音旋律，
水果叠色时每成一种颜色响一组和弦，猫骑车时加车铃，最后印张落进纸堆。"""
from synth import tick, kick, hat, pluck, bell, whoosh, thud, clap, string, hz


def score(m):
    for k in range(int(m.dur * 8)):
        m.put(tick(m, 2200), k / 8, .1, pan=-.3)                           # 滚筒
    for t in (0, .28, .56, 2.7, 2.81, 2.92, 5.33, 5.44, 5.55):             # 一版一版过机
        m.put(whoosh(m, .3, 500, 2400), t, .2, pan=.3); m.put(thud(m, .25), t + .28, .3)
    for b in range(25):
        t = b * .375
        if t >= 8.25: break
        m.put(kick(m), t, .42 if b % 2 == 0 else .2); m.put(hat(m), t + .1875, .15)
        if b % 4 == 2: m.put(clap(m), t, .2)
        m.put(string(m, hz([48, 48, 53, 55][b // 4 % 4]), .5, bright=.35), t, .3)
    A = [72, 76, 79, 76, 81, 79, 84, 88]; B = [76, 79, 84, 79, 86, 84, 88, 91]
    for k in range(22):
        m.put(pluck(hz((A if k // 8 % 2 == 0 else B)[k % 8]), .3, bright=3500), k * .375, .2, pan=.3)
    for k, n in enumerate([84, 88, 91]):
        m.put(bell(hz(n), 1.4, ratio=2.0, index=1.0), 1.5 + k * .1, .12)
    for t, ch in [(3.95, (72, 76, 79)), (4.325, (74, 77, 81)), (4.7, (76, 79, 84))]:      # 叠出一种新颜色
        for i, n in enumerate(ch): m.put(bell(hz(n + 12), 1.0, ratio=2, index=.9), t + i * .03, .13, pan=-.4 + i * .4)
    for t in (6.0, 6.12, 7.5, 7.62):                                       # 车铃
        m.put(bell(hz(98), .5, ratio=2.7, index=1.6), t, .13, pan=.3)
    m.put(whoosh(m, .5, 400, 1800), 8.25, .24); m.put(thud(m, .4), 8.78, .55)
    for i, n in enumerate([72, 76, 79, 84]):
        m.put(pluck(hz(n), .8, bright=3000), 8.8 + i * .03, .26, pan=-.3 + i * .2)
    m.put(bell(hz(96), 1.0, ratio=2, index=.8), 8.95, .1)
