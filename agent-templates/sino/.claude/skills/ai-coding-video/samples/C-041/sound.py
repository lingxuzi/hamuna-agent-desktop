"""C-041 公式推导：三次叠加与画面 1、3、8 项对应，奇次谐波按 1/n 衰减。"""
from synth import bell, tt
import numpy as np


def score(m):
    t = tt(m.dur)
    wave = np.zeros_like(t)
    for start, end, terms in [(0, .06, (1,)), (1.44, 1.78, (3, 5)), (3.05, 3.46, range(7, 16, 2))]:
        gain = np.clip((t - start) / (end - start), 0, 1)
        for n in terms:
            wave += gain * gain * (3 - 2 * gain) * np.sin(2 * np.pi * 110 * n * t) / n
        m.put(bell(440 if start == 0 else 660 if start < 2 else 880, .9), start, .32)
    pulse = .45 + .55 * np.cos(np.pi * 2 * t) ** 4
    m.put(wave * pulse * np.clip((m.dur - t) / .32, 0, 1), 0, .115)
