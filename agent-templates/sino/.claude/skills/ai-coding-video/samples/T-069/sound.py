"""旁白一整段放在 0.3 秒，配乐接两遍，说话时压低；棋子每跳一格一声落定，骰子滚三声，翻牌一声纸响。时刻和 scene.js 的 HOP、ROLL、T0 一致。"""
from pathlib import Path

import numpy as np

from synth import SR, fade, load

A = Path(__file__).resolve().parent / "assets"
VO, END = .3, 42
TALK = [(.49, 2.86), (3.44, 8.0), (8.5, 11.2), (11.9, 15.75), (16.2, 18.06), (18.6, 21.8), (22.67, 25.9), (26.3, 27.4), (28.0, 30.9), (31.3, 37.5), (38.1, 40.55)]
HOP = [5.0, 6.35, 8.55, 10.15, 11.95, 12.85, 14.55, 14.9, 15.25, 15.6, 16.75, 17.05, 17.35, 17.65, 17.95, 38.35, 39.0, 39.3, 39.6, 39.9, 40.2]


def score(m):
    m.put(load(A / "vo.mp3"), VO, 1.0)
    at = 0.0
    while at < END:
        x = fade(load(A / "music.mp3", 0, END - at), .05, 1.0 if at else .3)
        t = at + np.arange(len(x)) / SR
        env = np.ones(len(x))
        for a, b in TALK:
            env = np.minimum(env, 1 - .5 * np.clip(np.minimum((t - a + .2) / .2, (b + .25 - t) / .25), 0, 1))
        m.put(x * env[:, None], at, .4)
        at += max(len(x) / SR - .3, 1)

    def sfx(n, at, g, d=None, pan=0.0):
        m.put(fade(load(A / n, 0, d), .002, .03), at, g, pan)

    for h in HOP:
        sfx("drop.mp3", h + .28, .5)
    for r in (3.55, 13.75, 16.0):
        for k, g in ((-.36, .5), (-.12, .42), (.1, .34)):
            sfx("tick.mp3", r + k, g, None, .2)
    sfx("drop.mp3", 10.5, .9)
    for i in range(10):
        sfx("tick.mp3", 17.4 + i * .085, .22, None, -.4 + i * .08)
    for a in (18.5, 22.4, 28.05, 37.75):
        sfx("swish.mp3", a, .32)
    for i in range(3):
        sfx("drop.mp3", 24.3 + i * .28, .35)
    for a in (31.05, 32.9, 35.55):
        sfx("flip.mp3", a, .6)
    sfx("ding.mp3", 40.55, .5)
