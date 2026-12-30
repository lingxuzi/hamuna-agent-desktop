"""解说按句切开摆在动作上；前半鼓点紧张，枪响后静一拍，倒地才起欢快的爵士钢琴。音效都来自「音乐库」。"""
from pathlib import Path

import numpy as np

from synth import SR, fade, filt, load

CEIL = .78
A = Path(__file__).resolve().parent / "assets"
VO = [(.32, .80, .08), (1.02, 1.78, .70), (2.03, 2.42, 1.55),          # 总决赛 / 三号选手 / 年糕（原音起, 止, 成片时刻；切点按实际停顿量的）
      (2.59, 3.04, 2.26), (3.33, 3.72, 2.90), (3.85, 4.40, 4.50),      # 各就位 / 预备 / 躺下了
      (5.68, 7.00, 5.38), (7.29, 8.80, 6.95),                          # 零点八秒，新纪录 / 三位评委，全给十分
      (9.24, 9.62, 8.85), (9.74, 10.85, 9.32),                         # 等等 / 评委怎么也是它
      (11.06, 12.00, 10.92), (12.54, 12.97, 12.15), (13.27, 14.66, 12.68)]  # 冠军，年糕 / 亚军 / 是正躺着看手机的你


def score(m):
    talk = []
    for a, b, at in VO:
        m.put(fade(load(A / "vo.mp3", a, b - a), .008, .03), at, 1.0)
        talk.append((at, at + b - a))

    def bgm(name, at, end, g, ss=0.0, out=.05):
        x = fade(load(A / name, ss, end - at), .02, out)
        t = at + np.arange(len(x)) / SR
        env = np.ones(len(x))
        for t0, t1 in talk:
            env = np.minimum(env, 1 - .5 * np.clip(np.minimum((t - t0 + .12) / .12, (t1 + .15 - t) / .15), 0, 1))
        m.put(x * env[:, None], at, g)

    bgm("bgm-tense.mp3", 0, 3.6, .5)
    bgm("bgm-rag.mp3", 4.62, 8.74, .42)                       # 「等等」时音乐断一下
    bgm("bgm-rag.mp3", 10.8, m.dur, .42, ss=6.2, out=.45)

    def sfx(name, at, g, d=None, ss=0.0, pan=0.0):
        m.put(fade(load(A / name, ss, d), .002, .03), at, g, pan)

    sfx("swish.mp3", .0, .5); sfx("drop.mp3", .72, .5); sfx("drop.mp3", 1.53, .6)
    sfx("swish.mp3", 2.2, .7, pan=-.4); sfx("swish.mp3", 2.85, .7, pan=.4)
    # 发令枪：噪声取头 0.09 秒当脆响，叠一声闷炸
    x = load(A / "static.mp3", .5, .09)
    m.put(x * np.exp(-np.arange(len(x)) / SR * 45)[:, None], 3.65, .9)
    sfx("boom.mp3", 3.65, .55, d=.5)
    # 倒地：闷声 + 看台起哄（噪声滤成人声频段，起落用包络）
    sfx("boom.mp3", 4.43, .5, d=.45); sfx("drop.mp3", 4.45, .7)
    for at, d, g in ((4.6, 2.2, .20), (8.0, .75, .16), (10.85, 2.4, .17)):
        n = load(A / "static.mp3", .2, d)
        k = np.arange(len(n)) / len(n)
        env = np.minimum(k / .12, 1) * (1 - k) ** 1.2
        n = np.stack([filt(n[:, c], "band", [500, 2200]) for c in range(2)], 1)
        m.put(n * env[:, None], at, g)
    sfx("swish.mp3", 5.3, .7); sfx("drop.mp3", 6.05, .8)
    sfx("swish.mp3", 6.85, .6)
    for i in range(3):
        sfx("ding.mp3", 7.45 + i * .36, .5, d=1.0, pan=(i - 1) * .4)
    sfx("switch.mp3", 8.78, .8)
    for i in range(3):
        sfx("paper.mp3", 9.35 + i * .22, .7, d=.3, pan=(i - 1) * .4)
    sfx("ding.mp3", 10.85, .7); sfx("swish.mp3", 12.12, .7); sfx("drop.mp3", 13.82, .9)

    # 整体限幅：只压枪响、倒地这些冒头的瞬间，让解说和音乐的响度提上来
    from scipy.ndimage import maximum_filter1d, uniform_filter1d
    pk = maximum_filter1d(np.abs(m.buf).max(1), int(.006 * SR))
    gain = np.minimum(1, CEIL / np.maximum(pk, 1e-6))
    gain = -maximum_filter1d(-gain, int(.006 * SR))
    m.buf *= uniform_filter1d(gain, int(.006 * SR))[:, None]
