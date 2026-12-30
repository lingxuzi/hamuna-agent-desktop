"""C-078 体素世界：三个镜头三种声音，底下一直有瀑布落水的细噪声。清晨是木琴的五声音阶和鸟鸣似的钟琴；蓝调时刻换成低沉的和弦铺底，灯一盏盏亮起各一声钟；雨天是沙沙的雨声加零碎雨点落水，最后一个暖和弦收住。"""
from synth import woodblock, bell, pluck, whoosh, pad, tick, hz

# 与 scene.js 的镜头切点一致
CUT = [0.0, 3.0, 6.0]


def score(m):
    for k in range(13):
        m.put(whoosh(m, 1.4, 900, 1400), k * .68, .022)
    for i, n in enumerate([72, 74, 76, 79, 81, 84, 81, 79, 76, 79, 84, 86]):
        m.put(woodblock(hz(n), .14), .15 + i * .23, .1)
    for t in (.6, .7, 1.45, 1.53, 1.61, 2.4, 2.48):
        m.put(bell(hz(96 + int(t * 10) % 3 * 2), .25, 2.0, .6), t, .035)
    m.put(pad([hz(60), hz(67), hz(76)], 3.1, 2200, .3, .5), 0, .07)
    m.put(whoosh(m, .7, 2000, 300), CUT[1] - .25, .05)
    m.put(pad([hz(45), hz(52), hz(57), hz(64)], 3.2, 900, .3, .6), CUT[1], .12)
    for i, n in enumerate([76, 81, 83, 88]):
        m.put(bell(hz(n), 1.6, 3.5, 1.2), CUT[1] + .3 + i * .62, .06)
    for i, n in enumerate([57, 64, 69, 72, 69]):
        m.put(pluck(hz(n), .5, 1400), CUT[1] + .6 + i * .45, .07)
    for k in range(7):
        m.put(whoosh(m, .8, 3000, 5000), CUT[2] - .1 + k * .42, .045)
    for i in range(70):
        m.put(tick(m, 2200 + (i * 977) % 3000), CUT[2] + (i * .61803) % 2.7, .03)
    m.put(pad([hz(41), hz(53), hz(60), hz(65), hz(69)], 2.9, 1100, .4, .9), CUT[2] + .05, .1)
    m.put(bell(hz(77), 1.4, 3.2, 1.2), 7.9, .06)
