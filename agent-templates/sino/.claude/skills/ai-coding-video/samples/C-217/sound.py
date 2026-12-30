"""C-217 机械表剖切：旋开后盖的金属刮擦和提起，机芯每拍一声滴答（快进时连成细密的嗡鸣，慢放时放大成一滴一答），底下一层暖色长音"""
import math

from synth import bell, hz, pad, pluck, thud, tick, whoosh, woodblock

# 和 scene.js 的 RATE 同一张表：[秒, 机芯走时快慢]
RATE = [(0, 1), (2.3, 1), (2.9, 10), (5.35, 10), (5.95, .2), (8.75, .2), (9.1, 1), (10.3, 1)]


def rate(t):
    for (a, x), (b, y) in zip(RATE, RATE[1:]):
        if t <= b:
            return math.exp(math.log(x) + (math.log(y) - math.log(x)) * (t - a) / (b - a))
    return 1


def beats(dur):
    out, tau, k, n = [], .06, 1, 20000
    for i in range(n):
        tau += rate((i + .5) / n * dur) * dur / n
        if tau >= k * .2:
            out.append(((i + 1) / n * dur, k)); k += 1
    return out


def score(m):
    m.put(pad([hz(45), hz(52), hz(57)], 5.4, 900, .5, 1.0), 0, .16)
    m.put(pad([hz(41), hz(48), hz(57), hz(60)], 3.4, 800, .4, .8), 5.6, .17)
    m.put(pad([hz(45), hz(52), hz(61), hz(64)], 1.6, 1500, .2, .6), 8.7, .2)
    for i in range(6):                                              # 后盖一段一段旋开
        m.put(whoosh(m, .16, 2400, 4200), .12 + i * .13, .1, -.2)
        m.put(tick(m, 2100 + 160 * i), .12 + i * .13, .14, -.2)
    m.put(whoosh(m, .9, 300, 2600), .85, .28, .3)
    for t, n, p in [(1.75, 76, -.5), (1.95, 81, .5), (2.1, 85, .1)]:   # 三块夹板依次提起
        m.put(bell(hz(n), 1.4, 2.76, 1.2), t, .1, p); m.put(whoosh(m, .5, 500, 2200), t, .13, p)
    for i, n in enumerate([57, 64, 69, 73, 76]):                    # 五个轮子依次标出，一级比一级高
        m.put(pluck(hz(n), .6, 3200), 2.8 + i * .32, .26, -.5 + i * .25)
        m.put(bell(hz(n + 12), 1.0, 2.0, .8), 2.8 + i * .32, .06, -.5 + i * .25)
    for t, k in beats(m.dur):
        r = rate(t); even = k % 2 == 0
        if r < .5:                                                  # 慢放：一滴一答，拨钉撞叉口、齿落叉瓦
            m.put(thud(m, .35), t, .22); m.put(woodblock(1500 if even else 1130, .16), t, .22, -.25 if even else .25)
            m.put(tick(m, 3600 if even else 2900), t, .26, -.25 if even else .25); m.put(tick(m, 4600), t + .055, .15)
        elif r < 3:
            m.put(tick(m, 3500 if even else 2900), t, .2, .3); m.put(woodblock(1700 if even else 1350, .05), t, .07, .3)
        elif k % 2 == 0:
            m.put(tick(m, 3900), t, .05, .3)
    m.put(whoosh(m, .7, 2200, 260), 5.35, .3)                       # 推进到擒纵机构
    m.put(whoosh(m, .7, 260, 1800), 8.55, .22)
    for i, n in enumerate([69, 73, 76, 81]):
        m.put(pluck(hz(n), .7, 3000), 8.95 + i * .1, .18, -.3 + .2 * i)
    m.put(bell(hz(81), 1.4, 2.0, .8), 9.45, .14)
