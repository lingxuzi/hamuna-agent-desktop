"""C-002 水彩：暖色长音铺底，每落一笔颜色是一声轻柔的拨弦；清水刷过时一阵水声，
花瓣一片片洇开时音往上走，拉远成地图时和弦打开，标注写上去是几声小铃。"""
from synth import pad, pluck, bell, whoosh, string, filt, hz, tt
import numpy as np


def score(m):
    m.put(pad([hz(60), hz(64), hz(67), hz(72)], 4.0, 1500, a=.6), 0, .2)
    m.put(pad([hz(57), hz(64), hz(69), hz(71)], 3.1, 1500, a=.5), 3.6, .2)
    m.put(pad([hz(53), hz(60), hz(65), hz(69), hz(72)], 3.4, 1800, a=.5), 6.3, .24)
    notes = [72, 74, 76, 79, 81, 84, 79, 81, 84, 86, 88, 91]
    for k, d in enumerate([.05, .25, .5, .55, .8, 1.05, 1.2, 1.4, 1.6, 1.75, 1.95, 2.0]):       # 风景里每块颜色
        m.put(pluck(hz(notes[k]), .6, bright=2200), d, .2, pan=-.5 + k * .09)
    n = filt(m.noise(1.0), "band", [2500, 6000]) * (.5 + .5 * np.sin(tt(1.0) * 40))              # 铅笔
    m.put(n, 1.0, .05)
    for k, f in enumerate([84, 88, 91]):                                                       # 题字
        m.put(bell(hz(f), 1.4, ratio=2.0, index=1.0), 2.15 + k * .12, .14)
    m.put(whoosh(m, .8, 500, 2600), 3.4, .3, pan=-.2)                                          # 清水刷过
    m.put(filt(m.noise(.7), "band", [900, 2200]) * np.exp(-tt(.7) * 5), 3.55, .16, pan=.3)
    for k, n in enumerate([64, 69, 71, 76, 81]):                                               # 五片花瓣
        m.put(string(m, hz(n), 1.4, bright=.5), 3.95 + k * .13, .32, pan=-.2 + k * .1)
    for k in range(6):                                                                         # 小花、溅点
        m.put(pluck(hz(83 + (k * 5) % 9), .35, bright=3000), 4.4 + k * .12, .1, pan=m.rng.uniform(-.6, .6))
    m.put(bell(hz(76), 1.2, ratio=2.0, index=1.0), 5.25, .16)
    m.put(whoosh(m, 1.1, 1800, 400), 6.35, .2)                                                 # 拉远
    for k, n in enumerate([65, 69, 72, 76, 77, 81]):
        m.put(string(m, hz(n), 1.6, bright=.45), 6.5 + k * .17, .28, pan=-.4 + k * .16)
    for k, n in enumerate([84, 86, 88, 91, 93]):                                               # 五个标注
        m.put(bell(hz(n), .8, ratio=3.0, index=.8), 7.75 + k * .1, .1, pan=-.4 + k * .2)
    m.put(string(m, hz(53), 1.6, bright=.3), 8.15, .4)
    m.put(bell(hz(81), 1.3, ratio=2.0, index=1.0), 8.3, .14)
