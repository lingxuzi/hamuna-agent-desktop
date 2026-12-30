"""巷子里的底噪、脚步、远处关灯、锅里咕嘟、拉凳子、碗勺轻碰；钢琴压得很低，从走近摊子后才听得清"""
from pathlib import Path

from synth import *

OFF = [1.35, 2.3, 3.2, 4.0, 4.75, 5.35]      # 和 scene.js 的 OFF 一致
PAN = [-.35, .5, -.55, -.5, .5, 0]


def step(m, k):
    """鞋底落在微湿水泥地上：闷的一下，加一点沙沙"""
    t = tt(.22)
    heel = np.sin(2 * np.pi * np.cumsum(62 + 40 * np.exp(-t / .015)) / SR) * np.exp(-t / .035)
    grit = filt(m.noise(.22), "band", [500 + 60 * (k % 3), 2600]) * (np.exp(-t / .018) * .5 + np.exp(-((t - .085) / .03) ** 2) * .16)
    return heel * .55 + grit


def switch(m):
    """隔着窗的拉线开关：很小的咔嗒，高频被墙吃掉"""
    x = np.zeros(int(.3 * SR))
    for at, g in ((0, 1), (.045, .6)):
        c = tick(m, 1500) * g
        i = int(at * SR)
        x[i:i + len(c)] += c
    return filt(x, "low", 2600)


def simmer(m, d):
    """锅里的咕嘟：许多小水泡，每个是一声往上滑的短音"""
    x = np.zeros(int(d * SR) + SR)
    for at in np.sort(m.rng.uniform(0, d, int(d * 17))):
        f, L = m.rng.uniform(170, 520), m.rng.uniform(.03, .08)
        t = tt(L)
        b = np.sin(2 * np.pi * np.cumsum(f * (1 + 1.1 * t / L)) / SR) * np.sin(np.pi * t / L) ** 2 * m.rng.uniform(.2, 1)
        i = int(at * SR)
        x[i:i + len(b)] += b
    return x[: int(d * SR)] + filt(m.noise(d), "band", [2500, 7000]) * .035


def clink(f, d=.7):
    """瓷勺碰碗：几个不成倍数的高音，很快散掉"""
    t = tt(d)
    return sum(a * np.sin(2 * np.pi * f * r * t) * np.exp(-t / e) for r, a, e in ((1, 1, .13), (2.32, .5, .07), (3.9, .25, .04)))


def score(m):
    d = m.dur
    t = tt(d)
    near = np.interp(t, [0, 5.2, 7.9, d], [.22, .62, 1, 1])                    # 越走越近，锅声越清楚
    for pan in (-.7, .7):
        air = filt(m.noise(d), "low", 420) * (.8 + .2 * np.sin(2 * np.pi * .13 * t + pan))
        m.put(air, 0, .085, pan)
    m.put(simmer(m, d) * near, 0, .15, -.22)
    m.put(filt(m.noise(d), "band", [3000, 8000]) * near ** 2, 0, .010, 0)      # 热气的嘶声
    for k in range(9):                                                         # 和镜头起伏同一个步子：0.6 秒一步
        at = .3 + k * .6
        if at < 5.15:
            m.put(step(m, k), at, (.17 - .007 * k), -.12 if k % 2 else .12)
    for at, p in zip(OFF, PAN):
        m.put(switch(m), at, .22, p)
    m.put(hum(100, .18) * np.exp(-tt(.18) / .06), 5.56, .05)                   # 灯泡闪一下
    s = tt(.42)                                                                # 拉开凳子坐下
    drag = filt(m.noise(.42), "band", [260, 1300]) * np.sin(np.pi * s / .42) * (.6 + .4 * np.sin(2 * np.pi * 38 * s))
    m.put(drag, 5.95, .14, .05)
    m.put(thud(m, .3), 6.55, .10)
    m.put(clink(2350), 7.55, .050, .15)
    m.put(clink(2610), 7.72, .028, .15)
    b = tt(1.0)                                                                # 低头吹一口气，眼镜起雾
    m.put(filt(m.noise(1.0), "band", [500, 1900]) * np.sin(np.pi * b) ** 1.5, 7.95, .075)
    assets(m, Path(__file__).parent, music=.42)
    m.buf *= 3.6                                                               # 推进 master 的软限幅：瞬态收一点，整体到 −14 LUFS 附近
