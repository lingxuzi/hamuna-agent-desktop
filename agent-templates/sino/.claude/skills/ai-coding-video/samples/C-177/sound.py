"""C-177 信号故障：每拍重音一阵数据噪音，隔拍一记底鼓，断续的电流声垫底，冻结那一拍是同一小段反复；
人像段压一层不安的低音，断线是满屏白噪声接一声长蜂鸣，重新连接是一串越来越密、越来越高的拨号音，最后一声确认。"""
from synth import square, kick, filt, tt, hz, beep, drone, impact, thud, pluck
import numpy as np

K = [1, .45, .8, .35, 1, .5, .9, .6]
BEAT = 60 / 160


def data_noise(m, d, hold):
    """降采样噪声：每 hold 个采样才换一个值，听起来像数据"""
    n = int(d * 44100)
    x = np.repeat(m.rng.uniform(-1, 1, n // hold + 1), hold)[:n]
    return x * np.exp(-tt(d) / (d / 3))


def score(m):
    for b in range(26):
        t = b * BEAT
        lv = 1 if t < 5.6 else .5 if t < 9 else .35 if b != 25 else 1
        if b % 2 == 0 and not 15 <= b < 20:
            m.put(kick(m), t, .9 if b < 20 else .6)
        m.put(data_noise(m, .2, 6 + b % 3 * 8), t, .45 * K[b % 8] * lv, m.rng.uniform(-.5, .5))
        m.put(filt(square(hz(36 + (b * 5) % 12), .12), "low", 1800), t, .25 * K[b % 8] * lv)
    buzz = square(50, .9, .5) * (np.sin(2 * np.pi * 7 * tt(.9)) > .2)      # 断续的电流声
    for t, p in ((.55, -.3), (2.1, .3), (4.2, -.2)):
        m.put(filt(buzz, "low", 900), t, .12, p)
    stut = filt(square(hz(60), .045, .3), "low", 2500)                     # 冻结：同一小段反复
    for k in range(7):
        m.put(stut, 5 * BEAT + k * .045, .3)
    for k in range(22):                                                    # 残影一块块刷新
        m.put(data_noise(m, .05, 10 + k), 3.1 + k * .045, .16, pan=m.rng.uniform(-.8, .8))
    m.put(drone(hz(33), 2.5, .4), 3.1, .3); m.put(drone(hz(39), 2.5, .6), 3.1, .14)
    m.put(m.noise(.5) * .6, 5.625, .4); m.put(thud(m, .3), 5.62, .5)         # 雪花
    m.put(filt(square(1000, 1.3, .5), "low", 2400), 6.13, .1)               # 蓝屏长鸣
    for t in (6.18, 6.4, 6.66):
        m.put(thud(m, .2), t, .4)                                          # 滚屏卡住
    for k in range(16):                                                    # 拨号重连
        m.put(beep([1209, 1336, 1477, 1633][k * 7 % 4] * (1 + k * .03), .05), 7.5 + .95 * (k / 16) ** .8, .2, pan=(-1) ** k * .3)
    for k, n in enumerate((72, 76, 79, 84)):
        m.put(pluck(hz(n), .7, 5000), 8.45 + k * .07, .35)
    m.put(impact(m), 8.45, .4)
