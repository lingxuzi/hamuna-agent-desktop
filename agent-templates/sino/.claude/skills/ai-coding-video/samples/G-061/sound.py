"""G-061 价目表转活动片：轻快的 Bossa Nova 铺底，换镜扫风，价签落下一声轻响，算出省多少时一声铃，日历每圈一天一声滴答"""
from pathlib import Path
import numpy as np
from synth import load, fade

A = Path(__file__).parent / "assets"
B = .6983
CUT = [3 * B, 7 * B, 11 * B, 15 * B]


def score(m):
    fx = {k: load(A / f"{k}.mp3") for k in ("swish", "drop", "ding", "tick", "paper")}
    x = load(A / "music.mp3", .051, m.dur)
    m.put(fade(np.tanh(x * 2.2) / 2.2, .02, .25), 0, .9)   # 轻压峰值，电视和手机外放更稳
    m.put(fx["swish"], .12, .35)                       # 第二锅滑出来
    m.put(fx["drop"], B, .5)                           # 盖上「半价」
    m.put(fx["ding"], B, .16)
    for t in CUT + [m.dur - .36]:
        m.put(fx["swish"], t + .08, .4)
    for t in CUT[:3]:
        m.put(fx["drop"], t + .4, .3, -.15)            # 第一份
        m.put(fx["drop"], t + B + .2, .4, .15)         # 第二份半价
        m.put(fx["ding"], t + 2 * B, .22)              # 两份一共、省多少
    for j in range(8):
        m.put(fx["tick"], CUT[3] + .45 + j * B / 4, .45, -.3 + j * .08)
    for r in (1.35, 1.8, 2.25, 2.8):
        m.put(fx["paper"], CUT[3] + r, .28)
