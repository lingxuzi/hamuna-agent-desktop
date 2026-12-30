"""猫的自我介绍一整段放在 0.5 秒；配乐接两遍铺满，说话时压低；照片落进虚线时一声纸响加一声落定，结尾一声铃。"""
from pathlib import Path

import numpy as np

from synth import SR, fade, load

A = Path(__file__).resolve().parent / "assets"
VO = .5
TALK = [(.69, 3.62), (3.97, 7.34), (7.68, 10.9), (11.32, 14.35), (14.82, 19.18), (19.36, 23.6)]


def score(m):
    m.put(load(A / "vo.mp3"), VO, 1.0)
    for at, ss, d in ((0, 0, 14.6), (14.2, 0, 11.2)):
        x = fade(load(A / "music.mp3", ss, d), .4 if at else .05, .4 if not at else 1.2)
        t = at + np.arange(len(x)) / SR
        env = np.ones(len(x))
        for a, b in TALK:
            env = np.minimum(env, 1 - .5 * np.clip(np.minimum((t - a + .2) / .2, (b + .25 - t) / .25), 0, 1))
        m.put(x * env[:, None], at, .42)

    def sfx(n, at, g, d=None, pan=0.0):
        m.put(fade(load(A / n, 0, d), .002, .03), at, g, pan)

    for at, pan in ((5.05, 0), (8.8, -.4), (12.2, .4), (14.85, 0)):
        sfx("paper.mp3", at, .55, .4, pan)
        sfx("drop.mp3", at + .5, .55, None, pan)
    for at in (3.62, 7.34, 10.95, 14.45, 19.2):
        sfx("swish.mp3", at, .3)
    for at in (15.6, 16.3, 17.3, 17.95):
        sfx("drop.mp3", at, .3)
    sfx("ding.mp3", 22.35, .5)
