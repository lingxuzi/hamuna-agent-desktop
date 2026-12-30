"""G-051 拾温随行杯·吸管款 20 秒：音乐库的 lofi 配乐（158 BPM，15 秒一段，在第 32 拍接回第 8 拍续到 20 秒）
+ 音乐库的扫风、提示音、落下音效 + 几个合成音效（冰块碰撞、倒水、吸管咔哒），都放在动作发生的时刻。"""
from pathlib import Path
import numpy as np
from synth import SR, Mix, load, fade, tt, filt, bell, tick, woodblock, beep, whoosh, thud

HERE = Path(__file__).resolve().parent
A = HERE / "assets"
BEAT, B0 = 0.3798, 0.058
CUTS = (3.476, 6.515, 9.933, 12.970, 16.010)


def clink(m, f=2900, g=1.0):
    """冰块碰杯：两个不成倍数的高音 FM 钟声叠一个很短的咔"""
    a = bell(f, .35, ratio=2.76, index=.9) * .7
    b = bell(f * 1.51, .35, ratio=3.1, index=.6) * .4
    n = min(len(a), len(b))
    return (a[:n] + b[:n] * np.exp(-tt(n / SR)[:n] * 14)) * g


def limit(x, db=4.0):
    """配乐的峰值压一点（包络限幅，3 毫秒起、80 毫秒放），让整片响度够而真峰值不冒头"""
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    a = np.abs(x).max(1)
    thr = a.max() * 10 ** (-db / 20)
    env = uniform_filter1d(maximum_filter1d(a, int(.012 * SR)), int(.003 * SR))
    g = np.minimum(1, thr / np.maximum(env, 1e-9))
    g = np.minimum(g, uniform_filter1d(g, int(.08 * SR)))   # 放得慢一点，不抽气
    return x * g[:, None]


def score(m):
    dur = m.dur
    # ---------- 配乐：第一段 0–12.21 秒，接第二段（从原曲第 8 拍起），拍子对齐 ----------
    mus = limit(load(A / "music.mp3"))
    seam = B0 + 32 * BEAT                      # 12.212：原曲第 32 拍
    src2 = B0 + 8 * BEAT                       # 3.096：原曲第 8 拍
    xf = .25
    p1 = mus[:int((seam + xf) * SR)].copy()
    p1[-int(xf * SR):] *= np.linspace(1, 0, int(xf * SR))[:, None]
    p2 = mus[int(src2 * SR):int((src2 + dur - seam + .1) * SR)].copy()
    p2[:int(xf * SR)] *= np.linspace(0, 1, int(xf * SR))[:, None]
    p2 = fade(p2, 0, 1.4)
    m.put(p1, 0, .55)
    m.put(p2, seam, .55)

    swish = load(A / "sfx_swish.mp3")
    sel = load(A / "sfx_select.mp3")
    drop = load(A / "sfx_drop.mp3")

    # 转场：每个切点前一点点起扫风
    for t0 in CUTS:
        m.put(swish, t0 - .12, .5)

    # ---------- 第 1 镜：杯子升上来、冰块落下、计时 0→8 小时、「保冷 8 小时以上」 ----------
    m.put(whoosh(m, .7, 250, 2200), .05, .18)
    for k, t0 in enumerate((.55, .68, .8, .92)):        # 四颗冰块依次落下
        m.put(clink(m, 2600 + 260 * k), t0 + .2, .22, pan=(-.4 if k % 2 == 0 else .4))
    hours = (.904, 1.035, 1.127, 1.2, 1.273, 1.365, 1.496, 1.995)   # 数字每跳一小时一声（和画面同一条缓动）
    for t0 in hours:
        m.put(sel, t0, .32, pan=-.2)
    m.put(drop, 2.05, .55)
    m.put(clink(m, 3400), 2.1, .3)
    m.put(clink(m, 4100), 2.22, .2)

    # ---------- 第 2 镜：钢圈扫光、「新品」标弹出 ----------
    m.put(filt(whoosh(m, .8, 3000, 9000), "high", 2500), 3.85, .2, pan=.2)
    m.put(drop, 4.05, .5, pan=.3)

    # ---------- 第 3 镜：倒冰美式，过 450 线、到 600、「多 1/3」 ----------
    d = 2.15
    x = tt(d)
    nz = m.noise(d)
    water = np.zeros_like(x)
    for k in range(5):
        lo = 450 + 1500 * k / 5
        seg = filt(nz, "band", [lo, lo + 500])
        w = np.clip(1 - np.abs(x / d - k / 5 - .1) * 3.5, 0, 1)
        water += seg * w
    water *= (.6 + .4 * np.abs(np.sin(2 * np.pi * 7 * x))) * np.minimum(1, x * 8) * np.minimum(1, (d - x) * 6)
    m.put(water, 6.78, .45)
    for k, t0 in enumerate((6.86, 7.3, 7.9)):           # 冰块被冲得互相碰
        m.put(clink(m, 2300 + 300 * k), t0, .14, pan=.3)
    m.put(sel, 8.117, .45, pan=.3)                       # 过 450 那条线
    m.put(beep(1568, .18), 8.95, .12)
    m.put(beep(2093, .25), 9.03, .1)
    m.put(drop, 9.25, .55, pan=.35)                     # 「多 1/3」

    # ---------- 第 4 镜：推近、吸管「咔」地翻起 ----------
    m.put(whoosh(m, .5, 300, 2600), 9.95, .14)
    m.put(tick(m, f=1700), 10.9, .3)
    m.put(woodblock(820, .12), 10.92, .22)
    m.put(tick(m, f=2600), 10.97, .16)
    m.put(drop, 11.05, .35)                             # 「一翻」标签

    # ---------- 第 5 镜：推到提手特写、标出厚度、扫光，拉回，杯子提着提手晃着离开桌面 ----------
    # 这一镜的噪声类音效用单独的随机数（m5），主混音台的随机数序列照第一版走完，后面的音效一个样本都不变
    whoosh(m, .5, 500, 2000); whoosh(m, .6, 200, 1600)   # 第一版这一镜用掉的两段噪声：只取不放
    m5 = Mix(m.dur, seed=51)
    m.put(whoosh(m5, .5, 300, 2600), 12.99, .14)        # 推近
    m.put(sel, 13.55, .4)                               # 两道刻度线
    m.put(sel, 13.78, .3, pan=.2)                       # 箭头指进来
    m.put(filt(whoosh(m5, .6, 3000, 9000), "high", 2500), 13.7, .16, pan=.2)   # 提手上的扫光
    m.put(whoosh(m5, .45, 2600, 400), 14.35, .14)      # 拉回全景
    m.put(woodblock(520, .15), 14.88, .15)              # 杯底离开桌面
    m.put(filt(whoosh(m5, .7, 200, 1600), "low", 2500), 14.85, .22)
    m.put(thud(m, .35), 16.28, .35)

    # ---------- 第 6 镜：产品卡 ----------
    m.put(bell(1760, 1.6, ratio=3.5, index=1.0), 16.05, .1)
    for i in range(4):
        m.put(sel, 16.3 + i * .1 + .05, .28, pan=-.3 + i * .2)
    m.put(clink(m, 3000), 16.9, .14)
    m.put(sel, 17.6, .3)                                # 最后一行字
    m.put(clink(m, 2800), 18.25, .22, pan=-.35)         # 两颗冰块落到杯边
    m.put(clink(m, 3300), 18.4, .2, pan=.35)
