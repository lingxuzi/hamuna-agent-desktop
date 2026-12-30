"""G-063 羽毛球请柬：曲库里的 CC0 配乐，动作踩在配乐的拍子上；挥拍、落球、翻分牌用曲库的 CC0 音效，另加几声合成的钟和木鱼（F 大调，和配乐同调）"""
from pathlib import Path
from synth import assets, bell, hz, string, whoosh, woodblock


def score(m):
    assets(m, Path(__file__).parent, music=.62)
    for i, n in enumerate((65, 69, 72, 77)):                       # 开头标题
        m.put(bell(hz(n + 12), 1.2), .04 + i * .09, .10, -.3 + i * .2)
    m.put(whoosh(m, .5, 300, 2600), 1.2, .30)                      # 球冲着镜头来
    m.put(string(m, hz(53), .5, .97, .8), 3.30, .38)               # 拍面击球
    m.put(whoosh(m, .6, 2600, 500), 3.34, .26, -.3)                # 甩镜头
    m.put(woodblock(620, .2), 3.95, .55)                           # 砸到头
    m.put(woodblock(930, .16), 4.05, .22)
    m.put(whoosh(m, .55, 1800, 400), 5.18, .22)                    # 往下摇
    m.put(woodblock(480, .14), 5.91, .30)
    m.put(whoosh(m, .7, 400, 2600), 7.72, .28)                     # 往上抛
    for t, n in ((9.17, 77), (9.50, 81), (9.83, 84)):              # 三块牌子翻出来
        m.put(bell(hz(n), 1.6), t + .16, .12)
    limit(m, .60)


def limit(m, k):
    """带前瞻的限幅：把几下敲击的尖峰压到最高峰的 k 倍以内，整体才能到 -14 LUFS"""
    import numpy as np
    from scipy.ndimage import minimum_filter1d, uniform_filter1d
    pk = np.abs(m.buf).max(axis=1)
    top = pk.max() * k
    g = np.minimum(1, top / np.maximum(pk, 1e-9))
    n = int(.006 * 44100)
    g = uniform_filter1d(minimum_filter1d(g, n * 2 + 1), n)
    m.buf *= g[:, None]
