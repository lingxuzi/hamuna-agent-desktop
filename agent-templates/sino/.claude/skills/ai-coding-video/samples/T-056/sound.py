"""T-056 走近小蛮腰：CC0 配乐铺满全片，转场放风声和挥动声，照片条落位放轻敲，片名出现放一声铃；时刻和 scene.js 的拍点一致"""
from pathlib import Path
import numpy as np
from synth import SR, assets, whoosh, thud, riser

Q = .4175


def b(n):
    return .028 + n * Q


def score(m):
    assets(m, Path(__file__).parent, music=.62)
    n = np.arange(len(m.buf)) / SR                                  # 配乐在片尾 1.1 秒里收掉
    m.buf *= (np.clip((14.2 - n) / 1.1, 0, 1) ** 1.3)[:, None]
    m.put(whoosh(m, .8, 300, 2200), .05, .10)                      # 字从塔后走出来
    m.put(whoosh(m, .9, 500, 5200), b(7) - .5, .26, -.1)           # 树叶掠过
    m.put(riser(m, .6), b(12) - .55, .10)                          # 塔形窗口撑开
    m.put(whoosh(m, .7, 250, 2600), b(12) - .4, .20)
    m.put(thud(m, .5), b(18), .26)                                 # 同位置对切
    for i in range(5):                                             # 照片条一根根落位
        m.put(whoosh(m, .3, 600, 3000), b(22 + i / 2) - .2, .09, (-.6, .6, -.3, .3, 0)[i])
        m.put(thud(m, .3), b(22 + i / 2) + .05, .13, (-.6, .6, -.3, .3, 0)[i])
    m.put(whoosh(m, 1.0, 250, 3200), b(27) - .5, .22)              # 中间那条撑满
    m.put(whoosh(m, 2.2, 200, 1500), b(28), .13)                   # 抬头
