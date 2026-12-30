"""T-059：旁白（语音合成的公开音色）+ CC0 配乐；日程块落下、切卡、上台阶、来消息、过考期、收尾各有对应的音效"""
from pathlib import Path
from synth import assets, whoosh, tick, woodblock, bell, beep, thud, pluck


def score(m):
    assets(m, Path(__file__).parent, music=.42, duck=.5)
    for i, t in enumerate((.3, .5, .7, .9, 1.08, 1.24, 1.4, 1.55, 1.74, 2.02, 2.24)):      # 日程一块块落下
        m.put(woodblock(420 + (i * 137) % 260, .12), t + .12, .13, (-1) ** i * .3)
    m.put(whoosh(m, .7, 500, 2600), 2.7, .12)                                              # 线缠起来
    m.put(whoosh(m, .8, 300, 2200), 3.5, .26)                                              # 拉直
    for t in (5.94, 5.98):                                                                 # 切两刀
        m.put(tick(m, 4200), t, .3)
    m.put(thud(m, .35), 6.06, .3)
    for i, t in enumerate((7.05, 8.1, 9.1)):                                               # 三步，一步比一步高
        m.put(pluck((523.25, 659.25, 783.99)[i], .5), t, .2)
        m.put(thud(m, .25), t, .16)
    m.put(whoosh(m, .8, 300, 2400), 10.2, .24)
    for f, t in ((880, 11.3), (1175, 11.4), (1319, 12.65)):                                # 督学消息、补上一讲
        m.put(beep(f, .12), t, .1)
    m.put(whoosh(m, .9, 900, 250), 13.2, .2)                                               # 入夜
    for i in range(8):
        m.put(tick(m, 2600), 13.25 + i * .11, .1)
    m.put(beep(784, .1), 14.15, .1)
    m.put(beep(1047, .12), 15.15, .1)
    for i in range(3):
        m.put(tick(m, 3400), 15.5 + i * .32, .16)
    m.put(whoosh(m, .8, 300, 2400), 16.95, .24)
    m.put(woodblock(360, .2), 18.65, .2)
    m.put(pluck(659.25, .5), 20.5, .2)
    m.put(pluck(987.77, .6), 20.62, .18)
    m.put(whoosh(m, .9, 300, 2800), 21.45, .26)
    m.put(bell(1174.7, 2.2), 23.7, .1)
    for i in range(3):                                                                     # 三个卖点逐条打勾
        m.put(tick(m, 3400), 24.65 + i * .5, .16)
