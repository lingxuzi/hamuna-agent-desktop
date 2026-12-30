"""真人发布会的声音：提问和回答都用生成镜头的原声；垫一层商场人声底噪盖住剪辑点，配乐很轻，回答时再让开，收尾有掌声。"""
from pathlib import Path
import numpy as np
from synth import SR, fade, filt, load, tt, whoosh

A = Path(__file__).resolve().parent / "assets"
# (原声, 成片时刻, 从第几秒取, 取多长, 说话的目标响度)
CUTS = [("a1", 0, .3, 4.6, .05), ("a2", 4.4, 0, 4.7, .13), ("a3", 9.1, 0, 2.3, .13), ("a4", 11.4, 0, 8.9, .13),
        ("a9", 20.3, 0, 2.5, .13), ("a5", 22.8, 0, 7.9, .13), ("a7", 30.7, 0, 2.5, .13), ("a6", 33.2, 0, 8.2, .13), ("a10", 41.4, .3, 4.6, .13)]


def level(x, want):
    """各段镜头录得有大有小：按说话最响那部分的平均电平拉到一样，再把尖峰压住"""
    from scipy.ndimage import maximum_filter1d, minimum_filter1d, uniform_filter1d
    n = int(.05 * SR); r = np.sqrt(np.mean(x[:len(x) // n * n].reshape(-1, n, x.shape[1]) ** 2, axis=(1, 2)))
    x = x * min(want / max(np.percentile(r, 85), 1e-5), 8)
    env = maximum_filter1d(np.abs(x).max(1), int(.005 * SR)); g = np.minimum(1, .42 / np.maximum(env, 1e-9))
    return x * uniform_filter1d(minimum_filter1d(g, int(.008 * SR)), int(.004 * SR))[:, None]


def score(m):
    bed = load(A / "a8.mp3", 0, 6)                            # 商场里的人声底噪，首尾交叠着铺满
    for i in range(11):
        m.put(fade(bed, .9, .9), i * 5, .5)
    for n, at, ss, d, want in CUTS:
        m.put(fade(level(load(A / f"{n}.mp3", ss, d), want), .03, .15), at)
    x = load(A / "music.mp3", 0, 52); t = np.arange(len(x)) / SR
    keys = [(0, 0), (.6, .3), (3.9, .3), (4.5, .09), (45.2, .09), (46.3, .42), (50.6, .42), (51.9, 0)]
    m.put(x * np.interp(t, *zip(*keys))[:, None], 0)
    for a in (9.1, 20.3, 30.7):                               # 提问条甩进来
        m.put(whoosh(m, .4, 500, 3200), a, .1)
    for a, n in ((11.4, 5), (22.8, 5), (33.2, 4)):            # 星星一颗颗点亮，第三条只响四下
        for i in range(n):
            k = tt(.25); m.put(np.sin(2 * np.pi * (1320 + 165 * i) * k) * np.exp(-k * 22) * (1 - np.exp(-k * 600)), a + .5 + i * .1, .035)
    m.put(fade(load(A / "a1.mp3", 2.2, 2.8), .4, 1.6), 46.2, 1.2)   # 收尾掌声
