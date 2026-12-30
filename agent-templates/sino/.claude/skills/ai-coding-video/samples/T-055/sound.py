"""T-055 真人动手教程：保留实拍的现场声（倒豆、磨豆、蒸汽、倒奶），每段拉到相近的响度跟着画面切；轻音乐铺底，机器响的时候让低"""
from pathlib import Path
import numpy as np
from synth import fade, load

Q = 60 / 70                                    # 一拍，和 scene.js 相同
A = Path(__file__).parent / "assets"
SHOTS = [("hero", 4, .05), ("s1", 4, .10), ("s2a", 2, .10), ("s2b", 3, .13), ("s3a", 4, .09), ("s3b", 3, .09), (None, 3, 0), ("s4a", 3, .09), ("s4b", 2, .08),
         ("s5a", 2, .09), ("s5b", 2, .08), ("s5c", 3, .13), ("s6a", 4, .12), ("s6b", 3, .09), ("s6c", 2, .09), ("s7", 7, .07), (None, 4, 0)]   # 名字、几拍、目标响度（和 scene.js 的镜头一一对应）


def score(m):
    n = sum(s[1] for s in SHOTS)
    music = load(A / "music.mp3", 0, n * Q)
    t, gain, at = np.arange(len(music)) / 44100, np.ones(len(music)), 0
    for name, q, rms in SHOTS:
        if name:
            x = load(A / f"{name}.mp3", .03, q * Q + .06)
            x = x * min(8, rms / (np.sqrt(np.mean(x ** 2)) + 1e-9))
            x = .3 * np.tanh(x / .3)           # 压住倒豆、放蒸汽的尖峰，整体才能放得更响
            m.put(fade(x, .04, .1), at * Q, 1)
            if rms > .11:                      # 磨豆、放蒸汽、打奶：配乐让低
                gain -= .45 * np.clip((t - at * Q + .2) / .3, 0, 1) * np.clip(((at + q) * Q + .2 - t) / .4, 0, 1)
        at += q
    m.put(fade(music * gain[:, None], .3, 1.8), 0, .5)
