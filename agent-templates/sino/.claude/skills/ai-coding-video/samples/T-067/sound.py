"""T-067 三个角色讲新品：三段对白 + CC0 配乐；翻页、小豆蹦、刺头炸刺、倒水、盖章各有声音（代码合成）"""
from pathlib import Path
import numpy as np
from synth import *


def score(m):
    a = assets(m, Path(__file__).parent, music=.2, duck=.45, voice=1.0)
    q = lambda k, d: cue_time(a, k, d)
    # 画板翻页
    for t in (q("别慌", 4.3), q("盆底", 9.8) - .2, q("三步", 15.7) - .15, q("等等", 20.5) - .05, q("还有", 31.9) - .15, q("记住啦", 37) - .1):
        x = filt(m.noise(.34), "band", (900, 6000)) * np.hanning(int(.34 * SR)); m.put(x, t, .16, .3)
    for i in range(10):
        m.put(tick(m, 1500 + i * 70), 1.6 + i * .07, .07, .3)
    m.put(bell(hz(76), 1.6), q("名叫", 5.3) + .15, .09, .3); m.put(bell(hz(83), 1.6), q("名叫", 5.3) + .3, .06, .3)
    # 三步：每步一声，水箱加满是一串往上走的水泡
    for i, k in enumerate(("穿好", "种上土", "把水箱")):
        m.put(woodblock(560 + i * 130, .14), q(k, 16 + i), .2, .1 + i * .15)
    w, f = q("把水箱", 17.6), q("就是满了", 19.4)
    for i in range(12):
        m.put(beep(420 + i * 55, .05), w + .1 + i * (f - w) / 13, .035, .4)
    m.put(bell(hz(84), 1.2), f, .08, .4)
    # 刺头炸刺；烂根；盖章
    b = q("等等", 20.5)
    for i in range(7):
        m.put(pluck(hz(79 + i % 3 * 2), .12, 6000), b + i * .03, .08, .1)
    m.put(thud(m, .5), q("根会烂", 28.2) + .1, .35, .2)
    n = q("别用它", 30.6); m.put(thud(m, .3), n + .05, .7, .2); m.put(woodblock(240, .14), n + .05, .35, .2)
    h = q("天热更短", 33.8); m.put(pluck(hz(74), .5), h, .1, .4)
    m.put(bell(hz(79), 1.0), q("爱喝水的", 38.2) + .3, .07, .2); m.put(woodblock(220, .2), q("怕水的", 39.7) + .3, .25, .4)
    e = q("哼，", 42) + 1.6
    for i, k in enumerate((72, 76, 79, 84)):
        m.put(bell(hz(k), 1.8), e + i * .09, .07, -.2 + i * .15)
    x = m.buf / np.abs(m.buf).max(); k = np.abs(x)                      # 只压冒头的峰值，让对白够响
    m.buf[:] = np.where(k > .5, np.sign(x) * (.5 + .27 * np.tanh((k - .5) / .27)), x)
