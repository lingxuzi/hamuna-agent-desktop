"""C-133 早期文艺复兴湿壁画（9.8 秒）：素歌式的吟唱，几个长音叠成人声般的铺底（纯合成），四个镜头四个和弦。
第一镜叠着毛笔在灰泥上的沙沙声，第二镜每上一块颜色一声湿抹和一粒拨弦，第三镜递枝时留白、只剩单声部和一声轻铃，退到全景时钟声和全部声部一起进来。"""
from synth import pad, bell, drone, pluck, whoosh, filt, hz, SR
import numpy as np

CUT = (2.5, 4.9, 7.5)


def score(m):
    m.put(drone(hz(38), 9.8, wobble=.12), 0, .07)
    m.put(bell(hz(57), 3.2, ratio=2.4, index=1.5), .05, .18)
    for i in range(9):                                                         # 笔触
        d = .16 + .1 * (i % 3)
        x = filt(m.noise(d), "band", [1800, 5200]) * np.sin(np.linspace(0, np.pi, int(d * SR)))
        m.put(x, .3 + i * .235, .10, pan=-.3 + .07 * i)
    for t0, d, ch in ((0, 2.9, (50, 57)), (CUT[0], 2.8, (50, 57, 62, 65)), (CUT[1], 2.9, (53, 60, 65)), (CUT[2], 2.3, (50, 57, 62, 66, 69))):
        m.put(pad([hz(n) for n in ch], d, cutoff=1200, a=.4, rel=.9), t0, .17)
        m.put(pad([hz(ch[0] + 12), hz(ch[-1] + 12)], d, cutoff=1900, a=.6, rel=.9), t0 + .15, .055)
    for i, n in enumerate((62, 64, 65, 67, 65, 64, 62)):                       # 单声部旋律
        m.put(pad([hz(n), hz(n) * 1.003], .62, cutoff=1700, a=.12, rel=.3), .3 + i * .33, .10)
    for i in range(9):                                                         # 上色
        t = CUT[0] + .08 + i * .235
        m.put(filt(m.noise(.22), "low", 900) * np.linspace(1, 0, int(.22 * SR)) ** 2, t, .16, pan=-.5 + .12 * i)
        m.put(pluck(hz((62, 65, 69, 74, 72, 69, 74, 77, 81)[i]), .9, 3000), t + .1, .11, pan=-.4 + .1 * i)
    for i, n in enumerate((69, 67, 65, 67, 69, 72)):
        m.put(pad([hz(n), hz(n) * 1.003], .7, cutoff=1900, a=.12, rel=.35), CUT[1] + .1 + i * .4, .11)
    m.put(bell(hz(81), 1.8, ratio=2.0, index=.8), CUT[1] + 1.2, .10)
    m.put(whoosh(m, 1.6, 150, 700), CUT[2] - .1, .10)
    m.put(bell(hz(50), 2.3, ratio=2.4, index=1.6), CUT[2] + .05, .24, pan=-.2)
    m.put(bell(hz(62), 2.2, ratio=2.4, index=1.4), CUT[2] + .75, .15, pan=.2)
    for i in range(3):
        m.put(filt(m.noise(.18), "band", [3000, 7000]) * np.linspace(1, 0, int(.18 * SR)) ** 2, CUT[2] + .5 + i * .65, .05, pan=-.5)
