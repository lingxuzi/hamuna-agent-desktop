"""T-044 栖光。重复八拍延长原曲，在鼓点前交叠，最后一拍收尾。"""
from pathlib import Path
import numpy as np
from synth import SR, fade, load


def score(m):
    src = load(Path(__file__).parent / 'assets' / 'music.mp3')
    bar = 4 * 60 / 79
    repeat = round(2 * bar * SR)
    end = round((4 * bar + .015) * SR)
    n = round(.12 * SR)
    a = np.linspace(0, 1, n)[:, None]
    w = a * a * (3 - 2 * a)
    bridge = src[end-n:end] * (1 - w) + src[end-repeat-n:end-repeat] * w
    track = np.concatenate([src[:end-n], bridge, src[end-repeat:]])
    m.put(fade(track[:round(m.dur * SR)], .015, 1.03), 0, .72)
