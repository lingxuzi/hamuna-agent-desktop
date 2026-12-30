"""T-068 产品自己长出来：CC0 配乐 + CC0 录音音效；踩下去的那一刻（14.4 秒）正好是配乐鼓点进来的地方"""
from pathlib import Path
import numpy as np
from synth import *


def score(m):
    here = Path(__file__).parent / "assets"
    assets(m, here.parent, music=1.0)
    s = {k: load(here / f"{k}.mp3") for k in ("rustle", "cloth", "zip", "stitch", "land", "step", "fit", "swish", "swish2")}
    for k in s:
        x = np.asarray(s[k]); x = x.mean(1) if x.ndim > 1 else x; s[k] = x / np.abs(x).max()
    rate = lambda x, r: x[np.minimum((np.arange(int(len(x) / r)) * r).astype(int), len(x) - 1)]     # 变速变调
    put = lambda k, t, g, pan=0, r=1.0: m.put(fade(rate(s[k], r), .002, .02), t, g, pan)
    # 线飞进来，一圈圈绕出鞋形：一声长、几声越来越密的短
    put("swish", .05, .34, -.7, .55); put("swish2", .62, .24, -.2, .7)
    for i in range(11):
        t = .95 + 2.3 * (i / 11) ** .85
        put("swish2", t, .10 + .006 * i, -.4 + i * .08, .85 + .05 * i)
    # 特写：一针一声，越织越快；织整只鞋时变成一片细密的沙沙声
    t, i = 3.5, 0
    while t < 10.9:
        g = .20 if t < 6 else .075
        put("stitch", t, g * (.8 + .4 * m.rng.random()), -.2 + .4 * m.rng.random(), 1.7 + .5 * m.rng.random())
        t += max(.075, .27 - .075 * (t - 3.5)); i += 1
    r = filt(s["rustle"][:int(5 * SR)], "high", 900); r = r / np.abs(r).max()
    m.put(r * np.interp(np.arange(len(r)) / SR, [0, .4, 4.2, 5], [0, .5, 1, 0]), 6, .22, 0)
    put("swish", 10.8, .30, -.5, .9)                             # 线尾抽走
    # 鞋底滑进来、鞋带一段段穿上、合底
    put("swish", 10.98, .34, .6, .6); put("cloth", 11.3, .16, .3, .9)
    for i in range(6):
        put("zip", 11.55 + i * .17, .10, -.1 + i * .06, 1.5 + i * .08)
    put("fit", 12.58, .62, 0, .8); put("land", 12.6, .42, 0, .8)
    # 抬跟（布料绷紧）→ 后跟、前掌先后着地 → 弹回
    put("cloth", 13.5, .28, -.2, .75)
    put("step", 14.36, .95, -.2, .62); put("land", 14.37, .75, 0, .6); put("step", 14.52, .55, .2, .8)
    put("cloth", 15.04, .34, 0, 1.15); put("swish2", 15.06, .30, 0, .6)
    put("swish2", 17.0, .16, -.3, .7)                            # 「一」拉出来
