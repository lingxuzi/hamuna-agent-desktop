"""C-219 等公交的小怪兽（v2：砸头后下雨）：开头是轻快的拨弦小曲，配三下蹦跳的「啵嘤」；特写段音乐变稀，只剩钟表滴答，
路灯亮起有电流嗡声，叹气是一阵下行的气声；无聊段跺脚三下木鱼、踢石子「叮」、砸头「咚」；
车灯照来时上扬铺垫，公交进站有引擎和刹车，开门「嘶」一声；上车后小号角「嘀嘀」，曲子回到明亮的大调收尾。"""
import numpy as np
from synth import pluck, bell, pad, woodblock, tick, thud, whoosh, riser, hum, square, drone, saw, beep, filt, hz, tt, SR


RAIN = .6       # 雨声大小
PEAK_ROOM = .88
BOOM = .35       # 雷的低频轰隆占多少


def boing(f0, f1, d=.22):
    t = tt(d)
    f = f0 * (f1 / f0) ** (t / d)
    return np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t / (d * .4)) * np.minimum(1, t / .004)


def score(m):
    # 砸头（6.0 秒）之前的声音和第一版完全一样：旧的每一句照常生成（随机噪声的顺序不变），只是 6.05 秒以后的不再摆上去
    import synth
    full = m.put
    def _put(x, t, g=1.0, pan=0.0):
        if t < 6.05: full(x, t, g, pan)
    m.put = _put
    def put_sfx(x, t, g=1.0, pan=0.0): _put(x, t, g * .6, pan)
    m.put(pad([hz(48), hz(55), hz(60)], 10.0, 900, a=1.0, rel=1.0), 0, .14)   # 底下一层很轻的暖音垫，让声音更饱满
    # ---- 配乐 ----
    # 1) 0–2 秒：轻快的拨弦（C 大调五声），8 分音符 0.25 秒
    mel = [72, 76, 79, 76, 81, 79, 76, 74]
    for i, n in enumerate(mel):
        m.put(pluck(hz(n), .4, 3800), i * .25, .32, pan=.15)
    for i, n in enumerate([48, 55, 52, 55]):
        m.put(pluck(hz(n), .5, 1500), i * .5, .35, pan=-.1)
    m.put(pad([hz(60), hz(64), hz(67)], 2.2, 1600, a=.3), 0, .22)
    # 2) 2–6.4 秒：音乐变稀，钟表滴答，A 小调的长音
    for i in range(int((6.4 - 2.0) / .5)):
        m.put(tick(m, 4200 if i % 2 else 2600), 2.0 + i * .5, .12, pan=.3)
    m.put(pad([hz(57), hz(60), hz(64)], 2.4, 1100, a=.6), 2.0, .2)
    m.put(pad([hz(53), hz(57), hz(60)], 2.2, 1000, a=.6), 4.2, .2)
    for i, n in enumerate([69, 67, 64, 62]):                       # 慢慢往下走的叹气旋律
        m.put(pluck(hz(n), .7, 2400), 2.1 + i * .55, .2, pan=.2)
    for i, n in enumerate([45, 0, 43, 0, 41, 0, 43, 0]):           # 无聊的低音来回
        if n: m.put(saw(hz(n), .32, 500), 4.25 + i * .27, .16)
    # 3) 6.4 秒起：上扬，7.7 秒公交停稳时大调和弦
    m.put(riser(m, 1.3), 6.4, .28)
    m.put(pad([hz(60), hz(64), hz(67), hz(72)], 2.6, 1900, a=.05), 7.7, .28)
    for i, n in enumerate([72, 76, 79, 84]):
        m.put(bell(hz(n), 1.4, 3.5, 1.4), 7.7 + i * .09, .14, pan=-.3 + i * .2)
    # 4) 8.2–10 秒：明亮收尾
    for i, n in enumerate([79, 81, 79, 76, 77, 76, 72]):
        m.put(pluck(hz(n), .45, 4200), 8.25 + i * .22, .3, pan=.1)
    for i, n in enumerate([48, 53, 55, 48]):
        m.put(pluck(hz(n), .6, 1500), 8.25 + i * .44, .32, pan=-.1)
    m.put(pad([hz(53), hz(57), hz(60), hz(65)], 1.0, 1700, a=.1), 8.25, .2)
    m.put(pad([hz(48), hz(55), hz(64), hz(72)], 1.4, 1800, a=.05), 9.2, .28)
    m.put(bell(hz(84), 1.0, 2, 1.0), 9.2, .12)

    # ---- 音效（整体压低一点，让峰值不冒头） ----
    for i, tp in enumerate([0.0, .35, .7]):                        # 蹦三下
        put_sfx(boing(380 + i * 40, 900 + i * 60, .2), tp + .02, .3, pan=.5 - i * .2)
    put_sfx(woodblock(520, .15), 1.05, .25)                          # 落地
    put_sfx(hum(120, .55) * np.linspace(0, 1, int(.55 * SR)), 2.32, .08, pan=-.4)   # 路灯通电
    for tp in [2.35, 2.42, 2.52, 2.6]:
        put_sfx(tick(m, 1800), tp, .18, pan=-.4)
    put_sfx(beep(1320, .05), 2.68, .05)                              # 眨眼
    put_sfx(whoosh(m, .7, 1400, 260), 3.38, .32, pan=-.2)            # 叹气
    put_sfx(boing(500, 260, .35), 3.4, .12)
    for tp in [4.35, 4.7, 5.05]:                                   # 跺脚
        put_sfx(woodblock(300, .12), tp + .1, .3, pan=.15)
    put_sfx(thud(m, .25), 5.3, .25, pan=.1)                          # 踢
    put_sfx(bell(hz(96), .5, 2.7, .8), 5.55, .2, pan=.4)             # 石子撞到站牌「叮」
    put_sfx(woodblock(700, .2), 6.0, .35)                            # 砸到头「咚」
    put_sfx(boing(700, 300, .3), 6.02, .18)
    put_sfx(beep(1800, .06), 6.5, .08)                               # 一惊
    put_sfx(boing(300, 1100, .3), 6.75, .3)                          # 蹦起来
    put_sfx(woodblock(480, .12), 7.15, .2)
    eng = drone(hz(33), 3.0, .2) * np.minimum(1, tt(3.0) / 1.0)    # 引擎由远到近
    put_sfx(eng, 6.5, .22, pan=-.4)
    put_sfx(whoosh(m, 1.3, 200, 900), 6.45, .22, pan=-.6)
    put_sfx(filt(saw(hz(88), .45, 3000), "band", [2000, 4000]), 7.45, .06, pan=-.1)   # 刹车
    put_sfx(filt(m.noise(.45), "high", 3500) * np.exp(-tt(.45) / .18), 7.92, .3)     # 开门「嘶」
    for i, tp in enumerate([8.25, 8.45]):                          # 蹦上车两步
        put_sfx(boing(420 + i * 120, 1000 + i * 150, .18), tp, .25)
    put_sfx(thud(m, .3), 8.78, .25)                                  # 关门
    put_sfx(boing(600, 1400, .2), 8.92, .2)                          # 窗口探头
    for tp in [9.05, 9.25]:                                        # 车喇叭「嘀嘀」
        put_sfx(square(hz(76), .14, .3, .2) + square(hz(80), .14, .3, .2), tp, .07)
    put_sfx(drone(hz(31), 1.0, .2) * np.linspace(.4, 1, int(1.0 * SR)), 9.2, .18)    # 起步

    # ======== v2：6 秒以后——下雨、淋湿、车来了、湿漉漉地上车 ========
    m.put = full
    base = m.buf.copy()                       # 旧的部分
    m.buf = np.zeros_like(base)
    sfx = lambda x, t, g=1.0, pan=0.0: full(x, t, g * .6, pan)
    # 雨声：几颗雨点先落下，接着沙沙的雨铺满；上车以后隔着车窗，闷一点
    for i, tp in enumerate([6.12, 6.2, 6.27, 6.33, 6.4, 6.46, 6.5, 6.55, 6.6]):
        sfx(beep(2400 + (i * 397) % 1300, .03), tp, .12, pan=(i % 5 - 2) * .3)
    d = 10 - 6.15
    n = m.noise(d)
    tr = tt(d)
    swell = np.clip((tr - .05) / .6, 0, 1)
    rain_hi = filt(n, "band", [900, 7000]) * swell
    rain_lo = filt(m.noise(d), "low", 500) * swell
    inside = 1 - .55 * np.clip((tr + 6.15 - 8.75) / .25, 0, 1)
    rain_hi = rain_hi * inside
    full(rain_hi, 6.15, RAIN * .55, -.15); full(rain_hi[::-1].copy(), 6.15, RAIN * .45, .2); full(rain_lo, 6.15, RAIN * .5)
    for i in range(70):                                            # 打在站牌和地上的小水滴
        tp = 6.4 + (i * .0517 + (i * 7 % 11) * .013) % 3.5
        sfx(tick(m, 2500 + (i * 613) % 3000), tp, .1 * (.5 if tp > 8.75 else 1), pan=((i * 37) % 17 / 8 - 1) * .8)
    full(thud(m, .8) * .5 + filt(m.noise(1.2), "low", 180)[:int(.8 * SR)] * .6, 6.45, .12)   # 雷声的余响
    # 难过的小旋律（A 小调，往下走）
    full(pad([hz(45), hz(52), hz(57), hz(60)], 1.4, 900, a=.4), 6.4, .2)
    for i, n_ in enumerate([64, 62, 60, 57]):
        full(pluck(hz(n_), .7, 2000), 6.45 + i * .3, .2, pan=.15)
    sfx(boing(520, 380, .14), 6.95, .14)                           # 吸鼻子
    # 车灯照过来：一惊，上扬，车开近
    sfx(beep(1800, .06), 7.05, .08)
    full(riser(m, .9), 7.1, .22)
    eng = drone(hz(33), 2.4, .2) * np.minimum(1, tt(2.4) / .8)
    sfx(eng, 7.15, .22, pan=-.4)
    sfx(whoosh(m, 1.0, 200, 900), 7.15, .22, pan=-.6)
    sfx(filt(saw(hz(88), .4, 3000), "band", [2000, 4000]), 7.8, .06, pan=-.1)   # 刹车
    # 车停稳：暖暖的大调和弦
    full(pad([hz(60), hz(64), hz(67), hz(72)], 2.0, 1900, a=.05), 8.0, .26)
    for i, n_ in enumerate([72, 76, 79, 84]):
        full(bell(hz(n_), 1.3, 3.5, 1.4), 8.0 + i * .09, .13, pan=-.3 + i * .2)
    for i in range(4):                                             # 小跳踩水
        sfx(filt(m.noise(.12), "band", [700, 3000]) * np.exp(-tt(.12) / .03), 7.5 + i * .4 + .38, .35)
    sfx(filt(m.noise(.4), "high", 3500) * np.exp(-tt(.4) / .16), 8.1, .3)          # 开门「嘶」
    for i, tp in enumerate([8.32, 8.5]):                           # 蹦上车两步，带点水声
        sfx(boing(420 + i * 120, 1000 + i * 150, .18), tp, .25)
        sfx(filt(m.noise(.1), "band", [800, 3000]) * np.exp(-tt(.1) / .025), tp, .25)
    sfx(thud(m, .3), 8.86, .25)                                    # 关门
    sfx(boing(600, 1400, .2), 8.97, .2)                            # 窗口探头
    # 甜甜的收尾
    for i, n_ in enumerate([79, 81, 79, 76, 77, 76, 72]):
        full(pluck(hz(n_), .45, 4200), 8.95 + i * .15, .28, pan=.1)
    for i, n_ in enumerate([48, 53, 55, 48]):
        full(pluck(hz(n_), .6, 1500), 8.95 + i * .3, .3, pan=-.1)
    full(pad([hz(48), hz(55), hz(64), hz(72)], 1.2, 1800, a=.05), 9.4, .26)
    full(bell(hz(84), .8, 2, 1.0), 9.4, .12)
    for tp in [9.3, 9.48]:                                         # 车喇叭「嘀嘀」
        sfx(square(hz(76), .14, .3, .2) + square(hz(80), .14, .3, .2), tp, .07)
    sfx(drone(hz(31), .6, .2) * np.linspace(.4, 1, int(.6 * SR)), 9.4, .18)    # 起步
    new = m.buf
    # 把新加的部分整体缩放，让整段的最高峰和第一版一模一样——母带按最高峰归一化，这样砸头之前的每个采样都不变
    TARGET = 0.5697870552910769
    nn = len(base); tm = np.arange(nn) / SR
    env = (np.clip(tm / .02, 0, 1) * np.clip((m.dur - tm) / .35, 0, 1))[:, None]
    A, B = base[:nn] * env, new[:nn] * env
    pk = lambda X: np.max(np.abs(np.tanh(X * 1.1)))
    def solve(f, target):                     # 二分：找 f(g) 恰好到 target 的 g
        lo, hi = 0.0, 4.0
        for _ in range(200):
            mid = (lo + hi) / 2
            if f(mid) < target: lo = mid
            else: hi = mid
        return lo if abs(f(lo) - target) < abs(f(hi) - target) else hi
    # 雨和车的声音压在最高峰以下（PEAK_ROOM），整段最高峰交给砸头后紧跟的那声闷雷（低频为主、周围没别的声音，编码后不冒真峰值）
    g = solve(lambda g: pk(A + g * B), TARGET * PEAK_ROOM)
    d = .9; tb = tt(d)
    crack = filt(m.noise(d), "high", 1500) * np.exp(-tb / .025)                      # 「咔」的一下
    boom = np.sin(2 * np.pi * np.cumsum(38 + 60 * np.exp(-tb / .12)) / SR) * (1 - np.exp(-tb / .03)) * np.exp(-tb / .25) * BOOM
    boom = crack + boom + filt(m.noise(d), "low", 220) * np.exp(-tb / .25) * .3 * BOOM
    C = np.zeros_like(base); i0 = int(6.07 * SR); C[i0:i0 + len(boom)] = boom[:, None]
    Cw = C[:nn] * env
    b = solve(lambda b: pk(A + g * B + b * Cw), TARGET)
    m.buf = base + g * new + b * C
