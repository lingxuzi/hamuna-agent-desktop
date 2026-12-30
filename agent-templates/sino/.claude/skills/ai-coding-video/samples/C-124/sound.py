"""C-124 平板黑板马克笔：这类片子本来只配人声；本仓库不用语音合成，所以只留笔尖在板上的沙沙声——
每一笔响一段带通噪声，盖红章一声闷响，末尾一声轻提示音。"""
import numpy as np
from synth import thud, beep, woodblock, filt, tt


def pen(m, d, seed=0):
    n = m.noise(d)
    e = np.minimum(1, tt(d) * 24) * np.exp(-tt(d) * 2.2)
    return filt(n, "band", [1400, 4600]) * e * (0.75 + 0.25 * np.sin(2 * np.pi * (18 + seed) * tt(d)))


def score(m):
    for k, (start, dur) in enumerate([(.09,.23), (.33,.41), (.74,.27), (1.06,.37),
                                      (1.43,.26), (1.87,.30), (2.24,.37), (2.63,.31),
                                      (2.95,.22), (3.56,.30), (5.08,.32), (5.41,.16)]):
        m.put(pen(m, dur, k), start, .31, pan=-.25+(k%5)*.125)
    m.put(woodblock(460, .14), 3.13, .42)
    m.put(beep(840, .1), 4.35, .13)
    m.put(thud(m, .4), 4.94, .46)
    m.put(woodblock(325, .21), 4.94, .32)
    m.put(beep(1090, .09), 5.58, .1)
